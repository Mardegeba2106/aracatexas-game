import assert from "node:assert/strict";
import { getNpcLod, NPC_LOD_DISTANCE } from "../src/ai/NpcLod.js";

assert.equal(getNpcLod(0).tier, "near");
assert.equal(getNpcLod(NPC_LOD_DISTANCE.NEAR).updateIntervalMs, 0);
assert.equal(getNpcLod(NPC_LOD_DISTANCE.NEAR + 1).tier, "medium");
assert.equal(getNpcLod(NPC_LOD_DISTANCE.MEDIUM).updateIntervalMs, 100);
assert.equal(getNpcLod(NPC_LOD_DISTANCE.MEDIUM + 1).tier, "far");
assert.equal(getNpcLod(NPC_LOD_DISTANCE.FAR).socialReactions, false);
assert.equal(getNpcLod(NPC_LOD_DISTANCE.FAR + 1).tier, "sleep");
assert.equal(getNpcLod(Infinity).tier, "sleep");
assert.equal(getNpcLod(-1).tier, "sleep");

console.log("NPC LOD: todos os testes passaram.");
