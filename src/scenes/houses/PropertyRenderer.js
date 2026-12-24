// Desenha as propriedades (garagem, edícula, piscina, pátio, área gourmet, corredor, caminho e jardim)
// de uma chunk, ao lado das casas.
// Piloto: ligado por ?properties=1 (só os lotes piloto) ou ?properties=all (todos os lotes com casa).
// Desligado = nenhum custo e nenhuma mudança. Reaproveita HouseRenderer (spec da casa, pintura), o
// addWorldObject/addLayeredSprite do WorldChunkManager (descarregam junto com a chunk, plantas com
// y-sort) e as camadas de LOD existentes.
//
// Pisos e plantas usam as texturas e os sprites reais do catálogo (atlas "exp-superficies" e
// "exp-vegetacao"). A água e a borda da piscina são texturas de pixel art geradas no código (uma vez);
// se algum atlas não estiver carregado, o piso cai para uma cor lisa.
//
// Objetos por chunk (criados só quando precisam):
//   pisos: 1 TileSprite por retângulo de piso (depth 29,9), LOD "properties" (0 a 2)
//   contornos/piscina: 1 Graphics (depth 30), LOD "properties"
//   houseBody/houseDetail (depth 30,5/30,6 atrás da casa, 31,5/31,6 na frente): garagem, edícula, gourmet
//   houseFar (depth 31): silhueta; só LOD 3
//   plantas: 1 sprite cada, y-sort, LOD "foliage"
import { composeProperty } from "./lotComposer.js";
import { buildPropertyShapes } from "./propertyShapes.js";
import { getAssetMeta } from "../environmentAssets.js";

// Lotes piloto, escolhidos pelo teste scripts/test_property_spec.mjs: pequeno, médio, médio com área
// gourmet e grande.
export const PILOT_LOTS = new Set([
  "lot_4b02706f4b49_b:0",
  "lot_054c74283cce_b:0",
  "lot_1be39006fb6d_b:0",
  "lot_02140d628c42_b:0"
]);

const TILE_DEPTH = 29.9;
const OUTLINE_DEPTH = 30;
const WATER_KEY = "prop-pool-water";
const COPING_KEY = "prop-pool-coping";
const FLAT_COLOR = { calcada_concreto: 0xc4bdb0, piso_intertravado: 0xb7a79a, calcada_portuguesa: 0xd6d0c2 };

export default class PropertyRenderer {
  constructor(manager, houses, mode = "1") {
    this.manager = manager;
    this.houses = houses;
    this.all = mode === "all";
    this.props = new Map();   // lotKey -> resultado de composeProperty (determinístico)
    this.shapes = new Map();  // lotKey -> formas 2D
    this.poolTextures = this.ensurePoolTextures();
    this.stats = { propertiesDrawn: 0, tiles: 0, plants: 0, chunks: 0, totalMs: 0, maxChunkMs: 0, pilotsDrawn: [] };
  }

  // Água e borda da piscina em pixel art, 32x32, que se repetem sem emenda visível.
  ensurePoolTextures() {
    const tx = this.manager.scene?.textures;
    if (!tx?.createCanvas) return false;
    const make = (key, paint) => {
      if (tx.exists(key)) return;
      const canvas = tx.createCanvas(key, 32, 32);
      paint(canvas.getContext());
      canvas.refresh();
    };
    make(WATER_KEY, ctx => {
      ctx.fillStyle = "#3b9bdc"; ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = "#2c82c4";
      for (const [x, y, w] of [[2, 6, 7], [18, 10, 9], [8, 18, 8], [22, 26, 7], [1, 28, 5]]) ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = "#63bdf0";
      for (const [x, y, w] of [[10, 3, 6], [24, 7, 5], [3, 13, 7], [16, 21, 8], [6, 24, 6], [26, 17, 4], [14, 30, 7]]) ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = "#9bdcf7";
      for (const [x, y] of [[12, 3], [26, 7], [5, 13], [19, 21], [8, 24]]) ctx.fillRect(x, y, 2, 1);
    });
    make(COPING_KEY, ctx => {
      ctx.fillStyle = "#d8d2c3"; ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = "#b9b3a4";
      ctx.fillRect(0, 0, 32, 1); ctx.fillRect(0, 16, 32, 1);
      ctx.fillRect(0, 0, 1, 16); ctx.fillRect(16, 16, 1, 16);
      ctx.fillStyle = "#e7e2d6";
      for (const [x, y] of [[5, 5], [21, 8], [9, 22], [27, 26], [12, 11], [3, 27]]) ctx.fillRect(x, y, 2, 1);
    });
    return true;
  }

  propertyFor(lotKey, plan, houseResult) {
    let p = this.props.get(lotKey);
    if (!p) {
      p = composeProperty({ lotKey, plan, houseResult, chunkSize: this.manager.chunkSize });
      this.props.set(lotKey, p);
    }
    return p;
  }

  shapesFor(lotKey, property, houseSpec) {
    let s = this.shapes.get(lotKey);
    if (!s) { s = buildPropertyShapes(property, houseSpec); this.shapes.set(lotKey, s); }
    return s;
  }

  // Piso retangular no sistema (s, t) do lote: um TileSprite girado junto com o lote.
  // Se o sistema do lote é espelhado (det < 0), começa pelo lado oposto e gira meia volta, o que
  // mantém os eixos do retângulo sem precisar de escala negativa.
  tile(chunk, frame, rect, key, frameName, depth) {
    const m = this.manager;
    const { origin, u, v } = frame;
    const flipped = u.x * v.y - u.y * v.x < 0;
    const sCorner = flipped ? rect.s1 : rect.s0;
    const x = origin.x + u.x * sCorner + v.x * rect.t0;
    const y = origin.y + u.y * sCorner + v.y * rect.t0;
    const angle = Math.atan2(u.y, u.x) + (flipped ? Math.PI : 0);
    const ts = m.scene.add.tileSprite(x, y, rect.s1 - rect.s0, rect.t1 - rect.t0, key, frameName);
    ts.setOrigin(0, 0).setRotation(angle).setDepth(depth);
    this.stats.tiles++;
    return m.addWorldObject(chunk, ts, "properties");
  }

  // Mesma regra de dona das casas: a chunk que contém o âncora do muro desenha a propriedade inteira.
  drawChunk(chunk, record) {
    const m = this.manager;
    chunk.propertyKeys = [];
    if (!record.lots.length || !m.wallRoadSegments?.length) return;
    const t0 = performance.now();
    const scene = m.scene;
    const hasSurfaces = !!scene.textures?.exists?.("exp-superficies");
    const hasPlants = !!scene.textures?.exists?.("exp-vegetacao");
    const catalog = scene.cache?.json?.get?.("exp-asset-catalog") || [];

    const lazy = {};
    const layer = (name, make) => (lazy[name] ||= make());
    const outlines = () => layer("outlines", () =>
      m.addWorldObject(chunk, scene.add.graphics().setDepth(OUTLINE_DEPTH), "properties"));
    const far = () => layer("far", () =>
      m.addWorldObject(chunk, scene.add.graphics().setDepth(31), "houseFar"));
    const solid = behind => layer(behind ? "behind" : "front", () => ({
      body: m.addWorldObject(chunk, scene.add.graphics().setDepth(behind ? 30.5 : 31.5), "houseBody"),
      detail: m.addWorldObject(chunk, scene.add.graphics().setDepth(behind ? 30.6 : 31.6), "houseDetail")
    }));

    for (const item of record.lots) {
      const sources = [];
      if (item.feature?.chunk_clipped === true) {
        for (const [polygonIndex, polygon] of item.sourcePolygons || []) sources.push({ polygonIndex, polygon });
        for (const polygonIndex of item.fullPolygonIndices || []) {
          const li = item.polygonIndices.indexOf(polygonIndex);
          if (li >= 0) sources.push({ polygonIndex, polygon: item.polygons[li] });
        }
      } else {
        item.polygons.forEach((polygon, polygonIndex) => sources.push({ polygonIndex, polygon }));
      }
      for (const { polygonIndex, polygon } of sources) {
        const lotKey = `${item.feature?.id ?? "lote"}:${polygonIndex}`;
        if (record.osmOccupiedLotKeys?.has(lotKey)) continue;
        if (!this.all && !PILOT_LOTS.has(lotKey)) continue;
        const plan = m.getLotWallPlan(item, polygonIndex, polygon);
        if (!plan) continue;
        if (Math.floor(plan.anchor.x / m.chunkSize) !== chunk.cx ||
            Math.floor(plan.anchor.y / m.chunkSize) !== chunk.cy) continue;
        const houseRes = this.houses.specFor(lotKey, item, plan);
        if (!houseRes.ok) continue;
        const houseSpec = houseRes.spec;
        // Casa removida pelo editor: a propriedade some junto.
        if (!m.modRendered(houseSpec.id || `house:${lotKey}`)) continue;
        const prop = this.propertyFor(lotKey, plan, houseRes);
        if (!prop.ok) continue;
        const shapes = this.shapesFor(lotKey, prop.property, houseSpec);

        // ---- pisos e piscina
        for (const g of shapes.ground) {
          if (g.kind === "pool") {
            const gr = outlines();
            if (this.poolTextures) {
              this.tile(chunk, houseSpec.frame, g.deck, COPING_KEY, undefined, TILE_DEPTH);
              this.tile(chunk, houseSpec.frame, g.water, WATER_KEY, undefined, TILE_DEPTH + 0.01);
            } else {
              gr.fillStyle(0xd9d3c5, 1); gr.fillPoints(g.deck.poly, true);
              gr.fillStyle(0x3f9bd4, 1); gr.fillPoints(g.water.poly, true);
            }
            gr.lineStyle(1, 0x2a6f9e, 1); gr.strokePoints(g.water.poly, true, true);
            gr.lineStyle(1, 0x8a8576, 0.8); gr.strokePoints(g.deck.poly, true, true);
            continue;
          }
          for (const rect of g.rects) {
            const gr = outlines();
            if (hasSurfaces) {
              this.tile(chunk, houseSpec.frame, rect, "exp-superficies", g.surface, TILE_DEPTH);
            } else {
              gr.fillStyle(FLAT_COLOR[g.surface] ?? 0xbdb5a6, 1); gr.fillPoints(rect.poly, true);
            }
            gr.lineStyle(1, 0x7d776a, 0.55); gr.strokePoints(rect.poly, true, true);
          }
        }

        // ---- garagem coberta, edícula e cobertura gourmet
        for (const s of shapes.solids) {
          const l = solid(s.behind);
          for (const post of s.posts) { l.body.fillStyle(0x5a4636, 1); l.body.fillPoints(post, true); }
          this.houses.paint(l.body, l.detail, far(), s.mini, s.set);
        }

        // ---- jardim (sprites do catálogo, y-sort com o jogador)
        if (hasPlants) {
          for (const [i, plant] of shapes.decor.entries()) {
            m.addLayeredSprite(chunk, plant.x, plant.y, "exp-vegetacao", plant.asset,
              getAssetMeta(catalog, plant.asset), { flipX: (i + Math.round(plant.s)) % 2 === 0, lodLayer: "foliage", scale: plant.scale });
            this.stats.plants++;
          }
        }

        chunk.propertyKeys.push(lotKey);
        this.stats.propertiesDrawn++;
        if (PILOT_LOTS.has(lotKey) && !this.stats.pilotsDrawn.includes(lotKey)) this.stats.pilotsDrawn.push(lotKey);
      }
    }
    const ms = performance.now() - t0;
    this.stats.chunks++;
    this.stats.totalMs += ms;
    this.stats.maxChunkMs = Math.max(this.stats.maxChunkMs, ms);
  }
}
