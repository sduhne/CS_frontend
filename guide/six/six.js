/* Menlo quick guide, Spin & Gold 6-max: the page.

   The same page as the earlier guide (cards, seat, stacks, what happened -> the play, the reason, the chart),
   for GGPoker's six-player Spin & Gold.  Nothing is read from tables here: the answer is worked out in the
   page for the table as it stands (six/engine.js, six/coach.js), a few passes between frames, so the page
   stays alive while it thinks.  It asks nobody for anything.

   The table is kept in the order of play: with six players UTG, HJ, CO, BTN, SB, BB (fewer lose the first
   ones); a player is a place in that order.

   A game can be recorded (six/record.js says what a record holds): its start, every hand as it stood here
   when the next one was asked for, and the place it ended in.  The record stays in the browser until it is
   downloaded or copied; the page still reads nothing but what is tapped. */
(function () {
  "use strict";

  const PAGE = 18;
  /* The table view (every stack and every player's kind typed, the table solved; with it the drill and the
     record of a game) is no longer offered: the quick tab solves the spots its tables do not have.  The view
     is still in this file, behind a word that only the page's own checks say, because the quick tab asks the
     coach through its functions. */
  const TABLE_VIEW = !!window.MENLO_TABLE;
  const CLASSIC = window.MENLO_CLASSIC == null ? "classic.html" : window.MENLO_CLASSIC;      // the earlier guide, where there is one beside this page
  const HYPER = window.MENLO_HYPER == null ? "hyper.html" : window.MENLO_HYPER;              // the Daily Hyper page, where there is one beside this page
  const FILES = !window.MENLO_NO_FILES;        // where the page is shown in a frame that hands out no files, the games are copied as text
  const RANKS = "AKQJT98765432";
  const G = window.Spin6Coach, GAMES = G.GAMES, PROFILES = G.PROFILES, R = window.Spin6Record;
  let E = null, C = null;

  const MARK = '<svg class="mark" viewBox="0 0 40 40" role="img" aria-label="Menlo Bet"><rect width="40" height="40" rx="9" fill="#FFD60A"/>' +
               '<path d="M8 30V11l12 11 12-11v19h-5V22l-7 6.5L13 22v8z" fill="#0A0A0B"/></svg>';
  const RESET_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
  const LINES = [
    {id: "open", group: 0, label: "Nobody in"},
    {id: "limp", group: 0, label: "Limpers"},
    {id: "raise", group: 0, label: "Raise"},
    {id: "allin", group: 0, label: "All-in"},
    {id: "re_allin", group: 1, label: "All-in"},
  ];
  const GROUPS = ["Before you", "You raised, then"];
  const KIND = {FOLD: "f", CHECK: "k", CALL: "c", LIMP: "c", RAISE: "r", RAISE_CALL: "rc", ALLIN: "j"};
  const LEGEND = {FOLD: "Fold", CHECK: "Check", CALL: "Call", LIMP: "Call", RAISE: "Raise", RAISE_CALL: "Raise, call an all-in", ALLIN: "All-in"};
  const VERB = {FOLD: "Fold", CHECK: "Check", CALL: "Call", LIMP: "Call", RAISE: "Raise", RAISE_CALL: "Raise", ALLIN: "All-in"};
  const ATTACK = ["RAISE", "RAISE_CALL", "ALLIN"];
  const PRESETS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30];
  const SIZES = [2, 2.2, 2.5, 3];
  const PROFILE_ORDER = ["unknown", "std", "chips", "tight", "station", "wild", "passive", "loose"];
  const NOBODY = "unknown";                      // the kind every player starts as
  const SLICE = 14;                              // milliseconds of solving between two looks at the page

  const DEFAULTS = {
    game: "x4", n: 6, seat: 3, stacks: [15, 15, 15, 15, 15, 15], prof: [NOBODY, NOBODY, NOBODY, NOBODY, NOBODY, NOBODY],
    r1: null, r2: null, suited: false, line: "open", who: [], size: 2, edit: null, drill: null,
    chips: 1,                           // the stacks follow the wheel (a table kept by an earlier page has no such mark)
  };
  let state = JSON.parse(JSON.stringify(DEFAULTS));
  let undo = null, undoHand = null, undoTimer = null, notesOpen = false, away = false;

  /* ---------- small helpers ---------- */

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const has = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);      // a name read from a store may be any word
  const set = (patch) => ` data-set="${esc(JSON.stringify(patch))}"`;
  const pct = (x) => Math.round(100 * x) + "%";
  const prizeWords = (prizes) => prizes.join(", ").replace(/, ([^,]*)$/, " and $1");
  const bbText = (x) => (Math.round(x * 10) / 10) + "bb";
  /* big blinds to the hundredth; an amount that would then read as nothing, to the thousandth */
  /* an amount in big blinds: to the hundredth; under half a hundredth to the thousandth; under half a thousandth in
     words, so that no play "loses 0.00bb" (with its sign the same amount is "0.000") */
  const hair = (x) => x !== 0 && Math.abs(x) < 0.0005;
  const fig = (x) => { const a = Math.abs(x); return hair(x) ? "less than 0.001" : a.toFixed(a < 0.005 && a >= 0.0005 ? 3 : 2); };
  const signed = (x) => (x >= 0 ? "+" : "&minus;") + (hair(x) ? "0.000" : fig(x)) + "bb";
  const names = (st) => G.seatNames(st.n);
  const handName = (h) => C.HANDS[h];
  const weight = (h) => (h % 14 === 0 ? 6 : Math.floor(h / 13) < h % 13 ? 4 : 12);
  function handIndex(st) {
    if (st.r1 == null || st.r2 == null) return null;
    if (st.r1 === st.r2) return st.r1 * 14;
    const hi = Math.min(st.r1, st.r2), lo = Math.max(st.r1, st.r2);
    return st.suited ? hi * 13 + lo : lo * 13 + hi;
  }
  function chipRow(items, on, key, small) {
    return items.map(([value, label]) =>
      `<button class="chip${small ? " small" : ""}${value === on ? " on" : ""}" aria-pressed="${value === on}"${set({[key]: value})}>${esc(label)}</button>`).join("");
  }

  /* ---------- what the table can be ---------- */

  const can = (line, st) => (line === "open" || line === "re_allin" ? st.seat < st.n - 1 : st.seat > 0);
  /* the seats a line asks about: the players before you, or behind you after your own raise */
  function seatsFor(line, st) {
    const out = [];
    if (line === "re_allin") for (let k = st.seat + 1; k < st.n; k++) out.push(k);
    else if (line !== "open") for (let k = 0; k < st.seat; k++) out.push(k);
    return out;
  }
  /* What a line says of the seats is the user's word once a seat was tapped (named: the line and its seats
     as they stood then).  Until then the seats are the page's own guess: the seat before yours, or behind
     your raise the big blind.  Page 11 answered that guess, and an all-in from an early seat was read as the
     small blind's, which is a far wider range.  Where more than one seat can be meant the page now asks, and
     answers when it is told. */
  const sig = (st) => st.line + ":" + st.who.join(",");
  const asks = (st) => !st.drill && st.line !== "open" && seatsFor(st.line, st).length > 1 && st.named !== sig(st);
  /* the seats as they are shown: none while the page asks */
  const whoOf = (st) => (asks(st) ? [] : st.who);
  const nameSeats = (st) => { normalize(st); st.named = sig(st); };
  function normalize(st) {
    st.n = Math.min(6, Math.max(2, st.n | 0));
    if (!Array.isArray(st.stacks)) st.stacks = [];
    if (!Array.isArray(st.prof)) st.prof = [];
    while (st.stacks.length < st.n) st.stacks.unshift(15);
    while (st.prof.length < st.n) st.prof.unshift(NOBODY);
    st.stacks = st.stacks.slice(st.stacks.length - st.n).map((v) => Math.min(300, Math.max(0.5, Math.round((Number(v) || 15) * 10) / 10)));
    st.prof = st.prof.slice(st.prof.length - st.n).map((p) => (has(PROFILES, p) ? p : NOBODY));
    st.seat = Math.min(st.n - 1, Math.max(0, st.seat | 0));
    if (!has(GAMES, st.game)) st.game = "x4";
    if (!LINES.some((l) => l.id === st.line) || !can(st.line, st)) st.line = st.seat < st.n - 1 ? "open" : "allin";
    const ok = seatsFor(st.line, st);
    st.who = (Array.isArray(st.who) ? st.who : []).filter((k, i, a) => ok.includes(k) && a.indexOf(k) === i);
    /* where no seat is named the page puts its own guess, and a guess is never the user's word */
    if (typeof st.named !== "string" || !st.who.length) st.named = null;
    if (st.line === "raise") {
      /* the raiser first, then the players between him and you who called */
      const raiser = st.who.length ? st.who[0] : ok[ok.length - 1];
      st.who = [raiser].concat(st.who.slice(1).filter((k) => k > raiser).sort((a, b) => a - b));
    } else if (st.line !== "open") {
      if (!st.who.length) st.who = [ok[ok.length - 1]];
      st.who.sort((a, b) => a - b);
    }
    if (!SIZES.includes(st.size)) st.size = 2;
    if (st.edit != null && !(st.edit >= 0 && st.edit < st.n)) st.edit = null;
    if (st.r1 != null && !(st.r1 >= 0 && st.r1 < 13)) st.r1 = null;
    if (st.r2 != null && !(st.r2 >= 0 && st.r2 < 13)) st.r2 = null;
    if (st.r1 == null) st.r2 = null;
    return st;
  }

  /* ---------- the question the page asks the coach ---------- */

  /* A table is solved once for all the questions about it.  The game without a raise does not depend on the
     kinds of player (they are worked in afterwards), so tables that differ only in those share it. */
  const tables = new Map(), mains = new Map();
  /* a kind of player as the coach takes it: the widths, and what the kind has of a share for chips or a floor */
  const kindFor = (p) => { const P = PROFILES[p], o = {bet: P.bet, call: P.call}; for (const k of ["chips", "floor", "safe", "often"]) if (P[k] != null) o[k] = P[k]; return o; };
  function tableOf(st) {
    const prizes = GAMES[st.game].prizes;
    const profiles = st.prof.map((p, k) => (k === st.seat || p === "std" ? null : kindFor(p)));
    const base = JSON.stringify([st.stacks, prizes]), key = base + JSON.stringify(profiles);
    let t = tables.get(key);
    if (!t) {
      if (tables.size > 8) tables.delete(tables.keys().next().value);
      t = C.table({stacks: st.stacks, prizes, profiles});
      if (mains.has(base)) t.runs.set("main", mains.get(base));
      else { if (mains.size > 8) mains.delete(mains.keys().next().value); mains.set(base, t.main()); }
      tables.set(key, t);
    }
    return t;
  }
  function queryOf(st) {
    const q = {hero: st.seat, line: st.line};
    if (st.line === "allin" || st.line === "re_allin") q.from = st.who.slice();
    if (st.line === "raise") { q.from = st.who.slice(); q.size = st.size; }
    if (st.line === "limp") q.limpers = st.who.slice();
    if (st.line === "re_allin") q.size = st.size;
    return q;
  }
  let ask = null, askKey = "", plan = null, timer = null;
  /* the same question at a table of solid players (they play the solved ranges), asked whenever a player here
     is of another kind: the page then says what the kinds changed.  It is worked out after the answer, and
     costs little: the game without a raise is shared. */
  let plain = null;
  const kinds = (st) => st.prof.some((p, k) => k !== st.seat && p !== "std");
  /* the game after your own small raise is wanted whenever the answer raises small: for the chart (which
     hands call an all-in) and for "If the hand goes on" */
  function wantsPlan() {
    if (!ask || !ask.ready || state.line !== "open" || state.drill) return false;
    const out = ask.answer();
    return !out.none && !!out.raises;
  }
  const settled = () => !!ask && ask.ready && (!wantsPlan() || (!!plan && plan.done())) && (!plain || plain.ready);
  function think() {
    const key = JSON.stringify([state.game, state.stacks, state.prof, state.seat, state.line, state.who, state.size]);
    if (key !== askKey) {
      askKey = key; ask = tableOf(state).ask(queryOf(state)); plan = null;
      plain = kinds(state) ? tableOf(Object.assign({}, state, {prof: state.prof.map(() => "std")})).ask(queryOf(state)) : null;
    }
    if (!timer && (!settled() || (owed.length && mine))) timer = setTimeout(work, 0);
  }
  function work() {
    timer = null;
    if (pressed) { timer = setTimeout(work, 30); return; }       // a press is not drawn over (see hold)
    if (!ask) return;
    if (!ask.ready) {
      if (ask.step(SLICE)) drawAnswer();
      else { const bar = $("progress"); if (bar) bar.style.width = Math.round(100 * ask.progress()) + "%"; timer = setTimeout(work, 0); }
      return;
    }
    if (wantsPlan() && !(plan && plan.done())) {
      const t = tableOf(state);
      if (!plan) plan = t.plan(state.seat, ask.answer().size);
      if (t.advance(plan.run, SLICE)) drawAnswer(); else timer = setTimeout(work, 0);
      return;
    }
    if (plain && !plain.ready) { if (plain.step(SLICE)) drawAnswer(); else timer = setTimeout(work, 0); return; }
    if (owed.length && mine) { pay(); if (!timer && owed.length) timer = setTimeout(work, 0); }
  }
  /* Answers the record is owed: a hand that was put away before its answer was worked out.  They are worked
     out once the table on the page has its own answer, one at a time, and written into the record then.  What
     is owed is kept as the question (st: the table in a few words); only the one that is worked on holds a
     table that is being solved.  A window that is not the one being used works none out: the other does. */
  let owed = [], mine = true;
  function pay() {
    const o = owed[0];
    if (!o.ask) {
      try {
        o.ask = tableOf(o.st).ask(queryOf(o.st));
        o.plain = !o.callsOnly && kinds(o.st) ? tableOf(Object.assign({}, o.st, {prof: o.st.prof.map(() => "std")})).ask(queryOf(o.st)) : null;
      } catch (e) { owed.shift(); return; }       // not a table the coach can be asked about: the hand stays as it is
    }
    if (!o.ask.ready) { o.ask.step(SLICE); return; }
    if (o.plain && !o.plain.ready) { o.plain.step(SLICE); return; }
    const out = o.ask.answer(), base = o.plain && !o.plain.answer().none ? o.plain.answer() : null;
    /* where the answer raises small first in, the game after the raise says whether the hand calls an all-in */
    if (o.calls == null && !o.planless && o.st.line === "open" && !out.none && out.raises && (out.code[o.h] === "RAISE" || out.code[o.h] === "RAISE_CALL")) {
      try {
        if (!o.plan) { o.table = tableOf(o.st); o.plan = o.table.plan(o.st.seat, out.size); }
        if (!o.plan.done()) { o.table.advance(o.plan.run, SLICE); return; }
        o.calls = o.plan.calls()[o.h];
      } catch (e) { o.planless = true; noPlan.add(planKey(o.game, o.hand)); }           // not a game the coach can solve: the answer goes without it
    }
    if (sync() && owed[0] !== o) return;          // another window wrote meanwhile, and this hand is no longer held
    owed.shift();
    if (o.callsOnly) {
      /* the hand had its answer and lacked only what follows the raise: nothing else of it is touched, and
         nothing at all where the page would not give that answer today */
      const was = o.hand.page;
      if (!was || o.calls == null || out.none || out.code[o.h] !== was.play || out.size !== was.size) { noPlan.add(planKey(o.game, o.hand)); return; }
      o.hand.page = Object.assign({}, was, {calls: o.calls});
    }
    else if (out.none) { if (o.hand.page) return; o.hand.none = true; }          // nothing to decide there: said, so that it is not asked again
    else o.hand.page = R.answer({play: out.code[o.h], delta: out.delta[o.h], close: out.close[o.h], near: out.near[o.h], size: out.size, calls: o.calls, solid: base ? base.code[o.h] : null, line: o.hand.line});
    if (rec.cur === o.game) keepNow();
    else if (rec.games.includes(o.game)) {
      /* a game that was over when the answer came has changed since it ended: a file taken before lacks it */
      o.game.edited = Math.max(Date.now(), o.game.ended || 0);
      if (clockBack()) rec.outAt = 0;
      keepGames(); keepNow();
    }
    redraw($("games"), gamesHtml());
  }
  /* the table of the page's choices in a few words: what a question is asked of */
  const tableState = (st) => ({game: st.game, n: st.n, seat: st.seat, stacks: st.stacks.slice(), prof: st.prof.slice(), line: st.line, who: st.who.slice(), size: st.size});
  /* the answer at a table of solid players, once it is there (null: every player is solid, or not yet) */
  function standard() {
    if (!plain || !plain.ready || !ask || !ask.ready) return null;
    const base = plain.answer();
    return base.none || ask.answer().none ? null : base;
  }
  /* which hands call an all-in after the small raise, once that game is solved */
  const planCalls = () => (plan && state.line === "open" ? plan.calls() : null);
  /* a hand's play as the chart shows it: a raise that calls every all-in is its own colour */
  function shown(out, h, calls) {
    const code = out.code[h];
    if (calls && (code === "RAISE" || code === "RAISE_CALL")) return calls[h] === 2 ? "RAISE_CALL" : "RAISE";
    return code;
  }

  /* ---------- words ---------- */

  function spotTitle(st) {
    const nm = names(st), me = nm[st.seat], list = (a) => a.map((k) => nm[k]).join(" and ");
    switch (st.line) {
      case "open": return `${me}, first in`;
      case "allin": return st.who.length > 1 ? `${me} against all-ins from ${list(st.who)}` : `${me} against a ${list(st.who)} all-in`;
      case "raise": return `${me} against a ${nm[st.who[0]]} raise to ${st.size}bb` + (st.who.length > 1 ? `, ${list(st.who.slice(1))} called` : "");
      case "limp": return `${me} behind ${list(st.who)}, who only called`;
      case "re_allin": return `${me} raised to ${st.size}bb, ${list(st.who)} all-in`;
    }
    return me;
  }
  /* the players the answer was made against, where something is known of them: "SB calls wide, BB is solid",
     or "every other player plays for chips" */
  function known(st) {
    const nm = names(st), list = [], others = [];
    for (let k = 0; k < st.n; k++) if (k !== st.seat) { others.push(st.prof[k]); if (st.prof[k] !== NOBODY) list.push(`${nm[k]} ${PROFILES[st.prof[k]].does}`); }
    if (!list.length) return "";
    return others.length > 1 && others.every((p) => p === others[0]) ? `every other player ${PROFILES[others[0]].does}` : list.join(", ");
  }
  function against(st) { const text = known(st); return text ? ` Counted: ${text}.` : ""; }
  /* what the kinds of player changed for a hand: the play against solid players, where it is another */
  function versus(out, h) {
    const base = standard();
    if (!base || VERB[base.code[h]] === VERB[out.code[h]]) return "";
    return ` Against solid players: ${VERB[base.code[h]].toLowerCase()}.`;
  }
  const playShares = (out) => {
    const sh = {};
    for (let x = 0; x < 169; x++) sh[VERB[out.code[x]]] = (sh[VERB[out.code[x]]] || 0) + weight(x) / 1326;
    return ["Raise", "All-in", "Call", "Check"].filter((k) => sh[k]).map((k) => `${k.toLowerCase()} ${pct(sh[k])}`);
  };
  function reason(st, out, h, f) {
    const hand = handName(h), code = out.code[h], d = out.delta ? out.delta[h] : 0, eff = bbText(out.eff), nm = names(st);
    const closeTail = out.close[h] ? " Close: the other play is nearly as good." : "";
    const through = f.through != null ? ` It gets through ${pct(f.through)} of the time` + (f.called != null ? ` and has about ${pct(f.called)} when called.` : ".") : "";
    const amount = fig(d) + "bb";
    if (st.line === "open") {
      const row = `${hand} is in the ${nm[st.seat]} opening range (${pct(out.rowWidth)} of hands)`;
      /* the blinds to come, where the coach counted them: what was added, and what the play would be without it */
      const lee = out.lee ? out.lee.bb : 0, alone = d - lee;
      const ahead = !lee ? "" : ` Your big blind is ${out.lee.hands === 1 ? "next hand" : "two hands away"}, and a fold leaves this stack to pay it: ${fig(lee)}bb is counted for that` +
        (d > 0 && alone <= 0 ? `; by this hand alone it would be a fold (${signed(alone)}).` : d <= 0 ? ", and it is not enough." : ".");
      if (code === "ALLIN") return `All-in: with ${eff} in play ${hand} gains ${amount} of prize money by moving in.${through}${ahead}${closeTail}`;
      if (code === "RAISE_CALL") return `Raise to ${out.size}bb: a premium hand, and the small raise invites an all-in from worse. Moving in at once would earn ${amount}.`;
      if (code === "RAISE") {
        return d > 0.05 ? `Raise to ${out.size}bb: ${row}. An all-in would earn ${amount}; with ${eff} in play the small raise risks less for the same pot.`
                        : `Raise to ${out.size}bb: ${row}, and as an all-in it does not earn here (${signed(d)}).${closeTail}`;
      }
      if (out.eff >= 13) return `Fold: ${hand} is outside the ${nm[st.seat]} opening range (${pct(out.rowWidth)} of hands), and an all-in does not earn (${signed(d)}).`;
      return `Fold: with ${eff} in play, moving in with ${hand} loses ${amount} of prize money.${through}${ahead}${closeTail}`;
    }
    if (st.line === "allin" || st.line === "re_allin") {
      const eq = f.equity != null ? ` You have about ${pct(f.equity)} against the hands they move in with` : "";
      const need = f.need != null ? `, and a call needs ${pct(f.need)}` + (f.chips != null && f.need - f.chips > 0.015 ? `: ${pct(f.chips)} by the chips, the rest because going out costs more than doubling up wins` : "") + "." : eq ? "." : "";
      const verb = code === "ALLIN" ? "All-in (a call that shuts out the players behind)" : code === "CALL" ? "Call" : "Fold";
      return `${verb}: ${code === "FOLD" ? "calling loses" : "calling gains"} ${amount} of prize money.${eq}${need}${closeTail}`;
    }
    if (st.line === "raise") {
      const price = `the price of a call is ${pct(out.price)}`, big = st.seat === st.n - 1;
      if (code === "ALLIN") return `All-in over the raise: worth ${amount} more than folding.${through}${closeTail}`;
      if (code === "CALL") return `Call: ${price}, and ${hand} keeps enough of its equity after the flop against the hands a ${nm[out.raiser]} raises (${pct(out.raiseWidth)} of hands).${d > 0 ? " The all-in earns too, but less." : ""}${closeTail}`;
      return `Fold: an all-in over the raise loses ${amount}` + (big ? `, and ${hand} is too weak for the call (${price}).` : ". Here it is all-in or fold: a call is for the big blind.") + closeTail;
    }
    if (code === "ALLIN") return `All-in over the call${st.who.length > 1 ? "s" : ""}: worth ${amount} more than ${st.seat === st.n - 1 ? "the free flop" : "folding"}.${through}${closeTail}`;
    if (code === "CHECK") return `Check: the flop is free, and moving in would give up ${amount}.${closeTail}`;
    if (code === "LIMP") return `Call the half blind: the price is good enough for ${hand}, and an all-in does not earn. Fold to a raise.`;
    return `Fold: moving in loses ${amount}.${closeTail}`;
  }

  /* ---------- drawing ---------- */

  function mapHtml(st, readOnly) {
    const n = st.n, h = st.seat, nm = names(st), ok = readOnly ? [] : seatsFor(st.line, st), who = whoOf(st), asking = !readOnly && asks(st);
    const dealer = n === 2 ? 0 : n - 3;
    const at = (k, reach) => {
      const a = (90 + 360 * k / n) * Math.PI / 180;
      return `left:${(50 + 40 * reach * Math.cos(a)).toFixed(1)}%;top:${(50 + 36 * reach * Math.sin(a)).toFixed(1)}%`;
    };
    const role = (k) => {
      if (k === h) return st.line === "re_allin" ? "raised" : "you";
      if (st.line === "allin" && who.includes(k)) return "allin";
      if (st.line === "re_allin") return who.includes(k) ? "allin" : k < h ? "fold" : "wait";
      if (st.line === "raise" && who.includes(k)) return k === who[0] ? "raise" : "call";
      if (st.line === "limp" && who.includes(k)) return "limp";
      return k < h ? "fold" : "wait";
    };
    const TAG = {you: "You", raised: "You raised", allin: "All-in", raise: "Raise", call: "Call", limp: "Call"};
    let pods = "", chip = "";
    for (let j = 0; j < n; j++) {
      const k = (h + j) % n, r = role(k), tag = TAG[r] || (st.prof[k] !== NOBODY && k !== h ? PROFILES[st.prof[k]].label : "");
      const inner = `<b>${nm[k]}</b><u>${bbText(st.stacks[k])}</u>${tag ? `<i>${tag}</i>` : ""}`;
      if (ok.includes(k)) pods += `<button class="pod ${r} can${asking ? " ask" : ""}" data-who="${k}" style="${at(j, 1)}" aria-label="${nm[k]}: ${tag || "tap to choose"}">${inner}</button>`;
      else pods += `<span class="pod ${r}" style="${at(j, 1)}">${inner}</span>`;
      if (k === dealer) chip = `<span class="dealer" style="${at(j, 0.52)}" title="Dealer button">D</span>`;
    }
    const askFor = {raise: "Tap the seat that raised.", allin: "Tap the seats that moved all-in.", limp: "Tap the seats that only called.", re_allin: "Tap the seats that moved all-in."}[st.line];
    return `<div class="map tall" role="group" aria-label="The table: ${n} players, you are ${nm[h]}"><span class="felt">${MARK.replace('role="img" aria-label="Menlo Bet"', 'aria-hidden="true"')}</span>${pods}${chip}</div>
      <p class="hint maphint">Play goes clockwise. D is the dealer button.${!readOnly && ok.length > 1 && askFor ? " " + askFor : ""}</p>`;
  }

  function inputsHtml(st) {
    const n = st.n, nm = names(st), ok = seatsFor(st.line, st), who = whoOf(st);
    let sub = "";
    if (st.line === "raise") {
      sub = `<div class="sub"><span class="eyebrow">Raise from</span><div class="chips">${ok.map((k) => `<button class="chip small${who[0] === k ? " on" : ""}" aria-pressed="${who[0] === k}" data-who="${k}">${nm[k]}</button>`).join("")}</div></div>`;
      const between = ok.filter((k) => k > who[0]);
      if (between.length) sub += `<div class="sub"><span class="eyebrow">Callers</span><div class="chips">${between.map((k) => `<button class="chip small${who.includes(k) ? " on" : ""}" aria-pressed="${who.includes(k)}" data-caller="${k}">${nm[k]}</button>`).join("")}</div></div>`;
      sub += `<div class="sub"><span class="eyebrow">Raised to</span><div class="chips">${chipRow(SIZES.map((z) => [z, z + "bb"]), st.size, "size", true)}</div></div>`;
    } else if (st.line !== "open" && ok.length > 1) {
      const label = st.line === "limp" ? "Who called" : "All-in from";
      sub = `<div class="sub"><span class="eyebrow">${label}</span><div class="chips">${ok.map((k) => `<button class="chip small${who.includes(k) ? " on" : ""}" aria-pressed="${who.includes(k)}" data-who="${k}">${nm[k]}</button>`).join("")}</div></div>`;
    }
    if (st.line === "re_allin") sub += `<div class="sub"><span class="eyebrow">You raised to</span><div class="chips">${chipRow(SIZES.map((z) => [z, z + "bb"]), st.size, "size", true)}</div></div>`;
    const mine = LINES.find((l) => l.id === st.line).group;
    const groups = GROUPS.map((title, g) => {
      const chips = LINES.filter((l) => l.group === g && can(l.id, st));
      if (!chips.length) return "";
      return `<div class="group"><span class="eyebrow">${title}</span><div class="chips">${chipRow(chips.map((l) => [l.id, l.label]), st.line, "line")}</div>${g === mine ? sub : ""}</div>`;
    }).join("");
    const pair = st.r1 != null && st.r1 === st.r2;
    const slot = (r, next) => `<span class="slot${r != null ? " full" : ""}${next ? " next" : ""}">${r != null ? RANKS[r] : ""}</span>`;
    const first = st.r1 == null || st.r2 != null;
    const keys = RANKS.split("").map((ch, i) => `<button class="key" data-rank="${i}" aria-label="${ch}">${ch}</button>`).join("") +
                 '<button class="key back" data-act="clear" aria-label="Clear the cards">Clear</button>';
    const edit = st.edit != null ? st.edit : st.seat;
    const rows = nm.map((name, k) => `<div class="srow${k === edit ? " on" : ""}">
        <button class="sname"${set({edit: k})} aria-label="Set ${name}'s stack with the buttons below">${name}${k === st.seat ? "<i>you</i>" : ""}</button>
        ${k === st.seat ? "" : `<button class="prof p-${st.prof[k]}" data-prof="${k}" aria-label="${name}: ${PROFILES[st.prof[k]].label}. Tap for the next kind of player">${PROFILES[st.prof[k]].label}</button>`}
        <span class="stepper"><button data-less="${k}" aria-label="${name}: one big blind less">&minus;</button>
        <input id="stack-${k}" data-stack="${k}" type="number" inputmode="decimal" min="0.5" max="300" step="0.5" value="${st.stacks[k]}" aria-label="${name}'s stack in big blinds">
        <button data-more="${k}" aria-label="${name}: one big blind more">+</button></span>
        ${k === st.seat || n <= 2 ? '<span class="out none"></span>' : `<button class="out" data-out="${k}" aria-label="${name} is out of the game" title="Out of the game">&times;</button>`}</div>`).join("");
    const other = st.seat === 0 ? 1 : 0;
    const all = st.prof.every((p, k) => k === st.seat || p === st.prof[other]) ? st.prof[other] : null;
    const g = GAMES[st.game];
    return `<div class="card">
      <div class="field game">
        <div class="head"><span class="eyebrow">The wheel</span><span class="hint">what the game pays</span></div>
        <div class="chips">${chipRow(Object.keys(GAMES).map((k) => [k, GAMES[k].label]), st.game, "game")}</div>
        <p class="hint subhint">${g.label} pays ${prizeWords(g.prizes)} buy-ins &middot; ${g.chips} chips to start (${startStack(st.game)}bb) &middot; blinds up every ${g.level}</p>
        ${blindsHtml(st)}
        ${rec.cur ? "" : '<button class="recstart" data-rec="start"><i class="dot"></i><b>Record a game</b><span>keeps every hand you enter, and how the game ended</span></button>'}
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Your cards</span><span class="hint">tap two ranks, or a hand in the chart</span></div>
        <div class="cardsrow">${slot(st.r1, first)}${slot(st.r2, !first)}
          <span class="suit" role="group" aria-label="Suited or offsuit"><button class="${st.suited && !pair ? "on" : ""}"${pair ? " disabled" : ""}${set({suited: true})}>Suited</button><button class="${!st.suited && !pair ? "on" : ""}"${pair ? " disabled" : ""}${set({suited: false})}>Offsuit</button></span>
          <button class="clear" data-act="clear">Clear</button></div>
        <div class="keys">${keys}</div>
      </div>
      <div class="field">${groups}</div>
      <div class="field">
        <div class="head"><span class="eyebrow">Your seat</span>
          <span class="stepper small" role="group" aria-label="Players at the table"><button data-act="fewer" aria-label="One player fewer"${n <= 2 ? " disabled" : ""}>&minus;</button><span class="val">${n}</span><button data-act="more" aria-label="One player more"${n >= 6 ? " disabled" : ""}>+</button><span class="hint">players</span></span></div>
        <div class="seats" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${chipRow(nm.map((name, k) => [k, name]), st.seat, "seat")}</div>
        ${mapHtml(st)}
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Stacks and players</span><span class="hint">in big blinds</span></div>
        <div class="sstacks six">${rows}</div>
        <div class="presets">${PRESETS.map((p) => `<button class="chip small${st.stacks[edit] === p ? " on" : ""}" data-preset="${p}">${p}</button>`).join("")}</div>
        <p class="hint subhint">The number buttons set ${edit === st.seat ? "your stack" : nm[edit] + "'s stack"}: tap a seat's name to choose another. The word beside a player is the kind of player he is: tap it to change it. &times; takes a player who is out off the table.</p>
      </div>
      <div class="field">
        <div class="sub" style="margin-top:0"><span class="eyebrow">Everybody</span><div class="chips">${PROFILE_ORDER.map((p) => `<button class="chip small${all === p ? " on" : ""}" aria-pressed="${all === p}" data-all="${p}">${PROFILES[p].label}</button>`).join("")}</div></div>
        <button class="resetall${undo ? " undo" : ""}" data-act="${undo ? "undo" : "reset"}">${undo ? "Undo the reset" : "Reset everything"}</button>
      </div>
    </div>`;
  }

  /* The blinds, and the button that puts them up.  The page keeps no level: it reads the blinds off the stacks
     (G.blindsOf), so what it says is right for the table as it stands, whoever typed it.  Blinds up counts
     every stack in the big blinds of the next level. */
  const thousands = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ",");
  const blindsName = (level) => `${G.BLINDS[level] / 2}/${G.BLINDS[level]}`;
  function levelLasts(st) {
    const g = GAMES[st.game], per = G.handsALevel(st.game, st.n);
    if (g.hands) return `${g.hands} hands`;
    const lo = Math.floor(per + 0.2), about = Math.abs(per - Math.round(per)) <= 0.25 ? `about ${Math.round(per)} hand${Math.round(per) === 1 ? "" : "s"}` : `${lo} or ${lo + 1} hands`;
    return `${g.level}: ${about} with ${st.n === 2 ? "two" : st.n} players`;
  }
  /* the blinds in words: a level of the list, or where between two the stacks put them */
  function blindsWords(st, lv) {
    const top = G.BLINDS.length - 1, lo = Math.min(top - 1, Math.floor(lv.at));
    if (lv.exact) return [blindsName(lv.level), `level ${lv.level + 1}`];
    if (lv.under) return ["under 10/20", `deeper than a ${GAMES[st.game].label} game starts`];
    if (lv.over) return [`over ${blindsName(top)}`, ""];
    return [`${blindsName(lo)} to ${blindsName(lo + 1)}`, `between levels ${lo + 1} and ${lo + 2}`];
  }
  function blindsHtml(st) {
    const lv = G.blindsOf(st.game, st.stacks), mine = st.stacks[st.seat] * lv.bb, words = blindsWords(st, lv);
    const own = mine >= 100 ? Math.round(mine / 10) * 10 : Math.round(mine);
    const next = lv.up ? ` Blinds up counts every stack ${G.BLINDS.includes(lv.up) ? `at ${lv.up / 2}/${lv.up} ` : ""}(&times;${(lv.bb / lv.up).toFixed(2)}).` : "";
    return `<div class="blinds"><span class="eyebrow">Blinds</span>
        <span class="lvl"><b>${words[0]}</b><i>${words[1]}</i></span>
        <span class="stepper small" role="group" aria-label="The blinds"><button data-act="blinds-down" aria-label="Blinds down one level: every stack is counted in the smaller blinds"${lv.down ? "" : " disabled"}>&minus;</button><button class="up" data-act="blinds-up" aria-label="Blinds up one level: every stack is counted in the bigger blinds"${lv.up ? "" : " disabled"}>Blinds up</button></span></div>
      <p class="hint subhint">Read off the stacks: ${thousands(lv.chips)} chips in play, yours about ${thousands(own)}.${next} A level lasts ${levelLasts(st)}.</p>`;
  }
  /* One level up or down: every stack times the big blind it is counted in, over the big blind of the level it
     goes to (G.blindsOf says which).  A step back over a step just made puts the stacks back as they were, to
     the tenth (3.8bb that came from 5bb go back to 5bb, not to 5.1bb). */
  let trail = [];
  function blindsStep(dir) {
    const lv = G.blindsOf(state.game, state.stacks), to = dir > 0 ? lv.up : lv.down;
    if (!to) return;
    const was = state.stacks.slice(), last = trail[trail.length - 1];
    if (last && last.dir === -dir && last.game === state.game && last.now.length === was.length && last.now.every((v, k) => v === was[k])) {
      trail.pop(); state.stacks = last.was.slice();
      return;
    }
    const f = lv.bb / to;
    state.stacks = was.map((v) => Math.min(300, Math.max(0.5, Math.round(v * f * 10) / 10)));
    trail.push({dir, game: state.game, was, now: state.stacks.slice()});
    if (trail.length > 40) trail.shift();
  }

  function factsHtml(st, out, h, f) {
    const list = [];
    if (f.delta != null && (st.line === "open" || st.line === "limp" || st.line === "raise")) list.push(`<span class="fact">An all-in is worth<b>${signed(f.delta)}</b></span>`);
    if (st.line === "open" && out.lee) list.push(`<span class="fact">Of that, the blinds to come<b>${signed(out.lee.bb)}</b></span>`);
    if (f.through != null) list.push(`<span class="fact">It gets through<b>${pct(f.through)}</b></span>`);
    if (f.called != null) list.push(`<span class="fact">Called, you have<b>${pct(f.called)}</b></span>`);
    if (f.width != null) list.push(`<span class="fact">They move in with<b>${pct(f.width)}</b></span>`);
    if (f.equity != null) list.push(`<span class="fact">You have about<b>${pct(f.equity)}</b></span>`);
    if (f.need != null) list.push(`<span class="fact">A call needs<b>${pct(f.need)}</b></span>`);
    if (f.chips != null && f.need != null) list.push(`<span class="fact">By chips alone<b>${pct(f.chips)}</b></span>`);
    if (st.line === "raise" && out.price != null) list.push(`<span class="fact">The call's price<b>${pct(out.price)}</b></span>`);
    return list.length ? `<div class="facts">${list.join("")}</div>` : "";
  }

  const whereOf = (st) => `${names(st)[st.seat]} &middot; ${st.stacks.map((v) => Math.round(v * 10) / 10).join("/")}bb &middot; ${GAMES[st.game].label}`;
  /* the question in place of the answer: who it was, a button a seat */
  const ASKS = {
    allin: ["Who moved all-in?", "Tap the seat: the earlier it is, the stronger the hands that move in."],
    re_allin: ["Who moved all-in?", "Tap the seat that moved in over your raise."],
    raise: ["Who raised?", "Tap the seat: the earlier it is, the stronger the hands that raise."],
    limp: ["Who called?", "Tap the seat that only called; where there are more, the others after it."],
  };
  function askHtml(st) {
    const h = handIndex(st), nm = names(st), [verb, why] = ASKS[st.line];
    const blind = st.line === "allin" && st.seat === st.n - 1 ? " A raise or callers: choose that under Before you. Everybody folded: there is nothing to decide." : "";
    const more = st.line === "allin" || st.line === "re_allin" ? " For two all-ins, tap the second one after it." : "";
    return `<div class="slab idle asking"><div class="spot"><span>${h != null ? `<b>${esc(handName(h))}</b>` : ""}</span><span>${whereOf(st)}</span></div>
      <div class="row"><span class="verb">${verb}</span></div>
      <div class="chips whom" role="group" aria-label="${verb}">${seatsFor(st.line, st).map((k) => `<button class="chip" data-who="${k}">${nm[k]}</button>`).join("")}</div>
      <div class="why">${why}${more}${blind}</div></div>`;
  }
  function answerHtml(st) {
    if (asks(st)) return askHtml(st);
    const h = handIndex(st), where = whereOf(st);
    if (!ask || !ask.ready) {
      return `<div class="slab idle"><div class="spot"><span>${h != null ? `<b>${esc(handName(h))}</b> &middot; ` : ""}${esc(spotTitle(st))}</span><span>${where}</span></div>
        <div class="row"><span class="verb">Working it out&hellip;</span></div>
        <div class="why">Solving this table: these stacks, these prizes.</div><div class="bar"><span id="progress" style="width:${Math.round(100 * (ask ? ask.progress() : 0))}%"></span></div></div>`;
    }
    const out = ask.answer();
    if (out.none) return `<div class="slab idle"><div class="spot"><span>${esc(spotTitle(st))}</span><span>${where}</span></div><div class="row"><span class="verb">Nothing to decide</span></div><div class="why">${esc(out.none)}</div></div>`;
    if (h == null) {
      const parts = playShares(out), base = standard(), was = base ? playShares(base) : null;
      const changed = was && was.join() !== parts.join() ? ` Against solid players: ${was.length ? esc(was.join(", ")) : "every hand folds"}.` : "";
      return `<div class="slab idle"><div class="spot"><span>${esc(spotTitle(st))}</span><span>${where}</span></div>
        <div class="row"><span class="verb">${st.r1 != null ? RANKS[st.r1] + " and&hellip;" : "Your cards?"}</span></div>
        <div class="why">${parts.length ? "Here: " + esc(parts.join(", ")) + "." : "Every hand folds here."} Tap two ranks.${against(st)}${changed}</div></div>`;
    }
    const code = out.code[h], f = ask.facts(h), calls = planCalls();
    const cls = ATTACK.includes(code) ? "attack" : code === "FOLD" ? "fold" : "passive";
    const size = (code === "RAISE" || code === "RAISE_CALL") && out.size ? `to ${out.size}bb` : "";
    const tags = [];
    if (size && calls) tags.push(calls[h] === 2 ? "call any all-in" : calls[h] === 1 ? "call some all-ins" : "fold to an all-in");
    if (out.close[h]) tags.push("close");
    return `<div class="slab ${cls}"><div class="spot"><span><b>${esc(handName(h))}</b> &middot; ${esc(spotTitle(st))}</span><span>${where}</span></div>
      <div class="row"><span class="verb">${VERB[code]}</span>${size ? `<span class="size">${size}</span>` : ""}${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
      <div class="why">${reason(st, out, h, f)}${against(st)}${versus(out, h)}</div>${factsHtml(st, out, h, f)}</div>`;
  }
  /* The answer in one line, for the bar at the top while the answer itself is out of sight. */
  function miniHtml(st) {
    const h = handIndex(st);
    if (asks(st)) {
      const what = {allin: "All-in: who?", re_allin: "All-in: who?", raise: "Raise: who?", limp: "Call: who?"}[st.line];
      return `<button class="minibar asking" data-act="top" tabindex="-1">${h != null ? `<b>${esc(handName(h))}</b>` : ""}<span class="verb">${what}</span>` +
             `<span class="where">${names(st)[st.seat]} &middot; ${bbText(st.stacks[st.seat])}</span></button>`;
    }
    if (!ask || !ask.ready || h == null || st.drill) return "";            // the drill's own card says how it went
    const out = ask.answer();
    if (out.none) return "";
    const code = out.code[h], cls = ATTACK.includes(code) ? "attack" : code === "FOLD" ? "fold" : "passive";
    const size = (code === "RAISE" || code === "RAISE_CALL") && out.size ? out.size + "bb" : "";
    return `<button class="minibar ${cls}" data-act="top" tabindex="-1"><b>${esc(handName(h))}</b><span class="verb">${VERB[code]}</span>` +
           `${size ? `<span class="size">${size}</span>` : ""}<span class="where">${names(st)[st.seat]} &middot; ${bbText(st.stacks[st.seat])}</span></button>`;
  }
  function shares(out, calls) {
    const sh = {};
    for (let h = 0; h < 169; h++) { const k = LEGEND[shown(out, h, calls)]; sh[k] = (sh[k] || 0) + weight(h) / 1326; }
    return sh;
  }

  function chartHtml(st) {
    if (asks(st) || !ask || !ask.ready || ask.answer().none) return "";
    const out = ask.answer(), me = handIndex(st), calls = planCalls(), sh = shares(out, calls), base = standard();
    let cells = "", moved = 0;
    for (let h = 0; h < 169; h++) {
      const code = shown(out, h, calls), other = base && VERB[base.code[h]] !== VERB[out.code[h]] ? VERB[base.code[h]].toLowerCase() : "";
      const band = me == null && st.r1 != null && (Math.floor(h / 13) === st.r1 || h % 13 === st.r1);
      if (other) moved += weight(h);
      cells += `<button class="cell ${KIND[code]}${out.close[h] ? " close" : ""}${other ? " moved" : ""}${h === me ? " me" : ""}${band ? " band" : ""}" data-hand="${h}" aria-label="${handName(h)}: ${LEGEND[code]}${out.close[h] ? ", close" : ""}${other ? ", against solid players " + other : ""}">${handName(h).slice(0, 2)}</button>`;
    }
    const dots = moved ? ` A dot marks a hand that is played another way against solid players (${pct(moved / 1326)} of hands).` : "";
    const order = ["Raise", "Raise, call an all-in", "All-in", "Call", "Check", "Fold"], kinds = {"Raise": "r", "Raise, call an all-in": "rc", "All-in": "j", "Call": "c", "Check": "k", "Fold": "f"};
    const legend = order.filter((k) => sh[k]).map((k) => `<span><i class="${kinds[k]}"></i>${k}${k === "Raise" && out.size ? " to " + out.size + "bb" : ""} ${pct(sh[k])}</span>`).join("");
    return `<div class="card chart">
      <div class="head"><span class="title">${esc(spotTitle(st))} &middot; ${bbText(out.eff)} in play</span></div>
      <div class="legend">${legend}</div>
      <div class="grid" role="group" aria-label="All 169 hands">${cells}</div>
      <div class="foot"><p class="hint">Suited hands above the diagonal, offsuit below. A cut corner marks a close one.${dots} Worked out for this table: these stacks, these prizes, these players.</p></div>
    </div>`;
  }

  function planHtml(st) {
    if (!wantsPlan()) return "";
    const out = ask.answer(), h = handIndex(st);
    if (h == null || !(out.code[h] === "RAISE" || out.code[h] === "RAISE_CALL")) return "";
    const list = plan ? plan.read(h) : null;
    if (!list) return `<div class="card plan"><span class="eyebrow">If the hand goes on</span><p class="rule">Working out what to do against an all-in&hellip;</p></div>`;
    const rows = list.map((r) => `<button class="planrow"${set({line: "re_allin", who: [r.player], size: out.size})}><span class="if">${esc(r.name)} moves all-in</span><span class="then ${r.code === "FOLD" ? "fold" : "attack"}">${r.code === "FOLD" ? "Fold" : "Call"}<span class="go"></span></span></button>`).join("");
    return `<div class="card plan"><span class="eyebrow">If the hand goes on</span><div class="rows">${rows}</div>
      <p class="rule">If a player only calls: after the flop bet top pair or better and strong draws; give up the rest to a bet.</p></div>`;
  }

  function clockHtml(st) {
    const n = st.n, mine = st.stacks[st.seat], lv = G.blindsOf(st.game, st.stacks), c = G.clock(mine, n, st.seat, st.game, lv.at), g = GAMES[st.game];
    const one = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + "bb";
    const steps = [`<span class="step"><b>${one(mine)}</b><i>now</i></span>`];
    if (c.hands > 0) steps.push(`<span class="step${c.atBlind < 6 ? " low" : ""}"><b>${one(c.atBlind)}</b><i>at your big blind, ${c.hands === 1 ? "next hand" : "in " + c.hands + " hands"}</i></span>`);
    steps.push(`<span class="step${c.round < 6 ? " low" : ""}"><b>${c.gone ? "0" : one(c.round)}</b><i>after a round of folding</i></span>`);
    const say = c.gone || c.round < 1.5 ? "The blinds take this stack within a round: whatever the chart plays before the big blind reaches you, play it."
      : c.round < 6 ? `A round of folding leaves ${one(c.round)}: a stack that nearly any hand calls. Do not pass a play the chart gives you.`
      : `A round of folding costs ${one(mine - c.round)} of what you count your stack in.`;
    return `<div class="card clock"><span class="eyebrow">Blinds clock &middot; ${g.label} &middot; ${lv.exact ? "" : "about "}${blindsName(lv.level)} now &middot; a level every ${g.level}</span>
      <div class="steps">${steps.join('<span class="to" aria-hidden="true"></span>')}</div><p class="rule">${say}</p></div>`;
  }

  function notesHtml() {
    return `<details class="card notes" id="notes-box"${notesOpen ? " open" : ""}><summary><span class="title">How to read it</span><span class="hint">and what it is made of</span></summary>
      <div class="body">
        <p><b>The game</b> is GGPoker's Spin &amp; Gold with six players. Unlike the three-player game, it pays second place in almost every game: x4 pays 2.5 and 1.5 buy-ins, x6 pays 4 and 2, x8 pays 5 and 3; x10 and x20 pay three places. So chips are not money: going out costs more than doubling up wins, and every answer here counts the prizes (the ICM model, with GGPoker's rule that of two players out in the same hand the one who had more chips finishes higher).</p>
        <p><b>What that does to the play</b>: among players who all count the prizes, calls of an all-in get much tighter as the money gets near, most of all with three players left, and the player who moves in first gets through: the small blind against one big blind then moves in with most hands. Many players do not fold that way: they call as they would for chips. Against them those all-ins lose, and what is left is tighter than a chart for chips, not wider. With six players and 15 big blinds it is close to ordinary short-stack play.</p>
        <p><b>Stacks</b>: every player's, in big blinds, as the table shows them. A game starts with the wheel's chips: 15 big blinds in x4 and x6, 25 in x8, x10 and x20, 40 from x100. So choosing a wheel sets every stack to that start, as long as all six players are in and their stacks are still those of a start; stacks you have set stay as they are, and so does a table with fewer players. Tap a seat's name and the number buttons set that seat. Next hand moves the button on, and every stack and kind of player with its player. When a player is out: Next hand, then the &times; on his row. The button then sits where GGPoker puts it: with the next player still in, whoever went out.</p>
        <p><b>Who it was</b>: an all-in, a raise or a call is answered once you have tapped the seat it came from. The page does not guess it: an all-in from the first seat is a far stronger hand than one from the small blind, and the answer goes by that. In the big blind the page asks at once who moved all-in; if everybody folded there is nothing to decide.</p>
        <p><b>The blinds</b> (the line under the wheel): the page reads them off the stacks, because the chips in play never change, and <b>Blinds up</b> counts every stack in the big blinds of the next level, as the game does when a level ends. The levels are GGPoker's: ${G.BLINDS.slice(0, 12).map((x) => `${x / 2}/${x}`).join(", ")} and on to ${blindsName(G.BLINDS.length - 1)}, one list for every wheel, and no ante. The wheel sets the chips a player starts with and how long a level lasts: ${Object.keys(GAMES).map((k) => `${GAMES[k].label} ${GAMES[k].chips} chips and ${GAMES[k].level}`).join(", ")}. How many hands a level of a minute or two lasts is not published: the page takes what the hand histories of 27 games had, ${[6, 5, 4, 3].map((n) => `${G.handsAMinute(n)} hands a minute with ${["", "", "two", "three", "four", "five", "six"][n]} players`).join(", ").replace(/ hands a minute with (five|four|three) players/g, " with $1")} and ${G.handsAMinute(2)} heads-up. There are 12 seconds to act, and then a short time bank.</p>
        <p><b>The answer is worked out here</b>, for the table as it stands: a solver finds, for these stacks and prizes, ranges for every player that are best replies to one another (every player moving all-in or folding), and reads your hand off them. It takes a moment with six players. The numbers are in big blinds' worth of prize money: what the play adds to your share of the prizes, counted as chips. Heads-up they are small: most of the prize money is already won.</p>
        <p><b>The kind of player</b> (the word beside each stack: tap it to change it) says what that player's ranges are taken to be, and the answer is the best play against them. Unknown, the kind every player starts as: taken to play as the other players of your own games were counted. They move all-in first with the solved hands, seven times in ten; they call an all-in as the solved game does, but a player who is out if he loses never folds his best eighth. Solid: plays the solved ranges, and so folds for the prizes. Calls a lot: plays for chips three times in ten (what Unknown was until page 17). For chips: takes no account of the prizes; the ranges are those of this table solved for chips alone, which call an all-in with about one and a half times the solved hands at the start of a game and with up to five times as many when three players are left. Tight: moves in and calls with 0.7 times the solved hands. Calls wide: calls an all-in with 1.6 times. Wild: moves in with 1.6 times and calls with 1.5 times. Passive: moves in with 0.6 times, calls with 1.3 times. Where the kinds change a play, the answer says what it would be against solid players, and the chart marks those hands with a dot.</p>
        <p><b>Which kind a player is</b>, once you have seen it twice. For chips: near the money, called an all-in with a hand that is a call for the chips in the pot and not for the prizes (under a call the page gives both: what it needs, and what it would need by chips alone). Solid: near the money, folded hands like that, round after round. Tight: folds round after round from the first hand and shows only strong hands. Calls wide: showed a weak hand after calling an all-in early in the game too. Wild: raises or moves in with most hands. Passive: only calls before the flop and seldom raises. Until then, Unknown.</p>
        <p><b>The blinds to come</b>: the solved game knows this hand only, and in it a fold keeps your chips. At the table the seats before the blinds post them in the hands that follow, and for a short stack that is a good part of what it has. So first in, with a stack that is all-in or fold, the answer counts something for moving in now. From the first seat to act, whose big blind is next hand (with three players left that seat is the button): about a fifth of a big blind with three players and a quarter with more, for a stack of 5 big blinds or less; less with a deeper stack, nothing from 13. From the seat after it, with four players or more: about a seventh, up to 6 big blinds, nothing from 10. Nothing in the small blind, which has the button after a fold. Against players who do not fold for the prizes waiting costs less, because they knock each other out more often: against players who call a lot a fifth of it is counted, against players who play for chips nothing (in whole games, counting more than that lost at tables where half the players call for chips). Against unknown players all of it is counted, as against solid ones. It was measured two ways, by playing such spots out with real cards and the hands that follow, and by counting the next two hands exactly; what is counted is near the lower of the two. In whole games from four players left it won about 1% of a buy-in a game against solid players. The line under the answer says how much it is and what the play would be by this hand alone, and a hand that moves in only on the strength of it is marked close.</p>
        <p><b>With 13 big blinds or more</b>, first in, the hands of the seat's opening range that do not earn as an all-in raise small instead, and the page says what to do if a player then moves all-in. The opening ranges are written by hand for a game without an ante; they are not solved. A raise or a call in front of you is answered by what an all-in over it is worth; in the big blind also by the price of a call.</p>
        <p><b>The drill</b> (the button at the top) deals a spot at random and asks for your play before it shows its own, and keeps the score. Against: the players of its spots are unknown (as at a table you sit down at), solid, play for chips, or are each one of the two (the question says who). Spots: all of them, or one kind: an all-in in front of you (call or fold), a small raise in front of you (all-in, call or fold: outside the big blind the page never just calls), the last hands before the money (one more player out means a prize), or the small blind and heads-up. Each choice keeps its own score. Leaving the drill (the same button) leaves its last spot on the page, the kinds of its players with it, so that you can look at the whole chart; Reset puts every choice back.</p>
        <p><b>The quick tab</b> (Quick, at the top): the same answers with the fewest taps, as a chart to learn from. It asks for your cards, your seat, the stack in play, how many players are left and whether anybody came in before you, takes every player to have that stack, and reads the play off tables worked out beforehand: this page's own answer at such a table, for all 169 hands. Nothing is solved there, so it is there at once, and it shows the whole range in the chart and in words, and how wide every seat plays at every stack. The stack in play is yours, or the biggest stack that can still call you if that is smaller. It is furthest off where stacks are far apart: this view, with every stack typed, is the better answer then. On the decisions of 44 real games it has a table for, it gave this view's play 19 times in 20.</p>
        <p><b>The rules tab</b> (Rules, at the top): eight short rules with their hands, and under them the mistakes that the reviews of your own games found, the costliest first, each with what to do instead. Its hands are read off the same tables as the quick tab, for an x4 game with 10 big blinds in play at a table you know nothing about, so a line there and the quick tab's chart for the same spot say the same; a tap on a line opens that chart. It asks nothing and changes nothing of the table.</p>
        <p><b>Recording a game</b> (the button under the wheel): the table is set to the start of a game, six players with the wheel's starting stack, nothing known of anybody. From then on every Next hand puts the hand away as it stood on the page: the stacks, the kinds of player, your cards, what happened, the page's answer and, if you tapped it under the answer, what you played. Finish asks for your place and keeps the game. The list of kept games shows what they came to; tap a game for its hands, and a hand to see it on the page again. The games are kept in this browser and nowhere else: ${FILES ? "the file (Download, or Copy)" : "the text that Copy gives, kept somewhere,"} is the copy that lasts. A record says what the page was asked, so a hand you did not enter, or a raise in front of you that you did not tap, is not in it; the poker site's own hand history has those.</p>
        <p><b>Checked</b> against an exact solver that deals real cards: on tables of three to six players with these prizes the answers differ by less than a thousandth of a big blind a decision on average. What it does not know: play after the flop, and the hands to come beyond what it counts for the big blind next hand (the blinds clock shows what waiting costs).</p>
        <p>A study aid. GGPoker and most other sites do not allow charts or outside help while you play for real money.</p>
      </div></details>`;
  }

  function drawTop(st) {
    const nm = names(st), next = nm[(st.seat - 1 + st.n) % st.n], drill = $("btn-drill"), reset = $("btn-reset"), go = $("btn-next");
    if (rulesOn()) { $("guide").classList.remove("drilling"); return; }       // the rules tab has no hand: the bar's buttons are out of sight
    if (quickOn()) {                    // the bar's buttons are the quick tab's: its own reset, its own next hand
      const qn = G.seatNames(quick.n);
      reset.innerHTML = RESET_ICON + "<span>Reset</span>"; reset.classList.remove("undo");
      delete reset.dataset.act; reset.dataset.qact = "reset"; reset.setAttribute("aria-label", "Reset the quick tab");
      go.innerHTML = `<span class="long">Next hand</span><span class="short">Next</span> <b>&rarr; ${qn[(quick.seat - 1 + quick.n) % quick.n]}</b>`;
      delete go.dataset.act; go.dataset.qact = "next";
      $("guide").classList.remove("drilling");
      return;
    }
    delete reset.dataset.qact; delete go.dataset.qact; go.dataset.act = "next";
    /* while a game is being recorded its table stays on the page: the drill's button is the way to end it */
    const recording = !!rec.cur;
    drill.innerHTML = recording ? (recUi.form ? "Back" : '<i class="dot"></i>Finish') : st.drill ? "Leave" : "Drill";
    drill.classList.toggle("undo", !!st.drill && !recording);
    drill.classList.toggle("rec", recording);
    if (recording) { drill.dataset.rec = "form"; delete drill.dataset.act; } else { drill.dataset.act = "drill"; delete drill.dataset.rec; }
    drill.setAttribute("aria-label", recording ? (recUi.form ? "Back to the game" : "Finish the game that is being recorded") : st.drill ? "Leave the drill" : "Drill: random spots, your play first");
    reset.innerHTML = undo ? "Undo" : RESET_ICON + "<span>Reset</span>";
    reset.classList.toggle("undo", !!undo);
    reset.dataset.act = undo ? "undo" : "reset";
    reset.setAttribute("aria-label", undo ? "Undo the reset" : "Reset everything");
    go.innerHTML = st.drill ? "Next spot" : `<span class="long">Next hand</span><span class="short">Next</span> <b>&rarr; ${next}</b>`;
    $("guide").classList.toggle("drilling", !!st.drill);
  }

  /* ---------- the drill: a spot dealt at random, your answer, what it cost ---------- */

  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (weights) => { let t = 0; for (const w of weights) t += w[1]; let x = Math.random() * t; for (const w of weights) { x -= w[1]; if (x <= 0) return w[0]; } return weights[0][0]; };
  /* whom the drill's spots are dealt against: players of whom nothing is known (as at a table you sit down
     at), solid players, players who play for chips, or each of them one of the two */
  const DRILL_TABLES = [[NOBODY, "Unknown"], ["std", "Solid"], ["chips", "For chips"], ["mixed", "Mixed"]];
  /* which spots it deals: all of them, or one kind.  The kinds are the ones a review of real games found the
     money in: the call of an all-in, a raise in front, the last hands before the money, and the small blind
     and heads-up, where folding is the mistake. */
  const DRILL_SPOTS = [["all", "All"], ["calls", "An all-in"], ["raise", "A raise"], ["money", "Near the money"], ["blinds", "Small blind, heads-up"]];
  function dealSpot(table, what) {
    const game = pick([["x4", 5], ["x6", 4], ["x10", 1]]);
    const n = what === "money" ? GAMES[game].prizes.length + 1                       // one more player out means a prize
      : what === "blinds" ? pick([[2, 3], [3, 3], [4, 1], [5, 1], [6, 1]]) : pick([[6, 3], [5, 2], [4, 2], [3, 3], [2, 1]]);
    /* all the chips of the game among the players left, at a blind level that fits how many are left */
    const lo = {6: 0, 5: 1, 4: 2, 3: 3, 2: 4}[n], chips = 6 * GAMES[game].chips;
    const deal = () => {
      const bb = G.BLINDS[lo + rnd(4)], parts = []; let sum = 0;
      for (let k = 0; k < n; k++) { const x = -Math.log(1 - Math.random()) - Math.log(1 - Math.random()) + 0.25; parts.push(x); sum += x; }
      return parts.map((x) => Math.min(60, Math.max(1, Math.round(2 * chips * x / sum / bb) / 2)));
    };
    let stacks = deal(), seat = rnd(n), line;
    if (what === "calls") { seat = 1 + rnd(n - 1); line = "allin"; }
    else if (what === "raise") { seat = 1 + rnd(n - 1); line = "raise"; }
    else if (what === "blinds") { seat = n === 2 ? rnd(2) : n - 2; line = seat === n - 1 ? "allin" : "open"; }
    else line = seat === n - 1 ? pick([["allin", 3], ["raise", 1]]) : seat === 0 ? "open" : pick([["open", 6], ["allin", 3], ["raise", 1.5]]);
    const from = line === "open" ? null : pick(seatsFor(line, {seat, n}).map((k) => [k, 1 + k]));
    let size = 2;
    if (line === "raise") {
      /* a small raise is made with chips behind it, and answered with some: stacks are dealt again until
         both have them (a few tries; else the spot is an all-in) */
      for (let tries = 0; tries < 30 && (stacks[from] < 6 || stacks[seat] < 3); tries++) stacks = deal();
      if (stacks[from] < 6 || stacks[seat] < 3) line = "allin";
      else size = n > 2 && from === n - 2 ? 2.5 : 2;            // the small blind raises bigger
    }
    const prof = stacks.map(() => (table === "mixed" ? (Math.random() < 0.5 ? "chips" : "std") : table));
    return {game, n, seat, stacks, prof, line, who: from == null ? [] : [from], size};
  }
  const drillKey = (table, what) => (what === "all" ? table : table + ":" + what);
  function drillDeal(table, what) {
    const was = state.drill || {}, isTable = (t) => DRILL_TABLES.some((x) => x[0] === t), last = isTable(was.table) ? was.table : NOBODY;
    const isWhat = (w) => DRILL_SPOTS.some((x) => x[0] === w), lastWhat = isWhat(was.what) ? was.what : "all";
    if (!isTable(table)) table = last;
    if (!isWhat(what)) what = lastWhat;
    /* a score for each choice of players and of spots: the one that was being played is put away, the chosen
       one taken up */
    const scores = Object.assign({}, was.scores);
    if (was.score) scores[drillKey(last, lastWhat)] = was.score;
    const score = scores[drillKey(table, what)] || {n: 0, right: 0, lost: 0};
    scores[drillKey(table, what)] = score;
    Object.assign(state, dealSpot(table, what), {r1: null, r2: null, suited: false, edit: null, drill: {score, scores, hand: null, said: null, table, what}});
    nameSeats(state);                        // the spot says who it was: so it stays when the drill is left
  }
  /* what is known of the spot's players, for the question: " Every other player plays for chips.", or by kind:
     " Solid: HJ, BB. For chips: CO, SB." */
  function kindsLine(st) {
    const text = known(st);
    if (!text) return "";
    if (/^every other player /.test(text) || st.n === 2) return ` ${text[0].toUpperCase()}${text.slice(1)}.`;
    const nm = names(st), by = {};
    for (let k = 0; k < st.n; k++) if (k !== st.seat && st.prof[k] !== NOBODY) (by[st.prof[k]] = by[st.prof[k]] || []).push(nm[k]);
    return PROFILE_ORDER.filter((p) => by[p]).map((p) => ` ${PROFILES[p].label}: ${by[p].join(", ")}.`).join("");
  }
  /* once the spot is solved: a hand worth asking about (not a coin flip, not always an easy one; and twice as
     often one that is played another way against these players than against solid ones) */
  function drillHand(out, base) {
    const band = out.band, unit = out.worth, pool = [];
    for (let h = 0; h < 169; h++) {
      /* how far the play is from the next best: against a raise there are three plays, and the coach's own
         margin says it */
      const d = out.line === "raise" ? out.gain[h] : Math.abs(out.delta[h]);
      if (out.close[h] || d < band) continue;
      const moved = base && VERB[base.code[h]] !== VERB[out.code[h]];
      pool.push([h, weight(h) * (d < 0.6 * unit ? 4 : d < 1.5 * unit ? 1.5 : 0.4) * (moved ? 2 : 1)]);
    }
    return pool.length ? pick(pool) : rnd(169);
  }
  function drillHtml(st) {
    const d = st.drill, nm = names(st), ready = ask && ask.ready && (!plain || plain.ready);
    const score = d.score.n ? `${d.score.right} of ${d.score.n} right &middot; ${d.score.lost.toFixed(2)}bb given up` : "no hands yet";
    let body;
    if (!ready) body = `<p class="rule">Dealing a spot&hellip;</p><div class="bar"><span id="progress" style="width:${Math.round(100 * (ask ? ask.progress() : 0))}%"></span></div>`;
    else {
      const out = ask.answer();
      if (out.none) { drillDeal(); think(); return drillHtml(state); }
      if (d.hand == null) { d.hand = drillHand(out, standard()); const row = Math.floor(d.hand / 13), col = d.hand % 13; st.r1 = Math.min(row, col); st.r2 = Math.max(row, col); st.suited = row < col; save(); }
      const options = st.line === "open" ? (out.raises ? ["ALLIN", "RAISE", "FOLD"] : ["ALLIN", "FOLD"]) : st.line === "raise" ? ["ALLIN", "CALL", "FOLD"] : ["CALL", "FOLD"];
      const label = {ALLIN: "All-in", RAISE: "Raise", RAISE_CALL: "Raise", FOLD: "Fold", CALL: out.over ? "All-in" : "Call"};
      if (d.said == null) body = `<p class="ask">You hold <b>${esc(handName(d.hand))}</b></p><p class="rule">${esc(spotTitle(st))}.${esc(kindsLine(st))} Your play?</p>
        <div class="choices">${options.map((o) => `<button class="choice ${o === "FOLD" ? "fold" : "go"}" data-say="${o}">${label[o]}</button>`).join("")}</div>`;
      else {
        const code = out.code[d.hand], play = label[code].toLowerCase();
        const verdict = d.right ? (d.same ? `Right: ${play}.` : `Good enough: the page has ${play}, and your play is nearly as good.`)
          : `The play is ${play}: you said ${label[d.said].toLowerCase()}.${d.cost ? ` That gives up ${fig(d.cost)}bb.` : ""}`;
        body = `<p class="ask ${d.right ? "good" : "bad"}"><b>${esc(handName(d.hand))}</b> ${verdict}</p>
          <p class="rule">${reason(st, out, d.hand, ask.facts(d.hand))}${versus(out, d.hand)}</p>
          <button class="choice go wide" data-act="deal">Next spot</button>`;
      }
    }
    const tables = DRILL_TABLES.map(([id, label]) => `<button class="chip small${d.table === id ? " on" : ""}" aria-pressed="${d.table === id}" data-table="${id}">${label}</button>`).join("");
    const what = d.what || "all", spots = DRILL_SPOTS.map(([id, label]) => `<button class="chip small${what === id ? " on" : ""}" aria-pressed="${what === id}" data-spots="${id}">${label}</button>`).join("");
    return `<div class="card drill"><div class="head"><span class="eyebrow">Drill</span><span class="hint">${score}</span></div>
      <div class="sub against"><span class="eyebrow">Against</span><div class="chips">${tables}</div></div>
      <div class="sub against spots"><span class="eyebrow">Spots</span><div class="chips">${spots}</div></div>
      ${mapHtml(st, true)}
      <p class="hint center">${GAMES[st.game].label} pays ${prizeWords(GAMES[st.game].prizes)} buy-ins &middot; blinds ${blindsName(G.blindsOf(st.game, st.stacks).level)} &middot; you are ${nm[st.seat]} with ${bbText(st.stacks[st.seat])}</p>
      ${body}</div>`;
  }
  function drillSay(said) {
    const d = state.drill;
    if (!d || d.said != null || d.hand == null || !ask || !ask.ready) return;
    const out = ask.answer(), code = out.code[d.hand], delta = out.delta[d.hand];
    const same = said === code || (said === "RAISE" && code === "RAISE_CALL") || (said === "CALL" && code === "ALLIN" && !!out.over);
    /* a close hand counts as right; against a raise, where there are three plays, only the plays it is close to */
    const nearly = !!out.close[d.hand] && (state.line !== "raise" || (out.near[d.hand] || []).includes(said));
    /* what the miss gives up, where the page can price it: an all-in or a call against a fold */
    let cost = 0;
    if (!same && !nearly) {
      if (state.line === "raise") {
        /* delta: the all-in over the fold; the big blind's call, where the page makes it, is worth its margin
           more than the better of the two.  A call the page does not make has no number. */
        const call = code === "CALL" ? out.gain[d.hand] + Math.max(0, delta) : null;
        if (said === "ALLIN") cost = call != null ? call - delta : Math.max(0, -delta);
        else if (said === "FOLD") cost = call != null ? call : Math.max(0, delta);
      }
      else if (state.line !== "open") cost = Math.abs(delta);
      else if (said === "ALLIN") cost = Math.max(0, -delta);
      else if (said === "FOLD") cost = Math.max(0, delta);
    }
    /* an all-in that earns, where the page raises small: the page cannot price the one against the other */
    const fine = state.line === "open" && said === "ALLIN" && (code === "RAISE" || code === "RAISE_CALL") && delta > 0;
    d.said = said; d.same = same; d.right = same || fine || nearly; d.cost = cost;
    d.score.n++; if (d.right) d.score.right++; d.score.lost += cost;
  }

  /* ---------- the record of a game: its start, every hand as it stood here, how it ended ---------- */

  /* Kept in the browser under names of their own, beside the page's choices: the games that are over, and
     the one being recorded (with the buy-in, which stays from game to game, and when the file was last taken
     out).  A page that knows nothing of them (the site gone back a page) leaves them alone. */
  const GAMES_KEPT = "menlo.six.games.v1", NOW_KEPT = "menlo.six.game.v1";
  const BUYINS = [0.25, 1, 3, 5, 10, 20];
  const PLAYED = {FOLD: "Fold", CHECK: "Check", CALL: "Call", RAISE: "Raise", ALLIN: "All-in"};
  const rec = {games: [], cur: null, buyin: null, outAt: 0, late: [], lostGames: false, lostNow: false};
  /* what the recorder's part of the page shows for the moment: form (how did it end?), done (the game just
     kept), open (the game whose hands show), all (every game listed), sure (a deed that wants a second tap),
     note, text (the file to copy by hand), copied, view (the recorded hand that is on the page) */
  let recUi = {};

  const num = (x) => String(Math.round(x * 100) / 100);
  const plus = (x) => (x > 0 ? "+" : x < 0 ? "&minus;" : "") + num(Math.abs(x));
  const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  /* in the page's own language, whatever the browser's: "27 Dec, 20:09" */
  const clockTime = (t) => new Date(t).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
  const dayTime = (t) => new Date(t).toLocaleDateString("en-GB", {day: "numeric", month: "short"}) + ", " + clockTime(t);
  const startStack = (game) => GAMES[game].chips / 20;                  // the first level is 10/20
  /* what is known of the hand on the page beside the page's choices: the plays that were said (did, by what
     happened) and the cards and seat they were said of (at); the answer that was seen first in (open, with
     its own at and the table it was seen at); what happened as it was chosen by hand (set: the line and its
     seats in a word, "" while the page's own guess stands) */
  const blank = () => ({did: {}, at: "", open: null, set: ""});
  /* ... as a store holds it: only what the page can read */
  function pendingOf(p) {
    const out = blank();
    if (!p || typeof p !== "object") return out;
    if (p.did && typeof p.did === "object") for (const line of R.LINES) if (R.PLAYS.includes(p.did[line])) out.did[line] = p.did[line];
    if (typeof p.at === "string") out.at = p.at;
    const o = p.open;
    if (o && typeof o === "object" && typeof o.at === "string" && o.page && typeof o.page === "object" && R.CODES.includes(o.page.play)) {
      out.open = {at: o.at, page: o.page};
      if (typeof o.game === "string" && Array.isArray(o.stacks) && Array.isArray(o.kinds)) Object.assign(out.open, {game: o.game, stacks: o.stacks, kinds: o.kinds});
    }
    out.set = typeof p.set === "string" ? p.set : "";
    return out;
  }
  const gameOf = (id) => rec.games.find((g) => g.id === id) || null;

  /* The store as this window last read or wrote it.  Where the store has moved since, another window has
     written and this one did not hear it (asleep in the background, on a phone): what the store holds is
     taken before this window writes, so that neither writes over the other's games. */
  const seen = {};
  /* a store that does not answer (it is closed to the page) is not a store without the name */
  const CLOSED = {};
  const stored = (name) => { try { return localStorage.getItem(name); } catch (e) { return CLOSED; } };
  let shut = false;                     // the store did not answer when it was last asked
  let behind = false;                   // this window holds what it has not tried to write: it was not the one in use
  function put(name, value, flag) {
    const text = JSON.stringify(value);
    try { localStorage.setItem(name, text); rec[flag] = false; seen[name] = text; return true; } catch (e) { rec[flag] = true; return false; }
  }
  /* A game that is over goes to the list of kept games.  Where the store will not take the list (it is full),
     the game stays with what is kept of the game being recorded, which is small and was there already: it is
     never held in this window alone.  It goes to the list with the first write the store takes (rec.late). */
  let lateKept = false;                 // the store holds such games beside the game being recorded
  function keepNow() {
    if (put(NOW_KEPT, Object.assign({cur: rec.cur, buyin: rec.buyin, outAt: rec.outAt}, rec.late.length ? {late: rec.late} : null), "lostNow")) lateKept = rec.late.length > 0;
  }
  function keepGames() {
    if (put(GAMES_KEPT, rec.games, "lostGames")) rec.late = [];
    if (rec.late.length || lateKept) keepNow();
  }
  function loadRec(texts) {
    /* what cannot be read is set aside under a name of its own before anything is written over it.  The first
       text that was ever set aside stays where it is; a later one goes beside it, in the place of the one
       before it. */
    const aside = (name, raw) => {
      if (raw == null) return;
      try {
        const to = name + ".unreadable", first = localStorage.getItem(to);
        if (first == null) localStorage.setItem(to, raw);
        else if (first !== raw && localStorage.getItem(to + ".2") !== raw) localStorage.setItem(to + ".2", raw);
      } catch (e) { /* no room: it stays where it is until the next game is kept */ }
    };
    const read = (name) => {
      const got = texts ? texts[name] : stored(name), raw = got === CLOSED ? null : got;
      if (got === CLOSED) shut = true;
      seen[name] = raw;
      if (raw == null) return null;
      try { return JSON.parse(raw); } catch (e) { aside(name, raw); return null; }
    };
    /* a game the page can show: every part that is read is there and of its kind, its id is fit for the page's
       own attributes, and no other game has it */
    const ids = new Set(), once = (g) => R.sound(g) && /^[\w-]{1,40}$/.test(g.id) && !ids.has(g.id) && !!ids.add(g.id);
    const games = read(GAMES_KEPT), now = read(NOW_KEPT), held = now && typeof now === "object" && !Array.isArray(now) ? now : null;
    const list = Array.isArray(games) ? games.filter(once) : [];
    if (games != null && (!Array.isArray(games) || list.length !== games.length)) aside(GAMES_KEPT, JSON.stringify(games));
    /* games that were over when the store would not take the list */
    const over = held ? (Array.isArray(held.late) ? held.late : []).concat(held.cur && held.cur.ended != null ? [held.cur] : []) : [];
    rec.late = over.filter(once);
    lateKept = !!(held && Array.isArray(held.late) && held.late.length);
    rec.games = list.concat(rec.late);
    /* the game being recorded; one that is among the kept ones is over, whatever else the store says of it */
    const cur = held && held.cur != null && held.cur.ended == null ? held.cur : null, known = !!cur && ids.has(cur.id);
    rec.cur = cur && !known && once(cur) ? cur : null;
    if (cur && !rec.cur && !known) aside(NOW_KEPT, JSON.stringify(now));
    if (rec.cur) rec.cur.pending = pendingOf(rec.cur.pending);
    rec.buyin = held && BUYINS.includes(held.buyin) ? held.buyin : null;
    rec.outAt = held && typeof held.outAt === "number" && held.outAt > 0 ? held.outAt : 0;
  }
  /* What only this window held when it took the store's record: games that ended here and that the store never
     took, kept games that were put right here, hands of the game being recorded.  They go back in: nothing a
     window holds is lost to what another window wrote. */
  function putBack(held) {
    const at = (id) => rec.games.findIndex((g) => g.id === id);
    for (const g of held.games) {
      const i = at(g.id);
      if (i < 0) { if (held.late.includes(g)) { rec.games.push(g); rec.late.push(g); } continue; }      // (a game the other window deleted stays deleted)
      const was = rec.games[i], best = R.merge([[was], [g]])[0];
      if (best !== was) { const j = rec.late.indexOf(was); if (j >= 0) rec.late[j] = best; rec.games[i] = best; }
    }
    const cur = held.cur;
    if (!cur || at(cur.id) >= 0) return;                // none, or the other window has kept it as a game that is over
    if (!rec.cur) rec.cur = cur;
    else if (rec.cur.id === cur.id) { if (cur.hands.length > rec.cur.hands.length) rec.cur = cur; }
    else {
      /* another game is being recorded now: this window's is kept as a game that is over, without a place */
      const last = cur.hands.length ? cur.hands[cur.hands.length - 1].t : cur.started;
      cur.pending = undefined;
      R.finish(cur, {now: last, place: 0, note: cur.note});
      rec.games.push(cur); rec.late.push(cur);
    }
  }
  /* Has another window written since?  Then this window takes what the store holds, and puts back what it
     held beyond the store (what the browser would not keep).  0: nothing was taken.  1: the kept games, or a
     detail of the game being recorded.  2: another game is being recorded now, or none, or it has other hands. */
  function sync() {
    let g = stored(GAMES_KEPT), n = stored(NOW_KEPT);
    /* the store does not answer: what this window holds stays, and the page says that it is not being kept */
    const closed = () => { if (g !== CLOSED && n !== CLOSED) return false; shut = true; rec.lostGames = rec.lostNow = true; return true; };
    if (closed()) return 0;
    /* The page never takes its names out of the store.  One that is gone where there was text was emptied by
       the browser or its user with the page open, not written by another window: what this window holds is
       put back. */
    if (g == null && seen[GAMES_KEPT] != null) { seen[GAMES_KEPT] = null; keepGames(); g = stored(GAMES_KEPT); }
    if (n == null && seen[NOW_KEPT] != null) { seen[NOW_KEPT] = null; keepNow(); n = stored(NOW_KEPT); }
    if (closed()) return 0;
    const again = shut;
    shut = false;
    if (g === seen[GAMES_KEPT] && n === seen[NOW_KEPT]) {
      /* what was not written while the store did not answer, or while this window was not the one in use, is
         tried once more */
      if (mine && (again || behind)) { behind = false; if (rec.lostGames || rec.late.length) keepGames(); if (rec.lostNow) keepNow(); }
      return 0;
    }
    /* another window has written.  A window whose own writes were refused holds more than the store had of it. */
    const held = rec.lostGames || rec.lostNow ? {games: rec.games, late: rec.late, cur: rec.lostNow ? rec.cur : null} : null;
    const mark = () => (rec.cur ? rec.cur.id + ":" + rec.cur.hands.length : ""), was = mark();
    loadRec({[GAMES_KEPT]: g, [NOW_KEPT]: n});
    if (held) putBack(held);
    if (mine && (held || rec.late.length)) { keepGames(); if (held) keepNow(); }
    else if (held) behind = true;
    /* answers still owed go to the hands as they are held now */
    owed = owed.filter((o) => {
      const g = rec.cur && rec.cur.id === o.game.id ? rec.cur : gameOf(o.game.id), h = g && g.hands.find((x) => x.no === o.hand.no && x.t === o.hand.t);
      if (h) { o.game = g; o.hand = h; }
      return !!h;
    });
    if (rec.cur) { state.drill = null; recUi.view = null; } else recUi.form = false;
    oweAgain();
    return mark() === was ? 1 : 2;
  }
  /* One game, one table.  A window that is behind the store takes the record from it and, while a game is
     being recorded, the table too: the window that is used wrote it with its last tap.  0: nothing was taken;
     1: the kept games; 2: the game being recorded or its table, so the page is not the one that was looked at. */
  function catchUp() {
    const moved = sync(), table = stored(KEPT);
    if (moved === 2) tableTaken = true;
    if (table === CLOSED || !rec.cur || rec.lostNow) return moved;
    if (table == null && tableSeen != null) { save(); return moved; }                 // emptied with the page open (see sync): put back
    if (table !== tableSeen) { load(); state.drill = null; recUi.view = null; forget(); tableTaken = true; return 2; }
    return moved;
  }
  /* the table a recorded hand was asked at, as this page asks; null where it cannot ask it in the same words */
  function stateOf(hand) {
    if (!has(GAMES, hand.game) || hand.kinds.some((k, i) => i !== hand.seat && !has(PROFILES, k))) return null;
    const [r1, r2, suited] = R.cards(hand.hand);
    const st = normalize({game: hand.game, n: hand.n, seat: hand.seat, stacks: hand.stacks.slice(), prof: hand.kinds.map((k) => k || NOBODY), line: hand.line,
                          who: (hand.who || []).slice(), size: hand.size, r1, r2, suited});
    const same = st.n === hand.n && st.seat === hand.seat && st.line === hand.line && JSON.stringify(st.stacks) === JSON.stringify(hand.stacks) &&
                 JSON.stringify(st.who) === JSON.stringify(hand.who || []) && (hand.size == null || st.size === hand.size);
    return same && handIndex(st) != null ? st : null;
  }
  /* Hands that are held without their answer: put away before it was worked out, and the page closed or loaded
     again before it came.  They are asked again from what the record says of them, the latest games first. */
  /* A small raise first in is whole once it says whether it calls an all-in behind it (the game after the
     raise, which is solved after the answer itself).  noPlan: hands for which this page could not say it, and
     which it does not try again while it is open. */
  const noPlan = new Set(), planKey = (g, hand) => g.id + ":" + hand.no;
  const lacksPlan = (g, hand) => hand.line === "open" && !!hand.page && (hand.page.play === "RAISE" || hand.page.play === "RAISE_CALL") && hand.page.size != null &&
                                 hand.page.calls == null && !noPlan.has(planKey(g, hand));
  function oweAgain() {
    for (const g of (rec.cur ? [rec.cur] : []).concat(rec.games.slice().reverse())) {
      for (const hand of g.hands) {
        if (!hand.hand || hand.none || hand.asked || (hand.page && !lacksPlan(g, hand)) || owed.some((o) => o.hand === hand)) continue;
        let st = null;
        try { st = stateOf(hand); } catch (e) { /* not a hand this page can ask about: it stays as it is */ }
        if (st) owed.push({game: g, hand, h: handIndex(st), st: tableState(st), calls: null, ask: null, plain: null, callsOnly: !!hand.page});
        else if (hand.page) noPlan.add(planKey(g, hand));
      }
    }
  }

  /* a game starts: six players with the wheel's starting stack, nothing known of anybody; your seat stays */
  function recStart() {
    const g = GAMES[state.game];
    Object.assign(state, {n: 6, stacks: Array(6).fill(startStack(state.game)), prof: Array(6).fill(NOBODY), r1: null, r2: null, suited: false,
                          line: "open", who: [], named: null, edit: null, drill: null});
    rec.cur = R.newGame({now: Date.now(), zone: new Date().getTimezoneOffset(), page: PAGE, game: state.game, prizes: g.prizes, buyin: rec.buyin});
    rec.cur.pending = blank();
    recUi = {};
    keepNow();
  }
  /* the hand on the page in a word: what is said of it is said of these cards in this seat */
  const spotKey = (st) => { const h = handIndex(st); return h == null ? "" : `${handName(h)}|${st.seat}|${st.n}`; };
  const saidOf = (st) => { const p = rec.cur.pending; return p.at && p.at === spotKey(st) ? p.did : {}; };
  /* the page's answer for the hand on the page, as the record keeps it; null while it is not worked out */
  function recAnswer(h) {
    if (h == null || !ask || !ask.ready) return null;
    const out = ask.answer();
    if (out.none) return null;
    const calls = planCalls(), base = standard();
    return R.answer({play: out.code[h], delta: out.delta[h], close: out.close[h], near: out.near[h], size: out.size, calls: calls ? calls[h] : null,
                     solid: base ? base.code[h] : null, line: state.line});
  }
  /* the hand on the page, as the record keeps it */
  function recHand() {
    const st = state, cur = rec.cur, pend = cur.pending, h = handIndex(st), name = h == null ? null : handName(h), key = spotKey(st), did = saidOf(st);
    /* a play is kept where it is one of the spot's: the big blind's check is no play of another seat */
    const play = (p, line) => (R.options(line, st.seat === st.n - 1).includes(p) ? p : null);
    /* the answer that was seen first in stays with a hand that went on, and with it the play that was said
       there.  Where it was seen at another table than the hand's (a stack, a kind of player or the wheel was
       put right after the hand went on), that table goes with it. */
    let first = null;
    if (st.line === "re_allin" && pend.open && pend.open.at === key) {
      const o = pend.open, kinds = st.prof.map((p, k) => (k === st.seat ? null : p));
      first = Object.assign({}, o.page, play(did.open, "open") ? {did: did.open} : null);
      if (o.stacks && (o.game !== st.game || JSON.stringify(o.stacks) !== JSON.stringify(st.stacks) || JSON.stringify(o.kinds) !== JSON.stringify(kinds))) first.at = {game: o.game, stacks: o.stacks, kinds: o.kinds};
    }
    /* hands are put away in their order, whatever the clock of the device does meanwhile */
    const before = cur.hands.length ? cur.hands[cur.hands.length - 1].t : cur.started;
    /* while the page asks who it was it has given no answer: the hand says so (asked), and the seats it
       holds are the page's guess */
    const asking = asks(st);
    return R.hand({no: cur.hands.length + 1, t: Math.max(Date.now(), before), game: st.game, n: st.n, seat: st.seat, stacks: st.stacks, kinds: st.prof, hand: name,
                   line: st.line, who: st.who, size: st.size, set: !asking && !!pend.set && pend.set === sig(st), asked: asking, page: asking ? null : recAnswer(h),
                   none: !asking && !!ask && ask.ready && !!ask.answer().none, first, did: play(did[st.line], st.line)});
  }
  function recPut() {
    const hand = recHand(), h = handIndex(state);
    /* put away before the page had its answer, or before it knew what the kinds of player changed: the record
       gets that when it is worked out.  The one that is worked on next keeps what is solved of it already. */
    const planless = lacksPlan(rec.cur, hand);
    if (hand.hand && !hand.none && !hand.asked && ask && (!ask.ready || (plain && !plain.ready) || planless)) {
      const next = !owed.length;
      owed.push({game: rec.cur, hand, h, st: tableState(state), calls: hand.page && hand.page.calls != null ? hand.page.calls : null, ask: next ? ask : null, plain: next ? plain : null});
    }
    rec.cur.hands.push(hand); rec.cur.pending = blank();
  }
  /* a recorded hand back on the page: the table as it stood, the cards, what happened */
  function showHand(h) {
    const [r1, r2, suited] = R.cards(h.hand);
    Object.assign(state, {game: has(GAMES, h.game) ? h.game : state.game, n: h.n, seat: h.seat, stacks: h.stacks.slice(), prof: h.kinds.map((k) => (has(PROFILES, k) ? k : NOBODY)),
                          r1, r2, suited, line: h.line, who: (h.who || []).slice(), size: h.size || state.size, edit: null, drill: null});
    /* the seats are what the record says they were; where the page had asked and was not told, it asks again */
    nameSeats(state);
    if (h.asked) state.named = null;
  }
  /* the last hand that was put away comes back, to be put right and put away again */
  function recBack() {
    const cur = rec.cur, h = cur && cur.hands[cur.hands.length - 1];
    if (!h) return;
    const wheel = state.game;
    showHand(h);                        // first of all: a hand the page cannot show stays in the record
    cur.hands.pop();
    owed = owed.filter((o) => o.hand !== h);
    state.game = wheel;                 // the wheel is the game's, as it is set now: a hand does not bring an earlier one back
    const did = h.did ? {[h.line]: h.did} : {}, key = spotKey(state);
    let open = null;
    if (h.first) {
      const {did: saidFirst, at: seenAt, ...page} = h.first, where = seenAt || {game: h.game, stacks: h.stacks, kinds: h.kinds};
      open = {at: key, page, game: where.game, stacks: where.stacks.slice(), kinds: where.kinds.slice()};
      if (saidFirst) did.open = saidFirst;
    }
    cur.pending = {did, at: key, open, set: h.set ? sig(state) : ""};
    keepNow();
  }
  /* the game is over: place 1 to 6, or 0 where it is kept without one.  The hand on the page is its last. */
  function recFinish(place) {
    const cur = rec.cur;
    if (!cur) return;
    if (handIndex(state) != null) recPut();
    cur.pending = undefined;
    const before = cur.hands.length ? cur.hands[cur.hands.length - 1].t : cur.started;
    R.finish(cur, {now: Math.max(Date.now(), before), place, game: state.game, prizes: GAMES[state.game].prizes, buyin: rec.buyin, note: noteOf(cur)});
    if (clockBack()) rec.outAt = 0;
    /* to the list first, then out of the game being recorded: it is in one of the two at every moment */
    rec.games.push(cur); rec.late.push(cur); rec.cur = null; recUi = {done: cur.id, doneAt: tick()};
    keepGames(); keepNow();
  }
  /* The note of the game being recorded is the game's: it is held with the game it was typed for, and kept
     with it when the field is left. */
  const noteOf = (cur) => (recUi.note && recUi.note.id === cur.id ? recUi.note.text : cur.note || "");
  function noteTyped(el, done) {
    if (!rec.cur) return;
    const id = rec.cur.id, text = el.value.slice(0, 200);
    recUi.note = {id, text};
    if (!done || drawing) return;       // (a field that goes because the page is drawn again was not left)
    sync();
    if (rec.cur && rec.cur.id === id && (rec.cur.note || "") !== text) { rec.cur.note = text; keepNow(); }
  }
  /* The time the file was last taken says which games are newer than the file.  Once the device's clock is
     behind that time it says nothing: every game then counts as newer. */
  const clockBack = () => rec.outAt > 0 && rec.outAt >= Date.now();
  /* Next hand: while a game is recorded, the hand on the page is put away first */
  function goNext() { if (rec.cur) recPut(); nextHand(); if (rec.cur) keepNow(); }

  const recText = () => R.write(R.file(rec.games, {now: Date.now(), page: PAGE}));
  function recDownload() {
    const text = recText();
    try {
      const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], {type: "application/json"}));
      a.href = url; a.download = R.fileName(Date.now()); a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      rec.outAt = Date.now(); keepNow();
    } catch (e) { recUi.text = text; }               // no files from here: the text itself, to copy by hand
  }
  function recCopy() {
    /* (the browser answers later: the page is then drawn as for something that happened outside it) */
    const text = recText(), draw = () => { if (!hold(drawQuiet)) drawQuiet(); }, byHand = () => { recUi.text = text; draw(); };
    try { navigator.clipboard.writeText(text).then(() => { recUi.copied = true; rec.outAt = Date.now(); keepNow(); draw(); }, byHand); } catch (e) { recUi.text = text; }
  }
  /* the nearest hand with cards before or after one of a kept game */
  function near(g, no, step) {
    for (let k = no + step; k >= 1 && k <= g.hands.length; k += step) if (g.hands[k - 1].hand) return k;
    return 0;
  }
  const viewed = () => { const v = recUi.view, g = v && gameOf(v.id), h = g && g.hands[v.no - 1]; return h ? {g, h} : null; };

  /* The second tap of a double tap is not a tap of its own.  After a tap on a button of the record the page
     is drawn again, and the second tap lands on whatever is under the finger now: it would take back the
     place the first one chose, pass for the second tap a deed asks for, or take two hands back.  So a tap
     that comes at once after such a tap, in the same place, is left out, whatever it lands on.  The taps are
     timed as they reach the page: one that waited for the page counts as made when the page was drawn. */
  const TWICE = 350;
  /* the page's own clock, which only goes forward: the device's may be set back while the page is open */
  const tick = () => (window.performance && performance.now ? performance.now() : Date.now());
  let tapped = {t: -1e9, x: 0, y: 0, key: false};
  const byKey = (event) => !(event.detail > 0);                 // made with a key: it has no place
  function doubled(event) {
    if (!event.isTrusted) return false;                         // a tap that a script made
    const since = tick() - tapped.t;
    return since >= 0 && since < TWICE && (byKey(event) || tapped.key || (Math.abs(event.clientX - tapped.x) < 30 && Math.abs(event.clientY - tapped.y) < 30));
  }
  const tapAt = (event) => { if (event.isTrusted) tapped = {t: tick(), x: event.clientX, y: event.clientY, key: byKey(event)}; };

  function recClick(what) {
    const [act, a, b] = what.split(":"), sure = recUi.sure;
    recUi.sure = null; recUi.copied = false; recUi.text = null;
    if (act !== "load") recUi.view = null;
    forget();
    /* a deed that cannot be taken back wants a second tap */
    const twice = (key, deed) => { if (sure === key) deed(); else recUi.sure = key; };
    /* a kept game that is put right says when: of two copies of a game the one that was changed later stays */
    const edited = (g) => { g.edited = Math.max(Date.now(), g.ended || 0); if (clockBack()) rec.outAt = 0; keepGames(); keepNow(); };
    if (act === "start") { if (!rec.cur) { recStart(); window.scrollTo({top: 0}); } }
    else if (act === "form") { if (rec.cur) { recUi.form = !recUi.form; if (recUi.form) window.scrollTo({top: 0}); } }
    else if (act === "back") recBack();
    else if (act === "place") { recFinish(+a); window.scrollTo({top: 0}); }
    else if (act === "drop") twice("drop", () => { owed = owed.filter((o) => o.game !== rec.cur); rec.cur = null; recUi = {}; keepNow(); });
    else if (act === "fix") {
      /* the same place again takes it away, but not at once after the game was kept: a slow second tap on the
         place that was just chosen is the same tap */
      const g = gameOf(a), same = !!g && g.place === +b, slow = same && recUi.done === a && recUi.doneAt != null && tick() - recUi.doneAt < 1000;
      if (g && !slow) { R.place(g, same ? 0 : +b); edited(g); recUi.doneAt = null; }
    }
    else if (act === "close") recUi.done = null;
    else if (act === "did") {
      if (rec.cur) {
        const p = rec.cur.pending, key = spotKey(state), line = state.line;
        if (p.at !== key) { p.did = {}; p.at = key; }
        if (p.did[line] === a) { const {[line]: off, ...rest} = p.did; p.did = rest; } else p.did[line] = a;        // the same again: not said
        keepNow();
      }
    }
    else if (act === "buyin") { rec.buyin = rec.buyin === +a ? null : +a; if (rec.cur) rec.cur.buyin = rec.buyin; keepNow(); }
    else if (act === "paid") { const g = gameOf(a); if (g) { g.buyin = g.buyin === +b ? null : +b; edited(g); } }
    else if (act === "open") recUi.open = recUi.open === a ? null : a;
    else if (act === "more") recUi.all = true;
    else if (act === "load") { const g = gameOf(a), h = g && g.hands[+b - 1]; if (h && !rec.cur) { showHand(h); recUi.view = {id: a, no: +b}; recUi.done = null; window.scrollTo({top: 0}); } }
    else if (act === "del") twice("del:" + a, () => {
      rec.games = rec.games.filter((g) => g.id !== a); rec.late = rec.late.filter((g) => g.id !== a); owed = owed.filter((o) => o.game.id !== a);
      if (recUi.done === a) recUi.done = null;
      keepGames();
    });
    else if (act === "all") twice("all", () => { rec.games = []; rec.late = []; owed = owed.filter((o) => o.game === rec.cur); recUi = {}; keepGames(); });
    else if (act === "file") recDownload();
    else if (act === "copy") recCopy();
    render();
  }

  function placesHtml(prizes, on, what) {
    return `<div class="places">${R.ORDINAL.map((o, i) => `<button class="place${on === i + 1 ? " on" : ""}${prizes && prizes[i] ? " paid" : ""}" aria-pressed="${on === i + 1}" data-rec="${what}:${i + 1}"><b>${o}</b><i>${prizes && prizes[i] ? num(prizes[i]) : "&ndash;"}</i></button>`).join("")}</div>`;
  }
  const wheelOf = (g) => (has(GAMES, g.game) ? GAMES[g.game].label : String(g.game));
  const TAKE = FILES ? "Download the file" : "Copy the games and keep the text";
  const lostHtml = () => (rec.lostNow || rec.lostGames ? `<p class="recwarn">This browser is not keeping the record: its store is full, or closed to the page. ${TAKE} before you close the page. If the store is full, deleting games you have ${FILES ? "in a file" : "copied"} makes room.</p>` : "");
  /* a browser gives a page about 5 MB, some of them half of that: said once the games take a good part of it */
  const ROOMY = 1200000;
  const roomHtml = () => { const n = (seen[GAMES_KEPT] || "").length; return n > ROOMY ? `These games are ${(n / 1e6).toFixed(1)} MB of text, and a browser keeps about 5 MB for a page, some browsers half of that. ${TAKE}, then delete the games you no longer need here. ` : ""; };
  /* under the bar at the top: the game being recorded, the question how it ended, or the game just kept */
  function recHtml(st) {
    const cur = rec.cur;
    if (cur && recUi.form) {
      const g = GAMES[st.game], last = handIndex(st) != null, hands = cur.hands.length + (last ? 1 : 0);
      return `<div class="card recform" role="group" aria-label="How the game ended">
        <div class="head"><span class="eyebrow">How did the game end?</span><span class="hint">${g.label} pays ${prizeWords(g.prizes)} buy-ins</span></div>
        ${placesHtml(g.prizes, null, "place")}
        <p class="hint subhint">Tap your place and the game is kept: ${count(hands, "hand")}${last ? ", the one on the page as its last" : ""}.${st.n > 2 ? ` Out with ${st.n} at the table is ${R.ORDINAL[st.n - 1]}.` : ""}</p>
        <input class="recnote" data-note type="text" maxlength="200" placeholder="A note (optional)" value="${esc(noteOf(cur))}" aria-label="A note on this game">
        <div class="recacts"><button class="mini" data-rec="form">Back to the game</button><button class="mini" data-rec="place:0">Keep it without a place</button>
          <button class="mini${recUi.sure === "drop" ? " hot" : ""}" data-rec="drop">${recUi.sure === "drop" ? "Tap again: the game is gone" : "Throw it away"}</button></div>${lostHtml()}</div>`;
    }
    if (cur) {
      const n = cur.hands.length;
      return `<div class="recbar" role="status"><span class="live"><i class="dot"></i><b>Recording</b><span>hand ${n + 1} &middot; ${GAMES[st.game].label}<span class="roomy"> &middot; since ${esc(dayTime(cur.started))}</span></span></span>
        <span class="recacts">${n ? `<button class="mini" data-rec="back">Take back hand ${n}</button>` : ""}<button class="mini go roomy" data-rec="form">Finish the game</button></span></div>${lostHtml()}`;
    }
    const g = recUi.done ? gameOf(recUi.done) : null;
    if (g) {
      const how = g.place ? `${R.ORDINAL[g.place - 1]}: ${g.prize ? num(g.prize) + " buy-ins" : "no prize"}` : "no place";
      return `<div class="card recform done" role="group" aria-label="The game that was kept">
        <div class="head"><span class="eyebrow">Kept</span><span class="hint">${esc(wheelOf(g))} &middot; ${count(g.hands.length, "hand")} &middot; ${how}</span></div>
        ${placesHtml(g.prizes, g.place, "fix:" + esc(g.id))}
        <p class="hint subhint">Not the right place? Tap the right one (the same again: no place).</p>
        <div class="recacts"><button class="mini go" data-rec="start"><i class="dot"></i>Record the next game</button><button class="mini" data-rec="close">Close</button></div>${lostHtml()}</div>`;
    }
    return lostHtml();
  }
  const buyinChips = (on, what) => BUYINS.map((b) => `<button class="chip small${on === b ? " on" : ""}" aria-pressed="${on === b}" data-rec="${what}:${b}">$${b}</button>`).join("");
  /* a kept game's own part of the list: its place, its hands, its buy-in, a note */
  function gameHtml(g) {
    const can = !rec.cur;               // while a game is being recorded its table stays on the page
    const hands = g.hands.map((h, i) => {
      const j = R.judge(h), cls = j && !j.same && !j.fine ? " miss" : "", text = `<b>${i + 1}</b><span>${esc(R.words(h))}</span>`;
      return can && h.hand ? `<button class="hrow${cls}" data-rec="load:${esc(g.id)}:${i + 1}">${text}</button>` : `<span class="hrow${cls}">${text}</span>`;
    }).join("");
    const sure = recUi.sure === "del:" + g.id;
    return `<div class="gbody">${placesHtml(g.prizes, g.place, "fix:" + esc(g.id))}
      ${hands ? `<div class="hands">${hands}</div>${can ? '<p class="hint subhint">Tap a hand to see it on the page again.</p>' : ""}` : '<p class="hint subhint">No hand was entered.</p>'}
      <div class="sub"><span class="eyebrow">Its buy-in</span><div class="chips">${buyinChips(g.buyin, "paid:" + esc(g.id))}</div></div>
      <input class="recnote" data-gnote="${esc(g.id)}" type="text" maxlength="200" placeholder="A note (optional)" value="${esc(g.note || "")}" aria-label="A note on this game">
      <div class="recacts"><button class="mini${sure ? " hot" : ""}" data-rec="del:${esc(g.id)}">${sure ? "Tap again: the game is gone" : "Delete this game"}</button></div></div>`;
  }
  /* the games that were kept: what they came to, the list, the file */
  function gamesHtml() {
    const games = rec.games, cur = rec.cur, head = '<div class="head"><span class="eyebrow">Recorded games</span><span class="hint">kept in this browser</span></div>';
    const buyin = `<div class="sub"><span class="eyebrow">Buy-in${cur ? " of this game" : " of the next game"}</span><div class="chips">${buyinChips(rec.buyin, "buyin")}</div></div>`;
    const start = cur ? '<button class="mini go" data-rec="form">Finish the game</button>' : '<button class="mini go" data-rec="start"><i class="dot"></i>Record a game</button>';
    if (!games.length) {
      return `<div class="card games">${head}
        <p class="recsum">${cur ? "The game being recorded comes here when it is finished." : "Record a game and the page keeps it: when it started, every hand you enter with the answer it got, and how it ended."}</p>
        ${buyin}<div class="recacts">${start}</div></div>`;
    }
    const s = R.summary(games), lines = [];
    lines.push(count(s.games, "game") + (s.games > s.placed ? ` (${s.games - s.placed} without a place)` : "") +
               (s.placed ? `: ${s.paid} in the money. Prizes of ${num(s.won)} buy-ins for ${s.placed} paid in: ${plus(s.net)}.` : "."));
    if (s.placed > 1) lines.push(R.ORDINAL.map((o, i) => (s.places[i] ? `${o} &times;${s.places[i]}` : "")).filter(Boolean).join(" &middot; "));
    if (s.said) lines.push(`Your play was said in ${count(s.said, "hand")}: the page's in ${s.same}` + (s.fine ? `, as good in ${s.fine}` : "") + (s.other ? `, another in ${s.other}` + (s.lost > 0 ? ` (${s.lost.toFixed(2)}bb given up)` : "") : "") + ".");
    const order = games.slice().reverse(), shown = recUi.all ? order : order.slice(0, 5);
    const rows = shown.map((g) => {
      const open = recUi.open === g.id, placed = g.place >= 1;
      return `<div class="grow${open ? " open" : ""}"><button class="ghead" data-rec="open:${esc(g.id)}" aria-expanded="${open}"><span class="when">${esc(dayTime(g.started))}</span><span class="wheel">${esc(wheelOf(g))}</span>` +
        `<b class="${g.prize > 0 ? "paid" : ""}">${placed ? R.ORDINAL[g.place - 1] : "&ndash;"}</b><span class="net">${placed ? plus((g.prize || 0) - 1) : ""}</span><span class="hn">${count(g.hands.length, "hand")}</span></button>${open ? gameHtml(g) : ""}</div>`;
    }).join("");
    const fresh = games.filter((g) => Math.max(g.ended || g.started, g.edited || 0) > rec.outAt).length;
    return `<div class="card games">${head}
      ${lines.map((t) => `<p class="recsum">${t}</p>`).join("")}
      <div class="glist">${rows}</div>${order.length > shown.length ? `<button class="more" data-rec="more">All ${order.length} games</button>` : ""}
      ${buyin}
      <div class="recacts">${start}${FILES ? '<button class="mini" data-rec="file">Download the file</button>' : ""}<button class="mini" data-rec="copy">${recUi.copied ? "Copied" : FILES ? "Copy it" : "Copy the games"}</button>
        <button class="mini${recUi.sure === "all" ? " hot" : ""}" data-rec="all">${recUi.sure === "all" ? `Tap again: all ${games.length} are gone` : "Delete all"}</button></div>
      <p class="hint subhint">${roomHtml()}${fresh ? `${count(fresh, "game")} since ${FILES ? "the file was last taken" : "they were last copied"}. ` : ""}The games are kept in this browser and nowhere else: ${FILES ? "the file" : "the text you copy and keep"} is the copy that lasts.</p>
      ${recUi.text ? `<textarea class="rectext" readonly rows="6" aria-label="The file's text, to copy by hand">${esc(recUi.text)}</textarea>` : ""}${lostHtml()}</div>`;
  }
  /* under the answer: what you played, one tap, while a game is recorded; or the recorded hand that is on the page */
  function verdict(j) {
    if (!j) return "";
    if (j.same) return "The page's play.";
    if (j.fine) return "Not the page's play, and as good.";
    return j.cost > 0 ? `Not the page's play: it gives up ${fig(j.cost)}bb.` : "Not the page's play.";
  }
  function playedHtml(st) {
    const view = recUi.view ? viewed() : null;
    if (view) {
      const {g, h} = view, no = recUi.view.no, j = R.judge(h), before = near(g, no, -1), after = near(g, no, 1);
      const was = h.page ? `The page then: ${esc(R.playWord(h.page.play, h.line))}${h.page.size ? " to " + num(h.page.size) + "bb" : ""}.`
        : h.asked ? "The page asked who it was and was not told: it gave no answer." : "The answer was not worked out when the hand was put away.";
      const you = h.did ? ` You played: ${esc(R.playWord(h.did, h.line))}${j && !j.same ? (j.fine ? ", as good" : j.cost > 0 ? `, which gave up ${fig(j.cost)}bb` : "") : ""}.` : "";
      return `<div class="played view" role="group" aria-label="A recorded hand"><span class="eyebrow">Hand ${no} of ${g.hands.length} &middot; ${esc(dayTime(g.started))}</span>
        <span class="hint">${was}${you}</span><span class="recacts">${before ? `<button class="mini" data-rec="load:${esc(g.id)}:${before}">&larr; Hand ${before}</button>` : ""}${after ? `<button class="mini" data-rec="load:${esc(g.id)}:${after}">Hand ${after} &rarr;</button>` : ""}</span></div>`;
    }
    const cur = rec.cur, h = handIndex(st);
    if (!cur || st.drill || h == null || asks(st) || (ask && ask.ready && ask.answer().none)) return "";
    const did = saidOf(st)[st.line] || null, page = recAnswer(h);
    const say = did && page ? verdict(R.judge({line: st.line, did, page})) : "";
    return `<div class="played" role="group" aria-label="What you played"><span class="eyebrow">You played</span>
      <div class="chips">${R.options(st.line, st.seat === st.n - 1).map((o) => `<button class="chip small${did === o ? " on" : ""}" aria-pressed="${did === o}" data-rec="did:${o}">${PLAYED[o]}</button>`).join("")}</div>
      ${say ? `<span class="hint">${say}</span>` : ""}</div>`;
  }

  /* ---------- state, events ---------- */

  /* Kept under a name of its own.  Page 8 keeps its choices under KEPT_8 and knows nothing of the kinds
     added since: a copy of it that runs later (the site gone back a page) must not write over these. */
  const KEPT = "menlo.six.v2", KEPT_8 = "menlo.six.v1";
  let tableSeen = null;                 // the choices as this window last read or wrote them: the store's own text
  function save() { const text = JSON.stringify(state); try { localStorage.setItem(KEPT, text); tableSeen = text; } catch (e) { /* a private window: nothing is kept */ } }
  function load() {
    try {
      const raw = localStorage.getItem(KEPT);
      tableSeen = raw;
      let s = JSON.parse(raw || "null");
      if (!s || typeof s !== "object") {
        /* nothing of this page's yet: what page 8 kept, where every player started as what is now Solid
           because nothing was known of them */
        s = JSON.parse(localStorage.getItem(KEPT_8) || "null");
        if (s && typeof s === "object" && s.kinds !== 2) { if (Array.isArray(s.prof)) s.prof = s.prof.map((p) => (p === "std" ? NOBODY : p)); s.drill = null; }
      }
      if (s && typeof s === "object") { delete s.kinds; state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), s, {chips: s.chips === 1 ? 1 : 0}); }
    } catch (e) { /* start afresh */ }
    if (state.drill && !(state.drill.score && state.drill.hand != null)) state.drill = null;
    normalize(state);
    /* a table kept by a page before 13, where every wheel started with 15 big blinds: six stacks that are still
       those 15 are the start of a game, and are counted as the start of the wheel that was chosen */
    if (state.chips !== 1) {
      if (state.n === 6 && !state.drill && state.stacks.every((v) => v === 15)) state.stacks = state.stacks.map(() => startStack(state.game));
      state.chips = 1;
    }
  }
  /* the bar carries the answer only while the answer is out of sight, and only when there is one to carry */
  function drawBar() { $("top").classList.toggle("away", away && !!$("mini").firstChild && !quickOn() && !rulesOn()); }
  /* the parts that follow the answer: drawn again whenever the solver has something new to say */
  function drawAnswer() {
    const st = state, drill = st.drill, open = !drill || drill.said != null;
    if (drill) $("inputs").innerHTML = drillHtml(st);
    /* while a game is recorded: the answer the page gave first in stays known when the hand goes on.  (Only in
       the window that is used: one that follows another may be between that one's two writes, with the new
       hand in the record and the earlier table still on the page.) */
    if (rec.cur && mine && !drill && st.line === "open") {
      const page = recAnswer(handIndex(st));
      const first = page ? {at: spotKey(st), page, game: st.game, stacks: st.stacks.slice(), kinds: st.prof.map((p, k) => (k === st.seat ? null : p))} : null;
      if (first && JSON.stringify(first) !== JSON.stringify(rec.cur.pending.open)) { rec.cur.pending.open = first; keepNow(); }
    }
    $("answer").innerHTML = open ? answerHtml(st) + playedHtml(st) : "";
    if (open && !drill && !asks(st)) steady(st);
    $("mini").innerHTML = miniHtml(st);
    drawBar();
    $("clock").innerHTML = drill ? "" : clockHtml(st);
    $("plan").innerHTML = drill ? "" : planHtml(st);
    $("chart").innerHTML = open ? chartHtml(st) : "";
    think();
  }
  /* The answer's box keeps its height while the answer is worked out.  What is under it (the row "You played",
     and on a phone every button of the page) would otherwise jump twice: up when the page starts to work,
     and down when the answer comes, a moment after the last tap and with the next tap on its way.  So a box
     that is being worked on is as high as the last answer of its kind was (with cards, without), and the
     answer that comes into it is no lower than the box it comes into.  What is remembered of an answer is
     its own height, not the height it was held to, so one long answer does not make every later box long.
     Heights are those of this window's width: after a turn of the phone nothing is known. */
  let boxes = {}, box = {key: "", min: 0};
  function steady(st) {
    const slab = $("answer").querySelector(".slab");
    if (!slab) return;
    const h = handIndex(st), kind = h == null ? "bare" : "hand", wide = window.innerWidth, ready = !!(ask && ask.ready);
    const key = askKey + "|" + h, known = boxes[kind];
    if (box.key !== key) box = {key, min: !ready && known && known.w === wide ? known.h : 0, w: wide};
    if (ready) boxes[kind] = {w: wide, h: slab.offsetHeight};          // measured before it is held to the box
    if (box.min && box.w === wide) slab.style.minHeight = box.min + "px";
  }
  /* A press is not drawn over.  A button that is drawn again between the press and its release is another
     button, and with a mouse the tap is then never counted; under a finger the row may have moved.  So while
     the mouse button or the finger is down nothing is drawn that the press did not ask for: the solver waits,
     and what else wants drawing (a stack that was typed just before the press, what another window wrote, an
     undo that runs out) is drawn when the tap has been counted.  A press that is held, or not let go in the
     page, counts as over after a moment. */
  const PRESS = 1500;
  let pressed = false, pressTimer = null, waits = [];
  const hold = (draw) => { if (!pressed) return false; if (!waits.includes(draw)) waits.push(draw); return true; };
  const flush = (draw) => { const i = waits.indexOf(draw); if (i >= 0) { waits.splice(i, 1); draw(); } };
  function release() { clearTimeout(pressTimer); pressed = false; const w = waits; waits = []; for (const draw of w) draw(); }
  const drawAll = () => render(), drawQuiet = () => render(false), drawOther = () => { if (catchUp()) render(false); };
  /* drawing: a part of the page is being put in place (a field that goes with the old one may speak up, and
     is not listened to); outside: the page is drawn for something the user did not do here; tableTaken: ...
     and its table was taken from the store, so that it is not the page that was looked at */
  let drawing = false, outside = false, tableTaken = false;
  /* A part of the page is drawn again: the field that had the keyboard there keeps it, a note that is being
     typed keeps its text and its caret, and so does a stack that is being typed when the page is drawn for
     something else. */
  function redraw(box, html) {
    const el = document.activeElement;
    let sel = null, typed = null;
    if (el && el !== document.body && box.contains(el)) {
      for (const a of el.attributes) if (a.name.startsWith("data-")) { sel = `${el.tagName.toLowerCase()}[${a.name}="${a.value.replace(/["\\]/g, "\\$&")}"]`; break; }
      if (sel && el.tagName === "INPUT") {
        if (el.type === "text") typed = {value: el.value, from: el.selectionStart, to: el.selectionEnd};
        else if (outside && !tableTaken && el.dataset.stack != null) typed = {value: el.value};
      }
    }
    drawing = true;
    try { box.innerHTML = html; } finally { drawing = false; }
    const again = sel ? box.querySelector(sel) : null;
    if (!again) return;
    if (typed && again.tagName === "INPUT" && again.type === el.type) {
      again.value = typed.value;
      if (typed.from != null) try { again.setSelectionRange(typed.from, typed.to); } catch (e) { /* no caret to set */ }
    }
    again.focus({preventScroll: true});
  }
  /* keep === false: the page is drawn for what another window did, or for time that passed, and the choices in
     the store are left as they are (they are the other window's now) */
  function render(keep) {
    outside = keep === false;
    normalize(state);
    /* the quick tab or the rules tab is on: the table view is out of sight, and nothing of it is drawn or
       worked out */
    const q = quickOn(), r = rulesOn();
    $("guide").classList.toggle("quicktab", q);
    $("guide").classList.toggle("rulestab", r);
    drawTabs();
    if (!q && $("quick").firstChild) $("quick").innerHTML = "";
    if (!r && $("rules").firstChild) $("rules").innerHTML = "";
    if (q || r) { drawTop(state); drawBar(); if (q) { quickThink(); redraw($("quick"), quickHtml(quick)); } else redraw($("rules"), rulesHtml()); outside = false; tableTaken = false; return; }
    think();
    drawTop(state);
    if (!state.drill) redraw($("inputs"), inputsHtml(state));
    if (!$("notes").innerHTML) $("notes").innerHTML = notesHtml();
    redraw($("rec"), recHtml(state));
    redraw($("games"), gamesHtml());
    drawAnswer();
    if (keep !== false) save();
    outside = false; tableTaken = false;
  }
  function apply(patch) {
    forget();
    /* the wheel sets the chips a game starts with (300 in x4 and x6, 500 in x8 to x20, 800 from x100): while
       all six players are at the table and every stack is still the starting stack of the wheel it had, the
       table is the start of the wheel that is chosen.  Stacks that were set by hand stay as they are, and so
       does a table with fewer players, which is no start of a game whatever its stacks (three players with
       15 big blinds each are a x4 game at 20/40). */
    if ("game" in patch && has(GAMES, patch.game) && state.n === 6 && state.stacks.every((v) => v === startStack(state.game))) {
      state.stacks = state.stacks.map(() => startStack(patch.game));
    }
    Object.assign(state, patch);
    if ("line" in patch && !("who" in patch)) state.who = [];
    if ("who" in patch) nameSeats(state);                // a choice that says who it was (the plan's rows)
    /* another seat of your own: what was said of the seats before you stays where it still holds; a line
       that would now be a question goes (the big blind's all-in was the page's own guess for that seat) */
    if ("seat" in patch && !("line" in patch)) { normalize(state); if (asks(state)) { state.line = "open"; state.who = []; } }
    render();
  }
  function forget() { if (undo) { undo = null; clearTimeout(undoTimer); } }
  function nextHand() {
    const n = state.n, move = (a) => a.map((_, k) => a[(k + 1) % n]);
    state.stacks = move(state.stacks); state.prof = move(state.prof);
    state.seat = (state.seat - 1 + n) % n;
    Object.assign(state, {r1: null, r2: null, suited: false, line: "open", who: [], named: null, edit: null});
  }
  /* A player is out: he is not in the hand on the page.  GGPoker moves the button to the next player still
     in, whoever went out, and the two players after it post the blinds (its hand histories; page 11 counted
     from the big blind, and was a seat behind whenever a blind went out).  So the button stays with the
     player who has it and the seats close up around it; where the player who is out has it himself (after
     Next hand: he went out as the small blind), it is the next player's.  The order that goes with the
     page: Next hand, then the x.  The x first is a seat off where the player who went out had the button.
     What was said of the hand stays with its players. */
  function removePlayer(k) {
    const n = state.n;
    if (n <= 2 || k === state.seat || !(k >= 0 && k < n)) return;
    const btn = n - 3, holder = k !== btn ? btn : (btn + 1) % n;
    const left = [];
    for (let i = 0; i < n; i++) if (i !== k) left.push(i);                  // the players still in, in the order of play
    const m = n - 1, turn = left.indexOf(holder) - (m === 2 ? 0 : m - 3);   // how far the order turns to seat the button
    const order = left.map((_, i) => left[((i + turn) % m + m) % m]);
    const told = state.line !== "open" && !asks(state), said = told && state.named === sig(state);
    const line = state.line, who = state.who.filter((i) => i !== k).map((i) => order.indexOf(i));
    state.seat = order.indexOf(state.seat);
    state.stacks = order.map((i) => state.stacks[i]); state.prof = order.map((i) => state.prof[i]);
    state.n = m; state.edit = null; state.named = null;
    /* a line that was the page's own guess goes with the seat it was guessed for */
    if (told) state.who = who; else { state.line = "open"; state.who = []; }
    normalize(state);
    /* What was said of the seats stays said only where every one of them is still a seat the line can mean.
       A player who now sits behind you cannot have moved in before you: the page drops him and puts its own
       guess in his place, and a guess is never your word.  The page then asks again. */
    const kept = state.who.length === who.length && who.every((i) => state.who.includes(i)) && (line !== "raise" || state.who[0] === who[0]);
    if (said && state.line === line && who.length && kept) state.named = sig(state);
  }
  function onClick(event) {
    const tab = event.target.closest("[data-tab],[data-q],[data-qrank],[data-qhand],[data-qact],[data-qgo],[data-rjump],[data-qwho],[data-qpad],[data-qstack],[data-qstep]");
    if (tab) { if (!tab.disabled && !doubled(event)) { flush(drawAll); quickClick(tab.dataset); } return; }
    const el = event.target.closest("[data-set],[data-rank],[data-act],[data-hand],[data-who],[data-caller],[data-prof],[data-less],[data-more],[data-out],[data-preset],[data-all],[data-say],[data-table],[data-spots],[data-rec]");
    if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.act === "top") { window.scrollTo({top: 0, behavior: "smooth"}); return; }
    if (doubled(event)) return;
    mine = true;
    /* this window was behind another: the tap was for a page that is gone, and the page as it is now is drawn */
    if (catchUp() === 2) { waits = waits.filter((w) => w !== drawAll); render(false); return; }
    /* a stack that was typed just before this tap was held back for it: the page is drawn for it first */
    flush(drawAll);
    if (d.rec) { tapAt(event); return recClick(d.rec); }
    /* any other tap: a deed that wanted a second tap is off, and the page is no longer the recorded hand */
    recUi.sure = null; recUi.copied = false; recUi.view = null;
    /* what happened was chosen by hand: the record says so, for as long as the page shows what was chosen (a
       line the page puts in its place, because the seat cannot have it, was not chosen) */
    const chose = !!rec.cur && (d.who != null || d.caller != null || (!!d.set && /"(line|who)"/.test(d.set)));
    const chosen = () => { const p = rec.cur && rec.cur.pending, s = sig(state); if (p && p.set !== s) { p.set = s; keepNow(); } };
    if (d.set) { const patch = JSON.parse(d.set); apply(patch); if (chose && (!("line" in patch) || state.line === patch.line)) chosen(); return; }
    if (d.act !== "undo") forget();
    if (d.rank != null) {
      const i = +d.rank;
      if (state.r1 == null || state.r2 != null) Object.assign(state, {r1: i, r2: null, suited: false}); else state.r2 = i;
    } else if (d.hand != null) {
      const h = +d.hand, row = Math.floor(h / 13), col = h % 13;
      Object.assign(state, {r1: Math.min(row, col), r2: Math.max(row, col), suited: row < col});
    } else if (d.who != null) {
      /* while the page asks, the seats it holds are its own guess: the first tap names the seat, and does
         not add one to the guess */
      const k = +d.who;
      if (state.line === "raise" || asks(state)) state.who = [k];
      else { const at = state.who.indexOf(k); if (at >= 0) { if (state.who.length > 1) state.who.splice(at, 1); } else state.who.push(k); }
      nameSeats(state);
    } else if (d.caller != null) {
      const k = +d.caller, at = state.who.indexOf(k), told = !asks(state);
      if (at > 0) state.who.splice(at, 1); else if (at < 0) state.who.push(k);
      if (told) nameSeats(state);            // the callers of a raiser who was named; a guessed raiser stays a guess
    } else if (d.prof != null) {
      const k = +d.prof; state.prof[k] = PROFILE_ORDER[(PROFILE_ORDER.indexOf(state.prof[k]) + 1) % PROFILE_ORDER.length];
    } else if (d.all != null) state.prof = state.prof.map(() => d.all);
    else if (d.less != null) state.stacks[+d.less] = Math.max(0.5, state.stacks[+d.less] - 1);
    else if (d.more != null) state.stacks[+d.more] = Math.min(300, state.stacks[+d.more] + 1);
    else if (d.out != null) removePlayer(+d.out);
    else if (d.preset != null) state.stacks[state.edit != null ? state.edit : state.seat] = +d.preset;
    else if (d.say != null) drillSay(d.say);
    else if (d.table != null) drillDeal(d.table);
    else if (d.spots != null) drillDeal(null, d.spots);
    else if (d.act) {
      if (d.act === "clear") Object.assign(state, {r1: null, r2: null, suited: false});
      else if (d.act === "next") { if (state.drill) drillDeal(); else goNext(); }
      else if (d.act === "deal") drillDeal();
      else if (d.act === "drill") { if (state.drill) { state.drill = null; Object.assign(state, {r1: null, r2: null, suited: false}); } else drillDeal(); }
      else if (d.act === "blinds-up") blindsStep(1);
      else if (d.act === "blinds-down") blindsStep(-1);
      else if (d.act === "fewer") { let k = -1; for (let j = 0; j < state.n; j++) if (j !== state.seat && (k < 0 || state.stacks[j] < state.stacks[k])) k = j; removePlayer(k); }
      else if (d.act === "more" && state.n < 6) { state.stacks.unshift(startStack(state.game)); state.prof.unshift(NOBODY); state.seat++; state.n++; state.who = []; state.named = null; state.edit = null; }
      else if (d.act === "reset") {
        undo = JSON.stringify(state); state = JSON.parse(JSON.stringify(DEFAULTS));
        /* a game that is being recorded keeps its wheel, and the table is that wheel's start; the hand's
           entry starts again, and what was known of the hand comes back with Undo */
        if (rec.cur) {
          state.game = JSON.parse(undo).game; state.stacks = state.stacks.map(() => startStack(state.game));
          undoHand = JSON.stringify(rec.cur.pending); rec.cur.pending = blank(); keepNow();
        } else undoHand = null;
        undoTimer = setTimeout(() => { undo = null; if (!hold(drawQuiet)) drawQuiet(); }, 8000);
      }
      else if (d.act === "undo" && undo) {
        state = JSON.parse(undo); undo = null; clearTimeout(undoTimer);
        if (rec.cur && undoHand) { rec.cur.pending = pendingOf(JSON.parse(undoHand)); keepNow(); }
      }
    }
    render();
    if (chose) chosen();
  }
  /* A stack that was typed is taken when its field is left or Enter is pressed: on the browser's word that it
     changed, and by what the field holds (a field that was drawn again under the typing holds the text, and
     the browser no longer knows that it changed).  Where a press on a button made the field lose the
     keyboard, the page is drawn when the tap is counted: drawn at once, the button would be gone. */
  function stackDone(el) {
    if (drawing) return;                // the field goes because the page is drawn again: its text goes on to the new one
    const k = +el.dataset.stack, v = parseFloat(el.value), fit = (x) => Math.min(300, Math.max(0.5, Math.round(x * 10) / 10));
    if (!(k < state.n)) return;
    if (!(v > 0) || fit(v) === state.stacks[k]) { if (el.isConnected && el.value !== String(state.stacks[k])) el.value = state.stacks[k]; return; }
    mine = true;
    if (catchUp() === 2) { render(false); return; }
    if (!(k < state.n)) return;
    state.stacks[k] = fit(v); recUi.view = null; forget();
    if (!hold(drawAll)) render();
  }
  function onChange(event) {
    const el = event.target;
    if (!el.dataset) return;
    if (el.dataset.stack != null) stackDone(el);
    /* a note is taken as it is typed, and the page is not drawn again for it: the tap that follows must land */
    else if (el.dataset.note != null) { mine = true; noteTyped(el, true); }
    else if (el.dataset.gnote != null) noteDone(el);
  }
  /* A kept game's note is taken when its field is left: on the browser's word that it changed, and by what
     the field holds when the keyboard leaves it.  A field that was drawn again under the typing holds the
     text, and the browser no longer knows that it changed. */
  function noteDone(el) {
    sync();
    const g = gameOf(el.dataset.gnote), text = el.value.slice(0, 200);
    if (g && (g.note || "") !== text) { g.note = text; g.edited = Math.max(Date.now(), g.ended || 0); if (clockBack()) rec.outAt = 0; keepGames(); keepNow(); }
  }
  const noteLeft = () => { const el = document.activeElement; if (el && el.dataset && el.dataset.gnote != null) noteDone(el); };
  function onKey(event) {
    /* a key held down on a button of the record, or on Next hand, is one key: it does not tap the button again
       and again */
    if (event.repeat && event.key === "Enter" && event.target.closest && event.target.closest('[data-rec],[data-act="next"]')) { event.preventDefault(); return; }
    /* Enter in a stack's field takes the stack, also where the browser no longer knows that it was typed */
    if (event.key === "Enter" && event.target.dataset && event.target.dataset.stack != null) { stackDone(event.target); return; }
    if (/^(INPUT|TEXTAREA)$/.test(event.target.tagName) || event.metaKey || event.ctrlKey || event.altKey || rulesOn() || (!quickOn() && (state.drill || recUi.form))) return;
    const k = event.key.toUpperCase(), i = RANKS.indexOf(k);
    if (!(k.length === 1 && (i >= 0 || k === "S" || k === "O" || k === "N")) && event.key !== "Backspace") return;
    if (k === "N" && event.repeat) return;                // a key held down is one key: it does not put hand after hand away
    if (quickOn()) {                                      // the same keys, for the quick tab's own hand and seat
      if (k.length === 1 && i >= 0) quickCard(i); else if (k === "S") quick.suited = true; else if (k === "O") quick.suited = false; else if (k === "N") quickNext();
      else Object.assign(quick, {r1: null, r2: null, suited: false});
      quickFix(quick); quickSave(); render();
      return;
    }
    mine = true;
    if (catchUp() === 2) { waits = waits.filter((w) => w !== drawAll); render(false); return; }
    flush(drawAll);
    if (k.length === 1 && i >= 0) { if (state.r1 == null || state.r2 != null) Object.assign(state, {r1: i, r2: null, suited: false}); else state.r2 = i; }
    else if (k === "S") state.suited = true;
    else if (k === "O") state.suited = false;
    else if (k === "N") goNext();
    else Object.assign(state, {r1: null, r2: null, suited: false});
    recUi.sure = null; recUi.view = null;
    forget();
    render();
  }

  /* ---------- the quick tab: a spot in a few taps ----------

     The view the page opens on.  It asks the least a play can be read from: your cards, what happened before
     you and who it was, your stack, and where they matter the stacks of the other players.  A spot the tables
     have (nobody in, one all-in or one raise to 2bb, every player with your stack) is read off six/quick.js at
     once: the coach's answers to all 169 hands at such tables, worked out beforehand
     (tools/build_spin6_quick.js).  Any other spot is solved in the page, by the coach, for the table the taps
     describe (six/spot.js makes that table and the question).  It keeps its choices under a name of its own
     and touches nothing of a game that was recorded. */

  const QK = window.SPIN6_QUICK || null;
  const SP = window.QuickSpot;
  const QUICK_KEPT = "menlo.six.quick.v1";
  const QUICK_LINES = [["open", "Nobody in"], ["allin", "All-in"], ["raise", "Raise"], ["limp", "Called"], ["mine", "I raised"]];
  const QUICK_KINDS = [[NOBODY, "Unknown"], ["std", "Folds for the prizes"], ["loose", "Calls a lot"]];
  const QUICK_KIND_HINT = {unknown: "as the players of your own games were counted", std: "it has shown that it folds near the money, good hands too", loose: "it has shown calls of an all-in with weak hands"};
  const QUICK_KIND_TAG = {unknown: "unknown table", std: "folding table", loose: "calling table"};
  const QUICK_SIZES = [2, 2.5, 3, 4];
  /* a raise of two fifths of the raiser's chips or more is his all-in: he does not fold after it */
  const commits = (size, stack) => size >= 0.4 * stack;
  const QOPT = {least: 2, most: 6, sizes: QUICK_SIZES, commits, stacks: QK ? QK.stacks : [], raise: QK ? QK.raiseTo : 2, raiseFrom: QK ? QK.raiseFrom : 4};
  /* on: the quick tab is the view; rules: the rules tab is.  Two words and not one name, so that a page before
     the rules tab, which reads "on" alone, opens on a view it has. */
  const QUICK_START = {on: !TABLE_VIEW, rules: false, game: "x4", n: 6, seat: 3, stack: 10, cover: null, more: false, line: "open", who: [], their: {}, rest: null, size: 2, pad: null, kind: NOBODY,
                       r1: null, r2: null, suited: false};
  /* The stack is one number for the table, the stack in play: yours, or the lower stack that can call.  cover
     says who has more chips than that, if anybody does by much.  more: each stack is said instead (the others'
     row), and the number is your own.
     A game starts with the wheel's stack (15bb in x4 and x6, 25bb in x8 to x20, 40bb from x100), and so does the
     tab.  fresh: nothing was said of a stack yet; while that is so, at a table of six, choosing a wheel sets
     your stack to that wheel's start. */
  const quickFresh = () => Object.assign(JSON.parse(JSON.stringify(QUICK_START)), {stack: startStack(QUICK_START.game), fresh: true});
  let quick = quickFresh();
  let qwhy = "";                       // the spot whose numbers were asked for: a spot the tables have is solved only then
  const view = () => (!QK ? "full" : quick.on ? "quick" : quick.rules ? "rules" : TABLE_VIEW ? "full" : "quick");
  const quickOn = () => view() === "quick";
  const rulesOn = () => view() === "rules";
  const qset = (patch) => ` data-q="${esc(JSON.stringify(patch))}"`;
  /* the choices as the tab can have them (six/spot.js: the first seat has nobody before it, the big blind
     always somebody; who it was is said by a tap, unless only one seat can be meant) */
  function quickFix(q) {
    if (!has(GAMES, q.game)) q.game = "x4";
    if (!Array.isArray(q.who)) q.who = Number.isInteger(q.from) ? [q.from] : [];       // a page before this one kept one seat, as "from"
    SP.fix(q, QOPT);
    q.from = q.who.length ? q.who[0] : null;                                             // ... and reads one
    q.more = !!q.more || SP.said(q);                                                     // a stack that was said shows
    if (q.more) q.cover = null;
    q.kind = q.kind === "std" || q.kind === "loose" ? q.kind : NOBODY;
    const rank = (r) => (Number.isInteger(r) && r >= 0 && r < 13 ? r : null);
    q.r1 = rank(q.r1); q.r2 = q.r1 == null ? null : rank(q.r2); q.suited = !!q.suited && q.r1 !== q.r2;
    q.on = !!q.on; q.rules = !q.on && !!q.rules;
    if (!TABLE_VIEW && !q.rules) q.on = true;
    /* a spot kept by the page before this one has no word for a fresh stack: with that page's first 10 big
       blinds and nothing else said, it follows the wheel once */
    const plain = q.n === 6 && q.rest == null && !Object.keys(q.their || {}).length;
    if (q.fresh == null && plain && q.stack === 10) { q.stack = startStack(q.game); q.fresh = true; }
    q.fresh = !!q.fresh && plain && q.stack === startStack(q.game);
    if (!q.more || !(q.pad === "rest" || (Number.isInteger(q.pad) && q.pad >= 0 && q.pad < q.n && q.pad !== q.seat))) q.pad = null;
    return q;
  }
  /* What a page before this one can change of a kept spot.  The one before the last keeps one seat ("from")
     and one stack, and knows nothing of who else is in or of the others' stacks: where those words are not
     the ones the mark was written with, that page wrote last, its word stands, and what was said of the
     others for the spot before goes.  The last one knows all of that but not who has more chips: where the
     spot is not the one this page wrote (own), that word goes. */
  const quickMark = (q) => [q.n, q.seat, q.line, q.from == null ? "" : q.from, q.stack].join("|");
  const quickOwn = (q) => [q.n, q.seat, q.line, Array.isArray(q.who) ? q.who.join(".") : "", q.stack, q.rest == null ? "" : q.rest,
                           Object.keys(q.their || {}).sort().map((k) => k + ":" + q.their[k]).join(",")].join("|");
  const quickTheirs = (kept) => {
    if (kept.own !== quickOwn(kept)) { kept.cover = null; kept.more = null; }
    if (kept.mark !== quickMark(kept)) { kept.who = null; kept.their = null; kept.rest = null; kept.size = null; kept.pad = null; }
    return kept;
  };
  function quickLoad() {
    try {
      const kept = JSON.parse(localStorage.getItem(QUICK_KEPT) || "null");
      if (kept && typeof kept === "object" && !Array.isArray(kept)) quick = Object.assign(quickFresh(), {who: null, fresh: null}, quickTheirs(kept));
    } catch (e) { quick = quickFresh(); }
    if (QK) quickFix(quick); else { quick.on = false; quick.rules = false; }
  }
  function quickSave() {
    quick.from = quick.who && quick.who.length ? quick.who[0] : null; quick.mark = quickMark(quick); quick.own = quickOwn(quick);
    try { localStorage.setItem(QUICK_KEPT, JSON.stringify(quick)); } catch (e) { /* a private window: nothing is kept */ }
  }

  /* --- the tables worked out beforehand --- */

  /* One table: {game, kind, n, line (open, allin, raise), seat, from, stack}, every player with that stack ->
     the play of each of the 169 hands, or null where there is no such table.  A small raise that commits the
     raiser is his all-in, and is read as one.  Heads-up the prizes are settled and there is one table for
     every wheel and every kind of player. */
  const quickTables = new Map();
  function readAt(o) {
    const line = o.line === "raise" && commits(QK.raiseTo, o.stack) ? "allin" : o.line;
    if (line !== "open" && o.from == null) return null;
    const two = o.n === 2, key = `${two ? "h" : QK.wheels[o.game]}|${two ? "any" : o.kind}|${o.n}|${line}|${o.seat}|${line === "open" ? "" : o.from}`;
    const at = (line === "raise" ? QK.stacks.filter((x) => x >= QK.raiseFrom) : QK.stacks).indexOf(o.stack), id = key + "@" + at;
    if (!quickTables.has(id)) {
      const text = at >= 0 && QK.t[key] && QK.t[key][at], codes = new Array(169);
      if (!text) return null;
      let i = 0;
      for (const m of text.matchAll(/([a-z])(\d*)/g)) for (let k = m[2] ? +m[2] : 1; k > 0; k--) codes[QK.order[i++]] = QK.letters[m[1]];
      quickTables.set(id, codes);
    }
    return quickTables.get(id);
  }
  /* the spot at a table of equal stacks: its line and the first seat it names */
  const flat = (q, over) => Object.assign({game: q.game, kind: q.kind, n: q.n, line: q.line, seat: q.seat, from: q.who.length ? q.who[0] : null, stack: q.stack}, over);
  /* a wheel that pays four places has no tables of its own (the tables read it as x20): its spots are solved */
  const ownTables = (q) => q.n === 2 || GAMES[q.game].prizes.length <= 3;
  /* the tables' answer to the spot as it stands, or null: it has to be solved */
  function quickRead(q) {
    const t = ownTables(q) ? SP.tabled(q, QOPT) : null;
    return t ? readAt(flat(q, {line: t.line, from: t.from})) : null;
  }
  const quickShare = (codes, of) => { let t = 0; for (let h = 0; h < 169; h++) if (of(codes[h])) t += weight(h); return t / 1326; };
  /* a set of hands in the usual words: "22+, A2s+, K8s+, QTs+, A7o+, KJo+" */
  function rangeWords(inside) {
    const parts = [];
    const runs = (flags, word) => {
      for (let a = 0; a < flags.length; a++) {
        if (!flags[a]) continue;
        let b = a;
        while (b + 1 < flags.length && flags[b + 1]) b++;
        parts.push(a === 0 ? (b === 0 ? word(0) : word(b) + "+") : a === b ? word(a) : word(a) + "-" + word(b));
        a = b;
      }
    };
    runs(Array.from({length: 13}, (_, r) => inside(r * 14)), (r) => RANKS[r] + RANKS[r]);
    for (const [mark, at] of [["s", (hi, lo) => hi * 13 + lo], ["o", (hi, lo) => lo * 13 + hi]]) {
      for (let hi = 0; hi < 12; hi++) runs(Array.from({length: 12 - hi}, (_, k) => inside(at(hi, hi + 1 + k))), (k) => RANKS[hi] + RANKS[hi + 1 + k] + mark);
    }
    return parts;
  }
  const QUICK_COVERS = [[null, "About the same"], ["they", "They do"], ["me", "I do"]];
  const QGROUPS = [["ALLIN", "All-in", "j"], ["RAISE_CALL", "Raise, call an all-in", "rc"], ["RAISE", "Raise", "r"], ["CALL", "Call", "c"], ["LIMP", "Call", "c"], ["CHECK", "Check", "k"]];

  /* --- a spot the tables do not have: solved in the page --- */

  /* what your own first raise is to in that seat: the coach's sizes */
  function quickRaise(q) {
    const st = SP.stacks(q);
    let behind = 0;
    for (let k = q.seat + 1; k < q.n; k++) behind = Math.max(behind, st[k]);
    const deep = Math.min(st[q.seat], behind) >= 25;
    return q.n > 2 && q.seat === q.n - 2 ? (deep ? 3 : 2.5) : deep ? 2.2 : 2;
  }
  /* The spot as a table the coach can be asked about: the stacks the taps describe, every other player of
     the kind that was tapped, the wheel's prizes.  (The shape is the table view's state, so that the same
     functions make the table, the question and the sentence under the answer.)  A raise that commits the
     raiser is asked as his all-in. */
  function quickState(q) {
    const stacks = SP.stacks(q), line = SP.lineOf(q, QOPT);
    return {game: q.game, n: q.n, seat: q.seat, stacks, prof: stacks.map(() => q.kind), line, who: line === "allin" ? q.who.slice().sort((a, b) => a - b) : q.who.slice(),
            size: line === "re_allin" ? quickRaise(q) : q.size};
  }
  const quickKey = (q) => [SP.key(q), q.game, q.n === 2 ? "any" : q.kind].join("|");
  /* is the spot solved in the page?  One the tables do not have, or one whose numbers were asked for */
  const quickSolves = (q) => !SP.asks(q) && (qwhy === quickKey(q) || !quickRead(q));
  let qask = null, qaskKey = "", qtimer = null;
  function quickThink() {
    if (!quickOn() || !quickSolves(quick)) return;
    const key = quickKey(quick);
    if (key !== qaskKey || !qask) { const st = quickState(quick); qaskKey = key; qask = tableOf(st).ask(queryOf(st)); }
    if (!qtimer && !qask.ready) qtimer = setTimeout(quickWork, 0);
  }
  function quickWork() {
    qtimer = null;
    if (pressed) { qtimer = setTimeout(quickWork, 30); return; }       // a press is not drawn over
    if (!qask || qask.ready || !quickOn() || !quickSolves(quick) || qaskKey !== quickKey(quick)) return;
    if (qask.step(SLICE)) quickDrawAnswer();
    else { const bar = $("qprogress"); if (bar) bar.style.width = Math.round(100 * qask.progress()) + "%"; qtimer = setTimeout(quickWork, 0); }
  }
  /* What the page has to say of the spot:
       {asking}                     who it was has not been said
       {working, progress}          it is being solved
       {none}                       there is nothing to decide
       {codes, table}               read off the tables (pending: its numbers are being worked out)
       {codes, out, ask, st, table} solved: the coach's answer, with its numbers */
  function quickAnswer(q) {
    if (SP.asks(q)) return {asking: true};
    const table = quickRead(q), solves = quickSolves(q), mine = solves && qask && qaskKey === quickKey(q) ? qask : null;
    if (mine && mine.ready) {
      const out = mine.answer();
      return out.none ? {none: out.none} : {codes: out.code, out, ask: mine, st: quickState(q), table: !!table};
    }
    if (table) return {codes: table, table: true, pending: solves};
    return {working: true, progress: mine ? mine.progress() : 0};
  }

  /* --- drawing --- */

  /* Under the stack.  One stack for the table: which stack that is, in the words of the spot, or what was
     taken for "more chips".  Each stack said: what to say next (by the measurement on real decisions the stack
     that moves the answer most is that of the player who is in; first in, the stacks behind you). */
  function stacksHint(q) {
    if (!q.more) {
      const up = SP.more(q.stack);
      if (q.cover === "they") return `Taken: you have ${q.stack}bb and the others about ${up}bb. The play is worked out for that.`;
      if (q.cover === "me") return `Taken: the others have ${q.stack}bb and you about ${up}bb. The play is worked out for that.`;
      const start = q.fresh ? `${esc(GAMES[q.game].label)} starts with ${startStack(q.game)}bb each. ` : "";
      return start + (q.line === "open" ? "Your stack, or the biggest stack still to act behind you if that is lower."
                    : q.line === "limp" ? "Your stack, or the biggest stack still in the hand if that is lower."
                    : "The stack of the player who is in, or yours if yours is lower.");
    }
    const nm = G.seatNames(q.n), unsaid = q.line === "open" ? [] : q.who.filter((k) => q.their[k] == null);
    if (unsaid.length) {
      const names = unsaid.map((k) => nm[k]).join(" and "), taken = q.rest != null ? `${q.rest}bb, as the others` : "your stack";
      return `${names} ${unsaid.length > 1 ? "are" : "is"} taken to have ${taken}. The stack of a player who is in counts most: if it is another, tap ${unsaid.length > 1 ? "them" : names} and say it.`;
    }
    if (!SP.level(q)) return "Worked out for these stacks. A player you have not tapped has " + (q.rest != null ? "the stack under All." : "yours.");
    return q.line === "open" ? "= is your stack. First in, the stacks behind you count most: if they are much smaller or bigger, tap All, or the player, and say so."
                             : "= is your stack. If a player behind you has much less or much more, tap that player and say so: the play is then worked out for those stacks.";
  }
  function quickSpot(q) {
    const nm = G.seatNames(q.n);
    const cover = q.more ? "" : q.cover === "they" ? ", they have more" : q.cover === "me" ? ", you have more" : "";
    return `${nm[q.seat]} of ${q.n} &middot; ${q.stack}bb${cover} &middot; ${esc(SP.before(q, nm))}`;
  }
  const quickTable = (q) => `${GAMES[q.game].label}${q.n === 2 ? " &middot; heads-up" : " &middot; " + QUICK_KIND_TAG[q.kind]}`;
  /* a hand's play at every stack of the tables, in a few words: "all-in with 8bb or less, fold with 10bb or more" */
  function quickByStack(q, h) {
    const runs = [];
    for (const x of QK.stacks) {
      const codes = readAt(flat(q, {stack: x}));
      if (!codes) continue;
      const verb = VERB[codes[h]], last = runs[runs.length - 1];
      if (last && last.verb === verb) last.to = x; else runs.push({verb, from: x, to: x});
    }
    if (!runs.length) return "";
    const low = runs[0].from, top = runs[runs.length - 1].to;
    if (runs.length === 1) return `${runs[0].verb.toLowerCase()} at every stack from ${low} to ${top}bb.`;
    return runs.map((r, i) => `${r.verb.toLowerCase()} with ${r.from === r.to ? r.from + "bb" : r.to === top ? r.from + "bb or more" : i === 0 ? `${r.to}bb or less` : `${r.from} to ${r.to}bb`}`).join(", ") + ".";
  }
  const WHO_ASK = {allin: "Who moved all-in?", raise: "Who raised?", limp: "Who called?", mine: "Who moved all-in?"};
  const WHO_WHY = {
    allin: "An all-in from the first seats is a far stronger hand than one from the small blind. If more players are in, tap them under Before you.",
    raise: "A raise from the first seats is a far stronger hand than one from the button. If players called it, tap them under Before you.",
    limp: "Tap every player who only called.",
    mine: "You raised first: tap the players behind you who moved all-in.",
  };
  function quickSlab(q) {
    const nm = G.seatNames(q.n), h = handIndex(q), a = quickAnswer(q), spot = quickSpot(q), table = quickTable(q);
    const head = (hand) => `<div class="spot"><span>${hand && h != null ? `<b>${esc(handName(h))}</b> &middot; ` : ""}${spot}</span><span>${table}</span></div>`;
    if (a.asking) {
      const verb = WHO_ASK[q.line], seats = SP.seats(q.line, q.n, q.seat).map((k) => `<button class="chip" data-qwho="${k}">${nm[k]}</button>`).join("");
      return `<div class="slab idle asking">${head(true)}<div class="row"><span class="verb">${verb}</span></div><div class="chips whom" role="group" aria-label="${verb}">${seats}</div>
        <div class="why">${WHO_WHY[q.line]}</div></div>`;
    }
    if (a.working) {
      return `<div class="slab idle working">${head(true)}<div class="row"><span class="verb">Working it out&hellip;</span></div>
        <div class="why">The tables do not have this spot. It is being solved for the stacks and the players you tapped.</div><div class="bar"><span id="qprogress" style="width:${Math.round(100 * a.progress)}%"></span></div></div>`;
    }
    if (a.none) return `<div class="slab idle">${head(false)}<div class="row"><span class="verb">Nothing to decide</span></div><div class="why">${esc(a.none)}</div></div>`;
    const codes = a.codes, out = a.out || null;
    if (h == null) {
      const share = quickShare(codes, (c) => c !== "FOLD" && c !== "CHECK"), does = q.line === "allin" || q.line === "mine" ? "call" : q.line === "raise" ? "go on" : "play";
      return `<div class="slab idle">${head(false)}
        <div class="row"><span class="verb">${q.r1 != null ? RANKS[q.r1] + " and&hellip;" : pct(share)}</span>${q.r1 != null ? "" : `<span class="size">of hands ${does}</span>`}</div>
        <div class="why">${share ? "The hands are in the chart." : "No hand goes in here."} Tap your hand there, or two ranks.</div></div>`;
    }
    const code = codes[h], cls = ATTACK.includes(code) ? "attack" : code === "FOLD" ? "fold" : "passive";
    const raiseTo = out && out.size ? out.size : quickRaise(q);
    const size = code === "RAISE" || code === "RAISE_CALL" ? `to ${raiseTo}bb` : code === "ALLIN" && q.line === "raise" && !SP.shoved(q, QOPT) ? "over the raise" : "";
    const tags = [];
    if (code === "RAISE_CALL") tags.push(q.line === "open" ? "call any all-in" : "call an all-in");
    if (out && out.close[h]) tags.push("close");
    const byTable = a.table ? `${esc(handName(h))} at equal stacks: ${quickByStack(q, h)}` : "";
    const small = out && SP.shoved(q, QOPT) ? ` A raise to ${q.size}bb is two fifths of that stack or more: it is read as an all-in.` : "";
    const why = out ? `${reason(a.st, out, h, a.ask.facts(h))}${small}${byTable ? " " + byTable : ""}`
                    : `${byTable.replace(" at equal stacks:", " here:")}${code === "RAISE" ? " Against an all-in behind you most of these raises fold: tap I raised, and who moved in, to see which." : ""}`;
    const more = out ? "" : a.pending ? `<p class="hint qnum">Working out the numbers&hellip;</p>` : `<button class="chip small qnum" data-qact="why">Why? The numbers</button>`;
    return `<div class="slab ${cls}">${head(true)}
      <div class="row"><span class="verb">${VERB[code]}</span>${size ? `<span class="size">${size}</span>` : ""}${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
      <div class="why">${why}</div>${more}</div>`;
  }
  /* a stack's buttons: one step less, the tables' stacks (and the stack itself where it is none of them), one step more */
  function stackPad(target, value) {
    const list = QK.stacks.slice(), t = JSON.stringify(target);
    if (value != null && !list.includes(value)) { list.push(value); list.sort((a, b) => a - b); }
    const chips = list.map((x) => `<button class="chip small${x === value ? " on" : ""}" aria-pressed="${x === value}" data-qstack='{"t":${t},"v":${x}}'>${x}</button>`).join("");
    return `<div class="presets qstacks"><button class="chip small qstep" data-qstep='{"t":${t},"by":-1}' aria-label="One step less">&minus;</button>${chips}<button class="chip small qstep" data-qstep='{"t":${t},"by":1}' aria-label="One step more">+</button></div>`;
  }
  function quickInputs(q) {
    const nm = G.seatNames(q.n), pair = q.r1 != null && q.r1 === q.r2, first = q.r1 == null || q.r2 != null;
    const slot = (r, next) => `<span class="slot${r != null ? " full" : ""}${next ? " next" : ""}">${r != null ? RANKS[r] : ""}</span>`;
    const keys = RANKS.split("").map((ch, i) => `<button class="key" data-qrank="${i}" aria-label="${ch}">${ch}</button>`).join("") +
                 '<button class="key back" data-qact="clear" aria-label="Clear the cards">Clear</button>';
    const chips = (items, on, key, cls) => items.map(([value, label, off]) =>
      `<button class="chip${cls ? " " + cls : ""}${value === on ? " on" : ""}" aria-pressed="${value === on}"${off ? " disabled" : ""}${qset({[key]: value})}>${esc(String(label))}</button>`).join("");
    const lines = QUICK_LINES.map(([id, label]) => [id, label, !SP.can(id, q.n, q.seat)]);
    const ok = SP.seats(q.line, q.n, q.seat);
    const WHO = {allin: "All-in", raise: "Raiser, callers", limp: "Called", mine: "All-in behind you"};
    const who = q.line !== "open" && ok.length > 1 ? `<div class="sub"><span class="eyebrow">${WHO[q.line]}</span><div class="chips qwho" role="group" aria-label="Who it was: tap every player who is in">${
      ok.map((k) => { const on = q.who.includes(k); return `<button class="chip small${on ? " on" : ""}" aria-pressed="${on}" data-qwho="${k}">${nm[k]}${on && q.line === "raise" ? `<i>${k === q.who[0] ? "raise" : "call"}</i>` : ""}</button>`; }).join("")}</div></div>` : "";
    const sized = q.line === "raise" && !SP.asks(q) ? `<div class="sub"><span class="eyebrow">Raised to</span><div class="chips qsizes">${chips(QUICK_SIZES.map((x) => [x, x === 4 ? "4bb+" : x + "bb"]), q.size, "size", "small")}</div></div>` : "";
    const small = SP.shoved(q, QOPT) ? `<p class="hint subhint">A raise to ${q.size}bb is two fifths of ${nm[q.who[0]]}'s chips or more: read as an all-in.</p>` : "";
    const hintLine = q.seat === 0 ? "you are first to act" : q.line === "allin" ? "tap every player who is all-in" : q.line === "raise" ? "the raiser first, then who called" : q.line === "limp" ? "tap every player who called"
                   : q.line === "mine" ? "tap who moved all-in behind you" : q.seat === q.n - 1 ? "if everybody folded there is nothing to decide" : "";
    /* the other players' stacks: all of them at once, or one player's own */
    const others = [];
    for (let k = 0; k < q.n; k++) if (k !== q.seat) others.push(k);
    const tag = (v) => (v == null ? "=" : v + "bb");
    const whose = (others.length > 1 ? `<button class="chip small${q.pad === "rest" ? " on" : ""}${q.rest != null ? " said" : ""}" aria-pressed="${q.pad === "rest"}" data-qpad="rest">All<i>${tag(q.rest)}</i></button>` : "") +
      others.map((k) => `<button class="chip small${q.pad === k ? " on" : ""}${q.their[k] != null ? " said" : ""}${q.who.includes(k) ? " inpot" : ""}" aria-pressed="${q.pad === k}" data-qpad="${k}">${nm[k]}<i>${tag(q.their[k])}</i></button>`).join("");
    const padOf = q.pad == null ? "" : `<div class="qpad"><div class="head"><span class="eyebrow">${q.pad === "rest" ? "Every other player" : nm[q.pad] + (q.who.includes(q.pad) ? ", " + SP.did(q, q.pad) : "")}</span>
        <button class="chip small${(q.pad === "rest" ? q.rest : q.their[q.pad]) == null ? " on" : ""}" data-qstack='{"t":${JSON.stringify(q.pad)},"v":null}'>${q.pad !== "rest" && q.rest != null ? "same as the others" : "same as yours"}</button></div>
        ${stackPad(q.pad, q.pad === "rest" ? q.rest : q.their[q.pad])}</div>`;
    return `<div class="card qin">
      <div class="field">
        <div class="head"><span class="eyebrow">Your cards</span><span class="hint">two ranks, or a hand in the chart</span></div>
        <div class="cardsrow">${slot(q.r1, first)}${slot(q.r2, !first)}
          <span class="suit" role="group" aria-label="Suited or offsuit"><button class="${q.suited && !pair ? "on" : ""}"${pair ? " disabled" : ""}${qset({suited: true})}>Suited</button><button class="${!q.suited && !pair ? "on" : ""}"${pair ? " disabled" : ""}${qset({suited: false})}>Offsuit</button></span>
          <button class="clear" data-qact="clear">Clear</button></div>
        <div class="keys">${keys}</div>
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Before you</span><span class="hint">${hintLine}</span></div>
        <div class="chips qlines">${chips(lines, q.line, "line")}</div>${who}${sized}${small}
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">${q.more ? "Your stack" : "Stack in play"}</span><span class="hint">${q.more ? "big blinds" : "yours, or the lower that can call"}</span></div>
        ${stackPad("me", q.stack)}
        ${q.more ? `<div class="head qothers"><span class="eyebrow">The others</span><span class="hint">tap one to say its stack</span></div>
        <div class="qwhose" role="group" aria-label="The other players' stacks: tap one to say it">${whose}</div>
        ${padOf}`
                 : `<div class="head qothers"><span class="eyebrow">Who has more chips?</span><span class="hint">only if far apart</span></div>
        <div class="chips qcovers" role="group" aria-label="Who has more chips than that stack">${chips(QUICK_COVERS, q.cover, "cover", "small")}</div>`}
        <p class="hint subhint">${stacksHint(q)}</p>
        <button class="chip small qmore" data-qact="${q.more ? "one" : "each"}">${q.more ? "Back to one stack" : "Say each stack instead"}</button>
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Your seat</span><span class="hint">Next hand moves it on</span></div>
        <div class="seats" style="grid-template-columns:repeat(${q.n},minmax(0,1fr))">${chips(nm.map((name, k) => [k, name]), q.seat, "seat")}</div>
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Players left</span><span class="hint">${q.n === 2 ? "heads-up" : q.n <= GAMES[q.game].prizes.length + 1 ? "one more out means a prize" : ""}</span></div>
        <div class="presets qn">${chips([2, 3, 4, 5, 6].map((x) => [x, x]), q.n, "n", "small")}</div>
      </div>
      ${q.n === 2 ? "" : `<div class="field">
        <div class="head"><span class="eyebrow">The table</span><span class="hint">${QUICK_KIND_HINT[q.kind]}</span></div>
        <div class="chips qkinds">${chips(QUICK_KINDS, q.kind, "kind", "small")}</div>
      </div>`}
      <div class="field game">
        <div class="head"><span class="eyebrow">The wheel</span><span class="hint">${q.n === 2 ? "heads-up it changes nothing" : `pays ${prizeWords(GAMES[q.game].prizes)} buy-ins`}</span></div>
        <div class="chips">${chips(Object.keys(GAMES).map((k) => [k, GAMES[k].label]), q.game, "game")}</div>
      </div>
    </div>`;
  }
  function quickChart(q) {
    const a = quickAnswer(q);
    if (!a.codes) return "";
    const codes = a.codes, out = a.out || null, me = handIndex(q), nm = G.seatNames(q.n);
    let cells = "";
    for (let h = 0; h < 169; h++) {
      const band = me == null && q.r1 != null && (Math.floor(h / 13) === q.r1 || h % 13 === q.r1), close = !!out && !!out.close[h];
      cells += `<button class="cell ${KIND[codes[h]]}${close ? " close" : ""}${h === me ? " me" : ""}${band ? " band" : ""}" data-qhand="${h}" aria-label="${handName(h)}: ${LEGEND[codes[h]]}${close ? ", close" : ""}">${handName(h).slice(0, 2)}</button>`;
    }
    const raiseTo = out && out.size ? out.size : quickRaise(q);
    const seen = new Set(), groups = [];
    for (const [code, label, kind] of QGROUPS) {
      const share = quickShare(codes, (c) => c === code);
      if (!share || seen.has(code)) continue;
      seen.add(code);
      groups.push({label: code === "RAISE" || code === "RAISE_CALL" ? label.replace("Raise", `Raise to ${raiseTo}bb`) : label, kind, share, words: rangeWords((h) => codes[h] === code)});
    }
    const fold = quickShare(codes, (c) => c === "FOLD");
    const legend = groups.map((g) => `<span><i class="${g.kind}"></i>${g.label} ${pct(g.share)}</span>`).join("") + (fold ? `<span><i class="f"></i>Fold ${pct(fold)}</span>` : "");
    const words = groups.length ? groups.map((g) => `<p class="qwords"><b>${g.label}</b> ${g.share > 0.999 ? "any two cards" : esc(g.words.join(", "))}</p>`).join("") : '<p class="qwords">Every hand folds here.</p>';
    const st = SP.stacks(q), stacksText = st.map((x, k) => `${nm[k]} ${x}`).join(", ");
    const taken = !q.more && q.cover ? " (more chips taken as twice the stack)" : "";
    const foot = out ? `Solved in the page for this table${taken}: ${esc(stacksText)} big blinds. A cut corner marks a close hand.`
                     : `Read off tables in which every player has ${q.stack}bb. If the stacks at your table are far apart, say who has more chips: the spot is then solved for that.`;
    return `<div class="card chart qgrid">
      <div class="head"><span class="title">${quickSpot(q)}</span></div>
      <div class="legend">${legend}</div>${words}
      <div class="grid" role="group" aria-label="All 169 hands">${cells}</div>
      <div class="foot"><p class="hint">Suited hands above the diagonal, offsuit below. ${foot}</p></div>
    </div>`;
  }
  /* how wide the spot is played from every seat (or against every seat) at every stack, at equal stacks: the
     rule of thumb in one look */
  function quickWidths(q) {
    if (!["open", "allin", "raise"].includes(q.line)) return "";
    const nm = G.seatNames(q.n), line = q.line, rows = [];
    const list = line === "open" ? nm.map((_, k) => k).filter((k) => k < q.n - 1) : nm.map((_, k) => k).filter((k) => k < q.seat);
    if (!list.length) return "";
    const here = SP.level(q) && q.who.length <= 1;                  // the spot as it stands is one of this table's cells
    for (const k of list) {
      const over = line === "open" ? {seat: k, from: null} : {from: k}, on = here && (line === "open" ? k === q.seat : k === q.who[0]);
      const tds = QK.stacks.map((x) => {
        const codes = readAt(flat(q, Object.assign({stack: x}, over))), sh = codes ? quickShare(codes, (c) => c !== "FOLD") : 0, heat = sh <= 0 ? 0 : sh < 0.1 ? 1 : sh < 0.2 ? 2 : sh < 0.35 ? 3 : sh < 0.5 ? 4 : sh < 0.75 ? 5 : 6;
        const go = Object.assign({stack: x, their: {}, rest: null, cover: null, more: false, size: QK.raiseTo}, line === "open" ? {seat: k} : {who: [k]});
        return `<td><button class="h${heat}${on && x === q.stack ? " me" : ""}"${qset(go)} aria-label="${nm[k]}, ${x}bb: ${pct(sh)} of hands">${Math.round(100 * sh)}</button></td>`;
      }).join("");
      rows.push(`<tr><th scope="row">${nm[k]}</th>${tds}</tr>`);
    }
    const title = line === "open" ? "How wide, by seat and stack" : line === "allin" ? `${nm[q.seat]}: how wide a call, by who moved all-in` : `${nm[q.seat]}: how wide against a raise, by who raised`;
    return `<div class="card qmat"><span class="eyebrow">${title}</span>
      <table class="qm"><thead><tr><th></th>${QK.stacks.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>
      <p class="hint">Hands in 100 that ${line === "open" ? "move in or raise" : line === "allin" ? "call" : "move in or call"} when every player has the stack of the column (big blinds)${line === "open" ? "" : " and one player is in"}.${
        ownTables(q) ? "" : " A wheel that pays four places is read here as x20."} Tap a number to see its hands.</p></div>`;
  }
  /* what saying the stacks is worth: the measurement on the player's own games (the playbook, "The quick tab") */
  const QUICK_NOTE = "A spot with one stack for the table and at most one player in is read off tables made beforehand; any other is worked out in the page. " +
    "What the stacks are worth was measured on 928 decisions of 53 real games, set beside the answer for every real stack: with the stack in play alone the chart gave up 4.0% of a buy-in a game, " +
    "with one word for who has more chips 2.3%, with each player's stack said 1.2% or less. A study aid, like the rest of the page.";
  function quickRules() {
    return `<div class="card qrules"><span class="eyebrow">Rules of thumb</span>
      <ol>
        <li><b>Nobody in, 12 big blinds or less: all-in or fold.</b> No call, and no small raise (queens or better and ace-king may raise small with 12). From 13 the best hands raise small and the rest of the range still moves in.</li>
        <li><b>The fewer players behind you, the more hands.</b> The table of numbers has every seat and stack. Learn the button's row and the small blind's first.</li>
        <li><b>A call needs a far better hand than an all-in of your own.</b> Against an all-in from the first seats with 10 big blinds: in the big blind sevens or better and ace-jack or better; on the button nines or better and ace-queen or better, in the seats before it a touch less; in the small blind eights and ace-jack suited as well. With 15: nines and ace-queen in the big blind, tens and ace-king before the blinds, and ace-queen suited as well in the small blind. A small ace, a king or a small pair folds. Against two all-ins: jacks or better, and in the blinds tens and ace-king suited as well; ace-jack folds.</li>
        <li><b>A raise before you: all-in only with a hand that wins when it is called</b>, about sevens or better, ace-ten suited or better and ace-queen with 12 big blinds. In 52 real games a raiser called such an all-in about every second time. Queen-nine and king-ten offsuit are folds; queen-jack offsuit goes in only from the small blind against the button's raise.</li>
        <li><b>Stacks far apart change the play: say who has more.</b> When you cover the players who can still call, far more hands go in first, and a short all-in into your big blind is a call with most hands. When you are the short stack and they cover you, move in far wider than with equal stacks: they call no more for it, and the blinds eat your stack while you wait. A much shorter player who is not in the pot makes every call worse: when that player goes out, you are paid for having folded. Under the stack, tap who has more chips.</li>
        <li><b>One player from the money</b> the calls get tighter still. In the small blind move in on the big blind with most hands. On the button wait when the stacks are about equal: a blind who is out if he loses does not fold his best hands, and when you fold the blinds may knock each other out. When the others cover you it is the other way (rule 5).</li>
        <li><b>Heads-up</b> both players have a prize and it is chips again: wide all-ins from the button, wide calls in the big blind.</li>
      </ol>
      <p class="hint">${QUICK_NOTE}</p></div>`;
  }
  function quickHtml(q) {
    /* The table of widths is in the left column: in a wide window that column scrolls with the page while the
       answer and the chart stay in sight, so a tap on a number shows its hands at once.  On a phone the parts
       come in the order of their classes (answer, choices, chart, widths, rules), wherever they are here. */
    return `<div class="cols"><div class="col left">${quickInputs(q)}${quickWidths(q)}${quickRules()}</div>
      <div class="col right"><div class="qans" id="qans" aria-live="polite">${quickSlab(q)}</div><div class="qchart" id="qchart">${quickChart(q)}</div></div></div>`;
  }
  /* the answer came while the page stood: the answer and its chart are drawn again, and nothing else */
  function quickDrawAnswer() {
    const a = $("qans"), c = $("qchart");
    if (!a || !c || !quickOn()) return;
    a.innerHTML = quickSlab(quick); c.innerHTML = quickChart(quick);
  }
  let tabsDrawn = null;
  function drawTabs() {
    const v = view();
    const tab = (id, name, says) => `<button class="tab${v === id ? " on" : ""}" role="tab" aria-selected="${v === id}" data-tab="${id}"><b>${name}</b><span>${says}</span></button>`;
    /* what is in <i> goes in a narrow window, where the tabs leave a line a dozen letters */
    const html = QK ? (TABLE_VIEW ? tab("full", "Table", "every stack<i>, solved</i>") : "") + tab("quick", "Quick", "your spot<i>, the play</i>") +
                      tab("rules", "Rules", RV ? "<i>and </i>your mistakes" : "eight short rules") : "";
    if (html !== tabsDrawn) { $("tabs").innerHTML = html; tabsDrawn = html; }
  }
  function quickNext() {
    SP.next(quick);
    Object.assign(quick, {r1: null, r2: null, suited: false, pad: null});
  }
  const quickCard = (i) => { if (quick.r1 == null || quick.r2 != null) Object.assign(quick, {r1: i, r2: null, suited: false}); else quick.r2 = i; };
  function quickClick(d) {
    if (d.rjump) { const to = $(d.rjump); if (to) to.scrollIntoView({block: "start"}); return; }      // a place on the rules tab: nothing changes
    if (d.tab) {
      quick.on = d.tab === "quick"; quick.rules = d.tab === "rules";
      /* back at the table: it may have been written by another window meanwhile */
      if (d.tab === "full") { mine = true; catchUp(); }
    } else if (d.qgo) {
      /* a line of hands on the rules tab: the quick tab at that very spot, with no cards, from its top */
      const to = JSON.parse(d.qgo);
      quick = Object.assign({}, quick, to, {on: true, rules: false, who: to.from == null ? [] : [to.from], their: {}, rest: null, cover: null, more: false, size: QK.raiseTo, pad: null, r1: null, r2: null, suited: false, fresh: false});
      window.scrollTo(0, 0);
    } else if (d.q) {
      const patch = JSON.parse(d.q), was = quick.n;
      /* another line or another seat of your own: who was in the pot is no longer said */
      if (("line" in patch && patch.line !== quick.line) || ("seat" in patch && patch.seat !== quick.seat && !("who" in patch))) { quick.who = []; quick.pad = null; }
      if ("seat" in patch && patch.seat !== quick.seat) delete quick.their[patch.seat];
      /* another wheel while no stack was said: the game starts with that wheel's stack */
      const follows = quick.fresh && was === 6 && "game" in patch && has(GAMES, patch.game) && !("stack" in patch);
      Object.assign(quick, patch);
      if (follows) quick.stack = startStack(quick.game); else if ("stack" in patch) quick.fresh = false;
      /* a player fewer: the seats keep their names (the first ones go), and with other players at the table
         the stacks that were said belong to nobody */
      if ("n" in patch && patch.n !== was) {
        quick.n = Math.min(6, Math.max(2, quick.n | 0)); quick.seat = Math.max(0, quick.seat + quick.n - was);
        Object.assign(quick, {line: "open", who: [], their: {}, pad: null});
      }
    } else if (d.qwho != null) {
      const k = +d.qwho, had = quick.who.includes(k);
      SP.toggle(quick, k);
      /* where each stack is said, that of a player who is in is the next thing to say */
      quick.pad = !quick.more ? null : quick.who.includes(k) ? k : had && quick.pad === k ? null : quick.pad;
    } else if (d.qpad != null) { const t = d.qpad === "rest" ? "rest" : +d.qpad; quick.pad = quick.pad === t ? null : t; }
    else if (d.qstack != null || d.qstep != null) {
      const o = JSON.parse(d.qstack != null ? d.qstack : d.qstep), t = o.t;
      const now = t === "me" ? quick.stack : t === "rest" ? (quick.rest != null ? quick.rest : quick.stack) : SP.stackOf(quick, t);
      const v = d.qstack != null ? o.v : SP.step(now, o.by);
      if (t === "me") { if (v != null) quick.stack = v; }
      else if (t === "rest") quick.rest = v;
      else if (v == null) delete quick.their[t]; else quick.their[t] = v;
      quick.fresh = false;                                                                // a stack was said
    } else if (d.qrank != null) quickCard(+d.qrank);
    else if (d.qhand != null) { const h = +d.qhand, row = Math.floor(h / 13), col = h % 13; Object.assign(quick, {r1: Math.min(row, col), r2: Math.max(row, col), suited: row < col}); }
    else if (d.qact === "next") quickNext();
    else if (d.qact === "clear") Object.assign(quick, {r1: null, r2: null, suited: false});
    else if (d.qact === "reset") quick = Object.assign(quickFresh(), {on: true});
    else if (d.qact === "why") { quickFix(quick); qwhy = quickKey(quick); }
    else if (d.qact === "each") Object.assign(quick, {more: true, cover: null});
    else if (d.qact === "one") Object.assign(quick, {more: false, their: {}, rest: null, pad: null});
    else return;
    quickFix(quick);
    quickSave();
    render();
  }

  /* ---------- the rules tab: short rules, and what the reviews of your own games found ----------

     A third view, to read and not to tap.  The rules are few and each has its hands beside it; no hand is
     written here by hand: every line of hands is read off the quick tab's tables (six/quick.js) at one table,
     the one a game is mostly played at: an x4 game, players of whom nothing is known, 10 big blinds in play.
     So a line cannot say another thing than the quick tab's chart for the same spot, and a tap on it opens
     that chart.  What is said in words beside the hands (two all-ins, which the tables do not hold; what
     gets wider or tighter) is held against the coach by the page's check.

     Under the rules, the mistakes: six/review.js, written after each review of the hand histories.  The page
     shows what that file says; without the file the tab has the rules alone. */

  const RV = window.SPIN6_REVIEW || null;
  const RULES_AT = {game: "x4", kind: NOBODY, stack: 10};
  const ruleSpot = (n, seat, line, from) => ({game: RULES_AT.game, kind: RULES_AT.kind, stack: RULES_AT.stack, n, seat, line: line || "open", from: from == null ? null : from});
  /* the hands of a line as they are learnt: the pairs, then what goes with an ace, a king, a queen, a jack,
     then the rest; "any" where every hand of the kind is in */
  const HAND_GROUPS = [["Pairs", null], ["Aces", "A"], ["Kings", "K"], ["Queens", "Q"], ["Jacks", "J"], ["Lower", ""]];
  function handGroups(parts) {
    const by = new Map();
    for (const part of parts) {
      const name = part[0] === part[1] ? "Pairs" : (HAND_GROUPS.find((g) => g[1] === part[0]) || HAND_GROUPS[5])[0];
      if (!by.has(name)) by.set(name, []);
      by.get(name).push(part);
    }
    return HAND_GROUPS.filter(([name]) => by.has(name)).map(([name, hi]) => {
      const list = by.get(name), all = hi === null ? list[0] === "22+" : !!hi && list.includes(hi + "2s+") && list.includes(hi + "2o+");
      return {name, all, list};
    });
  }
  const ruleIn = (q) => (q.line === "raise" ? (c) => c === "ALLIN" : (c) => c !== "FOLD");      // over a raise the line is the all-ins
  function ruleRow(label, q) {
    const codes = readAt(q);
    if (!codes) return "";
    const of = ruleIn(q), words = rangeWords((h) => of(codes[h])), share = quickShare(codes, of);
    const groups = handGroups(words).map((g) => `<span class="grp"><em>${g.name}</em> ${g.all ? "any" : esc(g.list.join(", "))}</span>`).join("");
    return `<button class="rrow" data-qgo="${esc(JSON.stringify(q))}" data-hands="${esc(words.join(", "))}" aria-label="${esc(label)}: ${pct(share)} of hands. Open it in Quick"><b>${esc(label)}</b><span class="hd">${groups || "no hand"}</span><i>${pct(share)}</i></button>`;
  }
  const RULE_COUNT = ["", "", "two", "three", "four", "five", "six"];
  function rulesList() {
    const S = ruleSpot, row = ruleRow;
    const wide = (n) => Math.round(100 * quickShare(readAt(S(n, n - 3)), (c) => c !== "FOLD"));
    return [
      {t: "12 big blinds or less: all-in or fold",
       parts: [["Nobody in before you: no call and no small raise. From 12, queens or better and ace-king raise small; from 13 more hands do, and Quick shows which."]]},
      {t: "The later your seat, the more hands go all-in",
       parts: [["Nobody in before you, six players:", [row("UTG", S(6, 0)), row("HJ", S(6, 1)), row("CO", S(6, 2)), row("BTN", S(6, 3)), row("SB", S(6, 4))]],
               ["With 5 big blinds or less far more hands go in, with 12 fewer. The first seats are tight because every player behind can wake up with a hand he does not fold."]]},
      {t: "To call an all-in you need a much better hand",
       parts: [["You are in the big blind. The all-in came from:", [row("UTG", S(6, 5, "allin", 0)), row("BTN", S(6, 5, "allin", 3)), row("SB", S(6, 5, "allin", 4))]],
               ["You are on the button. The all-in came from:", [row("UTG", S(6, 3, "allin", 0))]],
               ["In a seat before the button, fold ace-queen offsuit as well. Against the first seats a weak ace, a king or a small pair folds. With 5 big blinds or less the big blind calls far more: the price is good."]]},
      {t: "Two all-ins before you: jacks or better, a little more in the blinds",
       parts: [["On the button or before it: jacks or better and nothing else. In the small blind tens and ace-king suited call as well. In the big blind also ace-king offsuit with 10 big blinds or less, and nines and ace-queen suited when both all-ins came from the cutoff or later. Ace-jack always folds. With four players left about queens or better; with three, kings or better."]]},
      {t: "A raise before you: all-in or fold",
       parts: [["Outside the big blind, never just call. You are on the button. The raise came from:", [row("UTG", S(6, 3, "raise", 0)), row("CO", S(6, 3, "raise", 2))]],
               ["You are in the small blind. The raise came from:", [row("BTN", S(6, 4, "raise", 3))]],
               [`${RV && RV.raiser ? `In your ${RV.games | 0} games the raiser called ${RV.raiser.called | 0} of the ${RV.raiser.of | 0} all-ins that went in over a raise` : "A raiser often calls an all-in over the raise"}, so the hand has to win when it is called. Q9o and KTo fold; QJo goes in only from the small blind against the button's raise. In the big blind a small raise can also be called at a good price: Quick shows the hands.`]]},
      {t: "One more out means a prize: call less, wait on the button",
       parts: [["Three players left in x4, x6 and x8. Nobody in before you:", [row("BTN", S(3, 0)), row("SB", S(3, 1))]],
               ["You are in the big blind. The all-in came from:", [row("BTN", S(3, 2, "allin", 0)), row("SB", S(3, 2, "allin", 1))]],
               [`The button's first all-in with 10 big blinds, in hands out of 100: ${[6, 5, 4, 3].map((n) => `${RULE_COUNT[n]} players ${wide(n)}`).join(", ")}. A blind who is out if he loses does not fold his best hands, and when you fold the blinds may knock each other out. The small blind is the other way: the big blind folds most hands, so move in on it. A table that has shown it folds near the money lets far more through from the button: set Quick to Folds for the prizes. In x10 and x20, which pay three places, this step comes with four left.`]]},
      {t: "Heads-up it is chips again: play wide",
       parts: [["Both of you have a prize. You are the button and small blind, first to act:", [row("SB", S(2, 0))]],
               ["You are in the big blind and the button is all-in:", [row("BB", S(2, 1, "allin", 0))]]]},
      {t: "Stacks far apart change the answer",
       parts: [["The lines above are for players who all have the same chips. With stacks far apart the play moves, and by a lot."],
               ["<b>You cover the players who can still call.</b> Far more hands go in first: losing the pot does not put you out, and they risk their place. The small blind of four with 17 big blinds against stacks of 9, 7 and 5 moves in with 8 hands in 10; with 10 big blinds each, with 6 in 10."],
               ["<b>You are the short stack and the players behind cover you.</b> They call you no more often for it: a player who is not out when he loses calls like a careful one, and the blinds eat your stack while you wait. On the button with three or four left and 3 to 5 big blinds, about half your hands go in, or more. With more chips it turns on the blinds' own stacks: the button of three with 6 big blinds moves in with 27 hands in 100 against 12 and 12, and with 48 against 12 and 18."],
               ["<b>A much shorter stack moves all-in and you cover.</b> The price decides, not the lines of rule 3. In the big blind call an all-in of 2 big blinds with any two cards, and one of 3 with seven hands in ten or more."],
               ["<b>A much shorter player who is not in the hand.</b> Fold more, and let that player go out first."],
               ["In Quick, tap who has more chips, under the stack: the play is then worked out with that player on twice the stack. Where one stack is far more than twice another, or a much shorter player is not in the hand, say each stack."]]},
    ];
  }
  function rulesHtml() {
    const list = rulesList();
    const rules = list.map((r, i) => `<div class="rule" id="rule-${i + 1}"><span class="no" aria-hidden="true">${i + 1}</span><div><h3>${r.t}</h3>${
      r.parts.map(([text, rows]) => `<p${rows ? ' class="lead"' : ""}>${text}</p>${rows ? rows.join("") : ""}`).join("")}</div></div>`).join("");
    const card = `<div class="card rules" id="rules-card"><h2>The rules</h2>
      <p class="hint">For x4 and x6 games (x6 about the same) at a table you know nothing about, every player with about 10 big blinds. A line of hands opens in Quick with a tap: every stack is there, and the other players' stacks can be said.</p>
      ${rules}
      <p class="hint rkey"><b>77+</b> sevens or better &middot; <b>A9s+</b> ace-nine suited or better &middot; <b>A5o+</b> ace-five offsuit or better &middot; the number on the right: hands out of 100. Read off this page's own tables: a study aid, like the rest.</p></div>`;
    /* the whole tab in a dozen lines, each a way to its place: in a narrow window, where the rest is a long way down */
    const line = (to, no, text, tag, sub) => `<li><button data-rjump="${to}"><span class="no" aria-hidden="true">${no}</span><span>${text}${sub ? `<small>${sub}</small>` : ""}</span>${tag ? `<i>${tag}</i>` : ""}</button></li>`;
    const short = `<div class="card rshort"><span class="eyebrow">The rules in short</span><ol class="rtoc">${list.map((r, i) => line(`rule-${i + 1}`, i + 1, r.t)).join("")}</ol>${
      RV ? `<span class="eyebrow">Your mistakes in short</span><ol class="rtoc leaks">${RV.mistakes.map((m, i) => line(`leak-${i + 1}`, i + 1, esc(m.title), esc(m.tag), m.short ? esc(m.short) : "")).join("")}</ol>` : ""}</div>`;
    if (!RV) return `${short}<div class="rcols one">${card}</div>`;
    const leaks = RV.mistakes.map((m, i) => `<div class="leak ${esc(m.level)}" id="leak-${i + 1}"><span class="tag">${esc(m.tag)}</span><h3><span class="no" aria-hidden="true">${i + 1}</span>${esc(m.title)}</h3>
      <div class="lhands" aria-label="Hands it happened with">${m.hands.map((h) => `<span>${esc(h)}</span>`).join("")}</div>
      <p>${esc(m.seen)}</p><p class="cost">${esc(m.cost)}</p>
      <p class="fix"><b>Do this</b>${esc(m.fix)}</p>
      <div class="lmore"><button class="chip small" data-rjump="rule-${m.rule | 0}">Rule ${m.rule | 0}</button>${m.train && TABLE_VIEW ? `<span class="hint">Train it: Table, Drill, Spots: ${esc(m.train)}</span>` : ""}</div></div>`).join("");
    const found = `<div class="card leaks" id="leaks-card"><h2>Your mistakes</h2>
      <p class="hint">${RV.games} games &middot; ${RV.decisions} decisions &middot; ${RV.same} of them the guide's play. The rest gave up about ${Math.round(RV.lost)}% of a buy-in a game by the guide's numbers (${RV.lostFolding}% if your tables fold near the money). Most of it is the first three.</p>
      ${leaks}
      <div class="good"><h3>What you do right</h3><ul>${RV.right.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
      <p class="hint">${esc(RV.note)}</p></div>`;
    return `${short}<div class="rcols">${card}${found}</div>`;
  }

  function boot() {
    E = window.Spin6.create(window.SPIN6_EQ, window.SPIN6_THREE);
    C = G.create(E);
    load();
    loadRec();
    quickLoad();
    /* games the store would not take when they ended: there may be room now */
    if (rec.late.length) keepGames(); else if (lateKept) keepNow();
    oweAgain();
    if (rec.cur) state.drill = null;              // a game that is being recorded has the table
    const root = $("guide");
    /* The bar at the top stays in the window while the page scrolls: Reset and Next hand are always one tap
       away.  While the answer is out of sight the bar shows it in one line where the name was. */
    root.innerHTML = `<header class="top" id="top"><div class="brand">${MARK}<span class="word">Menlo<b>.bet</b></span><span class="sub">Spin &amp; Gold 6-max</span></div>
        <div id="mini" aria-hidden="true"></div>
        <div class="tools"><button class="reset drillbtn" id="btn-drill" data-act="drill"></button><button class="reset" id="btn-reset" data-act="reset"></button><button class="next" id="btn-next" data-act="next"></button></div></header>
      ${HYPER ? `<nav class="twogames" aria-label="The two games of the guide"><span class="on" aria-current="page">Spin &amp; Gold 6-max</span><a href="${HYPER}">Daily Hyper</a></nav>` : ""}
      <nav class="tabs" id="tabs" role="tablist" aria-label="The three views"></nav>
      <section id="quick" aria-label="The quick tab"></section>
      <section id="rules" aria-label="The rules tab"></section>
      <section id="rec" aria-label="The game being recorded"></section>
      <div class="cols">
        <div class="col left"><section id="inputs" aria-label="The spot"></section><section id="games" aria-label="Recorded games"></section><section id="notes"></section></div>
        <div class="col right"><section id="answer" aria-live="polite" aria-label="The answer"></section><section id="clock"></section><section id="plan"></section><section id="chart"></section></div>
      </div>
      <p class="foot">Menlo.bet quick guide &middot; Spin &amp; Gold 6-max &middot; a study aid &middot; page ${PAGE}${CLASSIC ? `<br><a href="${CLASSIC}">Tournaments and three-player spins: the earlier guide</a>` : ""}</p>`;
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", (e) => { mine = true; if (e.target.dataset && e.target.dataset.note != null) noteTyped(e.target); });
    root.addEventListener("focusout", (e) => {
      const d = e.target.dataset;
      if (!d) return;
      if (d.gnote != null) noteDone(e.target); else if (d.note != null) noteTyped(e.target, true); else if (d.stack != null) stackDone(e.target);
    });
    /* a press, from the moment the finger or the mouse button goes down to the tap that is counted (see hold):
       the tap follows the release at once with a mouse, and a moment later under a finger */
    const over = (ms) => () => { if (pressed) { clearTimeout(pressTimer); pressTimer = setTimeout(release, ms); } };
    const by = window.PointerEvent ? "pointer" : "mouse";
    document.addEventListener(by + "down", (e) => { if (e.button > 0 || e.isPrimary === false) return; pressed = true; clearTimeout(pressTimer); pressTimer = setTimeout(release, PRESS); }, true);
    document.addEventListener(by + "up", over(120), true);
    document.addEventListener("pointercancel", over(0), true);
    document.addEventListener("click", over(0), true);
    /* The same page open in another window: what it keeps shows here too, and while it is the one that is used
       this window writes nothing on its own (an answer that is owed, the answer first in). */
    const other = (e) => {
      if (e && e.type === "storage") { if (e.key != null && e.key !== GAMES_KEPT && e.key !== NOW_KEPT && e.key !== KEPT) return; mine = false; }
      if (!hold(drawOther)) drawOther();
    };
    window.addEventListener("storage", other);
    window.addEventListener("pageshow", other);
    document.addEventListener("visibilitychange", () => { if (document.hidden) noteLeft(); else other(); });
    window.addEventListener("pagehide", noteLeft);
    root.addEventListener("toggle", (e) => { if (e.target.id === "notes-box") notesOpen = e.target.open; }, true);
    document.addEventListener("keydown", onKey);
    const bar = $("top"), tall = Math.round(bar.getBoundingClientRect().height) || 52;
    if ("IntersectionObserver" in window) {       // the answer in one line shows while the answer itself is out of sight
      new IntersectionObserver((entries) => { away = !entries[0].isIntersecting && entries[0].boundingClientRect.top < tall; drawBar(); },
                               {threshold: 0, rootMargin: `-${tall}px 0px 0px 0px`}).observe($("answer"));
    }
    const scrolled = () => bar.classList.toggle("scrolled", (window.scrollY || document.documentElement.scrollTop || 0) > 2);
    window.addEventListener("scroll", scrolled, {passive: true});
    scrolled();
    render();
  }
  window.MenloSix = {state: () => state, ask: () => ask, ready: () => !!(ask && ask.ready), settled, engine: () => E, coach: () => C,
                     set(patch) { Object.assign(state, patch); if (Array.isArray(patch.who) && patch.who.length && !("named" in patch)) nameSeats(state); render(); }, handIndex, asks: () => asks(state), record: () => rec, text: recText, calls: () => planCalls(),
                     owed: () => owed.map((o) => o.game.id + ":" + o.hand.no), boxes: () => boxes, quick: () => quick, rangeWords, fig, signed, handGroups,
                     view, readAt, quickRead, setQuick(patch) { Object.assign(quick, patch); quickFix(quick); render(); },
                     quickAnswer: () => quickAnswer(quick), quickState: () => quickState(quick), quickKey: () => quickKey(quick), spot: SP, quickOpt: QOPT,
                     quickSettled: () => SP.asks(quick) || !quickSolves(quick) || !!(qask && qask.ready && qaskKey === quickKey(quick))};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
