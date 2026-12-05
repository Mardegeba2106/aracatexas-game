// O World Editor precisa enxergar árvores e postes de rua como objetos.
// Uso: node scripts/test_street_props_editor.mjs
import { pickCandidates, locateElement, selectElementsInRect, collisionOriginal } from "../src/dev/worldEditorCore.js";
import { ModStore } from "../src/scenes/worldMods.js";

let failures = 0;
const ok = (cond, msg) => { if (cond) console.log("ok:", msg); else { failures++; console.error("FALHA:", msg); } };

const tree = { id: "tree:street:12@3_4:0:2", kind: "tree", spriteId: "tree_mango", x: 1000, y: 2000,
  meta: { ancora_px: [47, 110], largura_px: 94, altura_px: 118 } };
const post = { id: "prop:12@3_4:0:2:post", kind: "post", spriteId: "post_light", x: 1100, y: 2000,
  meta: { ancora_px: [12, 130], largura_px: 52, altura_px: 132 } };
const record = { buildings: [], lots: [], trees: [], props: [tree, post], editorHidden: [
  { id: "prop:12@3_4:0:4:post", kind: "prop", point: { x: 1300, y: 2000 }, radius: 5 }
] };
const chunk = { key: "3_4", state: "loaded", record, houseKeys: [] };
const manager = { loaded: new Map([["3_4", chunk]]), lotWallPlans: new Map(), showBuildings: true, gateSolid: new Set(["gate:L:0"]), chunkSize: 512 };

// clique na copa (bem acima do pé) seleciona a árvore; no tronco também
let hit = pickCandidates(manager, { x: 1000, y: 2000 - 80 }, { includeLots: false });
ok(hit.some(e => e.id === tree.id && e.kind === "tree"), "clicar na copa seleciona a árvore de rua");
hit = pickCandidates(manager, { x: 1000, y: 1998 }, { includeLots: false });
ok(hit.some(e => e.id === tree.id), "clicar no tronco seleciona a árvore de rua");
// poste
hit = pickCandidates(manager, { x: 1100, y: 2000 - 100 }, { includeLots: false });
ok(hit.some(e => e.id === post.id && e.kind === "prop"), "clicar no poste seleciona o poste");
// fora do sprite não seleciona
ok(!pickCandidates(manager, { x: 1500, y: 2000 }, { includeLots: false }).length, "clique no vazio não seleciona nada");
// fantasma (poste oculto) continua selecionável para restaurar
hit = pickCandidates(manager, { x: 1300, y: 2000 }, { includeLots: false });
ok(hit.some(e => e.ghost && e.kind === "prop"), "poste oculto aparece como fantasma para ser restaurado");
// locateElement resolve por ID (desfazer/importar)
ok(locateElement(manager, tree.id)?.id === tree.id, "locateElement acha árvore de rua pelo ID");
ok(locateElement(manager, post.id)?.id === post.id, "locateElement acha poste pelo ID");
ok(locateElement(manager, "prop:12@3_4:0:4:post")?.ghost === true, "locateElement acha poste oculto");
// seleção em área
const picked = selectElementsInRect(manager, { minX: 900, minY: 1800, maxX: 1200, maxY: 2100 }, { crossing: true });
ok(picked.some(e => e.id === tree.id) && picked.some(e => e.id === post.id), "seleção em retângulo pega árvore e poste de rua");
// ocultar/remover/colisão pelo store (mesma API usada pelo editor)
const store = new ModStore();
store.set?.(tree.id, { collision: false });
ok(store.collisionEnabled(tree.id, true) === false, "colisão da árvore de rua pode ser desligada");
ok(collisionOriginal(manager, { kind: "prop", id: post.id }) === true, "poste bloqueia por padrão");
ok(collisionOriginal(manager, { kind: "gate", id: "gate:L:0" }) === true, "portão com sprite fechado bloqueia por padrão");
ok(collisionOriginal(manager, { kind: "gate", id: "gate:OUTRO:0" }) === false, "portão só procedural (abertura) não bloqueia");

if (failures) { console.error(`\n${failures} falha(s)`); process.exit(1); }
console.log("\nTODOS OS TESTES PASSARAM");
