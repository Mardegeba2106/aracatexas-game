import fs from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
const root = "C:/Users/guilh/Desktop/python/aracatexas-game";
const scenePath = root + "/src/scenes/WorldScene.js";
const mainPath = root + "/src/main.js";
const chromePath = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = "C:/Temp/aracatexas-benchmark-profile";
const optimizedSource = fs.readFileSync(scenePath, "utf8");
const mainOriginal = fs.readFileSync(mainPath, "utf8");
const baselineSource = execFileSync("git", ["show", "HEAD:src/scenes/WorldScene.js"], { cwd: root, encoding: "utf8" });
if (!mainOriginal.includes("new Phaser.Game(config);")) throw new Error("Phaser init not found");
const mainInstrumented = mainOriginal.replace("new Phaser.Game(config);", "window.__araGame = new Phaser.Game(config);");
let server, chrome, ws;
const pending = new Map(); let nextId = 1;
function cdp(method, params = {}) {
 const id=nextId++;
 return new Promise((resolve,reject)=>{ const timer=setTimeout(()=>{pending.delete(id);reject(new Error("CDP timeout "+method));},15000); pending.set(id,{resolve,reject,timer}); ws.send(JSON.stringify({id,method,params})); });
}
async function evaluate(expression) {
 const r=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails) throw new Error(r.exceptionDetails.text||"Runtime evaluate failed");
 return r.result?.value;
}
async function waitForGame(label) {
 const end=Date.now()+90000;
 while(Date.now()<end){ try { if(await evaluate('(() => { const g=window.__araGame; const s=g?.scene?.getScene("WorldScene"); return !!(s && s.mapData && s.chunkManager && s.chunkManager.loaded.size>0); })()')) return; } catch {} await sleep(500); }
 throw new Error(label+" world load timeout");
}
async function runVersion(label,source) {
 fs.writeFileSync(scenePath,source,"utf8");
 await cdp("Page.reload",{ignoreCache:true});
 await waitForGame(label);
 await sleep(5000);
 const result=await evaluate('(() => { const s=window.__araGame.scene.getScene("WorldScene"); const m=s.performanceMetrics; const entries=performance.getEntriesByType("resource").filter(e => e.name.toLowerCase().endsWith(".png") && /compacta|architecture_candidate/i.test(e.name)); const tex=Object.entries(s.textures.list).filter(([k,t]) => /compacta|architecture-family/i.test(k)).map(([key,t]) => { const src=t.source?.[0]; return {key,w:src?.width||0,h:src?.height||0}; }); const fps=m.history.slice(-4).map(x=>Number(x.fps.toFixed(2))); const frames=m.history.slice(-4).map(x=>Number(x.frameMs.toFixed(2))); return {fpsSamples:fps,frameMsSamples:frames,fpsAverage:fps.length?Number((fps.reduce((a,b)=>a+b,0)/fps.length).toFixed(2)):0,frameMsAverage:frames.length?Number((frames.reduce((a,b)=>a+b,0)/frames.length).toFixed(2)):0,fpsMin:fps.length?Math.min(...fps):0,atlasPngCount:entries.length,atlasEncodedBytes:entries.reduce((a,e)=>a+(e.encodedBodySize||0),0),atlasTransferBytes:entries.reduce((a,e)=>a+(e.transferSize||0),0),atlasLoadSpanMs:entries.length?Math.max(...entries.map(e=>e.responseEnd))-Math.min(...entries.map(e=>e.startTime)):0,atlasDurationMs:entries.reduce((a,e)=>a+e.duration,0),textureCount:tex.length,texturePixels:tex.reduce((a,t)=>a+t.w*t.h,0),textureMiB:tex.reduce((a,t)=>a+t.w*t.h*4,0)/1048576,textures:tex,loadedChunks:s.chunkManager.loaded.size,visibleChunks:s.chunkManager.visibleKeys.size,jsHeapMiB:performance.memory?.usedJSHeapSize?performance.memory.usedJSHeapSize/1048576:null}; })()');
 result.version=label; result.sampleWindowMs=20000; return result;
}
try {
 fs.writeFileSync(mainPath,mainInstrumented,"utf8");
 server=spawn("cmd.exe",["/c","npm run dev -- --host 127.0.0.1 --port 4173 --strictPort"],{cwd:root,windowsHide:true,stdio:"ignore"});
 for(let i=0;i<40;i++){try{await fetch("http://127.0.0.1:4173/");break;}catch{await sleep(500);}}
 chrome=spawn(chromePath,["--headless=new","--no-sandbox","--disable-background-timer-throttling","--disable-renderer-backgrounding","--disable-backgrounding-occluded-windows","--enable-unsafe-swiftshader","--remote-debugging-port=9222","--user-data-dir="+profile,"--window-size=1280,720","http://127.0.0.1:4173/"],{windowsHide:true,stdio:"ignore"});
 let target;
 for(let i=0;i<40;i++){try{const tabs=await(await fetch("http://127.0.0.1:9222/json")).json();target=tabs.find(x=>x.type==="page");if(target)break;}catch{}await sleep(500);}
 if(!target)throw new Error("Chrome CDP startup failed");
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
 ws.addEventListener("message",event=>{const msg=JSON.parse(event.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);clearTimeout(p.timer);msg.error?p.reject(new Error(msg.error.message)):p.resolve(msg.result);}});
 await cdp("Page.enable");await cdp("Runtime.enable");await cdp("Network.enable");await cdp("Network.setCacheDisabled",{cacheDisabled:true});
 const baseline=await runVersion("original",baselineSource);
 const optimized=await runVersion("otimizada",optimizedSource);
 const delta={textureMiB_saved:Number((baseline.textureMiB-optimized.textureMiB).toFixed(2)),textureMiB_reductionPct:Number(((1-optimized.textureMiB/baseline.textureMiB)*100).toFixed(1)),atlasEncodedBytes_saved:baseline.atlasEncodedBytes-optimized.atlasEncodedBytes,atlasEncodedReductionPct:Number(((1-optimized.atlasEncodedBytes/baseline.atlasEncodedBytes)*100).toFixed(1)),fpsDelta:Number((optimized.fpsAverage-baseline.fpsAverage).toFixed(2)),frameMsDelta:Number((optimized.frameMsAverage-baseline.frameMsAverage).toFixed(2))};
 const report={date:new Date().toISOString(),environment:"Chrome headless 1280x720 SwiftShader; cache disabled; 5s warmup + 20s per version",baseline,optimized,delta};
 fs.writeFileSync(root+"/reports/atlas-runtime-benchmark-v1.json",JSON.stringify(report,null,2),"utf8");console.log(JSON.stringify(report,null,2));
} finally {fs.writeFileSync(scenePath,optimizedSource,"utf8");fs.writeFileSync(mainPath,mainOriginal,"utf8");try{ws?.close();}catch{}try{chrome?.kill();}catch{}try{server?.kill();}catch{}}
