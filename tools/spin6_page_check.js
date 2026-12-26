// The Spin & Gold 6-max page through its own buttons, in a headless browser:
//     NODE_PATH=$(npm root -g) node tools/spin6_page_check.js [page.html] [--shots DIR]
// It needs Playwright with Chromium (not installed by this repository; skip it where there is none).  The
// page's answers are compared with the coach asked directly in Node, so a wrong wire between the buttons and
// the solver shows.
const path = require("path");
const { chromium } = require("playwright");
const Spin6 = require(path.join(__dirname, "..", "guide", "six", "engine.js")), Coach = require(path.join(__dirname, "..", "guide", "six", "coach.js"));
const E = Spin6.create(require(path.join(__dirname, "..", "guide", "six", "eq.js")), require(path.join(__dirname, "..", "guide", "six", "three.js")));
const C = Coach.create(E), H = E.HAND_INDEX;

const args = process.argv.slice(2);
let shots = null;
if (args.includes("--shots")) { shots = args[args.indexOf("--shots") + 1]; args.splice(args.indexOf("--shots"), 2); }
const page0 = "file://" + path.resolve(args[0] || path.join(__dirname, "..", "guide", "index.html"));
let checks = 0;
const fails = [];
const ok = (cond, what) => { checks++; if (!cond) { fails.push(what); console.log("  FAILED " + what); } };
const PROF = {unknown: {bet: 1, call: 1, chips: 0.5}, std: null, tight: {bet: 0.7, call: 0.7}, station: {bet: 1, call: 1.6}, wild: {bet: 1.6, call: 1.5}, passive: {bet: 0.6, call: 1.3}, chips: {bet: 1, call: 1, chips: 1}};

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

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const open = async (viewport, scale) => {
    const ctx = await browser.newContext({viewport, deviceScaleFactor: scale || 1});
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(page0);
    return page;
  };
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
  /* the keyboard */
  await page.keyboard.press("k"); await page.keyboard.press("9"); await page.keyboard.press("o");
  s = await slab();
  ok(/K9o · BTN/.test(s) && /RAISE/.test(s) && /FOLD TO AN ALL-IN/i.test(s), "K9o by the keyboard raises and folds to an all-in: " + s.slice(0, 80));

  /* the big blind against all-ins */
  await page.click('.seats button[data-set=\'{"seat":5}\']');
  let x = await st();
  ok(x.line === "allin" && x.who.length === 1 && x.who[0] === 4, "the big blind starts against an all-in from the nearest seat: " + JSON.stringify([x.line, x.who]));
  await page.click('.sub button[data-who="3"]'); await page.click('.sub button[data-who="4"]');
  x = await st();
  ok(JSON.stringify(x.who) === "[3]", "all-in from the button only: " + JSON.stringify(x.who));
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
  ok(x.line === "raise" && x.who.length === 1, "a raise has one raiser: " + JSON.stringify(x.who));
  await page.click('.sub button[data-who="2"]'); await page.click('button[data-caller="3"]'); await page.click('button[data-set=\'{"size":2.5}\']');
  s = await slab();
  ok(/CO raise to 2.5bb, BTN called/.test(s) && /The call's price\s*\d+%/.test(s), "a raise and a caller: " + s.slice(0, 90));
  await same("against a raise and a caller");
  /* limpers */
  await page.click('button[data-set=\'{"line":"limp"}\']');
  s = await slab();
  ok(/only called/.test(s), "behind a limper: " + s.slice(0, 70));
  const limp = await codes();
  ok(limp.every((c) => c === "CHECK" || c === "ALLIN"), "the big blind behind a limper checks or moves in, never folds");
  await same("behind a limper");

  /* the kinds of player */
  await page.click('.seats button[data-set=\'{"seat":3}\']');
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
  ok((await page.$$eval("#chart .cell.moved", (els) => els.length)) > 20, "the chart marks what would go in against solid players");
  await same("the bubble against unknown players");
  await page.click('button[data-all="std"]');
  await settle();
  const solid = await count();
  s = await slab();
  ok(/Counted: every other player is solid\./.test(s) && !/Against solid players/.test(s), "solid players are counted, and there is nothing to set them against: " + s.slice(-100));
  ok(unknown < solid - 20, `on the bubble far fewer all-ins against unknown players than against solid ones: ${solid} -> ${unknown} hands`);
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
  ok(errors.length === 0, "the page raised no errors: " + errors.join("; "));
  await browser.close();
  console.log(`${checks} checks, ${fails.length} failed`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
