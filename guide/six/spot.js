/* Menlo quick guide: a spot said in a few taps.

   The quick views of the two pages (Spin & Gold with six players, the Daily Hyper) ask for the least a play can
   be read from.  This file is what both make of the taps: who is in the pot, which stacks were said, and from
   those the table and the question the coach is asked.  It knows no wheel, no stage and no prize: a page adds
   those.  Nothing here touches the page, so the same code runs in the tests.

   A spot: {n, seat, line, who, stack, cover, their, rest, size}
     n      players at the table
     seat   yours, in the order of play: 0 is the first to act, n-2 the small blind, n-1 the big blind
     line   "open"   nobody has entered
            "allin"  players are all-in before you             who: all of them (the first moved in, the others
                                                               called or moved in over it; a player who called
                                                               with chips behind is counted as all-in)
            "raise"  a small raise before you                  who: the raiser first (the first seat that was
                                                               tapped), then the players who called it, in the
                                                               order of play; a caller can sit before the raiser
                                                               (he had only called, and has still to answer)
            "limp"   players only called                       who: all of them
            "mine"   you raised first, and players behind you  who: all of them
                     moved all-in
     stack  the stack in play, in big blinds: yours, or the lower stack that can call (against an all-in or a
            raise that player's, or yours if yours is lower).  Every player is taken to have it.
     cover  with that one stack, who has more chips than it: null (nobody, by much), "they" (the stack is
            yours, and the others have more), "me" (the stack is theirs, and you have more).  More is taken
            as twice the stack.
     rest   the stack of every other player, if it was said
     their  {seat: stack} for the players whose own stack was said (in the pot or not)
            Once a stack was said for another player, stack is your own and cover says nothing.
     size   what the raise was to, in big blinds ("raise": the raiser's)

   A page says once what its game and its tables are, and hands that to the functions that need it:
     opt: {least, most   players at a table
           sizes         the raises that can be said
           commits       (size, stack) -> is a raise to size by a player with that stack his all-in in all but
                         name?  (he does not fold after it; the page's table view has the same rule)
           stacks, raise, raiseFrom   the stacks of the tables worked out beforehand, what a raise is to in
                         them, and the stack from which they have one} */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.QuickSpot = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const LINES = ["open", "allin", "raise", "limp", "mine"];
  /* every stack the minus and the plus step through; the buttons of a page are some of them */
  const LADDER = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 30, 35, 40, 50, 60];
  /* what "more chips" is taken to be, in stacks in play (set by a measurement on real decisions) */
  const MORE = 2;
  const onLadder = (x) => LADDER.includes(x);
  const nearest = (x, list) => list.reduce((a, s) => (Math.abs(s - x) < Math.abs(a - x) - 1e-9 ? s : a), list[0]);

  /* can the line be, in that seat?  The first to act has nobody before him; in the big blind somebody has
     always entered, and nobody is left to move all-in over a raise of his */
  const can = (line, n, seat) => (line === "open" || line === "mine" ? seat < n - 1 : seat > 0);
  /* the seats a line can be about: the players before you, or after your own raise the players behind you */
  function seats(line, n, seat) {
    const out = [];
    if (line === "mine") for (let k = seat + 1; k < n; k++) out.push(k);
    else if (line !== "open") for (let k = 0; k < seat; k++) out.push(k);
    return out;
  }
  /* A spot as it can be.  A line that cannot be in the seat becomes the one that can ("open", or in the big
     blind "allin"); seats the line cannot be about are dropped; where only one seat can be meant it is the
     one; stacks are stacks of the ladder, and none is kept for a seat that is not there or is your own. */
  function fix(s, opt) {
    const o = opt || {};
    s.n = Math.min(o.most || 9, Math.max(o.least || 2, s.n | 0));
    s.seat = Math.min(s.n - 1, Math.max(0, s.seat | 0));
    if (!LINES.includes(s.line) || !can(s.line, s.n, s.seat)) s.line = s.seat < s.n - 1 ? "open" : "allin";
    const ok = seats(s.line, s.n, s.seat);
    s.who = (Array.isArray(s.who) ? s.who : []).filter((k, i, a) => ok.includes(k) && a.indexOf(k) === i);
    /* in the order of play; in a raise the raiser stays first, whoever sits before him */
    s.who = s.line === "raise" ? s.who.slice(0, 1).concat(s.who.slice(1).sort((a, b) => a - b)) : s.who.sort((a, b) => a - b);
    if (!s.who.length && ok.length === 1) s.who = [ok[0]];
    s.stack = onLadder(s.stack) ? s.stack : nearest(Number(s.stack) || 10, LADDER);
    const their = {};
    if (s.their && typeof s.their === "object") for (let k = 0; k < s.n; k++) if (k !== s.seat && onLadder(s.their[k])) their[k] = s.their[k];
    s.their = their;
    s.rest = onLadder(s.rest) ? s.rest : null;
    s.cover = !said(s) && (s.cover === "they" || s.cover === "me") ? s.cover : null;
    const sizes = o.sizes || [2];
    s.size = sizes.includes(s.size) ? s.size : sizes[0];
    return s;
  }
  /* the line needs to be told who it was, and has not been */
  const asks = (s) => s.line !== "open" && !s.who.length;
  /* A seat tapped: in the pot, or out of it again.  In a raise the first seat tapped is the raiser, and the
     raiser tapped again takes the raise away: who raised is then asked afresh. */
  function toggle(s, k) {
    const at = s.who.indexOf(k);
    if (at < 0) s.who.push(k);
    else if (s.line === "raise" && at === 0) s.who = [];
    else s.who.splice(at, 1);
    return s;
  }
  /* was a stack said for another player?  Then yours is your own, and each player has his */
  const said = (s) => s.rest != null || Object.keys(s.their || {}).length > 0;
  /* "more chips" than the stack in play: twice as many, as a stack of the ladder */
  const more = (x) => nearest(MORE * x, LADDER);
  /* One player's stack.  With the others' stacks said: his own if it was said, or every other player's if
     that was, or yours.  With one stack for the table: that stack, and twice as much for whoever has more. */
  function stackOf(s, k) {
    if (said(s)) return k === s.seat ? s.stack : s.their[k] != null ? s.their[k] : s.rest != null ? s.rest : s.stack;
    return s.cover === (k === s.seat ? "me" : "they") ? more(s.stack) : s.stack;
  }
  /* the stack of every player, in the order of play */
  function stacks(s) {
    const out = [];
    for (let k = 0; k < s.n; k++) out.push(stackOf(s, k));
    return out;
  }
  /* every player has your stack */
  const level = (s) => stacks(s).every((x) => x === s.stack);
  /* a small raise that commits the raiser is his all-in */
  const shoved = (s, opt) => s.line === "raise" && s.who.length > 0 && !!opt.commits && !!opt.commits(s.size, stackOf(s, s.who[0]));
  /* the line as the coach is asked it */
  const lineOf = (s, opt) => (s.line === "mine" ? "re_allin" : shoved(s, opt) ? "allin" : s.line);
  /* The question for the coach's table.ask(), or null while the spot asks who it was.  own: what your own
     first raise was to ("mine": the page knows what it raises to in that seat). */
  function query(s, opt, own) {
    if (asks(s)) return null;
    const q = {hero: s.seat, line: lineOf(s, opt)};
    if (q.line === "allin" || q.line === "re_allin") q.from = s.who.slice();
    if (q.line === "raise") { q.from = s.who.slice(); q.size = s.size; }
    if (q.line === "limp") q.limpers = s.who.slice();
    if (q.line === "re_allin") q.size = own || 2;
    return q;
  }
  /* The tables worked out beforehand know three lines, each at a table where every player has the same stack:
     nobody in, one player all-in, one raise to opt.raise big blinds.  -> {line, from, stack}, or null where
     the spot is none of those and has to be solved. */
  function tabled(s, opt) {
    if (asks(s) || !level(s) || !opt.stacks.includes(s.stack)) return null;
    if (s.line === "open") return {line: "open", from: null, stack: s.stack};
    if (s.who.length !== 1) return null;
    if (s.line === "allin") return {line: "allin", from: s.who[0], stack: s.stack};
    if (s.line !== "raise") return null;
    if (shoved(s, opt)) return {line: "allin", from: s.who[0], stack: s.stack};          // whatever its size: it is his all-in
    return s.size === opt.raise && s.stack >= opt.raiseFrom ? {line: "raise", from: s.who[0], stack: s.stack} : null;
  }
  const bb = (x) => String(x) + "bb";
  /* what happened before you, in words: "HJ (8bb) all-in, CO called".  A stack that was said is named where
     it is not yours. */
  function before(s, names) {
    if (s.line === "open") return "nobody in";
    if (asks(s)) return {allin: "all-in", raise: "a raise", limp: "called", mine: "you raised, all-in"}[s.line];
    const tell = (k) => names[k] + (said(s) && stackOf(s, k) !== s.stack ? ` (${bb(stackOf(s, k))})` : ""), list = (a) => a.map(tell).join(" and ");
    if (s.line === "allin") return `${list(s.who)} all-in`;
    if (s.line === "limp") return `${list(s.who)} called`;
    if (s.line === "mine") return `you raised, ${list(s.who)} all-in`;
    return `${tell(s.who[0])} raised to ${bb(s.size)}` + (s.who.length > 1 ? `, ${list(s.who.slice(1))} called` : "");
  }
  /* what a player in the pot did, for a label: "all-in", "raised", "called" */
  const did = (s, k) => (s.line === "raise" ? (k === s.who[0] ? "raised" : "called") : s.line === "limp" ? "called" : "all-in");
  /* one step along the ladder from a stack, down or up */
  function step(x, by) {
    const at = LADDER.indexOf(onLadder(x) ? x : nearest(x, LADDER));
    return LADDER[Math.min(LADDER.length - 1, Math.max(0, at + by))];
  }
  /* The next hand.  Your seat moves on and every other player with it, so a stack that was said stays with its
     player; the stacks of the players who were in the pot are forgotten (that pot changed them). */
  function next(s) {
    const n = s.n, their = {};
    for (let k = 0; k < n; k++) if (k !== s.seat && s.their[k] != null && !s.who.includes(k)) their[(k - 1 + n) % n] = s.their[k];
    s.seat = (s.seat - 1 + n) % n;
    s.line = "open"; s.who = []; s.their = their;
    return s;
  }
  /* the spot as a text that is the same for the same spot (a page keys what it has solved by it) */
  const key = (s) => [s.n, s.seat, s.line, s.who.join("."), stacks(s).join("/"), s.line === "raise" ? s.size : ""].join("|");
  return {LINES, LADDER, MORE, can, seats, fix, asks, toggle, said, more, stacks, stackOf, level, shoved, lineOf, query, tabled, before, did, step, next, key, nearest};
});
