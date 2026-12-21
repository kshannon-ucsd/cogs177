"""Each class day's papers from links.yaml. They show in one list, required first. Each has a tag, a PDF button
and what to read in it.

Builds a copy of the site where week 1's first class day has four required papers and one recommended paper.
One required paper is posted and has three parts to read, one isn't posted yet and is read whole, one has no
title, and one has nothing to read yet. The second class day has no papers. Then checks how week 1 renders.
"""

import re

import pytest
import yaml
from playwright.sync_api import expect

from conftest import NOW, build_copy, copy_site

POSTED = {"type": "review", "name": "Ada 2000", "title": "A posted paper", "journal": "Journal A",
          "url": "https://example.test/a.pdf", "read": ["**Abstract**", "Pages 3–6", "Figures 3, 5a–d"]}
UNPOSTED = {"type": "experimental", "name": "Bea et al. 2001", "title": "A paper not posted yet", "journal": "Journal B",
            "url": "", "read": "The whole paper"}
UNTITLED = {"type": "review", "name": "", "title": "", "journal": "", "url": "https://example.test/untitled.pdf",
            "read": ["Abstract"]}
NOTHING_YET = {"type": "review", "name": "Cy 2002", "title": "Nothing to read in it yet", "journal": "Journal C",
               "url": "https://example.test/c.pdf", "read": []}
RECOMMENDED = {"type": "", "name": "Di 2003", "title": "A recommended paper", "journal": "Journal D",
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
    first, second = (str(d["date"]) for d in w["days"][:2])
    links["days"][first] = {"slides": "", "podcast": "", "required": [POSTED, UNPOSTED, UNTITLED, NOTHING_YET],
                            "recommended": [RECOMMENDED]}
    links["days"][second] = {"slides": "", "podcast": "", "required": [], "recommended": []}
    for name, data in (("calendar", calendar), ("links", links)):
        (folder / f"{name}.yaml").write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False))

    html = build_copy(src, tmp / "out", NOW)
    section = re.search(rf'<section id="week-{w["week"]}".*?</section>', html, re.DOTALL).group(0)
    page = browser.new_page()
    page.set_content(section)   # no stylesheets: the markup is what is checked
    yield page, page.locator(f'article[data-date="{first}"]'), page.locator(f'article[data-date="{second}"]')
    page.close()


def test_one_list_required_first_without_the_untitled_one(week):
    _, first, _ = week
    papers = first.locator("[data-readings] [data-paper]")
    expect(papers).to_have_count(4)
    for n, (paper, reading, tag) in enumerate(((POSTED, "required", "Required"), (UNPOSTED, "required", "Required"),
                                               (NOTHING_YET, "required", "Required"),
                                               (RECOMMENDED, "recommended", "Recommended"))):
        expect(papers.nth(n)).to_have_attribute("data-reading", reading)
        expect(papers.nth(n).locator("[data-tag]")).to_have_text(tag)
        expect(papers.nth(n).locator("[data-paper-title]")).to_have_text(paper["title"])
        expect(papers.nth(n)).to_contain_text(f'{paper["name"]} · {paper["title"]}')


def test_journal_and_type_are_not_shown(week):
    _, first, _ = week
    posted, unposted = (first.locator("[data-readings] [data-paper]").nth(n) for n in (0, 1))
    expect(posted).not_to_contain_text("Journal A")
    expect(posted).not_to_contain_text("Review")
    expect(unposted).not_to_contain_text("Experimental")


def test_the_pdf_button_is_the_only_link_and_waits_for_its_url(week):
    _, first, _ = week
    posted, unposted = (first.locator("[data-readings] [data-paper]").nth(n) for n in (0, 1))
    expect(posted.locator("a")).to_have_count(1)   # the title is not a link: the PDF button is
    pdf = posted.locator("a[data-pdf]")
    expect(pdf).to_have_text("PDF")
    expect(pdf).to_have_attribute("href", POSTED["url"])
    expect(pdf).to_have_attribute("target", "_blank")
    pdf = unposted.locator("a[data-pdf]")
    expect(pdf).to_have_attribute("aria-disabled", "true")
    assert pdf.get_attribute("href") is None


def test_what_to_read_is_one_line_or_a_list_of_parts(week):
    _, first, _ = week
    posted, unposted, nothing_yet, recommended = (first.locator("[data-readings] [data-paper]").nth(n) for n in range(4))
    expect(posted.locator("[data-read]")).to_contain_text("Read these parts:")
    expect(posted.locator("[data-read] li")).to_have_text(["Abstract", "Pages 3–6", "Figures 3, 5a–d"])
    expect(posted.locator("[data-read] li strong")).to_have_text("Abstract")
    expect(unposted.locator("[data-read]")).to_have_text("Read: The whole paper")
    expect(unposted.locator("[data-read] li")).to_have_count(0)
    expect(nothing_yet.locator("[data-read]")).to_have_count(0)
    expect(recommended.locator("[data-read] li")).to_have_text(["Whole paper"])


def test_a_day_without_papers_has_a_readings_chip_and_no_list(week):
    _, first, second = week
    expect(first.locator('a[data-link="readings"]')).to_have_count(0)
    expect(second.locator("[data-readings]")).to_have_count(0)
    chip = second.locator('a[data-link="readings"]')
    expect(chip).to_have_count(1)
    assert chip.get_attribute("href") is None
