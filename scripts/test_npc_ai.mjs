import assert from "node:assert/strict";
import {
  createNavigationGraph,
  findNearestNode,
  findPath
} from "../src/ai/navigation.js";
import {
  createNpcBrain,
  NPC_STATE,
  setNpcGoal,
  updateNpcBrain
} from "../src/ai/NpcBrain.js";
import {
  NPC_PROFILES,
  createNpcBrainFromProfile
} from "../src/ai/NpcProfiles.js";

const graph = createNavigationGraph({
  nodes: [
    { id: "home", x: 0, y: 0 },
    { id: "corner-a", x: 50, y: 0 },
    { id: "corner-b", x: 0, y: 50 },
    { id: "work", x: 100, y: 0 },
    { id: "park", x: 100, y: 50 }
  ],
  edges: [
    { from: "home", to: "corner-a", cost: 10, bidirectional: false },
    { from: "corner-a", to: "work", cost: 10, bidirectional: false },
    { from: "home", to: "corner-b", cost: 2, bidirectional: false },
    { from: "corner-b", to: "park", cost: 2, bidirectional: false },
    { from: "park", to: "work", cost: 2, bidirectional: false }
  ]
});

assert.deepEqual(findPath(graph, "home", "work"), [
  "home", "corner-b", "park", "work"
], "A* deve preferir o caminho de menor custo, nÃ£o necessariamente o mais curto em pixels.");

assert.equal(findPath(graph, "work", "home").length, 0,
  "Arestas direcionais nÃ£o devem permitir retorno automÃ¡tico.");

const nearest = findNearestNode(graph, { x: 3, y: 4 });
assert.equal(nearest.node.id, "home");
assert.equal(nearest.distance, 5);
assert.equal(findNearestNode(graph, { x: 500, y: 500 }, { maxDistance: 10 }), null);

const civilian = createNpcBrain({
  id: "morador-001",
  x: 0,
  y: 0,
  speed: 60,
  schedule: [
    { id: "morning-work", fromMinute: 360, toMinute: 720, nodeId: "work", activity: "work" }
  ]
});

let snapshot = updateNpcBrain(civilian, 100, {
  graph,
  worldTimeMinutes: 420
});
assert.equal(snapshot.state, NPC_STATE.MOVING);
assert.equal(snapshot.activity, "work");
assert(snapshot.x > 0 || snapshot.y > 0, "NPC deve comeÃ§ar a caminhar em direÃ§Ã£o ao trabalho.");

for (let i = 0; i < 100 && civilian.state === NPC_STATE.MOVING; i++) {
  snapshot = updateNpcBrain(civilian, 100, {
    graph,
    worldTimeMinutes: 420
  });
}
assert.equal(civilian.goalNodeId, "work");
assert.equal(civilian.state, NPC_STATE.IDLE,
  "NPC deve chegar ao destino e aguardar a prÃ³xima mudanÃ§a de rotina.");
assert.equal(civilian.position.x, 100);
assert.equal(civilian.position.y, 0);

const coarseStepNpc = createNpcBrain({
  id: "coarse-lod-step",
  x: 0,
  y: 0,
  speed: 60,
  arrivalRadius: 1
});
assert.equal(setNpcGoal(coarseStepNpc, "corner-a", graph), true);
snapshot = updateNpcBrain(coarseStepNpc, 500, { graph });
assert(Math.abs(snapshot.x - 30) < 0.01,
  "Passos de 500 ms do LOD distante devem preservar a velocidade real do NPC.");

const changingRoutine = createNpcBrain({
  id: "changing-routine",
  x: 0,
  y: 0,
  speed: 60,
  schedule: [
    { id: "morning", fromMinute: 360, toMinute: 480, nodeId: "work", activity: "work" },
    { id: "lunch", fromMinute: 480, toMinute: 540, nodeId: "park", activity: "lunch" }
  ]
});
updateNpcBrain(changingRoutine, 100, { graph, worldTimeMinutes: 420 });
assert.equal(changingRoutine.goalNodeId, "work");
updateNpcBrain(changingRoutine, 100, { graph, worldTimeMinutes: 500 });
updateNpcBrain(changingRoutine, 100, { graph, worldTimeMinutes: 500 });
updateNpcBrain(changingRoutine, 100, { graph, worldTimeMinutes: 500 });
assert.equal(changingRoutine.goalNodeId, "park",
  "Mudança de horário deve substituir o destino sem recriar o NPC.");

const nightWorker = createNpcBrain({
  id: "plantonista",
  x: 0,
  y: 0,
  schedule: [
    { id: "night-shift", fromMinute: 1320, toMinute: 120, nodeId: "park", activity: "night-shift" }
  ]
});
snapshot = updateNpcBrain(nightWorker, 16, {
  graph,
  worldTimeMinutes: 30
});
assert.equal(snapshot.goalNodeId, "park",
  "Rotinas que atravessam a meia-noite precisam continuar vÃ¡lidas.");

const friendly = createNpcBrain({
  id: "friendly",
  x: 20,
  y: 0,
  responseToPlayer: "greet",
  reactionMs: 500,
  reactionCooldownMs: 1000
});
snapshot = updateNpcBrain(friendly, 100, {
  graph,
  player: { x: 22, y: 0 }
});
assert.equal(snapshot.state, NPC_STATE.REACTING);
assert.equal(snapshot.activity, "greeting");
assert.equal(snapshot.moving, false);

for (let i = 0; i < 5; i++) {
  snapshot = updateNpcBrain(friendly, 100, {
    graph,
    player: { x: 22, y: 0 }
  });
}
assert.notEqual(snapshot.state, NPC_STATE.REACTING,
  "A reaÃ§Ã£o social deve terminar sem congelar o NPC permanentemente.");

const blocked = createNpcBrain({
  id: "blocked",
  x: 0,
  y: 0,
  speed: 60
});
assert.equal(setNpcGoal(blocked, "work", null), false,
  "Definir destino sem grafo deve falhar de forma segura.");
assert.equal(setNpcGoal(blocked, "work", graph), true);
for (let i = 0; i < 20 && blocked.state !== NPC_STATE.STUCK; i++) {
  snapshot = updateNpcBrain(blocked, 100, {
    graph,
    canMove: () => false
  });
}
assert.equal(blocked.state, NPC_STATE.STUCK,
  "O NPC deve detectar que ficou preso em uma colisÃ£o.");

assert.equal(setNpcGoal(blocked, "park", graph), true);
assert.equal(blocked.state, NPC_STATE.MOVING,
  "Um novo destino deve permitir recuperar um NPC preso.");

const offGraph = createNpcBrain({
  id: "off-graph",
  x: 0,
  y: 20,
  speed: 60,
  arrivalRadius: 2
});
assert.equal(setNpcGoal(offGraph, "work", graph), true);
snapshot = updateNpcBrain(offGraph, 100, { graph });
assert.equal(snapshot.x, 0,
  "NPC fora do grafo deve primeiro alcançar o nó mais próximo, sem cortar caminho pelo cenário.");
assert(snapshot.y < 20);

const zeroWaitPatrol = createNpcBrain({
  id: "zero-wait",
  x: 0,
  y: 0,
  speed: 60,
  arrivalRadius: 2,
  patrol: ["home", "corner-a"],
  patrolWaitMs: 0
});
snapshot = updateNpcBrain(zeroWaitPatrol, 100, { graph });
assert.equal(snapshot.state, NPC_STATE.MOVING,
  "Patrulha com espera zero deve continuar para o próximo ponto.");
assert(snapshot.x > 0);

const diagonalGraph = createNavigationGraph({
  nodes: [
    { id: "start", x: 0, y: 0 },
    { id: "diagonal-goal", x: 100, y: 100 }
  ],
  edges: [{ from: "start", to: "diagonal-goal" }]
});
const diagonalNpc = createNpcBrain({
  id: "diagonal-collision",
  x: 0,
  y: 0,
  speed: 60,
  arrivalRadius: 1
});
setNpcGoal(diagonalNpc, "diagonal-goal", diagonalGraph);
snapshot = updateNpcBrain(diagonalNpc, 100, {
  graph: diagonalGraph,
  canMove: (x, y) => !(x > 0 && y > 0)
});
assert(snapshot.x > 0);
assert.equal(snapshot.y, 0,
  "A verificação de colisão em diagonal deve testar Y depois do deslocamento em X.");

const obstacleGraph = createNavigationGraph({
  nodes: [
    { id: "sidewalk-start", x: 0, y: 0 },
    { id: "sidewalk-end", x: 120, y: 0 }
  ],
  edges: [{ from: "sidewalk-start", to: "sidewalk-end" }]
});
const obstacleNpc = createNpcBrain({
  id: "tree-avoider",
  x: 0,
  y: 0,
  speed: 60,
  radius: 7,
  arrivalRadius: 2,
  stuckAfterMs: 500
});
assert.equal(setNpcGoal(obstacleNpc, "sidewalk-end", obstacleGraph), true);
const treeObstacle = { x: 60, y: 0, radius: 12 };
let usedObstacleDetour = false;
for (let i = 0; i < 400 && obstacleNpc.state !== NPC_STATE.IDLE; i++) {
  snapshot = updateNpcBrain(obstacleNpc, 100, {
    graph: obstacleGraph,
    canMove: (x, y, radius) =>
      Math.hypot(x - treeObstacle.x, y - treeObstacle.y) >= radius + treeObstacle.radius
  });
  if (Math.abs(snapshot.y) > 0.5) usedObstacleDetour = true;
}
assert.equal(obstacleNpc.state, NPC_STATE.IDLE,
  "NPC deve contornar uma árvore que bloqueia o centro da calçada.");
assert(Math.abs(obstacleNpc.position.x - 120) <= 2,
  "NPC deve retomar o caminho e alcançar o destino depois de contornar a árvore.");
assert(usedObstacleDetour,
  "O desvio precisa deslocar o NPC para o lado do obstáculo.");

const guard = createNpcBrainFromProfile("guard", {
  id: "guard-001",
  x: 0,
  y: 0
});
assert.equal(guard.profile, "guard");
assert.equal(guard.responseToPlayer, "alert");
assert(guard.speed > NPC_PROFILES.pedestrian.speed,
  "Guarda deve ter perfil de movimento diferente do pedestre.");
assert.throws(() => createNpcBrainFromProfile("dragon", { id: "unknown" }));

const gridNodes = [];
const gridEdges = [];
const gridSize = 40;
for (let y = 0; y < gridSize; y++) {
  for (let x = 0; x < gridSize; x++) {
    const id = `${x},${y}`;
    gridNodes.push({ id, x: x * 16, y: y * 16 });
    if (x + 1 < gridSize) {
      gridEdges.push({ from: id, to: `${x + 1},${y}` });
    }
    if (y + 1 < gridSize) {
      gridEdges.push({ from: id, to: `${x},${y + 1}` });
    }
  }
}
const gridGraph = createNavigationGraph({ nodes: gridNodes, edges: gridEdges });
const gridPath = findPath(gridGraph, "0,0", "39,39");
assert.equal(gridPath.length, 79,
  "A* deve encontrar uma rota válida em um grafo de 1.600 nós.");

const invalidGraphThrows = () => createNavigationGraph({
  nodes: [{ id: "a", x: 0, y: 0 }],
  edges: [{ from: "a", to: "missing" }]
});
assert.throws(invalidGraphThrows);

console.log("NPC AI: todos os testes passaram.");
