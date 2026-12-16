"""The site builds without Hugo errors or warnings (the site fixture fails otherwise), and the key pages exist."""

from urllib.request import urlopen

import pytest

from conftest import DEMO

KEY_PAGES = ["index.html", "syllabus/index.html", "student-lab/index.html", f"demos/{DEMO}/index.html", "lab/index.html"]


@pytest.mark.parametrize("path", KEY_PAGES)
def test_key_page_is_built(site, path):
    assert (site.root / path).is_file(), f"{path} is missing from the build"


def test_home_is_served(site):
    with urlopen(site.url) as response:
        assert response.status == 200
        assert b"<html" in response.read().lower()


def test_closed_week_build_is_clean(closed_site):
    assert (closed_site.root / "index.html").is_file()
