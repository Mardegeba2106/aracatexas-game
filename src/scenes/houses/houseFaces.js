// Do HouseSpec para polígonos 2D na tela (sem Phaser): paredes, telhado e detalhes.
//
// Projeção oblíqua do jogo: tela = (x, y - z). O vetor que aponta para a câmera é (0, 1, 1),
// então uma face é visível quando sua normal externa N satisfaz N.y + N.z > 0. É a mesma
// regra dos muros (face de parede visível se a normal aponta para o sul da tela), estendida
// aos planos do telhado. Nada é girado nem esticado: cada face é um paralelogramo/trapézio
// calculado a partir da geometria do lote.
import { toWorld } from "./houseGeometry.js";

const LIGHT = (() => {
  const l = { x: -0.35, y: 0.45, z: 0.82 };
  const n = Math.hypot(l.x, l.y, l.z);
  return { x: l.x / n, y: l.y / n, z: l.z / n };
})();

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const normalize = v => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const project = p => ({ x: Math.round(p.x), y: Math.round(p.y - p.z) });
const lerp2 = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Normal externa (Newell) orientada para longe do centro da casa.
function outwardNormal(points, center) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    nx += (a.y - b.y) * (a.z + b.z);
    ny += (a.z - b.z) * (a.x + b.x);
    nz += (a.x - b.x) * (a.y + b.y);
  }
  let n = normalize({ x: nx, y: ny, z: nz });
  const c = points.reduce((s, p) => ({ x: s.x + p.x / points.length, y: s.y + p.y / points.length, z: s.z + p.z / points.length }), { x: 0, y: 0, z: 0 });
  if (n.x * (c.x - center.x) + n.y * (c.y - center.y) + n.z * (c.z - center.z) < 0) n = { x: -n.x, y: -n.y, z: -n.z };
  return n;
}

const shadeOf = n => {
  const d = Math.max(0, n.x * LIGHT.x + n.y * LIGHT.y + n.z * LIGHT.z);
  return 0.58 + 0.5 * d;
};

/**
 * @returns {{ faces: object[], overlays: object, silhouette: {x:number,y:number}[] }}
 *  faces: { kind: "wall"|"roof"|"gable", side, pts: [{x,y}], shade }  (só as visíveis)
 *  overlays: { bands, openings, roofLines, ridge } (detalhes do nível 0)
 */
export function buildHouseFaces(spec) {
  const frame = { origin: spec.frame.origin, u: spec.frame.u, v: spec.frame.v };
  const { s0, s1, t0, t1 } = spec.footprint;
  const H = spec.volume.wallHeightPx;
  const top = spec.volume.totalHeightPx;
  const o = spec.roof.overhangPx;
  const P = (s, t, z) => { const w = toWorld(frame, s, t); return { x: w.x, y: w.y, z }; };
  const center = { ...P((s0 + s1) / 2, (t0 + t1) / 2, 0), z: top / 2 };
  const w = s1 - s0, d = t1 - t0, cs = (s0 + s1) / 2, ct = (t0 + t1) / 2;

  const raw = [];
  // ---- paredes: 0 frente (t0), 1 direita (s1), 2 fundo (t1), 3 esquerda (s0)
  const base = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
  const sides = ["front", "right", "back", "left"];
  for (let i = 0; i < 4; i++) {
    const [as, at] = base[i], [bs, bt] = base[(i + 1) % 4];
    raw.push({ kind: "wall", side: sides[i], pts3: [P(as, at, 0), P(bs, bt, 0), P(bs, bt, H), P(as, at, H)] });
  }

  // ---- telhado
  const E = [[s0 - o, t0 - o], [s1 + o, t0 - o], [s1 + o, t1 + o], [s0 - o, t1 + o]].map(([s, t]) => P(s, t, H));
  const hip = spec.roof.type === "hip";
  let R0, R1;
  if (spec.roof.ridgeAxis === "u") {
    const half = hip ? Math.max(0, (w - d) / 2) : w / 2 + o;
    R0 = P(cs - half, ct, top); R1 = P(cs + half, ct, top);
    raw.push({ kind: "roof", side: "slope-front", pts3: [E[0], E[1], R1, R0], ridge: [R0, R1] });
    raw.push({ kind: "roof", side: "slope-back", pts3: [E[2], E[3], R0, R1], ridge: [R0, R1] });
    raw.push({ kind: hip ? "roof" : "gable", side: "end-left", pts3: [E[3], E[0], R0] });
    raw.push({ kind: hip ? "roof" : "gable", side: "end-right", pts3: [E[1], E[2], R1] });
  } else {
    const half = hip ? Math.max(0, (d - w) / 2) : d / 2 + o;
    R0 = P(cs, ct - half, top); R1 = P(cs, ct + half, top);
    raw.push({ kind: "roof", side: "slope-left", pts3: [E[0], E[3], R1, R0], ridge: [R0, R1] });
    raw.push({ kind: "roof", side: "slope-right", pts3: [E[1], E[2], R1, R0], ridge: [R0, R1] });
    raw.push({ kind: hip ? "roof" : "gable", side: "end-front", pts3: [E[0], E[1], R0] });
    raw.push({ kind: hip ? "roof" : "gable", side: "end-back", pts3: [E[2], E[3], R1] });
  }

  const faces = [];
  for (const f of raw) {
    const n = outwardNormal(f.pts3, center);
    if (n.y + n.z <= 0.02) continue; // face de costas para a câmera
    faces.push({
      kind: f.kind, side: f.side, normal: n, shade: shadeOf(n),
      pts: f.pts3.map(project),
      ridge: f.ridge ? f.ridge.map(project) : null
    });
  }
  // Paredes primeiro; o telhado (com beiral) cobre o topo das paredes.
  const order = { wall: 0, gable: 1, roof: 2 };
  faces.sort((a, b) => order[a.kind] - order[b.kind]);

  // ---- detalhes (nível 0)
  const visible = new Set(faces.filter(f => f.kind === "wall").map(f => f.side));
  const bands = [], openings = [];
  const BAND = 5;
  const wallEdge = side => {
    const i = sides.indexOf(side);
    return { a: base[i], b: base[(i + 1) % 4] };
  };
  for (const side of visible) {
    const { a, b } = wallEdge(side);
    bands.push([project(P(a[0], a[1], 0)), project(P(b[0], b[1], 0)), project(P(b[0], b[1], BAND)), project(P(a[0], a[1], BAND))]);
  }
  const addOpenings = (list, side, t) => {
    if (!visible.has(side)) return;
    for (const op of list) {
      const l = toWorld(frame, op.s - op.w / 2, t), r = toWorld(frame, op.s + op.w / 2, t);
      openings.push({
        kind: op.kind, variant: op.variant, side,
        pts: [project({ ...l, z: op.z }), project({ ...r, z: op.z }), project({ ...r, z: op.z + op.h }), project({ ...l, z: op.z + op.h })],
        axisShift: { x: Math.round(frame.u.x * 100) / 100, y: Math.round(frame.u.y * 100) / 100 }
      });
    }
  };
  addOpenings(spec.facade.openings.front, "front", t0);
  addOpenings(spec.facade.openings.back, "back", t1);

  // Fileiras (cerâmica) ou nervuras (metálico) em cada água visível.
  const roofLines = [];
  const pushLine = (a, b, tone, shade) => roofLines.push({ a, b, tone, shade });
  const metallic = spec.roof.material === "telhado_metalico";
  const lineSpacing = Math.max(4, Number(spec.roof.lineSpacingPx) || 4);
  for (const f of faces) {
    if (f.kind !== "roof") continue;
    const p = f.pts;
    if (p.length === 4) {
      // p0-p1 = beiral, p3-p2 = cumeeira (mesma correspondência: p0<->p3, p1<->p2)
      if (metallic) {
        const n = Math.max(2, Math.round(dist2(p[0], p[1]) / Math.max(6, lineSpacing)));
        for (let k = 1; k < n; k++) pushLine(lerp2(p[0], p[1], k / n), lerp2(p[3], p[2], k / n), k % 2 ? 0.86 : 1.1, f.shade);
      } else {
        const n = Math.max(2, Math.round(dist2(p[0], p[3]) / lineSpacing));
        for (let k = 1; k < n; k++) pushLine(lerp2(p[0], p[3], k / n), lerp2(p[1], p[2], k / n), 0.8, f.shade);
      }
    } else if (p.length === 3) {
      const apex = p[2];
      const n = Math.max(2, Math.round(Math.max(dist2(p[0], apex), dist2(p[1], apex)) / lineSpacing));
      for (let k = 1; k < n; k++) pushLine(lerp2(p[0], apex, k / n), lerp2(p[1], apex, k / n), 0.8, f.shade);
    }
  }
  const ridge = (R0.x !== R1.x || R0.y !== R1.y) ? [project(R0), project(R1)] : null;
  return { faces, overlays: { bands, openings, roofLines, ridge }, silhouette: spec.silhouette };
}

// Contagem de comandos de desenho por nível de LOD (para orçamento de desempenho).
export function commandBudget(faceSet) {
  const body = faceSet.faces.length * 2; // preenchimento + contorno
  const detail = faceSet.overlays.bands.length + faceSet.overlays.openings.length * 2 +
    faceSet.overlays.roofLines.length + (faceSet.overlays.ridge ? 1 : 0);
  return { level0: body + detail, level1: body, level2: body, level3: 1 };
}
