/* Menlo Chess, four players: the rules and the bots.
   One file for the page, its worker and Node. It asks nobody for anything.

   The game is free-for-all on the 14x14 cross board (the 3x3 corners are cut). Red, Blue, Yellow and
   Green move in that order. Points decide: a pawn 1, a knight 3, a bishop or rook 5, a queen 9 (a
   promoted queen 1), checkmate or a captured king 20. A player with no legal move is out: in check,
   20 go to the player who gave it; not in check, 20 go to the player who is stuck. The pieces of a
   player who is out stay on the board, grey: they block, and taking them scores nothing. Pawns turn
   into queens on the eighth rank. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Chess4 = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ---------- 1. The board: 16 wide, 18 high, with a rim that stops every ray and jump ---------- */
var SIZE = 288, OFF = 128, DEAD = 32, PROMO = 64;
var P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
var F_DOUBLE = 1, F_EP = 2, F_CK = 3, F_CQ = 4, F_PROMO = 5;
var DIRS = [16, 1, -16, -1, 17, -15, -17, 15];          /* N E S W, then NE SE SW NW */
var KN = [33, 31, 18, -14, -31, -33, -18, 14];
var PTS = [0, 1, 3, 5, 5, 9, 20];                       /* points for a live piece */
var VAL = [0, 100, 300, 450, 500, 950, 0];              /* what a piece is worth to its owner */
var FILES = 'abcdefghijklmn', LETTER = ['', '', 'N', 'B', 'R', 'Q', 'K'];
var COLORS = ['Red', 'Blue', 'Yellow', 'Green'];

function sqOf(f, r) { return (r + 2) * 16 + f + 1; }
function fileOf(s) { return (s & 15) - 1; }
function rankOf(s) { return (s >> 4) - 2; }
function sqName(s) { return FILES.charAt(fileOf(s)) + (rankOf(s) + 1); }
function rotSq(s) { return sqOf(rankOf(s), 13 - fileOf(s)); }      /* a quarter turn: Red's side to Blue's */
function rotOff(o) { var dr = Math.round(o / 16), df = o - dr * 16; return -df * 16 + dr; }

var VALID = new Uint8Array(SIZE);
(function () {
  for (var r = 0; r < 14; r++) for (var f = 0; f < 14; f++)
    if (!((f < 3 || f > 10) && (r < 3 || r > 10))) VALID[sqOf(f, r)] = 1;
})();

/* what each colour's side looks like, turned from Red's */
var FWD = [16], CAPA = [15], CAPB = [17];
var KHOME = [sqOf(7, 0)], ROOKK = [sqOf(10, 0)], ROOKQ = [sqOf(3, 0)];
var CK1 = [sqOf(8, 0)], CK2 = [sqOf(9, 0)];                        /* king side: the rook lands, the king lands */
var CQ1 = [sqOf(6, 0)], CQ2 = [sqOf(5, 0)], CQ3 = [sqOf(4, 0)];    /* queen side: the rook lands, the king lands, the third square */
var PSTART = [new Uint8Array(SIZE)], PROMOSQ = [new Uint8Array(SIZE)];
var START = [[]];                                                  /* [square, piece type] */
var PAWN_ATT = [];                                                 /* PAWN_ATT[c][i]: a pawn of c standing at sq+DIRS[i] attacks sq */
var CMASK = new Uint8Array(SIZE);
var ALIGNED = new Uint8Array(SIZE * SIZE);
var PST = new Int16Array(4 * 7 * SIZE);
(function () {
  var c, f, r, s, i, t, back = [R, N, B, Q, K, B, N, R];
  for (f = 3; f <= 10; f++) { PSTART[0][sqOf(f, 1)] = 1; START[0].push([sqOf(f, 0), back[f - 3]]); START[0].push([sqOf(f, 1), P]); }
  for (f = 0; f < 14; f++) if (VALID[sqOf(f, 7)]) PROMOSQ[0][sqOf(f, 7)] = 1;
  for (c = 1; c < 4; c++) {
    FWD[c] = rotOff(FWD[c - 1]); CAPA[c] = rotOff(CAPA[c - 1]); CAPB[c] = rotOff(CAPB[c - 1]);
    KHOME[c] = rotSq(KHOME[c - 1]); ROOKK[c] = rotSq(ROOKK[c - 1]); ROOKQ[c] = rotSq(ROOKQ[c - 1]);
    CK1[c] = rotSq(CK1[c - 1]); CK2[c] = rotSq(CK2[c - 1]);
    CQ1[c] = rotSq(CQ1[c - 1]); CQ2[c] = rotSq(CQ2[c - 1]); CQ3[c] = rotSq(CQ3[c - 1]);
    PSTART[c] = new Uint8Array(SIZE); PROMOSQ[c] = new Uint8Array(SIZE); START[c] = [];
    for (s = 0; s < SIZE; s++) if (VALID[s]) {
      if (PSTART[c - 1][s]) PSTART[c][rotSq(s)] = 1;
      if (PROMOSQ[c - 1][s]) PROMOSQ[c][rotSq(s)] = 1;
    }
    for (i = 0; i < START[c - 1].length; i++) START[c].push([rotSq(START[c - 1][i][0]), START[c - 1][i][1]]);
  }
  for (c = 0; c < 4; c++) {
    PAWN_ATT[c] = new Uint8Array(8);
    for (i = 4; i < 8; i++) if (-DIRS[i] === CAPA[c] || -DIRS[i] === CAPB[c]) PAWN_ATT[c][i] = 1;
  }
  for (s = 0; s < SIZE; s++) CMASK[s] = 255;
  for (c = 0; c < 4; c++) {
    CMASK[KHOME[c]] &= ~(3 << (2 * c)); CMASK[ROOKK[c]] &= ~(1 << (2 * c)); CMASK[ROOKQ[c]] &= ~(2 << (2 * c));
  }
  var a, b, df, dr;
  for (a = 0; a < SIZE; a++) if (VALID[a]) for (b = 0; b < SIZE; b++) if (VALID[b] && a !== b) {
    df = fileOf(b) - fileOf(a); dr = rankOf(b) - rankOf(a);
    if (df === 0 || dr === 0 || df === dr || df === -dr) ALIGNED[a * SIZE + b] = 1;
  }
  /* where a piece stands, as Red sees it; the other colours read the same table turned */
  var red = [];
  for (t = 0; t < 7; t++) red.push(new Int16Array(SIZE));
  for (r = 0; r < 14; r++) for (f = 0; f < 14; f++) {
    s = sqOf(f, r); if (!VALID[s]) continue;
    var dc = Math.max(Math.abs(f - 6.5), Math.abs(r - 6.5)), mid = 6.5 - dc, adv = r - 1;
    red[P][s] = adv <= 0 ? 0 : [0, 3, 8, 16, 30, 52, 60][Math.min(adv, 6)] + ((f >= 5 && f <= 8) ? 4 * Math.min(adv, 2) : 0);
    red[N][s] = Math.round(mid * 6) - (r === 0 ? 18 : 0);
    red[B][s] = Math.round(mid * 2) - (r === 0 ? 14 : 0);
    red[R][s] = (r === 0 ? 0 : 4);
    red[Q][s] = Math.round(mid) - (r === 0 ? 4 : 0);
    red[K][s] = r === 0 ? ((f === 5 || f === 9) ? 26 : (f === 4 || f === 10) ? 12 : 0) : r === 1 ? -28 : -60 - 14 * (r - 2);
  }
  for (t = 1; t < 7; t++) for (s = 0; s < SIZE; s++) if (VALID[s]) {
    var q = s;
    for (c = 0; c < 4; c++) { PST[(c * 7 + t) * SIZE + q] = red[t][s]; q = rotSq(q); }
  }
})();

/* keys of a position, two halves of 32 bits */
var ZL = new Int32Array(128 * SIZE), ZH = new Int32Array(128 * SIZE);
var ZTL = new Int32Array(4), ZTH = new Int32Array(4), ZCL = new Int32Array(256), ZCH = new Int32Array(256);
var ZEL = new Int32Array(4 * SIZE), ZEH = new Int32Array(4 * SIZE), ZPL = new Int32Array(4 * 256), ZPH = new Int32Array(4 * 256);
var ZRL = new Int32Array(4), ZRH = new Int32Array(4);
(function () {
  var seed = 0x2545F491;
  function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }
  function fill(a) { for (var i = 0; i < a.length; i++) a[i] = rnd(); }
  [ZL, ZH, ZTL, ZTH, ZCL, ZCH, ZEL, ZEH, ZPL, ZPH, ZRL, ZRH].forEach(fill);
})();

/* ---------- 2. The ten levels ---------- */
var LEVELS = [null,
  { name: 'Novice',   kind: 'random', capture: 0.3 },
  { name: 'Beginner', kind: 'greedy', wander: 0.3 },
  { name: 'Casual',   kind: 'search', depth: 1, q: 1, noise: 260, blunder: 0.25, ms: 500 },
  { name: 'Amateur',  kind: 'search', depth: 1, q: 1, noise: 170, blunder: 0.12, ms: 500 },
  { name: 'Skilled',  kind: 'search', depth: 2, q: 2, noise: 140, blunder: 0.08, ms: 700 },
  { name: 'Club',     kind: 'search', depth: 2, q: 4, noise: 45, blunder: 0.01, ms: 900 },
  { name: 'Advanced', kind: 'search', depth: 3, q: 4, noise: 20, ms: 1200 },
  { name: 'Expert',   kind: 'search', depth: 4, q: 4, noise: 70, blunder: 0.02, ms: 1500 },
  { name: 'Master',   kind: 'search', depth: 4, q: 4, noise: 10, ms: 1500 },
  { name: 'Champion', kind: 'search', depth: 4, q: 4, noise: 0, focus: 0.6, ms: 1500 }
];

var MAXPLY = 96, MAXMOVES = 768, INF = 1 << 28;
var TTBITS = 19, TTSIZE = 1 << TTBITS, TTMASK = TTSIZE - 1;
var T_EXACT = 1, T_LOWER = 2, T_UPPER = 3;

function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
function bits(x) { var n = 0; while (x) { n += x & 1; x >>= 1; } return n; }

/* ---------- 3. One game ---------- */
function create() {
  var board = new Uint8Array(SIZE);
  var pl = [new Int16Array(24), new Int16Array(24), new Int16Array(24), new Int16Array(24)];
  var pn = new Int32Array(4), pidx = new Int16Array(SIZE);
  var kingSq = new Int32Array(4), alive = new Uint8Array(4), aliveCount = 4;
  var points = new Int32Array(4), mat = new Int32Array(4), pst = new Int32Array(4);
  var epSq = new Int32Array(4), epPawn = new Int32Array(4);
  var castle = 0, turn = 0, half = 0, hashLo = 0, hashHi = 0;

  var UMAX = 512, sp = 0;
  var uType = new Int8Array(UMAX), uMove = new Int32Array(UMAX), uCap = new Uint8Array(UMAX), uCapSq = new Int16Array(UMAX);
  var uCastle = new Uint8Array(UMAX), uEpSq = new Int16Array(UMAX), uEpPawn = new Int16Array(UMAX), uHalf = new Int32Array(UMAX);
  var uHashLo = new Int32Array(UMAX), uHashHi = new Int32Array(UMAX), uTurn = new Int8Array(UMAX), uElim = new Int8Array(UMAX);
  var uElimMat = new Int32Array(UMAX), uElimPst = new Int32Array(UMAX), uPtsC = new Int8Array(UMAX), uPtsV = new Int16Array(UMAX), uCapIdx = new Int16Array(UMAX);

  /* the game as the page sees it */
  var over = false, overReason = '', actions = [], reps = {}, rand = Math.random;

  function put(sq, code) {
    var c = (code >> 3) & 3, i = code * SIZE + sq;
    board[sq] = code; pidx[sq] = pn[c]; pl[c][pn[c]++] = sq;
    hashLo ^= ZL[i]; hashHi ^= ZH[i];
    if (!(code & DEAD)) { mat[c] += VAL[code & 7]; pst[c] += PST[(c * 7 + (code & 7)) * SIZE + sq]; }
    if ((code & 7) === K) kingSq[c] = sq;
  }
  /* off the board; the last of the list takes its place there. Returns the place, for putBack. */
  function take(sq) {
    var code = board[sq], c = (code >> 3) & 3, i = pidx[sq], last = pl[c][--pn[c]], z = code * SIZE + sq;
    pl[c][i] = last; pidx[last] = i; board[sq] = 0;
    hashLo ^= ZL[z]; hashHi ^= ZH[z];
    if (!(code & DEAD)) { mat[c] -= VAL[code & 7]; pst[c] -= PST[(c * 7 + (code & 7)) * SIZE + sq]; }
    return i;
  }
  /* take, undone: the list is again as it was, piece for piece */
  function putBack(sq, code, i) {
    var c = (code >> 3) & 3, n = pn[c]++, moved, z = code * SIZE + sq;
    if (i < n) { moved = pl[c][i]; pl[c][n] = moved; pidx[moved] = n; }
    pl[c][i] = sq; pidx[sq] = i; board[sq] = code;
    hashLo ^= ZL[z]; hashHi ^= ZH[z];
    if (!(code & DEAD)) { mat[c] += VAL[code & 7]; pst[c] += PST[(c * 7 + (code & 7)) * SIZE + sq]; }
    if ((code & 7) === K) kingSq[c] = sq;
  }
  /* a piece goes to an empty square and keeps its place in the list */
  function shift(from, to) {
    var code = board[from], c = (code >> 3) & 3, i = pidx[from], z = code * SIZE, b = (c * 7 + (code & 7)) * SIZE;
    board[from] = 0; board[to] = code; pl[c][i] = to; pidx[to] = i;
    hashLo ^= ZL[z + from] ^ ZL[z + to]; hashHi ^= ZH[z + from] ^ ZH[z + to];
    if (!(code & DEAD)) pst[c] += PST[b + to] - PST[b + from];
    if ((code & 7) === K) kingSq[c] = to;
  }
  /* the piece on sq becomes another: a pawn a queen, and back */
  function retype(sq, code) {
    var old = board[sq], c = (code >> 3) & 3;
    hashLo ^= ZL[old * SIZE + sq] ^ ZL[code * SIZE + sq]; hashHi ^= ZH[old * SIZE + sq] ^ ZH[code * SIZE + sq];
    mat[c] += VAL[code & 7] - VAL[old & 7];
    pst[c] += PST[(c * 7 + (code & 7)) * SIZE + sq] - PST[(c * 7 + (old & 7)) * SIZE + sq];
    board[sq] = code;
  }
  function addPts(c, v) {
    var i = c * 256 + (points[c] & 255); hashLo ^= ZPL[i]; hashHi ^= ZPH[i];
    points[c] += v;
    i = c * 256 + (points[c] & 255); hashLo ^= ZPL[i]; hashHi ^= ZPH[i];
  }
  function nextAlive(c) { do { c = (c + 1) & 3; } while (!alive[c]); return c; }
  function kill(x, i) {                 /* x is out: its pieces turn grey */
    var l = pl[x], n = pn[x], j, s, code, z;
    for (j = 0; j < n; j++) {
      s = l[j]; code = board[s]; z = code * SIZE + s; hashLo ^= ZL[z]; hashHi ^= ZH[z];
      code |= DEAD; board[s] = code; z = code * SIZE + s; hashLo ^= ZL[z]; hashHi ^= ZH[z];
    }
    uElim[i] = x; uElimMat[i] = mat[x]; uElimPst[i] = pst[x]; mat[x] = 0; pst[x] = 0; alive[x] = 0; aliveCount--;
  }
  function unkill(x, i) {
    var l = pl[x], n = pn[x], j;
    for (j = 0; j < n; j++) board[l[j]] &= ~DEAD;
    mat[x] = uElimMat[i]; pst[x] = uElimPst[i]; alive[x] = 1; aliveCount++;
  }

  function reset() {
    var c, i, s;
    for (s = 0; s < SIZE; s++) { board[s] = VALID[s] ? 0 : OFF; pidx[s] = 0; }
    hashLo = 0; hashHi = 0; castle = 255; turn = 0; half = 0; sp = 0; aliveCount = 4;
    for (c = 0; c < 4; c++) { pn[c] = 0; alive[c] = 1; points[c] = 0; mat[c] = 0; pst[c] = 0; epSq[c] = 0; epPawn[c] = 0; kingSq[c] = 0; }
    for (c = 0; c < 4; c++) for (i = 0; i < START[c].length; i++) put(START[c][i][0], START[c][i][1] | (c << 3));
    for (c = 0; c < 4; c++) { hashLo ^= ZPL[c * 256]; hashHi ^= ZPH[c * 256]; }
    hashLo ^= ZTL[0] ^ ZCL[castle]; hashHi ^= ZTH[0] ^ ZCH[castle];
    over = false; overReason = ''; actions = []; reps = {};
    reps[hashHi + ':' + hashLo] = 1;
  }

  /* is sq attacked by a live piece that is not c's */
  function attacked(sq, c) {
    var i, d, s, p, t, pc;
    for (i = 0; i < 8; i++) { p = board[sq + KN[i]]; if ((p & 0xA7) === N && ((p >> 3) & 3) !== c) return true; }
    for (i = 0; i < 4; i++) {
      d = DIRS[i]; s = sq + d; p = board[s];
      if (p === 0) {
        do { s += d; p = board[s]; } while (p === 0);
        t = p & 0xA7; if ((t === R || t === Q) && ((p >> 3) & 3) !== c) return true;
      } else { t = p & 0xA7; if ((t === R || t === Q || t === K) && ((p >> 3) & 3) !== c) return true; }
    }
    for (i = 4; i < 8; i++) {
      d = DIRS[i]; s = sq + d; p = board[s];
      if (p === 0) {
        do { s += d; p = board[s]; } while (p === 0);
        t = p & 0xA7; if ((t === B || t === Q) && ((p >> 3) & 3) !== c) return true;
      } else {
        t = p & 0xA7; pc = (p >> 3) & 3;
        if (pc !== c && (t === B || t === Q || t === K || (t === P && PAWN_ATT[pc][i]))) return true;
      }
    }
    return false;
  }
  /* the colours whose live pieces attack sq */
  function attackers(sq) {
    var mask = 0, i, d, s, p, t, pc, dist;
    for (i = 0; i < 8; i++) { p = board[sq + KN[i]]; if ((p & 0xA7) === N) mask |= 1 << ((p >> 3) & 3); }
    for (i = 0; i < 8; i++) {
      d = DIRS[i]; s = sq + d; p = board[s]; dist = 1;
      while (p === 0) { s += d; p = board[s]; dist++; }
      if (p & 0xA0) continue;
      t = p & 7; pc = (p >> 3) & 3;
      if (t === Q || (i < 4 ? t === R : t === B) || (dist === 1 && (t === K || (t === P && i >= 4 && PAWN_ATT[pc][i])))) mask |= 1 << pc;
    }
    return mask;
  }
  function inCheck(c) { return alive[c] === 1 && attacked(kingSq[c], c); }
  /* the kings that c's pieces attack */
  function kingsAttackedBy(c) {
    var m = 0, x;
    for (x = 0; x < 4; x++) if (x !== c && alive[x] && (attackers(kingSq[x]) >> c) & 1) m |= 1 << x;
    return m;
  }
  /* who gets the 20 for a mate: the last to move among those who give check */
  function materOf(c) {
    var mask = attackers(kingSq[c]) & ~(1 << c), x = c, k;
    for (k = 0; k < 3; k++) { x = (x + 3) & 3; if (alive[x] && (mask >> x) & 1) return x; }
    return -1;
  }

  function make(m) {
    var from = m & 511, to = (m >> 9) & 511, flag = m >> 18;
    var c = turn, pc = board[from], cap = board[to], capSq = to, i = sp++, x, v, nc, z;
    uType[i] = 0; uMove[i] = m; uCastle[i] = castle; uEpSq[i] = epSq[c]; uEpPawn[i] = epPawn[c];
    uHalf[i] = half; uHashLo[i] = hashLo; uHashHi[i] = hashHi; uTurn[i] = c; uElim[i] = -1; uPtsV[i] = 0;
    if (epSq[c]) { z = c * SIZE + epSq[c]; hashLo ^= ZEL[z]; hashHi ^= ZEH[z]; epSq[c] = 0; }
    if (flag === F_EP) {
      for (x = 0; x < 4; x++) if (x !== c && epSq[x] === to) { capSq = epPawn[x]; break; }
      cap = board[capSq];
    }
    uCap[i] = cap; uCapSq[i] = capSq;
    if (cap !== 0) {
      uCapIdx[i] = take(capSq);
      if (!(cap & DEAD)) {
        v = (cap & PROMO) ? 1 : PTS[cap & 7];
        addPts(c, v); uPtsV[i] = v;
        if ((cap & 7) === K) kill((cap >> 3) & 3, i);
      }
      half = 0;
    } else if ((pc & 7) === P) half = 0;
    else half++;
    shift(from, to);
    if (flag === F_PROMO) retype(to, Q | (c << 3) | PROMO);
    else if (flag === F_CK) shift(ROOKK[c], CK1[c]);
    else if (flag === F_CQ) shift(ROOKQ[c], CQ1[c]);
    else if (flag === F_DOUBLE) { epSq[c] = from + FWD[c]; epPawn[c] = to; z = c * SIZE + epSq[c]; hashLo ^= ZEL[z]; hashHi ^= ZEH[z]; }
    nc = castle & CMASK[from] & CMASK[to];
    if (nc !== castle) { hashLo ^= ZCL[castle] ^ ZCL[nc]; hashHi ^= ZCH[castle] ^ ZCH[nc]; castle = nc; }
    turn = nextAlive(c);
    hashLo ^= ZTL[c] ^ ZTL[turn]; hashHi ^= ZTH[c] ^ ZTH[turn];
  }
  /* c is out with no legal move, or has given up; v points go to `to` (-1: nobody) */
  function elimMake(c, to, v) {
    var i = sp++;
    uType[i] = 1; uHashLo[i] = hashLo; uHashHi[i] = hashHi; uTurn[i] = turn; uPtsC[i] = to; uPtsV[i] = v;
    kill(c, i);
    if (to >= 0 && v) addPts(to, v);
    if (turn === c && aliveCount > 0) { turn = nextAlive(c); hashLo ^= ZTL[c] ^ ZTL[turn]; hashHi ^= ZTH[c] ^ ZTH[turn]; }
  }
  /* the turn passes with nothing moved (the search's quiet end only) */
  function nullMake() {
    var i = sp++, c = turn, z;
    uType[i] = 2; uHashLo[i] = hashLo; uHashHi[i] = hashHi; uTurn[i] = c; uEpSq[i] = epSq[c]; uEpPawn[i] = epPawn[c];
    if (epSq[c]) { z = c * SIZE + epSq[c]; hashLo ^= ZEL[z]; hashHi ^= ZEH[z]; epSq[c] = 0; }
    turn = nextAlive(c);
    hashLo ^= ZTL[c] ^ ZTL[turn]; hashHi ^= ZTH[c] ^ ZTH[turn];
  }
  function undo() {
    var i = --sp, type = uType[i], c = uTurn[i], m, from, to, flag, x, cap;
    if (type === 0) {
      m = uMove[i]; from = m & 511; to = (m >> 9) & 511; flag = m >> 18;
      turn = c;
      if (flag === F_CK) shift(CK1[c], ROOKK[c]);
      else if (flag === F_CQ) shift(CQ1[c], ROOKQ[c]);
      else if (flag === F_PROMO) retype(to, P | (c << 3));
      shift(to, from);
      x = uElim[i]; if (x >= 0) unkill(x, i);
      cap = uCap[i]; if (cap !== 0) putBack(uCapSq[i], cap, uCapIdx[i]);
      if (uPtsV[i]) points[c] -= uPtsV[i];
      castle = uCastle[i]; epSq[c] = uEpSq[i]; epPawn[c] = uEpPawn[i]; half = uHalf[i];
    } else if (type === 1) {
      unkill(uElim[i], i);
      if (uPtsC[i] >= 0) points[uPtsC[i]] -= uPtsV[i];
      turn = c;
    } else {
      turn = c; epSq[c] = uEpSq[i]; epPawn[c] = uEpPawn[i];
    }
    hashLo = uHashLo[i]; hashHi = uHashHi[i];
  }

  /* every move of the player to move that obeys how the pieces go; whether the king is left
     in check is the caller's to test. Returns the end of the list. */
  function gen(buf, n, capsOnly) {
    var c = turn, cb = c << 3, l = pl[c], cnt = pn[c], i, j, x, from, t, to, p, d, lo, hi, fwd;
    for (i = 0; i < cnt; i++) {
      from = l[i]; t = board[from] & 7;
      if (t === P) {
        fwd = FWD[c]; to = from + fwd;
        if (board[to] === 0) {
          if (PROMOSQ[c][to]) buf[n++] = from | (to << 9) | (F_PROMO << 18);
          else if (!capsOnly) {
            buf[n++] = from | (to << 9);
            if (PSTART[c][from] && board[to + fwd] === 0) buf[n++] = from | ((to + fwd) << 9) | (F_DOUBLE << 18);
          }
        }
        for (j = 0; j < 2; j++) {
          to = from + (j ? CAPB[c] : CAPA[c]); p = board[to];
          if (p === 0) {
            for (x = 0; x < 4; x++) if (x !== c && epSq[x] === to && board[epPawn[x]] === (P | (x << 3))) { buf[n++] = from | (to << 9) | (F_EP << 18); break; }
          } else if ((p & 7) !== 0 && ((p >> 3) & 3) !== c && !(capsOnly && (p & DEAD))) {
            buf[n++] = from | (to << 9) | (PROMOSQ[c][to] ? (F_PROMO << 18) : 0);
          }
        }
      } else if (t === N) {
        for (j = 0; j < 8; j++) {
          to = from + KN[j]; p = board[to];
          if (p === 0) { if (!capsOnly) buf[n++] = from | (to << 9); }
          else if ((p & 7) !== 0 && ((p >> 3) & 3) !== c && !(capsOnly && (p & DEAD))) buf[n++] = from | (to << 9);
        }
      } else if (t === K) {
        for (j = 0; j < 8; j++) {
          to = from + DIRS[j]; p = board[to];
          if (p === 0) { if (!capsOnly) buf[n++] = from | (to << 9); }
          else if ((p & 7) !== 0 && ((p >> 3) & 3) !== c && !(capsOnly && (p & DEAD))) buf[n++] = from | (to << 9);
        }
        if (!capsOnly && from === KHOME[c] && ((castle >> (2 * c)) & 3)) {
          if (((castle >> (2 * c)) & 1) && board[ROOKK[c]] === (R | cb) && board[CK1[c]] === 0 && board[CK2[c]] === 0 &&
              !attacked(from, c) && !attacked(CK1[c], c) && !attacked(CK2[c], c)) buf[n++] = from | (CK2[c] << 9) | (F_CK << 18);
          if (((castle >> (2 * c)) & 2) && board[ROOKQ[c]] === (R | cb) && board[CQ1[c]] === 0 && board[CQ2[c]] === 0 && board[CQ3[c]] === 0 &&
              !attacked(from, c) && !attacked(CQ1[c], c) && !attacked(CQ2[c], c)) buf[n++] = from | (CQ2[c] << 9) | (F_CQ << 18);
        }
      } else {
        lo = t === B ? 4 : 0; hi = t === R ? 4 : 8;
        for (j = lo; j < hi; j++) {
          d = DIRS[j]; to = from + d; p = board[to];
          if (capsOnly) while (p === 0) { to += d; p = board[to]; }
          else while (p === 0) { buf[n++] = from | (to << 9); to += d; p = board[to]; }
          if ((p & 7) !== 0 && ((p >> 3) & 3) !== c && !(capsOnly && (p & DEAD))) buf[n++] = from | (to << 9);
        }
      }
    }
    return n;
  }

  var tmpBuf = new Int32Array(MAXMOVES);
  function legalMoves() {
    var out = [], c = turn, n, i;
    if (over || !alive[c]) return out;
    n = gen(tmpBuf, 0, false);
    for (i = 0; i < n; i++) { make(tmpBuf[i]); if (!attacked(kingSq[c], c)) out.push(tmpBuf[i]); undo(); }
    return out;
  }
  function hasLegal() {
    var c = turn, n = gen(tmpBuf, 0, false), i, ok;
    for (i = 0; i < n; i++) { make(tmpBuf[i]); ok = !attacked(kingSq[c], c); undo(); if (ok) return true; }
    return false;
  }

  /* ---------- 4. The game's own bookkeeping: who is out, when it ends, what the page shows ---------- */
  function san(m, pc, isCap) {
    var from = m & 511, to = (m >> 9) & 511, flag = m >> 18;
    if (flag === F_CK) return 'O-O';
    if (flag === F_CQ) return 'O-O-O';
    return LETTER[pc & 7] + sqName(from) + (isCap ? 'x' : '-') + sqName(to) + (flag === F_PROMO ? '=Q' : '');
  }
  function finish(reason, out) {
    over = true; overReason = reason;
    out.push({ t: 'over', reason: reason });
  }
  function settle(out) {
    var c, by, x, bare;
    while (!over) {
      if (aliveCount <= 1) { finish('last', out); break; }
      c = turn;
      if (hasLegal()) break;
      if (attacked(kingSq[c], c)) { by = materOf(c); elimMake(c, by, 20); sp = 0; out.push({ t: 'mate', c: c, by: by }); }
      else { elimMake(c, c, 20); sp = 0; out.push({ t: 'stale', c: c }); }
    }
    if (over) return;
    bare = true;
    for (x = 0; x < 4; x++) if (alive[x] && pn[x] > 1) bare = false;
    var key = hashHi + ':' + hashLo;
    reps[key] = (reps[key] || 0) + 1;
    var why = bare ? 'bare' : reps[key] >= 3 ? 'repetition' : half >= 50 * aliveCount ? 'fifty' : '';
    if (why) {
      for (x = 0; x < 4; x++) if (alive[x]) addPts(x, 10);
      finish(why, out);
    }
  }
  function play(m) {
    var c = turn, from = m & 511, to = (m >> 9) & 511, flag = m >> 18, pc, before, after, fresh, n, bonus = 0, p0, out, ev;
    if (over) return null;
    pc = board[from]; before = kingsAttackedBy(c); p0 = points[c]; sp = 0;
    make(m);
    var cap = uCap[0], capSq = uCapSq[0], dead = uElim[0];
    sp = 0;
    after = kingsAttackedBy(c); fresh = after & ~before; n = bits(fresh);
    if (n >= 2) {
      bonus = ((pc & 7) === Q || flag === F_PROMO) ? (n === 2 ? 1 : 5) : (n === 2 ? 5 : 20);
      addPts(c, bonus);
    }
    actions.push(m);
    ev = { t: 'move', c: c, m: m, from: from, to: to, flag: flag, piece: pc & 7, cap: cap, capSq: capSq,
           gain: points[c] - p0, bonus: bonus, checks: after, san: san(m, pc, cap !== 0) + (after ? '+' : '') };
    out = [ev];
    if (dead >= 0) out.push({ t: 'kingcap', c: dead, by: c });
    settle(out);
    return out;
  }
  function resign(c) {
    var out = [];
    if (over || !alive[c]) return out;
    sp = 0; elimMake(c, -1, 0); sp = 0;
    actions.push(-1 - c);
    out.push({ t: 'resign', c: c });
    settle(out);
    return out;
  }
  function canClaim(c) {
    var x;
    if (over || !alive[c] || aliveCount !== 2) return false;
    for (x = 0; x < 4; x++) if (x !== c && alive[x]) return points[c] >= points[x] + 21;
    return false;
  }
  function claim(c) {
    var out = [];
    if (!canClaim(c)) return out;
    actions.push(-10 - c);
    finish('claim', out);
    return out;
  }
  function stop() {                    /* the game is read by its points as it stands */
    var out = [];
    if (over) return out;
    actions.push(-20);
    finish('stopped', out);
    return out;
  }
  /* an action is a move (0 or more), -1-c for "c gives up", -10-c for "c claims the win", -20 for "stopped here" */
  function act(a) {
    if (a >= 0) return legalMoves().indexOf(a) >= 0 ? play(a) : null;
    if (a === -20) return over ? null : stop();
    if (a <= -10) return (a >= -13 && canClaim(-10 - a)) ? claim(-10 - a) : null;
    return (a >= -4 && alive[-1 - a] && !over) ? resign(-1 - a) : null;
  }
  function replay(list) {
    var i, all = [], ev;
    reset();
    for (i = 0; i < list.length; i++) { ev = act(list[i]); if (!ev) return null; all = all.concat(ev); }
    return all;
  }
  function standings() {
    var a = [0, 1, 2, 3].map(function (c) { return { c: c, pts: points[c], alive: alive[c] === 1, place: 0 }; });
    a.sort(function (x, y) { return y.pts - x.pts || x.c - y.c; });
    a.forEach(function (e, i) { e.place = (i > 0 && a[i - 1].pts === e.pts) ? a[i - 1].place : i + 1; });
    return a;
  }

  /* ---------- 5. The bots ---------- */
  var moveBuf = new Int32Array(MAXPLY * MAXMOVES), scoreBuf = new Int32Array(MAXPLY * MAXMOVES);
  var killers = new Int32Array(MAXPLY * 2), hist = null;
  var ttLo = null, ttHi = null, ttMv = null, ttVal = null, ttDepth = null, ttFlag = null;
  var nodes = 0, deadline = 0, stopped = false, rootC = 0, extLimit = 0, qLimit = 4, focusC = -1, focusW = 0;
  var evS = new Int32Array(4);

  /* how a position stands for the player the search works for: its own score against the others',
     half the best of them and half their mean */
  function evaluate() {
    var c, i, n, l, s, t, d, sq, cnt, v, tot = 0, max = -INF, sum = 0;
    for (c = 0; c < 4; c++) if (alive[c]) tot += mat[c];
    for (c = 0; c < 4; c++) {
      v = points[c] * 100;
      if (alive[c]) {
        v += mat[c] + pst[c];
        l = pl[c]; n = pn[c];
        for (i = 0; i < n; i++) {
          sq = l[i]; t = board[sq] & 7;
          if (t === B) { cnt = 0; for (d = 4; d < 8; d++) { s = sq + DIRS[d]; while (board[s] === 0) { cnt++; s += DIRS[d]; } } v += cnt * 3; }
          else if (t === R) { cnt = 0; for (d = 0; d < 4; d++) { s = sq + DIRS[d]; while (board[s] === 0) { cnt++; s += DIRS[d]; } } v += cnt * 2; }
          else if (t === Q) { cnt = 0; for (d = 0; d < 8; d++) { s = sq + DIRS[d]; while (board[s] === 0) { cnt++; s += DIRS[d]; } } v += cnt; }
        }
        /* an open king: the squares a queen on its square would see, weighed by what the others still have */
        sq = kingSq[c]; cnt = 0;
        for (d = 0; d < 8; d++) { s = sq + DIRS[d]; while (board[s] === 0) { cnt++; s += DIRS[d]; } }
        t = tot - mat[c]; if (t > 12000) t = 12000;
        v -= (cnt * t / 2000) | 0;
      }
      evS[c] = v;
    }
    for (c = 0; c < 4; c++) if (c !== rootC) { if (evS[c] > max) max = evS[c]; sum += evS[c]; }
    v = (max * 3 + sum) / 6;
    /* a level that plays one player before the others counts that player's standing once more, on top
       of its share among the others: what the other bots gain still weighs what it did */
    if (focusC >= 0) v += evS[focusC] * focusW;
    return evS[rootC] - (v | 0);
  }

  function scoreMoves(base, end, ply, ttMove, c) {
    var i, m, to, cap, s, k1 = killers[ply * 2], k2 = killers[ply * 2 + 1], hb = c * SIZE * SIZE;
    for (i = base; i < end; i++) {
      m = moveBuf[i]; to = (m >> 9) & 511; cap = board[to];
      if (m === ttMove) s = 1 << 30;
      else if (cap !== 0) {
        if (cap & DEAD) s = 600;
        else { s = 1000000 + VAL[cap & 7] * 10 + ((cap & 7) === K ? 100000 : 0) - (board[m & 511] & 7); if (((cap >> 3) & 3) === rootC) s += 50000; }
      } else if ((m >> 18) === F_EP) s = 1001000;
      else if ((m >> 18) === F_PROMO) s = 900000;
      else if (m === k1) s = 800000;
      else if (m === k2) s = 799999;
      else { s = hist[hb + (m & 511) * SIZE + to]; if (s > 700000) s = 700000; }
      scoreBuf[i] = s;
    }
  }
  function pick(i, end) {            /* bring the best of what is left to place i */
    var b = i, j, t;
    for (j = i + 1; j < end; j++) if (scoreBuf[j] > scoreBuf[b]) b = j;
    if (b !== i) { t = moveBuf[i]; moveBuf[i] = moveBuf[b]; moveBuf[b] = t; t = scoreBuf[i]; scoreBuf[i] = scoreBuf[b]; scoreBuf[b] = t; }
    return moveBuf[i];
  }

  /* the quiet end: each player in turn may take something or pass, until all have passed */
  function qsearch(alpha, beta, ply, qd, passes) {
    if ((++nodes & 1023) === 0 && now() > deadline) stopped = true;
    if (stopped) return 0;
    if (aliveCount <= 1 || !alive[rootC] || ply >= MAXPLY - 1) return evaluate();
    var c = turn, isMax = c === rootC, ksq = kingSq[c], inChk = attacked(ksq, c);
    var base = ply * MAXMOVES, end, i, m, v, best, legal = 0, from, to, cap, gain;
    if (inChk) {
      if (qd >= qLimit) return evaluate();
      end = gen(moveBuf, base, false);
      scoreMoves(base, end, ply, 0, c);
      best = isMax ? -INF : INF;
      for (i = base; i < end; i++) {
        m = pick(i, end);
        make(m);
        if (attacked(kingSq[c], c)) { undo(); continue; }
        legal++;
        v = qsearch(alpha, beta, ply + 1, qd + 1, 0);
        undo();
        if (stopped) return 0;
        if (isMax) { if (v > best) { best = v; if (v > alpha) { alpha = v; if (alpha >= beta) break; } } }
        else if (v < best) { best = v; if (v < beta) { beta = v; if (alpha >= beta) break; } }
      }
      if (legal === 0) {
        elimMake(c, materOf(c), 20);
        best = qsearch(alpha, beta, ply + 1, qd, 0);
        undo();
      }
      return best;
    }
    if (passes + 1 >= aliveCount) best = evaluate();
    else { nullMake(); best = qsearch(alpha, beta, ply + 1, qd, passes + 1); undo(); }
    if (stopped) return 0;
    if (isMax) { if (best >= beta) return best; if (best > alpha) alpha = best; }
    else { if (best <= alpha) return best; if (best < beta) beta = best; }
    if (qd >= qLimit) return best;
    end = gen(moveBuf, base, true);
    scoreMoves(base, end, ply, 0, c);
    for (i = base; i < end; i++) {
      m = pick(i, end); from = m & 511; to = (m >> 9) & 511;
      cap = board[to];
      if (cap !== 0) {
        /* the others' takes among themselves are left out here: this end only asks what the player
           the search works for can win and what it can lose */
        if (!isMax && ((cap >> 3) & 3) !== rootC && (cap & 7) !== K) continue;
        /* a take that loses the taker for less is left out */
        if (VAL[cap & 7] < VAL[board[from] & 7] && (cap & 7) !== K && attacked(to, c)) continue;
      } else if (!isMax && (m >> 18) !== F_PROMO) continue;
      gain = cap ? PTS[cap & 7] * 100 + VAL[cap & 7] + 150 : 1200;
      if (isMax) { if (best + gain < alpha) continue; }
      else if (best - gain > beta) continue;
      make(m);
      if ((from === ksq || (m >> 18) === F_EP || ALIGNED[ksq * SIZE + from]) && attacked(kingSq[c], c)) { undo(); continue; }
      v = qsearch(alpha, beta, ply + 1, qd + 1, 0);
      undo();
      if (stopped) return 0;
      if (isMax) { if (v > best) { best = v; if (v > alpha) { alpha = v; if (alpha >= beta) break; } } }
      else if (v < best) { best = v; if (v < beta) { beta = v; if (alpha >= beta) break; } }
    }
    return best;
  }

  /* the player the search works for takes the best for itself; every other player the worst for it */
  function search(depth, alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && now() > deadline) stopped = true;
    if (stopped) return 0;
    if (aliveCount <= 1 || !alive[rootC]) return evaluate();
    var c = turn, isMax = c === rootC, ksq = kingSq[c], inChk = attacked(ksq, c);
    if (inChk && ply < extLimit) depth++;
    if (depth <= 0) return qsearch(alpha, beta, ply, 0, 0);
    if (ply >= MAXPLY - 1) return evaluate();
    var kLo = hashLo ^ ZRL[rootC], kHi = hashHi ^ ZRH[rootC], idx = kLo & TTMASK, ttMove = 0, v, f;
    if (ttLo[idx] === kLo && ttHi[idx] === kHi) {
      ttMove = ttMv[idx];
      if (ttDepth[idx] >= depth) {
        v = ttVal[idx]; f = ttFlag[idx];
        if (f === T_EXACT || (f === T_LOWER && v >= beta) || (f === T_UPPER && v <= alpha)) return v;
      }
    }
    var base = ply * MAXMOVES, end = gen(moveBuf, base, false), i, m, from, to, flag, quiet, red, nd;
    var best = isMax ? -INF : INF, bestMove = 0, legal = 0, a0 = alpha, b0 = beta;
    scoreMoves(base, end, ply, ttMove, c);
    for (i = base; i < end; i++) {
      m = pick(i, end); from = m & 511; to = (m >> 9) & 511; flag = m >> 18;
      quiet = board[to] === 0 && flag !== F_EP && flag !== F_PROMO;
      make(m);
      if ((inChk || from === ksq || flag === F_EP || ALIGNED[ksq * SIZE + from]) && attacked(kingSq[c], c)) { undo(); continue; }
      legal++;
      nd = depth - 1;
      if (legal === 1) v = search(nd, alpha, beta, ply + 1);
      else {
        red = (depth >= 3 && legal > 4 && quiet && !inChk) ? (legal > 14 && depth >= 4 ? 2 : 1) : 0;
        if (isMax) {
          v = search(nd - red, alpha, alpha + 1, ply + 1);
          if (!stopped && v > alpha && (red || v < beta)) v = search(nd, alpha, beta, ply + 1);
        } else {
          v = search(nd - red, beta - 1, beta, ply + 1);
          if (!stopped && v < beta && (red || v > alpha)) v = search(nd, alpha, beta, ply + 1);
        }
      }
      undo();
      if (stopped) return 0;
      if (isMax ? v > best : v < best) {
        best = v; bestMove = m;
        if (isMax) { if (v > alpha) alpha = v; } else if (v < beta) beta = v;
        if (alpha >= beta) {
          if (quiet) {
            if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
            hist[c * SIZE * SIZE + from * SIZE + to] += depth * depth;
          }
          break;
        }
      }
    }
    if (legal === 0) {
      if (inChk) elimMake(c, materOf(c), 20); else elimMake(c, c, 20);
      best = search(depth, a0, b0, ply + 1);
      undo();
      return best;
    }
    ttLo[idx] = kLo; ttHi[idx] = kHi; ttMv[idx] = bestMove; ttVal[idx] = best; ttDepth[idx] = depth;
    ttFlag[idx] = best <= a0 ? T_UPPER : best >= b0 ? T_LOWER : T_EXACT;
    return best;
  }

  function bonusOf(c, pc, flag, before) {       /* the points for checking two or three kings at once */
    var n = bits(kingsAttackedBy(c) & ~before);
    if (n < 2) return 0;
    return ((pc & 7) === Q || flag === F_PROMO) ? (n === 2 ? 1 : 5) : (n === 2 ? 5 : 20);
  }

  /* cfg: a level's line from LEVELS, with ms and depth as limits, and for a level with `focus` the seat
     of the player it plays first as `human`. Returns { move, score, depth, nodes, ms }. */
  function think(cfg) {
    var t0 = now(), c = turn, legal = legalMoves(), i, j, m, mv, caps, pool, pick1, top;
    if (!legal.length) return { move: 0, score: 0, depth: 0, nodes: 0, ms: 0 };
    function done(move, score, depth) { return { move: move, score: score, depth: depth, nodes: nodes, ms: now() - t0 }; }
    nodes = 0;
    if (legal.length === 1) return done(legal[0], 0, 0);
    if (cfg.kind === 'random' || cfg.kind === 'greedy') {
      caps = legal.filter(function (x) { var p = board[(x >> 9) & 511]; return ((x >> 18) === F_EP) || (p !== 0 && !(p & DEAD)); });
      if (cfg.kind === 'random') {
        pool = (caps.length && rand() < cfg.capture) ? caps : legal;
        return done(pool[(rand() * pool.length) | 0], 0, 0);
      }
      if (caps.length && rand() >= cfg.wander) {
        top = -1; pool = [];
        caps.forEach(function (x) {
          var p = board[(x >> 9) & 511], v = (x >> 18) === F_EP ? 1 : (p & PROMO) ? 1 : PTS[p & 7];
          if (v > top) { top = v; pool = [x]; } else if (v === top) pool.push(x);
        });
        return done(pool[(rand() * pool.length) | 0], 0, 0);
      }
      pool = legal.filter(function (x) { return (board[x & 511] & 7) !== K; });
      if (!pool.length) pool = legal;
      return done(pool[(rand() * pool.length) | 0], 0, 0);
    }
    if (cfg.blunder && rand() < cfg.blunder) return done(legal[(rand() * legal.length) | 0], 0, 0);

    if (!ttLo) {
      ttLo = new Int32Array(TTSIZE); ttHi = new Int32Array(TTSIZE); ttMv = new Int32Array(TTSIZE);
      ttVal = new Int32Array(TTSIZE); ttDepth = new Int8Array(TTSIZE); ttFlag = new Int8Array(TTSIZE);
      hist = new Int32Array(4 * SIZE * SIZE);
    } else { ttLo.fill(0); ttHi.fill(0); ttDepth.fill(0); hist.fill(0); }
    killers.fill(0);
    rootC = c; stopped = false; deadline = t0 + (cfg.ms || 1000); qLimit = cfg.q || 4;
    focusW = cfg.focus || 0;
    focusC = (focusW > 0 && cfg.human >= 0 && cfg.human < 4 && cfg.human !== c && alive[cfg.human]) ? cfg.human : -1;
    var noise = cfg.noise || 0, win = noise ? 2 * noise : 6, before = kingsAttackedBy(c);
    var list = legal.map(function (x) {
      var p = board[(x >> 9) & 511];
      return { m: x, score: (p && !(p & DEAD)) ? VAL[p & 7] : 0, cur: 0, bonus: 0 };
    });
    for (i = 0; i < list.length; i++) {
      mv = list[i]; m = mv.m; j = board[m & 511];
      make(m); mv.bonus = alive[c] ? 100 * bonusOf(c, j, m >> 18, before) : 0; undo();
    }
    list.sort(function (a, b) { return b.score - a.score; });
    var best = list[0], bestScore = 0, depthDone = 0, d, a, v, bv, iterBest;
    for (d = 1; d <= (cfg.depth || 1); d++) {
      extLimit = 2 * d; bv = -INF; iterBest = null;
      for (i = 0; i < list.length; i++) {
        mv = list[i];
        a = bv === -INF ? -INF : bv - win;
        make(mv.m);
        v = search(d - 1, a, INF, 1) + mv.bonus;
        undo();
        if (stopped) break;
        mv.cur = v;
        if (v > bv) { bv = v; iterBest = mv; }
      }
      if (stopped) {
        /* a deeper look that was cut short still counts if it found something better than the move it began with */
        if (iterBest && iterBest !== list[0] && i > 0) { best = iterBest; bestScore = bv; }
        break;
      }
      for (i = 0; i < list.length; i++) list[i].score = list[i].cur;
      list.sort(function (x, y) { return y.score - x.score; });
      best = list[0]; bestScore = best.score; depthDone = d;
      if (now() - t0 > (cfg.ms || 1000) * 0.45) break;
    }
    if (depthDone > 0 && (!stopped || best === list[0])) {
      /* the moves the last full look could not tell apart */
      pool = list.filter(function (x) { return x.score >= bestScore - win; });
      if (pool.length > 1 && depthDone > 1) {
        /* of these, the ones that have their gain in hand at once are kept: a mate or a piece that can be
           had now is not put off for one that can be had as well a round later. One move deep, in full. */
        stopped = false; deadline = now() + 150; top = -INF;
        for (i = 0; i < pool.length && !stopped; i++) {
          make(pool[i].m); pool[i].cur = search(0, -INF, INF, 1) + pool[i].bonus; undo();
          if (pool[i].cur > top) top = pool[i].cur;
        }
        if (!stopped) {
          top -= Math.max(win, 150);
          pool = pool.filter(function (x) { return x.cur >= top; });
        }
      }
      /* and among those, one at random within the level's spread */
      top = -INF; pick1 = best;
      for (i = 0; i < pool.length; i++) {
        v = pool[i].score + (noise ? (rand() * 2 - 1) * noise : rand() * win);
        if (v > top) { top = v; pick1 = pool[i]; }
      }
      best = pick1;
    }
    return done(best.m, bestScore, depthDone);
  }

  /* ---------- 6. For the tests ---------- */
  function perft(d) {
    var c = turn, base = (MAXPLY - 1 - d) * MAXMOVES, end, i, n = 0;
    if (aliveCount <= 1) return 1;
    end = gen(moveBuf, base, false);
    for (i = base; i < end; i++) {
      make(moveBuf[i]);
      if (!attacked(kingSq[c], c)) n += d <= 1 ? 1 : perft(d - 1);
      undo();
    }
    if (n === 0 && end >= base) {       /* nobody to move here: the player is out and the next one goes on */
      elimMake(c, attacked(kingSq[c], c) ? materOf(c) : c, 20);
      n = d <= 1 ? 1 : perft(d - 1);
      undo();
    }
    return n;
  }
  function scratch() {                  /* the same numbers worked out from nothing, to hold against the running ones */
    var lo = 0, hi = 0, m = [0, 0, 0, 0], ps = [0, 0, 0, 0], s, code, c, z, cnt = [0, 0, 0, 0];
    for (s = 0; s < SIZE; s++) if (VALID[s] && board[s]) {
      code = board[s]; c = (code >> 3) & 3; z = code * SIZE + s; lo ^= ZL[z]; hi ^= ZH[z]; cnt[c]++;
      if (!(code & DEAD)) { m[c] += VAL[code & 7]; ps[c] += PST[(c * 7 + (code & 7)) * SIZE + s]; }
    }
    for (c = 0; c < 4; c++) {
      z = c * 256 + (points[c] & 255); lo ^= ZPL[z]; hi ^= ZPH[z];
      if (epSq[c]) { z = c * SIZE + epSq[c]; lo ^= ZEL[z]; hi ^= ZEH[z]; }
    }
    lo ^= ZTL[turn] ^ ZCL[castle]; hi ^= ZTH[turn] ^ ZCH[castle];
    return { lo: lo, hi: hi, mat: m, pst: ps, count: cnt };
  }
  function place(spec) {                /* a position for a test: { pieces: [[colour, type, 'h1'], ...], turn, castle } */
    var s, c, i, e;
    for (s = 0; s < SIZE; s++) { board[s] = VALID[s] ? 0 : OFF; pidx[s] = 0; }
    hashLo = 0; hashHi = 0; castle = spec.castle || 0; turn = spec.turn || 0; half = 0; sp = 0; aliveCount = 0;
    for (c = 0; c < 4; c++) { pn[c] = 0; alive[c] = 0; points[c] = (spec.points || [0, 0, 0, 0])[c]; mat[c] = 0; pst[c] = 0; epSq[c] = 0; epPawn[c] = 0; kingSq[c] = 0; }
    for (i = 0; i < spec.pieces.length; i++) {
      e = spec.pieces[i]; c = e[0];
      put(parseSq(e[2]), e[1] | (c << 3) | (e[3] || 0));
      if (e[1] === K && !(e[3] & DEAD)) { alive[c] = 1; }
    }
    for (c = 0; c < 4; c++) { if (alive[c]) aliveCount++; hashLo ^= ZPL[c * 256 + (points[c] & 255)]; hashHi ^= ZPH[c * 256 + (points[c] & 255)]; }
    hashLo ^= ZTL[turn] ^ ZCL[castle]; hashHi ^= ZTH[turn] ^ ZCH[castle];
    over = false; overReason = ''; actions = []; reps = {};
    reps[hashHi + ':' + hashLo] = 1;
  }

  reset();
  return {
    reset: reset, legalMoves: legalMoves, play: play, resign: resign, claim: claim, canClaim: canClaim, stop: stop, act: act, replay: replay,
    think: think, standings: standings, perft: perft, scratch: scratch, place: place, inCheck: inCheck, attackers: attackers,
    setRandom: function (f) { rand = f; },
    board: function () { return board; },
    turn: function () { return turn; },
    alive: function (c) { return alive[c] === 1; },
    aliveCount: function () { return aliveCount; },
    points: function (c) { return points[c]; },
    kingSq: function (c) { return kingSq[c]; },
    over: function () { return over; },
    reason: function () { return overReason; },
    actions: function () { return actions.slice(); },
    half: function () { return half; },
    hash: function () { return hashHi + ':' + hashLo; },
    lists: function () { return [0, 1, 2, 3].map(function (c) { return Array.prototype.slice.call(pl[c], 0, pn[c]).join(','); }).join('|'); },
    state: function () { return { lo: hashLo, hi: hashHi, mat: [mat[0], mat[1], mat[2], mat[3]], pst: [pst[0], pst[1], pst[2], pst[3]], count: [pn[0], pn[1], pn[2], pn[3]], castle: castle, sp: sp,
      ep: [epSq[0], epSq[1], epSq[2], epSq[3]], epPawn: [epPawn[0], epPawn[1], epPawn[2], epPawn[3]] }; },
    evalFor: function (c) { var r = rootC, f = focusC, v; rootC = c; focusC = -1; v = evaluate(); rootC = r; focusC = f; return v; }
  };
}

function parseSq(name) { return sqOf(FILES.indexOf(name.charAt(0)), parseInt(name.slice(1), 10) - 1); }

return {
  create: create, LEVELS: LEVELS, COLORS: COLORS, VALID: VALID, PTS: PTS,
  P: P, N: N, B: B, R: R, Q: Q, K: K, DEAD: DEAD, PROMO: PROMO, OFF: OFF,
  F_DOUBLE: F_DOUBLE, F_EP: F_EP, F_CK: F_CK, F_CQ: F_CQ, F_PROMO: F_PROMO,
  sqOf: sqOf, fileOf: fileOf, rankOf: rankOf, sqName: sqName, parseSq: parseSq,
  from: function (m) { return m & 511; }, to: function (m) { return (m >> 9) & 511; }, flag: function (m) { return m >> 18; },
  move: function (from, to, flag) { return from | (to << 9) | ((flag || 0) << 18); }
};
});
