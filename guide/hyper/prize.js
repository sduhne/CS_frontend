/* Daily Hyper: what a stack is worth.

   A tournament pays places, so chips are not money.  What a stack is worth is worked out by the
   Malmuth-Harville model (ICM): the chance of finishing first is the share of the chips, then again among
   the rest for second, and so on.  That is the same as giving every player a clock that rings after an
   exponential time with a rate equal to his stack, and ranking the players by whose clock rings first.
   Given the moment t at which a player's own clock rings, every other player is ahead of him with the
   chance 1 - exp(-stack * t), each by himself, so what the player wins is one integral over t:

   - the players at his own table, whose stacks are known, are counted one by one;
   - the players at the other tables are counted as a field: so many players in a few classes of stack
     around the tournament's average (some short, a few big, as fields are).

   So it is the table's own prizes at a final table (no field), and a sound value in the middle of a
   thousand players, by one piece of arithmetic.  The same model in Python: poker_coach/icm.py (hero_equity),
   which tools/hyper_test.js holds this one to.

   ladder(entries, paid): the prizes as shares of the pool, when the lobby's own are not at hand.
   field(count, mean, spread): the classes of stack of the players at the other tables.
   model({left, ladder, stacks, avg, spread, order}) -> {worth(final, out), value(stacks, i), scale, ...}:
     left    players left in the tournament, the table's included;
     ladder  the prize of every paid place, first place first (any unit);
     stacks  the table's stacks as the hand begins, in big blinds, in the order of play (they rank
             players who go out in the same hand: GGPoker puts the one who had more chips higher, and of
             two with the same chips the one nearer the button's left);
     avg     the average stack of the tournament, in big blinds (by default the table's own average);
     spread  how far the stacks at the other tables lie apart: their standard deviation over their mean
             (0.7 by default; 0: every one of them has the average);
     order   how far each player sits to the left of the button (0 the nearest), as the solver has it.
   worth(final, out) is what the solver calls with the stacks after a hand: out[i] is what player i's
   stack is worth then, in the ladder's unit.  scale turns that into big blinds' worth of prize money
   (the chips in play over the prizes still to be won), as the six-player page counts. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HyperPrize = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- the prizes ---------- */

  /* A ladder like GGPoker's when only the entries and the places paid are known: the last nine places step
     up by a third each (ninth to first: about ten times), the places behind them fall off slowly (as the
     place to the power -0.7), and the whole adds up to 1.  With 15 entries in 100 paid the smallest prize
     comes to about 1.8 buy-ins after the fee and first place to 13% of the pool among a thousand entries.
     Two prizes read off real Daily Hypers lie at 0.95 and 0.79 of this ladder's (PLAYBOOK.md has them):
     it is a stand-in until the lobby's own prizes are typed. */
  const FT_STEP = 1.34, TAIL_POWER = 0.7, FT = 9;
  function ladder(entries, paid) {
    const P = Math.max(1, Math.min(Math.round(paid), Math.max(1, Math.round(entries))));
    const out = new Float64Array(P);
    let sum = 0;
    for (let k = 1; k <= P; k++) {
      const top = Math.min(P, FT);
      const v = k <= top ? Math.pow(FT_STEP, top - k) : Math.pow(k / FT, -TAIL_POWER);
      out[k - 1] = v; sum += v;
    }
    for (let k = 0; k < P; k++) out[k] /= sum;
    return out;
  }
  /* how many places a field pays when the lobby has not been read: 15 in 100, at least one */
  function paidOf(entries) { return Math.max(1, Math.round(0.15 * entries)); }

  /* ---------- the field ---------- */

  /* The stacks of count players around mean: up to eight classes of a gamma distribution with that
     standard deviation over the mean (each class the same share of the players; its stack the average of
     its share), so that the classes together hold count * mean chips. */
  function field(count, mean, spread, classes) {
    count = Math.max(0, Math.round(count));
    if (!(count > 0) || !(mean > 0)) return [];
    const cv = spread == null ? 0.7 : Math.max(0, spread);
    const K = Math.max(1, Math.min(classes || 8, count));
    if (cv < 1e-6 || K === 1) return [{count, stack: mean}];
    const a = 1 / (cv * cv);                       // the shape; in units of the mean the scale is 1 / a
    /* the density on a grid, in units of the mean */
    const STEP = 0.002, TOP = Math.max(12, 1 + 12 * cv), n = Math.round(TOP / STEP);
    const mass = new Float64Array(n), first = new Float64Array(n);
    let tm = 0, tf = 0;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * STEP, d = Math.exp((a - 1) * Math.log(x) - a * x);
      mass[i] = d; first[i] = d * x; tm += d; tf += d * x;
    }
    const out = [];
    let i = 0, accM = 0, left = count;
    for (let c = 0; c < K; c++) {
      const cnt = Math.round(left / (K - c)), want = tm * (count - left + cnt) / count;
      let m = 0, f = 0;
      while (i < n && (accM + mass[i] <= want || c === K - 1)) { accM += mass[i]; m += mass[i]; f += first[i]; i++; }
      /* the grid point the border falls in is shared by its share */
      if (i < n && c < K - 1) { const part = (want - accM) / mass[i]; m += part * mass[i]; f += part * first[i]; accM = want; mass[i] *= 1 - part; first[i] *= 1 - part; }
      left -= cnt;
      if (cnt > 0 && m > 0) out.push({count: cnt, stack: f / m});
    }
    /* exactly count * mean chips */
    let chips = 0;
    for (const c of out) chips += c.count * c.stack;
    for (const c of out) c.stack *= mean * count / chips;
    return out;
  }

  /* ---------- the model ---------- */

  const HEAD = 1e-6;                 // below this chance that anybody is ahead, nobody is
  const TINY = 1e-13;                // a weight this small moves no answer

  function model(spec) {
    const start = Array.from(spec.stacks, Number), n = start.length;
    const left = Math.max(n, Math.round(spec.left == null ? n : spec.left)), M = left - n;
    const prizes = Array.from(spec.ladder, Number);
    const order = spec.order ? Array.from(spec.order) : start.map((_, i) => (n === 2 ? (i === 1 ? 0 : 1) : (i - (n - 2) + n) % n));
    let table = 0;
    for (const s of start) table += s;
    const avg = spec.avg > 0 ? Number(spec.avg) : table / n;
    /* the chips at the other tables: what the tournament holds less this table's (never less than a
       big blind a player there) */
    const fieldMean = M > 0 ? Math.max(1, (avg * left - table) / M) : 0;
    const classes = M > 0 ? (spec.field ? spec.field.map((c) => ({count: c.count, stack: c.stack})) : field(M, fieldMean, spec.spread)) : [];
    const total = table + M * fieldMean;
    /* the prizes still to be won: places 1 to left; P of them pay */
    let P = 0;
    for (let k = 0; k < prizes.length && k < left; k++) if (prizes[k] > 0) P = k + 1;
    const prize = new Float64Array(P + n + 2);
    for (let k = 0; k < P; k++) prize[k] = prizes[k];
    let pool = 0;
    for (let k = 0; k < P; k++) pool += prize[k];

    /* the grid of t, even in its log: from where nobody can be ahead yet to where the shortest stack that
       counts has surely rung */
    const K = Math.min(P, M + 1);                                   // the field's count matters up to here
    const step = Math.min(0.2, 0.8 / Math.sqrt(Math.max(1, K)));
    const y0 = Math.log(HEAD / Math.max(total, 1e-9)), y1 = Math.log(45 / 0.01);
    const Q = Math.ceil((y1 - y0) / step) + 1;
    const ts = new Float64Array(Q);
    for (let q = 0; q < Q; q++) ts[q] = Math.exp(y0 + q * step);
    /* g[m * Q + q]: what is won on average when the clock rings at ts[q] with m players of the table
       ahead, over how many of the field are ahead */
    const g = new Float64Array((n + 1) * Q);
    if (P > 0) {
      const pmf = new Float64Array(K + 1), next = new Float64Array(K + 1), bin = new Float64Array(K + 1);
      for (let q = 0; q < Q; q++) {
        const t = ts[q];
        pmf.fill(0); pmf[0] = 1;
        let top = 0;                                                // the highest count with any chance so far
        for (const c of classes) {
          const p = -Math.expm1(-c.stack * t);
          if (p <= 0) continue;
          /* the count of this class ahead: a binomial, kept up to K - 1 */
          const lim = Math.min(c.count, K - 1);
          if (p >= 1) { bin.fill(0); if (c.count <= K - 1) bin[c.count] = 1; }
          else {
            const lr = Math.log(p) - Math.log1p(-p);
            let lp = c.count * Math.log1p(-p);
            for (let j = 0; j <= lim; j++) { bin[j] = Math.exp(lp); lp += Math.log((c.count - j) / (j + 1)) + lr; }
            for (let j = lim + 1; j <= K; j++) bin[j] = 0;
          }
          next.fill(0);
          const newTop = Math.min(K - 1, top + lim);
          for (let a = 0; a <= top; a++) {
            const pa = pmf[a];
            if (pa < 1e-300) continue;
            const most = Math.min(lim, K - 1 - a);
            for (let b = 0; b <= most; b++) next[a + b] += pa * bin[b];
          }
          for (let j = 0; j <= K; j++) pmf[j] = next[j];
          top = newTop;
        }
        for (let m = 0; m <= n; m++) {
          let v = 0;
          const most = Math.min(top, P - 1 - m);
          for (let j = 0; j <= most; j++) v += pmf[j] * prize[m + j];
          g[m * Q + q] = v;
        }
      }
    }

    const ps = new Float64Array(n * Q), dist = new Float64Array(n + 2), alive = [], dead = [];
    let qLo = 0, qHi = 0;
    /* out[i]: what player i's stack is worth with the stacks final */
    function worth(final, out) {
      alive.length = 0; dead.length = 0;
      for (let i = 0; i < n; i++) { out[i] = 0; (final[i] > 1e-9 ? alive : dead).push(i); }
      /* the players who went out: the one who had more chips finishes higher */
      dead.sort((a, b) => (start[b] - start[a]) || (order[a] - order[b]));
      for (let r = 0; r < dead.length; r++) { const place = alive.length + M + r; out[dead[r]] = place < P ? prize[place] : 0; }
      if (P === 0 || alive.length === 0) return out;
      const na = alive.length;
      /* the part of the grid where anybody's clock can ring */
      let fmax = 0, fmin = Infinity;
      for (const i of alive) { if (final[i] > fmax) fmax = final[i]; if (final[i] < fmin) fmin = final[i]; }
      qLo = 0;
      qHi = Math.min(Q - 1, Math.ceil((Math.log(45 / fmin) - y0) / step));
      for (let a = 0; a < na; a++) { const f = final[alive[a]], base = a * Q; for (let q = qLo; q <= qHi; q++) ps[base + q] = -Math.expm1(-f * ts[q]); }
      for (let a = 0; a < na; a++) {
        const i = alive[a], f = final[i];
        /* before the grid begins nobody is ahead */
        let v = prize[0] * -Math.expm1(-f * ts[0]);
        const hi = Math.min(qHi, Math.ceil((Math.log(45 / f) - y0) / step));
        for (let q = 0; q <= hi; q++) {
          const x = f * ts[q], w = x * Math.exp(-x) * step;
          if (w < TINY) continue;
          /* how many of the others at the table are ahead */
          dist[0] = 1;
          let len = 1;
          for (let b = 0; b < na; b++) {
            if (b === a) continue;
            const p = ps[b * Q + q];
            dist[len] = 0;
            for (let k = len; k > 0; k--) dist[k] = dist[k] * (1 - p) + dist[k - 1] * p;
            dist[0] *= 1 - p;
            len++;
          }
          let h = 0;
          for (let m = 0; m < len; m++) h += dist[m] * g[m * Q + q];
          v += w * h;
        }
        out[i] = v;
      }
      return out;
    }
    const buf = new Float64Array(n);
    /* what player i's stack is worth with these stacks (nobody out in this hand: a player with no chips
       went out behind everybody) */
    function value(stacks, i) { return worth(stacks, buf)[i]; }
    /* what one big blind more or less is worth to player i, in big blinds' worth of prize money: about one
       far from the money, less for a big stack near it */
    function slope(stacks, i) {
      const s = Array.from(stacks), x = Math.min(1, s[i] / 2);
      s[i] += x; const up = value(s, i);
      s[i] -= 2 * x; const down = value(s, i);
      return scale * (up - down) / (2 * x);
    }
    const scale = pool > 0 ? total / pool : 1;
    return {worth, value, slope, scale, n, left, field: classes, fieldMean, total, pool, paid: P, prize, avg, points: Q, step, start, order};
  }

  return {ladder, paidOf, field, model, FT_STEP, TAIL_POWER};
});
