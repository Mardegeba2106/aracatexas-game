import { polygonCentroid } from "../../utils/geometry.js";
import { ids as modIds } from "../worldMods.js";

const PPM = 16;
const MODEL_DIMS = Object.freeze({
  popular_varanda: [7.2, 8.8, 1],
  tradicional_varanda: [8.4, 10.0, 1],
  geminada_lote_estreito: [5.6, 9.5, 1],
  sobrado_popular: [7.8, 9.2, 2],
  terrea_intermediaria: [8.6, 10.0, 1],
  sobrado_contemporaneo: [9.0, 10.8, 2],
  terrea_contemporanea: [9.2, 10.4, 1],
  casa_ampla_varanda: [11.0, 12.0, 1]
});

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const normalize = value => ((value % 360) + 360) % 360;
const signedAngle = value => ((value + 540) % 360) - 180;

function nearestPoint(point, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq > 1e-9
    ? clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq, 0, 1)
    : 0;
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function nearestRoadVector(center, record) {
  let best = null;
  for (const road of record.roads || []) {
    for (const line of road.lines || []) {
      for (let i = 0; i < line.length - 1; i++) {
        const q = nearestPoint(center, line[i], line[i + 1]);
        const dx = q.x - center.x, dy = q.y - center.y;
        const distanceSq = dx * dx + dy * dy;
        if (!best || distanceSq < best.distanceSq) {
          best = { dx, dy, distanceSq };
        }
      }
    }
  }
  if (!best || best.distanceSq < 1) return null;
  const length = Math.sqrt(best.distanceSq);
  return { x: best.dx / length, y: best.dy / length };
}

function polygonAreaM2(ring) {
  let twiceArea = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    twiceArea += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twiceArea) / (2 * PPM * PPM);
}

// Reconstroi a geometria original quando o mapa divide um poligono entre chunks.
// O indice retornado e o indice da feicao original, nao o indice local do fragmento.
function featurePolygonSources(item) {
  const sources = new Map();
  if (item.feature?.chunk_clipped === true) {
    for (const [index, polygon] of item.sourcePolygons || []) {
      sources.set(Number(index), polygon);
    }
    for (const originalIndex of item.fullPolygonIndices || []) {
      const localIndex = item.polygonIndices?.indexOf(originalIndex) ?? -1;
      if (localIndex >= 0 && !sources.has(Number(originalIndex))) {
        sources.set(Number(originalIndex), item.polygons[localIndex]);
      }
    }
    // Compatibilidade com fixtures/mapas antigos sem source_polygons.
    if (!sources.size) {
      (item.polygons || []).forEach((polygon, localIndex) => {
        sources.set(item.polygonIndices?.[localIndex] ?? localIndex, polygon);
      });
    }
  } else {
    (item.polygons || []).forEach((polygon, localIndex) => {
      sources.set(item.polygonIndices?.[localIndex] ?? localIndex, polygon);
    });
  }
  return [...sources].map(([polygonIndex, polygon]) => ({ polygonIndex, polygon }));
}

function pointInRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    const crosses = (a.y > point.y) !== (b.y > point.y);
    if (crosses) {
      const x = ((b.x - a.x) * (point.y - a.y)) / ((b.y - a.y) || 1e-12) + a.x;
      if (point.x < x) inside = !inside;
    }
  }
  return inside;
}

// Associa a pegada real ao lote que a contem. O menor lote que contem o centro
// vence em casos de geometria sobreposta, evitando reservar o terreno vizinho.
export function findContainingLotKey(point, lots) {
  let bestKey = null;
  let bestArea = Infinity;
  for (const item of lots || []) {
    const id = item.feature?.id ?? "lote";
    for (const { polygonIndex, polygon } of featurePolygonSources(item)) {
      const ring = polygon?.[0];
      if (!Array.isArray(ring) || ring.length < 4) continue;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of ring) {
        minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
      }
      if (point.x < minX || point.x > maxX || point.y < minY || point.y > maxY) continue;
      if (!pointInRing(point, ring)) continue;
      const area = polygonAreaM2(ring);
      if (area < bestArea) {
        bestArea = area;
        bestKey = `${id}:${polygonIndex}`;
      }
    }
  }
  return bestKey;
}

function footprintFrame(outer, center, record) {
  const outward = nearestRoadVector(center, record);
  let v;
  if (outward) {
    // v aponta da fachada para o fundo do lote; a frente da casa fica voltada à rua.
    v = { x: -outward.x, y: -outward.y };
  } else {
    let longest = null;
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (!longest || length > longest.length) longest = { dx, dy, length };
    }
    if (!longest || longest.length < 1) return null;
    const ux = { x: longest.dx / longest.length, y: longest.dy / longest.length };
    v = { x: -ux.y, y: ux.x };
  }

  const u = { x: -v.y, y: v.x };
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const p of outer) {
    const s = p.x * u.x + p.y * u.y;
    const t = p.x * v.x + p.y * v.y;
    minU = Math.min(minU, s); maxU = Math.max(maxU, s);
    minV = Math.min(minV, t); maxV = Math.max(maxV, t);
  }
  const width = maxU - minU, depth = maxV - minV;
  if (width < 3 * PPM || depth < 3 * PPM) return null;
  return {
    u, v, width, depth,
    anchor: {
      x: u.x * ((minU + maxU) / 2) + v.x * minV,
      y: u.y * ((minU + maxU) / 2) + v.y * minV
    },
    targetAngle: normalize(Math.atan2(-v.x, -v.y) * 180 / Math.PI)
  };
}

function nearestFrame(family, targetAngle, targetMirror) {
  const frames = Object.values(family?.frames || {});
  let best = null;
  for (const frame of frames) {
    if (!Number.isFinite(frame.angle_deg) || !Array.isArray(frame.origin) ||
        !frame.frame || !frame.origin.every(Number.isFinite)) continue;
    const delta = signedAngle(targetAngle - frame.angle_deg);
    const mirrorMismatch = frame.mirror_local_x !== targetMirror;
    const score = Math.abs(delta) + (mirrorMismatch ? 9 : 0);
    if (!best || score < best.score) best = { frame, delta, mirrorMismatch, score };
  }
  return best;
}

function pickModel(catalog, scene, footprint, feature, seed) {
  const widthM = footprint.width / PPM;
  const depthM = footprint.depth / PPM;
  const areaM2 = widthM * depthM;
  const levels = Number(feature.building_levels || feature.levels || 1);
  const targetMirror = (
    footprint.u.x * Math.cos(footprint.targetAngle * Math.PI / 180) -
    footprint.u.y * Math.sin(footprint.targetAngle * Math.PI / 180)
  ) < 0;

  let best = null;
  for (const [modelId, dims] of Object.entries(MODEL_DIMS)) {
    const family = catalog?.families?.[modelId];
    if (!family?.frames) continue;
    const staticAtlasKey = "architecture-family-v1-" + modelId;
    const atlasKey = Object.values(family.frames).find(frame =>
      typeof frame.atlas_key === "string" &&
      frame.atlas_key.startsWith("architecture-family-v1-")
    )?.atlas_key || staticAtlasKey;
    if (!scene.textures.exists(atlasKey)) continue;

    const nearest = nearestFrame(family, footprint.targetAngle, targetMirror);
    if (!nearest || !scene.textures.exists(nearest.frame.atlas_key || atlasKey)) continue;
    const baseW = dims[0], baseD = dims[1], stories = dims[2];
    const sizeScore = Math.abs(Math.log(widthM / baseW)) +
      Math.abs(Math.log(depthM / baseD));
    const aspectScore = Math.abs(Math.log((widthM / depthM) / (baseW / baseD))) * 0.35;
    const storyScore = levels >= 1.7 && stories === 1 ? 0.6 :
      levels < 1.7 && stories > 1 ? 0.22 : 0;
    const variety = ((seed >>> 0) % 997) / 997 * 0.035;
    const score = sizeScore + aspectScore + storyScore +
      Math.abs(nearest.delta) / 90 + variety;
    if (!best || score < best.score) {
      const envelope = family.visual_envelope_m || {};
      const envelopeArea = Number(envelope.mesh_envelope_width_m) *
        Number(envelope.mesh_envelope_depth_m);
      const modelScale = clamp(
        envelopeArea > 0 ? Math.sqrt(areaM2 / envelopeArea) : 1,
        0.72, 1.35
      );
      best = {
        modelId, atlasKey: nearest.frame.atlas_key || atlasKey, frame: nearest.frame,
        rotation: nearest.delta * Math.PI / 180,
        flipX: nearest.mirrorMismatch,
        scale: modelScale,
        score
      };
    }
  }
  return best;
}

export default class OSMResidentialRenderer {
  constructor(manager) {
    this.manager = manager;
    this.stats = {
      buildingsSeen: 0, spritesDrawn: 0, skippedType: 0,
      skippedGeometry: 0, skippedAsset: 0, exactAngleSprites: 0,
      staticAngleFallbacks: 0, chunks: 0
    };
  }

  drawChunk(chunk, record, rect) {
    const manager = this.manager;
    const scene = manager.scene;
    const catalog = scene.cache?.json?.get("architecture-family-v1-catalog");
    const dynamicCatalog = manager.mapData?.osmResidentialSprites || null;
    const hasDynamicCatalog = dynamicCatalog?.format === "aracatexas-osm-residential-sprites-v1" &&
      dynamicCatalog?.families && dynamicCatalog?.buildings;
    const hasStaticCatalog = Boolean(catalog?.families);
    chunk.osmResidentialCount = 0;
    record.osmOccupiedLotKeys = new Set();
    if (!record.buildings?.length) return;
    let far = null;
    for (const item of record.buildings) {
      const type = String(item.feature?.building_type || "").toLowerCase();
      const isExplicitResidential = [
        "house", "residential", "detached", "semidetached_house",
        "terrace", "bungalow", "static_caravan", "cabin"
      ].includes(type);

      for (const { polygonIndex, polygon } of featurePolygonSources(item)) {
        const outer = polygon?.[0];
        if (!outer || outer.length < 4) { this.stats.skippedGeometry++; continue; }

        const center = polygonCentroid(outer);
        // A única chunk que contém o centro é responsável pelo sprite completo.
        if (center.x < rect.minX || center.x >= rect.maxX ||
            center.y < rect.minY || center.y >= rect.maxY) continue;

        const lotKey = findContainingLotKey(center, record.lots);
        const area = polygonAreaM2(outer);
        const bakedAssignment = dynamicCatalog?.buildings?.[String(item.feature.id) + ":" + polygonIndex] || null;
        // OSM usa building=yes quando a função não foi especificada. Footprints
        // pequenos e de proporção residencial entram na biblioteca 3D, não no gerador antigo.
        const isSmallGenericBuilding = type === "yes" &&
          !String(item.feature?.name || "").trim() && area >= 28 && area <= 220;
        const hasResidentialEvidence = isExplicitResidential || isSmallGenericBuilding ||
          (!type && Boolean(bakedAssignment));
        if (!hasResidentialEvidence) {
          // Apartamentos, comercio, galpoes e construcoes sem classificacao residencial
          // ocupam o lote: o gerador de casas nao deve inventar outra construcao por cima.
          if (lotKey) record.osmOccupiedLotKeys.add(lotKey);
          this.stats.skippedType++;
          continue;
        }
        this.stats.buildingsSeen++;
        const buildingId = modIds.building(item.feature.id, polygonIndex);
        const showStruct = manager.modRendered(modIds.part(buildingId, "structure"));
        const showRoof = manager.modRendered(modIds.part(buildingId, "roof"));
        if (!showStruct || !showRoof) {
          if (lotKey) record.osmOccupiedLotKeys.add(lotKey);
          record.editorHidden.push({
            id: buildingId, kind: "building", ring: outer,
            parts: [...(showStruct ? [] : ["structure"]), ...(showRoof ? [] : ["roof"])]
          });
          continue;
        }

        const footprint = footprintFrame(outer, center, record);
        if (!footprint) { this.stats.skippedGeometry++; continue; }
        if (area < 28 || area > 420) { this.stats.skippedGeometry++; continue; }

        const seedText = String(item.feature.id || "osm-building");
        let seed = 2166136261;
        for (let i = 0; i < seedText.length; i++) {
          seed ^= seedText.charCodeAt(i);
          seed = Math.imul(seed, 16777619);
        }
        let model = null;
        if (bakedAssignment) {
          const dynamicFrame = dynamicCatalog?.families?.[bakedAssignment.modelId]?.frames?.[bakedAssignment.frameName];
          if (dynamicFrame && scene.textures.exists(dynamicFrame.atlasKey)) {
            model = {
              modelId: bakedAssignment.modelId,
              atlasKey: dynamicFrame.atlasKey,
              frame: dynamicFrame,
              rotation: 0,
              flipX: false,
              scale: bakedAssignment.fitScale,
              exactAngle: true
            };
            this.stats.exactAngleSprites++;
          }
        }
        if (!model && hasStaticCatalog) {
          model = pickModel(catalog, scene, footprint, item.feature || {}, seed >>> 0);
          if (model && bakedAssignment) this.stats.staticAngleFallbacks++;
        }
        if (!model) { this.stats.skippedAsset++; continue; }

        if (!far) {
          far = manager.addWorldObject(
            chunk, scene.add.graphics().setDepth(31), "houseFar"
          );
        }
        far.fillStyle((seed >>> 0) % 3 === 0 ? 0x88735b :
          ((seed >>> 0) % 3 === 1 ? 0x99836a : 0x78664f), 1);
        far.fillPoints(outer.map(p => ({ x: p.x, y: p.y })), true);

        const spriteFrame = model.frame;
        const originX = model.flipX ? 1 - spriteFrame.origin[0] : spriteFrame.origin[0];
        const sprite = scene.add.image(
          footprint.anchor.x, footprint.anchor.y, model.atlasKey, spriteFrame.frame
        ).setOrigin(originX, spriteFrame.origin[1])
          .setScale(model.scale)
          .setFlipX(model.flipX)
          .setRotation(model.rotation)
          .setDepth(31);
        sprite.__staticRenderCacheGroup = "residential-buildings";
        manager.addWorldObject(chunk, sprite, "houseBody");
        if (lotKey) record.osmOccupiedLotKeys.add(lotKey);
        chunk.osmResidentialCount++;
        this.stats.spritesDrawn++;
      }
    }
    this.stats.chunks++;
    manager.staticRenderCacheDirty = true;
  }
}
