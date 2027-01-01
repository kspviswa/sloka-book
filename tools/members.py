"""Put the member words of long words (samasta-pada) into a book's breakdowns.

    python3 tools/members.py <book id>      (or no id: every book that has a samasa.txt)

Sandhi rules alone cannot say how a compound was meant, so this is written down by people: books/<id>/samasa.txt
holds one long word to a line, `word = member + member`, under a heading that says whose reading it is.
A line `word : meaning` gives a meaning where the dictionary has none or the rules built a wrong one.
Adds to books/<id>/words.json, for each such word: m (its members), by (the heading), and a meaning built from them.
tools/lexicon.py runs this at the end.
"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NASALS = [("क-घ", "ङ्"), ("च-झ", "ञ्"), ("ट-ढ", "ण्"), ("त-ध", "न्"), ("प-भ", "म्")]


def key(w):
    """The same spelling as keyOf in src/lexicon.ts."""
    w = re.sub(r"[।॥,.\d\u0951\u0952\u1cd0-\u1cff]", "", w.replace("ॐ", "ओम्").replace("ꣳ", "ं"))
    w = re.sub("ं$", "म्", re.sub("([ाआ])ऽ+", r"\1", w))
    for c, n in NASALS: w = re.sub(f"ं(?=[{c}])", n, w)
    return w


def read(path):
    by = None
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        line = line.strip()
        if line.startswith("# "): by = line[2:]
        elif " : " in line: yield line.split(" : ")[0].strip(), line.split(" : ")[1].strip(), None
        elif " = " in line:
            w, m = line.split(" = "); m = [x.strip() for x in m.split("+")]
            if not by or len(m) < 2 or not all(m): sys.exit(f"{path}:{n}: expected `word = member + member`, under a # heading")
            yield w.strip(), m, by


def run(book):
    path = f"{ROOT}/books/{book}/words.json"
    lex = json.load(open(path, encoding="utf-8")); words = lex["words"]
    for e in words.values(): e.pop("m", None); e.pop("by", None)
    unknown, n = set(), 0
    def find(w, last):
        for p in (("", "=", "~") if last else ("=", "", "~")):
            if p + key(w) in words: return p + key(w)
        for p in ("=" + re.sub("(ः|ाः)$", "स्", key(w)), "=" + re.sub("ः$", "", key(w))):          # चक्षुः is the stem चक्षुस्
            if p in words: return p
        unknown.add(w); return key(w)
    rows, also = list(read(f"{ROOT}/books/{book}/samasa.txt")), {}
    for w, g, by in rows:
        if by: continue
        ks = [p + key(w) for p in ("", "=", "~") if p + key(w) in words]
        for k in ks: words[k]["g"] = g
        if not ks: also[key(w)] = g
    for w, m, by in rows:
        if not by: continue
        ks = [find(x, i == len(m) - 1) for i, x in enumerate(m)]
        for p in ("", "=", "~"):
            e = words.get(p + key(w))
            if e is None: continue
            e["m"], e["by"] = ks, by; n += 1
            if " + " in e.get("g", " + "):          # no dictionary entry of its own
                e["g"] = " + ".join(re.split(r"; | / |, (?=to )|: ", words.get(k, {}).get("g") or also.get(k) or "…")[0] for k in ks)
    lex["read"], lex["also"] = True, also
    json.dump(lex, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{book}: {n} words opened into their members" + (f"; {len(unknown)} members do not open further: {' '.join(sorted(unknown))}" if unknown else ""))


if __name__ == "__main__":
    for b in sys.argv[1:] or sorted(os.path.basename(os.path.dirname(p)) for p in glob.glob(f"{ROOT}/books/[!_]*/samasa.txt")): run(b)
