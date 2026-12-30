#!/usr/bin/env node
// GGPoker's own files of Spin & Gold games, read after the games are over.
//
//   node tools/spin6_history.js check  FILE...                         are the files whole: every line one this reader has seen, every chip accounted for
//   node tools/spin6_history.js hands  FILE...                         every hand on a line: blinds, your seat, stack and cards, what happened, how it ended
//   node tools/spin6_history.js review FILE... [--game x4] [--record FILE]   your decisions before the flop, asked of the coach at the real table
//   node tools/spin6_history.js field  FILE... [--game x4]             what the other players did, against a solid player's ranges and those of one who plays for chips
//   node tools/spin6_history.js pace   FILE...                         the levels by the clock, and how many hands a minute were dealt
//
// A FILE is a hand history (PokerCraft in the GGPoker client: the game type, the dates and the buy-in, Show,
// select the games, "Download History") or a game summary (the button beside it, "Download Game Summaries").
// Both kinds can be named together; they are put together by the tournament's number.
//
// What it does.  It reads every hand: seats, chips, blinds, every action, the cards that were shown.  It
// checks its own reading against the file (every pot is what was put in, every hand starts with the chips the
// one before ended with, the chips in play never change), so a line it reads wrongly does not pass in silence.
// For each of your decisions before the flop it makes the question the page would be asked with the table
// typed exactly (stacks in big blinds in the order of play, what happened before you) and asks the coach, for
// players of whom nothing is known, for solid ones and for players who play for chips.  --record sets a file
// of recorded games (the page's "Download the file") beside it: which hand was which, and how far what was
// typed was from the table.  field counts the other players: how often they moved all-in first and how often
// they called an all-in, beside how often a solid player would have and one who plays for chips, and the cards
// they showed.  It is the count behind the page's guess for a player of whom nothing is known; it needs the
// files of many games before it says anything.
//
// What it does not.  A line that was never seen in a real file is said, not guessed: the format was learned
// from real files, not from memory (the playbook, "Reading the hand history", lists what they held).  A spot
// the page has no line for (a raise and a re-raise, a raise after your call) is not asked.  Nothing after the
// flop is judged.  The wheel is not in a hand history: it comes from the game's summary (prize pool over
// buy-in), from --game, or from the recorded game the hands match.  This is a review of games that are over;
// nothing here reads a screen, a client or a game that is running.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const six = path.join(ROOT, "guide", "six");
const R = require(path.join(six, "record.js"));
const K = require(path.join(six, "coach.js"));
const Games = require(path.join(__dirname, "spin6_games.js"));

const RANKS = "AKQJT98765432";
const CARD = "[2-9TJQKA][cdhs]";
const AMT = "(\\d[\\d,]*)";
const num = (s) => Number(String(s).replace(/,/g, ""));
const round = (x, digits) => { const p = Math.pow(10, digits); return Math.round(x * p) / p; };
const two = (x) => String(x).padStart(2, "0");
const pad = (text, n) => String(text).padEnd(n);
const lead = (text, n) => String(text).padStart(n);
const sum = (list) => list.reduce((a, x) => a + x, 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
/* a number with its sign: +0.42, -1.3, 0 */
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

/* ---------- a hand history, line by line ---------- */

const HEAD = new RegExp("^Poker Hand #(\\w+): Tournament #(\\d+), (.+) (Hold'em No Limit) - Level(\\d+)\\(" + AMT + "\\/" + AMT + "\\) - (\\d{4})\\/(\\d\\d)\\/(\\d\\d) (\\d\\d):(\\d\\d):(\\d\\d)$");
const TABLE = /^Table '([^']*)' (\d+)-max Seat #(\d+) is the button$/;
const SEAT = new RegExp("^Seat (\\d+): (.+) \\(" + AMT + " in chips\\)$");
const POST = new RegExp("^posts (small blind|big blind) " + AMT + "$");
const DEALT = new RegExp("^(?: ?| \\[(" + CARD + ") (" + CARD + ")\\])$");
const FLOP = new RegExp("^\\*\\*\\* FLOP \\*\\*\\* \\[(" + CARD + ") (" + CARD + ") (" + CARD + ")\\]$");
const TURN = new RegExp("^\\*\\*\\* TURN \\*\\*\\* \\[(" + CARD + ") (" + CARD + ") (" + CARD + ")\\] \\[(" + CARD + ")\\]$");
const RIVER = new RegExp("^\\*\\*\\* RIVER \\*\\*\\* \\[(" + CARD + ") (" + CARD + ") (" + CARD + ") (" + CARD + ")\\] \\[(" + CARD + ")\\]$");
const BACK = new RegExp("^Uncalled bet \\(" + AMT + "\\) returned to (.+)$");
const CALLS = new RegExp("^calls " + AMT + "( and is all-in)?$");
const BETS = new RegExp("^bets " + AMT + "( and is all-in)?$");
const RAISES = new RegExp("^raises " + AMT + " to " + AMT + "( and is all-in)?$");
const SHOWS = new RegExp("^shows \\[(" + CARD + ") (" + CARD + ")\\](?: \\((.+)\\))?$");
/* one card, shown by a player who had folded (seen once in a real file: after the river of a pot between two
   players all-in, the small blind, who had folded before the flop, "shows [Qh] (a pair of Kings)") */
const FLASHES = new RegExp("^shows \\[(" + CARD + ")\\] \\((.+)\\)$");
const TOOK = new RegExp("^collected " + AMT + " from pot$");
const TOTAL = new RegExp("^Total pot " + AMT + " \\| Rake " + AMT + " \\| Jackpot " + AMT + " \\| Bingo " + AMT + " \\| Fortune " + AMT + " \\| Tax " + AMT + "$");
const BOARD = new RegExp("^Board \\[(" + CARD + "(?: " + CARD + ")*)\\]$");
const ROW = /^Seat (\d+): (.+)$/;
const ROLES = /^((?: \((?:button|small blind|big blind)\))*)( .+)$/;
const ENDS = [
  [/^ folded before Flop(?: \(didn't bet\))?$/, () => ({})],
  [/^ folded on the (?:Flop|Turn|River)$/, () => ({})],
  [new RegExp("^ collected \\(" + AMT + "\\)$"), (m) => ({won: num(m[1])})],
  [new RegExp("^ won \\(" + AMT + "\\)$"), (m) => ({won: num(m[1])})],
  [new RegExp("^ showed \\[(" + CARD + ") (" + CARD + ")\\] and won \\(" + AMT + "\\) with .+$"), (m) => ({showed: [m[1], m[2]], won: num(m[3])})],
  [new RegExp("^ showed \\[(" + CARD + ") (" + CARD + ")\\] and lost with .+$"), (m) => ({showed: [m[1], m[2]]})],
  /* the winner of a pot that nobody called to the end, who showed his cards all the same, both or one (seen in
     two real files: only this row says so, the play has no line for it, and no hand is named) */
  [new RegExp("^ showed \\[(" + CARD + ")(?: (" + CARD + "))?\\] and won \\(" + AMT + "\\)$"), (m) => ({bared: m[2] ? [m[1], m[2]] : [m[1]], won: num(m[3])})],
];

/* One hand from its lines ({no, text}).  -> {hand, problems}; hand is null where its first two lines are not a hand's */
function readHand(block) {
  const problems = [];
  const bad = (l, why) => problems.push(`line ${l.no}: ${why}: ${JSON.stringify(l.text)}`);
  let m = HEAD.exec(block[0].text);
  if (!m) { bad(block[0], "not the first line of a hand"); return {hand: null, problems}; }
  const h = {at: block[0].no, id: m[1], tournament: m[2], name: m[3], level: +m[5], sb: num(m[6]), bb: num(m[7]),
             time: Date.UTC(+m[8], +m[9] - 1, +m[10], +m[11], +m[12], +m[13]), day: `${m[8]}-${m[9]}-${m[10]}`, clock: `${m[11]}:${m[12]}:${m[13]}`,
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
      if (m) h.posts.push({name: nm, what: m[1] === "small blind" ? "sb" : "bb", amount: num(m[2])});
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
        /* both cards of a hand that was folded, with what they make: his choice to show them after the river.
           No hand at the showdown, and the summary still says "folded" */
        if (m[3] && h.events.some((e) => e.type === "act" && e.act === "fold" && e.name === nm)) h.flashed.push({name: nm, card: m[1], cards: [m[1], m[2]]});
        else h.shows.push({name: nm, cards: [m[1], m[2]]});
        continue;
      }
    }
    if (stage === "play") {
      /* a card of a hand that was folded: no hand at the showdown, and the summary still says "folded" */
      const fl = player(t, ": ");
      m = fl && h.events.some((e) => e.type === "act" && e.act === "fold" && e.name === fl) ? FLASHES.exec(t.slice(fl.length + 2)) : null;
      if (m) { h.flashed.push({name: fl, card: m[1]}); continue; }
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
  if (stage !== "summary") problems.push(`line ${h.at}: the hand that starts here ends before its summary`);
  settle(h, problems);
  return {hand: h, problems};
}

/* The seats in the order of play, and every chip of the hand: what each player put in, what came back and who
   took the pot.  What the file says twice is compared (the blinds against the button, the pot against what
   was put in, the summary against the play). */
function settle(h, problems) {
  const say = (text) => problems.push(`line ${h.at} (hand ${h.id}): ${text}`);
  const seats = h.seats.map((s) => s.seat).sort((a, b) => a - b), n = seats.length;
  h.n = n; h.chips = {}; h.put = {}; h.end = {}; h.play = []; h.hero = null; h.cards = null; h.holding = null;
  for (const s of h.seats) { h.chips[s.name] = s.chips; h.put[s.name] = 0; }
  if (n < 2 || new Set(seats).size !== n || Object.keys(h.chips).length !== n) { say("fewer than two players, or a seat or a name twice"); return; }
  if (n > h.max) say(`${n} players at a table for ${h.max}`);
  /* the order of play before the flop: from the seat after the big blind round to the blinds */
  if (!seats.includes(h.button)) { say(`the button is on seat ${h.button}, where nobody sits: not seen in a real file, and not read`); return; }
  const after = seats.filter((s) => s > h.button).concat(seats.filter((s) => s <= h.button));
  const order = n === 2 ? [after[1], after[0]] : after.slice(2).concat(after.slice(0, 2));
  const nameAt = new Map(h.seats.map((s) => [s.seat, s.name]));
  h.play = order.map((s) => nameAt.get(s));
  /* the blinds: one small and one big, from the two seats that are last to act before the flop */
  const sb = h.posts.filter((p) => p.what === "sb"), bb = h.posts.filter((p) => p.what === "bb");
  if (sb.length !== 1 || bb.length !== 1 || h.posts.length !== 2) say("not one small blind and one big blind");
  else {
    if (sb[0].name !== h.play[n - 2] || bb[0].name !== h.play[n - 1]) say("the blinds are not posted by the two seats after the button");
    if (sb[0].amount !== Math.min(h.sb, h.chips[sb[0].name]) || bb[0].amount !== Math.min(h.bb, h.chips[bb[0].name])) say("a blind that is neither the level's nor the player's last chips");
  }
  /* the cards: every player is dealt in, one of them shows his own */
  const mine = h.dealt.filter((d) => d.cards);
  if (h.dealt.length !== n || new Set(h.dealt.map((d) => d.name)).size !== n) say("not every player is dealt cards once");
  if (mine.length !== 1) say(`${mine.length} players are dealt cards that are shown: the player whose history it is cannot be told`);
  else { h.hero = mine[0].name; h.cards = mine[0].cards; h.holding = chart(mine[0].cards[0], mine[0].cards[1]); }
  /* the chips */
  const bet = {};
  for (const nm of h.play) bet[nm] = 0;
  for (const p of h.posts) { h.put[p.name] += p.amount; bet[p.name] += p.amount; }
  const top = () => Math.max.apply(null, Object.values(bet));
  /* before the flop the bet is the level's big blind, also where the big blind had fewer chips than that to post
     (seen in a real file: the big blind posts 29 at 30/60, and an all-in of 573 "raises 513 to 573") */
  let pre = true;
  for (const e of h.events) {
    if (e.type === "street") { for (const nm of h.play) bet[nm] = 0; pre = false; continue; }
    if (e.type === "back") {
      const sorted = Object.values(bet).sort((a, b) => b - a);
      if (bet[e.name] !== sorted[0] || e.amount !== sorted[0] - sorted[1]) say(`${e.amount} returned to ${e.name}: not the part of the highest bet that nobody matched`);
      h.put[e.name] -= e.amount; bet[e.name] -= e.amount;
      continue;
    }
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
    const at = h.play.indexOf(r.name), want = at === n - 1 ? "big blind" : at === n - 2 ? "small blind" : null;
    if (r.roles.filter((x) => x !== "button").join() !== (want || "") || (r.roles.includes("button") && r.seat !== h.button)) say(`the summary calls ${r.name} ${r.roles.join(" and ") || "no blind"}`);
  }
  h.shown = {};
  for (const s of h.shows) h.shown[s.name] = s.cards;
  /* cards a winner showed whom nobody had called: his choice to show, so no hand at a showdown */
  h.bared = h.rows.filter((r) => r.bared).map((r) => ({name: r.name, cards: r.bared}));
}

/* A file of hands: the text as GGPoker writes it, the newest hand first, an empty line between two hands. */
function readHistory(text) {
  const hands = [], problems = [];
  let block = [];
  const lines = String(text).replace(/^\ufeff/, "").split(/\r?\n/);
  const close = () => {
    if (!block.length) return;
    const r = readHand(block);
    if (r.hand) hands.push(r.hand);
    problems.push(...r.problems);
    block = [];
  };
  lines.forEach((t, i) => { if (t.trim() === "") close(); else block.push({no: i + 1, text: t}); });
  close();
  return {hands, problems};
}

/* ---------- a game summary ---------- */

const S_HEAD = /^Tournament #(\d+), (.+), (Hold'em No Limit)$/;
const MONEY = "\\$(\\d[\\d,]*(?:\\.\\d+)?)";
const S_LINES = [
  [new RegExp("^Buy-in: " + MONEY + "$"), (s, m) => { s.buyin = num(m[1]); }],
  [/^(\d+) Players$/, (s, m) => { s.players = +m[1]; }],
  [new RegExp("^Total Prize Pool: " + MONEY + "$"), (s, m) => { s.pool = num(m[1]); }],
  [/^Tournament started (\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)$/, (s, m) => { s.started = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]); s.day = `${m[1]}-${m[2]}-${m[3]}`; s.clock = `${m[4]}:${m[5]}:${m[6]}`; }],
  [new RegExp("^(\\d+)(?:st|nd|rd|th) : (.+), " + MONEY + "$"), (s, m) => { s.paid = {place: +m[1], name: m[2], money: num(m[3])}; }],
  [/^You finished in (\d+)(?:st|nd|rd|th) place\.$/, (s, m) => { s.place = +m[1]; }],
];
/* The wheel a prize pool stands for: x4 is a pool of four buy-ins. */
function wheelOf(buyin, pool) {
  if (!(buyin > 0 && pool > 0)) return null;
  const times = pool / buyin, name = times >= 100 ? "x100" : "x" + round(times, 2);
  return Object.prototype.hasOwnProperty.call(K.GAMES, name) ? name : null;
}
function readSummary(text) {
  const lines = String(text).replace(/^\ufeff/, "").split(/\r?\n/).map((t, i) => ({no: i + 1, text: t.replace(/\s+$/, "")})).filter((l) => l.text !== "");
  const s = {tournament: null, name: null, buyin: null, players: null, pool: null, started: null, paid: null, place: null, game: null, prize: null}, problems = [];
  const m = lines.length ? S_HEAD.exec(lines[0].text) : null;
  if (!m) return {summary: null, problems: ["not the first line of a game summary"]};
  s.tournament = m[1]; s.name = m[2];
  for (const l of lines.slice(1)) {
    const hit = S_LINES.find(([re]) => re.test(l.text));
    if (hit) hit[1](s, hit[0].exec(l.text));
    else problems.push(`line ${l.no}: in a game summary, a line this reader has not seen: ${JSON.stringify(l.text)}`);
  }
  if (s.buyin == null || s.pool == null || s.place == null) problems.push("the summary does not say buy-in, prize pool and place");
  s.game = wheelOf(s.buyin, s.pool);
  if (s.buyin > 0 && s.pool > 0 && !s.game) problems.push(`a prize pool of ${round(s.pool / s.buyin, 2)} buy-ins: no wheel the page knows`);
  if (s.paid && s.buyin > 0) s.prize = round(s.paid.money / s.buyin, 4);
  if (s.paid && s.place != null && s.paid.place !== s.place) problems.push(`paid as ${s.paid.place}, finished as ${s.place}`);
  if (s.game && s.place != null) {
    const pays = R.prizeOf(K.GAMES[s.game].prizes, s.place);
    if ((s.prize || 0) !== pays) problems.push(`place ${s.place} of a ${s.game} game pays ${pays} buy-ins, the summary says ${s.prize || 0}`);
  }
  return {summary: s, problems};
}

/* ---------- the files of some games, put together ---------- */

const WHEELS_BY_CHIPS = (chips) => Object.keys(K.GAMES).filter((g) => K.GAMES[g].chips === chips);

/* What a text is: "history", "summary", or null */
function kindOf(text) {
  const first = String(text).replace(/^\ufeff/, "").split(/\r?\n/).find((t) => t.trim() !== "") || "";
  return HEAD.test(first) ? "history" : S_HEAD.test(first.replace(/\s+$/, "")) ? "summary" : null;
}

/* texts: [{name, text}] -> {games: [a tournament each], problems: [...]}.  A game: {tournament, name, hands
   (the oldest first), summary, hero, chips (what a player started with), total, players, game (the wheel, where
   something says it), place, prize, problems}. */
function gather(texts, opt) {
  const by = new Map(), problems = [];
  const game = (id) => { if (!by.has(id)) by.set(id, {tournament: id, name: null, hands: [], summary: null, files: [], problems: []}); return by.get(id); };
  for (const f of texts) {
    const what = kindOf(f.text);
    if (what === "history") {
      const r = readHistory(f.text);
      for (const p of r.problems) problems.push(`${f.name}: ${p}`);
      for (const h of r.hands) { const g = game(h.tournament); g.hands.push(h); if (!g.files.includes(f.name)) g.files.push(f.name); }
    } else if (what === "summary") {
      const r = readSummary(f.text);
      for (const p of r.problems) problems.push(`${f.name}: ${p}`);
      if (r.summary) { const g = game(r.summary.tournament); if (g.summary) problems.push(`${f.name}: a second summary of tournament ${g.tournament}`); else g.summary = r.summary; }
    } else problems.push(`${f.name}: neither a hand history nor a game summary as GGPoker writes them`);
  }
  const games = Array.from(by.values()).filter((g) => g.hands.length || g.summary);
  for (const g of games) { whole(g, opt || {}); for (const p of g.problems) problems.push(`tournament ${g.tournament}: ${p}`); }
  games.sort((a, b) => a.started - b.started || (a.tournament < b.tournament ? -1 : 1));
  return {games, problems};
}

/* how far the player who is i-th of n in the order of play sits to the left of the button: 0 the small blind
   (heads-up the big blind), the button itself the furthest.  The solver's count and the simulator's. */
const leftOf = (i, n) => (n === 2 ? (i === 1 ? 0 : 1) : (i - (n - 2) + n) % n);

/* a game as a whole: its hands in order, each starting with the chips the one before ended with */
function whole(g, opt) {
  const say = (text) => g.problems.push(text);
  g.hands.sort((a, b) => a.time - b.time || (a.id.length - b.id.length) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const first = g.hands[0], s = g.summary;
  g.name = first ? first.name : s.name;
  g.started = s && s.started != null ? s.started : first ? first.time : 0;
  g.day = first ? first.day : s.day; g.clock = first ? first.clock : s.clock;
  g.hero = null; g.chips = null; g.total = null; g.players = first ? first.n : s.players; g.game = null; g.place = null; g.prize = null; g.over = false;
  if (new Set(g.hands.map((h) => h.id)).size !== g.hands.length) say("a hand is there twice");
  if (first) {
    g.hero = first.hero;
    g.total = sum(Object.values(first.chips));
    g.chips = g.total / first.max;                 // a game starts with every seat taken: what one player started with
    for (let i = 0; i < g.hands.length; i++) {
      const h = g.hands[i], next = g.hands[i + 1];
      if (h.hero !== g.hero) say(`hand ${i + 1}: another player's cards are shown than in the first hand`);
      if (h.name !== g.name || (i && h.table !== first.table)) say(`hand ${i + 1}: another game or table than the first hand's`);
      if (sum(Object.values(h.chips)) !== g.total) say(`hand ${i + 1}: ${sum(Object.values(h.chips))} chips in play, ${g.total} in the first hand`);
      if (K.BLINDS[h.level - 1] !== h.bb || h.sb * 2 !== h.bb) say(`hand ${i + 1}: level ${h.level} is ${h.sb}/${h.bb} here, not the level of GGPoker's list as the page has it`);
      if (!next) continue;
      if (next.level < h.level) say(`hand ${i + 2}: an earlier level than the hand before it`);
      const left = Object.keys(h.end).filter((nm) => h.end[nm] > 0);
      if (left.length !== next.n || left.some((nm) => next.chips[nm] !== h.end[nm])) say(`hand ${i + 2} does not start with the chips hand ${i + 1} ended with: a hand is missing between them, or one of the two is read wrongly`);
    }
    if (first.n !== first.max || Object.values(first.chips).some((c) => c !== g.chips)) say("the first hand here is not the game's first: not every seat is taken with the same chips");
    /* how it ended, where the hands say it */
    const last = g.hands[g.hands.length - 1], left0 = last.end[g.hero];
    if (left0 === g.total) { g.place = 1; g.over = true; }
    else if (left0 === 0) {
      g.over = true;
      const gone = Object.keys(last.end).filter((nm) => last.end[nm] === 0 && nm !== g.hero);
      /* of players out in one hand the one who started it with more chips finishes higher; with the same chips,
         the one who sits nearer the button's left (GGPoker's rule.  Seen once in a real file: the first seat and
         the small blind out together in a game's first hand, the small blind fifth and the first seat sixth) */
      const mine = last.play.indexOf(g.hero), left = (nm) => leftOf(last.play.indexOf(nm), last.n);
      g.place = last.n - gone.filter((nm) => last.chips[nm] < last.chips[g.hero] || (last.chips[nm] === last.chips[g.hero] && left(nm) > leftOf(mine, last.n))).length;
    }
  }
  /* the wheel: the summary's prize pool, the option, or (later) the recorded game the hands match.  Where nothing
     says it, the chips and the clock may: of the wheels that start with these chips, the one whose levels the
     hands are in (g.guessed; g.maybe: the wheels it can be, where that is not one) */
  const said = [];
  if (s && s.game) said.push(["the summary", s.game]);
  if (opt.game) said.push(["--game", opt.game]);
  if (said.length && said.some(([, w]) => w !== said[0][1])) say(`the wheel: ${said.map(([who, w]) => `${who} says ${w}`).join(", ")}`);
  g.guessed = false; g.maybe = null;
  if (said.length) g.game = said[0][1];
  else if (first && !g.problems.length) { const fits = byClock(g); if (fits.length === 1) { g.game = fits[0]; g.guessed = true; } else g.maybe = fits; }
  if (g.game && g.chips && K.GAMES[g.game].chips !== g.chips) say(`a ${g.game} game starts with ${K.GAMES[g.game].chips} chips, this one with ${g.chips}`);
  if (s) {
    if (first && s.players != null && s.players !== first.max) say(`the summary says ${s.players} players, the table seats ${first.max}`);
    if (first && s.started != null && !(first.time >= s.started && first.time - s.started < 120000)) say("the first hand does not start within two minutes of the start the summary gives");
    if (g.place != null && s.place != null && g.place !== s.place) say(`the hands end in place ${g.place}, the summary says ${s.place}`);
    if (s.place != null) g.place = s.place;
    g.buyin = s.buyin;
  }
  if (g.game && g.place != null) g.prize = R.prizeOf(K.GAMES[g.game].prizes, g.place);
}

/* The wheels a game can be by its chips and its clock: those that start with these chips and whose levels the
   hands are in.  A level counted in minutes runs from the start of the game, and the first hand starts within a
   few seconds of it (in the games whose levels pin the start down: within 11); a level counted in hands holds
   so many hands. */
const LEAD = 20;                          // seconds the first hand may start after the clock
function byClock(g) {
  const t0 = g.hands[0].time;
  return WHEELS_BY_CHIPS(g.chips).filter((w) => {
    const G = K.GAMES[w];
    if (G.hands) return g.hands.every((h, i) => Math.floor(i / G.hands) + 1 === h.level);
    for (let d = 0; d <= LEAD; d++) if (fitsLevels(g, t0 - d * 1000, G.minutes * 60)) return true;
    return false;
  });
}

/* ---------- your decisions before the flop ---------- */

/* What happened before each of your actions before the flop, as the page would be told it.
   -> {n, seat, pos, stacks (big blinds, in the order of play), hand, decisions: [{line, who, size, did, to,
   notes}]}; a decision the page has no line for has line null and why.  No decision: the others folded to
   your big blind, or your last chips went in as a blind. */
const COMMITS = 0.4;                      // a raise to this share of the raiser's chips or more is his all-in in all but name
function spot(h, who) {
  const me = who || h.hero, n = h.n, play = h.play, seat = play.indexOf(me), bb = h.bb, nm = R.seatNames(n);
  const cards = me === h.hero ? h.holding : h.shown[me] ? chart(h.shown[me][0], h.shown[me][1]) : null;
  const out = {n, seat, pos: nm[seat], stacks: play.map((p) => round(h.chips[p] / bb, 2)), hand: cards, decisions: []};
  const inn = new Map(), raises = [], mine = [];        // inn: who has chips in by his own choice and has not folded
  const describe = () => {
    const others = Array.from(inn).filter(([name]) => name !== me).map(([name, v]) => Object.assign({name, k: play.indexOf(name)}, v));
    const notes = [], ks = (list) => list.map((p) => p.k).sort((a, b) => a - b);
    let last = raises[raises.length - 1];
    /* a raise that is no all-in by name: one that commits the raiser, or one that is all your chips or more
       (you can only call with everything or fold), is answered as his all-in */
    for (const p of others) {
      if (p.how !== "raise" || p.real) continue;
      const mineAll = last && p.name === last.name && p.to >= h.chips[me];
      if (p.allin) notes.push(`${nm[p.k]} raised to ${round(p.to / bb, 1)}bb, two fifths of his chips or more: counted as all-in`);
      else if (mineAll) { p.allin = true; last = Object.assign({}, last, {allin: true}); notes.push(`${nm[p.k]} raised to ${round(p.to / bb, 1)}bb, all your chips or more: counted as all-in`); }
    }
    if (mine.length) {
      const first = mine[0];
      if (first.committed) return {line: null, why: "you had raised two fifths of your chips or more: what follows is no decision"};
      /* you raised small first in, and everybody still in has moved all-in (or called one) behind you */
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
      /* a small raise is the bet to answer */
      if (raises.length > 1) return {line: null, why: "a raise and a re-raise before you: the page has no such spot"};
      const callers = others.filter((p) => p.name !== last.name);
      for (const p of callers) {
        if (p.how === "limp") notes.push(`${nm[p.k]} only called before the raise and has still to answer it: counted as a caller of the raise`);
        else if (p.allin) notes.push(`${nm[p.k]} is all-in for less than the raise: counted as a caller`);
      }
      return {line: "raise", who: [play.indexOf(last.name)].concat(ks(callers)), size: round(last.to / bb, 2), notes};
    }
    /* an all-in is the bet to answer */
    const who = [];
    let left = false;
    for (const p of others) {
      if (p.allin) who.push(p);
      else if (p.how === "call" && p.since === raises.length) { who.push(p); notes.push(`${nm[p.k]} called the all-in with chips behind: counted as all-in`); }
      else { left = true; notes.push(`${nm[p.k]} ${p.how === "limp" ? "only called" : p.how === "raise" ? "raised" : "called"} before the all-in and has still to answer it: left out`); }
    }
    return {line: "allin", who: ks(who), notes, left};
  };
  for (const a of h.pre) {
    const commits = a.act === "raise" && !a.allin && a.to >= COMMITS * h.chips[a.name];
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

/* what happened before you, in words, with the seats' names */
function before(s, d) {
  if (d.line) return R.spot({n: s.n, line: d.line, who: d.who, size: d.size});
  return d.why;
}

/* The coach's answer to one decision at the real table, every other player of one kind.
   -> {play, delta, close, near, size, lee, share: {allin, raise, call}, facts}, or null: nothing to decide.
      lee: what of delta the coach counted for the blinds to come (first in, the big blind yours next hand) */
function ask(q, kind) {
  const {E} = Games.coach();
  const kinds = q.stacks.map((v, k) => (k === q.seat ? null : kind));
  const ques = {hero: q.seat, line: q.line};
  if (q.line === "allin" || q.line === "re_allin") ques.from = q.who.slice();
  if (q.line === "raise") { ques.from = q.who.slice(); ques.size = q.size; }
  if (q.line === "limp") ques.limpers = q.who.slice();
  if (q.line === "re_allin") ques.size = q.size;
  const a = Games.tableOf({game: q.game, seat: q.seat, stacks: q.stacks}, kinds).ask(ques);
  while (!a.step(1000)) { /* until it is solved */ }
  const out = a.answer();
  if (out.none) return null;
  const i = E.HAND_INDEX[q.hand], share = {allin: 0, raise: 0, call: 0};
  for (let x = 0; x < 169; x++) {
    const c = E.COMBOS[x] / 1326, code = out.code[x];
    if (code === "ALLIN") share.allin += c; else if (code === "RAISE" || code === "RAISE_CALL") share.raise += c; else if (code === "CALL" || code === "LIMP") share.call += c;
  }
  const f = a.facts(i);
  return {play: out.code[i], delta: out.delta[i], close: out.close[i], near: out.near[i], size: out.size, lee: out.lee ? out.lee.bb : 0, leeHands: out.lee ? out.lee.hands : 0, share,
          facts: {need: f.need, chips: f.chips, equity: f.equity, width: f.width, through: f.through, called: f.called}};
}

const KINDS = ["unknown", "std", "chips"];

/* Every decision of a game with the coach's answers.  -> rows, one for a hand: {hand, spot, decisions: [{...the
   decision, answers: {unknown, std, chips}, page (the answer for unknown players as a record keeps it), judge}]} */
function review(g, say) {
  if (!g.game) throw noWheel(g);
  const rows = [];
  g.hands.forEach((h, i) => {
    const s = spot(h), row = {no: i + 1, hand: h, spot: s, decisions: []};
    for (const d of s.decisions) {
      const item = Object.assign({}, d, {answers: null, page: null, judge: null});
      if (d.line && s.hand) {
        const q = {game: g.game, n: s.n, seat: s.seat, stacks: s.stacks, hand: s.hand, line: d.line, who: d.who, size: d.size};
        item.answers = {};
        for (const kind of KINDS) item.answers[kind] = s.n === 2 && kind !== "unknown" ? null : ask(q, kind);
        if (s.n === 2) { item.answers.std = item.answers.unknown; item.answers.chips = item.answers.unknown; }      // heads-up the kinds are one
        const u = item.answers.unknown;
        if (u) {
          item.page = R.answer({play: u.play, delta: u.delta, close: u.close, near: u.near, size: u.size, solid: item.answers.std ? item.answers.std.play : null, line: d.line});
          item.judge = R.judge({line: d.line, page: item.page, did: d.did});
        }
      }
      row.decisions.push(item);
    }
    rows.push(row);
    if (say) say(`${i + 1} of ${g.hands.length} hands`);
  });
  return rows;
}

/* what one big blind's worth of prize money is in buy-ins, at a table: the prizes over the big blinds in play */
const buyins = (g, s) => sum(K.GAMES[g.game].prizes) / sum(s.stacks);

/* ---------- what the other players did ---------- */

const noWheel = (g) => new Error(`tournament ${g.tournament}: the wheel is not known` + (g.maybe && g.maybe.length > 1 ? ` (by its chips and its clock it can be ${g.maybe.join(" or ")})` : g.maybe ? " (its levels are those of no wheel that starts with its chips)" : "") +
                                 `. Name the game's summary file with the hands, or say --game ${g.chips ? WHEELS_BY_CHIPS(g.chips).join(" or --game ") : "x4"}.`);

/* The first thing each of the other players did in a hand, where the solved game has an answer for it: he was
   first in with a stack the page itself plays all-in or fold, or only players all-in were in the pot before him.
   With how wide a solid player plays there (the solved game, with the prizes) and how wide a player who plays
   for chips (the same table solved for chips alone), and, where his cards were shown, whether they are in the
   one range and in the other.  Heads-up the two games are one game, and nothing is counted.
   -> [{no, n, pos, stack, line, told, did, cards, near, solid: {width, plays, at}, chips: {width, plays, at}, seat, stacks, from}]
      did: "IN" (all-in, or the call of one), "OUT" (a fold), "OTHER" (first in, a call or a small raise)
      near: at most two players had to go before the prizes
      at: where in the range the cards lie that were shown, 0 its best hand and 1 its last (more: outside it)
      seat, stacks: the table as the hand began, in the order of play; from: the seats all-in before him */
function field(g, say) {
  if (!g.game) throw noWheel(g);
  const {E, C} = Games.coach(), paid = K.GAMES[g.game].prizes.length, out = [];
  g.hands.forEach((h, i) => {
    let forChips = null;
    for (const name of h.n > 2 ? h.play : []) {
      if (name === h.hero) continue;
      const s = spot(h, name), d = s.decisions[0];
      if (!d || (d.line !== "open" && d.line !== "allin") || d.left) continue;
      const q = {hero: s.seat, line: d.line};
      if (d.line === "allin") q.from = d.who.slice();
      const answer = (table) => { const a = table.ask(q); while (!a.step(1000)) { /* until it is solved */ } return a.answer(); };
      const solid = answer(Games.tableOf({game: g.game, seat: s.seat, stacks: s.stacks}, s.stacks.map(() => "std")));
      if (solid.none || (d.line === "open" && solid.code.some((c) => c === "RAISE" || c === "RAISE_CALL"))) continue;      // deeper than all-in or fold
      forChips = forChips || C.table({stacks: s.stacks, prizes: [1], profiles: s.stacks.map(() => null)});
      const chips = answer(forChips), x = s.hand ? E.HAND_INDEX[s.hand] : -1;
      /* the ranges are the solved game's own: what the coach counts for the blinds to come is for the player it
         answers, not what it takes the other players to do, and is taken off here */
      const read = (o) => {
        const lee = o.lee ? o.lee.bb : 0, plays = (k) => (lee ? o.delta[k] - lee > 0 : o.code[k] !== "FOLD");
        let width = 0, above = 0;
        for (let k = 0; k < 169; k++) {
          if (plays(k)) width += E.COMBOS[k] / 1326;
          if (x >= 0 && o.delta[k] > o.delta[x]) above += E.COMBOS[k] / 1326;
        }
        return {width, plays: x < 0 ? null : plays(x), at: x < 0 || width < 1e-9 ? null : (above + E.COMBOS[x] / 2652) / width};
      };
      out.push({no: i + 1, n: s.n, pos: s.pos, stack: s.stacks[s.seat], line: d.line, told: before(s, d), cards: s.hand, near: s.n <= paid + 2,
                did: d.did === "FOLD" ? "OUT" : d.line === "open" && d.did !== "ALLIN" ? "OTHER" : "IN", solid: read(solid), chips: read(chips),
                seat: s.seat, stacks: s.stacks.slice(), from: d.line === "allin" ? d.who.slice() : null});
    }
    if (say) say(`${i + 1} of ${g.hands.length} hands`);
  });
  return out;
}

/* What the other players did when their small raise met an all-in: the first raise of a hand, by a player
   other than Hero, that did not commit him (under COMMITS of his chips); then an all-in raise from a player
   behind before he acted again; three players or more.  -> {met, called}: how often, and how often he called.
   It needs no solved game: the page's rule on an all-in over a raise quotes it. */
function raisers(g) {
  let met = 0, called = 0;
  for (const h of g.hands || []) {
    if (h.n < 3) continue;
    const pre = (h.pre || []).filter((e) => e.type === "act"), i = pre.findIndex((e) => e.act === "raise" || e.act === "bet");
    if (i < 0 || pre[i].allin || pre[i].name === h.hero || pre[i].to >= COMMITS * h.chips[pre[i].name]) continue;
    let over = false;
    for (let j = i + 1; j < pre.length; j++) {
      const e = pre[j];
      if (e.name === pre[i].name) { if (over) { met++; if (e.act !== "fold") called++; } break; }
      if (e.allin && e.act === "raise") over = true;
    }
  }
  return {met, called};
}

/* Spots counted: how often the players were in, and how often a solid player and one who plays for chips would
   have been.  share: the part of play for chips at which a player who holds the chips ranges that often, and
   the solved ones the rest of the time, is in as often as these players were.  error: what chance alone does to
   it (one standard error, with the share of the page's kind "Calls a lot" as the spread).  counted: how often
   players of the page's unknown kind would have been in: the solved ranges, but never fewer hands than its
   floor (a call), or the solved range itself (first in). */
function tally(spots) {
  const guess = K.PROFILES.loose.chips, floor = K.PROFILES.unknown.floor || 0;
  const t = {times: spots.length, inn: 0, other: 0, solid: 0, chips: 0, counted: 0, spread: 0, share: null, error: null};
  let v = 0;
  for (const x of spots) {
    if (x.did === "IN") t.inn++; else if (x.did === "OTHER") t.other++;
    t.solid += x.solid.width; t.chips += x.chips.width;
    t.counted += x.line === "allin" ? Math.max(x.solid.width, floor) : x.solid.width;
    const p = (1 - guess) * x.solid.width + guess * x.chips.width;
    v += p * (1 - p);
  }
  t.spread = Math.sqrt(v);
  const gap = t.chips - t.solid;
  if (gap > 1e-9) { t.share = (t.inn - t.solid) / gap; t.error = t.spread / gap; }
  return t;
}

/* First in: the all-ins against the hands the solved game moves in with there.  -> {inn, other, solid, ratio,
   error}, or null where the solved game moves in with nothing.  error: what chance alone does to the ratio when
   the players hold the solved width (one standard error). */
const LATE = new Set(["CO", "BTN", "SB"]);
function width(spots) {
  let inn = 0, other = 0, solid = 0, v = 0;
  for (const x of spots) {
    if (x.did === "IN") inn++; else if (x.did === "OTHER") other++;
    solid += x.solid.width; v += x.solid.width * (1 - x.solid.width);
  }
  return solid > 1e-9 ? {inn, other, solid, ratio: inn / solid, error: Math.sqrt(v) / solid} : null;
}

/* Which hands players leave out who move in first less often than the solved game: the hands they showed
   after a first all-in, by where they lie in the solved range of their spot (at: 0 its best hand, 1 its last).
   Had they held all of that range and moved in only some of the time, the hands lie at 0.5 on average; had they
   left out its weakest hands, at half of ratio (how often they moved in, as a share of the solved game).
   -> {n, mean, error, best, says}.  error: what chance does to the mean of n hands drawn from the whole range.
   says: "whole" or "best" where the hands fit the one and not the other (twice the error, eight hands or
   more), "between" where they fit neither, null where they do not tell. */
const FLAT = Math.sqrt(1 / 12);
function lies(spots, ratio) {
  const at = spots.filter((x) => x.line === "open" && x.did === "IN" && x.solid.at != null).map((x) => x.solid.at);
  if (!at.length) return {n: 0, mean: null, error: null, best: null, says: null};
  const n = at.length, mean = sum(at) / n, error = FLAT / Math.sqrt(n), part = Math.min(1, ratio), best = part / 2;
  const whole = mean >= 0.5 - 2 * error, top = mean <= best + 2 * part * error;
  return {n, mean, error, best, says: n < 8 || (whole && top) ? null : whole ? "whole" : top ? "best" : "between"};
}

/* ---------- a recorded game beside the hands ---------- */

const ranksOf = (hand) => (hand ? hand.slice(0, 2) : null);
/* How well a recorded hand fits a real one: the same cards 4; the same two ranks, suited for offsuit or the
   other way round, 2; no cards recorded, the same seat among as many players, 1; anything else: not the hand. */
function fit(r, h, s) {
  if (r.hand && s.hand) return r.hand === s.hand ? 4 : ranksOf(r.hand) === ranksOf(s.hand) ? 2 : 0;
  if (!r.hand) return r.n === s.n && r.seat === s.seat ? 1 : 0;
  return 0;
}
/* The recorded hands and the real ones, paired in order: the pairing that fits best.  -> {score, pairs:
   [[index of the recorded hand or -1, index of the real hand or -1]]} */
function pair(recorded, spots, hands) {
  const a = recorded.length, b = hands.length, best = [], from = [];
  for (let i = 0; i <= a; i++) { best.push(new Array(b + 1).fill(0)); from.push(new Array(b + 1).fill(0)); }
  for (let i = 1; i <= a; i++) for (let j = 1; j <= b; j++) {
    const f = fit(recorded[i - 1], hands[j - 1], spots[j - 1]);
    let v = best[i - 1][j], way = 1;
    if (best[i][j - 1] > v) { v = best[i][j - 1]; way = 2; }
    if (f > 0 && best[i - 1][j - 1] + f > v) { v = best[i - 1][j - 1] + f; way = 3; }
    best[i][j] = v; from[i][j] = way;
  }
  const pairs = [];
  let i = a, j = b;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && from[i][j] === 3) { pairs.push([i - 1, j - 1]); i--; j--; }
    else if (j > 0 && (i === 0 || from[i][j] === 2)) { pairs.push([-1, j - 1]); j--; }
    else { pairs.push([i - 1, -1]); i--; }
  }
  return {score: best[a][b], pairs: pairs.reverse()};
}
/* The recorded game a tournament's hands are, of a list of recorded games: the one whose hands fit best, where
   the fit is at least half of what it could be (every hand of the shorter of the two the same cards) and at
   least that of two hands with the same cards.  Two hands of two other games are the same cards in the same
   order often enough: that alone is not the game. */
function recordOf(g, recorded) {
  const spots = g.hands.map((h) => spot(h));
  let found = null;
  for (const r of recorded) {
    const p = pair(r.hands, spots, g.hands);
    if (p.score >= Math.max(8, 2 * Math.min(r.hands.length, g.hands.length)) && (!found || p.score > found.score)) found = {record: r, score: p.score, pairs: p.pairs, spots};
  }
  return found;
}

/* ---------- the clock ---------- */

/* The length of a level in seconds that the hands' own times allow: a hand of level a and a later one of level
   b lie less than b - a + 1 levels apart (two hands of one level: less than a level), and more than b - a - 1.
   -> {min, max} (max Infinity where no two hands are two levels apart) */
function levelSeconds(g) {
  let min = 0, max = Infinity;
  for (let i = 0; i < g.hands.length; i++) for (let j = i + 1; j < g.hands.length; j++) {
    const dl = g.hands[j].level - g.hands[i].level, dt = (g.hands[j].time - g.hands[i].time) / 1000;
    if (dl < 0) continue;
    min = Math.max(min, dt / (dl + 1));
    if (dl >= 2) max = Math.min(max, dt / (dl - 1));
  }
  return {min, max};
}
/* true where every hand is in the level it would be in if a level lasted so many seconds from the start.  late:
   the seconds a hand's own time may lie past the end of its level (a hand takes its level a moment before the
   time its first line carries: in real files up to 4 seconds) */
const fitsLevels = (g, start, seconds, late) => g.hands.every((h) => {
  const at = (h.time - start) / 1000, past = at - h.level * seconds;
  return Math.floor(at / seconds) + 1 === h.level || (late > 0 && past >= 0 && past <= late);
});
const PAST = 5;                           // seconds looked at (the most seen in a real file: 4)
/* the seconds from one hand's start to the next, by players at the table */
function handSeconds(games) {
  const by = new Map();
  for (const g of games) for (let i = 0; i + 1 < g.hands.length; i++) {
    const n = g.hands[i].n, t = by.get(n) || {hands: 0, seconds: 0};
    t.hands++; t.seconds += (g.hands[i + 1].time - g.hands[i].time) / 1000;
    by.set(n, t);
  }
  return by;
}

/* ---------- on the screen ---------- */

const cardsOf = (h, name) => (h.shown[name] ? chart(h.shown[name][0], h.shown[name][1]) : null);
const headOf = (g) => `Tournament ${g.tournament} \u00b7 ${g.name}${g.game ? " \u00b7 " + g.game + (g.guessed ? " by the clock" : "") : ""}${g.buyin ? ` \u00b7 $${g.buyin}` : ""} \u00b7 ${g.day} ${g.clock.slice(0, 5)} \u00b7 ${plural(g.hands.length, "hand")}` +
  (g.place ? ` \u00b7 ${R.ORDINAL[g.place - 1]}${g.prize != null ? (g.prize ? `, ${g.prize} buy-ins` : ", no prize") : ""}` : g.over ? "" : " \u00b7 the hands do not reach the end of the game");
const DID = {FOLD: "fold", CHECK: "check", CALL: "call", RAISE: "raise", ALLIN: "all-in"};

/* how a hand went for you after your play: the cards that were shown and your chips */
function ending(h) {
  const nm = R.seatNames(h.n), net = h.end[h.hero] - h.chips[h.hero];
  const shown = h.play.filter((p) => p !== h.hero && h.shown[p]).map((p) => `${nm[h.play.indexOf(p)]} ${cardsOf(h, p)}`);
  return (shown.length ? `shown: ${shown.join(", ")}; ` : "") + (net === 0 ? "no chips won or lost" : `${net > 0 ? "+" : "-"}${Math.abs(net)} chips`) + (h.end[h.hero] === 0 ? ", out" : "");
}
function showHands(g) {
  const out = [headOf(g)];
  g.hands.forEach((h, i) => {
    const s = spot(h);
    const did = (d) => (d.to && !d.allin ? `raise to ${d.to}bb${d.did === "RAISE" ? "" : ", as good as all-in"}` : DID[d.did]);
    const what = s.decisions.length ? s.decisions.map((d) => `${before(s, d)} \u2192 ${did(d)}`).join("; then ") : "no decision before the flop";
    out.push(`  ${lead(i + 1, 2)}  ${h.clock}  ${pad(h.sb + "/" + h.bb, 8)}${pad(s.pos + " of " + s.n, 10)}${lead(round(s.stacks[s.seat], 1) + "bb", 7)}  ${pad(s.hand || "?", 4)} ${what}  [${ending(h)}]`);
  });
  return out;
}

/* a coach's answer in a few letters: the play, and what the all-in (against an all-in: the call) is worth over a fold */
function cell(a, line) {
  if (!a) return "nothing to decide";
  return `${R.playWord(a.play, line)}${(a.play === "RAISE" || a.play === "RAISE_CALL") && a.size ? " " + a.size + "bb" : ""} ${signed(a.delta)}${a.close ? " close" : ""}`;
}
function showReview(g, rows) {
  const out = [headOf(g), "  The number: what the all-in (against an all-in: the call) is worth over a fold, in big blinds' worth of prize money."];
  out.push(`  ${lead("no", 2)}  ${pad("time", 9)} ${pad("blinds", 8)}${pad("seat", 10)}${lead("stack", 7)}  ${pad("hand", 4)} ${pad("before you", 34)} ${pad("you", 8)} ${pad("page (unknown players)", 24)} ${pad("solid", 20)} for chips`);
  const others = [];
  let asked = 0, same = 0, fine = 0;
  for (const row of rows) {
    const h = row.hand, s = row.spot, start = `  ${lead(row.no, 2)}  ${h.clock}  ${pad(h.sb + "/" + h.bb, 8)}${pad(s.pos + " of " + s.n, 10)}${lead(round(s.stacks[s.seat], 1) + "bb", 7)}  ${pad(s.hand || "?", 4)} `;
    if (!row.decisions.length) { out.push(start + "no decision before the flop"); continue; }
    row.decisions.forEach((d, k) => {
      const first = k ? " ".repeat(start.length) : start;
      if (!d.answers || !d.answers.unknown) { out.push(first + `${pad(before(s, d), 34)} ${pad(DID[d.did], 8)} ${d.line ? "nothing to decide" : "not asked"}`); return; }
      const j = d.judge, mark = !j ? " " : j.same ? "=" : j.fine ? "~" : "\u2260";
      asked++; if (j && j.same) same++; else if (j && j.fine) fine++;
      out.push(first + `${pad(before(s, d), 34)} ${pad(DID[d.did] + (d.to && !d.allin ? " " + d.to : ""), 8)} ${mark} ${pad(cell(d.answers.unknown, d.line), 22)} ${pad(cell(d.answers.std, d.line), 20)} ${cell(d.answers.chips, d.line)}`);
      for (const note of d.notes || []) out.push(" ".repeat(start.length) + `  (${note})`);
      /* what the coach counted for the blinds to come (more against solid players, nothing against players
         who play for chips), and the first number without it */
      const lee = d.answers.unknown.lee, leeStd = d.answers.std ? d.answers.std.lee : 0;
      if (lee || leeStd) {
        const u = d.answers.unknown, alone = Object.assign({}, u, {play: u.delta - lee > 0 ? "ALLIN" : "FOLD", delta: u.delta - lee, close: false});
        out.push(" ".repeat(start.length) + `  (your big blind was ${d.answers.std && d.answers.std.leeHands === 2 || u.leeHands === 2 ? "two hands away" : "next hand"}: ` +
                 `${lee.toFixed(2)} of the first number is counted for that, ${leeStd.toFixed(2)} of the second; by this hand alone the first is ${cell(alone, d.line)})`);
      }
      if (j && !j.same && !j.fine) others.push({row, d, j});
    });
  }
  out.push("", `  ${plural(asked, "decision")} asked: the page's play in ${same}, as good in ${fine} (a close hand), another in ${others.length}.`);
  if (others.length) {
    out.push("  Another way than the page's answer for unknown players, the costliest first:");
    others.sort((a, b) => (b.j.cost || 0) * buyins(g, b.row.spot) - (a.j.cost || 0) * buyins(g, a.row.spot));      // in buy-ins: a big blind is worth more late in a game
    for (const o of others) {
      const s = o.row.spot, a = o.d.answers, cost = o.j.cost;
      out.push(`    hand ${o.row.no}: ${s.pos} of ${s.n} \u00b7 ${round(s.stacks[s.seat], 1)}bb \u00b7 ${s.hand} \u00b7 ${before(s, o.d)}: you ${DID[o.d.did]}, the page ${R.playWord(a.unknown.play, o.d.line)}` +
               (cost == null ? " (the page cannot price the one against the other)" : `: ${cost.toFixed(2)}bb given up, ${(100 * cost * buyins(g, s)).toFixed(1)}% of a buy-in`) +
               `  [solid: ${cell(a.std, o.d.line)}; for chips: ${cell(a.chips, o.d.line)}]`);
    }
  }
  return out;
}

/* the others' stacks of a hand as they were typed and as they were, in the order of play */
const list = (stacks) => stacks.map((v) => round(v, 1)).join(" ");
function showRecord(g, found, rows) {
  const r = found.record, out = [];
  const began = r.started - (Number(r.zone) || 0) * 60000 - g.hands[0].time;
  out.push(`  The recorded game ${r.id} (${r.game}, ${plural(r.hands.length, "hand")} put away${r.place ? `, ${R.ORDINAL[r.place - 1]}` : ""}): its record began ${Math.abs(Math.round(began / 1000))} seconds ${began <= 0 ? "before" : "after"} the first hand, by the record's own time zone.`);
  if (g.game && r.game !== g.game) out.push(`  The record says ${r.game}, the game was ${g.game}.`);
  if (g.place && r.place && r.place !== g.place) out.push(`  The record says place ${r.place}, the game ended in place ${g.place}.`);
  let both = 0, exact = 0;
  for (const [i, j] of found.pairs) {
    if (i < 0) { const s = found.spots[j]; out.push(`    hand ${lead(j + 1, 2)}: not recorded (${s.pos} of ${s.n}, ${s.hand})`); continue; }
    const rec = r.hands[i];
    if (j < 0) { out.push(`    recorded hand ${rec.no}: no such hand in the history (${R.words(Object.assign({}, rec, {page: null, did: null}))})`); continue; }
    both++;
    const s = found.spots[j], row = rows ? rows[j] : null, d = s.decisions[0], diff = [];
    if (!rec.hand) diff.push("no cards typed");
    else if (rec.hand !== s.hand) diff.push(`typed ${rec.hand}, dealt ${s.hand}`);
    if (rec.n !== s.n || rec.seat !== s.seat) diff.push(`typed ${R.seatNames(rec.n)[rec.seat]} of ${rec.n}, it was ${s.pos} of ${s.n}`);
    const mine = rec.stacks[rec.seat] - s.stacks[s.seat];
    const off = rec.n === s.n ? Math.max.apply(null, rec.stacks.map((v, k) => (k === rec.seat ? 0 : Math.abs(v - s.stacks[k])))) : null;
    if (Math.abs(mine) >= 0.5 || (off != null && off >= 1)) diff.push(`stacks typed ${list(rec.stacks)}, they were ${list(s.stacks)}`);
    const typed = R.spot(rec), real = d ? before(s, d) : "no decision";
    if (rec.hand && rec.asked) diff.push(`${typed} (the page had asked, and gave no answer); it was "${real}"`);
    else if (rec.hand && typed !== real) diff.push(`typed "${typed}", it was "${real}"`);
    const now = row && row.decisions[0] && row.decisions[0].page;
    if (rec.page && now && R.said(rec.page.play, rec.line) !== R.said(now.play, d.line)) diff.push(`the page said ${R.playWord(rec.page.play, rec.line)} then; at the real table it says ${R.playWord(now.play, d.line)}`);
    if (!diff.length) exact++;
    out.push(`    hand ${lead(j + 1, 2)} = recorded hand ${lead(rec.no, 2)}: ${diff.length ? diff.join("; ") : "as it was"}`);
  }
  out.push(`  ${both} of the ${plural(g.hands.length, "hand")} are in the record, ${exact} of them as they were (the cards, the seat, what happened; your stack within half a big blind and every other within one).`);
  return out;
}

function showPace(games) {
  const out = [];
  for (const g of games) {
    if (!g.hands.length) continue;
    out.push(headOf(g));
    const levels = new Map();
    for (const h of g.hands) { if (!levels.has(h.level)) levels.set(h.level, []); levels.get(h.level).push(h); }
    for (const [level, hs] of levels) out.push(`  level ${lead(level, 2)}  ${pad(hs[0].sb + "/" + hs[0].bb, 8)} ${plural(hs.length, "hand")}: ${hs.map((h) => h.clock).join(", ")}`);
    /* a wheel whose levels are counted in hands: the clock says nothing, the hands of a level do */
    const counted = g.game ? K.GAMES[g.game].hands : null;
    if (counted) {
      const sizes = Array.from(levels.values()).map((hs) => hs.length), whole = sizes.slice(0, -1);
      out.push(`  The page takes ${counted} hands a level for ${g.game}: ` + (!whole.length ? "one level here, too few to say." :
               whole.every((c) => c === counted) && sizes[sizes.length - 1] <= counted ? `every level here before the last has ${counted} hands.` : `the levels here have ${sizes.join(", ")} hands.`));
      continue;
    }
    const ls = levelSeconds(g);
    out.push(`  By the hands' own times a level lasted more than ${ls.min.toFixed(0)} seconds` + (isFinite(ls.max) ? ` and less than ${ls.max.toFixed(0)}.` : "; too few levels to say how long at most."));
    const want = g.game && K.GAMES[g.game].minutes ? K.GAMES[g.game].minutes * 60 : null;
    if (g.summary && g.summary.started != null) {
      const minutes = (sec) => `${sec / 60} minute${sec === 60 ? "" : "s"}`;
      const fits = [60, 120, 180].filter((sec) => fitsLevels(g, g.summary.started, sec));
      /* where no length fits to the second: with a hand a few seconds past the end of its level */
      let late = 0, near = [];
      if (!fits.length) for (late = 1; late <= PAST && !near.length; late++) near = [60, 120, 180].filter((sec) => fitsLevels(g, g.summary.started, sec, late));
      out.push(`  Counted from the start the summary gives (${g.summary.clock}), every hand is in its level with levels of ` +
               (fits.length ? fits.map(minutes).join(" or ") : near.length ? `${near.map(minutes).join(" or ")}, a hand up to ${plural(late - 1, "second")} past the end of its level still having it` : "neither 1, 2 nor 3 minutes") +
               (want ? `; the page takes ${minutes(want)} for ${g.game}.` : "."));
    } else if (want) out.push(`  The page takes ${want / 60} minute${want === 60 ? "" : "s"} for ${g.game}` + (want > ls.min && want < ls.max ? ", which is inside that." : ", which is outside that."));
  }
  const by = handSeconds(games), all = Array.from(by.values());
  if (all.length) {
    out.push("", "  Hands a minute, from the start of one hand to the start of the next (the last hand of a game has no end in the file):");
    for (const n of [6, 5, 4, 3, 2]) if (by.has(n)) { const t = by.get(n); out.push(`    ${n} players  ${lead(plural(t.hands, "hand"), 9)}  ${(60 * t.hands / t.seconds).toFixed(1)} a minute (${(t.seconds / t.hands).toFixed(0)} seconds a hand)`); }
    const hands = sum(all.map((t) => t.hands)), seconds = sum(all.map((t) => t.seconds));
    out.push(`    all        ${lead(plural(hands, "hand"), 9)}  ${(60 * hands / seconds).toFixed(1)} a minute`);
  }
  return out;
}

/* what the other players did: lists is field() of each game, in the order of games */
const MARGIN = 0.15;                      // a margin of the share that begins to say something
function showField(games, lists) {
  const all = [].concat(...lists), out = [], guess = K.PROFILES.loose.chips, floor = K.PROFILES.unknown.floor || 0;
  const row = (label, cells) => `    ${pad(label, 46)}` + cells.map((c) => lead(c, 13)).join("");
  const part = (line, head, cells) => {
    out.push(`  ${pad(head[0], 48)}` + head.slice(1).map((c) => lead(c, 13)).join(""));
    for (const near of [true, false]) {
      const t = tally(all.filter((x) => x.line === line && x.near === near));
      out.push(row(near ? "at most two players from the money" : "earlier in the game", cells(t)));
    }
  };
  out.push(`What the other players did where the solved game has an answer for them: ${plural(all.length, "spot")} in ${plural(games.length, "game")} (the first thing a player did in a hand; heads-up is left out).`,
           "A solid player holds the ranges of the solved game and folds for the prizes; one who plays for chips, the ranges of the same table solved for chips alone.", "");
  part("allin", ["Only players all-in before them", "times", "called", "", "solid would", "chips would"], (t) => [t.times, t.inn, "", t.solid.toFixed(1), t.chips.toFixed(1)]);
  part("open", ["First in, with a stack that is all-in or fold", "times", "all-in", "another way", "solid would", "chips would"], (t) => [t.times, t.inn, t.other, t.solid.toFixed(1), t.chips.toFixed(1)]);
  const calls = tally(all.filter((x) => x.line === "allin"));
  out.push("");
  if (calls.share == null) out.push("  No spot here in which the two kinds call differently: nothing can be said of how often these players play for chips.");
  else {
    const as = `${calls.share.toFixed(2)}, give or take ${calls.error.toFixed(2)}`, page = `a table set to "Calls a lot" is taken to do so ${guess} of the time`;
    if (calls.share < 0) out.push(`  They called an all-in less often than solid players would have (${calls.inn} times against ${calls.solid.toFixed(1)}): as a share of play for chips that is ${as} (${page}).`);
    else if (calls.share > 1) out.push(`  They called an all-in more often than players who play for chips would have (${calls.inn} times against ${calls.chips.toFixed(1)}): as a share of play for chips that is ${as} (${page}).`);
    else out.push(`  Their calls of an all-in are those of players who play for chips ${calls.share.toFixed(2)} of the time, give or take ${calls.error.toFixed(2)} (${page}).`);
    if (calls.error > MARGIN) out.push(`  That margin is too wide to say anything. About ${Math.ceil(games.length * Math.pow(calls.error / MARGIN, 2))} games like these would bring it to ${MARGIN}.`);
  }
  /* What the page's unknown kind is made of: where a solid player all but never calls, these players call with
     their best hands all the same; where he calls with more, they call as he does or less.  And the same by
     what the call can cost: a player who covers the all-in is not out when he loses. */
  if (floor > 0) {
    const faced = all.filter((x) => x.line === "allin"), few = tally(faced.filter((x) => x.solid.width < floor)), more = tally(faced.filter((x) => x.solid.width >= floor));
    const hands = Math.round(100 * floor);
    if (few.times && more.times)
      out.push(`  Where a solid player calls with fewer than ${hands} hands in 100 (${plural(few.times, "spot")}) they called ${plural(few.inn, "time")}: solid players would have ${few.solid.toFixed(1)} times, ` +
               `players who never fold their best ${hands} hands in 100 ${few.counted.toFixed(1)} (the page's unknown players). Where he calls with more (${plural(more.times, "spot")}): ${plural(more.inn, "time")}, solid players ${more.solid.toFixed(1)}.`);
    const sized = faced.filter((x) => Array.isArray(x.from) && x.from.length && Array.isArray(x.stacks));
    const covers = (x) => x.stack > Math.max(...x.from.map((k) => x.stacks[k])) + 1e-9;
    const safe = tally(sized.filter(covers)), out2 = tally(sized.filter((x) => !covers(x)));
    if (safe.times && out2.times)
      out.push(`  A player who covered the all-in called ${plural(safe.inn, "time")} in ${safe.times} (solid players: ${safe.solid.toFixed(1)}, players who play for chips: ${safe.chips.toFixed(1)}); ` +
               `one who was out if he lost, ${plural(out2.inn, "time")} in ${out2.times} (solid players: ${out2.solid.toFixed(1)}, for chips: ${out2.chips.toFixed(1)}).`);
  }
  /* First in the two kinds move in with nearly the same hands, so this says nothing of play for chips.  It says
     whether a first all-in is the solved range, which the page takes it to be when it prices a call. */
  const opens = all.filter((x) => x.line === "open");
  const first = width(opens), late = width(opens.filter((x) => LATE.has(x.pos))), early = width(opens.filter((x) => !LATE.has(x.pos)));
  if (first) {
    const of = (w) => `${w.ratio.toFixed(2)} (${w.inn} against ${w.solid.toFixed(1)})`;
    out.push("", `  First in they moved all-in with ${first.ratio.toFixed(2)} times the hands of the solved game, give or take ${first.error.toFixed(2)} (${first.inn} all-ins where it has ${first.solid.toFixed(1)}` +
                 (first.other ? `; ${plural(first.other, "more hand")} came in with a call or a small raise` : "") + ").");
    if (late && early) out.push(`  From the cutoff, the button and the small blind: ${of(late)}; from the seats before them: ${of(early)}.`);
    /* fewer all-ins than the solved game: the hands that were shown say whether the weakest hands are the ones left out */
    const few = late && early && late.ratio + 2 * late.error < 1 ? {w: late, spots: opens.filter((x) => LATE.has(x.pos)), where: " from those three seats"} :
                first.ratio + 2 * first.error < 1 ? {w: first, spots: opens, where: ""} : null;
    if (few) {
      const s = lies(few.spots, few.w.ratio);
      if (s.n) out.push(`  Hands they showed after a first all-in${few.where}: ${s.n}, at ${s.mean.toFixed(2)} of the solved range on average (0 is its best hand, 1 its last). ` +
                        `The whole range would give 0.50, give or take ${s.error.toFixed(2)}; its best ${Math.min(1, few.w.ratio).toFixed(2)} alone, ${s.best.toFixed(2)}.`);
      out.push(s.says === "whole" ? "  So they move in less often, but not only with better hands: an all-in from them is about the solved range, and the page's calls stand." :
               s.says === "best" ? "  So the hands they leave out are the weakest: against their first all-in a call needs a better hand than the page says." :
               s.says === "between" ? "  So they leave out more weak hands than strong ones, but not only weak ones: against their first all-in a call the page marks close is a fold." :
               "  The page prices a call against the solved range. Whether a call needs a better hand against these players depends on which hands they leave out, and the hands shown do not say yet.");
    }
  }
  const shown = [];
  let both = 0, chips = 0, solid = 0, neither = 0;
  games.forEach((g, k) => {
    const mine = lists[k].filter((x) => x.did === "IN" && x.cards);
    if (mine.length) shown.push(`    tournament ${g.tournament}`);
    for (const x of mine) {
      const a = x.solid.plays, b = x.chips.plays;
      if (a && b) both++; else if (b) chips++; else if (a) solid++; else neither++;
      shown.push(`      hand ${lead(x.no, 2)}: ${pad(`${x.pos} of ${x.n}, ${round(x.stack, 1)}bb, ${x.told}:`, 44)} ${x.line === "open" ? "all-in" : "called"} with ${pad(x.cards, 4)} ` +
                 (a && b ? "as a solid player does too" : b ? "for chips only: a solid player folds it" : a ? "as a solid player does; one who plays for chips folds it" : "in neither range"));
    }
  });
  if (shown.length) {
    out.push("", "  The cards they showed after moving all-in or calling:", ...shown,
             `    ${plural(both + chips + solid + neither, "hand")}: ${both} in both ranges, ${chips} for chips only, ${solid} in the solved range only, ${neither} in neither.`);
  }
  const after = games.map(raisers).reduce((a, r) => ({met: a.met + r.met, called: a.called + r.called}), {met: 0, called: 0});
  if (after.met) out.push("", `  After a small raise: another player's raise met an all-in ${plural(after.met, "time")}, and the raiser called ${plural(after.called, "time")}.`);
  return out;
}

/* ---------- the command ---------- */

function main(argv) {
  const cmd = argv[0], files = [], opt = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--game" || a === "--record") opt[a.slice(2)] = argv[++i];
    else if (a.startsWith("--")) throw new Error(`${a}: not an option of this tool`);
    else files.push(a);
  }
  if (!["check", "hands", "review", "field", "pace"].includes(cmd) || !files.length) {
    console.log(fs.readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
    return cmd ? 1 : 0;
  }
  if (opt.game && !Object.prototype.hasOwnProperty.call(K.GAMES, opt.game)) throw new Error(`--game ${opt.game}: the wheels are ${Object.keys(K.GAMES).join(", ")}`);
  const {games, problems} = gather(files.map((f) => ({name: path.basename(f), text: fs.readFileSync(f, "utf8")})), opt);
  if (cmd === "check") {
    for (const g of games) console.log(headOf(g) + (g.summary ? "" : "  (no summary)") + (g.hands.length ? "" : "  (no hands)"));
    console.log(problems.length ? `${plural(problems.length, "finding")}:` : `${plural(games.length, "game")}, ${plural(sum(games.map((g) => g.hands.length)), "hand")}: every line is one this reader has seen, and every chip is accounted for.`);
    for (const p of problems) console.log(`  ${p}`);
    return problems.length ? 1 : 0;
  }
  if (problems.length) {
    console.log(`${plural(problems.length, "finding")} (nothing is asked of files that are not read whole):`);
    for (const p of problems) console.log(`  ${p}`);
    return 1;
  }
  if (cmd === "hands") { for (const g of games) if (g.hands.length) console.log(showHands(g).join("\n") + "\n"); return 0; }
  if (cmd === "pace") { console.log(showPace(games).join("\n")); return 0; }
  let recorded = null;
  if (opt.record) {
    const r = Games.load(opt.record);
    if (!r.games) throw new Error(`${opt.record}: ${r.problems.join("; ")}`);
    recorded = r.games.filter(R.whole);
  }
  const tty = process.stderr.isTTY, progress = tty ? (text) => process.stderr.write(`\r${text}`) : null;
  if (cmd === "field") {
    const played = games.filter((g) => g.hands.length), lists = played.map((g) => field(g, progress));
    if (tty) process.stderr.write("\r" + " ".repeat(30) + "\r");
    console.log(showField(played, lists).join("\n"));
    return 0;
  }
  for (const g of games) {
    if (!g.hands.length) continue;
    const found = recorded ? recordOf(g, recorded) : null;
    if (found && !g.game) { g.game = found.record.game; if (g.place != null) g.prize = R.prizeOf(K.GAMES[g.game].prizes, g.place); }
    const rows = review(g, progress);
    if (tty) process.stderr.write("\r" + " ".repeat(30) + "\r");
    console.log(showReview(g, rows).join("\n"));
    if (recorded) console.log("\n" + (found ? showRecord(g, found, rows).join("\n") : "  None of the recorded games is this one: no two hands of it have these cards in this order."));
    console.log("");
  }
  return 0;
}

module.exports = {chart, leftOf, readHand, readHistory, readSummary, wheelOf, kindOf, gather, spot, before, ask, review, buyins, field, raisers, tally, width, lies, fit, pair, recordOf, levelSeconds, fitsLevels, handSeconds,
                  showHands, showReview, showRecord, showField, showPace, KINDS};
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
