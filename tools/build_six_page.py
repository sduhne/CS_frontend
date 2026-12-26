"""Put the Spin & Gold 6-max page into one file, for publishing as a Claude Artifact.

    python3 tools/build_six_page.py <out folder>

The page itself is guide/index.html with guide/six/ (the solver, its two tables, the page's script and styles)
and the quick guide's own styles and fonts: that folder is what a web server serves, and it opens from the
disk as it is.  An Artifact is one HTML file without <html>, <head> or <body>, which takes its type from Google
Fonts.  This writes that file (menlo-six.html): everything inside it, nothing fetched.
"""
from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDE = os.path.join(ROOT, "guide")
FONTS = ("https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:ital,wght@0,700;0,800;1,800"
         "&family=Inter:wght@400;500;600;700&display=swap")
STYLES = ("guide.css", "six/six.css")
SCRIPTS = ("six/eq.js", "six/three.js", "six/engine.js", "six/coach.js", "six/six.js")


def page() -> str:
    def read(name: str) -> str:
        with open(os.path.join(GUIDE, name)) as fh:
            return fh.read()
    css = "\n".join(read(name) for name in STYLES)
    js = "\n".join(f"<script>\n{read(name)}</script>" for name in SCRIPTS)
    if "</style" in css.lower() or any("</script" in read(name).lower() for name in SCRIPTS):
        raise SystemExit("a script or the styles hold a closing tag: they cannot go inside the page as they are")
    return f"""<title>Menlo Six</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="{FONTS}">
<style>
{css}</style>
<div id="guide" class="guide"><p class="loading">Loading&hellip;</p></div>
<script>window.MENLO_CLASSIC = "";</script>
{js}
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
