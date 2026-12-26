/* Spin & Gold 6-max: from a table and what has happened to the play of every hand.

   The solver (engine.js) knows one game: every player moves all-in or folds, for prizes.  This file asks it
   the right question for each spot and adds what is not an all-in:

   - nobody in: the all-in's worth from the solved game; with 13 big blinds or more, a small raise with the
     hands of the opening row that do not earn as an all-in (the engine's "Play to win" rows);
   - one or more players all-in: the solved game's call;
   - a small raise before you: a game of its own (the raiser has his raise in the pot and holds a raising
     range; he is asked last whether he calls), for what an all-in over the raise is worth; in the big blind
     also the call, by its price and what the hand keeps of its equity after the flop;
   - players only called: the same with their calls in the pot; the big blind checks what does not move in;
   - you raised and a player moved all-in: a game in which you have your raise in the pot and are asked last.

   A player's profile {bet, call} makes his ranges wider or narrower than solved (1: as solved), and the
   answer is then the best reply to him, not to a perfect player.

   Players are numbered in the order they act before the flop, as in engine.js. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Spin6Coach = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const NH = 169, GRID = "AKQJT98765432";

  /* GGPoker's Spin & Gold with six players (ggpoker.com/poker-games/spin-gold, December 2026): the prizes in
     buy-ins by multiplier and how often each comes in 100 million games (the $1 table: the biggest prize and
     its odds differ a little by buy-in).  Stacks, level lengths and the time to act: two 2026 guides. */
  const GAMES = {
    x4: {label: "x4", prizes: [2.5, 1.5], games: 47863880, chips: 300, level: "1 minute", minutes: 1},
    x6: {label: "x6", prizes: [4, 2], games: 44624080, chips: 300, level: "2 minutes", minutes: 2},
    x8: {label: "x8", prizes: [5, 3], games: 2650000, chips: 500, level: "2 minutes", minutes: 2},
    x10: {label: "x10", prizes: [5, 3, 2], games: 2500000, chips: 500, level: "3 minutes", minutes: 3},
    x20: {label: "x20", prizes: [10, 6, 4], games: 2350000, chips: 500, level: "10 hands", hands: 10},
    x100: {label: "x100+", prizes: [40, 30, 20, 10], games: 12000, chips: 800, level: "15 hands", hands: 15},
  };
  const BLINDS = [20, 30, 40, 60, 80, 100, 120, 150, 180, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200, 1500, 1800, 2000, 2500, 3000];
  const FEE = 0.07;

  /* What kind of player: the width of his all-ins and raises, and of his calls, against the solved ones. */
  const PROFILES = {
    std: {label: "Standard", bet: 1, call: 1, say: "plays the solved ranges"},
    tight: {label: "Tight", bet: 0.7, call: 0.7, say: "moves in and calls with fewer hands"},
    station: {label: "Calls wide", bet: 1, call: 1.6, say: "calls an all-in with far too many hands"},
    wild: {label: "Wild", bet: 1.6, call: 1.5, say: "moves in and calls with far too many hands"},
    passive: {label: "Passive", bet: 0.6, call: 1.3, say: "rarely moves in first, calls too much"},
  };

  /* Opening rows by players behind (the engine's "Play to win" rows, ranges.py): deep, and with 25bb or less. */
  const ROWS = {
    deep: {5: "22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, ATo+, KTo+, QJo",
           4: "22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 76s, 65s, 54s, A9o+, KTo+, QTo+, JTo",
           3: "22+, A2s+, K2s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A7o+, A5o, K9o+, Q9o+, J9o+, T9o",
           2: "22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 95s+, 85s+, 74s+, 64s+, 53s+, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o",
           1: "22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o"},
    short: {5: "44+, A2s+, K7s+, Q8s+, J9s+, T9s, ATo+, KTo+, QJo",
            4: "44+, A2s+, K5s+, Q8s+, J9s+, T9s, A9o+, KTo+, QTo+, JTo",
            3: "22+, A2s+, K2s+, Q6s+, J9s+, T9s, A7o+, A5o, K9o+, Q9o+, J9o+, T9o",
            2: "22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o",
            1: "22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o"},
    hu: "22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 82s+, 73s+, 63s+, 52s+, 43s, A2o+, K2o+, Q2o+, J3o+, T5o+, 95o+, 85o+, 75o+, 65o, 54o",
  };
  const PREMIUM = "QQ+, AKs, AKo", JAM = "77-22, A9s-A2s, AJo-A8o, KQo";
  const RAISE_FROM = 13;              // big blinds from which a hand of the row that is no all-in raises small
  const CALL_MARGIN = 0.03;           // the big blind's call: points of equity over the price
  const COMPLETE_MARGIN = 0.04;       // the small blind behind players who only called

  /* "22+, A2s+, KTo+, A5o, 77-22, A9s-A2s" -> 169 weights */
  function parseRange(text) {
    const out = new Float64Array(NH);
    const idx = (a, b, kind) => { const i = GRID.indexOf(a), j = GRID.indexOf(b); return i === j ? i * 14 : kind === "s" ? Math.min(i, j) * 13 + Math.max(i, j) : Math.max(i, j) * 13 + Math.min(i, j); };
    for (const raw of String(text).split(",")) {
      const t = raw.trim();
      if (!t) continue;
      const dash = t.split("-");
      if (dash.length === 2) {
        const a = dash[0], b = dash[1];
        if (a[0] === a[1]) { const lo = Math.min(GRID.indexOf(a[0]), GRID.indexOf(b[0])), hi = Math.max(GRID.indexOf(a[0]), GRID.indexOf(b[0])); for (let k = lo; k <= hi; k++) out[k * 14] = 1; }
        else { const lo = Math.min(GRID.indexOf(a[1]), GRID.indexOf(b[1])), hi = Math.max(GRID.indexOf(a[1]), GRID.indexOf(b[1])); for (let k = lo; k <= hi; k++) out[idx(a[0], GRID[k], a[2])] = 1; }
        continue;
      }
      const plus = t.endsWith("+"), core = plus ? t.slice(0, -1) : t;
      if (core[0] === core[1]) { const k0 = GRID.indexOf(core[0]); for (let k = plus ? 0 : k0; k <= k0; k++) out[k * 14] = 1; }
      else { const top = GRID.indexOf(core[0]), k0 = GRID.indexOf(core[1]); for (let k = plus ? top + 1 : k0; k <= k0; k++) out[idx(core[0], GRID[k], core[2])] = 1; }
    }
    return out;
  }

  /* the seats by the order of play: 6 players UTG HJ CO BTN SB BB; fewer lose the first ones */
  const NAMES = ["UTG", "HJ", "CO", "BTN", "SB", "BB"];
  const seatNames = (n) => (n === 2 ? ["SB", "BB"] : NAMES.slice(6 - n));

  /* The share of its equity a hand turns into chips when it sees a flop (the engine's bb_realised): more when
     it is suited, connected or high, and when it acts last. */
  function realised(h, stack, last) {
    const row = Math.floor(h / 13), col = h % 13, hi = 14 - Math.min(row, col), lo = 14 - Math.max(row, col);
    let share;
    if (row === col) share = 0.76 + 0.02 * (hi - 2);
    else {
      const suited = row < col, gap = hi - lo - 1;
      const connected = ({0: 1.0, 1: 0.75, 2: 0.45, 3: 0.2}[gap] || 0) * (0.5 + 0.5 * Math.min(1, (lo - 2) / 5));
      share = 0.46 + 0.20 * (hi - 2) / 12 + 0.14 * (lo - 2) / 12 + 0.16 * connected + (suited ? 0.20 : 0);
      if (hi === 14 && lo <= 5) share += suited ? 0.05 : 0.03;
      if (!suited && stack > 25) share -= 0.02 * Math.log2(stack / 25);
    }
    if (last) share += 0.22;
    return Math.min(last ? 1.10 : 1.05, share);
  }

  function create(E) {
    const COMBOS = E.COMBOS, HANDS = E.HANDS;
    const rows = {deep: {}, short: {}, hu: parseRange(ROWS.hu)};
    for (const k of [1, 2, 3, 4, 5]) { rows.deep[k] = parseRange(ROWS.deep[k]); rows.short[k] = parseRange(ROWS.short[k]); }
    const premium = parseRange(PREMIUM), jam = parseRange(JAM);
    const widthOf = (R) => { let s = 0; for (let h = 0; h < NH; h++) s += COMBOS[h] * R[h]; return s / 1326; };
    /* the hands a seat raises first in: n players, i his place in the order of play, eff his stack in play */
    function openRow(n, i, eff) {
      if (n === 2) return rows.hu;
      const behind = Math.min(5, n - 1 - i);
      return (eff <= 25 ? rows.short : rows.deep)[Math.max(1, behind)];
    }
    /* a range scaled to factor times its width: the best hands first */
    function scaled(R, factor) {
      if (Math.abs(factor - 1) < 1e-9) return R;
      let want = widthOf(R) * 1326 * factor;
      const out = new Float64Array(NH);
      /* the range's own hands first, then the rest, each by strength */
      const order = E.BY_STRENGTH.filter((h) => R[h] > 0).concat(E.BY_STRENGTH.filter((h) => !(R[h] > 0)));
      for (const h of order) { if (want <= 0) break; const c = Math.min(COMBOS[h], want); out[h] = c / COMBOS[h]; want -= c; }
      return out;
    }
    /* hands a player only calls with: the wide middle (the best ones he would have raised) */
    function limpRange(factor) {
      const out = new Float64Array(NH);
      let acc = 0;
      for (const h of E.BY_STRENGTH) { const at = acc / 1326; if (at >= 0.06 && at < Math.min(1, 0.6 * factor)) out[h] = 1; acc += COMBOS[h]; }
      return out;
    }
    const std = (p) => !p || (Math.abs((p.bet == null ? 1 : p.bet) - 1) < 1e-9 && Math.abs((p.call == null ? 1 : p.call) - 1) < 1e-9);
    const closeBand = (eff) => Math.max(0.05, 0.008 * eff);

    /* ---------- one table, solved once for every question about it ---------- */

    /* input: {stacks: big blinds in the order of play, prizes, profiles: [{bet, call} or null]}.
       Solved games are kept by what they are asked for; step(ms) works on the ones a question waits for. */
    function Table(input) {
      this.stacks = Array.from(input.stacks, Number);
      this.n = this.stacks.length;
      this.prizes = Array.from(input.prizes, Number);
      this.profiles = input.profiles || [];
      this.runs = new Map();
      this.names = seatNames(this.n);
    }
    Table.prototype.run = function (key, make) {
      let run = this.runs.get(key);
      if (!run) { run = E.begin(make(), {}); run.want = this.n >= 5 ? 70 : 90; this.runs.set(key, run); }
      return run;
    };
    /* work on a run for about ms milliseconds; true when it is finished */
    Table.prototype.advance = function (run, ms) {
      if (run.done) return true;
      const t0 = Date.now();
      while (run.passes < run.want) {
        run.step(1);
        if (run.passes > 25 && run.moved < 4e-4) break;
        if (Date.now() - t0 >= ms) return false;
      }
      run.finish();
      return true;
    };
    Table.prototype.main = function () { return this.run("main", () => ({stacks: this.stacks, prizes: this.prizes})); };
    /* the solved ranges, with the profiles of everybody but hero worked in */
    Table.prototype.shaped = function (run, hero) {
      const profiles = this.profiles.map((p, k) => (k === hero || std(p) ? null : p));
      if (!profiles.some(Boolean)) return run.sol;
      const key = "shape:" + hero;
      if (run[key]) return run[key];
      return (run[key] = run.sol.against(profiles));
    };
    Table.prototype.eff = function (hero, others) {
      let most = 0;
      for (const k of others) if (this.stacks[k] > most) most = this.stacks[k];
      return Math.min(this.stacks[hero], most || this.stacks[hero]);
    };
    Table.prototype.betFactor = function (k) { const p = this.profiles[k]; return p && p.bet != null ? p.bet : 1; };

    /* ---------- the questions ---------- */

    /* q: {hero, line, from: [players], size, limpers: [players]} -> an Ask: step(ms) until ready, then answer().
       line: open (nobody in), allin (from: the players all-in), raise (from[0] raised to size, from[1...]
       called), limp (limpers only called), re_allin (hero raised to size, from: the players then all-in). */
    Table.prototype.ask = function (q) { return new Ask(this, q); };

    function Ask(table, q) {
      this.t = table; this.q = q; this.ready = false; this.out = null;
      const n = table.n, hero = q.hero;
      const later = []; for (let k = hero + 1; k < n; k++) later.push(k);
      this.later = later;
      if (q.line === "open" || q.line === "allin") this.run = table.main();
      else if (q.line === "raise") {
        const raiser = q.from[0], callers = q.from.slice(1), size = q.size || 2;
        this.run = table.run(`raise:${hero}:${q.from.join(".")}:${size}`, () => {
          const posted = blinds(table), prior = [];
          posted[raiser] = Math.max(posted[raiser], size);
          for (const c of callers) posted[c] = Math.max(posted[c], size);
          prior[raiser] = scaled(openRow(n, raiser, table.eff(raiser, range(raiser + 1, n))), table.betFactor(raiser));
          for (const c of callers) prior[c] = limpRange(1);
          return {stacks: table.stacks, prizes: table.prizes, posted, prior, claimer: raiser, acts: [hero].concat(later, [raiser], callers)};
        });
      } else if (q.line === "limp") {
        const limpers = q.limpers;
        this.run = table.run(`limp:${hero}:${limpers.join(".")}`, () => {
          const posted = blinds(table), prior = [];
          for (const c of limpers) { posted[c] = Math.max(posted[c], 1); prior[c] = limpRange(table.betFactor(c) > 1 ? 1.2 : 1); }
          /* if nobody moves in there is a flop; the pot is then counted to the big blind, or to the first
             caller when the big blind is the one asked (so that he has a decision) */
          return {stacks: table.stacks, prizes: table.prizes, posted, prior, claimer: hero === n - 1 ? limpers[0] : n - 1, acts: [hero].concat(later, limpers)};
        });
      } else if (q.line === "re_allin") this.run = table.raised(hero, q.size || 2);
      else throw new Error("no such line: " + q.line);
    }
    const range = (a, b) => { const out = []; for (let k = a; k < b; k++) out.push(k); return out; };
    function blinds(table) {
      const n = table.n, posted = new Array(n).fill(0);
      posted[n - 2] = Math.min(0.5, table.stacks[n - 2]);
      posted[n - 1] = Math.min(1, table.stacks[n - 1]);
      return posted;
    }
    /* the game after hero's own small raise: the players behind move all-in or fold, hero is asked last */
    Table.prototype.raised = function (hero, size) {
      const n = this.n;
      return this.run(`raised:${hero}:${size}`, () => {
        const posted = blinds(this), prior = [];
        posted[hero] = Math.max(posted[hero], Math.min(size, this.stacks[hero]));
        const eff = this.eff(hero, range(hero + 1, n)), row = openRow(n, hero, eff), mine = new Float64Array(NH);
        for (let h = 0; h < NH; h++) mine[h] = row[h] > 0 || premium[h] > 0 ? 1 : 0;
        prior[hero] = mine;
        return {stacks: this.stacks, prizes: this.prizes, posted, prior, claimer: hero, acts: range(hero + 1, n).concat([hero])};
      });
    };

    Ask.prototype.step = function (ms) {
      if (this.ready) return true;
      if (!this.t.advance(this.run, ms)) return false;
      this.out = this.build();
      this.ready = true;
      return true;
    };
    /* how far the solving is, 0 to 1 */
    Ask.prototype.progress = function () { return this.ready ? 1 : Math.min(0.99, this.run.passes / this.run.want); };

    /* For every hand: code (FOLD, ALLIN, RAISE, RAISE_CALL, CALL, CHECK, LIMP), gain (what the play is worth
       over the next best, in big blinds' worth of prize money), close; and what the page says beside it. */
    Ask.prototype.build = function () {
      const t = this.t, q = this.q, n = t.n, hero = q.hero, run = this.run, T = run.T, sol = t.shaped(run, hero);
      const D = new Float64Array(NH), parts = {}, code = new Array(NH), gain = new Float64Array(NH), close = new Array(NH).fill(false);
      const out = {code, gain, close, line: q.line, hero, names: t.names, scale: T.scale, notes: [], size: null, passes: run.passes};
      const start = T.start;
      let mask = start;
      if (q.line === "allin" || q.line === "re_allin") for (const k of q.from) mask |= 1 << k;
      const id = hero * T.full + (mask & T.before[hero]);
      if (!sol.R[id]) { out.none = "Nothing to decide here."; code.fill("FOLD"); return out; }
      sol.delta(hero, mask & T.before[hero], D, parts);
      for (let h = 0; h < NH; h++) D[h] *= T.scale;
      out.delta = D; out.mask = mask; out.sol = sol; out.id = id;
      const others = this.later.slice();
      if (q.line !== "open") for (const k of q.from || q.limpers || []) others.push(k);
      const eff = t.eff(hero, q.line === "allin" || q.line === "re_allin" ? q.from : others);
      out.eff = eff;
      const band = closeBand(eff);

      if (q.line === "open") {
        const row = openRow(n, hero, eff), mixTop = n === 2 || hero === n - 2 ? 20 : 16;
        out.row = row; out.rowWidth = widthOf(row);
        out.size = eff < 25 ? 2 : 2.2;
        for (let h = 0; h < NH; h++) {
          const d = D[h];
          if (eff < RAISE_FROM) {
            if (premium[h] && eff >= 12) { code[h] = "RAISE_CALL"; gain[h] = d; }
            else { code[h] = d > 0 ? "ALLIN" : "FOLD"; gain[h] = Math.abs(d); close[h] = Math.abs(d) < band; }
          } else if (eff <= mixTop) {
            if (premium[h]) { code[h] = "RAISE_CALL"; gain[h] = d; }
            else if (d > 0.05) { code[h] = "ALLIN"; gain[h] = d; close[h] = d < band; }
            else if (row[h] >= 0.5) { code[h] = "RAISE"; gain[h] = 0; close[h] = true; }
            else { code[h] = "FOLD"; gain[h] = -d; close[h] = d > -band; }
          } else {
            if (row[h] >= 0.5 && jam[h] && d > 0.25 && eff <= 20) { code[h] = "ALLIN"; gain[h] = d; }
            else if (row[h] >= 0.5) { code[h] = premium[h] && eff <= 40 ? "RAISE_CALL" : "RAISE"; gain[h] = 0; }
            else { code[h] = "FOLD"; gain[h] = Math.max(0, -d); }
          }
        }
        out.raises = code.some((c) => c === "RAISE" || c === "RAISE_CALL");
      } else if (q.line === "allin" || q.line === "re_allin") {
        /* a call that leaves chips behind with players still to act is made as an all-in */
        const most = Math.max.apply(null, q.from.map((k) => t.stacks[k]));
        const over = q.line === "allin" && this.later.length > 0 && t.stacks[hero] > most + 1e-9;
        for (let h = 0; h < NH; h++) { code[h] = D[h] > 0 ? (over ? "ALLIN" : "CALL") : "FOLD"; gain[h] = Math.abs(D[h]); close[h] = Math.abs(D[h]) < band; }
        out.over = over;
      } else if (q.line === "raise") {
        const raiser = q.from[0], callers = q.from.slice(1), size = q.size || 2, posted = T.post;
        let pot = 0;
        for (let k = 0; k < n; k++) pot += posted[k];
        const toCall = Math.min(size, t.stacks[hero]) - posted[hero], price = toCall / (pot + toCall);
        const bb = hero === n - 1, last = raiser === n - 2 && callers.length === 0;
        const er = T.hold[raiser].eqv, ec = callers.map((c) => T.hold[c].eqv);
        out.price = price; out.toCall = toCall; out.raiser = raiser; out.callers = callers; out.size = size;
        out.raiseWidth = T.hold[raiser].width;
        for (let h = 0; h < NH; h++) {
          const d = D[h];
          let callWorth = -1, eq = er[h];
          if (ec.length) { let o = (1 - eq) / Math.max(0.02, eq); for (const e of ec) o += (1 - e[h]) / Math.max(0.02, e[h]); eq = 1 / (1 + o); }
          const keep = realised(h, eff, last);
          const margin = CALL_MARGIN * (ec.length ? 2 / (2 + ec.length) : 1);
          if (bb && toCall > 0 && toCall < t.stacks[hero] - posted[hero]) callWorth = eq * keep * (pot + toCall) - toCall;
          const canCall = bb && callWorth > -1 && eq * keep >= price + margin;
          if (d > 0 && (!canCall || d >= callWorth)) { code[h] = "ALLIN"; gain[h] = d - (canCall ? Math.max(0, callWorth) : 0); close[h] = d < band; }
          else if (canCall) { code[h] = "CALL"; gain[h] = callWorth - Math.max(0, d); close[h] = eq * keep < price + margin + 0.03; }
          else { code[h] = "FOLD"; gain[h] = -d; close[h] = d > -band || (bb && eq * keep >= price); }
        }
        out.eq = er; out.keepLast = last;
      } else if (q.line === "limp") {
        const limpers = q.limpers, posted = T.post, bb = hero === n - 1, sbSeat = hero === n - 2;
        let pot = 0;
        for (let k = 0; k < n; k++) pot += posted[k];
        const es = limpers.map((c) => T.hold[c].eqv);
        out.limpers = limpers;
        /* the big blind's other play is a free flop: the pot times the equity the hand keeps of it */
        let vWin = null, vLose = null;
        if (bb) {
          const final = t.stacks.map((s, k) => s - posted[k]), o = new Float64Array(n);
          final[hero] += pot;
          vWin = E.prizeValues(final, t.stacks, t.prizes, T.order, o)[hero];
          final[hero] -= pot; final[limpers[0]] += pot;
          vLose = E.prizeValues(final, t.stacks, t.prizes, T.order, o)[hero];
        }
        for (let h = 0; h < NH; h++) {
          let o = 0;
          for (const e of es) o += (1 - e[h]) / Math.max(0.02, e[h]);
          const eq = 1 / (1 + o), keep = realised(h, eff, false);
          if (bb) {
            const p = Math.min(0.95, eq * keep), check = (vLose + p * (vWin - vLose)) * T.scale, inn = parts.in[h] * T.scale, d = inn - check;
            code[h] = d > 0 ? "ALLIN" : "CHECK"; gain[h] = Math.abs(d); close[h] = Math.abs(d) < band; D[h] = d;
          } else {
            const d = D[h], price = 0.5 / (pot + 0.5);
            if (d > 0) { code[h] = "ALLIN"; gain[h] = d; close[h] = d < band; }
            else if (sbSeat && eff > 16 && eq * keep >= price + COMPLETE_MARGIN) { code[h] = "LIMP"; gain[h] = 0; }
            else { code[h] = "FOLD"; gain[h] = -d; close[h] = d > -band; }
          }
        }
      }
      return out;
    };
    Ask.prototype.answer = function () { return this.out; };

    /* The numbers behind one hand's answer, for the page. */
    Ask.prototype.facts = function (h) {
      const out = this.out, t = this.t, q = this.q, sol = out.sol, T = this.run.T;
      if (!sol) return {};
      const x = sol.explain(q.hero, out.mask & T.before[q.hero], h), f = {delta: out.delta[h]};
      if (q.line === "open" || q.line === "raise" || q.line === "limp") {
        f.through = x.through;
        let w = 0, e = 0;
        for (const b of x.behind) { w += b.first; e += b.first * b.equity; }
        if (w > 1e-6) f.called = e / w;
        f.behind = x.behind;
      }
      if (q.line === "allin" || q.line === "re_allin") {
        f.facing = x.facing;
        if (x.facing.length === 1) {
          const j = x.facing[0].player, S = (1 << q.hero) | (1 << j) | T.start;
          f.equity = x.facing[0].equity; f.width = x.facing[0].width;
          /* against one player with nobody left to act: the equity a call needs, with and without the prizes */
          if (x.behind.length === 0 && T.start === 0) {
            const list = T.outcomes[S], fold = sol.showdown(1 << j)[q.hero];
            let win = null, lose = null;
            for (const o of list) { if (o.draws.length === 0 || o.draws[0] === q.hero) win = o.val[q.hero]; else lose = o.val[q.hero]; }
            if (win != null && lose != null && win > lose) f.need = (fold - lose) / (win - lose);
            const mine = T.post[q.hero], risk = Math.min(t.stacks[q.hero], t.stacks[j]) - mine;
            let pot = 0;
            for (let k = 0; k < t.n; k++) pot += k === j ? Math.min(t.stacks[j], t.stacks[q.hero]) : T.post[k];
            f.chips = risk / (pot + risk);
          }
        }
      }
      return f;
    };

    /* After a small raise: what the same hand does when a player behind moves all-in.  -> a run to step, and
       read(h) once it is done: [{player, name, code, gain}] */
    Table.prototype.plan = function (hero, size) {
      const run = this.raised(hero, size), t = this;
      return {run, read(h) {
        if (!run.done) return null;
        const T = run.T, sol = t.shaped(run, hero), D = new Float64Array(NH), list = [];
        for (let k = hero + 1; k < t.n; k++) {
          const id = hero * T.full + (((1 << k) | T.start) & T.before[hero]);
          if (!sol.R[id]) continue;
          sol.delta(hero, ((1 << k) | T.start) & T.before[hero], D);
          list.push({player: k, name: t.names[k], code: D[h] > 0 ? "CALL" : "FOLD", gain: Math.abs(D[h] * T.scale)});
        }
        return list;
      }};
    };

    return {table: (input) => new Table(input), parseRange, openRow, widthOf, realised, seatNames, HANDS};
  }

  /* What a round of folding costs: the stack when the big blind reaches the seat, and back in the same seat a
     round later, in the big blinds of that moment.  place: the seat's turn in the order of play (n - 1 the big
     blind, n - 2 the small blind); every hand it moves one turn earlier, and the first seat becomes the big
     blind.  A level lasts so many hands (timed levels: about 1.5 hands a minute with six players, more with
     fewer) and is about 1.28 times the one before (GGPoker's schedule: 10/20, 15/30, 20/40, 30/60 ...). */
  const GROWTH = 1.28;
  const handsALevel = (game, n) => { const g = GAMES[game] || GAMES.x4; return g.hands || g.minutes * (1.5 + 0.35 * (6 - n)); };
  function clock(stack, n, place, game) {
    const per = handsALevel(game, n);
    const level = (j) => { const k = Math.floor(j / per); return Math.pow(GROWTH, k) * (1 + (GROWTH - 1) * (j / per - k)); };
    const toBlind = (place + 1) % n;
    let chips = stack, atBlind = stack;
    for (let j = 0; j < n; j++) {
      const at = ((place - j) % n + n) % n;
      if (j === toBlind) atBlind = chips / level(j);
      chips -= (at === n - 1 ? 1 : at === n - 2 ? 0.5 : 0) * level(j);
    }
    return {hands: toBlind, atBlind: Math.max(0, atBlind), round: Math.max(0, chips / level(n)), gone: chips <= 0, per};
  }

  return {create, GAMES, BLINDS, FEE, PROFILES, ROWS, parseRange, seatNames, realised, clock, handsALevel, NAMES};
});
