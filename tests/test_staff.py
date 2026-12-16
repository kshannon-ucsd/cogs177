"""The Staff page has one card per person in staff.yaml, with photo, office hours and bio.
The home page names the staff but shows no photos."""

import pytest
from playwright.sync_api import expect


@pytest.fixture
def staff_page(static_page, site):
    static_page.goto(f"{site.url}staff/")
    return static_page


def test_one_card_per_person(staff_page, term):
    people = term["staff"]
    cards = staff_page.locator("[data-staffer]")
    expect(cards).to_have_count(len(people))
    for card, person in zip(cards.all(), people):
        expect(card.locator("h2")).to_contain_text(person["name"])
        expect(card).to_contain_text(person["role"])
        if person.get("photo"):
            photo = card.locator("img[data-staff-photo]")
            expect(photo).to_have_count(1)
            assert photo.evaluate("img => img.complete && img.naturalWidth > 0"), f"{person['name']}: photo did not load"
        for hours in person.get("office_hours") or []:
            expect(card.locator("[data-staff-hours]")).to_contain_text(hours["when"])
        if person.get("description"):
            expect(card.locator("[data-staff-bio]")).to_contain_text(person["description"])


def test_home_names_staff_without_photos(static_page, site, term):
    static_page.goto(site.url)
    header = static_page.locator("[data-course-header]")
    for person in term["staff"]:
        expect(header).to_contain_text(person["name"])
    expect(static_page.locator("main img")).to_have_count(0)
