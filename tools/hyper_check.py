"""The Daily Hyper page's solver (guide/six/engine.js with antes and the uneven deck, asked through
guide/hyper/coach.js) against the exact one (tools/aof_solver.c: real cards, every side pot).

    python3 tools/hyper_check.py --work DIR             # solve the sample tables exactly (kept in DIR), then compare
    python3 tools/hyper_check.py --work DIR --only 6     # tables of six players only
    python3 tools/hyper_check.py --work DIR --compare    # compare again without solving

A table is the stacks in the order the players act (first to act ... small blind, big blind), in big blinds as the
hand begins, the ante every player posts, and the prizes: one prize (chips are money), or those of a final table.
The exact solver plays the same game the page's solver does (all-in or fold, an ante from every player, prizes by
ICM, GGPoker's ranking of players who go out together), with dealt cards where the page's solver works from
hand-against-hand equities and tables for the cards that were folded.  The middle of a tournament, where the
players at the other tables count, has no exact solver: there the value of a stack is held to a second program
instead (tools/hyper_test.js: prize.js against poker_coach/icm.py).
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

ANTE = 0.125
CHIPS = "1"
# the last places of the page's own ladder for 1,000 entries and 150 places paid, in thousandths of the pool
FT6 = "134.3,100.3,74.8,55.8,41.7,31.1"
FT5 = "134.3,100.3,74.8,55.8,41.7"
FT4 = "134.3,100.3,74.8,55.8"
FT3 = "134.3,100.3,74.8"

# (name, stacks, prizes)
TABLES = [
    ("chips 3 players 5bb", [5, 5, 5], CHIPS),
    ("chips 4 players 6bb", [6, 6, 6, 6], CHIPS),
    ("chips 5 players 8bb", [8, 8, 8, 8, 8], CHIPS),
    ("chips 6 players 4bb", [4, 4, 4, 4, 4, 4], CHIPS),
    ("chips 6 players 6bb", [6, 6, 6, 6, 6, 6], CHIPS),
    ("chips 6 players 10bb", [10, 10, 10, 10, 10, 10], CHIPS),
    ("chips 6 players 15bb", [15, 15, 15, 15, 15, 15], CHIPS),
    ("chips 6 players unequal a", [9, 14, 5, 20, 7, 11], CHIPS),
    ("chips 6 players unequal b", [3, 8, 5, 12, 7, 10], CHIPS),
    ("final 3 players", [15, 8, 4], FT3),
    ("final 4 players", [10, 6, 15, 9], FT4),
    ("final 5 players", [12, 7, 18, 9, 14], FT5),
    ("final 6 players 10bb", [10, 10, 10, 10, 10, 10], FT6),
    ("final 6 players 6bb", [6, 6, 6, 6, 6, 6], FT6),
    ("final 6 players unequal a", [25, 8, 14, 5, 30, 12], FT6),
    ("final 6 players unequal b", [6, 9, 14, 4, 11, 16], FT6),
    ("chips 8 players 8bb", [8, 8, 8, 8, 8, 8, 8, 8], CHIPS),
]

# training deals, deals to value the result, samples a hand in the precision pass: by number of players
BUDGET = {2: (20_000_000, 2_000_000, 40_000), 3: (30_000_000, 2_000_000, 40_000), 4: (30_000_000, 2_000_000, 30_000),
          5: (30_000_000, 2_000_000, 15_000), 6: (30_000_000, 2_000_000, 10_000), 7: (30_000_000, 2_000_000, 8_000),
          8: (40_000_000, 2_000_000, 6_000), 9: (40_000_000, 2_000_000, 5_000)}


def slug(name: str) -> str:
    return "".join(c if c.isalnum() else "_" for c in name)


def solve(work: str, binary: str, name: str, stacks: list[float], prizes: str) -> str:
    path = os.path.join(work, slug(name) + ".json")
    if os.path.exists(path) and os.path.getsize(path) > 100:
        return path
    train, evals, samples = BUDGET[len(stacks)]
    env = dict(os.environ, AOF_PRIZES=prizes)
    cmd = [binary, ",".join(f"{s:g}" for s in stacks), "0", "1", str(train), str(evals), str(samples), f"{ANTE:g}", "0", "2"]
    out = subprocess.run(cmd, env=env, capture_output=True, text=True, check=True).stdout
    d = json.loads(out)
    d["name"], d["prizes"], d["stacks"], d["ante"] = name, [float(p) for p in prizes.split(",")], stacks, ANTE
    with open(path + ".tmp", "w") as f:
        json.dump(d, f)
    os.replace(path + ".tmp", path)
    return path


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--work", required=True, help="folder for the solver and its solutions")
    ap.add_argument("--only", type=int, help="tables of this many players only")
    ap.add_argument("--compare", action="store_true", help="compare without solving")
    a = ap.parse_args()
    os.makedirs(a.work, exist_ok=True)
    tables = [t for t in TABLES if not a.only or len(t[1]) == a.only]
    tables.sort(key=lambda t: len(t[1]))            # the quick ones first
    if not a.compare:
        binary = os.path.join(a.work, "aof_solver")
        subprocess.run(["gcc", "-O3", "-march=native", "-fopenmp", "-o", binary, os.path.join(HERE, "aof_solver.c"), "-lm"], check=True)
        for k, (name, stacks, prizes) in enumerate(tables):
            fresh = not os.path.exists(os.path.join(a.work, slug(name) + ".json"))
            solve(a.work, binary, name, stacks, prizes)
            print(f"  {k + 1:>2}/{len(tables)}  {name}{'' if fresh else '  (kept)'}", flush=True)
    files = [os.path.join(a.work, slug(t[0]) + ".json") for t in tables]
    files = [f for f in files if os.path.exists(f)]
    return subprocess.run(["node", os.path.join(HERE, "hyper_compare.js")] + files).returncode


if __name__ == "__main__":
    sys.exit(main())
