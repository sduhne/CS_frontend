#!/usr/bin/env node
// The games the six-player page recorded (guide/six/record.js says what a record holds), read.
//
//   node tools/spin6_games.js sum   [FILE...]                     what the games came to: places, prizes, the plays that were said
//   node tools/spin6_games.js hands [FILE...] [--game ID] [--other]   every hand on a line (--other: only those played another way than the page said)
//   node tools/spin6_games.js check [FILE...] [--ask]             are the files whole; --ask: every hand asked of the coach again, as it answers today
//   node tools/spin6_games.js add   FILE... [--to PATH]           put the games with the ones kept in the repository (records/six/games.json)
//
// A FILE is what the page's "Download the file" gives, or its "Copy it" pasted into a file.  With no FILE the
// games kept in the repository are read.  Several files are read as one list: a game is known by its id.
//
// What a record is, and is not: it says what the page was asked and what it answered, hand by hand, and the
// place the game ended in.  A hand that was not entered is not in it, nor what the other players held, nor
// what happened after the flop: the poker site's own hand history has those.  A few games say next to nothing
// about results (one game swings by about one and a half buy-ins): "sum" says how much the games it has can show.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const six = path.join(ROOT, "guide", "six");
const R = require(path.join(six, "record.js"));
const KEPT = path.join(ROOT, "records", "six", "games.json");
const SWING = 1.5;                       // buy-ins: the standard deviation of one game for an even player (the playbook, "Three players or six")

/* the names the page knows: kinds of player and wheels (the coach's own lists; the tables are not loaded for them) */
let known = null;
function names() {
  if (!known) { const K = require(path.join(six, "coach.js")); known = {kinds: Object.keys(K.PROFILES), wheels: Object.keys(K.GAMES)}; }
  return known;
}

/* a file's games and what is wrong with it */
function load(file) {
  let data;
  try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return {file, games: null, problems: [`cannot be read (${e.message})`]}; }
  return {file, games: R.gamesOf(data), problems: R.problems(data, names())};
}
/* several files as one list of games */
function collect(files) {
  const read = files.map(load), bad = read.filter((r) => !r.games);
  if (bad.length) throw new Error(bad.map((r) => `${r.file}: ${r.problems.join("; ")}`).join("\n"));
  return {read, games: R.merge(read.map((r) => r.games))};
}

/* ---------- what the games came to ---------- */

const pad = (text, n) => String(text).padEnd(n);
const lead = (text, n) => String(text).padStart(n);
/* a number with its sign, without the zeros after its last decimal (a whole number keeps its own: 50, not 5) */
function signed(x, digits) {
  const fixed = Math.abs(x).toFixed(digits == null ? 2 : digits), text = fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
  return (Number(text) === 0 ? "" : x > 0 ? "+" : "-") + text;
}
const pct = (x) => Math.round(100 * x) + "%";
/* the day a game started, where it was played (zone: the browser's minutes behind UTC) */
const local = (g, t) => { const d = new Date(Number(t) - (Number(g.zone) || 0) * 60000); return isNaN(d) ? null : d.toISOString(); };       // (a file may hold any number)
const day = (g) => (local(g, g.started) || "????-??-??").slice(0, 10);
const clock = (g, t) => (local(g, t) || "????-??-??T??:??").slice(11, 16);

const STACKS = [["under 6bb", 0, 6], ["6 to 10bb", 6, 10], ["10 to 15bb", 10, 15], ["15bb or more", 15, Infinity]];
const SPOTS = {open: "first in", limp: "players only called", raise: "a raise before you", allin: "an all-in before you", re_allin: "you raised, then an all-in"};

/* the hands of a list of games, each with its game and what was said of it against the page */
function handsOf(games) {
  const out = [];
  for (const g of games) for (const h of g.hands) out.push({g, h, j: R.judge(h)});
  return out;
}
/* rows of a table: the hands that fall under each name */
function tally(rows, keyOf, order) {
  const none = () => ({hands: 0, said: 0, same: 0, fine: 0, other: 0, lost: 0, unpriced: 0});
  const by = new Map(order.map((k) => [k, none()]));
  for (const r of rows) {
    if (!r.h.hand) continue;
    const key = keyOf(r.h);
    if (!by.has(key)) by.set(key, none());
    const t = by.get(key);
    t.hands++;
    if (!r.j) continue;
    t.said++;
    if (r.j.same) t.same++; else if (r.j.fine) t.fine++; else { t.other++; if (r.j.cost == null) t.unpriced++; else t.lost += r.j.cost; }
  }
  return Array.from(by).filter(([, t]) => t.hands > 0);
}
function table(title, rows) {
  if (!rows.length) return [];
  const out = [`  ${pad(title, 28)}${lead("hands", 6)}${lead("said", 6)}${lead("page's", 8)}${lead("as good", 9)}${lead("another", 9)}${lead("given up", 10)}`];
  for (const [name, t] of rows) out.push(`  ${pad("  " + name, 28)}${lead(t.hands, 6)}${lead(t.said, 6)}${lead(t.same, 8)}${lead(t.fine, 9)}${lead(t.other, 9)}${lead(t.other > t.unpriced ? t.lost.toFixed(2) + "bb" + (t.unpriced ? "*" : "") : t.unpriced ? "*" : "", 10)}`);
  return out;
}

function sum(games) {
  const out = [], s = R.summary(games);
  if (!games.length) return ["No games."];
  const wheels = new Map();
  for (const g of games) wheels.set(g.game, (wheels.get(g.game) || 0) + 1);
  out.push(`${s.games} game${s.games === 1 ? "" : "s"}, ${day(games[0])}${games.length > 1 && day(games[games.length - 1]) !== day(games[0]) ? " to " + day(games[games.length - 1]) : ""}` +
           ` (${Array.from(wheels).map(([w, n]) => `${w} ${n}`).join(", ")})`);
  out.push("");
  const placed = games.filter((g) => g.place >= 1);
  out.push(`Places    ${s.placed ? R.ORDINAL.map((o, i) => `${o} ${s.places[i]}`).join(" \u00b7 ") : "none said"}${s.games > s.placed ? `   (${s.games - s.placed} without a place)` : ""}`);
  if (placed.length) {
    const n = placed.length, even = placed.reduce((a, g) => a + g.prizes.length / 6, 0) / n, back = placed.reduce((a, g) => a + g.prizes.reduce((x, y) => x + y, 0) / 6, 0) / n;
    const nets = placed.map((g) => (g.prize || 0) - 1), mean = s.net / n;
    const sd = n >= 30 ? Math.sqrt(nets.reduce((a, x) => a + (x - mean) * (x - mean), 0) / (n - 1)) : SWING;
    out.push(`Money     in the money ${s.paid} of ${n} (${pct(s.paid / n)}; an even player at these wheels: ${pct(even)})`);
    out.push(`          prizes of ${s.won} buy-ins for ${n} paid in: ${signed(s.net)}, ${signed(100 * mean, 0)}% of a buy-in a game`);
    out.push(`          an even player gets ${signed(100 * (back - 1), 0)}% with the wheels these games had, and -7% over all wheels`);
    out.push(`          ${n} game${n === 1 ? "" : "s"} place${n === 1 ? "s" : ""} that within about ${Math.round(100 * sd / Math.sqrt(n))} points either way (one standard error; one game swings by about ${sd.toFixed(1)} buy-ins)`);
    const money = new Map();
    for (const g of placed) if (g.buyin > 0) { const m = money.get(g.buyin) || {n: 0, net: 0}; m.n++; m.net += ((g.prize || 0) - 1) * g.buyin; money.set(g.buyin, m); }
    if (money.size) out.push("          " + Array.from(money).sort((a, b) => a[0] - b[0]).map(([b, m]) => `$${b} \u00d7${m.n}: ${m.net < 0 ? "-" : "+"}$${Math.abs(m.net).toFixed(2)}`).join("   ") +
                             (placed.some((g) => !(g.buyin > 0)) ? `   (${placed.filter((g) => !(g.buyin > 0)).length} without a buy-in)` : ""));
  }
  out.push(`Hands     ${s.hands} put away (${(s.hands / s.games).toFixed(1)} a game), ${s.cards} with cards, ${s.answered} with the page's answer`);
  const timed = games.filter((g) => g.ended > g.started);
  if (timed.length) out.push(`          a game took ${(timed.reduce((a, g) => a + (g.ended - g.started), 0) / timed.length / 60000).toFixed(1)} minutes from the start of the record to its end`);
  out.push(`Plays     ` + (s.said ? `said in ${s.said} hand${s.said === 1 ? "" : "s"}: the page's in ${s.same}, as good in ${s.fine}, another in ${s.other}` +
           (s.other ? ` (${s.lost.toFixed(2)}bb given up${s.unpriced ? `; ${s.unpriced} the page cannot price` : ""})` : "") : "none said"));
  const rows = handsOf(games);
  if (s.said) {
    out.push("");
    out.push(...table("By what happened", tally(rows, (h) => SPOTS[h.line] || h.line, Object.values(SPOTS))));
    out.push(...table("By seat", tally(rows, (h) => R.seatNames(h.n)[h.seat], ["UTG", "HJ", "CO", "BTN", "SB", "BB"])));
    out.push(...table("By your stack", tally(rows, (h) => STACKS.find(([, lo, hi]) => h.stacks[h.seat] >= lo && h.stacks[h.seat] < hi)[0], STACKS.map((r) => r[0]))));
    out.push(...table("By players at the table", tally(rows, (h) => `${h.n} players`, [6, 5, 4, 3, 2].map((n) => `${n} players`))));
    if (s.unpriced) out.push("  * with plays the page cannot price: a fold or a call where it raises small without the all-in earning, a call or a fold of a small raise");
    const worst = rows.filter((r) => r.j && !r.j.same && !r.j.fine && r.j.cost > 0).sort((a, b) => b.j.cost - a.j.cost).slice(0, 8);
    if (worst.length) {
      out.push("", "  The costliest (big blinds' worth of prize money, as the page counted it then)");
      for (const r of worst) out.push(`  ${lead(r.j.cost.toFixed(2), 6)}bb  ${r.g.id} hand ${r.h.no}: ${R.words(r.h).replace(/ \(\d+\.\d+bb given up\)$/, "")}`);
    }
  }
  /* asked: the page asked who it was and was not told (from page 12); before, its own guess stood and was answered */
  const asked = rows.filter((r) => r.h.hand && r.h.asked).length;
  const unset = rows.filter((r) => r.h.hand && !r.h.set && !r.h.asked && r.h.line !== "open").length, firstIn = rows.filter((r) => r.h.hand && !r.h.set && r.h.line === "open").length;
  out.push("", `  What happened before you was chosen by hand in ${rows.filter((r) => r.h.hand && r.h.set).length} of ${s.cards} hands with cards. In ${firstIn} the page's "nobody in" stood` +
               (unset ? ` and in ${unset} its first guess for the big blind` : "") + ": folded to you, or not touched; the record cannot tell which." +
               (asked ? ` In ${asked} the page asked who had moved all-in, raised or called and was not told: it gave no answer there.` : ""));
  return out;
}

/* ---------- every hand on a line ---------- */

/* The blinds a hand was played at, read off its stacks: the chips in play never change, so the big blind is
   those chips over the big blinds on the table.  " (15/30)"; " (~50/100)" where the stacks are between two
   levels (the nearer one); nothing for a wheel that is not known. */
function blindsAt(h) {
  const K = require(path.join(six, "coach.js"));
  if (typeof h.game !== "string" || !Object.prototype.hasOwnProperty.call(K.GAMES, h.game) || !Array.isArray(h.stacks)) return "";
  const lv = K.blindsOf(h.game, h.stacks), bb = K.BLINDS[lv.level];
  return `  (${lv.exact ? "" : "~"}${bb / 2}/${bb})`;
}
function hands(games, opt) {
  const out = [];
  for (const g of games) {
    if (opt.game && g.id !== opt.game) continue;
    const rows = g.hands.filter((h) => { if (!opt.other) return true; const j = R.judge(h); return j && !j.same && !j.fine; });
    if (opt.other && !rows.length) continue;
    const how = g.place ? `${R.ORDINAL[g.place - 1]}${g.prize ? `, ${g.prize} buy-ins` : ", no prize"}` : "no place said";
    out.push(`${g.id}  ${day(g)} ${clock(g, g.started)}  ${g.game}  ${how}  ${g.hands.length} hand${g.hands.length === 1 ? "" : "s"}${g.buyin ? `  $${g.buyin}` : ""}${g.note ? `  "${g.note}"` : ""}`);
    for (const h of rows) out.push(`  ${lead(h.no, 2)}  ${clock(g, h.t)}  ${R.words(h)}${blindsAt(h)}`);
  }
  return out.length ? out : ["No hands."];
}

/* ---------- a hand asked of the coach again ---------- */

let ctx = null;
function coach() {
  if (!ctx) {
    const S = require(path.join(six, "engine.js")), K = require(path.join(six, "coach.js"));
    const E = S.create(require(path.join(six, "eq.js")), require(path.join(six, "three.js")));
    ctx = {E, K, C: K.create(E), tables: new Map(), mains: new Map()};
  }
  return ctx;
}
/* the table of a hand, as the page makes it (six.js, tableOf): solved once for all the questions about it, and
   the game without a raise shared by tables that differ only in the kinds of player */
function tableOf(h, kinds) {
  const {K, C, tables, mains} = coach(), P = K.PROFILES, prizes = K.GAMES[h.game].prizes;
  const kindFor = (p) => { const o = {bet: P[p].bet, call: P[p].call}; for (const k of ["chips", "floor", "safe", "often"]) if (P[p][k] != null) o[k] = P[p][k]; return o; };
  const profiles = kinds.map((p, k) => (k === h.seat || p === "std" ? null : kindFor(p)));
  const base = JSON.stringify([h.stacks, prizes]), key = base + JSON.stringify(profiles);
  let t = tables.get(key);
  if (!t) {
    if (tables.size > 8) tables.delete(tables.keys().next().value);
    t = C.table({stacks: h.stacks, prizes, profiles});
    if (mains.has(base)) t.runs.set("main", mains.get(base));
    else { if (mains.size > 8) mains.delete(mains.keys().next().value); mains.set(base, t.main()); }
    tables.set(key, t);
  }
  return t;
}
/* the page's answer for a recorded hand as the coach gives it today, in the record's own form; null: nothing to
   decide there, or a wheel or a kind of player the coach no longer has */
function askAgain(h) {
  const {E, K} = coach(), has = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);       // a file may name anything
  if (!h.hand || !has(K.GAMES, h.game) || h.kinds.some((k, s) => s !== h.seat && !has(K.PROFILES, k))) return null;
  const q = {hero: h.seat, line: h.line};
  if (h.line === "allin" || h.line === "re_allin") q.from = h.who.slice();
  if (h.line === "raise") { q.from = h.who.slice(); q.size = h.size; }
  if (h.line === "limp") q.limpers = h.who.slice();
  if (h.line === "re_allin") q.size = h.size;
  const solved = (kinds) => { const a = tableOf(h, kinds).ask(q); while (!a.step(1000)) { /* until it is solved */ } return a.answer(); };
  const out = solved(h.kinds);
  if (out.none) return null;
  const i = E.HAND_INDEX[h.hand], other = h.kinds.some((k, s) => s !== h.seat && k !== "std");
  const base = other ? solved(h.kinds.map(() => "std")) : null;
  return R.answer({play: out.code[i], delta: out.delta[i], close: out.close[i], near: out.near[i], size: out.size, solid: base && !base.none ? base.code[i] : null, line: h.line});
}
/* the hand a recorded hand was when it was first in: asked at the table its answer first in was seen at */
function firstOf(h) {
  const t = h.first.at || h, f = Object.assign({}, h, {line: "open", game: t.game, stacks: t.stacks, kinds: t.kinds, page: h.first, first: undefined});
  delete f.who; delete f.size;
  return f;
}
/* every hand with cards asked again: what differs from the answer the record holds.  firsts: the answers first
   in of hands that went on, asked again as well. */
function again(games, say) {
  const out = {asked: 0, same: 0, moved: [], filled: [], skipped: 0, unsaid: 0, firsts: {asked: 0, same: 0}};
  /* true: as then */
  const set = (at, then, now, line) => {
    if (!then) out.filled.push(`${at}: no answer then, now ${R.playWord(now.play, line)} (${signed(now.delta)}bb)`);
    else if (R.said(now.play, line) !== R.said(then.play, line)) out.moved.push(`${at}: then ${R.playWord(then.play, line)} (${signed(then.delta)}bb), now ${R.playWord(now.play, line)} (${signed(now.delta)}bb)`);
    else if (Math.abs(now.delta - then.delta) > 0.0015) out.moved.push(`${at}: ${R.playWord(now.play, line)} then and now, worth ${signed(then.delta)}bb then and ${signed(now.delta)}bb now`);
    else return true;
    return false;
  };
  for (const g of games) for (const h of g.hands) {
    if (!h.hand) continue;
    /* the page had asked who it was and was not told: there was no question, and there is none to ask again */
    if (h.asked && !h.page) { out.unsaid++; continue; }
    const now = askAgain(h);
    if (!now) { out.skipped++; continue; }
    out.asked++;
    const at = `${g.id} hand ${h.no}: ${R.words(Object.assign({}, h, {page: null, did: null}))}`;
    if (set(at, h.page, now, h.line)) out.same++;
    if (h.first) {
      const f = firstOf(h), then = askAgain(f);
      if (then) { out.firsts.asked++; if (set(`${at}, first in${h.first.at ? " (at " + f.stacks.join("/") + "bb)" : ""}`, h.first, then, "open")) out.firsts.same++; }
    }
    if (say && out.asked % 10 === 0) say(`${out.asked} hands asked`);
  }
  return out;
}

/* ---------- the games kept in the repository ---------- */

function add(files, to) {
  const kept = fs.existsSync(to) ? load(to) : {file: to, games: [], problems: []};
  if (!kept.games) throw new Error(`${to}: ${kept.problems.join("; ")}`);
  const read = files.map(load), bad = read.filter((r) => !r.games || r.problems.length);
  if (bad.length) throw new Error(bad.map((r) => `${r.file}:\n  ${r.problems.join("\n  ")}`).join("\n") + "\nNothing was added.");
  const before = new Map(kept.games.map((g) => [g.id, JSON.stringify(g)]));
  const all = R.merge([kept.games].concat(read.map((r) => r.games)));
  let fresh = 0, changed = 0;
  for (const g of all) { if (!before.has(g.id)) fresh++; else if (before.get(g.id) !== JSON.stringify(g)) changed++; }
  if (fresh || changed || !fs.existsSync(to)) {
    fs.mkdirSync(path.dirname(to), {recursive: true});
    fs.writeFileSync(to, R.write(R.file(all, {now: Date.now(), page: all.reduce((p, g) => Math.max(p, g.page || 0), 0)})));
  }
  return {fresh, changed, all: all.length, same: read.reduce((a, r) => a + r.games.length, 0) - fresh - changed};
}

function main(argv) {
  const cmd = argv[0], files = [], opt = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--game" || a === "--to") opt[a.slice(2)] = argv[++i];
    else if (a === "--other" || a === "--ask") opt[a.slice(2)] = true;
    else if (a.startsWith("--")) throw new Error(`${a}: not an option of this tool`);
    else files.push(a);
  }
  if (cmd === "add") {
    if (!files.length) throw new Error("add: name the file the page gave you");
    const to = opt.to || KEPT, r = add(files, to);
    console.log(`${path.relative(process.cwd(), to) || to}: ${r.all} game${r.all === 1 ? "" : "s"} (${r.fresh} new, ${r.changed} put right, ${r.same} there already)`);
    return 0;
  }
  if (!["sum", "hands", "check"].includes(cmd)) {
    console.log(fs.readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
    return cmd ? 1 : 0;
  }
  if (!files.length) {
    if (!fs.existsSync(KEPT)) { console.log(`No games are kept yet (${path.relative(process.cwd(), KEPT)}): name a file the page gave you.`); return 0; }
    files.push(KEPT);
  }
  const {read, games} = collect(files);
  if (cmd === "sum") console.log(sum(games).join("\n"));
  else if (cmd === "hands") console.log(hands(games, opt).join("\n"));
  else {
    let wrong = 0;
    for (const r of read) {
      console.log(`${r.file}: ${r.games.length} game${r.games.length === 1 ? "" : "s"}, ${r.games.reduce((a, g) => a + (Array.isArray(g.hands) ? g.hands.length : 0), 0)} hands` + (r.problems.length ? "" : ": as the page writes it"));
      for (const p of r.problems) console.log(`  ${p}`);
      wrong += r.problems.length;
    }
    if (opt.ask && !wrong) {
      const a = again(games, process.stderr.isTTY ? (text) => process.stderr.write(`\r${text}`) : null);
      if (process.stderr.isTTY) process.stderr.write("\r");
      console.log(`${a.asked} hand${a.asked === 1 ? "" : "s"} asked again: ${a.same} as then, ${a.moved.length} another way, ${a.filled.length} that had no answer` + (a.skipped ? `, ${a.skipped} not asked (nothing to decide, or a wheel or kind of player the coach no longer has)` : "") +
                  (a.unsaid ? `, ${a.unsaid} where the page had asked who it was and was not told` : "") +
                  (a.firsts.asked ? `; ${a.firsts.asked} answer${a.firsts.asked === 1 ? "" : "s"} first in of hands that went on: ${a.firsts.same} as then` : ""));
      for (const line of a.moved.concat(a.filled)) console.log(`  ${line}`);
    }
    return wrong ? 1 : 0;
  }
  return 0;
}

module.exports = {load, collect, sum, hands, blindsAt, coach, tableOf, askAgain, firstOf, again, add, KEPT};
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
