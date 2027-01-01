#!/usr/bin/env python3
"""Pull a public-domain book from Project Gutenberg and split it into chapters.

    python3 ingest.py 46 11 35      # A Christmas Carol, Alice, The Time Machine

Writes source/books/<id>.json  = {id, title, author, chapters:[{n, title, text, words}]}
Nothing here is published; content.py turns a book into site content once its
Arabic summaries, questions and glossary are written.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "source", "books")
BOOKS = {
    46: ("A Christmas Carol", "Charles Dickens", "B1"),
    11: ("Alice's Adventures in Wonderland", "Lewis Carroll", "B1"),
    35: ("The Time Machine", "H. G. Wells", "B2"),
    43: ("The Strange Case of Dr Jekyll and Mr Hyde", "Robert Louis Stevenson", "B2"),
    55: ("The Wonderful Wizard of Oz", "L. Frank Baum", "B1"),
    120: ("Treasure Island", "Robert Louis Stevenson", "B2"),
    215: ("The Call of the Wild", "Jack London", "B2"),
    1661: ("The Adventures of Sherlock Holmes", "Arthur Conan Doyle", "B2"),
    834: ("The Memoirs of Sherlock Holmes", "Arthur Conan Doyle", "B2"),
    2852: ("The Hound of the Baskervilles", "Arthur Conan Doyle", "B2"),
    84: ("Frankenstein", "Mary Shelley", "C1"),
    16: ("Peter Pan", "J. M. Barrie", "B2"),
    113: ("The Secret Garden", "Frances Hodgson Burnett", "B1"),
    271: ("Black Beauty", "Anna Sewell", "B1"),
}


def fetch(bid):
    path = os.path.join(OUT, "%d.txt" % bid)
    if os.path.exists(path) and os.path.getsize(path) > 5000:
        return open(path, encoding="utf-8", errors="replace").read()
    for url in ("https://www.gutenberg.org/cache/epub/%d/pg%d.txt" % (bid, bid),
                "https://www.gutenberg.org/files/%d/%d-0.txt" % (bid, bid)):
        r = subprocess.run(["curl", "-sSL", "-m", "90", url], capture_output=True, text=True)
        if r.returncode == 0 and len(r.stdout) > 5000:
            os.makedirs(OUT, exist_ok=True)
            open(path, "w", encoding="utf-8").write(r.stdout)
            return r.stdout
    raise SystemExit("could not fetch %d" % bid)


def strip_gutenberg(text):
    start = re.search(r"\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG.*?\*\*\*", text, re.S)
    end = re.search(r"\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG", text)
    if start:
        text = text[start.end():]
    if end:
        text = text[:end.start()]
    return text


def split_chapters(text):
    """Chapters are lines like CHAPTER I / CHAPTER 1 / STAVE ONE / LETTER 1."""
    lines = text.split("\n")
    pat = re.compile(r"^\s*(CHAPTER|STAVE|LETTER|BOOK|PART)\s+([IVXLCDM]+|\d+|[A-Z]+)\b", re.I)
    bare = re.compile(r"^\s*([IVXLCDM]{1,6}|\d{1,2})\.?\s*$")
    marks = [(i, l.strip()) for i, l in enumerate(lines) if pat.match(l) and len(l.strip()) < 60]
    if len(marks) < 3:
        # collections: "I. A SCANDAL IN BOHEMIA" / "XII. THE FINAL PROBLEM"
        story = re.compile(r"^\s*([IVXLCDM]{1,6})\.\s+(.{3,70})$")
        marks = [(i, l.strip()) for i, l in enumerate(lines)
                 if story.match(l) and sum(1 for w in l.split()[1:] if w[:1].isupper()) >= 1]
    if len(marks) < 3:
        marks = [(i, "Chapter " + l.strip().rstrip(".")) for i, l in enumerate(lines)
                 if bare.match(l) and len(l.strip()) < 8]
    chapters = []
    if len(marks) >= 3:
        for k, (i, title) in enumerate(marks):
            j = marks[k + 1][0] if k + 1 < len(marks) else len(lines)
            body = "\n".join(lines[i + 1:j])
            chapters.append({"title": re.sub(r"\s+", " ", title).title(), "text": body})
    else:
        chapters = [{"title": "Full text", "text": text}]
    out = []
    for k, ch in enumerate(chapters):
        body = re.sub(r"[ \t]+", " ", ch["text"])
        body = re.sub(r"\n{3,}", "\n\n", body).strip()
        words = len(body.split())
        if words < 150:      # skip front matter, contents lists, dedications
            continue
        out.append({"title": ch["title"], "text": body, "words": words})
    return out


def split_long(chapters, target=1200):
    """One reading section should be 10-15 minutes, so long chapters are cut at
    paragraph boundaries into parts of roughly `target` words."""
    out = []
    for ch in chapters:
        if ch["words"] <= target * 1.6:
            out.append({"title": ch["title"], "text": ch["text"]})
            continue
        paras = re.split(r"\n\s*\n", ch["text"])
        part, n = [], 0
        for p in paras:
            w = len(p.split())
            if n + w > target and n > target * 0.5:
                out.append({"title": "%s (%d)" % (ch["title"], len([x for x in out if x["title"].startswith(ch["title"])]) + 1),
                            "text": "\n\n".join(part)})
                part, n = [], 0
            part.append(p); n += w
        if part:
            out.append({"title": "%s (%d)" % (ch["title"], len([x for x in out if x["title"].startswith(ch["title"])]) + 1),
                        "text": "\n\n".join(part)})
    return out


def paragraphs(text):
    paras = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\n\s*\n", text)]
    return [p for p in paras if len(p.split()) > 3]


def main(ids):
    os.makedirs(OUT, exist_ok=True)
    for bid in ids:
        title, author, level = BOOKS.get(bid, ("Book %d" % bid, "", "B1"))
        raw = strip_gutenberg(fetch(bid))
        chapters = split_long(split_chapters(raw))
        for i, ch in enumerate(chapters):
            ch["n"] = i + 1
            ch["words"] = len(ch["text"].split())
            ch["paras"] = paragraphs(ch["text"])
            del ch["text"]
        data = {"id": str(bid), "title": title, "author": author, "level": level,
                "gutenberg": bid, "chapters": chapters}
        path = os.path.join(OUT, "%d.json" % bid)
        json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        total = sum(c["words"] for c in chapters)
        print("%-45s %2d chapters %6d words -> %s" % (title, len(chapters), total, os.path.basename(path)))


if __name__ == "__main__":
    main([int(a) for a in sys.argv[1:]] or [46, 11, 35])
