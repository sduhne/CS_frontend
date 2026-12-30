// The uneven deck for the tournament page's solver -> guide/hyper/deck.js.
//
//   node tools/build_hyper_deck.js --tilts tilts.txt          (the tilts to deal; --test adds two to check the reading between)
//   gcc -O3 -march=native -fopenmp -o gen_deck_tilt tools/gen_deck_tilt.c -lm && ./gen_deck_tilt 200000 tilts.txt tilt.bin    (3 minutes)
//   node tools/build_hyper_deck.js tilt.bin
//
// The cards players fold are few aces and many low cards, so the cards still in the deck are not spread
// evenly over the ranks, and the board is not either.  The log of the share of each rank's cards still in the
// deck lies almost wholly along two shapes (found from the hands that are folded when players move all-in
// with the best 5% to 70% of hands: the first shape holds 98% of it, the two together 99.7%):
//   the first: aces and kings up, low cards down; the second: the ace against the king and the queen.
// gen_deck_tilt.c deals every pair of hands with the deck tilted 0.3 and 0.6 along the first shape and 0.15
// along the second, and the solver (guide/six/engine.js, with deck) reads between: a curve through nothing
// and the two strengths, a straight line along the second shape.  With --test the same was dealt at 0.9
// along the first shape and at 0.45 with 0.1 of the second: read from the three tables those come out within
// 0.03 and 0.06 points on average (largest 0.12 and 0.23, of shifts up to 15 points).
const fs = require("fs");
const path = require("path");

const NH = 169, AT = [0.3, 0.6, 0.15], UNIT = 1e-5;
/* the shapes over the ranks, ace first */
const S1 = [0.5769, 0.4476, 0.2785, 0.1293, 0.0497, 0, -0.0597, -0.1293, -0.189, -0.2188, -0.2487, -0.2884, -0.3481];
const S2 = [0.7066, -0.2508, -0.5394, -0.2194, -0.0094, -0.0392, -0.1486, -0.0385, 0.1214, 0.2014, 0.1017, 0.0321, 0.0822];
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const unit = (v) => { const n = Math.sqrt(v.reduce((a, b) => a + b * b, 0)); return v.map((x) => x / n); };
const c1 = unit(S1.map((x) => x - mean(S1)));
let c2 = S2.map((x) => x - mean(S2));
{ const d = c2.reduce((a, b, i) => a + b * c1[i], 0); c2 = unit(c2.map((x, i) => x - d * c1[i])); }
const shapes = [c1.map((x) => +x.toFixed(6)), c2.map((x) => +x.toFixed(6))];

const args = process.argv.slice(2);
if (args[0] === "--tilts") {
  const out = args[1], test = args.includes("--test");
  if (!out) { console.error("usage: node tools/build_hyper_deck.js --tilts tilts.txt [--test]"); process.exit(2); }
  const tilts = [c1.map((x) => AT[0] * x), c1.map((x) => AT[1] * x), c2.map((x) => AT[2] * x)];
  if (test) { tilts.push(c1.map((x) => 0.9 * x)); tilts.push(c1.map((x, i) => 0.45 * x + 0.1 * c2[i])); }
  fs.writeFileSync(out, tilts.length + "\n" + tilts.map((t) => t.map((x) => x.toFixed(6)).join(" ")).join("\n") + "\n");
  console.log(out + ": " + tilts.length + " tilts");
  process.exit(0);
}
const src = args[0];
if (!src) { console.error("usage: node tools/build_hyper_deck.js tilt.bin"); process.exit(2); }
const buf = fs.readFileSync(src), N = NH * NH, tables = buf.length / (4 * N);
if (tables !== 3 && tables !== 5) { console.error(src + " is not a table of gen_deck_tilt for these tilts"); process.exit(2); }
const T = new Float32Array(buf.buffer, buf.byteOffset, tables * N);
const out = Buffer.alloc(3 * N * 2);
let most = 0;
for (let i = 0; i < 3 * N; i++) {
  const v = Math.round(T[i] / UNIT);
  if (Math.abs(v) > 32767) { console.error("a shift of " + T[i] + " does not fit"); process.exit(2); }
  if (Math.abs(T[i]) > most) most = Math.abs(T[i]);
  out.writeInt16LE(v, 2 * i);
}
if (tables === 5) {
  /* the two test tilts, read from the three tables */
  const quad = (th) => [th * (AT[1] - th) / (AT[0] * (AT[1] - AT[0])), th * (th - AT[0]) / (AT[1] * (AT[1] - AT[0]))];
  const gap = (pred, k) => { let s = 0, m = 0; for (let i = 0; i < N; i++) { const d = pred(i) - T[k * N + i]; s += d * d; m = Math.max(m, Math.abs(d)); } return (100 * Math.sqrt(s / N)).toFixed(3) + " points on average, " + (100 * m).toFixed(2) + " at most"; };
  let [a, b] = quad(0.9);
  console.log("0.9 along the first shape, read on from the tables: " + gap((i) => a * T[i] + b * T[N + i], 3));
  [a, b] = quad(0.45);
  console.log("0.45 with 0.1 of the second shape, read between: " + gap((i) => a * T[i] + b * T[N + i] + (0.1 / AT[2]) * T[2 * N + i], 4));
}
const file = path.join(__dirname, "..", "guide", "hyper", "deck.js");
fs.writeFileSync(file, `/* Made by tools/build_hyper_deck.js from the cards dealt by tools/gen_deck_tilt.c: what a hand's equity against another
   gains when the deck is uneven, 169 x 169 for each of three tilts, 16 bits each in units of ${UNIT}. */
(function (root) { var DECK = {shapes: ${JSON.stringify(shapes)}, at: ${JSON.stringify(AT)}, unit: ${UNIT}, data: "${out.toString("base64")}"};
  if (typeof module === "object" && module.exports) module.exports = DECK; else root.HYPER_DECK = DECK;
})(typeof self !== "undefined" ? self : this);
`);
console.log(file + ": " + fs.statSync(file).size + " bytes; the largest shift " + (100 * most).toFixed(1) + " points");
