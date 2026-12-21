#!/usr/bin/env bash
# Builds the Student Lab's JupyterLite into _build/lab, which Hugo serves at /lab/. Its settings are in lite/.
# Every notebook in notebooks/ is copied in read-only. Students can't save over the site's copy, so
# reopening a notebook gives them a fresh one. Files whose names start with "_", like _template.ipynb,
# are left out. The build is skipped when nothing it depends on has changed.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."
root=$PWD
out=_build/lab

# Skip the build if notebooks/, lite/, pixi.lock and this script haven't changed since the last one.
hash=$(shasum -a 256 notebooks/*.ipynb lite/* pixi.lock scripts/build-lab.sh | shasum -a 256 | cut -c1-64)
if [[ -f $out/.build-hash && $(<"$out/.build-hash") == "$hash" ]]; then
  echo "build-lab: up to date"
  exit 0
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Copy the student notebooks and make them read-only, so JupyterLite marks them writable: false.
mkdir "$tmp/contents"
for nb in notebooks/*.ipynb; do
  [[ $(basename "$nb") == _* ]] || cp "$nb" "$tmp/contents/"
done
find "$tmp/contents" -type f -exec chmod a-w {} +   # Only the files. The folder stays writable so Save As works.

# Build from the temp folder so JupyterLite writes its cache file there and not in the repo.
rm -rf "$out"
(cd "$tmp" && jupyter lite build --lite-dir "$root/lite" --contents "$tmp/contents" --output-dir "$root/$out")
chmod -R u+w "$out"   # The build has recorded them as read-only, so make them writable again for Hugo and rm.

# Add two stylesheets to the Notebook page. lite/print.css makes Ctrl+P print every cell, not only what's
# on screen, and lite/notebook.css colors the boxes where students type and set values.
cp lite/print.css lite/notebook.css "$out/"
sed 's#</head>#<link rel="stylesheet" href="../print.css"><link rel="stylesheet" href="../notebook.css"></head>#' \
  "$out/notebooks/index.html" > "$tmp/index.html"
grep -q 'notebook.css' "$tmp/index.html" || { echo "build-lab: no </head> in notebooks/index.html to add the stylesheets" >&2; exit 1; }
cp "$tmp/index.html" "$out/notebooks/index.html"

echo "$hash" > "$out/.build-hash"
echo "build-lab: built $out"
