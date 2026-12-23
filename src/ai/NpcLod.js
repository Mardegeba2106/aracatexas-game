/**
 * LOD de simulação dos NPCs.
 *
 * Perto: cérebro completo a cada quadro.
 * Médio: cérebro completo em passos de 100 ms.
 * Longe: simulação simplificada em passos de 250 ms, sem reações sociais.
 * Dormindo: sem atualização nem renderização até o jogador se aproximar.
 */
export const NPC_LOD_DISTANCE = Object.freeze({
  NEAR: 640,
  MEDIUM: 1800,
  FAR: 3600
});

const NEAR = Object.freeze({
  tier: "near",
  updateIntervalMs: 0,
  socialReactions: true
});

const MEDIUM = Object.freeze({
  tier: "medium",
  updateIntervalMs: 100,
  socialReactions: true
});

const FAR = Object.freeze({
  tier: "far",
  updateIntervalMs: 250,
  socialReactions: false
});

const SLEEP = Object.freeze({
  tier: "sleep",
  updateIntervalMs: Infinity,
  socialReactions: false
});

export function getNpcLod(distance) {
  if (!Number.isFinite(distance) || distance < 0) return SLEEP;
  if (distance <= NPC_LOD_DISTANCE.NEAR) return NEAR;
  if (distance <= NPC_LOD_DISTANCE.MEDIUM) return MEDIUM;
  if (distance <= NPC_LOD_DISTANCE.FAR) return FAR;
  return SLEEP;
}
