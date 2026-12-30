"""Put the Spin & Gold 6-max page into one file, for publishing as a Claude Artifact.

    python3 tools/build_six_page.py <out folder>

The page itself is guide/index.html with guide/six/ (the solver, its two tables, the quick tab's tables, what
the reviews of the player's games found, for the rules tab, the page's script and styles)
and the quick guide's own styles and fonts: that folder is what a web server serves, and it opens from the
disk as it is.  An Artifact is one complete HTML document that carries its own styles, scripts and data and
takes its type from Google Fonts.  This writes that file (menlo-six.html): everything inside it but the two
typefaces, nothing else fetched.  It opens from the disk too.  An Artifact's frame hands out no files, so
this page offers the recorded games as text to copy and has no download.
"""
from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDE = os.path.join(ROOT, "guide")
FONTS = ("https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:ital,wght@0,700;0,800;1,800"
         "&family=Inter:wght@400;500;600;700&display=swap")
TITLE = "Menlo Six: Spin & Gold 6-max"
# what the page is, for the Artifact's search: plain sentences, under 600 characters
SEARCH = ("A poker study guide for six-player Spin & Gold sit and go games. You set the prize wheel, your cards, "
          "your seat, every player's stack in big blinds and kind of player, and what happened before you; the "
          "page works out the play (all-in, raise, call or fold) for that table with the prizes counted, and "
          "shows the reason and a chart of all 169 hands. A quick tab reads push or fold off ready tables, a "
          "rules tab has eight short rules and the player's own mistakes, a drill deals random spots, and "
          "a game can be recorded hand by hand. A dark page with yellow accents: a push or fold and ICM "
          "trainer.")
STYLES = ("guide.css", "six/six.css")
SCRIPTS = ("six/eq.js", "six/three.js", "six/engine.js", "six/coach.js", "six/spot.js", "six/record.js", "six/quick.js", "six/review.js", "six/six.js")


def page() -> str:
    def read(name: str) -> str:
        with open(os.path.join(GUIDE, name)) as fh:
            return fh.read()
    css = "\n".join(read(name) for name in STYLES)
    js = "\n".join(f"<script>\n{read(name)}</script>" for name in SCRIPTS)
    TITLE_HTML = TITLE.replace("&", "&amp;")
    SEARCH_HTML = SEARCH.replace("&", "&amp;")
    assert len(SEARCH) < 600 and '"' not in SEARCH
    if "</style" in css.lower() or any("</script" in read(name).lower() for name in SCRIPTS):
        raise SystemExit("a script or the styles hold a closing tag: they cannot go inside the page as they are")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0A0A0B">
<title>{TITLE_HTML}</title>
<meta name="claude:search" content="{SEARCH_HTML}">
<link rel="stylesheet" href="{FONTS}">
<style>
{css}</style>
</head>
<body>
<div id="guide" class="guide"><p class="loading">Loading&hellip;</p></div>
<noscript>The quick guide needs JavaScript.</noscript>
<script>window.MENLO_CLASSIC = ""; window.MENLO_NO_FILES = true; window.MENLO_HYPER = "";</script>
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
    path = os.path.join(out, "menlo-six.html")
    with open(path, "w") as fh:
        fh.write(page())
    print(f"{os.path.getsize(path) / 1e6:6.2f} MB  {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
