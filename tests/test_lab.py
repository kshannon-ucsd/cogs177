"""Student Lab: an open week's notebook card links to JupyterLite and to the .ipynb download."""

from urllib.parse import parse_qs, urljoin, urlsplit
from urllib.request import urlopen

from playwright.sync_api import expect

from conftest import BASE_PATH, NOTEBOOK


def test_open_notebook_card(static_page, site):
    static_page.goto(f"{site.url}student-lab/")
    card = static_page.locator(f"#nb-{NOTEBOOK}")
    expect(card).to_have_attribute("data-notebook-card", NOTEBOOK)
    expect(card).to_have_attribute("data-open", "true")

    open_link = card.locator(f'a[data-action="open"][data-notebook="{NOTEBOOK}"]')
    expect(open_link).to_have_count(1)
    open_url = urlsplit(urljoin(static_page.url, open_link.get_attribute("href")))
    assert open_url.path.startswith(f"{BASE_PATH}lab/"), f"Open goes to {open_url.geturl()}, not JupyterLite"
    assert f"{NOTEBOOK}.ipynb" in open_url.geturl()

    # The notebook the Open link names is in the JupyterLite build (JupyterLite serves contents from files/).
    path = parse_qs(open_url.query).get("path", [f"{NOTEBOOK}.ipynb"])[0]
    assert (site.root / "lab" / "files" / path).is_file(), f"lab/files/{path} is not in the JupyterLite build"

    download = card.locator('a[data-action="download"]')
    expect(download).to_have_count(1)
    download_url = urljoin(static_page.url, download.get_attribute("href"))
    assert download_url.endswith(f"{NOTEBOOK}.ipynb")
    with urlopen(download_url) as response:
        assert response.status == 200
        assert b'"cells"' in response.read()
