#!/usr/bin/env python3
"""End-to-end test for AMER Reading.

Serves the site on a local port, drives it in a real Chrome (Playwright, system
Chrome), uses the exercises the way a reader would, and writes screenshots.

Run:  python3 tests/e2e.py
"""
import json, os, subprocess, sys, threading, time, http.server, socketserver

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8137
SHOTS = os.path.join(ROOT, "tests", "shots")
os.makedirs(SHOTS, exist_ok=True)

results = []
console_errors = []
requests = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS  " if ok else "FAIL  ") + name + ("  — " + detail if detail else ""))
    return ok


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    os.chdir(ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), Quiet)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def main():
    from playwright.sync_api import sync_playwright

    httpd = serve()
    time.sleep(0.4)
    base = "http://127.0.0.1:%d/" % PORT

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/google-chrome",
                                    args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = browser.new_context(viewport={"width": 1280, "height": 900},
                                  locale="ar-EG")
        page = ctx.new_page()
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errors.append(str(e)))
        page.on("request", lambda r: requests.append(r.url))
        ctx.add_init_script("window.__spoke=[]; const _s=window.speechSynthesis;"
                            "if(_s){const orig=_s.speak.bind(_s);_s.speak=u=>{window.__spoke.push(u.text);"
                            "try{orig(u)}catch(e){}};}")

        page.goto(base, wait_until="load")
        page.wait_for_timeout(600)

        # --- home
        check("home loads with the story title", "مغامرة بيت آبي جرانج" in page.inner_text("body"))
        check("nav has six sections", page.locator(".rail__item").count() == 6,
              str(page.locator(".rail__item").count()))
        check("his photo is on the home page",
              page.locator("img.hero__photo").count() == 1)
        check("plan shows today's reading", "خطة النهاردة" in page.inner_text("#view"))
        check("badges are shown", page.locator(".badge").count() == 8,
              str(page.locator(".badge").count()))
        page.screenshot(path=os.path.join(SHOTS, "01-home.png"), full_page=True)

        # --- library
        page.click("text=القراءة")
        page.wait_for_timeout(400)
        check("library lists the whole library", page.locator('a[href^="#/read/"]').count() >= 11,
              str(page.locator('a[href^="#/read/"]').count()))
        page.screenshot(path=os.path.join(SHOTS, "02-library.png"), full_page=True)

        # --- reader
        page.click('a[href="#/read/abbey-grange/1"]')
        page.wait_for_timeout(400)
        paras = page.locator(".prose p").count()
        check("section 1 renders paragraphs", paras > 10, "%d paragraphs" % paras)
        check("Arabic summary is shown", "بالمختصر قبل ما تقرا" in page.inner_text("#view"))
        gloss = page.locator(".gl")
        n_gloss = gloss.count()
        check("glossed words are clickable", n_gloss >= 8, "%d glossed words" % n_gloss)
        first_word = gloss.nth(0).inner_text()
        gloss.nth(0).click()
        page.wait_for_timeout(300)
        sheet_txt = page.inner_text("#sheet")
        check("glossary sheet opens with an Arabic meaning",
              page.locator("#sheet.is-open").count() == 1 and len(sheet_txt) > 3,
              first_word + " -> " + sheet_txt.replace("\n", " | ")[:60])
        page.screenshot(path=os.path.join(SHOTS, "03-reader.png"), full_page=True)
        page.click(".sheet__close")
        page.wait_for_timeout(200)

        page.click("[data-action=\"mark-read\"]")
        page.wait_for_timeout(300)
        check("marking a section read is recorded",
              "خلصته" in page.inner_text("#view"))
        check("a friendly toast rewards finishing a section",
              page.locator(".toast").count() == 1, page.inner_text(".toast") if page.locator(".toast").count() else "")
        page.wait_for_timeout(300)

        # --- section quiz, answering correctly from the data
        page.click("text=اختبار خفيف")
        page.wait_for_timeout(400)
        qs = page.evaluate("window.DATA.sections[0].questions.map(q => q.correct)")
        for i in range(len(qs)):
            page.click('.opt[data-k="%d"]' % qs[i])
            page.wait_for_timeout(120)
            page.click('[data-action="qnext"]')
            page.wait_for_timeout(150)
        txt = page.inner_text("#view")
        check("section quiz scores 5/5 when all answers are right", "5" in txt and "من 5" in txt, txt[:60].replace("\n", " "))
        saved = page.evaluate("JSON.parse(localStorage.getItem('amer-reading:v1'))")
        check("quiz result is saved and passed", saved["quiz"]["abbey-grange"]["1"]["passed"] is True,
              json.dumps(saved.get("quiz", {})))
        page.screenshot(path=os.path.join(SHOTS, "04-quiz-result.png"), full_page=True)

        # --- wrong answer path
        page.click('[data-action="retry"]')
        page.wait_for_timeout(300)
        wrong = (qs[0] + 1) % 4
        page.click('.opt[data-k="%d"]' % wrong)
        page.wait_for_timeout(200)
        check("a wrong answer is marked wrong and explained",
              page.locator(".opt.is-no").count() == 1 and page.locator(".why").count() == 1)
        page.screenshot(path=os.path.join(SHOTS, "05-quiz-wrong.png"), full_page=True)

        # --- a short Aesop story, end to end
        page.goto(base + "#/read/fox-and-crow/1", wait_until="load")
        page.wait_for_timeout(500)
        check("an Aesop story opens with its Arabic summary",
              "الثعلب والغراب" in page.inner_text("#view") and page.locator(".prose p").count() >= 2)
        page.click('[data-action="mark-read"]'); page.wait_for_timeout(300)
        page.click("text=اختبار خفيف"); page.wait_for_timeout(500)
        aq = page.evaluate("window.DATA.stories.find(s=>s.id==='fox-and-crow').sections[0].questions.map(q=>q.correct)")
        for i in range(len(aq)):
            page.click('.opt[data-k="%d"]' % aq[i]); page.wait_for_timeout(120)
            page.click('[data-action="qnext"]'); page.wait_for_timeout(150)
        check("the Aesop quiz scores and offers a certificate",
              "من 3" in page.inner_text("#view"), page.inner_text("#view")[:60].replace("\n", " "))
        saved = page.evaluate("JSON.parse(localStorage.getItem('amer-reading:v1'))")
        check("per-story progress is stored", "fox-and-crow" in saved["read"] and "fox-and-crow" in saved["quiz"],
              json.dumps(list(saved["read"].keys())))

        # --- phonics
        page.goto(base + "#/phonics", wait_until="load")
        page.wait_for_timeout(500)
        check("phonics lists its sounds", page.locator("[data-drill]").count() == 12,
              str(page.locator("[data-drill]").count()))
        page.click('[data-action="say"] >> nth=0')
        page.wait_for_timeout(300)
        check("a word plays through the browser voice",
              page.evaluate("(window.__spoke || []).length") >= 1,
              str(page.evaluate("(window.__spoke || [])")))
        correct = page.evaluate("window.DATA.phonics.sounds[0].drill.correct")
        page.click('[data-drill="0"] [data-action="drill"][data-k="%d"]' % correct)
        page.wait_for_timeout(300)
        check("the phonics drill marks the answer",
              page.locator('[data-drill="0"] .opt.is-ok').count() == 1)
        page.screenshot(path=os.path.join(SHOTS, "14-phonics.png"), full_page=True)

        # --- reading comfort controls
        page.goto(base + "#/read/2", wait_until="load")
        page.wait_for_timeout(400)
        before = page.evaluate("getComputedStyle(document.querySelector('.prose')).fontSize")
        page.click('[data-action="fs"][data-d="1"]')
        page.wait_for_timeout(200)
        after = page.evaluate("getComputedStyle(document.querySelector('.prose')).fontSize")
        check("reader text size control works", before != after, before + " -> " + after)
        check("reading progress bar exists", page.locator("#rbarfill").count() == 1)

        # --- vocabulary
        page.goto(base + "#/vocab", wait_until="load")
        page.wait_for_timeout(400)
        check("vocabulary card shows an English word", page.locator(".flash__w").count() == 1)
        before = page.evaluate("Object.keys(JSON.parse(localStorage.getItem('amer-reading:v1')).vocab).length")
        page.click("text=إيه معناها؟")
        page.wait_for_timeout(200)
        check("Arabic meaning reveals", page.locator("#flash-ar").is_visible())
        page.click('[data-action="know"]')
        page.wait_for_timeout(300)
        after = page.evaluate("Object.keys(JSON.parse(localStorage.getItem('amer-reading:v1')).vocab).length")
        check("reviewing a word is saved", after == before + 1, "%d -> %d" % (before, after))
        page.screenshot(path=os.path.join(SHOTS, "06-vocab.png"), full_page=True)

        # vocab quick quiz
        page.goto(base + "#/vocab/quiz", wait_until="load")
        page.wait_for_timeout(400)
        for _ in range(10):
            page.click(".opt >> nth=0")
            page.wait_for_timeout(120)
            page.click('[data-action="vq-next"]')
            page.wait_for_timeout(150)
        check("vocabulary quiz runs 10 questions and scores",
              "من 10" in page.inner_text("#view"), page.inner_text(".score__of"))

        # --- placement test
        page.goto(base + "#/test/placement", wait_until="load")
        page.wait_for_timeout(400)
        for i in range(12):
            page.click(".opt >> nth=0")
            page.wait_for_timeout(100)
            page.click('[data-action="place-next"]')
            page.wait_for_timeout(120)
        check("placement test returns a level",
              page.locator(".score__num").inner_text() in ("A1", "A2", "B1", "B2", "C1"),
              page.locator(".score__num").inner_text())

        # --- final exam, all correct
        page.goto(base + "#/test/exam", wait_until="load")
        page.wait_for_timeout(400)
        check("final exam draws 20 questions",
              page.inner_text(".card__sub").startswith("سؤال 1 من 20"),
              page.inner_text(".card__sub"))
        for i in range(20):
            correct = page.evaluate(
                "(() => { const t = document.querySelector('.qtext').textContent;"
                " const d = window.DATA.sections.flatMap(s => s.questions);"
                " const q = d.find(q => q.q === t); return q ? q.correct : 0; })()")
            page.click('.opt[data-k="%d"]' % correct)
            page.wait_for_timeout(90)
            page.click('[data-action="exam-next"]')
            page.wait_for_timeout(120)
        txt = page.inner_text("#view")
        check("final exam scores 20/20", "20" in txt and "من 20" in txt, txt[:50].replace("\n", " "))
        page.screenshot(path=os.path.join(SHOTS, "07-exam-result.png"), full_page=True)

        # --- certificate
        page.goto(base + "#/certs", wait_until="load")
        page.wait_for_timeout(400)
        cert = page.inner_text("#view")
        check("certificate carries his name", "عامر كريم أحمد" in cert)
        check("certificate shows the exam result", "20/20" in cert)
        page.screenshot(path=os.path.join(SHOTS, "08-certificate.png"), full_page=True)

        # --- persistence
        page.goto(base, wait_until="load")
        page.wait_for_timeout(500)
        home = page.inner_text("#view")
        import re as _re
        m = _re.search(r"([1-9][0-9]*)/([0-9]+)", home)
        check("progress survives a reload", bool(m), (m.group(0) if m else home[:60]))

        # --- map
        page.goto(base + "#/map", wait_until="load")
        page.wait_for_timeout(400)
        check("progress map covers the whole library", page.locator(".station").count() >= 18,
              str(page.locator(".station").count()))
        page.screenshot(path=os.path.join(SHOTS, "09-map.png"), full_page=True)

        # --- about
        page.goto(base + "#/about", wait_until="load")
        page.wait_for_timeout(300)
        check("about page names the source", "Project Gutenberg" in page.inner_text("#view"))

        # --- day mode
        page.goto(base, wait_until="load")
        page.wait_for_timeout(300)
        page.click('[data-action="theme"]')
        page.wait_for_timeout(400)
        check("day mode toggles", page.evaluate("document.documentElement.getAttribute('data-theme')") == "light")
        page.screenshot(path=os.path.join(SHOTS, "10-day-mode.png"), full_page=True)
        page.click('[data-action="theme"]')
        page.wait_for_timeout(300)

        # --- mobile
        m = ctx.new_page()
        m.set_viewport_size({"width": 390, "height": 844})
        m.goto(base, wait_until="load")
        m.wait_for_timeout(500)
        check("mobile shows the bottom nav",
              m.locator(".rail__item").count() == 6 and m.locator(".rail").is_visible())
        m.screenshot(path=os.path.join(SHOTS, "11-mobile-home.png"), full_page=True)
        m.goto(base + "#/read/4", wait_until="load")
        m.wait_for_timeout(400)
        m.screenshot(path=os.path.join(SHOTS, "12-mobile-reader.png"), full_page=True)

        # --- no stray network calls
        external = [u for u in requests
                    if not u.startswith(base) and not u.startswith("data:")]
        check("nothing loads from outside the site", len(external) == 0, "; ".join(external[:4]))

        # --- no route is empty
        routes = ["#/", "#/read", "#/read/abbey-grange/1", "#/read/fox-and-crow/1",
                  "#/vocab", "#/vocab/quiz", "#/map", "#/test", "#/test/placement",
                  "#/test/exam", "#/certs", "#/phonics", "#/about"]
        empty = []
        for r in routes:
            page.goto(base + r, wait_until="load")
            page.wait_for_timeout(250)
            if len(page.inner_text("#view").strip()) < 40:
                empty.append(r)
        check("every route renders something", not empty, ", ".join(empty))

        check("no console errors", len(console_errors) == 0, "; ".join(console_errors[:3]))

        browser.close()

    httpd.shutdown()
    ok = sum(1 for _, o, _ in results if o)
    print("\n%d checks, %d passed, %d failed" % (len(results), ok, len(results) - ok))
    json.dump([{"check": n, "ok": o, "detail": d} for n, o, d in results],
              open(os.path.join(ROOT, "tests", "last-run.json"), "w"), ensure_ascii=False, indent=1)
    sys.exit(0 if ok == len(results) else 1)


if __name__ == "__main__":
    main()
