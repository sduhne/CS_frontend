/* What the reviews of your own games found, for the Rules tab of the page: the mistakes that cost the most.

   Written by hand after a review of GGPoker's hand histories (PLAYBOOK.md, "Reading the hand history": the
   fifth review, all 46 games).  Hands and stacks in words, and nothing else: no game's number, no day, no
   amount, nobody's name.  A cost is the page's own figure against a table of unknown players, in % of a
   buy-in a game; where a table that folds for the prizes makes the play right, the text says so.  Of a
   mistake: "short" is what to do in one line, for the list at the top of the tab; "fix" the same at length;
   "rule" the rule of the tab it belongs to; "train" the drill's choice of spots that trains it.  A line of
   hands says whose it is: the big blind calls an all-in with more hands than any other seat (the checks hold
   the first mistake's two lines to the coach).  After the next review this file is written again; the page
   shows what is here and adds nothing. */
(function (root) {
  var REVIEW = {
    games: 46, hands: 864, decisions: 803, same: 630, lost: 11.8, lostFolding: 8.3,
    /* the other players: how often a raiser called an all-in over the raise (rule 5 of the tab says it) */
    raiser: {called: 23, of: 49},
    mistakes: [
      {level: "high", tag: "Costs the most",
       title: "Calling an all-in with a weak hand",
       hands: ["A6o", "A4s", "A3s", "A9o", "K3o", "66", "44"],
       seen: "14 calls that are folds, in the 170 all-ins you faced. Twice it was AJo against two all-ins. The latest, AQo on the button against a cutoff who had you covered, is a close one.",
       cost: "About 3.5% of a buy-in every game, whatever the table. The worst: A6o in the big blind against a first-seat all-in of 15 big blinds, a third of a buy-in in one hand.",
       short: "Early all-in: call with 77+ or AJ+ in the big blind, 99+ or AQ+ elsewhere. Two all-ins: JJ+ or AKs.",
       fix: "Call only with a far better hand than you would go all-in with. Against an early all-in with 10 big blinds: 77+ and AJ+ in the big blind, 99+ and AQ+ in any other seat. Against two all-ins, JJ+ or AK suited. These are for a player with as many chips as you: against a much shorter stack more hands call, and Quick shows them once you tap that stack.",
       rule: 3, train: "An all-in"},
      {level: "high", tag: "Costs a lot",
       title: "All-in over a raise with a middling hand",
       hands: ["Q9o", "QJo", "KTo", "44", "A4s"],
       seen: "You went all-in over a raise 20 times in 93. The guide: 6 times. In your games a raiser called such an all-in about every second time (23 of 49 all-ins).",
       cost: "About 1.2% of a buy-in every game. The worst: 44 with 39 big blinds over the button's raise, 17% of a buy-in.",
       short: "Over a raise go all-in only with about 77+, ATs+ and AQ+. Otherwise fold.",
       fix: "Over a raise go all-in only with a hand that wins when it is called: about 77+, ATs+ and AQ+, a little more against a late raise. Otherwise fold.",
       rule: 5, train: "A raise"},
      {level: "mid", tag: "Depends on the table",
       title: "Weak hands all-in when you are short",
       hands: ["76o", "Q2o", "JTo", "Q9o", "J9o", "65s"],
       seen: "With under 13 big blinds, outside the small blind, you played 36 hands first in that the guide folds at a table it knows nothing about. At a table that folds near the money only 7 of them are folds.",
       cost: "By the guide's numbers 4.5% of a buy-in a game at an unknown table, under 1% at a table that folds. A fold at any table: 76o with 2 big blinds on the button, four left.",
       short: "Short and near the money: an ace or a good king, yes. Low cards, weak queens and jacks, no.",
       fix: "Fold the junk: low cards, weak queens and jacks. They work only at a table where everybody folds near the money. An ace or a good king is right at such a table, and close at one that calls.",
       rule: 6, train: "Near the money"},
      {level: "mid", tag: "The stacks decide",
       title: "Folding when you have the chips",
       hands: ["J7o", "Q4s", "T7o", "92o", "T8o"],
       seen: "Where you cover the players who can call you, far more hands play. In the small blind, nobody in, you played 52 hands of 94 (the guide 57, and 70 at a table that folds). Heads-up you called an all-in 10 times in 21 (the guide 14). And you folded 6 hands that are calls against the all-in of a stack much shorter than yours, five of them in the big blind.",
       cost: "About 1.4% of a buy-in every game. The worst: J7o folded in the small blind of four with 17 big blinds against a big blind of 5, a tenth of a buy-in.",
       short: "You cover them: play far more. All-in of 2 or 3 big blinds into your big blind: call most hands.",
       fix: "When you cover the players who can still call, losing the pot does not put you out, and they risk their place: far more hands play. In the small blind against a big blind much shorter than you, most hands go in. In the big blind against an all-in of 2 big blinds from a much shorter stack, call with any two cards; of 3, with about three hands in four. Heads-up, call an all-in with any ace, any pair and most kings. In Quick tap the player who is in and say the stack, and All for the players behind you: it then shows these hands.",
       rule: 8, train: "Small blind, heads-up"},
      {level: "low", tag: "Costs little",
       title: "All-in with a small ace or king and 13 big blinds or more",
       hands: ["A9o", "A5o", "A3o", "K3o", "K5s", "Q7o"],
       seen: "36 times in 179, outside the small blind, you put in more than the guide does: mostly an all-in where it raises small or folds.",
       cost: "About 0.6% of a buy-in every game: early in a game a big blind is worth little.",
       short: "With 13 big blinds or more a weak ace or king is a small raise or a fold, not an all-in.",
       fix: "With 13 or more, a weak ace or king is a small raise or a fold: Quick shows which for your seat.",
       rule: 1, train: ""}
    ],
    right: [
      "All-in or fold with 12 big blinds or less is the right shape.",
      "How often you play a hand first in: 169 times in 430. The guide: 192 times at a table that folds, 120 at one it knows nothing about. You are in between.",
      "630 of your 803 decisions were the guide's play.",
      "In your latest win you went against the chart twice where the stacks made you right: a call with AJo in the small blind against a stack half the size of yours, and ATo all-in on the button with every other player covered. With the stacks said, Quick now gives both plays."
    ],
    note: "From the hand histories of your 46 games, 864 hands. Only the play before the flop was read. A cost is what the play gives up on average by this guide's numbers, in % of a buy-in. Winning the hand does not make the play right."
  };
  if (typeof module === "object" && module.exports) module.exports = REVIEW; else root.SPIN6_REVIEW = REVIEW;
})(typeof self !== "undefined" ? self : this);
