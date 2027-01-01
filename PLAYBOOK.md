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
out in the page for the table as it stands. (Its second view, the quick tab, is the one part that reads
tables: this page's own answers at equal stacks, made beforehand. Its third, the rules tab, reads the same
tables and has what the reviews of the player's games found.) Since page 17 the page is served with the
quick view and the rules alone: "Quick with the stacks said" has what that view asks now and what went with
the table view, and the parts below on the table view, the drill and recording a game describe the page up
to page 16. Since page 18 a player of whom nothing is known is the player the hand histories show ("The
players as they were counted"), and the quick view asks one stack again ("One stack again, and who has
more"): where a part below takes Unknown to play for chips three times in ten, it describes pages 10 to 17,
and that mix is now the kind "Calls a lot". This section says what the game is, what
that does to the play, what changes against players who do not fold for the prizes, how the answers are
made, the quick tab, the rules tab, how a game is recorded and read afterwards, and what all of it was
checked against.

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
    the levels counted in hands came from this site and from guides: GGPoker's page of 2022 had 4, 5 and 8
    minutes in the last three rows.
  - *GGPoker's own hand histories* (44 games of December 2026, 43 of them with their summaries; "Reading
    the hand history", below). No ante in any of them, and the levels of the list as far as the games went
    (90/180).
    - Twenty-three games had 300 chips and a level a minute. Twenty-two came with their summaries (a prize
      pool of four buy-ins), and there every hand lies in its level counted from the start of the
      tournament. That settles the x4 row.
    - Seventeen games had 300 chips and a level every two minutes, and their summaries have a prize pool
      of six buy-ins. That settles the x6 row; until the summaries came it stood on the table alone.
    - One game had 500 chips and a prize pool of eight buy-ins and went 53 hands, every one in its level
      with a level every two minutes (between 120 and 121 seconds by the hands' own times). That settles
      the x8 row, which had stood on the other site's word; first place paid five buy-ins.
    - Two games had 500 chips and a prize pool of twenty buy-ins. One went 39 hands, ten in every level
      before its last: the x20 row with its level of ten hands (GGPoker's page of 2022 had four minutes in
      that row). The other ended in its tenth hand, still at 10/20.
    - One game had 500 chips and a prize pool of ten buy-ins and went 50 hands, with a level every three
      minutes (between 178 and 182 seconds by the hands' own times): the x10 row. The player was fourth,
      without a prize, as a table that pays three places has it.
    - A hand can still have the level that ended up to four seconds before it began.
    - Hands a minute: 2.0 with six players, 2.3 with five, 2.8 with four, 4.0 with three and 5.7 heads-up,
      in the 434 hands of the first 27 games, which is what the page takes; all 44 games (732 hands) say
      2.1, 2.4, 2.9, 3.9 and 5.6.
  - *Not found*: what comes after the 26th level (no game gets there: its big blind is 3,000 chips, and
    all the chips of a x4 game are 1,800); a hand history of a wheel from x100 (those rows are the table's
    word). One post on GGPoker's blog (28 January 2026) says 500 chips to start and a
    level every 3 minutes, against its own table, the other site and every guide; the tables are followed
    here, and the games above are with them.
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

(The shares are the hands that gain in the solved game, which knows this hand only. The button's border is
flat: another 13% of hands are folds within the band where either play is right, and the solved range itself
moves in with 18%. Since page 13 the page counts the big blind the button of three posts next hand, and moves
in there with 27%: "The blinds to come".)

- **Calls of an all-in get tight, and tighter as the money nears.** With three left almost nothing calls.
- **So the player who moves in first gets through**, and the small blind against one big blind moves in with
  four hands in five.
- **But the button with three left is tight**: when he folds, the two blinds may knock each other out, and
  he moves up for nothing. (Less tight than the one hand says, for a short stack: its big blind is next.
  "The blinds to come" has what the page counts for that.)
- **Heads-up it is chips again**: both players have the second prize.
- **Against players who call too much** the weak all-ins go: on the button with 9/6/5bb, 62% of hands against
  solid blinds (35% by the one hand alone) and 5% against blinds who call with 1.6 times the hands.

### Players who do not fold for the prizes

Everything above is the play among players who all count the prizes. Many players do not: they come from the
three-player game, or from a chart made for chips, and call an all-in whenever the chips in the pot say so.
How many is not known (nothing here was measured at real tables), so the page assumes neither. Every player
on the page has a kind, one tap to change:

- **Solid** plays the solved ranges, and so folds for the prizes.
- **For chips** takes no account of the prizes. The ranges are those of the same table solved for chips alone
  (the right-hand column above): an all-in is called with about one and a half times the solved hands at the
  start of a game, and with up to five times as many when three players are left.
- **Unknown**, the kind every player started as on pages 10 to 17 (the kind "Calls a lot" since page 18,
  where Unknown is the players as they were counted), is one or the other: seven times in ten the solved range,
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
| Three left, 5bb each | 79% / 5% / 1% | 85% / 46% / 31% |
| Three left, 9/6/5bb | 62% / 11% / 8% | 80% / 60% / 45% |
| Three left, 10bb each | 27% / 5% / 3% | 83% / 32% / 20% |
| Four left, 6bb each | 66% / 21% / 11% | 73% / 52% / 39% |
| Five left, 8bb each | 35% / 23% / 15% | 66% / 49% / 37% |
| Six players, 12bb each | 28% / 17% / 10% | 52% / 39% / 28% |

(With what page 13 counts for the blinds to come, which reaches the button of three and of four. By the one
hand alone the button's first four rows were 26% / 5% / 1%, 35% / 10% / 8%, 13% / 5% / 3% and 38% / 18% /
11%: against solid players the button near the money moves in with about twice the hands it did, against
unknown players, where a fifth of it is counted, with a hand or two more, against players who play for
chips with the same.)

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

What a wrong guess costs (worked out before page 13, by the one hand alone). Fifty-two decisions (first in
from every seat, and the big blind against one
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

### The players as they were counted

Since page 18 a player of whom nothing is known is the player the hand histories show: the other players of the
player's own 53 games, counted by what a call would cost them. Until then Unknown was a mix (the solved ranges
seven times in ten, the ranges for chips the other three: the part above).

- **What was asked** (30 December 2026, with six more games and then a seventh): "i think that when my stack is
  to low it calls to stretch and the blinds eat real fast (but dont be biased by this comment) ... make it as
  strong and robust and winner as possible". It was read as: with a low stack the guide says fold and wait,
  and the blinds eat the stack meanwhile. The reading was named to the player as an assumption, and the claim
  was tested both ways.
- **The count, by what the call risks** (`field` prints it: 751 calls or folds of an all-in by other players,
  three players or more).

  | The player who can call | Spots | Called | Solid players | The kind below | Players for chips |
  |---|---|---|---|---|---|
  | covers the all-in: he is not out if he loses | 352 | 62 | 74.4 | 74.4 | 116.1 |
  | is out if he loses | 399 | 85 | 68.0 | 84.7 | 107.5 |
  | ... and a solid player calls with under 12 hands in 100 there | 272 | 37 | 16.0 | 32.6 | 38.1 |

  - A player who covers the all-in calls no more than a solid player. The calls for chips that the old Unknown
    counted on are not there where the caller cannot go out.
  - A player who is out if he loses calls more than a solid one, and the surplus is where a solid player all
    but never calls: 37 calls for 16.0. He does not fold his best eighth, whatever the prizes say. It holds
    against two all-ins (8 calls in 56 spots, where solid players have 1.7), at every depth of the stack at
    risk, and in the first hands of a game.
  - First in they move all-in 0.64 times as often as the solved game (241 times for 376.8, give or take
    0.04), as every count before had it.
  - After the player's own fold first in, the players behind met in an all-in and a call 49 times in 241
    hands; the solved game has 63.3, give or take 6.2. A fold is paid a little less often than solved.
  - The player's own first all-ins (the first 52 games): 143, and nobody called 90 of them. The kind below
    expects 88.1 (chance alone moves it by 5.1), solid players 93.9, players for chips 68.3.
- **The kind** (`PROFILES.unknown` in `guide/six/coach.js`): the solved ranges, with three differences. First
  in he moves all-in with the same hands, seven times in ten. To an all-in that is for all his chips he never
  folds his best 12 hands in 100; where he covers it he calls as solved. And the blinds to come are counted
  in full, as against solid players. The old Unknown is a kind of its own now, "Calls a lot": three times in
  ten the ranges for chips, a fifth of the blinds to come. It is Quick's third choice of table, for a table
  that has shown calls for chips. The Daily Hyper coach keeps the old Unknown: nothing has been counted for
  tournaments.
- **What it changes** (x4; hands in 100 that move all-in first, against the new Unknown, a table that folds
  for the prizes, and "Calls a lot", which is what page 17 answered):

  | Table | Seat | Unknown | Folds for the prizes | Calls a lot |
  |---|---|---|---|---|
  | Six players, 10bb each | UTG | 7 | 25 | 9 |
  | | CO | 12 | 22 | 16 |
  | | BTN | 35 | 35 | 23 |
  | | SB | 56 | 56 | 45 |
  | Six players, 5bb each | UTG | 25 | 51 | 16 |
  | | BTN | 41 | 37 | 30 |
  | Four left, 6bb each | CO | 28 | 56 | 11 |
  | | BTN | 70 | 66 | 21 |
  | Three left, 10bb each | BTN | 7 | 27 | 5 |
  | | SB | 83 | 83 | 32 |
  | Three left, 6bb each | BTN | 13 | 46 | 5 |
  | Three left, 6/12/18bb: the blinds cover the button | BTN | 48 | 38 | 13 |
  | Three left, 4/10/4bb | BTN | 100 | 59 | 9 |
  | Three left, 9/6/5bb: the button covers the blinds | BTN | 70 | 62 | 11 |

  - The first seats stay tight: four or five players are behind, and one who is out if he loses still calls
    with his best eighth.
  - The button and the small blind play more hands than page 17 had, most of all a stack that the others
    cover or that covers them: a player who covers calls no more than solid players do, and the blinds to
    come are counted.
  - On the button near the money with about equal stacks it stays tight: the blinds are out if they lose.
  - A short stack with players behind who have twice its chips (what Quick takes for "They do"), hands in
    100 on the button of an x4 game, beside the same stack at a table where everybody has it. Three left:
    57 for 95 with 3bb, 63 for 82 with 4bb, 46 for 38 with 5bb, 27 for 13 with 6bb, 10 for 8 with 8bb. Four
    left: 42 for 73 with 3bb, 57 for 77 with 4bb, 63 for 76 with 5bb, 58 for 70 with 6bb, 49 for 46 with
    8bb. In an x6 game three left: 60, 93, 86, 62 and 31. So with 3 to 5bb about half the hands go in, or
    more; that is fewer than at a table where everybody is that short, and more than page 17 had.
  - With more chips than that, three left, the short button's answer turns on the blinds' own stacks, to
    the chip: with 6bb it moves in with 27 hands in 100 against 12 and 12, with 81 against 12 and 13, with
    48 against 12 and 18, with 30 against 18 and 12 and with 9 against 18 and 18 (against a table that
    folds: 38 to 42 at all five). What moves it is the fold. A big blind who is out if he loses to the
    small blind calls with his best eighth, the blinds meet more often, and the button's fold is paid more
    often; a big blind who covers the small blind calls as solved. The kind's rule is as sharp as the
    count was (covered or not: in 89 spots where a player covered the all-in, risked two thirds of his
    stack or more, and a solid player calls with under 10 hands in 100, he called 6 times; solid players
    have 5.8 there and the best eighth would have 10.7), and the border of the button's range is flat
    there, so a chip can move half of all hands by a tenth or two of a big blind each. Where two stacks are within a chip
    or two of each other the answer is least to be trusted.
  - The small blind's first all-in is the one against a table that folds, and so are the calls of an all-in,
    within a hand or two: the hands an all-in is made with are the solved ones, only less often.
- **In whole games** (the simulator: saved tables from four players left, the same cards for every answer,
  each seat in turn; what the answer for the new Unknown won over another answer, in % of a buy-in a game,
  give or take one standard error):

  | Tables | Units | Over page 17's default | Over the answer for a table that folds |
  |---|---|---|---|
  | x4, every other player as counted | 320 | +3.10 ± 0.84 | +1.23 ± 0.53 |
  | x6, every other player as counted | 320 | +3.73 ± 1.35 | +0.74 ± 0.87 |
  | x4, solid players | 320 | +3.24 ± 0.89 | +0.38 ± 0.47 |
  | x6, solid players | 320 | +2.51 ± 1.28 | -0.20 ± 0.87 |
  | x4, as counted, one of the five for chips | 320 | +0.15 ± 0.81 | +0.30 ± 0.53 |
  | x4, solid and for chips by turns | 240 | -4.25 ± 0.87 | -0.70 ± 0.58 |

  At tables as counted page 17's default lost 1.9 ± 0.8 (x4) and 3.0 ± 1.3 (x6) to the answer for a table
  that folds; the new one is ahead of both. At tables of which half plays for chips (three solid players
  and three for chips, by turns) it lost 4.3 ± 0.9 to page 17's default, which was made for such tables:
  that is what "Calls a lot" is for. With one such player in five the two are level. So the new Unknown is
  the better start unless a good part of the table plays for chips, and the count says these tables do
  not: players who covered an all-in called 62 times where players for chips would have called 116. Two
  more forms of the kind were played beside it (first in as often as solved; 85 times in 100): within
  their margins of each other at every table. Model figures: which answer is better against which
  players, never what will be won.
- **The claim, both ways.** Right on the button and in the small blind wherever the stacks are apart: page
  17's default took the players behind to call for chips, which the count does not show of a player who
  covers, and it counted a fifth of the blinds to come. It folded hands that go in (the button of three
  with 6bb against 12 and 18: 13 hands in 100 then, 48 now; with 9bb against 6 and 5: 11 then, 70 now; the
  small blind of three with 10bb each: 32 then, 83 now). Not right where the stacks are about equal near
  the money, or in the first seats: a player who is out if he loses does not fold his best hands, and
  there the answer stays tight (the button of three with 10bb each: 7 hands in 100; the first seat of six:
  7). And with 6 to 8bb against two bigger stacks it turns on those stacks (the point above).
- **Which kind to tap.** Unknown, until a table has shown what it is. "Folds for the prizes": good hands
  folded to an all-in near the money, round after round. "Calls a lot": an all-in called with a hand that
  is a call for the chips and not for the prizes, by a player who covered nobody.
- **Limits.** One player's tables on three days at small buy-ins. The seven in ten and the best eighth are
  two numbers set to that count, and another room or buy-in can play another way. The whole games are from
  four players left, in a model in which everybody moves all-in or folds: for the start of a game the kind
  rests on the count alone. Nothing was measured against results.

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
- **By the hour** (asked on 1 January 2027: does the three-player game win more dollars an hour?). Dollars
  an hour are the edge a game, times the games an hour, times the buy-in.
  - *Games an hour.* The player's own 53 six-player games lasted 6.5 minutes and 18.9 hands on average,
    from their first hand to their last (x4: 4.7 minutes and 13.4 hands; x6: 6.8 and 20.7; the 20 games
    played to the last two: 9.2 and 28.3), at 2.75 hands a minute (2.1 with six players, 2.4 with five, 2.9
    with four, 3.8 with three, 5.5 heads-up). A three-player game, by the simulator of "Spins" (everybody
    all-in or fold) run with those last two paces, lasts 3.3 minutes and 15 hands, of which a player sits
    2.8 minutes and 12 hands (x2: 2.8 minutes; x3: 3.5; the deeper wheels 5 to 6). Real tables also call
    and raise small, so a game lasts a little longer, but the blinds go by the clock. So: about twice the
    games an hour at the same number of tables, and at each table 1.6 times the hands a minute (4.4 for
    2.75), every one of them played from the button or a blind. At the same number of hands a minute it
    is a quarter to a half more games.
  - *The edge a game* is the unknown in both. Three players earn more an hour only with an edge a game of
    at least about half of the six-player one, and without an edge they pay the 7% twice as fast.
    Published three-player winners make 2 to 3% a game with every play open; all-in or fold came to
    about break-even at best in the simulation ("Spins"). The player has no three-player results, and 52
    six-player games (+0.37 a game, give or take 0.32) are a run, not yet an edge.
  - *In buy-ins.* With three or four tables that is about 30 six-player games an hour or about 60
    three-player ones, so one point of edge is 0.3 buy-ins an hour at six players and 0.6 at three. A
    good three-player regular's 2 to 3% would be 1.2 to 1.8 buy-ins an hour there; one game swings by
    1.5.
  - *The pick of 27 December, looked at again.* Its first reason has lost weight by the player's own
    count: at their tables a player who covers an all-in calls no more often than a solid one (62 calls
    where players for chips would have made 116), so players who ignore the prizes are not the common
    mistake there. For staying with six players: the page is fitted to the 265 players of those tables,
    the player's results are being counted there, and every change of game starts that count again. For
    three players: chips are money, so the answers are the exact solution with nothing taken on trust
    about prizes; a call with a middling ace, the player's costliest habit, is often right there; and
    twice the games an hour place a result twice as fast (400 games in about six hours of three or four
    tables, for about twelve). Against: it is the most studied game of the two, by reputation the one
    with the most chart-trained regulars (a judgment; nobody here has counted a three-player table).
  - *The answer given*: no, as a judgment: nothing shows that three players win more an hour, and the
    likelier reading of what is known is that they do not. Nothing was built for it, since the request
    was "if so". A guide for three players is there already ("Spin & Go in the quick guide"). No hand
    history of three players has been read: the reader stops at one until it is taught from a real file.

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
- **The blinds to come** (page 13). First in with a stack that is all-in or fold, from the seat that posts
  the big blind next hand or, with four players or more, the hand after, the coach adds to the all-in's
  worth what it counts for the blinds a fold leaves that stack to pay. It is a figure from a table set
  between two measurements, not part of the solved game: "The blinds to come", below, has the figures, how
  they were measured and what they change.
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

- **The wheel sets the starting stacks** (page 13). A x4 or x6 game starts with 300 chips, 15bb at 10/20; a
  x8, x10 or x20 game with 500, 25bb; a wheel from x100 with 800, 40bb. While the table has all six
  players and every stack is still the starting stack of the wheel it had, choosing a wheel sets every
  stack to the new wheel's start; stacks that were changed stay as they are, and so does a table with a
  player out (five stacks of 15bb are no start of a game: they are left alone). Before page 13 every table
  began with 15bb whatever the wheel, and only a recorded game took the wheel's stack.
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
  a game folding costs far more than that said: 15bb on the button at the start of a x4 game are 7.5bb
  when the big blind comes and 3.9bb after a round of folding (the average says 9.2 and 5.9); in a x6 game
  10.0 and 7.3 (11.7 and 8.9). From 40/80 on every step is a quarter or less, and there the list is kinder
  than the average: 12bb on the button of six at 100/200 are 5.5bb after a round, not 4.5. (Page 11 said
  5.6 and 2.7, 9.0 and 6.2, and 4.7: it counted fewer hands to a level. Page 12 said 7.1 and 3.7, 9.8 and
  7.1, and 5.4, with the pace of the first thirteen games. The next point has the pace.)
- **How long a level lasts in hands**, where the level is counted in minutes, is taken from the hand
  histories since page 12. Page 13 has the figures of all 27 games: 2.0 hands a minute with six players,
  2.3 with five, 2.8 with four, 4.0 with three and 5.7 heads-up (434 hands timed from the start of one to
  the start of the next: 135, 81, 78, 104 and 36 of them). A level of a x4 game is then two hands with six
  players and four with three; of a x6 game four and eight; of a x10 game six and twelve.
  - Nobody publishes the figure, and until page 12 a guess stood here: 1.5 with six players, rising to
    2.9 heads-up. It made folding cost more than it does. Page 12 had the figures of the first thirteen
    games (1.9, 2.4, 3.0, 4.2 and 5.5 in 231 hands).
  - The figures are one player's tables on two days, and each is good to about a tenth. GGPoker's blog
    (December 2022) puts an average six-player game at about nine minutes; the games in the files that
    were played to the end, or nearly, lasted 13 to 25 hands with a level a minute (seven games: six and a
    half to eight minutes) and 26 to 43 hands with a level every two minutes (four games: eight to eleven
    and a half).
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

### The blinds to come

Since page 13 the answer counts one thing the solved game leaves out: the blinds a short stack is about to
post. The third review asked for it ("Reading the hand history"): the player's all-ins with a few big
blinds near the money were the plays the page was known to judge too tightly, and they were played out
before any of them was called a mistake.

- **What the solved game leaves out.** It knows this hand only. A player who folds keeps his chips, and
  what they are worth is read off the prizes as if no blind were due. At the table the seats before the
  blinds post them in the hands that follow, and the blinds go up meanwhile: for a stack of a few big
  blinds that is a good part of what it has. So the model makes that stack's fold too good, and its
  all-in first in is worth more than the page's number said.
- **Measured two ways.**
  - *Played out* (`tools/spin6_sim.js spot`). The player's cards are fixed, the seats in front fold, and
    the hand is played with the all-in and with the fold from the same deals; then six hands more, the
    blinds going up by the clock and every player on the solved game; then the prizes are counted. The
    same spot dealt with no further hand is taken off (dealt cards and the page's equities differ by a few
    hundredths of a big blind as it is): what is left is what the hands that follow add. Some fifty
    spots, the player's own from the review and a set by seat and stack, 700 to 1,600 deals each for each
    play.
  - *Counted exactly.* The next hand, or the next two, set behind the solved game at the same blinds:
    every way they can go with its chance, the other players on the ranges the page gives them, the
    player's own play in them the best there is, and the prizes after that.
  - What moving in first is worth beyond the one hand's figure, against solid players, in big blinds'
    worth of prize money (a single played-out figure is good to about 0.07, to 0.10 or more from 8bb):

    | Seat | Stack | Played out | Counted, one hand on | Two hands on | The page counts |
    |---|---|---|---|---|---|
    | First seat of three (the button: its big blind is next hand) | 2.5 to 3bb | 0.19, 0.23 | 0.15 | 0.17 | 0.18 |
    | | 4 to 5bb | 0.21 to 0.27 | 0.06, 0.11 | 0.16, 0.11 | 0.13 to 0.16 |
    | | 5.5 to 6bb | 0.13, 0.14 | 0.14, 0.03 | 0.19, 0.04 | 0.10 |
    | | 8bb | 0.17, 0.17, 0.22 | 0.03 | 0.06 | 0.08 |
    | | 11 to 12bb | 0.14, 0.21 | 0.03, 0.11 | 0.12 | 0.06 |
    | | 15, 18bb | 0.09, 0.01 | | | nothing |
    | First seat of four | 2.5 to 4bb | 0.39 to 0.50 | 0.20 to 0.23 | 0.24, 0.26 | 0.20 to 0.23 |
    | | 6 to 8bb | 0.25 to 0.49 | 0.12 to 0.16 | 0.08 to 0.16 | 0.12 to 0.14 |
    | | 11bb | 0.24 | 0.09 | | 0.08 |
    | First seat of five and of six (three and two hands on) | 3bb | 0.18, 0.19 | | | 0.21, 0.22 |
    | Second seat of four (the button: its big blind is two hands away) | 2.3 to 4bb | 0.25, 0.34, 0.37 | nothing | 0.12 to 0.16 | 0.12, 0.13 |
    | | 6bb | 0.31 | 0.10 | 0.13, 0.19 | 0.12 |
    | | 8bb | | | 0.07, 0.16 | 0.08 |
    | Small blind of three | 4, 5, 8bb | 0.19, -0.02, 0.03 | -0.10 to -0.35 | -0.02 to -0.17 | nothing |
    | Small blind of four | 4 to 8bb | | -0.05 | -0.17 to 0.07 | nothing |

  - *Why the games played out say more.* The blinds go up in them and more hands follow, which the exact
    count leaves out. And one reason is theirs alone: in them the player goes on by the one hand, so after
    a fold he is too tight in the very seats this is about, and the fold looks worse than it is. The
    exact count has the player play the hands that follow as well as can be.
  - *The small blind* has the button after a fold, the best seat while the others may knock each other
    out. One hand on, the exact count takes 0.1 to 0.35 off its all-in; two hands on, when its big blind
    is counted as well, next to nothing; the games played out add a little to a stack of 4bb and nothing
    to 5 and 8. Nothing is counted there, and its ranges are as they were.
  - *Players who do not fold for the prizes.* Against a table at which each other player plays for chips
    three times in ten, the first seat's spots came to about two thirds of the figure against solid
    players (of three: 0.09 to 0.23, on average 0.16 for 0.22; of four, in x10 games: 0.24 to 0.30 for
    0.25 to 0.50). Such players call each other's all-ins more often, and a player who folds is paid for
    that. For the second seat of four it went by the bubble: in x4 games, two players from the money, 0.21
    and 0.30 where solid players gave 0.34 and 0.31; in x10 games, where four players left is the bubble,
    0.02 and -0.06 where they gave 0.25 and 0.37.
- **What the page counts.** First in, where the answer is all-in or fold (the stack that can be lost is
  under 13bb), so many big blinds of chips, times what a big blind is worth to that stack in prize money
  (0.7 to 0.95 near the money; a straight line between the stacks of the table; under 2.5bb in proportion
  to the stack):

  | | 2.5 to 4.7bb | 6bb | 8bb | 12bb | from 13bb |
  |---|---|---|---|---|---|
  | The big blind next hand, three players | 0.20 | 0.12 | 0.10 | 0.08 | nothing |
  | The big blind next hand, four players or more | 0.24 to 0.23 | 0.17 | 0.14 | 0.10 | nothing |
  | The big blind in two hands, four players or more | 0.14 | 0.14 | 0.10 | nothing from 10bb | |

  - The figures are set near the exact count, the lower of the two measures. They are a judgment between
    measurements, not a solution: the exact count itself moves by 0.05 either way with the other stacks
    (it is more for the biggest stack of the table than for the smallest).
  - Against players who do not fold for the prizes less is counted, by how much of the time they are taken
    to play for chips, averaged over the other players: all of it against solid players, a fifth against
    unknown players (three in ten), and nothing from a share of three in eight, so nothing against
    players who play for chips, or when one of two other players is set to For chips. The fifth was set
    by whole games ("In whole games", below): the first figure, seven tenths, lost at tables where half
    the players call for chips. Since page 18 Unknown is a kind without such a share, so the whole of it
    is counted against Unknown as against solid players, and the fifth is what "Calls a lot" gets.
  - Nothing in the small blind, in the seats three hands or more from the big blind, heads-up, for a call,
    or where the answer may be a small raise.
  - A hand that moves in on less than half of what is counted is marked close. The line under the answer
    says what was counted and what the play would be by this hand alone ("Your big blind is next hand, and
    a fold leaves this stack to pay it: 0.16bb is counted for that; by this hand alone it would be a fold").
    An amount under half a hundredth of a big blind is written to the thousandth, and one under half a
    thousandth in words ("loses less than 0.001bb"), so that nothing "loses 0.00bb".
- **What it changes.** The solved range's border is flat in these seats, so a tenth of a big blind moves
  many hands. The share of hands that move in first (x4), against solid players and against unknown ones,
  by the one hand alone and now:

  | Table | Seat | Solid: one hand, now | Unknown: one hand, now |
  |---|---|---|---|
  | Three left, 2.5/4/5.5bb | Button (2.5bb) | 16%, 32% | 7%, 7% |
  | Three left, 4/4.6/6.4bb | Button (4bb) | 26%, 64% | 7%, 8% |
  | Three left, 5bb each | Button | 26%, 79% | 5%, 5% |
  | Three left, 9/6/5bb | Button (9bb) | 35%, 62% | 10%, 11% |
  | Three left, 10bb each | Button | 13%, 27% | 5%, 5% |
  | Four left, 4bb each | Cutoff | 31%, 76% | 11%, 13% |
  | | Button | 34%, 62% | 21%, 23% |
  | Four left, 6bb each | Cutoff | 28%, 56% | 10%, 11% |
  | | Button | 38%, 66% | 18%, 21% |
  | Five left, 8bb each | First seat | 20%, 38% | 10%, 11% |
  | | Second seat | 25%, 39% | 14%, 16% |

  Against solid players a tenth to a third of all hands are then all-ins the page marks close. Against
  unknown players next to nothing changes: there a hand needs far more to move in, and a fifth is counted.
- **In whole games** (the simulator: saved tables with four players left, the same cards for the answer
  with these figures and for the answer without them, each seat in turn; what the answer with them won
  over the answer without, in % of a buy-in a game, give or take one standard error):

  | Tables | The answer | Tables played | With the figures, over without |
  |---|---|---|---|
  | x4, solid players | for solid players, the full figures | 400, three times each | +0.97 ± 0.30 |
  | x6, solid players | for solid players, the full figures | 240, twice | +0.70 ± 0.62 |
  | x4, solid players | for unknown players, seven tenths | 240, once | +0.66 ± 0.35 |
  | | ... four tenths | the same 240 | +0.29 ± 0.28 |
  | | ... two tenths | the same 240 | +0.25 ± 0.18 |
  | x4, solid and for chips by turns | for unknown players, seven tenths | 240, twice | -0.43 ± 0.20 |
  | | ... four tenths | the same 240 | -0.13 ± 0.14 |
  | | ... two tenths | the same 240 | +0.08 ± 0.10 |
  | x4, players for chips | for unknown players, seven tenths | 76, twice | -0.22 ± 0.26 |
  | x4, players for chips | for players who play for chips, the full figures | 41, twice | -1.46 ± 0.65 |

  - Against players who fold for the prizes it wins, about 1% of a buy-in a game from four players left.
  - The last row is why less is counted against players who do not: with the full figures the answer made
    for a table that plays for chips lost to the same answer without them. With nothing counted against
    such players the two are one answer.
  - The answer for unknown players first counted seven tenths (the share of play for the prizes it takes
    such a player to have). That won at tables that fold for the prizes and lost at tables seated by
    turns, three solid players and three who play for chips: two standard errors under nothing, at the
    very table the unknown answer is made for. So the same tables were played again with four tenths and
    with two tenths, on the same cards. Two tenths is the only one of the three that lost at neither
    table; on the tables by turns it is ahead of four tenths by 0.21 ± 0.08 and of seven tenths by
    0.50 ± 0.17, and at the solid tables behind seven tenths by 0.41 ± 0.30. The page counts a fifth.
    What a fifth wins is small either way, and at the mixed table it is not told from nothing: the
    gain of the blinds to come is against players who fold for the prizes (set them Solid, and the
    whole of it is counted).
  - An earlier try at the same thing is in "Limits": the next hand's blinds taken off the stacks of the
    players who post them, inside the solved game, for every player and every decision. It won nothing
    when small and lost when larger. This one leaves the solved game as it is and adds to one decision,
    the one where it was measured.
- **In the reviews** ("Reading the hand history"). Of 72 decisions of the first 27 games that had the
  blinds to come counted, the player moved in 33 times. The answer for solid players moves in 43 times,
  where by the one hand alone it did 25 times; the answer for unknown players 13 times, for 12. Of the
  player's 36 all-ins with under 13bb first in (the small blind apart), the answer for solid players
  folded 14 by the one hand alone and folds six now. Over all 44 games: 116 such decisions, the player
  in 46 times, the answer for solid players 60 times (40 by the one hand alone), the answer for unknown
  players 20 times (19). The costliest plays of the reviews stay what they were: calls of an all-in and
  all-ins over a raise have nothing counted.
- **Limits.**
  - The figures are tables set by hand between two measurements; a page that counts the hands to come
    itself would have none. That is the next thing to build, and to try in whole games first.
  - Five and six players: two spots played out (3bb, the first seat) and no exact count. The second seat
    of five and six, and every stack between the measured ones, are by the straight line.
  - The seats three hands or more from the big blind get nothing, though they wait for the same blinds:
    not measured.
  - A call of an all-in by a short stack before its big blind is priced by the one hand as before, and so
    is everything from 13bb, where the answer may be a small raise.
  - How much less to count against players who do not fold for the prizes is one rule (the share of
    play for chips taken off). The spots played out say it is not one: two hands from the big blind the
    whole of it is gone on the bubble and little of it before. The page counts a fifth of a small
    figure there against unknown players, 0.02 to 0.03 of a big blind, either way.
  - The fifth against unknown players is one of three shares that were played (seven, four and two
    tenths), at two kinds of table of one wheel. Nothing between them was played, and the fifth was
    not tried again on other cards.
  - The whole games were x4 and x6 tables from four players left, in a model in which everybody moves
    all-in or folds: they say that counting this is better than not counting it against players who
    fold for the prizes, there, and that against a table of which half calls for chips only a small
    share of it does no harm. They are not a forecast.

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

### The quick tab

Asked for on 28 December 2026: "a new tab for a very quick guide, very easy to input and use and very very
quick, with general rule of thumbs, ask for my cards, and only the other super relevant info, to see if i
push all-in". The page has two views since: "Table" (every stack typed, the table solved: what this section
has described so far) and "Quick". The quick tab asks the least a play can be read from and reads it off
tables that come with the page. Nothing is solved there, so the answer is on the page with the tap.

- **What it asks**, one tap each: two ranks and suited or offsuit (or a hand in the chart); what happened
  before you (nobody in, an all-in, a raise, and from which seat where more than one can be meant); your
  seat; the stack in play (2, 3, 4, 5, 6, 8, 10, 12, 15 or 20bb and more); how many players are left; the
  table (Unknown, or Folds for the prizes); the wheel. "Next hand" in the bar, or the key N, moves the seat
  on and clears the cards; the rank keys, S, O and Backspace work as in the table view.
- **What it answers.** ALL-IN, RAISE, CALL or FOLD in one word, and under it the hand's play at every stack
  ("A8o here: all-in with 12bb or less, raise with 15bb or more"). Then the whole range of the spot, in the
  chart and in words ("22+, A2s+, K9s+, Q9s+, J9s+, T8s+, 98s, A2o+, KTo+, QJo"); a table of how wide every
  seat plays at every stack, in hands out of 100, where a tap on a number goes to that seat and stack (for
  a call: by the seat the all-in came from; in a wide window the table sits under the choices, so the
  chart beside it shows the hands at once); and seven rules of thumb.
- **Where the answers come from.** `guide/six/quick.js`, made by `tools/build_spin6_quick.js`: the coach's
  own answer to all 169 hands at a table at which every player has the same stack. One table for each of
  495 decisions (the wheels by what they pay: x4 and x8, x6, x10 and x20; the two kinds of table; two to
  six players; nobody in, one all-in, one small raise; the seat; the seat it came from) at each of the ten
  stacks: 4,540 tables, twenty minutes on four processors, 109 KB in the page. Heads-up there is one set
  for every wheel and kind of table: both players are paid. A raise is to 2bb and is asked from 4bb; a
  raise by a shorter stack is read as his all-in, and the tab says so. A wheel from x100, which pays four
  places, is read as x20.
- **The stack in play** is the one thing to get right: yours, or the biggest stack that can still call you
  if that is smaller; against an all-in or a raise, that player's stack or yours, whichever is smaller.
  Every player is then taken to have it.
- **How near it is to the table view**, measured on the player's own decisions: of the 723 decisions of 44
  games, 649 are spots the tab has a table for (the others: players who only called, two all-ins, a raise
  with callers, an all-in after the player's own raise).

  | The stack that is tapped | The table view's play, for unknown players | A hand it marks close | Another play | Given up a game | For solid players: given up a game |
  |---|---|---|---|---|---|
  | The stack in play | 610 of 649 | 10 | 29 | 1.8% of a buy-in | 2.3% |
  | The player's own stack | | | | 3.8% | 4.0% |
  | The table's average stack | | | | 3.9% | 4.1% |

  "Given up" is to the table view, which was asked with every stack as it was, by the table view's own
  numbers. Of the 29 other plays 21 are priced: the tab is in three times where the table view folds and
  out 18 times where it plays; eight are between a raise, a call and an all-in. So it gives the table
  view's play 19 times in 20, and errs toward folding.
- **Where it is off: stacks far apart.** The three costliest of the 29, which is what the fifth rule of
  thumb says in words:
  - A much shorter player who is not in the pot. The big blind of three with A4s against the small
    blind's all-in, stacks of 4, 16 and 10bb: at 10bb each the call is right, and the tab says call; with
    a third player of 4bb the table view folds, by 21% of a buy-in. When he goes out, a fold is paid.
  - The biggest stack first in. The button of three with ATo and 13bb against blinds of 5 and 4bb: the
    stack in play is 5bb, where the button of three is tight, and the tab says fold; the table view moves
    in, because the big stack is not out when it loses.
  - The shortest stack by far, on the bubble. 76o on the button of four with 2.3bb in a x10 game, the
    others with 5 to 10bb: at 2bb each the table for tables that fold moves in; the table view folds, by
    30% of a buy-in.
- **The rules of thumb**, each held against the coach at equal stacks before it was printed. Nobody in
  with 12bb or less is all-in or fold (QQ+ and AK may raise small with 12). The fewer players behind, the
  more hands. A call needs a far better hand than an all-in, and the big blind's calls are not the other
  seats': against a first-seat all-in with 10bb the big blind calls with 77+ and AJ+ (7% of hands), any
  other seat with 99+ and AQ+ (5%; the small blind with 88 and AJs as well); with 15bb the big blind with
  99+ and AQ+ (5%), any other seat with TT+ and AK (3%; the small blind with AQs as well); the big blind
  against the button's all-in with 10bb 44+, A5s+, A8o+, KTs+ and KQo (15%); against two all-ins JJ+ and
  AKs (2%), and AJ folds. (Until page 15 the third rule gave the big blind's two lines without the seat;
  it still gives the small blind the other seats' hands.) Over a raise all-in only with a hand that
  wins when called: with 12bb about 77+, ATs+ and AQ; Q9o and QJo fold. Stacks far apart are where the
  chart is furthest off. One player from the money the calls get tighter still, and the first all-in
  gets through only at a table that folds for the prizes. Heads-up it is chips again.
- **Unknown is the start** there as in the table view, and for the same reason: the count of the other
  players in 44 games holds three in ten. "Folds for the prizes" is one tap, for a table that has shown
  it; its all-ins near the money are far wider, and they are right only against such a table.
- **What it does not have.** Players who only called, two all-ins, a raise with callers and the hand
  after your own raise (the rules cover two all-ins in words; the table view answers all four). No mark
  for a close hand: the tables hold the play alone. Stacks over 20bb are read as 20. No kinds but the
  two. And nothing of the other stacks, which is its speed and its limit.
- **It is a view of its own.** Its choices are kept in the browser under a name of their own
  (`menlo.six.quick.v1`); it changes nothing of the table view, of its choices, or of a game that is
  being recorded, and a hand looked up there is not put away. The one-file page has it too. A page
  before it ignores what it kept.
- **A chart, like the rest**: for study, between games.

### Quick with the stacks said

Asked for on 30 December 2026: the Quick views of both pages made stronger, with "more options regarding
stacks (who send, how many buyers, etc...)", and then the Table tab of both guides scratched. Since page 17
(page 3 of the Daily Hyper page) Quick is the one view beside Rules, and it asks who is in the pot and what
everybody has. One design serves both pages (`guide/six/spot.js`). Page 18 kept all of it and put one stack
first again, at the player's wish: "One stack again, and who has more", below. The figures of this part are
page 17's, with its Unknown.

- **What it asks**, one tap each. What happened: nobody in, an all-in, a raise, players who only called, or
  "I raised" (an all-in after your own small raise). Who did it: every seat that can have, and more than one
  can be lit (two all-ins; a raise and its callers, the first seat tapped being the raiser; several players
  who only called). The size of a raise: 2, 2.5, 3 or 4bb and more. Your stack, from 1 to 60bb. And "The
  others": one stack for all of them ("All"), or a player's own; a player who is in the pot is asked first.
- **How it answers.** A spot the tables have is read off them at once, as before: every stack that was said
  the same and one of the tables' stacks, and nobody in, one all-in, one raise to 2bb, or a raise of any size
  that commits the raiser (two fifths of that player's stack or more: it is read as the all-in). "Why? The
  numbers" solves such a spot too. Every other spot is solved in the page for the table that was said, by the
  solver the table view had: about a second, then the play, its number and the whole chart.
- **"Stack in play" is gone.** It asked the player to work out the one number that matters (the smaller of
  their stack and the biggest that can call), and it was the thing they asked to have explained. The stacks
  are now said as they are and the page does that work. (It came back with page 18: the player found it
  the easier of the two, and it measured no worse.)
- **What it is worth**, on the player's own decisions, set against the coach's answer at the exact table (%
  of a buy-in given up; Spin & Gold: 723 decisions of 44 games, a game; Daily Hyper: 276 decisions of three
  tournaments, a tournament):

  | What is said | Spin & Gold | Daily Hyper |
  |---|---|---|
  | The stack in play (the Quick before) | 2.3 | 13.7 |
  | Your own stack and nothing else | 4.6 | 85.5 |
  | ... and the stacks of the players in the pot | 2.0 | 8.2 |
  | ... and one stack for all the others | 0.4 | 3.5 |
  | Every stack | 0.1 | 1.8 |

  So the stacks have to be said: with the player's own stack alone the new Quick is worse than the old one.
  The stack of whoever is in the pot is most of it, and one more number for the rest nearly all. What is left
  with every stack said is the grid (stacks and raise sizes are rounded to it) and, in the Daily Hyper, the
  stage buttons standing for a lobby's numbers.
- **What the stacks do**, in the coach's numbers (x4, players of whom nothing is known, hands in 100).
  - You cover the players who can still call: far more hands go in first. The small blind of four: 39 with
    10bb each, 72 with 17bb against stacks of 9, 7 and 5. The small blind of six: 45, and 67 with 17bb
    against a big blind of 5. The button of six: 23, and 34 with 15bb against blinds of 5. The button of
    four: 17 with 8bb each, 30 with 13bb against 5, 3 and 8.
  - A much shorter stack moves all-in and you cover: the price decides. In the big blind with 10bb, an
    all-in of 2bb is a call with every hand and one of 3bb with 78 hands (three players) to 89 (six); at 3bb
    each it would be 22 and 63.
  - A much shorter player who is not in the pot: fold more (the A4s of the second review).
  - In the Daily Hyper: on the bubble the button with 20bb against blinds of 6 moves in with 69 (13 with
    12bb each); near the money the big blind with 15bb calls an all-in of 3bb with every hand and one of 5bb
    with 46 (9 if both had 15).
  - Rule 8 of the rules tab (rule 9 of the Daily Hyper's) says these in words, and the pages' checks hold
    the words to the coach.
- **What went with the table view.** On this page: the drill, the recorder and its card of recorded games,
  "Blinds up", the kinds of single players (Quick has the two kinds of table), the wheel's starting stacks.
  On the Daily Hyper page: the lobby's own numbers, the kinds of single players, "Blinds up", tables of seven
  to nine. The code stays in the pages' files, off unless a page's own check turns it on. What the browser
  kept (a table, recorded games) is neither read nor touched. The readers of recorded games and of hand
  histories are as they were.
- **What the browser keeps**: the same store as before, with who is in, the stacks and the size beside what
  was there. The page before reads its own words of it (the first seat, the nearest stack it has) and the new
  page reads what the page before leaves, so a swap back loses nothing.
- **Limits.** A raise over 4bb is read as 4bb. A re-raise, and a raise after a call of your own, have no
  line. A spot solved in the page takes a moment and marks its close hands; a spot read off the tables marks
  none until "Why?" is tapped. Stacks are a grid: halves up to 5bb, ones to 20, then 22, 25, 30, 35, 40, 50
  and 60. With no stack said but your own, every player is taken to have yours.
- **A chart, like the rest**: typed by hand, for study, between games.

### One stack again, and who has more

Asked on 30 December 2026, with page 17 live for a few hours: "i preferred the way we used stacks earlier (mine
or the lower that can call) the buttons are ok, just use mine or lower as it is easier (for both tourney and
spin and gold)". Since page 18 (page 4 of the Daily Hyper page) Quick asks one stack again.

- **What it asks.** "Stack in play: yours, or the lower that can call", with the buttons as they were. The
  line under it says which stack that is in the spot: first in, yours, or the biggest stack still to act
  behind you if that is lower; against an all-in or a raise, the stack of the player who is in, or yours if
  yours is lower. Every player is taken to have it, and a spot the tables have is answered at once.
- **Who has more chips?** One row under the stack, to tap only where the stacks are far apart: About the
  same, They do (the stack is yours, and the others have more), I do (the stack is theirs, and you have
  more). Whoever has more is taken to have twice the stack, and the spot is solved in the page for that
  table; the line over the chart and the foot of the chart say what was taken.
- **Say each stack instead**, a button under it, is page 17's way: your own stack, and "The others" with All
  and a chip a player. "Back to one stack" forgets what was said there. A player tapped into the pot no
  longer opens a stack pad by itself.
- **What it is worth**, on the player's own decisions, set beside the coach's answer at the exact table (% of
  a buy-in given up, for a hand dealt at random in each spot; Spin & Gold: 928 decisions of 53 games with
  the new Unknown, a game; Daily Hyper: 100 decisions of two tournaments, a tournament):

  | What is said | Spin & Gold | Daily Hyper |
  |---|---|---|
  | The stack in play alone | 4.0 | 9.8 |
  | ... and who has more chips | 2.3 | 4.6 |
  | Your own stack and the stacks of the players in the pot (what page 17 asked for first) | 4.3 | 5.1 |
  | ... and one stack for all the others | 1.2 | 2.7 |
  | Your own stack and nothing else | not measured again | 17.9 |

  So the stack in play is no worse than what page 17 asked for with the player in the pot, and one word
  nearly halves what it gives up. Under page 17's default the same measure had 2.3 for the stack in play and
  2.0 with the pot's stacks: the new Unknown turns more on who covers whom. By the kind of spot, Spin &
  Gold: first in 2.2 with the stack alone and 1.0 with who has more (488 decisions; one stack for all the
  others: 1.0); against one all-in 1.1 and 0.6 (179 decisions).
- **What "more" is taken to be.** Tried on the same 928 decisions: twice the stack 2.3, three times 2.8; and
  with the players who are neither in the pot nor still to call placed with the bigger side 2.6, or with
  the player 2.8. The page places them at the stack in play when you have more and at twice when they do.
  The word counted as said wherever one side had a quarter more or more. On the Daily Hyper's 100
  decisions the order was another (twice 4.6, three times 5.3, with the bigger side 3.1, with the player
  3.2): two tournaments are too few to give the two pages two designs, and the 928 decisions decided.
- **Where it is off.** One stack far more than twice another: the big blind of three with 10bb against a
  button all-in of 3bb calls with 70 hands in 100; with "I do" the page takes 6bb against 3 and 3 and has 32
  (about the same: 18). And a much shorter player who is not in the hand. Both want each stack said; rule 8
  and the mistakes say so.
- **The wheel's start** (asked the same day: "when the wheel is 4x and 6x, the starting stack is 15bb (the
  site is default 10bb)"). Quick starts with the wheel's own stack (15bb in x4 and x6, 25bb in x8 to x20,
  40bb from x100) and follows the wheel while no stack was said, at a table of six; the line under the stack
  says so. A spot kept by page 17 with its first 10bb follows the wheel once.
- **What the browser keeps**: the same store, with two words more (`cover`, `more`), the wheel's `fresh`, and
  a mark of the spot the word was said of (`own`). Page 17 reads its own words and carries the others along;
  where it changed the spot, the mark no longer fits and the word goes. A swap back loses nothing.

### The rules tab

Asked for on 28 December 2026, an hour after page 13 was live: "add a tab, with quick and easy rules; and
also my general mistakes also quick and easy to read in the same page please". Since page 14 the page has a
third view, "Rules", beside "Table" and "Quick". It is to read and not to tap: eight short rules with their
hands, and with them what the reviews of the player's own games found.

- **What it shows.** On a phone the tab starts with all of it in short: a line for each rule, and each
  mistake with what to do in a line; a tap on a line goes to its place. Then the rules, most with lines of
  hands (18 lines): the
  seat, the hands under the headings Pairs, Aces, Kings, Queens, Jacks and Lower ("any" where every hand of
  the kind is in), and how many hands in 100 that is. Then "Your mistakes". In a wide window the rules and
  the mistakes stand side by side, and the list in short is left out.
- **One table.** Every line is the page's answer at one table: an x4 game, players of whom nothing is
  known, 10 big blinds in play (the stack in play of "The quick tab"). x4 and x6 are 92 games in 100,
  Unknown is what the page starts with, and 10bb is in the middle of the stacks at which the game is
  all-in or fold. On every line an x6 game has as many hands or up to three in 100 more, and the tab says
  so in five words. Another stack is two taps away: a tap on a line opens the quick tab at that spot.
- **No hand is written by hand.** The lines are read in the page off the quick tab's tables
  (`guide/six/quick.js`). A line cannot say another thing than the quick tab's chart for its spot, and it
  goes stale only if those tables do, which the tests catch. Over a raise a line holds the all-ins; the
  big blind's calls of a raise are left to the quick tab.
- **The rules and their hands** on page 18, where Unknown is the players as they were counted (the last two
  columns: hands in 100 in an x4 game and in an x6 game; pages 14 to 17 had the lines of the old Unknown).

  | Rule | The spot | Hands | x4 | x6 |
  |---|---|---|---|---|
  | 1. 12 big blinds or less: all-in or fold | nobody in before you | from 12bb QQ+ and AK raise small; from 13 more hands do | | |
  | 2. The later your seat, the more hands go all-in | UTG of six | 77+, AJs+, AJo+ | 7 | 8 |
  | | HJ | 66+, ATs+, AJo+ | 8 | 8 |
  | | CO | 55+, A8s+, KJs+, QJs, ATo+, KQo | 12 | 14 |
  | | BTN | 22+, A2s+, K5s+, Q6s+, J7s+, T7s+, 97s+, 86s+, 76s, 65s, A2o+, KTo+, QTo+, JTo, T9o | 35 | 34 |
  | | SB | 22+, A2s+, K2s+, Q2s+, J3s+, T4s+, 95s+, 84s+, 74s+, 64s+, 53s+, 43s, A2o+, K4o+, Q8o+, J8o+, T8o+, 97o+, 87o, 76o | 56 | 56 |
  | 3. To call an all-in you need a much better hand | the big blind against UTG | 77+, ATs+, AJo+ | 8 | 8 |
  | | ... against BTN | 44+, A5s+, KTs+, A7o+, KQo | 16 | 16 |
  | | ... against SB | 33+, A2s+, K7s+, Q9s+, JTs, A2o+, K9o+, QTo+ | 28 | 28 |
  | | the button against UTG | 99+, AQs+, AQo+ | 5 | 5 |
  | 4. Two all-ins before you: jacks or better, a little more in the blinds | by seat, in words | no line: the coach asked directly, since no table has two all-ins | | |
  | 5. A raise before you: all-in or fold | the button over UTG's raise | 77+, ATs+, KQs, AQo+ | 7 | 8 |
  | | ... over CO's | 55+, A9s+, KQs, ATo+ | 10 | 10 |
  | | the small blind over BTN's | 22+, A2s+, K9s+, Q9s+, J9s+, T8s+, 98s, A4o+, KJo+, QJo | 25 | 25 |
  | 6. One more out means a prize: call less, wait on the button | three left: BTN first in | 88+, AJs+, AJo+ | 7 | 8 |
  | | SB first in | four hands in five | 83 | 76 |
  | | the big blind against BTN | TT+, AJs+, AQo+ | 5 | 5 |
  | | ... against SB | 55+, A5s+, K9s+, QJs, A7o+, KTo+ | 18 | 20 |
  | 7. Heads-up it is chips again: play wide | the button first | three hands in five | 59 | 59 |
  | | the big blind against the all-in | 22+, A2s+, K2s+, Q7s+, J8s+, T9s, A2o+, K5o+, Q9o+, JTo | 37 | 37 |
  | 8. Stacks far apart change the answer | you cover the players who can still call; they cover you; a much shorter stack is all-in; a much shorter player not in the hand | no line: said in numbers, and Quick with who has more chips | | |

- **What is said in words**, and what holds it. Each sentence beside the lines was held against the coach
  or the tables before it was printed, and the page's check holds it again at every run.
  - Rule 1: with 10bb every hand is an all-in or a fold; with 12, QQ+ and AK, and no other hand, raise
    small.
  - Rule 2: from every seat more hands with 5bb than with 10, and more with 10 than with 12 (in 100: the
    first seat 25, 7 and 6; the button 41, 35 and 26; the small blind 72, 56 and 54). The first seats are
    tight because every player behind can hold a hand he does not fold.
  - Rule 3, by seat. Against a first-seat all-in with 10bb: the big blind 77+, ATs+, AJo+; the small blind
    88+, AJs+, AQo+; the button 99+, AQs+, AQo+; CO 99+, AQs+, AKo; HJ TT+, AQs+, AKo. So before the button
    ace-queen offsuit folds as well, and the rule says so. With 5bb the big blind calls far more (17 hands
    in 100 for 8 against the first seat, 29 for 16 against the button, 48 for 28 against the small blind).
  - Rule 4, which no table holds, is the coach asked with two players all-in, and it goes by the seat. On
    the button or the cutoff against any two earlier seats: JJ+ and nothing else. In the small blind TT+
    and AKs. In the big blind TT+, AKs and AKo with 10bb or less (with 12bb AKo folds), and 99+, AQs+ and
    AKo where both all-ins came from the cutoff or later. Ace-jack folds everywhere. With four left about
    QQ+, with three KK+. Page 17 said "jacks or better, or ace-king suited" for every seat: the big blind's
    hands. The mistakes and the rule of thumb name the seats now, and the checks hold them to the coach.
  - Rule 5: outside the big blind no table just calls a raise. Q9o and KTo are an all-in over a raise at no
    x4 or x6 table of unknown players with 8bb or more; QJo only from the small blind against the button's
    raise. The big blind may call: against the button's raise to 2bb with 10bb it calls with 48 hands in
    100 and moves in with 17. How often a raiser calls is the reader's own count now (`field`: another
    player's small raise that met an all-in raise behind it, three players or more): 23 of 47 in 53 games.
    The 22 of 44 and 23 of 49 of the earlier pages came from a script that was not kept and counted a
    little more widely.
  - Rule 6: the button's first all-in with 10bb goes from 35 hands in 100 with six players to 31, 18 and 7
    with three; at a table that folds for the prizes it is 27 with three. The small blind's is 83 at both:
    the big blind folds most hands either way. The rule says to wait on the button and to move in from the
    small blind.
  - Rule 8: the small blind of four with 17bb against stacks of 9, 7 and 5 moves in with 8 hands in 10,
    with 10bb each with 6 in 10; a short button that the others cover, three or four left, moves in with
    about half its hands or more with 3 to 5bb, and with 6bb with 27 hands in 100 against 12 and 12 and 48
    against 12 and 18; in the big blind an all-in of 2bb from a much shorter stack is a call with any two
    cards, and one of 3bb with seven hands in ten or more. (A first wording of the short stack's part said
    "far wider than with equal stacks"; asked again of the coach before the page went up, that held with
    5bb or more and three left only, and it was put right.)
- **The mistakes** are `guide/six/review.js`: written by hand after a review, from what the review found
  ("Reading the hand history"), and shown as they stand. After the seventh review, of 53 games, with the new
  Unknown:

  | | The mistake | How often | Given up a game | What the tab says to do |
  |---|---|---|---|---|
  | 1 | Calling an all-in with a weak hand (A6o, A4s, A3s, A9o, K3o, 66, 44; AJo against two all-ins) | 14 calls that are folds, in 199 all-ins faced; none in the seven latest games | about 3% of a buy-in, at any table | against an early all-in with 10bb 77+ and AJ+ in the big blind, 99+ and AQ+ on the button, a touch less before it; two all-ins: JJ+, and TT and AKs as well in the blinds |
  | 2 | Folding on the button and in the small blind (J7o, QTs, T9o, J9o, K5o, 87o) | the small blind first in 56 hands of 105, the page 78; on the button 33 folds the page plays (9 close), 21 with under 13bb | about 2% | in the small blind over half the hands; on the button with three or four left and 3 to 5bb, about half when the blinds have more chips |
  | 3 | All-in from an early seat with a weak ace or king (A9o, A7o, K3o, K9o, A5o, A6o) | more than the page 34 times in 231, 26 of them an all-in | 1.7% at tables as counted, a fifth of that at a table that folds | the first seat with 10bb: 77+, AJs+, AJo+; with 15 a small raise down to ATo and KJo |
  | 4 | All-in over a raise with a middling hand (Q9o, QJo, KTo, 44, K9o) | 23 times in 105, the page 8 | 0.9% | about 77+, ATs+ and AQ+ |
  | 5 | Folding to a small all-in that you cover (T7o, Q4s, 76o, K2o, 82o) | five folds that are calls; heads-up 13 calls of an all-in in 28, the page 16 | 0.6% | the price decides: any two cards against 2bb in the big blind |

  Each has a mark for what it costs, the hands it happened with, what to do in one line (for the list in
  short) and at length, and a button to its rule. Under them, what is done right: all-in or fold as the
  shape, how often a hand is played first in (186 times in 488, the page 214), 723 of 928 decisions the
  page's play, and the short-stack all-ins near the money, which page 17 had on the list and the count took
  off it. Page 17's third mistake (weak hands all-in when short) is gone, its fourth (folding when you have
  the chips) is the new second and fifth, and the new third was the old fifth. The drill a mistake names is
  not on the page as it is served.
- **Whose hands a line is** (page 15). Page 14 told the first mistake's remedy as "77+ and AJ+ against an
  early all-in" and no seat with it. Those are the calls of the big blind, which has a big blind in the
  pot already. From the seats before the button and on it the calls of a first-seat all-in with 10bb are 99+
  and AQ+, and 77 or AJo called there gives up 0.5 to 0.8bb of prize money by the page's own numbers, 3.5
  to 5.5% of a buy-in: the very mistake the line is there to stop. The Menlo Gaming session's preview of
  page 14 pointed at it, with the 44 of rule 5. Page 15 names the seat in the mistake's two lines, in
  rule 3 and in the quick tab's third rule of thumb, and the checks hold each to the coach: a line of
  the mistakes that names the big blind's hands has to name the seat and the other seats' hands. The
  player had been told the line without the seat in chat as well, and was told so.
- **The small blind's own hands** (not on page 15). Page 15 says "elsewhere" and "in any other seat" for
  99+ and AQ+. Those are HJ's, CO's and the button's calls of a first-seat all-in; the small blind also
  calls with 88 and AJs with 10bb, each a call by about 0.3bb of prize money by the coach asked
  directly, and with AQs with 15bb. So for that one seat the words are a touch tight. They err toward
  folding, by two hands; the Menlo Gaming session's report on page 15 pointed at it, no page was made
  for it, and the next page is to name the small blind's hands apart.
- **Words and nothing else.** The repository is public, so the review's file has hands, stacks, how
  often and what it cost in % of a buy-in: no game's or hand's number, no day, no amount, no player's
  code. A test fails on any of them. The file is the one thing to write again after the next review; the
  page then needs a new number, so that browsers ask for the files again.
- **A view of its own.** It keeps one word (`rules`) with the quick tab's choices
  (`menlo.six.quick.v1`), so a reload comes back to it; it writes nothing else, changes nothing of the
  table view or of a game being recorded, and the keys do nothing there. A page before it reads its own
  word of that store only and opens on the table view. Without the review's file the tab has the rules
  alone. The one-file page has it too.
- **Limits.** The lines are one table's: another stack, another wheel or a table that folds moves them,
  and stacks far apart move them most (rule 8 says so, and the Table view answers). The rules are a way
  to learn the shape of the game, not the answer to a hand. The mistakes are 53 games of one player on
  three days, priced by this page's numbers against players as they were counted: the third costs a fifth
  as much at a table that folds well, and the tab says so. A cost is what a play gives up on average, not
  what was lost: a hand that was won can be on the list.
- **A chart, like the rest**: for study, between games.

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
  have cards get the same answer when asked again. (They did then. Since page 13 counts the blinds to come, six of
  them come out with another number, by a few hundredths of a big blind, and none with another play.) What it showed about a record made while a game runs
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
came on 28 December 2026: the two x4 games of the first recorded file, with their summaries, then eleven
more games of the same evening without summaries, and later that day all thirteen again with fourteen
newer games and the summaries of all but one: 27 games, 461 hands. Seventeen more came that evening with
all their summaries: 44 games, 776 hands. The reader was written on the first two, not from memory of
such files, and it says so when it meets a line they did not have: the eleven had one, the fourteen two,
the seventeen one.

```bash
node tools/spin6_history.js check  FILE...     # every line one the reader has seen, every chip accounted for
node tools/spin6_history.js hands  FILE...     # every hand on a line: blinds, seat, stack, cards, what happened
node tools/spin6_history.js review FILE... --record GAMES.json   # the decisions before the flop, asked of the coach
node tools/spin6_history.js field  FILE...     # the other players, beside a solid player and one who plays for chips
node tools/spin6_history.js pace   FILE...     # the levels by the clock, hands a minute
node tools/spin6_history_test.js               # its tests, on tests/six/ (under a minute; tests/test_six.py runs them)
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
  characters, and none of the 220 came in two games: the files do not say who is who from one game to the
  next.
- **What the eleven later games added**: games that ended without a prize (seven of the thirteen), tables
  with a level every two minutes and one with 500 chips, hands folded round to the big blind (61 of the
  244), and the one line the reader stopped at: a big blind posted with fewer chips than the blind (29 at
  30/60), over which an all-in is written as a raise over the whole blind. The reader was taught it from
  that file: before the flop the bet is the level's big blind, whatever the big blind could post.
- **What the fourteen games after them added**: summaries of every game but one, and with them the wheels
  (a prize pool of four, six, ten and twenty buy-ins: sixteen x4 games, eight x6, one x10, two x20); a
  game whose levels are counted in hands, and a table that pays three places; and two lines the reader
  stopped at. A player who had folded shows one card after the river: it is read as a card shown, with no
  hand at the showdown. And two players went out in one hand who had started it with the same chips: the
  one nearer the button's left finishes higher (GGPoker's rule, seen once), and the place is held against
  the summary's. `pace` says the hands of a level where the wheel counts its levels in hands.
- **What the seventeen games after those added**: a x8 game (500 chips, a prize pool of eight buy-ins, a
  level every two minutes), levels up to 90/180, and one line the reader stopped at. A player whom
  nobody called shows his cards all the same, and the summary's row has him show them and win with no
  hand named. The reader was taught it from those files: the cards are read as shown, and the row is
  held to a pot that was his alone, with no showdown. A hand made by hand in the line forms of the real
  one is in the tests.
- **What the nine games of 30 December added**: a third x20 game, and one line the reader stopped at, in the
  last of them. A player who had only called folds to two all-ins and, after the river, shows both of his
  cards with what they would have made; his row of the summary still says that he folded. The reader was
  taught it from that file: the cards are read as shown by choice, like the one card of a player who had
  folded, with no hand at the showdown and none for the count of the other players. A hand made by hand in
  the line forms of the real one is in the tests.
- **What none of them held**, so that the reader has not seen it: an ante (the game has none), a hand not
  shown at the showdown, a player sitting out, a game of three players, a hand history of a wheel from
  x100. A line the reader has not seen stops it, with the line and its place in the file: the
  reader is then taught the line from that file. It is not to be taught from memory.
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
    come ("Limits"). Not shown to be a mistake. (Page 13 counts the blinds to come: a fold by 0.18bb
    against unknown players, where a fifth of them is counted, and a close all-in against solid ones.)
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
- **The third review** (all 27 games, 461 hands; 26 were played to the end, and the file of the last stops
  with the game still on). It came with: "i have been playing without the guide; and winning, but also
  making a lot of mistakes; adjust accordingly". It was made twice: with page 12's answers, and, after the
  player's short-stack all-ins had been played out ("The blinds to come"), with page 13's. The figures
  here are page 13's, with a fifth of the blinds to come counted against unknown players.
  - *The result.* Eight first places and a second in 26 games (three thirds, three fourths, six fifths,
    five sixths): 33.5 buy-ins back for 26, +0.29 a game, give or take 0.44. One x20 game won is 10 of
    those buy-ins; the other 25 games gave back 23.5.
  - *The cards.* In 72 pots the player was all-in with the cards shown, and in 39 of them behind when the
    money went in. They were ahead in chips after 39.5 of them (a split pot counted as a half), where the
    cards as they lay said 33.2; in the games won after 27 of 32, where the cards said 17.1; in the others
    after 12.5 of 40, where they said 16.1. The wins are again no evidence for the way of playing.
  - *The play.* 435 decisions before the flop, 433 of them asked (two were spots the page has no line
    for). Against unknown players the page's play in 336, as good in 14 (a close hand), another in 83.
    Set against each answer, as in the second review (given up: an all-in or the call of one against a
    fold, in % of a buy-in a game):

    | The answer for | In where it folds | Out where it plays | Given up a game |
    |---|---|---|---|
    | Unknown players (the page as it starts) | 74 plays (7 close) | 23 (7 close) | 12.1 |
    | Solid players | 43 (10 close) | 51 (13 close) | 6.0 |
    | Players who play for chips | 87 (5 close) | 18 (4 close) | 29.8 |

    By kind of spot, the plays that were more than the answer's and less, each with what it gave up a
    game:

    | Kind of spot | Spots | Unknown: more | less | Solid: more | less |
    |---|---|---|---|---|---|
    | First in with under 8bb (not the small blind) | 63 | 20, 5.7 | 4, 0.0 | 5, 1.4 | 17, 0.5 |
    | Facing an all-in | 83 | 7, 2.1 | 3, 0.5 | 7, 1.9 | 3, 0.4 |
    | Facing a small raise | 55 | 13, 1.5 | 1, 0 | 11, 0.6 | 1, 0 |
    | First in with 8 to 13bb | 31 | 8, 1.2 | 0 | 1, 0.1 | 3, 0.1 |
    | First in with 13bb or more | 84 | 16, 0.6 | 1, 0 | 15, 0.2 | 5, 0.1 |
    | First in, the small blind | 50 | 6, 0.1 | 7, 0.1 | 2, 0 | 13, 0.6 |
    | Heads-up | 37 | 1, 0 | 7, 0.1 | 1, 0 | 7, 0.1 |
    | Behind players who only called | 30 | 3, 0.2 | 0 | 1, 0 | 2, 0 |

  - *Calls of an all-in with a small ace, a king or a small pair*: folds against every kind of player,
    and the same hands as in the second review, with three more. In % of a buy-in against unknown, solid
    and chips players: A4s in the big blind of three with 9.9bb against the small blind (21, 18, 35); A3s
    in the small blind of five with 20bb against the first seat's 10.5bb (13, 13, 12); 66 on the button
    of four with 6.7bb against the cutoff's 2.8bb, a x10 game with three places paid (7.5, 8.7, 12); K3o
    in the big blind of six (5.5, 6.0, 4.7); KQs after a raise to 4bb with 18bb, against the button's
    all-in (5.5, 3.7, 10.5); QJo from the cutoff of six with 8.1bb against a first-seat all-in of 2bb
    (2.6, 2.0, 4.4). With three players or more the player called 18 times in 83; the page calls 14 times.
  - *All-ins over a raise with a middling hand*: 11 in 55, where the page has two against unknown players
    and four against solid ones. 44 from the small blind of four with 39bb over the button's raise in the
    x20 game (17, 3.4, 47); Q9o from the small blind with 7.2bb (8.9, 6.3, 15); QJo from the cutoff with
    7bb (7.8, 5.7, 12.5); A4s with 13bb (3.0, close, 9.7); KTo on the button with 15bb (2.4, 1.2, 5.1).
    The count behind it: a raiser who met an all-in over his small raise called it 14 times in 27 ("The
    other players").
  - *All-ins first in with a short stack near the money*: the plays the page was known to judge too
    tightly ("Limits" named the stack of a few big blinds just before its big blind), so they were played
    out before any was called a mistake. With under 8bb the player moved in 27 times in 63 (the small
    blind apart). With the blinds to come counted, the answer for solid players folds five of those 27,
    where by the one hand alone it folded twelve, and it moves in twelve times where the player folded
    (three by the one hand alone); the answer for unknown players folds 18 of them, as it did. The costliest,
    each with its three numbers and, where it was played out, what the all-in was worth over the fold
    with six hands more, against solid players and against a table at which each player calls for chips
    three times in ten (% of a buy-in; an upper measure, see "The blinds to come"):

    | The all-in | Unknown | Solid | For chips | Played out: solid | mixed |
    |---|---|---|---|---|---|
    | 76o, button of four, 2.3bb (x10) | fold, 41 | fold, 30 | fold, 61 | -23 ± 3 | -41 ± 3 |
    | Q9o, first of four, 3.8bb (x10) | fold, 22 | all-in | fold, 64 | +14 ± 3 | -10 ± 3 |
    | JTo, first of four, 3.6bb (x10) | fold, 20 | all-in | fold, 64 | +20 ± 3 | -8 ± 3 |
    | Q2o, button of three, 3.8bb | fold, 20 | fold, 1.7 | fold, 52 | +2.5 ± 1.6 | -13 ± 2 |
    | K9o, button of four, 8.5bb (x10) | fold, 12 | all-in, close | fold, 35 | | |
    | A2s, first of four, 7.0bb (x10) | fold, 9.9 | all-in | fold, 36 | +9 ± 3 | -2 ± 3 |
    | K3o, second of six, 3.7bb (x10) | fold, 9.2 | fold, 3.4 | fold, 17 | | |
    | A8o, first of four, 8.2bb (x10) | fold, 8.0 | all-in | fold, 30 | | |
    | Q8s, button of three, 5.5bb | fold, 7.0 | all-in | fold, 22 | +4.7 ± 1.5 | -3.5 ± 1.4 |
    | A7o, button of three, 4.7bb | fold, 5.2 | all-in | fold, 19 | +6.6 ± 1.5 | -0.4 ± 1.4 |
    | A4s, button of three, 3.1bb | fold, 4.9 | all-in, close | fold, 1.2 | +3.7 ± 1.2 | -0.9 ± 1.2 |
    | K9s, button of three, 8.4bb (x6) | fold, 4.0 | all-in | fold, 15 | +7.0 ± 1.7 | -0.1 ± 1.7 |
    | A6o, button of three, 11.7bb | fold, 3.2 | all-in | fold, 12 | +4.1 ± 1.3 | -1.1 ± 1.2 |

    Against players who fold for the prizes every one of these but 76o was right or about even, and page
    12 was wrong to fold them. At a table with some players who call for chips the aces and K9s come out
    even and the queens and JTo lose. The player's tables called between the two ("The other players").
    76o with 2.3bb on the button of four is the one clear mistake: two hands from its big blind, and a
    fold against every kind of player by every measure. The page's own figure against unknown players
    (the first column) is a fold for every one of them, and by more than the games played out at the
    mixed table say: that column is the answer to players of whom nothing is known, and it is the one
    the whole games did not allow to be made wider ("The blinds to come", "In whole games").
  - *All-ins first in with 13bb or more*: 17 in 84 (the small blind apart), where the page moves in five
    times against unknown players and ten times against solid ones, and raises small more often. Small
    aces and kings mostly (K3o first of six with 15bb; A9o, A6o, K5s, Q7o; A3o and A5o on the button of
    three with 15 and 18bb, which played out came to +1.3 ± 1.4 and -0.7 ± 1.4 against solid players and
    to -3.2 and -4.2 against the mixed table). Each gives up little, 0.6% of a buy-in a game in all:
    early in a game a big blind is worth little. TT with 17bb and AQo with 27bb moved in where the page
    raises small.
  - *Too tight in the small blind, heads-up, and when the price is right.* In the small blind of three or
    more the player came in 27 times in 50 (the answer for unknown players 28 times, for solid players
    36); heads-up first in 12 times in 21 (the page 16), and called an all-in there 5 times in 10 (the
    page 7). J8s folded to the small blind's all-in after a raise (6.1, 4.3, 7.8) and T7o in the big blind
    of five against the small blind's all-in (5.5, 5.0, 6.6) are the two that cost. Against solid players
    the player is out 51 times where the answer plays: hands without an ace on the button and in the
    small blind near the money (T8o, J8s, T8s, 87s, Q9o, T9o, J9o, 63s).
  - *How often they move in first*, three players or more, 228 decisions: the player came in 97 times (75
    all-ins); the answer for unknown players 61 times (45), for solid players 107 times (94), for players
    who play for chips 50 times (32). Against solid players the page now comes in more often than the
    player does; in the second review the two were level, by the one hand alone.
  - *What the page took from it* (page 13). The blinds to come are counted (the next section but two).
    The drill has a row "Spots" that deals one kind of spot, each with a score of its own: an all-in to
    call or fold, a raise in front, near the money, the small blind and heads-up. The clock goes by the
    pace of all 27 games. And, asked in the same message, the wheel sets the starting stacks.
  - *What the player was told.* Where the money went: calls of an all-in with a small ace, a king or a
    small pair, and all-ins over a raise with a middling hand; both are folds against every kind of
    player, and the drill's "An all-in" and "A raise" train exactly them. The short-stack all-ins near
    the money were mostly right against tables that fold, and the page was corrected for it; 76o was not.
    More hands than aces in the small blind and heads-up. And 26 games say little about results: the
    return is known to about 0.44 of a buy-in a game either way.
- **The fourth review** (17 more games of 28 December 2026, 315 hands, all played to the end; with them
  44 games, 776 hands). It came with: "i've been playing 3-4 tales at the same time, and think doing pretty
  well ... as you can see in my history i almost always push all in, and it has been paying off so far",
  and asked for the guide to be made "more robust and more winner ... using these strategy" and for a
  quick tab. So it was read both ways again: the play against the page, and the claim against the cards.
  - *The result.* Five first places and two seconds in the 17 games (three thirds, a fourth, two fifths,
    four sixths; nine x6 games, seven x4 and the first x8): 20 buy-ins back for 17, +0.18 a game, give or
    take 0.40. All 43 finished games: 13 firsts and 3 seconds, 53.5 buy-ins back for 43, +0.24 a game,
    give or take 0.31; the one x20 game won is 10 of the 53.5, and without it the 42 others stand at
    +0.04, give or take 0.24. That is a good run and not yet a result: an even player is at -0.07.
  - *The cards.* In the 17 games the player was all-in with the cards shown 68 times: an underdog (under
    45%) 38 times, about even 8 times, the favourite 22 times. They were ahead in chips after 36, where
    the cards as they lay said 30.9; in the five games won after 19 of 25, where the cards said 11.2; in
    the other twelve after 17 of 43, where they said 19.6. Over all 44 games: 140 all-ins shown, an
    underdog in 77 of them; ahead after 75.5 where the cards said 64.1; in the games won after 46 of 57
    where the cards said 28.3, in the others after 29.5 of 83 where they said 35.7. So the games were won
    by all-ins that held far more often than the cards say they do. The pushing is not what the wins
    show; the decisions have to be read one by one.
  - *"Almost always all-in"*, counted. First in with three players or more the player came in 59 times in
    155 (49 all-ins): about two hands in five, not almost always. The answer for solid players comes in
    63 times (58 all-ins), the answer for unknown players 44 times (36), for players who play for chips 41
    times (32). Over all 44 games: 156 times in 383 (124 all-ins), where the answer for solid players has
    170 (152) and the answer for unknown players 105 (81). So all-in or fold is the right shape for these
    stacks, and how often they move in first is about what the page plays against tables that fold for
    the prizes. Their all-ins first in got through as the page expects: of 147, nobody called 89; the
    solved calls let 91.8 through, the page's guess for unknown players 84.2, players who play for chips
    68.3.
  - *The play.* 290 decisions before the flop, all asked. Against unknown players the page's play in 225,
    as good in 7 (a close hand), another in 58. Given up, as in the earlier reviews, in % of a buy-in a
    game, for the 17 games and for all 44 (723 decisions asked):

    | The answer for | 17 games: in where it folds | out where it plays | given up | 44 games: in | out | given up |
    |---|---|---|---|---|---|---|
    | Unknown players (the page as it starts) | 46 plays (4 close) | 19 (3 close) | 10.7 | 120 (11 close) | 42 (10 close) | 11.6 |
    | Solid players | 35 (3 close) | 33 (10 close) | 10.0 | 78 (13 close) | 84 (23 close) | 7.5 |
    | Players who play for chips | 49 (2 close) | 16 (3 close) | 16.1 | 136 (7 close) | 34 (7 close) | 24.5 |

    By kind of spot, all 44 games: the plays that were more than the answer's and less, each with what it
    gave up a game (the 17 new games alone in brackets, against unknown players):

    | Kind of spot | Spots | Unknown: more | less | Solid: more | less |
    |---|---|---|---|---|---|
    | Facing an all-in | 147 | 13, 3.5 (6, 5.7) | 4, 0.4 | 13, 3.5 | 4, 0.3 |
    | First in with under 8bb (not the small blind) | 81 | 23, 3.7 (3, 0.5) | 4, 0.0 | 5, 0.8 | 19, 0.4 |
    | Facing a small raise | 85 | 20, 1.3 (7, 0.9) | 5, 0 | 16, 0.5 | 6, 0 |
    | First in with 8 to 13bb | 65 | 12, 1.0 (4, 0.7) | 0 | 2, 0.1 | 5, 0.1 |
    | First in with 13bb or more | 152 | 34, 0.6 (18, 0.6) | 3, 0.0 | 31, 0.2 | 13, 0.2 |
    | First in, the small blind | 85 | 8, 0.2 (2, 0.3) | 14, 0.3 | 3, 0.1 | 23, 0.8 |
    | Heads-up | 68 | 6, 0.3 (5, 0.7) | 12, 0.3 | 6, 0.3 | 12, 0.3 |
    | Behind players who only called | 40 | 4, 0.1 (1, 0) | 0 | 2, 0 | 2, 0 |

  - *Where the money went: calls of an all-in, again.* Six calls the page folds, more than half of all
    that was given up in the 17 games, and folds against every kind of player (% of a buy-in against
    unknown, solid and chips players):
    - A6o in the big blind of six with 15bb against the first seat's all-in, the first hand of a x6 game
      (31, 29, 35): against a first-seat all-in of 15bb the page calls with 99+, AQ and AK, a twentieth
      of all hands. The game ended there.
    - AJo in the small blind of six with 10bb against two all-ins, from the second seat and the button
      (26, 28, 23), and AJo in the big blind of six with 7.5bb against the first two seats' all-ins (19,
      21, 15). Against those two all-ins the page calls with JJ+ and AKs in the first spot and with TT+
      and AKs in the second; the first was won, the second ended the game.
    - A9o in the big blind of five with 9.5bb against the button and the small blind all-in (10, 13,
      4.6: the page calls with 99+, AQs+ and AKo); 44 on the button of four with 18bb against the
      cutoff's 8.6bb (10, 9.7, 11); J9s on the button of five with 23bb against a short all-in (1.7,
      1.4). 76o folded in the big blind of four against a short cutoff all-in is the one the other way
      (4.6, 3.4, 5.9: a call by the price).
    - With three players or more the player called an all-in 24 times in 64; the page calls 19 times.
      Over all 44 games 42 times in 147, the page 33.
  - *All-ins over a raise with a middling hand*: 7 in 30, where the page has two against unknown players
    and four against solid ones. Q9o on the button of six with 14.5bb (6.6, 4.0, 12); QJo on the button
    of five with 11bb (6.3, 0.8, 19); 44 from the cutoff with 16.5bb (2.0, close, 5.5). Over all 44 games
    18 in 85, the page four and eight. The count behind it holds: a raiser who met an all-in over his
    small raise called 22 times in 44.
  - *First in*: little is given up there, in either direction. With 13bb or more (the small blind apart)
    the player moved all-in 16 times in 68, where the page moves in five times against unknown players
    and 13 times against solid ones, and raises small more often (A9o first of six with 16bb, twice; A5o
    second of five with 15bb): 0.6% of a buy-in a game in all. Near the money against unknown players:
    65s and J9o on the button of four with 8.5 and 4.9bb (5.8 and 4.7; all-ins against solid players),
    65o in the small blind of three with 2.7bb (4.2 against everybody), K9o second of six with 10bb (2.8,
    1.3, 6.2).
  - *Too tight in the small blind and heads-up*, as before, less so: in the small blind of three or more
    the player came in 20 times in 35 (the answer for unknown players 22 times, for solid players 26);
    T8o with 3bb and 94o with 12.5bb folded in the small blind of five are all-ins (4.5 and 3.2).
    Heads-up first in 14 times in 18 (the page 14), but an all-in was called 5 times in 11 where the page
    calls 7 (K2o in the big blind with 14.5bb against 5.5bb: 5.3), and twice the big blind moved all-in
    over a small blind who had only called, with J5o and J9o, where the page checks.
  - *What the page took from it.* The count of the other players, now of 44 games, and with it the share
    of the blinds to come that the answer for unknown players counts (a fifth: "The blinds to come").
    The quick tab ("The quick tab", above), measured on these very decisions. Its rules of thumb name
    the two things this review found again: a call needs a far better hand than an all-in, and two
    all-ins in front need jacks or better. The x8 row of the blinds, settled by the first x8 game.
  - *What the player was told.* Push-or-fold is the right shape and their frequency first in is about
    right for tables that fold; the wins are not the evidence for it (the cards). Where the money goes
    has not changed in four reviews: calling other players' all-ins with an ace and a middling kicker,
    and all-ins over a raise with hands like Q9o and QJo. The 43 games are a good run whose return is
    known to about 0.31 of a buy-in a game either way.
- **The fifth review** (two more games of 30 December 2026, 88 hands; with them 46 games, 864 hands). It came
  with: "i just played and won a very large spin and gold ... the quick tab seems to work very well ... there
  where a couple of hands that i went against the advice and turned out to be a good decision".
  - *The two games.* An x4 game, third and without a prize: 25 decisions asked, 22 the page's play, the three
    others small (92o folded in the big blind of three with 3.4bb against a button all-in of 2.2bb, a call by
    the price; 76s folded in the small blind of three with 3.8bb; J7o raised small in the small blind with
    5.9bb where the page moves in). An x20 game won, 62 hands: 55 decisions asked, 47 the page's play, 3 as
    good, 5 another.
  - *The hands played against the advice*, each priced at the table as it was. The advice was the old
    Quick's, which knew one stack. The player went against it five times:

    | The hand | The old Quick | The table as it was | How it went |
    |---|---|---|---|
    | AJo, small blind of five with 20bb, a call of a cutoff all-in of 9bb | fold, by 0.11bb | call, by 0.35bb | lost to AQo |
    | ATo, button of four with 13bb, all-in; the others have 5, 3 and 8bb | fold, by 0.10bb | all-in, by 0.28bb | won against JJ |
    | 66, button with 18bb, all-in | a small raise | a small raise; the all-in is as good | |
    | 77, cutoff of five with 11bb, all-in | fold | fold by 0.01bb: close | won against 66 |
    | AQo, button with 15bb, a call of a cutoff all-in; the cutoff has 18bb | fold | fold by 0.31bb (0.05 against solid players: close; 0.95 against players for chips) | won against A9o |

    Two were right, and for one reason: the stacks. Two were coin flips. One was a small fold by the numbers
    that the cards rewarded. A hand that was won does not show the play was right, and the right play that
    lost does not show it was wrong.
  - *The same stacks cost three folds* that the old Quick showed and the table as it was does not have: J7o
    in the small blind of four with 17bb against a big blind of 5bb (an all-in by 0.20bb, 10.6% of a buy-in),
    Q4s in the big blind of three with 22bb against a button all-in of 2.7bb (a call by 0.11bb, 7.6%), 55
    from the cutoff of four with 16bb (an all-in by 0.04bb, 2.1%).
  - *The new Quick on that game*, against the play of the table as it was, in 55 decisions: off in 11 with
    the player's own stack alone, in 9 with the stacks of the players in the pot, in 1 with one stack for all
    the others as well, in 2 with every stack (both close). The old Quick was off in 6 of those it had a
    table for.
  - *All 46 games.* 806 decisions before the flop, 803 asked. Against unknown players the page's play in 630;
    in where it folds 124 times (12 close), out where it plays 49 times (10 close); 11.8% of a buy-in a game
    given up (8.3% against solid players, 25.0% against players who play for chips). Calls of an all-in with
    three players or more: 46 in 170, the page 38; 14 are folds (3.5% a game) and 6 folds are calls (0.6%).
    All-ins over a raise: 20 in 93, the page 6 (1.2%). First in with three players or more: 169 times in 430
    (132 all-ins); the answer for solid players 192 times (169), for unknown players 120 (91). The small
    blind first in: 52 times in 94, the page 57, and 70 against solid players. Heads-up an all-in was called
    10 times in 21, the page 14.
  - *The result.* 45 finished games: 14 firsts, 3 seconds, 7 thirds, 4 fourths, 8 fifths, 9 sixths; 63.5
    buy-ins back for 45: +0.41 a game, give or take 0.36. The two x20 games won are 20 of the 63.5; the other
    43 games gave back 43.5.
  - *What the page took from it.* The stacks in Quick ("Quick with the stacks said"); rule 8, which now says
    in numbers what covering does; the mistakes of the rules tab written again, with a new fourth: folding
    when you have the chips.
  - *What the player was told.* Which of the five the numbers back and which were the cards; that the two
    right ones are what Quick answers once the other player's stack is tapped; and the margin of the result.
- **The sixth review** (six more games of 30 December 2026, 99 hands; with them 52 games, 963 hands). It
  came with the remark on short stacks ("The players as they were counted"), and it is the first made with
  the new Unknown: every figure from here on is against players as counted, so it cannot be set beside the
  figures of the reviews before it.
  - *The six games*: two seconds, three fourths and a sixth, 3.5 buy-ins back for 6. 90 decisions asked: 75
    the page's play, 5 more than the page (3 close) and 10 less (5 close); 3.6% of a buy-in a game given up.
    All five calls of an all-in were the page's. The costliest: K5o folded in the small blind of three with
    15bb (6.8% of a buy-in), A7o all-in from the cutoff of six with 15bb (4.7; 1.0 against a table that
    folds), T9s folded twice with about 4bb (4.0 and 1.5), A8o folded on the button of three with 14.5bb
    (2.2). With page 17's default the same games count 77 the page's play, 3 as good and 10 another: a
    count has to say which default it is for.
  - *All 52 games*: 893 decisions asked, 694 the page's play; in where the page folds 98 times (15 close),
    out where it plays 101 times (25 close); 9.6% of a buy-in a game given up (7.7% against a table that
    folds, 22.9% against players for chips).
- **The seventh review** (one more game of 30 December 2026, 39 hands; with it 53 games, 1,002 hands). It
  came with: "here is a new spin and gold that i just won... i think the system is coming really strong;
  see if you can make it any stronger", and with the wish for one stack again.
  - *The game*: an x6 game won. 35 decisions asked: 29 the page's play, 3 as good (close), 3 another. Two
    folds on the button of three that the page plays: QTs with 7.1bb, covering both blinds (an all-in by
    0.25bb, 8.4% of a buy-in), and T9o with 4.5bb, both blinds covering (0.25bb, 6.6%). And A3s all-in from
    the big blind over the button's raise where the page calls, which the sums do not price.
  - *All 53 games*: 931 decisions before the flop, 928 asked. Against unknown players the page's play in
    723; in where the page folds 100 times (16 close), out where it plays 105 times (27 close); 9.8% of a
    buy-in a game given up (7.7% against a table that folds, 22.8% against players for chips).
  - *Where it goes* (% of a buy-in a game). Calls of an all-in with three players or more: 51 in 199 where
    the page has 42; 14 are folds (3.0%) and 5 folds are calls (0.3%). First in from the seats with three or
    more players behind: more than the page 34 times in 231, 26 of them an all-in (1.7%; 0.3% against a
    table that folds). On the button: 33 folds the page plays (9 close; 1.1%) and 17 plays it folds (0.6%).
    The small blind first in: 56 hands in 105, the page 78 (1.1%). All-ins over a raise: 23 in 105, the page
    8 (0.9%). Heads-up an all-in was called 13 times in 28, the page 16.
  - *First in with three players or more*: 186 times in 488 (146 all-ins); the page 214 (185), the answer
    for a table that folds 220 (197), for players for chips 117 (81). The page now plays more hands than
    the player does.
  - *The result*: 52 finished games; 15 firsts, 5 seconds, 7 thirds, 7 fourths, 8 fifths, 10 sixths; 71
    buy-ins back for 52: +0.37 a game, give or take 0.32. The two x20 games won are 20 of the 71; the other
    50 games gave back 51.
  - *What the player was told*: where the money goes has moved. The calls of an all-in are still first, and
    there were none in the last seven games. Second is new: too few hands from the button and the small
    blind, most of all short. The short-stack all-ins near the money came off the list. And the margin of
    the result.
- **The other players** (`field`). For the first thing every other player did in a hand, where the solved
  game has an answer for it (first in with a stack that is all-in or fold; or only players all-in before
  them; three players or more), the reader works out how many hands a solid player plays there and how
  many a player who plays for chips, at the same stacks, and counts what was done. Forty-four games, 1,356
  such spots, 220 other players, none seen in two games (the first 27 games had 774 spots and the first
  thirteen 403; each said the same with wider margins):

  | Facing an all-in | Times | They called | Solid players would have | Players for chips would have |
  |---|---|---|---|---|
  | At most two players from the money | 224 | 52 | 52.5 | 95.3 |
  | Earlier in the game | 360 | 58 | 49.4 | 69.8 |

  | First in, with a stack that is all-in or fold | Times | All-in | A call or a small raise | The solved game moves in |
  |---|---|---|---|---|
  | At most two players from the money | 377 | 99 | 29 | 160.7 |
  | Earlier in the game | 395 | 73 | 43 | 120.7 |

  - *Counted, their calls are about those of solid players*: 110 where solid players would have made
    101.9 and players who play for chips 165.1. As a share of play for chips: 0.13, give or take 0.13
    (one standard error; the page takes 0.3; 27 games had said 0.15, give or take 0.17, and thirteen
    0.15, give or take 0.26). Near the money, where the two kinds are furthest apart, they called
    exactly as often as solid players would have.
  - *Which calls they are.* By how often a solid player calls in the spot: where that is fewer than 8
    hands in 100 (239 spots) they called 24 times, where solid players would have 12.0 times and players
    who play for chips 29.1; where it is 8 to 60 hands in 100 (313 spots), 61 times for 62.1 and 105.1;
    where nearly everybody calls (32 spots), 25 times for 27.9. So the calls that should almost never be
    made are made twice as often as solid players make them, and the ordinary ones as often.
  - *Weighed, the share is higher.* A call where a solid player all but never calls says more than a
    fold where everybody folds. With every spot weighed by what was done in it (the likelihood of the 584
    calls and folds under each share), the share that fits best is 0.27 and the average 0.28; half of the
    weight lies between 0.21 and 0.34, and nine tenths of it under 0.40 (27 games: 0.25, and half of the
    weight between 0.19 and 0.35). The count says 0.13 and the weighing 0.27: both hold the page's 0.3,
    and neither holds a table of solid players or one of every second player well. By the stage of the
    game the weighing is not one figure: near the money it fits best at 0.19 (half of the weight between
    0.15 and 0.27), earlier in the game at 0.62 (0.46 to 0.77), where the two kinds differ little and
    little depends on it. The page takes 0.3 at every stage; by the table below the answer for 0.3 gives
    up about 0.2% of a buy-in a game if the truth near the money is 0.15 to 0.2.
  - *What a wrong share costs*, on the player's own 396 decisions with three players or more in the
    first 27 games: the answer made for one share where the others in fact have another, in % of a
    buy-in a game (made before page 13 counted the blinds to come, which adds the same to every answer):

    | The answer is made for | They are solid | 0.15 play for chips | 0.3 | 0.5 | All play for chips |
    |---|---|---|---|---|---|
    | Solid players | 0 | 1.3 | 3.5 | 6.6 | 14.6 |
    | A share of 0.15 | 0.7 | 0 | 0.3 | 1.1 | 3.7 |
    | A share of 0.3 (Unknown) | 1.4 | 0.2 | 0 | 0.2 | 1.5 |
    | A share of 0.5 | 2.1 | 0.6 | 0.1 | 0 | 0.5 |
    | Players who play for chips | 3.3 | 1.5 | 0.8 | 0.4 | 0 |

  - *So Unknown stays at three in ten.* Both readings of the count hold it; over the shares they allow
    (0.1 to 0.5) it gives up 0.4 at most, where the answer for solid players gives up 0.7 to 6.6. With 44
    games the margin of the weighing is under the tenth that was set as the bar for moving it, and what
    it says is 0.27. A table that has shown itself solid is still worth the tap ("Everybody: Solid"):
    1.4 a game here, and with it the whole of the blinds to come is counted.
  - *The player's own all-ins say the same* (they are part of that count): of 147 first in, nobody called
    89. The solved calls let 91.8 through, the page's guess for unknown players 84.2, players who play
    for chips 68.3.
  - *After a small raise.* A player who had raised small and met an all-in called it 22 times in 44; the
    page's ranges for a raiser have him call 23.1 times against solid players and 25.4 against unknown
    ones (chance alone moves that by 2.8). With under 13bb he called 9 times in 12, with 13bb or more 13
    times in 32. A player who had only called and met an all-in called 7 times in 28 (the page: 11.4 and
    12.6), and never in 12 with 13bb or more. So the page reads a raiser about right, and an all-in over
    a small raise is called every second time: it has to be a hand that wins when it is called. Over a
    player who only called it gets through more often than the page takes it to.
  - *Not every call was a solid one.* Of 109 calls with the cards shown, 84 were calls a solid player
    makes too, 16 were calls for chips alone (QJo twice, JTs, KQs, A6s twice, A6o, AQo, A5o, A8s, A9o,
    ATo, KTo, 77, J6o, J5o: a king or an ace mostly, near the money, where a solid player folds because a
    fold may be a place higher) and nine were in neither range (ATs and 52s against an all-in of 15bb
    from the first seat in the first hand of a game, A5s, A6s, QTs, 98o, KTo, JTo, 33). So some of these
    players call for chips, and others fold hands a solid player calls: by the count the calls come out
    even.
  - *First in they move all-in less often than the solved game*: 0.61 times as often, give or take 0.04
    (172 all-ins where the solved game has 281.4; 72 more hands came in with a call or a small raise).
    From the cutoff, the button and the small blind 0.60 (144 against 241.2), from the seats before them
    0.70 (28 against 40.2), where they also call and raise small with stacks the page plays all-in or
    fold. Ten standard errors from the solved game is not chance, and it is what a professional's count
    of weak players found in the three-player game ("Spins": all-in about half as often as a solver).
  - *But not only with better hands.* Sixty-one first all-ins from those three seats were called and
    shown. By where each hand lies in the solved range of its spot (0 its best hand, 1 its last) they lie
    at 0.51 on average. All of the solved range would give 0.50, give or take 0.04; its best 0.60 alone,
    0.30, from which the hands shown are five of its standard errors away. Among them (the first thirteen
    games): Q7o, Q3s and T7o from the small blind, QJo on the button with 4bb, A6o and A6s, and A2o from
    the cutoff with 3bb, which the solved game folds. So it is not the weakest hands that these players
    leave out.
  - *Nor is it two kinds of player* (worked out on the first thirteen games), some who move in as the
    solved game does and some who wait for a hand. Among the 40 players who had such a spot, the all-ins
    are spread as chance spreads them if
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
  - *"As counted"* in the second review (the thirteen games) is a player who moves in first from the cutoff, the button or the
    small blind 0.57 times as often as the solved game and calls an all-in with 1.1 times its hands;
    against a raise the page's own ranges. For the player's own first all-in, how often the others move
    in is what counts, and it was worked out as if they kept their best hands; a call of an all-in was
    asked against the solved range.
  - *Which of the page's settings is nearest* (the thirteen games). On the player's own 195 decisions
    with three players or more, if the others are as counted: the answer for unknown players gives up 2.0% of a buy-in a game
    (out 12 times where it should be in), the answer for solid players 1.3% (in 11 times where it should
    be out, out 5 times where it should be in), a table set to Passive 1.8%, the answer for players who
    play for chips 3.3%. None of the kinds is this player.
  - *Why the page has not been changed for it.* The page's kinds make a range narrower from its weak end,
    which is not what these players do. A player who holds the whole range and moves in half as often
    would be a change to the solver, to be made and then checked in whole games. And the count is two
    days' players: 772 spots, 61 hands shown. `field` prints both figures with every count, so each file
    sent adds to them. With 27 games and with 44 the calls do not say that such a table is solid (the
    weighing above): leave it on Unknown unless it has shown what it is.
  - *A plain count beside it*, at any stack (made once from the files of the first thirteen games; `field`
    does not print it). With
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
  - *With all 53 games* the calls are split by what they risk, and Unknown is no longer three in ten: "The
    players as they were counted" has the count (751 calls or folds, 147 calls where solid players would
    have made 142.3; first in 241 all-ins where the solved game has 376.8).
  - *With the two games of 30 December* (179 more spots, 10 more players; 46 games, 1,535 spots, 230
    players): 124 calls of an all-in where solid players would have made 117.5 and players who play for chips
    189.2; 202 first all-ins where the solved game has 321.2, 0.63 times as often. The weighing was not made
    again. Nothing in it moves the page.
- **The clock** (`pace`). No ante in any of the 44 games, and the levels of the list up to 90/180 ("The
  game" has what that settles). Where a summary gives the start of the tournament, every hand lies in its
  level counted from it: a level a minute in the 22 x4 games, every two minutes in the 17 x6 games and
  the x8 game, every three in the x10 game. By the hands' own times a level of a x4 game lasted between
  55 and 71 seconds in the games long enough to say, of the x8 game between 120 and 121, and of the x10
  game between 178 and 182. The longer x20 game had ten hands in each level before its last. A hand can
  begin up to four seconds after its level ended and still have it. Hands a minute, from the start of
  one hand to the start of the next, in the first 27 games: 2.0 with six players (135 hands), 2.3 with
  five (81), 2.8 with four (78), 4.0 with three (104), 5.7 heads-up (36). The page's clock and the
  simulator take these since page 13 ("The blinds on the page"; page 12 had the figures of the first
  thirteen games: 1.9, 2.4, 3.0, 4.2 and 5.5). All 44 games say 2.1, 2.4, 2.9, 3.9 and 5.6 (199, 152,
  142, 174 and 65 hands): within the tenth the figures are good to, so the page's were left as they are.
- **What is kept, and where.** The repository is public, and a file as GGPoker hands it out names the
  tournament, its hands, the day, what was paid and the other players' codes. The files stay out of it.
  The reader's tests run on copies of four of the games (the first two with their summaries, one with a
  level every two minutes, the one with 500 chips) in which every number, code, date and amount is
  replaced and the suits are turned (`tests/six/`); a test fails when a file is put there as it came.
  What a review finds is written here in words.
- **Limits.** Forty-four games of one player on two days are all the reader has seen, with the
  summaries of 43. It reviews the play before the flop, by the page's numbers and with the page's limits: where the
  page goes by a rule and not by the solved game (a small raise, a call of a raise) the review goes by
  that rule. "Gave up" is the page's figure against players of one kind; the same play can be right
  against another kind, and the review prints all three. The count of the other players is of two days
  at one buy-in; other days' players may play another way.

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
  the page's own buttons in a browser (`tools/spin6_page_check.js`, 855 checks with page 18; 788 with page
  17); at twenty-one of them all
  169 answers on the page are compared with the coach asked directly, at fifteen more the quick tab's,
  and one holds the rules tab's 18 lines of hands to the coach. Twelve of the checks take a player
  off the table while a line is on the page (a named seat that stays before the user, one that ends up
  behind, the named player himself, two all-ins, a raise with its caller, a seat that was never tapped).
  They were written after the preview on the server had found the page answering its own guess there;
  against the page as it was then, four of them fail.
  `tools/spin6_test.js` (run by `tests/test_six.py`) holds the solver, the coach and the record to
  thirty-six properties, among them that a player who plays for chips holds the ranges of the game solved
  for chips, that a player of whom nothing is known plays as the other players were counted (the solved
  hands first in, seven times in ten; his best eighth never folded to an all-in that is for all his chips;
  as solved where he covers it), that a player who calls a lot is the best reply's old Unknown (the two
  solutions mixed three parts to seven), that what is counted for the blinds to come is the table's figure for the
  seat, the table size and the stack, times what a big blind is worth there, less by the share of play
  for chips among the other players, and nothing anywhere else, and that the review's file for the rules
  tab is whole and the tab's rule for two all-ins is the coach's answer.
- **Page 13**, in the same browser run (108 of the checks). The wheel: each wheel's chips and first
  level, the line that names them, a table with a player out left as it is, stacks that were set or that
  the blinds have gone over staying as they are, a recorded x20 game, and a table kept by an earlier page
  (six stacks of 15 at a x10 wheel follow the wheel once; a table of three, or one with other stacks, does
  not). The blinds to come: on the button of three and in the first two seats of four the line under the
  answer, the figure and all 169 answers against the coach asked directly; a hand of each sort (an all-in
  either way, an all-in only for it, a fold all the same); a fifth against unknown players, six tenths
  with one unknown player of two, nothing with one player of two who plays for chips or against a table
  that does; nothing in the small blind, three hands from the big blind, heads-up or with 15bb; an amount
  under half a hundredth written to the thousandth, and one under half a thousandth in words; the notes.
  The drill's spots: each choice deals
  only its kind (a call or fold; a raise in front, with its three plays and a call that has no price;
  one player more than there are prizes; the small blind first in or heads-up), the coach's play is the
  right one, each choice and each kind of table keeps a score of its own, and a reload keeps the choice.
- **The quick tab**, in the same browser run (137 of the checks; `--quick` runs them alone). The two
  tabs, and that each shows its own view; the cards by the buttons, the keys and the chart; Next hand
  and the key N round the table to the big blind, where the tab asks who moved all-in and shows no chart
  until a seat is tapped; fewer players, with the seats keeping their names; fifteen spots set through
  the buttons (every wheel, both kinds of table, two to six players, the three lines), at each all 169
  hands of the chart against the coach asked directly at equal stacks, the range in words read back by
  the coach's own reader of ranges, the legend's share, and one hand's answer and its line of stacks; a
  raise with 3bb read as the all-in; heads-up the same chart for every wheel; the table of widths and a
  tap on a number; that nothing of the table view's is written (its choices, a game being recorded and
  its hands, the kept games), that a reload comes back to the tab as it was, and that back at the table
  view the hand and its answer are as they were; a game that ends in a second window while this one is
  in the quick tab; the third rule of thumb's four lines of calls (the big blind's and the button's
  against a first-seat all-in, with 10bb and with 15) against the coach; windows 390 and 320 wide, the answer staying under
  the bar while the page is scrolled, and at both widths the five seats of "Who moved all-in?" in one
  row (in the table view too), nothing cut in the table of widths ("100" and the seats' names among
  it), the names in a column of their own and each number in the middle of its cell.
  `tests/test_six.py` asks 30 of the 4,540 tables again of the coach,
  so tables that have gone stale after a change to the coach fail (`build_spin6_quick.js --check`).
- **Quick with the stacks said**, in the same browser run (with page 17 the quick tab's part was 215
  checks and the rules tab's 72). Two all-ins, a short all-in stack, "All" and "same as yours", the minus and the plus, a
  raise with its size and its callers, a caller who sits before the raiser, players who only called, an
  all-in after the player's own raise, 25bb in an x10 game, Next hand moving every stack on with its player,
  "Why? The numbers", a reload, the choices kept by the page before: at each the chart on the page is the
  coach's answer, hand for hand, for the table the taps describe. A raise of two fifths of the raiser's chips
  is the all-in's table whatever its size, and a raise to 3bb that commits nobody is solved. The same hand
  at two tables: AJo in the big blind of three against the small blind's all-in is a call with 10bb each
  and a fold with the button on 4bb and the small blind on 15. The page as it is served: two tabs, a store that names the table
  view opens Quick, the rules send nobody to the table view or to its drill, nothing of the table view's is
  written. A swap back: a kept spot is marked with what the page before can change (the first seat, the
  stack), and where that page wrote last its word stands. Rule 8's sentences on covering stacks and on
  short all-ins against the coach. Windows 390 and 320 wide.
- **Page 18**, in the same browser run (the quick tab's part is 275 checks now, the rules tab's 76).
  - One stack: the field and its three words, the line under it for each kind of spot, the button of three
    with 6bb read off the tables with "About the same" and solved for 6 against 12 and 12 with "They do"
    and for 12 against 6 and 6 with "I do" (each chart the coach's, hand for hand, and more hands with
    either word than with none), the big blind that covers the small blind's all-in, a seat tapped into the
    pot opening no stack pad, Next hand and a reload keeping the word, a number of the table of widths
    clearing it, "Say each stack instead" and back, a kept spot whose mark does not fit losing the word,
    the three words uncut at 320 wide.
  - The wheel's start: 15, 25 and 40bb by the wheel on a fresh page, a stack that was said staying, a spot
    kept by page 17 with its first 10bb following the wheel once.
  - Three kinds of table, each chart against the coach with every other player of that kind.
  - The rules: rule 4 by seat (the button, the cutoff, the small blind and the big blind against two
    all-ins, each the coach's answer), the lines of hands for the new Unknown, rule 8's four cases (the
    short button that the others cover: about half its hands or more with 3 to 5bb, three left and four;
    27 against 12 and 12 and 48 against 12 and 18 with 6bb), the mistakes as the review's file has them.
- **A swap back for pages 18 and 4**, with the live pages' own files (page 17, and page 3 of the Daily Hyper
  page): 39 checks. The old page on a store with the word for who has more opens on the same seat and stack,
  answers, and with nothing tapped leaves the store as it was; after a tap that is no part of the spot (a
  card) the new page still has the word; after a tap that changes the spot (the stack) the word is gone;
  each stack said in the new page is the old page's own stacks, and what the old page then leaves is read
  with each stack still said; a store the old page wrote alone opens with one stack.
- **The one-file pages of pages 18 and 4** (the Artifacts): the quick and the rules parts of the checks (275
  and 76 checks; the Daily Hyper's 196 and 65) and a run of random taps each (165 and 200 taps, 19 and 21
  charts asked again, each the coach's), none failed.
- **A swap back, with the live page's own files** (page 16, and page 2 of the Daily Hyper page): opened on
  what the new pages keep, they answer, the game being recorded there stays as it was, and the new pages
  read what they then leave (22 checks). It found one thing first: the Daily Hyper page before keeps every
  word it finds in the store, so who was in for an earlier spot could come back after it; the mark is the
  answer to that.
- **The rules tab**, in the same browser run (69 of the checks; `--rules` runs them alone). The three
  tabs, each showing its own view, with the bar's buttons out of sight in the rules tab; that the keys
  do nothing there and nothing of the table view is written; a reload that comes back to the tab. The
  18 lines of hands: the spot each names (an x4 table of unknown players with 10bb), its hands against
  the coach asked directly at that table (over a raise the all-ins), the words on the line read back by
  the coach's own reader of ranges with every hand under its own heading, and the number on the line.
  What the rules say in words, each against the coach or the tables: all-in or fold with 10bb and the
  five hands that raise small with 12; more hands with 5bb than with 10 and with 10 than with 12; what
  the big blind folds to a first-seat all-in and how much more it calls with 5bb; that HJ and CO call
  a first-seat all-in with the button's hands, the small blind with those and a few more and the big
  blind with the most, and that a mistake's line of those hands names the seat; two all-ins from the
  first seats, from the button and the small blind, and with three left, with ace-jack and ace-queen;
  that outside the big blind no table just calls a raise and that Q9o, QJo and KTo are no all-in over
  one; the button's hands by players left; the wheels by the places they pay; x6 against x4 on every
  line. A tap on a line opening the quick tab at that spot with the same hands in its chart (five
  lines). The mistakes as the review's file has them, part for part, the drill's choices they name, the
  list in short and its ways about, a mistake's button to its rule. Windows 390 and 320 wide with no
  word cut in a tab, a line of hands, a heading or a mistake, and 1280 wide with the rules and the
  mistakes side by side. A game being recorded while the rules are read, and one that ends in a second
  window meanwhile. What the store may hold (a store written by page 13, both views at once, no store).
  The tab without the review's file. A swap back was tried apart: page 13's own files opened on the
  store as page 14 leaves it with the rules tab on.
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
  taken off, none failed. For page 13 as it first stood three runs, one on the one-file page and one with
  two windows: 1,464 taps, 22 games finished, 138 recorded answers asked again, each the coach's, 121
  players taken off, none failed. With the quick tab the taps go over to it now and then and stay a
  while (its choices, its cards, its Next hand and Reset, the keys, a reload): the page must show one
  view at a time, the tab must ask who it was exactly where more than one seat can be meant, its store
  must hold its choices, and no tap there may change the table view's table or its record. Three runs
  on that page, one on the one-file page and one with two windows: 1,846 taps, 614 of them in the quick
  tab, 23 games finished, 119 recorded answers asked again, each the coach's, 100 players taken off,
  none failed. After the corrections to the table of widths a run with two windows stopped at a line the
  tool took for the page's: a game had ended in one window while the other was in the quick tab, where
  the line under the bar is out of sight and keeps its words until the table view draws it again. The
  page was right and the tool's rule was not: it now holds that the line is out of sight in the quick
  tab, and the page's own check takes that way back (two windows, the game ended in the other one: no
  line in sight, and at the table view no game being recorded and the game kept). Three runs on the
  corrected page, that one again among them, two with two windows and two on the one-file page: 1,816
  taps, 624 of them in the quick tab, 14 games finished, 102 recorded answers asked again, each the
  coach's, 78 players taken off, none failed.
  For page 14 the taps go to the rules tab as well and stay a while (a line of hands, the list in short
  and the other ways about, the keys, a reload, words that are no button). The page must show one view
  of the three, with that view's tab lit; the rules tab must have its eight rules and 18 lines and none
  of the bar's buttons; a line of hands must open the quick tab at its own spot; a tap there that is no
  line of hands and no tab may change nothing, in the window or in the store; and no tap there may
  change the table view's table or its record. Two runs with two windows stopped at a rule of the
  tool's that was wrong: it held the store to this window's choices after a tap that writes nothing,
  where with two windows the store holds what the other window wrote last. The page was right. The tool
  now holds the store to the window after the tap that turns the tab on, and holds that a tap which
  changes nothing writes nothing. Four runs on the page as it stands, two on the one-file page and two
  with two windows: 2,326 taps, 879 of them in the quick tab and 149 in the rules tab, 30 lines of hands
  opened, 21 games finished, 129 recorded answers asked again, each the coach's, 99 players taken off,
  none failed. For page 15, which changes words and no behaviour, two runs, one of them on the one-file
  page with two windows: 1,126 taps, 374 of them in the quick tab and 54 in the rules tab, 10 lines of
  hands opened, 8 games finished, 57 recorded answers asked again, each the coach's, 56 players taken
  off, none failed. For page 17 the taps go to the page as it is served, with a share of them on the new
  choices (who is in, a player's stack, All, the size, the steps), and a chart is asked again of the coach
  for the table the taps describe, a solved one three times in ten: five runs, one of them with two windows and one on the one-file page, 1,203 taps, 97 of them in the rules tab with 27 lines of hands opened, 93 charts asked again, 59 of them solved in the page, each the coach's, none failed. With the table view turned
  on, as the page before had it: two runs, one with two windows, 510 taps, 3 games finished, 27 recorded answers asked again, each the coach's, 23 players taken off, none failed. The first run on page 17 found the one fault of the rebuilt
  tab: a raise that commits the raiser was answered from the tables only at 2bb.
  For page 18 the taps fall on the three words and on "Say each stack instead" as well, and the page is
  held to one way of saying the stacks at a time (no word once a stack was said, no pad without the row
  of the others): two runs on the page as it is served, one of them with two windows, 617 taps, 60 of
  them in the rules tab with 19 lines of hands opened, 45 charts asked again, 25 of them solved in the
  page, each the coach's, none failed. With the table view turned on: one run, 324 taps, 2 games
  finished, 21 recorded answers asked again, each the coach's, 18 players taken off, none failed.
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
- **The reader of hand histories** (`tools/spin6_history_test.js`, 20 tests on disguised copies of four
  games and on hands made by hand; the two newest: another player's small raise that met an all-in, counted,
  and a player who had folded showing both cards after the river). The games read whole; the order of play and the blinds with six players down to two; what
  happened before each of the 27 decisions; the question and its answer against the coach asked directly;
  a hand that goes on after a raise; spots the page has no line for; two players out in one hand, with
  unlike chips and with the same; a player who had folded showing a card, and a winner nobody called
  showing his; what is counted for the blinds
  to come said in the review and left out of the count of the other players; the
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
  whole games in which every chip ends with the winner and every prize is paid, the answers it plays
  against chips players and unknown ones against the page's own, on all 169 hands, the same answers with
  the blinds to come against the page's (the button of three: the figure and every hand; the small
  blind: nothing; a named share of the figure, which is how the three shares were played), and a spot
  played out: forced plays, the seats in front folded by dealing again, and
  the same spot with no further hand against the page's number for it.
- **Heads-up against a small raise with 20bb**: the big blind moves in with 25% of hands and calls with 43%,
  69% in all; a published solver figure for that spot is about 70% (the engine of the earlier guide: 24%
  and 45%).

### Limits

- **The prize model knows this hand only.** It does not know that the blinds go up, or who is the big blind
  next. In a x4 game, where a level is a hand or two, a stack that folds is worth less than the model says.
  Since page 13 the page counts the part of that which was measured: the blinds a short stack is about to
  post, first in, one hand from its big blind and, with four players or more, two hands from it ("The
  blinds to come"). Before, on the button of three with 2.5bb the page moved in with 16% of hands against
  solid players; now with 32%. What is counted is a table of figures set between two measurements, not a
  model of the hands to come. Nothing is counted for a call, in the small blind, in the seats further
  from the blinds, or from 13bb: there the blinds clock on the page still shows what folding costs, and a
  close fold with the blinds coming is better played. Two ways of counting the hands to come inside the
  solved game were tried before, in whole games (x4, from four players left, a table of solid players).
  An answer that also counts what each seat is worth in the next hand won 0.3% of a buy-in a game more
  than the page's, give or take 0.2; a charge on the player who posts the big blind next won 0.3 give or
  take 0.4 when small and lost 1.7 give or take 0.7 when larger. Neither is in the page.
- **Everybody moves all-in or folds in the solved game.** Small raises and calls are rules on top of it (the
  opening rows are written by hand from standard ranges, the big blind's call goes by a formula), not solved,
  and play after the flop is not covered. Where the page raises small and the all-in earns as well, it
  cannot price the one against the other.
- **The kinds of player are assumptions**: fixed multiples of the solved ranges, the ranges of the game for
  chips, or a mix of the two. Unknown, since page 18, is two numbers set to a count: the other players of
  53 games (265 of them, none seen in two games) move in first seven times in ten as often as the solved
  game and do not fold their best eighth to an all-in that is for all their chips ("The players as they
  were counted"). That is one player's tables on three days at small buy-ins. A player's real ranges can
  be any shape, and another room or buy-in can play another way. Until page 17 Unknown was a mix chosen
  from simulated games (three in ten for chips); the count of 44 games held it without pinning it down,
  and the count split by what a call risks put it aside.
- **Quick knows one stack, and a word for who has more.** With the stack in play alone the chart gave up
  4.0% of a buy-in a game on the player's own decisions, with the word 2.3%, with each stack said 1.2% or
  less. "More" is twice the stack whatever the table has: where one stack is far more than twice another,
  or a much shorter player is not in the hand, each stack has to be said. A raise over 4bb, a re-raise,
  and a raise after a call of one's own are not on it.
- **The rules tab knows one table**: an x4 game of unknown players with 10bb in play. Its lines are the
  quick tab's for that table and share its limits; its mistakes are 53 games priced by this page's own
  numbers, and they change only when the file is written again after a review.
- **It takes a moment.** About a second for six players on a desktop, and about half as long again while
  any player is unknown or plays for chips (the table is solved a second time, for chips); fewer players are
  much faster. On a phone it was not timed.
- **The whole games are a model's.** In the simulator every player moves all-in or folds and holds exactly
  the ranges of a kind. The games of "Players who do not fold for the prizes" were played before the
  hands a minute were measured, with fewer hands to a level than the hand histories have (1.5 a minute
  with six players for 2.0, 2.9 heads-up for 5.7), and before the levels after 150/300 were known, with a
  steeper guess there (200/400, 250/500, 300/600 for the real 175/350, 200/400, 225/450). Few games get
  that far, since all the chips of a x4 or x6 game are six big blinds at 150/300. The simulator has the
  measured pace and the real list now, and those games were not played again; the games of "The blinds
  to come" were played with both.
  What an answer wins there says which answer is better against which players. It is not a forecast.
- **Nothing here has been measured against results at the table**: what the answers are worth against real
  players is not known. An even player loses the 7% fee. Recorded games and hand histories are the first
  way to measure it: 52 finished games have been read (15 firsts and 5 seconds; the first 43 played
  without the page), which says little: their return is known to about 0.32 of a buy-in a game either
  way.
- **The hand histories read so far are 53 games of three days.** What they settle (no ante, the levels of
  x4, x6, x8, x10 and x20 games, how the button moves) they settle for December 2026; the hands a minute
  are good to about a tenth (measured on the first 27 games), and the count of the other players is of 265
  players at small buy-ins.
- **A recorded game is what was typed**, kept in one browser until its file is taken, and what was typed
  while a game ran was often not the table: in the first file the stacks of half the hands did not add up
  to the game's chips. Taking the file was tried in headless Chromium, and once by the user on the live
  page ("Download the file" in their own browser; which device was not said): on a phone the download may
  go another way, and "Copy it" is there for that.
- Checked in headless Chromium on Linux only.
- A study aid. GGPoker forbids charts and outside help during play.

## GGPoker Daily Hyper

The quick guide's second page (`guide/hyper.html`, `guide/hyper/`) is for GGPoker's daily hyper-turbo
tournaments. It has the controls of the Spin & Gold page and the same solver, widened to a tournament's table:
an ante from every player, two to nine seats, and prizes that are still hundreds of players away. This section
says what the game is and whose word that is, what it does to the play, how the answers are made, the page's
three views, how a tournament is read afterwards from its hand history, what all of it was checked against, and
the limits.

### The game

GGPoker's schedule names the events ("Daily Hyper" every hour at a quarter to, buy-ins from $1 to $200; "Daily
Hyper Special" events marked 8-Max; bounty hypers) and publishes no structure. What follows was read off the
hand histories and summaries of two Daily Hypers of October 2026: a third party's own exports, public, 208
hands in three files. The files are not in this repository. It is that much and no more.

- **Six players a table** ("6-max" in every hand). **6,000 chips** to start at 50/100: 60 big blinds.
- **An ante from every player**, about an eighth of the big blind (0.117 to 0.138 of it).
- **29 levels seen** (small blind/big blind, ante): 50/100 12, 60/120 15, 70/140 18, 80/160 20, 90/180 22,
  100/200 25, 125/250 30, 150/300 35, 175/350 45, 200/400 55, 250/500 60, 300/600 75, 350/700 85, 400/800 100,
  500/1000 125, 600/1200 150, 800/1600 200, 1000/2000 250, 1250/2500 300, 1500/3000 350, 1750/3500 450,
  2000/4000 500, 2500/5000 600, 3000/6000 750, 3500/7000 850, 4000/8000 1000, 5000/10000 1250, 6000/12000
  1500, 8000/16000 2000. A step is a sixth to a third of the blind.
- **A level lasts three minutes of play**, with a break of five minutes at five to the hour (the levels of the
  hands by their own times: 183 seconds in the middle).
- **Late registration** runs at least into level 12 (300/600, where a fresh stack is 10 big blinds), and a
  player who is out may enter again: the second entry is a file of its own. When registration closes is not in
  the files; the page takes the end of level 12.
- **The fee is 8%**: in both summaries the prize pool is the entries times the buy-in less the fee.
- **Fields** of about 1,000 and 1,300 entries ("Players" in a summary counts entries).
- **The pace**: 1.40 hands a minute with six players (146 hands timed from the start of one to the start of
  the next) and 1.60 with five (47). A level is about four hands, and a round of the table takes a level and a
  half.
- **How it runs**: one tournament had 81 of about 1,000 entries left after 79 minutes of play, at level 23;
  the other 38 of about 1,300 after 97 minutes, at level 29. The average stack was then 13 to 14.5 big
  blinds. From the close of registration on the game is played with 10 to 15 big blinds: all-in or fold.
- **Not known**: how many places are paid and what they pay, when registration closes, and whether the 8-Max
  specials and the bounty hypers have these levels. The page takes 15% of the entries paid and a ladder of its
  own make ("How the answers are made"). A picture of a lobby's prize table settles it.

### What that does to the play

- **The ante widens everything.** At a table of six there are 2.25 big blinds in the pot before the cards,
  where a game without an ante has 1.5. On chips alone, six players with 10bb each move in first with 22% of
  hands from the first seat, 32% from the cutoff, 38% from the button and 64% from the small blind; without the
  ante 17%, 24%, 32% and 54%. The big blind calls a button all-in with 30% for 23%.
- **Folding is dear.** A round of the table costs 2.25 big blinds, and the blinds go up a level and a half
  meanwhile. From the button, 10bb are 8.2bb when the big blind comes and 6.0bb after a round of folding; 15bb
  are 10.0bb after a round, 20bb are 14.1bb, 8bb are 4.4bb. And a short all-in is called: with 5bb in play the
  big blind calls a button all-in with 53 hands in 100, with 10bb with 26.
- **The prizes weigh more as the money nears, and less once it is reached.** What an even all-in against an
  equal stack needs to be worth making (50% on chips), for stacks of 8 to 12bb in a field of 1,000 with 150
  paid: 52 to 53% when registration closes (450 left), 54 to 55% with two players left for each paid place,
  57 to 59% with one and a half, 63 to 65% on the bubble, 56% in the money, 61 to 64% at the last tables.
- **So calls tighten toward the bubble.** The big blind against a button all-in, 10bb each, players of whom
  nothing is known: 26% of hands early, 17% near the money, 9% on the bubble, 19% in the money, 8% at a final
  table of six.
- **Your own first all-in near the money depends on who is behind you.** The button with 10bb: 34% of hands
  early. On the bubble 16% against players of whom nothing is known and 64% against a table that folds for the
  prizes; at a final table of six 10% and 55%. The border of that range is flat: the hands between the two
  figures gain or lose a tenth or two of a big blind either way, and which side they fall on is the players.
- **Low cards are worth less than their odds.** The players who folded hold few aces, so the aces are in the
  hands still to come and in the deck. Six players with 6bb each (a big blind ante): the big blind calls a
  button all-in with 62% of hands; by the plain odds of hand against hand it would be 75%.

### How the answers are made

- **The solver** is the Spin & Gold page's (`guide/six/engine.js`), widened: two to nine players, and an ante
  that every player posts before the cards. Its answers at six players without an ante are unchanged (the same
  to the last digit on the page's own check tables). With seven players or more a decision is worked out for
  at most two players all-in before it (three where stacks are a few big blinds): more come too seldom to
  matter and cost the most time.
- **The cards that were folded** (`guide/hyper/deck.js`). The solver works from hand-against-hand equities,
  which take the cards still unseen to be any cards. It now weighs them by rank, by how many of each rank the
  players who folded are expected to hold, and reads the equities off tables made for a deck tilted that way.
  The Spin & Gold page does not use it (its answers stay what they were).
- **The prizes** (`guide/hyper/prize.js`). What a stack is worth is the Malmuth-Harville model (ICM), as in
  the other pages. With a whole field still in, the players at the table are counted exactly and everybody
  else as a few classes of stacks spread about the average (a spread of 0.7 of it); the value comes out as
  one integral, in a millisecond. The ladder is a stand-in: 15% of the entries paid, the last nine places a
  step of about a third apart, the places behind them falling slowly to a smallest prize of about 1.65
  buy-ins; first place is about 13% of the pool at 1,000 entries, and the last six places take 44% of it.
- **A stage** is a moment of a tournament with 1,000 entries and 150 places paid: Early (450 left, average
  stack 20bb), Near the money (225 left, 15bb), Bubble (158 left, 12bb), In the money (100 left, 13bb), Final
  table (the players at the table and nobody else). The table view takes the real numbers where they are typed.
- **The coach** (`guide/hyper/coach.js`) asks the question of the spot, as on the Spin & Gold page. Nobody in:
  all-in or fold under 13bb (QQ+ and AK raise small from 12); from 13bb the hands of the seat's opening row
  that do not earn as an all-in raise small. Players all-in: the solved call. A small raise in front: all-in
  or fold, and in the big blind also the call by its price. After your own raise: the hands that call an
  all-in.
- **Deeper than 25 big blinds the answer is a rule written by hand**, and the page says so ("by rule"): the
  all-in or fold game is not the game there. Against a raise: re-raise QQ+ and AK (JJ+, AQs+ and AKo against a
  raise from the cutoff on) to three times the raise, four times from a blind; with 45bb or less JJ to 99,
  AQ, AJs and KQs move all-in where that earns a big blind; in position call with JJ to 22, AQs to ATs, KQs,
  KJs, QJs, JTs, T9s and AQo (66 and lower only with 15 times the raise behind); the big blind calls by its
  price; everything else folds. Behind players who only called: raise the opening row of a seat one earlier
  for each caller, and always 99+, AJs+, AQo+ and KQs, to 3bb and one more for each caller (4bb from a blind);
  call along from the cutoff on with small pairs and suited hands; the big blind checks the rest.
- **The kinds of player** are the Spin & Gold page's. Unknown, what every player starts as, holds the solved
  ranges seven times in ten and the ranges of the game for chips the other three. That share was chosen for
  Spin & Gold and counted there; for tournaments it is carried over, and the count has not begun.
- **The numbers** are big blinds' worth of prize money. In buy-ins: before the money a big blind is its share
  of a starting stack, less the fee (at 300/600 a tenth of 0.92 buy-ins); in the money less, by what has been
  paid out already.

### The page

Two views since page 3, Quick and Rules; a row at the top of each page leads to the other game's page.

- **Quick**, the page. It asks the stage of the tournament, the players at the table (three to six; two at a
  final table), your seat, your cards, what happened before you and who did it, the stack, and the table
  (Unknown, or Folds for the prizes). Since page 4 the stack is one number again, the stack in play (yours,
  or the lower that can call), with one optional word for who has more chips and a button to say each stack
  instead: "One stack again, and who has more", in the Spin & Gold section, has the design and what it was
  measured to be worth on this game's decisions too. "Quick with the stacks said", there, has the other
  controls and how a spot is answered. This page's Unknown is still the mix of three in ten: nothing has
  been counted for tournaments. A spot at equal stacks is read
  off tables that come with the page (`guide/hyper/quick.js`: the coach's answer to all 169 hands at a table
  where every player has the same stack, for 823 decisions at eleven stacks, 7,689 tables, five minutes on
  four processors); any other is solved in the page. Beside the play and the chart it shows the hand's play
  at every stack and at every stage, how wide every seat plays at every stack, the same spot through the
  tournament for both kinds of table, and the blinds clock.
- **Rules**. Nine short rules, each line of hands read off the quick tables at a table of six of whom nothing
  is known: all-in or fold with 12bb or less; the later the seat, the more hands; a call needs a much better
  hand; a raise in front is all-in or fold; near the money fold more to an all-in; in the money the brake
  comes off; at the final table every place is money; do not wait, the blinds are faster than they look;
  stacks far apart change the answer (in numbers since page 3: "Quick with the stacks said"). Beside them
  "Your mistakes": what the reviews of the player's own tournaments found (`guide/hyper/review.js`; the
  first review is in the next part).
- **The table view** of pages 1 and 2 (every stack of two to nine players, each player's kind, the lobby's own
  numbers, "Blinds up") is not served since page 3: the player asked for Quick alone. Its code is in the
  page's files, off. The stage buttons stand for a field of 1,000 with 150 paid.
- It keeps its choices in the browser under a name of its own (`menlo.hyper.quick.v1`; the table view's
  `menlo.hyper.v1` is left as it is) and reads nothing but what is tapped.

### Reading a tournament's hand history

`tools/hyper_history.js` reads GGPoker's own files of a tournament that is over: the hand history (a file
for each entry) and the tournament summary.

```bash
node tools/hyper_history.js check  FILE...   # every line one the reader has seen, every chip accounted for
node tools/hyper_history.js hands  FILE...   # every hand on a line
node tools/hyper_history.js review FILE...   # each decision before the flop, asked of the coach at the table as it was
node tools/hyper_history.js field  FILE...   # what the other players did, beside a solid player and one who plays for chips
node tools/hyper_history.js pace   FILE...   # the levels by the clock, hands a minute
```

- **What the files held** (the 208 hands). A hand's head has the level with its ante in brackets, the time,
  the table and the button. Every player posts the ante, in no order of seats, then the blinds. The rest is
  as in the Spin & Gold files. A row of the summary says "collected" where no flop was dealt and "won" after
  one. A player who had folded can show both cards after the river, his row still "folded": the reader
  stopped at that line and was taught it from those hands. Every hand had both blinds and a player on the
  button; an ante or a blind short of the level's was not seen. A line the reader has not seen stops it.
- **What is not in the files: how many players were left.** A hand history is one table. The reader reckons
  it: the entries from the summary; the player's place, where the last hand is the one they went out in; and
  between the close of registration and that hand a steady rate of players going out, with the share of
  entries alive at the close fitted to the average stack at the player's own tables (a field's chips over
  the players left is the average stack). On the tournament of about 1,000 entries it took 31% of the entries
  alive at the close and came to the 81 left that the summary names. Places paid are 15% of the entries
  unless `--paid` says it. Every review says what was taken, and a play that would be another with a quarter
  fewer or a third more players left is marked "depends on the players left".
- **The review** asks each decision before the flop three times (unknown, solid, for chips) and lists the
  plays that are not the page's with what they gave up by the page's own numbers, in big blinds' worth of
  prize money and in % of a buy-in, the costliest first. Priced: an all-in, or the call of one, against a
  fold. Not priced: small raises, calls of a raise, and answers by rule. Not asked: a raise and a re-raise in
  front, a raise over 4.5bb that commits nobody, a raise after the player's own call. Nothing after the flop
  is judged.
- **The other players** (`field`): the first thing each did in a hand where the solved game has an answer
  (first in with a stack that is all-in or fold, or only players all-in before him; three players or more),
  beside how wide a solid player plays there and how wide one who plays for chips. It is the count that
  would move Unknown's three in ten for tournaments, and it needs many tournaments. On the two sample
  tournaments (212 spots at one player's tables, a small buy-in):
  - An all-in was faced 94 times and called 17 times, where solid players would have called 15.1 times and
    players who play for chips 21.3. As a share of play for chips 0.31, give or take 0.52: it says nothing
    yet. Of the 17 calls shown, 14 a solid player makes too, two were for chips alone, one in neither range.
  - First in with a stack that is all-in or fold (118 times) they moved in 25 times, where the solved game
    moves in 43.2 times: 0.58 times as often, give or take 0.11, and ten more hands came in with a call or a
    small raise. The 19 first all-ins that were called and shown lie at 0.56 of the solved range on average
    (0.50 if they held all of it). That is what the Spin & Gold count found of that game's players (0.61
    times as often, the hands at 0.51): they move in less often, and not only with better hands.
  - How many players were left is the reader's reckoning, so near the money the columns are rough.
- **A dry run** of the review on the same files stopped nowhere after the one line was taught: every
  decision before the flop was asked or named as a spot the page has no line for. What it said of that
  player's play is theirs, and is kept nowhere.
- **A player the question cannot hold.** Where a third player is in the pot whom the coach's line has no
  place for, the spot is asked twice, with that player and without. Where both answers are the same play it
  is priced by the smaller of the two figures; where they differ it is not priced, and the play counts as
  fine.
- **The first review** (30 December 2026: the player's first two Daily Hypers, at small buy-ins; three
  entries, 101 hands; the summary of the first, none yet of the second). The reader stopped at no line.
  - *The first.* About 1,500 entries and a place in the money, a little past the hundredth. Taken: 15 places
    in 100 paid; about half of the entries alive at the close of registration (by the stacks at the player's
    tables), falling steadily to the player's own place at their last hand. 71 decisions asked: 66 the page's
    play, 1 as good, 4 another. One could be priced: A5s on the button of six with 19bb, a call of a hijack
    all-in of 7.6bb early on, both blinds still to act: a fold by 0.50bb against unknown players, 0.36
    against solid ones and 0.84 against players who play for chips, 8% of a buy-in. There the page plays
    55+, A8s+, A9o+ and KJs+ early, and 77+ and ace-ten or better near the money. The three others are small
    raises where the page moves all-in for the shorter stacks behind (A9o on the button of five with 24bb,
    Q5s in the small blind with 20bb, ATo first of six with 36bb): not priced. By stage: early 26 of 27 the
    page's play, near the money 15 of 18, on the bubble 4 of 4, in the money 22 of 22.
  - *The second*, two entries, no summary yet (1,000 entries taken): 29 decisions asked, 26 the page's play,
    3 as good, none another. Both entries ended on the page's play: AJo all-in from the hijack with 17bb, and
    A6s all-in over a player who had only called, with 10bb.
  - *Together*: 100 decisions, 92 the page's play, 4 as good, 4 another. First in with under 13bb outside the
    small blind 14 of 14; facing an all-in 22 of 23.
  - *One real prize beside the ladder.* That place paid 0.95 of what the page's stand-in ladder gives it with
    15 in 100 paid. So at least that many places were paid in a field of that size, and the low end of the
    ladder is about right. The top prizes, and how many places are paid, still want a lobby.
  - *The other players at those tables* (195 spots): an all-in was faced 88 times and called 18 times, where
    solid players would have called 18.0 times and players who play for chips 25.5; first in with a stack
    that is all-in or fold they moved in 28 times where the solved game has 41.2 (0.68 times as often, give
    or take 0.11). With the two sample tournaments, 407 spots: 35 calls for 33.1 and 46.8; 53 first all-ins
    for 84.4 (0.63 times as often). The same picture as in Spin & Gold, and still too few to move anything.
  - *What it says*: little. Two tournaments, one place in the money, a play that was the page's nine times in
    ten. `guide/hyper/review.js` has it in words.
- **Its tests** (`tools/hyper_history_test.js`, 15) run on two tournaments made by hand: `tests/hyper/make.js`
  deals the hands of two scripts and writes them in GGPoker's line forms, with invented players, numbers and
  days. The real files stay out of the repository.

### What it was checked against

- **The exact solver** (`tools/aof_solver.c`, with antes and prizes; `tools/hyper_check.py`): sample tables
  solved with dealt cards, every showdown and side pot, and the page's choices priced by the exact numbers.

  | Tables solved exactly | Decisions | Given up a decision | Hands on the other side |
  |---|---|---|---|
  | Three to five players on chips, 5 to 8bb (3) | 43 | 0.0004 to 0.0007bb | up to 0.4% |
  | Six players on chips: 4, 6, 10 and 15bb, two with unequal stacks (6) | 240 | 0.0007 to 0.0018bb | up to 1.4% |
  | Eight players on chips, 8bb each (1) | 91 | 0.0012bb | 0.7% |
  | Final tables of three to five players, unequal stacks (3) | 43 | 0.0000 to 0.0002bb | none |
  | Final tables of six: 10bb each, 6bb each, two with unequal stacks (4) | 160 | 0.0002 to 0.0003bb | up to 0.1% |

  Seventeen tables, 577 decisions. By kind of decision: first in 0.0009bb (75 decisions), against one all-in
  0.0006bb (216), against two 0.0010bb (286). The worst single decision gives up 0.009bb. Where the two
  differ most in hands is the small blind first in, as on the Spin & Gold page: at one final table of six
  the page moves in there with 70% of hands where the exact solver has 59%. Those hands are worth about two
  hundredths of a big blind either way by the exact numbers, every one of them inside the band the page
  marks close.
- **The exact short-stack tables** (`poker_coach/data/short.json`: equal stacks, a big blind ante, dealt
  cards): 0.0009bb a decision at six players and at nine.
- **The prize model**: last tables against every order of finish (30 tables, to a hundred-thousandth of the
  value), and tables with up to 1,500 more players around them against the coach's own model, written apart
  in Python (`poker_coach/icm.py`).
- **The page** through its own buttons in a browser (`tools/hyper_page_check.js`, 328 checks with page 4; 298 with page 3; 208 with page 2): every line,
  tables of two to nine players, stages, typed numbers, kinds of player, the blinds, next hand, a player out,
  what the browser keeps, windows 320 and 390 wide. At 35 of them all 169 answers on the page are the coach's
  asked directly; at 13 the quick view's chart is the coach's answer at equal stacks; each of the rules' 24
  lines of hands is held to the coach.
- **Page 4**, in the same run (the quick view's part is 200 checks). One stack and the word for who has
  more, as on the Spin & Gold page: on the bubble the button with 6bb read off the tables, solved for 12
  against five stacks of 6 with "I do" and for 6 against five of 12 with "They do", each chart the coach's
  at that stage; a seat tapped into the pot asking for no stack; "Say each stack instead" and back; rule
  9's sentence on who has more. The swap back with page 3's own files is in the Spin & Gold section.
- **Page 3**, in the same run. Who is in and the stacks, as on the
  Spin & Gold page: at each spot the chart is the coach's answer for the table the taps describe, at the
  stage that was tapped. The page as it is served, the swap back and its mark, rule 9's sentences on covering
  stacks against the coach, and the review as its file has it: the mistakes part for part, and the first
  one's hands against the coach for the seat it names (the button with 20bb against a hijack all-in of 8,
  early and near the money). The table view's part runs with that view turned on.
- **Two faults of page 1**, found by the preview on the server the day it went up, are put right in page 2,
  each with checks that fail on page 1's files. In a window 320 wide the rows of the stacks were wider than
  their column, and with eight or nine players, whose first seats have longer names, the table view scrolled
  sideways by a few pixels: at that width the row is now cut to the column, with every name and every kind
  of player whole. And a number over the entries typed into "Places paid" or "Players left" lifted the
  entries with it, where they stayed after the slip was put right: the entries are now what was typed for
  them, or as many as the paid places and the players left need while those are more. What was typed is
  kept beside them in the browser; a table kept by page 1 has none and is read as it was, and so is one
  that page 1 changed after page 2 had kept it (a swap back, tried with page 1's own files).
- **Random taps** (`tools/hyper_page_fuzz.js`): taps at random on everything the page offers in its three
  views, numbers typed into its fields, keys and reloads. After every tap the page is held to its rules (one
  view at a time, a table that can be one, the store holding what the window holds, a question exactly where
  more than one seat can be meant, nothing off the side), and every so often the answers on the page are
  asked again of the coach. Three runs on page 1: 840 taps, 22 tables of the table view and 38 charts of the
  quick view asked again, each the coach's, none failed. For page 2 the taps go to every view regularly, type
  numbers far too large as well, and hold the entries to what was typed: five runs, 2,200 taps, 27 tables
  and 111 charts asked again, each the coach's, none failed. One run stopped at a rule of the tool's that
  was wrong (it wanted the store to name the open view before any tap had changed anything; the page writes
  nothing until then): the rule was corrected and the same run passed. For page 3, on the page as it is
  served: three runs, 900 taps, 131 charts asked again, 86 of them solved in the page, each the coach's, none failed. For page 4: one run, 300 taps, 13 reloads, 50 charts asked again, 35 of them solved in the page, each the coach's, none failed. With the table view turned on: one run, 300 taps, 3 tables of the table view and 25 charts asked again, none failed.
- **The quick tables**: a sample asked again of the coach in the tests (`build_hyper_quick.js --check`), so
  tables that have gone stale fail.
- **The reader**: every pot is what the players put in and what the file's own total says, a hand starts
  with the chips the one before ended with, the summary's rows name what the play had; a file bent in one
  place (twelve ways) is reported each time.

### Daily Hyper or Spin & Gold

Asked on 30 December 2026: which of the two games is better for the player, for the pages, and for money, at
small buy-ins. Neither page has been measured against results, so what can be set side by side is the
structure:

| | Spin & Gold, six players | Daily Hyper |
|---|---|---|
| The fee | 7% | 8% |
| An even player gets back | 93%, every game | 92% from the start; for a stack bought late about 97 to 107% by the prize model (below) |
| Paid | a third of the players | about 15 entries in 100 (taken, not read) |
| One entry swings by (standard deviation) | 1.5 buy-ins | about 6 buy-ins |
| Entries an hour | about 30 at three or four tables | one to three (it starts once an hour) |
| Entries until the return is known within 7.5 points of a buy-in | about 400: some 14 hours of play | about 6,400: thousands of hours |
| What the page rests on | GGPoker's own table and 44 games of the player's; 220 other players counted; four reviews | two tournaments of another player; the prizes a stand-in; no count and no review yet |

- **The swing of a Daily Hyper** is by the page's ladder: 6.0 buy-ins an entry among 1,000 entries, 6.4 among
  1,300. First place is 124 buy-ins. The last six places take 44% of the pool, and an even player is among
  them once in about 170 entries; three quarters of the swing come from the first three places. Of the 150
  paid places 86 pay less than three buy-ins. Four times in ten, a hundred entries of an even player pass
  without a place among the last nine, and they give back about 47 buy-ins.
- **A stack bought late.** At the start every stack is the same and worth 0.92 buy-ins. By the prize model a
  fresh stack is worth 0.94 to 0.97 at 125/250 (24bb; with 85 to 60 entries in 100 left), 0.95 to 1.00 at
  200/400 (15bb; 70 to 45 left) and 0.97 to 1.07 at 300/600 (10bb; 60 to 31 left), for the price of one: a
  stack under the average is worth more a chip. (How many are left at those moments is not in the files,
  but for the 31 in 100 reckoned at one tournament's close: each figure is given over a range.) The model
  counts nothing for the blinds that stack is about
  to pay (2.25bb a round), so the figures are high; published ICM work has a late entry at about break-even
  after the fee. In Spin & Gold nothing gives the fee back.
- **Money an hour** is the edge times the buy-ins put in. The player's 44 games lasted six minutes on average
  from the first hand to the last (twelve of them under three), so three or four tables are about 30 games
  an hour: ten times the buy-ins of three entries an hour in a tournament, and ten times the fee. That pays
  only with an edge over the 7%, which nothing shows yet (43 games: +0.24 buy-ins a game, give or take
  0.31, one x20 game in it; by the page's numbers the play gives up 12% of a buy-in a game to the page's
  own).
- **Room for an edge**, as a judgment. Spin & Gold: little. A game is 17 hands and two places in six are
  paid. In the model the page's answers were worth more than the fee only where everybody at the table
  ignores the prizes (about 14 points of a buy-in over an even player there, 8 for the answer made for
  solid players), and the tables counted are mostly not that; the best regulars of the three-player game
  are said to make a few points. The Daily Hyper: more for each buy-in (a field of a thousand at a small
  buy-in, more hands for an edge to add up, and far from the money the antes make wide first all-ins
  right), less than any slower tournament, and none of it measured.
- **What was answered.** For the pages as they stand: Spin & Gold. For money: not known for either. The pick
  given: the hourly Daily Hyper (not the bounty one) as the game played for money, at the lowest buy-in of
  the range and entered in the last third of late registration, where a fresh stack is 10 to 17bb and the
  page's answers are solved ones; Spin & Gold beside it as the game that can be measured (400 games); a
  higher buy-in in neither before that. A judgment, not a measurement: what the player reports from either
  game is the check on it.

### Limits

- **The structure is two tournaments' word.** Places paid, the prizes and the close of registration are
  guesses until a lobby is seen. The 8-Max specials and the bounty hypers are not covered: a bounty makes
  every call looser, and the page counts none.
- **The prize model knows this hand only.** It does not know that the blinds go up or who posts the big blind
  next, and here nothing is counted for the blinds to come (the Spin & Gold page counts a measured part).
  With antes a fold costs more than the model says, so a close fold of a short stack before its big blind is
  better played; the clock shows what waiting costs.
- **Near the money the answer turns on the players**, and the page's guess about them is carried over from
  another game. Against unknown players the first all-ins of a bubble or a final table are tight (10 to 16
  hands in 100 on the button with 10bb), against a table that folds they are wide (55 to 64): both are on the
  page, and which one the tables of these tournaments are has not been counted.
- **9 to 12 big blinds first in is all-in or fold**, and the small raise starts at 13. So a seat plays more
  hands with 15bb than with 12 (the button 41 for 32 in 100), and a hand can be an all-in with 8bb, a fold
  with 12 and a raise with 15.
- **Deeper than 25 big blinds the answers are rules written by hand**, not solved, and nothing after the
  flop.
- **Quick knows one stack, and a word for who has more** (twice the stack, whatever the table has): on the
  player's 100 decisions of two tournaments the stack alone gave up 9.8% of a buy-in a tournament, with the
  word 4.6%, with each stack said 2.7%. It has tables of three to six players (two at a final table), and
  the stage buttons in place of a lobby's numbers: a real field is another size, and the play near the
  money turns on it.
- **Hands a minute** were measured with six and five players; the other table sizes are set beside them.
- **A review's players left are a reckoning**, not a record: near the bubble a play can turn on it, and the
  review marks those.
- **Nothing here has been measured against results.** An even player loses the 8% fee.
- Checked in headless Chromium on Linux only. A study aid: GGPoker forbids charts and outside help during
  play.
