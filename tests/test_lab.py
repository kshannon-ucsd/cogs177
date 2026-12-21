"""On the Student Lab page, a week's notebook card links to JupyterLite and to the .ipynb download."""

from urllib.parse import parse_qs, urljoin, urlsplit
from urllib.request import urlopen

from playwright.sync_api import expect

from conftest import BASE_PATH, NOTEBOOK, elements


def test_open_notebook_card(static_page, site):
    static_page.goto(f"{site.url}student-lab/")
    card = static_page.locator(f"#nb-{NOTEBOOK}")
    expect(card).to_have_attribute("data-notebook-card", NOTEBOOK)

    open_link = card.locator(f'a[data-action="open"][data-notebook="{NOTEBOOK}"]')
    expect(open_link).to_have_count(1)
    open_url = urlsplit(urljoin(static_page.url, open_link.get_attribute("href")))
    assert open_url.path.startswith(f"{BASE_PATH}lab/"), f"Open goes to {open_url.geturl()}, not JupyterLite"
    assert f"{NOTEBOOK}.ipynb" in open_url.geturl()

    # The notebook that the Open link names is in the JupyterLite build, which serves notebooks from files/.
    path = parse_qs(open_url.query).get("path", [f"{NOTEBOOK}.ipynb"])[0]
    assert (site.root / "lab" / "files" / path).is_file(), f"lab/files/{path} is not in the JupyterLite build"

    download = card.locator('a[data-action="download"]')
    expect(download).to_have_count(1)
    download_url = urljoin(static_page.url, download.get_attribute("href"))
    assert download_url.endswith(f"{NOTEBOOK}.ipynb")
    with urlopen(download_url) as response:
        assert response.status == 200
        assert b'"cells"' in response.read()


def test_wip_notebook_card(site, term):
    """A notebook marked notebook_wip in calendar.yaml says WIP and has no links to open or download it."""
    wip = [w["notebook"] for w in term["calendar"] if w.get("notebook_wip")]
    page = site.root / "student-lab" / "index.html"
    html = page.read_text()
    for slug in wip:
        assert f"WIP -- {slug.replace('-', ' ').capitalize()} -- WIP" in html, f"{slug} is not titled WIP"
        links = [a for tag, a in elements(page) if tag == "a" and a.get("data-notebook") == slug]
        assert not links, f"WIP notebook {slug} still has links: {links}"
