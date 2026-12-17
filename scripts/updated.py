"""pixi run updated: when each week's material last changed, from git. Writes _build/updated.json,
e.g. {"2": "2027-01-11", "3": "2026-12-01"} (dates in the site's time zone).

A week's material is:
  - its class days in links.yaml (slides, podcast and papers)
  - its entry in calendar.yaml, except `week`, `release` and `visible` (opening a week is not new material)
  - its demo folders (content/demos/<demo>/) and its notebook (notebooks/<name>.ipynb)
The date is the newest commit that changed any of these lines or files. Edits not yet committed count as today.

The home page shows "Last updated" only on open weeks that have something to open
(layouts/_partials/schedule/updated.html), so a week nobody has filled in shows no date.
Needs the full git history: CI checks out with fetch-depth: 0.
"""

import datetime
import json
import subprocess
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "_build" / "updated.json"
NOT_MATERIAL = {"week", "release", "visible"}


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def line_times(path):
    """Commit time of every line of a file, 1-based: {line: unix time}. Uncommitted lines get the current time."""
    result = git("blame", "--line-porcelain", "--", str(path.relative_to(ROOT)))
    if result.returncode != 0:   # not in git yet: every line is new
        now = int(datetime.datetime.now().timestamp())
        return {n: now for n in range(1, len(path.read_text().splitlines()) + 1)}
    times, line = {}, None
    for row in result.stdout.splitlines():
        parts = row.split()
        if len(parts) >= 3 and len(parts[0]) == 40 and all(c in "0123456789abcdef" for c in parts[0]):
            line = int(parts[2])
        elif row.startswith("committer-time "):
            times[line] = int(parts[1])
    return times


def lines(first, last, text):
    """1-based numbers of the lines from YAML node first (e.g. a key) to the end of node last (e.g. its
    value), leaving out blank and comment-only lines. text: the file's lines."""
    # A block value ends where the next key starts: that line belongs to the next key, unless the
    # value ended partway along it (a one-line { ... } entry).
    end = last.end_mark.line
    if end >= len(text) or not text[end][:last.end_mark.column].strip():
        end -= 1
    span = range(first.start_mark.line + 1, max(end, first.start_mark.line) + 2)
    return [n for n in span if text[n - 1].strip() and not text[n - 1].lstrip().startswith("#")]


def path_time(path):
    """Newest commit time of a file or folder; the current time if it has uncommitted changes. None if not in git."""
    rel = str(path.relative_to(ROOT))
    if git("status", "--porcelain", "--", rel).stdout.strip():
        return int(datetime.datetime.now().timestamp())
    out = git("log", "-1", "--format=%ct", "--", rel).stdout.strip()
    return int(out) if out else None


def main():
    site = yaml.safe_load((ROOT / "hugo.yaml").read_text())
    zone = ZoneInfo(site.get("timeZone", "UTC"))
    folder = ROOT / "data" / site["params"]["term"]
    OUT.parent.mkdir(exist_ok=True)

    if git("rev-parse", "--git-dir").returncode != 0:
        OUT.write_text("{}\n")
        print("updated.py: not a git repository, so no week shows a last-updated date", file=sys.stderr)
        return

    cal_path, links_path = folder / "calendar.yaml", folder / "links.yaml"
    cal_times, links_times = line_times(cal_path), line_times(links_path)

    # Lines of each class day in links.yaml, by date.
    day_lines = {}
    links_text = links_path.read_text()
    for key, value in yaml.compose(links_text).value:
        if key.value == "days":
            day_lines = {k.value: lines(k, v, links_text.splitlines()) for k, v in value.value}

    cal_text = cal_path.read_text()
    weeks, nodes = yaml.safe_load(cal_text), yaml.compose(cal_text).value
    dates = {}
    for week, node in zip(weeks, nodes):
        times = []
        for key, value in node.value:
            if key.value not in NOT_MATERIAL:
                times += [cal_times.get(n) for n in lines(key, value, cal_text.splitlines())]
        for day in week["days"]:
            times += [links_times.get(n) for n in day_lines.get(str(day["date"]), ())]
            if day.get("demo"):
                times.append(path_time(ROOT / "content" / "demos" / str(day["demo"])))
        if week.get("notebook"):
            notebook = ROOT / "notebooks" / f"{week['notebook']}.ipynb"
            if notebook.exists():
                times.append(path_time(notebook))
        times = [t for t in times if t]
        if times:
            dates[str(week["week"])] = datetime.datetime.fromtimestamp(max(times), zone).date().isoformat()

    OUT.write_text(json.dumps(dates, indent=2) + "\n")


if __name__ == "__main__":
    main()
