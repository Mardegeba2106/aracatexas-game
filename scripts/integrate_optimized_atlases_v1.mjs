import fs from "node:fs";
const path = "src/scenes/WorldScene.js";
let source = fs.readFileSync(path, "utf8");
const EOL = source.includes("\r\n") ? "\r\n" : "\n";
function once(oldText, newText, label) {
  const count = source.split(oldText).length - 1;
  if (count !== 1) throw new Error(label + ": expected one match, got " + count);
  source = source.replace(oldText, newText);
}
once('const compactaMatchBase = "assets/environment/compacta-matched-v3/";',
     'const compactaMatchBase = "assets/environment/compacta-matched-v3/";' + EOL + '    const compactaMatchAtlasBase = "assets/environment/optimized-atlases-v1/compacta-matched-v3/";',
     "V3 bases");
once('assetUrl(compactaMatchBase + name + ".png"),',
     'assetUrl(compactaMatchAtlasBase + name + ".png"),', "V3 PNG path");
once('assetUrl(compactaMatchBase + name + ".json")',
     'assetUrl(compactaMatchAtlasBase + name + ".json")', "V3 JSON path");
once('const compactaProfileBase = "assets/environment/compacta-profiles-v1/";',
     'const compactaProfileBase = "assets/environment/compacta-profiles-v1/";' + EOL + '    const compactaOptimizedBase = "assets/environment/optimized-atlases-v1/compacta-profiles-v1/";',
     "compacta bases");
for (const file of ["compacta_pilot_v1","compacta_96x112_pilot_v1","compacta_96x112_dp2_v1","compacta_96x96_pd_v1"]) {
  once('assetUrl(compactaProfileBase + "' + file + '.png"),',
       'assetUrl(compactaOptimizedBase + "' + file + '.png"),', file + " PNG");
  once('assetUrl(compactaProfileBase + "' + file + '.json")',
       'assetUrl(compactaOptimizedBase + "' + file + '.json")', file + " JSON");
}
once('assetUrl(compactaProfileBase + file + ".png"),',
     'assetUrl(compactaOptimizedBase + file + ".png"),', "compacta batch PNG");
once('assetUrl(compactaProfileBase + file + ".json")',
     'assetUrl(compactaOptimizedBase + file + ".json")', "compacta batch JSON");
once('    for (const familyId of ARCHITECTURE_FAMILY_IDS) {',
     '    const optimizedFamilyIds = new Set(["casa_ampla_varanda", "terrea_intermediaria"]);' + EOL + '    for (const familyId of ARCHITECTURE_FAMILY_IDS) {',
     "family selection");
once('assetUrl(architectureFamilyBase + file + ".png")',
     'assetUrl((optimizedFamilyIds.has(familyId) ? "assets/environment/optimized-atlases-v1/architecture-families-v1/" : architectureFamilyBase) + file + ".png")',
     "family PNG path");
once('assetUrl(architectureFamilyBase + file + ".json")',
     'assetUrl((optimizedFamilyIds.has(familyId) ? "assets/environment/optimized-atlases-v1/architecture-families-v1/" : architectureFamilyBase) + file + ".json")',
     "family JSON path");
fs.writeFileSync(path, source, "utf8");
console.log("WorldScene now loads only optimized atlases whose texture area is smaller.");
