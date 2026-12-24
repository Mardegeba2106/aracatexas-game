import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { buildRoadSegments } from "../src/scenes/lotWalls.js";
import { computeWallOwnership, OWNERSHIP_TOL_M } from "./compute_wall_ownership.mjs";

const user = process.env.USERPROFILE;
const base = path.join(user, "Downloads", "Aracatuba-OSM-2026-12-23");
const stageData = path.join(base, "game_package_unoptimized", "_pipeline", "public", "data");
const candidate = path.join(process.env.TEMP, "aracatexas-game-osm-test-2026-12-23");
const candidateData = path.join(candidate, "public", "data");
const mapPath = path.join(stageData, "map.json");
const mapBytes = fs.readFileSync(mapPath);
const map = JSON.parse(mapBytes.toString("utf8"));
const sha = (data) => crypto.createHash("sha256").update(data).digest("hex");
const mapHash = sha(mapBytes).slice(0, 16);

console.log("MAP", {
  lots: map.lots.length, roads: map.roads.length, blocks: map.blocks.length,
  buildings: map.buildings.length, mapVersion: map.map_version, sourceHash: mapHash
});

const roadIndex = map.roads.map((r) => ({
  id: r.id, name: r.name || "", highway: r.highway || "",
  width_m: r.width_m || 7, lines: r.lines || []
})).sort((a, b) => String(a.id).localeCompare(String(b.id)));
fs.writeFileSync(path.join(stageData, "roads-index.json"), JSON.stringify(roadIndex));
console.log("ROAD_INDEX_WRITTEN", roadIndex.length);

const roadSegs = buildRoadSegments(roadIndex);
const rings = new Map();
for (const lot of map.lots) {
  const first = lot.polygons && lot.polygons[0];
  if (first && first.length && lot.id != null) rings.set(String(lot.id) + ":0", first);
}
console.log("OWNERSHIP_INPUT", { lotRings: rings.size, roadSegments: roadSegs.length });

const result = computeWallOwnership(map.lots, rings, roadSegs);
const skipsObject = Object.fromEntries(
  [...result.skips.entries()].sort(([a], [b]) => String(a).localeCompare(String(b)))
);
let skipMeters = 0;
for (const list of result.skips.values()) {
  for (const pair of list) skipMeters += Math.hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
}
const ownership = {
  version: 1, source_map_hash: mapHash, tolerance_m: OWNERSHIP_TOL_M,
  lots_with_wall: result.plans.size, skips: skipsObject
};
const ownershipPath = path.join(stageData, "wall-ownership.json");
const ownershipBytes = Buffer.from(JSON.stringify(ownership));
fs.writeFileSync(ownershipPath, ownershipBytes);
console.log("OWNERSHIP_READY", {
  lotsWithWall: result.plans.size, lotsGivingSegments: result.skips.size,
  skippedSegments: [...result.skips.values()].reduce((n, v) => n + v.length, 0),
  skipMeters: Math.round(skipMeters)
});

const chunkDir = path.join(stageData, "chunks");
const chunkFiles = fs.readdirSync(chunkDir).filter((name) => name.endsWith(".json"));
let touchedChunks = 0, touchedLots = 0, chunkBytes = 0;
const started = Date.now();

for (let i = 0; i < chunkFiles.length; i++) {
  const file = path.join(chunkDir, chunkFiles[i]);
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  let changed = false;
  for (const lot of data.lots || []) {
    const skip = skipsObject[lot.id];
    if (skip) {
      lot.wall_skip = skip;
      changed = true;
      touchedLots++;
    } else if (Object.prototype.hasOwnProperty.call(lot, "wall_skip")) {
      delete lot.wall_skip;
      changed = true;
    }
  }
  if (changed) {
    const encoded = JSON.stringify(data);
    fs.writeFileSync(file, encoded, "utf8");
    chunkBytes += Buffer.byteLength(encoded);
    touchedChunks++;
  }
  if ((i + 1) % 10000 === 0) {
    console.log("PATCH_PROGRESS " + (i + 1) + "/" + chunkFiles.length + " chunks; touched=" + touchedChunks);
  }
}
console.log("CHUNK_WALL_SKIP_PROPAGATION", {
  totalChunks: chunkFiles.length, touchedChunks, lotsWithCopiedSkipEntries: touchedLots,
  rewrittenBytes: chunkBytes, seconds: Math.round((Date.now() - started) / 1000)
});

const manifestPath = path.join(stageData, "world-manifest.json");
const worldManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const splitScript = fs.readFileSync(path.join(candidate, "scripts", "split_map_chunks.py"));
worldManifest.cache_version = sha(Buffer.concat([mapBytes, ownershipBytes, splitScript])).slice(0, 16);
fs.writeFileSync(manifestPath, JSON.stringify(worldManifest));
console.log("MANIFEST_UPDATED", {
  mapVersion: worldManifest.map_version, sourceMapHash: worldManifest.source_map_hash,
  cacheVersion: worldManifest.cache_version, manifestChunks: worldManifest.chunks.length,
  filesOnDisk: chunkFiles.length
});

const sidecar = {
  format: "aracatexas-worldbuilder-residential-v1",
  map_version: map.map_version || worldManifest.map_version,
  world_model: null, generated_buildings: [], properties: [],
  counts: { generated_buildings: 0, properties: 0, components: 0 },
  note: "Teste de escala usando geração residencial do runtime Game; sem casas pré-calculadas pelo World Builder."
};
fs.writeFileSync(path.join(stageData, "worldbuilder-residential.json"), JSON.stringify(sidecar));

for (const name of ["map.json", "world-manifest.json", "minimap.json", "roads-index.json", "wall-ownership.json", "worldbuilder-residential.json"]) {
  fs.copyFileSync(path.join(stageData, name), path.join(candidateData, name));
}
const destChunks = path.join(candidateData, "chunks");
if (fs.existsSync(destChunks)) fs.rmSync(destChunks, { recursive: true, force: true });
fs.renameSync(chunkDir, destChunks);

const checkFiles = fs.readdirSync(destChunks).filter((name) => name.endsWith(".json"));
if (checkFiles.length !== worldManifest.chunks.length) {
  throw new Error("Manifest/chunk mismatch: manifest=" + worldManifest.chunks.length + ", files=" + checkFiles.length);
}
const checkOwnership = JSON.parse(fs.readFileSync(path.join(candidateData, "wall-ownership.json"), "utf8"));
if (checkOwnership.source_map_hash !== mapHash) throw new Error("Ownership hash does not match map.json");
const checkRoads = JSON.parse(fs.readFileSync(path.join(candidateData, "roads-index.json"), "utf8"));
if (checkRoads.length !== map.roads.length) throw new Error("Road index count mismatch");
const sampleName = checkFiles[Math.floor(checkFiles.length / 2)];
const checkSample = JSON.parse(fs.readFileSync(path.join(destChunks, sampleName), "utf8"));

const report = {
  status: "candidate_game_data_prepared",
  source_map: mapPath, candidate_game: candidate,
  counts: {
    blocks: map.blocks.length, lots: map.lots.length, buildings: map.buildings.length,
    roads: map.roads.length, trees: map.trees.length, chunks: checkFiles.length,
    roads_index: checkRoads.length, lots_with_wall: ownership.lots_with_wall,
    lots_giving_segments: Object.keys(skipsObject).length, chunks_with_wall_skip: touchedChunks
  },
  bytes: {
    map: fs.statSync(path.join(candidateData, "map.json")).size,
    roads_index: fs.statSync(path.join(candidateData, "roads-index.json")).size,
    minimap: fs.statSync(path.join(candidateData, "minimap.json")).size
  },
  map_sha256: sha(fs.readFileSync(path.join(candidateData, "map.json"))),
  wall_ownership_sha256: sha(fs.readFileSync(path.join(candidateData, "wall-ownership.json"))),
  world_manifest: {
    map_version: worldManifest.map_version, source_map_hash: worldManifest.source_map_hash,
    cache_version: worldManifest.cache_version
  },
  sample_chunk_keys: Object.keys(checkSample),
  note: "Teste isolado. O mapa ativo e o repositório original não foram alterados."
};
fs.writeFileSync(path.join(base, "candidate_game_test_report.json"), JSON.stringify(report, null, 2));
console.log("CANDIDATE_DATA_READY", JSON.stringify(report, null, 2));
