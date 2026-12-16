"""Before its week opens, the demo and notebook are not reachable (the NOW_CLOSED build)."""

from playwright.sync_api import expect

from conftest import DEMO, NOTEBOOK, is_open


def _demo_week(term):
    return next(w for w in term["calendar"] if any(d.get("demo") == DEMO for d in w["days"]))


def test_week_is_closed_on_home(static_page, closed_site, term):
    week = _demo_week(term)
    assert not is_open(week, closed_site.today)
    static_page.goto(closed_site.url)
    section = static_page.locator(f"section#week-{week['week']}")
    expect(section).to_have_attribute("data-open", "false")
    expect(section.locator("a[data-link]")).to_have_count(0)
    expect(section.locator("[data-opens]")).not_to_have_count(0)


def test_demo_page_is_closed(static_page, closed_site):
    static_page.goto(f"{closed_site.url}demos/{DEMO}/")
    expect(static_page.locator("[data-demo-closed]")).not_to_have_count(0)
    expect(static_page.locator("canvas[data-canvas]")).to_have_count(0)


def test_notebook_card_has_no_links(static_page, closed_site):
    static_page.goto(f"{closed_site.url}student-lab/")
    card = static_page.locator(f"#nb-{NOTEBOOK}")
    expect(card).to_have_attribute("data-open", "false")
    expect(card.locator("a[data-action]")).to_have_count(0)
    expect(static_page.locator(f'a[href*="{NOTEBOOK}.ipynb"]')).to_have_count(0)
