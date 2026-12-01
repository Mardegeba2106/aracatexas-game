// Testes dos quads texturizados das casas (cobertura exata das faces, UV dentro do quadro, orçamento).
// Uso: node scripts/test_house_quads.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { buildHouseFaces } from "../src/scenes/houses/houseFaces.js";
import { buildHouseQuads, packQuadStrip } from "../src/scenes/houses/houseQuads.js";
import { hashString } from "../src/scenes/houses/houseRng.js";

let failures = 0, passes = 0;
const check = (name, cond, detail = "") => {
  if (cond) { passes++; return; }
  failures++;
  console.error(`FALHOU: ${name}${detail ? " -> " + detail : ""}`);
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const atlasJson = JSON.parse(fs.readFileSync(path.join(root, "public", "assets", "houses", "proto", "houses_proto.json"), "utf8"));
const atlas = { w: atlasJson.meta.size.w, h: atlasJson.meta.size.h, frames: {} };
for (const [name, f] of Object.entries(atlasJson.frames)) atlas.frames[name] = f.frame;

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

const area = pts => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a.x * b.y - b.x * a.y; }
  return Math.abs(s) / 2;
};
const finite = p => Number.isFinite(p.x) && Number.isFinite(p.y);

let houses = 0, badNum = 0, badUV = 0, badArea = 0, outside = 0, nonDet = 0, badPack = 0;
const bodyN = [], detailN = [], verts = [];
let worstArea = 0;
for (const [key, { lot, ring }] of lots) {
  const plan = lot.wall_policy === "none" ? null
    : planLotWall(ring, { roadSegs: segs, seed: hashString(lot.id), blockSeed: hashString(lot.block_id || "") });
  const res = buildHouseSpec({ lotKey: key, lotKind: lot.lot_kind ?? "regular", plan });
  if (!res.ok) continue;
  houses++;
  const spec = res.spec, set = buildHouseFaces(spec);
  const q = buildHouseQuads(spec, set, atlas);
  if (JSON.stringify(q) !== JSON.stringify(buildHouseQuads(spec, set, atlas))) nonDet++;

  const xs = spec.silhouette.map(p => p.x), ys = spec.silhouette.map(p => p.y);
  const box = { minX: Math.min(...xs) - 3, maxX: Math.max(...xs) + 3, minY: Math.min(...ys) - 3, maxY: Math.max(...ys) + 3 };
  const sums = new Map();
  for (const quad of [...q.body, ...q.detail]) {
    for (const p of [quad.tl, quad.bl, quad.tr, quad.br]) {
      if (!finite(p)) badNum++;
      else if (p.x < box.minX || p.x > box.maxX || p.y < box.minY || p.y > box.maxY) outside++;
    }
    const fr = atlas.frames[quad.frame];
    const [u0, v0, u1, v1] = quad.uv;
    const e = 1e-6;
    if (!(u1 > u0 && v1 > v0) || u0 < fr.x / atlas.w - e || u1 > (fr.x + fr.w) / atlas.w + e ||
        v0 < fr.y / atlas.h - e || v1 > (fr.y + fr.h) / atlas.h + e) badUV++;
    if (quad.layer === "body") sums.set(quad.group, (sums.get(quad.group) || 0) + area([quad.tl, quad.tr, quad.br, quad.bl]));
  }
  // Cobertura: os ladrilhos de cada face somam exatamente a área da face (sem buracos nem sobreposição).
  set.faces.forEach((f, i) => {
    const target = area(f.pts), got = sums.get(i + 1) || 0;
    const err = Math.abs(target - got);
    worstArea = Math.max(worstArea, target ? err / target : err);
    if (target > 4 && err > Math.max(2, target * 0.02)) badArea++;
  });
  const pack = packQuadStrip(q.body, { x: 0, y: 0 });
  if (pack.count !== q.body.length * 6 - 2 || pack.vertices.length !== pack.count * 2 || pack.uv.length !== pack.count * 2 ||
      pack.colors.length !== pack.count) badPack++;
  bodyN.push(q.body.length); detailN.push(q.detail.length); verts.push(pack.count + packQuadStrip(q.detail, { x: 0, y: 0 }).count);
}
const stat = a => `média ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)}, máx ${Math.max(...a)}`;
console.log(`casas: ${houses}`);
console.log("quads de corpo por casa:", stat(bodyN), "| quads de detalhe:", stat(detailN));
console.log("vértices por casa (as duas tiras):", stat(verts), "| pior erro de cobertura:", (worstArea * 100).toFixed(2) + "%");
check("quads determinísticos", nonDet === 0, String(nonDet));
check("coordenadas finitas", badNum === 0, String(badNum));
check("UV dentro do quadro do atlas e não degenerado", badUV === 0, String(badUV));
check("ladrilhos cobrem cada face com precisão (2%)", badArea === 0, String(badArea));
check("nenhum quad fora da silhueta da casa", outside === 0, String(outside));
check("tira de triângulos: contagem de vértices e arrays coerentes", badPack === 0, String(badPack));
check("orçamento: no máximo 220 vértices-quad por casa no corpo", Math.max(...bodyN) * 6 <= 220 * 6);

// Junções da tira: o vértice duplicado entre quads garante triângulos degenerados.
{
  const q = [
    { tl: { x: 0, y: 0 }, bl: { x: 0, y: 10 }, tr: { x: 5, y: 0 }, br: { x: 5, y: 10 }, uv: [0, 0, 1, 1], tint: 1 },
    { tl: { x: 20, y: 0 }, bl: { x: 20, y: 10 }, tr: { x: 25, y: 0 }, br: { x: 25, y: 10 }, uv: [0, 0, 1, 1], tint: 2 }
  ];
  const p = packQuadStrip(q, { x: 0, y: 0 });
  const v = i => [p.vertices[i * 2], p.vertices[i * 2 + 1]].join(",");
  check("junção: BR do primeiro repetido", v(3) === v(4), `${v(3)} vs ${v(4)}`);
  check("junção: TL do segundo repetido", v(5) === v(6), `${v(5)} vs ${v(6)}`);
  check("tira com 2 quads tem 10 vértices", p.count === 10, String(p.count));
}
console.log(`\n${passes} verificações ok, ${failures} falhas`);
process.exit(failures ? 1 : 0);
