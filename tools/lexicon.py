"""Break every word of a Sanskrit book down, by rule, to its roots.

    .models/venv/bin/python tools/lexicon.py <book id>      (or no id: every Sanskrit book)

Works on any Sanskrit text and knows nothing about particular ones. It does not decide what the poet meant:
it lists every reading the rules allow and leaves the choice to the reader.

  cuts   Sandhi rules run backwards. A cut is kept if every piece is a word the grammar can form and the
         dictionary knows. Order is by general preference only (fuller, commoner kinds of word first).
  forms  Which stem, in which case or tense, gives this form (Vidyut's word database).
  roots  Which root and ending give this stem, with Panini's rules step by step (Vidyut).
Meanings: Digital Corpus of Sanskrit dictionary (Oliver Hellwig, CC BY 4.0) for words, Vidyut for roots.

Writes books/<id>/words.json. Keys: "word", "=stem", "√root", "-ending", "prefix-".
"""
import csv, glob, json, os, re, sys
import members
import msgpack
from collections import defaultdict
from functools import lru_cache
from vidyut.kosha import Kosha
from vidyut.lipi import transliterate, Scheme
from vidyut.prakriya import Dhatu, Vyakarana

sys.setrecursionlimit(10000)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = f"{ROOT}/.models/vidyut-data"
NASAL = {**dict.fromkeys("kKgG", "N"), **dict.fromkeys("cCjJ", "Y"), **dict.fromkeys("wWqQ", "R"), **dict.fromkeys("tTdD", "n"), **dict.fromkeys("pPbB", "m")}
def norm(s):
    """One spelling for each word: a dot before a stop is that stop's own nasal, and an avagraha after long a only marks the join."""
    return re.sub(r"M(?=([kKgGcCjJwWqQtTdDpPbB]))", lambda m: NASAL[m.group(1)], s.replace("A''", "A").replace("A'", "A"))
slp = lambda s: norm(transliterate(re.sub("[\u0951\u0952\u1cd0-\u1cff]", "", s).replace("ॐ", "ओम्").replace("ꣳ", "ं"),          # svara marks change the tune, not the word
                                    Scheme.Devanagari, Scheme.Slp1))
deva = lambda s: transliterate(s, Scheme.Slp1, Scheme.Devanagari)
name = lambda x: repr(x).split(".")[-1]
kosha, grammar = Kosha(f"{DATA}/kosha"), Vyakarana()
VOWELS = set("aAiIuUfFxXeEoO")

sutra = {r["code"]: r["text"] for f in ("varttikas", "sutrapatha") for r in csv.DictReader(open(f"{DATA}/prakriya/{f}.tsv"), delimiter="\t")}
sandhi = defaultdict(set)
for r in csv.DictReader(open(f"{DATA}/sandhi/rules.csv")):
    sandhi[r["result"].replace(" ", "")].add((r["first"], r["second"]))
LONGEST = max(map(len, sandhi))
# dictionary notes about letters and grammar, or left in German, are not meanings
NOT_MEANING = re.compile(r"(?i)^(the |a )?(sound|letter|letters|root|verb|ending|suffix|affix|word|pronoun|particle|nasal|substitute|reduplication|labial|dental)\b|^=|^ifc|^N\. of"
                         r"|affix|infix|suffix|endung|charakter|taddh|uṇādi|\bbīja\b|substitut|\bthe (sound|letter|root|ending|suffix|affix|word)\b"
                         r"|\b(jdn|jemanden|jemand|etwas|ein|eine|einer|eines|der|das|und|von|mit|für|zu|zum|werden|wesen|bezeichnung|kurzes|mehrerer|dann|nun|darauf|bien)\b|[\uff00-\uffff]|[äöüß]")


NAME = re.compile(r"(?i)(the )?name\b")


def tidy(m):
    out = []
    for x in m.split(";"):
        x = re.sub(r"\s*\([^)]*\)?", "", re.sub(r"\[[^\]]*\]?", "", x)).strip(" .")
        if 1 < len(x) < 60 and not NOT_MEANING.search(x) and x not in out: out.append(x)
    return out


senses, verbs = defaultdict(list), defaultdict(list)          # nouns and the rest; roots
for r in csv.DictReader(open(f"{ROOT}/.models/sources/dcs-dictionary.csv"), delimiter="\t"):
    if r["word"] and r["meanings"]:
        m = tidy(r["meanings"]); m = [x for x in m if not NAME.match(x)] or m[:3]          # a name counts only if nothing else is meant
        if m := [x for x in m if (r["grammar"] or "")[:1].isdigit() or not x.startswith("to ")]: (verbs if (r["grammar"] or "")[:1].isdigit() else senses)[norm(transliterate(r["word"], Scheme.Iast, Scheme.Slp1))].append(m)
senses, verbs = dict(senses), dict(verbs)
# words the corpus dictionary has no entry for; the meanings are our own
for w, m in {"om": ["the sacred syllable", "so be it"], "vizaRRa": ["dejected", "in despair"]}.items(): senses.setdefault(w, [m])

# How often each word occurs in real texts: log10 frequencies Vidyut learned from the Digital Corpus of Sanskrit.
_m = msgpack.unpackb(open(f"{DATA}/cheda/model.msgpack", "rb").read(), object_pairs_hook=tuple, strict_map_key=False, use_list=False)
_by = {}
for (i, kind), p in _m[4]: _by.setdefault(i, {})[kind] = p
seen_as, RARE = {norm(w): _by[i] for w, i in _m[3] if i in _by}, -7.0        # RARE: rarer than anything counted
FREQ, BASE = 0.5, 1.0       # how much real use counts against the general preferences below
CLOSE = 3.2                  # a split is suggested over a dictionary word only if it scores this near
FRONT, VOICED = 0.6, 0.6     # a compound's front is a bare stem (2.4.71); no word ends in a voiced stop (8.4.56)


def rarity(kind, *lemmas):
    return -max((seen_as.get(norm(l), {}).get(kind, RARE) for l in lemmas if l), default=RARE)


# ---- closed sets from the grammar itself ----
PRONOUN = {"yuzmad", "asmad", "tad", "etad", "yad", "kim", "idam", "adas", "sarva", "viSva", "Bavat"}      # 1.1.27
SHORT = {"te": ("yuzmad", ["tuByam", "tava"], "8.1.22"), "me": ("asmad", ["mahyam", "mama"], "8.1.22"),   # 8.1.20-23
         "tvA": ("yuzmad", ["tvAm"], "8.1.23"), "mA": ("asmad", ["mAm"], "8.1.23"),
         "vAm": ("yuzmad", ["yuvAm", "yuvAByAm", "yuvayoH"], "8.1.20"), "nO": ("asmad", ["AvAm", "AvAByAm", "AvayoH"], "8.1.20"),
         "vas": ("yuzmad", ["yuzmAn", "yuzmaByam", "yuzmAkam"], "8.1.21"), "nas": ("asmad", ["asmAn", "asmaByam", "asmAkam"], "8.1.21")}
YOU = {"yuzmad": "you", "asmad": "I, we", "tad": "that; he, she, it", "etad": "this", "yad": "who, which", "kim": "who? what?", "idam": "this", "adas": "that one there", "Bavat": "you (respectful)"}
PREFIX = {"pra": "forth, fully", "parA": "away, back", "apa": "away, off", "sam": "together, fully", "anu": "after, along", "ava": "down, off",
          "nis": "out, without", "nir": "out, without", "dus": "bad, difficult", "dur": "bad, difficult", "vi": "apart, specially", "AN": "towards, onto",
          "ni": "down, into", "aDi": "over, upon", "api": "also, onto", "ati": "beyond, over", "su": "good, well", "ud": "up, out", "aBi": "towards",
          "prati": "back, towards", "pari": "around, fully", "upa": "near, towards"}                              # 1.4.58
KRT = {"kta": "done, completed", "ktavatu": "having done", "ktin": "the act or result", "ktic": "the act or result", "lyuw": "the act, means or place of doing",
       "lyu": "one who does", "Rini": "one who does by nature", "tfc": "one who does", "tfn": "one who does", "Rvul": "one who does", "ac": "one who does, or the act",
       "ap": "the act", "GaY": "the act or result", "ka": "one who does", "wa": "one who does", "aR": "one who does", "Ga": "the act, or its place", "kvip": "one who does",
       "zwran": "the means of doing", "Satf": "doing", "SAnac": "doing", "ktvA": "after doing", "lyap": "after doing", "tumun": "in order to do", "tavya": "to be done",
       "tavyat": "to be done", "anIyar": "to be done", "yat": "to be done", "Ryat": "to be done", "kyap": "to be done", "varac": "one who does by nature", "u": "wanting to do", "ki": "the act or place"}
REGULAR = {"kta", "ktavatu", "Satf", "SAnac", "ktvA", "tumun", "tavya", "tavyat", "anIyar", "lyuw", "Rvul", "tfc"}   # formed from any root
CASE = {"Prathama": "subject", "Sambodhana": "calling out to", "Dvitiya": "object", "Trtiya": "by, with", "Caturthi": "to, for",
        "Panchami": "from", "Sasthi": "of", "Saptami": "in, at"}
GENDER = {"Pum": "masculine", "Stri": "feminine", "Napumsaka": "neuter"}
NUMBER = {"Eka": "one", "Dvi": "two", "Bahu": "many"}
TENSE = {"Lat": "does", "Lit": "did (long ago)", "Lut": "will do", "Lrt": "will do", "Let": "may do", "Lot": "let it be done", "Lan": "did",
         "VidhiLin": "should or may do", "AshirLin": "may it be so", "Lun": "did", "Lrn": "would have done"}
PERSON = {"Prathama": "he, she or it", "Madhyama": "you", "Uttama": "I or we"}
SOUND = [(lambda a, b, r: a in "aA" and b in "aA" or a in "iI" and b in "iI" or a in "uU" and b in "uU" or a in "fF" and b in "fF", "6.1.101"),
         (lambda a, b, r: a in "aA" and b in "eEoO", "6.1.88"), (lambda a, b, r: a in "aA" and b in "iIuUfF", "6.1.87"),
         (lambda a, b, r: a in "iIuUfF" and b in VOWELS, "6.1.77"), (lambda a, b, r: a in "eo" and b == "a" and "'" in r, "6.1.109"),
         (lambda a, b, r: a in "eEoO" and b in VOWELS, "6.1.78")]

final = lambda w: w[:-1] + {"M": "m", "H": "s"}.get(w[-1], w[-1])
plain = lambda s: re.sub(r"[\\^~]", "", s)
shown = lambda w: w[:-1] + {"s": "H", "M": "m"}.get(w[-1], w[-1])                # how a finished word is written


@lru_cache(None)
def entries(w):
    dotted = re.sub(r"[NYRnm](?=[kKgGcCjJwWqQtTdDpPbB])", "M", final(w))                      # the database may list either spelling
    return tuple(kosha.get(final(w)) or kosha.get(dotted) or (kosha.get(w[:-1] + "r") if w[-1] == "H" else []))


stems = {}
def stem_of(p):
    """The stem of a noun entry. For words made from a root the database names only the root, so derive it."""
    if not hasattr(p, "krt"): return norm(p.lemma)
    k = repr(p)
    if k not in stems:
        try: stems[k] = norm(grammar.derive(p)[0].text)
        except Exception: stems[k] = norm(p.lemma)
    return stems[k]


def krt_of(p): return plain(str(p.krt)) if hasattr(p, "krt") else None


def head(l):
    """The spelling the dictionary lists: feminine stems in long a or i are often listed only under the masculine."""
    if l in senses: return l
    m = l[:-1] + "a" if l[-1:] in ("A", "I") else l[:-2] + "in" if l.endswith("inI") else l
    return m if m in senses else l


def usable(e):
    """A reading the dictionary can explain, or one formed the same way from any root."""
    if hasattr(e, "dhatu_entry"): return True
    p = e.pratipadika_entry
    return head(stem_of(p)) in senses or krt_of(p) in REGULAR or p.lemma in PRONOUN


@lru_cache(None)
def cost(w, last):
    """General preference for w as one piece, or None if it is not a word. No text-specific knowledge."""
    if not any(c in VOWELS for c in w): return None
    small = 4.0 if len(w) == 1 else 2.0 if len(w) <= 2 else .8 if len(w) == 3 else 0
    best = 99
    if final(w) in SHORT: best = BASE * 1.2 + FREQ * rarity("Subanta", SHORT[final(w)][0])
    for e in entries(w):
        if not usable(e): continue
        if hasattr(e, "dhatu_entry"): c = BASE * (1.6 + small + (0 if name(e.vacana) == "Eka" else .5)) + FREQ * rarity("Tinanta", e.lemma, e.dhatu_entry.clean_text)
        elif e.is_avyaya: c = BASE * ((1.0 if len(w) > 1 else 5) if final(w) in senses or w in senses else 2 + small) + FREQ * rarity("Avyaya", e.lemma, final(w))
        else:
            l = stem_of(e.pratipadika_entry)
            c = BASE * ((1.2 if l in PRONOUN else (1.3 if head(l) in senses else 2.6) + small) + {"Dvi": .7, "Bahu": .4}.get(name(e.vacana), 0)) + FREQ * rarity("Subanta", l, head(l), e.lemma) + (0 if last or l in PRONOUN else FRONT)
        best = min(best, c)
    if stem(w):
        c = cost_stem(w)
        if not last: best = min(best, c)
        elif w in senses and best == 99 and w[-1] not in "aiufn": best = c + .6 * BASE
    if best == 99: return None
    if not last and w[-1] in "gqdb": best += VOICED
    if w[0] == "a" and len(w) > 3 and (w[1:] in senses or w[2:] in senses or entries(w[1:])): best += .6 * BASE       # "not-X" only if needed
    return best


def stem(w):
    """The dictionary stem that w is at the front of a compound, if any."""
    return "mahat" if w == "mahA" else w if w in senses else w + "n" if w + "n" in senses else None       # 6.3.46, 8.2.7


def as_stem(w):
    """Is w better read as a bare compound front than as a finished word?"""
    c = cost(w, True)
    return bool(stem(w)) and (c is None or cost_stem(w) <= c)


def cuts_raw(s):
    for i in range(1, len(s)):
        yield s[:i], s[i:], "", ""
        for n in range(1, LONGEST + 1):
            for a, b in sandhi.get(s[i:i + n], ()): yield s[:i] + a, b + s[i + n:], (a, b), s[i:i + n]


@lru_cache(None)
def cuts(s, last=True):
    """Every way to cut s in two so that both halves are words or can be cut into words: (cost, left, right, join)."""
    best = {}
    if s[-1] == "o" and last:
        for c in cuts(s[:-1] + "as"): best[c[1], c[2]] = c
    for a, b, j, r in cuts_raw(s):
        if not b or len(b) >= len(s) or b[0] == "'": continue
        ca = cost(a, False)
        if ca is None: continue
        cb = total(b, last)
        if cb is None: continue
        key, c = (final(a), final(b)), ca + cb + (0 if a + b == s else .35 * BASE)                # the plainer join first
        if key not in best or best[key][0] > c: best[key] = (c, a, b, (j, r))
    return tuple(sorted(best.values(), key=lambda x: (x[0], x[1])))


@lru_cache(None)
def total(s, last=True):
    own = cost(s, last) if last else cost(s, False)
    c = cuts(s, last)
    return min([x for x in (own, c[0][0] if c else None) if x is not None], default=None)


def loose(s):
    """For a long word with no complete reading: allow one irregular piece at the front, as short as the rest allows."""
    best = []
    for a, b, j, r in cuts_raw(s):
        if len(a) < 4 or len(a) > 1 and a[-1] in VOWELS and a[-2] in VOWELS or not b or len(b) >= len(s) or b[0] == "'" or not j: continue
        cb = total(b)
        if cb is not None and cb < 4.5: best.append((cb + .5 * len(a), a, b, (j, r)))
    return sorted(best, key=lambda x: x[0])[:3]


def join_note(j, a, b):
    (pair, res) = j
    if not pair or res == "".join(pair): return None
    x, y = pair
    n = next((n for f, n in SOUND if len(x) == 1 and len(y) >= 1 and f(x, y[0], res)), None)
    return [deva(x), deva(y), deva(res), n] if n else [deva(x), deva(y), deva(res)]


def meaning(w, verb=False):
    """The senses listed under this spelling, fullest entry first. One spelling may cover unrelated words."""
    hits = sorted((verbs if verb else senses).get(w, []), key=len, reverse=True)
    return " / ".join("; ".join(h[:30]) for h in hits[:3]) or None


used = {}
def rules(entry, want):
    """Panini's rules from the pieces to the finished form."""
    try: ps = grammar.derive(entry)
    except Exception: return None
    p = next((p for p in ps if final(norm(p.text)) == final(norm(want))), None)
    if not p: return None
    out, prev = [], None
    for s in p.history:
        bits = [plain(getattr(x, "text", x)) for x in s.result]
        now = "".join(bits)
        if now != prev and (s.code in sutra or s.code.count(".") == 3):                       # x.y.z.n is a varttika
            if s.code in sutra: used[s.code] = deva(sutra[s.code])
            out.append([s.code, " + ".join(deva(b) for b in bits if b)])
        prev = now
    return out


def root(entry):
    d = entry.dhatu
    try: t = grammar.derive(Dhatu.mula(d.aupadeshika, d.gana))[0].text
    except Exception: t = entry.clean_text
    return t[:-1] if name(d.gana) == "Curadi" and t.endswith("i") and len(t) > 2 else t


class Book:
    def __init__(self): self.out, self.queue = {}, []

    def add(self, key):
        if key not in self.out: self.out[key] = {}; self.queue.append(key)
        return key

    def root_pieces(self, d):
        r = "√" + deva(root(d))
        if r not in self.out:
            self.out[r] = {"g": (d.artha_en or "").strip() or meaning(root(d), True)}
        ps = []
        for x in d.dhatu.prefixes:
            k = deva("A" if x == "AN" else x) + "-"; self.out[k] = {"g": PREFIX.get(x, "prefix")}; ps.append(k)
        return ps + [r]

    def front(self, w):
        """A stem that changes at the front of a compound, with the rule that changes it."""
        k, code = "~" + deva(w), "6.3.46" if w == "mahA" else "8.2.7"
        if k not in self.out:
            used[code] = deva(sutra[code]); self.out[k] = {"short": [["=" + deva(stem(w))], code]}; self.add("=" + deva(stem(w)))
        return k

    def key(self, w, last):
        if not last and stem(w) not in (None, w) and as_stem(w): return self.front(w)
        return self.add(("=" + deva(stem(w)) if not last and as_stem(w) else deva(shown(w))))

    def likely(self, w, last, o):
        """Which reading to suggest first: "cut" for the first split, "one" for a single word."""
        own, c = cost(w, last), cuts(w, last)
        rooted = any(hasattr(e, "dhatu_entry") or hasattr(getattr(e, "pratipadika_entry", None), "dhatu_entry") for e in entries(w) if usable(e)) or bool(o.get("roots"))
        if o.get("cuts") and (own is None or c and not rooted and c[0][0] - own <= CLOSE): o["likely"] = "cut"
        elif (o.get("forms") or o.get("roots")) and not o.get("short"): o["likely"] = "one"

    def do_cuts(self, w, last):
        out = []
        for _, a, b, j in cuts(w, last):
            if last and w[-1] == "o" and b[-1] == "s": continue                              # shown under the word in -as
            left = self.key(a, False)
            right = self.add(deva(shown(b)) if last else "=" + deva(b)) if last or b in senses else self.add("~" + deva(b))
            out.append([left, right, join_note(j, a, b)])
        return out

    def word(self, w):
        o = {}
        forms = {}
        f = final(w)
        if f in SHORT:
            base, fulls, code = SHORT[f]; used[code] = deva(sutra[code])
            o["short"] = [[self.add(deva(shown(x))) for x in fulls], code]
        # -as is said -o before a voiced sound; show the word itself first
        if w[-1] == "o" and total(w[:-1] + "as") is not None:
            used["6.1.114"] = deva(sutra["6.1.114"]); o["short"] = [[self.add(deva(shown(w[:-1] + "as")))], "6.1.114"]
            if not any(usable(e) for e in entries(w)): return o
        for e in entries(w):
            if not usable(e): continue
            if hasattr(e, "dhatu_entry"):
                label = f"{PERSON[name(e.purusha)]}, {NUMBER[name(e.vacana)]}: {TENSE.get(name(e.lakara), name(e.lakara))}"
                ps = self.root_pieces(e.dhatu_entry)
            elif e.is_avyaya or name(e.pratipadika_entry).startswith("x"):
                l = stem_of(e.pratipadika_entry); label = "a word that never changes its form"; ps = [self.add("=" + deva(l))]
            else:
                l = stem_of(e.pratipadika_entry); label = (f"“{CASE[name(e.vibhakti)]}”, {NUMBER[name(e.vacana)]}", GENDER[name(e.linga)]); ps = [self.add("=" + deva(l))]
            x = forms.setdefault(tuple(ps), {"p": ps, "as": {}, "e": e})
            if isinstance(label, tuple):
                g = x["as"].setdefault(label[0], []); g += [label[1]] if label[1] not in g else []
            else: x["as"].setdefault(label, [])
        def rank(x):
            l = slp(x["p"][-1].strip("=√"))
            return (x["p"][-1][0] == "=" and l not in senses and l not in PRONOUN, l not in PRONOUN and len(w) <= 3, len(x["p"]), rarity("Tinanta" if x["p"][-1][0] != "=" else "Avyaya" if x["e"].is_avyaya else "Subanta", l, head(l)))
        if (p := {"A": "AN"}.get(w, w)) in PREFIX: o["g"] = " / ".join(x for x in (PREFIX[p], meaning(w)) if x)
        o["forms"] = [{"p": x["p"], "as": [k + (f" ({', '.join(v)})" if v else "") for k, v in x["as"].items()], "s": rules(x["e"], w)} for x in sorted(forms.values(), key=rank)]
        o["cuts"] = self.do_cuts(w, True)
        if not o["cuts"] and not o["forms"] and len(w) > 8:
            o["cuts"] = [[self.add(deva(shown(a))), self.add(deva(shown(b))), join_note(j, a, b)] for _, a, b, j in loose(w)]
        if not o["forms"] and not o["cuts"] and not o.get("short"): o["g"] = o.get("g") or meaning(f)
        self.likely(w, True, o)
        return o

    def stem(self, w):
        o, seen = {"g": YOU.get(w) or " / ".join(x for x in (PREFIX.get({"A": "AN"}.get(w, w)), meaning(head(w))) if x)}, {}
        for probe in {w, w + "s", w + "m", w[:-1]}:                                        # some finished form of the stem
            for e in entries(probe) if probe else ():
                p = getattr(e, "pratipadika_entry", None)
                if p is None or not hasattr(p, "krt") or stem_of(p) != w: continue
                a = krt_of(p); ps = self.root_pieces(p.dhatu_entry) + ["-" + deva(a)]
                self.out["-" + deva(a)] = {"g": KRT.get(a, "makes a word from the root")}
                if tuple(ps) not in seen or not seen[tuple(ps)]["s"]: seen[tuple(ps)] = {"p": ps, "s": rules(p, w)}
        o["roots"] = sorted((x for x in seen.values() if x["s"]), key=lambda x: (x["p"][-1][1:] not in map(deva, REGULAR), len(x["p"])))
        r = o["roots"][0] if o["roots"] else None
        if r and r["p"][-1][1:] in map(deva, REGULAR):
            lit = f"{self.out[r['p'][-2]]['g'] or 'root meaning unknown'}: {self.out[r['p'][-1]]['g']}"
            # "worshipped" is best read from its root; an agent or thing usually has a settled meaning of its own
            both = [lit, o["g"]] if r["p"][-1][1:] in map(deva, ("kta", "ktavatu", "ktvA")) else [o["g"], lit]
            o["g"] = " / ".join(x for x in both if x)
        o["cuts"] = self.do_cuts(w, False)
        self.likely(w, False, o)
        return o

    def run(self, words):
        for w in words: self.add(deva(shown(slp(w))))
        while self.queue:
            k = self.queue.pop()
            o = self.stem(slp(k[1:])) if k[0] in "=~" else self.word(slp(k))
            self.out[k] = {a: b for a, b in o.items() if b}
        memo = {}
        for k in list(self.out): self.gloss(k, memo)
        for k, g in memo.items():
            if g and "g" not in self.out[k]: self.out[k]["g"] = g
        return self.out

    def gloss(self, k, memo, path=()):
        """A word with no entry of its own is glossed from its first reading: its stem, or its two halves."""
        if k in memo: return memo[k]
        if k in path or k not in self.out: return None
        e, path = self.out[k], path + (k,)
        g = e.get("g")
        if not g and e.get("short"): g = self.gloss(e["short"][0][0], memo, path)
        if not g and e.get("forms"): g = self.gloss(e["forms"][0]["p"][-1], memo, path)
        if not g and e.get("cuts"):
            h = [self.gloss(x, memo, path) for x in e["cuts"][0][:2]]
            g = " + ".join(re.split(r"; | / |, (?=to )|: ", x)[0] if x else "…" for x in h)
        memo[k] = g
        return g


def cost_stem(w):
    return BASE * ((.8 if w in PRONOUN else 1.0) + (4.0 if len(w) == 1 else 1.5 if len(w) <= 2 else .3 if len(w) == 3 else 0)) + FREQ * rarity("Subanta", stem(w), w)


def tokens(book):
    return list(dict.fromkeys(re.sub(r"[।॥,.\d]", "", w["w"]) for s in book["sections"] for v in s["verses"] for l in v["lines"] for w in l if w.get("w")))


if __name__ == "__main__":
    ids = sys.argv[1:] or [os.path.basename(os.path.dirname(p)) for p in glob.glob(f"{ROOT}/books/[!_]*/book.json")]
    for i in ids:
        book = json.load(open(f"{ROOT}/books/{i}/book.json"))
        if book["lang"] != "sa": continue
        used.clear(); ws = tokens(book); B = Book(); out = B.run(ws)
        none = [w for w in ws if not any(out[deva(shown(slp(w)))].get(x) for x in ("forms", "cuts", "short"))]
        path = f"{ROOT}/books/{i}/words.json"
        json.dump({"words": out, "sutras": used}, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
        n = sorted(len(out[deva(shown(slp(w)))].get("cuts", [])) for w in ws)
        print(f"{i}: {len(ws)} words, {len(out)} pieces, {os.path.getsize(path)/1e6:.1f} MB; cuts per word: middle {n[len(n)//2]}, most {n[-1]}")
        if none: print("  no reading by rule:", " ".join(none))
        if os.path.exists(f"{ROOT}/books/{i}/samasa.txt"): members.run(i)
