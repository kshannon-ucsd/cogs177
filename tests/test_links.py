"""Every internal link and asset on the site's pages points at a file that was built.

Links to "#", same-page "#fragment" links, mailto: links and external links are allowed. A link to
another page with a #fragment must point at an id on that page. JupyterLite's own pages in lab/ are skipped.
"""

from urllib.parse import urljoin, urlsplit

from conftest import BASE_PATH, elements

SKIP_SCHEMES = ("mailto:", "tel:", "javascript:", "data:")


def _ids(path):
    return {attrs["id"] for _, attrs in elements(path) if "id" in attrs}


def test_internal_links_resolve(site):
    host = urlsplit(site.url).netloc
    problems = []
    for page in site.html_pages():
        page_url = site.url_of(page)
        for tag, attrs in elements(page):
            for attr in ("href", "src"):
                value = attrs.get(attr)
                if value is None or value.startswith("#") or value.startswith(SKIP_SCHEMES):
                    continue
                url = urlsplit(urljoin(page_url, value))
                if url.netloc != host:
                    continue  # external
                where = f"{page.relative_to(site.root)}: <{tag} {attr}={value!r}>"
                if not url.path.startswith(BASE_PATH):
                    problems.append(f"{where} points outside {BASE_PATH}")
                    continue
                target = site.file_for(url.path)
                if target is None:
                    problems.append(f"{where} has no built file")
                elif url.fragment and target.suffix == ".html" and url.fragment not in _ids(target):
                    problems.append(f"{where}: no id={url.fragment!r} on {target.relative_to(site.root)}")
    assert not problems, "broken internal links:\n" + "\n".join(problems)


def test_crawl_found_pages(site):
    assert len(site.html_pages()) >= 4, "expected at least home, syllabus, student-lab and a demo"
