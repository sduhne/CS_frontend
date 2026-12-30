#!/usr/bin/env node
// GGPoker's own files of a tournament (a Daily Hyper), read after the tournament is over.
//
//   node tools/hyper_history.js check  FILE...                 are the files whole: every line one this reader has seen, every chip accounted for
//   node tools/hyper_history.js hands  FILE...                 every hand on a line: level, table, your seat, stack and cards, what happened
//   node tools/hyper_history.js review FILE... [--paid N] [--entries N] [--place N]    your decisions before the flop, asked of the coach at the real table
//   node tools/hyper_history.js field  FILE... [--paid N] [--entries N] [--place N]    what the other players did, beside a solid player and one who plays for chips
//   node tools/hyper_history.js pace   FILE...                 the levels by the clock, hands a minute by players at the table
//
// A FILE is a hand history or a tournament summary as PokerCraft hands them out (in the GGPoker client: My
// Tournaments, select the tournament, Download).  Both kinds can be named together; they are put together by
// the tournament's number.  Several files of one tournament (an entry and a re-entry) are one tournament.
//
// What it does.  It reads every hand: seats, chips, antes, blinds, every action, the cards that were shown.  It
// checks its own reading against the file (every pot is what was put in, a player who stays at a table starts
// the next hand with the chips this one left him), so a line it reads wrongly does not pass in silence.  For
// each of your decisions before the flop it makes the question the page would be asked with the table typed
// exactly (every stack in big blinds in the order of play, the ante, what happened before you, and where the
// tournament stood) and asks the coach: for players of whom nothing is known, for solid ones and for players
// who play for chips.
//
// Where the tournament stood is the one thing a hand history does not say.  The summary gives the entries and
// your place; the reader takes the players left to fall at an even rate from the close of late registration
// to your last hand, where your place says how many there were, and sets how many were alive at the close by
// the stacks it saw at your tables.  Places paid are not in either file: 15% of the entries unless --paid says
// what the lobby said.  Every hand's line names what was taken, and a play that would be another with a
// quarter fewer or a third more players left is marked.
//
// What it does not.  A line that was never seen in a real file is said, not guessed: the format was learned
// from real files, not from memory (the playbook, "Reading a tournament's hand history", lists what they held).
// A spot the page has no line for (a raise and a re-raise, a raise after your call) is not asked.  Nothing
// after the flop is judged.  This is a review of tournaments that are over; nothing here reads a screen, a
// client or a game that is running.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "guide", "hyper", "coach.js"));
const Prize = require(path.join(ROOT, "guide", "hyper", "prize.js"));

const RANKS = "AKQJT98765432";
const CARD = "[2-9TJQKA][cdhs]";
const AMT = "(\\d[\\d,]*)";
const num = (s) => Number(String(s).replace(/,/g, ""));
const round = (x, digits) => { const p = Math.pow(10, digits); return Math.round(x * p) / p; };
const pad = (text, n) => String(text).padEnd(n);
const lead = (text, n) => String(text).padStart(n);
const sum = (list) => list.reduce((a, x) => a + x, 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const thousands = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ",");
function signed(x, digits) {
  const text = Math.abs(x).toFixed(digits == null ? 2 : digits);
  return (Number(text) === 0 ? "" : x > 0 ? "+" : "-") + text;
}
/* two cards as the chart writes a hand: Ah 4h -> A4s */
function chart(a, b) {
  const i = RANKS.indexOf(a[0]), j = RANKS.indexOf(b[0]);
  if (i === j) return a[0] + b[0];
  return (i < j ? a[0] + b[0] : b[0] + a[0]) + (a[1] === b[1] ? "s" : "o");
}

let made = null;
/* the solver and the coach, made once (they read 2 MB of tables) */
function coach() {
  if (!made) {
    const six = path.join(ROOT, "guide", "six");
    const E = require(path.join(six, "engine.js")).create(require(path.join(six, "eq.js")), require(path.join(six, "three.js")), require(path.join(ROOT, "guide", "hyper", "deck.js")));
    made = {E, C: G.create(E)};
  }
  return made;
}

/* ---------- a hand history, line by line ---------- */

const HEAD = new RegExp("^Poker Hand #(\\w+): Tournament #(\\d+), (.+) (Hold'em No Limit) - Level(\\d+)\\(" + AMT + "\\/" + AMT + "\\(" + AMT + "\\)\\) - (\\d{4})\\/(\\d\\d)\\/(\\d\\d) (\\d\\d):(\\d\\d):(\\d\\d)$");
const TABLE = /^Table '([^']*)' (\d+)-max Seat #(\d+) is the button$/;
const SEAT = new RegExp("^Seat (\\d+): (.+) \\(" + AMT + " in chips\\)$");
const POST = new RegExp("^posts (the ante|small blind|big blind) " + AMT + "$");
const DEALT = new RegExp("^(?: ?| \\[(" + CARD + ") (" + CARD + ")\\])$");
const FLOP = new RegExp("^\\*\\*\\* FLOP \\*\\*\\* \\[(" + CARD + ") (" + CARD + ") (" + CARD + ")\\]$");
const TURN = new RegExp("^\\*\\*\\* TURN \\*\\*\\* \\[(" + CARD + ") (" + CARD + ") (" + CARD + ")\\] \\[(" + CARD + ")\\]$");
const RIVER = new RegExp("^\\*\\*\\* RIVER \\*\\*\\* \\[(" + CARD + ") (" + CARD + ") (" + CARD + ") (" + CARD + ")\\] \\[(" + CARD + ")\\]$");
const BACK = new RegExp("^Uncalled bet \\(" + AMT + "\\) returned to (.+)$");
const CALLS = new RegExp("^calls " + AMT + "( and is all-in)?$");
const BETS = new RegExp("^bets " + AMT + "( and is all-in)?$");
const RAISES = new RegExp("^raises " + AMT + " to " + AMT + "( and is all-in)?$");
const SHOWS = new RegExp("^shows \\[(" + CARD + ") (" + CARD + ")\\](?: \\((.+)\\))?$");
/* one card, shown by a player whose hand is not at the showdown: he had folded, or nobody had called him */
const FLASHES = new RegExp("^shows \\[(" + CARD + ")\\] \\((.+)\\)$");
const TOOK = new RegExp("^collected " + AMT + " from pot$");
const TOTAL = new RegExp("^Total pot " + AMT + " \\| Rake " + AMT + " \\| Jackpot " + AMT + " \\| Bingo " + AMT + " \\| Fortune " + AMT + " \\| Tax " + AMT + "$");
const BOARD = new RegExp("^Board \\[(" + CARD + "(?: " + CARD + ")*)\\]$");
const ROW = /^Seat (\d+): (.+)$/;
const ROLES = /^((?: \((?:button|small blind|big blind)\))*)( .+)$/;
const ENDS = [
  [/^ folded before Flop(?: \(didn't bet\))?$/, () => ({})],
  [/^ folded on the (?:Flop|Turn|River)$/, () => ({})],
  /* the pot taken without a showdown: "collected" where no flop was dealt, "won" where one was (104 and 54 rows
     of the real files, none the other way) */
  [new RegExp("^ collected \\(" + AMT + "\\)$"), (m) => ({won: num(m[1]), took: "collected"})],
  [new RegExp("^ won \\(" + AMT + "\\)$"), (m) => ({won: num(m[1]), took: "won"})],
  [new RegExp("^ showed \\[(" + CARD + ") (" + CARD + ")\\] and won \\(" + AMT + "\\) with .+$"), (m) => ({showed: [m[1], m[2]], won: num(m[3])})],
  [new RegExp("^ showed \\[(" + CARD + ") (" + CARD + ")\\] and lost with .+$"), (m) => ({showed: [m[1], m[2]]})],
  /* the winner of a pot that nobody called to the end, who showed his cards all the same, both or one: only
     this row and (for one card) a line of the play say so, and no hand is named */
  [new RegExp("^ showed \\[(" + CARD + ")(?: (" + CARD + "))?\\] and won \\(" + AMT + "\\)$"), (m) => ({bared: m[2] ? [m[1], m[2]] : [m[1]], won: num(m[3])})],
];

/* One hand from its lines ({no, text}).  -> {hand, problems}; hand is null where its first two lines are not a hand's */
function readHand(block, file) {
  const problems = [];
  const bad = (l, why) => problems.push(`${file}line ${l.no}: ${why}: ${JSON.stringify(l.text)}`);
  let m = HEAD.exec(block[0].text);
  if (!m) { bad(block[0], "not the first line of a tournament hand with an ante"); return {hand: null, problems}; }
  const h = {at: block[0].no, file, id: m[1], tournament: m[2], name: m[3], level: +m[5], sb: num(m[6]), bb: num(m[7]), ante: num(m[8]),
             time: Date.UTC(+m[9], +m[10] - 1, +m[11], +m[12], +m[13], +m[14]), day: `${m[9]}-${m[10]}-${m[11]}`, clock: `${m[12]}:${m[13]}:${m[14]}`,
             seats: [], posts: [], dealt: [], events: [], pre: [], shows: [], flashed: [], taken: [], rows: [], streets: [], total: null, board: null};
  m = block[1] ? TABLE.exec(block[1].text) : null;
  if (!m) { bad(block[1] || block[0], "the table and the button are not on the second line"); return {hand: null, problems}; }
  h.table = m[1]; h.max = +m[2]; h.button = +m[3];
  let stage = "seats", names = [];
  /* the player a line begins with: names are what the seat lines say, the longest first */
  const player = (text, then) => names.find((nm) => text.startsWith(nm + then));
  for (let i = 2; i < block.length; i++) {
    const l = block[i], t = l.text;
    if (stage === "seats") {
      m = SEAT.exec(t);
      if (m) { h.seats.push({seat: +m[1], name: m[2], chips: num(m[3])}); continue; }
      stage = "posts"; names = h.seats.map((s) => s.name).sort((a, b) => b.length - a.length);
    }
    if (stage === "posts") {
      if (t === "*** HOLE CARDS ***") { stage = "dealt"; continue; }
      const nm = player(t, ": ");
      m = nm ? POST.exec(t.slice(nm.length + 2)) : null;
      if (m) h.posts.push({name: nm, what: m[1] === "the ante" ? "ante" : m[1] === "small blind" ? "sb" : "bb", amount: num(m[2]), line: l.no});
      else bad(l, "before the cards are dealt, a line this reader has not seen");
      continue;
    }
    if (stage === "dealt") {
      if (t.startsWith("Dealt to ")) {
        const rest = t.slice(9), nm = names.find((x) => rest === x || rest.startsWith(x + " "));
        m = nm ? DEALT.exec(rest.slice(nm.length)) : null;
        if (m) h.dealt.push({name: nm, cards: m[1] ? [m[1], m[2]] : null});
        else bad(l, "cards dealt in a way this reader has not seen");
        continue;
      }
      stage = "play";
    }
    if (stage === "play" || stage === "showdown") {
      const nm = player(t, ": ");
      m = nm ? SHOWS.exec(t.slice(nm.length + 2)) : null;
      if (m) {
        /* a player who had folded and shows both cards all the same, once the board is out: no hand at the
           showdown, and his row of the summary still says "folded" (seen in two real hands) */
        if (h.events.some((e) => e.type === "act" && e.act === "fold" && e.name === nm)) h.flashed.push({name: nm, cards: [m[1], m[2]], line: l.no});
        else h.shows.push({name: nm, cards: [m[1], m[2]]});
        continue;
      }
    }
    if (stage === "play") {
      const fl = player(t, ": ");
      m = fl ? FLASHES.exec(t.slice(fl.length + 2)) : null;
      if (m) { h.flashed.push({name: fl, cards: [m[1]], line: l.no}); continue; }
      if ((m = FLOP.exec(t))) { h.streets.push({street: "flop", cards: m.slice(1, 4)}); h.events.push({type: "street"}); continue; }
      if ((m = TURN.exec(t))) { h.streets.push({street: "turn", before: m.slice(1, 4), cards: [m[4]]}); h.events.push({type: "street"}); continue; }
      if ((m = RIVER.exec(t))) { h.streets.push({street: "river", before: m.slice(1, 5), cards: [m[5]]}); h.events.push({type: "street"}); continue; }
      if (t === "*** SHOWDOWN ***") { stage = "showdown"; continue; }
      if ((m = BACK.exec(t))) {
        if (names.includes(m[2])) h.events.push({type: "back", name: m[2], amount: num(m[1])});
        else bad(l, "chips returned to a player this hand does not seat");
        continue;
      }
      const nm = player(t, ": "), rest = nm ? t.slice(nm.length + 2) : "";
      let a = null;
      if (rest === "folds") a = {act: "fold"};
      else if (rest === "checks") a = {act: "check"};
      else if ((m = CALLS.exec(rest))) a = {act: "call", amount: num(m[1]), allin: !!m[2]};
      else if ((m = BETS.exec(rest))) a = {act: "bet", amount: num(m[1]), allin: !!m[2]};
      else if ((m = RAISES.exec(rest))) a = {act: "raise", amount: num(m[1]), to: num(m[2]), allin: !!m[3]};
      if (a) {
        a.type = "act"; a.name = nm; a.line = l.no;
        h.events.push(a);
        if (!h.streets.length) h.pre.push(a);
      } else bad(l, "in the play of the hand, a line this reader has not seen");
      continue;
    }
    if (stage === "showdown") {
      if (t === "*** SUMMARY ***") { stage = "summary"; continue; }
      const nm = names.find((x) => t.startsWith(x + " collected "));
      m = nm ? TOOK.exec(t.slice(nm.length + 1)) : null;
      if (m) h.taken.push({name: nm, amount: num(m[1])});
      else bad(l, "at the showdown, a line this reader has not seen");
      continue;
    }
    if (stage === "summary") {
      if ((m = TOTAL.exec(t))) { h.total = {pot: num(m[1]), fees: [2, 3, 4, 5, 6].map((k) => num(m[k]))}; continue; }
      if ((m = BOARD.exec(t))) { h.board = m[1].split(" "); continue; }
      m = ROW.exec(t);
      const nm = m ? names.find((x) => m[2] === x || m[2].startsWith(x + " ")) : null;
      const tail = nm ? ROLES.exec(m[2].slice(nm.length)) : null;
      let end = null;
      if (tail) for (const [re, make] of ENDS) { const e = re.exec(tail[2]); if (e) { end = make(e); break; } }
      if (end) h.rows.push(Object.assign({seat: +m[1], name: nm, roles: tail[1].split(/[()]/).map((x) => x.trim()).filter(Boolean)}, end));
      else bad(l, "in the summary, a line this reader has not seen");
    }
  }
  if (stage !== "summary") problems.push(`${file}line ${h.at}: the hand that starts here ends before its summary`);
  settle(h, problems);
  return {hand: h, problems};
}

/* The seats in the order of play, and every chip of the hand: what each player put in (his ante, his blind,
   his bets), what came back and who took the pot.  What the file says twice is compared. */
function settle(h, problems) {
  const say = (text) => problems.push(`${h.file}line ${h.at} (hand ${h.id}): ${text}`);
  const seats = h.seats.map((s) => s.seat).sort((a, b) => a - b), n = seats.length;
  h.n = n; h.chips = {}; h.put = {}; h.end = {}; h.play = []; h.hero = null; h.cards = null; h.holding = null; h.shown = {}; h.bared = [];
  for (const s of h.seats) { h.chips[s.name] = s.chips; h.put[s.name] = 0; }
  if (n < 2 || new Set(seats).size !== n || Object.keys(h.chips).length !== n) { say("fewer than two players, or a seat or a name twice"); return; }
  if (n > h.max) say(`${n} players at a table for ${h.max}`);
  /* the order of play before the flop: from the seat after the big blind round to the blinds */
  if (!seats.includes(h.button)) { say(`the button is on seat ${h.button}, where nobody sits: not seen in a real file, and not read`); return; }
  const after = seats.filter((s) => s > h.button).concat(seats.filter((s) => s <= h.button));
  const order = n === 2 ? [after[1], after[0]] : after.slice(2).concat(after.slice(0, 2));
  const nameAt = new Map(h.seats.map((s) => [s.seat, s.name]));
  h.play = order.map((s) => nameAt.get(s));
  /* the antes: one from every player, the level's or his last chips */
  const antes = h.posts.filter((p) => p.what === "ante"), paid = {};
  for (const p of antes) paid[p.name] = (paid[p.name] || 0) + 1;
  if (antes.length !== n || h.play.some((nm) => paid[nm] !== 1)) say("not one ante from every player");
  for (const p of antes) if (p.amount !== Math.min(h.ante, h.chips[p.name])) say(`an ante of ${p.amount} that is neither the level's ${h.ante} nor the player's last chips`);
  /* the blinds: one small and one big, from the two seats that are last to act before the flop */
  const sb = h.posts.filter((p) => p.what === "sb"), bb = h.posts.filter((p) => p.what === "bb");
  const anteOf = (nm) => { const p = antes.find((x) => x.name === nm); return p ? p.amount : 0; };
  if (sb.length !== 1 || bb.length !== 1) say("not one small blind and one big blind: not seen in a real file");
  else {
    if (sb[0].name !== h.play[n - 2] || bb[0].name !== h.play[n - 1]) say("the blinds are not posted by the two seats after the button");
    if (sb[0].amount !== Math.min(h.sb, h.chips[sb[0].name] - anteOf(sb[0].name)) || bb[0].amount !== Math.min(h.bb, h.chips[bb[0].name] - anteOf(bb[0].name))) say("a blind that is neither the level's nor the player's last chips");
  }
  /* the cards: every player is dealt in, one of them shows his own */
  const mine = h.dealt.filter((d) => d.cards);
  if (h.dealt.length !== n || new Set(h.dealt.map((d) => d.name)).size !== n) say("not every player is dealt cards once");
  if (mine.length !== 1) say(`${mine.length} players are dealt cards that are shown: the player whose history it is cannot be told`);
  else { h.hero = mine[0].name; h.cards = mine[0].cards; h.holding = chart(mine[0].cards[0], mine[0].cards[1]); }
  /* the chips: an ante is in the pot and is no part of a bet */
  const bet = {};
  for (const nm of h.play) bet[nm] = 0;
  for (const p of h.posts) { h.put[p.name] += p.amount; if (p.what !== "ante") bet[p.name] += p.amount; }
  h.dead = sum(antes.map((p) => p.amount));
  const top = () => Math.max.apply(null, Object.values(bet));
  let pre = true;
  for (const e of h.events) {
    if (e.type === "street") { for (const nm of h.play) bet[nm] = 0; pre = false; continue; }
    if (e.type === "back") {
      const sorted = Object.values(bet).sort((a, b) => b - a);
      if (bet[e.name] !== sorted[0] || e.amount !== sorted[0] - sorted[1]) say(`${e.amount} returned to ${e.name}: not the part of the highest bet that nobody matched`);
      h.put[e.name] -= e.amount; bet[e.name] -= e.amount;
      continue;
    }
    /* before the flop the bet is the level's big blind, also where the big blind had fewer chips than that */
    const faced = pre ? Math.max(top(), h.bb) : top();
    if (e.act === "call") {
      bet[e.name] += e.amount; h.put[e.name] += e.amount;
      if (bet[e.name] > faced || (bet[e.name] < faced && !e.allin)) say(`line ${e.line}: a call of ${e.amount} that does not match the bet of ${faced}`);
    } else if (e.act === "bet") {
      if (faced !== 0) say(`line ${e.line}: a bet where there is a bet already`);
      h.put[e.name] += e.amount; bet[e.name] = e.amount;
    } else if (e.act === "raise") {
      if (e.amount !== e.to - faced || e.to <= bet[e.name]) say(`line ${e.line}: raises ${e.amount} to ${e.to} over a bet of ${faced}`);
      h.put[e.name] += e.to - bet[e.name]; bet[e.name] = e.to;
    }
    if (h.put[e.name] > h.chips[e.name]) say(`line ${e.line}: ${e.name} has put in more than his chips`);
    if (e.allin && h.put[e.name] !== h.chips[e.name]) say(`line ${e.line}: all-in, and not every chip is in`);
  }
  const won = {};
  for (const nm of h.play) won[nm] = 0;
  for (const t of h.taken) won[t.name] += t.amount;
  for (const nm of h.play) h.end[nm] = h.chips[nm] - h.put[nm] + won[nm];
  const inPot = sum(Object.values(h.put)), out = sum(Object.values(won));
  if (inPot !== out) say(`${inPot} went into the pot and ${out} came out of it`);
  if (!h.total) say("no line with the pot");
  else {
    if (h.total.pot !== out) say(`the pot is said to be ${h.total.pot}, and ${out} was collected`);
    if (h.total.fees.some((f) => f !== 0)) say("something is taken from the pot (rake, jackpot, bingo, fortune or tax): not seen in a real file, and not counted");
  }
  /* the board, said street by street and once more in the summary */
  const dealt = [];
  for (const s of h.streets) {
    if (s.before && s.before.join(" ") !== dealt.join(" ")) say(`the ${s.street} repeats another board than the one dealt`);
    dealt.push(...s.cards);
  }
  if ((h.board || []).join(" ") !== dealt.join(" ")) say("the board of the summary is not the one that was dealt");
  /* the summary: a row for every seat, with the cards it showed and what it won */
  if (h.rows.length !== n || new Set(h.rows.map((r) => r.name)).size !== n) say("the summary has not one row for every player");
  for (const r of h.rows) {
    if (nameAt.get(r.seat) !== r.name) say(`the summary seats ${r.name} on seat ${r.seat}`);
    if ((r.won || 0) !== won[r.name]) say(`the summary says ${r.name} won ${r.won || 0}, the play ${won[r.name]}`);
    const shown = h.shows.find((s) => s.name === r.name);
    if ((r.showed || []).join(" ") !== (shown ? shown.cards : []).join(" ")) say(`the summary and the play do not show the same cards for ${r.name}`);
    if (r.bared && (h.shows.length || h.taken.length !== 1 || h.taken[0].name !== r.name)) say(`the summary has ${r.name} show cards with no hand named, in a pot that was not his alone`);
    if (r.took && (r.took === "won") !== (h.streets.length > 0)) say(`the summary says ${r.name} ${r.took} the pot, ${h.streets.length ? "after" : "without"} a flop: not seen in a real file`);
    if (r.took && h.shows.length) say(`the summary has ${r.name} take the pot without showing, and cards were shown at the showdown`);
    const at = h.play.indexOf(r.name), want = at === n - 1 ? "big blind" : at === n - 2 ? "small blind" : null;
    if (r.roles.filter((x) => x !== "button").join() !== (want || "") || (r.roles.includes("button") && r.seat !== h.button)) say(`the summary calls ${r.name} ${r.roles.join(" and ") || "no blind"}`);
  }
  /* one card shown in the play: by a player who had folded, or by the winner nobody called (his row says so) */
  for (const f of h.flashed) {
    const folded = h.events.some((e) => e.type === "act" && e.act === "fold" && e.name === f.name);
    const row = f.cards.length === 1 && h.rows.find((r) => r.name === f.name && r.bared && r.bared.length === 1 && r.bared[0] === f.cards[0]);
    if (!folded && !row) say(`line ${f.line}: ${f.name} shows one card, and neither had folded nor took the pot uncalled`);
  }
  for (const s of h.shows) h.shown[s.name] = s.cards;
  h.bared = h.rows.filter((r) => r.bared).map((r) => ({name: r.name, cards: r.bared}));
}

/* A file of hands: the text as GGPoker writes it, the newest hand first, an empty line between two hands. */
function readHistory(text, name) {
  const hands = [], problems = [], file = name ? name + ", " : "";
  let block = [];
  const lines = String(text).replace(/^\ufeff/, "").split(/\r?\n/);
  const close = () => {
    if (!block.length) return;
    const r = readHand(block, file);
    if (r.hand) hands.push(r.hand);
    problems.push(...r.problems);
    block = [];
  };
  lines.forEach((t, i) => { if (t.trim() === "") close(); else block.push({no: i + 1, text: t}); });
  close();
  return {hands, problems};
}

/* ---------- a tournament summary ---------- */

const MONEY = "\\$(\\d[\\d,]*(?:\\.\\d+)?)";
const S_HEAD = /^Tournament #(\d+), (.+), (Hold'em No Limit)$/;
const S_LINES = [
  [new RegExp("^Buy-in: " + MONEY + "\\+" + MONEY + "$"), (s, m) => { s.buyin = round(num(m[1]) + num(m[2]), 2); s.fee = num(m[2]); }],
  [/^(\d+) Players$/, (s, m) => { s.entries = +m[1]; }],
  [new RegExp("^Total Prize Pool: " + MONEY + "$"), (s, m) => { s.pool = num(m[1]); }],
  [/^Tournament started (\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d) ?$/, (s, m) => { s.started = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]); }],
  [new RegExp("^(\\d+)(?:st|nd|rd|th) : Hero, " + MONEY + "$"), (s, m) => { s.place = +m[1]; s.prize = num(m[2]); }],
  [/^You finished the tournament in (\d+)(?:st|nd|rd|th) place\.$/, (s, m) => { s.placeSaid = +m[1]; }],
  [new RegExp("^You received a total of " + MONEY + "\\.$"), (s, m) => { s.received = num(m[1]); s.reentries = 0; }],
  [new RegExp("^You made (\\d+) re-entries and received a total of " + MONEY + "\\.$"), (s, m) => { s.reentries = +m[1]; s.received = num(m[2]); }],
];
function readSummary(text, name) {
  const lines = String(text).replace(/^\ufeff/, "").split(/\r?\n/).map((t, i) => ({no: i + 1, text: t})).filter((l) => l.text.trim() !== "");
  const problems = [], file = name ? name + ", " : "", s = {};
  const m = lines.length ? S_HEAD.exec(lines[0].text) : null;
  if (!m) return {summary: null, problems: [`${file}line 1: not the first line of a tournament summary`]};
  s.tournament = m[1]; s.name = m[2];
  for (const l of lines.slice(1)) {
    const hit = S_LINES.find(([re]) => re.test(l.text));
    if (hit) hit[1](s, hit[0].exec(l.text)); else problems.push(`${file}line ${l.no}: in the summary, a line this reader has not seen: ${JSON.stringify(l.text)}`);
  }
  for (const k of ["buyin", "entries", "pool", "place"]) if (s[k] == null) problems.push(`${file}the summary of tournament ${s.tournament} does not say ${k === "buyin" ? "the buy-in" : k === "entries" ? "how many players entered" : k === "pool" ? "the prize pool" : "your place"}`);
  if (s.placeSaid != null && s.placeSaid !== s.place) problems.push(`${file}the summary names two places, ${s.place} and ${s.placeSaid}`);
  if (s.received != null && s.prize != null && s.received !== s.prize) problems.push(`${file}the summary names two prizes`);
  return {summary: s, problems};
}

/* ---------- the files put together: one tournament with its hands in the order they were played ---------- */

function kindOf(text) {
  const first = String(text).replace(/^\ufeff/, "").split(/\r?\n/).find((t) => t.trim() !== "") || "";
  return first.startsWith("Poker Hand #") ? "history" : first.startsWith("Tournament #") ? "summary" : null;
}
const handNo = (id) => Number(String(id).replace(/\D/g, "")) || 0;
/* texts: [{name, text}] -> {tournaments: [{tournament, name, hands, summary}], problems, notes} */
function gather(texts) {
  const by = new Map(), problems = [], notes = [];
  const of = (id) => { if (!by.has(id)) by.set(id, {tournament: id, name: null, hands: [], summary: null, files: 0}); return by.get(id); };
  for (const f of texts) {
    const kind = kindOf(f.text);
    if (kind === "history") {
      const r = readHistory(f.text, f.name);
      problems.push(...r.problems);
      const seen = new Set();
      for (const h of r.hands) { const t = of(h.tournament); t.hands.push(h); if (!seen.has(h.tournament)) { seen.add(h.tournament); t.files++; } }
    } else if (kind === "summary") {
      const r = readSummary(f.text, f.name);
      problems.push(...r.problems);
      if (r.summary) { const t = of(r.summary.tournament); if (t.summary) problems.push(`${f.name}: a second summary of tournament ${r.summary.tournament}`); else t.summary = r.summary; }
    } else problems.push(`${f.name}: neither a hand history nor a tournament summary`);
  }
  const tournaments = [];
  for (const t of by.values()) {
    if (!t.hands.length) { notes.push(`tournament ${t.tournament}: a summary and no hands`); continue; }
    t.hands.sort((a, b) => a.time - b.time || handNo(a.id) - handNo(b.id));
    t.name = t.hands[0].name;
    problems.push(...whole(t, notes));
    tournaments.push(t);
  }
  tournaments.sort((a, b) => a.hands[0].time - b.hands[0].time);
  return {tournaments, problems, notes};
}

/* What holds from hand to hand in one tournament.  -> problems; notes are what a reader should know and is no fault */
function whole(t, notes) {
  const problems = [], say = (h, text) => problems.push(`${h.file}line ${h.at} (hand ${h.id}): ${text}`);
  const ids = new Set(), levels = new Map();
  let prev = null;
  t.entriesSeen = 1; t.start = null;
  for (const h of t.hands) {
    if (ids.has(h.id)) say(h, "the hand is there twice"); else ids.add(h.id);
    if (h.name !== t.name) say(h, `the tournament is called ${h.name} here and ${t.name} before`);
    if (!h.hero) continue;
    const key = `${h.sb}/${h.bb}(${h.ante})`;
    if (levels.has(h.level) && levels.get(h.level) !== key) say(h, `level ${h.level} is ${key} here and ${levels.get(h.level)} before`);
    levels.set(h.level, key);
    if (prev) {
      if (h.hero !== prev.hero) say(h, "another player's cards are shown than in the hand before");
      if (h.level < prev.level) say(h, `level ${h.level} after level ${prev.level}`);
      /* a player who sits at the same table in both hands has the chips the earlier one left him; you have
         them at any table, unless you were out and came in again */
      const again = prev.end[prev.hero] === 0;
      if (again) { t.entriesSeen++; if (h.chips[h.hero] !== t.start) notes.push(`tournament ${t.tournament}: after going out you came in again with ${thousands(h.chips[h.hero])} chips, not the ${thousands(t.start)} of the first entry`); }
      for (const nm of h.play) {
        const same = nm === h.hero ? !again : h.table === prev.table && prev.end[nm] != null && prev.seats.find((s) => s.name === nm).seat === h.seats.find((s) => s.name === nm).seat;
        if (same && prev.end[nm] !== h.chips[nm]) say(h, `${nm === h.hero ? "you start" : nm + " starts"} with ${h.chips[nm]} chips, and the hand before left ${prev.end[nm]}: a hand is missing between them, or one of the two is read wrongly`);
      }
    } else t.start = h.chips[h.hero];
    prev = h;
  }
  /* the levels against the list the page has (read off real files of two Daily Hypers) */
  const other = [];
  for (const [level, key] of levels) { const l = G.LEVELS[level - 1]; if (!l || `${l[0]}/${l[1]}(${l[2]})` !== key) other.push(`level ${level} is ${key}`); }
  if (other.length) notes.push(`tournament ${t.tournament}: not the levels the page has (${other.slice(0, 4).join(", ")}${other.length > 4 ? ", ..." : ""}): another structure than the Daily Hyper's; every hand is asked with its own blinds and ante`);
  t.levels = levels;
  const s = t.summary, last = t.hands[t.hands.length - 1];
  t.out = !!(last && last.hero && last.end[last.hero] === 0);
  if (s) {
    if (s.reentries != null && t.entriesSeen - 1 > s.reentries) problems.push(`tournament ${t.tournament}: the hands have you come in ${t.entriesSeen} times, the summary says ${plural(s.reentries, "re-entry").replace("re-entrys", "re-entries")}`);
    if (s.reentries != null && t.entriesSeen - 1 < s.reentries) notes.push(`tournament ${t.tournament}: the summary says ${s.reentries === 1 ? "1 re-entry" : s.reentries + " re-entries"}, and the hands of ${plural(t.entriesSeen, "entry").replace("entrys", "entries")} are here: a file is missing`);
    if (!t.out && s.place > 1) notes.push(`tournament ${t.tournament}: the summary has you ${s.place}${ordinal(s.place)}, and your last hand here leaves you chips: the last hands are missing`);
  } else notes.push(`tournament ${t.tournament}: no summary: the entries and your place are not known (name the summary file with the hands, or say --entries and --place)`);
  return problems;
}
const ordinal = (k) => (k % 100 >= 11 && k % 100 <= 13 ? "th" : k % 10 === 1 ? "st" : k % 10 === 2 ? "nd" : k % 10 === 3 ? "rd" : "th");

/* ---------- where the tournament stood at every hand ----------

   A hand history does not say how many players were left.  What is known: the entries (the summary), the
   chips they brought (entries times the starting stack, once nobody can enter any more), and your place, which
   is the number of players left at your last hand if you went out in it.  Between the close of late
   registration and that hand the players left are taken to fall at an even rate from level to level:

       left(x) = place * (alive * entries / place) ^ ((xEnd - x) / (xEnd - close))      x: the level, with the part of it gone

   alive, the share of the entries still in at the close, is set by the stacks seen at your tables after it
   (their average is the tournament's average, give or take a third), held toward 0.45.  Without a place the
   rate is the one the two tournaments this was written on had: 0.855 a level.  Before the close the number
   hardly matters (the money is far): it is taken as at the close, and the average stack as your table's. */
const ALIVE = 0.45, RATE = 0.855, HOLD = 2;
function standing(t, opt) {
  opt = opt || {};
  const s = t.summary || {}, hands = t.hands.filter((h) => h.hero), took = [];
  const entries = opt.entries || s.entries || null;
  if (!entries) throw new Error(`tournament ${t.tournament}: how many players entered is not known. Name the tournament's summary file with the hands, or say --entries N.`);
  const start = opt.chips || t.start || G.GAME.chips, total = entries * start;
  const place = opt.place || s.place || null;
  let paid = opt.paid || null;
  if (paid) took.push(`${paid} places paid (as said)`);
  else {
    paid = Prize.paidOf(entries);
    const cashed = s.prize != null ? s.prize > 0 : null;
    if (place && cashed === true && paid < place) { paid = place; took.push(`at least ${paid} places paid (you were ${place}${ordinal(place)} and were paid; 15% of the entries would be ${Prize.paidOf(entries)})`); }
    else if (place && cashed === false && paid >= place) { paid = place - 1; took.push(`at most ${paid} places paid (you were ${place}${ordinal(place)} without a prize; 15% of the entries would be ${Prize.paidOf(entries)})`); }
    else took.push(`${paid} places paid (15% of the entries: the files do not say; --paid N if the lobby said another number)`);
  }
  /* the level with the part of it that is gone */
  const first = new Map();
  for (const h of hands) if (!first.has(h.level)) first.set(h.level, h.time);
  const xOf = (h) => {
    const a = first.get(h.level), b = first.has(h.level + 1) ? first.get(h.level + 1) : a + G.GAME.minutes * 60000;
    return h.level + Math.min(0.99, Math.max(0, (h.time - a) / Math.max(1, b - a)));
  };
  const close = (opt.late || G.GAME.late) + 1, last = hands[hands.length - 1], xEnd = xOf(last);
  const anchored = !!place && (t.out || place === 1) && xEnd > close + 0.5;
  const end = place === 1 ? 2 : place;
  /* the share alive at the close, by the stacks seen after it: one reading for every table and level */
  let alive = opt.alive || ALIVE;
  const seen = new Map();
  for (const h of hands) {
    const x = xOf(h);
    if (x < close) continue;
    const key = h.table + "|" + h.level, at = seen.get(key) || {x: 0, logs: 0, k: 0};
    at.x += x; at.logs += Math.log(total / (sum(Object.values(h.chips)) / h.n)); at.k++;
    seen.set(key, at);
  }
  if (!opt.alive && seen.size) {
    let up = HOLD * Math.log(ALIVE), down = HOLD;
    for (const at of seen.values()) {
      const x = at.x / at.k, left = at.logs / at.k;           // log of the players left, as this table's stacks say
      if (anchored) { const w = Math.min(1, Math.max(0, (xEnd - x) / (xEnd - close))); up += w * (left - Math.log(end) - w * Math.log(entries / end)); down += w * w; }
      else { up += left - Math.log(entries) - (x - close) * Math.log(RATE); down += 1; }
    }
    alive = Math.min(0.75, Math.max(0.25, Math.exp(up / down)));
  }
  const atClose = Math.max(end || 2, alive * entries);
  const leftAt = (x) => {
    if (x <= close) return atClose;
    if (anchored) return end * Math.pow(atClose / end, Math.max(0, (xEnd - x) / (xEnd - close)));
    return Math.max(2, atClose * Math.pow(RATE, x - close));
  };
  took.unshift(`${thousands(entries)} entries`);
  took.push(anchored ? `players left: from ${Math.round(atClose)} at the close of late registration (${Math.round(100 * alive)}% of the entries, by the stacks at your tables) to ${end} at your last hand`
                     : `players left: ${Math.round(atClose)} at the close of late registration, then ${Math.round(100 * (1 - RATE))}% fewer every level (${place ? "your place is no help: " + (t.out ? "you went out too soon after the close" : "your last hands are not here") : "your place is not known"})`);
  const rows = new Map();
  for (const h of hands) {
    const x = xOf(h), table = sum(Object.values(h.chips)) / h.n / h.bb;
    let left = Math.round(leftAt(x)), avg = x < close ? table : total / (leftAt(x) * h.bb);
    if (left < h.n) left = h.n;
    if (left <= h.n) avg = table;                     // the last table: the players are all here
    rows.set(h.id, {x, left, paid, entries, avg: round(avg, 1), table: round(table, 1), late: x < close, stage: G.stageOf(left, paid, h.n)});
  }
  return {entries, paid, place, total, start, alive, close, anchored, took, at: (h) => rows.get(h.id)};
}

/* ---------- the question of a decision ---------- */

/* What happened before each of your actions before the flop, as the page would be told it.
   -> {n, seat, pos, stacks (big blinds, in the order of play), ante, hand, decisions: [{line, who, size, did, to,
   notes}]}; a decision the page has no line for has line null and why.  No decision: the others folded to
   your big blind, or your last chips went in as an ante or a blind. */
const COMMITS = 0.4;                      // a raise to this share of the raiser's chips or more is his all-in in all but name
const BIG_RAISE = 4.5;                    // big blinds: a raise over this that commits nobody is no raise the page knows (its sizes: 2 to 3bb)
function spot(h, who) {
  const me = who || h.hero, n = h.n, play = h.play, seat = play.indexOf(me), bb = h.bb, nm = G.seatNames(n);
  const cards = me === h.hero ? h.holding : h.shown[me] ? chart(h.shown[me][0], h.shown[me][1]) : null;
  const out = {n, seat, pos: nm[seat], stacks: play.map((p) => round(h.chips[p] / bb, 2)), ante: h.ante / bb, hand: cards, decisions: []};
  const inn = new Map(), raises = [], mine = [];        // inn: who has chips in by his own choice and has not folded
  const describe = () => {
    const others = Array.from(inn).filter(([name]) => name !== me).map(([name, v]) => Object.assign({name, k: play.indexOf(name)}, v));
    const notes = [], ks = (list) => list.map((p) => p.k).sort((a, b) => a - b);
    let last = raises[raises.length - 1];
    for (const p of others) {
      if (p.how !== "raise" || p.real) continue;
      const mineAll = last && p.name === last.name && p.to >= h.chips[me] - h.ante;
      if (p.allin) notes.push(`${nm[p.k]} raised to ${round(p.to / bb, 1)}bb, two fifths of his chips or more: counted as all-in`);
      else if (mineAll) { p.allin = true; last = Object.assign({}, last, {allin: true}); notes.push(`${nm[p.k]} raised to ${round(p.to / bb, 1)}bb, all your chips or more: counted as all-in`); }
    }
    if (mine.length) {
      const first = mine[0];
      if (first.committed) return {line: null, why: "you had raised two fifths of your chips or more: what follows is no decision"};
      if (mine.length === 1 && first.act === "raise" && !first.allin && first.line === "open" && others.length && last && last.allin &&
          others.every((p) => p.k > seat && (p.allin || (p.how === "call" && p.since === raises.length)))) {
        for (const p of others) if (!p.allin) notes.push(`${nm[p.k]} called the all-in with chips behind: counted as all-in`);
        return {line: "re_allin", who: ks(others), size: round(first.to / bb, 2), notes};
      }
      return {line: null, why: first.act === "call" ? "you only called and a player raised: the page has no such spot" : "the hand went on in a way the page has no spot for"};
    }
    if (!others.length) return {line: "open", who: [], notes};
    if (!raises.length) return {line: "limp", who: ks(others), notes};
    if (!last.allin) {
      if (raises.length > 1) return {line: null, why: "a raise and a re-raise before you: the page has no such spot"};
      if (last.to > BIG_RAISE * bb) return {line: null, why: `a raise to ${round(last.to / bb, 1)}bb, bigger than any the page has: not asked`};
      const callers = others.filter((p) => p.name !== last.name);
      for (const p of callers) {
        if (p.how === "limp") notes.push(`${nm[p.k]} only called before the raise and has still to answer it: counted as a caller of the raise`);
        else if (p.allin) notes.push(`${nm[p.k]} is all-in for less than the raise: counted as a caller`);
      }
      return {line: "raise", who: [play.indexOf(last.name)].concat(ks(callers)), size: round(last.to / bb, 2), notes};
    }
    const whoIn = [], leftOut = [];
    let left = false;
    for (const p of others) {
      if (p.allin) whoIn.push(p);
      else if (p.how === "call" && p.since === raises.length) { whoIn.push(p); notes.push(`${nm[p.k]} called the all-in with chips behind: counted as all-in`); }
      else { left = true; leftOut.push(p); notes.push(`${nm[p.k]} ${p.how === "limp" ? "only called" : p.how === "raise" ? "raised" : "called"} before the all-in and has still to answer it: left out`); }
    }
    return {line: "allin", who: ks(whoIn), notes, left, leftOut: ks(leftOut)};
  };
  for (const a of h.pre) {
    const behind = h.chips[a.name] - Math.min(h.ante, h.chips[a.name]);
    const commits = a.act === "raise" && !a.allin && a.to >= COMMITS * behind;
    if (a.name === me) {
      const d = describe(), all = !!a.allin || commits;
      d.did = a.act === "fold" ? "FOLD" : a.act === "check" ? "CHECK" : a.act === "call" ? "CALL" : all ? (d.line === "allin" || d.line === "re_allin" ? "CALL" : "ALLIN") : "RAISE";
      if (a.act === "raise") d.to = round(a.to / bb, 2);
      d.allin = !!a.allin;
      if (commits && d.line) (d.notes = d.notes || []).push(`your raise to ${round(a.to / bb, 1)}bb is two fifths of your chips or more: counted as your all-in`);
      out.decisions.push(d);
      mine.push({act: a.act, to: a.to, allin: !!a.allin, committed: commits, line: d.line});
    }
    if (a.act === "fold") inn.delete(a.name);
    else if (a.act === "call") inn.set(a.name, {how: raises.length ? "call" : "limp", allin: !!a.allin, since: raises.length});
    else if (a.act === "raise") { raises.push({name: a.name, to: a.to, allin: !!a.allin || commits}); inn.set(a.name, {how: "raise", allin: !!a.allin || commits, real: !!a.allin, to: a.to, since: raises.length}); }
  }
  return out;
}
/* what happened before you, in words */
function before(s, d) {
  if (!d.line) return d.why;
  const nm = G.seatNames(s.n), list = (a) => a.map((k) => nm[k]).join(" and ");
  switch (d.line) {
    case "open": return "first in";
    case "limp": return `${list(d.who)} only called`;
    case "raise": return `${nm[d.who[0]]} raised to ${round(d.size, 1)}bb` + (d.who.length > 1 ? `, ${list(d.who.slice(1))} called` : "");
    case "allin": return `${list(d.who)} all-in`;
    case "re_allin": return `you raised to ${round(d.size, 1)}bb, ${list(d.who)} all-in`;
  }
  return d.line;
}

/* The coach's answer to one decision at the real table, every other player of one kind.
   q: {stacks, seat, ante, tour, hand, line, who, size, buyins} -> {play, delta, close, size, share, facts, buyins}, or null */
const KINDS = ["unknown", "std", "chips"];
const mains = new Map();
function tableOf(q, kind) {
  const {C} = coach(), P = G.PROFILES[kind];
  const profiles = q.stacks.map((v, k) => (k === q.seat || kind === "std" ? null : P.chips ? {bet: P.bet, call: P.call, chips: P.chips} : {bet: P.bet, call: P.call}));
  const base = JSON.stringify([q.stacks, q.ante, q.tour]);
  const t = C.table({stacks: q.stacks, profiles, ante: q.ante, tour: q.tour});
  if (mains.has(base)) t.runs.set("main", mains.get(base));
  else { if (mains.size > 6) mains.delete(mains.keys().next().value); mains.set(base, t.main()); }
  return t;
}
function ask(q, kind) {
  const {E} = coach(), t = tableOf(q, kind);
  const ques = {hero: q.seat, line: q.line};
  if (q.line === "allin" || q.line === "re_allin") ques.from = q.who.slice();
  if (q.line === "raise") { ques.from = q.who.slice(); ques.size = q.size; }
  if (q.line === "limp") ques.limpers = q.who.slice();
  if (q.line === "re_allin") ques.size = q.size;
  const a = t.ask(ques);
  while (!a.step(1000)) { /* until it is solved */ }
  const out = a.answer();
  if (out.none) return null;
  const i = E.HAND_INDEX[q.hand], share = {allin: 0, raise: 0, call: 0};
  for (let x = 0; x < 169; x++) {
    const c = E.COMBOS[x] / 1326, code = out.code[x];
    if (code === "ALLIN") share.allin += c; else if (code === "RAISE" || code === "RAISE_CALL") share.raise += c; else if (code === "CALL" || code === "LIMP") share.call += c;
  }
  const f = a.facts(i);
  return {play: out.code[i], delta: out.delta[i], close: out.close[i], size: out.size, rule: !!out.byRule, share, stage: out.stage, buyins: q.buyins == null ? null : q.buyins,
          facts: {need: f.need, chips: f.chips, equity: f.equity, width: f.width, through: f.through, called: f.called}};
}

/* What a play that is not the page's gave up, where the page prices it: an all-in or the call of one against
   a fold (or the big blind's free flop).  -> {verdict: "same" | "close" | "fine" | "other", cost (big blinds'
   worth of prize money, null: not priced), why} */
const SAME = {FOLD: "FOLD", CHECK: "CHECK", CALL: "CALL", LIMP: "CALL", RAISE: "RAISE", RAISE_CALL: "RAISE", ALLIN: "ALLIN"};
function judge(d, a) {
  /* against an all-in there are two plays, in and out: a call, a raise over it and an all-in over it are all "in"
     (the page itself makes the call as an all-in where players are still to act) */
  if (d.line === "allin" || d.line === "re_allin") {
    const didIn = d.did !== "FOLD", pageIn = a.play === "CALL" || a.play === "ALLIN";
    if (didIn === pageIn) return {verdict: "same", cost: null};
    if (a.close) return {verdict: "close", cost: null};
    return {verdict: "other", cost: Math.max(0, didIn ? -a.delta : a.delta)};
  }
  const page = SAME[a.play], did = d.did, pushed = did === "ALLIN", pagePushes = a.play === "ALLIN";
  if (page === did) return {verdict: "same", cost: null};
  /* deeper than 25 big blinds a raise in front and players who only called are answered by rule: nothing to price */
  if (a.rule) return {verdict: "other", cost: null, why: "deeper than 25bb the page goes by rule: not priced"};
  if (a.close) return {verdict: "close", cost: null};
  if (pushed && (page === "FOLD" || page === "CHECK")) return {verdict: "other", cost: Math.max(0, -a.delta)};
  if (pagePushes && (did === "FOLD" || did === "CHECK")) return {verdict: "other", cost: Math.max(0, a.delta)};
  if (did === "ALLIN" && page === "RAISE") return a.delta > 0 ? {verdict: "fine", cost: null, why: "an all-in that earns where the page raises small"} : {verdict: "other", cost: -a.delta, why: "at least: the page raises small"};
  if (did === "FOLD" && page === "RAISE") return {verdict: "other", cost: a.delta > 0 ? a.delta : null, why: a.delta > 0 ? "at least: the page raises small" : "the page raises small: not priced"};
  return {verdict: "other", cost: null, why: "not priced"};
}
const SAID = {FOLD: "fold", CHECK: "check", CALL: "call", LIMP: "call", RAISE: "raise", RAISE_CALL: "raise", ALLIN: "all-in"};

/* Every decision of a tournament with the coach's answers.
   -> {stand, rows: [{no, hand, spot, at, decisions: [{...the decision, answers: {unknown, std, chips}, judge, swing}]}]} */
function review(t, opt, say) {
  const stand = standing(t, opt), ladder = Prize.ladder(stand.entries, stand.paid), rows = [];
  const hands = t.hands.filter((h) => h.hero), whole = sum(ladder);
  /* A big blind's worth of prize money in buy-ins.  Every entry brings its starting stack and its buy-in less
     the fee, so a chip is worth the same share of a buy-in whenever it is counted; in the money the chips in
     play are worth what is still to be won. */
  const fee = t.summary && t.summary.fee != null && t.summary.buyin ? t.summary.fee / t.summary.buyin : G.GAME.fee;
  const buyins = (h, left) => h.bb / stand.start * (1 - fee) * sum(ladder.slice(0, left)) / whole;
  hands.forEach((h, i) => {
    const s = spot(h), at = stand.at(h), row = {no: i + 1, hand: h, spot: s, at, decisions: []};
    for (const d of s.decisions) {
      const item = Object.assign({}, d, {answers: null, judge: null, swing: null});
      if (d.line && s.hand) {
        const tour = (left) => ({left, paid: at.paid, entries: at.entries, avg: at.avg});
        const q = {stacks: s.stacks, seat: s.seat, ante: s.ante, tour: tour(at.left), buyins: buyins(h, at.left), hand: s.hand, line: d.line, who: d.who, size: d.size};
        item.answers = {};
        for (const kind of KINDS) item.answers[kind] = s.n === 2 && kind !== "unknown" ? null : ask(q, kind);
        if (s.n === 2) { item.answers.std = item.answers.unknown; item.answers.chips = item.answers.unknown; }      // heads-up the kinds are one
        const u = item.answers.unknown;
        if (u) {
          item.judge = judge(d, u);
          /* A player who has still to answer the all-in (he raised or called before it) is left out of the
             question, and the page has no line with him in.  The truth lies between two questions: without
             him, and with him all-in as well.  Where both go on, a fold gave up at least the smaller of the
             two numbers; where they differ nothing is priced, and neither play is a mistake.  A call that is
             a fold even without him stays one. */
          if (d.left && d.leftOut && d.leftOut.length) {
            const hard = ask(Object.assign({}, q, {who: d.who.concat(d.leftOut).sort((a, b) => a - b)}), "unknown");
            const goes = (a) => a.play === "CALL" || a.play === "ALLIN", didIn = d.did !== "FOLD";
            if (hard) {
              item.hard = hard;
              if (goes(u) && goes(hard)) { if (!didIn) item.judge = hard.close || u.close ? {verdict: "close", cost: null} : {verdict: "other", cost: Math.max(0, Math.min(u.delta, hard.delta)), why: "at least: a call with the player who had still to answer all-in as well, too"}; }
              else if (goes(u) !== goes(hard)) item.judge = {verdict: "fine", cost: null, why: "a call without the player who had still to answer, a fold with him all-in as well: not priced"};
            }
          }
          /* would the play be another with a quarter fewer or a third more players left?  Asked where the
             money is near enough for the number to matter, and the table is not the last one */
          if (!at.late && at.left > s.n && at.left <= 2.6 * at.paid) {
            const lo = Math.max(s.n, Math.round(at.left * 0.75)), hi = Math.min(at.entries, Math.round(at.left * 1.33));
            const plays = [lo, hi].map((left) => { const a = ask(Object.assign({}, q, {tour: tour(left)}), "unknown"); return a ? SAME[a.play] : null; });
            if (plays.some((p) => p && p !== SAME[u.play])) item.swing = {lo, hi, plays};
          }
        }
      }
      row.decisions.push(item);
    }
    rows.push(row);
    if (say) say(`${i + 1} of ${hands.length} hands`);
  });
  return {stand, rows};
}

/* the kind of spot a decision is, for the sums */
function kindOfSpot(s, d) {
  const eff = s.stacks[s.seat];
  if (s.n === 2) return "Heads-up";
  if (d.line === "allin") return "Facing an all-in";
  if (d.line === "re_allin") return "After your raise, an all-in";
  if (d.line === "raise") return "Facing a small raise";
  if (d.line === "limp") return "Behind players who only called";
  if (s.seat === s.n - 2) return "First in, the small blind";
  return eff < 8 ? "First in with under 8bb" : eff < 13 ? "First in with 8 to 13bb" : "First in with 13bb or more";
}

/* ---------- the other players ---------- */

/* The first thing each of the other players did in a hand, where the solved game has an answer for it: he was
   first in with a stack the page itself plays all-in or fold, or only players all-in were in the pot before
   him.  With how wide a solid player plays there (the solved game, with the prizes as the tournament stood by
   the reader's reckoning) and how wide a player who plays for chips (the same table solved for chips alone),
   and, where his cards were shown, whether they are in the one range and in the other.  With two players at
   the table the two games are one, and nothing is counted.
   -> [{no, n, pos, stack, line, did, cards, stage, near, solid: {width, plays, at}, chips: {width, plays, at}}]
      did: "IN" (all-in, or the call of one), "OUT" (a fold), "OTHER" (first in, a call or a small raise)
      near: the prizes weigh on the play (near the money, the bubble, the final table)
      at: where in the range the cards lie that were shown, 0 its best hand and 1 its last (more: outside it) */
function fieldSpots(t, opt, say) {
  const {E, C} = coach(), stand = standing(t, opt), out = [];
  const hands = t.hands.filter((h) => h.hero);
  hands.forEach((h, i) => {
    const at = stand.at(h), tour = {left: at.left, paid: at.paid, entries: at.entries, avg: at.avg};
    let withPrizes = null, forChips = null;
    for (const name of h.n > 2 ? h.play : []) {
      if (name === h.hero) continue;
      const s = spot(h, name), d = s.decisions[0];
      if (!d || (d.line !== "open" && d.line !== "allin") || d.left) continue;
      const q = {hero: s.seat, line: d.line};
      if (d.line === "allin") q.from = d.who.slice();
      const answer = (table) => { const a = table.ask(q); while (!a.step(1000)) { /* until it is solved */ } return a.answer(); };
      withPrizes = withPrizes || C.table({stacks: s.stacks, profiles: s.stacks.map(() => null), ante: s.ante, tour});
      const solid = answer(withPrizes);
      if (solid.none || (d.line === "open" && solid.code.some((c) => c === "RAISE" || c === "RAISE_CALL"))) continue;      // deeper than all-in or fold
      forChips = forChips || C.table({stacks: s.stacks, profiles: s.stacks.map(() => null), ante: s.ante});
      const chips = answer(forChips), x = s.hand ? E.HAND_INDEX[s.hand] : -1;
      const read = (o) => {
        let width = 0, above = 0;
        for (let k = 0; k < 169; k++) {
          if (o.code[k] !== "FOLD") width += E.COMBOS[k] / 1326;
          if (x >= 0 && o.delta[k] > o.delta[x]) above += E.COMBOS[k] / 1326;
        }
        return {width, plays: x < 0 ? null : o.code[x] !== "FOLD", at: x < 0 || width < 1e-9 ? null : (above + E.COMBOS[x] / 2652) / width};
      };
      out.push({no: i + 1, n: s.n, pos: s.pos, stack: s.stacks[s.seat], line: d.line, cards: s.hand, stage: at.stage, near: at.stage === "near" || at.stage === "bubble" || at.stage === "final",
                did: d.did === "FOLD" ? "OUT" : d.line === "open" && d.did !== "ALLIN" ? "OTHER" : "IN", solid: read(solid), chips: read(chips)});
    }
    if (say) say(`${i + 1} of ${hands.length} hands`);
  });
  return out;
}

/* Spots counted: how often the players were in, and how often a solid player and one who plays for chips would
   have been.  share: the part of play for chips at which a player who holds the chips ranges that often, and
   the solved ones the rest of the time, is in as often as these players were.  error: what chance alone does to
   it (one standard error, with the page's own guess for a player of whom nothing is known as the spread). */
function tally(spots) {
  const guess = G.PROFILES.unknown.chips, t = {times: spots.length, inn: 0, other: 0, solid: 0, chips: 0, spread: 0, share: null, error: null};
  let v = 0;
  for (const x of spots) {
    if (x.did === "IN") t.inn++; else if (x.did === "OTHER") t.other++;
    t.solid += x.solid.width; t.chips += x.chips.width;
    const pr = (1 - guess) * x.solid.width + guess * x.chips.width;
    v += pr * (1 - pr);
  }
  t.spread = Math.sqrt(v);
  const gap = t.chips - t.solid;
  if (gap > 1e-9) { t.share = (t.inn - t.solid) / gap; t.error = t.spread / gap; }
  return t;
}
/* First in: the all-ins against the hands the solved game moves in with there.  -> {inn, other, solid, ratio,
   error}, or null where the solved game moves in with nothing.  error: what chance alone does to the ratio when
   the players hold the solved width (one standard error). */
function widthOf(spots) {
  let inn = 0, other = 0, solid = 0, v = 0;
  for (const x of spots) {
    if (x.did === "IN") inn++; else if (x.did === "OTHER") other++;
    solid += x.solid.width; v += x.solid.width * (1 - x.solid.width);
  }
  return solid > 1e-9 ? {inn, other, solid, ratio: inn / solid, error: Math.sqrt(v) / solid} : null;
}

/* ---------- the clock ---------- */

/* the hands' own times: how long a level lasts, how many hands it has, hands a minute by players at the table */
function pace(tournaments) {
  const gaps = new Map(), levels = [];
  for (const t of tournaments) {
    const hands = t.hands, first = new Map(), count = new Map();
    for (const h of hands) { if (!first.has(h.level)) first.set(h.level, h.time); count.set(h.level, (count.get(h.level) || 0) + 1); }
    for (const [level, time] of first) if (first.has(level + 1) && first.has(level - 1)) levels.push({tournament: t.tournament, level, seconds: (first.get(level + 1) - time) / 1000, hands: count.get(level)});
    for (let i = 1; i < hands.length; i++) {
      const a = hands[i - 1], b = hands[i], sec = (b.time - a.time) / 1000;
      if (a.table !== b.table || sec <= 0 || sec > 240) continue;                 // a move to another table, or a break
      const g = gaps.get(a.n) || {k: 0, sec: 0};
      g.k++; g.sec += sec; gaps.set(a.n, g);
    }
  }
  return {levels, gaps};
}

/* ---------- words ---------- */

function showHands(t) {
  const out = [`Tournament ${t.tournament}, ${t.name}: ${plural(t.hands.length, "hand")}` + (t.summary ? `, ${thousands(t.summary.entries)} entries, you were ${t.summary.place}${ordinal(t.summary.place)}` : "")];
  t.hands.forEach((h, i) => {
    if (!h.hero) { out.push(`${lead(i + 1, 4)}  not read`); return; }
    const s = spot(h), mine = h.chips[h.hero], after = h.end[h.hero];
    const acts = s.decisions.map((d) => `${before(s, d)}: ${SAID[d.did]}${d.to && d.did === "RAISE" ? " to " + round(d.to, 1) + "bb" : ""}`).join("; ") || "no decision before the flop";
    out.push(`${lead(i + 1, 4)}  ${h.clock}  L${pad(h.level, 2)} ${pad(`${h.sb}/${h.bb}(${h.ante})`, 17)} table ${pad(h.table, 4)} ${h.n}  ${pad(s.pos, 5)} ${lead(round(mine / h.bb, 1).toFixed(1), 5)}bb  ${pad(h.holding, 4)} ${acts}  -> ${after === 0 ? "out" : round(after / h.bb, 1) + "bb"}${h.streets.length ? " (flop seen)" : ""}`);
  });
  return out.join("\n");
}
/* an answer in a few characters: the play and its number; an answer by rule has no number of its own */
const cell = (a) => (a ? `${SAID[a.play]}${a.rule ? " (rule)" : " " + signed(a.delta)}${a.close ? "~" : ""}` : "-");
function showReview(t, res) {
  const {stand, rows} = res, out = [];
  out.push(`Tournament ${t.tournament}, ${t.name}`);
  out.push(`  taken: ${stand.took.join("; ")}.`);
  const sums = {asked: 0, same: 0, close: 0, fine: 0, other: 0, unasked: 0, cost: 0, costB: 0, swing: 0};
  const by = new Map(), stages = new Map(), list = [];
  const add = (map, key, j, cost, costB) => { const g = map.get(key) || {k: 0, same: 0, more: 0, less: 0, cost: 0, costB: 0}; g.k++; if (j.verdict === "same" || j.verdict === "close" || j.verdict === "fine") g.same++; else { if (j.dir > 0) g.more++; else if (j.dir < 0) g.less++; g.cost += cost; g.costB += costB; } map.set(key, g); };
  out.push("");
  out.push(`   no  level              n  seat   stack  hand  what happened                         you       the page (unknown)   solid          for chips      where`);
  for (const r of rows) {
    const h = r.hand, s = r.spot;
    for (const d of r.decisions) {
      const where = `${r.at.stage}, ${r.at.left} left`;
      if (!d.answers || !d.answers.unknown) {
        sums.unasked++;
        out.push(`${lead(r.no, 5)}  L${pad(h.level, 2)} ${pad(`${h.sb}/${h.bb}`, 12)} ${h.n}  ${pad(s.pos, 5)} ${lead(s.stacks[s.seat].toFixed(1), 5)}  ${pad(s.hand || "?", 4)}  ${pad(before(s, d).slice(0, 36), 36)}  ${pad(SAID[d.did], 8)}  not asked`);
        continue;
      }
      const u = d.answers.unknown, j = d.judge;
      const pushed = d.did === "ALLIN" || d.did === "RAISE" || (d.did === "CALL");
      j.dir = j.verdict === "other" ? (pushed ? 1 : -1) : 0;
      const costB = j.cost != null && u.buyins != null ? j.cost * u.buyins : 0;
      sums.asked++; sums[j.verdict]++;
      if (j.verdict === "other") { sums.cost += j.cost || 0; sums.costB += costB; }
      if (d.swing) sums.swing++;
      add(by, kindOfSpot(s, d), j, j.cost || 0, costB);
      add(stages, r.at.stage, j, j.cost || 0, costB);
      const mark = j.verdict === "same" ? "=" : j.verdict === "close" ? "~" : j.verdict === "fine" ? "+" : "x";
      out.push(`${lead(r.no, 5)}  L${pad(h.level, 2)} ${pad(`${h.sb}/${h.bb}`, 12)} ${h.n}  ${pad(s.pos, 5)} ${lead(s.stacks[s.seat].toFixed(1), 5)}  ${pad(s.hand, 4)}  ${pad(before(s, d).slice(0, 36), 36)}  ${pad(SAID[d.did], 8)}${mark} ${pad(cell(u, d.line), 19)}  ${pad(cell(d.answers.std, d.line), 13)}  ${pad(cell(d.answers.chips, d.line), 13)}  ${where}` +
               (j.verdict === "other" && j.cost != null ? `   gave up ${j.cost.toFixed(2)}bb${u.buyins != null ? `, ${(100 * costB).toFixed(1)}% of a buy-in` : ""}${j.why ? " (" + j.why + ")" : ""}` : j.verdict === "other" || j.verdict === "fine" ? `   ${j.why || ""}` : "") +
               (d.swing ? `   [depends on the players left: ${d.swing.plays.map((p, k) => `${SAID[p] || "?"} with ${k ? d.swing.hi : d.swing.lo}`).join(", ")}]` : ""));
      for (const note of d.notes || []) out.push(`${" ".repeat(64)}(${note})`);
      if (j.verdict === "other") list.push({no: r.no, s, d, u, j, costB, at: r.at, h});
    }
  }
  out.push("");
  out.push(`  ${plural(sums.asked, "decision")} asked${sums.unasked ? ` (${sums.unasked} more are spots the page has no line for)` : ""}: ${sums.same} the page's play, ${sums.close + sums.fine} as good (a close hand, an all-in that earns where the page raises small, or a play the page cannot price because a player had still to answer), ${sums.other} another.`);
  out.push(`  Given up by the page's numbers against unknown players (an all-in or the call of one against a fold): ${sums.cost.toFixed(2)}bb of prize money, ${(100 * sums.costB).toFixed(0)}% of a buy-in.` + (sums.swing ? ` ${plural(sums.swing, "play")} would be another with a quarter fewer or a third more players left: marked.` : ""));
  const table = (title, map, order) => {
    out.push("");
    out.push(`  ${pad(title, 34)} spots  the page's  more  less  given up (% of a buy-in)`);
    for (const key of order.filter((k) => map.has(k))) { const g = map.get(key); out.push(`  ${pad(key, 34)} ${lead(g.k, 5)}  ${lead(g.same, 10)}  ${lead(g.more, 4)}  ${lead(g.less, 4)}  ${lead((100 * g.costB).toFixed(1), 8)}`); }
  };
  table("By kind of spot", by, ["Facing an all-in", "Facing a small raise", "After your raise, an all-in", "Behind players who only called", "First in with under 8bb", "First in with 8 to 13bb", "First in with 13bb or more", "First in, the small blind", "Heads-up"]);
  table("By stage", stages, G.STAGE_KEYS);
  list.sort((a, b) => b.costB - a.costB || (b.j.cost || 0) - (a.j.cost || 0));
  if (list.length) {
    out.push("");
    out.push("  The plays that were not the page's, the costliest first (unknown / solid / for chips):");
    for (const x of list.slice(0, 25)) {
      const three = KINDS.map((k) => cell(x.d.answers[k])).join(" / ");
      out.push(`    hand ${lead(x.no, 3)}: ${pad(x.s.hand, 4)} ${pad(x.s.pos, 5)} of ${x.s.n}, ${x.s.stacks[x.s.seat].toFixed(1)}bb, ${before(x.s, x.d)}: you ${SAID[x.d.did]}; ${three}; ${x.at.stage}, ${x.at.left} left` +
               (x.j.cost != null ? `; ${x.j.cost.toFixed(2)}bb, ${(100 * x.costB).toFixed(1)}% of a buy-in` : `; ${x.j.why || "not priced"}`) + (x.d.swing ? " [depends on the players left]" : ""));
    }
  }
  return {text: out.join("\n"), sums};
}
function showPace(tournaments) {
  const p = pace(tournaments), out = [];
  for (const t of tournaments) {
    const first = new Map(), count = new Map();
    for (const h of t.hands) { if (!first.has(h.level)) first.set(h.level, h); count.set(h.level, (count.get(h.level) || 0) + 1); }
    out.push(`Tournament ${t.tournament}, ${t.name}: levels ${t.hands[0].level} to ${t.hands[t.hands.length - 1].level}`);
    for (const [level, h] of first) out.push(`  level ${lead(level, 2)}  ${pad(`${h.sb}/${h.bb}(${h.ante})`, 18)} first seen ${h.clock}  ${plural(count.get(level), "hand")}`);
  }
  const mid = p.levels.map((l) => l.seconds).sort((a, b) => a - b);
  if (mid.length) out.push(`A level, from its first hand to the next level's first (${mid.length} levels seen whole): ${Math.round(mid[Math.floor(mid.length / 2)])} seconds in the middle, ${Math.round(mid[0])} to ${Math.round(mid[mid.length - 1])}; ${(sum(p.levels.map((l) => l.hands)) / p.levels.length).toFixed(1)} hands on average.`);
  out.push("Hands a minute, from the start of one hand to the start of the next at the same table:");
  for (const n of Array.from(p.gaps.keys()).sort((a, b) => b - a)) { const g = p.gaps.get(n); out.push(`  ${n} players: ${(60 * g.k / g.sec).toFixed(2)} (${plural(g.k, "hand")})`); }
  return out.join("\n");
}
/* the count of the other players: their calls of an all-in and their first all-ins, beside the two kinds */
function showField(lists) {
  const all = [].concat(...lists), out = [];
  const row = (label, g) => `  ${pad(label, 36)} ${lead(g.times, 5)}  ${lead(g.inn, 6)}  ${lead(g.solid.toFixed(1), 13)}  ${lead(g.chips.toFixed(1), 17)}`;
  out.push(`The other players, by the first thing each did in a hand (three players or more at the table).`);
  out.push("");
  out.push(`  ${pad("Facing an all-in", 36)} times  called  solid players  players for chips`);
  const calls = all.filter((x) => x.line === "allin"), c = tally(calls);
  out.push(row("Near the money, bubble, final table", tally(calls.filter((x) => x.near))));
  out.push(row("Early, and in the money", tally(calls.filter((x) => !x.near))));
  out.push(row("All", c));
  if (c.share != null && c.chips - c.solid >= 1) out.push(`  As a share of play for chips: ${c.share.toFixed(2)}, give or take ${c.error.toFixed(2)} (the page takes ${G.PROFILES.unknown.chips} for a player of whom nothing is known).`);
  else out.push(`  Too few all-ins faced to say how often these players call for chips.`);
  const shown = calls.filter((x) => x.did === "IN" && x.cards);
  if (shown.length) {
    const both = shown.filter((x) => x.solid.plays).length, chipsOnly = shown.filter((x) => !x.solid.plays && x.chips.plays), neither = shown.filter((x) => !x.solid.plays && !x.chips.plays);
    out.push(`  Of ${plural(shown.length, "call")} with the cards shown: ${both} a solid player makes too, ${chipsOnly.length} for chips alone${chipsOnly.length ? " (" + chipsOnly.map((x) => x.cards).join(", ") + ")" : ""}, ${neither.length} in neither range${neither.length ? " (" + neither.map((x) => x.cards).join(", ") + ")" : ""}.`);
  }
  out.push("");
  out.push(`  ${pad("First in, all-in or fold", 36)} times  all-in  the solved game  a call or a small raise`);
  const opens = all.filter((x) => x.line === "open");
  for (const [label, list] of [["Near the money, bubble, final table", opens.filter((x) => x.near)], ["Early, and in the money", opens.filter((x) => !x.near)], ["All", opens]]) {
    const w = widthOf(list) || {inn: 0, other: 0, solid: 0};
    out.push(`  ${pad(label, 36)} ${lead(list.length, 5)}  ${lead(w.inn, 6)}  ${lead(w.solid.toFixed(1), 15)}  ${lead(w.other, 12)}`);
  }
  const o = widthOf(opens);
  if (o && o.solid >= 5) out.push(`  They move all-in first ${o.ratio.toFixed(2)} times as often as the solved game, give or take ${o.error.toFixed(2)}.`);
  const lies = opens.filter((x) => x.did === "IN" && x.solid.at != null).map((x) => x.solid.at);
  if (lies.length >= 8) out.push(`  ${lies.length} first all-ins were called and shown: they lie at ${(sum(lies) / lies.length).toFixed(2)} of the solved range on average (0.50 if they held all of it).`);
  out.push("");
  out.push(`${plural(all.length, "spot")} counted. How many players were left is the reader's reckoning, so near the money the two columns are rough. A count of one tournament says little: every tournament's files add to it.`);
  return out.join("\n");
}

/* ---------- the command ---------- */

function main(argv) {
  const cmd = argv[0], files = [], opt = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--paid" || a === "--entries" || a === "--place" || a === "--late" || a === "--chips") { opt[a.slice(2)] = Number(argv[++i]); if (!(opt[a.slice(2)] > 0)) { console.error(`${a} wants a number`); return 2; } }
    else if (a === "--alive") { opt.alive = Number(argv[++i]); if (!(opt.alive > 0 && opt.alive <= 1)) { console.error("--alive wants a share between 0 and 1"); return 2; } }
    else if (a.startsWith("--")) { console.error(`unknown option ${a}`); return 2; }
    else files.push(a);
  }
  if (!["check", "hands", "review", "field", "pace"].includes(cmd) || !files.length) {
    console.error("usage: node tools/hyper_history.js check|hands|review|field|pace FILE... [--paid N] [--entries N] [--place N]");
    return 2;
  }
  const texts = files.map((f) => ({name: path.basename(f), text: fs.readFileSync(f, "utf8")}));
  const g = gather(texts);
  const hands = sum(g.tournaments.map((t) => t.hands.length));
  if (cmd === "check" || g.problems.length) {
    for (const t of g.tournaments) console.log(`tournament ${t.tournament}, ${t.name}: ${plural(t.hands.length, "hand")} in ${plural(t.files, "file")}, levels ${t.hands[0].level} to ${t.hands[t.hands.length - 1].level}` + (t.summary ? `; summary: ${thousands(t.summary.entries)} entries, ${t.summary.place}${ordinal(t.summary.place)} place` : "; no summary"));
    for (const n of g.notes) console.log("note: " + n);
    if (g.problems.length) {
      console.log(`${plural(g.problems.length, "finding")}:`);
      for (const p of g.problems.slice(0, 60)) console.log("  " + p);
      if (g.problems.length > 60) console.log(`  ... and ${g.problems.length - 60} more`);
      if (cmd !== "check") console.log("Nothing is asked of files with a finding: the reader has to be taught the line first, from this file.");
      return 1;
    }
    console.log(`${plural(hands, "hand")} read, every line one the reader has seen, every chip accounted for.`);
    return 0;
  }
  for (const n of g.notes) console.log("note: " + n);
  if (cmd === "hands") { for (const t of g.tournaments) console.log(showHands(t) + "\n"); return 0; }
  if (cmd === "pace") { console.log(showPace(g.tournaments)); return 0; }
  const tick = process.stderr.isTTY ? (text) => process.stderr.write("\r" + text + "   ") : null;
  try {
    if (cmd === "review") {
      for (const t of g.tournaments) { const res = review(t, opt, tick); if (tick) process.stderr.write("\r" + " ".repeat(40) + "\r"); console.log(showReview(t, res).text + "\n"); }
      return 0;
    }
    const lists = g.tournaments.map((t) => fieldSpots(t, opt, tick));
    if (tick) process.stderr.write("\r" + " ".repeat(40) + "\r");
    console.log(showField(lists));
    return 0;
  } catch (e) { console.error(String(e.message || e)); return 1; }
}

/* (the exit code is set and the process left to end by itself: process.exit() would cut a long output short in a pipe) */
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = {readHand, readHistory, readSummary, gather, whole, standing, spot, before, ask, judge, review, kindOfSpot, fieldSpots, tally, widthOf, pace, showHands, showReview, showPace, showField, chart, main, coach, KINDS, COMMITS};
