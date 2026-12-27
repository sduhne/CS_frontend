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

test("the coach: a player of whom nothing is known plays for chips three times in ten", () => {
  const st = [9, 6, 5], un = Coach.PROFILES.unknown, ch = Coach.PROFILES.chips;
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
    const out = of(un, hero);
    let differ = 0;
    for (let h = 0; h < 169; h++) if ((D[h] > 0) !== (out.code[h] === "ALLIN")) { differ++; assert.ok(Math.abs(D[h]) < 0.02, `${E.HANDS[h]}: ${D[h]}`); }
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
  /* heads-up there is nothing to be unknown about */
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

console.log(`${done.length} tests passed`);
