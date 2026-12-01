// Análise exploratória dos lotes reais para o sistema de casas (somente leitura).
// Uso: node scripts/analyze_house_lots.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "public", "data");
const segs = buildRoadSegments(JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8")));
const hash = str => { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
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

const kinds = {}, reasons = {}, dirs = { S: 0, N: 0, E: 0, W: 0, none: 0 };
const rot = Array(9).fill(0); // desvio do eixo da frente em relação à tela, faixas de 5 graus (0–45)
const W = [], D = [], vertexCounts = {};
let ok = 0;
for (const [key, { lot, ring }] of lots) {
  const k = `${lot.lot_kind ?? "regular"}/${lot.wall_policy ?? "-"}`;
  kinds[k] = (kinds[k] || 0) + 1;
  const plan = planLotWall(ring, { roadSegs: segs, seed: hash(lot.id), blockSeed: hash(lot.block_id || "") });
  if (!plan.ok) { reasons[plan.reason] = (reasons[plan.reason] || 0) + 1; continue; }
  ok++;
  const n = plan.rings.inner.length;
  vertexCounts[n] = (vertexCounts[n] || 0) + 1;
  if (plan.frontIdx < 0) { dirs.none++; continue; }
  const a = plan.rings.center[plan.frontIdx], b = plan.rings.center[(plan.frontIdx + 1) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  let v = { x: -u.y, y: u.x };
  const c = plan.rings.center.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 });
  if ((c.x - a.x) * v.x + (c.y - a.y) * v.y < 0) v = { x: -v.x, y: -v.y };
  const out = { x: -v.x, y: -v.y }; // normal para fora (rua); "S" = fachada voltada para o sul da tela (y+)
  const dir = Math.abs(out.y) >= Math.abs(out.x) ? (out.y > 0 ? "S" : "N") : (out.x > 0 ? "E" : "W");
  dirs[dir]++;
  const ang = Math.abs((Math.atan2(u.y, u.x) * 180 / Math.PI) % 90);
  const dev = Math.min(ang, 90 - ang);
  rot[Math.min(8, Math.floor(dev / 5))]++;
  let tMax = 0, sMin = Infinity, sMax = -Infinity;
  for (const p of plan.rings.inner) {
    const t = (p.x - a.x) * v.x + (p.y - a.y) * v.y, s = (p.x - a.x) * u.x + (p.y - a.y) * u.y;
    tMax = Math.max(tMax, t); sMin = Math.min(sMin, s); sMax = Math.max(sMax, s);
  }
  W.push((sMax - sMin) / PPM); D.push(tMax / PPM);
}
const pct = (arr, q) => { const s = [...arr].sort((x, y) => x - y); return s[Math.floor(s.length * q)]?.toFixed(1); };
console.log("lotes (fonte completa):", lots.size, "| com plano de muro:", ok);
console.log("tipos lot_kind/wall_policy:", kinds);
console.log("motivos sem plano:", reasons);
console.log("vértices do anel interno:", vertexCounts);
console.log("direção da frente na tela:", dirs);
console.log("desvio do eixo da frente (faixas de 5°, 0–45):", rot);
console.log("largura (m) p10/p50/p90:", pct(W, 0.1), pct(W, 0.5), pct(W, 0.9));
console.log("profundidade (m) p10/p50/p90:", pct(D, 0.1), pct(D, 0.5), pct(D, 0.9));
