"""The home schedule as Hugo built it (JavaScript off), checked against calendar.yaml and links.yaml.

Open weeks have slides, podcast and readings links on every day (exam days: only the ones filled in);
closed weeks have no links at all. Runs on both builds, so both "today" dates are checked.
"""

from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from conftest import day_links, is_open

DAY_LINKS = ["slides", "podcast", "readings"]


@pytest.fixture
def home(static_page, any_site):
    static_page.goto(any_site.url)
    return static_page


def _days(term):
    return [d for w in term["calendar"] for d in w["days"]]


def test_every_week_and_day(home, term):
    expect(home.locator("section[data-week]")).to_have_count(len(term["calendar"]))
    expect(home.locator("article[data-date]")).to_have_count(len(_days(term)))
    for w in term["calendar"]:
        section = home.locator(f"section#week-{w['week']}")
        expect(section).to_have_attribute("data-week", str(w["week"]))
        assert section.get_attribute("data-start") and section.get_attribute("data-end"), f"week {w['week']}"
        for d in w["days"]:
            expect(section.locator(f'article[data-date="{d["date"]}"]')).to_have_attribute("data-type", d["type"])


def test_exam_days(home, term):
    exams = [str(e["date"]) for e in term["course"]["exams"]]
    assert len(exams) == 2
    for date in exams:
        expect(home.locator(f'article[data-date="{date}"]')).to_have_attribute("data-type", "exam")


def test_links_only_in_open_weeks(home, any_site, term):
    expected = day_links(term, any_site.today)
    for w in term["calendar"]:
        section = home.locator(f"section#week-{w['week']}")
        if is_open(w, any_site.today):
            expect(section).to_have_attribute("data-open", "true")
            for d in w["days"]:
                day = section.locator(f'article[data-date="{d["date"]}"]')
                for kind in DAY_LINKS:
                    href = expected[d["date"]][kind]
                    link = day.locator(f'a[data-link="{kind}"]')
                    if d["type"] == "exam" and href == "#":
                        expect(link).to_have_count(0)
                        continue
                    expect(link).to_have_count(1)
                    expect(link).to_have_attribute("href", href)
        else:
            expect(section).to_have_attribute("data-open", "false")
            expect(section.locator("a[data-link]")).to_have_count(0)
            expect(section.locator("[data-opens]")).not_to_have_count(0)


def test_demo_and_notebook_links(static_page, site, term):
    static_page.goto(site.url)
    checked = 0
    for w in term["calendar"]:
        if not is_open(w, site.today):
            continue
        section = static_page.locator(f"section#week-{w['week']}")
        hrefs = {kind: [urljoin(site.url, a.get_attribute("href")) for a in section.locator(f'a[data-link="{kind}"]').all()]
                 for kind in ("demo", "notebook")}
        if w.get("notebook"):
            assert f"{site.url}student-lab/#nb-{w['notebook']}" in hrefs["notebook"], f"week {w['week']}: {hrefs}"
            checked += 1
        for d in w["days"]:
            if d.get("demo"):
                assert f"{site.url}demos/{d['demo']}/" in hrefs["demo"], f"week {w['week']}: {hrefs}"
                checked += 1
    assert checked >= 2, f"expected a demo and a notebook in an open week on {site.today}"
