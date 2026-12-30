/* Menlo Chess: the ten levels held against each other.
   node tools/chess/ladder.js A B [games] [time factor] [plies]

   Two seats play level A and two play level B, in turn A B A B and B A B A, so that neither level
   has the better seats. A game stops after `plies` moves at the latest and is read by its points.
   Printed: each level's mean points and mean place, and how often one of its seats came first. */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, '..', '..', 'chess', 'engine.js'));
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

function playGame(levels, seed, factor, maxPlies, cfgs) {
  const E = C.create(); E.setRandom(rng(seed));
  let plies = 0;
  while (!E.over() && plies < maxPlies) {
    const c = E.turn(), base = cfgs ? cfgs[c] : C.LEVELS[levels[c]];
    const cfg = Object.assign({}, base, base.ms ? { ms: Math.max(20, base.ms * factor) } : {});
    E.play(E.think(cfg).move); plies++;
  }
  return { st: E.standings(), plies: plies, reason: E.over() ? E.reason() : 'cap', alive: [0, 1, 2, 3].filter(c => E.alive(c)).length };
}
function match(a, b, games, factor, maxPlies, cfgA, cfgB) {
  const sum = { A: { pts: 0, place: 0, first: 0, n: 0 }, B: { pts: 0, place: 0, first: 0, n: 0 } };
  let plies = 0; const reasons = {};
  for (let g = 0; g < games; g++) {
    const flip = g % 2 === 1, seat = c => ((c % 2 === 0) !== flip) ? 'A' : 'B';
    const levels = [0, 1, 2, 3].map(c => seat(c) === 'A' ? a : b);
    const cfgs = (cfgA || cfgB) ? [0, 1, 2, 3].map(c => seat(c) === 'A' ? (cfgA || C.LEVELS[a]) : (cfgB || C.LEVELS[b])) : null;
    const r = playGame(levels, 5000 + g * 31 + a * 7 + b, factor, maxPlies, cfgs);
    plies += r.plies; reasons[r.reason] = (reasons[r.reason] || 0) + 1;
    r.st.forEach(e => { const k = sum[seat(e.c)]; k.pts += e.pts; k.place += e.place; k.n++; if (e.place === 1) k.first += 1 / r.st.filter(x => x.place === 1).length; });
  }
  const line = k => (sum[k].pts / sum[k].n).toFixed(1) + ' pts, place ' + (sum[k].place / sum[k].n).toFixed(2) + ', first ' + sum[k].first.toFixed(1) + '/' + games;
  return { text: 'A: ' + line('A') + '   B: ' + line('B') + '   (' + Math.round(plies / games) + ' plies a game; ' + JSON.stringify(reasons) + ')', sum: sum };
}
module.exports = { match: match, playGame: playGame };
if (require.main === module) {
  const a = +process.argv[2], b = +process.argv[3], games = +process.argv[4] || 10, factor = +process.argv[5] || 1, maxPlies = +process.argv[6] || 320;
  const t0 = Date.now(), r = match(a, b, games, factor, maxPlies);
  console.log('level ' + a + ' (A) against level ' + b + ' (B), ' + games + ' games: ' + r.text + '  [' + Math.round((Date.now() - t0) / 1000) + ' s]');
}
