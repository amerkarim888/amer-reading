#!/usr/bin/env python3
"""Build assets/data.js from the Project Gutenberg text of
"The Adventure of the Abbey Grange" plus the authored Arabic content in content.json.

Run:  python3 build.py
"""
import json, re, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "source", "pg108.txt")
CONTENT = os.path.join(HERE, "content.json")
AESOP = os.path.join(HERE, "content-aesop.json")
PHONICS = os.path.join(HERE, "content-phonics.json")
AESOP_TEXT = os.path.join(HERE, "source", "aesop-merged.json")
OUT = os.path.join(HERE, "assets", "data.js")

TITLE = "THE ADVENTURE OF THE ABBEY GRANGE"
NEXT = "THE ADVENTURE OF THE SECOND STAIN"


def parse_paragraphs(path):
    lines = open(path, encoding="utf-8").read().split("\n")
    start = next(i for i, l in enumerate(lines) if l.strip() == TITLE)
    end = next(i for i, l in enumerate(lines) if l.strip() == NEXT)
    body = lines[start + 1:end]
    paras, buf = [], []
    for line in body:
        if line.strip() == "":
            if buf:
                paras.append(" ".join(buf).strip())
                buf = []
        else:
            buf.append(line.strip())
    if buf:
        paras.append(" ".join(buf).strip())
    return [p for p in paras if p and not p.startswith("[Illustration")]


def esc_attr(t):
    return esc(t).replace('"', "&quot;")


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def main():
    content = json.load(open(CONTENT, encoding="utf-8"))
    paras = parse_paragraphs(SRC)
    glossary = content["glossary"]

    patterns = []
    for i, g in enumerate(glossary):
        w = g["w"]
        rx = re.compile(r"(?<![\w-])(" + re.escape(w) + r"(?:s|es|ed|d|ing)?)(?![\w-])", re.I)
        patterns.append((i, rx))

    used_total = {i: 0 for i, _ in patterns}
    sections_out = []
    for sec in content["sections"]:
        chunk = paras[sec["from"]:sec["to"] + 1]
        html_paras = []
        for p in chunk:
            out = esc(p)
            hits = 0
            for i, rx in patterns:
                if hits >= 3 or used_total[i] > 0:
                    continue
                m = rx.search(out)
                if not m:
                    continue
                # skip matches inside an existing tag
                before = out[:m.start()]
                if before.count("<b class=\"gl\"") != before.count("</b>"):
                    continue
                out = out[:m.start()] + '<b class="gl" data-i="%d">%s</b>' % (i, m.group(1)) + out[m.end():]
                used_total[i] += 1
                hits += 1
            html_paras.append(out)
        words = sum(len(p.split()) for p in chunk)
        sections_out.append({
            "n": sec["n"],
            "titleEn": sec["titleEn"],
            "titleAr": sec["titleAr"],
            "summaryAr": sec["summaryAr"],
            "questions": sec["questions"],
            "words": words,
            "minutes": max(2, round(words / 130)),
            "paras": html_paras,
        })

    # ---------- library ----------
    stories = [{
        "id": "abbey-grange",
        "titleEn": content["story"]["title"],
        "titleAr": content["story"]["titleAr"],
        "level": content["story"]["level"],
        "authorAr": content["story"]["authorAr"],
        "words": sum(s["words"] for s in sections_out),
        "sections": sections_out,
        "glossary": [{"w": g["w"], "ar": g["ar"], "en": g["en"]} for g in glossary],
    }]

    if os.path.exists(AESOP):
        raw = {}
        for x in json.load(open(AESOP_TEXT, encoding="utf-8")):
            raw.setdefault(x["title"], x["text"])   # the PDF has duplicate titles; keep the first
        for st in json.load(open(AESOP, encoding="utf-8"))["stories"]:
            text = raw.get(st["sourceTitle"])
            if text:
                text = re.sub(r"^[.’”]+\s*", "", text.strip())
                # a few stories ran into the next title on the same page
                for marker in [st.get("stopAt") or " The Fox, the Cock, and the Dog ", " The Fox, the Cock, and the Dog "]:
                    if marker in text:
                        text = text.split(marker)[0].strip()
            if not text:
                print("  !! no source text for", st["id"])
                continue
            # split into 2-4 readable paragraphs on sentence boundaries
            sents = re.split(r"(?<=[.!?’])\s+", text.strip())
            target = max(2, min(4, round(len(sents) / 4)))
            per = max(1, round(len(sents) / target))
            paras = [" ".join(sents[i:i + per]) for i in range(0, len(sents), per)]
            gl = st["glossary"]
            pats = [(i, re.compile(r"(?<![\w-])(" + re.escape(g["w"]) + r"(?:s|es|ed|d|ing)?)(?![\w-])", re.I))
                    for i, g in enumerate(gl)]
            used = set()
            html = []
            for p in paras:
                out = esc(p)
                hits = 0
                for i, rx in pats:
                    if hits >= 4 or i in used:
                        continue
                    m = rx.search(out)
                    if not m:
                        continue
                    out = out[:m.start()] + '<b class="gl" data-w="%s">%s</b>' % (esc_attr(gl[i]["w"]), m.group(1)) + out[m.end():]
                    used.add(i)
                    hits += 1
                html.append(out)
            words = len(text.split())
            stories.append({
                "id": st["id"], "titleEn": st["titleEn"], "titleAr": st["titleAr"],
                "level": st["level"], "authorAr": "إيسوب", "moralAr": st.get("moralAr", ""),
                "words": words,
                "sections": [{
                    "n": 1, "titleEn": st["titleEn"], "titleAr": st["titleAr"],
                    "summaryAr": st["summaryAr"], "words": words,
                    "minutes": max(1, round(words / 130)), "paras": html,
                    "questions": st["questions"],
                }],
                "glossary": gl,
            })
            # keep only glosses whose word really appears in this story
            keep = []
            for i, g in enumerate(gl):
                if re.search(r"(?<![\w-])" + re.escape(g["w"]) + r"(?:s|es|ed|d|ing)?(?![\w-])", text, re.I):
                    keep.append(g)
                else:
                    print("  dropped gloss not in text (%s): %s" % (st["id"], g["w"]))
            gl = keep

    # ---------- books from the ingested Gutenberg texts ----------
    # content-books.json holds the authored side only: per chapter, the Arabic
    # summary, the questions and the glossary. The text itself comes from
    # source/books/<bookId>.json, so a book appears only when its chapters are written.
    BOOKS = os.path.join(HERE, "content-books.json")
    if os.path.exists(BOOKS):
        for b in json.load(open(BOOKS, encoding="utf-8"))["books"]:
            src = os.path.join(HERE, "source", "books", b["bookId"] + ".json")
            if not os.path.exists(src):
                print("  !! missing source book", b["bookId"]); continue
            raw = json.load(open(src, encoding="utf-8"))
            byn = {c["n"]: c for c in raw["chapters"]}
            secs = []
            for ch in b["chapters"]:
                src_ch = byn.get(ch["n"])
                if not src_ch:
                    print("  !! %s: no chapter %s in the source" % (b["id"], ch["n"])); continue
                gl = [g for g in ch.get("glossary", [])
                      if re.search(r"(?<![\w-])" + re.escape(g["w"]) + r"(?:s|es|ed|d|ing)?(?![\w-])",
                                   " ".join(src_ch["paras"]), re.I)]
                used, html = set(), []
                pats = [(i, re.compile(r"(?<![\w-])(" + re.escape(g["w"]) + r"(?:s|es|ed|d|ing)?)(?![\w-])", re.I))
                        for i, g in enumerate(gl)]
                for para in src_ch["paras"]:
                    out = esc(para)
                    hits = 0
                    for i, rx in pats:
                        if hits >= 2 or i in used:
                            continue
                        m = rx.search(out)
                        if not m:
                            continue
                        out = out[:m.start()] + '<b class="gl" data-w="%s">%s</b>' % (esc_attr(gl[i]["w"]), m.group(1)) + out[m.end():]
                        used.add(i); hits += 1
                    html.append(out)
                secs.append({"n": len(secs) + 1, "titleEn": src_ch["title"], "titleAr": ch.get("titleAr") or src_ch["title"],
                             "summaryAr": ch["summaryAr"], "words": src_ch["words"],
                             "minutes": max(2, round(src_ch["words"] / 130)), "paras": html,
                             "questions": ch["questions"]})
            if not secs:
                print("  !! %s has no usable chapters" % b["id"]); continue
            stories.append({"id": b["id"], "titleEn": b["titleEn"], "titleAr": b["titleAr"],
                            "level": b["level"], "authorAr": b.get("authorAr", raw.get("author", "")),
                            "words": sum(x["words"] for x in secs), "sections": secs,
                            "glossary": [g for ch in b["chapters"] for g in ch.get("glossary", [])]})
            print("  book %-24s %2d sections %6d words" % (b["id"], len(secs), sum(x["words"] for x in secs)))

    deck, seen = [], set()
    for st in stories:
        for g in st["glossary"]:
            k = g["w"].lower()
            if k in seen:
                continue
            seen.add(k)
            deck.append({"w": g["w"], "ar": g["ar"], "en": g["en"], "story": st["id"]})

    data = {
        "story": content["story"],
        "stories": stories,
        "deck": deck,
        "sections": sections_out,
        "glossary": [{"w": g["w"], "ar": g["ar"], "en": g["en"]} for g in glossary],
        "placement": content["placement"],
        "phonics": json.load(open(PHONICS, encoding="utf-8")) if os.path.exists(PHONICS) else {"sounds": []},
        "totalWords": sum(s["words"] for s in sections_out),
    }

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* Generated by build.py - do not edit by hand. */\n")
        f.write("window.DATA = ")
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write(";\n")

    print("phonics sounds:", len(data["phonics"]["sounds"]))
    print("stories:", len(stories), "| deck:", len(deck), "words")
    for st in stories:
        print("  %-22s %-8s %5d words %d section(s)" % (st["id"], st["level"], st["words"], len(st["sections"])))
    print("sections:", len(sections_out), "words:", data["totalWords"])
    for s in sections_out:
        print("  %d %-28s %5d words %2d min %2d q %2d glossed paras" % (
            s["n"], s["titleEn"], s["words"], s["minutes"], len(s["questions"]), len(s["paras"])))
    zero = [glossary[i]["w"] for i, c in used_total.items() if c == 0]
    print("glossary entries:", len(glossary), "never matched:", len(zero))
    if zero:
        print("  UNMATCHED:", ", ".join(zero))
    print("wrote", OUT, os.path.getsize(OUT), "bytes")


if __name__ == "__main__":
    main()
