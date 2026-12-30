// The quick views' spot (guide/six/spot.js): what both pages make of the taps.
//     node tools/quick_spot_test.js
// A spot is who is in the pot and which stacks were said; from it come the table and the question the coach is
// asked.  These tests hold that to its rules by hand-made cases, and then ask the two coaches about tables made
// by it: a spot the tables have must be answered as the tables answer it.
"use strict";
const path = require("path");
const assert = require("assert");
const root = path.join(__dirname, "..", "guide");
const SP = require(path.join(root, "six", "spot.js"));

const NAMES = ["UTG", "HJ", "CO", "BTN", "SB", "BB"];
const commits = (size, stack) => size >= 0.4 * stack;
const OPT = {least: 2, most: 6, sizes: [2, 2.5, 3, 4], commits, stacks: [2, 3, 4, 5, 6, 8, 10, 12, 15, 20], raise: 2, raiseFrom: 4};
const spot = (over) => SP.fix(Object.assign({n: 6, seat: 3, line: "open", who: [], stack: 10, their: {}, rest: null, size: 2}, over), OPT);
let count = 0;
const test = (name, fn) => { fn(); count++; console.log("ok   " + name); };

test("a spot is put right: the seat, the line, the seats it can be about, the stacks", () => {
  assert.deepStrictEqual(spot({n: 44, seat: -3}).n, 6);
  assert.strictEqual(spot({n: 44, seat: -3}).seat, 0);
  assert.strictEqual(spot({seat: 0, line: "allin"}).line, "open", "the first seat has nobody before it");
  assert.strictEqual(spot({seat: 5, line: "open"}).line, "allin", "in the big blind somebody is always in");
  assert.strictEqual(spot({seat: 5, line: "mine"}).line, "allin", "nobody is left to move in over the big blind's raise");
  assert.strictEqual(spot({line: "shout"}).line, "open");
  assert.deepStrictEqual(spot({line: "allin", who: [2, 1, 1, 3, 9, "x"]}).who, [1, 2], "seats before you, each once, in the order of play");
  assert.deepStrictEqual(spot({line: "mine", who: [5, 2, 4]}).who, [4, 5], "after your own raise the seats behind you");
  assert.deepStrictEqual(spot({seat: 1, line: "allin"}).who, [0], "where only one seat can be meant it is the one");
  assert.deepStrictEqual(spot({n: 2, seat: 1, line: "raise"}).who, [0]);
  assert.strictEqual(spot({stack: 7.3}).stack, 7, "a stack is a stack of the ladder");
  assert.strictEqual(spot({stack: "many"}).stack, 10);
  assert.deepStrictEqual(spot({their: {1: 6, 3: 4, 9: 5, 2: 6.6, x: 3}}).their, {1: 6}, "no stack for your own seat, a seat that is not there, or off the ladder");
  assert.strictEqual(spot({rest: 13.3}).rest, null);
  assert.strictEqual(spot({size: 7}).size, 2);
});

test("in a raise the first seat tapped is the raiser, and the raiser tapped again takes the raise away", () => {
  const s = spot({seat: 5, line: "raise"});
  assert.ok(SP.asks(s));
  SP.toggle(s, 2); SP.fix(s, OPT);
  assert.deepStrictEqual(s.who, [2]);
  SP.toggle(s, 3); SP.toggle(s, 0); SP.fix(s, OPT);
  assert.deepStrictEqual(s.who, [2, 0, 3], "the raiser first, then the callers in the order of play, a caller before him among them");
  assert.strictEqual(SP.before(s, NAMES), "CO raised to 2bb, UTG and BTN called");
  assert.strictEqual(SP.did(s, 2), "raised"); assert.strictEqual(SP.did(s, 0), "called");
  SP.toggle(s, 0); SP.fix(s, OPT);
  assert.deepStrictEqual(s.who, [2, 3]);
  SP.toggle(s, 2); SP.fix(s, OPT);
  assert.deepStrictEqual(s.who, []);
  assert.ok(SP.asks(s));
  const a = spot({line: "allin", who: [1]});
  SP.toggle(a, 2); SP.toggle(a, 1); SP.fix(a, OPT);
  assert.deepStrictEqual(a.who, [2], "in the other lines a seat tapped again is out, and the others stay");
});

test("the stacks: yours, a player's own where it was said, every other player's where that was", () => {
  assert.deepStrictEqual(SP.stacks(spot({})), [10, 10, 10, 10, 10, 10]);
  assert.ok(SP.level(spot({})));
  const s = spot({line: "allin", who: [1], their: {1: 6, 4: 20}, rest: 12});
  assert.deepStrictEqual(SP.stacks(s), [12, 6, 12, 10, 20, 12]);
  assert.ok(!SP.level(s));
  assert.strictEqual(SP.before(s, NAMES), "HJ (6bb) all-in", "a stack is named where it is not yours");
  assert.strictEqual(SP.before(spot({line: "allin", who: [1, 2], rest: 10}), NAMES), "HJ and CO all-in");
  assert.strictEqual(SP.before(spot({seat: 5, line: "limp", who: [1, 4]}), NAMES), "HJ and SB called");
  assert.strictEqual(SP.before(spot({seat: 2, line: "mine", who: [4]}), NAMES), "you raised, SB all-in");
  assert.strictEqual(SP.before(spot({line: "raise"}), NAMES), "a raise");
});

test("one stack for the table: the stack in play, and who has more chips than that", () => {
  /* nobody has more: every player has the stack, and the tables have the spot */
  assert.strictEqual(spot({}).cover, null);
  assert.strictEqual(spot({cover: "everybody"}).cover, null, "a word that is none of the two says nothing");
  /* they have more: the stack is yours, and each of the others has twice as many */
  const they = spot({stack: 6, cover: "they"});
  assert.deepStrictEqual(SP.stacks(they), [12, 12, 12, 6, 12, 12]);
  assert.ok(!SP.level(they) && SP.tabled(they, OPT) === null, "a table that is not level is solved");
  /* I have more: the stack is theirs, and you have twice as many */
  const me = spot({stack: 6, cover: "me", line: "allin", who: [1]});
  assert.deepStrictEqual(SP.stacks(me), [6, 6, 6, 12, 6, 6]);
  assert.strictEqual(SP.stackOf(me, 3), 12);
  assert.strictEqual(SP.before(me, NAMES), "HJ all-in", "a stack nobody said is not named");
  assert.strictEqual(SP.before(spot({stack: 6, cover: "they", line: "allin", who: [1]}), NAMES), "HJ all-in");
  /* twice the stack is a stack of the ladder; at its top there is no more */
  assert.strictEqual(SP.more(6), 12);
  assert.strictEqual(SP.more(9), 18);
  assert.strictEqual(SP.more(12), 25, "24 is no stack of the ladder: the nearest one");
  assert.strictEqual(SP.more(17), 35);
  assert.strictEqual(SP.more(60), 60);
  assert.ok(SP.level(spot({stack: 60, cover: "they"})));
  for (const x of SP.LADDER) assert.ok(SP.LADDER.includes(SP.more(x)) && SP.more(x) >= x, "more than " + x);
  /* a raise commits the raiser by his own chips: with twice the stack it takes twice the raise */
  assert.ok(SP.shoved(spot({stack: 5, line: "raise", who: [1], size: 2}), OPT));
  assert.ok(!SP.shoved(spot({stack: 5, cover: "they", line: "raise", who: [1], size: 2}), OPT));
  assert.ok(SP.shoved(spot({stack: 5, cover: "me", line: "raise", who: [1], size: 2}), OPT));
  /* once a stack was said for another player the stack is your own, and the word says nothing */
  const said = spot({stack: 6, cover: "they", their: {1: 9}});
  assert.strictEqual(said.cover, null);
  assert.ok(SP.said(said) && !SP.said(they));
  assert.deepStrictEqual(SP.stacks(said), [6, 9, 6, 6, 6, 6]);
  assert.strictEqual(spot({stack: 6, cover: "me", rest: 6}).cover, null);
  /* the word is part of the spot: another word, another key; and it stays for the next hand */
  assert.notStrictEqual(SP.key(they), SP.key(spot({stack: 6})));
  assert.notStrictEqual(SP.key(they), SP.key(spot({stack: 6, cover: "me"})));
  assert.strictEqual(SP.next(spot({stack: 6, cover: "they"})).cover, "they");
});

test("the question for the coach", () => {
  assert.deepStrictEqual(SP.query(spot({}), OPT), {hero: 3, line: "open"});
  assert.strictEqual(SP.query(spot({line: "allin"}), OPT), null, "nothing is asked while who it was is not said");
  assert.deepStrictEqual(SP.query(spot({line: "allin", who: [2, 0]}), OPT), {hero: 3, line: "allin", from: [0, 2]});
  assert.deepStrictEqual(SP.query(spot({line: "raise", who: [2, 0], size: 3}), OPT), {hero: 3, line: "raise", from: [2, 0], size: 3});
  assert.deepStrictEqual(SP.query(spot({line: "limp", who: [1]}), OPT), {hero: 3, line: "limp", limpers: [1]});
  assert.deepStrictEqual(SP.query(spot({seat: 2, line: "mine", who: [4]}), OPT, 2.5), {hero: 2, line: "re_allin", from: [4], size: 2.5});
  /* a raise that commits the raiser is his all-in: by his stack, not yours */
  assert.ok(SP.shoved(spot({line: "raise", who: [1], stack: 5}), OPT));
  assert.ok(!SP.shoved(spot({line: "raise", who: [1], stack: 6}), OPT));
  assert.ok(SP.shoved(spot({line: "raise", who: [1], stack: 20, their: {1: 5}}), OPT));
  assert.ok(!SP.shoved(spot({line: "raise", who: [1], stack: 4, their: {1: 20}}), OPT));
  assert.ok(SP.shoved(spot({line: "raise", who: [1], stack: 10, size: 4}), OPT));
  assert.deepStrictEqual(SP.query(spot({line: "raise", who: [1, 2], stack: 5}), OPT), {hero: 3, line: "allin", from: [1, 2]});
  assert.strictEqual(SP.lineOf(spot({line: "raise", who: [1], stack: 5}), OPT), "allin");
});

test("which spots the tables have: one line of three, one player in at most, every stack yours and one of theirs", () => {
  assert.deepStrictEqual(SP.tabled(spot({}), OPT), {line: "open", from: null, stack: 10});
  assert.deepStrictEqual(SP.tabled(spot({line: "allin", who: [1]}), OPT), {line: "allin", from: 1, stack: 10});
  assert.deepStrictEqual(SP.tabled(spot({line: "raise", who: [1]}), OPT), {line: "raise", from: 1, stack: 10});
  assert.deepStrictEqual(SP.tabled(spot({line: "raise", who: [1], stack: 5}), OPT), {line: "allin", from: 1, stack: 5}, "a raise that commits is read off the all-in's table");
  assert.deepStrictEqual(SP.tabled(spot({line: "raise", who: [1], stack: 10, size: 4}), OPT), {line: "allin", from: 1, stack: 10}, "... whatever its size");
  assert.deepStrictEqual(SP.tabled(spot({line: "raise", who: [1], stack: 3, size: 3}), OPT), {line: "allin", from: 1, stack: 3});
  assert.strictEqual(SP.tabled(spot({line: "raise", who: [1], stack: 3}), Object.assign({}, OPT, {commits: () => false})), null, "no table of a raise under raiseFrom");
  for (const over of [{line: "allin"}, {line: "allin", who: [1, 2]}, {line: "raise", who: [1, 2]}, {line: "raise", who: [1], size: 3}, {line: "limp", who: [1]}, {seat: 2, line: "mine", who: [4]},
                      {stack: 11}, {stack: 25}, {rest: 12}, {their: {5: 4}}, {line: "allin", who: [1], their: {1: 6}}]) {
    assert.strictEqual(SP.tabled(spot(over), OPT), null, JSON.stringify(over));
  }
  assert.deepStrictEqual(SP.tabled(spot({rest: 10, their: {5: 10}}), OPT), {line: "open", from: null, stack: 10}, "a stack said that is your own changes nothing");
});

test("a step along the ladder, and the next hand", () => {
  assert.strictEqual(SP.step(10, 1), 11); assert.strictEqual(SP.step(10, -1), 9); assert.strictEqual(SP.step(20, 1), 22); assert.strictEqual(SP.step(25, 1), 30);
  assert.strictEqual(SP.step(1, -1), 1); assert.strictEqual(SP.step(60, 1), 60); assert.strictEqual(SP.step(2, 1), 2.5); assert.strictEqual(SP.step(7.3, 1), 8);
  for (const x of OPT.stacks.concat([25])) assert.ok(SP.LADDER.includes(x), "the tables' stacks are on the ladder: " + x);
  const s = spot({line: "allin", who: [1], their: {1: 6, 4: 20, 0: 3}, rest: 12});
  SP.next(s); SP.fix(s, OPT);
  assert.strictEqual(s.seat, 2); assert.strictEqual(s.line, "open"); assert.deepStrictEqual(s.who, []);
  assert.deepStrictEqual(s.their, {3: 20, 5: 3}, "a stack goes with its player (the first seat is the big blind next); the stack of a player who was in the pot is forgotten");
  assert.strictEqual(s.rest, 12);
  assert.deepStrictEqual(SP.stacks(s), [12, 12, 10, 20, 12, 3]);
  const b = spot({seat: 0});
  SP.next(b); SP.fix(b, OPT);
  assert.strictEqual(b.seat, 5); assert.strictEqual(b.line, "allin", "the first seat is the big blind next, where somebody is always in");
});

test("the same spot has the same key, another spot another", () => {
  const a = spot({line: "allin", who: [1], their: {1: 6}}), b = spot({line: "allin", who: [1], their: {1: 6}, rest: 10});
  assert.strictEqual(SP.key(a), SP.key(b), "a stack said that is your own is the same table");
  const keys = new Set([{}, {seat: 2}, {n: 5}, {stack: 12}, {line: "allin", who: [1]}, {line: "allin", who: [2]}, {line: "allin", who: [1, 2]}, {line: "raise", who: [1]}, {line: "raise", who: [1], size: 3},
                        {line: "raise", who: [1, 2]}, {line: "raise", who: [2, 1]}, {line: "limp", who: [1]}, {rest: 12}, {their: {5: 4}}].map((o) => SP.key(spot(o))));
  assert.strictEqual(keys.size, 14);
});

/* The two coaches asked about tables made by the spot.  A spot the tables have is read off them by the page: the
   coach, asked the spot's own question at the spot's own table, must say what the table says. */
function atTables(name, Quick, tableOf, keyOf, opt) {
  test(name, () => {
    const E = tableOf.engine;
    const decode = (text) => { const codes = new Array(169); let i = 0; for (const m of text.matchAll(/([a-z])(\d*)/g)) for (let k = m[2] ? +m[2] : 1; k > 0; k--) codes[Quick.order[i++]] = Quick.letters[m[1]]; return codes; };
    let asked = 0;
    for (const over of [{}, {seat: 4, stack: 5}, {line: "allin", who: [1], stack: 8}, {seat: 5, line: "allin", who: [4], stack: 12}, {seat: 5, line: "raise", who: [3], stack: 15}, {seat: 4, line: "raise", who: [2], stack: 5},
                        {n: 3, seat: 2, line: "allin", who: [0], stack: 6}, {n: 4, seat: 1, stack: 10}]) {
      const s = SP.fix(Object.assign({n: 6, seat: 3, line: "open", who: [], stack: 10, their: {}, rest: null, size: 2}, over), opt), t = SP.tabled(s, opt);
      assert.ok(t, "the tables have it: " + JSON.stringify(over));
      const row = Quick.t[keyOf(s, t)], stacks = t.line === "raise" ? Quick.stacks.filter((x) => x >= Quick.raiseFrom) : Quick.stacks;
      assert.ok(row && row[stacks.indexOf(s.stack)], "a table for " + keyOf(s, t));
      const want = decode(row[stacks.indexOf(s.stack)]), a = tableOf(SP.stacks(s)).ask(SP.query(s, opt, 2));
      while (!a.step(1000)) { /* until it is solved */ }
      const got = a.answer().code;
      let off = 0;
      for (let h = 0; h < 169; h++) if (got[h] !== want[h]) off++;
      assert.strictEqual(off, 0, `${JSON.stringify(over)}: the coach and the table differ on ${off} hands`);
      asked++;
    }
    assert.strictEqual(asked, 8);
    void E;
  });
}
{
  const Spin6 = require(path.join(root, "six", "engine.js")), K = require(path.join(root, "six", "coach.js")), Quick = require(path.join(root, "six", "quick.js"));
  const E = Spin6.create(require(path.join(root, "six", "eq.js")), require(path.join(root, "six", "three.js"))), C = K.create(E);
  const tableOf = (stacks) => C.table({stacks, prizes: K.GAMES.x4.prizes, profiles: stacks.map(() => K.PROFILES.unknown)});
  tableOf.engine = E;
  atTables("Spin & Gold: the coach asked a spot's question at a spot's table says what the quick tables say", Quick, tableOf,
           (s, t) => `${s.n === 2 ? "h" : Quick.wheels.x4}|${s.n === 2 ? "any" : "unknown"}|${s.n}|${t.line}|${s.seat}|${t.line === "open" ? "" : t.from}`,
           Object.assign({}, OPT, {stacks: Quick.stacks, raise: Quick.raiseTo, raiseFrom: Quick.raiseFrom}));
}
{
  const Spin6 = require(path.join(root, "six", "engine.js")), G = require(path.join(root, "hyper", "coach.js")), Quick = require(path.join(root, "hyper", "quick.js"));
  const E = Spin6.create(require(path.join(root, "six", "eq.js")), require(path.join(root, "six", "three.js")), require(path.join(root, "hyper", "deck.js"))), C = G.create(E);
  const tableOf = (stacks) => C.table({stacks, ante: G.ANTE, tour: G.stageTour("near", stacks.length), profiles: stacks.map(() => G.PROFILES.unknown)});
  tableOf.engine = E;
  atTables("Daily Hyper: the coach asked a spot's question at a spot's table says what the quick tables say", Quick, tableOf,
           (s, t) => `near|unknown|${s.n}|${t.line}|${s.seat}|${t.line === "open" ? "" : t.from}`,
           Object.assign({}, OPT, {commits: G.commits, stacks: Quick.stacks, raise: Quick.raiseTo, raiseFrom: Quick.raiseFrom}));
}
console.log(`${count} tests passed`);
