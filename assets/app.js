/* AMER Language Academy — app logic. Vanilla JS, no build step, no network calls. */
(function () {
  "use strict";

  var D = window.DATA;
  var SEC = D.sections;
  var GLOSS = D.deck || D.glossary;
  var STORIES = D.stories || [];
  var KEY = "amer-reading:v1";
  var NAME = "عامر كريم أحمد";
  var PASS = 0.7;

  /* ---------------- state ---------------- */
  function blank() {
    return { read: {}, quiz: {}, vocab: {}, exam: null, placement: null,
             streak: { last: null, days: 0 }, theme: "dark" };
  }
  var st = blank();
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) { var p = JSON.parse(raw); st = Object.assign(blank(), p); }
  } catch (e) {}

  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  function dstr(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dd;
  }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return dstr(d); }
  function arDate(s) {
    try {
      return new Date(s + "T12:00:00").toLocaleDateString("ar-EG",
        { day: "numeric", month: "long", year: "numeric" });
    } catch (e) { return s; }
  }

  // streak
  (function () {
    var t = dstr();
    if (st.streak.last === t) return;
    var y = new Date(); y.setDate(y.getDate() - 1);
    st.streak.days = st.streak.last === dstr(y) ? (st.streak.days || 0) + 1 : 1;
    st.streak.last = t;
    save();
  })();

  // migrate the pre-library shape { read:{1:true}, quiz:{1:{}} } into per-story keys
  (function () {
    function wrap(o) {
      var isOld = false, k;
      for (k in o) if (/^[0-9]+$/.test(k)) isOld = true;
      if (!isOld) return o || {};
      var out = { "abbey-grange": {} };
      for (k in o) out["abbey-grange"][k] = o[k];
      return out;
    }
    st.read = wrap(st.read);
    st.quiz = wrap(st.quiz);
  })();

  /* ---------------- helpers ---------------- */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function icon(n) {
    var p = {
      today: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/>',
      read: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 7h7M8 11h7"/>',
      vocab: '<path d="M12 3v18M5 7h14M7 7l-3 7h6zM17 7l-3 7h6z"/>',
      map: '<path d="M4 6.5 9.5 4 15 6.5 20 4v13.5L15 20l-5.5-2.5L4 20z"/><path d="M9.5 4v13.5M15 6.5V20"/>',
      test: '<path d="M4 4h16v13H8l-4 4z"/><path d="M8.5 9h7M8.5 12.5h4.5"/>',
      cert: '<circle cx="12" cy="9.5" r="5.5"/><path d="M8.5 14.5 7 21l5-2.5L17 21l-1.5-6.5"/>',
      about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.1"/>',
      back: '<path d="M15 5l-7 7 7 7"/>',
      next: '<path d="M9 5l7 7-7 7"/>',
      check: '<path d="M4.5 12.5 9 17l10.5-10.5"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',
      moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z"/>',
      spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
      seed: '<path d="M12 20c0-4.5 2.5-8 6.5-9.5C18 15 15.5 19 12 20z"/><path d="M12 20C12 15.5 9.5 12 5.5 10.5 6 15 8.5 19 12 20z"/>',
      walk: '<circle cx="12" cy="5" r="2"/><path d="M10 21l2-6 2.5 2.5L16 21"/><path d="M9 13l3-4 3 2 2 4"/>',
      brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5.6A3 3 0 0 0 8 18a3 3 0 0 0 4 1.5V4.5A3 3 0 0 0 9 4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 1 5.6A3 3 0 0 1 16 18a3 3 0 0 1-4 1.5"/>'
    }[n] || "";
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
  }

  var NAV = [
    ["#/", "يومي", "today"],
    ["#/read", "القراءة", "read"],
    ["#/vocab", "المفردات", "vocab"],
    ["#/map", "الخريطة", "map"],
    ["#/test", "الاختبار", "test"],
    ["#/certs", "الشهادات", "cert"]
  ];

  /* ---------------- the library ---------------- */
  function story(id) {
    for (var i = 0; i < STORIES.length; i++) if (STORIES[i].id === id) return STORIES[i];
    return STORIES[0];
  }
  function section(sid, n) {
    var s = story(sid);
    for (var i = 0; i < s.sections.length; i++) if (s.sections[i].n === n) return s.sections[i];
    return s.sections[0];
  }
  function isRead(sid, n) { return !!(st.read[sid] && st.read[sid][n]); }
  function quizOf(sid, n) { return st.quiz[sid] && st.quiz[sid][n]; }
  function storyRead(s) {
    var c = 0;
    s.sections.forEach(function (x) { if (isRead(s.id, x.n)) c++; });
    return c;
  }
  function storyQuizzes(s) {
    var c = 0;
    s.sections.forEach(function (x) { var q = quizOf(s.id, x.n); if (q && q.passed) c++; });
    return c;
  }
  function storyDone(s) { return storyRead(s) === s.sections.length && storyQuizzes(s) === s.sections.length; }
  function totalSections() { return STORIES.reduce(function (a, s) { return a + s.sections.length; }, 0); }

  /* ---------------- progress maths ---------------- */
  function readCount() {
    return STORIES.reduce(function (a, s) { return a + storyRead(s); }, 0);
  }
  function quizPassed() {
    return STORIES.reduce(function (a, s) { return a + storyQuizzes(s); }, 0);
  }
  function pct() { return Math.round((readCount() / Math.max(1, totalSections())) * 100); }
  function nextSection() {
    // finish the story he is inside first, then the next one in the library
    var started = null;
    STORIES.forEach(function (s) {
      var r = storyRead(s);
      if (r > 0 && r < s.sections.length && !started) started = s;
    });
    var order = started ? [started].concat(STORIES.filter(function (x) { return x !== started; })) : STORIES;
    for (var i = 0; i < order.length; i++) {
      var s = order[i];
      for (var k = 0; k < s.sections.length; k++) {
        if (!isRead(s.id, s.sections[k].n)) return { story: s, s: s.sections[k] };
      }
    }
    return null;
  }
  function dueWords() {
    var t = dstr(), out = [];
    GLOSS.forEach(function (g) {
      var v = st.vocab[g.w];
      if (!v) out.push(g);
      else if (v.due && v.due <= t) out.push(g);
    });
    return out;
  }
  function knownWords() {
    return Object.keys(st.vocab).filter(function (k) { return st.vocab[k].reps >= 3; }).length;
  }
  function ring(p, cap) {
    var r = 44, c = 2 * Math.PI * r, off = c * (1 - p / 100);
    return '<svg class="ring" viewBox="0 0 104 104" role="img" aria-label="' + p + '%">' +
      '<circle class="ring__track" cx="52" cy="52" r="' + r + '"/>' +
      '<circle class="ring__bar" cx="52" cy="52" r="' + r + '" stroke-dasharray="' + c.toFixed(1) +
      '" stroke-dashoffset="' + off.toFixed(1) + '"/>' +
      '<text class="ring__txt" x="52" y="50" text-anchor="middle">' + p + '%</text>' +
      '<text class="ring__cap" x="52" y="66" text-anchor="middle">' + esc(cap) + "</text></svg>";
  }

  /* ---------------- little rewards ---------------- */
  function toast(msg, emoji) {
    var old = document.querySelector(".toast");
    if (old) old.remove();
    var t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = '<span class="toast__e">' + icon(emoji || "spark") + "</span><span>" + esc(msg) + "</span>";
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 3600);
  }

  function badges() {
    var read = readCount(), passed = quizPassed(), words = knownWords();
    return [
      { e: "seed", t: "أول خطوة", on: read >= 1 },
      { e: "walk", t: "نص الطريق", on: read >= 4 },
      { e: "read", t: "قارئ كامل", on: STORIES.filter(storyDone).length >= 1 },
      { e: "check", t: "أول اختبار", on: passed >= 1 },
      { e: "test", t: "خمسة اختبارات", on: passed >= 5 },
      { e: "brain", t: "٢٥ كلمة", on: words >= 25 },
      { e: "brain", t: "٥٠ كلمة", on: words >= 50 },
      { e: "cert", t: "الشهادة", on: !!(st.exam && st.exam.passed) }
    ];
  }

  function badgeRow() {
    return '<div class="badges">' + badges().map(function (b) {
      return '<span class="badge' + (b.on ? " is-on" : "") + '"><span class="badge__e">' +
        icon(b.e) + "</span>" + esc(b.t) + "</span>";
    }).join("") + "</div>";
  }

  /* ---------------- shell ---------------- */
  function renderShell() {
    el("topbar").innerHTML =
      '<div class="topbar__in">' +
        '<a class="brand" href="#/">' +
          '<img class="brand__mark brand__mark--img" src="assets/amer-portrait.webp" alt="' + esc(NAME) + '" width="38" height="38">' +
          '<span class="brand__txt"><span class="brand__name">AMER Language Academy</span>' +
          '<span class="brand__sub">قراءة ومفردات ونطق</span></span>' +
        "</a>" +
        '<span class="chip chip--gold">' + icon("check") + st.streak.days + " يوم</span>" +
        '<span class="chip chip--level">' + D.story.level + "</span>" +
        '<button class="iconbtn" data-action="theme" aria-label="تبديل المظهر">' +
          icon(st.theme === "dark" ? "sun" : "moon") + "</button>" +
      "</div>";

    el("topbar").insertAdjacentHTML("beforeend",
      '<div class="topline"><span style="width:' + pct() + '%"></span></div>');

    var h = location.hash || "#/";
    el("rail").innerHTML = NAV.map(function (n) {
      var on = n[0] === "#/" ? (h === "#/" || h === "") : h.indexOf(n[0]) === 0;
      return '<a class="rail__item' + (on ? " is-on" : "") + '" href="' + n[0] + '">' +
        icon(n[2]) + "<span>" + n[1] + "</span></a>";
    }).join("") +
      '<div class="rail__sep"></div><div class="rail__foot">' +
      esc(D.story.authorAr) + " · " + D.story.level + "</div>";

    el("foot").innerHTML =
      '<a class="own" href="https://eng-amer-karim.pages.dev">' +
        '<img src="assets/amer-portrait.webp" alt="' + esc(NAME) + '" width="30" height="30">' +
        "<b>عامر كريم</b><span>الموقع الرئيسي</span></a>" +
      '<span>AMER Language Academy — منصة عامر كريم أحمد للإنجليزي بالعربي.</span>' +
      '<a href="#/about">عن الموقع والمصادر</a>' +
      '<span>النص الأصلي: ' + esc(D.story.source) + " (ملكية عامة)</span>";
  }

  /* ---------------- views ---------------- */
  function viewHome() {
    var nx = nextSection();
    var due = dueWords().length;
    var qPass = quizPassed();
    var hero =
      '<section class="hero">' +
        '<div>' +
          '<div class="hero__hi">أهلاً يا ' + esc(NAME.split(" ")[0]) + "</div>" +
          "<h1>مكتبتك الإنجليزية، قصة قصة</h1>" +
          "<p>" + STORIES.length + " قصص حقيقية بالإنجليزي، من حكايات إيسوب القصيرة لحد «" +
          esc(D.story.titleAr) + "» لشيرلوك هولمز. كل قسم معاه شرح بالعربي واختبار خفيف. " +
          "٥ دقايق في اليوم وخلاص.</p>" +
          '<div class="row" style="margin-top:14px">' +
            '<a class="btn" href="' + (nx ? "#/read/" + nx.story.id + "/" + nx.s.n : "#/read") + '">' +
              (nx ? (nx.story.sections.length > 1 ? "نكمّل " + nx.story.titleAr : "نقرأ " + nx.story.titleAr) : "نراجع المكتبة") + "</a>" +
            '<a class="btn btn--ghost" href="#/test">اعرف مستواك في دقيقتين</a>' +
          "</div>" +
        "</div>" +
        '<img class="hero__photo" src="assets/amer.jpg" alt="' + esc(NAME) + '">' +
      "</section>";

    var plan =
      '<section class="card" style="margin-top:14px">' +
        '<div class="card__head"><div><h2 class="card__title">خطة النهاردة</h2>' +
        '<p class="card__sub">حاجة صغيرة واحدة. مش لازم تخلص القصة النهاردة.</p></div>' +
        '<div class="spacer"></div>' + ring(pct(), "من المكتبة") + "</div>" +
        '<div class="plan">' +
          planItem("read", nx ? "نقرأ: " + nx.story.titleAr + (nx.story.sections.length > 1 ? " — القسم " + nx.s.n : "") : "خلّصت المكتبة كلها",
                   nx ? nx.s.words + " كلمة، حوالي " + nx.s.minutes + " دقايق" : "تقدر ترجع لأي قصة في أي وقت",
                   nx ? "#/read/" + nx.story.id + "/" + nx.s.n : "#/read", !nx) +
          planItem("vocab", due ? "مراجعة سريعة: " + due + " كلمة" : "مراجعة الكلمات خلصت النهاردة",
                   due ? "دقيقتين وهما بيرجعوا في وقتهم لوحدهم" : "هيرجعوا لوحدهم بكرة، متشغلش بالك",
                   "#/vocab", due === 0) +
          planItem("test", nx && !quizOf(nx.story.id, nx.s.n) ? "اختبار خفيف على اللي قرأته" : "الامتحان النهائي",
                   nx && !quizOf(nx.story.id, nx.s.n) ? nx.s.questions.length + " أسئلة بس، وكل إجابة معاها شرح" : "٢٠ سؤال، ٧٠٪ والدنيا تمام",
                   nx && !quizOf(nx.story.id, nx.s.n) ? "#/quiz/" + nx.story.id + "/" + nx.s.n : "#/test", false) +
        "</div>" +
      "</section>";

    var stats =
      '<section class="card" style="margin-top:14px">' +
        '<h2 class="card__title">إنت فين دلوقتي؟</h2>' +
        '<div class="stats" style="margin-top:12px">' +
          '<div class="stat"><b>' + readCount() + "/" + totalSections() + "</b><span>أقسام خلّصتها</span></div>" +
          '<div class="stat"><b>' + qPass + "</b><span>اختبارات نجحت فيها</span></div>" +
          '<div class="stat"><b>' + knownWords() + "</b><span>كلمات اتحفظت</span></div>" +
          '<div class="stat"><b>' + STORIES.filter(storyDone).length + "/" + STORIES.length +
          "</b><span>قصص كاملة</span></div>" +
        "</div>" +
        '<p class="tiny muted" style="margin:16px 0 8px">أوسمة صغيرة كل ما تتقدّم:</p>' + badgeRow() +
        '<p class="tiny muted" style="margin:14px 0 0">كل حاجة محفوظة على جهازك. مفيش حساب، ومفيش حاجة بتطلع من عندك.</p>' +
      "</section>";

    return hero + plan + stats;
  }

  function planItem(kind, title, sub, href, done) {
    return '<a class="plan__item" href="' + href + '">' +
      '<span class="plan__num' + (done ? " is-done" : "") + '">' + (done ? icon("check") : icon(kind)) + "</span>" +
      '<span><span class="plan__t">' + esc(title) + '</span><br><span class="plan__s">' + esc(sub) + "</span></span>" +
      '<span class="chap__go" style="margin-inline-start:auto">يلا</span></a>';
  }

  function viewLibrary() {
    var total = STORIES.reduce(function (a, x) { return a + x.words; }, 0);
    var head =
      '<section class="card">' +
        '<div class="card__head"><div><span class="eyebrow">مكتبة القراءة</span>' +
        '<h2 class="card__title" style="font-size:19px;margin-top:6px">' + STORIES.length +
        " قصص، وكل واحدة بالإنجليزي وبشرح عربي</h2>" +
        '<p class="card__sub">' + totalSections() + " قسم · " + total.toLocaleString("en") +
        " كلمة إنجليزي · " + GLOSS.length + " كلمة مشروحة. ابدأ من اللي يعجبك، مفيش ترتيب إجباري.</p></div>" +
        '<div class="spacer"></div>' + ring(pct(), "من المكتبة") + "</div>" +
        '<div class="row"><a class="btn btn--ghost btn--sm" href="#/phonics">دروس النطق</a>' +
        '<a class="btn btn--ghost btn--sm" href="#/vocab">كلمات المكتبة</a>' +
        '<a class="btn btn--ghost btn--sm" href="#/map">خريطتك</a></div>' +
      "</section>";

    function card(st) {
      var r = storyRead(st), t = st.sections.length;
      var p = Math.round((r / t) * 100);
      var done = storyDone(st);
      var firstUnread = null;
      st.sections.forEach(function (x) { if (!firstUnread && !isRead(st.id, x.n)) firstUnread = x; });
      var target = firstUnread || st.sections[0];
      var next = "#/read/" + st.id + "/" + target.n;
      return '<a class="chap" href="' + next + '" style="align-items:flex-start">' +
        '<span class="chap__n' + (done ? " is-done" : "") + '" style="border-radius:14px;width:44px;height:44px">' +
          (done ? "✓" : st.level) + "</span>" +
        '<span style="min-width:0;flex:1">' +
          '<span class="chap__t">' + esc(st.titleAr) + "</span><br>" +
          '<span class="chap__s">' + esc(st.titleEn) + " · " + esc(st.authorAr || "") + " · " +
          st.words + " كلمة · " + t + " قسم</span>" +
          (p ? '<span style="display:block;max-width:180px;height:5px;border-radius:5px;background:rgba(42,33,24,.10);margin-top:8px">' +
            '<span style="display:block;height:100%;width:' + p + '%;border-radius:5px;background:linear-gradient(90deg,var(--coral),var(--coral-2))"></span></span>' : "") +
        "</span>" +
        '<span class="chap__go">' + (done ? "خلصتها" : (r ? "كمّل" : "اقرأ")) + "</span></a>";
    }

    var levels = {};
    STORIES.forEach(function (st) { (levels[st.level] = levels[st.level] || []).push(st); });
    var body = Object.keys(levels).sort().map(function (lv) {
      return '<section class="card" style="margin-top:14px">' +
        '<div class="card__head"><h2 class="card__title">مستوى ' + lv + "</h2>" +
        '<div class="spacer"></div><span class="tag">' + levels[lv].length + " قصص</span></div>" +
        levels[lv].map(card).join("") + "</section>";
    }).join("");

    return head + body;
  }

  function viewReader(sid, n) {
    var st_ = story(sid), s = section(sid, n);
    var body = s.paras.map(function (p) { return "<p>" + p + "</p>"; }).join("");
    var idx = st_.sections.indexOf(s);
    var prev = idx > 0 ? "#/read/" + sid + "/" + st_.sections[idx - 1].n : "#/read";
    var next = idx + 1 < st_.sections.length ? "#/read/" + sid + "/" + st_.sections[idx + 1].n : "#/library-end";
    var single = st_.sections.length === 1;
    return '<section class="card reader">' +
        '<div class="reader__top">' +
          '<a class="iconbtn" href="#/read" aria-label="رجوع">' + icon("back") + "</a>" +
          '<div><span class="eyebrow">' + esc(st_.titleAr) +
            (single ? " · مستوى " + st_.level : " · القسم " + s.n + " من " + st_.sections.length) + "</span>" +
          '<h1>' + esc(single ? st_.titleAr : s.titleAr) + "</h1>" +
          '<p class="reader__ar">' + esc(s.titleEn) + " · " + s.words + " كلمة · " + s.minutes + " دقائق</p></div>" +
          '<span class="spacer"></span>' +
          '<span class="fsize"><button data-action="fs" data-d="-1" aria-label="خط أصغر">أ−</button>' +
          '<button data-action="fs" data-d="1" aria-label="خط أكبر">أ+</button></span>' +
          (isRead(sid, n) ? '<span class="tag tag--ok">خلصته ✓</span>' : "") +
        "</div>" +
        '<div class="summary"><b>بالمختصر قبل ما تقرا</b><p>' + esc(s.summaryAr) + "</p></div>" +
        (st_.moralAr ? '<p class="tiny muted" style="margin:8px 0 0">الدرس: ' + esc(st_.moralAr) + "</p>" : "") +
        '<div class="rbar"><span id="rbarfill"></span></div>' +
        '<div class="prose" id="prose">' + body + "</div>" +
        '<p class="tiny muted" style="margin-top:12px">الكلمات اللي تحتها خط متقطع دوس عليها يطلعلك معناها بالعربي. ' +
        "وخد وقتك، مفيش مؤقت.</p>" +
        '<div class="readfoot">' +
          '<a class="btn btn--ghost btn--sm" href="' + prev + '">اللي فات</a>' +
          '<button class="btn btn--sm" data-action="mark-read" data-sid="' + sid + '" data-n="' + n + '">' +
            (isRead(sid, n) ? "خلصته ✓" : "خلصت القراءة") + "</button>" +
          '<a class="btn btn--gold btn--sm" href="#/quiz/' + sid + "/" + n + '">اختبار خفيف</a>' +
          '<span class="spacer"></span>' +
          (idx + 1 < st_.sections.length
            ? '<a class="btn btn--ghost btn--sm" href="' + next + '">اللي بعده</a>'
            : '<a class="btn btn--ghost btn--sm" href="#/read">قصة تانية</a>') +
        "</div>" +
      "</section>";
  }

  /* ---------------- quiz engine ---------------- */
  var quiz = null;

  function startQuiz(sid, n) {
    var s = section(sid, n);
    quiz = { sid: sid, n: n, qs: s.questions, i: 0, answers: [], done: false };
    render();
  }

  function viewQuiz(sid, n) {
    if (!quiz || quiz.sid !== sid || quiz.n !== n) {
      var s0 = section(sid, n);
      quiz = { sid: sid, n: n, qs: s0.questions, i: 0, answers: [], done: false };
    }
    var st_ = story(sid), s = section(sid, n);
    if (quiz.done) return quizResult(st_, s);
    var q = quiz.qs[quiz.i];
    var dots = quiz.qs.map(function (_, k) {
      var cls = "qdot";
      if (k < quiz.answers.length) cls += quiz.answers[k] === quiz.qs[k].correct ? " is-ok" : " is-no";
      else if (k === quiz.i) cls += " is-on";
      return '<span class="' + cls + '"></span>';
    }).join("");
    var answered = quiz.answers.length > quiz.i;
    var picked = quiz.answers[quiz.i];
    var opts = q.options.map(function (o, k) {
      var cls = "opt";
      if (answered) {
        if (k === q.correct) cls += " is-ok";
        else if (k === picked) cls += " is-no";
      }
      return '<button class="' + cls + '" data-action="answer" data-k="' + k + '"' +
        (answered ? " disabled" : "") + '><span class="opt__k">' +
        "ABCD"[k] + "</span><span>" + esc(o) + "</span></button>";
    }).join("");
    return '<section class="card">' +
      '<div class="card__head"><a class="iconbtn" href="#/read/' + sid + "/" + n + '" aria-label="رجوع">' + icon("back") + "</a>" +
      '<div><h2 class="card__title">أسئلة سريعة: ' + esc(s.titleAr) + "</h2>" +
      '<p class="card__sub">سؤال ' + (quiz.i + 1) + " من " + quiz.qs.length + " · كله على بعضه دقيقة</p></div></div>" +
      '<div class="qbar">' + dots + "</div>" +
      '<p class="qtext">' + esc(q.q) + "</p>" +
      '<div class="opts">' + opts + "</div>" +
      (answered ? '<div class="why"><b>' + (picked === q.correct ? "صح 👏" : "قريب 🙂") + "</b> " +
        esc(q.why) + "</div>" +
        '<div class="row" style="margin-top:14px"><button class="btn" data-action="qnext">' +
        (quiz.i + 1 < quiz.qs.length ? "اللي بعده" : "شوف النتيجة") + "</button></div>" : "") +
      "</section>";
  }

  function reviewList(qs, answers) {
    return '<div class="review">' + qs.map(function (q, k) {
      var ok = answers[k] === q.correct;
      return '<div class="review__row' + (ok ? " is-ok" : "") + '">' +
        '<span class="review__k">' + (ok ? "✓" : "✗") + "</span>" +
        '<span class="review__b"><span class="review__q">' + esc(q.q) + "</span>" +
        (ok ? "" : '<span class="review__a">الإجابة الصح: ' + esc(q.options[q.correct]) + "</span>") +
        "</span></div>";
    }).join("") + "</div>";
  }

  function quizResult(st_, s) {
    var score = quiz.answers.filter(function (a, k) { return a === quiz.qs[k].correct; }).length;
    var total = quiz.qs.length;
    var passed = score / total >= PASS;
    var sid = st_.id, n = s.n;
    var cur = quizOf(sid, n);
    if (!cur || cur.score < score) {
      st.quiz[sid] = st.quiz[sid] || {};
      st.quiz[sid][n] = { score: score, total: total, passed: passed, date: dstr() };
      save();
    }
    var idx = st_.sections.indexOf(s);
    var nextS = idx + 1 < st_.sections.length ? st_.sections[idx + 1] : null;
    return '<section class="card">' +
      '<div class="cheer">' + icon(passed ? "spark" : "seed") + "</div>" +
      '<div class="score"><div class="score__num">' + score + "</div>" +
      '<div class="score__of">من ' + total + (passed ? " · نجحت" : " · محتاج ٧٠٪") + "</div></div>" +
      '<p class="tiny muted" style="text-align:center;margin:10px 0 18px">' +
        (passed ? (storyDone(st_) ? "القصة دي خلصت بالكامل. شهادتها جاهزة في صفحة الشهادات." :
                    "تمام أوي. اللي بعده مستنيك.") :
          "مفيش مشكلة خالص. ارجع للقسم واقراه بالراحة وجرب تاني.") + "</p>" +
      reviewList(quiz.qs, quiz.answers) +
      '<div class="row" style="justify-content:center;margin-top:16px">' +
        '<a class="btn btn--ghost" href="#/read/' + sid + "/" + n + '">نراجع القسم</a>' +
        '<button class="btn" data-action="retry" data-sid="' + sid + '" data-n="' + n + '">أعيد الاختبار</button>' +
        (nextS ? '<a class="btn btn--gold" href="#/read/' + sid + "/" + nextS.n + '">القسم اللي بعده</a>' :
          '<a class="btn btn--gold" href="#/read">قصة تانية</a>') +
      "</div></section>";
  }

  /* ---------------- vocab ---------------- */
  var vq = null; // quick quiz state

  function viewVocab() {
    var due = dueWords();
    var g = due[0];
    var card;
    if (g) {
      var v = st.vocab[g.w] || { reps: 0 };
      card =
        '<div class="flash" id="flash">' +
          '<span class="eyebrow">كلمة ' + (knownWords() + 1) + " من " + GLOSS.length + " · بالراحة</span>" +
          '<div class="flash__w">' + esc(g.w) + "</div>" +
          '<div class="flash__en">' + esc(g.en) + "</div>" +
          '<div id="flash-ar" style="display:none" class="flash__ar">' + esc(g.ar) + "</div>" +
        "</div>" +
        '<div class="row" style="margin-top:12px">' +
          '<button class="btn btn--ghost" data-action="reveal">إيه معناها؟</button>' +
          '<button class="btn" data-action="know" data-w="' + esc(g.w) + '">عرفتها</button>' +
          '<button class="btn btn--ghost" data-action="again" data-w="' + esc(g.w) + '">أشوفها تاني</button>' +
          '<span class="spacer"></span><span class="tag">' + due.length + " مستحقة</span>" +
        "</div>";
    } else {
      card = '<div class="flash"><div class="flash__w">خلصت مراجعة النهاردة</div>' +
        '<div class="flash__en">كل الكلمات اللي مستحقة اتراجعت. مش محتاج تعمل حاجة تانية، ' +
        "كل كلمة هترجعلك لوحدها في يومها.</div></div>";
    }
    return '<section class="card">' +
        '<div class="card__head"><div><h2 class="card__title">كلمات القصة</h2>' +
        '<p class="card__sub">101 كلمة من القصة، كل واحدة معاها معناها بالعربي وجملة إنجليزي سهلة. ' +
        "بطريقة التكرار المتباعد: اللي تعرفها بتغيب، واللي مش متأكد منها بترجع بسرعة.</p></div>" +
        '<div class="spacer"></div>' + ring(Math.round((knownWords() / GLOSS.length) * 100), "اتحفظت") + "</div>" +
        card +
        '<div class="row" style="margin-top:16px">' +
          '<a class="btn btn--gold btn--sm" href="#/vocab/quiz">اختبار كلمات سريع (10)</a>' +
          '<span class="tag">' + GLOSS.length + " كلمة في المجموع</span>" +
        "</div>" +
      "</section>";
  }

  function viewVocabQuiz() {
    if (!vq) {
      var pool = shuffle(GLOSS).slice(0, 10);
      vq = { qs: pool.map(function (g) {
        var others = shuffle(GLOSS.filter(function (x) { return x.w !== g.w; })).slice(0, 3);
        var opts = shuffle(others.map(function (o) { return o.ar; }).concat([g.ar]));
        return { w: g.w, opts: opts, correct: opts.indexOf(g.ar) };
      }), i: 0, answers: [], done: false };
    }
    if (vq.done) {
      var score = vq.answers.filter(function (a, k) { return a === vq.qs[k].correct; }).length;
      return '<section class="card"><div class="score"><div class="score__num">' + score +
        '</div><div class="score__of">من ' + vq.qs.length + '</div></div>' +
        '<div class="row" style="justify-content:center;margin-top:14px">' +
        '<button class="btn" data-action="vq-reset">اختبار تاني</button>' +
        '<a class="btn btn--ghost" href="#/vocab">رجوع للمفردات</a></div></section>';
    }
    var q = vq.qs[vq.i];
    var answered = vq.answers.length > vq.i;
    var picked = vq.answers[vq.i];
    var opts = q.opts.map(function (o, k) {
      var cls = "opt";
      if (answered) { if (k === q.correct) cls += " is-ok"; else if (k === picked) cls += " is-no"; }
      return '<button class="' + cls + '" data-action="vq-answer" data-k="' + k + '"' +
        (answered ? " disabled" : "") + '><span class="opt__k">' + "ABCD"[k] +
        "</span><span>" + esc(o) + "</span></button>";
    }).join("");
    return '<section class="card"><div class="card__head">' +
      '<a class="iconbtn" href="#/vocab" aria-label="رجوع">' + icon("back") + "</a>" +
      '<div><h2 class="card__title">اختبار الكلمات</h2><p class="card__sub">سؤال ' + (vq.i + 1) +
      " من " + vq.qs.length + "</p></div></div>" +
      '<p class="qtext">إيه معنى: <span style="color:var(--accent)">' + esc(q.w) + "</span>؟</p>" +
      '<div class="opts">' + opts + "</div>" +
      (answered ? '<div class="row" style="margin-top:14px"><button class="btn" data-action="vq-next">' +
        (vq.i + 1 < vq.qs.length ? "التالي" : "النتيجة") + "</button></div>" : "") +
      "</section>";
  }

  function reviewWord(w, good) {
    var v = st.vocab[w] || { reps: 0, ease: 2.5, interval: 0 };
    if (good) {
      v.reps += 1;
      v.interval = v.interval ? Math.round(v.interval * v.ease) : 1;
      if (v.interval > 60) v.interval = 60;
    } else {
      v.reps = 0;
      v.ease = Math.max(1.3, (v.ease || 2.5) - 0.2);
      v.interval = 1;
    }
    v.due = addDays(v.interval);
    st.vocab[w] = v;
    save();
  }

  /* ---------------- map ---------------- */
  function viewMap() {
    var nx = nextSection();
    var cards = STORIES.map(function (st) {
      var r = storyRead(st), t = st.sections.length, done = storyDone(st);
      var stations = st.sections.map(function (x) {
        var q = quizOf(st.id, x.n);
        var isNext = nx && nx.story.id === st.id && nx.s.n === x.n;
        var cls = isRead(st.id, x.n) ? "is-done" : (isNext ? "is-now" : "");
        var sub = isRead(st.id, x.n) ? "خلصته ✓" : (isNext ? "مستنيك دلوقتي" : "لسه");
        if (q) sub += " · اختبار " + q.score + "/" + q.total;
        return '<a class="station" href="#/read/' + st.id + "/" + x.n + '">' +
          '<span class="station__dot ' + cls + '"></span>' +
          '<span><span class="station__t">' + (t > 1 ? x.n + ". " : "") + esc(x.titleAr) + "</span><br>" +
          '<span class="station__s">' + sub + "</span></span></a>";
      }).join("");
      return '<div class="card" style="margin-top:14px">' +
        '<div class="card__head"><div><h2 class="card__title">' + esc(st.titleAr) + "</h2>" +
        '<p class="card__sub">' + st.level + " · " + r + " من " + t + " أقسام" + (done ? " · خلصتها ✓" : "") + "</p></div>" +
        '<div class="spacer"></div><span class="tag">' + Math.round((r / t) * 100) + "%</span></div>" +
        stations + "</div>";
    }).join("");
    var totalQuiz = 0, totalQ = 0;
    STORIES.forEach(function (st) {
      Object.keys(st.quiz || {}).length;
      st.sections.forEach(function (x) {
        var q = quizOf(st.id, x.n);
        if (q) { totalQuiz += q.score; totalQ += q.total; }
      });
    });
    return '<section class="card">' +
      '<div class="card__head"><div><h2 class="card__title">رحلتك في المكتبة</h2>' +
      '<p class="card__sub">' + STORIES.length + " قصص، " + totalSections() + " قسم. كل قسم بتخلصه بيقرّبك من شهادة القصة.</p></div>" +
      '<div class="spacer"></div>' + ring(pct(), "من المكتبة") + "</div>" +
      '<div class="stats" style="margin-bottom:6px">' +
        '<div class="stat"><b>' + readCount() + "/" + totalSections() + "</b><span>أقسام خلّصتها</span></div>" +
        '<div class="stat"><b>' + quizPassed() + "</b><span>اختبارات ناجحة</span></div>" +
        '<div class="stat"><b>' + (totalQ ? Math.round((totalQuiz / totalQ) * 100) + "%" : "—") + "</b><span>متوسط الاختبارات</span></div>" +
        '<div class="stat"><b>' + st.streak.days + "</b><span>يوم ورا يوم</span></div>" +
      "</div></section>" + cards;
  }

  /* ---------------- phonics ---------------- */
  function say(word) {
    try {
      if (!window.speechSynthesis) return false;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(word);
      u.lang = "en-US";
      u.rate = 0.85;
      var v = null;
      for (var i = 0; i < speechSynthesis.getVoices().length; i++) {
        var vv = speechSynthesis.getVoices()[i];
        if (/^en(-|_)/i.test(vv.lang)) { v = vv; break; }
      }
      if (v) u.voice = v;
      speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }

  function viewPhonics() {
    var P = D.phonics || { sounds: [] };
    var cards = P.sounds.map(function (s, i) {
      var words = s.words.map(function (w) {
        return '<button class="btn btn--ghost btn--sm" data-action="say" data-w="' + esc(w) + '">' +
          '<span dir="ltr" style="font-weight:800">' + esc(w) + "</span> " + icon("today") + "</button>";
      }).join(" ");
      var opts = s.drill.options.map(function (o, k) {
        return '<button class="opt" data-action="drill" data-i="' + i + '" data-k="' + k +
          '" style="margin-bottom:8px"><span class="opt__k">' + "ABCD"[k] + "</span><span dir=\"ltr\">" +
          esc(o) + "</span></button>";
      }).join("");
      return '<section class="card" style="margin-top:14px" data-drill="' + i + '">' +
        '<div class="card__head"><div><span class="eyebrow">' + esc(s.name) + "</span>" +
        '<h2 class="card__title" style="font-size:20px;margin-top:4px" dir="ltr">' + esc(s.sym) + "</h2></div></div>" +
        '<p style="font-size:14px;line-height:1.95;margin:0 0 12px">' + esc(s.how) + "</p>" +
        '<p class="tiny muted" style="margin:0 0 6px">اسمع الكلمات وكرّرها:</p>' +
        '<div class="row" style="margin-bottom:14px">' + words + "</div>" +
        '<p class="qtext" style="font-size:14px">' + esc(s.drill.q) + "</p>" +
        opts +
        '<div class="why" data-why="' + i + '" style="display:none"></div>' +
        "</section>";
    }).join("");
    return '<section class="card">' +
      '<span class="eyebrow">صوتيات</span>' +
      '<h2 class="card__title" style="font-size:19px;margin-top:6px">' + P.sounds.length +
      " صوت إنجليزي بيتعب المصريين</h2>" +
      '<p class="card__sub">' + esc(P.intro) + "</p></div>" +
      '<p class="tiny muted" style="margin:12px 0 0">الصوت بيتشغّل من المتصفح نفسه، مفيش أي تحميل ولا لينك بره الموقع.</p>' +
      "</section>" + cards;
  }

  /* ---------------- tests ---------------- */
  var exam = null, place = null;

  function viewTest() {
    var p = st.placement, e = st.exam;
    return '<section class="card">' +
        '<h2 class="card__title">نقيس إنت فين؟</h2>' +
        '<p class="card__sub">اختبار مستوى صغير يقولك تبدأ منين، وامتحان نهائي لما تخلص القصة. ' +
        "مفيش مؤقت، ومفيش حاجة بتتحسب عليك.</p>" +
        '<div class="grid2" style="margin-top:14px">' +
          '<div class="card card--flat" style="background:rgba(36,28,20,.05)">' +
            '<span class="eyebrow">اختبار المستوى</span>' +
            '<h3 class="card__title" style="margin-top:6px">12 سؤال من A1 لـ C1</h3>' +
            '<p class="tiny muted">قواعد ومفردات متدرجة. النتيجة بتقولك مستواك الحالي وأنهي قسم يبدأ منه.</p>' +
            (p ? '<div class="why" style="margin-top:10px">آخر نتيجة: <b>' + p.level + "</b> · " +
              p.score + "/" + p.total + " · " + arDate(p.date) + "</div>" : "") +
            '<div class="row" style="margin-top:12px"><a class="btn btn--sm" href="#/test/placement">' +
              (p ? "أعد الاختبار" : "ابدأ") + "</a></div>" +
          "</div>" +
          '<div class="card card--flat" style="background:rgba(36,28,20,.05)">' +
            '<span class="eyebrow">الامتحان النهائي</span>' +
            '<h3 class="card__title" style="margin-top:6px">20 سؤال · ٧٠٪ للنجاح</h3>' +
            '<p class="tiny muted">أسئلة على القصة كلها، من كل الأقسام. لو نجحت بيطلعلك شهادة باسمك.</p>' +
            (e ? '<div class="why" style="margin-top:10px">آخر نتيجة: <b>' + e.score + "/" + e.total +
              "</b> · " + (e.passed ? "ناجح ✓" : "لم ينجح") + " · " + arDate(e.date) + "</div>" : "") +
            '<div class="row" style="margin-top:12px"><a class="btn btn--sm" href="#/test/exam">' +
              (e ? "أعد الامتحان" : "ابدأ الامتحان") + "</a></div>" +
          "</div>" +
        "</div>" +
        '<p class="tiny muted" style="margin-top:14px">الامتحان بيسحب 20 سؤال عشوائي من بنك 40 سؤال ' +
        "على القصة، فكل مرة بيختلف. مفيش مؤقت ومفيش غش — الهدف تفهم، مش تعدّي.</p>" +
      "</section>";
  }

  function viewPlacement() {
    if (!place) {
      place = { qs: D.placement, i: 0, answers: [], done: false };
    }
    if (place.done) {
      var byLevel = {};
      place.qs.forEach(function (q, k) {
        byLevel[q.level] = byLevel[q.level] || { ok: 0, n: 0 };
        byLevel[q.level].n++;
        if (place.answers[k] === q.correct) byLevel[q.level].ok++;
      });
      var level = "A1";
      ["A1", "A2", "B1", "B2", "C1"].forEach(function (L) {
        var b = byLevel[L];
        if (b && b.ok / b.n >= 0.6) level = L;
      });
      var score = place.answers.filter(function (a, k) { return a === place.qs[k].correct; }).length;
      st.placement = { level: level, score: score, total: place.qs.length, date: dstr() };
      save();
      return '<section class="card"><div class="score"><div class="score__num">' + level +
        '</div><div class="score__of">' + score + " من " + place.qs.length + " صح</div></div>" +
        '<p class="tiny muted" style="text-align:center;margin:12px 0 18px">' +
        "مستواك التقديري " + level + ". القصة دي مكتوبة لمستوى B1، وفيها شرح عربي لكل كلمة صعبة، " +
        "فتبدأ من القسم الأول براحتك.</p>" +
        '<div class="row" style="justify-content:center">' +
        '<a class="btn" href="#/read/1">ابدأ القصة</a>' +
        '<button class="btn btn--ghost" data-action="place-reset">أعد الاختبار</button></div></section>';
    }
    var q = place.qs[place.i];
    var answered = place.answers.length > place.i;
    var picked = place.answers[place.i];
    var opts = q.options.map(function (o, k) {
      var cls = "opt";
      if (answered) { if (k === q.correct) cls += " is-ok"; else if (k === picked) cls += " is-no"; }
      return '<button class="' + cls + '" data-action="place-answer" data-k="' + k + '"' +
        (answered ? " disabled" : "") + '><span class="opt__k">' + "ABCD"[k] +
        "</span><span>" + esc(o) + "</span></button>";
    }).join("");
    return '<section class="card"><div class="card__head">' +
      '<a class="iconbtn" href="#/test" aria-label="رجوع">' + icon("back") + "</a>" +
      '<div><h2 class="card__title">اختبار المستوى</h2><p class="card__sub">سؤال ' + (place.i + 1) +
      " من " + place.qs.length + " · " + q.level + "</p></div></div>" +
      '<p class="qtext" dir="ltr" style="text-align:start">' + esc(q.q) + "</p>" +
      '<div class="opts">' + opts + "</div>" +
      (answered ? '<div class="row" style="margin-top:14px"><button class="btn" data-action="place-next">' +
        (place.i + 1 < place.qs.length ? "التالي" : "النتيجة") + "</button></div>" : "") +
      "</section>";
  }

  function viewExam() {
    if (!exam) {
      var pool = [];
      SEC.forEach(function (s) {
        s.questions.forEach(function (q) { pool.push({ q: q, n: s.n, t: s.titleAr }); });
      });
      exam = { qs: shuffle(pool).slice(0, 20), i: 0, answers: [], done: false };
    }
    if (exam.done) {
      var score = exam.answers.filter(function (a, k) { return a === exam.qs[k].q.correct; }).length;
      var total = exam.qs.length;
      var passed = score / total >= PASS;
      if (!st.exam || st.exam.score <= score) {
        st.exam = { score: score, total: total, passed: passed, date: dstr() };
        save();
      }
      return '<section class="card"><div class="cheer">' + icon(passed ? "cert" : "seed") + "</div>" +
        '<div class="score"><div class="score__num">' + score +
        '</div><div class="score__of">من ' + total + " · " + (passed ? "نجحت" : "٧٠٪ للنجاح") + "</div></div>" +
        '<p class="tiny muted" style="text-align:center;margin:12px 0 18px">' +
        (passed ? "خلصت القصة والامتحان. شهادتك جاهزة ومستنياك في صفحة الشهادات." :
          "قريب خالص. ارجع للأقسام اللي غلطت فيها وجرب تاني، مفيش أي مشكلة.") + "</p>" +
        reviewList(exam.qs.map(function (x) { return x.q; }), exam.answers) +
        '<div class="row" style="justify-content:center;margin-top:16px">' +
        (passed ? '<a class="btn btn--gold" href="#/certs">شوف الشهادة</a>' : "") +
        '<button class="btn btn--ghost" data-action="exam-reset">امتحان جديد</button>' +
        '<a class="btn btn--ghost" href="#/read">رجوع للقصة</a></div></section>';
    }
    var item = exam.qs[exam.i], q = item.q;
    var answered = exam.answers.length > exam.i;
    var picked = exam.answers[exam.i];
    var opts = q.options.map(function (o, k) {
      var cls = "opt";
      if (answered) { if (k === q.correct) cls += " is-ok"; else if (k === picked) cls += " is-no"; }
      return '<button class="' + cls + '" data-action="exam-answer" data-k="' + k + '"' +
        (answered ? " disabled" : "") + '><span class="opt__k">' + "ABCD"[k] +
        "</span><span>" + esc(o) + "</span></button>";
    }).join("");
    return '<section class="card"><div class="card__head">' +
      '<a class="iconbtn" href="#/test" aria-label="رجوع">' + icon("back") + "</a>" +
      '<div><h2 class="card__title">الامتحان النهائي</h2><p class="card__sub">سؤال ' + (exam.i + 1) +
      " من " + exam.qs.length + " · من قسم " + item.n + "</p></div></div>" +
      '<div class="qbar">' + exam.qs.map(function (_, k) {
        var cls = "qdot";
        if (k < exam.answers.length) cls += exam.answers[k] === exam.qs[k].q.correct ? " is-ok" : " is-no";
        else if (k === exam.i) cls += " is-on";
        return '<span class="' + cls + '"></span>';
      }).join("") + "</div>" +
      '<p class="qtext">' + esc(q.q) + "</p>" +
      '<div class="opts">' + opts + "</div>" +
      (answered ? '<div class="row" style="margin-top:14px"><button class="btn" data-action="exam-next">' +
        (exam.i + 1 < exam.qs.length ? "التالي" : "النتيجة") + "</button></div>" : "") +
      "</section>";
  }

  /* ---------------- certificates ---------------- */
  function viewCerts() {
    var done = STORIES.filter(storyDone);
    var cards = done.map(function (st) {
      var best = 0, tot = 0;
      st.sections.forEach(function (x) { var q = quizOf(st.id, x.n); if (q) { best += q.score; tot += q.total; } });
      return '<section class="cert" style="margin-top:14px">' +
        '<div class="cert__seal">AMER</div>' +
        '<div class="cert__t">شهادة إتمام قصة</div>' +
        '<div class="cert__name">' + esc(NAME) + "</div>" +
        '<p class="tiny muted" style="margin:2px 0 0">أتمّ قراءة واختبارات</p>' +
        '<h2 style="font-size:20px;margin:6px 0 0">' + esc(st.titleAr) + "</h2>" +
        '<p class="tiny muted" style="margin:0">' + esc(st.titleEn) + " — " + esc(st.authorAr || "") + "</p>" +
        '<div class="cert__line"></div>' +
        '<div class="cert__grid">' +
          "<div><b>" + best + "/" + tot + "</b>نتيجة الاختبارات</div>" +
          "<div><b>" + st.level + "</b>المستوى</div>" +
          "<div><b>" + arDate(dstr()) + "</b>التاريخ</div>" +
        "</div></section>";
    }).join("");

    var exam = st.exam;
    var examCard = exam && exam.passed
      ? '<section class="cert" style="margin-top:14px">' +
          '<div class="cert__seal">AMER</div>' +
          '<div class="cert__t">شهادة الامتحان النهائي</div>' +
          '<div class="cert__name">' + esc(NAME) + "</div>" +
          '<p class="tiny muted" style="margin:2px 0 0">نجح في امتحان</p>' +
          '<h2 style="font-size:20px;margin:6px 0 0">' + esc(D.story.titleAr) + "</h2>" +
          '<div class="cert__line"></div>' +
          '<div class="cert__grid"><div><b>' + exam.score + "/" + exam.total + "</b>النتيجة</div>" +
          "<div><b>" + D.story.level + "</b>المستوى</div>" +
          "<div><b>" + arDate(exam.date) + "</b>التاريخ</div></div></section>"
      : "";

    var empty = (!done.length && !examCard)
      ? '<div class="flash" style="margin-top:14px"><div class="flash__w">لسه مفيش شهادة… بس قربت</div>' +
        '<div class="flash__en">كل قصة تخلصها كل أقسامها واختباراتها بتطلعلك شهادة باسمها. ' +
        "أقصر قصة في المكتبة ١٠٠ كلمة، يعني أول شهادة قريبة.</div></div>"
      : "";

    return '<section class="card noprint"><div class="card__head"><div>' +
      '<h2 class="card__title">الشهادات</h2>' +
      '<p class="card__sub">شهادة لكل قصة تخلصها، وشهادة للامتحان النهائي. كلها باسمك وتقدر تطبعها.</p></div>' +
      '<div class="spacer"></div><button class="btn btn--sm" data-action="print">اطبع / حفظ PDF</button></div>' +
      '<p class="tiny muted" style="margin:10px 0 0">' + done.length + " من " + STORIES.length + " قصص خلصتها.</p>" +
      "</section>" + examCard + cards + empty;
  }

  function viewAbout() {
    return '<section class="card">' +
        '<span class="eyebrow">عن الموقع</span>' +
        '<h2 class="card__title" style="font-size:19px;margin-top:6px">AMER Language Academy</h2>' +
        '<p class="card__sub">منصة إنجليزي بالعربي، كلها في مكان واحد: خطة يومية، مكتبة قصص متدرجة، ' +
        "قاموس كلمات بمراجعة متباعدة، دروس نطق، خريطة تقدّم، اختبارات وشهادات. مفيش حسابات، ومفيش حاجة " +
        "بتطلع من جهازك.</p>" +
        '<div class="book" style="margin-top:16px">' +
          '<div class="book__cover"><img src="assets/amer.jpg" alt="' + esc(NAME) + '">' +
            '<div class="book__coverTxt"><span>AMER</span><b>' + esc(NAME) + "</b></div></div>" +
          "<div><h3 class=\"card__title\">الهوية</h3>" +
          '<p class="tiny muted">أسود، بوردو، وأبيض لؤلؤي — نفس الهوية اللي في باقي مشاريعي. ' +
          "الصورة شخصية، والاسم على الشهادة هو اسمي.</p>" +
          '<div class="meta"><span class="tag tag--accent">أسود</span><span class="tag">بوردو</span>' +
          '<span class="tag">أبيض لؤلؤي</span></div>' +
          '<p class="tiny muted">النصوص الإنجليزية من ملكية عامة: قصة شيرلوك هولمز من Project Gutenberg ' +
          "(eBook #108)، وقصص إيسوب من ملفك اللي رفعته، وكلها منسوخة زي ما هي من غير تغيير في كلماتها. " +
          "الشرح العربي والمفردات والأسئلة ودروس النطق والكود كله مكتوب من الصفر للمنصة دي.</p>" +
          '<p class="tiny muted">الشرح العربي، والأسئلة، والاختبارات، والكود كله مكتوبين من الصفر للموقع ده. ' +
          "مفيش أي كود أو محتوى منسوخ من أي موقع تاني.</p>" +
          '<p class="tiny muted">الموقع ثابت بالكامل: HTML و CSS و JavaScript بس. مفيش سيرفر، ولا قاعدة بيانات، ' +
          "ولا حسابات، ولا أي طلب شبكة بعد ما الصفحة تتحمّل. تقدّمك محفوظ في متصفحك.</p>" +
          "</div></div>" +
        '<div class="row" style="margin-top:16px"><a class="btn btn--ghost btn--sm" href="#/">رجوع</a></div>' +
      "</section>";
  }

  /* ---------------- render ---------------- */
  function render() {
    renderShell();
    var h = (location.hash || "#/").replace(/^#/, "");
    var parts = h.split("/").filter(Boolean);
    var html = "";
    if (!parts.length) html = viewHome();
    else if (parts[0] === "read") {
      if (parts[1] && parts[2]) html = viewReader(parts[1], parseInt(parts[2], 10));
      else if (parts[1] && /^[0-9]+$/.test(parts[1])) html = viewReader("abbey-grange", parseInt(parts[1], 10));
      else html = viewLibrary();
    }
    else if (parts[0] === "quiz") {
      var qsid = parts[1] && !/^[0-9]+$/.test(parts[1]) ? parts[1] : "abbey-grange";
      var qn = parts[2] ? parseInt(parts[2], 10) : (parts[1] && /^[0-9]+$/.test(parts[1]) ? parseInt(parts[1], 10) : 1);
      html = viewQuiz(qsid, qn);
    }
    else if (parts[0] === "vocab") html = parts[1] === "quiz" ? viewVocabQuiz() : viewVocab();
    else if (parts[0] === "map") html = viewMap();
    else if (parts[0] === "phonics") html = viewPhonics();
    else if (parts[0] === "test") {
      if (parts[1] === "placement") html = viewPlacement();
      else if (parts[1] === "exam") html = viewExam();
      else html = viewTest();
    } else if (parts[0] === "certs") html = viewCerts();
    else if (parts[0] === "about") html = viewAbout();
    else html = viewHome();
    el("view").innerHTML = html;
    window.scrollTo(0, 0);
  }

  /* ---------------- events ---------------- */
  document.addEventListener("click", function (ev) {
    var gl = ev.target.closest(".gl");
    if (gl) {
      var g = null, wi = gl.getAttribute("data-w");
      if (wi) {
        for (var zi = 0; zi < GLOSS.length; zi++) if (GLOSS[zi].w === wi) { g = GLOSS[zi]; break; }
      } else {
        g = GLOSS[parseInt(gl.getAttribute("data-i"), 10)];
      }
      if (g) openSheet(g);
      return;
    }
    var btn = ev.target.closest("[data-action]");
    if (!btn) return;
    var a = btn.getAttribute("data-action");

    if (a === "theme") {
      st.theme = st.theme === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", st.theme);
      save(); render(); return;
    }
    if (a === "mark-read") {
      var mn = parseInt(btn.getAttribute("data-n"), 10);
      var msid = btn.getAttribute("data-sid") || "abbey-grange";
      var mst = story(msid);
      var first = !isRead(msid, mn);
      st.read[msid] = st.read[msid] || {};
      st.read[msid][mn] = true;
      save(); render();
      if (first) {
        var left = mst.sections.length - storyRead(mst);
        toast(left ? "خلصت قسم من «" + mst.titleAr + "»، فاضل " + left + " وتبقى خلّصتها" :
                     "خلّصت «" + mst.titleAr + "» كلها. جاهز لشهادتها؟", "spark");
      }
      return;
    }
    if (a === "fs") {
      var dd = parseInt(btn.getAttribute("data-d"), 10);
      st.font = Math.min(23, Math.max(15, (st.font || 18) + dd));
      save();
      document.documentElement.style.setProperty("--read-size", st.font + "px");
      return;
    }
    if (a === "answer") {
      if (quiz.answers.length > quiz.i) return;
      quiz.answers.push(parseInt(btn.getAttribute("data-k"), 10));
      render(); return;
    }
    if (a === "qnext") {
      if (quiz.i + 1 < quiz.qs.length) { quiz.i++; render(); return; }
      quiz.done = true;
      var qs = quiz.answers.filter(function (x, k) { return x === quiz.qs[k].correct; }).length;
      render();
      if (qs / quiz.qs.length >= PASS) toast("نجحت في أسئلة «" + story(quiz.sid).titleAr + "». شغل حلو", "spark");
      return;
    }
    if (a === "retry") {
      startQuiz(btn.getAttribute("data-sid") || "abbey-grange", parseInt(btn.getAttribute("data-n"), 10));
      return;
    }
    if (a === "say") {
      say(btn.getAttribute("data-w"));
      return;
    }
    if (a === "drill") {
      var di = btn.getAttribute("data-i"), dk = parseInt(btn.getAttribute("data-k"), 10);
      var sd = (D.phonics.sounds[parseInt(di, 10)] || {}).drill;
      var box = document.querySelector('[data-drill="' + di + '"]');
      if (!sd || !box) return;
      var opts2 = box.querySelectorAll('[data-action="drill"]');
      for (var oi = 0; oi < opts2.length; oi++) {
        opts2[oi].disabled = true;
        var kk = parseInt(opts2[oi].getAttribute("data-k"), 10);
        if (kk === sd.correct) opts2[oi].classList.add("is-ok");
        else if (kk === dk) opts2[oi].classList.add("is-no");
      }
      var why = box.querySelector('[data-why="' + di + '"]');
      why.style.display = "block";
      why.innerHTML = "<b>" + (dk === sd.correct ? "صح 👏" : "قريب 🙂") + "</b> " + esc(sd.why);
      if (dk === sd.correct) toast("صوت جديد اتقنته", "spark");
      return;
    }
    if (a === "reveal") {
      var far = el("flash-ar"); if (far) far.style.display = "block"; return;
    }
    if (a === "know" || a === "again") {
      reviewWord(btn.getAttribute("data-w"), a === "know");
      render(); return;
    }
    if (a === "vq-answer") {
      if (vq.answers.length > vq.i) return;
      vq.answers.push(parseInt(btn.getAttribute("data-k"), 10));
      render(); return;
    }
    if (a === "vq-next") {
      if (vq.i + 1 < vq.qs.length) { vq.i++; render(); } else { vq.done = true; render(); }
      return;
    }
    if (a === "vq-reset") { vq = null; render(); return; }
    if (a === "place-answer") {
      if (place.answers.length > place.i) return;
      place.answers.push(parseInt(btn.getAttribute("data-k"), 10));
      render(); return;
    }
    if (a === "place-next") {
      if (place.i + 1 < place.qs.length) { place.i++; render(); } else { place.done = true; render(); }
      return;
    }
    if (a === "place-reset") { place = null; render(); return; }
    if (a === "exam-answer") {
      if (exam.answers.length > exam.i) return;
      exam.answers.push(parseInt(btn.getAttribute("data-k"), 10));
      render(); return;
    }
    if (a === "exam-next") {
      if (exam.i + 1 < exam.qs.length) { exam.i++; render(); return; }
      exam.done = true;
      var es = exam.answers.filter(function (x, k) { return x === exam.qs[k].q.correct; }).length;
      render();
      if (es / exam.qs.length >= PASS) toast("نجحت في الامتحان! شهادتك جاهزة", "cert");
      return;
    }
    if (a === "exam-reset") { exam = null; render(); return; }
    if (a === "print") { window.print(); return; }
  });

  function openSheet(g) {
    var sh = el("sheet");
    sh.innerHTML = '<button class="sheet__close" aria-label="إغلاق">×</button>' +
      '<p class="sheet__w" dir="ltr" style="text-align:start">' + esc(g.w) + "</p>" +
      '<p class="sheet__ar">' + esc(g.ar) + "</p>" +
      '<p class="sheet__en" dir="ltr" style="text-align:start">' + esc(g.en) + "</p>";
    sh.classList.add("is-open");
    sh.querySelector(".sheet__close").onclick = function () { sh.classList.remove("is-open"); };
  }

  function updateReadBar() {
    var fill = document.getElementById("rbarfill");
    var prose = document.getElementById("prose");
    if (!fill || !prose) return;
    var r = prose.getBoundingClientRect();
    var span = Math.max(1, r.height - window.innerHeight * 0.55);
    var done = (-r.top + window.innerHeight * 0.30) / span;
    fill.style.width = Math.max(0, Math.min(1, done)) * 100 + "%";
  }
  window.addEventListener("scroll", updateReadBar, { passive: true });
  window.addEventListener("hashchange", function () { render(); updateReadBar(); });
  var _render = render;
  render = function () { _render(); updateReadBar(); };
  document.documentElement.setAttribute("data-theme", st.theme);
  document.documentElement.style.setProperty("--read-size", (st.font || 18) + "px");
  render();
})();
