/* Menlo quick guide, Spin & Gold 6-max: the page.

   The same page as the earlier guide (cards, seat, stacks, what happened -> the play, the reason, the chart),
   for GGPoker's six-player Spin & Gold.  Nothing is read from tables here: the answer is worked out in the
   page for the table as it stands (six/engine.js, six/coach.js), a few passes between frames, so the page
   stays alive while it thinks.  It asks nobody for anything.

   The table is kept in the order of play: with six players UTG, HJ, CO, BTN, SB, BB (fewer lose the first
   ones); a player is a place in that order. */
(function () {
  "use strict";

  const PAGE = 10;
  const CLASSIC = window.MENLO_CLASSIC == null ? "classic.html" : window.MENLO_CLASSIC;      // the earlier guide, where there is one beside this page
  const RANKS = "AKQJT98765432";
  const G = window.Spin6Coach, GAMES = G.GAMES, PROFILES = G.PROFILES;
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
  const PROFILE_ORDER = ["unknown", "std", "chips", "tight", "station", "wild", "passive"];
  const NOBODY = "unknown";                      // the kind every player starts as
  const SLICE = 14;                              // milliseconds of solving between two looks at the page

  const DEFAULTS = {
    game: "x4", n: 6, seat: 3, stacks: [15, 15, 15, 15, 15, 15], prof: [NOBODY, NOBODY, NOBODY, NOBODY, NOBODY, NOBODY],
    r1: null, r2: null, suited: false, line: "open", who: [], size: 2, edit: null, drill: null,
  };
  let state = JSON.parse(JSON.stringify(DEFAULTS));
  let undo = null, undoTimer = null, notesOpen = false, away = false;

  /* ---------- small helpers ---------- */

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const set = (patch) => ` data-set="${esc(JSON.stringify(patch))}"`;
  const pct = (x) => Math.round(100 * x) + "%";
  const bbText = (x) => (Math.round(x * 10) / 10) + "bb";
  const signed = (x) => (x >= 0 ? "+" : "&minus;") + Math.abs(x).toFixed(2) + "bb";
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
  function normalize(st) {
    st.n = Math.min(6, Math.max(2, st.n | 0));
    if (!Array.isArray(st.stacks)) st.stacks = [];
    if (!Array.isArray(st.prof)) st.prof = [];
    while (st.stacks.length < st.n) st.stacks.unshift(15);
    while (st.prof.length < st.n) st.prof.unshift(NOBODY);
    st.stacks = st.stacks.slice(st.stacks.length - st.n).map((v) => Math.min(300, Math.max(0.5, Math.round((Number(v) || 15) * 10) / 10)));
    st.prof = st.prof.slice(st.prof.length - st.n).map((p) => (PROFILES[p] ? p : NOBODY));
    st.seat = Math.min(st.n - 1, Math.max(0, st.seat | 0));
    if (!GAMES[st.game]) st.game = "x4";
    if (!LINES.some((l) => l.id === st.line) || !can(st.line, st)) st.line = st.seat < st.n - 1 ? "open" : "allin";
    const ok = seatsFor(st.line, st);
    st.who = (Array.isArray(st.who) ? st.who : []).filter((k, i, a) => ok.includes(k) && a.indexOf(k) === i);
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
  function tableOf(st) {
    const prizes = GAMES[st.game].prizes;
    const profiles = st.prof.map((p, k) => (k === st.seat || p === "std" ? null : PROFILES[p].chips ? {bet: PROFILES[p].bet, call: PROFILES[p].call, chips: PROFILES[p].chips} : {bet: PROFILES[p].bet, call: PROFILES[p].call}));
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
    if (!timer && !settled()) timer = setTimeout(work, 0);
  }
  function work() {
    timer = null;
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
    if (plain && !plain.ready) { if (plain.step(SLICE)) drawAnswer(); else timer = setTimeout(work, 0); }
  }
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
    const amount = Math.abs(d).toFixed(2) + "bb";
    if (st.line === "open") {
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
    const n = st.n, h = st.seat, nm = names(st), ok = readOnly ? [] : seatsFor(st.line, st);
    const dealer = n === 2 ? 0 : n - 3;
    const at = (k, reach) => {
      const a = (90 + 360 * k / n) * Math.PI / 180;
      return `left:${(50 + 40 * reach * Math.cos(a)).toFixed(1)}%;top:${(50 + 36 * reach * Math.sin(a)).toFixed(1)}%`;
    };
    const role = (k) => {
      if (k === h) return st.line === "re_allin" ? "raised" : "you";
      if (st.line === "allin" && st.who.includes(k)) return "allin";
      if (st.line === "re_allin") return st.who.includes(k) ? "allin" : k < h ? "fold" : "wait";
      if (st.line === "raise" && st.who.includes(k)) return k === st.who[0] ? "raise" : "call";
      if (st.line === "limp" && st.who.includes(k)) return "limp";
      return k < h ? "fold" : "wait";
    };
    const TAG = {you: "You", raised: "You raised", allin: "All-in", raise: "Raise", call: "Call", limp: "Call"};
    let pods = "", chip = "";
    for (let j = 0; j < n; j++) {
      const k = (h + j) % n, r = role(k), tag = TAG[r] || (st.prof[k] !== NOBODY && k !== h ? PROFILES[st.prof[k]].label : "");
      const inner = `<b>${nm[k]}</b><u>${bbText(st.stacks[k])}</u>${tag ? `<i>${tag}</i>` : ""}`;
      if (ok.includes(k)) pods += `<button class="pod ${r} can" data-who="${k}" style="${at(j, 1)}" aria-label="${nm[k]}: ${tag || "tap to choose"}">${inner}</button>`;
      else pods += `<span class="pod ${r}" style="${at(j, 1)}">${inner}</span>`;
      if (k === dealer) chip = `<span class="dealer" style="${at(j, 0.52)}" title="Dealer button">D</span>`;
    }
    const askFor = {raise: "Tap the seat that raised.", allin: "Tap the seats that moved all-in.", limp: "Tap the seats that only called.", re_allin: "Tap the seats that moved all-in."}[st.line];
    return `<div class="map tall" role="group" aria-label="The table: ${n} players, you are ${nm[h]}"><span class="felt">${MARK.replace('role="img" aria-label="Menlo Bet"', 'aria-hidden="true"')}</span>${pods}${chip}</div>
      <p class="hint maphint">Play goes clockwise. D is the dealer button.${!readOnly && ok.length > 1 && askFor ? " " + askFor : ""}</p>`;
  }

  function inputsHtml(st) {
    const n = st.n, nm = names(st), ok = seatsFor(st.line, st);
    let sub = "";
    if (st.line === "raise") {
      sub = `<div class="sub"><span class="eyebrow">Raise from</span><div class="chips">${ok.map((k) => `<button class="chip small${st.who[0] === k ? " on" : ""}" aria-pressed="${st.who[0] === k}" data-who="${k}">${nm[k]}</button>`).join("")}</div></div>`;
      const between = ok.filter((k) => k > st.who[0]);
      if (between.length) sub += `<div class="sub"><span class="eyebrow">Callers</span><div class="chips">${between.map((k) => `<button class="chip small${st.who.includes(k) ? " on" : ""}" aria-pressed="${st.who.includes(k)}" data-caller="${k}">${nm[k]}</button>`).join("")}</div></div>`;
      sub += `<div class="sub"><span class="eyebrow">Raised to</span><div class="chips">${chipRow(SIZES.map((z) => [z, z + "bb"]), st.size, "size", true)}</div></div>`;
    } else if (st.line !== "open" && ok.length > 1) {
      const label = st.line === "limp" ? "Who called" : "All-in from";
      sub = `<div class="sub"><span class="eyebrow">${label}</span><div class="chips">${ok.map((k) => `<button class="chip small${st.who.includes(k) ? " on" : ""}" aria-pressed="${st.who.includes(k)}" data-who="${k}">${nm[k]}</button>`).join("")}</div></div>`;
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
        <p class="hint subhint">${g.label} pays ${g.prizes.join(", ").replace(/, ([^,]*)$/, " and $1")} buy-ins &middot; blinds up every ${g.level}</p>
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

  function factsHtml(st, out, h, f) {
    const list = [];
    if (f.delta != null && (st.line === "open" || st.line === "limp" || st.line === "raise")) list.push(`<span class="fact">An all-in is worth<b>${signed(f.delta)}</b></span>`);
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
  function answerHtml(st) {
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
    if (!ask || !ask.ready || ask.answer().none) return "";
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
    const n = st.n, mine = st.stacks[st.seat], c = G.clock(mine, n, st.seat, st.game), g = GAMES[st.game];
    const one = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + "bb";
    const steps = [`<span class="step"><b>${one(mine)}</b><i>now</i></span>`];
    if (c.hands > 0) steps.push(`<span class="step${c.atBlind < 6 ? " low" : ""}"><b>${one(c.atBlind)}</b><i>at your big blind, ${c.hands === 1 ? "next hand" : "in " + c.hands + " hands"}</i></span>`);
    steps.push(`<span class="step${c.round < 6 ? " low" : ""}"><b>${c.gone ? "0" : one(c.round)}</b><i>after a round of folding</i></span>`);
    const say = c.gone || c.round < 1.5 ? "The blinds take this stack within a round: whatever the chart plays before the big blind reaches you, play it."
      : c.round < 6 ? `A round of folding leaves ${one(c.round)}: a stack that nearly any hand calls. Do not pass a play the chart gives you.`
      : `A round of folding costs ${one(mine - c.round)} of what you count your stack in.`;
    return `<div class="card clock"><span class="eyebrow">Blinds clock &middot; ${g.label} &middot; a level every ${g.level}</span>
      <div class="steps">${steps.join('<span class="to" aria-hidden="true"></span>')}</div><p class="rule">${say}</p></div>`;
  }

  function notesHtml() {
    return `<details class="card notes" id="notes-box"${notesOpen ? " open" : ""}><summary><span class="title">How to read it</span><span class="hint">and what it is made of</span></summary>
      <div class="body">
        <p><b>The game</b> is GGPoker's Spin &amp; Gold with six players. Unlike the three-player game, it pays second place in almost every game: x4 pays 2.5 and 1.5 buy-ins, x6 pays 4 and 2, x8 pays 5 and 3; x10 and x20 pay three places. So chips are not money: going out costs more than doubling up wins, and every answer here counts the prizes (the ICM model, with GGPoker's rule that of two players out in the same hand the one who had more chips finishes higher).</p>
        <p><b>What that does to the play</b>: among players who all count the prizes, calls of an all-in get much tighter as the money gets near, most of all with three players left, and the player who moves in first gets through: the small blind against one big blind then moves in with most hands. Many players do not fold that way: they call as they would for chips. Against them those all-ins lose, and what is left is tighter than a chart for chips, not wider. With six players and 15 big blinds it is close to ordinary short-stack play.</p>
        <p><b>Stacks</b>: every player's, in big blinds, as the table shows them. Tap a seat's name and the number buttons set that seat. Next hand moves the button on, and every stack and kind of player with its player. When a player is out, tap the &times; on his row.</p>
        <p><b>The answer is worked out here</b>, for the table as it stands: a solver finds, for these stacks and prizes, ranges for every player that are best replies to one another (every player moving all-in or folding), and reads your hand off them. It takes a moment with six players. The numbers are in big blinds' worth of prize money: what the play adds to your share of the prizes, counted as chips. Heads-up they are small: most of the prize money is already won.</p>
        <p><b>The kind of player</b> (the word beside each stack: tap it to change it) says what that player's ranges are taken to be, and the answer is the best play against them. Unknown, the kind every player starts as: taken to play the solved ranges seven times in ten and to play for chips the other three. Of the guesses tried in simulated games, that one gave up least whichever kind the table turned out to be. Solid: plays the solved ranges, and so folds for the prizes. For chips: takes no account of the prizes; the ranges are those of this table solved for chips alone, which call an all-in with about one and a half times the solved hands at the start of a game and with up to five times as many when three players are left. Tight: moves in and calls with 0.7 times the solved hands. Calls wide: calls an all-in with 1.6 times. Wild: moves in with 1.6 times and calls with 1.5 times. Passive: moves in with 0.6 times, calls with 1.3 times. Where the kinds change a play, the answer says what it would be against solid players, and the chart marks those hands with a dot.</p>
        <p><b>Which kind a player is</b>, once you have seen it twice. For chips: near the money, called an all-in with a hand that is a call for the chips in the pot and not for the prizes (under a call the page gives both: what it needs, and what it would need by chips alone). Solid: near the money, folded hands like that, round after round. Tight: folds round after round from the first hand and shows only strong hands. Calls wide: showed a weak hand after calling an all-in early in the game too. Wild: raises or moves in with most hands. Passive: only calls before the flop and seldom raises. Until then, Unknown.</p>
        <p><b>With 13 big blinds or more</b>, first in, the hands of the seat's opening range that do not earn as an all-in raise small instead, and the page says what to do if a player then moves all-in. The opening ranges are written by hand for a game without an ante; they are not solved. A raise or a call in front of you is answered by what an all-in over it is worth; in the big blind also by the price of a call.</p>
        <p><b>The drill</b> (the button at the top) deals a spot at random and asks for your play before it shows its own, and keeps the score. Against: the players of its spots are unknown (as at a table you sit down at), solid, play for chips, or are each one of the two (the question says who); each choice keeps its own score. Leaving the drill (the same button) leaves its last spot on the page, the kinds of its players with it, so that you can look at the whole chart; Reset puts every choice back.</p>
        <p><b>Checked</b> against an exact solver that deals real cards: on tables of three to six players with these prizes the answers differ by less than a thousandth of a big blind a decision on average. What it does not know: play after the flop, and that the blinds go up (the blinds clock shows what waiting costs).</p>
        <p>A study aid. GGPoker and most other sites do not allow charts or outside help while you play for real money.</p>
      </div></details>`;
  }

  function drawTop(st) {
    const nm = names(st), next = nm[(st.seat - 1 + st.n) % st.n], drill = $("btn-drill"), reset = $("btn-reset"), go = $("btn-next");
    drill.textContent = st.drill ? "Leave" : "Drill";
    drill.classList.toggle("undo", !!st.drill);
    drill.setAttribute("aria-label", st.drill ? "Leave the drill" : "Drill: random spots, your play first");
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
  function dealSpot(table) {
    const n = pick([[6, 3], [5, 2], [4, 2], [3, 3], [2, 1]]), game = pick([["x4", 5], ["x6", 4], ["x10", 1]]);
    /* all the chips of the game among the players left, at a blind level that fits how many are left */
    const lo = {6: 0, 5: 1, 4: 2, 3: 3, 2: 4}[n], bb = G.BLINDS[lo + rnd(4)], chips = 6 * GAMES[game].chips;
    const parts = []; let sum = 0;
    for (let k = 0; k < n; k++) { const x = -Math.log(1 - Math.random()) - Math.log(1 - Math.random()) + 0.25; parts.push(x); sum += x; }
    const stacks = parts.map((x) => Math.min(60, Math.max(1, Math.round(2 * chips * x / sum / bb) / 2)));
    const seat = rnd(n);
    const line = seat === n - 1 ? "allin" : seat === 0 ? "open" : pick([["open", 6], ["allin", 4]]);
    const who = line === "allin" ? [pick(seatsFor("allin", {seat, n}).map((k) => [k, 1 + k]))] : [];
    const prof = stacks.map(() => (table === "mixed" ? (Math.random() < 0.5 ? "chips" : "std") : table));
    return {game, n, seat, stacks, prof, line, who, size: 2};
  }
  function drillDeal(table) {
    const was = state.drill || {}, isTable = (t) => DRILL_TABLES.some((x) => x[0] === t), last = isTable(was.table) ? was.table : NOBODY;
    if (!isTable(table)) table = last;
    /* a score for each choice of players: the one that was being played is put away, the chosen one taken up */
    const scores = Object.assign({}, was.scores);
    if (was.score) scores[last] = was.score;
    const score = scores[table] || {n: 0, right: 0, lost: 0};
    scores[table] = score;
    Object.assign(state, dealSpot(table), {r1: null, r2: null, suited: false, edit: null, drill: {score, scores, hand: null, said: null, table}});
    normalize(state);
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
      const d = Math.abs(out.delta[h]);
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
      const options = st.line === "open" ? (out.raises ? ["ALLIN", "RAISE", "FOLD"] : ["ALLIN", "FOLD"]) : ["CALL", "FOLD"];
      const label = {ALLIN: "All-in", RAISE: "Raise", RAISE_CALL: "Raise", FOLD: "Fold", CALL: out.over ? "All-in" : "Call"};
      if (d.said == null) body = `<p class="ask">You hold <b>${esc(handName(d.hand))}</b></p><p class="rule">${esc(spotTitle(st))}.${esc(kindsLine(st))} Your play?</p>
        <div class="choices">${options.map((o) => `<button class="choice ${o === "FOLD" ? "fold" : "go"}" data-say="${o}">${label[o]}</button>`).join("")}</div>`;
      else {
        const code = out.code[d.hand], play = label[code].toLowerCase();
        const verdict = d.right ? (d.same ? `Right: ${play}.` : `Good enough: the page has ${play}, and your play is nearly as good.`)
          : `The play is ${play}: you said ${label[d.said].toLowerCase()}.${d.cost ? ` That gives up ${d.cost.toFixed(2)}bb.` : ""}`;
        body = `<p class="ask ${d.right ? "good" : "bad"}"><b>${esc(handName(d.hand))}</b> ${verdict}</p>
          <p class="rule">${reason(st, out, d.hand, ask.facts(d.hand))}${versus(out, d.hand)}</p>
          <button class="choice go wide" data-act="deal">Next spot</button>`;
      }
    }
    const tables = DRILL_TABLES.map(([id, label]) => `<button class="chip small${d.table === id ? " on" : ""}" aria-pressed="${d.table === id}" data-table="${id}">${label}</button>`).join("");
    return `<div class="card drill"><div class="head"><span class="eyebrow">Drill</span><span class="hint">${score}</span></div>
      <div class="sub against"><span class="eyebrow">Against</span><div class="chips">${tables}</div></div>
      ${mapHtml(st, true)}
      <p class="hint center">${GAMES[st.game].label} pays ${GAMES[st.game].prizes.join(", ").replace(/, ([^,]*)$/, " and $1")} buy-ins &middot; you are ${nm[st.seat]} with ${bbText(st.stacks[st.seat])}</p>
      ${body}</div>`;
  }
  function drillSay(said) {
    const d = state.drill;
    if (!d || d.said != null || d.hand == null || !ask || !ask.ready) return;
    const out = ask.answer(), code = out.code[d.hand], delta = out.delta[d.hand];
    const same = said === code || (said === "RAISE" && code === "RAISE_CALL") || (said === "CALL" && code === "ALLIN" && !!out.over);
    /* what the miss gives up, where the page can price it: an all-in or a call against a fold */
    let cost = 0;
    if (!same && !out.close[d.hand]) {
      if (state.line !== "open") cost = Math.abs(delta);
      else if (said === "ALLIN") cost = Math.max(0, -delta);
      else if (said === "FOLD") cost = Math.max(0, delta);
    }
    /* an all-in that earns, where the page raises small: the page cannot price the one against the other */
    const fine = state.line === "open" && said === "ALLIN" && (code === "RAISE" || code === "RAISE_CALL") && delta > 0;
    d.said = said; d.same = same; d.right = same || fine || !!out.close[d.hand]; d.cost = cost;
    d.score.n++; if (d.right) d.score.right++; d.score.lost += cost;
  }

  /* ---------- state, events ---------- */

  /* Kept under a name of its own.  Page 8 keeps its choices under KEPT_8 and knows nothing of the kinds
     added since: a copy of it that runs later (the site gone back a page) must not write over these. */
  const KEPT = "menlo.six.v2", KEPT_8 = "menlo.six.v1";
  function save() { try { localStorage.setItem(KEPT, JSON.stringify(state)); } catch (e) { /* a private window: nothing is kept */ } }
  function load() {
    try {
      let s = JSON.parse(localStorage.getItem(KEPT) || "null");
      if (!s || typeof s !== "object") {
        /* nothing of this page's yet: what page 8 kept, where every player started as what is now Solid
           because nothing was known of them */
        s = JSON.parse(localStorage.getItem(KEPT_8) || "null");
        if (s && typeof s === "object" && s.kinds !== 2) { if (Array.isArray(s.prof)) s.prof = s.prof.map((p) => (p === "std" ? NOBODY : p)); s.drill = null; }
      }
      if (s && typeof s === "object") { delete s.kinds; state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), s); }
    } catch (e) { /* start afresh */ }
    if (state.drill && !(state.drill.score && state.drill.hand != null)) state.drill = null;
    normalize(state);
  }
  /* the bar carries the answer only while the answer is out of sight, and only when there is one to carry */
  function drawBar() { $("top").classList.toggle("away", away && !!$("mini").firstChild); }
  /* the parts that follow the answer: drawn again whenever the solver has something new to say */
  function drawAnswer() {
    const st = state, drill = st.drill, open = !drill || drill.said != null;
    if (drill) $("inputs").innerHTML = drillHtml(st);
    $("answer").innerHTML = open ? answerHtml(st) : "";
    $("mini").innerHTML = miniHtml(st);
    drawBar();
    $("clock").innerHTML = drill ? "" : clockHtml(st);
    $("plan").innerHTML = drill ? "" : planHtml(st);
    $("chart").innerHTML = open ? chartHtml(st) : "";
    think();
  }
  function render() {
    normalize(state);
    think();
    drawTop(state);
    if (!state.drill) {
      /* the choices are drawn again: the one that had the keyboard keeps it */
      const el = document.activeElement, box = $("inputs");
      let sel = null;
      if (el && el !== document.body && box.contains(el)) {
        for (const a of el.attributes) if (a.name.startsWith("data-")) { sel = `${el.tagName.toLowerCase()}[${a.name}="${a.value.replace(/["\\]/g, "\\$&")}"]`; break; }
      }
      box.innerHTML = inputsHtml(state);
      if (sel) { const again = box.querySelector(sel); if (again) again.focus({preventScroll: true}); }
    }
    if (!$("notes").innerHTML) $("notes").innerHTML = notesHtml();
    drawAnswer();
    save();
  }
  function apply(patch) {
    forget();
    Object.assign(state, patch);
    if ("line" in patch && !("who" in patch)) state.who = [];
    render();
  }
  function forget() { if (undo) { undo = null; clearTimeout(undoTimer); } }
  function nextHand() {
    const n = state.n, move = (a) => a.map((_, k) => a[(k + 1) % n]);
    state.stacks = move(state.stacks); state.prof = move(state.prof);
    state.seat = (state.seat - 1 + n) % n;
    Object.assign(state, {r1: null, r2: null, suited: false, line: "open", who: [], edit: null});
  }
  /* a player is out: the players before him are one seat nearer the button */
  function removePlayer(k) {
    if (state.n <= 2 || k === state.seat || !(k >= 0 && k < state.n)) return;
    state.stacks.splice(k, 1); state.prof.splice(k, 1);
    if (k < state.seat) state.seat--;
    state.n--; state.who = []; state.edit = null;
  }
  function onClick(event) {
    const el = event.target.closest("[data-set],[data-rank],[data-act],[data-hand],[data-who],[data-caller],[data-prof],[data-less],[data-more],[data-out],[data-preset],[data-all],[data-say],[data-table]");
    if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.set) return apply(JSON.parse(d.set));
    if (d.act === "top") { window.scrollTo({top: 0, behavior: "smooth"}); return; }
    if (d.act !== "undo") forget();
    if (d.rank != null) {
      const i = +d.rank;
      if (state.r1 == null || state.r2 != null) Object.assign(state, {r1: i, r2: null, suited: false}); else state.r2 = i;
    } else if (d.hand != null) {
      const h = +d.hand, row = Math.floor(h / 13), col = h % 13;
      Object.assign(state, {r1: Math.min(row, col), r2: Math.max(row, col), suited: row < col});
    } else if (d.who != null) {
      const k = +d.who;
      if (state.line === "raise") state.who = [k];
      else { const at = state.who.indexOf(k); if (at >= 0) { if (state.who.length > 1) state.who.splice(at, 1); } else state.who.push(k); }
    } else if (d.caller != null) {
      const k = +d.caller, at = state.who.indexOf(k);
      if (at > 0) state.who.splice(at, 1); else if (at < 0) state.who.push(k);
    } else if (d.prof != null) {
      const k = +d.prof; state.prof[k] = PROFILE_ORDER[(PROFILE_ORDER.indexOf(state.prof[k]) + 1) % PROFILE_ORDER.length];
    } else if (d.all != null) state.prof = state.prof.map(() => d.all);
    else if (d.less != null) state.stacks[+d.less] = Math.max(0.5, state.stacks[+d.less] - 1);
    else if (d.more != null) state.stacks[+d.more] = Math.min(300, state.stacks[+d.more] + 1);
    else if (d.out != null) removePlayer(+d.out);
    else if (d.preset != null) state.stacks[state.edit != null ? state.edit : state.seat] = +d.preset;
    else if (d.say != null) drillSay(d.say);
    else if (d.table != null) drillDeal(d.table);
    else if (d.act) {
      if (d.act === "clear") Object.assign(state, {r1: null, r2: null, suited: false});
      else if (d.act === "next") { if (state.drill) drillDeal(); else nextHand(); }
      else if (d.act === "deal") drillDeal();
      else if (d.act === "drill") { if (state.drill) { state.drill = null; Object.assign(state, {r1: null, r2: null, suited: false}); } else drillDeal(); }
      else if (d.act === "fewer") { let k = -1; for (let j = 0; j < state.n; j++) if (j !== state.seat && (k < 0 || state.stacks[j] < state.stacks[k])) k = j; removePlayer(k); }
      else if (d.act === "more" && state.n < 6) { state.stacks.unshift(15); state.prof.unshift(NOBODY); state.seat++; state.n++; state.who = []; state.edit = null; }
      else if (d.act === "reset") { undo = JSON.stringify(state); state = JSON.parse(JSON.stringify(DEFAULTS)); undoTimer = setTimeout(() => { undo = null; render(); }, 8000); }
      else if (d.act === "undo" && undo) { state = JSON.parse(undo); undo = null; clearTimeout(undoTimer); }
    }
    render();
  }
  function onChange(event) {
    const el = event.target;
    if (el.dataset && el.dataset.stack != null) {
      const v = parseFloat(el.value);
      if (v > 0) { state.stacks[+el.dataset.stack] = v; forget(); render(); }
      else el.value = state.stacks[+el.dataset.stack];
    }
  }
  function onKey(event) {
    if (event.target.tagName === "INPUT" || event.metaKey || event.ctrlKey || event.altKey || state.drill) return;
    const k = event.key.toUpperCase(), i = RANKS.indexOf(k);
    if (k.length === 1 && i >= 0) { if (state.r1 == null || state.r2 != null) Object.assign(state, {r1: i, r2: null, suited: false}); else state.r2 = i; }
    else if (k === "S") state.suited = true;
    else if (k === "O") state.suited = false;
    else if (k === "N") nextHand();
    else if (event.key === "Backspace") Object.assign(state, {r1: null, r2: null, suited: false});
    else return;
    forget();
    render();
  }

  function boot() {
    E = window.Spin6.create(window.SPIN6_EQ, window.SPIN6_THREE);
    C = G.create(E);
    load();
    const root = $("guide");
    /* The bar at the top stays in the window while the page scrolls: Reset and Next hand are always one tap
       away.  While the answer is out of sight the bar shows it in one line where the name was. */
    root.innerHTML = `<header class="top" id="top"><div class="brand">${MARK}<span class="word">Menlo<b>.bet</b></span><span class="sub">Spin &amp; Gold 6-max</span></div>
        <div id="mini" aria-hidden="true"></div>
        <div class="tools"><button class="reset drillbtn" id="btn-drill" data-act="drill"></button><button class="reset" id="btn-reset" data-act="reset"></button><button class="next" id="btn-next" data-act="next"></button></div></header>
      <div class="cols">
        <div class="col left"><section id="inputs" aria-label="The spot"></section><section id="notes"></section></div>
        <div class="col right"><section id="answer" aria-live="polite" aria-label="The answer"></section><section id="clock"></section><section id="plan"></section><section id="chart"></section></div>
      </div>
      <p class="foot">Menlo.bet quick guide &middot; Spin &amp; Gold 6-max &middot; a study aid &middot; page ${PAGE}${CLASSIC ? `<br><a href="${CLASSIC}">Tournaments and three-player spins: the earlier guide</a>` : ""}</p>`;
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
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
                     set(patch) { Object.assign(state, patch); render(); }, handIndex};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
