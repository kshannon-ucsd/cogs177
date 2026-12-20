"""Slow: open each notebook from the Student Lab in JupyterLite, run every cell, and print it to PDF.

Needs the network (Pyodide and RatInABox download in the browser) and takes up to a few minutes.
Skip it with: pixi run -e test test -m "not slow"
"""

import json
import re
from urllib.parse import parse_qs, urljoin, urlsplit

import pytest
from playwright.sync_api import expect
from pypdf import PdfReader

from conftest import ARTIFACTS, NOTEBOOKS, elements

RUN_TIMEOUT = 240_000  # ms for every cell to finish, including installing RatInABox

# True once every non-empty code cell has run, or as soon as any output shows a traceback.
DONE_JS = """() => {
    const outputs = [...document.querySelectorAll('.jp-OutputArea-output')].map(o => o.textContent);
    if (outputs.some(t => t.includes('Traceback'))) return true;
    const cells = [...document.querySelectorAll('.jp-CodeCell')]
        .filter(c => (c.querySelector('.cm-content')?.textContent || '').trim());
    return cells.length > 0 && cells.every(c => /\\[\\d+\\]/.test(c.querySelector('.jp-InputPrompt').textContent));
}"""


def _open_url(site, notebook):
    page = site.root / "student-lab" / "index.html"
    for tag, attrs in elements(page):
        if attrs.get("data-action") == "open" and attrs.get("data-notebook") == notebook:
            if tag == "a":
                return urljoin(site.url + "student-lab/", attrs["href"])
            if attrs.get("aria-disabled") == "true":   # a WIP notebook: test it anyway, from the lab directly
                return f"{site.url}lab/notebooks/index.html?path={notebook}.ipynb"
    pytest.fail(f"no Open link for {notebook} on the Student Lab page")


def _last_markdown_words(notebook_file, count=8):
    """The last few words of the notebook's last markdown cell, letters and digits only."""
    cells = json.loads(notebook_file.read_text())["cells"]
    source = "".join(next(c for c in reversed(cells) if c["cell_type"] == "markdown")["source"])
    source = re.sub(r"\$[^$]*\$", " ", source)                 # math renders differently
    source = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", source)   # [text](url) -> text
    return "".join(re.findall(r"[A-Za-z0-9]+", source)[-count:]).lower()


@pytest.mark.slow
@pytest.mark.parametrize("notebook", NOTEBOOKS)
def test_notebook_runs_and_prints(page, site, notebook):
    open_url = _open_url(site, notebook)
    page.goto(open_url)
    page.locator(".jp-Notebook").wait_for(timeout=120_000)
    page.wait_for_timeout(2000)
    expect(page.locator(".jp-Dialog"), "a dialog opened over the notebook (kernel picker?)").to_have_count(0)

    page.get_by_role("menuitem", name="Run", exact=True).click()
    page.get_by_role("menuitem", name="Run All Cells", exact=True).click()
    page.locator(".jp-OutputArea-output img").first.wait_for(timeout=RUN_TIMEOUT)
    page.wait_for_function(DONE_JS, timeout=RUN_TIMEOUT)

    errors = [t for t in page.locator(".jp-OutputArea-output").all_text_contents() if "Traceback" in t or "🛑" in t]
    assert not errors, "a cell raised an error or a 🛑 settings message:\n" + errors[0][-2000:]

    ARTIFACTS.mkdir(exist_ok=True)
    pdf = ARTIFACTS / f"{notebook}.pdf"
    page.pdf(path=pdf)
    text = re.sub(r"[^A-Za-z0-9]", "", "".join(p.extract_text() for p in PdfReader(pdf).pages)).lower()
    path = parse_qs(urlsplit(open_url).query).get("path", [f"{notebook}.ipynb"])[0]
    words = _last_markdown_words(site.root / "lab" / "files" / path)
    assert words in text, f"the printed PDF ({pdf}) is missing the last markdown cell: printing cut the notebook short"
