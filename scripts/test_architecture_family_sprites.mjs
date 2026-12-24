import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { chooseArchitectureFamilySprite, ARCHITECTURE_FAMILY_IDS } from "../src/scenes/houses/architectureFamilySprites.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = path.join(ROOT, "public", "assets", "environment", "architecture-families-v1");
const DATA = path.join(ROOT, "public", "data");
const FACTORY = "C:/Users/guilh/Desktop/casa 3d/Aracatexas-Sprite-Factory-v2/architecture_library/v1";
const demand = JSON.parse(fs.readFileSync(path.join(FACTORY, "configs", "map-angle-demand-v1.json"), "utf8"));
const catalog = JSON.parse(fs.readFileSync(path.join(ASSETS, "candidate_sprite_catalog.json"), "utf8"));
const v3Catalog = JSON.parse(fs.readFileSync(
  path.join(ROOT, "public", "assets", "environment", "compacta-matched-v3", "catalog.json"), "utf8"
));
const v3Lots = new Set(Object.values(v3Catalog.variants).flatMap(variant => variant.lot_keys || []));

assert.equal(demand.schema, "aracatexas.blender-angle-demand");
assert.equal(demand.angle_step_deg, 0.5);
assert.equal(demand.max_quantization_error_deg, 0.25);
assert.equal(demand.map.unique_family_angle_variants,
  Object.values(demand.families).reduce((sum, family) => sum + family.variants.length, 0));
assert.equal(catalog.camera.game_pixels_per_metre, 16);
assert.equal(catalog.camera.vertical_compensation, Math.SQRT2);
assert.equal(catalog.world_pixel_scale, catalog.camera.game_pixels_per_metre / (catalog.camera.resolution[0] / catalog.camera.ortho_scale_m));

assert.deepEqual(Object.keys(demand.families).sort(), [...ARCHITECTURE_FAMILY_IDS].sort());

const expectedFrameNames = new Map();
for (const familyId of ARCHITECTURE_FAMILY_IDS) {
  const expected = demand.families[familyId].variants;
  const family = catalog.families[familyId];
  assert.ok(family, "Missing family in atlas catalog: " + familyId);
  assert.equal(Object.keys(family.frames).length, expected.length,
    familyId + " must contain only map-demanded angles");
  const pages = Array.isArray(family.atlases) ? family.atlases : [family.atlas];
  assert.ok(pages.length > 0, familyId + " must expose at least one atlas page");
  assert.equal(pages.reduce((sum, page) => sum + page.frame_count, 0), expected.length);
  assert.equal(family.phaser_scale, 1);
  assert.ok(family.canvas_size.every(value => Number.isInteger(value) && value > 0));

  const frameNamesByPage = new Map();
  for (const page of pages) {
    assert.ok(page.size[0] <= 4096 && page.size[1] <= 4096,
      familyId + " atlas page exceeds common GPU texture limit");
    const atlasPng = path.join(ROOT, "public", page.png);
    const atlasJsonPath = path.join(ROOT, "public", page.json);
    assert.ok(fs.existsSync(atlasPng), "Missing atlas PNG " + atlasPng);
    assert.ok(fs.existsSync(atlasJsonPath), "Missing atlas JSON " + atlasJsonPath);
    const atlasJson = JSON.parse(fs.readFileSync(atlasJsonPath, "utf8"));
    const names = Object.keys(atlasJson.frames);
    assert.equal(names.length, page.frame_count);
    assert.deepEqual([atlasJson.meta.size.w, atlasJson.meta.size.h], page.size);
    for (const name of names) frameNamesByPage.set(name, page.key);
  }

  for (const item of expected) {
    const frameName = item.frame_id;
    const frame = family.frames[frameName];
    assert.ok(frame, "Missing demanded frame " + frameName);
    assert.ok(frameNamesByPage.has(frameName), "Frame absent from all atlas pages: " + frameName);
    assert.equal(frame.atlas_key, frameNamesByPage.get(frameName),
      "Frame points to wrong atlas page: " + frameName);
    assert.equal(frame.mirror_local_x, item.mirror_local_x);
    assert.equal(frame.phaser_scale, 1);
    assert.equal(frame.max_angle_error_deg <= 0.250001, true);
    assert.equal(frame.angle_deg, item.angle_deg);
    assert.deepEqual(frame.canvas_size, family.canvas_size);
    assert.ok(frame.origin.every(value => Number.isFinite(value) && value >= 0 && value <= 1));
    expectedFrameNames.set(frameName, familyId);
  }
}

// Rebuild specs using the real map and verify every selected family/angle was rendered.
const roads = buildRoadSegments(JSON.parse(fs.readFileSync(path.join(DATA, "roads-index.json"), "utf8")));
const toPx = ring => ring.map(point => ({ x: point[0] * PPM, y: -point[1] * PPM }));
const lots = new Map();
for (const file of fs.readdirSync(path.join(DATA, "chunks")).filter(name => name.endsWith(".json"))) {
  const chunk = JSON.parse(fs.readFileSync(path.join(DATA, "chunks", file), "utf8"));
  for (const lot of chunk.lots || []) {
    const add = (index, rings) => {
      if (rings?.length === 1) lots.set(String(lot.id) + ":" + String(index), {
        lot, ring: toPx(rings[0])
      });
    };
    for (const source of lot.source_polygons || []) add(source.index, source.rings);
    if (lot.chunk_clipped === true) {
      const full = new Set(lot.full_polygon_indices || []);
      const indices = lot.polygon_indices || lot.polygons.map((_, index) => index);
      lot.polygons.forEach((polygon, index) => {
        const polygonIndex = indices[index] ?? index;
        if (full.has(polygonIndex)) add(polygonIndex, polygon);
      });
    } else lot.polygons.forEach((polygon, index) => add(index, [polygon]));
  }
}

assert.equal(lots.size, demand.map.lot_polygons);
const usedFrames = new Set();
const modelCounts = {};
let validSpecs = 0;
let pinnedV3 = 0;
let familySprites = 0;
let missingSprites = 0;
let maxAngleError = 0;

for (const [lotKey, entry] of lots) {
  const lot = entry.lot;
  const plan = lot.wall_policy === "none" ? null : planLotWall(entry.ring, {
    roadSegs: roads,
    seed: hashString(lot.id),
    blockSeed: hashString(lot.block_id || "")
  });
  const result = buildHouseSpec({
    lotKey,
    lotKind: lot.lot_kind ?? "regular",
    plan,
    modelId: v3Lots.has(lotKey) ? "popular_compacta" : null
  });
  if (!result.ok) continue;
  validSpecs++;
  if (v3Lots.has(lotKey)) {
    assert.equal(result.spec.modelId, "popular_compacta");
    pinnedV3++;
    continue;
  }
  const spec = result.spec;
  modelCounts[spec.modelId] = (modelCounts[spec.modelId] || 0) + 1;
  if (!ARCHITECTURE_FAMILY_IDS.includes(spec.modelId)) continue;

  const selected = chooseArchitectureFamilySprite(spec, catalog);
  if (!selected) {
    missingSprites++;
    continue;
  }
  familySprites++;
  usedFrames.add(selected.frameName);
  maxAngleError = Math.max(maxAngleError, selected.angleErrorDeg);
  assert.equal(selected.flipX, false);
  assert.equal(selected.phaserScale, 1);
  assert.equal(selected.mirrorLocalX, catalog.families[spec.modelId].frames[selected.frameName].mirror_local_x);
  assert.ok(selected.angleErrorDeg <= 0.250001);
}
assert.equal(validSpecs, demand.map.valid_house_specs);
assert.equal(pinnedV3, demand.map.pinned_legacy_v3_specs);
assert.equal(missingSprites, 0, "Every map-selected Blender family angle must exist in an atlas");
assert.equal(usedFrames.size, expectedFrameNames.size,
  "The atlases should match the exact demanded map frame set, no arbitrary 8-angle set");
assert.ok(familySprites >= demand.map.new_family_lots - 3);
assert.ok(maxAngleError <= 0.250001);

console.log("architecture map-demand sprites: OK");
console.log(JSON.stringify({
  validHouseSpecs: validSpecs,
  pinnedLegacyV3Lots: pinnedV3,
  mapDemandedNewFamilyLots: demand.map.new_family_lots,
  newFamilySpritesSelected: familySprites,
  exactUniqueAngleVariants: expectedFrameNames.size,
  maxAngleErrorDeg: +maxAngleError.toFixed(4),
  selectedModels: modelCounts,
  missingSprites: missingSprites
}, null, 2));
