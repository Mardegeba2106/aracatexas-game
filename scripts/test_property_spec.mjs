// Testes do PropertySpec / LotComposer: casos sintéticos + TODOS os lotes reais do mapa.
// Só dados: nada é desenhado. Uso: node scripts/test_property_spec.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { composeProperty, buildPropertySpec } from "../src/scenes/houses/lotComposer.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { DECOR_SPRITES } from "../src/scenes/houses/propertySpec.js";
import { polygonInsideRing } from "../src/scenes/houses/houseGeometry.js";

let failures = 0, passes = 0;
const check = (name, cond, detail = "") => {
  if (cond) { passes++; return; }
  failures++;
  console.error(`FALHOU: ${name}${detail ? " -> " + detail : ""}`);
};
const section = title => console.log(`\n# ${title}`);
const sig = v => hashString(JSON.stringify(v));
const overlap = (a, b) => a.s0 < b.s1 && b.s0 < a.s1 && a.t0 < b.t1 && b.t0 < a.t1;
// A cobertura gourmet fica dentro do pátio de propósito.
const nested = (a, b) => (a.kind === "patio" && b.kind === "gourmet") || (a.kind === "gourmet" && b.kind === "patio");
const pointInRing = (p, ring) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};
const catalogPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "assets", "environment", "expansao-visual", "catalogo.json");
const catalogIds = new Set(JSON.parse(fs.readFileSync(catalogPath, "utf8")).map(a => a.id));

// ---------------------------------------------------------------- lotes sintéticos
function makeLot({ wM, dM, angle = 0, facing = "N", x = 1000, y = 1000, gate = true }) {
  const W = wM * PPM, D = dM * PPM;
  const pts = facing === "S" ? [[W, D], [0, D], [0, 0], [W, 0]] : [[0, 0], [W, 0], [W, D], [0, D]];
  const cx = W / 2, cy = D / 2, a = angle * Math.PI / 180;
  const ring = pts.map(([px, py]) => {
    const dx = px - cx, dy = py - cy;
    return { x: Math.round(x + dx * Math.cos(a) - dy * Math.sin(a)), y: Math.round(y + dx * Math.sin(a) + dy * Math.cos(a)) };
  });
  const mid = { x: (ring[0].x + ring[1].x) / 2, y: (ring[0].y + ring[1].y) / 2 };
  return {
    ok: true, anchor: ring[0], frontIdx: 0, rings: { inner: ring, center: ring }, tops: [],
    gateSegment: gate ? { a: { x: mid.x - 12, y: mid.y }, b: { x: mid.x + 12, y: mid.y } } : null
  };
}
function invariants(label, res, plan) {
  check(`${label}: gerou propriedade`, res.ok, res.reason);
  if (!res.ok) return;
  const p = res.property, inner = plan.rings.inner;
  const ids = p.components.map(c => c.id);
  check(`${label}: IDs únicos`, new Set(ids).size === ids.length);
  check(`${label}: casa é o primeiro componente`, p.components[0].kind === "house" && p.components[0].id === `house:${p.lotKey}`);
  for (const c of p.components) {
    if (c.kind === "garden") {
      check(`${label}: jardim com plantas dentro do lote`, c.items.every(i => pointInRing({ x: i.x, y: i.y }, inner)));
      continue;
    }
    check(`${label}: ${c.kind} dentro do lote`, polygonInsideRing(c.silhouette, inner));
  }
  const ground = p.components.filter(c => c.rect);
  for (let i = 0; i < ground.length; i++) for (let j = i + 1; j < ground.length; j++) {
    if (nested(ground[i], ground[j])) continue;
    check(`${label}: ${ground[i].kind} x ${ground[j].kind} sem sobreposição`, !overlap(ground[i].rect, ground[j].rect));
  }
}

section("Casos sintéticos");
for (const [wM, dM] of [[8, 20], [10, 25], [12, 30], [15, 40], [20, 45]]) {
  for (const angle of [0, 27, 153]) {
    const plan = makeLot({ wM, dM, angle, facing: "N" });
    const label = `${wM}x${dM} ${angle}°`;
    const a = buildPropertySpec({ lotKey: `sint_${wM}x${dM}`, lotKind: "regular", plan });
    const b = buildPropertySpec({ lotKey: `sint_${wM}x${dM}`, lotKind: "regular", plan });
    if (!a.ok) { check(`${label}: recusa com motivo conhecido`, ["lot_too_small", "no_fit"].includes(a.reason), a.reason); continue; }
    invariants(label, a, plan);
    check(`${label}: determinístico`, sig(a.property) === sig(b.property));
  }
}
{
  const plan = makeLot({ wM: 5, dM: 28 });
  const r = buildPropertySpec({ lotKey: "estreito", lotKind: "regular", plan });
  check("lote estreito -> sem propriedade (casa não cabe)", !r.ok && r.reason === "lot_too_small");
  const sp = buildPropertySpec({ lotKey: "especial", lotKind: "special", plan: makeLot({ wM: 12, dM: 30 }) });
  check("lote especial -> sem propriedade", !sp.ok && sp.reason === "special_lot");
}

// ---------------------------------------------------------------- lotes reais
section("Lotes reais");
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
const keys = [...lots.keys()];
const buildAll = order => {
  const out = new Map(), t = performance.now();
  for (const key of order) {
    const plan = plans.get(key);
    const house = buildHouseSpec({ lotKey: key, lotKind: lots.get(key).lot.lot_kind ?? "regular", plan });
    out.set(key, { house, prop: house.ok ? composeProperty({ lotKey: key, plan, houseResult: house }) : null });
  }
  return { out, ms: performance.now() - t };
};
const forward = buildAll(keys);
const shuffled = buildAll([...keys].sort((a, b) => hashString(b + "z") - hashString(a + "z")));

const stats = { props: 0, tier: {}, garage: 0, garageOpen: 0, edicula: 0, pool: 0, path: 0, multi: 0, comps: {} };
let nonDet = 0, outside = 0, groundOverlap = 0, ownerBad = 0, houseChanged = 0, dupIds = 0, gardenBad = 0, assetBad = 0, plants = 0;
let boxOut = 0, boxOverlap = 0, trees = 0, mangos = 0, sidewalkTrees = 0;
const byTier = { popular: [], padrao: [], alto: [] };
for (const [key, { house, prop }] of forward.out) {
  const other = shuffled.out.get(key);
  if (sig(prop?.ok ? prop.property : null) !== sig(other.prop?.ok ? other.prop.property : null)) nonDet++;
  if (!house.ok) { check(`${key}: lote sem casa não gera propriedade`, prop === null); continue; }
  check(`${key}: lote com casa gera propriedade`, prop.ok, prop.reason);
  if (!prop.ok) continue;
  stats.props++;
  const p = prop.property, inner = plans.get(key).rings.inner;
  stats.tier[p.tier] = (stats.tier[p.tier] || 0) + 1;
  if (JSON.stringify(p.components[0].silhouette) !== JSON.stringify(house.spec.silhouette)) houseChanged++;
  const ids = p.components.map(c => c.id);
  if (new Set(ids).size !== ids.length) dupIds++;
  for (const c of p.components) {
    stats.comps[c.kind] = (stats.comps[c.kind] || 0) + 1;
    if (c.kind === "garden") {
      for (const it of c.items) {
        plants++;
        if (!pointInRing({ x: it.x, y: it.y }, inner)) gardenBad++;
        if (!catalogIds.has(it.asset)) assetBad++;
        if (it.asset === "tree_small") sidewalkTrees++;
        if (it.group === "tree") { trees++; if (it.asset === "tree_mango") mangos++; }
        // a caixa inteira do sprite fica dentro do lote e longe das construções (copas ficam acima de tudo)
        const box = [{ x: it.x - it.halfWidthPx, y: it.y - it.reachPx }, { x: it.x + it.halfWidthPx, y: it.y - it.reachPx },
          { x: it.x + it.halfWidthPx, y: it.y + it.belowPx }, { x: it.x - it.halfWidthPx, y: it.y + it.belowPx }];
        if (!polygonInsideRing(box, inner)) boxOut++;
        for (const o of p.components) {
          if (!(o.kind === "house" || o.kind === "edicula" || o.kind === "gourmet" || (o.kind === "garage" && o.covered))) continue;
          const xs = o.silhouette.map(q => q.x), ys = o.silhouette.map(q => q.y);
          if (box[0].x < Math.max(...xs) && box[1].x > Math.min(...xs) && box[0].y < Math.max(...ys) && box[2].y > Math.min(...ys)) boxOverlap++;
        }
      }
      const ids2 = c.items.map(i => i.id);
      if (new Set(ids2).size !== ids2.length) dupIds++;
      continue;
    }
    if (c.surface && !catalogIds.has(c.surface)) assetBad++;
    if (!polygonInsideRing(c.silhouette, inner)) outside++;
  }
  const ground = p.components.filter(c => c.rect);
  for (let i = 0; i < ground.length; i++) for (let j = i + 1; j < ground.length; j++) {
    if (!nested(ground[i], ground[j]) && overlap(ground[i].rect, ground[j].rect)) groundOverlap++;
  }
  // nenhuma planta dentro de um componente de chão (nem da casa)
  const garden = p.components.find(c => c.kind === "garden");
  if (garden) {
    for (const it of garden.items) {
      if (ground.some(o => it.s > o.rect.s0 && it.s < o.rect.s1 && it.t > o.rect.t0 && it.t < o.rect.t1)) gardenBad++;
    }
  }
  if (!p.touchedChunks.every(c => Math.abs(c.cx - p.owner.cx) <= 1 && Math.abs(c.cy - p.owner.cy) <= 1)) ownerBad++;
  if (p.touchedChunks.length > 1) stats.multi++;
  const g = p.components.find(c => c.kind === "garage");
  if (g) { stats.garage++; if (!g.covered) stats.garageOpen++; }
  if (p.components.some(c => c.kind === "edicula")) stats.edicula++;
  if (p.components.some(c => c.kind === "pool")) stats.pool++;
  if (p.components.some(c => c.kind === "path")) stats.path++;
  byTier[p.tier].push({ key, p });
}
const pct = n => `${n} (${(100 * n / stats.props).toFixed(1)}%)`;
{
  const a = [...forward.out.values()].filter(v => v.prop?.ok).map(v => v.prop.property.areaM2).sort((x, y) => x - y);
  const q = [0.1, 0.25, 0.5, 0.75, 0.9].map(f => `${f * 100}%: ${a[Math.floor(f * a.length)]}`).join(" | ");
  console.log(`área do anel interno (m²) -> ${q}`);
}
console.log(`propriedades: ${stats.props} de ${keys.length} lotes | padrão:`, stats.tier);
console.log(`com garagem: ${pct(stats.garage)} (descobertas: ${stats.garageOpen}) | edícula: ${pct(stats.edicula)} | piscina: ${pct(stats.pool)} | caminho: ${pct(stats.path)}`);
console.log(`propriedades que tocam mais de uma chunk: ${stats.multi}`);
console.log(`componentes: ${JSON.stringify(stats.comps)} | plantas no total: ${plants} (média ${(plants / stats.props).toFixed(1)} por propriedade)`);
console.log(`tempo (casa + propriedade): ${forward.ms.toFixed(0)} ms para ${keys.length} lotes (${(forward.ms / keys.length).toFixed(2)} ms/lote)`);

check("determinismo: mesma saída em ordens diferentes", nonDet === 0, String(nonDet));
check("todo componente (silhueta) dentro do lote", outside === 0, String(outside));
check("componentes de chão sem sobreposição", groundOverlap === 0, String(groundOverlap));
check("plantas dentro do lote e fora de qualquer componente de chão", gardenBad === 0, String(gardenBad));
check("pisos e plantas existem no catálogo de assets", assetBad === 0, String(assetBad));
check("há plantas, mas poucas (média de até 4 por propriedade)", plants > stats.props * 0.8 && plants / stats.props <= 4, (plants / stats.props).toFixed(2));
check("sprite inteiro de cada planta dentro do lote", boxOut === 0, String(boxOut));
check("nenhuma planta cobre casa, garagem, edícula ou cobertura gourmet", boxOverlap === 0, String(boxOverlap));
check("sem árvore de calçada (com grade) nos quintais", sidewalkTrees === 0, String(sidewalkTrees));
check("árvores majoritariamente verdes (mangueira >= 85%)", trees > 0 && mangos / trees >= 0.85, `${mangos}/${trees}`);
check("tamanhos dos sprites de planta batem com o catálogo", (() => {
  const full = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  return Object.entries(DECOR_SPRITES).every(([id, d]) => {
    const a = full.find(x => x.id === id);
    return a && a.largura_px === d.w && a.altura_px === d.h && Math.abs((a.ancora_phaser?.[1] ?? 0.94) - d.ay) < 0.01;
  });
})());
console.log(`árvores: ${trees} (${mangos} mangueiras) | plantas por propriedade: ${(plants / stats.props).toFixed(2)}`);
check("IDs de componentes únicos por propriedade", dupIds === 0, String(dupIds));
check("propriedade dentro da janela de chunks da dona", ownerBad === 0, String(ownerBad));
check("a casa da propriedade é idêntica ao HouseSpec (não foi alterada)", houseChanged === 0, String(houseChanged));
check("há propriedades de mais de um padrão", Object.values(stats.tier).filter(n => n > 0).length >= 2);
check("piscina só aparece em lote médio/grande (>= 150 m²)", [...forward.out.values()].every(({ prop }) => !prop?.ok ||
  !prop.property.components.some(c => c.kind === "pool") || prop.property.areaM2 >= 150));

// ---------------------------------------------------------------- candidatos a lote piloto (informativo)
section("Candidatos a lote piloto (informativo)");
const kinds = p => p.components.map(c => c.kind + (c.kind === "garage" ? (c.covered ? "(coberta)" : "(aberta)") : "")).join("+");
const pick = (label, pred) => {
  const list = [];
  for (const [key, { prop }] of forward.out) if (prop?.ok && pred(prop.property)) list.push(prop.property);
  list.sort((a, b) => a.lotKey.localeCompare(b.lotKey));
  console.log(`${label}: ${list.length} candidatos`);
  for (const p of list.slice(0, 3)) {
    console.log(`  ${p.lotKey} | ${p.areaM2} m² | ${(p.lot.widthPx / 16).toFixed(1)}x${(p.lot.depthPx / 16).toFixed(1)} m | frente ${p.frame.facing} ${p.frame.rotationDeg}° | ${p.tier} | ${kinds(p)} | chunks: ${p.touchedChunks.length}`);
  }
};
pick("pequeno (casa + garagem + pátio)", p => p.areaM2 < 300 && p.components.some(c => c.kind === "garage" && c.covered) && p.components.some(c => c.kind === "patio") && !p.components.some(c => c.kind === "pool" || c.kind === "edicula"));
pick("médio (casa + corredor + garagem + pátio)", p => p.areaM2 >= 300 && p.areaM2 < 420 && p.components.some(c => c.kind === "garage" && c.covered) && p.components.some(c => c.kind === "corridor") && p.components.some(c => c.kind === "patio") && !p.components.some(c => c.kind === "pool" || c.kind === "edicula"));
pick("grande (garagem + piscina + edícula + pátio)", p => p.areaM2 >= 420 && ["garage", "pool", "edicula", "patio"].every(k => p.components.some(c => c.kind === k)));

console.log("\nLotes piloto (como ficam hoje):");
for (const key of ["lot_07bb5ac89733_a:0", "lot_054c74283cce_b:0", "lot_02140d628c42_b:0"]) {
  const pr = forward.out.get(key)?.prop;
  console.log(pr?.ok ? `  ${key} | ${pr.property.areaM2} m² | ${pr.property.tier} | ${kinds(pr.property)} | plantas: ${pr.property.components.find(c => c.kind === "garden")?.items.length ?? 0}` : `  ${key} | sem propriedade`);
}

console.log(`\n${passes} verificações ok, ${failures} falhas`);
process.exit(failures ? 1 : 0);
