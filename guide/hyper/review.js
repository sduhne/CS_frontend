/* What the reviews of the player's own Daily Hypers found, for the rules view.  Written by hand after a review
   of hand histories (tools/hyper_history.js), in words only: hands, stacks, how often, what it cost.  No
   tournament's or hand's number, no day, no amount of money, no player's code: the repository is public.

   The first review: two tournaments, three entries, the summary of one.  A cost is the page's own figure
   against players of whom nothing is known, in % of a buy-in.  Of a mistake: "short" is what to do in one
   line, for the list at the top of the view; "fix" the same at length, with the seat the hands are for;
   "rule" the rule of the view it belongs to.  After the next review this file is written again; the page
   shows what is here and adds nothing.

   {head, mistakes: [{title, tag, level: "bad" | "mid" | "low", short, hands: ["A6o", ...], seen, cost, fix, rule}],
    right: ["..."], note} */
(function (root) { var REVIEW = {
    head: "Two of your Daily Hypers, three entries: 100 decisions before the flop were asked, 92 of them the guide's play, 4 as good, 4 another. One of the four could be priced.",
    mistakes: [
      {level: "mid", tag: "The one that cost",
       title: "Calling an all-in with a small suited ace",
       hands: ["A5s"],
       seen: "Once: A5s on the button with 19 big blinds, a call of the hijack's all-in of about 8, early in the first one, with both blinds still to act.",
       cost: "About 8% of a buy-in in that hand by the guide's numbers. A fold against every kind of table.",
       short: "Button, 20 big blinds, hijack all-in of 8: 55+, A8s+, A9o+, KJs+. A small suited ace folds.",
       fix: "On the button with about 20 big blinds against a hijack all-in of about 8: play 55+, A8s+, A9o+ and KJs+ early on; near the money 77+ and ace-ten or better. A small suited ace folds: it is behind the hands that move in from there, and the blinds can still wake up.",
       rule: 3},
      {level: "low", tag: "Not priced",
       title: "A small raise where the hand is an all-in",
       hands: ["A9o", "Q5s", "ATo"],
       seen: "Three times, first in, with shorter stacks behind you: A9o on the button of five, Q5s in the small blind, ATo first of six. You raised small; for the stacks behind, the guide moves all-in.",
       cost: "Not priced: the guide cannot set a small raise against an all-in. By its numbers each of the three all-ins earned a seventh to a third of a big blind.",
       short: "Stacks behind you of 16 big blinds or less: a hand whose all-in earns moves in, no small raise.",
       fix: "When the biggest stack behind you has 16 big blinds or less (20 when you are in the small blind), the guide moves all-in with every hand whose all-in earns, however many chips you have yourself. Only queens or better and ace-king raise small, and with 13 or more behind you also the hands of the seat's range whose all-in does not earn. In Quick say the stacks of the players behind you, under The others: it then shows all-in or raise for that table.",
       rule: 1}
    ],
    right: [
      "92 of your 100 decisions were the guide's play, and 4 more as good.",
      "Short, first in: all 14 decisions with under 13 big blinds, outside the small blind, were the guide's play.",
      "Facing an all-in: 22 of 23 were the guide's play.",
      "In the money: 22 decisions, every one the guide's play."
    ],
    note: "From the hand histories of two tournaments, 101 hands, and the summary of one: a field of about 1,500 entries and a place in the money, a little past the hundredth. Only the play before the flop was read; small raises and calls of a raise are not priced. How many players were left at each hand is reckoned, not read, and the places paid are taken as 15 in 100. Two tournaments say little: every tournament's files add to it."
  };
  if (typeof module === "object" && module.exports) module.exports = REVIEW; else root.HYPER_REVIEW = REVIEW;
})(typeof self !== "undefined" ? self : this);
