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
const MAP_PATH = path.join(DATA, "map.json");
const REPORT_PATH = path.join(ROOT, "reports", "residentialized_store_lots_v1.json");
const BACKUP_DIR = path.join(ROOT, "backups", "residentialize-store-lots-v1");
const APPLY = process.argv.includes("--apply");

function findObjectEnd(source, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return i + 1;
  }
  throw new Error("Unclosed JSON object while patching lot.");
}

function replaceLotZone(source, lotId) {
  const token = '"id":' + JSON.stringify(lotId);
  const idAt = source.indexOf(token);
  if (idAt < 0) throw new Error("Lot not found in map.json: " + lotId);
  if (source.indexOf(token, idAt + token.length) >= 0) {
    throw new Error("Lot id appears more than once in map.json: " + lotId);
  }
  const start = source.lastIndexOf("{", idAt);
  if (start < 0) throw new Error("Lot object start not found: " + lotId);
  const end = findObjectEnd(source, start);
  const objectText = source.slice(start, end);
  const parsed = JSON.parse(objectText);
  assert.equal(parsed.id, lotId);
  assert.equal(parsed.zone, "mixed", "Expected a mixed-use lot before migration: " + lotId);
  const zoneToken = '"zone":"mixed"';
  const zoneAt = objectText.indexOf(zoneToken);
  if (zoneAt < 0 || objectText.indexOf(zoneToken, zoneAt + 1) >= 0) {
    throw new Error("Expected exactly one mixed zone field in lot: " + lotId);
  }
  const patched = objectText.slice(0, zoneAt) +
    '"zone":"residential"' +
    objectText.slice(zoneAt + zoneToken.length);
  return source.slice(0, start) + patched + source.slice(end);
}

const mapRaw = fs.readFileSync(MAP_PATH, "utf8");
const map = JSON.parse(mapRaw);
const roads = buildRoadSegments(
  JSON.parse(fs.readFileSync(path.join(DATA, "roads-index.json"), "utf8"))
);

const selected = [];
const modelCounts = {};
let validSpecs = 0;
let mixedStoreCandidates = 0;

for (const lot of map.lots || []) {
  for (let polygonIndex = 0; polygonIndex < (lot.polygons || []).length; polygonIndex++) {
    const ring = lot.polygons[polygonIndex]?.[0];
    if (!ring || ring.length < 4) continue;
    const ringPx = ring.map(([x, y]) => ({ x: x * PPM, y: -y * PPM }));
    const plan = lot.wall_policy === "none" ? null : planLotWall(ringPx, {
      roadSegs: roads,
      seed: hashString(lot.id),
      blockSeed: hashString(lot.block_id || "")
    });
    const lotKey = lot.id + ":" + polygonIndex;
    const result = buildHouseSpec({
      lotKey,
      lotKind: lot.lot_kind ?? "regular",
      plan,
      modelId: null
    });
    if (!result.ok) continue;
    validSpecs++;
    if (lot.zone !== "mixed" || result.spec.seed % 6 !== 0) continue;
    mixedStoreCandidates++;
    selected.push({
      id: lot.id,
      lotKey,
      blockId: lot.block_id,
      areaM2: lot.area_m2,
      modelId: result.spec.modelId,
      seed: result.spec.seed
    });
    modelCounts[result.spec.modelId] = (modelCounts[result.spec.modelId] || 0) + 1;
  }
}

assert.equal(validSpecs, 1424, "Valid house inventory changed; review before migration.");
if (mixedStoreCandidates === 0 && fs.existsSync(REPORT_PATH)) {
  const previous = JSON.parse(fs.readFileSync(REPORT_PATH, "utf8"));
  if (previous.changed_lots === 63) {
    for (const id of previous.lot_ids) {
      const lot = map.lots.find(item => item.id === id);
      assert.equal(lot?.zone, "residential", "Previously migrated lot reverted: " + id);
    }
    console.log("Already applied: all 63 former storefront lots remain residential.");
    process.exit(0);
  }
}
assert.equal(mixedStoreCandidates, 63, "Expected exactly the 63 currently rendered storefront lots.");
assert.equal(new Set(selected.map(item => item.id)).size, selected.length,
  "This migration expects one valid house polygon per selected lot.");
assert.equal(selected.filter(item => item.modelId === "popular_compacta").length, 25);
assert.equal(selected.filter(item => item.modelId === "popular_varanda" ||
  item.modelId === "geminada_lote_estreito" ||
  item.modelId === "tradicional_varanda" ||
  item.modelId === "casa_ampla_varanda" ||
  item.modelId === "sobrado_popular" ||
  item.modelId === "terrea_contemporanea").length, 38);

const report = {
  schema: "aracatexas.store-lot-residential-migration",
  version: 1,
  changed_lots: selected.length,
  valid_house_specs_before: validSpecs,
  model_counts: modelCounts,
  lot_ids: selected.map(item => item.id).sort(),
  lot_details: selected
};

console.log(JSON.stringify({
  mode: APPLY ? "APPLY" : "DRY_RUN",
  lots_to_convert: selected.length,
  valid_house_specs: validSpecs,
  model_counts: modelCounts,
  map_json_bytes: Buffer.byteLength(mapRaw)
}, null, 2));

if (!APPLY) {
  console.log("Dry run only. Run with --apply to change map.json.");
  process.exit(0);
}

fs.mkdirSync(BACKUP_DIR, { recursive: true });
for (const name of ["map.json", "world-manifest.json", "wall-ownership.json"]) {
  const file = path.join(DATA, name);
  if (fs.existsSync(file)) {
    const backup = path.join(BACKUP_DIR, name + ".before");
    if (!fs.existsSync(backup)) fs.copyFileSync(file, backup);
  }
}

let patched = mapRaw;
for (const item of selected) patched = replaceLotZone(patched, item.id);

const verified = JSON.parse(patched);
const byId = new Map(verified.lots.map(lot => [lot.id, lot]));
for (const item of selected) {
  assert.equal(byId.get(item.id)?.zone, "residential", "Lot zone was not updated: " + item.id);
}

const beforeHash = crypto.createHash("sha256").update(mapRaw).digest("hex");
const afterHash = crypto.createHash("sha256").update(patched).digest("hex");
fs.writeFileSync(MAP_PATH, patched, "utf8");
fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
fs.writeFileSync(REPORT_PATH, JSON.stringify({
  ...report,
  before_map_sha256: beforeHash,
  after_map_sha256: afterHash,
  note: "Only the 63 lots selected by the old mixed-zone storefront rule were changed. Block zones and all other mixed-use lots were preserved."
}, null, 2) + "\n", "utf8");

console.log(JSON.stringify({
  status: "MAP_UPDATED",
  lotsConverted: selected.length,
  mixedStoreCandidates: mixedStoreCandidates,
  newMapSha256: afterHash,
  report: path.relative(ROOT, REPORT_PATH),
  backups: path.relative(ROOT, BACKUP_DIR)
}, null, 2));
