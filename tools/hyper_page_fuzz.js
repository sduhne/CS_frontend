// Random taps on the Daily Hyper page, in a headless browser:
//     NODE_PATH=$(npm root -g) node tools/hyper_page_fuzz.js [seed] [taps] [page.html]
// Taps at random on everything the page offers, in all three views, with a reload now and then.  After every
// tap the page is held to its rules (one view at a time, a table that can be a table, a store that holds what
// the window holds, no error), and every so often the answer on the page is compared with the coach asked
// directly in Node: all 169 hands of the table view, or the quick view's chart at equal stacks.
"use strict";
const path = require("path");
const { chromium } = require("playwright");
const root = path.join(__dirname, ".."), six = path.join(root, "guide", "six"), hyper = path.join(root, "guide", "hyper");
const Spin6 = require(path.join(six, "engine.js")), G = require(path.join(hyper, "coach.js"));
const E = Spin6.create(require(path.join(six, "eq.js")), require(path.join(six, "three.js")), require(path.join(hyper, "deck.js")));
const C = G.create(E);

let seed = (Number(process.argv[2]) || 1) >>> 0;
const taps = Number(process.argv[3]) || 300;
const page0 = "file://" + path.resolve(process.argv[4] || path.join(root, "guide", "hyper.html"));
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const KIND = {FOLD: "f", CHECK: "k", CALL: "c", LIMP: "c", RAISE: "r", RAISE_CALL: "rc", ALLIN: "j"};
const prof = (name) => { if (name === "std") return null; const P = G.PROFILES[name]; return P.chips ? {bet: P.bet, call: P.call, chips: P.chips} : {bet: P.bet, call: P.call}; };
const fails = [];
let checks = 0, asked = 0, charts = 0, reloads = 0;
const ok = (cond, what) => { checks++; if (!cond && fails.length < 12) { fails.push(what); console.log("  FAILED " + what); } };

function direct(st) {
  const t = C.table({stacks: st.stacks, profiles: st.prof.map((p, k) => (k === st.seat ? null : prof(p))), ante: G.ANTE, tour: {left: st.left, paid: st.paid, entries: st.entries, avg: st.avg}});
  const q = {hero: st.seat, line: st.line};
  if (st.line === "allin" || st.line === "re_allin") q.from = st.who.slice();
  if (st.line === "raise") { if (G.commits(st.size, st.stacks[st.who[0]])) { q.line = "allin"; q.from = st.who.slice().sort((a, b) => a - b); } else { q.from = st.who.slice(); q.size = st.size; } }
  if (st.line === "limp") q.limpers = st.who.slice();
  if (st.line === "re_allin") q.size = st.size;
  const a = t.ask(q);
  while (!a.step(1000)) { /* until it is solved */ }
  return a.answer();
}
function directQuick(q) {
  const kind = q.n === 2 || q.kind === "std" ? null : G.PROFILES.unknown, line = q.line === "raise" && q.stack < 6 ? "allin" : q.line;
  const t = C.table({stacks: Array(q.n).fill(q.stack), ante: G.ANTE, tour: G.stageTour(q.n === 2 ? "final" : q.stage, q.n), profiles: Array(q.n).fill(kind)});
  const a = t.ask(Object.assign({hero: q.seat, line}, line === "open" ? {} : {from: [q.from]}, line === "raise" ? {size: 2} : {}));
  while (!a.step(1000)) { /* until it is solved */ }
  return a.answer();
}
/* what a table of the table view has to be, whatever was tapped */
function sound(st) {
  const bad = [];
  if (!(st.n >= 2 && st.n <= 9)) bad.push("players " + st.n);
  if (st.stacks.length !== st.n || st.prof.length !== st.n) bad.push("stacks or kinds for another number of players");
  if (!(st.seat >= 0 && st.seat < st.n)) bad.push("seat " + st.seat);
  if (st.stacks.some((v) => !(v >= 0.5 && v <= 300))) bad.push("a stack out of range: " + st.stacks.join(" "));
  if (st.prof.some((x) => !G.PROFILES[x])) bad.push("a kind of player that is none");
  if (!(st.left >= st.n && st.left <= st.entries && st.paid >= 1 && st.paid <= st.entries && st.avg > 0)) bad.push(`tournament ${st.left} left, ${st.paid} paid, ${st.entries} entries, average ${st.avg}`);
  if (!(st.base >= 2 && st.base <= 200000 && st.entries === Math.max(st.base, st.paid, st.left))) bad.push(`the entries are neither what was typed nor what the paid places and the players left need: ${st.entries} for ${st.base} typed, ${st.paid} paid, ${st.left} left`);
  if (!(st.level >= 0 && st.level < G.LEVELS.length)) bad.push("level " + st.level);
  const before = ["allin", "raise", "limp"].includes(st.line), behind = st.line === "re_allin";
  if ((st.line === "open" || behind) && st.seat === st.n - 1) bad.push("the big blind first in");
  if (before && st.seat === 0) bad.push("somebody before the first seat");
  for (const k of st.who) if (!(before ? k >= 0 && k < st.seat : behind ? k > st.seat && k < st.n : false)) bad.push(`the line ${st.line} names seat ${k} from seat ${st.seat}`);
  if (new Set(st.who).size !== st.who.length) bad.push("a seat named twice");
  if (st.line === "open" && st.who.length) bad.push("nobody in, and seats named");
  return bad;
}
function soundQuick(q) {
  const bad = [];
  if (!["quick", "full", "rules"].includes(q.view)) bad.push("view " + q.view);
  if (!G.STAGE_KEYS.includes(q.stage)) bad.push("stage " + q.stage);
  if (!(q.n >= (q.stage === "final" ? 2 : 3) && q.n <= 6)) bad.push(`players ${q.n} at stage ${q.stage}`);
  if (!(q.seat >= 0 && q.seat < q.n)) bad.push("seat " + q.seat);
  if (![2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25].includes(q.stack)) bad.push("stack " + q.stack);
  if (q.line === "open" ? q.seat === q.n - 1 || q.from !== null : q.seat === 0 || !(q.from === null || (q.from >= 0 && q.from < q.seat))) bad.push(`line ${q.line} from ${q.from} in seat ${q.seat} of ${q.n}`);
  return bad;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: pick([{width: 1280, height: 900}, {width: 390, height: 844}, {width: 320, height: 640}])});
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  page.on("dialog", (d) => d.dismiss());
  await page.goto(page0);
  const ready = () => page.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
  await ready();
  const read = () => page.evaluate(() => ({view: window.MenloHyper.view(), state: JSON.parse(JSON.stringify(window.MenloHyper.state())), quick: JSON.parse(JSON.stringify(window.MenloHyper.quick())), asks: window.MenloHyper.asks(),
    shown: {quick: !!document.querySelector("#quick").firstChild, rules: !!document.querySelector("#rules").firstChild, full: getComputedStyle(document.querySelector("#guide > .cols")).display !== "none"},
    on: Array.from(document.querySelectorAll("#tabs .tab.on"), (e) => e.dataset.tab), over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    kept: [localStorage.getItem("menlo.hyper.v1"), localStorage.getItem("menlo.hyper.quick.v1")], question: !!document.querySelector("#answer .slab.asking"), qquestion: !!document.querySelector("#quick .slab.asking"), qchart: !!document.querySelector("#quick .qgrid")}));
  let lastWhat = "the start";
  for (let t = 0; t < taps; t++) {
    const r = rnd();
    let what = "";
    if (r < 0.03) { await page.reload(); await ready(); reloads++; what = "a reload"; }
    else if (r < 0.10) { const k = pick("AKQJT98765432sonSN".split("").concat(["Backspace"])); await page.keyboard.press(k); what = "the key " + k; }
    else if (r < 0.125) { const tabs = await page.$$("#tabs .tab"); const el = pick(tabs); what = "the tab " + (await el.getAttribute("data-tab")); await el.click().catch(() => {}); }      // (so that every view gets its share of the taps)
    else if (r < 0.19) {
      /* a number typed into a field of the table view, sensible or not */
      const fields = await page.$$("#inputs input[data-num], #inputs input[data-stack]");
      if (fields.length) { const el = pick(fields), v = pick(["0", "3", "7.5", "12", "40", "150", "999", "100000", "-4", "", "abc", "2.25", "1e9", "1470", "60"]); await el.fill(/[a-z]/.test(v) ? "" : v).catch(() => {}); await el.press("Enter").catch(() => {}); what = "typed " + JSON.stringify(v); }
    } else {
      const buttons = await page.$$("#guide button:not([disabled]):visible, #guide a.none");
      if (buttons.length) {
        const el = pick(buttons);
        what = await el.evaluate((e) => (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40) + " " + JSON.stringify(Object.assign({}, e.dataset)).slice(0, 80));
        await el.click({timeout: 5000}).catch(() => {});
      }
    }
    const now = await read(), v = now.view;
    const where = `tap ${t + 1} (${what}; before it ${lastWhat})`;
    lastWhat = what;
    ok(errors.length === 0, `${where}: an error in the page: ${errors.slice(0, 2).join(" | ")}`);
    if (errors.length) break;
    ok(now.shown.quick === (v === "quick") && now.shown.rules === (v === "rules") && now.shown.full === (v === "full") && now.on.join() === v, `${where}: one view at a time, with its tab lit: ${v} ${JSON.stringify(now.shown)} ${now.on}`);
    ok(now.over <= 0, `${where}: the page runs off the side by ${now.over}px`);
    const bad = sound(now.state).concat(soundQuick(now.quick));
    ok(bad.length === 0, `${where}: ${bad.join("; ")}`);
    /* (the page writes nothing until a tap changes something: until then the view is the one it opens on) */
    ok(now.kept[1] === null ? v === "quick" : JSON.parse(now.kept[1]).view === v, `${where}: the store names the view that is open, or is still empty in the view the page opens on`);
    if (v === "full") {
      ok(now.kept[0] !== null && JSON.stringify(JSON.parse(now.kept[0])) === JSON.stringify(now.state), `${where}: the store holds the table the window holds`);
      const many = now.state.line !== "open" && (now.state.line === "re_allin" ? now.state.n - 1 - now.state.seat : now.state.seat) > 1;
      ok(now.question === now.asks && (!now.asks || many), `${where}: the page asks who it was exactly where more than one seat can be meant and none was named`);
    }
    if (v === "quick") ok(now.qquestion === (now.quick.line !== "open" && now.quick.from === null) && now.qchart === !now.qquestion, `${where}: the quick view asks who it was, or shows its chart`);
    /* every so often: the answer against the coach asked directly */
    if (rnd() < 0.07) {
      if (v === "full" && !now.asks) {
        await page.waitForFunction(() => window.MenloHyper.settled(), null, {timeout: 180000});
        const mine = await page.evaluate(() => { const o = window.MenloHyper.ask().answer(); return {code: Array.from(o.code), none: o.none || null}; }), ref = direct(now.state);
        let off = 0; for (let h = 0; h < 169; h++) if (mine.code[h] !== ref.code[h]) off++;
        ok(off === 0 && !mine.none === !ref.none, `${where}: the table view's answers are the coach's (${off} of 169 off) at ${JSON.stringify(now.state).slice(0, 300)}`);
        asked++;
      } else if (v === "quick" && now.qchart) {
        const cells = await page.$$eval("#quick .qgrid .cell", (els) => els.map((e) => e.className.split(" ")[1])), ref = directQuick(now.quick);
        let off = 0; for (let h = 0; h < 169; h++) if (cells[h] !== KIND[ref.code[h]]) off++;
        ok(off === 0, `${where}: the quick view's chart is the coach's answer at equal stacks (${off} of 169 off) at ${JSON.stringify(now.quick)}`);
        charts++;
      }
    }
  }
  await browser.close();
  console.log(`seed ${process.argv[2] || 1}: ${taps} taps, ${reloads} reloads, ${asked} answers of the table view and ${charts} charts of the quick view asked again of the coach, ${checks} checks, ${fails.length} failed`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
