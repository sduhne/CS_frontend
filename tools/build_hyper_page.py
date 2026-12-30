"""Put the Daily Hyper page into one file, for publishing as a Claude Artifact.

    python3 tools/build_hyper_page.py <out folder>

The page itself is guide/hyper.html with guide/hyper/ (the coach, the prize model, the deck's tables, the quick
view's tables, what the reviews of the player's tournaments found, the page's script and styles), the solver
and its two tables from guide/six/, and the quick guide's own styles and fonts: that folder is what a web server
serves, and it opens from the disk as it is.  An Artifact is one complete HTML document that carries its own
styles, scripts and data and takes its type from Google Fonts.  This writes that file (menlo-hyper.html):
everything inside it but the two typefaces, nothing else fetched.  It opens from the disk too.  The one-file
page stands alone, so it has no link to the Spin & Gold page.
"""
from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDE = os.path.join(ROOT, "guide")
FONTS = ("https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:ital,wght@0,700;0,800;1,800"
         "&family=Inter:wght@400;500;600;700&display=swap")
TITLE = "Menlo Hyper: GGPoker Daily Hyper"
# what the page is, for the Artifact's search: plain sentences, under 600 characters
SEARCH = ("A poker study guide for GGPoker Daily Hyper tournaments: six-handed hyper-turbos with antes. A quick "
          "view takes the stage of the tournament, your seat, the stack in play and your cards and reads push "
          "or fold off ready tables. A table view takes every stack, the players left and the places paid and "
          "works out the play for that table with the prizes counted, with the reason, a chart of all 169 "
          "hands and a blinds clock. A rules view has short rules with their hands and the player's own "
          "mistakes. A dark page with yellow accents: a push or fold and ICM trainer.")
STYLES = ("guide.css", "six/six.css", "hyper/hyper.css")
SCRIPTS = ("six/eq.js", "six/three.js", "hyper/deck.js", "six/engine.js", "six/coach.js", "six/spot.js", "hyper/prize.js", "hyper/coach.js",
           "hyper/quick.js", "hyper/review.js", "hyper/hyper.js")


def page() -> str:
    def read(name: str) -> str:
        with open(os.path.join(GUIDE, name), encoding="utf-8") as fh:
            return fh.read()
    css = "\n".join(read(name) for name in STYLES)
    js = "\n".join(f"<script>\n{read(name)}</script>" for name in SCRIPTS)
    assert len(SEARCH) < 600 and '"' not in SEARCH and "&" not in SEARCH + TITLE
    if "</style" in css.lower() or any("</script" in read(name).lower() for name in SCRIPTS):
        raise SystemExit("a script or the styles hold a closing tag: they cannot go inside the page as they are")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0A0A0B">
<title>{TITLE}</title>
<meta name="claude:search" content="{SEARCH}">
<link rel="stylesheet" href="{FONTS}">
<style>
{css}</style>
</head>
<body>
<div id="guide" class="guide"><p class="loading">Loading&hellip;</p></div>
<noscript>The quick guide needs JavaScript.</noscript>
<script>window.MENLO_HOME = "";</script>
{js}
</body>
</html>
"""


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__.split("\n\n")[1].strip())
        return 2
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, "menlo-hyper.html")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(page())
    print(f"{os.path.getsize(path) / 1e6:6.2f} MB  {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
