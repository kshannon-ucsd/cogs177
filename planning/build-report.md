# Build report: `initial-dev-work`

2026-12-16. Built from [PLAN.md](PLAN.md). Nothing has been pushed.

## What's built

- **Home page:** the whole course, week by week, with a **Jump to this week** button that finds the current week in the browser.
  - Each Tue/Thu shows a LEC, REVIEW or EXAM badge, the title, and Slides · Podcast · Readings links.
  - A class day with a demo also links to it.
  - Weeks that haven't opened show only their dates and titles, plus an "Opens Sun …" badge.
- **Demo:** *Rat in a box: place cells*, on a shared engine (`assets/ts/ratlib/`).
  - Presets (1 Small fields, 2 Big fields, 3 New room), sliders, reset and play/pause, keyboard keys, a run sheet, and presenter mode (`?present=1`).
  - `pixi run new-demo <name>` scaffolds the next demo.
- **Student Lab:** a page listing notebooks by week, and JupyterLite at `/lab/`.
  - One notebook, `place-cells`, built on a template for non-technical students.
  - `pixi run new-notebook <name>` starts the next one.
- **Syllabus:** a stub. Staff, office hours and exam dates come from `course.yaml`; the rest is TODO.
- **Links:** every URL is in `data/wi27/links.yaml`. Empty links point to `#` and show grey as "not posted yet".
  - `params.term` in `hugo.yaml` is the one place that picks the term folder.
- **Checks and tests:**
  - `pixi run check`: forbidden files (`.tex`, solution, answer key, roster), PDF licences, data consistency, and every notebook run top to bottom.
  - 34 system tests that build the site, serve it under `/cogs177/`, and drive headless Chrome.
- **GitHub Actions:**
  - `ci.yml`: checks and tests on every push and pull request.
  - `pages.yml`: deploys on push to `main` and nightly at 00:10 and 06:10 Pacific. The nightly run is what opens weeks.

## Results

| Check | Result |
|---|---|
| `pixi run check` | All passed |
| `pixi run -e test test` | **34 passed** in about 25 s, including the slow JupyterLite test |
| Release dates | Built "as of" Jan 10, 16, 17 and 20: week 3 opens exactly on Sun Jan 17; closed weeks contain no links |
| Workflows | Valid YAML; pass `actionlint` |

**Student notebook flow,** tested in headless Chrome:
- **Open to figures:** about 9 s on the first run, including downloading Python and RatInABox (fast connection; campus Wi-Fi will be slower). Reruns take about 1 s.
- **Read-only:** edits run, Save is disabled, and closing then reopening gives the original.
- **Save As:** works, and typed answers survive a reload. Rough edge: the copy opens in a new tab, and the old tab asks "Save your work?". The instructions tell students to click Discard.
- **Printing:** out of the box, JupyterLite printed only the first screen. `lite/print.css` fixes it, and every cell and figure now prints. The slow test checks this.
- **Download .ipynb:** works.

Screenshots are in `notes/screenshots/` (gitignored, not committed).

## Differences from the plan

- The Student Lab URL is `/student-lab/`. JupyterLite itself stays at `/lab/`.
- `links.yaml` holds every URL, and `calendar.yaml` holds none, so the file you edit weekly is separate from the one set once per term.
- **Demo front matter quirks:** demo settings go under `defaults:`, not `params:`, because Hugo merges a `params:` key away. Names are written like `field_width`, because Hugo lowercases front matter keys.
- **Readings** are one link per class day for now. Wiring in `readings.csv` (citations, DOIs, free copies) comes later.
- **No "Demos" item in the nav,** to keep the site simple. Demos are linked from their class day, and `/demos/` lists them.

## Known limits

- **Future notebooks are public:** JupyterLite ships every notebook in `notebooks/` regardless of week (reachable under `/lab/files/`). Only the Student Lab page waits for the release date. As planned, reveal sets the pace; it isn't secrecy.
- **Browsers:** Save As and printing were tested in Chrome only, not yet in Safari or Firefox.
- **JupyterLite page patch:** `scripts/build-lab.sh` adds the print stylesheet to JupyterLite's own notebook page. If a JupyterLite update changes that page, the build fails loudly rather than shipping without print support.

## Not built yet (intentionally small first pass)

- Demos for weeks 1, 2 and 4–9. The engine and scaffold are ready.
- Notebooks after `place-cells`, including the planned week 1 "how notebooks work" notebook.
- Readings from the CSV, and the syllabus text.

## Installed on this Mac

- **pixi** in `~/.pixi/bin`, with your dotfiles' command (`PIXI_NO_PATH_UPDATE=1`, so `~/.zshrc` is untouched). The installer sent pixi's anonymous install ping.
- **Headless Chromium** for the tests, about 100 MB in `~/Library/Caches/ms-playwright/`.
- Per project, gitignored: `.pixi/` and `node_modules/`.

## For Kyle to fill in

- `data/wi27/course.yaml`: meeting time, room, office hours, staff emails; confirm Doug as instructor.
- `data/wi27/links.yaml`: Canvas, Gradescope, Piazza, Podcast. Add slides, podcast and readings links as they're posted.
- `content/syllabus.md`: grading and policies, once confirmed with Doug.

## To publish

1. Push `initial-dev-work`. CI runs the checks and all tests on GitHub.
2. Open a PR to `main` and merge it.
3. In the repo settings: Pages ▸ Source ▸ **GitHub Actions**. The merge to `main` then deploys to https://kshannon-ucsd.github.io/cogs177/.

## Cleanup waiting on your OK

The four agent worktrees under `.claude/worktrees/` (gitignored), and their `worktree-agent-*` branches, are still on disk. Every commit from them is already on `initial-dev-work`.
