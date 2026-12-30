/* Menlo quick guide, GGPoker Daily Hyper: the page.

   The same page as the Spin & Gold one (cards, seat, stacks, what happened -> the play, the reason, the
   chart), for GGPoker's daily hyper-turbo tournaments: tables of six, an ante from every player, a level
   every three minutes, prizes for the last 15% or so of a field of a thousand.  Three views:

   Quick   the least a play can be read from (stage, seat, stack in play, cards, what happened), read off
           tables worked out beforehand (hyper/quick.js);
   Table   every stack and the tournament as it stands (players left, places paid, the average stack), solved
           in the page (six/engine.js through hyper/coach.js and hyper/prize.js);
   Rules   short rules with their hands, read off the same tables, and what the reviews of the player's own
           tournaments found (hyper/review.js, once there is one).

   It asks nobody for anything and reads nothing but what is tapped.  The table is kept in the order of play
   (with six players UTG, HJ, CO, BTN, SB, BB); a player is a place in that order. */
(function () {
  "use strict";

  const PAGE = 4;
  /* The table view (every stack and every player's kind typed, the table solved) is no longer offered: the
     quick view solves the spots its tables do not have.  The view is still in this file, behind a word that
     only the page's own checks say, because the quick view asks the coach through its functions. */
  const TABLE_VIEW = !!window.MENLO_TABLE;
  const HOME = window.MENLO_HOME == null ? "index.html" : window.MENLO_HOME;       // the Spin & Gold page, where there is one beside this page
  const RANKS = "AKQJT98765432";
  const G = window.HyperCoach, PROFILES = G.PROFILES, LEVELS = G.LEVELS, STAGES = G.STAGES;
  const QK = window.HYPER_QUICK || null, RV = window.HYPER_REVIEW || null;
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
  const PRESETS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 60];
  const SIZES = [2, 2.2, 2.5, 3];
  const PROFILE_ORDER = ["unknown", "std", "chips", "tight", "station", "wild", "passive"];
  const NOBODY = "unknown";                      // the kind every player starts as
  const SLICE = 14;                              // milliseconds of solving between two looks at the page
  const KEPT = "menlo.hyper.v1", QUICK_KEPT = "menlo.hyper.quick.v1";
  const SEATS = G.GAME.seats, START_LEVEL = G.GAME.late - 1;

  const DEFAULTS = {
    n: SEATS, seat: 3, stacks: [15, 15, 15, 15, 15, 15], prof: [NOBODY, NOBODY, NOBODY, NOBODY, NOBODY, NOBODY],
    r1: null, r2: null, suited: false, line: "open", who: [], size: 2, edit: null, named: null,
    level: START_LEVEL,                          // where the blinds are in the list of levels (from 0)
    entries: 1000, paid: 150, left: 450, avg: 20,
    base: null,                                  // the entries as they were typed (null: the entries above are that)
  };
  let state = JSON.parse(JSON.stringify(DEFAULTS));
  let undo = null, undoTimer = null, notesOpen = false, away = false, stepped = null;

  /* ---------- small helpers ---------- */

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const has = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
  const set = (patch) => ` data-set="${esc(JSON.stringify(patch))}"`;
  const pct = (x) => Math.round(100 * x) + "%";
  const bbText = (x) => (Math.round(x * 10) / 10) + "bb";
  const fit = (x) => Math.min(300, Math.max(0.5, Math.round(x * 10) / 10));
  const thousands = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ",");
  /* an amount of big blinds for the text: to the hundredth; one that would read 0.00 to the thousandth, and
     one smaller still in words */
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
  const levelName = (k) => `${thousands(LEVELS[k][0])}/${thousands(LEVELS[k][1])}`;
  const stageOfState = (st) => G.stageOf(st.left, st.paid, st.n);

  /* ---------- what the table can be ---------- */

  const can = (line, st) => (line === "open" || line === "re_allin" ? st.seat < st.n - 1 : st.seat > 0);
  /* the seats a line asks about: the players before you, or behind you after your own raise */
  function seatsFor(line, st) {
    const out = [];
    if (line === "re_allin") for (let k = st.seat + 1; k < st.n; k++) out.push(k);
    else if (line !== "open") for (let k = 0; k < st.seat; k++) out.push(k);
    return out;
  }
  /* What a line says of the seats is the user's word once a seat was tapped (named: the line and its seats as
     they stood then).  Until then the page asks: an all-in from the first seat is a far stronger hand than
     one from the small blind, and the page does not guess which it was. */
  const sig = (st) => st.line + ":" + st.who.join(",");
  const asks = (st) => st.line !== "open" && seatsFor(st.line, st).length > 1 && st.named !== sig(st);
  const whoOf = (st) => (asks(st) ? [] : st.who);
  const nameSeats = (st) => { normalize(st); st.named = sig(st); };
  const whole = (v, lo, hi, or) => { const x = Math.round(Number(v)); return x >= lo && x <= hi ? x : Math.min(hi, Math.max(lo, x > hi ? hi : x < lo ? lo : or)); };
  function normalize(st) {
    st.n = Math.min(9, Math.max(2, st.n | 0));
    if (!Array.isArray(st.stacks)) st.stacks = [];
    if (!Array.isArray(st.prof)) st.prof = [];
    while (st.stacks.length < st.n) st.stacks.unshift(15);
    while (st.prof.length < st.n) st.prof.unshift(NOBODY);
    st.stacks = st.stacks.slice(st.stacks.length - st.n).map((v) => fit(Number(v) || 15));
    st.prof = st.prof.slice(st.prof.length - st.n).map((p) => (has(PROFILES, p) ? p : NOBODY));
    st.seat = Math.min(st.n - 1, Math.max(0, st.seat | 0));
    if (!LINES.some((l) => l.id === st.line) || !can(st.line, st)) st.line = st.seat < st.n - 1 ? "open" : "allin";
    const ok = seatsFor(st.line, st);
    st.who = (Array.isArray(st.who) ? st.who : []).filter((k, i, a) => ok.includes(k) && a.indexOf(k) === i);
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
    st.level = whole(st.level, 0, LEVELS.length - 1, START_LEVEL);
    /* The tournament.  The entries are what was typed for them, or as many as the paid places and the players
       left need while those are more: a slip in one of the two does not stay in the entries once it is put
       right.  (A table kept by page 1 has no base: its entries stand for it.) */
    st.base = whole(st.base == null ? st.entries : st.base, 2, 200000, 1000);
    st.paid = whole(st.paid, 1, 200000, Math.max(1, Math.round(G.GAME.paid * st.base)));
    st.left = whole(st.left, st.n, 200000, st.n);
    st.entries = Math.max(st.base, st.paid, st.left);
    st.avg = Math.min(500, Math.max(1, Math.round((Number(st.avg) || 15) * 10) / 10));
    return st;
  }

  /* ---------- the question the page asks the coach ---------- */

  const tourOf = (st) => ({left: st.left, paid: st.paid, entries: st.entries, avg: st.avg});
  /* A table is solved once for all the questions about it.  The game without a raise does not depend on the
     kinds of player (they are worked in afterwards), so tables that differ only in those share it. */
  const tables = new Map(), mains = new Map();
  function tableOf(st) {
    const profiles = st.prof.map((p, k) => (k === st.seat || p === "std" ? null : PROFILES[p].chips ? {bet: PROFILES[p].bet, call: PROFILES[p].call, chips: PROFILES[p].chips} : {bet: PROFILES[p].bet, call: PROFILES[p].call}));
    const base = JSON.stringify([st.stacks, tourOf(st)]), key = base + JSON.stringify(profiles);
    let t = tables.get(key);
    if (!t) {
      if (tables.size > 8) tables.delete(tables.keys().next().value);
      t = C.table({stacks: st.stacks, profiles, ante: G.ANTE, tour: tourOf(st)});
      if (mains.has(base)) t.runs.set("main", mains.get(base));
      else { if (mains.size > 8) mains.delete(mains.keys().next().value); mains.set(base, t.main()); }
      tables.set(key, t);
    }
    return t;
  }
  /* a raise that is two fifths of the raiser's chips or more is his all-in: he does not fold after it */
  const shoved = (st) => st.line === "raise" && st.who.length > 0 && G.commits(st.size, st.stacks[st.who[0]]);
  function queryOf(st) {
    const q = {hero: st.seat, line: st.line};
    if (st.line === "allin" || st.line === "re_allin") q.from = st.who.slice();
    if (st.line === "raise") { if (shoved(st)) { q.line = "allin"; q.from = st.who.slice().sort((a, b) => a - b); } else { q.from = st.who.slice(); q.size = st.size; } }
    if (st.line === "limp") q.limpers = st.who.slice();
    if (st.line === "re_allin") q.size = st.size;
    return q;
  }
  let ask = null, askKey = "", plan = null, timer = null;
  /* the same question at a table of solid players, asked whenever a player here is of another kind: the page
     then says what the kinds changed */
  let plain = null;
  const kinds = (st) => st.prof.some((p, k) => k !== st.seat && p !== "std");
  function wantsPlan() {
    if (!ask || !ask.ready || state.line !== "open") return false;
    const out = ask.answer();
    return !out.none && !!out.raises;
  }
  const settled = () => !!ask && ask.ready && (!wantsPlan() || (!!plan && plan.done())) && (!plain || plain.ready);
  function think() {
    const key = JSON.stringify([state.stacks, state.prof, state.seat, state.line, state.who, state.size, tourOf(state)]);
    if (key !== askKey) {
      askKey = key; ask = tableOf(state).ask(queryOf(state)); plan = null;
      plain = kinds(state) ? tableOf(Object.assign({}, state, {prof: state.prof.map(() => "std")})).ask(queryOf(state)) : null;
    }
    if (!timer && !settled()) timer = setTimeout(work, 0);
  }
  function work() {
    timer = null;
    if (pressed) { timer = setTimeout(work, 30); return; }       // a press is not drawn over
    if (!ask || view() !== "full") return;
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
    if (plain && !plain.ready) { if (plain.step(SLICE)) drawAnswer(); else timer = setTimeout(work, 0); }
  }
  /* the answer at a table of solid players, once it is there (null: every player is solid, or not yet) */
  function standard() {
    if (!plain || !plain.ready || !ask || !ask.ready) return null;
    const base = plain.answer();
    return base.none || ask.answer().none ? null : base;
  }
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
  /* where the tournament is, in a few words: "158 left, 150 paid" */
  function tourWords(st) {
    const stage = stageOfState(st);
    if (stage === "final") return `final table, ${st.left} left`;
    return `${thousands(st.left)} left, ${thousands(st.paid)} paid`;
  }
  function known(st) {
    const nm = names(st), list = [], others = [];
    for (let k = 0; k < st.n; k++) if (k !== st.seat) { others.push(st.prof[k]); if (st.prof[k] !== NOBODY) list.push(`${nm[k]} ${PROFILES[st.prof[k]].does}`); }
    if (!list.length) return "";
    return others.length > 1 && others.every((p) => p === others[0]) ? `every other player ${PROFILES[others[0]].does}` : list.join(", ");
  }
  function against(st) { const text = known(st); return text ? ` Counted: ${text}.` : ""; }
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
    const amount = fig(d) + "bb", line = shoved(st) ? "allin" : st.line;
    const small = shoved(st) ? ` A raise to ${st.size}bb is two fifths of that stack or more: it is read as an all-in.` : "";
    if (line === "open") {
      const row = `${hand} is in the ${nm[st.seat]} opening range (${pct(out.rowWidth)} of hands)`;
      if (code === "ALLIN") return `All-in: with ${eff} in play ${hand} gains ${amount} of prize money by moving in.${through}${closeTail}`;
      if (code === "RAISE_CALL") return `Raise to ${out.size}bb: a premium hand, and the small raise invites an all-in from worse. Moving in at once would earn ${amount}.`;
      if (code === "RAISE") {
        return d > 0.05 ? `Raise to ${out.size}bb: ${row}. An all-in would earn ${amount}; with ${eff} in play the small raise risks less for the same pot.`
                        : `Raise to ${out.size}bb: ${row}, and as an all-in it does not earn here (${signed(d)}).${closeTail}`;
      }
      if (out.eff >= 13) return `Fold: ${hand} is outside the ${nm[st.seat]} opening range (${pct(out.rowWidth)} of hands), and an all-in does not earn (${signed(d)}).`;
      return `Fold: with ${eff} in play, moving in with ${hand} loses ${amount} of prize money.${through}${closeTail}`;
    }
    if (line === "allin" || line === "re_allin") {
      const eq = f.equity != null ? ` You have about ${pct(f.equity)} against the hands they move in with` : "";
      const need = f.need != null ? `, and a call needs ${pct(f.need)}` + (f.chips != null && f.need - f.chips > 0.015 ? `: ${pct(f.chips)} by the chips, the rest because going out costs more than doubling up wins` : "") + "." : eq ? "." : "";
      const verb = code === "ALLIN" ? "All-in (a call that shuts out the players behind)" : code === "CALL" ? "Call" : "Fold";
      return `${verb}: ${code === "FOLD" ? "calling loses" : "calling gains"} ${amount} of prize money.${eq}${need}${small}${closeTail}`;
    }
    const RULE = " Deeper than 25 big blinds this is a rule written by hand, not a solved answer.";
    if (line === "raise" && out.byRule) {
      const big = st.seat === st.n - 1, blind = st.seat >= st.n - 2;
      if (code === "RAISE_CALL") return `Re-raise to ${out.raiseTo}bb: ${hand} is strong enough to call an all-in over it, and with ${eff} in play the small re-raise wins more than moving in at once.${RULE}`;
      if (code === "ALLIN") return `All-in over the raise: worth ${amount} more than folding.${through} ${hand} is too good to fold here and not good enough to re-raise small and call an all-in.${RULE}`;
      if (code === "CALL" && big) return `Call: the price of a call is ${pct(out.price)}, and ${hand} keeps enough of its equity after the flop against the hands a ${nm[out.raiser]} raises (${pct(out.raiseWidth)} of hands).${RULE}`;
      if (code === "CALL") return `Call: you act after the raiser, and ${hand} plays well after the flop (a pair that can flop three of a kind, or suited high cards). After the flop go on with top pair or better and strong draws; give up the rest.${RULE}`;
      return `Fold: with ${eff} in play it is re-raise, ${big ? "call at the right price" : blind ? "move in with the next best hands" : "call in position"}, or fold, and ${hand} is not good enough.` +
             (d > 0 ? ` In the all-in or fold game an all-in would earn ${amount}, and it risks ${eff} to do it.` : "") + RULE;
    }
    if (line === "limp" && out.byRule) {
      const many = st.who.length > 1 ? "s" : "";
      if (code === "RAISE_CALL" || code === "RAISE") return `Raise to ${out.raiseTo}bb over the call${many}: ${hand} is in the range that raises players who only called (the opening range of a seat earlier for each of them, and the best hands from any seat).${code === "RAISE_CALL" ? " Call an all-in." : ""}${RULE}`;
      if (code === "CHECK") return `Check: the flop is free, and ${hand} is not in the range that raises players who only called.${RULE}`;
      if (code === "LIMP") return st.seat === st.n - 2 ? `Call the half blind: the price is good enough for ${hand}. Fold to a raise.${RULE}` : `Call along: ${hand} flops well, and with players already in the price is good. Fold to a raise.${RULE}`;
      return `Fold: ${hand} is not in the range that raises players who only called, nor a hand to call along with.${RULE}`;
    }
    if (line === "raise") {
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

  /* ---------- drawing: the table view ---------- */

  function mapHtml(st) {
    const n = st.n, h = st.seat, nm = names(st), ok = seatsFor(st.line, st), who = whoOf(st), asking = asks(st);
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
    return `<div class="map tall${n > 6 ? " many" : ""}" role="group" aria-label="The table: ${n} players, you are ${nm[h]}"><span class="felt">${MARK.replace('role="img" aria-label="Menlo Bet"', 'aria-hidden="true"')}</span>${pods}${chip}</div>
      <p class="hint maphint">Play goes clockwise. D is the dealer button.${ok.length > 1 && askFor ? " " + askFor : ""}</p>`;
  }

  function tourHtml(st) {
    const stage = stageOfState(st), lv = LEVELS[st.level];
    const to = st.left - st.paid;
    const where = stage === "final" ? `The final table: ${st.left} players left, every place from here pays more.`
      : to > 0 ? `${thousands(to)} player${to === 1 ? "" : "s"} from the money (${(st.left / st.paid).toFixed(2)} left for each paid place).`
      : `In the money: ${thousands(st.left)} of ${thousands(st.paid)} paid places are left.`;
    const num = (key, label, value, step) => `<label class="num"><span>${label}</span><input data-num="${key}" type="number" inputmode="${step ? "decimal" : "numeric"}" min="1" step="${step || 1}" value="${value}" aria-label="${label}"></label>`;
    return `<div class="field tour">
        <div class="head"><span class="eyebrow">The tournament</span><span class="hint">where it stands</span></div>
        <div class="chips stages">${G.STAGE_KEYS.map((k) => `<button class="chip small${k === stage ? " on" : ""}" aria-pressed="${k === stage}" data-stage="${k}">${STAGES[k].label}</button>`).join("")}</div>
        <div class="nums">${num("left", "Players left", st.left)}${num("paid", "Places paid", st.paid)}${num("entries", "Entries", st.entries)}${num("avg", "Average stack, bb", st.avg, 0.5)}</div>
        <p class="hint subhint">${where} A stage button sets the numbers to a usual moment of that stage; the lobby has the real ones.</p>
        <div class="blinds"><span class="eyebrow">Blinds</span>
          <span class="lvl"><b>${levelName(st.level)}</b><i>ante ${thousands(lv[2])} &middot; level ${st.level + 1}</i></span>
          <span class="stepper small" role="group" aria-label="The blinds"><button data-act="blinds-down" aria-label="Blinds down one level: every stack is counted in the smaller blinds"${st.level <= 0 ? " disabled" : ""}>&minus;</button><button class="up" data-act="blinds-up" aria-label="Blinds up one level: every stack is counted in the bigger blinds"${st.level >= LEVELS.length - 1 ? " disabled" : ""}>Blinds up</button></span></div>
        <p class="hint subhint">Blinds up counts every stack, and the average, in the big blinds of the next level. A level lasts ${G.GAME.minutes} minutes: about ${Math.round(G.handsALevel(st.n))} hands at this table.</p>
      </div>`;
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
        ${k === st.seat || n <= 2 ? '<span class="out none"></span>' : `<button class="out" data-out="${k}" aria-label="${name} is not at the table" title="Not at the table">&times;</button>`}</div>`).join("");
    const other = st.seat === 0 ? 1 : 0;
    const all = st.prof.every((p, k) => k === st.seat || p === st.prof[other]) ? st.prof[other] : null;
    const cols = n <= 6 ? n : Math.ceil(n / 2);
    return `<div class="card">
      ${tourHtml(st)}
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
          <span class="stepper small" role="group" aria-label="Players at the table"><button data-act="fewer" aria-label="One player fewer"${n <= 2 ? " disabled" : ""}>&minus;</button><span class="val">${n}</span><button data-act="more" aria-label="One player more"${n >= 9 ? " disabled" : ""}>+</button><span class="hint">players</span></span></div>
        <div class="seats" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${chipRow(nm.map((name, k) => [k, name]), st.seat, "seat")}</div>
        ${mapHtml(st)}
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Stacks and players</span><span class="hint">in big blinds, before the ante</span></div>
        <div class="sstacks six">${rows}</div>
        <div class="presets">${PRESETS.map((p) => `<button class="chip small${st.stacks[edit] === p ? " on" : ""}" data-preset="${p}">${p}</button>`).join("")}</div>
        <p class="hint subhint">The number buttons set ${edit === st.seat ? "your stack" : nm[edit] + "'s stack"}: tap a seat's name to choose another. The word beside a player is the kind of player he is: tap it to change it. &times; takes a player off the table.</p>
      </div>
      <div class="field">
        <div class="sub" style="margin-top:0"><span class="eyebrow">Everybody</span><div class="chips">${PROFILE_ORDER.map((p) => `<button class="chip small${all === p ? " on" : ""}" aria-pressed="${all === p}" data-all="${p}">${PROFILES[p].label}</button>`).join("")}</div></div>
        <button class="resetall${undo ? " undo" : ""}" data-act="${undo ? "undo" : "reset"}">${undo ? "Undo the reset" : "Reset everything"}</button>
      </div>
    </div>`;
  }
  function blindsStep(dir) {
    const st = state, to = st.level + dir;
    if (to < 0 || to >= LEVELS.length) return;
    /* a step back over the step just made puts the table back as it was, to the tenth */
    if (stepped && stepped.to === st.level && stepped.from === to && JSON.stringify([st.stacks, st.avg]) === stepped.after) {
      const was = JSON.parse(stepped.before);
      st.stacks = was[0]; st.avg = was[1]; st.level = to; stepped = null;
      return;
    }
    const f = LEVELS[st.level][1] / LEVELS[to][1], before = JSON.stringify([st.stacks, st.avg]);
    st.stacks = st.stacks.map((v) => fit(v * f)); st.avg = Math.max(1, Math.round(st.avg * f * 10) / 10);
    stepped = {from: st.level, to, before, after: JSON.stringify([st.stacks, st.avg])};
    st.level = to;
  }

  function factsHtml(st, out, h, f) {
    const list = [], line = shoved(st) ? "allin" : st.line;
    if (f.delta != null && (line === "open" || line === "limp" || line === "raise")) list.push(`<span class="fact">An all-in is worth<b>${signed(f.delta)}</b></span>`);
    if (f.through != null) list.push(`<span class="fact">It gets through<b>${pct(f.through)}</b></span>`);
    if (f.called != null) list.push(`<span class="fact">Called, you have<b>${pct(f.called)}</b></span>`);
    if (f.width != null) list.push(`<span class="fact">They move in with<b>${pct(f.width)}</b></span>`);
    if (f.equity != null) list.push(`<span class="fact">You have about<b>${pct(f.equity)}</b></span>`);
    if (f.need != null) list.push(`<span class="fact">A call needs<b>${pct(f.need)}</b></span>`);
    if (f.chips != null && f.need != null) list.push(`<span class="fact">By chips alone<b>${pct(f.chips)}</b></span>`);
    if (line === "raise" && out.price != null) list.push(`<span class="fact">The call's price<b>${pct(out.price)}</b></span>`);
    return list.length ? `<div class="facts">${list.join("")}</div>` : "";
  }
  const whereOf = (st) => `${names(st)[st.seat]} &middot; ${bbText(st.stacks[st.seat])} &middot; ${tourWords(st)}`;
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
        <div class="why">Solving this table: these stacks, this moment of the tournament.</div><div class="bar"><span id="progress" style="width:${Math.round(100 * (ask ? ask.progress() : 0))}%"></span></div></div>`;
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
    const size = (code === "RAISE" || code === "RAISE_CALL") && out.raiseTo ? `to ${out.raiseTo}bb` : "";
    const tags = [];
    if (size && calls) tags.push(calls[h] === 2 ? "call any all-in" : calls[h] === 1 ? "call some all-ins" : "fold to an all-in");
    else if (code === "RAISE_CALL" && st.line !== "open") tags.push("call an all-in");
    if (out.byRule) tags.push("by rule");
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
    if (!ask || !ask.ready || h == null) return "";
    const out = ask.answer();
    if (out.none) return "";
    const code = out.code[h], cls = ATTACK.includes(code) ? "attack" : code === "FOLD" ? "fold" : "passive";
    const size = (code === "RAISE" || code === "RAISE_CALL") && out.raiseTo ? out.raiseTo + "bb" : "";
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
    const order = ["Raise", "Raise, call an all-in", "All-in", "Call", "Check", "Fold"], kindOf = {"Raise": "r", "Raise, call an all-in": "rc", "All-in": "j", "Call": "c", "Check": "k", "Fold": "f"};
    const legend = order.filter((k) => sh[k]).map((k) => `<span><i class="${kindOf[k]}"></i>${k}${k === "Raise" && out.raiseTo ? " to " + out.raiseTo + "bb" : ""} ${pct(sh[k])}</span>`).join("");
    return `<div class="card chart">
      <div class="head"><span class="title">${esc(spotTitle(st))} &middot; ${bbText(out.eff)} in play</span></div>
      <div class="legend">${legend}</div>
      <div class="grid" role="group" aria-label="All 169 hands">${cells}</div>
      <div class="foot"><p class="hint">Suited hands above the diagonal, offsuit below. A cut corner marks a close one.${dots} ${out.byRule ? "With this many big blinds in play the chart is a rule written by hand: re-raise, call or fold." : "Worked out for this table: these stacks, this moment of the tournament, these players."}</p></div>
    </div>`;
  }
  function planHtml(st) {
    if (!wantsPlan()) return "";
    const out = ask.answer(), h = handIndex(st);
    if (h == null || !(out.code[h] === "RAISE" || out.code[h] === "RAISE_CALL")) return "";
    const list = plan ? plan.read(h) : null;
    if (!list) return `<div class="card plan"><span class="eyebrow">If the hand goes on</span><p class="rule">Working out what to do against an all-in&hellip;</p></div>`;
    const rows = list.map((r) => `<button class="planrow"${set({line: "re_allin", who: [r.player], size: SIZES.includes(out.size) ? out.size : 2})}><span class="if">${esc(r.name)} moves all-in</span><span class="then ${r.code === "FOLD" ? "fold" : "attack"}">${r.code === "FOLD" ? "Fold" : "Call"}<span class="go"></span></span></button>`).join("");
    return `<div class="card plan"><span class="eyebrow">If the hand goes on</span><div class="rows">${rows}</div>
      <p class="rule">If a player only calls: after the flop bet top pair or better and strong draws; give up the rest to a bet.</p></div>`;
  }
  const one = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + "bb";
  function clockCard(n, seat, mine, level, named) {
    const c = G.clock(mine, n, seat, level, G.ANTE);
    const steps = [`<span class="step"><b>${one(mine)}</b><i>now</i></span>`];
    if (c.hands > 0) steps.push(`<span class="step${c.atBlind < 6 ? " low" : ""}"><b>${one(c.atBlind)}</b><i>at your big blind, ${c.hands === 1 ? "next hand" : "in " + c.hands + " hands"}</i></span>`);
    steps.push(`<span class="step${c.round < 6 ? " low" : ""}"><b>${c.gone ? "0" : one(c.round)}</b><i>after a round of folding</i></span>`);
    const say = c.gone || c.round < 1.5 ? "The blinds and antes take this stack within a round: whatever the chart plays before the big blind reaches you, play it."
      : c.round < 6 ? `A round of folding leaves ${one(c.round)}: a stack that nearly any hand calls. Do not pass a play the chart gives you.`
      : `A round of folding costs ${one(mine - c.round)} of what you count your stack in: the blinds, an ante every hand, and the levels that pass meanwhile.`;
    return `<div class="card clock"><span class="eyebrow">Blinds clock &middot; ${named ? `${levelName(level)} now &middot; ` : ""}a level every ${G.GAME.minutes} minutes, about ${Math.round(c.per)} hands</span>
      <div class="steps">${steps.join('<span class="to" aria-hidden="true"></span>')}</div><p class="rule">${say}</p></div>`;
  }
  const clockHtml = (st) => clockCard(st.n, st.seat, st.stacks[st.seat], st.level, true);

  function notesHtml() {
    return `<details class="card notes" id="notes-box"${notesOpen ? " open" : ""}><summary><span class="title">How to read it</span><span class="hint">and what it is made of</span></summary>
      <div class="body">
        <p><b>The game</b> is GGPoker's Daily Hyper: a hyper-turbo tournament at tables of six, ${thousands(G.GAME.chips)} chips to start, an ante from every player (about an eighth of a big blind) and a new level every ${G.GAME.minutes} minutes. GGPoker publishes no structure for it: the levels here (${LEVELS.slice(0, 6).map((l) => `${l[0]}/${l[1]}`).join(", ")} and on to ${levelName(LEVELS.length - 1)}) were read off hand histories of two real Daily Hypers. The 8-max specials have tables of eight: the plus beside the players adds seats.</p>
        <p><b>Chips are not money.</b> A tournament pays places, so going out costs more than doubling up wins, most of all near the money and at the final table. Every answer here counts that: what your stack is worth in prize money, by the players left, the places paid and the average stack (the ICM model: the players at your table one by one, the rest of the field as stacks around the average). How many places a Daily Hyper pays is not in a hand history: the page takes 15% until you type what the lobby says. The prizes themselves are the page's own ladder, a usual one, not the lobby's.</p>
        <p><b>The tournament</b> (the first field): a stage button sets the numbers to a usual moment of that stage, and you can type the real ones from the lobby: players left, places paid, entries, the average stack in big blinds. Early on they hardly matter; from two players left for each paid place they matter a great deal.</p>
        <p><b>Stacks</b>: every player's, in big blinds, as the hand begins. Tap a seat's name and a number, or type. Blinds up counts every stack in the big blinds of the next level, as the game does when a level ends. Next hand moves the button and every stack with its player. &times; takes a player off the table.</p>
        <p><b>Who it was</b>: an all-in, a raise or a call is answered once you have tapped the seat it came from. The page does not guess it: an all-in from the first seat is a far stronger hand than one from the small blind.</p>
        <p><b>The answer is worked out here</b>, for the table as it stands: a solver finds ranges for every player that are best replies to one another (every player moving all-in or folding, for what his stack is worth afterwards) and reads your hand off them. It counts every stack, the antes, side pots, and the cards the players who folded took with them: they fold few aces, so a low hand is worth less against an all-in than its plain odds say. It takes a moment. The numbers are in big blinds' worth of prize money.</p>
        <p><b>The kind of player</b> (the word beside each stack: tap it to change it) says what that player's ranges are taken to be, and the answer is the best play against them. Unknown, the kind every player starts as, is taken to play the solved ranges seven times in ten and to play for chips, ignoring the prizes, the other three: a guess carried over from the Spin &amp; Gold games, where it was counted; for these tournaments it has not been counted yet. Solid folds for the prizes. For chips never does. Near the money this changes the answer a great deal: the wide all-ins of a bubble only work against players who fold. Under the answer the page says what it would be against solid players, and a dot in the chart marks every hand that is played another way against them.</p>
        <p><b>With 13 big blinds or more</b>, first in, the hands of the seat's opening range that do not earn as an all-in raise small instead, and the page says what to do if a player then moves all-in. The opening ranges are written by hand, not solved. A raise in front of you is answered by what an all-in over it is worth; in the big blind also by the price of a call.</p>
        <p><b>Deeper than 25 big blinds</b> (the first levels of a tournament) an all-in over a raise risks far more than it wins. There the page goes by rule, and marks the answer "by rule": re-raise the hands that call an all-in (queens or better and ace-king; against a late raise also jacks and ace-queen suited), move in with the next best up to 45 big blinds where that clearly earns, call in position with pairs and suited high cards, fold the rest; raise players who only called with the opening range of a seat earlier for each of them. Play after the flop is not covered.</p>
        <p><b>The blinds clock</b> says what folding costs. A level is about four hands at a table of six, so a round of folding takes the blinds, six antes and a level and a half: about two fifths of a stack of ten big blinds. Nothing of that is in the answer itself, which knows this hand only: when the clock says the stack is going, a close fold is better played.</p>
        <p><b>The quick tab</b> has the same answers with the fewest taps, for a table where every player has the stack in play, read off tables worked out beforehand. <b>The rules tab</b> has short rules with their hands, and after a review of your hand histories your own mistakes.</p>
        <p><b>Checked</b> against an exact solver that deals real cards, at tables of three to nine players with antes: the answers differ by about a thousandth of a big blind a decision. What it does not know: play after the flop, the hands to come, bounties, and the real prize table of your tournament.</p>
        <p>A study aid. GGPoker and most other sites do not allow charts or outside help while you play for real money.</p>
      </div></details>`;
  }

  /* ---------- the quick view: a spot in a few taps ----------

     The least a play can be read from: your cards, what happened before you and who it was, your stack, and
     where they matter the stacks of the other players.  A spot the tables have (nobody in, one all-in or one
     raise, every player with your stack) is read off them at once.  Any other is solved in the page, by the
     coach, for the table the taps describe (six/spot.js makes that table and the question). */

  const SP = window.QuickSpot;
  const QUICK_LINES = [["open", "Nobody in"], ["allin", "All-in"], ["raise", "Raise"], ["limp", "Called"], ["mine", "I raised"]];
  const QUICK_KINDS = [[NOBODY, "Unknown"], ["std", "Folds for the prizes"]];
  const QUICK_SIZES = [2, 2.5, 3, 4];
  const QOPT = {least: 2, most: SEATS, sizes: QUICK_SIZES, commits: G.commits, stacks: QK ? QK.stacks : [], raise: QK ? QK.raiseTo : 2, raiseFrom: QK ? QK.raiseFrom : 6};
  const QUICK_START = {view: "quick", stage: "early", n: SEATS, seat: 3, stack: 10, cover: null, more: false, line: "open", who: [], their: {}, rest: null, size: 2, pad: null, kind: NOBODY,
                       r1: null, r2: null, suited: false, level: START_LEVEL};
  /* The stack is one number for the table, the stack in play: yours, or the lower stack that can call.  cover
     says who has more chips than that, if anybody does by much.  more: each stack is said instead (the others'
     row), and the number is your own. */
  const quickFresh = () => JSON.parse(JSON.stringify(QUICK_START));
  let quick = quickFresh();
  let qwhy = "";                       // the spot whose numbers were asked for: a spot the tables have is solved only then
  const view = () => (!QK ? "full" : quick.view === "rules" ? "rules" : TABLE_VIEW && quick.view === "full" ? "full" : "quick");
  const qset = (patch) => ` data-q="${esc(JSON.stringify(patch))}"`;
  function quickFix(q) {
    if (!["quick", "full", "rules"].includes(q.view)) q.view = "quick";
    if (!QK) return q;
    if (!has(STAGES, q.stage)) q.stage = "early";
    if (!Array.isArray(q.who)) q.who = Number.isInteger(q.from) ? [q.from] : [];       // a page before this one kept one seat, as "from"
    SP.fix(q, Object.assign({}, QOPT, {least: q.stage === "final" ? 2 : 3}));
    q.from = q.who.length ? q.who[0] : null;                                             // ... and reads one
    q.more = !!q.more || SP.said(q);                                                     // a stack that was said shows
    if (q.more) q.cover = null;
    if (!QUICK_KINDS.some((k) => k[0] === q.kind)) q.kind = NOBODY;
    if (q.r1 != null && !(q.r1 >= 0 && q.r1 < 13)) q.r1 = null;
    if (q.r2 != null && !(q.r2 >= 0 && q.r2 < 13)) q.r2 = null;
    if (q.r1 == null) q.r2 = null;
    q.level = whole(q.level, 0, LEVELS.length - 1, START_LEVEL);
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
    try { const kept = JSON.parse(localStorage.getItem(QUICK_KEPT) || "null"); if (kept && typeof kept === "object" && !Array.isArray(kept)) quick = Object.assign(quickFresh(), {who: null}, quickTheirs(kept)); } catch (e) { quick = quickFresh(); }
    quickFix(quick);
  }
  function quickSave() {
    quick.from = quick.who && quick.who.length ? quick.who[0] : null; quick.mark = quickMark(quick); quick.own = quickOwn(quick);
    try { localStorage.setItem(QUICK_KEPT, JSON.stringify(quick)); } catch (e) { /* a private window: nothing is kept */ }
  }

  /* --- the tables worked out beforehand --- */

  const unpacked = new Map();
  /* One table: {stage, kind, n, line (open, allin, raise), seat, from, stack}, every player with that stack
     -> the play of each of the 169 hands, or null where there is no such table.  A small raise that commits
     the raiser is his all-in, and is read as one. */
  function readAt(o) {
    const line = o.line === "raise" && G.commits(QK.raiseTo, o.stack) ? "allin" : o.line;
    if (line !== "open" && o.from == null) return null;
    const two = o.n === 2, key = `${two ? "final" : o.stage}|${two ? "any" : o.kind}|${o.n}|${line}|${o.seat}|${line === "open" ? "" : o.from}`;
    const row = QK.t[key], stacks = line === "raise" ? QK.stacks.filter((s) => s >= QK.raiseFrom) : QK.stacks, j = stacks.indexOf(o.stack);
    if (!row || j < 0) return null;
    const id = key + "@" + j;
    if (!unpacked.has(id)) {
      const codes = new Array(169);
      let i = 0;
      for (const m of row[j].matchAll(/([a-z])(\d*)/g)) for (let k = m[2] ? +m[2] : 1; k > 0; k--) codes[QK.order[i++]] = QK.letters[m[1]];
      unpacked.set(id, codes);
    }
    return unpacked.get(id);
  }
  /* the spot at a table of equal stacks: its line and the first seat it names */
  const flat = (q, over) => Object.assign({stage: q.stage, kind: q.kind, n: q.n, line: q.line, seat: q.seat, from: q.who.length ? q.who[0] : null, stack: q.stack}, over);
  /* the tables' answer to the spot as it stands, or null: it has to be solved */
  function quickRead(q) {
    const t = SP.tabled(q, QOPT);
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
     the kind that was tapped, the tournament at the stage that was tapped.  (The shape is the table view's
     state, so that the same functions make the table, the question and the sentence under the answer.) */
  function quickState(q) {
    const t = G.stageTour(q.n === 2 ? "final" : q.stage, q.n), stacks = SP.stacks(q), mine = q.line === "mine";
    return {n: q.n, seat: q.seat, stacks, prof: stacks.map(() => q.kind), line: mine ? "re_allin" : q.line, who: q.who.slice(), size: mine ? quickRaise(q) : q.size,
            left: t.left, paid: t.paid, entries: t.entries, avg: t.avg};
  }
  const quickKey = (q) => [SP.key(q), q.n === 2 ? "final" : q.stage, q.n === 2 ? "any" : q.kind].join("|");
  /* is the spot solved in the page?  One the tables do not have, or one whose numbers were asked for */
  const quickSolves = (q) => !SP.asks(q) && (qwhy === quickKey(q) || !quickRead(q));
  let qask = null, qaskKey = "", qtimer = null;
  function quickThink() {
    if (view() !== "quick" || !quickSolves(quick)) return;
    const key = quickKey(quick);
    if (key !== qaskKey || !qask) { const st = quickState(quick); qaskKey = key; qask = tableOf(st).ask(queryOf(st)); }
    if (!qtimer && !qask.ready) qtimer = setTimeout(quickWork, 0);
  }
  function quickWork() {
    qtimer = null;
    if (pressed) { qtimer = setTimeout(quickWork, 30); return; }       // a press is not drawn over
    if (!qask || qask.ready || view() !== "quick" || !quickSolves(quick) || qaskKey !== quickKey(quick)) return;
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
      return q.line === "open" ? "Your stack, or the biggest stack still to act behind you if that is lower."
           : q.line === "limp" ? "Your stack, or the biggest stack still in the hand if that is lower."
           : "The stack of the player who is in, or yours if yours is lower.";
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
  const quickTable = (q) => (q.n === 2 ? "the last two players" : `${STAGES[q.stage].label.toLowerCase()} &middot; ${q.kind === "std" ? "folding table" : "unknown table"}`);
  /* a hand's play at every stack of the tables, in a few words (a spot the tables have) */
  function quickByStack(q, h) {
    const runs = [], stacks = QK.stacks;
    for (const x of stacks) {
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
  /* the same hand at every stage of the tournament, where the stage changes its play */
  function quickByStage(q, h) {
    if (q.n === 2) return "";
    const said = [];
    for (const stage of G.STAGE_KEYS) { const codes = readAt(flat(q, {stage})); if (!codes) return ""; said.push([STAGES[stage].label.toLowerCase(), VERB[codes[h]].toLowerCase()]); }
    if (said.every((s) => s[1] === said[0][1])) return ` The same at every stage of the tournament.`;
    return ` By stage: ${said.map((s) => `${s[0]} ${s[1]}`).join(", ")}.`;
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
    const raiseTo = out && out.raiseTo ? out.raiseTo : quickRaise(q);
    const size = code === "RAISE" || code === "RAISE_CALL" ? `to ${raiseTo}bb` : code === "ALLIN" && q.line === "raise" && !SP.shoved(q, QOPT) ? "over the raise" : "";
    const tags = [];
    if (code === "RAISE_CALL") tags.push(q.line === "open" ? "call any all-in" : "call an all-in");
    if (out && out.byRule) tags.push("by rule");
    if (out && out.close[h]) tags.push("close");
    const byTable = a.table ? `${esc(handName(h))} at equal stacks: ${quickByStack(q, h)}${quickByStage(q, h)}` : "";
    const why = out ? `${reason(a.st, out, h, a.ask.facts(h))}${byTable ? " " + byTable : ""}`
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
    const hintLine = q.seat === 0 ? "you are first to act" : q.line === "allin" ? "tap every player who is all-in" : q.line === "raise" ? "the raiser first, then who called" : q.line === "limp" ? "tap every player who called" : q.line === "mine" ? "tap who moved all-in behind you" : "";
    /* the other players' stacks: all of them at once, or one player's own */
    const others = [];
    for (let k = 0; k < q.n; k++) if (k !== q.seat) others.push(k);
    const tag = (v) => (v == null ? "=" : v + "bb");
    const whose = (others.length > 1 ? `<button class="chip small${q.pad === "rest" ? " on" : ""}${q.rest != null ? " said" : ""}" aria-pressed="${q.pad === "rest"}" data-qpad="rest">All<i>${tag(q.rest)}</i></button>` : "") +
      others.map((k) => `<button class="chip small${q.pad === k ? " on" : ""}${q.their[k] != null ? " said" : ""}${q.who.includes(k) ? " inpot" : ""}" aria-pressed="${q.pad === k}" data-qpad="${k}">${nm[k]}<i>${tag(q.their[k])}</i></button>`).join("");
    const padOf = q.pad == null ? "" : `<div class="qpad"><div class="head"><span class="eyebrow">${q.pad === "rest" ? "Every other player" : nm[q.pad] + (q.who.includes(q.pad) ? ", " + SP.did(q, q.pad) : "")}</span>
        <button class="chip small${(q.pad === "rest" ? q.rest : q.their[q.pad]) == null ? " on" : ""}" data-qstack='{"t":${JSON.stringify(q.pad)},"v":null}'>${q.pad !== "rest" && q.rest != null ? "same as the others" : "same as yours"}</button></div>
        ${stackPad(q.pad, q.pad === "rest" ? q.rest : q.their[q.pad])}</div>`;
    const ns = [2, 3, 4, 5, 6].filter((x) => x >= (q.stage === "final" ? 2 : 3));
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
        <div class="head"><span class="eyebrow">The tournament</span><span class="hint">${esc(STAGES[q.stage].say)}</span></div>
        <div class="chips qstages">${chips(G.STAGE_KEYS.map((k) => [k, STAGES[k].label]), q.stage, "stage", "small")}</div>
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Players at the table</span><span class="hint">${q.n === 2 ? "the last two: it is chips again" : ""}</span></div>
        <div class="presets qn">${chips(ns.map((x) => [x, x]), q.n, "n", "small")}</div>
      </div>
      ${q.n === 2 ? "" : `<div class="field">
        <div class="head"><span class="eyebrow">The table</span><span class="hint">${q.kind === "std" ? "it has shown that it folds near the money" : "three players in ten may call for chips"}</span></div>
        <div class="chips qkinds">${chips(QUICK_KINDS, q.kind, "kind", "small")}</div>
      </div>`}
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
    const raiseTo = out && out.raiseTo ? out.raiseTo : quickRaise(q);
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
    const foot = out ? (out.byRule ? "With this many big blinds in play the chart is a rule written by hand (re-raise, call or fold), not a solved answer."
                                   : `Solved in the page for this table${taken}: ${esc(stacksText)} big blinds. A cut corner marks a close hand.`)
                     : `Read off tables in which every player has ${q.stack}bb. If the stacks at your table are far apart, say who has more chips: the spot is then solved for that.`;
    return `<div class="card chart qgrid">
      <div class="head"><span class="title">${quickSpot(q)}</span></div>
      <div class="legend">${legend}</div>${words}
      <div class="grid" role="group" aria-label="All 169 hands">${cells}</div>
      <div class="foot"><p class="hint">Suited hands above the diagonal, offsuit below. ${foot}</p></div>
    </div>`;
  }
  /* how wide the spot is played from every seat (or against every seat) at every stack, at equal stacks */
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
      <p class="hint">Hands in 100 that ${line === "open" ? "move in or raise" : line === "allin" ? "call" : "move in or call"} when every player has the stack of the column (big blinds)${line === "open" ? "" : " and one player is in"}. Tap a number to see its hands.</p></div>`;
  }
  /* how wide the spot is at every stage of the tournament, for the two kinds of table: the stage in one look */
  function quickStages(q) {
    const t = q.n === 2 ? null : SP.tabled(q, QOPT);
    if (!t || !quickRead(q)) return "";
    const rows = QUICK_KINDS.map(([kind, label]) => `<tr><th scope="row">${kind === "std" ? "Folding" : label}</th>${G.STAGE_KEYS.map((stage) => {
      const codes = readAt(flat(q, {stage, kind})), sh = codes ? quickShare(codes, (c) => c !== "FOLD") : 0, heat = sh <= 0 ? 0 : sh < 0.1 ? 1 : sh < 0.2 ? 2 : sh < 0.35 ? 3 : sh < 0.5 ? 4 : sh < 0.75 ? 5 : 6;
      return `<td><button class="h${heat}${stage === q.stage && kind === q.kind ? " me" : ""}"${qset({stage, kind})} aria-label="${STAGES[stage].label}, ${label}: ${pct(sh)} of hands">${Math.round(100 * sh)}</button></td>`;
    }).join("")}</tr>`).join("");
    return `<div class="card qmat qst"><span class="eyebrow">The same spot through the tournament</span>
      <table class="qm"><thead><tr><th></th>${G.STAGE_KEYS.map((k) => `<th scope="col">${k === "near" ? "Near" : k === "money" ? "Paid" : k === "final" ? "Final" : STAGES[k].label}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
      <p class="hint">Hands in 100 with ${q.stack}bb each. Unknown: a table you know nothing about. Folding: one that has shown it folds for the prizes; its all-ins near the money are right only against such a table.</p></div>`;
  }
  function quickHtml(q) {
    return `<div class="cols"><div class="col left">${quickInputs(q)}${quickWidths(q)}${quickStages(q)}${clockCard(q.n, q.seat, SP.stackOf(q, q.seat), q.level)}</div>
      <div class="col right"><div class="qans" id="qans" aria-live="polite">${quickSlab(q)}</div><div class="qchart" id="qchart">${quickChart(q)}</div></div></div>`;
  }
  /* the answer came while the page stood: the answer and its chart are drawn again, and nothing else */
  function quickDrawAnswer() {
    const a = $("qans"), c = $("qchart");
    if (!a || !c || view() !== "quick") return;
    a.innerHTML = quickSlab(quick); c.innerHTML = quickChart(quick);
  }
  function quickNext() {
    SP.next(quick);
    Object.assign(quick, {r1: null, r2: null, suited: false, pad: null});
  }
  const quickCard = (i) => { if (quick.r1 == null || quick.r2 != null) Object.assign(quick, {r1: i, r2: null, suited: false}); else quick.r2 = i; };
  function quickClick(d) {
    if (d.tab) quick.view = d.tab;
    else if (d.q) {
      const patch = JSON.parse(d.q);
      /* another line or another seat of your own: who was in the pot is no longer said */
      if (("line" in patch && patch.line !== quick.line) || ("seat" in patch && patch.seat !== quick.seat && !("who" in patch))) { quick.who = []; quick.pad = null; }
      const was = quick.n;
      if ("seat" in patch && patch.seat !== quick.seat) delete quick.their[patch.seat];
      Object.assign(quick, patch);
      /* a player fewer: the seats keep their names (the first ones go), and with other players at the table
         the stacks that were said belong to nobody */
      if ("n" in patch && patch.n !== was) { quick.seat = Math.max(0, quick.seat + quick.n - was); Object.assign(quick, {line: "open", who: [], their: {}, pad: null}); }
    }
    else if (d.qwho != null) {
      const k = +d.qwho, had = quick.who.includes(k);
      SP.toggle(quick, k);
      /* where each stack is said, that of a player who is in is the next thing to say */
      quick.pad = !quick.more ? null : quick.who.includes(k) ? k : had && quick.pad === k ? null : quick.pad;
    }
    else if (d.qpad != null) { const t = d.qpad === "rest" ? "rest" : +d.qpad; quick.pad = quick.pad === t ? null : t; }
    else if (d.qstack != null || d.qstep != null) {
      const o = JSON.parse(d.qstack != null ? d.qstack : d.qstep), t = o.t;
      const now = t === "me" ? quick.stack : t === "rest" ? (quick.rest != null ? quick.rest : quick.stack) : SP.stackOf(quick, t);
      const v = d.qstack != null ? o.v : SP.step(now, o.by);
      if (t === "me") { if (v != null) quick.stack = v; }
      else if (t === "rest") quick.rest = v;
      else if (v == null) delete quick.their[t]; else quick.their[t] = v;
    }
    else if (d.qrank != null) quickCard(+d.qrank);
    else if (d.qhand != null) { const h = +d.qhand, row = Math.floor(h / 13), col = h % 13; Object.assign(quick, {r1: Math.min(row, col), r2: Math.max(row, col), suited: row < col}); }
    else if (d.qact === "clear") Object.assign(quick, {r1: null, r2: null, suited: false});
    else if (d.qact === "next") quickNext();
    else if (d.qact === "reset") quick = Object.assign(quickFresh(), {view: "quick"});
    else if (d.qact === "why") { quickFix(quick); qwhy = quickKey(quick); }
    else if (d.qact === "each") Object.assign(quick, {more: true, cover: null});
    else if (d.qact === "one") Object.assign(quick, {more: false, their: {}, rest: null, pad: null});
    else if (d.qgo) {
      const to = JSON.parse(d.qgo);
      Object.assign(quick, to, {view: "quick", who: to.from == null ? [] : [to.from], their: {}, rest: null, cover: null, more: false, size: QK.raiseTo, pad: null, r1: null, r2: null, suited: false});
      window.scrollTo(0, 0);
    }
    else if (d.rjump) { const el = $(d.rjump); if (el) el.scrollIntoView({behavior: "smooth", block: "start"}); return; }
    else return;
    quickFix(quick);
    quickSave();
    render();
  }

  /* ---------- the rules view: short rules with their hands, and the mistakes of the reviews ----------

     No hand is written here by hand: every line is read off the quick tables at one table (six players of whom
     nothing is known, the stack the line names), so a line cannot say another thing than the quick view's
     chart for the same spot, and a tap on it opens that chart. */

  const ruleSpot = (stage, stack, n, seat, line, from, kind) => ({stage, kind: kind || NOBODY, stack, n, seat, line: line || "open", from: from == null ? null : from});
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
    /* a seat's name stands beside its hands; a longer label (a stage, a kind of table) on a line of its own */
    return `<button class="rrow${label.length > 4 ? " long" : ""}" data-qgo="${esc(JSON.stringify(q))}" data-hands="${esc(words.join(", "))}" aria-label="${esc(label)}: ${pct(share)} of hands. Open it in Quick"><b>${esc(label)}</b><span class="hd">${groups || "no hand"}</span><i>${pct(share)}</i></button>`;
  }
  function rulesList() {
    const S = ruleSpot, row = ruleRow;
    const wide = (q) => Math.round(100 * quickShare(readAt(q), (c) => c !== "FOLD"));
    const c10 = G.clock(10, 6, 3, START_LEVEL, G.ANTE), c15 = G.clock(15, 6, 3, START_LEVEL, G.ANTE);
    return [
      {t: "12 big blinds or less: all-in or fold",
       parts: [["Nobody in before you: no call and no small raise. With antes in the pot an all-in that gets through wins a quarter of a 10bb stack. From 12, queens or better and ace-king raise small; from 13 more hands do, and Quick shows which."]]},
      {t: "The later your seat, the more hands go all-in",
       parts: [["Nobody in before you, six players, 10 big blinds, early in the tournament:", [row("UTG", S("early", 10, 6, 0)), row("HJ", S("early", 10, 6, 1)), row("CO", S("early", 10, 6, 2)), row("BTN", S("early", 10, 6, 3)), row("SB", S("early", 10, 6, 4))]],
               [`The button with other stacks, in hands out of 100: ${[5, 8, 12].map((x) => `${x}bb ${wide(S("early", x, 6, 3))}`).join(", ")}; with 15bb ${wide(S("early", 15, 6, 3))}, small raises among them.`]]},
      {t: "To call an all-in you need a much better hand",
       parts: [["You are in the big blind with 10 big blinds. The all-in came from:", [row("UTG", S("early", 10, 6, 5, "allin", 0)), row("BTN", S("early", 10, 6, 5, "allin", 3)), row("SB", S("early", 10, 6, 5, "allin", 4))]],
               ["You are on the button. The all-in came from:", [row("UTG", S("early", 10, 6, 3, "allin", 0)), row("CO", S("early", 10, 6, 3, "allin", 2))]],
               ["Low cards lose more than their odds say: the players who folded hold few aces, so the aces are still in the deck and in the hands in front of you."]]},
      {t: "A raise before you: all-in or fold",
       parts: [["Outside the big blind, never just call. 15 big blinds, you are on the button. The raise came from:", [row("UTG", S("early", 15, 6, 3, "raise", 0)), row("CO", S("early", 15, 6, 3, "raise", 2))]],
               ["You are in the small blind. The raise came from:", [row("BTN", S("early", 15, 6, 4, "raise", 3))]],
               ["In the big blind a small raise can also be called at a good price: Quick shows the hands."]]},
      {t: "Near the money: fold more to an all-in",
       parts: [["Going out now costs the prize that is a few players away. The big blind against a button all-in, 10 big blinds:", [row("Early", S("early", 10, 6, 5, "allin", 3)), row("Near the money", S("near", 10, 6, 5, "allin", 3)), row("Bubble", S("bubble", 10, 6, 5, "allin", 3))]],
               ["Your own first all-in on the bubble depends on who is behind you. The button, 10 big blinds:", [row("Unknown table", S("bubble", 10, 6, 3)), row("Table that folds", S("bubble", 10, 6, 3, "open", null, "std"))]],
               ["The wide all-ins of a bubble only work against players who fold for the prizes. At a table you know nothing about, tighten up."]]},
      {t: "In the money the brake comes off",
       parts: [["The next prize is a small step, and chips are worth nearly their face again. 10 big blinds:", [row("BTN first in", S("money", 10, 6, 3)), row("BB against BTN", S("money", 10, 6, 5, "allin", 3))]]]},
      {t: "Final table: every place is money",
       parts: [["Six left, 10 big blinds each. Calls are as tight as on the bubble:", [row("BTN first in", S("final", 10, 6, 3)), row("BB against BTN", S("final", 10, 6, 5, "allin", 3))]],
               ["The last two players both have second place: it is chips again.", [row("SB first", S("final", 10, 2, 0)), row("BB against it", S("final", 10, 2, 1, "allin", 0))]]]},
      {t: "Do not wait: the blinds are faster than they look",
       parts: [[`A level is about four hands at a table of six. From the button, a round of folding leaves ${one(c10.round)} of 10bb and ${one(c15.round)} of 15bb. And a short all-in is called: with 5 big blinds the big blind calls the button with ${wide(S("early", 5, 6, 5, "allin", 3))} hands in 100, with 10 big blinds with ${wide(S("early", 10, 6, 5, "allin", 3))}. Move in while they can still fold, with the hands of rule 2.`]]},
      {t: "Stacks far apart change the answer",
       parts: [["The lines above are for players who all have the same chips. With stacks far apart the play moves, and by a lot."],
               ["<b>You cover the players behind you.</b> Far more hands go in first: they risk their tournament and you do not. On the bubble the button with 20 big blinds against blinds of 6 moves in with two hands in three; with 12 big blinds each, with about one in eight."],
               ["<b>A much shorter stack moves all-in and you cover.</b> The price decides, not the lines of rule 3. Near the money the big blind with 15 big blinds calls an all-in of 3 with any two cards, and one of 5 with nearly every second hand."],
               ["<b>A much shorter player who is not in the hand.</b> Fold more near the money, and let that player go out first."],
               ["In Quick, tap who has more chips, under the stack: the play is then worked out with that player on twice the stack. Where one stack is far more than twice another, or a much shorter player is not in the hand, say each stack."]]},
    ];
  }
  function rulesHtml() {
    const list = rulesList();
    const rules = list.map((r, i) => `<div class="rule" id="rule-${i + 1}"><span class="no" aria-hidden="true">${i + 1}</span><div><h3>${r.t}</h3>${
      r.parts.map(([text, rows]) => `<p${rows ? ' class="lead"' : ""}>${text}</p>${rows ? rows.join("") : ""}`).join("")}</div></div>`).join("");
    const card = `<div class="card rules" id="rules-card"><h2>The rules</h2>
      <p class="hint">For a Daily Hyper table of six that you know nothing about, every player with the stack the line names. A line of hands opens in Quick with a tap: every stack and stage is there, and the other players' stacks can be said.</p>
      ${rules}
      <p class="hint rkey"><b>77+</b> sevens or better &middot; <b>A9s+</b> ace-nine suited or better &middot; <b>A5o+</b> ace-five offsuit or better &middot; the number on the right: hands out of 100. Read off this page's own tables: a study aid, like the rest.</p></div>`;
    const line = (to, no, text, tag, sub) => `<li><button data-rjump="${to}"><span class="no" aria-hidden="true">${no}</span><span>${text}${sub ? `<small>${sub}</small>` : ""}</span>${tag ? `<i>${tag}</i>` : ""}</button></li>`;
    const short = `<div class="card rshort"><span class="eyebrow">The rules in short</span><ol class="rtoc">${list.map((r, i) => line(`rule-${i + 1}`, i + 1, r.t)).join("")}</ol>${
      RV ? `<span class="eyebrow">Your mistakes in short</span><ol class="rtoc leaks">${RV.mistakes.map((m, i) => line(`leak-${i + 1}`, i + 1, esc(m.title), esc(m.tag), m.short ? esc(m.short) : "")).join("")}</ol>` : ""}</div>`;
    if (!RV) {
      const none = `<div class="card leaks" id="leaks-card"><h2>Your mistakes</h2>
        <p class="hint">Nothing yet: no tournament of yours has been reviewed.</p>
        <p>After a tournament, take its hand history and its tournament summary from PokerCraft, the same two downloads as for the Spin &amp; Gold games, and send both files in the chat. Every decision before the flop is then asked of this page's coach at the table as it was, and what it finds is written here: the costliest mistakes first, each with the hands it happened with and what to do instead.</p>
        <p class="hint">A screenshot of the lobby's prize table helps once: the places paid and the prizes are not in a hand history.</p></div>`;
      return `${short}<div class="rcols">${card}${none}</div>`;
    }
    const leaks = RV.mistakes.map((m, i) => `<div class="leak ${esc(m.level)}" id="leak-${i + 1}"><span class="tag">${esc(m.tag)}</span><h3><span class="no" aria-hidden="true">${i + 1}</span>${esc(m.title)}</h3>
      <div class="lhands" aria-label="Hands it happened with">${m.hands.map((h) => `<span>${esc(h)}</span>`).join("")}</div>
      <p>${esc(m.seen)}</p><p class="cost">${esc(m.cost)}</p>
      <p class="fix"><b>Do this</b>${esc(m.fix)}</p>
      <div class="lmore">${m.rule ? `<button class="chip small" data-rjump="rule-${m.rule | 0}">Rule ${m.rule | 0}</button>` : ""}</div></div>`).join("");
    const found = `<div class="card leaks" id="leaks-card"><h2>Your mistakes</h2>
      <p class="hint">${esc(RV.head)}</p>
      ${leaks}
      ${RV.right && RV.right.length ? `<div class="good"><h3>What you do right</h3><ul>${RV.right.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
      <p class="hint">${esc(RV.note || "")}</p></div>`;
    return `${short}<div class="rcols">${card}${found}</div>`;
  }

  /* ---------- drawing ---------- */

  function drawTop(st) {
    const v = view(), reset = $("btn-reset"), go = $("btn-next");
    if (v === "rules") return;                       // the rules have no hand: the bar's buttons are out of sight
    if (v === "quick") {
      const qn = G.seatNames(quick.n);
      reset.innerHTML = RESET_ICON + "<span>Reset</span>"; reset.classList.remove("undo");
      delete reset.dataset.act; reset.dataset.qact = "reset"; reset.setAttribute("aria-label", "Reset the quick view");
      go.innerHTML = `<span class="long">Next hand</span><span class="short">Next</span> <b>&rarr; ${qn[(quick.seat - 1 + quick.n) % quick.n]}</b>`;
      delete go.dataset.act; go.dataset.qact = "next";
      return;
    }
    const nm = names(st), next = nm[(st.seat - 1 + st.n) % st.n];
    delete reset.dataset.qact; delete go.dataset.qact; go.dataset.act = "next";
    reset.innerHTML = undo ? "Undo" : RESET_ICON + "<span>Reset</span>";
    reset.classList.toggle("undo", !!undo);
    reset.dataset.act = undo ? "undo" : "reset";
    reset.setAttribute("aria-label", undo ? "Undo the reset" : "Reset everything");
    go.innerHTML = `<span class="long">Next hand</span><span class="short">Next</span> <b>&rarr; ${next}</b>`;
  }
  let tabsDrawn = null;
  function drawTabs() {
    const v = view();
    const tab = (id, name, says) => `<button class="tab${v === id ? " on" : ""}" role="tab" aria-selected="${v === id}" data-tab="${id}"><b>${name}</b><span>${says}</span></button>`;
    const html = QK ? (TABLE_VIEW ? tab("full", "Table", "every stack<i>, solved</i>") : "") + tab("quick", "Quick", "your spot<i>, the play</i>") + tab("rules", "Rules", RV ? "<i>and </i>your mistakes" : "nine short rules") : "";
    if (html !== tabsDrawn) { $("tabs").innerHTML = html; tabsDrawn = html; }
  }
  function drawBar() { $("top").classList.toggle("away", away && !!$("mini").firstChild && view() === "full"); }
  function drawAnswer() {
    const st = state;
    $("answer").innerHTML = answerHtml(st);
    $("mini").innerHTML = miniHtml(st);
    drawBar();
    $("clock").innerHTML = clockHtml(st);
    $("plan").innerHTML = planHtml(st);
    $("chart").innerHTML = chartHtml(st);
    think();
  }
  /* A press is not drawn over: a button that is drawn again between the press and its release is another
     button, and the tap is then never counted.  While the mouse button or the finger is down the solver waits. */
  const PRESS = 1500;
  let pressed = false, pressTimer = null, drawing = false;
  function release() { clearTimeout(pressTimer); pressed = false; }
  /* A part of the page is drawn again: the field that had the keyboard there keeps it. */
  function redraw(box, html) {
    const el = document.activeElement;
    let sel = null;
    if (el && el !== document.body && box.contains(el)) {
      for (const a of el.attributes) if (a.name.startsWith("data-")) { sel = `${el.tagName.toLowerCase()}[${a.name}="${a.value.replace(/["\\]/g, "\\$&")}"]`; break; }
    }
    drawing = true;
    try { box.innerHTML = html; } finally { drawing = false; }
    const again = sel ? box.querySelector(sel) : null;
    if (again) again.focus({preventScroll: true});
  }
  function save() { try { localStorage.setItem(KEPT, JSON.stringify(state)); } catch (e) { /* a private window: nothing is kept */ } }
  function load() {
    try { const kept = JSON.parse(localStorage.getItem(KEPT) || "null"); if (kept && typeof kept === "object" && Array.isArray(kept.stacks)) state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), kept); } catch (e) { state = JSON.parse(JSON.stringify(DEFAULTS)); }
    /* Entries that are not what this page writes for the typed ones (as many as those, the paid places and the
       players left need): page 1 changed the table after this page had kept it, and carried the typed entries
       along without knowing them.  The entries as they stand are then what was typed. */
    if (state.base != null && state.entries !== Math.max(state.base, state.paid, state.left)) state.base = null;
    normalize(state);
  }
  function render() {
    normalize(state);
    const v = view(), root = $("guide");
    root.classList.toggle("quicktab", v === "quick");
    root.classList.toggle("rulestab", v === "rules");
    drawTabs();
    if (v !== "quick" && $("quick").firstChild) $("quick").innerHTML = "";
    if (v !== "rules" && $("rules").firstChild) $("rules").innerHTML = "";
    drawTop(state);
    if (v !== "full") { $("mini").innerHTML = ""; drawBar(); if (v === "quick") { quickThink(); redraw($("quick"), quickHtml(quick)); } else redraw($("rules"), rulesHtml()); return; }
    think();
    redraw($("inputs"), inputsHtml(state));
    if (!$("notes").innerHTML) $("notes").innerHTML = notesHtml();
    drawAnswer();
    save();
  }
  function forget() { if (undo) { undo = null; clearTimeout(undoTimer); } }
  function apply(patch) {
    forget();
    Object.assign(state, patch);
    if ("line" in patch && !("who" in patch)) state.who = [];
    if ("who" in patch) nameSeats(state);                // a choice that says who it was (the plan's rows)
    /* another seat of your own: a line that would now be a question goes */
    if ("seat" in patch && !("line" in patch)) { normalize(state); if (asks(state)) { state.line = "open"; state.who = []; } }
    render();
  }
  function nextHand() {
    const n = state.n, move = (a) => a.map((_, k) => a[(k + 1) % n]);
    state.stacks = move(state.stacks); state.prof = move(state.prof);
    state.seat = (state.seat - 1 + n) % n;
    Object.assign(state, {r1: null, r2: null, suited: false, line: "open", who: [], named: null, edit: null});
  }
  /* A player is not at the table for this hand (he went out, or the seat is empty): the others keep their
     order, and the seats close up toward the blinds.  One player fewer is left in the tournament. */
  function removePlayer(k) {
    const n = state.n;
    if (n <= 2 || k === state.seat || !(k >= 0 && k < n)) return;
    state.stacks.splice(k, 1); state.prof.splice(k, 1);
    if (k < state.seat) state.seat--;
    state.n = n - 1; state.edit = null; state.named = null; state.line = "open"; state.who = [];
    if (state.left > state.n) state.left--;
  }
  function setStage(stage) {
    const st = state, t = G.stageTour(stage, st.n, st.entries);
    if (stage === "final") st.left = st.n;
    else { st.left = Math.max(st.n, Math.min(st.entries, Math.round(STAGES[stage].times * st.paid))); st.avg = t.avg; }
  }
  function onClick(event) {
    const tab = event.target.closest("[data-tab],[data-q],[data-qrank],[data-qhand],[data-qact],[data-qgo],[data-rjump],[data-qwho],[data-qpad],[data-qstack],[data-qstep]");
    if (tab) { if (!tab.disabled) quickClick(tab.dataset); return; }
    const el = event.target.closest("[data-set],[data-rank],[data-act],[data-hand],[data-who],[data-caller],[data-prof],[data-less],[data-more],[data-out],[data-preset],[data-all],[data-stage]");
    if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.act === "top") { window.scrollTo({top: 0, behavior: "smooth"}); return; }
    if (d.set) { apply(JSON.parse(d.set)); return; }
    if (d.act !== "undo") forget();
    if (d.rank != null) {
      const i = +d.rank;
      if (state.r1 == null || state.r2 != null) Object.assign(state, {r1: i, r2: null, suited: false}); else state.r2 = i;
    } else if (d.hand != null) {
      const h = +d.hand, row = Math.floor(h / 13), col = h % 13;
      Object.assign(state, {r1: Math.min(row, col), r2: Math.max(row, col), suited: row < col});
    } else if (d.who != null) {
      /* while the page asks, the seats it holds are its own guess: the first tap names the seat */
      const k = +d.who;
      if (state.line === "raise" || asks(state)) state.who = [k];
      else { const at = state.who.indexOf(k); if (at >= 0) { if (state.who.length > 1) state.who.splice(at, 1); } else state.who.push(k); }
      nameSeats(state);
    } else if (d.caller != null) {
      const k = +d.caller, at = state.who.indexOf(k), told = !asks(state);
      if (at > 0) state.who.splice(at, 1); else if (at < 0) state.who.push(k);
      if (told) nameSeats(state);
    } else if (d.prof != null) {
      const k = +d.prof; state.prof[k] = PROFILE_ORDER[(PROFILE_ORDER.indexOf(state.prof[k]) + 1) % PROFILE_ORDER.length];
    } else if (d.all != null) state.prof = state.prof.map(() => d.all);
    else if (d.less != null) state.stacks[+d.less] = Math.max(0.5, state.stacks[+d.less] - 1);
    else if (d.more != null) state.stacks[+d.more] = Math.min(300, state.stacks[+d.more] + 1);
    else if (d.out != null) removePlayer(+d.out);
    else if (d.preset != null) state.stacks[state.edit != null ? state.edit : state.seat] = +d.preset;
    else if (d.stage != null) { if (has(STAGES, d.stage)) setStage(d.stage); }
    else if (d.act) {
      if (d.act === "clear") Object.assign(state, {r1: null, r2: null, suited: false});
      else if (d.act === "next") nextHand();
      else if (d.act === "blinds-up") blindsStep(1);
      else if (d.act === "blinds-down") blindsStep(-1);
      else if (d.act === "fewer") { let k = -1; for (let j = 0; j < state.n; j++) if (j !== state.seat && (k < 0 || state.stacks[j] < state.stacks[k])) k = j; removePlayer(k); }
      else if (d.act === "more" && state.n < 9) { state.stacks.unshift(fit(state.avg)); state.prof.unshift(NOBODY); state.seat++; state.n++; state.who = []; state.named = null; state.edit = null; state.line = "open"; if (state.left < state.n) state.left = state.n; }
      else if (d.act === "reset") {
        undo = JSON.stringify(state); state = JSON.parse(JSON.stringify(DEFAULTS));
        undoTimer = setTimeout(() => { undo = null; if (view() === "full" && !pressed) render(); }, 8000);
      }
      else if (d.act === "undo" && undo) { state = JSON.parse(undo); undo = null; clearTimeout(undoTimer); }
    }
    render();
  }
  /* a number that was typed (a stack, or one of the tournament's) is taken when its field is left or Enter is pressed */
  function typed(el) {
    if (drawing || !el.dataset) return;
    if (el.dataset.stack != null) {
      const k = +el.dataset.stack, v = parseFloat(el.value);
      if (!(k < state.n)) return;
      if (!(v > 0) || fit(v) === state.stacks[k]) { if (el.isConnected && el.value !== String(state.stacks[k])) el.value = state.stacks[k]; return; }
      state.stacks[k] = fit(v); forget(); render();
    } else if (el.dataset.num != null) {
      const key = el.dataset.num, v = parseFloat(el.value);
      if (!["left", "paid", "entries", "avg"].includes(key)) return;
      if (!(v > 0) || v === state[key]) { if (el.isConnected && el.value !== String(state[key])) el.value = state[key]; return; }
      state[key] = key === "avg" ? Math.round(v * 10) / 10 : Math.round(v);
      /* fewer entries than the paid places or the players left were set for: those follow.  More paid places or
         players left than entries: the entries follow while that stands, and go back to what was typed for them
         when it is put right (normalize) */
      if (key === "entries") { state.base = state.entries; if (state.left > state.entries) state.left = state.entries; if (state.paid > state.entries) state.paid = state.entries; }
      forget(); render();
    }
  }
  function onKey(event) {
    if (event.key === "Enter" && event.target.dataset && (event.target.dataset.stack != null || event.target.dataset.num != null)) { typed(event.target); return; }
    if (/^(INPUT|TEXTAREA)$/.test(event.target.tagName) || event.metaKey || event.ctrlKey || event.altKey || view() === "rules") return;
    const k = event.key.toUpperCase(), i = RANKS.indexOf(k);
    if (!(k.length === 1 && (i >= 0 || k === "S" || k === "O" || k === "N")) && event.key !== "Backspace") return;
    if (k === "N" && event.repeat) return;
    if (view() === "quick") {
      if (k.length === 1 && i >= 0) quickCard(i); else if (k === "S") quick.suited = true; else if (k === "O") quick.suited = false; else if (k === "N") quickNext();
      else Object.assign(quick, {r1: null, r2: null, suited: false});
      quickFix(quick); quickSave(); render();
      return;
    }
    if (k.length === 1 && i >= 0) { if (state.r1 == null || state.r2 != null) Object.assign(state, {r1: i, r2: null, suited: false}); else state.r2 = i; }
    else if (k === "S") state.suited = true;
    else if (k === "O") state.suited = false;
    else if (k === "N") nextHand();
    else Object.assign(state, {r1: null, r2: null, suited: false});
    forget();
    render();
  }

  function boot() {
    E = window.Spin6.create(window.SPIN6_EQ, window.SPIN6_THREE, window.HYPER_DECK);
    C = G.create(E);
    load();
    quickLoad();
    const root = $("guide");
    root.innerHTML = `<header class="top" id="top"><div class="brand">${MARK}<span class="word">Menlo<b>.bet</b></span><span class="sub">Daily Hyper</span></div>
        <div id="mini" aria-hidden="true"></div>
        <div class="tools"><button class="reset" id="btn-reset" data-act="reset"></button><button class="next" id="btn-next" data-act="next"></button></div></header>
      ${HOME ? `<nav class="twogames" aria-label="The two games of the guide"><a href="${HOME}">Spin &amp; Gold 6-max</a><span class="on" aria-current="page">Daily Hyper</span></nav>` : ""}
      <nav class="tabs" id="tabs" role="tablist" aria-label="The three views"></nav>
      <section id="quick" aria-label="The quick view"></section>
      <section id="rules" aria-label="The rules"></section>
      <div class="cols">
        <div class="col left"><section id="inputs" aria-label="The spot"></section><section id="notes"></section></div>
        <div class="col right"><section id="answer" aria-live="polite" aria-label="The answer"></section><section id="clock"></section><section id="plan"></section><section id="chart"></section></div>
      </div>
      <p class="foot">Menlo.bet quick guide &middot; GGPoker Daily Hyper &middot; a study aid &middot; page ${PAGE}${HOME ? `<br><a href="${HOME}">Spin &amp; Gold with six players</a>` : ""}</p>`;
    root.addEventListener("click", onClick);
    root.addEventListener("change", (e) => typed(e.target));
    root.addEventListener("focusout", (e) => { if (e.target.dataset && (e.target.dataset.stack != null || e.target.dataset.num != null)) typed(e.target); });
    const over = (ms) => () => { if (pressed) { clearTimeout(pressTimer); pressTimer = setTimeout(release, ms); } };
    const by = window.PointerEvent ? "pointer" : "mouse";
    document.addEventListener(by + "down", (e) => { if (e.button > 0 || e.isPrimary === false) return; pressed = true; clearTimeout(pressTimer); pressTimer = setTimeout(release, PRESS); }, true);
    document.addEventListener(by + "up", over(120), true);
    document.addEventListener("pointercancel", over(0), true);
    document.addEventListener("click", over(0), true);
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
  window.MenloHyper = {state: () => state, ask: () => ask, ready: () => !!(ask && ask.ready), settled, engine: () => E, coach: () => C, quick: () => quick, view,
                       set(patch) { Object.assign(state, patch); if ("entries" in patch && !("base" in patch)) state.base = patch.entries; if (Array.isArray(patch.who) && patch.who.length && !("named" in patch)) nameSeats(state); render(); },
                       setQuick(patch) { Object.assign(quick, patch); quickFix(quick); render(); },
                       handIndex, asks: () => asks(state), calls: () => planCalls(), quickRead, rangeWords, fig, signed, handGroups, tourOf: () => tourOf(state),
                       readAt, quickAnswer: () => quickAnswer(quick), quickState: () => quickState(quick), quickSettled: () => SP.asks(quick) || !quickSolves(quick) || !!(qask && qask.ready && qaskKey === quickKey(quick)),
                       quickKey: () => quickKey(quick), spot: SP, quickOpt: QOPT};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
