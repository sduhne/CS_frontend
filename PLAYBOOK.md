# Tight-aggressive tournament playbook

The strategy the coach plays by. The engine (`poker_coach/`) holds the exact
ranges and does the maths for each spot; this is the plan behind it.

## The plan in one paragraph

Play few hands, play them in position, and play them by betting and raising
rather than calling. Early, protect the stack and wait for strong hands.
Once antes are in, keep the stack alive by stealing blinds and re-shoving, not
by gambling in big pots. Approaching the bubble, survival is worth more than
chips: stop calling off your stack, keep attacking players who are trying to
fold into the money. Once in the money, switch back to building a stack.

## Gear by stack depth (effective big blinds)

| Stack | Gear | What you do |
|---|---|---|
| 40bb+ | Full poker | Open 2.2-2.5x from the chart, 3-bet for value, set-mine and flat suited hands in position |
| 25-40bb | Careful poker | Open 2.2x, no set-mining with small pairs, 3-bets commit you: only with hands that want to get it in |
| 16-25bb | Raise-fold / re-shove | Open 2x and fold to a shove unless you hold TT+/AQ+. Your weapon is the **re-shove** over late-position opens |
| 10-16bb | Shove-or-fold (mostly) | Shove profitable hands; min-raise only QQ+/AK to induce. Never raise-fold |
| under 10bb | Pure push/fold | Shove or fold preflop, by the solver. No limping, no calling raises |
| under 5bb | Emergency | Shove before the blinds hit you, while a fold from the blinds is still possible |

Never let the stack drift below 10bb by folding: at 12-15bb a shove still makes
everyone fold; at 5bb it does not.

## Stage plan (objective: reach the money, then climb)

- **Early (deep, no pressure).** Tight in early position, value-heavy. Do not
  bluff big, do not pay off big bets with one pair. Doubling early is worth far
  less than busting costs.
- **Middle (antes in).** Steal from CO/BTN/SB whenever it is folded to you.
  Re-shove 12-25bb over late opens. Avoid flat-calling out of position.
- **Approaching the money (within about 2x the paid places).** Keep stealing
  from people who are tightening. Start refusing marginal all-in calls.
- **Bubble.** Calling all-ins needs a premium (often QQ+/AK against a stack
  that covers you). Shoving is still fine where nobody can call profitably.
  Do not fight the big stack. If you are short, check the **fold clock**: if
  the blinds will not eat you before the bubble bursts, folding is correct;
  if they will, shove while you still have fold equity.
- **In the money.** The brake comes off: steal and re-shove again, and look at
  the next pay jump before calling off against a bigger stack.
- **Final table.** Every jump is large. Let shorter stacks bust first, lean on
  medium stacks, call tighter than chip maths says.

## Opening ranges (folded to you, 30bb+)

Identify your seat by how many players are still to act behind you.

| Seat (players behind) | Opens | Range |
|---|---|---|
| UTG (8) | 11% | 77+, ATs+, A5s, KTs+, QTs+, JTs, AJo+, KQo |
| UTG+1 (7) | 12% | 66+, ATs+, A5s-A4s, KTs+, QTs+, JTs, T9s, AJo+, KQo |
| UTG+2 (6) | 13% | 55+, A9s+, A5s-A4s, KTs+, QTs+, JTs, T9s, 98s, AJo+, KQo |
| LJ (5) | 17% | 44+, A8s+, A5s-A3s, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo+, KJo+ |
| HJ (4) | 20% | 33+, A2s+, K9s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, ATo+, KJo+, QJo |
| CO (3) | 26% | 22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo |
| BTN (2) | 41% | 22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o |
| SB (1) | 36% | 22+, A2s+, K4s+, Q7s+, J7s+, T7s+, 97s+, 86s+, 76s, 65s, A4o+, K9o+, Q9o+, J9o+, T9o |

A short-handed table is the same chart: first to act six-handed has 5 behind,
so it opens the LJ range. Tighten one row under ICM pressure or with an
aggressive re-shover behind; loosen one row when the blinds are tight, sitting
out, or under bubble pressure while you cover them. With a blind sitting out
the coach counts only the players still active behind you, and never uses a
tighter row than your seat's own: the button keeps the button's row.

Sizes: 2x under 25bb, 2.2x to 40bb, 2.3-2.5x deeper, 3x from the small blind.

## Facing a raise

- **Out of position: 3-bet or fold** (the big blind may also call at a good price).
- **Value 3-bets:** QQ+/AK against early position; add JJ, AQs against middle;
  add TT, AQo, AJs, KQs against CO/BTN steals.
- **26 to 45bb: re-raise small only with a hand that calls an all-in over
  it** (about JJ+ and AK; against an early raise QQ+ and AK). TT, AQ and
  hands like them move all-in where that clearly earns; otherwise they call
  in position or in the big blind, and from the small blind the weaker ones
  (KQs, AJs, AQo) fold. Bluff re-raises start above 45bb.
- **Calls in position:** medium pairs, AQs/AJs/KQs, suited broadways. Small
  pairs only with 15x the raise behind (set-mining).
- **25bb or less: re-shove or fold.** The solver prices it. With 15-20bb the
  profitable re-shoves are roughly: from the button over a cutoff open 15%
  (33+, A8s+, ATo+, KTs+, QTs+, KQo); from the big blind over a button steal
  30% (any pair, any ace, suited kings, broadways); over an early-position
  open only 9% (77+, ATs+, AJo+, KQs).
- **A raise and a re-raise in front:** KK+ and AKs; against a first raise
  from LJ or HJ also AKo, and QQ with 24bb or less; against CO or BTN JJ+
  and AK. Never just call.
- **An all-in and a raise over it:** the player who raises over a short
  all-in does it with many more hands than a re-raise over a full raise.
  With 45bb or less a hand moves all-in when it is ahead of those hands
  (55% or more against all of them, and at least even against the better
  half) and the all-in's number clears +1bb: against a 5bb all-in and a
  raise to 11bb about 99+ and AQ; against a 12bb all-in and a raise to 26bb
  still JJ+ and AK only. Against a raiser tagged nit or tight only JJ+ and
  AK play.
- **You raised, a player re-raised and another moved all-in over both:**
  that all-in is the narrowest range before the flop, and the re-raiser is
  still behind you. Deep, only AA and KK go on. With 40bb QQ is close and
  AK folds. With 25bb or less QQ+ and AK go on, and JJ after a raise from
  CO or later; with about 12bb also TT and AQs. Against a tight player one
  notch fewer, against a loose one a notch more.
- **You opened and got 3-bet:** with 45bb or less the all-in goes by the
  seat you raised from: KK+ and AKs from UTG or UTG+1; QQ+ and AK from LJ
  or HJ; TT+, AQs+ and AKo from CO, BTN or SB. TT+, AQs+ and AKo are not
  folded to one re-raise while they have 10 points of equity over the price
  of the call (with prizes: over the price and the risk premium), and AA
  and KK never: where the all-in does not earn enough they call, and move
  all-in instead when the call would leave less than the pot behind. After
  such a call the stack goes in with an overpair, top pair or better. With
  fewer points than that the fold is close, and the coach says so. The rest
  folds unless the 3-bettor is wild. Deeper than 45bb QQ+ and AK never fold
  to one re-raise: KK+ re-raise again; QQ and AK call in position, and out
  of position move all-in with 60bb or less and call when deeper; JJ, TT
  and AQs call as well while they have those 10 points.

## Push/fold: how wide to shove (9-handed, with antes)

Share of hands that are a profitable shove when folded to you:

| Seat | 6bb | 8bb | 10bb | 12bb | 15bb |
|---|---|---|---|---|---|
| UTG | 22% | 19% | 17% | 16% | 13% |
| UTG+2 | 30% | 24% | 20% | 18% | 16% |
| HJ | 35% | 32% | 30% | 27% | 23% |
| CO | 44% | 36% | 34% | 32% | 30% |
| BTN | 53% | 48% | 44% | 40% | 37% |
| SB | 83% | 77% | 74% | 70% | 65% |

At 10bb that means roughly:

- **UTG:** 33+, A7s+, A5s-A2s, K9s+, Q9s+, J9s+, T9s, ATo+, KJo+
- **HJ:** 22+, A2s+, K8s+, Q8s+, J8s+, T8s+, 98s, 87s, A3o+, KTo+, QTo+, JTo
- **CO:** 22+, A2s+, K5s+, Q8s+, J8s+, T7s+, 97s+, 86s+, 76s, A2o+, K9o+, QTo+, JTo
- **BTN:** 22+, A2s+, K2s+, Q4s+, J7s+, T6s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K5o+, Q9o+, J9o+, T9o
- **SB:** almost any ace, king, queen, any suited hand down to 52s, most connected offsuit hands

These are chip-EV numbers. On the bubble the coach recomputes them with ICM
for the real stacks: shove ranges shrink when players who cover you will call,
and the coach assumes opponents call wider than a perfect ICM player would.

## Calling an all-in

1. Price: equity needed = call / (pot after you call).
2. Add the **risk premium**: the extra equity ICM demands because chips you
   lose are worth more than chips you win. Early it is 1-3 points, near the
   bubble 5-10, on the bubble against a covering stack 15-20.
3. Compare with your equity against the range they actually shove.

Shortcuts: a 10bb shove from late position is wide (30-45%): call with 55+,
A8+, KJ+ on chips alone. A shove from early position or from a tight player is
strong: 99+, AQ+. On the bubble subtract most of that.

## After the flop

- **Heads-up as the preflop raiser:** bet small (1/3 pot) on dry high boards
  (K72, A83, Q-Q-5) with everything; check boards that hit callers (9-8-7
  two-tone) unless you have a hand or a draw.
- **Multi-way:** bet only real hands and strong draws. A strong draw is 12
  outs or more: bet it when you raised before the flop or act last, away
  from the bubble.
- **Value bet** top pair good kicker or better; size up (2/3 pot) on wet
  boards and on the turn. A bet that would take two thirds or more of what
  is behind is made as the all-in. Top pair's small bet as the raiser is a
  value bet too: fold it to a raise unless the player is aggressive.
- **A strong made hand is never a bluff.** Top pair with a good kicker or
  better that is not far enough ahead to bet for value checks, and calls one
  reasonable bet.
- **One pair is a two-street hand.** Facing a turn raise or a big river bet
  with one pair: fold, especially against passive players. The table app
  folds there against every player not tagged lag or maniac, except with an
  overpair or top pair after you called a re-raise before the flop on the
  plan to play for stacks.
- **No pair and no draw:** fold to a bet of half the pot or more from a
  player who did not raise before the flop. Only the raiser's flop bet is a
  continuation bet.
- **Draws:** call when the price is right, shove strong draws (12+ outs) when
  the stack is 4x the pot or less and they can fold.
- **Commitment:** with top pair or better and less than 1.5x the pot behind,
  the hand goes to showdown. Decide that before betting, not after.
- **ICM:** near the bubble no multi-street bluffs and no thin hero calls for
  a third of your stack or more.

## Reads

| Type | What you see | Adjustment |
|---|---|---|
| nit | folds for orbits, shows only premiums | steal their blinds; fold to their raises without a premium |
| tight | few hands, rarely 3-bets | steal more; respect their 3-bets and shoves |
| tag | solid, positional | default assumptions |
| lag | opens and 3-bets a lot | tighten opens in front of them, re-shove and call lighter |
| loose / station | limps, calls too much | no bluffs; value bet thinner and bigger |
| maniac | shoves and raises constantly | wait, then call with a wider value range |

## Leaks that cost cashes

- Calling off a stack with AJ/KQ/small pairs on the bubble.
- Blinding down to 5bb waiting for a hand.
- Raise-folding 12bb.
- Flat-calling raises out of position "to see a flop".
- Paying off river bets from passive players with one pair.
- Bluffing calling stations.

## Late-registration min-cash plan

The idea: buy in at the very end of late registration, play all-in or fold
with one aim (the first paid place), and sit out as soon as the stack can be
blinded down safely. A min-cash pays about twice the price, so cashing more
than half the time would be profitable. `python3 -m poker_coach latereg`
rates a tournament for it.

### What the evidence says

- **The payout premise holds.** On GGPoker a non-bounty min-cash is about 1.9
  to 2.15 times the full price (8% fee included), so min-cashes alone break
  even at 47% to 52%. Bounty formats pay only 1.15 to 1.5 times: never use
  them for this.
- **The 50% does not, in ordinary tournaments.** Registration closes when a
  fresh stack is 10 to 13 big blinds, with 37% to 49% of entries alive and
  about 15% paid. The newcomer holds 40% to 50% of an average stack and would
  need more than four average stacks to fold into the money. Standard
  shove-or-fold cashes 12% to 16% from there; this plan about 18% in a turbo
  and 13% at regular speed.
- **Two numbers decide it:** the share of entries that gets paid, and the
  share still alive when registration closes. Chance of cashing for a fresh
  11 big blind stack that plays the charts below exactly:

| Turbo (5-6 minute levels) | 15% paid | 20% paid | 25% paid | 30% paid |
|---|---|---|---|---|
| 50% alive at the close | 18% | 26% | 36% | 47% |
| 40% alive | 19% | 29% | 39% | **54%** |
| 30% alive | 21% | 32% | 47% | |
| 25% alive | 22% | 35% | | |
| 20% alive | 25% | | | |

| Regular (10-12 minutes) | 15% paid | 20% paid | 25% paid | 30% paid |
|---|---|---|---|---|
| 50% alive at the close | 13% | 20% | 29% | 38% |
| 40% alive | 14% | 22% | 32% | 47% |
| 30% alive | 16% | 27% | 43% | |
| 25% alive | 18% | 32% | | |
| 20% alive | 21% | | | |

  So the plan needs about 30% of the entries paid, or 25% with a very late
  close. A later close helps less than it looks: fewer players stand between
  you and the money, but a fresh stack is a smaller share of the average.
- **Where that could happen.** Flights in which a fixed share advances to a
  paid Day 2 (The Weekender, $50: 20% of each flight, so 20% to 35% above);
  flights that end a few levels after registration closes with every Day 2
  seat paid (rate them with `--levels-left`; "Day 2 is in the money" is not a
  general rule); and overlays, where the min-cash is a bigger multiple of the
  price. Each has to be checked in the lobby.
- **It gives up money.** The same late stack played for chips returned 10 to
  14 points more per entry in every structure tested (ordinary turbo: -24%
  against -38%), because about 70% of a prize pool sits above the bottom
  prize. Those returns are pessimistic for both, since the model's player can
  only move all-in or fold; published ICM work puts a well-played late stack
  near break-even after the fee.

### Why waiting is expensive

A table loses a player at a rate of about 3 divided by the average stack in
big blinds per hand, so a folding player pays about 0.83 chips for every chip
the average stack grows. That holds whatever the speed of the blinds. But
inside the last 10% before the money the field tightens to about a quarter of
that speed, and during hand-for-hand to a tenth, while the blinds keep rising:
the last tenth of the eliminations costs about as much as all the others.

### The sit-out line

The stack, in average stacks, from which folding every hand still cashes at
least 95 times in 100:

| Players left / paid | 1.02 | 1.05 | 1.10 | 1.20 | 1.30 | 1.50 | 2.00 | 3.00 |
|---|---|---|---|---|---|---|---|---|
| Line (average stacks) | 0.50 | 0.65 | 0.85 | 1.00 | 1.15 | 1.55 | 2.45 | 4.40 |

In a field that pays fewer than 160 places, add 40 / places paid - 0.25
average stacks (50 paid: +0.55; 20 paid: +1.75): with few players left to
bust, the timing of the bubble is a lottery. Under about 20 places paid the
line is out of reach, so do not plan on sitting out.

Your share = your stack / (line x average stack). Work it out again at every
level.

| Share of the line | What to do | Cashes about |
|---|---|---|
| 100% or more | Sit out | 98 in 100 |
| 50% to 100% | Fold everything; aces only, and only when nobody has raised | 8 to 9 in 10 |
| 20% to 50% | Tight chart | 4 to 5 in 10 |
| under 20% | Wide chart; short-stack chart under 6 big blinds | 1 to 2 in 10 |

The lower figure is regular speed, the higher a turbo.

### The charts (all-in when nobody has raised, 8-handed)

| Seat | Wide (6 to 20bb) | Short stack (under 6bb) | Tight |
|---|---|---|---|
| UTG | 66+, ATs+, KQs, AJo+ | 22+, A2s+, K7s+, QTs+, A2o+, K9o+, QJo | 99+, AQs+, AQo+ |
| UTG+1 | 55+, ATs+, KQs, ATo+ | 44+, A2s+, K9s+, QJs, A5o+, KTo+ | 99+, AQs+, AQo+ |
| LJ | 55+, A9s+, KQs, ATo+ | 55+, A3s+, K9s+, A7o+, KTo+ | 99+, AJs+, AQo+ |
| HJ | 44+, A7s+, KQs, A8o+ | 55+, A3s+, K9s+, A7o+, KTo+ | 88+, ATs+, AJo+ |
| CO | 33+, A2s+, KTs+, A7o+, KQo | 55+, A2s+, K8s+, QTs+, A5o+, KTo+ | 77+, A9s+, ATo+ |
| BTN | 22+, A2s+, K8s+, QTs+, JTs, A2o+, KTo+ | 44+, A2s+, K6s+, Q9s+, JTs, A4o+, K9o+, QTo+ | 55+, A6s+, KJs+, A8o+, KQo |
| SB | 22+, A2s+, K2s+, Q4s+, J8s+, T8s+, A2o+, K2o+, Q8o+, J9o+ | 33+, A2s+, K2s+, Q5s+, J8s+, T9s, A2o+, K5o+, Q8o+, J9o+ | 44+, A2s+, K8s+, QTs+, A3o+, K9o+ |

Under the gun with a short stack is wide because the big blind arrives on the
next hand.

Over a raise, all-in or fold, never just call:

| The raise came from | Wide | Short stack | Tight |
|---|---|---|---|
| CO, BTN or SB | 66+, A9s+, KJs+, ATo+, KQo | 77+, ATs+, KQs, ATo+ | TT+, AKs |
| An earlier seat, or an all-in | 88+, AQs+, AQo+ | 99+, AQs+, AQo+ | JJ+ |

With more than 20 big blinds: all-in with QQ+ and AK only (KK+ over an early
raise).

These are far tighter than chip-EV push/fold. The reason: a called loss ends
the tournament, and the blinds a steal wins are small next to what the stack
still needs, so with many hands left it is better to wait for a hand that
wins when called. That is right while the table calls a 10 big blind all-in
about half the time; against a table that folds to every all-in, steal wider
from the cutoff, button and small blind. Once the bubble has burst the aim
changes back: stop sitting out, play the standard shove chart and climb.

### Limits

- Cash rates are a model fitted to 13 GGPoker fields ($300 to $2,500 events)
  and checked against an independent simulation; read them as plus or minus 5
  points. Hyper-turbos were not measured, and bubbles in fields that pay fewer
  than about 150 places are extrapolated.
- The turbo advantage rests on an assumption that was not measured: that
  shallow fields keep busting on the bubble. When in doubt, use the regular
  numbers.
- The printed charts cash 3 to 7 points less than perfect all-in or fold
  play; the calculator shows both.
- One player sitting out is within GGPoker's rules. Agreeing a sit-out with
  anyone, or stalling, is not. Late entries get no Bubble Protection, and
  registration can close before the time in the lobby.
- Where the plan does not clear 50%, ordinary play with the coach's default
  goal (cash first, then climb) is the better use of a buy-in.

## All-in or fold for a whole tournament

One decision per hand: move all-in, or fold. `python3 -m poker_coach binary`
answers a spot from the tables below, and `binary-chart` prints the full
hand-by-hand grid for a seat.

### Does it work?

- **As a way to play: yes, while the stack is short.** Under about 15 big
  blinds all-in or fold is how strong players play as well, and an entry at
  the close of late registration starts with 10 to 13. Before that a player
  restricted to all-in or fold would be folding everything except aces and
  kings, so entering late costs this plan nothing.
- **As a way to win: not by the chart alone.** In the tournament model a late
  entry played this way cashes about 16% of the time and returns -24% per
  entry in a turbo, -11% in a hyper-turbo (not measured) and -39% at regular
  speed. The model counts no edge after the bubble and is on the low side;
  published ICM work puts a late entry at about break-even after the fee.
  Either way the profit has to come from fields that play badly, not from
  the table.
- **Standard push/fold charts are too wide for it.** In the same model a
  chip-EV chart cashed 6% to 8%. The weak half of such a chart earns almost
  nothing per all-in, so the few points of survival value a stack has before
  the money, and tables that call as usual, turn it into a loss. The plan
  below is about half as wide.
- **Where to use it.** Late entry, turbo levels or faster, no bounty, small
  buy-ins with big fields. Slow structures bleed it.

### Nobody has raised

Share of hands that move all-in, by seat and stack (8-handed). The stack is
the smaller of yours and the biggest stack still to act.

| Seat | 6bb | 8bb | 10bb | 12bb | 15bb | 20bb | 25bb | 30bb | 40bb |
|---|---|---|---|---|---|---|---|---|---|
| UTG | 14% | 10% | 8% | 7% | 6% | 4% | 3% | 3% | 1% |
| UTG+1 | 15% | 12% | 10% | 8% | 6% | 5% | 4% | 3% | 3% |
| LJ | 17% | 13% | 11% | 10% | 8% | 6% | 5% | 3% | 3% |
| HJ | 20% | 17% | 14% | 12% | 10% | 7% | 6% | 4% | 3% |
| CO | 26% | 24% | 21% | 15% | 12% | 10% | 7% | 6% | 3% |
| BTN | 32% | 30% | 27% | 25% | 20% | 15% | 10% | 8% | 5% |
| SB | 53% | 49% | 44% | 39% | 34% | 28% | 24% | 17% | 10% |

The hands themselves, by stack (s = suited, o = offsuit; A9s+ is A9s and
better, 66+ is 66 and every higher pair):

| Seat | up to 7bb | 8 to 11bb | 12 to 16bb | 17 to 24bb | 25 to 40bb |
|---|---|---|---|---|---|
| UTG | 33+, A7s+, KJs+, A8o+ | 66+, ATs+, KQs, AJo+ | 88+, AJs+, AQo+ | TT+, AQs+, AKo | QQ+, AKs, AKo |
| UTG+1 | 33+, A5s+, KJs+, A8o+, KQo | 55+, A9s+, KQs, ATo+ | 88+, AJs+, AQo+ | 99+, AQs+, AQo+ | JJ+, AKs, AKo |
| LJ | 33+, A3s+, KTs+, A7o+, KQo | 55+, A8s+, KQs, A9o+ | 77+, ATs+, AJo+ | 88+, AJs+, AQo+ | TT+, AKs, AKo |
| HJ | 33+, A2s+, KTs+, QJs, A5o+, KJo+ | 33+, A7s+, A5s, KJs+, A8o+ | 55+, A9s+, KQs, ATo+ | 77+, AJs+, AJo+ | TT+, AQs+, AKo |
| CO | 22+, A2s+, K8s+, QTs+, A2o+, K9o+ | 22+, A2s+, KTs+, QJs, A5o+, KJo+ | 44+, A7s+, KQs, A9o+ | 66+, A9s+, KQs, ATo+ | 88+, AQs+, AQo+ |
| BTN | 22+, A2s+, K4s+, Q8s+, JTs, A2o+, K7o+, QTo+ | 22+, A2s+, K8s+, QTs+, JTs, A2o+, K9o+, QJo | 22+, A2s+, KTs+, A5o+, KJo+ | 44+, A5s+, KJs+, A8o+, KQo | 77+, ATs+, AJo+ |
| SB | 22+, A2s+, K2s+, Q2s+, J4s+, T7s+, 98s, A2o+, K2o+, Q4o+, J7o+, T8o+ | 22+, A2s+, K2s+, Q4s+, J8s+, T8s+, 98s, A2o+, K2o+, Q7o+, J9o+ | 22+, A2s+, K2s+, Q8s+, J9s+, A2o+, K6o+, QTo+ | 22+, A2s+, K7s+, QTs+, JTs, A2o+, K9o+, QJo | 33+, A3s+, KJs+, A7o+, KQo |

Close to the money use the column for twice your stack. Over 40 big blinds
only AA and KK move all-in.

### Stage by stage

| Stage | Players left per paid place | What changes |
|---|---|---|
| Far from the money | more than 2 (1.5 at regular speed) | The table above as it is |
| Close to the money | down to 1.3 (1.2) | The column for twice your stack |
| Bubble | under 1.3 (1.2) | The late-registration plan takes over: its sit-out line and tight chart |
| In the money | | The table again, counting your stack 2bb smaller (4bb in the small blind) |
| Final table | | The same; call from the bubble table when the all-in player covers you |

### A raise before you: all-in or fold

| The raise came from | up to 7bb | 8 to 11bb | 12 to 16bb | 17 to 24bb | 25 to 40bb |
|---|---|---|---|---|---|
| UTG, UTG+1 or LJ | 88+, AJs+, AQo+ | 88+, AQs+, AQo+ | 99+, AQs+, AQo+ | TT+, AQs+, AKo | JJ+, AKs, AKo |
| HJ or CO | 55+, A7s+, KTs+, A9o+, KQo | 66+, A9s+, KJs+, ATo+, KQo | 66+, ATs+, AJo+ | 77+, AJs+, AJo+ | 99+, AQs+, AKo |
| BTN or SB (you are in the blinds) | 22+, A2s+, K4s+, Q8s+, J9s+, A2o+, K8o+, QTo+, JTo | 33+, A2s+, K9s+, QTs+, A5o+, KTo+ | 22+, A2s+, KTs+, QTs+, JTs, T9s, A4o+, KJo+ | 22+, A2s+, KTs+, QTs+, J9s+, T9s, A7o+, KJo+ | 22+, A4s+, KTs+, Q9s+, J9s+, T9s, ATo+, KQo |

In the money add KQs, and over a raise from HJ or CO also KJs and QJs. Never
just call. If the raiser has put in a third of their stack they will not
fold: use the all-in table.

### An all-in before you: call or fold

Away from the bubble, by the size of the all-in (or your stack, if smaller):

| The all-in came from | up to 7bb | 8 to 11bb | 12 to 16bb | 17 to 24bb | 25 to 40bb |
|---|---|---|---|---|---|
| UTG, UTG+1 or LJ | 55+, A8s+, A9o+ | 88+, AJs+, AQo+ | 99+, AQs+, AKo | TT+, AKs, AKo | QQ+, AKs, AKo |
| HJ or CO | 44+, A3s+, KTs+, A7o+, KJo+ | 66+, A9s+, ATo+ | 77+, ATs+, ATo+ | 88+, AJs+, AJo+ | TT+, AQs+, AKo |
| BTN | 22+, A2s+, K6s+, QTs+, JTs, A2o+, K8o+, QJo | 44+, A5s+, KTs+, A7o+, KJo+ | 66+, A8s+, A9o+ | 77+, ATs+, ATo+ | 88+, AJs+, AJo+ |
| SB (you are the big blind) | 22+, A2s+, K2s+, Q2s+, J3s+, T6s+, 97s+, 87s, A2o+, K2o+, Q2o+, J7o+, T8o+ | 22+, A2s+, K3s+, Q8s+, J9s+, A2o+, K6o+, Q9o+, JTo | 44+, A2s+, K8s+, QTs+, A4o+, K9o+ | 55+, A4s+, K9s+, A7o+, KTo+ | 66+, A8s+, KQs, A9o+ |
| Two all-ins | 77+, AJs+, AQo+ | TT+, AKs, AKo | JJ+ | QQ+ | KK+ |

On the bubble, and at a final table when the all-in player covers you:

| The all-in came from | up to 7bb | 8 to 11bb | 12 to 16bb | 17 to 24bb | 25 to 40bb |
|---|---|---|---|---|---|
| UTG, UTG+1 or LJ | 99+, AJs+, AQo+ | JJ+ | QQ+ | QQ+ | KK+ |
| HJ or CO | 88+, ATs+, AJo+ | TT+, AQs+, AKo | JJ+, AKs | JJ+ | QQ+ |
| BTN | 77+, A8s+, KQs, A9o+ | 99+, AJs+, AQo+ | TT+, AQs+, AKo | TT+, AKs | JJ+ |
| SB (you are the big blind) | 44+, A2s+, K6s+, Q9s+, JTs, A3o+, K8o+, QTo+ | 77+, A8s+, KTs+, ATo+, KQo | 88+, ATs+, AJo+ | 99+, AJs+, AQo+ | TT+, AKs, AKo |
| Two all-ins | QQ+ | KK+ | KK+ | KK+ | AA |

In the big blind the price is better: read both tables one column to the
left (the small-blind row already counts it). An all-in bigger than 40bb is
read from the 25 to 40bb column.

**Two all-ins** is the row for two players all-in before you; a raise and an
all-in counts the same. Three hands see the board, so you need less than a
third of the pot, but the second player has shown a hand strong enough to
call an all-in, and on the bubble a fold often moves you up a place for
free. With 11 big blinds or less it is a call with far more than aces and
kings; from 17 it is queens or better. If the two stacks differ, the size is
the bigger one you would have to match.

### Six and seven players

A seat is the number of players still to act behind it, so the names shift
with the table: the first to act is UTG at eight and seven players and LJ at
six. With fewer players the blinds come round sooner, which widens the
ranges, and there is less ante money to win, which tightens them; the two
nearly cancel, so each seat stays within a notch of the eight-handed row
with the same players behind. The tables are solved for each size all the
same (`--players 6` or `--players 7` on every `binary` command).

Seven players, nobody has raised:

| Seat | up to 7bb | 8 to 11bb | 12 to 16bb | 17 to 24bb | 25 to 40bb |
|---|---|---|---|---|---|
| UTG | 33+, A4s+, KTs+, A7o+, KQo | 55+, A9s+, KQs, ATo+ | 88+, AJs+, AQo+ | 99+, AQs+, AQo+ | JJ+, AKs, AKo |
| LJ | 33+, A3s+, KTs+, A7o+, KJo+ | 44+, A8s+, KQs, A9o+ | 77+, ATs+, AJo+ | 88+, AJs+, AQo+ | JJ+, AKs, AKo |
| HJ | 33+, A2s+, KTs+, QJs, A5o+, KJo+ | 44+, A7s+, KJs+, A8o+ | 66+, ATs+, KQs, ATo+ | 77+, AJs+, AJo+ | TT+, AQs+, AKo |
| CO | 22+, A2s+, K8s+, QTs+, A2o+, K9o+ | 33+, A2s+, KTs+, A6o+, KQo | 44+, A8s+, KQs, A9o+ | 66+, ATs+, KQs, ATo+ | 88+, AQs+, AQo+ |
| BTN | 22+, A2s+, K4s+, Q8s+, JTs, A2o+, K7o+, QTo+ | 22+, A2s+, K8s+, QTs+, JTs, A2o+, KTo+ | 33+, A2s+, KTs+, A7o+, KQo | 44+, A7s+, A5s, KJs+, A8o+, KQo | 66+, ATs+, ATo+ |
| SB | 22+, A2s+, K2s+, Q2s+, J4s+, T7s+, 97s+, A2o+, K2o+, Q4o+, J7o+, T8o+ | 22+, A2s+, K2s+, Q4s+, J8s+, T8s+, 98s, A2o+, K2o+, Q7o+, J9o+ | 22+, A2s+, K3s+, Q9s+, JTs, A2o+, K7o+, QTo+ | 22+, A2s+, K7s+, QTs+, JTs, A2o+, K9o+, QJo | 33+, A3s+, KJs+, A7o+, KQo |

Six players, nobody has raised:

| Seat | up to 7bb | 8 to 11bb | 12 to 16bb | 17 to 24bb | 25 to 40bb |
|---|---|---|---|---|---|
| LJ | 22+, A2s+, KTs+, QJs, A5o+, KJo+ | 44+, A8s+, KJs+, A9o+ | 77+, ATs+, AJo+ | 88+, AJs+, AQo+ | JJ+, AKs, AKo |
| HJ | 22+, A2s+, K9s+, QTs+, A3o+, KTo+ | 33+, A5s+, KJs+, A8o+, KQo | 55+, A9s+, KQs, ATo+ | 77+, AJs+, AJo+ | TT+, AQs+, AKo |
| CO | 22+, A2s+, K7s+, QTs+, JTs, A2o+, K9o+, QJo | 22+, A2s+, KTs+, QJs, A5o+, KJo+ | 44+, A8s+, KQs, A9o+ | 66+, ATs+, KQs, ATo+ | 88+, AQs+, AQo+ |
| BTN | 22+, A2s+, K3s+, Q8s+, JTs, A2o+, K7o+, QTo+ | 22+, A2s+, K8s+, QTs+, JTs, A2o+, KTo+ | 33+, A2s+, KTs+, A7o+, KQo | 44+, A7s+, KJs+, A8o+ | 77+, ATs+, AJo+ |
| SB | 22+, A2s+, K2s+, Q2s+, J5s+, T7s+, 98s, A2o+, K2o+, Q4o+, J7o+, T8o+ | 22+, A2s+, K2s+, Q5s+, J8s+, T9s, A2o+, K2o+, Q8o+, J9o+ | 22+, A2s+, K4s+, Q9s+, JTs, A2o+, K7o+, QTo+ | 22+, A2s+, K8s+, QTs+, JTs, A2o+, K9o+, QJo | 44+, A5s+, KJs+, A8o+, KQo |

The raise and all-in tables for six and seven players differ from the ones
above by a notch here and there: `binary-sheet --players 6` prints them. A
late entry earns about the same at every table size in the model (turbo:
-26% at six players, -26% at seven, -24% at eight).

### Small print

- **A limper before you:** use the range of the seat before yours.
- **Big blind, no raise:** check. After the flop move all-in with top pair or
  better, or a draw with 12 outs, when the stack is 4 pots or less;
  otherwise check, and fold to a bet.
- **A cheap call of an all-in:** the call tables read the size of the
  all-in, not the price. When the play with all moves calls, for less than
  a third of your stack and at 3 to 1 or better (or with 15 points of
  equity to spare), the table app calls in this plan too.
- **How the numbers were made.** Before the money: the play that earns the
  most prize money in the late-registration model (blinds to pay until the
  bubble, opponents who call as they usually do). In the money and for
  calls: the ICM solver on a standard pay ladder, with a safety margin of
  0.02 big blinds per big blind of stack over 10. Stacks are taken as equal.
  Read every range as plus or minus one notch, and price real stacks with
  `advise` when there is time.

## Every preflop situation (6, 7 and 8 players)

Normal tight-aggressive play at any stack, entering at any point.
`python3 -m poker_coach tag-sheet --players 8` (or 7, or 6) prints every hand
list as text; the printed sheet has the same seven parts. It is organised by
what has happened before you act. Stacks are effective, in big blinds.

| Before you act | 17bb or more | 16bb or less |
|---|---|---|
| Nobody has entered | Raise the opening range of your seat (17 to 24bb: a little tighter up to the cutoff, mainly without the small suited connectors; the button and the small blind keep theirs) | All-in with the all-in or fold hands of your seat. QQ+ and AK may raise 2bb at 12 to 16bb and call any all-in |
| Players only called | Raise to 3bb plus 1bb per caller (4bb plus 1bb from the blinds) with the opening range of the seat one line tighter for each caller (from the blinds: counted from the cutoff's line), and always with 99+, AJs+, AQo+, KQs. With 17 to 24bb the lists lose T8s and the suited connectors below T9s (UTG+1 also T9s; the button keeps them). Four callers or more: fewer hands again with each caller. Otherwise fold; the big blind checks | All-in with the all-in hands of the seat before yours (big blind: the small blind's). Otherwise fold; the big blind checks |
| One raise | 25bb or more: re-raise, call or fold by where the raise came from and where you sit | 24bb or less: all-in or fold, from the raise table of the all-in or fold section |
| A raise and a call | The same hands; the re-raise is one raise bigger for each caller | The same all-in hands |
| A raise and a re-raise | The table below | The table below |
| You raised and were re-raised | The table below | (you do not raise small this short) |
| You raised and met an all-in | Call with the hands of your opening range that beat the pot odds by 6 points, 16 on the bubble. Against 7bb or less: every hand you raised (on the bubble without the smallest suited connectors) | |
| An all-in, or two | The call tables of the all-in or fold section, by the size of the all-in | The same |

A raise and a re-raise before you (everything else folds):

| The first raise came from | Re-raise, more than 60bb | All-in, 25 to 60bb | All-in, up to 24bb |
|---|---|---|---|
| UTG or UTG+1 | KK+ | KK+, AKs | KK+, AKs |
| LJ or HJ | KK+, AKs | KK+, AKs, AKo | QQ+, AKs, AKo |
| CO or BTN | KK+, AKs, AKo | JJ+, AKs, AKo | JJ+, AKs, AKo |

You raised and were re-raised, not all-in (everything else folds):

| You raised from | All-in, 45bb or less | Call, 45bb or less | Re-raise, more than 45bb | Call, more than 45bb |
|---|---|---|---|---|
| UTG or UTG+1 | KK+, AKs | QQ | KK+ | QQ, AKs, AKo |
| LJ or HJ | QQ+, AKs, AKo | JJ (seven and eight players) | KK+ | QQ-JJ, AKs, AKo |
| CO or BTN | TT+, AQs+, AKo | | KK+ | QQ-44, AJs+, AKo |
| SB | TT+, AQs+, AKo | | KK+ | QQ-TT, AQs+, AKo |

TT+, AQs+ and AKo are not folded to one re-raise while they have 10 points
of equity over the price (with prizes: over the price and the risk premium),
and AA and KK never: where the all-in does not earn enough they call. With
less than the pot behind after the call they move all-in instead, unless
that all-in loses. After the flop the stack goes in with an overpair, top
pair or better.

These lists are for a re-raise from the big blind, where you act last after
the flop in every row but the small blind's. Out of position (the small
blind's row, or a re-raise from a seat behind you that is not a blind) QQ,
AKs and AKo move all-in with 46 to 60bb instead of calling.

- **Calling along** behind players who only called: with 25bb or more, from
  the cutoff, the button or the small blind, when the hand is not on the
  raise list: 22-88, A2s-A9s, K9s, KTs, Q9s, QTs, J9s, JTs, T9s, 98s, 87s, 76s, 65s, 54s.
- **Big blind, players only called:** raise from the list or check. A check
  costs nothing; never fold. After the flop bet top pair or better and
  strong draws, otherwise check and fold to a bet.
- **Big blind against one raise of 2.5bb or less, with 9 to 24bb:** instead
  of folding it may call with any pair, any suited hand, any ace, K9o+, Q9o+, J9o+ and T9o.
  The engine's own list comes from one price test for every hand and is
  wider in offsuit hands: about half of all hands against an early raise,
  about 70% against the hijack or cutoff and about 80% against the button
  or small blind. The sheet keeps the part that makes top pair or a real
  draw. In the table app a close call before the money stays only for a
  hand on this list (with 25bb or more it must also be on the sheet's own
  list for the big blind). "Close" is said there when the hand has fewer
  than 7 points over what the call needs; with more, a hand on the list is
  a plain call and a hand off it is the sheet's fold.
- **Big blind against one raise, with 25bb or more:** the sheet's lists are
  the answers to a raise of 2.3bb from UTG, HJ and CO. Against LJ a few
  offsuit calls go (K8o-K6o, Q9o, J9o, T9o at eight players), against the
  button a few come (K2o, Q7o-Q4o, J8o-J7o, T8o-T7o, 97o+, 87o); the sheet
  prints both. The call goes by the price: a smaller raise adds a few
  hands, a bigger one takes some away.
- **You only called and a player raised:** fold. With a pair and 15 times
  the raise behind you may call once. The table app also calls, whatever
  the hand, a raise that costs a fifth of the pot or less (5 to 1 or
  better): the rule is for a real raise. On the bubble it does not make
  that call for a third or more of your chips.
- **Where the hands come from.** The raise, call and re-raise lists are what
  `advise` answers on chips alone (no prizes counted, an ante of an eighth
  of a big blind from each player) for each of the 169 hands; a test checks
  it. With players left and places paid entered the answers are tighter. Each list is the answer at one stack, which the sheet names:
  first in 50 and 22bb, behind callers 40 and 20bb, against a raise 60bb, a
  raise and a re-raise 20, 40 and 100bb, re-raised 35 and 70bb. Against a
  raise every row is one question, so each hand played there is on one
  list; with 26 to 45bb the hands of a re-raise list that cannot call an
  all-in move all-in or call ("Facing a raise" has the rule), and the bluff
  lists fold. The all-in lists first in and over one raise, and the calls
  of an all-in, are taken from the all-in or fold section, so they are
  tighter than the chip-EV push/fold table earlier in this playbook.
  That chip-EV table is still what opponents are assumed to play, and what
  the coach leans to when survival does not matter.
- **Limits.** Stacks are taken as equal. The ante is an eighth of a big
  blind for each player; for the raise, call and re-raise lists the big
  blind posts it for the table. Three stack columns stand for every stack
  under 17bb, and a list that stands for a band of stacks or a pair of
  seats is exact only at the stack and seat it was asked for. With the
  table tracked, `advise` prices the real stacks and prizes. The PDF sheets
  were printed before these lists were rebuilt: where they differ, the text
  from `tag-sheet` is right.

## Spins: three players, one prize

A spin (GGPoker Spin & Gold) is a three-player sit & go. A random multiplier
sets the prize and in 97.6% of games the winner takes all of it.
`python3 -m poker_coach spin` answers a spot from the tables below and
`spin-odds` does the money.

### Does the idea hold?

The idea: the game pays about 1 to 1, players call too wide, so aggressive
all-in play wins more than half the games and makes money. Checked against
GGPoker's own prize tables, published results and a simulation of whole games:

- **The prizes.** The site keeps 7%, so three buy-ins pay back
  2.79 on average. The winner gets 2 buy-ins in 47.9%
  of games and 3 in 44.6%. x4 and x5 come in 2.6% and 2.5% of games, x10 (8
  and 2 buy-ins for first and second) in 2.4%, anything bigger about once in
  8,000 games.
- **Winning half does not happen.** Equal players win 33.3% each and lose 7%
  a game. Break-even is 35.9% of games. The best regulars report 38% to 39%
  over 10,000 to 40,000 games, worth 1% to 8% a game before rewards. Half
  the games would be +38% a game, and nobody reports it. Over 30 games a 36%
  player shows half or better about one time in twenty, which is why it can
  look possible.
- **All-in or fold is right only when short.** Under about 8 big blinds it
  is how solvers play. Deeper, they raise small or just call with most
  hands: heads-up at 10 big blinds the small blind plays 88% of hands and
  moves all-in with 22%. In the solved all-in or fold game the small blind
  loses 0.05 big blinds a hand at 10 big blinds, 0.13 at 15 and 0.19 at 20,
  where a player with every move makes it a winning seat. GGPoker's x2 and
  x3 games (92.5% of all games) start at 15 big blinds with 1 and 2 minute
  levels, so stacks are under 10 big blinds within a few hands and the cost
  is small. In the x4 to x10 games, which start at 25, it is larger.
- **Loose callers call for tighter all-ins, not wider.** When they call too
  much the weak steals stop working and the strong hands get paid. The best
  reply drops the bottom of the first-in ranges: at 10 big blinds the button
  goes from 33% of hands to 26%, the small blind from 57% to 43%.
- **What weak players really do.** In one professional's database of over a
  million hands they move all-in about half as often as a solver (button at
  9 big blinds: 15% against 30%), raise small or limp instead, and then call
  an all-in far too often (65% against 26% after a small raise). The all-in
  over a limp or a small raise is where the money is against them.
- **The tournament tables.** They are built to survive until a prize; here a
  chip won is worth exactly what a chip lost costs, so against players who
  call correctly they are too tight (32.0% of games against 33.1%).
  Against weak players they do about as well as the loose table, because
  tight is the right answer to players who call too much.

What the tables won: whole games with GGPoker's blind levels, everybody
all-in or fold, 200,000 games of each common kind, weighted by how often
each multiplier comes. Share of games won, and the return per game:

| Opponents | Standard table | Loose table | Tournament sheet |
|---|---|---|---|
| They call correctly | 33.1% (−8%) | 33.0% (−8%) | 32.0% (−10%) |
| They call 1.5 times too wide | 34.0% (−5%) | 34.8% (−3%) | 34.2% (−4%) |
| They call twice too wide | 35.6% (−1%) | 36.4% (+2%) | 36.1% (+1%) |
| They call 1.5 times too wide and move all-in half as often | 35.5% (−1%) | 36.5% (+2%) | 37.0% (+3%) |

An x2 game lasts about 10 hands and an x3 game about 12, which leaves
little room for an edge to add up. So: these tables are the correct base for
the format. They lose the fee against competent players and get to about
break-even against players who call far too much. The step from there to the
38% of a winning regular is everything all-in or fold leaves out: small
raises, limps and play after the flop with 10 to 25 big blinds.

### Three players

The stack is the effective one: the smaller of yours and the biggest stack
that can still call; against an all-in, its size or your stack if smaller.

**BTN, nobody has entered: all-in with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q4s+, J7s+, T7s+, 97s+, 87s, A2o+, K4o+, Q8o+, J9o+ |
| 6 to 8bb | 22+, A2s+, K3s+, Q6s+, J7s+, T7s+, 97s+, 86s+, 76s, A2o+, K9o+, Q9o+, JTo |
| 9 to 12bb | 22+, A2s+, K6s+, Q8s+, J7s+, T7s+, 97s+, 86s+, 76s, A2o+, KTo+, QTo+, JTo |
| 13 to 17bb | 22+, A2s+, K9s+, Q9s+, J8s+, T8s+, 98s, 87s, A8o+, KTo+, QJo |
| 18 to 24bb | 22+, A2s+, K9s+, Q9s+, J8s+, T9s, 87s, A9o+, KTo+, QJo |
| 25bb or more | 55+, A4s+, K9s+, Q9s+, JTs, T9s, ATo+, KJo+ |

**SB, the button folded: all-in with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 84s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q2o+, J2o+, T6o+, 96o+, 87o, 76o |
| 6 to 8bb | 22+, A2s+, K2s+, Q2s+, J4s+, T4s+, 95s+, 85s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q4o+, J7o+, T8o+, 97o+, 87o, 76o |
| 9 to 12bb | 22+, A2s+, K2s+, Q2s+, J3s+, T3s+, 95s+, 84s+, 74s+, 63s+, 54s, 43s, A2o+, K2o+, Q7o+, J8o+, T8o+, 98o, 87o |
| 13 to 17bb | 22+, A2s+, K2s+, Q5s+, J5s+, T6s+, 96s+, 85s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T8o+, 98o |
| 18 to 24bb | 22+, A2s+, K4s+, Q6s+, J8s+, T6s+, 96s+, 86s+, 76s, 65s, A2o+, K9o+, Q9o+, J9o+, T9o, 98o, 87o |
| 25bb or more | 22+, A2s+, K5s+, Q6s+, J7s+, T7s+, 96s+, 87s, 65s, A2o+, KTo+, QJo, JTo, T9o |

**SB, the button is all-in: call with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q7s+, J8s+, T8s+, 98s, 87s, 76s, A2o+, K7o+, Q9o+, JTo |
| 6 to 8bb | 22+, A2s+, K9s+, Q9s+, JTs, A4o+, KTo+, QJo |
| 9 to 12bb | 33+, A3s+, KTs+, QTs+, A7o+, KJo+ |
| 13 to 17bb | 44+, A7s+, KJs+, A8o+, KQo |
| 18 to 24bb | 55+, A9s+, KQs, ATo+ |
| 25bb or more | 88+, AJs+, AQo+ |

**BB, the button is all-in: call with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J2s+, T3s+, 95s+, 84s+, 74s+, 64s+, 53s+, 43s, A2o+, K2o+, Q5o+, J7o+, T7o+, 98o, 87o, 76o |
| 6 to 8bb | 22+, A2s+, K4s+, Q8s+, J9s+, T9s, A2o+, K9o+, QTo+, JTo |
| 9 to 12bb | 22+, A2s+, K9s+, QTs+, A4o+, KTo+, QJo |
| 13 to 17bb | 44+, A4s+, KTs+, QJs, A8o+, KJo+ |
| 18 to 24bb | 55+, A9s+, KJs+, ATo+, KQo |
| 25bb or more | 77+, ATs+, AJo+ |

**BB, the small blind is all-in: call with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 93s+, 85s+, 74s+, 64s+, 54s, A2o+, K2o+, Q2o+, J2o+, T6o+, 96o+, 87o |
| 6 to 8bb | 22+, A2s+, K2s+, Q2s+, J6s+, T7s+, 98s, A2o+, K2o+, Q6o+, J8o+, T9o |
| 9 to 12bb | 22+, A2s+, K2s+, Q7s+, J9s+, T9s, A2o+, K6o+, Q9o+, JTo |
| 13 to 17bb | 33+, A2s+, K8s+, QTs+, JTs, A2o+, K9o+, QJo |
| 18 to 24bb | 33+, A2s+, K9s+, QTs+, A6o+, KTo+ |
| 25bb or more | 44+, A5s+, KJs+, A8o+, KQo |

**BB, both are all-in: call with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J3s+, T4s+, 95s+, 84s+, 74s+, 63s+, 52s+, 43s, A2o+, K6o+, Q8o+, J8o+, T8o+, 98o, 87o, 76o, 65o |
| 6 to 8bb | 33+, A4s+, K9s+, Q8s+, J8s+, T8s+, 98s, 87s, 76s, A9o+, KTo+, QJo |
| 9 to 12bb | 44+, A9s+, KTs+, QTs+, JTs, T9s, ATo+, KQo |
| 13 to 17bb | 66+, ATs+, KQs, AQo+ |
| 18 to 24bb | 88+, AJs+, AQo+ |
| 25bb or more | TT+, AKs, AKo |

### Two players left

Heads-up the button is the small blind and acts first.

**SB (button), first to act: all-in with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 93s+, 84s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q2o+, J2o+, T5o+, 96o+, 86o+, 76o |
| 6 to 8bb | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 94s+, 84s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q3o+, J7o+, T7o+, 97o+, 87o, 54o |
| 9 to 12bb | 22+, A2s+, K2s+, Q2s+, J3s+, T6s+, 95s+, 84s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q6o+, J8o+, T7o+, 97o+, 87o |
| 13 to 17bb | 22+, A2s+, K2s+, Q6s+, J6s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K6o+, Q8o+, J8o+, T8o+, 98o, 87o |
| 18 to 24bb | 22+, A2s+, K3s+, Q6s+, J7s+, T7s+, 96s+, 85s+, 76s, 65s, 54s, A2o+, KTo+, QTo+, J8o+, T8o+ |
| 25bb or more | 22+, A2s+, K4s+, Q6s+, J7s+, T8s+, 97s+, 86s+, 76s, 65s, A4o+, KTo+, QJo, JTo |

**BB, the small blind is all-in: call with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 93s+, 84s+, 75s+, 64s+, 53s+, 43s, A2o+, K2o+, Q2o+, J2o+, T6o+, 96o+, 86o+ |
| 6 to 8bb | 22+, A2s+, K2s+, Q2s+, J5s+, T7s+, 97s+, 87s, A2o+, K2o+, Q6o+, J8o+, T9o |
| 9 to 12bb | 22+, A2s+, K2s+, Q6s+, J8s+, T9s, A2o+, K5o+, Q9o+, JTo |
| 13 to 17bb | 33+, A2s+, K7s+, Q9s+, JTs, A2o+, K9o+, QJo |
| 18 to 24bb | 33+, A2s+, K9s+, QTs+, A5o+, KTo+, QJo |
| 25bb or more | 44+, A5s+, KTs+, A8o+, KQo |

### Against players who call too much

The first-in ranges change most, and they are printed here. The calls shift
as well: the small blind calls the button's all-in tighter (a loose big
blind is still behind), and the big blind calls two all-ins wider.
`spin-sheet --vs loose` prints them.

**BTN, nobody has entered: all-in with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 33+, A2s+, K2s+, Q5s+, J7s+, T8s+, 98s, A2o+, K5o+, Q8o+, J9o+ |
| 6 to 8bb | 22+, A2s+, K5s+, Q9s+, J9s+, A2o+, K8o+, QTo+ |
| 9 to 12bb | 22+, A2s+, K9s+, QTs+, JTs, A2o+, KTo+, QJo |
| 13 to 17bb | 22+, A2s+, KTs+, A7o+, KJo+ |
| 18 to 24bb | 44+, A4s+, KJs+, A9o+, KQo |
| 25bb or more | 55+, ATs+, KQs, ATo+ |

**SB, the button folded: all-in with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 95s+, 85s+, 76s, A2o+, K2o+, Q2o+, J2o+, T5o+, 96o+, 87o |
| 6 to 8bb | 22+, A2s+, K2s+, Q2s+, J5s+, T6s+, 97s+, A2o+, K2o+, Q3o+, J7o+, T8o+, 98o |
| 9 to 12bb | 22+, A2s+, K2s+, Q5s+, J8s+, T9s, A2o+, K2o+, Q7o+, J9o+ |
| 13 to 17bb | 22+, A2s+, K4s+, Q8s+, J9s+, T9s, A2o+, K7o+, QTo+, JTo |
| 18 to 24bb | 22+, A2s+, K6s+, QTs+, JTs, A2o+, K9o+, QTo+ |
| 25bb or more | 22+, A2s+, KTs+, QTs+, A5o+, KJo+ |

**SB (button), first to act: all-in with**

| Effective stack | Hands |
|---|---|
| up to 5bb | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 94s+, 85s+, 75s+, A2o+, K2o+, Q2o+, J2o+, T5o+, 96o+, 87o |
| 6 to 8bb | 22+, A2s+, K2s+, Q2s+, J3s+, T6s+, 97s+, 87s, A2o+, K2o+, Q3o+, J7o+, T8o+ |
| 9 to 12bb | 22+, A2s+, K2s+, Q4s+, J8s+, T8s+, 98s, A2o+, K2o+, Q7o+, J9o+ |
| 13 to 17bb | 22+, A2s+, K2s+, Q8s+, JTs, T9s, A2o+, K7o+, QTo+, JTo |
| 18 to 24bb | 22+, A2s+, K6s+, Q9s+, JTs, A2o+, K9o+, QJo |
| 25bb or more | 22+, A2s+, KTs+, QTs+, T9s, A4o+, KJo+ |

### A limp or a small raise before you

All-in with these hands; otherwise fold to a raise and check when the small
blind only called. Never just call a raise.

| You are, and before you | up to 5bb | 6 to 8bb | 9 to 12bb | 13 to 17bb | 18 to 24bb | 25bb or more |
|---|---|---|---|---|---|---|
| SB, the button raised small (3 players) | as an all-in | 22+, A2s+, K4s+, Q8s+, J9s+, T9s, A2o+, K7o+, QTo+, JTo | 22+, A2s+, K7s+, Q9s+, J9s+, T9s, A2o+, KTo+, QJo | 22+, A2s+, K9s+, Q9s+, J9s+, T8s+, 98s, A4o+, KJo+, QJo | 22+, A2s+, K9s+, Q9s+, J9s+, T8s+, 98s, A7o+, KJo+, QJo | 22+, A5s+, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KQo |
| BB, the button raised small (3 players) | as an all-in | 22+, A2s+, K2s+, Q7s+, J8s+, T9s, A2o+, K6o+, Q9o+, JTo | 22+, A2s+, K3s+, Q8s+, J8s+, T8s+, 98s, A2o+, K8o+, QTo+, JTo | 22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, A2o+, KTo+, QTo+, JTo | 22+, A2s+, K9s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, A2o+, KTo+, QTo+, JTo | 22+, A2s+, K9s+, Q9s+, J8s+, T8s+, 98s, 87s, A8o+, KJo+, QJo, JTo |
| BB, the small blind raised small (3 players) | as an all-in | 22+, A2s+, K2s+, Q5s+, J8s+, T8s+, A2o+, K4o+, Q8o+, J9o+ | 22+, A2s+, K2s+, Q6s+, J8s+, T7s+, 97s+, 87s, 76s, A2o+, K5o+, Q9o+, JTo | 22+, A2s+, K4s+, Q8s+, J8s+, T7s+, 97s+, 86s+, 76s, 65s, A2o+, K9o+, QTo+, JTo | 22+, A2s+, K6s+, Q8s+, J8s+, T7s+, 97s+, 86s+, 76s, 65s, A2o+, KTo+, QTo+, JTo | 22+, A2s+, K9s+, Q9s+, J8s+, T8s+, 98s, 87s, A4o+, KTo+, QTo+, JTo |
| BB, the small blind limped (3 players) | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 94s+, 85s+, 75s+, 64s+, 54s, A2o+, K2o+, Q2o+, J3o+, T6o+, 96o+, 87o | 22+, A2s+, K2s+, Q2s+, J3s+, T5s+, 95s+, 85s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q5o+, J8o+, T8o+, 98o, 87o | 22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 95s+, 85s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q8o+, J9o+, T8o+, 98o | 22+, A2s+, K2s+, Q5s+, J7s+, T6s+, 96s+, 85s+, 75s+, 65s, 54s, A2o+, K9o+, QTo+, J9o+, T9o | 22+, A2s+, K4s+, Q8s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, KTo+, QTo+, JTo, T9o | 22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 87s, A7o+, KTo+, QTo+, JTo |
| BB, the small blind raised small (heads-up) | as an all-in | 22+, A2s+, K2s+, Q4s+, J7s+, T8s+, 98s, A2o+, K2o+, Q8o+, J9o+, T9o | 22+, A2s+, K2s+, Q4s+, J7s+, T7s+, 97s+, 87s, 76s, A2o+, K3o+, Q9o+, J9o+, T9o | 22+, A2s+, K2s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, QTo+, JTo, T9o | 22+, A2s+, K4s+, Q8s+, J8s+, T7s+, 97s+, 86s+, 76s, 65s, A2o+, KTo+, QTo+, JTo | 22+, A2s+, K8s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, A3o+, KTo+, QTo+, JTo |
| BB, the small blind limped (heads-up) | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 84s+, 74s+, 64s+, 53s+, A2o+, K2o+, Q2o+, J2o+, T5o+, 96o+, 86o+, 76o | 22+, A2s+, K2s+, Q2s+, J2s+, T3s+, 95s+, 84s+, 74s+, 64s+, 53s+, 43s, A2o+, K2o+, Q3o+, J7o+, T7o+, 97o+, 87o, 76o | 22+, A2s+, K2s+, Q2s+, J4s+, T4s+, 95s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K2o+, Q8o+, J8o+, T8o+, 98o, 87o | 22+, A2s+, K2s+, Q5s+, J7s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K8o+, QTo+, J9o+, T9o, 98o | 22+, A2s+, K4s+, Q7s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, KTo+, QTo+, J9o+, T9o | 22+, A2s+, K7s+, Q8s+, J8s+, T7s+, 97s+, 87s, 76s, A4o+, KTo+, QTo+, JTo |

These rows assume the button raises about 45% of hands and the small blind
raises 55% to 60% and limps 70% to 75%. Against a player who only raises
strong hands, use the all-in tables. A raise of a third of the raiser's stack
or more is an all-in in practice. After a free flop in the big blind: all-in
with top pair or better or a draw with 12 outs, otherwise check and fold to a
bet.

### Six players (6-Max)

GGPoker also runs Spin & Gold with six players, and it is a different game: **every game pays at least two
places** (x4 pays 2.5 and 1.5 buy-ins, x6 pays 4 and 2), so chips are not money there and nothing in this
section applies to it. An earlier version of this playbook said x4, x6 and x8 pay the winner only; that came
from a 2021 guide and is wrong for the game as GGPoker runs it now. The six-player game has its own section,
"Spin & Gold with six players", and its own page (the quick guide's front page).

In the table app, Spin & Gold with 6 seats still answers on chips until the prizes are typed in the strip
("Prizes", `2.5 1.5` for a x4 game): type them, or use the page.

### Limits

- Pages 1 to 3 of the sheet (the tables above) are the exact solution of the
  all-in or fold game with real cards, for equal stacks. Unequal stacks are
  read at the effective stack, which is an approximation; the simulation
  plays it that way, so its cost is in the numbers.
- The simulation's opponents also play all-in or fold. Real ones raise small
  and limp. Good players gain from that against an all-in or fold player;
  weak ones lose more with it.
- Prizes and the fee are GGPoker's own tables (November 2026). Starting
  stacks and level lengths were looked up again in December 2026 ("Spin &
  Gold with six players", "The game", has the sources): 300 chips and levels
  of 1 and 2 minutes in x2 and x3, 500 chips and 3 minutes in x5, are on
  GGPoker's own page as printed in August 2022; the rest, and that there is
  no ante, is the word of the network's other site. 3 hands a minute is
  assumed (2 to 4 moves the win rate by 0.3 points).
- In the 2.4% of games that pay second place the ranges are not adjusted.
- Swings: at a 36% win rate a run of 13 lost games comes about once in 1,000
  games and a drop of 60 buy-ins is ordinary. Published bankroll advice is
  120 to 300 buy-ins.
- GGPoker forbids charts during play. The sheet is a study aid.


## Play to win: the quick guide's wider ranges

The quick guide (`guide/`) has two styles. `Tight` is everything above.
`Play to win` is the same engine with these changes, for a player who finds
the tight ranges give up too many pots. It counts chips only: no prizes.

Opening ranges, folded to you, 30bb or more:

| Seat (players behind) | Opens | Range |
|---|---|---|
| UTG (8) | 13% | 55+, A9s+, A5s-A3s, KTs+, QTs+, J9s+, T9s, 98s, AJo+, KQo |
| UTG+1 (7) | 17% | 44+, A7s+, A5s-A2s, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo+, KJo+ |
| UTG+2 (6) | 20% | 33+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, ATo+, KJo+, QJo |
| LJ (5) | 23% | 22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, ATo+, KTo+, QJo |
| HJ (4) | 27% | 22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 76s, 65s, 54s, A9o+, KTo+, QTo+, JTo |
| CO (3) | 36% | 22+, A2s+, K2s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A7o+, A5o, K9o+, Q9o+, J9o+, T9o |
| BTN (2) | 50% | 22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 95s+, 85s+, 74s+, 64s+, 53s+, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o, 87o |
| SB (1) | 50% | 22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o |

With 25bb or less every seat up to the cutoff loses its small suited
connectors and weakest suited hands (the cutoff keeps J9s and T9s and drops
J8s, T8s, 97s, 86s, 76s and below). The button opens the tight row there:
22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+,
Q9o+, J9o+, T9o (41%). The small blind keeps its row.

Why the button: a solver's opening width with 20bb (nine players, a big
blind ante, chips only) is 15.6% from the first seat, 31.2% from the cutoff
and 41.5% from the button (36.1% as a raise, 5.4% as an all-in). The rows
give 12%, 32% and 41%; the full button row made it 50%.

- **Opponents are taken to open the same rows.** So re-raises and all-ins
  over their raises get wider with them: there is more to fold out. Against
  a table that opens tighter than this, set Opponents to Tight. With 25bb
  or less a raise from the cutoff or the button is read as that seat's
  short row (32% and 41%), not the deep one (36% and 50%); the seats before
  them keep their full rows, which are no wider than a solver's with 20bb.
- **13 to 16bb, first in:** a hand of the row that is not a profitable
  all-in is raised to 2bb, and folded to an all-in unless the plan under it
  says call. The tight style folds it.
- **Against a raise from the cutoff or the button:** more calls and
  re-raises than the tight chart. Against a raise from the first seats 13%
  of hands instead of 9% (call JJ-66, AQs-ATs, KQs, KJs, QJs, JTs and AQo;
  small pairs with 15 times the raise behind; deeper than 45bb re-raise
  A5s and A4s as a bluff). Against the hijack 16% instead of 12%; on the
  button against the cutoff 20% instead of 15% (adds 44, A9s, A8s, 87s and
  KJo to the calls). A solver plays about 25% on the button against a
  first-seat raise with 100bb: this goes half of the way. The hijack and
  earlier seats, and the small blind's calls, keep the tight chart.
- **In position against a raise, 15 to 25bb:** a hand the chart plays that
  is no profitable all-in calls, with 10 points over the price.
- **You raised and were re-raised:** the all-in needs half as much (0.25bb,
  and 42% when called); TT+, AQs+ and AKo go on with 5 points over the
  price; in position with 25bb or more 77+, ATs+, KTs+, QTs+ and JTs call
  with 3 points over the price after an 8% discount on their equity.
- **The all-in bars are the tight style's.** The width comes from the rows
  and the calls, not from thinner all-ins.
- **Limits.** The rows are written by hand from standard modern ranges, not
  solved, and nothing here has been measured against results. They are
  right for a table that plays back the way these ranges assume; against
  players who never fold, drop the bottom of each row.

### The big blind against a raise (both styles of the guide)

One test for every hand, at every stack:

    equity against the raiser's range  x  the share of it the hand keeps
        must be at least  the price of the call + 3 points   (Tight: 5)

- **The price** is the call as a share of the pot after it. With a big
  blind ante and the small blind out: a raise to 2bb asks for 18%, 2.2bb
  20%, 2.5bb 23%, 3bb 27%, 4bb 32%. That is the whole effect of the size of
  the raise, and it is large: the guide asks how much they raised.
- **The share a hand keeps.** Out of position a hand folds some flops it
  would have won, so it turns only a part of its equity into chips: more
  when it is suited, connected or high.

  | Hand | Keeps | Hand | Keeps | Hand | Keeps |
  |---|---|---|---|---|---|
  | AA | 100% | AKs, KQs | 105% | KQo | 92% |
  | 77 | 86% | T9s | 104% | AJo, T9o | 84% |
  | 22 | 76% | A5s | 95% | K7o | 70% |
  | | | 76s | 93% | Q5o | 66% |
  | | | K7s | 90% | 72o | 54% |
  | | | 32s | 76% | | |

  Offsuit hands keep 2 points less each time the stack doubles over 25bb.
  Against a raise from the small blind the big blind acts last and every
  hand keeps 22 points more (110% at most).
- **Or an all-in.** With 25bb or less a hand moves all-in when that earns
  0.15bb or more; in Play to win only when it also earns more than the call
  is worth (the kept equity times the pot, less the call).
- **Every stack.** The coach's default style calls a raise only when it
  costs 12% of the stack or less and moves all-in or folds below that: with
  9bb it folds 63% of hands to a button raise of 2bb. The guide's styles do
  not. The price is the same 18% at 8bb, the big blind folds the same 16%
  of hands, and after a call this short the flop decides it: all-in with
  any pair or any draw, otherwise give up.
- **Against a solver.** How often the big blind folds: GTO Wizard's numbers
  as PokerNews printed them in 2026, and the guide's tables.

  | Raise from | to | Stack | Solver | Play to win | Tight |
  |---|---|---|---|---|---|
  | First seat of eight | 2bb | 25bb | 27% | 31% | 47% |
  | First seat of eight | 3bb | 25bb | 71% | 69% | 79% |
  | First seat of eight | 2bb | 50bb | 32% | 33% | 50% |
  | First seat of eight | 3bb | 50bb | 73% | 69% | 80% |
  | First seat of eight | 2.1bb (guide: 2.2bb) | 100bb | 37% | 45% | 62% |
  | First seat of eight | 3bb | 100bb | 73% | 70% | 82% |
  | Cutoff | 2.2bb | 100bb | 23% | 33% | 46% |
  | Cutoff | 3bb | 100bb | 47% | 57% | 69% |
  | Small blind | 2bb | 25bb | next to none | 1% | 9% |
  | Small blind | 2bb | 100bb | 1% | 5% | 14% |

  Against the small blind's 3.5bb with 100bb the solver calls 57% and
  re-raises more; Play to win folds 32% to 3bb and 47% to 4bb. So Play to
  win is within 4 points of the solver against an early raise with 25 to
  50bb and folds about 10 points more often against the cutoff with 100bb;
  Tight folds 10 to 17 points more than Play to win.
- **At the table.** Q5o in the big blind calls a cutoff raise to 2bb with
  20bb and folds to 2.5bb. A call that looks too loose is usually the
  answer for a smaller raise than the one that was made: check the size.
- **Callers in the pot.** The price counts their chips, so the equity
  counts their hands: each opponent by his odds against the hand (three
  hands of the same strength win a third each; against the cards dealt out
  this is right to a point on average, and 3 points low for suited
  connectors). The margin shrinks with the fair share of the pot: 2 points
  with one caller, 1.5 with two. The big blind then folds more than
  heads-up, although the price is better: with 40bb against a cutoff raise
  to 2bb Play to win folds 22% of hands, 39% when the button has called,
  52% when the small blind has called too. What still calls is suited,
  connected or high; offsuit hands like Q5o and J4o go. A player who
  called is taken to hold what his seat's chart calls with; a small blind
  who called, the button's calls (his own chart re-raises or folds).
- **Limits.** The share is a formula set against those ten numbers, not a
  solver, and nothing above has been set against a solver for pots with
  callers in.

## Turbo and hyper-turbo

The quick guide has a Blinds choice (Regular, Turbo, Hyper) and one set of
tables behind all three. This section says why, what the fast formats do
change, and what the tables were checked against.

### The play does not change with the speed

With the same stack, seat and action in front of you, the right play is the
same in a hyper-turbo as in a slow tournament: the cards, the blinds and the
antes of the hand are the same, and so is what each play wins and loses.
There are no "turbo ranges" for 15bb on the button that differ from the
regular ones. Published advice says the same: "we play the same range we
always do, but the faster the structure, the less we should pass marginal
spots". What the speed changes is around the hand:

- **The stacks you play.** A regular tournament is played at 30bb and more
  for hours. A turbo is at 15 to 25bb within an hour, a hyper at 5 to 15bb
  nearly from the start. The tables that matter are the short ones.
- **What a fold costs.** Blinds paid, and blinds grown by the time you play
  again (the clock, below).
- **Close plays.** Passing a thin edge to wait for a better one only makes
  sense when there is time to wait. In a turbo or a hyper, take the plays
  the guide marks close.
- **Prizes come sooner and with shorter stacks.** The bubble of a hyper is
  played with 5 to 10bb. The guide's Bubble stage is a rule of thumb
  (fold the close ones, 10 points more to call an all-in); with the stacks
  and prizes entered, `advise` or the table app is exact.

### What folding costs: the blinds clock

Eight players, from the button. One round of folding costs the two blinds
and the ante (2.5bb), and the blinds rise while it is paid. The stack after
that round, counted in the big blinds of that moment:

| Stack now | Regular | Turbo | Hyper |
|---|---|---|---|
| 30bb | 24.5bb | 21.5bb | 16.7bb |
| 20bb | 15.5bb | 13.6bb | 10.4bb |
| 15bb | 11.0bb | 9.6bb | 7.2bb |
| 12bb | 8.3bb | 7.2bb | 5.3bb |
| 10bb | 6.5bb | 5.6bb | 4.1bb |
| 8bb | 4.7bb | 4.0bb | 2.8bb |
| 6bb | 2.9bb | 2.4bb | 1.5bb |
| 4bb | 1.2bb | 0.8bb | 0.3bb |

Levels are taken as about 12 hands (regular, 10 to 12 minutes), 6.5 hands
(turbo, 5 to 6 minutes) and 3.5 hands (hyper, 3 minutes), each 17%, 20% and
22% higher than the one before: the coach's tournament model, fitted to
GGPoker fields. Hyper-turbos were not measured. `python3 -m poker_coach
clock --stack 12 --pos BTN --players 8 --speed hyper` gives the numbers for
any seat; the guide shows them under the answer.

What it means at the table:

- **A stack is worth what it will be when you next want to use it.** 12bb
  on the button of a hyper is 5bb a round later. First in from the button,
  an all-in gets through 56% of the time with 12bb and 18% with 5bb.
- **Under about 6bb the fold is gone.** The big blind has a third of the
  pot or less to call and calls with most of his hands. From there a hand
  has to win at a showdown, so the ranges below are tighter from the first
  seats than most players expect, and far wider from the small blind.
- **Do not pass a play the chart gives you** when a round of folding would
  leave less than 10bb. The plays are already the ones that earn chips;
  what waits behind a fold is a smaller stack, not a better spot.

### All-ins of 20bb or less: solved exactly

The usual push-or-fold chart, and the engine's own solver, leave two things
out, and with a short stack both count:

- **A short all-in is often called twice.** The solver sets the player who
  moves in against one caller at a time: when two would call, the first is
  the hand to beat and the other's chips are dead money. With a few big
  blinds the big blind calls with nearly everything and a second caller is
  the rule. With 3bb and nine players the old tables moved all-in first to
  act with 84% of hands where the answer is 26%, called an all-in on the
  button with 76% where it is 23%, and moved in behind a player who only
  called with 98%.
- **What was folded is out of the deck.** The solver deals every opponent
  from a full deck. But at a full table seven players have folded, and what
  they folded is mostly middle and low cards: those cards are rarer on the
  board and in the hands still to come, the aces and kings are not. Against
  an all-in a hand like T8o or 87o is about three points worse than its
  plain odds say, a small pair a little worse, a small ace a little better.
  With 6bb and nine players the old tables had the big blind call a cutoff
  all-in with 65% of hands where the answer is 47%. From 12bb up the two are
  within about 4 points of hands everywhere but the small blind first in
  (70% of hands for 63% with 12bb, 55% for 48% with 20bb).

So these all-ins are not left to that solver. The game (equal stacks, a
small blind of half a big blind, a big blind ante of one, every player
all-in or fold) is solved with real cards, every showdown and every side
pot (`tools/aof_solver.c`, the solver of the All-In or Fold tables, run by
`tools/build_short.py`), for tables of 9, 6, 5, 4 and 3 players, at every
stack from 2 to 10bb and at 12, 16 and 20bb (a stack between two of them is
read off the straight line between). Tables of 7 and 8 are read from the
last seats of the nine; two players are left to the engine's solver, which
is exact heads-up.

The numbers come from dealing cards, so they carry noise, and the hands a
chart is read for are the ones near zero. Each solution is therefore made in
two passes: every hand of every decision point is dealt 10,000 times, and
then every hand that came out near zero (within about four times the noise:
one hand in seven) is dealt another 100,000 times against the same solved
strategies. At a full table the second pass moved about a hundred hands a
stack to the other side of zero (1,140 over the twelve stacks). The hands
that were in from one seat and out from the next, three to eleven a stack
after the first pass, were gone with 7bb or less, and one to three were left
with 8 to 12bb, each inside the band where either play is right. After it a
number near zero is good to about 0.02bb with 6bb, 0.03bb with 10bb and
0.06bb with 20bb.

What the engine takes from the solution:

- **Up to 10bb, the whole answer.** Every hand is an all-in or a fold, and
  the solved game is the game.
- **From 11 to 20bb, the all-in.** There are small raises as well, and
  which hands raise is the opening range's business; but what an all-in
  earns first in, and whether to call one or two, is read from the exact
  numbers.
- **Who moved in.** With 10bb or less an all-in is the solved range itself.
  Deeper a player has other plays, and his all-in is taken a little
  tighter: a tenth tighter at 20bb, which is what the deeper tables have
  always assumed of a player with no read. Opponents (Tight, Loose) moves
  that range and so the calls; the all-ins first in are the same against
  everybody.

First in at a table of nine: the share of hands that are a profitable
all-in.

| Seat | 2bb | 3bb | 4bb | 5bb | 6bb | 7bb | 8bb | 9bb | 10bb |
|---|---|---|---|---|---|---|---|---|---|
| UTG | 29% | 26% | 23% | 21% | 20% | 18% | 17% | 16% | 15% |
| UTG+1 | 31% | 28% | 25% | 24% | 22% | 20% | 20% | 18% | 17% |
| UTG+2 | 36% | 30% | 28% | 28% | 24% | 23% | 22% | 20% | 19% |
| LJ | 39% | 33% | 31% | 29% | 29% | 27% | 25% | 24% | 22% |
| HJ | 41% | 36% | 33% | 32% | 32% | 30% | 29% | 28% | 25% |
| CO | 48% | 42% | 40% | 37% | 35% | 33% | 33% | 31% | 32% |
| BTN | 57% | 51% | 48% | 46% | 46% | 43% | 41% | 40% | 38% |
| SB | 100% | 96% | 85% | 79% | 76% | 75% | 73% | 67% | 68% |

With 3bb, the hands:

| Seat | All-in with |
|---|---|
| UTG | 44+, A2s+, K6s+, Q8s+, J9s+, T8s+, 98s, A7o+, A5o, KTo+, QTo+, JTo |
| UTG+1 | 44+, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, A7o+, A5o-A4o, KTo+, QTo+, JTo |
| UTG+2 | 44+, A2s+, K4s+, Q8s+, J8s+, T8s+, 98s, A4o+, K9o+, QTo+, JTo |
| LJ | 33+, A2s+, K3s+, Q8s+, J8s+, T8s+, 98s, A2o+, K9o+, Q9o+, JTo |
| HJ | 33+, A2s+, K2s+, Q6s+, J7s+, T8s+, 98s, A2o+, K8o+, Q9o+, J9o+ |
| CO | 22+, A2s+, K2s+, Q4s+, J7s+, T7s+, 97s+, A2o+, K5o+, Q8o+, J9o+, T9o |
| BTN | 22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 97s+, 87s, A2o+, K2o+, Q6o+, J8o+, T8o+ |
| SB | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, A2o+, K2o+, Q2o+, J2o+, T2o+, 92o+, 82o+, 72o+, 63o+, 53o+, 43o |

With 6bb:

| Seat | All-in with |
|---|---|
| UTG | 33+, A2s+, K9s+, Q9s+, J9s+, T9s, A8o+, KJo+, QJo |
| UTG+1 | 22+, A2s+, K9s+, Q9s+, J9s+, T9s, A7o+, KTo+, QJo |
| UTG+2 | 22+, A2s+, K9s+, Q9s+, J9s+, T9s, A5o+, KTo+, QJo |
| LJ | 22+, A2s+, K7s+, Q9s+, J9s+, T9s, A2o+, KTo+, QTo+, JTo |
| HJ | 22+, A2s+, K5s+, Q8s+, J8s+, T8s+, A2o+, K9o+, QTo+, JTo |
| CO | 22+, A2s+, K2s+, Q7s+, J8s+, T8s+, 98s, A2o+, K8o+, Q9o+, JTo |
| BTN | 22+, A2s+, K2s+, Q3s+, J7s+, T7s+, 97s+, 87s, A2o+, K2o+, Q8o+, J9o+, T9o |
| SB | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 84s+, 74s+, 64s+, 53s+, 43s, A2o+, K2o+, Q2o+, J2o+, T3o+, 96o+, 86o+, 76o |

With 10bb:

| Seat | All-in with |
|---|---|
| UTG | 44+, A7s+, A5s, K9s+, Q9s+, J9s+, T9s, ATo+, KQo |
| UTG+1 | 33+, A3s+, K9s+, Q9s+, J9s+, T9s, ATo+, KJo+ |
| UTG+2 | 22+, A3s+, K9s+, Q9s+, J9s+, T9s, A9o+, KJo+ |
| LJ | 22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, A8o+, KTo+, QJo |
| HJ | 22+, A2s+, K9s+, Q9s+, J9s+, T9s, A4o+, KTo+, QJo |
| CO | 22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, 87s, A2o+, KTo+, QTo+, JTo |
| BTN | 22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 97s+, 87s, 76s, A2o+, K9o+, Q9o+, J9o+, T9o |
| SB | 22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 94s+, 84s+, 74s+, 64s+, 53s+, 43s, A2o+, K2o+, Q2o+, J5o+, T7o+, 97o+, 87o, 76o |

Calling one all-in at a table of nine: the share of hands that call, in the
solved game.

| You, and the all-in from | 2bb | 3bb | 4bb | 5bb | 6bb | 7bb | 8bb | 9bb | 10bb | 12bb | 16bb | 20bb |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| UTG+1, UTG | 23% | 17% | 14% | 12% | 11% | 9% | 8% | 8% | 8% | 6% | 4% | 4% |
| BTN, UTG | 30% | 23% | 20% | 16% | 13% | 11% | 10% | 10% | 8% | 6% | 5% | 5% |
| BTN, CO | 38% | 31% | 29% | 24% | 22% | 19% | 18% | 17% | 16% | 15% | 12% | 10% |
| SB, BTN | 77% | 55% | 44% | 36% | 33% | 31% | 29% | 26% | 26% | 22% | 18% | 15% |
| BB, UTG | 100% | 100% | 95% | 60% | 36% | 27% | 21% | 17% | 12% | 10% | 5% | 5% |
| BB, CO | 100% | 100% | 95% | 67% | 47% | 36% | 31% | 28% | 27% | 25% | 18% | 13% |
| BB, BTN | 100% | 100% | 96% | 73% | 52% | 45% | 36% | 33% | 31% | 28% | 23% | 18% |
| BB, SB | 100% | 100% | 97% | 79% | 70% | 61% | 56% | 50% | 48% | 43% | 34% | 30% |

The same seats at a smaller table, where fewer players have folded. The
big blind against an all-in from the button:

| Players | 2bb | 3bb | 4bb | 5bb | 6bb | 7bb | 8bb | 9bb | 10bb | 12bb | 16bb | 20bb |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 9 | 100% | 100% | 96% | 73% | 52% | 45% | 36% | 33% | 31% | 28% | 23% | 18% |
| 6 | 100% | 100% | 100% | 82% | 61% | 47% | 43% | 38% | 33% | 29% | 23% | 18% |
| 5 | 100% | 100% | 100% | 85% | 63% | 50% | 45% | 37% | 35% | 29% | 24% | 21% |
| 4 | 100% | 100% | 100% | 86% | 66% | 54% | 46% | 39% | 36% | 31% | 24% | 18% |
| 3 | 100% | 100% | 100% | 89% | 70% | 56% | 48% | 41% | 37% | 31% | 25% | 20% |

- **The first seats are tight and stay tight.** A quarter of the hands with
  3bb: pairs from 44, any suited ace, the big offsuit aces and kings, the
  suited cards that make straights. 7-2, 9-4 and their like are folds
  with any stack: they do not win a three-way pot often enough.
- **The small blind moves in with almost anything** up to 4bb, and with
  three hands in four up to 8bb: only the big blind is left, and he has a
  large part of his stack in already.
- **The big blind calls nearly every all-in up to 4bb** (he has two of his
  big blinds in), and from there his calls shrink fast: at a full table
  with 8bb about a third of his hands against the button.
- **Everybody between them calls far tighter than the price says.** On the
  button against a first-seat all-in of 3bb the price is 35%, and a hand
  needs 40 to 45% against the all-in alone: the blinds behind come along
  too often.
- **Short-handed, everybody plays more hands**, the big blind most of all:
  fewer players have folded, so more of the middle cards are still in the
  deck.
- **A player who only calls with 6bb or less is not folding.** The spot is
  answered as his all-in, with a caller's weaker hands in place of the
  hands of an all-in. In the big blind the other choice is a free flop,
  worth about a fifth of the pot: the weakest hands check.
- **On the bubble** (the guide's Bubble stage) a call read from these
  tables must have 10 points of equity to spare over everything it needs,
  hand by hand; the close ones are folded as everywhere.

### What it was checked against

- **The solver against a second program.** `tools/check_short.py` plays the
  same game out in plain Python (its own pot and side-pot arithmetic, the
  engine's hand evaluator, the other players following the solver's
  strategy) and compares what a hand earns with the solver's figure: at 71
  decision points (tables of four, six and nine players, 3 to 16bb) the two
  agree within the noise of both: 0.1bb with 6,000 deals up to 8bb, where
  the one gap of 0.2bb closed to 0.03bb with 40,000 deals; with 16bb, on
  hands far from zero, which only the first pass sampled, gaps of 0.3bb,
  which is that pass's noise there.
- **The solver against itself.** At every decision point with nobody or one
  player all-in, the strategy it trained gives up 0.001 to 0.004bb each time
  the decision comes up (0.01 to 0.03bb with two players all-in, where a
  spot comes up rarely) to the best reply.
- **A straight line between stacks.** The answers at 10bb, drawn from 8bb
  and 12bb as if 10bb had not been solved: 1.4% of hands change sides first
  in and 0.7% of the calls, all of them at the edge of a range (0.0005bb a
  decision). That gap is the widest there is below 12bb and the same as
  between 12, 16 and 20bb.
- **Heads-up, against the published equilibrium** (HoldemResources, no ante,
  1.5 to 20bb): the engine's all-in range differs on 0.3% of hands and its
  calling range on 0.1%.
- **Two to four players, against the exact solver** (no ante, 4 to 20bb): 2
  to 4% of hands differ, each worth 0.15bb at most to either side.
- **The engine's own solver against it**, nine players with the ante, at the
  stacks where both can be asked: first in it was within 4 points of hands
  from the first five seats at every stack from 8 to 20bb, and too wide from
  the cutoff, the button and the small blind: by 4 to 10 points with 7 to
  9bb (the button 50% of hands for 43% with 7bb), by up to 7 points with 12
  to 20bb. Its calls of an all-in were 5 to 9 points too wide in the big
  blind with 7 and 8bb and within 4 points from 9bb up.
- **Against a solver's opening widths with 20bb** (nine players, a big blind
  ante, chips only): 15.6% from the first seat, 31.2% from the cutoff, 41.5%
  from the button, where the guide's Play to win opened 12%, 31% and 50%.
  The button now opens 41% with 25bb or less, and a raise from the cutoff or
  the button at those stacks is read as 32% and 41%, not as the deep 36% and
  50%. Against the button's 2bb raise with 20bb the solver's big blind folds
  15.5% of hands; the guide's folds 19.9% in Play to win and 27% in Tight.
- **The tables against the engine, and the page against the tables.** The
  tests ask a sample of every family again and compare; a browser run asks
  the page 700 random spots at their real table size and compares each
  answer with the engine's.

### Limits

- The exact tables are for a big blind ante. GGPoker's ante is paid by every
  player: the same money at eight players, but the big blind keeps one big
  blind more behind, which matters a little with 2 to 4bb, and at a
  short-handed table there is less ante in the pot than the tables count.
- They are for equal stacks, or for players behind who cover you. With a
  shorter stack still to act, with prizes counted, or with a strong read on
  a player, the engine's solver answers as before and says in a warning that
  it reads weak hands too well at this depth.
- First in they are an equilibrium: every player calls correctly, and the
  Opponents choice does not move them.
- Above 10bb the solved game is not the whole game: its all-in ranges stand
  for players who, in a real game, also raise small. That is the same
  reading of an all-in as before, with better arithmetic.
- Tables of 7 and 8 players are read from the nine: the seats that are not
  there count as players who folded. At eight players that costs about
  0.001bb a hand (the big blind calls 2 to 6 points of hands too few).
- Their numbers carry noise from dealing cards. After the second pass a
  number near zero is good to about 0.02bb with 6bb, 0.03bb with 10bb and
  0.06bb with 20bb; a play within 0.05bb (0.1bb with 20bb) is marked close,
  and inside that band a hand can be in at one stack and out at the next.
  With two players all-in before you only the first pass was run: those
  numbers are good to 0.05bb with a few big blinds and 0.2bb with 20, and a
  play within 0.15bb or more is marked close.
- Against a raise that does not commit the raiser, and behind a player who
  only called with 7bb or more, the engine's solver answers, with neither of
  the two effects above. What that costs can be read off the check above: a
  few points of hands too wide from the late seats and in the big blind.
- The small blind first in with 13 to 20bb moves all-in or folds, half its
  hands at 20bb. That is the equilibrium for a seat that may only do that; a
  solver with every play open moves all-in with a tenth of its hands there
  and calls or raises small with most of the rest. The all-in is the best
  play the guide has for those hands, and it swings.
- The clock's levels are averages. A real structure has its own steps.
- Nothing here has been measured against results at the table.

## Spin & Go in the quick guide

The quick guide's Game choice has a second game besides the tournament:
Spin & Go (GGPoker's Spin & Gold, PokerStars' Spin & Go). Same page, same
controls; what changes is the game behind the tables. This section says
what is different, why, and what it was checked against.

### What matters in a spin, and what does not

- **The game.** Three players (two once one is out), blinds of a half and
  one big blind, no ante, and one prize in nearly every game (all of
  GGPoker's x2 to x5 games, 97.6% of them). With one prize, chips are
  money: the play that wins the most chips is the right one.
- **The buy-in does not change the play.** A $1 spin and a $50 spin are
  the same game; the buy-in only tells you what kind of players you meet.
- **The multiplier does not change it either**, except in the games that
  pay second place (GGPoker x10 and up, about one game in forty). There
  prizes are counted (ICM) and the guide's tables are not the answer: call
  all-ins tighter while a shorter stack can still bust first, and use the
  table app with the prizes typed for the exact answer.
- **Being the chip leader is no reason to play tighter.** The chips the
  biggest stack has over the second biggest can never change hands, so a
  leader with 8bb against 6bb and 5bb plays exactly as if he had 6bb. And
  with one prize a chip lost costs what a chip won is worth: there is no
  survival bonus to protect.
- **Play to win only.** The guide's Tight style is the tournament's,
  built to survive until a prize. In a spin there is nothing to survive
  for, so the Style choice is not offered.

### Why it plays tighter than the tournament tables

The tournament tables are made with a big blind ante of one big blind: 2.5bb
in the pot before the cards, where a spin has 1.5bb. Every all-in that gets
through wins two thirds more there, so every range is wider: the tournament
tables at three players are too loose for a spin, and most of all in the
calls. Share of hands, three equal stacks, tournament table / spin:

| Spot | 3bb | 4bb | 5bb | 6bb | 8bb | 10bb | 12bb | 16bb | 20bb |
|---|---|---|---|---|---|---|---|---|---|
| Button first in | 57 / 43 | 55 / 43 | 54 / 39 | 49 / 38 | 48 / 36 | 43 / 33 | 40 / 30 | 34 / 25 | 33 / 23 |
| Small blind first in | 100 / 76 | 92 / 73 | 85 / 69 | 82 / 70 | 77 / 61 | 71 / 55 | 67 / 52 | 60 / 44 | 54 / 40 |
| Small blind calls the button | 72 / 47 | 58 / 35 | 46 / 31 | 42 / 28 | 35 / 22 | 29 / 18 | 26 / 16 | 20 / 13 | 15 / 10 |
| Big blind calls the button | 100 / 89 | 100 / 60 | 89 / 44 | 70 / 37 | 48 / 29 | 37 / 23 | 31 / 21 | 25 / 15 | 20 / 11 |
| Big blind calls the small blind | 100 / 89 | 100 / 70 | 92 / 60 | 80 / 50 | 64 / 44 | 54 / 36 | 47 / 33 | 38 / 25 | 33 / 20 |
| Big blind calls both | 100 / 81 | 96 / 54 | 75 / 37 | 59 / 29 | 37 / 17 | 27 / 13 | 19 / 10 | 13 / 7 | 11 / 6 |

(First in from 12bb up, the share whose all-in earns; beside it both games
also raise small with other hands.)

That is the "very aggressive" of the tournament guide used for a spin.

### Unequal stacks, solved exactly

Stacks in a spin are rarely equal, and the short stack is often short in
big blinds too. So the spin tables are not made for "the effective stack"
but for every player's stack:

- **Two numbers matter.** The biggest stack is cut down to the second, and
  what is left is two players with the same stack `X` and one with `Y`
  (no more than `X`), in one of the three seats, or three equal stacks.
  Heads-up only the smaller stack matters.
- **The grid.** `X` of 2 to 10bb in steps of one, then 12, 14, 16, 18, 20,
  25 and 30bb; `Y` of 1, 1.5, 2 to 10bb, 12 to 20bb in steps of two, and
  25bb, under `X`; the short stack on the button, in the small blind or in
  the big blind. Heads-up 1 to 30bb. 491 games in all
  (`tools/build_spin_exact.py`, about two and a half hours on four
  processors), each solved by the solver of the All-In or Fold tables
  (`tools/aof_solver.c`: real cards, every showdown and side pot) with 20
  million training deals, and then every hand of every decision dealt
  50,000 times against the solved strategies (`poker_coach/spin_exact.py`,
  `data/spin_exact.json`).
- **Decisions that never come.** With 1bb in the small blind a player calls
  every all-in, so "the small blind folded" never happens in the solution.
  Real players do fold there, so such a decision is trained as if it came
  now and then and sampled with the earlier players' hands trembling (each
  play at least 2% likely).
- **What the engine takes from it.** With about 10bb or less every hand is
  an all-in or a fold and the solved game is the whole answer. Deeper, an
  all-in first in and every call of one or two all-ins are read from it
  (up to 30bb); the small raises and the calls of a raise are the engine's
  opening rows and price tests, as in the tournament tables. `advise` and
  `quick --spin --stacks "BTN=12,SB=8,BB=5"` read it whenever the game is a
  spin's: two or three players, no ante.

The chip leader who is short in big blinds plays the short game. Stacks of
9, 6 and 5bb, the leader on the button: the tournament tables (6bb, a big
blind ante) move in with 49% of hands, a spin with 38%; the big blind with
5bb calls that all-in with 89% of hands in the tournament tables and with
42% in a spin. How much the other stacks change a play when they are not
equal:

- **The button first in with 10bb** moves all-in with 33% of hands when
  both blinds have 10bb, 35% when either blind has 3 to 6bb (a short blind
  calls more, but can only win his stack), and 24% when the big blind has
  1bb: he is all-in already, calls every time, and the small blind comes
  along cheaply.
- **The small blind first in with 10bb** moves in with 55% of hands against
  a big blind of 10bb, 70% against 5bb, 78% against 3bb and every hand
  against 1bb.
- **A short button against deep blinds** (15bb each): with 3bb the big
  blind calls his all-in with 94% of hands, with 6bb with 38%, with 10bb
  with 24%.

### The players you meet

The Opponents choice reads three solved answers:

- **Standard** is the equilibrium: nobody can do better against it.
- **Loose** is the best reply to players who move all-in as the solution
  does but call an all-in with half as many hands again: the common
  mistake of low-stakes spins. The weak steals go, the strong hands stay:
  fewer all-ins first in (with 10bb the button 26% of hands instead of 33%,
  as the spin command's loose table has it); the calls stay about the same,
  a few more against two all-ins.
- **Tight** is the best reply to players who move in and call with a fifth
  fewer hands: far more all-ins, fewer calls. A best reply goes all the way:
  against callers a third tighter the button would move in with three hands
  in four with 10bb, which costs a lot if the table is only a little tight,
  so the gentler model was chosen. Use it for a table that has been seen
  folding a lot.

Share of hands, three equal stacks, Standard / Loose / Tight:

| Spot | 4bb | 6bb | 8bb | 10bb | 12bb | 16bb | 20bb |
|---|---|---|---|---|---|---|---|
| Button first in | 43 / 40 / 52 | 38 / 35 / 58 | 36 / 29 / 51 | 33 / 26 / 51 | 30 / 23 / 44 | 25 / 16 / 31 | 23 / 15 / 30 |
| Small blind first in | 73 / 70 / 96 | 70 / 57 / 99 | 61 / 50 / 88 | 55 / 44 / 86 | 52 / 38 / 73 | 44 / 32 / 72 | 40 / 27 / 66 |
| Small blind calls the button | 35 / 39 / 33 | 28 / 27 / 22 | 22 / 23 / 18 | 18 / 18 / 14 | 16 / 15 / 13 | 13 / 11 / 10 | 10 / 11 / 9 |
| Big blind calls the button | 60 / 63 / 54 | 37 / 36 / 30 | 29 / 30 / 24 | 23 / 23 / 18 | 21 / 19 / 15 | 15 / 13 / 11 | 11 / 12 / 10 |
| Big blind calls the small blind | 70 / 72 / 60 | 50 / 55 / 44 | 44 / 43 / 33 | 36 / 36 / 28 | 33 / 33 / 27 | 25 / 25 / 18 | 20 / 22 / 15 |
| Big blind calls both | 54 / 56 / 49 | 29 / 33 / 24 | 17 / 23 / 14 | 13 / 16 / 11 | 10 / 13 / 9 | 7 / 9 / 7 | 6 / 8 / 4 |

Every player around you has to be of that kind (Opponents sets them all);
with one solid player behind, Standard is the answer.

### Deeper than about 10bb

The solved game has only all-ins. Deeper, spins are played with small
raises and limps, and there the tables are the engine's own plays, in the
Play to win style, with the exact all-in numbers beside them. Against
published solver figures for three-player spins without an ante (GTO
Gecko's):

| Spot | Solver | Guide |
|---|---|---|
| Button first in, 25bb | raises about 40% | raises 41% |
| Big blind against the button's min-raise | defends 65 to 70% | 65% (12% all-in, 53% call) |
| Heads-up, the button first in, 15 to 25bb | plays 70 to 80% | 80% |
| Heads-up, the big blind against a min-raise | defends about 70% | 69% (24% all-in, 45% call) |
| Small blind against the big blind | plays about two hands in three, many as a limp | 50%, as raises or all-ins, no limps |

Three things were wrong for three players or two, and were changed. The
first holds in tournaments too and changed the tournament guide's heads-up
tables, which were built again; the other two hold in a spin only (no ante,
three players or two), so the tournament tables, made for nine players and
read by smaller tables, stay the engine's answers:

- **The heads-up raise.** Heads-up the engine took a raise from the button
  to be a small blind's raise at a full table (36 to 50% of hands); it is
  now the heads-up button's 80% (`ranges.villain_open_range`, `heads_up`).
  The big blind's defence went from 57% to the figure above.
- **A small re-raise.** It was taken from the full table's ranges: about 7%
  of hands, mostly strong ones, so a button that raised folded 96% of hands
  to a re-raise to 6bb with 20bb. Three-handed and heads-up a re-raise is
  much wider (a spin guide puts the big blind's against the button at 10
  to 15%): an unknown player is now taken to re-raise 12.5% of hands
  three-handed and 16% heads-up, a tight one a step less, a loose-aggressive
  one a step more (`ranges.threebet_range` with `players`), and the all-in
  over it goes by what it earns. The button now goes on with 10% of hands
  there (4% before), about a quarter of the hands it raised.
- **The small blind behind a limp.** The full-table rule limps behind only
  with small pairs and suited cards from 25bb, so the small blind folded
  three hands in four behind the button's limp, where completing costs half
  a big blind for a pot of three. Three-handed with 17bb or more it now
  completes every hand whose equity against the limper and the big blind,
  times the share of it a hand keeps out of position, beats the price by
  4 points (the big blind raises two limpers about a fifth of the time):
  with 20bb it raises 24% of hands, completes 38% and folds 38%. With
  16bb or less it moves all-in or folds, as before.

Two gaps are left. The small blind first in raises or folds, where a
solver also limps with most of the hands the guide folds. And with 9 to
12bb every first-in play is an all-in or a fold: the small raise starts at
13bb, as in the tournament tables, and below that the solved all-in or fold
game answers. A solver raises small or limps most of the hands the guide
folds there: heads-up with 10bb it plays 88% of hands, the guide 57% (80%
from 13bb). So a hand can be an all-in with 8bb, a fold with 9 to 12bb and
a raise with 14bb (Q5o heads-up). The all-ins are right; the folds give up
what a small raise or a limp would have won.

### What it was checked against

- **The solver against a second program.** `tools/check_short.py` plays the
  game out in plain Python with the real stacks and no ante: at nine setups (three players with the short stack in each seat, 4 to
  12bb, and heads-up with 20bb), the two hands nearest zero and one clear
  hand at every decision, 153 numbers. With 4,000 to 6,000 deals the check
  is good to about 0.1bb (0.15bb with 12bb), and 148 of them are within
  twice that, as many as noise allows. The largest gaps (0.26bb with 9bb,
  0.4 and 0.5bb with 12bb) were checked again with fresh sets of 30,000 to
  40,000 deals and the solver's number sampled 400,000 times: the two then
  agree within 0.1bb.
- **The solver against itself.** At all 2,842 decisions the trained strategy gives
  up 0.001bb on average (half that, the median) each time the decision
  comes up, to the best reply. Fourteen give up more than 0.01bb and the
  most is 0.04bb, all of them decisions that rarely come (a big blind
  facing two all-ins of 25 to 30bb, a small blind of 1.5bb who folded).
  Twenty-eight never come in the solution and were answered with trembling
  hands.
- **Against the older spin tables.** The spin command's tables
  (`tools/build_spin.py`, equal stacks, made earlier and separately): with
  the same equal stacks the new solution differs on 1 to 4% of hands, all
  at the edge of a range.
- **The page against the engine.** A browser run gives the page 800 random spots (every family, three players and two, unequal stacks, the three kinds of opponents) and compares its answer for six hands of each, 4,800 in all, with the engine asked afresh: none differ, nor do the big blind's numbers under the answer (408 hands).
- **The tables against the engine.** `tests/test_spin_exact.py` holds the
  engine to the solution, and `tests/test_guide.py` asks a sample of the
  spin tables again.

### Limits

- The page reads the nearest solved stacks, in the same proportion, and
  says so under the answer. The engine (`advise`, `quick`) draws the
  answers between them in a straight line.
- A short stack under one big blind is read as one big blind.
- Above 30bb the page reads 30bb. In the x2 and x3 games (15bb to start)
  no effective stack is ever that deep.
- Games that pay second place (x10 and up) are not covered: prizes count
  there, and the table app with the prizes typed answers by ICM.
- Six-player spins (6-Max) are not in the guide: `quick --players 6 --goal
  chips`, or the table app.
- A limp and then a raise (the small blind limps, the big blind raises)
  has no table.
- Every number comes from dealing cards, each hand 50,000 times at every
  decision (the Loose and Tight answers 20,000 times): a call is good to
  about 0.004bb for each big blind of the stack, 0.05bb with 12bb, as a
  check with 400,000 deals showed. A play within twice that (at least
  0.05bb; 0.1bb with 12bb, 0.16bb with 20bb; half again for Loose and
  Tight) is marked close, and inside that band a hand can fall either way.
- The deeper plays (small raises, limps, calls of a raise) are the
  engine's rules, not a solver's; the table above is how far they are
  from one.
- Checked in headless Chromium on Linux only. Nothing here has been
  measured against results at the table.

## Spin & Gold with six players

The quick guide's front page (`guide/index.html`, `guide/six/`) is for GGPoker's Spin & Gold with six players.
It has the same controls as the earlier guide, but nothing in it is read from tables: the answer is worked
out in the page for the table as it stands. This section says what the game is, what that does to the play,
what changes against players who do not fold for the prizes, how the answers are made, how a game is
recorded and what all of it was checked against.

### The game

From GGPoker's own page (ggpoker.com/poker-games/spin-gold, December 2026). Six players, buy-ins of $0.25, $1,
$3, $5, $10 and $20, a fee of 7% of every buy-in. A wheel sets the prizes:

| Wheel | 1st | 2nd | 3rd | 4th | Games in 100 million ($1) |
|---|---|---|---|---|---|
| x4 | 2.5 | 1.5 | | | 47,863,880 |
| x6 | 4 | 2 | | | 44,624,080 |
| x8 | 5 | 3 | | | 2,650,000 |
| x10 | 5 | 3 | 2 | | 2,500,000 |
| x20 | 10 | 6 | 4 | | 2,350,000 |
| x100 | 40 | 30 | 20 | 10 | 8,000 |
| x200 | 80 | 60 | 40 | 20 | 4,000 |
| x100,000 | 30,000 | 22,000 | 17,000 | 13,000 (and two more) | 40 |

Prizes are in buy-ins. The biggest prize and the last digits of the x4 and x6 counts differ a little by
buy-in. Six buy-ins pay back 5.58 on average, so a player no better than the table loses 7% a game.

- **Stacks, blinds and time** (looked up again on 27 December 2026; for each part it is said whose word it
  is). One list of 26 blind levels serves every wheel, with three players and with six: 10/20, 15/30, 20/40,
  30/60, 40/80, 50/100, 60/120, 75/150, 90/180, 100/200, 125/250, 150/300, 175/350, 200/400, 225/450,
  250/500, 300/600, 350/700, 400/800, 500/1000, 600/1200, 750/1500, 900/1800, 1000/2000, 1250/2500,
  1500/3000. The wheel sets the chips a player starts with, how long a level lasts and the time bank:

  | Wheel | Chips to start | Big blinds at 10/20 | A level lasts | Time bank |
  |---|---|---|---|---|
  | x4 | 300 | 15 | 1 minute | 10 seconds |
  | x6 | 300 | 15 | 2 minutes | 10 seconds |
  | x8 | 500 | 25 | 2 minutes | 30 seconds |
  | x10 | 500 | 25 | 3 minutes | 30 seconds |
  | x20 | 500 | 25 | 10 hands | 30 seconds |
  | x100, x200 | 800 | 40 | 15 hands | 30 seconds |
  | the jackpot | 1,000 | 50 | 20 hands | 30 seconds |

  - *GGPoker's own word*: the 26 levels and the rows x4, x6 and x10, from its Spin & Gold page as it was
    printed on 1 August 2022 (an exhibit its owner filed with the United States trademark office:
    ttabvue.uspto.gov/ttabvue/ttabvue-91268260-OPP-14.pdf, exhibit 3); 12 seconds to act, after which the
    time bank runs, and time banks of 10 to 30 seconds by the multiplier, from its help centre
    (help.ggpoker.com, "Spin & Gold - Frequently Asked Questions", changed last on 11 December 2026). Its
    page of today prints no table, only that chips, blinds and time bank depend on the multiplier.
  - *The network's other site* (Natural8, which deals the same games; natural8.com/en/poker/spin-and-gold,
    today): the whole table, the same 26 levels, and in words "No antes are used in Spin and Gold" (its
    blog, 2023). GGPoker does not say that in words; its tables have no column for an ante. The x8 row and
    the levels counted in hands rest on this site and on guides: GGPoker's page of 2022 had 4, 5 and 8
    minutes in the last three rows.
  - *GGPoker's own hand histories* (thirteen games of December 2026; "Reading the hand history", below).
    No ante in any of them, and the levels of the list as far as the games went (75/150).
    - Five games had 300 chips and a level a minute. Two came with their summaries (a prize pool of four
      buy-ins), and there every hand lies in its level counted from the start of the tournament. That
      settles the x4 row.
    - Seven games had 300 chips and a level every two minutes (between 104 and 143 seconds by the hands'
      own times; between 117 and 125 in the four long games). No other wheel of the table starts with 300
      chips, so these are the x6 row; that their prize pool was six buy-ins only their summaries can say,
      and those did not come.
    - One game had 500 chips and stayed at 10/20 for its ten hands, the tenth 246 seconds after the first:
      none of the timed levels of the table's 500-chip wheels (two minutes in x8, three in x10), so by the
      table a x20 game, whose level is ten hands. The player was out in the tenth hand and the step itself
      was not seen. GGPoker's page of 2022 had four minutes in that row; the tenth hand began six seconds
      or more after that.
    - Hands a minute: 1.9 with six players, 2.4 with five, 3.0 with four, 4.2 with three and 5.5 heads-up,
      in 231 hands.
  - *Not found*: what comes after the 26th level (no game gets there: its big blind is 3,000 chips, and
    all the chips of a x4 game are 1,800); anything of GGPoker's from 2026 that states the level of 2
    minutes in x6 in words. One post on GGPoker's blog (28 January 2026) says 500 chips to start and a
    level every 3 minutes, against its own table, the other site and every guide; the tables are followed
    here, and the seven games above are with them.
  - Earlier versions of this playbook had the first twelve levels only, from two guides, and "ten seconds
    to act": ten seconds is the time bank of the x4 and x6 games.
- **Players out in the same hand** (GGPoker's rule): the one who started the hand with more chips finishes
  higher; with the same chips, the one closer to the left of the button. Seen once in the hand histories:
  two players out against the third, and the one who had started the hand with more chips was second.
- **The button** moves to the next player still in, and the two players after it post the blinds, whoever
  went out (GGPoker's hand histories: 47 players out in thirteen games, 30 of them from a blind, three
  times two in one hand). So the player after a big blind who goes out posts the small blind next and
  never that big blind, and after the small blind goes out the big blind is the button next hand. A
  player with fewer chips than a blind posts what is left (seen once: 29 chips at 30/60), and the bet to
  call before the flop is the whole big blind all the same. The simulator moves the button the same way.
- **Insurance** costs one more buy-in ("Cost of insurance is equal to the buy-in") and pays when the wheel
  lands on the lowest multiplier: x4 with six players, x2 with three. What comes back is said in GGPoker's
  help centre ("Spin Insurance - Frequently Asked Questions", changed last on 8 December 2026): "If the
  wheel spins the lowest multiplier, the player receives their total entry cost back (the buy-in plus the
  insurance fee) and continues to play for the prize pool." With any other multiplier the insurance "is
  considered settled (lost) and is non-refundable". So that game is played for nothing, as two guides had
  it (World Poker Deals, May 2026; PokerFuse, 2020). The game's own page says only "you get your buy-in
  back", and the first lines of the same help page that the insurance "pays out the buy-in amount"; the
  sentence quoted is the one that counts the money. The lowest multiplier comes in 47.86% of games. The
  insurance is then a bet of one buy-in that wins one buy-in 47.86% of
  the time: it costs 4.3% of a buy-in a game on top of the fee, so an even player loses 11.3% a game with
  it (if only the buy-in came back it would cost 52%). The wheel does not depend on the play, so no way
  of playing makes it pay. It does not smooth the results either: one game swings by 1.5 buy-ins without
  it and by 1.7 with it (standard deviation, an even player, the jackpot row left out), because the bet
  is bigger than what it hedges. A good regular is said to win 2 to 3% of a buy-in a game, which is less
  than the insurance costs. Not worth buying.

### What the prizes do to the play

Second place takes 37.5% of the pool in a x4 game and a third in a x6 game. So a chip lost costs more than a
chip won is worth, most of all when one more player out means a prize. The three-player game is the other
way round (one prize, chips are money), which is why its tables are wrong for this one.

The play among players who all count the prizes (on the page: every player Solid), and the same table solved
for chips alone:

| Spot (x4 prizes) | With the prizes | On chips alone |
|---|---|---|
| Six players, 15bb each: the big blind calls a button all-in | 10% of hands | 16% |
| ... and a call needs | 50% equity | 46% |
| Three left, 10bb each: the button moves in first | 13% | 33% |
| ... the small blind moves in first | 83% | 58% |
| ... the big blind calls the button | 5% | 24% |
| ... the big blind calls the small blind | 18% | 36% |
| Three left, 9/6/5bb: the big blind (5bb) calls the button | 14% | 43% |
| ... and a call needs | 52% equity | 38% |

(The shares are the hands that gain, as the page's chart colours them. The button's border is flat: another
13% of hands are folds within the band where either play is right, and the solved range itself moves in with
18%.)

- **Calls of an all-in get tight, and tighter as the money nears.** With three left almost nothing calls.
- **So the player who moves in first gets through**, and the small blind against one big blind moves in with
  four hands in five.
- **But the button with three left is tight**: when he folds, the two blinds may knock each other out, and
  he moves up for nothing.
- **Heads-up it is chips again**: both players have the second prize.
- **Against players who call too much** the weak all-ins go: on the button with 9/6/5bb, 35% of hands against
  solid blinds and 5% against blinds who call with 1.6 times the hands.

### Players who do not fold for the prizes

Everything above is the play among players who all count the prizes. Many players do not: they come from the
three-player game, or from a chart made for chips, and call an all-in whenever the chips in the pot say so.
How many is not known (nothing here was measured at real tables), so the page assumes neither. Every player
on the page has a kind, one tap to change:

- **Solid** plays the solved ranges, and so folds for the prizes.
- **For chips** takes no account of the prizes. The ranges are those of the same table solved for chips alone
  (the right-hand column above): an all-in is called with about one and a half times the solved hands at the
  start of a game, and with up to five times as many when three players are left.
- **Unknown**, the kind every player starts as, is one or the other: seven times in ten the solved range,
  three times in ten the range for chips. A player decides once in a hand, so that mix is all there is to
  believe about that player, and the answer is the best play against it. The three in ten is a choice, not a
  count of players: of the shares played in whole games it gave up least whichever kind the table turned out
  to be ("Whole games", below). Page 9 took one in two.
- Tight, Calls wide, Wild and Passive are the solved ranges made narrower or wider ("How the answers are
  made").

What the page then answers: the share of hands that move all-in first in (x4), against solid, unknown and
chips players.

| Table | Button | Small blind |
|---|---|---|
| Three left, 5bb each | 26% / 5% / 1% | 85% / 46% / 31% |
| Three left, 9/6/5bb | 35% / 10% / 8% | 80% / 60% / 45% |
| Three left, 10bb each | 13% / 5% / 3% | 83% / 32% / 20% |
| Four left, 6bb each | 38% / 18% / 11% | 73% / 52% / 39% |
| Five left, 8bb each | 35% / 23% / 15% | 66% / 49% / 37% |
| Six players, 12bb each | 28% / 17% / 10% | 52% / 39% / 28% |

- **The wide all-ins near the money only work against players who fold for the prizes.** The small blind's
  four hands in five against one big blind become one in three when the big blind may call for chips.
- **Tighter than a chart for chips, not wider.** You still play for the prizes: going out costs you more than
  doubling up wins, and now you are called more often. On the button of three with 10bb each the game for
  chips moves in with 33% of hands; the answer against players who play for chips is 3%.
- **Your own calls move little**, and by the hands the other player moves in with, not by the price: the big
  blind of three with 10bb each calls a button all-in with 5% of hands if the button is solid and 7% if the
  button plays for chips; it calls the small blind with 18% (a solid small blind moves in with 83%) and 11%
  (one who plays for chips moves in with 58%).
- **At the start of a game the kinds differ less.** With six players and 15bb the same hands are played, more
  of them as a small raise: the button moves in with 24% and raises 16% against solid players, and moves in
  with 16% and raises 23% against unknown ones.
- **Where the kinds change a play the page says so**: under the answer, what it would be against solid
  players; in the chart, a dot on every hand that is played another way against them.

What a wrong guess costs. Fifty-two decisions (first in from every seat, and the big blind against one
all-in from every seat, at nine tables of three to six players with 5 to 12bb; each decision counted once),
the answer made for one kind of table, every other player in fact of another: the prize money given up, in %
of a buy-in a decision, x4.

| The answer is made for | They are solid | They play for chips | They call wide | They are tight |
|---|---|---|---|---|
| Solid players | 0 | 0.17 | 0.10 | 0.13 |
| Players who play for chips | 0.06 | 0 | 0.03 | 0.27 |
| Unknown players | 0.02 | 0.03 | 0.01 | 0.21 |

With x6 prizes every number is about twice as large (the answer for solid players: 0.30, 0.20 and 0.30; the
answer for unknown players: 0.03, 0.06, 0.03 and 0.45).

- **The answer for unknown players gives up little against three of the four.** The answer for solid players
  gives up 0.17 when the table plays for chips, and in single spots far more: three left with 5bb each, the
  button or the small blind first in, 1.7% of a buy-in in one decision.
- **Tight players are the exception.** Against players who fold more than the solved ranges nearly any two
  cards move in first, and every other answer gives that up: the answer for unknown players more than the
  answer for solid ones. A player seen folding round after round is worth the taps (Tight).
- **Which kind a player is**, once it has been seen twice. For chips: near the money, called an all-in with
  a hand that is a call for the chips in the pot and not for the prizes (under a call the page gives both
  numbers). Solid: near the money, folded such hands round after round. Calls wide: showed a weak hand after
  calling an all-in early in the game too. Until then, Unknown.

Whole games. `tools/spin6_sim.js` plays the game out with real cards, every player moving all-in or folding,
with the blinds going up and the prizes paid as GGPoker pays them. One seat plays an answer and the five
others play as their kind does; the same shuffles are then played again with that seat playing each of the
other answers, and so for each of the six seats. The answers differ in one thing: how often a player of whom
nothing is known is taken to ignore the prizes. Never is the answer for solid players (page 8's answer, and
a solid player's own play); always is the answer for a table set to For chips. What each won a game over
the answer for solid players, in % of a buy-in, give or take one standard error (x4 and x6 games, 15bb to
start):

| Wheel | The other players | Games | Three times in ten (Unknown) | One time in two (page 9's Unknown) | Always (For chips) |
|---|---|---|---|---|---|
| x4 | are solid | 240 | -1.8 ± 0.8 | -3.2 ± 0.9 | not played |
| x4 | solid and for chips, by turns | 160 | +2.2 ± 1.1 | +2.9 ± 1.1 | +3.2 ± 1.3 |
| x4 | play for chips | 200 | +4.1 ± 0.9 | +6.0 ± 1.0 | +6.5 ± 1.1 |
| x6 | are solid | 235 | -1.3 ± 1.2 | -5.0 ± 1.2 | not played |
| x6 | solid and for chips, by turns | 400 | +2.8 ± 1.0 | +0.5 ± 1.1 | -0.4 ± 1.9 (160 of them) |
| x6 | play for chips | 200 | +3.1 ± 1.4 | +3.8 ± 1.6 | +5.4 ± 1.8 |

"By turns" is a table of three solid players and three who play for chips, seated one after the other; the
seat that plays the answer takes the place of each in turn. The luck of the boards is taken out (for every
all-in pot, what the board that fell was worth in prize money, less the average over 200 boards drawn
afresh); as they fell, the numbers are the same within their larger noise. Over all 400 games played with
it at the solid x4 table, one in two gave up 2.7 ± 0.7.

- **One in two, page 9's guess, was too strong.** On x6 it gave up 5.0 ± 1.2 at a solid table and won
  nothing at a table that was half of each (+0.5 ± 1.1), where three in ten gives up 1.3 ± 1.2 and wins
  2.8 ± 1.0. Set against each other on the same games, three in ten is ahead by 3.7 ± 0.9 at the solid
  table and by 2.4 ± 0.7 at the mixed one, and behind by 0.7 ± 0.9 where everybody plays for chips. The
  mixed table is the one a guess of one in two describes, so three in ten ahead there was not expected:
  the first 160 games had it ahead by 3.6 ± 1.0, and 240 more with other cards by 1.5 ± 0.9.
- **On x4 the two are close**, and one in two is the better where players do ignore the prizes: three in
  ten is ahead by 1.4 ± 0.6 at a solid table, and behind by 0.7 ± 0.6 at the mixed one and by 1.9 ± 0.6
  where everybody plays for chips.
- **Over both wheels** (48% and 45% of all games) three in ten is ahead of one in two by 2.5 at solid
  tables and by 0.8 at mixed ones, and behind by 1.3 where everybody plays for chips: over the three kinds
  of table together, ahead by 0.7 ± 0.3. It is the better start unless about seven players in ten ignore
  the prizes.
- **Against the answer for solid players** it gives up 1.6 at a solid table and wins 2.5 and 3.6 at the
  other two: the better start once about one player in five ignores the prizes (one in two needed one in
  three). The most it gives up at any of these tables to the best answer played there is 2.4, where
  everybody plays for chips; one in two gave up 5.0, at the solid x6 table.
- **Why one in two is not ahead at the mixed table is not explained.** It is not that the players who
  ignore the prizes are gone by the bubble: at these tables, with three players left, 47% of those still in
  play for chips, give or take 1.5, on both wheels (240 games each). Nor is it explained why x6 favours the
  smaller share more than x4 does at every kind of table (by 2.3 ± 0.6 over the three); the wheels differ in
  the prizes and in the length of a level.
- **The share is a choice, not a count.** Nobody has counted how many players ignore the prizes (a count
  from hand histories has begun, with thirteen games: "Reading the hand history", "The other players"). Four
  shares were played (never, three in ten, one in two, always), nothing between them, and these two wheels
  only.
- **A table that shows what it is is still worth the tap.** Left on Unknown, a solid table costs 1 to 2% of
  a buy-in a game, and a table that plays for chips about 2.4% against the answer made for it; set to
  Solid, a table that plays for chips costs 5.5 to 6.5%. "Everybody" sets all five.
- **From four players left** (x4, 200 saved tables, each played on once; a game counts from that hand on,
  and as nothing for a seat that is out by then) the order is the same. Where the others play for chips,
  three in ten wins 3.6 ± 0.6 over the answer for solid players, one in two 4.1 ± 0.7 and the answer for
  chips 4.9 ± 0.8; where they are solid the three give up 0.2 ± 0.7, 1.2 ± 0.7 and 2.9 ± 0.8.
- **Any of these answers beats playing for chips oneself.** At a table that plays for chips the answer for
  solid players won 8.1 ± 0.9 a game (x4) and 8.4 ± 1.4 (x6) more than a sixth player who plays for chips.
- **The start of a game is all-in or fold here too.** The page raises small with part of its hands from
  13bb; the simulator moves in or folds from the first hand, for every player and every answer.
- **These are not win rates.** The other players are the model's: they hold exactly the ranges of their
  kind, and nobody raises small or sees a flop. The numbers say which answer is better against which
  players, and by about how much in this model. They do not say the fee is beaten at a real table: an even
  player loses 7% a game.

### Three players or six

GGPoker runs the game with three players ("Spins: three players, one prize", above) and with six. By its
own tables the two start level:

| | Three players | Six players |
|---|---|---|
| The fee, and what an even player gets back | 7%, 93% | 7%, 93% |
| An even player is paid in | 34.1% of games | 34.1% of games |
| ... and is first in | 33.3% | 16.7% |
| To break even | 7.5% more than an even share: 35.9% of games won | the same: first or second in about 36% |
| The prizes in nine games of ten | 2 or 3 buy-ins, all to the winner | 2.5 and 1.5, or 4 and 2 |
| One game swings by (standard deviation) | 1.45 buy-ins | 1.53 buy-ins |
| Hands in a game (simulated) | about 10 (x2) and 12 (x3) | 15 to 18 (x4) and 21 to 25 (x6) |
| Stacks | 15bb to start, under 10bb within a few hands | 15bb to start; with four left about 6bb (x4), 7 to 10bb (x6) |

- **Neither pays more often.** A third of the players is paid in both, the fee is the same and so is the
  hurdle. With six players half of the paid places are second places, which in a x4 game is half a buy-in
  won.
- **In which one a good player wins more is not known.** For three players there are published results:
  the best regulars win 38 to 39% of games, and a guide (World Poker Deals, May 2026) puts a good regular
  at 2 to 3% of a buy-in a game and the strongest rarely over 4 to 6%. For six players none were found,
  and the whole games played here are a model's.
- **What speaks for six players.** It has a mistake to profit from that the three-player game does not
  have: players who ignore the prizes. In the model, counting the prizes at a table that does not was
  worth about 8% of a buy-in a game over playing for chips oneself, and the answer made for such players
  about 6% more ("Whole games", above: model figures, not a forecast). And waiting is paid: a player who
  folds while others go out has a prize, where with three players there is nothing to fold into. With
  three players chips are money, the edge is in how the hands are played, and the all-in or fold tables
  reached about break-even at best in the simulation (33.1% to 36.4% of games won, 35.9% needed).
- **How many players ignore the prizes nobody has counted.** A hint, no more: two guides in circulation
  (World Poker Deals, the general one updated in May 2026 and the six-player one of 2021) describe the x4
  to x8 games as paying the winner only, which GGPoker's own table contradicts.
- **What speaks for three players.** First place comes twice as often and is the whole prize; chips are
  money, so there is no prize arithmetic to learn; a game takes about half the hands; and it is the game
  for which somebody has shown results.
- **The coach's pick is six players**, on the two points above, for a player who trains with this page and
  whose aim is to reach the money first. It is a judgment, not a measurement. The user's own results in
  either game (games played, places) are the first real check: keep them.

### How the answers are made

- **The solver** (`guide/six/engine.js`). Every player moves all-in or folds; what a player plays for is his
  share of the prizes after the hand (the Malmuth-Harville model, ICM, with GGPoker's rule for players out
  together). For the stacks in front of it, it finds ranges for every decision that are best replies to
  one another: each pass takes every decision in turn and moves its range a step toward the hands that gain
  against the others as they stand. It counts every player's own stack (side pots, who can bust whom, a blind
  that is all-in by posting), the cards a hand takes out of the other ranges, the cards the players who
  folded took with them (by expected count of each rank), and pots of three from dealt cards
  (`guide/six/three.js`, made by `tools/gen_threeway.c` and `tools/build_spin6_three.js`).
- **The coach** (`guide/six/coach.js`) asks it the right question. Nobody in: the all-in's worth; with 13bb
  or more the hands of the seat's opening row that do not earn as an all-in raise small (the rows are below).
  Players all-in: the solved call. A small raise in front: a game of its own, in which the raiser has his
  raise in the pot, holds his raising range and is asked last whether he calls; in the big blind also the
  call, by its price and the share of its equity the hand keeps. Players who only called: the same with
  their calls in the pot; the big blind checks what does not move in. After your own raise: a game in which
  you have your raise in, hold the hands the page raises there, and are asked last. The chart shows it: a
  raise that calls every all-in behind it has its own colour, and the answer says "call any all-in", "call
  some all-ins" or "fold to an all-in".
- **The kind of player** says what a player's ranges are taken to be, and the answer is the best reply to
  them. Solid: the solved ranges. Tight 0.7 times the solved hands, Calls wide: calls 1.6 times, Wild: moves
  in 1.6 and calls 1.5 times, Passive: moves in 0.6 and calls 1.3 times. For chips: every game the answer
  needs is solved a second time for chips alone (one prize), and the player holds that game's ranges;
  Unknown holds them three times in ten and the solved ones the rest. The second solve gets 30 passes with
  five or six players (against 150 passes the answers differ on two hands in a thousand) and as many as the
  game itself with three or four. Heads-up the two games are one.
- **The numbers** are in big blinds' worth of prize money: what a play adds to the share of the prizes,
  times the chips in play over the prizes. At the start of a game a big blind of chips is worth about one
  such big blind; near the money less; heads-up in a x4 game a quarter, because three of the four buy-ins
  are paid whatever happens. The band inside which two plays count as close (0.05bb, or 0.008bb for each
  big blind in play) shrinks in the same proportion, and the big blind's call of a raise is counted in the
  same money as the all-in it is set against.

The opening rows, by the number of players still to act (the game has no ante, so they are tighter than the
tournament rows, which count a big blind ante):

| Players behind | Seat at six | 25bb or less | Deeper |
|---|---|---|---|
| 5 | UTG | 15%: 55+, A8s+, A5s-A4s, K9s+, Q9s+, J9s+, T9s, ATo+, KJo+ | 17% |
| 4 | HJ | 18%: 44+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+, QJo | 20% |
| 3 | CO | 25%: 22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 98s, 87s, A9o+, KTo+, QTo+, JTo | 26% |
| 2 | BTN | 40%: 22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 97s+, 86s+, 76s, 65s, A2o+, K8o+, Q9o+, J9o+, T9o | 41% |
| 1 | SB | 50% | 50% |

- **Sizes**: 2bb with less than 25bb in play, 2.2bb from there; the small blind 2.5bb and 3bb.
- **13 to 16bb** (the small blind of three or more players, who acts first after the flop: to 20bb): a hand
  whose all-in earns moves in; the rest of the row raises small, unless that rest is under 3% of hands,
  which is no raising range: it folds. QQ+ and AK raise small at every depth from 12bb. Deeper, pairs up to
  77, the suited aces up to A9s, AJo to A8o and KQo still move in up to 20bb when that earns a quarter of
  a big blind, and so does a hand outside the row.
- **One more player out means a prize** (three left in a x4 game, four in a x10): every seat but the small
  blind plays the row of the seat before it. Heads-up the button plays four hands in five.

### The blinds on the page

The page counts in big blinds and keeps no blind level. It reads the level off the stacks: the chips in play
never change (six times what a player starts with: 1,800 in x4 and x6, 3,000 in x8 to x20, 4,800 from x100),
so the big blind is those chips over the big blinds on the table.

- **The line under the wheel** says the blinds: "40/80, level 5", or for stacks that are not those of a
  level, between which two they are. Six stacks of 15bb in a x4 game are 10/20. Three players with 9, 6
  and 5bb have 20 big blinds between them, so a big blind is 90 chips: "40/80 to 50/100".
- **"Blinds up"** counts every stack in the next level of the list: 15bb at 10/20 are 10bb at 15/30, then
  7.5, 5, 3.8, 3, 2.5 and 2bb at 75/150. The minus beside it steps back. A step from stacks between two
  levels goes to the next level in that direction and lands on it, so stacks typed by hand are those of a
  real level after one tap. There is no key for it: a slip would change every stack.
- **A check on what was typed.** At a real table the chips always add up to a level, and stacks entered to
  the tenth of a big blind count as one when within 4% of it. If the line says "between levels" while a
  game is typed from the table, a stack is off, the stacks were rounded, or the blinds that were already
  posted are missing from them (the page wants every stack as the hand began).
- **The blinds clock** (under the answer: the stack when the big blind comes, and after a round of
  folding) counts the levels that follow by the list. Before page 11 it took every level to be 1.28 times
  the one before, the average of the first twelve. The first steps are 1.5, 1.33, 1.5 and 1.33, so early in
  a game folding costs far more than that said: 15bb on the button at the start of a x4 game are 7.1bb
  when the big blind comes and 3.7bb after a round of folding (the average says 8.9 and 5.6); in a x6 game
  9.8 and 7.1 (11.5 and 8.7). From 40/80 on every step is a quarter or less, and there the list is kinder
  than the average: 12bb on the button of six at 100/200 are 5.4bb after a round, not 4.3. (Page 11 said
  5.6 and 2.7, 9.0 and 6.2, and 4.7: it counted fewer hands to a level, which the next point puts right.)
- **How long a level lasts in hands**, where the level is counted in minutes, is taken from the hand
  histories since page 12: 1.9 hands a minute with six players, 2.4 with five, 3.0 with four, 4.2 with
  three and 5.5 heads-up (thirteen games of December 2026, 231 hands timed from the start of one to the
  start of the next: 63, 48, 33, 57 and 30 of them). A level of a x4 game is then about two hands with
  six players and four with three; of a x6 game about four and eight.
  - Nobody publishes the figure, and until page 12 a guess stood here: 1.5 with six players, rising to
    2.9 heads-up. It made folding cost more than it does.
  - The figures are one player's tables on one evening, and a mean of 30 to 60 hands is good to about a
    tenth. GGPoker's blog (December 2022) puts an average six-player game at about nine minutes; the
    games in the files that were played to the end, or nearly, lasted 13, 14 and 25 hands with a level a
    minute (six and a half to seven and a half minutes) and 26, 27, 38 and 43 hands with a level every
    two minutes (eight to eleven and a half).
  - The simulator takes the same figures now. The whole games in this playbook were simulated with the
    guess (they lasted 15 to 18 hands in x4 and 21 to 25 in x6) and were not played again.
- **The drill** deals its tables the same way: all the chips of the game among the players left, at a
  level that fits how many are left, and its question names the blinds.
- **The record** keeps no level either. The reader prints the blinds of every hand, read off its stacks
  and its wheel.
- **Limits.** Stacks are kept to a tenth of a big blind, so 3.75bb is shown and counted as 3.8; a step
  back over a step just made is exact, any other step is rounded. A table that is not a game's (stacks set
  freely) is read as the level a game would have with these chips in play, and stacks deeper than the game
  starts with are "under 10/20". The page does not raise the blinds by itself: it does not know how much
  time has passed at a table.

### Who it was, and a player out

Two things the first review found wrong with a table typed in a hurry, put right in page 12.

- **The page asks who it was.** An all-in, a raise or a call is answered once the seat it came from has
  been tapped. Before page 12 the page took the seat before the player's own until it was told otherwise,
  and answered that: in the big blind an all-in "from the small blind", the widest range at the table,
  where it had come from the second seat (the call of the first review). Now, wherever more than one seat
  can be meant and none was tapped, the place of the answer holds the question ("Who moved all-in?", "Who
  raised?", "Who called?") with the seats to tap, there or on the map. Where only one seat can be meant
  (the button against the small blind's raise, heads-up) nothing is asked. The drill never asks: its
  question names the seat.
- **In a recorded game** a hand put away while the page asks is kept without an answer and says so; the
  reader counts those hands apart and asks nothing again where nothing was asked.
- **A change of the player's own seat** that would leave a question about a line nobody chose puts the
  line back to "nobody in": the page does not ask about a raise that was only left over from the hand
  before.
- **A player out.** The x on a row takes a player off the table and leaves the button with the player who
  has it (with the next player, if the one taken off had it). The table is then the next hand's as
  GGPoker seats it ("The game": the button moves to the next player still in, and the two after it post
  the blinds). So the order at the table is Next hand, then the x. Before page 12 the x could leave the
  page's button one seat off the table's.
- **A player out while a line is on the page** (the x before Next hand, out of that order). What was said
  of the seats goes with the players: an all-in stays with the player who made it, in his new seat. A
  player who now sits behind the user cannot have moved in before them (the small blind is taken off, the
  big blind is the small blind next, and the first seat the big blind): the page drops him and asks again.
  A seat that was never tapped, because only one could be meant, is not the user's word after the x
  either. The first commit of page 12 compared how many seats there were, not which, so the page's own
  guess could stand as said and be answered with no question. The preview on the server found it before
  the page went up, and the page was corrected first.
- **The clock** counts the hands of a level by the pace of the hand histories ("The blinds on the page").

### Recording a game

From page 11 the page can keep a game as it is entered, to be looked at afterwards: how the games ended,
which hands were played another way than the page said, and, set beside the site's own hand history, what
the other players did. It keeps what is tapped on the page and nothing else.

- **On the page.** "Record a game" (under the wheel) starts one: six players with the wheel's starting
  stack (15bb in x4 and x6, 25bb in x8 to x20, 40bb from x100), nothing known of anybody. The wheel is set
  once it has spun; until the first hand is put away the starting stacks follow it. A hand is entered as
  always. Under the answer a row asks "You played" (fold, call, raise, all-in; one tap, and it can be left
  out): the page says whether that is its play and, if not, what it gives up by the page's own numbers.
  "Next hand" (or the key N) puts the hand away and moves the button on; "Take back hand N" brings the
  last one back onto the page. A hand without cards is put away too, so the hands keep their count.
  "Finish" asks how the game ended: one tap on the place, first to sixth, each with what it pays, and a
  note if wanted. The hand on the page is the game's last. A place can be put right afterwards. When the
  blinds go up, "Blinds up" under the wheel counts every stack in the next level.
- **What a record holds** (`guide/six/record.js` has every field). Of a game: an id, the page's number,
  when it started and ended (UTC, and the browser's time zone), the wheel and what it pays, the buy-in if
  it was set, the place and what it paid, the note. Of a hand: when it was put away, the players at the
  table, your seat, every stack and every kind of player, your cards, what happened before you (marked
  where you chose it; unmarked, it is only the page's first guess, mostly "nobody in"), the page's answer
  (the play, its number, whether it was close, and the play against solid players where the kinds changed
  it) and what you said you played. A hand that went on (you raised, then an all-in) keeps both answers.
  The blinds are not kept: they follow from a hand's stacks and its wheel, and the reader prints them.
- **Where it is kept.** In the browser, under names of its own (`menlo.six.games.v1`; the game that is
  being recorded under `menlo.six.game.v1`, so a reload keeps it). Nothing is sent anywhere and the server
  stores nothing. The card "Recorded games" says what the games came to and lists them; a game opens to
  its hands, and a hand can be put on the page again with one tap. "Download the file" and "Copy it" give
  the games as a JSON text with a line for every hand. The file is the copy that lasts: a browser that
  empties its store takes the games with it (a private window does when it is closed; Safari on an iPhone,
  by its maker's published rule, after seven days of use without a visit to the site), and the card says
  how many games are newer than the last file. A game takes about 6,000 characters and a browser keeps
  about 5 MB for a page, some browsers half of that, so a few hundred games fit: the card says so once
  the games take a good part of it, and the page says so while it records if the browser will not keep
  anything. Two windows of the page keep one list: each takes what the store holds before it writes.
  The one-file page (the Artifact) has no download, because its frame hands out no files: there the games
  are copied as text.
- **Reading the files** (`tools/spin6_games.js`). `sum`: places, prizes against buy-ins and how much the
  games can show, the plays that were said by what happened, seat, stack and players left, and the
  costliest hands. `hands`: every hand on a line, with the blinds it was played at. `check --ask`: every
  hand asked again of the coach as it
  answers today; after a change to the solver it says which recorded answers moved. `add`: a file's games
  put with the ones kept in the repository (`records/six/games.json`), each game once.
- **What the games can show.**
  - *Where your play differs from the page's*: after a few games. This is the use for training.
  - *Results*: slowly. One game swings by about one and a half buy-ins, so 100 games place the return a
    game within about 15 points of a buy-in either way (one standard error), 400 games within 7.5, and an
    edge of a few points does not show under a few thousand games. `sum` prints that margin beside the
    figure.
  - *The other players*: only with the site's hand history. The record does not know what anybody else
    held; the history does, at every showdown. How often an all-in near the money is called with a hand
    that is a call for the chips and not for the prizes is the count behind Unknown's three in ten. It
    has begun, with thirteen games, and does not decide it yet ("Reading the hand history", "The other
    players").
- **The hand history** is GGPoker's own record of the same games: every hand with its stacks, blinds and
  actions and the cards that were shown. `tools/spin6_history.js` reads it; the next section says how.
  With it a game needs no tap while it runs, and a review is made from the table as it was, not as it
  was typed. The record keeps what the page said during the game: `review --record` sets the two side
  by side, hand for hand.
- **What a record is not.** It says what the page was asked, not what happened at the table: the stacks
  are what was typed, a hand that was not entered has no cards, a raise in front that was not tapped is
  not in it, and what you played is your word. It has nothing after the flop. It does not read the screen,
  the poker client or any file, and is not to be made to: a hand history is read after the game, as a
  review.
- **The first file** (27 December 2026 by the user's clock; kept in `records/six/games.json`). Two x4 games
  recorded on the live page while they were played, seven and a half and eight minutes long, 14 and 13
  hands: a second place and a first. The file came whole by "Download the file", and all 25 hands that
  have cards get the same answer when asked again. What it showed about a record made while a game runs
  (the hand histories of the same two games came a day later: "The first review", in the next section):
  - *What was played is not in it.* "You played" was tapped in none of the 27 hands, so the record alone
    cannot say where the play differed from the page's. The hand history can.
  - *The stacks drift.* In 13 of the 27 hands the stacks on the page did not add up to the game's chips
    (`hands` marks those blinds with ~). A player goes out and their chips are given to nobody: five
    players with 15bb each, where the table holds 90bb. "Blinds up" then lands on a level all the same, by
    proportion, and every stack is off: 12bb each, where the table must have had about 10bb in four
    stacks and 20bb in one. The user's own stack is the one that was kept up. So those answers were
    answers to another table, and near the money, where the other stacks decide the play, a recorded
    answer is not yet a verdict on the play.
  - *The blinds that were stepped through* keep pace with a level a minute, a level behind at most: 60/120
    on the page seven and a half minutes into one game, between 75/150 and 90/180 eight minutes into the
    other. That is the user's taps following the table, not a measurement: the hand history has the
    levels with their times.
  - *Two more games in the file* had no hands and a first place each: taps to try the buttons, said the
    user, who asked for them to be left out. They are not in the kept file.

### Reading the hand history

GGPoker keeps every hand of a game and hands the files out afterwards. `tools/spin6_history.js` reads them:
it lists the hands, asks the coach about each of the player's decisions at the table as it was, sets a
recorded game beside the hands, counts what the other players did, and reads the clock. The first files
came on 28 December 2026: the two x4 games of the first recorded file, with their summaries, and then
eleven more games of the same evening, without summaries. The reader was written on the first two, not
from memory of such files, and it says so when it meets a line they did not have: the eleven had one.

```bash
node tools/spin6_history.js check  FILE...     # every line one the reader has seen, every chip accounted for
node tools/spin6_history.js hands  FILE...     # every hand on a line: blinds, seat, stack, cards, what happened
node tools/spin6_history.js review FILE... --record GAMES.json   # the decisions before the flop, asked of the coach
node tools/spin6_history.js field  FILE...     # the other players, beside a solid player and one who plays for chips
node tools/spin6_history.js pace   FILE...     # the levels by the clock, hands a minute
node tools/spin6_history_test.js               # its tests, on tests/six/ (half a minute; tests/test_six.py runs them)
```

- **Getting the files.** In PokerCraft, inside the GGPoker client: the game type, the dates and the
  buy-in, Show, select the games, "Download History": a zip with one text file a game. The button beside
  it, "Download Game Summaries", gives a second zip with seven lines a game: its number, buy-in and prize
  pool, when it started, the place and the prize. Both are wanted. The wheel is in neither by name; it is
  the prize pool over the buy-in, which only the summary has (`--game x4` says it where there is none).
  Only the last three months can be downloaded (GGPoker's help centre, "PokerCraft - Frequently Asked
  Questions", December 2026). Hand histories and summaries can be named together in any order: the reader
  puts them together by the tournament's number.
- **Without a summary** the reader tells the wheel by the chips and the clock, and says so in every head
  line ("x6 by the clock"): of the wheels that start with these chips, the one whose levels the hands lie
  in, the first hand taken to begin within 20 seconds of the clock (2 seconds in the two games that had a
  summary). Two hands of one level do not say it; then nothing is asked until the wheel is named. The
  buy-in, the prize pool and the prize are in the summary alone, so a review without one cannot say what
  a game cost.
- **What the files held.** Of a hand: its number and the tournament's, the level with its blinds, the
  time by the player's own clock (the file's name has the start of the game in UTC), the table and the
  button's seat; every seat with its player and chips; the blinds as they were posted; the player's own
  two cards; every fold, check, call, bet and raise with its amount, and "and is all-in" where it is; a
  bet that nobody called, returned; the cards that were shown; flop, turn and river; who collected what
  from the pot, twice where there was a side pot; and a summary: the pot, the board, a row a seat. The
  newest hand is first in the file. The player is "Hero"; every other player is a code of eight
  characters, and none of the 65 came in two games: the files do not say who is who from one game to the
  next.
- **What the eleven later games added**: games that ended without a prize (seven of the thirteen), tables
  with a level every two minutes and one with 500 chips, hands folded round to the big blind (61 of the
  244), and the one line the reader stopped at: a big blind posted with fewer chips than the blind (29 at
  30/60), over which an all-in is written as a raise over the whole blind. The reader was taught it from
  that file: before the flop the bet is the level's big blind, whatever the big blind could post.
- **What none of them held**, so that the reader has not seen it: an ante (the game has none), a hand not
  shown at the showdown, a player sitting out, a game of three players, a summary of any wheel but x4. A
  line the reader has not seen stops it, with the line and its place in the file: the reader is then
  taught the line from that file. It is not to be taught from memory.
- **It checks its own reading against the file.** Every pot is what the players put in and what the
  file's own total says; what was collected is the pot; a bet that comes back is the part nobody
  matched; a hand starts with the chips the one before ended with, and the chips in play never change;
  the summary's rows name the seats, the blinds, the winnings and the cards the play had; the blinds are
  a level of GGPoker's list; the place the hands end in is the summary's, and its prize the wheel's for
  that place. `check` prints what does not hold, and nothing is asked of a file with a finding.
- **The review.** For each decision before the flop the reader makes the question the page would be asked
  had the table been typed exactly: every stack as the hand began, in big blinds, and what happened
  before the player (nobody in; players who only called; a raise with its size and its callers; players
  all-in; after the player's own small raise, an all-in). The coach answers three times: for a table of
  unknown players, which is what the page shows first, for solid players and for players who play for
  chips. A play that is not the page's is listed with what it gave up by the page's numbers, in big
  blinds' worth of prize money and in % of a buy-in, the costliest first. Nothing after the flop is
  judged.
- **Where the question is not quite the table**, the line of the hand says so. A player who only called
  and has still to answer a raise is counted as a caller of the raise. A player who called an all-in
  with chips behind is counted as all-in. A player all-in for less than a raise is its caller. The
  player's own all-in over an all-in is its call: against an all-in the page has two plays. A raise of two
  fifths of the raiser's chips or more is his all-in (he does not fold to one), and so is a raise that is
  all the chips of the player who is asked, or more; the player's own raise of that size is their all-in.
  A spot the page has no line for (a raise and a re-raise, a raise after the player's own call) is not
  asked.
- **The first review** (the two x4 games: 13 and 14 hands, a second place and a first). Twenty-seven
  decisions, all of them before the flop; 25 were the page's play at the table as it was.
  - *One call that was a fold.* K3o in the big blind with 5.7bb, six players at 30/60, against an all-in
    of 4.3bb from the second seat to act. The page folds by 0.41bb of prize money against unknown players
    (0.45 against solid ones, 0.35 against players who play for chips): 5.5% of a buy-in. The hand has 34%
    against the hands that seat moves in with, and the call needs 39% (36% by chips alone). During the
    game the page had said call, because the all-in had been typed as the small blind's: at those stacks
    a small blind moves in with about two hands in three, the second seat with little more than one in
    four. Who moved in is the one thing to get right when a table is typed.
  - *One all-in the page folds, and it is close.* A4s on the button with 3.1bb and three players left
    (9.5bb and 2.4bb in the blinds): a fold by 0.22bb against unknown players, 5.8% of a buy-in; by 0.10
    against solid players and 0.05 against players who play for chips. The stack was one hand from its
    big blind, which would have taken a third of it, and the prize model does not count the hands to
    come ("Limits"). Not shown to be a mistake.
  - *Played right where the page, as typed, said otherwise*: K5o in the small blind with 3.1bb and four
    left moved in, right by 0.62bb; the page had shown a fold, for an all-in in front that was a slip of
    the tap.
  - *The record beside the table.* None of the 27 hands had been typed as it was, mostly in the other
    players' stacks; in three the page showed another play than the table called for; one hand was not
    recorded, one entry had no hand, one hand was typed suited for offsuit. A record made while a game
    runs is a note of what the page said. The review is made from the hand history.
  - *The places* say nothing: two games.
- **The second review** (all thirteen games, 244 hands). It came with a comment: most of the wins came
  without a system, and the system should be more aggressive, as the player is. So it was read both ways:
  the play against the page, and the page against the players of these games.
  - *The result.* Five first places and a second in thirteen games (the others: a third and a fourth
    without a prize, four fifths, a sixth). If every game cost the same, 18.5 buy-ins came back for 13:
    +0.42 a game, give or take 0.42 (one standard error). The buy-ins of eleven games are not known, for
    want of their summaries.
  - *The cards.* In 39 pots the player was all-in with the cards shown. They were ahead in chips after 23
    of them, where the cards as they lay said 19.1; in the five games won after 18 of 22, where the cards
    said 12.4; in the other eight after 5 of 17, where they said 6.7. Four of the five wins had an all-in
    won from behind: A9s against ATs and AJo against KK, each in the first hand of its game, A3o against
    99, and A4o against A6o heads-up. The wins say nothing for the way of playing, and the losses nothing
    against it: the decisions have to be read one by one.
  - *The play.* 224 decisions before the flop: the page's play in 181, as good in 5 (a close hand),
    another in 38. Set against each answer, how often the player was in where the answer folds and out
    where it plays, and what that gave up by the answer's own numbers (an all-in or the call of one
    against a fold; small raises and calls of a raise are not priced), in % of a buy-in a game:

    | The answer for | In where it folds | Out where it plays | Given up a game |
    |---|---|---|---|
    | Unknown players (the page as it starts) | 19 plays | 8 | 7.3 |
    | Solid players | 13 | 16 | 5.2 |
    | Players as counted ("The other players") | 15 | 13 | 5.7 |
    | Players who play for chips | 25 | 7 | 14.4 |

  - *Where it went: three calls of an all-in and one all-in over a raise.* They are half of what the play
    gave up against unknown players and two thirds against solid ones. A4s in the big blind of three with
    9.9bb against the small blind's all-in: a fold by 1.07bb of prize money, 21% of a buy-in (by 0.91bb
    against a solid small blind). The hand has 58% against the hands that small blind moves in with; the
    call needs 65%, and by chips alone 45%. It is a call for the chips and a fold for the prizes: the
    third player had 4bb, and after a fold the stack is paid about three times in four by the prize model.
    A3s in the small blind of five with 20bb against an all-in from the first seat: 1.28bb, 13%; the hand
    has 42% against that seat's hands, short of the price by chips alone as well (about 45%). Q9o all-in
    from the small blind with 7.2bb over a raise: 1.33bb, 9%. And K3o (the first review). Against an
    all-in the player called 14 times in 55 and the page 12 times; a fourth call the page folds, A4o in
    the big blind of four with 15bb against the small blind, is close (a fold by 0.06bb). Over a raise the
    player moved all-in 7 times in 27, the page twice.
  - *Where the player is about right: how often they move in first.* With nobody in before them and three
    players or more (111 decisions) the player came in 43 times (36 all-ins). The answer for unknown
    players comes in 29 times, for solid players 45 times, for players as counted 41 times. The hands are
    not the same ones. The player moves in with any ace at any depth: A3o on the button of three with
    15bb and A5o with 18bb are folds by 0.4bb against unknown players and by 0.07bb against solid ones,
    and against players as counted the all-in is worth 0.03bb, a coin flip at best. A6o from the second
    seat of six with 11bb is a fold against all of them, by 0.17bb or more. And the player folds hands
    without an ace that earn: T8o on the button of three with 19bb against solid players and players as
    counted, and against the latter 87o and T9o on the button of three with 5 to 8bb.
  - *Where the player is too tight: the small blind and heads-up.* Heads-up first in the player came in 8
    times in 16, the page 13 times. In the small blind of three they folded T8o with 27bb and 93o with
    20bb, which every answer but the one for chips moves in with, and 98o with 19bb, which the page
    raises. The sums are small, since heads-up a big blind is worth little: 0.5% of a buy-in a game
    against unknown players, 1.1% against solid ones.
  - *The games lost.* In three of the seven without a prize the play was the page's in 34 of 36
    decisions; one of them ended with A5s all-in against Q7o, as the favourite. Of the other four, Q9o
    over a raise ended one, and in another A6o first in with 11bb ran into AJo, and AQo then lost to ATs
    as the favourite.
  - *What the player was told.* How often they move in first has support: these tables folded to an
    all-in as solid players do, the page as it starts is tighter than that, and "Everybody: Solid" is the
    nearer of the page's settings for such tables. Which hands is another matter: a small ace with 15bb
    or more is a coin flip at best, and hands without an ace that earn are folded. Calls of an all-in
    with a small ace or a king, and an all-in over a raise with a hand like Q9o, have no support in any
    reading of the count, and they are where the money went. The small blind and heads-up want more hands
    than aces. And thirteen games say nothing about results.
- **The other players** (`field`). For the first thing every other player did in a hand, where the solved
  game has an answer for it (first in with a stack that is all-in or fold; or only players all-in before
  them; three players or more), the reader works out how many hands a solid player plays there and how
  many a player who plays for chips, at the same stacks, and counts what was done. Thirteen games, 403
  such spots:

  | Facing an all-in | Times | They called | Solid players would have | Players for chips would have |
  |---|---|---|---|---|
  | At most two players from the money | 56 | 14 | 12.8 | 23.2 |
  | Earlier in the game | 115 | 17 | 15.7 | 22.6 |

  | First in, with a stack that is all-in or fold | Times | All-in | A call or a small raise | The solved game moves in |
  |---|---|---|---|---|
  | Cutoff, button, small blind | 167 | 39 | 7 | 70.4 |
  | The seats before them | 65 | 12 | 10 | 13.0 |

  - *Their calls are about those of solid players*: 31 where solid players would have made 28.5 and
    players who play for chips 45.8. With three players left, where the two kinds are furthest apart, 6
    calls in 36, against 5.8 and 13.1. As a share of play for chips: 0.15, give or take 0.26 (one standard
    error; the page takes 0.3). That margin holds both the page's guess and none at all, and the answer
    for solid players and the one for unknown players are equally good when about one player in five
    plays for chips ("Whole games"): the three in ten stays. About 39 games bring the margin to 0.15, and
    about 90 to 0.10.
  - *The player's own all-ins say the same* (they are part of that count): of 44 first in, nobody called
    27. The solved calls let 26.5 through, the page's guess for unknown players 24.6, players who play
    for chips 20.7.
  - *Not every call was a solid one.* Of 30 calls with the cards shown, five were calls for chips alone
    (QJo twice, JTs, KQs, and A6s in the big blind with both others all-in and three left: a solid player
    folds everything but aces there, because a fold is second place when the bigger stack wins) and one
    was in neither range (ATs against an all-in of 15bb from the first seat, in the first hand of a
    game). So some of these players call for chips, and others fold hands a solid player calls: the count
    of calls comes out even.
  - *First in they move all-in less often than the solved game*: 0.61 times as often, give or take 0.08.
    It is the late seats: 0.55 from the cutoff, the button and the small blind (the small blind 18
    all-ins in 48 where the solved game has 34.4), against 0.92 from the seats before them, where they
    also call and raise small with stacks the page plays all-in or fold. Five standard errors from the
    solved game is not chance, and it is what a professional's count of weak players found in the
    three-player game ("Spins": all-in about half as often as a solver).
  - *But not only with better hands.* Seventeen first all-ins from those three seats were called and
    shown. By where each hand lies in the solved range of its spot (0 its best hand, 1 its last) they lie
    at 0.43 on average. All of the solved range would give 0.50, give or take 0.07; its best 0.55 alone,
    0.28, from which the hands shown are four of its standard errors away. Seven of the seventeen lie
    beyond the best 0.55: Q7o, Q3s and T7o from the small blind, QJo on the button with 4bb, A6o and A6s,
    and A2o from the cutoff with 3bb, which the solved game folds. So it is not the weakest hands that
    these players leave out.
  - *Nor is it two kinds of player*, some who move in as the solved game does and some who wait for a
    hand. Among the 40 players who had such a spot, the all-ins are spread as chance spreads them if
    every player moves in about half as often (chance alone gives as wide a spread one time in four). If
    half of them held the solved range and the others its best fifth, the spread would be twice as wide
    (as little as was seen: one time in seventy).
  - *What that does to a call: nothing that can be shown.* A first all-in from these players comes from
    about the solved range, only less often, and the page prices a call against that range: its calls
    stand. Had the weakest hands been the ones left out, the big blind's calls of a small blind's all-in
    would have had to halve (three left with 10bb each, x4: from 18% of hands to 9%; five left with 8bb
    each: from 31% to 15%). That reading was the first one made of the count, and the hands shown put it
    aside.
  - *What it does to the button.* Near the money the solved button is tight because the blinds may knock
    each other out when it folds. Blinds who move in half as often do that half as often: against such
    players the button of three moves in with hands the solved game folds (A3o with 15bb, 87o with 6bb,
    T9o with 5 to 8bb), each by less than a tenth of a big blind.
  - *"As counted"* in the second review is a player who moves in first from the cutoff, the button or the
    small blind 0.57 times as often as the solved game and calls an all-in with 1.1 times its hands;
    against a raise the page's own ranges. For the player's own first all-in, how often the others move
    in is what counts, and it was worked out as if they kept their best hands; a call of an all-in was
    asked against the solved range.
  - *Which of the page's settings is nearest.* On the player's own 195 decisions with three players or
    more, if the others are as counted: the answer for unknown players gives up 2.0% of a buy-in a game
    (out 12 times where it should be in), the answer for solid players 1.3% (in 11 times where it should
    be out, out 5 times where it should be in), a table set to Passive 1.8%, the answer for players who
    play for chips 3.3%. None of the kinds is this player.
  - *Why the page has not been changed for it.* The page's kinds make a range narrower from its weak end,
    which is not what these players do. A player who holds the whole range and moves in half as often
    would be a change to the solver, to be made and then checked in whole games. And the count is one
    evening's players: 167 spots, 17 hands shown. `field` prints both figures with every count, so each
    file sent adds to them. Until then "Everybody: Solid" is the nearest setting for tables like these,
    by a little.
  - *A plain count beside it*, at any stack (made once from the files; `field` does not print it). With
    nobody in before them the other players folded 67 times in 100 (401 spots), only called 5, raised
    small 11 and moved all-in 17. The button folded three times in four (97 spots) and the small blind of
    three players or more every second hand (67). With more than 16bb and four players or more they raised
    small (16 times in 45) and never moved in; with 8 to 16bb they raised small as often as they moved in
    (24 and 23 times in 192). Against one small raise they folded 78 times in 100 (90 decisions), called
    14 and moved all-in 8; the big blind folded 17 times in 25. A first all-in took the blinds 67 times in
    113, a first small raise 19 times in 49. Of the 244 hands 61 were folded round to the big blind, and
    28 had a flop with chips behind: these games are decided before the flop.
  - *What the count is.* Every player counts as one and a hand as one draw from a kind's range. The
    ranges are the page's (the solved game, and the same table solved for chips), so the count measures
    the page's guess in the page's own terms; a player who calls with other hands than either range is
    not described by any share. Cards that were folded are never shown. Stacks deep enough for a small
    raise are left out, and so is heads-up, where the two kinds are one. How often they move in first is
    set against the hands that gain as an all-in against solid players at that table; what chance does to
    it is counted as if every spot were its own player. Where a shown hand lies in a range goes by the
    coach's own order of the hands at that table. A hand is shown when the all-in is called, which does
    not depend on the hand; but short stacks are called more often, so the hands shown are more of those
    spots.
- **The clock** (`pace`). No ante in any game, and the levels of the list up to 75/150 ("The game" has what
  that settles). Five games with 300 chips and a level a minute: in the two with summaries every hand
  lies in its level counted from the start the summary gives, and by the hands' own times a level lasted
  between 57 and 66 seconds. Seven games with 300 chips and a level every two minutes: between 104 and
  143 seconds, and between 117 and 125 in the four long ones. One game with 500 chips, all ten hands at
  10/20. Hands a minute, from the start of one hand to the start of the next: 1.9 with six players (63
  hands), 2.4 with five (48), 3.0 with four (33), 4.2 with three (57), 5.5 heads-up (30). The page's
  clock and the simulator take these since page 12 ("The blinds on the page").
- **What is kept, and where.** The repository is public, and a file as GGPoker hands it out names the
  tournament, its hands, the day, what was paid and the other players' codes. The files stay out of it.
  The reader's tests run on copies of four of the games (the first two with their summaries, one with a
  level every two minutes, the one with 500 chips) in which every number, code, date and amount is
  replaced and the suits are turned (`tests/six/`); a test fails when a file is put there as it came.
  What a review finds is written here in words.
- **Limits.** Thirteen games of one player on one evening are all the reader has seen, and summaries of
  two. It reviews the play before the flop, by the page's numbers and with the page's limits: where the
  page goes by a rule and not by the solved game (a small raise, a call of a raise) the review goes by
  that rule. "Gave up" is the page's figure against players of one kind; the same play can be right
  against another kind, and the review prints all three. The count of the other players is of 65 players
  on one evening at one buy-in; another evening's players may play another way.

### What it was checked against

- **An exact solver** (`tools/aof_solver.c`, with prizes: the environment variable `AOF_PRIZES`). It plays the
  same game with dealt cards, every showdown and side pot, where the page's solver works from
  hand-against-hand equities. `tools/spin6_check.py` solves sample tables exactly and prices the page's
  choices by the exact numbers:

  | Tables solved exactly | Decisions | Given up a decision | Hands on the other side |
  |---|---|---|---|
  | Three players on the bubble, x4 and x6 prizes (8 tables) | 48 | 0.0001 to 0.0008bb | up to 0.3% |
  | Four players: chips, x4, x6 and x10 prizes (7) | 91 | 0.0002 to 0.0007bb | up to 0.5% |
  | Five players: chips, x4 and x10 prizes (5) | 120 | 0.0004 to 0.0008bb | up to 0.5% |
  | Six players on chips: 6bb, 12bb, unequal stacks (3) | 120 | 0.0007 to 0.0011bb | up to 1.0% |
  | Six players with x4, x6 and x10 prizes: 6 to 15bb, unequal stacks (8) | 320 | 0.0004 to 0.0009bb | up to 0.4% |

  "Given up" is what the page's choice loses by the exact numbers, averaged over the hands of a decision;
  "on the other side" leaves out hands within the band where either play is right. By kind of decision:
  first in 0.0011bb (112 decisions), against one all-in 0.0005bb (281), against two 0.0004bb (306). The
  worst single decision gives up 0.007bb.

  Where the two differ most in hands is the small blind first in: there the page moves in with 5 to 8
  points more hands than the exact solver (six players with 12bb, x10: 64% of hands for 56%). The border
  of that range is flat, so the hands in between are worth a few hundredths of a big blind either way
  (the worst about a tenth), and the page's number for them is 0.01 to 0.04bb too high, most with six
  players. The cause is in the cards: the players who folded held mostly low cards, which the page counts
  in the hands the big blind can hold but not in the cards that come on the board, where real cards make
  an ace a little better and low cards a little worse than their plain odds. The chart marks those hands
  close.

- **The three-player and heads-up solutions made earlier** (chips only, 491 tables with unequal stacks): the
  page's solver gives up 0.0004 to 0.0005bb a decision first in and against one all-in, and 0.002bb calling
  two all-ins.
- **Heads-up with 10bb**: 57.8% of hands move in and 37.4% call; the published equilibrium is 58% and 37%.
- **The page**: every line, the kinds of player and what they changed, stacks, players out, next hand, the
  plan after a raise, the bar at the top, the drill with its four kinds of table, the choices kept in the
  browser (page 8's taken over once, a broken one a fresh start) and windows from 320 to 1280 wide, through
  the page's own buttons in a browser (`tools/spin6_page_check.js`, 390 checks); at seventeen of them all
  169 answers on the page are compared with the coach asked directly. Twelve of the checks take a player
  off the table while a line is on the page (a named seat that stays before the user, one that ends up
  behind, the named player himself, two all-ins, a raise with its caller, a seat that was never tapped).
  They were written after the preview on the server had found the page answering its own guess there;
  against the page as it was then, four of them fail.
  `tools/spin6_test.js` (run by `tests/test_six.py`) holds the solver, the coach and the record to
  thirty-three properties, among them that a player who plays for chips holds the ranges of the game solved
  for chips, and that the answer against an unknown player is the best reply to the two solutions mixed
  three parts to seven.
- **The recorder**, in the same browser run: two games recorded through the buttons from "Record a game"
  to the place (the wheel set after the start, what was played, a hand that goes on, a hand without cards,
  a hand taken back, a hand put away before its answer was worked out, a reload in the middle, the place
  put right, a game opened and its hands put on the page again, the buy-in, deleting), what the browser
  keeps of it (a second window, a window that did not hear the other one write, stored text that is no
  game, a store that refuses to write, a store that is emptied or shut while the page is open, a clock
  that is set forward and back, a key held down, seven hundred games at once, a browser set to another
  language), the file by download and by copy. Every answer in that file is asked again of the coach in
  Node and is the same (7 hands of 7), and the reader's own tests cover a file written and read back,
  wrong files of every kind refused, and two files put together. The fixes of the last look at the
  recorder were then each taken out once in a copy, twenty-six of them: the tests and checks stopped at
  twenty-five, at one of these only after a check was made to wait for an answer the page still owed. The
  one they let through (a store that is closed to the page read as an empty one) changes only when the
  page first says that the browser is not keeping the record.
- **Random taps** (`tools/spin6_page_fuzz.js`): taps at random on everything the page offers while games
  are recorded, Next hand before the answer is there and a reload in the middle among them, with the
  record held to its rules after every tap (the store holds what the window holds; the game and the file
  are what the record says they are; the line under the bar counts the hands) and every recorded answer
  asked again in Node at the end. The first run found a hand that kept no answer when the page was loaded
  again before the answer had come; the page now asks again for such a hand when it loads. For page 11
  three runs with other taps, one of them with two windows and one on the one-file page: 1,435 taps, 24
  games finished, 203 recorded answers asked again, each the coach's. For page 12 the taps also fall on
  the question's seats, and the page is held to asking exactly where it has a question: seven runs, one
  with two windows and two on the one-file page, four of them after the clock was changed, 2,617 taps,
  52 games finished, 262 recorded answers asked again, each the coach's, and 43 hands put away while the
  page asked who it was, each without an answer.
  Those runs did not find what the preview on the server found: they could not see whose word a seat is.
  The taps now take a player off more often while a line is on the page, and after every such tap the
  seats that were said are held to their players by the order round the table: nothing is said after the x
  that was not said before it, and what was said of players who can still have done it is still said.
  Against the page as it was, four runs of eight found it, eight times, in both of its forms. On the
  corrected page seven runs, five of them with that rule, one with two windows and two on the one-file
  page: 2,185 taps, 41 games finished, 217 recorded answers asked again, each the coach's, 139 players
  taken off, none failed.
- **The blinds.** The list was read level by level off GGPoker's table as printed in 2022 and off the
  other site's table of today (both are pictures). The tests take a starting stack through twelve levels
  to the tenth of a big blind, every wheel's first level, stacks between two levels, deeper than a game
  starts and past the end of the list, and the clock by the list against arithmetic done by hand. In the
  browser: the line and its two buttons at each of those tables, a step back to the tenth, a step back
  after a stack was changed in between (it counts from the stacks as they are), the answer after a step
  against the coach asked directly, a recorded game that keeps the stacks as the blinds left them, a
  window 320 wide, and that the row "You played" stays where it is while an answer is worked out. Each
  rule of the blinds was then bent once in a copy, twenty ways: the tests and checks stopped at nineteen,
  and a check was added for the twentieth (the step back after a stack was changed).
- **The reader of hand histories** (`tools/spin6_history_test.js`, 16 tests on disguised copies of four
  games). The games read whole; the order of play and the blinds with six players down to two; what
  happened before each of the 27 decisions; the question and its answer against the coach asked directly;
  a hand that goes on after a raise; spots the page has no line for; two players out in one hand; the
  summaries and the wheel; a recorded game set beside its hands, and the record of another game refused;
  the clock, and the wheel told by it where no summary says it (two hands alone do not tell it); a big
  blind with fewer chips than the blind and raises that are all-ins in all but name, on four hands made
  again by hand in the line forms of the real ones; the other players' count against the coach's ranges
  for the prizes and for one prize, where a shown hand lies in a range against the coach's own order of
  the hands, and the count's arithmetic on made-up spots (how often they move in first; hands shown
  that fit the whole range, its best part, neither, or too few to say); the command. A file bent in one place (an ante, a hand not shown, a pot or
  a call that is off, a hand missing or there twice, a blind from the wrong seat: about thirty ways) is
  reported each time. Each rule of the reader was then bent once in a copy, 65 of them: the tests stopped
  at 64, and the one they let through changes nothing (the hands' numbers put them in the order of their
  times). Four hands of the real files were also put to the coach by hand: the reader's numbers. That
  pass was made on the reader as it stood after two games; the rules added since (the wheel by the clock,
  the raises counted as all-ins, how often they move in first and where the shown hands lie) have their
  tests and no such pass.
- **The simulator of whole games** (`tools/spin6_sim.js`) shares the solver with the page and nothing else:
  it has its own deck, hand evaluator, pots and side pots, order of finish and blinds clock. `node
  tools/spin6_sim.js check` (run by the tests) holds it to hands ranked by rule, 8,000 pairs of hands against
  a slow evaluator that tries all 21 fives, six matchups dealt 20,000 times against the page's equity table,
  whole games in which every chip ends with the winner and every prize is paid, and the answers it plays
  against chips players and unknown ones against the page's own, on all 169 hands.
- **Heads-up against a small raise with 20bb**: the big blind moves in with 25% of hands and calls with 43%,
  69% in all; a published solver figure for that spot is about 70% (the engine of the earlier guide: 24%
  and 45%).

### Limits

- **The prize model knows this hand only.** It does not know that the blinds go up, or who is the big blind
  next. In a x4 game, where a level is a hand or two, a stack that folds is worth less than the model says:
  the blinds clock on the page shows by how much, and a close fold with the blinds coming is better played.
  It matters most for a stack of a few big blinds just before its big blind: on the button of three with
  2.5bb the page moves in with 15% of hands, and a model that plays the next hands out would move in with
  more. Two ways of counting the hands to come were tried in whole games (x4, from four players left, a
  table of solid players). An answer that also counts what each seat is worth in the next hand won 0.3%
  of a buy-in a game more than the page's, give or take 0.2; a charge on the player who posts the big blind
  next won 0.3 give or take 0.4 when small and lost 1.7 give or take 0.7 when larger. Neither is in the
  page: over a whole game the gap is at most a few tenths of a percent of a buy-in.
- **Everybody moves all-in or folds in the solved game.** Small raises and calls are rules on top of it (the
  opening rows are written by hand from standard ranges, the big blind's call goes by a formula), not solved,
  and play after the flop is not covered. Where the page raises small and the all-in earns as well, it
  cannot price the one against the other.
- **The kinds of player are assumptions**: fixed multiples of the solved ranges, the ranges of the game for
  chips, or a mix of the two. That three unknown players in ten play for chips is a choice made from
  simulated games, not a count: nobody counted, and only four shares and two wheels were played. A player's
  real ranges can be any shape.
- **It takes a moment.** About a second for six players on a desktop, and about half as long again while
  any player is unknown or plays for chips (the table is solved a second time, for chips); fewer players are
  much faster. On a phone it was not timed.
- **The whole games are a model's.** In the simulator every player moves all-in or folds and holds exactly
  the ranges of a kind. The games in this playbook were played before the hands a minute were measured,
  with fewer hands to a level than the hand histories have (1.5 a minute with six players for 1.9, 2.9
  heads-up for 5.5), and before the levels after 150/300 were known, with a steeper guess there (200/400,
  250/500, 300/600 for the real 175/350, 200/400, 225/450). Few games get that far, since all the chips
  of a x4 or x6 game are six big blinds at 150/300. The simulator has the measured pace and the real list
  now, and the games were not played again.
  What an answer wins there says which answer is better against which players. It is not a forecast.
- **Nothing here has been measured against results at the table**: what the answers are worth against real
  players is not known. An even player loses the 7% fee. Recorded games and hand histories are the first
  way to measure it: thirteen games have been read (five firsts and a second), which says little: the
  return of thirteen games is known to about 0.4 of a buy-in a game either way.
- **The hand histories read so far are thirteen games of one evening.** What they settle (no ante, a
  level a minute or every two minutes with 300 chips, how the button moves) they settle for December
  2026; the hands a minute are good to about a tenth, and the count of the other players is of 65 players
  at one buy-in.
- **A recorded game is what was typed**, kept in one browser until its file is taken, and what was typed
  while a game ran was often not the table: in the first file the stacks of half the hands did not add up
  to the game's chips. Taking the file was tried in headless Chromium, and once by the user on the live
  page ("Download the file" in their own browser; which device was not said): on a phone the download may
  go another way, and "Copy it" is there for that.
- Checked in headless Chromium on Linux only.
- A study aid. GGPoker forbids charts and outside help during play.
