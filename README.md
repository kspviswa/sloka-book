# Sloka Book

A static web app for following, reciting and understanding slokas.

- **Recital** scrolls the whole text in time with the chant, or at your own pace for silent books. It has the tambura.
- **Workbench** shows every line with its meaning. Tap a word to hear it, then break it down piece by piece to its root.

```bash
npm install
npm run dev
```

`npm test` checks the text, metre, word splits and scripts. `npm run build` writes the site to `dist/`.

## Deploy

- **Cloudflare Pages:** build command `npm run build`, output folder `dist`.
- **GitHub Pages:** push to `main` with Pages set to "GitHub Actions". The workflow is in `.github/workflows/pages.yml`.

## Books

Each folder in `books/` is one book. Add or delete a folder and rebuild; nothing else needs changing.

| File | Written by | Holds |
|---|---|---|
| `book.json` | you | text, meanings, word splits, picture tags |
| `timings.json` | `tools/render.py` | word timings and the tambura pitch |
| `audio/` | `tools/render.py` | one clip per line, plus all single words |
| `art/` | you, optional | pictures only this book uses |

A book without audio scrolls silently at a pace worked out from its syllables. That is how Tamil books work.

In `book.json`, `lang` is `sa` or `ta`. Set `"vedic": true` for accented texts, which keeps the tambura off at first and stops the chant voice from rendering them. A word is written like this:

```json
{ "w": "नमोऽस्तु", "g": "let there be salutation", "k": "sandhi",
  "p": [["नमः", "salutation"], ["अस्तु", "let there be"]],
  "b": [], "r": "what happens at the join" }
```

`w` word, `g` meaning, `k` `sandhi` or `samasa`, `p` parts, `b` the joins in between (needed for three or more parts), `r` rule. Use `{ "ref": "नमोऽस्तु" }` to repeat a word already defined.

`en` on a verse is a list with one translation per line.

## Word breakdowns

The Workbench opens each word down to its root using `lexicon/sa.json`, which all Sanskrit books share. It is generated, so don't edit it. For a new word, add its pieces and meaning to `lexicon/readings.sa.json`, then run:

```bash
.models/venv/bin/python tools/lexicon.py
```

The tool derives every split with Pāṇini's rules and lists the ones it could not confirm, along with meanings the dictionary does not support. Run `tools/render.py` afterwards to give new pieces a voice.

## Pictures

Sections and verses carry an `art` tag such as `lakshmi/garuda`. Save a picture under that name and it appears:

- `art/lakshmi/garuda.jpg` for this form, in every book
- `art/lakshmi.jpg` for any Lakshmi verse without its own picture
- `books/<id>/art/verse-3.jpg` for one verse of one book

The most specific picture wins. With none, the text takes the full width.

## Rendering audio

Needs an Apple silicon Mac, `uv` and `ffmpeg`, and downloads about 1.8 GB of models into `.models/`.

```bash
tools/setup.sh
```

```bash
.models/venv/bin/python tools/render.py mahalakshmi-ashtakam
```

Unchanged lines are reused.

## Credits

- Chant: [Vāgdhenu](https://github.com/prathoshap/vagdhenu) by Prof. Prathosh A P, IISc (Apache-2.0). For non-Vedic Sanskrit only.
- Single words: [Alpa](https://huggingface.co/77ethers/alpa) (Apache-2.0).
- Word breakdowns and Pāṇini's rules: [Vidyut](https://github.com/ambuda-org/vidyut) by Ambuda (MIT), with rule texts and root list from ashtadhyayi.com.
- Meanings cross-checked against the [Digital Corpus of Sanskrit](https://github.com/OliverHellwig/sanskrit) dictionary by Oliver Hellwig (CC BY 4.0). No text from it is included.
