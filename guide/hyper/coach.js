/* GGPoker Daily Hyper: from a table and what has happened to the play of every hand.

   The solver (../six/engine.js) knows one game: every player moves all-in or folds, for what his stack is
   worth afterwards.  This file sets that game up for a tournament table and asks it the question of each
   spot, as ../six/coach.js does for Spin & Gold.  What is different here:

   - antes: every player posts one before the cards (an eighth of a big blind in a Daily Hyper), so there is
     more in the pot to win and every hand that is folded costs something;
   - two to nine seats (a Daily Hyper table has six; the 8-max events eight);
   - what a stack is worth comes from prize.js: the table's players one by one, the rest of the tournament
     as a field (players left, places paid, the average stack).  Without a tournament state the table is
     played for chips;
   - the cards the players who folded took with them are counted in the board as well (deck.js);
   - with seven players or more a decision behind three players all-in is not solved (the player folds
     there): two all-in before a decision is as far as the table is worked out, three when the stacks are
     three or four big blinds;
   - nothing is counted for the blinds to come (the six-player page counts them for a short stack first in):
     the clock says what folding costs.

   The lines are the six-player coach's: nobody in (the all-in's worth; with 13 big blinds or more a small
   raise with the hands of the seat's opening row that do not earn as an all-in), players all-in (the solved
   call), a small raise in front (a game of its own; in the big blind also the call by its price), players
   who only called, and the hand after the player's own raise.

   const E = Spin6.create(eq, three, deck), C = HyperCoach.create(E);
   const t = C.table({stacks: [12, 9, 20, 7, 15, 11], tour: {left: 180, paid: 150, entries: 1000, avg: 13}});
   const a = t.ask({hero: 3, line: "open"}); while (!a.step(50)); a.answer().code[h] */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("../six/coach.js"), require("./prize.js"));
  else root.HyperCoach = factory(root.Spin6Coach, root.HyperPrize);
})(typeof self !== "undefined" ? self : this, function (Six, Prize) {
  "use strict";
  const NH = 169, GRID = "AKQJT98765432";
  const parseRange = Six.parseRange, realised = Six.realised;
  /* The kinds of player are the Spin & Gold page's, all but Unknown.  There it is the other players as they
     were counted in that game (the solved ranges with a floor on the calls; page 18 of that page).  For these
     tournaments nobody has counted them yet, so here Unknown stays what it was: three calls in ten are made as
     if chips were money. */
  const PROFILES = Object.assign({}, Six.PROFILES, {
    unknown: {label: "Unknown", bet: 1, call: 1, chips: 0.3, does: "is unknown", say: "nothing is known yet: may fold for the prizes, or call as if chips were money"},
  });
  delete PROFILES.loose;

  /* The Daily Hyper.  GGPoker's pages name the events and publish no structure; what is here was read off
     real hand histories of two Daily Hypers of October 2026 (a third party's, public on GitHub: 208 hands):
     tables of six, 6,000 chips, an ante from every player, the 29 levels below (small blind, big blind,
     ante) and no gap among them, a level about three minutes, late registration at least into level 12, an
     8% fee.  How many places are paid is not in a hand history: 15% is what GGPoker's daily tournaments
     usually pay, and is the page's guess until a lobby says otherwise. */
  const GAME = {chips: 6000, minutes: 3, seats: 6, fee: 0.08, paid: 0.15, late: 12};
  const LEVELS = [[50, 100, 12], [60, 120, 15], [70, 140, 18], [80, 160, 20], [90, 180, 22], [100, 200, 25], [125, 250, 30], [150, 300, 35], [175, 350, 45],
    [200, 400, 55], [250, 500, 60], [300, 600, 75], [350, 700, 85], [400, 800, 100], [500, 1000, 125], [600, 1200, 150], [800, 1600, 200], [1000, 2000, 250],
    [1250, 2500, 300], [1500, 3000, 350], [1750, 3500, 450], [2000, 4000, 500], [2500, 5000, 600], [3000, 6000, 750], [3500, 7000, 850], [4000, 8000, 1000],
    [5000, 10000, 1250], [6000, 12000, 1500], [8000, 16000, 2000]];
  const ANTE = 0.125;                 // of a big blind, from every player (the levels have 0.117 to 0.138)

  /* The stages of a tournament, for a table of which only the stage is said (the quick view, the presets):
     how many players are left for each paid place, and the tournament's average stack in big blinds then
     (a Daily Hyper's bubble is played with about 12).  The pressure they stand for, as the equity an even
     all-in against an equal stack of 8 to 12 big blinds needs (50% for chips): early 52 to 53%, near the
     money 57 to 59%, the bubble 64 to 66%, in the money 56%, a final table of six 64%. */
  const STAGES = {
    early: {label: "Early", times: 3, avg: 20, say: "more than two players left for each paid place"},
    near: {label: "Near the money", times: 1.5, avg: 15, say: "fewer than two players left for each paid place"},
    bubble: {label: "Bubble", times: 1.05, avg: 12, say: "a few players from the money"},
    money: {label: "In the money", times: 0.67, avg: 13, say: "the bubble has burst"},
    final: {label: "Final table", times: 0, avg: 0, say: "the players at this table are the last ones"},
  };
  const STAGE_KEYS = ["early", "near", "bubble", "money", "final"];
  /* a tournament state for a stage: n players at the table */
  function stageTour(stage, n, entries) {
    const e = Math.max(n, Math.round(entries || 1000)), paid = Math.max(1, Math.round(GAME.paid * e)), s = STAGES[stage] || STAGES.early;
    if (stage === "final") return {left: n, paid, entries: e, avg: 0, stage};
    return {left: Math.max(n, Math.min(e, Math.round(s.times * paid))), paid, entries: e, avg: s.avg, stage};
  }
  /* the stage a tournament state is in */
  function stageOf(left, paid, n) {
    if (left <= Math.max(n || 0, GAME.seats)) return "final";
    if (left <= paid) return "money";
    if (left <= 1.15 * paid) return "bubble";
    if (left <= 2 * paid) return "near";
    return "early";
  }

  /* Opening rows by players behind, with 25 big blinds or less and deeper: the quick guide's "Play to win"
     rows (poker_coach/ranges.py), which are written for a pot with antes in it.  On the bubble and at a
     final table a seat with two or more players behind plays the row of the seat before it. */
  const SB_ROW = "22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o";
  const ROWS = {
    deep: {8: "55+, A9s+, A5s-A3s, KTs+, QTs+, J9s+, T9s, 98s, AJo+, KQo",
           7: "44+, A7s+, A5s-A2s, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo+, KJo+",
           6: "33+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, ATo+, KJo+, QJo",
           5: "22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, ATo+, KTo+, QJo",
           4: "22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 76s, 65s, 54s, A9o+, KTo+, QTo+, JTo",
           3: "22+, A2s+, K2s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A7o+, A5o, K9o+, Q9o+, J9o+, T9o",
           2: "22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 95s+, 85s+, 74s+, 64s+, 53s+, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o",
           1: SB_ROW},
    short: {8: "66+, A9s+, A5s-A3s, KTs+, QTs+, J9s+, AJo+, KQo",
            7: "66+, A7s+, A5s-A2s, K9s+, Q9s+, J9s+, ATo+, KJo+",
            6: "66+, A2s+, K8s+, Q9s+, J9s+, ATo+, KJo+, QJo",
            5: "44+, A2s+, K7s+, Q8s+, J9s+, T9s, ATo+, KTo+, QJo",
            4: "44+, A2s+, K5s+, Q8s+, J9s+, T9s, A9o+, KTo+, QTo+, JTo",
            3: "22+, A2s+, K2s+, Q6s+, J9s+, T9s, A7o+, A5o, K9o+, Q9o+, J9o+, T9o",
            2: "22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o",
            1: SB_ROW},
    hu: Six.ROWS.hu,
  };
  const PREMIUM = "QQ+, AKs, AKo", JAM = "77-22, A9s-A2s, AJo-A8o, KQo";
  const RAISE_FROM = 13;              // big blinds from which a hand of the row that is no all-in raises small
  const CALL_MARGIN = 0.03;           // the big blind's call: points of equity over the price
  const COMPLETE_MARGIN = 0.04;       // the small blind behind players who only called
  /* Deeper than DEEP big blinds in play an all-in over a raise, or over players who only called, risks far more
     than it wins, whatever the all-in or fold game says.  There the answer is by rule, as the opening rows are
     (the playbook, "Facing a raise" and "Every preflop situation"): re-raise the hands that call an all-in,
     move in with the next best where that clearly earns (to MID big blinds), call in position with hands
     that play well after the flop, fold the rest; raise players who only called with the opening row a seat
     tighter for each of them. */
  const DEEP = 25, MID = 45;
  const RERAISE = {early: "QQ+, AKs, AKo", late: "JJ+, AQs+, AKo"};       // by where the raise came from: before the cutoff, or later
  const SHOVE_MID = "JJ-99, AQs, AQo, AJs, KQs";                          // all-in over a raise up to MID, where it earns a big blind or more
  const CALL_IN_POSITION = "JJ-22, AQs-ATs, KQs, KJs, QJs, JTs, T9s, AQo";  // small pairs with 15 times the raise behind
  const OVER_CALLERS = "99+, AJs+, AQo+, KQs";                            // raised over players who only called from any seat
  const CALL_ALONG = "88-22, A9s-A2s, KTs-K9s, QTs-Q9s, JTs-J9s, T9s, 98s, 87s, 76s, 65s, 54s";   // behind them, from the cutoff on
  const ALLIN_SHARE = 0.4;            // a raise of this share of the raiser's chips or more is his all-in

  /* the seats by the order of play: the last six are the six-player page's, the ones before them get the
     names of a full table */
  const NAMES = ["UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN", "SB", "BB"];
  function seatNames(n) {
    if (n === 2) return ["SB", "BB"];
    if (n <= 6) return ["UTG", "HJ", "CO", "BTN", "SB", "BB"].slice(6 - n);
    if (n === 7) return ["UTG", "LJ", "HJ", "CO", "BTN", "SB", "BB"];
    if (n === 8) return ["UTG", "UTG+1", "LJ", "HJ", "CO", "BTN", "SB", "BB"];
    return NAMES.slice();
  }

  /* 169 weights -> "22+, A9s+, A5s-A3s, KTo+": the hands with half a weight or more */
  function formatRange(R) {
    const has = (h) => R[h] >= 0.5, parts = [];
    /* runs of k in [from, 12] for which hand(k) is in; top: the run that starts at from is written with a plus */
    const runs = (from, hand, name) => {
      let k = from;
      while (k <= 12) {
        if (!has(hand(k))) { k++; continue; }
        let e = k;
        while (e + 1 <= 12 && has(hand(e + 1))) e++;
        parts.push(k === from ? (e === from ? name(e) : name(e) + "+") : e === k ? name(k) : name(k) + "-" + name(e));
        k = e + 1;
      }
    };
    runs(0, (k) => k * 14, (k) => GRID[k] + GRID[k]);
    for (let i = 0; i < 12; i++) runs(i + 1, (k) => i * 13 + k, (k) => GRID[i] + GRID[k] + "s");
    for (let i = 0; i < 12; i++) runs(i + 1, (k) => k * 13 + i, (k) => GRID[i] + GRID[k] + "o");
    return parts.join(", ");
  }

  function create(E) {
    const COMBOS = E.COMBOS, HANDS = E.HANDS;
    const rows = {deep: {}, short: {}, hu: parseRange(ROWS.hu)};
    for (const k of [1, 2, 3, 4, 5, 6, 7, 8]) { rows.deep[k] = parseRange(ROWS.deep[k]); rows.short[k] = parseRange(ROWS.short[k]); }
    const premium = parseRange(PREMIUM), jam = parseRange(JAM);
    const reraise = {early: parseRange(RERAISE.early), late: parseRange(RERAISE.late)}, shoveMid = parseRange(SHOVE_MID);
    const callIn = parseRange(CALL_IN_POSITION), overCallers = parseRange(OVER_CALLERS), callAlong = parseRange(CALL_ALONG);
    const widthOf = (R) => { let s = 0; for (let h = 0; h < NH; h++) s += COMBOS[h] * R[h]; return s / 1326; };
    /* the hands a seat raises first in: n players, i his place in the order of play, eff his stack in play;
       squeeze: a player out now is worth a good deal to everybody else (the bubble, a final table) */
    function openRow(n, i, eff, squeeze) {
      if (n === 2) return rows.hu;
      const behind = n - 1 - i;
      return (eff <= 25 ? rows.short : rows.deep)[behind <= 1 ? 1 : Math.min(8, behind + (squeeze ? 1 : 0))];
    }
    /* a range scaled to factor times its width: the best hands first */
    function scaled(R, factor) {
      if (Math.abs(factor - 1) < 1e-9) return R;
      let want = widthOf(R) * 1326 * factor;
      const out = new Float64Array(NH);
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
    const std = (p) => !p || (!p.chips && Math.abs((p.bet == null ? 1 : p.bet) - 1) < 1e-9 && Math.abs((p.call == null ? 1 : p.call) - 1) < 1e-9);
    const closeBand = (eff) => Math.max(0.05, 0.008 * eff);
    const TWIN_PASSES = 30;
    const range = (a, b) => { const out = []; for (let k = a; k < b; k++) out.push(k); return out; };

    /* ---------- one table, solved once for every question about it ---------- */

    /* input: {stacks: big blinds in the order of play (as the hand begins, the ante and the blinds not yet
       taken off), profiles: [{bet, call, chips} or null], ante: each player's, in big blinds,
       tour: {left, paid, entries, avg, ladder, spread} or nothing (then the table is played for chips)}.
         left     players left in the tournament, this table's included
         paid     places paid, and entries: for the ladder of prizes when the lobby's own is not given
         ladder   the prize of every paid place, first place first (any unit)
         avg      the tournament's average stack in big blinds (by default this table's average) */
    function Table(input) {
      this.stacks = Array.from(input.stacks, Number);
      this.n = this.stacks.length;
      if (this.n < 2 || this.n > 9) throw new Error("2 to 9 players");
      this.profiles = input.profiles || [];
      this.ante = input.ante == null ? ANTE : Math.max(0, Number(input.ante) || 0);
      this.runs = new Map();
      this.kept = new Map();
      this.names = seatNames(this.n);
      const n = this.n;
      let total = 0;
      for (const s of this.stacks) total += s;
      this.total = total;
      this.tour = null; this.model = null;
      if (input.tour) {
        const u = input.tour, left = Math.max(n, Math.round(Number(u.left) || n));
        const entries = Math.max(left, Math.round(Number(u.entries) || 0) || Math.max(left, 1000));
        const paid = Math.max(1, Math.min(entries, Math.round(Number(u.paid) || GAME.paid * entries)));
        const ladder = u.ladder && u.ladder.length ? Array.from(u.ladder, Number) : Prize.ladder(entries, paid);
        const avg = left > n && u.avg > 0 ? Number(u.avg) : total / n;
        this.tour = {left, paid: u.ladder && u.ladder.length ? ladder.length : paid, entries, avg, ladder, spread: u.spread};
        this.model = Prize.model({stacks: this.stacks, left, ladder, avg, spread: u.spread});
        this.stage = stageOf(left, this.tour.paid, n);
      } else this.stage = "chips";
      /* a player out now moves everybody up: the opening rows are a seat tighter */
      this.squeeze = n > 2 && (this.stage === "bubble" || this.stage === "final");
      /* a player who plays for chips: every game is solved a second time for chips alone, and he holds its
         ranges.  For chips, and with two players left in the tournament, the two games are one. */
      this.chips = !!this.model && this.tour.left > 2 && this.profiles.some((p) => p && p.chips);
      /* seven players or more: how many players all-in before a decision the table is worked out for */
      const sorted = this.stacks.slice().sort((a, b) => a - b);
      this.cap = n >= 7 ? (sorted[(n - 1) >> 1] <= 4.5 ? 3 : 2) : null;
      const model = this.model;
      /* what the stacks after a hand are worth to each player (the solver's worth), and one player's alone */
      this.worth = model ? (final, out) => model.worth(final, out) : null;
    }
    Table.prototype.value = function (final, order, out) {
      return this.model ? this.model.worth(final, out) : E.prizeValues(final, this.stacks, [1], order, out);
    };
    Table.prototype.row = function (i, eff) { return openRow(this.n, i, eff, this.squeeze); };
    /* the ante and the blinds, as each player has them in the pot before anybody acts */
    Table.prototype.blinds = function () {
      const n = this.n, a = this.ante, posted = new Array(n);
      for (let k = 0; k < n; k++) posted[k] = Math.min(this.stacks[k], a + (k === n - 1 ? 1 : k === n - 2 ? 0.5 : 0));
      return posted;
    };
    /* a game for the solver: this table's stacks, antes and prizes, and what the question adds */
    Table.prototype.spec = function (extra) {
      const s = Object.assign({stacks: this.stacks, prizes: [1], deck: true}, extra);
      if (!s.posted) s.posted = this.blinds();
      if (this.cap) s.cap = this.cap;
      if (this.model) { s.worth = this.worth; s.scale = this.model.scale; }
      return s;
    };
    Table.prototype.run = function (key, make) {
      let run = this.runs.get(key);
      if (!run) { const spec = this.spec(make()); run = E.begin(spec, {}); run.want = this.n >= 5 ? 70 : 90; run.key = key; run.spec = spec; this.runs.set(key, run); }
      return run;
    };
    /* the same game solved for chips alone: its ranges are what some of the others may hold */
    Table.prototype.twin = function (run) {
      if (!run.twin) { run.twin = E.begin(Object.assign({}, run.spec, {worth: null, scale: null, prizes: [1]}), {}); run.twin.want = this.n >= 5 ? TWIN_PASSES : run.want; }
      return run.twin;
    };
    /* work on a run for about ms milliseconds; true when it is finished (with its twin, where one is wanted) */
    Table.prototype.advance = function (run, ms) {
      const t0 = Date.now();
      for (const r of this.chips ? [run, this.twin(run)] : [run]) {
        if (r.done) continue;
        while (r.passes < r.want) {
          r.step(1);
          if (r.passes > 25 && r.moved < 4e-4) break;
          if (Date.now() - t0 >= ms) return false;
        }
        r.finish();
      }
      return true;
    };
    Table.prototype.finished = function (run) { return !!run.done && (!this.chips || (!!run.twin && !!run.twin.done)); };
    Table.prototype.main = function () { return this.run("main", () => ({})); };
    /* the solved ranges, with the profiles of everybody but hero worked in */
    Table.prototype.shaped = function (run, hero) {
      const twin = this.chips && run.twin && run.twin.done ? run.twin.sol : null;
      const profiles = this.profiles.map((p, k) => (k === hero || std(p) ? null : !p.chips ? p : twin ? {bet: p.bet, call: p.call, from: twin, share: p.chips === true ? 1 : +p.chips}
        : std({bet: p.bet, call: p.call}) ? null : {bet: p.bet, call: p.call}));
      if (!profiles.some(Boolean)) return run.sol;
      const key = "shape:" + run.key + ":" + hero;
      if (!this.kept.has(key)) this.kept.set(key, run.sol.against(profiles));
      return this.kept.get(key);
    };
    Table.prototype.eff = function (hero, others) {
      let most = 0;
      for (const k of others) if (this.stacks[k] > most) most = this.stacks[k];
      return Math.min(this.stacks[hero], most || this.stacks[hero]);
    };
    Table.prototype.betFactor = function (k) { const p = this.profiles[k]; return p && p.bet != null ? p.bet : 1; };

    /* What one big blind more or less is worth to hero, in big blinds' worth of prize money (one is what a
       big blind of the tournament's average stack is worth): about one early on; more for a short stack near
       the money, whose chips are worth more than a big stack's; less for a big one.  The band inside which
       two plays count as equal goes with it. */
    Table.prototype.blindWorth = function (T, hero) {
      const st = this.stacks, n = st.length, x = Math.min(1, st[hero] / 2), o = new Float64Array(n);
      let rest = 0;
      for (let k = 0; k < n; k++) if (k !== hero) rest += st[k];
      if (!(rest > 0) || !(x > 0)) return 1;
      const up = this.value(st.map((v, k) => (k === hero ? v + x : v - x * v / rest)), T.order, o)[hero];
      const down = this.value(st.map((v, k) => (k === hero ? v - x : v + x * v / rest)), T.order, o)[hero];
      return Math.min(2.5, Math.max(0.15, T.scale * (up - down) / (2 * x)));
    };

    /* ---------- the questions ---------- */

    /* q: {hero, line, from: [players], size, limpers: [players]} -> an Ask: step(ms) until ready, then answer().
       line: open (nobody in), allin (from: the players all-in), raise (from[0] raised to size, from[1...]
       called), limp (limpers only called), re_allin (hero raised to size, from: the players then all-in).
       A raise is to size big blinds, the ante not counted. */
    Table.prototype.ask = function (q) { return new Ask(this, q); };

    function Ask(table, q) {
      this.t = table; this.q = q; this.ready = false; this.out = null;
      const n = table.n, hero = q.hero, a = table.ante;
      const later = range(hero + 1, n);
      this.later = later;
      if (q.line === "open" || q.line === "allin") this.run = table.main();
      else if (q.line === "raise") {
        const raiser = q.from[0], callers = q.from.slice(1), size = q.size || 2;
        this.run = table.run(`raise:${hero}:${q.from.join(".")}:${size}`, () => {
          const posted = table.blinds(), prior = [];
          posted[raiser] = Math.max(posted[raiser], a + size);
          for (const c of callers) posted[c] = Math.max(posted[c], a + size);
          prior[raiser] = scaled(table.row(raiser, table.eff(raiser, range(raiser + 1, n))), table.betFactor(raiser));
          for (const c of callers) prior[c] = limpRange(1);
          return {posted, prior, claimer: raiser, acts: [hero].concat(later, [raiser], callers)};
        });
      } else if (q.line === "limp") {
        const limpers = q.limpers;
        this.run = table.run(`limp:${hero}:${limpers.join(".")}`, () => {
          const posted = table.blinds(), prior = [];
          for (const c of limpers) { posted[c] = Math.max(posted[c], a + 1); prior[c] = limpRange(table.betFactor(c) > 1 ? 1.2 : 1); }
          /* if nobody moves in there is a flop; the pot is then counted to the big blind, or to the first
             caller when the big blind is the one asked (so that he has a decision) */
          return {posted, prior, claimer: hero === n - 1 ? limpers[0] : n - 1, acts: [hero].concat(later, limpers)};
        });
      } else if (q.line === "re_allin") {
        /* what the players behind hold depends on the hands hero raises: the game without a raise comes first */
        this.pre = table.main();
        this.make = () => table.raised(hero, q.size || 2);
      } else throw new Error("no such line: " + q.line);
    }
    /* the hands hero raises small first in, as the answer to "nobody in" has them (the game without a raise
       is solved first if it was not); where that answer raises nothing, his row and the premium hands */
    Table.prototype.raisers = function (hero) {
      const key = "raisers:" + hero;
      if (this.kept.has(key)) return this.kept.get(key);
      const mine = new Float64Array(NH);
      let any = false;
      if (hero < this.n - 1) {
        this.advance(this.main(), 1e9);
        const out = new Ask(this, {hero, line: "open"}).build();
        for (let h = 0; h < NH; h++) if (out.code[h] === "RAISE" || out.code[h] === "RAISE_CALL") { mine[h] = 1; any = true; }
      }
      if (!any) { const row = this.row(hero, this.eff(hero, range(hero + 1, this.n))); for (let h = 0; h < NH; h++) mine[h] = row[h] > 0 || premium[h] > 0 ? 1 : 0; }
      this.kept.set(key, mine);
      return mine;
    };
    /* the game after hero's own small raise: the players behind move all-in or fold, hero is asked last */
    Table.prototype.raised = function (hero, size) {
      const n = this.n;
      return this.run(`raised:${hero}:${size}`, () => {
        const posted = this.blinds(), prior = [];
        posted[hero] = Math.max(posted[hero], Math.min(this.ante + size, this.stacks[hero]));
        prior[hero] = this.raisers(hero);
        return {posted, prior, claimer: hero, acts: range(hero + 1, n).concat([hero])};
      });
    };

    Ask.prototype.step = function (ms) {
      if (this.ready) return true;
      if (this.pre) {
        if (!this.t.advance(this.pre, ms)) return false;
        this.pre = null;
        this.run = this.make();
        return false;
      }
      if (!this.t.advance(this.run, ms)) return false;
      this.out = this.build();
      this.ready = true;
      return true;
    };
    /* how far the solving is, 0 to 1 */
    Ask.prototype.progress = function () {
      if (this.ready) return 1;
      const two = this.t.chips;
      const more = this.t.n >= 5 ? TWIN_PASSES : 0;
      const part = (run) => Math.min(0.99, two ? ((run.done ? run.want : run.passes) + (run.twin ? (run.twin.done ? run.twin.want : run.twin.passes) : 0)) / (run.want + (more || run.want)) : run.passes / run.want);
      if (this.pre) return 0.5 * part(this.pre);
      return this.make ? 0.5 + 0.5 * part(this.run) : part(this.run);
    };

    /* For every hand: code (FOLD, ALLIN, RAISE, RAISE_CALL, CALL, CHECK, LIMP), gain (what the play is worth
       over the next best, in big blinds' worth of prize money), close, and for a close hand near: the plays it
       is close to. */
    Ask.prototype.build = function () {
      const t = this.t, q = this.q, n = t.n, hero = q.hero, run = this.run, T = run.T, sol = t.shaped(run, hero);
      const D = new Float64Array(NH), parts = {}, code = new Array(NH), gain = new Float64Array(NH), close = new Array(NH).fill(false);
      const near = new Array(NH).fill(null);
      const out = {code, gain, close, near, line: q.line, hero, names: t.names, scale: T.scale, notes: [], size: null, passes: run.passes, stage: t.stage};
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
      const worth = t.blindWorth(T, hero);
      const band = closeBand(eff) * Math.min(1, worth);
      out.band = band; out.worth = worth;

      if (q.line === "open") {
        /* the small blind of three or more acts first after the flop: it moves in, where that earns, up to 20bb */
        const row = t.row(hero, eff), mixTop = n > 2 && hero === n - 2 ? 20 : 16;
        out.row = row; out.rowWidth = widthOf(row);
        /* the small blind raises bigger: the big blind acts last after the flop */
        out.size = n > 2 && hero === n - 2 ? (eff < 25 ? 2.5 : 3) : (eff < 25 ? 2 : 2.2);
        for (let h = 0; h < NH; h++) {
          const d = D[h];
          if (eff < RAISE_FROM) {
            if (premium[h] && eff >= 12) { code[h] = "RAISE_CALL"; gain[h] = d; }
            else { code[h] = d > 0 ? "ALLIN" : "FOLD"; gain[h] = Math.abs(d); close[h] = Math.abs(d) < band; if (close[h]) near[h] = [d > 0 ? "FOLD" : "ALLIN"]; }
          } else if (eff <= mixTop) {
            if (premium[h]) { code[h] = "RAISE_CALL"; gain[h] = d; }
            /* an all-in that barely earns: a fold is worth as much, and so is the small raise the row would make */
            else if (d > 0) { code[h] = "ALLIN"; gain[h] = d; close[h] = d < band; if (close[h]) near[h] = row[h] >= 0.5 ? ["FOLD", "RAISE"] : ["FOLD"]; }
            else if (row[h] >= 0.5) { code[h] = "RAISE"; gain[h] = 0; }
            else { code[h] = "FOLD"; gain[h] = -d; close[h] = d > -band; if (close[h]) near[h] = ["ALLIN"]; }
          } else {
            if ((jam[h] || row[h] < 0.5) && d > 0.25 * Math.min(1, worth) && eff <= 20) { code[h] = "ALLIN"; gain[h] = d; }
            else if (row[h] >= 0.5) { code[h] = premium[h] && eff <= 40 ? "RAISE_CALL" : "RAISE"; gain[h] = 0; }
            else { code[h] = "FOLD"; gain[h] = Math.max(0, -d); }
          }
        }
        /* a handful of weak hands is no raising range: where the row leaves fewer than 3% of hands to raise
           beside the premium ones, they fold */
        let weak = 0;
        for (let h = 0; h < NH; h++) if (code[h] === "RAISE") weak += COMBOS[h] / 1326;
        if (weak > 0 && weak < 0.03) for (let h = 0; h < NH; h++) if (code[h] === "RAISE") { code[h] = "FOLD"; gain[h] = Math.max(0, -D[h]); close[h] = D[h] > -band; near[h] = close[h] ? ["ALLIN"] : null; }
        out.raises = code.some((c) => c === "RAISE" || c === "RAISE_CALL");
      } else if (q.line === "allin" || q.line === "re_allin") {
        /* a call that leaves chips behind with players still to act is made as an all-in */
        const most = Math.max.apply(null, q.from.map((k) => t.stacks[k]));
        const over = q.line === "allin" && this.later.length > 0 && t.stacks[hero] > most + 1e-9;
        for (let h = 0; h < NH; h++) {
          code[h] = D[h] > 0 ? (over ? "ALLIN" : "CALL") : "FOLD"; gain[h] = Math.abs(D[h]); close[h] = Math.abs(D[h]) < band;
          if (close[h]) near[h] = [D[h] > 0 ? "FOLD" : over ? "ALLIN" : "CALL"];
        }
        out.over = over;
      } else if (q.line === "raise") {
        const raiser = q.from[0], callers = q.from.slice(1), size = q.size || 2, posted = T.post;
        let pot = 0;
        for (let k = 0; k < n; k++) pot += posted[k];
        const toCall = Math.min(t.ante + size, t.stacks[hero]) - posted[hero], price = toCall / (pot + toCall);
        /* the big blind acts last after the flop against the small blind alone; heads-up the raiser is the button */
        const bb = hero === n - 1, last = n > 2 && raiser === n - 2 && callers.length === 0;
        const er = T.hold[raiser].eqv, ec = callers.map((c) => T.hold[c].eqv);
        out.price = price; out.toCall = toCall; out.raiser = raiser; out.callers = callers; out.size = size;
        out.raiseWidth = T.hold[raiser].width;
        /* the big blind's call, in prize money like the all-in: he wins the pot with the share of his equity
           the hand keeps, or loses the call to the raiser */
        const pays = bb && toCall > 0 && toCall < t.stacks[hero] - posted[hero];
        let vWin = 0, vLose = 0;
        if (pays) {
          const final = t.stacks.map((v, k) => v - posted[k]), o = new Float64Array(n);
          final[hero] += pot;
          vWin = t.value(final, T.order, o)[hero];
          final[hero] -= pot + toCall; final[raiser] += pot + toCall;
          vLose = t.value(final, T.order, o)[hero];
        }
        const couldCall = new Array(NH).fill(false);
        for (let h = 0; h < NH; h++) {
          const d = D[h];
          let callWorth = -1, eq = er[h];
          if (ec.length) { let o = (1 - eq) / Math.max(0.02, eq); for (const e of ec) o += (1 - e[h]) / Math.max(0.02, e[h]); eq = 1 / (1 + o); }
          const keep = realised(h, eff, last);
          const margin = CALL_MARGIN * (ec.length ? 2 / (2 + ec.length) : 1);
          if (pays) callWorth = (vLose + Math.min(0.95, eq * keep) * (vWin - vLose) - parts.fold[h]) * T.scale;
          const canCall = pays && callWorth > 0 && eq * keep >= price + margin;
          couldCall[h] = canCall;
          if (d > 0 && (!canCall || d >= callWorth)) { code[h] = "ALLIN"; gain[h] = d - (canCall ? callWorth : 0); close[h] = gain[h] < band; if (close[h]) near[h] = [canCall ? "CALL" : "FOLD"]; }
          else if (canCall) {
            /* a call is close to a fold by its price, and to the all-in where that earns nearly as much */
            const thin = eq * keep < price + margin + 0.03, both = d > 0 && callWorth - d < band;
            code[h] = "CALL"; gain[h] = callWorth - Math.max(0, d); close[h] = thin || both;
            if (close[h]) near[h] = (thin ? ["FOLD"] : []).concat(both ? ["ALLIN"] : []);
          } else {
            const nearly = d > -band, priced = bb && eq * keep >= price;
            code[h] = "FOLD"; gain[h] = -d; close[h] = nearly || priced;
            if (close[h]) near[h] = (nearly ? ["ALLIN"] : []).concat(priced ? ["CALL"] : []);
          }
        }
        out.eq = er; out.keepLast = last;
        if (eff > DEEP) {
          /* by rule: the hands that call an all-in re-raise (three times the raise, four from a blind); the next
             best move in where that earns a big blind; in position a pair or suited high cards call; the big
             blind's call by its price stands */
          const list = raiser < n - 4 ? reraise.early : reraise.late, blind = hero >= n - 2, clear = Math.min(1, worth);
          out.byRule = true; out.raiseTo = Math.round(size * (blind ? 4 : 3) * 2) / 2;
          for (let h = 0; h < NH; h++) {
            const pair = h % 14 === 0, small = pair && h / 14 > 7;            // 66 and lower
            close[h] = false; near[h] = null; gain[h] = 0;
            if (list[h] >= 0.5) code[h] = "RAISE_CALL";
            else if (shoveMid[h] >= 0.5 && eff <= MID && D[h] >= clear) { code[h] = "ALLIN"; gain[h] = D[h]; }
            else if (bb) code[h] = couldCall[h] ? "CALL" : "FOLD";
            else if (!blind && callIn[h] >= 0.5 && (!small || eff >= 15 * size)) code[h] = "CALL";
            else code[h] = "FOLD";
          }
        }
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
          vWin = t.value(final, T.order, o)[hero];
          final[hero] -= pot; final[limpers[0]] += pot;
          vLose = t.value(final, T.order, o)[hero];
        }
        for (let h = 0; h < NH; h++) {
          let o = 0;
          for (const e of es) o += (1 - e[h]) / Math.max(0.02, e[h]);
          const eq = 1 / (1 + o), keep = realised(h, eff, false);
          if (bb) {
            const p = Math.min(0.95, eq * keep), check = (vLose + p * (vWin - vLose)) * T.scale, inn = parts.in[h] * T.scale, d = inn - check;
            code[h] = d > 0 ? "ALLIN" : "CHECK"; gain[h] = Math.abs(d); close[h] = Math.abs(d) < band; D[h] = d;
            if (close[h]) near[h] = [d > 0 ? "CHECK" : "ALLIN"];
          } else {
            const d = D[h], price = 0.5 / (pot + 0.5), limps = sbSeat && eff > 16 && eq * keep >= price + COMPLETE_MARGIN;
            if (d > 0) { code[h] = "ALLIN"; gain[h] = d; close[h] = d < band; if (close[h]) near[h] = limps ? ["FOLD", "LIMP"] : ["FOLD"]; }
            else if (limps) { code[h] = "LIMP"; gain[h] = 0; }
            else { code[h] = "FOLD"; gain[h] = -d; close[h] = d > -band; if (close[h]) near[h] = ["ALLIN"]; }
          }
        }
        if (eff > DEEP) {
          /* by rule: raise with the opening row of a seat one place earlier for each caller (a blind: counted
             from the cutoff), and always with the best hands; from the cutoff on, call along with hands that
             flop well; the small blind's call by its price and the big blind's free flop stand */
          const blind = hero >= n - 2, k = limpers.length;
          const row = n === 2 ? rows.deep[2] : openRow(n, Math.max(0, (blind ? n - 4 : hero) - k), eff, t.squeeze);
          out.byRule = true; out.raiseTo = (blind ? 4 : 3) + k; out.row = row;
          for (let h = 0; h < NH; h++) {
            const was = code[h];
            close[h] = false; near[h] = null; gain[h] = 0;
            if (premium[h] >= 0.5) code[h] = "RAISE_CALL";
            else if (row[h] >= 0.5 || overCallers[h] >= 0.5) code[h] = "RAISE";
            else if (bb) code[h] = "CHECK";
            else if (was === "LIMP" || (hero >= n - 4 && callAlong[h] >= 0.5)) code[h] = "LIMP";
            else code[h] = "FOLD";
          }
        }
      }
      if (out.raiseTo == null && q.line === "open") out.raiseTo = out.size;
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
      let rows = null;
      const solved = () => {
        if (!t.finished(run)) return null;
        if (rows) return rows;
        const T = run.T, sol = t.shaped(run, hero);
        rows = [];
        for (let k = hero + 1; k < t.n; k++) {
          const mask = ((1 << k) | T.start) & T.before[hero];
          if (!sol.R[hero * T.full + mask]) continue;
          const D = new Float64Array(NH);
          sol.delta(hero, mask, D);
          for (let h = 0; h < NH; h++) D[h] *= T.scale;
          rows.push({player: k, name: t.names[k], D});
        }
        return rows;
      };
      return {run, done: () => t.finished(run),
        read(h) { const r = solved(); return r && r.map((x) => ({player: x.player, name: x.name, code: x.D[h] > 0 ? "CALL" : "FOLD", gain: Math.abs(x.D[h])})); },
        /* for every hand: 2 it calls every player's all-in, 1 some, 0 none */
        calls() {
          const r = solved();
          if (!r) return null;
          const out = new Uint8Array(NH);
          for (let h = 0; h < NH; h++) { let c = 0; for (const x of r) if (x.D[h] > 0) c++; out[h] = r.length && c === r.length ? 2 : c ? 1 : 0; }
          return out;
        }};
    };

    return {table: (input) => new Table(input), parseRange, formatRange, openRow, widthOf, realised, seatNames, HANDS, rows};
  }

  /* ---------- the blinds and the clock ---------- */

  /* the big blind in chips at a place in the list of levels (from 0; a fraction: on the way to the next);
     past the last level seen, a fifth more with each */
  function blindAt(x) {
    const top = LEVELS.length - 1;
    if (x >= top) return LEVELS[top][1] * Math.pow(1.2, x - top);
    const k = Math.max(0, Math.floor(x));
    return LEVELS[k][1] + (LEVELS[k + 1][1] - LEVELS[k][1]) * (Math.max(0, x) - k);
  }
  /* each player's ante at a level, in big blinds */
  const anteAt = (level) => { const l = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, Math.round(level)))]; return l[2] / l[1]; };
  /* Hands a minute at a tournament table, by the players at it.  With six and with five players it is the
     pace of the two Daily Hypers whose hand histories were read (146 and 47 hands timed from the start of
     one to the start of the next: 1.40 and 1.60); the others are set beside those and were not measured.
     A level of three minutes is then about four hands at a table of six. */
  const HANDS_A_MINUTE = [2.6, 2.6, 2.6, 2.1, 1.8, 1.6, 1.4, 1.3, 1.2, 1.1];
  const handsAMinute = (n) => HANDS_A_MINUTE[Math.max(2, Math.min(9, Math.round(n)))];
  const handsALevel = (n) => GAME.minutes * handsAMinute(n);
  /* What a round of folding costs: the stack when the big blind reaches the seat, and back in the same seat
     a round later, in the big blinds of that moment.  place: the seat's turn in the order of play (n - 1 the
     big blind); level: where the blinds are in the list (from 0); ante: each player's, in big blinds.  Every
     hand to come is counted at the blinds it has on average (how far into its level the table is, is not
     known). */
  function clock(stack, n, place, level, ante) {
    const per = handsALevel(n), a = ante == null ? ANTE : ante, at = Math.max(0, Number(level) || 0);
    const rel = (j) => blindAt(at + j / per) / blindAt(at);
    const toBlind = (place + 1) % n;
    let chips = stack, atBlind = stack;
    for (let j = 0; j < n; j++) {
      const seat = ((place - j) % n + n) % n;
      if (j === toBlind) atBlind = chips / rel(j);
      chips -= ((seat === n - 1 ? 1 : seat === n - 2 ? 0.5 : 0) + a) * rel(j);
    }
    return {hands: toBlind, atBlind: Math.max(0, atBlind), round: Math.max(0, chips / rel(n)), gone: chips <= 0, per};
  }
  /* a raise this big is the raiser's all-in: he does not fold after it */
  const commits = (size, stack) => size >= ALLIN_SHARE * stack;

  return {create, DEEP, MID, RERAISE, SHOVE_MID, CALL_IN_POSITION, OVER_CALLERS, CALL_ALONG, GAME, LEVELS, ANTE, STAGES, STAGE_KEYS, PROFILES, ROWS, NAMES, parseRange, formatRange, seatNames, realised,
    stageTour, stageOf, blindAt, anteAt, handsAMinute, handsALevel, clock, commits};
});
