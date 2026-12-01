// Testes do HouseSpec: casos sintéticos + TODOS os lotes reais do mapa.
// Uso: node scripts/test_house_spec.mjs   (ou npm run test:houses)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec, isOwnedByChunk, HOUSE_CHUNK_SIZE_PX } from "../src/scenes/houses/index.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { polygonInsideRing, polygonsOverlap, ringCentroid } from "../src/scenes/houses/houseGeometry.js";

let failures = 0, passes = 0;
const check = (name, cond, detail = "") => {
  if (cond) { passes++; return; }
  failures++;
  console.error(`FALHOU: ${name}${detail ? " -> " + detail : ""}`);
};
const section = title => console.log(`\n# ${title}`);
const sig = spec => hashString(JSON.stringify(spec));

// ---------------------------------------------------------------- lotes sintéticos
function makeLot({ wM, dM, angle = 0, facing = "N", x = 1000, y = 1000, trapPx = 0, gate = false }) {
  const W = wM * PPM, D = dM * PPM;
  let pts = facing === "S"
    ? [[W, D], [0, D], [trapPx, 0], [W - trapPx, 0]]
    : [[0, 0], [W, 0], [W - trapPx, D], [trapPx, D]];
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
const build = (lotKey, plan, extra = {}) => buildHouseSpec({ lotKey, lotKind: "regular", plan, ...extra });

function invariants(label, res, plan) {
  check(`${label}: gerou spec`, res.ok, res.reason);
  if (!res.ok) return;
  const s = res.spec, inner = plan.rings.inner;
  const sil = s.silhouette, corners = s.footprint.corners;
  check(`${label}: retângulo dentro do lote`, polygonInsideRing(corners, inner));
  check(`${label}: silhueta dentro do lote`, polygonInsideRing(sil, inner));
  check(`${label}: números finitos`, JSON.stringify(s).indexOf("null") === -1 || !/NaN|Infinity/.test(JSON.stringify(s)));
  check(`${label}: dono é uma das chunks tocadas ou vizinha`, s.touchedChunks.some(c => Math.abs(c.cx - s.owner.cx) <= 1 && Math.abs(c.cy - s.owner.cy) <= 1));
}

section("Casos sintéticos");
for (const facing of ["N", "S"]) {
  for (const angle of [0, 27, 153, 200]) {
    const plan = makeLot({ wM: 12, dM: 28, angle, facing });
    const label = `12x28 frente ${facing} ${angle}°`;
    const a = build("lot_sintetico_a", plan);
    invariants(label, a, plan);
    const b = build("lot_sintetico_a", plan);
    check(`${label}: determinístico`, a.ok && b.ok && sig(a.spec) === sig(b.spec));
  }
}
{
  // Lote girado 90°: a largura do lote vira altura na tela e a silhueta (que sobe) precisa caber.
  const estreito90 = makeLot({ wM: 12, dM: 28, angle: 90 });
  const r90 = build("girado90_12m", estreito90);
  check("12x28 girado 90°: gera casa ou recusa com no_fit (nunca invade)", r90.ok || r90.reason === "no_fit", r90.reason);
  if (r90.ok) invariants("12x28 girado 90°", r90, estreito90);
  const largo90 = makeLot({ wM: 18, dM: 28, angle: 90 });
  invariants("18x28 girado 90°", build("girado90_18m", largo90), largo90);
  const plan = makeLot({ wM: 5, dM: 28 });
  check("lote estreito (5 m) -> lot_too_small", build("estreito", plan).reason === "lot_too_small");
  const rasa = makeLot({ wM: 12, dM: 8 });
  check("lote raso (8 m) -> sem encaixe", !build("raso", rasa).ok);
  const trap = makeLot({ wM: 14, dM: 30, angle: 27, facing: "S", trapPx: 40 });
  invariants("trapézio 14x30 27°", build("trapezio", trap), trap);
  const gated = makeLot({ wM: 12, dM: 28, angle: 27, facing: "S", gate: true });
  const g = build("com_portao", gated);
  invariants("com portão", g, gated);
  check("porta alinhada ao lado do portão", g.ok && g.spec.entry.hasGate && g.spec.entry.doorS != null);
  check("lote especial -> special_lot", buildHouseSpec({ lotKey: "x", lotKind: "special", plan: makeLot({ wM: 12, dM: 28 }) }).reason === "special_lot");
  check("sem plano -> no_wall_plan", buildHouseSpec({ lotKey: "x", lotKind: "regular", plan: null }).reason === "no_wall_plan");
  const penta = makeLot({ wM: 12, dM: 28 });
  penta.rings.inner = [...penta.rings.inner.slice(0, 2), { x: 1200, y: 1300 }, ...penta.rings.inner.slice(2)];
  check("5 vértices -> non_quad", build("penta", penta).reason === "non_quad");
  check("modelo inexistente -> unknown_model", build("m", makeLot({ wM: 12, dM: 28 }), { modelId: "nao_existe" }).reason === "unknown_model");
  const p = makeLot({ wM: 12, dM: 28 });
  check("lotes diferentes -> specs diferentes", sig(build("a1", p).spec) !== sig(build("a2", p).spec));
  check("variante regenera", sig(build("a1", p, { variant: 0 }).spec) !== sig(build("a1", p, { variant: 1 }).spec));
}

section("Chunks: casas grandes nos limites");
{
  const C = HOUSE_CHUNK_SIZE_PX;
  let multi = 0, total = 0;
  for (const [x, y] of [[C, 900], [C - 40, 900], [900, C], [900, C - 60], [C, C], [2 * C - 30, C + 20]]) {
    for (const angle of [0, 27]) {
      const plan = makeLot({ wM: 16, dM: 30, angle, facing: "S", x, y });
      const res = build(`borda_${x}_${y}_${angle}`, plan);
      invariants(`limite (${x},${y}) ${angle}°`, res, plan);
      if (!res.ok) continue;
      total++;
      const s = res.spec;
      if (s.touchedChunks.length > 1) multi++;
      // Qualquer ordem de carregamento: exatamente UMA chunk desenha a casa.
      const grid = [];
      for (let cy = s.owner.cy - 2; cy <= s.owner.cy + 2; cy++) for (let cx = s.owner.cx - 2; cx <= s.owner.cx + 2; cx++) grid.push({ cx, cy });
      const orders = [grid, [...grid].reverse(), [...grid].sort((a, b) => hashString(`${a.cx},${a.cy}`) - hashString(`${b.cx},${b.cy}`))];
      for (const order of orders) {
        const drawers = order.filter(c => isOwnedByChunk(s, c.cx, c.cy));
        check(`limite (${x},${y}) ${angle}°: desenhada uma única vez`, drawers.length === 1, String(drawers.length));
      }
      const spans = s.touchedChunks.every(c => Math.abs(c.cx - s.owner.cx) <= 1 && Math.abs(c.cy - s.owner.cy) <= 1);
      check(`limite (${x},${y}) ${angle}°: dona dentro da margem de 1 chunk de qualquer parte visível`, spans);
    }
  }
  console.log(`casas de teste: ${total}; atravessando mais de uma chunk: ${multi}`);
  check("alguma casa sintética atravessa o limite de chunk", multi > 0);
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
  // Mesma regra do WorldChunkManager: terreno especial não recebe plano de muro.
  const plan = lot.wall_policy === "none" ? null
    : planLotWall(ring, { roadSegs: segs, seed: hashString(lot.id), blockSeed: hashString(lot.block_id || "") });
  plans.set(key, plan);
}

const keys = [...lots.keys()];
const buildAll = order => {
  const out = new Map();
  const t = performance.now();
  for (const key of order) out.set(key, buildHouseSpec({ lotKey: key, lotKind: lots.get(key).lot.lot_kind ?? "regular", plan: plans.get(key) }));
  return { out, ms: performance.now() - t };
};
const forward = buildAll(keys);
const shuffled = buildAll([...keys].sort((a, b) => hashString(b + "z") - hashString(a + "z")));

const reasons = {}, facings = { S: 0, N: 0, E: 0, W: 0 }, models = {};
let ok = 0, eligible = 0, silhouetteBad = 0, rectBad = 0, wallConflicts = 0, chunkViolations = 0, multiChunk = 0, nonDeterministic = 0;
const worstChunk = [];
for (const [key, res] of forward.out) {
  const r2 = shuffled.out.get(key);
  if (sig(res.ok ? res.spec : { reason: res.reason }) !== sig(r2.ok ? r2.spec : { reason: r2.reason })) nonDeterministic++;
  if (!res.ok) { reasons[res.reason] = (reasons[res.reason] || 0) + 1; continue; }
  ok++;
  const s = res.spec, plan = plans.get(key), inner = plan.rings.inner;
  facings[s.frame.facing]++;
  models[s.modelId] = (models[s.modelId] || 0) + 1;
  if (!polygonInsideRing(s.footprint.corners, inner)) rectBad++;
  if (!polygonInsideRing(s.silhouette, inner)) silhouetteBad++;
  // Muros ATRÁS da casa (aresta cuja normal interna aponta para o sul da tela: o muro mostra a
  // face interna) são desenhados por cima (depth 33+). A silhueta não pode tocar o topo deles.
  // Muros à frente (normal interna para o norte) cobrem a base da casa: é o comportamento correto.
  const ctr = ringCentroid(plan.rings.center);
  const behind = new Set();
  plan.rings.center.forEach((a, i) => {
    const b = plan.rings.center[(i + 1) % plan.rings.center.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    let ny = (b.x - a.x) / len;
    const nx = -(b.y - a.y) / len;
    if ((ctr.x - a.x) * nx + (ctr.y - a.y) * ny < 0) ny = -ny;
    if (ny > 0.1) behind.add(i);
  });
  for (const top of plan.tops || []) {
    if (behind.has(Number(String(top.piece).split(".")[0])) && polygonsOverlap(s.silhouette, top.pts)) { wallConflicts++; break; }
  }
  if (s.touchedChunks.length > 1) multiChunk++;
  if (!s.touchedChunks.every(c => Math.abs(c.cx - s.owner.cx) <= 1 && Math.abs(c.cy - s.owner.cy) <= 1)) {
    chunkViolations++;
    if (worstChunk.length < 5) worstChunk.push(key);
  }
}
for (const res of forward.out.values()) if (!res.ok && res.reason !== "special_lot" && res.reason !== "no_wall_plan") eligible++;
eligible += ok;

console.log(`lotes: ${lots.size} | casas geradas: ${ok} | elegíveis (regulares com plano/frente/quadrilátero): ${eligible}`);
console.log("motivos de não geração:", reasons);
console.log("frente na tela das casas geradas:", facings, "| modelos:", models);
console.log(`casas que tocam mais de uma chunk: ${multiChunk}`);
console.log(`tempo: ${forward.ms.toFixed(0)} ms para ${keys.length} lotes (${(forward.ms / keys.length).toFixed(2)} ms/lote)`);

check("determinismo: mesma saída em ordens diferentes", nonDeterministic === 0, String(nonDeterministic));
check("retângulo da casa sempre dentro do lote", rectBad === 0, String(rectBad));
check("silhueta sempre dentro do lote (sem invadir muro/calçada/vizinho)", silhouetteBad === 0, String(silhouetteBad));
check("nenhum muro ao norte cobre a silhueta", wallConflicts === 0, String(wallConflicts));
check("dona da casa sempre a menos de 1 chunk de qualquer parte dela", chunkViolations === 0, `${chunkViolations} ex.: ${worstChunk.join(", ")}`);
check("lotes especiais não recebem casa no protótipo", !forward.out.has("__nenhum__") && [...forward.out.entries()].every(([k, r]) => lots.get(k).lot.lot_kind !== "special" || !r.ok));
check("a maioria dos elegíveis recebe casa (>= 75%)", eligible === 0 || ok / eligible >= 0.75, `${ok}/${eligible}`);

console.log(`\n${passes} verificações ok, ${failures} falhas`);
process.exit(failures ? 1 : 0);
