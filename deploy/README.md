# Menlo Coach on your own site

The table app can run on a server and be opened from any device at an address
such as `https://menlo.bet/coach/`. It is the same program with the same
answers; what differs is listed at the end.

## What it needs

- A server you control with Python 3.10 or newer (`python3 --version`) and a
  web server in front on the same machine. The files here are for Caddy and
  systemd.
- **A login in front of it.** The coach has none. It keeps one table per
  mode, for one user, so whoever can open the address can see and change
  your tables.

## Steps (as root on the server)

1. The program:

   ```bash
   git clone --depth 1 -b claude/gifted-thompson-ohocok https://github.com/sduhne/CS_frontend /opt/menlo-coach
   cd /opt/menlo-coach && python3 -m unittest tests.test_app_server tests.test_app_package    # about 15 seconds
   ```

2. The service: copy `deploy/menlo-coach.service` to
   `/etc/systemd/system/`, set `--public-url` to the address people will
   type (and the port, if 8765 is taken), then

   ```bash
   systemctl daemon-reload && systemctl enable --now menlo-coach
   systemctl status menlo-coach --no-pager | head -5
   curl -s -H "Host: menlo.bet" http://127.0.0.1:8765/api/ping      # {"app": "menlo-coach", ...}
   ```

3. The web server: put the lines of `deploy/Caddyfile.snippet` inside the
   site's block, choose the login (the site's own, or a password of its
   own), then `caddy validate --config /etc/caddy/Caddyfile` and
   `systemctl reload caddy`. Validate first: a mistake here stops the whole
   site from reloading.

4. Check from outside: `https://menlo.bet/coach/` asks for the login, shows
   the first-run form, and after Start, `N`, two cards, the coach answers.
   Without the login it must answer 401 or send you to the login page:

   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://menlo.bet/coach/api/view     # 401 (or 302), never 200
   ```

To update: `cd /opt/menlo-coach && git pull && systemctl restart menlo-coach`.
To remove: `systemctl disable --now menlo-coach`, take the lines out of the
Caddyfile, reload Caddy. The tables stay in `/var/lib/menlo-coach` until
that folder is deleted.

## How it is built for this

- The page asks the program at addresses beside itself (`api/view`, not
  `/api/view`), so it works under any path. The web server must send
  `/coach` to `/coach/` and strip the prefix (`handle_path` does).
- `--public-url` names the address people type. The program then also
  answers requests that arrive under that name, and takes changes only from
  pages of that address: a page of another site cannot change the table. It
  still listens on 127.0.0.1 only, and with this option it never moves to
  another port.
- `tests.test_app_server.BehindAWebServer` checks those rules. A browser run
  behind a small stand-in web server (first-run form, a hand, the coach's
  answer, a reload, the refusals) was done on Linux; nothing has been run
  behind Caddy itself.

## What is the same, and what is not

| | On your computer | On the site |
|---|---|---|
| The answers, the modes, the keys | the same program | the same program |
| Where the tables are kept | your computer | the server: open the address on a phone and the table is there |
| Speed of an answer | a tenth to half a second | the server's processor decides; add the time of one request for every key |
| Who can use it | whoever is at the computer | whoever has the login; one table per mode, shared |
| Two devices at once | (one page) | both see the same table; a change made on a stale page is refused and the page reloads |
| Starting it | the .bat file or the .exe | always on; nothing to start |

The tables on your computer do not move by themselves: copy
`tournament/app/*.json` into `/var/lib/menlo-coach/` (and restart the
service) to take them along.

It is for study and play money, like the program on the computer: the
notice on the page says so and stays.


## The quick guide: a folder of files

The quick guide is not a program. `guide/` holds a page and its tables;
the web server hands them out as they are, and the page keeps the user's
choices in their own browser. Nothing is stored on the server. That holds
for the games the six-player page records from page 11 on as well: they
stay in the browser that recorded them until the user downloads the file.

**On menlo.bet it is live at `https://menlo.bet/poker/`**, behind a user
name and password of its own (since 20 November 2026, set up from the Menlo
Gaming session on the owner's PC). The folder on the server is
`/opt/menlo-guide`; it is a copy, not a checkout. The copy there is commit
b9e7fba (page 17 of the Spin & Gold page and page 3 of the Daily Hyper
page, `hyper.html`: Quick asks who is in the pot and the stacks, and the
Table view is not served; since 30 December 2026, 20:06 UTC); the one
before it (commit a24960d: page 16 and page 2 of the Daily Hyper page;
live from 29 December 2026, 22:26 UTC) is kept beside it as
`/opt/menlo-guide.old_20261230_200600` for a swap back. Earlier copies
were kept the same way: the one with page 1 of the Daily Hyper page
(commit 7eb5e2a: page 16 of the Spin & Gold page, with a row at its top
that leads to the Daily Hyper page for GGPoker's Daily Hyper tournaments,
which was new with it; live from 29 December 2026, 20:46 UTC) as
`/opt/menlo-guide.old_20261229_222605`, page 15 (commit 979b0c3:
page 14 with its words put right, so that a line of hands for the call of
an all-in names its seat; live from 29 December 2026, 02:11 UTC) as
`/opt/menlo-guide.old_20261229_204623`, page 14 (commit 505b9c5: a third view, the
rules tab, with eight short rules read off the page's own tables and what
the reviews of the owner's games found; live from 29 December 2026, 01:25
UTC) as `/opt/menlo-guide.old_20261229_021111`, page 13 (commit 6d23603:
a second view, the quick tab, which reads push or fold off tables that
come with the page; the wheel sets the starting stacks; the blinds to come
are counted for a short stack first in; live from 28 December 2026, 22:51
UTC) as `/opt/menlo-guide.old_20261229_012531`, page 12 (commit
f2f9e3b: the page asks who moved all-in, raised or called, a player taken
off leaves the button where it is, and the blinds clock goes by the pace
of real games; live from 28 December 2026, 13:18 UTC) as
`/opt/menlo-guide.old_20261228_225116`, page 11 (commit 5a7998b: a game can be recorded,
and the blinds are read off the stacks and put up with a button; live from
28 December 2026, 01:45 UTC) as `/opt/menlo-guide.old_20261228_131757`,
page 10 (commit 4233171: a player of whom nothing
is known is taken to ignore the prizes three times in ten, where page 9
took one in two; live from 27 December 2026, 13:40 UTC) as
`/opt/menlo-guide.old_20261228_014531`, page 9 (commit fc691e3: the six-player page with
the kinds of player Unknown, Solid and For chips; live from 26 December
2026, 22:25 UTC) as `/opt/menlo-guide.old_20261227_134042`, page 8 (commit
0b21d89: the page for Spin & Gold with six players as `index.html`, the
earlier guide as `classic.html`; live from 26 December 2026, 18:51 UTC) as
`/opt/menlo-guide.old_20261226_222533`,
page 7 (commit f1500e3: the Spin & Go game beside the tournament, tables v3
and spin tables v1; live from 25 November 2026)
as `/opt/menlo-guide.old_20261226_185104`, page 6 (commit 6676241) as
`/opt/menlo-guide.old_20261125_130314`, page 5 (commit 6faa24e) as
`/opt/menlo-guide.old_20261123_214854` and page 3 (commit 158b83c) as
`/opt/menlo-guide.old_20261123_161351`. The foot of the page names the
page's number and the tables' versions, which tells the copies apart. The guide was taken down on
7 December 2026 and put back on 26 December, both on the owner's word. Since that day one login opens
it, the owner's own; a login is one more line in the `basic_auth` block.

To set it up again, or somewhere else:

1. Copy `guide/` to a folder the web server can read, all of it. Up to
   page 7 that was 15 files (`index.html`, `guide.css`, `guide.js`,
   `fonts.css`, `fonts/`, `data.js`, `spin.js`). From page 8 it is 22:
   `index.html` is the page for Spin & Gold with six players, with its
   six files in `six/` (`six.js`, `six.css`, `engine.js`, `coach.js`,
   `eq.js`, `three.js`), and the earlier guide is `classic.html`. From
   page 11 it is 23: `six/record.js`, the record of a game, is new.
   Page 13 added `six/quick.js` (24) and page 14 `six/review.js` (25).
   With page 16 it is 33: `hyper.html`, the page for GGPoker's Daily
   Hyper tournaments, and its seven files in `hyper/` (`hyper.js`,
   `hyper.css`, `coach.js`, `prize.js`, `deck.js`, `quick.js`,
   `review.js`). That page also reads `six/six.css`, `six/engine.js`,
   `six/coach.js`, `six/eq.js` and `six/three.js`, so the two pages go
   up together. With page 17 it is 34: `six/spot.js`, the spot both
   pages' Quick asks about, which the Daily Hyper page reads too.
2. Put the second block of `deploy/Caddyfile.snippet` inside the site's
   block, with the hash from `caddy hash-password`, then
   `caddy validate --config /etc/caddy/Caddyfile` and `systemctl reload caddy`.
3. Check from outside. Without the login every address must refuse:

   ```bash
   curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" https://menlo.bet/poker          # 308 https://menlo.bet/poker/
   curl -s -o /dev/null -w "%{http_code}\n" https://menlo.bet/poker/                        # 401
   curl -s -o /dev/null -w "%{http_code}\n" https://menlo.bet/poker/data.js                 # 401
   curl -s -o /dev/null -w "%{http_code} %{size_download}\n" -u NAME https://menlo.bet/poker/data.js   # 200 and the size of the file
   ```

To update: copy the folder again over `/opt/menlo-guide` (all of it: the
tables and the script belong together, and `index.html` names them with
their numbers, `data.js?v=3` and `guide.js?v=7` in page 7, and the script
asks for `spin.js?v=1`, so a browser fetches the new ones). The tables are
two files: `data.js`, 7.3 MB, and `spin.js`, 3.2 MB, fetched only when
Spin & Go is chosen; with `encode` the web server sends them compressed,
about 0.9 MB and 0.5 MB. The live site answers with
`Cache-Control: private, no-cache`: the browser keeps its copy and asks
each time whether it is still the current one, so an update shows at once.

What was checked: before going live, behind a throwaway Caddy with a test
login (every file 200, `data.js` identical after compression, 401 without
the login); on the live site from outside, the first three lines above.
Page 2 was opened from a local server in Chromium on the owner's Windows PC
before the swap (the foot, both reset buttons, the map of eight seats, no
errors in the console). Pages 3, 5, 6 and 7 were fetched from the live site
with a login, from outside, each after its swap: all files (14, and 15 from
page 7) are byte for byte those of the commit (158b83c, then 6faa24e, then
6676241, then f1500e3), a wrong password and no login are refused (the
page, `guide.js`, `data.js` and `spin.js`), and `/poker` redirects;
`data.js` and `spin.js` come compressed, with `Cache-Control: private,
no-cache`. Before the swap to page 6 the same files were opened from a
local preview at desktop and phone width (the foot says "page 6 · tables
v3", the Blinds row is there, no errors in the console). Page 7 was opened
behind the real login, from outside, in headless Chromium on Linux: the
foot says "page 7 · tables v3 · spin tables v1", choosing Spin & Go loads
`spin.js`, a tournament answer and a spin answer are the engine's, and the
console shows no errors. It was not opened on a phone or on Windows: that
check is the owner's.

Page 8 was not fetched from outside with a login: since 26 December the
only login is the owner's own, which no session uses. Instead the Menlo
Gaming session compared the sha256 of all 22 files on the server with the
commit's, on the staged folder before the swap and on the live folder after
it (22 of 22; `classic.html` is byte for byte page 7's `index.html`), and
opened the new files in a local preview at phone width before the swap (no
error in the console, the page asks only for its own files, answers a hand,
the foot says "page 8" and its link opens `classic.html`). From outside,
after the swap: `/poker` redirects, and without a login or with a wrong one
the page, the six files of `six/`, `classic.html`, `guide.js`, `data.js`
and `spin.js` all answer 401. Not checked by anybody but the owner: the
page signed in on the live address, and on a phone.

Page 9 went up the same way (five files changed: `index.html`,
`six/six.js`, `six/six.css`, `six/engine.js`, `six/coach.js`): 22 of 22
files by sha256 on the staged folder and on the live one, and in the local
preview at phone width no error in the console, the foot "page 9", page
8's saved choices taken over once (its Standard players as Unknown, page
8's own entry left as it was), a tap on a kind counted by the answer, the
line "Against solid players" under the answer, the drill's "Against" and
`classic.html`. From outside, after the swap: `/poker` redirects and the
page and its files answer 401 without a login. Page 9 keeps its choices in
the browser under a name of its own (`menlo.six.v2`), so a swap back to
page 8 and forward again does not disturb them. Not checked by anybody but
the owner: the page signed in on the live address, and on a phone.

Page 10 went up on 27 December 2026 at 13:40:42 UTC, on the owner's word in
the Menlo Gaming session, as the live page 9 folder (checked first against
fc691e3: 22 of 22) with three files replaced from commit 4233171:
`index.html`, `six/coach.js` and `six/six.js`. That session reports 22 of 22
files by sha256 on the live folder, and from a local preview at phone width
before the swap: no error in the console, the page asks only for its own
files with the `?v=10` marks, the foot "page 10", the choices saved under
page 9 kept (`menlo.six.v2`, the same name), the help text with "seven
times in ten", and the sample spot (x4, three players with 10bb each,
nobody in) at 32% of hands all-in from the small blind and 5% from the
button, as worked out here; `classic.html` opens with its foot "page 7 ·
tables v3". From outside, after the swap (from that session and from this
repository's): `/poker` redirects, and the page, `six/six.js`,
`six/coach.js`, `six/engine.js` and `classic.html` answer 401 without a
login. Not checked by anybody but the owner: the page signed in on the live
address, and on a phone. The owner reported the same day that the live page
shows "page 10" (on which device was not said; nothing else about it was
reported). A swap back to page 9 is the two folders moved, on the owner's
word.

Page 11 (commit 5a7998b: a game can be recorded, and the blinds are read off
the stacks and put up with a button) went up on 28 December 2026 at 01:45:31
UTC, on the owner's word in the Menlo Gaming session (which quotes it: "Go
live"). It had been asked for there on 27 December. Against page 10 four
files change (`index.html`, `six/six.js`, `six/six.css`, `six/coach.js`) and
one is new (`six/record.js`), 23 files in all. The server needs nothing
else: no program, no storage, no new header, and nothing in Caddy was
changed (the login is as it was). The page asks only for its own files,
with the `?v=11` marks.

Before the swap that session reports, on 27 December: 23 of 23 files by
sha256 against the list sent; the folder put beside the live one at 21:22
UTC, the live page untouched; and from a local preview at phone width: no
message in the console, requests only for the page's own files, the foot
"page 11", the table saved under page 10 kept, "10/20 level 1" after Reset,
10bb each and "15/30 level 2" after Blinds up and 15bb again after the
minus, a game recorded from "Record a game" to its place and listed in the
card; `classic.html` opens as before. It did not tap "Download the file" or
"Copy it".

After the swap it reports: 23 of 23 files by sha256 on the live folder,
read back at 01:46 UTC, and `const PAGE = 11` in it; and without a login,
from outside: `/poker` redirects, and the page, the seven files of `six/`,
`classic.html`, `guide.js` and `data.js` answer 401 (on the server itself
the same, where `six/eq.js`, `six/three.js` and `guide.js` were not asked),
and a wrong login is refused. From this repository's session at 01:48 UTC:
the same redirect, and 401 for the page, `six/six.js`, `six/record.js`,
`six/coach.js`, `six/engine.js`, `six/six.css`, `classic.html` and
`data.js`. A 401 says that the login is asked for, not which page is behind
it: that the page served is page 11 rests on the hashes. Not checked by
anybody but the owner: the page signed in on the live address, and on a
phone. The owner reported the same day that the live page shows "page 11"
and sent the file of two games recorded with it, taken with "Download the
file" (on which device was not said): the file was whole, and its answers
are the coach's when asked again. A swap back to page 10 is the two folders
moved, on the owner's word; the games a browser has recorded stay in that
browser, under names page 10 does not touch. That session counts nine older
copies beside the live folder (seven are named above) and removes none
without the owner's word.

Two small things that session noticed, for the next page (neither holds
this one back). The list of recorded games writes the day in the browser's
language ("27 dic, 15:19") on a page that is otherwise in English (`dayTime`
in `six/six.js`). And a game's id read back from the browser's store goes
into two attributes as it is (`data-rec="open:..."` and `data-gnote`), where
the record's own check asks only that it is text; only this page writes
those ids.

Page 12 (commit f2f9e3b) went up on 28 December 2026 at 13:17:57 UTC, on
the owner's word in the Menlo Gaming session ("Go live"). It had been asked
for there the same day, with the hashes of its 23 files; the last
paragraph below has the swap. What it changes: the page asks who moved all-in, raised or called where page
11 answered its own guess (the seat before the player's); a player taken off
the table leaves the button with the player who has it; the blinds clock
counts the hands of a level by the pace of the owner's own games; and the
two small things above are done (the day reads "27 Dec, 15:19" in every
browser, and a game's id is escaped wherever it goes into an attribute).
Against page 11 five files change (`index.html`, `six/six.js`,
`six/six.css`, `six/coach.js`, `six/record.js`) and none is new. The server
needs nothing else; the page asks only for its own files, with the `?v=12`
marks. The browser's store keeps its names: page 12 reads what page 11 kept,
and page 11's `record.js` reads a game recorded by page 12 as sound (tried
in Node with both files), so a swap back loses no game. Checked here in
headless Chromium on Linux only: 390 checks through the page's buttons,
random taps while games are recorded, 33 unit tests.

A first commit of page 12 (705aa4c) was put to that session earlier the
same day. It compared the 23 hashes, read the whole change, staged the
folder beside the live one (06:10 UTC) and tried the page in a preview at
phone width before asking the owner. There it found a flaw: with an all-in
said to be the first seat's and the user in the big blind, the x on the
small blind's row made the page answer "against a button all-in" with no
question. The page had kept the seats as said because there were as many
as before, though the player had moved behind the user. This session asked
for the swap to be held; the owner had not answered yet, and 705aa4c was
never served. f2f9e3b differs from it in one file (`six/six.js`): the seats
stay said only where they are the same seats, and twelve checks take a
player off while a line is on the page.

By that session's word f2f9e3b was fetched fresh, its 23 hashes compared,
the change read, and its own case tried again in a preview (the page now
asks "Who moved all-in?" and answers once it is told; a seat that is still
before the user stays said). It was staged beside the live folder on 28
December 2026 between 06:45:26 and 06:45:42 UTC
(`/opt/menlo-guide.new_f2f9e3b`), and the staged folder of 705aa4c was
removed. The owner was asked then.
The second case was tried there afterwards, in a preview of the same file:
second to act against an all-in (nothing asked, nothing said), the x on the
cutoff's row, then the seat to the big blind: the page asks, with four
seats. (With the x on the button's row the order turns by one, the user is
first to act and the line goes back to "nobody in": that variant does not
show the fix.)

The swap, as that session reported it: its script built and checked the
staged folder once more and then swapped. Read back on the live folder at
13:20:28 UTC: `const PAGE = 12`, 23 files, 23 of 23 hashes equal to the
list for f2f9e3b, and against page 11 exactly the five files changed. Page
11 is kept as `/opt/menlo-guide.old_20261228_131757` (23 files); a swap
back is the two folders renamed. From outside, signed out, at 13:18:07
UTC: 308 for `/poker`; 401 for `/poker/`, for the page's files with their
`?v=12` marks, for `eq.js` and `three.js`, for `classic.html` with its
files, and for a wrong login; 200 for the site's front page. Caddy was not
changed. No staged folder is left, and 705aa4c was never served. This
session saw the 308 and the 401 from outside at 13:21 UTC, which is all it
can see without the login. Not checked by anybody: the page signed in on
the live address or on a phone, which is the owner's to do, and a swap
back to page 11 with a game of page 12 in the store (page 11's `record.js`
read such a game in Node, no more).

Page 13 was asked for in the Menlo Gaming session on 28 December 2026, in
three steps. Its first commit (aadce54: the wheel sets the starting stacks,
the drill's "Spots", the blinds to come counted for a short stack first in,
with seven tenths of them against players of unknown kind) was staged by
that session as `/opt/menlo-guide.new_aadce54`. Within the hour this
session asked for a hold: whole games at tables where half the players call
for chips had come back against the seven tenths. By that session's word
the folder stayed staged and aadce54 was never served.

The page that replaces it came in two commits the same evening. 52508f3
("Page 13: the quick tab ...") was sent with the sha256 of its 24 files and
held within minutes, before anything was staged: the numbers in the quick
tab's table of widths were left-aligned, and in a wide window the table sat
below the chart, out of sight. That session went on with its preview of
52508f3 meanwhile and reported: all 24 names and hashes equal to the list
from a fresh clone, the whole change against aadce54 read, the five cases
sent with the request passing at phone width, the quick tab drawn in 1,440
states through its own buttons with nothing amiss, a game being recorded
untouched by the quick tab, and page 12's files reading this page's store
without loss. It named three small things, none of them blocking: the
names' column of the table of widths had no width of its own (a table of
fixed layout takes its columns from the first row), so "UTG" was cut at 320
wide; an amount under half a thousandth of a big blind still read "loses
0.00bb"; and at 320 wide the five seats of "Who moved all-in?" broke into
two rows. The commit after it, 6d23603 ("Quick tab: the table of widths
..."), corrects all five in two files (`six/six.js`, `six/six.css`) and is
the one that was asked for and went up. It is still page 13 (`const PAGE = 13`, `?v=13` marks) and has
24 files: against page 12 four are changed (`index.html`, `six/six.js`,
`six/coach.js`, `six/six.css`) and one is new (`six/quick.js`, the quick
tab's tables, loaded by `index.html` before `six/six.js`). The server needs
nothing new: the files are static and the page asks for nothing beside
them. In the browser's store it adds one name (`menlo.six.quick.v1`), which
no earlier page reads; a swap back to page 12 loses nothing.

How a page goes up changed that day, by that session's report: the owner
told it to put up what sessions ask for without a separate word each time,
once its own checks pass (the hashes of every file, the change read, the
page tried in a preview); "Hold" in a message stops a request before the
swap. Still the owner's own word there: logins and passwords, taking the
guide down, the landing page's Poker button, and removing the kept old
copies. So a request from this session is sent only for a commit that has
passed every check here and is meant to go live.

The swap of page 13, as that session reported it. 6d23603 was fetched
fresh (the branch's tip, its parent 52508f3): all 24 names and hashes equal
to the list; against the live page 12 four files changed and one new, 19
the same. The change against 52508f3 was read whole (two files). In a
preview of the commit's files: at 320 wide the five seats of "Who moved
all-in?" in one row, the names' column of the table of widths 34px with
"UTG" whole, "100" in the first column of numbers uncut, each number within
a pixel of the middle of its cell; at 1280 wide the table of widths in the
left column, a tap on a number changing the chart beside it; T6o on the
button of 4, 4.6 and 6.4bb among solid players reading "loses less than
0.001bb"; and the quick tab once more in 1,440 states at 375 wide, with the
plays it had on 52508f3. It went up on 28 December 2026 at 22:51 UTC, under
the owner's standing word and with no separate one. Read back on the live
folder a minute later: `const PAGE = 13`, 24 files, 24 of 24 hashes equal
to the list for 6d23603. Page 12 is kept as
`/opt/menlo-guide.old_20261228_225116` (23 files, 23 of 23 against the list
for f2f9e3b); a swap back is the two folders renamed. The staged folder of
aadce54 was removed, and 52508f3 was never on the server. From outside,
signed out: 308 for `/poker`; 401 for `/poker/`, for the page's files with
their `?v=13` marks (`six/quick.js` among them), for `eq.js` and
`three.js`, for `classic.html` with its files, and for a wrong login; 200
for the site's front page. Caddy was not changed. This session saw the 308
and the 401 (for the page and for `six/quick.js`) from outside at 22:52
UTC, which is all it can see without the login. Not checked by anybody:
the page signed in on the live address or on a phone, which is the owner's
to do.

Page 14 was asked for in the Menlo Gaming session on 29 December 2026 at
01:09 UTC: commit 505b9c5 ("Page 14: the rules tab ..."), with the sha256 of
its 25 files. Against page 13 three files are changed (`index.html`,
`six/six.js`, `six/six.css`) and one is new: `six/review.js`, what the
reviews of the owner's games found, in words, which the page's third tab
shows under its rules; `index.html` loads it between `six/quick.js` and
`six/six.js`. The `?v=` marks are 14. The server needs nothing new: the
files are static and the page asks for nothing beside them. The page
changes no answer. In the browser's store it adds one word (`rules`) to
what the quick tab keeps under `menlo.six.quick.v1`; page 13 does not read
it, so a swap back opens on the table view and loses nothing (tried here:
page 13's own files on a store with that word, and page 14 on what page 13
then leaves). Checked here before the request: the page through its own
buttons on the folder and on the one-file build (700 checks each, 68 of
them the rules tab's), random taps with the rules tab among them (four
runs, two with two windows and two on the one-file build), and the tests.
Under the owner's standing word the request was the go-ahead.

The swap of page 14, as that session reported it. 505b9c5 was fetched
fresh (the branch's tip then, its parent 61adbb0; the tip moved on to a
commit of notes before the swap, with the same folder `guide/`): 25
regular files, all 25 names and hashes equal to the list; against the live
page 13 three files changed and one new. The change against 6d23603 was
read whole and the four files gone through: no call to the network, the
same five names in the browser's store, `six/review.js` data alone with no
number of four digits or more. In a preview of the commit's files the
eight cases sent with the request passed: the table view first, with three
tabs and "page 14" at the foot; at 375 wide the eight and the five lines
in short with nothing cut, no scrolling sideways, and the bar's buttons
out of sight; a line of the short list bringing its rule under the bar and
a mistake's button its rule, with nothing written to the store; rule 2's
five lines (9, 11, 16, 23 and 45 hands in 100) and the button's line
opening the quick tab at that spot, from the top and with no cards; at
1280 wide the rules on the left and the mistakes on the right, with no
list in short; at 320 wide three tabs in one row and nothing cut; the keys
doing nothing in the rules tab, and a reload coming back to it; a game
being recorded left as it was through all of that, finished afterwards and
kept. Of its own: each of the 18 lines of hands tapped, the quick tab
opening at that spot with the same hands and the same share; the quick tab
in 1,680 states on page 14 and on page 13's files, every answer the same,
and six spots of the table view the same on both; page 13's files on what
page 14 keeps (the rules tab on, a game kept by page 14): the table view,
two tabs, the kept games byte for byte the same, and page 14 reading what
page 13 then wrote. It went up on 29 December 2026 at 01:25 UTC, under the
owner's standing word and with no separate one. Read back on the live
folder a minute later: `const PAGE = 14`, 25 files, 25 of 25 hashes equal
to the list for 505b9c5. Page 13 is kept as
`/opt/menlo-guide.old_20261229_012531` (24 files, 24 of 24 against the list
for 6d23603); a swap back is the two folders renamed. From outside, signed
out: 308 for `/poker`; 401 for `/poker/`, for the page's files with their
`?v=14` marks (`six/review.js` among them), for `eq.js` and `three.js`, for
`classic.html` with its files, and for a wrong login; 200 for the site's
front page. Caddy was not changed. This session saw the 308 and the 401
(for the page, `six/six.js`, `six/review.js` and `classic.html`) from
outside at 01:28 UTC, which is all it can see without the login. Not
checked by anybody: the page signed in on the live address or on a phone,
which is the owner's to do; that session tapped neither "Download the
file" nor "Copy it". With its report it made two remarks on the tab's
words, neither of which held the page back: rule 5's "22 times in 44"
after "your 44 games" reads as 22 of the games, where the 44 are the
all-ins that went in over a raise; and the first mistake's "77+ and AJ+
against an early all-in" is the big blind's line, where the button's own
line in the same tab is 99+ and AQ+.

Page 15 was asked for in the Menlo Gaming session on 29 December 2026 at
02:01 UTC: commit 979b0c3 ("Page 15: a line of hands for a call names its
seat; rule 5 says what its 44 counts"), with the sha256 of its 25 files. It
is the answer to those two remarks, and words alone. Held against the
coach, the first was more than a matter of words: from HJ, CO or the
button, 77 or AJo called against a first-seat all-in with 10bb gives up
0.5 to 0.8bb of prize money, so the line had to say that it is the big
blind's. Against page 14 three files are changed and none is new:
`index.html` (the seven `?v=` marks, now 15), `six/six.js` (the page's
number and three sentences) and `six/review.js` (three sentences). The
coach, the solver, the tables and the styles are page 14's byte for byte,
no answer changes, and the page keeps in the browser what page 14 keeps:
a swap back shows page 14's words and loses nothing. Checked here before
the request: the page through its own buttons on the folder and on the
one-file build (701 checks each: one new, which holds the calls of a
first-seat all-in by seat to the coach and fails on a line of the mistakes
that has the big blind's hands without the seat, and two made stricter),
the tests, and random taps (two runs, one on the one-file build with two
windows). Under the owner's standing word the request was the go-ahead.

The swap of page 15, as that session reported it. 979b0c3 was fetched
fresh (the branch's tip then; the tip moved on to a commit of notes before
the swap, with the same folder `guide/`): all 25 names and hashes equal to
the list, and against the live page 14 exactly three files different. The
change was read whole: 18 lines in and 16 out, words and the seven `?v=`
marks, no path of the code; no new address, and the same five names in the
browser's store. In a preview of the commit's files: the page opening on
the rules tab from the store page 14 left, and on the table view with
three tabs and "page 15" at the foot from no store; the six sentences as
they were sent with the request (the first mistake's short line and its
"Do this", the second mistake's "(22 of 44 all-ins)", rule 3's lead, rule
5's sentence, and the quick tab's third rule of thumb, one of seven); the
first mistake's short line uncut at 375 and at 320 wide, with no scrolling
sideways; rule 3's fourth line opening the quick tab at its spot (x4,
Unknown, six players, the button, 10bb, a first-seat all-in: "Call 99+,
AQs+, AQo+"); all 18 lines of hands with the seat, the hands and the share
page 14 has. The quick tab in 1,680 states and six spots of the table view
gave the same text on both pages, and the table of widths is the same; of
the seven rules of thumb only the third differs. Page 14's files on what
page 15 leaves in the store: read as left, nothing new written. It went up
on 29 December 2026 at 02:11 UTC, under the owner's standing word and with
no separate one. Read back on the live folder half a minute later: `const
PAGE = 15`, 25 files, 25 of 25 hashes equal to the list for 979b0c3 (the
three changed files as sent, the other 22 page 14's byte for byte). Page
14 is kept as `/opt/menlo-guide.old_20261229_021111` (25 files, 25 of 25
against the list for 505b9c5); a swap back is the two folders renamed. By
that session's count thirteen old copies are kept in all. From outside,
signed out: 308 for `/poker`; 401 for `/poker/`, for the page's files with
their `?v=15` marks, for `eq.js` and `three.js`, for `classic.html` with
its files, and for a wrong login; 200 for the site's front page. Caddy was
not changed. This session saw the 308 and the 401 (for the page,
`six/six.js`, `six/review.js` and `classic.html`) from outside at 02:14
UTC, which is all it can see without the login. Not checked by anybody:
the page signed in on the live address or on a phone, which is the owner's
to do.

With its report that session made one remark on the words, which held
nothing back: "99+ or AQ+ elsewhere" (the first mistake) and "in any other
seat" (the quick tab's third rule of thumb) are a touch tight for the
small blind, which by the page's own tables calls a first-seat all-in with
88+, AJs+ and AQo+ with 10bb and with TT+, AQs+ and AKo with 15bb. HJ, CO
and the button are exactly the words', and rule 3's lead is exact. Held
against the coach here, the small blind's 88 and AJs with 10bb are calls
by about 0.3bb of prize money each. No page was made for it: the words err
toward folding, in one seat, by two hands, and the next page is to name
the small blind's hands apart.

Page 16 and the Daily Hyper page were asked for together on 29 December
2026 at 20:22 UTC: commit 7eb5e2a, 33 files (page 15's 25, of which
`index.html`, `six/six.js`, `six/six.css` and `six/engine.js` changed, and
eight new: `hyper.html` and `hyper/`), with the sha256 of each, what was
checked here and nine cases for a preview. Checked here on that folder:
the Spin & Gold page through its own buttons (707 checks; its one-file
build 704) and by 453 random taps; the Daily Hyper page through its own
buttons (187 checks; one-file build 183) and by 840 random taps in three
runs; both pages through a local web server with their `?v=` marks, every
file answered and the row at the top followed from one page to the other
and back; 36 random tables of two to six players asked of page 15's
`engine.js` and of the new one, with the same plays and the same numbers
to the last digit. Asked of that session in particular: the link to
`index.html` on the server's own address, which Caddy has not served
before, and that `/poker/hyper.html` and `/poker/hyper/hyper.js` refuse
without the login. No Caddy change is expected: the new files are in the
same folder.

It went up on 29 December 2026 at 20:46:23 UTC, by that session's report,
under the owner's standing word and with no separate one. What that
session did first: a fresh clone of 7eb5e2a with all 33 names, sizes and
hashes equal to the list (against page 15: 21 the same, 4 changed, 8 new,
none gone); the change to the four files read whole and the eight new
files scanned (no address but the SVG namespace, no request to anywhere,
only the two names `menlo.hyper.v1` and `menlo.hyper.quick.v1` kept); the
nine cases in a preview of the commit's files, each with the numbers that
were sent; 40 table spots and 1,680 states of the quick tab with the same
answers on pages 15 and 16; the card of recorded games the same on both
pages at 375 and 320 wide; page 15's files on what page 16 and the new
page leave in the browser. The link to `index.html` it could not tap
signed in; instead the server's own Caddy (2.6.2), run for a few seconds
as a plain file server on the staged folder on a local port, answered
`/index.html` and `/hyper.html` with 200 and no redirect, and `/hyper/`
with 404. Read back on `/opt/menlo-guide` a minute after the swap: `const
PAGE = 16` in `six/six.js`, `const PAGE = 1` in `hyper/hyper.js`, 33
files, 33 of 33 hashes equal to the list. Page 15 is kept as
`/opt/menlo-guide.old_20261229_204623` (25 files, 25 of 25 against the
list for 979b0c3); a swap back is the two folders renamed. By that
session's count fourteen old copies are kept in all. From outside, signed
out: 308 for `/poker`; 401 for `/poker/`, `index.html`, `hyper.html`, the
six page's files with `?v=16`, the new page's seven with `?v=1`,
`/poker/hyper/`, `classic.html` with its files, and for a wrong login.
Caddy was not changed. This session saw the 308 and the 401 (for
`hyper.html`, `hyper/hyper.js`, `hyper/quick.js`, `index.html`,
`six/six.js`, `six/engine.js` and `classic.html`) from outside at 20:52
UTC. Not checked by anybody: either page signed in on the live address or
on a phone, which is the owner's to do.

That session found two things in the new page, neither held back: in a
window 320 wide the table view scrolls sideways by a few pixels with
eight or nine players (the rows of the stacks are 301 wide in a column of
262; at 340 it holds, and with six players the row is 283 wide without
moving the page, on the Spin & Gold page too and on page 15 before it);
and a number over the entries typed into "Places paid" lifts "Entries"
with it, where it stays after a sensible number is typed again.

Page 2 of the Daily Hyper page, which puts both right, was asked for on
29 December 2026 at 22:14 UTC: commit a24960d, the same 33 files, of
which `hyper.html`, `hyper/hyper.css` and `hyper/hyper.js` changed (the
page's own files asked for as `?v=2`; one block of styles for windows
under 360 wide; the entries kept as they were typed, beside the entries
in the same store entry). No answer changes, and the Spin & Gold page's
files are the live ones byte for byte. Sent with it: the sha256 of each
file, what was checked here and six cases for a preview. Checked here on
that folder: the page through its own buttons (208 checks, 21 of them
new; the one-file build 204), nine of the new checks failing on page 1's
files; 2,200 random taps in five runs; the two pages' test files (30
tests); and a swap back, with page 1's own files on what page 2 keeps in
the browser and page 2 again on what page 1 leaves.

It went up on 29 December 2026 at 22:26:05 UTC, by that session's report,
under the owner's standing word and with no separate one. What that
session did first: a fresh clone of a24960d with all 33 hashes equal to
the list (against the live copy: 30 the same, 3 changed, none new, none
gone); the change read whole (38 lines in, 16 out) and the three files
scanned (no new address, the same browser calls as page 1, the same two
names kept); then pages 1 and 2 side by side on one local address, so that
they share what the browser keeps. The six cases passed. At 320, 340 and
359 wide with nine players the document is as wide as the window and no
row passes its column (at 320 the column ends at 291 and the widest row at
288.4), the same with eight, seven and six players and with each of the
seven kinds' labels; on page 1's files nine rows passed the column at 340
and at 320; at 375 and 360 wide the boxes of the stacks have the same
place and size on both pages. The typed numbers came out line for line as
sent. A table kept by page 1 opened with page 2 with the same state, the
same answer and the same chart; page 2 writes such a store once on load,
adding the typed entries and nothing else. Page 1's files on page 2's
store opened and answered, and page 2 on what page 1 then left showed the
number set under page 1. The figures of three of page 1's cases were the
same. Read back on `/opt/menlo-guide` a minute after the swap: `const PAGE
= 16` in `six/six.js`, `const PAGE = 2` in `hyper/hyper.js`, 33 files, 33
of 33 hashes equal to the list. The copy with page 1 of the Daily Hyper
page is kept as `/opt/menlo-guide.old_20261229_222605`; by that session's
count fifteen old copies are kept in all. From outside, signed out: 308
for `/poker`, 401 for the pages and their files; this session saw the 308
and the 401 (for `hyper.html`, the page's files with `?v=2`, `index.html`
and `six/six.js`) at 22:32 UTC. Caddy was not changed. Not checked by
anybody: either page signed in on the live address or on a phone.

That session made two remarks on page 2, neither held back: under 360 wide
a stack of five characters (299.5) is cut in its box, where 125, 37.5 and
12.5 fit; and the minus beside "players" takes one off "Players left"
where the plus puts none back, which page 1 does too and which is meant (a
player taken off the table is out of the tournament; one who is added was
moved to the table).

Page 17 and page 3 of the Daily Hyper page were asked for together on 30
December 2026 at 19:53 UTC: commit b9e7fba, 34 files, of which seven
changed against the live copy (`index.html`, `six/six.js`, `six/six.css`,
`six/review.js`, `hyper.html`, `hyper/hyper.js`, `hyper/review.js`) and
one is new (`six/spot.js`). Both pages' Quick now asks who is in the pot
(one or more all-ins, a raise with its size and its callers, players who
only called, an all-in after the player's own raise) and the stacks (the
player's own, one for all the others, or a player's own); a spot the
tables do not hold is solved in the page. The Table view of both pages is
not served (its code is in the files, off unless a page's own check turns
it on), and each page's review file is new. Sent with it: the sha256 of
each file, what was checked here and fourteen cases for a preview.
Checked here on that folder: both pages through their own buttons (788
and 298 checks); random taps on the pages as served and with the table
view turned on; the Node tests of the solver, the coach, the spot, the
quick tables and the two readers; and a swap back, with the live copy's
own files on what the new pages keep in the browser and the new pages on
what those then leave (22 checks).

It went up on 30 December 2026 at 20:06:00 UTC, by that session's report,
under the owner's standing word. What that session did first: a fresh
clone of b9e7fba with all 34 hashes equal to the list (against the live
copy: 26 the same, 7 changed, 1 new, none gone); `six/spot.js` read in
full and the whole change of the seven files (no address of another
site, no new browser call, the same store names, no file sets
`MENLO_TABLE`; what is drawn from the store is checked first); then the
new and the live folders side by side on one local address, 375 and 320
wide. The fourteen cases came out as sent, one of them again through the
page's own buttons. Of its own: the raiser tapped again, Next hand with a
said stack, "I raised" and "Called", heads-up, lines a seat cannot have,
the x100+ wheel, "Why? The numbers", a step to 11bb, a line of the Rules
tab opening Quick at its spot, a reload. A store entry filled with
markup and wrong types, an array, and broken JSON: the page opens on a
spot it can have and draws none of it. With the live files: page 16
opens on what page 17 keeps and answers; after page 16 writes, page 17
takes its word; a game being recorded in page 16 is still being recorded
after page 17 was used, and the table view's store entries are unchanged
to the byte; the same both ways for the Daily Hyper pages. With three
players in a raise and stacks of 3.5, 22 and 60 nothing runs off the side
at either width. A solved spot took 0.4 to 1.5 seconds on the Spin & Gold
page and about 2.5 on the Daily Hyper page on its laptop. Read back on
`/opt/menlo-guide` nine seconds after the swap: 34 files, 34 of 34 hashes
as in the commit, `const PAGE = 17` and `3`, `MENLO_TABLE` set nowhere.
The copy with page 16 and page 2 is kept as
`/opt/menlo-guide.old_20261230_200600`. From outside, signed out: 308 for
`/poker`, 401 for the pages and their files; this session saw the 308 and
the 401 (for `index.html`, `hyper.html`, `six/spot.js`, `six/six.js` and
`hyper/hyper.js` with their marks) at 20:08 UTC. Caddy was not changed.
Not checked by anybody: either page signed in on the live address, on a
phone, or in Safari.

That session made four remarks, none held back. The rules on stacks far
apart show five paragraphs each where the request said four. With fewer
players each player's said stack goes and the stack under All stays,
which is meant: All belongs to no seat. Page 17 has no way to the games
recorded with the pages before it (no card, no download): they stay in
the browser untouched, and that session told the owner. And the note
under the rules of thumb counts 723 decisions of 44 games beside a review
of 46: the measurement was made on the 44.
