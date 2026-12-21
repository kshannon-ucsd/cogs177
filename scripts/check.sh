#!/usr/bin/env bash
# Runs pixi run check, which CI runs before every build. The checks are in check.py:
#   1. No forbidden files, such as .tex files, solutions, answer keys or rosters.
#   2. Every PDF in static/readings/ has an open license in readings.csv.
#   3. calendar.yaml, links.yaml, the demos and the notebooks agree.
#   4. Every notebook runs top to bottom.
set -euo pipefail
cd "$(dirname "$0")/.."
exec python scripts/check.py "$@"
