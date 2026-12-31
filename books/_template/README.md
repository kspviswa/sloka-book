# Adding a book

A book is a folder in `books/`. Folders whose name starts with `_`, like this one, are left out of the app.

1. Write the text in a plain file laid out like `text.txt`: one line for each line you recite, `>` for its translation, a blank line between verses, and `#` for a section title.

2. Turn it into a book:

   ```bash
   python3 tools/book.py new sri-suktam my-text.txt --name "Sri Suktam" --title "श्रीसूक्तम्"
   ```

3. Open `books/sri-suktam/book.json` and fill in `about`, `metre` and `sources`. The checks fail until every book says where its text and translation came from. `sources` appear in the book's About box and on the Credits page.

4. For a Sanskrit book, make the word breakdowns, chant and word voices (Apple silicon Mac; run `tools/setup.sh` once first). Tamil books skip this step and scroll silently. A long book takes a while, about 16 seconds a line, and can be stopped and started again.

   ```bash
   python3 tools/book.py make sri-suktam
   ```

5. Check everything:

   ```bash
   npm test
   ```

To remove a book, delete its folder.

## What goes in book.json

| Field | Needed | Holds |
|---|---|---|
| `id` | yes | the same as the folder name |
| `lang` | yes | `sa` or `ta` |
| `title`, `name` | yes | name in its own script, name in English |
| `sources` | yes | for each source: `for` (what it gave), `title`, and if known `by`, `url`, `licence`, `note` |
| `sections` | yes | each has `verses`; `title` and `art` are optional |
| `metre` | for chant | such as `anuṣṭubh`; the chant voice follows it |
| `order` | no | place on the shelf, lowest first |
| `about`, `art` | no | short description, picture tag |
| `artCredit` | no | small line under the book's own pictures, such as `© Artist` |
| `vedic` | no | `true` for accented texts: no computer chant, and the tambura starts off |

In a verse, `lines` holds the words of each line and `en` one translation per line. A word is `{ "w": "नमोऽस्तु", "g": "let there be salutation" }`; `g`, its meaning in this verse, is optional. `n` is the verse number. A verse in a different metre from the rest of the book has its own `metre`: one name, or a list with one per line, where `null` means the book's own. Use `gadya` for prose, such as a nyasa or "भीष्म उवाच".
