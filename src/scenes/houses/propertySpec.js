// PropertySpec: dados puros que descrevem UMA propriedade (um lote completo).
// Sem Phaser, sem texturas e sem geometria de lote: quem decide a composição é o lotComposer.js
// e quem desenha lê estes dados (PropertyRenderer.js).
//
// Uma propriedade é uma unidade lógica (pertence a um lote e a uma chunk dona), mas cada
// componente tem ID próprio, para o editor, a colisão e as interações futuras tratarem as partes
// separadamente.
//
// IDs: a casa mantém o ID já usado pelo editor (`house:{lotKey}`). Os demais componentes usam
// `house:{lotKey}:{papel}`, que também respeita o prefixo aceito por worldMods.js. Cada item do jardim
// tem ID próprio (`house:{lotKey}:garden:{n}`).
//
// Versão 2: corredor lateral, pátio, área gourmet coberta e jardim (árvores, arbustos, canteiros, vasos).
export const PROPERTY_SPEC_VERSION = 2;

export const propertyId = lotKey => `property:${lotKey}`;
export const componentId = (lotKey, kind) =>
  kind === "house" ? `house:${lotKey}` : `house:${lotKey}:${kind}`;

// Papéis possíveis. `collision` é só uma indicação para a etapa de colisão (ainda não usada).
// 16 px = 1 m. Alturas em px (projeção do jogo: tela = (x, y - z)).
export const COMPONENT_KINDS = Object.freeze({
  house: { collision: "footprint" },
  garage: { collision: "footprint" }, // coberta (com altura) ou descoberta (sem altura e sem colisão)
  edicula: { collision: "footprint", wallHeightPx: 44, roofRisePx: 14 },
  pool: { collision: "footprint", wallHeightPx: 0, roofRisePx: 0 },
  patio: { collision: "none" },
  gourmet: { collision: "footprint", wallHeightPx: 34, roofRisePx: 10 }, // cobertura aberta sobre o pátio
  corridor: { collision: "none" },
  path: { collision: "none", wallHeightPx: 0, roofRisePx: 0 },
  garden: { collision: "none" } // lista de plantas; a colisão do tronco vem depois
});

export const GARAGE = Object.freeze({
  covered: { wallHeightPx: 40, roofRisePx: 12, widthPx: [44, 56], depthPx: 80 },
  open: { wallHeightPx: 0, roofRisePx: 0, widthPx: 48, depthPx: 72 }
});

export const EDICULA = Object.freeze({ widthPx: [64, 112], depthPx: [48, 64] });
export const POOL_SIZES = Object.freeze([
  { widthPx: 144, depthPx: 64 }, // ~9 x 4 m
  { widthPx: 112, depthPx: 56 }, // ~7 x 3,5 m
  { widthPx: 80, depthPx: 48 }   // ~5 x 3 m
]);
// Pátio (quintal pavimentado / área de lazer) por padrão, em px.
export const PATIO_SIZES = Object.freeze({
  popular: { widthPx: 64, depthPx: 48 },
  padrao: { widthPx: 96, depthPx: 64 },
  alto: { widthPx: 128, depthPx: 72 }
});
export const CORRIDOR = Object.freeze({ minWidthPx: 24, maxWidthPx: 40 });

// Padrão da propriedade. Hoje sai da área do lote e de um sorteio determinístico; mais tarde
// também poderá depender da região (a oeste da Av. Brasília, mais moderno; a leste, mais simples).
export const TIERS = Object.freeze(["popular", "padrao", "alto"]);
export const TIER_RULES = Object.freeze({
  // chances de: garagem, edícula, piscina, corredor lateral, pátio, cobertura gourmet; e faixas de
  // quantidade de árvores e de plantas pequenas (arbustos, canteiros, vasos, bananeiras)
  popular: { garage: 0.50, edicula: 0.08, pool: 0, corridor: 0.7, patio: 0.55, gourmet: 0, trees: [0, 1], small: [1, 2] },
  padrao: { garage: 0.75, edicula: 0.30, pool: 0.10, corridor: 0.85, patio: 0.75, gourmet: 0.25, trees: [1, 1], small: [2, 3] },
  alto: { garage: 0.95, edicula: 0.60, pool: 0.55, corridor: 0.8, patio: 0.85, gourmet: 0.6, trees: [1, 2], small: [3, 4] }
});
// Limites de área (m², do anel interno do muro) entre padrões, com ±40 m² de variação sorteada por lote.
// Calibrado com os lotes reais (mediana ~353 m²; q25 ~281; q75 ~431): resulta em cerca de 1/3 popular,
// 45% padrão e 1/5 alto. São valores iniciais, a ajustar visualmente.
export const TIER_AREA_M2 = Object.freeze({ padraoFrom: 300, altoFrom: 470, jitter: 40 });

// Pisos (frames do atlas "exp-superficies") por padrão e papel.
export const SURFACES = Object.freeze({
  popular: { path: "calcada_concreto", patio: "calcada_concreto", corridor: "calcada_concreto", slab: "calcada_concreto" },
  padrao: { path: "piso_intertravado", patio: "piso_intertravado", corridor: "calcada_concreto", slab: "piso_intertravado" },
  alto: { path: "calcada_portuguesa", patio: "piso_intertravado", corridor: "calcada_concreto", slab: "piso_intertravado" }
});

// Plantas do jardim (frames do atlas "exp-vegetacao"). A cidade é majoritariamente verde: as árvores
// são quase todas mangueiras; ipês floridos (amarelo e rosa) aparecem só de vez em quando.
// "tree_small" não entra: no catálogo é uma árvore de calçada com grade de proteção.
// w, h = tamanho do sprite em px; ay = onde fica o pé do sprite (fração da altura). Conferido contra o
// catálogo em scripts/test_property_spec.mjs.
export const DECOR_SPRITES = Object.freeze({
  tree_mango: { w: 94, h: 118, ay: 0.932 },
  tree_ipe_amarelo: { w: 74, h: 109, ay: 0.936 },
  tree_ipe_rosa: { w: 74, h: 109, ay: 0.936 },
  banana: { w: 65, h: 53, ay: 0.906 },
  bush_pequeno: { w: 34, h: 30, ay: 0.833 },
  bush_grande: { w: 44, h: 30, ay: 0.833 },
  hedge_cerca_viva_32: { w: 34, h: 31, ay: 0.935 },
  flowerbed_canteiro_48: { w: 50, h: 23, ay: 0.913 },
  pot_plant: { w: 24, h: 30, ay: 0.933 }
});
// picks: [asset, peso]. scale: faixa sorteada por planta (árvores um pouco menores que o sprite original,
// para caberem em lotes de 10 a 15 m). crown: fração da largura do sprite que de fato tem copa.
export const DECOR_ASSETS = Object.freeze({
  tree: { picks: [["tree_mango", 0.9], ["tree_ipe_amarelo", 0.05], ["tree_ipe_rosa", 0.05]], clearPx: 64, scale: [0.6, 0.8], crown: 0.75 },
  banana: { picks: [["banana", 1]], clearPx: 40, scale: [0.9, 1], crown: 0.8 },
  bush: { picks: [["bush_pequeno", 0.4], ["bush_grande", 0.4], ["hedge_cerca_viva_32", 0.2]], clearPx: 26, scale: [1, 1], crown: 1 },
  flower: { picks: [["flowerbed_canteiro_48", 1]], clearPx: 30, scale: [1, 1], crown: 1 },
  pot: { picks: [["pot_plant", 1]], clearPx: 20, scale: [1, 1], crown: 1 }
});

export const getComponent = (property, kind) => property?.components?.find(c => c.kind === kind) || null;
