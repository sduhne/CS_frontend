"""The Daily Hyper page (guide/hyper.html, guide/hyper/): its files, and the tests of what is behind it.

The page is for GGPoker's daily hyper-turbo tournaments: six players a table, an ante from every player, a level
every three minutes.  Its solver is the six-player page's (``guide/six/engine.js``), widened to tables of two to
nine players with antes; ``guide/hyper/prize.js`` says what a stack is worth with a whole field still in, and
``guide/hyper/coach.js`` asks the question of each spot.  They are JavaScript, as the page runs them:
``tools/hyper_test.js`` holds their tests and this file runs it with Node (skipped where Node is not installed).
The prize model is also held here to the coach's own, written apart in Python (``poker_coach/icm.py``).
``tools/hyper_history.js`` reads the hand histories GGPoker hands out after a tournament; its tests
(``tools/hyper_history_test.js``, two minutes) run here on ``tests/hyper/``: two tournaments made by hand
(``tests/hyper/make.js`` deals them), with invented players and numbers.  The real files the reader was written
on are not in the repository, which is public.
The page's quick view reads its plays off tables made beforehand (``guide/hyper/quick.js``, by
``tools/build_hyper_quick.js``): a sample of them is asked again of the coach here, so tables that have gone
stale after a change to the coach fail.
``tools/hyper_page_check.js`` works the page through its own buttons in a headless browser (skipped where
Playwright is not installed).  ``tools/hyper_check.py`` sets the solver against the exact one; that takes hours
and is not run here.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDE = os.path.join(ROOT, "guide")
sys.path.insert(0, ROOT)

SCRIPTS = ("six/eq.js", "six/three.js", "hyper/deck.js", "six/engine.js", "six/coach.js", "six/spot.js", "hyper/prize.js", "hyper/coach.js",
           "hyper/quick.js", "hyper/review.js", "hyper/hyper.js")
OWN = ("hyper/deck.js", "hyper/prize.js", "hyper/coach.js", "hyper/quick.js", "hyper/review.js", "hyper/hyper.js", "hyper/hyper.css")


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
        html = self.read("hyper.html")
        refs = [r for r in re.findall(r'(?:src|href)="([^"]+)"', html) if not r.startswith("data:")]
        self.assertGreaterEqual(len(refs), 12)
        for ref in refs:
            self.assertNotRegex(ref, r"^(https?:)?//", ref)
            self.assertTrue(os.path.exists(os.path.join(GUIDE, ref.split("?")[0])), ref)
        for name in OWN:
            self.assertNotRegex(self.read(name), r"https?://", name)

    def test_the_scripts_come_in_the_order_they_need_each_other(self):
        html = self.read("hyper.html")
        at = [html.index(f'src="{name}?') for name in SCRIPTS]
        self.assertEqual(at, sorted(at))
        with open(os.path.join(ROOT, "tools", "build_hyper_page.py"), encoding="utf-8") as fh:
            build = fh.read()
        for name in SCRIPTS:                                           # the one-file page carries every one of them
            self.assertIn(f'"{name}"', build, name)

    def test_a_new_page_is_asked_for_by_number(self):
        """A browser keeps files it has seen: the page names its own scripts and styles with its number, and the
        files it shares with the Spin & Gold page with that page's."""
        html, js = self.read("hyper.html"), self.read("hyper/hyper.js")
        page = re.search(r"const PAGE = (\d+);", js).group(1)
        for name in OWN:
            self.assertIn(f'"{name}?v={page}"', html, name)
        six = re.search(r"const PAGE = (\d+);", self.read("six/six.js")).group(1)
        for name in ("six/six.css", "six/engine.js", "six/coach.js", "six/spot.js"):
            self.assertIn(f'"{name}?v={six}"', html, name)

    def test_the_two_pages_link_to_each_other(self):
        self.assertIn('"index.html"', self.read("hyper/hyper.js"))
        self.assertIn('"hyper.html"', self.read("six/six.js"))

    def test_it_reads_nothing_but_what_is_tapped(self):
        """A study aid: no screen reading, no clicking for the player, nothing sent anywhere, no file read."""
        for name in ("hyper/hyper.js", "hyper/coach.js", "hyper/prize.js", "hyper/quick.js", "hyper/review.js", "hyper/deck.js"):
            js = self.read(name)
            for word in ("getDisplayMedia", "captureStream", "XMLHttpRequest", "fetch(", "WebSocket", "sendBeacon",
                         "clipboard.read", "FileReader", "showOpenFilePicker", "EventSource", "importScripts"):
                self.assertNotIn(word, js, f"{name}: {word}")

    def test_what_it_keeps_it_keeps_under_names_of_its_own(self):
        page = self.read("hyper/hyper.js")
        for name in ('"menlo.hyper.v1"', '"menlo.hyper.quick.v1"'):
            self.assertIn(name, page)
        self.assertNotIn("menlo.six", page)                             # nothing of the Spin & Gold page's is read or written

    def test_the_game_is_what_the_real_files_showed(self):
        """Two Daily Hypers of October 2026, read hand by hand: 6,000 chips, six players a table, 29 levels with an
        ante from every player, a level every three minutes, an 8% fee."""
        js = self.read("hyper/coach.js")
        self.assertIn("[50, 100, 12], [60, 120, 15], [70, 140, 18], [80, 160, 20], [90, 180, 22], [100, 200, 25]", js)
        self.assertIn("[5000, 10000, 1250], [6000, 12000, 1500], [8000, 16000, 2000]", js)
        game = re.search(r"const GAME = \{([^}]*)\}", js).group(1)
        for part in ("chips: 6000", "minutes: 3", "seats: 6", "fee: 0.08", "paid: 0.15", "late: 12"):
            self.assertIn(part, game, part)

    def test_the_quick_view_reads_tables_that_say_what_they_are_made_for(self):
        page, quick = self.read("hyper/hyper.js"), self.read("hyper/quick.js")
        self.assertIn("window.HYPER_QUICK", page)
        for part in ('"stacks":[2,3,4,5,6,8,10,12,15,20,25]', '"raiseFrom":6', '"raiseTo":2', '"kinds":["unknown","std"]',
                     '"stages":["early","near","bubble","money","final"]', '"ante":0.125'):
            self.assertIn(part, quick, part)
        self.assertLess(len(quick), 400_000)                         # a page's worth, not a table for every stack of every player

    def test_the_quick_view_knows_who_is_in_and_the_stacks(self):
        """A spot of the quick view is who is in the pot and which stacks were said (six/spot.js, shared with
        the Spin & Gold page).  The tables answer a spot they have; any other is solved in the page."""
        page = self.read("hyper/hyper.js")
        self.assertIn("window.QuickSpot", page)
        for part in ("SP.tabled(q, QOPT)", "tableOf(st).ask(queryOf(st))", "data-qwho", "data-qpad", "data-qstack", "data-qstep"):
            self.assertIn(part, page, part)

    def test_the_page_is_served_without_the_table_view(self):
        """The table view is no longer offered: the page has the quick view and the rules.  Its code is still
        there for the page's own checks, behind a word no page sets."""
        page, html = self.read("hyper/hyper.js"), self.read("hyper.html")
        self.assertIn("const TABLE_VIEW = !!window.MENLO_TABLE;", page)
        self.assertNotIn("MENLO_TABLE", html)
        with open(os.path.join(ROOT, "tools", "build_hyper_page.py"), encoding="utf-8") as fh:
            self.assertNotIn("MENLO_TABLE", fh.read())
        self.assertIn('TABLE_VIEW && quick.view === "full" ? "full" : "quick"', page)

    def test_the_review_holds_words_and_nothing_of_a_tournament(self):
        """The repository is public.  What a review found is written in words: hands and stacks, how often, what
        it cost in % of a buy-in.  No tournament's or hand's number, no day, no amount of money, no player's
        code, no table's name."""
        text = self.read("hyper/review.js")
        self.assertLess(len(text), 12_000)
        self.assertIn("HYPER_REVIEW", text)
        self.assertEqual(re.findall(r"\d{4,}", text), [], "a number of four digits or more")
        self.assertEqual(re.findall(r"[$\u20ac\u00a3]|\b(?:USD|EUR|dollars?|euros?|cents?)\b", text, re.I), [], "an amount of money")
        self.assertEqual(re.findall(r"\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b", text), [], "a day")
        self.assertEqual(re.findall(r"\b\d{1,2}:\d{2}\b", text), [], "a time of day")
        self.assertEqual(re.findall(r"\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b", text), [], "a player's code")
        self.assertEqual(re.findall(r"Hero|Tournament|Table '|#\d|TM\d|Seat \d", text), [], "a line of a hand history")


class Histories(unittest.TestCase):
    def test_the_sample_files_are_made_by_hand(self):
        """The repository is public, and a file as GGPoker hands it out names a tournament, its hands, the other
        players and what was paid.  The files the reader is tested on are dealt by tests/hyper/make.js with
        invented players, numbers and days: a real file put beside them fails here."""
        folder = os.path.join(ROOT, "tests", "hyper")
        names = sorted(os.listdir(folder))
        self.assertEqual(names, ["daily-hyper-a-summary.txt", "daily-hyper-a.txt", "daily-hyper-b-1.txt", "daily-hyper-b-2.txt",
                                 "daily-hyper-b-summary.txt", "make.js"])
        for name in names:
            if name == "make.js":
                continue
            with open(os.path.join(folder, name), encoding="utf-8") as fh:
                text = fh.read()
            self.assertEqual(set(re.findall(r"Tournament #(\d+)", text)) - {"900100200", "900300400"}, set(), name)
            self.assertEqual([h for h in re.findall(r"Poker Hand #(\w+)", text) if not re.fullmatch(r"TM9\d{9}", h)], [], name)
            self.assertEqual({d[:7] for d in re.findall(r"\d{4}/\d\d/\d\d", text)}, {"2026/11"}, name)
            with open(os.path.join(folder, "make.js"), encoding="utf-8") as fh:
                dealer = fh.read()
            for player in set(re.findall(r"Seat \d: (\w+) \(", text)) - {"Hero"}:
                self.assertIn(f'"{player}"', dealer, f"{name}: {player} is no player of the dealer's")
            self.assertEqual(set(re.findall(r"\$\d+(?:[.,]\d+)*", text)) - {"$1", "$2", "$0.92", "$0.08", "$1.84", "$0.16", "$368", "$460", "$2.1", "$9.8"}, set(), name)


@unittest.skipUnless(shutil.which("node"), "Node is not installed")
class Solver(unittest.TestCase):
    def test_the_solver_the_prizes_and_the_coach(self):
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "hyper_test.js")], capture_output=True, text=True, timeout=900)
        self.assertEqual(run.returncode, 0, run.stdout[-2000:] + run.stderr[-4000:])
        self.assertRegex(run.stdout, r"\d+ tests passed")

    def test_a_stack_among_a_whole_field_is_worth_what_the_python_model_says(self):
        """Tables of two to nine players with up to 1,500 more players of one stack around them: the page's prize
        model (one integral, the field in classes) against poker_coach/icm.py, written apart."""
        from poker_coach import icm
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "hyper_test.js"), "--field"], capture_output=True, text=True, timeout=300)
        self.assertEqual(run.returncode, 0, run.stderr[-3000:])
        jobs = json.loads(run.stdout)
        self.assertEqual(len(jobs), 30)
        worst = 0.0
        for job in jobs:
            for i, mine in enumerate(job["values"]):
                theirs = icm.hero_equity(job["stacks"], i, job["prizes"], job["fieldN"], job["fieldStack"])
                worst = max(worst, abs(mine - theirs) / max(1e-12, abs(theirs)))
        self.assertLess(worst, 2e-3, f"the largest gap is {worst:.2e} of the value")

    def test_the_reader_of_tournament_hand_histories(self):
        """Two tournaments in GGPoker's line forms: read whole, every chip accounted for, each of the player's
        decisions before the flop asked of the coach at the table as it was."""
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "hyper_history_test.js")], capture_output=True, text=True, timeout=1200)
        self.assertEqual(run.returncode, 0, run.stdout[-2000:] + run.stderr[-4000:])
        self.assertRegex(run.stdout, r"\d+ tests passed")

    def test_the_quick_views_tables_are_what_the_coach_answers_today(self):
        """A sample of the quick view's tables, asked again: the coach's answer to all 169 hands at a table where
        every player has the same stack.  It fails after a change to the coach until the tables are built again."""
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "build_hyper_quick.js"), "--check", "30", "--seed", "3"], capture_output=True, text=True, timeout=900)
        self.assertEqual(run.returncode, 0, run.stdout[-2000:] + run.stderr[-4000:])
        self.assertRegex(run.stdout, r"^ok: 30 of the quick view's \d+ tables")


class Browser(unittest.TestCase):
    def test_the_page_through_its_own_buttons(self):
        """The three views, every line, the stages, stacks, next hand; the page's answers against the coach's."""
        env = playwright()
        if env is None:
            self.skipTest("Playwright is not installed")
        run = subprocess.run(["node", os.path.join(ROOT, "tools", "hyper_page_check.js")], env=env, capture_output=True, text=True, timeout=3000)
        self.assertEqual(run.returncode, 0, run.stdout[-3000:] + run.stderr[-3000:])
        self.assertRegex(run.stdout, r"\d+ checks, 0 failed")


if __name__ == "__main__":
    unittest.main()
