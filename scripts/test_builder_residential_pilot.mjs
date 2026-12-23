import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { getFeaturePolygons } from "../src/utils/geometry.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { applyBuilderResidentialSpec } from "../src/scenes/houses/builderResidentialSpec.js";
import { HOUSE_MODELS } from "../src/scenes/houses/houseModels.js";
import { ARCHITECTURE_FAMILY_IDS, chooseArchitectureFamilySprite } from "../src/scenes/houses/architectureFamilySprites.js";

const sidecarPath = path.resolve(process.argv[2] || "public/data/worldbuilder-residential.json");
const dataDir = path.dirname(sidecarPath);
const sidecar = JSON.parse(fs.readFileSync(sidecarPath, "utf8"));
const map = JSON.parse(fs.readFileSync(path.join(dataDir, "map.json"), "utf8"));
const roadIndex = JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8"));
const worldManifest = JSON.parse(fs.readFileSync(path.join(dataDir, "world-manifest.json"), "utf8"));
assert.equal(sidecar.format, "aracatexas-worldbuilder-residential-v1");
assert.equal(String(sidecar.map_version), String(map.map_version));

const hash = value => {
  let h = 2166136261;
  for (const char of String(value)) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const roadSegs = buildRoadSegments(roadIndex);
const architectureBase = path.join(process.cwd(), "public/assets/environment/architecture-families-v1");
const architectureCatalog = JSON.parse(fs.readFileSync(
  path.join(architectureBase, "candidate_sprite_catalog.json"), "utf8"
));
const optimizedFamilyIds = new Set(["casa_ampla_varanda", "terrea_intermediaria"]);
const pilotIds = [
  "house:lot_a1ee8a3904e1_b:0",
  "house:lot_c813b4e6b9dc_a:0",
  "house:lot_f311d1efeeb3_a:0",
  "house:lot_f0a1df7a19b3_a:0"
];
const properties = new Map(sidecar.properties.map(entry => [
  entry.residential?.house?.id,
  entry.residential
]));
const features = new Map((map.lots || []).map(feature => [String(feature.id), feature]));
const rows = [];

for (const id of pilotIds) {
  const residential = properties.get(id);
  assert.ok(residential, "Missing pilot property " + id);
  const house = residential.house;
  assert.ok(HOUSE_MODELS[house.model_id], "Unknown Game model " + house.model_id);
  assert.ok(ARCHITECTURE_FAMILY_IDS.includes(house.model_id),
    "Pilot must target an existing architecture-family sprite: " + house.model_id);

  const lotId = id.slice("house:".length, id.lastIndexOf(":"));
  const feature = features.get(lotId);
  assert.ok(feature, "Runtime lot feature missing: " + lotId);
  const polygons = getFeaturePolygons(feature, 16);
  const polygon = polygons[0];
  assert.ok(polygon?.[0]?.length >= 4, "Runtime lot polygon missing: " + lotId);

  const skipSegs = (feature.wall_skip || []).map(([a, b]) => ({
    a: { x: a[0] * 16, y: -a[1] * 16 },
    b: { x: b[0] * 16, y: -b[1] * 16 }
  }));
  const planResult = planLotWall(polygon[0], {
    roadSegs,
    skipSegs,
    seed: hash(lotId),
    blockSeed: hash(feature.block_id ?? feature.block ?? "")
  });
  assert.equal(planResult.ok, true, "Game lot-wall plan failed for " + lotId);

  const lotKey = lotId + ":0";
  const modelResult = buildHouseSpec({
    lotKey,
    lotKind: feature.lot_kind ?? "regular",
    plan: planResult,
    modelId: house.model_id,
    chunkSize: worldManifest.chunk_size_px || 512
  });
  const baseResult = modelResult.ok ? modelResult : buildHouseSpec({
    lotKey,
    lotKind: feature.lot_kind ?? "regular",
    plan: planResult,
    chunkSize: worldManifest.chunk_size_px || 512
  });
  assert.equal(baseResult.ok, true, "Game could not produce a base spec for " + lotId);

  const adapted = applyBuilderResidentialSpec(baseResult.spec, residential, 16);
  assert.equal(adapted.ok, true,
    lotId + ": " + (adapted.reason || "unknown rejection") +
    (adapted.maxCornerError == null ? "" : " maxError=" + adapted.maxCornerError));
  assert.equal(adapted.spec.id, id, "stable editor identity must remain unchanged");
  assert.equal(adapted.spec.modelId, house.model_id, "Builder model family must be selected");
  assert.equal(adapted.spec.footprint.corners.length, 4);
  assert.ok(Math.abs(adapted.spec.footprint.widthPx - house.width_m * 16) <= 8);
  assert.ok(Math.abs(adapted.spec.footprint.depthPx - house.length_m * 16) <= 8);
  assert.equal(adapted.spec.volume.totalHeightPx, house.total_height_m * 16);

  const sprite = chooseArchitectureFamilySprite(adapted.spec, architectureCatalog);
  assert.ok(sprite, id + ": no architecture-family sprite matched the real lot angle");
  assert.equal(sprite.modelId, house.model_id);
  const atlasDirectory = optimizedFamilyIds.has(house.model_id)
    ? path.join(process.cwd(), "public/assets/environment/optimized-atlases-v1/architecture-families-v1")
    : architectureBase;
  const atlasJsonPath = path.join(atlasDirectory, "architecture_candidate_" + house.model_id + ".json");
  const atlasJson = JSON.parse(fs.readFileSync(atlasJsonPath, "utf8"));
  assert.ok(atlasJson.frames?.[sprite.frameName], id + ": selected atlas frame missing");
  const atlasPngPath = path.join(atlasDirectory, "architecture_candidate_" + house.model_id + ".png");
  assert.ok(fs.existsSync(atlasPngPath), id + ": selected atlas image missing");
  rows.push({
    id,
    model: house.model_id,
    sprite: sprite.frameName,
    atlas: sprite.atlasKey,
    baseSpecModel: baseResult.spec.modelId,
    requestedModelWasFit: modelResult.ok,
    width_m: house.width_m,
    length_m: house.length_m,
    maxCornerErrorPx: Number(adapted.spec.builderResidential.maxCornerErrorPx.toFixed(3))
  });
}

console.log("BUILDER RESIDENTIAL PILOT RUNTIME-PLAN PASS", JSON.stringify(rows));
