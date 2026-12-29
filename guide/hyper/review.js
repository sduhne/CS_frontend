/* What the reviews of the player's own Daily Hypers found, for the rules view.  Written by hand after a review
   of hand histories (tools/hyper_history.js), in words only: hands, stacks, how often, what it cost.  No
   tournament's or hand's number, no day, no amount of money, no player's code: the repository is public.

   Nothing has been reviewed yet, so the view says how a review is made.  After the first one:

   {head: "3 tournaments, 212 decisions before the flop, 171 of them the guide's play ...",
    mistakes: [{title, tag, level: "bad" | "mid" | "low", short, hands: ["A6o", ...], seen, cost, fix, rule: 3}],
    right: ["..."], note: "..."} */
(function (root) { var REVIEW = null;
  if (typeof module === "object" && module.exports) module.exports = REVIEW; else root.HYPER_REVIEW = REVIEW;
})(typeof self !== "undefined" ? self : this);
