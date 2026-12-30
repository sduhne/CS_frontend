// The Spin & Gold 6-max page through its own buttons, in a headless browser:
//     NODE_PATH=$(npm root -g) node tools/spin6_page_check.js [page.html] [--shots DIR]
// It needs Playwright with Chromium (not installed by this repository; skip it where there is none).  The
// page's answers are compared with the coach asked directly in Node, so a wrong wire between the buttons and
// the solver shows.  Two games are recorded through the buttons as well, and the file the page hands out is
// read here by the record's own reader (tools/spin6_games.js): every answer in it is asked again in Node.
const fs = require("fs");
const path = require("path");
const { chromium, devices } = require("playwright");
const Spin6 = require(path.join(__dirname, "..", "guide", "six", "engine.js")), Coach = require(path.join(__dirname, "..", "guide", "six", "coach.js"));
const E = Spin6.create(require(path.join(__dirname, "..", "guide", "six", "eq.js")), require(path.join(__dirname, "..", "guide", "six", "three.js")));
const C = Coach.create(E), H = E.HAND_INDEX;
const Record = require(path.join(__dirname, "..", "guide", "six", "record.js")), Games = require(path.join(__dirname, "spin6_games.js"));

const args = process.argv.slice(2);
let shots = null;
if (args.includes("--shots")) { shots = args[args.indexOf("--shots") + 1]; args.splice(args.indexOf("--shots"), 2); }
/* --third: only the checks of the third look at the recorder, which need nothing of the others (three minutes);
   --levels: only those of the blinds and of the answer's box (a minute);
   --page13: only those of page 13, the wheel's starting stacks and the drill's choice of spots (two minutes);
   --quick: only those of the quick tab (a minute);
   --rules: only those of the rules tab (a minute) */
const onlyThird = args.includes("--third"), onlyLevels = args.includes("--levels"), only13 = args.includes("--page13"), onlyQuick = args.includes("--quick"), onlyRules = args.includes("--rules");
if (onlyQuick) args.splice(args.indexOf("--quick"), 1);
if (onlyRules) args.splice(args.indexOf("--rules"), 1);
if (onlyThird) args.splice(args.indexOf("--third"), 1);
if (onlyLevels) args.splice(args.indexOf("--levels"), 1);
if (only13) args.splice(args.indexOf("--page13"), 1);
const page0 = "file://" + path.resolve(args[0] || path.join(__dirname, "..", "guide", "index.html"));
let checks = 0;
const fails = [];
const ok = (cond, what) => { checks++; if (!cond) { fails.push(what); console.log("  FAILED " + what); } };
const PROF = {unknown: {bet: 1, call: 1, floor: 0.12, safe: 0, often: 0.7}, std: null, loose: {bet: 1, call: 1, chips: 0.3}, tight: {bet: 0.7, call: 0.7}, station: {bet: 1, call: 1.6}, wild: {bet: 1.6, call: 1.5}, passive: {bet: 0.6, call: 1.3}, chips: {bet: 1, call: 1, chips: 1}};

/* the coach's answer for a page state, worked out here */
function direct(st) {
  const t = C.table({stacks: st.stacks, prizes: Coach.GAMES[st.game].prizes, profiles: st.prof.map((p, k) => (k === st.seat ? null : PROF[p]))});
  const q = {hero: st.seat, line: st.line};
  if (st.line === "allin" || st.line === "re_allin") q.from = st.who;
  if (st.line === "raise") { q.from = st.who; q.size = st.size; }
  if (st.line === "limp") q.limpers = st.who;
  if (st.line === "re_allin") q.size = st.size;
  const a = t.ask(q);
  while (!a.step(1000)) { /* until it is solved */ }
  return a.answer();
}

/* ... and, where it raises small first in, which of those hands call an all-in behind (2: every one, 1: some, 0: none) */
function directCalls(st, size) {
  const t = C.table({stacks: st.stacks, prizes: Coach.GAMES[st.game].prizes, profiles: st.prof.map((p, k) => (k === st.seat ? null : PROF[p]))});
  const a = t.ask({hero: st.seat, line: "open"});
  while (!a.step(1000)) { /* the game without a raise first */ }
  const plan = t.plan(st.seat, size);
  while (!t.advance(plan.run, 1000)) { /* until it is solved */ }
  return plan.calls();
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  /* The table view (with the drill and the record of a game) is no longer offered by the page.  Its checks
     say the word that brings it back, in every window they open; bare: a window as the page is served. */
  const newContext = browser.newContext.bind(browser);
  let bare = false;
  browser.newContext = async (o) => { const ctx = await newContext(o); if (!bare) await ctx.addInitScript(() => { window.MENLO_TABLE = true; }); return ctx; };
  /* The page leaves out the second tap of a double tap: a tap that comes within a third of a second of a tap
     on a button of the record, in the same place.  The taps made here are separate taps, so after one on such
     a button the next waits that long.  (dblclick is not paced: it is the double tap.) */
  const paced = (p) => {
    const click = p.click.bind(p);
    let last = 0;
    p.click = async (sel, o) => {
      const wait = 380 - (Date.now() - last);
      if (wait > 0) await p.waitForTimeout(wait);
      const el = await p.$(sel), record = el ? await el.evaluate((e) => !!e.closest("[data-rec]")) : false;
      await click(sel, o);
      if (record) last = Date.now();
    };
    return p;
  };
  const open = async (viewport, scale) => {
    const ctx = await browser.newContext({viewport, deviceScaleFactor: scale || 1});
    const page = paced(await ctx.newPage());
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(page0);
    return page;
  };
  if (onlyThird || onlyLevels || only13 || onlyQuick || onlyRules) {
    if (onlyThird) await third();
    if (onlyLevels) await levels();
    if (only13) await page13();
    if (onlyQuick) await quickTab();
    if (onlyRules) await rulesTab();
    ok(errors.length === 0, "the page raised no errors: " + errors.join("; "));
    await browser.close();
    console.log(`${checks} checks, ${fails.length} failed`);
    process.exit(fails.length ? 1 : 0);
  }
  const page = await open({width: 390, height: 844});
  const settle = () => page.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
  const slab = async () => { await settle(); return page.evaluate(() => (document.querySelector("#answer .slab") || {innerText: ""}).innerText.replace(/\n+/g, " | ")); };
  const st = () => page.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.state())));
  const codes = () => page.evaluate(() => Array.from(window.MenloSix.ask().answer().code));
  const same = async (what) => {
    await settle();
    const x = await st(), mine = await codes(), theirs = direct(x);
    let differ = 0;
    for (let h = 0; h < 169; h++) if (mine[h] !== theirs.code[h]) differ++;
    ok(differ === 0, `${what}: the page and the coach asked directly differ on ${differ} hands`);
  };

  let t0 = Date.now();
  await settle();
  console.log(`first answer, six players with 15bb: ${Date.now() - t0} ms`);

  /* cards by the rank keys; first in from the button */
  await page.click('button.key[data-rank="0"]'); await page.click('button.key[data-rank="9"]'); await page.click(".suit button:first-child");
  let s = await slab();
  ok(/A5s · BTN, first in/.test(s) && /ALL-IN/.test(s), "A5s on the button with 15bb moves all-in: " + s.slice(0, 90));
  ok(/It gets through \d+%/.test(s) && /An all-in is worth/.test(s), "the numbers are under the answer");
  await same("first in");
  ok((await page.$$eval("#chart .cell", (c) => c.length)) === 169, "the chart has 169 hands");
  /* a hand in the chart */
  await page.click('#chart .cell[data-hand="0"]');
  s = await slab();
  ok(/AA · BTN, first in/.test(s) && /RAISE/.test(s) && /CALL ANY ALL-IN/i.test(s), "aces raise small and call any all-in: " + s.slice(0, 80));
  ok(/Raise, call an all-in \d+%/.test(await page.$eval("#chart .legend", (e) => e.innerText)), "the chart counts the raises that call an all-in");
  const plan0 = await page.$$eval(".planrow", (r) => r.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  ok(plan0.length === 2 && /SB moves all-in Call/i.test(plan0[0]) && /BB moves all-in Call/i.test(plan0[1]), "if the hand goes on: " + plan0.join(" ; "));
  /* The sentence under the plan and the one under the blinds clock are paragraphs.  Pages 14 and 15 squeezed
     each into a column one word wide: the rules tab's own ".rule" (a grid with a number's column) caught them. */
  {
    const boxes = await page.$$eval("#plan p.rule, #clock p.rule", (els) => els.map((e) => { const b = e.getBoundingClientRect(); return [e.closest("section").id, Math.round(b.width), Math.round(b.height), getComputedStyle(e).display]; }));
    ok(boxes.length === 2 && boxes.every((b) => b[1] > 200 && b[2] < 120 && b[3] === "block"), "the plan's and the clock's sentences are paragraphs, not a column a word wide: " + JSON.stringify(boxes));
  }
  /* page 16: a row at the top names the guide's two games; the other one is a link to its page */
  if (await page.evaluate(() => window.MENLO_HYPER === "")) ok(!(await page.$("nav.twogames")), "the one-file page stands alone: no row of games");
  else {
    const row = await page.$$eval("#guide > nav.twogames > *", (els) => els.map((e) => [e.tagName, e.textContent, e.getAttribute("href"), e.className, e.scrollWidth <= e.clientWidth + 1]));
    ok(JSON.stringify(row) === JSON.stringify([["SPAN", "Spin & Gold 6-max", null, "on", true], ["A", "Daily Hyper", "hyper.html", "", true]]), "the row of the two games: this page marked, the Daily Hyper page a link: " + JSON.stringify(row));
    const at = await page.evaluate(() => { const row = document.querySelector("nav.twogames"), y = (e) => e.getBoundingClientRect(); return [row.previousElementSibling.id, row.nextElementSibling.id, Math.round(y(document.querySelector("#tabs")).top - y(row).bottom), Math.round(y(row).height)]; });
    ok(at[0] === "top" && at[1] === "tabs" && at[2] >= 0 && at[2] < 20 && at[3] >= 28 && at[3] <= 40, "... between the bar and the tabs, a row some thirty pixels high: " + at.join(" "));
    /* the card of recorded games has the class "games": the row's own styles must not reach it */
    ok(await page.evaluate(() => { const c = document.querySelector("#games .card"); return !c || getComputedStyle(c).display !== "grid"; }), "the row's styles do not reach the card of recorded games");
    if (/index\.html$/.test(page0)) ok(fs.existsSync(path.join(path.dirname(page0.replace("file://", "")), "hyper.html")), "... and that page is beside this one");
  }
  /* the keyboard */
  await page.keyboard.press("k"); await page.keyboard.press("9"); await page.keyboard.press("o");
  s = await slab();
  ok(/K9o · BTN/.test(s) && /RAISE/.test(s) && /FOLD TO AN ALL-IN/i.test(s), "K9o by the keyboard raises and folds to an all-in: " + s.slice(0, 80));

  /* the big blind against all-ins: the page asks who it was, and answers when a seat is tapped (page 11 answered
     its own guess, the small blind) */
  const asking = () => page.evaluate(() => window.MenloSix.asks());
  await page.click('.seats button[data-set=\'{"seat":5}\']');
  let x = await st();
  ok(x.line === "allin" && x.named == null && (await asking()), "the big blind starts with a question, not with an all-in from the nearest seat: " + JSON.stringify([x.line, x.who, x.named]));
  s = await slab();
  ok(/^K9o \| BB · /.test(s) && /WHO MOVED ALL-IN\?/i.test(s) && /UTG \| HJ \| CO \| BTN \| SB/.test(s) && /Everybody folded: there is nothing to decide/.test(s) && !/prize money/.test(s),
     "the question in the answer's place, a button a seat: " + s.slice(0, 120));
  ok((await page.$$eval(".sub button[data-who].on", (b) => b.length)) === 0 && (await page.$$eval(".map .pod.allin", (b) => b.length)) === 0 &&
     (await page.$$eval(".map button.pod.can.ask", (b) => b.length)) === 5, "while the page asks, no seat is shown as all-in and the five seats on the map are ringed");
  ok((await page.$eval("#chart", (e) => e.innerHTML)) === "" && /All-in: who\?/i.test(await page.$eval("#mini", (e) => e.innerText)), "no chart to a question; the bar at the top carries the question");
  await page.click('#answer .whom button[data-who="3"]');
  x = await st();
  ok(JSON.stringify(x.who) === "[3]" && x.named === "allin:3" && !(await asking()), "all-in from the button only: the first tap names the seat, and does not add it to a guess: " + JSON.stringify([x.who, x.named]));
  ok((await page.$$eval(".sub button[data-who].on", (b) => b.map((e) => e.innerText).join())) === "BTN" && (await page.$$eval(".map .pod.allin", (b) => b.length)) === 1 &&
     (await page.$$eval(".map button.pod.ask", (b) => b.length)) === 0, "the seat that was tapped is the one shown");
  s = await slab();
  ok(/BB against a BTN all-in/.test(s) && /A call needs\s*\d+%/.test(s) && /By chips alone\s*\d+%/.test(s), "what a call needs, with the prizes and without: " + s.slice(0, 60));
  const need = +/A call needs\s*(\d+)%/.exec(s)[1], chips = +/By chips alone\s*(\d+)%/.exec(s)[1];
  ok(need > chips, `a call needs more than its price: ${need}% for ${chips}%`);
  await same("against one all-in");
  await page.click('.map button.pod[data-who="1"]');
  s = await slab();
  ok(/all-ins from HJ and BTN/.test(s), "a second all-in tapped on the map: " + s.slice(0, 70));
  await same("against two all-ins");

  /* a raise, a caller, its size */
  await page.click('button[data-set=\'{"line":"raise"}\']');
  x = await st();
  ok(x.line === "raise" && x.who.length === 1 && x.named == null && (await asking()), "a raise has one raiser, and the page asks who: " + JSON.stringify([x.who, x.named]));
  s = await slab();
  ok(/WHO RAISED\?/i.test(s) && (await page.$$eval('.sub button[data-who].on, .sub button[data-caller]', (b) => b.length)) === 0, "who raised? No seat is chosen, and no callers are offered yet: " + s.slice(0, 80));
  await page.click('.sub button[data-who="2"]'); await page.click('button[data-caller="3"]'); await page.click('button[data-set=\'{"size":2.5}\']');
  x = await st();
  ok(x.named === "raise:2,3" && !(await asking()), "the raiser was named, and his caller with him: " + JSON.stringify([x.who, x.named]));
  s = await slab();
  ok(/CO raise to 2.5bb, BTN called/.test(s) && /The call's price\s*\d+%/.test(s), "a raise and a caller: " + s.slice(0, 90));
  await same("against a raise and a caller");
  /* limpers */
  await page.click('button[data-set=\'{"line":"limp"}\']');
  s = await slab();
  ok(/WHO CALLED\?/i.test(s) && (await asking()), "limpers: who called? " + s.slice(0, 70));
  await page.click('#answer .whom button[data-who="4"]');
  s = await slab();
  ok(/BB behind SB, who only called/.test(s), "behind a limper: " + s.slice(0, 70));
  const limp = await codes();
  ok(limp.every((c) => c === "CHECK" || c === "ALLIN"), "the big blind behind a limper checks or moves in, never folds");
  await same("behind a limper");

  /* the kinds of player, first in from the button.  (Another seat of your own: the small blind who called is
     not before the button, and a line that would now be a question goes.) */
  await page.click('.seats button[data-set=\'{"seat":3}\']');
  x = await st();
  ok(x.line === "open" && x.named == null && !(await asking()), "another seat of your own: what was said of a seat that is no longer before you goes, and the page does not ask about it: " + JSON.stringify([x.line, x.who, x.named]));
  await settle();
  const count = async () => (await codes()).filter((c) => c === "ALLIN").length;
  const before = await count();
  t0 = Date.now();
  for (const seat of [5, 4]) for (let tap = 0; tap < 4; tap++) await page.click(`button[data-prof="${seat}"]`);     // solid, for chips, tight, calls wide
  await settle();
  const took = Date.now() - t0;
  x = await st();
  ok(x.prof[5] === "station" && x.prof[4] === "station" && x.prof[0] === "unknown", "four taps: calls wide " + JSON.stringify(x.prof));
  const after = await count();
  ok(after < before, `fewer all-ins against blinds that call wide: ${before} -> ${after}`);
  s = await slab();
  ok(/Counted: SB calls wide, BB calls wide/.test(s), "the answer says whom it counted: " + s.slice(-80));
  await same("against players who call wide");
  console.log(`eight changes of a kind of player: ${took} ms (the solved game is kept)`);
  await page.click('button[data-all="wild"]');
  x = await st();
  ok(x.prof.every((p) => p === "wild"), "everybody wild");
  await same("against a wild table");
  /* players who play for chips: the game is solved a second time for chips, and they hold its ranges */
  await page.click('button[data-all="chips"]');
  x = await st();
  ok(x.prof.every((p) => p === "chips"), "everybody plays for chips");
  s = await slab();
  ok(/Counted: every other player plays for chips\./.test(s), "the answer says whom it counted: " + s.slice(-120));
  await same("against a table that plays for chips");
  /* the bubble: unknown players (the kind every player starts as), solid ones, and a big blind who plays for chips */
  await page.evaluate(() => window.MenloSix.set({n: 3, stacks: [9, 6, 5], prof: ["unknown", "unknown", "unknown"], seat: 0, line: "open", who: [], game: "x4", r1: 1, r2: 6, suited: false}));
  await settle();
  const unknown = await count();
  s = await slab();
  ok(!/Counted:/.test(s), "nothing is counted of players of whom nothing is known: " + s.slice(-100));
  ok((await page.$$eval("#chart .cell.moved", (els) => els.length)) > 5, "the chart marks what is played another way against solid players");
  await same("the bubble against unknown players");
  await page.click('button[data-all="loose"]');
  await settle();
  const manyCalls = await count();
  s = await slab();
  ok(/Counted: every other player calls a lot\./.test(s), "players who call a lot are counted: " + s.slice(-100));
  await same("the bubble against players who call a lot");
  await page.click('button[data-all="std"]');
  await settle();
  const solid = await count();
  s = await slab();
  ok(/Counted: every other player is solid\./.test(s) && !/Against solid players/.test(s), "solid players are counted, and there is nothing to set them against: " + s.slice(-100));
  ok(manyCalls < solid - 20 && unknown !== solid && unknown > manyCalls + 20, `on the bubble far fewer all-ins against players who call a lot than against solid ones, and against unknown players another answer than either: solid ${solid}, calls a lot ${manyCalls}, unknown ${unknown} hands`);
  ok((await page.$$eval("#chart .cell.moved", (els) => els.length)) === 0, "no dots against solid players");
  await same("the bubble against solid players");
  await page.click('button[data-prof="2"]');
  x = await st();
  ok(x.prof[2] === "chips" && x.prof[1] === "std", "one tap on from solid: for chips " + JSON.stringify(x.prof));
  await settle();
  const loose = await count();
  ok(loose < solid - 20, `and against a big blind who plays for chips: ${solid} -> ${loose} hands`);
  await same("the bubble against a big blind who plays for chips");
  /* what the kind changed: said under the answer, and marked in the chart */
  {
    x = await st();
    const mine = await codes(), plain = direct(Object.assign({}, x, {prof: x.prof.map(() => "std")})).code;
    const verb = (c) => (c === "RAISE_CALL" ? "RAISE" : c === "LIMP" ? "CALL" : c);
    const moved = []; for (let h = 0; h < 169; h++) if (verb(mine[h]) !== verb(plain[h])) moved.push(h);
    const dots = await page.$$eval("#chart .cell.moved", (els) => els.map((e) => +e.dataset.hand));
    ok(moved.length > 20 && JSON.stringify(dots) === JSON.stringify(moved), `the chart marks the ${moved.length} hands the kind of player changed (${dots.length} marked)`);
    await page.click('button[data-act="clear"]');
    s = await slab();
    ok(/Against solid players: all-in \d+%/.test(s), "without a hand, the ranges against solid players: " + s.slice(-90));
    const h = moved.find((k) => plain[k] === "ALLIN" && mine[k] === "FOLD");
    await page.click(`#chart .cell[data-hand="${h}"]`);
    s = await slab();
    ok(/FOLD/i.test(s) && /Counted: SB is solid, BB plays for chips\. Against solid players: all-in\./.test(s), `${E.HANDS[h]}: the answer says what it would be against solid players: ` + s.slice(0, 40) + " ... " + s.slice(-110));
    const kept = (await codes()).findIndex((c, k) => verb(c) === verb(plain[k]) && c === "ALLIN");
    await page.click(`#chart .cell[data-hand="${kept}"]`);
    s = await slab();
    ok(!/Against solid players/.test(s), `${E.HANDS[kept]}: nothing is said where the play is the same`);
    const foot = await page.$eval("#chart .foot", (e) => e.innerText);
    ok(/A dot marks a hand that is played another way against solid players \(\d+% of hands\)/.test(foot), "the chart's foot explains the dots: " + foot.slice(60, 190));
  }
  await page.evaluate(() => window.MenloSix.set({n: 6, stacks: [15, 15, 15, 15, 15, 15], prof: ["unknown", "unknown", "unknown", "unknown", "unknown", "unknown"], seat: 3, line: "open", who: [], game: "x4", r1: null, r2: null}));
  await settle();

  /* stacks: a preset for a chosen seat, a typed stack, a player out, next hand */
  await page.click('button.sname[data-set=\'{"edit":5}\']'); await page.click('button[data-preset="6"]');
  x = await st();
  ok(x.stacks[5] === 6, "the number buttons set the chosen seat: " + JSON.stringify(x.stacks));
  await page.fill("#stack-0", "22.5"); await page.press("#stack-0", "Enter");
  x = await st();
  ok(x.stacks[0] === 22.5, "a typed stack: " + JSON.stringify(x.stacks));
  await page.click('button[data-more="2"]'); await page.click('button[data-less="1"]');
  x = await st();
  ok(x.stacks[2] === 16 && x.stacks[1] === 14, "plus and minus: " + JSON.stringify(x.stacks));
  await same("unequal stacks");
  await page.click('button[data-out="1"]');
  x = await st();
  ok(x.n === 5 && x.seat === 2 && JSON.stringify(x.stacks) === "[22.5,16,15,15,6]", "a player out: " + JSON.stringify([x.n, x.seat, x.stacks]));
  for (let tap = 0; tap < 3; tap++) await page.click('button[data-prof="4"]');          // solid, for chips, tight
  await page.click("#btn-next");
  x = await st();
  ok(x.seat === 1 && JSON.stringify(x.stacks) === "[16,15,15,6,22.5]" && x.prof[3] === "tight" && x.r1 === null,
     "next hand moves the seat, the stacks and the kinds of player on: " + JSON.stringify([x.seat, x.stacks, x.prof]));
  const nextText = (await page.$eval("#btn-next", (e) => e.innerText)).replace(/\s+/g, " ");
  ok(/Next( hand)? → HJ/.test(nextText), "the button says where next hand takes you: " + nextText);
  s = await slab();
  ok(/Your cards\?/i.test(s) && /Here:/.test(s), "without cards the slab says how wide the spot is: " + s.slice(0, 120));
  for (let k = 0; k < 3; k++) await page.click('button[data-act="fewer"]');
  x = await st();
  ok(x.n === 2 && x.stacks.length === 2, "down to two players: " + JSON.stringify(x.stacks));
  ok(await page.$eval('button[data-act="fewer"]', (b) => b.disabled), "no fewer than two");
  await same("heads-up");
  await page.click('button[data-act="more"]');
  x = await st();
  ok(x.n === 3 && x.stacks[0] === 15, "a player more: " + JSON.stringify(x.stacks));

  /* the wheel changes the prizes and so the answer */
  await page.evaluate(() => window.MenloSix.set({n: 3, stacks: [10, 10, 10], prof: ["std", "std", "std"], seat: 2, line: "allin", who: [0], game: "x4", r1: 0, r2: 4, suited: true}));
  await settle();
  const tight = (await codes()).filter((c) => c === "CALL").length;
  await page.click('button[data-set=\'{"game":"x100"}\']');
  await settle();
  const four = (await codes()).filter((c) => c === "CALL").length;
  ok(four !== tight, `other prizes, another answer (three left: x4 calls ${tight} hands, x100 ${four})`);
  ok(/pays 40, 30, 20 and 10 buy-ins/.test(await page.$eval(".field.game .subhint", (e) => e.innerText)), "the wheel's prizes are shown");
  await same("x100 prizes");

  /* after your own raise */
  await page.evaluate(() => window.MenloSix.set({n: 6, stacks: [26, 26, 26, 26, 26, 26], prof: ["std", "std", "std", "std", "std", "std"], seat: 2, line: "open", who: [], r1: 1, r2: 3, suited: true, game: "x10"}));
  s = await slab();
  ok(/KJs · CO, first in/.test(s) && /RAISE \| TO 2.2BB/.test(s), "KJs in the cutoff with 26bb raises to 2.2bb: " + s.slice(0, 80));
  await page.waitForSelector(".planrow", {timeout: 60000});
  const planText = await page.$$eval(".planrow", (r) => r.map((e) => e.innerText.replace(/\s+/g, " ").trim()).join(" ; "));
  ok(/BTN moves all-in/.test(planText) && /BB moves all-in/.test(planText), "the plan names the players behind: " + planText);
  const said = /BB moves all-in (\w+)/.exec(planText)[1].toUpperCase();
  await page.click(".planrow:last-child");
  s = await slab();
  x = await st();
  ok(x.line === "re_allin" && x.size === 2.2 && /CO raised to 2.2bb, BB all-in/.test(s), "a tap on the plan goes to that spot: " + s.slice(0, 80));
  ok(new RegExp("\\| " + said + " \\|").test(s), `... and the spot says what the plan said (${said}): ` + s.slice(0, 120));
  await same("after your own raise");

  /* the bar at the top shows the answer while the answer is out of sight */
  await page.evaluate(() => window.scrollTo(0, 1400));
  await page.waitForFunction(() => document.getElementById("top").classList.contains("away"), null, {timeout: 5000});
  const mini = await page.$eval("#mini", (e) => e.innerText.replace(/\s+/g, " "));
  ok(/KJs/.test(mini) && new RegExp(said, "i").test(mini), "the bar at the top carries the answer: " + mini);
  ok(await page.$eval("#mini", (e) => getComputedStyle(e).display !== "none"), "... and shows it");
  if (shots) await page.screenshot({path: path.join(shots, "six-phone-scrolled.png")});
  await page.evaluate(() => window.scrollTo(0, 0));

  /* reset and undo */
  await page.click("#btn-reset");
  x = await st();
  ok(x.n === 6 && x.stacks.every((v) => v === 15) && x.game === "x4" && x.line === "open", "reset puts every choice back");
  await page.click("#btn-reset");
  x = await st();
  ok(x.game === "x10" && x.line === "re_allin" && x.stacks[0] === 26, "undo brings the spot back");
  /* the page remembers */
  await page.reload();
  await settle();
  x = await st();
  ok(x.game === "x10" && x.line === "re_allin" && x.stacks[0] === 26 && x.r1 === 1, "the spot is kept over a reload");
  /* what page 8 kept, under its own name, is taken over once: its players were all what is now Solid,
     because nothing was known of them */
  const names = await page.evaluate(() => [localStorage.getItem("menlo.six.v2"), localStorage.getItem("menlo.six.v1")]);
  ok(!!names[0] && !names[1], "the page keeps its choices under a name of its own");
  const page8 = {game: "x6", n: 4, seat: 1, stacks: [9, 8, 7, 6], prof: ["std", "std", "tight", "std"], r1: null, r2: null, suited: false, line: "open", who: [], size: 2, edit: null, drill: null};
  await page.evaluate((old) => { localStorage.removeItem("menlo.six.v2"); localStorage.setItem("menlo.six.v1", JSON.stringify(old)); }, page8);
  await page.reload();
  await settle();
  x = await st();
  ok(x.game === "x6" && x.n === 4 && x.stacks.join() === "9,8,7,6" && x.prof.join() === "unknown,unknown,tight,unknown",
     "what page 8 kept is taken over, its standard players as unknown: " + JSON.stringify([x.game, x.stacks, x.prof]));
  /* a copy of page 8 that runs afterwards (the site gone back a page) writes under its own name: the kinds stay */
  await page.click('button[data-prof="3"]');                                             // unknown -> solid
  await page.click('button[data-prof="3"]');                                             // -> for chips
  await settle();
  await page.evaluate((old) => localStorage.setItem("menlo.six.v1", JSON.stringify(Object.assign({}, old, {prof: ["std", "std", "std", "std"], kinds: 2}))), page8);
  await page.reload();
  await settle();
  x = await st();
  ok(x.prof.join() === "unknown,unknown,tight,chips", "what page 8 writes afterwards changes nothing here: " + JSON.stringify(x.prof));
  /* and garbage under either name is a fresh start, not an error */
  const sound = (y) => y.n >= 2 && y.n <= 6 && y.stacks.length === y.n && y.prof.length === y.n && y.seat >= 0 && y.seat < y.n && !!Coach.GAMES[y.game] && y.prof.every((q) => q in PROF) && y.stacks.every((v) => v > 0);
  for (const [what, v2, v1] of [["what is no JSON", "{not json", null], ["a state of the wrong shape", null, JSON.stringify({prof: 7, stacks: "x", n: 99, seat: -3, game: "x9", who: 4, line: "?"})],
                                ["a state of the wrong shape under the page's own name", JSON.stringify({prof: ["nobody", "std"], stacks: [0, -4, "a"], n: 3, seat: 9, drill: {score: 1}}), null]]) {
    await page.evaluate(([a, b]) => { for (const [name, text] of [["menlo.six.v2", a], ["menlo.six.v1", b]]) { if (text == null) localStorage.removeItem(name); else localStorage.setItem(name, text); } }, [v2, v1]);
    await page.reload();
    await settle();
    x = await st();
    ok(sound(x), `${what} in the browser's store is a sound table: ` + JSON.stringify([x.game, x.n, x.seat, x.stacks, x.prof]));
    ok((await slab()).length > 0, `... and the page answers (${what})`);
  }
  await page.click("#btn-reset");

  /* the drill */
  await page.click("#btn-drill");
  let right = 0;
  for (let round = 0; round < 6; round++) {
    await page.waitForSelector(".choice[data-say]", {timeout: 120000});
    x = await st();
    ok(!!x.drill && x.drill.hand != null && x.drill.said == null, "the drill deals a hand");
    ok(!(await page.$("#answer .slab")) && !(await page.$("#chart .cell")), "the answer is hidden until you say yours");
    const truth = direct(x), code = truth.code[x.drill.hand];
    const options = await page.$$eval(".choice[data-say]", (b) => b.map((e) => e.dataset.say));
    ok(options.includes("FOLD") && options.length >= 2, "the drill offers the plays of the spot: " + options.join(", "));
    /* answer right on even rounds, wrong on odd ones */
    const want = code === "RAISE_CALL" ? "RAISE" : code === "ALLIN" && x.line === "allin" ? "CALL" : code;
    const say = round % 2 === 0 ? want : options.find((o) => o !== want);
    await page.click(`.choice[data-say="${say}"]`);
    await page.waitForSelector("#answer .slab");
    const verdict = await page.$eval(".drill .ask", (e) => e.innerText.replace(/\s+/g, " "));
    const y = await st();
    if (round % 2 === 0) { right++; ok(y.drill.right && /Right:/.test(verdict), `a right answer is right (${say} with ${E.HANDS[x.drill.hand]}): ${verdict}`); }
    else ok(!y.drill.right && /The play is/.test(verdict), `a wrong answer is told the play (${say} for ${code}): ${verdict}`);
    ok(y.drill.score.n === round + 1 && y.drill.score.right === right, "the score counts: " + JSON.stringify(y.drill.score));
    if (round === 0) {
      /* the drill's sentences are paragraphs too (pages 14 and 15 set them, like the plan's and the clock's, in a column a word wide) */
      const lines = await page.$$eval(".drill p.rule", (els) => els.map((e) => [Math.round(e.getBoundingClientRect().width), getComputedStyle(e).display]));
      ok(lines.length >= 1 && lines.every((b) => b[0] > 200 && b[1] === "block"), "the drill's sentences are paragraphs: " + JSON.stringify(lines));
    }
    if (round === 0 && shots) await page.screenshot({path: path.join(shots, "six-phone-drill.png"), fullPage: true});
    await page.click('button[data-act="deal"]');
  }
  await page.waitForSelector(".choice[data-say]", {timeout: 120000});
  /* the drill against players who play for chips: the spot is dealt with that kind, named in the question,
     and the answer is the coach's against them; the score starts again */
  await page.click('.drill button[data-table="chips"]');
  for (let round = 0; round < 3; round++) {
    await page.waitForSelector(".choice[data-say]", {timeout: 120000});
    x = await st();
    ok(x.drill.table === "chips" && x.prof.every((p, k) => k === x.seat || p === "chips"), "the drill's players play for chips: " + JSON.stringify(x.prof));
    ok(x.drill.score.n === round, "the choice of players has its own score: " + JSON.stringify(x.drill.score));
    const asked = await page.$eval(".drill", (e) => e.innerText.replace(/\s+/g, " "));
    ok(/plays for chips\. Your play\?/.test(asked), "the question names the players' kind: " + asked.slice(-120));
    const truth = direct(x), code = truth.code[x.drill.hand];
    const want = code === "RAISE_CALL" ? "RAISE" : code === "ALLIN" && x.line === "allin" ? "CALL" : code;
    await page.click(`.choice[data-say="${want}"]`);
    await page.waitForSelector("#answer .slab");
    const y = await st();
    ok(y.drill.right, `against players who play for chips the coach's play is right (${want} with ${E.HANDS[x.drill.hand]})`);
    if (round === 0) await same("the drill against players who play for chips");
    if (round === 0 && shots) await page.screenshot({path: path.join(shots, "six-phone-drill-chips.png"), fullPage: true});
    await page.click('button[data-act="deal"]');
  }
  await page.waitForSelector(".choice[data-say]", {timeout: 120000});
  await page.click('.drill button[data-table="mixed"]');
  await page.waitForSelector(".choice[data-say]", {timeout: 120000});
  x = await st();
  ok(x.drill.table === "mixed" && x.prof.every((p) => p === "std" || p === "chips") && x.drill.score.n === 0, "a mixed table: " + JSON.stringify(x.prof));
  await page.click('.drill button[data-table="std"]');
  await page.waitForSelector(".choice[data-say]", {timeout: 120000});
  x = await st();
  ok(x.drill.table === "std" && x.prof.every((p) => p === "std") && x.drill.score.n === 0, "and solid players");
  await page.click('.drill button[data-table="unknown"]');
  await page.waitForSelector(".choice[data-say]", {timeout: 120000});
  x = await st();
  ok(x.drill.table === "unknown" && x.drill.score.n === 6 && x.drill.scores.chips.n === 3, "each choice of players keeps its score: " + JSON.stringify(x.drill.scores));
  await page.click("#btn-drill");
  x = await st();
  ok(!x.drill, "leaving the drill");
  await settle();

  /* ---------- a game is recorded: its start, every hand as it stood on the page, how it ended ---------- */
  const rec = () => page.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.record())));
  const kept = (name) => page.evaluate((n) => localStorage.getItem(n), name);
  const words = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, " ").trim());
  const strip = () => words("#rec");
  const drillWord = () => words("#btn-drill");
  const tapCards = async (a, b, suited) => { await page.click(`button.key[data-rank="${a}"]`); await page.click(`button.key[data-rank="${b}"]`); if (suited) await page.click(".suit button:first-child"); };
  const wheel = (g) => page.click(`button[data-set='{"game":"${g}"}']`);
  await page.evaluate(() => window.MenloSix.set({game: "x6", n: 4, seat: 1, stacks: [9, 6, 5, 22], prof: ["std", "tight", "chips", "wild"], line: "open", who: [], r1: 0, r2: 0, suited: false}));
  await settle();
  let r = await rec();
  ok(r.cur === null && r.games.length === 0 && (await strip()) === "" && !(await page.$(".played")), "no game is recorded until it is asked for, and nothing asks what you played");
  ok(/Record a game and the page keeps it/.test(await words("#games")), "the list of games says what recording does");
  await page.click(".recstart");
  x = await st(); r = await rec();
  ok(x.n === 6 && x.stacks.every((v) => v === 15) && x.prof.every((p) => p === "unknown") && x.r1 === null && x.game === "x6" && x.seat === 1 && x.line === "open",
     "recording starts a game: six players with the wheel's stack, nothing known of anybody, no cards: " + JSON.stringify([x.n, x.stacks, x.prof, x.seat, x.r1]));
  ok(r.cur && r.cur.hands.length === 0 && r.cur.game === "x6" && JSON.stringify(r.cur.prizes) === "[4,2]" && /^\d{8}-\d{6}-[0-9a-z]{4}$/.test(r.cur.id) && Math.abs(Date.now() - r.cur.started) < 60000 &&
     r.cur.zone === new Date().getTimezoneOffset() && r.cur.place === null, "the game has an id, its wheel and its start: " + JSON.stringify(r.cur && [r.cur.id, r.cur.game, r.cur.zone]));
  ok(/^Recording hand 1 · x6/.test(await strip()), "the line under the bar says a game is being recorded: " + await strip());
  ok(/Finish/.test(await drillWord()) && !(await page.$(".recstart")), "the drill's button is Finish meanwhile, and no second game can be started");
  /* the wheel is known once it has spun: the starting stacks follow it until a hand is put away */
  await wheel("x8");
  x = await st();
  ok(x.game === "x8" && x.stacks.every((v) => v === 25), "the starting stacks follow the wheel: " + JSON.stringify(x.stacks));
  /* Reset puts the table back and leaves the game and its wheel alone */
  await page.click('button[data-more="2"]'); await page.click("#btn-reset");
  x = await st(); r = await rec();
  ok(!!r.cur && x.game === "x8" && x.stacks.every((v) => v === 25) && x.seat === 3, "Reset keeps the game that is being recorded, and its wheel: " + JSON.stringify([x.game, x.stacks, x.seat]));
  await wheel("x4");
  x = await st();
  ok(x.game === "x4" && x.stacks.every((v) => v === 15), "... and the wheel can still be put right: " + JSON.stringify(x.stacks));

  /* a hand: the cards, what you played (one tap under the answer), next hand */
  await tapCards(0, 0, false);
  s = await slab();
  const offered = await page.$$eval(".played .chip", (b) => b.map((e) => e.innerText));
  ok(offered.join(",") === "Fold,Call,Raise,All-in", "under the answer: what you played, by the spot: " + offered.join(","));
  await page.click('.played [data-rec="did:FOLD"]');
  let told = await words(".played");
  ok(/Not the page's play: it gives up \d+\.\d\dbb\./.test(told), "a play that is not the page's is told what it gives up: " + told);
  await page.click('.played [data-rec="did:RAISE"]');
  told = await words(".played");
  ok(/The page's play\./.test(told) && (await page.$eval('.played [data-rec="did:RAISE"]', (e) => e.classList.contains("on") && e.getAttribute("aria-pressed") === "true")), "a second tap says another play: " + told);
  if (shots) await page.screenshot({path: path.join(shots, "six-phone-recording.png")});
  let truth = direct(await st());
  await page.click("#btn-next");
  r = await rec(); x = await st();
  let h = r.cur.hands[0];
  ok(r.cur.hands.length === 1 && h.no === 1 && h.hand === "AA" && h.pos === "BTN" && h.seat === 3 && h.n === 6 && h.line === "open" && h.did === "RAISE" && !h.set && h.game === "x4" && !("who" in h) &&
     JSON.stringify(h.stacks) === "[15,15,15,15,15,15]" && JSON.stringify(h.kinds) === '["unknown","unknown","unknown",null,"unknown","unknown"]' && h.t >= r.cur.started,
     "next hand puts the hand away as it stood: " + JSON.stringify(h));
  ok(h.page && h.page.play === truth.code[H.AA] && Math.abs(h.page.delta - truth.delta[H.AA]) < 0.001 && h.page.size === 2 && h.page.calls === 2 && h.page.close === false,
     "... with the page's answer, which is the coach's: " + JSON.stringify(h.page));
  ok(x.seat === 2 && x.r1 === null && x.line === "open", "... and the page is on the next hand");
  ok(/^Recording hand 2 · x4/.test(await strip()) && /Take back hand 1/.test(await strip()), "the line counts the hands: " + await strip());
  /* a hand that is not entered is put away too: the game keeps its count of hands */
  await page.keyboard.press("n");
  r = await rec();
  ok(r.cur.hands.length === 2 && r.cur.hands[1].hand === null && r.cur.hands[1].page === null && r.cur.hands[1].did === null && r.cur.hands[1].pos === "CO", "a hand without cards is put away too (by the key N): " + JSON.stringify(r.cur.hands[1]));
  /* a hand that goes on: a raise first in, then an all-in behind; the first answer stays with it */
  await tapCards(1, 1, false);
  await settle();
  await page.click('.played [data-rec="did:RAISE"]');
  await page.waitForSelector(".planrow", {timeout: 60000});
  await page.click(".planrow:last-child");
  await settle();
  const facing = await page.$$eval(".played .chip", (b) => b.map((e) => e.innerText));
  ok(facing.join(",") === "Fold,Call", "against an all-in the plays are fold and call: " + facing.join(","));
  ok(!(await page.$(".played .chip.on")), "... and what was said first in is not said for this spot");
  await page.click('.played [data-rec="did:CALL"]');
  await page.click("#btn-next");
  r = await rec(); h = r.cur.hands[2];
  ok(h.hand === "KK" && h.pos === "HJ" && h.line === "re_allin" && JSON.stringify(h.who) === "[5]" && h.size === 2 && h.set === true && h.did === "CALL" && h.page.play === "CALL" &&
     h.first && /^RAISE/.test(h.first.play) && h.first.did === "RAISE", "a hand that went on keeps the first answer and what was said there: " + JSON.stringify(h));
  /* a hand put away before its answer is worked out gets it afterwards */
  await page.click('button[data-more="0"]');                       // a table nobody has solved yet
  await tapCards(5, 12, false);
  await page.click("#btn-next");
  await page.waitForFunction(() => window.MenloSix.record().cur.hands.every((q) => !q.hand || q.page), null, {timeout: 120000});
  r = await rec(); h = r.cur.hands[3];
  truth = direct({game: "x4", stacks: h.stacks, prof: h.kinds.map((k) => k || "std"), seat: h.seat, line: "open", who: [], size: 2});
  ok(h.hand === "92o" && h.pos === "UTG" && h.stacks[0] === 16 && h.page.play === truth.code[H["92o"]] && Math.abs(h.page.delta - truth.delta[H["92o"]]) < 0.001,
     "a hand put away before its answer was worked out gets it afterwards: " + JSON.stringify(h.page));
  ok(!!JSON.parse(await kept("menlo.six.game.v1")).cur.hands[3].page, "... in the browser's store too");
  /* take back: the last hand comes back onto the page, to be put right */
  await page.click('#rec [data-rec="back"]');
  x = await st(); r = await rec();
  ok(r.cur.hands.length === 3 && x.seat === 0 && x.stacks[0] === 16 && x.r1 === 5 && x.r2 === 12 && !x.suited && x.line === "open", "take back brings the last hand back onto the page: " + JSON.stringify([x.seat, x.stacks, x.r1, x.r2]));
  await page.click('.played [data-rec="did:FOLD"]');
  await page.click("#btn-next");
  r = await rec();
  ok(r.cur.hands.length === 4 && r.cur.hands[3].did === "FOLD" && r.cur.hands[3].hand === "92o" && r.cur.hands[3].no === 4, "... and it is put away again: " + JSON.stringify(r.cur.hands[3]));
  /* the big blind: the page asks who moved all-in.  A hand that is put away before it is told says so, and has
     no answer (page 11 kept its own guess, the small blind, with the answer to it) */
  x = await st();
  ok(x.seat === 5 && x.line === "allin" && JSON.stringify(x.who) === "[4]" && x.stacks[5] === 16 && (await asking()), "the big blind comes round with its stack, and with the question: " + JSON.stringify([x.seat, x.line, x.who, x.stacks]));
  await tapCards(2, 3, false);
  await settle();
  ok(!(await page.$(".played")) && /WHO MOVED ALL-IN\?/i.test(await slab()), "while the page asks there is no answer to set a play against: the row You played waits");
  await page.click("#btn-next");
  r = await rec(); h = r.cur.hands[4];
  ok(h.hand === "QJo" && h.line === "allin" && JSON.stringify(h.who) === "[4]" && !h.set && h.asked === true && h.page === null && !h.none && (await page.evaluate(() => window.MenloSix.owed().length)) === 0,
     "a hand put away while the page asks: marked so, not marked as chosen, no answer, and none is owed: " + JSON.stringify(h));
  await page.click('#rec [data-rec="back"]');
  x = await st();
  ok(x.r1 === 2 && x.r2 === 3 && x.seat === 5 && (await asking()), "taken back, the page asks again: " + JSON.stringify([x.line, x.who, x.named]));
  await page.click('.sub button[data-who="3"]');
  await settle();
  await page.click('.played [data-rec="did:CALL"]');
  told = await words(".played");
  ok(/Not the page's play: it gives up \d+\.\d\dbb\./.test(told), "a call the page folds is told what it gives up: " + told);
  await page.click("#btn-next");
  r = await rec(); h = r.cur.hands[4];
  ok(h.set === true && JSON.stringify(h.who) === "[3]" && h.did === "CALL" && h.page.play === "FOLD" && h.pos === "BB", "what happened, chosen by hand, is marked so: " + JSON.stringify(h));
  /* the game that is being recorded is kept over a reload */
  await page.reload();
  await settle();
  r = await rec(); x = await st();
  ok(!!r.cur && r.cur.hands.length === 5 && /^Recording hand 6/.test(await strip()) && /Finish/.test(await drillWord()) && x.seat === 4, "a reload keeps the game that is being recorded: " + await strip());

  /* how it ended: the place, one tap */
  await page.click('button[data-out="0"]'); await page.click('button[data-out="0"]');
  await tapCards(0, 1, true);
  await settle();
  await page.click("#btn-drill");
  let form = await strip();
  ok(/How did the game end\?/i.test(form) && /x4 pays 2\.5 and 1\.5 buy-ins/.test(form) && /6 hands, the one on the page as its last/.test(form) && /Out with 4 at the table is 4th/.test(form), "Finish asks how the game ended: " + form);
  const places = await page.$$eval("#rec .place", (b) => b.map((e) => e.innerText.replace(/\s+/g, " ").trim()));
  ok(places.length === 6 && places[0] === "1st 2.5" && places[1] === "2nd 1.5" && /^3rd/.test(places[2]) && /^6th/.test(places[5]), "six places, with what they pay: " + places.join(", "));
  ok(/Back/.test(await drillWord()), "the button at the top goes back to the game");
  if (shots) await page.screenshot({path: path.join(shots, "six-phone-finish.png")});
  await page.keyboard.press("n");
  r = await rec();
  ok(r.cur.hands.length === 5, "the keys do nothing while the question is open");
  await page.click("#btn-drill");
  ok(/^Recording hand 6/.test(await strip()), "back to the game: " + await strip());
  await page.click("#btn-drill");
  const note = 'second, "after" a <long> heads-up & more';
  await page.fill("#rec [data-note]", note);
  await page.click('#rec [data-rec="drop"]');
  ok(/Tap again: the game is gone/.test(await strip()) && !!(await rec()).cur, "throwing a game away wants a second tap");
  ok((await page.inputValue("#rec [data-note]")) === note, "the note stays while the page is drawn again");
  await page.click('#rec [data-rec="place:2"]');
  r = await rec();
  const g1 = r.games[0];
  ok(r.cur === null && r.games.length === 1 && g1.place === 2 && g1.prize === 1.5 && g1.game === "x4" && g1.hands.length === 6 && g1.hands[5].hand === "AKs" && g1.hands[5].n === 4 && g1.hands[5].pos === "SB" &&
     !!g1.hands[5].page && g1.note === note && g1.ended >= g1.started && !("pending" in g1), "the place keeps the game, with its prize and the hand on the page as its last: " + JSON.stringify(Object.assign({}, g1, {hands: g1.hands.length})));
  ok(/^Kept x4 · 6 hands · 2nd: 1\.5 buy-ins/i.test(await strip()), "the game that was kept is shown: " + await strip());
  ok(JSON.parse(await kept("menlo.six.games.v1")).length === 1 && JSON.parse(await kept("menlo.six.game.v1")).cur === null, "... and is in the browser's store");
  ok(/Drill/.test(await drillWord()) && !!(await page.$(".recstart")), "the drill and a new game are offered again");
  /* the place put right */
  await page.click('#rec [data-rec$=":3"]');
  r = await rec();
  ok(r.games[0].place === 3 && r.games[0].prize === 0 && /3rd: no prize/.test(await strip()), "the place can be put right: " + await strip());
  await page.click('#rec [data-rec$=":3"]');
  r = await rec();
  ok(r.games[0].place === null && r.games[0].prize === null, "the same place again: no place");
  await page.click('#rec [data-rec$=":2"]');
  r = await rec();
  ok(r.games[0].place === 2 && r.games[0].prize === 1.5 && JSON.parse(await kept("menlo.six.games.v1"))[0].place === 2, "... and back");

  /* the games that were kept: what they came to, a game's hands, a hand on the page again */
  let list = await words("#games");
  ok(/1 game: 1 in the money\. Prizes of 1\.5 buy-ins for 1 paid in: \+0\.5\./.test(list), "what the games came to: " + list.slice(0, 160));
  ok(/Your play was said in 4 hands: the page's in 3, another in 1 \(\d\.\d\dbb given up\)\./.test(list), "... and the plays that were said: " + list.slice(0, 260));
  ok(/1 game since (the file was last taken|they were last copied)/.test(list) && /kept in this browser and nowhere else/.test(list), "the page says where the games are");
  await page.click("#games .ghead");
  const rows = await page.$$eval("#games .hrow", (b) => b.map((e) => e.innerText.replace(/\s+/g, " ").trim()));
  ok(rows.length === 6 && /^1 BTN of 6 · 15bb · AA · first in → raise to 2bb; you: raise$/.test(rows[0]) && /^2 CO of 6 · 15bb · no cards$/.test(rows[1]) && /you raised to 2bb, BB all-in → call; you: call$/.test(rows[2]) &&
     /BTN all-in → fold; you: call \(\d\.\d\dbb given up\)$/.test(rows[4]) && /^6 SB of 4 · 16bb · AKs · first in → /.test(rows[5]), "a game's hands, each on a line: " + rows.join(" | "));
  ok((await page.$$eval("#games .hrow.miss", (b) => b.length)) === 1 && (await page.$$eval("#games button.hrow", (b) => b.length)) === 5, "the hand played another way is marked, and a hand with cards can be tapped");
  if (shots) await page.screenshot({path: path.join(shots, "six-phone-games.png"), fullPage: true});
  await page.click("#games button.hrow >> nth=3");
  await settle();
  x = await st(); s = await slab();
  ok(x.seat === 5 && x.r1 === 2 && x.r2 === 3 && x.line === "allin" && JSON.stringify(x.who) === "[3]" && x.stacks[5] === 16 && x.n === 6, "a tap on a hand puts it on the page again: " + JSON.stringify([x.seat, x.line, x.who, x.stacks]));
  let view = await words(".played.view");
  ok(/Hand 5 of 6/i.test(view) && /The page then: fold\. You played: call, which gave up \d\.\d\dbb\./.test(view) && /Hand 4/.test(view) && /Hand 6/.test(view), "... with what the page said then and what you played: " + view);
  ok(/QJo · BB against a BTN all-in/.test(s) && /FOLD/.test(s), "... and the answer is worked out for it as for any hand: " + s.slice(0, 80));
  await page.click('.played.view [data-rec$=":6"]');
  x = await st();
  ok(x.n === 4 && x.r1 === 0 && x.r2 === 1 && x.suited && /Hand 6 of 6/i.test(await words(".played.view")), "the next recorded hand");
  await page.click('button.key[data-rank="5"]');
  ok(!(await page.$(".played.view")), "any other tap and the page is no longer the recorded hand");
  /* the buy-in: of the games to come, and a kept game's own; a note */
  await page.click('#games [data-rec="buyin:5"]');
  r = await rec();
  ok(r.buyin === 5 && r.games[0].buyin === null, "the buy-in is of the games to come");
  await page.click(`#games [data-rec="paid:${g1.id}:3"]`);
  await page.fill("#games [data-gnote]", "it was a long game");
  await page.$eval("#games [data-gnote]", (e) => e.blur());
  r = await rec();
  ok(r.games[0].buyin === 3 && r.games[0].note === "it was a long game" && JSON.parse(await kept("menlo.six.games.v1"))[0].note === "it was a long game", "a kept game's own buy-in and note: " + JSON.stringify([r.games[0].buyin, r.games[0].note]));

  /* a second game: a raise in front, the big blind behind a limper, out of the money */
  await page.click('#games [data-rec="start"]');
  x = await st(); r = await rec();
  ok(!!r.cur && r.cur.buyin === 5 && x.n === 6 && x.stacks.every((v) => v === 15) && x.game === "x4" && x.r1 === null, "the next game starts from the wheel's stacks again, with the buy-in that was set");
  await wheel("x6");
  await page.click('.seats button[data-set=\'{"seat":2}\']');
  await page.click('button[data-set=\'{"line":"raise"}\']'); await page.click('#answer .whom button[data-who="1"]'); await page.click('button[data-set=\'{"size":2.5}\']');
  await tapCards(5, 5, false);
  await settle();
  await page.click('.played [data-rec="did:ALLIN"]');
  await page.click("#btn-next");
  await page.click('.seats button[data-set=\'{"seat":5}\']'); await page.click('button[data-set=\'{"line":"limp"}\']'); await page.click('.map button.pod[data-who="4"]');
  await tapCards(4, 6, false);
  await settle();
  const blind = await page.$$eval(".played .chip", (b) => b.map((e) => e.innerText));
  ok(blind.join(",") === "Check,Raise,All-in", "the big blind behind a limper cannot fold: " + blind.join(","));
  await page.click('.played [data-rec="did:CHECK"]');
  /* nothing of the recorder sticks out, on a phone or a desk, with a game being recorded and a kept one open */
  await page.click("#games .ghead");
  ok((await page.$$eval("#games .hrow", (b) => b.length)) === 6 && (await page.$$eval("#games button.hrow", (b) => b.length)) === 0, "a kept game's hands show while another is recorded, and stay off the page");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({width, height: 800});
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(over <= 0, `while a game is recorded nothing sticks out sideways at ${width}px (by ${over}px)`);
    const clipped = await page.$$eval(".recbar, .played, .places, .ghead, .hrow, .games .recacts, .top", (els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
    ok(clipped.length === 0, `... and no row of the recorder is clipped at ${width}px: ${clipped.join(", ")}`);
  }
  ok(/Finish the game/.test(await strip()), "on a desk the line under the bar has Finish too: " + await strip());
  await page.setViewportSize({width: 390, height: 844});
  await page.click('#games [data-rec="form"]');
  ok(/How did the game end\?/i.test(await strip()) && /x6 pays 4 and 2 buy-ins/.test(await strip()), "the list of games offers Finish while a game is recorded");
  for (const width of [320, 1280]) {
    await page.setViewportSize({width, height: 800});
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(over <= 0, `the question how it ended fits at ${width}px (by ${over}px)`);
  }
  await page.setViewportSize({width: 390, height: 844});
  await page.click('#rec [data-rec="place:5"]');
  r = await rec();
  const g2 = r.games[1];
  ok(r.games.length === 2 && g2.place === 5 && g2.prize === 0 && g2.game === "x6" && JSON.stringify(g2.prizes) === "[4,2]" && g2.buyin === 5 && g2.hands.length === 2 && g2.hands[0].line === "raise" && g2.hands[0].size === 2.5 &&
     JSON.stringify(g2.hands[0].who) === "[1]" && g2.hands[0].set === true && g2.hands[0].hand === "99" && g2.hands[1].line === "limp" && g2.hands[1].did === "CHECK" && g2.hands[1].pos === "BB",
     "a second game, out of the money: " + JSON.stringify(Object.assign({}, g2, {hands: g2.hands.map((q) => [q.hand, q.line, q.who, q.did])})));
  list = await words("#games");
  ok(/2 games: 1 in the money\. Prizes of 1\.5 buy-ins for 2 paid in: −0\.5\./.test(list) && /2nd ×1 · 5th ×1/.test(list), "two games: " + list.slice(0, 200));
  ok(/^Kept x6 · 2 hands · 5th: no prize/i.test(await strip()), "out of the money: " + await strip());

  /* the file: what it holds, and every answer in it asked again of the coach in Node */
  const fileText = await page.evaluate(() => window.MenloSix.text()), file = JSON.parse(fileText);
  ok(file.what === "menlo-six-games" && file.version === 1 && file.games.length === 2 && file.page === g1.page && typeof file.exportedText === "string", "the file says what it is: " + fileText.slice(0, 90));
  const wrong = Record.problems(file, {kinds: Object.keys(Coach.PROFILES), wheels: Object.keys(Coach.GAMES)});
  ok(wrong.length === 0, "the file is as the record says a file is: " + wrong.join("; "));
  ok(Record.write(file) === fileText && fileText.split("\n").length === 1 + 2 * 2 + 8 + 1 + 1, "its text has a line for every game and every hand");
  const again = Games.again(file.games), withCards = file.games.reduce((a, g) => a + g.hands.filter((q) => q.hand).length, 0);
  ok(withCards === 7 && again.asked === 7 && again.same === 7 && !again.moved.length && !again.filled.length, "every answer in the file is the coach's, asked again in Node: " + JSON.stringify(again));
  const files = await page.evaluate(() => !window.MENLO_NO_FILES);     // the one-file page (an Artifact) hands out no files
  if (files) {
    const [download] = await Promise.all([page.waitForEvent("download", {timeout: 20000}), page.click('#games [data-rec="file"]')]);
    ok(/^menlo-six-games-\d{4}-\d\d-\d\d-\d{4}\.json$/.test(download.suggestedFilename()), "Download hands the file out under a name with its day: " + download.suggestedFilename());
    const saved = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
    ok(JSON.stringify(saved.games) === JSON.stringify(file.games), "... and it holds the games");
    ok(!/since the file was last taken/.test(await words("#games")), "... and the page knows the file was taken");
  } else {
    ok(!(await page.$('#games [data-rec="file"]')) && /Copy the games/.test(await words('#games [data-rec="copy"]')), "the one-file page offers the games as text to copy, and no download");
    ok(/2 games since they were last copied/.test(await words("#games")) && /the text you copy and keep is the copy that lasts/.test(await words("#games")), "... and says so");
    ok(!/Download/.test(await page.$eval("#guide", (e) => e.innerText)), "... and nowhere speaks of a download");
  }
  await page.evaluate(() => { window.copied = null; Object.defineProperty(navigator, "clipboard", {configurable: true, value: {writeText: (t) => { window.copied = t; return Promise.resolve(); }}}); });
  await page.click('#games [data-rec="copy"]');
  await page.waitForFunction(() => /Copied/.test(document.querySelector('#games [data-rec="copy"]').innerText), null, {timeout: 10000});
  ok(JSON.stringify(JSON.parse(await page.evaluate(() => window.copied)).games) === JSON.stringify(file.games), "Copy puts the file's text on the clipboard");
  ok(!/since (the file was last taken|they were last copied)/.test(await words("#games")), "... and the page knows the games were taken");
  await page.evaluate(() => { Object.defineProperty(navigator, "clipboard", {configurable: true, value: {writeText: () => Promise.reject(new Error("not allowed"))}}); });
  await page.click('#games [data-rec="copy"]');
  await page.waitForSelector("#games .rectext", {timeout: 10000});
  ok(JSON.stringify(JSON.parse(await page.$eval("#games .rectext", (e) => e.value)).games) === JSON.stringify(file.games), "... or, where the browser will not, shows it to be copied by hand");

  /* deleting wants a second tap; the games are kept over a reload; a store that cannot be read is set aside */
  await page.click("#games .ghead >> nth=0");
  await page.click('#games [data-rec^="del:"]');
  ok(/Tap again: the game is gone/.test(await words('#games [data-rec^="del:"]')) && (await rec()).games.length === 2, "deleting a game wants a second tap");
  await page.click('button.key[data-rank="3"]');
  ok(/Delete this game/.test(await words('#games [data-rec^="del:"]')), "any other tap takes the question back");
  await page.click('#games [data-rec^="del:"]'); await page.click('#games [data-rec^="del:"]');
  r = await rec();
  ok(r.games.length === 1 && r.games[0].id === g1.id && JSON.parse(await kept("menlo.six.games.v1")).length === 1, "... and then it is gone, from the store too");
  await page.reload();
  await settle();
  r = await rec();
  ok(r.games.length === 1 && r.cur === null && r.buyin === 5 && r.outAt > 0 && /1 game: 1 in the money/.test(await words("#games")), "the kept games, the buy-in and the day of the last file are there after a reload");
  await page.evaluate((good) => { localStorage.setItem("menlo.six.games.v1", JSON.stringify([good, {id: 5}, {id: 'x"y', started: 1, hands: []}])); localStorage.setItem("menlo.six.game.v1", "[1,2"); }, file.games[0]);
  await page.reload();
  await settle();
  r = await rec();
  ok(r.games.length === 1 && r.games[0].id === g1.id && r.cur === null && /x\\"y/.test(await kept("menlo.six.games.v1.unreadable")) && (await kept("menlo.six.game.v1.unreadable")) === "[1,2",
     "what the store holds that is no game is left out, and set aside under a name of its own");
  /* a browser that keeps nothing says so */
  await page.evaluate(() => { Storage.prototype.setItem = function () { throw new Error("no room"); }; });
  await page.click(".recstart");
  ok(/This browser is not keeping the record/.test(await strip()), "a browser that keeps nothing says so while a game is recorded: " + await strip());
  await page.click("#btn-drill"); await page.click('#rec [data-rec="drop"]'); await page.click('#rec [data-rec="drop"]');
  r = await rec();
  ok(r.cur === null && r.games.length === 1 && /Drill/.test(await drillWord()), "a game that is thrown away is gone, and the kept ones stay");
  await page.reload();
  await settle();
  /* the same page in another window: what it keeps shows here too */
  const other = paced(await page.context().newPage());
  await other.goto(page0);
  await other.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
  await other.click(".recstart");
  await page.waitForFunction(() => !!window.MenloSix.record().cur, null, {timeout: 10000}).catch(() => null);
  ok(!!(await rec()).cur && /^Recording hand 1/.test(await strip()), "a game started in another window shows here: " + await strip());
  await other.click("#btn-drill"); await other.click('#rec [data-rec="drop"]'); await other.click('#rec [data-rec="drop"]');
  await page.waitForFunction(() => !window.MenloSix.record().cur, null, {timeout: 10000}).catch(() => null);
  ok(!(await rec()).cur, "... and its end too");
  await other.close();
  await page.click('#games [data-rec="all"]');
  ok(/Tap again: all 1 are gone/.test(await words('#games [data-rec="all"]')), "deleting every game wants a second tap");
  await page.click('#games [data-rec="all"]');
  r = await rec();
  ok(r.games.length === 0 && (await kept("menlo.six.games.v1")) === "[]" && /Record a game and the page keeps it/.test(await words("#games")), "... and then the list is empty");
  /* a window that did not hear another one (asleep in the background, on a phone): what the store holds is
     taken before this window writes.  A write from inside the page is such a one: no event comes for it. */
  await page.evaluate((g) => localStorage.setItem("menlo.six.games.v1", JSON.stringify([g])), file.games[1]);
  ok((await rec()).games.length === 0, "(a game kept elsewhere, of which this window has not heard)");
  await page.click(".recstart");
  r = await rec();
  ok(r.games.length === 1 && r.games[0].id === g2.id && !!r.cur, "a window takes what the store holds before it writes");
  await tapCards(0, 0, false);
  await settle();
  await page.click("#btn-drill"); await page.click('#rec [data-rec="place:1"]');
  const both = JSON.parse(await kept("menlo.six.games.v1"));
  ok(both.length === 2 && both[0].id === g2.id && both[1].place === 1 && both[1].prize > 0 && both[1].hands.length === 1, "... so the other window's game and this one's are both in the store: " + both.map((g) => g.id + " " + g.place).join(", "));
  await page.click('#rec [data-rec="start"]');
  await tapCards(1, 1, false);
  await page.evaluate(() => { const now = JSON.parse(localStorage.getItem("menlo.six.game.v1")); now.cur = null; localStorage.setItem("menlo.six.game.v1", JSON.stringify(now)); });
  await page.click("#btn-next");
  r = await rec();
  ok(r.cur === null && r.games.length === 2 && JSON.parse(await kept("menlo.six.game.v1")).cur === null && /Drill/.test(await drillWord()) && (await strip()) === "",
     "a game that another window ended is not written back by this one");
  /* many games: the page says so once they take a good part of the room a browser gives a page */
  const many = await page.evaluate((g) => {
    const n = Math.ceil(1300000 / (JSON.stringify(g).length + 1)), list = [];
    for (let k = 0; k < n; k++) list.push(Object.assign({}, g, {id: "copy-" + k, started: g.started + k * 60000, ended: g.ended + k * 60000}));
    localStorage.setItem("menlo.six.games.v1", JSON.stringify(list));
    return n;
  }, file.games[0]);
  await page.click('button.key[data-rank="4"]');             // any tap: the page takes what the store holds first
  ok((await rec()).games.length === many, `a tap takes what the store holds first: ${many} games`);
  t0 = Date.now();
  for (let k = 0; k < 20; k++) await page.evaluate(() => document.querySelector('button.key[data-rank="4"]').click());
  console.log(`twenty taps with ${many} games in the store: ${Date.now() - t0} ms (each looks whether the store has moved)`);
  const since = Date.now();
  await page.reload();
  await settle();
  list = await words("#games");
  ok(new RegExp(`^Recorded games kept in this browser ${many} games: ${many} in the money`, "i").test(list) && /These games are 1\.\d MB of text, and a browser keeps about 5 MB for a page/.test(list) && new RegExp(`All ${many} games`).test(list),
     `${many} games: the page says how much room they take: ` + list.slice(0, 110));
  await page.click("#games .ghead");
  ok((await page.$$eval("#games .hrow", (b) => b.length)) === 6, "... and still opens one (" + (Date.now() - since) + " ms for the reload, the list and the game)");
  await page.click('#games [data-rec="all"]'); await page.click('#games [data-rec="all"]');
  ok((await rec()).games.length === 0 && !/MB of text/.test(await words("#games")), "... and deleting them makes the room again");
  /* the page closed before an answer that was owed had come: the hand is asked again when the page loads */
  await page.click(".recstart");
  await page.click('.seats button[data-set=\'{"seat":2}\']');
  await page.click('button[data-more="1"]');                       // a table nobody has solved yet
  await tapCards(3, 9, false);
  await page.click("#btn-next");
  const owedThen = (await rec()).cur.hands[0].page === null;
  await page.reload();
  await page.waitForFunction(() => { const c = window.MenloSix.record().cur; return !!(c && c.hands[0] && c.hands[0].page); }, null, {timeout: 120000}).catch(() => null);
  r = await rec(); h = r.cur.hands[0];
  truth = direct({game: h.game, stacks: h.stacks, prof: h.kinds.map((k) => k || "std"), seat: h.seat, line: h.line, who: h.who || [], size: 2});
  ok(h.hand === "J5o" && h.pos === "CO" && h.stacks[1] === 16 && !!h.page && h.page.play === truth.code[H.J5o] && Math.abs(h.page.delta - truth.delta[H.J5o]) < 0.001 && !!JSON.parse(await kept("menlo.six.game.v1")).cur.hands[0].page,
     `a hand whose answer was owed when the page was closed gets it when the page is opened again (owed at the reload: ${owedThen}): ` + JSON.stringify([h.pos, h.line, h.page]));
  await page.click("#btn-drill"); await page.click('#rec [data-rec="drop"]'); await page.click('#rec [data-rec="drop"]');
  ok(!(await rec()).cur, "(and the game is thrown away)");

  /* ---------- what a second look at the recorder found ---------- */

  /* a double tap is one tap: after the first the page is drawn again, and the second would land on a button
     that was not there when the finger went down */
  const fresh = {game: "x4", n: 6, stacks: [15, 15, 15, 15, 15, 15], prof: Array(6).fill("unknown"), seat: 3, line: "open", who: [], size: 2, r1: null, r2: null, suited: false};
  await page.evaluate((to) => window.MenloSix.set(to), fresh);
  await page.click(".recstart");
  await tapCards(0, 0, false);
  await settle();
  await page.click("#btn-drill");
  await page.waitForTimeout(400);
  await page.dblclick('#rec [data-rec="place:2"]');
  r = await rec();
  ok(r.cur === null && r.games.length === 1 && r.games[0].place === 2 && r.games[0].prize === 1.5 && /^Kept x4 · 1 hand · 2nd: 1\.5 buy-ins/i.test(await strip()),
     "a double tap on a place keeps the game with that place: " + await strip());
  const good = r.games[0];
  await page.waitForTimeout(400);
  await page.click(`#rec [data-rec="fix:${good.id}:3"]`);
  r = await rec();
  ok(r.games[0].place === 3 && r.games[0].edited >= r.games[0].ended && JSON.parse(await kept("menlo.six.games.v1"))[0].edited === r.games[0].edited, "a place that is put right says when it was: " + JSON.stringify([r.games[0].place, r.games[0].edited - r.games[0].ended]));
  await page.click(`#rec [data-rec="fix:${good.id}:2"]`);
  await page.click("#games .ghead");
  await page.waitForTimeout(400);
  await page.dblclick('#games [data-rec^="del:"]');
  ok((await rec()).games.length === 1 && /Tap again: the game is gone/.test(await words('#games [data-rec^="del:"]')), "a double tap on Delete this game asks, and deletes nothing");
  await page.waitForTimeout(400);
  await page.dblclick('#games [data-rec="all"]');
  ok((await rec()).games.length === 1 && /Tap again: all 1 are gone/.test(await words('#games [data-rec="all"]')), "... nor does one on Delete all");
  await page.waitForTimeout(400);
  await page.dblclick("#btn-next");
  ok((await st()).seat === 1, "Next hand twice is two hands: it is not a button of the record");
  await page.evaluate((to) => window.MenloSix.set(to), fresh);
  ok(/Delete all/.test(await words('#games [data-rec="all"]')), "(any other tap had taken the question back)");
  await page.focus('#games [data-rec="all"]');
  await page.keyboard.down("Enter");
  await page.waitForTimeout(400);                                  // held: the key repeats, long after a double tap would be over
  await page.keyboard.down("Enter"); await page.keyboard.down("Enter"); await page.keyboard.up("Enter");
  ok((await rec()).games.length === 1 && /Tap again: all 1 are gone/.test(await words('#games [data-rec="all"]')), "a key held down on Delete all asks once, and deletes nothing");
  await wheel("x4");

  /* a store that will not take the list of games (it is full): a game that is over stays in the store all the
     same, beside the game being recorded, and goes to the list as soon as the store takes it */
  await page.click('#games [data-rec="start"]');
  await tapCards(1, 1, false);
  await settle();
  await page.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "menlo.six.games.v1") throw new Error("full"); return set.call(this, k, v); }; });
  await page.click("#btn-drill"); await page.click('#rec [data-rec="place:1"]');
  r = await rec();
  let now = JSON.parse(await kept("menlo.six.game.v1"));
  ok(r.cur === null && r.games.length === 2 && now.cur === null && Array.isArray(now.late) && now.late.length === 1 && now.late[0].place === 1 && now.late[0].hands.length === 1 && JSON.parse(await kept("menlo.six.games.v1")).length === 1,
     "a game that ends while the store will not take the list is kept beside it: " + JSON.stringify([r.games.length, now.cur, now.late && now.late.map((g) => g.place)]));
  ok(/This browser is not keeping the record/.test(await strip()), "... and the page says that the store is full: " + (await strip()).slice(0, 120));
  await page.reload();
  await settle();
  r = await rec(); now = JSON.parse(await kept("menlo.six.game.v1"));
  ok(r.cur === null && r.games.length === 2 && r.games[1].place === 1 && r.games[1].hands[0].hand === "KK" && JSON.parse(await kept("menlo.six.games.v1")).length === 2 && !("late" in now) && !/not keeping the record/.test(await words("#guide")),
     "... and after a reload, with room again, it is in the list: " + JSON.stringify([r.games.map((g) => g.place), Object.keys(now)]));

  /* what was said is said of the cards it was said of; take back brings a hand back, not the wheel it had */
  await page.click('#games [data-rec="start"]');
  await tapCards(0, 0, false);
  await settle();
  await page.click('.played [data-rec="did:RAISE"]');
  await tapCards(1, 1, false);
  await settle();
  ok(!(await page.$(".played .chip.on")), "a play that was said of other cards is not said of these");
  await page.click("#btn-next");
  r = await rec();
  ok(r.cur.hands.length === 1 && r.cur.hands[0].hand === "KK" && r.cur.hands[0].did === null, "... nor put away with them: " + JSON.stringify([r.cur.hands[0].hand, r.cur.hands[0].did]));
  await wheel("x8");
  await page.click('#rec [data-rec="back"]');
  x = await st();
  ok(x.game === "x8" && x.r1 === 1 && x.r2 === 1 && x.seat === 3 && x.stacks.every((v) => v === 15) && /^Recording hand 1 · x8/.test(await strip()), "take back keeps the wheel as it is set now: " + JSON.stringify([x.game, x.stacks]) + " " + await strip());
  /* what is known of the hand on the page is in the store at once, and there after a reload */
  await page.click('button[data-set=\'{"line":"raise"}\']');
  ok(/^raise:\d/.test(JSON.parse(await kept("menlo.six.game.v1")).cur.pending.set), "that what happened was chosen by hand is in the store at once");
  await page.click('#answer .whom button[data-who="1"]');
  ok(JSON.parse(await kept("menlo.six.game.v1")).cur.pending.set === "raise:1" && JSON.parse(await kept("menlo.six.v2")).named === "raise:1", "... and so is the seat that was named");
  await settle();
  await page.click('.played [data-rec="did:CALL"]');
  await page.reload();
  await settle();
  ok(!!(await page.$('.played [data-rec="did:CALL"].on')) && (await rec()).cur.pending.set === "raise:1" && (await st()).named === "raise:1" && !(await page.evaluate(() => window.MenloSix.asks())),
     "... and is there after a reload, with the play that was said: the page does not ask again");
  await page.click("#btn-next");
  r = await rec(); h = r.cur.hands[0];
  ok(h.hand === "KK" && h.line === "raise" && h.set === true && h.did === "CALL" && h.game === "x8", "... and is put away with the hand: " + JSON.stringify([h.hand, h.line, h.set, h.did, h.game]));
  /* Reset starts the entry of the hand again; Undo brings back what was said */
  await tapCards(2, 2, false);
  await settle();
  await page.click('.played [data-rec="did:RAISE"]');
  await page.click("#btn-reset");
  ok(JSON.stringify((await rec()).cur.pending.did) === "{}" && !(await page.$(".played .chip.on")), "Reset starts the entry of the hand again");
  await page.click("#btn-reset");
  ok(!!(await page.$('.played [data-rec="did:RAISE"].on')) && (await st()).r1 === 2, "... and Undo brings back what was said");

  /* a hand at which there is nothing to decide (all-in by the blind) says so, and is not asked for again */
  const posted = {n: 3, stacks: [10, 10, 1], prof: ["unknown", "unknown", "unknown"], seat: 2, line: "allin", who: [1], r1: 1, r2: 6, suited: false};
  await page.evaluate((to) => window.MenloSix.set(to), posted);
  await settle();
  ok(/Nothing to decide/i.test(await slab()) && !(await page.$(".played")), "(all-in by the big blind: nothing to decide, and nothing to say one played)");
  await page.click("#btn-next");
  r = await rec(); h = r.cur.hands[r.cur.hands.length - 1];
  ok(h.hand === "K8o" && h.page === null && h.none === true && (await page.evaluate(() => window.MenloSix.owed().length)) === 0, "a hand with nothing to decide says so in the record: " + JSON.stringify([h.hand, h.page, h.none]));
  /* ... also where it was put away before the page knew (the table is new, and Next comes in the same breath) */
  await page.evaluate((to) => { window.MenloSix.set(to); document.getElementById("btn-next").click(); }, Object.assign({}, posted, {stacks: [11, 9, 1]}));
  const paid = await page.waitForFunction(() => window.MenloSix.owed().length === 0 && window.MenloSix.settled(), null, {timeout: 120000}).then(() => true, () => false);
  r = await rec(); h = r.cur.hands[r.cur.hands.length - 1];
  ok(paid && h.hand === "K8o" && h.stacks[0] === 11 && h.page === null && h.none === true && JSON.parse(await kept("menlo.six.game.v1")).cur.hands.slice(-1)[0].none === true,
     "... also where it was put away before the page knew: " + JSON.stringify([h.hand, h.stacks, h.page, h.none]));

  /* a close hand is as good as the play it is close to, and as no other */
  await page.evaluate((to) => window.MenloSix.set(to), Object.assign({}, fresh, {game: "x8", seat: 5, line: "raise", who: [3]}));
  await settle();
  const thin = await page.evaluate(() => { const o = window.MenloSix.ask().answer(); for (let k = 0; k < 169; k++) if (o.code[k] === "CALL" && o.close[k] && o.near[k].join() === "FOLD" && o.delta[k] < -0.5) return k; return -1; });
  ok(thin >= 0, "(the big blind against a small raise has calls that are close to a fold while the all-in loses half a big blind or more)");
  if (thin >= 0) {
    await page.click(`#chart .cell[data-hand="${thin}"]`);
    await settle();
    await page.click('.played [data-rec="did:ALLIN"]');
    told = await words(".played");
    ok(/Not the page's play: it gives up \d\.\d\dbb\./.test(told), "an all-in with a hand that is close between call and fold is not as good, and has its price: " + told);
    await page.click('.played [data-rec="did:FOLD"]');
    told = await words(".played");
    ok(/Not the page's play, and as good\./.test(told), "... and the fold it is close to is as good: " + told);
    await page.click("#btn-next");
    r = await rec(); h = r.cur.hands[r.cur.hands.length - 1];
    ok(h.page.play === "CALL" && h.page.close === true && JSON.stringify(h.page.near) === '["FOLD"]' && h.did === "FOLD", "the record says what the hand was close to: " + JSON.stringify(h.page));
  }
  await page.click("#btn-drill"); await page.click('#rec [data-rec="place:3"]');
  r = await rec();
  ok(r.games.length === 3 && r.games[2].hands.length === 4 && Record.problems(JSON.parse(await page.evaluate(() => window.MenloSix.text())), {kinds: Object.keys(Coach.PROFILES), wheels: Object.keys(Coach.GAMES)}).length === 0,
     "the file with these games is as the record says a file is: " + Record.problems(JSON.parse(await page.evaluate(() => window.MenloSix.text())), {kinds: Object.keys(Coach.PROFILES), wheels: Object.keys(Coach.GAMES)}).join("; "));
  await page.click("#games .ghead");
  ok(/K8o · SB all-in \(nothing to decide\)/.test(await words("#games .hands")), "the list says where there was nothing to decide: " + (await words("#games .hands")).slice(0, 200));
  const asked = Games.again(JSON.parse(await page.evaluate(() => window.MenloSix.text())).games);
  ok(asked.asked === 4 && asked.same === 4 && asked.skipped === 2 && !asked.moved.length && !asked.filled.length, "every answer in these games is the coach's, asked again in Node: " + JSON.stringify(asked));

  /* games in the store that are not games do not stop the page: they are left out and set aside */
  const wheelThen = (await st()).game;
  await page.evaluate((good) => {
    const copy = (id, change) => { const g = JSON.parse(JSON.stringify(good)); g.id = id; change(g); return g; };
    localStorage.setItem("menlo.six.games.v1", JSON.stringify([good, copy("junk-1", (g) => { g.hands = [null]; }), copy("junk-2", (g) => { g.hands = [{}]; }),
      copy("odd-3", (g) => { g.game = "constructor"; g.hands.forEach((q) => { q.game = "constructor"; q.kinds = q.kinds.map((k) => k && "toString"); }); }),
      copy("junk-4", (g) => { g.prizes = "x"; }), copy("junk-5", (g) => { g.hands[0].who = 7; g.hands[0].line = "allin"; }), good]));
    localStorage.setItem("menlo.six.game.v1", JSON.stringify({cur: {id: "junk-6", started: 1, hands: [null]}, buyin: 5, outAt: 0}));
  }, good);
  await page.reload();
  await settle();
  r = await rec();
  ok(r.games.map((g) => g.id).join() === [good.id, "odd-3"].join() && r.cur === null && /junk-1/.test(await kept("menlo.six.games.v1.unreadable.2")) && /junk-6/.test(await kept("menlo.six.game.v1.unreadable.2")),
     "what the store holds that is no game is left out and set aside, and the page is there: " + r.games.map((g) => g.id).join());
  ok(/x\\"y/.test(await kept("menlo.six.games.v1.unreadable")) && (await kept("menlo.six.game.v1.unreadable")) === "[1,2", "... beside what was set aside before, which stays");
  ok(/2 games/.test(await words("#games")) && /constructor/.test(await words("#games .ghead")), "a game with a wheel this page does not know is listed under the word it has: " + await words("#games .ghead"));
  await page.click("#games .ghead");
  await page.click("#games button.hrow");
  await settle();
  x = await st();
  ok(x.game === wheelThen && x.r1 === 0 && x.r2 === 0 && x.prof.every((p) => p === "unknown") && /Hand 1 of 1/i.test(await words(".played.view")),
     "... and its hand goes on the page with the wheel as it is set, among players of whom nothing is known: " + JSON.stringify([x.game, x.prof]));

  /* two windows, one game: the second follows the table and the wheel, and the game it ends is the game that was played */
  await page.click('#games [data-rec="start"]');
  await wheel("x6");
  const second = paced(await page.context().newPage());
  second.on("pageerror", (e) => errors.push(e.message));
  await second.goto(page0);
  await second.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
  await tapCards(0, 1, true);
  await settle();
  await page.click("#btn-next");
  await page.click('button[data-out="0"]');
  const follows = await second.waitForFunction(() => { const q = window.MenloSix.state(), c = window.MenloSix.record().cur; return !!c && c.hands.length === 1 && q.game === "x6" && q.n === 5; }, null, {timeout: 10000}).then(() => true, () => false);
  const s1 = await st(), s2 = await second.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.state())));
  const strip2 = await second.$eval("#rec", (e) => e.innerText.replace(/\s+/g, " ").trim());
  ok(follows && s2.seat === s1.seat && JSON.stringify(s2.stacks) === JSON.stringify(s1.stacks) && /^Recording hand 2 · x6/.test(strip2), "a second window follows the game's table and its wheel: " + JSON.stringify([s2.game, s2.n, s2.seat]) + " " + strip2);
  ok(JSON.parse(await kept("menlo.six.v2")).n === 5, "... and writes nothing over the table while it only follows");
  await second.click("#btn-drill"); await second.click('#rec [data-rec="place:1"]');
  const ended = (await second.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.record())))).games.slice(-1)[0];
  await page.waitForFunction(() => !window.MenloSix.record().cur, null, {timeout: 10000}).catch(() => null);
  r = await rec();
  ok(ended.game === "x6" && ended.prize === 4 && ended.hands.length === 1 && ended.hands[0].hand === "AKs" && r.cur === null && r.games.slice(-1)[0].id === ended.id && r.games.slice(-1)[0].place === 1,
     "... and the game it ends is the game that was played: " + JSON.stringify([ended.game, ended.prize, ended.hands.length]));
  await second.close();
  /* a window that is behind and did not hear of it: its tap was for a page that is gone */
  await page.click('#games [data-rec="start"]');
  await page.evaluate(() => { const q = JSON.parse(localStorage.getItem("menlo.six.v2")); q.stacks = q.stacks.map(() => 9); localStorage.setItem("menlo.six.v2", JSON.stringify(q)); });
  await page.click('button.key[data-rank="0"]');
  x = await st();
  ok(x.stacks.every((v) => v === 9) && x.r1 === null, "a tap on a page that is behind the store draws the page as it is now, and is not a tap: " + JSON.stringify([x.stacks, x.r1]));
  await page.click('button.key[data-rank="0"]');
  ok((await st()).r1 === 0, "... and the next one is");
  await page.click("#btn-drill"); await page.click('#rec [data-rec="drop"]'); await page.click('#rec [data-rec="drop"]');
  ok(!(await rec()).cur, "(and the game is thrown away)");

  /* a kept game's note keeps its text and its caret while the page is drawn again under the typing */
  await page.click("#games .ghead");
  await page.focus("#games [data-gnote]");
  await page.keyboard.type("typing a no");
  await page.evaluate(() => window.MenloSix.set({}));
  const typed = await page.evaluate(() => { const e = document.activeElement; return e && e.dataset && e.dataset.gnote != null ? [e.value, e.selectionStart] : null; });
  ok(JSON.stringify(typed) === '["typing a no",11]', "a note that is being typed keeps its text and its caret when the page is drawn again: " + JSON.stringify(typed));
  await page.$eval("#games [data-gnote]", (e) => e.blur());
  r = await rec();
  const noted = r.games.find((g) => g.note === "typing a no");
  ok(!!noted && noted.id === ended.id && noted.edited >= noted.ended && JSON.parse(await kept("menlo.six.games.v1")).some((g) => g.note === "typing a no"),
     "... and it is kept when the field is left, though the browser no longer knows that it changed: " + JSON.stringify(noted && [noted.note, noted.edited >= noted.ended]));

  /* an answer that is owed to a game kept long ago is asked for again too, not only the last games' */
  await page.evaluate((good) => {
    const list = [];
    for (let k = 0; k < 6; k++) {
      const g = JSON.parse(JSON.stringify(good));
      g.id = "old-" + k; g.started += k * 600000; g.ended += k * 600000; g.hands.forEach((q) => { q.t += k * 600000; });
      if (k === 0) g.hands[0].page = null;
      list.push(g);
    }
    localStorage.setItem("menlo.six.games.v1", JSON.stringify(list));
  }, good);
  await page.reload();
  const came = await page.waitForFunction(() => { const g = window.MenloSix && window.MenloSix.record().games[0]; return !!(g && g.hands[0].page); }, null, {timeout: 120000}).then(() => true, () => false);
  r = await rec(); h = r.games[0].hands[0];
  truth = direct({game: h.game, stacks: h.stacks, prof: h.kinds.map((k) => k || "std"), seat: h.seat, line: h.line, who: [], size: 2});
  ok(came && r.games.length === 6 && r.games[0].id === "old-0" && !!h.page && h.page.play === truth.code[H[h.hand]] && Math.abs(h.page.delta - truth.delta[H[h.hand]]) < 0.001 && !!JSON.parse(await kept("menlo.six.games.v1"))[0].hands[0].page,
     "an answer owed to the oldest of six kept games comes when the page is opened: " + JSON.stringify(h.page));
  /* with the keys: Enter asks, and Enter again, after a moment, does it */
  await settle();
  await page.focus('#games [data-rec="all"]');
  await page.keyboard.press("Enter");
  ok((await rec()).games.length === 6 && /Tap again: all 6 are gone/.test(await words('#games [data-rec="all"]')), "with the keys: Enter on Delete all asks");
  await page.waitForTimeout(400);
  await page.keyboard.press("Enter");
  ok((await rec()).games.length === 0 && (await kept("menlo.six.games.v1")) === "[]", "... and Enter again, after a moment, deletes");

  /* ---------- what a third look at the recorder found ---------- */
  async function third() {
    /* a store of its own for each of these: a context, with one page or two */
    const room = async (init, o) => {
      const ctx = await browser.newContext(Object.assign({viewport: {width: 1280, height: 900}}, o));
      if (init) await ctx.addInitScript(init);
      const make = async () => {
        const p = paced(await ctx.newPage());
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
        await p.goto(page0);
        await p.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
        return p;
      };
      return {ctx, make, first: await make()};
    };
    /* the games taken out of a page: by its file, or as text where the page hands out no files (the one-file page) */
    const TAKEN = /since (the file was last taken|they were last copied)/;
    const take = async (p) => {
      if (await p.evaluate(() => !window.MENLO_NO_FILES)) {
        const dl = p.waitForEvent("download", {timeout: 10000}).catch(() => null);
        await p.click('#games [data-rec="file"]');
        return !!(await dl);
      }
      await p.evaluate(() => { Object.defineProperty(navigator, "clipboard", {configurable: true, value: {writeText: () => Promise.resolve()}}); });
      await p.click('#games [data-rec="copy"]');
      await p.waitForFunction(() => /Copied/.test(document.querySelector('#games [data-rec="copy"]').innerText), null, {timeout: 10000});
      return true;
    };
    const calm = (p) => p.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
    const idle = (p) => p.waitForFunction(() => window.MenloSix && window.MenloSix.settled() && window.MenloSix.owed().length === 0, null, {timeout: 120000});
    const held = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.record())));
    const table = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.state())));
    const inStore = (p, name) => p.evaluate((n) => { try { return JSON.parse(localStorage.getItem(n)); } catch (e) { return undefined; } }, name);
    const says = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, " ").trim() : ""; }, sel);
    const cards = async (p, a, b) => { await p.click(`button.key[data-rank="${a}"]`); await p.click(`button.key[data-rank="${b}"]`); await calm(p); };
    const hand = async (p, a, b) => { await cards(p, a, b); await p.click("#btn-next"); await calm(p); };
    const type = async (p, k, v) => { await p.click(`input[data-stack="${k}"]`); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
    const chip = (patch) => `#inputs [data-set='${JSON.stringify(patch)}']`;
    /* where the page asks who it was: the seat before one's own (page 11's guess), tapped in the question */
    const tell = async (p) => { if (await p.evaluate(() => window.MenloSix.asks())) { await p.click(`#answer .whom button[data-who="${await p.evaluate(() => window.MenloSix.state().who[0])}"]`); await calm(p); } };
    const until = (p, f, arg) => p.waitForFunction(f, arg, {timeout: 10000}).then(() => true, () => false);

    /* the browser's store closes while the page is open: a read that fails is not an empty store */
    {
      const {ctx, first: p} = await room();
      await p.click(".recstart");
      await hand(p, 0, 1);
      await p.click("#btn-drill"); await p.click('#rec [data-rec="place:2"]'); await p.click('#rec [data-rec="close"]');
      await p.click(".recstart");
      await hand(p, 2, 3); await hand(p, 4, 4);
      await idle(p);
      await p.evaluate(() => {
        const get = Storage.prototype.getItem, put = Storage.prototype.setItem, no = function () { throw new DOMException("The operation is insecure.", "SecurityError"); };
        window.__shut = (on) => { Storage.prototype.getItem = on ? no : get; Storage.prototype.setItem = on ? no : put; };
        window.__shut(true);
      });
      await p.click("#btn-next");
      let w = await held(p);
      ok(w.games.length === 1 && !!w.cur && w.cur.hands.length === 3 && /not keeping the record/.test(await says(p, "#rec")),
         "a store that closes with the page open takes nothing from the window, and the page says that it is not keeping the record: " + JSON.stringify([w.games.length, w.cur && w.cur.hands.length]) + " " + (await says(p, "#rec")).slice(0, 120));
      await cards(p, 6, 7);
      await tell(p);
      await p.click('.played [data-rec="did:FOLD"]');
      w = await held(p);
      ok(w.games.length === 1 && w.cur.hands.length === 3 && Object.values(w.cur.pending.did).join() === "FOLD", "... whatever is tapped: " + JSON.stringify([w.games.length, w.cur.hands.length, w.cur.pending.did]));
      await p.evaluate(() => window.__shut(false));
      await p.click("#btn-next");
      w = await held(p);
      let now = await inStore(p, "menlo.six.game.v1");
      ok(!!w.cur && w.cur.hands.length === 4 && !w.lostNow && !w.lostGames && !!now && !!now.cur && now.cur.hands.length === 4 && ((await inStore(p, "menlo.six.games.v1")) || []).length === 1 && !/not keeping/.test(await says(p, "#rec")),
         "... and once it opens again the record is written, and the page says no more of it: " + JSON.stringify([w.cur.hands.length, w.lostNow, w.lostGames, now && now.cur.hands.length]));
      /* ... and a store that is emptied with the page open gets the window's record back */
      await p.evaluate(() => localStorage.clear());
      await p.click("#btn-next");
      w = await held(p); now = await inStore(p, "menlo.six.game.v1");
      const list = await inStore(p, "menlo.six.games.v1");
      ok(w.games.length === 1 && !!w.cur && w.cur.hands.length === 5 && !!list && list.length === 1 && !!now && !!now.cur && now.cur.hands.length === 5 && !!(await inStore(p, "menlo.six.v2")),
         "a store that is emptied with the page open: the next tap puts the record back: " + JSON.stringify([w.games.length, w.cur && w.cur.hands.length, list && list.length, now && now.cur && now.cur.hands.length]));
      await ctx.close();
    }

    /* two windows and a store that is full: neither window loses a game to the other */
    {
      const quota = () => {
        const set = Storage.prototype.setItem;
        window.__limit = Infinity;
        Storage.prototype.setItem = function (k, v) {
          if (this === window.localStorage) {
            let total = k.length + String(v).length;
            for (let i = 0; i < this.length; i++) { const key = this.key(i); if (key !== k) total += key.length + this.getItem(key).length; }
            if (total > window.__limit) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
          }
          return set.call(this, k, v);
        };
      };
      const {ctx, make, first: a} = await room(quota, {acceptDownloads: true});
      const b = await make();
      await a.click(".recstart");
      await hand(a, 0, 1); await hand(a, 2, 3);
      await a.click("#btn-drill"); await a.click('#rec [data-rec="place:2"]'); await a.click('#rec [data-rec="close"]');
      await a.click(".recstart");
      for (const [x, y] of [[0, 2], [1, 3], [4, 5], [6, 7], [0, 9]]) await hand(a, x, y);
      await idle(a);
      const total = await a.evaluate(() => { let t = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); t += k.length + localStorage.getItem(k).length; } return t; });
      for (const p of [a, b]) await p.evaluate((x) => { window.__limit = x; }, total + 1100);
      await a.click("#btn-drill"); await a.click('#rec [data-rec="place:3"]');
      let wa = await held(a);
      const own = wa.games.length === 2 ? wa.games[1].id : "";
      ok(wa.games.length === 2 && wa.lostGames && (await inStore(a, "menlo.six.games.v1")).length === 1 && ((await inStore(a, "menlo.six.game.v1")).late || []).length === 1,
         "(a store that is full: the game that is over stays in the store with what is kept of the game being recorded)");
      await until(b, () => window.MenloSix.record().games.length === 2);
      await b.click(".recstart");
      await hand(b, 1, 2);
      const theirs = (await held(b)).cur.id;
      await until(a, (id) => { const c = window.MenloSix.record().cur; return !!c && c.id === id && c.hands.length === 1; }, theirs);
      wa = await held(a);
      ok(!!wa.cur && wa.cur.id === theirs && wa.cur.hands.length === 1 && wa.games.length === 2 && wa.games.some((g) => g.id === own),
         "a window whose writes the store refused still hears the other window: it shows the game that is recorded there, and keeps its own: " + JSON.stringify([wa.cur && wa.cur.hands.length, wa.games.length]));
      const file = await take(a);
      await b.waitForTimeout(400);
      let now = await inStore(a, "menlo.six.game.v1"), wb = await held(b);
      ok(!!file && !!now.cur && now.cur.id === theirs && now.cur.hands.length === 1 && !!wb.cur && wb.cur.id === theirs && wb.games.some((g) => g.id === own),
         "... and a tap in it takes nothing away from the other: the game recorded there is in the store and on its page: " + JSON.stringify([!!file, now.cur && now.cur.id === theirs, wb.cur && wb.cur.hands.length, wb.games.length]));
      /* ... and its own games go to the list once there is room, with the next thing that is kept */
      for (const p of [a, b]) await p.evaluate(() => { window.__limit = Infinity; });
      await a.click(`#games [data-rec="open:${own}"]`);
      await a.click(`#games [data-rec="fix:${own}:1"]`);
      const list = await inStore(a, "menlo.six.games.v1");
      now = await inStore(a, "menlo.six.game.v1"); wa = await held(a);
      ok(list.length === 2 && list.some((g) => g.id === own && g.place === 1) && !now.late && now.cur.id === theirs && !wa.lostGames && !wa.lostNow,
         "... and its own game goes to the list once there is room: " + JSON.stringify([list.length, !!now.late, wa.lostGames, wa.lostNow]));
      await ctx.close();
    }

    /* a game that only one window holds (the store would not take it) and another game recorded in a second
       window: the first is kept as a game that is over, and written once the store takes it */
    {
      const refuse = () => {
        const set = Storage.prototype.setItem;
        window.__full = false;
        Storage.prototype.setItem = function (k, v) { if (window.__full && this === window.localStorage) throw new DOMException("The quota has been exceeded.", "QuotaExceededError"); return set.call(this, k, v); };
      };
      const {ctx, make, first: a} = await room(refuse);
      const b = await make();
      await a.evaluate(() => { window.__full = true; });
      await a.click(".recstart");
      await hand(a, 0, 1); await hand(a, 5, 5);
      let wa = await held(a);
      const lone = wa.cur ? wa.cur.id : "";
      ok(wa.lostNow && !!wa.cur && wa.cur.hands.length === 2 && (await inStore(a, "menlo.six.game.v1")) == null && /not keeping the record/.test(await says(a, "#rec")), "(a game that the store never took is held by its window, which says so)");
      await b.click(".recstart");
      await hand(b, 2, 2);
      const other = (await held(b)).cur.id;
      await until(a, (id) => { const c = window.MenloSix.record().cur; return !!c && c.id === id; }, other);
      wa = await held(a);
      let was = wa.games.find((g) => g.id === lone);
      ok(!!wa.cur && wa.cur.id === other && !!was && was.hands.length === 2 && was.place === null && was.ended === was.hands[1].t && was.pending === undefined,
         "a game that only this window held is kept as a game that is over when another is recorded elsewhere: " + JSON.stringify(was && [was.hands.length, was.place, was.ended === was.hands[1].t]));
      await a.evaluate(() => { window.__full = false; });
      await a.click('button.key[data-rank="0"]');
      const list = await inStore(a, "menlo.six.games.v1");
      ok(Array.isArray(list) && list.some((g) => g.id === lone && g.hands.length === 2) && (await inStore(a, "menlo.six.game.v1")).cur.id === other && !(await held(a)).lostGames,
         "... and it is written with the first tap once the store takes it: " + JSON.stringify(list && list.map((g) => g.hands.length)));
      ok(await until(b, (id) => window.MenloSix.record().games.some((g) => g.id === id), lone), "... where the other window finds it");
      await ctx.close();
    }

    /* the device's clock: set back, taps count as before; ahead when the file is taken, later games still count as newer */
    {
      const clock = () => {
        const Real = Date; let off = 0;
        class D extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }
        window.Date = D; window.__clock = (ms) => { off += ms; };
      };
      const {ctx, first: p} = await room(clock, {acceptDownloads: true});
      await p.click(".recstart");
      await cards(p, 0, 1);
      await p.click('.played [data-rec="did:RAISE"]');
      await p.evaluate(() => window.__clock(-600000));
      await p.click('.played [data-rec="did:FOLD"]');
      ok(JSON.stringify((await held(p)).cur.pending.did) === '{"open":"FOLD"}', "with the clock set back ten minutes a tap on the record's buttons counts: " + JSON.stringify((await held(p)).cur.pending.did));
      await p.waitForTimeout(450);
      await p.focus('.played [data-rec="did:RAISE"]'); await p.keyboard.press("Enter");
      await p.evaluate(() => window.__clock(-600000));
      await p.waitForTimeout(450);
      await p.click('button[data-more="0"]');
      let t = await table(p);
      ok(t.stacks[0] === 16 && (await held(p)).cur.pending.did.open === "RAISE", "... and after a tap with the keys too: " + JSON.stringify([t.stacks[0], (await held(p)).cur.pending.did]));
      await p.click("#btn-next");
      await p.click("#btn-drill"); await p.click('#rec [data-rec="place:2"]'); await p.click('#rec [data-rec="close"]');
      /* (that hand went away while its answer was still worked out; the answer comes to the game afterwards, and then
         too the page looks at the clock.  It is waited for here, so that what follows is the work of Finish alone) */
      await p.waitForFunction(() => window.MenloSix.settled() && !window.MenloSix.owed().length, null, {timeout: 120000});
      await p.evaluate(() => window.__clock(1200000 + 3600000));          // an hour ahead of the time
      const file = await take(p);
      ok(!!file && !TAKEN.test(await says(p, "#games")), "(the file is taken while the clock is an hour ahead: no game is newer than it)");
      await p.evaluate(() => window.__clock(-3600000));
      await p.click(".recstart"); await hand(p, 3, 4);
      await p.click("#btn-drill"); await p.click('#rec [data-rec="place:1"]');
      ok(/2 games since (the file was last taken|they were last copied)/.test(await says(p, "#games")), "a file taken while the clock was ahead does not hide the games kept after the clock was put right: " + (await says(p, "#games")).slice(0, 160));
      /* ... and a clock that goes back just after a game was kept does not hold its place fast */
      await p.evaluate(() => window.__clock(-600000));
      await p.waitForTimeout(1200);
      await p.click('#rec [data-rec^="fix:"][data-rec$=":1"]');
      const kept = (await held(p)).games.slice(-1)[0];
      ok(kept.place === null, "the place of the game just kept can be taken away again after the clock went back: " + JSON.stringify(kept.place));
      await ctx.close();
    }

    /* a key held down; a stack that is being typed; a press that the page does not draw over */
    {
      const {ctx, first: p} = await room();
      await p.click(".recstart");
      await cards(p, 0, 1);
      await p.focus("#btn-next");
      for (let i = 0; i < 12; i++) await p.keyboard.down("Enter");
      await p.keyboard.up("Enter");
      ok((await held(p)).cur.hands.length === 1, "Enter held down on Next hand puts one hand away: " + (await held(p)).cur.hands.length);
      /* the page is drawn again for something else (the Undo of a Reset runs out) while a stack is typed */
      await p.click("#btn-reset");
      await type(p, 2, 2);
      await p.waitForTimeout(8400);
      const mid = await p.evaluate(() => { const e = document.activeElement; return e && e.dataset && e.dataset.stack != null ? [e.dataset.stack, e.value] : null; });
      ok(JSON.stringify(mid) === '["2","2"]', "a stack that is being typed keeps its text and the keyboard when the page is drawn again for something else: " + JSON.stringify(mid));
      await p.keyboard.type("5"); await p.keyboard.press("Enter");
      let t = await table(p);
      ok(t.stacks[2] === 25 && t.r1 === null, "... and the rest is typed into the same field: " + JSON.stringify([t.stacks, t.r1]));
      /* a stack is typed and, straight from its field, another button is tapped */
      await cards(p, 0, 1);
      const seat = t.seat, next = (seat + 1) % t.n;
      await type(p, seat, 12);
      await p.click('.played [data-rec="did:FOLD"]');
      let w = await held(p);
      t = await table(p);
      ok(t.stacks[seat] === 12 && w.cur.pending.did.open === "FOLD", "a stack is typed and You played is tapped straight from its field: both count: " + JSON.stringify([t.stacks[seat], w.cur.pending.did]));
      await calm(p);
      await type(p, next, 9);
      await p.click("#btn-next");
      w = await held(p);
      let last = w.cur.hands[w.cur.hands.length - 1];
      ok(w.cur.hands.length === 2 && last.stacks[next] === 9 && last.stacks[seat] === 12 && last.did === "FOLD" && last.hand === "AKo", "... and Next hand: the hand is put away with the stack that was typed: " + JSON.stringify([w.cur.hands.length, last.stacks, last.did]));
      await idle(p);
      last = (await held(p)).cur.hands[1];
      const truth3 = direct({game: last.game, stacks: last.stacks, prof: last.kinds.map((k) => k || "std"), seat: last.seat, line: "open", who: [], size: 2});
      ok(!!last.page && last.page.play === truth3.code[H.AKo] && Math.abs(last.page.delta - truth3.delta[H.AKo]) < 0.001, "... and with the answer for that stack: " + JSON.stringify(last.page));
      await type(p, 0, 7);
      await p.click('button.key[data-rank="5"]');
      t = await table(p);
      ok(t.stacks[0] === 7 && t.r1 === 5, "... and a card: " + JSON.stringify([t.stacks[0], t.r1]));
      /* the mouse button is down on You played while the solver has something new: nothing is drawn under it */
      await p.click('button.key[data-rank="9"]');
      await calm(p);
      await p.evaluate(() => { window.__draws = 0; new MutationObserver(() => window.__draws++).observe(document.querySelector("#answer"), {childList: true}); });
      let done = false;
      for (let round = 0; round < 12 && !done; round++) {
        await p.click(round % 2 ? 'button[data-less="1"]' : 'button[data-more="1"]');
        const mid2 = await p.waitForFunction(() => window.MenloSix.ready() && !window.MenloSix.settled(), null, {timeout: 20000, polling: "raf"}).then(() => true, () => false);
        if (!mid2) { await calm(p); continue; }
        const at = await p.evaluate(() => { const e = document.querySelector('.played [data-rec="did:FOLD"]'); e.scrollIntoView({block: "center"}); const q = e.getBoundingClientRect(); window.__draws = 0; return {x: q.x + q.width / 2, y: q.y + q.height / 2}; });
        await p.mouse.move(at.x, at.y); await p.mouse.down();
        const working = await p.evaluate(() => !window.MenloSix.settled());
        await p.waitForTimeout(300);
        const under = await p.evaluate(() => window.__draws), still = await p.evaluate(() => !window.MenloSix.settled());
        await p.mouse.up();
        await p.waitForTimeout(150);
        const lit = await p.evaluate(() => document.querySelector('.played [data-rec="did:FOLD"]').classList.contains("on"));
        if (working) {
          done = true;
          ok(under === 0 && still && lit && (await held(p)).cur.pending.did.open === "FOLD", `a press on You played while the page is still working is not drawn over, and the tap counts (drawn ${under} times under it, lit ${lit})`);
          await calm(p);
          ok(await p.evaluate(() => window.MenloSix.settled() && document.querySelector('.played [data-rec="did:FOLD"]').classList.contains("on")), "... and the page finishes its work when the tap is counted");
        } else { await calm(p); if (lit) { await p.waitForTimeout(400); await p.click('.played [data-rec="did:FOLD"]'); } }
      }
      ok(done, "(the press came while the page was working)");
      await ctx.close();
    }

    /* the note that is typed belongs to the game it was typed for */
    {
      const {ctx, make, first: a} = await room();
      const b = await make();
      await a.click(".recstart");
      await hand(a, 0, 1);
      await a.click("#btn-drill");
      await a.fill("#rec [data-note]", "out fourth with AK");
      await a.keyboard.press("Tab");
      ok(((await inStore(a, "menlo.six.game.v1")).cur || {}).note === "out fourth with AK", "a note is kept with the game being recorded when its field is left");
      await until(b, () => { const c = window.MenloSix.record().cur; return !!c && c.note === "out fourth with AK"; });
      await b.click("#btn-drill"); await b.click('#rec [data-rec="place:4"]'); await b.click('#rec [data-rec="start"]');
      await hand(b, 2, 3);
      const second = (await held(b)).cur.id;
      await until(a, (id) => { const c = window.MenloSix.record().cur; return !!c && c.id === id && c.hands.length === 1; }, second);
      if (!(await a.$("#rec [data-note]"))) await a.click("#btn-drill");
      const offered = await a.inputValue("#rec [data-note]").catch(() => null);
      ok(offered === "", "the note typed for one game is not offered for the next: " + JSON.stringify(offered));
      await a.click('#rec [data-rec="place:1"]');
      const all = (await held(a)).games;
      ok(all.length === 2 && all[0].note === "out fourth with AK" && all[0].place === 4 && all[1].id === second && all[1].note === "", "... nor kept with it: " + JSON.stringify(all.map((g) => [g.place, g.note])));
      await ctx.close();
    }

    /* what a hand keeps: the table its first answer was seen at, what was chosen by hand, the plan after a raise */
    {
      const {ctx, first: p} = await room(null, {acceptDownloads: true});
      await p.click(".recstart");
      for (let i = 0; i < 3; i++) await p.click('#inputs [data-act="fewer"]');
      await p.click(chip({seat: 0}));
      await cards(p, 0, 3);
      const firstSaid = await p.evaluate(() => { const m = window.MenloSix, o = m.ask().answer(); return o.code[m.handIndex(m.state())]; });
      await p.click('.played [data-rec="did:RAISE"]');
      await p.waitForSelector("#plan .planrow", {timeout: 60000});
      await p.click("#plan .planrow >> nth=1");
      await calm(p);
      await type(p, 1, 6); await p.keyboard.press("Tab");
      await calm(p);
      await p.click("#btn-next");
      await idle(p);
      let h3 = (await held(p)).cur.hands[0];
      ok(/^RAISE/.test(firstSaid) && h3.line === "re_allin" && JSON.stringify(h3.stacks) === "[15,6,15]" && !!h3.first && h3.first.play === firstSaid && h3.first.did === "RAISE" &&
         JSON.stringify(h3.first.at) === JSON.stringify({game: "x4", stacks: [15, 15, 15], kinds: [null, "unknown", "unknown"]}),
         "a stack put right after the hand went on: the answer first in says at which table it was seen: " + JSON.stringify(h3.first));
      let asked3 = Games.again([JSON.parse(JSON.stringify((await held(p)).cur))]);
      ok(asked3.asked === 1 && asked3.same === 1 && asked3.firsts.asked === 1 && asked3.firsts.same === 1 && !asked3.moved.length, "... and asked again in Node at that table it is the coach's answer: " + JSON.stringify(asked3));
      /* ... and no table where it was the hand's own */
      await p.evaluate(() => window.MenloSix.set({seat: 0, stacks: [15, 15, 15], line: "open", who: []}));
      await cards(p, 0, 3);
      await p.waitForSelector("#plan .planrow", {timeout: 60000});
      await p.click("#plan .planrow >> nth=1");
      await calm(p);
      await p.click("#btn-next");
      await idle(p);
      h3 = (await held(p)).cur.hands[1];
      asked3 = Games.again([JSON.parse(JSON.stringify((await held(p)).cur))]);
      ok(h3.line === "re_allin" && !!h3.first && h3.first.at === undefined && asked3.firsts.asked === 2 && asked3.firsts.same === 2, "... and it names no table where that is the hand's own: " + JSON.stringify([h3.first, asked3.firsts]));
      await p.click("#btn-drill"); await p.click('#rec [data-rec="drop"]'); await p.click('#rec [data-rec="drop"]');

      /* what happened is marked as chosen by hand only while the page shows what was chosen */
      await p.click(".recstart");
      await p.click(chip({seat: 3}));
      await p.click(chip({line: "raise"}));
      const chosen = await table(p);
      await p.click(chip({seat: 0}));
      const put = await table(p);
      await cards(p, 0, 1);
      await p.click("#btn-next");
      await calm(p);
      let hs = (await held(p)).cur.hands;
      ok(chosen.line === "raise" && put.line === "open" && hs[0].line === "open" && hs[0].set === undefined, "a line the page put in the place of the chosen one (the seat cannot have it) is not marked as chosen: " + JSON.stringify([chosen.line, put.line, hs[0].line, hs[0].set]));
      await p.click(chip({seat: 2})); await p.click(chip({line: "open"})); await p.click(chip({seat: 5}));
      const guess = await table(p);
      await cards(p, 2, 2);
      await p.click("#btn-next");
      await calm(p);
      hs = (await held(p)).cur.hands;
      ok(guess.line === "allin" && hs[1].line === "allin" && hs[1].set === undefined && hs[1].asked === true && hs[1].page === null,
         "... nor is the page's own guess for the big blind, after Nobody in was tapped for another seat: the page had asked, and says so: " + JSON.stringify([guess.line, guess.who, hs[1].set, hs[1].asked]));
      await p.click(chip({seat: 3})); await p.click(chip({line: "raise"}));
      await cards(p, 3, 3);
      await p.click("#btn-next");
      await calm(p);
      hs = (await held(p)).cur.hands;
      ok(hs[2].line === "raise" && hs[2].set === undefined && hs[2].asked === true && hs[2].page === null, "... nor a line that was chosen without the seat it came from: " + JSON.stringify([hs[2].line, hs[2].set, hs[2].asked]));
      await p.click(chip({seat: 3})); await p.click(chip({line: "raise"})); await p.click('#answer .whom button[data-who="1"]');
      await cards(p, 3, 3);
      await p.click("#btn-next");
      await calm(p);
      hs = (await held(p)).cur.hands;
      ok(hs[3].line === "raise" && hs[3].set === true && hs[3].asked === undefined && JSON.stringify(hs[3].who) === "[1]", "... and a line that was chosen with its seat, and stands, is: " + JSON.stringify([hs[3].line, hs[3].who, hs[3].set]));

      /* a small raise put away before the game after the raise was solved says afterwards whether it calls an all-in */
      const fresh6 = {game: "x4", n: 6, seat: 3, stacks: [15, 15, 15, 17, 15, 15], prof: ["unknown", "unknown", "unknown", "unknown", "unknown", "unknown"], line: "open", who: [], size: 2};
      const first6 = direct(fresh6);
      let pick = -1;
      for (let k = 0; k < 169 && pick < 0; k++) if (first6.code[k] === "RAISE") pick = k;
      ok(pick >= 0, "(the button with 17bb raises small with some hand)");
      if (pick >= 0) {
        const row = Math.floor(pick / 13), col = pick % 13;
        await p.evaluate((to) => { window.MenloSix.set(to); document.getElementById("btn-next").click(); }, Object.assign({}, fresh6, {r1: Math.min(row, col), r2: Math.max(row, col), suited: row < col}));
        await idle(p);
        const got = (await held(p)).cur.hands.slice(-1)[0], want = directCalls(fresh6, first6.size);
        ok(got.page && got.page.play === "RAISE" && got.page.size === first6.size && got.page.calls === want[pick] && (await inStore(p, "menlo.six.game.v1")).cur.hands.slice(-1)[0].page.calls === want[pick],
           "a small raise put away before the game after it was solved says afterwards whether it calls an all-in: " + JSON.stringify([got.hand, got.page, want[pick]]));
      }
      /* ... and the same when the page was closed before that: asked again when it loads, and nothing else of the answer is touched */
      await p.evaluate(() => {
        const now = JSON.parse(localStorage.getItem("menlo.six.game.v1")), q = now.cur.hands[now.cur.hands.length - 1];
        delete q.page.calls; q.page.delta = 0.123;
        localStorage.setItem("menlo.six.game.v1", JSON.stringify(now));
      });
      await p.reload();
      await calm(p); await idle(p);
      const back = (await held(p)).cur.hands.slice(-1)[0];
      ok(!!back.page && (back.page.calls === 0 || back.page.calls === 1 || back.page.calls === 2) && back.page.delta === 0.123, "... also after the page was closed, and nothing else of the answer is touched: " + JSON.stringify(back.page));

      /* an answer that comes to a game that is over: the game says that it changed, and a file taken before is behind */
      await p.click("#btn-drill"); await p.click('#rec [data-rec="place:2"]');
      await take(p);
      ok(!TAKEN.test(await says(p, "#games")), "(the file is taken: no game is newer than it)");
      await p.evaluate(() => {
        const list = JSON.parse(localStorage.getItem("menlo.six.games.v1")), q = list[list.length - 1].hands.find((x) => x.hand && x.page);
        q.page = null;
        localStorage.setItem("menlo.six.games.v1", JSON.stringify(list));
      });
      await p.reload();
      await calm(p); await idle(p);
      const late = (await held(p)).games.slice(-1)[0];
      ok(late.hands.every((x) => !x.hand || x.page || x.asked) && late.hands.filter((x) => x.asked).length === 2 && late.hands.every((x) => !(x.asked && x.page)) && late.edited >= late.ended && /1 game since (the file was last taken|they were last copied)/.test(await says(p, "#games")),
         "an answer that comes to a game that is over: the game says when it changed, and the page says that the file is behind (the two hands the page had asked about stay without one): " + JSON.stringify([late.edited >= late.ended, (await says(p, "#games")).match(/\d+ games? since[^.]*\./)]));
      await ctx.close();
    }

    /* the place of the game that was just kept: a slow second tap on it is the same tap */
    {
      const {ctx, first: p} = await room();
      await p.click(".recstart");
      await hand(p, 0, 1);
      await p.click("#btn-drill");
      const click = async (sel) => { const e = p.locator(sel).first(), q = await e.boundingBox(); await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); };
      await click('#rec [data-rec="place:2"]');
      await p.waitForTimeout(450);
      await click('#rec [data-rec^="fix:"][data-rec$=":2"]');
      let g = (await held(p)).games[0];
      ok(g.place === 2 && g.prize === 1.5 && g.edited === undefined, "a second tap on the place a moment after the game was kept changes nothing: " + JSON.stringify([g.place, g.prize, g.edited]));
      await p.waitForTimeout(1100);
      await click('#rec [data-rec^="fix:"][data-rec$=":2"]');
      g = (await held(p)).games[0];
      ok(g.place === null && g.prize === null, "... and later the same place again takes it away, as the page says: " + JSON.stringify([g.place, g.prize]));
      await ctx.close();
    }

    /* A player taken off the table while a line is on the page (out of the order the page gives: Next hand,
       then the x).  What was said of the seats stays said only where they are still seats the line can mean.
       Seen in a preview of page 12 before it went up: the page compared how many seats there were, not which,
       so its own guess stood as said and was answered */
    {
      const asking = (p) => p.evaluate(() => window.MenloSix.asks());
      const tap = async (p, sel) => { await p.click(sel); await calm(p); };
      const bigBlind = async () => { const r = await room(); await cards(r.first, 0, 1); await tap(r.first, chip({seat: 5})); return r; };
      /* the player who moved in ends up behind you: the page asks again */
      {
        const {ctx, first: p} = await bigBlind();
        await tap(p, '#answer .whom button[data-who="0"]');
        let x = await table(p), a = await says(p, "#answer");
        ok(x.named === "allin:0" && !(await asking(p)) && /BB against a UTG all-in/.test(a), "the big blind against an all-in said to be the first seat's: " + JSON.stringify([x.who, x.named]) + " " + a.slice(0, 50));
        await tap(p, 'button[data-out="4"]');
        x = await table(p); a = await says(p, "#answer");
        ok(x.n === 5 && x.seat === 3 && x.line === "allin" && x.named == null && (await asking(p)) && /WHO MOVED ALL-IN\?/i.test(a) && !/against an? /.test(a) && /HJ CO BTN/.test(a),
           "the small blind taken off: you are the small blind, the player who moved in sits behind you, and the page asks who it was instead of answering its own guess: " + JSON.stringify([x.n, x.seat, x.line, x.who, x.named]) + " " + a.slice(0, 60));
        if (await asking(p)) await tap(p, '#answer .whom button[data-who="1"]');
        x = await table(p); a = await says(p, "#answer");
        ok(x.named === "allin:1" && !(await asking(p)) && /SB against a CO all-in/.test(a), "... and answers once it is told: " + a.slice(0, 50));
        await ctx.close();
      }
      /* the player who moved in is still before you: what was said stays said, with the player */
      {
        const {ctx, first: p} = await bigBlind();
        await tap(p, '#answer .whom button[data-who="2"]');
        await tap(p, 'button[data-out="0"]');
        const x = await table(p), a = await says(p, "#answer");
        ok(x.n === 5 && x.seat === 4 && JSON.stringify(x.who) === "[1]" && x.named === "allin:1" && !(await asking(p)) && /BB against a CO all-in/.test(a),
           "the first seat taken off: the all-in stays with the player who made it, and nothing is asked: " + JSON.stringify([x.seat, x.who, x.named]) + " " + a.slice(0, 50));
        await ctx.close();
      }
      /* the player who moved in is the one taken off: nobody is named any more */
      {
        const {ctx, first: p} = await bigBlind();
        await tap(p, '#answer .whom button[data-who="0"]');
        await tap(p, 'button[data-out="0"]');
        const x = await table(p), a = await says(p, "#answer");
        ok(x.n === 5 && x.seat === 4 && x.named == null && (await asking(p)) && /WHO MOVED ALL-IN\?/i.test(a), "the player who moved in taken off: the page asks: " + JSON.stringify([x.seat, x.who, x.named]));
        await ctx.close();
      }
      /* two all-ins, one of them now behind you: the count is another, and the page asks */
      {
        const {ctx, first: p} = await bigBlind();
        await tap(p, '#answer .whom button[data-who="0"]');
        await tap(p, '.map button.pod[data-who="2"]');
        let x = await table(p);
        ok(x.named === "allin:0,2" && !(await asking(p)), "two all-ins said: " + JSON.stringify([x.who, x.named]));
        await tap(p, 'button[data-out="4"]');
        x = await table(p);
        ok(x.seat === 3 && x.named == null && (await asking(p)), "... and with one of the two behind you the page asks: " + JSON.stringify([x.seat, x.who, x.named]));
        await ctx.close();
      }
      /* a raise and its caller, both still before you: they stay, in their new seats */
      {
        const {ctx, first: p} = await bigBlind();
        await tap(p, chip({line: "raise"}));
        await tap(p, '#answer .whom button[data-who="1"]');
        await tap(p, 'button[data-caller="2"]');
        let x = await table(p);
        ok(x.named === "raise:1,2" && !(await asking(p)), "a raise and a caller said: " + JSON.stringify([x.who, x.named]));
        await tap(p, 'button[data-out="4"]');
        x = await table(p);
        const a = await says(p, "#answer");
        ok(x.seat === 3 && JSON.stringify(x.who) === "[0,1]" && x.named === "raise:0,1" && !(await asking(p)) && /SB against a HJ raise to 2bb, CO called/.test(a), "... and they are still the raiser and the caller after the small blind is taken off: " + JSON.stringify([x.seat, x.who, x.named]) + " " + a.slice(0, 60));
        await ctx.close();
      }
      /* only one seat could be meant and none was tapped: that is not your word, before or after */
      {
        const {ctx, first: p} = await room();
        await cards(p, 0, 1);
        await tap(p, chip({seat: 1})); await tap(p, chip({line: "allin"}));
        let x = await table(p);
        ok(x.named == null && !(await asking(p)) && JSON.stringify(x.who) === "[0]", "second to act against an all-in: only the first seat can be meant, and nothing is asked: " + JSON.stringify([x.who, x.named]));
        await tap(p, 'button[data-out="2"]');
        x = await table(p);
        ok(x.n === 5 && x.seat === 1 && x.named == null && !(await asking(p)), "... a player behind taken off: still the only seat, still not said: " + JSON.stringify([x.seat, x.who, x.named]));
        await tap(p, chip({seat: 4}));
        x = await table(p);
        ok(x.named == null && (await asking(p)), "... and in the big blind of five, where four seats can be meant, the page asks: " + JSON.stringify([x.seat, x.line, x.who, x.named]));
        await ctx.close();
      }
    }

    /* the day of a kept game is written in the page's own language, whatever the browser's */
    {
      const {ctx, first: p} = await room(null, {locale: "de-DE", timezoneId: "Europe/Berlin"});
      await p.click(".recstart");
      await hand(p, 0, 1);
      await p.click("#btn-drill");
      await p.click('#rec [data-rec="place:2"]');
      await calm(p);
      const when = await says(p, "#games .ghead .when"), there = await p.evaluate(() => new Date(0).toLocaleDateString([], {month: "long"}));
      ok(there === "Januar" && /^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec), \d\d:\d\d$/.test(when), "in a browser set to German the day of a kept game reads as everywhere: " + when);
      await ctx.close();
    }
  }
  await third();

  /* ---------- the blinds: read off the stacks, put up with a button; the answer's box keeps its height ---------- */
  async function levels() {
    const room = async (o) => {
      const ctx = await browser.newContext(Object.assign({viewport: {width: 1280, height: 900}}, o));
      const p = paced(await ctx.newPage());
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      await p.goto(page0);
      await p.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
      return {ctx, p};
    };
    const calm = (p) => p.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
    const table = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.state())));
    const says = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, " ").trim() : ""; }, sel);
    const off = (p, act) => p.evaluate((a) => document.querySelector(`[data-act="${a}"]`).disabled, act);
    const up = async (p) => { await p.click('[data-act="blinds-up"]'); await calm(p); };
    const down = async (p) => { await p.click('[data-act="blinds-down"]'); await calm(p); };
    const put = async (p, patch) => { await p.evaluate((x) => window.MenloSix.set(x), patch); await calm(p); };

    {
      const {ctx, p} = await room();
      let row = await says(p, ".blinds"), hint = await says(p, ".blinds + .subhint");
      ok(/^BLINDS 10\/20 level 1\b/i.test(row) && (await off(p, "blinds-down")) && !(await off(p, "blinds-up")), "six stacks of 15bb in a x4 game are the first level, and there is no step back from it: " + row);
      ok(/1,800 chips in play, yours about 300\. Blinds up counts every stack at 15\/30 \(\u00d70\.67\)\. A level lasts 1 minute: about 2 hands with 6 players\./.test(hint), "... and the line under it says what is in play and what the button does: " + hint);
      /* a starting stack through the levels, as the game counts it, and back to the tenth */
      const seen = [], names = [];
      for (let i = 0; i < 7; i++) { await up(p); seen.push((await table(p)).stacks[0]); names.push((await says(p, ".blinds .lvl")).replace(/ level \d+$/, "")); }
      ok(JSON.stringify(seen) === "[10,7.5,5,3.8,3,2.5,2]" && names.join(" ") === "15/30 20/40 30/60 40/80 50/100 60/120 75/150", "Blinds up counts every stack in the next level of GGPoker's list: " + JSON.stringify(seen) + " " + names.join(" "));
      let st = await table(p);
      ok(st.stacks.every((v) => v === 2) && /level 8$/.test(await says(p, ".blinds .lvl")), "... every stack, and the page says the level: " + (await says(p, ".blinds .lvl")));
      /* the answer is the coach's for the table as it is now */
      await put(p, {r1: 0, r2: 8, suited: false});
      const now = await p.evaluate(() => Array.from(window.MenloSix.ask().answer().code)), want = Array.from(direct(await table(p)).code);
      ok(JSON.stringify(now) === JSON.stringify(want), "... and the answer is the coach's for those stacks");
      /* the clock goes by the levels that follow */
      st = await table(p);
      const lv = Coach.blindsOf(st.game, st.stacks), c = Coach.clock(st.stacks[st.seat], st.n, st.seat, st.game, lv.at), old = Coach.clock(st.stacks[st.seat], st.n, st.seat, st.game);
      const one = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + "bb";
      const text = await says(p, "#clock");
      ok(/75\/150 now/i.test(text) && text.includes(`${c.gone ? "0" : one(c.round)} after a round of folding`) && text.includes(`${one(c.atBlind)} at your big blind`) && c.atBlind !== old.atBlind,
         "the blinds clock names the blinds and counts the levels that follow them: " + text.slice(0, 150));
      const back = [];
      for (let i = 0; i < 7; i++) { await down(p); back.push((await table(p)).stacks[0]); }
      ok(JSON.stringify(back) === "[2.5,3,3.8,5,7.5,10,15]" && (await off(p, "blinds-down")), "a step back puts the stacks back as they were, to the tenth: " + JSON.stringify(back));
      /* after other changes a step goes by the proportion of the two levels */
      await up(p); await up(p); await up(p); await up(p);
      await p.click("#btn-next"); await calm(p);
      await down(p);
      st = await table(p);
      ok(st.stacks.every((v) => v === 5) && /^30\/60 level 4$/.test(await says(p, ".blinds .lvl")), "... and by the proportion of the levels where the table was changed in between: " + JSON.stringify(st.stacks));
      /* a stack changed after a step: the step back counts from the stacks as they are, not from the ones it remembers
         (61bb on the table are 29.5 chips a big blind; at 10/20 that is 1.475 times each stack) */
      await put(p, {n: 6, seat: 5, stacks: [15, 15, 15, 15, 15, 15], game: "x4", line: "open", who: []});
      await up(p);
      await p.click('[data-more="0"]'); await calm(p);
      await down(p);
      st = await table(p);
      ok(JSON.stringify(st.stacks) === "[16.2,14.8,14.8,14.8,14.8,14.8]" && (await says(p, ".blinds .lvl")) === "10/20 level 1", "a step back after one stack was changed counts from the stacks as they are: " + JSON.stringify(st.stacks));
      await up(p);
      ok(JSON.stringify((await table(p)).stacks) === "[11,10,10,10,10,10]", "... and the step up over it puts those back to the tenth: " + JSON.stringify((await table(p)).stacks));

      /* stacks between two levels: the page says so, and a step lands on a level of the list */
      await put(p, {n: 3, seat: 0, stacks: [9, 6, 5], game: "x4", line: "open", who: []});
      row = await says(p, ".blinds .lvl"); hint = await says(p, ".blinds + .subhint");
      ok(row === "40/80 to 50/100 between levels 5 and 6" && /yours about 810\. Blinds up counts every stack at 50\/100 \(\u00d70\.90\)\. A level lasts 1 minute: about 4 hands with 3 players\./.test(hint), "three players with 9, 6 and 5bb are between two levels: " + row + " | " + hint);
      await up(p);
      st = await table(p);
      ok(JSON.stringify(st.stacks) === "[8.1,5.4,4.5]" && (await says(p, ".blinds .lvl")) === "50/100 level 6", "... and Blinds up puts them at the next one: " + JSON.stringify(st.stacks));
      await down(p);
      ok(JSON.stringify((await table(p)).stacks) === "[9,6,5]", "... and back");
      await down(p);
      st = await table(p);
      ok(JSON.stringify(st.stacks) === "[10.1,6.8,5.6]" && (await says(p, ".blinds .lvl")) === "40/80 level 5", "... or down to the level before: " + JSON.stringify(st.stacks));
      /* the wheel says how many chips are in play, and how long a level lasts */
      await put(p, {n: 6, seat: 3, stacks: [25, 25, 25, 25, 25, 25], game: "x20"});
      hint = await says(p, ".blinds + .subhint");
      ok((await says(p, ".blinds .lvl")) === "10/20 level 1" && /3,000 chips in play, yours about 500\..*A level lasts 10 hands\./.test(hint), "a x20 game starts with 500 chips and its levels are counted in hands: " + hint);
      await put(p, {game: "x4"});
      row = await says(p, ".blinds .lvl");
      ok(/^under 10\/20 deeper than a x4 game starts$/.test(row) && (await off(p, "blinds-down")), "stacks deeper than the game starts with are said to be: " + row);
      const deep = [];
      for (let i = 0; i < 2; i++) { await up(p); deep.push((await table(p)).stacks[0]); }
      ok(JSON.stringify(deep) === "[16.7,15]" && (await says(p, ".blinds .lvl")) === "10/20 level 1", "... and Blinds up brings them to the first level: " + JSON.stringify(deep));
      /* past the list's last level there is no step: two players with half a big blind each in a x100 game */
      await put(p, {n: 2, seat: 0, stacks: [0.5, 0.5], game: "x100", line: "open", who: []});
      const high = [await says(p, ".blinds .lvl"), await off(p, "blinds-up")];
      await down(p);
      high.push(await says(p, ".blinds .lvl"), await off(p, "blinds-up"), JSON.stringify((await table(p)).stacks));
      ok(JSON.stringify(high) === '["over 1500/3000",true,"1500/3000 level 26",true,"[0.8,0.8]"]', "past the last level there is no step up: " + JSON.stringify(high));
      await put(p, {n: 6, seat: 3, stacks: [15, 15, 15, 15, 15, 15], game: "x4"});
      /* the notes say the structure in words, from the same numbers */
      const notes = await p.evaluate(() => document.querySelector("#notes-box .body").textContent.replace(/\s+/g, " "));
      ok(notes.includes("10/20, 15/30, 20/40, 30/60, 40/80, 50/100, 60/120, 75/150, 90/180, 100/200, 125/250, 150/300 and on to 1500/3000") &&
         notes.includes("x4 300 chips and 1 minute, x6 300 chips and 2 minutes, x8 500 chips and 2 minutes, x10 500 chips and 3 minutes, x20 500 chips and 10 hands, x100+ 800 chips and 15 hands"),
         "the notes name GGPoker's levels and what each wheel starts with: " + (notes.match(/The blinds.{0,420}/) || [""])[0]);
      /* the drill has its own table: no blinds there */
      await p.click("#btn-drill"); await calm(p);
      ok(!(await p.$(".blinds")), "the drill deals its own tables: no button for the blinds there");
      const dealt = await table(p), at = Coach.blindsOf(dealt.game, dealt.stacks), line = await says(p, ".drill .hint.center");
      ok(line.includes(`blinds ${Coach.BLINDS[at.level] / 2}/${Coach.BLINDS[at.level]} `) && at.level >= 5 - dealt.n && at.level <= 10 - dealt.n,
         "... and its question names the blinds, a level that fits the players left: " + line);
      await p.click("#btn-drill"); await calm(p);
      await ctx.close();
    }

    /* a game that is recorded: the hands keep the stacks, and the reader reads the blinds off them */
    {
      const {ctx, p} = await room({acceptDownloads: true});
      await p.click(".recstart");
      await p.click('button.key[data-rank="0"]'); await p.click('button.key[data-rank="1"]'); await calm(p);
      await p.click("#btn-next"); await calm(p);
      await up(p);
      await p.click('button.key[data-rank="2"]'); await p.click('button.key[data-rank="3"]'); await calm(p);
      await p.click("#btn-next"); await calm(p);
      await up(p); await up(p);
      await p.click('button.key[data-rank="4"]'); await p.click('button.key[data-rank="4"]'); await calm(p);
      await p.click("#btn-drill"); await p.click('#rec [data-rec="place:3"]');
      await p.waitForFunction(() => window.MenloSix.owed().length === 0, null, {timeout: 120000});
      const g = (await p.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.record())))).games[0];
      ok(g.hands.length === 3 && g.hands.map((h) => h.stacks[0]).join() === "15,10,5", "a recorded game keeps every hand's stacks as the blinds left them: " + g.hands.map((h) => h.stacks[0]).join());
      ok(Record.problems([g], {kinds: Object.keys(Coach.PROFILES), wheels: Object.keys(Coach.GAMES)}).length === 0, "... and its file is sound");
      const lines = Games.hands([g], {});
      ok(/\(10\/20\)$/.test(lines[1]) && /\(15\/30\)$/.test(lines[2]) && /\(30\/60\)$/.test(lines[3]), "... and the reader of the files says the blinds of every hand: " + lines.slice(1).map((l) => l.slice(-9)).join(" "));
      await ctx.close();
    }

    /* a phone: the row fits, also where it has the most to say; and the answer's box keeps its height while the page works */
    {
      const {ctx, p} = await room({viewport: {width: 320, height: 640}, hasTouch: true, isMobile: true});
      await put(p, {n: 2, seat: 0, stacks: [0.5, 0.6], line: "open", who: []});
      /* nothing of the line reaches past the box it is in (its two parts go under each other where they must) */
      const fits = () => p.evaluate(() => {
        const box = document.querySelector(".field.game").getBoundingClientRect(), pad = parseFloat(getComputedStyle(document.querySelector(".field.game")).paddingRight) || 0;
        const right = Math.max(...Array.from(document.querySelectorAll(".blinds .lvl b, .blinds .lvl i, .blinds .stepper")).map((e) => e.getBoundingClientRect().right));
        return {over: document.documentElement.scrollWidth - window.innerWidth, past: Math.round(right - (box.right - pad)), text: document.querySelector(".blinds .lvl").innerText.replace(/\s+/g, " ")};
      });
      const wide = await fits();
      ok(wide.over <= 0 && wide.past <= 0 && /between levels 22 and 23/.test(wide.text), "in a window 320 wide the blinds fit where they have the most to say: " + JSON.stringify(wide));
      await put(p, {n: 3, seat: 0, stacks: [9, 6, 5], line: "open", who: []});
      const mid = await fits();
      await put(p, {n: 6, seat: 3, stacks: [25, 25, 25, 25, 25, 25]});
      const deepest = await fits();
      ok(mid.past <= 0 && deepest.past <= 0 && mid.over <= 0 && deepest.over <= 0, "... and between two early levels, and under the first: " + JSON.stringify([mid, deepest]));
      await ctx.close();
    }
    {
      const {ctx, p} = await room(Object.assign({}, devices["Pixel 7"]));
      await p.evaluate(() => document.querySelector(".recstart").click());
      await put(p, {r1: 0, r2: 1, suited: false});
      const at = () => p.evaluate(() => { const r = document.querySelector(".played"), s = document.querySelector("#answer .slab"); return {row: Math.round(r.getBoundingClientRect().top + window.scrollY), slab: Math.round(s.getBoundingClientRect().height), ready: window.MenloSix.ready()}; });
      const first = await at();
      /* one big blind more for a player: the table is another, and the page works on it */
      const mid = await p.evaluate(() => {
        document.querySelector('button[data-more="0"]').click();
        const r = document.querySelector(".played"), s = document.querySelector("#answer .slab");
        return {row: Math.round(r.getBoundingClientRect().top + window.scrollY), slab: Math.round(s.getBoundingClientRect().height), ready: window.MenloSix.ready()};
      });
      await calm(p);
      const last = await at();
      ok(first.ready && !mid.ready && mid.row === first.row && mid.slab === first.slab, "while the page works on a hand, the answer's box keeps the height the last answer had, and the row \"You played\" stays where it was: " + JSON.stringify([first, mid]));
      ok(last.ready && last.row >= mid.row && last.row - mid.row < 60, "... and when the answer comes the row does not jump up: " + JSON.stringify(last));
      /* what the page remembers of an answer is its own height, not the height it was held to: after a long
         answer the next box is as high as that answer, and the one after it is the usual height again */
      await p.evaluate((h) => { window.MenloSix.boxes().hand.h = h; }, last.slab + 150);
      const tall = await p.evaluate(() => {
        document.querySelector('button[data-more="0"]').click();
        return Math.round(document.querySelector("#answer .slab").getBoundingClientRect().height);
      });
      await calm(p);
      const came = await p.evaluate(() => {
        const s = document.querySelector("#answer .slab"), held = Math.round(s.getBoundingClientRect().height), min = s.style.minHeight;
        s.style.minHeight = "";
        const own = s.offsetHeight;
        s.style.minHeight = min;
        return {held, own, kept: window.MenloSix.boxes().hand.h};
      });
      const next = await p.evaluate(() => {
        document.querySelector('button[data-more="0"]').click();
        return Math.round(document.querySelector("#answer .slab").getBoundingClientRect().height);
      });
      await calm(p);
      ok(tall === last.slab + 150 && came.held === tall && came.own < tall && came.kept === came.own && next === came.own,
         "... and one long answer does not make every later box long: " + JSON.stringify({tall, came, next}));
      /* with the next question that is answered at once, the box has its own height again */
      await put(p, {r1: 5, r2: 12, suited: false});
      const own = await p.evaluate(() => { const s = document.querySelector("#answer .slab"); return {min: s.style.minHeight, ready: window.MenloSix.ready()}; });
      ok(own.ready && own.min === "", "... and an answer that is there at once has its own height: " + JSON.stringify(own));
      await ctx.close();
    }
  }
  await levels();

  /* nothing odd on the page, nothing overflowing */
  await page.evaluate(() => window.MenloSix.set({n: 6, stacks: [15, 15, 15, 15, 15, 15], prof: ["chips", "tight", "station", "std", "wild", "passive"], seat: 3, line: "open", who: [], r1: 1, r2: 5, suited: false, game: "x4"}));
  await settle();
  const text = await page.$eval("#guide", (e) => e.innerText);
  ok(!/undefined|NaN|\[object|null/.test(text), "no undefined, NaN or null in the page's words");
  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({width, height: 800});
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(over <= 0, `nothing sticks out sideways at ${width}px (by ${over}px)`);
    const clipped = await page.$$eval(".srow, .seats, .presets, .top", (els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
    ok(clipped.length === 0, `no row is clipped at ${width}px: ${clipped.join(", ")}`);
  }
  if (shots) {
    await page.setViewportSize({width: 390, height: 844});
    await page.screenshot({path: path.join(shots, "six-phone.png"), fullPage: true});
    const desk = await open({width: 1280, height: 900});
    await desk.evaluate(() => window.MenloSix.set({n: 6, stacks: [15, 15, 15, 15, 15, 15], prof: ["std", "tight", "station", "std", "wild", "passive"], seat: 3, line: "open", who: [], r1: 1, r2: 5, suited: false, game: "x4"}));
    await desk.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
    await desk.screenshot({path: path.join(shots, "six-desktop.png"), fullPage: true});
  }
  /* With a finger: a phone's screen as the browser emulates it (touch events, no mouse), and a store of its
     own.  A game is recorded by taps, and the double tap is two taps of the finger in the same place. */
  {
    const ctx = await browser.newContext(Object.assign({}, devices["Pixel 7"]));
    const phone = await ctx.newPage();
    phone.on("pageerror", (e) => errors.push(e.message));
    await phone.goto(page0);
    const calm = () => phone.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
    const held = () => phone.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.record())));
    const pause = () => phone.waitForTimeout(400);
    const finger = async (sel) => { const el = phone.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await el.tap(); };
    const twice = async (sel) => {
      const el = phone.locator(sel).first();
      await el.scrollIntoViewIfNeeded();
      const b = await el.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await phone.touchscreen.tap(x, y); await phone.touchscreen.tap(x, y);
    };
    await calm();
    await phone.evaluate(() => { window.__taps = []; document.addEventListener("click", (e) => window.__taps.push([e.isTrusted, e.detail, e.pointerType || ""]), true); });
    await finger(".recstart");
    const how = (await phone.evaluate(() => window.__taps)).pop();
    let g = await held();
    ok(!!g.cur && how[0] === true && how[1] > 0, "with a finger: a tap starts a game, and reaches the page as a tap with a place: " + JSON.stringify(how));
    for (const [a, b] of [[0, 1], [7, 12], [2, 3]]) {
      await pause();
      await finger(`button.key[data-rank="${a}"]`); await finger(`button.key[data-rank="${b}"]`);
      await calm();
      await finger(".played .chip");
      await pause();
      await finger("#btn-next");
    }
    g = await held();
    ok(g.cur.hands.length === 3 && g.cur.hands.every((h) => h.hand && h.page && h.did === "FOLD"), "... three hands are put away, each with its answer and the play that was said: " + JSON.stringify(g.cur.hands.map((h) => [h.hand, h.page && h.page.play, h.did])));
    await pause();
    await twice("#btn-next");
    ok((await held()).cur.hands.length === 5, "... Next hand tapped twice at once is two hands");
    await pause();
    await twice('#rec [data-rec="back"]');
    ok((await held()).cur.hands.length === 4, "... Take back tapped twice at once takes one hand back");
    await pause();
    await finger("#btn-drill");
    await pause();
    await twice('#rec [data-rec="place:2"]');
    await phone.waitForTimeout(100);
    g = await held();
    ok(!g.cur && g.games.length === 1 && g.games[0].place === 2 && g.games[0].prize === Coach.GAMES[g.games[0].game].prizes[1], "... a double tap on a place keeps the game with that place: " + JSON.stringify(g.games.map((x) => [x.place, x.prize, x.hands.length])));
    await phone.waitForTimeout(500);
    await finger('#rec [data-rec^="fix:"][data-rec$=":1"]');
    g = await held();
    ok(g.games[0].place === 1 && g.games[0].edited >= g.games[0].ended, "... and a tap on another place later puts it right");
    await phone.waitForTimeout(500);
    await finger("#games .ghead");
    await phone.waitForTimeout(500);
    await twice('#games [data-rec^="del:"]');
    await phone.waitForTimeout(100);
    ok((await held()).games.length === 1, "... a double tap on Delete this game asks, and deletes nothing");
    await phone.waitForTimeout(500);
    await finger('#games [data-rec^="del:"]');
    ok((await held()).games.length === 0, "... and a second tap later deletes it");
    const sideways = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(sideways <= 0 && !/undefined|NaN|\[object|null/.test(await phone.evaluate(() => document.querySelector("#guide").innerText)), `... nothing sticks out of the phone's screen (${sideways}px) and nothing odd is on the page`);
    await ctx.close();
  }
  await page13();

  /* ---------- page 13: the wheel sets the starting stacks; the drill's choice of spots ---------- */
  async function page13() {
    const room = async () => {
      const ctx = await browser.newContext({viewport: {width: 390, height: 844}});
      const p = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      await p.goto(page0);
      await p.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
      return {ctx, p};
    };
    const calm = (p) => p.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
    const table = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.state())));
    const says = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, " ").trim() : ""; }, sel);
    const wheel = async (p, g) => { await p.click(`button[data-set='{"game":"${g}"}']`); await calm(p); };
    const all = (st, v) => st.stacks.every((x) => x === v);

    /* the wheel's chips */
    {
      const {ctx, p} = await room();
      let st = await table(p);
      ok(st.game === "x4" && st.n === 6 && all(st, 15) && /300 chips to start \(15bb\)/.test(await says(p, ".field.game .subhint")), "a x4 game starts with 300 chips, 15 big blinds: " + await says(p, ".field.game .subhint"));
      const seen = [];
      for (const g of ["x6", "x8", "x10", "x20", "x100", "x4"]) {
        await wheel(p, g);
        st = await table(p);
        seen.push([g, st.stacks[0], all(st, st.stacks[0]), (await says(p, ".blinds .lvl")), (await says(p, ".field.game .subhint")).replace(/.*buy-ins . /, "").replace(/ . blinds up.*/, "")]);
      }
      ok(JSON.stringify(seen.map((x) => [x[0], x[1], x[2]])) === JSON.stringify([["x6", 15, true], ["x8", 25, true], ["x10", 25, true], ["x20", 25, true], ["x100", 40, true], ["x4", 15, true]]),
         "choosing a wheel sets every stack to that wheel's start: " + JSON.stringify(seen.map((x) => [x[0], x[1]])));
      ok(seen.every((x) => x[3] === "10/20 level 1") && seen[2][4] === "500 chips to start (25bb)" && seen[4][4] === "800 chips to start (40bb)", "... the blinds are the first level each time, and the line under the wheel names the chips: " + JSON.stringify(seen.map((x) => x[4])));
      /* the answer is the coach's for the deeper table */
      await wheel(p, "x10");
      await p.evaluate(() => window.MenloSix.set({r1: 1, r2: 9, suited: true}));
      await calm(p);
      const now = await p.evaluate(() => Array.from(window.MenloSix.ask().answer().code)), want = Array.from(direct(await table(p)).code);
      ok(JSON.stringify(now) === JSON.stringify(want) && (await table(p)).stacks[3] === 25, "... and the answer is the coach's for six stacks of 25 big blinds");
      /* a player fewer: the table is no start of a game, and the wheel leaves its stacks; a player more comes
         with the wheel's start */
      await p.click('[data-act="fewer"]'); await calm(p);
      st = await table(p);
      ok(st.n === 5 && all(st, 25), "a player fewer leaves the others as they are");
      await wheel(p, "x100");
      st = await table(p);
      ok(st.n === 5 && st.game === "x100" && all(st, 25), "five players are no start of a game: the wheel leaves their stacks: " + JSON.stringify(st.stacks));
      await p.click('[data-act="more"]'); await calm(p);
      st = await table(p);
      ok(st.n === 6 && JSON.stringify(st.stacks) === "[40,25,25,25,25,25]", "a player more comes with the wheel's starting stack: " + JSON.stringify(st.stacks));
      await wheel(p, "x4");
      st = await table(p);
      ok(st.game === "x4" && JSON.stringify(st.stacks) === "[40,25,25,25,25,25]", "... and six stacks that are not all the start stay as well: " + JSON.stringify(st.stacks));
      /* three players with 15 big blinds each are a x4 game at 20/40, not the start of one */
      await p.evaluate(() => window.MenloSix.set({n: 3, seat: 0, stacks: [15, 15, 15], prof: ["unknown", "unknown", "unknown"]})); await calm(p);
      st = await table(p);
      ok(st.game === "x4" && st.n === 3 && all(st, 15) && /20\/40/.test(await says(p, ".blinds .lvl")), "three players with 15 big blinds each in a x4 game: " + await says(p, ".blinds .lvl"));
      await wheel(p, "x10");
      st = await table(p);
      ok(st.game === "x10" && st.n === 3 && all(st, 15), "... keep their stacks when the wheel changes: " + JSON.stringify(st.stacks));
      /* stacks that were set stay */
      await p.click("#btn-reset"); await calm(p);
      await wheel(p, "x100");
      st = await table(p);
      ok(st.n === 6 && all(st, 40), "a full table at the start follows the wheel again: " + JSON.stringify(st.stacks));
      await p.click('input[data-stack="2"]'); await p.keyboard.press("Control+A"); await p.keyboard.type("31"); await p.keyboard.press("Enter"); await calm(p);
      st = await table(p);
      ok(st.stacks[2] === 31, "a stack is typed: " + JSON.stringify(st.stacks));
      await wheel(p, "x4");
      st = await table(p);
      ok(st.game === "x4" && JSON.stringify(st.stacks) === "[40,40,31,40,40,40]", "stacks that were set stay as they are when the wheel changes: " + JSON.stringify(st.stacks));
      /* ... and so do stacks the blinds have gone over */
      await p.click("#btn-reset"); await calm(p);
      await wheel(p, "x10");
      await p.click('[data-act="blinds-up"]'); await calm(p);
      st = await table(p);
      const stepped = st.stacks.slice();
      await wheel(p, "x100");
      st = await table(p);
      ok(stepped[0] === 16.7 && JSON.stringify(st.stacks) === JSON.stringify(stepped), "... and stacks the blinds have gone over: " + JSON.stringify(st.stacks));
      /* Reset is the start of a x4 game, as before */
      await p.click("#btn-reset"); await calm(p);
      st = await table(p);
      ok(st.game === "x4" && all(st, 15) && st.chips === 1, "Reset is the start of a x4 game");
      /* a game that is recorded: its table is the wheel's start, and Reset puts it back there */
      await wheel(p, "x20");
      await p.click('[data-rec="start"]'); await calm(p);
      st = await table(p);
      ok(st.game === "x20" && all(st, 25), "a recorded x20 game starts with 25 big blinds");
      await p.evaluate(() => window.MenloSix.set({r1: 0, r2: 0, suited: false})); await calm(p);
      await p.click("#btn-next"); await calm(p);
      await p.click('input[data-stack="0"]'); await p.keyboard.press("Control+A"); await p.keyboard.type("12"); await p.keyboard.press("Enter"); await calm(p);
      await p.click("#btn-reset"); await calm(p);
      st = await table(p);
      ok(st.game === "x20" && all(st, 25) && !!(await p.evaluate(() => window.MenloSix.record().cur)), "Reset in a recorded game is the start of its wheel, whatever hand it is: " + JSON.stringify(st.stacks));
      await ctx.close();
    }
    /* a table kept by an earlier page, which started every wheel with 15 big blinds */
    {
      const old = {game: "x10", n: 6, seat: 3, stacks: [15, 15, 15, 15, 15, 15], prof: Array(6).fill("unknown"), r1: null, r2: null, suited: false, line: "open", who: [], size: 2, edit: null, drill: null};
      for (const [what, kept, want] of [
        ["six stacks of 15 at a x10 wheel, kept by an earlier page, are the wheel's start", old, [25, 25, 25, 25, 25, 25]],
        ["... the same table kept by this page was set that way, and stays", Object.assign({}, old, {chips: 1}), [15, 15, 15, 15, 15, 15]],
        ["... stacks that are not all 15 stay", Object.assign({}, old, {stacks: [15, 15, 15, 15, 15, 14]}), [15, 15, 15, 15, 15, 14]],
        ["... three players with 15 each stay: that is no start", Object.assign({}, old, {n: 3, seat: 1, stacks: [15, 15, 15], prof: Array(3).fill("unknown")}), [15, 15, 15]],
        ["... and a x4 table stays what it is", Object.assign({}, old, {game: "x4"}), [15, 15, 15, 15, 15, 15]]]) {
        const {ctx, p} = await room();
        await p.evaluate((text) => localStorage.setItem("menlo.six.v2", text), JSON.stringify(kept));
        await p.reload(); await calm(p);
        const st = await table(p);
        ok(JSON.stringify(st.stacks) === JSON.stringify(want) && st.game === kept.game && st.chips === 1, what + ": " + JSON.stringify([st.game, st.stacks, st.chips]));
        if (want[0] === 25) {
          /* it is kept that way: a second load changes nothing more */
          await p.click('.seats button[data-set=\'{"seat":2}\']'); await calm(p);
          await p.reload(); await calm(p);
          const again = await table(p);
          ok(JSON.stringify(again.stacks) === JSON.stringify(want) && again.seat === 2, "... and is kept that way: " + JSON.stringify(again.stacks));
        }
        await ctx.close();
      }
    }
    /* the blinds to come: first in from the seat that posts the big blind next hand */
    {
      const {ctx, p} = await room();
      const RANKS = "AKQJT98765432";
      const hand = (name) => ({r1: RANKS.indexOf(name[0]), r2: RANKS.indexOf(name[1]), suited: name[2] === "s"});
      const put = async (patch) => { await p.evaluate((x) => window.MenloSix.set(x), patch); await calm(p); };
      const onPage = () => p.evaluate(() => { const o = window.MenloSix.ask().answer(); return {code: Array.from(o.code), delta: Array.from(o.delta), close: Array.from(o.close), lee: o.lee ? o.lee.bb : 0}; });
      const three = {game: "x4", n: 3, seat: 0, stacks: [4, 4.6, 6.4], prof: ["std", "std", "std"], line: "open", who: [], chips: 1, drill: null};
      await put(Object.assign({}, three, hand("AA")));
      let st = await table(p), want = direct(st), now = await onPage();
      const lee = want.lee ? want.lee.bb : 0;
      ok(lee > 0.1 && lee < 0.25 && Math.abs(now.lee - lee) < 1e-9, "on the button of three with 4bb something is counted for the big blind next hand: " + lee.toFixed(3) + "bb");
      ok(JSON.stringify(now.code) === JSON.stringify(Array.from(want.code)) && now.delta.every((d, h) => Math.abs(d - want.delta[h]) < 1e-9), "... and all 169 answers on the page are the coach's");
      /* a hand that moves in on it, one that would move in without it, one that only just moves in, and a fold */
      const pickHand = (test) => { for (let h = 0; h < 169; h++) if (test(want.delta[h], want.delta[h] - lee, want.close[h], want.code[h])) return h; return -1; };
      const turned = pickHand((d, alone, close) => d > 0 && alone <= 0 && !close), plain = pickHand((d, alone, close) => alone > want.band && !close);
      const thin = pickHand((d, alone, close) => d > 0 && d < 0.5 * lee && d >= want.band && close), out = pickHand((d, alone, close) => d < -want.band);
      ok(turned >= 0 && plain >= 0 && thin >= 0 && out >= 0, "there are hands of each sort at this table: " + [turned, plain, thin, out].map((h) => (h < 0 ? "none" : E.HANDS[h])).join(", "));
      const told = async (h) => { await put(hand(E.HANDS[h])); return {why: await says(p, "#answer .why"), facts: await says(p, "#answer .facts"), verb: await says(p, "#answer .verb")}; };
      const amount = lee.toFixed(2).replace(".", "\\.");
      let x = await told(turned);
      ok(/all-in/i.test(x.verb) && new RegExp(`Your big blind is next hand, and a fold leaves this stack to pay it: ${amount}bb is counted for that; by this hand alone it would be a fold \\([\u2212-]0\\.\\d\\dbb\\)\\.`).test(x.why) && !/Close/.test(x.why),
         `a hand that moves in because of it says so, and what it would be by this hand alone (${E.HANDS[turned]}): ` + x.why);
      ok(new RegExp(`Of that, the blinds to come ?\\+${amount}`).test(x.facts), "... and the figures under the answer name it: " + x.facts);
      if (shots) await p.screenshot({path: path.join(shots, "six-phone-blinds-to-come.png"), fullPage: true});
      x = await told(plain);
      ok(/all-in/i.test(x.verb) && new RegExp(`${amount}bb is counted for that\\.`).test(x.why) && !/by this hand alone/.test(x.why), `a hand that moves in without it says only what was counted (${E.HANDS[plain]}): ` + x.why);
      x = await told(thin);
      ok(/all-in/i.test(x.verb) && /by this hand alone it would be a fold/.test(x.why) && /Close: the other play is nearly as good\./.test(x.why), `a hand that rests on less than half of it is marked close (${E.HANDS[thin]}): ` + x.why);
      x = await told(out);
      ok(/fold/i.test(x.verb) && new RegExp(`${amount}bb is counted for that, and it is not enough\\.`).test(x.why), `a fold says it was counted and is not enough (${E.HANDS[out]}): ` + x.why);
      /* an amount under half a hundredth is written to the thousandth: no play "loses 0.00bb" */
      {
        const tiny = pickHand((d) => Math.abs(d) < 0.005 && Math.abs(d) >= 0.0005);
        ok(tiny >= 0, "there is a hand at this table whose all-in is worth under half a hundredth of a big blind: " + (tiny < 0 ? "none" : E.HANDS[tiny]));
        if (tiny >= 0) {
          x = await told(tiny);
          const want3 = Math.abs(want.delta[tiny]).toFixed(3).replace(".", "\\.");
          ok(new RegExp(`(loses|gains) ${want3}bb of prize money`).test(x.why) && new RegExp(`An all-in is worth ?[+\u2212-]${want3}bb`).test(x.facts) && !/0\.00bb/.test(x.why + x.facts),
             `... and it is written to the thousandth (${E.HANDS[tiny]}): ` + x.why + " | " + x.facts);
        }
        /* under half a thousandth the thousandth is nothing too: the amount is said in words, and with its sign as 0.000 */
        const figs = await p.evaluate(() => [0.0004, -0.0004, 0.0006, 0.0049, 0.0051, 0.02, -0.25, 0].map((v) => window.MenloSix.fig(v) + " | " + window.MenloSix.signed(v)));
        ok(JSON.stringify(figs) === JSON.stringify(["less than 0.001 | +0.000bb", "less than 0.001 | &minus;0.000bb", "0.001 | +0.001bb", "0.005 | +0.005bb", "0.01 | +0.01bb", "0.02 | +0.02bb", "0.25 | &minus;0.25bb", "0.00 | +0.00bb"]),
           "an amount under half a thousandth of a big blind is said in words: " + figs.join("; "));
        const least = pickHand((d) => d !== 0 && Math.abs(d) < 0.0005);
        if (least >= 0) {
          x = await told(least);
          ok(/(loses|gains) less than 0\.001bb of prize money/.test(x.why) && /An all-in is worth ?[+\u2212-]0\.000bb/.test(x.facts) && !/0\.00bb/.test(x.why + x.facts),
             `... and on the page (${E.HANDS[least]}): ` + x.why + " | " + x.facts);
        } else console.log("  (no hand at this table is worth under half a thousandth of a big blind: the page's words for it were not seen)");
      }
      /* whoever the others are, the same is counted; fewer hands move in */
      await put(Object.assign({prof: ["unknown", "unknown", "unknown"]}, hand(E.HANDS[plain])));
      ok(Math.abs((await onPage()).lee - lee) < 1e-9, "against unknown players all of it is counted, as against solid ones");
      await put({prof: ["loose", "loose", "loose"]});
      st = await table(p);
      const vs = direct(st), nowVs = await onPage();
      ok(Math.abs(nowVs.lee - 0.2 * lee) < 1e-9 && JSON.stringify(nowVs.code) === JSON.stringify(Array.from(vs.code)) && vs.code.filter((c) => c === "ALLIN").length < want.code.filter((c) => c === "ALLIN").length,
         "against players who call a lot a fifth of it is counted, and fewer hands move in: " + nowVs.lee.toFixed(3));
      ok(new RegExp(`${(0.2 * lee).toFixed(2).replace(".", "\\.")}bb is counted for that`).test(await says(p, "#answer .why")), "... and the page says that figure: " + await says(p, "#answer .why"));
      await put({prof: ["std", "chips", "chips"]});
      ok((await onPage()).lee === 0 && !/big blind is next hand/.test(await says(p, "#answer .why")) && !/blinds to come/.test(await says(p, "#answer .facts")), "against players who play for chips nothing is counted: " + await says(p, "#answer .why"));
      await put({prof: ["std", "chips", "std"]});
      ok((await onPage()).lee === 0 && !/big blind is next hand/.test(await says(p, "#answer .why")), "one such player of two: nothing either");
      await put({prof: ["std", "loose", "std"]});
      ok(Math.abs((await onPage()).lee - 0.6 * lee) < 1e-9, "one player of two who calls a lot: six tenths of it");
      /* not in the other seats, not with a deeper stack, not against an all-in */
      await put({seat: 1, prof: ["std", "std", "std"]});
      ok((await onPage()).lee === 0 && !/big blind is next hand/.test(await says(p, "#answer .why")) && !/blinds to come/.test(await says(p, "#answer .facts")), "the small blind has nothing counted: " + await says(p, "#answer .why"));
      await put({seat: 0, stacks: [15, 15, 15]});
      ok((await onPage()).lee === 0 && !/big blind is next hand/.test(await says(p, "#answer .why")), "nor has a stack of 15 big blinds");
      await put({n: 4, seat: 1, stacks: [4, 4, 4, 4], prof: ["std", "std", "std", "std"], line: "allin", who: [0]});
      ok((await onPage()).lee === 0 && !/big blind is next hand/.test(await says(p, "#answer .why")), "nor has a call");
      await put({seat: 0, line: "open", who: []});
      st = await table(p);
      ok((await onPage()).lee > 0.1 && JSON.stringify((await onPage()).code) === JSON.stringify(Array.from(direct(st).code)), "the first seat of four has it, and the page's answers are the coach's");
      /* with four players the seat after it has something too, less: its big blind is two hands away */
      {
        const one = (await onPage()).lee;
        await put({seat: 1});
        st = await table(p);
        const two = direct(st), nowTwo = await onPage();
        ok(two.lee && two.lee.hands === 2 && Math.abs(nowTwo.lee - two.lee.bb) < 1e-9 && nowTwo.lee > 0.05 && nowTwo.lee < one,
           "the seat after it has less counted, for the big blind in two hands: " + nowTwo.lee.toFixed(3) + "bb against " + one.toFixed(3));
        ok(JSON.stringify(nowTwo.code) === JSON.stringify(Array.from(two.code)) && nowTwo.delta.every((d, h) => Math.abs(d - two.delta[h]) < 1e-9), "... and all 169 answers on the page are the coach's");
        let h2 = -1;
        for (let h = 0; h < 169 && h2 < 0; h++) if (two.delta[h] > 0 && two.delta[h] - two.lee.bb <= 0) h2 = h;
        ok(h2 >= 0, "a hand moves in there because of it: " + (h2 < 0 ? "none" : E.HANDS[h2]));
        if (h2 >= 0) {
          const y = await told(h2);
          ok(/all-in/i.test(y.verb) && new RegExp(`Your big blind is two hands away, and a fold leaves this stack to pay it: ${two.lee.bb.toFixed(2).replace(".", "\\.")}bb is counted for that; by this hand alone it would be a fold`).test(y.why),
             `... and the page says so (${E.HANDS[h2]}): ` + y.why);
        }
        await put({seat: 2});
        ok((await onPage()).lee === 0 && !/big blind is/.test(await says(p, "#answer .why")), "the small blind of four has nothing counted");
        await put({n: 6, seat: 2, stacks: [4, 4, 4, 4, 4, 4], prof: ["std", "std", "std", "std", "std", "std"]});
        ok((await onPage()).lee === 0, "nor a seat three hands from its big blind");
      }
      await put({n: 2, seat: 0, stacks: [4, 6], prof: ["std", "std"]});
      ok((await onPage()).lee === 0, "heads-up nothing is counted");
      ok(/The blinds to come: the solved game knows this hand only.*From the seat after it.*against players who call a lot a fifth of it is counted.*Against unknown players all of it is counted/.test(await p.evaluate(() => document.querySelector("#notes-box").textContent.replace(/\s+/g, " "))), "the notes say what is counted");
      await ctx.close();
    }
    /* the drill's spots */
    {
      const {ctx, p} = await room();
      const deal = async () => { await p.waitForSelector(".choice[data-say]", {timeout: 120000}); return table(p); };
      const options = () => p.$$eval(".choice[data-say]", (b) => b.map((e) => e.dataset.say));
      const wantOf = (x, code) => (code === "RAISE_CALL" ? "RAISE" : code === "ALLIN" && x.line === "allin" ? "CALL" : code);
      await p.click("#btn-drill");
      let x = await deal();
      ok(x.drill.what === "all" && (await p.$$eval(".drill .spots .chip", (b) => b.map((e) => e.innerText.trim() + (e.classList.contains("on") ? "*" : "")))).join(" | ") === "All* | An all-in | A raise | Near the money | Small blind, heads-up",
         "the drill offers its spots, all of them to begin with: " + (await says(p, ".drill .spots")));
      /* an answer under All, so that it has a score of its own */
      await p.click(`.choice[data-say="${wantOf(x, direct(x).code[x.drill.hand])}"]`); await p.waitForSelector("#answer .slab");
      /* an all-in in front */
      await p.click('.drill [data-spots="calls"]');
      for (let round = 0; round < 4; round++) {
        x = await deal();
        ok(x.drill.what === "calls" && x.line === "allin" && x.seat >= 1 && x.who.length === 1 && x.who[0] < x.seat && x.drill.score.n === round, `an all-in in front (${round + 1}): ` + JSON.stringify([x.n, x.seat, x.line, x.who]));
        ok((await options()).join() === "CALL,FOLD", "... call or fold");
        const code = direct(x).code[x.drill.hand], want = wantOf(x, code);
        await p.click(`.choice[data-say="${round % 2 ? (want === "CALL" ? "FOLD" : "CALL") : want}"]`); await p.waitForSelector("#answer .slab");
        const y = await table(p);
        ok(y.drill.right === (round % 2 === 0) && y.drill.score.n === round + 1, "... and the coach's play is the right one: " + await says(p, ".drill .ask"));
        await p.click('button[data-act="deal"]');
      }
      /* a raise in front: three plays */
      await p.click('.drill [data-spots="raise"]');
      let priced = 0, calls = 0;
      for (let round = 0; round < 8; round++) {
        x = await deal();
        const from = x.who[0];
        ok(x.drill.what === "raise" && x.line === "raise" && x.who.length === 1 && from < x.seat && x.stacks[from] >= 6 && x.stacks[x.seat] >= 3 && x.size === (x.n > 2 && from === x.n - 2 ? 2.5 : 2),
           `a raise in front (${round + 1}): ` + JSON.stringify([x.n, x.seat, x.who, x.size, x.stacks]));
        ok((await options()).join() === "ALLIN,CALL,FOLD" && /raise to 2(\.5)?bb/.test(await says(p, ".drill")), "... all-in, call or fold, and the question names the raise");
        const truth = direct(x), code = truth.code[x.drill.hand], d = truth.delta[x.drill.hand], g = truth.gain[x.drill.hand];
        ok(!truth.close[x.drill.hand] && ["ALLIN", "CALL", "FOLD"].includes(code), "... with a hand that is no coin flip: " + E.HANDS[x.drill.hand] + " " + code);
        if (code === "CALL") calls++;
        /* say it right on even rounds, wrong on odd ones: the other of fold and all-in, or a fold for a call */
        const say = round % 2 === 0 ? code : code === "FOLD" ? "ALLIN" : "FOLD";
        await p.click(`.choice[data-say="${say}"]`); await p.waitForSelector("#answer .slab");
        const y = await table(p), verdict = await says(p, ".drill .ask");
        if (round % 2 === 0) ok(y.drill.right && /Right:/.test(verdict), "... the coach's play is right: " + verdict);
        else {
          const cost = code === "FOLD" ? Math.max(0, -d) : code === "CALL" ? g + Math.max(0, d) : Math.max(0, d);
          ok(!y.drill.right && /The play is/.test(verdict) && Math.abs(y.drill.cost - cost) < 1e-6 && (cost < 0.005 || verdict.includes(`That gives up ${cost.toFixed(2)}bb`)), `... a wrong play is told the play and what it gave up (${say} for ${code}, ${cost.toFixed(3)}bb): ` + verdict);
          priced++;
        }
        if (round === 0 && shots) await p.screenshot({path: path.join(shots, "six-phone-drill-raise.png"), fullPage: true});
        await p.click('button[data-act="deal"]');
      }
      /* a call where the page folds or moves in is wrong, and has no price */
      for (let tries = 0; tries < 12; tries++) {
        x = await deal();
        const code = direct(x).code[x.drill.hand];
        if (code === "CALL") { await p.click('.choice[data-say="CALL"]'); await p.waitForSelector("#answer .slab"); await p.click('button[data-act="deal"]'); continue; }
        await p.click('.choice[data-say="CALL"]'); await p.waitForSelector("#answer .slab");
        const y = await table(p), verdict = await says(p, ".drill .ask");
        ok(!y.drill.right && y.drill.cost === 0 && /The play is (fold|all-in): you said call\.$/.test(verdict), "a call where the page folds or moves in is told the play, without a price: " + verdict);
        await p.click('button[data-act="deal"]');
        break;
      }
      /* near the money: one more player out means a prize */
      await p.click('.drill [data-spots="money"]');
      const left = [];
      for (let round = 0; round < 6; round++) {
        x = await deal();
        left.push(x.n - Coach.GAMES[x.game].prizes.length);
        if (round === 0) ok(x.drill.score.n === 0 && x.drill.what === "money", "near the money has a score of its own");
        await p.click(`.drill [data-spots="money"]`);
      }
      ok(left.every((v) => v === 1), "near the money every spot has one player more than there are prizes: " + JSON.stringify(left));
      /* the small blind first in, and heads-up */
      await p.click('.drill [data-spots="blinds"]');
      const kinds = [];
      for (let round = 0; round < 8; round++) {
        x = await deal();
        kinds.push(x.n === 2 ? (x.seat === 0 ? x.line === "open" : x.line === "allin") : x.seat === x.n - 2 && x.line === "open");
        await p.click(`.drill [data-spots="blinds"]`);
      }
      ok(kinds.every(Boolean), "the small blind first in, or heads-up: " + JSON.stringify(kinds));
      /* each choice of spots keeps its score, beside the choice of players */
      await p.click('.drill [data-spots="all"]');
      x = await deal();
      ok(x.drill.what === "all" && x.drill.score.n === 1 && x.drill.scores["unknown:calls"].n === 4 && x.drill.scores["unknown:raise"].n >= 9 && x.drill.scores.unknown.n === 1,
         "each choice of spots keeps its own score: " + JSON.stringify(Object.keys(x.drill.scores).map((k) => [k, x.drill.scores[k].n])));
      await p.click('.drill [data-table="std"]');
      x = await deal();
      await p.click('.drill [data-spots="calls"]');
      x = await deal();
      ok(x.drill.table === "std" && x.drill.what === "calls" && x.drill.score.n === 0 && x.prof.every((k) => k === "std") && x.line === "allin", "... for each choice of players: " + JSON.stringify([x.drill.table, x.drill.what, x.drill.score.n]));
      /* a reload keeps the choice */
      await p.click(`.choice[data-say="FOLD"]`); await p.waitForSelector("#answer .slab");
      await p.reload(); await calm(p);
      x = await table(p);
      ok(!!x.drill && x.drill.what === "calls" && x.drill.table === "std" && /An all-in/.test(await says(p, ".drill .spots .chip.on")), "a reload keeps the drill's choice of spots");
      const sideways = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(sideways <= 0, `nothing sticks out of the phone's screen in the drill (${sideways}px)`);
      if (shots) await p.screenshot({path: path.join(shots, "six-phone-drill-spots.png"), fullPage: true});
      /* a narrow phone */
      await p.setViewportSize({width: 320, height: 640});
      await p.click('button[data-act="deal"]'); await deal();
      const narrow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(narrow <= 0, `... nor in a window 320 wide (${narrow}px)`);
      if (shots) await p.screenshot({path: path.join(shots, "six-320-drill-spots.png"), fullPage: true});
      await p.click("#btn-drill"); await calm(p);
      ok(!(await table(p)).drill, "leaving the drill");
      await ctx.close();
    }
  }
  await quickTab();

  /* ---------- the quick tab: the play read off tables made beforehand, set against the coach asked directly ---------- */
  async function quickTab() {
    const Quick = require(path.join(__dirname, "..", "guide", "six", "quick.js"));
    const room = async (viewport) => {
      const ctx = await browser.newContext({viewport: viewport || {width: 390, height: 844}});
      const p = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      await p.goto(page0);
      /* the table view is worked out only while it is the view */
      await p.waitForFunction(() => window.MenloSix && (document.querySelector("#quick .qin") || document.querySelector("#rules .rule") || window.MenloSix.settled()), null, {timeout: 120000});
      return {ctx, p};
    };
    const says = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, " ").trim() : ""; }, sel);
    const quick = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.quick())));
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    /* A choice of the tab by its own button.  Your stack is one of your stack's buttons; the seat an all-in or
       a raise came from is the seat's button under Before you (the seats that were in are tapped out first). */
    const name = async (p, k) => {
      const x = await quick(p);
      if (!(await p.$("#quick .qin .qwho")) || (x.who.length === 1 && x.who[0] === k)) return;      // only one seat can be meant, or it is named
      if (x.line === "raise" && x.who.length) await p.click(`#quick .qin .qwho [data-qwho="${x.who[0]}"]`);
      else for (const j of x.who) await p.click(`#quick .qin .qwho [data-qwho="${j}"]`);
      await p.click(`#quick .qin .qwho [data-qwho="${k}"]`);
    };
    const tap = (p, patch) => {
      const keys = Object.keys(patch);
      if (keys.length === 1 && keys[0] === "stack") return p.click(`#quick [data-qstack='{"t":"me","v":${patch.stack}}']`);
      if (keys.length === 1 && keys[0] === "from") return name(p, patch.from);
      return p.click(`#quick [data-q='${JSON.stringify(patch)}']`);
    };
    /* the chart, once the spot is answered (a spot the tables do not have is solved first) */
    const cells = async (p) => {
      await p.waitForFunction(() => window.MenloSix.quickSettled(), null, {timeout: 120000});
      return p.evaluate(() => Array.from(document.querySelectorAll("#quick .qgrid .cell")).map((c) => c.className.split(" ")[1]));
    };
    const CLS = {FOLD: "f", CHECK: "k", CALL: "c", LIMP: "c", RAISE: "r", RAISE_CALL: "rc", ALLIN: "j"}, VERBS = {FOLD: "fold", CHECK: "check", CALL: "call", RAISE: "raise", RAISE_CALL: "raise", ALLIN: "all-in"};
    /* The coach asked directly about the table the tab's choices describe.  The table is worked out here from
       the choices, not by the page's code.  One stack for the table: every player has it, and whoever was
       said to have more chips has twice as many (the nearest stack the page can have).  Each stack said: your
       stack; a player's own stack where it was said; every other player's where that was; otherwise yours.
       Then who is in the pot, a raise that commits the raiser (two fifths of his chips or more), what your own
       first raise was to.  A spot written here names one seat, as "from". */
    const LADDER = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 30, 35, 40, 50, 60];
    const twice = (v) => LADDER.reduce((a, t) => (Math.abs(t - 2 * v) < Math.abs(a - 2 * v) - 1e-9 ? t : a), LADDER[0]);
    const tableOf = (x) => {
      const said = x.rest != null || Object.keys(x.their || {}).length > 0;
      return Array.from({length: x.n}, (_, k) => (said ? (k === x.seat ? x.stack : x.their[k] != null ? x.their[k] : x.rest != null ? x.rest : x.stack)
                                                       : x.cover === (k === x.seat ? "me" : "they") ? twice(x.stack) : x.stack));
    };
    const coach = (x) => {
      const kind = x.n === 2 || x.kind === "std" ? null : Coach.PROFILES[x.kind === "loose" ? "loose" : "unknown"];
      const stacks = tableOf(x);
      const who = Array.isArray(x.who) ? x.who.slice() : x.from == null ? [] : [x.from], sorted = who.slice().sort((a, b) => a - b), size = x.size || Quick.raiseTo;
      let behind = 0;
      for (let k = x.seat + 1; k < x.n; k++) behind = Math.max(behind, stacks[k]);
      const deep = Math.min(stacks[x.seat], behind) >= 25, own = x.n > 2 && x.seat === x.n - 2 ? (deep ? 3 : 2.5) : deep ? 2.2 : 2;
      const ask = x.line === "open" ? {line: "open"}
        : x.line === "allin" ? {line: "allin", from: sorted}
        : x.line === "raise" ? (size >= 0.4 * stacks[who[0]] ? {line: "allin", from: sorted} : {line: "raise", from: who, size})
        : x.line === "limp" ? {line: "limp", limpers: sorted}
        : {line: "re_allin", from: sorted, size: own};
      const a = C.table({stacks, prizes: Coach.GAMES[x.game].prizes, profiles: Array.from({length: x.n}, (_, j) => (j === x.seat ? null : kind))}).ask(Object.assign({hero: x.seat}, ask));
      while (!a.step(1000)) { /* until it is solved */ }
      return a.answer();
    };
    /* a spot set through the tab's own buttons, in the order a tap leaves the later choices alone */
    const set = async (p, x) => {
      await tap(p, {game: x.game}); await tap(p, {n: x.n});
      if (x.n > 2) await tap(p, {kind: x.kind});
      await tap(p, {stack: x.stack}); await tap(p, {seat: x.seat});
      if (x.seat > 0 && x.seat < x.n - 1 || x.line === "raise") await tap(p, {line: x.line});
      if (x.line !== "open") await name(p, x.from);
    };

    /* the tabs, and what the quick tab leaves alone */
    {
      const {ctx, p} = await room();
      ok(/table/i.test(await says(p, "#tabs .tab.on b")) && await p.isVisible("#inputs") && !(await p.isVisible("#quick")), "the page opens on the table view, and has its tabs: " + await says(p, "#tabs"));
      const kept = () => p.evaluate(() => ["menlo.six.v2", "menlo.six.game.v1", "menlo.six.games.v1"].map((k) => localStorage.getItem(k)));
      await p.click('button[data-rank="0"]'); await p.click('button[data-rank="5"]');
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      const slabWas = await says(p, "#answer .slab"), before = await kept();
      await p.click('[data-tab="quick"]');
      ok(await p.isVisible("#quick .qin") && !(await p.isVisible("#inputs")) && !(await p.isVisible("#answer")) && !(await p.isVisible("#btn-drill")) && /quick/i.test(await says(p, "#tabs .tab.on b")),
         "a tap on Quick shows the quick tab and puts the table view out of sight");
      ok(/page \d+/.test(await says(p, "#guide > p.foot")) && await p.isVisible("#btn-next") && await p.isVisible("#btn-reset"), "the foot and the bar's two buttons stay: " + await says(p, "#guide > p.foot"));
      let x = await quick(p);
      ok(x.on && x.n === 6 && x.seat === 3 && x.stack === 15 && x.fresh === true && x.game === "x4" && x.line === "open" && x.kind === "unknown" && x.r1 === null, "it starts on the button of six with the 15bb an x4 game starts with, nobody in, an unknown table: " + JSON.stringify(x));
      ok(/BTN of 6 . 15bb . nobody in/.test(await says(p, "#quick .qans .spot")) && /\d+% of hands play/i.test(await says(p, "#quick .qans .row")), "with no cards it says how many hands play: " + await says(p, "#quick .qans"));
      /* the wheel's own stack: while no stack was said, at a table of six, the stack follows the wheel */
      {
        const mine = async () => { const q = await quick(p); return [q.game, q.stack, q.fresh]; };
        const starts = [];
        for (const g of ["x6", "x8", "x10", "x20", "x100", "x4"]) { await tap(p, {game: g}); starts.push((await mine()).join(" ")); }
        ok(JSON.stringify(starts) === JSON.stringify(["x6 15 true", "x8 25 true", "x10 25 true", "x20 25 true", "x100 40 true", "x4 15 true"]), "choosing a wheel sets the stack that wheel starts with: " + starts.join(", "));
        ok(/x4 starts with 15bb each/.test(await p.evaluate(() => Array.from(document.querySelectorAll("#quick .field .subhint")).map((e) => e.textContent.replace(/\s+/g, " ")).join(" | "))), "... and the line under the stack says so");
        await tap(p, {game: "x8"});
        ok(/BTN of 6 . 25bb . nobody in/.test(await says(p, "#quick .qans .spot")), "an x8 game on the button with its 25bb: " + await says(p, "#quick .qans .spot"));
        await tap(p, {stack: 12});
        await tap(p, {game: "x10"});
        ok(JSON.stringify(await mine()) === JSON.stringify(["x10", 12, false]) && !/starts with/.test(await p.evaluate(() => Array.from(document.querySelectorAll("#quick .field .subhint")).map((e) => e.textContent).join(" | "))),
           "a stack that was said stays when the wheel changes, and the line under it no longer names a start: " + JSON.stringify(await mine()));
        await p.click("#btn-reset");
        ok(JSON.stringify(await mine()) === JSON.stringify(["x4", 15, true]), "Reset: the x4 start again: " + JSON.stringify(await mine()));
        /* the others' stack said: the table is no start of a game */
        await p.click('#quick [data-qact="each"]');
        await p.click('#quick .qwhose [data-qpad="rest"]');
        await p.click(`#quick [data-qstack='{"t":"rest","v":8}']`);
        await tap(p, {game: "x8"});
        ok(JSON.stringify(await mine()) === JSON.stringify(["x8", 15, false]), "with the others' stack said the wheel changes no stack: " + JSON.stringify(await mine()));
        await p.click("#btn-reset");
        /* a player fewer: the game has gone on */
        await tap(p, {n: 5});
        await tap(p, {game: "x8"});
        ok(JSON.stringify(await mine()) === JSON.stringify(["x8", 15, false]), "with five players the wheel changes no stack either: " + JSON.stringify(await mine()));
        await p.click("#btn-reset");
        /* a spot kept by the page before, which had no word for it: its first 10bb with nothing else said follows
           the wheel once; a stack that was said, or a table of which more was said, stays */
        const kept = async (o) => { await p.evaluate((v) => localStorage.setItem("menlo.six.quick.v1", JSON.stringify(v)), o); await p.reload(); await p.waitForSelector("#quick .qans"); return mine(); };
        const before = {on: true, rules: false, game: "x6", n: 6, seat: 3, stack: 10, line: "open", from: null, who: [], their: {}, rest: null, size: 2, pad: null, kind: "unknown", r1: null, r2: null, suited: false, mark: "6|3|open||10"};
        const once = await kept(before), said = await kept(Object.assign({}, before, {stack: 8, mark: "6|3|open||8"})), more = await kept(Object.assign({}, before, {their: {1: 6}})),
              big = await kept(Object.assign({}, before, {game: "x20"})), fewer = await kept(Object.assign({}, before, {n: 4, seat: 1, mark: "4|1|open||10"}));
        ok(JSON.stringify([once, said, more, big, fewer]) === JSON.stringify([["x6", 15, true], ["x6", 8, false], ["x6", 10, false], ["x20", 25, true], ["x6", 10, false]]),
           "a spot kept by the page before: its first 10bb follows the wheel once, a stack that was said stays: " + JSON.stringify([once, said, more, big, fewer]));
        const again = await kept(JSON.parse(await p.evaluate(() => { const q = window.MenloSix.quick(); return JSON.stringify(Object.assign({}, q, {stack: 10, fresh: false, mark: [q.n, q.seat, q.line, "", 10].join("|")})); })));
        ok(JSON.stringify(again.slice(1)) === JSON.stringify([10, false]), "... and 10bb said on this page stays 10bb: " + JSON.stringify(again));
        await p.evaluate(() => localStorage.removeItem("menlo.six.quick.v1")); await p.reload(); await p.waitForSelector("#tabs .tab");
        await p.click('[data-tab="quick"]'); await p.waitForSelector("#quick .qans");
        x = await quick(p);
        ok(x.stack === 15 && x.fresh === true, "with nothing kept the tab starts fresh again");
      }
      /* the cards: two ranks, suited or not, by the buttons and by the keys */
      await p.click('#quick [data-qrank="1"]'); await p.click('#quick [data-qrank="6"]');
      x = await quick(p);
      ok(x.r1 === 1 && x.r2 === 6 && !x.suited && /^K8o/.test(await says(p, "#quick .qans .spot")), "two ranks are a hand: " + await says(p, "#quick .qans .spot"));
      await tap(p, {suited: true});
      ok(/^K8s/.test(await says(p, "#quick .qans .spot")) && (await p.$$("#quick .qgrid .cell.me")).length === 1, "suited: " + await says(p, "#quick .qans .spot"));
      await p.keyboard.press("Backspace");
      ok((await quick(p)).r1 === null, "Backspace clears the cards");
      await p.keyboard.press("a"); await p.keyboard.press("5"); await p.keyboard.press("s");
      ok(/^A5s/.test(await says(p, "#quick .qans .spot")), "the keys: " + await says(p, "#quick .qans .spot"));
      await p.click('#quick [data-qhand="14"]');
      ok(/^KK/.test(await says(p, "#quick .qans .spot")) && /all-in|raise/i.test(await says(p, "#quick .qans .verb")), "a tap on a hand of the chart: " + await says(p, "#quick .qans"));
      /* next hand: the seat moves on, the cards go */
      ok(/CO/.test(await says(p, "#btn-next")), "the bar says where Next hand goes: " + await says(p, "#btn-next"));
      await p.click("#btn-next");
      x = await quick(p);
      ok(x.seat === 2 && x.r1 === null && x.line === "open", "Next hand moves the seat on and clears the cards: " + JSON.stringify(x));
      await p.keyboard.press("n"); await p.keyboard.press("n"); await p.keyboard.press("n");
      x = await quick(p);
      ok(x.seat === 5 && x.line === "allin" && x.from === null && /who moved all-in/i.test(await says(p, "#quick .qans .verb")), "the key N too, round to the big blind, where somebody is always in: " + JSON.stringify(x));
      ok((await p.$$("#quick .qgrid .cell")).length === 0 && (await p.$$("#quick .qans .whom .chip")).length === 5, "... and while nobody is named there is no chart, only the question with the five seats");
      await p.click('#quick .qans [data-qwho="4"]');
      ok((await cells(p)).length === 169 && /SB all-in/.test(await says(p, "#quick .qans .spot")), "a tap on the seat answers it: " + await says(p, "#quick .qans .spot"));
      /* fewer players: the seats keep their names */
      await tap(p, {seat: 3});
      await tap(p, {n: 4});
      x = await quick(p);
      ok(x.n === 4 && x.seat === 1 && /BTN of 4/.test(await says(p, "#quick .qans .spot")), "two players fewer: the button is still the button: " + JSON.stringify(x));
      await tap(p, {n: 2});
      x = await quick(p);
      ok(x.n === 2 && x.seat === 0 && /SB of 2/.test(await says(p, "#quick .qans .spot")) && !(await p.$("#quick .qkinds")) && /heads-up/.test(await says(p, "#quick .qans .spot")),
         "heads-up the button is the small blind, and no kind of table is asked: " + await says(p, "#quick .qans .spot"));
      /* nothing of the table view was touched: not its choices, not its record */
      ok(JSON.stringify(await kept()) === JSON.stringify(before), "the quick tab writes nothing of the table view's");
      ok(!!(await p.evaluate(() => localStorage.getItem("menlo.six.quick.v1"))), "... and keeps its own choices under a name of its own");
      await p.reload();
      await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
      x = await quick(p);
      ok(x.on && x.n === 2 && x.seat === 0 && await p.isVisible("#quick .qin") && !(await p.isVisible("#inputs")), "a reload comes back to the quick tab as it was: " + JSON.stringify(x));
      await p.click('[data-tab="full"]');
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      ok(await p.isVisible("#inputs") && !(await p.isVisible("#quick")) && await p.isVisible("#btn-drill") && (await says(p, "#answer .slab")) === slabWas, "back at the table view its hand and its answer are as they were: " + await says(p, "#answer .slab .spot"));
      ok(/Next hand|Next/.test(await says(p, "#btn-next")) && (await p.evaluate(() => document.getElementById("btn-next").dataset.act)) === "next" && (await p.evaluate(() => document.getElementById("btn-reset").dataset.qact)) === undefined,
         "... and the bar's buttons are the table view's again");
      /* a game that is being recorded is not the quick tab's business */
      await p.click('[data-rec="start"]');
      await p.waitForTimeout(450);
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      const game = await kept();
      await p.click('[data-tab="quick"]');
      await p.click('#quick [data-qrank="0"]'); await p.click('#quick [data-qrank="0"]'); await p.click("#btn-next"); await p.keyboard.press("n"); await tap(p, {stack: 5}); await p.click("#btn-reset");
      const after = await kept(), rec = await p.evaluate(() => { const r = window.MenloSix.record(); return {on: !!r.cur, hands: r.cur ? r.cur.hands.length : -1}; });
      ok(JSON.stringify(after) === JSON.stringify(game) && rec.on && rec.hands === 0, "taps in the quick tab while a game is recorded put no hand away and change nothing of the record: " + JSON.stringify(rec));
      x = await quick(p);
      ok(x.on && x.n === 6 && x.seat === 3 && x.stack === 15 && x.fresh === true && x.r1 === null, "Reset in the quick tab puts its own choices back, and stays there: " + JSON.stringify(x));
      /* The page open in a second window, where the game ends while this window is in the quick tab.  The line
         under the bar is out of sight here and is not drawn, so it still holds its words; back at the table
         view it is drawn again, and says nothing of a game that is over.  (Random taps in two windows met the
         old words and took them for the page's.) */
      const second = await ctx.newPage();
      second.on("pageerror", (e) => errors.push(e.message));
      await second.goto(page0);
      await second.waitForFunction(() => window.MenloSix && window.MenloSix.record().cur && document.querySelector("#quick .qin"), null, {timeout: 120000});
      await second.click('[data-tab="full"]');
      await second.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      const strip2 = await says(second, "#rec");
      await second.click("#btn-drill"); await second.click('#rec [data-rec="place:1"]');
      await p.waitForFunction(() => !window.MenloSix.record().cur, null, {timeout: 20000});
      x = await quick(p);
      ok(/^Recording hand 1 /.test(strip2) && x.on && !(await p.isVisible("#rec")) && await p.isVisible("#quick .qin"),
         "a game that ends in another window leaves this one in the quick tab, with no line of a game in sight: the other window said " + strip2.slice(0, 40));
      await p.click('[data-tab="full"]');
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      const strip1 = await says(p, "#rec"), kept1 = await p.evaluate(() => { const r = window.MenloSix.record(); return {cur: !!r.cur, games: r.games.length, place: r.games.length ? r.games[r.games.length - 1].place : null}; });
      ok(!/Recording hand|How did the game end/i.test(strip1) && !kept1.cur && kept1.games === 1, "... and back at the table view the line is the page's again: no game is being recorded, and the game is kept (" + JSON.stringify(kept1) + "): " + strip1.slice(0, 60));
      await second.close();
      await ctx.close();
    }

    /* spots through the buttons: all 169 hands against the coach asked directly, the words against the chart */
    {
      const {ctx, p} = await room({width: 1280, height: 900});
      await p.click('[data-tab="quick"]');
      const SPOTS = [
        {game: "x4", kind: "unknown", n: 6, seat: 3, line: "open", from: null, stack: 10},
        {game: "x4", kind: "std", n: 3, seat: 0, line: "open", from: null, stack: 5},
        {game: "x6", kind: "unknown", n: 4, seat: 2, line: "open", from: null, stack: 8},
        {game: "x8", kind: "std", n: 5, seat: 1, line: "open", from: null, stack: 15},
        {game: "x10", kind: "unknown", n: 4, seat: 3, line: "allin", from: 1, stack: 6},
        {game: "x20", kind: "std", n: 6, seat: 5, line: "allin", from: 0, stack: 12},
        {game: "x6", kind: "std", n: 3, seat: 2, line: "allin", from: 1, stack: 10},
        {game: "x4", kind: "unknown", n: 5, seat: 4, line: "raise", from: 2, stack: 20},
        {game: "x6", kind: "unknown", n: 6, seat: 3, line: "raise", from: 1, stack: 12},
        {game: "x4", kind: "unknown", n: 3, seat: 2, line: "raise", from: 0, stack: 3},
        {game: "x4", kind: "unknown", n: 2, seat: 0, line: "open", from: null, stack: 10},
        {game: "x20", kind: "std", n: 2, seat: 1, line: "allin", from: 0, stack: 8},
        {game: "x100", kind: "std", n: 4, seat: 0, line: "open", from: null, stack: 6},
        {game: "x6", kind: "unknown", n: 2, seat: 1, line: "raise", from: 0, stack: 15},
        {game: "x8", kind: "unknown", n: 4, seat: 1, line: "allin", from: 0, stack: 4},
        {game: "x4", kind: "loose", n: 3, seat: 0, line: "open", from: null, stack: 10},
        {game: "x6", kind: "loose", n: 5, seat: 4, line: "allin", from: 2, stack: 8},
        {game: "x4", kind: "loose", n: 6, seat: 4, line: "raise", from: 3, stack: 12},
      ];
      for (const spot of SPOTS) {
        await set(p, spot);
        const x = await quick(p), name = `${spot.game} ${spot.kind} ${spot.n} players, seat ${spot.seat}, ${spot.line}${spot.from === null ? "" : " from " + spot.from}, ${spot.stack}bb`;
        const fits = ["game", "n", "seat", "line", "from", "stack"].every((k) => x[k] === spot[k]) && (spot.n === 2 || x.kind === spot.kind);
        ok(fits, `${name}: the buttons set the spot: ${JSON.stringify(x)}`);
        if (!fits) continue;
        const want = coach(spot), got = await cells(p);
        let differ = 0;
        for (let h = 0; h < 169; h++) if (got[h] !== CLS[want.code[h]]) differ++;
        ok(got.length === 169 && differ === 0, `${name}: the chart and the coach asked directly differ on ${differ} hands`);
        /* the range in words is the chart: every list read back by the coach's own reader of ranges */
        const lists = await p.evaluate(() => Array.from(document.querySelectorAll("#quick .qwords")).map((e) => [e.querySelector("b") ? e.querySelector("b").innerText : "", e.innerText.replace(/\s+/g, " ").trim()]));
        let wrong = 0, read = 0;
        for (const [label, text] of lists) {
          if (!label) continue;
          const cls = /^All-in/i.test(label) ? "j" : /call an all-in$/i.test(label) ? "rc" : /^Raise/i.test(label) ? "r" : /^Call/i.test(label) ? "c" : "k", words = text.slice(label.length).trim();
          const range = /any two cards/.test(words) ? new Float64Array(169).fill(1) : C.parseRange(words);
          for (let h = 0; h < 169; h++) if ((range[h] > 0) !== (got[h] === cls)) wrong++;
          read++;
        }
        const played = got.filter((c) => c !== "f").length;
        ok(wrong === 0 && (read > 0) === (played > 0), `${name}: the hands in words are the hands of the chart (${read} lists, ${wrong} hands off): ${lists.map((l) => l[1]).join(" | ").slice(0, 160)}`);
        /* the legend's shares are those of the chart */
        const legend = await says(p, "#quick .qgrid .legend"), share = (cls) => got.reduce((a, c, h) => a + (c === cls ? (h % 14 === 0 ? 6 : Math.floor(h / 13) < h % 13 ? 4 : 12) : 0), 0) / 1326;
        const fold = /Fold (\d+)%/.exec(legend);
        ok((fold ? +fold[1] : 0) === Math.round(100 * share("f")), `${name}: the legend's fold share is the chart's: ${legend}`);
        /* one hand of it: the answer says the chart's play, and the hand's play at every stack is the tables' */
        const h = [H.A8o, H.KTs, H["77"], H.Q5s, H.T9o][SPOTS.indexOf(spot) % 5];
        await p.click(`#quick [data-qhand="${h}"]`);
        const verb = (await says(p, "#quick .qans .verb")).toLowerCase();
        ok(verb === VERBS[want.code[h]], `${name}, ${E.HANDS[h]}: the answer is the chart's play: ${verb}, the coach ${want.code[h]}`);
        const why = await says(p, "#quick .qans .why"), solved = await p.evaluate(() => !!window.MenloSix.quickAnswer().out);
        ok(solved ? new RegExp(`^${VERBS[want.code[h]]}\\b`, "i").test(why) : new RegExp(`${E.HANDS[h]} here: .*\\b${VERBS[want.code[h]]}\\b`).test(why),
           `${name}, ${E.HANDS[h]}: the line under it names that play (${solved ? "solved in the page" : "read off the tables"}): ${why}`);
        ok(solved === (spot.game === "x100"), `${name}: ${spot.game === "x100" ? "a wheel that pays four places has no tables of its own, and is solved" : "the tables have it"}`);
        await p.click('#quick [data-qact="clear"]');
      }
      /* a raise of two fifths of the raiser's chips or more is his all-in: the same chart, and the tab says so */
      for (const stack of [3, 5]) {
        await set(p, {game: "x4", kind: "unknown", n: 3, seat: 2, line: "raise", from: 0, stack});
        const asRaise = await cells(p), note = await says(p, "#quick .qin");
        await tap(p, {line: "allin"}); await name(p, 0);
        ok(JSON.stringify(await cells(p)) === JSON.stringify(asRaise) && /A raise to 2bb is two fifths of BTN's chips or more: read as an all-in/.test(note), `a raise to 2bb by a stack of ${stack}bb is read as his all-in, and the tab says so`);
      }
      await set(p, {game: "x4", kind: "unknown", n: 3, seat: 2, line: "raise", from: 0, stack: 6});
      ok(!/read as an all-in/.test(await says(p, "#quick .qin")), "with 6bb it is a raise");
      /* heads-up there is one chart for every wheel */
      await set(p, {game: "x4", kind: "unknown", n: 2, seat: 0, line: "open", from: null, stack: 8});
      const hu = await cells(p);
      await tap(p, {game: "x6"});
      const hu6 = await cells(p);
      await tap(p, {game: "x20"});
      ok(JSON.stringify(hu6) === JSON.stringify(hu) && JSON.stringify(await cells(p)) === JSON.stringify(hu) && /heads-up it changes nothing/.test(await says(p, "#quick .field.game .hint")), "heads-up the wheel changes nothing, and the tab says so");
      /* the table of widths: the spot is marked, a number is a spot */
      await set(p, {game: "x6", kind: "std", n: 5, seat: 2, line: "open", from: null, stack: 8});
      const got = await cells(p), mark = await says(p, "#quick .qm .me");
      const pctPlayed = Math.round(100 * got.reduce((a, c, h) => a + (c !== "f" ? (h % 14 === 0 ? 6 : Math.floor(h / 13) < h % 13 ? 4 : 12) : 0), 0) / 1326);
      ok(+mark === pctPlayed && (await p.$$("#quick .qm tbody tr")).length === 4 && (await p.$$("#quick .qm thead th")).length === 11, `the table of widths marks the spot with its share (${mark}, the chart ${pctPlayed}) and has a row a seat that can be first in`);
      await p.click("#quick .qm tbody tr:nth-child(4) td:nth-child(4) button");
      let x = await quick(p);
      ok(x.seat === 3 && x.stack === 4 && x.line === "open" && /SB of 5 . 4bb/.test(await says(p, "#quick .qans .spot")), "a tap on a number sets its seat and stack: " + JSON.stringify(x));
      await tap(p, {seat: 4}); await tap(p, {line: "allin"}); await p.click('#quick .qans [data-qwho="1"]');
      ok((await p.$$("#quick .qm tbody tr")).length === 4 && /how wide a call, by who moved all-in/i.test(await says(p, "#quick .qmat .eyebrow")), "against an all-in the rows are the seats it can come from: " + await says(p, "#quick .qmat .eyebrow"));
      await p.click("#quick .qm tbody tr:nth-child(4) td:nth-child(9) button");
      x = await quick(p);
      ok(x.from === 3 && x.stack === 12 && x.seat === 4 && x.line === "allin", "... and a number there names the seat it came from: " + JSON.stringify(x));
      /* a wheel that pays four places has no tables of its own: the spot is solved for its prizes, and the
         table of widths says how it reads them */
      await tap(p, {game: "x100"});
      {
        const x100 = await quick(p), want = coach(x100), got100 = await cells(p);
        let differ = 0;
        for (let h = 0; h < 169; h++) if (got100[h] !== CLS[want.code[h]]) differ++;
        ok(differ === 0 && await p.evaluate(() => !!window.MenloSix.quickAnswer().out) && /A wheel that pays four places is read here as x20/.test(await says(p, "#quick .qmat")),
           `x100 is solved for its own four prizes (${differ} of 169 off), and the table of widths says that it reads it as x20`);
      }
      /* the third rule of thumb says whose hands they are: the big blind's and any other seat's, with 10bb and with 15 */
      const callers = [[5, 10, "77+, ATs+, AJo+"], [3, 10, "99+, AQs+, AQo+"], [4, 10, "88+, AJs+, AQo+"], [5, 15, "99+, AQs+, AQo+"], [1, 15, "TT+, AKs, AKo"], [2, 15, "TT+, AKs, AKo"], [3, 15, "TT+, AKs, AKo"], [4, 15, "TT+, AQs+, AKo"]].map(([seat, stack, hands]) => {
        const o = coach({game: "x4", kind: "unknown", n: 6, seat, line: "allin", from: 0, stack}), range = C.parseRange(hands);
        let d = 0;
        for (let h = 0; h < 169; h++) if ((range[h] > 0) !== (o.code[h] !== "FOLD")) d++;
        return d;
      });
      /* ... and before the button a touch less than on it */
      const less = [1, 2].map((seat) => { const o = coach({game: "x4", kind: "unknown", n: 6, seat, line: "allin", from: 0, stack: 10}), b = coach({game: "x4", kind: "unknown", n: 6, seat: 3, line: "allin", from: 0, stack: 10});
        let inside = true, fewer = 0;
        for (let h = 0; h < 169; h++) { if (o.code[h] !== "FOLD" && b.code[h] === "FOLD") inside = false; if (o.code[h] === "FOLD" && b.code[h] !== "FOLD") fewer++; }
        return inside && fewer >= 1 && fewer <= 3; });
      const thumb = await says(p, "#quick .qrules");
      ok(/with the stack in play alone the chart gave up 4\.0% of a buy-in a game, with one word for who has more chips 2\.3%/.test(thumb) && /Under the stack, tap who has more chips/.test(thumb) && (await p.$$("#quick .qrules li")).length === 7
         && thumb.includes("with 10 big blinds: in the big blind sevens or better and ace-jack or better; on the button nines or better and ace-queen or better, in the seats before it a touch less; in the small blind eights and ace-jack suited as well. With 15: nines and ace-queen in the big blind, tens and ace-king before the blinds, and ace-queen suited as well in the small blind")
         && thumb.includes("Against two all-ins: jacks or better, and in the blinds tens and ace-king suited as well; ace-jack folds") && thumb.includes("queen-jack offsuit goes in only from the small blind against the button's raise") && less.every(Boolean)
         && callers.every((d) => d === 0),
         "the rules of thumb are there, with what the tab was measured against; the third says whose calls they are, seat by seat, and they are the coach's (hands that differ: " + callers.join(", ") + "; before the button a touch less: " + less.join(", ") + ")");
      if (shots) await p.screenshot({path: path.join(shots, "six-quick-desk.png"), fullPage: true});
      await ctx.close();
    }

    /* a phone: nothing sticks out, and the answer stays under the bar while the choices are tapped */
    for (const width of [390, 320]) {
      const {ctx, p} = await room({width, height: width === 390 ? 844 : 640});
      await p.click('[data-tab="quick"]');
      await set(p, {game: "x4", kind: "std", n: 4, seat: 1, line: "open", from: null, stack: 6});
      await p.click('#quick [data-qrank="3"]'); await p.click('#quick [data-qrank="5"]');
      const sideways = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(sideways <= 0, `nothing sticks out of a window ${width} wide in the quick tab (${sideways}px)`);
      await p.evaluate(() => window.scrollTo(0, 700));
      await p.waitForTimeout(150);
      const box = await p.evaluate(() => { const r = document.querySelector("#quick .qans").getBoundingClientRect(), bar = document.getElementById("top").getBoundingClientRect(); return {top: r.top, bar: bar.bottom, y: window.scrollY}; });
      ok(box.y > 300 && Math.abs(box.top - box.bar) <= 2, `scrolled down, the answer stays under the bar (${JSON.stringify(box)})`);
      if (shots) await p.screenshot({path: path.join(shots, `six-quick-${width}.png`), fullPage: true});
      /* The big blind of six, asked who moved all-in: five seats to tap, and a table of widths that has "100" in it.
         The seats stay in one row, nothing is cut, the names have a column of their own (a table of fixed layout
         takes its columns from its first row, the head) and the numbers sit in the middle of theirs. */
      await p.evaluate(() => window.scrollTo(0, 0));
      await tap(p, {n: 6}); await tap(p, {kind: "unknown"}); await tap(p, {stack: 10}); await tap(p, {seat: 5});
      const fit = (root) => p.evaluate((sel) => {
        const cut = [], middle = (el) => { const r = document.createRange(); r.selectNodeContents(el); const t = r.getBoundingClientRect(), c = el.getBoundingClientRect(); return (t.left + t.right) / 2 - (c.left + c.right) / 2; };
        for (const el of document.querySelectorAll(`${sel} .qm th, ${sel} .qm td button, ${sel} .whom .chip`)) if (el.scrollWidth > el.clientWidth) cut.push((el.textContent || "").trim());
        return {cut, cols: Array.from(document.querySelectorAll(`${sel} .qm thead th`)).map((th) => Math.round(th.getBoundingClientRect().width)),
                seats: Array.from(document.querySelectorAll(`${sel} .whom .chip`)).map((c) => Math.round(c.getBoundingClientRect().top)),
                texts: Array.from(document.querySelectorAll(`${sel} .qm td button`)).map((b) => b.textContent.trim()),
                off: Math.max(0, ...Array.from(document.querySelectorAll(`${sel} .qm td button`)).map((b) => Math.abs(middle(b))))};
      }, root);
      const f = await fit("#quick");
      ok(/who moved all-in/i.test(await says(p, "#quick .qans .verb")) && f.seats.length === 5 && new Set(f.seats).size === 1, `in a window ${width} wide the five seats of "Who moved all-in?" stay in one row (${f.seats.join(", ")})`);
      ok(f.texts.includes("100") && f.texts.length === 50 && f.cut.length === 0, `... and nothing in the table of widths is cut, "100" and the seats' names among it (cut: ${f.cut.join(", ") || "nothing"})`);
      ok(f.cols.length === 11 && f.cols[0] >= f.cols[1] + 6 && f.off <= 1, `... the names have a column of their own, and a number sits in the middle of its cell (${f.cols[0]} and ${f.cols[1]}px, ${f.off.toFixed(1)}px off)`);
      /* the table view asks with the same seats: they stay in one row there too */
      await p.click('[data-tab="full"]');
      await p.evaluate(() => window.MenloSix.set({seat: 5, line: "allin", who: [4], named: null}));
      await p.waitForFunction(() => window.MenloSix.asks(), null, {timeout: 20000});
      const t = await fit("#answer");
      ok(t.seats.length === 5 && new Set(t.seats).size === 1 && t.cut.length === 0, `... and so do the five seats of the table view's question (${t.seats.join(", ")}; cut: ${t.cut.join(", ") || "nothing"})`);
      await ctx.close();
    }

    /* who is in the pot, and the stacks: a spot the tables do not have is solved in the page, and its chart is
       the coach's answer for the table the taps describe */
    {
      const {ctx, p} = await room({width: 1280, height: 900});
      await p.click('[data-tab="quick"]');
      const ready = () => p.waitForFunction(() => window.MenloSix.quickSettled(), null, {timeout: 120000});
      const how = () => p.evaluate(() => { const a = window.MenloSix.quickAnswer(); return a.out ? "solved" : a.codes ? "table" : a.asking ? "asking" : a.none ? "none" : "working"; });
      /* another player's stack is said in the row of the others, which is asked for ("Say each stack instead") */
      const each = async () => { if (!(await quick(p)).more) await p.click('#quick [data-qact="each"]'); };
      const pad = async (k) => { if (k === "me") return; await each(); if ((await quick(p)).pad !== k) await p.click(`#quick .qwhose [data-qpad="${k}"]`); };
      const stack = async (k, v) => { await pad(k); await p.click(`#quick [data-qstack='{"t":${JSON.stringify(k)},"v":${v === null ? "null" : v}}']`); };
      const step = async (k, by) => { await pad(k); await p.click(`#quick [data-qstep='{"t":${JSON.stringify(k)},"by":${by}}']`); };
      const who = (k) => p.click(`#quick .qin .qwho [data-qwho="${k}"]`);
      const agrees = async (what, by) => {
        await ready();
        const x = await quick(p), want = coach(x), got = await cells(p), src = await how();
        let differ = 0;
        for (let h = 0; h < 169; h++) if (got[h] !== CLS[want.code[h]]) differ++;
        ok(got.length === 169 && differ === 0 && (!by || src === by), `${what}: the chart is the coach's answer for that table (${differ} of 169 off; ${src === "solved" ? "solved in the page" : src === "table" ? "read off the tables" : src}${by && src !== by ? ", and it should be " + by : ""})`);
        return want;
      };
      let x = await quick(p);
      ok(x.on && eq(x.who, []) && eq(x.their, {}) && x.rest === null && x.size === 2 && x.stack === 15 && x.fresh === true && x.more === false && x.cover === null,
         "the tab starts with nobody in, the wheel's stack and no other stack said: " + JSON.stringify([x.who, x.their, x.rest, x.stack, x.more, x.cover]));
      /* One stack for the table: the stack in play (yours, or the lower stack that can call), and with it one
         word for who has more chips.  The chart is then the coach's answer at a table where that player has
         twice as many. */
      {
        const field = () => p.evaluate(() => { const e = Array.from(document.querySelectorAll("#quick .qin .field")).find((v) => /stack in play|your stack/i.test(v.querySelector(".eyebrow").textContent)); return e ? e.innerText.replace(/\s+/g, " ").trim() : ""; });
        const covers = () => p.$$eval("#quick .qcovers .chip", (els) => els.map((e) => e.textContent + (e.classList.contains("on") ? "!" : "")));
        const inside = (o) => o.code.filter((c) => c !== "FOLD").length;
        ok(/^stack in play yours, or the lower that can call/i.test(await field()) && !(await p.$("#quick .qwhose")) && !(await p.$("#quick .qpad")),
           "the tab asks one stack, the stack in play, and has no row of the other players' stacks: " + (await field()).slice(0, 52));
        ok(eq(await covers(), ["About the same!", "They do", "I do"]) && /who has more chips\? only if far apart/i.test(await field()), "under it, who has more chips: about the same, until it is said");
        ok(/x4 starts with 15bb each\. Your stack, or the biggest stack still to act behind you if that is lower\./.test(await field()), "first in, the stack in play is yours, or the biggest stack behind you if that is lower");
        await tap(p, {n: 3}); await tap(p, {seat: 0}); await tap(p, {stack: 6});
        const even = await agrees("the button of three first in with 6bb each", "table");
        await tap(p, {cover: "they"});
        x = await quick(p);
        ok(x.cover === "they" && eq(await covers(), ["About the same", "They do!", "I do"]) && /BTN of 3 . 6bb, they have more . nobody in/.test(await says(p, "#quick .qans .spot")) && /Taken: you have 6bb and the others about 12bb/.test(await field()),
           "They do: the stack is yours and the others have more: " + await says(p, "#quick .qans .spot"));
        const under = await agrees("... with both blinds on twice that", "solved");
        ok(/Solved in the page for this table \(more chips taken as twice the stack\): BTN 6, SB 12, BB 12 big blinds/.test(await says(p, "#quick .qgrid .foot")), "the chart says which table was taken: " + (await says(p, "#quick .qgrid .foot")).slice(0, 150));
        ok(inside(under) > 1.5 * inside(even), `a short stack that the blinds cover moves in with far more hands than with equal stacks (${inside(under)} of 169 for ${inside(even)})`);
        await tap(p, {cover: "me"});
        x = await quick(p);
        ok(x.cover === "me" && /BTN of 3 . 6bb, you have more . nobody in/.test(await says(p, "#quick .qans .spot")) && /Taken: the others have 6bb and you about 12bb/.test(await field()), "I do: the stack is theirs and you have more: " + await says(p, "#quick .qans .spot"));
        await agrees("... with you on twice the blinds' stack", "solved");
        ok(/BTN 12, SB 6, BB 6 big blinds/.test(await says(p, "#quick .qgrid .foot")), "... and that table is named");
        /* against an all-in the stack in play is that player's, or yours if yours is lower */
        await tap(p, {seat: 2}); await p.click('#quick .qans [data-qwho="1"]');
        x = await quick(p);
        ok(eq(x.who, [1]) && x.pad === null && !(await p.$("#quick .qpad")) && x.cover === "me", "a seat tapped into the pot asks for no stack, and who has more stays said");
        const price = await agrees("the big blind with twice the chips of the small blind's all-in of 6bb", "solved");
        await tap(p, {cover: null});
        ok((await quick(p)).cover === null && /The stack of the player who is in, or yours if yours is lower\./.test(await field()), "against an all-in the stack in play is that player's, or yours if yours is lower");
        const flat = await agrees("... and with about the same chips", "table");
        ok(inside(price) >= inside(flat), `the big blind that covers the all-in calls with no fewer hands (${inside(price)} for ${inside(flat)})`);
        /* the word stays for the next hand and over a reload; a number in the table of widths takes it away */
        await tap(p, {cover: "they"}); await p.click("#btn-next");
        x = await quick(p);
        ok(x.cover === "they" && x.seat === 1 && x.line === "open" && x.stack === 6, "Next hand: the stack and who has more are still said");
        await ready(); await p.reload();
        await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
        ok(eq(await quick(p), x), "a reload comes back to the spot with who has more");
        await agrees("... and it is solved again", "solved");
        await p.click("#quick .qm tbody td button");
        x = await quick(p);
        ok(x.cover === null && x.more === false, "a number of the table of widths is a table of equal stacks: who has more is no longer said");
        /* each stack instead, and back */
        await p.click('#quick [data-qact="each"]');
        x = await quick(p);
        ok(x.more === true && x.cover === null && /^your stack big blinds/i.test(await field()) && !!(await p.$("#quick .qwhose")) && !(await p.$("#quick .qcovers")) && /Back to one stack/.test(await field()),
           "Say each stack instead: the number is your own stack, the other players have their row, and who has more is not asked");
        await stack(x.seat === 0 ? 1 : 0, 15);
        ok(Object.keys((await quick(p)).their).length === 1, "... where a player's stack is said");
        await p.reload();
        await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
        ok((await quick(p)).more === true && !!(await p.$("#quick .qwhose")), "a reload keeps the row of the others");
        await p.click('#quick [data-qact="one"]');
        x = await quick(p);
        ok(x.more === false && eq(x.their, {}) && x.rest === null && x.pad === null && /^stack in play/i.test(await field()) && !(await p.$("#quick .qwhose")), "Back to one stack: what was said of the others is gone");
        /* a spot the page before this one changed: its words stand, and the word it does not know goes */
        await tap(p, {cover: "me"}); await ready();
        {
          const mine = JSON.parse(await p.evaluate(() => localStorage.getItem("menlo.six.quick.v1")));
          ok(mine.cover === "me" && typeof mine.own === "string" && mine.own.split("|")[4] === String(mine.stack), "the kept spot is marked with what the word was said of: " + mine.own);
          await p.evaluate((kept) => localStorage.setItem("menlo.six.quick.v1", JSON.stringify(Object.assign({}, kept, {stack: 12, mark: [kept.n, kept.seat, kept.line, kept.from == null ? "" : kept.from, 12].join("|")}))), mine);
          await p.reload();
          await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
          x = await quick(p);
          ok(x.stack === 12 && x.cover === null && x.more === false, "a stack changed by the page before this one: who has more was said of another stack, and goes");
        }
        await p.click("#btn-reset");
      }
      await stack("me", 10);                                          // the spots that follow are said with 10bb
      ok((await quick(p)).fresh === false, "a stack that is said is no longer the wheel's");
      await each();                                                   // ... and with each player's own stack
      ok(eq(await p.$$eval("#quick .qlines .chip", (els) => els.map((e) => e.textContent)), ["Nobody in", "All-in", "Raise", "Called", "I raised"]), "five lines: nobody in, an all-in, a raise, players who called, and your own raise");
      await tap(p, {line: "allin"});
      ok(/who moved all-in/i.test(await says(p, "#quick .qans .verb")) && (await p.$$("#quick .qin .qwho .chip")).length === 3, "an all-in before the button: three seats it can have come from, in the answer and under Before you");
      await p.click('#quick .qans [data-qwho="1"]');
      x = await quick(p);
      ok(eq(x.who, [1]) && x.pad === 1 && /HJ, all-in/i.test(await says(p, "#quick .qpad .head")), "the seat tapped is in the pot, and its stack is the next thing asked: " + await says(p, "#quick .qpad .head"));
      await agrees("the button against the hijack's all-in, every stack 10bb", "table");
      await stack(1, 6);
      x = await quick(p);
      ok(eq(x.their, {1: 6}) && /BTN of 6 . 10bb . HJ \(6bb\) all-in/.test(await says(p, "#quick .qans .spot")), "the hijack has 6bb: " + await says(p, "#quick .qans .spot"));
      const short = await agrees("... the same all-in from a stack of 6bb", "solved");
      ok(/Solved in the page for this table: UTG 10, HJ 6, CO 10, BTN 10, SB 10, BB 10 big blinds/.test(await says(p, "#quick .qgrid .foot")), "the chart says which table it was solved for");
      ok(eq(await p.$$eval("#quick .qwhose .chip", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim() + (e.classList.contains("said") ? "!" : "") + (e.classList.contains("inpot") ? "*" : ""))), ["All =", "UTG =", "HJ 6bb!*", "CO =", "SB =", "BB ="]),
         "the row of the others shows every player's stack, the one that was said and the player in the pot marked");
      await p.click(`#quick [data-qhand="${H.A8o}"]`); await ready();
      {
        const text = await says(p, "#quick .qans"), fig = await p.evaluate((d) => window.MenloSix.fig(d), short.delta[H.A8o]);
        ok(text.includes(`${fig}bb of prize money`) && /You have about \d+% against the hands they move in with/.test(text), `a hand in a solved spot has the coach's number and its reason: ${text.slice(0, 170)}`);
      }
      await p.keyboard.press("Backspace");
      await who(2);
      x = await quick(p);
      ok(eq(x.who, [1, 2]) && x.pad === 2 && /HJ \(6bb\) and CO all-in/.test(await says(p, "#quick .qans .spot")), "a second player all-in: " + await says(p, "#quick .qans .spot"));
      const two = await agrees("two all-ins before the button", "solved");
      ok(two.code.filter((c) => c !== "FOLD").length < short.code.filter((c) => c !== "FOLD").length, "... which fewer hands call");
      await who(1);
      x = await quick(p);
      ok(eq(x.who, [2]) && eq(x.their, {1: 6}), "tapped again, the hijack is out of the pot; the stack that was said stays his");
      await agrees("the cutoff's all-in with a short hijack who folded", "solved");
      await stack("rest", 20);
      x = await quick(p);
      ok(x.rest === 20, "All: every other player has 20bb, but for the one whose own stack was said");
      await agrees("... with 20bb behind and in the pot", "solved");
      await stack("rest", null); await stack(1, null);
      x = await quick(p);
      ok(x.rest === null && eq(x.their, {}), "\"same as yours\" takes a stack back");
      await agrees("every stack the same again: the tables have it", "table");
      /* one step along the ladder: a stack the buttons do not have */
      await step("me", 1);
      x = await quick(p);
      ok(x.stack === 11 && eq(await p.$$eval("#quick [data-qstack*='\"me\"'].on", (els) => els.map((e) => e.textContent)), ["11"]), "the plus goes one step up, to a stack between the buttons, which shows among them");
      await agrees("the cutoff's all-in with 11bb each", "solved");
      await step("me", -1);
      ok((await quick(p)).stack === 10, "... and the minus back");
      /* a raise: the first seat tapped is the raiser, the others called; its size */
      await tap(p, {seat: 5}); await tap(p, {line: "raise"});
      await p.click('#quick .qans [data-qwho="2"]'); await tap(p, {size: 3}); await who(3);
      x = await quick(p);
      ok(eq(x.who, [2, 3]) && x.size === 3 && /CO raised to 3bb, BTN called/.test(await says(p, "#quick .qans .spot")) && eq(await p.$$eval("#quick .qwho .chip.on", (els) => els.map((e) => e.textContent)), ["COraise", "BTNcall"]),
         "a raise to 3bb and a caller: " + await says(p, "#quick .qans .spot"));
      await agrees("the big blind against a cutoff raise to 3bb that the button called", "solved");
      await who(0);
      x = await quick(p);
      ok(eq(x.who, [2, 0, 3]) && /CO raised to 3bb, UTG and BTN called/.test(await says(p, "#quick .qans .spot")), "a caller can sit before the raiser (he had only called): " + JSON.stringify(x.who));
      await agrees("... with a caller from the first seat as well", "solved");
      await who(2);
      x = await quick(p);
      ok(eq(x.who, []) && /who raised/i.test(await says(p, "#quick .qans .verb")), "the raiser tapped again takes the raise away: who raised is asked afresh");
      /* players who only called */
      await tap(p, {line: "limp"}); await who(1); await who(4);
      x = await quick(p);
      ok(eq(x.who, [1, 4]) && /HJ and SB called/.test(await says(p, "#quick .qans .spot")), "two players who only called: " + await says(p, "#quick .qans .spot"));
      const limp = await agrees("the big blind behind two players who only called", "solved");
      ok(limp.code.includes("CHECK") && !limp.code.includes("FOLD") && (await cells(p)).includes("k"), "... where the big blind checks what it does not move in with, and folds nothing");
      /* after your own raise */
      await tap(p, {seat: 2}); await tap(p, {line: "mine"});
      ok(/who moved all-in/i.test(await says(p, "#quick .qans .verb")) && eq(await p.$$eval("#quick .qans .whom .chip", (els) => els.map((e) => e.textContent)), ["BTN", "SB", "BB"]), "I raised: the seats behind are asked");
      await p.click('#quick .qans [data-qwho="4"]');
      x = await quick(p);
      ok(eq(x.who, [4]) && /you raised, SB all-in/.test(await says(p, "#quick .qans .spot")), "you raised and the small blind moved all-in: " + await says(p, "#quick .qans .spot"));
      const re = await agrees("the cutoff's raise against the small blind's all-in", "solved");
      ok(re.code.every((c) => c === "CALL" || c === "FOLD"), "... which is a call or a fold");
      /* a deeper game: the wheel's stack is not one of the buttons, and is reached a step at a time */
      await tap(p, {game: "x10"}); await tap(p, {seat: 3}); await tap(p, {line: "open"}); await stack("me", 20); await step("me", 1); await step("me", 1);
      x = await quick(p);
      ok(x.stack === 25, "two steps over 20bb: 25bb, where an x10 game starts");
      await agrees("the button first in with 25bb in an x10 game", "solved");
      /* What the stacks are for.  The big blind of three with AJo against the small blind's all-in: a call
         when all three have 10bb, a fold when the small blind covers and the button has 4bb (he may go out
         first, and a fold is then paid). */
      await p.click("#btn-reset"); await tap(p, {n: 3}); await tap(p, {seat: 2}); await who(1);
      await p.click(`#quick [data-qhand="${H.AJo}"]`);
      await agrees("three left, the big blind against the small blind's all-in, 10bb each", "table");
      const level = (await says(p, "#quick .qans .verb")).toLowerCase();
      await stack(1, 15); await stack(0, 4);
      const apart = await agrees("... with 4bb on the button and 15bb in the small blind", "solved");
      const far = (await says(p, "#quick .qans .verb")).toLowerCase();
      ok(level === "call" && far === "fold" && apart.code[H.AJo] === "FOLD", `AJo there: ${level} with equal stacks, ${far} with a short button who is not in the pot`);
      /* the next hand: your seat moves on, and a stack that was said goes with its player */
      await p.click("#btn-reset"); await tap(p, {line: "allin"}); await who(1); await stack(1, 6); await stack(4, 20); await stack("rest", 12);
      x = await quick(p);
      ok(eq(x.their, {1: 6, 4: 20}) && x.rest === 12 && eq(x.who, [1]), "a spot with three stacks said: " + JSON.stringify([x.their, x.rest]));
      await agrees("... solved for them", "solved");
      await p.click("#btn-next");
      x = await quick(p);
      ok(x.seat === 2 && x.line === "open" && eq(x.who, []) && eq(x.their, {3: 20}) && x.rest === 12 && x.pad === null && x.r1 === null,
         "Next hand: the pot is empty, the small blind's stack has moved on with him, the stack of the player who was in the pot is forgotten: " + JSON.stringify([x.seat, x.their, x.rest]));
      /* the numbers of a spot the tables have, on demand: the same play, with its reason */
      await p.click("#btn-reset"); await p.click(`#quick [data-qhand="${H.A9o}"]`);
      ok((await how()) === "table" && !!(await p.$('#quick .qans [data-qact="why"]')), "a spot of the tables is answered at once, with a button for its numbers");
      const before = await cells(p);
      await p.click('#quick .qans [data-qact="why"]'); await ready();
      {
        const after = await cells(p), text = await says(p, "#quick .qans");
        ok((await how()) === "solved" && eq(before, after) && /\d\.\d+bb of prize money/.test(text) && /A9o at equal stacks: /.test(text) && !(await p.$('#quick .qans [data-qact="why"]')),
           "... solved, it is the tables' chart hand for hand, and the answer has its number: " + text.slice(0, 150));
      }
      /* a reload comes back to the spot, who is in and the stacks with it */
      await tap(p, {line: "raise"}); await who(1); await who(2); await tap(p, {size: 2.5}); await stack(1, 15); await stack("rest", 12);
      await ready();
      x = await quick(p);
      await p.reload();
      await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
      ok(eq(await quick(p), x) && eq(x.who, [1, 2]) && x.size === 2.5 && eq(x.their, {1: 15}) && x.rest === 12, "a reload comes back to the quick tab as it was, who is in and the stacks with it");
      await agrees("... and the spot is solved again", "solved");
      /* what the page before this one kept: one seat, as "from" */
      await p.evaluate(() => localStorage.setItem("menlo.six.quick.v1", JSON.stringify({on: true, rules: false, game: "x6", n: 5, seat: 4, stack: 8, line: "allin", from: 2, kind: "std", r1: null, r2: null, suited: false})));
      await p.reload();
      await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
      x = await quick(p);
      ok(x.game === "x6" && x.n === 5 && x.seat === 4 && x.line === "allin" && eq(x.who, [2]) && x.from === 2 && x.stack === 8 && x.kind === "std", "choices kept by the page before this one are taken over: the seat it named is the player in the pot");
      await agrees("... and answered", "table");
      /* a swap back on the site: the page before writes its own words (the seat it names, the stack).  Where it
         wrote last, its word stands, also where the words it does not know were left in the store */
      await who(1); await stack(1, 5); await stack("rest", 12); await stack("me", 10);
      await ready();
      {
        const mine = JSON.parse(await p.evaluate(() => localStorage.getItem("menlo.six.quick.v1")));
        ok(eq(mine.who, [1, 2]) && mine.from === 1 && mine.mark === "5|4|allin|1|10" && mine.rest === 12 && mine.their[1] === 5, "the kept spot names its first seat for the page before, and is marked with what that page can change: " + mine.mark);
        await p.evaluate((kept) => localStorage.setItem("menlo.six.quick.v1", JSON.stringify(Object.assign({}, kept, {from: 2, stack: 12}))), mine);
        await p.reload();
        await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
        x = await quick(p);
        ok(eq(x.who, [2]) && x.stack === 12 && eq(x.their, {}) && x.rest === null && x.seat === 4 && x.line === "allin" && x.game === "x6",
           "what the page before changed of a kept spot is its word (who moved in, the stack), and what was said of the others for the spot before is gone: " + JSON.stringify({who: x.who, stack: x.stack, their: x.their, rest: x.rest}));
        await agrees("... and answered", "table");
      }
      if (shots) await p.screenshot({path: path.join(shots, "six-quick-spot.png"), fullPage: true});
      await ctx.close();
    }

    /* a phone: the new choices fit, with a raise, its size, a caller and a stack being said */
    for (const width of [390, 320]) {
      const {ctx, p} = await room({width, height: width === 390 ? 844 : 640});
      await p.click('[data-tab="quick"]');
      {
        const one = await p.evaluate(() => ({over: document.documentElement.scrollWidth - window.innerWidth,
          cut: Array.from(document.querySelectorAll("#quick .qin .chip"), (e) => (e.scrollWidth > e.clientWidth + 1 ? e.textContent : null)).filter(Boolean),
          rows: new Set(Array.from(document.querySelectorAll("#quick .qcovers .chip"), (e) => Math.round(e.getBoundingClientRect().top))).size}));
        ok(one.over <= 0 && one.cut.length === 0 && one.rows === 1, `in a window ${width} wide the three words for who has more stand in one row, none cut (${one.over}px; ${one.rows} rows; cut: ${one.cut.join(", ") || "nothing"})`);
      }
      await p.click('#quick [data-qact="each"]');
      await tap(p, {seat: 5}); await tap(p, {line: "raise"}); await p.click('#quick .qans [data-qwho="2"]'); await p.click('#quick .qin .qwho [data-qwho="3"]');
      await p.click(`#quick [data-qstack='{"t":3,"v":15}']`); await p.click(`#quick [data-qstep='{"t":"me","by":1}']`);
      await p.waitForFunction(() => window.MenloSix.quickSettled(), null, {timeout: 120000});
      const m = await p.evaluate(() => ({over: document.documentElement.scrollWidth - window.innerWidth,
        cut: Array.from(document.querySelectorAll("#quick .chip, #quick .qans .verb, #tabs .tab b"), (e) => (e.scrollWidth > e.clientWidth + 1 ? e.textContent : null)).filter(Boolean),
        lines: new Set(Array.from(document.querySelectorAll("#quick .qwhose .chip"), (e) => Math.round(e.getBoundingClientRect().top))).size,
        pads: Array.from(document.querySelectorAll("#quick .qstacks"), (e) => new Set(Array.from(e.children, (c) => Math.round(c.getBoundingClientRect().top))).size)}));
      ok(m.over <= 0 && m.cut.length === 0, `in a window ${width} wide nothing of the new choices sticks out or is cut (${m.over}px; cut: ${m.cut.join(", ") || "nothing"})`);
      ok(m.lines === 1 && m.pads.length === 2 && m.pads.every((r) => r === 2), `... the others stand in one row, and each stack's buttons in two (${m.lines}; ${m.pads.join(", ")})`);
      if (shots) await p.screenshot({path: path.join(shots, `six-quick-spot-${width}.png`), fullPage: true});
      await ctx.close();
    }

    /* the page as it is served: the quick tab and the rules, and no table view */
    {
      bare = true;
      const {ctx, p} = await room({width: 1280, height: 900});
      bare = false;
      ok(eq(await p.$$eval("#tabs .tab b", (els) => els.map((e) => e.textContent)), ["Quick", "Rules"]) && !(await p.$('[data-tab="full"]')), "as it is served the page has two tabs, Quick and Rules, and no way to the table view");
      ok(await p.evaluate(() => window.MenloSix.view()) === "quick" && await p.isVisible("#quick .qin") && !(await p.isVisible("#inputs")) && !(await p.isVisible("#answer")) && !(await p.isVisible("#btn-drill")) && !(await p.isVisible("#rec")),
         "it opens on the quick tab: the table view, the drill's button and the line of a recorded game are out of sight");
      /* a browser that was on the table view when the page before this one was open, with a game half recorded */
      await p.evaluate(() => localStorage.setItem("menlo.six.quick.v1", JSON.stringify({on: false, rules: false, game: "x6", n: 4, seat: 1, stack: 8, line: "open", from: null, kind: "unknown", r1: 0, r2: 3, suited: true})));
      await p.reload();
      await p.waitForFunction(() => window.MenloSix && document.querySelector("#quick .qin"), null, {timeout: 120000});
      const x = await quick(p);
      ok(await p.evaluate(() => window.MenloSix.view()) === "quick" && x.on && x.game === "x6" && x.n === 4 && x.seat === 1 && x.stack === 8 && /^AJs . BTN of 4 . 8bb . nobody in/.test(await says(p, "#quick .qans .spot")),
         "a browser that was on the table view opens on the quick tab, with the quick tab's own choices: " + await says(p, "#quick .qans .spot"));
      await p.click('[data-tab="rules"]');
      const rules = await says(p, "#rules");
      ok(await p.evaluate(() => window.MenloSix.view()) === "rules" && !/Table view|Train it/.test(rules) && /In Quick, tap who has more chips, under the stack/.test(rules), "the rules are there; none of them sends to the table view or to its drill");
      await p.click('[data-tab="quick"]');
      /* a spot solved in the page, in the page as it is served */
      await p.click("#btn-reset"); await p.click(`#quick [data-q='{"line":"allin"}']`); await p.click('#quick .qans [data-qwho="2"]'); await p.click(`#quick [data-q='{"cover":"me"}']`);
      await p.waitForFunction(() => window.MenloSix.quickSettled(), null, {timeout: 120000});
      const want = coach(await quick(p)), got = await cells(p);
      let differ = 0;
      for (let h = 0; h < 169; h++) if (got[h] !== CLS[want.code[h]]) differ++;
      ok(got.length === 169 && differ === 0, `... and a spot the tables do not have is solved there too: the button against a cutoff all-in of 4bb (${differ} of 169 off)`);
      ok(JSON.stringify(await p.evaluate(() => ["menlo.six.v2", "menlo.six.game.v1", "menlo.six.games.v1"].map((k) => localStorage.getItem(k)))) === "[null,null,null]", "nothing of the table view or of a record is written by the page as it is served");
      await ctx.close();
    }
  }
  await rulesTab();

  /* ---------- the rules tab: its lines of hands against the coach asked directly, its words against the coach,
     the mistakes as six/review.js has them ---------- */
  async function rulesTab() {
    const Quick = require(path.join(__dirname, "..", "guide", "six", "quick.js")), Review = require(path.join(__dirname, "..", "guide", "six", "review.js"));
    const room = async (viewport, before) => {
      const ctx = await browser.newContext({viewport: viewport || {width: 390, height: 844}});
      if (before) await ctx.addInitScript(before);
      const p = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      await p.goto(page0);
      /* the table view is worked out only while it is the view */
      await p.waitForFunction(() => window.MenloSix && (document.querySelector("#quick .qin") || document.querySelector("#rules .rule") || window.MenloSix.settled()), null, {timeout: 120000});
      return {ctx, p};
    };
    const says = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, " ").trim() : ""; }, sel);
    const quick = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.MenloSix.quick())));
    const WEIGHT = (h) => (h % 14 === 0 ? 6 : Math.floor(h / 13) < h % 13 ? 4 : 12);
    const share = (inside) => { let t = 0; for (let h = 0; h < 169; h++) if (inside(h)) t += WEIGHT(h); return t / 1326; };
    /* the coach asked directly, every player with the same stack; from: the seats that came in before */
    const coach = (x) => {
      const kind = x.n === 2 || x.kind === "std" ? null : Coach.PROFILES[x.kind === "loose" ? "loose" : "unknown"];
      const a = C.table({stacks: Array(x.n).fill(x.stack), prizes: Coach.GAMES[x.game].prizes, profiles: Array.from({length: x.n}, (_, j) => (j === x.seat ? null : kind))})
        .ask(Object.assign({hero: x.seat, line: x.line}, x.line === "open" ? {} : {from: [].concat(x.from)}, x.line === "raise" ? {size: Quick.raiseTo} : {}));
      while (!a.step(1000)) { /* until it is solved */ }
      return a.answer();
    };
    /* a table of the quick tab's file, as the page reads it */
    const table = (wheel, kind, n, line, seat, from, stack) => {
      const key = `${n === 2 ? "h" : wheel}|${n === 2 ? "any" : kind}|${n}|${line}|${seat}|${line === "open" ? "" : from}`;
      const text = Quick.t[key][(line === "raise" ? Quick.stacks.filter((v) => v >= Quick.raiseFrom) : Quick.stacks).indexOf(stack)], codes = new Array(169);
      let i = 0;
      for (const m of text.matchAll(/([a-z])(\d*)/g)) for (let k = m[2] ? +m[2] : 1; k > 0; k--) codes[Quick.order[i++]] = Quick.letters[m[1]];
      return codes;
    };
    const IN = (c) => c !== "FOLD";
    const rows = (p) => p.evaluate(() => Array.from(document.querySelectorAll("#rules .rrow")).map((b) => ({
      spot: JSON.parse(b.dataset.qgo), hands: b.dataset.hands, label: b.querySelector("b").innerText.trim(), pc: b.querySelector("i").innerText.trim(), rule: +b.closest(".rule").id.slice(5),
      groups: Array.from(b.querySelectorAll(".grp")).map((g) => [g.querySelector("em").innerText.trim().toLowerCase(), g.innerText.replace(/\s+/g, " ").trim().slice(g.querySelector("em").innerText.trim().length).trim()]),
    })));

    /* the three tabs, and what the rules tab leaves alone */
    {
      const {ctx, p} = await room();
      const tabs = await p.evaluate(() => Array.from(document.querySelectorAll("#tabs .tab b")).map((b) => b.innerText.trim().toLowerCase()));
      ok(tabs.join(",") === "table,quick,rules" && /table/i.test(await says(p, "#tabs .tab.on b")) && !(await p.isVisible("#rules")), "three tabs, and the page opens on the table view: " + tabs.join(", "));
      const kept = () => p.evaluate(() => ["menlo.six.v2", "menlo.six.game.v1", "menlo.six.games.v1"].map((k) => localStorage.getItem(k)));
      await p.click('button[data-rank="0"]'); await p.click('button[data-rank="5"]');
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      const slabWas = await says(p, "#answer .slab"), before = await kept(), quickWas = await quick(p);
      await p.click('[data-tab="rules"]');
      ok(await p.isVisible("#rules .rule") && !(await p.isVisible("#inputs")) && !(await p.isVisible("#answer")) && !(await p.isVisible("#quick")) && /rules/i.test(await says(p, "#tabs .tab.on b")),
         "a tap on Rules shows the rules tab and puts the table view and the quick tab out of sight");
      ok(!(await p.isVisible("#btn-next")) && !(await p.isVisible("#btn-reset")) && !(await p.isVisible("#btn-drill")) && /page \d+/.test(await says(p, "#guide > p.foot")),
         "the bar's buttons are out of sight there (there is no hand to move on), and the foot stays: " + await says(p, "#guide > p.foot"));
      const count = await p.evaluate(() => ({rules: document.querySelectorAll("#rules .rule").length, rows: document.querySelectorAll("#rules .rrow").length, leaks: document.querySelectorAll("#rules .leak").length,
                                              right: document.querySelectorAll("#rules .good li").length, ids: Array.from(document.querySelectorAll("#rules [id]")).map((e) => e.id)}));
      ok(count.rules === 8 && count.rows === 18 && count.leaks === Review.mistakes.length && count.right === Review.right.length,
         `eight rules with 18 lines of hands, and the ${Review.mistakes.length} mistakes of the review with what is done right: ` + JSON.stringify([count.rules, count.rows, count.leaks, count.right]));
      ok(new Set(count.ids).size === count.ids.length, "every place a tap can go to has a name of its own: " + count.ids.join(", "));
      let x = await quick(p);
      ok(x.rules === true && x.on === false && ["game", "n", "seat", "stack", "line", "kind"].every((k) => x[k] === quickWas[k]), "the choice of the tab is kept with the quick tab's, whose own choices stay: " + JSON.stringify(x));
      /* the keys of the other two views do nothing here */
      const stateWas = await p.evaluate(() => JSON.stringify(window.MenloSix.state()));
      for (const key of ["A", "K", "s", "n", "Backspace"]) await p.keyboard.press(key);
      ok(JSON.stringify(await quick(p)) === JSON.stringify(x) && await p.evaluate(() => JSON.stringify(window.MenloSix.state())) === stateWas && await p.isVisible("#rules .rule"),
         "the keys for cards and for the next hand do nothing in the rules tab");
      ok(JSON.stringify(await kept()) === JSON.stringify(before), "nothing of the table view is written while the rules are read");
      /* a reload comes back to the tab; a page before it reads "on" alone and would open on the table view */
      await p.reload();
      await p.waitForFunction(() => window.MenloSix && document.querySelector("#rules .rule"), null, {timeout: 120000});
      const stored = await p.evaluate(() => JSON.parse(localStorage.getItem("menlo.six.quick.v1")));
      ok(await p.isVisible("#rules .rule") && stored.rules === true && stored.on === false, "a reload comes back to the rules tab; the store says on: false, which is all an earlier page reads: " + JSON.stringify({on: stored.on, rules: stored.rules}));
      await p.click('[data-tab="full"]');
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      ok(await p.isVisible("#inputs") && !(await p.isVisible("#rules")) && await says(p, "#answer .slab") === slabWas && await p.isVisible("#btn-next"), "back at the table view the hand and its answer are as they were: " + slabWas.slice(0, 50));
      await p.click('[data-tab="quick"]');
      ok(await p.isVisible("#quick .qin") && !(await p.isVisible("#rules")) && (await quick(p)).rules === false, "... and the quick tab is one tap from either");
      await ctx.close();
    }

    /* every line of hands: the spot it names, its hands against the coach asked directly, its words, its number */
    let lines = [];
    {
      const {ctx, p} = await room({width: 1280, height: 900});
      await p.click('[data-tab="rules"]');
      lines = await rows(p);
      const WANT = [[2, "UTG", 6, 0, "open", null], [2, "HJ", 6, 1, "open", null], [2, "CO", 6, 2, "open", null], [2, "BTN", 6, 3, "open", null], [2, "SB", 6, 4, "open", null],
                    [3, "UTG", 6, 5, "allin", 0], [3, "BTN", 6, 5, "allin", 3], [3, "SB", 6, 5, "allin", 4], [3, "UTG", 6, 3, "allin", 0],
                    [5, "UTG", 6, 3, "raise", 0], [5, "CO", 6, 3, "raise", 2], [5, "BTN", 6, 4, "raise", 3],
                    [6, "BTN", 3, 0, "open", null], [6, "SB", 3, 1, "open", null], [6, "BTN", 3, 2, "allin", 0], [6, "SB", 3, 2, "allin", 1],
                    [7, "SB", 2, 0, "open", null], [7, "BB", 2, 1, "allin", 0]];
      const named = lines.length === WANT.length && lines.every((l, i) => { const w = WANT[i], q = l.spot; return l.rule === w[0] && l.label === w[1] && q.n === w[2] && q.seat === w[3] && q.line === w[4] && q.from === w[5] && q.game === "x4" && q.kind === "unknown" && q.stack === 10; });
      ok(named, "the lines are the spots the rules name, each at an x4 table of unknown players with 10bb: " + lines.map((l) => `${l.rule} ${l.label}`).join(", "));
      const LOW = {pairs: null, aces: "A", kings: "K", queens: "Q", jacks: "J", lower: ""};
      let differ = 0, misread = 0, miscount = 0, misgrouped = 0;
      const answers = [];
      for (const l of lines) {
        const want = coach(l.spot), of = l.spot.line === "raise" ? (c) => c === "ALLIN" : IN;
        answers.push(want);
        /* the hands the line was made from, read back by the coach's own reader of ranges */
        const range = C.parseRange(l.hands);
        let d = 0;
        for (let h = 0; h < 169; h++) if ((range[h] > 0) !== of(want.code[h])) d++;
        if (d) { differ += d; console.log(`    rule ${l.rule} ${l.label}: ${d} hands are not the coach's`); }
        /* ... and the words on the line are those hands: each group's list, "any" where every hand of the kind is in */
        const parts = [];
        for (const [name, text] of l.groups) {
          if (!(name in LOW)) { misgrouped++; continue; }
          const hi = LOW[name], list = text === "any" ? (hi === null ? ["22+"] : [hi + "2s+", hi + "2o+"]) : text.split(",").map((t) => t.trim());
          for (const part of list) {
            const pair = part[0] === part[1], lead = pair ? null : "AKQJ".includes(part[0]) ? part[0] : "";
            if (lead !== hi) misgrouped++;
            parts.push(part);
          }
        }
        if (parts.join(", ") !== l.hands.split(", ").sort((a, b) => 0).join(", ")) {
          /* the groups put the hands in another order than the list: the same hands all the same */
          const again = C.parseRange(parts.join(", "));
          for (let h = 0; h < 169; h++) if ((again[h] > 0) !== (range[h] > 0)) { misread++; break; }
        }
        if (l.pc !== Math.round(100 * share((h) => of(want.code[h]))) + "%") { miscount++; console.log(`    rule ${l.rule} ${l.label}: says ${l.pc}`); }
      }
      ok(differ === 0, `the 18 lines of hands and the coach asked directly differ on ${differ} hands`);
      ok(misread === 0 && misgrouped === 0, `the words on a line are its hands, each under its own heading (${misread} lines read back as other hands, ${misgrouped} hands under a wrong heading)`);
      ok(miscount === 0, `the number on a line is the share of those hands (${miscount} are not)`);
      const pick = (rule, label, line, seat) => answers[lines.findIndex((l) => l.rule === rule && l.label === label && l.spot.line === line && (seat == null || l.spot.seat === seat))];

      /* what the rules say in words, held against the coach and the tables */
      const text = (n) => says(p, `#rule-${n}`);
      const HI = (name) => H[name];
      /* rule 1: all-in or fold with 10bb; queens or better and ace-king raise small from 12 */
      const btn10 = pick(2, "BTN", "open"), btn12 = coach({game: "x4", kind: "unknown", n: 6, seat: 3, line: "open", stack: 12}), utg12 = coach({game: "x4", kind: "unknown", n: 6, seat: 0, line: "open", stack: 12});
      const small = (o) => ["QQ", "KK", "AA", "AKs", "AKo"].every((n) => /^RAISE/.test(o.code[HI(n)])) && Array.from(o.code).every((c, h) => !/^RAISE/.test(c) || ["QQ", "KK", "AA", "AKs", "AKo"].includes(E.HANDS[h]));
      ok(/12 big blinds or less: all-in or fold/.test(await text(1)) && Array.from(btn10.code).every((c) => c === "ALLIN" || c === "FOLD") && small(btn12) && small(utg12),
         "rule 1: with 10bb every hand is an all-in or a fold, and with 12 queens or better and ace-king, and no other hand, raise small");
      /* rule 2: more hands with 5 than with 10, more with 10 than with 12, from every seat */
      const wider = [0, 1, 2, 3, 4].map((s) => [5, 10, 12].map((x) => share((h) => IN(table("a", "unknown", 6, "open", s, null, x)[h]))));
      ok(/5 big blinds or less far more hands go in, with 12 fewer/.test(await text(2)) && wider.every((w) => w[0] > w[1] && w[1] > w[2]),
         "rule 2: from every seat more hands with 5bb than with 10, and more with 10 than with 12: " + wider.map((w) => w.map((v) => Math.round(100 * v)).join(">")).join(", "));
      /* rule 3: against the first seat a weak ace, a king or a small pair folds; with 5bb the big blind calls far more */
      const bbUtg = pick(3, "UTG", "allin");
      const far = [0, 3, 4].map((f) => [5, 10].map((x) => share((h) => IN(table("a", "unknown", 6, "allin", 5, f, x)[h]))));
      ok(/weak ace, a king or a small pair folds/.test(await text(3)) && ["A2o", "A9o", "ATo", "A5s", "A9s", "KQs", "KQo", "KJs", "22", "55", "66"].every((n) => bbUtg.code[HI(n)] === "FOLD") && far.every((w) => w[0] >= w[1] + 0.08),
         "rule 3: against a first-seat all-in the big blind folds a weak ace, a king and a small pair, and with 5bb it calls far more: " + far.map((w) => w.map((v) => Math.round(100 * v)).join(" for ")).join(", "));
      /* ... the button's line is that of the seats before it, and the big blind's is wider: the first mistake's two lines */
      {
        const btnUtg = pick(3, "UTG", "allin", 3), before = [1, 2].map((s) => coach({game: "x4", kind: "unknown", n: 6, seat: s, line: "allin", from: 0, stack: 10}));
        const sbUtg = coach({game: "x4", kind: "unknown", n: 6, seat: 4, line: "allin", from: 0, stack: 10});
        const same = (a, b) => Array.from(a.code).every((c, h) => IN(c) === IN(b.code[h])), within = (a, b) => Array.from(a.code).every((c, h) => !IN(c) || IN(b.code[h]));
        const is = (o, hands) => { const range = C.parseRange(hands); return Array.from(o.code).every((c, h) => IN(c) === (range[h] > 0)); };
        /* a mistake that names the big blind's hands names the seat, and the other seats' hands with it */
        const told = Review.mistakes.flatMap((m) => [m.short, m.fix]).filter((t) => /77\+ (and|or) AJ\+/.test(t));
        ok(/You are on the button\. The all-in came from/.test(await text(3)) && /In a seat before the button, fold ace-queen offsuit as well/.test(await text(3))
           && before.every((o) => within(o, btnUtg) && !same(o, btnUtg) && o.code[HI("AQo")] === "FOLD" && o.code[HI("AQs")] !== "FOLD") && within(btnUtg, sbUtg) && within(sbUtg, bbUtg) && !same(btnUtg, bbUtg)
           && is(bbUtg, "77+, ATs+, AJo+") && is(btnUtg, "99+, AQs+, AQo+") && is(sbUtg, "88+, AJs+, AQo+")
           && told.every((t) => /77\+ (and|or) AJ\+ in the big blind, 99\+ (and|or) AQ\+ on the button/.test(t)),
           `... HJ and CO call a first-seat all-in with a little less than the button (99+ and AQ+; ace-queen offsuit folds before it), the small blind with those and 88 and AJs, the big blind with 77+ and AJ+; the ${told.length} lines of the mistakes that name those hands say whose they are`);
      }
      /* rule 4: two all-ins, which no table holds */
      const two = (n, seat, from) => coach({game: "x4", kind: "unknown", n, seat, line: "allin", from, stack: 10});
      const early = two(6, 5, [0, 1]), mid = two(6, 5, [2, 3]), late = two(6, 5, [3, 4]), sb = two(6, 4, [2, 3]), three = two(3, 2, [0, 1]);
      const called = (o) => E.HANDS.filter((_, h) => o.code[h] !== "FOLD").sort().join(" ");
      const early12 = coach({game: "x4", kind: "unknown", n: 6, seat: 5, line: "allin", from: [0, 1], stack: 12});
      const set = (...names) => names.sort().join(" ");
      /* whose calls they are: the button and the seats before it, the small blind, the big blind */
      const before2 = [two(6, 3, [0, 1]), two(6, 3, [1, 2]), two(6, 2, [0, 1])], sbEarly = two(6, 4, [0, 1]), four = two(4, 3, [0, 1]);
      ok(/jacks or better, a little more in the blinds/.test(await text(4)) && /On the button or before it: jacks or better and nothing else/.test(await text(4)) && before2.every((o) => called(o) === set("AA", "KK", "QQ", "JJ")),
         "rule 4: on the button or before it the calls of two all-ins are jacks or better and nothing else: " + before2.map(called).join(" | "));
      ok(/In the small blind tens and ace-king suited call as well/.test(await text(4)) && called(sbEarly) === set("AA", "KK", "QQ", "JJ", "TT", "AKs")
         && [set("AA", "KK", "QQ", "JJ", "TT", "AKs"), set("AA", "KK", "QQ", "JJ", "TT", "AKs", "AKo")].includes(called(sb)), "... in the small blind tens and ace-king suited as well: " + called(sbEarly) + " | " + called(sb));
      ok(/In the big blind also ace-king offsuit with 10 big blinds or less/.test(await text(4)) && called(early) === set("AA", "KK", "QQ", "JJ", "TT", "AKs", "AKo") && called(early12) === set("AA", "KK", "QQ", "JJ", "TT", "AKs"),
         "... in the big blind ace-king offsuit too with 10bb, and with 12 no more: " + called(early) + " | " + called(early12));
      ok(/nines and ace-queen suited when both all-ins came from the cutoff or later/.test(await text(4)) && [mid, late].every((o) => o.code[HI("AQs")] === "CALL" && o.code[HI("99")] === "CALL" && o.code[HI("AQo")] === "FOLD")
         && early.code[HI("AQs")] === "FOLD" && early.code[HI("99")] === "FOLD", "... and nines and ace-queen suited against two all-ins from the cutoff or later: " + called(mid) + " | " + called(late));
      ok(/Ace-jack always folds/.test(await text(4)) && [early, mid, late, sb, sbEarly, three, four, ...before2].every((o) => o.code[HI("AJo")] === "FOLD" && o.code[HI("AJs")] === "FOLD"), "... ace-jack folds against two all-ins from any seats");
      ok(/four players left about queens or better; with three, kings or better/.test(await text(4)) && called(four) === set("AA", "KK", "QQ") && called(three) === "AA KK", "... with four players left queens or better, with three kings or better: " + called(four) + " | " + called(three));
      /* rule 5: nobody but the big blind just calls a raise; Q9o, QJo and KTo fold; the big blind may call */
      const overs = [pick(5, "UTG", "raise"), pick(5, "CO", "raise"), pick(5, "BTN", "raise")];
      let calls = 0, weak = 0, jackSb = 0, jackElse = 0;
      for (const wheel of ["a", "b", "c"]) for (const kind of ["unknown", "std", "loose"]) for (let n = 3; n <= 6; n++) for (let s = 1; s < n; s++) for (let f = 0; f < s; f++) for (const x of Quick.stacks.filter((v) => v >= Quick.raiseFrom)) {
        const codes = table(wheel, kind, n, "raise", s, f, x);
        if (s < n - 1 && codes.some((c) => c === "CALL")) calls++;
        if (wheel !== "c" && kind === "unknown" && x >= 8 && ["Q9o", "KTo"].some((name) => codes[HI(name)] === "ALLIN")) weak++;
        if (wheel !== "c" && kind === "unknown" && x >= 8 && codes[HI("QJo")] === "ALLIN") { if (s === n - 2 && f === n - 3) jackSb++; else jackElse++; }
      }
      ok(/never just call/.test(await text(5)) && calls === 0 && overs.every((o) => Array.from(o.code).every((c) => c === "ALLIN" || c === "FOLD")), `rule 5: outside the big blind no table just calls a raise (${calls} do)`);
      ok(/Q9o and KTo fold; QJo goes in only from the small blind against the button's raise/.test(await text(5)) && weak === 0 && jackElse === 0 && jackSb > 0 && overs.every((o) => ["Q9o", "KTo"].every((n) => o.code[HI(n)] === "FOLD"))
         && overs[0].code[HI("QJo")] === "FOLD" && overs[1].code[HI("QJo")] === "FOLD" && overs[2].code[HI("QJo")] === "ALLIN",
         `... Q9o and KTo are no all-in over a raise with 8bb or more at a table of unknown players (${weak} tables have one), and QJo only from the small blind against the button (${jackSb} tables there, ${jackElse} elsewhere)`);
      const bbRaise = coach({game: "x4", kind: "unknown", n: 6, seat: 5, line: "raise", from: 3, stack: 10});
      ok(/big blind a small raise can also be called/.test(await text(5)) && share((h) => bbRaise.code[h] === "CALL") > 0.3, "... and the big blind calls a small raise with many hands: " + Math.round(100 * share((h) => bbRaise.code[h] === "CALL")) + "%");
      /* rule 6: the button by players left; a table that folds; which wheels pay two */
      const by = [6, 5, 4, 3].map((n) => Math.round(100 * share((h) => IN(coach({game: "x4", kind: "unknown", n, seat: n - 3, line: "open", stack: 10}).code[h]))));
      const said = `six players ${by[0]}, five players ${by[1]}, four players ${by[2]}, three players ${by[3]}`;
      ok((await text(6)).includes(said) && by[0] > by[1] && by[1] > by[2] && by[2] > by[3], "rule 6: the button's hands by players left are the coach's, fewer with every player out: " + said);
      const fold = [[3, 0], [3, 1]].map(([n, s]) => ["unknown", "std", "loose"].map((k) => share((h) => IN(table("a", k, n, "open", s, null, 10)[h]))));
      ok(/lets far more through from the button/.test(await text(6)) && fold[0][1] >= fold[0][0] + 0.15, "... and a table that folds near the money lets far more through from the button: " + fold[0].slice(0, 2).map((v) => Math.round(100 * v)).join(" to "));
      const sbBy = [6, 3].map((n) => share((h) => IN(table("a", "unknown", n, "open", n - 2, null, 10)[h]))), bbSb = share((h) => IN(table("a", "unknown", 3, "allin", 2, 1, 10)[h]));
      ok(/call less, wait on the button/.test(await text(6)) && /The small blind is the other way: the big blind folds most hands, so move in on it/.test(await text(6))
         && Math.abs(fold[1][1] - fold[1][0]) < 0.005 && fold[1][0] >= 0.7 && sbBy[1] > sbBy[0] + 0.15 && bbSb < 0.25 && fold[1][2] < fold[1][0] - 0.3,
         `... the small blind of three moves in with ${Math.round(100 * fold[1][0])} hands in 100 at an unknown table as at one that folds (${Math.round(100 * sbBy[0])} with six players), the big blind calls it with ${Math.round(100 * bbSb)}; at a table that calls a lot it would be ${Math.round(100 * fold[1][2])}`);
      ok(/Three players left in x4, x6 and x8/.test(await text(6)) && /x10 and x20, which pay three places/.test(await text(6)) && ["x4", "x6", "x8"].every((g) => Coach.GAMES[g].prizes.length === 2) && ["x10", "x20"].every((g) => Coach.GAMES[g].prizes.length === 3),
         "... x4, x6 and x8 pay two places, x10 and x20 three");
      /* rule 8: stacks far apart, in the coach's own numbers */
      {
        const at = (x) => {                                           // the coach at a table whose stacks are not all the same
          const stacks = Array.from({length: x.n}, (_, k) => (k === x.seat ? x.stack : x.their && x.their[k] != null ? x.their[k] : x.stack));
          const a = C.table({stacks, prizes: Coach.GAMES.x4.prizes, profiles: stacks.map((_, j) => (j === x.seat ? null : Coach.PROFILES.unknown))})
            .ask(Object.assign({hero: x.seat, line: x.line}, x.line === "open" ? {} : {from: [].concat(x.from)}));
          while (!a.step(1000)) { /* until it is solved */ }
          return a.answer();
        };
        const pct = (x) => { const o = at(x); return Math.round(100 * share((h) => IN(o.code[h]))); };
        const cover = pct({n: 4, seat: 2, line: "open", stack: 17, their: {0: 9, 1: 7, 3: 5}}), level = pct({n: 4, seat: 2, line: "open", stack: 10});
        ok(/small blind of four with 17 big blinds against stacks of 9, 7 and 5 moves in with 8 hands in 10; with 10 big blinds each, with 6 in 10/.test(await text(8)) && cover >= 75 && cover <= 85 && level >= 55 && level <= 65,
           `rule 8: the small blind of four that covers the others moves in with ${cover} hands in 100, with 10 big blinds each with ${level}`);
        const two = [pct({n: 3, seat: 2, line: "allin", from: 0, stack: 10, their: {0: 2}}), pct({n: 6, seat: 5, line: "allin", from: 3, stack: 10, their: {3: 2}})];
        const three = [pct({n: 3, seat: 2, line: "allin", from: 0, stack: 10, their: {0: 3}}), pct({n: 6, seat: 5, line: "allin", from: 3, stack: 10, their: {3: 3}}), pct({n: 6, seat: 5, line: "allin", from: 0, stack: 10, their: {0: 3}})];
        const equal = pct({n: 3, seat: 2, line: "allin", from: 0, stack: 3});
        ok(/call an all-in of 2 big blinds with any two cards, and one of 3 with seven hands in ten or more/.test(await text(8)) && two.every((v) => v === 100) && three.every((v) => v >= 69) && equal < 45,
           `... the big blind that covers calls an all-in of 2bb with every hand (${two.join(", ")}) and one of 3bb with seven in ten or more (${three.join(", ")}); with 3bb each it would be ${equal}`);
        /* the short stack that the others cover: about half its hands with 3 to 5 big blinds; with more, by the blinds' own stacks;
           and far wider than against a table that calls a lot */
        const short = pct({n: 3, seat: 0, line: "open", stack: 6, their: {1: 12, 2: 18}}), even = pct({n: 3, seat: 0, line: "open", stack: 6, their: {1: 12, 2: 12}});
        const few = [3, 4, 5].map((x) => pct({n: 3, seat: 0, line: "open", stack: x, their: {1: 2 * x, 2: 2 * x}}))
          .concat([3, 4, 5].map((x) => pct({n: 4, seat: 1, line: "open", stack: x, their: {0: 2 * x, 2: 2 * x, 3: 2 * x}})));
        const shortLoose = (() => { const stacks = [6, 12, 18], a = C.table({stacks, prizes: Coach.GAMES.x4.prizes, profiles: [null, Coach.PROFILES.loose, Coach.PROFILES.loose]}).ask({hero: 0, line: "open"}); while (!a.step(1000)) { /* solved */ } const o = a.answer(); return Math.round(100 * share((h) => IN(o.code[h]))); })();
        ok(/You are the short stack and the players behind cover you/.test(await text(8)) && /with three or four left and 3 to 5 big blinds, about half your hands go in, or more/.test(await text(8))
           && /button of three with 6 big blinds moves in with 27 hands in 100 against 12 and 12, and with 48 against 12 and 18/.test(await text(8))
           && few.every((v) => v >= 40) && even === 27 && short === 48 && shortLoose <= short - 25,
           `... the short button that the others cover moves in with about half its hands or more with 3 to 5 big blinds (${few.join(", ")}); with 6 against 12 and 12 with ${even}, against 12 and 18 with ${short}; at a table that calls a lot it would be ${shortLoose}`);
        ok(/let that player go out first/.test(await text(8)) && /In Quick, tap who has more chips, under the stack/.test(await text(8)) && /say each stack/.test(await text(8)), "... and it sends to Quick, where who has more chips is said");
      }
      /* the head: an x6 game has about the same hands on every line */
      const touch = lines.filter((l) => l.spot.n > 2).map((l) => { const of = l.spot.line === "raise" ? (c) => c === "ALLIN" : IN, q = l.spot; return ["a", "b"].map((w) => share((h) => of(table(w, "unknown", q.n, q.line, q.seat, q.from, 10)[h]))); });
      ok(/x6 about the same/.test(await says(p, "#rules-card > .hint")) && touch.every((w) => Math.abs(w[1] - w[0]) <= 0.08), "on every line an x6 game has about as many hands (within 8 in 100): " + touch.map((w) => w.map((v) => Math.round(100 * v)).join("/")).join(", "));
      ok(/sevens or better/.test(await says(p, "#rules .rkey")) && (await text(5)).includes(`In your ${Review.games} games the raiser called ${Review.raiser.called} of the ${Review.raiser.of} all-ins that went in over a raise, so the hand has to win`), "the signs are said in words, and the figure of real games is the review's, with what it counts");

      /* side by side in a wide window, and no list in short there */
      const wide = await p.evaluate(() => { const a = document.getElementById("rules-card").getBoundingClientRect(), b = document.getElementById("leaks-card").getBoundingClientRect(); return {a: [a.left, a.right, a.top], b: [b.left, b.right, b.top], short: getComputedStyle(document.querySelector("#rules .rshort")).display, over: document.documentElement.scrollWidth - window.innerWidth}; });
      ok(wide.a[1] <= wide.b[0] && Math.abs(wide.a[2] - wide.b[2]) < 2 && wide.short === "none" && wide.over <= 0, "in a wide window the rules and the mistakes stand side by side, without the list in short: " + JSON.stringify(wide));
      if (shots) await p.screenshot({path: path.join(shots, "six-rules-desk.png"), fullPage: true});

      /* a tap on a line: the quick tab at that very spot, with the same hands in its chart */
      for (const i of [3, 6, 11, 12, 16]) {
        await p.click('[data-tab="rules"]');
        const l = lines[i];
        await p.evaluate((k) => window.scrollTo(0, document.querySelectorAll("#rules .rrow")[k].getBoundingClientRect().top + window.scrollY - 200), i);
        await p.locator("#rules .rrow").nth(i).click();
        const x = await quick(p), q = l.spot, name = `rule ${l.rule}, ${l.label}`;
        const there = x.on && !x.rules && x.r1 === null && ["game", "n", "seat", "line", "from", "stack"].every((k) => x[k] === q[k]) && (q.n === 2 || x.kind === q.kind);
        const words = await p.evaluate(() => Array.from(document.querySelectorAll("#quick .qwords")).map((e) => e.innerText.replace(/\s+/g, " ").trim()));
        const mine = words.find((w) => (q.line === "open" || q.line === "raise" ? /^All-in /i.test(w) : /^Call /i.test(w))) || "";
        ok(there && await p.isVisible("#quick .qgrid") && !(await p.isVisible("#rules")) && await p.evaluate(() => window.scrollY) === 0, `${name}: a tap opens the quick tab at that spot, from its top, with no cards: ` + JSON.stringify(x));
        ok(mine.replace(/^(All-in|Call) /i, "") === l.hands, `${name}: the quick tab's chart says the same hands: ${mine}`);
      }
      await ctx.close();
    }

    /* the mistakes: what six/review.js says, each with what to do and a way to its rule */
    {
      const {ctx, p} = await room();
      await p.click('[data-tab="rules"]');
      const seen = await p.evaluate(() => Array.from(document.querySelectorAll("#rules .leak")).map((e) => ({
        cls: e.className, tag: e.querySelector(".tag").innerText.trim(), title: e.querySelector("h3").innerText.replace(/\s+/g, " ").trim(), hands: Array.from(e.querySelectorAll(".lhands span")).map((s) => s.innerText.trim()),
        text: Array.from(e.querySelectorAll("p")).map((t) => t.innerText.replace(/\s+/g, " ").trim()), go: e.querySelector("[data-rjump]").dataset.rjump, train: (e.querySelector(".lmore .hint") || {innerText: ""}).innerText.trim()})));
      const up = (t) => t.toUpperCase();
      const whole = seen.length === Review.mistakes.length && Review.mistakes.every((m, i) => { const e = seen[i]; return up(e.tag) === up(m.tag) && e.title === `${i + 1} ${m.title}` && e.hands.join(" ") === m.hands.join(" ") && e.text[0] === m.seen && e.text[1] === m.cost && e.text[2].replace(/^do this\s*/i, "") === m.fix && e.go === `rule-${m.rule}` && e.cls.split(" ").includes(m.level) && (m.train ? e.train.endsWith(m.train) : !e.train); });
      ok(whole, "every mistake is shown as the review has it: its name, its hands, what was seen, what it cost, what to do, the way to its rule: " + seen.map((e) => e.title).join("; "));
      const head = await says(p, "#leaks-card > .hint");
      ok(head.includes(`${Review.games} games`) && head.includes(`${Review.decisions} decisions`) && head.includes(`${Review.same} of them`) && head.includes(`${Math.round(Review.lost)}% of a buy-in`) && head.includes(`${Review.lostFolding}%`) && (await says(p, "#leaks-card")).includes(Review.note),
         "... under the games, the decisions and what they gave up, and over what the figures are: " + head);
      ok(Review.mistakes.every((m) => m.rule >= 1 && m.rule <= 8 && ["high", "mid", "low"].includes(m.level) && m.hands.every((h) => h in H)) && Review.same < Review.decisions && Review.decisions < Review.hands,
         "the review's file names rules that are there and hands that are hands");
      const drills = await (async () => { await p.click('[data-tab="full"]'); await p.click("#btn-drill"); const t = await p.evaluate(() => Array.from(document.querySelectorAll(".drill [data-spots]")).map((b) => b.innerText.trim())); await p.click("#btn-drill"); await p.click('[data-tab="rules"]'); return t; })();
      ok(Review.mistakes.every((m) => !m.train || drills.includes(m.train)), "where a mistake names a drill to train it with, the drill has that choice: " + drills.join(", "));
      /* the ways about: the list in short, a mistake's rule */
      /* how far under the bar a place is; where the page ends before the place gets there, as far up as the page goes */
      const under = (id) => p.evaluate((k) => { const r = document.getElementById(k).getBoundingClientRect(), bar = document.getElementById("top").getBoundingClientRect();
                                                 return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 && r.top > bar.bottom ? 0 : Math.round(r.top - bar.bottom); }, id);
      const shortList = await p.evaluate(() => Array.from(document.querySelectorAll("#rules .rshort [data-rjump]")).map((b) => [b.dataset.rjump, b.innerText.replace(/\s+/g, " ").trim()]));
      const titles = await p.evaluate(() => Array.from(document.querySelectorAll("#rules .rule h3")).map((h) => h.innerText.trim()));
      ok(await p.isVisible("#rules .rshort") && shortList.length === 8 + Review.mistakes.length && titles.every((t, i) => shortList[i][0] === `rule-${i + 1}` && shortList[i][1] === `${i + 1} ${t}`) &&
         Review.mistakes.every((m, i) => shortList[8 + i][0] === `leak-${i + 1}` && shortList[8 + i][1].toUpperCase() === `${i + 1} ${m.title} ${m.short} ${m.tag}`.toUpperCase()),
         "on a phone the tab starts with all of it in short: the eight rules, and each mistake with what to do in a line");
      ok(Review.mistakes.every((m) => m.short && m.short.length <= 100 && m.fix.length > m.short.length), "... a line that is short: " + Review.mistakes.map((m) => m.short.length).join(", ") + " letters");
      const was = JSON.stringify(await quick(p));
      let off = [];
      for (const to of ["rule-6", "leak-3", "rule-1", `leak-${Review.mistakes.length}`]) { await p.click(`#rules .rshort [data-rjump="${to}"]`); await p.waitForTimeout(80); off.push(await under(to)); await p.evaluate(() => window.scrollTo(0, 0)); }
      ok(off.every((d) => d >= -2 && d <= 40), "a tap on a line of it goes to that rule or mistake, just under the bar: " + off.join(", ") + "px");
      await p.evaluate(() => document.querySelector('#leak-2 [data-rjump]').scrollIntoView({block: "center"}));
      await p.click('#leak-2 [data-rjump]');
      await p.waitForTimeout(80);
      const at = await under("rule-" + Review.mistakes[1].rule);
      ok(at >= -2 && at <= 40 && JSON.stringify(await quick(p)) === was, `a mistake's button goes to its rule (${at}px under the bar), and no tap of these changes anything`);
      if (shots) await p.screenshot({path: path.join(shots, "six-rules-390.png"), fullPage: true});
      await ctx.close();
    }

    /* a phone, and the narrowest one: nothing sticks out and nothing is cut */
    for (const width of [390, 320]) {
      const {ctx, p} = await room({width, height: width === 390 ? 844 : 640});
      await p.click('[data-tab="rules"]');
      const fit = await p.evaluate(() => {
        const cut = [];
        for (const el of document.querySelectorAll("#tabs .tab b, #tabs .tab span, #rules .rrow b, #rules .rrow i, #rules .rrow .hd, #rules .rtoc button, #rules .rtoc i, #rules .leak .tag, #rules .lhands span, #rules h2, #rules h3"))
          if (el.scrollWidth > el.clientWidth + 1) cut.push((el.textContent || "").trim().slice(0, 24));
        const out = [];
        for (const el of document.querySelectorAll("#rules .rrow, #rules .rule, #rules .leak, #rules .card")) { const r = el.getBoundingClientRect(); if (r.left < -0.5 || r.right > window.innerWidth + 0.5) out.push(el.className); }
        return {cut, out, over: document.documentElement.scrollWidth - window.innerWidth, tabs: Array.from(document.querySelectorAll("#tabs .tab")).map((t) => Math.round(t.getBoundingClientRect().top))};
      });
      ok(fit.over <= 0 && fit.out.length === 0, `nothing sticks out of a window ${width} wide in the rules tab (${fit.over}px; ${fit.out.join(", ") || "nothing"})`);
      ok(fit.cut.length === 0 && new Set(fit.tabs).size === 1, `... the three tabs stand in one row and no word of a tab, a line of hands, a heading or a mistake is cut (cut: ${fit.cut.join(", ") || "nothing"})`);
      for (const tab of ["full", "quick"]) {
        await p.click(`[data-tab="${tab}"]`);
        const t = await p.evaluate(() => Array.from(document.querySelectorAll("#tabs .tab b, #tabs .tab span")).filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent.trim()));
        ok(t.length === 0, `... nor in the ${tab === "full" ? "table view" : "quick tab"} (cut: ${t.join(", ") || "nothing"})`);
      }
      if (shots && width === 320) { await p.click('[data-tab="rules"]'); await p.screenshot({path: path.join(shots, "six-rules-320.png"), fullPage: true}); }
      await ctx.close();
    }

    /* a game that is being recorded: the rules can be read meanwhile, and the game goes on */
    {
      const {ctx, p} = await room();
      await p.click('[data-rec="start"]');
      await p.click('button[data-rank="0"]'); await p.click('button[data-rank="0"]');
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      await p.click("#btn-next");
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      const game = () => p.evaluate(() => { const r = window.MenloSix.record(); return r.cur ? {id: r.cur.id, hands: r.cur.hands.length} : null; });
      const g0 = await game();
      await p.click('[data-tab="rules"]');
      ok(g0 && g0.hands === 1 && !(await p.isVisible("#rec")) && !(await p.isVisible("#btn-drill")) && await p.isVisible("#rules .rule"), "while a game is recorded the rules can be read: its line and its Finish button are out of sight meanwhile");
      await p.locator("#rules .rrow").first().click();
      await p.click('[data-tab="rules"]');
      const second = await ctx.newPage();
      await second.goto(page0);
      await second.waitForFunction(() => window.MenloSix && document.querySelector("#rules .rule"), null, {timeout: 120000});      // it opens on the tab the first one is in
      const g1 = await second.evaluate(() => { const r = window.MenloSix.record(); return r.cur ? {id: r.cur.id, hands: r.cur.hands.length} : null; });
      ok(JSON.stringify(g1) === JSON.stringify(g0), "... and nothing of the game is touched: another window finds it as it was (" + JSON.stringify(g1) + ")");
      await second.click('[data-tab="full"]');
      await second.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      await second.click("#btn-drill");
      await second.click('#rec [data-rec="place:2"]');
      await second.waitForTimeout(300);
      ok(!(await p.isVisible("#rec")) && await p.isVisible("#rules .rule"), "the game ends in the other window: in the rules tab there is still no line in sight");
      await p.click('[data-tab="full"]');
      await p.waitForFunction(() => window.MenloSix.settled(), null, {timeout: 120000});
      const kept1 = await p.evaluate(() => { const r = window.MenloSix.record(); return {cur: !!r.cur, games: r.games.length, place: r.games.length ? r.games[r.games.length - 1].place : null}; });
      ok(!kept1.cur && kept1.games === 1 && kept1.place === 2 && !/Recording hand|How did the game end/i.test(await says(p, "#rec")), "... and back at the table view no game is being recorded and the game is kept: " + JSON.stringify(kept1));
      await second.close();
      await ctx.close();
    }

    /* what the store may hold: a page before the rules tab, both views at once, no words at all */
    for (const [kept, view, what] of [[{on: true, game: "x6", n: 4, seat: 1, stack: 8, line: "open", from: null, kind: "std", r1: null, r2: null, suited: false}, "quick", "a store written by the page before (no word of the rules tab)"],
                                      [{on: true, rules: true}, "quick", "a store that says both views at once"],
                                      [{on: false, rules: "yes"}, "rules", "a store whose word for the tab is not yes or no"],
                                      ["no store at all", "full", "words that are no store"]]) {
      const {ctx, p} = await room(null, `try { if (!sessionStorage.getItem("set")) { sessionStorage.setItem("set", "1"); localStorage.setItem("menlo.six.quick.v1", ${JSON.stringify(JSON.stringify(kept))}); } } catch (e) {}`);
      const on = await p.evaluate(() => ({quick: !!document.querySelector("#quick .qin"), rules: !!document.querySelector("#rules .rule"), table: getComputedStyle(document.getElementById("inputs")).display !== "none" && !!document.getElementById("inputs").firstChild && !document.getElementById("guide").classList.contains("quicktab") && !document.getElementById("guide").classList.contains("rulestab")}));
      const got = on.quick ? "quick" : on.rules ? "rules" : on.table ? "full" : "nothing";
      ok(got === view && [on.quick, on.rules, on.table].filter(Boolean).length === 1, `${what}: the page opens on one view, the ${view === "full" ? "table view" : view + " tab"} (${got})`);
      if (typeof kept === "object" && kept.game) { const x = await quick(p); ok(x.game === "x6" && x.n === 4 && x.stack === 8 && x.kind === "std" && x.rules === false, "... with the quick tab's choices as that page left them: " + JSON.stringify(x)); }
      await ctx.close();
    }

    /* without the review's file the tab has the rules alone */
    {
      const {ctx, p} = await room(null, `Object.defineProperty(window, "SPIN6_REVIEW", {get() { return undefined; }, set() {}, configurable: true});`);
      await p.click('[data-tab="rules"]');
      const bare = await p.evaluate(() => ({rules: document.querySelectorAll("#rules .rule").length, rows: document.querySelectorAll("#rules .rrow").length, leaks: document.querySelectorAll("#rules .leak, #rules #leaks-card").length, short: document.querySelectorAll("#rules .rshort [data-rjump]").length}));
      ok(bare.rules === 8 && bare.rows === 18 && bare.leaks === 0 && bare.short === 8 && /eight short rules/i.test(await says(p, "#tabs .tab.on")) && /A raiser often calls an all-in over the raise, so/.test(await says(p, "#rule-5")) && !/your \d+ games/i.test(await says(p, "#rules")),
         "without the review's file the tab has the eight rules, says so, and names no game: " + JSON.stringify(bare) + " " + await says(p, "#tabs .tab.on"));
      await ctx.close();
    }
  }
  ok(errors.length === 0, "the page raised no errors: " + errors.join("; "));
  await browser.close();
  console.log(`${checks} checks, ${fails.length} failed`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
