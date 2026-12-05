// Valida os props de rua (árvores e postes) contra TODAS as vias reais do mapa.
// Uso: node scripts/test_street_props.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRoadSegments, segDist } from "../src/scenes/lotWalls.js";
import { planStreetProps, PROP_RULES } from "../src/scenes/streetProps.js";
import { ySortDepth, DEPTH } from "../src/scenes/depthLayers.js";
import { overheadCutY, propCollisionShape } from "../src/scenes/environmentAssets.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "public", "data");
const PPM = 16, CS = 512;
const hash = v => { let h = 2166136261; for (const c of String(v)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const toW = pt => ({ x: pt[0] * PPM, y: -pt[1] * PPM });
const roadIndex = JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8"));
const hardSegs = buildRoadSegments(roadIndex).filter(s => !s.soft);
const catalog = JSON.parse(fs.readFileSync(path.join(root, "public/assets/environment/expansao-visual/catalogo.json"), "utf8"));
const meta = id => catalog.find(e => e.id === id);

const sidewalkMeters = road => {
  const hw = String(road.feature.highway || "").toLowerCase();
  const nm = String(road.feature.name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (nm.includes("avenida brasilia")) return 6;
  if (["service","services","footway","path","busway","cycleway","steps","pedestrian","track","motorway","motorway_link","trunk","trunk_link"].includes(hw)) return 0;
  return ({ primary: 4, primary_link: 3, secondary: 3.2, secondary_link: 2.6, tertiary: 2.5, tertiary_link: 2.5, residential: 1.8, unclassified: 1.8 })[hw] ?? 0;
};

let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.error("FALHA:", msg); } };

const all = []; const ids = new Set();
let onRoad = 0, curb = 0, otherWalk = 0, dupIds = 0;
const files = fs.readdirSync(path.join(dataDir, "chunks")).filter(f => f.endsWith(".json"));
for (const f of files) {
  const [cx, cy] = f.replace(".json", "").split("_").map(Number);
  const raw = JSON.parse(fs.readFileSync(path.join(dataDir, "chunks", f), "utf8"));
  const rect = { minX: cx * CS, minY: cy * CS, maxX: (cx + 1) * CS, maxY: (cy + 1) * CS };
  const near = hardSegs.filter(s => s.maxX >= rect.minX - 200 && s.minX <= rect.maxX + 200 && s.maxY >= rect.minY - 200 && s.minY <= rect.maxY + 200);
  const roads = (raw.roads || []).map(r => ({ feature: r, lines: (r.lines || []).map(l => l.map(toW)).filter(l => l.length > 1) })).filter(r => r.lines.length);
  const run = () => planStreetProps({ roads, rect, chunkKey: f.replace(".json", ""), nearSegs: near, hash, getSidewalkMeters: sidewalkMeters, ppm: PPM });
  const a = run(), b = run();
  check(JSON.stringify(a) === JSON.stringify(b), `não determinístico em ${f}`);
  for (const p of a) {
    all.push(p);
    if (ids.has(p.id)) dupIds++; ids.add(p.id);
    const r = p.kind === "post" ? PROP_RULES.postRadius : PROP_RULES.treeRadius;
    for (const s of hardSegs) {
      if (p.x < s.minX || p.x > s.maxX || p.y < s.minY || p.y > s.maxY) continue;
      const d = segDist(p.x, p.y, s.ax, s.ay, s.bx, s.by);
      if (d < s.half) onRoad++;
      else if (d < s.half + PROP_RULES.curb) curb++;
      if (d < s.half + PROP_RULES.curb + r && d >= s.half + PROP_RULES.curb) { /* encostado, tolerado */ }
    }
  }
}
const posts = all.filter(p => p.kind === "post").length, trees = all.filter(p => p.kind === "tree").length;
console.log(`props: ${all.length} (${posts} postes, ${trees} árvores) em ${files.length} chunks`);
check(onRoad === 0, `${onRoad} props sobre o asfalto`);
check(curb === 0, `${curb} props sobre o meio-fio`);
check(dupIds === 0, `${dupIds} IDs duplicados`);
check(all.length > 800, "poucos props gerados (algo foi rejeitado demais)");

// catálogo: sprites existem, colisão definida, camadas coerentes
for (const id of new Set(all.map(p => p.spriteId))) {
  const m = meta(id);
  check(!!m, `sprite ${id} ausente do catálogo`);
  if (!m) continue;
  const shape = propCollisionShape(m, 100, 100);
  check(!!shape, `${id} sem colisão derivável`);
  if (id.startsWith("tree_")) check(overheadCutY(m) !== null, `${id} sem camada superior (copa)`);
}
// y-sort: monotônico e dentro da faixa; copa acima de qualquer coisa y-sorted
let prev = -Infinity;
for (const y of [-12000, -5000, 0, 5000, 12000]) { const d = ySortDepth(y); check(d > prev && d >= DEPTH.SORT_MIN && d <= DEPTH.SORT_MAX, `ySortDepth(${y})`); prev = d; }
check(DEPTH.OVERHEAD > DEPTH.SORT_MAX, "overhead precisa ficar acima do y-sort");
check(ySortDepth(5) < ySortDepth(6), "y-sort sem resolução em 1 px");

if (failures) { console.error(`\n${failures} falha(s)`); process.exit(1); }
console.log("OK: nenhum prop em pista/meio-fio, IDs únicos, determinístico, catálogo e camadas coerentes");
