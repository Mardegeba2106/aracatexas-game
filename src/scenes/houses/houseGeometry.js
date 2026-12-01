// Geometria pura do sistema de casas (sem Phaser): referencial do lote, encaixe e silhueta.
// Coordenadas em pixels do mundo (16 px/m, eixo Y para baixo, como em lotWalls.js).
import { pointInRing } from "../../utils/geometry.js";

const EPS = 1e-6;

export const round2 = v => Math.round(v * 100) / 100;
export const roundPoint = p => ({ x: round2(p.x), y: round2(p.y) });

export function ringCentroid(ring) {
  let x = 0, y = 0;
  for (const p of ring) { x += p.x; y += p.y; }
  return { x: x / ring.length, y: y / ring.length };
}

const orient = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

// Interseção própria (cruzamento); tocar na ponta não conta.
export function segmentsCross(a, b, c, d) {
  const d1 = orient(a, b, c), d2 = orient(a, b, d);
  const d3 = orient(c, d, a), d4 = orient(c, d, b);
  return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) &&
    ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
}

// Todos os vértices dentro do anel e nenhuma aresta cruzando o contorno.
export function polygonInsideRing(poly, ring) {
  for (const p of poly) if (!pointInRing(p, ring)) return false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    for (let j = 0; j < ring.length; j++) {
      if (segmentsCross(a, b, ring[j], ring[(j + 1) % ring.length])) return false;
    }
  }
  return true;
}

export function polygonsOverlap(a, b) {
  for (const p of a) if (pointInRing(p, b)) return true;
  for (const p of b) if (pointInRing(p, a)) return true;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segmentsCross(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
    }
  }
  return false;
}

export function convexHull(points) {
  const pts = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  if (pts.length < 3) return pts;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

export function isConvex(ring, tolerance = 1e-3) {
  let sign = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const c = orient(ring[i], ring[(i + 1) % n], ring[(i + 2) % n]);
    if (Math.abs(c) < tolerance) continue;
    const s = c > 0 ? 1 : -1;
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

// Referencial do lote: s corre ao longo da frente, t entra no terreno (da rua para o fundo).
export function buildFrame(ring, frontIdx) {
  const n = ring.length;
  const a = ring[frontIdx], b = ring[(frontIdx + 1) % n];
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  let v = { x: -u.y, y: u.x };
  const c = ringCentroid(ring);
  if ((c.x - a.x) * v.x + (c.y - a.y) * v.y < 0) v = { x: -v.x, y: -v.y };
  return { origin: { x: a.x, y: a.y }, u, v, frontLengthPx: length };
}

export const toLocal = (frame, p) => ({
  s: (p.x - frame.origin.x) * frame.u.x + (p.y - frame.origin.y) * frame.u.y,
  t: (p.x - frame.origin.x) * frame.v.x + (p.y - frame.origin.y) * frame.v.y
});

export const toWorld = (frame, s, t) => ({
  x: frame.origin.x + frame.u.x * s + frame.v.x * t,
  y: frame.origin.y + frame.u.y * s + frame.v.y * t
});

export function frameExtents(ring, frame) {
  let sMin = Infinity, sMax = -Infinity, tMax = 0;
  for (const p of ring) {
    const { s, t } = toLocal(frame, p);
    sMin = Math.min(sMin, s);
    sMax = Math.max(sMax, s);
    tMax = Math.max(tMax, t);
  }
  return { sMin, sMax, tMax };
}

// Intervalo [min, max] de s do anel (convexo) na linha de profundidade t.
export function spanAt(ring, frame, t) {
  return spanAtLocal(ring.map(p => toLocal(frame, p)), t);
}

// Versão sem alocação: recebe o anel já convertido para (s, t), calculado uma vez por lote.
export function spanAtLocal(local, t) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < local.length; i++) {
    const a = local[i], b = local[(i + 1) % local.length];
    if ((a.t - t) * (b.t - t) > 0) continue;
    const dt = b.t - a.t;
    if (Math.abs(dt) < EPS) {
      min = Math.min(min, a.s, b.s);
      max = Math.max(max, a.s, b.s);
    } else {
      const s = a.s + (b.s - a.s) * ((t - a.t) / dt);
      min = Math.min(min, s);
      max = Math.max(max, s);
    }
  }
  return Number.isFinite(min) ? { min, max } : null;
}

// Para onde a fachada de frente aponta na tela (S = sul/baixo da tela).
export function screenFacing(frame) {
  const out = { x: -frame.v.x, y: -frame.v.y };
  if (Math.abs(out.y) >= Math.abs(out.x)) return out.y > 0 ? "S" : "N";
  return out.x > 0 ? "E" : "W";
}
