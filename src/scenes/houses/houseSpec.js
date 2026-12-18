// HouseSpec: descrição pura e determinística de UMA casa dentro de UM lote.
//
// Entrada: o plano de muro do lote (planLotWall), o tipo do lote e o ID estável do lote.
// Saída: dados serializáveis (sem Phaser, sem texturas). Quem desenha é um renderer separado.
//
// Garantias deste módulo (cobertas por scripts/test_house_spec.mjs):
//  - mesmo lote + mesma variante => mesmo spec, em qualquer ordem de chamada;
//  - o retângulo da casa (com folga) fica DENTRO do anel interno do muro;
//  - a silhueta na tela (base + paredes + telhado, que "sobe" na projeção oblíqua) também fica
//    dentro do anel. Assim o telhado nunca passa por trás/por cima do muro do fundo nem invade
//    a calçada ou o vizinho, e a ordem de render casa x muro não precisa de exceções;
//  - uma única "chunk dona" (a do âncora do muro) desenha a casa inteira.
import { makeRng, hashString } from "./houseRng.js";
import { HOUSE_MODELS, MODEL_IDS, OPENING_SIZES, COMPONENT_SCALE } from "./houseModels.js";
import {
  buildFrame, frameExtents, spanAt, spanAtLocal, toLocal, toWorld, convexHull, isConvex,
  polygonInsideRing, screenFacing, round2, roundPoint, ringCentroid
} from "./houseGeometry.js";

export const HOUSE_SPEC_VERSION = 1;
export const HOUSE_CHUNK_SIZE_PX = 512;
const STEP = 16;

// Contadores da busca de encaixe (somente leitura; servem para medir o custo por lote nos perfis e testes).
export const specCounters = { pairs: 0, pairsPruned: 0, t0: 0, rects: 0, edgeOk: 0, bboxOk: 0, accepted: 0 };
export const resetSpecCounters = () => { for (const k of Object.keys(specCounters)) specCounters[k] = 0; };

export const houseId = lotKey => `house:${lotKey}`;

// Protótipo: só lotes regulares, quadrilaterais convexos e com plano de muro e frente definidos.
// `wall_policy: "none"` NÃO é tratado aqui como regra universal; o que bloqueia agora é o
// tipo do lote ("special") e a falta de geometria utilizável. Terrenos especiais entram depois.
export function checkEligibility({ lotKind, plan }) {
  if (lotKind === "special") return { ok: false, reason: "special_lot" };
  if (!plan || !plan.ok) return { ok: false, reason: "no_wall_plan" };
  if (!(plan.frontIdx >= 0)) return { ok: false, reason: "no_front" };
  const inner = plan.rings?.inner;
  if (!inner || inner.length !== 4) return { ok: false, reason: "non_quad" };
  if (!isConvex(inner)) return { ok: false, reason: "non_convex" };
  return { ok: true };
}

const stepsDown = (target, min) => {
  const out = [];
  for (let v = Math.floor(target / STEP) * STEP; v >= min; v -= STEP) out.push(v);
  if (!out.length || out[out.length - 1] > min) out.push(min);
  return out;
};

// Pontos brutos da silhueta (antes do casco convexo): base, beiral elevado e pontas da cumeeira.
function spriteEnvelopePoints(frame, rect, envelope, minOverhangPx = 0, minHeightPx = 0) {
  // The Blender envelope protects the real rendered sprite. The procedural fallback
  // may be slightly wider/taller, so the reserved silhouette must contain both.
  const left = Math.max(envelope.leftPx, minOverhangPx);
  const right = Math.max(envelope.rightPx, minOverhangPx);
  const front = Math.max(envelope.frontPx, minOverhangPx);
  const back = Math.max(envelope.backPx, minOverhangPx);
  const height = Math.max(envelope.visualHeightPx, minHeightPx);
  const s0 = rect.s0 - left;
  const s1 = rect.s1 + right;
  const t0 = rect.t0 - front;
  const t1 = rect.t1 + back;
  const ground = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]
    .map(([s, t]) => toWorld(frame, s, t));
  const raised = ground.map(p => ({ x: p.x, y: p.y - height }));
  return [...ground, ...raised];
}

function supportsSpriteAngle() {
  // Sprite angles are generated from the actual lot angle by the Blender demand build.
  // Do not reject a lot merely because its frontage is between pre-rendered cardinal angles.
  return true;
}

function silhouettePoints(frame, rect, wallH, roofRise, overhang, roof, ridgeAxis) {
  const { s0, s1, t0, t1 } = rect;
  const o = overhang;
  const base = [[s0 - o, t0 - o], [s1 + o, t0 - o], [s1 + o, t1 + o], [s0 - o, t1 + o]]
    .map(([s, t]) => toWorld(frame, s, t));
  const eave = base.map(p => ({ x: p.x, y: p.y - wallH }));
  const cs = (s0 + s1) / 2, ct = (t0 + t1) / 2, w = s1 - s0, d = t1 - t0;
  let a, b;
  if (ridgeAxis === "u") {
    const half = roof.type === "hip" ? Math.max(0, (w - d) / 2) : w / 2 + o;
    a = toWorld(frame, cs - half, ct); b = toWorld(frame, cs + half, ct);
  } else {
    const half = roof.type === "hip" ? Math.max(0, (d - w) / 2) : d / 2 + o;
    a = toWorld(frame, cs, ct - half); b = toWorld(frame, cs, ct + half);
  }
  const ridge = [a, b].map(p => ({ x: p.x, y: p.y - wallH - roofRise }));
  return [...base, ...eave, ...ridge];
}

const boxOf = pts => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  return { minX, minY, maxX, maxY };
};
const boxInside = (a, b) => a.minX >= b.minX && a.maxX <= b.maxX && a.minY >= b.minY && a.maxY <= b.maxY;

// Procura o maior retângulo (até o alvo do modelo) que cabe no lote, perto do recuo preferido.
//
// Custo: a busca é um laço (largura x profundidade x recuo da frente x alinhamento). Em lotes grandes
// e nos que não comportam a casa, ela percorria centenas de recuos por par e ordenava essa lista a cada par.
// Otimizações (todas só descartam candidatos que já seriam recusados; o resultado é idêntico):
//  1. a lista de recuos é montada e ordenada UMA vez por lote (antes: uma vez por par largura x profundidade);
//  2. poda por par em O(1): a caixa da silhueta (sobe wallH) precisa caber na caixa permitida
//     (caixa do lote ∩ janela de chunks da dona); se nem a caixa mínima cabe, o par inteiro é descartado;
//  3. poda por candidato com a caixa do retângulo girado (1 toWorld), antes do casco convexo e dos testes
//     de polígono; o teste exato continua sendo feito nos que sobram;
//  5. o custo real (medido com --cpu-prof) estava no casco convexo da silhueta, calculado para ~67 mil candidatos
//     que depois eram recusados. Em lote convexo, uma casa cabe se TODOS os pontos da silhueta cabem; por isso
//     os 8 pontos de canto (chão e beiral elevado) são testados contra as arestas do lote, sem alocar nada,
//     antes do casco. Um ponto fora do lote implica um vértice do casco fora dele, então só se recusa o que
//     o teste exato também recusaria;
//  4. spans do lote em cache por profundidade; o teste do chão (que a construção do intervalo [sL, sR]
//     já garante em lotes convexos) fica por último, só para o candidato aceito.
const PRUNE_TOL = 0.02;
const EDGE_EPS = 1e-6;

// Arestas do anel como semiplanos (normal interna unitária e deslocamento): ponto dentro se n.p + k >= 0.
function ringEdges(ring) {
  const c = ringCentroid(ring);
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if ((c.x - a.x) * nx + (c.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
    return { nx, ny, k: -(nx * a.x + ny * a.y) };
  });
}
function placeFootprint({ model, frame, ext, inner, rng, wallH, roof, owner, chunkSize }) {
  const clear = model.setbacks.clearancePx;
  const wTarget = rng.range(...model.footprint.widthPx);
  const dTarget = rng.range(...model.footprint.depthPx);
  const t0Pref = Math.round(rng.range(...model.setbacks.frontPx) / STEP) * STEP;
  const align = rng.weighted(model.sideAlign).value;
  const widths = stepsDown(wTarget, model.minFootprint.widthPx);
  const depths = stepsDown(dTarget, model.minFootprint.depthPx);
  const o = model.roofOverhangPx;
  const local = inner.map(p => toLocal(frame, p)); // uma vez por lote
  const ringBox = boxOf(inner);

  // Janela de chunks em que a dona garante a casa carregada (mesma regra de withinOwnerMargin).
  const loX = (owner.cx - OWNER_MARGIN_CHUNKS) * chunkSize, hiX = (owner.cx + OWNER_MARGIN_CHUNKS + 1) * chunkSize;
  const loY = (owner.cy - OWNER_MARGIN_CHUNKS) * chunkSize, hiY = (owner.cy + OWNER_MARGIN_CHUNKS + 1) * chunkSize;
  const allowed = {
    minX: Math.max(ringBox.minX, loX) - PRUNE_TOL, maxX: Math.min(ringBox.maxX, hiX) + PRUNE_TOL,
    minY: Math.max(ringBox.minY, loY) - PRUNE_TOL, maxY: Math.min(ringBox.maxY, hiY) + PRUNE_TOL
  };

  // Recuos candidatos: uma vez por lote, ordenados por proximidade do recuo preferido.
  const t0All = [];
  for (let t0 = Math.ceil(model.setbacks.minFrontPx / STEP) * STEP; t0 + model.minFootprint.depthPx + clear <= ext.tMax; t0 += STEP) {
    t0All.push(t0);
  }
  t0All.sort((a, b) => Math.abs(a - t0Pref) - Math.abs(b - t0Pref) || a - b);

  const edges = ringEdges(inner);
  const nEdges = edges.length;
  const alignOrder = [align, "center", "left", "right"].filter((v, i, arr) => arr.indexOf(v) === i);
  const spanCache = new Map();
  const spanAtCached = t => {
    let v = spanCache.get(t);
    if (v === undefined) { v = spanAtLocal(local, t); spanCache.set(t, v); }
    return v;
  };
  const ax = Math.abs(frame.u.x), ay = Math.abs(frame.u.y), bx = Math.abs(frame.v.x), by = Math.abs(frame.v.y);

  for (const w of widths) {
    if (w + 2 * clear > ext.sMax - ext.sMin) continue;
    for (const d of depths) {
      if (model.setbacks.minFrontPx + d + clear > ext.tMax) continue;
      // Caixa do retângulo girado (com beiral) e altura mínima da silhueta (base + parede elevada).
      const halfX = (ax * (w + 2 * o) + bx * (d + 2 * o)) / 2, halfY = (ay * (w + 2 * o) + by * (d + 2 * o)) / 2;
      if (2 * halfX > allowed.maxX - allowed.minX || 2 * halfY + wallH > allowed.maxY - allowed.minY) {
        specCounters.pairsPruned++;
        continue;
      }
      specCounters.pairs++;
      const hw = w / 2 + o, hd = d / 2 + o;
      const offX = [-hw * frame.u.x - hd * frame.v.x, hw * frame.u.x - hd * frame.v.x, hw * frame.u.x + hd * frame.v.x, -hw * frame.u.x + hd * frame.v.x];
      const offY = [-hw * frame.u.y - hd * frame.v.y, hw * frame.u.y - hd * frame.v.y, hw * frame.u.y + hd * frame.v.y, -hw * frame.u.y + hd * frame.v.y];
      const roofRise = Math.max(8, Math.round(roof.pitch * Math.min(w, d) / 2));
      const ridgeAxis = w >= d ? "u" : "v";
      for (const t0 of t0All) {
        if (t0 + d + clear > ext.tMax) continue;
        specCounters.t0++;
        const t1 = t0 + d;
        const front = spanAtCached(t0 - clear), back = spanAtCached(t1 + clear);
        if (!front || !back) continue;
        const sL = Math.max(front.min, back.min) + clear;
        const sR = Math.min(front.max, back.max) - clear;
        if (sR - sL < w) continue;
        for (const key of alignOrder) {
          const s0 = round2(key === "left" ? sL : key === "right" ? sR - w : (sL + sR - w) / 2);
          const rect = { s0, s1: round2(s0 + w), t0, t1 };
          specCounters.rects++;
          // Poda barata: a caixa do retângulo girado (centro + meias-extensões) contra a caixa permitida.
          const c = toWorld(frame, (rect.s0 + rect.s1) / 2, (t0 + t1) / 2);
          if (c.x - halfX < allowed.minX || c.x + halfX > allowed.maxX ||
              c.y - halfY - wallH < allowed.minY || c.y + halfY > allowed.maxY) continue;
          // Pré-filtro sem alocação: 4 cantos do beiral no chão e elevados (wallH) dentro das arestas do lote.
          let outside = false;
          for (let q = 0; q < 4 && !outside; q++) {
            const px = c.x + offX[q], py = c.y + offY[q];
            for (let e = 0; e < nEdges; e++) {
              const ed = edges[e];
              if (ed.nx * px + ed.ny * py + ed.k < -EDGE_EPS || ed.nx * px + ed.ny * (py - wallH) + ed.k < -EDGE_EPS) { outside = true; break; }
            }
          }
          if (outside) continue;
          specCounters.edgeOk++;
          const raw = model.spriteEnvelopePx
            ? spriteEnvelopePoints(frame, rect, model.spriteEnvelopePx, o, wallH + roofRise)
            : silhouettePoints(frame, rect, wallH, roofRise, o, roof, ridgeAxis);
          const rawBox = boxOf(raw);
          if (!boxInside(rawBox, ringBox)) continue;
          if (rawBox.minX < loX - PRUNE_TOL || rawBox.maxX > hiX + PRUNE_TOL ||
              rawBox.minY < loY - PRUNE_TOL || rawBox.maxY > hiY + PRUNE_TOL) continue;
          specCounters.bboxOk++;
          const silhouette = convexHull(raw).map(roundPoint);
          if (!polygonInsideRing(silhouette, inner)) continue;
          // A chunk dona precisa estar carregada sempre que qualquer parte da casa estiver visível.
          if (!withinOwnerMargin(silhouette, owner, chunkSize)) continue;
          const ground = [[rect.s0 - clear, t0 - clear], [rect.s1 + clear, t0 - clear],
            [rect.s1 + clear, t1 + clear], [rect.s0 - clear, t1 + clear]].map(([ss, tt]) => toWorld(frame, ss, tt));
          if (!polygonInsideRing(ground, inner)) continue;
          specCounters.accepted++;
          return { rect, roofRise, ridgeAxis, silhouette, align: key };
        }
      }
    }
  }
  return null;
}

function layOutFront(model, rect, rng, gateS) {
  const w = rect.s1 - rect.s0;
  const sumW = slots => slots.reduce((acc, s) => acc + OPENING_SIZES[s.kind].w, 0);
  const fitting = model.facadeLayouts.filter(l => sumW(l.slots) + 8 * (l.slots.length + 1) <= w);
  const picked = rng.weighted(fitting.length ? fitting : model.facadeLayouts);
  if (!fitting.length) return { layoutId: null, openings: [] };
  let slots = picked.slots;
  const doorIdx = slots.findIndex(s => s.kind === "door");
  if (gateS != null && doorIdx >= 0) {
    const doorPos = doorIdx - (slots.length - 1) / 2;
    const gateLeft = gateS < (rect.s0 + rect.s1) / 2;
    if ((gateLeft && doorPos > 0) || (!gateLeft && doorPos < 0)) slots = [...slots].reverse();
  }
  const gap = (w - sumW(slots)) / (slots.length + 1);
  let s = rect.s0 + gap;
  const openings = [];
  for (const slot of slots) {
    const size = OPENING_SIZES[slot.kind];
    openings.push({ kind: slot.kind, variant: slot.variant, s: round2(s + size.w / 2), w: size.w, h: size.h, z: size.z });
    s += size.w + gap;
  }
  return { layoutId: picked.id, openings };
}

function layOutBack(model, rect, rng) {
  const w = rect.s1 - rect.s0;
  const size = OPENING_SIZES.window;
  const count = Math.min(rng.int(1, 2), Math.max(1, Math.floor((w - 8) / (size.w + 8))));
  const gap = (w - count * size.w) / (count + 1);
  const openings = [];
  for (let i = 0; i < count; i++) {
    openings.push({
      kind: "window", variant: model.backWindowVariant,
      s: round2(rect.s0 + gap * (i + 1) + size.w * i + size.w / 2), w: size.w, h: size.h, z: size.z
    });
  }
  return openings;
}

export const OWNER_MARGIN_CHUNKS = 1; // = marginChunks do WorldChunkManager
export const withinOwnerMargin = (points, owner, chunkSize) =>
  chunkRange(points, chunkSize).every(c =>
    Math.abs(c.cx - owner.cx) <= OWNER_MARGIN_CHUNKS && Math.abs(c.cy - owner.cy) <= OWNER_MARGIN_CHUNKS);

export function chunkRange(points, chunkSize) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const out = [];
  for (let cy = Math.floor(minY / chunkSize); cy <= Math.floor(maxY / chunkSize); cy++) {
    for (let cx = Math.floor(minX / chunkSize); cx <= Math.floor(maxX / chunkSize); cx++) out.push({ cx, cy });
  }
  return out;
}

/**
 * @param {{ lotKey: string, lotKind?: string, plan: object|null, variant?: number,
 *           modelId?: string|null, chunkSize?: number }} input
 * @returns {{ ok: true, spec: object } | { ok: false, reason: string, lotKey: string }}
 */
export function buildHouseSpec({ lotKey, lotKind = null, plan, variant = 0, modelId = null, chunkSize = HOUSE_CHUNK_SIZE_PX }) {
  const fail = reason => ({ ok: false, reason, lotKey });
  const eligibility = checkEligibility({ lotKind, plan });
  if (!eligibility.ok) return fail(eligibility.reason);
  if (modelId && !HOUSE_MODELS[modelId]) return fail("unknown_model");

  const inner = plan.rings.inner;
  const frame = buildFrame(inner, plan.frontIdx);
  const ext = frameExtents(inner, frame);
  const owner = { cx: Math.floor(plan.anchor.x / chunkSize), cy: Math.floor(plan.anchor.y / chunkSize) };
  const seed = hashString(`house|${lotKey}|${variant}`);
  const chooser = makeRng(seed);

  const fits = model => {
    const clear = model.setbacks.clearancePx;
    const lotWidth = ext.sMax - ext.sMin;
    if (model.minLotPx &&
        (lotWidth + 1e-6 < model.minLotPx.widthPx ||
         ext.tMax + 1e-6 < model.minLotPx.depthPx)) return false;
    return lotWidth >= model.minFootprint.widthPx + 2 * clear &&
      ext.tMax >= model.setbacks.minFrontPx + model.minFootprint.depthPx + clear &&
      supportsSpriteAngle(frame, model);
  };
  let candidates = (modelId ? [modelId] : MODEL_IDS).map(id => HOUSE_MODELS[id]).filter(fits);
  if (!candidates.length) return fail("lot_too_small");

  // Sorteia a ordem dos modelos candidatos; se o primeiro não encaixar, tenta o seguinte.
  const ordered = [];
  while (candidates.length) {
    const pick = chooser.weighted(candidates);
    ordered.push(pick);
    candidates = candidates.filter(m => m !== pick);
  }

  for (const model of ordered) {
    const rng = makeRng(hashString(`${seed}|${model.id}`));
    const roof = rng.weighted(model.roofs);
    const wallH = Math.round(rng.range(...model.wallHeightPx));
    const placed = placeFootprint({ model, frame, ext, inner, rng, wallH, roof, owner, chunkSize });
    if (!placed) continue;

    const { rect } = placed;
    const gateS = plan.gateSegment
      ? toLocal(frame, {
        x: (plan.gateSegment.a.x + plan.gateSegment.b.x) / 2,
        y: (plan.gateSegment.a.y + plan.gateSegment.b.y) / 2
      }).s
      : null;
    const front = layOutFront(model, rect, rng, gateS);
    const back = layOutBack(model, rect, rng);
    const door = front.openings.find(o => o.kind === "door");
    const midT = (rect.t0 + rect.t1) / 2;
    const midSpan = spanAt(inner, frame, midT);
    const w = rect.s1 - rect.s0, d = rect.t1 - rect.t0;
    const corners = [[rect.s0, rect.t0], [rect.s1, rect.t0], [rect.s1, rect.t1], [rect.s0, rect.t1]]
      .map(([s, t]) => roundPoint(toWorld(frame, s, t)));

    return {
      ok: true,
      spec: {
        version: HOUSE_SPEC_VERSION,
        id: houseId(lotKey),
        lotKey,
        variant,
        seed,
        modelId: model.id,
        category: model.category,
        componentScale: COMPONENT_SCALE,
        owner: { cx: owner.cx, cy: owner.cy, chunkSize },
        frame: {
          origin: roundPoint(frame.origin),
          u: { x: round2(frame.u.x * 1000) / 1000, y: round2(frame.u.y * 1000) / 1000 },
          v: { x: round2(frame.v.x * 1000) / 1000, y: round2(frame.v.y * 1000) / 1000 },
          facing: screenFacing(frame),
          rotationDeg: round2(Math.atan2(frame.u.y, frame.u.x) * 180 / Math.PI),
          frontLengthPx: round2(frame.frontLengthPx)
        },
        lot: { widthPx: round2(ext.sMax - ext.sMin), depthPx: round2(ext.tMax) },
        footprint: { ...rect, widthPx: round2(w), depthPx: round2(d), corners },
        setbacks: {
          frontPx: rect.t0,
          backPx: round2(ext.tMax - rect.t1),
          leftPx: round2(rect.s0 - (midSpan?.min ?? rect.s0)),
          rightPx: round2((midSpan?.max ?? rect.s1) - rect.s1),
          align: placed.align
        },
        volume: {
          wallHeightPx: wallH,
          roofRisePx: placed.roofRise,
          totalHeightPx: wallH + placed.roofRise
        },
        roof: {
          type: roof.type, material: roof.material, pitch: roof.pitch,
          ridgeAxis: placed.ridgeAxis, overhangPx: model.roofOverhangPx,
          lineSpacingPx: model.roofLineSpacingPx ?? 4
        },
        facade: {
          wallMaterial: "reboco",
          wallColor: rng.pick(model.wallColors),
          layoutId: front.layoutId,
          openings: { front: front.openings, back }
        },
        entry: {
          hasGate: gateS != null,
          gateS: gateS == null ? null : round2(gateS),
          doorS: door ? door.s : null
        },
        silhouette: placed.silhouette,
        touchedChunks: chunkRange(placed.silhouette, chunkSize)
      }
    };
  }
  return fail("no_fit");
}

// Só a chunk dona (âncora do muro do lote) desenha a casa. Mesma regra de drawLotWalls.
export const isOwnedByChunk = (spec, cx, cy) => spec.owner.cx === cx && spec.owner.cy === cy;
