/* Spin & Gold 6-max: the solver.

   One hand of a sit & go that pays places: every player either moves all-in or folds, and what a player
   plays for is prize money, not chips.  Given the stacks of the players still in (2 to 6), the blinds and
   the prizes, solve() finds ranges that are best replies to one another, and Solution.against() the best
   play against ranges that are not (a player who calls too much, one who never moves in without a hand).

   The same solver serves the tournament page (guide/hyper/): a table of up to nine players, antes, and
   prizes worked out by a model of the whole field (worth, below).  Nothing of that changes what a table of
   two to six players with its own prizes is answered.

   What it counts:
   - every player's own stack: side pots, who can bust whom, who is all-in by posting a blind;
   - prizes by the Malmuth-Harville model (ICM), with GGPoker's rule for players who go out in the same
     hand (the one who started the hand with more chips finishes higher; with equal chips, the one closer
     to the left of the button);
   - the cards a hand takes out of the other players' ranges;
   - pots of three from dealt cards (three.js), pots of four or more from the players' odds against one
     another.

   - the cards the players who folded took with them: mostly low ones, so the players still to act hold
     better hands than a fresh deck would give them (each rank's expected count, not the exact cards);
   - for a table that asks for it (deck: the tournament page's tables do, the six-player page's do not),
     also what those cards do to the board: with few aces and many low cards folded, the five cards to come
     are rich in high cards, and a hand's equity against a range moves with it (with seven players out, 8-7
     is worth three points less against a wide all-in and ace-king two more).  guide/hyper/deck.js has the
     tables, dealt by tools/gen_deck_tilt.c.

   What it does not: ties (a split pot counts as half a win) and anything after this hand except through the
   prize model.  tools/spin6_check.py sets all of it against
   the exact solver (tools/aof_solver.c: real cards, every side pot).

   Players are numbered in the order they act before the flop: 0 is first to act, n-2 the small blind,
   n-1 the big blind.  Heads-up, 0 is the small blind (the button) and 1 the big blind.

   A table is {stacks, prizes} and, for a hand that has already begun, what has happened: posted (the chips
   each player has put in: by default the blinds; with antes, each player's ante and blind), acts (the
   players still to act, in order: by default all of them), start (a mask of players already all-in),
   claimer (who takes the pot if nobody moves in: by default the big blind; after a raise, the raiser) and
   prior (for a player whose action has said something about his hand, the 169 weights of what he can
   hold).  For a tournament table also: dead (chips in the pot that are nobody's bet: an ante the big blind
   paid for the table, which the caller has already taken off his stack), worth (final stacks -> what each
   player's stack is worth then, in place of the table's own prizes), scale (prize units -> big blinds'
   worth of chips, when worth is given) and cap (a decision with more than cap players all-in before it is
   not solved: the player is taken to fold there, which with seven players or more is what keeps a table
   to about a second; three or more all-ins in front come up a few times in ten thousand hands).
   A hand is one of the 169 classes on the usual grid, ace first: index = row * 13 + col, suited above the
   diagonal.  A range is 169 numbers from 0 to 1. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Spin6 = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const NH = 169, GRID = "AKQJT98765432";
  const HANDS = [];
  for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) HANDS.push(r === c ? GRID[r] + GRID[r] : r < c ? GRID[r] + GRID[c] + "s" : GRID[c] + GRID[r] + "o");
  const HAND_INDEX = {};
  HANDS.forEach((h, i) => { HAND_INDEX[h] = i; });
  const COMBOS = new Float64Array(NH);
  for (let h = 0; h < NH; h++) { const r = (h / 13) | 0, c = h % 13; COMBOS[h] = r === c ? 6 : r < c ? 4 : 12; }

  /* Pots of three (three.js, made by tools/build_spin6_three.js): a hand's equity against one opponent's hand
     falls in one of these bands; the tables are made with the opponents' hands weighted toward the strong
     ones (exp(-place / tau), tau 0 for no weighting), and each suits ranges of about that width. */
  const THREE = {EDGES: [0.2, 0.26, 0.3, 0.34, 0.38, 0.42, 0.47, 0.53, 0.6, 0.67, 0.75], TAUS: [0.1, 0.2, 0.4, 0], WIDTHS: [0.12, 0.33, 0.62, 1]};
  const K = THREE.EDGES.length + 1;

  /* the two-card holdings of a class; card = rank * 4 + suit, rank 0 the deuce */
  function combosOf(h) {
    const row = (h / 13) | 0, col = h % 13, hi = 12 - Math.min(row, col), lo = 12 - Math.max(row, col), out = [];
    if (row === col) { for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) out.push([hi * 4 + a, hi * 4 + b]); }
    else if (row < col) { for (let a = 0; a < 4; a++) out.push([hi * 4 + a, lo * 4 + a]); }
    else { for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) out.push([hi * 4 + a, lo * 4 + b]); }
    return out;
  }

  function decode16(b64) {
    let bytes;
    if (typeof Buffer !== "undefined") bytes = Buffer.from(b64, "base64");
    else { const s = atob(b64); bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); }
    const out = new Float64Array(bytes.length >> 1);
    for (let i = 0; i < out.length; i++) out[i] = (bytes[2 * i] | (bytes[2 * i + 1] << 8)) / 65535;
    return out;
  }

  /* ---------- prizes ---------- */

  /* Malmuth-Harville: the chance of finishing first is the share of the chips, then again among the rest. */
  function harville(stacks, prizes, out, list) {
    const m = list.length;
    let paid = 0;
    for (let k = 0; k < m && k < prizes.length; k++) if (prizes[k] > 0) paid = k + 1;
    let sum = 0;
    for (let k = 0; k < m; k++) sum += stacks[list[k]];
    const rec = (place, prob, rest, used) => {
      for (let k = 0; k < m; k++) {
        if (used & (1 << k)) continue;
        const s = stacks[list[k]], p = prob * s / rest;
        if (p <= 0) continue;
        out[list[k]] += p * prizes[place];
        if (place + 1 < paid) rec(place + 1, p, rest - s, used | (1 << k));
      }
    };
    if (paid > 0 && sum > 0) rec(0, 1, sum, 0);
  }

  /* What every player's stack is worth after a hand.  start: the stacks before it (they rank the players who
     went out); order[i]: how far player i sits to the left of the button (0 the nearest). */
  function prizeValues(final, start, prizes, order, out) {
    const n = final.length, alive = [], dead = [];
    for (let i = 0; i < n; i++) { out[i] = 0; (final[i] > 1e-9 ? alive : dead).push(i); }
    dead.sort((a, b) => (start[b] - start[a]) || (order[a] - order[b]));
    for (let r = 0; r < dead.length; r++) out[dead[r]] = prizes[alive.length + r] || 0;
    harville(final, prizes, out, alive);
    return out;
  }

  /* ---------- the engine ---------- */

  function create(eq64, three64, deck) {
    const EQ = decode16(eq64);                           // EQ[h * 169 + v]: h's equity against v
    if (EQ.length !== NH * NH) throw new Error("the equity table has " + EQ.length + " numbers");
    const F3 = three64 ? decode16(three64) : null;       // F3[table][h][band against one][band against the other]
    if (F3 && F3.length !== THREE.TAUS.length * NH * K * K) throw new Error("the table of pots of three has " + F3.length + " numbers");
    /* NC[h][v]: how many ways the two classes can be held at once; by column v (the loops below run over the
       hands of a range): NEt[v][h] the same times h's equity against v, BINt[v][h] the band of that equity */
    const NC = new Float64Array(NH * NH), NEt = new Float64Array(NH * NH), TOT = new Float64Array(NH), BINt = new Uint8Array(NH * NH);
    const lists = [];
    for (let h = 0; h < NH; h++) lists.push(combosOf(h));
    for (let h = 0; h < NH; h++) for (let v = h; v < NH; v++) {
      let cnt = 0;
      for (const a of lists[h]) for (const b of lists[v]) if (a[0] !== b[0] && a[0] !== b[1] && a[1] !== b[0] && a[1] !== b[1]) cnt++;
      NC[h * NH + v] = NC[v * NH + h] = cnt;
    }
    const bandOf = (e) => { let k = 0; while (k < K - 1 && e >= THREE.EDGES[k]) k++; return k; };
    for (let h = 0; h < NH; h++) {
      let t = 0;
      for (let v = 0; v < NH; v++) { NEt[v * NH + h] = NC[h * NH + v] * EQ[h * NH + v]; BINt[v * NH + h] = bandOf(EQ[h * NH + v]); t += NC[h * NH + v]; }
      TOT[h] = t;
    }

    /* The uneven deck (guide/hyper/deck.js).  A card that a player folded cannot come on the board, and the
       cards players fold are not spread evenly over the ranks.  With m[r] the count of rank r's cards the
       folded players hold on average, a card of rank r is still in the deck with the chance 1 - F * m[r] / 4
       (F a little over 1: the cards in sight are not in the muck), and a board counts by the product of its
       cards' chances.  The log of those chances lies almost wholly along two shapes over the ranks (deck.shapes:
       aces and kings up, low cards down; then the ace against the king and queen): the tilt of the deck is
       how far along each.  DK.t[q][v * NH + h]: the ways to hold h and v at once, times what h's equity
       against v gains with the deck tilted as far as the q-th table (deck.at: two strengths of the first
       shape, one of the second); between them a gain is read by a curve through nothing and the two
       strengths, and in a straight line along the second shape. */
    const DECK_F = 1.1;
    let DK = null;
    if (deck) {
      let bytes;
      if (typeof Buffer !== "undefined") bytes = Buffer.from(deck.data, "base64");
      else { const s = atob(deck.data); bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); }
      if (bytes.length !== 3 * NH * NH * 2) throw new Error("the deck's tables have " + bytes.length + " bytes");
      const t = [];
      for (let q = 0; q < 3; q++) {
        const a = new Float64Array(NH * NH);
        for (let h = 0; h < NH; h++) for (let v = 0; v < NH; v++) {
          const at = 2 * ((q * NH + h) * NH + v), raw = bytes[at] | (bytes[at + 1] << 8);
          a[v * NH + h] = NC[h * NH + v] * (raw >= 32768 ? raw - 65536 : raw) * deck.unit;
        }
        t.push(a);
      }
      DK = {t, s1: Float64Array.from(deck.shapes[0]), s2: Float64Array.from(deck.shapes[1]), at: Array.from(deck.at, Number)};
    }
    /* for each hand h: what its equity against a range gains at each of the deck's three tilts */
    const dkCount = new Float64Array(NH);
    function slopes(R, d0, d1, d2) {
      d0.fill(0); d1.fill(0); d2.fill(0); dkCount.fill(0);
      const A = DK.t[0], B = DK.t[1], C = DK.t[2];
      for (let v = 0; v < NH; v++) {
        const w = R[v];
        if (w <= 0) continue;
        const base = v * NH;
        for (let h = 0; h < NH; h++) { dkCount[h] += w * NC[base + h]; d0[h] += w * A[base + h]; d1[h] += w * B[base + h]; d2[h] += w * C[base + h]; }
      }
      for (let h = 0; h < NH; h++) { const c = dkCount[h]; if (c > 1e-12) { d0[h] /= c; d1[h] /= c; d2[h] /= c; } else { d0[h] = 0; d1[h] = 0; d2[h] = 0; } }
    }

    /* a range's vectors: for each hand h, the chance that a player with this range holds a hand of it (cp),
       h's equity against the range (eqv), and how the range is spread over the bands of h's equity against a
       single hand (hist), all with h's own cards out of the deck */
    function vectors(R, cp, eqv, hist, tot) {
      cp.fill(0); eqv.fill(0); hist.fill(0);
      for (let v = 0; v < NH; v++) {
        const w = R[v];
        if (w <= 0) continue;
        const base = v * NH;
        for (let h = 0; h < NH; h++) {
          const c = w * NC[base + h];
          cp[h] += c; eqv[h] += w * NEt[base + h]; hist[h * K + BINt[base + h]] += c;
        }
      }
      const T0 = tot || TOT;                              // the ways to hold anything he can hold at all
      for (let h = 0; h < NH; h++) {
        const c = cp[h];
        if (c > 1e-12) { eqv[h] /= c; for (let k = h * K, e = k + K; k < e; k++) hist[k] /= c; } else eqv[h] = 0.5;
        cp[h] = T0[h] > 1e-12 ? c / T0[h] : 0;
      }
    }
    /* for each hand h, the ways a player can hold anything at all, by the weights of what he can hold */
    function ways(held, tot) {
      tot.fill(0);
      for (let v = 0; v < NH; v++) {
        const w = held[v];
        if (w <= 0) continue;
        const base = v * NH;
        for (let h = 0; h < NH; h++) tot[h] += w * NC[base + h];
      }
    }
    /* the two ranks of a hand, 0 the ace */
    const RANK1 = new Uint8Array(NH), RANK2 = new Uint8Array(NH);
    for (let h = 0; h < NH; h++) { const r = (h / 13) | 0, c = h % 13; RANK1[h] = Math.min(r, c); RANK2[h] = Math.max(r, c); }
    const ONES = new Float64Array(NH).fill(1);
    /* against any two cards (a player all-in by posting his blind) */
    const RANDOM_EQ = new Float64Array(NH), RANDOM_HIST = new Float64Array(NH * K);
    vectors(ONES, new Float64Array(NH), RANDOM_EQ, RANDOM_HIST);
    const RANDOM_DK = DK ? [new Float64Array(NH), new Float64Array(NH), new Float64Array(NH)] : null;
    if (DK) slopes(ONES, RANDOM_DK[0], RANDOM_DK[1], RANDOM_DK[2]);
    /* what a player can hold, if his action has said something: the vectors of that range by itself */
    function holding(prior) {
      if (!prior) return {w: ONES, tot: TOT, eqv: RANDOM_EQ, hist: RANDOM_HIST, width: 1, dk: RANDOM_DK};
      const w = Float64Array.from(prior), tot = new Float64Array(NH), eqv = new Float64Array(NH), hist = new Float64Array(NH * K);
      vectors(w, tot, eqv, hist);
      let width = 0;
      for (let h = 0; h < NH; h++) { tot[h] *= TOT[h]; width += COMBOS[h] * w[h]; }
      const dk = DK ? [new Float64Array(NH), new Float64Array(NH), new Float64Array(NH)] : null;
      if (DK) slopes(w, dk[0], dk[1], dk[2]);
      return {w, tot, eqv, hist, width: width / 1326, dk};
    }
    /* the hands from best to worst against any two cards: the order ranges start from */
    const BY_STRENGTH = Array.from({length: NH}, (_, i) => i).sort((a, b) => RANDOM_EQ[b] - RANDOM_EQ[a]);

    const CLAMP_LO = 0.02, CLAMP_HI = 0.98;
    /* A player's odds against a hand.  Pots of four or more, and the split of a pot of three among the players
       the hand is not, are worked out as a race: with strengths 1 for the hand and (1 - e) / e for a player it
       has equity e against, the best hand is drawn in proportion to strength. */
    const odds = (e) => { const x = e < CLAMP_LO ? CLAMP_LO : e > CLAMP_HI ? CLAMP_HI : e; return (1 - x) / x; };

    /* The chance that hand h is the best of three, against two ranges given by their spreads over the bands;
       lo, hi, t: the two tables the ranges' widths fall between. */
    function bestOfThree(h, hj, hk, lo, hi, t) {
      const base = h * K * K, o = h * K, A = lo * NH * K * K + base, B = hi * NH * K * K + base;
      let a = 0, b = 0;
      for (let k1 = 0; k1 < K; k1++) {
        const x = hj[o + k1];
        if (x === 0) continue;
        let sa = 0, sb = 0;
        for (let k2 = 0, q = k1 * K; k2 < K; k2++, q++) { const y = hk[o + k2]; sa += y * F3[A + q]; sb += y * F3[B + q]; }
        a += x * sa; b += x * sb;
      }
      return a + t * (b - a);
    }
    function between(width) {
      const W = THREE.WIDTHS;
      if (width <= W[0]) return [0, 0, 0];
      for (let k = 1; k < W.length; k++) if (width <= W[k]) return [k - 1, k, (width - W[k - 1]) / (W[k] - W[k - 1])];
      return [W.length - 1, W.length - 1, 0];
    }

    /* The table of one hand: who posts what, and for every set of players all-in, what can happen and what
       each player's stack is worth then. */
    function table(spec) {
      const st = Array.from(spec.stacks, Number), n = st.length;
      if (n < 2 || n > 9) throw new Error("2 to 9 players");
      if (st.some((s) => !(s > 0))) throw new Error("every player needs chips");
      const sb = spec.sb == null ? 0.5 : spec.sb, bb = spec.bb == null ? 1 : spec.bb;
      const prizes = Array.from(spec.prizes || [1], Number);
      let post = new Array(n).fill(0);
      if (spec.posted) post = Array.from(spec.posted, (v, k) => Math.min(Number(v) || 0, st[k]));
      else { post[n - 2] = Math.min(st[n - 2], sb); post[n - 1] = Math.min(st[n - 1], bb); }
      const order = spec.seat ? Array.from(spec.seat) : st.map((_, i) => n === 2 ? (i === 1 ? 0 : 1) : (i - (n - 2) + n) % n);
      /* all-in already: by what he has put in, or because the hand began that way */
      let start = spec.start | 0;
      const forced = st.map((v, k) => post[k] > 0 && v <= post[k] + 1e-9);
      forced.forEach((f, k) => { if (f) start |= 1 << k; });
      const acts = (spec.acts ? Array.from(spec.acts) : st.map((_, k) => k)).filter((k) => !((start >> k) & 1));
      const claimer = spec.claimer == null ? n - 1 : spec.claimer;
      const hold = st.map((_, k) => holding(spec.prior && spec.prior[k]));
      const total = st.reduce((x, y) => x + y, 0) + (Number(spec.dead) || 0), pool = prizes.reduce((x, y) => x + y, 0);
      const full = 1 << n;
      const worth = spec.worth || ((final, out) => prizeValues(final, st, prizes, order, out));
      const cap = spec.cap == null ? n : spec.cap, dead = Number(spec.dead) || 0;
      /* how many players of a set moved in during the hand (those all-in from the start do not count) */
      const moved = (S) => { let c = 0; for (let x = S & ~start; x; x &= x - 1) c++; return c; };
      /* For a set S of players all-in, what can happen is who wins each pot.  The pots are nested (the
         players with at least the first stack, then with at least the second ...), so an outcome is a chain:
         the best hand of all takes every pot it is in for, then the best of the players with more chips
         than it takes the next, and so on.  draws: (winner, pot) pairs, one for each time a new best hand
         is drawn; the chance of an outcome is the product of the chances of its draws. */
      const members = new Array(full), pots = new Array(full), outcomes = new Array(full);
      const final = new Array(n), out = new Float64Array(n);
      for (let S = 1; S < full; S++) {
        /* a set that cannot come about under the cap needs no outcomes */
        if (cap < n && moved(S) > cap + 1) { members[S] = []; pots[S] = []; outcomes[S] = []; continue; }
        const mem = [];
        for (let k = 0; k < n; k++) if ((S >> k) & 1) mem.push(k);
        members[S] = mem;
        const levels = [];
        for (const k of mem) if (!levels.some((L) => Math.abs(L - st[k]) < 1e-9)) levels.push(st[k]);
        levels.sort((x, y) => x - y);
        const top = levels[levels.length - 1];
        const contrib = st.map((v, k) => (S >> k) & 1 ? v : post[k]);
        const elig = levels.map((L) => mem.filter((k) => st[k] >= L - 1e-9));
        const amount = levels.map((L, r) => {
          const prev = r ? levels[r - 1] : 0;
          let pot = 0;
          for (let k = 0; k < n; k++) pot += Math.min(contrib[k], L) - Math.min(contrib[k], prev);
          return r === 0 ? pot + dead : pot;
        });
        const list = [];
        const rec = (r, winner, draws, winners) => {
          if (r === levels.length) {
            for (let k = 0; k < n; k++) final[k] = st[k] - Math.min(contrib[k], top);
            winners.forEach((w, q) => { final[w] += amount[q]; });
            list.push({draws: Int8Array.from(draws), val: Float64Array.from(worth(final, out))});
            return;
          }
          if (winner >= 0 && elig[r].includes(winner)) return rec(r + 1, winner, draws, winners.concat([winner]));
          if (elig[r].length === 1) return rec(r + 1, elig[r][0], draws, winners.concat([elig[r][0]]));
          for (const w of elig[r]) rec(r + 1, w, draws.concat([w, r]), winners.concat([w]));
        };
        rec(0, -1, [], []);
        pots[S] = elig;
        outcomes[S] = list;
      }
      /* nobody moved in: the claimer takes what is in the pot */
      let pot0 = dead;
      for (let k = 0; k < n; k++) { final[k] = st[k] - post[k]; pot0 += post[k]; }
      final[claimer] += pot0;
      const val0 = Float64Array.from(worth(final, out));
      /* The decisions there are: player k, facing the set of players all-in before him (those all-in from the
         start and any of the players who act before him).  before[k]: who can be in that set; place[k]: his
         turn among the players still to act. */
      const nodes = [], before = new Int32Array(n).fill(start), place = new Int32Array(n).fill(-1);
      let earlier = 0;
      acts.forEach((k, p) => {
        place[k] = p;
        before[k] = start | earlier;
        const list = [];
        for (let x = 0; x < n; x++) if ((earlier >> x) & 1) list.push(x);
        for (let sub = 0; sub < (1 << list.length); sub++) {
          let A = start;
          list.forEach((x, q) => { if ((sub >> q) & 1) A |= 1 << x; });
          if (k === claimer && A === 0) continue;                  // nobody moved in: nothing for him to decide
          if (cap < n && moved(A) > cap) continue;                 // past the cap: no decision, he folds
          /* the claimer cannot be the first one in: a set that says so never comes about */
          if (((A >> claimer) & 1) && !((start >> claimer) & 1) && (A & before[claimer]) === 0) continue;
          nodes.push(k * full + A);
        }
        earlier |= 1 << k;
      });
      const count = new Uint8Array(full);
      for (let S = 1; S < full; S++) count[S] = members[S].length;
      return {n, st, post, forced, order, prizes, total, pool, full, members, pots, outcomes, val0, nodes, sb, bb, count, plans: new Map(),
              start, acts, claimer, hold, before, place, cap, dead, deck: !!(spec.deck && DK),
              scale: spec.scale != null ? Number(spec.scale) : pool > 0 ? total / pool : 1};   // prize units -> big blinds' worth of chips
    }

    /* ---------- one solution ---------- */

    /* Ranges for every decision of a table, and the vectors read from them. */
    function Solution(T) {
      this.T = T;
      const size = T.n * T.full;
      this.R = new Array(size); this.D = new Array(size); this.cp = new Array(size); this.eqv = new Array(size);
      this.hist = new Array(size); this.W = new Float64Array(size); this.PW = new Array(size);
      for (const id of T.nodes) {
        this.R[id] = new Float64Array(NH); this.D[id] = new Float64Array(NH); this.PW[id] = new Float64Array(NH);
        this.cp[id] = new Float64Array(NH); this.eqv[id] = new Float64Array(NH); this.hist[id] = new Float64Array(NH * K);
      }
      this.stamp = 0;
      this.foldCache = new Map();
      this.threes = new Map();          // pots of three, kept between passes
      this.pass = 0; this.lag = 0;      // lag 0: read them afresh every time
      /* the players who folded before a decision took low cards with them: B, the weight of every hand in
         what is left; gone, the count of each rank a player takes with him when he folds there; tot, the ways
         to hold anything at all with those weights */
      this.B = new Array(size); this.gone = new Array(size); this.tot = new Array(size);
      for (const id of T.nodes) { this.B[id] = null; this.gone[id] = new Float64Array(13); this.tot[id] = null; }
      /* the uneven deck: dk[q][id], what each hand's equity against the range of a decision gains at the
         deck's three tilts; tilt, for every set of players all-in, the three weights of those gains when
         that set shows down (how far the cards of everybody else tilt the deck) */
      this.dk = null; this.tilt = null;
      if (T.deck) {
        this.dk = [new Array(size), new Array(size), new Array(size)];
        for (const id of T.nodes) for (let q = 0; q < 3; q++) this.dk[q][id] = new Float64Array(NH);
        this.tilt = new Float64Array(T.full * 3);
      }
    }
    /* Work the folded players' cards into every decision, first player first, and read every range again. */
    Solution.prototype.bunch = function () {
      const T = this.T, full = T.full, m = new Float64Array(13);
      for (const id of T.nodes) {
        const j = (id / full) | 0, A = id % full, hold = T.hold[j];
        const folded = T.before[j] & ~T.start & ~A;
        let B = null;
        if (folded) {
          m.fill(0);
          for (let k = 0; k < T.n; k++) if ((folded >> k) & 1) { const g = this.gone[k * full + (A & T.before[k])]; if (g) for (let r = 0; r < 13; r++) m[r] += g[r]; }
          B = this.B[id] || (this.B[id] = new Float64Array(NH));
          for (let h = 0; h < NH; h++) {
            const a = RANK1[h], b = RANK2[h];
            if (this.tilt) B[h] = a === b ? (4 - DECK_F * m[a]) * (3 - DECK_F * m[a]) / 12 : (4 - DECK_F * m[a]) * (4 - DECK_F * m[b]) / 16;
            else B[h] = a === b ? (4 - m[a]) * (3 - m[a]) / 12 : (4 - m[a]) * (4 - m[b]) / 16;
          }
          const tot = this.tot[id] || (this.tot[id] = new Float64Array(NH)), held = this._held || (this._held = new Float64Array(NH));
          for (let h = 0; h < NH; h++) held[h] = hold.w[h] * B[h];
          ways(held, tot);
        }
        /* what he takes with him when he folds here */
        const R = this.R[id], g = this.gone[id];
        let sum = 0;
        g.fill(0);
        for (let h = 0; h < NH; h++) {
          const w = COMBOS[h] * hold.w[h] * (B ? B[h] : 1) * (1 - R[h]);
          if (w <= 0) continue;
          sum += w; g[RANK1[h]] += w; g[RANK2[h]] += w;
        }
        if (sum > 0) for (let r = 0; r < 13; r++) g[r] /= sum;
        this.touch(id);
      }
      if (this.tilt) this.tilts();
    };
    /* How far the deck is tilted when the players of S show down: everybody else has folded, each at the
       decision he had (a player with none there folds any two cards). */
    Solution.prototype.tilts = function () {
      const T = this.T, full = T.full, n = T.n, m = new Float64Array(13), a = DK.at[0], b = DK.at[1], c = DK.at[2];
      for (let S = 1; S < full; S++) {
        if (!T.members[S].length) continue;
        m.fill(0);
        for (let k = 0; k < n; k++) {
          if ((S >> k) & 1) continue;
          const id = k * full + (S & T.before[k]), g = this.R[id] ? this.gone[id] : null;
          for (let r = 0; r < 13; r++) m[r] += g ? g[r] : 2 / 13;
        }
        let t1 = 0, t2 = 0;
        for (let r = 0; r < 13; r++) { const l = Math.log(Math.max(0.05, 1 - DECK_F * m[r] / 4)); t1 += l * DK.s1[r]; t2 += l * DK.s2[r]; }
        t1 = t1 < 0 ? 0 : t1 > 1.2 ? 1.2 : t1;
        t2 = t2 < -0.3 ? -0.3 : t2 > 0.3 ? 0.3 : t2;
        this.tilt[S * 3] = t1 * (b - t1) / (a * (b - a));
        this.tilt[S * 3 + 1] = t1 * (t1 - a) / (b * (b - a));
        this.tilt[S * 3 + 2] = t2 / c;
      }
    };
    /* what hand h's equity against player j's range gains by the deck's tilt when the players of S show down */
    Solution.prototype.shift = function (j, S, h) {
      if (!this.tilt) return 0;
      return this.tilt[S * 3] * this.dkOf(0, j, S)[h] + this.tilt[S * 3 + 1] * this.dkOf(1, j, S)[h] + this.tilt[S * 3 + 2] * this.dkOf(2, j, S)[h];
    };
    /* after a range has changed: the hands he then holds (PW: what he can hold at all, times the range) and
       their vectors */
    Solution.prototype.touch = function (id) {
      const R = this.R[id], hold = this.T.hold[(id / this.T.full) | 0], PW = this.PW[id], w = hold.w, B = this.B[id];
      let s = 0;
      if (B) for (let h = 0; h < NH; h++) { const x = w[h] * B[h] * R[h]; PW[h] = x; s += COMBOS[h] * w[h] * R[h]; }
      else for (let h = 0; h < NH; h++) { const x = w[h] * R[h]; PW[h] = x; s += COMBOS[h] * x; }
      vectors(PW, this.cp[id], this.eqv[id], this.hist[id], B ? this.tot[id] : hold.tot);
      if (this.dk) slopes(PW, this.dk[0][id], this.dk[1][id], this.dk[2][id]);
      this.W[id] = s / 1326;
      this.stamp++;
    };
    /* how wide a decision is played, as a share of the hands the player can hold */
    Solution.prototype.width = function (id) { const hold = this.T.hold[(id / this.T.full) | 0]; return hold.width > 0 ? this.W[id] / hold.width : 0; };
    /* the decision id of player k facing the players of mask all-in (the players all-in from the start count) */
    Solution.prototype.id = function (k, mask) { return k * this.T.full + ((mask | this.T.start) & this.T.before[k]); };
    /* What a member j of the all-in set S holds: his decision given the members who were in before him; what
       he could hold at all if he was all-in from the start. */
    Solution.prototype.nodeOf = function (j, S) { return j * this.T.full + (S & this.T.before[j]); };
    Solution.prototype.rangeOf = function (j, S) { return (this.T.start >> j) & 1 ? this.T.hold[j].w : this.PW[this.nodeOf(j, S)]; };
    Solution.prototype.eqvOf = function (j, S) { return (this.T.start >> j) & 1 ? this.T.hold[j].eqv : this.eqv[this.nodeOf(j, S)]; };
    Solution.prototype.histOf = function (j, S) { return (this.T.start >> j) & 1 ? this.T.hold[j].hist : this.hist[this.nodeOf(j, S)]; };
    Solution.prototype.widthOf = function (j, S) { return (this.T.start >> j) & 1 ? this.T.hold[j].width : this.W[this.nodeOf(j, S)]; };
    Solution.prototype.dkOf = function (q, j, S) { return (this.T.start >> j) & 1 ? this.T.hold[j].dk[q] : this.dk[q][this.nodeOf(j, S)]; };

    /* expected value to player who over the outcomes of S, given the chance of every draw: P[pot * 16 + winner] */
    function chainValue(T, S, P, who) {
      const list = T.outcomes[S];
      let ev = 0;
      for (let o = 0; o < list.length; o++) {
        const d = list[o].draws;
        let prob = 1;
        for (let k = 0; k < d.length; k += 2) prob *= P[d[k + 1] * 16 + d[k]];
        ev += prob * list[o].val[who];
      }
      return ev;
    }
    /* every pot's draw as a race of strengths */
    function raceDraws(T, S, strength, P) {
      const elig = T.pots[S];
      for (let r = 0; r < elig.length; r++) {
        const e = elig[r];
        let t = 0;
        for (let k = 0; k < e.length; k++) t += strength[e[k]];
        for (let k = 0; k < e.length; k++) P[r * 16 + e[k]] = strength[e[k]] / t;
      }
    }

    /* The value to every player of a showdown among S that he is not in: ranges against ranges, as a race,
       with each member's strength from his equity against the first member's range. */
    const drawP = new Float64Array(256), strength = new Float64Array(16);
    Solution.prototype.showdown = function (S) {
      const hit = this.foldCache.get(S);
      if (hit && hit.stamp === this.stamp) return hit.v;
      const T = this.T, n = T.n, mem = T.members[S], m = mem.length, v = hit ? hit.v : new Float64Array(n);
      if (m === 1) { const one = T.outcomes[S][0].val; for (let k = 0; k < n; k++) v[k] = one[k]; }
      else {
        const a = mem[0], Ra = this.rangeOf(a, S);
        strength[a] = 1;
        for (let k = 1; k < m; k++) {
          const j = mem[k], ej = this.eqvOf(j, S);
          let num = 0, den = 0;
          if (this.tilt) {
            const d0 = this.dkOf(0, j, S), d1 = this.dkOf(1, j, S), d2 = this.dkOf(2, j, S), cA = this.tilt[S * 3], cB = this.tilt[S * 3 + 1], cC = this.tilt[S * 3 + 2];
            for (let h = 0; h < NH; h++) { const w = COMBOS[h] * Ra[h]; num += w * (ej[h] + cA * d0[h] + cB * d1[h] + cC * d2[h]); den += w; }
          } else
          for (let h = 0; h < NH; h++) { const w = COMBOS[h] * Ra[h]; num += w * ej[h]; den += w; }
          strength[j] = odds(den > 0 ? num / den : 0.5);
        }
        raceDraws(T, S, strength, drawP);
        for (let k = 0; k < n; k++) v[k] = chainValue(T, S, drawP, k);
      }
      if (hit) hit.stamp = this.stamp; else this.foldCache.set(S, {stamp: this.stamp, v});
      return v;
    };

    /* What moving in is worth over folding, for every hand of player i facing A: into out (169).
       parts, if given, gets the two sides. */
    const bufs = [];
    for (let d = 0; d < 24; d++) bufs.push(new Float64Array(NH));
    const accIn = new Float64Array(NH), accFold = new Float64Array(NH);
    const PRUNE = 1e-5;          // a branch this unlikely moves no answer
    const esBuf = new Array(16), oBuf = new Float64Array(16), lift = new Float64Array(64);
    const dkA = new Array(16), dkB = new Array(16), dkC = new Array(16);
    /* For player i in the all-in set S: the other members, the pots with a draw (r: which pot, e: its players,
       mine: is i one of them), and the pairs of opponents that share a pot of three or more with i (the pots
       name their pairs by place in that list). */
    function planOf(T, S, i) {
      const key = S * 16 + i;
      let plan = T.plans.get(key);
      if (plan) return plan;
      const others = T.members[S].filter((k) => k !== i), pairs = [], pots = [];
      T.pots[S].forEach((e, r) => {
        if (e.length < 2) return;
        const mine = e.includes(i), mineIdx = [];
        if (mine && e.length >= 3) {
          const opp = e.filter((k) => k !== i).map((k) => others.indexOf(k));
          for (let a = 0; a < opp.length; a++) for (let b = a + 1; b < opp.length; b++) {
            let q = pairs.findIndex((p) => p[0] === opp[a] && p[1] === opp[b]);
            if (q < 0) { q = pairs.length; pairs.push([opp[a], opp[b]]); }
            mineIdx.push(q);
          }
        }
        pots.push({r, e, mine, pairs: mineIdx});
      });
      plan = {others, pairs, pots};
      T.plans.set(key, plan);
      return plan;
    }
    Solution.prototype.delta = function (i, A, out, parts) {
      const T = this.T, n = T.n, full = T.full, self = this;
      const leaf = (S, prob, acc) => {
        if (S === 0) { const v = T.val0[i]; for (let h = 0; h < NH; h++) acc[h] += prob[h] * v; return; }
        if (!((S >> i) & 1)) { const v = self.showdown(S)[i]; for (let h = 0; h < NH; h++) acc[h] += prob[h] * v; return; }
        const mem = T.members[S], m = mem.length, list = T.outcomes[S];
        if (m === 1) { const v = list[0].val[i]; for (let h = 0; h < NH; h++) acc[h] += prob[h] * v; return; }
        if (m === 2) {
          /* two outcomes, each a single draw between the two (or one outcome, when nothing can change hands) */
          const j = mem[0] === i ? mem[1] : mem[0], e = self.eqvOf(j, S);
          let win = 0, lose = 0;
          for (const o of list) { if (o.draws.length === 0 || o.draws[0] === i) win = o.val[i]; else lose = o.val[i]; }
          if (list.length === 1) lose = win;
          if (self.tilt) {
            const d0 = self.dkOf(0, j, S), d1 = self.dkOf(1, j, S), d2 = self.dkOf(2, j, S), cA = self.tilt[S * 3], cB = self.tilt[S * 3 + 1], cC = self.tilt[S * 3 + 2];
            for (let h = 0; h < NH; h++) {
              let x = e[h] + cA * d0[h] + cB * d1[h] + cC * d2[h];
              x = x < 0.003 ? 0.003 : x > 0.997 ? 0.997 : x;
              acc[h] += prob[h] * (lose + x * (win - lose));
            }
            return;
          }
          for (let h = 0; h < NH; h++) acc[h] += prob[h] * (lose + e[h] * (win - lose));
          return;
        }
        /* three or more: the chance of every pot's draw, hand by hand */
        const plan = planOf(T, S, i), others = plan.others, no = others.length, pairs = plan.pairs, np = F3 ? pairs.length : 0;
        for (let k = 0; k < no; k++) esBuf[k] = self.eqvOf(others[k], S);
        const tilted = !!self.tilt, cA = tilted ? self.tilt[S * 3] : 0, cB = tilted ? self.tilt[S * 3 + 1] : 0, cC = tilted ? self.tilt[S * 3 + 2] : 0;
        if (tilted) for (let k = 0; k < no; k++) { dkA[k] = self.dkOf(0, others[k], S); dkB[k] = self.dkOf(1, others[k], S); dkC[k] = self.dkOf(2, others[k], S); }
        const pots = plan.pots;
        /* The chance to be the best of three moves little from one pass to the next: while solving it is
           read again only every few passes (lag), and for every hand at once. */
        let kept = null;
        if (np) {
          kept = self.threes.get(S * 16 + i);
          if (!kept) { kept = {pass: -1e9, f: new Float64Array(np * NH)}; self.threes.set(S * 16 + i, kept); }
          if (self.pass - kept.pass >= self.lag) {
            for (let q = 0; q < np; q++) {
              const bt = between(Math.sqrt(self.widthOf(others[pairs[q][0]], S) * self.widthOf(others[pairs[q][1]], S)));
              const ha = self.histOf(others[pairs[q][0]], S), hb = self.histOf(others[pairs[q][1]], S);
              for (let h = 0; h < NH; h++) {
                const f = bestOfThree(h, ha, hb, bt[0], bt[1], bt[2]);
                kept.f[q * NH + h] = f < 0.005 ? 0.005 : f > 0.995 ? 0.995 : f;
              }
            }
            kept.pass = self.pass;
          }
        }
        for (let h = 0; h < NH; h++) {
          if (prob[h] < PRUNE) continue;
          for (let k = 0; k < no; k++) oBuf[others[k]] = odds(esBuf[k][h]);
          /* what the dealt cards say the hand's strength is in a pot of three, against each pair of opponents */
          for (let q = 0; q < np; q++) {
            const g = kept.f[q * NH + h];
            lift[q] = g * (oBuf[others[pairs[q][0]]] + oBuf[others[pairs[q][1]]]) / (1 - g);
          }
          /* the uneven deck moves the hand's odds against each player; its strength in a pot of three keeps
             its measure against the even deck's odds */
          if (tilted) for (let k = 0; k < no; k++) oBuf[others[k]] = odds(esBuf[k][h] + cA * dkA[k][h] + cB * dkB[k][h] + cC * dkC[k][h]);
          for (let x = 0; x < pots.length; x++) {
            const pot = pots[x], e = pot.e, len = e.length, r = pot.r;
            let sum = 0;
            for (let k = 0; k < len; k++) if (e[k] !== i) sum += oBuf[e[k]];
            if (!pot.mine) { for (let k = 0; k < len; k++) drawP[r * 16 + e[k]] = oBuf[e[k]] / sum; continue; }
            /* the hand's strength: 1 against one player; in a pot of three what the cards say; with more, the
               mean (of the logs) over the pairs of the pot's players */
            let st = 1;
            const pq = pot.pairs;
            if (np && pq.length === 1) st = lift[pq[0]];
            else if (np && pq.length > 1) { let lg = 0; for (let k = 0; k < pq.length; k++) lg += Math.log(lift[pq[k]]); st = Math.exp(lg / pq.length); }
            const pi = st / (st + sum);
            for (let k = 0; k < len; k++) drawP[r * 16 + e[k]] = e[k] === i ? pi : (1 - pi) * oBuf[e[k]] / sum;
          }
          acc[h] += prob[h] * chainValue(T, S, drawP, i);
        }
      };
      const acts = T.acts, last = acts.length;
      const walk = (p, S, prob, acc, depth) => {
        if (p === last) return leaf(S, prob, acc);
        const j = acts[p];
        if (S === 0 && j === T.claimer) return walk(p + 1, S, prob, acc, depth);      // nothing for him to decide
        const cp = self.cp[j * full + S], pin = bufs[depth], pout = bufs[depth + 1];
        if (!cp) return walk(p + 1, S, prob, acc, depth);          // no decision here (the cap): he folds
        let maxIn = 0, maxOut = 0;
        for (let h = 0; h < NH; h++) {
          const a = prob[h] * cp[h], b = prob[h] - a;
          pin[h] = a; pout[h] = b;
          if (a > maxIn) maxIn = a;
          if (b > maxOut) maxOut = b;
        }
        /* one more player all-in behind two, three or four is a branch of its own only when it is likely
           enough to move an answer; otherwise he is taken to fold */
        const inPot = T.count[S];
        if (maxIn <= (inPot >= 4 ? 0.02 : inPot === 3 ? 0.005 : inPot === 2 ? 1e-4 : PRUNE)) return walk(p + 1, S, prob, acc, depth);
        walk(p + 1, S | (1 << j), pin, acc, depth + 2);
        if (maxOut > PRUNE) walk(p + 1, S, pout, acc, depth + 2);
      };
      accIn.fill(0); accFold.fill(0);
      walk(T.place[i] + 1, A | (1 << i), ONES, accIn, 0);
      walk(T.place[i] + 1, A, ONES, accFold, 0);
      for (let h = 0; h < NH; h++) out[h] = accIn[h] - accFold[h];
      if (parts) { parts.in = Float64Array.from(accIn); parts.fold = Float64Array.from(accFold); }
      return out;
    };

    /* Ranges that answer one another.  Every pass takes each decision in turn, last player first, finds the
       hands that gain by moving in against the ranges as they stand, and moves the range a step toward
       them; the steps shrink, so what is left is the average of the best replies.
       begin() returns a run: step(passes) does that many passes (a page calls it between frames),
       finish() reads every decision's numbers against the ranges as they ended and returns the solution. */
    function begin(spec, opts) {
      opts = opts || {};
      const T = table(spec), sol = new Solution(T), full = T.full;
      const warm = opts.warm && opts.warm.T.n === T.n && opts.warm.T.acts.join() === T.acts.join() && opts.warm.T.start === T.start ? opts.warm : null;
      for (const id of T.nodes) {
        const R = sol.R[id];
        if (warm && warm.R[id]) R.set(warm.R[id]);
        else {
          const i = (id / full) | 0, A = id % full, turn = T.place[i] / Math.max(1, T.acts.length - 1);
          const share = A === T.start ? 0.3 + 0.4 * turn * (T.place[i] === T.acts.length - 2 ? 1 : 0.6) : 0.18;
          let acc = 0;
          for (const h of BY_STRENGTH) { if (acc / 1326 >= share) break; R[h] = 1; acc += COMBOS[h]; }
        }
        sol.touch(id);
      }
      const bunching = opts.bunch !== false;
      if (bunching) sol.bunch();
      const order = T.nodes.slice().reverse(), D = new Float64Array(NH), first = warm ? 6 : 1;
      sol.lag = opts.lag == null ? 6 : opts.lag;
      const run = {T, sol, passes: 0, moved: 1, done: false};
      run.step = function (count) {
        for (let c = 0; c < count; c++) {
          const step = 1 / (run.passes + first + 1);
          let moved = 0;
          sol.pass = run.passes;
          for (const id of order) {
            const i = (id / full) | 0, A = id % full, R = sol.R[id];
            sol.delta(i, A, D);
            let change = 0;
            for (let h = 0; h < NH; h++) {
              const target = D[h] > 0 ? 1 : 0, d = (target - R[h]) * step;
              if (d !== 0) { R[h] += d; change += Math.abs(d) * COMBOS[h]; }
            }
            if (change > 0) sol.touch(id);
            moved += change / 1326;
          }
          run.passes++;
          run.moved = moved;
          if (bunching && run.passes % 3 === 0) sol.bunch();
        }
        return run.moved;
      };
      run.finish = function () {
        sol.moved = run.moved; sol.passes = run.passes;
        sol.lag = 0; sol.pass = run.passes;
        if (bunching) sol.bunch();
        for (const id of T.nodes) sol.delta((id / full) | 0, id % full, sol.D[id]);
        run.done = true;
        return sol;
      };
      return run;
    }
    function solve(spec, opts) {
      opts = opts || {};
      const run = begin(spec, opts), iters = opts.iters || 150;
      while (run.passes < iters) {
        run.step(1);
        if (opts.tol && run.passes > 20 && run.moved < opts.tol) break;
      }
      return run.finish();
    }

    /* ---------- players who do not play the solved ranges ---------- */

    /* A range made wider or narrower: the hands that gain most by the solved numbers D first, up to factor
       times the solved width (the last hand in part).  floor: and never fewer than that share of the hands
       he can hold; where the solved range is that wide already and factor is 1, it stands as it is. */
    function resize(R, D, factor, out, held, floor) {
      const w = held || ONES;
      let width = 0, every = 0;
      for (let h = 0; h < NH; h++) { width += COMBOS[h] * w[h] * R[h]; every += COMBOS[h] * w[h]; }
      if (floor && Math.abs(factor - 1) < 1e-9 && width >= floor * every) { out.set(R); return out; }
      let want = Math.max(width * factor, (floor || 0) * every);
      const by = Array.from({length: NH}, (_, h) => h).sort((a, b) => D[b] - D[a]);
      out.fill(0);
      for (const h of by) {
        if (want <= 0) break;
        const all = COMBOS[h] * w[h];
        if (all <= 0) continue;
        const c = Math.min(all, want);
        out[h] = c / all;
        want -= c;
      }
      return out;
    }

    /* The same table with some players' ranges resized: profiles[j] = {bet, call, floor}, the width of player
       j's all-ins when nobody is in before him and of his calls, as a multiple of the solved ones (1: as
       solved).  floor: a share of his hands that he never folds to an all-in, the best ones first (0.1: his
       calls are the solved ones, or his best tenth where those are fewer).
       With from, another solution of the same table (the same stacks, blinds and players to act: one solved
       for other prizes), player j holds that solution's ranges instead, resized in the same way: a player who
       plays for chips holds the ranges of the game solved for chips.  With share as well (0 to 1), he holds
       that solution's ranges that share of the time and this one's the rest: a player of whom it is not
       known which he is.  (One decision a player a hand, so the mix of the two ranges is the whole of it.)
       The other ranges are shared with this solution, not copied.  Use delta() on the result for the best
       reply of a player whose own profile is left out. */
    Solution.prototype.against = function (profiles) {
      const T = this.T, full = T.full, copy = new Solution({n: 0, full: 0, nodes: []});
      copy.T = T;
      copy.R = this.R.slice(); copy.D = this.D; copy.cp = this.cp.slice(); copy.eqv = this.eqv.slice();
      copy.hist = this.hist.slice(); copy.W = Float64Array.from(this.W); copy.PW = this.PW.slice();
      copy.B = this.B; copy.tot = this.tot; copy.gone = this.gone;
      copy.dk = this.dk ? this.dk.map((a) => a.slice()) : null; copy.tilt = this.tilt;
      for (const id of T.nodes) {
        const j = (id / full) | 0, A = id % full, p = profiles && profiles[j];
        if (!p) continue;
        const other = p.from && p.from.R[id] ? p.from : null, share = !other ? 0 : p.share == null ? 1 : Math.min(1, Math.max(0, p.share));
        /* a floor on his calls goes by what the call puts at risk: floor where it is for all his chips (a
           player all-in before him has as many or more), safe where he covers them (floor, if none is said) */
        let top = 0;
        for (let k = 0; k < T.n; k++) if ((A >> k) & 1 && T.st[k] > top) top = T.st[k];
        const floor = A === T.start ? 0 : T.st[j] <= top + 1e-9 || p.safe == null ? +p.floor || 0 : +p.safe || 0;
        const factor = A === T.start ? p.bet : p.call, asIs = (factor == null || Math.abs(factor - 1) < 1e-9) && !floor;
        /* often: how often he moves in first with a hand of his range (the same hands, less often) */
        const often = A === T.start && p.often != null ? Math.min(1, Math.max(0, +p.often)) : 1;
        if (asIs && share === 0 && often === 1) continue;
        /* each solution's range is made wider or narrower by its own numbers (the two are in different
           money), and then the two are mixed */
        const w = T.hold[j].w, shaped = (sol) => (asIs ? sol.R[id] : resize(sol.R[id], sol.D[id], factor == null ? 1 : factor, new Float64Array(NH), w, floor));
        const mine = share < 1 ? shaped(this) : null, theirs = share > 0 ? shaped(other) : null, R = new Float64Array(NH);
        for (let h = 0; h < NH; h++) R[h] = often * (!theirs ? mine[h] : !mine ? theirs[h] : (1 - share) * mine[h] + share * theirs[h]);
        copy.R[id] = R;
        copy.cp[id] = new Float64Array(NH); copy.eqv[id] = new Float64Array(NH); copy.hist[id] = new Float64Array(NH * K);
        copy.PW[id] = new Float64Array(NH);
        if (copy.dk) for (let q = 0; q < 3; q++) copy.dk[q][id] = new Float64Array(NH);
        copy.touch(id);
      }
      copy.moved = this.moved; copy.passes = this.passes;
      return copy;
    };

    /* What stands behind one answer: player i facing A with hand h.  The chance that nobody calls, and for
       every player still to act the chance that he is the first to call and the hand's equity against the
       hands he calls with; against players already all-in, the equity against each. */
    Solution.prototype.explain = function (i, A, h) {
      const T = this.T, n = T.n, full = T.full, S = A | (1 << i), behind = [], facing = [];
      for (let k = 0; k < n; k++) if ((A >> k) & 1) facing.push({player: k, equity: this.eqvOf(k, A)[h] + this.shift(k, S, h), width: this.widthOf(k, A)});
      let none = 1;
      for (let p = T.place[i] + 1; p < T.acts.length; p++) {
        const j = T.acts[p], id = j * full + S;        // his decision when nobody between has called
        const c = this.cp[id][h];
        behind.push({player: j, calls: c, first: none * c, equity: this.eqv[id][h] + this.shift(j, S | (1 << j), h), width: this.width(id)});
        none *= 1 - c;
      }
      return {through: none, behind, facing};
    };

    return {HANDS, HAND_INDEX, COMBOS, EQ, NC, RANDOM_EQ, BY_STRENGTH, table, begin, solve, Solution, prizeValues, harville, vectors, resize, bestOfThree, hasThree: !!F3, hasDeck: !!DK};
  }

  return {create, HANDS, HAND_INDEX, COMBOS, NH, THREE, prizeValues, harville};
});
