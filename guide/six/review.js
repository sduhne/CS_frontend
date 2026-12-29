/* What the reviews of your own games found, for the Rules tab of the page: the mistakes that cost the most.

   Written by hand after a review of GGPoker's hand histories (PLAYBOOK.md, "Reading the hand history": the
   fourth review, all 44 games).  Hands and stacks in words, and nothing else: no game's number, no day, no
   amount, nobody's name.  A cost is the page's own figure against a table of unknown players, in % of a
   buy-in a game; where a table that folds for the prizes makes the play right, the text says so.  Of a
   mistake: "short" is what to do in one line, for the list at the top of the tab; "fix" the same at length;
   "rule" the rule of the tab it belongs to; "train" the drill's choice of spots that trains it.  A line of
   hands says whose it is: the big blind calls an all-in with more hands than any other seat (the checks hold
   the first mistake's two lines to the coach).  After the next review this file is written again; the page
   shows what is here and adds nothing. */
(function (root) {
  var REVIEW = {
    games: 44, hands: 776, decisions: 723, same: 561, lost: 11.6, lostFolding: 7.5,
    /* the other players: how often a raiser called an all-in over the raise (rule 5 of the tab says it) */
    raiser: {called: 22, of: 44},
    mistakes: [
      {level: "high", tag: "Costs the most",
       title: "Calling an all-in with a weak hand",
       hands: ["A6o", "A4s", "A3s", "A9o", "K3o", "66", "44"],
       seen: "13 calls that are folds, in the 147 all-ins you faced. Twice it was AJo against two all-ins.",
       cost: "About 3.5% of a buy-in every game, whatever the table. The worst: A6o in the big blind against a first-seat all-in of 15 big blinds, a third of a buy-in in one hand.",
       short: "Early all-in: call with 77+ or AJ+ in the big blind, 99+ or AQ+ elsewhere. Two all-ins: JJ+ or AKs.",
       fix: "Call only with a far better hand than you would go all-in with. Against an early all-in with 10 big blinds: 77+ and AJ+ in the big blind, 99+ and AQ+ in any other seat. Against two all-ins, JJ+ or AK suited.",
       rule: 3, train: "An all-in"},
      {level: "high", tag: "Costs a lot",
       title: "All-in over a raise with a middling hand",
       hands: ["Q9o", "QJo", "KTo", "44", "A4s"],
       seen: "You went all-in over a raise 18 times in 85. The guide: 4 times. In your games a raiser called such an all-in every second time (22 of 44 all-ins).",
       cost: "About 1.3% of a buy-in every game. The worst: 44 with 39 big blinds over the button's raise, 17% of a buy-in.",
       short: "Over a raise go all-in only with about 77+, ATs+ and AQ+. Otherwise fold.",
       fix: "Over a raise go all-in only with a hand that wins when it is called: about 77+, ATs+ and AQ+, a little more against a late raise. Otherwise fold.",
       rule: 5, train: "A raise"},
      {level: "mid", tag: "Depends on the table",
       title: "Weak hands all-in when you are short",
       hands: ["76o", "Q2o", "JTo", "Q9o", "J9o", "65s"],
       seen: "With under 13 big blinds, outside the small blind, you played 35 hands first in that the guide folds at a table it knows nothing about. At a table that folds near the money only 7 of them are folds.",
       cost: "By the guide's numbers 4.7% of a buy-in a game at an unknown table, under 1% at a table that folds. A fold at any table: 76o with 2 big blinds on the button, four left.",
       short: "Short and near the money: an ace or a good king, yes. Low cards, weak queens and jacks, no.",
       fix: "Fold the junk: low cards, weak queens and jacks. They work only at a table where everybody folds near the money. An ace or a good king is right at such a table, and close at one that calls.",
       rule: 6, train: "Near the money"},
      {level: "low", tag: "Costs little",
       title: "All-in with a small ace or king and 13 big blinds or more",
       hands: ["A9o", "A5o", "A3o", "K3o", "K5s", "Q7o"],
       seen: "34 times in 152, outside the small blind, you put in more than the guide does: mostly an all-in where it raises small or folds.",
       cost: "About 0.6% of a buy-in every game: early in a game a big blind is worth little.",
       short: "With 13 big blinds or more a weak ace or king is a small raise or a fold, not an all-in.",
       fix: "With 13 or more, a weak ace or king is a small raise or a fold: Quick shows which for your seat.",
       rule: 1, train: ""},
      {level: "low", tag: "Costs little",
       title: "Too tight in the small blind and heads-up",
       hands: ["T8o", "98o", "K2o"],
       seen: "Small blind, nobody in: you played 47 hands of 85. The guide: 50, and 62 at a table that folds. Heads-up you called an all-in 10 times in 21. The guide: 14 times.",
       cost: "About 0.6% of a buy-in every game.",
       short: "Small blind and heads-up: play far more hands than the aces.",
       fix: "Small blind with only the big blind left: four hands in ten go in with 10 big blinds, not only aces. Heads-up six in ten, and call an all-in with any ace, any pair and most kings.",
       rule: 7, train: "Small blind, heads-up"}
    ],
    right: [
      "All-in or fold with 12 big blinds or less is the right shape.",
      "How often you play a hand first in: 156 times in 383. The guide: 170 times at a table that folds, 105 at one it knows nothing about. You are in between.",
      "561 of your 723 decisions were the guide's play."
    ],
    note: "From the hand histories of your 44 games, 776 hands. Only the play before the flop was read. A cost is what the play gives up on average by this guide's numbers, in % of a buy-in. Winning the hand does not make the play right."
  };
  if (typeof module === "object" && module.exports) module.exports = REVIEW; else root.SPIN6_REVIEW = REVIEW;
})(typeof self !== "undefined" ? self : this);
