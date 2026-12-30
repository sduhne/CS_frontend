#!/usr/bin/env node
// The files the tests of tools/hyper_history.js read: two small tournaments made by hand, written in the line
// forms of GGPoker's own hand histories and tournament summaries (the forms of 208 hands of two real Daily
// Hypers; those files stay out of the repository).  Nothing here was played: the players, the numbers, the
// cards and the days are invented.  This file deals the hands of the scripts below and writes what GGPoker
// would have written; the reader then has to find every chip again.
//
//   node tests/hyper/make.js            writes tests/hyper/*.txt
const fs = require("fs");
const path = require("path");
const LEVELS = require(path.join(__dirname, "..", "..", "guide", "hyper", "coach.js")).LEVELS;

const money = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, ",");
const two = (x) => String(x).padStart(2, "0");

/* One hand as GGPoker writes it.  spec: {id, tournament, name, level, at (seconds after the start), table,
   button, seats: [[seat, player, chips]], hero, cards, acts, board, shows: {player: [c, c, "the hand's name"]},
   win: player or [[player, chips]], bare: {player: [cards]} (shown by the winner nobody called, in his row
   only), flash: [[player, [cards], "name"]] (shown by a player who had folded)}
   acts: ["fold", p] ["check", p] ["call", p] ["raise", p, to] ["allin", p] ["bet", p, chips] "flop" "turn" "river"
   -> {text, end: {player: chips}} */
function deal(spec, start) {
  const [sbAmt, bbAmt, anteAmt] = LEVELS[spec.level - 1], out = [];
  const when = new Date(start + spec.at * 1000);
  const stamp = `${when.getUTCFullYear()}/${two(when.getUTCMonth() + 1)}/${two(when.getUTCDate())} ${two(when.getUTCHours())}:${two(when.getUTCMinutes())}:${two(when.getUTCSeconds())}`;
  out.push(`Poker Hand #${spec.id}: Tournament #${spec.tournament}, ${spec.name} Hold'em No Limit - Level${spec.level}(${money(sbAmt)}/${money(bbAmt)}(${money(anteAmt)})) - ${stamp}`);
  out.push(`Table '${spec.table}' 6-max Seat #${spec.button} is the button`);
  const seats = spec.seats.slice().sort((a, b) => a[0] - b[0]), n = seats.length;
  const chips = {}, put = {}, bet = {}, folded = {}, foldedOn = {};
  for (const [seat, p, c] of seats) { out.push(`Seat ${seat}: ${p} (${money(c)} in chips)`); chips[p] = c; put[p] = 0; bet[p] = 0; }
  const nums = seats.map((s) => s[0]), after = nums.filter((s) => s > spec.button).concat(nums.filter((s) => s <= spec.button));
  const order = n === 2 ? [after[1], after[0]] : after.slice(2).concat(after.slice(0, 2));
  const play = order.map((seat) => seats.find((s) => s[0] === seat)[1]);
  const left = (p) => chips[p] - put[p];
  for (const p of play) { const a = Math.min(anteAmt, left(p)); put[p] += a; out.push(`${p}: posts the ante ${money(a)}`); }
  const sb = play[n - 2], bb = play[n - 1];
  let a = Math.min(sbAmt, left(sb)); put[sb] += a; bet[sb] += a; out.push(`${sb}: posts small blind ${money(a)}`);
  a = Math.min(bbAmt, left(bb)); put[bb] += a; bet[bb] += a; out.push(`${bb}: posts big blind ${money(a)}`);
  out.push("*** HOLE CARDS ***");
  for (const [, p] of seats) out.push(p === spec.hero ? `Dealt to ${p} [${spec.cards.join(" ")}]` : `Dealt to ${p} `);
  const board = spec.board || [];
  let pre = true, street = "", dealt = [], showed = false;
  const top = () => Math.max.apply(null, Object.values(bet));
  const live = () => play.filter((p) => !folded[p]);
  /* a bet nobody matched in full comes back */
  const back = () => {
    const sorted = play.map((p) => [bet[p], folded[p] ? null : p]).sort((x, y) => y[0] - x[0]);
    if (sorted[0][1] && sorted[0][0] > sorted[1][0]) { const d = sorted[0][0] - sorted[1][0], p = sorted[0][1]; out.push(`Uncalled bet (${money(d)}) returned to ${p}`); put[p] -= d; bet[p] -= d; }
  };
  /* nobody is left to bet: the cards are turned over before the rest of the board, and no hand is named yet */
  const allIn = () => live().length > 1 && live().filter((p) => left(p) > 0).length <= 1;
  const turnOver = () => { if (!showed && spec.shows && allIn()) { for (const p of live()) out.push(`${p}: shows [${spec.shows[p][0]} ${spec.shows[p][1]}]`); showed = true; } };
  const next = (name) => {
    back(); turnOver();
    for (const p of play) bet[p] = 0;
    pre = false; street = name;
    if (name === "flop") { dealt = board.slice(0, 3); out.push(`*** FLOP *** [${dealt.join(" ")}]`); }
    if (name === "turn") { out.push(`*** TURN *** [${board.slice(0, 3).join(" ")}] [${board[3]}]`); dealt = board.slice(0, 4); }
    if (name === "river") { out.push(`*** RIVER *** [${board.slice(0, 4).join(" ")}] [${board[4]}]`); dealt = board.slice(0, 5); }
  };
  for (const act of spec.acts) {
    if (typeof act === "string") { next(act); continue; }
    const [verb, p, amount] = act, faced = pre ? Math.max(top(), bbAmt) : top();
    if (verb === "fold") { folded[p] = true; foldedOn[p] = street; out.push(`${p}: folds`); }
    else if (verb === "check") out.push(`${p}: checks`);
    else if (verb === "call") { const c = Math.min(faced - bet[p], left(p)); put[p] += c; bet[p] += c; out.push(`${p}: calls ${money(c)}${left(p) === 0 ? " and is all-in" : ""}`); }
    else if (verb === "bet") { put[p] += amount; bet[p] = amount; out.push(`${p}: bets ${money(amount)}${left(p) === 0 ? " and is all-in" : ""}`); }
    else if (verb === "raise" || verb === "allin") {
      const to = verb === "allin" ? bet[p] + left(p) : amount;
      if (to <= faced) { const c = to - bet[p]; put[p] += c; bet[p] = to; out.push(`${p}: calls ${money(c)} and is all-in`); }
      else { put[p] += to - bet[p]; bet[p] = to; out.push(`${p}: raises ${money(to - faced)} to ${money(to)}${left(p) === 0 ? " and is all-in" : ""}`); }
    } else throw new Error("an act the dealer does not know: " + verb);
  }
  /* the end of the hand: an all-in that was called has the rest of the board dealt; a hand that was bet to the
     river is shown with its name */
  const ends = live();
  if (ends.length > 1 && spec.shows && allIn() && dealt.length < 5) { for (const name of ["flop", "turn", "river"].slice(dealt.length ? dealt.length - 2 : 0)) next(name); }
  else { back(); if (ends.length > 1 && spec.shows && !showed) for (const p of ends) out.push(`${p}: shows [${spec.shows[p][0]} ${spec.shows[p][1]}] (${spec.shows[p][2]})`); }
  for (const [p, cards, nameOf] of spec.flash || []) out.push(`${p}: shows [${cards.join(" ")}] (${nameOf})`);
  out.push("*** SHOWDOWN ***");
  const pot = Object.values(put).reduce((x, y) => x + y, 0), won = {};
  const wins = Array.isArray(spec.win) ? spec.win : [[spec.win || ends[0], pot]];
  if (wins.reduce((x, w) => x + w[1], 0) !== pot) throw new Error(`hand ${spec.id}: the pot is ${pot}, and ${wins.reduce((x, w) => x + w[1], 0)} is handed out`);
  for (const [p, c] of wins) { won[p] = (won[p] || 0) + c; out.push(`${p} collected ${money(c)} from pot`); }
  out.push("*** SUMMARY ***");
  out.push(`Total pot ${money(pot)} | Rake 0 | Jackpot 0 | Bingo 0 | Fortune 0 | Tax 0`);
  if (dealt.length) out.push(`Board [${dealt.join(" ")}]`);
  const STREET = {"": "before Flop", flop: "on the Flop", turn: "on the Turn", river: "on the River"};
  for (const [seat, p] of seats) {
    const roles = (seat === spec.button ? " (button)" : "") + (p === sb ? " (small blind)" : p === bb ? " (big blind)" : "");
    let tail;
    if (folded[p]) tail = ` folded ${STREET[foldedOn[p]]}`;
    else if (ends.length > 1 && spec.shows) tail = ` showed [${spec.shows[p][0]} ${spec.shows[p][1]}] and ${won[p] ? `won (${money(won[p])})` : "lost"} with ${spec.shows[p][2]}`;
    else if (spec.bare && spec.bare[p]) tail = ` showed [${spec.bare[p].join(" ")}] and won (${money(won[p])})`;
    else tail = ` ${dealt.length ? "won" : "collected"} (${money(won[p])})`;
    out.push(`Seat ${seat}: ${p}${roles}${tail}`);
  }
  const end = {};
  for (const p of play) end[p] = chips[p] - put[p] + (won[p] || 0);
  return {text: out.join("\n"), end};
}

/* a tournament: the hands of the script in the order they are played, each player carrying his chips on */
function tournament(t) {
  const start = Date.UTC(t.day[0], t.day[1] - 1, t.day[2], t.day[3], t.day[4], 0), stacks = {}, texts = [];
  t.hands.forEach((h, i) => {
    for (const [, p, c] of h.seats) if (c != null) stacks[p] = c;
    const spec = Object.assign({}, h, {id: `TM${t.first + i * 37}`, tournament: t.number, name: t.name, seats: h.seats.map(([seat, p]) => [seat, p, stacks[p]])});
    const r = deal(spec, start);
    Object.assign(stacks, r.end);
    texts.push({file: h.file || 0, text: r.text, end: r.end});
  });
  return {texts, stacks};
}
/* a file has the newest hand first, an empty line between two hands and \r\n at the end of a line */
const fileOf = (texts, k) => texts.filter((x) => x.file === k).map((x) => x.text).reverse().join("\n\n") + "\n\n";
const crlf = (text) => text.replace(/\n/g, "\r\n");

const H = "Hero";
const A = "a1c4e7f2", B = "b20d91aa", C = "c3ee5b07", D = "d41f6c38", F = "f5a07d49";
const J = "0a6b1e5c", K = "17c2d83f", L = "28d3fa41", M = "39e4ab52", N = "4af5bc63", P = "5b06cd74";
const Q = "6c17de85", R = "7d28ef96", S = "8e39f0a7", T = "9f4a01b8", U = "a05b12c9", V = "b16c23da";

/* ---------- the first tournament: 14 hands at three tables, out in the last hand ---------- */
function scriptA() {
  const six = [[1, A], [2, H], [3, B], [4, C], [5, D], [6, F]];
  return {number: 900100200, name: "Daily Hyper $1", day: [2026, 11, 3, 20, 45], first: 9001002001, hands: [
    /* level 11, a table of six: you come in with a fresh stack.  A short stack moves all-in and is called */
    {level: 11, at: 1810, table: "12", button: 5, seats: [[1, A, 9400], [2, H, 6000], [3, B, 15250], [4, C, 4100], [5, D, 22300], [6, F, 7800]], hero: H, cards: ["9c", "4d"],
     acts: [["fold", H], ["fold", B], ["allin", C], ["fold", D], ["fold", F], ["call", A]], board: ["7h", "2c", "2d", "Js", "5c"],
     shows: {[C]: ["As", "9s", "a pair of Twos"], [A]: ["Kd", "Qd", "a pair of Twos"]}, win: C},
    /* a raise, you call in the big blind, and the hand is bet to the river */
    {level: 11, at: 1855, table: "12", button: 6, seats: six, hero: H, cards: ["Qh", "7h"],
     acts: [["fold", B], ["fold", C], ["raise", D, 1000], ["fold", F], ["fold", A], ["call", H], "flop", ["check", H], ["bet", D, 900], ["call", H], "turn", ["check", H], ["check", D], "river", ["check", H], ["check", D]],
     board: ["Qs", "8d", "3c", "2h", "Kc"], shows: {[H]: ["Qh", "7h", "a pair of Queens"], [D]: ["Ah", "Jc", "Ace high"]}, win: H},
    /* level 12: the small blind first in, all-in, and nobody calls */
    {level: 12, at: 1950, table: "12", button: 1, seats: six, hero: H, cards: ["Ad", "5d"],
     acts: [["fold", C], ["fold", D], ["fold", F], ["fold", A], ["allin", H], ["fold", B]]},
    /* a raise and a caller; the raiser takes it on the flop */
    {level: 12, at: 2000, table: "12", button: 2, seats: six, hero: H, cards: ["Ks", "Jd"],
     acts: [["fold", D], ["raise", F, 1200], ["fold", A], ["fold", H], ["fold", B], ["call", C], "flop", ["check", C], ["bet", F, 1300], ["fold", C]], board: ["Jc", "6s", "2d"]},
    /* level 13, late registration is over: another table.  You move all-in first, a shorter stack calls and goes out */
    {level: 13, at: 2140, table: "31", button: 1, seats: [[1, J, 30500], [2, K, 12250], [3, L, 36900], [4, H], [5, M, 18800], [6, N, 8200]], hero: H, cards: ["7c", "7d"],
     acts: [["allin", H], ["fold", M], ["call", N], ["fold", J], ["fold", K], ["fold", L]], board: ["Kh", "9s", "4c", "7s", "2h"],
     shows: {[H]: ["7c", "7d", "three of a kind, Sevens"], [N]: ["Ah", "Kd", "a pair of Kings"]}, win: H},
    /* five players: two all-ins before your big blind; the shorter one wins, the other gets the rest back */
    {level: 13, at: 2190, table: "31", button: 2, seats: [[1, J], [2, K], [3, L], [4, H], [5, M]], hero: H, cards: ["Jh", "Tc"],
     acts: [["allin", M], ["fold", J], ["allin", K], ["fold", L], ["fold", H]], board: ["Qc", "Qd", "5h", "9d", "3s"],
     shows: {[M]: ["Ac", "Td", "a pair of Queens"], [K]: ["8s", "8h", "two pair, Queens and Eights"]}, win: K},
    /* level 15: a raise before your small blind, and you fold */
    {level: 15, at: 2530, table: "31", button: 3, seats: [[1, J], [2, K], [3, L], [4, H], [5, M]], hero: H, cards: ["9d", "8d"],
     acts: [["fold", J], ["raise", K, 2000], ["fold", L], ["fold", H], ["fold", M]]},
    /* a new player sits down; you raise small on the button, he moves all-in behind you, you call and lose */
    {level: 15, at: 2580, table: "31", button: 4, seats: [[1, J], [2, K], [3, L], [4, H], [5, M], [6, P, 9000]], hero: H, cards: ["Ah", "Qh"],
     acts: [["fold", J], ["fold", K], ["fold", L], ["raise", H, 2000], ["fold", M], ["allin", P], ["call", H]], board: ["Td", "6c", "2s", "Qd", "9h"],
     shows: {[H]: ["Ah", "Qh", "a pair of Queens"], [P]: ["Kc", "Kh", "a pair of Kings"]}, win: P},
    /* level 17: a raise and a re-raise before you: the page has no such spot */
    {level: 17, at: 2900, table: "31", button: 5, seats: [[1, J], [2, K], [3, L], [4, H], [5, M], [6, P]], hero: H, cards: ["Qd", "Qs"],
     acts: [["raise", K, 3200], ["raise", L, 9600], ["fold", H], ["fold", M], ["fold", P], ["fold", J], ["fold", K]]},
    /* a player only called before you; your raise is most of your chips, and nobody calls */
    {level: 17, at: 2950, table: "31", button: 6, seats: [[1, J], [2, K], [3, L], [4, H], [5, M], [6, P]], hero: H, cards: ["Kd", "Kc"],
     acts: [["call", L], ["raise", H, 5600], ["fold", M], ["fold", P], ["fold", J], ["fold", K], ["fold", L]]},
    /* level 19, the last table you sat at: the small blind only calls and you check; he bets the flop */
    {level: 19, at: 3260, table: "5", button: 1, seats: [[1, Q, 71000], [2, R, 38500], [3, H], [4, S, 52000], [5, T, 24750], [6, U, 96000]], hero: H, cards: ["8s", "3h"],
     acts: [["fold", S], ["fold", T], ["fold", U], ["fold", Q], ["call", R], ["check", H], "flop", ["bet", R, 2500], ["fold", H]], board: ["Ac", "Jd", "4s"]},
    /* an all-in and a call behind your small blind; a player who had folded shows his cards when the board is out */
    {level: 19, at: 3310, table: "5", button: 2, seats: [[1, Q], [2, R], [3, H], [4, S], [5, T], [6, U]], hero: H, cards: ["6c", "2s"],
     acts: [["allin", T], ["fold", U], ["fold", Q], ["fold", R], ["fold", H], ["call", S]], board: ["2d", "4d", "Kc", "5s", "Td"],
     shows: {[T]: ["Kh", "4h", "two pair, Kings and Fours"], [S]: ["9d", "9c", "a pair of Nines"]}, win: T, flash: [[U, ["3d", "6h"], "a straight, Six to Two"]]},
    /* level 21: a raise that is most of the raiser's chips (an all-in in all but name); you call in the big blind,
       the rest goes in on the flop, and he goes out */
    {level: 21, at: 3620, table: "5", button: 1, seats: [[1, Q], [2, R], [3, H], [4, S], [5, T], [6, V, 8000]], hero: H, cards: ["Ac", "8c"],
     acts: [["fold", S], ["fold", T], ["raise", V, 7000], ["fold", Q], ["fold", R], ["call", H], "flop", ["check", H], ["allin", V], ["call", H]], board: ["8h", "5c", "2d", "Jc", "3s"],
     shows: {[H]: ["Ac", "8c", "a pair of Eights"], [V]: ["Kd", "Qs", "King high"]}, win: H},
    /* five players, a walk: the big blind shows one card nobody asked for */
    {level: 21, at: 3665, table: "5", button: 2, seats: [[1, Q], [2, R], [3, H], [4, S], [5, T]], hero: H, cards: ["9h", "3c"],
     acts: [["fold", T], ["fold", Q], ["fold", R], ["fold", H]], bare: {[S]: ["Ah"]}},
    /* level 22, your last hand: all-in from the button, the big blind calls */
    {level: 22, at: 3800, table: "5", button: 3, seats: [[1, Q], [2, R], [3, H], [4, S], [5, T]], hero: H, cards: ["Kd", "Td"],
     acts: [["fold", Q], ["fold", R], ["allin", H], ["fold", S], ["call", T]], board: ["Ah", "7c", "7s", "4d", "2c"],
     shows: {[H]: ["Kd", "Td", "a pair of Sevens"], [T]: ["Ad", "6s", "two pair, Aces and Sevens"]}, win: T},
  ]};
}

/* ---------- the second tournament: out, in again, and the last hands not there; two files ---------- */
function scriptB() {
  return {number: 900300400, name: "Daily Hyper $2", day: [2026, 11, 5, 18, 45], first: 9003004001, hands: [
    {file: 0, level: 2, at: 200, table: "8", button: 6, seats: [[1, H, 6000], [2, A, 6000], [3, B, 5870], [4, C, 11300], [5, D, 6000], [6, F, 6000]], hero: H, cards: ["Tc", "Td"],
     acts: [["fold", B], ["raise", C, 300], ["fold", D], ["fold", F], ["raise", H, 900], ["fold", A], ["call", C], "flop", ["bet", H, 1100], ["fold", C]], board: ["9h", "5d", "2c"]},
    {file: 0, level: 3, at: 400, table: "8", button: 1, seats: [[1, H], [2, A], [3, B], [4, C], [5, D], [6, F]], hero: H, cards: ["Ad", "Kh"],
     acts: [["raise", C, 350], ["fold", D], ["fold", F], ["raise", H, 1100], ["fold", A], ["fold", B], ["allin", C], ["call", H]], board: ["Qs", "8c", "3d", "3h", "Jd"],
     shows: {[C]: ["Qd", "Qh", "a full house, Queens full of Threes"], [H]: ["Ad", "Kh", "a pair of Threes"]}, win: C},
    /* in again with a fresh stack, at another table of five */
    {file: 1, level: 5, at: 880, table: "22", button: 3, seats: [[1, J, 11200], [2, K, 6000], [3, L, 3350], [4, H, 6000], [5, M, 7400]], hero: H, cards: ["Js", "Jc"],
     acts: [["fold", J], ["raise", K, 400], ["fold", L], ["raise", H, 1300], ["fold", M], ["fold", K]]},
    {file: 1, level: 5, at: 930, table: "22", button: 4, seats: [[1, J], [2, K], [3, L], [4, H], [5, M]], hero: H, cards: ["5h", "4h"],
     acts: [["fold", K], ["fold", L], ["raise", H, 400], ["fold", M], ["call", J], "flop", ["check", J], ["check", H], "turn", ["bet", J, 500], ["fold", H]], board: ["Kc", "Td", "2s", "9c"]},
  ]};
}

function build() {
  const out = {}, first = scriptA(), second = scriptB(), a = tournament(first), b = tournament(second);
  const summary = (t, lines) => crlf([`Tournament #${t.number}, ${t.name}, Hold'em No Limit`].concat(lines, ["", "", ""]).join("\n"));
  out["daily-hyper-a.txt"] = crlf(fileOf(a.texts, 0));
  out["daily-hyper-a-summary.txt"] = summary(first, ["Buy-in: $0.92+$0.08", "400 Players", "Total Prize Pool: $368", "Tournament started 2026/11/03 20:45:00 ", "37th : Hero, $2.1", "You finished the tournament in 37th place.", "You received a total of $2.1."]);
  out["daily-hyper-b-1.txt"] = crlf(fileOf(b.texts, 0));
  out["daily-hyper-b-2.txt"] = crlf(fileOf(b.texts, 1));
  out["daily-hyper-b-summary.txt"] = summary(second, ["Buy-in: $1.84+$0.16", "250 Players", "Total Prize Pool: $460", "Tournament started 2026/11/05 18:45:00 ", "9th : Hero, $9.8", "You finished the tournament in 9th place.", "You made 1 re-entries and received a total of $9.8."]);
  return {out, a, b};
}

if (require.main === module) { const r = build(); for (const [name, text] of Object.entries(r.out)) { fs.writeFileSync(path.join(__dirname, name), text); console.log(name, text.length, "bytes"); } }
module.exports = {deal, tournament, build, scriptA, scriptB, PLAYERS: {H, A, B, C, D, F, J, K, L, M, N, P, Q, R, S, T, U, V}};
