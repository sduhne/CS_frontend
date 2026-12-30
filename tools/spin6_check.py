"""The page's solver (guide/six/engine.js) against the exact one (tools/aof_solver.c: real cards, every side pot).

    python3 tools/spin6_check.py --work DIR             # solve the sample tables exactly (kept in DIR), then compare
    python3 tools/spin6_check.py --work DIR --only 6     # tables of six players only
    python3 tools/spin6_check.py --work DIR --compare    # compare again without solving

A table is the stacks in the order the players act (first to act ... small blind, big blind), in big blinds, and
the prizes still to be won.  The exact solver plays the same game the page's solver does (all-in or fold, prizes by
ICM, GGPoker's ranking of players who go out together), with dealt cards where the page's solver works from
hand-against-hand equities.  For every decision with at most two players all-in before it, the comparison reports
how wide each solver plays and what the page's choices cost when they are priced by the exact numbers.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

X4 = "2.5,1.5"          # the prizes of a x4 game, in buy-ins (x8 pays in the same proportion)
X6 = "4,2"
X10 = "5,3,2"
CHIPS = "1"             # one prize: chips are money

# (name, stacks, prizes)
TABLES = [
    # chips only: the equity model by itself
    ("chips 4 players 5bb", [5, 5, 5, 5], CHIPS),
    ("chips 4 players 10bb", [10, 10, 10, 10], CHIPS),
    ("chips 5 players 8bb", [8, 8, 8, 8, 8], CHIPS),
    ("chips 6 players 6bb", [6, 6, 6, 6, 6, 6], CHIPS),
    ("chips 6 players 12bb", [12, 12, 12, 12, 12, 12], CHIPS),
    ("chips 6 players unequal", [9, 14, 5, 20, 7, 11], CHIPS),
    # the start of a game and the levels after it
    ("x4 6 players 15bb", [15, 15, 15, 15, 15, 15], X4),
    ("x4 6 players 10bb", [10, 10, 10, 10, 10, 10], X4),
    ("x4 6 players 6bb", [6, 6, 6, 6, 6, 6], X4),
    ("x6 6 players 10bb", [10, 10, 10, 10, 10, 10], X6),
    ("x4 6 players unequal a", [20, 12, 8, 15, 25, 10], X4),
    ("x4 6 players unequal b", [6, 9, 14, 4, 11, 16], X4),
    ("x4 6 players short", [3, 8, 5, 12, 7, 10], X4),
    ("x4 5 players a", [12, 7, 18, 9, 14], X4),
    ("x4 5 players b", [5, 11, 8, 4, 17], X4),
    ("x4 5 players 8bb", [8, 8, 8, 8, 8], X4),
    ("x4 4 players a", [10, 6, 15, 9], X4),
    ("x4 4 players b", [4, 12, 5, 9], X4),
    ("x6 4 players c", [7, 3, 10, 20], X6),
    ("x4 4 players 6bb", [6, 6, 6, 6], X4),
    # the bubble
    ("x4 bubble 10bb", [10, 10, 10], X4),
    ("x4 bubble big button", [15, 8, 4], X4),
    ("x4 bubble big blind", [4, 12, 20], X4),
    ("x6 bubble two short", [6, 6, 18], X6),
    ("x4 bubble short", [3, 5, 10], X4),
    ("x4 bubble big button b", [25, 10, 5], X4),
    ("x4 bubble 5bb", [5, 5, 5], X4),
    ("x4 bubble micro", [2.5, 4, 1.5], X4),
    # three prizes
    ("x10 6 players 12bb", [12, 12, 12, 12, 12, 12], X10),
    ("x10 4 players", [9, 14, 6, 11], X10),
    ("x10 5 players", [20, 8, 12, 5, 15], X10),
]

# training deals, deals to value the result, samples a hand in the precision pass: by number of players
BUDGET = {2: (20_000_000, 2_000_000, 40_000), 3: (30_000_000, 2_000_000, 40_000), 4: (30_000_000, 2_000_000, 30_000),
          5: (30_000_000, 2_000_000, 15_000), 6: (30_000_000, 2_000_000, 10_000)}


def slug(name: str) -> str:
    return "".join(c if c.isalnum() else "_" for c in name)


def solve(work: str, binary: str, name: str, stacks: list[float], prizes: str) -> str:
    path = os.path.join(work, slug(name) + ".json")
    if os.path.exists(path) and os.path.getsize(path) > 100:
        return path
    train, evals, samples = BUDGET[len(stacks)]
    env = dict(os.environ, AOF_PRIZES=prizes)
    cmd = [binary, ",".join(f"{s:g}" for s in stacks), "0", "1", str(train), str(evals), str(samples), "0", "0", "2"]
    out = subprocess.run(cmd, env=env, capture_output=True, text=True, check=True).stdout
    d = json.loads(out)
    d["name"], d["prizes"] = name, [float(p) for p in prizes.split(",")]
    with open(path + ".tmp", "w") as f:
        json.dump(d, f)
    os.replace(path + ".tmp", path)
    return path


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--work", required=True, help="folder for the solver and its solutions")
    ap.add_argument("--only", type=int, help="tables of this many players only")
    ap.add_argument("--compare", action="store_true", help="compare without solving")
    ap.add_argument("--passes", type=int, default=0, help="passes of the page's solver (its own default if 0)")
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
    cmd = ["node", os.path.join(HERE, "spin6_compare.js")] + (["--passes", str(a.passes)] if a.passes else []) + files
    return subprocess.run(cmd).returncode


if __name__ == "__main__":
    sys.exit(main())
