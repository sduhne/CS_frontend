// The page's solver against exact solutions (files made by tools/spin6_check.py): node tools/spin6_compare.js [--passes N] file.json ...
// Without --passes the tables are solved as the page solves them (the coach's own number of passes and its rule for stopping).
const path = require("path");
const fs = require("fs");
const Spin6 = require(path.join(__dirname, "..", "guide", "six", "engine.js"));
const E = Spin6.create(require(path.join(__dirname, "..", "guide", "six", "eq.js")), process.env.SPIN6_NO_THREE ? null : require(path.join(__dirname, "..", "guide", "six", "three.js")));
const C = require(path.join(__dirname, "..", "guide", "six", "coach.js")).create(E);

const args = process.argv.slice(2);
let passes = 0;
if (args[0] === "--passes") { passes = +args[1]; args.splice(0, 2); }
const pop = (x) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };
const rows = [], byKind = {};
for (const file of args) {
  const d = JSON.parse(fs.readFileSync(file, "utf8"));
  const t0 = Date.now();
  let sol;
  if (passes) sol = E.solve({stacks: d.stacks, prizes: d.prizes}, {iters: passes});
  else { const t = C.table({stacks: d.stacks, prizes: d.prizes}), run = t.main(); t.advance(run, 1e9); sol = run.sol; }
  const ms = Date.now() - t0, T = sol.T, f = T.full, top = Math.max(...d.stacks), D = new Float64Array(169);
  const band = Math.max(0.05, 0.008 * top);
  let loss = 0, nodes = 0, worst = 0, worstAt = "", differ = 0;
  for (const node of d.nodes) {
    const bits = pop(node.mask);
    if (bits > 2 || node.trembled || node.samples <= 0) continue;
    const id = sol.id(node.player, node.mask);
    if (!sol.R[id]) continue;
    sol.delta(node.player, id - node.player * f, D);
    let l = 0, df = 0, wj = 0, we = 0;
    for (let h = 0; h < 169; h++) {
      const c = E.COMBOS[h] / 1326, e = node.ev[h] / 100, j = D[h] * T.scale;
      if (j > 0) wj += c;
      if (e > 0) we += c;
      if ((j > 0) !== (e > 0)) { l += c * Math.abs(e); if (Math.abs(e) >= band) df += c; }
    }
    loss += l; differ += df; nodes++;
    if (l > worst) { worst = l; worstAt = `${node.player}:${node.mask} ${(100 * wj).toFixed(0)}% for ${(100 * we).toFixed(0)}%`; }
    const kind = bits === 0 ? "first in" : bits === 1 ? "one all-in" : "two all-ins";
    const k = byKind[kind] || (byKind[kind] = {loss: 0, n: 0, differ: 0});
    k.loss += l; k.n++; k.differ += df;
  }
  rows.push({name: d.name, n: d.stacks.length, loss: loss / nodes, differ: differ / nodes, worst, worstAt, ms, nodes});
}
console.log("table                          decisions   bb lost a decision   hands that differ   the worst decision                 ms");
for (const r of rows) {
  console.log(`${r.name.padEnd(30)} ${String(r.nodes).padStart(6)}        ${r.loss.toFixed(4)}             ${(100 * r.differ).toFixed(2).padStart(5)}%        ${r.worst.toFixed(3)} at ${r.worstAt.padEnd(22)} ${String(r.ms).padStart(5)}`);
}
for (const [kind, k] of Object.entries(byKind)) console.log(`${kind.padEnd(12)} ${k.n} decisions: ${(k.loss / k.n).toFixed(4)}bb lost a decision, ${(100 * k.differ / k.n).toFixed(2)}% of hands differ beyond the close band`);
