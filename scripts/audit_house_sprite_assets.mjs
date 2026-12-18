import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV = path.join(ROOT, "public", "assets", "environment");
const DIST_ENV = path.join(ROOT, "dist", "assets", "environment");
const sceneSource = fs.readFileSync(path.join(ROOT, "src", "scenes", "WorldScene.js"), "utf8");
const rendererSource = fs.readFileSync(path.join(ROOT, "src", "scenes", "houses", "HouseRenderer.js"), "utf8");

function auditAtlases(baseDir, registry) {
  let frames = 0;
  const errors = [];
  for (const [key, entry] of Object.entries(registry)) {
    const png = path.join(baseDir, entry.png);
    const json = path.join(baseDir, entry.json);
    if (!fs.existsSync(png)) errors.push(key + ": missing PNG " + entry.png);
    if (!fs.existsSync(json)) errors.push(key + ": missing JSON " + entry.json);
    if (!fs.existsSync(json)) continue;
    const atlas = JSON.parse(fs.readFileSync(json, "utf8"));
    const count = Object.keys(atlas.frames || {}).length;
    frames += count;
    if (entry.frames != null && entry.frames !== count) errors.push(key + ": frame count mismatch");
  }
  return { frames, errors };
}

const compactaDir = path.join(ENV, "compacta-profiles-v1");
const compacta = JSON.parse(fs.readFileSync(path.join(compactaDir, "catalog.json"), "utf8"));
const compactaAtlasMeta = auditAtlases(compactaDir, compacta.atlases);
assert.equal(compacta.version, 4);
assert.equal(compacta.profile_count, 199);
assert.equal(Object.keys(compacta.profiles).length, 199);
assert.equal(Object.keys(compacta.lot_profiles).length, 466);
assert.equal(compactaAtlasMeta.frames, 428);
assert.deepEqual(compactaAtlasMeta.errors, []);
for (const [profileId, profile] of Object.entries(compacta.profiles)) {
  assert.equal(profile.profile_id, profileId);
  for (const [frameName, variant] of Object.entries(profile.variants)) {
    assert.ok(compacta.atlases[variant.atlas_key]);
    const atlasMeta = JSON.parse(fs.readFileSync(path.join(compactaDir, compacta.atlases[variant.atlas_key].json), "utf8"));
    assert.ok(atlasMeta.frames[frameName], "Missing compacta atlas frame " + frameName);
  }
}

const v3Dir = path.join(ENV, "compacta-matched-v3");
const v3 = JSON.parse(fs.readFileSync(path.join(v3Dir, "catalog.json"), "utf8"));
const v3AtlasRegistry = {};
for (const entry of Object.values(v3.atlases)) {
  v3AtlasRegistry[entry.key] = {
    png: entry.png,
    json: entry.json
  };
}
const v3AtlasMeta = auditAtlases(v3Dir, v3AtlasRegistry);
assert.equal(Object.keys(v3.variants).length, 159);
assert.equal(new Set(Object.values(v3.variants).map(v => v.model_id)).size, 22);
assert.deepEqual(v3AtlasMeta.errors, []);
assert.equal(v3AtlasMeta.frames, 159);
for (const [frameName, variant] of Object.entries(v3.variants)) {
  const entry = v3.atlases[Object.keys(v3.atlases).find(k => v3.atlases[k].key === variant.atlas_key)];
  assert.ok(entry, "Missing V3 atlas key " + variant.atlas_key);
  const atlas = JSON.parse(fs.readFileSync(path.join(v3Dir, entry.json), "utf8"));
  assert.ok(atlas.frames[frameName], "Missing V3 atlas frame " + frameName);
}

for (let i = 0; i < 9; i++) {
  const suffix = String(i).padStart(2, "0");
  assert.ok(sceneSource.includes("compacta-profile-v1-batch-"));
  assert.ok(fs.existsSync(path.join(DIST_ENV, "compacta-profiles-v1", "compacta_batch_v1_" + suffix + ".png")));
}
for (let i = 0; i < 4; i++) {
  const name = "compacta_match_v3_angle_q" + i;
  assert.ok(fs.existsSync(path.join(DIST_ENV, "compacta-matched-v3", name + ".png")));
}

assert.ok(rendererSource.includes("chooseMapMatchedCompactaProfileSprite"));
assert.ok(rendererSource.includes("chooseMapMatchedCompactaSprite"));
assert.ok(rendererSource.includes("chooseArchitectureFamilySprite"));

console.log(JSON.stringify({
  status: "PASS",
  compactaProfiles: Object.keys(compacta.profiles).length,
  compactaLots: Object.keys(compacta.lot_profiles).length,
  compactaFrames: compactaAtlasMeta.frames,
  compactaAtlases: Object.keys(compacta.atlases).length,
  v3Models: new Set(Object.values(v3.variants).map(v => v.model_id)).size,
  v3Frames: Object.keys(v3.variants).length,
  v3Lots: 197,
  v3Atlases: Object.keys(v3AtlasRegistry).length,
  newBatchAssetsInDist: 9,
  refreshedV3AssetsInDist: 4
}, null, 2));
