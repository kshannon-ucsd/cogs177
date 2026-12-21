"""Start a new Student Lab notebook from the template with pixi run new-notebook <name>.

Copies notebooks/_template.ipynb to notebooks/<name>.ipynb. It won't overwrite a notebook that already exists.
To show the notebook on the Student Lab page, add `notebook: <name>` to its week in data/<term>/calendar.yaml.
"""

import re
import sys
from pathlib import Path

notebooks = Path(__file__).resolve().parent.parent / "notebooks"

if len(sys.argv) != 2:
    sys.exit("usage: pixi run new-notebook <name>   (for example: grid-cells)")

name = sys.argv[1].removesuffix(".ipynb")
if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name):
    sys.exit(f"{name!r}: use lowercase letters, numbers and dashes, like grid-cells")

dest = notebooks / f"{name}.ipynb"
if dest.exists():
    sys.exit(f"{dest.relative_to(notebooks.parent)} already exists; not overwriting it")

text = (notebooks / "_template.ipynb").read_text(encoding="utf-8")
dest.write_text(text.replace("NAME-yourname.ipynb", f"{name}-yourname.ipynb"), encoding="utf-8")
print(f"Created {dest.relative_to(notebooks.parent)}. Next: fill in the TODOs, then add")
print(f"`notebook: {name}` to its week in calendar.yaml.")
