/* Menlo Chess: the page. The rules and the bots are engine.js; this file draws the board, takes the
   player's moves, asks the worker for the bots' and keeps the game in the browser. */
(function () {
'use strict';
var C = window.Chess4;
var PAGE = 1;
var STORE = 'menlo.chess.v1', STATS = 'menlo.chess.stats.v1', SVGNS = 'http://www.w3.org/2000/svg';
var NAMES = C.COLORS, LEVELS = C.LEVELS, DEAD = C.DEAD;
var NOTES = ['',
  'Moves at random and takes a piece now and then.',
  'Takes whatever it can and sees no danger.',
  'Looks one move ahead, when it looks at all.',
  'Looks one move ahead, often carelessly.',
  'Sees the next player\u2019s answer, with slips.',
  'Rarely gives a piece away; misses longer plans.',
  'Counts three moves ahead.',
  'Counts a full round ahead, every player\u2019s answer, with a slip now and then.',
  'A full round ahead, and steady.',
  'A full round ahead, steady, and all three play you first: your pieces before each other\u2019s.'];
var PLACES = ['', '1st', '2nd', '3rd', '4th'];

var E = C.create(), brain = null;
function $(id) { return document.getElementById(id); }
function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
var boardEl = $('board'), squaresEl = $('squares'), piecesEl = $('pieces'), platesEl = $('plates'), toastEl = $('toast');

var game = { level: 3, human: 0, assisted: false, recorded: false, started: false };
var view = { sq: {}, pc: {}, plates: [], sel: 0, from: {}, targets: {}, last: [null, null, null, null], hint: null, log: [], gainTimer: [0, 0, 0, 0] };
var run = { req: 0, worker: null, workerOk: true, busy: false, pending: null, timer: 0, lastMoveAt: 0, skip: false, outPlies: 0, input: false, thinking: -1, toastTimer: 0, sureTimer: 0 };

/* ---------- the board as the player sees it: their own side at the bottom ---------- */
function toView(sq) {
  var f = C.fileOf(sq), r = C.rankOf(sq), i, t;
  for (i = 0; i < game.human; i++) { t = f; f = 13 - r; r = t; }
  return { col: f, row: 13 - r };
}
function fromView(col, row) {
  var f = col, r = 13 - row, i, t;
  for (i = 0; i < game.human; i++) { t = f; f = r; r = 13 - t; }
  return C.sqOf(f, r);
}
function who(c) { return c === game.human ? 'You' : NAMES[c]; }
function is(c) { return c === game.human ? 'are' : 'is'; }

function buildBoard() {
  var row, col, sq, el, cls, name, lab, s, c, p, inn, nm, pts;
  squaresEl.textContent = ''; platesEl.textContent = ''; view.sq = {}; view.plates = [];
  for (row = 0; row < 14; row++) for (col = 0; col < 14; col++) {
    sq = fromView(col, row);
    if (!C.VALID[sq]) { squaresEl.appendChild(h('div', 'sq x')); continue; }
    cls = 'sq ' + (((col + row) & 1) ? 'd' : 'l');
    if ((row === 0 && col === 3) || (row === 3 && col === 0)) cls += ' tl';
    if ((row === 0 && col === 10) || (row === 3 && col === 13)) cls += ' tr';
    if ((row === 13 && col === 3) || (row === 10 && col === 0)) cls += ' bl';
    if ((row === 13 && col === 10) || (row === 10 && col === 13)) cls += ' br';
    el = h('div', cls); el._base = cls;
    name = C.sqName(sq);
    /* the names along the bottom and up the left, as the move list writes them */
    if (row === 13) { lab = h('span', 'lab f', (game.human & 1) ? name.slice(1) : name.charAt(0)); el.appendChild(lab); }
    if (col === 0) { lab = h('span', 'lab r', (game.human & 1) ? name.charAt(0) : name.slice(1)); el.appendChild(lab); }
    squaresEl.appendChild(el); view.sq[sq] = el;
  }
  for (s = 0; s < 4; s++) {
    c = (game.human + s) & 3;
    p = h('div', 'plate s' + s + ' c' + c); inn = h('div', 'in');
    nm = h('div', 'nm'); nm.appendChild(h('i')); nm.appendChild(h('span', '', who(c)));
    pts = h('div', 'pts'); pts.appendChild(h('span', '', '0')); pts.appendChild(h('small', '', ''));
    inn.appendChild(nm); inn.appendChild(pts); inn.appendChild(h('div', 'st', ''));
    p.appendChild(inn); platesEl.appendChild(p);
    view.plates[c] = { el: p, pts: pts.firstChild, gain: pts.lastChild, st: inn.lastChild };
  }
}

/* ---------- the pieces ---------- */
function place(el, sq) { var v = toView(sq); el.style.transform = 'translate(' + v.col * 100 + '%,' + v.row * 100 + '%)'; }
function dress(el, code) {
  el._code = code;
  el.className = 'pc c' + ((code >> 3) & 3) + ((code & DEAD) ? ' dead' : '');
  el.firstChild.firstChild.setAttribute('href', '#pc-' + (code & 7));
}
function addPiece(sq, code) {
  var el = h('div'), svg = document.createElementNS(SVGNS, 'svg'), use = document.createElementNS(SVGNS, 'use');
  svg.setAttribute('viewBox', '0 0 45 45'); svg.appendChild(use); el.appendChild(svg);
  dress(el, code); place(el, sq); piecesEl.appendChild(el); view.pc[sq] = el;
  return el;
}
function dropPiece(el) {
  el.classList.add('gone');
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
}
function still() {                       /* the next change is shown at once, not moved into place */
  boardEl.classList.add('still');
  void boardEl.offsetWidth;
  requestAnimationFrame(function () { requestAnimationFrame(function () { boardEl.classList.remove('still'); }); });
}
function drawPieces() {
  var b = E.board(), sq;
  piecesEl.textContent = ''; view.pc = {};
  for (sq = 0; sq < b.length; sq++) if (C.VALID[sq] && b[sq]) addPiece(sq, b[sq]);
}
/* the pieces on the page are brought into line with the board: whatever a move's own steps left over
   (a castled rook, a pawn become a queen, the grey of a player who is out) */
function reconcile() {
  var b = E.board(), sq, el, code, missing = [], spare = [], i, j, hit;
  for (sq = 0; sq < b.length; sq++) {
    if (!C.VALID[sq]) continue;
    code = b[sq]; el = view.pc[sq];
    if (el && code && ((el._code >> 3) & 3) === ((code >> 3) & 3)) { if (el._code !== code) dress(el, code); continue; }
    if (el) { spare.push(el); delete view.pc[sq]; }     /* a piece drawn where the board has none, or another player's */
    if (code) missing.push(sq);
  }
  for (i = 0; i < missing.length; i++) {
    sq = missing[i]; code = b[sq]; hit = -1;
    for (j = 0; j < spare.length; j++) if (spare[j] && (spare[j]._code & 31) === (code & 31)) { hit = j; break; }
    if (hit >= 0) { el = spare[hit]; spare[hit] = null; view.pc[sq] = el; dress(el, code); place(el, sq); }
    else addPiece(sq, code);
  }
  for (j = 0; j < spare.length; j++) if (spare[j]) dropPiece(spare[j]);
}

/* ---------- what happened, onto the page ---------- */
function toast(text) {
  toastEl.textContent = text; toastEl.hidden = false;
  clearTimeout(run.toastTimer);
  run.toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
}
function noteOf(ev) {
  if (ev.t === 'mate') return who(ev.c) + ' ' + is(ev.c) + ' checkmated' + (ev.by >= 0 ? ' \u00b7 ' + who(ev.by) + ' +20' : '');
  if (ev.t === 'stale') return who(ev.c) + ' ' + (ev.c === game.human ? 'have' : 'has') + ' no move and ' + is(ev.c) + ' out \u00b7 +20';
  if (ev.t === 'resign') return who(ev.c) + ' resigned';
  if (ev.t === 'kingcap') return who(ev.by) + ' took ' + (ev.c === game.human ? 'your' : NAMES[ev.c] + '\u2019s') + ' king \u00b7 +20';
  if (ev.t === 'over') return ({
    last: 'One player left: the game is over',
    bare: 'Bare kings: a draw, +10 each',
    repetition: 'The same position three times: a draw, +10 each',
    fifty: 'Fifty moves each with nothing taken: a draw, +10 each',
    claim: 'The leader claimed the win',
    stopped: 'Stopped here and read by the points'
  })[ev.reason] || 'The game is over';
  return '';
}
function flashGain(c, gain) {
  var p = view.plates[c]; if (!p) return;
  p.gain.textContent = '+' + gain; p.gain.classList.add('on');
  clearTimeout(view.gainTimer[c]);
  view.gainTimer[c] = setTimeout(function () { p.gain.classList.remove('on'); }, 1800);
}
function apply(evs, silent) {
  var i, ev, el, victim;
  if (!evs) return;
  for (i = 0; i < evs.length; i++) {
    ev = evs[i]; view.log.push(ev);
    if (ev.t === 'move') {
      if (!silent) {
        if (ev.cap) { victim = view.pc[ev.capSq]; if (victim) { dropPiece(victim); delete view.pc[ev.capSq]; } }
        el = view.pc[ev.from];
        if (el) { delete view.pc[ev.from]; view.pc[ev.to] = el; place(el, ev.to); }
        if (ev.gain) flashGain(ev.c, ev.gain);
      }
      view.last[ev.c] = { from: ev.from, to: ev.to };
    } else if (!silent && ev.t !== 'over') toast(noteOf(ev));
  }
  view.hint = null;
  if (!silent) reconcile();
  run.lastMoveAt = Date.now();
}

function paintSquares() {
  var sq, el, cls, c, l, k, code;
  var mark = {};
  for (c = 0; c < 4; c++) { l = view.last[c]; if (l) { mark[l.from] = (mark[l.from] || '') + ' m' + c; mark[l.to] = ' m' + c; } }
  if (!E.over()) for (c = 0; c < 4; c++) if (E.inCheck(c)) { k = E.kingSq(c); mark[k] = (mark[k] || '') + ' chk'; }
  if (view.hint) { mark[view.hint.from] = (mark[view.hint.from] || '') + ' hint'; mark[view.hint.to] = (mark[view.hint.to] || '') + ' hint'; }
  if (view.sel) {
    mark[view.sel] = (mark[view.sel] || '') + ' sel';
    for (k in view.targets) { code = E.board()[k]; mark[k] = (mark[k] || '') + (code || C.flag(view.targets[k]) === C.F_EP ? ' tk' : ' go'); }
  }
  for (sq in view.sq) { el = view.sq[sq]; cls = el._base + (mark[sq] || ''); if (el.className !== cls) el.className = cls; }
}
function paintPlates() {
  var c, p, over = E.over(), st = over ? E.standings() : null, txt, i;
  for (c = 0; c < 4; c++) {
    p = view.plates[c]; if (!p) continue;
    p.pts.textContent = E.points(c);
    p.el.classList.toggle('turn', !over && E.turn() === c && E.alive(c));
    p.el.classList.toggle('out', !E.alive(c));
    p.el.classList.toggle('think', run.thinking === c);
    txt = '';
    if (over) { for (i = 0; i < 4; i++) if (st[i].c === c) txt = PLACES[st[i].place]; }
    else if (!E.alive(c)) txt = 'out';
    else if (run.thinking === c) txt = 'thinking';
    else if (E.inCheck(c)) txt = 'in check';
    else if (E.turn() === c && c === game.human) txt = 'your move';
    p.st.textContent = txt;
  }
}
function myPlace() { var st = E.standings(), i; for (i = 0; i < 4; i++) if (st[i].c === game.human) return st[i].place; return 4; }
function paintStatus() {
  var over = E.over(), me = game.human, t = E.turn(), head, hint = '';
  $('status-eyebrow').textContent = 'Level ' + game.level + ' \u00b7 ' + LEVELS[game.level].name + (game.assisted ? ' \u00b7 not counted' : '');
  $('level-label').textContent = 'Level ' + game.level;
  if (!game.started) { head = 'Four-player chess'; hint = 'Pick a level and start.'; }
  else if (over) { head = 'You finished ' + PLACES[myPlace()]; hint = noteOf({ t: 'over', reason: E.reason() }) + '.'; }
  else if (!E.alive(me)) { head = 'You are out'; hint = 'The others play on: your ' + E.points(me) + ' points still count.'; }
  else if (t === me) {
    head = 'Your move';
    hint = E.inCheck(me) ? 'You are in check.' : E.canClaim(me) ? 'Two left and a lead of 21 or more: you may claim the win.' : game.assisted ? 'A take-back or a hint was used, so this game is not counted.' : '';
  } else { head = NAMES[t] + ' to move'; hint = E.inCheck(me) ? 'You are in check.' : ''; }
  $('status-line').textContent = head; $('status-hint').textContent = hint;
  $('btn-undo').disabled = !game.started || !view.log.some(function (e) { return e.c === me && (e.t === 'move' || e.t === 'resign'); });
  $('btn-hint').disabled = !run.input;
  $('btn-resign').disabled = !game.started || over || !E.alive(me);
  $('btn-claim').hidden = !(run.input && E.canClaim(me));
  $('btn-skip').hidden = !(game.started && !over && !E.alive(me) && !run.skip);
  boardEl.classList.toggle('mine', run.input);
}
function paintMoves() {
  var box = $('moves'), rows = [], cur = null, i, ev, row, cell, n = 0, j, stick;
  for (i = 0; i < view.log.length; i++) {
    ev = view.log[i];
    if (ev.t === 'move') {
      if (!cur || ev.c <= cur.lastC) { cur = { n: ++n, cells: [null, null, null, null], notes: [], lastC: -1 }; rows.push(cur); }
      cur.cells[ev.c] = ev; cur.lastC = ev.c;
    } else {
      if (!cur) { cur = { n: ++n, cells: [null, null, null, null], notes: [], lastC: -1 }; rows.push(cur); }
      cur.notes.push(noteOf(ev));
    }
  }
  stick = box.scrollTop + box.clientHeight >= box.scrollHeight - 30;
  box.textContent = '';
  if (!rows.length) { box.appendChild(h('p', 'none', 'No moves yet. Red moves first.')); return; }
  for (i = 0; i < rows.length; i++) {
    row = h('div', 'mrow'); row.appendChild(h('span', 'n', rows[i].n + '.'));
    for (j = 0; j < 4; j++) {
      ev = rows[i].cells[j]; cell = h('span', 'c' + j, ev ? ev.san : '');
      if (ev && ev.gain) cell.appendChild(h('b', '', '+' + ev.gain));
      row.appendChild(cell);
    }
    box.appendChild(row);
    for (j = 0; j < rows[i].notes.length; j++) box.appendChild(h('div', 'mnote', rows[i].notes[j]));
  }
  if (stick) box.scrollTop = box.scrollHeight;
}
function paint() { paintSquares(); paintPlates(); paintStatus(); paintMoves(); }

/* ---------- kept in this browser ---------- */
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ v: 1, level: game.level, human: game.human, assisted: game.assisted, recorded: game.recorded, actions: E.actions() })); } catch (e) { /* a full or closed store: the game goes on unsaved */ }
}
function stats() {
  var s = null;
  try { s = JSON.parse(localStorage.getItem(STATS) || 'null'); } catch (e) { s = null; }
  return (s && typeof s === 'object') ? s : {};
}
function record(place) {
  var s = stats(), k = String(game.level), e = s[k] && s[k].places && s[k].places.length === 4 ? s[k] : { games: 0, places: [0, 0, 0, 0] };
  e.games++; e.places[place - 1]++; s[k] = e;
  try { localStorage.setItem(STATS, JSON.stringify(s)); } catch (err) { /* as above */ }
}
function recordLine(level) {
  var e = stats()[String(level)];
  if (!e || !e.games) return 'No game finished at this level yet.';
  return 'Your record here: ' + e.places[0] + ' first in ' + e.games + (e.games === 1 ? ' game' : ' games') + ' (2nd ' + e.places[1] + ', 3rd ' + e.places[2] + ', 4th ' + e.places[3] + ').';
}

/* ---------- the bots' thinking: in the worker, or on the page where there is none ---------- */
function onWorkerMessage(e) {
  var d = e.data, p = run.pending;
  run.busy = false;
  if (!p || d.id !== p.id) return;
  run.pending = null;
  if (d.error) return;
  p.cb(d.move);
}
function thinkHere(p) {
  setTimeout(function () {
    var r;
    if (run.pending !== p) return;
    if (!brain) brain = C.create();
    run.pending = null;
    if (!brain.replay(p.actions)) return;
    r = brain.think(p.cfg);
    p.cb(r.move);
  }, 30);
}
function ask(cfg, cb) {
  var p = { id: ++run.req, cfg: cfg, cb: cb, actions: E.actions() };
  run.pending = p;
  if (run.workerOk && !run.worker) {
    try {
      run.worker = new Worker('worker.js?v=' + PAGE);
      run.worker.onmessage = onWorkerMessage;
      run.worker.onerror = function () {
        var q = run.pending;
        run.workerOk = false; run.busy = false;
        try { run.worker.terminate(); } catch (err) { /* nothing to stop */ }
        run.worker = null;
        if (q) thinkHere(q);
      };
    } catch (err) { run.workerOk = false; run.worker = null; }
  }
  if (run.worker) { run.busy = true; run.worker.postMessage({ id: p.id, cfg: cfg, actions: p.actions }); }
  else thinkHere(p);
}
function hush() {                        /* nobody is to answer what was asked before */
  run.req++; run.pending = null; run.thinking = -1;
  clearTimeout(run.timer);
  if (run.worker && run.busy) { try { run.worker.terminate(); } catch (e) { /* nothing to stop */ } run.worker = null; run.busy = false; }
}
function botCfg() {
  var cfg = {}, base = LEVELS[game.level], k;
  for (k in base) cfg[k] = base[k];
  cfg.human = game.human;                /* the top level plays the player first */
  if (!E.alive(game.human) && cfg.ms) cfg.ms = Math.min(cfg.ms, run.skip ? 50 : 350);
  return cfg;
}

/* ---------- whose turn it is, and what follows ---------- */
function closeInput() { run.input = false; view.sel = 0; view.targets = {}; view.from = {}; }
function openInput() {
  var legal = E.legalMoves(), i, f;
  view.from = {}; view.sel = 0; view.targets = {};
  for (i = 0; i < legal.length; i++) { f = C.from(legal[i]); (view.from[f] = view.from[f] || []).push(legal[i]); }
  run.input = true;
}
function next() {
  var c, id, pace;
  clearTimeout(run.timer);
  if (!game.started) { paint(); return; }
  if (E.over()) { closeInput(); run.thinking = -1; if (run.skip) { still(); drawPieces(); } paint(); finished(); return; }
  c = E.turn();
  if (c === game.human) { run.thinking = -1; openInput(); paint(); return; }
  closeInput();
  if (!E.alive(game.human)) {
    if (E.canClaim(c)) { apply(E.claim(c), run.skip); save(); next(); return; }
    if (++run.outPlies > 400) { apply(E.stop(), run.skip); save(); next(); return; }
  }
  run.thinking = c; paint();
  pace = run.skip ? 0 : E.alive(game.human) ? 420 : 160;
  ask(botCfg(), function (move) {
    id = run.req;
    run.timer = setTimeout(function () {
      if (id !== run.req || E.over() || E.turn() !== c) return;
      run.thinking = -1;
      apply(E.play(move), run.skip);
      save(); next();
    }, Math.max(0, pace - (Date.now() - run.lastMoveAt)));
  });
}
function finished() {
  if (!game.recorded) {
    game.recorded = true;
    if (!game.assisted) record(myPlace());
    save();
  }
  run.skip = false;
  setTimeout(openOver, 700);
}

/* ---------- the player's hand ---------- */
function onSquare(sq) {
  var code, m, list, i;
  if (!run.input) return;
  if (view.sel && view.targets[sq] !== undefined) {
    m = view.targets[sq];
    hush(); closeInput();
    apply(E.play(m)); save(); next();
    return;
  }
  code = E.board()[sq]; list = view.from[sq];
  if (code && !(code & DEAD) && ((code >> 3) & 3) === game.human && list && sq !== view.sel) {
    view.sel = sq; view.targets = {};
    for (i = 0; i < list.length; i++) view.targets[C.to(list[i])] = list[i];
  } else { view.sel = 0; view.targets = {}; }
  paintSquares();
}
boardEl.addEventListener('click', function (ev) {
  var r = boardEl.getBoundingClientRect(), col = Math.floor((ev.clientX - r.left) / r.width * 14), row = Math.floor((ev.clientY - r.top) / r.height * 14), sq;
  if (col < 0 || col > 13 || row < 0 || row > 13) return;
  sq = fromView(col, row);
  if (C.VALID[sq]) onSquare(sq);
});

function start(level, human) {
  hush();
  E.reset();
  game = { level: level, human: human, assisted: false, recorded: false, started: true };
  view.last = [null, null, null, null]; view.log = []; view.hint = null; run.skip = false; run.outPlies = 0;
  closeInput(); still(); buildBoard(); drawPieces(); save(); next();
}
function restore() {
  var d = null, evs;
  try { d = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { d = null; }
  if (!d || d.v !== 1 || !(d.level >= 1 && d.level <= 10) || !(d.human >= 0 && d.human <= 3) || !Array.isArray(d.actions)) return false;
  evs = E.replay(d.actions);
  if (!evs) { E.reset(); return false; }
  game = { level: d.level | 0, human: d.human | 0, assisted: !!d.assisted, recorded: !!d.recorded, started: true };
  view.last = [null, null, null, null]; view.log = []; run.outPlies = 0;
  buildBoard(); apply(evs, true); still(); drawPieces();
  return true;
}
function takeBack() {
  var acts = E.actions(), t = C.create(), i, cut = -1, evs;
  for (i = 0; i < acts.length; i++) {
    if ((acts[i] >= 0 && t.turn() === game.human) || acts[i] === -1 - game.human) cut = i;
    if (!t.act(acts[i])) break;
  }
  if (cut < 0) return;
  hush();
  evs = E.replay(acts.slice(0, cut));
  if (!evs) return;
  game.assisted = true; game.recorded = false;
  view.last = [null, null, null, null]; view.log = []; run.skip = false; run.outPlies = 0;
  closeSheet(); closeInput(); apply(evs, true); still(); drawPieces(); save(); next();
}
function hint() {
  if (!run.input) return;
  game.assisted = true; save();
  $('btn-hint').disabled = true; $('status-hint').textContent = 'Looking for a move\u2026';
  var cfg = {}, k, turnAt = E.actions().length;
  for (k in LEVELS[9]) cfg[k] = LEVELS[9][k];
  cfg.noise = 0; cfg.ms = 1500;
  ask(cfg, function (move) {
    if (!run.input || E.actions().length !== turnAt) return;
    view.hint = { from: C.from(move), to: C.to(move) };
    view.sel = 0; view.targets = {};
    paint();
  });
}
function resign() {
  var b = $('btn-resign');
  if (!b.classList.contains('sure')) {
    b.classList.add('sure'); b.textContent = 'Sure?';
    clearTimeout(run.sureTimer);
    run.sureTimer = setTimeout(function () { b.classList.remove('sure'); b.textContent = 'Resign'; }, 3000);
    return;
  }
  clearTimeout(run.sureTimer); b.classList.remove('sure'); b.textContent = 'Resign';
  if (E.over() || !E.alive(game.human)) return;
  hush(); closeInput();
  apply(E.resign(game.human)); save(); next();
}
$('btn-undo').addEventListener('click', takeBack);
$('btn-hint').addEventListener('click', hint);
$('btn-resign').addEventListener('click', resign);
$('btn-claim').addEventListener('click', function () { if (run.input && E.canClaim(game.human)) { hush(); closeInput(); apply(E.claim(game.human)); save(); next(); } });
$('btn-skip').addEventListener('click', function () { run.skip = true; hush(); next(); });

/* ---------- the sheet ---------- */
var veil = $('veil'), sheet = $('sheet'), pickLevel = 3, pickSeat = 0;
function closeSheet() { veil.hidden = true; sheet.textContent = ''; }
function openNew() {
  var i, grid, b, note, seats, row, s, labels = ['Red', 'Blue', 'Yellow', 'Green', 'Any'];
  pickLevel = game.level; pickSeat = pickSeat === 4 ? 4 : game.human;
  sheet.textContent = '';
  s = h('h2'); s.appendChild(document.createTextNode('New ')); s.appendChild(h('b', '', 'game')); sheet.appendChild(s);
  sheet.appendChild(h('p', 'lead', 'You against three bots of the same level. The most points wins.'));
  sheet.appendChild(h('p', 'eyebrow', 'Level'));
  grid = h('div', 'levels'); note = h('p', 'lvnote');
  function showLevel() {
    var k;
    for (k = 0; k < grid.children.length; k++) grid.children[k].classList.toggle('on', k + 1 === pickLevel);
    note.textContent = '';
    note.appendChild(h('b', '', LEVELS[pickLevel].name + '. ')); note.appendChild(document.createTextNode(NOTES[pickLevel] + ' ' + recordLine(pickLevel)));
  }
  for (i = 1; i <= 10; i++) {
    b = h('button', 'lv'); b.type = 'button'; b.appendChild(h('b', '', String(i))); b.appendChild(h('i', '', LEVELS[i].name));
    b.addEventListener('click', (function (n) { return function () { pickLevel = n; showLevel(); }; })(i));
    grid.appendChild(b);
  }
  sheet.appendChild(grid); sheet.appendChild(note);
  sheet.appendChild(h('p', 'eyebrow', 'You play'));
  seats = h('div', 'seats');
  function showSeat() { var k; for (k = 0; k < seats.children.length; k++) seats.children[k].classList.toggle('on', k === pickSeat); }
  for (i = 0; i < 5; i++) {
    b = h('button', 'seat c' + i); b.type = 'button'; if (i < 4) b.appendChild(h('i')); b.appendChild(h('span', '', labels[i]));
    b.addEventListener('click', (function (n) { return function () { pickSeat = n; showSeat(); }; })(i));
    seats.appendChild(b);
  }
  sheet.appendChild(seats);
  sheet.appendChild(h('p', 'hint', 'Red moves first, then Blue, Yellow and Green. Your side is always at the bottom.'));
  row = h('div', 'row');
  if (game.started) { b = h('button', 'btn', 'Back'); b.type = 'button'; b.addEventListener('click', closeSheet); row.appendChild(b); }
  b = h('button', 'btn gold', 'Start'); b.type = 'button';
  b.addEventListener('click', function () { closeSheet(); start(pickLevel, pickSeat === 4 ? Math.floor(Math.random() * 4) : pickSeat); });
  row.appendChild(b); sheet.appendChild(row);
  showLevel(); showSeat();
  veil.hidden = false;
}
function openOver() {
  var st, i, e, list, r, w, row, b, place, s;
  if (!E.over() || !game.started) return;
  st = E.standings(); place = myPlace();
  sheet.textContent = '';
  s = h('h2'); s.appendChild(document.createTextNode('You finished ')); s.appendChild(h('b', '', PLACES[place])); sheet.appendChild(s);
  sheet.appendChild(h('p', 'lead', noteOf({ t: 'over', reason: E.reason() }) + '. Level ' + game.level + ', ' + LEVELS[game.level].name + '.' + (game.assisted ? ' Not counted: a take-back or a hint was used.' : '')));
  list = h('div', 'final');
  for (i = 0; i < 4; i++) {
    e = st[i]; r = h('div', 'frow c' + e.c + (e.c === game.human ? ' me' : ''));
    r.appendChild(h('span', 'pl', String(e.place)));
    w = h('span', 'who'); w.appendChild(h('i')); w.appendChild(h('span', '', who(e.c) + (e.c === game.human ? ' (' + NAMES[e.c] + ')' : ''))); r.appendChild(w);
    r.appendChild(h('span', 'p', String(e.pts)));
    list.appendChild(r);
  }
  sheet.appendChild(list);
  sheet.appendChild(h('p', 'hint', recordLine(game.level)));
  row = h('div', 'row');
  b = h('button', 'btn', 'Look at the board'); b.type = 'button'; b.addEventListener('click', closeSheet); row.appendChild(b);
  b = h('button', 'btn', 'Change level'); b.type = 'button'; b.addEventListener('click', openNew); row.appendChild(b);
  b = h('button', 'btn gold', 'Play again'); b.type = 'button'; b.addEventListener('click', function () { closeSheet(); start(game.level, game.human); }); row.appendChild(b);
  sheet.appendChild(row);
  veil.hidden = false;
}
$('btn-new').addEventListener('click', openNew);
$('btn-level').addEventListener('click', openNew);
veil.addEventListener('click', function (ev) { if (ev.target === veil && game.started) closeSheet(); });
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !veil.hidden && game.started) closeSheet(); });

/* ---------- start ---------- */
$('foot').textContent = 'page ' + PAGE + ' \u00b7 the game and your record are kept in this browser';
if (restore()) next();
else { buildBoard(); still(); drawPieces(); paint(); openNew(); }

/* for the checks that drive the page from outside */
window.MenloChess = { engine: E, game: function () { return game; }, run: run, toView: toView, start: start, page: PAGE };
})();
