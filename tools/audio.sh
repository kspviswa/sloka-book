#!/usr/bin/env bash
# Make the audio from scratch: download what is needed, then sing and speak every book.
#
#   tools/audio.sh                        every book the chant voice can sing
#   tools/audio.sh mahalakshmi-ashtakam   only the books named
#
# Can be stopped with Ctrl-C and run again; finished lines and words are kept.
set -euo pipefail
cd "$(dirname "$0")/.."
for id in "$@"; do
  [ -f "books/$id/book.json" ] || { echo "There is no book called $id. Books: $(cd books && ls -d [!_]*/ | tr -d / | tr '\n' ' ')" >&2; exit 1; }
done
tools/setup.sh
if [ $# -eq 0 ]; then
  # Tamil and Vedic books have no chant voice; they scroll silently.
  set -- $(.models/venv/bin/python - <<'P'
import glob, json
for f in sorted(glob.glob("books/[!_]*/book.json")):
    b = json.load(open(f, encoding="utf-8"))
    if b["lang"] == "sa" and not b.get("vedic"): print(b["id"])
P
)
fi
for id in "$@"; do
  printf '\n== %s ==\n' "$id"
  if [ -f "books/$id/words.json" ]; then .models/venv/bin/python -W ignore tools/render.py "$id"
  else .models/venv/bin/python tools/book.py make "$id"; fi
done
printf '\nDone. Start the app with: npm install && npm run dev\n'
