#!/usr/bin/env bash
# Download everything needed to make the audio and the word breakdowns, into .models/ (git-ignored).
# The website itself uses none of it. Safe to repeat: finished parts are skipped, broken downloads start again.
set -euo pipefail
cd "$(dirname "$0")/.."
M=$PWD/.models
say() { printf '\n%s\n' "$*"; }
stop() { printf '\n%s\n' "$*" >&2; exit 1; }

[ "$(uname -s)-$(uname -m)" = Darwin-arm64 ] || stop "This needs a Mac with Apple silicon (M1 or later). The app still works here without audio: npm install && npm run dev"
missing=""
for t in git uv ffmpeg curl unzip; do command -v "$t" >/dev/null || missing="$missing $t"; done
[ -z "$missing" ] || stop "Please install these first:$missing
With Homebrew (https://brew.sh): brew install$missing"
if [ ! -f "$M/mlx/dit.safetensors" ]; then
  free=$(df -g . | awk 'NR==2 {print $4}')
  [ "$free" -ge 8 ] || stop "This needs about 8 GB of free disk space, and only $free GB is free."
fi
mkdir -p "$M"

if [ ! -d "$M/vagdhenu" ]; then
  say "Chant voice, code (Vāgdhenu)"
  rm -rf "$M/vagdhenu.part"
  git clone -q https://github.com/prathoshap/vagdhenu "$M/vagdhenu.part"
  git -C "$M/vagdhenu.part" checkout -q 8bd7733dd1aba6352235fe83eb3dfac322a343eb
  mv "$M/vagdhenu.part" "$M/vagdhenu"
fi

say "Python packages"
PY=$M/venv/bin/python
[ -x "$PY" ] || uv venv -q -p 3.12 "$M/venv"
uv pip install -q -p "$PY" -r tools/requirements.txt

say "Voices (about 1.8 GB the first time)"
"$PY" - "$M" <<'P'
import os, sys
from huggingface_hub import hf_hub_download
m = sys.argv[1]
if not os.path.exists(f"{m}/mlx/dit.safetensors"):
    for f in ["voice_steer_ema_2026-06-17.pt", "voc_bigvgan_EMA_2026-06-11.pth", "vocab.txt"]:
        hf_hub_download("prathoshap/vagdhenu", f, revision="0b8b7474c1899471b3d2b6a3ee919ab6c9373ebc", local_dir=f"{m}/ckpt")
for f in ["onnx/alpa-v0.2.onnx", "onnx/alpa-v0.2.json", "alpa/text.py", "alpa/__init__.py"]:
    hf_hub_download("77ethers/alpa", f, revision="10f84e71ab6bf40f00859e1fa763156a44541763", local_dir=f"{m}/alpa")
P

if [ ! -f "$M/mlx/dit.safetensors" ]; then
  say "Preparing the chant voice for this Mac"
  rm -rf "$M/convert" "$M/mlx.part"
  uv venv -q -p 3.12 "$M/convert"
  uv pip install -q -p "$M/convert/bin/python" -r tools/requirements.txt torch==2.16.0 safetensors==0.8.0
  PYTHONPATH="$M/vagdhenu/src" "$M/convert/bin/python" -m vagdhenu_mlx.convert \
    --voice "$M/ckpt/voice_steer_ema_2026-06-17.pt" --vocoder "$M/ckpt/voc_bigvgan_EMA_2026-06-11.pth" \
    --vocab "$M/ckpt/vocab.txt" --out "$M/mlx.part"
  rm -rf "$M/mlx"; mv "$M/mlx.part" "$M/mlx"
  rm -rf "$M/convert"
fi

if [ ! -d "$M/vidyut-data" ]; then
  say "Grammar rules (Vidyut)"
  rm -rf "$M/vidyut-data.part"
  curl -fsSL https://github.com/ambuda-org/vidyut/releases/download/py-0.4.0/data-0.4.0.zip -o "$M/vidyut-data.zip"
  unzip -q "$M/vidyut-data.zip" -d "$M/vidyut-data.part"
  mv "$M/vidyut-data.part" "$M/vidyut-data"; rm "$M/vidyut-data.zip"
fi

if [ ! -f "$M/sources/dcs-dictionary.csv" ]; then
  say "Dictionary (Digital Corpus of Sanskrit)"
  mkdir -p "$M/sources"
  curl -fsSL https://raw.githubusercontent.com/OliverHellwig/sanskrit/8aeed5a1343d0e48b64eb32af8c00e8c6eb29359/dcs/data/conllu/lookup/dictionary.csv -o "$M/sources/dictionary.part"
  mv "$M/sources/dictionary.part" "$M/sources/dcs-dictionary.csv"
fi
say "Setup complete."
