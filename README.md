# Sloka Book

A static web app for following, reciting and understanding slokas.

- **Recital** scrolls the whole text in time with the chant, or at a pace you tap in yourself. The chant and the tambura switch on and off separately, so you can recite on your own over the drone.
- **Workbench** shows every line with its meaning. Tap a word to hear it, then break it down piece by piece to its root.
- **Make it yours**: swipe a line in Recital to hide it, repeat it, edit it, or tap a long word to split it into its member words (samāsa). Without the chant, tap the text as you finish each line and it learns your pace. All of this stays in the reader's own browser (`src/mine.ts`).

```bash
npm install
npm run dev
```

`npm test` checks the text, metre, word splits and scripts. `npm run build` writes the site to `dist/`.

## Publish

The app and its sounds live in two repositories, so that neither host carries both:

| Repository | Served by | Holds |
|---|---|---|
| [sloka-book](https://github.com/kspviswa/sloka-book) | Cloudflare Pages, on your own domain | the app |
| [sloka-book-audio](https://github.com/kspviswa/sloka-book-audio) | GitHub Pages | the sounds, streamed as they are needed |

`VITE_AUDIO` in [.env.production](.env.production) is the address of the sounds.

1. Copy the finished audio into `sloka-book-audio/` and push it. Always do this before pushing the app, so the app never asks for a sound that is not there yet.

   ```bash
   tools/audio-repo.sh
   ```

   ```bash
   git -C sloka-book-audio push -u origin main
   ```

2. The first time only: in that repository on GitHub, open Settings, Pages, choose "Deploy from a branch", then `main` and `/ (root)`.

3. Push the app. In Cloudflare Pages, connect the `sloka-book` repository with build command `npm run build` and output folder `dist`, then add your domain. Later pushes publish by themselves.

`npm run dev` always uses the audio on your own computer. To ship the sounds inside the site instead, build with an empty address:

```bash
VITE_AUDIO= npm run build
```

## Books

Each folder in `books/` is one book. Add or delete a folder and rebuild; nothing else needs changing. To add one, follow [books/_template/README.md](books/_template/README.md): it takes a plain text file and a command or two.

| File | Written by | Holds |
|---|---|---|
| `book.json` | you, or `tools/book.py new` | text, translations, sources, picture tags |
| `samasa.txt` | people | the member words of each long word, and whose reading it is |
| `words.json` | `tools/lexicon.py`, then `tools/members.py` | every way each word breaks down, with those members first |
| `timings.json` | `tools/render.py` | when each word is sung, and the tambura pitch |
| `voices.json` | `tools/render.py` | where each spoken word is in the audio files |
| `audio/` | `tools/render.py` | one clip per line, plus every word and piece; not in git |
| `art/` | you, optional | pictures only this book uses |

`npm test` fails if a book does not follow the template or does not say where its text and translation came from. A book without audio scrolls silently at a pace worked out from its syllables. That is how Tamil books work.

To share a book with everyone, read the rules in [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Word breakdowns

The Workbench opens each word down to its roots. Nothing about any particular text is written into the code: `tools/lexicon.py` works on whatever Sanskrit is in the book.

```bash
.models/venv/bin/python tools/lexicon.py <book id>
```

It writes `books/<book id>/words.json`. Sandhi rules are run backwards to find every way a word can be cut, and a cut is kept only if each piece is a word the grammar can form and the dictionary knows. The app shows all of them, because grammar says what is possible, not what the poet meant. They are ordered by the word frequencies that Vidyut learned from the Digital Corpus of Sanskrit. That order is a guess, and the app says so: Vidyut does not work out compounds (samāsa). Run `tools/render.py <book id>` afterwards to give every piece a voice.

## Pictures

Save a picture under one of these names and it appears; nothing else needs changing. PNG, JPG, WebP, AVIF and SVG all work, and a transparent background sits straight on the page.

| Name | Shown for |
|---|---|
| `books/<id>/art/lines-12-15.png` | lines 12 to 15 of that book (`lines-12.png` for one line) |
| `books/<id>/art/verse-3.png` | verse 3 of that book, unless its numbering starts again in each section |
| `art/lakshmi/garuda.png` | every verse tagged `lakshmi/garuda`, in any book |
| `art/lakshmi.png` | every other Lakshmi verse |

The first that fits, from the top, is used. To see the number of every line:

```bash
python3 tools/book.py lines mahalakshmi-ashtakam
```

In Recital the picture follows the line being sung: beside the text on a wide screen, above it on a phone or an upright tablet. The Workbench shows no pictures. About 1200 × 1500 pixels suits every screen. A book with no pictures gives the text the full width.

**The Upakatha sketches are not for reuse.** The pictures in `books/mahalakshmi-ashtakam/art` and `books/vishnu-sahasranamam/art` are © Viswa Kumar, ByteBanyan Arts, all rights reserved. If you copy this project, delete them, and `public/og.jpg`, which contains one; the books work without pictures.

## Making the audio

The audio is not in git, because it is large and can be made again. Until you make it, every book still scrolls and opens its words, silently.

You need a Mac with Apple silicon, about 8 GB of free disk space, and `git`, `uv` and `ffmpeg`:

```bash
brew install git uv ffmpeg
```

Then one command downloads the voices, grammar data and dictionary into `.models/` and makes the audio for every book:

```bash
tools/audio.sh
```

Name a book to make only that one. Mahalakshmi Ashtakam is short, so it is a good first try:

```bash
tools/audio.sh mahalakshmi-ashtakam
```

The chant takes about 17 seconds a line on an M2 Pro: some 6 minutes for Mahalakshmi Ashtakam and 2 hours for Vishnu Sahasranamam. It can be stopped and run again; finished lines are kept. It also rewrites `timings.json` and `voices.json`, which must match the audio on your disk.

The voices, code and dictionary are fixed to the versions this app was made with. Python packages are listed in [tools/requirements.txt](tools/requirements.txt).

## Credits

The app's Credits page (`#/credits`) thanks everyone whose work it uses. It is built from [credits.json](credits.json), plus the `sources` in each `book.json`. When you add a tool, voice, font or data set, add it to `credits.json`.

## Licence

The code is free to use, change and share under the [MIT licence](LICENSE). That licence does not cover:

- **The Upakatha sketches**, in every `books/<id>/art` folder, and the sharing image `public/og.jpg`, which contains one. They are © Viswa Kumar, ByteBanyan Arts, all rights reserved.
- **The books' texts, translations and word data**, which keep the licences of their sources. Each `book.json` names them under `sources`, and [credits.json](credits.json) lists the dictionary, fonts and voices. For example, the Sanskrit text of Vishnu Sahasranamam is CC BY-SA 4.0, and the dictionary meanings are CC BY 4.0.
