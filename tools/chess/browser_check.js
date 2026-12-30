/* Menlo Chess: the page itself, driven in a real browser.
   node tools/chess/browser_check.js [quick]

   Serves chess/ on this computer under the tightest content policy and plays it the way a hand would:
   by clicks on the board. After every move the pieces drawn are compared with the board the rules hold.
   Covered: a first visit, a move, the bots' answers, a reload, a take-back, a hint, castling, en passant
   and a pawn turning into a queen, each seat, a whole game to its end and into the record, resigning
   and skipping to the end, a browser that refuses the worker, a store with rubbish in it, a phone's
   width, and that the page asks nobody but its own folder for anything.
   "quick" leaves out the whole game. Needs the playwright package and its Chromium. */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./serve.js');
const C = require(path.join(__dirname, '..', '..', 'chess', 'engine.js'));
const QUICK = process.argv[2] === 'quick';
const PORT = 8793, BASE = 'http://127.0.0.1:' + PORT + '/chess/';
let checks = 0; const failed = [];
function ok(cond, what) { checks++; if (!cond) { failed.push(what); console.log('  FAILED: ' + what); } }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* a game played at random up to a position where Red may make a move of the wanted kind */
function fixture(want) {
  for (let seed = 1; seed < 6000; seed++) {
    const E = C.create(), rnd = rng(seed * 7919);
    for (let plies = 0; !E.over() && plies < 420; plies++) {
      const legal = E.legalMoves();
      if (E.turn() === 0) { const hit = legal.find(m => want.indexOf(C.flag(m)) >= 0); if (hit !== undefined) return { actions: E.actions(), move: hit }; }
      E.play(legal[Math.floor(rnd() * legal.length)]);
    }
  }
  return null;
}

/* ---- run inside the page ---- */
function pageCompare() {
  const C4 = window.Chess4, M = window.MenloChess, E = M.engine, b = E.board(), want = {}, got = {}, bad = [];
  for (let sq = 0; sq < b.length; sq++) if (C4.VALID[sq] && b[sq]) { const v = M.toView(sq); want[v.col + ',' + v.row] = ((b[sq] >> 3) & 3) + ':' + (b[sq] & 7) + ((b[sq] & C4.DEAD) ? ':dead' : ''); }
  document.querySelectorAll('#pieces .pc:not(.gone)').forEach(el => {
    const m = /translate\(([-\d.]+)%,\s*([-\d.]+)%\)/.exec(el.style.transform || '');
    if (!m) { bad.push('a piece with no place'); return; }
    const key = Math.round(m[1] / 100) + ',' + Math.round(m[2] / 100);
    const val = /\bc(\d)\b/.exec(el.className)[1] + ':' + el.querySelector('use').getAttribute('href').slice(4) + (el.classList.contains('dead') ? ':dead' : '');
    if (got[key]) bad.push('two pieces drawn on ' + key); got[key] = val;
  });
  Object.keys(want).forEach(k => { if (got[k] !== want[k]) bad.push(k + ': drawn ' + got[k] + ', held ' + want[k]); });
  Object.keys(got).forEach(k => { if (!want[k]) bad.push(k + ': drawn ' + got[k] + ', held nothing'); });
  const plates = document.querySelectorAll('#plates .plate');
  for (let s = 0; s < 4; s++) {
    const c = (M.game().human + s) & 3, el = plates[s];
    if (!el || !el.classList.contains('c' + c)) bad.push('plate ' + s + ' is not player ' + c);
    else if (el.querySelector('.pts span').textContent !== String(E.points(c))) bad.push('player ' + c + ' shows ' + el.querySelector('.pts span').textContent + ' points, has ' + E.points(c));
  }
  return bad;
}
function pageCentre(sq) {
  const v = window.MenloChess.toView(sq), r = document.getElementById('board').getBoundingClientRect();
  return { x: r.left + (v.col + 0.5) * r.width / 14, y: r.top + (v.row + 0.5) * r.height / 14 };
}
function pageThink(level) {
  const C4 = window.Chess4, B = C4.create();
  B.replay(window.MenloChess.engine.actions());
  const cfg = Object.assign({}, C4.LEVELS[level], { blunder: 0, ms: 400 });
  return B.think(cfg).move;
}

async function open(browser, opts) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 860 }, deviceScaleFactor: 1, hasTouch: !!opts.touch });
  const page = await ctx.newPage(), log = { errors: [], urls: [] };
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.errors.push(m.text()); });
  page.on('pageerror', e => log.errors.push('page error: ' + e.message));
  page.on('request', r => log.urls.push(r.url()));
  if (opts.noWorker) await page.route('**/worker.js*', r => r.abort());
  if (opts.store) await page.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); } }, opts.store);
  await page.goto(opts.url || BASE);
  await page.waitForFunction(() => !!window.MenloChess);
  return { ctx, page, log };
}
async function clickSq(page, sq) { const p = await page.evaluate(pageCentre, sq); await page.mouse.click(p.x, p.y); }
async function move(page, m) { await clickSq(page, C.from(m)); await clickSq(page, C.to(m)); }
async function myTurn(page, ms) { await page.waitForFunction(() => window.MenloChess.run.input || window.MenloChess.engine.over() || !window.MenloChess.engine.alive(window.MenloChess.game().human), null, { timeout: ms || 30000 }); }
async function compare(page, what) { const bad = await page.evaluate(pageCompare); ok(bad.length === 0, what + ': the pieces drawn are the pieces held' + (bad.length ? ' (' + bad.slice(0, 3).join('; ') + ')' : '')); }
async function newGame(page, level, seat) {
  if (await page.evaluate(() => document.getElementById('veil').hidden)) await page.click('#btn-new');
  await page.click('.lv:nth-child(' + level + ')');
  await page.click('.seat:nth-child(' + (seat + 1) + ')');
  await page.click('.sheet .btn.gold');
}
function clean(log, what) {
  ok(log.errors.length === 0, what + ': nothing in the console' + (log.errors.length ? ' (' + log.errors.slice(0, 2).join(' | ') + ')' : ''));
  const away = log.urls.filter(u => u.indexOf('http://127.0.0.1:' + PORT + '/chess') !== 0 && u.indexOf('data:') !== 0);
  ok(away.length === 0, what + ': the page asked only its own folder' + (away.length ? ' (' + away[0] + ')' : ''));
}

(async () => {
  const server = await serve(PORT, true), browser = await chromium.launch();
  let s, page, v;

  console.log('first visit, a move, the answers, a reload, a take-back, a hint');
  s = await open(browser, { url: 'http://127.0.0.1:' + PORT + '/chess' }); page = s.page;
  ok(page.url() === BASE, '/chess leads to /chess/');
  ok(await page.evaluate(() => !document.getElementById('veil').hidden && document.querySelectorAll('.lv').length === 10), 'a first visit opens on the ten levels');
  ok(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('italic 800 20px "Barlow Semi Condensed"') && document.fonts.check('500 14px Inter'))), 'the page\u2019s own fonts are in use');
  await newGame(page, 2, 0);
  await myTurn(page);
  ok(await page.evaluate(() => document.querySelectorAll('#pieces .pc').length) === 64, 'sixty-four pieces at the start');
  await compare(page, 'start');
  await clickSq(page, C.parseSq('h2'));
  ok(await page.evaluate(() => document.querySelectorAll('.sq.go').length) === 2, 'the h-pawn shows its two squares');
  await clickSq(page, C.parseSq('h9'));
  ok(await page.evaluate(() => document.querySelectorAll('.sq.go,.sq.sel').length) === 0, 'a click elsewhere lets the piece go');
  await move(page, C.move(C.parseSq('h2'), C.parseSq('h4'), C.F_DOUBLE));
  await compare(page, 'after h2-h4');
  await myTurn(page);
  ok(await page.evaluate(() => window.MenloChess.engine.actions().length) === 4, 'the three bots answered');
  ok(await page.evaluate(() => document.querySelectorAll('#moves .mrow').length === 1 && document.querySelector('#moves .mrow .c0').textContent === 'h2-h4'), 'the round is written down');
  await compare(page, 'after one round');
  v = await page.evaluate(() => JSON.stringify(window.MenloChess.engine.actions()));
  await page.reload(); await page.waitForFunction(() => !!window.MenloChess); await myTurn(page);
  ok(await page.evaluate(() => JSON.stringify(window.MenloChess.engine.actions())) === v && await page.evaluate(() => document.getElementById('veil').hidden), 'a reload brings the same game back');
  await compare(page, 'after the reload');
  await page.click('#btn-undo'); await myTurn(page);
  ok(await page.evaluate(() => window.MenloChess.engine.actions().length === 0 && window.MenloChess.game().assisted), 'a take-back returns to before the move and marks the game not counted');
  ok(/not counted/.test(await page.textContent('#status-eyebrow')), 'the page says so');
  await compare(page, 'after the take-back');
  await page.click('#btn-hint');
  await page.waitForFunction(() => document.querySelectorAll('.sq.hint').length === 2, null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => document.querySelectorAll('.sq.hint').length) === 2, 'a hint marks a move');
  clean(s.log, 'first visit');
  await s.ctx.close();

  console.log('castling, en passant, a pawn become a queen');
  for (const [name, flags] of [['castling', [C.F_CK, C.F_CQ]], ['en passant', [C.F_EP]], ['a new queen', [C.F_PROMO]]]) {
    const fx = fixture(flags);
    ok(!!fx, name + ': a game that comes to it was found');
    if (!fx) continue;
    s = await open(browser, { store: { 'menlo.chess.v1': JSON.stringify({ v: 1, level: 1, human: 0, assisted: false, recorded: false, actions: fx.actions }) } }); page = s.page;
    await myTurn(page);
    ok(await page.evaluate(() => window.MenloChess.run.input), name + ': the kept game opens on your move');
    await compare(page, name + ', before');
    await move(page, fx.move);
    ok(await page.evaluate(n => window.MenloChess.engine.actions().length > n, fx.actions.length), name + ': the move was made by two clicks');
    await compare(page, name + ', after');
    await page.waitForTimeout(700);
    await compare(page, name + ', a little later');
    clean(s.log, name);
    await s.ctx.close();
  }

  console.log('each seat');
  for (let seat = 1; seat <= 4; seat++) {
    s = await open(browser, {}); page = s.page;
    await newGame(page, 3, seat);
    await myTurn(page);
    v = await page.evaluate(() => {
      const M = window.MenloChess, h = M.game().human, E = M.engine, C4 = window.Chess4, b = E.board(); let low = true, n = 0;
      for (let sq = 0; sq < b.length; sq++) if (C4.VALID[sq] && b[sq] && ((b[sq] >> 3) & 3) === h) { n++; if (M.toView(sq).row < 9) low = false; }
      return { h: h, low: low, n: n, turn: E.turn(), played: E.actions().length, you: document.querySelector('.plate.s0 .nm span').textContent };
    });
    ok(v.turn === v.h && v.played === v.h, 'seat ' + seat + ': the players before you moved first');
    ok(v.low && v.you === 'You', 'seat ' + seat + ': your side is at the bottom');
    if (seat < 4) ok(v.h === seat, 'seat ' + seat + ': the colour asked for');
    await move(page, await page.evaluate(pageThink, 5));
    await compare(page, 'seat ' + seat + ', after your move');
    await myTurn(page);
    ok(await page.evaluate(() => window.MenloChess.engine.actions().length) === v.played + 4, 'seat ' + seat + ': a full round went by');
    await compare(page, 'seat ' + seat + ', after the round');
    clean(s.log, 'seat ' + seat);
    await s.ctx.close();
  }

  console.log('the top level');
  s = await open(browser, {}); page = s.page;
  await newGame(page, 10, 2); await myTurn(page, 60000);
  await move(page, await page.evaluate(pageThink, 5)); await myTurn(page, 60000);
  v = await page.evaluate(() => ({ n: window.MenloChess.engine.actions().length, level: window.MenloChess.game().level, label: document.getElementById('level-label').textContent, worker: window.MenloChess.run.workerOk }));
  ok(v.n === 6 && v.level === 10 && v.label === 'Level 10' && v.worker, 'level 10 as Yellow: two bots before you, a full round after, in the worker');
  await compare(page, 'level 10');
  clean(s.log, 'level 10');
  await s.ctx.close();

  console.log('resigning and skipping to the end');
  s = await open(browser, {}); page = s.page;
  await newGame(page, 3, 0); await myTurn(page);
  await move(page, await page.evaluate(pageThink, 5)); await myTurn(page);
  await page.click('#btn-resign');
  ok(await page.textContent('#btn-resign') === 'Sure?' && await page.evaluate(() => window.MenloChess.engine.alive(0)), 'resigning asks once more');
  await page.click('#btn-resign');
  ok(await page.evaluate(() => !window.MenloChess.engine.alive(0)), 'the second press resigns');
  await compare(page, 'after resigning');
  await page.waitForSelector('#btn-skip:not([hidden])');
  await page.click('#btn-skip');
  await page.waitForFunction(() => window.MenloChess.engine.over() && !document.getElementById('veil').hidden, null, { timeout: 120000 });
  ok(/You finished/.test(await page.textContent('.sheet h2')), 'the game runs to its end and the result is shown');
  await compare(page, 'at the end');
  v = await page.evaluate(() => JSON.parse(localStorage.getItem('menlo.chess.stats.v1') || '{}'));
  ok(v['3'] && v['3'].games === 1 && v['3'].places.reduce((a, b) => a + b, 0) === 1, 'the game went into the record for its level');
  await page.reload(); await page.waitForFunction(() => !!window.MenloChess); await page.waitForTimeout(1200);
  v = await page.evaluate(() => JSON.parse(localStorage.getItem('menlo.chess.stats.v1') || '{}'));
  ok(v['3'].games === 1, 'a reload does not count the game twice');
  await page.click('.sheet .btn.gold'); await myTurn(page);
  ok(await page.evaluate(() => window.MenloChess.engine.actions().length === 0 && !window.MenloChess.engine.over()), '"Play again" starts a new game');
  clean(s.log, 'resign and skip');
  await s.ctx.close();

  console.log('a browser that refuses the worker, and a store with rubbish in it');
  s = await open(browser, { noWorker: true, store: { 'menlo.chess.v1': '{"v":1,"level":99,"actions":"x"}', 'menlo.chess.stats.v1': 'not json' } }); page = s.page;
  ok(await page.evaluate(() => !document.getElementById('veil').hidden), 'rubbish in the store: the page opens on a new game');
  await newGame(page, 4, 0); await myTurn(page);
  await move(page, C.move(C.parseSq('h2'), C.parseSq('h4'), C.F_DOUBLE)); await myTurn(page, 20000);
  ok(await page.evaluate(() => window.MenloChess.engine.actions().length) === 4 && await page.evaluate(() => !window.MenloChess.run.workerOk), 'without the worker the bots think on the page');
  await compare(page, 'without the worker');
  ok(s.log.errors.every(e => /worker|ERR_FAILED/i.test(e)), 'nothing in the console but the refused worker');
  await s.ctx.close();

  console.log('a phone\u2019s width');
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    s = await open(browser, { viewport: vp, touch: true }); page = s.page;
    await page.evaluate(() => document.fonts.ready);
    v = await page.evaluate(() => { const sh = document.getElementById('sheet').getBoundingClientRect(); return { wide: document.documentElement.scrollWidth, w: window.innerWidth, left: sh.left, right: sh.right, names: Array.from(document.querySelectorAll('.lv i')).every(e => e.scrollWidth <= e.clientWidth) }; });
    ok(v.wide <= v.w && v.left >= 0 && v.right <= v.w, vp.width + ' wide: the new-game sheet fits');
    ok(v.names, vp.width + ' wide: every level\u2019s name is written out');
    await newGame(page, 2, 0); await myTurn(page);
    const p = await page.evaluate(pageCentre, C.parseSq('h2')); await page.touchscreen.tap(p.x, p.y);
    const q = await page.evaluate(pageCentre, C.parseSq('h4')); await page.touchscreen.tap(q.x, q.y);
    await myTurn(page);
    v = await page.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); return { wide: document.documentElement.scrollWidth, w: window.innerWidth, left: b.left, right: b.right, sq: b.width / 14, played: window.MenloChess.engine.actions().length }; });
    ok(v.played === 4, vp.width + ' wide: a move by two taps');
    ok(v.wide <= v.w && v.left >= 0 && v.right <= v.w + 0.5, vp.width + ' wide: the board fits (' + v.sq.toFixed(1) + ' px a square)');
    await compare(page, vp.width + ' wide');
    clean(s.log, vp.width + ' wide');
    await s.ctx.close();
    /* a finished game, kept: the result sheet with its three buttons */
    s = await open(browser, { viewport: vp, touch: true, store: { 'menlo.chess.v1': JSON.stringify({ v: 1, level: 4, human: 0, assisted: false, recorded: true, actions: [-2, -3, -4] }) } }); page = s.page;
    await page.waitForFunction(() => !document.getElementById('veil').hidden, null, { timeout: 5000 }).catch(() => {});
    v = await page.evaluate(() => { const sh = document.getElementById('sheet'), r = sh.getBoundingClientRect(); return { head: (sh.querySelector('h2') || {}).textContent, n: sh.querySelectorAll('.row .btn').length, fit: sh.scrollWidth <= sh.clientWidth && Array.from(sh.querySelectorAll('.btn')).every(b => { const q = b.getBoundingClientRect(); return q.left >= r.left && q.right <= r.right && b.scrollWidth <= b.clientWidth; }), stats: localStorage.getItem('menlo.chess.stats.v1') }; });
    ok(/You finished 1st/.test(v.head || '') && v.n === 3, vp.width + ' wide: a kept, finished game opens on its result');
    ok(v.fit, vp.width + ' wide: the result sheet and its buttons fit');
    ok(v.stats === null, vp.width + ' wide: a game already counted is not counted again');
    await s.ctx.close();
  }

  if (!QUICK) {
    console.log('a whole game against level 1');
    s = await open(browser, {}); page = s.page;
    await newGame(page, 1, 0);
    let moves = 0, t0 = Date.now(), bad = 0;
    for (;;) {
      await myTurn(page, 60000);
      if (await page.evaluate(() => window.MenloChess.engine.over() || !window.MenloChess.engine.alive(0))) break;
      if (await page.evaluate(() => !document.getElementById('btn-claim').hidden)) { await page.click('#btn-claim'); break; }
      await move(page, await page.evaluate(pageThink, 7)); moves++;
      if ((await page.evaluate(pageCompare)).length) bad++;
      if (Date.now() - t0 > 12 * 60000) break;
    }
    ok(bad === 0, 'the pieces drawn were the pieces held after each of ' + moves + ' moves');
    await page.waitForFunction(() => window.MenloChess.engine.over() && !document.getElementById('veil').hidden, null, { timeout: 60000 }).catch(() => {});
    v = await page.evaluate(() => ({ over: window.MenloChess.engine.over(), reason: window.MenloChess.engine.reason(), head: (document.querySelector('.sheet h2') || {}).textContent, pts: [0, 1, 2, 3].map(c => window.MenloChess.engine.points(c)), stats: JSON.parse(localStorage.getItem('menlo.chess.stats.v1') || '{}') }));
    ok(v.over && /You finished/.test(v.head || ''), 'the game came to its end (' + v.reason + ', ' + v.pts.join('-') + ', ' + moves + ' moves, ' + Math.round((Date.now() - t0) / 1000) + ' s): ' + v.head);
    ok(v.stats['1'] && v.stats['1'].games === 1, 'and into the record');
    console.log('  ' + (v.head || 'no result') + ': ' + v.reason + ', points ' + v.pts.join('-') + ', ' + moves + ' moves of yours, ' + Math.round((Date.now() - t0) / 1000) + ' s');
    await compare(page, 'at the end of the game');
    clean(s.log, 'the whole game');
    await s.ctx.close();
  }

  await browser.close(); server.close();
  console.log('\n' + checks + ' checks, ' + failed.length + ' failed' + (QUICK ? ' (the whole game left out)' : ''));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
