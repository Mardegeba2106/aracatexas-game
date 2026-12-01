// Das faces 2D da casa para quads texturizados (sem Phaser): ladrilhos de textura que seguem a
// geometria da face. Perspectiva: a textura é desenhada SEM inclinação (parede em elevação frontal,
// telhado no plano do telhado) e a inclinação vem dos vértices do quad (cisalhamento vertical nas
// paredes, trapézio/paralelogramo nos planos do telhado). 1 px de arte = 1 px do jogo, sem esticar:
// o último ladrilho de cada fileira é recortado em vez de ampliado.
import { mixColor } from "../lotWalls.js";

export const ATLAS_KEY = "houses-proto";
export const WALL_TEXTURE_H = 56; // altura de parede padronizada

export const ROOF_COLORS = {
  telhas_ceramicas: [0xb65a3c, 0xa8502f, 0xc26a45],
  telhado_metalico: [0x939aa2, 0x8a9199, 0x9ea5ac]
};
export const roofColorOf = spec => {
  const set = ROOF_COLORS[spec.roof.material] || ROOF_COLORS.telhas_ceramicas;
  return set[spec.seed % set.length];
};

const ROOF_FRAME = { telhas_ceramicas: "roof_ceramica", telhado_metalico: "roof_metalico" };
const DOOR_FRAME = { madeira: "door_madeira", moderna: "door_moderna" };
const WINDOW_FRAME = { vidro: "window_vidro", grade: "window_grade" };

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// atlas = { w, h, frames: { nome: { x, y, w, h } } }
function frameRect(atlas, name) {
  const f = atlas.frames[name];
  if (!f) throw new Error(`quadro ausente no atlas: ${name}`);
  return { name, u0: f.x / atlas.w, v0: f.y / atlas.h, u1: (f.x + f.w) / atlas.w, v1: (f.y + f.h) / atlas.h, w: f.w, h: f.h };
}

// Recorta uma fração do quadro: cu da largura (a partir da esquerda) e cv da altura
// (a partir de baixo, ou de cima quando fromTop = true).
function croppedUV(fr, cu, cv, fromTop) {
  const du = (fr.u1 - fr.u0) * cu, dv = (fr.v1 - fr.v0) * cv;
  return fromTop ? [fr.u0, fr.v0, fr.u0 + du, fr.v0 + dv] : [fr.u0, fr.v1 - dv, fr.u0 + du, fr.v1];
}

// Cobre a face (bl, br, tl, tr) com ladrilhos de tileW x tileH px, a partir da borda inferior esquerda.
function tileFace(out, face, lenU, lenV, tileW, tileH, fr, tint, layer, group, fromTop = false) {
  const P = (u, v) => lerp(lerp(face.bl, face.br, u), lerp(face.tl, face.tr, u), v);
  const nu = Math.max(1, Math.ceil(lenU / tileW - 1e-6)), nv = Math.max(1, Math.ceil(lenV / tileH - 1e-6));
  for (let j = 0; j < nv; j++) {
    const v0 = Math.min(1, (j * tileH) / lenV), v1 = Math.min(1, ((j + 1) * tileH) / lenV);
    const cv = ((v1 - v0) * lenV) / tileH;
    for (let i = 0; i < nu; i++) {
      const u0 = Math.min(1, (i * tileW) / lenU), u1 = Math.min(1, ((i + 1) * tileW) / lenU);
      const cu = ((u1 - u0) * lenU) / tileW;
      out.push({
        bl: P(u0, v0), br: P(u1, v0), tl: P(u0, v1), tr: P(u1, v1),
        uv: croppedUV(fr, cu, cv, fromTop), tint, layer, frame: fr.name, group
      });
    }
  }
}

const shadeOfSide = (faces, side) => faces.find(f => f.side === side)?.shade ?? 1;

/** @returns {{ body: object[], detail: object[] }} quads em coordenadas do mundo (px) */
export function buildHouseQuads(spec, faceSet, atlas) {
  const body = [], detail = [];
  const w = spec.footprint.widthPx, d = spec.footprint.depthPx, o = spec.roof.overhangPx;
  const H = spec.volume.wallHeightPx, rise = spec.volume.roofRisePx;
  const wallFr = frameRect(atlas, "wall_reboco");
  const roofFr = frameRect(atlas, ROOF_FRAME[spec.roof.material] || "roof_ceramica");
  const wallColor = spec.facade.wallColor, roofColor = roofColorOf(spec);
  const heightFrac = Math.min(H, WALL_TEXTURE_H);

  const trueLen = side => {
    switch (side) {
      case "front": case "back": return w;
      case "left": case "right": return d;
      case "slope-front": case "slope-back": case "end-front": case "end-back": return w + 2 * o;
      default: return d + 2 * o; // slope-left, slope-right, end-left, end-right
    }
  };

  let group = 0;
  for (const f of faceSet.faces) {
    group++;
    const p = f.pts;
    if (f.kind === "wall") {
      const face = { bl: p[0], br: p[1], tr: p[2], tl: p[3] };
      tileFace(body, face, trueLen(f.side), H, wallFr.w, heightFrac, wallFr, mixColor(wallColor, f.shade), "body", group);
    } else if (f.kind === "gable") {
      const face = { bl: p[0], br: p[1], tl: p[2], tr: p[2] };
      tileFace(body, face, trueLen(f.side), rise, wallFr.w, wallFr.h, wallFr, mixColor(wallColor, f.shade), "body", group, true);
    } else {
      const quad = p.length === 4;
      const face = quad ? { bl: p[0], br: p[1], tr: p[2], tl: p[3] } : { bl: p[0], br: p[1], tl: p[2], tr: p[2] };
      const eaveMid = lerp(face.bl, face.br, 0.5), ridgeMid = lerp(face.tl, face.tr, 0.5);
      const lenV = Math.max(1, dist(eaveMid, ridgeMid));
      tileFace(body, face, trueLen(f.side), lenV, roofFr.w, roofFr.h, roofFr, mixColor(roofColor, f.shade), "body", group);
    }
  }

  for (const op of faceSet.overlays.openings) {
    const name = op.kind === "door" ? DOOR_FRAME[op.variant] || "door_madeira" : WINDOW_FRAME[op.variant] || "window_vidro";
    const fr = frameRect(atlas, name);
    const [bl, br, tr, tl] = op.pts;
    detail.push({
      bl, br, tl, tr, uv: [fr.u0, fr.v0, fr.u1, fr.v1], layer: "detail", frame: name, group: ++group,
      tint: mixColor(0xffffff, Math.min(1, shadeOfSide(faceSet.faces, op.side)))
    });
  }
  return { body, detail };
}

/** Monta os arrays de uma única tira de triângulos (um GameObject por camada). Vértices relativos a `origin`. */
export function packQuadStrip(quads, origin) {
  const count = quads.length ? quads.length * 6 - 2 : 0;
  const vertices = new Float32Array(count * 2), uv = new Float32Array(count * 2);
  const colors = new Array(count), alphas = new Float32Array(count).fill(1);
  let n = 0;
  const put = (pt, u, v, tint) => {
    vertices[n * 2] = pt.x - origin.x; vertices[n * 2 + 1] = pt.y - origin.y;
    uv[n * 2] = u; uv[n * 2 + 1] = v; colors[n] = tint; n++;
  };
  quads.forEach((q, i) => {
    const [u0, v0, u1, v1] = q.uv;
    if (i > 0) put(q.tl, u0, v0, q.tint);        // duplicata: triângulos degenerados entre quads
    put(q.tl, u0, v0, q.tint); put(q.bl, u0, v1, q.tint);
    put(q.tr, u1, v0, q.tint); put(q.br, u1, v1, q.tint);
    if (i < quads.length - 1) put(q.br, u1, v1, q.tint);
  });
  return { vertices, uv, colors, alphas, count: n };
}
