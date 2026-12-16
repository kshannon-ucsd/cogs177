# COGS 177 course site: plan

Draft for review, 2026-12-16.

**How this plan gets used**

1. Kyle does the "Before" steps in section 15.
2. Claude builds section 13 on the `initial-dev-work` branch, with parallel agents on separate parts and many small one-line commits. It does not push or change GitHub settings.
3. Kyle reviews with the "After" checklist, merges, and turns on GitHub Pages.

## 1. Goals

- **A simple site:** one home page that is the whole course, week by week, with a "Jump to this week" button. It's for COGS 177 *Space and Time in the Brain*, Winter 2027, and rolls forward to 2028 and later.
- **Demos for class:** about one a week. Doug or Kyle can walk through one live without preparing.
- **A Student Lab:** a separate page of notebooks that non-technical students run in the browser. They change values, start over, type answers, and print to turn in.
- **Simple to manage:** one folder or file per demo or notebook, and one file that says what goes in which week.
- **Few dependencies:** plain tools and libraries, no frameworks.

## 2. Choices

| What | Choice | Why |
|---|---|---|
| Site | **Hugo** | One program, fast, still builds years later |
| Styling | **Tailwind CSS v4** | Hugo supports it directly |
| Tools | **pixi** pins everything: Hugo, Node, Python, JupyterLite, RatInABox | Same setup as `ratinabox-training`; laptop and CI match. Node is only there for Tailwind |
| Hosting | **GitHub Pages**, built by GitHub Actions | Free, and deploys on every push |
| Demos | **TypeScript or plain JS** on a canvas, compiled by Hugo | No framework or CDN, so demos keep working |
| Notebooks | **JupyterLite**: Jupyter in the browser at `/lab/` | No installs or accounts for students. RatInABox was tested and runs in it |
| Weekly reveal | A release date per week, a nightly rebuild, and an on/off override | Hands-off, and the override can open or close a week early |
| Readings | One spreadsheet (CSV) per term | Easy to edit; the site builds from it |
| Private material | Separate private repo, `cogs177-instructor` | This repo is public. Exams, solutions and grades never go here |

## 3. Site map

```text
Home /                         ← the whole course, week by week
 ├─ Syllabus /syllabus/        ← policies, grading, staff, office hours
 ├─ Staff /staff/              ← photo, office hours and a short bio for each person
 ├─ Student Lab /student-lab/  ← the notebooks, by week, with "Open" buttons
 │     └─ Open ──────────────► JupyterLite /lab/  (one notebook, runs in the browser)
 └─ Demo pages /demos/<name>/  ← linked from the class day that uses them
Header: Syllabus · Student Lab · Canvas · Gradescope · Podcast (empty links hidden)
```

**The home page**

```text
COGS 177 · Space and Time in the Brain · Winter 2027
Tue/Thu TIME · ROOM · Doug Nitz · Kyle Shannon (TA) · office hours
[ Jump to this week ↓ ]                         (announcement banner, if any)
──────────────────────────────────────────────────────────────────────────
Week 1 · Jan 4–8
  Tue Jan 5   Overview: space and time in the brain     slides · podcast · demo
              Required: Driver & Mattingley 1998 (DOI · free copy)
              Optional: Eagleman 2008 …
  Thu Jan 7   Parietal cortex: hemineglect               slides · podcast
              Required: Karnath et al. 1993 …
  Student Lab: How notebooks work ›
Week 2 · Jan 11–15  …
Week 5 · Feb 1–5
  Tue Feb 2   Midterm review
  Thu Feb 4   MIDTERM (weeks 1–4)
Week 6 · Feb 8–12   Opens Feb 7  (titles only until then)
```

- **"Jump to this week":** a few lines of plain JS compare today's date with each week's dates, scroll there, and highlight that week. Before the quarter it goes to week 1; after, to week 10. It runs in the browser, so it's right even if the nightly build is late.
- **Each class day shows:** the topic; links to slides, podcast recording and demo when they exist; and the readings for that day.

## 4. How people use it

**A student working through a notebook**

```text
Student Lab ─► Open ─► run all cells ─► change a "Try these" value ─► run again
   ├─ broke it?        close the tab, click Open again: always a fresh copy
   ├─ ready to answer? File ▸ Save As "<name>-<you>.ipynb" (kept in this browser)
   └─ done?            Print ▸ Save as PDF ▸ Gradescope
```

The site's notebooks are read-only, so they never save and always reopen fresh. Only the student's own Save As copy keeps answers.

**Doug or Kyle in class:** click the day's demo link, add `?present=1`, and follow the run sheet: press a preset, point something out, ask the class. R resets.

**Publishing and weekly release**

```text
edit ─► pixi run dev (preview) ─► git push ─► GitHub Action: checks ▸ build ▸ deploy ─► live in ~2 min
nightly, 00:10 PT ─► same build ─► weeks whose release date has passed open
```

**Private to public:** copy released files from `cogs177-instructor` into this repo by hand. Never the other way. The build fails if this repo contains `.tex` files or anything named like `solution`, `answer-key` or `roster`.

## 5. Repo layout

```text
cogs177/
├─ hugo.yaml                  settings; params.term: wi27 picks the term
├─ pixi.toml, pixi.lock       all tools, pinned
├─ package.json               Tailwind CLI only
├─ data/wi27/                 THE ONLY THING THAT CHANGES EACH YEAR
│  ├─ links.yaml              every class link: Canvas, Gradescope, Piazza, Podcast, per-day slides/podcast/readings. Empty = "#"
│  ├─ course.yaml             times, room, welcome line, exam dates, announcement
│  ├─ staff.yaml              staff: role, email, website, office hours, photo, bio
│  ├─ calendar.yaml           weeks → class days, release date, demos, notebook
│  └─ readings.csv            one row per reading, keyed by class date
├─ content/
│  ├─ _index.md               home (rendered from calendar.yaml)
│  ├─ syllabus.md
│  ├─ student-lab.md          Student Lab page
│  └─ demos/<name>/           one folder per demo: index.md (text, presets, run sheet) + demo.ts
├─ notebooks/<name>.ipynb     one file per notebook, plus _template.ipynb
├─ lite/                      JupyterLite settings
├─ layouts/, assets/          templates, Tailwind CSS, assets/ts/ratlib/ (shared demo engine)
├─ static/readings/           open-licence PDFs only
├─ static/files/wi27/         released handouts
├─ scripts/                   checks and helpers
├─ planning/                  this plan and the reading lists
└─ .github/workflows/pages.yml
```

## 6. Data files

**`data/wi27/calendar.yaml`**: one block per week, set once per term. No URLs here.

```yaml
- week: 3
  release: "2027-01-17"      # opens midnight Pacific
  visible: auto              # auto | true (force open) | false (force closed)
  notebook: place-cells      # Student Lab notebook for this week
  days:
    - { date: "2027-01-19", type: lecture, title: "Place cells", demo: rat-in-a-box }
    - { date: "2027-01-21", type: lecture, title: "Head direction cells" }
```

**`data/wi27/links.yaml`**: every class link, the file you edit during the quarter. Empty means `#`. Once `course.podcast` is set, each class day links to `<podcast>/<n>` (n = its place in the calendar, skipping `recorded: false` days) from the day of the class; a day's own `podcast:` wins.

```yaml
course: { canvas: "", gradescope: "", piazza: "", podcast: "" }
days:
  "2027-01-19": { slides: "", podcast: "", readings: "" }
```

**`data/wi27/readings.csv`** columns: `date, role, id, authors, year, title, journal, doi, oa_url, license, local_pdf, notes`.
- Readings appear under the class day that matches their `date`.
- `experimental` and `review` show as Required; `related` shows as Optional.
- The file is built from `planning/readings/syllabus_readings.csv`.

**`data/wi27/course.yaml`**
- Meeting time, room, the home page's welcome line, exam dates, and the announcement. No URLs (those are in `links.yaml`).

**`data/wi27/staff.yaml`**
- One entry per person: name, role, pronouns, email, website, photo (a file in `assets/images/staff/`), office hours, and the COGS 9-style bio lines (description, hometown, askabout, food). Empty fields are hidden.
- Office hours give day, time and room. Zoom links stay on Canvas.
- Zoom links and passwords never go in this repo.

**Demo front matter** (`content/demos/rat-in-a-box/index.md`)

```yaml
title: Rat in a box
notebook: place-cells
presets:
  - { key: 1, label: Small fields, params: { fieldWidth: 0.1 } }
  - { key: 2, label: Big fields,   params: { fieldWidth: 0.4 } }
runSheet:
  - "Press 1, let it run 20 s. Ask: why are the spikes in one spot?"
  - "Press 2. Ask: what do bigger fields gain and lose?"
```

**Reveal rules**
- A week is open when `visible: true`, or when `visible: auto` and its release date has passed.
- A closed week shows only its dates and class titles. Its links, readings and notebook are left out of the built page, not just hidden.
- Demo pages and Student Lab notebooks appear when their week opens.
- `pixi run dev-all` previews everything.
- The repo itself is public, so reveal sets the pace; it isn't secrecy.

## 7. Demos

```text
┌ Rat in a box ────────────────────────────────────── [Presenter mode] ┐
│ [1 Small fields] [2 Big fields] [3 New room]      [⟲ Reset] [▶ / ❚❚] │
│ ┌ sliders ─┐  ┌ rat path + spikes ─┐  ┌ rate map ─┐                   │
│ └──────────┘  └────────────────────┘  └───────────┘                   │
│ ▸ Run sheet (presenter)   ▸ What's going on (students)                 │
│ Go further: "Place cells" notebook in the Student Lab                 │
└───────────────────────────────────────────────────────────────────────┘
keys: 1–5 presets · R reset · space play/pause
```

- **Every demo works the same way:** presets, reset, keys, and presenter mode (`?present=1` gives big text and hides the student notes).
- **Offline once loaded:** no internet calls after the page loads.
- **One shared engine, `ratlib`:** arena, rat path, cell models, rate maps, drawing, controls. Its cell models match RatInABox's, so a demo and its notebook agree.

One demo per teaching week, linked from the day it's used. Weeks 5 and 10 are review and exam weeks.

| Wk | Class days | Demo |
|---|---|---|
| 1 | Overview; hemineglect | Neglect and line bisection |
| 2 | Gain fields; motor cortex | Population vector and BCI cursor |
| 3 | Place cells; head direction | **Rat in a box**: place and head-direction cells |
| 4 | Grid cells; object-centered space | Grid and boundary cells (stretch the box) |
| 6 | Object-based mapping; numerosity | Reference frames and routes |
| 7 | Phase precession; models | Theta phase precession |
| 8 | Interval timing; sequences | Time cells and sequences |
| 9 | PFC time estimation; dopamine | Clocks in the brain (dopamine speeds the clock) |

Extras if there's time: "Number neurons" (week 6) and "Decode the rat" (capstone).

## 8. Student Lab (notebooks)

**The Student Lab page:**
- How it works at the top: the five steps from section 4.
- Then each released notebook by week, with **Open** and **Download .ipynb** buttons.

**Every notebook uses the same template:**
1. What you'll see, in two sentences.
2. How to use it: Run All, change values, reopen to start over, Save As, print.
3. Setup cell, which installs RatInABox. Just run it.
4. **🎛️ Try changing these:** a few named numbers with hints. This is the only code students touch.
5. Figure cells, run as they are.
6. **✏️ Your answer** cells: double-click to type.
7. How to turn it in.

- **Read-only:** notebooks are made read-only before the JupyterLite build, so the site copy never changes.
- **Answer keys,** if any, live only in the private repo.

| Wk | Notebook | Source |
|---|---|---|
| 1 | `00-how-notebooks-work`: practice the whole flow | new |
| 3 | `place-cells` | `ratinabox-training` module 2, simplified |
| 3–4 | `head-direction` | module 3, simplified |
| 4 | `grid-cells` | new |
| 7 | `phase-precession` | new |
| 8–9 | `timing` | new |
| 9 | `decode-the-rat` (optional capstone) | module 4 ideas |

## 9. Readings

- Readings are listed under their class day on the home page, as a citation with a DOI link, plus a free-copy link when one exists.
- A PDF goes in the repo only if the paper has an open licence (CC-BY and similar). Copyrighted PDFs can go on Canvas.
- The build fails on a repo PDF without an open licence in the CSV.

## 10. Commands and deploy

| Command | Does |
|---|---|
| `pixi install && pixi run setup` | First-time setup |
| `pixi run dev` / `dev-all` | Preview, as students see it today / with every week open |
| `pixi run build` | Full site into `public/`, including `/lab/` |
| `pixi run lab` | JupyterLab for writing notebooks |
| `pixi run new-demo <name>` / `new-notebook <name>` | Start a demo or notebook from its template |
| `pixi run check` | Licence and forbidden-file guards; runs every notebook top to bottom |
| `pixi run check-pyodide` | Confirms RatInABox still runs in the browser Python. Use after updating JupyterLite |

**Deploy**
- **Triggers:** every push to `main`, a manual "Run workflow" button, and nightly at 00:10 and 06:10 Pacific. The second nightly run is a backup in case GitHub skips the first.
- **One-time:** Settings ▸ Pages ▸ Source ▸ **GitHub Actions**.
- **Summer:** GitHub pauses schedules after 60 days with no commits.

## 11. Winter 2027 calendar

- Instruction runs Mon Jan 4 to Fri Mar 12.
- MLK Day and Presidents' Day are Mondays, so no class is lost.
- Both exams are in class; nothing happens in finals week.
- Topics are the 2018 syllabus's 16, in order. Doug can swap topics, such as the 2020 ones (ripples, warped space).

| Wk | Opens (Sun) | Tue | Thu |
|---|---|---|---|
| 1 | Jan 3 | Overview: space and time in the brain | Parietal cortex: hemineglect |
| 2 | Jan 10 | Parietal gain fields | Motor cortex: tuning and population vectors |
| 3 | Jan 17 | Place cells | Head direction cells |
| 4 | Jan 24 | Grid cells | Object-centered space |
| 5 | Jan 31 | Midterm review | **Midterm** (weeks 1–4), Feb 4 |
| 6 | Feb 7 | Object-based mapping | Numerosity |
| 7 | Feb 14 | Phase precession and theta waves | Models of phase precession |
| 8 | Feb 21 | Interval timing | Sequences |
| 9 | Feb 28 | Prefrontal time estimation | Dopamine and time |
| 10 | Mar 7 | Final review | **Final** (weeks 6–9), Mar 11 |

## 12. Defaults until Kyle says otherwise

| Item | Default |
|---|---|
| Staff | Doug Nitz (instructor, to confirm) and Kyle Shannon (TA). Names only; emails TODO |
| Meeting | Tue/Thu; time and room TODO |
| Grading text | Midterm 50%, final 50% (from 2018, to confirm); Student Lab as extra credit, points TBD |
| Links | Empty, so hidden, except Podcast |
| Colors | Tailwind's stock blue, through a `brand` palette in `assets/css/main.css` (swap one word to try another); Inter font, self-hosted; no dark mode in v1 |
| Past terms | Not kept on the site |
| Nitz syllabus PDFs in the repo root | Added to `.gitignore`; never committed |

## 13. The build (one pass, one commit per step)

**Git:**
- Work on the `initial-dev-work` branch, many small commits (the rows below are the outline, not a strict list).
- Each message is one plain line saying what was done, nothing else.
- Kyle adds the `Co-authored-by` line himself when he opens the PR, not on branch commits.
- Files are staged by name, never with `git add -A`.
- Nothing is pushed.

| # | Commit message | Done when |
|---|---|---|
| 1 | Add site plan and reading lists | `planning/` committed |
| 2 | Add pixi toolchain and Hugo + Tailwind skeleton | `pixi run dev` serves a page; root PDFs ignored |
| 3 | Add page layout, header and print styles | Looks right on desktop and phone |
| 4 | Add Winter 2027 calendar, course info and readings | Data loads without errors |
| 5 | Add week-by-week home page with jump-to-this-week button | All 10 weeks render; the button finds the right week |
| 6 | Add weekly release logic | A closed week's links are absent from the built HTML |
| 7 | Add syllabus page | Renders with TODOs marked |
| 8 | Add shared demo engine and demo page layout | Presets, keys, reset and presenter mode work |
| 9 | Add week 1–3 demos | All three run and are linked from their class days |
| 10 | Add Student Lab page and first two notebooks | Page lists `00-how-notebooks-work` and `place-cells` |
| 11 | Add JupyterLite build at /lab/ | Both notebooks open and run RatInABox |
| 12 | Add build checks | Pass, and fail on a planted bad file |
| 13 | Add GitHub Pages workflow with nightly rebuild | Valid; matches section 10 |
| 14 | Rewrite README for the Hugo site | Setup, daily use, adding a demo, notebook or week, new term |
| 15 | Add build report | `planning/build-report.md` lists what passed and every TODO |

Browser tests for section 14 run in headless Chrome, using a scratch tool outside the repo. Results go in the build report.

Not in this build: demos for weeks 4–9, notebooks after `place-cells`, the private repo, pushing, and GitHub settings.

## 14. Unknowns the build tests

| Question | If not |
|---|---|
| Can read-only notebooks be edited and run, and does Save As work? | Ship editable notebooks with a per-notebook Reset button |
| Does printing include every cell of a long notebook? | Change a JupyterLite display setting and retest |
| How long does first load take in a real browser? | Warn on the Student Lab page; offer Download .ipynb |
| Can Hugo read the CSV directly? | Load it another way inside Hugo |
| Do ipywidgets sliders work? | Not needed; the "Try changing these" cells cover it |

## 15. Checklists

**Before (Kyle)**
- [x] pixi installed with the dotfiles command: `curl -fsSL https://pixi.sh/install.sh | PIXI_NO_PATH_UPDATE=1 bash` (done 2026-12-16).
- [ ] Change any section 12 default you already know.
- [ ] Tell Claude to start.

**After (Kyle)**
- [ ] Read `planning/build-report.md` and `git log --oneline main..initial-dev-work`.
- [ ] `pixi install && pixi run setup && pixi run dev-all`. Click through the home page, Student Lab, syllabus and demos, on desktop and phone widths.
- [ ] Jump to this week lands on the right week.
- [ ] Demos: presets, reset, keys, `?present=1` on a big screen.
- [ ] Notebooks: change a value, reopen (should be fresh), Save As, type an answer, print to PDF, and confirm every cell is in it.
- [ ] Set one week to `visible: false` and confirm its links vanish.
- [ ] `pixi run check` passes. Fill in the TODOs.
- [ ] Merge into `main`, push, set Pages ▸ Source ▸ GitHub Actions, and check the live site.

## 16. Later

- **During the quarter:** finish next week's demo by Friday. Add slides and podcast links as they're posted. Add the next notebook from section 8.
- **New term:**
  1. Copy `data/wi27/` to `data/wi28/` and set `term: wi28`.
  2. Update course info and calendar dates; review readings.
  3. Run `pixi update` on a branch, then `pixi run check` and `check-pyodide`.
  4. Run `dev-all`, click through, push.
