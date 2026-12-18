#!/usr/bin/env bash
# Builds the Student Lab (JupyterLite) into _build/lab, which Hugo serves at /lab/.
# Every notebooks/*.ipynb ships read-only, so the site copy never saves and reopening gives a
# fresh copy. Files starting with "_" (like _template.ipynb) are left out.
# Settings live in lite/. Skips the build when nothing it depends on has changed.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."
root=$PWD
out=_build/lab

# Skip when notebooks/, lite/, pixi.lock and this script match the last build.
hash=$(shasum -a 256 notebooks/*.ipynb lite/* pixi.lock scripts/build-lab.sh | shasum -a 256 | cut -c1-64)
if [[ -f $out/.build-hash && $(<"$out/.build-hash") == "$hash" ]]; then
  echo "build-lab: up to date"
  exit 0
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Copy the student notebooks and make them read-only: JupyterLite marks them writable: false.
mkdir "$tmp/contents"
for nb in notebooks/*.ipynb; do
  [[ $(basename "$nb") == _* ]] || cp "$nb" "$tmp/contents/"
done
find "$tmp/contents" -type f -exec chmod a-w {} +   # files only: the folder stays writable for Save As

# Build from the temp dir so JupyterLite's cache file lands there, not in the repo.
rm -rf "$out"
(cd "$tmp" && jupyter lite build --lite-dir "$root/lite" --contents "$tmp/contents" --output-dir "$root/$out")
chmod -R u+w "$out"   # the read-only flag is already recorded; let Hugo and rm overwrite the files

# Link two stylesheets from the Notebook page: lite/print.css so Ctrl+P prints every cell, not just the screen,
# and lite/notebook.css, which colours the boxes students type and set things in.
cp lite/print.css lite/notebook.css "$out/"
sed 's#</head>#<link rel="stylesheet" href="../print.css"><link rel="stylesheet" href="../notebook.css"></head>#' \
  "$out/notebooks/index.html" > "$tmp/index.html"
grep -q 'notebook.css' "$tmp/index.html" || { echo "build-lab: no </head> in notebooks/index.html to add the stylesheets" >&2; exit 1; }
cp "$tmp/index.html" "$out/notebooks/index.html"

echo "$hash" > "$out/.build-hash"
echo "build-lab: built $out"
