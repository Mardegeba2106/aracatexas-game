// Pinta as casas de uma chunk. Sem sistema de render próprio: usa o addWorldObject do
// WorldChunkManager (descarrega junto com a chunk) e as camadas do WorldLODManager.
//
// Objetos por chunk (independente do número de casas):
//   houseBody   (1 Graphics): paredes + telhado + contorno, níveis de LOD 0, 1 e 2
//   houseDetail (1 Graphics): aberturas, fileiras do telhado, rodapé; só LOD 0
//   houseFar    (1 Graphics): silhueta simples; só LOD 3
import { buildHouseSpec } from "./houseSpec.js";
import { applyBuilderResidentialSpec } from "./builderResidentialSpec.js";
import { buildHouseFaces } from "./houseFaces.js";
import { mixColor } from "../lotWalls.js";
import { buildHouseQuads, packQuadStrip, roofColorOf, ATLAS_KEY } from "./houseQuads.js";
import { chooseHouseSprite } from "../environmentAssets.js";
import { chooseMapMatchedCompactaSprite } from "./compactaAngleSprites.js";
import { chooseMapMatchedCompactaProfileSprite } from "./compactaProfileSprites.js";
import { chooseArchitectureFamilySprite } from "./architectureFamilySprites.js";
import { makeHouseFootprintCollision } from "./houseCollision.js";
import { chooseDemandArchitectureSprite } from "./demandArchitectureSprites.js";
const OUTLINE = 0x2b1c15;
const BUILDER_PILOT_HOUSE_IDS = new Set([
  "house:lot_a1ee8a3904e1_b:0",       // geminada_lote_estreito
  "house:lot_c813b4e6b9dc_a:0",      // popular_varanda
  "house:lot_f311d1efeeb3_a:0",   // terrea_contemporanea (sprite angle available)
  "house:lot_f0a1df7a19b3_a:0"       // sobrado_contemporaneo
]);

function scaled(pts, k) {
  const c = pts.reduce((s, p) => ({ x: s.x + p.x / pts.length, y: s.y + p.y / pts.length }), { x: 0, y: 0 });
  return pts.map(p => ({ x: Math.round(c.x + (p.x - c.x) * k), y: Math.round(c.y + (p.y - c.y) * k) }));
}

export default class HouseRenderer {
  constructor(manager) {
    this.manager = manager;
    this.specs = new Map();   // lotKey -> resultado de buildHouseSpec (determinístico, barato de guardar)
    this.faces = new Map();   // lotKey -> faces 2D
    this.v3LotKeys = null;    // V3 lot keys stay pinned to the exact HouseSpec used to bake their sprites.
    this.builderProperties = new Map();
    for (const entry of manager.mapData?.builderResidential?.properties || []) {
      const residential = entry?.residential;
      const houseId = residential?.house?.id;
      if (houseId && BUILDER_PILOT_HOUSE_IDS.has(String(houseId))) {
        this.builderProperties.set(String(houseId), residential);
      }
    }
    this.builderPilotEnabled = this.builderProperties.size > 0;
    this.builderPilotWarnings = new Set();
    this.stats = { specsBuilt: 0, specHits: 0, housesDrawn: 0, architectureSprites: 0, demandArchitectureSprites: 0, compactaProfileSprites: 0, compactaV3Sprites: 0, osmLotsSkipped: 0, lastChunkMs: 0, totalMs: 0, chunks: 0, maxChunkMs: 0, over6ms: 0, slow: [], planMs: 0, specMs: 0, facesMs: 0, paintMs: 0, builderPilotPrepared: 0, builderPilotRendered: 0, builderPilotSpriteHits: 0, builderPilotFallbacks: 0, builderPilotRejected: 0 };
    this.tex = null; // atlas de texturas (modo ?housetex=1); null = desenho procedural
    this.initTexture();
  }

  // Protótipo de texturas: carrega o atlas e reconstrói as chunks já carregadas.
  initTexture() {
    if (typeof window === "undefined" || new URLSearchParams(window.location.search).get("housetex") !== "1") return;
    const scene = this.manager.scene, base = import.meta.env.BASE_URL;
    scene.load.atlas(ATLAS_KEY, `${base}assets/houses/proto/houses_proto.png`, `${base}assets/houses/proto/houses_proto.json`);
    scene.load.once("complete", () => {
      const texture = scene.textures.get(ATLAS_KEY);
      const src = texture.getSourceImage();
      const frames = {};
      for (const name of texture.getFrameNames()) {
        const f = texture.get(name);
        frames[name] = { x: f.cutX, y: f.cutY, w: f.cutWidth, h: f.cutHeight };
      }
      this.tex = { atlas: { w: src.width, h: src.height, frames } };
      this.manager.rebuildChunks(null);
    });
    scene.load.start();
  }

  // Uma tira de triângulos (Rope com vértices próprios) por camada e por chunk.
  makeStrip(chunk, quads, depth, layer) {
    const m = this.manager, size = m.chunkSize, pad = 256;
    const origin = { x: chunk.cx * size - pad, y: chunk.cy * size - pad };
    const pack = packQuadStrip(quads, origin);
    const rope = m.scene.add.rope(origin.x, origin.y, ATLAS_KEY, "wall_reboco", 2, true);
    rope.vertices = pack.vertices; rope.uv = pack.uv; rope.colors = pack.colors; rope.alphas = pack.alphas;
    rope.updateVertices = () => {}; rope.updateUVs = () => {}; rope.dirty = false;
    rope.setSize(size + 2 * pad, size + 2 * pad);
    rope.setDepth(depth);
    chunk.houseVertices = (chunk.houseVertices || 0) + pack.count;
    return m.addWorldObject(chunk, rope, layer);
  }

  specFor(lotKey, item, plan) {
    let res = this.specs.get(lotKey);
    if (res) { this.stats.specHits++; return res; }

    if (!this.v3LotKeys) {
      const catalog = this.manager.scene.cache?.json?.get("compacta-match-v3-catalog");
      this.v3LotKeys = new Set(
        Object.values(catalog?.variants || {}).flatMap(variant => variant.lot_keys || [])
      );
    }

    const houseId = "house:" + lotKey;
    const builderResidential = this.builderPilotEnabled
      ? this.builderProperties.get(houseId)
      : null;
    const builderPilot = !!builderResidential?.house;
    const pinnedModelId = this.v3LotKeys.has(lotKey) ? "popular_compacta" : null;
    const preferredModelId = builderPilot
      ? builderResidential.house.model_id
      : pinnedModelId;

    res = buildHouseSpec({
      lotKey, lotKind: item.feature?.lot_kind ?? "regular", plan,
      modelId: preferredModelId, chunkSize: this.manager.chunkSize
    });

    // A Python model can fit the Python footprint but fail the JS placement preflight.
    // Use a valid base spec only for styling; the validated Python footprint controls placement.
    if (!res.ok && builderPilot) {
      res = buildHouseSpec({
        lotKey, lotKind: item.feature?.lot_kind ?? "regular", plan,
        chunkSize: this.manager.chunkSize
      });
    }

    if (res.ok && builderPilot) {
      const adapted = applyBuilderResidentialSpec(res.spec, builderResidential, 16);
      if (adapted.ok) {
        res = { ...res, spec: adapted.spec };
        this.stats.builderPilotPrepared++;
      } else {
        this.stats.builderPilotRejected++;
        if (!this.builderPilotWarnings.has(houseId)) {
          this.builderPilotWarnings.add(houseId);
          console.warn("[Araçatexas] Geometria Python não corresponde ao plano do lote; usando HouseSpec original.", {
            houseId, reason: adapted.reason, maxCornerError: adapted.maxCornerError
          });
        }
      }
    }

    this.specs.set(lotKey, res);
    this.stats.specsBuilt++;
    return res;
  }

  facesFor(lotKey, spec) {
    let f = this.faces.get(lotKey);
    if (!f) { f = buildHouseFaces(spec); this.faces.set(lotKey, f); }
    return f;
  }

  // Mesma regra de fontes/âncora de drawLotWalls: a chunk que contém o âncora do muro desenha
  // a casa inteira, então nada é duplicado nem cortado no limite entre chunks.
  drawChunk(chunk, record) {
    const m = this.manager;
    chunk.houseCount = 0;
    chunk.houseKeys = [];
    if (!record.lots.length || !m.wallRoadSegments?.length) return;
    const t0 = performance.now();
    const br = { plan: 0, spec: 0, faces: 0, paint: 0 };
    let body = null, detail = null, far = null;
    const tex = this.tex, bodyQ = [], detailQ = [];
    chunk.houseVertices = 0;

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
        const tp = performance.now();
        const plan = m.getLotWallPlan(item, polygonIndex, polygon);
        br.plan += performance.now() - tp;
        if (!plan) continue;
        if (Math.floor(plan.anchor.x / m.chunkSize) !== chunk.cx ||
            Math.floor(plan.anchor.y / m.chunkSize) !== chunk.cy) continue;
        const lotKey = `${item.feature?.id ?? "lote"}:${polygonIndex}`;
        if (record.osmOccupiedLotKeys?.has(lotKey)) {
          this.stats.osmLotsSkipped++;
          continue;
        }
        const ts = performance.now();
        const res = this.specFor(lotKey, item, plan);
        br.spec += performance.now() - ts;
        if (!res.ok) continue;
        const tf = performance.now();
        const spec = res.spec, set = this.facesFor(lotKey, spec);
        br.faces += performance.now() - tf;

        // A identidade da casa deriva do lote, nunca do chunk ou da ordem de desenho.
        // O editor guarda a remoção na camada worldMods e esta verificação é O(1).
        chunk.houseKeys.push(lotKey);
        const houseId = spec.id || `house:${lotKey}`;
        // A colisão usa a pegada no chão: telhado e paredes elevadas não ampliam o bloqueio.
        // Ocultar mantém a colisão; remover/desativar a colisão no Editor respeita worldMods.
        if (m.modCollides(houseId, true)) {
          const collision = makeHouseFootprintCollision(houseId, spec.footprint?.corners);
          if (collision) record.collisions.push(collision);
        }
        if (!m.modRendered(houseId)) {
          record.editorHidden.push({ id: houseId, kind: "house", ring: set.silhouette, modelId: spec.modelId });
          continue;
        }

        const catalog = m.scene.cache?.json?.get("exp-asset-catalog") || [];
        const compactaCatalog = m.scene.cache?.json?.get("compacta-match-v3-catalog") || null;
        const compactaProfileCatalog = m.scene.cache?.json?.get("compacta-profile-v1-catalog") || null;
        const commercialLot = item.feature?.zone === "mixed" && spec.seed % 6 === 0;

        // Prioriza a família 3D correspondente ao HouseSpec exato do lote.
        // Se qualquer medida, abertura ou material não coincidir, mantém o renderer existente.
        const architectureCatalog = m.scene.cache?.json?.get("architecture-family-v1-catalog") || null;
        // Aproveita primeiro os sprites sob demanda do Blender quando já existe
        // um ângulo compatível para a família escolhida pelo HouseSpec. A biblioteca
        // estática de 0,5 grau continua como fallback para não deformar ângulos ausentes.
        const demandCandidate = !commercialLot
          ? chooseDemandArchitectureSprite(
              spec,
              m.mapData?.osmResidentialSprites,
              atlasKey => m.scene.textures.exists(atlasKey)
            )
          : null;
        const demandSprite = demandCandidate &&
          m.scene.textures.exists(demandCandidate.atlasKey)
            ? demandCandidate
            : null;
        const architectureCandidate = !demandSprite && !commercialLot
          ? chooseArchitectureFamilySprite(spec, architectureCatalog)
          : null;
        const architectureSprite = architectureCandidate &&
          m.scene.textures.exists(architectureCandidate.atlasKey)
            ? architectureCandidate
            : null;
        const compactaProfileCandidate = !demandSprite && !architectureSprite && !commercialLot
          ? chooseMapMatchedCompactaProfileSprite(spec, lotKey, compactaProfileCatalog)
          : null;
        const compactaProfileSprite = compactaProfileCandidate &&
          m.scene.textures.exists(compactaProfileCandidate.atlasKey)
            ? compactaProfileCandidate
            : null;
        const compactaCandidate = !demandSprite && !architectureSprite && !compactaProfileSprite && !commercialLot
          ? chooseMapMatchedCompactaSprite(spec, compactaCatalog)
          : null;
        const compactaSprite = compactaCandidate &&
          m.scene.textures.exists(compactaCandidate.atlasKey)
            ? compactaCandidate
            : null;
        const legacySprite = !demandSprite && !architectureSprite && !compactaProfileSprite && !compactaSprite && catalog.length &&
          m.scene.textures.exists("exp-construcoes")
            ? chooseHouseSprite(spec, catalog, { commercial: commercialLot })
            : null;
        const spriteAsset = demandSprite || architectureSprite || compactaProfileSprite || compactaSprite || legacySprite;
        if (spec.builderResidential) {
          if (architectureSprite && architectureSprite.modelId === spec.builderResidential.modelId) {
            this.stats.builderPilotSpriteHits++;
          } else {
            this.stats.builderPilotFallbacks++;
          }
        }

        if (!far) {
          far = m.addWorldObject(chunk, m.scene.add.graphics().setDepth(31), "houseFar");
          if (!tex) {
            body = m.addWorldObject(chunk, m.scene.add.graphics().setDepth(31), "houseBody");
            detail = m.addWorldObject(chunk, m.scene.add.graphics().setDepth(32), "houseDetail");
          }
        }
        const tg = performance.now();
        if (spriteAsset) {
          const frontS = (spec.footprint.s0 + spec.footprint.s1) / 2;
          const frontT = spec.footprint.t0;
          const anchor = {
            x: spec.frame.origin.x + spec.frame.u.x * frontS + spec.frame.v.x * frontT,
            y: spec.frame.origin.y + spec.frame.u.y * frontS + spec.frame.v.y * frontT
          };
          const textureKey = spriteAsset.atlasKey || "exp-construcoes";
          const frameName = spriteAsset.frameName || spriteAsset.id;
          const scaleX = spriteAsset.phaserScale ?? spriteAsset.scaleX;
          const scaleY = spriteAsset.phaserScale ?? spriteAsset.scaleY;
          // Camada fixa das casas (31): muros (33-35) e componentes da propriedade
          // (edicula/garagem 30,5 atras ou 31,5 na frente) ja se ordenam em torno dela.
          // O y-sort (40-80) colocava o sprite acima de TUDO isso.
          const spriteDepth = 31;
          const sprite = m.scene.add.image(
            anchor.x, anchor.y, textureKey, frameName
          ).setOrigin(...spriteAsset.origin)
            .setScale(scaleX, scaleY)
            .setFlipX(spriteAsset.flipX)
            .setRotation(spriteAsset.rotation || 0)
            .setDepth(spriteDepth);
          // Mesmo cache estático dos edifícios OSM: mantém as casas por lote
          // em atlases de chunk, em vez de milhares de GameObjects individuais.
          sprite.__staticRenderCacheGroup = "residential-buildings";
          m.addWorldObject(chunk, sprite, "houseBody");
          if (demandSprite) this.stats.demandArchitectureSprites++;
          else if (architectureSprite) this.stats.architectureSprites++;
          else if (compactaProfileSprite) this.stats.compactaProfileSprites++;
          else if (compactaSprite) this.stats.compactaV3Sprites++;
          far.fillStyle(mixColor(roofColorOf(spec), 0.95), 1);
          far.fillPoints(set.silhouette, true);
        } else if (tex) {
          const q = buildHouseQuads(spec, set, tex.atlas);
          for (const x of q.body) bodyQ.push(x);
          for (const x of q.detail) detailQ.push(x);
          far.fillStyle(mixColor(roofColorOf(spec), 0.95), 1);
          far.fillPoints(set.silhouette, true);
        } else {
          this.paint(body, detail, far, spec, set);
        }
        br.paint += performance.now() - tg;
        if (spec.builderResidential) this.stats.builderPilotRendered++;
        chunk.houseCount++;
      }
    }
    if (tex && bodyQ.length) {
      this.makeStrip(chunk, bodyQ, 31, "houseBody");
      if (detailQ.length) this.makeStrip(chunk, detailQ, 32, "houseDetail");
    }
    this.stats.housesDrawn += chunk.houseCount;
    const ms = performance.now() - t0;
    this.stats.lastChunkMs = ms;
    this.stats.totalMs += ms;
    this.stats.chunks++;
    this.stats.maxChunkMs = Math.max(this.stats.maxChunkMs, ms);
    this.stats.planMs += br.plan; this.stats.specMs += br.spec; this.stats.facesMs += br.faces; this.stats.paintMs += br.paint;
    if (ms > 6) {
      this.stats.over6ms++;
      if (this.stats.slow.length < 20) {
        this.stats.slow.push({ key: chunk.key, ms: +ms.toFixed(1), n: this.stats.chunks, houses: chunk.houseCount,
          plan: +br.plan.toFixed(1), spec: +br.spec.toFixed(1), faces: +br.faces.toFixed(1), paint: +br.paint.toFixed(1) });
      }
    }
  }

  paint(body, detail, far, spec, set) {
    const roof = roofColorOf(spec);
    const wall = spec.facade.wallColor;

    for (const f of set.faces) {
      const base = f.kind === "roof" ? roof : wall;
      body.fillStyle(mixColor(base, f.shade), 1);
      body.fillPoints(f.pts, true);
      // Contorno logo após o preenchimento da própria face: a ordem de pintura esconde as arestas
      // cobertas pelo telhado (no corpo, valem os níveis 0 a 2).
      body.lineStyle(1, OUTLINE, 0.6);
      body.strokePoints(f.pts, true, true);
    }

    far.fillStyle(mixColor(roof, 0.95), 1);
    far.fillPoints(set.silhouette, true);

    const o = set.overlays;
    detail.fillStyle(mixColor(wall, 0.68), 1);
    for (const b of o.bands) detail.fillPoints(b, true);

    for (const l of o.roofLines) {
      detail.lineStyle(1, mixColor(roof, l.tone * l.shade), 0.9);
      detail.lineBetween(Math.round(l.a.x), Math.round(l.a.y), Math.round(l.b.x), Math.round(l.b.y));
    }
    if (o.ridge) {
      detail.lineStyle(2, mixColor(roof, 0.6), 1);
      detail.lineBetween(o.ridge[0].x, o.ridge[0].y, o.ridge[1].x, o.ridge[1].y);
    }

    for (const op of o.openings) {
      if (op.kind === "door") {
        detail.fillStyle(0x3a2a1e, 1); detail.fillPoints(op.pts, true);
        detail.fillStyle(0x80502a, 1); detail.fillPoints(scaled(op.pts, 0.8), true);
      } else {
        detail.fillStyle(0xe8e4d8, 1); detail.fillPoints(op.pts, true);
        detail.fillStyle(0x6fa8cc, 1);
        const glass = scaled(op.pts, 0.72);
        detail.fillPoints(glass, true);
        if (op.variant === "grade") {
          detail.lineStyle(1, 0x2b2f38, 1);
          for (const k of [1 / 3, 2 / 3]) {
            const a = { x: glass[0].x + (glass[1].x - glass[0].x) * k, y: glass[0].y + (glass[1].y - glass[0].y) * k };
            const b = { x: glass[3].x + (glass[2].x - glass[3].x) * k, y: glass[3].y + (glass[2].y - glass[3].y) * k };
            detail.lineBetween(Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y));
          }
        }
      }
    }

  }
}
