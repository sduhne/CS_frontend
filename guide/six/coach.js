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
   answer is then the best reply to him, not to a perfect player.  A profile with chips set is a player who
   takes no account of the prizes: every game is then solved a second time for chips alone, and he holds the
   ranges of that game (chips: 1), or holds them that share of the time (chips: 0.3: the kind "Calls a lot").
   A player of whom nothing is known has a profile of his own, counted in real games (often, floor, safe:
   PROFILES, below).

   Players are numbered in the order they act before the flop, as in engine.js. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Spin6Coach = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const NH = 169, GRID = "AKQJT98765432";

  /* GGPoker's Spin & Gold with six players (ggpoker.com/poker-games/spin-gold, December 2026): the prizes in
     buy-ins by multiplier and how often each comes in 100 million games (the $1 table: the biggest prize and
     its odds differ a little by buy-in).
     The structure is not on that page today ("The starting chip, blind structure, and time bank are applied
     differently according to the Spin Multiplier" is all it says).  The 26 levels, and for x4, x6 and x10 the
     starting chips and the length of a level, are GGPoker's own table as its page showed it on 1 August 2022;
     the page of Natural8, which runs the same games on the same network, shows the same today, and with it the
     x8 game and the levels that are counted in hands (x20: 10, x100 and x200: 15).  No ante.  The jackpot game
     (1,000 chips, levels of 20 hands; 40 games in 100 million) is counted with x100. */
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

  /* What kind of player: the width of his all-ins and raises, and of his calls, against the solved ones.
     often: how often he moves all-in first with a hand of the solved range (the same hands, less often).
     floor: a share of his hands that he never folds to an all-in, the best ones first; safe: the same where
     the call is not for all his chips (he has more than every player who is all-in before him).
     chips: the share of the time he takes no account of the prizes.  His ranges are then those of the same
     table solved for chips alone: about one and a half times the calls early in a game, up to five times
     with three left.
     Unknown, the kind every player starts as, is the other players as they were counted in the player's own
     games (the hand histories of 52 games: 727 calls and folds against an all-in, 997 spots first in):
       - first in they moved all-in 0.64 times as often as the solved game, and not only with better hands;
         with the hands that came in another way, two of them had all the chips of the shorter in against
         each other 0.77 times as often as the solved game has it after the player's own fold (49 times in 241
         hands, for 63.3): often 0.7, which has it 49 times;
       - a player who is out if he loses the call called 83 times where solid players make 65.5, and all of
         the difference is where a solid player all but never calls (31 calls for 13.9): a floor of 0.12;
       - a player who covers the all-in called as solid players do, or less (60 times for 70.0): no floor.
     A share of play for chips, which Unknown was until page 17 (three in ten; one in two on page 9), has
     too many calls by players who cover: near the money they called 27 times where it has 45.  That kind is
     still there as "Calls a lot", for a table that has shown such calls.  tools/spin6_sim.js plays the games
     that set the two against each other; the playbook has the count and the numbers. */
  const PROFILES = {
    unknown: {label: "Unknown", bet: 1, call: 1, floor: 0.12, safe: 0, often: 0.7, does: "is unknown", say: "nothing is known yet: taken to play as the players of your own games were counted"},
    std: {label: "Solid", bet: 1, call: 1, does: "is solid", say: "plays the solved ranges: folds for the prizes"},
    loose: {label: "Calls a lot", bet: 1, call: 1, chips: 0.3, does: "calls a lot", say: "calls an all-in as if chips were money three times in ten"},
    tight: {label: "Tight", bet: 0.7, call: 0.7, does: "is tight", say: "moves in and calls with fewer hands"},
    station: {label: "Calls wide", bet: 1, call: 1.6, does: "calls wide", say: "calls an all-in with far too many hands"},
    wild: {label: "Wild", bet: 1.6, call: 1.5, does: "is wild", say: "moves in and calls with far too many hands"},
    passive: {label: "Passive", bet: 0.6, call: 1.3, does: "is passive", say: "rarely moves in first, calls too much"},
    chips: {label: "For chips", bet: 1, call: 1, chips: 1, does: "plays for chips", say: "plays as if chips were money: does not fold for the prizes"},
  };

  /* Opening rows by players behind, deep and with 25bb or less.  They are the quick guide's "Play to win" rows
     (written for a big blind ante: 2.5bb in the pot) one seat tighter for the first three seats, because here
     there is no ante and 1.5bb to win; the button's is about a solver's width three-handed without an ante
     (40% of hands with 25bb).  On the bubble a seat with two or more players behind plays the row of the seat
     before it (squeeze). */
  const SB_ROW = "22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o";
  const ROWS = {
    deep: {6: "55+, A8s+, A5s-A4s, K9s+, Q9s+, J9s+, T9s, ATo+, KJo+",
           5: "44+, A7s+, A5s-A3s, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+",
           4: "33+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, ATo+, KJo+, QJo",
           3: "22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo",
           2: "22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o",
           1: SB_ROW},
    short: {6: "66+, A9s+, A5s, KTs+, QTs+, JTs, AJo+, KQo",
            5: "55+, A8s+, A5s-A4s, K9s+, Q9s+, J9s+, T9s, ATo+, KJo+",
            4: "44+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+, QJo",
            3: "22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 98s, 87s, A9o+, KTo+, QTo+, JTo",
            2: "22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 97s+, 86s+, 76s, 65s, A2o+, K8o+, Q9o+, J9o+, T9o",
            1: SB_ROW},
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
    for (const k of [1, 2, 3, 4, 5, 6]) { rows.deep[k] = parseRange(ROWS.deep[k]); rows.short[k] = parseRange(ROWS.short[k]); }
    const premium = parseRange(PREMIUM), jam = parseRange(JAM);
    const widthOf = (R) => { let s = 0; for (let h = 0; h < NH; h++) s += COMBOS[h] * R[h]; return s / 1326; };
    /* the hands a seat raises first in: n players, i his place in the order of play, eff his stack in play;
       squeeze: one more player out means a prize */
    function openRow(n, i, eff, squeeze) {
      if (n === 2) return rows.hu;
      const behind = n - 1 - i;
      return (eff <= 25 ? rows.short : rows.deep)[behind <= 1 ? 1 : Math.min(6, behind + (squeeze ? 1 : 0))];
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
    const std = (p) => !p || (!p.chips && !p.floor && (p.often == null || p.often >= 1) && Math.abs((p.bet == null ? 1 : p.bet) - 1) < 1e-9 && Math.abs((p.call == null ? 1 : p.call) - 1) < 1e-9);
    const closeBand = (eff) => Math.max(0.05, 0.008 * eff);
    const TWIN_PASSES = 30;

    /* ---------- one table, solved once for every question about it ---------- */

    /* input: {stacks: big blinds in the order of play, prizes, profiles: [{bet, call, chips} or null]}.
       Solved games are kept by what they are asked for; step(ms) works on the ones a question waits for. */
    function Table(input) {
      this.stacks = Array.from(input.stacks, Number);
      this.n = this.stacks.length;
      this.prizes = Array.from(input.prizes, Number);
      this.profiles = input.profiles || [];
      this.runs = new Map();
      this.names = seatNames(this.n);
      this.squeeze = this.n > 2 && this.n - this.prizes.length <= 1;
      /* a player who plays for chips: every game is solved a second time for chips alone, and he holds its
         ranges.  Heads-up the two games are one (both players have the second prize). */
      this.chips = this.n > 2 && this.profiles.some((p) => p && p.chips);
      this.kept = new Map();
    }
    Table.prototype.row = function (i, eff) { return openRow(this.n, i, eff, this.squeeze); };
    Table.prototype.run = function (key, make) {
      let run = this.runs.get(key);
      if (!run) { const spec = make(); run = E.begin(spec, {}); run.want = this.n >= 5 ? 70 : 90; run.key = key; run.spec = spec; this.runs.set(key, run); }
      return run;
    };
    /* the same game solved for chips alone (kept with the game: tables that share one share this too).  Its
       ranges are only what some of the others may hold.  With five or six players, where a game takes long, it
       gets 30 passes: against 150, the answers made with it differ on two hands in a thousand, worth less
       than a hundred-thousandth of a big blind a decision.  With three or four, where the calls settle
       slowly, as many as the game itself. */
    Table.prototype.twin = function (run) {
      if (!run.twin) { run.twin = E.begin(Object.assign({}, run.spec, {prizes: [1]}), {}); run.twin.want = this.n >= 5 ? TWIN_PASSES : run.want; }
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
    Table.prototype.main = function () { return this.run("main", () => ({stacks: this.stacks, prizes: this.prizes})); };
    /* the solved ranges, with the profiles of everybody but hero worked in */
    Table.prototype.shaped = function (run, hero) {
      const twin = this.chips && run.twin && run.twin.done ? run.twin.sol : null;
      /* without a second game (heads-up, where the two games are one) a chips profile leaves its widths, if any */
      /* fewer first all-ins (often) were counted where nobody had come in: in the games after a raise or a call
         the kind keeps its other numbers */
      const main = run.key === "main", own = (p) => (main || p.often == null ? p : Object.assign({}, p, {often: null}));
      const profiles = this.profiles.map((p, k) => (k === hero || std(p) ? null : !p.chips ? (std(own(p)) ? null : own(p)) : twin ? {bet: p.bet, call: p.call, from: twin, share: p.chips === true ? 1 : +p.chips}
        : std({bet: p.bet, call: p.call}) ? null : {bet: p.bet, call: p.call}));
      if (!profiles.some(Boolean)) return run.sol;
      /* kept by the table, not by the run: tables with other kinds of player may share a solved game */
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

    /* ---------- the questions ---------- */

    /* What one big blind more or less is worth to hero, in big blinds' worth of prize money: about one at the
       start of a game, less near the money, a quarter heads-up in a x4 game (three of the four buy-ins are paid
       whatever happens).  The band inside which two plays count as equal shrinks with it.  T: the solver's
       table of these stacks (a run's or a solution's T). */
    function blindWorth(T, stacks, prizes, hero) {
      const n = stacks.length, x = Math.min(1, stacks[hero] / 2), o = new Float64Array(n);
      let rest = 0;
      for (let k = 0; k < n; k++) if (k !== hero) rest += stacks[k];
      const up = E.prizeValues(stacks.map((v, k) => (k === hero ? v + x : v - x * v / rest)), stacks, prizes, T.order, o)[hero];
      const down = E.prizeValues(stacks.map((v, k) => (k === hero ? v - x : v + x * v / rest)), stacks, prizes, T.order, o)[hero];
      return Math.min(1, Math.max(0.15, T.scale * (up - down) / (2 * x)));
    }
    /* What is counted for the blinds to come when hero is first in (lee below), in big blinds' worth of prize
       money: nothing where the stack that can be lost is deep enough for a small raise.  forChips: how much of
       the time the other players are taken to play for chips, from 0 to 1 (the average over them).  Players who
       call for chips knock each other out more often, which a player who folds is paid for, and they call the
       all-in more often: against them waiting costs less and moving in more.  So less of it is counted the
       more they are taken to play for chips (leeKeep below): a fifth against unknown players, nothing against
       players who play for chips. */
    function aheadFor(T, stacks, prizes, hero, forChips) {
      const n = stacks.length, chips = lee(stacks[hero], (hero + 1) % n, n), keep = leeKeep(forChips);
      if (!(chips > 0) || !(keep > 0)) return 0;
      let most = 0;
      for (let k = hero + 1; k < n; k++) if (stacks[k] > most) most = stacks[k];
      return Math.min(stacks[hero], most || stacks[hero]) < RAISE_FROM ? keep * chips * blindWorth(T, stacks, prizes, hero) : 0;
    }
    /* how much of the time the players other than hero are taken to play for chips (their kinds: Unknown three
       times in ten, For chips always) */
    Table.prototype.forChips = function (hero) {
      let sum = 0;
      for (let k = 0; k < this.n; k++) { const p = k === hero ? null : this.profiles[k]; if (p && p.chips) sum += p.chips === true ? 1 : +p.chips; }
      return this.n > 1 ? sum / (this.n - 1) : 0;
    };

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
          prior[raiser] = scaled(table.row(raiser, table.eff(raiser, range(raiser + 1, n))), table.betFactor(raiser));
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
      } else if (q.line === "re_allin") {
        /* what the players behind hold depends on the hands hero raises: the game without a raise comes first */
        this.pre = table.main();
        this.make = () => table.raised(hero, q.size || 2);
      } else throw new Error("no such line: " + q.line);
    }
    const range = (a, b) => { const out = []; for (let k = a; k < b; k++) out.push(k); return out; };
    function blinds(table) {
      const n = table.n, posted = new Array(n).fill(0);
      posted[n - 2] = Math.min(0.5, table.stacks[n - 2]);
      posted[n - 1] = Math.min(1, table.stacks[n - 1]);
      return posted;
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
        const posted = blinds(this), prior = [];
        posted[hero] = Math.max(posted[hero], Math.min(size, this.stacks[hero]));
        prior[hero] = this.raisers(hero);
        return {stacks: this.stacks, prizes: this.prizes, posted, prior, claimer: hero, acts: range(hero + 1, n).concat([hero])};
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
      const more = this.t.n >= 5 ? TWIN_PASSES : 0;          // the twin's passes, where they are not the game's own
      const part = (run) => Math.min(0.99, two ? ((run.done ? run.want : run.passes) + (run.twin ? (run.twin.done ? run.twin.want : run.twin.passes) : 0)) / (run.want + (more || run.want)) : run.passes / run.want);
      if (this.pre) return 0.5 * part(this.pre);
      return this.make ? 0.5 + 0.5 * part(this.run) : part(this.run);
    };

    /* For every hand: code (FOLD, ALLIN, RAISE, RAISE_CALL, CALL, CHECK, LIMP), gain (what the play is worth
       over the next best, in big blinds' worth of prize money), close, and for a close hand near: the plays it
       is close to (a hand is close to one play or two, never to every other play); and what the page says
       beside it. */
    Ask.prototype.build = function () {
      const t = this.t, q = this.q, n = t.n, hero = q.hero, run = this.run, T = run.T, sol = t.shaped(run, hero);
      const D = new Float64Array(NH), parts = {}, code = new Array(NH), gain = new Float64Array(NH), close = new Array(NH).fill(false);
      const near = new Array(NH).fill(null);
      const out = {code, gain, close, near, line: q.line, hero, names: t.names, scale: T.scale, notes: [], size: null, passes: run.passes};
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
      const worth = blindWorth(T, t.stacks, t.prizes, hero);
      const band = closeBand(eff) * worth;
      out.band = band; out.worth = worth;

      if (q.line === "open") {
        /* the small blind of three or more acts first after the flop: it moves in, where that earns, up to 20bb */
        const row = t.row(hero, eff), mixTop = n > 2 && hero === n - 2 ? 20 : 16;
        out.row = row; out.rowWidth = widthOf(row);
        /* the small blind raises bigger: the big blind acts last after the flop */
        out.size = n > 2 && hero === n - 2 ? (eff < 25 ? 2.5 : 3) : (eff < 25 ? 2 : 2.2);
        /* the blinds to come (lee above): what the model leaves out when hero posts the big blind in the next
           hand or the one after */
        const toBlind = (hero + 1) % n, ahead = aheadFor(T, t.stacks, t.prizes, hero, t.forChips(hero));
        if (ahead > 0) { for (let h = 0; h < NH; h++) D[h] += ahead; out.lee = {hands: toBlind, bb: ahead}; }
        for (let h = 0; h < NH; h++) {
          const d = D[h];
          if (eff < RAISE_FROM) {
            if (premium[h] && eff >= 12) { code[h] = "RAISE_CALL"; gain[h] = d; }
            /* an all-in that rests on more than half of what is counted for the blinds to come is close as well:
               that figure is known only roughly */
            else { code[h] = d > 0 ? "ALLIN" : "FOLD"; gain[h] = Math.abs(d); close[h] = Math.abs(d) < band || (d > 0 && d < 0.5 * ahead); if (close[h]) near[h] = [d > 0 ? "FOLD" : "ALLIN"]; }
          } else if (eff <= mixTop) {
            if (premium[h]) { code[h] = "RAISE_CALL"; gain[h] = d; }
            /* an all-in that barely earns: a fold is worth as much, and so is the small raise the row would make */
            else if (d > 0) { code[h] = "ALLIN"; gain[h] = d; close[h] = d < band; if (close[h]) near[h] = row[h] >= 0.5 ? ["FOLD", "RAISE"] : ["FOLD"]; }
            else if (row[h] >= 0.5) { code[h] = "RAISE"; gain[h] = 0; }
            else { code[h] = "FOLD"; gain[h] = -d; close[h] = d > -band; if (close[h]) near[h] = ["ALLIN"]; }
          } else {
            if ((jam[h] || row[h] < 0.5) && d > 0.25 * worth && eff <= 20) { code[h] = "ALLIN"; gain[h] = d; }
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
        const toCall = Math.min(size, t.stacks[hero]) - posted[hero], price = toCall / (pot + toCall);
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
          vWin = E.prizeValues(final, t.stacks, t.prizes, T.order, o)[hero];
          final[hero] -= pot + toCall; final[raiser] += pot + toCall;
          vLose = E.prizeValues(final, t.stacks, t.prizes, T.order, o)[hero];
        }
        for (let h = 0; h < NH; h++) {
          const d = D[h];
          let callWorth = -1, eq = er[h];
          if (ec.length) { let o = (1 - eq) / Math.max(0.02, eq); for (const e of ec) o += (1 - e[h]) / Math.max(0.02, e[h]); eq = 1 / (1 + o); }
          const keep = realised(h, eff, last);
          const margin = CALL_MARGIN * (ec.length ? 2 / (2 + ec.length) : 1);
          if (pays) callWorth = (vLose + Math.min(0.95, eq * keep) * (vWin - vLose) - parts.fold[h]) * T.scale;
          const canCall = pays && callWorth > 0 && eq * keep >= price + margin;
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
            if (close[h]) near[h] = [d > 0 ? "CHECK" : "ALLIN"];
          } else {
            const d = D[h], price = 0.5 / (pot + 0.5), limps = sbSeat && eff > 16 && eq * keep >= price + COMPLETE_MARGIN;
            if (d > 0) { code[h] = "ALLIN"; gain[h] = d; close[h] = d < band; if (close[h]) near[h] = limps ? ["FOLD", "LIMP"] : ["FOLD"]; }
            else if (limps) { code[h] = "LIMP"; gain[h] = 0; }
            else { code[h] = "FOLD"; gain[h] = -d; close[h] = d > -band; if (close[h]) near[h] = ["ALLIN"]; }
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

    return {table: (input) => new Table(input), parseRange, openRow, widthOf, realised, seatNames, HANDS, rows, ahead: aheadFor, blindWorth};
  }

  /* The blinds of a table are read off its stacks.  The chips in play never change (six starting stacks: 1,800
     in x4 and x6), so the big blind is those chips over the big blinds on the table: three players with 9, 6
     and 5bb in a x4 game are playing 90 chips a big blind, between the levels 40/80 and 50/100.
     bb: that big blind in chips; level: the level it is nearest to (from 0; by ratio); at: where it is in the
     list of levels, with a fraction (4.5: half way from the fifth level to the sixth); exact: within 4% of
     the level (stacks are typed to a tenth of a big blind).  Stacks that are not those of one game (a table
     set up by hand) are read the same way: the blinds at which a game would have them.
     up, down: the big blind one step on and one step back, 0 where there is none.  A step goes to the next
     level of the list and lands on it, so stacks that were between two levels, or a little off after a few
     steps, are those of a real level afterwards.  Stacks deeper than the game starts with (under 10/20) go
     up by the list's first step, half as much again, until they reach 10/20; there is no step back there. */
  const NEAR = 1.04;
  function blindsOf(game, stacks) {
    const g = GAMES[game] || GAMES.x4, top = BLINDS.length - 1;
    let total = 0;
    for (const v of stacks) total += v > 0 ? v : 0;
    const bb = total > 0 ? 6 * g.chips / total : BLINDS[0];
    let level = 0;
    for (let k = 1; k <= top; k++) if (Math.abs(Math.log(BLINDS[k] / bb)) < Math.abs(Math.log(BLINDS[level] / bb))) level = k;
    let at = 0;
    if (bb >= BLINDS[top]) at = top;
    else if (bb > BLINDS[0]) { let k = 0; while (BLINDS[k + 1] <= bb) k++; at = k + (bb - BLINDS[k]) / (BLINDS[k + 1] - BLINDS[k]); }
    let up = 0, down = 0;
    for (let k = 0; k <= top; k++) { if (!up && BLINDS[k] > bb * NEAR) up = BLINDS[k]; if (BLINDS[k] < bb / NEAR) down = BLINDS[k]; }
    const under = bb * NEAR < BLINDS[0];
    if (under && bb * 1.5 * NEAR < BLINDS[0]) up = bb * 1.5;
    return {bb, level, at, exact: Math.abs(Math.log(BLINDS[level] / bb)) < Math.log(NEAR), under, over: bb > BLINDS[top] * NEAR, chips: 6 * g.chips, up, down};
  }
  /* the big blind at a place in the list of levels (a fraction: on the way to the next); past the last level,
     which no game reaches, a fifth more with each */
  function blindAt(x) {
    const top = BLINDS.length - 1;
    if (x >= top) return BLINDS[top] * Math.pow(1.2, x - top);
    const k = Math.max(0, Math.floor(x));
    return BLINDS[k] + (BLINDS[k + 1] - BLINDS[k]) * (Math.max(0, x) - k);
  }

  /* What a round of folding costs: the stack when the big blind reaches the seat, and back in the same seat a
     round later, in the big blinds of that moment.  place: the seat's turn in the order of play (n - 1 the big
     blind, n - 2 the small blind); every hand it moves one turn earlier, and the first seat becomes the big
     blind.  A level lasts so many hands (timed levels: by the hands a minute below).
     at: where the blinds are in the list of levels (blindsOf).  The levels that follow are then the game's
     own: from 10/20 the next four are 1.5, 1.33, 1.5 and 1.33 times the one before, from 40/80 on a quarter
     more at most.  How far into its level the game is, is not known: every hand to come is counted at the
     blinds it has on average.  Without at, every level is taken as 1.28 times the one before, the average of
     the list's first twelve levels. */
  const GROWTH = 1.28;
  /* Hands a minute by the players at the table, as GGPoker's own hand histories had them: 27 games of
     December 2026, 434 hands timed from the start of one to the start of the next (six players 135 hands, five
     81, four 78, three 104, heads-up 36).  Nobody publishes the figure.  Until page 12 a guess stood here (1.5
     with six players, rising to 2.9 heads-up); page 12 had the figures of the first thirteen of these games
     (1.9, 2.4, 3.0, 4.2 and 5.5). */
  const HANDS_A_MINUTE = [5.7, 5.7, 5.7, 4.0, 2.8, 2.3, 2.0];
  const handsAMinute = (n) => HANDS_A_MINUTE[Math.max(2, Math.min(6, Math.round(n)))];
  const handsALevel = (game, n) => { const g = GAMES[game] || GAMES.x4; return g.hands || g.minutes * handsAMinute(n); };
  function clock(stack, n, place, game, at) {
    const per = handsALevel(game, n);
    const level = at == null ? (j) => { const k = Math.floor(j / per); return Math.pow(GROWTH, k) * (1 + (GROWTH - 1) * (j / per - k)); }
                             : (j) => blindAt(at + j / per) / blindAt(at);
    const toBlind = (place + 1) % n;
    let chips = stack, atBlind = stack;
    for (let j = 0; j < n; j++) {
      const seat = ((place - j) % n + n) % n;
      if (j === toBlind) atBlind = chips / level(j);
      chips -= (seat === n - 1 ? 1 : seat === n - 2 ? 0.5 : 0) * level(j);
    }
    return {hands: toBlind, atBlind: Math.max(0, atBlind), round: Math.max(0, chips / level(n)), gone: chips <= 0, per};
  }

  /* The blinds to come.  The prize model counts one hand: a player who folds keeps his chips in it.  At the
     table the seats before the blinds post them in the hands that follow, and the blinds go up meanwhile; for
     a short stack that is a good part of what it has.  So the model makes the fold of a short stack in those
     seats too good.
     By how much was measured twice (the playbook, "The blinds to come", has the figures).  Spots were played
     out with real cards (tools/spin6_sim.js, spot): the hand with the all-in and with the fold, then six hands
     more with every player on the solved game and the blinds going up by the clock, the prizes counted at the
     end, set against the same spot dealt with no further hand.  And the next hand or two were counted exactly,
     at the same blinds, the other players' ranges as the page has them and the player's own play in them the
     best there is.  Moving in first came out worth more than the one hand says, by about the same whatever the
     hand, in big blinds of chips:
       the seat that posts the big blind next hand, three players: with 5 big blinds or less 0.2 to 0.3 in the
         games played out and 0.15 to 0.25 in the exact count; with 6 to 12, 0.15 to 0.3 and nothing to 0.15;
       the same seat with four players: with 5 or less 0.4 to 0.55 and 0.25; with 6 to 12, 0.35 to 0.5 and
         0.1 to 0.2;
       the seat after it with four players (the big blind in two hands): with 2 to 6 big blinds 0.25 to 0.45
         and 0.15 to 0.25; with 8, 0.1 to 0.2 in the exact count;
       the small blind: nothing that the two agree on (the exact count takes something off, because after a
         fold the small blind has the button; the games played out add a little to a stack of 4).
     The games played out are the upper figure everywhere, and one reason is theirs alone: in them the player
     goes on by the one hand, so after a fold he is too tight in the very seats this is about.  What is added
     to the all-in's worth is therefore near the exact count, the lower of the two: so many big blinds of chips
     at a stack (a straight line between the figures; nothing from the last one on), times what a big blind is
     worth to that stack in prize money.  Only first in, and only where the answer is all-in or fold (under
     RAISE_FROM).  A hand that moves in on less than half of it is marked close.
     Against players who do not fold for the prizes it is less (aheadFor, leeKeep).  How much less was settled
     in whole games (tools/spin6_sim.js, run, from four players left, x4, the same cards for every answer; %
     of a buy-in a game over the answer without the figures, give or take one standard error):
       the answer for solid players at solid tables, the full figures: +1.0 +- 0.3;
       the answer for players who play for chips at tables that do, the full figures: -1.5 +- 0.7;
       the answer for unknown players, by how much of the figures it counts:
                       at solid tables     at tables seated by turns (solid, for chips)
         seven tenths    +0.62 +- 0.35       -0.43 +- 0.20
         four tenths     +0.25 +- 0.28       -0.13 +- 0.14
         two tenths      +0.25 +- 0.18       +0.08 +- 0.10
     Seven tenths was the first rule (the share of play for chips taken off); it lost where half the table
     calls for chips.  Two tenths is the only one of the three that lost at neither table, and is what is
     counted against unknown players: a straight line from all of it against players who fold for the prizes
     to nothing at LEE_NONE_FROM.  (The spots played out against a table with three such players in ten came
     to about two thirds of the figure against solid players: they say more than the whole games, and the
     whole games are the judge.) */
  const LEE_STACK = [0, 2.5, 4.7, 6, 8, 12, 13];
  const LEE_CHIPS = [0, 0.20, 0.20, 0.12, 0.10, 0.08, 0];            // the big blind next hand, three players
  const LEE_CHIPS_4 = [0, 0.24, 0.23, 0.17, 0.14, 0.10, 0];          // ... four players or more
  const LEE2_STACK = [0, 2.5, 6, 8, 10];
  const LEE2_CHIPS = [0, 0.14, 0.14, 0.10, 0];                       // the big blind in two hands, four players or more
  const LEE_NONE_FROM = 0.375;                                       // the share of play for chips from which nothing is counted
  const between = (xs, ys, v) => {
    for (let k = 1; k < xs.length; k++) if (v <= xs[k]) return ys[k - 1] + (v - xs[k - 1]) / (xs[k] - xs[k - 1]) * (ys[k] - ys[k - 1]);
    return 0;
  };
  /* stack: in big blinds, as the hand begins; hands: how many until this player posts the big blind (1: the next
     one); n: the players at the table.  -> big blinds of chips */
  function lee(stack, hands, n) {
    if (n < 3 || !(stack > 0)) return 0;
    if (hands === 1) return between(LEE_STACK, n >= 4 ? LEE_CHIPS_4 : LEE_CHIPS, stack);
    if (hands === 2 && n >= 4) return between(LEE2_STACK, LEE2_CHIPS, stack);
    return 0;
  }
  /* forChips: how much of the time the other players are taken to play for chips, 0 to 1 -> how much of the
     figure is counted against them: all of it against players who fold for the prizes, nothing from
     LEE_NONE_FROM on, a straight line between */
  function leeKeep(forChips) {
    const share = Math.min(1, Math.max(0, forChips || 0));
    return Math.max(0, 1 - share / LEE_NONE_FROM);
  }

  return {create, GAMES, BLINDS, FEE, PROFILES, ROWS, parseRange, seatNames, realised, clock, handsALevel, handsAMinute, blindsOf, blindAt, lee, leeKeep, NAMES};
});
