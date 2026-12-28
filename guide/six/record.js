/* Spin & Gold 6-max: the record of a game.

   The page can keep a game as it is entered: when it started, every hand as it stood on the page when the
   next one was asked for (the table, your cards, what happened, the page's answer and, where you said it,
   what you played), and how the game ended (your place).  This file says what such a record holds and reads
   it: the page writes with it, and tools/spin6_games.js reads the files the page hands out.  Nothing here
   touches the page or its store, and nothing leaves the browser unless you download or copy it.

   A game:  {id, page, started, zone, game, prizes, buyin, hands: [...], ended, place, prize, note, edited}
     started, ended  milliseconds since 1970 (UTC); zone: the browser's minutes behind UTC when it started
     game, prizes    the wheel as it was set when the game ended, and what it pays in buy-ins
     place           1 to 6, or null: kept without a place; prize: what that place paid, in buy-ins
     edited          when it last changed after it ended: its place, buy-in or note put right, or an answer
                     worked out that was still owed; left out: never
   A hand:  {no, t, game, n, seat, pos, stacks, kinds, hand, line, who, size, set, asked, page, none, first, did}
     t               when it was put away (the next hand asked for, or the game ended)
     n, seat, pos    players at the table, your turn in the order of play (0 acts first) and its name
     stacks, kinds   every player's stack in big blinds at the start of the hand and the kind of player he
                     was set to, in the order of play (the last two are the blinds); kinds is null at your seat
     hand            your cards as a hand of the chart ("A7o"), or null: none were entered
     line, who, size what happened: open (nobody in), limp, raise, allin, re_allin (you raised, then all-ins);
                     who: the seats it names (the raiser first, then the callers); size: the raise in big blinds
     set             true where you chose what happened in this hand; left out where the page's own first
                     guess stood (nobody in; in the big blind an all-in from the seat before it), which says
                     nothing about what the table did
     asked           true where the page asked who it was (who moved all-in, raised or called: more than one
                     seat could be meant, and none was tapped) and the hand was put away before it was told.
                     The page gave no answer then, and who holds only its guess.  From page 12; before it the
                     page answered that guess, and such a hand has an answer and no mark
     page            the page's answer when the hand was put away: {play, delta, close} and with a small raise
                     {size, calls}; near: for a close hand, the plays it is close to (one or two, never every
                     other play); solid: the play against solid players where the kinds changed it.  null: no
                     cards, the answer was not worked out yet, there was nothing to decide, or the page had
                     asked who it was
     none            true where there was nothing to decide (all-in by the blind); left out otherwise
     first           with re_allin: the answer the page gave first in, where it was seen, and (did) the play
                     you said there; at: {game, stacks, kinds}, the table it was seen at, where that is not
                     the hand's (a stack, a kind of player or the wheel was put right after the hand went on)
     did             what you said you played (FOLD, CHECK, CALL, RAISE, ALLIN), or null: not said */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Spin6Record = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const WHAT = "menlo-six-games", VERSION = 1;
  const RANKS = "AKQJT98765432";
  const NAMES = ["UTG", "HJ", "CO", "BTN", "SB", "BB"];
  const LINES = ["open", "limp", "raise", "allin", "re_allin"];
  const PLAYS = ["FOLD", "CHECK", "CALL", "RAISE", "ALLIN"];                    // what a player can say he did
  const CODES = ["FOLD", "CHECK", "CALL", "LIMP", "RAISE", "RAISE_CALL", "ALLIN"];   // the page's plays
  const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
  const seatNames = (n) => (n === 2 ? ["SB", "BB"] : NAMES.slice(6 - n));
  const round = (x, digits) => { const p = Math.pow(10, digits); return Math.round(x * p) / p; };
  const two = (x) => String(x).padStart(2, "0");

  /* a hand of the chart, as it is written: AA, AKs, T9o (the higher card first) */
  function isHand(text) {
    if (typeof text !== "string" || !/^[AKQJT2-9]{2}[so]?$/.test(text)) return false;
    const a = RANKS.indexOf(text[0]), b = RANKS.indexOf(text[1]);
    return a === b ? text.length === 2 : a < b && text.length === 3;
  }
  /* ... and as the page holds it: the two ranks (0 the ace) and whether they are suited */
  function cards(text) {
    if (!isHand(text)) return [null, null, false];
    return [RANKS.indexOf(text[0]), RANKS.indexOf(text[1]), text[2] === "s"];
  }

  /* the plays a player can say he made, by what happened before him */
  function options(line, bigBlind) {
    if (line === "allin" || line === "re_allin") return ["FOLD", "CALL"];
    if (line === "limp" && bigBlind) return ["CHECK", "RAISE", "ALLIN"];
    return ["FOLD", "CALL", "RAISE", "ALLIN"];
  }
  /* the page's play in the same words: against an all-in its "all-in" is a call that shuts the others out */
  function said(code, line) {
    if (code === "LIMP") return "CALL";
    if (code === "RAISE_CALL") return "RAISE";
    if (code === "ALLIN" && (line === "allin" || line === "re_allin")) return "CALL";
    return code;
  }
  /* What you played against the page's play.  null: one of the two is not known.  Otherwise
       same  it is the page's play
       fine  it is not, and counts as right all the same: the play a close hand is close to, or an all-in that
             earns where the page raises small (the page cannot price the one against the other)
       cost  what it gave up in big blinds' worth of prize money, where the page can price it (an all-in, or the
             call of one, against a fold or a check); null where it cannot.  An all-in that loses against a fold
             gave up at least that, whatever the page's play was: the page's play is no worse than the fold. */
  /* the plays a close hand is close to, in the words a player says them.  A record that does not name them:
     against an all-in the other of the two plays; first in and behind callers the all-in against staying out;
     against a small raise nothing can be said. */
  function nearOf(hand, theirs) {
    const near = hand.page.near;
    if (Array.isArray(near)) return near.map((c) => said(c, hand.line));
    if (hand.line === "allin" || hand.line === "re_allin") return [theirs === "FOLD" ? "CALL" : "FOLD"];
    if (hand.line === "raise") return [];
    return theirs === "ALLIN" ? ["FOLD", "CHECK"] : ["ALLIN"];
  }
  function judge(hand) {
    const page = hand && hand.page, did = hand && hand.did;
    if (!page || !did || !CODES.includes(page.play)) return null;
    const theirs = said(page.play, hand.line), d = Number(page.delta) || 0;
    if (did === theirs) return {same: true, fine: true, cost: 0};
    if (page.close && nearOf(hand, theirs).includes(did)) return {same: false, fine: true, cost: 0};
    const out = {same: false, fine: false, cost: null};
    const stay = (p) => p === "FOLD" || p === "CHECK";
    if (hand.line === "allin" || hand.line === "re_allin") out.cost = Math.abs(d);
    else if (did === "ALLIN" && (stay(theirs) || d < 0)) out.cost = Math.max(0, -d);
    else if (stay(did) && theirs === "ALLIN") out.cost = Math.max(0, d);
    else if (hand.line === "open" && theirs === "RAISE") {
      /* the page raises small and has no number for the raise itself: an all-in is set against a fold, and a
         fold has given up at least what the all-in was worth */
      if (did === "ALLIN") { out.cost = Math.max(0, -d); out.fine = d > 0; }
      else if (did === "FOLD" && d > 0) out.cost = d;
    }
    if (out.cost != null) out.cost = round(out.cost, 3);
    return out;
  }

  /* ---------- writing ---------- */

  function newId(now, rnd) {
    const d = new Date(now), r = Math.floor((rnd == null ? Math.random() : rnd) * 1679616).toString(36).padStart(4, "0");
    return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}-${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}-${r}`;
  }
  function newGame(o) {
    return {id: newId(o.now, o.rnd), page: o.page, started: o.now, zone: o.zone == null ? null : o.zone, game: o.game,
            prizes: (o.prizes || []).slice(), buyin: o.buyin == null ? null : o.buyin, hands: [], ended: null, place: null, prize: null, note: ""};
  }
  /* a hand as it stood on the page */
  function hand(o) {
    const h = {no: o.no, t: o.t, game: o.game, n: o.n, seat: o.seat, pos: seatNames(o.n)[o.seat],
               stacks: o.stacks.map((v) => round(Number(v), 1)), kinds: o.kinds.map((k, i) => (i === o.seat ? null : k)),
               hand: isHand(o.hand) ? o.hand : null, line: o.line};
    const asked = !!o.asked && o.line !== "open";
    if (o.line !== "open") h.who = (o.who || []).slice();
    if (o.line === "raise" || o.line === "re_allin") h.size = o.size;
    if (o.set && !asked) h.set = true;
    if (asked) h.asked = true;
    h.page = h.hand && o.page && !asked ? o.page : null;
    if (h.hand && !h.page && o.none && !asked) h.none = true;
    if (o.line === "re_allin" && o.first) h.first = o.first;
    h.did = h.hand && PLAYS.includes(o.did) ? o.did : null;
    return h;
  }
  /* the page's answer for one hand, as the record keeps it */
  function answer(o) {
    const a = {play: o.play, delta: round(Number(o.delta) || 0, 3), close: !!o.close};
    if (a.close && Array.isArray(o.near) && o.near.length) a.near = o.near.slice();
    if ((o.play === "RAISE" || o.play === "RAISE_CALL") && o.size) { a.size = o.size; if (o.calls != null) a.calls = o.calls; }
    if (o.solid && said(o.solid, o.line) !== said(o.play, o.line)) a.solid = o.solid;
    return a;
  }
  const prizeOf = (prizes, place) => (place >= 1 && prizes && prizes[place - 1] ? prizes[place - 1] : 0);
  function finish(game, o) {
    game.ended = o.now;
    if (o.game) game.game = o.game;
    if (o.prizes) game.prizes = o.prizes.slice();
    if (o.buyin !== undefined) game.buyin = o.buyin;
    place(game, o.place);
    game.note = String(o.note || "").slice(0, 200);
    return game;
  }
  /* the place a game ended in (1 to 6; anything else: kept without a place) and what it paid */
  function place(game, p) {
    game.place = p >= 1 && p <= 6 ? Math.round(p) : null;
    game.prize = game.place ? prizeOf(game.prizes, game.place) : null;
    return game;
  }

  /* ---------- the file the page hands out ---------- */

  function file(games, o) {
    return {what: WHAT, version: VERSION, page: o.page, exported: o.now, exportedText: new Date(o.now).toISOString(), games};
  }
  /* as text: one line for a game's head and one for every hand, so that a file reads and compares by line */
  function write(f) {
    const head = Object.assign({}, f);
    delete head.games;
    const games = (f.games || []).map((g) => {
      const top = Object.assign({}, g), hands = g.hands || [];
      delete top.hands;
      return "  " + JSON.stringify(top).slice(0, -1) + ',"hands":[' + (hands.length ? "\n" + hands.map((h) => "    " + JSON.stringify(h)).join(",\n") + "\n  " : "") + "]}";
    });
    return JSON.stringify(head).slice(0, -1) + ',"games":[' + (games.length ? "\n" + games.join(",\n") + "\n" : "") + "]}\n";
  }
  function fileName(now) {
    const d = new Date(now);
    return `menlo-six-games-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.json`;
  }
  /* a file's games, whatever it was: the page's file, or a bare list of games */
  function gamesOf(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object" && Array.isArray(data.games)) return data.games;
    return null;
  }
  /* several lists into one: a game is known by its id.  Of two with the same id the one with more hands
     stays; with as many, the one that was changed later (its end, or the last time its place, buy-in or note
     was put right: a place that was taken away counts too); and where that says nothing, the one from the
     later list.  An answer that only the other copy has goes over to the one that stays: a file taken while
     an answer was still owed does not take that answer away again. */
  function merge(lists) {
    const by = new Map();
    const hands = (g) => (g.hands ? g.hands.length : 0), stamp = (g) => Math.max(Number(g.edited) || 0, Number(g.ended) || 0);
    for (const list of lists) for (const g of list) {
      if (!whole(g)) continue;
      const old = by.get(g.id);
      if (!old) by.set(g.id, g);
      else if (hands(g) > hands(old) || (hands(g) === hands(old) && stamp(g) >= stamp(old))) by.set(g.id, filled(g, old));
      else by.set(g.id, filled(old, g));
    }
    return Array.from(by.values()).sort((a, b) => a.started - b.started || (a.id < b.id ? -1 : 1));
  }
  /* a game with the answers that only another copy of it has: the game itself where there are none */
  function filled(g, other) {
    let out = g;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const lacks = (h) => !h.page && !h.none && !h.asked, plan = (h) => !!h.page && h.page.calls != null;
    (Array.isArray(g.hands) ? g.hands : []).forEach((h, j) => {
      const o = Array.isArray(other.hands) ? other.hands[j] : null;
      if (!h || !o || typeof h !== "object" || typeof o !== "object") return;
      if (h.no !== o.no || h.t !== o.t || h.hand !== o.hand || h.line !== o.line || h.seat !== o.seat || !same(h.stacks, o.stacks) || !same(h.kinds, o.kinds) || !same(h.who, o.who)) return;
      const whole = lacks(h) && !lacks(o), planned = !!h.page && !!o.page && !plan(h) && plan(o) && h.page.play === o.page.play;
      if (!whole && !planned) return;
      if (out === g) out = Object.assign({}, g, {hands: g.hands.slice()});
      out.hands[j] = Object.assign({}, h, o.page ? {page: o.page} : {none: true});
    });
    return out;
  }

  /* ---------- reading ---------- */

  /* enough of a game to show and to keep */
  const whole = (g) => !!g && typeof g === "object" && typeof g.id === "string" && typeof g.started === "number" && Array.isArray(g.hands);

  /* What is wrong with a file or a list of games: every finding with its weight.  Hard: a part that is read
     is missing or of another kind, and the page could not show the game.  Soft: the game says something that
     cannot be so.  kinds, wheels: the names the page knows (left out: not looked at). */
  function look(data, o) {
    const out = [], kinds = o && o.kinds, wheels = o && o.wheels, games = gamesOf(data);
    if (!games) return [{text: "not a file of games: no list of games in it", hard: true}];
    if (!Array.isArray(data)) {
      if (data.what !== WHAT) out.push({text: `what: ${JSON.stringify(data.what)}, not "${WHAT}"`, hard: true});
      if (data.version !== VERSION) out.push({text: `version ${JSON.stringify(data.version)}: this reader knows version ${VERSION}`, hard: true});
    }
    /* a number of the game: big blinds, buy-ins, a page (none of them comes near a million) */
    const seen = new Set(), num = (x) => typeof x === "number" && Math.abs(x) <= 1e6, count = (x) => x == null || num(x);
    const time = (x) => typeof x === "number" && Math.abs(x) <= 8.6e15;     // a time a calendar can show, in any time zone
    const kind = (k) => k === null || typeof k === "string";
    /* an answer as the page writes it, and the table an answer first in was seen at */
    const answerOk = (a) => !!a && typeof a === "object" && CODES.includes(a.play) && num(a.delta) && typeof a.close === "boolean" &&
                            (a.size == null || (num(a.size) && a.size > 0)) && (a.calls == null || a.calls === 0 || a.calls === 1 || a.calls === 2) &&
                            (a.solid == null || CODES.includes(a.solid)) && (a.near == null || Array.isArray(a.near));
    const tableOk = (t, n) => t == null || (typeof t === "object" && typeof t.game === "string" && Array.isArray(t.stacks) && t.stacks.length === n && t.stacks.every((v) => num(v) && v > 0) &&
                                            Array.isArray(t.kinds) && t.kinds.length === n && t.kinds.every(kind));
    games.forEach((g, i) => {
      const at = `game ${i + 1}` + (g && typeof g.id === "string" ? ` (${g.id})` : "");
      const say = (text, hard) => out.push({text: `${at}: ${text}`, hard: !!hard});
      if (!whole(g)) { say("no id, start or list of hands", true); return; }
      if (seen.has(g.id)) say("the same id twice");
      seen.add(g.id);
      if (!time(g.started)) say(`started ${JSON.stringify(g.started)}`, true);
      if (!(g.zone == null || (num(g.zone) && Math.abs(g.zone) <= 1440))) say(`a time zone of ${JSON.stringify(g.zone)}`, true);
      if (!count(g.page)) say(`page ${JSON.stringify(g.page)}`, true);
      if (typeof g.game !== "string") say(`wheel ${JSON.stringify(g.game)}`, true);
      else if (wheels && !wheels.includes(g.game)) say(`wheel ${JSON.stringify(g.game)}`);
      if (!Array.isArray(g.prizes) || g.prizes.some((p) => !(num(p) && p > 0))) say("prizes", true);
      if (!(g.place === null || (Number.isInteger(g.place) && g.place >= 1 && g.place <= 6))) say(`place ${JSON.stringify(g.place)}`, true);
      if (!count(g.prize)) say(`a prize of ${JSON.stringify(g.prize)}`, true);
      else if (g.place && Array.isArray(g.prizes) && g.prize !== prizeOf(g.prizes, g.place)) say(`place ${g.place} is paid ${prizeOf(g.prizes, g.place)}, not ${JSON.stringify(g.prize)}`);
      else if (!g.place && g.prize != null) say("a prize without a place");
      if (!(g.ended == null || time(g.ended))) say(`ended ${JSON.stringify(g.ended)}`, true);
      else if (g.ended != null && !(g.ended >= g.started)) say("ended before it started");
      if (!(g.edited == null || time(g.edited))) say(`edited ${JSON.stringify(g.edited)}`, true);
      else if (g.edited != null && !(g.ended != null && g.edited >= g.ended)) say("put right before it ended");
      if (!count(g.buyin)) say(`a buy-in of ${JSON.stringify(g.buyin)}`, true);
      if (!(g.note == null || typeof g.note === "string")) say("a note that is no text", true);
      let last = g.started;
      g.hands.forEach((h, j) => {
        const bad = (text, hard) => out.push({text: `${at}, hand ${j + 1}: ${text}`, hard: !!hard});
        if (!h || typeof h !== "object") { bad("not a hand", true); return; }
        if (!Number.isInteger(h.no)) bad(`numbered ${JSON.stringify(h.no)}`, true);
        else if (h.no !== j + 1) bad(`numbered ${JSON.stringify(h.no)}`);
        if (!time(h.t)) bad(`put away at ${JSON.stringify(h.t)}`, true);
        else if (!(h.t >= last)) bad("put away before the one before it"); else last = h.t;
        if (!(Number.isInteger(h.n) && h.n >= 2 && h.n <= 6)) { bad(`${JSON.stringify(h.n)} players`, true); return; }
        if (!(Number.isInteger(h.seat) && h.seat >= 0 && h.seat < h.n)) { bad(`seat ${JSON.stringify(h.seat)} of ${h.n}`, true); return; }
        if (h.pos !== seatNames(h.n)[h.seat]) bad(`seat ${h.seat} of ${h.n} is ${seatNames(h.n)[h.seat]}, not ${JSON.stringify(h.pos)}`, typeof h.pos !== "string");
        if (!Array.isArray(h.stacks) || h.stacks.length !== h.n || h.stacks.some((v) => !(num(v) && v > 0))) bad("stacks", true);
        if (!Array.isArray(h.kinds) || h.kinds.length !== h.n || !h.kinds.every(kind)) bad("kinds of player", true);
        else if (h.kinds[h.seat] !== null) bad("kinds of player");
        else if (kinds && h.kinds.some((k, s) => s !== h.seat && !kinds.includes(k))) bad(`a kind of player this page does not know: ${h.kinds.filter((k) => k !== null && !kinds.includes(k)).join(", ")}`);
        if (typeof h.game !== "string") bad(`wheel ${JSON.stringify(h.game)}`, true);
        else if (wheels && !wheels.includes(h.game)) bad(`wheel ${JSON.stringify(h.game)}`);
        if (!(h.hand === null || isHand(h.hand))) bad(`cards ${JSON.stringify(h.hand)}`, true);
        if (!LINES.includes(h.line)) { bad(`line ${JSON.stringify(h.line)}`, true); return; }
        if (h.who != null && !Array.isArray(h.who)) bad("the seats it names", true);
        else if (h.line === "open" && h.who && h.who.length) bad("first in, and seats are named");
        if (!(h.set == null || h.set === true)) bad("the mark that what happened was chosen by hand");
        if (!(h.asked == null || h.asked === true)) bad("the mark that the page asked who it was");
        else if (h.asked && (h.line === "open" || h.set || h.page || h.none)) bad("the page asked who it was, and nobody was in, or the seats were chosen, or there is an answer");
        if (h.line === "open" || h.line === "re_allin" ? h.seat === h.n - 1 : h.seat === 0) bad(`${h.line} from the ${h.pos} seat`);
        if (h.line !== "open") {
          const seat = (k) => Number.isInteger(k) && k >= 0 && k < h.n, ok = (k) => (h.line === "re_allin" ? k > h.seat : k < h.seat);
          if (!Array.isArray(h.who) || !h.who.length || !h.who.every(seat)) bad(`${h.line}: the seats it names`, true);
          else if (!h.who.every(ok) || new Set(h.who).size !== h.who.length) bad(`${h.line}: the seats it names`);
        }
        if (h.line === "raise" || h.line === "re_allin") {
          if (!num(h.size)) bad(`a raise to ${JSON.stringify(h.size)}`, true);
          else if (!(h.size > 1)) bad(`a raise to ${JSON.stringify(h.size)}`);
        }
        if (!(h.did === null || PLAYS.includes(h.did))) bad(`played ${JSON.stringify(h.did)}`, true);
        else if (h.did && !h.hand) bad("a play without cards");
        if (h.page !== null && !answerOk(h.page)) bad("the page's answer", true);
        else if (h.page && !h.hand) bad("an answer without cards");
        else if (h.page && h.page.near != null && !(Array.isArray(h.page.near) && h.page.near.length && h.page.near.every((c) => CODES.includes(c)) && h.page.close)) bad("the plays the answer is close to");
        if (h.none != null && !(h.none === true && h.hand && !h.page)) bad("nothing to decide, and an answer or no cards");
        if (h.first != null && !(answerOk(h.first) && (h.first.did == null || PLAYS.includes(h.first.did)) && tableOk(h.first.at, h.n))) bad("the answer first in", true);
        else if (h.first != null && h.line !== "re_allin") bad("the answer first in");
      });
    });
    return out;
  }
  /* ... as sentences; none: it is a file this page wrote */
  const problems = (data, o) => look(data, o).map((p) => p.text);
  /* a game the page can show and keep: every part it reads is there and of its kind */
  const sound = (g) => whole(g) && !look([g]).some((p) => p.hard);

  /* what happened, in words: "first in", "BTN all-in", "CO raised to 2bb, BTN called" */
  function spot(h) {
    const nm = seatNames(h.n), list = (a) => (a || []).map((k) => nm[k]).join(" and ");
    /* the page asked who it was and was not told: the seats it holds are not said.  In the big blind the
       all-in itself is the page's own first guess */
    if (h.asked) switch (h.line) {
      case "allin": return h.seat === h.n - 1 ? "not said what happened" : "an all-in, not said whose";
      case "raise": return `a raise to ${h.size}bb, not said whose`;
      case "limp": return "callers, not said who";
      case "re_allin": return `you raised to ${h.size}bb, an all-in, not said whose`;
    }
    switch (h.line) {
      case "open": return "first in";
      case "allin": return `${list(h.who)} all-in`;
      case "raise": return `${nm[h.who[0]]} raised to ${h.size}bb` + (h.who.length > 1 ? `, ${list(h.who.slice(1))} called` : "");
      case "limp": return `${list(h.who)} only called`;
      case "re_allin": return `you raised to ${h.size}bb, ${list(h.who)} all-in`;
    }
    return String(h.line);
  }
  const WORD = {FOLD: "fold", CHECK: "check", CALL: "call", LIMP: "call", RAISE: "raise", RAISE_CALL: "raise", ALLIN: "all-in"};
  const playWord = (code, line) => WORD[said(code, line)] || String(code).toLowerCase();
  /* a hand on one line, for a list */
  function words(h) {
    const parts = [`${seatNames(h.n)[h.seat]} of ${h.n}`, `${round(h.stacks[h.seat], 1)}bb`];
    if (!h.hand) { parts.push("no cards"); return parts.join(" \u00b7 "); }
    parts.push(h.hand, spot(h));
    let text = parts.join(" \u00b7 ") + (h.none ? " (nothing to decide)" : "");
    if (h.page) text += ` \u2192 ${playWord(h.page.play, h.line)}${h.page.size ? " to " + h.page.size + "bb" : ""}${h.page.close ? " (close)" : ""}`;
    if (h.did) {
      const j = judge(h);
      text += `; you: ${WORD[h.did]}` + (j && !j.same && !j.fine && j.cost > 0 ? ` (${j.cost.toFixed(2)}bb given up)` : "");
    }
    return text;
  }

  /* what a list of games comes to */
  function summary(games) {
    const s = {games: 0, placed: 0, places: [0, 0, 0, 0, 0, 0], paid: 0, won: 0, net: 0, hands: 0, cards: 0, answered: 0,
               said: 0, same: 0, fine: 0, other: 0, lost: 0, unpriced: 0};
    for (const g of games) {
      s.games++;
      if (g.place >= 1 && g.place <= 6) { s.placed++; s.places[g.place - 1]++; s.won += g.prize || 0; if (g.prize > 0) s.paid++; }
      for (const h of g.hands) {
        s.hands++;
        if (h.hand) s.cards++;
        if (h.page) s.answered++;
        const j = judge(h);
        if (!j) continue;
        s.said++;
        if (j.same) s.same++;
        else if (j.fine) s.fine++;
        else { s.other++; if (j.cost == null) s.unpriced++; else s.lost += j.cost; }
      }
    }
    s.won = round(s.won, 2); s.net = round(s.won - s.placed, 2); s.lost = round(s.lost, 3);
    return s;
  }

  return {WHAT, VERSION, LINES, PLAYS, CODES, ORDINAL, seatNames, isHand, cards, options, said, judge, newId, newGame, hand, answer,
          prizeOf, finish, place, file, write, fileName, gamesOf, merge, whole, sound, problems, spot, words, playWord, summary};
});
