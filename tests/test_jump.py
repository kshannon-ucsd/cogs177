"""The "Jump to this week" button finds the right week. The ?today= parameter pretends it's another day."""

import pytest
from playwright.sync_api import expect

from conftest import JUMP_CASES


def test_jump_is_a_link(static_page, site):
    static_page.goto(site.url)
    expect(static_page.locator("a#jump-to-week[data-jump]")).to_have_count(1)


@pytest.mark.parametrize("today,week", JUMP_CASES)
def test_jump_to_current_week(page, site, today, week):
    page.goto(f"{site.url}?today={today}")
    page.locator("#jump-to-week").click()
    target = page.locator(f"section#week-{week}")
    expect(target).to_have_attribute("data-current", "true")
    expect(page.locator('[data-current="true"]')).to_have_count(1)
    expect(target).to_be_in_viewport()
