# COGS 177: Space and Time in the Brain

[![CI](https://github.com/kshannon-ucsd/cogs177/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kshannon-ucsd/cogs177/actions/workflows/ci.yml)
[![Deploy site](https://github.com/kshannon-ucsd/cogs177/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/kshannon-ucsd/cogs177/actions/workflows/pages.yml)

**Website: [kshannon-ucsd.github.io/cogs177](https://kshannon-ucsd.github.io/cogs177/)**

Course website for UCSD COGS 177, built with [Hugo](https://gohugo.io) and Tailwind CSS and published on GitHub Pages.

- **Home page:** the whole course, week by week, with a "Jump to this week" button.
- **Demos:** one page per in-class demo, with presets, a run sheet and presenter mode.
- **Student Lab:** notebooks that run in the browser (JupyterLite). Nothing to install.

The design and reasoning are in [planning/PLAN.md](planning/PLAN.md).

## Setup (once per machine)

1. Install pixi, the one tool everything else comes from:

   ```bash
   curl -fsSL https://pixi.sh/install.sh | PIXI_NO_PATH_UPDATE=1 bash
   ```

2. In this folder:

   ```bash
   pixi install        # Hugo, Node, Python, JupyterLite, RatInABox: all pinned by pixi.lock
   pixi run setup      # the Tailwind CLI (npm ci)
   ```

## Everyday commands

| Command | What it does |
|---|---|
| `pixi run dev` | Preview the site at the local URL Hugo prints, as students would see it today |
| `pixi run dev-all` | Same, but with every week open |
| `pixi run build` | Build the full site into `public/` |
| `pixi run lab` | JupyterLab for writing notebooks |
| `pixi run new-demo <name>` | Start a new demo in `content/demos/<name>/` |
| `pixi run new-notebook <name>` | Start a new notebook from the template |
| `pixi run check` | Fast guards: data consistency, forbidden files, PDF licences, notebooks run |
| `pixi run -e test test` | System tests: build the site, serve it, check it in a headless browser |

## Where things live, by how often they change

Edit the top of this table weekly, the bottom almost never.

| How often | What | Where |
|---|---|---|
| Weekly | Links: Canvas, Gradescope, Piazza, Podcast, and each class day's slides and papers. An empty link shows as a grey chip that can't be clicked. Podcast links fill themselves in (below) | `data/<term>/links.yaml` |
| Weekly | Opening a week early or late | `visible:` in `data/<term>/calendar.yaml` |
| Each term | Which term is live | `params.term` in `hugo.yaml` (the one place) |
| Each term | Schedule, release dates, which demo and notebook go with which day | `data/<term>/calendar.yaml` |
| Each term | Times, room, welcome line, exam dates, announcement | `data/<term>/course.yaml` |
| Each term | Staff: role, email, office hours, photo, bio | `data/<term>/staff.yaml`, photos in `assets/images/staff/` |
| When adding one | A demo (its text, presets and run sheet in `index.md`; its code in `demo.ts`) | `content/demos/<name>/` |
| When adding one | A notebook | `notebooks/<name>.ipynb` |
| Rarely | Page templates and styles. Colors: the `brand` palette at the top of `assets/css/main.css` | `layouts/`, `assets/css/` |
| Rarely | Shared demo engine | `assets/ts/ratlib/` |
| Rarely | JupyterLite settings and build | `lite/`, `scripts/build-lab.sh` |
| Yearly | Tool versions | `pixi.toml` + `pixi.lock`, `package.json` + `package-lock.json` |

## How weeks open

- Each week in `calendar.yaml` has a `release` date (the Sunday before) and `visible: auto`. It opens at midnight Pacific on that date.
- To open every week early, set `openWeeksEarly` in `hugo.yaml`: `1` opens each week a week before its `release` date (week 2 opens with week 1), `0` turns it off.
- A GitHub Action rebuilds the site every night, which is what opens new weeks.
- To override a week, set `visible: true` (open now) or `visible: false` (closed), then push.
- `revealAll: true` in `hugo.yaml` opens every week at once, whatever the dates (on now, for testing). Set it to `false` before the quarter starts. The tests always check the week-by-week opening.
- A closed week shows only its dates and titles. Its links aren't in the page at all.
- An open week shows **Last updated** once it has something to open (a slides or podcast link, papers, a demo or a notebook). The date is the newest commit that changed that week's lines in `links.yaml` or `calendar.yaml`, its demo folder or its notebook. Opening a week (`release`, `visible`) doesn't count, and an automatic podcast link counts on its class day. `scripts/updated.py` works this out from git; `pixi run dev`, `pixi run build` and the deploy run it.
- **This repo is public.** Anything committed here can be read on GitHub, released or not. Exams, solutions, keys and grades belong in the private `cogs177-instructor` repo.

## Adding things

- **A link:** paste the URL into `data/<term>/links.yaml` and push.
- **Readings:** in `links.yaml`, each class day lists its papers under `required` and `recommended`: type (review or experimental), name ("Eagleman 2008"), title, journal, url (where its PDF button goes) and `read`, one bullet per line (`- Abstract`, `- Pages 2–6`, `- Figures 2, 3, 5a–c`, or `read: Whole paper`). Week 1 shows the format. `pixi run check` catches misspelled keys and types, papers with no title, and a `read` line with an unquoted colon.
- **Podcast links:** once you know the course's page on podcast.ucsd.edu (e.g. `https://podcast.ucsd.edu/watch/wi27/cogs177_a00`), put it in `course.podcast` in `links.yaml`. Each class day then links to `<that URL>/1`, `/2`, `/3`... in calendar order, from the day of the class. Exam days get none. If a class isn't recorded, add `recorded: false` to it in `calendar.yaml`; a day's own `podcast:` URL always wins.
- **A staff member:** add them to `data/<term>/staff.yaml` and put their photo in `assets/images/staff/`.
- **A demo:** run `pixi run new-demo head-direction`, then edit `content/demos/head-direction/index.md` and `demo.ts`. Put `demo: head-direction` on the class day in `calendar.yaml` that uses it. Each teaching week has one already (`content/demos/`).
- **A notebook:** run `pixi run new-notebook grid-cells`, edit it with `pixi run lab`, and strip its outputs before committing. Put `notebook: grid-cells` on its week in `calendar.yaml`.

## Publishing

- **Every push:** CI runs `pixi run check` and the system tests.
- **Push to `main`:** builds and deploys to GitHub Pages. The nightly runs do the same.
- **One-time setup:** in the repo settings, set Pages ▸ Source to **GitHub Actions**.

## New term (e.g. Winter 2028)

1. Copy `data/wi27/` to `data/wi28/`, and set `params.term: wi28` in `hugo.yaml`.
2. Update `course.yaml` and `staff.yaml`, re-date `calendar.yaml`, and clear `links.yaml` (including the podcast URL).
3. On a branch, run `pixi update`, `pixi run check` and `pixi run -e test test`. Fix anything that broke.
4. Run `pixi run dev-all`, click through, and push. If the repo sat untouched for 60+ days, GitHub paused the nightly schedule, and a new commit restarts it.

Demos and notebooks don't belong to a term. They carry over as they are.
