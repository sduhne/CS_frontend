#!/usr/bin/env node
/* The quick tab's tables: guide/six/quick.js.

   The quick tab of the six-player page asks for the least a play can be read from: the wheel, how many players
   are left, your seat, your stack, your cards and what happened before you.  It takes every player to have your
   stack and looks the play up here: the coach's answer (guide/six/coach.js) to all 169 hands at such a table,
   worked out beforehand for every stack of STACKS, against unknown players (the players as they were counted),
   against solid ones and against players who call a lot (three calls for chips in ten: Unknown until page 17).
   Rules of thumb in this sense: nothing is solved for the table as it stands, and the other stacks are not asked.

     node tools/build_spin6_quick.js --work DIR [--shard k/m]   work the tables out into DIR, a file a shard (a run
                                                                 that was stopped carries on: what is there is kept)
     node tools/build_spin6_quick.js --work DIR --write          put them together -> guide/six/quick.js
     node tools/build_spin6_quick.js --check [N] [--seed S]      ask N of the file's tables again of the coach as it
                                                                 answers today (40; tests/test_six.py runs it)

   A table here is one decision: a class of wheels, a kind of player, the number of players, a line (nobody in;
   one player all-in before you; one small raise before you), your seat, the seat it came from, and a stack.  About
   6,800 of them; half an hour on four processors. */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), six = path.join(root, "guide", "six");
const Engine = require(path.join(six, "engine.js")), Coach = require(path.join(six, "coach.js"));
const E = Engine.create(require(path.join(six, "eq.js")), require(path.join(six, "three.js"))), C = Coach.create(E);

const STACKS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20];      // big blinds: yours, and so everybody's
const RAISE_FROM = 4;                                    // a small raise is asked about from this stack on
const RAISE_TO = 2;                                      // ... and is a raise to 2 big blinds
/* the wheels by what they pay, which is all a wheel changes in one hand: x4 and x8 pay 5 to 3, x6 pays 2 to 1,
   x10 and x20 pay 5, 3 and 2.  A wheel from x100 pays four places and is read as x20 (one game in 12,000). */
const CLASSES = {a: {wheels: ["x4", "x8"], prizes: [2.5, 1.5]}, b: {wheels: ["x6"], prizes: [4, 2]}, c: {wheels: ["x10", "x20", "x100"], prizes: [5, 3, 2]}};
const KINDS = {unknown: Coach.PROFILES.unknown, std: null, loose: Coach.PROFILES.loose};
const LETTER = {FOLD: "f", ALLIN: "a", RAISE: "r", RAISE_CALL: "p", CALL: "c", CHECK: "k"};
const WORD = Object.fromEntries(Object.entries(LETTER).map(([k, v]) => [v, k]));

/* every decision the tab can ask about, in an order that does not change: [key, class, kind, n, line, hero, from] */
function decisions() {
  const out = [];
  const add = (cls, kind, n) => {
    for (let hero = 0; hero < n - 1; hero++) out.push([`${cls}|${kind}|${n}|open|${hero}|`, cls, kind, n, "open", hero, null]);
    for (const line of ["allin", "raise"]) for (let hero = 1; hero < n; hero++) for (let from = 0; from < hero; from++) out.push([`${cls}|${kind}|${n}|${line}|${hero}|${from}`, cls, kind, n, line, hero, from]);
  };
  add("h", "any", 2);                                    // heads-up the prizes are settled: chips, whatever the wheel
  for (const cls of Object.keys(CLASSES)) for (const kind of Object.keys(KINDS)) for (let n = 3; n <= 6; n++) add(cls, kind, n);
  return out;
}
const stacksOf = (line) => (line === "raise" ? STACKS.filter((s) => s >= RAISE_FROM) : STACKS);

function answer(cls, kind, n, line, hero, from, stack) {
  const prizes = cls === "h" ? CLASSES.a.prizes : CLASSES[cls].prizes, k = kind === "any" ? null : KINDS[kind];
  const ask = C.table({stacks: Array(n).fill(stack), prizes, profiles: Array.from({length: n}, (_, j) => (j === hero ? null : k))})
    .ask(Object.assign({hero, line}, from === null ? {} : {from: [from]}, line === "raise" ? {size: RAISE_TO} : {}));
  while (!ask.step(1000)) { /* until it is solved */ }
  const o = ask.answer();
  if (o.none) throw new Error(`no answer: ${[cls, kind, n, line, hero, from, stack].join(" ")}`);
  return Array.from(o.code, (c) => { if (!LETTER[c]) throw new Error("a play this file has no letter for: " + c); return LETTER[c]; }).join("");
}
/* heads-up both players have the second prize and play for the rest: chips, whatever the wheel and whoever the
   other player is.  Not taken on trust: the same decision is asked with other prizes and an unknown player. */
function headsUp(line, hero, from, stack) {
  const one = answer("h", "any", 2, line, hero, from, stack);
  for (const [cls, kind] of [["b", "unknown"], ["c", "std"], ["c", "unknown"], ["b", "loose"]]) {
    if (answer(cls, kind, 2, line, hero, from, stack) !== one) throw new Error(`heads-up is not one game: ${line} ${hero} ${stack}bb, ${cls} ${kind}`);
  }
  return one;
}

/* 169 letters -> runs along ORDER ("a23f146"): the ranges are nearly nested in that order, so a table is a few runs */
function pack(codes, order) {
  let out = "", run = 0, last = "";
  for (let i = 0; i <= 169; i++) {
    const c = i < 169 ? codes[order[i]] : "";
    if (c === last) { run++; continue; }
    if (last) out += last + (run > 1 ? run : "");
    last = c; run = 1;
  }
  return out;
}
function unpack(text, order) {
  const codes = new Array(169);
  let i = 0;
  for (const m of text.matchAll(/([a-z])(\d*)/g)) for (let k = m[2] ? +m[2] : 1; k > 0; k--) codes[order[i++]] = m[1];
  if (i !== 169) throw new Error("not 169 hands: " + text);
  return codes.join("");
}

const args = process.argv.slice(2), flag = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1] === undefined || /^--/.test(args[i + 1]) ? true : args[i + 1]; };

if (flag("--check")) {
  const Q = require(path.join(six, "quick.js")), n = flag("--check") === true ? 40 : +flag("--check");
  let seed = +(flag("--seed") || 1) >>> 0;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const all = decisions();
  if (JSON.stringify(Q.stacks) !== JSON.stringify(STACKS) || Q.raiseFrom !== RAISE_FROM || Q.raiseTo !== RAISE_TO) throw new Error("the file's stacks are not this builder's");
  if (Object.keys(Q.t).length !== all.length) throw new Error(`the file has ${Object.keys(Q.t).length} decisions, the builder ${all.length}`);
  for (const [key, , , , line] of all) if (!Q.t[key] || Q.t[key].length !== stacksOf(line).length) throw new Error("the file has not every stack of " + key);
  let asked = 0;
  while (asked < n) {
    const [key, cls, kind, players, line, hero, from] = all[Math.floor(rnd() * all.length)], ss = stacksOf(line), j = Math.floor(rnd() * ss.length);
    const now = answer(cls, kind, players, line, hero, from, ss[j]), then = unpack(Q.t[key][j], Q.order);
    if (now !== then) {
      const other = []; for (let h = 0; h < 169; h++) if (now[h] !== then[h]) other.push(`${E.HANDS[h]} ${WORD[then[h]]} -> ${WORD[now[h]]}`);
      throw new Error(`${key} with ${ss[j]}bb is not what the coach answers today: ${other.slice(0, 8).join(", ")}${other.length > 8 ? ` and ${other.length - 8} more` : ""}.  Build the tables again (tools/build_spin6_quick.js).`);
    }
    asked++;
  }
  console.log(`ok: ${asked} of the quick tab's ${all.reduce((a, d) => a + stacksOf(d[4]).length, 0)} tables asked again, each the coach's answer to all 169 hands`);
  process.exit(0);
}

const work = flag("--work");
if (!work || work === true) { console.error("say where to work: --work DIR"); process.exit(2); }
fs.mkdirSync(work, {recursive: true});
const partOf = (k) => path.join(work, `quick.${k}.jsonl`);
const readParts = () => {
  const got = new Map();
  for (const f of fs.readdirSync(work)) {
    if (!/^quick\.\d+\.jsonl$/.test(f)) continue;
    for (const line of fs.readFileSync(path.join(work, f), "utf8").split("\n")) { if (!line.trim()) continue; let r; try { r = JSON.parse(line); } catch (e) { continue; } got.set(r.key + "@" + r.stack, r.codes); }
  }
  return got;
};

if (flag("--write")) {
  const got = readParts(), all = decisions(), missing = [];
  for (const [key, , , , line] of all) for (const s of stacksOf(line)) if (!got.has(key + "@" + s)) missing.push(key + "@" + s);
  if (missing.length) { console.error(`${missing.length} tables are not worked out yet, the first: ${missing[0]}`); process.exit(1); }
  /* the order the runs go along: the hands by how often they are played first in, over every table of the file */
  const played = new Array(169).fill(0);
  for (const [key, , , , line] of all) if (line === "open") for (const s of stacksOf(line)) { const c = got.get(key + "@" + s); for (let h = 0; h < 169; h++) if (c[h] !== "f") played[h]++; }
  const order = Array.from({length: 169}, (_, h) => h).sort((x, y) => played[y] - played[x] || x - y);
  const t = {};
  let chars = 0;
  for (const [key, , , , line] of all) {
    t[key] = stacksOf(line).map((s) => { const codes = got.get(key + "@" + s), p = pack(codes, order); if (unpack(p, order) !== codes) throw new Error("packing " + key); chars += p.length; return p; });
  }
  const wheels = {};
  for (const [cls, c] of Object.entries(CLASSES)) for (const w of c.wheels) wheels[w] = cls;
  const data = {stacks: STACKS, raiseFrom: RAISE_FROM, raiseTo: RAISE_TO, wheels, kinds: Object.keys(KINDS), letters: WORD, order, t};
  const text = `/* Made by tools/build_spin6_quick.js: the coach's answers at tables where every player has the same stack, for
   the quick tab.  A key is class of wheels | kind of player | players | line | your seat | the seat it came from;
   its value has a text for every stack of stacks (for a raise: from raiseFrom on): a letter of letters and how
   many hands of order it holds for, hand after hand. */
(function (root) { var QUICK = ${JSON.stringify(data)};
  if (typeof module === "object" && module.exports) module.exports = QUICK; else root.SPIN6_QUICK = QUICK;
})(typeof self !== "undefined" ? self : this);
`;
  fs.writeFileSync(path.join(six, "quick.js"), text);
  console.log(`guide/six/quick.js: ${all.length} decisions, ${got.size} tables, ${chars} letters and digits, ${(text.length / 1024).toFixed(0)} KB`);
  process.exit(0);
}

const shard = flag("--shard"), [part, parts] = shard && shard !== true ? shard.split("/").map(Number) : [0, 1];
const got = readParts(), out = fs.openSync(partOf(part), "a"), started = Date.now();
let done = 0, kept = 0;
/* a shard takes whole tables' worth of work together: every seat and line of one class, kind, number of players and
   stack share what the solver has already worked out */
const groups = new Map();
for (const d of decisions()) for (const s of stacksOf(d[4])) { const g = `${d[1]}|${d[2]}|${d[3]}|${s}`; if (!groups.has(g)) groups.set(g, []); groups.get(g).push([d, s]); }
let gi = 0;
for (const [, list] of groups) {
  if (gi++ % parts !== part) continue;
  for (const [[key, cls, kind, n, line, hero, from], s] of list) {
    if (got.has(key + "@" + s)) { kept++; continue; }
    fs.writeSync(out, JSON.stringify({key, stack: s, codes: n === 2 ? headsUp(line, hero, from, s) : answer(cls, kind, n, line, hero, from, s)}) + "\n");
    done++;
  }
}
fs.closeSync(out);
console.log(`shard ${part}/${parts}: ${done} tables worked out, ${kept} were there (${Math.round((Date.now() - started) / 1000)}s)`);
