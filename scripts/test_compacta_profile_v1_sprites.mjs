import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildRoadSegments, planLotWall, PPM } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { chooseMapMatchedCompactaProfileSprite } from "../src/scenes/houses/compactaProfileSprites.js";
import { chooseMapMatchedCompactaSprite } from "../src/scenes/houses/compactaAngleSprites.js";
import { chooseHouseSprite } from "../src/scenes/environmentAssets.js";
import { chooseArchitectureFamilySprite } from "../src/scenes/houses/architectureFamilySprites.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "public", "data");
const ASSETS = path.join(ROOT, "public", "assets", "environment", "compacta-profiles-v1");
const V3_ASSETS = path.join(ROOT, "public", "assets", "environment", "compacta-matched-v3");
const LEGACY_CATALOG_PATH = path.join(ROOT, "public", "assets", "environment", "expansao-visual", "catalogo.json");
const ARCH_CATALOG_PATH = path.join(ROOT, "public", "assets", "environment", "architecture-families-v1", "candidate_sprite_catalog.json");

const catalog = JSON.parse(fs.readFileSync(path.join(ASSETS, "catalog.json"), "utf8"));
const v3Catalog = JSON.parse(fs.readFileSync(path.join(V3_ASSETS, "catalog.json"), "utf8"));
const legacyCatalog = JSON.parse(fs.readFileSync(LEGACY_CATALOG_PATH, "utf8"));
const architectureCatalog = JSON.parse(fs.readFileSync(ARCH_CATALOG_PATH, "utf8"));

assert.equal(catalog.schema, "aracatexas.compacta-mapmatched-profile-catalog");
assert.equal(catalog.version, 4);
assert.equal(catalog.model_id, "popular_compacta");
assert.equal(Object.keys(catalog.profiles).length, 199);
assert.equal(catalog.profile_count, 199);
assert.equal(catalog.pilot_lot_count, 466);

const atlasFrames = new Map();
for (const [atlasKey, config] of Object.entries(catalog.atlases)) {
  const jsonPath = path.join(ASSETS, config.json);
  const pngPath = path.join(ASSETS, config.png);
  assert.ok(fs.existsSync(jsonPath), "Missing atlas JSON: " + config.json);
  assert.ok(fs.existsSync(pngPath), "Missing atlas PNG: " + config.png);
  const atlas = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  assert.ok(atlas.frames && Object.keys(atlas.frames).length > 0, "Empty atlas: " + atlasKey);
  atlasFrames.set(atlasKey, atlas.frames);
}

const v3Lots = new Set(
  Object.values(v3Catalog.variants).flatMap(variant => variant.lot_keys || [])
);
const pilotLots = new Set();
const profileLotCounts = {};

for (const [profileId, profileEntry] of Object.entries(catalog.profiles)) {
  assert.equal(profileEntry.profile_id, profileId);
  assert.equal(profileEntry.model_id, "popular_compacta");
  assert.equal(profileEntry.lot_count, profileEntry.lot_keys.length);
  assert.ok(profileEntry.profile && profileEntry.variants);
  assert.ok(atlasFrames.has(profileEntry.atlas_key), "Missing atlas key: " + profileEntry.atlas_key);

  for (const lotKey of profileEntry.lot_keys) {
    assert.ok(!pilotLots.has(lotKey), "Duplicate pilot lot: " + lotKey);
    assert.ok(!v3Lots.has(lotKey), "Pilot lot overlaps reserved V3 lot: " + lotKey);
    assert.equal(catalog.lot_profiles[lotKey], profileId);
    pilotLots.add(lotKey);
  }

  const frames = atlasFrames.get(profileEntry.atlas_key);
  for (const [frameName, variant] of Object.entries(profileEntry.variants)) {
    assert.ok(frames[frameName], "Missing atlas frame: " + frameName);
    assert.equal(variant.frame, frameName);
    assert.equal(variant.atlas_key, profileEntry.atlas_key);
    assert.equal(variant.mirror_local_x, true);
    assert.equal(variant.phaser_scale, 1);
    assert.ok(Array.isArray(variant.origin) && variant.origin.length === 2);
    assert.ok(variant.origin.every(value => Number.isFinite(value) && value >= 0 && value <= 1));
    assert.ok(frames[frameName].sourceSize.w > 0 && frames[frameName].sourceSize.h > 0);
  }

  profileLotCounts[profileId] = profileEntry.lot_count;
}

assert.equal(pilotLots.size, 466);
assert.equal(Object.keys(catalog.lot_profiles).length, pilotLots.size);
assert.equal(v3Lots.size, 197);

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
      lot.polygons.forEach((polygon, i) => add(i, [polygon]));
    }
  }
}

let validSpecs = 0;
let pilotSelected = 0;
let v3Selected = 0;
let commercialProfileLots = 0;
let commercialV3Lots = 0;
let commercialFamilyLots = 0;
let commercialLots = 0;
let commercialLegacySprites = 0;
let commercialProceduralFallbacks = 0;
const expectedResidentialByProfile = {};
const pilotMisses = [];
const unexpectedPilotMatches = [];
const selectedByProfile = {};
const selectedByAngle = new Map();

for (const [lotKey, { lot, ring }] of lots) {
  const plan = lot.wall_policy === "none" ? null : planLotWall(ring, {
    roadSegs: roads,
    seed: hashString(lot.id),
    blockSeed: hashString(lot.block_id || "")
  });

  const pinnedV3 = v3Lots.has(lotKey);
  const result = buildHouseSpec({
    lotKey,
    lotKind: lot.lot_kind ?? "regular",
    plan,
    modelId: pinnedV3 ? "popular_compacta" : null
  });
  if (!result.ok) continue;
  validSpecs++;

  const spec = result.spec;
  const commercialLot = lot.zone === "mixed" && spec.seed % 6 === 0;
  const architectureCandidate = chooseArchitectureFamilySprite(spec, architectureCatalog);
  if (commercialLot && architectureCandidate) commercialFamilyLots++;
  if (commercialLot) {
    commercialLots++;
    const commercialSprite = chooseHouseSprite(spec, legacyCatalog, { commercial: true });
    if (commercialSprite) commercialLegacySprites++;
    else commercialProceduralFallbacks++;
    if (pilotLots.has(lotKey)) commercialProfileLots++;
    if (v3Lots.has(lotKey)) commercialV3Lots++;
  }

  const v3Sprite = commercialLot ? null : chooseMapMatchedCompactaSprite(spec, v3Catalog);
  if (v3Sprite) v3Selected++;

  const sprite = !commercialLot
    ? chooseMapMatchedCompactaProfileSprite(spec, lotKey, catalog)
    : null;
  if (pilotLots.has(lotKey) && !commercialLot && !sprite) {
    pilotMisses.push(lotKey);
  } else if (sprite) {
    pilotSelected++;
    assert.ok(pilotLots.has(lotKey), "Unlisted lot selected profile sprite: " + lotKey);
    assert.ok(atlasFrames.get(sprite.atlasKey)?.[sprite.frameName], "Missing atlas frame: " + lotKey);
    assert.equal(sprite.flipX, false);
    assert.equal(sprite.mirrorLocalX, true);
    assert.ok(sprite.angleErrorDeg <= 0.250001);
    const profileId = catalog.lot_profiles[lotKey];
    selectedByProfile[profileId] = (selectedByProfile[profileId] || 0) + 1;
    expectedResidentialByProfile[profileId] = (expectedResidentialByProfile[profileId] || 0) + 1;
    selectedByAngle.set(sprite.renderAngleDeg, (selectedByAngle.get(sprite.renderAngleDeg) || 0) + 1);
  }

  if (v3Sprite && pilotLots.has(lotKey)) {
    unexpectedPilotMatches.push(lotKey);
  }
}

assert.equal(validSpecs, 1424, "Valid house-spec count changed; review map inventory");
assert.equal(v3Selected, 191, "The V3 selector must resolve all 191 residential V3 lots");
assert.deepEqual(pilotMisses, [], "A listed residential lot failed exact profile selection");
assert.deepEqual(unexpectedPilotMatches, [], "Pilot lots must not be claimed by the V3 selector");
assert.equal(commercialLots, 63, "Mixed-zone commercial exception count changed");
assert.equal(commercialProfileLots, 25, "Expected 25 compacta commercial lots");
assert.equal(commercialV3Lots, 6, "Expected 6 V3 commercial lots");
assert.equal(commercialFamilyLots, 32, "Expected 32 architecture-family commercial lots");
assert.equal(commercialFamilyLots + commercialProfileLots + commercialV3Lots, commercialLots, "Commercial lots must partition across all three sprite families");
assert.equal(commercialLegacySprites + commercialProceduralFallbacks, commercialLots);
assert.equal(pilotSelected, 441, "Profile selector must resolve exactly the 441 residential compacta lots");
assert.equal(pilotSelected + commercialProfileLots, 466, "Compacta inventory must partition into 441 residential + 25 mixed-use commercial lots");
assert.equal(v3Selected + commercialV3Lots, 197, "V3 inventory must partition into 191 residential + 6 mixed-use commercial lots");
assert.deepEqual(selectedByProfile, expectedResidentialByProfile, "Every non-commercial compacta lot should select its exact profile frame");

console.log("compacta profile V1 sprites: OK");
console.log(JSON.stringify({
  validHouseSpecs: validSpecs,
  v3ReservedLots: v3Lots.size,
  v3SelectorMatches: v3Selected,
  pilotProfiles: Object.keys(catalog.profiles).length,
  pilotLots: pilotLots.size,
  pilotSelected,
  commercialLots,
  commercialProfileLots,
  commercialV3Lots,
  commercialFamilyLots,
  commercialLegacySprites,
  commercialProceduralFallbacks,
  residentialFamilyLots: 761 - commercialFamilyLots,
  residentialCompactaLots: pilotSelected,
  residentialV3Lots: v3Selected,
  residentialNewSprites: (761 - commercialFamilyLots) + pilotSelected + v3Selected,
  residentialCoveragePercent: 100 * ((761 - commercialFamilyLots) + pilotSelected + v3Selected) / (1424 - commercialLots),
  mixedUseCommercialLots: commercialLots
}, null, 2));
