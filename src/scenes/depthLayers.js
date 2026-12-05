// Camadas de profundidade do mundo (módulo puro, sem Phaser).
//
//  chão / ruas ....... < 0
//  muros, casas ...... 30–36   (fixos; o jogador sempre fica acima, como antes)
//  y-sort ............ 40–80   jogador, árvores (tronco), postes, placas, portões, veículos…
//                              quem tem o pé mais ao sul (y maior) é desenhado na frente.
//  OVERHEAD .......... 90      copas, telhado de abrigo, outdoor: SEMPRE acima do jogador.
//  HUD ............... 1000+
export const DEPTH = Object.freeze({
  SORT_MIN: 40,
  SORT_MAX: 80,
  OVERHEAD: 90
});

const Y_RANGE = 24000; // metros-do-jogo em px: cobre ±24000 px (o mapa tem ~±10500)

// Profundidade de um objeto cujo "pé" (âncora no chão) está em y.
export function ySortDepth(y) {
  const v = Number.isFinite(y) ? y : 0;
  const t = Math.max(-1, Math.min(1, v / Y_RANGE));
  return DEPTH.SORT_MIN + (t + 1) * 0.5 * (DEPTH.SORT_MAX - DEPTH.SORT_MIN);
}
