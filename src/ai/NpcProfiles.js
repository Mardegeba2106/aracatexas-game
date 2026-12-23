import { createNpcBrain } from "./NpcBrain.js";

export const NPC_PROFILES = Object.freeze({
  pedestrian: Object.freeze({
    speed: 46,
    responseToPlayer: "ignore",
    noticeRadius: 64,
    patrolWaitMs: 500,
    thinkIntervalMs: 300
  }),
  resident: Object.freeze({
    speed: 40,
    responseToPlayer: "greet",
    noticeRadius: 96,
    reactionMs: 1100,
    patrolWaitMs: 1200,
    thinkIntervalMs: 250
  }),
  shopkeeper: Object.freeze({
    speed: 28,
    responseToPlayer: "greet",
    noticeRadius: 120,
    reactionMs: 1400,
    patrolWaitMs: 1800,
    thinkIntervalMs: 300
  }),
  guard: Object.freeze({
    speed: 54,
    responseToPlayer: "alert",
    noticeRadius: 180,
    reactionMs: 500,
    patrolWaitMs: 700,
    thinkIntervalMs: 150
  })
});

export function createNpcBrainFromProfile(profile, options = {}) {
  const defaults = NPC_PROFILES[profile];
  if (!defaults) throw new RangeError(`Perfil de NPC desconhecido: ${profile}`);

  return createNpcBrain({
    ...defaults,
    ...options,
    profile
  });
}
