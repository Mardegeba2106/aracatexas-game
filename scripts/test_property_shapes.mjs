// Testes das formas e do desenhista de propriedades (sem navegador): formas de TODOS os lotes reais,
// mais uma simulação do PropertyRenderer com um "Phaser falso" que só registra os comandos de desenho.
// Uso: node scripts/test_property_shapes.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { composeProperty } from "../src/scenes/houses/lotComposer.js";
import { buildPropertyShapes } from "../src/scenes/houses/propertyShapes.js";
import { commandBudget } from "../src/scenes/houses/houseFaces.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { polygonInsideRing } from "../src/scenes/houses/houseGeometry.js";
import HouseRenderer from "../src/scenes/houses/HouseRenderer.js";
import PropertyRenderer, { PILOT_LOTS } from "../src/scenes/houses/PropertyRenderer.js";

let failures = 0, passes = 0;
const check = (name, cond, detail = "") => { if (cond) { passes++; return; } failures++; console.error(`FALHOU: ${name}${detail ? " -> " + detail : ""}`); };
const finite = poly => poly.every(p => Number.isFinite(p.x) && Number.isFinite(p.y));

// ---------------------------------------------------------------- dados reais
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "public", "data");
const segs = buildRoadSegments(JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8")));
const toPx = ring => ring.map(p => ({ x: p[0] * PPM, y: -p[1] * PPM }));
const lots = new Map();
for (const f of fs.readdirSync(path.join(dataDir, "chunks"))) {
  if (!f.endsWith(".json")) continue;
  const d = JSON.parse(fs.readFileSync(path.join(dataDir, "chunks", f), "utf8"));
  for (const lot of d.lots || []) {
    const add = (i, poly) => { if (poly?.length === 1) lots.set(`${lot.id}:${i}`, { lot, index: i, ring: toPx(poly[0]) }); };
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

// ---------------------------------------------------------------- formas de todos os lotes
console.log("# Formas de todos os lotes reais");
let n = 0, nonFinite = 0, poolOut = 0, pathOut = 0, slabOut = 0, noFaces = 0, behind = 0, front = 0, plantsTotal = 0, gourmetBad = 0;
let budgetSum = 0, budgetMax = 0, t0 = performance.now();
for (const [key, { lot }] of lots) {
  const plan = plans.get(key);
  const house = buildHouseSpec({ lotKey: key, lotKind: lot.lot_kind ?? "regular", plan });
  if (!house.ok) continue;
  const prop = composeProperty({ lotKey: key, plan, houseResult: house });
  if (!prop.ok) continue;
  const shapes = buildPropertyShapes(prop.property, house.spec);
  n++;
  const inner = plan.rings.inner;
  let cmds = 0;
  for (const s of shapes.solids) {
    if (!s.set.faces.length) noFaces++;
    if (!finite(s.set.silhouette) || !s.set.faces.every(f => finite(f.pts))) nonFinite++;
    s.behind ? behind++ : front++;
    if (s.kind === "gourmet" && (s.posts.length !== 4 || s.set.faces.some(f => f.kind === "wall"))) gourmetBad++;
    if (s.kind !== "gourmet" && s.posts.length !== 0) gourmetBad++;
    cmds += commandBudget(s.set).level0;
  }
  for (const g of shapes.ground) {
    const polys = (g.kind === "pool" ? [g.deck, g.water] : g.rects).map(rc => rc.poly);
    for (const p of polys) {
      if (!finite(p)) nonFinite++;
      if (!polygonInsideRing(p, inner)) {
        if (g.kind === "pool") poolOut++; else if (g.kind === "path") pathOut++; else { slabOut++; console.error(`  piso fora do lote: ${key} (${g.kind}) ${JSON.stringify({ poly: p, comp: prop.property.components.find(c => c.kind === g.kind)?.corners, ring: inner })}`); }
      }
    }
    cmds += polys.length * 2;
  }
  plantsTotal += shapes.decor.length;
  budgetSum += cmds; budgetMax = Math.max(budgetMax, cmds);
}
const ms = performance.now() - t0;
console.log(`propriedades: ${n} | garagem/edícula atrás da casa: ${behind}, na frente: ${front}`);
console.log(`comandos de desenho extras por propriedade (LOD 0): média ${(budgetSum / n).toFixed(1)}, máximo ${budgetMax} | formas: ${(ms / n).toFixed(2)} ms/propriedade (incluindo casa e composição)`);
check("nenhuma coordenada inválida (NaN/Infinity)", nonFinite === 0, String(nonFinite));
check("todo volume (garagem/edícula) tem faces visíveis", noFaces === 0, String(noFaces));
check("piscina (com borda) dentro do lote", poolOut === 0, String(poolOut));
check("caminho dentro do lote", pathOut === 0, String(pathOut));
check("pátio, corredor e vaga descoberta dentro do lote", slabOut === 0, String(slabOut));
check("cobertura gourmet: só telhado e 4 postes; demais volumes sem postes", gourmetBad === 0, String(gourmetBad));
console.log(`plantas no jardim: ${plantsTotal} (${(plantsTotal / n).toFixed(1)} por propriedade)`);
check("garagens/edículas em ambas as camadas de profundidade (atrás e na frente)", behind > 0 && front > 0);

// ---------------------------------------------------------------- PropertyRenderer com Phaser falso
console.log("\n# PropertyRenderer (Phaser falso)");
class FakeGraphics {
  constructor() { this.cmds = 0; this.bad = 0; this.depth = null; }
  setDepth(d) { this.depth = d; return this; }
  fillStyle() { this.cmds++; return this; }
  lineStyle() { this.cmds++; return this; }
  fillPoints(p) { this.cmds++; if (!finite(p)) this.bad++; return this; }
  strokePoints(p) { this.cmds++; if (!finite(p)) this.bad++; return this; }
  lineBetween(a, b, c, d) { this.cmds++; if (![a, b, c, d].every(Number.isFinite)) this.bad++; return this; }
}
function makeManager(removed = new Set()) {
  const m = {
    chunkSize: 512, wallRoadSegments: [1],
    scene: { add: { graphics: () => new FakeGraphics() } },
    getLotWallPlan: (item, idx) => plans.get(`${item.feature.id}:${idx}`),
    modRendered: id => !removed.has(id),
    addWorldObject: (chunk, obj, layer) => { chunk.objects.push({ obj, layer }); return obj; }
  };
  return { m };
}
const houseRendererFor = m => {
  const hr = Object.create(HouseRenderer.prototype);
  hr.manager = m; hr.specs = new Map(); hr.faces = new Map(); hr.stats = { specsBuilt: 0, specHits: 0 };
  return hr;
};
// item.polygons é um array de polígonos; o índice do polígono vira o lotKey, então simulamos o índice real.
const itemFor = key => {
  const { lot, index } = lots.get(key);
  const polygons = []; polygons[index] = [];
  return { feature: { id: lot.id, lot_kind: lot.lot_kind ?? "regular", chunk_clipped: false }, polygons };
};

const pilotResults = [];
for (const key of PILOT_LOTS) {
  check(`piloto ${key} existe nos dados reais`, lots.has(key));
  if (!lots.has(key)) continue;
  const plan = plans.get(key);
  const ownerCx = Math.floor(plan.anchor.x / 512), ownerCy = Math.floor(plan.anchor.y / 512);
  const { m } = makeManager();
  const houses = houseRendererFor(m);
  const pr = new PropertyRenderer(m, houses, "1");
  const draw = (cx, cy) => {
    const chunk = { cx, cy, key: `${cx},${cy}`, objects: [] };
    pr.drawChunk(chunk, { lots: [itemFor(key)], editorHidden: [] });
    return chunk;
  };
  const owner = draw(ownerCx, ownerCy);
  check(`piloto ${key}: desenhado na chunk dona`, owner.propertyKeys.length === 1);
  const gfx = owner.objects.map(o => o.obj);
  check(`piloto ${key}: gráficos registrados na chunk (descarregam com ela)`, gfx.length >= 1 && gfx.length <= 7, String(gfx.length));
  check(`piloto ${key}: algum comando de desenho`, gfx.reduce((s, g) => s + g.cmds, 0) > 0);
  check(`piloto ${key}: sem coordenadas inválidas`, gfx.every(g => g.bad === 0));
  check(`piloto ${key}: camadas de LOD conhecidas`, owner.objects.every(o => ["properties", "houseBody", "houseDetail", "houseFar"].includes(o.layer)));
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => draw(ownerCx + dx, ownerCy + dy));
  check(`piloto ${key}: chunks vizinhas não duplicam a propriedade`, neighbors.every(c => c.propertyKeys.length === 0 && c.objects.length === 0));
  const again = draw(ownerCx, ownerCy);
  check(`piloto ${key}: recarregar a chunk dá o mesmo resultado`,
    again.objects.reduce((s, o) => s + o.obj.cmds, 0) === gfx.reduce((s, g) => s + g.cmds, 0));
  // casa removida pelo editor => propriedade some junto
  const mm = makeManager(new Set([`house:${key}`]));
  const pr2 = new PropertyRenderer(mm.m, houseRendererFor(mm.m), "1");
  const hidden = { cx: ownerCx, cy: ownerCy, key: "h", objects: [] };
  pr2.drawChunk(hidden, { lots: [itemFor(key)], editorHidden: [] });
  check(`piloto ${key}: casa removida pelo editor => sem propriedade`, hidden.propertyKeys.length === 0 && hidden.objects.length === 0);
  pilotResults.push(`${key}: ${gfx.length} gráficos, ${gfx.reduce((s, g) => s + g.cmds, 0)} comandos`);
}
console.log(pilotResults.join("\n"));
{
  // Fora do conjunto piloto, o modo "1" não desenha nada; o modo "all" desenha qualquer lote com casa.
  const other = [...lots.keys()].find(k => !PILOT_LOTS.has(k) && plans.get(k) && buildHouseSpec({ lotKey: k, lotKind: lots.get(k).lot.lot_kind ?? "regular", plan: plans.get(k) }).ok);
  const plan = plans.get(other), cx = Math.floor(plan.anchor.x / 512), cy = Math.floor(plan.anchor.y / 512);
  for (const [mode, expected] of [["1", 0], ["all", 1]]) {
    const { m } = makeManager();
    const pr = new PropertyRenderer(m, houseRendererFor(m), mode);
    const chunk = { cx, cy, key: "x", objects: [] };
    pr.drawChunk(chunk, { lots: [itemFor(other)], editorHidden: [] });
    check(`modo ${mode}: ${expected ? "desenha" : "não desenha"} lote fora do piloto`, chunk.propertyKeys.length === expected);
  }
}

// ---------------------------------------------------------------- com atlas, texturas e sprites simulados
console.log("\n# PropertyRenderer com atlas e texturas simulados (todos os lotes)");
{
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "public", "assets", "environment", "expansao-visual", "catalogo.json"), "utf8"));
  const catalogIds = new Set(catalog.map(a => a.id));
  class FakeTile {
    constructor(x, y, w, h, key, frame) { Object.assign(this, { x, y, w, h, key, frame, rot: 0, depth: null }); }
    setOrigin() { return this; }
    setRotation(r) { this.rot = r; return this; }
    setDepth(d) { this.depth = d; return this; }
  }
  const made = { tiles: [], plants: [], canvases: [] };
  const scene = {
    add: { graphics: () => new FakeGraphics(), tileSprite: (...a) => { const t = new FakeTile(...a); made.tiles.push(t); return t; } },
    textures: {
      exists: k => k.startsWith("exp-") || made.canvases.includes(k),
      createCanvas: k => { made.canvases.push(k); return { getContext: () => new Proxy({}, { set: () => true, get: () => () => {} }), refresh() {} }; }
    },
    cache: { json: { get: () => catalog } }
  };
  const m = {
    chunkSize: 512, wallRoadSegments: [1], scene,
    getLotWallPlan: (item, idx) => plans.get(`${item.feature.id}:${idx}`),
    modRendered: () => true,
    addWorldObject: (chunk, obj, layer) => { chunk.objects.push({ obj, layer }); return obj; },
    addLayeredSprite: (chunk, x, y, atlas, frame, meta, opts) => { made.plants.push({ x, y, atlas, frame, meta, opts }); chunk.objects.push({ obj: {}, layer: opts.lodLayer }); }
  };
  const pr = new PropertyRenderer(m, houseRendererFor(m), "all");
  check("texturas da piscina criadas uma vez (água e borda)", made.canvases.length === 2 && new Set(made.canvases).size === 2);
  const cornersOf = t => [[0, 0], [t.w, 0], [t.w, t.h], [0, t.h]].map(([a, b]) => ({
    x: t.x + a * Math.cos(t.rot) - b * Math.sin(t.rot), y: t.y + a * Math.sin(t.rot) + b * Math.cos(t.rot)
  }));
  const sameCorners = (a, b) => a.every(p => b.some(q => Math.hypot(p.x - q.x, p.y - q.y) <= 2));
  let drawn = 0, tileBad = 0, tileMismatch = 0, plantBad = 0, tileCount = 0, plantCount = 0, expectedPlants = 0, badDepth = 0;
  let flippedFrames = 0, poolTiles = 0;
  for (const [key, { lot }] of lots) {
    const plan = plans.get(key);
    if (!plan?.anchor) continue;
    const t0n = made.tiles.length, p0n = made.plants.length;
    const cx = Math.floor(plan.anchor.x / 512), cy = Math.floor(plan.anchor.y / 512);
    const chunk = { cx, cy, key: `${cx},${cy}`, objects: [] };
    pr.drawChunk(chunk, { lots: [itemFor(key)], editorHidden: [] });
    if (!chunk.propertyKeys.length) continue;
    drawn++;
    const sh = pr.shapes.get(key);
    const polys = sh.ground.flatMap(g => (g.kind === "pool" ? [g.deck, g.water] : g.rects).map(r => r.poly));
    const { u, v } = pr.props.get(key).property.frame;
    if (u.x * v.y - u.y * v.x < 0) flippedFrames++;
    for (const t of made.tiles.slice(t0n)) {
      tileCount++;
      const ok = [t.x, t.y, t.w, t.h, t.rot].every(Number.isFinite) && t.w > 0 && t.h > 0;
      if (!ok) { tileBad++; continue; }
      if (t.key === "exp-superficies" && !catalogIds.has(t.frame)) tileBad++;
      if (t.key !== "exp-superficies" && !made.canvases.includes(t.key)) tileBad++;
      if (t.key === "prop-pool-water") poolTiles++;
      if (t.depth >= 30) badDepth++;
      if (!polys.some(p => sameCorners(cornersOf(t), p))) tileMismatch++;
    }
    const placedPlants = made.plants.slice(p0n);
    plantCount += placedPlants.length; expectedPlants += sh.decor.length;
    for (const p of placedPlants) {
      if (![p.x, p.y].every(Number.isFinite) || p.atlas !== "exp-vegetacao" || !p.meta || p.opts.lodLayer !== "foliage" || !(p.opts.scale > 0 && p.opts.scale <= 1)) plantBad++;
    }
  }
  console.log(`propriedades desenhadas: ${drawn} | pisos (tiles): ${tileCount} (${(tileCount / drawn).toFixed(1)} por propriedade) | plantas: ${plantCount} | referenciais espelhados: ${flippedFrames}`);
  check("pisos com valores válidos e frames existentes no catálogo", tileBad === 0, String(tileBad));
  check("cada piso texturizado cobre exatamente o retângulo planejado (orientação e espelhamento)", tileMismatch === 0, String(tileMismatch));
  check("pisos ficam abaixo das casas (depth < 30)", badDepth === 0, String(badDepth));
  check("uma planta (sprite do catálogo) por item do jardim", plantCount === expectedPlants && plantBad === 0, `${plantCount}/${expectedPlants} ruins=${plantBad}`);
  check("há piscinas texturizadas entre os lotes", poolTiles > 0);
}

console.log(`\n${passes} verificações ok, ${failures} falhas`);
process.exit(failures ? 1 : 0);
