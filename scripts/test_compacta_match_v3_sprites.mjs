import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRoadSegments, planLotWall, PPM } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/index.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { chooseMapMatchedCompactaSprite } from "../src/scenes/houses/compactaAngleSprites.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "public", "data");
const ASSETS = path.join(ROOT, "public", "assets", "environment", "compacta-matched-v3");
const catalogPath = path.join(ASSETS, "catalog.json");
assert.ok(fs.existsSync(catalogPath), "Missing compacta matched sprite catalog");
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

assert.equal(catalog.model_family, "popular_compacta_match_v3");
assert.equal(catalog.vertical_compensation, Math.SQRT2);
assert.equal(catalog.game_pixels_per_metre, 16);
assert.ok(Math.abs(catalog.world_pixel_scale - (16 / (512 / 15.0))) < 1e-8);
assert.equal(catalog.camera_fixed, true);
assert.equal(catalog.angle_step_deg, 0.5);
assert.equal(catalog.candidate_lots, 197);
assert.equal(Object.keys(catalog.variants).length, catalog.variant_count);
assert.equal(catalog.variant_count, 0 + Object.keys(catalog.variants).length);

const atlasFrames = new Map();
for (let quadrant = 0; quadrant < 4; quadrant++) {
  const atlasKey = "compacta-match-v3-angle-q" + quadrant;
  const name = "compacta_match_v3_angle_q" + quadrant;
  const png = path.join(ASSETS, name + ".png");
  const jsonPath = path.join(ASSETS, name + ".json");
  assert.ok(fs.existsSync(png), "Missing atlas image " + png);
  assert.ok(fs.existsSync(jsonPath), "Missing atlas JSON " + jsonPath);
  const atlas = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  assert.ok(atlas.meta.size.w <= 4096 && atlas.meta.size.h <= 4096,
    "Atlas exceeds safe texture size: " + name);
  atlasFrames.set(atlasKey, atlas.frames);
}

const lotKeysInCatalog = new Set();
for (const [frameName, variant] of Object.entries(catalog.variants)) {
  const frames = atlasFrames.get(variant.atlas_key);
  assert.ok(frames && Object.hasOwn(frames, frameName), "Missing atlas frame " + frameName);
  assert.deepEqual(frames[frameName].sourceSize, { w: catalog.canvas[0], h: catalog.canvas[1] });
  assert.equal(variant.frame, frameName);
  assert.ok(variant.phaser_scale > 0);
  assert.equal(variant.mirror_local_x, true, "The game lot basis requires local-X mirroring before 3D rotation");
  assert.ok(Math.abs(variant.phaser_scale * variant.fit_scale - catalog.world_pixel_scale) < 1e-5,
    "Sprite scale no longer maps Blender metres to 16 game pixels");
  assert.ok(variant.origin.every(n => Number.isFinite(n) && n >= 0 && n <= 1));
  assert.ok(Array.isArray(variant.lot_keys));
  assert.equal(variant.lot_count, variant.lot_keys.length);
  for (const key of variant.lot_keys) {
    assert.ok(!lotKeysInCatalog.has(key), "Duplicate lot key in catalog: " + key);
    lotKeysInCatalog.add(key);
  }
}
assert.equal(lotKeysInCatalog.size, catalog.candidate_lots);

const roads = buildRoadSegments(
  JSON.parse(fs.readFileSync(path.join(DATA, "roads-index.json"), "utf8"))
);
const chunksDir = path.join(DATA, "chunks");
const lots = new Map();

for (const file of fs.readdirSync(chunksDir).filter(name => name.endsWith(".json"))) {
  const chunk = JSON.parse(fs.readFileSync(path.join(chunksDir, file), "utf8"));
  for (const lot of chunk.lots || []) {
    const add = (index, rings) => {
      if (rings?.length === 1) {
        lots.set(lot.id + ":" + index, {
          lot,
          ring: rings[0].map(point => ({ x: point[0] * PPM, y: -point[1] * PPM }))
        });
      }
    };
    for (const source of lot.source_polygons || []) add(source.index, source.rings);
    if (lot.chunk_clipped === true) {
      const full = new Set(lot.full_polygon_indices || []);
      const indices = lot.polygon_indices || lot.polygons.map((_, i) => i);
      lot.polygons.forEach((polygon, i) => {
        const index = indices[i] ?? i;
        if (full.has(index)) add(index, polygon);
      });
    } else {
      lot.polygons.forEach((polygon, i) => add(i, polygon));
    }
  }
}

let specs = 0;
let selectedCount = 0;
let outsideFilter = 0;
const selectedByAngle = new Map();
const selectedByModel = new Map();

for (const [lotKey, { lot, ring }] of lots) {
  const plan = lot.wall_policy === "none" ? null : planLotWall(ring, {
    roadSegs: roads,
    seed: hashString(lot.id),
    blockSeed: hashString(lot.block_id || "")
  });
  const result = buildHouseSpec({
    lotKey,
    lotKind: lot.lot_kind ?? "regular",
    plan,
    // Preserve the exact V3 HouseSpec for every lot whose sprite was baked against it.
    modelId: lotKeysInCatalog.has(lotKey) ? "popular_compacta" : null
  });
  if (!result.ok) continue;
  specs++;

  const spec = result.spec;
  const selected = chooseMapMatchedCompactaSprite(spec, catalog);
  if (selected) {
    selectedCount++;
    assert.ok(atlasFrames.get(selected.atlasKey)?.[selected.frameName],
      "Selector returned missing atlas frame: " + lotKey);
    assert.equal(selected.widthPx, Math.round(spec.footprint.s1 - spec.footprint.s0));
    assert.equal(selected.depthPx, Math.round(spec.footprint.t1 - spec.footprint.t0));
    assert.equal(selected.roofRisePx, spec.volume.roofRisePx);
    assert.equal(selected.layoutId, spec.facade.layoutId);
    assert.equal(selected.flipX, false, "Final PNG must never be horizontally flipped");
    assert.equal(selected.mirrorLocalX, true, "Mirroring must be baked into Blender geometry");
    assert.ok(Math.abs(selected.angleDeg - selected.renderAngleDeg) <= 0.250001);
    const variant = catalog.variants[selected.frameName];
    assert.ok(variant.lot_keys.includes(lotKey), "Wrong lot-to-sprite mapping: " + lotKey);
    selectedByAngle.set(selected.renderAngleDeg, (selectedByAngle.get(selected.renderAngleDeg) || 0) + 1);
    selectedByModel.set(selected.modelId, (selectedByModel.get(selected.modelId) || 0) + 1);
  } else {
    outsideFilter++;
    assert.ok(!lotKeysInCatalog.has(lotKey),
      "A catalogued compatible lot failed selection: " + lotKey);
  }
}

assert.equal(specs, 1424, "Map's valid house-spec count changed; review inventory");
assert.equal(selectedCount, 197);
assert.equal(outsideFilter, specs - selectedCount);
assert.equal(selectedCount, catalog.candidate_lots);

console.log("compacta matched sprites: OK");
console.log(JSON.stringify({
  validHouseSpecs: specs,
  selectedCompactaLots: selectedCount,
  fallbackLots: outsideFilter,
  modelProfiles: selectedByModel.size,
  uniqueAngleBuckets: selectedByAngle.size,
  spriteVariants: Object.keys(catalog.variants).length,
  atlasCount: atlasFrames.size
}, null, 2));
