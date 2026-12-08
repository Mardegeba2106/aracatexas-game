// Teste da barra de busca do modo dev SEM navegador: simula a página (DOM), o teclado e a cena do jogo.
// O mapa da cena simulada tem o MESMO formato do jogo de verdade: só ruas, sem lotes (os lotes só existem
// nas chunks e no map.json). Foi esse detalhe que fez a busca achar apenas ruas dentro do jogo.
// Uso: node scripts/test_world_search_ui.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRoadSegments } from "../src/scenes/lotWalls.js";

let failures = 0, passes = 0;
const check = (name, cond, detail = "") => { if (cond) { passes++; return; } failures++; console.error(`FALHOU: ${name}${detail ? " -> " + detail : ""}`); };

// ---------------------------------------------------------------- página simulada
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.listeners = {}; this.className = ""; this._text = ""; this.value = ""; this.style = {};
    this.classes = new Set(); this.classList = { toggle: (c, on) => (on ? this.classes.add(c) : this.classes.delete(c)) }; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(""); }
  append(...els) { this.children.push(...els); }
  appendChild(e) { this.children.push(e); return e; }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  dispatch(t, ev = {}) { const e = { preventDefault() {}, stopPropagation() {}, ...ev }; (this.listeners[t] || []).forEach(f => f(e)); }
  focus() { this.focused = true; } blur() { this.focused = false; } select() {} remove() { this.removed = true; }
}
const windowListeners = {};
globalThis.document = { createElement: tag => new El(tag), head: new El("head"), body: new El("body") };
globalThis.window = {
  addEventListener: (t, f) => { (windowListeners[t] ||= []).push(f); },
  removeEventListener: (t, f) => { windowListeners[t] = (windowListeners[t] || []).filter(x => x !== f); }
};
const pressWindow = (key, extra = {}) => (windowListeners.keydown || []).forEach(f => f({ key, preventDefault() {}, ...extra }));

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "public", "data");
let fetchedUrls = [];
globalThis.fetch = async url => {
  fetchedUrls.push(String(url));
  const file = path.join(dataDir, String(url).split("data/")[1]);
  return { ok: fs.existsSync(file), status: fs.existsSync(file) ? 200 : 404, json: async () => JSON.parse(fs.readFileSync(file, "utf8")) };
};

// ---------------------------------------------------------------- cena simulada (formato real do jogo)
const minimap = JSON.parse(fs.readFileSync(path.join(dataDir, "minimap.json"), "utf8"));
const roadIndex = JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8"));
const cam = {
  zoom: 1, width: 1280, height: 720, scrollX: 0, scrollY: 0, worldView: { centerX: 207, centerY: 428 },
  setZoom(z) { this.zoom = z; }, centerOn(x, y) { this.center = { x, y }; this.scrollX = x - this.width / 2; this.scrollY = y - this.height / 2; }
};
const markers = [];
const scene = {
  mapData: { roads: minimap.roads, roadIndex }, // sem `lots`, como no jogo
  v4Preview: true,
  cameras: { main: cam },
  chunkManager: { wallRoadSegments: buildRoadSegments(roadIndex), houses: {}, properties: null },
  input: { keyboard: { resetKeys() { this.resets = (this.resets || 0) + 1; } } },
  hudCamera: { ignore() {} },
  add: { graphics: () => { const g = { depth: 0, destroyed: false, setDepth(d) { this.depth = d; return this; }, lineStyle() {}, strokeCircle() {}, destroy() { this.destroyed = true; } }; markers.push(g); return g; } },
  tweens: { add: opts => { opts.onComplete?.(); } },
  devFreeCam: {
    active: false, returning: false, camera: cam, cfg: { minZoom: 0.25, maxZoom: 4 }, fx: 0, fy: 0, hudDirty: false,
    enable() { this.active = true; }, applyFreeBounds() {}
  }
};

const { WorldSearch } = await import("../src/dev/WorldSearch.js");
const ws = new WorldSearch(scene);
const waitFor = async (cond, ms = 40000) => { const t = Date.now(); while (!cond()) { if (Date.now() - t > ms) return false; await new Promise(r => setTimeout(r, 25)); } return true; };
const type = text => { ws.input.value = text; ws.input.dispatch("input"); };
const rows = () => ws.list.children.map(r => r.textContent);

console.log("# Abrir e indexar");
check("F9 abre a barra", (pressWindow("F9"), ws.open && ws.el.classes.has("open") && ws.input.focused));
check("ao abrir, as teclas presas do jogo são soltas", scene.input.keyboard.resets >= 1);
check("o índice é montado a partir do map.json (não do mapData da cena)", await waitFor(() => !!ws.index) && fetchedUrls.some(u => u.endsWith("data/map.json")));
check("índice tem lotes, casas, plantas e ruas", ws.index.stats.lots > 2000 && ws.index.stats.houses > 1000 && ws.index.stats.plants > 1000 && ws.index.stats.streets > 20, JSON.stringify(ws.index.stats));
check("setas e letras digitadas na barra não chegam ao jogo", (() => {
  let leaked = false; windowListeners.keydown.push(() => { leaked = true; });
  // o jogo escuta em `window`; a barra precisa parar a propagação das teclas dela
  let stopped = false; ws.input.dispatch("keydown", { key: "w", stopPropagation() { stopped = true; } });
  return stopped && !leaked;
})());

console.log("\n# Consultas pela barra");
for (const [query, kind, labelPart, anyResult] of [
  ["piscina", "propriedade", /Piscina/], ["edicula", "propriedade", /Edícula/], ["garagem", "propriedade", /Garagem|Vaga/],
  ["mangueira", "planta", /Mangueira/], ["portao", "portao", /Portão/], ["lot_054c74283cce", "lote", /Lote/, true],
  ["casa", "casa", /Casa/], ["avenida brasilia", "rua", /Avenida/]
]) {
  type(query);
  // para o código de um lote, o primeiro resultado pode ser a casa ou o pátio dele; basta o lote aparecer na lista
  const ok = ws.results.length > 0 && (anyResult ? ws.results.some(r => r.kind === kind) : ws.results[0].kind === kind && labelPart.test(rows()[0]));
  check(`"${query}" mostra resultados do tipo ${kind}`, ok, `${ws.results.length} resultados; primeiro: ${rows()[0]}`);
  check(`"${query}" traz o rodapé com a contagem`, /resultado/.test(ws.foot.textContent), ws.foot.textContent);
}
type("zzzzqqq");
check("busca sem resultado deixa a lista vazia", ws.results.length === 0 && ws.list.children.length === 0);

console.log("\n# Ir até o item");
type("piscina");
const first = ws.results[0];
ws.input.dispatch("keydown", { key: "ArrowDown" });
ws.input.dispatch("keydown", { key: "ArrowUp" });
check("setas movem a seleção", ws.selected === 0);
ws.input.dispatch("keydown", { key: "Enter" });
check("Enter liga a câmera livre", scene.devFreeCam.active === true);
check("a câmera centraliza exatamente no item", cam.center && cam.center.x === first.x && cam.center.y === first.y, JSON.stringify(cam.center));
check("o zoom respeita os limites da câmera livre", cam.zoom >= 0.25 && cam.zoom <= 4, String(cam.zoom));
check("a câmera livre recebe a nova posição", scene.devFreeCam.fx === cam.scrollX && scene.devFreeCam.fy === cam.scrollY);
check("um círculo marca o lugar", markers.length >= 1);
check("a barra fecha depois de escolher", ws.open === false);

pressWindow("k", { ctrlKey: true });
check("Ctrl+K também abre", ws.open === true);
type("avenida brasilia");
ws.input.dispatch("keydown", { key: "Enter" });
check("ir até uma rua também funciona", ws.open === false && cam.center && Number.isFinite(cam.center.x));

pressWindow("F9");
type("piscina");
check("sem ?properties=, a piscina avisa que não está desenhada", /não desenhado/.test(ws.list.children[0].textContent));
scene.chunkManager.properties = { all: true };
type("piscina");
check("com ?properties=all, não avisa", !/não desenhado/.test(ws.list.children[0].textContent));
ws.input.dispatch("keydown", { key: "Escape" });
check("Esc fecha a barra", ws.open === false);

ws.destroy();
check("destruir remove a barra", ws.el.removed === true && (windowListeners.keydown || []).every(f => f !== ws.onWindowKey));

console.log(`\n${passes} verificações ok, ${failures} falhas`);
process.exit(failures ? 1 : 0);
