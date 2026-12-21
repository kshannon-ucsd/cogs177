"""Build checks for pixi run check, which runs this file through scripts/check.sh.

Each check returns a list of problems, which is empty if it passed, or a string saying why it had
nothing to check. Every check runs, and then the script exits with 1 if any of them found a problem.
"""

import csv
import re
import subprocess
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
CELL_TIMEOUT = 600  # seconds per notebook cell

# Files that must never be in this public repo: LaTeX sources, since the exams are kept in cogs177-instructor,
# and anything named like a solution, answer key or roster. The pattern is matched against the whole path.
FORBIDDEN = re.compile(r"\.tex$|solution|answer[-_ ]?key|roster", re.IGNORECASE)

OPEN_LICENCE = re.compile(r"^(cc|public-domain$)", re.IGNORECASE)


def load_yaml(path):
    return yaml.safe_load(path.read_text()) or {}


def term():
    return load_yaml(ROOT / "hugo.yaml")["params"]["term"]


def forbidden_files():
    """Flag tracked files, and untracked files that git doesn't ignore, whose path matches FORBIDDEN."""
    out = subprocess.run(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        cwd=ROOT, check=True, capture_output=True, text=True,
    ).stdout
    hits = sorted({f for f in out.split("\0") if f and FORBIDDEN.search(f)})
    return [f"{f}: not allowed in this public repo (keep it in cogs177-instructor)" for f in hits]


def pdf_licences():
    pdfs = sorted((ROOT / "static/readings").rglob("*.pdf"))
    if not pdfs:
        return "no PDFs in static/readings/"
    csv_path = ROOT / "data" / term() / "readings.csv"
    rows = list(csv.DictReader(csv_path.open())) if csv_path.exists() else []
    licences = {Path(r.get("local_pdf") or "").name: (r.get("license") or "").strip() for r in rows}
    problems = []
    for pdf in pdfs:
        rel = pdf.relative_to(ROOT)
        licence = licences.get(pdf.name)
        if licence is None:
            problems.append(f"{rel}: no row in {csv_path.relative_to(ROOT)} has local_pdf {pdf.name}")
        elif not OPEN_LICENCE.match(licence):
            problems.append(f"{rel}: licence is {licence or 'empty'!r}; only cc-* or public-domain PDFs "
                            "may be in the repo (put the rest on Canvas)")
    return problems


def data_consistency():
    data = ROOT / "data" / term()
    calendar = load_yaml(data / "calendar.yaml") or []
    links_days = load_yaml(data / "links.yaml").get("days") or {}
    cal, lnk = f"data/{term()}/calendar.yaml", f"data/{term()}/links.yaml"
    problems = []

    dates = [str(d["date"]) for w in calendar for d in w.get("days") or []]
    if dates != sorted(dates):
        problems.append(f"{cal}: class days are not in date order (podcast links number them in order)")
    for date in sorted(set(dates)):
        if dates.count(date) > 1:
            problems.append(f"{cal}: {date} appears {dates.count(date)} times")
    link_dates = {str(k) for k in links_days}
    for date in sorted(set(dates) - link_dates):
        problems.append(f"{lnk}: no days entry for class day {date} (add a line for it)")
    for date in sorted(link_dates - set(dates)):
        problems.append(f"{lnk}: days entry {date} is not a class day in {cal}")
    problems += _readings(load_yaml(data / "links.yaml") or {}, lnk)

    for w in calendar:
        week = f"week {w.get('week')}"
        for d in w.get("days") or []:
            if slug := d.get("demo"):
                if not (ROOT / "content/demos" / slug / "index.md").exists():
                    problems.append(f"{cal}: {week}, {d['date']} uses demo {slug!r}, "
                                    f"but content/demos/{slug}/index.md does not exist")
        if slug := w.get("notebook"):
            if not (ROOT / "notebooks" / f"{slug}.ipynb").exists():
                problems.append(f"{cal}: {week} uses notebook {slug!r}, "
                                f"but notebooks/{slug}.ipynb does not exist")
    return problems


DAY_KEYS = ("slides", "podcast", "required", "recommended")
PAPER_KEYS = ("type", "name", "title", "journal", "url", "read")
PAPER_TYPES = ("review", "experimental")


def _readings(links, lnk):
    """Check that links.yaml's class days and papers use only the known keys and types.

    Every paper with anything filled in needs a title, because the site leaves out papers without one,
    and read must be a list of lines. This catches typos the site would skip without a warning, like
    `- Pages: 2-6`, where the colon turns the bullet into a mapping.
    """
    problems = []
    for date, entry in (links.get("days") or {}).items():
        where = f"{lnk}: {date}"
        if not isinstance(entry, dict):
            problems.append(f"{where}: expected {', '.join(DAY_KEYS)}")
            continue
        for key in sorted(set(entry) - set(DAY_KEYS)):
            problems.append(f"{where}: unknown key {key!r} (expected one of {', '.join(DAY_KEYS)})")
        for key in ("required", "recommended"):
            papers = entry.get(key) or []
            if not isinstance(papers, list):
                problems.append(f"{where}: {key} should be a list of papers (each starts with '- ')")
                continue
            for n, paper in enumerate(papers, 1):
                what = f"{where}: {key} paper {n}"
                if not isinstance(paper, dict):
                    problems.append(f"{what} should have {', '.join(PAPER_KEYS)}")
                    continue
                for k in sorted(set(paper) - set(PAPER_KEYS)):
                    problems.append(f"{what} has unknown key {k!r} (expected one of {', '.join(PAPER_KEYS)})")
                if any(paper.get(k) for k in PAPER_KEYS) and not paper.get("title"):
                    problems.append(f"{what} has no title, so the site leaves it out")
                if paper.get("type") and str(paper["type"]).lower() not in PAPER_TYPES:
                    problems.append(f"{what} has type {paper['type']!r} (expected {' or '.join(PAPER_TYPES)})")
                read = paper.get("read")
                if any(isinstance(line, (dict, list)) for line in (read if isinstance(read, list) else [read])):
                    problems.append(f"{what}: read should be one line or a list of parts "
                                    "(put a line with a colon in quotes)")
    return problems


def notebooks():
    paths = sorted(p for p in (ROOT / "notebooks").glob("*.ipynb") if p.name != "_template.ipynb")
    if not paths:
        return "no notebooks in notebooks/"
    import nbformat
    from nbclient import NotebookClient
    from nbclient.exceptions import CellExecutionError

    problems = []
    setups = {}   # Every notebook that has the 🔒 Setup cell must have the same one.
    for path in paths:
        nb = nbformat.read(path, as_version=4)
        setup = next((c.source for c in nb.cells if c.source.startswith("# 🔒 Setup")), None)
        if setup is not None:
            setups[path.name] = setup
    if len(set(setups.values())) > 1:
        problems.append("notebooks/: the 🔒 Setup cell differs between " + ", ".join(sorted(setups))
                        + " (keep it identical)")
    for path in paths:
        print(f"    running {path.relative_to(ROOT)} ...", flush=True)
        nb = nbformat.read(path, as_version=4)
        client = NotebookClient(nb, kernel_name="python3", timeout=CELL_TIMEOUT,
                                resources={"metadata": {"path": str(path.parent)}})
        try:
            client.execute()  # Runs a copy in memory and writes nothing back to the file.
        except CellExecutionError as e:
            problems.append(f"{path.relative_to(ROOT)}: a cell failed: {e.ename}: {e.evalue}")
        except Exception as e:  # For example, the kernel died or a cell timed out.
            problems.append(f"{path.relative_to(ROOT)}: {type(e).__name__}: {e}")
    return problems


CHECKS = [
    ("forbidden files", forbidden_files),
    ("PDF licences", pdf_licences),
    ("data consistency", data_consistency),
    ("notebooks run", notebooks),
]


def main():
    failed = 0
    for name, check in CHECKS:
        print(f"check: {name} ...", flush=True)
        result = check()
        if isinstance(result, str):
            print(f"  skipped: {result}")
        elif result:
            failed += len(result)
            print(f"  FAIL ({len(result)})")
            for problem in result:
                print(f"    - {problem}")
        else:
            print("  ok")
    if failed:
        print(f"\n{failed} problem(s). Fix them and run pixi run check again.")
        return 1
    print("\nAll checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
