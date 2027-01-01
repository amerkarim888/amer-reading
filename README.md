# AMER Reading — The Adventure of the Abbey Grange

A static, Arabic-first reading site for one English short story: Conan Doyle's
*The Adventure of the Abbey Grange* (1905). The reader gets the full original
English text, an Arabic explanation of every difficult word, an Arabic summary of
each section, a comprehension quiz per section, a 101-word vocabulary deck with
spaced repetition, a progress map, a placement test, a 20-question final exam and
a printable certificate.

Everything runs in the browser. There is no server, no account, no database and no
network call after the page loads; progress is stored in `localStorage`.

## Run it

    cd abbey-grange
    python3 -m http.server 8080
    # open http://localhost:8080

## Test it

    python3 tests/e2e.py

The test serves the site, drives it in a real Chrome (Playwright with the system
Chrome), answers every exercise the way a reader would, and writes screenshots to
`tests/shots/`. It covers: home, library, reader, glossary sheet, marking a
section read, a full 5-question quiz, a wrong answer and its explanation,
vocabulary review, the 10-question vocabulary quiz, the placement test, the
20-question final exam, the certificate, persistence after reload, the progress
map, day mode, the mobile layout, the "no external requests" rule and the browser
console.

## Files

    index.html            page shell (header, nav rail, view container, sheet)
    assets/style.css      the whole design (tokens, cards, reader, quiz, print)
    assets/app.js         router, views, quiz/exam engines, spaced repetition
    assets/data.js        generated: story sections, glossary, questions
    assets/amer.jpg       his photo (cover, hero, about)
    content.json          the authored Arabic content (summaries, questions, glossary)
    build.py              builds assets/data.js from source/pg108.txt + content.json
    source/pg108.txt      the Project Gutenberg text the story is cut from
    tests/e2e.py          end-to-end test

## Rebuilding the data

    python3 build.py

It cuts the story out of the Gutenberg file, splits it into the eight sections
defined in `content.json`, marks the first occurrence of each glossary word in the
text, and writes `assets/data.js`. It prints any glossary entry that never matched
a word in the text, so a typo in the word list shows up immediately.

## Notes

- The English text is unmodified. Section breaks, titles and Arabic material are ours.
- No code, CSS, copy or assets were taken from any other site. The layout follows
  the structure the reference site uses (top bar, right-hand tab rail, pearl cards
  on a dark ground, one accent colour) because that shape was the request; every
  line of it here is written from scratch.

## The experience layer

The site is written to feel like a friend walking him through the story, not a system
checking him:

- Warm, conversational Arabic throughout (plan, quizzes, empty states, buttons).
- Small rewards: a toast when a section is finished or a quiz is passed, eight badges
  that light up as he goes, and a thin progress line under the top bar.
- Reading comfort: 18px reading type with a wider measure, an A+ / A- control that is
  remembered, and a progress bar inside the article that fills as he reads.
- A per-question review on every result screen, so a wrong answer shows the right one.
- Day mode: a warmer cream palette next to the dark one, toggled from the header.

## Adding a book from the ingested texts

`ingest.py <gutenberg-id>` writes `source/books/<id>.json` with the book split into
reading sections of about 1,200 words. A book only appears on the site once its
chapters are written in `content-books.json`:

    {"books": [
      {"id": "scandal-bohemia", "bookId": "1661", "level": "B2",
       "titleEn": "A Scandal in Bohemia", "titleAr": "فضيحة في بوهيميا",
       "authorAr": "آرثر كونان دويل",
       "chapters": [
         {"n": 1, "titleAr": "...", "summaryAr": "...",
          "questions": [{"q": "...", "options": ["","","",""], "correct": 1, "why": "..."}],
          "glossary": [{"w": "word", "ar": "...", "en": "..."}]}
       ]}
    ]}

`build.py` takes the text from the ingested file and the Arabic from this one, marks
the glossary words in the text, and prints any glossary entry whose word is not in
that chapter, so a wrong word shows up before anything is published.
