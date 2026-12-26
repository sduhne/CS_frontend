// What the Spin & Gold 6-max solver and coach must keep doing: node tools/spin6_test.js  (tests/test_six.py runs it)
const assert = require("assert");
const path = require("path");
const six = path.join(__dirname, "..", "guide", "six");
const Spin6 = require(path.join(six, "engine.js")), Coach = require(path.join(six, "coach.js"));
const E = Spin6.create(require(path.join(six, "eq.js")), require(path.join(six, "three.js")));
const C = Coach.create(E);
const X4 = [2.5, 1.5];
const done = [];
const test = (name, fn) => { fn(); done.push(name); };
const wide = (D) => { let s = 0; for (let h = 0; h < 169; h++) if (D[h] > 0) s += E.COMBOS[h]; return s / 1326; };
const share = (out, codes) => { let s = 0; for (let h = 0; h < 169; h++) if (codes.includes(out.code[h])) s += E.COMBOS[h]; return s / 1326; };
const answer = (table, q) => { const ask = table.ask(q); while (!ask.step(1000)) { /* until it is solved */ } return ask; };
const H = E.HAND_INDEX;

test("prizes: Malmuth-Harville, by every order of finish", () => {
  const stacks = [50, 30, 20], prizes = [50, 30, 20], out = new Float64Array(3);
  E.prizeValues(stacks, stacks, prizes, [0, 1, 2], out);
  const brute = [0, 0, 0];
  for (const ord of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    let p = 1, rest = 100;
    ord.forEach((k) => { p *= stacks[k] / rest; rest -= stacks[k]; });
    ord.forEach((k, place) => { brute[k] += p * prizes[place]; });
  }
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(out[k] - brute[k]) < 1e-9, `player ${k}: ${out[k]} for ${brute[k]}`);
  assert.ok(Math.abs(out[0] + out[1] + out[2] - 100) < 1e-9);
});

test("prizes: of two players out in one hand, the one who had more chips finishes higher (GGPoker's rule)", () => {
  const out = new Float64Array(3);
  E.prizeValues([30, 0, 0], [15, 10, 5], X4, [0, 1, 2], out);
  assert.deepStrictEqual(Array.from(out), [2.5, 1.5, 0]);
  E.prizeValues([30, 0, 0], [20, 5, 5], X4, [2, 0, 1], out);          // equal chips: the one nearer the button's left
  assert.deepStrictEqual(Array.from(out), [2.5, 1.5, 0]);
  E.prizeValues([30, 0, 0], [20, 5, 5], X4, [2, 1, 0], out);
  assert.deepStrictEqual(Array.from(out), [2.5, 0, 1.5]);
});

test("heads-up with 10bb is the published push or fold game", () => {
  const sol = E.solve({stacks: [10, 10], prizes: X4}, {iters: 150});
  const sb = wide(sol.D[sol.id(0, 0)]), bb = wide(sol.D[sol.id(1, 1)]);
  assert.ok(sb > 0.55 && sb < 0.61, "small blind " + sb);
  assert.ok(bb > 0.35 && bb < 0.40, "big blind " + bb);
  /* two prizes change nothing heads-up: both players have the second one */
  const chips = E.solve({stacks: [10, 10], prizes: [1]}, {iters: 150});
  assert.ok(Math.abs(wide(chips.D[chips.id(0, 0)]) - sb) < 0.01);
});

test("on chips, three players: the exact solutions (poker_coach/data/spin_exact.json)", () => {
  const data = require(path.join(__dirname, "..", "poker_coach", "data", "spin_exact.json")), seat = {BTN: 0, SB: 1, BB: 2};
  let loss = 0, n = 0;
  for (const key of ["6", "10", "10,5,BB", "8,3,SB", "14,6,BTN"]) {
    const parts = key.split(","), stacks = [+parts[0], +parts[0], +parts[0]];
    if (parts.length === 3) stacks[seat[parts[2]]] = +parts[1];
    const sol = E.solve({stacks, prizes: [1]}, {iters: 100});
    for (const [nk, ev] of Object.entries(data.games["3"][key].solid)) {
      const [p, m] = nk.split(":").map(Number), D = sol.D[sol.id(p, m)];
      for (let h = 0; h < 169; h++) if ((D[h] > 0) !== (ev[h] > 0)) loss += E.COMBOS[h] / 1326 * Math.abs(ev[h] / 100);
      n++;
    }
  }
  assert.ok(loss / n < 0.002, `${(loss / n).toFixed(4)}bb lost a decision`);
});

test("the bubble: with prizes the calls are far tighter than on chips, and the small blind moves in wider", () => {
  const icm = E.solve({stacks: [10, 10, 10], prizes: X4}, {iters: 100}), chips = E.solve({stacks: [10, 10, 10], prizes: [1]}, {iters: 100});
  const call = (s) => wide(s.D[s.id(2, 1)]), sb = (s) => wide(s.D[s.id(1, 0)]);
  assert.ok(call(icm) < 0.09 && call(chips) > 0.2, `big blind calls the button ${call(icm)} for ${call(chips)}`);
  assert.ok(sb(icm) > sb(chips) + 0.1, `small blind first in ${sb(icm)} for ${sb(chips)}`);
});

test("a player all-in by posting his blind is in every pot", () => {
  const sol = E.solve({stacks: [8, 6, 0.8], prizes: X4}, {iters: 60});
  assert.strictEqual(sol.T.start, 4);
  assert.ok(sol.D[sol.id(0, 0)] && sol.D[sol.id(1, 0)] && !sol.D[2 * sol.T.full + 4]);
  const D = sol.D[sol.id(1, 0)];
  assert.ok(D[H["AA"]] > 0 && wide(D) > 0.3);
});

test("kinds of player: against wide callers fewer all-ins, against tight ones more; against a wide all-in more calls", () => {
  const sol = E.solve({stacks: [10, 10, 10, 10, 10, 10], prizes: X4}, {iters: 70}), D = new Float64Array(169);
  const btn = (prof) => { (prof ? sol.against([null, null, null, null, prof, prof]) : sol).delta(3, 0, D); return wide(D); };
  const solid = btn(null), loose = btn({bet: 1, call: 1.6}), tight = btn({bet: 1, call: 0.7});
  assert.ok(loose < solid - 0.05 && tight > solid + 0.05, `button first in ${loose} < ${solid} < ${tight}`);
  const bb = (prof) => { (prof ? sol.against([null, null, null, prof, null, null]) : sol).delta(5, 8, D); return wide(D); };
  assert.ok(bb({bet: 1.6, call: 1}) > bb(null) + 0.05 && bb({bet: 0.6, call: 1}) < bb(null));
});

test("the coach: every line gives every hand a play", () => {
  const t = C.table({stacks: [15, 15, 15, 15, 15, 15], prizes: X4});
  const open = answer(t, {hero: 3, line: "open"}).answer();
  assert.ok(open.code.every((c) => ["ALLIN", "RAISE", "RAISE_CALL", "FOLD"].includes(c)));
  assert.strictEqual(open.code[H["AA"]], "RAISE_CALL");
  assert.strictEqual(open.code[H["72o"]], "FOLD");
  assert.ok(share(open, ["ALLIN", "RAISE", "RAISE_CALL"]) > 0.3 && share(open, ["FOLD"]) > 0.4);
  const utg = answer(t, {hero: 0, line: "open"}).answer();
  assert.ok(share(utg, ["FOLD"]) > share(open, ["FOLD"]) + 0.1, "the first seat plays fewer hands than the button");
  const call = answer(t, {hero: 5, line: "allin", from: [3]});
  assert.ok(call.answer().code.every((c) => c === "CALL" || c === "FOLD"));
  const f = call.facts(H["AKo"]);
  assert.strictEqual(call.answer().code[H["AKo"]], "CALL");
  assert.ok(f.need > f.chips + 0.01 && f.need < f.chips + 0.2, `a call needs ${f.need}, by chips ${f.chips}`);
  const raise = answer(t, {hero: 5, line: "raise", from: [3], size: 2}).answer();
  assert.ok(share(raise, ["CALL"]) > 0.3 && share(raise, ["ALLIN"]) > 0.05 && share(raise, ["FOLD"]) > 0.15);
  const limp = answer(t, {hero: 5, line: "limp", limpers: [4]}).answer();
  assert.ok(limp.code.every((c) => c === "CHECK" || c === "ALLIN"), "the big blind never folds behind a limp");
  const back = answer(t, {hero: 3, line: "re_allin", from: [5], size: 2}).answer();
  assert.strictEqual(back.code[H["AA"]], "CALL");
  assert.strictEqual(back.code[H["K9o"]], "FOLD");
});

test("the coach: 12bb or less is all-in or fold, and a call that leaves chips behind with players to act is an all-in", () => {
  const t = C.table({stacks: [9, 9, 9, 9, 9, 9], prizes: X4});
  const open = answer(t, {hero: 2, line: "open"}).answer();
  assert.ok(open.code.every((c) => c === "ALLIN" || c === "FOLD"));
  const t2 = C.table({stacks: [4, 12, 12, 12], prizes: X4});
  const over = answer(t2, {hero: 1, line: "allin", from: [0]}).answer();
  assert.ok(over.over && over.code[H["AA"]] === "ALLIN");
});

test("the coach: a player's profile reaches the answer", () => {
  const std = C.table({stacks: [9, 6, 5], prizes: X4}), loose = C.table({stacks: [9, 6, 5], prizes: X4, profiles: [null, {bet: 1, call: 1.6}, {bet: 1, call: 1.6}]});
  const a = answer(std, {hero: 0, line: "open"}).answer(), b = answer(loose, {hero: 0, line: "open"}).answer();
  assert.ok(share(b, ["ALLIN"]) < share(a, ["ALLIN"]) - 0.1);
});

test("ranges are read as written", () => {
  const w = (t) => Math.round(1000 * C.widthOf(Coach.parseRange(t))) / 10;
  assert.strictEqual(w("AA"), 0.5);
  assert.strictEqual(w("22+"), 5.9);
  assert.strictEqual(w("A2s+, AKo"), 4.5);
  assert.strictEqual(w("77-22, A9s-A2s, AJo-A8o, KQo"), 9.7);
  assert.ok(Math.abs(C.widthOf(C.openRow(6, 3, 20)) - 0.406) < 0.005, "the button's row with 25bb or less");
});

test("the blinds clock: the big blind comes round, and a faster game costs more", () => {
  const fast = Coach.clock(12, 6, 3, "x4"), slow = Coach.clock(12, 6, 3, "x6");
  assert.strictEqual(fast.hands, 4);
  assert.strictEqual(Coach.clock(12, 6, 5, "x4").hands, 0);
  assert.ok(fast.round < slow.round && slow.round < 12 - 1.5 + 1e-9 && fast.atBlind > fast.round);
  assert.strictEqual(Coach.clock(10, 2, 0, "x4").hands, 1);
});

console.log(`${done.length} tests passed`);
