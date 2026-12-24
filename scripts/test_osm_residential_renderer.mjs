import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OSMResidentialRenderer from "../src/scenes/houses/OSMResidentialRenderer.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetRoot = path.join(ROOT, "public", "assets", "environment");
const catalog = JSON.parse(fs.readFileSync(
  path.join(assetRoot, "architecture-families-v1", "candidate_sprite_catalog.json"), "utf8"
));
let validatedFrames = 0;

for (const [familyId, family] of Object.entries(catalog.families)) {
  const pages = Array.isArray(family.atlases) ? family.atlases : [family.atlas];
  const framePages = new Map();
  for (const page of pages) {
    assert.ok(page.size[0] <= 4096 && page.size[1] <= 4096,
      "Atlas page exceeds GPU-safe dimensions: " + familyId + "/" + page.key);
    const atlas = JSON.parse(fs.readFileSync(path.join(ROOT, "public", page.json), "utf8"));
    assert.equal(Object.keys(atlas.frames || {}).length, page.frame_count);
    for (const frameName of Object.keys(atlas.frames || {})) framePages.set(frameName, page.key);
  }
  for (const frame of Object.values(family.frames || {})) {
    assert.ok(framePages.has(frame.frame), "Frame absent from runtime atlas: " + familyId + "/" + frame.frame);
    assert.equal(frame.atlas_key, framePages.get(frame.frame));
    assert.ok(frame.origin.every(Number.isFinite));
    validatedFrames++;
  }
}
assert.equal(validatedFrames, Object.values(catalog.families)
  .reduce((sum, family) => sum + Object.keys(family.frames || {}).length, 0),
  "All Blender frames must be addressable across atlas pages");

function makeGraphics(scene) {
  return {
    type: "Graphics", scene, depth: 31,
    setDepth(v) { this.depth = v; return this; },
    fillStyle() { return this; },
    fillPoints() { return this; }
  };
}
function makeImage(scene, x, y, key, frame) {
  return {
    type: "Image", scene, x, y, key, frame, depth: 31,
    setOrigin(x, y) { this.origin = [x, y]; return this; },
    setScale(v) { this.scale = v; return this; },
    setFlipX(v) { this.flipX = v; return this; },
    setRotation(v) { this.rotation = v; return this; },
    setDepth(v) { this.depth = v; return this; },
    getBounds() { return { x: this.x - 120, y: this.y - 140, width: 240, height: 280 }; }
  };
}

const images = [];
const scene = {
  cache: { json: { get: key => key === "architecture-family-v1-catalog" ? catalog : null } },
  textures: { exists: key => key.startsWith("architecture-family-v1-") },
  add: {
    graphics() { return makeGraphics(scene); },
    image(x, y, key, frame) {
      const result = makeImage(scene, x, y, key, frame);
      images.push(result);
      return result;
    }
  }
};
const manager = {
  scene,
  staticRenderCacheDirty: false,
  modRendered: () => true,
  addWorldObject(chunk, object, layer) {
    object.__lodLayer = layer;
    chunk.objects.push(object);
    return object;
  }
};
const renderer = new OSMResidentialRenderer(manager);
const chunk = { objects: [] };
const rect = { minX: -512, minY: -512, maxX: 512, maxY: 512 };
const outer = [
  { x: 0, y: 0 }, { x: 160, y: 0 },
  { x: 160, y: 192 }, { x: 0, y: 192 },
  { x: 0, y: 0 }
];
const record = {
  editorHidden: [],
  roads: [{ lines: [[{ x: -200, y: 250 }, { x: 350, y: 250 }]] }],
  lots: [{
    feature: { id: "lot-house-test", chunk_clipped: true },
    polygons: [],
    polygonIndices: [],
    fullPolygonIndices: new Set(),
    sourcePolygons: new Map([[2, [outer]]])
  }],
  buildings: [
    { feature: { id: "osm-house-test", building_type: "house", building_levels: 1 }, polygons: [[outer]] },
    { feature: { id: "osm-apartment-test", building_type: "apartments" }, polygons: [[outer]] }
  ]
};

renderer.drawChunk(chunk, record, rect);
assert.equal(images.length, 1, "Only the detached house should use the house-family sprite library");
assert.equal(chunk.osmResidentialCount, 1);
assert.equal(images[0].type, "Image");
assert.ok(images[0].key.startsWith("architecture-family-v1-"));
assert.ok(images[0].frame);
assert.ok(Number.isFinite(images[0].rotation));
assert.ok(images[0].scale >= 0.72 && images[0].scale <= 1.35);
assert.equal(images[0].__staticRenderCacheGroup, "residential-buildings");
assert.equal(images[0].__lodLayer, "houseBody");
assert.ok(chunk.objects.some(object => object.type === "Graphics" && object.__lodLayer === "houseFar"));
assert.equal(manager.staticRenderCacheDirty, true);
assert.equal(renderer.stats.spritesDrawn, 1);
assert.equal(renderer.stats.skippedType, 1);
assert.ok(record.osmOccupiedLotKeys instanceof Set);
assert.ok(record.osmOccupiedLotKeys.has("lot-house-test:2"),
  "A real OSM house must reserve the containing lot using its original polygon index");

const outsideChunk = { objects: [] };
renderer.drawChunk(outsideChunk, {
  editorHidden: [],
  roads: record.roads,
  buildings: record.buildings.slice(0, 1)
}, { minX: 512, minY: 512, maxX: 1024, maxY: 1024 });
assert.equal(outsideChunk.objects.length, 0, "Adjacent chunks must not duplicate the complete house sprite");

console.log("OSM residential 3D renderer: PASS");
console.log(JSON.stringify({
  validatedAtlasFrames: validatedFrames,
  renderedHouseSprites: renderer.stats.spritesDrawn,
  skippedNonHouseBuildings: renderer.stats.skippedType,
  renderCacheGroup: "residential-buildings",
  lodLayer: "houseBody"
}, null, 2));
