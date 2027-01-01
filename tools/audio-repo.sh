#!/usr/bin/env bash
# Copy the finished audio into ./sloka-book-audio, a repository of its own that GitHub Pages serves to the app.
# Commits there, but never pushes. Old sounds stay, because phones that still have the old app ask for them;
# add --clean to drop them.
set -euo pipefail
cd "$(dirname "$0")/.."
R=sloka-book-audio
URL=https://github.com/kspviswa/sloka-book-audio.git
[ -d "$R/.git" ] || { git init -q -b main "$R"; git -C "$R" remote add origin "$URL"; }
for d in books/[!_]*/audio; do
  [ -d "$d" ] || continue
  id=$(basename "$(dirname "$d")")
  mkdir -p "$R/$id"
  if [ "${1:-}" = --clean ]; then rsync -a --delete "$d/" "$R/$id/"; else rsync -a "$d/" "$R/$id/"; fi
done
touch "$R/.nojekyll"          # serve the files exactly as they are
cp tools/audio-repo.md "$R/README.md"
# every sound the app will ask for must be here
python3 - "$R" <<'P'
import glob, json, os, sys
bad = []
for t in glob.glob("books/[!_]*/voices.json"):
    d = os.path.dirname(t); id = os.path.basename(d)
    lines = json.load(open(f"{d}/timings.json"))["lines"] if os.path.exists(f"{d}/timings.json") else []      # a Vedic book has none
    want = [l["f"] for l in lines] + json.load(open(t))["f"]
    bad += [f"{id}/{f}" for f in want if not os.path.exists(f"{sys.argv[1]}/{id}/{f}")]
if bad: sys.exit(f"{len(bad)} sounds are missing, such as {bad[0]}. Run tools/audio.sh first.")
P
git -C "$R" add -A
git -C "$R" diff --cached --quiet || git -C "$R" commit -qm "Update audio"
echo "$R is ready: $(find "$R" -name '*.m4a' | wc -l | tr -d ' ') sounds"
echo "To publish: git -C $R push -u origin main"
