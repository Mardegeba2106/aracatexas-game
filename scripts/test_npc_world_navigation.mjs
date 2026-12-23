import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildSidewalkNavigationGraph,
  getRoadSidewalkWidthMeters
} from "../src/ai/worldNavigation.js";
import { setNpcGoal } from "../src/ai/NpcBrain.js";
import { createNpcBrainFromProfile } from "../src/ai/NpcProfiles.js";
import { findPath } from "../src/ai/navigation.js";

const roads = JSON.parse(
  fs.readFileSync(new URL("../public/data/roads-index.json", import.meta.url), "utf8")
);
const result = buildSidewalkNavigationGraph(roads, {
  pixelsPerMeter: 16,
  maxSpacing: 88,
  minRoadLength: 100
});

assert.equal(result.stats.sourceRoads, roads.length);
assert(result.stats.roadsWithSidewalk > 100);
assert(result.stats.lanes > 1000);
assert(result.stats.nodes > 5000);
assert.equal(result.stats.edges, result.stats.nodes - result.stats.lanes,
  "Cada trilha deve ser um caminho contínuo, sem conexões inventadas entre vias.");

assert.equal(getRoadSidewalkWidthMeters({
  name: "Avenida Brasília", highway: "tertiary"
}), 6);
assert.equal(getRoadSidewalkWidthMeters({
  name: "Rua de Serviço", highway: "service"
}), 0);
assert.equal(getRoadSidewalkWidthMeters({
  name: "Rua residencial", highway: "residential"
}), 1.8);

const sampleRoad = {
  id: "sample",
  name: "Rua de teste",
  highway: "residential",
  width_m: 8,
  lines: [[[0, 0], [20, 0]]]
};
const sample = buildSidewalkNavigationGraph([sampleRoad], {
  pixelsPerMeter: 16,
  maxSpacing: 80,
  minRoadLength: 1
});
assert.equal(sample.lanes.length, 2);
assert.equal(sample.lanes[0].points.length, 5);
const expectedOffset = (8 + 1.8) * 16 / 2;
assert(Math.abs(Math.abs(sample.lanes[0].points[0].y) - expectedOffset) < 0.01);
assert(Math.abs(Math.abs(sample.lanes[1].points[0].y) - expectedOffset) < 0.01);
assert(sample.lanes[0].points[0].y * sample.lanes[1].points[0].y < 0,
  "As duas calçadas precisam ficar em lados opostos do eixo da rua.");
assert(Math.hypot(
  sample.lanes[0].points[0].x - sample.lanes[0].points[1].x,
  sample.lanes[0].points[0].y - sample.lanes[0].points[1].y
) <= 80.01);

const spawn = { x: 12.981 * 16, y: 26.809 * 16 };
const nearLanes = result.lanes.map(lane => {
  let startIndex = 0;
  let distance = Infinity;
  for (let index = 0; index < lane.points.length; index++) {
    const point = lane.points[index];
    const current = Math.hypot(point.x - spawn.x, point.y - spawn.y);
    if (current < distance) {
      distance = current;
      startIndex = index;
    }
  }
  return { lane, startIndex, distance };
}).filter(item =>
  item.distance >= 58 &&
  item.distance <= 540 &&
  item.lane.nodeIds.length >= 4
).sort((a, b) => a.distance - b.distance);

assert(nearLanes.length >= 4,
  "O spawn atual precisa ter ao menos quatro trilhas caminháveis próximas.");

for (const candidate of nearLanes.slice(0, 4)) {
  const startId = candidate.lane.nodeIds[candidate.startIndex];
  const endId = candidate.lane.nodeIds[
    candidate.startIndex < candidate.lane.nodeIds.length - 1
      ? candidate.lane.nodeIds.length - 1
      : 0
  ];
  const path = findPath(result.graph, startId, endId);
  assert(path.length >= 2, "Cada trilha precisa permitir navegação nos dois sentidos.");

  const startNode = result.graph.nodes.get(startId);
  const brain = createNpcBrainFromProfile("pedestrian", {
    id: `test-${candidate.lane.id}`,
    x: startNode.x,
    y: startNode.y,
    patrol: [endId],
    arrivalRadius: 5,
    maxSnapDistance: 28
  });
  assert.equal(setNpcGoal(brain, endId, result.graph, {
    activity: "walking",
    source: "patrol",
    dwellMs: 500
  }), true);
}

console.log("NPC world navigation: todos os testes passaram.");
console.log(JSON.stringify(result.stats));
console.log(`Trilhas acessíveis a menos de 540 px do spawn: ${nearLanes.length}`);
