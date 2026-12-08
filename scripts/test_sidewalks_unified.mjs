// Valida que as calcadas usam um unico algoritmo (faixas por segmento, V4) em qualquer URL.
// Uso: npm run dev (outro terminal) e depois: node scripts/test_sidewalks_unified.mjs [baseUrl]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 1) Verificacao estatica: nenhum caminho de calcada depende de v4Preview.
const src = fs.readFileSync(new URL("../src/scenes/WorldChunkManager.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fnBody = name => { const i = src.indexOf(`  ${name}(`); assert.ok(i >= 0, `${name} existe`);
  const j = src.indexOf("\n  }\n", i); return src.slice(i, j); };
const stripsFn = fnBody("drawSidewalkStrips"), roadsFn = fnBody("drawRoads");
assert.ok(!/v4Preview/.test(stripsFn) && !/v4Preview/.test(roadsFn), "calcadas/ruas nao dependem de v4Preview");
assert.ok(!/roof-pavers-v2|calcada_portuguesa/.test(roadsFn), "algoritmo antigo (textura no chunk + mascara) removido");
assert.ok(/getSidewalkWidthMeters\(item\)/.test(roadsFn), "larguras por categoria preservadas");
assert.ok(/if \(sidewalkMeters <= 0\) continue;/.test(roadsFn), "vias sem calcada continuam excluidas");
console.log("ok: verificacao estatica");

// 2) Verificacao no navegador (CDP) nas tres URLs.
const base = process.argv[2] || "http://localhost:5173/";
const urls = ["?v4preview=1&editor=1", "?houses=1", ""].map(q => base + q);
const exe = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"].find(p => fs.existsSync(p));
if (!exe) { console.log("Nenhum Chrome/Edge encontrado"); process.exit(2); }
const OUT = process.env.TEMP || os.tmpdir(), port = 9334;
const profile = path.join(OUT, "ara_sidewalk_profile");
fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(exe, ["--headless=new", `--remote-debugging-port=${port}`, "--window-size=1280,720",
  `--user-data-dir=${profile}`, "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist", "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const errors = [];
for (let i = 0; i < 40 && !ws; i++) {
  try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find(t => t.type === "page"); if (page) ws = new WebSocket(page.webSocketDebuggerUrl); } catch {}
  await sleep(500);
}
if (!ws) { chrome.kill(); throw new Error("nao conectou ao Chrome"); }
if (ws.readyState !== 1) await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
ws.onmessage = ev => { const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async expression => { const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.text } : r.result?.result?.value; };

// As faixas sao TileSprites na profundidade -2 guardados em chunk.objects
// (o Phaser troca o nome da textura por um UUID interno, entao nao da para filtrar por nome).
const sigExpr = `(() => { const s = window.__araScene; const cm = s.chunkManager;
  const loaded = [...cm.loaded.values()].filter(c => c.state === "loaded");
  const strips = loaded.flatMap(c => c.objects || []).filter(o => o.type === "TileSprite" && o.depth === -2);
  const r = n => Math.round(n * 100) / 100;
  const sig = strips.map(o => [r(o.x), r(o.y), r(o.width), r(o.height), r(o.rotation), o.depth, o.tileScaleX, o.tileScaleY].join("|")).sort();
  return { loaded: loaded.length, strips: strips.length, masked: strips.filter(o => o.mask).length,
    player: [Math.round(s.player.x), Math.round(s.player.y)], sig }; })()`;
const results = [];
try {
  await send("Page.enable"); await send("Runtime.enable");
  for (const url of urls) {
    await send("Page.navigate", { url });
    let st = null;
    for (let i = 0; i < 120; i++) { await sleep(500);
      st = await evalJs(sigExpr);
      if (st && !st.error && st.loaded >= 4 && st.strips > 0) { await sleep(2500); st = await evalJs(sigExpr); break; } }
    const shotFile = path.join(OUT, `ara_calcadas_${urls.indexOf(url)}.png`);
    const shot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(shotFile, Buffer.from(shot.result.data, "base64"));
    results.push({ url, st, shotFile });
    console.log(url, "-> chunks", st?.loaded, "faixas", st?.strips, "mascaradas", st?.masked, "spawn", st?.player, shotFile);
  }
} finally { chrome.kill(); }
for (const r of results) assert.ok(r.st && r.st.strips > 0, `${r.url}: faixas de calcada desenhadas`);
const [a, ...rest] = results;
for (const r of rest) {
  const A = new Set(a.st.sig), B = new Set(r.st.sig);
  const onlyA = [...A].filter(x => !B.has(x)).length, onlyB = [...B].filter(x => !A.has(x)).length;
  console.log(`comparacao ${a.url} x ${r.url}: faixas so em A=${onlyA}, so em B=${onlyB} (chunks ${a.st.loaded}/${r.st.loaded}, faixas ${a.st.strips}/${r.st.strips})`);
  if (a.st.player.join() === r.st.player.join()) assert.ok(onlyA === 0 && onlyB === 0, "mesmo spawn => mesmas faixas");
}
console.log(errors.length ? "excecoes JS: " + errors.slice(0, 3).join(" || ") : "sem excecoes JS");
console.log("ok: calcadas unificadas");
