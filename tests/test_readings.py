"""Each class day's papers (links.yaml days: required, suggested), with a PDF button and what to read in each.

Builds a copy of the site where week 1's first class day has four required papers (one posted with three
bullets, one not posted yet with one, one with no title and one with nothing to read yet) and one suggested
paper, and its second class day has none. Then checks how week 1 renders.
"""

import re

import pytest
import yaml
from playwright.sync_api import expect

from conftest import NOW_OPEN, build_copy, copy_site

POSTED = {"type": "review", "name": "Ada 2000", "title": "A posted paper", "journal": "Journal A",
          "url": "https://example.test/a.pdf", "read": ["**Abstract**", "Pages 3–6", "Figures 3, 5a–d"]}
UNPOSTED = {"type": "experimental", "name": "Bea et al. 2001", "title": "A paper not posted yet", "journal": "Journal B",
            "url": "", "read": "Whole paper"}   # one line on its own is one bullet
UNTITLED = {"type": "review", "name": "", "title": "", "journal": "", "url": "https://example.test/untitled.pdf",
            "read": ["Abstract"]}
NOTHING_YET = {"type": "review", "name": "Cy 2002", "title": "Nothing to read in it yet", "journal": "Journal C",
               "url": "https://example.test/c.pdf", "read": []}
SUGGESTED = {"type": "experimental", "name": "Di 2003", "title": "A suggested paper", "journal": "Journal D",
             "url": "https://example.test/d.pdf", "read": ["Whole paper"]}


@pytest.fixture(scope="module")
def week(tmp_path_factory, browser):
    """Week 1, as built, loaded on its own in a browser page. Returns (page, its first day, its second day)."""
    tmp = tmp_path_factory.mktemp("readings")
    src = copy_site(tmp / "src")
    folder = src / "data" / yaml.safe_load((src / "hugo.yaml").read_text())["params"]["term"]
    calendar = yaml.safe_load((folder / "calendar.yaml").read_text())
    links = yaml.safe_load((folder / "links.yaml").read_text())
    w = calendar[0]
    w["visible"] = True
    first, second = (str(d["date"]) for d in w["days"][:2])
    links["days"][first] = {"slides": "", "podcast": "", "required": [POSTED, UNPOSTED, UNTITLED, NOTHING_YET],
                            "suggested": [SUGGESTED]}
    links["days"][second] = {"slides": "", "podcast": "", "required": [], "suggested": []}
    for name, data in (("calendar", calendar), ("links", links)):
        (folder / f"{name}.yaml").write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False))

    html = build_copy(src, tmp / "out", NOW_OPEN)
    section = re.search(rf'<section id="week-{w["week"]}".*?</section>', html, re.DOTALL).group(0)
    page = browser.new_page()
    page.set_content(section)   # no stylesheets: the markup is what is checked
    yield page, page.locator(f'article[data-date="{first}"]'), page.locator(f'article[data-date="{second}"]')
    page.close()


def test_required_papers_in_order_without_the_untitled_one(week):
    _, first, _ = week
    papers = first.locator('[data-reading-list="required"] [data-paper]')
    expect(papers).to_have_count(3)
    for n, paper in enumerate((POSTED, UNPOSTED, NOTHING_YET)):
        expect(papers.nth(n)).to_have_attribute("data-paper", paper["type"])
        expect(papers.nth(n).locator("[data-paper-title]")).to_have_text(paper["title"])
        expect(papers.nth(n)).to_contain_text(f'{paper["name"]} · {paper["journal"]} · {paper["type"].capitalize()}')


def test_the_pdf_button_is_the_only_link_and_waits_for_its_url(week):
    _, first, _ = week
    posted, unposted = (first.locator('[data-reading-list="required"] [data-paper]').nth(n) for n in (0, 1))
    expect(posted.locator("a")).to_have_count(1)   # the title is not a link: the PDF button is
    pdf = posted.locator("a[data-pdf]")
    expect(pdf).to_have_text("PDF")
    expect(pdf).to_have_attribute("href", POSTED["url"])
    expect(pdf).to_have_attribute("target", "_blank")
    pdf = unposted.locator("a[data-pdf]")
    expect(pdf).to_have_attribute("aria-disabled", "true")
    assert pdf.get_attribute("href") is None


def test_what_to_read_is_one_bullet_per_line(week):
    _, first, _ = week
    posted, unposted, nothing_yet = (first.locator('[data-reading-list="required"] [data-paper]').nth(n)
                                     for n in (0, 1, 2))
    expect(posted.locator("[data-read] li")).to_have_text(["Abstract", "Pages 3–6", "Figures 3, 5a–d"])
    expect(posted.locator("[data-read] li strong")).to_have_text("Abstract")
    expect(unposted.locator("[data-read] li")).to_have_text(["Whole paper"])
    expect(nothing_yet.locator("[data-read]")).to_have_count(0)


def test_suggested_papers_have_their_own_list(week):
    _, first, _ = week
    papers = first.locator('[data-reading-list="suggested"] [data-paper]')
    expect(papers).to_have_count(1)
    expect(papers.locator("[data-paper-title]")).to_have_text(SUGGESTED["title"])
    expect(papers.locator("[data-read] li")).to_have_text(["Whole paper"])


def test_a_day_without_papers_has_a_readings_chip_and_no_lists(week):
    _, first, second = week
    expect(first.locator('a[data-link="readings"]')).to_have_count(0)
    expect(second.locator("[data-reading-list]")).to_have_count(0)
    chip = second.locator('a[data-link="readings"]')
    expect(chip).to_have_count(1)
    assert chip.get_attribute("href") is None
