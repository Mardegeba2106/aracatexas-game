import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHUNKS = path.join(ROOT, "public", "data", "chunks");
const ASSET_ROOT = path.join(ROOT, "public", "assets", "environment");
const SOURCE_CATALOG = path.join(ASSET_ROOT, "architecture-families-v1", "candidate_sprite_catalog.json");
const FACTORY_ROOT = process.env.ARACATEXAS_ARCH_LIBRARY ||
  "C:/Users/guilh/Desktop/casa 3d/Aracatexas-Sprite-Factory-v2/architecture_library/v1";
const BLENDER = process.env.BLENDER_EXECUTABLE ||
  "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe";
const PYTHON = process.env.PYTHON_EXECUTABLE || "py";
const QUEUE_PATH = path.join(ROOT, "reports", "osm-residential-sprite-demand-v1.json");
const RAW_OUTPUT = path.join(ROOT, "reports", "osm-residential-sprite-renders-v1");
const FINAL_OUTPUT = path.join(ASSET_ROOT, "osm-residential-v1");
const PPM = 16;

const MODEL_DIMS = {
  popular_varanda: [7.2, 8.8, 1],
  tradicional_varanda: [8.4, 10.0, 1],
  geminada_lote_estreito: [5.6, 9.5, 1],
  sobrado_popular: [7.8, 9.2, 2],
  terrea_intermediaria: [8.6, 10.0, 1],
  sobrado_contemporaneo: [9.0, 10.8, 2],
  terrea_contemporanea: [9.2, 10.4, 1],
  casa_ampla_varanda: [11.0, 12.0, 1]
};
const RESIDENTIAL_TYPES = new Set([
  "house", "residential", "detached", "semidetached_house",
  "terrace", "bungalow", "static_caravan", "cabin"
]);

function centerOf(ring) {
  let area2 = 0, cx = 0, cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    const cross = a[0] * b[1] - b[0] * a[1];
    area2 += cross;
    cx += (a[0] + b[0]) * cross;
    cy += (a[1] + b[1]) * cross;
  }
  if (Math.abs(area2) < 1e-5) {
    const n = Math.max(1, ring.length);
    return { x: ring.reduce((sum, p) => sum + p[0], 0) / n,
      y: ring.reduce((sum, p) => sum + p[1], 0) / n };
  }
  return { x: cx / (3 * area2), y: cy / (3 * area2) };
}

function nearestOnSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 1e-9
    ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / l2))
    : 0;
  return { x: a[0] + dx * t, y: a[1] + dy * t };
}

function frontageAxes(center, ring, roads) {
  let nearest = null;
  for (const road of roads || []) {
    for (const line of road.lines || []) {
      for (let i = 0; i < line.length - 1; i++) {
        const q = nearestOnSegment(center, line[i], line[i + 1]);
        const dx = q.x - center.x, dy = q.y - center.y;
        const distanceSq = dx * dx + dy * dy;
        if (!nearest || distanceSq < nearest.distanceSq) nearest = { dx, dy, distanceSq };
      }
    }
  }

  let v;
  if (nearest && nearest.distanceSq > 1e-7) {
    const length = Math.sqrt(nearest.distanceSq);
    v = { x: -nearest.dx / length, y: -nearest.dy / length };
  } else {
    let longest = null;
    for (let i = 0; i < ring.length - 1; i++) {
      const dx = ring[i + 1][0] - ring[i][0];
      const dy = ring[i + 1][1] - ring[i][1];
      const length = Math.hypot(dx, dy);
      if (!longest || length > longest.length) longest = { dx, dy, length };
    }
    if (!longest || longest.length < 1e-6) return null;
    v = { x: -longest.dy / longest.length, y: longest.dx / longest.length };
  }
  const u = { x: -v.y, y: v.x };

  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const [x, y] of ring) {
    const s = x * u.x + y * u.y;
    const t = x * v.x + y * v.y;
    minU = Math.min(minU, s); maxU = Math.max(maxU, s);
    minV = Math.min(minV, t); maxV = Math.max(maxV, t);
  }
  const widthM = (maxU - minU);
  const depthM = (maxV - minV);
  if (widthM < 3 || depthM < 3) return null;
  const angle = ((Math.atan2(-v.x, -v.y) * 180 / Math.PI) % 360 + 360) % 360;
  // 2-degree bake grid: maximum orientation error 1 degree, with no 2D sprite rotation.
  const angleTenths = (Math.round(angle / 2) * 20) % 3600;
  const quantizedAngle = angleTenths / 10;
  const radians = quantizedAngle * Math.PI / 180;
  const modelWidthAxis = { x: Math.cos(radians), y: -Math.sin(radians) };
  const mirrorLocalX = u.x * modelWidthAxis.x + u.y * modelWidthAxis.y < 0;
  return {
    widthM, depthM, angleDeg: quantizedAngle, angleTenths,
    mirrorLocalX, u, v,
    anchor: {
      x: u.x * ((minU + maxU) / 2) + v.x * minV,
      y: u.y * ((minU + maxU) / 2) + v.y * minV
    }
  };
}

function selectModel(footprint, feature, familyCatalog, seed) {
  const width = footprint.widthM;
  const depth = footprint.depthM;
  const area = Number(feature.area_m2 || (width * depth));
  const levels = Number(feature.building_levels || feature.levels || 1);
  let best = null;
  for (const [id, dims] of Object.entries(MODEL_DIMS)) {
    const baseW = dims[0], baseD = dims[1], stories = dims[2];
    const sizeScore = Math.abs(Math.log(width / baseW)) + Math.abs(Math.log(depth / baseD));
    const aspectScore = Math.abs(Math.log((width / depth) / (baseW / baseD))) * 0.35;
    const storyScore = levels >= 1.7 && stories === 1 ? 0.6 :
      levels < 1.7 && stories > 1 ? 0.22 : 0;
    const variation = ((seed >>> 0) % 997) / 997 * 0.035;
    const score = sizeScore + aspectScore + storyScore + variation;
    if (!best || score < best.score) {
      const envelope = familyCatalog.families[id]?.visual_envelope_m || {};
      const envelopeArea = Number(envelope.mesh_envelope_width_m) *
        Number(envelope.mesh_envelope_depth_m);
      best = {
        modelId: id, score,
        fitScale: Math.max(0.72, Math.min(1.35,
          envelopeArea > 0 ? Math.sqrt(area / envelopeArea) : 1))
      };
    }
  }
  return best;
}

function isResidentialDemand(feature) {
  const type = String(feature.building_type || "").toLowerCase();
  const area = Number(feature.area_m2 || 0);
  if (RESIDENTIAL_TYPES.has(type)) return true;
  // building=yes is common in OSM where the mapper did not specify a more precise use.
  // Limit this heuristic to detached-house-sized footprints.
  return type === "yes" && !String(feature.name || "").trim() && area >= 28 && area <= 220;
}

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildDemand() {
  if (!fs.existsSync(CHUNKS)) throw new Error("Map chunks not found: " + CHUNKS);
  const files = fs.readdirSync(CHUNKS).filter(name => name.endsWith(".json"));
  const candidateCatalog = JSON.parse(fs.readFileSync(SOURCE_CATALOG, "utf8"));
  const buildings = new Map();
  const typeCounts = {};
  let nonEmptyChunks = 0;
  let ignoredGeometry = 0;

  console.log("Scanning " + files.length.toLocaleString("en-US") + " OSM chunks...");
  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex];
    const rawText = fs.readFileSync(path.join(CHUNKS, file), "utf8");
    if (!rawText.includes('"buildings":[{')) continue;
    const raw = JSON.parse(rawText);
    const source = raw.buildings || [];
    if (!source.length) continue;
    nonEmptyChunks++;

    for (const feature of source) {
      const id = String(feature.id || "");
      if (!id || buildings.has(id) || !isResidentialDemand(feature)) continue;
      const type = String(feature.building_type || "").toLowerCase();
      typeCounts[type] = (typeCounts[type] || 0) + 1;

      const polygon = feature.polygons?.[0];
      const ring = polygon?.[0];
      if (!Array.isArray(ring) || ring.length < 4) { ignoredGeometry++; continue; }
      // The runtime world frame inverts OSM northing before calculating frontage.
      const worldRing = ring.map(([x, y]) => [x, -y]);
      const worldRoads = (raw.roads || []).map(road => ({
        lines: (road.lines || []).map(line => line.map(([x, y]) => [x, -y]))
      }));
      const center = centerOf(worldRing);
      const footprint = frontageAxes(center, worldRing, worldRoads);
      if (!footprint) { ignoredGeometry++; continue; }

      const seed = hashString(id);
      const selected = selectModel(footprint, feature, candidateCatalog, seed);
      if (!selected) { ignoredGeometry++; continue; }

      const frameName = selected.modelId + "_a" +
        String(footprint.angleTenths).padStart(4, "0") +
        (footprint.mirrorLocalX ? "_mx" : "_nx");
      buildings.set(id, {
        id,
        key: id + ":0",
        modelId: selected.modelId,
        frameName,
        angleDeg: footprint.angleDeg,
        angleTenths: footprint.angleTenths,
        mirrorLocalX: footprint.mirrorLocalX,
        fitScale: selected.fitScale,
        widthM: footprint.widthM,
        depthM: footprint.depthM,
        areaM2: Number(feature.area_m2 || footprint.widthM * footprint.depthM),
        buildingType: type
      });
    }

    if ((fileIndex + 1) % 5000 === 0) {
      console.log("Scanned " + (fileIndex + 1) + "/" + files.length + " chunks; mapped " +
        buildings.size + " unique residential footprints.");
    }
  }

  const requests = new Map();
  for (const building of buildings.values()) {
    const key = building.modelId + "|" + building.frameName;
    if (!requests.has(key)) requests.set(key, {
      modelId: building.modelId,
      frameName: building.frameName,
      angleDeg: building.angleDeg,
      angleTenths: building.angleTenths,
      mirrorLocalX: building.mirrorLocalX
    });
  }

  const demand = {
    format: "aracatexas-osm-residential-sprite-demand-v1",
    sourceMapVersion: null,
    generatedAt: new Date().toISOString(),
    camera: { resolution: 768, samples: 16, orthoScaleM: 24, pixelsPerMetre: 16 },
    totals: {
      sourceChunks: files.length,
      chunksWithBuildings: nonEmptyChunks,
      uniqueResidentialBuildings: buildings.size,
      uniqueSpriteRequests: requests.size,
      ignoredGeometry
    },
    buildingTypeCounts: typeCounts,
    requests: [...requests.values()].sort((a, b) =>
      a.modelId.localeCompare(b.modelId) || a.angleTenths - b.angleTenths ||
      Number(a.mirrorLocalX) - Number(b.mirrorLocalX)),
    buildings: Object.fromEntries([...buildings].map(([id, value]) => [id + ":0", value]))
  };
  const mapMetaPath = path.join(ROOT, "public", "data", "map.json");
  if (fs.existsSync(mapMetaPath)) {
    try { demand.sourceMapVersion = JSON.parse(fs.readFileSync(mapMetaPath, "utf8")).mapVersion || null; }
    catch {}
  }
  fs.mkdirSync(path.dirname(QUEUE_PATH), { recursive: true });
  fs.writeFileSync(QUEUE_PATH, JSON.stringify(demand, null, 2));
  console.log("Demand written:", QUEUE_PATH);
  console.log(JSON.stringify(demand.totals, null, 2));
  console.log("Building types:", JSON.stringify(typeCounts));
  return demand;
}

const demand = process.argv.includes("--use-existing-queue") && fs.existsSync(QUEUE_PATH)
  ? JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"))
  : buildDemand();
if (process.argv.includes("--scan-only")) process.exit(0);
if (!fs.existsSync(BLENDER)) throw new Error("Blender 4.5 not found: " + BLENDER);
if (!fs.existsSync(FACTORY_ROOT)) throw new Error("Architecture library not found: " + FACTORY_ROOT);

const blenderScript = path.join(ROOT, "scripts", "render_osm_residential_demand_v1.py");
const postProcess = path.join(ROOT, "scripts", "postprocess_osm_residential_demand_v1.py");
fs.mkdirSync(RAW_OUTPUT, { recursive: true });
fs.mkdirSync(FINAL_OUTPUT, { recursive: true });

function run(command, args) {
  console.log("Running:", command, args.join(" "));
  const result = spawnSync(command, args, { stdio: "inherit", windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + " exited with code " + result.status);
}

run(BLENDER, [
  "--background", "--python", blenderScript, "--",
  "--factory-root", FACTORY_ROOT,
  "--queue", QUEUE_PATH,
  "--output", RAW_OUTPUT
]);
run(PYTHON, [
  "-3.15", postProcess,
  "--queue", QUEUE_PATH,
  "--raw", RAW_OUTPUT,
  "--output", FINAL_OUTPUT,
  "--source-catalog", SOURCE_CATALOG
]);

console.log("OSM residential sprite bake completed.");
