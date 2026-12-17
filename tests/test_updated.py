"""An open week with something to open shows when its material last changed, from git.

Copies the site into a new git repository, commits on set dates, runs scripts/updated.py and builds
the site as of TODAY. Then checks each open week's "Last updated" date (rules: scripts/updated.py).
"""

import datetime
import os
import re
import subprocess
import sys
from zoneinfo import ZoneInfo

import pytest
import yaml

from conftest import DEMO, build_copy, copy_site, day_papers, is_open

TODAY = "2027-03-20"                  # every week open
FIRST = "2026-12-01T12:00:00-08:00"   # everything as it is now
LINK = "2027-01-11T20:00:00-08:00"    # a slides link (already Jan 12 in UTC: dates must be Pacific)
OPEN = "2027-01-20T09:00:00-08:00"    # the demo week forced open: opening a week is not new material


def _commit(src, when, message):
    env = {**os.environ, "GIT_AUTHOR_DATE": when, "GIT_COMMITTER_DATE": when}
    subprocess.run(["git", "add", "-A"], cwd=src, check=True)
    subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.test", "-c", "commit.gpgsign=false",
                    "commit", "-q", "--no-verify", "-m", message], cwd=src, env=env, check=True)


def _edit(path, old, new):
    text = path.read_text()
    assert text.count(old) == 1, f"{path.name}: {old!r}"
    path.write_text(text.replace(old, new))


def _papers_in_one_week(path, calendar):
    """Rewrite the copy's links.yaml so only the first week with papers keeps its class days as they are.
    Every other day becomes one line with nothing posted (the form _edit changes), so there are plenty of
    empty weeks however full the real links.yaml gets."""
    links = yaml.safe_load(path.read_text())
    days = links.get("days") or {}
    keep = next(([str(d["date"]) for d in w["days"]] for w in calendar
                 if any((days.get(str(d["date"])) or {}).get(k) for d in w["days"] for k in ("required", "recommended"))), [])
    lines = [yaml.safe_dump({k: v for k, v in links.items() if k != "days"}, allow_unicode=True, sort_keys=False).rstrip(),
             "days:"]
    for date, entry in days.items():
        if date in keep:
            lines.append(f'  "{date}":')
            lines += ["    " + line for line in
                      yaml.safe_dump(entry, allow_unicode=True, sort_keys=False, width=1000).splitlines()]
        else:
            lines.append(f'  "{date}": {{ slides: "", podcast: "" }}')
    path.write_text("\n".join(lines) + "\n")


def _only_one_demo(path):
    """Drop every demo link but DEMO's from the copy's calendar.yaml, so weeks without one stay empty."""
    text = re.sub(r", demo: (?!" + re.escape(DEMO) + r"\b)[\w-]+", "", path.read_text())
    path.write_text(text)


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    """Returns (weeks by role, {week number: data-updated or None} for the open weeks)."""
    tmp = tmp_path_factory.mktemp("updated")
    src = copy_site(tmp / "src")
    folder = src / "data" / yaml.safe_load((src / "hugo.yaml").read_text())["params"]["term"]
    _papers_in_one_week(folder / "links.yaml", yaml.safe_load((folder / "calendar.yaml").read_text()))
    _only_one_demo(folder / "calendar.yaml")
    term = {n: yaml.safe_load((folder / f"{n}.yaml").read_text()) for n in ("calendar", "links")}
    open_weeks = [w for w in term["calendar"] if is_open(w, TODAY)]
    def has_papers(w):
        return any(any(day_papers(term, d["date"]).values()) for d in w["days"])

    plain = [w for w in open_weeks if not w.get("notebook") and not has_papers(w)
             and not any(d.get("demo") for d in w["days"])]
    assert len(plain) >= 3, "needs three open weeks with no demo, notebook or papers"
    weeks = {"untouched": plain[0], "link": plain[1], "uncommitted": plain[2],
             "demo": next(w for w in open_weeks if any(d.get("demo") == DEMO for d in w["days"])),
             "papers": next((w for w in open_weeks if has_papers(w)), None)}

    subprocess.run(["git", "init", "-q"], cwd=src, check=True)
    _commit(src, FIRST, "everything")
    day = weeks["link"]["days"][0]["date"]
    _edit(folder / "links.yaml", f'"{day}": {{ slides: ""', f'"{day}": {{ slides: "https://example.test/slides"')
    _commit(src, LINK, "slides link")
    demo_week = weeks["demo"]
    _edit(folder / "calendar.yaml", f'release: "{demo_week["release"]}"\n  visible: auto',
          f'release: "{demo_week["release"]}"\n  visible: true')
    _commit(src, OPEN, "force the demo week open")
    day = weeks["uncommitted"]["days"][0]["date"]
    _edit(folder / "links.yaml", f'"{day}": {{ slides: ""', f'"{day}": {{ slides: "https://example.test/slides"')

    subprocess.run([sys.executable, "scripts/updated.py"], cwd=src, check=True)
    html = build_copy(src, tmp / "out", TODAY)
    found = {}
    for w in open_weeks:
        section = re.search(rf'<section id="week-{w["week"]}".*?</section>', html, re.DOTALL).group(0)
        match = re.search(r'data-updated="([^"]+)"[^>]*>Last updated <time[^>]*>([^<]+)</time>', section)
        found[w["week"]] = match.groups() if match else None
    return weeks, found


def test_a_week_with_nothing_to_open_shows_no_date(built):
    weeks, found = built
    assert found[weeks["untouched"]["week"]] is None


def test_a_new_link_dates_its_week_in_pacific_time(built):
    weeks, found = built
    assert found[weeks["link"]["week"]] == ("2027-01-11", "Jan 11")


def test_opening_a_week_is_not_an_update(built):
    weeks, found = built
    assert found[weeks["demo"]["week"]] == ("2026-12-01", "Dec 1")


def test_papers_without_links_count_as_material(built):
    weeks, found = built
    if weeks["papers"] is None:
        pytest.skip("no week has papers in links.yaml yet")
    assert found[weeks["papers"]["week"]] == ("2026-12-01", "Dec 1")


def test_uncommitted_edits_count_as_today(built):
    weeks, found = built
    today = datetime.datetime.now(ZoneInfo("America/Los_Angeles")).date()
    assert found[weeks["uncommitted"]["week"]][0] == today.isoformat()
