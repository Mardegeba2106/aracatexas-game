// Testes da busca do modo dev (núcleo, sem navegador), com os dados reais do mapa.
// Uso: node scripts/test_world_search.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { buildSearchIndex, searchIndex, norm } from "../src/dev/worldSearchCore.js";

let failures = 0, passes = 0;
const check = (name, cond, detail = "") => { if (cond) { passes++; return; } failures++; console.error(`FALHOU: ${name}${detail ? " -> " + detail : ""}`); };
const pointInRing = (p, ring) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "public", "data");
const mapData = JSON.parse(fs.readFileSync(path.join(dataDir, "map.json"), "utf8"));
const roadSegs = buildRoadSegments(JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8")));
const toPx = ring => ring.map(p => ({ x: p[0] * PPM, y: -p[1] * PPM }));

console.log("# Normalização");
check("acentos e maiúsculas somem", norm("Edícula Área GOURMET Ipê") === "edicula area gourmet ipe");

console.log("\n# Índice");
const index = buildSearchIndex({ mapData, roadSegs });
const again = buildSearchIndex({ mapData, roadSegs });
const s = index.stats;
console.log(`lotes: ${s.lots} | casas: ${s.houses} | propriedades: ${s.properties} | plantas: ${s.plants} | ruas: ${s.streets} | entradas: ${s.entries} | ${s.ms.toFixed(0)} ms`);
check("índice determinístico", JSON.stringify(index.entries) === JSON.stringify(again.entries) && again.stats.entries === s.entries);
check("todas as posições são números válidos", index.entries.every(e => Number.isFinite(e.x) && Number.isFinite(e.y)));
check("tempo de montagem razoável (< 30 s)", s.ms < 30000, `${s.ms.toFixed(0)} ms`);

// As casas do índice (feito a partir do map.json) precisam ser exatamente as que o jogo desenha (feito a partir das chunks).
const chunkKeys = new Set();
for (const f of fs.readdirSync(path.join(dataDir, "chunks"))) {
  if (!f.endsWith(".json")) continue;
  const d = JSON.parse(fs.readFileSync(path.join(dataDir, "chunks", f), "utf8"));
  for (const lot of d.lots || []) {
    const add = (i, poly) => {
      if (poly?.length !== 1) return;
      const key = `${lot.id}:${i}`;
      const plan = lot.wall_policy === "none" ? null
        : planLotWall(toPx(poly[0]), { roadSegs, seed: hashString(lot.id), blockSeed: hashString(lot.block_id || "") });
      if (buildHouseSpec({ lotKey: key, lotKind: lot.lot_kind ?? "regular", plan }).ok) chunkKeys.add(key);
    };
    for (const sp of lot.source_polygons || []) add(sp.index, sp.rings);
    if (lot.chunk_clipped === true) {
      const full = new Set(lot.full_polygon_indices || []);
      const idx = lot.polygon_indices || lot.polygons.map((_, i) => i);
      lot.polygons.forEach((p, li) => { if (full.has(idx[li] ?? li)) add(idx[li] ?? li, p); });
    } else lot.polygons.forEach((p, i) => add(i, p));
  }
}
const indexKeys = new Set(index.entries.filter(e => e.kind === "casa").map(e => e.lotKey));
check(`casas do índice = casas desenhadas pelo jogo (${chunkKeys.size})`,
  indexKeys.size === chunkKeys.size && [...indexKeys].every(k => chunkKeys.has(k)), `${indexKeys.size} x ${chunkKeys.size}`);
check("uma entrada de planta por planta do jardim", index.entries.filter(e => e.kind === "planta").length === s.plants);

console.log("\n# Consultas");
const ringOf = new Map();
for (const lot of mapData.lots) lot.polygons.forEach((p, i) => { if (p.length === 1) ringOf.set(`${lot.id}:${i}`, toPx(p[0])); });
const pilot = index.entries.find(e => e.kind === "casa" && e.lotKey === "lot_054c74283cce_b:0");
check("casa do lote piloto encontrada", !!pilot);
const origin = pilot ? { x: pilot.x, y: pilot.y } : { x: 0, y: 0 };

const q = (text, opts = {}) => searchIndex(index, text, { origin, limit: 50, ...opts });
const pools = q("piscina", { limit: 100000 });
console.log(`"piscina": ${pools.total} resultados | "garagem": ${q("garagem").total} | "mangueira": ${q("mangueira").total} | "avenida brasilia": ${q("avenida brasilia").total}`);
check("há piscinas", pools.total > 0);
check("cada piscina fica dentro do seu lote", pools.results.every(e => pointInRing(e, ringOf.get(e.lotKey))));
check("todo item de propriedade/casa fica dentro do seu lote",
  index.entries.filter(e => ["casa", "propriedade", "planta"].includes(e.kind)).every(e => pointInRing(e, ringOf.get(e.lotKey))));
check("busca ignora acentos", q("edicula").total === q("edícula").total && q("edicula").total > 0);
check("busca ignora maiúsculas", q("PISCINA").total === pools.total);
check("resultados ordenados do mais perto para o mais longe", q("garagem").results.every((r, i, a) => i === 0 || a[i - 1].distance <= r.distance));
check("várias palavras restringem (piscina alto padrão)", q("piscina alto padrao", { limit: 100000 }).total <= pools.total && q("piscina alto padrao").total > 0);
check("mangueira só devolve mangueiras", q("mangueira").results.every(e => e.kind === "planta" && e.label === "Mangueira"));
check("busca pelo código do lote acha o lote", q("lot_054c74283cce").results.some(e => e.kind === "lote"));
check("consulta vazia e sem resultado", q("").total === 0 && q("   ").total === 0 && q("zzzzqqq").total === 0);
const av = q("avenida brasilia");
check("rua encontrada, com o ponto mais próximo", av.total > 0 && av.results[0].kind === "rua" && Number.isFinite(av.results[0].distance));
check("rua: o ponto vem de uma linha real da rua", (() => {
  const street = [...index.streets.values()].find(x => norm(x.label).includes("avenida brasilia"));
  return street.lines.some(l => l.some(p => p.x === av.results[0].x && p.y === av.results[0].y));
})());
check("portão encontrado", q("portao").total > 0);
check("origem diferente muda a ordem (mais perto primeiro de verdade)", (() => {
  const far = searchIndex(index, "piscina", { origin: { x: 100000, y: 100000 }, limit: 1 }).results[0];
  const near = q("piscina", { limit: 1 }).results[0];
  return near.distance <= far.distance && near.distance < 1e6;
})());

console.log(`\n${passes} verificações ok, ${failures} falhas`);
process.exit(failures ? 1 : 0);
