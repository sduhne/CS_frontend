/* Menlo Chess: the rules, checked.
   node tools/chess/test_rules.js [games]

   1. The start is the known one (written out here by hand, not taken from the engine).
   2. In random games the engine's legal moves are held, position by position, against a second move
      maker written here in the plainest way (a grid, loops, no tables shared with the engine), and
      its running numbers (key, material, piece lists) against the same numbers worked out from nothing.
   3. Scoring, going out, the special moves and the ways a game ends, each on a position set up for it.
   4. The bots: the obvious move found, the position left as it was. */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, '..', '..', 'chess', 'engine.js'));
const { P, N, B, R, Q, K, DEAD, PROMO } = C;

let failed = 0, checks = 0;
function ok(cond, what) { checks++; if (!cond) { failed++; console.log('FAIL: ' + what); } }
function eq(a, b, what) { ok(a === b, what + ' (got ' + a + ', wanted ' + b + ')'); }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* ---------- the second move maker ---------- */
const FW = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const HOME = [   /* king, king-side rook, king lands, rook lands, queen-side rook, king lands, rook lands */
  { k: [7, 0], rk: [10, 0], kk: [9, 0], rkTo: [8, 0], rq: [3, 0], kq: [5, 0], rqTo: [6, 0] },
  { k: [0, 6], rk: [0, 3], kk: [0, 4], rkTo: [0, 5], rq: [0, 10], kq: [0, 8], rqTo: [0, 7] },
  { k: [6, 13], rk: [3, 13], kk: [4, 13], rkTo: [5, 13], rq: [10, 13], kq: [8, 13], rqTo: [7, 13] },
  { k: [13, 7], rk: [13, 10], kk: [13, 9], rkTo: [13, 8], rq: [13, 3], kq: [13, 5], rqTo: [13, 6] }
];
function onBoard(f, r) { return f >= 0 && f < 14 && r >= 0 && r < 14 && !((f < 3 || f > 10) && (r < 3 || r > 10)); }
function pawnCaps(c) { const [df, dr] = FW[c]; return df === 0 ? [[-1, dr], [1, dr]] : [[df, -1], [df, 1]]; }
function isStart(c, f, r) { return c === 0 ? r === 1 : c === 1 ? f === 1 : c === 2 ? r === 12 : f === 12; }
function isPromo(c, f, r) { return c === 0 ? r === 7 : c === 1 ? f === 7 : c === 2 ? r === 6 : f === 6; }
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const ROOKD = [[0, 1], [1, 0], [0, -1], [-1, 0]], BISHD = [[1, 1], [1, -1], [-1, -1], [-1, 1]];

function gridOf(E) {
  const b = E.board(), g = [];
  for (let r = 0; r < 14; r++) { g.push([]); for (let f = 0; f < 14; f++) { const p = b[C.sqOf(f, r)]; g[r].push(p === 0 || p === C.OFF ? null : { t: p & 7, c: (p >> 3) & 3, dead: !!(p & DEAD) }); } }
  return g;
}
function refAttacked(g, f, r, c) {       /* by a live piece that is not c's */
  for (let rr = 0; rr < 14; rr++) for (let ff = 0; ff < 14; ff++) {
    const p = g[rr][ff]; if (!p || p.dead || p.c === c) continue;
    const df = f - ff, dr = r - rr;
    if (p.t === P) { if (pawnCaps(p.c).some(([a, b2]) => a === df && b2 === dr)) return true; }
    else if (p.t === N) { if (KNIGHT.some(([a, b2]) => a === df && b2 === dr)) return true; }
    else if (p.t === K) { if (Math.max(Math.abs(df), Math.abs(dr)) === 1) return true; }
    else {
      const dirs = p.t === R ? ROOKD : p.t === B ? BISHD : ROOKD.concat(BISHD);
      for (const [a, b2] of dirs) {
        let x = ff + a, y = rr + b2;
        while (onBoard(x, y)) { if (x === f && y === r) return true; if (g[y][x]) break; x += a; y += b2; }
      }
    }
  }
  return false;
}
function refKing(g, c) { for (let r = 0; r < 14; r++) for (let f = 0; f < 14; f++) { const p = g[r][f]; if (p && p.c === c && p.t === K && !p.dead) return [f, r]; } return null; }
function refMoves(g, c, track) {
  const out = [];
  function tryMove(ff, rr, f, r, tag, extra) {
    const h = g.map(row => row.slice());
    h[r][f] = tag === 'p' ? { t: Q, c: c, dead: false } : h[rr][ff]; h[rr][ff] = null;
    if (extra) extra(h);
    const k = refKing(h, c);
    if (k && !refAttacked(h, k[0], k[1], c)) out.push(C.sqName(C.sqOf(ff, rr)) + C.sqName(C.sqOf(f, r)) + tag);
  }
  for (let rr = 0; rr < 14; rr++) for (let ff = 0; ff < 14; ff++) {
    const p = g[rr][ff]; if (!p || p.c !== c || p.dead) continue;
    if (p.t === P) {
      const [df, dr] = FW[c]; let f = ff + df, r = rr + dr;
      if (onBoard(f, r) && !g[r][f]) {
        tryMove(ff, rr, f, r, isPromo(c, f, r) ? 'p' : '');
        if (isStart(c, ff, rr) && onBoard(f + df, r + dr) && !g[r + dr][f + df]) tryMove(ff, rr, f + df, r + dr, 'd');
      }
      for (const [a, b2] of pawnCaps(c)) {
        f = ff + a; r = rr + b2; if (!onBoard(f, r)) continue;
        const q = g[r][f];
        if (q) { if (q.c !== c) tryMove(ff, rr, f, r, isPromo(c, f, r) ? 'p' : ''); }
        else for (let x = 0; x < 4; x++) {
          const e = track.ep[x];
          if (x !== c && e && e.f === f && e.r === r) {
            const v = g[e.pr][e.pf];
            if (v && v.c === x && v.t === P && !v.dead) tryMove(ff, rr, f, r, 'e', h => { h[e.pr][e.pf] = null; });
          }
        }
      }
    } else if (p.t === N || p.t === K) {
      for (const [a, b2] of (p.t === N ? KNIGHT : ROOKD.concat(BISHD))) {
        const f = ff + a, r = rr + b2; if (!onBoard(f, r)) continue;
        const q = g[r][f]; if (!q || q.c !== c) tryMove(ff, rr, f, r, '');
      }
      if (p.t === K) {
        const H = HOME[c], key = s => s[0] + ',' + s[1];
        if (ff === H.k[0] && rr === H.k[1] && !track.touched.has(key(H.k)) && !refAttacked(g, ff, rr, c)) {
          const side = (rook, kTo, rTo, tag) => {
            if (track.touched.has(key(rook))) return;
            const rp = g[rook[1]][rook[0]]; if (!rp || rp.t !== R || rp.c !== c || rp.dead) return;
            const sx = Math.sign(rook[0] - ff), sy = Math.sign(rook[1] - rr);
            for (let x = ff + sx, y = rr + sy; x !== rook[0] || y !== rook[1]; x += sx, y += sy) if (g[y][x]) return;
            if (refAttacked(g, ff + sx, rr + sy, c) || refAttacked(g, kTo[0], kTo[1], c)) return;
            tryMove(ff, rr, kTo[0], kTo[1], tag, h => { h[rTo[1]][rTo[0]] = h[rook[1]][rook[0]]; h[rook[1]][rook[0]] = null; });
          };
          side(H.rk, H.kk, H.rkTo, 'K'); side(H.rq, H.kq, H.rqTo, 'Q');
        }
      }
    } else {
      const dirs = p.t === R ? ROOKD : p.t === B ? BISHD : ROOKD.concat(BISHD);
      for (const [a, b2] of dirs) {
        let f = ff + a, r = rr + b2;
        while (onBoard(f, r)) { const q = g[r][f]; if (!q) tryMove(ff, rr, f, r, ''); else { if (q.c !== c) tryMove(ff, rr, f, r, ''); break; } f += a; r += b2; }
      }
    }
  }
  return out.sort();
}
const TAG = ['', 'd', 'e', 'K', 'Q', 'p'];
function engMoves(E) { return E.legalMoves().map(m => C.sqName(C.from(m)) + C.sqName(C.to(m)) + TAG[C.flag(m)]).sort(); }
function same(E, what) {
  const s = E.state(), x = E.scratch();
  ok(s.lo === x.lo && s.hi === x.hi, what + ': the key');
  ok(String(s.mat) === String(x.mat) && String(s.pst) === String(x.pst) && String(s.count) === String(x.count), what + ': material and lists');
  eq(s.sp, 0, what + ': nothing left on the stack');
}

/* ---------- 1. the start ---------- */
(function () {
  const rows = [
    '3,yR,yN,yB,yK,yQ,yB,yN,yR,3', '3,yP,yP,yP,yP,yP,yP,yP,yP,3', '14',
    'bR,bP,10,gP,gR', 'bN,bP,10,gP,gN', 'bB,bP,10,gP,gB', 'bQ,bP,10,gP,gK', 'bK,bP,10,gP,gQ', 'bB,bP,10,gP,gB', 'bN,bP,10,gP,gN', 'bR,bP,10,gP,gR',
    '14', '3,rP,rP,rP,rP,rP,rP,rP,rP,3', '3,rR,rN,rB,rQ,rK,rB,rN,rR,3'];
  const E = C.create(), b = E.board();
  let bad = 0, pieces = 0;
  rows.forEach((row, i) => {
    const r = 13 - i; let f = 0;
    row.split(',').forEach(tok => {
      if (/^\d+$/.test(tok)) { for (let k = 0; k < +tok; k++, f++) { const p = b[C.sqOf(f, r)]; if (!(p === 0 || p === C.OFF)) bad++; } }
      else { const c = 'rbyg'.indexOf(tok[0]), t = ' PNBRQK'.indexOf(tok[1]); if (b[C.sqOf(f, r)] !== (t | (c << 3))) bad++; pieces++; f++; }
    });
    if (f !== 14) bad++;
  });
  eq(bad, 0, 'the start: every square as written out'); eq(pieces, 64, 'the start: 64 pieces');
  let cut = 0; for (let r = 0; r < 14; r++) for (let f = 0; f < 14; f++) if (b[C.sqOf(f, r)] === C.OFF) cut++;
  eq(cut, 36, 'the start: 36 squares cut');
  eq(E.legalMoves().length, 20, 'Red starts with 20 moves');
  eq(E.perft(1), 20, 'one move deep'); eq(E.perft(2), 395, 'two moves deep (a pawn off f2 pins two of Blue\'s, d2-d4 blocks one)');
  same(E, 'after counting');
})();

/* ---------- 2. random games against the second move maker ---------- */
(function () {
  const games = process.argv[2] === undefined ? 60 : +process.argv[2], seen = { d: 0, e: 0, K: 0, Q: 0, p: 0, mate: 0, stale: 0, kingcap: 0, over: {}, positions: 0, bonus: 0 };
  let mismatches = 0;
  for (let gi = 0; gi < games; gi++) {
    const rand = rng(1000 + gi * 7919), E = C.create();
    const track = { ep: [null, null, null, null], touched: new Set() };
    let plies = 0;
    while (!E.over() && plies < 1500) {
      const c = E.turn(), g = gridOf(E), a = engMoves(E), b2 = refMoves(g, c, track);
      seen.positions++;
      if (a.join(' ') !== b2.join(' ')) {
        mismatches++;
        if (mismatches <= 3) console.log('game ' + gi + ' ply ' + plies + ' ' + C.COLORS[c] + '\n  engine only: ' + a.filter(x => b2.indexOf(x) < 0).join(' ') + '\n  second only: ' + b2.filter(x => a.indexOf(x) < 0).join(' '));
      }
      if (plies % 7 === 0) { const h = E.hash(), ls = E.lists(); E.perft(2); ok(E.hash() === h && E.lists() === ls, 'counting moves leaves the position as it was, the lists in their order too'); same(E, 'game ' + gi + ' ply ' + plies); }
      const legal = E.legalMoves();
      /* lean towards the rare moves so that they are tried often */
      let pool = legal.filter(m => C.flag(m) >= 2);
      if (!pool.length || rand() < 0.5) pool = legal.filter(m => E.board()[C.to(m)] !== 0);
      if (!pool.length || rand() < 0.6) pool = legal;
      const m = pool[Math.floor(rand() * pool.length)], from = C.from(m), to = C.to(m), fl = C.flag(m);
      const pc = E.board()[from];
      const ev = E.play(m);
      track.ep[c] = null;
      if ((pc & 7) === P && fl === C.F_DOUBLE) track.ep[c] = { f: (C.fileOf(from) + C.fileOf(to)) / 2, r: (C.rankOf(from) + C.rankOf(to)) / 2, pf: C.fileOf(to), pr: C.rankOf(to) };
      track.touched.add(C.fileOf(from) + ',' + C.rankOf(from)); track.touched.add(C.fileOf(to) + ',' + C.rankOf(to));
      if (TAG[fl]) seen[TAG[fl]]++;
      ev.forEach(e => { if (e.t === 'mate' || e.t === 'stale' || e.t === 'kingcap') seen[e.t]++; if (e.t === 'over') seen.over[e.reason] = (seen.over[e.reason] || 0) + 1; if (e.bonus) seen.bonus++; });
      plies++;
    }
    same(E, 'game ' + gi + ' at its end');
    const again = C.create(); ok(again.replay(E.actions()) !== null && again.hash() === E.hash(), 'game ' + gi + ': played again from its list of moves, the same position');
    ok([0, 1, 2, 3].every(c => again.points(c) === E.points(c)), 'game ' + gi + ': and the same points');
  }
  eq(mismatches, 0, 'the two move makers agree in ' + seen.positions + ' positions');
  ['d', 'e', 'K', 'Q', 'p', 'mate', 'kingcap'].forEach(k => ok(seen[k] > 0, 'the random games met "' + k + '" (' + seen[k] + ' times)'));
  console.log('random games: ' + JSON.stringify(seen));
})();

/* ---------- 3. scoring and endings ---------- */
function mv(E, a, b2) {
  const from = C.parseSq(a), to = C.parseSq(b2), m = E.legalMoves().filter(x => C.from(x) === from && C.to(x) === to)[0];
  if (m === undefined) return null;
  return E.play(m);
}
const kings = [[0, K, 'h1'], [1, K, 'a7'], [2, K, 'g14'], [3, K, 'n8']];
(function () {
  const E = C.create();
  /* what a capture is worth */
  const worth = { e9: 1, f5: 3, e3: 5, b5: 9 };
  Object.keys(worth).forEach(to => {
    E.place({ turn: 0, pieces: kings.concat([[0, R, 'e5'], [1, P, 'e9'], [1, N, 'f5'], [2, B, 'e3'], [2, Q, 'b5']]) });
    mv(E, 'e5', to); eq(E.points(0), worth[to], 'a rook takes on ' + to);
  });
  E.place({ turn: 0, pieces: kings.concat([[0, R, 'e5'], [3, Q, 'j5', PROMO]]) });
  mv(E, 'e5', 'j5'); eq(E.points(0), 1, 'a promoted queen is worth 1');
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [1, K, 'a7'], [2, K, 'g14'], [0, R, 'e5'], [3, Q, 'j5', DEAD], [3, K, 'n8', DEAD]] });
  mv(E, 'e5', 'j5'); eq(E.points(0), 0, 'a grey piece is worth nothing'); eq(E.turn(), 1, 'and the turn goes on to Blue');

  /* promotion: Red on the eighth rank, Blue on the eighth file */
  E.place({ turn: 0, pieces: kings.concat([[0, P, 'e7']]) });
  let ev = mv(E, 'e7', 'e8'); eq(E.board()[C.parseSq('e8')], Q | PROMO, 'Red\'s pawn is a queen on e8'); ok(/=Q/.test(ev[0].san), 'and the move says so');
  E.place({ turn: 1, pieces: kings.concat([[1, P, 'g5']]) });
  mv(E, 'g5', 'h5'); eq(E.board()[C.parseSq('h5')], Q | PROMO | (1 << 3), 'Blue\'s pawn is a queen on h5');
  E.place({ turn: 2, pieces: kings.concat([[2, P, 'e8']]) });
  mv(E, 'e8', 'e7'); eq(E.board()[C.parseSq('e7')], Q | PROMO | (2 << 3), 'Yellow\'s pawn is a queen on e7');
  E.place({ turn: 3, pieces: kings.concat([[3, P, 'h5']]) });
  mv(E, 'h5', 'g5'); eq(E.board()[C.parseSq('g5')], Q | PROMO | (3 << 3), 'Green\'s pawn is a queen on g5');

  /* en passant across colours: Red's d-pawn passes d3 under the eye of Blue's pawn on c4 */
  E.place({ turn: 0, pieces: kings.concat([[0, P, 'd2'], [1, P, 'c4']]) });
  mv(E, 'd2', 'd4'); ev = mv(E, 'c4', 'd3');
  ok(ev && ev[0].flag === C.F_EP, 'Blue takes in passing'); eq(E.board()[C.parseSq('d4')], 0, 'the pawn on d4 is gone'); eq(E.points(1), 1, 'for one point');
  /* the right lasts until the pawn's owner moves again */
  E.place({ turn: 0, pieces: kings.concat([[0, P, 'k2'], [3, P, 'l4'], [1, P, 'b5']]) });
  mv(E, 'k2', 'k4'); mv(E, 'b5', 'c5'); mv(E, 'g14', 'g13');
  ok(E.legalMoves().some(m => C.flag(m) === C.F_EP), 'Green, third to move after it, may still take in passing');
  E.place({ turn: 0, pieces: kings.concat([[0, P, 'k2'], [3, P, 'l4'], [1, P, 'b5']]) });
  mv(E, 'k2', 'k4'); mv(E, 'b5', 'c5'); mv(E, 'g14', 'g13'); mv(E, 'n8', 'n9'); mv(E, 'h1', 'h2'); mv(E, 'c5', 'd5'); mv(E, 'g13', 'g14');
  ok(!E.legalMoves().some(m => C.flag(m) === C.F_EP), 'but not once Red has moved again');

  /* castling, each colour, each side */
  const rooks = [['h1', 'k1', 'd1', 'j1', 'i1', 'f1', 'g1'], ['a7', 'a4', 'a11', 'a5', 'a6', 'a9', 'a8'], ['g14', 'd14', 'k14', 'e14', 'f14', 'i14', 'h14'], ['n8', 'n11', 'n4', 'n10', 'n9', 'n6', 'n7']];
  rooks.forEach((s, c) => {
    const set = () => E.place({ turn: c, castle: 255, pieces: kings.concat([[c, R, s[1]], [c, R, s[2]]]) });
    set(); ev = mv(E, s[0], s[3]);
    ok(ev && ev[0].san.indexOf('O-O') === 0 && ev[0].flag === C.F_CK, C.COLORS[c] + ' castles on the king side');
    eq(E.board()[C.parseSq(s[4])] & 7, R, 'the rook stands on ' + s[4]); eq(E.board()[C.parseSq(s[1])], 0, 'and has left ' + s[1]);
    set(); ev = mv(E, s[0], s[5]);
    ok(ev && ev[0].flag === C.F_CQ, C.COLORS[c] + ' castles on the queen side'); eq(E.board()[C.parseSq(s[6])] & 7, R, 'the rook stands on ' + s[6]);
    same(E, 'after castling');
  });
  /* not through an attacked square, not out of check, not after the king has moved */
  E.place({ turn: 0, castle: 255, pieces: kings.concat([[0, R, 'k1'], [0, R, 'd1'], [2, R, 'i9']]) });
  ok(!E.legalMoves().some(m => C.flag(m) === C.F_CK), 'no castling across a square a rook looks at');
  ok(E.legalMoves().some(m => C.flag(m) === C.F_CQ), 'the other side is free');
  E.place({ turn: 0, castle: 255, pieces: kings.concat([[0, R, 'k1'], [0, R, 'd1'], [2, R, 'h9']]) });
  ok(!E.legalMoves().some(m => C.flag(m) >= C.F_CK && C.flag(m) <= C.F_CQ), 'no castling out of check');
  E.place({ turn: 0, castle: 255, pieces: kings.concat([[0, R, 'k1'], [0, R, 'd1']]) });
  mv(E, 'h1', 'h2'); mv(E, 'a7', 'a8'); mv(E, 'g14', 'g13'); mv(E, 'n8', 'n9'); mv(E, 'h2', 'h1'); mv(E, 'a8', 'a7'); mv(E, 'g13', 'g14'); mv(E, 'n9', 'n8');
  ok(!E.legalMoves().some(m => C.flag(m) >= C.F_CK && C.flag(m) <= C.F_CQ), 'no castling once the king has moved and come back');

  /* checkmate: it is judged when the mated player's turn comes; 20 to the player who gave the check */
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [0, Q, 'e7'], [0, R, 'b10'], [1, K, 'a7'], [1, P, 'b4'], [2, K, 'g14'], [3, K, 'n8']] });
  ev = mv(E, 'e7', 'b7');
  ok(ev.some(e => e.t === 'mate' && e.c === 1 && e.by === 0), 'Blue is mated at once, being next to move'); eq(E.points(0), 20, '20 for it');
  ok(!E.alive(1) && E.turn() === 2, 'Blue is out and Yellow is to move'); ok((E.board()[C.parseSq('b4')] & DEAD) !== 0, 'Blue\'s pawn is grey');
  same(E, 'after a mate');
  /* Green, last to move, is mated only when its turn comes */
  const far = [[0, K, 'h1'], [0, Q, 'm5'], [0, R, 'm10'], [1, K, 'a7'], [1, R, 'd8'], [2, K, 'f14'], [3, K, 'n8']];
  E.place({ turn: 0, pieces: far });
  ev = mv(E, 'm5', 'm8'); ok(ev && E.alive(3) && E.points(0) === 0, 'a check on the last to move puts nobody out yet');
  mv(E, 'a7', 'a6'); ev = mv(E, 'f14', 'f13');
  ok(ev.some(e => e.t === 'mate' && e.c === 3 && e.by === 0), 'when Green\'s turn comes with no way out, it is mate'); eq(E.points(0), 20, '20 to Red'); eq(E.turn(), 0, 'and Red is to move');
  /* ...and another player can save it meanwhile */
  E.place({ turn: 0, pieces: far });
  mv(E, 'm5', 'm8'); mv(E, 'd8', 'm8'); eq(E.points(1), 9, 'Blue takes the queen'); ev = mv(E, 'f14', 'f13');
  ok(E.alive(3) && E.turn() === 3 && !ev.some(e => e.t === 'mate'), 'so Green is still in the game and to move');

  /* no move and no check: the player is out with 20 of its own */
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [0, Q, 'c12'], [1, K, 'a11'], [1, P, 'b4'], [0, P, 'c4'], [2, K, 'g14'], [3, K, 'n8']] });
  ev = mv(E, 'c12', 'c10');
  ok(ev.some(e => e.t === 'stale' && e.c === 1), 'Blue has no move and is not in check'); eq(E.points(1), 20, '20 to Blue for it'); ok(!E.alive(1), 'and Blue is out');

  /* a king can be taken: Yellow uncovers Green's bishop on Red's king, and Green moves before Red does */
  E.place({ turn: 2, pieces: [[0, K, 'h1'], [1, K, 'a7'], [2, K, 'g14'], [2, N, 'j3'], [3, K, 'n8'], [3, B, 'l5']] });
  mv(E, 'j3', 'h4');
  ev = mv(E, 'l5', 'h1');
  ok(ev && ev.some(e => e.t === 'kingcap' && e.c === 0 && e.by === 3), 'Green takes Red\'s king'); eq(E.points(3), 20, '20 for a king'); ok(!E.alive(0), 'Red is out');
  same(E, 'after a king is taken');

  /* two kings checked at once: 5 with a knight, 1 with a queen */
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [0, N, 'f11'], [1, K, 'd11'], [2, K, 'g14'], [3, K, 'n8']] });
  ev = mv(E, 'f11', 'e13'); eq(ev[0].bonus, 5, 'a knight checks two kings'); eq(E.points(0), 5, '5 points');
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [0, Q, 'i5'], [1, K, 'a7'], [2, K, 'g14'], [3, K, 'n8']] });
  ev = mv(E, 'i5', 'g7'); eq(ev[0].bonus, 1, 'a queen checks two kings'); eq(E.points(0), 1, '1 point');

  /* giving up */
  E.reset(); ev = E.resign(0);
  ok(ev.some(e => e.t === 'resign') && !E.alive(0) && E.turn() === 1, 'Red gives up; Blue is to move'); eq(E.legalMoves().length, 20, 'with all its moves');
  same(E, 'after giving up');

  /* the last one standing ends the game; so do bare kings, a third repetition and fifty moves each */
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [0, Q, 'e7'], [0, R, 'b10'], [1, K, 'a7']] });
  ev = mv(E, 'e7', 'b7'); ok(E.over() && E.reason() === 'last', 'one player left: over'); eq(E.standings()[0].c, 0, 'Red first');
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [1, K, 'a7'], [1, N, 'h2']] });
  ev = mv(E, 'h1', 'h2'); ok(E.over() && E.reason() === 'bare', 'bare kings: over'); eq(E.points(0), 13, '3 for the knight and 10 for the draw'); eq(E.points(1), 10, '10 for the draw');
  E.place({ turn: 0, pieces: kings.concat([[0, R, 'e5']]) });
  let n = 0; while (!E.over() && n < 40) { mv(E, 'h1', 'h2'); mv(E, 'a7', 'a8'); mv(E, 'g14', 'g13'); mv(E, 'n8', 'n9'); mv(E, 'h2', 'h1'); mv(E, 'a8', 'a7'); mv(E, 'g13', 'g14'); mv(E, 'n9', 'n8'); n++; }
  ok(E.over() && E.reason() === 'repetition', 'the same position a third time: over'); eq(E.points(2), 10, '10 each');
  E.place({ turn: 0, pieces: [[0, K, 'h1'], [0, R, 'e5'], [1, K, 'a7'], [1, R, 'c9']] });
  const r2 = rng(5); n = 0;
  while (!E.over() && n < 400) { const l = E.legalMoves().filter(m => E.board()[C.to(m)] === 0); E.play(l[Math.floor(r2() * l.length)]); n++; }
  ok(E.over() && (E.reason() === 'fifty' || E.reason() === 'repetition'), 'fifty moves each with nothing taken: over (' + E.reason() + ' after ' + n + ')');

  /* a lead of 21 with two left may be claimed */
  E.place({ turn: 0, points: [30, 9, 0, 0], pieces: [[0, K, 'h1'], [0, R, 'e5'], [1, K, 'a7'], [1, R, 'c9']] });
  ok(E.canClaim(0) && !E.canClaim(1), 'a lead of 21 can be claimed by the leader alone');
  ev = E.claim(0); ok(E.over() && E.reason() === 'claim', 'and the game is over');
  E.place({ turn: 0, points: [29, 9, 0, 0], pieces: [[0, K, 'h1'], [0, R, 'e5'], [1, K, 'a7'], [1, R, 'c9']] });
  ok(!E.canClaim(0), 'a lead of 20 cannot');
})();

/* ---------- 4. the bots ---------- */
(function () {
  const E = C.create(), L = C.LEVELS;
  E.setRandom(rng(42));
  function cfgOf(level) { return Object.assign({}, L[level], { blunder: 0, ms: Math.min(L[level].ms, 1200) }); }
  function best(level, spec) { E.place(spec); const h = E.hash(), ls = E.lists(), r = E.think(cfgOf(level)); ok(E.hash() === h && E.lists() === ls && E.state().sp === 0, 'level ' + level + ' leaves the position as it was'); return C.sqName(C.from(r.move)) + C.sqName(C.to(r.move)); }
  /* Red moves as the level says, the others answer at random: has Red its 20 points within five turns?
     (A deeper level takes a pawn or the points of a double check first where the mate cannot run away.) */
  function matesWhateverTheySay(level, spec) {
    let good = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const r = rng(seed * 131);
      E.place(spec);
      for (let round = 0; round < 5 && !E.over() && E.points(0) < 20; round++) {
        E.play(E.think(cfgOf(level)).move);
        while (!E.over() && E.turn() !== 0) { const l = E.legalMoves(); E.play(l[Math.floor(r() * l.length)]); }
      }
      if (E.points(0) >= 20) good++;
    }
    return good === 6;
  }
  const quiet = [[0, P, 'g2'], [0, P, 'h2'], [0, P, 'i2'], [1, P, 'b6'], [1, P, 'b7'], [1, P, 'b8'], [2, P, 'f13'], [2, P, 'g13'], [2, P, 'h13'], [3, P, 'm7'], [3, P, 'm8'], [3, P, 'm9']];
  for (let level = 6; level <= 10; level++) {
    eq(best(level, { turn: 0, pieces: kings.concat(quiet, [[0, R, 'e5'], [1, Q, 'e9'], [1, B, 'a6']]) }), 'e5e9', 'level ' + level + ' takes a loose queen');
    eq(best(level, { turn: 0, pieces: kings.concat(quiet, [[0, R, 'e5'], [1, Q, 'e9']]) }), 'e5a5', 'level ' + level + ' prefers the mate on the a-file to the queen');
    ok(best(level, { turn: 0, pieces: kings.concat(quiet, [[0, Q, 'e5'], [1, R, 'e9'], [1, R, 'c9'], [0, N, 'j1']]) }) !== 'e5e9', 'level ' + level + ' does not give a queen for a guarded rook');
    /* Blue, next to move, can be mated on b7; the others have room */
    ok(matesWhateverTheySay(level, { turn: 0, pieces: [[0, K, 'h1'], [0, Q, 'e4'], [0, R, 'b10'], [1, K, 'a7'], [1, P, 'b4'], [2, K, 'g14'], [3, K, 'n8'], [0, P, 'g2'], [0, P, 'h2'], [0, P, 'i2']] }), 'level ' + level + ' mates the next to move');
    /* Green, last to move, can be mated on the edge; two players move in between */
    ok(matesWhateverTheySay(level, { turn: 0, pieces: [[0, K, 'h1'], [0, Q, 'm5'], [0, R, 'm10'], [1, K, 'a7'], [2, K, 'g14'], [3, K, 'n8'], [0, P, 'g2'], [0, P, 'h2'], [0, P, 'i2'], [1, P, 'c7'], [2, P, 'g12']] }), 'level ' + level + ' mates the last to move');
    /* Red's queen is attacked by a pawn; it must move away, wherever to */
    ok(/^e5/.test(best(level, { turn: 0, pieces: kings.concat(quiet, [[0, Q, 'e5'], [1, P, 'd4'], [1, P, 'c5']]) })), 'level ' + level + ' moves a queen a pawn attacks');
  }
  /* the top level plays one player before the others: of two equal takes it makes the one from that player */
  (function () {
    /* Red's rook can take Blue's on f10 or Green's on j6, both loose; its king has h2 to step to */
    const spec = { turn: 0, pieces: kings.concat(quiet.filter(x => x[2] !== 'h2'), [[0, P, 'h3'], [0, R, 'f6'], [1, R, 'f10'], [3, R, 'j6']]) };
    const take = human => { E.place(spec); const r = E.think(Object.assign({}, L[10], { blunder: 0, ms: 1200, human: human })); return C.sqName(C.from(r.move)) + C.sqName(C.to(r.move)); };
    ok(L[10].focus > 0 && L.slice(1, 10).every(l => !l.focus), 'only the top level plays one player first');
    eq(take(1), 'f6f10', 'level 10 takes from Blue when Blue is the player');
    eq(take(3), 'f6j6', 'level 10 takes from Green when Green is the player');
    E.place(spec); const h = E.hash(); E.think(Object.assign({}, L[10], { ms: 300, human: 0 })); ok(E.hash() === h, 'and plays as ever in the player\u2019s own seat');
  })();
  /* every level answers with a legal move, in every phase of a game, and in time */
  const rand = rng(77);
  for (let level = 1; level <= 10; level++) {
    const G = C.create(); G.setRandom(rng(level)); let worst = 0;
    for (let i = 0; i < 30 && !G.over(); i++) {
      const legal = G.legalMoves(), cfg = Object.assign({}, L[level], { ms: Math.min(L[level].ms || 300, 300) }), r = G.think(cfg);
      ok(legal.indexOf(r.move) >= 0, 'level ' + level + ' answers with a legal move'); if (r.ms > worst) worst = r.ms;
      G.play(rand() < 0.5 ? r.move : legal[Math.floor(rand() * legal.length)]);
    }
    ok(worst < 700, 'level ' + level + ' keeps to its time (worst ' + Math.round(worst) + ' ms of 300)');
  }
})();

console.log(checks + ' checks, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
