// Planejamento (puro, sem Phaser) de árvores e postes nas calçadas das vias.
//
// Regras garantidas (verificadas por scripts/test_street_props.mjs com os dados reais):
//  1. nenhum prop fica sobre o asfalto nem sobre o meio-fio de QUALQUER via (inclusive as
//     que cruzam a via de origem);
//  2. nenhum prop invade a faixa de calçada de outra via (esquinas ficam livres);
//  3. se o ponto ideal é inválido, tenta deslocar ao longo da via antes de desistir;
//  4. determinístico: o mesmo trecho gera sempre os mesmos IDs e posições.
import { treeSpriteForSeed, samplePolyline } from "./environmentAssets.js";
import { segDist } from "./lotWalls.js";

export const PROP_RULES = Object.freeze({
  curb: 3,            // px de meio-fio além do asfalto
  postRadius: 4,      // colisão do poste
  treeRadius: 7,      // colisão do tronco
  postFraction: 0.32, // posição do poste na faixa da calçada (0 = meio-fio, 1 = lote)
  treeFraction: 0.55,
  shifts: [0, 40, -40, 80, -80, 120, -120],
  minSeparation: 20
});

const stripAccents = text => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function isMajorRoad(feature) {
  const highway = String(feature?.highway || "").toLowerCase();
  return /^(primary|secondary|tertiary)/.test(highway) ||
    stripAccents(feature?.name).includes("avenida brasilia");
}

// Um ponto é válido se está fora do asfalto/meio-fio de todas as vias e fora da calçada das outras.
export function isClearOfRoads(x, y, radius, ownRoadId, nearSegs, rules = PROP_RULES) {
  for (const s of nearSegs) {
    if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
    const d = segDist(x, y, s.ax, s.ay, s.bx, s.by);
    if (d < s.half + rules.curb + radius + 1) return false;                   // asfalto/meio-fio
    if (s.roadId !== ownRoadId && d < s.clear + 6) return false;              // calçada de outra via
  }
  return true;
}

export function planStreetProps({ roads, rect, chunkKey, nearSegs, hash, getSidewalkMeters, ppm = 16, rules = PROP_RULES }) {
  const out = [];
  const placed = [];
  const insideChunk = p => p.x >= rect.minX && p.x < rect.maxX && p.y >= rect.minY && p.y < rect.maxY;
  const farFromPlaced = (x, y) => placed.every(q => Math.hypot(q.x - x, q.y - y) >= rules.minSeparation);

  for (const road of roads) {
    const sidewalkMeters = getSidewalkMeters(road);
    if (sidewalkMeters <= 0) continue;
    const feature = road.feature || {};
    const major = isMajorRoad(feature);
    const spacing = major ? 560 : 760;
    const roadWidth = (feature.width_m || 7) * ppm;
    const sidewalkWidth = sidewalkMeters * ppm;
    // O trecho da via é recortado por chunk; sem a chave do chunk o mesmo ID se repetiria
    // em vários chunks (e o World Editor esconderia todos de uma vez).
    const roadKey = `${feature.id ?? feature.name ?? feature.highway ?? "via"}@${chunkKey}`;
    const ownRoadId = feature.id ?? null;
    const base = roadWidth / 2 + rules.curb;
    const usable = Math.max(4, sidewalkWidth - 2);

    for (let lineIndex = 0; lineIndex < road.lines.length; lineIndex++) {
      const line = road.lines[lineIndex];
      let total = 0;
      for (let i = 0; i < line.length - 1; i++) {
        total += Math.hypot(line[i + 1].x - line[i].x, line[i + 1].y - line[i].y);
      }
      if (total < 300) continue;

      let distance = Math.min(spacing / 2, total * 0.35);
      let index = 0;
      while (distance < total - 120) {
        const first = samplePolyline(line, distance);
        if (!first) break;
        const seed = hash(`${roadKey}:${lineIndex}:${index}`);
        const side = seed % 2 ? 1 : -1;

        const tryKind = (kind, fraction, radius, sideSign) => {
          for (const shift of rules.shifts) {
            const s = samplePolyline(line, distance + shift);
            if (!s) continue;
            const normal = { x: -s.tangent.y, y: s.tangent.x };
            const off = base + usable * fraction;
            const x = s.point.x + normal.x * off * sideSign;
            const y = s.point.y + normal.y * off * sideSign;
            if (!insideChunk({ x, y })) continue;
            if (!isClearOfRoads(x, y, radius, ownRoadId, nearSegs, rules)) continue;
            if (!farFromPlaced(x, y)) continue;
            placed.push({ x, y });
            return { x, y, toward: { x: -normal.x * sideSign, y: -normal.y * sideSign } };
          }
          return null;
        };

        const post = tryKind("post", rules.postFraction, rules.postRadius, side);
        if (post) {
          out.push({
            id: `prop:${roadKey}:${lineIndex}:${index}:post`, kind: "post",
            spriteId: major ? "post_light" : "post_power", atlas: "exp-urbano",
            x: post.x, y: post.y, seed, major,
            flipX: major && post.toward.x < 0
          });
        }
        if (index % 2 === 0) {
          const tree = tryKind("tree", rules.treeFraction, rules.treeRadius, -side);
          if (tree) {
            out.push({
              id: `tree:street:${roadKey}:${lineIndex}:${index}`, kind: "tree",
              spriteId: treeSpriteForSeed(seed, major), atlas: "exp-vegetacao",
              x: tree.x, y: tree.y, seed, major, flipX: false
            });
          }
        }
        index++;
        distance += spacing + (seed % 121) - 60;
      }
    }
  }
  return out;
}
