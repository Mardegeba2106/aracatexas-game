// Perfil do custo de buildHouseSpec por lote e comparação exata de resultados antes/depois.
// Uso: node scripts/profile_house_spec.mjs [--dump arquivo.json] [--compare arquivo.json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec, specCounters, resetSpecCounters } from "../src/scenes/houses/houseSpec.js";
import { buildFrame, frameExtents, screenFacing } from "../src/scenes/houses/houseGeometry.js";
import { hashString } from "../src/scenes/houses/houseRng.js";

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "public", "data");
const segs = buildRoadSegments(JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8")));
const toPx = ring => ring.map(p => ({ x: p[0] * PPM, y: -p[1] * PPM }));
const lots = new Map();
for (const f of fs.readdirSync(path.join(dataDir, "chunks"))) {
  if (!f.endsWith(".json")) continue;
  const d = JSON.parse(fs.readFileSync(path.join(dataDir, "chunks", f), "utf8"));
  for (const lot of d.lots || []) {
    const add = (i, poly) => { if (poly?.length === 1) lots.set(`${lot.id}:${i}`, { lot, ring: toPx(poly[0]) }); };
    for (const s of lot.source_polygons || []) add(s.index, s.rings);
    if (lot.chunk_clipped === true) {
      const full = new Set(lot.full_polygon_indices || []);
      const idx = lot.polygon_indices || lot.polygons.map((_, i) => i);
      lot.polygons.forEach((p, li) => { if (full.has(idx[li] ?? li)) add(idx[li] ?? li, p); });
    } else lot.polygons.forEach((p, i) => add(i, p));
  }
}
const plans = new Map();
for (const [key, { lot, ring }] of lots) {
  plans.set(key, lot.wall_policy === "none" ? null
    : planLotWall(ring, { roadSegs: segs, seed: hashString(lot.id), blockSeed: hashString(lot.block_id || "") }));
}
const run = key => buildHouseSpec({ lotKey: key, lotKind: lots.get(key).lot.lot_kind ?? "regular", plan: plans.get(key) });

// 1) Passada fria (primeira execução do processo) com contadores por lote.
const rows = [];
for (const key of lots.keys()) {
  resetSpecCounters();
  const t = performance.now();
  const res = run(key);
  const ms = performance.now() - t;
  const plan = plans.get(key);
  let wM = null, dM = null, facing = null;
  if (plan?.ok && plan.frontIdx >= 0 && plan.rings?.inner) {
    const frame = buildFrame(plan.rings.inner, plan.frontIdx), ext = frameExtents(plan.rings.inner, frame);
    wM = +((ext.sMax - ext.sMin) / PPM).toFixed(1); dM = +(ext.tMax / PPM).toFixed(1); facing = screenFacing(frame);
  }
  rows.push({ key, coldMs: ms, reason: res.ok ? "ok" : res.reason, wM, dM, facing, ...specCounters, spec: res.ok ? res.spec : null });
}
// 2) Passadas quentes (JIT aquecido): melhor de 5 por lote.
for (const r of rows) r.warmMs = Infinity;
for (let pass = 0; pass < 5; pass++) {
  for (const r of rows) {
    const t = performance.now();
    run(r.key);
    r.warmMs = Math.min(r.warmMs, performance.now() - t);
  }
}
const pct = (arr, q) => arr[Math.min(arr.length - 1, Math.floor(arr.length * q))];
const summary = field => {
  const a = rows.map(r => r[field]).sort((x, y) => x - y);
  return `total ${a.reduce((x, y) => x + y, 0).toFixed(0)} ms | p50 ${pct(a, 0.5).toFixed(3)} | p95 ${pct(a, 0.95).toFixed(3)} | p99 ${pct(a, 0.99).toFixed(2)} | máx ${a[a.length - 1].toFixed(2)} ms`;
};
console.log(`lotes: ${rows.length}, casas: ${rows.filter(r => r.spec).length}`);
console.log("FRIA   :", summary("coldMs"));
console.log("QUENTE :", summary("warmMs"));
const sum = f => rows.reduce((a, r) => a + (r[f] || 0), 0);
console.log("contadores totais:", Object.fromEntries(Object.keys(specCounters).map(k => [k, sum(k)])));
const by = {};
for (const r of rows) { const b = by[r.reason] ||= { n: 0, cold: 0, warm: 0, rects: 0, maxWarm: 0 }; b.n++; b.cold += r.coldMs; b.warm += r.warmMs; b.rects += r.rects; b.maxWarm = Math.max(b.maxWarm, r.warmMs); }
for (const [k, v] of Object.entries(by)) console.log(`  ${k.padEnd(14)} ${String(v.n).padStart(5)} lotes | frio ${v.cold.toFixed(0)} ms | quente ${v.warm.toFixed(1)} ms (máx ${v.maxWarm.toFixed(2)}) | retângulos testados ${v.rects}`);
console.log("mais caros (por retângulos testados):");
for (const r of [...rows].sort((a, b) => b.rects - a.rects).slice(0, 6)) {
  console.log(`  ${r.reason.padEnd(10)} ${String(r.wM).padStart(5)}x${String(r.dM).padEnd(5)} m frente ${r.facing} | pares ${r.pairs} (podados ${r.pairsPruned}) t0 ${r.t0} retângulos ${r.rects} (arestas ok ${r.edgeOk}, caixa ok ${r.bboxOk}) | frio ${r.coldMs.toFixed(2)} ms quente ${r.warmMs.toFixed(3)} ms`);
}
console.log("mais lentos a frio:", [...rows].sort((a, b) => b.coldMs - a.coldMs).slice(0, 5).map(r => `${r.reason} ${r.wM}x${r.dM}m ${r.coldMs.toFixed(1)}ms`).join(" | "));

const all = {};
for (const r of rows) all[r.key] = r.spec ? JSON.stringify(r.spec) : `__${r.reason}`;
let signature = 0;
for (const k of Object.keys(all).sort()) signature = hashString(signature + k + all[k]);
console.log("assinatura de todos os specs:", signature);
if (opt("--dump")) { fs.writeFileSync(opt("--dump"), JSON.stringify(all)); console.log("specs gravados em", opt("--dump")); }
if (opt("--compare")) {
  const before = JSON.parse(fs.readFileSync(opt("--compare"), "utf8"));
  let diff = 0, missing = 0;
  for (const k of Object.keys(all)) { if (!(k in before)) missing++; else if (before[k] !== all[k]) diff++; }
  console.log(`comparação com ${path.basename(opt("--compare"))}: ${diff} specs diferentes, ${missing} lotes ausentes, ${Object.keys(all).length} lotes comparados`);
  process.exitCode = diff || missing ? 1 : 0;
}
