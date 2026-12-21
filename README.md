# COGS 177: Space and Time in the Brain

[![CI](https://github.com/kshannon-ucsd/cogs177/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kshannon-ucsd/cogs177/actions/workflows/ci.yml)
[![Deploy site](https://github.com/kshannon-ucsd/cogs177/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/kshannon-ucsd/cogs177/actions/workflows/pages.yml)

**Website: [kshannon-ucsd.github.io/cogs177](https://kshannon-ucsd.github.io/cogs177/)**

This is the course website for UCSD COGS 177. It's built with [Hugo](https://gohugo.io) and Tailwind CSS and hosted on GitHub Pages. It has three parts:

- **Home page.** The whole course, week by week, with a "Jump to this week" button.
- **Demos.** One page for each demo used in class. Each has presets, a run sheet and a presenter mode.
- **Student Lab.** Two extra credit notebooks that run in the browser with JupyterLite. Students don't install anything or write code.

The original plan and the reasons behind it are in [planning/PLAN.md](planning/PLAN.md).

## Setup

Do this once on each computer.

1. Install pixi. It installs everything else.

   ```bash
   curl -fsSL https://pixi.sh/install.sh | PIXI_NO_PATH_UPDATE=1 bash
   ```

2. In this folder, run:

   ```bash
   pixi install        # installs Hugo, Node, Python, JupyterLite and RatInABox, pinned in pixi.lock
   pixi run setup      # installs the Tailwind CLI with npm ci
   ```

## Commands

| Command | What it does |
|---|---|
| `pixi run dev` | Runs the site locally, as students would see it today. Hugo prints the URL. |
| `pixi run build` | Builds the whole site into `public/`. |
| `pixi run lab` | Opens JupyterLab for writing notebooks. |
| `pixi run new-demo <name>` | Starts a new demo in `content/demos/<name>/`. |
| `pixi run new-notebook <name>` | Starts a new notebook from the template. |
| `pixi run check` | Quick checks of the data files, files that shouldn't be committed, PDF licenses, and that the notebooks run. |
| `pixi run -e test test` | Full tests. Builds the site, serves it and checks it in a headless browser. |

## Where things are

The rows near the top change often. The rows near the bottom almost never do.

| How often | What | Where |
|---|---|---|
| Weekly | Canvas, Gradescope, Piazza and podcast links, and each class day's slides and papers | `data/<term>/links.yaml` |
| Each term | Which term the site shows | `params.term` in `hugo.yaml` |
| Each term | The schedule, and which demo and notebook go with which day | `data/<term>/calendar.yaml` |
| Each term | Class times, room, welcome line, exam dates and announcement | `data/<term>/course.yaml` |
| Each term | Staff roles, emails, office hours, photos and bios | `data/<term>/staff.yaml`, with photos in `assets/images/staff/` |
| When adding one | A demo. Its text, presets and run sheet are in `index.md`, and its code is in `demo.ts`. | `content/demos/<name>/` |
| When adding one | A notebook | `notebooks/<name>.ipynb` |
| Rarely | Page templates and styles. The site's colors are the `brand` palette at the top of `assets/css/main.css`. | `layouts/`, `assets/css/` |
| Rarely | The code the demos share | `assets/ts/ratlib/` |
| Rarely | JupyterLite settings and build | `lite/`, `scripts/build-lab.sh` |
| Yearly | Tool versions | `pixi.toml` and `pixi.lock`, `package.json` and `package-lock.json` |

## What students see

- Every week is on the home page all quarter. Nothing opens or closes on a date.
- To hide something until it's ready, leave it out of `data/<term>/` or comment it out with `#`. A link left as `""` shows as a gray link that can't be clicked.
- A week shows **Last updated** once it has something in it, like a link, a paper, a demo or a notebook. The date comes from the newest commit that changed that week in `links.yaml` or `calendar.yaml`, its demo folder or its notebook. Changing the week's dates doesn't count. An automatic podcast link counts from its class day. `scripts/updated.py` works this out from git, and `pixi run dev`, `pixi run build` and the deploy all run it.
- GitHub rebuilds the site every night, so each podcast link shows up on the day of its class.
- **This repo is public.** Anyone can read what's committed here, even if the site doesn't link to it. Demo pages are always at `/demos/<name>/`. Exams, solutions, answer keys and grades go in the private `cogs177-instructor` repo.

## Adding things

- **A link.** Paste the URL into `data/<term>/links.yaml` and push.
- **A paper.** In `links.yaml`, add it to a class day under `required` or `recommended`, with its type (review or experimental), name ("Eagleman 2008"), title, journal and url. The url is where its PDF button goes. Under `read`, give one line for the whole paper (`read: The whole paper (6 pages)`), or a list of parts, which the site shows under "Read these parts". Week 1 has an example of each. `pixi run check` catches misspelled keys and types, papers with no title, and a `read` line with a colon that isn't in quotes.
- **Podcast links.** Put the course's page on podcast.ucsd.edu (like `https://podcast.ucsd.edu/watch/wi27/cogs177_a00`) in `course.podcast` in `links.yaml`. Each class day then links to that URL plus `/1`, `/2`, `/3` and so on, in calendar order, from the day of the class. Exam days don't get one. If a class isn't recorded, add `recorded: false` to it in `calendar.yaml`. A podcast URL given on a day always wins.
- **A callout.** In a markdown page, put `{.important}` on the line right under a paragraph to show it as a callout. `{.note}`, `{.caution}` and `{.warning}` work too. The text above the home page schedule is in `content/_index.md`.
- **A staff member.** Add them to `data/<term>/staff.yaml` and put their photo in `assets/images/staff/`.
- **A demo.** Run `pixi run new-demo head-direction`, then edit `content/demos/head-direction/index.md` and `demo.ts`. Add `demo: head-direction` to the class day in `calendar.yaml` that uses it.
- **A notebook.** Edit it with `pixi run lab`, and clear its outputs before committing. Add `notebook: <name>` to its week in `calendar.yaml`. While it's being written, also add `notebook_wip: true`, and the Student Lab shows it as WIP with its buttons turned off. The extra credit notebooks all use the same format. Students run the 🔒 cells but can't change them, change settings in the 🎛️ cells, and write in the 🔮 prediction and ✏️ answer cells. The 🔒 Setup cell must be the same in every notebook, and `pixi run check` compares them.

## Publishing

- **Every push.** GitHub Actions runs `pixi run check` and the full tests.
- **A push to `main`.** The site is built and deployed to GitHub Pages. The nightly build does the same.
- **One-time setup.** In the repo settings, set Pages ▸ Source to **GitHub Actions**.

## A new term (like Winter 2028)

1. Copy `data/wi27/` to `data/wi28/`, and set `params.term: wi28` in `hugo.yaml`.
2. Update `course.yaml` and `staff.yaml`, change the dates in `calendar.yaml`, and clear `links.yaml`, including the podcast URL.
3. On a branch, run `pixi update`, `pixi run check` and `pixi run -e test test`, and fix anything that broke.
4. Run `pixi run dev`, click through the site, and push. If the repo has had no commits for 60 days or more, GitHub pauses the nightly build. A new commit starts it again.

Demos and notebooks don't belong to a term, so they carry over as they are.
