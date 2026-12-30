// Random taps on the Spin & Gold 6-max page, in a headless browser:
//     NODE_PATH=$(npm root -g) node tools/spin6_page_fuzz.js [seed] [taps] [page.html] [two] [table]
// The page as it is served has the quick tab and the rules: the taps go to those two (who is in the pot, whose
// stack, which stack, the cards, Next hand, the keys, a reload), the spot is held to its rules after every tap,
// and every so often the chart on the page is asked again of the coach in Node, for the table the taps
// describe.  With "table" the page is opened with the table view as well (it no longer offers it; its own
// checks still bring it back), and games are recorded there while the taps fall, as described next.
// tools/spin6_page_check.js walks the page along a written path; this one taps at random (cards, what happened,
// stacks, kinds of player, players out, the wheel, Reset and Undo, Next hand before the answer is there, Take
// back, Finish and a place, a reload in the middle, kept games opened and deleted) and after every tap holds
// the record to its rules: the store holds what the window holds, the game being recorded and the file are
// what guide/six/record.js says they are, the line under the bar counts the hands, nothing odd is on the
// page; and when a player is taken off the table, what was said of the seats has gone with the players and
// only with them (the page's own guess is never the user's word).  At the end every recorded answer is asked
// again of the coach in Node.  A seed gives the same taps
// again; 400 taps take about four minutes.  It needs Playwright with Chromium, like the page check.
// Now and then the taps go over to the quick tab and stay there for a while (its choices, its cards, its Next
// hand and Reset, the keys, a reload): the tab must show one view at a time, ask who it was exactly where it
// has to, keep its choices in its own store, and leave the table view's table and record as they are.
// And now and then to the rules tab (its lines of hands, which open the quick tab; its ways about; the keys; a
// reload): there the page must show the rules and nothing of the other two views, and no tap but a line of
// hands or a tab may change anything.
// With "two" the page is open in two windows and the taps go to one of them, now and then to the other: the
// window that is not used must show the same games and, while a game is recorded, the same table.
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const Record = require(path.join(ROOT, "guide/six/record.js")), Coach = require(path.join(ROOT, "guide/six/coach.js")), Games = require(path.join(ROOT, "tools/spin6_games.js"));
const KNOWN = {kinds: Object.keys(Coach.PROFILES), wheels: Object.keys(Coach.GAMES)};
const WORDS = ["two", "table"];
const seed0 = +(process.argv[2] || 1), TAPS = +(process.argv[3] || 400), FILE = process.argv[4] && !WORDS.includes(process.argv[4]) ? process.argv[4] : path.join(ROOT, "guide/index.html");
const TWO = process.argv.slice(4).includes("two"), TABLE = process.argv.slice(4).includes("table");
const Spin6 = require(path.join(ROOT, "guide/six/engine.js")), SP = require(path.join(ROOT, "guide/six/spot.js")), QK = require(path.join(ROOT, "guide/six/quick.js"));
const E = Spin6.create(require(path.join(ROOT, "guide/six/eq.js")), require(path.join(ROOT, "guide/six/three.js"))), C = Coach.create(E);
const CLS = {FOLD: "f", CHECK: "k", CALL: "c", LIMP: "c", RAISE: "r", RAISE_CALL: "rc", ALLIN: "j"};
/* The coach asked about the table the quick tab's choices describe.  The table is worked out here, not by the
   page's code.  One stack for the table: every player has it, and whoever was said to have more chips has
   twice as many (the nearest stack the page can have).  Each stack said: your stack; a player's own where it
   was said; every other player's where that was; otherwise yours.  A raise of two fifths of the raiser's
   chips or more is his all-in. */
const twice = (v) => SP.LADDER.reduce((a, t) => (Math.abs(t - 2 * v) < Math.abs(a - 2 * v) - 1e-9 ? t : a), SP.LADDER[0]);
const saidQuick = (x) => x.rest != null || Object.keys(x.their || {}).length > 0;
const tableQuick = (x) => Array.from({length: x.n}, (_, k) => (saidQuick(x) ? (k === x.seat ? x.stack : x.their[k] != null ? x.their[k] : x.rest != null ? x.rest : x.stack)
                                                                          : x.cover === (k === x.seat ? "me" : "they") ? twice(x.stack) : x.stack));
function directQuick(x) {
  const kind = x.n === 2 || x.kind === "std" ? null : Coach.PROFILES[x.kind === "loose" ? "loose" : "unknown"];
  const stacks = tableQuick(x);
  const who = x.who.slice(), sorted = who.slice().sort((a, b) => a - b);
  let behind = 0;
  for (let k = x.seat + 1; k < x.n; k++) behind = Math.max(behind, stacks[k]);
  const deep = Math.min(stacks[x.seat], behind) >= 25, own = x.n > 2 && x.seat === x.n - 2 ? (deep ? 3 : 2.5) : deep ? 2.2 : 2;
  const ask = x.line === "open" ? {line: "open"}
    : x.line === "allin" ? {line: "allin", from: sorted}
    : x.line === "raise" ? (x.size >= 0.4 * stacks[who[0]] ? {line: "allin", from: sorted} : {line: "raise", from: who, size: x.size})
    : x.line === "limp" ? {line: "limp", limpers: sorted}
    : {line: "re_allin", from: sorted, size: own};
  const a = C.table({stacks, prizes: Coach.GAMES[x.game].prizes, profiles: Array.from({length: x.n}, (_, j) => (j === x.seat ? null : kind))}).ask(Object.assign({hero: x.seat}, ask));
  while (!a.step(1000)) { /* until it is solved */ }
  return a.answer();
}
/* what a spot of the quick tab has to be, whatever was tapped */
function soundQuick(q) {
  const bad = [];
  if (!Coach.GAMES[q.game]) bad.push("wheel " + q.game);
  if (!(q.n >= 2 && q.n <= 6)) bad.push("players " + q.n);
  if (!(q.seat >= 0 && q.seat < q.n)) bad.push("seat " + q.seat);
  if (!SP.LADDER.includes(q.stack)) bad.push("stack " + q.stack);
  if (!["unknown", "std", "loose"].includes(q.kind)) bad.push("kind of table " + q.kind);
  /* fresh: no stack was said yet, and yours is the one the wheel starts with, at a table of six */
  if (typeof q.fresh !== "boolean") bad.push("fresh " + q.fresh);
  else if (q.fresh && Coach.GAMES[q.game] && !(q.n === 6 && q.rest == null && !Object.keys(q.their || {}).length && q.stack === Coach.GAMES[q.game].chips / 20)) bad.push(`fresh, with ${q.stack}bb in ${q.game} among ${q.n}`);
  if (!["open", "allin", "raise", "limp", "mine"].includes(q.line)) bad.push("line " + q.line);
  if (!Array.isArray(q.who) || new Set(q.who).size !== q.who.length) bad.push("who " + JSON.stringify(q.who));
  else {
    const before = ["allin", "raise", "limp"].includes(q.line);
    if (q.line === "open" && (q.who.length || q.seat === q.n - 1)) bad.push(`nobody in, with ${JSON.stringify(q.who)} named in seat ${q.seat} of ${q.n}`);
    if (before && q.seat === 0) bad.push("somebody in before the first seat");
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
  if (q.on && q.rules) bad.push("the quick tab and the rules tab both on");
  return bad;
}
let seed = seed0 >>> 0;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
/* as text, whatever the order of the keys */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}});
  if (TABLE) await ctx.addInitScript(() => { window.MENLO_TABLE = true; });
  const errors = [], log = [], windows = [];
  for (let k = 0; k < (TWO ? 2 : 1); k++) {
    const w = await ctx.newPage();
    w.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    w.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await w.goto("file://" + path.resolve(FILE));
    /* (the table view is worked out only while it is the view) */
    await w.waitForFunction(() => window.MenloSix && (window.MenloSix.quick().on || window.MenloSix.quick().rules || window.MenloSix.settled()), null, {timeout: 120000});
    windows.push(w);
  }
  /* the window the taps go to; everything below speaks to it through this name */
  let used = 0;
  const page = new Proxy({}, {get: (_, name) => { const v = windows[used][name]; return typeof v === "function" ? v.bind(windows[used]) : v; }});
  /* in the quick tab and in the rules tab nothing is worked out: the page is settled as it stands */
  const settle = () => page.waitForFunction(() => window.MenloSix && (window.MenloSix.quick().on || window.MenloSix.quick().rules || window.MenloSix.settled()), null, {timeout: 120000});
  await settle();
  const fails = [];
  const fail = (what) => { fails.push(what); console.log("  FAILED after " + log.length + " taps: " + what + "\n    last taps: " + log.slice(-8).join(" | ")); };

  /* the record's own rules, after any tap */
  async function hold() {
    const s = await page.evaluate(() => {
      const r = window.MenloSix.record(), get = (n) => { try { return JSON.parse(localStorage.getItem(n)); } catch (e) { return "unreadable"; } };
      return {rec: JSON.parse(JSON.stringify(r)), now: get("menlo.six.game.v1"), games: get("menlo.six.games.v1"), state: JSON.parse(JSON.stringify(window.MenloSix.state())),
              owed: window.MenloSix.owed(), asking: window.MenloSix.asks(), slab: !!document.querySelector("#answer .slab.asking"), whom: document.querySelectorAll("#answer .whom button[data-who]").length,
              played: !!document.querySelector(".played:not(.view) .chip"),
              text: window.MenloSix.text(), bar: document.querySelector("#rec").innerText.replace(/\s+/g, " ").trim(), drill: document.querySelector("#btn-drill").innerText.trim(),
              recShown: getComputedStyle(document.querySelector("#rec")).display !== "none" && !!document.querySelector("#rec").innerText.trim(),
              odd: (document.querySelector("#guide").innerText.match(/undefined|NaN|\[object|null/) || [null])[0],
              wide: document.documentElement.scrollWidth - window.innerWidth,
              quick: JSON.parse(JSON.stringify(window.MenloSix.quick())), qstore: get("menlo.six.quick.v1"),
              qa: (() => { const a = window.MenloSix.quickAnswer(); return a.asking ? "asking" : a.working ? "working" : a.none ? "none" : a.out ? "solved" : "table"; })(),
              tabs: Array.from(document.querySelectorAll("#tabs .tab"), (e) => e.dataset.tab).join(),
              qrow: {row: !!document.querySelector("#quick .qwhose"), covers: Array.from(document.querySelectorAll("#quick .qcovers .chip"), (e) => (e.classList.contains("on") ? "!" : "") + e.textContent).join(),
                     head: (Array.from(document.querySelectorAll("#quick .qin .field .eyebrow"), (e) => e.textContent).find((t) => /stack in play|your stack/i.test(t)) || ""),
                     said: Array.from(document.querySelectorAll("#quick .qwhose .chip.said"), (e) => e.dataset.qpad), inpot: Array.from(document.querySelectorAll("#quick .qwhose .chip.inpot"), (e) => +e.dataset.qpad),
                     mine: Array.from(document.querySelectorAll("#quick [data-qstack*='\"me\"'].on"), (e) => e.textContent)},
              qdom: {on: getComputedStyle(document.getElementById("quick")).display !== "none", table: getComputedStyle(document.querySelector("#guide > .cols")).display !== "none",
                     slab: !!document.querySelector("#quick .qans .slab"), asking: !!document.querySelector("#quick .qans .slab.asking"), whom: document.querySelectorAll("#quick .qans .whom .chip").length,
                     cells: document.querySelectorAll("#quick .qgrid .cell").length, me: document.querySelectorAll("#quick .qgrid .cell.me").length,
                     verb: (document.querySelector("#quick .qans .verb") || {innerText: ""}).innerText.trim()},
              rdom: {on: getComputedStyle(document.getElementById("rules")).display !== "none", rules: document.querySelectorAll("#rules .rule").length, rows: document.querySelectorAll("#rules .rrow").length,
                     tools: getComputedStyle(document.querySelector("#top .tools")).display !== "none", tab: (document.querySelector("#tabs .tab.on b") || {innerText: ""}).innerText.trim().toLowerCase()}};
    });
    const {rec, state} = s, q = s.quick;
    /* one view at a time: the table view, the quick tab or the rules tab, and the tab that is lit is that one */
    const view = q.on ? "quick" : q.rules ? "rules" : "table", shown = [s.qdom.table ? "table" : "", s.qdom.on ? "quick" : "", s.rdom.on ? "rules" : ""].filter(Boolean).join("+");
    const tableOn = view === "table";
    if (shown !== view || s.rdom.tab !== view) fail(`the view is the ${view}, the page shows ${shown || "nothing"} and the tab that is lit says ${s.rdom.tab}`);
    if (s.tabs !== (TABLE ? "full,quick,rules" : "quick,rules") || (!TABLE && view === "table")) fail(`the page has the tabs ${s.tabs} and is in the ${view} view${TABLE ? "" : ": as it is served it has the quick tab and the rules"}`);
    if (q.on && q.rules) fail("the quick tab and the rules tab are both on: " + JSON.stringify(q));
    if (view === "rules") {
      rulesLooks++;
      if (s.rdom.rules !== 8 || s.rdom.rows !== 18) fail(`the rules tab has ${s.rdom.rules} rules and ${s.rdom.rows} lines of hands`);
      if (s.rdom.tools) fail("the rules tab shows the bar's buttons");
      if (s.qdom.slab || s.qdom.cells) fail("the rules tab is on, and the quick tab's answer is still on the page");
      if (rulesTapped && canon(s.qstore) !== canon(q)) fail("the store does not say that the rules tab is on\n      window " + canon(q) + "\n      store  " + canon(s.qstore));
    } else if (s.rdom.rules || s.rdom.rows) fail("the rules tab is off, and its rules are still on the page");
    const wrong = soundQuick(q);
    if (wrong.length) fail("the quick tab's spot: " + wrong.join("; ") + "\n      " + JSON.stringify(q));
    if (q.on && !wrong.length) {
      const asking = q.line !== "open" && q.who.length === 0, hand = q.r1 !== null && q.r2 !== null, seats = q.line === "mine" ? q.n - 1 - q.seat : q.seat;
      quicks++;
      if (!s.qdom.slab) fail("the quick tab has no answer");
      if (asking && seats < 2) fail("the quick tab asks who it was where only one seat can be meant: " + JSON.stringify(q));
      if (asking !== s.qdom.asking || asking !== (s.qa === "asking")) fail((asking ? "the quick tab has to ask who it was, and does not" : "the quick tab asks who it was, and was told") + ` (${s.qa})`);
      if (asking ? s.qdom.cells !== 0 || s.qdom.whom !== seats : s.qa === "working" || s.qa === "none" ? s.qdom.cells !== 0 : s.qdom.cells !== 169) fail(`the quick tab ${asking ? "asks" : s.qa === "working" ? "is solving" : s.qa === "none" ? "has nothing to decide" : "answers"}, and has ${s.qdom.cells} hands in its chart and ${s.qdom.whom} seats to tap: ` + JSON.stringify(q));
      if ((s.qa === "solved" || s.qa === "table") && s.qdom.me !== (hand ? 1 : 0)) fail(`the quick tab marks ${s.qdom.me} hands, and ${hand ? "one is" : "none is"} chosen`);
      if ((s.qa === "solved" || s.qa === "table") && hand && !/^(All-in|Fold|Call|Raise|Check)$/i.test(s.qdom.verb)) fail("the quick tab's answer for a hand is: " + s.qdom.verb);
      /* the row of the others: the stacks that were said, and the players in the pot; your own stack lit */
      const said = Object.keys(q.their).concat(q.rest !== null ? ["rest"] : []).sort().join(), pot = q.more ? q.who.slice().sort((x, y) => x - y).join() : "";
      /* one stack for the table: "Stack in play", the three words for who has more with the said one lit, and
         no row of the others; each stack said: "Your stack", the row, and no such words */
      const lit = q.cover === "they" ? "About the same,!They do,I do" : q.cover === "me" ? "About the same,They do,!I do" : "!About the same,They do,I do";
      if (q.more ? !s.qrow.row || s.qrow.covers !== "" || !/your stack/i.test(s.qrow.head) : s.qrow.row || s.qrow.covers !== lit || !/stack in play/i.test(s.qrow.head))
        fail(`the stack is asked as "${s.qrow.head}", with ${s.qrow.row ? "the" : "no"} row of the others and the words "${s.qrow.covers}", where ${q.more ? "each stack is said" : "one stack is said, and who has more: " + q.cover}`);
      if (s.qrow.said.slice().sort().join() !== said || s.qrow.inpot.slice().sort((x, y) => x - y).join() !== pot) fail(`the row of the others marks the stacks ${s.qrow.said} as said (they are ${said || "none"}) and the players ${s.qrow.inpot} as in the pot (they are ${pot || "none"})`);
      if (s.qrow.mine.length !== 1 || Number(s.qrow.mine[0]) !== q.stack) fail(`your stack is ${q.stack}bb, and the buttons that are lit say ${s.qrow.mine.join(", ") || "nothing"}`);
      /* which spots are read off the tables: level stacks of the tables' own, and one of their three lines */
      const level = tableQuick(q).every((v) => v === q.stack), shove = q.line === "raise" && q.who.length === 1 && q.size >= 0.4 * q.stack;
      const tabled = Coach.GAMES[q.game].prizes.length < 4 && level && QK.stacks.includes(q.stack) && (q.line === "open" || (q.who.length === 1 && (q.line === "allin" || shove || (q.line === "raise" && q.size === 2 && q.stack >= QK.raiseFrom))));
      if (s.qa === "table" && !tabled) fail("a spot the tables do not have was read off them: " + JSON.stringify(q));
      if (s.qa === "working" && tabled) fail("a spot the tables have is not answered at once: " + JSON.stringify(q));
      if (quickTapped && canon(s.qstore) !== canon(q)) fail("the quick tab's store does not hold its choices\n      window " + canon(q) + "\n      store  " + canon(s.qstore));
    }
    if (s.odd) fail("the page says " + s.odd);
    if (s.wide > 0) fail("the page is wider than the window by " + s.wide);
    if (rec.lostGames || rec.lostNow) fail("a write failed");
    /* where more than one seat can be meant and none was tapped the page asks, and answers nothing (page 12) */
    if (tableOn) {
      if (s.asking !== s.slab) fail(s.asking ? "the page has a question to ask, and shows none" : "the page shows a question, and has none to ask");
      if (s.asking && s.whom < 2) fail("the page asks who it was, and offers " + s.whom + " seats");
      if (s.asking && s.played) fail("the page asks who it was, and asks what was played as well");
      if (s.asking && (state.line === "open" || state.drill)) fail("the page asks who it was " + (state.drill ? "in the drill" : "where nobody is in"));
    }
    /* A player taken off the table (page 12).  The players keep their order round the table, so where each
       of them sits now follows from where the user sits now.  What was said of the seats before must be said
       of the same players now, where they can still have done it; and nothing is said now that was not said
       before: a seat the page puts in by itself is its guess */
    if (out && state.n === out.before.n - 1 && !state.drill && !out.before.drill) {
      const b = out.before, k = out.k, m = state.n, left = [];
      for (let i = 0; i < b.n; i++) if (i !== k) left.push(i);
      const turn = state.seat - left.indexOf(b.seat), now = (i) => ((left.indexOf(i) + turn) % m + m) % m;
      const sig = (q) => q.line + ":" + q.who.join(","), said = (q) => q.line !== "open" && q.named === sig(q);
      const moved = b.who.filter((i) => i !== k).map(now), can = (i) => (b.line === "re_allin" ? i > state.seat : i < state.seat);
      const same = (x, y) => x.length === y.length && x.every((i) => y.includes(i));
      const tell = () => `\n      before ${JSON.stringify([b.n, b.seat, b.line, b.who, b.named])}, player ${k} taken off, now ${JSON.stringify([state.n, state.seat, state.line, state.who, state.named])}`;
      if (said(state) && !(said(b) && state.line === b.line && same(state.who, moved))) fail("a player was taken off, and the page takes as said what was not said of these players" + tell());
      else if (said(b) && moved.length === b.who.length && moved.every(can) && !(said(state) && state.line === b.line && same(state.who, moved))) fail("a player was taken off, and what was said of the seats is gone though every one of them can still be meant" + tell());
      else outs++;
    }
    out = null;
    /* the store holds what the window holds, and what is known of the hand on the page with it */
    const bare = (g) => { if (!g) return g; const c = Object.assign({}, g); delete c.pending; return c; };
    const stored = s.now === null ? null : s.now && s.now.cur;
    if (s.now && s.now.late) fail("a game is kept beside the list, and no write failed");
    if (rec.cur || stored) {
      const a = JSON.stringify(rec.cur), b = JSON.stringify(stored);
      /* a hand whose answer is owed is written when the answer comes: until then only the answers may differ */
      const strip = (t) => t.replace(/"page":(null|\{[^}]*\})/g, '"page":0');
      if (a !== b && strip(a) !== strip(b)) {
        const x = strip(a), y = strip(b || "");
        let at = 0;
        while (at < x.length && x[at] === y[at]) at++;
        fail("the game being recorded: the store and the window differ\n      window ..." + x.slice(Math.max(0, at - 120), at + 160) + "\n      store  ..." + y.slice(Math.max(0, at - 120), at + 160));
      }
    }
    if (JSON.stringify(rec.games) !== JSON.stringify(s.games || []) ) {
      const strip = (t) => t.replace(/"page":(null|\{[^}]*\})/g, '"page":0');
      if (strip(JSON.stringify(rec.games)) !== strip(JSON.stringify(s.games || []))) fail("the kept games: the store and the window differ");
    }
    /* the game being recorded is a game by the record's rules */
    if (rec.cur) {
      const wrong = Record.problems([bare(rec.cur)], KNOWN);
      if (wrong.length) fail("the game being recorded: " + wrong.slice(0, 3).join("; "));
      if (state.drill) fail("a drill while a game is recorded");
      if (tableOn && !/^(Recording hand \d+|How did the game end)/i.test(s.bar)) fail("recording, and the line under the bar says: " + s.bar.slice(0, 60));
      const want = rec.cur.hands.length + 1;
      if (tableOn && /^Recording hand/.test(s.bar) && !new RegExp("^Recording hand " + want + " ").test(s.bar)) fail("the line counts hand " + s.bar.slice(0, 20) + ", the record has " + rec.cur.hands.length);
    } else if (tableOn && /^Recording|How did the game end/i.test(s.bar)) fail("not recording, and the line under the bar says: " + s.bar.slice(0, 60));
    /* (In the quick tab the line under the bar is out of sight and is not drawn: after a game has ended in another
       window it still holds the words it had, until the table view is back and draws it again.  That it is out
       of sight there is held above, with the one view at a time; that it is right on the way back, by the
       page's own check of the quick tab.) */
    if (!tableOn && s.recShown) fail(`in the ${view} tab, and the line under the bar is in sight`);
    /* the kept games are a file by the record's rules, and the file's text is theirs */
    let file = null;
    try { file = JSON.parse(s.text); } catch (e) { fail("the file's text does not parse: " + e.message); }
    if (file) {
      const wrong = Record.problems(file, KNOWN);
      if (wrong.length) fail("the file: " + wrong.slice(0, 3).join("; "));
      if (canon(file.games) !== canon(rec.games)) fail("the file does not hold the kept games");
      const ids = rec.games.map((g) => g.id);
      if (new Set(ids).size !== ids.length) fail("two kept games with one id");
      if (rec.cur && ids.includes(rec.cur.id)) fail("the game being recorded is among the kept ones");
    }
    /* every hand with cards has its answer, or the page still owes it, or there was nothing to decide there */
    for (const g of (rec.cur ? [rec.cur] : []).concat(rec.games)) for (const q of g.hands) {
      const key = g.id + ":" + q.no;
      /* a hand put away while the page asked who it was has no answer, and says so */
      if (q.asked && (q.page || q.set || q.line === "open")) fail(`hand ${q.no} of ${g.id} says the page asked who it was, and ` + (q.page ? "has an answer" : q.set ? "that the line was chosen" : "nobody was in"));
      if (!q.hand || q.page || q.asked || s.owed.includes(key) || looked.has(key + ":" + q.t)) continue;
      looked.add(key + ":" + q.t);
      const now = Games.askAgain(q);
      if (q.none ? now !== null : true) fail(`hand ${q.no} of ${g.id} ${q.none ? "says there was nothing to decide, and the coach has an answer" : "has no answer and none is owed"}: ` + Record.words(q) + "\n      " + JSON.stringify(q) + "\n      owed: " + s.owed.join(" "));
      else nothing++;
    }
    /* the window that is not used shows the same games and, while one is recorded, the same table */
    if (TWO) {
      const other = windows[1 - used], want = [rec.games.map((g) => g.id + ":" + g.hands.length + ":" + g.place).join(), rec.cur ? rec.cur.id + ":" + rec.cur.hands.length : "", rec.cur ? JSON.stringify(table(state)) : null];
      const heard = await other.waitForFunction(([games, cur, tab]) => {
        const r = window.MenloSix.record(), q = window.MenloSix.state();
        const mine = [r.games.map((g) => g.id + ":" + g.hands.length + ":" + g.place).join(), r.cur ? r.cur.id + ":" + r.cur.hands.length : ""];
        return mine[0] === games && mine[1] === cur && (tab === null || JSON.stringify([q.game, q.n, q.seat, q.stacks, q.prof, q.line, q.who, q.size, q.r1, q.r2, q.suited]) === tab);
      }, want, {timeout: 5000}).then(() => true, () => false);
      if (!heard) {
        const o = await other.evaluate(() => { const r = window.MenloSix.record(), q = window.MenloSix.state(); return [r.games.map((g) => g.id + ":" + g.hands.length + ":" + g.place).join(), r.cur ? r.cur.id + ":" + r.cur.hands.length : "", JSON.stringify([q.game, q.n, q.seat, q.stacks, q.prof, q.line, q.who, q.size, q.r1, q.r2, q.suited])]; });
        fail("the window that is not used does not show what this one shows\n      this  " + want.join(" | ").slice(0, 400) + "\n      other " + o.join(" | ").slice(0, 400));
      }
      const odd = await other.evaluate(() => [(document.querySelector("#guide").innerText.match(/undefined|NaN|\[object|null/) || [null])[0], document.querySelector("#rec").innerText.replace(/\s+/g, " ").trim().slice(0, 40), window.MenloSix.quick().on || window.MenloSix.quick().rules]);
      if (odd[0]) fail("the other window says " + odd[0]);
      if (!odd[2] && !!rec.cur !== /^(Recording hand \d+|How did the game end)/i.test(odd[1])) fail(`the other window's line under the bar: "${odd[1]}", and a game is ${rec.cur ? "" : "not "}recorded`);
    }
    if (errors.length) { fail(errors.join("; ")); errors.length = 0; }
    return s;
  }
  const looked = new Set();
  let nothing = 0, quicks = 0, quickTapped = false, quickTaps = 0, rulesLooks = 0, rulesTapped = false, rulesTaps = 0, opened = 0, charts = 0, solved = 0;
  /* what a tap in the quick tab must leave alone: the table view's table, the game being recorded and its hands, the kept games */
  const others = () => page.evaluate(() => { const r = window.MenloSix.record(), t = window.MenloSix.state();
    return JSON.stringify([r.cur ? r.cur.id + ":" + r.cur.hands.length : "", r.games.map((g) => g.id + ":" + g.hands.length + ":" + g.place), t.game, t.n, t.seat, t.stacks, t.prof, t.line, t.who, t.r1, t.r2, t.suited, !!t.drill]); });
  /* the player a tap took off and the table as it stood before the tap; how often that came to be looked at */
  let out = null, outs = 0, swapped = false;
  const table = (q) => [q.game, q.n, q.seat, q.stacks, q.prof, q.line, q.who, q.size, q.r1, q.r2, q.suited];

  /* one of the elements that can be tapped, tapped in the page itself: the page may draw itself again at any moment */
  const tap = async (sel, what) => {
    const hit = await page.evaluate(([q, x]) => {
      const els = Array.from(document.querySelectorAll(q)).filter((e) => e.offsetParent !== null && !e.disabled);
      if (!els.length) return null;
      const el = els[Math.floor(x * els.length)], gone = el.dataset.out != null || el.dataset.act === "fewer";
      const table = gone ? JSON.parse(JSON.stringify(window.MenloSix.state())) : null;       // the table as it stands, before the tap
      el.click();
      return {text: el.dataset.rec || el.dataset.set || el.innerText.trim().slice(0, 12), out: el.dataset.out, table};
    }, [sel, rnd()]);
    if (hit == null) return false;
    log.push((what || sel) + " (" + hit.text + ")");
    /* a player taken off: by his row, or the shortest stack by the minus beside "players".  Not looked at
       right after a change of window: a window that was behind draws the other one's table instead */
    const b = hit.table;
    if (b && !swapped && hit.out != null) out = {k: +hit.out, before: b};
    else if (b && !swapped) { let k = -1; for (let j = 0; j < b.n; j++) if (j !== b.seat && (k < 0 || b.stacks[j] < b.stacks[k])) k = j; out = {k, before: b}; }
    else out = null;
    return true;
  };
  let started = 0, finished = 0, put = 0, switched = 0;
  for (let k = 0; k < TAPS && fails.length < 5; k++) {
    const s = await page.evaluate(() => ({cur: !!window.MenloSix.record().cur, hands: window.MenloSix.record().cur ? window.MenloSix.record().cur.hands.length : 0, games: window.MenloSix.record().games.length,
                                          form: !!document.querySelector(".recform:not(.done)"), cards: window.MenloSix.handIndex(window.MenloSix.state()) != null,
                                          line: window.MenloSix.state().line, asking: window.MenloSix.asks()}));
    const r = rnd(), r2 = rnd();
    let done = false;
    swapped = false;
    if (TWO && rnd() < 0.12) { used = 1 - used; switched++; swapped = true; log.push("the other window"); }
    /* the rules tab: a line of hands opens the quick tab at its spot; nothing else there changes anything */
    quickTapped = false; rulesTapped = false;
    const where = await page.evaluate(() => { const q = window.MenloSix.quick(); return q.on ? "quick" : q.rules ? "rules" : "table"; });
    if (where === "rules") {
      const before = swapped ? null : await others(), was = canon(await page.evaluate(() => window.MenloSix.quick()));
      const kept = await page.evaluate(() => localStorage.getItem("menlo.six.quick.v1"));
      let stays = true, same = true, wrote = true;
      if (r < 0.08) { done = await tap('[data-tab="full"]', "the table view, from the rules"); stays = false; same = false; }
      else if (r < 0.12) { done = await tap('[data-tab="quick"]', "the quick tab, from the rules"); same = false; }
      else if (r < 0.30) {
        const spot = await page.evaluate((x) => { const rows = document.querySelectorAll("#rules .rrow"), el = rows[Math.floor(x * rows.length)]; el.click(); return el.dataset.qgo; }, rnd());
        log.push("a line of hands (" + spot + ")");
        const now = await page.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.quick()))), want = JSON.parse(spot);
        if (!(now.on && !now.rules && now.r1 === null && ["game", "n", "seat", "line", "from", "stack"].every((key) => now[key] === want[key]) && (want.n === 2 || now.kind === want.kind))) fail("a line of hands opened the quick tab at another spot: " + JSON.stringify(now) + " for " + spot);
        done = true; same = false; opened++; quickTapped = true;
      }
      else if (r < 0.62) { done = await tap("#rules [data-rjump]", "a way about the rules"); wrote = false; }
      else if (r < 0.82) { const key = pick(["n", "a", "k", "7", "s", "o", "Backspace"]); log.push("key " + key + " in the rules tab"); await page.keyboard.press(key); done = true; wrote = false; }
      /* a reload reads the store again: with two windows that may be what the other one wrote last */
      else if (r < 0.93) { log.push("reload in the rules tab"); await page.reload(); await settle(); done = true; stays = false; same = !TWO; }
      else { done = await tap("#rules .rule h3, #rules .leak h3, #rules .lhands span, #rules .good li", "words of the rules"); wrote = false; }
      if (done) rulesTaps++;
      if (stays && before !== null && (await others()) !== before) fail("a tap in the rules tab changed the table view's table or its record\n      before " + before.slice(0, 300) + "\n      after  " + (await others()).slice(0, 300));
      if (same && !swapped && canon(await page.evaluate(() => window.MenloSix.quick())) !== was) fail("a tap in the rules tab that is no line of hands and no tab changed the quick tab's choices: " + log[log.length - 1]);
      if (!wrote && (await page.evaluate(() => localStorage.getItem("menlo.six.quick.v1"))) !== kept) fail("a tap in the rules tab that changes nothing wrote to the store: " + log[log.length - 1]);
      await hold();
      continue;
    }
    /* the quick tab: gone to now and then, and then most taps are its own */
    if (where === "quick") {
      const before = swapped ? null : await others();
      let stays = true;
      if (r < 0.07) { done = await tap('[data-tab="full"]', "the table view"); stays = false; }
      else if (r < 0.10) { done = await tap('[data-tab="rules"]', "the rules tab, from the quick tab"); rulesTapped = done; }
      else if (r < 0.12) { const key = pick(["n", "a", "k", "7", "s", "o", "Backspace"]); log.push("key " + key + " in the quick tab"); await page.keyboard.press(key); done = true; quickTapped = true; }
      else if (r < 0.15) { log.push("reload in the quick tab"); await page.reload(); await settle(); done = true; stays = false; }
      else if (r < 0.22) { done = await tap("#btn-next, #btn-reset", "the bar in the quick tab"); quickTapped = done; }
      else if (r < 0.30) { done = await tap("#quick .qans .whom .chip, #quick .qm td button", "who it was, or a number"); quickTapped = done; }
      else if (r < 0.44) { done = await tap("#quick .qin [data-qwho]", "who is in the pot"); quickTapped = done; }
      else if (r < 0.49) { done = await tap("#quick .qwhose [data-qpad], #quick .qcovers [data-q]", "whose stack, or who has more"); quickTapped = done; }
      else if (r < 0.52) { done = await tap("#quick .qmore", "each stack, or one"); quickTapped = done; }
      else if (r < 0.66) { done = await tap("#quick [data-qstack], #quick [data-qstep]", "a stack"); quickTapped = done; }
      else if (r < 0.74) { done = await tap("#quick .qlines [data-q], #quick .qsizes [data-q]", "what happened, or the size of the raise"); quickTapped = done; }
      else { done = await tap("#quick [data-q], #quick [data-qrank], #quick [data-qhand], #quick [data-qact]", "the quick tab"); quickTapped = done; }
      if (done) quickTaps++;
      /* every so often: the chart, once the spot is answered, against the coach asked directly */
      /* (a spot that has to be solved is looked at more often than one the tables have) */
      const solves = done && stays && await page.evaluate(() => { const a = window.MenloSix.quickAnswer(); return !!(a.working || a.out); });
      if (done && stays && rnd() < (solves ? 0.3 : 0.06)) {
        const spot = await page.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.quick())));
        if (spot.on && !(spot.line !== "open" && spot.who.length === 0) && !soundQuick(spot).length) {
          await page.waitForFunction(() => window.MenloSix.quickSettled(), null, {timeout: 180000});
          const got = await page.evaluate(() => ({q: JSON.stringify(window.MenloSix.quick()), cells: Array.from(document.querySelectorAll("#quick .qgrid .cell"), (e) => e.className.split(" ")[1]), solved: !!window.MenloSix.quickAnswer().out, none: !!window.MenloSix.quickAnswer().none}));
          if (got.q === JSON.stringify(spot)) {                      // (with two windows the other one may have written meanwhile)
            const ref = directQuick(spot);
            if (ref.none || got.none) { if (!!ref.none !== got.none) fail("the coach and the page do not agree on whether there is anything to decide at " + got.q); }
            else {
              let off = 0;
              for (let h = 0; h < 169; h++) if (got.cells[h] !== CLS[ref.code[h]]) off++;
              if (off) fail(`the quick tab's chart is not the coach's answer for the table that was said: ${off} of 169 hands off (${got.solved ? "solved in the page" : "read off the tables"}) at ${got.q}`);
              charts++; if (got.solved) solved++;
            }
          }
        }
      }
      if (stays && before !== null && (await others()) !== before) fail("a tap in the quick tab changed the table view's table or its record\n      before " + before.slice(0, 300) + "\n      after  " + (await others()).slice(0, 300));
      await hold();
      continue;
    }
    if (!TABLE) { fail("the page as it is served is in the table view"); break; }
    if (r2 > 0.955 && !s.form) { done = await tap('[data-tab="quick"]', "the quick tab"); await hold(); continue; }
    if (r2 > 0.925 && !s.form) { done = await tap('[data-tab="rules"]', "the rules tab"); rulesTapped = done; await hold(); continue; }
    if (!s.cur && r < 0.25) { done = await tap('[data-rec="start"]', "start"); if (done) started++; }
    else if (s.form) {
      if (r < 0.55) { done = await tap(`#rec [data-rec="place:${Math.floor(rnd() * 7)}"]`, "place"); if (done) finished++; }
      else if (r < 0.65) done = await tap('#rec [data-rec="drop"]', "drop");
      else if (r < 0.8) done = await tap('#rec [data-rec="form"]', "back to the game");
    }
    /* a question is often answered, and a player is often taken off while a line is on the page: the seats
       that were said then have to go with their players */
    else if (s.asking && r2 < 0.35) done = await tap('#answer .whom button[data-who], .map button.pod[data-who]', "who it was");
    else if (s.line !== "open" && r2 < 0.55) done = await tap('button[data-out], button[data-act="fewer"]', "a player out, a line on the page");
    else if (s.cur && r < 0.07 && s.hands >= 3) done = await tap('#btn-drill', "finish");
    else if (s.cur && r < 0.30) { if (!s.cards) { await tap("button.key[data-rank]", "rank"); await tap("button.key[data-rank]", "rank"); } done = await tap("#btn-next", "next"); if (done) put++; }
    else if (s.cur && r < 0.40) done = await tap(".played .chip", "you played");
    else if (s.cur && r < 0.45) done = await tap('#rec [data-rec="back"]', "take back");
    else if (r < 0.50) done = await tap(".planrow", "the hand goes on");
    else if (r < 0.53) { log.push("reload"); await page.reload(); await settle(); done = true; }
    else if (r < 0.56) done = await tap("#btn-reset", "reset or undo");
    else if (r < 0.60) done = await tap('button[data-out]', "a player out");
    else if (r < 0.63) done = await tap('button[data-act="more"], button[data-act="fewer"]', "players");
    else if (r < 0.68) done = await tap('.sub button[data-who], #answer .whom button[data-who], .map button.pod[data-who], button[data-caller], button[data-set*="line"], button[data-set*="size"]', "what happened");
    else if (r < 0.72) done = await tap('button[data-set*="game"]', "wheel");
    else if (r < 0.76) done = await tap('.seats button[data-set*="seat"]', "seat");
    else if (r < 0.80) done = await tap('button[data-prof], button[data-all]', "kind");
    else if (r < 0.84) done = await tap('button[data-less], button[data-more], button[data-preset], button[data-act^="blinds-"]', "stack");
    else if (r < 0.87 && !s.cur) done = await tap('#games .ghead, #games button.hrow, .played.view .mini, #games [data-rec^="paid:"], #games [data-rec^="buyin:"], #rec [data-rec^="fix:"]', "kept games");
    else if (r < 0.88 && !s.cur && s.games > 3) done = await tap('#games [data-rec^="del:"]', "delete a game");
    else if (r < 0.90 && !s.cur) done = await tap("#btn-drill", "drill");
    else if (r < 0.92) { const key = pick(["n", "a", "k", "7", "s", "o", "Backspace"]); log.push("key " + key); await page.keyboard.press(key); done = true; }
    if (!done) { await tap("button.key[data-rank], [data-hand], .suit button", "cards"); }
    if (rnd() < 0.6) await settle();                       // often the next tap comes before the answer
    await hold();
  }
  /* back at the table view: what the record is still owed is worked out there */
  if (TABLE) for (const w of windows) if (await w.evaluate(() => window.MenloSix.quick().on || window.MenloSix.quick().rules)) { await w.evaluate(() => document.querySelector('[data-tab="full"]').click()); log.push("the table view, at the end"); }
  await settle();
  await page.waitForFunction(() => { const r = window.MenloSix.record(), has = (q) => !q.hand || q.page || q.none || q.asked; return (!r.cur || r.cur.hands.every(has)) && r.games.every((g) => g.hands.every(has)); }, null, {timeout: 120000}).catch(() => fail("an answer that was owed never came"));
  const end = await hold();
  /* every answer in the file, asked again of the coach in Node */
  const file = JSON.parse(end.text), hands = file.games.reduce((a, g) => a + g.hands.filter((q) => q.hand).length, 0);
  const t = Date.now(), again = Games.again(file.games);
  if (again.moved.length) fail(`${again.moved.length} recorded answers are not the coach's: ` + JSON.stringify(again.moved.slice(0, 3)));
  if (again.filled.length) fail(`${again.filled.length} hands with cards have no answer in the file: ` + JSON.stringify(again.filled.slice(0, 3)));
  console.log(`seed ${seed0}${TABLE ? ", with the table view" : ""}${TWO ? ", two windows (" + switched + " changes of window)" : ""}: ${log.length} taps, ${charts} charts of the quick tab asked again of the coach (${solved} of them solved in the page)` + (!TABLE ? "" : `, ${started} games started, ${finished} finished, ${put} hands put away; kept ${file.games.length} games with ${hands} hands with cards`) +
              `${nothing ? " (" + nothing + " times nothing to decide)" : ""}${quickTaps ? `; ${quickTaps} taps in the quick tab, looked at ${quicks} times` : ""}${rulesTaps ? `; ${rulesTaps} taps in the rules tab, looked at ${rulesLooks} times, ${opened} lines of hands opened` : ""}; asked again ${again.asked}: ${again.same} as then, ${again.moved.length} another way, ${again.filled.length} had no answer${outs ? ", " + outs + " players taken off with the seats held to their players" : ""}${again.unsaid ? ", " + again.unsaid + " where the page had asked who it was" : ""} (${Date.now() - t} ms); ${fails.length} failed`);
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
