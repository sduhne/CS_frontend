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

`LEVELS` in `chess/engine.js`. 1 moves at random, 2 takes what it can, 3 to 7 look one to four moves
ahead with less and less carelessness, 8 to 10 look deeper and take up to 2.5, 4 and 7 seconds a move.

## Checking it

    node tools/chess/test_rules.js            # the rules against a second move maker, scoring, endings, the bots
    node tools/chess/browser_check.js         # the page in Chromium, by clicks (needs playwright); "quick" skips the whole game
    node tools/chess/ladder.js 6 7 12         # two levels against each other
    node tools/chess/serve.js 8787 strict     # the page on this computer, under the content policy it is built for

When a file of the page changes, raise `PAGE` in `ui.js` and the `?v=` marks in `index.html`,
`ui.js` and `worker.js` together.

## Putting it up

The folder `chess/` is served as it is at `/chess/` (and `/chess` sent on to `/chess/`). It needs
nothing from the server but its own files, and holds under
`default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:`.
