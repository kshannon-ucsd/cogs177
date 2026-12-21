"""Every page has the main nav and the four course links.

A course link has no href until links.yaml has its URL, and no page links to "#".
"""

from urllib.parse import urljoin

import pytest

from conftest import elements

NAV = {"home": "", "syllabus": "syllabus/", "lab": "student-lab/", "staff": "staff/"}
COURSE_LINKS = ["canvas", "gradescope", "piazza", "podcast"]


def _links(page, attr):
    return {attrs[attr]: attrs.get("href") for tag, attrs in elements(page) if tag == "a" and attr in attrs}


@pytest.fixture
def pages(site):
    return site.html_pages()


def test_main_nav_on_every_page(site, pages):
    for page in pages:
        nav = _links(page, "data-nav")
        for key, path in NAV.items():
            assert key in nav, f"{page.relative_to(site.root)}: no a[data-nav={key}]"
            assert urljoin(site.url_of(page), nav[key]) == site.url + path, (
                f"{page.relative_to(site.root)}: data-nav={key} goes to {nav[key]!r}, expected {site.url + path}")


def test_course_links_on_every_page(site, term, pages):
    course = term["links"]["course"]
    for page in pages:
        links = _links(page, "data-course-link")
        for key in COURSE_LINKS:
            expected = (course.get(key) or "").strip() or None
            assert key in links, f"{page.relative_to(site.root)}: no a[data-course-link={key}]"
            assert links[key] == expected, (
                f"{page.relative_to(site.root)}: {key} link is {links[key]!r}, links.yaml says {expected!r}")


def test_nothing_links_to_hash(site, pages):
    """Links not posted yet have no href at all, so a click never jumps to the top of the page."""
    for page in pages:
        bad = [attrs for tag, attrs in elements(page) if tag == "a" and attrs.get("href") == "#"]
        assert not bad, f"{page.relative_to(site.root)}: links to '#': {bad}"
