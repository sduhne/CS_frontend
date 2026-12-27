// Whole games of Spin & Gold 6-max, played out with real cards: what a way of playing wins.
//
//   node tools/spin6_sim.js check                                   # the cards, the pots and the prizes, tested
//   node tools/spin6_sim.js run --wheel x4 --field chips --hero icm --games 400 --out DIR/x4_chips
//   node tools/spin6_sim.js run --wheel x4 --field station --hero icm,reply --games 400 --out DIR/x4_station
//   node tools/spin6_sim.js bank --wheel x4 --field icm --at 4 --games 800 --out DIR/bank_x4_icm_4
//   node tools/spin6_sim.js run --bank DIR/bank_x4_icm_4 --hero next:0.4,next:0.8 --reps 4 --out DIR/x4_next
//   node tools/spin6_sim.js sum DIR/x4_next                         # the table; works while a run is going
//   (every run and bank takes --shard k/m, to share the games among m processes, and --seed; a run that was
//   stopped is carried on with --resume 1: the games already in its file are kept and the rest are played)
//
// The game is the one the page solves (guide/six/engine.js): every player moves all-in or folds.  A hand is dealt
// from a deck, the pots and side pots are settled with the cards, the blinds go up by the clock the page uses
// (coach.js: a timed level is so many hands, more with fewer players) and a player who is out is paid by
// GGPoker's rule (of two out in one hand the one who had more chips finishes higher).  The button moves to the
// next player still in.
//
// Ways of playing (a seat's policy):
//   icm       the page's answer: the solved game with the prizes; a hand moves in where that gains
//   chips     the same game solved for chips alone (one prize): the three-player habit
//   next:T    icm that counts the next hand's blinds: the player who posts the big blind next is taken to lose
//             the share T of it (nextWorth below)
//   seat      icm that counts what the next seat is worth (seatWorth below): values under trial, read from the
//             file named in SPIN6_SEATS; seat:0.5 counts half of them
//   tight, station, wild, passive   a kind of player of the page: the solved ranges made narrower or wider
//   reply     the page's best reply to the kinds of the other seats (what the page answers with them set)
//   vs:chips  the best reply, for the prizes, to players who hold the ranges of the game solved for chips: the
//             page's answer with every other player set to "For chips"
//   unknown   the same against players who do so three times in ten (vs:chips:0.3): the page's answer against
//             players of whom nothing is known, the kind every player starts as
//
// A unit is one game (or one saved table of a bank, replayed --reps times with fresh cards).  It is played once
// with every seat playing --field, and then once more for every seat and every --hero policy with that one seat
// playing the policy, from the same shuffles.  What is kept is the seat's prize money in both and the
// difference; averaged over the six seats that is what the policy is worth to a player in one game, in buy-ins.
// The pairing takes most of the luck of the cards out of it.  Solved tables are shared between the plays of a
// unit while they are at the same table, so a policy that seldom differs costs little.
//
// --bank: the games are played with the field's policy until --at players are left, and the tables saved.  A run
// from a bank asks what a policy is worth when it is played from there on: it costs a fraction of whole games,
// because tables of six take most of the time.
"use strict";
const fs = require("fs"), path = require("path");
const six = process.env.SPIN6_DIR || path.join(__dirname, "..", "guide", "six");      // SPIN6_DIR: another copy of the page's solver
const Spin6 = require(path.join(six, "engine.js")), Coach = require(path.join(six, "coach.js"));
const E = Spin6.create(require(path.join(six, "eq.js")), require(path.join(six, "three.js")));
const NH = 169, RANKS = "23456789TJQKA", GAMES = Coach.GAMES, KINDS = Coach.PROFILES;
/* the big blind of each level: GGPoker's 26 (its own table of August 2022; the network's page shows the same
   today).  The games in the playbook were played before the levels after 150/300 were known, with a steeper
   guess there (200/400, 250/500, 300/600, 400/800 ...): few games get that far, since all the chips of a x4
   or x6 game are six big blinds at 150/300. */
const BLINDS = [20, 30, 40, 60, 80, 100, 120, 150, 180, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200, 1500, 1800, 2000, 2500, 3000];
const GROWTH = 1.28;                      // a level against the one before, as the page's clock takes it

/* ---------- cards ---------- */
function rng(seed) {                      // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function mix(a, b) {                      // two numbers into one seed
  let h = (a ^ 0x9E3779B9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0;
  h = (h + Math.imul(b | 0, 0x27D4EB2F)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
/* a card is rank * 4 + suit, rank 0 the deuce; CLASS: the two cards' hand among the 169 */
const CLASS = new Int16Array(52 * 52);
for (let a = 0; a < 52; a++) for (let b = 0; b < 52; b++) {
  if (a === b) continue;
  const ra = a >> 2, rb = b >> 2, hi = Math.max(ra, rb), lo = Math.min(ra, rb);
  CLASS[a * 52 + b] = E.HAND_INDEX[hi === lo ? RANKS[hi] + RANKS[lo] : RANKS[hi] + RANKS[lo] + ((a & 3) === (b & 3) ? "s" : "o")];
}
/* the best five of seven cards, as a number: the bigger the better */
const cnt = new Int8Array(13), suitN = new Int8Array(4), suitMask = new Int32Array(4);
function straightTop(mask) {              // the top rank of a straight in a set of ranks, or -1
  for (let top = 12; top >= 4; top--) if (((mask >> (top - 4)) & 31) === 31) return top;
  return (mask & 0x100F) === 0x100F ? 3 : -1;       // A-2-3-4-5
}
function eval7(cards) {
  cnt.fill(0); suitN.fill(0); suitMask.fill(0);
  let all = 0;
  for (let k = 0; k < 7; k++) { const c = cards[k], r = c >> 2, s = c & 3; cnt[r]++; suitN[s]++; suitMask[s] |= 1 << r; all |= 1 << r; }
  for (let s = 0; s < 4; s++) if (suitN[s] >= 5) {
    const st = straightTop(suitMask[s]);
    if (st >= 0) return 8e10 + st;
    let v = 0, left = 5;
    for (let r = 12; r >= 0 && left; r--) if ((suitMask[s] >> r) & 1) { v = v * 13 + r; left--; }
    return 5e10 + v;
  }
  let four = -1, three = -1, three2 = -1, pair = -1, pair2 = -1;
  for (let r = 12; r >= 0; r--) {
    if (cnt[r] === 4) four = r;
    else if (cnt[r] === 3) { if (three < 0) three = r; else if (three2 < 0) three2 = r; }
    else if (cnt[r] === 2) { if (pair < 0) pair = r; else if (pair2 < 0) pair2 = r; }
  }
  const kick = (skipA, skipB, count) => { let v = 0, left = count; for (let r = 12; r >= 0 && left; r--) if (cnt[r] && r !== skipA && r !== skipB) { v = v * 13 + r; left--; } return v; };
  if (four >= 0) return 7e10 + four * 13 + kick(four, -1, 1);
  if (three >= 0 && (three2 >= 0 || pair >= 0)) return 6e10 + three * 13 + Math.max(three2, pair);
  const st = straightTop(all);
  if (st >= 0) return 4e10 + st;
  if (three >= 0) return 3e10 + three * 169 + kick(three, -1, 2);
  if (pair >= 0 && pair2 >= 0) return 2e10 + pair * 169 + pair2 * 13 + kick(pair, pair2, 1);
  if (pair >= 0) return 1e10 + pair * 2197 + kick(pair, -1, 3);
  return kick(-1, -1, 5);
}

/* ---------- ways of playing ---------- */
/* how far player i of n (in the order of play) sits to the left of the button: the engine's count */
const leftOf = (i, n) => (n === 2 ? (i === 1 ? 0 : 1) : (i - (n - 2) + n) % n);
/* What the stacks are worth after a hand when the next hand's blinds are counted.  Of the players still in, the
   one who posts the big blind next loses the share tax of what he posts, the small blind half that share of
   his; the players who post nothing get it, in proportion to their chips.  Then the prizes, as always.
   Heads-up nothing is counted: the two take turns.  grow: the next hand's blinds against this hand's. */
function nextWorth(st, prizes, grow, tax) {
  const n = st.length, t = new Float64Array(n), left = st.map((_, i) => leftOf(i, n)), btn = n === 2 ? 0 : n - 3;
  return (final, out) => {
    let alive = 0;
    for (let k = 0; k < n; k++) { t[k] = final[k]; if (final[k] > 1e-9) alive++; }
    if (alive >= 3) {
      const after = (k) => { do { k = (k + 1) % n; } while (!(final[k] > 1e-9)); return k; };
      const sbSeat = after(after(btn)), bbSeat = after(sbSeat);     // the button moves on one player, then the blinds
      const bb = tax * Math.min(t[bbSeat], grow), sb = 0.5 * tax * Math.min(t[sbSeat], 0.5 * grow);
      let rest = 0;
      for (let k = 0; k < n; k++) if (k !== bbSeat && k !== sbSeat) rest += t[k];
      if (rest > 0) {
        for (let k = 0; k < n; k++) if (k !== bbSeat && k !== sbSeat) t[k] += (bb + sb) * t[k] / rest;
        t[bbSeat] -= bb; t[sbSeat] -= sb;
      }
    }
    return E.prizeValues(t, st, prizes, left, out);
  };
}
/* What a seat is worth before it posts.  seats[m][i]: at a table of m players, what seat i (in the order of play:
   first to act ... button, small blind, big blind) is worth over its chips, in big blinds: the big blind is
   about to pay, the button about to take.  After a hand the button moves on; every player still in has his next
   seat's worth added to his stack (in the next hand's blinds; a stack shorter than a blind in proportion; never
   under a fifth of the stack; the chips in play kept), and then the prizes are counted.  Heads-up nothing is
   added: the two take turns. */
function seatAdjust(stacks, seatOf, Hm, blind, t) {
  let total = 0, sum = 0;
  for (let k = 0; k < stacks.length; k++) {
    if (!(stacks[k] > 1e-9)) { t[k] = 0; continue; }
    t[k] = Math.max(0.2 * stacks[k], stacks[k] + Hm[seatOf[k]] * Math.min(blind, stacks[k]));
    total += stacks[k]; sum += t[k];
  }
  if (sum > 0) for (let k = 0; k < stacks.length; k++) t[k] *= total / sum;
  return t;
}
function seatWorth(st, prizes, wheel, seats, strength) {
  const n = st.length, lefts = st.map((_, i) => leftOf(i, n)), btn = n === 2 ? 0 : n - 3, t = new Float64Array(n), seatOf = new Int8Array(n), scaled = {};
  for (const m of Object.keys(seats)) scaled[m] = seats[m].map((x) => x * strength);
  return (final, out) => {
    let m = 0;
    for (let k = 0; k < n; k++) if (final[k] > 1e-9) m++;
    if (m < 3 || !scaled[m]) return E.prizeValues(final, st, prizes, lefts, out);
    const after = (k) => { do { k = (k + 1) % n; } while (!(final[k] > 1e-9)); return k; };
    let k = after(btn);                                   // the new button: seat m - 3 of the next hand
    for (let j = 0; j < m; j++) { seatOf[k] = (m - 3 + j) % m; k = after(k); }
    seatAdjust(final, seatOf, scaled[m], 1 + (GROWTH - 1) / Coach.handsALevel(wheel, m), t);
    return E.prizeValues(t, st, prizes, lefts, out);
  };
}
let SEATS = null;                         // the seat values under trial: {wheel or "all": {players: [by seat]}}
const seatsFor = (wheel) => {
  if (!SEATS) { if (!process.env.SPIN6_SEATS) throw new Error("the seat policy reads its values from the file named in SPIN6_SEATS"); SEATS = JSON.parse(fs.readFileSync(process.env.SPIN6_SEATS, "utf8")); }
  return SEATS[wheel] || SEATS.all || SEATS;
};
const policies = new Map();
function policy(name) {
  let p = policies.get(name);
  if (p) return p;
  const icm = (st, pr) => ({stacks: st, prizes: pr});
  if (name === "icm") p = {key: "icm", spec: icm};
  else if (name === "chips") p = {key: "chips", spec: (st, pr, n) => (n === 2 ? icm(st, pr) : {stacks: st, prizes: [1]})};
  else if (/^next:[0-9.]+$/.test(name)) {
    const tax = +name.slice(5);
    p = {key: name, spec: (st, pr, n, wheel) => (n === 2 || tax === 0 ? icm(st, pr) : {stacks: st, prizes: pr, worth: nextWorth(st, pr, 1 + (GROWTH - 1) / Coach.handsALevel(wheel, n), tax)})};
  } else if (/^seat(:[0-9.]+)?$/.test(name)) {
    const strength = name.length > 4 ? +name.slice(5) : 1;
    p = {key: name, seat: true, spec: (st, pr, n, wheel) => (n === 2 || strength === 0 ? icm(st, pr) : {stacks: st, prizes: pr, worth: seatWorth(st, pr, wheel, seatsFor(wheel), strength)})};
  } else if (KINDS[name] && !KINDS[name].chips && name !== "std") p = {key: "icm", kind: KINDS[name], spec: icm};
  else if (name === "reply") p = {key: "icm", reply: true, spec: icm};
  else if (name === "unknown") p = {key: "icm", vs: "chips", share: KINDS.unknown.chips, spec: icm};
  else if (/^vs:chips(:[0-9.]+)?$/.test(name)) p = {key: "icm", vs: "chips", share: name.length > 8 ? +name.slice(9) : 1, spec: icm};
  else throw new Error("no such way of playing: " + name);
  /* heads-up both players have the second prize and take the blinds in turn: every policy but a kind of player
     plays the page's answer there, and shares its solved table */
  p.keyAt = (n) => (n === 2 ? "icm" : p.key);
  p.name = name;
  policies.set(name, p);
  return p;
}
/* the solved game, as the page solves it (coach.js, Table.run and advance), or with a fixed number of passes */
let PASSES = 0;
function solveFor(p, st, pr, n, wheel) {
  const run = E.begin(p.spec(st, pr, n, wheel), {}), want = PASSES || (n >= 5 ? 70 : 90);
  while (run.passes < want) { run.step(1); if (!PASSES && run.passes > 25 && run.moved < 4e-4) break; }
  return run.finish();
}

/* A solved table in which every player but one holds the ranges of another solution of the same table (the same
   stacks and blinds, so the same decisions), or holds them that share of the time: what the page does for the
   kinds "For chips" and "Unknown" (engine.js, Solution.against). */
function borrow(sol, from, keep, share) {
  return sol.against(Array.from({length: sol.T.n}, (_, k) => (k === keep ? null : {from, share})));
}

/* ---------- one hand ---------- */
function fresh(wheel, seed, players) {
  const g = GAMES[wheel], n = players || 6;
  return {wheel, chips: Array.from({length: 6}, (_, s) => (s < n ? g.chips : 0)), paid: new Array(6).fill(0), luck: new Array(6).fill(0),
          button: Math.floor(rng(mix(seed, 99991))() * n), minutes: 0, levelHands: 0, level: 0, hand: 0, players: n};
}
const clone = (S) => Object.assign({}, S, {chips: S.chips.slice(), paid: S.paid.slice(), luck: S.luck.slice()});
const left = (S) => { let n = 0; for (const c of S.chips) if (c > 0) n++; return n; };
const deck = new Int8Array(52), seven = new Int8Array(7), Dbuf = new Float64Array(NH);
const luckDeck = new Int8Array(40), luckV = new Float64Array(6), luckOut = new Float64Array(6), luckSum = new Float64Array(6);
let LUCK_BOARDS = 200;
/* S: the game, changed in place.  names: the policy of each seat.  memo: {map, states} shared by the plays of a
   unit; base: this play is the one the others are compared with (its tables are kept for them). */
function playHand(S, names, seed, memo, base, tally) {
  const g = GAMES[S.wheel], alive = [];
  for (let s = 0; s < 6; s++) if (S.chips[s] > 0) alive.push(s);
  const n = alive.length, bbChips = BLINDS[Math.min(S.level, BLINDS.length - 1)];
  /* the order of play: first to act ... button, small blind, big blind; heads-up the button is the small blind */
  const at = alive.indexOf(S.button), order = [];
  if (at < 0) throw new Error("the button is on a seat that is out");
  if (n === 2) order.push(alive[at], alive[(at + 1) % 2]);
  else for (let k = 0; k < n; k++) order.push(alive[(at + 3 + k) % n]);
  const before = order.map((s) => S.chips[s]), st = before.map((c) => c / bbChips), pr = g.prizes.slice(0, Math.min(n, g.prizes.length));
  const pol = order.map((s) => policy(names[s]));
  /* tables solved once for all the plays of the unit that come to the same table */
  const stateKey = bbChips + "|" + before.join(",");
  let store = memo.map;
  if (base) memo.states.add(stateKey);
  else if (!memo.states.has(stateKey)) store = new Map();          // this play has left the others: nothing to share
  const solOf = (p) => {
    const key = p.keyAt(n) + "|" + stateKey;
    let s = store.get(key);
    if (!s) { s = solveFor(p, st, pr, n, S.wheel); store.set(key, s); if (tally) tally.solves++; }
    return s;
  };
  const kinds = pol.map((p) => p.kind || null), shapeKey = "shape|" + pol.map((p) => (p.kind ? p.name : "-")).join(",") + "|" + stateKey;
  const shapedOf = (sol) => {
    if (!kinds.some(Boolean)) return sol;
    let s = store.get(shapeKey);
    if (!s) { s = sol.against(kinds); store.set(shapeKey, s); }
    return s;
  };
  /* the solved table with every player's ranges but player i's taken from another solution of the same table */
  const borrowedOf = (sol, i, from, share) => {
    const key = "vs|" + from + "|" + share + "|" + i + "|" + stateKey;
    let s = store.get(key);
    if (!s) { s = borrow(sol, solOf(policy(from)), i, share); store.set(key, s); }
    return s;
  };
  /* the cards: by seat, so that a seat holds the same cards in every play of a unit */
  const r = rng(seed);
  for (let k = 0; k < 52; k++) deck[k] = k;
  for (let k = 51; k > 0; k--) { const j = Math.floor(r() * (k + 1)), x = deck[k]; deck[k] = deck[j]; deck[j] = x; }
  const coin = [r(), r(), r(), r(), r(), r()];
  /* the blinds, and who is all-in by posting his */
  const post = new Array(n).fill(0);
  post[n - 2] = Math.min(before[n - 2], bbChips / 2); post[n - 1] = Math.min(before[n - 1], bbChips);
  let start = 0;
  if (before[n - 2] <= bbChips / 2) start |= 1 << (n - 2);
  if (before[n - 1] <= bbChips) start |= 1 << (n - 1);
  let mask = start;
  for (let i = 0; i < n; i++) {
    if ((start >> i) & 1) continue;
    if (i === n - 1 && mask === 0) continue;                        // the big blind, nobody in
    const seat = order[i], p = pol[i], sol = solOf(p), id = sol.id(i, mask);
    if (sol.T.start !== start) throw new Error("the solver and the game disagree on who is all-in by posting");
    if (!sol.R[id]) throw new Error(`no decision for player ${i} of ${n} facing ${mask}`);
    const h = CLASS[deck[2 * seat] * 52 + deck[2 * seat + 1]];
    let goes;
    if (p.kind) goes = coin[seat] < shapedOf(sol).R[id][h];
    else if (p.reply) goes = shapedOf(sol).delta(i, mask, Dbuf)[h] > 0;
    else if (p.vs) goes = borrowedOf(sol, i, p.vs, p.share).delta(i, mask, Dbuf)[h] > 0;
    else goes = sol.D[id][h] > 0;
    if (goes) mask |= 1 << i;
    if (tally) { tally.dec[seat]++; if (goes) tally.in[seat]++; }
  }
  /* settle it, in chips */
  const fin = before.slice();
  if (mask === 0) { fin[n - 2] -= post[n - 2]; fin[n - 1] += post[n - 2]; }
  else {
    const mem = [];
    for (let k = 0; k < n; k++) if ((mask >> k) & 1) mem.push(k);
    const levels = Array.from(new Set(mem.map((k) => before[k]))).sort((a, b) => a - b), top = levels[levels.length - 1];
    const contrib = before.map((v, k) => ((mask >> k) & 1 ? v : post[k]));
    const score = new Array(n).fill(-1);
    /* who gets what with these five cards on the board: into to */
    const settle = (board, at0, to) => {
      for (let k = 0; k < n; k++) to[k] = before[k] - Math.min(contrib[k], top);
      if (mem.length > 1) {
        for (let k = 0; k < 5; k++) seven[k] = board[at0 + k];
        for (const k of mem) { seven[5] = deck[2 * order[k]]; seven[6] = deck[2 * order[k] + 1]; score[k] = eval7(seven); }
      }
      let prev = 0;
      for (const L of levels) {
        let pot = 0;
        for (let k = 0; k < n; k++) pot += Math.min(contrib[k], L) - Math.min(contrib[k], prev);
        let best = -1, winners = [];
        for (const k of mem) { if (before[k] < L) continue; if (score[k] > best) { best = score[k]; winners = [k]; } else if (score[k] === best) winners.push(k); }
        /* a pot that does not divide: the odd chips go to the winners nearest the button's left */
        if (winners.length > 1) winners.sort((a, b) => leftOf(a, n) - leftOf(b, n));
        const share = Math.floor(pot / winners.length);
        let odd = pot - share * winners.length;
        for (const k of winners) { to[k] += share + (odd > 0 ? 1 : 0); odd--; }
        prev = L;
      }
    };
    settle(deck, 12, fin);
    /* The luck of the board, for the report: what the stacks are worth by the prizes after this board, less
       the same over boards drawn afresh from the cards nobody holds.  Its mean is nothing whatever the players
       do, so a result with it taken off is as true as the result itself, and steadier. */
    if (mem.length > 1 && LUCK_BOARDS) {
      const r2 = rng(mix(seed, 0x5bd1e995)), rest = luckDeck, tmp = new Array(n).fill(0), lefts = order.map((_, k) => leftOf(k, n));
      for (let k = 0; k < 40; k++) rest[k] = deck[12 + k];
      E.prizeValues(fin, before, pr, lefts, luckV);
      for (let k = 0; k < n; k++) luckSum[k] = 0;
      for (let b = 0; b < LUCK_BOARDS; b++) {
        for (let k = 0; k < 5; k++) { const q = k + Math.floor(r2() * (40 - k)), c = rest[k]; rest[k] = rest[q]; rest[q] = c; }
        settle(rest, 0, tmp);
        E.prizeValues(tmp, before, pr, lefts, luckOut);
        for (let k = 0; k < n; k++) luckSum[k] += luckOut[k];
      }
      for (let k = 0; k < n; k++) S.luck[order[k]] += luckV[k] - luckSum[k] / LUCK_BOARDS;
    }
  }
  let sumBefore = 0, sumAfter = 0;
  for (let k = 0; k < n; k++) { sumBefore += before[k]; sumAfter += fin[k]; }
  if (sumBefore !== sumAfter) throw new Error(`chips are not kept: ${sumBefore} before the hand, ${sumAfter} after`);
  /* who is out: of several, the one who had more chips finishes higher; with the same chips, the one nearer the
     button's left */
  const out = [];
  for (let k = 0; k < n; k++) { S.chips[order[k]] = fin[k]; if (fin[k] === 0) out.push(k); }
  out.sort((a, b) => before[a] - before[b] || leftOf(b, n) - leftOf(a, n));       // the worst place first
  let place = n;
  for (const k of out) { S.paid[order[k]] = g.prizes[place - 1] || 0; place--; }
  const still = alive.filter((s) => S.chips[s] > 0);
  if (still.length === 1) S.paid[still[0]] = g.prizes[0];
  else { let b = S.button; do { b = (b + 1) % 6; } while (!(S.chips[b] > 0)); S.button = b; }
  S.hand++;
  if (g.hands) { S.levelHands++; if (S.levelHands >= g.hands) { S.level++; S.levelHands = 0; } }
  else { S.minutes += 1 / (1.5 + 0.35 * (6 - n)); S.level = Math.floor(S.minutes / g.minutes + 1e-9); }
  return {n, mask, start, order, fin};
}
/* play on until the game is over, or until stopAt players or fewer are left */
function playOn(S, names, seedBase, memo, base, tally, stopAt) {
  for (;;) {
    const n = left(S);
    if (n <= 1 || (stopAt && n <= stopAt)) return S;
    playHand(S, names, mix(seedBase, S.hand), memo, base, tally);
  }
}

/* ---------- a unit ---------- */
/* u: {id, state}.  cfg: {field: [6 names], heroes: [policy names], seats: "all" or [seat], reps}.
   Returns what each hero policy is worth to a player in one game: g[j], buy-ins. */
function runUnit(u, cfg) {
  const P = cfg.heroes.length, g = new Array(P).fill(0), raw = new Array(P).fill(0), div = new Array(P).fill(0);
  const seats = cfg.seats === "all" ? [0, 1, 2, 3, 4, 5].filter((s) => u.state.chips[s] > 0) : cfg.seats.filter((s) => u.state.chips[s] > 0);
  const tally = {solves: 0, dec: new Array(6).fill(0), in: new Array(6).fill(0)}, tallyB = {solves: 0, dec: new Array(6).fill(0), in: new Array(6).fill(0)};
  let baseSum = 0, hands = 0, arms = 0, decA = 0, inA = 0;
  const decB = new Array(P).fill(0), inB = new Array(P).fill(0);
  for (let rep = 0; rep < cfg.reps; rep++) {
    const seedBase = mix(u.id, rep + 17), memo = {map: new Map(), states: new Set()};
    const A = playOn(clone(u.state), cfg.field, seedBase, memo, true, tally);
    hands += A.hand - u.state.hand;
    for (const x of seats) {
      baseSum += A.paid[x];
      for (let j = 0; j < P; j++) {
        if (cfg.heroes[j] === cfg.field[x]) continue;
        const names = cfg.field.slice();
        names[x] = cfg.heroes[j];
        tallyB.dec.fill(0); tallyB.in.fill(0);
        const B = playOn(clone(u.state), names, seedBase, memo, false, tallyB);
        g[j] += (B.paid[x] - B.luck[x]) - (A.paid[x] - A.luck[x]);
        raw[j] += B.paid[x] - A.paid[x];
        if (B.chips.join() !== A.chips.join() || B.paid.join() !== A.paid.join() || B.hand !== A.hand) div[j]++;
        decB[j] += tallyB.dec[x]; inB[j] += tallyB.in[x];
        arms++;
      }
    }
  }
  for (const x of seats) { decA += tally.dec[x]; inA += tally.in[x]; }
  const per = cfg.reps * (cfg.seats === "all" ? 6 : 1), plays = cfg.reps * seats.length;
  return {id: u.id, n: left(u.state), reps: cfg.reps, seats: seats.length, g: g.map((v) => v / per), raw: raw.map((v) => v / per), div: div.map((v) => v / Math.max(1, plays)),
          base: baseSum / per, hands: hands / cfg.reps, solves: tally.solves + tallyB.solves, arms,
          inA: decA ? inA / decA : 0, inB: inB.map((v, j) => (decB[j] ? v / decB[j] : 0))};
}

/* ---------- the command line ---------- */
function parse(argv, defaults) {
  const a = Object.assign({}, defaults);
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith("--") || !(k.slice(2) in a)) throw new Error("unknown argument " + k);
    const v = argv[++i];
    a[k.slice(2)] = /^-?[0-9.]+$/.test(v) ? +v : v;
  }
  return a;
}
const shardOf = (a) => { if (!a.shard) return [0, 1]; const [k, m] = String(a.shard).split("/").map(Number); return [k, m]; };
const fieldOf = (text) => { const f = String(text).split(","); if (f.length === 1) return new Array(6).fill(f[0]); if (f.length !== 6) throw new Error("--field takes one policy or six"); return f; };

function cmdBank(argv) {
  const a = parse(argv, {wheel: "x4", field: "icm", at: 4, games: 200, seed: 1, shard: null, out: null, passes: 0});
  if (!a.out) throw new Error("--out FILE");
  PASSES = a.passes;
  const [k, m] = shardOf(a), file = `${a.out}.${k}.jsonl`, field = fieldOf(a.field), t0 = Date.now();
  fs.writeFileSync(file, "");
  let kept = 0;
  for (let gme = k; gme < a.games; gme += m) {
    const id = mix(a.seed, gme), S = fresh(a.wheel, id);
    playOn(S, field, id, {map: new Map(), states: new Set()}, true, null, a.at);
    if (left(S) >= 2) { fs.appendFileSync(file, JSON.stringify({id: mix(id, 4242), wheel: a.wheel, field: a.field, at: a.at, state: S}) + "\n"); kept++; }
  }
  console.log(`${kept} tables of ${a.at} players or fewer -> ${file} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}

function cmdRun(argv) {
  const a = parse(argv, {wheel: "x4", field: "icm", hero: "icm", games: 0, seed: 1, shard: null, out: null, bank: null, reps: 1, seats: "all", passes: 0, players: 6, resume: 0});
  if (!a.bank && !a.games) throw new Error("--games N, or --bank FILE");
  if (!a.out) throw new Error("--out FILE");
  PASSES = a.passes;
  const [k, m] = shardOf(a), file = `${a.out}.${k}.jsonl`, t0 = Date.now();
  let units = [], field = fieldOf(a.field), wheel = a.wheel, at = a.players;
  if (a.bank) {
    const dir = path.dirname(a.bank), stem = path.basename(a.bank) + ".";
    const lines = fs.readdirSync(dir).filter((f) => f.startsWith(stem) && f.endsWith(".jsonl")).sort()
      .flatMap((f) => fs.readFileSync(path.join(dir, f), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)));
    if (!lines.length) throw new Error("no tables in " + a.bank);
    wheel = lines[0].wheel; field = fieldOf(lines[0].field); at = lines[0].at;
    units = (a.games ? lines.slice(0, a.games) : lines).filter((_, i) => i % m === k);
  } else for (let gme = k; gme < a.games; gme += m) { const id = mix(a.seed, gme); units.push({id, state: fresh(wheel, id, a.players)}); }
  const heroes = String(a.hero).split(","), seats = a.seats === "all" ? "all" : String(a.seats).split(",").map(Number);
  const tag = [wheel, field.every((f) => f === field[0]) ? field[0] : field.join("+"), "from " + at, a.passes ? a.passes + " passes" : "page"].join(" | ");
  heroes.forEach(policy); field.forEach(policy);
  /* --resume: the games already in the file stay (a line cut short by the stop is dropped) and are not played again */
  const kept = [], have = new Set(), was = a.resume && fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (was != null)
    for (const line of was.split("\n").filter(Boolean)) {
      let r = null; try { r = JSON.parse(line); } catch (e) { continue; }
      if (r.tag !== tag || r.heroes.join(",") !== heroes.join(",") || r.reps !== a.reps) throw new Error("--resume: " + file + " holds another run (" + r.tag + " | " + r.heroes.join(",") + ")");
      kept.push(line); have.add(r.id);
    }
  const whole = kept.map((l) => l + "\n").join("");
  if (was !== whole) { fs.writeFileSync(file + ".tmp", whole); fs.renameSync(file + ".tmp", file); }     // a file that is whole is left alone: a summary may be reading it
  let done = 0;
  for (const u of units) {
    if (have.has(u.id)) continue;
    const res = runUnit(u, {field, heroes, seats, reps: a.reps});
    res.tag = tag; res.heroes = heroes; res.wheel = wheel;
    fs.appendFileSync(file, JSON.stringify(res) + "\n");
    done++;
  }
  console.log(`${done} units -> ${file}${kept.length ? ", " + kept.length + " kept" : ""} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}

function cmdSum(argv) {
  const groups = new Map();
  for (const stemPath of argv) {
    const dir = path.dirname(stemPath), stem = path.basename(stemPath) + ".";
    for (const f of fs.readdirSync(dir).filter((x) => x.startsWith(stem) && x.endsWith(".jsonl")).sort())
      for (const line of fs.readFileSync(path.join(dir, f), "utf8").split("\n").filter(Boolean)) {
        const r = JSON.parse(line), key = r.tag + " | " + r.heroes.join(",");
        if (!r.g) continue;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      }
  }
  const stat = (xs) => { const n = xs.length, mean = xs.reduce((x, y) => x + y, 0) / n; let v = 0; for (const x of xs) v += (x - mean) * (x - mean); return {mean, se: n > 1 ? Math.sqrt(v / (n - 1) / n) : NaN}; };
  const out = [];
  for (const [key, rows] of groups) {
    const heroes = rows[0].heroes, pool = GAMES[rows[0].wheel].prizes.reduce((x, y) => x + y, 0);
    console.log(`\n${key}: ${rows.length} units, ${(rows.reduce((x, r) => x + r.hands, 0) / rows.length).toFixed(1)} hands a play, ` +
                `the field's players get ${stat(rows.map((r) => r.base)).mean.toFixed(3)} buy-ins a game (even: ${(pool / 6).toFixed(3)})`);
    heroes.forEach((h, j) => {
      const s = stat(rows.map((r) => r.g[j])), plain = stat(rows.map((r) => r.raw[j]));
      console.log(`  ${h.padEnd(10)} ${s.mean >= 0 ? "+" : ""}${(100 * s.mean).toFixed(2)} ± ${(100 * s.se).toFixed(2)} % of a buy-in a game (as it fell: ${plain.mean >= 0 ? "+" : ""}${(100 * plain.mean).toFixed(2)} ± ${(100 * plain.se).toFixed(2)})   ` +
                  `(another game in ${(100 * stat(rows.map((r) => r.div[j])).mean).toFixed(0)}% of plays; moves in ${(100 * stat(rows.map((r) => r.inB[j])).mean).toFixed(1)}% for the field's ${(100 * stat(rows.map((r) => r.inA)).mean).toFixed(1)}%)`);
      out.push({key, hero: h, mean: s.mean, se: s.se, units: rows.length});
    });
    for (let i = 0; i < heroes.length; i++) for (let j = i + 1; j < heroes.length; j++) {
      const s = stat(rows.map((r) => r.g[j] - r.g[i]));
      console.log(`  ${heroes[j]} against ${heroes[i]}: ${s.mean >= 0 ? "+" : ""}${(100 * s.mean).toFixed(2)} ± ${(100 * s.se).toFixed(2)}`);
    }
  }
  return out;
}

/* ---------- checks ---------- */
function cmdCheck() {
  const assert = require("assert");
  /* 0. the levels are the page's */
  assert.deepStrictEqual(BLINDS, Coach.BLINDS, "the simulator's blind levels are the coach's");
  const card = (t) => RANKS.indexOf(t[0]) * 4 + "cdhs".indexOf(t[1]), hand = (text) => Int8Array.from(text.split(" ").map(card));
  /* 1. the nine kinds of hand, in order, and the kickers */
  const ladder = ["2c 3d 5h 7s 9c Jd Kh", "2c 2d 5h 7s 9c Jd Kh", "2c 2d 5h 5s 9c Jd Kh", "2c 2d 2h 7s 9c Jd Kh", "2c 3d 4h 5s 9c Jd Ah",
                  "2c 4c 5c 7c 9c Jd Kh", "2c 2d 2h 7s 7c Jd Kh", "2c 2d 2h 2s 9c Jd Kh", "2c 3c 4c 5c 6c Jd Kh"].map((t) => eval7(hand(t)));
  for (let k = 1; k < ladder.length; k++) assert(ladder[k] > ladder[k - 1], "hand " + k + " beats the one before");
  assert(eval7(hand("Ac 2d 3h 4s 5c 9d Kh")) < eval7(hand("2c 3d 4h 5s 6c 9d Kh")), "the wheel is the lowest straight");
  assert(eval7(hand("Ac Kd 7h 7s 2c 3d 9h")) > eval7(hand("Qc Kd 7h 7s 2c 3d 9h")), "a pair's kicker");
  assert.strictEqual(eval7(hand("Ac Kd 7h 7s 2c 2d 9h")), eval7(hand("Ah Kc 7h 7s 2c 2d 9h")), "two pair with the same kicker tie");
  assert(eval7(hand("Ac Ad 7h 7s 2c 2d Kh")) > eval7(hand("Ac Ad 7h 7s 2c 2d Qh")), "three pairs: the best two and the top card left");
  assert(eval7(hand("Ac Ad Ah 7s 7c 7d Kh")) > eval7(hand("Kc Kd Kh As Ac 7d 7h")), "two sets make the bigger full house");
  /* 2. against a slow evaluator that tries all 21 fives */
  const five = (c) => {
    const rs = c.map((x) => x >> 2).sort((a, b) => b - a), flush = c.every((x) => (x & 3) === (c[0] & 3));
    const counts = new Map(); rs.forEach((x) => counts.set(x, (counts.get(x) || 0) + 1));
    const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]), shape = groups.map((x) => x[1]).join("");
    let top = -1;
    if (groups.length === 5) { if (rs[0] - rs[4] === 4) top = rs[0]; else if (rs[0] === 12 && rs[1] === 3) top = 3; }
    const cat = top >= 0 && flush ? 8 : shape === "41" ? 7 : shape === "32" ? 6 : flush ? 5 : top >= 0 ? 4 : shape === "311" ? 3 : shape === "221" ? 2 : shape === "2111" ? 1 : 0;
    let v = cat;
    const ranks = top >= 0 ? [top, 0, 0, 0, 0] : groups.map((x) => x[0]).concat([0, 0, 0, 0]).slice(0, 5);
    for (const x of ranks) v = v * 13 + x;
    return v;
  };
  const slow = (c) => { let best = -1; for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) { const v = five(Array.from(c).filter((_, k) => k !== a && k !== b)); if (v > best) best = v; } return best; };
  const r = rng(12345), d = new Int8Array(52);
  let compared = 0;
  for (let t = 0; t < 8000; t++) {
    for (let k = 0; k < 52; k++) d[k] = k;
    for (let k = 51; k > 42; k--) { const j = Math.floor(r() * (k + 1)), x = d[k]; d[k] = d[j]; d[j] = x; }
    const a = Int8Array.from([d[51], d[50], d[49], d[48], d[47], d[46], d[45]]), b = Int8Array.from([d[51], d[50], d[49], d[48], d[47], d[44], d[43]]);
    assert.strictEqual(Math.sign(eval7(a) - eval7(b)), Math.sign(slow(a) - slow(b)), "the two evaluators rank " + Array.from(a) + " and " + Array.from(b) + " alike");
    compared++;
  }
  /* 3. hand against hand, dealt: the engine's table of equities */
  const combos = (h) => { const list = []; for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) if (CLASS[a * 52 + b] === h) list.push([a, b]); return list; };
  for (const [x, y] of [["AA", "KK"], ["AKs", "QQ"], ["72o", "AKo"], ["JTs", "22"], ["A5s", "K9o"], ["T9o", "T9s"]]) {
    const hx = E.HAND_INDEX[x], hy = E.HAND_INDEX[y], cx = combos(hx), cy = combos(hy), deals = 20000;
    let win = 0;
    for (let t = 0; t < deals; t++) {
      let a, b;
      do { a = cx[Math.floor(r() * cx.length)]; b = cy[Math.floor(r() * cy.length)]; } while (a[0] === b[0] || a[0] === b[1] || a[1] === b[0] || a[1] === b[1]);
      let m = 0;
      for (let k = 0; k < 52; k++) if (k !== a[0] && k !== a[1] && k !== b[0] && k !== b[1]) d[m++] = k;
      for (let k = 0; k < 5; k++) { const q = k + Math.floor(r() * (m - k)), c = d[k]; d[k] = d[q]; d[q] = c; }
      const va = eval7(Int8Array.from([d[0], d[1], d[2], d[3], d[4], a[0], a[1]])), vb = eval7(Int8Array.from([d[0], d[1], d[2], d[3], d[4], b[0], b[1]]));
      win += va > vb ? 1 : va === vb ? 0.5 : 0;
    }
    const want = E.EQ[hx * NH + hy];
    assert(Math.abs(win / deals - want) < 0.012, `${x} against ${y}: dealt ${(win / deals).toFixed(3)}, the table says ${want.toFixed(3)}`);
  }
  /* 4. whole games: the chips are kept (playHand throws if not), the prizes are all paid, a seat that plays
        the field's policy gets what it got, and the same seed gives the same game */
  PASSES = 30;
  for (const wheel of ["x4", "x10", "x20"]) {
    const pool = GAMES[wheel].prizes.reduce((x, y) => x + y, 0);
    for (let gme = 0; gme < 3; gme++) {
      const id = mix(777, gme), memo = {map: new Map(), states: new Set()};
      const A = playOn(fresh(wheel, id, 4), fieldOf("icm"), id, memo, true, null);
      assert(Math.abs(A.paid.reduce((x, y) => x + y, 0) - pool) < 1e-9, `${wheel}: the prizes paid are the pool`);
      assert.strictEqual(A.chips.reduce((x, y) => x + y, 0), 4 * GAMES[wheel].chips, "the winner holds every chip");
      const again = playOn(fresh(wheel, id, 4), fieldOf("icm"), id, {map: new Map(), states: new Set()}, true, null);
      assert.deepStrictEqual(again.paid, A.paid, "the same seed, the same game");
      const names = fieldOf("icm"); names[1] = "next:0";               // counts nothing: the same answers by another road
      const B = playOn(fresh(wheel, id, 4), names, id, memo, false, null);
      assert.deepStrictEqual(B.paid, A.paid, "a policy that counts none of the next blinds plays as the page");
    }
  }
  const unit = runUnit({id: 5, state: fresh("x4", 5, 3)}, {field: fieldOf("station"), heroes: ["reply", "station", "chips"], seats: "all", reps: 2});
  assert.strictEqual(unit.g[1], 0, "the field's own policy is worth nothing more");
  assert(unit.g.every(Number.isFinite) && unit.raw.every(Number.isFinite), "the unit's numbers");
  assert(Math.abs(unit.base - 4 / 6) < 1e-9, "three seats share the pool: " + unit.base);
  PASSES = 0;
  /* 5. the reply to players who play for chips, and to players who may, is the page's answer with every other
        player set to that kind */
  {
    const st = [9, 6, 5], pr = [2.5, 1.5], C = Coach.create(E);
    const sol = solveFor(policy("icm"), st, pr, 3, "x4"), twin = solveFor(policy("chips"), st, pr, 3, "x4");
    for (const [name, kind] of [["vs:chips", KINDS.chips], ["unknown", KINDS.unknown]]) for (const hero of [0, 1]) {
      const ask = C.table({stacks: st, prizes: pr, profiles: st.map((_, k) => (k === hero ? null : kind))}).ask({hero, line: "open"});
      while (!ask.step(1000)) { /* until both games are solved */ }
      const D = borrow(sol, twin, hero, policy(name).share).delta(hero, 0, new Float64Array(NH)), code = ask.answer().code;
      for (let h = 0; h < NH; h++) assert.strictEqual(D[h] > 0 ? "ALLIN" : "FOLD", code[h], `${name}, player ${hero}, ${E.HANDS[h]}: the simulator and the page`);
    }
  }
  /* 6. a run that was stopped and is carried on (--resume) leaves the file of a run that was not stopped */
  {
    const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "spin6-")), say = console.log;
    const args = (stem, more) => ["--wheel", "x4", "--field", "chips", "--hero", "icm", "--games", "3", "--players", "3", "--seed", "7", "--out", path.join(dir, stem)].concat(more || []);
    console.log = () => {};
    try {
      cmdRun(args("whole"));
      const whole = fs.readFileSync(path.join(dir, "whole.0.jsonl"), "utf8"), lines = whole.split("\n").filter(Boolean);
      assert.strictEqual(lines.length, 3, "three games, three lines");
      fs.writeFileSync(path.join(dir, "cut.0.jsonl"), lines[0] + "\n" + lines[1].slice(0, 40));           // stopped in the middle of a line
      cmdRun(args("cut", ["--resume", "1"]));
      assert.strictEqual(fs.readFileSync(path.join(dir, "cut.0.jsonl"), "utf8"), whole, "a run carried on is the run");
      assert.throws(() => cmdRun(args("cut", ["--resume", "1", "--hero", "chips"])), /another run/, "another run's file is not carried on");
      assert.strictEqual(fs.readFileSync(path.join(dir, "cut.0.jsonl"), "utf8"), whole, "and is left as it was");
    } finally { console.log = say; fs.rmSync(dir, {recursive: true, force: true}); }
  }
  console.log(`ok: 15 hands by rule, ${compared} pairs of hands against a slow evaluator, 6 matchups against the equity table, 9 games and a unit, the replies to chips players and to unknown ones against the page, a run carried on`);
}

if (require.main === module) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "check") cmdCheck();
  else if (cmd === "bank") cmdBank(rest);
  else if (cmd === "run") cmdRun(rest);
  else if (cmd === "sum") cmdSum(rest);
  else { console.error("usage: node tools/spin6_sim.js check | bank ... | run ... | sum FILES (see the top of the file)"); process.exit(2); }
}
module.exports = {E, eval7, playHand, playOn, runUnit, fresh, nextWorth, seatWorth, seatAdjust, policy, mix, rng, CLASS, cmdSum, leftOf, GROWTH, BLINDS};
