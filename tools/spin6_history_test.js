// What the reader of GGPoker's own files must keep doing: node tools/spin6_history_test.js  (tests/test_six.py runs it)
//
// tests/six/ holds two games as GGPoker writes them: a hand history and a game summary each.  They are real
// files with everything that names a game or a player replaced (tournament, hand and table numbers, the
// players' names, the date, the time, the game's number, the money) and every suit turned into the next one, so
// each line has the form GGPoker gave it and none says whose game it was.  The hands written out in this file
// are made by hand in the same line forms, for what those two games did not have.
"use strict";
const assert = require("assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { spawnSync } = require("child_process");
const TOOL = path.join(__dirname, "spin6_history.js");
const H = require(TOOL), Games = require(path.join(__dirname, "spin6_games.js"));
const six = path.join(__dirname, "..", "guide", "six");
const R = require(path.join(six, "record.js")), K = require(path.join(six, "coach.js"));
const DIR = path.join(__dirname, "..", "tests", "six");
const done = [];
const test = (name, fn) => { fn(); done.push(name); };
const text = (name) => fs.readFileSync(path.join(DIR, name), "utf8");
const FILES = ["history_1.txt", "history_2.txt", "summary_1.txt", "summary_2.txt"];
const files = (names, change) => (names || FILES).map((name) => ({name, text: change && change[name] ? change[name](text(name)) : text(name)}));
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-9 : tol);
/* one hand of a file, by its number in the game (1 the first) */
const handOf = (g, no) => g.hands[no - 1];
/* the findings of a reading, with one change made to one of the files */
const findings = (name, change, opt) => H.gather(files(null, {[name]: change}), opt).problems;
const swap = (from, to) => (t) => { assert.ok(t.includes(from), `the file has no ${JSON.stringify(from)}`); return t.replace(from, to); };

const whole = H.gather(files());
const [G1, G2] = whole.games;

test("the two games are read whole: every line is known and every chip is accounted for", () => {
  assert.deepStrictEqual(whole.problems, []);
  assert.strictEqual(whole.games.length, 2);
  assert.deepStrictEqual([G1.hands.length, G2.hands.length], [13, 14]);
  for (const g of [G1, G2]) {
    assert.strictEqual(g.hero, "Hero");
    assert.deepStrictEqual([g.chips, g.total, g.players, g.game, g.buyin], [300, 1800, 6, "x4", 1]);
    assert.ok(g.over);
    for (const h of g.hands) {
      assert.strictEqual(Object.values(h.end).reduce((a, x) => a + x, 0), 1800, `hand ${h.id}`);
      assert.strictEqual(h.bb, K.BLINDS[h.level - 1]);
    }
  }
  assert.deepStrictEqual([G1.place, G1.prize, G2.place, G2.prize], [2, 1.5, 1, 2.5]);
  assert.deepStrictEqual([G1.tournament, G2.tournament], ["900000001", "900000002"]);
  /* the newest hand is the first in a file: the hands are put in the order they were played */
  assert.ok(G1.hands.every((h, i) => !i || h.time > G1.hands[i - 1].time));
  assert.ok(text("history_1.txt").indexOf(handOf(G1, 13).id) < text("history_1.txt").indexOf(handOf(G1, 1).id));
});

test("a hand: the order of play, the blinds, the cards and the chips it ends with", () => {
  /* three players, two of them out in the hand: a main pot and a side pot */
  const last = handOf(G1, 13), [btn, sb, bb] = last.play;
  assert.deepStrictEqual([last.n, last.level, last.sb, last.bb, btn], [3, 7, 60, 120, "Hero"]);
  assert.deepStrictEqual([last.chips[btn], last.chips[sb], last.chips[bb]], [372, 1135, 293]);
  assert.deepStrictEqual([last.holding, last.cards.length, last.board.length], ["A4s", 2, 5]);
  assert.deepStrictEqual(last.taken.map((t) => t.amount), [879, 158]);
  assert.deepStrictEqual([last.end[btn], last.end[sb], last.end[bb]], [0, 1800, 0]);
  assert.deepStrictEqual([H.chart(...last.shown[sb]), H.chart(...last.shown[bb])], ["TT", "A6s"]);
  /* six players: the order of play starts after the big blind and ends with the blinds */
  const first = handOf(G1, 1);
  assert.deepStrictEqual([first.n, first.button, first.play.indexOf("Hero"), first.holding], [6, 1, 5, "95o"]);
  assert.strictEqual(first.pre.length, 7, "the calls and raises before the flop, not the bets after it");
  assert.deepStrictEqual(first.streets.map((s) => s.street), ["flop"]);
  /* heads-up the button is the small blind and acts first */
  const duel = handOf(G2, 14);
  assert.deepStrictEqual([duel.n, duel.play[1], duel.play.indexOf(duel.seats.find((s) => s.seat === duel.button).name)], [2, "Hero", 0]);
  /* a blind of a player's last chips, and the pot he can win shown apart from the rest */
  const short = handOf(G2, 13), poor = short.play[1];
  assert.deepStrictEqual([short.posts[0].amount, short.chips[poor], short.put[poor]], [55, 55, 55]);
  assert.deepStrictEqual([short.taken.map((t) => t.amount), short.end.Hero], [[165, 130], 1025]);
  /* chips that nobody matched go back and are not in the pot */
  const stolen = handOf(G1, 2);
  assert.deepStrictEqual([stolen.total.pot, stolen.put.Hero, stolen.end.Hero - stolen.chips.Hero], [60, 20, 40]);
});

test("cards as the chart writes a hand", () => {
  assert.deepStrictEqual([H.chart("Ah", "4h"), H.chart("4h", "Ah"), H.chart("7c", "Kd"), H.chart("Td", "Th"), H.chart("2s", "3s")], ["A4s", "A4s", "K7o", "TT", "32s"]);
});

/* every decision of the two games as the page is told it: the seat, the stack, the cards, what happened, the play */
const told = (g) => g.hands.map((h) => {
  const s = H.spot(h);
  return `${s.pos} of ${s.n} ${s.stacks[s.seat]} ${s.hand}: ` + s.decisions.map((d) => `${H.before(s, d)} > ${d.did}`).join("; ");
});
test("what happened before each of your plays, as the page would be told it", () => {
  assert.deepStrictEqual(told(G1), [
    "BB of 6 15 95o: CO raised to 2bb, UTG called > FOLD",
    "SB of 6 14 KQo: CO only called > ALLIN",
    "BTN of 6 10.67 A5o: HJ only called > ALLIN",
    "CO of 6 11.4 52o: first in > FOLD",
    "HJ of 6 8.55 K5o: UTG all-in > FOLD",
    "UTG of 6 8.55 K5o: first in > FOLD",
    "BB of 6 5.7 K3o: HJ all-in > CALL",
    "SB of 5 10.45 K4s: first in > ALLIN",
    "BTN of 5 6.53 75s: first in > FOLD",
    "CO of 5 6.53 K7o: HJ all-in > FOLD",
    "BB of 4 5.22 93s: BTN all-in > FOLD",
    "SB of 4 4.22 K8o: CO all-in > FOLD",
    "BTN of 3 3.1 A4s: first in > ALLIN",
  ]);
  assert.deepStrictEqual(told(G2), [
    "BTN of 6 15 J9o: CO raised to 3.5bb > FOLD",
    "CO of 5 15 T9o: HJ only called > FOLD",
    "HJ of 5 10 K3o: first in > FOLD",
    "BB of 5 10 94o: CO all-in > FOLD",
    "SB of 5 6.75 82o: first in > FOLD",
    "BTN of 5 6.25 T3s: HJ all-in > FOLD",
    "CO of 5 4.17 Q2o: HJ raised to 3.5bb > FOLD",
    "HJ of 5 3.13 96o: first in > FOLD",
    "SB of 4 3.13 K5o: first in > ALLIN",
    "BTN of 4 3.3 QJo: first in > ALLIN",
    "BB of 3 6.4 TT: BTN all-in > CALL",
    "SB of 3 3.54 AQs: first in > ALLIN",
    "BTN of 3 7.08 AKo: first in > ALLIN",
    "BB of 2 6.83 Q8s: SB all-in > CALL",
  ]);
  /* the stacks are every player's own at the start of the hand, in big blinds, in the order of play */
  const s = H.spot(handOf(G1, 7));
  assert.deepStrictEqual(s.stacks, [1.75, 4.25, 6.08, 7.05, 5.17, 5.7]);
  assert.deepStrictEqual(s.decisions[0].who, [1]);
  /* a player who only called and has still to answer the raise is counted as its caller, and that is said */
  const d = H.spot(handOf(G1, 1)).decisions[0];
  assert.deepStrictEqual([d.line, d.who, d.size], ["raise", [2, 0], 2]);
  assert.ok(/UTG only called before the raise/.test(d.notes[0]));
  /* an all-in over an all-in is its call: the page has two plays against an all-in */
  const over = handOf(G1, 10), sb = over.play[3], act = over.pre.find((a) => a.name === sb);
  assert.deepStrictEqual([act.act, act.allin, H.spot(over, sb).decisions[0].line, H.spot(over, sb).decisions[0].did], ["raise", true, "allin", "CALL"]);
  /* any player's decision can be told the same way: the big blind who called the last all-in of the first game */
  const last = handOf(G1, 13), other = H.spot(last, last.play[2]);
  assert.deepStrictEqual([other.pos, other.hand, other.decisions[0].line, other.decisions[0].who, other.decisions[0].did], ["BB", "A6s", "allin", [0, 1], "CALL"]);
  assert.strictEqual(H.spot(last, last.play[1]).decisions[0].notes.length, 0);
});

/* hands made by hand in the line forms of the real files, for what the two games did not have */
const SEATS = ["a1a1a1a1", "b2b2b2b2", "c3c3c3c3", "Hero", "d5d5d5d5", "e6e6e6e6"];
/* o.seats: [[seat, name, chips written as the files write them]] where the table is not six players with 300 */
function made(o) {
  const seats = o.seats || SEATS.map((name, i) => [i + 1, name, "300"]);
  const lines = [`Poker Hand #SG7000000${o.no}: Tournament #900000009, Spin&Gold #3 Hold'em No Limit - ${o.level || "Level1(10/20)"} - 2026/11/16 23:00:0${o.no % 10}`,
                 `Table '509' 6-max Seat #${o.button} is the button`];
  for (const [seat, name, chips] of seats) lines.push(`Seat ${seat}: ${name} (${chips} in chips)`);
  lines.push(...o.posts, "*** HOLE CARDS ***");
  for (const [, name] of seats) lines.push(`Dealt to ${name} ${name === "Hero" ? o.cards || "[Ah Kd]" : ""}`);
  lines.push(...o.play, "*** SUMMARY ***", `Total pot ${o.pot} | Rake 0 | Jackpot 0 | Bingo 0 | Fortune 0 | Tax 0`, ...o.rows);
  return lines.join("\n") + "\n";
}
const RAISED_AND_CALLED = made({no: 101, button: 1, posts: ["b2b2b2b2: posts small blind 10", "c3c3c3c3: posts big blind 20"], pot: 630,
  play: ["Hero: raises 20 to 40", "d5d5d5d5: folds", "e6e6e6e6: folds", "a1a1a1a1: raises 260 to 300 and is all-in", "b2b2b2b2: folds", "c3c3c3c3: folds",
         "Hero: calls 260 and is all-in", "Hero: shows [Ah Kd]", "a1a1a1a1: shows [Qs Qc]", "*** FLOP *** [2d 7c 9h]", "*** TURN *** [2d 7c 9h] [Ks]",
         "*** RIVER *** [2d 7c 9h Ks] [3d]", "*** SHOWDOWN ***", "Hero collected 630 from pot"],
  rows: ["Board [2d 7c 9h Ks 3d]", "Seat 1: a1a1a1a1 (button) showed [Qs Qc] and lost with a pair of Queens", "Seat 2: b2b2b2b2 (small blind) folded before Flop",
         "Seat 3: c3c3c3c3 (big blind) folded before Flop", "Seat 4: Hero showed [Ah Kd] and won (630) with a pair of Kings",
         "Seat 5: d5d5d5d5 folded before Flop (didn't bet)", "Seat 6: e6e6e6e6 folded before Flop (didn't bet)"]});
const CALLED_AND_RAISED = made({no: 102, button: 1, posts: ["b2b2b2b2: posts small blind 10", "c3c3c3c3: posts big blind 20"], pot: 70,
  play: ["Hero: calls 20", "d5d5d5d5: raises 60 to 80", "e6e6e6e6: folds", "a1a1a1a1: folds", "b2b2b2b2: folds", "c3c3c3c3: folds", "Hero: folds",
         "Uncalled bet (60) returned to d5d5d5d5", "*** SHOWDOWN ***", "d5d5d5d5 collected 70 from pot"],
  rows: ["Seat 1: a1a1a1a1 (button) folded before Flop (didn't bet)", "Seat 2: b2b2b2b2 (small blind) folded before Flop", "Seat 3: c3c3c3c3 (big blind) folded before Flop",
         "Seat 4: Hero folded before Flop", "Seat 5: d5d5d5d5 collected (70)", "Seat 6: e6e6e6e6 folded before Flop (didn't bet)"]});
const RAISE_AND_RERAISE = made({no: 103, button: 3, posts: ["Hero: posts small blind 10", "d5d5d5d5: posts big blind 20"], pot: 110,
  play: ["e6e6e6e6: raises 20 to 40", "a1a1a1a1: raises 60 to 100", "b2b2b2b2: folds", "c3c3c3c3: folds", "Hero: folds", "d5d5d5d5: folds", "e6e6e6e6: folds",
         "Uncalled bet (60) returned to a1a1a1a1", "*** SHOWDOWN ***", "a1a1a1a1 collected 110 from pot"],
  rows: ["Seat 1: a1a1a1a1 collected (110)", "Seat 2: b2b2b2b2 folded before Flop (didn't bet)", "Seat 3: c3c3c3c3 (button) folded before Flop (didn't bet)",
         "Seat 4: Hero (small blind) folded before Flop", "Seat 5: d5d5d5d5 (big blind) folded before Flop", "Seat 6: e6e6e6e6 folded before Flop"]});
const WALK = made({no: 104, button: 1, posts: ["b2b2b2b2: posts small blind 10", "c3c3c3c3: posts big blind 20"], pot: 20,
  play: ["Hero: folds", "d5d5d5d5: folds", "e6e6e6e6: folds", "a1a1a1a1: folds", "b2b2b2b2: folds", "Uncalled bet (10) returned to c3c3c3c3", "*** SHOWDOWN ***",
         "c3c3c3c3 collected 20 from pot"],
  rows: ["Seat 1: a1a1a1a1 (button) folded before Flop (didn't bet)", "Seat 2: b2b2b2b2 (small blind) folded before Flop", "Seat 3: c3c3c3c3 (big blind) collected (20)",
         "Seat 4: Hero folded before Flop (didn't bet)", "Seat 5: d5d5d5d5 folded before Flop (didn't bet)", "Seat 6: e6e6e6e6 folded before Flop (didn't bet)"]});
/* hands of the later files (eleven games, December 2026) with what the first two games did not have, each made
   again by hand in its own line forms with other players, chips and cards: a big blind posted with fewer chips
   than the blind and an all-in over it; a raise that is no all-in by name and is all your chips or more; your own
   raise of half your chips; a re-raise of most of the re-raiser's chips over your small raise */
const SHORT_BLIND = made({no: 105, button: 2, level: "Level4(30/60)", cards: "[7d 4s]", pot: 86,
  seats: [[1, "a1a1a1a1", "244"], [2, "b2b2b2b2", "281"], [3, "c3c3c3c3", "190"], [4, "Hero", "26"], [5, "d5d5d5d5", "541"], [6, "e6e6e6e6", "518"]],
  posts: ["c3c3c3c3: posts small blind 30", "Hero: posts big blind 26"],
  play: ["d5d5d5d5: raises 481 to 541 and is all-in", "e6e6e6e6: folds", "a1a1a1a1: folds", "b2b2b2b2: folds", "c3c3c3c3: folds", "Uncalled bet (511) returned to d5d5d5d5",
         "d5d5d5d5: shows [Qh Ac]", "Hero: shows [7d 4s]", "*** FLOP *** [3c Tc Td]", "*** TURN *** [3c Tc Td] [9h]", "*** RIVER *** [3c Tc Td 9h] [Qd]", "*** SHOWDOWN ***",
         "d5d5d5d5 collected 78 from pot", "d5d5d5d5 collected 8 from pot"],
  rows: ["Board [3c Tc Td 9h Qd]", "Seat 1: a1a1a1a1 folded before Flop (didn't bet)", "Seat 2: b2b2b2b2 (button) folded before Flop (didn't bet)", "Seat 3: c3c3c3c3 (small blind) folded before Flop",
         "Seat 4: Hero (big blind) showed [7d 4s] and lost with a pair of Tens", "Seat 5: d5d5d5d5 showed [Qh Ac] and won (86) with two pair, Queens and Tens",
         "Seat 6: e6e6e6e6 folded before Flop (didn't bet)"]});
const COVERED = made({no: 106, button: 2, level: "Level3(20/40)", cards: "[Kd 5c]", pot: "1,180",
  seats: [[1, "Hero", "590"], [2, "b2b2b2b2", "2,410"]],
  posts: ["b2b2b2b2: posts small blind 20", "Hero: posts big blind 40"],
  play: ["b2b2b2b2: raises 660 to 700", "Hero: calls 550 and is all-in", "Uncalled bet (110) returned to b2b2b2b2", "b2b2b2b2: shows [Ks 8h]", "Hero: shows [Kd 5c]",
         "*** FLOP *** [6c 3h Js]", "*** TURN *** [6c 3h Js] [4d]", "*** RIVER *** [6c 3h Js 4d] [7s]", "*** SHOWDOWN ***", "Hero collected 1,180 from pot"],
  rows: ["Board [6c 3h Js 4d 7s]", "Seat 1: Hero (big blind) showed [Kd 5c] and won (1,180) with a straight, Seven to Three", "Seat 2: b2b2b2b2 (small blind) showed [Ks 8h] and lost with King high"]});
const COMMITS = made({no: 107, button: 2, level: "Level6(50/100)", cards: "[Ad 2c]", pot: 250,
  seats: [[1, "a1a1a1a1", "160"], [2, "Hero", "1,340"], [5, "d5d5d5d5", "300"]],
  posts: ["d5d5d5d5: posts small blind 50", "a1a1a1a1: posts big blind 100"],
  play: ["Hero: raises 600 to 700", "d5d5d5d5: folds", "a1a1a1a1: folds", "Uncalled bet (600) returned to Hero", "*** SHOWDOWN ***", "Hero collected 250 from pot"],
  rows: ["Seat 1: a1a1a1a1 (big blind) folded before Flop", "Seat 2: Hero (button) collected (250)", "Seat 5: d5d5d5d5 (small blind) folded before Flop"]});
const RERAISED = made({no: 108, button: 4, level: "Level3(20/40)", cards: "[Jh 8h]", pot: 220,
  seats: [[1, "a1a1a1a1", "610"], [3, "Hero", "330"], [4, "d5d5d5d5", "420"], [5, "e6e6e6e6", "440"]],
  posts: ["e6e6e6e6: posts small blind 20", "a1a1a1a1: posts big blind 40"],
  play: ["Hero: raises 40 to 80", "d5d5d5d5: raises 260 to 340", "e6e6e6e6: folds", "a1a1a1a1: folds", "Hero: folds", "Uncalled bet (260) returned to d5d5d5d5", "*** SHOWDOWN ***",
         "d5d5d5d5 collected 220 from pot"],
  rows: ["Seat 1: a1a1a1a1 (big blind) folded before Flop", "Seat 3: Hero folded before Flop", "Seat 4: d5d5d5d5 (button) collected (220)", "Seat 5: e6e6e6e6 (small blind) folded before Flop"]});
/* hands of the files after those (27 games), made again the same way: after the river of a pot between two players
   all-in, a player who had folded shows one of his cards; and the first hand of a game, in which the first seat and
   the small blind go out to the big blind with the same chips */
const FLASHED = made({no: 109, button: 5, level: "Level2(15/30)", cards: "[Kc 7h]", pot: 555,
  seats: [[1, "a1a1a1a1", "290"], [2, "b2b2b2b2", "320"], [3, "c3c3c3c3", "265"], [4, "Hero", "410"], [5, "d5d5d5d5", "255"], [6, "e6e6e6e6", "260"]],
  posts: ["e6e6e6e6: posts small blind 15", "a1a1a1a1: posts big blind 30"],
  play: ["b2b2b2b2: folds", "c3c3c3c3: folds", "Hero: raises 380 to 410 and is all-in", "d5d5d5d5: calls 255 and is all-in", "e6e6e6e6: folds", "a1a1a1a1: folds",
         "Uncalled bet (155) returned to Hero", "Hero: shows [Kc 7h]", "d5d5d5d5: shows [Jd 9d]", "*** FLOP *** [8s Ad Ac]", "*** TURN *** [8s Ad Ac] [4d]",
         "*** RIVER *** [8s Ad Ac 4d] [7s]", "e6e6e6e6: shows [Jh] (a pair of Aces)", "*** SHOWDOWN ***", "Hero collected 555 from pot"],
  rows: ["Board [8s Ad Ac 4d 7s]", "Seat 1: a1a1a1a1 (big blind) folded before Flop", "Seat 2: b2b2b2b2 folded before Flop (didn't bet)", "Seat 3: c3c3c3c3 folded before Flop (didn't bet)",
         "Seat 4: Hero showed [Kc 7h] and won (555) with two pair, Aces and Sevens", "Seat 5: d5d5d5d5 (button) showed [Jd 9d] and lost with a pair of Aces",
         "Seat 6: e6e6e6e6 (small blind) folded before Flop"]});
/* a hand of the 53rd game, made again the same way: a player calls, folds to two all-ins, and after the river
   shows both of his cards, with what they would have made; his row of the summary still says that he folded */
const FLASHED_BOTH = made({no: 111, button: 2, level: "Level4(30/60)", cards: "[6d 2c]", pot: 470,
  seats: [[1, "a1a1a1a1", "900"], [2, "b2b2b2b2", "190"], [4, "Hero", "280"], [5, "d5d5d5d5", "430"]],
  posts: ["Hero: posts small blind 30", "d5d5d5d5: posts big blind 60"],
  play: ["a1a1a1a1: calls 60", "b2b2b2b2: raises 130 to 190 and is all-in", "Hero: folds", "d5d5d5d5: raises 240 to 430 and is all-in", "a1a1a1a1: folds",
         "Uncalled bet (240) returned to d5d5d5d5", "d5d5d5d5: shows [Qs Qh]", "b2b2b2b2: shows [3c Ad]", "*** FLOP *** [5c Jc 6c]", "*** TURN *** [5c Jc 6c] [4d]",
         "*** RIVER *** [5c Jc 6c 4d] [7s]", "a1a1a1a1: shows [9c Tc] (a flush Jack high)", "*** SHOWDOWN ***", "b2b2b2b2 collected 470 from pot"],
  rows: ["Board [5c Jc 6c 4d 7s]", "Seat 1: a1a1a1a1 folded before Flop", "Seat 2: b2b2b2b2 (button) showed [3c Ad] and won (470) with a straight, Seven to Three",
         "Seat 4: Hero (small blind) folded before Flop", "Seat 5: d5d5d5d5 (big blind) showed [Qs Qh] and lost with a pair of Queens"]});
const TIED = made({no: 110, button: 1, cards: "[Kd 4s]", pot: 900,
  posts: ["b2b2b2b2: posts small blind 10", "c3c3c3c3: posts big blind 20"],
  play: ["Hero: raises 280 to 300 and is all-in", "d5d5d5d5: folds", "e6e6e6e6: folds", "a1a1a1a1: folds", "b2b2b2b2: calls 290 and is all-in", "c3c3c3c3: calls 280 and is all-in",
         "Hero: shows [Kd 4s]", "b2b2b2b2: shows [6h 3h]", "c3c3c3c3: shows [Jc Jd]", "*** FLOP *** [Ah 3s 8s]", "*** TURN *** [Ah 3s 8s] [6s]", "*** RIVER *** [Ah 3s 8s 6s] [8c]",
         "*** SHOWDOWN ***", "c3c3c3c3 collected 900 from pot"],
  rows: ["Board [Ah 3s 8s 6s 8c]", "Seat 1: a1a1a1a1 (button) folded before Flop (didn't bet)", "Seat 2: b2b2b2b2 (small blind) showed [6h 3h] and lost with two pair, Eights and Sixes",
         "Seat 3: c3c3c3c3 (big blind) showed [Jc Jd] and won (900) with two pair, Jacks and Eights", "Seat 4: Hero showed [Kd 4s] and lost with a pair of Eights",
         "Seat 5: d5d5d5d5 folded before Flop (didn't bet)", "Seat 6: e6e6e6e6 folded before Flop (didn't bet)"]});
const TIED_SUMMARY = ["Tournament #900000009, Spin&Gold #3, Hold'em No Limit", "Buy-in: $1", "6 Players", "Total Prize Pool: $4", "Tournament started 2026/11/16 23:00:00 ",
                      "6th : Hero, $0", "You finished in 6th place.", ""].join("\n");
/* a hand of the files after those (44 games), made again the same way: the winner of a pot nobody called to the
   end shows his cards all the same, and only the summary's row says so */
const BARED = made({no: 111, button: 1, level: "Level4(30/60)", cards: "[7c 4c]", pot: 390,
  seats: [[1, "a1a1a1a1", "880"], [3, "c3c3c3c3", "370"], [4, "Hero", "550"]],
  posts: ["c3c3c3c3: posts small blind 30", "Hero: posts big blind 60"],
  play: ["a1a1a1a1: calls 60", "c3c3c3c3: folds", "Hero: checks", "*** FLOP *** [9c Jd 8c]", "Hero: checks", "a1a1a1a1: bets 120", "Hero: calls 120",
         "*** TURN *** [9c Jd 8c] [Kh]", "Hero: checks", "a1a1a1a1: bets 200", "Hero: folds", "Uncalled bet (200) returned to a1a1a1a1", "*** SHOWDOWN ***",
         "a1a1a1a1 collected 390 from pot"],
  rows: ["Board [9c Jd 8c Kh]", "Seat 1: a1a1a1a1 (button) showed [Kd Ks] and won (390)", "Seat 3: c3c3c3c3 (small blind) folded before Flop",
         "Seat 4: Hero (big blind) folded on the Turn"]});
const one = (t) => { const r = H.readHistory(t); assert.deepStrictEqual(r.problems, []); assert.strictEqual(r.hands.length, 1); return r.hands[0]; };

test("a winner nobody called shows his cards: read from the summary's row, and no hand at the showdown", () => {
  const h = one(BARED);
  assert.deepStrictEqual(h.bared, [{name: "a1a1a1a1", cards: ["Kd", "Ks"]}]);
  assert.deepStrictEqual([Object.keys(h.shown), h.flashed, h.total.pot, h.end.a1a1a1a1, h.end.Hero, h.end.c3c3c3c3], [[], [], 390, 1090, 370, 340]);
  assert.deepStrictEqual(H.spot(h).decisions.map((d) => [d.line, d.did]), [["limp", "CHECK"]]);
  /* one card is shown the same way (the other real hand) */
  const single = one(BARED.replace("showed [Kd Ks] and won (390)", "showed [Kd] and won (390)"));
  assert.deepStrictEqual(single.bared, [{name: "a1a1a1a1", cards: ["Kd"]}]);
  assert.deepStrictEqual(one(FLASHED).bared, []);
  /* only that was seen: a winner, with no hand named, in a pot that was his alone */
  const said = (from, to) => H.readHistory(swap(from, to)(BARED)).problems.join("\n");
  assert.ok(/a line this reader has not seen: "Seat 1: a1a1a1a1 \(button\) showed \[Kd Ks\] and lost"/.test(said("showed [Kd Ks] and won (390)", "showed [Kd Ks] and lost")));
  assert.ok(/a line this reader has not seen: "Seat 1: a1a1a1a1 \(button\) showed \[Kd Ks 2c\] and won \(390\)"/.test(said("showed [Kd Ks] and won (390)", "showed [Kd Ks 2c] and won (390)")));
  assert.ok(/the summary and the play do not show the same cards for a1a1a1a1/.test(said("showed [Kd Ks] and won (390)", "showed [Kd Ks] and won (390) with a pair of Kings")));
  assert.ok(/the summary says a1a1a1a1 won 380, the play 390/.test(said("and won (390)", "and won (380)")));
  /* in a pot that was shown down the row names the hand: one that does not is reported */
  assert.ok(/the summary has Hero show cards with no hand named, in a pot that was not his alone/.test(
    H.readHistory(FLASHED.replace("Seat 4: Hero showed [Kc 7h] and won (555) with two pair, Aces and Sevens", "Seat 4: Hero showed [Kc 7h] and won (555)")).problems.join("\n")));
});

test("a player who had folded shows both of his cards after the river: read, and no hand at the showdown", () => {
  const h = one(FLASHED_BOTH);
  assert.deepStrictEqual(h.flashed, [{name: "a1a1a1a1", card: "9c", cards: ["9c", "Tc"]}]);
  assert.deepStrictEqual(Object.keys(h.shown).sort(), ["b2b2b2b2", "d5d5d5d5"]);
  assert.deepStrictEqual([h.end.a1a1a1a1, h.end.b2b2b2b2, h.end.Hero, h.end.d5d5d5d5, h.total.pot], [840, 470, 250, 240, 470]);
  /* his cards are his choice to show: no hand of the count of the other players */
  assert.strictEqual(H.spot(h, "a1a1a1a1").hand, null);
  /* only that was seen: both cards with what they make, from a player who had folded.  The same line from a
     player who is still in is a hand at the showdown, and the summary has to say so */
  const said = (from, to) => H.readHistory(swap(from, to)(FLASHED_BOTH)).problems.join("\n");
  assert.ok(/the summary and the play do not show the same cards for a1a1a1a1/.test(said("a1a1a1a1: shows [9c Tc] (a flush Jack high)", "a1a1a1a1: shows [9c Tc]")));
  assert.ok(/the summary and the play do not show the same cards for a1a1a1a1/.test(said("Seat 1: a1a1a1a1 folded before Flop", "Seat 1: a1a1a1a1 showed [9c Tc] and lost with a flush, Jack high")));
  assert.ok(/a line this reader has not seen: "a1a1a1a1: shows \[9c Tc 2d\] \(a flush Jack high\)"/.test(said("a1a1a1a1: shows [9c Tc] (a flush Jack high)", "a1a1a1a1: shows [9c Tc 2d] (a flush Jack high)")));
});

test("a player who had folded shows one of his cards: read, and no hand at the showdown", () => {
  const h = one(FLASHED);
  assert.deepStrictEqual(h.flashed, [{name: "e6e6e6e6", card: "Jh"}]);
  assert.deepStrictEqual(Object.keys(h.shown).sort(), ["Hero", "d5d5d5d5"]);
  assert.deepStrictEqual([h.end.Hero, h.end.d5d5d5d5, h.end.e6e6e6e6, h.total.pot], [710, 0, 245, 555]);
  assert.deepStrictEqual(H.spot(h, "e6e6e6e6").decisions.map((d) => [d.line, d.who, d.did]), [["allin", [2, 3], "FOLD"]]);
  /* only that was seen: one card with what it makes, from a player who had folded */
  const said = (from, to) => H.readHistory(swap(from, to)(FLASHED)).problems.join("\n");
  assert.ok(/a line this reader has not seen: "e6e6e6e6: shows \[Jh\]"/.test(said("e6e6e6e6: shows [Jh] (a pair of Aces)", "e6e6e6e6: shows [Jh]")));
  assert.ok(/a line this reader has not seen: "d5d5d5d5: shows \[Jd\] \(a pair of Aces\)"/.test(said("d5d5d5d5: shows [Jd 9d]", "d5d5d5d5: shows [Jd] (a pair of Aces)")));
  assert.ok(/a line this reader has not seen: "Hero: shows \[Jh\] \(a pair of Aces\)"/.test(said("e6e6e6e6: shows [Jh] (a pair of Aces)", "Hero: shows [Jh] (a pair of Aces)")));
});

test("a big blind with fewer chips than the blind, and raises that are all-ins in all but name", () => {
  /* the last chips go in as the blind: nothing to decide, and the all-in over it is a raise over the level's big blind */
  const short = one(SHORT_BLIND);
  assert.deepStrictEqual(H.spot(short).decisions, []);
  assert.deepStrictEqual([short.put.Hero, short.put.d5d5d5d5, short.end.d5d5d5d5, short.end.Hero], [26, 30, 597, 0]);
  const raiser = H.spot(short, "d5d5d5d5").decisions[0];
  assert.deepStrictEqual([raiser.line, raiser.did], ["open", "ALLIN"]);
  assert.ok(H.readHistory(SHORT_BLIND.replace("raises 481 to 541", "raises 515 to 541")).problems.some((p) => /raises 515 to 541 over a bet of 60/.test(p)), "the raise is counted from the level's big blind");
  /* a raise that is no all-in by name, and all your chips or more: you call with everything or fold */
  const cov = H.spot(one(COVERED)), d = cov.decisions[0];
  assert.deepStrictEqual([cov.pos, cov.n, d.line, d.who, d.did, cov.decisions.length], ["BB", 2, "allin", [0], "CALL", 1]);
  assert.ok(d.notes.length === 1 && /raised to 17\.5bb, all your chips or more: counted as all-in/.test(d.notes[0]), JSON.stringify(d.notes));
  assert.strictEqual(H.before(cov, d), R.spot({n: 2, line: "allin", who: [0]}));
  /* your own raise of two fifths of your chips or more is your all-in */
  const com = H.spot(one(COMMITS)), e = com.decisions[0];
  assert.deepStrictEqual([com.pos, e.line, e.did, e.to, e.allin], ["BTN", "open", "ALLIN", 7, false]);
  assert.ok(e.notes.length === 1 && /your raise to 7bb is two fifths of your chips or more: counted as your all-in/.test(e.notes[0]), JSON.stringify(e.notes));
  assert.ok(/first in \u2192 raise to 7bb, as good as all-in/.test(H.showHands({tournament: "1", name: "x", day: "d", clock: "00:00:00", hands: [one(COMMITS)], over: false}).join("\n")));
  /* a re-raise of most of the re-raiser's chips over your small raise: the all-in behind your raise */
  const re = H.spot(one(RERAISED));
  assert.deepStrictEqual(re.decisions.map((x) => [x.line, x.who || null, x.did]), [["open", [], "RAISE"], ["re_allin", [1], "FOLD"]]);
  assert.ok(/BTN raised to 8\.5bb, two fifths of his chips or more: counted as all-in/.test(re.decisions[1].notes.join(" ")), JSON.stringify(re.decisions[1].notes));
  /* the same of any other player: the raiser of that hand was first in and is counted as all-in */
  assert.deepStrictEqual(H.spot(one(RERAISED), "d5d5d5d5").decisions.map((x) => [x.line, x.did]), [["raise", "ALLIN"]]);
  /* a small re-raise is no all-in: the spot stays one the page does not have */
  assert.strictEqual(H.spot(one(RAISE_AND_RERAISE)).decisions[0].line, null);
});

test("a hand that goes on: your small raise and an all-in behind it; a spot the page does not have is not asked", () => {
  const s = H.spot(one(RAISED_AND_CALLED));
  assert.deepStrictEqual(s.decisions.map((d) => [d.line, d.who || null, d.size || null, d.did, d.to || null]),
                         [["open", [], null, "RAISE", 2], ["re_allin", [3], 2, "CALL", null]]);
  assert.strictEqual(H.before(s, s.decisions[1]), R.spot({n: 6, line: "re_allin", who: [3], size: 2}));
  /* you only called, and a player raised */
  const c = H.spot(one(CALLED_AND_RAISED));
  assert.deepStrictEqual(c.decisions.map((d) => [d.line, d.did]), [["open", "CALL"], [null, "FOLD"]]);
  assert.ok(/only called and a player raised/.test(c.decisions[1].why));
  /* a raise and a re-raise before you */
  const r = H.spot(one(RAISE_AND_RERAISE));
  assert.deepStrictEqual(r.decisions.map((d) => [d.line, d.did]), [[null, "FOLD"]]);
  assert.ok(/a raise and a re-raise/.test(r.decisions[0].why));
  /* everybody folds to the big blind: he has nothing to decide, and each of the others was first in */
  const w = one(WALK);
  assert.deepStrictEqual(H.spot(w, "c3c3c3c3").decisions, []);
  assert.deepStrictEqual(H.spot(w, "b2b2b2b2").decisions.map((d) => [d.line, d.did]), [["open", "FOLD"]]);
  assert.strictEqual(w.end.c3c3c3c3, 310);
});

test("what this reader has not seen in a real file is said, and so is a chip that is not accounted for", () => {
  const one = (name, change, want, opt) => {
    const found = findings(name, change, opt);
    assert.ok(found.length && found.some((p) => want.test(p)), `${want}: ${JSON.stringify(found.slice(0, 3))}`);
    return found;
  };
  /* lines of kinds that were never in a real file */
  one("history_1.txt", swap("\n*** HOLE CARDS ***", "\nHero: posts the ante 10\n*** HOLE CARDS ***"), /before the cards are dealt, a line this reader has not seen/);
  one("history_1.txt", swap("Hero: folds", "Hero: mucks hand"), /in the play of the hand, a line this reader has not seen/);
  one("history_1.txt", swap("Dealt to Hero [As 4s]", "Dealt to Hero [As 4s 9d]"), /cards dealt in a way this reader has not seen/);
  one("history_1.txt", swap(" folded before Flop (didn't bet)", " is sitting out"), /in the summary, a line this reader has not seen/);
  one("history_1.txt", swap("Table '501' 6-max Seat #3 is the button", "Table '501' 6-max (Play Money) Seat #3 is the button"), /the table and the button are not on the second line/);
  one("history_2.txt", swap("Rake 0 | Jackpot 0", "Rake 5 | Jackpot 0"), /something is taken from the pot/);
  one("history_2.txt", swap("Seat #3 is the button\nSeat 3: ", "Seat #4 is the button\nSeat 3: "), /the button is on seat 4, where nobody sits/);
  one("summary_1.txt", swap("6 Players", "6 Players\nRe-entries: 0"), /in a game summary, a line this reader has not seen/);
  /* chips */
  one("history_1.txt", swap("cbbbdd86: calls 312", "cbbbdd86: calls 311"), /a call of 311 that does not match the bet of 372/);
  one("history_1.txt", swap("Total pot 1,037 ", "Total pot 1,036 "), /the pot is said to be 1036, and 1037 was collected/);
  one("history_1.txt", swap("cbbbdd86 collected 158 from pot", "cbbbdd86 collected 157 from pot"), /1037 went into the pot and 1036 came out of it/);
  one("history_1.txt", swap("Hero: raises 252 to 372 and is all-in", "Hero: raises 252 to 370 and is all-in"), /raises 252 to 370 over a bet of 120/);
  one("history_1.txt", swap("Uncalled bet (260) returned to Hero", "Uncalled bet (250) returned to Hero"), /250 returned to Hero: not the part of the highest bet that nobody matched/);
  one("history_1.txt", swap("Seat 3: Hero (372 in chips)", "Seat 3: Hero (472 in chips)"), /all-in, and not every chip is in/);
  one("history_1.txt", swap("Level7(60/120)", "Level7(70/140)"), /level 7 is 70\/140 here, not the level of GGPoker's list/);
  one("history_1.txt", swap("Dealt to 4acd9803 \n", "Dealt to 4acd9803 [2c 2d]\n"), /2 players are dealt cards that are shown/);
  one("history_1.txt", swap("4acd9803 (big blind) showed [6c Ac] and lost", "4acd9803 (big blind) showed [6c Ad] and lost"), /the summary and the play do not show the same cards/);
  one("history_1.txt", swap("Seat 3: Hero (button) showed", "Seat 3: Hero (small blind) showed"), /the summary calls Hero small blind/);
  one("history_1.txt", swap("and won (1,037) with", "and won (1,036) with"), /the summary says cbbbdd86 won 1036, the play 1037/);
  one("history_1.txt", swap("Seat 6: cbbbdd86 (small blind) showed", "Seat 5: cbbbdd86 (small blind) showed"), /the summary seats cbbbdd86 on seat 5/);
  one("history_1.txt", swap("\nDealt to cbbbdd86 \n", "\n"), /not every player is dealt cards once/);
  one("history_1.txt", swap("cbbbdd86: posts small blind 60\n4acd9803: posts big blind 120", "4acd9803: posts small blind 60\ncbbbdd86: posts big blind 120"), /the blinds are not posted by the two seats after the button/);
  one("history_2.txt", swap("0a6f8eb1: posts small blind 55", "0a6f8eb1: posts small blind 50"), /a blind that is neither the level's nor the player's last chips/);
  one("history_1.txt", swap("*** RIVER *** [Jd 2d 8s Jc] [4d]", "*** RIVER *** [Jd 2d 8s Jh] [4d]"), /the river repeats another board than the one dealt/);
  /* a hand that is not there: the next one does not start with the chips the one before ended with */
  const cut = (no) => (t) => { const blocks = t.split(/\n\n+/).filter((b) => b.trim()); const at = blocks.findIndex((b) => b.includes(handOf(G1, no).id + ":")); blocks.splice(at, 1); return blocks.join("\n\n\n") + "\n"; };
  one("history_1.txt", cut(5), /hand 5 does not start with the chips hand 4 ended with: a hand is missing between them/);
  one("history_1.txt", cut(1), /the first hand here is not the game's first/);
  one("history_1.txt", (t) => t + "\n\n" + t.split(/\n\n+/)[0] + "\n", /a hand is there twice/);
  one("history_1.txt", (t) => t.split("*** SUMMARY ***")[0], /the hand that starts here ends before its summary/);
  /* a file of another kind */
  assert.ok(/neither a hand history nor a game summary/.test(H.gather([{name: "notes.txt", text: "Hello\n"}]).problems[0]));
  assert.deepStrictEqual([H.kindOf(text("history_1.txt")), H.kindOf(text("summary_2.txt")), H.kindOf("{}")], ["history", "summary", null]);
});

test("a game summary: the wheel is the prize pool over the buy-in, and the place and the prize must fit it", () => {
  const s = H.readSummary(text("summary_1.txt"));
  assert.deepStrictEqual(s.problems, []);
  assert.deepStrictEqual([s.summary.tournament, s.summary.buyin, s.summary.pool, s.summary.players, s.summary.game, s.summary.place, s.summary.prize, s.summary.clock],
                         ["900000001", 1, 4, 6, "x4", 2, 1.5, "22:02:20"]);
  assert.deepStrictEqual([H.wheelOf(5, 20), H.wheelOf(0.25, 1.5), H.wheelOf(20, 160), H.wheelOf(1, 10), H.wheelOf(3, 60), H.wheelOf(1, 100), H.wheelOf(1, 200)],
                         ["x4", "x6", "x8", "x10", "x20", "x100", "x100"]);
  assert.deepStrictEqual([H.wheelOf(1, 3), H.wheelOf(1, 5), H.wheelOf(0, 4), H.wheelOf(1, 0)], [null, null, null, null]);
  const said = (change) => H.readSummary(change(text("summary_1.txt"))).problems.join("\n");
  assert.ok(/place 2 of a x4 game pays 1.5 buy-ins, the summary says 2.5/.test(said(swap("Hero, $1.5", "Hero, $2.5"))));
  assert.ok(/paid as 2, finished as 3/.test(said(swap("finished in 2nd", "finished in 3rd"))));
  assert.ok(/a prize pool of 5 buy-ins: no wheel the page knows/.test(said(swap("Pool: $4", "Pool: $5"))));
  assert.ok(/does not say buy-in, prize pool and place/.test(said(swap("Buy-in: $1\n", ""))));
  assert.ok(/a second summary of tournament 900000001/.test(H.gather(files().concat(files(["summary_1.txt"]))).problems.join("\n")));
});

test("the hands and the summary are one game: what both say must agree, and without a summary the hands say how it ended", () => {
  /* the hands alone: the wheel by the chips and the clock (300 chips and a level a minute), the place by the chips */
  const alone = H.gather(files(["history_1.txt", "history_2.txt"]));
  assert.deepStrictEqual(alone.problems, []);
  assert.deepStrictEqual(alone.games.map((g) => [g.game, g.guessed, g.place, g.prize, g.over]), [["x4", true, 2, 1.5, true], ["x4", true, 1, 2.5, true]]);
  assert.ok(/ x4 by the clock /.test(H.showHands(alone.games[0])[0]), H.showHands(alone.games[0])[0]);
  assert.deepStrictEqual(H.gather(files()).games.map((g) => [g.game, g.guessed]), [["x4", false], ["x4", false]]);
  /* two later games: 300 chips and a level every two minutes is x6; 500 chips and a first level of ten hands
     and four minutes is no level of 2 or 3 minutes, so x20.  Both ended without a prize. */
  const more = H.gather(files(["history_3.txt", "history_4.txt"]));
  assert.deepStrictEqual(more.problems, []);
  assert.deepStrictEqual(more.games.map((g) => [g.game, g.guessed, g.chips, g.hands.length, g.place, g.prize]), [["x6", true, 300, 10, 5, 0], ["x20", true, 500, 10, 5, 0]]);
  const ls = more.games.map((g) => H.levelSeconds(g));
  assert.ok(ls[0].min > 100 && ls[0].max < 140 && ls[1].min > 240 && ls[1].max === Infinity, JSON.stringify(ls));
  assert.ok(/5th, no prize/.test(H.showHands(more.games[0])[0]));
  /* where the clock cannot tell: the first two hands of a game are in the first level of x4 and of x6 alike */
  const few = H.gather(files(["history_1.txt"], {"history_1.txt": (t) => t.split(/\n\n+/).filter((b) => b.trim()).slice(-2).join("\n\n\n") + "\n"}));
  assert.deepStrictEqual([few.problems, few.games[0].hands.length, few.games[0].game, few.games[0].maybe], [[], 2, null, ["x4", "x6"]]);
  assert.throws(() => H.review(few.games[0]), /the wheel is not known \(by its chips and its clock it can be x4 or x6\)[\s\S]*--game x4 or --game x6/);
  const named = H.gather(files(["history_1.txt"]), {game: "x6"});
  assert.deepStrictEqual([named.problems, named.games[0].game, named.games[0].prize], [[], "x6", 2]);
  /* what does not fit */
  assert.ok(/the wheel: the summary says x4, --game says x6/.test(H.gather(files(), {game: "x6"}).problems.join("\n")));
  assert.ok(/a x8 game starts with 500 chips, this one with 300/.test(H.gather(files(["history_1.txt"]), {game: "x8"}).problems.join("\n")));
  assert.ok(/the hands end in place 2, the summary says 1/.test(findings("summary_1.txt", (t) => t.replace("2nd : Hero, $1.5", "1st : Hero, $2.5").replace("in 2nd", "in 1st")).join("\n")));
  assert.ok(/the first hand does not start within two minutes of the start the summary gives/.test(findings("summary_1.txt", swap("22:02:20", "21:02:20")).join("\n")));
  /* a history that stops before the end of the game says so */
  const part = H.gather(files(["history_2.txt"], {"history_2.txt": (t) => t.split(/\n\n+/).filter((b) => b.trim()).slice(3).join("\n\n\n") + "\n"}), {game: "x4"});
  assert.deepStrictEqual([part.problems, part.games[0].hands.length, part.games[0].over, part.games[0].place], [[], 11, false, null]);
  assert.ok(/the hands do not reach the end of the game/.test(H.showHands(part.games[0])[0]));
});

/* three players, two of them out in one hand to the third: you with mine chips, the other with theirs */
function twoOut(mine, theirs) {
  const big = 1800 - mine - theirs, top = Math.max(mine, theirs), low = Math.min(mine, theirs);
  const play = [`Hero: raises ${mine - 100} to ${mine} and is all-in`,
                theirs > mine ? `xxxx0001: raises ${theirs - mine} to ${theirs} and is all-in` : `xxxx0001: calls ${theirs - 50} and is all-in`,
                `yyyy0002: calls ${top - 100}`, "Hero: shows [Ah Kd]", "xxxx0001: shows [Qs Qc]", "yyyy0002: shows [9s 9c]",
                "*** FLOP *** [2d 7c 9h]", "*** TURN *** [2d 7c 9h] [4s]", "*** RIVER *** [2d 7c 9h 4s] [3d]", "*** SHOWDOWN ***", `yyyy0002 collected ${3 * low} from pot`];
  if (top > low) play.push(`yyyy0002 collected ${2 * (top - low)} from pot`);
  return ["Poker Hand #SG7000000201: Tournament #900000004, Spin&Gold #3 Hold'em No Limit - Level6(50/100) - 2026/11/16 23:30:00", "Table '504' 6-max Seat #1 is the button",
          `Seat 1: Hero (${mine} in chips)`, `Seat 2: xxxx0001 (${theirs} in chips)`, `Seat 3: yyyy0002 (${big.toLocaleString("en-US")} in chips)`,
          "xxxx0001: posts small blind 50", "yyyy0002: posts big blind 100", "*** HOLE CARDS ***", "Dealt to Hero [Ah Kd]", "Dealt to xxxx0001 ", "Dealt to yyyy0002 ",
          ...play, "*** SUMMARY ***", `Total pot ${(mine + theirs + top).toLocaleString("en-US")} | Rake 0 | Jackpot 0 | Bingo 0 | Fortune 0 | Tax 0`, "Board [2d 7c 9h 4s 3d]",
          "Seat 1: Hero (button) showed [Ah Kd] and lost with Ace high", "Seat 2: xxxx0001 (small blind) showed [Qs Qc] and lost with a pair of Queens",
          `Seat 3: yyyy0002 (big blind) showed [9s 9c] and won (${(mine + theirs + top).toLocaleString("en-US")}) with three of a kind, Nines`].join("\n") + "\n";
}
test("two players out in one hand: the one who started it with more chips finishes higher; with the same chips, the one nearer the button's left", () => {
  const ended = (mine, theirs) => {
    const r = H.gather([{name: "made.txt", text: twoOut(mine, theirs)}], {game: "x4"});
    assert.deepStrictEqual(r.problems.filter((p) => !/the first hand here is not the game's first/.test(p)), []);
    return [r.games[0].place, r.games[0].prize];
  };
  assert.deepStrictEqual(ended(400, 300), [2, 1.5]);
  assert.deepStrictEqual(ended(300, 400), [3, 0]);
  assert.strictEqual(G1.place, 2, "the first game of the files ended that way: 372 chips against 293");
  /* the same chips, as a later file had it: the first seat and the small blind out in a game's first hand.  The
     summary of that game says sixth, so the small blind was fifth */
  const tied = H.gather([{name: "made.txt", text: TIED}, {name: "summary.txt", text: TIED_SUMMARY}]);
  assert.deepStrictEqual(tied.problems, []);
  assert.deepStrictEqual([tied.games[0].place, tied.games[0].prize, tied.games[0].over, tied.games[0].game], [6, 0, true, "x4"]);
  assert.strictEqual(H.gather([{name: "made.txt", text: TIED}], {game: "x4"}).games[0].place, 6, "the hands alone say it too");
  assert.ok(/the hands end in place 6, the summary says 5/.test(H.gather([{name: "made.txt", text: TIED}, {name: "summary.txt", text: TIED_SUMMARY.replace(/6th/g, "5th")}]).problems.join("\n")));
  /* how far a seat is to the left of the button, by its place in the order of play: the small blind the nearest,
     the button itself the furthest; heads-up the big blind is the nearer */
  assert.deepStrictEqual([[0, 1, 2, 3, 4, 5].map((i) => H.leftOf(i, 6)), [0, 1, 2].map((i) => H.leftOf(i, 3)), [0, 1].map((i) => H.leftOf(i, 2))], [[2, 3, 4, 5, 0, 1], [2, 0, 1], [1, 0]]);
  /* three players, you on the button and the small blind out with the same chips: the small blind is second */
  assert.deepStrictEqual(ended(300, 300), [3, 0]);
});

test("the clock: a level's length by the hands' own times, and the hands a minute", () => {
  const ls = H.levelSeconds(G1), ls2 = H.levelSeconds(G2);
  assert.ok(ls.min > 57 && ls.min < 60 && ls.max > 60 && ls.max < 66, JSON.stringify(ls));
  assert.ok(ls2.min > 58 && ls2.min < 60 && ls2.max > 60 && ls2.max < 63, JSON.stringify(ls2));
  for (const g of [G1, G2]) assert.deepStrictEqual([30, 60, 120, 180].map((sec) => H.fitsLevels(g, g.summary.started, sec)), [false, true, false, false]);
  const by = H.handSeconds([G1, G2]);
  assert.deepStrictEqual([6, 5, 4, 3, 2].map((n) => (by.has(n) ? [by.get(n).hands, by.get(n).seconds] : null)), [[8, 267], [10, 343], [4, 112], [3, 77], null]);
  /* too few levels to bound a level from above */
  const few = Object.assign({}, G1, {hands: G1.hands.slice(0, 3)});
  assert.strictEqual(H.levelSeconds(few).max, Infinity);
  const shown = H.showPace([G1, G2]).join("\n");
  assert.ok(/every hand is in its level with levels of 1 minute; the page takes 1 minute for x4/.test(shown));
  assert.ok(/6 players +8 hands +1\.8 a minute \(33 seconds a hand\)/.test(shown));
  /* a hand takes its level a moment before the time it carries: one that starts two seconds past the end of its
     level still has it (seen in later files), and that is said */
  const late = {hands: [{time: 1000, level: 1}, {time: 119000, level: 1}, {time: 122000, level: 1}, {time: 125000, level: 2}, {time: 240000, level: 2}, {time: 241000, level: 3}]};
  assert.deepStrictEqual([0, 1, 2, 3].map((sec) => H.fitsLevels(late, 0, 120, sec)), [false, false, true, true]);
  assert.strictEqual(H.fitsLevels({hands: [{time: 1000, level: 2}]}, 0, 120, 3), false, "a hand before its level is in no level");
  const room = Math.min(...G1.hands.map((h) => h.level * 60 - (h.time - G1.summary.started) / 1000));       // the seconds the nearest hand is before the end of its level
  const slow = Object.assign({}, G1, {summary: Object.assign({}, G1.summary, {started: G1.summary.started - (Math.floor(room) + 1) * 1000})});
  assert.ok(/levels of 1 minute, a hand up to 1 second past the end of its level still having it; the page takes 1 minute for x4/.test(H.showPace([slow]).join("\n")), H.showPace([slow]).slice(0, 12).join("\n"));
  /* a wheel whose levels are counted in hands: the hands of a level are said, not its seconds */
  const x20 = H.gather(files(["history_4.txt"])).games[0], said = H.showPace([x20]).join("\n");
  assert.ok(/The page takes 10 hands a level for x20: one level here, too few to say\./.test(said) && !/a level lasted/.test(said), said);
  const split = (sizes) => { let no = 0; return Object.assign({}, x20, {hands: [].concat(...sizes.map((c, lv) => Array.from({length: c}, () => Object.assign({}, x20.hands[0], {level: lv + 1, time: x20.hands[0].time + 1000 * no++}))))}); };
  assert.ok(/every level here before the last has 10 hands/.test(H.showPace([split([10, 10, 4])]).join("\n")));
  assert.ok(/the levels here have 10, 9, 4 hands/.test(H.showPace([split([10, 9, 4])]).join("\n")));
});

/* a game as the page would have recorded it, from the real spots: typed is what was put in, by the hand's number */
function recorded(g, typed, o) {
  const first = g.hands[0].time, rec = R.newGame({now: first + 360 * 60000 - 24000, zone: 360, page: 11, game: g.game || "x4", prizes: [2.5, 1.5], buyin: 1, rnd: (o && o.rnd) || 0.25});
  let no = 0;
  g.hands.forEach((h, i) => {
    const s = H.spot(h), d = s.decisions[0], t = Object.assign({hand: s.hand, line: d.line, who: d.who, stacks: s.stacks, n: s.n, seat: s.seat}, typed[i + 1] || {});
    if (t.skip) return;
    rec.hands.push(R.hand({no: ++no, t: h.time + 360 * 60000 + 5000, game: rec.game, n: t.n, seat: t.seat, stacks: t.stacks, kinds: t.stacks.map(() => "unknown"), hand: t.hand,
                           line: t.line, who: t.who, size: d.size || 2, page: t.page || null, did: null}));
  });
  for (const extra of (o && o.extra) || []) rec.hands.push(R.hand(Object.assign({no: ++no, t: g.hands[g.hands.length - 1].time + 360 * 60000 + 60000, game: rec.game, kinds: extra.stacks.map(() => "unknown"), who: [], size: 2}, extra)));
  return R.finish(rec, {now: g.hands[g.hands.length - 1].time + 360 * 60000 + 90000, place: g.place});
}

test("a recorded game beside the hands: which hand was which, and how far what was typed was from the table", () => {
  /* typed with the slips of a record made while a game runs: other suits, no cards, a hand left out, another player all-in, stacks that are off, a hand too many */
  const rec = recorded(G1, {
    10: {hand: "K7s", line: "open", who: []},
    4: {hand: null},
    6: {skip: true},
    7: {who: [4], stacks: [2, 6.6, 9.6, 10.6, 4.6, 8.8], page: R.answer({play: "CALL", delta: 0.3, close: false, line: "allin"})},
    13: {stacks: [4.7, 9.9, 6.8]},
  }, {extra: [{n: 2, seat: 1, stacks: [9.9, 4.7], hand: null, line: "open"}]});
  const other = recorded(G2, {}, {rnd: 0.75});
  assert.ok(R.sound(rec) && R.sound(other), R.problems([rec, other]).join("; "));
  const found = H.recordOf(G1, [other, rec]);
  assert.strictEqual(found.record, rec);
  assert.deepStrictEqual(found.pairs, [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [-1, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, -1]]);
  assert.strictEqual(H.recordOf(G2, [rec, other]).record, other);
  assert.strictEqual(H.recordOf(G2, [rec]), null, "another game's record is not taken for this one's");
  /* ... nor one that shares three hands with it in their order, as two unlike games can by chance */
  const chance = recorded(G2, Object.assign({}, ...[1, 2, 5, 6, 7, 8, 10, 11, 12, 13, 14].map((no) => ({[no]: {hand: "72o"}}))), {rnd: 0.6});
  assert.deepStrictEqual([H.pair(chance.hands, G2.hands.map((h) => H.spot(h)), G2.hands).score, H.recordOf(G2, [chance])], [12, null]);
  /* the page's answer at the real table for the hand whose record held another: asked for that hand alone */
  const rows = G1.hands.map((h, i) => ({no: i + 1, hand: h, spot: H.spot(h), decisions: []}));
  rows[6].decisions = [{page: R.answer({play: "FOLD", delta: -0.4, close: false, line: "allin"})}];
  const shown = H.showRecord(G1, found, rows).join("\n");
  for (const want of [/its record began 24 seconds before the first hand/, /hand +1 = recorded hand +1: as it was/, /hand +4 = recorded hand +4: no cards typed/,
                      /hand +6: not recorded \(UTG of 6, K5o\)/, /hand +10 = recorded hand +9: typed K7s, dealt K7o; typed "first in", it was "HJ all-in"/,
                      /hand +7 = recorded hand +6: stacks typed 2 6\.6 9\.6 10\.6 4\.6 8\.8, they were 1\.8 4\.3 6\.1 7\.1 5\.2 5\.7; typed "SB all-in", it was "HJ all-in"; the page said call then; at the real table it says fold/,
                      /hand +13 = recorded hand +12: stacks typed 4\.7 9\.9 6\.8, they were 3\.1 9\.5 2\.4/, /recorded hand 13: no such hand in the history/,
                      /12 of the 13 hands are in the record, 8 of them as they were/]) assert.ok(want.test(shown), `${want}\n${shown}`);
  /* how well a recorded hand fits a real one, and hands paired in their order */
  const s = H.spot(handOf(G1, 10));
  assert.deepStrictEqual([{hand: "K7o"}, {hand: "K7s"}, {hand: "K8o"}, {hand: null, n: 5, seat: 1}, {hand: null, n: 5, seat: 2}].map((r) => H.fit(r, handOf(G1, 10), s)), [4, 2, 0, 1, 0]);
  const spots = G1.hands.map((h) => H.spot(h));
  assert.deepStrictEqual(H.pair([{hand: "K5o"}], spots, G1.hands).score, 4);
  assert.deepStrictEqual(H.pair([{hand: "A4s"}, {hand: "95o"}], spots, G1.hands).score, 4, "the hands of a record are in the order they were played");
});

test("the review: every decision asked of the coach at the real table, and set against what was played", () => {
  const rows1 = H.review(G1), rows2 = H.review(G2);
  const marks = (rows) => rows.map((r) => r.decisions.map((d) => (d.judge.same ? "=" : d.judge.fine ? "~" : "x")).join("")).join("");
  assert.strictEqual(marks(rows1), "======x=~====");
  assert.strictEqual(marks(rows2), "==============");
  const call = rows1[6].decisions[0], last = rows1[12].decisions[0];
  assert.deepStrictEqual([call.did, call.page.play, last.did, last.page.play], ["CALL", "FOLD", "ALLIN", "ALLIN"]);
  assert.ok(near(call.judge.cost, 0.447, 0.02) && last.judge.same && last.judge.cost === 0, `${call.judge.cost} ${JSON.stringify(last.judge)}`);
  /* the last hand: an all-in on the button of three with 3.1bb, the big blind next hand.  With what the coach
     counts for the blinds to come the all-in is right against solid players, and by this hand alone it is not.
     Against unknown players the same is counted (they are taken to play for the prizes); against players who
     call a lot a fifth of it (by their share of play for chips) */
  const lu = last.answers.unknown, ls = last.answers.std;
  assert.ok(ls.lee > 0.1 && ls.lee < 0.25 && near(lu.lee, ls.lee, 1e-9) && near(K.leeKeep(K.PROFILES.loose.chips), 0.2, 1e-9) && K.PROFILES.unknown.chips == null, `counted for the blinds to come: ${lu.lee} ${ls.lee}`);
  assert.ok(lu.play === "ALLIN" && !lu.close && lu.delta - lu.lee > 0.05, `against unknown players an all-in by this hand alone too: ${lu.delta} ${lu.close}`);
  assert.ok(ls.play === "ALLIN" && ls.delta > 0 && ls.delta - ls.lee < 0, `against solid players: ${ls.delta}`);
  assert.strictEqual(call.answers.unknown.lee, 0, "a call has nothing counted");
  /* the answer is the coach's, asked directly with the table typed exactly */
  const {E, C} = Games.coach(), U = K.PROFILES.unknown, kind = {bet: U.bet, call: U.call, floor: U.floor, safe: U.safe, often: U.often};
  const direct = C.table({stacks: [1.75, 4.25, 6.08, 7.05, 5.17, 5.7], prizes: [2.5, 1.5], profiles: [kind, kind, kind, kind, kind, null]}).ask({hero: 5, line: "allin", from: [1]});
  while (!direct.step(1000)) { /* until it is solved */ }
  const out = direct.answer(), i = E.HAND_INDEX.K3o;
  assert.deepStrictEqual([call.answers.unknown.play, out.code[i]], ["FOLD", "FOLD"]);
  assert.ok(near(call.answers.unknown.delta, out.delta[i], 1e-9));
  assert.ok(near(call.answers.unknown.facts.need, 0.394, 0.002) && near(call.answers.unknown.facts.chips, 3.25 / 9, 1e-6), "a call needs 39% for the prizes and 36% for the chips");
  /* an unknown player's first all-in is the solved range, moved in less often: a call of it is priced as against a
     solid player.  Against players who play for chips the number is another; heads-up the kinds are one */
  assert.ok(near(call.answers.std.delta, call.answers.unknown.delta, 1e-9) && call.answers.unknown.delta < call.answers.chips.delta);
  const duel = rows2[13].decisions[0];
  assert.ok(duel.answers.std === duel.answers.unknown && duel.answers.chips === duel.answers.unknown);
  /* in buy-ins: a big blind's worth of prize money is the prizes over the big blinds in play */
  assert.ok(near(H.buyins(G1, rows1[6].spot), 4 / 30, 1e-6) && near(H.buyins(G1, rows1[12].spot), 4 / 15, 1e-9));
  const shown = H.showReview(G1, rows1).join("\n");
  assert.ok(/13 decisions asked: the page's play in 11, as good in 1 \(a close hand\), another in 1\./.test(shown), shown);
  assert.ok(/your big blind was next hand: 0\.1\d of the first number is counted for that, 0\.1\d of the second; by this hand alone the first is all-in \+0\.1\d/.test(shown), shown);
  /* the costliest first, counted in buy-ins: 0.45bb with six players is more than 0.10bb with three, and less than
     0.30bb with three (the last hand, which is the page's play, given a made-up cost) */
  assert.ok(shown.indexOf("hand 7: BB of 6") > 0 && shown.indexOf("hand 13: BTN of 3") < 0, shown);
  const with13 = (cost) => H.showReview(G1, rows1.map((r, i) => (i !== 12 ? r : Object.assign({}, r, {decisions: [Object.assign({}, r.decisions[0], {judge: {same: false, fine: false, cost}})]})))).join("\n");
  const little = with13(0.10), much = with13(0.30);
  assert.ok(/another in 2\./.test(little) && little.indexOf("hand 7: BB of 6") > 0 && little.indexOf("hand 7: BB of 6") < little.indexOf("hand 13: BTN of 3"), little);
  assert.ok(/another in 2\./.test(much) && much.indexOf("hand 13: BTN of 3") > 0 && much.indexOf("hand 13: BTN of 3") < much.indexOf("hand 7: BB of 6"), much);
  assert.ok(/hand 7: BB of 6 · 5\.7bb · K3o · HJ all-in: you call, the page fold: 0\.4\dbb given up, [56]\.\d% of a buy-in/.test(shown));
  assert.ok(/14 decisions asked: the page's play in 14/.test(H.showReview(G2, rows2).join("\n")));
});

test("the other players: what a raiser did whose small raise met an all-in", () => {
  /* hands made by hand: who raised, to how much of his chips, who moved all-in behind, what the raiser did */
  const act = (name, what, more) => Object.assign({type: "act", name, act: what}, more || {});
  const hand = (pre, n, chips) => ({n: n || 4, hero: "Hero", chips: chips || {a: 300, b: 300, c: 300, Hero: 300}, pre});
  const called = hand([act("a", "raise", {to: 40}), act("b", "raise", {to: 300, allin: true}), act("c", "fold"), act("Hero", "fold"), act("a", "call")]);
  const folded = hand([act("a", "raise", {to: 40}), act("Hero", "raise", {to: 300, allin: true}), act("b", "fold"), act("c", "fold"), act("a", "fold")]);
  assert.deepStrictEqual(H.raisers({hands: [called, folded]}), {met: 2, called: 1});
  /* not counted: a raise that commits the raiser; your own raise; an all-in that is only a call; a raise nobody
     moved in over; a raise that was itself all-in; a hand of two players; a game with no hands */
  const commits = hand([act("a", "raise", {to: 130}), act("b", "raise", {to: 300, allin: true}), act("c", "fold"), act("Hero", "fold"), act("a", "call")]);
  const mine = hand([act("Hero", "raise", {to: 40}), act("a", "raise", {to: 300, allin: true}), act("b", "fold"), act("c", "fold"), act("Hero", "call")]);
  const short = hand([act("a", "raise", {to: 40}), act("b", "call", {allin: true}), act("c", "fold"), act("Hero", "fold")], 4, {a: 300, b: 30, c: 300, Hero: 300});
  const quiet = hand([act("a", "raise", {to: 40}), act("b", "fold"), act("c", "fold"), act("Hero", "fold")]);
  const shove = hand([act("a", "raise", {to: 300, allin: true}), act("b", "call", {allin: true}), act("c", "fold"), act("Hero", "fold")]);
  const duel = hand([act("a", "raise", {to: 40}), act("Hero", "raise", {to: 300, allin: true}), act("a", "call")], 2, {a: 300, Hero: 300});
  for (const h of [commits, mine, short, quiet, shove, duel]) assert.deepStrictEqual(H.raisers({hands: [h]}), {met: 0, called: 0});
  assert.deepStrictEqual(H.raisers({}), {met: 0, called: 0});
  /* the four games of the tests: one such raise, and its raiser called */
  assert.deepStrictEqual([G1, G2].map((g) => H.raisers(g)), [{met: 0, called: 0}, {met: 1, called: 1}]);
});

let F1 = null, F2 = null;
test("the other players: the first thing each did in a hand, beside a solid player's ranges and those of one who plays for chips", () => {
  F1 = H.field(G1); F2 = H.field(G2);
  assert.deepStrictEqual([F1.length, F2.length], [40, 30]);
  /* the last hand of the first game: the small blind's call is every player's, the big blind's is a call for
     chips alone (he folds into second place if the small blind wins) */
  const last = F1.filter((x) => x.no === 13);
  assert.deepStrictEqual(last.map((x) => [x.pos, x.n, x.line, x.told, x.did, x.cards, x.near, x.solid.plays, x.chips.plays]),
                         [["SB", 3, "allin", "BTN all-in", "IN", "TT", true, true, true], ["BB", 3, "allin", "BTN and SB all-in", "IN", "A6s", true, false, true]]);
  assert.ok(last[1].solid.width < 0.02 && last[1].chips.width > 0.95, JSON.stringify(last[1]));
  /* a blind with hardly a chip behind calls with everything, whoever he is */
  const blind = F1.find((x) => x.no === 12 && x.pos === "BB");
  assert.deepStrictEqual([blind.stack, blind.did, blind.cards], [1.7, "IN", "95o"]);
  assert.ok(near(blind.solid.width, 1, 1e-9) && near(blind.chips.width, 1, 1e-9));
  /* not counted: your own plays, heads-up (the kinds are one there), a stack deeper than all-in or fold, a
     player with another still to answer the bet before him, a player's second play of a hand */
  assert.strictEqual(F1.concat(F2).filter((x) => x.pos === H.spot(handOf(x.no <= 13 && F1.includes(x) ? G1 : G2, x.no)).pos).length, 0);
  assert.strictEqual(F2.filter((x) => x.no === 14).length, 0);
  assert.strictEqual(F1.filter((x) => x.no <= 2).length, 0, "15bb each: the page raises small there, and the big blind of hand 2 has a caller still to act before him");
  assert.strictEqual(F1.filter((x) => x.no === 3).length, 2, "the player who only called, and the one before him: not his call of the all-in that came then");
  /* first in, a call or a small raise with a short stack is another way of playing the hand; a raise of two
     fifths of the stack or more is the all-in (hand 6: to 3bb with 5.6bb), and the four players behind it are
     counted as answering one */
  assert.deepStrictEqual(F1.filter((x) => x.did === "OTHER").map((x) => [x.no, x.pos, x.cards]), [[3, "HJ", "A4o"]]);
  assert.deepStrictEqual(F1.filter((x) => x.no === 6).map((x) => [x.pos, x.line, x.did]), [["HJ", "open", "IN"], ["CO", "allin", "OUT"], ["BTN", "allin", "OUT"], ["SB", "allin", "IN"], ["BB", "allin", "OUT"]]);
  assert.deepStrictEqual(F2.filter((x) => x.did === "OTHER").map((x) => [x.no, x.pos, x.cards]), [[7, "HJ", "KJo"]]);
  /* how wide the two kinds play is the coach's answer at that table, for the prizes and for one prize */
  const spotOf = F1.find((x) => x.no === 12 && x.pos === "BTN"), {E, C} = Games.coach(), stacks = H.spot(handOf(G1, 12)).stacks;
  const wide = (prizes) => {
    const a = C.table({stacks, prizes, profiles: stacks.map(() => null)}).ask({hero: 1, line: "allin", from: [0]});
    while (!a.step(1000)) { /* until it is solved */ }
    const out = a.answer();
    let w = 0;
    for (let k = 0; k < 169; k++) if (out.code[k] !== "FOLD") w += E.COMBOS[k] / 1326;
    return w;
  };
  assert.deepStrictEqual([spotOf.line, spotOf.told, spotOf.did], ["allin", "CO all-in", "OUT"]);
  assert.ok(near(spotOf.solid.width, wide([2.5, 1.5]), 1e-9) && near(spotOf.chips.width, wide([1]), 1e-9));
  assert.ok(spotOf.solid.width < 0.06 && spotOf.chips.width > 0.12, "near the money a player who plays for chips calls with several times the hands");
  /* counted */
  const all = F1.concat(F2), t = H.tally(all.filter((x) => x.line === "allin" && x.near)), early = H.tally(all.filter((x) => x.line === "open" && !x.near));
  assert.deepStrictEqual([t.times, t.inn, t.other, early.times, early.inn, early.other], [11, 5, 0, 30, 7, 2]);
  assert.ok(near(t.solid, 3.75, 0.05) && near(t.chips, 7.04, 0.05), JSON.stringify(t));
  const shown = H.showField([G1, G2], [F1, F2]).join("\n");
  for (const want of [/70 spots in 2 games/, /at most two players from the money +11 +5 +3\.7 +7\.0/, /earlier in the game +21 +4 +3\.6 +5\.3/, /earlier in the game +30 +7 +2 +9\.1 +10\.0/,
                      /Their calls of an all-in are those of players who play for chips 0\.3\d of the time, give or take 0\.4\d \(a table set to "Calls a lot" is taken to do so 0\.3 of the time\)/,
                      /Where a solid player calls with fewer than 12 hands in 100 \(18 spots\) they called 2 times: solid players would have 1\.\d times, players who never fold their best 12 hands in 100 2\.\d \(the page's unknown players\)/,
                      /A player who covered the all-in called 4 times in 20 \(solid players: 3\.\d, players who play for chips: 5\.\d\); one who was out if he lost, 5 times in 12/,
                      /After a small raise: another player's raise met an all-in 1 time, and the raiser called 1 time\./,
                      /That margin is too wide to say anything\. About 1\d games like these would bring it to 0\.15\./,
                      /hand 13: BB of 3, 2\.4bb, BTN and SB all-in: +called with A6s +for chips only: a solid player folds it/,
                      /hand +7: HJ of 6, 4\.3bb, first in: +all-in with AJo +as a solid player does too/,
                      /13 hands: 12 in both ranges, 1 for chips only, 0 in the solved range only, 0 in neither\./,
                      /First in they moved all-in with 0\.83 times the hands of the solved game, give or take 0\.2\d \(10 all-ins where it has 12\.0; 2 more hands came in with a call or a small raise\)\./,
                      /From the cutoff, the button and the small blind: 0\.57 \(5 against 8\.8\); from the seats before them: 1\.54 \(5 against 3\.3\)\./]) assert.ok(want.test(shown), `${want}\n${shown}`);
  assert.ok(!/a call needs a better hand|Hands they showed after a first all-in|do not say yet|the page's calls stand/.test(shown), "two games do not say that a first all-in comes from fewer hands");
  /* where in the solved range the cards lie that were shown: by the coach's own order of the hands at that table */
  const jack = F1.find((x) => x.no === 7 && x.pos === "HJ"), stacks7 = H.spot(handOf(G1, 7)).stacks;
  const first7 = C.table({stacks: stacks7, prizes: [2.5, 1.5], profiles: stacks7.map(() => null)}).ask({hero: 1, line: "open"});
  while (!first7.step(1000)) { /* until it is solved */ }
  const o7 = first7.answer(), ajo = E.HAND_INDEX.AJo;
  /* the range is the solved game's own: what the coach counts for the blinds to come (this seat is two hands
     from its big blind) is for the player it answers, and the count of the other players leaves it out */
  assert.ok(o7.lee && o7.lee.hands === 2 && o7.lee.bb > 0.05, "the coach counts the blinds to come in that seat: " + JSON.stringify(o7.lee));
  let better = 0, inRange = 0;
  for (let k = 0; k < 169; k++) { if (o7.delta[k] > o7.delta[ajo]) better += E.COMBOS[k] / 1326; if (o7.delta[k] - o7.lee.bb > 0) inRange += E.COMBOS[k] / 1326; }
  assert.ok(near(jack.solid.at, (better + 6 / 1326) / inRange, 1e-9) && jack.solid.at > 0.1 && jack.solid.at < 0.5, `AJo lies in the better half of that range: ${jack.solid.at}`);
  assert.ok(all.every((x) => (x.cards ? x.solid.at > 0 && x.chips.at > 0 : x.solid.at === null && x.chips.at === null)), "cards that were shown have a place in each range, and only those");
  const beside = all.find((x) => x.no === 13 && x.pos === "BB" && x.did === "IN");
  assert.ok(beside.cards === "A6s" && beside.solid.at > 1 && beside.chips.at < 1, `a call for chips alone lies outside the solved range and inside the one for chips: ${JSON.stringify(beside)}`);
  /* without the wheel nothing is counted: the first two hands of a game alone do not say it */
  assert.throws(() => H.field(H.gather(files(["history_1.txt"], {"history_1.txt": (t) => t.split(/\n\n+/).filter((b) => b.trim()).slice(-2).join("\n\n\n") + "\n"})).games[0]), /the wheel is not known/);
});

test("the other players, counted: the share of play for chips that fits what they did, and what chance alone does to it", () => {
  const some = (n, did, solid, chips, more) => Array.from({length: n}, (_, i) => Object.assign({no: i + 1, n: 3, pos: "BB", stack: 5, line: "allin", told: "SB all-in", near: true, did, cards: null,
                                                                                               solid: {width: solid, plays: null}, chips: {width: chips, plays: null}}, more));
  /* ten spots in which a solid player calls one time in ten and one who plays for chips three: two calls are half-way */
  const t = H.tally(some(2, "IN", 0.1, 0.3).concat(some(8, "OUT", 0.1, 0.3)));
  assert.deepStrictEqual([t.times, t.inn, t.other], [10, 2, 0]);
  assert.ok(near(t.solid, 1) && near(t.chips, 3) && near(t.share, 0.5), JSON.stringify(t));
  assert.ok(near(t.spread, Math.sqrt(10 * 0.16 * 0.84)) && near(t.error, Math.sqrt(10 * 0.16 * 0.84) / 2), "the spread of a player who plays for chips three times in ten");
  /* where the two kinds play alike nothing can be said */
  const flat = H.tally(some(4, "IN", 1, 1));
  assert.deepStrictEqual([flat.share, flat.error], [null, null]);
  assert.ok(/No spot here in which the two kinds call differently/.test(H.showField([{tournament: "1"}], [some(4, "IN", 1, 1)]).join("\n")));
  /* fewer calls than solid players make, more than players for chips make, and a margin that says something */
  const game = [{tournament: "1"}], say = (list) => H.showField(game, [list]).join("\n");
  assert.ok(/They called an all-in less often than solid players would have \(0 times against 4\.0\): as a share of play for chips that is -0\.50/.test(say(some(40, "OUT", 0.1, 0.3))));
  assert.ok(/They called an all-in more often than players who play for chips would have \(20 times against 12\.0\): as a share of play for chips that is 2\.00/.test(say(some(20, "IN", 0.1, 0.3).concat(some(20, "OUT", 0.1, 0.3)))));
  const many = say(some(160, "IN", 0.1, 0.3).concat(some(840, "OUT", 0.1, 0.3)));
  assert.ok(/play for chips 0\.30 of the time, give or take 0\.06/.test(many) && !/too wide/.test(many), many);
  /* first in: the all-ins against the hands the solved game moves in with, late seats and early ones */
  const opens = (n, did, pos, solid) => some(n, did, solid, solid, {line: "open", pos, told: "first in"});
  const w = H.width(opens(3, "IN", "BTN", 0.5).concat(opens(1, "OTHER", "BTN", 0.5), opens(6, "OUT", "BTN", 0.5)));
  assert.deepStrictEqual([w.inn, w.other], [3, 1]);
  assert.ok(near(w.solid, 5) && near(w.ratio, 0.6) && near(w.error, Math.sqrt(10 * 0.25) / 5), JSON.stringify(w));
  assert.strictEqual(H.width(opens(4, "OUT", "BTN", 0)), null, "where the solved game moves in with nothing there is no ratio");
  const tight = say(opens(30, "IN", "SB", 0.6).concat(opens(70, "OUT", "SB", 0.6), opens(10, "IN", "UTG", 0.2), opens(40, "OUT", "UTG", 0.2)));
  for (const want of [/First in they moved all-in with 0\.57 times the hands of the solved game, give or take 0\.08 \(40 all-ins where it has 70\.0\)\./,
                      /From the cutoff, the button and the small blind: 0\.50 \(30 against 60\.0\); from the seats before them: 1\.00 \(10 against 10\.0\)\./,
                      /Whether a call needs a better hand against these players depends on which hands they leave out, and the hands shown do not say yet\./]) assert.ok(want.test(tight), `${want}\n${tight}`);
  assert.ok(!/Hands they showed after a first all-in/.test(tight), "no hand was shown");
  /* ... and which hands they leave out, by where the hands they showed lie in the solved range */
  const showing = (n, at) => opens(n, "IN", "SB", 0.6).map((x, i) => Object.assign(x, {no: i + 1, cards: "A2o", solid: {width: 0.6, plays: true, at: at(i, n)}}));
  const rest = opens(70, "OUT", "SB", 0.6).concat(opens(10, "IN", "UTG", 0.2), opens(40, "OUT", "UTG", 0.2));
  const even = (i, n) => (i + 0.5) / n;
  const l = H.lies(showing(30, even), 0.5);
  assert.ok(l.n === 30 && near(l.mean, 0.5) && near(l.error, Math.sqrt(1 / 12 / 30)) && near(l.best, 0.25) && l.says === "whole", JSON.stringify(l));
  assert.strictEqual(H.lies(showing(30, (i, n) => 0.5 * even(i, n)), 0.5).says, "best");
  assert.strictEqual(H.lies(showing(30, (i, n) => 0.75 * even(i, n)), 0.5).says, "between");
  assert.strictEqual(H.lies(showing(7, even), 0.5).says, null, "seven hands do not say it");
  assert.strictEqual(H.lies(showing(30, even), 1).says, null, "players who move in as often as the solved game leave nothing out");
  assert.ok(near(H.lies(showing(30, even), 1.4).best, 0.5), "more all-ins than the solved game: its whole range at most");
  assert.deepStrictEqual(H.lies(opens(30, "IN", "SB", 0.6), 0.5), {n: 0, mean: null, error: null, best: null, says: null});
  assert.strictEqual(H.lies(showing(30, even).map((x) => Object.assign(x, {did: "OUT"})), 0.5).n, 0, "only the hands of an all-in count");
  const whole = say(showing(30, even).concat(rest));
  for (const want of [/Hands they showed after a first all-in from those three seats: 30, at 0\.50 of the solved range on average \(0 is its best hand, 1 its last\)\. The whole range would give 0\.50, give or take 0\.05; its best 0\.50 alone, 0\.25\./,
                      /So they move in less often, but not only with better hands: an all-in from them is about the solved range, and the page's calls stand\./]) assert.ok(want.test(whole), `${want}\n${whole}`);
  const best = say(showing(30, (i, n) => 0.5 * even(i, n)).concat(rest));
  assert.ok(/at 0\.25 of the solved range on average/.test(best) && /So the hands they leave out are the weakest: against their first all-in a call needs a better hand than the page says\./.test(best), best);
  const between = say(showing(30, (i, n) => 0.75 * even(i, n)).concat(rest));
  assert.ok(/at 0\.38 of the solved range on average/.test(between) && /a call the page marks close is a fold\./.test(between), between);
  const seven = say(showing(7, even).concat(opens(23, "IN", "SB", 0.6), rest));
  assert.ok(/Hands they showed after a first all-in from those three seats: 7, at 0\.50/.test(seven) && /the hands shown do not say yet\./.test(seven), seven);
  /* one seat only: the count is of all first all-ins */
  const one = say(showing(30, even).concat(opens(70, "OUT", "SB", 0.6)));
  assert.ok(/Hands they showed after a first all-in: 30, at 0\.50/.test(one) && /the page's calls stand/.test(one), one);
  const asSolved = say(opens(60, "IN", "SB", 0.6).concat(opens(40, "OUT", "SB", 0.6)));
  assert.ok(/First in they moved all-in with 1\.00 times/.test(asSolved) && !/a call needs a better hand/.test(asSolved) && !/From the cutoff/.test(asSolved) && !/Hands they showed/.test(asSolved), asSolved);
  /* the cards that were shown, by the two ranges */
  const cards = say([["AA", true, true], ["K2o", false, true], ["J9s", true, false], ["72o", false, false]].map(([c, a, b], i) =>
    Object.assign(some(1, "IN", 0.1, 0.3)[0], {no: i + 1, cards: c, solid: {width: 0.1, plays: a}, chips: {width: 0.3, plays: b}})).concat(some(1, "OUT", 0.1, 0.3, {cards: "QQ"})));
  for (const want of [/called with AA +as a solid player does too/, /called with K2o +for chips only: a solid player folds it/, /called with J9s +as a solid player does; one who plays for chips folds it/,
                      /called with 72o +in neither range/, /4 hands: 1 in both ranges, 1 for chips only, 1 in the solved range only, 1 in neither\./]) assert.ok(want.test(cards), `${want}\n${cards}`);
  assert.ok(!/QQ/.test(cards), "cards of a hand that was folded are not a play to judge");
});

test("the command: what it prints, and how it ends", () => {
  const run = (...args) => spawnSync(process.execPath, [TOOL, ...args], {encoding: "utf8"});
  const paths = FILES.map((name) => path.join(DIR, name));
  const ok = run("check", ...paths);
  assert.strictEqual(ok.status, 0, ok.stderr);
  assert.ok(/2 games, 27 hands: every line is one this reader has seen, and every chip is accounted for\./.test(ok.stdout));
  const hands = run("hands", paths[1], paths[3]);
  assert.strictEqual(hands.status, 0, hands.stderr);
  assert.ok(/ 14  22:17:26  75\/150 +BB of 2 +6\.8bb  Q8s  SB all-in → call  \[shown: SB Q4o; \+775 chips\]/.test(hands.stdout), hands.stdout);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "six-history-"));
  try {
    const bad = path.join(dir, "bad.txt");
    fs.writeFileSync(bad, text("history_1.txt").replace("Hero: folds", "Hero: mucks hand"));
    const no = run("check", bad);
    assert.strictEqual(no.status, 1);
    assert.ok(/findings?:\n {2}bad\.txt: line \d+: in the play of the hand, a line this reader has not seen: "Hero: mucks hand"/.test(no.stdout), no.stdout);
    const asked = run("review", bad, "--game", "x4");
    assert.strictEqual(asked.status, 1);
    assert.ok(/nothing is asked of files that are not read whole/.test(asked.stdout));
    /* the first two hands of a game do not say the wheel: nothing is asked without it */
    const few = path.join(dir, "few.txt");
    fs.writeFileSync(few, text("history_1.txt").split(/\n\n+/).filter((b) => b.trim()).slice(-2).join("\n\n\n") + "\n");
    const blind = run("review", few);
    assert.strictEqual(blind.status, 1);
    assert.ok(/the wheel is not known \(by its chips and its clock it can be x4 or x6\)/.test(blind.stderr), blind.stderr);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
  const others = run("field", paths[1], paths[3]);
  assert.strictEqual(others.status, 0, others.stderr);
  assert.ok(/30 spots in 1 game /.test(others.stdout) && /hand 12: BB of 3, 4bb, SB all-in: +called with A9o +as a solid player does too/.test(others.stdout), others.stdout);
  /* the hands without their summary: the wheel by the chips and the clock, and said to be so */
  const alone = run("hands", paths[0], path.join(DIR, "history_3.txt"), path.join(DIR, "history_4.txt"));
  assert.strictEqual(alone.status, 0, alone.stderr);
  assert.ok(/ x4 by the clock /.test(alone.stdout) && / x6 by the clock .* 5th, no prize/.test(alone.stdout) && / x20 by the clock /.test(alone.stdout), alone.stdout.split("\n").filter((l) => /^Tournament/.test(l)).join("\n"));
  assert.strictEqual(run("review", paths[0], "--game", "x5").status, 1);
  assert.strictEqual(run("review", paths[0], "--speed", "1").status, 1);
  const usage = run();
  assert.ok(usage.status === 0 && /node tools\/spin6_history\.js check/.test(usage.stdout));
  assert.strictEqual(run("sum", paths[0]).status, 1);
});

console.log(`${done.length} tests passed`);
