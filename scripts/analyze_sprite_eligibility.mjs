import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRoadSegments, planLotWall, PPM } from "../src/scenes/lotWalls.js";
import { buildHouseSpec } from "../src/scenes/houses/index.js";
import { hashString } from "../src/scenes/houses/houseRng.js";
import { chooseHouseSprite } from "../src/scenes/environmentAssets.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "public", "data");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "public/assets/environment/expansao-visual/catalogo.json"), "utf8"));
const roadSegs = buildRoadSegments(JSON.parse(fs.readFileSync(path.join(dataDir, "roads-index.json"), "utf8")));
const lots = new Map();
for (const file of fs.readdirSync(path.join(dataDir, "chunks"))) {
  if (!file.endsWith(".json")) continue;
  const chunk = JSON.parse(fs.readFileSync(path.join(dataDir, "chunks", file), "utf8"));
  for (const lot of chunk.lots || []) {
    const add = (index, rings) => {
      if (rings?.length === 1) lots.set(lot.id + ":" + index, { lot, ring: rings[0].map(p => ({x:p[0]*PPM,y:-p[1]*PPM})) });
    };
    for (const src of lot.source_polygons || []) add(src.index, src.rings);
    if (lot.chunk_clipped === true) {
      const full = new Set(lot.full_polygon_indices || []);
      const idx = lot.polygon_indices || lot.polygons.map((_,i)=>i);
      lot.polygons.forEach((p,i)=>{if(full.has(idx[i]??i)) add(idx[i]??i,p);});
    } else lot.polygons.forEach((p,i)=>add(i,p));
  }
}
const histogram = {};
const selected = [];
let total=0, good=0;
for (const [key, item] of lots) {
  const plan = item.lot.wall_policy === "none" ? null : planLotWall(item.ring, {
    roadSegs, seed:hashString(item.lot.id), blockSeed:hashString(item.lot.block_id||"")
  });
  const res = buildHouseSpec({ lotKey:key, lotKind:item.lot.lot_kind??"regular", plan });
  if(!res.ok) continue;
  total++;
  const f=res.spec.frame;
  const angle=Math.atan2(Math.abs(f.u.y),Math.abs(f.u.x))*180/Math.PI;
  const k=f.facing+"_"+(angle<8?"0-8":angle<15?"8-15":angle<30?"15-30":angle<45?"30-45":"45+");
  histogram[k]=(histogram[k]||0)+1;
  const pick=chooseHouseSprite(res.spec,catalog);
  if(pick){
    good++;
    if(selected.length<12) selected.push({
      id:key, sprite:pick.id, facing:f.facing, angle:+angle.toFixed(2),
      scale:[+pick.scaleX.toFixed(2),+pick.scaleY.toFixed(2)],
      origin:f.origin, u:f.u, v:f.v, footprint:res.spec.footprint
    });
  }
}
console.log(JSON.stringify({totalGenerated:total,eligibleSprites:good,histogram,selected},null,2));
