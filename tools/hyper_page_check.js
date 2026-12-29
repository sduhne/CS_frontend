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
/* ... and for a spot of the quick view: every player with the stack in play, the stage's usual moment */
function directQuick(q) {
  const kind = q.n === 2 ? null : q.kind === "std" ? null : G.PROFILES.unknown;
  const line = q.line === "raise" && q.stack < 6 ? "allin" : q.line;
  const t = C.table({stacks: Array(q.n).fill(q.stack), ante: G.ANTE, tour: G.stageTour(q.n === 2 ? "final" : q.stage, q.n), profiles: Array(q.n).fill(kind)});
  const a = t.ask(Object.assign({hero: q.seat, line}, line === "open" ? {} : {from: [q.from]}, line === "raise" ? {size: 2} : {}));
  while (!a.step(1000)) { /* until it is solved */ }
  return a.answer();
}
const inRange = (text) => (text ? G.parseRange(text) : new Float64Array(169));
/* the page's own class for each play, in both charts */
const KIND = {FOLD: "f", CHECK: "k", CALL: "c", LIMP: "c", RAISE: "r", RAISE_CALL: "rc", ALLIN: "j"};

(async () => {
  const browser = await chromium.launch();
  const errors = [];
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
  const settle = (p) => p.waitForFunction(() => window.MenloHyper.view() !== "full" || window.MenloHyper.settled(), null, {timeout: 120000});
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
    ok(same(st.stacks, [15, 15, 15, 15, 15, 15]) && q.view === "quick" && q.stage === "early" && q.n === 6 && q.seat === 0 && q.stack === 10 && q.line === "open", "a store that is no table is a fresh start: " + JSON.stringify([q.view, q.stage, q.n, q.seat, q.stack, q.line]));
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
    ok(q.view === "quick" && q.stage === "early" && q.n === 6 && q.seat === 3 && q.stack === 10 && q.line === "open" && q.kind === "unknown", "the quick view starts on the button of six with 10bb, early, at an unknown table");
    ok(/of hands play/i.test(await slab(p, "#quick .slab")), "without cards it says how many hands play: " + (await slab(p, "#quick .slab")).slice(0, 80));
    const set = (patch) => p.click(`#quick [data-q='${JSON.stringify(patch)}']`);
    const chart = () => p.$$eval("#quick .qgrid .cell", (els) => els.map((e) => e.className.split(" ")[1]));
    const LETTER = KIND;
    const spotAgrees = async (what) => {
      q = await quick(p);
      const ref = directQuick(q), cells = await chart();
      let off = 0; for (let h = 0; h < 169; h++) if (cells[h] !== LETTER[ref.code[h]]) off++;
      ok(cells.length === 169 && off === 0, `${what}: the chart is the coach's answer at equal stacks (${off} of 169 off)`);
      /* the range in words, read back */
      const words = await p.$$eval("#quick .qwords", (els) => els.map((e) => [e.querySelector("b") ? e.querySelector("b").textContent : "", e.textContent.replace(e.querySelector("b") ? e.querySelector("b").textContent : "", "").trim()]));
      const said = new Float64Array(169);
      for (const [, text] of words) { if (/any two cards/.test(text)) said.fill(1); else if (!/Every hand folds/.test(text)) { const R = inRange(text); for (let h = 0; h < 169; h++) if (R[h]) said[h] = 1; } }
      let other = 0; for (let h = 0; h < 169; h++) if ((said[h] > 0) !== (ref.code[h] !== "FOLD")) other++;
      ok(other === 0, `${what}: the hands in words are the chart's (${other} off)`);
      return ref;
    };
    await spotAgrees("the button of six, 10bb, early");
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
    /* next hand round the table to the big blind, where the tab asks who it was */
    await p.click("#btn-next"); q = await quick(p);
    ok(q.seat === 2 && q.line === "open", "Next hand moves the seat on: the cutoff");
    await p.keyboard.press("n"); await p.keyboard.press("n"); await p.keyboard.press("n");
    q = await quick(p);
    ok(q.seat === 5 && q.line === "allin" && q.from === null, "... round to the big blind, which is never first in");
    ok(/Who moved all-in\?/i.test(await slab(p, "#quick .slab")) && !(await p.$("#quick .qgrid")), "in the big blind the quick view asks who moved all-in, and shows no chart until told");
    ok(same(await p.$$eval("#quick .slab .whom .chip", (els) => els.map((e) => e.textContent)), ["UTG", "HJ", "CO", "BTN", "SB"]), "... offering the five seats before it");
    await p.click('#quick .slab .whom .chip:nth-child(4)');
    q = await quick(p);
    ok(q.from === 3, "a tap names the seat: the button");
    await spotAgrees("the big blind against the button's all-in");
    /* spots through the buttons: stages, kinds, players, lines, stacks */
    const go = async (patches) => { for (const x of patches) await set(x); };
    await go([{stage: "bubble"}]); await spotAgrees("... on the bubble");
    await go([{kind: "std"}]); await spotAgrees("... at a table that folds for the prizes");
    await go([{seat: 3}, {line: "open"}, {stack: 5}]); await spotAgrees("the button first in with 5bb on the bubble, a table that folds");
    await go([{kind: "unknown"}, {stage: "money"}, {stack: 15}]); await spotAgrees("the button first in with 15bb in the money");
    await go([{stage: "near"}, {seat: 4}, {line: "raise"}]);
    ok(/Who raised\?/i.test(await slab(p, "#quick .slab")), "a raise before the small blind: the quick view asks who raised");
    await go([{from: 3}]); await spotAgrees("the small blind against the button's raise, near the money");
    await go([{stack: 4}]);
    ok(/read as an all-in/.test(await p.$eval("#quick .qin", (e) => e.innerText)), "a raise with 4bb in play is read as the all-in");
    await spotAgrees("... and answered as one");
    await go([{stack: 25}, {seat: 5}]);
    ok((await quick(p)).from === null, "another seat of yours: the seat it came from is asked again");
    await go([{from: 0}]); await spotAgrees("the big blind against a first-seat raise with 25bb");
    await go([{n: 4}, {stage: "final"}, {seat: 1}, {line: "open"}, {stack: 8}]); await spotAgrees("four left at the final table, the button first in with 8bb");
    await go([{n: 3}, {seat: 2}, {line: "allin"}, {from: 1}, {stack: 12}]); await spotAgrees("three left, the big blind against the small blind's all-in");
    await go([{n: 2}]);
    q = await quick(p);
    ok(q.n === 2 && !(await p.$("#quick .qkinds")), "the last two: no kind of table is asked, it is chips again");
    await go([{seat: 0}, {line: "open"}, {stack: 10}]);
    const hu = await spotAgrees("heads-up, the small blind first");
    ok(hu.code.filter((c) => c !== "FOLD").length > 80, "... which plays most of its hands");
    await go([{stage: "early"}]);
    q = await quick(p);
    ok(q.n === 3, "two players are the end of a tournament: another stage has three or more: " + q.n);
    /* the table of widths, and the same spot through the tournament */
    await go([{n: 6}, {seat: 3}, {line: "open"}, {stack: 10}, {stage: "early"}, {kind: "unknown"}]);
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
      await spotAgrees("the first seat with 4bb on the bubble, a table that folds");
      const names = await p.$$eval("#quick .qst .qm tbody th", (els) => els.map((e) => [e.textContent, e.scrollWidth <= e.clientWidth + 1]));
      ok(same(names, [["Unknown", true], ["Folding", true]]), "the table of stages names its two rows, neither cut");
    }
    /* the quick view writes nothing of the table view's, and a reload comes back to it */
    const full = await p.evaluate(() => localStorage.getItem("menlo.hyper.v1"));
    await go([{stage: "near"}, {stack: 8}]);
    ok((await p.evaluate(() => localStorage.getItem("menlo.hyper.v1"))) === full, "nothing of the table view's is written from the quick view");
    q = await quick(p);
    await p.reload(); await p.waitForFunction(() => window.MenloHyper && document.querySelector("#tabs .tab"));
    ok(same(await quick(p), q), "a reload comes back to the quick view as it was");
    await p.click("#btn-reset");
    q = await quick(p);
    ok(q.stage === "early" && q.seat === 3 && q.stack === 10 && q.kind === "unknown", "Reset puts the quick view's choices back");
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
    /* the keys do nothing here, and nothing is written but the view */
    const before = await p.evaluate(() => [localStorage.getItem("menlo.hyper.v1"), localStorage.getItem("menlo.hyper.quick.v1")]);
    await p.keyboard.press("a"); await p.keyboard.press("n"); await p.keyboard.press("Backspace");
    ok(same(await p.evaluate(() => [localStorage.getItem("menlo.hyper.v1"), localStorage.getItem("menlo.hyper.quick.v1")]), before), "the keys do nothing in the rules");
    /* without a review the second card says how one is made */
    const leaks = await p.$eval("#leaks-card", (e) => e.innerText.replace(/\s+/g, " "));
    ok(/Nothing yet/.test(leaks) && /hand history/.test(leaks) && /summary/.test(leaks), "without a review the page says how one is made");
    /* the short list on a phone, and its way to a rule */
    await p.setViewportSize({width: 390, height: 800});
    ok(await p.$$eval("#rules .rshort .rtoc li", (els) => els.length) === 9, "on a phone the rules come first in short, a line each");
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
