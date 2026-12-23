import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const url = process.argv[2] || "http://127.0.0.1:5173/?properties=all";
const port = 9334;
const chromePaths = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
];
const exe = chromePaths.find(candidate => fs.existsSync(candidate));
if (!exe) throw new Error("Chrome/Edge não encontrado.");

const profile = path.join(os.tmpdir(), "aracatexas_npc_runtime_profile");
fs.rmSync(profile, { recursive: true, force: true });
const browser = spawn(exe, [
  "--headless=new",
  `--remote-debugging-port=${port}`,
  "--window-size=1280,720",
  `--user-data-dir=${profile}`,
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
  "--no-first-run",
  "--no-default-browser-check",
  "about:blank"
], { stdio: "ignore" });

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const errors = [];
let ws;
let commandId = 0;
const pending = new Map();

async function connect() {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = tabs.find(tab => tab.type === "page");
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        break;
      }
    } catch { /* Chrome ainda iniciando */ }
    await sleep(250);
  }
  if (!ws) throw new Error("DevTools não iniciou.");
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    } else if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.exception?.description || "Runtime exception");
    } else if (message.method === "Runtime.consoleAPICalled" &&
      message.params.type === "error") {
      errors.push(message.params.args.map(arg => arg.value ?? arg.description).join(" "));
    }
  };
}

function send(method, params = {}) {
  return new Promise(resolve => {
    const id = ++commandId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const response = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true
  });
  if (response.result?.exceptionDetails) {
    throw new Error(response.result.exceptionDetails.exception?.description ||
      response.result.exceptionDetails.text);
  }
  return response.result?.result?.value;
}

try {
  await connect();
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url });

  let initial = null;
  for (let attempt = 0; attempt < 90; attempt++) {
    await sleep(400);
    initial = await evaluate(`(() => {
      const scene = window.__araScene;
      if (!scene?.player || !scene.npcNavigationStats) return null;
      return {
        npcCount: scene.npcs.length,
        player: { x: scene.player.x, y: scene.player.y },
        view: { x: scene.cameras.main.worldView.x, y: scene.cameras.main.worldView.y, right: scene.cameras.main.worldView.right, bottom: scene.cameras.main.worldView.bottom },
        entryRoutes: scene.npcs.filter(npc => Boolean(npc.entryTargetNodeId)).length,
        entryCandidateCount: scene.getNpcEntryCandidates(scene.player, scene.getNpcViewBounds(scene.player)).length,
        onScreenAtSpawn: scene.npcs.filter(npc => { const p = npc.brain.position; const v = scene.cameras.main.worldView; return p.x >= v.x - 100 && p.x <= v.right + 100 && p.y >= v.y - 100 && p.y <= v.bottom + 100; }).length,
        visibleSpritesAtSpawn: scene.npcs.filter(npc => npc.sprite.visible).length,
        markerCount: scene.npcs.filter(npc => Boolean(npc.marker)).length,
        spriteTints: scene.npcs.map(npc => npc.sprite.tintTopLeft),
        graph: scene.npcNavigationStats,
        lodTiers: scene.npcs.map(npc => npc.lodTier),
        lodStats: scene.npcLodStats,
        states: scene.npcs.map(npc => npc.brain.state),
        positions: scene.npcs.map(npc => [npc.brain.position.x, npc.brain.position.y])
      };
    })()`);
    if (initial?.npcCount > 0) break;
  }

  if (!initial?.npcCount) throw new Error("A cena carregou sem NPCs ativos.");
  if (initial.npcCount < 48 || initial.npcCount > 64) throw new Error(`Esperados entre 48 e 64 NPCs, encontrados ${initial.npcCount}.`);
  if (initial.markerCount !== initial.npcCount) throw new Error("Há NPC sem marcador de perfil.");
  if (initial.spriteTints.some(tint => tint !== 0xffffff)) {
    throw new Error("Um NPC ainda está recebendo tint no sprite inteiro.");
  }
  console.log("LOD DISTRIBUTION", JSON.stringify({ npcCount: initial.npcCount, tiers: initial.lodTiers.reduce((counts, tier) => { counts[tier] = (counts[tier] || 0) + 1; return counts; }, {}), stats: initial.lodStats }));
  console.log("NATURAL SPAWN", JSON.stringify({ entryRoutes: initial.entryRoutes, entryCandidateCount: initial.entryCandidateCount, onScreenAtSpawn: initial.onScreenAtSpawn, visibleSpritesAtSpawn: initial.visibleSpritesAtSpawn }));
  if (initial.entryRoutes < 2) throw new Error(`Esperadas ao menos 2 rotas de entrada reais, encontradas ${initial.entryRoutes}.`);
  if (initial.onScreenAtSpawn !== 0) throw new Error(`NPCs nasceram no enquadramento: ${initial.onScreenAtSpawn}.`);
  if (initial.visibleSpritesAtSpawn > 0 && initial.onScreenAtSpawn !== 0) throw new Error("Um sprite foi habilitado antes de cruzar a borda da câmera.");
  for (const tier of ["medium", "far", "sleep"]) {
    if (!initial.lodTiers.includes(tier)) throw new Error(`LOD não distribuiu NPCs no nível ${tier}.`);
  }
  console.log("INICIAL", JSON.stringify(initial));

  await evaluate("(() => { const scene = window.__araScene; for (let step = 0; step < 120; step++) scene.updateNpcPopulation(100); return true; })()");
  const after = await evaluate(`(() => {
    const scene = window.__araScene;
    return {
      npcCount: scene.npcs.length,
      markerCount: scene.npcs.filter(npc => Boolean(npc.marker)).length,
      spriteTints: scene.npcs.map(npc => npc.sprite.tintTopLeft),
      states: scene.npcs.map(npc => npc.brain.state),
      activities: scene.npcs.map(npc => npc.brain.activity),
      positions: scene.npcs.map(npc => [npc.brain.position.x, npc.brain.position.y]),
      visible: scene.npcLodStats.visible,
      onScreen: scene.npcs.filter(npc => { const p = npc.brain.position; const v = scene.cameras.main.worldView; return p.x >= v.x && p.x <= v.right && p.y >= v.y && p.y <= v.bottom; }).length,
      entered: scene.npcs.filter(npc => !npc.entering && npc.entryTargetNodeId === null).length,
      blocked: scene.npcs.map(npc => scene.isBlocked(
        npc.brain.position.x, npc.brain.position.y, npc.brain.radius, true
      ))
    };
  })()`);

  const moved = after.positions.filter((position, index) =>
    Math.hypot(
      position[0] - initial.positions[index][0],
      position[1] - initial.positions[index][1]
    ) > 2
  ).length;

  console.log("DEPOIS", JSON.stringify({ ...after, movedNpcs: moved, consoleErrors: errors }));
  if (after.npcCount !== initial.npcCount) throw new Error("Contagem de NPCs mudou durante o teste.");
  if (after.markerCount !== after.npcCount) throw new Error("Há NPC sem marcador de perfil.");
  if (after.spriteTints.some(tint => tint !== 0xffffff)) throw new Error("Tint de perfil continua aplicado ao sprite inteiro.");
  if (moved < Math.min(2, initial.npcCount)) throw new Error("Menos de dois NPCs se deslocaram.");
  if (after.onScreen < 1) throw new Error("Nenhum NPC cruzou a borda real da câmera caminhando.");
  if (errors.length) throw new Error("Foram observados erros no console: " + errors.join(" | "));

  const destination = await evaluate("(() => { const scene = window.__araScene; const origin = { x: scene.player.x, y: scene.player.y }; const samples = []; for (let laneIndex = 0; laneIndex < scene.npcNavigationLanes.length; laneIndex += 12) { const lane = scene.npcNavigationLanes[laneIndex]; const indexes = [0, Math.floor((lane.points.length - 1) / 2), lane.points.length - 1]; for (const pointIndex of indexes) { const point = lane.points[pointIndex]; const distance = Math.hypot(point.x - origin.x, point.y - origin.y); if (distance > 6200 && distance < 8500) samples.push({ x: point.x, y: point.y, distance }); } } let best = null; let bestScore = -1; for (const candidate of samples) { let nearby = 0; for (const lane of scene.npcNavigationLanes) { let nearest = Infinity; for (const point of lane.points) { const distance = Math.hypot(point.x - candidate.x, point.y - candidate.y); if (distance < nearest) nearest = distance; } if (nearest <= 3400) nearby++; } if (nearby > bestScore) { best = { ...candidate, nearby }; bestScore = nearby; } } return best; })()");
  if (!destination || destination.nearby < 30) {
    throw new Error("Não foi encontrada uma região distante com calçadas suficientes para validar o streaming.");
  }
  await evaluate("(() => { const scene = window.__araScene; scene.player.setPosition(" + destination.x + ", " + destination.y + "); scene.cameras.main.centerOn(" + destination.x + ", " + destination.y + "); return true; })()");
  await sleep(500);
  const immediate = await evaluate("(() => { const scene = window.__araScene; const view = scene.cameras.main.worldView; const inside = scene.npcs.filter(npc => npc.brain.position.x >= view.x - 100 && npc.brain.position.x <= view.right + 100 && npc.brain.position.y >= view.y - 100 && npc.brain.position.y <= view.bottom + 100).length; return { inside, visibleSprites: scene.npcs.filter(npc => npc.sprite.visible).length, entryRoutes: scene.npcs.filter(npc => Boolean(npc.entryTargetNodeId)).length }; })()");
  console.log("IMMEDIATE REMOTE SPAWN", JSON.stringify(immediate));
  if (immediate.inside > 0 || immediate.visibleSprites > 0) throw new Error("NPC foi reposicionado dentro da tela na entrada da nova região.");
  await evaluate("(() => { const scene = window.__araScene; for (let step = 0; step < 180; step++) scene.updateNpcPopulation(100); return true; })()");

  const streamed = await evaluate("(() => { const scene = window.__araScene; const localCount = scene.npcs.filter(npc => Math.hypot(npc.brain.position.x - scene.player.x, npc.brain.position.y - scene.player.y) <= 3400).length; const recyclableNow = scene.npcs.filter(npc => Math.hypot(npc.brain.position.x - scene.player.x, npc.brain.position.y - scene.player.y) > 3760).length; const candidatesNow = scene.getNpcSpawnCandidates({ x: scene.player.x, y: scene.player.y }, 3400, 58).length; const blockedCount = scene.npcs.filter(npc => scene.isBlocked(npc.brain.position.x, npc.brain.position.y, npc.brain.radius, true)).length; const onScreen = scene.npcs.filter(npc => { const p = npc.brain.position; const v = scene.cameras.main.worldView; return p.x >= v.x && p.x <= v.right && p.y >= v.y && p.y <= v.bottom; }).length; return { npcCount: scene.npcs.length, localCount, recycled: scene.npcPopulationRecycleCount, recyclableNow, candidatesNow, blockedCount, onScreen, anchor: scene.npcPopulationLastAnchor, refreshAccumulatorMs: scene.npcPopulationRefreshAccumulatorMs, player: { x: scene.player.x, y: scene.player.y }, visible: scene.npcLodStats.visible, lod: scene.npcLodStats, destination: " + JSON.stringify(destination) + " }; })()");
  console.log("STREAMING", JSON.stringify(streamed));
  if (streamed.npcCount < 48 || streamed.npcCount > 64) {
    throw new Error("A população saiu do limite configurado depois da exploração.");
  }
  if (streamed.localCount < 32) {
    throw new Error("A região explorada não foi repovoada: apenas " + streamed.localCount + " NPCs locais.");
  }
  if (streamed.recycled < 1) {
    throw new Error("Nenhum NPC distante foi reaproveitado na nova região.");
  }
  if (streamed.onScreen < 1) {
    throw new Error("Nenhum NPC cruzou a borda real da câmera na região remota.");
  }
  if (streamed.visible < 2) {
    throw new Error("Os NPCs não conseguiram entrar naturalmente na região: apenas " + streamed.visible + " próximos/visíveis.");
  }
  if (streamed.blockedCount > 0) {
    throw new Error("Há NPCs dentro de obstáculos depois do streaming: " + streamed.blockedCount);
  }

  const firstRecycleCount = streamed.recycled;
  await evaluate("(() => { const scene = window.__araScene; scene.player.setPosition(" + initial.player.x + ", " + initial.player.y + "); scene.cameras.main.centerOn(" + initial.player.x + ", " + initial.player.y + "); return true; })()");
  await sleep(500);
  const immediateReturn = await evaluate("(() => { const scene = window.__araScene; const view = scene.cameras.main.worldView; return scene.npcs.filter(npc => npc.brain.position.x >= view.x - 100 && npc.brain.position.x <= view.right + 100 && npc.brain.position.y >= view.y - 100 && npc.brain.position.y <= view.bottom + 100).length; })()");
  if (immediateReturn > 0) throw new Error("NPC foi reposicionado imediatamente dentro da tela ao retornar.");
  await evaluate("(() => { const scene = window.__araScene; for (let step = 0; step < 180; step++) scene.updateNpcPopulation(100); return true; })()");
  const returned = await evaluate("(() => { const scene = window.__araScene; const localCount = scene.npcs.filter(npc => Math.hypot(npc.brain.position.x - scene.player.x, npc.brain.position.y - scene.player.y) <= 3400).length; const onScreen = scene.npcs.filter(npc => { const p = npc.brain.position; const v = scene.cameras.main.worldView; return p.x >= v.x && p.x <= v.right && p.y >= v.y && p.y <= v.bottom; }).length; return { npcCount: scene.npcs.length, localCount, recycled: scene.npcPopulationRecycleCount, visible: scene.npcLodStats.visible, onScreen, blockedCount: scene.npcs.filter(npc => scene.isBlocked(npc.brain.position.x, npc.brain.position.y, npc.brain.radius, true)).length }; })()");
  console.log("RETURN STREAMING", JSON.stringify(returned));
  if (returned.npcCount < 48 || returned.npcCount > 64 || returned.localCount < 32 ||
      returned.visible < 2 || returned.onScreen < 1 || returned.recycled <= firstRecycleCount || returned.blockedCount > 0) {
    throw new Error("A população não acompanhou corretamente a volta à região inicial.");
  }
  if (errors.length) throw new Error("Foram observados erros no console: " + errors.join(" | "));
  console.log("NPC RUNTIME: aprovado.");
} catch (error) {
  console.error("NPC RUNTIME: FALHOU:", error.message);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  browser.kill();
  await sleep(200);
}
