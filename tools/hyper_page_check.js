// The Daily Hyper page through its own buttons, in a headless browser:
//     NODE_PATH=$(npm root -g) node tools/hyper_page_check.js [page.html] [--shots DIR] [--quick | --rules | --table]
// It needs Playwright with Chromium (not installed by this repository; skip it where there is none).  The
// page's answers are compared with the coach asked directly in Node, so a wrong wire between the buttons and
// the solver, or between the quick view and its tables, shows.
"use strict";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const root = path.join(__dirname, ".."), six = path.join(root, "guide", "six"), hyper = path.join(root, "guide", "hyper");
const Spin6 = require(path.join(six, "engine.js")), G = require(path.join(hyper, "coach.js"));
const E = Spin6.create(require(path.join(six, "eq.js")), require(path.join(six, "three.js")), require(path.join(hyper, "deck.js")));
const C = G.create(E), H = E.HAND_INDEX;

const args = process.argv.slice(2);
let shots = null;
if (args.includes("--shots")) { shots = args[args.indexOf("--shots") + 1]; args.splice(args.indexOf("--shots"), 2); fs.mkdirSync(shots, {recursive: true}); }
const only = ["--quick", "--rules", "--table"].filter((f) => args.includes(f)).map((f) => f.slice(2));
for (const f of ["--quick", "--rules", "--table"]) if (args.includes(f)) args.splice(args.indexOf(f), 1);
const part = (name) => !only.length || only.includes(name);
const page0 = "file://" + path.resolve(args[0] || path.join(root, "guide", "hyper.html"));
const oneFile = !/[\\/]hyper\.html$/.test(page0);                  // the one-file page (menlo-hyper.html): no page beside it
let checks = 0;
const fails = [];
const ok = (cond, what) => { checks++; if (!cond) { fails.push(what); console.log("  FAILED " + what); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const prof = (name) => { if (name === "std") return null; const P = G.PROFILES[name]; return P.chips ? {bet: P.bet, call: P.call, chips: P.chips} : {bet: P.bet, call: P.call}; };

/* the coach's answer for a state of the table view, worked out here */
function direct(st) {
  const t = C.table({stacks: st.stacks, profiles: st.prof.map((p, k) => (k === st.seat ? null : prof(p))), ante: G.ANTE,
                     tour: {left: st.left, paid: st.paid, entries: st.entries, avg: st.avg}});
  const q = {hero: st.seat, line: st.line};
  if (st.line === "allin" || st.line === "re_allin") q.from = st.who.slice();
  if (st.line === "raise") {
    if (G.commits(st.size, st.stacks[st.who[0]])) { q.line = "allin"; q.from = st.who.slice().sort((a, b) => a - b); }
    else { q.from = st.who.slice(); q.size = st.size; }
  }
  if (st.line === "limp") q.limpers = st.who.slice();
  if (st.line === "re_allin") q.size = st.size;
  const a = t.ask(q);
  while (!a.step(1000)) { /* until it is solved */ }
  return a.answer();
}
/* ... and for a spot of the quick view.  The table is worked out here from the choices, not by the page's
   code.  One stack for the table: every player has it, and whoever was said to have more chips has twice as
   many (the nearest stack the page can have).  Each stack said: your stack; a player's own stack where it was
   said; every other player's where that was; otherwise yours.  Then who is in the pot, a raise that commits
   the raiser, what your own first raise was to.  A row of the rules names one seat, as "from". */
const QLADDER = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 30, 35, 40, 50, 60];
const twice = (v) => QLADDER.reduce((a, t) => (Math.abs(t - 2 * v) < Math.abs(a - 2 * v) - 1e-9 ? t : a), QLADDER[0]);
function directStacks(q) {
  const said = q.rest != null || Object.keys(q.their || {}).length > 0;
  return Array.from({length: q.n}, (_, k) => (said ? (k === q.seat ? q.stack : q.their[k] != null ? q.their[k] : q.rest != null ? q.rest : q.stack)
                                                   : q.cover === (k === q.seat ? "me" : "they") ? twice(q.stack) : q.stack));
}
function directQuick(q) {
  const kind = q.n === 2 ? null : q.kind === "std" ? null : G.PROFILES.unknown, stacks = directStacks(q);
  const who = Array.isArray(q.who) ? q.who.slice() : q.from == null ? [] : [q.from], sorted = who.slice().sort((a, b) => a - b), size = q.size || 2;
  let behind = 0;
  for (let k = q.seat + 1; k < q.n; k++) behind = Math.max(behind, stacks[k]);
  const deep = Math.min(stacks[q.seat], behind) >= 25, own = q.n > 2 && q.seat === q.n - 2 ? (deep ? 3 : 2.5) : deep ? 2.2 : 2;
  const ask = q.line === "open" ? {line: "open"}
    : q.line === "allin" ? {line: "allin", from: sorted}
    : q.line === "raise" ? (size >= 0.4 * stacks[who[0]] ? {line: "allin", from: sorted} : {line: "raise", from: who, size})
    : q.line === "limp" ? {line: "limp", limpers: sorted}
    : {line: "re_allin", from: sorted, size: own};
  const t = C.table({stacks, ante: G.ANTE, tour: G.stageTour(q.n === 2 ? "final" : q.stage, q.n), profiles: Array(q.n).fill(kind)});
  const a = t.ask(Object.assign({hero: q.seat}, ask));
  while (!a.step(1000)) { /* until it is solved */ }
  return a.answer();
}
const inRange = (text) => (text ? G.parseRange(text) : new Float64Array(169));
/* the page's own class for each play, in both charts */
const KIND = {FOLD: "f", CHECK: "k", CALL: "c", LIMP: "c", RAISE: "r", RAISE_CALL: "rc", ALLIN: "j"};

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  /* The table view is no longer offered by the page.  Its checks say the word that brings it back, in every
     window they open; bare: a window as the page is served. */
  const newContext = browser.newContext.bind(browser);
  let bare = false;
  browser.newContext = async (o) => { const ctx = await newContext(o); if (!bare) await ctx.addInitScript(() => { window.MENLO_TABLE = true; }); return ctx; };
  const open = async (width, height, init) => {
    const ctx = await browser.newContext({viewport: {width: width || 1280, height: height || 900}});
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await p.goto(page0);
    await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    return p;
  };
  const settle = (p) => p.waitForFunction(() => { const v = window.MenloHyper.view(); return v === "full" ? window.MenloHyper.settled() : v !== "quick" || window.MenloHyper.quickSettled(); }, null, {timeout: 120000});
  const state = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloHyper.state())));
  const quick = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloHyper.quick())));
  const answer = (p) => p.evaluate(() => { const o = window.MenloHyper.ask().answer(); return {code: Array.from(o.code), delta: Array.from(o.delta), none: o.none || null, byRule: !!o.byRule, raiseTo: o.raiseTo || null}; });
  const slab = (p, sel) => p.evaluate((s) => { const el = document.querySelector(s); return el ? el.innerText.replace(/\s+/g, " ").trim() : ""; }, sel || "#answer .slab");
  const tab = async (p, name) => { await p.click(`[data-tab="${name}"]`); await settle(p); };
  const over = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  /* all 169 answers of the table view against the coach asked directly */
  const agree = async (p, what) => {
    await settle(p);
    const st = await state(p), mine = await answer(p), ref = direct(st);
    let codes = 0, far = 0;
    for (let h = 0; h < 169; h++) { if (mine.code[h] !== ref.code[h]) codes++; if (Math.abs(mine.delta[h] - ref.delta[h]) > 1e-6) far++; }
    ok(codes === 0 && far === 0, `${what}: all 169 answers are the coach's (${codes} other plays, ${far} other numbers)`);
    return {st, mine, ref};
  };
  const cards = async (p, a, b, suited) => { await p.click(`[data-rank="${"AKQJT98765432".indexOf(a)}"]`); await p.click(`[data-rank="${"AKQJT98765432".indexOf(b)}"]`); if (a !== b) await p.click(suited ? '.suit button:first-child' : '.suit button:last-child'); await settle(p); };

  /* ---------- the three views ---------- */
  {
    const p = await open();
    ok(await p.evaluate(() => window.MenloHyper.view()) === "quick", "a first visit opens on the quick view");
    ok(same(await p.$$eval("#tabs .tab b", (els) => els.map((e) => e.textContent)), ["Table", "Quick", "Rules"]), "three tabs: Table, Quick, Rules");
    const shown = () => p.evaluate(() => ({quick: !!document.querySelector("#quick").firstChild, rules: !!document.querySelector("#rules").firstChild,
                                            full: getComputedStyle(document.querySelector("#guide > .cols")).display !== "none", on: Array.from(document.querySelectorAll("#tabs .tab.on"), (e) => e.dataset.tab)}));
    ok(same(await shown(), {quick: true, rules: false, full: false, on: ["quick"]}), "the quick view shows the quick view alone");
    await tab(p, "rules");
    ok(same(await shown(), {quick: false, rules: true, full: false, on: ["rules"]}), "the rules view shows the rules alone");
    ok(await p.evaluate(() => getComputedStyle(document.querySelector("#top .tools")).display === "none"), "the rules have no hand: the bar's buttons are out of sight");
    await tab(p, "full");
    ok(same(await shown(), {quick: false, rules: false, full: true, on: ["full"]}), "the table view shows the table alone");
    const foot = await p.$eval("#guide > p.foot", (e) => e.innerText.replace(/\s+/g, " "));
    ok(/Daily Hyper · a study aid · page \d+/.test(foot), "the foot names the page and its number: " + foot);
    if (!oneFile) {
      ok(await p.$eval("#guide > p.foot a", (e) => e.getAttribute("href")) === "index.html", "... and links to the Spin & Gold page beside it");
      const row = await p.$$eval("#guide > nav.twogames > *", (els) => els.map((e) => [e.tagName, e.textContent, e.getAttribute("href"), e.className]));
      ok(same(row, [["A", "Spin & Gold 6-max", "index.html", ""], ["SPAN", "Daily Hyper", null, "on"]]), "the row of the two games at the top: this page marked, the Spin & Gold page a link");
      ok(fs.existsSync(path.join(path.dirname(page0.replace("file://", "")), "index.html")), "... and that page is beside this one");
    } else ok(!(await p.$("#guide > p.foot a")) && !(await p.$("nav.twogames")), "the one-file page stands alone: no link in its foot, no row of games");
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    ok(await p.evaluate(() => window.MenloHyper.view()) === "full", "a reload comes back to the view that was open");
    await p.close();
  }

  /* ---------- the page as it is served: the quick view and the rules ---------- */
  {
    bare = true;
    const p = await open();
    bare = false;
    ok(same(await p.$$eval("#tabs .tab b", (els) => els.map((e) => e.textContent)), ["Quick", "Rules"]) && !(await p.$('[data-tab="full"]')), "as it is served the page has two tabs, Quick and Rules, and no way to the table view");
    ok(await p.evaluate(() => window.MenloHyper.view()) === "quick" && await p.evaluate(() => getComputedStyle(document.querySelector("#guide > .cols")).display === "none" && !!document.querySelector("#quick .qin")), "it opens on the quick view, the table view out of sight");
    /* a browser that was on the table view when the page before this one was open */
    await p.evaluate(() => localStorage.setItem("menlo.hyper.quick.v1", JSON.stringify({view: "full", stage: "bubble", n: 5, seat: 2, stack: 8, line: "open", from: null, kind: "unknown", r1: 0, r2: 3, suited: true, level: 12})));
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    const q = await quick(p);
    ok(await p.evaluate(() => window.MenloHyper.view()) === "quick" && q.stage === "bubble" && q.n === 5 && q.seat === 2 && q.stack === 8 && /^AJs · BTN of 5 · 8bb · nobody in/.test(await slab(p, "#quick .slab")),
       "a browser that was on the table view opens on the quick view, with the quick view's own choices: " + (await slab(p, "#quick .slab")).slice(0, 50));
    await p.click('[data-tab="rules"]');
    ok(await p.evaluate(() => window.MenloHyper.view()) === "rules" && !/Table view/.test(await p.$eval("#rules", (e) => e.innerText)), "the rules are there, and none of them sends to the table view");
    await p.click('[data-tab="quick"]');
    /* a spot solved in the page, in the page as it is served */
    await p.click("#btn-reset"); await p.click(`#quick [data-q='{"line":"allin"}']`); await p.click('#quick .slab .whom [data-qwho="2"]'); await p.click(`#quick [data-q='{"cover":"me"}']`);
    await settle(p);
    const ref = directQuick(await quick(p)), cells = await p.$$eval("#quick .qgrid .cell", (els) => els.map((e) => e.className.split(" ")[1]));
    let off = 0; for (let h = 0; h < 169; h++) if (cells[h] !== KIND[ref.code[h]]) off++;
    ok(cells.length === 169 && off === 0, `... and a spot the tables do not have is solved there too: the button against a cutoff all-in of 4bb (${off} of 169 off)`);
    await p.close();
  }

  /* ---------- the table view ---------- */
  if (part("table")) {
    const p = await open();
    await tab(p, "full");
    let st = await state(p);
    ok(st.n === 6 && same(st.stacks, [15, 15, 15, 15, 15, 15]) && st.seat === 3 && st.left === 450 && st.paid === 150 && st.entries === 1000 && st.line === "open", "the table view starts at a table of six with 15bb, early in a tournament of 1,000");
    ok(/Your cards\?/i.test(await slab(p)), "without cards the answer asks for them: " + (await slab(p)).slice(0, 60));
    await cards(p, "A", "9", false);
    let r = await agree(p, "the button first in with 15bb, early");
    ok(new RegExp("^A9o .*" + (r.ref.code[H.A9o] === "ALLIN" ? "ALL-IN" : r.ref.code[H.A9o] === "FOLD" ? "FOLD" : "RAISE")).test(await slab(p)), "the answer for A9o is the coach's play: " + (await slab(p)).slice(0, 80));
    ok(await p.$$eval("#chart .cell", (els) => els.length) === 169, "the chart has all 169 hands");
    {
      /* a small raise that calls every all-in behind it has the colour of a raise that calls */
      const cells = await p.$$eval("#chart .cell", (els) => els.map((e) => e.className.split(" ")[1])), calls = await p.evaluate(() => { const c = window.MenloHyper.calls(); return c ? Array.from(c) : null; });
      let off = 0; for (let h = 0; h < 169; h++) if (cells[h] !== (r.ref.code[h] === "RAISE" && calls && calls[h] === 2 ? "rc" : KIND[r.ref.code[h]])) off++;
      ok(off === 0, `the chart's colours are the coach's plays (${off} off)`);
    }
    /* the stage of the tournament */
    for (const stage of ["near", "bubble", "money", "final", "early"]) {
      await p.click(`[data-stage="${stage}"]`); await settle(p);
      st = await state(p);
      ok(G.stageOf(st.left, st.paid, st.n) === stage && (await p.$eval(".stages .chip.on", (e) => e.dataset.stage)) === stage, `the stage button sets a moment of that stage: ${stage}, ${st.left} left`);
      if (stage === "bubble" || stage === "final") r = await agree(p, `the button first in, ${stage}`);
    }
    /* the numbers of the lobby, typed */
    const type = async (key, value) => { await p.fill(`[data-num="${key}"]`, String(value)); await p.press(`[data-num="${key}"]`, "Enter"); await settle(p); };
    await type("entries", 977); await type("paid", 147); await type("left", 160); await type("avg", 13.5);
    st = await state(p);
    ok(st.entries === 977 && st.paid === 147 && st.left === 160 && st.avg === 13.5, "the numbers of the lobby are taken as typed");
    ok((await p.$eval(".stages .chip.on", (e) => e.dataset.stage)) === "bubble" && /13 players from the money/.test(await p.$eval(".tour .subhint", (e) => e.innerText)), "160 left with 147 paid is the bubble, 13 players from the money");
    r = await agree(p, "the button first in with the lobby's numbers");
    await type("left", 3); st = await state(p);
    ok(st.left === 6, "fewer players left than sit at the table is not taken: " + st.left);
    await type("left", 160);
    /* A slip in the paid places or the players left that is more than the entries lifts the entries while it
       stands, and no longer.  (Page 1 kept them lifted after the slip was put right.) */
    {
      const shown = () => p.$eval('[data-num="entries"]', (e) => e.value);
      await type("paid", 1470); st = await state(p);
      ok(st.paid === 1470 && st.entries === 1470 && (await shown()) === "1470", "more paid places than entries: the entries follow while that stands: " + st.entries);
      await type("paid", 147); st = await state(p);
      ok(st.paid === 147 && st.entries === 977 && (await shown()) === "977", "... and are the typed 977 again once the slip is put right: " + st.entries);
      await type("left", 2500); st = await state(p);
      ok(st.left === 2500 && st.entries === 2500, "more players left than entries: the entries follow: " + st.entries);
      await type("left", 160); st = await state(p);
      ok(st.left === 160 && st.entries === 977, "... and come back: " + st.entries);
      await type("paid", 1e9); st = await state(p);
      ok(st.paid === 200000 && st.entries === 200000, "a number far too large is cut to the largest the page takes: " + st.paid);
      /* a reload with the slip standing: what was typed for the entries is kept beside it */
      await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab")); await settle(p);
      st = await state(p);
      ok(st.paid === 200000 && st.entries === 200000 && st.base === 977, "a reload keeps the slip and what was typed for the entries: " + [st.paid, st.entries, st.base].join(" "));
      await type("paid", 147); st = await state(p);
      ok(st.paid === 147 && st.entries === 977 && st.left === 160, "... and the slip put right leaves nothing behind: " + [st.paid, st.entries, st.left].join(" "));
      await type("entries", 120); st = await state(p);
      ok(st.entries === 120 && st.paid === 120 && st.left === 120, "fewer entries than the paid places and the players left: those follow: " + [st.entries, st.paid, st.left].join(" "));
      await type("entries", 977); await type("paid", 147); await type("left", 160);
      /* a table kept by page 1 has no entries apart: its entries stand for what was typed */
      await p.evaluate(() => { const kept = JSON.parse(localStorage.getItem("menlo.hyper.v1")); delete kept.base; localStorage.setItem("menlo.hyper.v1", JSON.stringify(kept)); });
      await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab")); await settle(p);
      st = await state(p);
      ok(st.entries === 977 && st.base === 977 && st.paid === 147 && st.left === 160, "a table kept by page 1 is read as it was: " + [st.entries, st.base, st.paid, st.left].join(" "));
      /* ... and one that page 1 changed after this page had kept it (a swap back, and forward again): page 1
         carries the typed entries along without knowing them, so the entries it wrote are what was typed */
      for (const [entries, paid, left, want] of [[500, 147, 160, 500], [2000, 147, 160, 2000], [1470, 1470, 160, 977]]) {
        await p.evaluate((x) => { const kept = JSON.parse(localStorage.getItem("menlo.hyper.v1")); Object.assign(kept, {base: 977, entries: x[0], paid: x[1], left: x[2]}); localStorage.setItem("menlo.hyper.v1", JSON.stringify(kept)); }, [entries, paid, left]);
        await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab")); await settle(p);
        st = await state(p);
        ok(st.entries === entries && st.base === want && st.paid === paid && st.left === left, `kept with 977 typed and ${entries} entries, ${paid} paid: ${want === entries ? "the entries are what was typed" : "a slip standing, with the typed 977 behind it"}: ` + [st.entries, st.base].join(" "));
      }
      await type("paid", 147); await type("entries", 977); st = await state(p);
      ok(st.entries === 977 && st.base === 977 && st.paid === 147 && st.left === 160, "the lobby's numbers again: " + [st.entries, st.base, st.paid, st.left].join(" "));
    }
    /* an all-in in front: the page asks who it was */
    await p.click('[data-set=\'{"line":"allin"}\']'); await settle(p);
    ok(/Who moved all-in\?/i.test(await slab(p)) && (await p.$$eval("#answer .whom .chip", (els) => els.map((e) => e.textContent))).join() === "UTG,HJ,CO", "an all-in before the button: the page asks who, and offers the three seats before it");
    ok(await p.evaluate(() => window.MenloHyper.asks()) && !(await p.$("#chart .cell")), "... and shows no chart until it is told");
    await p.click('#answer .whom [data-who="0"]');
    r = await agree(p, "the button against a first-seat all-in on the bubble");
    ok(/CALL|FOLD/.test(await slab(p)), "the answer is a call or a fold: " + (await slab(p)).slice(0, 70));
    await p.click('#inputs [data-who="2"]');
    st = await state(p);
    ok(same(st.who, [0, 2]), "a second seat tapped is a second all-in");
    r = await agree(p, "the button against two all-ins");
    /* a raise, its size, a caller */
    await p.click('[data-set=\'{"line":"raise"}\']'); await settle(p);
    await p.click('#inputs [data-who="1"]'); await p.click('[data-set=\'{"size":2.5}\']');
    r = await agree(p, "the button against the hijack's raise to 2.5bb");
    await p.click('#inputs [data-caller="2"]');
    st = await state(p);
    ok(same(st.who, [1, 2]) && st.size === 2.5, "a caller of the raise is taken");
    r = await agree(p, "... and with the cutoff's call");
    /* a raise that is most of the raiser's chips is his all-in */
    await p.click('[data-set=\'{"edit":1}\']'); await p.click('[data-preset="5"]'); await p.click('#inputs [data-caller="2"]');
    st = await state(p);
    ok(st.stacks[1] === 5 && same(st.who, [1]), "the raiser's stack set to 5bb with the buttons");
    r = await agree(p, "a raise to 2.5bb by a stack of 5bb");
    ok(r.mine.code.every((c) => c === "CALL" || c === "ALLIN" || c === "FOLD") && r.mine.code.some((c) => c !== "FOLD"), "... is read as his all-in: no hand raises small over it");
    /* players who only called */
    await p.click('[data-set=\'{"seat":5}\']'); await p.click('[data-set=\'{"line":"limp"}\']'); await settle(p);
    ok(/Who called\?/i.test(await slab(p)), "players who only called: the page asks who");
    await p.click('#answer .whom [data-who="4"]');
    r = await agree(p, "the big blind behind the small blind's call");
    ok(r.mine.code.every((c) => c !== "FOLD"), "the big blind never folds to a call");
    /* after the player's own raise, an all-in behind */
    await p.click('[data-set=\'{"seat":2}\']'); await p.click('[data-set=\'{"line":"re_allin"}\']'); await settle(p);
    ok(/Who moved all-in\?/i.test(await slab(p)), "after your own raise: the page asks who moved in");
    await p.click('#answer .whom [data-who="4"]');
    r = await agree(p, "the cutoff's raise met by the small blind's all-in");
    /* stacks: the steppers, a typed stack, a player out, players more */
    await p.click('[data-set=\'{"line":"open"}\']'); await settle(p);
    await p.click('[data-more="2"]'); await p.click('[data-more="2"]'); await p.click('[data-less="0"]');
    await p.fill("#stack-4", "7.5"); await p.press("#stack-4", "Enter"); await settle(p);
    st = await state(p);
    ok(st.stacks[2] === 17 && st.stacks[0] === 14 && st.stacks[4] === 7.5, "stacks by the steppers and typed: " + st.stacks.join(" "));
    r = await agree(p, "unequal stacks");
    const leftBefore = st.left;
    await p.click('[data-out="1"]'); await settle(p);
    st = await state(p);
    ok(st.n === 5 && same(st.stacks, [14, 17, 15, 7.5, 15]) && st.seat === 1 && st.left === leftBefore - 1, "a player out: the others close up, the seat moves with them, one fewer is left");
    ok(same(await p.$$eval(".seats .chip", (els) => els.map((e) => e.textContent)), ["HJ", "CO", "BTN", "SB", "BB"]), "five players: the first seat of five is the hijack");
    r = await agree(p, "five players");
    for (let k = 0; k < 4; k++) await p.click('[data-act="more"]');
    await settle(p);
    st = await state(p);
    ok(st.n === 9 && st.seat === 5 && same(await p.$$eval(".seats .chip", (els) => els.map((e) => e.textContent)), G.seatNames(9)), "nine players, each with a seat's name");
    await cards(p, "K", "J", true);
    r = await agree(p, "nine players");
    ok(!(await p.$('[data-act="more"]:not([disabled])')), "no tenth player");
    for (let k = 0; k < 7; k++) await p.click('[data-act="fewer"]');
    await settle(p);
    st = await state(p);
    ok(st.n === 2 && same(await p.$$eval(".seats .chip", (els) => els.map((e) => e.textContent)), ["SB", "BB"]), "two players: the button is the small blind");
    r = await agree(p, "two players");
    await p.close();
  }
  if (part("table")) {
    /* next hand, kinds of player, the blinds, reset, the clock, what the page keeps */
    const p = await open();
    await tab(p, "full");
    await p.click('[data-more="0"]'); await p.click('[data-less="5"]'); await p.click('[data-prof="0"]'); await settle(p);
    let st = await state(p);
    ok(same(st.stacks, [16, 15, 15, 15, 15, 14]) && st.prof[0] === "std" && st.prof[1] === "unknown", "a tap on a player's kind moves it on: Unknown, then Solid");
    await p.click("#btn-next"); await settle(p);
    st = await state(p);
    ok(st.seat === 2 && same(st.stacks, [15, 15, 15, 15, 14, 16]) && st.prof[5] === "std" && st.r1 === null && st.line === "open", "next hand: the button moves on, every stack and kind goes with its player");
    await p.keyboard.press("n"); await settle(p);
    st = await state(p);
    ok(st.seat === 1 && same(st.stacks, [15, 15, 15, 14, 16, 15]), "the key N is next hand");
    await p.keyboard.press("q"); await p.keyboard.press("t"); await p.keyboard.press("s"); await settle(p);
    st = await state(p);
    ok(st.r1 === 2 && st.r2 === 4 && st.suited === true, "the rank keys and S set the cards: QTs");
    let r = await agree(p, "the hijack with a solid player behind");
    await p.keyboard.press("Backspace"); await settle(p);
    ok((await state(p)).r1 === null, "Backspace clears the cards");
    await p.click('[data-all="chips"]'); await settle(p);
    st = await state(p);
    ok(st.prof.every((x, k) => k === st.seat || x === "chips"), "Everybody: For chips sets every other player");
    await cards(p, "A", "5", true);
    r = await agree(p, "against players who play for chips");
    ok(/Counted: /.test(await slab(p)), "the answer names the kinds that were set");
    await p.click('[data-all="std"]'); await settle(p);
    r = await agree(p, "against solid players");
    await p.click('[data-all="unknown"]'); await settle(p);
    /* the blinds */
    const before = await state(p);
    ok(/300\/600/.test(await p.$eval(".blinds .lvl", (e) => e.innerText)) && before.level === 11, "the blinds start at 300/600, where late registration closes");
    await p.click('[data-act="blinds-up"]'); await settle(p);
    st = await state(p);
    ok(st.level === 12 && same(st.stacks, before.stacks.map((v) => Math.round(v * 600 / 700 * 10) / 10)) && st.avg === Math.round(before.avg * 600 / 700 * 10) / 10, "blinds up: every stack and the average in the big blinds of 350/700: " + st.stacks.join(" "));
    await p.click('[data-act="blinds-down"]'); await settle(p);
    st = await state(p);
    ok(st.level === 11 && same(st.stacks, before.stacks) && st.avg === before.avg, "a step back over the step just made is exact");
    await p.click('[data-act="blinds-up"]'); await p.click('[data-more="0"]'); await p.click('[data-act="blinds-down"]'); await settle(p);
    st = await state(p);
    ok(st.level === 11 && st.stacks[0] === Math.round((Math.round(before.stacks[0] * 600 / 700 * 10) / 10 + 1) * 700 / 600 * 10) / 10, "a step back after a stack was changed counts from the stacks as they are");
    r = await agree(p, "after the blinds were stepped");
    /* the clock */
    {
      st = await state(p);
      const c = G.clock(st.stacks[st.seat], st.n, st.seat, st.level, G.ANTE), text = await p.$eval("#clock .clock", (e) => e.innerText.replace(/\s+/g, " "));
      const one = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + "bb";
      ok(text.includes(one(c.atBlind)) && text.includes(one(c.round)) && /300\/600 now/i.test(text), "the blinds clock has the coach's figures: " + text.slice(0, 110));
      const box = await p.$eval("#clock .clock p.rule", (e) => { const b = e.getBoundingClientRect(); return [b.width, b.height]; });
      ok(box[0] > 200 && box[1] < 90, "the clock's sentence is a paragraph, not a column a word wide: " + box.map(Math.round).join("x"));
    }
    /* deeper than 25 big blinds: by rule */
    await p.evaluate(() => window.MenloHyper.set({stacks: [40, 40, 40, 40, 40, 40], seat: 3, line: "raise", who: [0], size: 2.2, r1: 0, r2: 1, suited: true, avg: 40, left: 800}));
    r = await agree(p, "40bb against a first-seat raise");
    ok(r.mine.byRule && r.mine.code[H.AKs] === "RAISE_CALL" && /RAISE to 6\.5bb call an all-in by rule/i.test(await slab(p)), "... is answered by rule, AKs a raise to 6.5bb that calls an all-in: " + (await slab(p)).slice(0, 110));
    /* a small raise first in, and what to do against an all-in behind */
    await p.evaluate(() => window.MenloHyper.set({stacks: [15, 15, 15, 15, 15, 15], seat: 3, line: "open", who: [], r1: 1, r2: 3, suited: false, avg: 20, left: 450, paid: 150, entries: 1000}));
    r = await agree(p, "15bb on the button first in");
    {
      const calls = await p.evaluate(() => { const c = window.MenloHyper.calls(); return c ? Array.from(c) : null; });
      const t = C.table({stacks: r.st.stacks, profiles: r.st.prof.map((x, k) => (k === r.st.seat ? null : prof(x))), ante: G.ANTE, tour: {left: r.st.left, paid: r.st.paid, entries: r.st.entries, avg: r.st.avg}});
      const a = t.ask({hero: 3, line: "open"}); while (!a.step(1000)) { /* the game without a raise first */ }
      const plan = t.plan(3, a.answer().size); while (!t.advance(plan.run, 1000)) { /* until it is solved */ }
      ok(!!calls && same(calls, Array.from(plan.calls())), "what a small raise does against an all-in behind is the coach's plan, for all 169 hands");
      let raised = -1; for (let h = 0; h < 169 && raised < 0; h++) if (r.ref.code[h] === "RAISE") raised = h;
      ok(raised >= 0, "with 15bb the button raises some hands small");
      await p.click(`#chart [data-hand="${raised}"]`); await settle(p);
      const rowsShown = await p.$$eval("#plan .plan .planrow", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
      ok(rowsShown.length === 2 && /SB moves all-in/i.test(rowsShown[0]) && /BB moves all-in/i.test(rowsShown[1]), "... and the page says under the answer what to do if a blind moves all-in: " + rowsShown.join(" | "));
      const box = await p.$eval("#plan .plan p.rule", (e) => { const b = e.getBoundingClientRect(); return [b.width, b.height]; });
      ok(box[0] > 200 && box[1] < 90, "the plan's sentence is a paragraph, not a column a word wide: " + box.map(Math.round).join("x"));
    }
    /* reset and undo */
    await p.click('[data-more="1"]'); await settle(p);
    const mine = await state(p);
    await p.click("#btn-reset"); await settle(p);
    st = await state(p);
    ok(same(st.stacks, [15, 15, 15, 15, 15, 15]) && st.r1 === null && st.left === 450, "Reset puts every choice back");
    await p.click("#btn-reset"); await settle(p);
    ok(same(await state(p), mine), "... and the same button is Undo");
    /* what the page keeps */
    const kept = await p.evaluate(() => Object.keys(localStorage).sort());
    ok(same(kept, ["menlo.hyper.quick.v1", "menlo.hyper.v1"]), "the page keeps its choices under two names of its own: " + kept.join(", "));
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab")); await settle(p);
    ok(same(await state(p), mine), "a reload keeps the table");
    await p.evaluate(() => { localStorage.setItem("menlo.hyper.v1", "{not json"); localStorage.setItem("menlo.hyper.quick.v1", '{"view":"nowhere","stage":"lunch","n":44,"seat":-3,"stack":7,"line":"shout"}'); });
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab")); await settle(p);
    st = await state(p);
    const q = await quick(p);
    ok(same(st.stacks, [15, 15, 15, 15, 15, 15]) && q.view === "quick" && q.stage === "early" && q.n === 6 && q.seat === 0 && q.stack === 7 && q.line === "open" && same(q.who, []) && same(q.their, {}) && q.rest === null, "a store that is no table is a fresh start (7bb is a stack the view has): " + JSON.stringify([q.view, q.stage, q.n, q.seat, q.stack, q.line]));
    await p.close();
  }
  if (part("table")) {
    /* random tables set from outside, each against the coach: every line, three to nine players, every stage */
    const p = await open();
    await tab(p, "full");
    let seed = 20261230;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    for (let t = 0; t < 14; t++) {
      const n = pick([3, 4, 5, 6, 6, 6, 7, 8, 9]), line = pick(["open", "allin", "raise", "limp", "re_allin", "allin"]);
      const seat = line === "open" || line === "re_allin" ? Math.floor(rnd() * (n - 1)) : 1 + Math.floor(rnd() * (n - 1));
      const stacks = Array.from({length: n}, () => Math.round((2 + 22 * rnd() * rnd()) * 2) / 2);
      const stage = pick(G.STAGE_KEYS), tour = G.stageTour(stage, n, 1000);
      const kinds = Array.from({length: n}, () => pick(["unknown", "unknown", "std", "chips", "tight", "station"]));
      let who = [];
      if (line === "re_allin") who = [seat + 1 + Math.floor(rnd() * (n - 1 - seat))];
      else if (line !== "open") { who = [Math.floor(rnd() * seat)]; if (line !== "raise" && seat > 1 && rnd() < 0.3) { const k = Math.floor(rnd() * seat); if (k !== who[0]) who.push(k); } who.sort((a, b) => a - b); }
      const patch = {n, seat, stacks, prof: kinds, line, who, size: pick([2, 2.2, 2.5]), left: Math.max(n, tour.left), paid: tour.paid, entries: tour.entries, avg: tour.avg || 12, r1: null, r2: null, edit: null};
      await p.evaluate((x) => window.MenloHyper.set(x), patch);
      await agree(p, `a table set from outside (${n} players, ${line}, ${stage})`);
    }
    await p.close();
  }

  /* ---------- the quick view ---------- */
  if (part("quick")) {
    const p = await open();
    let q = await quick(p);
    ok(q.view === "quick" && q.stage === "early" && q.n === 6 && q.seat === 3 && q.stack === 10 && q.line === "open" && q.kind === "unknown" && same(q.who, []) && same(q.their, {}) && q.rest === null && q.size === 2 && q.more === false && q.cover === null,
       "the quick view starts on the button of six with 10bb, early, at an unknown table: nobody in, no other stack said");
    ok(/of hands play/i.test(await slab(p, "#quick .slab")), "without cards it says how many hands play: " + (await slab(p, "#quick .slab")).slice(0, 80));
    const set = (patch) => p.click(`#quick [data-q='${JSON.stringify(patch)}']`);
    /* a stack: "me", "rest" (every other player) or a seat; a seat tapped in or out of the pot */
    /* another player's stack is said in the row of the others, which is asked for ("Say each stack instead") */
    const each = async () => { if (!(await quick(p)).more) await p.click('#quick [data-qact="each"]'); };
    const pad = async (k) => { if (k === "me") return; await each(); if ((await quick(p)).pad !== k) await p.click(`#quick .qwhose [data-qpad="${k}"]`); };
    const stack = async (k, x) => { await pad(k); await p.click(`#quick [data-qstack='{"t":${JSON.stringify(k)},"v":${x === null ? "null" : x}}']`); };
    const step = async (k, by) => { await pad(k); await p.click(`#quick [data-qstep='{"t":${JSON.stringify(k)},"by":${by}}']`); };
    const who = (k) => p.click(`#quick .qin .qwho [data-qwho="${k}"]`);
    const chart = async () => { await settle(p); return p.$$eval("#quick .qgrid .cell", (els) => els.map((e) => e.className.split(" ")[1])); };
    const how = () => p.evaluate(() => { const a = window.MenloHyper.quickAnswer(); return a.out ? "solved" : a.codes ? "table" : a.asking ? "asking" : a.none ? "none" : "working"; });
    const LETTER = KIND;
    /* the chart on the page against the coach asked directly about the table the choices describe */
    const spotAgrees = async (what, by) => {
      await settle(p);
      q = await quick(p);
      const ref = directQuick(q), cells = await chart(), src = await how();
      let off = 0; for (let h = 0; h < 169; h++) if (cells[h] !== LETTER[ref.code[h]]) off++;
      ok(cells.length === 169 && off === 0 && (!by || src === by), `${what}: the chart is the coach's answer for that table (${off} of 169 off; ${src === "solved" ? "solved in the page" : src === "table" ? "read off the tables" : src}${by && src !== by ? ", and it should be " + by : ""})`);
      /* the range in words, read back */
      const words = await p.$$eval("#quick .qwords", (els) => els.map((e) => [e.querySelector("b") ? e.querySelector("b").textContent : "", e.textContent.replace(e.querySelector("b") ? e.querySelector("b").textContent : "", "").trim()]));
      const said = new Float64Array(169);
      for (const [, text] of words) { if (/any two cards/.test(text)) said.fill(1); else if (!/Every hand folds/.test(text)) { const R = inRange(text); for (let h = 0; h < 169; h++) if (R[h]) said[h] = 1; } }
      let other = 0; for (let h = 0; h < 169; h++) if ((said[h] > 0) !== (ref.code[h] !== "FOLD")) other++;
      ok(other === 0, `${what}: the hands in words are the chart's (${other} off)`);
      return ref;
    };
    await spotAgrees("the button of six, 10bb, early", "table");
    /* cards by the buttons, the keys and the chart */
    await p.click('[data-qrank="0"]'); await p.click('[data-qrank="7"]');
    q = await quick(p);
    ok(q.r1 === 0 && q.r2 === 7 && /^A7o · BTN of 6 · 10bb · nobody in/.test(await slab(p, "#quick .slab")), "two ranks tapped: " + (await slab(p, "#quick .slab")).slice(0, 60));
    ok(/A7o here: /.test(await slab(p, "#quick .slab")) && /By stage: /.test(await slab(p, "#quick .slab")), "the answer says the hand's play at every stack and at every stage");
    await p.keyboard.press("k"); await p.keyboard.press("9"); await p.keyboard.press("s");
    q = await quick(p);
    ok(q.r1 === 1 && q.r2 === 5 && q.suited, "the keys set the cards: K9s");
    await p.click(`#quick [data-qhand="${H.QJo}"]`);
    q = await quick(p);
    ok(q.r1 === 2 && q.r2 === 3 && !q.suited && (await p.$eval("#quick .qgrid .cell.me", (e) => e.textContent)) === "QJ", "a hand tapped in the chart: QJo");
    await p.keyboard.press("Backspace");
    ok((await quick(p)).r1 === null, "Backspace clears them");
    /* next hand round the table to the big blind, where the view asks who it was */
    await p.click("#btn-next"); q = await quick(p);
    ok(q.seat === 2 && q.line === "open", "Next hand moves the seat on: the cutoff");
    await p.keyboard.press("n"); await p.keyboard.press("n"); await p.keyboard.press("n");
    q = await quick(p);
    ok(q.seat === 5 && q.line === "allin" && q.from === null && same(q.who, []), "... round to the big blind, which is never first in");
    ok(/Who moved all-in\?/i.test(await slab(p, "#quick .slab")) && !(await p.$("#quick .qgrid")), "in the big blind the quick view asks who moved all-in, and shows no chart until told");
    ok(same(await p.$$eval("#quick .slab .whom .chip", (els) => els.map((e) => e.textContent)), ["UTG", "HJ", "CO", "BTN", "SB"]), "... offering the five seats before it");
    await p.click('#quick .slab .whom .chip:nth-child(4)');
    q = await quick(p);
    ok(q.from === 3 && same(q.who, [3]) && q.pad === null && !(await p.$("#quick .qpad")), "a tap names the seat: the button; no stack is asked for it");
    await spotAgrees("the big blind against the button's all-in", "table");
    /* spots through the buttons: stages, kinds, players, lines, stacks */
    await set({stage: "bubble"}); await spotAgrees("... on the bubble", "table");
    await set({kind: "std"}); await spotAgrees("... at a table that folds for the prizes", "table");
    await set({seat: 3}); await set({line: "open"}); await stack("me", 5); await spotAgrees("the button first in with 5bb on the bubble, a table that folds", "table");
    await set({kind: "unknown"}); await set({stage: "money"}); await stack("me", 15); await spotAgrees("the button first in with 15bb in the money", "table");
    await set({stage: "near"}); await set({seat: 4}); await set({line: "raise"});
    ok(/Who raised\?/i.test(await slab(p, "#quick .slab")), "a raise before the small blind: the quick view asks who raised");
    await who(3); await spotAgrees("the small blind against the button's raise, near the money", "table");
    ok(same(await p.$$eval("#quick .qwho .chip.on", (els) => els.map((e) => e.textContent)), ["BTNraise"]) && (await p.$$("#quick .qsizes .chip")).length === 4, "the raiser is marked, and the size of the raise can be said");
    await stack("me", 4);
    ok(/read as an all-in/.test(await p.$eval("#quick .qin", (e) => e.innerText)), "a raise to 2bb by a stack of 4bb is read as his all-in");
    await spotAgrees("... and answered as one", "table");
    await stack("me", 5); await spotAgrees("with 5bb too (two fifths of the stack)", "table");
    await stack("me", 6);
    ok(!/read as an all-in/.test(await p.$eval("#quick .qin", (e) => e.innerText)), "with 6bb it is a raise again");
    await spotAgrees("... and answered as a raise", "table");
    await set({size: 3});
    ok(/read as an all-in/.test(await p.$eval("#quick .qin", (e) => e.innerText)), "a raise to 3bb by a stack of 6bb commits the raiser");
    await spotAgrees("... so it is the all-in's table, whatever its size", "table");
    await stack("me", 10);
    ok(!/read as an all-in/.test(await p.$eval("#quick .qin", (e) => e.innerText)), "with 10bb a raise to 3bb commits nobody");
    await spotAgrees("... and is another spot than the tables': solved", "solved");
    await stack("me", 6); await set({size: 2});
    await stack("me", 25); await set({seat: 5});
    ok((await quick(p)).from === null, "another seat of yours: who raised is asked again");
    await p.click('#quick .slab .whom [data-qwho="0"]'); await spotAgrees("the big blind against a first-seat raise with 25bb", "table");
    await set({n: 4});
    q = await quick(p);
    ok(q.n === 4 && q.seat === 3 && same(q.who, []), "two players fewer: the big blind is still the big blind, and who is in is asked afresh");
    await set({stage: "final"}); await set({seat: 1}); await set({line: "open"}); await stack("me", 8); await spotAgrees("four left at the final table, the button first in with 8bb", "table");
    await set({n: 3});
    q = await quick(p);
    ok(q.n === 3 && q.seat === 0, "a player fewer: the button is still the button");
    await set({seat: 2}); await who(1); await stack("me", 12); await spotAgrees("three left, the big blind against the small blind's all-in", "table");
    await set({n: 2});
    q = await quick(p);
    ok(q.n === 2 && q.seat === 1 && !(await p.$("#quick .qkinds")), "the last two: no kind of table is asked, it is chips again");
    await set({seat: 0}); await stack("me", 10);
    const hu = await spotAgrees("heads-up, the small blind first", "table");
    ok(hu.code.filter((c) => c !== "FOLD").length > 80, "... which plays most of its hands");
    await set({stage: "early"});
    q = await quick(p);
    ok(q.n === 3, "two players are the end of a tournament: another stage has three or more: " + q.n);
    /* the table of widths, and the same spot through the tournament */
    await set({n: 6}); await set({seat: 3}); await stack("me", 10); await set({kind: "unknown"});
    {
      const cell = await p.$eval("#quick .qmat:not(.qst) .qm button.me", (e) => [e.textContent, e.getAttribute("aria-label")]);
      const ref = directQuick(await quick(p));
      let s = 0; for (let h = 0; h < 169; h++) if (ref.code[h] !== "FOLD") s += E.COMBOS[h];
      ok(+cell[0] === Math.round(100 * s / 1326), `the table of widths has the coach's share for this seat and stack: ${cell[0]} (${cell[1]})`);
      await p.click("#quick .qmat:not(.qst) .qm tbody tr:nth-child(1) td:nth-child(4) button");
      q = await quick(p);
      ok(q.seat === 0 && q.stack === 4, "a tap on a number goes to that seat and stack: UTG, 4bb");
      await p.click("#quick .qst .qm tbody tr:nth-child(2) td:nth-child(4) button");
      q = await quick(p);
      ok(q.stage === "bubble" && q.kind === "std", "a tap in the table of stages goes to that stage and kind of table");
      await spotAgrees("the first seat with 4bb on the bubble, a table that folds", "table");
      const names = await p.$$eval("#quick .qst .qm tbody th", (els) => els.map((e) => [e.textContent, e.scrollWidth <= e.clientWidth + 1]));
      ok(same(names, [["Unknown", true], ["Folding", true]]), "the table of stages names its two rows, neither cut");
    }

    /* --- one stack for the table: the stack in play (yours, or the lower stack that can call), and with it one
           word for who has more chips.  The chart is then the coach's answer at a table where that player has
           twice as many --- */
    await p.click("#btn-reset");
    {
      const field = () => p.evaluate(() => { const e = Array.from(document.querySelectorAll("#quick .qin .field")).find((v) => /stack in play|your stack/i.test(v.querySelector(".eyebrow").textContent)); return e ? e.innerText.replace(/\s+/g, " ").trim() : ""; });
      const covers = () => p.$$eval("#quick .qcovers .chip", (els) => els.map((e) => e.textContent + (e.classList.contains("on") ? "!" : "")));
      const foot = () => p.$eval("#quick .qgrid .foot", (e) => e.innerText.replace(/\s+/g, " "));
      const inside = (o) => o.code.filter((c) => c !== "FOLD").length;
      ok(/^stack in play yours, or the lower that can call/i.test(await field()) && !(await p.$("#quick .qwhose")) && !(await p.$("#quick .qpad")),
         "the quick view asks one stack, the stack in play, and has no row of the other players' stacks: " + (await field()).slice(0, 52));
      ok(same(await covers(), ["About the same!", "They do", "I do"]) && /who has more chips\? only if far apart/i.test(await field()), "under it, who has more chips: about the same, until it is said");
      ok(/Your stack, or the biggest stack still to act behind you if that is lower\./.test(await field()), "first in, the stack in play is yours, or the biggest stack behind you if that is lower");
      await set({stage: "bubble"}); await stack("me", 6);
      const even = await spotAgrees("the button on the bubble with 6bb each", "table");
      await set({cover: "me"});
      q = await quick(p);
      ok(q.cover === "me" && same(await covers(), ["About the same", "They do", "I do!"]) && /BTN of 6 · 6bb, you have more · nobody in/.test(await slab(p, "#quick .slab")) && /Taken: the others have 6bb and you about 12bb/.test(await field()),
         "I do: the stack is theirs and you have more: " + (await slab(p, "#quick .slab")).slice(0, 60));
      const over = await spotAgrees("... with you on twice the others' stack", "solved");
      ok(/Solved in the page for this table \(more chips taken as twice the stack\): UTG 6, HJ 6, CO 6, BTN 12, SB 6, BB 6 big blinds/.test(await foot()), "the chart says which table was taken: " + (await foot()).slice(0, 150));
      ok(inside(over) > inside(even), `on the bubble the stack that covers the table moves in with more hands (${inside(over)} of 169 for ${inside(even)})`);
      await set({cover: "they"});
      q = await quick(p);
      ok(q.cover === "they" && /BTN of 6 · 6bb, they have more · nobody in/.test(await slab(p, "#quick .slab")) && /Taken: you have 6bb and the others about 12bb/.test(await field()), "They do: the stack is yours and the others have more: " + (await slab(p, "#quick .slab")).slice(0, 60));
      await spotAgrees("... with the others on twice your stack", "solved");
      ok(/UTG 12, HJ 12, CO 12, BTN 6, SB 12, BB 12 big blinds/.test(await foot()), "... and that table is named");
      /* against an all-in the stack in play is that player's, or yours if yours is lower */
      await set({line: "allin"}); await who(1);
      q = await quick(p);
      ok(same(q.who, [1]) && q.pad === null && !(await p.$("#quick .qpad")) && q.cover === "they", "a seat tapped into the pot asks for no stack, and who has more stays said");
      await spotAgrees("the button with 6bb against an all-in from a hijack with twice that", "solved");
      await set({cover: null});
      ok((await quick(p)).cover === null && /The stack of the player who is in, or yours if yours is lower\./.test(await field()), "against an all-in the stack in play is that player's, or yours if yours is lower");
      await spotAgrees("... and with about the same chips", "table");
      /* the word stays for the next hand and over a reload */
      await set({cover: "me"}); await p.click("#btn-next");
      q = await quick(p);
      ok(q.cover === "me" && q.seat === 2 && q.line === "open" && q.stack === 6, "Next hand: the stack and who has more are still said");
      await settle(p); await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#quick .qin"));
      ok(same(await quick(p), q), "a reload comes back to the spot with who has more");
      await spotAgrees("... and it is solved again", "solved");
      /* each stack instead, and back */
      await p.click('#quick [data-qact="each"]');
      q = await quick(p);
      ok(q.more === true && q.cover === null && /^your stack big blinds/i.test(await field()) && !!(await p.$("#quick .qwhose")) && !(await p.$("#quick .qcovers")) && /Back to one stack/.test(await field()),
         "Say each stack instead: the number is your own stack, the other players have their row, and who has more is not asked");
      await stack(0, 15);
      ok(same((await quick(p)).their, {0: 15}), "... where a player's stack is said");
      await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#quick .qin"));
      ok((await quick(p)).more === true && !!(await p.$("#quick .qwhose")), "a reload keeps the row of the others");
      await p.click('#quick [data-qact="one"]');
      q = await quick(p);
      ok(q.more === false && same(q.their, {}) && q.rest === null && q.pad === null && /^stack in play/i.test(await field()) && !(await p.$("#quick .qwhose")), "Back to one stack: what was said of the others is gone");
      /* a spot the page before this one changed: its words stand, and the word it does not know goes */
      await set({cover: "they"}); await settle(p);
      const kept = JSON.parse(await p.evaluate(() => localStorage.getItem("menlo.hyper.quick.v1")));
      ok(kept.cover === "they" && typeof kept.own === "string" && kept.own.split("|")[4] === String(kept.stack), "the kept spot is marked with what the word was said of: " + kept.own);
      await p.evaluate((o) => localStorage.setItem("menlo.hyper.quick.v1", JSON.stringify(Object.assign({}, o, {stack: 12, mark: [o.n, o.seat, o.line, o.from == null ? "" : o.from, 12].join("|")}))), kept);
      await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#quick .qin"));
      q = await quick(p);
      ok(q.stack === 12 && q.cover === null && q.more === false, "a stack changed by the page before this one: who has more was said of another stack, and goes");
    }

    /* --- who is in the pot, and each player's stack: spots the tables do not have are solved in the page --- */
    await p.click("#btn-reset");
    await each();
    await set({line: "allin"});
    ok(/Who moved all-in\?/i.test(await slab(p, "#quick .slab")) && (await p.$$("#quick .qin .qwho .chip")).length === 3, "an all-in before the button: three seats it can have come from, in the answer and under Before you");
    await who(1);
    q = await quick(p);
    ok(same(q.who, [1]) && q.pad === 1 && /HJ, all-in/i.test(await p.$eval("#quick .qpad .head", (e) => e.innerText)), "the seat tapped is in the pot, and its stack is the next thing asked: " + (await p.$eval("#quick .qpad .head", (e) => e.innerText)).replace(/\s+/g, " "));
    await spotAgrees("the button against the hijack's all-in, every stack 10bb", "table");
    await stack(1, 6);
    q = await quick(p);
    ok(same(q.their, {1: 6}) && /BTN of 6 · 10bb · HJ \(6bb\) all-in/.test(await slab(p, "#quick .slab")), "the hijack has 6bb: " + (await slab(p, "#quick .slab")).slice(0, 60));
    const short = await spotAgrees("... the same all-in from a stack of 6bb", "solved");
    ok(/Solved in the page for this table: UTG 10, HJ 6, CO 10, BTN 10, SB 10, BB 10 big blinds/.test(await p.$eval("#quick .qgrid .foot", (e) => e.innerText.replace(/\s+/g, " "))), "the chart says which table it was solved for");
    ok(same(await p.$$eval("#quick .qwhose .chip", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim() + (e.classList.contains("said") ? "!" : "") + (e.classList.contains("inpot") ? "*" : ""))), ["All =", "UTG =", "HJ 6bb!*", "CO =", "SB =", "BB ="]),
       "the row of the others shows every player's stack, the one that was said and the player in the pot marked");
    await p.click(`#quick [data-qhand="${H.A8o}"]`); await settle(p);
    {
      const text = await slab(p, "#quick .slab"), d = short.delta[H.A8o], fig = await p.evaluate((x) => window.MenloHyper.fig(x), d);
      ok(new RegExp(`^A8o · .*(All-in|Call|Fold)`).test(text) && text.includes(`${fig}bb of prize money`) && /You have about \d+% against the hands they move in with/.test(text),
         `a hand in a solved spot has the coach's number and its reason: ${text.slice(0, 150)}`);
    }
    await p.keyboard.press("Backspace");
    await who(2);
    q = await quick(p);
    ok(same(q.who, [1, 2]) && q.pad === 2 && /HJ \(6bb\) and CO all-in/.test(await slab(p, "#quick .slab")), "a second player all-in: " + (await slab(p, "#quick .slab")).slice(0, 60));
    const two = await spotAgrees("two all-ins before the button", "solved");
    ok(two.code.filter((c) => c !== "FOLD").length < short.code.filter((c) => c !== "FOLD").length, "... which far fewer hands call");
    await who(1);
    q = await quick(p);
    ok(same(q.who, [2]) && same(q.their, {1: 6}), "tapped again, the hijack is out of the pot; the stack that was said stays his");
    await spotAgrees("the cutoff's all-in with a short hijack who folded", "solved");
    await stack("rest", 20);
    q = await quick(p);
    ok(q.rest === 20 && same(directStacks(q), [20, 6, 20, 10, 20, 20]), "All: every other player has 20bb, but for the one whose own stack was said");
    await spotAgrees("... with 20bb behind and in the pot", "solved");
    await stack("rest", null); await stack(1, null);
    q = await quick(p);
    ok(q.rest === null && same(q.their, {}), "\"same as yours\" takes a stack back");
    await spotAgrees("every stack the same again: the tables have it", "table");
    /* one step along the ladder: a stack the buttons do not have */
    await step("me", 1);
    q = await quick(p);
    ok(q.stack === 11 && same(await p.$$eval("#quick [data-qstack*='\"me\"'].on", (els) => els.map((e) => e.textContent)), ["11"]), "the plus goes one step up, to a stack between the buttons, which shows among them");
    await spotAgrees("the cutoff's all-in with 11bb each", "solved");
    await step("me", -1);
    ok((await quick(p)).stack === 10, "... and the minus back");
    /* a raise: the first seat tapped is the raiser, the others called; its size */
    await set({seat: 5}); await set({line: "raise"});
    await p.click('#quick .slab .whom [data-qwho="2"]'); await set({size: 3}); await who(3);
    q = await quick(p);
    ok(same(q.who, [2, 3]) && q.size === 3 && /CO raised to 3bb, BTN called/.test(await slab(p, "#quick .slab")) && same(await p.$$eval("#quick .qwho .chip.on", (els) => els.map((e) => e.textContent)), ["COraise", "BTNcall"]),
       "a raise to 3bb and a caller: " + (await slab(p, "#quick .slab")).slice(0, 70));
    await spotAgrees("the big blind against a cutoff raise to 3bb that the button called", "solved");
    await who(0);
    q = await quick(p);
    ok(same(q.who, [2, 0, 3]) && /CO raised to 3bb, UTG and BTN called/.test(await slab(p, "#quick .slab")), "a caller can sit before the raiser (he had only called): " + JSON.stringify(q.who));
    await spotAgrees("... with a caller from the first seat as well", "solved");
    await who(2);
    q = await quick(p);
    ok(same(q.who, []) && /Who raised\?/i.test(await slab(p, "#quick .slab")), "the raiser tapped again takes the raise away: who raised is asked afresh");
    /* players who only called */
    await set({line: "limp"}); await who(1); await who(4);
    q = await quick(p);
    ok(same(q.who, [1, 4]) && /HJ and SB called/.test(await slab(p, "#quick .slab")), "two players who only called: " + (await slab(p, "#quick .slab")).slice(0, 60));
    const limp = await spotAgrees("the big blind behind two players who only called", "solved");
    ok(limp.code.includes("CHECK") && !limp.code.includes("FOLD") && (await chart()).includes("k"), "... where the big blind checks what it does not raise, and folds nothing");
    /* after your own raise */
    await set({seat: 2}); await set({line: "mine"});
    ok(/Who moved all-in\?/i.test(await slab(p, "#quick .slab")) && same(await p.$$eval("#quick .slab .whom .chip", (els) => els.map((e) => e.textContent)), ["BTN", "SB", "BB"]), "I raised: the seats behind are asked");
    await p.click('#quick .slab .whom [data-qwho="4"]');
    q = await quick(p);
    ok(same(q.who, [4]) && /you raised, SB all-in/.test(await slab(p, "#quick .slab")), "you raised and the small blind moved all-in: " + (await slab(p, "#quick .slab")).slice(0, 60));
    const re = await spotAgrees("the cutoff's raise against the small blind's all-in", "solved");
    ok(re.code.every((c) => c === "CALL" || c === "FOLD"), "... which is a call or a fold");
    /* deeper than the tables: one step at a time, and the answer says that it is a rule */
    await set({seat: 3}); await set({line: "open"}); await stack("me", 25); await step("me", 1); await step("me", 1);
    q = await quick(p);
    ok(q.stack === 35, "two steps over 25bb: 35bb");
    await spotAgrees("the button first in with 35bb", "solved");
    await set({line: "raise"}); await who(2);
    await spotAgrees("... and against a cutoff raise with 35bb", "solved");
    await p.click(`#quick [data-qhand="${H.AQo}"]`); await settle(p);
    ok(/by rule/i.test(await slab(p, "#quick .slab")) && /rule written by hand/.test(await p.$eval("#quick .qgrid .foot", (e) => e.innerText)), "against a raise deeper than 25bb the answer is tagged as a rule, and the chart says so");
    await p.keyboard.press("Backspace");
    /* the next hand: your seat moves on, and a stack that was said goes with its player */
    await stack("me", 10); await set({line: "allin"}); await who(1); await stack(1, 6); await stack(4, 20); await stack("rest", 12);
    q = await quick(p);
    ok(same(q.their, {1: 6, 4: 20}) && q.rest === 12 && same(q.who, [1]), "a spot with three stacks said: " + JSON.stringify([q.their, q.rest]));
    await spotAgrees("... solved for them", "solved");
    await p.click("#btn-next");
    q = await quick(p);
    ok(q.seat === 2 && q.line === "open" && same(q.who, []) && same(q.their, {3: 20}) && q.rest === 12 && q.pad === null && q.r1 === null,
       "Next hand: the pot is empty, the small blind's stack has moved on with him, the stack of the player who was in the pot is forgotten: " + JSON.stringify([q.seat, q.their, q.rest]));
    /* the numbers of a spot the tables have, on demand: the same play, with its reason */
    await p.click("#btn-reset"); await p.click(`#quick [data-qhand="${H.A9o}"]`);
    ok((await how()) === "table" && !!(await p.$('#quick .slab [data-qact="why"]')), "a spot of the tables is answered at once, with a button for its numbers");
    const before = await chart();
    await p.click('#quick .slab [data-qact="why"]'); await settle(p);
    {
      const after = await chart(), text = await slab(p, "#quick .slab");
      ok((await how()) === "solved" && same(before, after) && /\d\.\d+bb of prize money/.test(text) && /A9o at equal stacks: /.test(text) && !(await p.$('#quick .slab [data-qact="why"]')),
         "... solved, it is the tables' chart hand for hand, and the answer has its number: " + text.slice(0, 140));
    }
    /* the quick view writes nothing of the table view's, and a reload comes back to it */
    const full = await p.evaluate(() => localStorage.getItem("menlo.hyper.v1"));
    await set({stage: "near"}); await stack("me", 8); await set({line: "raise"}); await who(1); await who(2); await set({size: 2.5}); await stack(1, 15); await stack("rest", 12);
    ok((await p.evaluate(() => localStorage.getItem("menlo.hyper.v1"))) === full, "nothing of the table view's is written from the quick view");
    await settle(p);
    q = await quick(p);
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    ok(same(await quick(p), q) && same(q.who, [1, 2]) && q.size === 2.5 && same(q.their, {1: 15}) && q.rest === 12, "a reload comes back to the quick view as it was, who is in and the stacks with it");
    await spotAgrees("... and the spot is solved again", "solved");
    await p.click("#btn-reset");
    q = await quick(p);
    ok(q.stage === "early" && q.seat === 3 && q.stack === 10 && q.kind === "unknown" && same(q.who, []) && same(q.their, {}) && q.rest === null, "Reset puts the quick view's choices back");
    /* what the page before this one kept: one seat, as "from" */
    await p.evaluate(() => localStorage.setItem("menlo.hyper.quick.v1", JSON.stringify({view: "quick", stage: "near", n: 6, seat: 5, stack: 12, line: "allin", from: 3, kind: "std", r1: null, r2: null, suited: false, level: 11})));
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    q = await quick(p);
    ok(q.seat === 5 && q.line === "allin" && same(q.who, [3]) && q.from === 3 && q.stack === 12 && q.kind === "std", "choices kept by the page before this one are taken over: the seat it named is the player in the pot");
    await spotAgrees("... and answered", "table");
    /* a swap back on the site: the page before keeps every word it finds in the store and changes its own (the
       seat it names, the stack).  Where it wrote last, its word stands */
    await set({stage: "near"}); await who(3); await who(2); await who(4); await stack(2, 5); await stack("rest", 12); await stack("me", 15);
    await settle(p);
    const mine = JSON.parse(await p.evaluate(() => localStorage.getItem("menlo.hyper.quick.v1")));
    ok(same(mine.who, [2, 4]) && mine.from === 2 && mine.mark === "6|5|allin|2|15" && mine.rest === 12 && mine.their[2] === 5, "the kept spot names its first seat for the page before, and is marked with what that page can change: " + mine.mark);
    await p.evaluate((kept) => localStorage.setItem("menlo.hyper.quick.v1", JSON.stringify(Object.assign({}, kept, {from: 4, stack: 10}))), mine);
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    q = await quick(p);
    ok(same(q.who, [4]) && q.stack === 10 && same(q.their, {}) && q.rest === null && q.seat === 5 && q.line === "allin" && q.stage === "near",
       "what the page before changed of a kept spot is its word (who moved in, the stack), and what was said of the others for the spot before is gone: " + JSON.stringify({who: q.who, stack: q.stack, their: q.their, rest: q.rest}));
    await spotAgrees("... and answered", "table");
    await p.click("#btn-reset");
    if (shots) await p.screenshot({path: path.join(shots, "quick-wide.png"), fullPage: true});
    await p.close();
  }

  /* ---------- the rules ---------- */
  if (part("rules")) {
    const p = await open();
    await tab(p, "rules");
    ok(await p.$$eval("#rules .rule", (els) => els.length) === 9 && same(await p.$$eval("#rules .rule .no", (els) => els.map((e) => e.textContent)), ["1", "2", "3", "4", "5", "6", "7", "8", "9"]), "nine rules, numbered");
    const rows = await p.$$eval("#rules .rrow", (els) => els.map((e) => ({q: JSON.parse(e.dataset.qgo), hands: e.dataset.hands, label: e.querySelector("b").textContent, share: e.querySelector("i").textContent,
                                                                          said: Array.from(e.querySelectorAll(".grp"), (g) => [g.querySelector("em").textContent, g.textContent.replace(g.querySelector("em").textContent, "").trim()])})));
    ok(rows.length === 24, "24 lines of hands: " + rows.length);
    let off = 0, shares = 0, groups = 0;
    for (const row of rows) {
      const ref = directQuick(row.q), R = inRange(row.hands), played = row.q.line === "raise" ? (c) => c === "ALLIN" : (c) => c !== "FOLD";
      let bad = 0, s = 0;
      for (let h = 0; h < 169; h++) { if ((R[h] > 0) !== played(ref.code[h])) bad++; if (played(ref.code[h])) s += E.COMBOS[h]; }
      if (bad) { off++; console.log(`    ${row.label} ${JSON.stringify(row.q)}: ${bad} hands off`); }
      if (row.share !== Math.round(100 * s / 1326) + "%") shares++;
      /* every hand under its own heading: pairs, aces, kings, queens, jacks, lower */
      for (const [head, text] of row.said) {
        if (text === "any") continue;
        for (const part of text.split(", ")) {
          const want = part[0] === part[1] ? "Pairs" : {A: "Aces", K: "Kings", Q: "Queens", J: "Jacks"}[part[0]] || "Lower";
          if (want !== head) groups++;
        }
      }
    }
    ok(off === 0, `every line's hands are the coach's answer at its table (${off} of ${rows.length} off)`);
    ok(shares === 0, `... and its number the share of hands (${shares} off)`);
    ok(groups === 0, `... every hand under its own heading (${groups} off)`);
    ok(rows.every((r) => r.q.kind === "unknown" || r.label === "Table that folds") && rows.filter((r) => r.q.kind === "std").length === 1, "the lines are for a table nothing is known about; one is marked as a table that folds");
    /* a tap on a line opens the quick view at its spot */
    for (const k of [0, 6, 12, 18, 23]) {
      await p.click(`#rules .rrow >> nth=${k}`);
      const q = await quick(p), want = rows[k].q;
      const there = q.view === "quick" && q.stage === want.stage && q.n === want.n && q.seat === want.seat && q.stack === want.stack && q.line === want.line && q.from === want.from && q.kind === want.kind;
      const cells = await p.$$eval("#quick .qgrid .cell", (els) => els.map((e) => e.className.split(" ")[1])), R = inRange(rows[k].hands);
      let bad = 0; for (let h = 0; h < 169; h++) if ((R[h] > 0) !== (want.line === "raise" ? cells[h] === "j" : cells[h] !== "f")) bad++;
      ok(there && bad === 0, `a tap on the line "${rows[k].label}" (${want.stage}, ${want.line}) opens Quick at that spot with the same hands`);
      await tab(p, "rules");
    }
    /* rule 9: stacks far apart, in the coach's own numbers */
    {
      const rule9 = await p.$eval("#rule-9", (e) => e.innerText.replace(/\s+/g, " "));
      const pct = (q) => { const o = directQuick(Object.assign({kind: "unknown", n: 6, their: {}, rest: null, size: 2, who: []}, q)); let t = 0; for (let x = 0; x < 169; x++) if (o.code[x] !== "FOLD") t += E.COMBOS[x]; return Math.round(100 * t / 1326); };
      const cover = pct({stage: "bubble", seat: 3, line: "open", stack: 20, rest: 12, their: {4: 6, 5: 6}}), level = pct({stage: "bubble", seat: 3, line: "open", stack: 12});
      ok(/button with 20 big blinds against blinds of 6 moves in with two hands in three; with 12 big blinds each, with about one in eight/.test(rule9) && cover >= 62 && cover <= 72 && level >= 10 && level <= 16,
         `rule 9: on the bubble the button that covers short blinds moves in with ${cover} hands in 100, with 12 big blinds each with ${level}`);
      const three = pct({stage: "near", seat: 5, line: "allin", who: [3], stack: 15, their: {3: 3}}), five = pct({stage: "near", seat: 5, line: "allin", who: [3], stack: 15, their: {3: 5}}), equal = pct({stage: "near", seat: 5, line: "allin", who: [3], stack: 15});
      ok(/big blind with 15 big blinds calls an all-in of 3 with any two cards, and one of 5 with nearly every second hand/.test(rule9) && three === 100 && five >= 42 && five <= 50 && equal < 15,
         `... near the money the big blind that covers calls an all-in of 3bb with every hand (${three}) and one of 5bb with nearly every second (${five}); with 15bb each it would be ${equal}`);
      ok(/let that player go out first/.test(rule9) && /In Quick, tap who has more chips, under the stack/.test(rule9) && /say each stack/.test(rule9), "... and it sends to Quick, where who has more chips is said");
    }
    /* the keys do nothing here, and nothing is written but the view */
    const before = await p.evaluate(() => [localStorage.getItem("menlo.hyper.v1"), localStorage.getItem("menlo.hyper.quick.v1")]);
    await p.keyboard.press("a"); await p.keyboard.press("n"); await p.keyboard.press("Backspace");
    ok(same(await p.evaluate(() => [localStorage.getItem("menlo.hyper.v1"), localStorage.getItem("menlo.hyper.quick.v1")]), before), "the keys do nothing in the rules");
    /* the review of the player's own tournaments, as its file has it (words alone: the tests hold it to that) */
    const Review = require(path.join(hyper, "review.js"));
    if (Review) {
      const real = await p.$$eval("#leaks-card .leak", (els) => els.map((e) => ({title: e.querySelector("h3").textContent.replace(/^\d+/, ""), tag: e.querySelector(".tag").textContent, hands: Array.from(e.querySelectorAll(".lhands span"), (x) => x.textContent), text: e.innerText.replace(/\s+/g, " "), cls: e.className})));
      ok(real.length === Review.mistakes.length && real.every((m, i) => { const w = Review.mistakes[i]; return m.title === w.title && m.tag.toUpperCase() === w.tag.toUpperCase() && same(m.hands, w.hands) && m.text.includes(w.seen) && m.text.includes(w.cost) && m.text.includes(w.fix) && m.cls.includes(w.level); }),
         `the ${Review.mistakes.length} mistakes of the review are shown as its file has them, part for part`);
      const card = await p.$eval("#leaks-card", (e) => e.innerText.replace(/\s+/g, " "));
      ok(card.includes(Review.head) && card.includes(Review.note) && Review.right.every((t) => card.includes(t)), "... with its head, what is done right and its note");
      ok(Review.mistakes.every((m) => m.short && m.short.length <= 100 && m.fix.length > m.short.length && Number.isInteger(m.rule) && m.rule >= 1 && m.rule <= 9 && ["bad", "mid", "low"].includes(m.level) && m.hands.every((h) => h in E.HAND_INDEX)),
         "every mistake has a line in short, the rule it belongs to, and hands that are hands: " + Review.mistakes.map((m) => m.short.length).join(", ") + " letters");
      /* the first mistake's hands are one seat's, and the coach's: the button with 20bb against a hijack all-in of 8 */
      const first = Review.mistakes[0], played = (stage) => directQuick({stage, kind: "unknown", n: 6, seat: 3, line: "allin", who: [1], stack: 20, their: {1: 8}, rest: null, size: 2});
      if (/On the button with about 20 big blinds against a hijack all-in of about 8/.test(first.fix)) {
        const fits = (o, text) => { const r = G.parseRange(text); let off = 0; for (let h = 0; h < 169; h++) if ((o.code[h] !== "FOLD") !== (r[h] > 0) && !o.close[h]) off++; return off === 0; };
        const early = played("early"), near = played("near");
        ok(/55\+, A8s\+, A9o\+ and KJs\+ early on; near the money 77\+ and ace-ten or better/.test(first.fix) && fits(early, "55+, A8s+, A9o+, KJs+") && fits(near, "77+, ATs+, ATo+") && early.code[E.HAND_INDEX.A5s] === "FOLD" && near.code[E.HAND_INDEX.A5s] === "FOLD",
           "the first mistake's hands are the coach's for the seat it names (the button with 20bb against a hijack all-in of 8), early and near the money; a small suited ace folds");
      }
    }
    /* the short list on a phone, and its way to a rule */
    await p.setViewportSize({width: 390, height: 800});
    ok(await p.$$eval("#rules .rshort .rtoc:not(.leaks) li", (els) => els.length) === 9 && await p.$$eval("#rules .rshort .rtoc.leaks li", (els) => els.length) === (Review ? Review.mistakes.length : 0),
       "on a phone the rules come first in short, a line each, and the mistakes of the review after them");
    await p.click('#rules .rshort [data-rjump="rule-5"]');
    await p.waitForTimeout(700);
    ok(await p.evaluate(() => { const b = document.getElementById("rule-5").getBoundingClientRect(); return b.top > -40 && b.top < 500; }), "a tap on a line of the list goes to its rule");
    for (const width of [390, 320]) {
      await p.setViewportSize({width, height: 800});
      const cut = await p.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll("#rules .rrow b, #rules .rrow .grp, #rules h3, #rules .rtoc button span, #tabs .tab b, #tabs .tab span")) if (el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent.slice(0, 30));
        for (const row of document.querySelectorAll("#rules .rrow")) {
          const b = row.querySelector("b").getBoundingClientRect(), hd = row.querySelector(".hd").getBoundingClientRect();
          if (b.bottom > hd.top + 2 && b.right > hd.left + 1) bad.push("over its hands: " + row.querySelector("b").textContent);
        }
        return bad;
      });
      ok(cut.length === 0 && (await over(p)) === 0, `${width} wide: no word of the rules is cut or lies over another, and nothing runs off the side${cut.length ? ": " + cut.slice(0, 4).join("; ") : ""}`);
    }
    if (shots) await p.screenshot({path: path.join(shots, "rules-phone.png"), fullPage: true});
    await p.close();
    /* without a review the second card says how one is made */
    {
      const none = await browser.newContext({viewport: {width: 1280, height: 900}});
      if (oneFile) await none.addInitScript(() => { Object.defineProperty(window, "HYPER_REVIEW", {get: () => null, set: () => {}, configurable: true}); });
      else await none.route(/hyper\/review\.js/, (route) => route.fulfill({contentType: "text/javascript", body: "window.HYPER_REVIEW = null;"}));
      const p0 = await none.newPage();
      p0.on("pageerror", (e) => errors.push(e.message));
      await p0.goto(page0); await p0.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
      await p0.click('[data-tab="rules"]');
      const leaks = await p0.$eval("#leaks-card", (e) => e.innerText.replace(/\s+/g, " "));
      ok(/Nothing yet/.test(leaks) && /hand history/.test(leaks) && /summary/.test(leaks) && (await p0.$$("#leaks-card .leak")).length === 0, "without a review the page says how one is made");
      await none.close();
    }
    /* with a review: the mistakes as the file has them */
    const review = {head: "One tournament, forty decisions before the flop.", mistakes: [
      {title: "Calling an all-in with a weak ace", tag: "costs the most", level: "bad", short: "Fold A8o and worse to an early all-in.", hands: ["A6o", "A4s"], seen: "Three calls that are folds, in twelve all-ins faced.", cost: "About 9% of a buy-in a tournament.", fix: " In the big blind against a first-seat all-in with 10bb: 44+, A7s+, A9o+.", rule: 3},
      {title: "Folding the small blind", tag: "costs little", level: "low", short: "Move in with six hands in ten.", hands: ["T8o"], seen: "Four folds in nine.", cost: "About 1% of a buy-in.", fix: " Any ace, any king, most queens.", rule: 2}],
      right: ["All-in or fold as the shape."], note: "A cost is what a play gives up on average."};
    const withReview = await browser.newContext({viewport: {width: 1280, height: 900}});
    if (oneFile) await withReview.addInitScript((rv) => { Object.defineProperty(window, "HYPER_REVIEW", {get: () => rv, set: () => {}, configurable: true}); }, review);
    else await withReview.route(/hyper\/review\.js/, (route) => route.fulfill({contentType: "text/javascript", body: `window.HYPER_REVIEW = ${JSON.stringify(review)};`}));
    const p2 = await withReview.newPage();
    p2.on("pageerror", (e) => errors.push(e.message));
    await p2.goto(page0); await p2.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    ok(/your mistakes/i.test(await p2.$eval('[data-tab="rules"]', (e) => e.innerText)), "with a review the tab says so");
    await p2.click('[data-tab="rules"]');
    const shown = await p2.$$eval("#leaks-card .leak", (els) => els.map((e) => ({title: e.querySelector("h3").textContent.replace(/^\d+/, ""), tag: e.querySelector(".tag").textContent, hands: Array.from(e.querySelectorAll(".lhands span"), (x) => x.textContent), text: e.innerText.replace(/\s+/g, " "), cls: e.className})));
    ok(shown.length === 2 && shown.every((m, i) => m.title === review.mistakes[i].title && m.tag === review.mistakes[i].tag && same(m.hands, review.mistakes[i].hands) && m.text.includes(review.mistakes[i].seen) && m.text.includes(review.mistakes[i].cost) && m.text.includes(review.mistakes[i].fix.trim()) && m.cls.includes(review.mistakes[i].level)), "the mistakes are shown as the review's file has them, part for part");
    ok(/One tournament, forty decisions/.test(await p2.$eval("#leaks-card", (e) => e.innerText)) && /All-in or fold as the shape/.test(await p2.$eval("#leaks-card .good", (e) => e.innerText)), "... with its head and what is done right");
    await p2.click('#leaks-card .leak [data-rjump="rule-3"]'); await p2.waitForTimeout(600);
    ok(await p2.evaluate(() => { const b = document.getElementById("rule-3").getBoundingClientRect(); return b.top > -40 && b.top < 600; }), "a mistake's button goes to its rule");
    await withReview.close();
  }

  /* ---------- narrow windows ---------- */
  for (const [width, height] of [[390, 844], [320, 640]]) {
    const p = await open(width, height);
    ok((await over(p)) === 0, `${width} wide, the quick view: nothing runs off the side`);
    if (!oneFile) ok((await p.$$eval("nav.twogames > *", (els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length)) === 0, `${width} wide: neither name in the row of games is cut`);
    await p.click('[data-qrank="0"]'); await p.click('[data-qrank="4"]');
    {
      const order = await p.evaluate(() => { const y = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + window.scrollY : -1; }; return [y("#quick .qans"), y("#quick .qin"), y("#quick .qgrid"), y("#quick .qmat"), y("#quick .clock")]; });
      ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), `${width} wide: the answer first, then the choices, the chart, the tables and the clock: ${order.map(Math.round).join(" ")}`);
      const cut = await p.evaluate(() => Array.from(document.querySelectorAll("#quick .qm th, #quick .qm td button, #quick .chip, #quick .slab .verb, #tabs .tab b"), (e) => (e.scrollWidth > e.clientWidth + 1 ? e.textContent : null)).filter(Boolean));
      ok(cut.length === 0, `${width} wide: no word of the quick view is cut${cut.length ? ": " + cut.slice(0, 5).join("; ") : ""}`);
    }
    await p.keyboard.press("n"); await p.keyboard.press("n"); await p.keyboard.press("n"); await p.keyboard.press("n");
    {
      const tops = await p.$$eval("#quick .slab .whom .chip", (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      ok(tops.length === 5 && new Set(tops).size === 1, `${width} wide: the five seats of "Who moved all-in?" stand in one row`);
    }
    await tab(p, "full");
    await p.click('[data-rank="0"]'); await p.click('[data-rank="4"]'); await settle(p);
    ok((await over(p)) === 0, `${width} wide, the table view: nothing runs off the side`);
    {
      const cut = await p.evaluate(() => Array.from(document.querySelectorAll("#inputs .chip, #inputs .sname, #inputs .prof, #inputs .num span, #answer .verb, #tabs .tab b"), (e) => (e.scrollWidth > e.clientWidth + 1 ? e.textContent : null)).filter(Boolean));
      ok(cut.length === 0, `${width} wide: no word of the table view is cut${cut.length ? ": " + cut.slice(0, 5).join("; ") : ""}`);
      const box = await p.$eval("#clock .clock p.rule", (e) => { const b = e.getBoundingClientRect(); return [b.width, b.height]; });
      ok(box[0] > 180 && box[1] < 140, `${width} wide: the clock's sentence is a paragraph: ${box.map(Math.round).join("x")}`);
    }
    /* Seven to nine players: the first seats have longer names, and every row of the stacks (seat, kind of
       player, stack with its two buttons, out) stays in its column.  Page 1 scrolled sideways at 320 wide with
       eight and nine players. */
    for (const n of [9, 8, 7, 6]) {
      await p.evaluate((n) => window.MenloHyper.set({n, seat: 1, stacks: Array(n).fill(12.5), prof: ["unknown", "std", "chips", "tight", "station", "wild", "passive", "unknown", "station"].slice(0, n), line: "open", who: [], edit: 2}), n);
      await settle(p);
      const m = await p.evaluate(() => {
        const box = document.querySelector(".sstacks.six").getBoundingClientRect(), rows = Array.from(document.querySelectorAll(".sstacks.six .srow"));
        return {rows: rows.length, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                past: Math.round(Math.max(...rows.map((r) => Math.max(...Array.from(r.children, (c) => c.getBoundingClientRect().right)))) - box.right),
                cut: Array.from(document.querySelectorAll(".sstacks.six .prof, .sstacks.six .sname"), (e) => (e.scrollWidth > e.clientWidth + 1 ? e.textContent : null)).filter(Boolean)};
      });
      ok(m.rows === n && m.over === 0 && m.past <= 0 && m.cut.length === 0, `${width} wide, ${n} players: every row of the stacks is inside its column, with no name and no kind of player cut (the page over by ${m.over}, a row past its column by ${m.past}${m.cut.length ? ", cut: " + m.cut.join("; ") : ""})`);
    }
    if (shots) await p.screenshot({path: path.join(shots, `full-${width}.png`), fullPage: true});
    await p.close();
  }

  ok(errors.length === 0, "no error in the page" + (errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""));
  await browser.close();
  console.log(`${checks} checks, ${fails.length} failed`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
