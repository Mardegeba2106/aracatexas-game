const round2 = value => Math.round(Number(value) * 100) / 100;
const token = value => String(Math.round(Math.abs(Number(value)) * 100)).padStart(4, "0");
const signedToken = value => (Number(value) < 0 ? "m" : "p") + token(value);
const normalizeDegrees = value => ((value % 360) + 360) % 360;
const close = (a, b, tolerance = 0.05) => Math.abs(Number(a) - Number(b)) <= tolerance;

function modelProfileId(spec, doorOffset, backOffset) {
  const width = Math.round(spec.footprint.s1 - spec.footprint.s0);
  const depth = Math.round(spec.footprint.t1 - spec.footprint.t0);
  const rise = Math.round(spec.volume.roofRisePx);
  const layout = spec.facade.layoutId === "porta-janela" ? "pj" :
    spec.facade.layoutId === "janela-porta" ? "jp" : null;
  if (!layout) return null;
  return [
    "popular_compacta_match",
    "w" + width,
    "d" + depth,
    "r" + rise,
    layout,
    "d" + signedToken(doorOffset),
    "b" + token(backOffset)
  ].join("_") + "_v3";
}

export function chooseMapMatchedCompactaSprite(spec, catalog) {
  if (!spec || !catalog || spec.modelId !== "popular_compacta") return null;
  if (spec.roof?.type !== "hip" ||
      spec.roof?.material !== "telhas_ceramicas" ||
      spec.roof?.ridgeAxis !== "u" ||
      spec.volume?.wallHeightPx !== 56) return null;

  const widthRaw = spec.footprint?.s1 - spec.footprint?.s0;
  const depthRaw = spec.footprint?.t1 - spec.footprint?.t0;
  if (!Number.isFinite(widthRaw) || !Number.isFinite(depthRaw)) return null;
  const width = Math.round(widthRaw);
  const depth = Math.round(depthRaw);
  if (!close(widthRaw, width) || !close(depthRaw, depth)) return null;

  const front = spec.facade?.openings?.front || [];
  const back = spec.facade?.openings?.back || [];
  if (front.length !== 2 || back.length !== 2) return null;
  const doors = front.filter(opening => opening.kind === "door");
  const frontWindows = front.filter(opening => opening.kind === "window");
  if (doors.length !== 1 || frontWindows.length !== 1) return null;
  const door = doors[0];
  const window = frontWindows[0];
  if (door.variant !== "madeira" || window.variant !== "grade") return null;
  if (!close(door.w, 32) || !close(door.h, 48) || !close(door.z, 0)) return null;
  if (!close(window.w, 32) || !close(window.h, 32) || !close(window.z, 14)) return null;
  if (back.some(opening =>
    opening.kind !== "window" || opening.variant !== "grade" ||
    !close(opening.w, 32) || !close(opening.h, 32) || !close(opening.z, 14)
  )) return null;

  const centerS = (spec.footprint.s0 + spec.footprint.s1) / 2;
  const doorOffset = round2(door.s - centerS);
  const windowOffset = round2(window.s - centerS);
  if (!close(windowOffset, -doorOffset)) return null;

  const backOffsets = back
    .map(opening => Math.abs(round2(opening.s - centerS)))
    .sort((a, b) => a - b);
  if (!close(backOffsets[0], backOffsets[1])) return null;
  const backOffset = backOffsets[0];

  const modelId = modelProfileId(spec, doorOffset, backOffset);
  if (!modelId) return null;

  // O mesmo referencial do inventário: 0° = frente Sul, câmera de sprite fixa.
  const angleDeg = normalizeDegrees(
    Math.atan2(-spec.frame.v.x, -spec.frame.v.y) * 180 / Math.PI
  );
  const renderAngleDeg = normalizeDegrees(Math.round(angleDeg * 2) / 2);
  const angleTenths = Math.round(renderAngleDeg * 10) % 3600;
  const frameName = "cm_" + modelId + "_a" + String(angleTenths).padStart(4, "0");
  const variant = catalog.variants?.[frameName];
  if (!variant?.atlas_key || !variant.frame ||
      !Array.isArray(variant.origin) || variant.origin.length !== 2 ||
      !Number.isFinite(variant.phaser_scale) || variant.phaser_scale <= 0) return null;

  // Em coordenadas de tela (Y para baixo), compara o eixo X do modelo já rotacionado
  // com o eixo local da fachada do terreno. Só espelha quando a orientação do anel inverte u.
  const radians = renderAngleDeg * Math.PI / 180;
  const modelWidthAxis = { x: Math.cos(radians), y: -Math.sin(radians) };
  const directionDot =
    spec.frame.u.x * modelWidthAxis.x + spec.frame.u.y * modelWidthAxis.y;
  if (Math.abs(directionDot) < 0.99) return null;

  // O espelhamento agora acontece no eixo X local do modelo Blender, antes
  // da rotação 3D. O PNG final nunca é espelhado: sua origem continua válida.
  const mirrorLocalX = directionDot < 0;
  if (variant.mirror_local_x !== mirrorLocalX) return null;

  return {
    id: frameName,
    frameName: variant.frame,
    atlasKey: variant.atlas_key,
    origin: variant.origin,
    phaserScale: variant.phaser_scale,
    flipX: false,
    mirrorLocalX,
    angleDeg,
    renderAngleDeg,
    modelId,
    layoutId: spec.facade.layoutId,
    widthPx: width,
    depthPx: depth,
    roofRisePx: spec.volume.roofRisePx
  };
}
