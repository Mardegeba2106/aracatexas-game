import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PPM, buildRoadSegments, planLotWall } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/houseSpec.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { ARCHITECTURE_FAMILY_IDS } from "../src/scenes/houses/architectureFamilySprites.js";

const GAME_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(GAME_ROOT, "public", "data");
const FACTORY_ROOT = "C:/Users/guilh/Desktop/casa 3d/Aracatexas-Sprite-Factory-v2";
const LIBRARY_ROOT = path.join(FACTORY_ROOT, "architecture_library", "v1");
const MANIFEST = JSON.parse(fs.readFileSync(
  path.join(LIBRARY_ROOT, "reports", "architecture_library_manifest.json"), "utf8"
));
const MANIFEST_BY_ID = new Map(MANIFEST.models.map(model => [model.asset_id, model]));
const V3_CATALOG = JSON.parse(fs.readFileSync(
  path.join(GAME_ROOT, "public", "assets", "environment", "compacta-matched-v3", "catalog.json"), "utf8"
));
const V3_LOTS = new Set(
  Object.values(V3_CATALOG.variants || {}).flatMap(variant => variant.lot_keys || [])
);
const FAMILY_IDS = new Set(ARCHITECTURE_FAMILY_IDS);
const angleStepDeg = 0.5;

const normalizeDegrees = value => ((value % 360) + 360) % 360;
const toPx = ring => ring.map(point => ({ x: point[0] * PPM, y: -point[1] * PPM }));
const hash = value => hashString(String(value));

const roads = buildRoadSegments(JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, "roads-index.json"), "utf8")
));
const lots = new Map();
for (const file of fs.readdirSync(path.join(DATA_DIR, "chunks")).filter(name => name.endsWith(".json"))) {
  const chunk = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "chunks", file), "utf8"));
  for (const lot of chunk.lots || []) {
    const add = (polygonIndex, rings) => {
      if (rings?.length === 1) {
        lots.set(String(lot.id) + ":" + String(polygonIndex), { lot, ring: toPx(rings[0]) });
      }
    };
    for (const source of lot.source_polygons || []) add(source.index, source.rings);
    if (lot.chunk_clipped === true) {
      const full = new Set(lot.full_polygon_indices || []);
      const indices = lot.polygon_indices || lot.polygons.map((_, index) => index);
      lot.polygons.forEach((polygon, index) => {
        const polygonIndex = indices[index] ?? index;
        if (full.has(polygonIndex)) add(polygonIndex, polygon);
      });
    } else {
      lot.polygons.forEach((polygon, index) => add(index, [polygon]));
    }
  }
}

const families = Object.fromEntries(ARCHITECTURE_FAMILY_IDS.map(id => [id, {
  asset_id: id,
  blend_file: MANIFEST_BY_ID.get(id)?.blend_file,
  dimensions_m: MANIFEST_BY_ID.get(id)?.dimensions_m,
  visual_envelope_m: MANIFEST_BY_ID.get(id)?.visual_envelope_m || null,
  lot_fit_reference_m: MANIFEST_BY_ID.get(id)?.lot_fit_reference_m || null,
  candidate_lots: 0,
  variants: new Map()
}]));

let validSpecs = 0;
let pinnedV3Specs = 0;
const skipped = {};
for (const [lotKey, entry] of lots) {
  const lot = entry.lot;
  const ring = entry.ring;
  const plan = lot.wall_policy === "none" ? null : planLotWall(ring, {
    roadSegs: roads,
    seed: hash(lot.id),
    blockSeed: hash(lot.block_id || "")
  });
  const result = buildHouseSpec({
    lotKey,
    lotKind: lot.lot_kind ?? "regular",
    plan,
    modelId: V3_LOTS.has(lotKey) ? "popular_compacta" : null
  });
  if (!result.ok) {
    skipped[result.reason] = (skipped[result.reason] || 0) + 1;
    continue;
  }
  validSpecs++;
  if (V3_LOTS.has(lotKey)) {
    pinnedV3Specs++;
    continue;
  }
  const spec = result.spec;
  if (!FAMILY_IDS.has(spec.modelId)) continue;

  const rawAngle = normalizeDegrees(
    Math.atan2(-spec.frame.v.x, -spec.frame.v.y) * 180 / Math.PI
  );
  const renderAngleDeg = normalizeDegrees(Math.round(rawAngle / angleStepDeg) * angleStepDeg);
  const angleErrorDeg = Math.min(
    Math.abs(rawAngle - renderAngleDeg),
    360 - Math.abs(rawAngle - renderAngleDeg)
  );
  const radians = renderAngleDeg * Math.PI / 180;
  const modelWidthAxis = { x: Math.cos(radians), y: -Math.sin(radians) };
  const directionDot = spec.frame.u.x * modelWidthAxis.x + spec.frame.u.y * modelWidthAxis.y;
  if (Math.abs(directionDot) < 0.99) {
    skipped.orientation_mismatch = (skipped.orientation_mismatch || 0) + 1;
    continue;
  }
  const mirrorLocalX = directionDot < 0;
  const angleTenths = Math.round(renderAngleDeg * 10) % 3600;
  const mirrorToken = mirrorLocalX ? "mx" : "nx";
  const frameName = spec.modelId + "_a" + String(angleTenths).padStart(4, "0") + "_" + mirrorToken;
  const family = families[spec.modelId];
  if (!family.blend_file) throw new Error("Missing Blender model mapping for " + spec.modelId);
  family.candidate_lots++;
  let variant = family.variants.get(frameName);
  if (!variant) {
    variant = {
      frame_id: frameName,
      angle_deg: renderAngleDeg,
      angle_tenths: angleTenths,
      mirror_local_x: mirrorLocalX,
      max_angle_error_deg: 0,
      lot_count: 0,
      lot_keys: []
    };
    family.variants.set(frameName, variant);
  }
  variant.max_angle_error_deg = Math.max(variant.max_angle_error_deg, angleErrorDeg);
  variant.lot_count++;
  variant.lot_keys.push(lotKey);
}

const outputFamilies = {};
let totalVariants = 0;
let totalFamilyLots = 0;
for (const [familyId, family] of Object.entries(families)) {
  const variants = [...family.variants.values()].sort((a, b) => a.angle_tenths - b.angle_tenths);
  totalVariants += variants.length;
  totalFamilyLots += family.candidate_lots;
  outputFamilies[familyId] = {
    asset_id: family.asset_id,
    blend_file: family.blend_file,
    dimensions_m: family.dimensions_m,
    visual_envelope_m: family.visual_envelope_m,
    lot_fit_reference_m: family.lot_fit_reference_m,
    candidate_lots: family.candidate_lots,
    variants,
    unique_angles: variants.map(variant => variant.angle_deg)
  };
}

const demand = {
  schema: "aracatexas.blender-angle-demand",
  schema_version: 1,
  status: "MAP_DEMAND_ONLY_RENDER_EXACT_USED_ANGLES",
  source: "Current game HouseSpec and map chunk lot polygons",
  generated_at: new Date().toISOString(),
  angle_step_deg: angleStepDeg,
  max_quantization_error_deg: angleStepDeg / 2,
  camera: {
    fixed: true,
    resolution: [768, 768],
    ortho_scale_m: 24,
    elevation_deg: 45,
    vertical_compensation: Math.SQRT2,
    game_pixels_per_metre: 16,
    samples: 16
  },
  map: {
    lot_polygons: lots.size,
    valid_house_specs: validSpecs,
    pinned_legacy_v3_specs: pinnedV3Specs,
    new_family_lots: totalFamilyLots,
    unique_family_angle_variants: totalVariants,
    skipped
  },
  families: outputFamilies
};

const out = path.join(LIBRARY_ROOT, "configs", "map-angle-demand-v1.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(demand, null, 2), "utf8");

console.log(JSON.stringify({
  output: out,
  lotPolygons: lots.size,
  validHouseSpecs: validSpecs,
  pinnedLegacyV3Specs: pinnedV3Specs,
  newFamilyLots: totalFamilyLots,
  uniqueFamilyAngleVariants: totalVariants,
  byFamily: Object.fromEntries(Object.entries(outputFamilies).map(([id, family]) => [
    id,
    {
      lots: family.candidate_lots,
      uniqueAngles: family.variants.length,
      angles: family.unique_angles
    }
  ])),
  skipped
}, null, 2));
