#!/usr/bin/env bash
# pixi run check: fast guards before every build. The checks themselves live in check.py.
#   1. forbidden files (.tex, solutions, answer keys, rosters)
#   2. every PDF in static/readings/ has an open licence in readings.csv
#   3. calendar.yaml, links.yaml, demos and notebooks agree
#   4. every notebook runs top to bottom
set -euo pipefail
cd "$(dirname "$0")/.."
exec python scripts/check.py "$@"
