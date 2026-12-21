"""Find when each week's material last changed in git, for pixi run updated.

Writes _build/updated.json, for example {"2": "2027-01-11", "3": "2026-12-01"}, with dates in the
site's time zone. A week's material is:
  - its class days in links.yaml: slides, podcast and papers
  - its entry in calendar.yaml, except `week` and `release`, because moving a week's dates isn't new material
  - its demo folders in content/demos/ and its notebook in notebooks/
A week's date is the newest commit that changed any of these lines or files. Uncommitted edits count as today.

The home page shows "Last updated" only on weeks that have something in them, so a week nobody has
filled in shows no date. That rule is in layouts/_partials/schedule/updated.html.
This needs the full git history, so CI checks out with fetch-depth: 0.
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
NOT_MATERIAL = {"week", "release"}


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def line_times(path):
    """Return the commit time of each line of a file as {line number: unix time}, counting from 1.

    Uncommitted lines get the current time.
    """
    result = git("blame", "--line-porcelain", "--", str(path.relative_to(ROOT)))
    if result.returncode != 0:   # The file isn't in git yet, so every line is new.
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
    """Return the line numbers, counting from 1, from YAML node first to the end of node last.

    first is usually a key and last its value. Blank and comment-only lines are left out.
    text is the file's lines.
    """
    # A block value ends at the start of the next key's line, so that line isn't part of it. A value
    # that ends partway along a line, like a one-line { ... } entry, keeps that line.
    end = last.end_mark.line
    if end >= len(text) or not text[end][:last.end_mark.column].strip():
        end -= 1
    span = range(first.start_mark.line + 1, max(end, first.start_mark.line) + 2)
    return [n for n in span if text[n - 1].strip() and not text[n - 1].lstrip().startswith("#")]


def path_time(path):
    """Return the newest commit time of a file or folder.

    Returns the current time if it has uncommitted changes, or None if it isn't in git.
    """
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
