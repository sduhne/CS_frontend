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

test("the coach: after a small raise, the game is the one of the hands that raise", () => {
  const t = C.table({stacks: [20, 20, 20], prizes: X4});
  const open = answer(t, {hero: 0, line: "open"}).answer(), mine = t.raisers(0);
  for (let h = 0; h < 169; h++) assert.strictEqual(mine[h] > 0, open.code[h] === "RAISE" || open.code[h] === "RAISE_CALL", E.HANDS[h]);
  const plan = t.plan(0, open.size);
  while (!t.advance(plan.run, 1000)) { /* until it is solved */ }
  const calls = plan.calls(), rows = plan.read(H["AA"]);
  assert.deepStrictEqual(rows.map((r) => [r.name, r.code]), [["SB", "CALL"], ["BB", "CALL"]]);
  assert.strictEqual(calls[H["AA"]], 2);
  assert.strictEqual(calls[H["K9o"]], 0);
  /* asked from the other side, the same game answers: the same call, hand for hand */
  const back = answer(t, {hero: 0, line: "re_allin", from: [2], size: open.size}).answer();
  for (const h of ["AA", "QQ", "AQo", "K9o", "76s"]) assert.strictEqual(back.code[H[h]], plan.read(H[h])[1].code, h);
});

test("the coach: the big blind's call is counted in prize money, like the all-in", () => {
  /* heads-up three of the four buy-ins are paid whatever happens: a big blind is worth a quarter of one there,
     and a call counted in chips would beat every all-in (it once did: aces only called) */
  const hu = C.table({stacks: [20, 20], prizes: X4});
  const twenty = answer(hu, {hero: 1, line: "raise", from: [0], size: 2}).answer();
  assert.ok(Math.abs(twenty.worth - 0.25) < 0.01, `a big blind heads-up in a x4 game: ${twenty.worth}`);
  assert.strictEqual(twenty.code[H["AA"]], "ALLIN");
  assert.strictEqual(twenty.code[H["T9s"]], "CALL");
  assert.strictEqual(twenty.code[H["72o"]], "FOLD");
  /* published for this spot: the big blind plays about 70% of hands (the earlier guide's engine: 24% all-in, 45% call) */
  assert.ok(share(twenty, ["ALLIN"]) > 0.15 && share(twenty, ["ALLIN"]) < 0.35, `all-in ${share(twenty, ["ALLIN"])}`);
  assert.ok(share(twenty, ["CALL"]) > 0.3 && share(twenty, ["CALL"]) < 0.55, `call ${share(twenty, ["CALL"])}`);
  assert.ok(Math.abs(share(twenty, ["ALLIN", "CALL"]) - 0.7) < 0.06, `plays ${share(twenty, ["ALLIN", "CALL"])}`);
  /* heads-up the raiser is the button: the big blind acts first after the flop and keeps less of its equity */
  assert.strictEqual(twenty.keepLast, false);
  const eight = answer(C.table({stacks: [8, 8], prizes: X4}), {hero: 1, line: "raise", from: [0], size: 2}).answer();
  assert.ok(share(eight, ["ALLIN"]) > 0.4, `with 8bb the big blind moves in: ${share(eight, ["ALLIN"])}`);
  /* against the small blind of three the big blind acts last */
  const three = answer(C.table({stacks: [15, 15, 15], prizes: X4}), {hero: 2, line: "raise", from: [1], size: 2.5}).answer();
  assert.strictEqual(three.keepLast, true);
  /* at the start of a game a big blind is worth about a big blind */
  const six = answer(C.table({stacks: [15, 15, 15, 15, 15, 15], prizes: X4}), {hero: 5, line: "raise", from: [3], size: 2}).answer();
  assert.ok(six.worth > 0.85 && six.worth <= 1, `six players: ${six.worth}`);
  assert.ok(six.band > 2 * twenty.band, "the band of a close play shrinks with what a chip is worth");
});

test("the coach: a handful of weak hands is no raising range", () => {
  for (const [stacks, hero] of [[[20, 20, 20], 1], [[15, 15, 15], 1], [[15, 15, 15, 15, 15, 15], 3], [[15, 15, 15, 15, 15, 15], 0], [[18, 18, 18, 18], 2]]) {
    const out = answer(C.table({stacks, prizes: X4}), {hero, line: "open"}).answer(), weak = share(out, ["RAISE"]);
    assert.ok(weak === 0 || weak >= 0.03, `${stacks.join("/")} seat ${hero}: ${weak} of hands raise small`);
    /* with 13 to 16bb a hand whose all-in earns moves in */
    if (out.eff <= 16) for (let h = 0; h < 169; h++) if (out.delta[h] > 0 && out.code[h] !== "RAISE_CALL") assert.strictEqual(out.code[h], "ALLIN", E.HANDS[h]);
  }
});

test("the coach: 12bb or less is all-in or fold, and a call that leaves chips behind with players to act is an all-in", () => {
  const t = C.table({stacks: [9, 9, 9, 9, 9, 9], prizes: X4});
  const open = answer(t, {hero: 2, line: "open"}).answer();
  assert.ok(open.code.every((c) => c === "ALLIN" || c === "FOLD"));
  assert.ok(!open.raises);
  const t2 = C.table({stacks: [4, 12, 12, 12], prizes: X4});
  const over = answer(t2, {hero: 1, line: "allin", from: [0]}).answer();
  assert.ok(over.over && over.code[H["AA"]] === "ALLIN");
});

test("the coach: the blinds to come are counted for a short stack before the blinds, first in", () => {
  const near = (x, y) => Math.abs(x - y) < 1e-12;
  /* the figures for the seat that posts the big blind next hand, three players: nothing without a stack, the
     same from 2.5 to 4.7 big blinds, less from there, nothing from 13 */
  assert.strictEqual(Coach.lee(0, 1, 3), 0);
  assert.ok(near(Coach.lee(2.5, 1, 3), 0.2) && near(Coach.lee(4, 1, 3), 0.2) && near(Coach.lee(1.25, 1, 3), 0.1));
  assert.ok(near(Coach.lee(6, 1, 3), 0.12) && near(Coach.lee(10, 1, 3), 0.09) && Coach.lee(13, 1, 3) === 0 && Coach.lee(20, 1, 3) === 0);
  /* ... with four players or more it is more at every stack */
  assert.ok(near(Coach.lee(2.5, 1, 4), 0.24) && near(Coach.lee(4.7, 1, 5), 0.23) && near(Coach.lee(6, 1, 6), 0.17) && near(Coach.lee(8, 1, 4), 0.14) && near(Coach.lee(12, 1, 4), 0.10));
  assert.ok(Coach.lee(13, 1, 4) === 0 && Coach.lee(0, 1, 4) === 0);
  for (let v = 0.5; v < 14; v += 0.5) {
    assert.ok(Coach.lee(v, 1, 3) >= 0 && Coach.lee(v, 1, 3) <= 0.2 + 1e-12);
    assert.ok(Coach.lee(v, 1, 4) >= Coach.lee(v, 1, 3) - 1e-12 && Coach.lee(v, 1, 4) <= 0.24 + 1e-12, "four players at " + v);
    assert.ok(near(Coach.lee(v, 1, 5), Coach.lee(v, 1, 4)) && near(Coach.lee(v, 1, 6), Coach.lee(v, 1, 4)));
  }
  /* the seat after it, two hands from the big blind: with four players or more, and less */
  assert.ok(near(Coach.lee(2.5, 2, 4), 0.14) && near(Coach.lee(6, 2, 5), 0.14) && near(Coach.lee(8, 2, 6), 0.10) && near(Coach.lee(9, 2, 4), 0.05));
  assert.ok(Coach.lee(10, 2, 4) === 0 && Coach.lee(12, 2, 4) === 0 && near(Coach.lee(1.25, 2, 4), 0.07));
  for (let v = 0.5; v < 14; v += 0.5) assert.ok(Coach.lee(v, 2, 4) <= Coach.lee(v, 1, 4) + 1e-12, "never more than the seat before it, at " + v);
  /* with three players that seat is the small blind, which has the button after a fold: nothing.  Nor the
     seats further from the blinds, the big blind itself, or a table of two, where the two take turns */
  assert.strictEqual(Coach.lee(4, 2, 3), 0);
  assert.strictEqual(Coach.lee(4, 3, 5), 0);
  assert.strictEqual(Coach.lee(4, 4, 6), 0);
  assert.strictEqual(Coach.lee(4, 0, 3), 0);
  assert.strictEqual(Coach.lee(4, 1, 2), 0);
  /* in the answer: every hand's all-in is worth that much more than the solved game says, in prize money */
  const stacks = [4, 4.6, 6.4], t = C.table({stacks, prizes: X4}), out = answer(t, {hero: 0, line: "open"}).answer();
  const sol = E.solve({stacks, prizes: X4}, {iters: out.passes}), D = sol.delta(0, 0, new Float64Array(169));
  assert.ok(out.lee && out.lee.hands === 1 && Math.abs(out.lee.bb - 0.2 * out.worth) < 1e-9, "what was counted: " + JSON.stringify(out.lee));
  assert.ok(Math.abs(C.ahead(sol.T, stacks, X4, 0) - out.lee.bb) < 1e-9 && Math.abs(C.blindWorth(sol.T, stacks, X4, 0) - out.worth) < 1e-9, "the same by the coach's own function");
  for (let h = 0; h < 169; h++) assert.ok(Math.abs(out.delta[h] - (D[h] * sol.T.scale + out.lee.bb)) < 1e-6, E.HANDS[h]);
  /* so hands move in that the one hand alone folds, and those that rest on more than half of it are close */
  let turned = 0;
  for (let h = 0; h < 169; h++) {
    const d = out.delta[h], alone = d - out.lee.bb;
    assert.strictEqual(out.code[h], d > 0 ? "ALLIN" : "FOLD", E.HANDS[h]);
    if (d > 0 && alone <= 0) turned++;
    if (d > 0 && d < 0.5 * out.lee.bb) assert.ok(out.close[h] && out.near[h][0] === "FOLD", E.HANDS[h] + " rests on the blinds to come: close");
    if (d > Math.max(out.band, 0.5 * out.lee.bb) + 1e-9 || d < -out.band - 1e-9) assert.ok(!out.close[h], E.HANDS[h] + " is not close");
  }
  assert.ok(turned >= 10, "hands the blinds to come turn into all-ins: " + turned);
  /* four players: the first seat and the seat after it, each with its own figure; the small blind nothing */
  const four = [3.8, 4, 5.6, 4.6], t4 = C.table({stacks: four, prizes: X4}), sol4 = E.solve({stacks: four, prizes: X4}, {iters: 90});
  const first = answer(t4, {hero: 0, line: "open"}).answer(), second = answer(t4, {hero: 1, line: "open"}).answer();
  assert.ok(first.lee && first.lee.hands === 1 && Math.abs(first.lee.bb - Coach.lee(3.8, 1, 4) * first.worth) < 1e-9, JSON.stringify(first.lee));
  assert.ok(second.lee && second.lee.hands === 2 && Math.abs(second.lee.bb - 0.14 * second.worth) < 1e-9, JSON.stringify(second.lee));
  assert.ok(Math.abs(C.ahead(sol4.T, four, X4, 1) - second.lee.bb) < 1e-9 && C.ahead(sol4.T, four, X4, 2) === 0 && C.ahead(sol4.T, four, X4, 3) === 0);
  {
    const D2 = E.solve({stacks: four, prizes: X4}, {iters: second.passes}).delta(1, 0, new Float64Array(169));
    let moved = 0;
    for (let h = 0; h < 169; h++) {
      assert.ok(Math.abs(second.delta[h] - (D2[h] * sol4.T.scale + second.lee.bb)) < 1e-6, "the button of four, " + E.HANDS[h]);
      if (second.delta[h] > 0 && second.delta[h] - second.lee.bb <= 0) moved++;
    }
    assert.ok(moved >= 5, "hands it turns on the button of four: " + moved);
  }
  assert.ok(!answer(t4, {hero: 2, line: "open"}).answer().lee, "the small blind of four");
  /* the other seats, a deep stack, a call, and a table of two get nothing */
  assert.ok(!answer(t, {hero: 1, line: "open"}).answer().lee, "the small blind of three");
  assert.ok(answer(C.table({stacks: [8, 8, 8, 8, 8, 8], prizes: X4}), {hero: 0, line: "open"}).answer().lee.hands === 1, "the first seat of six");
  assert.ok(answer(C.table({stacks: [8, 8, 8, 8, 8, 8], prizes: X4}), {hero: 1, line: "open"}).answer().lee.hands === 2, "the second seat of six");
  assert.ok(!answer(C.table({stacks: [8, 8, 8, 8, 8, 8], prizes: X4}), {hero: 2, line: "open"}).answer().lee, "the cutoff of six");
  assert.ok(!answer(C.table({stacks: [8, 8, 8, 8, 8, 8], prizes: X4}), {hero: 3, line: "open"}).answer().lee, "the button of six");
  assert.ok(!answer(C.table({stacks: [15, 15, 15], prizes: X4}), {hero: 0, line: "open"}).answer().lee, "fifteen big blinds");
  assert.ok(!answer(C.table({stacks: [11, 11, 11, 11], prizes: X4}), {hero: 1, line: "open"}).answer().lee, "eleven big blinds two hands from the big blind");
  assert.ok(!answer(C.table({stacks: [5, 5], prizes: X4}), {hero: 0, line: "open"}).answer().lee, "heads-up");
  assert.ok(!answer(C.table({stacks: [4, 4, 4, 4], prizes: X4}), {hero: 1, line: "allin", from: [0]}).answer().lee, "a call");
  /* nothing where the answer may be a small raise */
  assert.ok(!C.ahead(E.solve({stacks: [20, 20, 20], prizes: X4}, {iters: 30}).T, [20, 20, 20], X4, 0), "twenty big blinds");
  /* against players who may play for chips less is counted, by how much of the time they are taken to
     (leeKeep): a straight line from all of it against players who fold for the prizes to nothing at a share
     of three eighths.  So a fifth against players who call a lot (three calls for chips in ten) and nothing
     against players who play for chips: the share whole games were played with, and the only one tried that
     lost at no kind of table.  Unknown players have no share of play for chips: all of it is counted */
  const keep = Coach.leeKeep, same = (x, y) => Math.abs(x - y) < 1e-9;
  assert.ok(keep(0) === 1 && keep() === 1 && keep(-1) === 1 && same(keep(0.3), 0.2) && same(keep(0.15), 0.6) && keep(0.375) === 0 && keep(0.5) === 0 && keep(1) === 0 && keep(3) === 0, "how much is counted, by the share of play for chips");
  for (let x = 0; x < 1; x += 0.05) assert.ok(keep(x) >= keep(x + 0.05) && keep(x) <= 1 && keep(x) >= 0, "less with a larger share: " + x);
  const U = Coach.PROFILES.loose, CH = Coach.PROFILES.chips, first3 = (profiles) => answer(C.table({stacks, prizes: X4, profiles}), {hero: 0, line: "open"}).answer();
  assert.ok(same(keep(U.chips), 0.2), "against players who call a lot a fifth: " + keep(U.chips));
  const vs = first3([null, U, U]);
  assert.ok(vs.lee && same(vs.lee.bb, 0.2 * out.lee.bb), "players who call a lot: " + JSON.stringify(vs.lee));
  assert.ok(share(vs, ["ALLIN"]) < share(out, ["ALLIN"]), "and against players who may call for chips fewer hands move in all the same");
  assert.ok(same(first3([null, U, null]).lee.bb, 0.6 * out.lee.bb), "one such player of two: the share is halved, six tenths are counted");
  assert.ok(same(first3([null, Coach.PROFILES.unknown, Coach.PROFILES.unknown]).lee.bb, out.lee.bb), "unknown players: the whole of it");
  assert.ok(!first3([null, CH, null]).lee, "one of two plays for chips: nothing");
  assert.ok(!first3([null, CH, CH]).lee, "a table that plays for chips: nothing");
  assert.ok(same(first3([null, Coach.PROFILES.tight, Coach.PROFILES.station]).lee.bb, out.lee.bb), "the other kinds: the whole of it");
  assert.ok(same(C.ahead(sol.T, stacks, X4, 0, 0.3), 0.2 * out.lee.bb) && C.ahead(sol.T, stacks, X4, 0, 1) === 0 && C.ahead(sol.T, stacks, X4, 0, 3) === 0);
  assert.ok(same(C.ahead(sol.T, stacks, X4, 0, -1), out.lee.bb) && same(C.ahead(sol.T, stacks, X4, 0), out.lee.bb));
  {
    const D3 = vs.sol.delta(0, 0, new Float64Array(169));
    for (let h = 0; h < 169; h++) assert.ok(Math.abs(vs.delta[h] - (D3[h] * sol.T.scale + vs.lee.bb)) < 1e-6, "against players who call a lot, " + E.HANDS[h]);
  }
});

test("the coach: a player's profile reaches the answer", () => {
  const std = C.table({stacks: [9, 6, 5], prizes: X4}), loose = C.table({stacks: [9, 6, 5], prizes: X4, profiles: [null, {bet: 1, call: 1.6}, {bet: 1, call: 1.6}]});
  const a = answer(std, {hero: 0, line: "open"}).answer(), b = answer(loose, {hero: 0, line: "open"}).answer();
  assert.ok(share(b, ["ALLIN"]) < share(a, ["ALLIN"]) - 0.1);
});

test("the coach: a player who plays for chips holds the ranges of the game solved for chips", () => {
  const ch = {bet: 1, call: 1, chips: true};
  const std = C.table({stacks: [9, 6, 5], prizes: X4}), chips = C.table({stacks: [9, 6, 5], prizes: X4, profiles: [null, ch, ch]});
  const a = answer(std, {hero: 0, line: "open"}), b = answer(chips, {hero: 0, line: "open"});
  /* the blinds call as on chips, three times the hands: the button's weak all-ins go */
  assert.ok(share(b.answer(), ["ALLIN"]) < share(a.answer(), ["ALLIN"]) - 0.15, "fewer all-ins: " + share(b.answer(), ["ALLIN"]));
  const sol = b.answer().sol, plain = E.solve({stacks: [9, 6, 5], prizes: [1]}, {iters: 90}), id = sol.id(2, 1);       // the big blind against the button
  assert.ok(Math.abs(sol.width(id) - plain.width(id)) < 0.03, `the big blind's calls are the chips game's: ${sol.width(id)} for ${plain.width(id)}`);
  assert.ok(sol.width(id) > 2 * a.answer().sol.width(id), "and far wider than the calls for the prizes");
  assert.ok(b.progress() === 1 && chips.finished(b.run), "both games are solved before the answer is read");
  /* his own answer does not move: a profile is what the others are taken to do */
  const mine = C.table({stacks: [9, 6, 5], prizes: X4, profiles: [ch, null, null]});
  assert.deepStrictEqual(answer(mine, {hero: 0, line: "open"}).answer().code, a.answer().code);
  /* one such player among standard ones: only his calls are the chips game's */
  const one = answer(C.table({stacks: [9, 6, 5], prizes: X4, profiles: [null, null, ch]}), {hero: 0, line: "open"}).answer().sol;
  assert.ok(Math.abs(one.width(one.id(1, 1)) - a.answer().sol.width(a.answer().sol.id(1, 1))) < 1e-9, "the small blind is as solved");
  assert.ok(Math.abs(one.width(id) - plain.width(id)) < 0.03);
  /* heads-up both players have the second prize: the two games are one */
  const hu = C.table({stacks: [8, 12], prizes: X4}), hu2 = C.table({stacks: [8, 12], prizes: X4, profiles: [null, ch]});
  assert.deepStrictEqual(answer(hu2, {hero: 0, line: "open"}).answer().code, answer(hu, {hero: 0, line: "open"}).answer().code);
  /* every line answers with such players at the table */
  const t = C.table({stacks: [20, 14, 9, 16], prizes: X4, profiles: [ch, ch, ch, ch]});
  for (const q of [{hero: 1, line: "open"}, {hero: 3, line: "allin", from: [1]}, {hero: 3, line: "raise", from: [0], size: 2}, {hero: 3, line: "limp", limpers: [1]}, {hero: 0, line: "re_allin", from: [2], size: 2}]) {
    const out = answer(t, q).answer();
    assert.ok(out.code.every((c) => typeof c === "string") && out.gain.every(Number.isFinite), q.line);
  }
  const plan = t.plan(0, 2);
  while (!t.advance(plan.run, 1000)) { /* until both games are solved */ }
  assert.ok(plan.done() && plan.read(H["AKs"]).length > 0);
});

test("the coach: a player of whom nothing is known plays as the other players were counted", () => {
  const U = Coach.PROFILES.unknown, kind = {bet: U.bet, call: U.call, floor: U.floor, safe: U.safe, often: U.often};
  assert.deepStrictEqual([U.bet, U.call, U.floor, U.safe, U.often, U.chips], [1, 1, 0.12, 0, 0.7, undefined]);
  const widthOf = (R) => { let s = 0; for (let h = 0; h < 169; h++) s += E.COMBOS[h] * R[h]; return s / 1326; };
  /* the solver's part, node by node, at tables with a short button, a deep one and equal stacks */
  let floored = 0, asSolved = 0;
  for (const st of [[8, 14, 14], [9, 6, 5], [5, 9, 7], [10, 10, 10]]) {
    const icm = E.solve({stacks: st, prizes: X4}, {iters: 90}), T = icm.T, full = T.full, all = icm.against(st.map(() => kind));
    for (const id of T.nodes) {
      const j = (id / full) | 0, A = id % full, was = icm.R[id], now = all.R[id];
      if (A === T.start) {
        /* first in: the same hands, seven times in ten */
        for (let h = 0; h < 169; h++) assert.ok(Math.abs(now[h] - U.often * was[h]) < 1e-12, `${st}: player ${j} first in, ${E.HANDS[h]}`);
        continue;
      }
      let top = 0;
      for (let k = 0; k < st.length; k++) if ((A >> k) & 1) top = Math.max(top, st[k]);
      if (st[j] > top) {
        /* he covers every player who is all-in: his calls are the solved ones, however few */
        assert.deepStrictEqual(Array.from(now), Array.from(was), `${st}: player ${j} covers ${A}`);
        if (widthOf(was) < U.floor - 0.01) asSolved++;
        continue;
      }
      /* he is out if he loses: as many hands as the solved range has, or his best eighth where that is more */
      assert.ok(widthOf(now) >= Math.max(widthOf(was), U.floor) - 1e-9 && widthOf(now) <= Math.max(widthOf(was), U.floor) + 1e-9, `${st}: player ${j} facing ${A}: ${widthOf(was)} to ${widthOf(now)}`);
      if (widthOf(was) < U.floor - 1e-9) {
        floored++;
        /* ... the best ones first, by the solved game's own numbers: no hand that is out is better than one that is in */
        let worstIn = Infinity, bestOut = -Infinity;
        for (let h = 0; h < 169; h++) { if (now[h] > 1 - 1e-9) worstIn = Math.min(worstIn, icm.D[id][h]); if (now[h] < 1e-9) bestOut = Math.max(bestOut, icm.D[id][h]); }
        assert.ok(worstIn >= bestOut - 1e-12, `${st}: player ${j} facing ${A}: ${worstIn} for ${bestOut}`);
      } else assert.deepStrictEqual(Array.from(now), Array.from(was), `${st}: player ${j} facing ${A}: wide enough as solved`);
    }
    /* without safe the floor is for every call */
    const every = icm.against(st.map(() => ({floor: U.floor})));
    for (const id of T.nodes) if (id % full !== T.start) assert.ok(widthOf(every.R[id]) >= U.floor - 1e-9, `${st}: a floor on every call`);
  }
  assert.ok(floored >= 4 && asSolved >= 2, `calls with a floor ${floored}, calls of a covering player left as solved ${asSolved}`);
  /* the coach's answer is the best reply to those ranges, with all of the blinds to come */
  const ask = (st, hero, q, k) => answer(C.table({stacks: st, prizes: X4, profiles: st.map((_, j) => (j === hero ? null : k))}), Object.assign({hero}, q)).answer();
  for (const [st, hero] of [[[8, 14, 14], 0], [[9, 6, 5], 0], [[9, 6, 5], 1]]) {
    const icm = E.solve({stacks: st, prizes: X4}, {iters: 90}), D = icm.against(st.map((_, j) => (j === hero ? null : kind))).delta(hero, 0, new Float64Array(169));
    const out = ask(st, hero, {line: "open"}, U), lee = out.lee ? out.lee.bb : 0;
    assert.ok(Math.abs(lee - C.ahead(icm.T, st, X4, hero)) < 1e-9, `${st}, player ${hero}: the blinds to come ${lee}`);
    let differ = 0;
    for (let h = 0; h < 169; h++) if ((D[h] * icm.T.scale + lee > 0) !== (out.delta[h] > 0)) { differ++; assert.ok(Math.abs(D[h]) < 0.02, `${E.HANDS[h]}: ${D[h]}`); }
    assert.ok(differ <= 3, `${st}, player ${hero}: ${differ} hands on the other side`);
  }
  /* what it does.  A short stack that the blinds cover is called as by solid players: far more all-ins than
     against a table that calls a lot.  With equal stacks the blinds are out if they lose, and fewer hands go in
     than against solid players. */
  const all = (o) => share(o, ["ALLIN"]);
  const short = [3, 8, 7], level = [10, 10, 10];
  assert.ok(all(ask(short, 0, {line: "open"}, U)) > all(ask(short, 0, {line: "open"}, Coach.PROFILES.loose)) + 0.15, "a short button: " + all(ask(short, 0, {line: "open"}, U)));
  assert.ok(all(ask(level, 0, {line: "open"}, U)) < all(ask(level, 0, {line: "open"}, null)) - 0.1, "equal stacks: " + all(ask(level, 0, {line: "open"}, U)));
  /* the small blind against a big blind whose solved calls are more than an eighth: the answer for solid players */
  assert.deepStrictEqual(ask(level, 1, {line: "open"}, U).code, ask(level, 1, {line: "open"}, null).code);
  /* fewer first all-ins change nothing in the call of one ... */
  const same = Object.assign({}, U, {often: 1});
  for (const [st, hero, q] of [[level, 2, {line: "allin", from: [1]}], [[8, 14, 14], 2, {line: "allin", from: [0]}], [[9, 6, 5, 7], 3, {line: "allin", from: [1]}]]) {
    const a = ask(st, hero, q, U), b = ask(st, hero, q, same);
    assert.deepStrictEqual(a.code, b.code);
    for (let h = 0; h < 169; h++) assert.ok(Math.abs(a.delta[h] - b.delta[h]) < 1e-9, `${st}: ${E.HANDS[h]}`);
  }
  /* ... and they are for the game without a raise, where they were counted: after a raise the kind keeps its floor alone */
  for (const q of [{line: "raise", from: [0], size: 2}, {line: "limp", limpers: [0]}]) {
    const st = [10, 10, 10, 10];
    assert.deepStrictEqual(ask(st, 2, q, U).code, ask(st, 2, q, same).code, q.line);
  }
  /* first in they do count: the fold is worth less when the players behind collide less often */
  assert.ok(all(ask([5, 5, 5], 0, {line: "open"}, U)) > all(ask([5, 5, 5], 0, {line: "open"}, same)) + 0.1, "the button of three, with and without their fewer all-ins");
  /* heads-up the answer is the solved game's: both players are paid */
  assert.deepStrictEqual(ask([8, 12], 0, {line: "open"}, U).code, ask([8, 12], 0, {line: "open"}, null).code);
});

test("the coach: a player who calls a lot plays for chips three times in ten", () => {
  const st = [9, 6, 5], un = Coach.PROFILES.loose, ch = Coach.PROFILES.chips;
  assert.strictEqual(un.chips, 0.3, "the share the whole games were played with");
  assert.strictEqual(ch.chips, 1);
  const of = (p, hero) => answer(C.table({stacks: st, prizes: X4, profiles: st.map((_, k) => (k === hero ? null : p))}), {hero, line: "open"}).answer();
  /* the weak all-ins go: three times in ten they are called as on chips */
  const solid = of(null, 0), unknown = of(un, 0), chips = of(ch, 0);
  assert.ok(share(unknown, ["ALLIN"]) < share(solid, ["ALLIN"]) - 0.15, "far fewer all-ins than against solid players: " + share(unknown, ["ALLIN"]));
  assert.ok(share(unknown, ["ALLIN"]) >= share(chips, ["ALLIN"]) - 0.01, "and no fewer than against players who play for chips");
  /* it is the best reply to the two solutions' ranges mixed in that proportion, worked out here from the solver alone */
  const icm = E.solve({stacks: st, prizes: X4}, {iters: 90}), plain = E.solve({stacks: st, prizes: [1]}, {iters: 90});
  for (const hero of [0, 1]) {
    const mixed = icm.against(st.map((_, k) => (k === hero ? null : {from: plain, share: un.chips}))), D = mixed.delta(hero, 0, new Float64Array(169));
    /* (the solver knows the one hand; what the coach counts for the blinds to come is taken off the answer) */
    const out = of(un, hero), lee = out.lee ? out.lee.bb : 0;
    assert.strictEqual(!!out.lee, hero === 0, "the first seat of three posts the big blind next hand");
    let differ = 0;
    for (let h = 0; h < 169; h++) if ((D[h] > 0) !== (out.delta[h] - lee > 0)) { differ++; assert.ok(Math.abs(D[h]) < 0.02, `${E.HANDS[h]}: ${D[h]}`); }
    assert.ok(differ <= 3, `player ${hero}: ${differ} hands on the other side`);
    /* a share of nothing is the solved game, a share of everything the chips game */
    const none = icm.against(st.map((_, k) => (k === hero ? null : {from: plain, share: 0}))).delta(hero, 0, new Float64Array(169));
    assert.deepStrictEqual(Array.from(none), Array.from(icm.delta(hero, 0, new Float64Array(169))));
    const all = icm.against(st.map((_, k) => (k === hero ? null : {from: plain, share: 1}))).delta(hero, 0, new Float64Array(169));
    assert.deepStrictEqual(Array.from(all), Array.from(icm.against(st.map((_, k) => (k === hero ? null : {from: plain}))).delta(hero, 0, new Float64Array(169))));
  }
  /* the mix is of ranges: half of each hand's share in the one and in the other */
  const id = icm.id(2, 1), mixed = icm.against([null, null, {from: plain, share: 0.5}]);
  for (const h of [H["AA"], H["K7o"], H["72o"]]) assert.ok(Math.abs(mixed.R[id][h] - 0.5 * (icm.R[id][h] + plain.R[id][h])) < 1e-12);
  /* a width as well: each solution's range is made wider by its own numbers, and then the two are mixed */
  const wide = {bet: 1.6, call: 1.5}, own = icm.against([null, null, wide]), theirs = icm.against([null, null, Object.assign({from: plain}, wide)]);
  const both = icm.against([null, null, Object.assign({from: plain, share: 0.5}, wide)]);
  assert.ok(theirs.width(id) > plain.width(id) + 0.05 && own.width(id) > icm.width(id) + 0.02, `the calls made wider: ${plain.width(id)} to ${theirs.width(id)}, ${icm.width(id)} to ${own.width(id)}`);
  for (let h = 0; h < 169; h++) assert.ok(Math.abs(both.R[id][h] - 0.5 * (own.R[id][h] + theirs.R[id][h])) < 1e-12, E.HANDS[h]);
  /* heads-up the two games are one */
  assert.deepStrictEqual(answer(C.table({stacks: [8, 12], prizes: X4, profiles: [null, un]}), {hero: 0, line: "open"}).answer().code,
    answer(C.table({stacks: [8, 12], prizes: X4}), {hero: 0, line: "open"}).answer().code);
  /* ... but a width set beside it still counts there */
  const loose = answer(C.table({stacks: [8, 12], prizes: X4, profiles: [null, {bet: 1, call: 1.6, chips: 1}]}), {hero: 0, line: "open"}).answer();
  assert.deepStrictEqual(loose.code, answer(C.table({stacks: [8, 12], prizes: X4, profiles: [null, {bet: 1, call: 1.6}]}), {hero: 0, line: "open"}).answer().code);
  assert.ok(share(loose, ["ALLIN"]) < share(answer(C.table({stacks: [8, 12], prizes: X4}), {hero: 0, line: "open"}).answer(), ["ALLIN"]) - 0.03, "fewer all-ins against a wide caller, heads-up too");
});

test("ranges are read as written", () => {
  const w = (t) => Math.round(1000 * C.widthOf(Coach.parseRange(t))) / 10;
  assert.strictEqual(w("AA"), 0.5);
  assert.strictEqual(w("22+"), 5.9);
  assert.strictEqual(w("A2s+, AKo"), 4.5);
  assert.strictEqual(w("77-22, A9s-A2s, AJo-A8o, KQo"), 9.7);
  assert.ok(Math.abs(C.widthOf(C.openRow(6, 3, 20)) - 0.397) < 0.005, "the button's row with 25bb or less");
  assert.ok(Math.abs(C.widthOf(C.openRow(6, 0, 20)) - 0.154) < 0.005, "the first seat of six, without an ante");
  assert.ok(C.widthOf(C.openRow(3, 0, 20, true)) < C.widthOf(C.openRow(3, 0, 20)) - 0.1, "on the bubble the button plays the row of the seat before it");
  assert.strictEqual(C.openRow(3, 1, 20, true), C.openRow(3, 1, 20), "the small blind's row does not move");
});

test("the blinds clock: the big blind comes round, and a faster game costs more", () => {
  const fast = Coach.clock(12, 6, 3, "x4"), slow = Coach.clock(12, 6, 3, "x6");
  assert.strictEqual(fast.hands, 4);
  assert.strictEqual(Coach.clock(12, 6, 5, "x4").hands, 0);
  assert.ok(fast.round < slow.round && slow.round < 12 - 1.5 + 1e-9 && fast.atBlind > fast.round);
  assert.strictEqual(Coach.clock(10, 2, 0, "x4").hands, 1);
});

test("the blinds are read off the stacks, and a step goes to the next level of GGPoker's list", () => {
  const six = (v) => Array(6).fill(v), tenth = (x) => Math.round(x * 10) / 10;
  assert.strictEqual(Coach.BLINDS.length, 26);
  assert.deepStrictEqual([Coach.BLINDS[0], Coach.BLINDS[11], Coach.BLINDS[12], Coach.BLINDS[25]], [20, 300, 350, 3000]);
  let b = Coach.blindsOf("x4", six(15));
  assert.deepStrictEqual([b.bb, b.level, b.at, b.exact, b.under, b.over, b.up, b.down, b.chips], [20, 0, 0, true, false, false, 30, 0, 1800]);
  /* a starting stack of 300 chips through twelve levels, typed to the tenth of a big blind as the page keeps it */
  const seen = [];
  let st = six(15);
  for (let i = 0; i < 12; i++) {
    b = Coach.blindsOf("x4", st);
    assert.ok(b.exact && b.level === i, `level ${i + 1}: ${JSON.stringify([b.bb, b.level, b.exact])}`);
    seen.push(st[0]);
    st = st.map((v) => tenth(v * b.bb / b.up));
  }
  assert.deepStrictEqual(seen, [15, 10, 7.5, 5, 3.8, 3, 2.5, 2, 1.7, 1.5, 1.2, 1]);
  /* the other wheels start at the first level too, with their own chips */
  for (const [game, bbs, chips] of [["x6", 15, 1800], ["x8", 25, 3000], ["x10", 25, 3000], ["x20", 25, 3000], ["x100", 40, 4800]]) {
    b = Coach.blindsOf(game, six(bbs));
    assert.deepStrictEqual([b.bb, b.level, b.exact, b.chips], [20, 0, true, chips], game);
  }
  assert.strictEqual(Coach.blindsOf("no such wheel", six(15)).bb, 20);
  /* three players near the money: 20bb on the table are 90 chips a big blind, between 40/80 and 50/100 */
  b = Coach.blindsOf("x4", [9, 6, 5]);
  assert.deepStrictEqual([b.bb, b.level, b.at, b.exact, b.up, b.down], [90, 5, 4.5, false, 100, 80]);
  /* a step lands on the list: the stacks are those of a real level afterwards */
  const after = Coach.blindsOf("x4", [9, 6, 5].map((v) => tenth(v * b.bb / b.up)));
  assert.deepStrictEqual([after.bb, after.level, after.exact], [100, 5, true]);
  /* deeper than the game starts with: up by the list's first step until 10/20 is reached, and no step back */
  b = Coach.blindsOf("x4", six(40));
  assert.deepStrictEqual([b.under, b.exact, b.level, b.down, b.up], [true, false, 0, 0, 11.25]);
  st = six(40);
  for (let i = 0; i < 3; i++) { b = Coach.blindsOf("x4", st); st = st.map((v) => tenth(v * b.bb / b.up)); }
  assert.deepStrictEqual([st[0], Coach.blindsOf("x4", st).exact], [15, true]);
  /* the end of the list */
  b = Coach.blindsOf("x100", [0.8, 0.8]);
  assert.deepStrictEqual([b.bb, b.level, b.exact, b.up, b.down, b.over], [3000, 25, true, 0, 2500, false]);
  b = Coach.blindsOf("x100", [0.5, 0.5]);
  assert.deepStrictEqual([b.over, b.up, b.down, b.at], [true, 0, 3000, 25]);
  assert.strictEqual(Coach.blindAt(0), 20);
  assert.strictEqual(Coach.blindAt(4.5), 90);
  assert.ok(Math.abs(Coach.blindAt(26) - 3600) < 1e-9, "past the list, which no game reaches: a fifth more a level");
});

test("the blinds clock with the game's own levels: steep at the start of a game, flatter later", () => {
  /* hands a minute by the players at the table, as the hand histories had them; a level in hands */
  assert.deepStrictEqual([6, 5, 4, 3, 2].map(Coach.handsAMinute), [2.0, 2.3, 2.8, 4.0, 5.7]);
  assert.ok(Math.abs(Coach.handsALevel("x4", 6) - 2) < 1e-9 && Math.abs(Coach.handsALevel("x6", 3) - 8) < 1e-9 && Math.abs(Coach.handsALevel("x10", 5) - 6.9) < 1e-9 && Coach.handsALevel("x20", 4) === 10);
  /* the button of six at the start of a x4 game: a level is a minute, 2 hands.  The big blind comes in the
     fifth hand, two levels on: 20/40, twice the blinds of now, so 15bb are 7.5.  It costs 2 of today's big
     blinds, and the small blind after it half of 2.5 (halfway to 30/60); six hands on the blinds are 30/60,
     three times: (15 - 2 - 1.25) / 3 */
  const real = Coach.clock(15, 6, 3, "x4", 0), flat = Coach.clock(15, 6, 3, "x4");
  assert.ok(Math.abs(real.atBlind - 7.5) < 1e-9 && Math.abs(real.round - 47 / 12) < 1e-9, JSON.stringify(real));
  assert.ok(real.round < flat.round - 1.5 && real.atBlind < flat.atBlind - 1.5, "10/20 to 40/80 is four times, not 1.28 three times over");
  /* from 100/200 the levels are a fifth to a quarter more each: folding costs less than the average says */
  const late = Coach.clock(12, 6, 3, "x4", 9), lateFlat = Coach.clock(12, 6, 3, "x4");
  assert.ok(late.round > lateFlat.round + 1 && late.hands === 4);
  /* levels counted in hands: ten hands a level in a x20 game */
  const slow = Coach.clock(25, 6, 3, "x20", 0);
  assert.ok(Math.abs(slow.round - (25 - 1.2 - 0.625) / 1.3) < 1e-9, JSON.stringify(slow));
  /* between two levels the clock starts from where the stacks put the blinds */
  const mid = Coach.clock(5, 3, 0, "x4", Coach.blindsOf("x4", [9, 6, 5]).at);
  assert.ok(mid.round > 0 && mid.round < 5 && mid.hands === 1);
});

/* ---------- the record of a game (guide/six/record.js) and the reader of the page's files (tools/spin6_games.js) ---------- */

const R = require(path.join(six, "record.js")), Games = require(path.join(__dirname, "spin6_games.js"));
const fs = require("fs"), os = require("os");
const KINDS = Object.keys(Coach.PROFILES), WHEELS = Object.keys(Coach.GAMES);
const U = "unknown";
/* a game as the page writes it: three hands, second place in a x4 game */
function aGame(o) {
  const now = Date.UTC(2026, 11, 27, 15, 4, 5) + ((o && o.later) || 0), g = R.newGame({now, zone: 360, page: 11, game: "x4", prizes: X4, buyin: 5, rnd: (o && o.rnd) || 0.5});
  const table = {game: "x4", n: 6, stacks: [15, 15, 15, 15, 15, 15], kinds: [U, U, U, U, "std", "chips"]};
  g.hands.push(R.hand(Object.assign({}, table, {no: 1, t: now + 20000, seat: 3, hand: "A7o", line: "open", who: [], size: 2,
                                                page: R.answer({play: "RAISE", delta: -0.0312, close: false, size: 2, calls: 0, solid: "ALLIN", line: "open"}), did: "FOLD"})));
  g.hands.push(R.hand(Object.assign({}, table, {no: 2, t: now + 60000, seat: 2, hand: null, line: "open", who: [], size: 2, page: null, did: "FOLD"})));
  g.hands.push(R.hand(Object.assign({}, table, {no: 3, t: now + 90000, seat: 5, hand: "QJo", line: "allin", who: [3], size: 2, set: true,
                                                page: R.answer({play: "FOLD", delta: -1.9594, close: false, line: "allin"}), did: "CALL"})));
  return R.finish(g, {now: now + 300000, place: 2, note: "a note"});
}

test("a record: hands are written as the chart writes them, and what a player can say goes by the spot", () => {
  for (const good of ["AA", "22", "AKs", "AKo", "T9s", "32o"]) assert.ok(R.isHand(good), good);
  for (const bad of ["AAs", "KA", "KAs", "AK", "A1o", "", null, 7, "T9x", "aks"]) assert.ok(!R.isHand(bad), String(bad));
  assert.deepStrictEqual(R.cards("A7o"), [0, 7, false]);
  assert.deepStrictEqual(R.cards("T9s"), [4, 5, true]);
  assert.deepStrictEqual(R.cards("QQ"), [2, 2, false]);
  assert.deepStrictEqual(R.cards("nothing"), [null, null, false]);
  for (let h = 0; h < 169; h++) assert.ok(R.isHand(E.HANDS[h]), E.HANDS[h]);          // every hand of the page's chart
  assert.deepStrictEqual(R.options("open", false), ["FOLD", "CALL", "RAISE", "ALLIN"]);
  assert.deepStrictEqual(R.options("limp", true), ["CHECK", "RAISE", "ALLIN"]);        // the big blind behind players who only called cannot fold
  assert.deepStrictEqual(R.options("limp", false), ["FOLD", "CALL", "RAISE", "ALLIN"]);
  assert.deepStrictEqual(R.options("allin", true), ["FOLD", "CALL"]);
  assert.deepStrictEqual(R.options("re_allin", false), ["FOLD", "CALL"]);
  assert.deepStrictEqual(R.seatNames(6), ["UTG", "HJ", "CO", "BTN", "SB", "BB"]);
  assert.deepStrictEqual(R.seatNames(3), ["BTN", "SB", "BB"]);
  assert.deepStrictEqual(R.seatNames(2), ["SB", "BB"]);
  for (let n = 2; n <= 6; n++) assert.deepStrictEqual(R.seatNames(n), Coach.seatNames(n), `the seats of ${n} players, as the coach names them`);
});

test("a record: what was played against the page's play", () => {
  const j = (line, play, delta, did, more) => R.judge({line, did, page: Object.assign({play, delta, close: false}, more)});
  assert.strictEqual(R.judge({line: "open", did: null, page: {play: "FOLD", delta: -1, close: false}}), null, "nothing was said");
  assert.strictEqual(R.judge({line: "open", did: "FOLD", page: null}), null, "the page had no answer");
  assert.deepStrictEqual(j("open", "ALLIN", 0.4, "ALLIN"), {same: true, fine: true, cost: 0});
  assert.deepStrictEqual(j("open", "RAISE_CALL", 2, "RAISE"), {same: true, fine: true, cost: 0}, "a raise that calls an all-in is a raise");
  assert.deepStrictEqual(j("limp", "LIMP", -0.2, "CALL"), {same: true, fine: true, cost: 0}, "calling along is a call");
  assert.deepStrictEqual(j("allin", "ALLIN", 0.6, "CALL"), {same: true, fine: true, cost: 0}, "against an all-in the page's all-in is a call");
  assert.deepStrictEqual(j("open", "ALLIN", 0.4, "FOLD"), {same: false, fine: false, cost: 0.4}, "a fold of a hand whose all-in earns gives that up");
  assert.deepStrictEqual(j("open", "FOLD", -0.7, "ALLIN"), {same: false, fine: false, cost: 0.7}, "an all-in that loses gives that up");
  assert.deepStrictEqual(j("allin", "FOLD", -1.96, "CALL"), {same: false, fine: false, cost: 1.96});
  assert.deepStrictEqual(j("re_allin", "CALL", 3.2, "FOLD"), {same: false, fine: false, cost: 3.2});
  assert.deepStrictEqual(j("limp", "CHECK", -0.3, "ALLIN"), {same: false, fine: false, cost: 0.3}, "the big blind's all-in against its check");
  /* a close hand counts as right either way */
  assert.deepStrictEqual(R.judge({line: "open", did: "FOLD", page: {play: "ALLIN", delta: 0.02, close: true}}), {same: false, fine: true, cost: 0});
  /* where the page raises small: an all-in that earns is as good; one that loses, and a fold of a hand whose all-in earns, are priced */
  assert.deepStrictEqual(j("open", "RAISE", 0.3, "ALLIN"), {same: false, fine: true, cost: 0});
  assert.deepStrictEqual(j("open", "RAISE", -0.3, "ALLIN"), {same: false, fine: false, cost: 0.3});
  assert.deepStrictEqual(j("open", "RAISE_CALL", 2.6, "FOLD"), {same: false, fine: false, cost: 2.6});
  assert.deepStrictEqual(j("open", "RAISE", -0.3, "FOLD"), {same: false, fine: false, cost: null}, "the page cannot say what the raise itself was worth");
  /* what the page cannot price is said to be so */
  assert.deepStrictEqual(j("raise", "CALL", -0.5, "FOLD"), {same: false, fine: false, cost: null});
  assert.deepStrictEqual(j("open", "ALLIN", 0.4, "RAISE"), {same: false, fine: false, cost: null});
  assert.deepStrictEqual(j("raise", "ALLIN", 0.4, "CALL"), {same: false, fine: false, cost: null});
  /* an all-in that loses against a fold gave up at least that, whatever the page's play: a call, or calling along */
  assert.deepStrictEqual(j("raise", "CALL", -1.2, "ALLIN"), {same: false, fine: false, cost: 1.2});
  assert.deepStrictEqual(j("limp", "LIMP", -0.7, "ALLIN"), {same: false, fine: false, cost: 0.7});
  assert.deepStrictEqual(j("raise", "CALL", 0.3, "ALLIN"), {same: false, fine: false, cost: null}, "one that earns against a fold is not priced against the call");
});

test("a record: a close hand is as good as the play it is close to, and as no other", () => {
  const j = (line, play, delta, did, near) => R.judge({line, did, page: Object.assign({play, delta, close: true}, near ? {near} : null)});
  const fine = {same: false, fine: true, cost: 0};
  /* the big blind against a small raise: a call that is close to a fold is not close to an all-in */
  assert.deepStrictEqual(j("raise", "CALL", -0.9, "FOLD", ["FOLD"]), fine);
  assert.deepStrictEqual(j("raise", "CALL", -0.9, "ALLIN", ["FOLD"]), {same: false, fine: false, cost: 0.9}, "... and it gave up at least what the all-in loses against a fold");
  assert.deepStrictEqual(j("raise", "FOLD", -0.9, "CALL", ["CALL"]), fine);
  assert.deepStrictEqual(j("raise", "FOLD", -0.9, "ALLIN", ["CALL"]), {same: false, fine: false, cost: 0.9}, "... and the all-in that loses is priced");
  assert.deepStrictEqual(j("raise", "FOLD", -0.01, "ALLIN", ["ALLIN", "CALL"]), fine, "close to two plays");
  assert.deepStrictEqual(j("allin", "FOLD", -0.01, "CALL", ["ALLIN"]), fine, "against an all-in the all-in it is close to is a call");
  assert.deepStrictEqual(j("limp", "ALLIN", 0.01, "CALL", ["FOLD", "LIMP"]), fine, "calling along is a call");
  assert.deepStrictEqual(j("open", "ALLIN", 0.01, "RAISE", ["FOLD", "RAISE"]), fine);
  assert.deepStrictEqual(j("open", "FOLD", -0.01, "RAISE", ["ALLIN"]), {same: false, fine: false, cost: null}, "a small raise with a hand that is close between all-in and fold");
  /* a record that does not name them: the two plays of an all-in, the all-in against staying out, and nothing against a small raise */
  assert.deepStrictEqual(j("allin", "CALL", 0.01, "FOLD"), fine);
  assert.deepStrictEqual(j("open", "FOLD", -0.01, "ALLIN"), fine);
  assert.deepStrictEqual(j("limp", "ALLIN", 0.01, "CHECK"), fine);
  assert.deepStrictEqual(j("open", "FOLD", -0.01, "RAISE"), {same: false, fine: false, cost: null});
  assert.deepStrictEqual(j("raise", "CALL", -0.9, "ALLIN"), {same: false, fine: false, cost: 0.9});
  assert.deepStrictEqual(j("raise", "CALL", -0.9, "FOLD"), {same: false, fine: false, cost: null});
  /* the record keeps them with a close answer and with no other */
  assert.deepStrictEqual(R.answer({play: "CALL", delta: -0.9, close: true, near: ["FOLD"], line: "raise"}), {play: "CALL", delta: -0.9, close: true, near: ["FOLD"]});
  assert.deepStrictEqual(R.answer({play: "CALL", delta: 1.2, close: false, near: ["FOLD"], line: "raise"}), {play: "CALL", delta: 1.2, close: false});
  assert.deepStrictEqual(R.answer({play: "CALL", delta: -0.9, close: true, near: null, line: "raise"}), {play: "CALL", delta: -0.9, close: true});
});

test("the coach: a close hand is close to one play or two, which it names", () => {
  const std = (n) => new Array(n).fill(null);
  const asked = (stacks, q) => { const a = C.table({stacks, prizes: X4, profiles: std(stacks.length)}).ask(q); while (!a.step(1000)) { /* until it is solved */ } return a.answer(); };
  const whole = (out, plays) => {
    let close = 0;
    for (let h = 0; h < 169; h++) {
      if (!out.close[h]) { assert.strictEqual(out.near[h], null, `${E.HANDS[h]} is not close and names ${out.near[h]}`); continue; }
      close++;
      assert.ok(Array.isArray(out.near[h]) && out.near[h].length >= 1 && out.near[h].length <= 2, `${E.HANDS[h]}: ${JSON.stringify(out.near[h])}`);
      for (const c of out.near[h]) assert.ok(plays.includes(c) && c !== out.code[h], `${E.HANDS[h]} ${out.code[h]} is close to ${c}`);
    }
    return close;
  };
  /* the big blind of six against the button's raise to 2bb: three plays, and a close call is close to a fold alone */
  const bb = asked([15, 15, 15, 15, 15, 15], {hero: 5, line: "raise", from: [3], size: 2});
  assert.ok(whole(bb, ["FOLD", "CALL", "ALLIN"]) > 5);
  const thin = [];
  for (let h = 0; h < 169; h++) if (bb.code[h] === "CALL" && bb.close[h] && bb.delta[h] < -0.5) thin.push(h);
  assert.ok(thin.length > 5, `calls that are close to a fold while the all-in loses half a big blind and more: ${thin.length}`);
  for (const h of thin) {
    assert.deepStrictEqual(bb.near[h], ["FOLD"], E.HANDS[h]);
    const page = R.answer({play: bb.code[h], delta: bb.delta[h], close: bb.close[h], near: bb.near[h], line: "raise"});
    assert.deepStrictEqual(R.judge({line: "raise", did: "FOLD", page}), {same: false, fine: true, cost: 0}, E.HANDS[h]);
    const all = R.judge({line: "raise", did: "ALLIN", page});
    assert.ok(all.fine === false && all.cost > 0.5, `${E.HANDS[h]}: an all-in worth ${bb.delta[h].toFixed(2)}bb is not as good as the call, and is priced: ${JSON.stringify(all)}`);
  }
  /* first in with a short stack and against an all-in: two plays, each close to the other */
  assert.ok(whole(asked([9, 6, 5], {hero: 1, line: "open"}), ["FOLD", "ALLIN"]) > 0);
  assert.ok(whole(asked([9, 6, 5], {hero: 2, line: "allin", from: [1]}), ["FOLD", "CALL"]) > 0);
  /* first in with 14bb the row raises small: an all-in that barely earns is close to the fold, and to the raise where the row has the hand */
  const open = asked([14, 14, 14, 14, 14, 14], {hero: 3, line: "open"});
  whole(open, ["FOLD", "ALLIN", "RAISE"]);
  /* the big blind behind a player who only called checks or moves in */
  whole(asked([10, 10, 10], {hero: 2, line: "limp", limpers: [1]}), ["CHECK", "ALLIN"]);
});

test("a record: a game from its start to its end, written to a file and read back", () => {
  const g = aGame();
  assert.strictEqual(g.id, "20261227-150405-i000");
  assert.deepStrictEqual([g.place, g.prize, g.buyin, g.note, g.zone, g.ended - g.started], [2, 1.5, 5, "a note", 360, 300000]);
  const [h1, h2, h3] = g.hands;
  assert.deepStrictEqual([h1.pos, h2.pos, h3.pos], ["BTN", "CO", "BB"]);
  assert.strictEqual(h1.kinds[3], null, "no kind at the player's own seat");
  assert.deepStrictEqual(h1.page, {play: "RAISE", delta: -0.031, close: false, size: 2, calls: 0, solid: "ALLIN"});
  assert.ok(!("who" in h1) && !("set" in h1), "first in names nobody, and nothing was chosen by hand");
  assert.deepStrictEqual([h2.hand, h2.page, h2.did], [null, null, null], "a hand without cards has no answer and no play");
  assert.deepStrictEqual([h3.who, h3.set, h3.did], [[3], true, "CALL"]);
  assert.ok(!("solid" in h3.page), "against solid players the same play: not said twice");
  const f = R.file([g], {now: g.started + 400000, page: 11}), text = R.write(f);
  assert.deepStrictEqual(JSON.parse(text), JSON.parse(JSON.stringify(f)), "the file's text is the file");
  assert.strictEqual(text.split("\n").length, 1 + 1 + 3 + 1 + 1 + 1, "a line for the file, one for the game, one for every hand");
  assert.deepStrictEqual(R.problems(JSON.parse(text), {kinds: KINDS, wheels: WHEELS}), []);
  assert.deepStrictEqual(R.gamesOf(JSON.parse(text)).length, 1);
  assert.strictEqual(R.gamesOf({nothing: 1}), null);
  assert.match(R.fileName(g.started), /^menlo-six-games-\d{4}-\d\d-\d\d-\d{4}\.json$/);
  assert.strictEqual(R.words(h1), "BTN of 6 \u00b7 15bb \u00b7 A7o \u00b7 first in \u2192 raise to 2bb; you: fold");
  assert.strictEqual(R.words(h2), "CO of 6 \u00b7 15bb \u00b7 no cards");
  assert.strictEqual(R.words(h3), "BB of 6 \u00b7 15bb \u00b7 QJo \u00b7 BTN all-in \u2192 fold; you: call (1.96bb given up)");
  assert.strictEqual(R.spot({n: 6, line: "raise", who: [1, 3], size: 2.5}), "HJ raised to 2.5bb, BTN called");
  assert.strictEqual(R.spot({n: 6, line: "limp", who: [0, 2]}), "UTG and CO only called");
  assert.strictEqual(R.spot({n: 3, line: "re_allin", who: [1, 2], size: 2}), "you raised to 2bb, SB and BB all-in");
  const s = R.summary([g, R.place(aGame({later: 900000, rnd: 0.1}), 5), R.place(aGame({later: 1800000, rnd: 0.2}), 0)]);
  assert.deepStrictEqual([s.games, s.placed, s.paid, s.won, s.net], [3, 2, 1, 1.5, -0.5], "three games, two with a place, one of them paid");
  assert.deepStrictEqual(s.places, [0, 1, 0, 0, 1, 0]);
  assert.deepStrictEqual([s.hands, s.cards, s.answered, s.said, s.same, s.fine, s.other, s.unpriced], [9, 6, 6, 6, 0, 0, 6, 3]);
  assert.ok(Math.abs(s.lost - 3 * 1.959) < 1e-9, `the folds of the small raise cost nothing the page can name, the calls ${s.lost}`);
});

test("a record: nothing to decide is said of a hand, and a game is sound where every part that is read is there", () => {
  const table = {game: "x4", n: 3, stacks: [9, 6, 0.5], kinds: [U, U, U], no: 1, t: 2000, seat: 2, line: "allin", who: [1], size: 2};
  const none = R.hand(Object.assign({hand: "K7o", page: null, none: true}, table));
  assert.strictEqual(none.none, true);
  assert.strictEqual(R.words(none), "BB of 3 \u00b7 0.5bb \u00b7 K7o \u00b7 SB all-in (nothing to decide)");
  assert.ok(!("none" in R.hand(Object.assign({hand: null, page: null, none: true}, table))), "no cards: nothing to say");
  assert.ok(!("none" in R.hand(Object.assign({hand: "K7o", page: R.answer({play: "FOLD", delta: -1, close: false, line: "allin"}), none: true}, table))), "an answer: there was something to decide");
  const g = R.newGame({now: 1000, zone: 0, page: 11, game: "x4", prizes: X4, rnd: 0.3});
  g.hands.push(none);
  assert.deepStrictEqual(R.problems([R.finish(g, {now: 5000, place: 3})], {kinds: KINDS, wheels: WHEELS}), []);
  assert.ok(R.sound(g) && R.sound(aGame()) && R.sound(R.newGame({now: 5, page: 11, game: "x4", prizes: X4})));
  /* what a reader would trip over is hard; what only cannot be so is not */
  const broken = (change) => { const c = JSON.parse(JSON.stringify(aGame())); change(c); return R.sound(c); };
  for (const [what, change] of [
    ["a hand that is nothing", (c) => { c.hands[0] = null; }], ["an empty hand", (c) => { c.hands[0] = {}; }], ["no seats named", (c) => { c.hands[2].who = null; }],
    ["a seat that is not at the table", (c) => { c.hands[2].who = [9]; }], ["stacks", (c) => { c.hands[0].stacks = "15"; }], ["kinds", (c) => { c.hands[0].kinds = null; }],
    ["cards", (c) => { c.hands[0].hand = 77; }], ["a line", (c) => { c.hands[0].line = "check"; }], ["an answer", (c) => { c.hands[0].page = "RAISE"; }],
    ["a play", (c) => { c.hands[0].did = "MUCK"; }], ["a wheel that is no word", (c) => { c.game = 4; }], ["a hand's wheel", (c) => { c.hands[0].game = null; }],
    ["prizes", (c) => { c.prizes = 2.5; }], ["a place", (c) => { c.place = "2nd"; }], ["a prize", (c) => { c.prize = "1.5"; }], ["a note", (c) => { c.note = 5; }],
    ["an end", (c) => { c.ended = "then"; }], ["a buy-in", (c) => { c.buyin = "$5"; }], ["players", (c) => { c.hands[1].n = 7; }], ["a seat", (c) => { c.hands[1].seat = 6; }],
    ["no list of hands", (c) => { c.hands = 3; }], ["no id", (c) => { c.id = 5; }], ["the answer first in", (c) => { c.hands[0].first = 3; }],
    /* text that was changed by hand, which the page took once and then tripped over */
    ["no name of the seat", (c) => { delete c.hands[0].pos; }], ["a seat's name that is no word", (c) => { c.hands[0].pos = {}; }],
    ["a start no calendar has", (c) => { c.started = 1e21; }], ["an end no calendar has", (c) => { c.ended = 8.7e15; }], ["a hand's time no calendar has", (c) => { c.hands[2].t = 8.7e15; }],
    ["a time zone that is a word", (c) => { c.zone = "x"; }], ["a time zone no place has", (c) => { c.zone = 1e21; }],
    ["first in, and the seats it names are a number", (c) => { c.hands[0].who = 5; }], ["a hand numbered with a thing", (c) => { c.hands[1].no = {}; }],
    ["a raise's size that is no number", (c) => { c.hands[0].page.size = "2"; }], ["calls that are no count", (c) => { c.hands[0].page.calls = 5; }],
    ["an answer against solid players that is no play", (c) => { c.hands[0].page.solid = 7; }], ["an answer's worth that is no number", (c) => { c.hands[0].page.delta = "1"; }],
    ["a prize no game pays", (c) => { c.prizes = [1e300, 1.5]; }], ["a stack no table has", (c) => { c.hands[0].stacks[0] = 1e300; }], ["an answer worth more than any game", (c) => { c.hands[0].page.delta = 1e300; }],
    ["a stack that is no number", (c) => { c.hands[0].stacks[0] = "15"; }], ["a kind that is no word", (c) => { c.hands[0].kinds[0] = 7; }], ["a page that is no number", (c) => { c.page = "eleven"; }],
    ["the table an answer first in was seen at", (c) => { c.hands[0].first = {play: "RAISE", delta: 0, close: false, at: {game: "x4", stacks: [15], kinds: [null]}}; }],
    ["a change that no calendar has", (c) => { c.edited = 1e21; }],
  ]) assert.strictEqual(broken(change), false, what);
  for (const [what, change] of [
    ["a wheel this page does not know", (c) => { c.game = "constructor"; c.hands[0].game = "x5"; }], ["a kind it does not know", (c) => { c.hands[0].kinds[0] = "shark"; }],
    ["hands out of their order", (c) => { c.hands[1].no = 5; c.hands[2].t = 0; }], ["a prize that is not the place's", (c) => { c.prize = 9; }],
    ["a seat's other name", (c) => { c.hands[0].pos = "CO"; }], ["a play without cards", (c) => { c.hands[1].did = "FOLD"; }],
    ["first in, and seats are named", (c) => { c.hands[0].who = [1]; }], ["a mark that is no mark", (c) => { c.hands[2].set = "yes"; }],
    ["a time before 1970", (c) => { c.started = -5; }],
  ]) assert.strictEqual(broken(change), true, what);
  /* a hand in words names the seat by where it is, whatever the text calls it */
  const odd = JSON.parse(JSON.stringify(aGame().hands[0]));
  delete odd.pos;
  assert.match(R.words(odd), /^BTN of 6 /);
});

test("a record: a place that is put right, and what is wrong with a file is said", () => {
  const g = aGame();
  R.place(g, 1);
  assert.deepStrictEqual([g.place, g.prize], [1, 2.5]);
  R.place(g, 4);
  assert.deepStrictEqual([g.place, g.prize], [4, 0], "out of the money is a place with no prize");
  R.place(g, 0);
  assert.deepStrictEqual([g.place, g.prize], [null, null], "kept without a place");
  const wrong = (change, word) => {
    const f = JSON.parse(JSON.stringify(R.file([aGame()], {now: 1, page: 11})));
    change(f);
    const said = R.problems(f, {kinds: KINDS, wheels: WHEELS});
    assert.ok(said.length >= 1 && said.some((t) => t.includes(word)), `${word}: ${JSON.stringify(said)}`);
  };
  wrong((f) => { f.what = "something else"; }, "what:");
  wrong((f) => { f.version = 2; }, "version 2");
  wrong((f) => { f.games[0].place = 7; }, "place 7");
  wrong((f) => { f.games[0].prize = 2.5; }, "place 2 is paid 1.5");
  wrong((f) => { f.games[0].game = "x5"; }, 'wheel "x5"');
  wrong((f) => { f.games[0].ended = f.games[0].started - 1; }, "ended before it started");
  wrong((f) => { f.games.push(JSON.parse(JSON.stringify(f.games[0]))); }, "the same id twice");
  wrong((f) => { f.games[0].hands[0].hand = "KAs"; }, 'cards "KAs"');
  wrong((f) => { f.games[0].hands[0].stacks.pop(); }, "stacks");
  wrong((f) => { f.games[0].hands[0].kinds[0] = "shark"; }, "shark");
  wrong((f) => { f.games[0].hands[0].kinds[3] = "std"; }, "kinds of player");
  wrong((f) => { f.games[0].hands[0].pos = "CO"; }, "seat 3 of 6 is BTN");
  wrong((f) => { f.games[0].hands[1].no = 5; }, "numbered 5");
  wrong((f) => { f.games[0].hands[2].t = 0; }, "put away before the one before it");
  wrong((f) => { f.games[0].hands[2].who = [5]; }, "the seats it names");
  wrong((f) => { f.games[0].hands[2].line = "check"; }, 'line "check"');
  wrong((f) => { f.games[0].hands[2].did = "MUCK"; }, 'played "MUCK"');
  wrong((f) => { f.games[0].hands[1].did = "FOLD"; }, "a play without cards");
  wrong((f) => { f.games[0].hands[0].page.play = "SHOVE"; }, "the page's answer");
  wrong((f) => { f.games[0].hands[0].line = "allin"; f.games[0].hands[0].who = [0]; f.games[0].hands[0].seat = 0; f.games[0].hands[0].pos = "UTG"; f.games[0].hands[0].kinds = [null, U, U, U, U, U]; }, "allin from the UTG seat");
  wrong((f) => { delete f.games[0].id; }, "no id, start or list of hands");
  wrong((f) => { f.games[0].hands[2].page.near = ["CALL"]; }, "the plays the answer is close to");          // the answer is not close
  wrong((f) => { f.games[0].hands[2].none = true; }, "nothing to decide, and an answer");
  wrong((f) => { f.games[0].edited = f.games[0].ended - 1; }, "put right before it ended");
  wrong((f) => { f.games[0].hands[0].first = {play: "RAISE", delta: 0, close: false}; }, "the answer first in");     // the hand did not go on
  assert.deepStrictEqual(R.problems("text", {}), ["not a file of games: no list of games in it"]);
  assert.deepStrictEqual(R.problems([aGame()], {kinds: KINDS, wheels: WHEELS}), [], "a bare list of games is read too");
});

test("a record: lists of games are put together by id; the fuller copy stays, and of two as full the later", () => {
  const a = aGame(), b = aGame({later: 900000, rnd: 0.1}), half = aGame();
  half.hands.pop();
  assert.deepStrictEqual(R.merge([[b], [a]]).map((g) => g.id), [a.id, b.id], "in the order they were played");
  assert.strictEqual(R.merge([[half], [a]])[0].hands.length, 3, "the copy with more hands");
  assert.strictEqual(R.merge([[a], [half]])[0].hands.length, 3, "... whichever came first");
  const fixed = R.place(aGame(), 3);
  fixed.note = "it was third";
  assert.deepStrictEqual([R.merge([[a], [fixed]])[0].place, R.merge([[a], [fixed]])[0].note], [3, "it was third"], "a place put right reaches a list that had the game");
  assert.strictEqual(R.merge([[a, {id: 5}, null, "x"]]).length, 1, "what is no game is left out");
  /* a copy that was put right later stays, whichever list it comes in: a place that was taken away too */
  const cleared = R.place(aGame(), 0);
  cleared.edited = cleared.ended + 60000;
  assert.strictEqual(R.merge([[a], [cleared]])[0].place, null);
  assert.strictEqual(R.merge([[cleared], [a]])[0].place, null, "the earlier copy does not put its place back");
  const again = R.place(aGame(), 1);
  again.edited = cleared.edited + 60000;
  assert.deepStrictEqual([R.merge([[again], [cleared], [a]])[0].place, R.merge([[a], [cleared], [again]])[0].place], [1, 1]);
  assert.strictEqual(R.merge([[cleared], [half]])[0].hands.length, 3, "more hands still come first");
});

test("a record: an answer that only one copy of a game has goes over to the copy that stays", () => {
  const copy = (g) => JSON.parse(JSON.stringify(g));
  const whole = aGame(), early = copy(whole), later = copy(whole);
  early.hands[0].page = null;                         // the file was taken while this answer was still owed
  later.edited = later.ended + 5000;                  // (as the page stamps the game when the answer comes)
  for (const lists of [[[early], [later]], [[later], [early]], [[early], [whole]], [[whole], [early]]]) assert.deepStrictEqual(R.merge(lists)[0].hands[0].page, whole.hands[0].page);
  /* the copy that stays is the later one in everything else, and the lists that were given are left as they are */
  const placed = R.place(copy(early), 3);
  placed.edited = placed.ended + 90000;
  const m = R.merge([[whole], [placed]])[0];
  assert.deepStrictEqual([m.place, m.prize, m.hands[0].page, m.hands.length], [3, 0, whole.hands[0].page, 3], "the place of the later copy, the answer of the other");
  assert.deepStrictEqual([placed.hands[0].page, whole.place], [null, 2]);
  assert.deepStrictEqual(R.problems([m], {kinds: KINDS, wheels: WHEELS}), []);
  /* not from a hand that is another hand */
  const other = copy(whole), stale = copy(early);
  other.hands[0].hand = "A8o";
  stale.edited = stale.ended + 1;
  assert.strictEqual(R.merge([[other], [stale]])[0].hands[0].page, null);
  const moved = copy(whole);
  moved.hands[0].stacks[0] = 14;
  assert.strictEqual(R.merge([[moved], [stale]])[0].hands[0].page, null, "nor from the same cards at another table");
  /* whether a small raise calls an all-in behind it goes over too, where the play is the same */
  const bare = copy(whole);
  delete bare.hands[0].page.calls;
  bare.edited = bare.ended + 1;
  assert.strictEqual(R.merge([[whole], [bare]])[0].hands[0].page.calls, 0);
  assert.strictEqual(R.merge([[bare], [whole]])[0].hands[0].page.calls, 0);
  const folds = copy(bare);
  folds.hands[0].page = {play: "FOLD", delta: 0, close: false};
  assert.ok(!("calls" in R.merge([[whole], [folds]])[0].hands[0].page), "(another play: it stays as it is)");
  /* nothing to decide is an answer too */
  const none = copy(whole), asked = copy(whole);
  none.hands[2].page = null; none.hands[2].none = true;
  asked.hands[2].page = null; asked.edited = asked.ended + 1;
  assert.strictEqual(R.merge([[none], [asked]])[0].hands[2].none, true);
});

test("a record: where the page asked who it was and was not told, the hand says so and has no answer", () => {
  const table = {game: "x4", n: 6, stacks: [15, 15, 15, 15, 15, 15], kinds: [U, U, U, U, U, U], no: 1, t: 2000, size: 2};
  const answer = R.answer({play: "CALL", delta: 0.1, close: false, line: "allin"});
  /* whatever else the page holds of the hand: no answer, no mark that the seats were chosen, nothing to decide not said */
  const blind = R.hand(Object.assign({seat: 5, hand: "K3o", line: "allin", who: [4], asked: true, set: true, page: answer, none: true, did: "CALL"}, table));
  assert.deepStrictEqual([blind.asked, blind.page, "set" in blind, "none" in blind, blind.who, blind.did], [true, null, false, false, [4], "CALL"]);
  assert.strictEqual(R.judge(blind), null, "no answer: nothing to set the play against");
  /* in the big blind the all-in itself is the page's first guess; in another seat the line was chosen */
  assert.strictEqual(R.words(blind), "BB of 6 \u00b7 15bb \u00b7 K3o \u00b7 not said what happened; you: call");
  const words = (o) => R.words(R.hand(Object.assign({hand: "K3o", asked: true}, table, o)));
  assert.strictEqual(words({seat: 3, line: "allin", who: [2]}), "BTN of 6 \u00b7 15bb \u00b7 K3o \u00b7 an all-in, not said whose");
  assert.strictEqual(words({seat: 3, line: "raise", who: [2], size: 2.5}), "BTN of 6 \u00b7 15bb \u00b7 K3o \u00b7 a raise to 2.5bb, not said whose");
  assert.strictEqual(words({seat: 3, line: "limp", who: [2]}), "BTN of 6 \u00b7 15bb \u00b7 K3o \u00b7 callers, not said who");
  assert.strictEqual(words({seat: 1, line: "re_allin", who: [5]}), "HJ of 6 \u00b7 15bb \u00b7 K3o \u00b7 you raised to 2bb, an all-in, not said whose");
  /* first in nobody is asked about */
  const open = R.hand(Object.assign({seat: 2, hand: "K3o", line: "open", who: [], asked: true, page: answer}, table));
  assert.ok(!("asked" in open) && open.page === answer);
  /* a game with such a hand is as the page writes it; the mark beside an answer or a choice is not */
  const g = R.newGame({now: 1000, zone: 0, page: 12, game: "x4", prizes: X4, rnd: 0.3});
  g.hands.push(blind);
  R.finish(g, {now: 5000, place: 4});
  assert.deepStrictEqual(R.problems([g], {kinds: KINDS, wheels: WHEELS}), []);
  assert.ok(R.sound(g));
  const bent = (change) => { const c = JSON.parse(JSON.stringify(g)); change(c.hands[0]); return R.problems([c]).join(" | "); };
  for (const change of [(h) => { h.page = answer; }, (h) => { h.set = true; }, (h) => { h.none = true; }]) assert.match(bent(change), /hand 1: the page asked who it was, and nobody was in, or the seats were chosen, or there is an answer/);
  assert.match(bent((h) => { h.asked = "yes"; }), /hand 1: the mark that the page asked who it was/);
  /* an answer that another copy has (a page before this one worked its guess out) does not go over to it */
  const other = JSON.parse(JSON.stringify(g));
  delete other.hands[0].asked;
  other.hands[0].page = answer;
  assert.strictEqual(R.merge([[other], [g]])[0].hands[0].page, null);
  assert.strictEqual(R.merge([[other], [g]])[0].hands[0].asked, true);
  /* the reader: nothing to ask again, and the summary says how many such hands there are */
  const a = Games.again([g]);
  assert.deepStrictEqual([a.asked, a.unsaid, a.filled.length, a.skipped], [0, 1, 0, 0]);
  assert.match(Games.sum([g]).join("\n"), /In 1 the page asked who had moved all-in, raised or called and was not told: it gave no answer there\./);
  assert.match(Games.hands([g], {}).join("\n"), /K3o \u00b7 not said what happened; you: call/);
  assert.doesNotMatch(Games.sum([aGame()]).join("\n"), /the page asked who/);
});

test("the reader of the page's files: what the games came to, and every hand on a line", () => {
  const games = [aGame(), R.place(aGame({later: 3600000, rnd: 0.1}), 5)], text = Games.sum(games).join("\n");
  assert.match(text, /^2 games, 2026-12-27 \(x4 2\)/);
  assert.match(text, /Places {4}1st 0 \u00b7 2nd 1 \u00b7 3rd 0 \u00b7 4th 0 \u00b7 5th 1 \u00b7 6th 0/);
  assert.match(text, /in the money 1 of 2 \(50%; an even player at these wheels: 33%\)/);
  assert.match(text, /prizes of 1\.5 buy-ins for 2 paid in: -0\.5, -25% of a buy-in a game/);
  assert.match(text, /an even player gets -33% with the wheels these games had, and -7% over all wheels/, "a x4 game pays four of the six buy-ins");
  assert.match(text, /\$5 \u00d72: -\$2\.50/);
  assert.match(text, /said in 4 hands: the page's in 0, as good in 0, another in 4 \(3\.92bb given up; 2 the page cannot price\)/);
  assert.match(text, /an all-in before you +2 +2 +0 +0 +2 +3\.92bb$/m);
  assert.match(text, /first in +2 +2 +0 +0 +2 +\*$/m, "a fold where the page raises small has no price");
  assert.match(text, /\* with plays the page cannot price/);
  assert.match(text, /1\.96bb {2}20261227-150405-i000 hand 3: BB of 6 \u00b7 15bb \u00b7 QJo \u00b7 BTN all-in \u2192 fold; you: call$/m);
  assert.match(text, /chosen by hand in 2 of 4 hands with cards\. In 2 the page's "nobody in" stood/);
  assert.deepStrictEqual(Games.sum([]), ["No games."]);
  /* whole percentages keep their zeros */
  assert.match(Games.sum([aGame()]).join("\n"), /prizes of 1\.5 buy-ins for 1 paid in: \+0\.5, \+50% of a buy-in a game/);
  const lost = [0.1, 0.2, 0.3, 0.4, 0.6].map((rnd, i) => R.place(aGame({later: 1e6 * (i + 1), rnd}), 4 + (i % 3)));
  assert.match(Games.sum(lost).join("\n"), /prizes of 0 buy-ins for 5 paid in: -5, -100% of a buy-in a game/);
  const six6 = R.newGame({now: 1000, zone: 0, page: 11, game: "x6", prizes: Coach.GAMES.x6.prizes, rnd: 0.3});
  assert.match(Games.sum([R.finish(six6, {now: 5000, place: 1})]).join("\n"), /prizes of 4 buy-ins for 1 paid in: \+3, \+300% of a buy-in a game\n +an even player gets 0% with the wheels these games had/);
  const lines = Games.hands(games, {});
  assert.strictEqual(lines.length, 2 * 4);
  assert.match(lines[0], /^20261227-150405-i000 {2}2026-12-27 09:04 {2}x4 {2}2nd, 1\.5 buy-ins {2}3 hands {2}\$5 {2}"a note"$/, "the day and the hour are the player's own: six hours behind UTC");
  assert.match(lines[3], /^ {3}3 {2}09:05 {2}BB of 6/);
  assert.strictEqual(Games.hands(games, {other: true}).length, 2 * 3, "only the hands played another way than the page said");
  /* the blinds of a hand are read off its stacks */
  assert.match(lines[1], / {2}\(10\/20\)$/);
  assert.strictEqual(Games.blindsAt({game: "x4", stacks: [9, 6, 5]}), "  (~50/100)");
  assert.strictEqual(Games.blindsAt({game: "x6", stacks: [7.5, 7.5, 7.5, 7.5, 7.5, 7.5]}), "  (20/40)");
  assert.strictEqual(Games.blindsAt({game: "x5", stacks: [9, 6, 5]}), "", "a wheel that is not known has no chips to count");
  assert.strictEqual(Games.hands(games, {game: games[1].id}).length, 4);
});

test("the reader of the page's files: the answer first in of a hand that went on is asked at the table it was seen at", () => {
  /* the button of three raises small; the big blind moves in; then the small blind's stack is put right */
  const seen = {game: "x4", n: 3, seat: 0, stacks: [15, 15, 15], kinds: [null, U, U], hand: "AJo"};
  const hand = Object.assign({}, seen, {stacks: [15, 6, 15], line: "re_allin", who: [2], size: 2});
  const first = Games.askAgain(Object.assign({line: "open"}, seen)), main = Games.askAgain(hand), elsewhere = Games.askAgain(Object.assign({}, hand, {line: "open"}));
  assert.match(first.play, /^RAISE/, "(first in it is a small raise)");
  assert.notStrictEqual(R.said(elsewhere.play, "open"), R.said(first.play, "open"), "(and another play first in with the small blind at 6bb)");
  const g = R.newGame({now: 1000, zone: 0, page: 11, game: "x4", prizes: X4, rnd: 0.3});
  g.hands.push(R.hand(Object.assign({}, hand, {no: 1, t: 2000, kinds: [U, U, U], page: main, did: "CALL",
                                               first: Object.assign({}, first, {did: "RAISE", at: {game: "x4", stacks: [15, 15, 15], kinds: [null, U, U]}})})));
  R.finish(g, {now: 5000, place: 1});
  assert.deepStrictEqual(R.problems([g], {kinds: KINDS, wheels: WHEELS}), []);
  const a = Games.again([g]);
  assert.deepStrictEqual([a.asked, a.same, a.firsts, a.moved], [1, 1, {asked: 1, same: 1}, []]);
  assert.deepStrictEqual(Games.firstOf(g.hands[0]).stacks, [15, 15, 15]);
  /* without the table it was seen at it is asked at the hand's own, as a hand that kept its table is */
  delete g.hands[0].first.at;
  assert.deepStrictEqual(Games.firstOf(g.hands[0]).stacks, [15, 6, 15]);
  const b = Games.again([g]);
  assert.deepStrictEqual([b.same, b.firsts, b.moved.length], [1, {asked: 1, same: 0}, 1]);
  assert.match(b.moved[0], /hand 1: .*, first in: then raise/);
});

test("the reader of the page's files: a hand asked again is the coach's answer today", () => {
  /* the button of three on the bubble, against unknown blinds: the coach's answer with the kind as it is */
  const table = {game: "x4", n: 3, stacks: [9, 6, 5], kinds: [null, U, U]};
  const ask = C.table({stacks: [9, 6, 5], prizes: X4, profiles: [null, Coach.PROFILES.unknown, Coach.PROFILES.unknown]}).ask({hero: 0, line: "open"});
  while (!ask.step(1000)) { /* until it is solved */ }
  const out = ask.answer(), g = R.newGame({now: 1000, zone: 0, page: 11, game: "x4", prizes: X4, rnd: 0.3});
  for (const [no, hand] of [[1, "K7o"], [2, "A2s"], [3, "72o"]]) {
    const i = H[hand], now = Games.askAgain(Object.assign({seat: 0, hand, line: "open"}, table));
    assert.strictEqual(now.play, out.code[i], hand);
    assert.ok(Math.abs(now.delta - out.delta[i]) < 0.0006, `${hand}: ${now.delta} for ${out.delta[i]}`);
    g.hands.push(R.hand(Object.assign({no, t: 1000 + no, seat: 0, hand, line: "open", who: [], size: 2, page: now}, table)));
  }
  /* the big blind against the button's all-in, and a hand that was put away before its answer was there */
  g.hands.push(R.hand({no: 4, t: 2000, game: "x4", n: 3, seat: 2, stacks: [9, 6, 5], kinds: [U, "chips", null], hand: "A9o", line: "allin", who: [0], size: 2, page: null}));
  g.hands[1].page = Object.assign({}, g.hands[1].page, {play: g.hands[1].page.play === "FOLD" ? "ALLIN" : "FOLD"});      // as if an earlier page had answered otherwise
  g.hands.push(R.hand({no: 5, t: 3000, game: "x4", n: 3, seat: 1, stacks: [9, 6, 5], kinds: [U, null, U], hand: null, line: "open", who: [], size: 2, page: null}));
  const a = Games.again([R.finish(g, {now: 5000, place: 3})]);
  assert.deepStrictEqual([a.asked, a.same, a.moved.length, a.filled.length, a.skipped], [4, 2, 1, 1, 0], JSON.stringify(a));
  assert.match(a.moved[0], /hand 2: BTN of 3 \u00b7 9bb \u00b7 A2s \u00b7 first in: then /);
  assert.match(a.filled[0], /hand 4: BB of 3 \u00b7 5bb \u00b7 A9o \u00b7 BTN all-in: no answer then, now /);
  assert.strictEqual(Games.askAgain({game: "x5", n: 3, seat: 0, stacks: [9, 6, 5], kinds: [null, U, U], hand: "AA", line: "open"}), null, "a wheel the coach does not have");
});

test("the reader of the page's files: games are put with the ones that are kept, once", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "six-games-")), file = (name) => path.join(dir, name);
  try {
    const a = aGame(), b = aGame({later: 900000, rnd: 0.1});
    fs.writeFileSync(file("one.json"), R.write(R.file([a], {now: 1, page: 11})));
    fs.writeFileSync(file("two.json"), R.write(R.file([a, b], {now: 2, page: 11})));
    assert.deepStrictEqual(Games.add([file("one.json")], file("kept/games.json")), {fresh: 1, changed: 0, all: 1, same: 0});
    assert.deepStrictEqual(Games.add([file("two.json")], file("kept/games.json")), {fresh: 1, changed: 0, all: 2, same: 1});
    assert.deepStrictEqual(Games.add([file("one.json"), file("two.json")], file("kept/games.json")), {fresh: 0, changed: 0, all: 2, same: 3});
    fs.writeFileSync(file("fixed.json"), R.write(R.file([R.place(aGame(), 3)], {now: 3, page: 11})));
    assert.deepStrictEqual(Games.add([file("fixed.json")], file("kept/games.json")), {fresh: 0, changed: 1, all: 2, same: 0});
    const kept = Games.load(file("kept/games.json"));
    assert.deepStrictEqual(kept.problems, []);
    assert.deepStrictEqual(kept.games.map((g) => [g.id, g.place]), [[a.id, 3], [b.id, 2]]);
    /* a file that is not the page's is refused, and nothing is written */
    const before = fs.readFileSync(file("kept/games.json"), "utf8"), bad = JSON.parse(JSON.stringify(R.file([aGame({later: 5e6, rnd: 0.7})], {now: 4, page: 11})));
    bad.games[0].hands[0].hand = "KAs";
    fs.writeFileSync(file("bad.json"), JSON.stringify(bad));
    assert.throws(() => Games.add([file("bad.json")], file("kept/games.json")), /cards "KAs"[\s\S]*Nothing was added/);
    fs.writeFileSync(file("garbage.json"), "{oops");
    assert.throws(() => Games.add([file("garbage.json")], file("kept/games.json")), /cannot be read/);
    assert.strictEqual(fs.readFileSync(file("kept/games.json"), "utf8"), before);
    assert.strictEqual(Games.collect([file("one.json"), file("two.json")]).games.length, 2, "several files are one list");
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test("the rules tab: what the review's file says is whole, and what its rules say of two all-ins is the coach's answer", () => {
  const Review = require(path.join(six, "review.js")), Quick = require(path.join(six, "quick.js"));
  /* the file: counts that fit one another, and every mistake with its parts */
  assert.ok(Review.games > 0 && Review.hands > Review.decisions && Review.decisions > Review.same && Review.same > 0);
  assert.ok(Review.lost > Review.lostFolding && Review.lostFolding > 0 && Review.raiser.called <= Review.raiser.of);
  assert.ok(Review.mistakes.length >= 3 && Review.mistakes.length <= 6 && Review.right.length >= 1 && Review.note.length > 40);
  const levels = Review.mistakes.map((m) => ["high", "mid", "low"].indexOf(m.level));
  assert.ok(levels.every((l, i) => l >= 0 && (i === 0 || l >= levels[i - 1])), "the costliest first: " + levels);
  for (const m of Review.mistakes) {
    for (const part of ["tag", "title", "seen", "cost", "short", "fix"]) assert.ok(typeof m[part] === "string" && m[part].length > 5, `${m.title}: ${part}`);
    assert.ok(m.short.length <= 100 && m.fix.length > m.short.length, `${m.title}: the line in short is the shorter one`);
    assert.ok(Number.isInteger(m.rule) && m.rule >= 1 && m.rule <= 8, `${m.title}: rule ${m.rule}`);
    assert.ok(m.hands.length >= 3 && m.hands.every((h) => h in H) && new Set(m.hands).size === m.hands.length, `${m.title}: ${m.hands}`);
    assert.ok(typeof m.train === "string");
  }
  /* a line of hands for the call of an all-in says whose it is: the big blind's 77+ and AJ+ are not the button's
     99+ and AQ+, the seats before the button have a touch less than it and the small blind a touch more (the
     quick tab's tables of an x4 game, unknown players, 10bb, against the first seat) */
  const callsAt = (seat) => {
    const text = Quick.t[`a|unknown|6|allin|${seat}|0`][Quick.stacks.indexOf(10)], codes = [];
    let i = 0;
    for (const m of text.matchAll(/([a-z])(\d*)/g)) for (let k = m[2] ? +m[2] : 1; k > 0; k--) codes[Quick.order[i++]] = Quick.letters[m[1]];
    return codes;
  };
  const holds = (seat, hands) => { const range = C.parseRange(hands), codes = callsAt(seat); return E.HANDS.every((_, h) => (range[h] > 0) === (codes[h] !== "FOLD")); };
  for (const [seat, hands] of [[5, "77+, ATs+, AJo+"], [3, "99+, AQs+, AQo+"], [2, "99+, AQs+, AKo"], [1, "TT+, AQs+, AKo"], [4, "88+, AJs+, AQo+"]]) assert.ok(holds(seat, hands), `the calls of a first-seat all-in from seat ${seat}: ${hands}`);
  for (const m of Review.mistakes) for (const part of [m.short, m.fix]) {
    if (/77\+ (and|or) AJ\+/.test(part)) assert.ok(/77\+ (and|or) AJ\+ in the big blind, 99\+ (and|or) AQ\+ on the button/.test(part), `${m.title}: ${part}`);
  }
  /* the table the rules are read at is one of the quick tab's, for every line the tab shows */
  for (const [n, line, seat, from] of [[6, "open", 0, ""], [6, "open", 4, ""], [6, "allin", 5, 0], [6, "allin", 5, 3], [6, "allin", 3, 0], [6, "raise", 3, 0], [6, "raise", 3, 2], [6, "raise", 4, 3],
                                       [3, "open", 0, ""], [3, "open", 1, ""], [3, "allin", 2, 0], [3, "allin", 2, 1]]) assert.ok(Quick.t[`a|unknown|${n}|${line}|${seat}|${from}`], `${n} ${line} ${seat} ${from}`);
  assert.ok(Quick.t["h|any|2|open|0|"] && Quick.t["h|any|2|allin|1|0"] && Quick.stacks.includes(10));
  /* rule 4, which no table holds: jacks or better on the button, tens and ace-king too in the big blind; ace-jack a
     fold; kings or better with three left */
  const U = Coach.PROFILES.unknown;
  const two = (n, seat, from) => answer(C.table({stacks: Array(n).fill(10), prizes: X4, profiles: Array.from({length: n}, (_, j) => (j === seat ? null : U))}), {hero: seat, line: "allin", from}).answer();
  const calls = (o) => E.HANDS.filter((_, h) => o.code[h] !== "FOLD").sort().join(" ");
  const early = two(6, 5, [0, 1]), late = two(6, 5, [3, 4]), three = two(3, 2, [0, 1]);
  assert.strictEqual(calls(early), "AA AKo AKs JJ KK QQ TT");
  assert.strictEqual(calls(two(6, 3, [0, 1])), "AA JJ KK QQ");
  assert.strictEqual(calls(two(6, 4, [0, 1])), "AA AKs JJ KK QQ TT");
  assert.strictEqual(calls(three), "AA KK");
  for (const o of [early, late, three]) for (const name of ["AJs", "AJo"]) assert.strictEqual(o.code[H[name]], "FOLD", name);
  assert.strictEqual(early.code[H.AQs], "FOLD");
  assert.strictEqual(late.code[H.AQs], "CALL");
});

console.log(`${done.length} tests passed`);
