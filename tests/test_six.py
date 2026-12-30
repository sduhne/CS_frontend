"""The Spin & Gold 6-max page (guide/index.html, guide/six/): its files, and its solver's tests.

The solver and the coach are JavaScript, as the page runs them: ``tools/spin6_test.js`` holds their tests and
this file runs it with Node (skipped where Node is not installed).  The same file holds the tests of the record
of a game (``guide/six/record.js``) and of the reader of the files the page hands out (``tools/spin6_games.js``).  ``tools/spin6_page_check.js`` works the page
through its own buttons in a headless browser (skipped where Playwright is not installed; eight minutes).
``tools/spin6_check.py`` sets the solver against the exact one; that takes an hour and is not run here.
``tools/spin6_sim.js`` plays whole games with real cards; its own check (cards, pots, prizes, and its ways of
playing against the page's answers) runs here in half a minute, its measurements take hours and do not.
``tools/spin6_history.js`` reads the hand histories GGPoker hands out after a game; its tests
(``tools/spin6_history_test.js``, half a minute) run here on ``tests/six/``: two real games with every number,
name, date and amount replaced.
The page's quick tab reads its plays off tables made beforehand (``guide/six/quick.js``, by
``tools/build_spin6_quick.js``): a sample of them is asked again of the coach here, so tables that have gone
stale after a change to the coach fail.
The rules tab reads its lines of hands off the same tables and shows, under the rules, what the reviews of the
player's own games found (``guide/six/review.js``, written by hand after each review): that file is held here to
words, with nothing of a game's numbers in it, since the repository is public.
"""
import os
import re
import shutil
import subprocess
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDE = os.path.join(ROOT, "guide")


def playwright():
    """The environment in which Node finds Playwright, or None where there is none."""
    if not shutil.which("node"):
        return None
    env = dict(os.environ)
    try:
        if "NODE_PATH" not in env and shutil.which("npm"):
            env["NODE_PATH"] = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True, timeout=60).stdout.strip()
        found = subprocess.run(["node", "-e", "require('playwright')"], env=env, capture_output=True, timeout=60).returncode == 0
    except (OSError, subprocess.SubprocessError):
        found = False
    return env if found else None


class Page(unittest.TestCase):
    def read(self, name):
        with open(os.path.join(GUIDE, name), encoding="utf-8") as fh:
            return fh.read()

    def test_the_page_asks_nobody_for_anything(self):
        """Styles, scripts, fonts and tables are files beside the page."""
        html = self.read("index.html")
        refs = [r for r in re.findall(r'(?:src|href)="([^"]+)"', html) if not r.startswith("data:")]
        self.assertGreaterEqual(len(refs), 8)
        for ref in refs:
            self.assertNotRegex(ref, r"^(https?:)?//", ref)
            self.assertTrue(os.path.exists(os.path.join(GUIDE, ref.split("?")[0])), ref)
        for name in ("six/six.js", "six/engine.js", "six/coach.js", "six/spot.js", "six/record.js", "six/quick.js", "six/review.js", "six/six.css"):
            self.assertNotRegex(self.read(name), r"https?://", name)

    def test_a_new_page_is_asked_for_by_number(self):
        """A browser keeps files it has seen: the page names its own scripts and styles with its number."""
        html, js = self.read("index.html"), self.read("six/six.js")
        page = re.search(r"const PAGE = (\d+);", js).group(1)
        for name in ("six/six.css", "six/engine.js", "six/coach.js", "six/spot.js", "six/record.js", "six/quick.js", "six/review.js", "six/six.js"):
            self.assertIn(f'"{name}?v={page}"', html, name)

    def test_the_earlier_guide_is_still_there(self):
        html = self.read("classic.html")
        self.assertIn('src="guide.js?v=', html)
        self.assertIn('"classic.html"', self.read("six/six.js"))          # the new page's foot links to it

    def test_the_prizes_are_ggpokers(self):
        """ggpoker.com/poker-games/spin-gold, December 2026: six players, prizes in buy-ins, games in 100 million."""
        js = self.read("six/coach.js")
        for row in ('x4: {label: "x4", prizes: [2.5, 1.5], games: 47863880',
                    'x6: {label: "x6", prizes: [4, 2], games: 44624080',
                    'x8: {label: "x8", prizes: [5, 3], games: 2650000',
                    'x10: {label: "x10", prizes: [5, 3, 2], games: 2500000',
                    'x20: {label: "x20", prizes: [10, 6, 4], games: 2350000'):
            self.assertIn(row, js)

    def test_it_reads_nothing_but_what_is_tapped(self):
        """A study aid: no screen reading, no clicking for the player, nothing sent anywhere."""
        for name in ("six/six.js", "six/engine.js", "six/coach.js", "six/spot.js", "six/record.js", "six/quick.js", "six/review.js"):
            js = self.read(name)
            for word in ("getDisplayMedia", "captureStream", "XMLHttpRequest", "fetch(", "WebSocket", "sendBeacon",
                         "clipboard.read", "FileReader", "showOpenFilePicker", "EventSource", "importScripts"):
                self.assertNotIn(word, js, f"{name}: {word}")

    def test_a_recorded_game_stays_in_the_browser(self):
        """The page keeps recorded games in the browser's own store and hands them out as a file the player
        takes; what a record holds is said in one file that touches neither the page nor the store."""
        page, record = self.read("six/six.js"), self.read("six/record.js")
        for name in ('"menlo.six.games.v1"', '"menlo.six.game.v1"'):
            self.assertIn(name, page)
        self.assertIn("localStorage.setItem", page)
        for word in ("localStorage", "document.", "window.", "navigator."):
            self.assertNotIn(word, record, word)
        self.assertIn('<script src="six/record.js', self.read("index.html"))
        with open(os.path.join(ROOT, "tools", "build_six_page.py"), encoding="utf-8") as fh:
            build = fh.read()
        self.assertIn('"six/record.js", "six/quick.js", "six/review.js", "six/six.js"', build)          # the one-file page carries it too
        self.assertIn("window.MENLO_NO_FILES = true", build)           # ... and offers the games as text: its frame hands out no files
        self.assertIn("window.MENLO_NO_FILES", page)


    def test_the_quick_tab_is_a_view_of_its_own(self):
        """The quick tab reads tables that come with the page, keeps its choices under a name of its own, and
        its tables say what they are made for: equal stacks, the wheels by what they pay, three kinds of table
        (players as they were counted, players who fold for the prizes, players who call a lot)."""
        page, quick = self.read("six/six.js"), self.read("six/quick.js")
        self.assertIn('"menlo.six.quick.v1"', page)
        self.assertIn("window.SPIN6_QUICK", page)
        self.assertIn('<script src="six/quick.js', self.read("index.html"))
        self.assertLess(self.read("index.html").index("six/quick.js"), self.read("index.html").index("six/six.js?"))
        for part in ('"stacks":[2,3,4,5,6,8,10,12,15,20]', '"raiseFrom":4', '"raiseTo":2', '"kinds":["unknown","std","loose"]',
                     '"wheels":{"x4":"a","x8":"a","x6":"b","x10":"c","x20":"c","x100":"c"}'):
            self.assertIn(part, quick, part)
        self.assertLess(len(quick), 200_000)                         # a page's worth, not a table per stack of every player

    def test_the_quick_tab_knows_who_is_in_and_the_stacks(self):
        """A spot of the quick tab is who is in the pot and which stacks were said (six/spot.js, which the Daily
        Hyper page shares).  The tables answer a spot they have; any other is solved in the page, by the
        solver that was behind the table view."""
        page, html, spot = self.read("six/six.js"), self.read("index.html"), self.read("six/spot.js")
        self.assertIn("window.QuickSpot", page)
        self.assertIn("QuickSpot", spot)
        self.assertLess(html.index('src="six/coach.js'), html.index('src="six/spot.js'))
        self.assertLess(html.index('src="six/spot.js'), html.index('src="six/six.js?'))
        for part in ('const LINES = ["open", "allin", "raise", "limp", "mine"];', "function tabled(s, opt)", "function next(s)"):
            self.assertIn(part, spot, part)
        for part in ("SP.tabled(q, QOPT)", "tableOf(st).ask(queryOf(st))", "data-qwho", "data-qpad", "data-qstack", "data-qstep"):
            self.assertIn(part, page, part)
        with open(os.path.join(ROOT, "tools", "build_six_page.py"), encoding="utf-8") as fh:
            self.assertIn('"six/coach.js", "six/spot.js"', fh.read())          # the one-file page carries it too

    def test_the_page_is_served_without_the_table_view(self):
        """The table view (with its drill and its record of a game) is no longer offered: the page has the quick
        tab and the rules.  Its code is still there for the page's own checks, behind a word no page sets."""
        page, html = self.read("six/six.js"), self.read("index.html")
        self.assertIn("const TABLE_VIEW = !!window.MENLO_TABLE;", page)
        self.assertNotIn("MENLO_TABLE", html)
        for name in ("six/engine.js", "six/coach.js", "six/spot.js", "six/record.js", "six/quick.js", "six/review.js"):
            self.assertNotIn("MENLO_TABLE", self.read(name), name)
        with open(os.path.join(ROOT, "tools", "build_six_page.py"), encoding="utf-8") as fh:
            self.assertNotIn("MENLO_TABLE", fh.read())
        self.assertIn('(TABLE_VIEW ? tab("full", "Table"', page)
        self.assertIn("if (!TABLE_VIEW && !q.rules) q.on = true;", page)

    def test_the_rules_tab_reads_the_tables_and_the_review(self):
        """The rules tab writes no hand by hand: its lines are read off the quick tab's tables at one table, and
        its mistakes are what the review's file says.  The choice of the tab is kept with the quick tab's, in
        a word an earlier page does not read."""
        page, html = self.read("six/six.js"), self.read("index.html")
        self.assertIn("window.SPIN6_REVIEW", page)
        self.assertIn('const RULES_AT = {game: "x4", kind: NOBODY, stack: 10};', page)
        self.assertIn("readAt(q)", page[page.index("function ruleRow"):page.index("function rulesList")])
        self.assertIn('<script src="six/review.js', html)
        self.assertLess(html.index("six/quick.js"), html.index("six/review.js"))
        self.assertLess(html.index("six/review.js"), html.index("six/six.js?"))
        self.assertIn("q.rules = !q.on && !!q.rules;", page)           # one view at a time; "on" alone is all page 13 reads
        # a hand in words: a pair, two ranks with s or o, or two ranks that begin with a picture card (27 and 48 are counts)
        words = page[page.index("function rulesList"):page.index("function rulesHtml")]
        hands = [m.group(0) for m in re.finditer(r"\b(?:([2-9TJQKA])\1|[2-9TJQKA]{2}[so]|[TJQKA][2-9TJQKA])\+?(?![\w+])", words)]
        self.assertEqual(sorted(set(hands)), ["KTo", "Q9o", "QJo"], "the rules name three hands in words, the ones that fold over a raise; every other hand is read off the tables")

    def test_the_review_holds_words_and_nothing_of_a_game(self):
        """The repository is public.  What the reviews found is written in words: hands and stacks, how often,
        what it cost in % of a buy-in.  No tournament's or hand's number, no day, no amount of money, no
        player's code, no table's name."""
        text = self.read("six/review.js")
        self.assertLess(len(text), 12_000)
        self.assertEqual(re.findall(r"\d{4,}", text), [], "a number of four digits or more")
        self.assertEqual(re.findall(r"[$\u20ac\u00a3]|\b(?:USD|EUR|dollars?|euros?|cents?)\b", text, re.I), [], "an amount of money")
        self.assertEqual(re.findall(r"\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b", text), [], "a day")
        self.assertEqual(re.findall(r"\b\d{1,2}:\d{2}\b", text), [], "a time of day")
        self.assertEqual(re.findall(r"\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b", text), [], "a player's code")
        self.assertEqual(re.findall(r"Hero|Tournament|Table '|#\d|SG\d|Seat \d", text), [], "a line of a hand history")


class Histories(unittest.TestCase):
    def test_the_sample_files_are_the_disguised_ones(self):
        """The repository is public, and a file as GGPoker hands it out names a tournament, its hands, the other
        players and what was paid.  The files the reader is tested on are a copy with all of that replaced: a
        file put beside them as it came fails here."""
        folder = os.path.join(ROOT, "tests", "six")
        names = sorted(os.listdir(folder))
        self.assertEqual(names, ["history_1.txt", "history_2.txt", "history_3.txt", "history_4.txt", "summary_1.txt", "summary_2.txt"])
        for name in names:
            with open(os.path.join(folder, name), encoding="utf-8") as fh:
                text = fh.read()
            self.assertEqual(set(re.findall(r"Tournament #(\d+)", text)) - {"900000001", "900000002", "900000003", "900000004"}, set(), name)
            self.assertEqual([h for h in re.findall(r"Poker Hand #(\w+)", text) if not re.fullmatch(r"SG70000000\d\d", h)], [], name)
            self.assertEqual(set(re.findall(r"Table '(\d+)'", text)) - {"501", "502", "503", "504"}, set(), name)
            self.assertEqual(set(re.findall(r"\d{4}/\d\d/\d\d", text)), {"2026/11/16"}, name)
            self.assertEqual(set(re.findall(r"Spin&Gold #(\d+)", text)), {"3"}, name)
            self.assertEqual(set(re.findall(r"\$[\d.,]+", text)) - {"$1", "$4", "$1.5", "$2.5"}, set(), name)


@unittest.skipUnless(shutil.which("node"), "Node is not installed")
class Solver(unittest.TestCase):
    def test_the_solver_and_the_coach(self):
        """... and the record of a game with the reader of its files (the same file holds their tests)."""
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "spin6_test.js")], capture_output=True, text=True, timeout=600)
        self.assertEqual(run.returncode, 0, run.stdout[-2000:] + run.stderr[-4000:])
        self.assertRegex(run.stdout, r"\d+ tests passed")

    def test_the_quick_tabs_spot(self):
        """What both pages make of the taps of their quick views: tools/quick_spot_test.js (cases by hand, and
        both coaches asked about tables made by it)."""
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "quick_spot_test.js")], capture_output=True, text=True, timeout=600)
        self.assertEqual(run.returncode, 0, run.stdout[-3000:] + run.stderr[-3000:])
        self.assertRegex(run.stdout, r"\d+ tests passed")

    def test_the_reader_of_hand_histories(self):
        """GGPoker's own files of two games: read whole, every chip accounted for, each of the player's decisions
        asked of the coach, the other players' plays counted, a recorded game set beside the hands."""
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "spin6_history_test.js")], capture_output=True, text=True, timeout=600)
        self.assertEqual(run.returncode, 0, run.stdout[-2000:] + run.stderr[-4000:])
        self.assertRegex(run.stdout, r"\d+ tests passed")

    def test_the_quick_tabs_tables_are_what_the_coach_answers_today(self):
        """A sample of the quick tab's tables, asked again: the coach's answer to all 169 hands at a table where
        every player has the same stack.  It fails after a change to the coach until the tables are built again."""
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "build_spin6_quick.js"), "--check", "30", "--seed", "3"], capture_output=True, text=True, timeout=900)
        self.assertEqual(run.returncode, 0, run.stdout[-2000:] + run.stderr[-4000:])
        self.assertRegex(run.stdout, r"^ok: 30 of the quick tab's 6796 tables")

    def test_the_simulator_of_whole_games(self):
        """Hands by rule and against a slow evaluator, pots and prizes, and its replies against the page's answers."""
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "spin6_sim.js"), "check"], capture_output=True, text=True, timeout=600)
        self.assertEqual(run.returncode, 0, run.stdout[-2000:] + run.stderr[-4000:])
        self.assertRegex(run.stdout, r"^ok: ")


class Browser(unittest.TestCase):
    def test_the_page_through_its_own_buttons(self):
        """Every line, the kinds of player, stacks, next hand, the drill, a game recorded from its start to its
        end; the page's answers against the coach's."""
        env = playwright()
        if env is None:
            self.skipTest("Playwright is not installed")
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "spin6_page_check.js")], env=env, capture_output=True, text=True, timeout=3000)
        self.assertEqual(run.returncode, 0, run.stdout[-3000:] + run.stderr[-3000:])
        self.assertRegex(run.stdout, r"\d+ checks, 0 failed")


if __name__ == "__main__":
    unittest.main()
