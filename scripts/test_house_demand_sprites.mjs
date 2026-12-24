import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chooseDemandArchitectureSprite } from "../src/scenes/houses/demandArchitectureSprites.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.join(ROOT, "public", "assets", "environment", "osm-residential-v1", "catalog.json");
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
assert.equal(catalog.format, "aracatexas-osm-residential-sprites-v1");

const familyEntry = Object.entries(catalog.families || {})
  .find(([, family]) => Object.values(family.frames || {}).some(frame =>
    Number.isFinite(frame.angle_deg) && frame.frame && frame.atlasKey &&
    Array.isArray(frame.origin) && frame.origin.length === 2
  ));
assert.ok(familyEntry, "The Blender demand catalog must contain usable family frames");

const [modelId, family] = familyEntry;
const frame = Object.values(family.frames).find(candidate =>
  Number.isFinite(candidate.angle_deg) && candidate.frame && candidate.atlasKey &&
  Array.isArray(candidate.origin) && candidate.origin.length === 2
);
const angle = frame.angle_deg * Math.PI / 180;
const widthAxis = { x: Math.cos(angle), y: -Math.sin(angle) };
const sign = frame.mirror_local_x ? -1 : 1;
const spec = {
  modelId,
  frame: {
    u: { x: widthAxis.x * sign, y: widthAxis.y * sign },
    v: { x: -Math.sin(angle), y: -Math.cos(angle) }
  }
};

const selected = chooseDemandArchitectureSprite(spec, catalog, () => true);
assert.ok(selected, "A lot HouseSpec with an existing baked angle should select the demand sprite");
assert.equal(selected.modelId, modelId);
assert.equal(selected.frameName, frame.frame);
assert.equal(selected.atlasKey, frame.atlasKey);
assert.equal(selected.phaserScale, catalog.worldPixelScale);
assert.equal(selected.demandBaked, true);
assert.ok(selected.origin.every(Number.isFinite));

const missingTexture = chooseDemandArchitectureSprite(spec, catalog, () => false);
assert.equal(missingTexture, null, "Do not return a sprite whose atlas was not loaded");

const sparseCatalog = {
  worldPixelScale: 0.75,
  families: {
    test_family: {
      frames: {
        a0: {
          angle_deg: 0, mirror_local_x: false, atlasKey: "test",
          frame: "a0", origin: [0.5, 0.9]
        },
        a20: {
          angle_deg: 20, mirror_local_x: false, atlasKey: "test",
          frame: "a20", origin: [0.5, 0.9]
        }
      }
    }
  }
};
const sparseAngle = 10 * Math.PI / 180;
const noNearFrame = chooseDemandArchitectureSprite({
  modelId: "test_family",
  frame: {
    u: { x: Math.cos(sparseAngle), y: -Math.sin(sparseAngle) },
    v: { x: -Math.sin(sparseAngle), y: -Math.cos(sparseAngle) }
  }
}, sparseCatalog, () => true);
assert.equal(noNearFrame, null, "Sparse demand frames must fall back to the full static angle atlas");

console.log("House demand sprites: PASS");
console.log(JSON.stringify({
  family: modelId,
  frame: selected.frameName,
  atlas: selected.atlasKey,
  worldPixelScale: selected.phaserScale
}, null, 2));
