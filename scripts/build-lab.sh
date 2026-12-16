#!/usr/bin/env bash
# Placeholder until the real JupyterLite build lands: makes _build/lab so Hugo can mount it at /lab/.
set -euo pipefail
mkdir -p _build/lab
printf '%s\n' '<!doctype html><title>Student Lab</title><p>JupyterLite is not built yet.</p>' > _build/lab/index.html
