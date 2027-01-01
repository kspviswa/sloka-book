# Contributing

Thank you for helping. New books are the most welcome contribution, and most of the rules here are about them. People recite from this app, so a wrong syllable matters more than a missing feature.

## Adding a book

[books/_template/README.md](books/_template/README.md) has the steps and explains every field. For a large or unusual text, open an issue first so that nobody does the work twice.

### The text

1. **Use a traditional text that is in the public domain.** No modern compositions that are still under copyright.
2. **Follow one named edition.** Do not mix readings from several. If a well-known reading differs, say so in the source's `note`.
3. **Give the whole text**, in the order it is recited. If you leave out optional verses, a nyasa or a phalashruti, say so in `about`.
4. **Proofread it against the edition**, line by line. Text copied from the web or read by a scanner nearly always has mistakes.
5. **Write Sanskrit in Devanagari and Tamil in Tamil script.** The app makes the other scripts itself.
6. **Break lines where a reciter would pause**, and give the right `metre`, because the chant follows it. Use `gadya` for prose.
7. **Mark accented Vedic texts with `"vedic": true`** and keep their accents. The chant voice does not know them, so it never sings them. Single words are still spoken in the Workbench, without svara.

### The translation

1. **Give one translation per line.** Sanskrit books need one for every line.
2. **Use only what may be shared:** a translation in the public domain, one under an open licence, or your own. Do not copy from a book or website because it is free to read.
3. **Say plainly how it was made.** If it is your own, or a computer helped, write that in the source, and whether someone who knows the language has reviewed it.
4. **Translate, do not preach.** Keep to the plain meaning, with respect for every tradition that recites the text.

### The sources

Every book must name where its text and its translation came from, in `sources`: title, author or editor, link and licence where they exist. They appear in the book and on the Credits page. Books without them are not accepted.

### Pictures

Optional. Add only pictures you made or may share, name the artist in the pull request, and keep each one under 300 KB.

### Audio and word breakdowns

- **Do not add audio files.** Git ignores them here, and they live in [a repository of their own](https://github.com/kspviswa/sloka-book-audio). Never add a commercial recording, and never imitate a real person's voice.
- **If you have a Mac with Apple silicon**, run `tools/setup.sh`, then `python3 tools/book.py make <book id>`. Commit the `words.json` it makes, and `timings.json` and `voices.json` if there are any. Say in the pull request that you have the audio.
- **If you do not**, send only `book.json` and say so. The maintainer will make the rest. Until then, one check will fail for a Sanskrit book: "every Sanskrit book has its breakdowns, voices and timings".
- **Do not edit `words.json`, `timings.json` or `voices.json` by hand.** If a long word splits wrongly, correct its line in the book's `samasa.txt` and run `python3 tools/members.py <book id>`, or open an issue with the word and its verse.

### Before you open a pull request

- One book in each pull request, and nothing outside its folder in `books/`.
- `npm test` passes, apart from the one check above.
- You have opened the book with `npm run dev` and read every line in Recital and Workbench.

## Correcting a book

Small corrections are very welcome. Name the verse, the present reading, the right reading and the edition that shows it. A changed Sanskrit line has to be sung again, so the maintainer will remake its audio.

## Changing the code

- Keep the code free of any one text: what is special about a book belongs in its `book.json`.
- Word breakdowns must follow from Pāṇini's rules and the dictionary. Do not write in the answer for a single word.
- If you use someone's tool, data, voice or font, thank them in [credits.json](credits.json).
- Add a test for what you change, and run `npm test` and `npm run build`.
