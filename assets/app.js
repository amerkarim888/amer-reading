/* AMER Reading — app logic. Vanilla JS, no build step, no network calls. */
(function () {
  "use strict";

  var D = window.DATA;
  var SEC = D.sections;
  var GLOSS = D.glossary;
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
      moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z"/>'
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

  /* ---------------- progress maths ---------------- */
  function readCount() { return Object.keys(st.read).filter(function (k) { return st.read[k]; }).length; }
  function quizPassed() {
    return Object.keys(st.quiz).filter(function (k) { return st.quiz[k] && st.quiz[k].passed; }).length;
  }
  function pct() { return Math.round((readCount() / SEC.length) * 100); }
  function nextSection() {
    for (var i = 0; i < SEC.length; i++) if (!st.read[SEC[i].n]) return SEC[i];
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

  /* ---------------- shell ---------------- */
  function renderShell() {
    el("topbar").innerHTML =
      '<div class="topbar__in">' +
        '<a class="brand" href="#/">' +
          '<span class="brand__mark">A</span>' +
          '<span class="brand__txt"><span class="brand__name">AMER Reading</span>' +
          '<span class="brand__sub">قراءة واختبارات إنجليزي</span></span>' +
        "</a>" +
        '<span class="chip chip--gold">' + icon("check") + st.streak.days + " يوم</span>" +
        '<span class="chip chip--level">' + D.story.level + "</span>" +
        '<button class="iconbtn" data-action="theme" aria-label="تبديل المظهر">' +
          icon(st.theme === "dark" ? "sun" : "moon") + "</button>" +
      "</div>";

    var h = location.hash || "#/";
    el("rail").innerHTML = NAV.map(function (n) {
      var on = n[0] === "#/" ? (h === "#/" || h === "") : h.indexOf(n[0]) === 0;
      return '<a class="rail__item' + (on ? " is-on" : "") + '" href="' + n[0] + '">' +
        icon(n[2]) + "<span>" + n[1] + "</span></a>";
    }).join("") +
      '<div class="rail__sep"></div><div class="rail__foot">' +
      esc(D.story.authorAr) + " · " + D.story.level + "</div>";

    el("foot").innerHTML =
      '<span>AMER Reading — نسخة عربية لقراءة القصص الإنجليزية بالشرح والاختبارات.</span>' +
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
          "<h1>" + esc(D.story.titleAr) + "</h1>" +
          "<p>" + esc(D.story.authorAr) + " · مستوى " + D.story.level +
          " · " + SEC.length + " أقسام · " + D.totalWords.toLocaleString("en") +
          " كلمة إنجليزي أصلية، مع شرح كل كلمة صعبة بالعربي واختبارات على كل قسم.</p>" +
          '<div class="row" style="margin-top:14px">' +
            '<a class="btn" href="' + (nx ? "#/read/" + nx.n : "#/read") + '">' +
              (nx ? "كمّل من القسم " + nx.n : "راجع الأقسام") + "</a>" +
            '<a class="btn btn--ghost" href="#/test">اختبر مستواك</a>' +
          "</div>" +
        "</div>" +
        '<img class="hero__photo" src="assets/amer.jpg" alt="' + esc(NAME) + '">' +
        '<span class="hero__badge">هوية AMER</span>' +
      "</section>";

    var plan =
      '<section class="card" style="margin-top:14px">' +
        '<div class="card__head"><div><h2 class="card__title">خطة اليوم</h2>' +
        '<p class="card__sub">الطريق ما بيمشيش لوحده — خطوة كل يوم.</p></div>' +
        '<div class="spacer"></div>' + ring(pct(), "من القصة") + "</div>" +
        '<div class="plan">' +
          planItem("read", nx ? "اقرأ القسم " + nx.n + ": " + nx.titleAr : "القصة كلها مقروءة",
                   nx ? nx.words + " كلمة · " + nx.minutes + " دقائق" : "تقدر تعيد أي قسم في أي وقت",
                   nx ? "#/read/" + nx.n : "#/read", !!st.read[nx ? nx.n : 1]) +
          planItem("vocab", due ? "راجع " + due + " كلمة مستحقة" : "مفيش كلمات مستحقة النهاردة",
                   due ? "مراجعة متباعدة على 101 كلمة من القصة" : "كل الكلمات محفوظة مؤقتاً",
                   "#/vocab", due === 0) +
          planItem("test", nx && !st.quiz[nx.n] ? "اختبر نفسك في القسم " + nx.n : "الامتحان النهائي",
                   "٧٠٪ للنجاح · " + qPass + " من " + SEC.length + " أقسام ناجحة",
                   nx && !st.quiz[nx.n] ? "#/quiz/" + nx.n : "#/test", false) +
        "</div>" +
      "</section>";

    var stats =
      '<section class="card" style="margin-top:14px">' +
        '<h2 class="card__title">تقدّمك</h2>' +
        '<div class="stats" style="margin-top:12px">' +
          '<div class="stat"><b>' + readCount() + "/" + SEC.length + "</b><span>أقسام مقروءة</span></div>" +
          '<div class="stat"><b>' + qPass + "</b><span>اختبارات ناجحة</span></div>" +
          '<div class="stat"><b>' + knownWords() + "</b><span>كلمات اتحفظت</span></div>" +
          '<div class="stat"><b>' + (st.exam ? st.exam.score + "/" + st.exam.total : "—") +
          "</b><span>الامتحان النهائي</span></div>" +
        "</div>" +
        '<p class="tiny muted" style="margin:12px 0 0">التقدّم محفوظ في المتصفح بتاعك على الجهاز ده. ' +
        "مفيش حساب ولا سيرفر، ومفيش حاجة بتطلع من جهازك.</p>" +
      "</section>";

    return hero + plan + stats;
  }

  function planItem(kind, title, sub, href, done) {
    return '<a class="plan__item" href="' + href + '">' +
      '<span class="plan__num' + (done ? " is-done" : "") + '">' + (done ? icon("check") : icon(kind)) + "</span>" +
      '<span><span class="plan__t">' + esc(title) + '</span><br><span class="plan__s">' + esc(sub) + "</span></span>" +
      '<span class="chap__go" style="margin-inline-start:auto">افتح</span></a>';
  }

  function viewLibrary() {
    var cover =
      '<section class="card">' +
        '<div class="book">' +
          '<div class="book__cover"><img src="assets/amer.jpg" alt="غلاف">' +
            '<div class="book__coverTxt"><span>' + D.story.level + " · " + D.story.year + "</span>" +
            "<b>" + esc(D.story.titleAr) + "</b></div>" +
          "</div>" +
          "<div>" +
            '<span class="eyebrow">مكتبة القراءة</span>' +
            '<h2 class="card__title" style="font-size:19px;margin-top:6px">' + esc(D.story.title) + "</h2>" +
            '<p class="card__sub">' + esc(D.story.titleAr) + " — " + esc(D.story.authorAr) +
            " · من مجموعة " + esc(D.story.collection) + " (" + D.story.year + ")</p>" +
            '<div class="meta"><span class="tag tag--accent">' + D.story.level + "</span>" +
              '<span class="tag">' + SEC.length + " أقسام</span>" +
              '<span class="tag">' + D.totalWords.toLocaleString("en") + " كلمة</span>" +
              '<span class="tag">101 كلمة مشروحة</span>' +
              '<span class="tag tag--ok">' + readCount() + " مقروء</span></div>" +
            '<p class="tiny muted">قصة تحقيق كاملة لشيرلوك هولمز: جريمة في بيت كبير، وست بتقول إن تلات حرامية ' +
            "دخلوا وقتلوا جوزها. هولمز مش مقتنع. النص الإنجليزي زي ما كتبه كونان دويل بالظبط، ومعاه شرح " +
            "عربي لكل كلمة صعبة واختبار على كل قسم.</p>" +
            '<div class="row" style="margin-top:12px">' +
              '<a class="btn" href="#/read/1">ابدأ من القسم 1</a>' +
              '<a class="btn btn--ghost" href="#/test">اختبار المستوى</a>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</section>";

    var list = SEC.map(function (s) {
      var q = st.quiz[s.n];
      var done = !!st.read[s.n];
      var sub = s.words + " كلمة · " + s.minutes + " دقائق";
      if (q) sub += " · اختبار: " + q.score + "/" + q.total + (q.passed ? " ✓" : " ✗");
      return '<a class="chap" href="#/read/' + s.n + '">' +
        '<span class="chap__n' + (done ? " is-done" : "") + '">' + (done ? icon("check") : s.n) + "</span>" +
        '<span><span class="chap__t">' + s.n + ". " + esc(s.titleAr) + "</span><br>" +
        '<span class="chap__s">' + esc(s.titleEn) + " · " + sub + "</span></span>" +
        '<span class="chap__go">' + (q ? (q.passed ? "ناجح" : "أعد الاختبار") : "اقرأ") + "</span></a>";
    }).join("");

    return cover + '<section class="card" style="margin-top:14px"><div class="card__head">' +
      '<h2 class="card__title">الفصول</h2><div class="spacer"></div>' +
      '<span class="tag">' + readCount() + "/" + SEC.length + "</span></div>" + list +
      '<div class="row" style="margin-top:14px"><a class="btn btn--gold" href="#/test/exam">الامتحان النهائي (20 سؤال)</a></div>' +
      "</section>";
  }

  function viewReader(n) {
    var s = SEC.filter(function (x) { return x.n === n; })[0];
    if (!s) return viewLibrary();
    var body = s.paras.map(function (p) { return "<p>" + p + "</p>"; }).join("");
    var prev = n > 1 ? "#/read/" + (n - 1) : "#/read";
    var next = n < SEC.length ? "#/read/" + (n + 1) : "#/test/exam";
    return '<section class="card reader">' +
        '<div class="reader__top">' +
          '<a class="iconbtn" href="#/read" aria-label="رجوع">' + icon("back") + "</a>" +
          '<div><span class="eyebrow">القسم ' + n + " من " + SEC.length + "</span>" +
          '<h1>' + esc(s.titleAr) + "</h1>" +
          '<p class="reader__ar">' + esc(s.titleEn) + " · " + s.words + " كلمة · " + s.minutes + " دقائق</p></div>" +
          '<span class="spacer"></span>' +
          (st.read[n] ? '<span class="tag tag--ok">مقروء ✓</span>' : "") +
        "</div>" +
        '<div class="summary"><b>الشرح بالعربي</b><p>' + esc(s.summaryAr) + "</p></div>" +
        '<div class="prose" id="prose">' + body + "</div>" +
        '<p class="tiny muted" style="margin-top:10px">الكلمات اللي تحتها خط متقطع مضغوطة: دوس عليها يطلعلك معناها بالعربي.</p>' +
        '<div class="readfoot">' +
          '<a class="btn btn--ghost btn--sm" href="' + prev + '">السابق</a>' +
          '<button class="btn btn--sm" data-action="mark-read" data-n="' + n + '">' +
            (st.read[n] ? "مقروء ✓" : "خلّصت القراءة") + "</button>" +
          '<a class="btn btn--sm" href="#/quiz/' + n + '">اختبر نفسك</a>' +
          '<span class="spacer"></span>' +
          '<a class="btn btn--ghost btn--sm" href="' + next + '">' +
            (n < SEC.length ? "التالي" : "الامتحان") + "</a>" +
        "</div>" +
      "</section>";
  }

  /* ---------------- quiz engine ---------------- */
  var quiz = null;

  function startQuiz(n) {
    var s = SEC.filter(function (x) { return x.n === n; })[0];
    quiz = { n: n, qs: s.questions, i: 0, answers: [], done: false, title: s.titleAr };
    render();
  }

  function viewQuiz(n) {
    if (!quiz || quiz.n !== n) {
      var st0 = SEC.filter(function (x) { return x.n === n; })[0];
      quiz = { n: n, qs: st0.questions, i: 0, answers: [], done: false, title: st0.titleAr };
    }
    var s = SEC.filter(function (x) { return x.n === n; })[0];
    if (quiz.done) return quizResult(s);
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
      '<div class="card__head"><a class="iconbtn" href="#/read/' + n + '" aria-label="رجوع">' + icon("back") + "</a>" +
      '<div><h2 class="card__title">اختبار: ' + esc(s.titleAr) + "</h2>" +
      '<p class="card__sub">سؤال ' + (quiz.i + 1) + " من " + quiz.qs.length + " · ٧٠٪ للنجاح</p></div></div>" +
      '<div class="qbar">' + dots + "</div>" +
      '<p class="qtext">' + esc(q.q) + "</p>" +
      '<div class="opts">' + opts + "</div>" +
      (answered ? '<div class="why"><b>' + (picked === q.correct ? "صح ✓" : "مش صح") + "</b> — " +
        esc(q.why) + "</div>" +
        '<div class="row" style="margin-top:14px"><button class="btn" data-action="qnext">' +
        (quiz.i + 1 < quiz.qs.length ? "السؤال التالي" : "النتيجة") + "</button></div>" : "") +
      "</section>";
  }

  function quizResult(s) {
    var score = quiz.answers.filter(function (a, k) { return a === quiz.qs[k].correct; }).length;
    var total = quiz.qs.length;
    var passed = score / total >= PASS;
    if (!st.quiz[s.n] || st.quiz[s.n].score < score) {
      st.quiz[s.n] = { score: score, total: total, passed: passed, date: dstr() };
      save();
    }
    var nextN = s.n < SEC.length ? s.n + 1 : null;
    return '<section class="card">' +
      '<div class="score"><div class="score__num">' + score + "</div>" +
      '<div class="score__of">من ' + total + " · " + (passed ? "ناجح ✓" : "محتاج ٧٠٪") + "</div></div>" +
      '<p class="tiny muted" style="text-align:center;margin:10px 0 18px">' +
        (passed ? "تمام. القسم ده خلص." : "راجع القسم تاني وجرب من جديد — مفيش عقاب.") + "</p>" +
      '<div class="row" style="justify-content:center">' +
        '<a class="btn btn--ghost" href="#/read/' + s.n + '">راجع القسم</a>' +
        '<button class="btn" data-action="retry" data-n="' + s.n + '">أعد الاختبار</button>' +
        (nextN ? '<a class="btn btn--gold" href="#/read/' + nextN + '">القسم التالي</a>' :
          '<a class="btn btn--gold" href="#/test/exam">الامتحان النهائي</a>') +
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
          '<span class="eyebrow">كلمة ' + (knownWords() + 1) + " من " + GLOSS.length + "</span>" +
          '<div class="flash__w">' + esc(g.w) + "</div>" +
          '<div class="flash__en">' + esc(g.en) + "</div>" +
          '<div id="flash-ar" style="display:none" class="flash__ar">' + esc(g.ar) + "</div>" +
        "</div>" +
        '<div class="row" style="margin-top:12px">' +
          '<button class="btn btn--ghost" data-action="reveal">اعرض المعنى</button>' +
          '<button class="btn" data-action="know" data-w="' + esc(g.w) + '">أعرفها</button>' +
          '<button class="btn btn--ghost" data-action="again" data-w="' + esc(g.w) + '">مش متأكد</button>' +
          '<span class="spacer"></span><span class="tag">' + due.length + " مستحقة</span>" +
        "</div>";
    } else {
      card = '<div class="flash"><div class="flash__w">خلصت المراجعة ✓</div>' +
        '<div class="flash__en">كل الكلمات اللي مستحقة النهاردة اتراجعت. الكلمات بترجع لوحدها ' +
        "في اليوم اللي المفروض ترجع فيه.</div></div>";
    }
    return '<section class="card">' +
        '<div class="card__head"><div><h2 class="card__title">المفردات</h2>' +
        '<p class="card__sub">101 كلمة من القصة، كل واحدة ليها معنى بالعربي وجملة إنجليزية بسيطة.</p></div>' +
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
    var stations = SEC.map(function (s) {
      var done = !!st.read[s.n];
      var q = st.quiz[s.n];
      var cls = done ? "is-done" : (nx && nx.n === s.n ? "is-now" : "");
      var sub = done ? "مقروء" : (nx && nx.n === s.n ? "بتقرأه دلوقتي" : "لسه");
      if (q) sub += " · اختبار " + q.score + "/" + q.total;
      return '<a class="station" href="#/read/' + s.n + '">' +
        '<span class="station__dot ' + cls + '"></span>' +
        '<span><span class="station__t">' + s.n + ". " + esc(s.titleAr) + "</span><br>" +
        '<span class="station__s">' + sub + "</span></span></a>";
    }).join("");
    var totalQuiz = Object.keys(st.quiz).reduce(function (a, k) { return a + st.quiz[k].score; }, 0);
    var totalQ = Object.keys(st.quiz).reduce(function (a, k) { return a + st.quiz[k].total; }, 0);
    return '<section class="card">' +
      '<div class="card__head"><div><h2 class="card__title">خريطة التقدّم</h2>' +
      '<p class="card__sub">' + SEC.length + " محطة من أول القصة لآخرها.</p></div>" +
      '<div class="spacer"></div>' + ring(pct(), "من القصة") + "</div>" +
      '<div class="stats" style="margin-bottom:14px">' +
        '<div class="stat"><b>' + readCount() + "</b><span>أقسام مقروءة</span></div>" +
        '<div class="stat"><b>' + quizPassed() + "</b><span>اختبارات ناجحة</span></div>" +
        '<div class="stat"><b>' + (totalQ ? Math.round((totalQuiz / totalQ) * 100) + "%" : "—") + "</b><span>متوسط الاختبارات</span></div>" +
        '<div class="stat"><b>' + st.streak.days + "</b><span>يوم متتابع</span></div>" +
      "</div>" + stations +
      (st.exam ? '<div class="why" style="margin-top:14px"><b>الامتحان النهائي:</b> ' +
        st.exam.score + " من " + st.exam.total + " · " + (st.exam.passed ? "ناجح ✓" : "لسه محتاج تجربة") +
        " · " + arDate(st.exam.date) + "</div>" : "") +
      "</section>";
  }

  /* ---------------- tests ---------------- */
  var exam = null, place = null;

  function viewTest() {
    var p = st.placement, e = st.exam;
    return '<section class="card">' +
        '<h2 class="card__title">الاختبارات</h2>' +
        '<p class="card__sub">اختبار مستوى قصير يقولك تبدأ منين، وامتحان نهائي على القصة كلها.</p>' +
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
      return '<section class="card"><div class="score"><div class="score__num">' + score +
        '</div><div class="score__of">من ' + total + " · " + (passed ? "ناجح ✓" : "٧٠٪ للنجاح") + "</div></div>" +
        '<p class="tiny muted" style="text-align:center;margin:12px 0 18px">' +
        (passed ? "خلصت القصة والامتحان. شهادتك جاهزة في صفحة الشهادات." :
          "قريب. راجع الأقسام اللي غلطت فيها وجرب تاني.") + "</p>" +
        '<div class="row" style="justify-content:center">' +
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
    var e = st.exam;
    if (!e || !e.passed) {
      return '<section class="card"><h2 class="card__title">الشهادات</h2>' +
        '<p class="card__sub">الشهادة بتطلع لما تنجح في الامتحان النهائي بنتيجة ٧٠٪ أو أكتر.</p>' +
        '<div class="flash" style="margin-top:14px"><div class="flash__w">لسه مفيش شهادة</div>' +
        '<div class="flash__en">الامتحان 20 سؤال على القصة كلها. لما تنجح، الشهادة بتطلع باسمك ' +
        "وتقدر تطبعها أو تحتفظ بيها.</div></div>" +
        '<div class="row" style="margin-top:14px"><a class="btn" href="#/test/exam">ابدأ الامتحان</a></div>' +
        "</section>";
    }
    return '<section class="card noprint"><div class="card__head"><div>' +
      '<h2 class="card__title">شهادتك</h2>' +
      '<p class="card__sub">صادرة بعد النجاح في الامتحان النهائي.</p></div>' +
      '<div class="spacer"></div><button class="btn btn--sm" data-action="print">اطبع / حفظ PDF</button></div></section>' +
      '<section class="cert" style="margin-top:14px">' +
        '<div class="cert__seal">AMER</div>' +
        '<div class="cert__t">شهادة إتمام قراءة</div>' +
        '<div class="cert__name">' + esc(NAME) + "</div>" +
        '<p class="tiny muted" style="margin:2px 0 0">أتمّ قراءة القصة القصيرة</p>' +
        '<h2 style="font-size:20px;margin:6px 0 0">' + esc(D.story.titleAr) + "</h2>" +
        '<p class="tiny muted" style="margin:0">' + esc(D.story.title) + " — " + esc(D.story.authorAr) + "</p>" +
        '<div class="cert__line"></div>' +
        '<div class="cert__grid">' +
          "<div><b>" + e.score + "/" + e.total + "</b>نتيجة الامتحان</div>" +
          "<div><b>" + D.story.level + "</b>مستوى النص</div>" +
          "<div><b>" + arDate(e.date) + "</b>التاريخ</div>" +
        "</div>" +
        '<div class="cert__line"></div>' +
        '<p class="tiny muted" style="margin:0">AMER Reading · قراءة واختبارات إنجليزي بالعربي</p>' +
      "</section>";
  }

  function viewAbout() {
    return '<section class="card">' +
        '<span class="eyebrow">عن الموقع</span>' +
        '<h2 class="card__title" style="font-size:19px;margin-top:6px">AMER Reading</h2>' +
        '<p class="card__sub">موقع قراءة إنجليزي بالعربي، معمول على نفس شكل وترتيب المواقع اللي بتعلّم ' +
        "القراءة بالإنجليزي: مسار يومي، مكتبة، مفردات بمراجعة متباعدة، خريطة تقدّم، اختبارات وشهادات.</p>" +
        '<div class="book" style="margin-top:16px">' +
          '<div class="book__cover"><img src="assets/amer.jpg" alt="' + esc(NAME) + '">' +
            '<div class="book__coverTxt"><span>AMER</span><b>' + esc(NAME) + "</b></div></div>" +
          "<div><h3 class=\"card__title\">الهوية</h3>" +
          '<p class="tiny muted">أسود، بوردو، وأبيض لؤلؤي — نفس الهوية اللي في باقي مشاريعي. ' +
          "الصورة شخصية، والاسم على الشهادة هو اسمي.</p>" +
          '<div class="meta"><span class="tag tag--accent">أسود</span><span class="tag">بوردو</span>' +
          '<span class="tag">أبيض لؤلؤي</span></div>' +
          '<p class="tiny muted">النص الإنجليزي للقصة من Project Gutenberg (eBook #108) — ملكية عامة، ' +
          "لأن كونان دويل مات سنة 1930 وحقوق أعماله انتهت. النص منسوخ زي ما هو، من غير أي تغيير في كلماته.</p>" +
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
    else if (parts[0] === "read") html = parts[1] ? viewReader(parseInt(parts[1], 10)) : viewLibrary();
    else if (parts[0] === "quiz") html = viewQuiz(parseInt(parts[1], 10) || 1);
    else if (parts[0] === "vocab") html = parts[1] === "quiz" ? viewVocabQuiz() : viewVocab();
    else if (parts[0] === "map") html = viewMap();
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
      var g = GLOSS[parseInt(gl.getAttribute("data-i"), 10)];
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
      st.read[parseInt(btn.getAttribute("data-n"), 10)] = true;
      save(); render(); return;
    }
    if (a === "answer") {
      if (quiz.answers.length > quiz.i) return;
      quiz.answers.push(parseInt(btn.getAttribute("data-k"), 10));
      render(); return;
    }
    if (a === "qnext") {
      if (quiz.i + 1 < quiz.qs.length) { quiz.i++; render(); }
      else { quiz.done = true; render(); }
      return;
    }
    if (a === "retry") { startQuiz(parseInt(btn.getAttribute("data-n"), 10)); return; }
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
      if (exam.i + 1 < exam.qs.length) { exam.i++; render(); } else { exam.done = true; render(); }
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

  window.addEventListener("hashchange", render);
  document.documentElement.setAttribute("data-theme", st.theme);
  render();
})();
