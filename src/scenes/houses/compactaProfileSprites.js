const normalizeDegrees = value => ((value % 360) + 360) % 360;
const round2 = value => Math.round(Number(value) * 100) / 100;
const close = (a, b, tolerance = 0.05) =>
  Number.isFinite(Number(a)) && Math.abs(Number(a) - Number(b)) <= tolerance;

function openingOffset(opening, centerS) {
  return round2(opening.s - centerS);
}

/**
 * Selects an exact map-matched compact-house profile by lot key.
 * Each profile has its own dimensions, openings, model identity and atlas.
 * Uncatalogued lots always continue through the existing V3/legacy/procedural path.
 */
export function chooseMapMatchedCompactaProfileSprite(spec, lotKey, catalog) {
  if (!spec || !lotKey || !catalog || spec.modelId !== "popular_compacta") return null;

  const profileId = catalog.lot_profiles?.[lotKey];
  if (!profileId) return null;

  const entry = catalog.profiles?.[profileId];
  if (!entry || entry.model_id !== spec.modelId) return null;
  if (!Array.isArray(entry.lot_keys) || !entry.lot_keys.includes(lotKey)) return null;

  const profile = entry.profile;
  if (!profile || !Array.isArray(profile.front) || !Array.isArray(profile.back)) return null;

  const widthRaw = spec.footprint?.s1 - spec.footprint?.s0;
  const depthRaw = spec.footprint?.t1 - spec.footprint?.t0;
  if (!close(widthRaw, profile.width) || !close(depthRaw, profile.depth)) return null;
  if (!close(spec.volume?.wallHeightPx, profile.wallHeight)) return null;
  if (!close(spec.volume?.roofRisePx, profile.roofRise)) return null;

  if (spec.roof?.type !== profile.roofType ||
      spec.roof?.material !== profile.roofMaterial ||
      spec.roof?.ridgeAxis !== profile.ridgeAxis) return null;

  const front = spec.facade?.openings?.front || [];
  const back = spec.facade?.openings?.back || [];
  if (front.length !== profile.front.length || back.length !== profile.back.length) return null;

  const centerS = (spec.footprint.s0 + spec.footprint.s1) / 2;
  const matchesOpenings = (actual, expected) => {
    const unmatched = [...actual];
    for (const expectedOpening of expected) {
      const index = unmatched.findIndex(opening =>
        opening.kind === expectedOpening.kind &&
        opening.variant === expectedOpening.variant &&
        close(opening.w, expectedOpening.w) &&
        close(opening.h, expectedOpening.h) &&
        close(opening.z, expectedOpening.z) &&
        close(openingOffset(opening, centerS), expectedOpening.offset)
      );
      if (index < 0) return false;
      unmatched.splice(index, 1);
    }
    return unmatched.length === 0;
  };

  if (!matchesOpenings(front, profile.front) || !matchesOpenings(back, profile.back)) return null;

  const u = spec.frame?.u;
  const v = spec.frame?.v;
  if (![u?.x, u?.y, v?.x, v?.y].every(Number.isFinite)) return null;

  // Keep the same angle convention and local-X mirroring used by V3 and architecture families.
  const angleDeg = normalizeDegrees(Math.atan2(-v.x, -v.y) * 180 / Math.PI);
  const renderAngleDeg = normalizeDegrees(Math.round(angleDeg / 0.5) * 0.5);
  const angleError = Math.min(
    Math.abs(angleDeg - renderAngleDeg),
    360 - Math.abs(angleDeg - renderAngleDeg)
  );
  if (angleError > 0.250001) return null;

  const radians = renderAngleDeg * Math.PI / 180;
  const modelWidthAxis = { x: Math.cos(radians), y: -Math.sin(radians) };
  const directionDot = u.x * modelWidthAxis.x + u.y * modelWidthAxis.y;
  if (Math.abs(directionDot) < 0.99) return null;
  const mirrorLocalX = directionDot < 0;

  const angleTenths = Math.round(renderAngleDeg * 10) % 3600;
  const frameName = profileId + "_a" + String(angleTenths).padStart(4, "0");
  const variant = entry.variants?.[frameName];
  if (!variant ||
      variant.frame !== frameName ||
      variant.mirror_local_x !== mirrorLocalX ||
      !Array.isArray(variant.origin) ||
      variant.origin.length !== 2 ||
      !variant.origin.every(value => Number.isFinite(value) && value >= 0 && value <= 1) ||
      !(variant.phaser_scale > 0) ||
      typeof variant.atlas_key !== "string") return null;

  return {
    id: frameName,
    modelId: profileId,
    atlasKey: variant.atlas_key,
    frameName,
    origin: variant.origin,
    phaserScale: variant.phaser_scale,
    flipX: false,
    mirrorLocalX,
    angleDeg,
    renderAngleDeg,
    angleErrorDeg: angleError,
    widthPx: profile.width,
    depthPx: profile.depth,
    wallHeightPx: profile.wallHeight,
    roofRisePx: profile.roofRise
  };
}
