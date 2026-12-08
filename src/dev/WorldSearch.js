// Busca do modo dev (F9 ou Ctrl+K): procura itens e construções do mundo e leva a câmera até eles.
// Só existe em desenvolvimento (WorldScene a importa dentro de `import.meta.env.DEV`).
// A lógica de busca está em worldSearchCore.js; aqui ficam só a barra (DOM) e o movimento da câmera.
import { buildSearchIndex, searchIndex } from "./worldSearchCore.js";
import { PILOT_LOTS } from "../scenes/houses/PropertyRenderer.js";

const PPM = 16;
const CSS = `
.wsr{position:fixed;left:50%;top:10px;transform:translateX(-50%);width:440px;max-width:calc(100vw - 20px);z-index:1600;
 background:rgba(14,26,20,.94);color:#d8e6c5;font:12px/1.35 Consolas,monospace;border:1px solid #3d5a47;
 border-radius:6px;padding:8px;box-sizing:border-box;display:none}
.wsr.open{display:block}
.wsr input{width:100%;box-sizing:border-box;font:inherit;font-size:13px;padding:6px 8px;background:#0e1a14;color:#ffdf78;
 border:1px solid #3d5a47;border-radius:4px;outline:none}
.wsr input:focus{border-color:#ffdf78}
.wsr .res{margin-top:6px;max-height:50vh;overflow:auto}
.wsr .row{display:flex;justify-content:space-between;gap:8px;padding:3px 5px;border-radius:3px;cursor:pointer}
.wsr .row.sel,.wsr .row:hover{background:#26402f}
.wsr .row .l{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsr .row .r{white-space:nowrap;color:#8fb09a}
.wsr .row .off{color:#ffb86b}
.wsr .foot{margin-top:6px;color:#7f9a88;font-size:11px}
`;

export class WorldSearch {
  constructor(scene) {
    this.scene = scene;
    this.index = null;
    this.results = [];
    this.selected = 0;
    this.open = false;
    this.build();
    this.onWindowKey = e => {
      if (e.key === "F9" || (e.ctrlKey && (e.key === "k" || e.key === "K"))) {
        e.preventDefault();
        this.setOpen(!this.open);
      }
    };
    window.addEventListener("keydown", this.onWindowKey, true);
  }

  build() {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    this.style = style;
    this.el = document.createElement("div");
    this.el.className = "wsr";
    for (const type of ["pointerdown", "mousedown", "wheel", "contextmenu", "click"]) {
      this.el.addEventListener(type, e => e.stopPropagation());
    }
    this.input = document.createElement("input");
    this.input.type = "text";
    this.input.placeholder = "Buscar: piscina, edícula, mangueira, Avenida Brasília, portão, lote…";
    this.input.autocomplete = "off";
    this.input.spellcheck = false;
    // Teclas digitadas aqui não podem chegar ao jogo (WASD, espaço, setas).
    for (const type of ["keydown", "keyup", "keypress"]) {
      this.input.addEventListener(type, e => { if (e.key !== "F9") e.stopPropagation(); });
    }
    this.input.addEventListener("keydown", e => this.onInputKey(e));
    this.input.addEventListener("input", () => this.refresh());
    this.list = document.createElement("div");
    this.list.className = "res";
    this.foot = document.createElement("div");
    this.foot.className = "foot";
    this.el.append(this.input, this.list, this.foot);
    document.body.appendChild(this.el);
  }

  setOpen(open) {
    this.open = open;
    this.el.classList.toggle("open", open);
    if (!open) { this.input.blur(); return; }
    // Solta teclas que o jogo achava que estavam apertadas antes de a caixa ganhar o foco.
    this.scene.input?.keyboard?.resetKeys?.();
    this.input.focus();
    this.input.select();
    if (!this.index) this.ensureIndex();
    else this.refresh();
  }

  // Dentro do jogo o mapa chega em pedaços (chunks) e `scene.mapData` NÃO tem os lotes, só ruas.
  // Por isso a busca lê o map.json completo (cerca de 700 KB, mesmo conteúdo que gerou as chunks).
  async ensureIndex() {
    if (this.indexing) return;
    this.indexing = true;
    this.foot.textContent = "Carregando o mapa e indexando (só na primeira vez)…";
    try {
      const response = await fetch(`${import.meta.env?.BASE_URL ?? "/"}data/map.json`, { cache: "no-store" });
      if (!response.ok) throw new Error(`map.json: HTTP ${response.status}`);
      const full = await response.json();
      await new Promise(resolve => setTimeout(resolve, 30)); // deixa a mensagem aparecer antes de travar
      const manager = this.scene.chunkManager;
      this.index = buildSearchIndex({ mapData: full, roadSegs: manager.wallRoadSegments || [] });
      const s = this.index.stats;
      console.info(`[busca] índice pronto em ${s.ms.toFixed(0)} ms: ${s.lots} lotes, ${s.houses} casas, ${s.plants} plantas, ${s.streets} ruas`);
      this.refresh();
    } catch (error) {
      console.error("[busca] falha ao montar o índice", error);
      this.foot.textContent = `Não consegui montar o índice: ${error.message}`;
    } finally {
      this.indexing = false;
    }
  }

  origin() {
    const view = this.scene.cameras.main.worldView;
    return { x: view.centerX, y: view.centerY };
  }

  // O item está desenhado agora? (propriedades só aparecem com ?properties=)
  isDrawn(e) {
    const m = this.scene.chunkManager;
    if (e.kind === "casa") return !!m.houses;
    if (e.kind === "portao") return !!this.scene.v4Preview;
    if (e.kind === "propriedade" || e.kind === "planta") {
      return !!m.properties && (m.properties.all || PILOT_LOTS.has(e.lotKey));
    }
    return true;
  }

  refresh() {
    if (!this.index) return;
    const q = this.input.value;
    const { total, results } = searchIndex(this.index, q, { origin: this.origin(), limit: 12 });
    this.results = results;
    this.selected = Math.min(this.selected, Math.max(0, results.length - 1));
    this.list.textContent = "";
    results.forEach((e, i) => {
      const row = document.createElement("div");
      row.className = "row" + (i === this.selected ? " sel" : "");
      const l = document.createElement("span");
      l.className = "l";
      l.textContent = `${e.label} · ${e.detail}`;
      const r = document.createElement("span");
      r.className = "r";
      const meters = Math.round(e.distance / PPM);
      r.textContent = `${meters} m`;
      if (!this.isDrawn(e)) {
        const off = document.createElement("span");
        off.className = "off";
        off.textContent = " não desenhado";
        r.appendChild(off);
      }
      row.append(l, r);
      row.addEventListener("click", () => this.choose(i));
      this.list.appendChild(row);
    });
    const s = this.index.stats;
    this.foot.textContent = q.trim()
      ? `${total} resultado(s)${total > results.length ? ` (mostrando ${results.length} mais perto)` : ""} · ↑↓ Enter · F9 fecha`
      : `${s.houses} casas · ${s.plants} plantas · ${s.streets} ruas · F9 fecha`;
  }

  onInputKey(e) {
    if (e.key === "Escape" || e.key === "F9") { e.preventDefault(); this.setOpen(false); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!this.results.length) return;
      this.selected = (this.selected + (e.key === "ArrowDown" ? 1 : -1) + this.results.length) % this.results.length;
      this.refresh();
    } else if (e.key === "Enter") {
      e.preventDefault();
      this.choose(this.selected);
    }
  }

  choose(i) {
    const entry = this.results[i];
    if (!entry) return;
    if (!this.goTo(entry)) return;
    this.setOpen(false);
  }

  // Liga a câmera livre (se preciso), centraliza no item e marca o lugar com um círculo piscando.
  goTo(entry) {
    const fc = this.scene.devFreeCam;
    if (!fc) { this.foot.textContent = "A câmera livre ainda está carregando; tente de novo."; return false; }
    if (fc.returning) { this.foot.textContent = "A câmera está voltando ao personagem; tente de novo."; return false; }
    if (!fc.active) fc.enable();
    const cam = fc.camera;
    cam.setZoom(Math.max(fc.cfg.minZoom, Math.min(fc.cfg.maxZoom, entry.zoom || 1.5)));
    cam.centerOn(entry.x, entry.y);
    fc.fx = cam.scrollX;
    fc.fy = cam.scrollY;
    fc.applyFreeBounds();
    cam.scrollX = fc.fx;
    cam.scrollY = fc.fy;
    fc.hudDirty = true;
    this.mark(entry);
    console.info(`[busca] ${entry.label} · ${entry.detail} em (${Math.round(entry.x)}, ${Math.round(entry.y)})`);
    return true;
  }

  mark(entry) {
    const scene = this.scene;
    const g = scene.add.graphics().setDepth(100000);
    const radius = 36 / Math.max(0.3, scene.cameras.main.zoom);
    g.lineStyle(Math.max(2, 3 / scene.cameras.main.zoom), 0xffdf78, 1);
    g.strokeCircle(entry.x, entry.y, radius);
    g.lineStyle(Math.max(1, 2 / scene.cameras.main.zoom), 0xffffff, 0.9);
    g.strokeCircle(entry.x, entry.y, radius * 0.55);
    scene.hudCamera?.ignore(g);
    scene.tweens.add({
      targets: g, alpha: { from: 1, to: 0.15 }, duration: 380, yoyo: true, repeat: 6,
      onComplete: () => g.destroy()
    });
  }

  destroy() {
    window.removeEventListener("keydown", this.onWindowKey, true);
    this.el?.remove();
    this.style?.remove();
  }
}
