const normalizeDegrees = value => ((value % 360) + 360) % 360;
const ANGLE_STEP_DEG = 0.5;
const MAX_ANGLE_ERROR_DEG = ANGLE_STEP_DEG / 2 + 1e-6;

export const ARCHITECTURE_FAMILY_IDS = Object.freeze([
  "popular_varanda",
  "tradicional_varanda",
  "geminada_lote_estreito",
  "sobrado_popular",
  "terrea_intermediaria",
  "sobrado_contemporaneo",
  "terrea_contemporanea",
  "casa_ampla_varanda"
]);

export function chooseArchitectureFamilySprite(spec, catalog) {
  if (!spec?.modelId || !ARCHITECTURE_FAMILY_IDS.includes(spec.modelId)) return null;
  const family = catalog?.families?.[spec.modelId];
  if (!family?.frames || !Array.isArray(family.canvas_size)) return null;

  const u = spec.frame?.u;
  const v = spec.frame?.v;
  if (![u?.x, u?.y, v?.x, v?.y].every(Number.isFinite)) return null;

  // Same convention as the V3 renderer: zero degrees faces South, fixed sprite camera.
  const angleDeg = normalizeDegrees(Math.atan2(-v.x, -v.y) * 180 / Math.PI);
  const renderAngleDeg = normalizeDegrees(Math.round(angleDeg / ANGLE_STEP_DEG) * ANGLE_STEP_DEG);
  const delta = Math.abs(angleDeg - renderAngleDeg);
  const angleErrorDeg = Math.min(delta, 360 - delta);
  if (angleErrorDeg > MAX_ANGLE_ERROR_DEG) return null;

  // Mirror the model locally in Blender before its Z rotation, exactly as V3 does.
  const radians = renderAngleDeg * Math.PI / 180;
  const modelWidthAxis = { x: Math.cos(radians), y: -Math.sin(radians) };
  const directionDot = u.x * modelWidthAxis.x + u.y * modelWidthAxis.y;
  if (Math.abs(directionDot) < 0.99) return null;
  const mirrorLocalX = directionDot < 0;

  const angleTenths = Math.round(renderAngleDeg * 10) % 3600;
  const mirrorToken = mirrorLocalX ? "mx" : "nx";
  const frameName = spec.modelId + "_a" +
    String(angleTenths).padStart(4, "0") + "_" + mirrorToken;
  const variant = family.frames[frameName];
  if (!variant || variant.frame !== frameName ||
      variant.mirror_local_x !== mirrorLocalX ||
      !Array.isArray(variant.origin) || variant.origin.length !== 2 ||
      !variant.origin.every(value => Number.isFinite(value) && value >= 0 && value <= 1) ||
      variant.phaser_scale !== 1 ||
      !Array.isArray(variant.canvas_size) ||
      variant.canvas_size[0] !== family.canvas_size[0] ||
      variant.canvas_size[1] !== family.canvas_size[1]) return null;

  return {
    id: frameName,
    modelId: spec.modelId,
    atlasKey: typeof variant.atlas_key === "string" && variant.atlas_key.startsWith("architecture-family-v1-")
      ? variant.atlas_key
      : "architecture-family-v1-" + spec.modelId,
    frameName,
    origin: variant.origin,
    phaserScale: 1,
    flipX: false,
    mirrorLocalX,
    angleDeg,
    renderAngleDeg,
    angleErrorDeg,
    bodyDimensionsM: family.body_dimensions_m,
    visualEnvelopeM: family.visual_envelope_m,
    canvasSize: variant.canvas_size
  };
}
