// Testes de faces 2D das casas (visibilidade, contenção, orçamento) e do LOD das casas.
// Uso: node scripts/test_house_faces.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { buildHouseFaces, commandBudget } from "../src/scenes/houses/houseFaces.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import WorldLODManager from "../src/scenes/WorldLODManager.js";
import { pointInRing } from "../src/utils/geometry.js";

let failures = 0, passes = 0;
const check = (name, cond, detail = "") => {
  if (cond) { passes++; return; }
  failures++;
  console.error(`FALHOU: ${name}${detail ? " -> " + detail : ""}`);
};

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

const segDistance = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
const insideOrNear = (p, ring, tol) => pointInRing(p, ring) ||
  ring.some((a, i) => segDistance(p, a, ring[(i + 1) % ring.length]) <= tol);

console.log("# Faces das casas nos lotes reais");
let houses = 0, noWall = 0, noRoof = 0, outside = 0, bad = 0, nonDet = 0;
const budgets = { level0: [], level1: [], level3: [] };
const sideCount = {};
for (const [key, { lot, ring }] of lots) {
  const plan = lot.wall_policy === "none" ? null
    : planLotWall(ring, { roadSegs: segs, seed: hashString(lot.id), blockSeed: hashString(lot.block_id || "") });
  const res = buildHouseSpec({ lotKey: key, lotKind: lot.lot_kind ?? "regular", plan });
  if (!res.ok) continue;
  houses++;
  const set = buildHouseFaces(res.spec);
  const again = buildHouseFaces(res.spec);
  if (JSON.stringify(set) !== JSON.stringify(again)) nonDet++;
  if (!set.faces.some(f => f.kind === "wall")) noWall++;
  if (!set.faces.some(f => f.kind === "roof")) noRoof++;
  const walls = set.faces.filter(f => f.kind === "wall").map(f => f.side).sort().join("+");
  sideCount[walls] = (sideCount[walls] || 0) + 1;
  let seenRoof = false, orderBad = false;
  for (const f of set.faces) {
    if (f.kind !== "wall") seenRoof = true; else if (seenRoof) orderBad = true;
    for (const p of f.pts) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) bad++;
      else if (!insideOrNear(p, set.silhouette, 2)) outside++;
    }
  }
  if (orderBad) bad++;
  const b = commandBudget(set);
  budgets.level0.push(b.level0); budgets.level1.push(b.level1); budgets.level3.push(b.level3);
}
const stat = a => `média ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)}, máx ${Math.max(...a)}`;
console.log(`casas: ${houses}`);
console.log("paredes visíveis por casa:", sideCount);
console.log("comandos de desenho por casa — LOD0:", stat(budgets.level0), "| LOD1/2:", stat(budgets.level1), "| LOD3:", stat(budgets.level3));
check("faces determinísticas", nonDet === 0, String(nonDet));
check("toda casa mostra ao menos uma parede", noWall === 0, String(noWall));
check("toda casa mostra telhado", noRoof === 0, String(noRoof));
check("pontos finitos e paredes desenhadas antes do telhado", bad === 0, String(bad));
check("nenhuma face sai da silhueta da casa", outside === 0, String(outside));
check("orçamento LOD0 <= 150 comandos por casa", Math.max(...budgets.level0) <= 150, String(Math.max(...budgets.level0)));
check("LOD1/2 reduz o custo em relação ao LOD0", Math.max(...budgets.level1) < Math.min(...budgets.level0) + 40);

console.log("\n# LOD das casas (mesmo WorldLODManager, sem sistema novo)");
const vis = () => ({ visible: false, setVisible(v) { this.visible = v; } });
const mgr = new WorldLODManager();
const chunk = { lodLayers: {} };
const obj = { body: vis(), detail: vis(), far: vis() };
mgr.register(chunk, "houseBody", obj.body);
mgr.register(chunk, "houseDetail", obj.detail);
mgr.register(chunk, "houseFar", obj.far);
const expectations = [[1.2, 0, [1, 1, 0]], [0.7, 1, [1, 0, 0]], [0.4, 2, [1, 0, 0]], [0.2, 3, [0, 0, 1]]];
for (const [zoom, level, [b, d, f]] of expectations) {
  const m = new WorldLODManager();
  const c = { lodLayers: {} }, o = { body: vis(), detail: vis(), far: vis() };
  m.register(c, "houseBody", o.body); m.register(c, "houseDetail", o.detail); m.register(c, "houseFar", o.far);
  m.update(zoom, [c]);
  check(`zoom ${zoom}: nível ${level}`, m.level === level, String(m.level));
  check(`zoom ${zoom}: corpo/detalhe/distante`, o.body.visible === !!b && o.detail.visible === !!d && o.far.visible === !!f,
    JSON.stringify([o.body.visible, o.detail.visible, o.far.visible]));
}
// Varredura de zoom: o corpo e a silhueta distante nunca ficam visíveis juntos nem ambos ocultos.
let both = 0, neither = 0, flips = 0, lastKey = "";
for (const dir of [-1, 1]) {
  for (let i = 0; i <= 110; i++) {
    const zoom = dir < 0 ? 1.2 - i * 0.01 : 0.1 + i * 0.01;
    mgr.update(zoom, [chunk]);
    if (obj.body.visible && obj.far.visible) both++;
    if (!obj.body.visible && !obj.far.visible) neither++;
    const k = `${obj.body.visible}${obj.detail.visible}${obj.far.visible}`;
    if (k !== lastKey) { flips++; lastKey = k; }
  }
}
check("nunca duplica (corpo + distante juntos)", both === 0, String(both));
check("nunca some por completo durante a mudança de zoom", neither === 0, String(neither));
console.log(`trocas de visibilidade em duas varreduras de zoom: ${flips}`);

console.log(`\n${passes} verificações ok, ${failures} falhas`);
process.exit(failures ? 1 : 0);
