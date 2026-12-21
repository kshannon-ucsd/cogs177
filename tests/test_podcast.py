"""Podcast links fill in automatically once links.yaml has the course podcast URL.

Builds a copy of the site with that URL set, one day with its own podcast URL and one class marked
`recorded: false`. Then checks every podcast link on the home page against the rules in conftest.day_links.
"""

from html.parser import HTMLParser

import pytest
import yaml

from conftest import build_copy, copy_site, day_links

TODAY = "2027-02-05"   # The day after the midterm, so there are past days, a past exam and later days to check.
BASE = "https://podcast.example.test/watch/wi27/cogs177_a00/"   # The trailing slash checks that the site removes it.
OWN = "https://podcast.example.test/own-link"


class _DayLinks(HTMLParser):
    """Collect the links and dates on the home page.

    days holds the a[data-link] hrefs of each article[data-date], course holds the a[data-course-link] hrefs,
    and updated holds each week's data-updated.
    """

    def __init__(self):
        super().__init__()
        self.day, self.days, self.course = None, {}, {}
        self.week, self.updated = None, {}

    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        if tag == "section" and "data-week" in a:
            self.week = int(a["data-week"])
        elif tag == "span" and "data-updated" in a:
            self.updated[self.week] = a["data-updated"]
        elif tag == "article" and "data-date" in a:
            self.day = a["data-date"]
            self.days[self.day] = {}
        elif tag == "a" and "data-link" in a and self.day:
            self.days[self.day][a["data-link"]] = a.get("href", "#")   # A link with no href isn't posted yet.
        elif tag == "a" and "data-course-link" in a:
            self.course[a["data-course-link"]] = a.get("href")

    def handle_endtag(self, tag):
        if tag == "article":
            self.day = None


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    """Copy the site, fill in podcast data and build it as of TODAY. Returns (term data, parsed home page)."""
    tmp = tmp_path_factory.mktemp("podcast")
    src = copy_site(tmp / "src")

    folder = src / "data" / yaml.safe_load((src / "hugo.yaml").read_text())["params"]["term"]
    term = {n: yaml.safe_load((folder / f"{n}.yaml").read_text()) for n in ("calendar", "links", "course")}
    days = [d for w in term["calendar"] for d in w["days"]]
    term["links"]["course"]["podcast"] = BASE
    term["links"]["days"][days[3]["date"]]["podcast"] = OWN   # The 4th class gets its own link.
    days[1]["recorded"] = False                                 # The 2nd class isn't recorded.
    for n in ("calendar", "links"):
        (folder / f"{n}.yaml").write_text(yaml.safe_dump(term[n], allow_unicode=True, sort_keys=False))

    parser = _DayLinks()
    parser.feed(build_copy(src, tmp / "out", TODAY))
    return term, parser


def test_podcast_links_follow_the_rules(built):
    term, page = built
    expected = day_links(term, TODAY)
    for w in term["calendar"]:
        for d in w["days"]:
            got = page.days[d["date"]].get("podcast")
            if d["type"] == "exam" and expected[d["date"]]["podcast"] == "#":
                assert got is None, f"{d['date']}: expected no podcast link, got {got!r}"
            else:
                assert got == expected[d["date"]]["podcast"], f"{d['date']}: {got!r} != {expected[d['date']]['podcast']!r}"


def test_podcast_numbers(built):
    term, page = built
    days = [d for w in term["calendar"] for d in w["days"]]
    base = BASE.rstrip("/")
    assert page.days[days[0]["date"]]["podcast"] == f"{base}/1"
    assert page.days[days[1]["date"]]["podcast"] == "#", "a class marked recorded: false gets no link"
    assert page.days[days[2]["date"]]["podcast"] == f"{base}/2", "numbers skip the unrecorded class"
    assert page.days[days[3]["date"]]["podcast"] == OWN, "a day's own link wins"
    later = [d for d in days if d["date"] > TODAY and d["type"] != "exam"]
    assert later and all(page.days[d["date"]]["podcast"] == "#" for d in later), "no link before the class"
    exams = [d for d in days if d["type"] == "exam" and d["date"] <= TODAY]
    assert exams and all("podcast" not in page.days[d["date"]] for d in exams), "exam days get no podcast link"
    assert page.course["podcast"] == BASE, "the top bar links to the course podcast page"


def test_a_podcast_link_dates_its_week(built):
    """This copy has no git history, so a week's "Last updated" is its latest class day with a podcast link."""
    term, page = built
    for w in term["calendar"]:
        podcasts = [d["date"] for d in w["days"] if page.days[d["date"]].get("podcast", "#") != "#"]
        assert page.updated.get(w["week"]) == (max(podcasts) if podcasts else None), f"week {w['week']}"
