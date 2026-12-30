// What the reader of a tournament's files must keep doing: node tools/hyper_history_test.js  (tests/test_hyper.py runs it)
//
// tests/hyper/ holds two small tournaments made by hand (tests/hyper/make.js deals them): a hand history and a
// summary each, in the line forms of GGPoker's own files.  The real files the reader was written on (208 hands
// of two Daily Hypers) are not in the repository; the reader is held to them where they are kept.  The hands
// written out in this file are dealt by the same dealer, for what the two tournaments do not have.
"use strict";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { spawnSync } = require("child_process");
const TOOL = path.join(__dirname, "hyper_history.js");
const H = require(TOOL);
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "guide", "hyper", "coach.js")), Prize = require(path.join(ROOT, "guide", "hyper", "prize.js"));
const DIR = path.join(ROOT, "tests", "hyper"), Make = require(path.join(DIR, "make.js"));
const done = [];
const test = (name, fn) => { fn(); done.push(name); };
const text = (name) => fs.readFileSync(path.join(DIR, name), "utf8");
const A_FILES = ["daily-hyper-a.txt", "daily-hyper-a-summary.txt"], B_FILES = ["daily-hyper-b-1.txt", "daily-hyper-b-2.txt", "daily-hyper-b-summary.txt"];
const files = (names, change) => names.map((name) => ({name, text: change && change[name] ? change[name](text(name)) : text(name)}));
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-9 : tol);
const swap = (from, to) => (t) => { assert.ok(t.includes(from), `the file has no ${JSON.stringify(from)}`); return t.replace(from, to); };
const findings = (name, change) => H.gather(files(A_FILES, {[name]: change})).problems;
const P = Make.PLAYERS;
/* one hand dealt for a test: six players with 20,000 chips at level 13 (350/700, ante 85) unless said otherwise */
const dealt = (spec) => {
  const seats = spec.seats || [[1, P.A, 20000], [2, P.B, 20000], [3, P.C, 20000], [4, P.H, 20000], [5, P.D, 20000], [6, P.F, 20000]];
  const hand = Make.deal(Object.assign({id: "TM1", tournament: 1, name: "Daily Hyper $1", level: 13, at: 0, table: "1", button: 6, hero: P.H, cards: ["Ah", "Kh"]}, spec, {seats}), Date.UTC(2026, 10, 3, 20, 0, 0));
  return H.readHand(hand.text.split("\n").map((t, i) => ({no: i + 1, text: t})), "");
};

const whole = H.gather(files(A_FILES.concat(B_FILES)));
const [TA, TB] = whole.tournaments;

test("the made files are what the dealer writes today", () => {
  const built = Make.build().out;
  for (const name of Object.keys(built)) assert.strictEqual(text(name), built[name], `${name} is not what tests/hyper/make.js writes: run it again`);
});

test("the two tournaments are read whole: every line is known and every chip is accounted for", () => {
  assert.deepStrictEqual(whole.problems, []);
  assert.strictEqual(whole.tournaments.length, 2);
  assert.deepStrictEqual([TA.hands.length, TB.hands.length], [15, 4]);
  assert.deepStrictEqual([TA.name, TB.name], ["Daily Hyper $1", "Daily Hyper $2"]);
  for (const t of [TA, TB]) for (const h of t.hands) {
    assert.strictEqual(h.hero, "Hero");
    const put = Object.values(h.put).reduce((a, x) => a + x, 0), before = Object.values(h.chips).reduce((a, x) => a + x, 0), after = Object.values(h.end).reduce((a, x) => a + x, 0);
    assert.strictEqual(h.total.pot, put);
    assert.strictEqual(before, after);                         // no chip is made or lost in a hand
    assert.strictEqual(h.dead, h.n * h.ante);                  // every player's ante is in the pot
  }
  assert.deepStrictEqual(whole.notes, ["tournament 900300400: the summary has you 9th, and your last hand here leaves you chips: the last hands are missing"]);
});

test("a hand: the level with its ante, the order of play, the pot with the antes in it", () => {
  const h = TA.hands[0];
  assert.deepStrictEqual([h.level, h.sb, h.bb, h.ante, h.table, h.max, h.button, h.n], [11, 250, 500, 60, "12", 6, 5, 6]);
  assert.deepStrictEqual(h.play, [P.H, P.B, P.C, P.D, P.F, P.A]);               // from the seat after the big blind round to the blinds
  assert.deepStrictEqual([h.holding, h.cards.join(" ")], ["94o", "9c 4d"]);
  /* a short stack all-in for 4,040 over his ante and called by the big blind: 6 antes, the small blind, twice 4,040 */
  assert.strictEqual(h.total.pot, 6 * 60 + 250 + 4040 + 4040);
  assert.deepStrictEqual([h.end[P.C], h.end[P.A], h.end[P.H]], [8690, 9400 - 60 - 4040, 5940]);
  assert.deepStrictEqual(h.shown[P.C], ["As", "9s"]);
  /* five players: the names of the seats close up toward the blinds */
  const five = TA.hands[5];
  assert.strictEqual(five.n, 5);
  assert.deepStrictEqual(G.seatNames(5), ["HJ", "CO", "BTN", "SB", "BB"]);
  assert.strictEqual(H.spot(five).pos, "BB");
  /* a bet nobody matched in full comes back, and is no part of the pot */
  const walk = TA.hands[2];
  assert.strictEqual(walk.total.pot, 6 * 75 + 600 + 600);
  assert.strictEqual(walk.end[P.H] - walk.chips[P.H], 6 * 75 + 600 - 75);
});

test("what happened before each of your decisions", () => {
  const said = TA.hands.map((h) => { const s = H.spot(h); return s.decisions.map((d) => `${s.pos} ${H.before(s, d)}: ${d.did}`).join(" | "); });
  assert.deepStrictEqual(said, [
    "UTG first in: FOLD",
    "BB CO raised to 2bb: CALL",
    "SB first in: ALLIN",
    "BTN HJ raised to 2bb: FOLD",
    "UTG first in: ALLIN",
    "BB HJ and BTN all-in: FOLD",
    "SB CO raised to 2bb: FOLD",
    "BTN first in: RAISE | BTN you raised to 2bb, BB all-in: CALL",
    "CO HJ all-in: FOLD",
    "HJ UTG only called: ALLIN",
    "BB SB only called: CHECK",
    "SB UTG all-in: FOLD",
    "BB CO all-in: CALL",
    "SB first in: FOLD",
    "BTN first in: ALLIN",
  ]);
  /* stacks are whole stacks in big blinds in the order of play, and the ante is the level's */
  const s = H.spot(TA.hands[0]);
  assert.deepStrictEqual(s.stacks, [12, 30.5, 8.2, 44.6, 15.6, 18.8]);
  assert.ok(near(s.ante, 60 / 500));
  /* a raise of two fifths of the raiser's chips or more is his all-in; yours is your all-in */
  const nine = H.spot(TA.hands[8]).decisions[0], ten = H.spot(TA.hands[9]).decisions[0], thirteen = H.spot(TA.hands[12]).decisions[0];
  assert.ok(nine.left && nine.notes.some((x) => /all your chips or more: counted as all-in/.test(x)) && nine.notes.some((x) => /has still to answer it: left out/.test(x)));
  assert.ok(ten.notes.some((x) => /two fifths of your chips or more: counted as your all-in/.test(x)));
  assert.ok(thirteen.notes.some((x) => /two fifths of his chips or more: counted as all-in/.test(x)));
});

test("spots the page has no line for are said and not asked", () => {
  /* a raise and a re-raise before you */
  let r = dealt({acts: [["raise", P.A, 1400], ["raise", P.B, 4200], ["fold", P.C], ["fold", P.H], ["fold", P.D], ["fold", P.F], ["fold", P.A]]});
  assert.deepStrictEqual(r.problems, []);
  let d = H.spot(r.hand).decisions[0];
  assert.ok(d.line === null && /a raise and a re-raise before you/.test(d.why) && d.did === "FOLD");
  /* a raise far bigger than the page's sizes that commits nobody */
  r = dealt({acts: [["raise", P.A, 4200], ["fold", P.B], ["fold", P.C], ["fold", P.H], ["fold", P.D], ["fold", P.F]]});
  d = H.spot(r.hand).decisions[0];
  assert.ok(d.line === null && /a raise to 6bb, bigger than any the page has/.test(d.why));
  /* you only called, and a player raised */
  r = dealt({acts: [["fold", P.A], ["fold", P.B], ["fold", P.C], ["call", P.H], ["raise", P.D, 2800], ["fold", P.F], ["fold", P.A], ["fold", P.H]].filter((a, i) => i !== 6), button: 3});
  assert.deepStrictEqual(r.problems, []);
  const ds = H.spot(r.hand).decisions;
  assert.deepStrictEqual(ds.map((x) => x.line), ["open", null]);
  assert.ok(/you only called and a player raised/.test(ds[1].why));
  /* the others fold to your big blind: nothing to decide */
  r = dealt({button: 2, acts: [["fold", P.D], ["fold", P.F], ["fold", P.A], ["fold", P.B], ["fold", P.C]]});
  assert.deepStrictEqual(r.problems, []);
  assert.deepStrictEqual(H.spot(r.hand).decisions, []);
});

test("cards shown outside the showdown: by a player who had folded, and by a winner nobody called", () => {
  const twelve = TA.hands[11], fourteen = TA.hands[13];
  assert.deepStrictEqual(twelve.flashed.map((f) => [f.name, f.cards.join(" ")]), [[P.U, "3d 6h"]]);
  assert.ok(!twelve.shown[P.U] && Object.keys(twelve.shown).length === 2);
  assert.deepStrictEqual(fourteen.bared, [{name: P.S, cards: ["Ah"]}]);
  /* one card by a player who had neither folded nor taken the pot uncalled is not a line the reader knows */
  const bent = findings("daily-hyper-a.txt", swap(`${P.U}: shows [3d 6h] (a straight, Six to Two)`, `${P.S}: shows [9d] (a pair of Nines)`));
  assert.ok(bent.some((p) => /shows one card, and neither had folded nor took the pot uncalled/.test(p)), bent.join("\n"));
});

test("a file bent in one place is reported", () => {
  const cases = [
    ["an ante left out", swap(`${P.B}: posts the ante 60\r\n`, ""), /not one ante from every player/],
    ["an ante of another size", swap(`${P.B}: posts the ante 60`, `${P.B}: posts the ante 50`), /an ante of 50 that is neither the level's 60 nor the player's last chips/],
    ["a line never seen", swap(`${P.B}: folds`, `${P.B}: mucks`), /a line this reader has not seen/],
    ["a head line without an ante", swap("Level11(250/500(60))", "Level11(250/500)"), /not the first line of a tournament hand with an ante/],
    ["a pot that is off", swap("Total pot 8,690", "Total pot 8,700"), /the pot is said to be 8700, and 8690 was collected/],
    ["a call that does not match", swap(`${P.A}: calls 3,540`, `${P.A}: calls 3,500`), /a call of 3500 that does not match the bet of 4040/],
    ["a stack that does not follow", swap(`Seat 3: ${P.B} (15,190 in chips)`, `Seat 3: ${P.B} (15,290 in chips)`), /starts with 15290 chips, and the hand before left 15190/],
    ["a blind from the wrong seat", swap(`${P.F}: posts small blind 250`, `${P.D}: posts small blind 250`), /the blinds are not posted by the two seats after the button/],
    ["a winner's row of the wrong kind", swap(`Seat 2: Hero (small blind) collected (1,650)`, `Seat 2: Hero (small blind) won (1,650)`), /won the pot, without a flop: not seen in a real file/],
    ["something taken from the pot", swap("Total pot 8,690 | Rake 0", "Total pot 8,690 | Rake 10"), /something is taken from the pot/],
    ["a board that is not the one dealt", swap("Board [7h 2c 2d Js 5c]", "Board [7h 2c 2d Js 5d]"), /the board of the summary is not the one that was dealt/],
    ["the summary showing other cards", swap(`showed [As 9s] and won`, `showed [As 9h] and won`), /the summary and the play do not show the same cards/],
  ];
  for (const [what, change, want] of cases) {
    const got = findings("daily-hyper-a.txt", change);
    assert.ok(got.some((p) => want.test(p)), `${what}: ${got.join(" / ") || "no finding"}`);
  }
  /* a hand taken out: the chips of the next one do not follow */
  const blocks = text("daily-hyper-a.txt").split("\r\n\r\n");
  const without = H.gather([{name: "a.txt", text: blocks.filter((b, i) => i !== blocks.length - 3).join("\r\n\r\n")}, files(A_FILES)[1]]).problems;
  assert.ok(without.some((p) => /a hand is missing between them/.test(p)), without.join("\n"));
  /* the same hand twice */
  const twice = H.gather([{name: "a.txt", text: text("daily-hyper-a.txt") + blocks[0] + "\r\n\r\n"}, files(A_FILES)[1]]).problems;
  assert.ok(twice.some((p) => /the hand is there twice/.test(p)));
  assert.deepStrictEqual(H.gather([{name: "x.txt", text: "hello\r\n"}]).problems, ["x.txt: neither a hand history nor a tournament summary"]);
});

test("the summary, and the files of one tournament put together", () => {
  assert.deepStrictEqual([TA.summary.entries, TA.summary.place, TA.summary.prize, TA.summary.buyin, TA.summary.pool, TA.summary.reentries], [400, 37, 2.1, 1, 368, 0]);
  assert.deepStrictEqual([TB.summary.entries, TB.summary.place, TB.summary.reentries, TB.files, TB.entriesSeen], [250, 9, 1, 2, 2]);
  assert.ok(TA.out && !TB.out);
  /* a line of the summary that was never seen */
  const bent = H.gather(files(A_FILES, {"daily-hyper-a-summary.txt": swap("400 Players", "400 Entrants")})).problems;
  assert.ok(bent.some((p) => /in the summary, a line this reader has not seen/.test(p)) && bent.some((p) => /does not say how many players entered/.test(p)));
  /* the second file of a tournament alone: one entry seen, where the summary says a re-entry */
  const half = H.gather(files(["daily-hyper-b-2.txt", "daily-hyper-b-summary.txt"]));
  assert.deepStrictEqual(half.problems, []);
  assert.ok(half.notes.some((x) => /the summary says 1 re-entry, and the hands of 1 entry are here: a file is missing/.test(x)));
  /* no summary: said, and no fault */
  const alone = H.gather(files(["daily-hyper-a.txt"]));
  assert.deepStrictEqual(alone.problems, []);
  assert.ok(alone.notes.some((x) => /no summary: the entries and your place are not known/.test(x)));
  assert.throws(() => H.standing(alone.tournaments[0], {}), /how many players entered is not known/);
});

test("where the tournament stood: the players left, the average stack and the stage of every hand", () => {
  const st = H.standing(TA, {}), rows = TA.hands.map((h) => st.at(h));
  assert.deepStrictEqual([st.entries, st.paid, st.place, st.start, st.total, st.anchored], [400, 60, 37, 6000, 2400000, true]);
  /* at your last hand as many as your place; never more players left than a hand before; before the close as at it */
  assert.strictEqual(rows[14].left, 37);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].left <= rows[i - 1].left);
  assert.ok(rows[0].late && rows[3].late && !rows[4].late);
  assert.strictEqual(rows[0].left, rows[3].left);
  assert.ok(near(rows[0].left, st.alive * 400, 1) && st.alive >= 0.25 && st.alive <= 0.75);
  /* after the close the average stack is all the chips over the players left; before it, your table's */
  assert.ok(near(rows[14].avg, 2400000 / 37 / 4000, 0.06));
  assert.ok(near(rows[0].avg, (9400 + 6000 + 15250 + 4100 + 22300 + 7800) / 6 / 500, 0.06));
  assert.deepStrictEqual(rows.map((r) => r.stage), TA.hands.map((h, i) => G.stageOf(rows[i].left, 60, h.n)));
  assert.strictEqual(rows[14].stage, "money");
  /* what was taken is said: the entries, the places paid and where they come from, the players left */
  assert.ok(/^400 entries$/.test(st.took[0]) && /60 places paid \(15% of the entries/.test(st.took[1]) && /to 37 at your last hand/.test(st.took[2]));
  /* the lobby's number is taken when it is said, and the share alive too */
  const said = H.standing(TA, {paid: 45, alive: 0.5});
  assert.ok(said.paid === 45 && /45 places paid \(as said\)/.test(said.took[1]) && near(said.at(TA.hands[0]).left, 200, 1));
  /* a place that was paid cannot lie outside the paid places, and one that was not cannot lie inside */
  const paidLow = H.standing(Object.assign({}, TA, {summary: Object.assign({}, TA.summary, {place: 70})}), {});
  assert.ok(paidLow.paid === 70 && /at least 70 places paid/.test(paidLow.took[1]));
  const unpaid = H.standing(Object.assign({}, TA, {summary: Object.assign({}, TA.summary, {prize: 0})}), {});
  assert.ok(unpaid.paid === 36 && /at most 36 places paid/.test(unpaid.took[1]));
  /* the last hands missing: your place is no help, and the players left fall by the usual rate */
  const b = H.standing(TB, {});
  assert.ok(!b.anchored && /your last hands are not here/.test(b.took[2]));
  assert.ok(b.at(TB.hands[0]).late && b.at(TB.hands[0]).stage === "early");
});

test("a decision is asked of the coach at the table as it was, for the three kinds of player", () => {
  const {C, E} = H.coach(), st = H.standing(TA, {}), h = TA.hands[14], s = H.spot(h), d = s.decisions[0], at = st.at(h);
  const tour = {left: at.left, paid: at.paid, entries: at.entries, avg: at.avg}, ladder = Prize.ladder(st.entries, st.paid);
  const q = {stacks: s.stacks, seat: s.seat, ante: s.ante, tour, hand: s.hand, line: d.line, who: d.who, size: d.size};
  for (const kind of H.KINDS) {
    const got = H.ask(q, kind), prof = G.PROFILES[kind];
    const profiles = s.stacks.map((v, k) => (k === s.seat || kind === "std" ? null : prof.chips ? {bet: prof.bet, call: prof.call, chips: prof.chips} : {bet: prof.bet, call: prof.call}));
    const a = C.table({stacks: s.stacks, profiles, ante: s.ante, tour}).ask({hero: s.seat, line: "open"});
    while (!a.step(1000)) { /* until it is solved */ }
    const out = a.answer(), i = E.HAND_INDEX[s.hand];
    assert.strictEqual(got.play, out.code[i]);
    assert.ok(near(got.delta, out.delta[i], 1e-9));
  }
  /* a big blind's worth of prize money in buy-ins: before the money, the big blind over the starting stack,
     less the fee; in the money less, by what has been paid out already */
  const res = H.review(TA, {}), worth = (k) => res.rows[k].decisions[0].answers.std.buyins;
  assert.ok(near(worth(2), 600 / 6000 * 0.92, 1e-9), String(worth(2)));
  const still = ladder.slice(0, at.left).reduce((x, y) => x + y, 0) / ladder.reduce((x, y) => x + y, 0);
  assert.ok(still < 0.95 && near(worth(14), 4000 / 6000 * 0.92 * still, 1e-9), `${worth(14)} ${still}`);
});

test("what a play that is not the page's gave up", () => {
  const a = (play, delta, more) => Object.assign({play, delta, close: false, rule: false}, more);
  assert.deepStrictEqual(H.judge({did: "ALLIN", line: "open"}, a("ALLIN", 0.4)), {verdict: "same", cost: null});
  assert.deepStrictEqual(H.judge({did: "RAISE", line: "open"}, a("RAISE_CALL", 0.4)), {verdict: "same", cost: null});
  assert.deepStrictEqual(H.judge({did: "CALL", line: "limp"}, a("LIMP", -0.2)), {verdict: "same", cost: null});
  assert.deepStrictEqual(H.judge({did: "ALLIN", line: "open"}, a("FOLD", -0.3)), {verdict: "other", cost: 0.3});
  assert.deepStrictEqual(H.judge({did: "FOLD", line: "open"}, a("ALLIN", 0.25)), {verdict: "other", cost: 0.25});
  assert.deepStrictEqual(H.judge({did: "CALL", line: "allin"}, a("FOLD", -1.1)), {verdict: "other", cost: 1.1});
  assert.deepStrictEqual(H.judge({did: "FOLD", line: "allin"}, a("CALL", 0.7)), {verdict: "other", cost: 0.7});
  assert.deepStrictEqual(H.judge({did: "ALLIN", line: "limp"}, a("CHECK", -0.5)), {verdict: "other", cost: 0.5});
  /* a close hand is no mistake either way */
  assert.strictEqual(H.judge({did: "ALLIN", line: "open"}, a("FOLD", -0.02, {close: true})).verdict, "close");
  /* an all-in that earns where the page raises small is as good; one that loses gave up at least that */
  assert.strictEqual(H.judge({did: "ALLIN", line: "open"}, a("RAISE", 0.3)).verdict, "fine");
  assert.deepStrictEqual(H.judge({did: "ALLIN", line: "open"}, a("RAISE", -0.3)), {verdict: "other", cost: 0.3, why: "at least: the page raises small"});
  /* against an all-in there are two plays, in and out: a raise over it is the call, and so is the call the
     page makes as an all-in because players are still to act */
  assert.deepStrictEqual(H.judge({did: "RAISE", line: "re_allin"}, a("CALL", 2.8)), {verdict: "same", cost: null});
  assert.deepStrictEqual(H.judge({did: "CALL", line: "allin"}, a("ALLIN", 0.5)), {verdict: "same", cost: null});
  assert.deepStrictEqual(H.judge({did: "RAISE", line: "allin"}, a("FOLD", -0.6)), {verdict: "other", cost: 0.6});
  assert.deepStrictEqual(H.judge({did: "FOLD", line: "allin"}, a("ALLIN", 0.9)), {verdict: "other", cost: 0.9});
  assert.strictEqual(H.judge({did: "FOLD", line: "re_allin"}, a("CALL", 0.03, {close: true})).verdict, "close");
  /* small raises and calls of a raise are not priced, nor is anything the page answers by rule */
  assert.strictEqual(H.judge({did: "CALL", line: "raise"}, a("FOLD", -0.4)).cost, null);
  const ruled = H.judge({did: "ALLIN", line: "raise"}, a("FOLD", -2, {rule: true}));
  assert.ok(ruled.verdict === "other" && ruled.cost === null && /by rule/.test(ruled.why));
});

test("the review of a tournament: every decision with its answer, and the sums", () => {
  const res = H.review(TA, {}), shown = H.showReview(TA, res);
  assert.strictEqual(res.rows.length, 15);
  const all = [].concat(...res.rows.map((r) => r.decisions));
  assert.strictEqual(all.length, 16);
  assert.ok(all.every((d) => d.answers && d.answers.unknown && d.judge));
  assert.strictEqual(shown.sums.asked, 16);
  assert.strictEqual(shown.sums.same + shown.sums.close + shown.sums.fine + shown.sums.other, 16);
  /* queens folded to an all-in with five big blinds: the one priced mistake of the script, and the costliest.
     A player who had raised before the all-in had still to answer it and is left out of the question, so the
     spot is asked a second time with him all-in as well: queens go on either way, and the fold is priced by
     the smaller of the two numbers */
  const nine = res.rows[8].decisions[0];
  assert.ok(nine.did === "FOLD" && nine.answers.unknown.play === "CALL" && nine.judge.verdict === "other" && nine.judge.cost > 1.5);
  assert.deepStrictEqual(nine.leftOut, [0]);
  assert.ok(nine.hard && nine.hard.play === "CALL" && nine.judge.cost === Math.min(nine.answers.unknown.delta, nine.hard.delta) && /^at least: /.test(nine.judge.why));
  /* ... and where the two questions differ, neither play is a mistake.  The button raises, the small blind
     moves all-in with ten big blinds, you are in the big blind: ace-eight calls the small blind alone and
     folds with the button all-in as well, so its fold is not priced; tens go on either way, so theirs is */
  const between = (cards) => {
    const hand = Make.deal({id: "TM3", tournament: 3, name: "Daily Hyper $1", level: 13, at: 0, table: "1", button: 2, hero: P.H, cards,
                            seats: [[1, P.A, 20000], [2, P.B, 20000], [3, P.C, 7000], [4, P.H, 20000], [5, P.D, 20000], [6, P.F, 20000]],
                            acts: [["fold", P.D], ["fold", P.F], ["fold", P.A], ["raise", P.B, 1400], ["allin", P.C], ["fold", P.H], ["fold", P.B]]}, Date.UTC(2026, 10, 3, 22, 0, 0));
    const one = H.gather([{name: "between.txt", text: hand.text + "\n\n"}]);
    assert.deepStrictEqual(one.problems, []);
    const r = H.review(one.tournaments[0], {entries: 300});
    return {d: r.rows[0].decisions[0], sums: H.showReview(one.tournaments[0], r).sums};
  };
  const weak = between(["Ah", "8d"]), strong = between(["Th", "Td"]);
  assert.ok(weak.d.left && weak.d.answers.unknown.play === "CALL" && weak.d.hard.play === "FOLD" && weak.d.judge.verdict === "fine" && weak.d.judge.cost === null && /not priced/.test(weak.d.judge.why));
  assert.ok(weak.sums.fine === 1 && weak.sums.other === 0 && weak.sums.cost === 0);
  assert.ok(strong.d.hard.play === "CALL" && strong.d.judge.verdict === "other" && strong.d.judge.cost === Math.min(strong.d.answers.unknown.delta, strong.d.hard.delta) && strong.d.judge.cost > 3);
  assert.ok(/hand {3}9: QQ {3}CO/.test(shown.text.split("the costliest first")[1].split("\n")[1]), shown.text);
  assert.ok(/By kind of spot/.test(shown.text) && /By stage/.test(shown.text) && /taken: 400 entries; 60 places paid/.test(shown.text));
  /* heads-up the kinds are one */
  const hu = Make.deal({id: "TM2", tournament: 2, name: "Daily Hyper $1", level: 20, at: 0, table: "1", button: 1, hero: P.H, cards: ["Qc", "5d"],
                        seats: [[1, P.H, 60000], [2, P.A, 48000]], acts: [["allin", P.H], ["fold", P.A]]}, Date.UTC(2026, 10, 3, 22, 0, 0));
  const g = H.gather([{name: "hu.txt", text: hu.text + "\n\n"}]);
  assert.deepStrictEqual(g.problems, []);
  const one = H.review(g.tournaments[0], {entries: 300, place: 2}).rows[0].decisions[0];
  assert.ok(one.answers.unknown && one.answers.std === one.answers.unknown && one.answers.chips === one.answers.unknown);
});

test("the other players: the first thing each did, beside a solid player and one who plays for chips", () => {
  const spots = H.fieldSpots(TA, {}, null);
  assert.strictEqual(spots.length, 30);
  for (const x of spots) {
    assert.ok(x.n >= 3 && ["open", "allin"].includes(x.line) && ["IN", "OUT", "OTHER"].includes(x.did), JSON.stringify(x));
    assert.ok(x.solid.width > 0 && x.solid.width <= 1 && x.chips.width > 0 && x.chips.width <= 1);
    assert.strictEqual(x.cards === null, x.solid.plays === null);
    assert.ok(x.did !== "OTHER" || x.line === "open");
  }
  /* the first hand: the cutoff moved in first with 8bb and showed A9s, a hand of the solved range, in its better half */
  const first = spots[0];
  assert.ok(first.no === 1 && first.pos === "CO" && first.line === "open" && first.did === "IN" && first.cards === "A9s" && first.solid.plays && first.solid.at > 0 && first.solid.at < 0.5);
  /* a call the game for chips makes and the solved game does not: eights on the button against an all-in */
  const eights = spots.find((x) => x.cards === "88");
  assert.ok(eights.did === "IN" && eights.line === "allin" && !eights.solid.plays && eights.chips.plays && eights.solid.at > 1);
  /* the widths are the coach's own: asked directly at the table as it was, with the prizes and for chips alone */
  const hands = TA.hands.filter((h) => h.hero), stand = H.standing(TA, {});
  for (const x of [spots[3], spots[7], spots[14]]) {
    const h = hands[x.no - 1], name = h.play.find((nm) => H.spot(h, nm).pos === x.pos), sp = H.spot(h, name), d = sp.decisions[0], at = stand.at(h);
    const q = {stacks: sp.stacks, seat: sp.seat, ante: sp.ante, hand: "AA", line: d.line, who: d.who, tour: {left: at.left, paid: at.paid, entries: at.entries, avg: at.avg}};
    const solid = H.ask(q, "std").share, chips = H.ask(Object.assign({}, q, {tour: undefined}), "std").share;
    assert.ok(near(solid.allin + solid.call, x.solid.width, 1e-9) && near(chips.allin + chips.call, x.chips.width, 1e-9), JSON.stringify([x, solid, chips]));
  }
  /* the tournament of two short files has no such spot */
  assert.strictEqual(H.fieldSpots(TB, {}, null).length, 0);
  /* the sums: ten all-ins faced, called twice, where a solid player calls one hand in ten and one who plays for
     chips three in ten: half of the way from the one to the other */
  const made = (did, solid, chips) => ({did, solid: {width: solid}, chips: {width: chips}});
  const t = H.tally(Array.from({length: 10}, (_, i) => made(i < 2 ? "IN" : "OUT", 0.1, 0.3)));
  assert.ok(t.times === 10 && t.inn === 2 && near(t.solid, 1) && near(t.chips, 3) && near(t.share, 0.5) && near(t.error, Math.sqrt(10 * 0.16 * 0.84) / 2));
  assert.strictEqual(H.tally([made("OUT", 0.2, 0.2)]).share, null);
  const w = H.widthOf(Array.from({length: 10}, (_, i) => made(i < 3 ? "IN" : i === 3 ? "OTHER" : "OUT", 0.3, 0.4)));
  assert.ok(w.inn === 3 && w.other === 1 && near(w.solid, 3) && near(w.ratio, 1) && near(w.error, Math.sqrt(10 * 0.21) / 3));
  assert.strictEqual(H.widthOf([]), null);
  const shown = H.showField([spots, []]);
  assert.ok(/Facing an all-in +times +called +solid players +players for chips/.test(shown) && /All +20 +5 +3\.3 +4\.2/.test(shown), shown);
  assert.ok(/First in, all-in or fold/.test(shown) && /All +10 +3 +3\.9 +1/.test(shown) && /Too few all-ins faced/.test(shown) && /1 for chips alone \(88\)/.test(shown) && /30 spots counted/.test(shown), shown);
});

test("the clock: hands a minute by the players at the table, and no gap over a move to another table", () => {
  const p = H.pace([TA]);
  const six = p.gaps.get(6), five = p.gaps.get(5);
  /* hands that follow at the same table within four minutes, by the players of the first of the two: 1-2, 2-3, 3-4,
     5-6, 9-10, 11-12 and 13-14 with six, 7-8 and 14-15 with five; a move to another table or a longer wait is no gap */
  assert.deepStrictEqual([six.k, five.k], [7, 2]);
  assert.strictEqual(six.sec, 45 + 95 + 50 + 50 + 50 + 50 + 45);
  assert.ok(!Array.from(p.gaps.values()).some((g) => g.sec / g.k > 240));
  const text2 = H.showPace([TA]);
  assert.ok(/level 11 {2}250\/500\(60\)/.test(text2) && /6 players: /.test(text2));
});

test("the command", () => {
  const run = (...args) => spawnSync(process.execPath, [TOOL, ...args], {encoding: "utf8"});
  const paths = A_FILES.concat(B_FILES).map((n) => path.join(DIR, n));
  const ok = run("check", ...paths);
  assert.strictEqual(ok.status, 0, ok.stderr);
  assert.ok(/19 hands read, every line one the reader has seen, every chip accounted for\./.test(ok.stdout));
  const hands = run("hands", paths[0], paths[1]);
  assert.ok(hands.status === 0 && /^ {2}15 .* BTN +[\d.]+bb {2}KTs {2}first in: all-in {2}-> out/m.test(hands.stdout), hands.stdout);
  assert.strictEqual(run("pace", paths[0]).status, 0);
  assert.strictEqual(run().status, 2);
  assert.strictEqual(run("sum", paths[0]).status, 2);
  assert.strictEqual(run("review", paths[0], "--paid").status, 2);
  const none = run("review", paths[0]);                       // no summary and no --entries
  assert.ok(none.status === 1 && /how many players entered is not known/.test(none.stderr));
});

console.log(`${done.length} tests passed`);
