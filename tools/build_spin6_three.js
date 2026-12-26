// Pots of three for the Spin & Gold 6-max solver -> guide/six/three.js.
//
//   gcc -O3 -march=native -fopenmp -o gen_threeway tools/gen_threeway.c && ./gen_threeway 1500 three.bin    (3 minutes)
//   node tools/build_spin6_three.js three.bin
//
// three.bin has, for every hand h and every pair of hands (a, b), how often h is the best of the three at a
// showdown, from dealt cards.  That is 4.8 million numbers: too many to carry, and too many to sum over two
// ranges for every hand of every decision.  What the solver carries is a summary: for each hand h, its chance
// to be the best of three by how it stands against each opponent alone (its equity against a's hand and
// against b's, each in one of 12 bands).  Which hands fill a band depends on the ranges (against a tight range,
// the hands a pair is a coin flip with are ace-king and ace-queen; against any two cards, mostly weaker ones),
// so the summary is made four times, weighting the opponents' hands toward the strong ones more or less, and
// the solver reads between them by how wide the two ranges are.
// Checked on top-x% ranges from 5% to any two cards: within 0.2 to 0.4 points of the dealt cards on average,
// where the odds formula it replaces was 3 points off.
const fs = require("fs");
const path = require("path");
const Spin6 = require(path.join(__dirname, "..", "guide", "six", "engine.js"));
const E = Spin6.create(require(path.join(__dirname, "..", "guide", "six", "eq.js")));

const src = process.argv[2];
if (!src) { console.error("usage: node tools/build_spin6_three.js three.bin"); process.exit(2); }
const buf = fs.readFileSync(src), NH = 169, cube = NH * NH * NH;
if (buf.length !== 4 * cube) { console.error(`${src} is not a table of gen_threeway`); process.exit(2); }
const T = new Uint16Array(buf.buffer, buf.byteOffset, cube), CNT = new Uint16Array(buf.buffer, buf.byteOffset + 2 * cube, cube);
const {EDGES, TAUS, WIDTHS} = Spin6.THREE;
const K = EDGES.length + 1;
const binOf = (e) => { let k = 0; while (k < EDGES.length && e >= EDGES[k]) k++; return k; };
const BIN = new Uint8Array(NH * NH);
for (let i = 0; i < NH * NH; i++) BIN[i] = binOf(E.EQ[i]);
/* a hand's place among all hands, 0 the best: the middle of its combinations */
const place = new Float64Array(NH);
{ let acc = 0; for (const h of E.BY_STRENGTH) { place[h] = (acc + E.COMBOS[h] / 2) / 1326; acc += E.COMBOS[h]; } }

const out = new Uint16Array(TAUS.length * NH * K * K);
TAUS.forEach((tau, t) => {
  const F = new Float64Array(NH * K * K), W = new Float64Array(NH * K * K), G = new Float64Array(NH);
  for (let h = 0; h < NH; h++) G[h] = tau > 0 ? Math.exp(-place[h] / tau) : 1;
  for (let h = 0; h < NH; h++) for (let a = 0; a < NH; a++) for (let b = 0; b < NH; b++) {
    const at = (h * NH + a) * NH + b, c = CNT[at];
    if (!c) continue;
    const k = (h * K + BIN[h * NH + a]) * K + BIN[h * NH + b], w = c * G[a] * G[b];
    F[k] += w * T[at] / 65535; W[k] += w;
  }
  for (let h = 0; h < NH; h++) for (let k1 = 0; k1 < K; k1++) for (let k2 = 0; k2 < K; k2++) {
    const k = (h * K + k1) * K + k2;
    /* a pair of bands no hands fall in is never read; the odds formula stands in */
    const mid = (j) => j === 0 ? EDGES[0] - 0.04 : j === K - 1 ? EDGES[K - 2] + 0.06 : (EDGES[j - 1] + EDGES[j]) / 2;
    const o = (e) => (1 - e) / e;
    const v = W[k] > 0 ? F[k] / W[k] : 1 / (1 + o(mid(k1)) + o(mid(k2)));
    out[t * NH * K * K + k] = Math.round(Math.min(1, Math.max(0, v)) * 65535);
  }
});
const b64 = Buffer.from(out.buffer).toString("base64");
const dst = path.join(__dirname, "..", "guide", "six", "three.js");
fs.writeFileSync(dst,
  "/* Made by tools/build_spin6_three.js: a hand's chance to be the best of three, by how it stands against each\n" +
  `   opponent alone: ${TAUS.length} tables x 169 hands x ${K} x ${K} bands, 16 bits each. */\n` +
  "(function (root) { var THREE = \"" + b64 + "\";\n" +
  "  if (typeof module === \"object\" && module.exports) module.exports = THREE; else root.SPIN6_THREE = THREE;\n" +
  "})(typeof self !== \"undefined\" ? self : this);\n");
console.log(`${Math.round(fs.statSync(dst).size / 1024)} KB -> ${dst}`);
