"""Add a book from a plain text file, or prepare everything a book needs.

    python3 tools/book.py new <id> <text file> --name "Sri Suktam" --title "श्रीसूक्तम्" [--lang sa|ta]
    python3 tools/book.py make <id>
    python3 tools/book.py lines <id>        every line with its number, for naming pictures

See books/_template/README.md.
"""
import argparse, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read_text(path):
    sections, verse = [], None
    for row in open(path, encoding="utf-8").read().splitlines() + [""]:
        row = row.strip()
        if row.startswith("#"):
            sections.append({"title": row.lstrip("# "), "verses": []}); verse = None
        elif not row: verse = None
        elif row.startswith(">"):
            if verse is None: sys.exit(f"This translation has no line above it: {row}")
            verse["en"][-1] = row[1:].strip()
        else:
            words = re.sub(r"[0-9०-९௦-௯|।॥.,;:!?\"“”()\[\]]+", " ", row).split()
            if not words: continue
            if not sections: sections.append({"verses": []})
            if verse is None:
                verse = {"n": str(len(sections[-1]["verses"]) + 1), "en": [], "lines": []}; sections[-1]["verses"].append(verse)
            verse["en"].append(""); verse["lines"].append([{"w": w} for w in words])
    for s in sections:
        for v in s["verses"]:
            if not any(v["en"]): del v["en"]
    return [s for s in sections if s["verses"]]


def new(a):
    d = f"{ROOT}/books/{a.id}"
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", a.id): sys.exit("Use small letters, digits and hyphens for the id.")
    if os.path.exists(d): sys.exit(f"books/{a.id} already exists.")
    sections = read_text(a.text)
    if not sections: sys.exit("No lines found in the text file.")
    book = json.load(open(f"{ROOT}/books/_template/book.json", encoding="utf-8"))
    book.update(id=a.id, lang=a.lang, name=a.name, title=a.title, sources=[], sections=sections)
    for k in ("about", "metre", "art"): book[k] = ""
    os.makedirs(d); json.dump(book, open(f"{d}/book.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"books/{a.id}/book.json: {sum(len(s['verses']) for s in sections)} verses. Now fill in about, metre and sources.")


def make(a):
    book = json.load(open(f"{ROOT}/books/{a.id}/book.json", encoding="utf-8"))
    if book["lang"] != "sa": return print("Tamil books scroll silently and need nothing more.")
    py = f"{ROOT}/.models/venv/bin/python"
    if not os.path.exists(py): sys.exit("Run tools/setup.sh first.")
    subprocess.run([py, "-W", "ignore", f"{ROOT}/tools/lexicon.py", a.id], check=True)
    if book.get("vedic"): return print("The chant voice does not know Vedic accents, so no audio was made.")
    if not book.get("metre"): sys.exit("Fill in the metre first; the chant follows it.")
    subprocess.run([py, "-W", "ignore", f"{ROOT}/tools/render.py", a.id], check=True)


def lines(a):
    book, n = json.load(open(f"{ROOT}/books/{a.id}/book.json", encoding="utf-8")), 0
    for s in book["sections"]:
        print(f"\n# {s.get('title', '')}")
        for v in s["verses"]:
            for k, ln in enumerate(v["lines"]):
                n += 1
                print(f"{n:4}  {v.get('n', '') if k == 0 else '':>4}  {' '.join(w.get('ref') or w['w'] for w in ln)}")
                if v.get("en"): print(f"            {v['en'][k]}")


ap = argparse.ArgumentParser(); sub = ap.add_subparsers(required=True)
n = sub.add_parser("new"); n.add_argument("id"); n.add_argument("text"); n.add_argument("--name", required=True); n.add_argument("--title", required=True)
n.add_argument("--lang", choices=["sa", "ta"], default="sa"); n.set_defaults(run=new)
m = sub.add_parser("make"); m.add_argument("id"); m.set_defaults(run=make)
l = sub.add_parser("lines"); l.add_argument("id"); l.set_defaults(run=lines)
a = ap.parse_args(); a.run(a)
