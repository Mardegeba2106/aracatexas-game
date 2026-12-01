// Resume um .cpuprofile do Node: tempo próprio (self) por função, para achar o custo real.
import fs from "node:fs";
const prof = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const nodes = new Map(prof.nodes.map(n => [n.id, n]));
const self = new Map();
const dt = prof.timeDeltas;
prof.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (dt[i] || 0)));
const byFn = new Map();
let total = 0;
for (const [id, us] of self) {
  const n = nodes.get(id), cf = n.callFrame;
  const key = `${cf.functionName || "(anon)"} ${cf.url.split(/[\\/]/).slice(-1)[0]}:${cf.lineNumber + 1}`;
  byFn.set(key, (byFn.get(key) || 0) + us);
  total += us;
}
const only = process.argv[3] || "";
const rows = [...byFn.entries()].filter(([k]) => !only || k.includes(only)).sort((a, b) => b[1] - a[1]).slice(0, 14);
console.log("total amostrado", (total / 1000).toFixed(0), "ms");
for (const [k, us] of rows) console.log(`${(us / 1000).toFixed(1).padStart(8)} ms  ${((us / total) * 100).toFixed(1).padStart(5)}%  ${k}`);
