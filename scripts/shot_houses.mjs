// Captura casas procedurais dentro do mapa real (Chrome headless via CDP) e mede objetos/desempenho.
// Pré-requisito: npm run dev (porta 5173). Uso: node scripts/shot_houses.mjs [porta]
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT_DEV = process.argv[2] || "5173";
const URL = `http://127.0.0.1:${PORT_DEV}/?v4preview=1&houses=1${process.env.HOUSE_EXTRA || ""}`;
const OUT = process.env.HOUSE_SHOTS || path.join(process.env.TEMP || os.tmpdir(), "ara_houses");
fs.mkdirSync(OUT, { recursive: true });
const exe = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
].find(p => fs.existsSync(p));
const profile = path.join(OUT, "profile");
fs.rmSync(profile, { recursive: true, force: true });
const cdpPort = 9334;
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
const shot = async (name, clip) => {
  const r = await send("Page.captureScreenshot", { format: "png", ...(clip ? { clip } : {}) });
  const file = path.join(OUT, `${name}.png`);
  fs.writeFileSync(file, Buffer.from(r.result.data, "base64"));
  return file;
};
const key = (code, vk, down) => send("Input.dispatchKeyEvent", { type: down ? "keyDown" : "keyUp", code, key: code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });

try {
  await connect();
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: URL });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(500);
    ready = await evalJs(`(() => { const s = window.__araScene; if (!s?.chunkManager?.houses) return false;
      return [...s.chunkManager.loaded.values()].filter(c => c.state === "loaded").length >= 4; })()`) === true;
  }
  if (!ready) throw new Error("jogo não ficou pronto com ?houses=1");
  await sleep(1500);
  await key("F6", 117, true); await sleep(60); await key("F6", 117, false); await sleep(300);

  const goTo = async (x, y, zoom) => {
    await evalJs(`(() => { const c = window.__araScene.cameras.main; c.setZoom(${zoom}); c.centerOn(${x}, ${y}); })()`);
    for (let i = 0; i < 40; i++) {
      await sleep(250);
      const idle = await evalJs(`(() => { const m = window.__araScene.chunkManager; return m.buildQueue.length === 0 && m.streaming.loadingCount === 0 && m.streaming.ready.length === 0; })()`);
      if (idle === true && i > 4) break;
    }
    await sleep(400);
  };
  const size = await evalJs(`window.__araScene.chunkManager.chunkSize`);
  const keys = (await evalJs(`[...window.__araScene.chunkManager.available]`)).map(k => String(k).split("_").map(Number)).filter(c => Number.isFinite(c[0]));
  const found = () => evalJs(`(() => { const s = new Set(); for (const r of window.__araScene.chunkManager.houses.specs.values()) if (r.ok) s.add(r.spec.frame.facing); return [...s]; })()`);
  for (let i = 0; i < keys.length; i += Math.max(1, Math.floor(keys.length / 30))) {
    if ((await found()).length >= 4) break;
    await goTo((keys[i][0] + 0.5) * size, (keys[i][1] + 0.5) * size, 0.45);
  }
  const picks = await evalJs(`(() => {
    const m = window.__araScene.chunkManager, out = [];
    const want = ["S", "N", "E", "W"];
    for (const [k, r] of m.houses.specs) {
      if (!r.ok) continue;
      const f = r.spec.frame.facing;
      if (!want.includes(f)) continue;
      const c = r.spec.footprint.corners;
      out.push({ k, facing: f, id: r.spec.id, model: r.spec.modelId, x: (c[0].x + c[2].x) / 2, y: (c[0].y + c[2].y) / 2, rot: r.spec.frame.rotationDeg, w: r.spec.footprint.widthPx, d: r.spec.footprint.depthPx });
    }
    const chosen = [];
    for (const f of want) { const hit = out.find(o => o.facing === f && !chosen.includes(o)); if (hit) chosen.push(hit); }
    return { total: out.length, chosen };
  })()`);
  console.log("casas já geradas nas chunks carregadas:", picks.total);

  const metrics = [];
  for (const p of picks.chosen) {
    await goTo(p.x, p.y, 2);
    const f = await shot(`casa_${p.facing}_zoom2`, { x: 320, y: 160, width: 640, height: 400, scale: 1.5 });
    console.log("PNG", f, JSON.stringify({ facing: p.facing, rot: p.rot, w: p.w, d: p.d }));
  }
  if (picks.chosen[0]) {
    const p = picks.chosen[0];
    for (const z of [1, 0.7, 0.4, 0.2]) {
      await goTo(p.x, p.y, z);
      const info = await evalJs(`(() => { const s = window.__araScene, m = s.chunkManager;
        let houses = 0, chunksWith = 0, objs = 0, houseObjs = 0;
        for (const c of m.loaded.values()) { if (c.state !== "loaded") continue; objs += c.objects.length;
          if (c.houseCount) { chunksWith++; houses += c.houseCount; for (const l of ["houseBody","houseDetail","houseFar"]) houseObjs += (c.lodLayers?.[l]||[]).length; } }
        return { zoom: s.cameras.main.zoom, lod: m.lodManager.level, houses, chunksWith, houseObjs, objsTotal: objs, stats: m.houses.stats, fps: Math.round(s.performanceMetrics.fps) }; })()`);
      metrics.push(info);
      console.log("PNG", await shot(`lod_zoom_${z}`), JSON.stringify(info));
    }
  }
  const gc = await evalJs(`(() => { const s = window.__araScene; return { sceneChildren: s.children.length, renderer: s.game.renderer.type }; })()`);
  console.log("cena:", JSON.stringify(gc));
  if (errors.length) console.log("ERROS NO NAVEGADOR:\n" + errors.slice(0, 10).join("\n"));
  else console.log("sem erros no console do navegador");
} catch (e) {
  console.error("FALHA:", e.message);
  if (errors.length) console.error(errors.slice(0, 10).join("\n"));
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch { /* ok */ }
  chrome.kill();
  await sleep(500);
  console.log("saída em", OUT);
}
