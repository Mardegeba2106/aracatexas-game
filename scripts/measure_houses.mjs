// Mede casas (?houses=1) contra a linha de base (sem a flag) no mesmo trajeto de câmera.
// Pré-requisito: npm run dev. Uso: node scripts/measure_houses.mjs on|off [porta]
// Observação: o Chrome headless renderiza por software; compare "on" com "off", não use o valor absoluto.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const MODE = process.argv[2] === "off" ? "off" : "on";
const DEV = process.argv[3] || "5173";
const OUT = path.join(process.env.TEMP || os.tmpdir(), "ara_houses");
fs.mkdirSync(OUT, { recursive: true });
const POS_FILE = path.join(OUT, "positions.json");
const URL = `http://127.0.0.1:${DEV}/?v4preview=1${MODE === "on" ? "&houses=1" : ""}${process.env.HOUSE_EXTRA || ""}`;
const exe = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
].find(p => fs.existsSync(p));
const profile = path.join(OUT, `profile_${MODE}`);
fs.rmSync(profile, { recursive: true, force: true });
const cdpPort = MODE === "on" ? 9335 : 9336;
const chrome = spawn(exe, [
  "--headless=new", `--remote-debugging-port=${cdpPort}`, "--window-size=1280,720",
  `--user-data-dir=${profile}`, "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist", "--no-first-run", "--no-default-browser-check", "about:blank"
], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const errors = [];
async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json();
      const page = list.find(t => t.type === "page");
      if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); break; }
    } catch { /* subindo */ }
    await sleep(500);
  }
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === "Runtime.exceptionThrown") errors.push("EXCECAO: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console.error: " + m.params.args.map(a => a.value ?? a.description).join(" ").slice(0, 300));
  };
}
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async expression => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { error: r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text };
  return r.result?.result?.value;
};
const key = (code, vk, down) => send("Input.dispatchKeyEvent", { type: down ? "keyDown" : "keyUp", code, key: code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
const idle = () => evalJs(`(() => { const m = window.__araScene.chunkManager; return m.buildQueue.length === 0 && m.streaming.loadingCount === 0 && m.streaming.ready.length === 0; })()`);
const goTo = async (x, y, zoom) => {
  await evalJs(`(() => { const c = window.__araScene.cameras.main; c.setZoom(${zoom}); c.centerOn(${x}, ${y}); })()`);
  for (let i = 0; i < 48; i++) { await sleep(250); if (i > 4 && await idle() === true) break; }
  await sleep(300);
};
const sampleFrames = ms => evalJs(`new Promise(res => { const d = []; let last = performance.now(); const t0 = last;
  const tick = now => { d.push(now - last); last = now; if (now - t0 < ${ms}) requestAnimationFrame(tick); else {
    d.shift(); d.sort((a, b) => a - b);
    res({ frames: d.length, avgMs: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1), p95Ms: +d[Math.floor(d.length * 0.95)].toFixed(1), maxMs: +d[d.length - 1].toFixed(1) }); } };
  requestAnimationFrame(tick); })`);
const state = () => evalJs(`(() => { const s = window.__araScene, m = s.chunkManager; let objs = 0, houses = 0, houseObjs = 0, chunks = 0;
  for (const c of m.loaded.values()) { if (c.state !== "loaded") continue; chunks++; objs += c.objects.length; houses += c.houseCount || 0;
    for (const l of ["houseBody", "houseDetail", "houseFar"]) houseObjs += (c.lodLayers?.[l] || []).length; }
  return { chunks, objs, houses, houseObjs, sceneChildren: s.children.length, lod: m.lodManager.level }; })()`);

const out = { mode: MODE, runs: [] };
try {
  await connect();
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: URL });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(500);
    ready = await evalJs(`(() => { const s = window.__araScene; if (!s?.chunkManager) return false;
      return [...s.chunkManager.loaded.values()].filter(c => c.state === "loaded").length >= 4; })()`) === true;
  }
  if (!ready) throw new Error("jogo não ficou pronto");
  await sleep(1500);
  await key("F6", 117, true); await sleep(60); await key("F6", 117, false); await sleep(300);

  let positions;
  if (MODE === "on") {
    // Explora o mapa em passos largos, acumulando casas por chunk, para escolher as 3 chunks mais densas.
    const keys = await evalJs(`[...window.__araScene.chunkManager.available]`);
    const size = await evalJs(`window.__araScene.chunkManager.chunkSize`);
    const counts = new Map();
    const dup = new Map();
    const parsed = keys.map(k => { const [cx, cy] = String(k).split("_").map(Number); return { k, cx, cy }; })
      .filter(c => Number.isFinite(c.cx)).sort((a, b) => a.cy - b.cy || a.cx - b.cx);
    const step = Math.max(1, Math.floor(parsed.length / 14));
    for (let i = 0; i < parsed.length; i += step) {
      const c = parsed[i];
      await goTo((c.cx + 0.5) * size, (c.cy + 0.5) * size, 0.45);
      const snap = await evalJs(`(() => { const m = window.__araScene.chunkManager, r = [];
        for (const c of m.loaded.values()) if (c.state === "loaded") r.push({ key: c.key, n: c.houseCount || 0, cx: c.cx, cy: c.cy, keys: c.houseKeys || [] });
        return r; })()`);
      for (const s of snap) {
        counts.set(s.key, { n: s.n, cx: s.cx, cy: s.cy });
        for (const hk of s.keys) dup.set(hk, (dup.get(hk) || 0) + (dup.has(hk + "#" + s.key) ? 0 : 1));
      }
    }
    const top = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 3);
    positions = top.map(t => ({ x: (t.cx + 0.5) * size, y: (t.cy + 0.5) * size, houses: t.n }));
    fs.writeFileSync(POS_FILE, JSON.stringify(positions));
    out.explored = { chunksSeen: counts.size, housesSeen: [...counts.values()].reduce((a, b) => a + b.n, 0) };
  } else {
    positions = JSON.parse(fs.readFileSync(POS_FILE, "utf8"));
  }
  out.positions = positions;

  for (const zoom of [1, 0.55, 0.3]) {
    for (const [i, p] of positions.entries()) {
      await goTo(p.x, p.y, zoom);
      const st = await state();
      const fr = await sampleFrames(3000);
      out.runs.push({ zoom, pos: i, ...st, ...fr });
    }
  }

  if (MODE === "on") {
    // Duplicidade e dono: cada casa aparece em exatamente uma chunk carregada, a chunk dona.
    await goTo(positions[0].x, positions[0].y, 0.45);
    out.integrity = await evalJs(`(() => { const m = window.__araScene.chunkManager, seen = new Map(); let wrongOwner = 0, dup = 0, total = 0;
      for (const c of m.loaded.values()) { if (c.state !== "loaded") continue;
        for (const k of c.houseKeys || []) { total++; seen.set(k, (seen.get(k) || 0) + 1);
          const r = m.houses.specs.get(k); if (!r?.ok || r.spec.owner.cx !== c.cx || r.spec.owner.cy !== c.cy) wrongOwner++; } }
      for (const n of seen.values()) if (n > 1) dup++;
      const crossing = [...seen.keys()].filter(k => (m.houses.specs.get(k)?.spec?.touchedChunks?.length || 0) > 1).length;
      return { total, unique: seen.size, dup, wrongOwner, crossingChunkBoundary: crossing }; })()`);

    // Vazamento: três idas e voltas a uma região distante. Sem vazamento, o estado ao voltar se estabiliza
    // (mesmo número de chunks e de objetos por casa), em vez de crescer a cada volta.
    await goTo(positions[0].x, positions[0].y, 1);
    const trips = [await state()];
    for (let i = 0; i < 3; i++) {
      await goTo(positions[0].x + 9000, positions[0].y + 9000, 1);
      const far = await state();
      await goTo(positions[0].x, positions[0].y, 1);
      await sleep(1500);
      trips.push({ ...(await state()), farChunks: far.chunks, farObjs: far.objs });
    }
    out.leak = trips.map(t => ({ chunks: t.chunks, objs: t.objs, houses: t.houses, houseObjs: t.houseObjs, sceneChildren: t.sceneChildren, farChunks: t.farChunks, farObjs: t.farObjs }));
    out.stats = await evalJs(`window.__araScene.chunkManager.houses.stats`);
  }
  out.errors = errors.slice(0, 8);
} catch (e) {
  out.failure = e.message;
  out.errors = errors.slice(0, 8);
} finally {
  try { ws?.close(); } catch { /* ok */ }
  chrome.kill();
  fs.writeFileSync(path.join(OUT, `measure_${MODE}${process.env.MEASURE_TAG || ""}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
}
