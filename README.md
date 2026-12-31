# Sloka Book

A static web app for following, reciting and understanding slokas.

- **Recital** scrolls the whole text in time with the chant, or at a pace you tap in yourself. The chant and the tambura switch on and off separately, so you can recite on your own over the drone.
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

Each folder in `books/` is one book. Add or delete a folder and rebuild; nothing else needs changing. To add one, follow [books/_template/README.md](books/_template/README.md): it takes a plain text file and a command or two.

| File | Written by | Holds |
|---|---|---|
| `book.json` | you, or `tools/book.py new` | text, translations, sources, picture tags |
| `words.json` | `tools/lexicon.py` | every way each word breaks down |
| `timings.json` | `tools/render.py` | when each word is sung, and the tambura pitch |
| `voices.json` | `tools/render.py` | where each spoken word is in the audio files |
| `audio/` | `tools/render.py` | one clip per line, plus every word and piece |
| `art/` | you, optional | pictures only this book uses |

`npm test` fails if a book does not follow the template or does not say where its text and translation came from. A book without audio scrolls silently at a pace worked out from its syllables. That is how Tamil books work.

## Word breakdowns

The Workbench opens each word down to its roots. Nothing about any particular text is written into the code: `tools/lexicon.py` works on whatever Sanskrit is in the book.

```bash
.models/venv/bin/python tools/lexicon.py <book id>
```

It writes `books/<book id>/words.json`. Sandhi rules are run backwards to find every way a word can be cut, and a cut is kept only if each piece is a word the grammar can form and the dictionary knows. The app shows all of them, because grammar says what is possible, not what the poet meant. One is marked "Most likely", using the word frequencies that Vidyut learned from the Digital Corpus of Sanskrit. Run `tools/render.py <book id>` afterwards to give every piece a voice.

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

Unchanged lines are reused, so a long render can be stopped and started again. `tools/book.py make <book id>` runs the word breakdowns and the audio together.

## Credits

The app's Credits page (`#/credits`) thanks everyone whose work it uses. It is built from [credits.json](credits.json), plus the `sources` in each `book.json`. When you add a tool, voice, font or data set, add it to `credits.json`.
