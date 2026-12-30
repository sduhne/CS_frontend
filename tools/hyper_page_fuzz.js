// Random taps on the Daily Hyper page, in a headless browser:
//     NODE_PATH=$(npm root -g) node tools/hyper_page_fuzz.js [seed] [taps] [page.html] [--table]
// Taps at random on everything the page offers, in its views, with a reload now and then.  After every tap the
// page is held to its rules (one view at a time, a spot that can be one, a store that holds what the window
// holds, no error), and every so often the chart on the page is compared with the coach asked directly in Node
// about the table the taps describe: who is in the pot, and every stack that was said.
// The page as it is served has the quick view and the rules.  --table: with the table view as well (the page
// no longer offers it; its own checks still bring it back), and all 169 hands of its answers asked again.
"use strict";
const path = require("path");
const { chromium } = require("playwright");
const root = path.join(__dirname, ".."), six = path.join(root, "guide", "six"), hyper = path.join(root, "guide", "hyper");
const Spin6 = require(path.join(six, "engine.js")), G = require(path.join(hyper, "coach.js"));
const E = Spin6.create(require(path.join(six, "eq.js")), require(path.join(six, "three.js")), require(path.join(hyper, "deck.js")));
const C = G.create(E);

const argv = process.argv.slice(2).filter((a) => a !== "--table"), TABLE = process.argv.includes("--table");
let seed = (Number(argv[0]) || 1) >>> 0;
const taps = Number(argv[1]) || 300;
const page0 = "file://" + path.resolve(argv[2] || path.join(root, "guide", "hyper.html"));
const SP = require(path.join(six, "spot.js")), QK = require(path.join(hyper, "quick.js"));
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const KIND = {FOLD: "f", CHECK: "k", CALL: "c", LIMP: "c", RAISE: "r", RAISE_CALL: "rc", ALLIN: "j"};
const prof = (name) => { if (name === "std") return null; const P = G.PROFILES[name]; return P.chips ? {bet: P.bet, call: P.call, chips: P.chips} : {bet: P.bet, call: P.call}; };
const fails = [];
let checks = 0, asked = 0, charts = 0, solved = 0, reloads = 0;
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
/* The coach asked about the table the quick view's choices describe.  The table is worked out here, not by the
   page's code.  One stack for the table: every player has it, and whoever was said to have more chips has
   twice as many (the nearest stack the page can have).  Each stack said: your stack; a player's own where it
   was said; every other player's where that was; otherwise yours.  A raise of two fifths of the raiser's
   chips or more is his all-in. */
const twice = (v) => SP.LADDER.reduce((a, t) => (Math.abs(t - 2 * v) < Math.abs(a - 2 * v) - 1e-9 ? t : a), SP.LADDER[0]);
const saidQuick = (q) => q.rest != null || Object.keys(q.their || {}).length > 0;
const tableQuick = (q) => Array.from({length: q.n}, (_, k) => (saidQuick(q) ? (k === q.seat ? q.stack : q.their[k] != null ? q.their[k] : q.rest != null ? q.rest : q.stack)
                                                                          : q.cover === (k === q.seat ? "me" : "they") ? twice(q.stack) : q.stack));
function directQuick(q) {
  const kind = q.n === 2 || q.kind === "std" ? null : G.PROFILES.unknown;
  const stacks = tableQuick(q);
  const who = q.who.slice(), sorted = who.slice().sort((x, y) => x - y);
  let behind = 0;
  for (let k = q.seat + 1; k < q.n; k++) behind = Math.max(behind, stacks[k]);
  const deep = Math.min(stacks[q.seat], behind) >= 25, own = q.n > 2 && q.seat === q.n - 2 ? (deep ? 3 : 2.5) : deep ? 2.2 : 2;
  const ask = q.line === "open" ? {line: "open"}
    : q.line === "allin" ? {line: "allin", from: sorted}
    : q.line === "raise" ? (q.size >= 0.4 * stacks[who[0]] ? {line: "allin", from: sorted} : {line: "raise", from: who, size: q.size})
    : q.line === "limp" ? {line: "limp", limpers: sorted}
    : {line: "re_allin", from: sorted, size: own};
  const t = C.table({stacks, ante: G.ANTE, tour: G.stageTour(q.n === 2 ? "final" : q.stage, q.n), profiles: Array(q.n).fill(kind)});
  const a = t.ask(Object.assign({hero: q.seat}, ask));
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
/* what a spot of the quick view has to be, whatever was tapped */
function soundQuick(q) {
  const bad = [];
  if (!["quick", "full", "rules"].includes(q.view)) bad.push("view " + q.view);
  if (!G.STAGE_KEYS.includes(q.stage)) bad.push("stage " + q.stage);
  if (!(q.n >= (q.stage === "final" ? 2 : 3) && q.n <= 6)) bad.push(`players ${q.n} at stage ${q.stage}`);
  if (!(q.seat >= 0 && q.seat < q.n)) bad.push("seat " + q.seat);
  if (!SP.LADDER.includes(q.stack)) bad.push("stack " + q.stack);
  if (!["open", "allin", "raise", "limp", "mine"].includes(q.line)) bad.push("line " + q.line);
  if (!Array.isArray(q.who) || new Set(q.who).size !== q.who.length) bad.push("who " + JSON.stringify(q.who));
  else {
    const before = ["allin", "raise", "limp"].includes(q.line);
    if (q.line === "open" && (q.who.length || q.seat === q.n - 1)) bad.push(`nobody in, with ${JSON.stringify(q.who)} named in seat ${q.seat} of ${q.n}`);
    if (before && q.seat === 0) bad.push("somebody before the first seat");
    if (q.line === "mine" && q.seat === q.n - 1) bad.push("the big blind's raise with nobody behind");
    for (const k of q.who) if (!(before ? k >= 0 && k < q.seat : q.line === "mine" ? k > q.seat && k < q.n : false)) bad.push(`the line ${q.line} names seat ${k} from seat ${q.seat} of ${q.n}`);
    if (q.line !== "raise" && q.who.some((k, i) => i && k < q.who[i - 1])) bad.push("seats out of the order of play: " + q.who);
    if (q.line === "raise" && q.who.slice(1).some((k, i, a) => i && k < a[i - 1])) bad.push("callers out of the order of play: " + q.who);
    if (q.from !== (q.who.length ? q.who[0] : null)) bad.push(`from ${q.from} beside who ${q.who}`);
  }
  for (const k of Object.keys(q.their || {})) if (!(+k >= 0 && +k < q.n && +k !== q.seat && SP.LADDER.includes(q.their[k]))) bad.push(`a stack of ${q.their[k]} for seat ${k}`);
  if (!(q.rest === null || SP.LADDER.includes(q.rest))) bad.push("the others' stack " + q.rest);
  if (![2, 2.5, 3, 4].includes(q.size)) bad.push("a raise to " + q.size);
  if (!(q.pad === null || q.pad === "rest" || (Number.isInteger(q.pad) && q.pad >= 0 && q.pad < q.n && q.pad !== q.seat))) bad.push("the stack pad of " + q.pad);
  /* one stack for the table, with a word for who has more chips; or each stack said (more), and then no word.
     A stack that was said for another player shows: the row of the others is on */
  if (typeof q.more !== "boolean") bad.push("more " + q.more);
  if (![null, "they", "me"].includes(q.cover)) bad.push("who has more: " + q.cover);
  if (q.more && q.cover !== null) bad.push("each stack is said, and who has more as well: " + q.cover);
  if (!q.more && saidQuick(q)) bad.push("a stack was said for another player, and the row of the others is off");
  if (!q.more && q.pad !== null) bad.push("one stack for the table, and a stack pad open for " + q.pad);
  return bad;
}
/* the spot as the store may keep it: what the window holds, but for what is not kept (which stack pad is open) */
const kept = (q) => { const o = Object.assign({}, q); delete o.pad; return JSON.stringify(o); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: pick([{width: 1280, height: 900}, {width: 390, height: 844}, {width: 320, height: 640}])});
  if (TABLE) await ctx.addInitScript(() => { window.MENLO_TABLE = true; });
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
    kept: [localStorage.getItem("menlo.hyper.v1"), localStorage.getItem("menlo.hyper.quick.v1")], question: !!document.querySelector("#answer .slab.asking"), qquestion: !!document.querySelector("#quick .slab.asking"),
    tabs: Array.from(document.querySelectorAll("#tabs .tab"), (e) => e.dataset.tab),
    row: !!document.querySelector("#quick .qwhose"), covers: Array.from(document.querySelectorAll("#quick .qcovers .chip"), (e) => (e.classList.contains("on") ? "!" : "") + e.textContent).join(),
    head: (Array.from(document.querySelectorAll("#quick .qin .field .eyebrow"), (e) => e.textContent).find((t) => /stack in play|your stack/i.test(t)) || ""),
    said: Array.from(document.querySelectorAll("#quick .qwhose .chip.said"), (e) => e.dataset.qpad), inpot: Array.from(document.querySelectorAll("#quick .qwhose .chip.inpot"), (e) => +e.dataset.qpad),
    mine: Array.from(document.querySelectorAll("#quick [data-qstack*='\"me\"'].on"), (e) => e.textContent)}));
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
    } else if (r < 0.45 && await page.$("#quick .qin")) {
      /* the quick view's own choices get a share of their own: who is in the pot, whose stack, which stack */
      const els = await page.$$(pick(["#quick [data-qwho]", "#quick [data-qwho]", "#quick .qwhose [data-qpad]", "#quick .qcovers [data-q]", "#quick .qcovers [data-q]", "#quick .qmore", "#quick [data-qstack]", "#quick [data-qstack]", "#quick [data-qstep]",
                                       "#quick .qlines [data-q]", "#quick .qsizes [data-q]"]) + ":visible");
      if (els.length) {
        const el = pick(els);
        what = await el.evaluate((e) => (e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30) + " " + JSON.stringify(Object.assign({}, e.dataset)).slice(0, 80));
        await el.click({timeout: 5000}).catch(() => {});
      }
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
    ok(now.tabs.slice().sort().join() === (TABLE ? "full,quick,rules" : "quick,rules") && (TABLE || v !== "full"), `${where}: the page has the tabs it is served with (${now.tabs.join(", ")}), and is in one of them (${v})`);
    ok(now.over <= 0, `${where}: the page runs off the side by ${now.over}px`);
    const bad = sound(now.state).concat(soundQuick(now.quick));
    ok(bad.length === 0, `${where}: ${bad.join("; ")}`);
    /* (the page writes nothing until a tap changes something: until then the view is the one it opens on) */
    ok(now.kept[1] === null ? v === "quick" : JSON.parse(now.kept[1]).view === v, `${where}: the store names the view that is open, or is still empty in the view the page opens on`);
    ok(now.kept[1] === null || kept(JSON.parse(now.kept[1])) === kept(now.quick), `${where}: the store holds the spot the window holds\n      store  ${now.kept[1]}\n      window ${JSON.stringify(now.quick)}`);
    if (v === "full") {
      ok(now.kept[0] !== null && JSON.stringify(JSON.parse(now.kept[0])) === JSON.stringify(now.state), `${where}: the store holds the table the window holds`);
      const many = now.state.line !== "open" && (now.state.line === "re_allin" ? now.state.n - 1 - now.state.seat : now.state.seat) > 1;
      ok(now.question === now.asks && (!now.asks || many), `${where}: the page asks who it was exactly where more than one seat can be meant and none was named`);
    }
    if (v === "quick" && !bad.length) {
      const q = now.quick, asks = q.line !== "open" && q.who.length === 0;
      ok(now.qquestion === asks, `${where}: the quick view asks who it was exactly where nobody was named (${q.line}, ${JSON.stringify(q.who)})`);
      /* the row of the others: the stacks that were said, and the players in the pot */
      const said = Object.keys(q.their).sort().concat(q.rest !== null ? ["rest"] : []).sort().join(), pot = q.more ? q.who.slice().sort((x, y) => x - y).join() : "";
      /* one stack for the table: "Stack in play", the three words for who has more with the said one lit, and
         no row of the others; each stack said: "Your stack", the row, and no such words */
      const lit = q.cover === "they" ? "About the same,!They do,I do" : q.cover === "me" ? "About the same,They do,!I do" : "!About the same,They do,I do";
      ok(q.more ? now.row && now.covers === "" && /your stack/i.test(now.head) : !now.row && now.covers === lit && /stack in play/i.test(now.head),
         `${where}: the stack is asked as it is said (${q.more ? "each stack" : "one stack, who has more: " + q.cover}; on the page "${now.head}", ${now.row ? "the" : "no"} row of the others, "${now.covers}")`);
      ok(now.said.slice().sort().join() === said && now.inpot.slice().sort((x, y) => x - y).join() === pot, `${where}: the row of the others marks the stacks that were said (${now.said} for ${said}) and the players in the pot (${now.inpot} for ${pot})`);
      ok(now.mine.length === 1 && Number(now.mine[0]) === q.stack, `${where}: your stack is the one button that is lit (${now.mine} for ${q.stack})`);
    }
    /* every so often: the answer against the coach asked directly (a spot of the quick view that has to be
       solved more often than one the tables have) */
    const solves = v === "quick" && await page.evaluate(() => { const a = window.MenloHyper.quickAnswer(); return !!(a.working || a.out); });
    if (rnd() < (solves ? 0.3 : 0.07)) {
      if (v === "full" && !now.asks) {
        await page.waitForFunction(() => window.MenloHyper.settled(), null, {timeout: 180000});
        const mine = await page.evaluate(() => { const o = window.MenloHyper.ask().answer(); return {code: Array.from(o.code), none: o.none || null}; }), ref = direct(now.state);
        let off = 0; for (let h = 0; h < 169; h++) if (mine.code[h] !== ref.code[h]) off++;
        ok(off === 0 && !mine.none === !ref.none, `${where}: the table view's answers are the coach's (${off} of 169 off) at ${JSON.stringify(now.state).slice(0, 300)}`);
        asked++;
      } else if (v === "quick" && !now.qquestion && !bad.length) {
        await page.waitForFunction(() => window.MenloHyper.quickSettled(), null, {timeout: 180000});
        const got = await page.evaluate(() => ({cells: Array.from(document.querySelectorAll("#quick .qgrid .cell"), (e) => e.className.split(" ")[1]), solved: !!window.MenloHyper.quickAnswer().out, none: !!window.MenloHyper.quickAnswer().none}));
        const ref = directQuick(now.quick);
        if (ref.none || got.none) ok(!!ref.none === got.none, `${where}: a spot the coach has no answer for has none on the page (${JSON.stringify(now.quick)})`);
        else {
          let off = 0; for (let h = 0; h < 169; h++) if (got.cells[h] !== KIND[ref.code[h]]) off++;
          ok(off === 0, `${where}: the quick view's chart is the coach's answer for the table that was said (${off} of 169 off; ${got.solved ? "solved in the page" : "read off the tables"}) at ${JSON.stringify(now.quick)}`);
          /* which spots are read off the tables: level stacks of the tables' own, and one of their three lines */
          const level = tableQuick(now.quick).every((x) => x === now.quick.stack);
          const q = now.quick, shove = q.line === "raise" && q.size >= 0.4 * q.stack;
          const tabled = level && QK.stacks.includes(q.stack) && (q.line === "open" || (q.who.length === 1 && (q.line === "allin" || shove || (q.line === "raise" && q.size === 2 && q.stack >= QK.raiseFrom))));
          ok(got.solved || tabled, `${where}: only a spot the tables have is read off them (${JSON.stringify(q)})`);
          if (got.solved) solved++;
        }
        charts++;
      }
    }
  }
  await browser.close();
  console.log(`seed ${argv[0] || 1}${TABLE ? ", with the table view" : ""}: ${taps} taps, ${reloads} reloads, ${TABLE ? asked + " answers of the table view and " : ""}${charts} charts of the quick view asked again of the coach (${solved} of them solved in the page), ${checks} checks, ${fails.length} failed`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
