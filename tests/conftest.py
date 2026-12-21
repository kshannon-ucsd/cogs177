"""Shared setup for the system tests, which build the real site with Hugo, serve it on localhost and check it.

Run every test with `pixi run -e test test`. The JupyterLite test needs the network. To skip it, run
`pixi run -e test test -m "not slow"`.

The values that change each term are in the block below. Everything else is read from data/<term>/,
so a new term only needs new dates and names here.
"""

import functools
import http.server
import os
import re
import shutil
import subprocess
import threading
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

import pytest
import yaml
from playwright.sync_api import sync_playwright

# --- Winter 2027. Update these when params.term in hugo.yaml changes. ----------------------------
NOW = "2027-01-20"          # "Today" for the test build, in week 3. Podcast links exist up to this day.
JUMP_CASES = [("2027-02-17", 7), ("2026-12-01", 1), ("2027-04-01", 10)]  # A ?today= date and the week it should jump to.
DEMO = "rat-in-a-box"       # the demo the browser tests drive
NOTEBOOKS = ["extra-credit-notebook-1", "extra-credit-notebook-2"]   # The JupyterLite test runs each one.
NOTEBOOK = NOTEBOOKS[0]     # the notebook the Student Lab tests use
# -------------------------------------------------------------------------------------------------

ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS = ROOT / "_test"  # Screenshots and PDFs go here. CI uploads this folder when a test fails.
BASE_PATH = "/cogs177/"
_PARAMS = yaml.safe_load((ROOT / "hugo.yaml").read_text())["params"]


def pytest_configure(config):
    config.addinivalue_line("markers", "slow: runs a notebook in JupyterLite (minutes); skip with -m 'not slow'")


# --- Term data ---------------------------------------------------------------------------------

@pytest.fixture(scope="session")
def term():
    """The term's data from data/<term>/, as {"calendar": ..., "links": ..., "course": ..., "staff": ...}."""
    folder = ROOT / "data" / _PARAMS["term"]
    return {name: yaml.safe_load((folder / f"{name}.yaml").read_text()) for name in ("calendar", "links", "course", "staff")}


def day_links(term, today):
    """Return the expected slides and podcast href of every class day, by date. "#" means not posted.

    This follows the same rules as layouts/_partials/day-links.html. A URL in links.yaml comes first.
    If there isn't one, the day has come and the course podcast URL is set, the podcast link is
    <course podcast>/<n>, where n counts the recorded class days. Exam days get no automatic podcast link.
    """
    links = term["links"]
    base = (links["course"].get("podcast") or "").strip().rstrip("/")
    expected, n = {}, 0
    for week in term["calendar"]:
        for d in week["days"]:
            date = str(d["date"])
            own = links["days"].get(date) or {}
            hrefs = {kind: (own.get(kind) or "").strip() or "#" for kind in ("slides", "podcast")}
            if d.get("recorded", True) is not False:
                n += 1
                if hrefs["podcast"] == "#" and base and d["type"] != "exam" and date <= today:
                    hrefs["podcast"] = f"{base}/{n}"
            expected[date] = hrefs
    return expected


def day_papers(term, date):
    """Return the papers the site shows for a class day, as {"required": [...], "recommended": [...]}.

    The site shows only papers that have a title.
    """
    own = term["links"]["days"].get(str(date)) or {}
    return {key: [p for p in own.get(key) or [] if str(p.get("title") or "").strip()] for key in ("required", "recommended")}


# --- Building and serving ------------------------------------------------------------------------

@dataclass
class Site:
    root: Path    # The built files, served at url.
    url: str      # http://127.0.0.1:<port>/cogs177/
    today: str    # The HUGO_PARAMS_NOW date this build used.

    def html_pages(self):
        """Return every built .html page except JupyterLite's."""
        return sorted(p for p in self.root.rglob("*.html") if p.relative_to(self.root).parts[0] != "lab")

    def url_of(self, path):
        rel = path.relative_to(self.root).as_posix()
        return self.url + re.sub(r"(^|/)index\.html$", r"\1", rel)

    def file_for(self, url_path):
        """Return the file that a URL path under /cogs177/ is served from, or None."""
        target = self.root / unquote(url_path[len(BASE_PATH):])
        if url_path.endswith("/") or target.is_dir():
            target = target / "index.html"
        return target if target.is_file() else None


class _Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".wasm": "application/wasm", ".mjs": "text/javascript", ".ipynb": "application/json"}

    def log_message(self, *args):
        pass


class _Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # JupyterLite fetches dozens of files at once, and the default of 5 drops connections.


# --- A copy of the site, for tests that change its data or history -----------------------------

_COPY_SKIP = (".git", ".pixi", "node_modules", "_build", "public", "_test", "resources", ".claude",
              "notes", "planning", "__pycache__", ".hugo_build.lock", "hugo_stats.json")


def copy_site(dest):
    """Copy the site's source to dest, without git history, build output or tools.

    node_modules, which holds Tailwind, is linked instead of copied. Nothing else is linked, because Hugo
    refuses to run Node on files linked from outside the site.
    """
    shutil.copytree(ROOT, dest, ignore=shutil.ignore_patterns(*_COPY_SKIP))
    if (ROOT / "node_modules").exists():
        (dest / "node_modules").symlink_to(ROOT / "node_modules")
    return dest


def build_copy(src, out, today):
    """Build a copied site into out as of today, and fail on any error or warning.

    Returns the home page HTML.
    """
    env = {**os.environ, "HUGO_PARAMS_NOW": today}
    result = subprocess.run(["hugo", "build", "--baseURL", "http://example.test/cogs177/", "--destination", str(out)],
                            cwd=src, env=env, capture_output=True, text=True)
    log = result.stdout + result.stderr
    assert result.returncode == 0 and "WARN" not in log and "ERROR" not in log, log
    return (out / "index.html").read_text()


# --- Builds served on localhost ------------------------------------------------------------------

@pytest.fixture(scope="session")
def lab_build():
    result = subprocess.run(["bash", "scripts/build-lab.sh"], cwd=ROOT, capture_output=True, text=True)
    if result.returncode != 0:
        pytest.fail(f"scripts/build-lab.sh failed:\n{result.stdout}{result.stderr}", pytrace=False)


def _serve_build(tmp, today):
    """Bind a free port, build the site for that URL into <tmp>/site/cogs177/ and serve <tmp>/site."""
    served = tmp / "site"
    server = _Server(("127.0.0.1", 0), functools.partial(_Handler, directory=str(served)))
    url = f"http://127.0.0.1:{server.server_address[1]}{BASE_PATH}"
    env = {**os.environ, "HUGO_PARAMS_NOW": today}
    result = subprocess.run(
        ["hugo", "build", "--minify", "--baseURL", url, "--destination", str(served / BASE_PATH.strip("/"))],
        cwd=ROOT, env=env, capture_output=True, text=True,
    )
    log = result.stdout + result.stderr
    if result.returncode != 0 or re.search(r"^(ERROR|WARN)", log, re.MULTILINE):
        server.server_close()
        pytest.fail(f"Hugo build (today={today}) failed or printed warnings:\n{log}", pytrace=False)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, Site(served / BASE_PATH.strip("/"), url, today)


@pytest.fixture(scope="session")
def site(lab_build, tmp_path_factory):
    """The site as students see it on NOW."""
    server, built = _serve_build(tmp_path_factory.mktemp("site"), NOW)
    yield built
    server.shutdown()


# --- Reading built HTML without a browser --------------------------------------------------------

class _Elements(HTMLParser):
    def __init__(self):
        super().__init__()
        self.elements = []  # (tag, {attr: value})

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, {k: v or "" for k, v in attrs}))


@functools.cache
def elements(path):
    """Return every start tag in a built HTML file as (tag, attrs)."""
    parser = _Elements()
    parser.feed(Path(path).read_text())
    return parser.elements


# --- Browser -----------------------------------------------------------------------------------

@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item, call):
    report = yield
    setattr(item, f"rep_{report.when}", report)
    return report


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


def _open_page(browser, request, javascript):
    """Open a new page that records console errors from the site's own pages and ignores JupyterLite's."""
    context = browser.new_context(java_script_enabled=javascript, viewport={"width": 1280, "height": 800})
    page = context.new_page()
    errors = []

    def ours():
        return f"{BASE_PATH}lab/" not in page.url

    page.on("console", lambda msg: msg.type == "error" and ours() and errors.append(f"{page.url}: {msg.text}"))
    page.on("pageerror", lambda exc: ours() and errors.append(f"{page.url}: {exc}"))
    yield page
    rep = getattr(request.node, "rep_call", None)
    if rep is not None and rep.failed:
        ARTIFACTS.mkdir(exist_ok=True)
        name = re.sub(r"[^\w.-]+", "_", request.node.name)
        page.screenshot(path=ARTIFACTS / f"{name}.png", full_page=True)
    context.close()
    assert not errors, "console errors:\n" + "\n".join(errors)


@pytest.fixture
def page(browser, request):
    """A browser page with JavaScript on."""
    yield from _open_page(browser, request, javascript=True)


@pytest.fixture
def static_page(browser, request):
    """A browser page with JavaScript off, to check the HTML exactly as Hugo built it."""
    yield from _open_page(browser, request, javascript=False)
