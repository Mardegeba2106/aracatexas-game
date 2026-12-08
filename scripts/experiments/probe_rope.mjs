// Sonda: uma parede texturizada e cisalhada com Phaser Rope funciona na cena real?
// Uso: node scripts/probe_rope.mjs  (precisa do npm run dev)
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const OUT = path.join(process.env.TEMP || os.tmpdir(), "ara_houses");
fs.mkdirSync(OUT, { recursive: true });
const exe = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find(p => fs.existsSync(p));
const profile = path.join(OUT, "profile_probe");
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(exe, ["--headless=new", "--remote-debugging-port=9337", "--window-size=1280,720", `--user-data-dir=${profile}`,
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const errors = [];
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const l = await (await fetch("http://127.0.0.1:9337/json")).json();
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
ws.onmessage = ev => { const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expression => { const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description } : r.result?.result?.value; };
const out = {};
try {
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: "http://127.0.0.1:5173/?v4preview=1&houses=1" });
  for (let i = 0; i < 120; i++) { await sleep(500);
    if (await ev(`(() => { const s = window.__araScene; return !!s?.chunkManager?.houses && [...s.chunkManager.loaded.values()].filter(c => c.state === "loaded" && c.houseCount).length >= 1; })()`) === true) break; }
  await sleep(1500);
  for (const t of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type: t, code: "F6", key: "F6", windowsVirtualKeyCode: 117, nativeVirtualKeyCode: 117 });
  await sleep(400);
  out.keys = await ev(`window.__araScene.textures.getTextureKeys().filter(k => /^(v3|v4|roof)/.test(k))`);
  out.version = await ev(`Phaser.VERSION`);
  out.ropeApi = await ev(`typeof Phaser.GameObjects.Rope + " / mesh: " + typeof Phaser.GameObjects.Mesh`);
  // Escolhe uma casa com parede de frente visível e desenha nela uma Rope com a textura escolhida.
  out.probe = await ev(`(() => { const s = window.__araScene, m = s.chunkManager;
    for (const [k, r] of m.houses.specs) { if (!r.ok) continue; const set = m.houses.faces.get(k); if (!set) continue;
      const wall = set.faces.find(f => f.kind === "wall" && f.side === "front"); if (!wall) continue;
      const key = s.textures.getTextureKeys().find(t => /wall|plaster|reboco/i.test(t)) || s.textures.getTextureKeys().find(t => !t.startsWith("__"));
      const tex = s.textures.get(key).getSourceImage(); const [a, b] = wall.pts;
      const h = Math.abs(wall.pts[3].y - wall.pts[0].y);
      const rope = s.add.rope(0, 0, key, undefined, [{ x: a.x, y: a.y }, { x: b.x, y: b.y }], true).setDepth(60);
      window.__rope = rope;
      s.cameras.main.setZoom(3).centerOn((a.x + b.x) / 2, a.y - h / 2);
      return { key, texW: tex.width, texH: tex.height, a, b, h, ropeBounds: rope.getBounds ? (({x, y, width, height}) => ({x, y, width, height}))(rope.getBounds()) : null, spec: k }; }
    return null; })()`);
  await sleep(2500);
  const r = await send("Page.captureScreenshot", { format: "png", clip: { x: 320, y: 160, width: 640, height: 400, scale: 1.5 } });
  fs.writeFileSync(path.join(OUT, "probe_rope.png"), Buffer.from(r.result.data, "base64"));
  out.errors = errors.slice(0, 5);
} catch (e) { out.failure = e.message; } finally {
  try { ws.close(); } catch { /* ok */ }
  chrome.kill(); await sleep(400);
  console.log(JSON.stringify(out, null, 1));
}
