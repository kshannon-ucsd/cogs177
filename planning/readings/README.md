# Readings working files

Built 2026-12-15 from Doug Nitz's wi18 and su20 COGS 177 syllabi.

## Files

- `syllabus_readings.csv`: every reading linked from the wi18 syllabus, one row per reading per lecture (83 rows, 82 distinct papers).
- `suggested_readings.csv`: newer papers to consider adding. Each has a DOI checked against the publisher.
- `nitz_archived_slides.csv`: Nitz's old lecture slides that survive on the Wayback Machine.

## How the syllabus list was built

- The wi18 syllabus links each reading to `dnitz.com/files/…`. That site is gone, and the Wayback Machine holds only 6 of the papers (plus some slides). Those 6 are marked `verified-pdf`: the archived PDF's first page was checked.
- Every other reading was identified from its syllabus label and file name, then matched on OpenAlex. Look at `match_confidence` before ordering a PDF:
  - `high`: the label or file name names the paper.
  - `medium`: probably right; an alternate may be listed.
  - `low`: a guess; check `alternates`.
  - `unidentified`: one reading, "Nitz - cerebellar pacemakers". Ask Nitz.
- The su20 syllabus's five required readings are flagged in `su20_required`. su20 credits "A manifold of spatial maps in the brain" to Csicsvari, but the paper is Derdikman & Moser 2010.

## Columns worth knowing

- `oa_status` / `oa_url`: from OpenAlex. `green` and `bronze` mean free to read (often PMC), not free to redistribute.
- `license`, `rehost_ok`: `likely (check license)` only when the publisher's own copy carries a CC license (gold or hybrid open access). Confirm on the article page before committing the PDF.
- `local_pdf`: blank. Fill it in once you have the file.

## PDFs and the public repo

This repo is public, so anything committed here is published. Publisher PDFs (most of this list, including the classics) should not go here. For those, link the DOI or the PMC copy, or put the PDF in Canvas or the private `cogs177-instructor` repo. The rows marked `rehost_ok: likely` can go in the repo once the license is confirmed.
