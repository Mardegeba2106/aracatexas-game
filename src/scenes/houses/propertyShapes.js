// Formas 2D (sem Phaser) dos componentes de uma propriedade, prontas para desenhar.
//  - solids: garagem coberta, edícula e cobertura gourmet, descritas como "mini casas" (mesmo formato
//    de HouseSpec) para reaproveitar buildHouseFaces e HouseRenderer.paint, que já estão testados;
//  - ground: pisos planos (caminho, pátio, corredor, vaga descoberta) e a piscina, como retângulos no
//    sistema de coordenadas do lote (s, t), que o desenhista transforma em pisos texturizados;
//  - decor: a lista de plantas do jardim.
// O resultado é calculado uma vez por propriedade e reutilizado (nada é recalculado a cada frame).
import { buildHouseFaces } from "./houseFaces.js";
import { COMPONENT_KINDS, GARAGE } from "./propertySpec.js";

const OVERHANG = 4;
const POST_HALF_WIDTH = 1;
const r = v => Math.round(v);

export const centroidY = pts => pts.reduce((s, p) => s + p.y, 0) / pts.length;

function frameOf(houseSpec) {
  const { origin, u, v } = houseSpec.frame;
  return (s, t) => ({ x: r(origin.x + u.x * s + v.x * t), y: r(origin.y + u.y * s + v.y * t) });
}
const rectPoly = (pt, s0, s1, t0, t1) => [pt(s0, t0), pt(s1, t0), pt(s1, t1), pt(s0, t1)];
const rectInfo = (pt, s0, s1, t0, t1) => ({ s0, s1, t0, t1, poly: rectPoly(pt, s0, s1, t0, t1) });

function miniSpec(houseSpec, comp) {
  const { s0, s1, t0, t1 } = comp.rect;
  const w = s1 - s0, d = t1 - t0;
  const isGarage = comp.kind === "garage";
  const isGourmet = comp.kind === "gourmet";
  const wall = isGarage ? Math.min(houseSpec.volume.wallHeightPx, GARAGE.covered.wallHeightPx)
    : isGourmet ? COMPONENT_KINDS.gourmet.wallHeightPx : COMPONENT_KINDS.edicula.wallHeightPx;
  const total = comp.heightPx; // parede + subida do telhado, já usada para a silhueta
  const cs = (s0 + s1) / 2;
  const front = isGarage
    ? [{ kind: "door", variant: "madeira", s: cs, w: Math.max(24, w - 14), h: Math.min(30, wall - 6), z: 0 }]
    : isGourmet ? []
    : [{ kind: "door", variant: "madeira", s: s0 + w * 0.3, w: 12, h: 28, z: 0 },
       { kind: "window", variant: "vidro", s: s0 + w * 0.7, w: 14, h: 12, z: 14 }];
  return {
    ...houseSpec,
    footprint: { s0, s1, t0, t1 },
    volume: { ...houseSpec.volume, wallHeightPx: wall, totalHeightPx: total },
    roof: { ...houseSpec.roof, type: isGarage ? "gable" : "hip", ridgeAxis: w >= d ? "u" : "v", overhangPx: OVERHANG },
    facade: { ...houseSpec.facade, openings: { front, back: [] } },
    silhouette: comp.silhouette
  };
}

export function buildPropertyShapes(property, houseSpec) {
  const pt = frameOf(houseSpec);
  const house = property.components[0];
  const houseY = centroidY(house.corners);
  const solids = [], ground = [];
  let decor = [];

  const solidOf = (comp, open = false) => {
    const mini = miniSpec(houseSpec, comp);
    let set = buildHouseFaces(mini);
    let posts = [];
    if (open) {
      // Cobertura aberta: só telhado, apoiado em quatro postes.
      const h = mini.volume.wallHeightPx;
      set = {
        ...set,
        faces: set.faces.filter(f => f.kind !== "wall"),
        overlays: { bands: [], openings: [], roofLines: set.overlays.roofLines, ridge: set.overlays.ridge }
      };
      posts = comp.corners.map(c => [
        { x: c.x - POST_HALF_WIDTH, y: c.y - h }, { x: c.x + POST_HALF_WIDTH, y: c.y - h },
        { x: c.x + POST_HALF_WIDTH, y: c.y }, { x: c.x - POST_HALF_WIDTH, y: c.y }
      ]);
    }
    return {
      id: comp.id, kind: comp.kind, mini, set, posts,
      // Atrás da casa (mais ao norte na tela) ou na frente dela: define a camada de profundidade.
      behind: centroidY(comp.corners) < houseY
    };
  };

  for (const comp of property.components) {
    if (comp.kind === "house") continue;
    if (comp.kind === "garage") {
      if (comp.covered) solids.push(solidOf(comp));
      else {
        const { s0, s1, t0, t1 } = comp.rect;
        ground.push({ id: comp.id, kind: "slab", surface: comp.surface, rects: [rectInfo(pt, s0, s1, t0, t1)] });
      }
    } else if (comp.kind === "edicula") {
      solids.push(solidOf(comp));
    } else if (comp.kind === "gourmet") {
      solids.push(solidOf(comp, true));
    } else if (comp.kind === "pool") {
      const { s0, s1, t0, t1 } = comp.rect, k = 5;
      ground.push({
        id: comp.id, kind: "pool",
        deck: rectInfo(pt, s0 - k, s1 + k, t0 - k, t1 + k),
        water: rectInfo(pt, s0, s1, t0, t1),
        glints: [[pt(s0 + 8, t0 + 7), pt(s0 + 22, t0 + 7)], [pt(s0 + 14, t0 + 13), pt(s0 + 26, t0 + 13)]]
      });
    } else if (comp.kind === "patio" || comp.kind === "corridor") {
      const { s0, s1, t0, t1 } = comp.rect;
      ground.push({ id: comp.id, kind: comp.kind, surface: comp.surface, rects: [rectInfo(pt, s0, s1, t0, t1)] });
    } else if (comp.kind === "path") {
      const hw = comp.widthPx / 2, rects = [];
      for (let i = 0; i < comp.points.length - 1; i++) {
        const a = comp.points[i], b = comp.points[i + 1];
        const horizontal = a.t === b.t;
        rects.push(rectInfo(
          pt, Math.min(a.s, b.s) - hw, Math.max(a.s, b.s) + hw,
          Math.min(a.t, b.t) - (horizontal ? hw : 0), Math.max(a.t, b.t) + (horizontal ? hw : 0)
        ));
      }
      ground.push({ id: comp.id, kind: "path", surface: comp.surface, rects });
    } else if (comp.kind === "garden") {
      decor = comp.items;
    }
  }
  return { solids, ground, decor };
}
