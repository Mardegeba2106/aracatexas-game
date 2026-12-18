import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildRoadSegments, planLotWall, PPM } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { hashString } from "../src/scenes/houses/houseRng.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "public", "data");
const mapPath = path.join(DATA, "map.json");
const mapRaw = fs.readFileSync(mapPath);
const map = JSON.parse(mapRaw.toString("utf8"));
const migration = JSON.parse(fs.readFileSync(
  path.join(ROOT, "reports", "residentialized_store_lots_v1.json"), "utf8"
));
const manifest = JSON.parse(fs.readFileSync(path.join(DATA, "world-manifest.json"), "utf8"));
const ownershipBytes = fs.readFileSync(path.join(DATA, "wall-ownership.json"));
const expectedMapHash = crypto.createHash("sha256")
  .update(Buffer.concat([mapRaw, ownershipBytes])).digest("hex").slice(0, 16);

assert.equal(migration.changed_lots, 63);
assert.equal(manifest.source_map_hash, expectedMapHash, "Manifest must match map + wall ownership.");
assert.equal(manifest.chunks.length, manifest.chunk_count);

const migratedIds = new Set(migration.lot_ids);
assert.equal(migratedIds.size, 63);
const lotById = new Map(map.lots.map(lot => [lot.id, lot]));
for (const id of migratedIds) {
  assert.equal(lotById.get(id)?.zone, "residential", "Migrated map lot is not residential: " + id);
}

const roads = buildRoadSegments(JSON.parse(
  fs.readFileSync(path.join(DATA, "roads-index.json"), "utf8")
));
let validHouseSpecs = 0;
let mixedStoreCandidates = 0;
const zoneCounts = { residential: 0, mixed: 0, other: 0 };

for (const lot of map.lots) {
  if (lot.zone === "residential") zoneCounts.residential++;
  else if (lot.zone === "mixed") zoneCounts.mixed++;
  else zoneCounts.other++;

  for (let index = 0; index < (lot.polygons || []).length; index++) {
    const ring = lot.polygons[index]?.[0];
    if (!ring || ring.length < 4) continue;
    const ringPx = ring.map(([x, y]) => ({ x: x * PPM, y: -y * PPM }));
    const plan = lot.wall_policy === "none" ? null : planLotWall(ringPx, {
      roadSegs: roads,
      seed: hashString(lot.id),
      blockSeed: hashString(lot.block_id || "")
    });
    const result = buildHouseSpec({
      lotKey: lot.id + ":" + index,
      lotKind: lot.lot_kind ?? "regular",
      plan
    });
    if (!result.ok) continue;
    validHouseSpecs++;
    if (lot.zone === "mixed" && result.spec.seed % 6 === 0) mixedStoreCandidates++;
  }
}
assert.equal(validHouseSpecs, 1424);
assert.equal(mixedStoreCandidates, 0, "The old mixed-zone storefront renderer must no longer select any lot.");
assert.equal(zoneCounts.mixed, 801, "Only the 63 selected mixed lots should have changed.");
assert.equal(zoneCounts.residential, 1377);

let chunkFiles = 0;
let chunkCopies = 0;
const chunkSeen = new Set();
for (const file of fs.readdirSync(path.join(DATA, "chunks")).filter(name => name.endsWith(".json"))) {
  chunkFiles++;
  const chunk = JSON.parse(fs.readFileSync(path.join(DATA, "chunks", file), "utf8"));
  for (const lot of chunk.lots || []) {
    if (!migratedIds.has(lot.id)) continue;
    assert.equal(lot.zone, "residential", "Chunk copy was not updated: " + lot.id + " in " + file);
    chunkCopies++;
    chunkSeen.add(lot.id);
  }
}
assert.equal(chunkFiles, manifest.chunk_count);
assert.equal(chunkSeen.size, 63);
assert.ok(chunkCopies >= 63);

console.log("residentialized storefront lots: OK");
console.log(JSON.stringify({
  migratedStoreLots: migratedIds.size,
  chunkCopiesUpdated: chunkCopies,
  chunks: chunkFiles,
  validHouseSpecs: validHouseSpecs,
  remainingMixedStoreCandidates: mixedStoreCandidates,
  zoneCounts
}, null, 2));
