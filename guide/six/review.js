/* What the reviews of your own games found, for the Rules tab of the page: the mistakes that cost the most.

   Written by hand after a review of GGPoker's hand histories (PLAYBOOK.md, "Reading the hand history": the
   seventh review, all 53 games).  Hands and stacks in words, and nothing else: no game's number, no day, no
   amount, nobody's name.  (The tests hold this file to no run of four digits, so the count of hands is
   written with a separator.)  A cost is the page's own figure against a table of unknown players (the players
   of these games as they were counted), in % of a buy-in a game; where a table that folds well changes it,
   the text says so.  Of a mistake: "short" is what to do in one line, for the list at the top of the tab;
   "fix" the same at length; "rule" the rule of the tab it belongs to; "train" the drill's choice of spots
   that trains it.  A line of hands says whose it is: the big blind calls an all-in with more hands than the
   button, and the button with more than the seats before it (the checks hold the first mistake's two lines to
   the coach).  After the next review this file is written again; the page shows what is here and adds
   nothing. */
(function (root) {
  var REVIEW = {
    games: 53, hands: 1_002, decisions: 928, same: 723, lost: 9.8, lostFolding: 7.7,
    /* the other players: how often a raiser called an all-in over his small raise (rule 5 of the tab says it) */
    raiser: {called: 23, of: 47},
    mistakes: [
      {level: "high", tag: "Costs the most",
       title: "Calling an all-in with a weak hand",
       hands: ["A6o", "A4s", "A3s", "A9o", "K3o", "66", "44"],
       seen: "14 calls that are folds, in the 199 all-ins you faced. Twice it was AJo against two all-ins. None in your seven latest games: every call you made there was the guide's, or close.",
       cost: "About 3% of a buy-in every game, whatever the table. The worst: A6o in the big blind against a first-seat all-in of 15 big blinds, three tenths of a buy-in in one hand.",
       short: "Early all-in: 77+ or AJ+ in the big blind, 99+ or AQ+ on the button. Two all-ins: JJ+.",
       fix: "Call only with a far better hand than you would go all-in with. Against an early all-in with 10 big blinds: 77+ and AJ+ in the big blind, 99+ and AQ+ on the button, a touch less in the seats before it (ace-queen offsuit folds there), and 88 and ace-jack suited as well in the small blind. Against two all-ins: JJ+ on the button or before it, and in the blinds TT and AK suited as well. These are for a player with as many chips as you: against a much shorter stack more hands call, and Quick shows them once you tap I do under Who has more chips.",
       rule: 3, train: "An all-in"},
      {level: "high", tag: "Costs a lot",
       title: "Folding on the button and in the small blind",
       hands: ["J7o", "QTs", "T9o", "J9o", "K5o", "87o"],
       seen: "In the small blind, nobody in, you played 56 hands of 105; the guide plays 78. On the button you folded 33 hands the guide plays (9 of them close), 21 of them with under 13 big blinds. In the game you won last there were two on the button of three: QTs with 7 big blinds and T9o with under 5.",
       cost: "About 2% of a buy-in every game. The worst: J7o folded in the small blind of four with 17 big blinds against a big blind of 5, a seventh of a buy-in.",
       short: "Small blind, nobody in: over half your hands. Button, 3 to 5 big blinds, 3 or 4 left: T9, J9 go in.",
       fix: "In the small blind with nobody in, more than half your hands go all-in with 10 big blinds or less: any ace, any pair, any suited king or queen, K4o+, Q8o+, J8o+, T8o+ and connected cards. When you cover the big blind, four hands in five. On the button with three or four left, 3 to 5 big blinds and blinds who have more chips than you, about half your hands go in: any ace, any pair, K7o+, Q8o+, J8o+, T8o+, 98o and most suited hands. Your tables call a short stack no more than solid players do, and a fold leaves the blinds to eat it. With 6 to 8 big blinds it turns on the blinds' own stacks: in Quick, tap They do under Who has more chips, or say each stack.",
       rule: 8, train: "Small blind, heads-up"},
      {level: "mid", tag: "Depends on the table",
       title: "All-in from an early seat with a weak ace or king",
       hands: ["A9o", "A7o", "K3o", "K9o", "A5o", "A6o"],
       seen: "From the first seats, with three or more players still to act, you put in more than the guide 34 times in 231, 26 of them an all-in, mostly with 13 big blinds or more. In your games a player who was out if he lost still called an all-in about one time in eight, and with four or five players behind somebody often has that hand.",
       cost: "By the guide's numbers 1.7% of a buy-in a game at tables like yours; at a table that folds well, a fifth of that. The worst: K3o all-in first of six with 15 big blinds, a ninth of a buy-in.",
       short: "First seats: a weak ace or king is a fold. All-in with 10 big blinds: 77+, AJs+, AJo+ only.",
       fix: "From the first two seats of six, fold a weak ace or king. With 10 big blinds the first seat goes all-in with 77+, AJs+ and AJo+, the second with 66+, ATs+ and AJo+. With 15, all-in with 88 to JJ and ace-queen, a small raise with the next hands down to ATo and KJo, and a fold with A9o, A7o and K9o. The later the seat, the more hands: the cutoff raises small with A9o.",
       rule: 2, train: ""},
      {level: "mid", tag: "Costs some",
       title: "All-in over a raise with a middling hand",
       hands: ["Q9o", "QJo", "KTo", "44", "K9o"],
       seen: "You went all-in over a raise 23 times in 105. The guide: 8 times. In your games a raiser called such an all-in about every second time (23 of 47 all-ins).",
       cost: "About 0.9% of a buy-in every game. The worst: 44 with 39 big blinds over the button's raise, a sixth of a buy-in.",
       short: "Over a raise go all-in only with about 77+, ATs+ and AQ+. Otherwise fold.",
       fix: "Over a raise go all-in only with a hand that wins when it is called: about 77+, ATs+ and AQ+ against an early raise, a little more against a late one, and far more only from the small blind against the button's raise. Otherwise fold: Q9o and KTo never go in over a raise.",
       rule: 5, train: "A raise"},
      {level: "low", tag: "Costs little",
       title: "Folding to a small all-in that you cover",
       hands: ["T7o", "Q4s", "76o", "K2o", "82o"],
       seen: "Five times you folded to a short stack's all-in that the guide calls, four of them in the big blind against under 3 big blinds. Heads-up you called an all-in 13 times in 28; the guide calls 16.",
       cost: "About 0.6% of a buy-in every game. The worst: T7o folded in the big blind against a small blind's all-in of under 3 big blinds, a twentieth of a buy-in.",
       short: "All-in of 2 or 3 big blinds into your big blind, and you cover it: call most hands.",
       fix: "When a much shorter stack moves all-in and you cover it, the price decides. In the big blind call an all-in of 2 big blinds with any two cards, and one of 3 with about seven hands in ten. Heads-up with 10 big blinds each, call an all-in with any ace, any pair, any suited king and K5o or better. In Quick say that player's stack and tap I do under Who has more chips: more hands call. That takes you at twice his stack; with far more than that, say each stack, and the calls get wider still.",
       rule: 8, train: "Small blind, heads-up"}
    ],
    right: [
      "All-in or fold with 12 big blinds or less is the right shape.",
      "How often you play a hand first in: 186 times in 488. The guide: 214 times. You play a few too many from the first seats and too few from the button and the small blind.",
      "723 of your 928 decisions were the guide's play. In the game you won last, 29 of 35.",
      "Your short-stack all-ins near the money. The guide before this one called most of them mistakes. Counted on your own tables they were mostly right, and they are off the list: you had said the guide waited too long with a short stack, and where the players behind have more chips than you that was so."
    ],
    note: "From the hand histories of your 53 games, 1,002 hands. Only the play before the flop was read. A cost is what the play gives up on average by this guide's numbers, in % of a buy-in, against players who play as the players of these games were counted. Winning the hand does not make the play right."
  };
  if (typeof module === "object" && module.exports) module.exports = REVIEW; else root.SPIN6_REVIEW = REVIEW;
})(typeof self !== "undefined" ? self : this);
