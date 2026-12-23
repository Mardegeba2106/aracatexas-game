import { HOUSE_MODELS } from "./houseModels.js";
import { convexHull, toLocal, toWorld } from "./houseGeometry.js";

const finite = value => Number.isFinite(Number(value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Adapt one World Builder v3 house footprint to the Game HouseSpec contract.
 * Unsafe geometry returns a reason so the original renderer can remain in control.
 */
export function applyBuilderResidentialSpec(baseSpec, residential, pixelsPerMeter = 16) {
  const house = residential?.house;
  if (!baseSpec?.frame || !house || !HOUSE_MODELS[house.model_id]) {
    return { ok: false, reason: "unsupported_model_or_spec" };
  }

  const rawRing = house.footprint?.[0]?.[0];
  if (!Array.isArray(rawRing)) return { ok: false, reason: "missing_footprint" };

  const coordinates = rawRing.map(point => ({
    x: Number(point?.[0]) * pixelsPerMeter,
    y: -Number(point?.[1]) * pixelsPerMeter
  }));
  if (coordinates.some(point => !finite(point.x) || !finite(point.y))) {
    return { ok: false, reason: "invalid_coordinates" };
  }

  const ring = coordinates.length > 4 &&
    distance(coordinates[0], coordinates[coordinates.length - 1]) < 0.05
      ? coordinates.slice(0, -1)
      : coordinates;
  if (ring.length !== 4) return { ok: false, reason: "footprint_not_quad" };

  const local = ring.map(point => toLocal(baseSpec.frame, point));
  const s0 = Math.min(...local.map(point => point.s));
  const s1 = Math.max(...local.map(point => point.s));
  const t0 = Math.min(...local.map(point => point.t));
  const t1 = Math.max(...local.map(point => point.t));
  const widthPx = s1 - s0;
  const depthPx = t1 - t0;

  const expectedWidth = Number(house.width_m) * pixelsPerMeter;
  const expectedDepth = Number(house.length_m) * pixelsPerMeter;
  const tolerancePx = 8;
  if (![s0, s1, t0, t1, expectedWidth, expectedDepth].every(Number.isFinite) ||
      widthPx <= 16 || depthPx <= 16 ||
      Math.abs(widthPx - expectedWidth) > tolerancePx ||
      Math.abs(depthPx - expectedDepth) > tolerancePx) {
    return { ok: false, reason: "footprint_axis_or_dimensions_mismatch" };
  }

  const expectedCorners = [
    toWorld(baseSpec.frame, s0, t0),
    toWorld(baseSpec.frame, s1, t0),
    toWorld(baseSpec.frame, s1, t1),
    toWorld(baseSpec.frame, s0, t1)
  ];
  const maxCornerError = Math.max(...ring.map(point =>
    Math.min(...expectedCorners.map(corner => distance(point, corner)))
  ));
  if (maxCornerError > tolerancePx) {
    return { ok: false, reason: "footprint_not_aligned_to_frontage", maxCornerError };
  }

  const wallHeightPx = Number(house.wall_height_m) * pixelsPerMeter;
  const totalHeightPx = Number(house.total_height_m) * pixelsPerMeter;
  if (!Number.isFinite(wallHeightPx) || !Number.isFinite(totalHeightPx) ||
      wallHeightPx <= 0 || totalHeightPx < wallHeightPx) {
    return { ok: false, reason: "invalid_house_height" };
  }

  const footprint = {
    ...baseSpec.footprint,
    s0, s1, t0, t1,
    widthPx,
    depthPx,
    corners: ring
  };
  const volume = {
    ...baseSpec.volume,
    wallHeightPx,
    totalHeightPx,
    roofRisePx: Math.max(0, totalHeightPx - wallHeightPx)
  };
  const roof = {
    ...baseSpec.roof,
    type: house.roof_type || baseSpec.roof.type,
    ridgeAxis: widthPx >= depthPx ? "u" : "v"
  };

  const overhang = Number(roof.overhangPx) || 4;
  const groundEnvelope = [
    toWorld(baseSpec.frame, s0 - overhang, t0 - overhang),
    toWorld(baseSpec.frame, s1 + overhang, t0 - overhang),
    toWorld(baseSpec.frame, s1 + overhang, t1 + overhang),
    toWorld(baseSpec.frame, s0 - overhang, t1 + overhang)
  ];
  const silhouette = convexHull([
    ...groundEnvelope,
    ...groundEnvelope.map(point => ({ x: point.x, y: point.y - totalHeightPx }))
  ]);

  return {
    ok: true,
    spec: {
      ...baseSpec,
      modelId: house.model_id,
      seed: finite(house.seed) ? Number(house.seed) >>> 0 : baseSpec.seed,
      footprint,
      volume,
      roof,
      silhouette,
      builderResidential: {
        source: "worldbuilder-v3",
        houseId: house.id,
        modelId: house.model_id,
        maxCornerErrorPx: maxCornerError
      }
    }
  };
}
