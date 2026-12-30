// What the Daily Hyper solver, prize model and coach must keep doing: node tools/hyper_test.js  (tests/test_hyper.py runs it)
//
//   node tools/hyper_test.js --field      prints tables with a field around them and what each stack is worth,
//                                         as JSON: tests/test_hyper.py holds them to poker_coach/icm.py
"use strict";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const six = path.join(ROOT, "guide", "six"), hyper = path.join(ROOT, "guide", "hyper");
const Spin6 = require(path.join(six, "engine.js")), G = require(path.join(hyper, "coach.js")), Prize = require(path.join(hyper, "prize.js"));
const EQ = require(path.join(six, "eq.js")), THREE = require(path.join(six, "three.js")), DECK = require(path.join(hyper, "deck.js"));
const E = Spin6.create(EQ, THREE, DECK), C = G.create(E), H = E.HAND_INDEX;
const done = [];
const FIELD = process.argv[2] === "--field";              // only the tables for the Python comparison: no test is run
const test = (name, fn) => { if (FIELD) return; fn(); done.push(name); };
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-9 : tol);
let seed = 20261229;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const share = (out, codes) => { let s = 0; for (let h = 0; h < 169; h++) if (codes.includes(out.code[h])) s += E.COMBOS[h]; return s / 1326; };
const answer = (table, q) => { const ask = table.ask(q); while (!ask.step(1000)) { /* until it is solved */ } return ask.answer(); };
const hands = (out, codes) => { const R = new Float64Array(169); for (let h = 0; h < 169; h++) if (codes.includes(out.code[h])) R[h] = 1; return G.formatRange(R); };
const tourAt = (stage, n) => G.stageTour(stage, n, 1000);

/* tables with a field of equal stacks around them, for the comparison with the Python prize model */
function fieldJobs() {
  const jobs = [];
  for (let t = 0; t < 30; t++) {
    const n = 2 + Math.floor(rnd() * 8), fieldN = [0, 3, 12, 40, 150, 600, 1500][Math.floor(rnd() * 7)];
    const entries = Math.max(n + fieldN, Math.round((n + fieldN) * (1 + 4 * rnd())));
    const paid = Math.max(1, Math.round(entries * (0.1 + 0.1 * rnd())));
    const stacks = Array.from({length: n}, () => +(0.5 + 30 * rnd() * rnd()).toFixed(2));
    const fieldStack = +(4 + 20 * rnd()).toFixed(2), prizes = Array.from(Prize.ladder(entries, paid));
    const left = n + fieldN, table = stacks.reduce((a, b) => a + b, 0);
    const m = Prize.model({stacks, left, ladder: prizes, avg: (table + fieldN * fieldStack) / left, spread: 0}), out = new Float64Array(n);
    m.worth(stacks, out);
    jobs.push({stacks, fieldN, fieldStack, prizes, values: Array.from(out)});
  }
  return jobs;
}
/* (written and left to drain: process.exit() right after it cuts the text at 64 KB when it goes into a pipe) */
if (FIELD) process.stdout.write(JSON.stringify(fieldJobs()) + "\n");

test("the game: 29 levels read off real files, an ante of about an eighth of a big blind from every player", () => {
  assert.strictEqual(G.LEVELS.length, 29);
  assert.deepStrictEqual(G.LEVELS[0], [50, 100, 12]);
  assert.deepStrictEqual(G.LEVELS[11], [300, 600, 75]);
  assert.deepStrictEqual(G.LEVELS[28], [8000, 16000, 2000]);
  for (let k = 0; k < 29; k++) {
    const [sb, bb, ante] = G.LEVELS[k];
    assert.strictEqual(bb, 2 * sb);
    assert.ok(ante / bb >= 0.115 && ante / bb <= 0.14, `level ${k + 1}: an ante of ${ante / bb}`);
    if (k) assert.ok(bb > G.LEVELS[k - 1][1] && bb <= 1.34 * G.LEVELS[k - 1][1]);
  }
  assert.deepStrictEqual([G.GAME.chips, G.GAME.minutes, G.GAME.seats, G.GAME.late], [6000, 3, 6, 12]);
  assert.ok(near(G.ANTE, 0.125) && near(G.anteAt(11), 75 / 600));
  /* a fresh stack when late registration closes is ten big blinds */
  assert.strictEqual(G.GAME.chips / G.LEVELS[G.GAME.late - 1][1], 10);
});

test("the seats by their names, two to nine players, and the stage by the players left", () => {
  assert.deepStrictEqual(G.seatNames(2), ["SB", "BB"]);
  assert.deepStrictEqual(G.seatNames(3), ["BTN", "SB", "BB"]);
  assert.deepStrictEqual(G.seatNames(6), ["UTG", "HJ", "CO", "BTN", "SB", "BB"]);
  assert.deepStrictEqual(G.seatNames(7), ["UTG", "LJ", "HJ", "CO", "BTN", "SB", "BB"]);
  assert.deepStrictEqual(G.seatNames(8), ["UTG", "UTG+1", "LJ", "HJ", "CO", "BTN", "SB", "BB"]);
  assert.deepStrictEqual(G.seatNames(9), ["UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN", "SB", "BB"]);
  const st = (left) => G.stageOf(left, 150, 6);
  assert.deepStrictEqual([st(450), st(301), st(300), st(173), st(172), st(151), st(150), st(7), st(6), st(2)], ["early", "early", "near", "near", "bubble", "bubble", "money", "money", "final", "final"]);
  assert.strictEqual(G.stageOf(8, 150, 8), "final");                    // a last table of eight
  for (const key of G.STAGE_KEYS) { const t = tourAt(key, 6); assert.strictEqual(G.stageOf(t.left, t.paid, 6), key); }
  assert.deepStrictEqual(tourAt("final", 6).left, 6);
});

test("prizes: what a stack is worth at a last table, against every order of finish", () => {
  const brute = (stacks, prizes) => {
    const n = stacks.length, out = new Array(n).fill(0);
    const rec = (place, prob, rest, used) => {
      if (place >= prizes.length) return;
      for (let i = 0; i < n; i++) {
        if (used & (1 << i) || !(stacks[i] > 0)) continue;
        const p = prob * stacks[i] / rest;
        out[i] += p * prizes[place];
        rec(place + 1, p, rest - stacks[i], used | (1 << i));
      }
    };
    rec(0, 1, stacks.reduce((a, b) => a + b, 0), 0);
    return out;
  };
  let worst = 0;
  for (let t = 0; t < 30; t++) {
    const n = 2 + Math.floor(rnd() * 6), paid = 1 + Math.floor(rnd() * n);
    const stacks = Array.from({length: n}, () => 0.3 + 40 * rnd() * rnd());
    const prizes = Array.from({length: paid}, (_, k) => 10 * Math.pow(0.65, k) + rnd()).sort((a, b) => b - a);
    const m = Prize.model({stacks, left: n, ladder: prizes}), out = new Float64Array(n), ref = brute(stacks, prizes);
    m.worth(stacks, out);
    for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(out[i] - ref[i]) / ref[i]);
  }
  assert.ok(worst < 1e-5, `largest gap ${worst}`);
  /* of two players out in one hand, the one who had more chips finishes higher (GGPoker's rule) */
  const prizes = [50, 30, 20, 12, 8], stacks = [10, 6, 5, 3, 8, 12];
  const m = Prize.model({stacks, left: 6, ladder: prizes}), out = new Float64Array(6);
  m.worth([16, 0, 0, 0, 10, 18], out);
  assert.ok(near(out[1], 12) && near(out[2], 8) && near(out[3], 0), Array.from(out).join(" "));
});

test("prizes: the stand-in ladder, and the field around the table", () => {
  for (const [entries, paid] of [[977, 147], [1311, 197], [200, 30], [60, 9], [18, 3]]) {
    const L = Prize.ladder(entries, paid);
    assert.strictEqual(L.length, paid);
    assert.ok(near(L.reduce((a, b) => a + b, 0), 1, 1e-9));
    for (let k = 1; k < paid; k++) assert.ok(L[k] <= L[k - 1] + 1e-12);
    assert.ok(L[0] > 0.1 && L[0] < 0.5 && L[paid - 1] * entries > 1.2, `${entries}: first ${L[0]}, last ${L[paid - 1] * entries} entries' worth`);
  }
  assert.deepStrictEqual([Prize.paidOf(1000), Prize.paidOf(977), Prize.paidOf(5)], [150, 147, 1]);
  const F = Prize.field(971, 15, 0.7);
  assert.ok(F.length > 1 && F.length <= 8);
  assert.strictEqual(F.reduce((a, x) => a + x.count, 0), 971);
  assert.ok(near(F.reduce((a, x) => a + x.count * x.stack, 0), 971 * 15, 1e-6));
  /* a chip is worth less than a chip: twice the stack is worth less than twice the prize money, near the money most */
  const worth = (left, stack) => { const s = [stack, 10, 10, 10, 10, 10], m2 = Prize.model({stacks: s, left, ladder: Prize.ladder(1000, 150), avg: 13}), o = new Float64Array(6); m2.worth(s, o); return o[0]; };
  for (const left of [450, 160, 100]) assert.ok(worth(left, 20) < 2 * worth(left, 10));
  assert.ok(worth(160, 20) / worth(160, 10) < worth(450, 20) / worth(450, 10));
});

test("the solver with an ante in the pot: against the exact solutions of the short-stack tables", () => {
  /* poker_coach/data/short.json: equal stacks, a big blind ante of one big blind, chips, dealt cards */
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "poker_coach", "data", "short.json"), "utf8")), n = 6, game = data.games[String(n)];
  for (const stack of [6, 10]) {
    const stacks = Array(n).fill(stack);
    stacks[n - 1] = stack - 1;                                   // the big blind has paid the table's ante
    const run = E.begin({stacks, prizes: [1], dead: 1, deck: true});
    for (let p = 0; p < 90; p++) { run.step(1); if (run.passes > 25 && run.moved < 4e-4) break; }
    const sol = run.finish(), T = sol.T, exact = game.nodes[String(stack)];
    let lost = 0, dec = 0;
    const width = {};
    for (const id of T.nodes) {
      const k = (id / T.full) | 0, A = id % T.full, ex = exact[k + ":" + A];
      if (!ex) continue;
      let l = 0, mine = 0, theirs = 0;
      for (let h = 0; h < 169; h++) {
        const a = sol.D[id][h] * T.scale, b = ex[h] / 100, c = E.COMBOS[h];
        if (a > 0) mine += c;
        if (b > 0) theirs += c;
        if ((a > 0) !== (b > 0)) l += c * Math.abs(b);              // the page's choice priced by the exact number
      }
      lost += l / 1326; dec++;
      width[k + ":" + A] = [mine / 1326, theirs / 1326];
    }
    assert.ok(dec >= 40 && lost / dec < 0.003, `${stack}bb: ${dec} decisions, ${(lost / dec).toFixed(4)}bb given up a decision`);
    /* first in from the button, and the big blind's call of a button all-in: within four hands in a hundred */
    for (const key of ["3:0", `5:${1 << 3}`]) assert.ok(Math.abs(width[key][0] - width[key][1]) < 0.04, `${stack}bb ${key}: ${width[key]}`);
  }
});

test("the cards that were folded: a low hand is worth less against an all-in than its plain odds say", () => {
  const plain = Spin6.create(EQ, THREE), stacks = [6, 6, 6, 6, 6, 5];
  const solve = (engine, deck) => { const run = engine.begin({stacks, prizes: [1], dead: 1, deck}); for (let p = 0; p < 90; p++) { run.step(1); if (run.passes > 25 && run.moved < 4e-4) break; } return run.finish(); };
  const withDeck = solve(E, true), without = solve(plain, false), off = solve(E, false);
  const id = 5 * withDeck.T.full + (1 << 3);                     // the big blind against the button's all-in
  const wide = (sol) => { let s = 0; for (let h = 0; h < 169; h++) if (sol.D[id][h] > 0) s += E.COMBOS[h]; return s / 1326; };
  assert.ok(E.hasDeck && !plain.hasDeck);
  assert.ok(wide(withDeck) < wide(without) - 0.05, `${wide(withDeck)} and ${wide(without)}`);
  /* T8o against that all-in: a call by its plain odds, a fold once the folded cards are counted */
  assert.ok(without.D[id][H.T8o] > withDeck.D[id][H.T8o]);
  /* an engine that has the tables and is not asked for them answers as one without */
  for (let h = 0; h < 169; h++) assert.ok(near(off.D[id][h], without.D[id][h], 1e-12));
});

test("a table of the coach: every player's ante with his blind, chips where there is no tournament", () => {
  const t = C.table({stacks: [10, 10, 10, 10, 10, 10]});
  assert.ok(!t.model && near(t.ante, 0.125) && t.n === 6);
  const T = t.main().T;
  assert.deepStrictEqual(Array.from(T.post).map((x) => +x.toFixed(3)), [0.125, 0.125, 0.125, 0.125, 0.625, 1.125]);
  const chips = answer(t, {hero: 3, line: "open"});
  /* with antes an all-in that gets through wins 2.25 big blinds: the button moves in with more than a third of his hands */
  assert.ok(share(chips, ["ALLIN"]) > 0.34 && share(chips, ["ALLIN"]) < 0.44, String(share(chips, ["ALLIN"])));
  assert.ok(chips.code.every((c) => c === "ALLIN" || c === "FOLD"));
  /* without the ante there is less to win, and fewer hands move in */
  const bare = answer(C.table({stacks: [10, 10, 10, 10, 10, 10], ante: 0}), {hero: 3, line: "open"});
  assert.ok(share(bare, ["ALLIN"]) < share(chips, ["ALLIN"]) - 0.03);
  /* early in a tournament the answer is nearly the one for chips */
  const early = answer(C.table({stacks: [10, 10, 10, 10, 10, 10], profiles: Array(6).fill(null), tour: tourAt("early", 6)}), {hero: 3, line: "open"});
  assert.ok(Math.abs(share(early, ["ALLIN"]) - share(chips, ["ALLIN"])) < 0.05);
  assert.strictEqual(early.stage, "early");
});

test("the stage of the tournament: calls get tighter toward the money and looser once it is reached", () => {
  const call = (stage) => share(answer(C.table({stacks: Array(6).fill(10), profiles: Array(6).fill(null), tour: tourAt(stage, 6)}), {hero: 5, line: "allin", from: [3]}), ["CALL"]);
  const w = {};
  for (const stage of G.STAGE_KEYS) w[stage] = call(stage);
  assert.ok(w.early > w.near + 0.03 && w.near > w.bubble + 0.03, JSON.stringify(w));
  assert.ok(w.money > w.bubble + 0.05 && w.final < w.money - 0.05, JSON.stringify(w));
  /* a call on the bubble needs far more than the chips say */
  const ask = C.table({stacks: Array(6).fill(10), profiles: Array(6).fill(null), tour: tourAt("bubble", 6)}).ask({hero: 5, line: "allin", from: [3]});
  while (!ask.step(1000)) { /* until it is solved */ }
  const f = ask.facts(H.AJo);
  assert.ok(f.need > f.chips + 0.08, `${f.need} for ${f.chips}`);
});

test("players of whom nothing is known: on the bubble the first all-in is far tighter than against players who fold", () => {
  const first = (kind, stage) => {
    const P = G.PROFILES[kind], profiles = Array(6).fill(kind === "std" ? null : {bet: P.bet, call: P.call, chips: P.chips});
    profiles[3] = null;
    return share(answer(C.table({stacks: Array(6).fill(10), profiles, tour: tourAt(stage, 6)}), {hero: 3, line: "open"}), ["ALLIN"]);
  };
  const solid = first("std", "bubble"), unknown = first("unknown", "bubble"), chips = first("chips", "bubble");
  assert.ok(solid > unknown + 0.15 && unknown > chips - 0.02, `${solid} ${unknown} ${chips}`);
  /* early in the tournament the kinds differ little */
  assert.ok(Math.abs(first("std", "early") - first("unknown", "early")) < 0.06);
  assert.ok(near(G.PROFILES.unknown.chips, 0.3));
});

test("the last two players: it is chips again, whatever kind the other is", () => {
  const tour = {left: 2, paid: 150, entries: 1000, avg: 10};
  const solid = answer(C.table({stacks: [10, 10], profiles: [null, null], tour}), {hero: 0, line: "open"});
  const P = G.PROFILES.unknown, unknown = answer(C.table({stacks: [10, 10], profiles: [null, {bet: P.bet, call: P.call, chips: P.chips}], tour}), {hero: 0, line: "open"});
  const chips = answer(C.table({stacks: [10, 10]}), {hero: 0, line: "open"});
  for (let h = 0; h < 169; h++) { assert.strictEqual(solid.code[h], unknown.code[h]); assert.strictEqual(solid.code[h], chips.code[h]); }
  assert.ok(share(solid, ["ALLIN"]) > 0.5);
});

test("first in: all-in or fold when short, the row's small raise from 13 big blinds", () => {
  const at = (stack, hero) => answer(C.table({stacks: Array(6).fill(stack), profiles: Array(6).fill(null), tour: tourAt("early", 6)}), {hero, line: "open"});
  const ten = at(10, 3), twelve = at(12, 3), fifteen = at(15, 3), thirty = at(30, 3);
  assert.ok(ten.code.every((c) => c === "ALLIN" || c === "FOLD"));
  assert.strictEqual(hands(twelve, ["RAISE_CALL"]), "QQ+, AKs, AKo");
  assert.ok(share(fifteen, ["RAISE", "RAISE_CALL"]) > 0.05 && share(fifteen, ["ALLIN"]) > 0.15);
  assert.strictEqual(fifteen.raiseTo, 2);
  /* deep, the button raises its row and moves in with nothing */
  assert.ok(share(thirty, ["ALLIN"]) === 0 && near(share(thirty, ["RAISE", "RAISE_CALL"]), thirty.rowWidth, 1e-9) && thirty.rowWidth > 0.35);
  assert.strictEqual(thirty.raiseTo, 2.2);
  /* the earlier the seat, the fewer hands */
  const w = [0, 1, 2, 3, 4].map((hero) => share(at(10, hero), ["ALLIN"]));
  for (let k = 1; k < 5; k++) assert.ok(w[k] > w[k - 1], w.join(" "));
});

test("deeper than 25 big blinds a raise in front and players who only called are answered by rule", () => {
  const table = (stack) => C.table({stacks: Array(6).fill(stack), profiles: Array(6).fill(null), tour: tourAt("early", 6)});
  const early = answer(table(40), {hero: 3, line: "raise", from: [0], size: 2.2}), late = answer(table(40), {hero: 3, line: "raise", from: [2], size: 2.2});
  assert.ok(early.byRule && late.byRule && early.raiseTo === 6.5);
  assert.strictEqual(hands(early, ["RAISE_CALL"]), "QQ+, AKs, AKo");
  assert.strictEqual(hands(late, ["RAISE_CALL"]), "JJ+, AQs+, AKo");
  assert.strictEqual(early.code[H["77"]], "CALL");
  assert.strictEqual(early.code[H.KJo], "FOLD");
  assert.ok(!early.close.some(Boolean));
  /* all-ins over a raise are few here, and none with more than 45 big blinds */
  assert.ok(share(early, ["ALLIN"]) < 0.03);
  assert.strictEqual(share(answer(table(60), {hero: 3, line: "raise", from: [0], size: 2.2}), ["ALLIN"]), 0);
  /* the small blind re-raises bigger or folds; the big blind's call by its price stands */
  const sb = answer(table(40), {hero: 4, line: "raise", from: [3], size: 2.2}), bb = answer(table(40), {hero: 5, line: "raise", from: [3], size: 2.2});
  assert.ok(sb.raiseTo === 9 && share(sb, ["CALL"]) === 0 && share(bb, ["CALL"]) > 0.5);
  /* with 25 or less it is the all-in or fold game, not the rule */
  const short = answer(table(20), {hero: 3, line: "raise", from: [0], size: 2.2});
  assert.ok(!short.byRule && share(short, ["ALLIN"]) > 0.08 && share(short, ["RAISE", "RAISE_CALL"]) === 0);
  /* players who only called: a raise with the row of an earlier seat, the big blind checks the rest */
  const over = answer(table(40), {hero: 3, line: "limp", limpers: [1]}), big = answer(table(40), {hero: 5, line: "limp", limpers: [4]});
  assert.ok(over.byRule && over.raiseTo === 4 && share(over, ["RAISE", "RAISE_CALL"]) > 0.2 && share(over, ["ALLIN"]) === 0);
  assert.ok(big.raiseTo === 5 && near(share(big, ["RAISE", "RAISE_CALL"]) + share(big, ["CHECK"]), 1, 1e-9));
  assert.ok(G.DEEP === 25 && G.MID === 45);
});

test("the blinds clock: the levels by the list, the hands of a level by the pace of real tables", () => {
  assert.ok(near(G.handsAMinute(6), 1.4) && near(G.handsAMinute(5), 1.6) && near(G.handsALevel(6), 4.2));
  /* the button of six with 10 big blinds at 300/600.  The button passes to the left: after it the same player is
     in the cutoff, the hijack and the first seat, then in the big blind (four hands on) and the small blind */
  const level = 11, per = 4.2, bb = (x) => { const k = Math.floor(x); return G.LEVELS[k][1] + (G.LEVELS[k + 1][1] - G.LEVELS[k][1]) * (x - k); };
  const rel = (j) => bb(level + j / per) / bb(level);
  let chips = 10;
  const pay = [0, 0, 0, 0, 1, 0.5];                              // four hands with the ante alone, the big blind, the small blind
  let atBlind = null;
  for (let j = 0; j < 6; j++) { if (j === 4) atBlind = chips / rel(j); chips -= (pay[j] + 0.125) * rel(j); }
  const c = G.clock(10, 6, 3, level, 0.125);
  assert.strictEqual(c.hands, 4);
  assert.ok(near(c.atBlind, atBlind, 1e-9) && near(c.round, chips / rel(6), 1e-9), `${c.atBlind} ${atBlind} ${c.round} ${chips / rel(6)}`);
  /* a round of folding takes about two fifths of ten big blinds */
  assert.ok(c.round > 5.2 && c.round < 6.8, String(c.round));
  assert.ok(G.clock(2, 6, 0, 20, 0.125).gone);
  assert.ok(G.commits(4, 10) && !G.commits(3.9, 10));
});

test("ranges in words, read back", () => {
  for (const text of ["22+, A2s+, K9s+, QTs+, A8o+, KJo+", "QQ+, AKs, AKo", "77-22, A9s-A2s, AJo-A8o, KQo", G.ROWS.short[2], G.ROWS.deep[5]]) {
    const R = G.parseRange(text);
    assert.deepStrictEqual(Array.from(G.parseRange(G.formatRange(R))), Array.from(R));
  }
  assert.strictEqual(G.formatRange(G.parseRange("AA, KK, QQ, AKs")), "QQ+, AKs");
});

if (!FIELD) console.log(`${done.length} tests passed`);
