// Núcleo da busca do modo dev: monta um índice de tudo que dá para procurar no mundo e responde
// consultas. Sem Phaser e sem DOM, para rodar em teste (scripts/test_world_search.mjs).
//
// O que entra no índice (todas as posições em pixels do mundo, y para baixo, como o jogo):
//   ruas (por nome), lotes, portões, casas e cada componente das propriedades (garagem, edícula,
//   piscina, pátio, área gourmet, corredor, caminho) e cada planta do jardim.
// A composição das propriedades vem dos mesmos módulos do jogo (houseSpec e lotComposer), então a
// busca e o desenho sempre concordam.
import { PPM, planLotWall } from "../scenes/lotWalls.js";
import { hashString } from "../scenes/houses/houseRng.js";
import { buildHouseSpec } from "../scenes/houses/houseSpec.js";
import { composeProperty } from "../scenes/houses/lotComposer.js";

// Sem acento e em minúsculas: "Edícula" casa com "edicula".
export const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const PLANT_LABELS = Object.freeze({
  tree_small: "Árvore pequena", tree_mango: "Mangueira", tree_ipe_amarelo: "Ipê amarelo",
  tree_ipe_rosa: "Ipê rosa", banana: "Bananeira", bush_pequeno: "Arbusto pequeno",
  bush_grande: "Arbusto grande", hedge_cerca_viva_32: "Cerca-viva",
  flowerbed_canteiro_48: "Canteiro de flores", pot_plant: "Vaso de planta"
});
const PLANT_KEYWORDS = { tree: "arvore", banana: "arvore", bush: "planta arbusto", flower: "planta flor", pot: "planta vaso" };

const TIER_LABEL = { popular: "popular", padrao: "padrão", alto: "alto padrão" };
const COMPONENT_LABEL = {
  house: ["Casa", "casa residencia moradia"],
  edicula: ["Edícula", "edicula edicula"],
  pool: ["Piscina", "piscina lazer"],
  patio: ["Pátio", "patio quintal"],
  gourmet: ["Área gourmet", "area gourmet churrasqueira churrasco cobertura"],
  corridor: ["Corredor lateral", "corredor lateral passagem"],
  path: ["Caminho", "caminho calcada entrada"]
};

const toPx = ring => ring.map(p => ({ x: p[0] * PPM, y: -p[1] * PPM }));
const centroid = pts => ({
  x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
  y: pts.reduce((s, p) => s + p.y, 0) / pts.length
});

export function buildSearchIndex({ mapData, roadSegs }) {
  const t0 = performance.now();
  const entries = [];
  const streets = new Map(); // nome normalizado -> { label, lines: [[{x,y}]] }
  const stats = { lots: 0, houses: 0, properties: 0, plants: 0, streets: 0 };

  // ---- ruas
  for (const road of mapData.roads || []) {
    const name = String(road.name || "").trim();
    if (!name) continue;
    const key = norm(name);
    if (!streets.has(key)) streets.set(key, { label: name, text: key + " rua avenida via", lines: [] });
    for (const line of road.lines || []) streets.get(key).lines.push(line.map(p => ({ x: p[0] * PPM, y: -p[1] * PPM })));
  }
  stats.streets = streets.size;

  // ---- lotes, portões, casas e propriedades
  for (const lot of mapData.lots || []) {
    (lot.polygons || []).forEach((polygon, index) => {
      if (polygon?.length !== 1) return;
      const lotKey = `${lot.id}:${index}`;
      const ring = toPx(polygon[0]);
      const c = centroid(ring);
      const kind = lot.lot_kind ?? "regular";
      stats.lots++;
      entries.push({
        kind: "lote", label: `Lote ${lot.id}`, detail: `${kind} · ${Math.round(lot.area_m2 || 0)} m²`,
        x: c.x, y: c.y, lotKey, zoom: 1.2, text: norm(`lote ${lotKey} ${lot.zone || ""} ${kind}`)
      });

      const plan = lot.wall_policy === "none" ? null
        : planLotWall(ring, { roadSegs, seed: hashString(lot.id), blockSeed: hashString(lot.block_id || "") });
      if (plan?.gateSegment) {
        const g = plan.gateSegment;
        entries.push({
          kind: "portao", label: `Portão · ${lot.id}`, detail: "portão do lote", lotKey, zoom: 2.2,
          x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2, text: norm(`portao entrada ${lotKey}`)
        });
      }

      const houseRes = buildHouseSpec({ lotKey, lotKind: kind, plan });
      if (!houseRes.ok) return;
      stats.houses++;
      const prop = composeProperty({ lotKey, plan, houseResult: houseRes });
      if (!prop.ok) return;
      stats.properties++;
      const p = prop.property;
      const tierText = `${TIER_LABEL[p.tier]} ${p.tier}`;
      for (const comp of p.components) {
        if (comp.kind === "garden") {
          for (const item of comp.items) {
            stats.plants++;
            const label = PLANT_LABELS[item.asset] || item.asset;
            entries.push({
              kind: "planta", label, detail: `jardim · ${lotKey}`, lotKey, componentKind: "garden",
              x: item.x, y: item.y, zoom: 3, text: norm(`${label} ${PLANT_KEYWORDS[item.group] || ""} jardim ${item.asset}`)
            });
          }
          continue;
        }
        let label, words;
        if (comp.kind === "garage") {
          label = comp.covered ? "Garagem coberta" : "Vaga descoberta";
          words = "garagem carro vaga estacionamento";
        } else {
          [label, words] = COMPONENT_LABEL[comp.kind] || [comp.kind, comp.kind];
        }
        const pos = comp.rect && comp.corners ? centroid(comp.corners)
          : comp.worldPoints ? centroid(comp.worldPoints) : centroid(comp.silhouette);
        entries.push({
          kind: comp.kind === "house" ? "casa" : "propriedade", label, detail: `${lotKey} · ${TIER_LABEL[p.tier]}`,
          lotKey, componentKind: comp.kind, x: pos.x, y: pos.y, zoom: comp.kind === "house" ? 1.8 : 2.4,
          text: norm(`${label} ${words} ${tierText} ${lotKey}`)
        });
      }
    });
  }
  stats.entries = entries.length + streets.size;
  stats.ms = performance.now() - t0;
  return { entries, streets, stats };
}

const nearestPoint = (lines, origin) => {
  let best = null, bd = Infinity;
  for (const line of lines) {
    for (const p of line) {
      const d = (p.x - origin.x) ** 2 + (p.y - origin.y) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
  }
  return best && { x: best.x, y: best.y, distance: Math.sqrt(bd) };
};

// Todas as palavras da consulta precisam aparecer (sem acento, em qualquer ordem). Mais perto de `origin` primeiro.
export function searchIndex(index, query, { origin = { x: 0, y: 0 }, limit = 50 } = {}) {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return { total: 0, results: [] };
  const hits = [];
  for (const e of index.entries) {
    if (tokens.every(t => e.text.includes(t))) {
      hits.push({ ...e, distance: Math.hypot(e.x - origin.x, e.y - origin.y) });
    }
  }
  for (const s of index.streets.values()) {
    if (!tokens.every(t => s.text.includes(t))) continue;
    const near = nearestPoint(s.lines, origin);
    if (near) hits.push({ kind: "rua", label: s.label, detail: "ponto da rua mais próximo", x: near.x, y: near.y, zoom: 0.9, distance: near.distance });
  }
  hits.sort((a, b) => a.distance - b.distance);
  return { total: hits.length, results: hits.slice(0, limit) };
}
