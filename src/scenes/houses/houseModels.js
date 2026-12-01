// Modelos de casa: DADOS puros (faixas de dimensões, telhados, paletas, layouts de fachada).
// Nada aqui toca em Phaser, em texturas ou em geometria de lote.
//
// Escala dos componentes: as peças V4 estão em 4x (1 pixel de arte = 4 px no arquivo).
// `COMPONENT_SCALE = 1` significa 1 px de arte = 1 px do jogo (porta 32x48, igual ao jogador).
// É uma decisão a validar visualmente; fica registrada em cada spec para o renderer.
export const COMPONENT_SCALE = 1;

export const OPENING_SIZES = Object.freeze({
  door: { w: 32, h: 48, z: 0 },
  window: { w: 32, h: 32, z: 14 }
});

export const HOUSE_MODELS = Object.freeze({
  // 1. Casa popular compacta (tipologia da "casa real 1": telhado cerâmico, fachada simples).
  popular_compacta: {
    id: "popular_compacta",
    category: "casa_popular",
    weight: 1,
    // Dimensões em px (16 px = 1 m). Largura ao longo da frente (s), profundidade para o fundo (t).
    footprint: { widthPx: [96, 136], depthPx: [96, 144] },
    minFootprint: { widthPx: 88, depthPx: 88 },
    wallHeightPx: [56, 56], // padronizada: a textura de parede tem 56 px de altura
    roofs: [
      { type: "hip", material: "telhas_ceramicas", pitch: 0.34, weight: 3 },
      { type: "gable", material: "telhas_ceramicas", pitch: 0.30, weight: 1 },
      { type: "gable", material: "telhado_metalico", pitch: 0.22, weight: 1 }
    ],
    roofOverhangPx: 4,
    // Recuos em px. A frente preferida deixa jardim/varanda; o encaixe real pode se afastar dela.
    setbacks: { minFrontPx: 32, frontPx: [48, 80], clearancePx: 6 },
    sideAlign: [
      { value: "left", weight: 2 },
      { value: "right", weight: 2 },
      { value: "center", weight: 1 }
    ],
    wallColors: [0xe9c9a0, 0xf0d9a8, 0xe8b88a, 0xd9e4d0, 0xf2ead8, 0xc9d8e4, 0xe6b8a2, 0xd8c9a8],
    facadeLayouts: [
      { id: "porta-janela", weight: 3, slots: [{ kind: "door", variant: "madeira" }, { kind: "window", variant: "grade" }] },
      { id: "janela-porta", weight: 3, slots: [{ kind: "window", variant: "grade" }, { kind: "door", variant: "madeira" }] },
      { id: "janela-porta-janela", weight: 2, slots: [{ kind: "window", variant: "vidro" }, { kind: "door", variant: "madeira" }, { kind: "window", variant: "vidro" }] }
    ],
    backWindowVariant: "grade"
  }
});

export const MODEL_IDS = Object.freeze(Object.keys(HOUSE_MODELS));
