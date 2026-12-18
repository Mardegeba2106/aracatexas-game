// LotComposer: decide a composição de UMA propriedade (casa + garagem, edícula, piscina, pátio, área
// gourmet, corredor lateral, caminho e jardim) dentro de UM lote, a partir da casa que o HouseSpec
// já encaixou.
//
// Garantias (cobertas por scripts/test_property_spec.mjs):
//  - determinístico: mesmo lote + mesma variante => mesma propriedade, em qualquer ordem;
//  - todos os sorteios são feitos ANTES de testar o encaixe, em ordem fixa; assim um componente que
//    não cabe nunca muda o que os outros componentes sorteiam (o jardim usa um sorteio próprio);
//  - cada componente (silhueta incluída) fica dentro do anel interno do muro e dentro da janela de
//    chunks da dona, como já vale para a casa; a dona da propriedade é a mesma da casa;
//  - os componentes de chão não se sobrepõem entre si nem à casa (a cobertura gourmet fica dentro do pátio).
// Sem Phaser, sem texturas, sem colisão: só dados.
import { makeRng, hashString } from "./houseRng.js";
import {
  buildFrame, frameExtents, spanAtLocal, toLocal, toWorld, convexHull, polygonInsideRing,
  round2, roundPoint
} from "./houseGeometry.js";
import { segDist } from "../lotWalls.js";
import { buildHouseSpec, HOUSE_CHUNK_SIZE_PX, chunkRange, withinOwnerMargin } from "./houseSpec.js";
import {
  PROPERTY_SPEC_VERSION, propertyId, componentId, COMPONENT_KINDS, GARAGE, EDICULA, POOL_SIZES,
  PATIO_SIZES, CORRIDOR, TIER_RULES, TIER_AREA_M2, SURFACES, DECOR_ASSETS, DECOR_SPRITES
} from "./propertySpec.js";
import { HOUSE_MODELS } from "./houseModels.js";

const STEP = 8;       // passo de busca (px)
const CLEAR = 8;      // folga até o muro (px)
const GAP = 8;        // folga entre componentes de chão (px)
const PATH_WIDTH = 20;
const EDGE_MIN = 3;   // distância mínima (px) entre qualquer ponto da silhueta e as bordas do lote

const area = ring => {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
};
const snap = v => Math.round(v / STEP) * STEP;
const rectsOverlap = (a, b, gap = 0) =>
  a.s0 < b.s1 + gap && b.s0 < a.s1 + gap && a.t0 < b.t1 + gap && b.t0 < a.t1 + gap;

// Intervalo livre em s para um retângulo entre as profundidades tA e tB (lote convexo: basta olhar as duas bordas).
function freeInterval(local, tA, tB, clear, minS = -Infinity, maxS = Infinity) {
  const a = spanAtLocal(local, tA), b = spanAtLocal(local, tB);
  if (!a || !b) return null;
  const lo = Math.max(a.min, b.min, minS) + clear;
  const hi = Math.min(a.max, b.max, maxS) - clear;
  return hi - lo >= 0 ? { lo, hi } : null;
}
function alignIn(interval, w, align) {
  if (!interval || interval.hi - interval.lo < w) return null;
  if (align === "left") return interval.lo;
  if (align === "right") return interval.hi - w;
  return (interval.lo + interval.hi - w) / 2;
}

export function composeProperty({ lotKey, plan, houseResult, variant = 0, chunkSize = HOUSE_CHUNK_SIZE_PX }) {
  const fail = reason => ({ ok: false, reason, lotKey });
  if (!houseResult?.ok) return fail(houseResult?.reason || "no_house");
  const house = houseResult.spec;
  const inner = plan.rings.inner;
  const frame = buildFrame(inner, plan.frontIdx);
  const ext = frameExtents(inner, frame);
  const local = inner.map(p => toLocal(frame, p));
  const owner = house.owner;
  const hr = { s0: house.footprint.s0, s1: house.footprint.s1, t0: house.footprint.t0, t1: house.footprint.t1 };
  const houseCs = (hr.s0 + hr.s1) / 2;

  // ---- sorteios, sempre na mesma ordem (novos sorteios entram só no fim)
  const seed = hashString(`property|${lotKey}|${variant}`);
  const rng = makeRng(seed);
  const roll = {
    tier: rng.next(), garage: rng.next(), garageSide: rng.next(), garageW: rng.next(),
    edicula: rng.next(), ediculaAlign: rng.next(), ediculaW: rng.next(), ediculaD: rng.next(),
    pool: rng.next(), poolSize: rng.next(), poolAlign: rng.next(), poolOffset: rng.next(),
    corridor: rng.next(), patio: rng.next(), gourmet: rng.next(), poolShift: rng.next()
  };
  // The Blender profiles with a built-in garage/carport must not receive a second generated garage.
  // Keep the RNG draw above so the rest of this property's deterministic composition stays stable.
  if (HOUSE_MODELS[house.modelId]?.integratedGarage) roll.garage = 1;
  const alignOf = r => (r < 0.34 ? "left" : r < 0.67 ? "right" : "center");

  // ---- padrão da propriedade
  const areaM2 = area(inner) / 256;
  const score = areaM2 + (roll.tier * 2 - 1) * TIER_AREA_M2.jitter;
  const tier = score < TIER_AREA_M2.padraoFrom ? "popular" : score < TIER_AREA_M2.altoFrom ? "padrao" : "alto";
  const rules = TIER_RULES[tier];
  const surfaces = SURFACES[tier];

  // ---- utilitários de encaixe
  const toCorners = r => [[r.s0, r.t0], [r.s1, r.t0], [r.s1, r.t1], [r.s0, r.t1]]
    .map(([s, t]) => toWorld(frame, s, t));
  const silhouetteOf = (r, liftPx) => {
    const base = toCorners(r);
    const pts = liftPx > 0 ? [...base, ...base.map(p => ({ x: p.x, y: p.y - liftPx }))] : base;
    return convexHull(pts).map(roundPoint);
  };
  const placed = []; // retângulos de chão/volume já ocupados (incluindo o envelope visual da casa)
  const houseEnvelope = HOUSE_MODELS[house.modelId]?.spriteEnvelopePx;
  const houseReservedRect = houseEnvelope ? {
    s0: hr.s0 - houseEnvelope.leftPx,
    s1: hr.s1 + houseEnvelope.rightPx,
    t0: hr.t0 - houseEnvelope.frontPx,
    t1: hr.t1 + houseEnvelope.backPx
  } : hr;
  placed.push({ kind: "house", rect: houseReservedRect });
  const inside = sil => polygonInsideRing(sil, inner) && withinOwnerMargin(sil, owner, chunkSize) &&
    sil.every(p => inner.every((a, i) => {
      const b = inner[(i + 1) % inner.length];
      return segDist(p.x, p.y, a.x, a.y, b.x, b.y) >= EDGE_MIN;
    }));
  const accepts = (rect, liftPx, gap = GAP) => {
    if (placed.some(o => rectsOverlap(rect, o.rect, gap))) return null;
    const sil = silhouetteOf(rect, liftPx);
    return inside(sil) ? sil : null;
  };
  const record = (kind, rect, liftPx, sil, extra = {}) => {
    const r = { s0: round2(rect.s0), s1: round2(rect.s1), t0: round2(rect.t0), t1: round2(rect.t1) };
    placed.push({ kind, rect });
    return {
      id: componentId(lotKey, kind), kind, ...extra,
      rect: r, widthPx: round2(rect.s1 - rect.s0), depthPx: round2(rect.t1 - rect.t0),
      heightPx: liftPx, corners: toCorners(rect).map(roundPoint), silhouette: sil,
      collision: extra.collision ?? COMPONENT_KINDS[kind].collision
    };
  };
  // Todas as posições possíveis de um retângulo w x d (grade de 8 px) dentro do lote.
  const candidates = (w, d, tFrom, tTo, clear) => {
    const out = [];
    for (let t0 = snap(tFrom); t0 + d <= tTo; t0 += STEP) {
      const iv = freeInterval(local, t0, t0 + d, clear);
      if (!iv || iv.hi - iv.lo < w) continue;
      for (let s0 = Math.ceil(iv.lo / STEP) * STEP; s0 + w <= iv.hi; s0 += STEP) {
        out.push({ s0, s1: s0 + w, t0, t1: t0 + d });
      }
    }
    return out;
  };
  // Primeira posição aceita, em ordem crescente de `score` (menor = melhor).
  const place = ({ w, d, tFrom, tTo, clear = CLEAR, lift = 0, gap = GAP, score: scoreOf }) => {
    const cands = candidates(w, d, tFrom, tTo, clear);
    cands.sort((a, b) => scoreOf(a) - scoreOf(b));
    for (const rect of cands) {
      const sil = accepts(rect, lift, gap);
      if (sil) return { rect, sil };
    }
    return null;
  };

  const components = [];

  // ---- casa (já encaixada pelo HouseSpec)
  components.push({
    id: house.id, kind: "house", modelId: house.modelId,
    rect: { ...hr }, widthPx: house.footprint.widthPx, depthPx: house.footprint.depthPx,
    heightPx: house.volume.totalHeightPx, corners: house.footprint.corners,
    silhouette: house.silhouette, collision: COMPONENT_KINDS.house.collision
  });

  // ---- garagem
  if (roll.garage < rules.garage) {
    const cov = GARAGE.covered, lift = cov.wallHeightPx + cov.roofRisePx;
    const dg = Math.min(cov.depthPx, snap(hr.t1 - hr.t0));
    const wMax = Math.round(cov.widthPx[0] + (cov.widthPx[1] - cov.widthPx[0]) * roll.garageW);
    const sides = roll.garageSide < 0.5 ? ["left", "right"] : ["right", "left"];
    let done = null;
    for (const side of sides) {
      const iv = side === "left"
        ? freeInterval(local, hr.t0, hr.t0 + dg, CLEAR, -Infinity, hr.s0 - GAP)
        : freeInterval(local, hr.t0, hr.t0 + dg, CLEAR, hr.s1 + GAP, Infinity);
      for (const w of [wMax, cov.widthPx[1] - 8, cov.widthPx[0]].filter((v, i, a) => v <= wMax + 8 && a.indexOf(v) === i)) {
        // junto à casa: encosta no lado da casa
        const s0 = alignIn(iv, w, side === "left" ? "right" : "left");
        if (s0 == null) continue;
        const rect = { s0, s1: s0 + w, t0: hr.t0, t1: hr.t0 + dg };
        const sil = accepts(rect, lift);
        if (sil) { done = record("garage", rect, lift, sil, { covered: true, side }); break; }
      }
      if (done) break;
    }
    if (!done && hr.t0 >= CLEAR + GARAGE.open.depthPx + GAP) {
      // sem espaço ao lado: vaga descoberta no recuo da frente
      const { widthPx: w, depthPx: d } = GARAGE.open;
      const iv = freeInterval(local, CLEAR, CLEAR + d, CLEAR);
      const s0 = alignIn(iv, w, alignOf(roll.garageSide));
      if (s0 != null) {
        const rect = { s0, s1: s0 + w, t0: CLEAR, t1: CLEAR + d };
        const sil = accepts(rect, 0);
        if (sil) done = record("garage", rect, 0, sil, { covered: false, side: "front", collision: "none", surface: surfaces.slab });
      }
    }
    if (done) components.push(done);
  }

  // ---- edícula (fundos)
  let edicula = null;
  if (roll.edicula < rules.edicula) {
    const lift = COMPONENT_KINDS.edicula.wallHeightPx + COMPONENT_KINDS.edicula.roofRisePx;
    const wT = snap(EDICULA.widthPx[0] + (EDICULA.widthPx[1] - EDICULA.widthPx[0]) * roll.ediculaW);
    const dT = roll.ediculaD < 0.5 ? EDICULA.depthPx[0] : EDICULA.depthPx[1];
    const widths = [];
    for (let w = wT; w >= EDICULA.widthPx[0]; w -= 16) widths.push(w);
    const depths = [...new Set([dT, EDICULA.depthPx[0]])];
    const aligns = [...new Set([alignOf(roll.ediculaAlign), "center", "left", "right"])];
    search:
    for (const d of depths) {
      for (let t1 = snap(ext.tMax - CLEAR); t1 - d >= hr.t1 + 40; t1 -= STEP) {
        for (const w of widths) {
          const iv = freeInterval(local, t1 - d, t1, CLEAR);
          for (const al of aligns) {
            const s0 = alignIn(iv, w, al);
            if (s0 == null) continue;
            const rect = { s0, s1: s0 + w, t0: t1 - d, t1 };
            const sil = accepts(rect, lift);
            if (sil) { edicula = record("edicula", rect, lift, sil); break search; }
          }
        }
      }
    }
    if (edicula) components.push(edicula);
  }

  // ---- piscina: atrás da casa; se não couber, ao lado dela
  if (roll.pool < rules.pool) {
    const startIdx = Math.min(POOL_SIZES.length - 1, Math.floor(roll.poolSize * POOL_SIZES.length));
    const targetS = houseCs + (roll.poolShift - 0.5) * 120;
    const tryPool = tFrom => {
      const coping = 5;
      for (let k = startIdx; k < POOL_SIZES.length; k++) {
        const { widthPx: waterW, depthPx: waterD } = POOL_SIZES[k];
        // Reserve the full deck/coping rectangle, not only the water opening.
        const res = place({
          w: waterW + coping * 2,
          d: waterD + coping * 2,
          tFrom, tTo: ext.tMax, clear: CLEAR, gap: 16,
          score: r => Math.abs((r.s0 + r.s1) / 2 - targetS) +
            Math.abs((r.t0 + coping) - (hr.t1 + 16)) * 0.5 +
            (r.t0 + coping < hr.t1 + 8 ? 300 : 0)
        });
        if (res) {
          const waterRect = {
            s0: res.rect.s0 + coping,
            s1: res.rect.s1 - coping,
            t0: res.rect.t0 + coping,
            t1: res.rect.t1 - coping
          };
          const component = record("pool", waterRect, 0, res.sil, { sizeIndex: k });
          // Reserve the coping area against every component placed afterwards.
          placed[placed.length - 1].rect = res.rect;
          return component;
        }
      }
      return null;
    };
    const pool = tryPool(hr.t1 + 16 - 5) || tryPool(hr.t0 - 5);
    if (pool) components.push(pool);
  }

  // ---- pátio (quintal pavimentado) e, nos padrões mais altos, cobertura gourmet sobre ele
  let patio = null;
  if (roll.patio < rules.patio) {
    const { widthPx: w, depthPx: d } = PATIO_SIZES[tier];
    const res = place({
      w, d, tFrom: hr.t0, tTo: ext.tMax,
      score: r => Math.abs((r.s0 + r.s1) / 2 - houseCs) + Math.abs(r.t0 - (hr.t1 + 8)) + (r.t0 < hr.t1 ? 200 : 0)
    });
    if (res) {
      patio = record("patio", res.rect, 0, res.sil, { surface: surfaces.patio });
      components.push(patio);
    }
  }
  if (patio && roll.gourmet < rules.gourmet && patio.widthPx >= 96) {
    const g = { s0: patio.rect.s0 + 8, s1: patio.rect.s1 - 8, t0: patio.rect.t0 + 8, t1: patio.rect.t1 - 8 };
    const lift = COMPONENT_KINDS.gourmet.wallHeightPx + COMPONENT_KINDS.gourmet.roofRisePx;
    const sil = silhouetteOf(g, lift);
    if (inside(sil)) components.push(record("gourmet", g, lift, sil));
  }

  // ---- corredor lateral: faixa pavimentada ao lado da casa, no lado com mais espaço
  if (roll.corridor < rules.corridor) {
    const sides = [
      { side: "left", iv: freeInterval(local, hr.t0, hr.t1, CLEAR, -Infinity, hr.s0 + CLEAR) },
      { side: "right", iv: freeInterval(local, hr.t0, hr.t1, CLEAR, hr.s1 - CLEAR, Infinity) }
    ].filter(x => x.iv && x.iv.hi - x.iv.lo >= CORRIDOR.minWidthPx)
      .sort((a, b) => (b.iv.hi - b.iv.lo) - (a.iv.hi - a.iv.lo));
    for (const { side, iv } of sides) {
      const wC = Math.min(CORRIDOR.maxWidthPx, Math.floor((iv.hi - iv.lo) / STEP) * STEP);
      if (wC < CORRIDOR.minWidthPx) continue;
      const s0 = side === "left" ? iv.hi - wC : iv.lo;
      const rect = { s0, s1: s0 + wC, t0: hr.t0, t1: hr.t1 };
      const sil = accepts(rect, 0, 0);
      if (sil) { components.push(record("corridor", rect, 0, sil, { side, surface: surfaces.corridor })); break; }
    }
  }

  // ---- caminho da frente: do portão até a porta
  let pathRects = [];
  const doorS = house.entry.doorS;
  if (doorS != null && hr.t0 >= 32) {
    const gateS = house.entry.gateS ?? doorS;
    const tMid = snap(hr.t0 / 2);
    const hw = PATH_WIDTH / 2;
    const segs = [
      { s0: gateS - hw, s1: gateS + hw, t0: CLEAR, t1: tMid + hw },
      { s0: Math.min(gateS, doorS) - hw, s1: Math.max(gateS, doorS) + hw, t0: tMid - hw, t1: tMid + hw },
      { s0: doorS - hw, s1: doorS + hw, t0: tMid - hw, t1: hr.t0 }
    ];
    const clearOfOthers = segs.every(sg => placed.every(o => o.kind === "house" || !rectsOverlap(sg, o.rect, 0)));
    const insideLot = segs.every(sg => {
      const iv = freeInterval(local, sg.t0, sg.t1, 0);
      return iv && sg.s0 >= iv.lo && sg.s1 <= iv.hi;
    });
    const world0 = [{ s: gateS, t: CLEAR }, { s: doorS, t: hr.t0 }].map(p => toWorld(frame, p.s, p.t));
    if (clearOfOthers && insideLot && withinOwnerMargin(world0, owner, chunkSize)) {
      const pts = [{ s: gateS, t: CLEAR }, { s: gateS, t: tMid }, { s: doorS, t: tMid }, { s: doorS, t: hr.t0 }];
      const world = pts.map(p => roundPoint(toWorld(frame, p.s, p.t)));
      pathRects = segs;
      components.push({
        id: componentId(lotKey, "path"), kind: "path", widthPx: PATH_WIDTH, depthPx: null, heightPx: 0,
        points: pts.map(p => ({ s: round2(p.s), t: round2(p.t) })), worldPoints: world, surface: surfaces.path,
        rect: null, corners: null, silhouette: convexHull(world).map(roundPoint), collision: COMPONENT_KINDS.path.collision
      });
    }
  }

  // ---- jardim: poucas plantas, sempre com o sprite INTEIRO dentro do lote e longe das construções.
  // (Copas de árvore são desenhadas acima de tudo, inclusive das casas; por isso a caixa do sprite não
  // pode encostar na silhueta da casa, garagem, edícula ou cobertura gourmet.) Sorteio próprio: não mexe
  // nos demais componentes.
  {
    const gr = makeRng(hashString(`property-garden|${lotKey}|${variant}`));
    const between = ([lo, hi]) => lo + Math.floor(gr.next() * (hi - lo + 1));
    const nTrees = between(rules.trees), nSmall = between(rules.small);
    const wanted = [];
    for (let i = 0; i < nTrees; i++) wanted.push({ group: "tree", zone: "any" });
    for (let i = 0; i < nSmall; i++) {
      const r = gr.next();
      const group = r < 0.4 ? "bush" : r < 0.65 ? "flower" : r < 0.85 ? "pot" : "banana";
      wanted.push({ group, zone: group === "banana" ? "any" : gr.next() < 0.6 ? "front" : "any" });
    }
    // Caixas (em pixels do mundo) das construções que as plantas não podem cobrir.
    const solidBoxes = components
      .filter(c => c.kind === "house" || c.kind === "garage" && c.covered || c.kind === "edicula" || c.kind === "gourmet")
      .map(c => {
        const xs = c.silhouette.map(p => p.x), ys = c.silhouette.map(p => p.y);
        return { x0: Math.min(...xs) - 6, x1: Math.max(...xs) + 6, y0: Math.min(...ys) - 6, y1: Math.max(...ys) + 6 };
      });
    const items = [], feet = [];
    for (const { group, zone } of wanted) {
      const def = DECOR_ASSETS[group];
      let pick = gr.next() * def.picks.reduce((s, [, w]) => s + w, 0);
      let asset = def.picks[def.picks.length - 1][0];
      for (const [id, w] of def.picks) { if (pick < w) { asset = id; break; } pick -= w; }
      const scale = round2(def.scale[0] + gr.next() * (def.scale[1] - def.scale[0]));
      const spr = DECOR_SPRITES[asset];
      const w = spr.w * scale, h = spr.h * scale;
      const above = h * spr.ay, below = h * (1 - spr.ay);        // altura acima e abaixo do pé
      const half = (w * def.crown) / 2;                            // meia largura da copa
      const margin = group === "tree" || group === "banana" ? 18 : 10;
      const tLo = zone === "front" ? CLEAR + 12 : hr.t0 + 4;
      const tHi = zone === "front" ? Math.max(tLo, hr.t0 - 6) : ext.tMax - 14;
      for (let attempt = 0; attempt < 12; attempt++) {
        const t = tLo + gr.next() * (tHi - tLo);
        const r = gr.next();
        const iv = freeInterval(local, t, t, 14);
        if (!iv || iv.hi <= iv.lo) continue;
        const s = iv.lo + r * (iv.hi - iv.lo);
        if (placed.some(o => s > o.rect.s0 - margin && s < o.rect.s1 + margin && t > o.rect.t0 - margin && t < o.rect.t1 + margin)) continue;
        if (pathRects.some(p => s > p.s0 - 8 && s < p.s1 + 8 && t > p.t0 - 8 && t < p.t1 + 8)) continue;
        if (feet.some(f => Math.hypot(f.s - s, f.t - t) < Math.max(def.clearPx, f.clear))) continue;
        const foot = roundPoint(toWorld(frame, s, t));
        // caixa do sprite na tela
        const box = { x0: foot.x - half, x1: foot.x + half, y0: foot.y - above, y1: foot.y + below };
        if (solidBoxes.some(b => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0)) continue;
        const corners = [{ x: box.x0, y: box.y0 }, { x: box.x1, y: box.y0 }, { x: box.x1, y: box.y1 }, { x: box.x0, y: box.y1 }];
        if (!polygonInsideRing(corners, inner)) continue;
        if (!withinOwnerMargin(corners, owner, chunkSize)) continue;
        feet.push({ s, t, clear: def.clearPx });
        items.push({
          id: `${componentId(lotKey, "garden")}:${items.length}`, group, asset, scale,
          s: round2(s), t: round2(t), x: foot.x, y: foot.y, reachPx: round2(above),
          halfWidthPx: round2(half), belowPx: round2(below)
        });
        break;
      }
    }
    if (items.length) {
      const footPts = items.map(i => ({ x: i.x, y: i.y }));
      components.push({
        id: componentId(lotKey, "garden"), kind: "garden", items, widthPx: null, depthPx: null, heightPx: 0,
        rect: null, corners: null, silhouette: footPts.length >= 3 ? convexHull(footPts).map(roundPoint) : footPts,
        collision: COMPONENT_KINDS.garden.collision
      });
    }
  }

  // ---- chunks tocadas pela propriedade inteira (todas pertencem à dona)
  const seen = new Map();
  for (const c of components) {
    const pts = c.kind === "garden"
      ? c.items.flatMap(i => [{ x: i.x, y: i.y }, { x: i.x, y: i.y - i.reachPx }])
      : c.silhouette;
    for (const k of chunkRange(pts, chunkSize)) seen.set(`${k.cx},${k.cy}`, k);
  }
  const touchedChunks = [...seen.values()].sort((a, b) => a.cy - b.cy || a.cx - b.cx);

  return {
    ok: true,
    property: {
      version: PROPERTY_SPEC_VERSION,
      id: propertyId(lotKey),
      lotKey, variant, seed, tier,
      areaM2: round2(areaM2),
      owner,
      frame: house.frame,
      lot: house.lot,
      yard: { frontPx: hr.t0, backPx: round2(ext.tMax - hr.t1), leftPx: house.setbacks.leftPx, rightPx: house.setbacks.rightPx },
      components,
      touchedChunks
    }
  };
}

// Atalho: encaixa a casa (HouseSpec) e compõe a propriedade.
export function buildPropertySpec({ lotKey, lotKind = null, plan, variant = 0, chunkSize = HOUSE_CHUNK_SIZE_PX, houseResult = null }) {
  const hr = houseResult || buildHouseSpec({ lotKey, lotKind, plan, chunkSize });
  return composeProperty({ lotKey, plan, houseResult: hr, variant, chunkSize });
}
