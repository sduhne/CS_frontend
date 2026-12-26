"""The numbers the Spin & Gold 6-max page works from -> guide/six/eq.js.

One table: the all-in equity of each of the 169 starting hands against each other one (the engine's own,
poker_coach/data/preflop_equity.json: 1.5 million deals a pair), as 16-bit numbers in base64.  The page's
solver (guide/six/engine.js) works every answer out from it, for the stacks and prizes in front of it.

    python3 tools/build_spin6_data.py
"""
import base64
import json
import os
import struct

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def main() -> None:
    src = json.load(open(os.path.join(ROOT, "poker_coach", "data", "preflop_equity.json")))
    eq = src["eq"]
    assert len(eq) == 169 and all(len(row) == 169 for row in eq)
    flat = [min(65535, max(0, round(v * 65535))) for row in eq for v in row]
    blob = base64.b64encode(struct.pack("<%dH" % len(flat), *flat)).decode()
    out = os.path.join(ROOT, "guide", "six", "eq.js")
    with open(out, "w") as f:
        f.write("/* Made by tools/build_spin6_data.py: all-in equity, hand against hand, 169 x 169, 16 bits each. */\n")
        f.write("(function (root) { var EQ = \"" + blob + "\";\n")
        f.write("  if (typeof module === \"object\" && module.exports) module.exports = EQ; else root.SPIN6_EQ = EQ;\n")
        f.write("})(typeof self !== \"undefined\" ? self : this);\n")
    print(f"{os.path.getsize(out) / 1024:.0f} KB -> {out}")


if __name__ == "__main__":
    main()
