const normalize = value => ((value % 360) + 360) % 360;
const signedAngle = value => ((value + 540) % 360) - 180;

/**
 * Reuses Blender's demand-baked sprites for lot-generated HouseSpecs.
 * Only uses a demand frame when it is within the bake's 2-degree quantization
 * window. Otherwise the caller falls back to the complete 0.5-degree
 * architecture-family atlas, rather than visibly rotating a mismatched image.
 */
export function chooseDemandArchitectureSprite(spec, catalog, textureExists = () => true) {
  if (!spec?.modelId || !catalog?.families?.[spec.modelId]?.frames) return null;

  const u = spec.frame?.u;
  const v = spec.frame?.v;
  if (![u?.x, u?.y, v?.x, v?.y].every(Number.isFinite)) return null;

  const targetAngle = normalize(Math.atan2(-v.x, -v.y) * 180 / Math.PI);
  const radians = targetAngle * Math.PI / 180;
  const widthAxis = { x: Math.cos(radians), y: -Math.sin(radians) };
  const targetMirror = u.x * widthAxis.x + u.y * widthAxis.y < 0;
  const family = catalog.families[spec.modelId];

  let best = null;
  for (const [key, frame] of Object.entries(family.frames)) {
    if (!Number.isFinite(frame?.angle_deg) ||
        !frame.frame ||
        !Array.isArray(frame.origin) ||
        frame.origin.length !== 2 ||
        !frame.origin.every(Number.isFinite) ||
        !frame.atlasKey ||
        !textureExists(frame.atlasKey)) continue;

    const delta = signedAngle(targetAngle - frame.angle_deg);
    const mirrorMismatch = frame.mirror_local_x !== targetMirror;
    const score = Math.abs(delta) + (mirrorMismatch ? 0.05 : 0);
    if (!best || score < best.score) best = { key, frame, delta, mirrorMismatch, score };
  }

  // Dynamic atlases are baked in 2-degree steps. If the nearest frame is
  // outside the half-step tolerance, use the static 0.5-degree atlas instead.
  if (!best || Math.abs(best.delta) > 1.01) return null;

  const scale = Number(catalog.worldPixelScale);
  return {
    id: best.key,
    modelId: spec.modelId,
    atlasKey: best.frame.atlasKey,
    frameName: best.frame.frame,
    origin: best.frame.origin,
    phaserScale: Number.isFinite(scale) && scale > 0 ? scale : 1,
    flipX: best.mirrorMismatch,
    rotation: best.delta * Math.PI / 180,
    angleErrorDeg: Math.abs(best.delta),
    demandBaked: true
  };
}
