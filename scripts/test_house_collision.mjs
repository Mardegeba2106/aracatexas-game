import assert from "node:assert/strict";
import { makeHouseFootprintCollision } from "../src/scenes/houses/houseCollision.js";
import { pointInPolygon } from "../src/utils/geometry.js";
import { applyWallMods, ids } from "../src/scenes/worldMods.js";

const corners = [
  { x: 10, y: 10 }, { x: 40, y: 10 },
  { x: 40, y: 30 }, { x: 10, y: 30 }
];
const house = makeHouseFootprintCollision("house:demo", corners);
assert.ok(house, "a casa deve gerar colisão");
assert.equal(house.rings[0].length, 5, "o anel da pegada deve fechar");
assert.ok(pointInPolygon({ x: 25, y: 20 }, house.rings), "o interior da casa deve bloquear");
assert.ok(!pointInPolygon({ x: 50, y: 20 }, house.rings), "o exterior da casa deve continuar livre");
assert.deepEqual(house.bounds, { minX: 7, minY: 7, maxX: 43, maxY: 33 });
assert.equal(makeHouseFootprintCollision("house:bad", [{ x: 0, y: 0 }, { x: 1, y: 1 }]), null);

const a = { x: 100, y: 200 };
const b = { x: 150, y: 200 };
const plan = {
  faces: [], tops: [],
  pillars: [
    { x: 100, y: 200, gate: true, gateKind: "social", pieces: [] },
    { x: 150, y: 200, gate: true, gateKind: "garage", pieces: [] }
  ],
  collisions: [
    { a: { x: 0, y: 0 }, b: { x: 80, y: 0 }, piece: "0.0" },
    { a, b, piece: "gate" },
    { a: { x: 160, y: 200 }, b: { x: 230, y: 200 }, piece: "garage" }
  ],
  gateSegment: { a, b },
  garageGateSegment: { a: { x: 160, y: 200 }, b: { x: 230, y: 200 } }
};

const defaultView = applyWallMods(plan, "demo:0", null);
assert.ok(defaultView.collisions.some(segment => segment.piece === "gate") &&
  defaultView.collisions.some(segment => segment.piece === "garage"),
  "portões social e de garagem devem bloquear por padrão");

const gateId = ids.gate("demo:0");
const garageGateId = ids.gate("demo:0", "garage");
const editorOpen = {
  size: 1,
  isRendered: () => true,
  collisionEnabled: (id, fallback) => id === gateId ? false : fallback
};
const openView = applyWallMods(plan, "demo:0", editorOpen);
assert.ok(!openView.collisions.some(segment => segment.piece === "gate") &&
  openView.collisions.some(segment => segment.piece === "garage"),
  "World Editor deve liberar o acesso social sem abrir a garagem");
assert.equal(openView.collisions.length, 2, "muro e portão de garagem continuam bloqueando");

const garageOpen = {
  size: 1,
  isRendered: () => true,
  collisionEnabled: (id, fallback) => id === garageGateId ? false : fallback
};
const garageOpenView = applyWallMods(plan, "demo:0", garageOpen);
assert.ok(garageOpenView.collisions.some(segment => segment.piece === "gate") &&
  !garageOpenView.collisions.some(segment => segment.piece === "garage"),
  "World Editor deve liberar a garagem sem abrir o acesso social");

console.log("OK: pegada das casas bloqueia o interior e mantém o exterior livre.");
console.log("OK: portões bloqueiam por padrão e o World Editor pode liberar a passagem.");
