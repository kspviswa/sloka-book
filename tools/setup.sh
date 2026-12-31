#!/usr/bin/env bash
# One-off setup for rendering audio on Apple silicon. Everything lands in .models/ (git-ignored).
# Only needed to add or re-render built-in books; the website itself does not use any of this.
set -euo pipefail
cd "$(dirname "$0")/.."
M=$PWD/.models
mkdir -p "$M"
if [ ! -d "$M/vagdhenu" ]; then
  git clone -q https://github.com/prathoshap/vagdhenu "$M/vagdhenu"
  git -C "$M/vagdhenu" checkout -q 8bd7733dd1aba6352235fe83eb3dfac322a343eb
fi
[ -d "$M/venv" ] || uv venv -q -p 3.12 "$M/venv"
uv pip install -q -p "$M/venv/bin/python" -r "$M/vagdhenu/requirements-mlx.txt" huggingface_hub onnxruntime librosa vidyut==0.4.0 msgpack
PY=$M/venv/bin/python
"$PY" - "$M" <<'P'
import sys
from huggingface_hub import hf_hub_download
m = sys.argv[1]
for f in ["voice_steer_ema_2026-06-17.pt", "voc_bigvgan_EMA_2026-06-11.pth", "vocab.txt"]:
    import os
    if f == "vocab.txt" or not os.path.exists(f"{m}/mlx/dit.safetensors"):
        hf_hub_download("prathoshap/vagdhenu", f, local_dir=f"{m}/ckpt")
for f in ["onnx/alpa-v0.2.onnx", "onnx/alpa-v0.2.json", "alpa/text.py", "alpa/__init__.py"]:
    hf_hub_download("77ethers/alpa", f, local_dir=f"{m}/alpa")
P
if [ ! -f "$M/mlx/dit.safetensors" ]; then
  uv venv -q -p 3.12 "$M/convert"
  uv pip install -q -p "$M/convert/bin/python" torch safetensors numpy mlx soundfile pydub indic-transliteration scipy
  PYTHONPATH="$M/vagdhenu/src" "$M/convert/bin/python" -m vagdhenu_mlx.convert \
    --voice "$M/ckpt/voice_steer_ema_2026-06-17.pt" --vocoder "$M/ckpt/voc_bigvgan_EMA_2026-06-11.pth" \
    --vocab "$M/ckpt/vocab.txt" --out "$M/mlx"
  rm -rf "$M/convert"
fi
# grammar rules and dictionary for tools/lexicon.py
if [ ! -d "$M/vidyut-data" ]; then
  mkdir -p "$M/vidyut-data"
  curl -fsSL https://github.com/ambuda-org/vidyut/releases/download/py-0.4.0/data-0.4.0.zip -o "$M/vidyut-data.zip"
  unzip -q "$M/vidyut-data.zip" -d "$M/vidyut-data" && rm "$M/vidyut-data.zip"
fi
mkdir -p "$M/sources"
[ -f "$M/sources/dcs-dictionary.csv" ] || curl -fsSL https://raw.githubusercontent.com/OliverHellwig/sanskrit/master/dcs/data/conllu/lookup/dictionary.csv -o "$M/sources/dcs-dictionary.csv"
echo "setup complete"
