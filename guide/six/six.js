/* Menlo quick guide, Spin & Gold 6-max: the page.

   The same page as the earlier guide (cards, seat, stacks, what happened -> the play, the reason, the chart),
   for GGPoker's six-player Spin & Gold.  Nothing is read from tables here: the answer is worked out in the
   page for the table as it stands (six/engine.js, six/coach.js), a few passes between frames, so the page
   stays alive while it thinks.  It asks nobody for anything.

   The table is kept in the order of play: with six players UTG, HJ, CO, BTN, SB, BB (fewer lose the first
   ones); a player is a place in that order. */
(function () {
  "use strict";

  const PAGE = 8;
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
  const SIZES = [2, 2.5, 3];
  const PROFILE_ORDER = ["std", "tight", "station", "wild", "passive"];

  const DEFAULTS = {
    game: "x4", n: 6, seat: 3, stacks: [15, 15, 15, 15, 15, 15], prof: ["std", "std", "std", "std", "std", "std"],
    r1: null, r2: null, suited: false, line: "open", who: [], size: 2, edit: null, drill: null,
  };
  let state = JSON.parse(JSON.stringify(DEFAULTS));
  let undo = null, undoTimer = null, notesOpen = false;

  /* ---------- small helpers ---------- */

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const set = (patch) => ` data-set="${esc(JSON.stringify(patch))}"`;
  const pct = (x) => Math.round(100 * x) + "%";
  const bbText = (x) => (Math.round(x * 10) / 10) + "bb";
  const signed = (x) => (x >= 0 ? "+" : "&minus;") + Math.abs(x).toFixed(2) + "bb";
  const names = (st) => G.seatNames(st.n);
  const handName = (h) => C.HANDS[h];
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
    while (st.stacks.length < st.n) { st.stacks.unshift(15); st.prof.unshift("std"); }
    st.stacks = st.stacks.slice(st.stacks.length - st.n).map((v) => Math.min(300, Math.max(0.5, Math.round((Number(v) || 15) * 10) / 10)));
    st.prof = st.prof.slice(st.prof.length - st.n).map((p) => (PROFILES[p] ? p : "std"));
    st.seat = Math.min(st.n - 1, Math.max(0, st.seat | 0));
    if (!GAMES[st.game]) st.game = "x4";
    if (!LINES.some((l) => l.id === st.line) || !can(st.line, st)) st.line = st.seat < st.n - 1 ? "open" : "allin";
    const ok = seatsFor(st.line, st);
    st.who = (st.who || []).filter((k, i, a) => ok.includes(k) && a.indexOf(k) === i);
    if (st.line === "raise") {
      /* the raiser first, then the players between him and you who called */
      const raiser = st.who.length ? st.who[0] : ok[ok.length - 1];
      st.who = [raiser].concat(st.who.slice(1).filter((k) => k > raiser).sort((a, b) => a - b));
    } else if (st.line !== "open") {
      if (!st.who.length) st.who = [st.line === "re_allin" ? ok[ok.length - 1] : ok[ok.length - 1]];
      st.who.sort((a, b) => a - b);
    }
    if (!SIZES.includes(st.size)) st.size = 2;
    if (st.edit != null && (st.edit < 0 || st.edit >= st.n)) st.edit = null;
    return st;
  }

  /* ---------- the question the page asks the coach ---------- */

  const tables = new Map();
  function tableOf(st) {
    const prizes = GAMES[st.game].prizes;
    const profiles = st.prof.map((p, k) => (k === st.seat || p === "std" ? null : {bet: PROFILES[p].bet, call: PROFILES[p].call}));
    const key = JSON.stringify([st.stacks, prizes, profiles]);
    let t = tables.get(key);
    if (!t) {
      if (tables.size > 6) tables.delete(tables.keys().next().value);
      t = C.table({stacks: st.stacks, prizes, profiles});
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
  function think() {
    const key = JSON.stringify([state.game, state.stacks, state.prof, state.seat, state.line, state.who, state.size]);
    if (key !== askKey) { askKey = key; ask = tableOf(state).ask(queryOf(state)); plan = null; }
    if (!timer && !(ask.ready && (!plan || plan.run.done))) timer = setTimeout(work, 0);
  }
  function work() {
    timer = null;
    if (!ask) return;
    if (!ask.ready) {
      if (ask.step(14)) { drawAnswer(); } else { const bar = $("progress"); if (bar) bar.style.width = Math.round(100 * ask.progress()) + "%"; }
      timer = setTimeout(work, 0);
      return;
    }
    if (plan && !plan.run.done) {
      if (tableOf(state).advance(plan.run, 14)) drawAnswer(); else timer = setTimeout(work, 0);
    }
  }

  /* ---------- words ---------- */

  function spotTitle(st) {
    const nm = names(st), me = nm[st.seat], list = (a) => a.map((k) => nm[k]).join(" and ");
    switch (st.line) {
      case "open": return `${me}, first in`;
      case "allin": return `${me} against ${st.who.length > 1 ? "all-ins from " : "a "}${list(st.who)}${st.who.length > 1 ? "" : " all-in"}`;
      case "raise": return `${me} against a ${nm[st.who[0]]} raise to ${st.size}bb` + (st.who.length > 1 ? `, ${list(st.who.slice(1))} called` : "");
      case "limp": return `${me} behind ${list(st.who)}, who only called`;
      case "re_allin": return `${me} raised to ${st.size}bb, ${list(st.who)} all-in`;
    }
    return me;
  }
  function reason(st, out, h, f) {
    const hand = handName(h), code = out.code[h], d = out.delta ? out.delta[h] : 0, eff = bbText(out.eff), nm = names(st);
    const closeTail = out.close[h] ? " Close: the other play is nearly as good." : "";
    const through = f.through != null ? ` It gets through ${pct(f.through)} of the time` + (f.called != null ? ` and has about ${pct(f.called)} when called.` : ".") : "";
    if (st.line === "open") {
      if (code === "ALLIN") return `All-in: with ${eff} in play ${hand} gains ${Math.abs(d).toFixed(2)}bb of prize money by moving in.${through}${closeTail}`;
      if (code === "RAISE_CALL") return `Raise to ${out.size}bb and call any all-in: a premium hand, and the small raise invites an all-in from worse.`;
      if (code === "RAISE") return `Raise to ${out.size}bb: ${hand} is in the ${nm[st.seat]} opening range (${pct(out.rowWidth)} of hands) and earns nothing as an all-in here (${signed(d)}). Fold to an all-in unless the lines below say call.`;
      if (out.eff >= 13) return `Fold: ${hand} is outside the ${nm[st.seat]} opening range (${pct(out.rowWidth)} of hands), and the all-in does not earn (${signed(d)}).`;
      return `Fold: with ${eff} in play, moving in with ${hand} loses ${Math.abs(d).toFixed(2)}bb of prize money.${through}${closeTail}`;
    }
    if (st.line === "allin" || st.line === "re_allin") {
      const eq = f.equity != null ? ` You have about ${pct(f.equity)} against the hands they move in with` : "";
      const need = f.need != null ? `, and a call needs ${pct(f.need)}` + (f.chips != null && f.need - f.chips > 0.015 ? `: ${pct(f.chips)} by the chips, and the rest because going out costs more than doubling up wins` : "") + "." : eq ? "." : "";
      const verb = code === "ALLIN" ? "All-in (a call, and it shuts out the players behind)" : code === "CALL" ? "Call" : "Fold";
      return `${verb}: ${code === "FOLD" ? "calling loses" : "calling gains"} ${Math.abs(d).toFixed(2)}bb of prize money.${eq}${need}${closeTail}`;
    }
    if (st.line === "raise") {
      const price = ` The price of a call is ${pct(out.price)}.`;
      if (code === "ALLIN") return `All-in over the raise: worth ${Math.abs(d).toFixed(2)}bb more than folding.${through}${closeTail}`;
      if (code === "CALL") return `Call:${price.replace(" The", " the").replace(".", "")}, and ${hand} keeps enough of its equity after the flop against the hands a ${nm[out.raiser]} raises (${pct(out.raiseWidth)} of hands).${d > 0 ? " The all-in earns too, but less." : ""}${closeTail}`;
      return `Fold: an all-in over the raise loses ${Math.abs(d).toFixed(2)}bb${st.seat === st.n - 1 ? ", and the hand is too weak for the call's price" : ""}.${st.seat === st.n - 1 ? price : ""}${closeTail}`;
    }
    if (code === "ALLIN") return `All-in over the call${st.who.length > 1 ? "s" : ""}: worth ${Math.abs(d).toFixed(2)}bb more than ${st.seat === st.n - 1 ? "the free flop" : "folding"}.${through}${closeTail}`;
    if (code === "CHECK") return `Check: the flop is free, and moving in would give up ${Math.abs(d).toFixed(2)}bb.${closeTail}`;
    if (code === "LIMP") return `Call the half blind: the price is good enough for ${hand}, and an all-in does not earn. Fold to a raise.`;
    return `Fold: moving in loses ${Math.abs(d).toFixed(2)}bb.${closeTail}`;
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
      const k = (h + j) % n, r = role(k), tag = TAG[r] || (st.prof[k] !== "std" && k !== h ? PROFILES[st.prof[k]].label : "");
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
      sub = `<div class="sub"><span class="eyebrow">Raise from</span><div class="chips">${ok.map((k) => `<button class="chip small${st.who[0] === k ? " on" : ""}" data-who="${k}">${nm[k]}</button>`).join("")}</div></div>`;
      const between = ok.filter((k) => k > st.who[0]);
      if (between.length) sub += `<div class="sub"><span class="eyebrow">Callers</span><div class="chips">${between.map((k) => `<button class="chip small${st.who.includes(k) ? " on" : ""}" data-caller="${k}">${nm[k]}</button>`).join("")}</div></div>`;
      sub += `<div class="sub"><span class="eyebrow">Raised to</span><div class="chips">${chipRow(SIZES.map((z) => [z, z + "bb"]), st.size, "size", true)}</div></div>`;
    } else if (st.line !== "open" && ok.length > 1) {
      const label = st.line === "limp" ? "Who called" : "All-in from";
      sub = `<div class="sub"><span class="eyebrow">${label}</span><div class="chips">${ok.map((k) => `<button class="chip small${st.who.includes(k) ? " on" : ""}" data-who="${k}">${nm[k]}</button>`).join("")}</div></div>`;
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
    const all = st.prof.every((p, k) => k === st.seat || p === st.prof[st.seat === 0 ? 1 : 0]) ? st.prof[st.seat === 0 ? 1 : 0] : null;
    const g = GAMES[st.game], prizes = g.prizes.map((p) => "x" + p).join(", ");
    return `<div class="card">
      <div class="field game">
        <div class="head"><span class="eyebrow">The wheel</span><span class="hint">prizes in buy-ins: ${prizes} &middot; blinds up every ${g.level}</span></div>
        <div class="chips">${chipRow(Object.keys(GAMES).map((k) => [k, GAMES[k].label]), st.game, "game")}</div>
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
          <span class="stepper small" role="group" aria-label="Players at the table"><button data-act="fewer" aria-label="One player fewer">&minus;</button><span class="val">${n}</span><button data-act="more" aria-label="One player more">+</button><span class="hint">players</span></span></div>
        <div class="seats">${chipRow(nm.map((name, k) => [k, name]), st.seat, "seat")}</div>
        ${mapHtml(st)}
      </div>
      <div class="field">
        <div class="head"><span class="eyebrow">Stacks and players</span><span class="hint">big blinds, as the table shows them</span></div>
        <div class="sstacks six">${rows}</div>
        <div class="presets">${PRESETS.map((p) => `<button class="chip small${st.stacks[edit] === p ? " on" : ""}" data-preset="${p}">${p}</button>`).join("")}</div>
        <p class="hint subhint">The number buttons set ${edit === st.seat ? "your stack" : nm[edit] + "'s stack"}: tap a seat's name to choose another. The word beside a player is the kind of player he is: tap it to change it. &times; takes a player who is out off the table.</p>
      </div>
      <div class="field">
        <div class="sub" style="margin-top:0"><span class="eyebrow">Everybody</span><div class="chips">${PROFILE_ORDER.map((p) => `<button class="chip small${all === p ? " on" : ""}" data-all="${p}">${PROFILES[p].label}</button>`).join("")}</div></div>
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

  function answerHtml(st) {
    const n = st.n, nm = names(st), h = handIndex(st);
    const where = `${nm[st.seat]} &middot; ${st.stacks.map((v) => Math.round(v * 10) / 10).join("/")}bb &middot; ${GAMES[st.game].label}`;
    if (!ask || !ask.ready) {
      return `<div class="slab idle"><div class="spot"><span>${h != null ? `<b>${esc(handName(h))}</b> &middot; ` : ""}${esc(spotTitle(st))}</span><span>${where}</span></div>
        <div class="row"><span class="verb">Working it out&hellip;</span></div>
        <div class="why">Solving this table for these stacks and prizes.</div><div class="bar"><span id="progress" style="width:${Math.round(100 * (ask ? ask.progress() : 0))}%"></span></div></div>`;
    }
    const out = ask.answer();
    if (out.none) return `<div class="slab idle"><div class="spot"><span>${esc(spotTitle(st))}</span><span>${where}</span></div><div class="row"><span class="verb">Nothing to decide</span></div><div class="why">${esc(out.none)}</div></div>`;
    if (h == null) {
      const sh = shares(out), parts = Object.keys(sh).filter((k) => k !== "Fold").map((k) => `${k.toLowerCase()} ${pct(sh[k])}`);
      return `<div class="slab idle"><div class="spot"><span>${esc(spotTitle(st))}</span><span>${where}</span></div>
        <div class="row"><span class="verb">${st.r1 != null ? RANKS[st.r1] + " and&hellip;" : "Your cards?"}</span></div>
        <div class="why">${parts.length ? "Here: " + esc(parts.join(", ")) + "." : "Every hand folds here."} Tap two ranks.</div></div>`;
    }
    const code = out.code[h], f = ask.facts(h);
    const cls = ATTACK.includes(code) ? "attack" : code === "FOLD" ? "fold" : "passive";
    const size = (code === "RAISE" || code === "RAISE_CALL") && out.size ? `to ${out.size}bb` : "";
    const tags = [];
    if (code === "RAISE_CALL") tags.push("call any all-in");
    if (out.close[h]) tags.push("close");
    return `<div class="slab ${cls}"><div class="spot"><span><b>${esc(handName(h))}</b> &middot; ${esc(spotTitle(st))}</span><span>${where}</span></div>
      <div class="row"><span class="verb">${VERB[code]}</span>${size ? `<span class="size">${size}</span>` : ""}${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
      <div class="why">${reason(st, out, h, f)}</div>${factsHtml(st, out, h, f)}</div>`;
  }
  function shares(out) {
    const sh = {};
    for (let h = 0; h < 169; h++) { const k = LEGEND[out.code[h]]; sh[k] = (sh[k] || 0) + (h % 14 === 0 ? 6 : Math.floor(h / 13) < h % 13 ? 4 : 12) / 1326; }
    return sh;
  }

  function chartHtml(st) {
    if (!ask || !ask.ready || ask.answer().none) return "";
    const out = ask.answer(), me = handIndex(st), sh = shares(out);
    let cells = "";
    for (let h = 0; h < 169; h++) {
      const code = out.code[h];
      const band = me == null && st.r1 != null && (Math.floor(h / 13) === st.r1 || h % 13 === st.r1);
      cells += `<button class="cell ${KIND[code]}${out.close[h] ? " close" : ""}${h === me ? " me" : ""}${band ? " band" : ""}" data-hand="${h}" aria-label="${handName(h)}: ${LEGEND[code]}${out.close[h] ? ", close" : ""}">${handName(h).slice(0, 2)}</button>`;
    }
    const order = ["Raise", "Raise, call an all-in", "All-in", "Call", "Check", "Fold"], kinds = {"Raise": "r", "Raise, call an all-in": "rc", "All-in": "j", "Call": "c", "Check": "k", "Fold": "f"};
    const legend = order.filter((k) => sh[k]).map((k) => `<span><i class="${kinds[k]}"></i>${k}${k === "Raise" && out.size ? " to " + out.size + "bb" : ""} ${pct(sh[k])}</span>`).join("");
    return `<div class="card chart">
      <div class="head"><span class="title">${esc(spotTitle(st))} &middot; ${bbText(out.eff)} in play</span></div>
      <div class="legend">${legend}</div>
      <div class="grid" role="group" aria-label="All 169 hands">${cells}</div>
      <div class="foot"><p class="hint">Suited hands above the diagonal, offsuit below. A cut corner marks a close one. Worked out for this table: these stacks, these prizes, these players.</p></div>
    </div>`;
  }

  function planHtml(st) {
    if (!ask || !ask.ready) return "";
    const out = ask.answer(), h = handIndex(st);
    if (h == null || st.line !== "open" || !(out.code[h] === "RAISE" || out.code[h] === "RAISE_CALL")) return "";
    if (!plan) plan = tableOf(st).plan(st.seat, out.size);
    const list = plan.read(h);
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
        <p><b>What that does to the play</b>: calls of an all-in get much tighter as the money gets near, most of all with three players left, and the all-ins of the big stacks get wider because the others cannot call. With six players and 15 big blinds it is close to ordinary short-stack play.</p>
        <p><b>Stacks</b>: every player's, in big blinds, as the table shows them. Tap a seat's name and the number buttons set that seat. Next hand moves the button and every stack on with its player. When a player is out, tap the &times; on his row.</p>
        <p><b>The answer is worked out here</b>, for the table as it stands: a solver finds, for these stacks and prizes, ranges for every player that are best replies to one another (every player moving all-in or folding), and reads your hand off them. It takes a moment with six players. The numbers are in big blinds' worth of prize money: what the play adds to your share of the prizes, counted as chips.</p>
        <p><b>The kind of player</b> (the word beside each stack) makes that player's ranges wider or narrower than the solved ones, and the answer is then the best play against him. Calls wide: calls an all-in with 1.6 times the hands. Tight: moves in and calls with 0.7 times. Wild: moves in with 1.6 times and calls with 1.5 times. Passive: moves in with 0.6 times, calls with 1.3 times. Against players who call too much the weak all-ins go and the strong hands stay.</p>
        <p><b>With 13 big blinds or more</b>, first in, the hands of the seat's opening range that do not earn as an all-in raise small instead, and the page says what to do if a player then moves all-in. A raise or a call in front of you is answered by what an all-in over it is worth; in the big blind also by the price of a call.</p>
        <p><b>Checked</b> against an exact solver that deals real cards: on tables of three to six players with these prizes the answers differ by less than a thousandth of a big blind a decision on average. What it does not know: play after the flop, and anything that happens after this hand beyond the prize model.</p>
        <p>A study aid. Most sites do not allow charts or outside help while you play for real money: check the rules of yours.</p>
      </div></details>`;
  }

  function topHtml(st) {
    const nm = names(st), next = nm[(st.seat - 1 + st.n) % st.n];
    return `<div class="top" id="top"><span class="brand">${MARK}<span class="word">MENLO<b>.BET</b></span><span class="sub">Spin &amp; Gold 6-max</span></span>
      <span class="tools"><button class="reset${st.drill ? " undo" : ""}" data-act="drill" aria-pressed="${!!st.drill}">${st.drill ? "Leave the drill" : "Drill"}</button>
      <button class="reset${undo ? " undo" : ""}" data-act="${undo ? "undo" : "reset"}" aria-label="${undo ? "Undo the reset" : "Reset everything"}">${undo ? "Undo" : RESET_ICON + "<span>Reset</span>"}</button>
      <button class="next" id="btn-next" data-act="next">Next hand <b>&rarr; ${next}</b></button></span></div>`;
  }

  /* ---------- the drill: a spot dealt at random, your answer, what it cost ---------- */

  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (weights) => { let t = 0; for (const w of weights) t += w[1]; let x = Math.random() * t; for (const w of weights) { x -= w[1]; if (x <= 0) return w[0]; } return weights[0][0]; };
  function dealSpot() {
    const n = pick([[6, 3], [5, 2], [4, 2], [3, 3], [2, 1]]), game = pick([["x4", 5], ["x6", 4], ["x10", 1]]);
    /* 1,800 chips among the players left, at a level that fits how many are left */
    const lo = {6: 0, 5: 1, 4: 2, 3: 3, 2: 4}[n], bb = G.BLINDS[lo + rnd(4)], chips = 1800;
    const parts = []; let sum = 0;
    for (let k = 0; k < n; k++) { const x = -Math.log(1 - Math.random()) - Math.log(1 - Math.random()) + 0.25; parts.push(x); sum += x; }
    const stacks = parts.map((x) => Math.max(1, Math.round(2 * chips * x / sum / bb) / 2));
    const seat = rnd(n);
    let line = seat === n - 1 ? "allin" : seat === 0 ? "open" : pick([["open", 6], ["allin", 4]]);
    const who = line === "allin" ? [pick(seatsFor("allin", {seat, n}).map((k) => [k, 1 + k]))] : [];
    return {game, n, seat, stacks, prof: stacks.map(() => "std"), line, who, size: 2};
  }
  function drillDeal() {
    const spot = dealSpot(), score = state.drill && state.drill.score ? state.drill.score : {n: 0, right: 0, lost: 0};
    Object.assign(state, spot, {r1: null, r2: null, suited: false, edit: null, drill: {score, hand: null, said: null}});
    normalize(state);
  }
  /* once the spot is solved: a hand worth asking about (not a coin flip, not always an easy one) */
  function drillHand(out) {
    const band = Math.max(0.05, 0.008 * out.eff), pool = [];
    for (let h = 0; h < 169; h++) {
      const d = Math.abs(out.delta[h]), w = (h % 14 === 0 ? 6 : Math.floor(h / 13) < h % 13 ? 4 : 12);
      if (out.close[h] || d < band) continue;
      pool.push([h, w * (d < 0.6 ? 4 : d < 1.5 ? 1.5 : 0.4)]);
    }
    return pool.length ? pick(pool) : rnd(169);
  }
  function drillHtml(st) {
    const d = st.drill, nm = names(st), ready = ask && ask.ready;
    const score = d.score.n ? `${d.score.right} of ${d.score.n} right &middot; ${d.score.lost.toFixed(2)}bb given up` : "no hands yet";
    let body;
    if (!ready) body = `<p class="rule">Dealing a spot&hellip;</p><div class="bar"><span id="progress" style="width:${Math.round(100 * (ask ? ask.progress() : 0))}%"></span></div>`;
    else {
      const out = ask.answer();
      if (d.hand == null) { d.hand = drillHand(out); const row = Math.floor(d.hand / 13), col = d.hand % 13; st.r1 = Math.min(row, col); st.r2 = Math.max(row, col); st.suited = row < col; save(); }
      const options = st.line === "open" ? (out.raises ? ["ALLIN", "RAISE", "FOLD"] : ["ALLIN", "FOLD"]) : ["CALL", "FOLD"];
      const label = {ALLIN: "All-in", RAISE: "Raise", FOLD: "Fold", CALL: out.over ? "All-in" : "Call"};
      if (d.said == null) body = `<p class="ask">You hold <b>${esc(handName(d.hand))}</b>. ${esc(spotTitle(st))}.</p>
        <div class="choices">${options.map((o) => `<button class="choice ${o === "FOLD" ? "fold" : "go"}" data-say="${o}">${label[o]}</button>`).join("")}</div>`;
      else {
        const code = out.code[d.hand], right = d.right;
        body = `<p class="ask ${right ? "good" : "bad"}">${right ? "Right." : `Not this time: you said ${label[d.said].toLowerCase()}.`}${!right && d.cost ? ` It gives up ${d.cost.toFixed(2)}bb.` : ""}</p>
          <button class="choice go wide" data-act="deal">Next spot</button>`;
        void code;
      }
    }
    return `<div class="card drill"><div class="head"><span class="eyebrow">Drill</span><span class="hint">${score}</span></div>
      ${mapHtml(st, true)}
      <p class="hint center">${GAMES[st.game].label}: prizes ${GAMES[st.game].prizes.map((p) => "x" + p).join(", ")} &middot; you are ${nm[st.seat]} with ${bbText(st.stacks[st.seat])}</p>
      ${body}</div>`;
  }
  function drillSay(said) {
    const d = state.drill, out = ask.answer(), code = out.code[d.hand];
    const same = (a, b) => a === b || (a === "RAISE" && b === "RAISE_CALL") || (a === "CALL" && b === "ALLIN" && out.over);
    const delta = out.delta[d.hand];
    let cost = 0;
    if (!same(said, code) && !out.close[d.hand]) cost = said === "FOLD" || code === "FOLD" ? Math.abs(delta) : Math.max(0, out.gain[d.hand]);
    d.said = said; d.right = same(said, code) || out.close[d.hand]; d.cost = cost;
    d.score.n++; if (d.right) d.score.right++; d.score.lost += cost;
  }

  /* ---------- state, events ---------- */

  function save() { try { localStorage.setItem("menlo.six.v1", JSON.stringify(state)); } catch (e) { /* a private window: nothing is kept */ } }
  function load() {
    try { const s = JSON.parse(localStorage.getItem("menlo.six.v1") || "null"); if (s && typeof s === "object") state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), s); } catch (e) { /* start afresh */ }
    normalize(state);
  }
  /* the parts that follow the answer: called again whenever the solver has something new to say */
  function drawAnswer() {
    const st = state, drill = st.drill, shown = !drill || drill.said != null;
    if (drill) $("inputs").innerHTML = drillHtml(st);
    $("answer").innerHTML = shown ? answerHtml(st) : "";
    $("clock").innerHTML = drill ? "" : clockHtml(st);
    $("plan").innerHTML = drill ? "" : planHtml(st);
    $("chart").innerHTML = shown ? chartHtml(st) : "";
    think();
  }
  function render(keepInputs) {
    normalize(state);
    think();
    $("topbar").innerHTML = topHtml(state);
    if (!state.drill && !keepInputs) $("inputs").innerHTML = inputsHtml(state);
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
  function removePlayer(k) {
    state.stacks.splice(k, 1); state.prof.splice(k, 1);
    if (k < state.seat) state.seat--;
    state.n--; state.who = []; state.edit = null;
    /* the arrays are kept by the end (the blinds): put the gap at the front */
  }
  function onClick(event) {
    const el = event.target.closest("[data-set],[data-rank],[data-act],[data-hand],[data-who],[data-caller],[data-prof],[data-less],[data-more],[data-out],[data-preset],[data-all],[data-say]");
    if (!el) return;
    const d = el.dataset;
    if (d.set) return apply(JSON.parse(d.set));
    forget();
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
    else if (d.act) {
      if (d.act === "clear") Object.assign(state, {r1: null, r2: null, suited: false});
      else if (d.act === "next") { if (state.drill) drillDeal(); else nextHand(); }
      else if (d.act === "deal") drillDeal();
      else if (d.act === "drill") { if (state.drill) { state.drill = null; Object.assign(state, {r1: null, r2: null}); } else drillDeal(); }
      else if (d.act === "fewer" && state.n > 2) { let k = 0; for (let j = 0; j < state.n; j++) if (j !== state.seat && (k === state.seat || state.stacks[j] < state.stacks[k])) k = j; removePlayer(k); }
      else if (d.act === "more" && state.n < 6) { state.stacks.unshift(15); state.prof.unshift("std"); state.seat++; state.n++; state.who = []; }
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
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    document.addEventListener("keydown", onKey);
    document.addEventListener("toggle", (e) => { if (e.target.id === "notes-box") notesOpen = e.target.open; }, true);
    window.addEventListener("scroll", () => { const top = $("top"); if (top) top.classList.toggle("scrolled", window.scrollY > 4); }, {passive: true});
    $("guide").innerHTML = `<div id="topbar"></div>
      <div class="cols">
        <div class="col left"><section id="inputs" aria-label="The spot"></section><section id="notes"></section></div>
        <div class="col right"><section id="answer" aria-live="polite" aria-label="The answer"></section><section id="clock"></section><section id="plan"></section><section id="chart"></section></div>
      </div>
      <p class="foot">Menlo.bet quick guide &middot; Spin &amp; Gold 6-max &middot; a study aid &middot; page ${PAGE}${CLASSIC ? `<br><a href="${CLASSIC}">Tournaments and three-player spins: the earlier guide</a>` : ""}</p>`;
    render();
  }
  window.MenloSix = {state: () => state, ask: () => ask, ready: () => !!(ask && ask.ready), engine: () => E, coach: () => C,
                     set(patch) { Object.assign(state, patch); render(); }, handIndex};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
