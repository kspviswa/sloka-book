"""Build the word dictionary behind the Workbench.

    .models/venv/bin/python tools/lexicon.py

Vidyut (MIT) is an implementation of Pāṇini's grammar. A form often has dozens of possible readings,
so lexicon/readings.sa.json says which one the verse intends. Each step is then derived from scratch
with Vidyut; a step counts as confirmed only if the rules produce exactly that form. Meanings are
checked against the Digital Corpus of Sanskrit dictionary (Oliver Hellwig, CC BY 4.0).

Writes lexicon/sa.json. Per entry: g meaning, p pieces, r how they join,
s Pāṇini's rules as [number, sūtra, form so far]. No s on a split means it is a traditional note.
"""
import csv, json, os, re
from vidyut.lipi import transliterate, Scheme
from vidyut.prakriya import (Data, Dhatu, Krt, Lakara, Linga, Pada, Pratipadika, Prayoga, Purusha, Sanadi,
                             Taddhita, Vacana, Vibhakti, Vyakarana)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = os.path.join(ROOT, ".models")
slp = lambda s: transliterate(s, Scheme.Devanagari, Scheme.Slp1)
name = lambda x: repr(x).split(".")[-1]
deva = lambda s: transliterate(s, Scheme.Slp1, Scheme.Devanagari)
iast = lambda s: transliterate(s, Scheme.Devanagari, Scheme.Iast)
V = Vyakarana()
sutras = {r["code"]: r["text"] for r in csv.DictReader(open(f"{M}/vidyut-data/prakriya/sutrapatha.tsv"), delimiter="\t")}
roots = {}
for e in Data(f"{M}/vidyut-data/prakriya").load_dhatu_entries():
    for p in V.derive(e.dhatu):
        roots.setdefault(p.text, []).append(e.dhatu)
        if name(e.dhatu.gana) == "Curadi" and p.text.endswith("i"): roots.setdefault(p.text[:-1], []).append(e.dhatu)
    roots.setdefault(getattr(e, "clean_text", ""), []).append(e.dhatu)

PREFIX = {"आ": "AN", "प्र": "pra", "सम्": "sam", "अव": "ava", "अनु": "anu", "वि": "vi", "नि": "ni", "उद्": "ud"}
# which of Pāṇini's endings to try first for each plain ending
KRT = {"-त": ["kta"], "-इत": ["kta"], "-न": ["kta"], "-ति": ["ktin", "ktic"], "-इन्": ["Rini~"], "-अन": ["lyu~w", "lyu~"],
       "-अ": ["ac", "ka", "GaY", "ap", "wa", "qa", "a", "aR", "Ga"], "-वर": ["varac"], "-त्र": ["zwran"], "-मन्": ["mani~n"], "-इ": ["ki"], "": ["kvi~p"]}
TAD = {"-मत्": ["matu~p"], "-य": ["yat", "ya", "zyaY", "Rya", "yak"], "-अ": ["aR", "aY"], "-दा": ["dA"], "-क": ["kan", "ka"], "-त्य": ["tyap"], "-र": ["ra"], "-म": ["ma"]}
krt = {str(k): k for k in Krt.choices()}
tad = {str(k): k for k in Taddhita.choices()}
CASE = {"Prathama": "subject form", "Sambodhana": "form for calling out to someone", "Dvitiya": "object form", "Trtiya": "“by” or “with” form",
        "Caturthi": "“to” or “for” form", "Panchami": "“from” form", "Sasthi": "“of” form", "Saptami": "“in” or “at” form"}
GENDER = {"Pum": "masculine", "Stri": "feminine", "Napumsaka": "neuter"}


def steps(prakriya):
    out, last = [], None
    for s in prakriya.history:
        bits = ["".join(c for c in getattr(x, "text", x) if c not in "~^\\") for x in s.result]
        now = "".join(bits)
        if now != last and s.code in sutras:
            out.append([s.code, deva(sutras[s.code]), " + ".join(deva(b) for b in bits if b)])
        last = now
    return out


def tryall(args, want):
    for a in args:
        try:
            for p in V.derive(a):
                if p.text == want or p.text.replace("M", "m") == want.replace("M", "m"):
                    return a, p
        except (TypeError, ValueError):
            continue
    return None, None


def stem_of(text, fem=False):
    return Pratipadika.nyap(text) if fem else Pratipadika.basic(text)


def finals(want):
    """The same word before a pause: Vidyut writes final visarga and voicing its own way."""
    return {want, want[:-1] + "H" if want.endswith("s") else want, want[:-1] + "m" if want.endswith("M") else want, want[:-1] + "H" if want.endswith("r") else want}


def derive(form, e):
    """Return (steps, sentence) if Pāṇini's rules give this form from these pieces."""
    want, ps = slp(form), e.get("p", [])
    rt = [p[1:] for p in ps if p.startswith("√")]
    pre = [PREFIX.get(p[:-1]) for p in ps if p.endswith("-") and not p.startswith("-")]
    end = [p for p in ps if p.startswith("-")]
    plain = [p for p in ps if p[0] not in "√-" and not p.endswith("-")]
    if None in pre: return None
    if rt and form not in VERBS:                                        # root + ending
        ds = [d.with_prefixes(pre) if pre else d for d in roots.get(slp(rt[0]), [])]
        ds += [d.with_sanadi([Sanadi.Ric]) for d in ds]
        order = KRT.get(end[0] if end else "", [])
        _, p = tryall((Pratipadika.krdanta(d, krt[k]) for k in order for d in ds if k in krt), want)
        return p and (steps(p), None)
    if form in VERBS:                                                   # verbs
        r, l, up = VERBS[form]
        ds = [d.with_prefixes(up) if up else d for d in roots.get(slp(r), [])]
        _, p = tryall((Pada.Tinanta(d, Prayoga.Kartari, l, Purusha.Prathama, Vacana.Eka) for d in ds), want)
        return p and (steps(p), None)
    if len(plain) == 1 and not end and not pre:                         # case form
        base = slp(plain[0])
        case = [Vibhakti.Sambodhana] if "call out" in e.get("r", "") else [Vibhakti.Saptami] if "place" in e.get("r", "") or "time when" in e.get("r", "") \
            else [Vibhakti.Dvitiya, Vibhakti.Prathama] if "acted on" in e.get("r", "") else [Vibhakti.Prathama]
        ends = [Linga.Stri] if base[-1] in "AI" else [Linga.Stri, Linga.Pum, Linga.Napumsaka] if case[0] == Vibhakti.Sambodhana else [Linga.Pum, Linga.Napumsaka, Linga.Stri]
        for w in finals(want):
            a, p = tryall((Pada.Subanta(stem_of(base, f), g, c, Vacana.Eka) for c in case for g in ends for f in ((True, False) if base[-1] in "AI" else (False,))), w)
            if p: return steps(p), (name(a.linga), name(a.vibhakti))
        return None
    if len(plain) == 1 and len(end) == 1 and end[0] in ("-आ", "-ई"):    # feminine stem
        _, p = tryall([Pada.Subanta(stem_of(slp(plain[0])), Linga.Stri, Vibhakti.Prathama, Vacana.Eka)], want)
        return p and (steps(p), None)
    if len(end) == 1 and end[0] in TAD and (len(plain) == 1 or pre):    # noun + ending
        base = slp(plain[0]) if plain else slp([x for x in ps if x.endswith("-") and x[0] != "-"][0][:-1])
        _, p = tryall((Pratipadika.taddhitanta(stem_of(base), tad[t]) for t in TAD[end[0]] if t in tad), want)
        return p and (steps(p), None)
    if len(plain) == 1 and pre and not end:                             # prefix + an already derived word
        inner = R.get(plain[0], {})
        if any(x.startswith("√") for x in inner.get("p", [])):
            keep = [x for x in ps if x.endswith("-")]
            return derive(form, {**inner, "p": keep + inner["p"]})
    return None


VERBS = {"अस्तु": ("अस्", Lakara.Lot, []), "भवेत्": ("भू", Lakara.VidhiLin, []), "पठेत्": ("पठ्", Lakara.VidhiLin, []),
         "आप्नोति": ("आप्", Lakara.Lat, []), "प्राप्नोति": ("आप्", Lakara.Lat, ["pra"]), "अवाप्नोति": ("आप्", Lakara.Lat, ["ava"])}
R = json.load(open(f"{ROOT}/lexicon/readings.sa.json"))


def dictionary():
    d = {}
    for r in csv.DictReader(open(f"{M}/sources/dcs-dictionary.csv"), delimiter="\t"):
        if r["word"] and r["meanings"] and not (r["preverbs"] or "").strip():
            d.setdefault(r["word"], []).append((r["grammar"] or "", r["meanings"]))
    return d


def meaning(k, g, dcs):
    """Only the senses that agree with the meaning intended here: one spelling often covers unrelated words."""
    if k.startswith("-") or k.endswith("-"): return None
    root = k.startswith("√")
    stem = lambda t: {w[:5] for w in re.findall(r"[a-zāīūṛṃśṣṇṭḍñṅ]{3,}", t.lower())} - SMALL
    want, found = stem(g), []
    for grammar, m in dcs.get(iast(k.strip("√")), []):
        if root != grammar[:1].isdigit(): continue
        for x in m.split(";"):
            x = re.sub(r"\s*\([^)]*\)?", "", x).strip(" .")
            if x and x.isascii() and len(x) < 60 and want & stem(x) and x not in found: found.append(x)
    return "; ".join(found) or None


SMALL = {"the", "one", "one'", "she", "who", "that", "with", "and", "for", "from", "make", "makes", "makin", "word", "you", "what", "has", "have", "havin", "being", "does", "goes"}


if __name__ == "__main__":
    dcs, out, yes, no, odd = dictionary(), {}, [], [], []
    for k, e in R.items():
        o = {x: e[x] for x in ("g", "p", "r") if x in e}
        if k[0] != "-" and not k.endswith("-") and iast(k.strip("√")) in dcs and not meaning(k, e["g"], dcs): odd.append(k)
        if "p" in e:
            got = derive(k, e)
            if got:
                o["s"] = got[0]
                if got[1]: o["r"] = f"The {CASE[got[1][1]]}, {GENDER[got[1][0]]} singular, of {e['p'][0]}." + (" " + e["r"].split(". ", 1)[1] if ". " in e.get("r", "") else "")
                yes.append(k)
            else: no.append(k)
        out[k] = o
    json.dump(out, open(f"{ROOT}/lexicon/sa.json", "w"), ensure_ascii=False, indent=1)
    print(f"{len(yes)} of {len(yes)+len(no)} splits confirmed by Pāṇini's rules")
    print("traditional notes:", " ".join(no))
    print("meanings to check, no matching dictionary sense:", " ".join(odd))
