# Menlo Chess

Four-player chess against three bots, ten levels. Meant for `menlo.bet/chess/`.

The page is the folder `chess/` and nothing else: static files, no server program, no call to anybody.
A game and the record of finished games are kept in the browser (`menlo.chess.v1`,
`menlo.chess.stats.v1`).

| File | What it is |
| --- | --- |
| `chess/index.html` | the page and the piece drawings |
| `chess/chess.css` | its look |
| `chess/engine.js` | the rules, the scoring and the bots; runs in the page, in the worker and in Node |
| `chess/ui.js` | the board, the player's moves, the kept game |
| `chess/worker.js` | the bots' thinking, off the page's own thread |
| `chess/fonts.css`, `chess/fonts/` | Barlow Semi Condensed and Inter, the same files the site's other pages carry (OFL) |

## The game

Free-for-all on the 14 by 14 board with the corners cut. Red, Blue, Yellow and Green move in turn and
the most points wins: 1 for a pawn, 3 a knight, 5 a bishop or a rook, 9 a queen, 1 a queen that was a
pawn, 20 for a checkmate, for a stalemate of one's own and for taking a king left in check; 5 for
checking two kings at once (1 with a queen), 20 for three (5 with a queen). A player who is out leaves
grey pieces that score nothing. A pawn becomes a queen on the eighth rank. With two players left a lead
of more than 20 can be claimed.

## The levels

`LEVELS` in `chess/engine.js`. 1 moves at random, 2 takes what it can, 3 to 9 look one to four moves
ahead (four is a full round: every player's answer) with less and less carelessness. 10 looks as far as
9 and plays the player first: in its reckoning the player's standing weighs more than the other bots'
(`focus`; the page tells the bots which seat is the player's).

How they were set: `ladder.js` holds two levels against each other, two seats each. Each of 1 to 9 was
held against the next that way, 16 to 24 games a pair, and came out below it, clearly up to 6 and by
a small margin from 6 to 9. Looking deeper than a full round did not come out stronger (depth 5 against
depth 4 over 16 games, and four times the thinking time over 24), so no level rests on it. For 10 the
measure was the game as the page plays it: a level 9 in one seat against three bots finished 2.58th on
average against level 9 and 3.00th against level 10 (24 games each).

## Checking it

    node tools/chess/test_rules.js            # the rules against a second move maker, scoring, endings, the bots
    node tools/chess/browser_check.js         # the page in Chromium, by clicks (needs playwright); "quick" skips the whole game
    node tools/chess/ladder.js 6 7 12         # two levels against each other
    node tools/chess/serve.js 8787 strict     # the page on this computer, under the content policy it is built for

When a file of the page changes, raise `PAGE` in `ui.js` and the `?v=` marks in `index.html`,
`ui.js` and `worker.js` together.

## Putting it up

**Live at `https://menlo.bet/chess/` since 30 December 2026, 14:05 UTC**: page 1, the folder `chess/`
of commit 0cae668, open (no login), put up by the Menlo Gaming session on the owner's word there. That
session reports the copy in `/opt/menlo-chess`, a `redir /chess /chess/ 308` and a `handle_path
/chess/*` file server in the Caddyfile, and three headers: `Cache-Control: private, no-cache`,
`X-Robots-Tag: noindex, nofollow` and the Content-Security-Policy below, which the server now enforces.
Checked from outside the same day, from where the page was built: `/chess` answers 308 to `/chess/`,
the page 200 with those headers, and all 15 files byte for byte those of the commit. Not checked by
anybody: a real phone, Safari.

An update goes the same way: the commit, the sha256 of every file in `chess/`, what changed and what to
look at, sent to that session. Who may open the page, and anything outside `/chess/`, is the owner's
word there.

`GO_LIVE.md` is the request to the session that keeps menlo.bet: the files and their sha256, what the
server would need, what was checked, and what to look at in a preview.

The folder `chess/` is served as it is at `/chess/` (and `/chess` sent on to `/chess/`). It needs
nothing from the server but its own files, and holds under
`default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:`.
