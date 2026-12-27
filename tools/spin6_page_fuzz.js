// Random taps on the Spin & Gold 6-max page while games are recorded, in a headless browser:
//     NODE_PATH=$(npm root -g) node tools/spin6_page_fuzz.js [seed] [taps] [page.html]
// tools/spin6_page_check.js walks the page along a written path; this one taps at random (cards, what happened,
// stacks, kinds of player, players out, the wheel, Reset and Undo, Next hand before the answer is there, Take
// back, Finish and a place, a reload in the middle, kept games opened and deleted) and after every tap holds
// the record to its rules: the store holds what the window holds, the game being recorded and the file are
// what guide/six/record.js says they are, the line under the bar counts the hands, nothing odd is on the
// page.  At the end every recorded answer is asked again of the coach in Node.  A seed gives the same taps
// again; 400 taps take about four minutes.  It needs Playwright with Chromium, like the page check.
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const Record = require(path.join(ROOT, "guide/six/record.js")), Coach = require(path.join(ROOT, "guide/six/coach.js")), Games = require(path.join(ROOT, "tools/spin6_games.js"));
const KNOWN = {kinds: Object.keys(Coach.PROFILES), wheels: Object.keys(Coach.GAMES)};
const seed0 = +(process.argv[2] || 1), TAPS = +(process.argv[3] || 400), FILE = process.argv[4] || path.join(ROOT, "guide/index.html");
let seed = seed0 >>> 0;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
/* as text, whatever the order of the keys */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}});
  const page = await ctx.newPage();
  const errors = [], log = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.goto("file://" + path.resolve(FILE));
  const settle = () => page.waitForFunction(() => window.MenloSix && window.MenloSix.settled(), null, {timeout: 120000});
  await settle();
  const fails = [];
  const fail = (what) => { fails.push(what); console.log("  FAILED after " + log.length + " taps: " + what + "\n    last taps: " + log.slice(-8).join(" | ")); };

  /* the record's own rules, after any tap */
  async function hold() {
    const s = await page.evaluate(() => {
      const r = window.MenloSix.record(), get = (n) => { try { return JSON.parse(localStorage.getItem(n)); } catch (e) { return "unreadable"; } };
      return {rec: JSON.parse(JSON.stringify(r)), now: get("menlo.six.game.v1"), games: get("menlo.six.games.v1"), state: JSON.parse(JSON.stringify(window.MenloSix.state())),
              text: window.MenloSix.text(), bar: document.querySelector("#rec").innerText.replace(/\s+/g, " ").trim(), drill: document.querySelector("#btn-drill").innerText.trim(),
              odd: (document.querySelector("#guide").innerText.match(/undefined|NaN|\[object|null/) || [null])[0],
              wide: document.documentElement.scrollWidth - window.innerWidth};
    });
    const {rec, state} = s;
    if (s.odd) fail("the page says " + s.odd);
    if (s.wide > 0) fail("the page is wider than the window by " + s.wide);
    if (rec.lostGames || rec.lostNow) fail("a write failed");
    /* the store holds what the window holds (what is known of the hand on the page is written with the next keep) */
    const bare = (g) => { if (!g) return g; const c = Object.assign({}, g); delete c.pending; return c; };
    const stored = s.now === null ? null : s.now && s.now.cur;
    if (rec.cur || stored) {
      const a = JSON.stringify(bare(rec.cur)), b = JSON.stringify(bare(stored));
      /* a hand whose answer is owed is written when the answer comes: until then only the answers may differ */
      const strip = (t) => t.replace(/"page":(null|\{[^}]*\})/g, '"page":0');
      if (a !== b && strip(a) !== strip(b)) fail("the game being recorded: the store and the window differ\n      window " + a.slice(0, 300) + "\n      store  " + (b || "").slice(0, 300));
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
      if (!/^(Recording hand \d+|How did the game end)/i.test(s.bar)) fail("recording, and the line under the bar says: " + s.bar.slice(0, 60));
      const want = rec.cur.hands.length + 1;
      if (/^Recording hand/.test(s.bar) && !new RegExp("^Recording hand " + want + " ").test(s.bar)) fail("the line counts hand " + s.bar.slice(0, 20) + ", the record has " + rec.cur.hands.length);
    } else if (/^Recording|How did the game end/i.test(s.bar)) fail("not recording, and the line under the bar says: " + s.bar.slice(0, 60));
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
    if (errors.length) { fail(errors.join("; ")); errors.length = 0; }
    return s;
  }

  /* one of the elements that can be tapped, tapped in the page itself: the page may draw itself again at any moment */
  const tap = async (sel, what) => {
    const hit = await page.evaluate(([q, x]) => {
      const els = Array.from(document.querySelectorAll(q)).filter((e) => e.offsetParent !== null && !e.disabled);
      if (!els.length) return null;
      const el = els[Math.floor(x * els.length)];
      el.click();
      return el.dataset.rec || el.dataset.set || el.innerText.trim().slice(0, 12);
    }, [sel, rnd()]);
    if (hit == null) return false;
    log.push((what || sel) + " (" + hit + ")");
    return true;
  };
  let started = 0, finished = 0, put = 0;
  for (let k = 0; k < TAPS && fails.length < 5; k++) {
    const s = await page.evaluate(() => ({cur: !!window.MenloSix.record().cur, hands: window.MenloSix.record().cur ? window.MenloSix.record().cur.hands.length : 0, games: window.MenloSix.record().games.length,
                                          form: !!document.querySelector(".recform:not(.done)"), cards: window.MenloSix.handIndex(window.MenloSix.state()) != null}));
    const r = rnd();
    let done = false;
    if (!s.cur && r < 0.25) { done = await tap('[data-rec="start"]', "start"); if (done) started++; }
    else if (s.form) {
      if (r < 0.55) { done = await tap(`#rec [data-rec="place:${Math.floor(rnd() * 7)}"]`, "place"); if (done) finished++; }
      else if (r < 0.65) done = await tap('#rec [data-rec="drop"]', "drop");
      else if (r < 0.8) done = await tap('#rec [data-rec="form"]', "back to the game");
    }
    else if (s.cur && r < 0.07 && s.hands >= 3) done = await tap('#btn-drill', "finish");
    else if (s.cur && r < 0.30) { if (!s.cards) { await tap("button.key[data-rank]", "rank"); await tap("button.key[data-rank]", "rank"); } done = await tap("#btn-next", "next"); if (done) put++; }
    else if (s.cur && r < 0.40) done = await tap(".played .chip", "you played");
    else if (s.cur && r < 0.45) done = await tap('#rec [data-rec="back"]', "take back");
    else if (r < 0.50) done = await tap(".planrow", "the hand goes on");
    else if (r < 0.53) { log.push("reload"); await page.reload(); await settle(); done = true; }
    else if (r < 0.56) done = await tap("#btn-reset", "reset or undo");
    else if (r < 0.60) done = await tap('button[data-out]', "a player out");
    else if (r < 0.63) done = await tap('button[data-act="more"], button[data-act="fewer"]', "players");
    else if (r < 0.68) done = await tap('.sub button[data-who], button[data-caller], button[data-set*="line"], button[data-set*="size"]', "what happened");
    else if (r < 0.72) done = await tap('button[data-set*="game"]', "wheel");
    else if (r < 0.76) done = await tap('.seats button[data-set*="seat"]', "seat");
    else if (r < 0.80) done = await tap('button[data-prof], button[data-all]', "kind");
    else if (r < 0.84) done = await tap('button[data-less], button[data-more], button[data-preset]', "stack");
    else if (r < 0.87 && !s.cur) done = await tap('#games .ghead, #games button.hrow, .played.view .mini, #games [data-rec^="paid:"], #games [data-rec^="buyin:"], #rec [data-rec^="fix:"]', "kept games");
    else if (r < 0.88 && !s.cur && s.games > 3) done = await tap('#games [data-rec^="del:"]', "delete a game");
    else if (r < 0.90 && !s.cur) done = await tap("#btn-drill", "drill");
    else if (r < 0.92) { const key = pick(["n", "a", "k", "7", "s", "o", "Backspace"]); log.push("key " + key); await page.keyboard.press(key); done = true; }
    if (!done) { await tap("button.key[data-rank], [data-hand], .suit button", "cards"); }
    if (rnd() < 0.6) await settle();                       // often the next tap comes before the answer
    await hold();
  }
  await settle();
  await page.waitForFunction(() => { const r = window.MenloSix.record(); return (!r.cur || r.cur.hands.every((q) => !q.hand || q.page)) && r.games.every((g) => g.hands.every((q) => !q.hand || q.page)); }, null, {timeout: 120000}).catch(() => fail("an answer that was owed never came"));
  const end = await hold();
  /* every answer in the file, asked again of the coach in Node */
  const file = JSON.parse(end.text), hands = file.games.reduce((a, g) => a + g.hands.filter((q) => q.hand).length, 0);
  const t = Date.now(), again = Games.again(file.games);
  if (again.moved.length) fail(`${again.moved.length} recorded answers are not the coach's: ` + JSON.stringify(again.moved.slice(0, 3)));
  console.log(`seed ${seed0}: ${log.length} taps, ${started} games started, ${finished} finished, ${put} hands put away; kept ${file.games.length} games with ${hands} hands with cards; asked again ${again.asked}: ${again.same} as then, ${again.moved.length} another way, ${again.filled.length} had no answer (${Date.now() - t} ms); ${fails.length} failed`);
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
