// House models: deterministic data only. Dimensions are game pixels (16 px = 1 m).
// Blender-family profiles carry their real body size and visual envelope separately.
export const COMPONENT_SCALE = 1;

export const OPENING_SIZES = Object.freeze({
  door: { w: 32, h: 48, z: 0 },
  window: { w: 32, h: 32, z: 14 }
});

const commonFacadeLayouts = [
  { id: "porta-janela", weight: 3, slots: [{ kind: "door", variant: "madeira" }, { kind: "window", variant: "grade" }] },
  { id: "janela-porta", weight: 3, slots: [{ kind: "window", variant: "grade" }, { kind: "door", variant: "madeira" }] },
  { id: "janela-porta-janela", weight: 2, slots: [{ kind: "window", variant: "vidro" }, { kind: "door", variant: "madeira" }, { kind: "window", variant: "vidro" }] }
];

const familyModel = ({
  id, category, weight, widthM, depthM, wallHeightM, totalHeightM,
  roofType = "hip", roofMaterial = "telhas_ceramicas", roofPitch = 0.3,
  envelope, lotFit, integratedGarage = false, roofLineSpacingPx = 4
}) => {
  const px = value => Math.round(value * 16 * 100) / 100;
  const widthPx = px(widthM), depthPx = px(depthM);
  return {
    id, category, weight,
    footprint: { widthPx: [widthPx, widthPx], depthPx: [depthPx, depthPx] },
    minFootprint: { widthPx, depthPx },
    minLotPx: { widthPx: px(lotFit.width), depthPx: px(lotFit.depth) },
    // Blender sprite envelope is wider/deeper than the physical collision footprint.
    // The HouseSpec checks this envelope against lot boundaries and chunk ownership.
    spriteEnvelopePx: {
      leftPx: px(envelope.left),
      rightPx: px(envelope.right),
      frontPx: px(envelope.front),
      backPx: px(envelope.back),
      visualHeightPx: px(envelope.height)
    },
    roofLineSpacingPx,
    integratedGarage,
    wallHeightPx: [px(wallHeightM), px(wallHeightM)],
    roofs: [{
      type: roofType, material: roofMaterial, pitch: roofPitch, weight: 1
    }],
    roofOverhangPx: 4,
    setbacks: { minFrontPx: 32, frontPx: [48, 64], clearancePx: 8 },
    sideAlign: [
      { value: "left", weight: 2 },
      { value: "right", weight: 2 },
      { value: "center", weight: 1 }
    ],
    wallColors: [0xe9c9a0, 0xf0d9a8, 0xe8b88a, 0xd9e4d0, 0xf2ead8, 0xc9d8e4, 0xe6b8a2, 0xd8c9a8],
    facadeLayouts: commonFacadeLayouts,
    backWindowVariant: "grade"
  };
};

export const HOUSE_MODELS = Object.freeze({
  // Existing V3-compatible profile. Its lot-key assignments remain reserved by the renderer.
  popular_compacta: {
    id: "popular_compacta",
    category: "casa_popular",
    weight: 1,
    footprint: { widthPx: [96, 136], depthPx: [96, 144] },
    minFootprint: { widthPx: 88, depthPx: 88 },
    wallHeightPx: [56, 56],
    roofs: [
      { type: "hip", material: "telhas_ceramicas", pitch: 0.34, weight: 3 },
      { type: "gable", material: "telhas_ceramicas", pitch: 0.30, weight: 1 },
      { type: "gable", material: "telhado_metalico", pitch: 0.22, weight: 1 }
    ],
    roofOverhangPx: 4,
    setbacks: { minFrontPx: 32, frontPx: [48, 80], clearancePx: 6 },
    sideAlign: [
      { value: "left", weight: 2 },
      { value: "right", weight: 2 },
      { value: "center", weight: 1 }
    ],
    wallColors: [0xe9c9a0, 0xf0d9a8, 0xe8b88a, 0xd9e4d0, 0xf2ead8, 0xc9d8e4, 0xe6b8a2, 0xd8c9a8],
    facadeLayouts: commonFacadeLayouts,
    backWindowVariant: "grade"
  },

  popular_varanda: familyModel({
    id: "popular_varanda", category: "casa_popular", weight: 2.2,
    widthM: 7.2, depthM: 8.8, wallHeightM: 3.15, totalHeightM: 4.42,
    roofType: "gable", roofPitch: 0.30,
    envelope: { left: 0.48, right: 0.48, front: 1.42, back: 0.48, height: 4.45 },
    lotFit: { width: 9.4, depth: 15.7 }
  }),

  tradicional_varanda: familyModel({
    id: "tradicional_varanda", category: "casa_padrao", weight: 1.1,
    widthM: 8.4, depthM: 10.0, wallHeightM: 3.2, totalHeightM: 4.55,
    roofType: "hip", roofPitch: 0.34,
    envelope: { left: 0.72, right: 0.72, front: 1.96, back: 0.72, height: 4.58 },
    lotFit: { width: 11.1, depth: 17.2 }
  }),

  geminada_lote_estreito: familyModel({
    id: "geminada_lote_estreito", category: "casa_popular", weight: 1.3,
    widthM: 5.6, depthM: 9.5, wallHeightM: 3.05, totalHeightM: 4.2,
    roofType: "gable", roofPitch: 0.28,
    envelope: { left: 0.32, right: 0.32, front: 1.08, back: 0.32, height: 4.23 },
    lotFit: { width: 6.5, depth: 14.7 }
  }),

  sobrado_popular: familyModel({
    id: "sobrado_popular", category: "sobrado_popular", weight: 0.9,
    widthM: 7.8, depthM: 9.2, wallHeightM: 5.56, totalHeightM: 7.05,
    roofType: "hip", roofPitch: 0.30,
    envelope: { left: 0.52, right: 0.52, front: 1.555, back: 0.52, height: 7.08 },
    lotFit: { width: 10.1, depth: 16.0 },
    integratedGarage: true
  }),

  terrea_intermediaria: familyModel({
    id: "terrea_intermediaria", category: "casa_padrao", weight: 1.2,
    widthM: 8.6, depthM: 10.0, wallHeightM: 3.25, totalHeightM: 4.7,
    roofType: "hip", roofPitch: 0.32,
    envelope: { left: 0.56, right: 0.56, front: 1.27, back: 0.56, height: 4.73 },
    lotFit: { width: 10.8, depth: 16.5 },
    integratedGarage: true
  }),

  // Two-storey modern volume with integrated garage.
  sobrado_contemporaneo: familyModel({
    id: "sobrado_contemporaneo", category: "sobrado_padrao", weight: 0.7,
    widthM: 9.0, depthM: 10.8, wallHeightM: 5.79, totalHeightM: 7.07,
    roofType: "gable", roofPitch: 0.22,
    envelope: { left: 0.20, right: 0.20, front: 1.645, back: 0.20, height: 6.4 },
    lotFit: { width: 10.5, depth: 17.5 },
    integratedGarage: true
  }),

  terrea_contemporanea: familyModel({
    id: "terrea_contemporanea", category: "casa_moderna", weight: 0.9,
    widthM: 9.2, depthM: 10.4, wallHeightM: 3.35, totalHeightM: 3.97,
    roofType: "gable", roofMaterial: "telhado_metalico", roofPitch: 0.18,
    envelope: { left: 0.20, right: 0.20, front: 1.26, back: 0.20, height: 3.8 },
    lotFit: { width: 10.7, depth: 16.5 },
    integratedGarage: true
  }),

  casa_ampla_varanda: familyModel({
    id: "casa_ampla_varanda", category: "casa_alto_padrao", weight: 1.6,
    widthM: 11.0, depthM: 12.0, wallHeightM: 3.45, totalHeightM: 4.9,
    roofType: "hip", roofPitch: 0.33,
    envelope: { left: 0.70, right: 1.825, front: 2.24, back: 0.70, height: 4.93 },
    lotFit: { width: 14.5, depth: 19.5 },
    integratedGarage: true,
    // This broad roof has a much longer ridge/eave perimeter. Keep the procedural
    // fallback under the same draw-command budget as the other house families.
    roofLineSpacingPx: 8
  })
});

export const MODEL_IDS = Object.freeze(Object.keys(HOUSE_MODELS));
