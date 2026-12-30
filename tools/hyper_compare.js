// The Daily Hyper page's solver against exact solutions (files made by tools/hyper_check.py): node tools/hyper_compare.js file.json ...
// The tables are solved as the page solves them (the coach's own number of passes and its rule for stopping).
// HYPER_NO_DECK=1: without the tables for the folded players' cards, to see what they are worth.
const path = require("path");
const fs = require("fs");
const Spin6 = require(path.join(__dirname, "..", "guide", "six", "engine.js"));
const deck = process.env.HYPER_NO_DECK ? null : require(path.join(__dirname, "..", "guide", "hyper", "deck.js"));
const E = Spin6.create(require(path.join(__dirname, "..", "guide", "six", "eq.js")), require(path.join(__dirname, "..", "guide", "six", "three.js")), deck);
const C = require(path.join(__dirname, "..", "guide", "hyper", "coach.js")).create(E);

const pop = (x) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };
const rows = [], byKind = {};
for (const file of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(file, "utf8")), n = d.stacks.length;
  const t0 = Date.now();
  const t = C.table({stacks: d.stacks, ante: d.ante, tour: d.prizes.length > 1 ? {left: n, ladder: d.prizes} : null}), run = t.main();
  t.advance(run, 1e9);
  const sol = run.sol, ms = Date.now() - t0, T = sol.T, f = T.full, top = Math.max(...d.stacks), D = new Float64Array(169);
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
    if (l > worst) { worst = l; worstAt = `${t.names[node.player]}:${node.mask} ${(100 * wj).toFixed(0)}% for ${(100 * we).toFixed(0)}%`; }
    const kind = bits === 0 ? "first in" : bits === 1 ? "one all-in" : "two all-ins";
    const k = byKind[kind] || (byKind[kind] = {loss: 0, n: 0, differ: 0});
    k.loss += l; k.n++; k.differ += df;
  }
  rows.push({name: d.name, n, loss: loss / nodes, differ: differ / nodes, worst, worstAt, ms, nodes});
}
console.log("table                          decisions   bb lost a decision   hands that differ   the worst decision                 ms");
for (const r of rows) {
  console.log(`${r.name.padEnd(30)} ${String(r.nodes).padStart(6)}        ${r.loss.toFixed(4)}             ${(100 * r.differ).toFixed(2).padStart(5)}%        ${r.worst.toFixed(3)} at ${r.worstAt.padEnd(22)} ${String(r.ms).padStart(5)}`);
}
for (const [kind, k] of Object.entries(byKind)) console.log(`${kind.padEnd(12)} ${k.n} decisions: ${(k.loss / k.n).toFixed(4)}bb lost a decision, ${(100 * k.differ / k.n).toFixed(2)}% of hands differ beyond the close band`);
