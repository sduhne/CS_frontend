# Menlo Chess: the request to put it up

For the session that keeps menlo.bet (Menlo Gaming, on the owner's PC). A request with its evidence,
not an instruction: the new route and any login are the owner's word there, and "Hold" stops it.

**What the owner asked** (30 December 2026, in the session that built it): "Lets build a 4 player
chess (like in chess.com) host it in my menlo.bet/chess ; make 10 different difficulties for my to
play (its for my self)"

## What it is

Four-player chess (free-for-all, points) against three bots, ten levels. A folder of static files, like
the quick guide: no program, nothing stored on the server, no request to anybody but its own folder. A
game and the per-level record are kept in the browser (`menlo.chess.v1`, `menlo.chess.stats.v1`). The
foot says "page 1".

## The files

The folder `chess/` as of commit `0cae668c342a28889acfd301e9eed7753f491ffc` (the last that changed
it), 15 files, 271,907 bytes. sha256:

    071bed551618d1153034419de5c7bdf640cda42cd43da8bbe3ba5c1b47c8da8e  chess.css
    2f4f7b4f4f9994f3276b963b5299a86aaccb9ec39921daa134beb7e528459f60  engine.js
    6bcc598f6f684df744ee429ad42d3d0fa94191ee61b4d569f1de6b686224ada4  fonts.css
    56027070a748db90a33c074bf7b9b7f0df66dd38a8a0d3e3a951f79035f9c4a0  fonts/OFL-Barlow.txt
    3b0a5fca3d17942cde889069889dedbbbd075e9b599968c82a95f4d944e9b345  fonts/OFL-Inter.txt
    fb958c8c20a05552ac8a85d925d96028d52565792650e941a5fe96b6997aa5cb  fonts/barlow-semi-condensed-latin-700-normal.woff2
    d5f8701353c5234a9c0bcfc614701cb8f7a05a8f8c55d144b1a72b87ca33a41d  fonts/barlow-semi-condensed-latin-800-italic.woff2
    a4f4f353506e6c61f9070de26d34a872ab32aeb1b9b318303732c22941755666  fonts/barlow-semi-condensed-latin-800-normal.woff2
    8909904ab6c872eb994093482a88a28eca2cd95912d7b6fecd72103b0dc07edc  fonts/inter-latin-400-normal.woff2
    f3779f1efccc4bdcdf9c0a02ab95bf6bd092ed09c48c08cedc725889edd1d19f  fonts/inter-latin-500-normal.woff2
    f9a06e79cd3a2a20951c0f0e28f66dd0e6d3fda73911d640a2125c8fcb78f21a  fonts/inter-latin-600-normal.woff2
    6f56409fd3d64bb85f7d070bce20749db2d66b6d63cec586cc22d1c761be2491  fonts/inter-latin-700-normal.woff2
    9c32e87573acbd1247c2bff36cf300e82e3d0e80e1c8ebd5c06377fd3df7c2bf  index.html
    2e04699de234e492ad85f03321c04f84ad44e79a27f065064fe84a7c46868836  ui.js
    08ef4f09cf7e90de905c68ed9a59b6dd15d15f2e8100e7f97a3d6883fbbd8d13  worker.js

`fonts.css` and the nine files in `fonts/` are byte for byte `guide/fonts.css` and `guide/fonts/` of
branch `claude/gifted-thompson-ohocok`.

## What the server would need

New, so not a swap of an existing folder.

1. A folder for the copy, for example `/opt/menlo-chess`.
2. In the Caddyfile, inside the `menlo.bet` block and before the line that sends everything else to the
   site's program (on 30 December `https://menlo.bet/chess` answered 302 to `/admin`):

   ```
   	redir /chess /chess/ 308
   	handle_path /chess/* {
   		# a login, if the owner wants one: see 3
   		root * /opt/menlo-chess
   		encode zstd gzip
   		header Cache-Control "private, no-cache"
   		file_server
   	}
   ```

3. The login is the owner's to decide. They wrote that the page is for themself, so the suggestion is
   the same login as `/poker/` (the same `basic_auth` line). Open to anyone is also possible: the page
   holds nothing private. They have not been asked which.
4. If the site sends a Content-Security-Policy for this path, the page holds under
   `default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:`
   (it starts a Worker from `worker.js`; the favicon is a `data:` URI; no inline script or style).
   Where a worker is refused it still plays, thinking on the page.

## What was checked where it was built

Linux, Node 22, headless Chromium.

- `node tools/chess/test_rules.js`: 15,080 checks, 0 failed. The rules against a second, independent
  move maker over 24,871 positions of random games; scoring, players going out, the special moves, the
  ways a game ends; every level answers with a legal move in time.
- `node tools/chess/browser_check.js`: 114 checks, 0 failed; the check of level 10 was added after that
  run, and the quick run with it was 112 of 112. The page is served under the policy above and played
  by clicks: first visit, a move, the bots' answers, reload, take-back, hint, castling, en passant, a
  pawn become a queen, each of the four seats, level 10, resign and skip to the end, the record, a
  refused worker, rubbish in the store, 390 and 320 px wide with taps, a whole game to its end. After
  every move the pieces drawn are compared with the board held; nothing in the console; requests only
  to its own folder.
- The ten levels against each other in self-play: `tools/chess/README.md`.

**Not checked by anybody:** the page on a phone or in Safari (only Chromium was at hand), and behind
Caddy.

## For a preview

`node tools/chess/serve.js 8787 strict`, then `http://127.0.0.1:8787/chess/` at phone width.

- A first visit opens on "New game": ten levels, "You play" Red, Blue, Yellow, Green or Any, Start.
  The foot reads "page 1 · the game and your record are kept in this browser".
- Level 2, Red, Start: tap the pawn on h2 and two dots appear (h3, h4); tap h4; Blue, Yellow and Green
  answer within about two seconds; the move list shows "1. h2-h4" and three more.
- Reload: the same game is back. "Take back" returns to the start, and the line above the status ends
  "· not counted".
- A new game as Blue: Red moves first, Blue's pieces are at the bottom.
- The console is empty; the only requests are `index.html`, `chess.css?v=1`, `fonts.css`,
  `engine.js?v=1`, `ui.js?v=1`, `worker.js?v=1` (which loads `engine.js?v=1`) and the fonts.

From outside afterwards, if it is behind the login: `/chess` answers 308 to `/chess/`, and `/chess/`,
`/chess/engine.js` and `/chess/ui.js` answer 401 without it.
