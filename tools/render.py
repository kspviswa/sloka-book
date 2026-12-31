"""Render the chant, word clips and timings for a built-in book.

    .models/venv/bin/python tools/render.py mahalakshmi-ashtakam [--only 1,2] [--force]

Reads  books/<id>/book.json
Writes books/<id>/audio/*.m4a and books/<id>/timings.json
Lines whose text has not changed are kept, so an interrupted run can simply be repeated.
"""
import argparse, glob, hashlib, json, os, subprocess, sys, time
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = os.path.join(ROOT, ".models")
sys.path[:0] = [os.path.join(M, "vagdhenu/src"), os.path.join(M, "alpa")]
SR = 24000
SEED = 60
PER_FILE = 80


def book_lines(book):
    defs, lines = {}, []
    for s in book["sections"]:
        for v in s["verses"]:
            for ln in v["lines"]:
                words = []
                for w in ln:
                    if "ref" in w:
                        w = defs[w["ref"]]
                    else:
                        defs[w["w"]] = w
                    words.append(w["w"])
                lines.append(words)
    return lines, defs


def save(path, y, rate="64k"):
    y = np.asarray(y, np.float32)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-c:a", "aac", "-b:a", rate, "-movflags", "+faststart", path], input=y.tobytes(), check=True)


def level(y, rms=0.09):
    v = y[np.abs(y) > 0.01]
    y = y * (rms / (np.sqrt((v ** 2).mean()) + 1e-9))
    return y * min(1, 0.95 / np.abs(y).max())


class Alpa:
    """Small speaking voice. Used for single words, and as a ruler to find words inside the chant."""
    def __init__(self):
        import onnxruntime as ort
        from alpa import text
        self.text = text
        self.s = ort.InferenceSession(os.path.join(M, "alpa/onnx/alpa-v0.2.onnx"), providers=["CPUExecutionProvider"])
        self.phonemize = next(getattr(text, n) for n in ("phonemize", "text_to_tokens", "encode") if hasattr(text, n))

    def __call__(self, t, speed=1.0):
        p = self.phonemize(t)
        one = lambda x: np.array([x], np.float32)
        audio, dur = self.s.run(["audio", "durations"], {
            "tokens": np.array([p.ids], np.int64), "weight": np.array([p.weight], np.int64),
            "voice": np.array([1], np.int64), "speed": one(speed), "pitch_shift": one(0), "pitch_range": one(1)})
        return audio[0], dur[0], p.symbols


def word_times(alpa, words, chant):
    """Speak the line with known word boundaries, then warp those boundaries onto the chant."""
    import librosa
    spoken, dur, sym = alpa(" ".join(words))
    ends, at = [], 0
    for d, s in zip(dur, sym):
        if s == "<sp>" or s == "<eos>":
            ends.append(at * 256 / SR)
        at += d
    assert len(ends) == len(words), (len(ends), words, sym)
    hop = 240
    def feat(y):
        m = librosa.feature.mfcc(y=y, sr=SR, n_mfcc=20, hop_length=hop, n_fft=1024)[1:]
        m = (m - m.mean(1, keepdims=True)) / (m.std(1, keepdims=True) + 1e-6)
        return np.vstack([m, librosa.feature.delta(m)])
    _, path = librosa.sequence.dtw(feat(spoken), feat(chant), metric="cosine")
    path = path[::-1]
    out, start = [], 0.0
    for k, e in enumerate(ends):
        j = path[path[:, 0] >= min(e * SR / hop, path[-1, 0])][0, 1] * hop / SR
        if k == len(ends) - 1:
            voiced = np.nonzero(np.abs(chant) > 0.02)[0]
            j = voiced[-1] / SR
        out.append([round(start, 3), round(float(max(j, start + 0.08)), 3)]); start = out[-1][1]
    return out


def tonic(chants):
    """The drone note: the pitch lines come to rest on."""
    import librosa
    ends = []
    for c in chants:
        f = librosa.yin(c, fmin=80, fmax=400, sr=SR, hop_length=480)
        r = librosa.feature.rms(y=c, hop_length=480)[0][:len(f)]
        ends.append(np.median(f[:len(r)][r > 0.04][-12:]))
    hz = float(np.median(ends))
    off = 12 * np.log2(np.array(ends) / hz)
    print(f"tonic {hz:.1f} Hz; line endings vary by up to {np.abs(off).max():.1f} semitones")
    return round(hz, 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("book"); ap.add_argument("--only"); ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    d = os.path.join(ROOT, "books", a.book)
    book = json.load(open(f"{d}/book.json"))
    assert book["lang"] == "sa" and not book.get("vedic"), "The chant voice is for non-Vedic Sanskrit only."
    os.makedirs(f"{d}/audio", exist_ok=True)
    cache = os.path.join(M, "cache", a.book); os.makedirs(cache, exist_ok=True)
    lines, defs = book_lines(book)
    only = {int(x) - 1 for x in a.only.split(",")} if a.only else None
    alpa, r, out, chants = Alpa(), None, [], []
    for i, words in enumerate(lines):
        if only is not None and i not in only: continue
        text = " ".join(words)
        key = hashlib.sha1(f"{SEED}|{book['metre']}|{text}".encode()).hexdigest()[:12]
        npy = f"{cache}/{key}.npy"
        if a.force or not os.path.exists(npy):
            if r is None:
                from vagdhenu_mlx import Renderer
                r = Renderer(f"{M}/mlx")
            t = time.time()
            _, y = r.render_one([text], book["metre"], seed=SEED)
            np.save(npy, y)
            print(f"line {i+1}/{len(lines)}: {len(y)/SR:.1f}s of audio in {time.time()-t:.1f}s", flush=True)
        y = level(np.load(npy))
        f = f"{i+1:03d}.m4a"
        save(f"{d}/audio/{f}", y)
        chants.append(y)
        out.append({"f": f, "d": round(len(y) / SR, 3), "w": word_times(alpa, words, y)})
    if only is not None:
        print(json.dumps(out, ensure_ascii=False)); return
    # every word and every piece the rules can cut it into (endings such as -kta are not spoken).
    # Split over several small files so that a page only fetches the ones it needs.
    lex = json.load(open(f"{d}/words.json"))["words"]
    texts = list(dict.fromkeys([w["w"] for w in defs.values()] + [k.strip("√=~-") for k in lex if k[0] != "-"]))
    texts = [t for t in texts if t]
    for old in glob.glob(f"{d}/audio/words*.m4a"): os.remove(old)
    spoken = os.path.join(M, "cache", "words"); os.makedirs(spoken, exist_ok=True)       # shared by every book
    clips, files = {}, []
    for n in range(0, len(texts), PER_FILE):
        buf, at = [], 0
        for t in texts[n:n + PER_FILE]:
            npy = f"{spoken}/{hashlib.sha1(t.encode()).hexdigest()[:16]}.npy"
            try:
                if not os.path.exists(npy): np.save(npy, np.asarray(alpa(t, 0.8)[0], np.float32))
                y = level(np.load(npy), 0.08)
            except Exception as e: print("no voice for", t, e); continue
            clips[t] = [len(files), round(at / SR, 3), round((at + len(y)) / SR, 3)]
            buf += [y, np.zeros(SR // 5, np.float32)]; at += len(y) + SR // 5
        files.append(f"words-{len(files)+1:02d}.m4a")
        save(f"{d}/audio/{files[-1]}", np.concatenate(buf), "40k")
    json.dump({"tonic": tonic(chants), "lines": out, "say": {"f": files, "clips": clips}},
              open(f"{d}/timings.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"{len(out)} lines, {sum(x['d'] for x in out):.0f}s of chant, {len(clips)} word clips")


main()
