// Captura a casa popular_compacta nas quatro orientações da frente (N, S, L, O) dentro do mapa real,
// com texturas (?housetex=1), para a galeria. Pré-requisito: npm run dev.
// Uso: node scripts/gallery_houses.mjs <pasta_saida> [porta_dev]
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const OUT = process.argv[2] || path.join(os.tmpdir(), "ara_gallery");
const DEV = process.argv[3] || "5173";
fs.mkdirSync(OUT, { recursive: true });
const EXTRA = process.env.HOUSE_EXTRA ?? "&housetex=1";
const exe = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find(p => fs.existsSync(p));
const profile = path.join(OUT, "profile");
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(exe, ["--headless=new", "--remote-debugging-port=9338", "--window-size=1280,720", `--user-data-dir=${profile}`,
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const errors = [];
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const l = await (await fetch("http://127.0.0.1:9338/json")).json();
    const p = l.find(t => t.type === "page");
    if (p) {
      const sock = new WebSocket(p.webSocketDebuggerUrl);
      await new Promise((res, rej) => { sock.onopen = res; sock.onerror = () => rej(new Error("ws")); });
      ws = sock;
    }
  } catch { /* tenta de novo */ }
  await sleep(500);
}
if (!ws) { console.log("não conectou ao Chrome"); chrome.kill(); process.exit(1); }
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expression => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description } : r.result?.result?.value;
};
const idle = () => ev(`(() => { const m = window.__araScene.chunkManager; return m.buildQueue.length === 0 && m.streaming.loadingCount === 0 && m.streaming.ready.length === 0; })()`);
const goTo = async (x, y, zoom) => {
  await ev(`(() => { const c = window.__araScene.cameras.main; c.setZoom(${zoom}); c.centerOn(${x}, ${y}); })()`);
  for (let i = 0; i < 48; i++) { await sleep(250); if (i > 4 && await idle() === true) break; }
  await sleep(500);
};

const meta = {};
try {
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: `http://127.0.0.1:${DEV}/?v4preview=1&houses=1${EXTRA}` });
  for (let i = 0; i < 120; i++) {
    await sleep(500);
    if (await ev(`(() => { const s = window.__araScene; return !!s?.chunkManager?.houses && [...s.chunkManager.loaded.values()].filter(c => c.state === "loaded").length >= 4; })()`) === true) break;
  }
  await sleep(2000);
  for (const t of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type: t, code: "F6", key: "F6", windowsVirtualKeyCode: 117, nativeVirtualKeyCode: 117 });
  await sleep(500);
  if (EXTRA.includes("housetex")) {
    for (let i = 0; i < 40; i++) { if (await ev(`!!window.__araScene.chunkManager.houses.tex`) === true) break; await sleep(500); }
  }

  const size = await ev(`window.__araScene.chunkManager.chunkSize`);
  const keys = (await ev(`[...window.__araScene.chunkManager.available]`)).map(k => String(k).split("_").map(Number)).filter(c => Number.isFinite(c[0]));
  // Candidatas: popular_compacta que cabem na janela (silhueta <= 200 px de altura).
  const candidates = () => ev(`(() => { const out = [];
    for (const [k, r] of window.__araScene.chunkManager.houses.specs) { if (!r.ok) continue; const s = r.spec;
      const xs = s.silhouette.map(p => p.x), ys = s.silhouette.map(p => p.y);
      const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      if (h > 200 || w > 330) continue;
      out.push({ key: k, facing: s.frame.facing, model: s.modelId, roof: s.roof.type + "/" + s.roof.material, wallColor: s.facade.wallColor,
        rot: s.frame.rotationDeg, fw: s.footprint.widthPx, fd: s.footprint.depthPx, bw: w, bh: h,
        cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2, doorFront: s.facade.openings.front.some(o => o.kind === "door") }); }
    return out; })()`);
  const found = list => ["N", "S", "E", "W"].every(f => list.some(c => c.facing === f));
  let list = await candidates();
  for (let i = 0; i < keys.length && !found(list); i += Math.max(1, Math.floor(keys.length / 40))) {
    await goTo((keys[i][0] + 0.5) * size, (keys[i][1] + 0.5) * size, 0.45);
    list = await candidates();
  }
  for (const f of ["N", "S", "E", "W"]) {
    const best = list.filter(c => c.facing === f).sort((a, b) => (Math.abs(a.fw - 112) + Math.abs(a.fd - 112)) - (Math.abs(b.fw - 112) + Math.abs(b.fd - 112)))[0];
    if (!best) { meta[f] = null; continue; }
    const zoom = 2;
    // A casa fica em y = 270 na tela (a janela headless tem menos de 720 px de altura) para não ficar sob o painel da câmera livre.
    const [vw, vh] = await ev(`[window.innerWidth, window.innerHeight]`);
    await goTo(best.cx, best.cy + (vh / 2 - 270) / zoom, zoom);
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(OUT, `raw_${f}.png`), Buffer.from(r.result.data, "base64"));
    meta[f] = { ...best, zoom, viewport: { w: vw, h: vh }, screenCenter: { x: vw / 2, y: 270 } };
    console.log("capturada", f, JSON.stringify(best));
  }
  fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify(meta, null, 1));
  console.log(errors.length ? "ERROS: " + errors.slice(0, 5).join(" | ") : "sem erros no console do navegador");
} catch (e) {
  console.log("FALHA:", e.message);
  process.exitCode = 1;
} finally {
  try { ws.close(); } catch { /* ok */ }
  chrome.kill();
}
