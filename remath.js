/* CCC Team Portal, Real estate math: the screens. Owner only (Cristy, December 31, 2026).
 * Lazily loaded after remath_gen.js (the questions) and remath_lessons.js (the words), with remath.css.
 *
 * It asks the backend nothing and writes nothing to it. Progress (lessons done, best scores, the
 * last answers in each topic) is kept on this phone only, under ccc.remath:<person id>.
 *
 * One route, #/remath, and five views inside it: home, a lesson, a test, a score, and the formula
 * sheet, which opens over any of them. Each step in adds one history entry, so the phone's own
 * back button goes one step back and never out of the app.
 */
(function (root) {
  "use strict";

  var doc = root.document, G = root.CCCReMathGen, L = root.CCCReMathLessons;
  var P = null, V = null, S = null, route = "", wired = false;
  var SVGNS = "http://www.w3.org/2000/svg";

  /* copy:start  Everything she reads that is not a lesson or a question. tests/remath_copy.test.js reads this block. */
  var T = {
    title: "Real estate math",
    sub: "Lessons, practice tests and a formula sheet for your Florida real estate exam. Only you can see this page.",
    formulas: "Formula sheet",
    formulasSub: "Everything in one place. Open it any time, even in the middle of a test.",
    formulasShort: "Formulas",
    close: "Close",
    lessons: "Lessons",
    lessonsSub: "Go in order. Each one is short and ends with a few practice questions.",
    lessonN: "Lesson {n} of {of}",
    done: "Done",
    start: "Start lesson {n}",
    startFirst: "Start with lesson 1",
    allDone: "All nine lessons are done. Take the mixed test.",
    ringLessons: "{n} of {of} lessons done",
    nextUp: "Next up",
    practice: "Practice tests",
    practiceSub: "New numbers every time, so a test never repeats.",
    drill: "Percent drills",
    drillSub: "No limit. Keep going until percents feel easy.",
    drillStat: "{r} right out of {n} so far. Best streak {s}.",
    mixed: "Mixed test",
    mixedSub: "25 questions from all nine topics, mixed up like the real exam.",
    quick: "Quick quiz by topic",
    quickSub: "10 questions on one topic. Tap a topic to start.",
    best: "Best {r} of {n}",
    noBest: "Not tried yet",
    weak: "Work on these",
    weakSub: "Going by your last answers, these topics need the most practice.",
    weakRow: "{r} of your last {n} right",
    openLesson: "Open the lesson",
    quiz10: "Take the 10 question quiz",
    exam: "About the exam",
    saved: "Your progress is saved on this phone only.",
    checked: "Florida figures were checked on official state pages on {date}.",
    sources: "Where these numbers come from",
    card: "Card {n} of {of}",
    back: "Back",
    next: "Next",
    toPractice: "Practice questions",
    practiceHead: "Practice",
    practiceIntro: "Now you try. Take your time and use your calculator.",
    qOf: "Question {n} of {of}",
    qDrill: "Question {n}",
    streak: "Streak {s}",
    tally: "{r} right of {n}",
    right: "Correct",
    wrong: "Not quite",
    answerIs: "The answer is {a}.",
    how: "How to work it out",
    nextQ: "Next question",
    finish: "See my score",
    finishLesson: "Finish the lesson",
    stop: "Stop and see my score",
    lessonDone: "Lesson done",
    lessonScore: "You got {r} of {n} practice questions right.",
    backLessons: "Back to all lessons",
    nextLesson: "Next lesson: {t}",
    result: "Your score",
    r90: "Excellent work.",
    r75: "That would pass. The state exam needs 75 out of 100.",
    r0: "Keep going. The state exam needs 75 out of 100 to pass, and practice gets you there.",
    drillDone: "Good practice. Best streak this round: {s}.",
    drillNone: "No questions answered this round.",
    byTopic: "By topic",
    weakNow: "Work on these next",
    missed: "The ones you missed",
    youPicked: "You picked {a}.",
    again: "Try another one",
    home: "Back to Real estate math",
    topicsAll: "Lessons and tests",
    triFind: "Tap what you want to find.",
    triSide: "The other two sit side by side, so multiply.",
    triOver: "The other two sit one over the other, so divide the top by the bottom.",
    seller: "Seller", buyer: "Buyer", closing: "Closing", road: "Road", places: "2 places", change: "Change",
    sellerDays: "Seller, days {a} to {b}", buyerDays: "Buyer, days {a} to {b}",
    hsBands: ["First $25,000: exempt from all taxes", "$25,000 to $50,000: taxed", "$50,000 to $75,000: exempt, but not from school taxes", "Above $75,000: taxed"],
    miles: "6 miles", acres160: "160 acres", acres40: "40"
  };
  /* copy:end */

  function fill(s, vars) { return s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k]; }); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function sv(tag, attrs, kids) {
    var n = doc.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "on") Object.keys(attrs.on).forEach(function (ev) { n.addEventListener(ev, attrs.on[ev]); });
      else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, String(attrs[k]));
    });
    (kids || []).forEach(function (k) { if (k) n.appendChild(k); });
    return n;
  }
  function usd(dollars) { return G.fmt(Math.round(dollars * 100), "usd"); }
  function lessonAt(id) { for (var i = 0; i < L.LESSONS.length; i++) if (L.LESSONS[i].id === id) return i; return -1; }
  function topicName(id) { for (var i = 0; i < G.TOPICS.length; i++) if (G.TOPICS[i].id === id) return G.TOPICS[i].name; return id; }

  /* ---- what is kept on this phone ---- */

  function storeKey() { var p = P.state.person; return "ccc.remath:" + ((p && p.id) || "me"); }
  function load() {
    var d = null;
    try { d = JSON.parse(root.localStorage.getItem(storeKey())); } catch (e) { d = null; }
    if (!d || d.v !== 1 || typeof d !== "object") d = { v: 1 };
    ["lessons", "best", "recent"].forEach(function (k) { if (!d[k] || typeof d[k] !== "object") d[k] = {}; });
    if (!d.drill || typeof d.drill !== "object") d.drill = { right: 0, total: 0, best: 0 };
    return d;
  }
  function save() { try { root.localStorage.setItem(storeKey(), JSON.stringify(S)); } catch (e) { /* storage blocked or full: the lessons still work */ } }

  /* The last 12 answers of a topic, as a string of 1 and 0. */
  function remember(topic, ok) { S.recent[topic] = ((typeof S.recent[topic] === "string" ? S.recent[topic] : "") + (ok ? "1" : "0")).slice(-12); }
  function recentOf(topic) {
    var s = typeof S.recent[topic] === "string" ? S.recent[topic] : "";
    return { n: s.length, r: s.replace(/0/g, "").length };
  }
  /* A topic is weak once there are 4 answers and fewer than 7 in 10 are right. The weakest first. */
  function weakTopics() {
    return G.TOPICS.map(function (t) { var x = recentOf(t.id); return { id: t.id, n: x.n, r: x.r }; })
      .filter(function (x) { return x.n >= 4 && x.r / x.n < 0.7; })
      .sort(function (a, b) { return a.r / a.n - b.r / b.n; });
  }
  function bestOf(key) { var b = S.best[key]; return b && b.n > 0 ? b : null; }
  function keepBest(key, r, n) {
    var b = bestOf(key);
    if (!b || r / n > b.r / b.n) S.best[key] = { r: r, n: n, at: new Date().toISOString().slice(0, 10) };
  }
  function lessonsDone() { return L.LESSONS.filter(function (l) { return S.lessons[l.id]; }).length; }

  /* ---- moving between views ---- */

  function depth() { return V ? (V.view !== "home" ? 1 : 0) + (V.sheet ? 1 : 0) : 0; }
  function pushEntry() {
    try {
      var st = root.history.state;
      root.history.pushState({ cccIdx: ((st && st.cccIdx) || 0) + 1, rm: depth() }, "", root.location.href);
    } catch (e) { /* no history here: the buttons on the page still go back */ }
  }
  function redraw(focusId) {
    P.render();
    root.setTimeout(function () {
      var n = focusId && doc.getElementById(focusId);
      if (focusId === "rm-h") root.scrollTo(0, 0);
      if (n && n.focus) n.focus();
    }, 0);
  }
  /* Into a view. From home this is one step deeper. Between two inner views it is the same step. */
  function show(view) {
    var was = depth();
    V.view = view;
    if (depth() > was) pushEntry();
    redraw("rm-h");
  }
  function stepBack(to) {
    while (depth() > to) {
      if (V.sheet) V.sheet = false;
      else { V.view = "home"; V.quiz = null; V.lesson = null; V.result = null; }
    }
  }
  /* One step back, through the phone's own history when that step is ours. */
  function shut() {
    var st = root.history.state, d = depth();
    if (d > 0 && st && st.rm === d) { root.history.back(); return; }
    stepBack(d - 1);
    redraw("rm-h");
  }
  function openSheet() {
    if (V.sheet) return;
    V.sheet = true;
    V.sheetScroll = root.pageYOffset || 0;
    pushEntry();
    redraw("rm-h");
  }
  function wire() {
    if (wired) return;
    wired = true;
    root.addEventListener("popstate", function () {
      if (route !== "remath" || !V) return;
      var st = root.history.state, to = (st && st.rm) || 0, hadSheet = V.sheet, y = V.sheetScroll || 0;
      if (depth() <= to) return;
      stepBack(to);
      P.render();
      // Closing the formula sheet puts her back where she was reading.
      root.setTimeout(function () { root.scrollTo(0, hadSheet && !V.sheet && V.view !== "home" ? y : 0); }, 0);
    });
  }

  /* ---- small parts ---- */

  function backBtn(label, fn) {
    return el("button", { type: "button", class: "back-btn", on: { click: fn } }, [P.icon("chevronLeft"), el("span", { text: label })]);
  }
  function head(title, sub, back, eyebrow) {
    return el("div", { class: "page-head rm-head" }, [
      el("div", { class: "rm-head-row" }, [
        back || P.backButton("home"),
        V.sheet ? null : el("button", { type: "button", class: "rm-pill", on: { click: openSheet } }, [P.icon("book"), el("span", { text: T.formulasShort })])
      ]),
      eyebrow ? el("p", { class: "rm-eyebrow", text: eyebrow }) : null,
      el("h1", { id: "rm-h", tabindex: "-1", text: title }),
      sub ? el("p", { class: "page-sub", text: sub }) : null
    ]);
  }
  function btn(label, fn, kind, icon) {
    return el("button", { type: "button", class: "btn " + (kind === 2 ? "btn-secondary" : "btn-primary"), on: { click: fn } },
      [el("span", { text: label }), icon ? P.icon(icon) : null]);
  }
  function section(title, sub, kids, cls) {
    return el("section", { class: "rm-sec" + (cls ? " " + cls : "") }, [el("h2", { class: "rm-h2", text: title }), sub ? el("p", { class: "rm-sub", text: sub }) : null].concat(kids));
  }
  function ring(frac, big, words, cls) {
    var r = 34, c = 2 * Math.PI * r;
    return sv("svg", { viewBox: "0 0 80 80", class: "rm-ring" + (cls ? " " + cls : ""), role: "img", "aria-label": words }, [
      sv("circle", { cx: 40, cy: 40, r: r, class: "rm-ring-bg" }),
      frac > 0 ? sv("circle", { cx: 40, cy: 40, r: r, class: "rm-ring-fg", "stroke-dasharray": (c * Math.min(1, frac)).toFixed(1) + " " + c.toFixed(1), transform: "rotate(-90 40 40)" }) : null,
      sv("text", { x: 40, y: 47, "text-anchor": "middle", class: "rm-ring-t", text: big })
    ]);
  }
  function check() { return el("span", { class: "rm-check" }, P.icon("check")); }
  function sourceList(ids) {
    return el("ul", { class: "rm-src-list" }, ids.map(function (id) {
      var s = L.SOURCES[id];
      return el("li", null, el("a", { href: s[1], target: "_blank", rel: "noopener noreferrer", text: s[0] }));
    }));
  }
  function sourceNote(text, ids) {
    return el("details", { class: "rm-src" }, [el("summary", null, [P.icon("info"), el("span", { text: text })]), el("p", { class: "rm-src-h", text: T.sources }), sourceList(ids)]);
  }

  /* ---- the drawings. Every one is an SVG with words for a screen reader. ---- */

  function svgRoot(w, hgt, words, kids, cls) {
    return sv("svg", { viewBox: "0 0 " + w + " " + hgt, class: "rm-svg" + (cls ? " " + cls : ""), role: "img", "aria-label": words }, kids);
  }
  function txt(x, y, s, cls, anchor) { return sv("text", { x: x, y: y, class: cls || "rm-t", "text-anchor": anchor || "middle", text: s }); }

  var PICS = {
    /* 100 small squares, the first n filled. */
    grid: function (o, words) {
      var kids = [];
      for (var i = 0; i < 100; i++) kids.push(sv("rect", { x: 6 + (i % 10) * 21, y: 6 + Math.floor(i / 10) * 21, width: 18, height: 18, rx: 3, class: i < o.n ? "rm-fa" : "rm-fs" }));
      kids.push(txt(268, 104, o.n + "%", "rm-t rm-t-xl"), txt(268, 128, o.n + " of 100", "rm-t rm-t-s"));
      return svgRoot(320, 222, words, kids);
    },
    /* The decimal point hopping two places. */
    shift: function (o, words) {
      var x0 = o.left ? 196 : 124, dx = o.left ? -36 : 36;
      var hops = "M" + x0 + " 64 q" + dx / 2 + " 26 " + dx + " 0 q" + dx / 2 + " 26 " + dx + " 0", tip = x0 + 2 * dx;
      return svgRoot(320, 150, words, [
        txt(160, 46, o.from, "rm-t rm-t-xl"),
        sv("path", { d: hops, class: "rm-line-b" }),
        sv("path", { d: "M" + (tip - 7) + " 72 L" + tip + " 62 L" + (tip + 7) + " 72 Z", class: "rm-fb" }),
        txt(o.left ? 250 : 70, 84, T.places, "rm-t rm-t-s"),
        txt(160, 132, o.to, "rm-t rm-t-xl rm-t-a")
      ]);
    },
    /* The T: tap a part to see how to find it. */
    tri: function (o, words) {
      var key = o.top + o.left + o.right, on = (V.tri && V.tri[key]) || "top";
      function pick(which) { return function () { V.tri[key] = which; P.render(); }; }
      function part(which, d) { return sv("path", { d: d, class: "rm-tri" + (on === which ? " rm-on" : ""), on: { click: pick(which) } }); }
      function label(x, y, s, which) {
        var words2 = s.split(" "), lines = s.length > 10 && words2.length > 1 ? [words2[0], words2.slice(1).join(" ")] : [s];
        return lines.map(function (line, i) { return txt(x, y + i * 17 - (lines.length - 1) * 8, line, "rm-t rm-t-b" + (on === which ? " rm-t-on" : "")); });
      }
      var rule = on === "top" ? o.top + " = " + o.left + " × " + o.right : on === "left" ? o.left + " = " + o.top + " ÷ " + o.right : o.right + " = " + o.top + " ÷ " + o.left;
      var names = { top: o.top, left: o.left, right: o.right };
      return el("div", { class: "rm-tri-box" }, [
        svgRoot(320, 226, words, [
          part("top", "M56 113 A104 104 0 0 1 264 113 Z"),
          part("left", "M160 113 L56 113 A104 104 0 0 0 160 217 Z"),
          part("right", "M160 113 L264 113 A104 104 0 0 1 160 217 Z")
        ].concat(label(160, 74, o.top, "top"), label(112, 158, o.left, "left"), label(208, 158, o.right, "right"))),
        el("p", { class: "rm-tri-ask", text: T.triFind }),
        el("div", { class: "rm-tri-btns", role: "group", "aria-label": T.triFind }, ["top", "left", "right"].map(function (w) {
          return el("button", { type: "button", class: "rm-chip" + (on === w ? " rm-chip-on" : ""), "aria-pressed": on === w ? "true" : "false", on: { click: pick(w) } }, names[w]);
        })),
        el("p", { class: "rm-tri-rule", role: "status" }, [el("strong", { text: rule }), el("span", { text: " " + (on === "top" ? T.triSide : T.triOver) })])
      ]);
    },
    /* One bar cut into labelled pieces. */
    bar: function (o, words) {
      var total = o.segs.reduce(function (n, s) { return n + s[1]; }, 0), x = 4, kids = [];
      var widths = o.segs.map(function (s) { return Math.max(0.09, s[1] / total); }), sum = widths.reduce(function (a, b) { return a + b; }, 0);
      o.segs.forEach(function (s, i) {
        var w = 312 * widths[i] / sum;
        kids.push(sv("rect", { x: x, y: 4, width: Math.max(1, w - 3), height: 44, rx: 8, class: "rm-f" + s[2] }));
        x += w;
      });
      return el("div", { class: "rm-bar" }, [
        svgRoot(320, 52, words, kids),
        el("ul", { class: "rm-legend", "aria-hidden": "true" }, o.segs.map(function (s) {
          return el("li", null, [el("span", { class: "rm-dot rm-dot-" + s[2] }), el("span", { class: "rm-legend-l", text: s[0] }), el("strong", { text: o.cents ? G.fmt(s[1], "usd") : usd(s[1]) })]);
        }))
      ]);
    },
    /* Before and after, with the change marked on the taller one. */
    bars2: function (o, words) {
      var a = o.a[1], b = o.b[1], max = Math.max(a, b), ha = 130 * a / max, hb = 130 * b / max, base = 168, low = Math.min(ha, hb);
      var tallX = b >= a ? 190 : 50;
      return svgRoot(320, 200, words, [
        sv("rect", { x: 50, y: base - ha, width: 80, height: ha, rx: 8, class: "rm-fc" }),
        sv("rect", { x: 190, y: base - hb, width: 80, height: hb, rx: 8, class: "rm-fa" }),
        sv("rect", { x: tallX, y: base - Math.max(ha, hb), width: 80, height: Math.max(6, Math.abs(ha - hb)), rx: 8, class: "rm-fb" }),
        sv("path", { d: "M134 " + (base - low) + " H186", class: "rm-line-dash" }),
        txt(90, base - ha - 8, usd(a), "rm-t rm-t-b"), txt(230, base - hb - 8, usd(b), "rm-t rm-t-b"),
        txt(90, 190, o.a[0], "rm-t rm-t-s"), txt(230, 190, o.b[0], "rm-t rm-t-s"),
        txt(160, base - low - 8, T.change, "rm-t rm-t-s")
      ]);
    },
    /* Three rate cards. */
    rates: function (o, words) {
      return el("ul", { class: "rm-rates", "aria-label": words }, o.rows.map(function (r, i) {
        return el("li", { class: "rm-rate rm-rate-" + i }, [el("span", { class: "rm-rate-l", text: r[0] }), el("strong", { class: "rm-rate-n", text: r[1] }), el("span", { class: "rm-rate-s", text: r[2] })]);
      }));
    },
    /* The four bands of the homestead exemption most books teach. */
    homestead: function (o, words) {
      var cls = ["rm-fb", "rm-fa", "rm-fc", "rm-fa"], kids = [];
      for (var i = 0; i < 4; i++) kids.push(sv("rect", { x: 4 + i * 78, y: 4, width: i === 3 ? 78 : 75, height: 44, rx: 8, class: cls[i] }));
      ["$0", "$25,000", "$50,000", "$75,000"].forEach(function (s, i) { kids.push(txt(i === 0 ? 4 : 4 + i * 78 - 2, 66, s, "rm-t rm-t-s", i === 0 ? "start" : "middle")); });
      return el("div", { class: "rm-bar" }, [
        svgRoot(320, 72, words, kids),
        el("ul", { class: "rm-legend", "aria-hidden": "true" }, T.hsBands.map(function (s, i) {
          return el("li", null, [el("span", { class: "rm-dot rm-dot-" + cls[i].slice(-1) }), el("span", { class: "rm-legend-l", text: s })]);
        }))
      ]);
    },
    /* The year as a line, cut at the closing day. */
    timeline: function (o, words) {
      var dim = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], day = o.d, kids = [], at = 0;
      for (var i = 0; i < o.m; i++) day += dim[i];
      var x = 10 + 300 * (day - 1) / 365;
      kids.push(sv("rect", { x: 10, y: 40, width: x - 10, height: 34, rx: 8, class: "rm-fb" }), sv("rect", { x: x + 3, y: 40, width: 307 - x, height: 34, rx: 8, class: "rm-fa" }));
      "JFMAMJJASOND".split("").forEach(function (c, m) { kids.push(txt(10 + 300 * (at + dim[m] / 2) / 365, 94, c, "rm-t rm-t-s")); at += dim[m]; });
      kids.push(sv("path", { d: "M" + (x + 1) + " 26 V82", class: "rm-line" }),
        txt(Math.max(60, x), 18, T.closing + ", " + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][o.m] + " " + o.d, "rm-t rm-t-b"),
        txt((10 + x) / 2, 62, T.seller, "rm-t rm-t-b rm-t-onb"), txt((x + 310) / 2, 62, T.buyer, "rm-t rm-t-b rm-t-ona"));
      return svgRoot(320, 102, words, kids);
    },
    /* The days of one month as boxes, the seller's and the buyer's. */
    days: function (o, words) {
      var kids = [];
      for (var d = 1; d <= o.dim; d++) {
        var cx = 6 + ((d - 1) % 10) * 31, cy = 6 + Math.floor((d - 1) / 10) * 31, mine = d >= o.d;
        kids.push(sv("rect", { x: cx, y: cy, width: 28, height: 28, rx: 6, class: mine ? "rm-fa" : "rm-fb" }), txt(cx + 14, cy + 19, String(d), "rm-t rm-t-s " + (mine ? "rm-t-ona" : "rm-t-onb")));
      }
      return el("div", { class: "rm-bar" }, [
        svgRoot(320, 6 + Math.ceil(o.dim / 10) * 31, words, kids),
        el("ul", { class: "rm-legend", "aria-hidden": "true" }, [
          el("li", null, [el("span", { class: "rm-dot rm-dot-b" }), el("span", { class: "rm-legend-l", text: fill(T.sellerDays, { a: 1, b: o.d - 1 }) })]),
          el("li", null, [el("span", { class: "rm-dot rm-dot-a" }), el("span", { class: "rm-legend-l", text: fill(T.buyerDays, { a: o.d, b: o.dim }) })])
        ])
      ]);
    },
    /* A lot on a road, with its two sides marked. */
    lot: function (o, words) {
      return svgRoot(320, 210, words, [
        sv("rect", { x: 90, y: 14, width: 140, height: 140, rx: 6, class: "rm-fs rm-stroke" }),
        sv("rect", { x: 0, y: 164, width: 320, height: 34, class: "rm-road" }),
        sv("path", { d: "M10 190 H310", class: "rm-line-dash rm-road-line" }),
        txt(160, 148, o.w + " ft", "rm-t rm-t-b"), txt(78, 90, o.d + " ft", "rm-t rm-t-b", "end"),
        txt(160, 90, G.fmt(o.w * o.d * 100, "sqft"), "rm-t rm-t-a rm-t-b"), txt(160, 181, T.road, "rm-t rm-t-s rm-t-road")
      ]);
    },
    /* A township: 36 sections, numbered the way the survey numbers them. */
    township: function (o, words) {
      var kids = [];
      for (var row = 0; row < 6; row++) for (var col = 0; col < 6; col++) {
        var n = row % 2 === 0 ? row * 6 + (6 - col) : row * 6 + col + 1;
        kids.push(sv("rect", { x: 34 + col * 42, y: 24 + row * 42, width: 40, height: 40, rx: 4, class: n === 1 ? "rm-fb" : "rm-fs" }), txt(54 + col * 42, 49 + row * 42, String(n), "rm-t rm-t-s" + (n === 1 ? " rm-t-onb" : "")));
      }
      kids.push(txt(160, 16, T.miles, "rm-t rm-t-s"), sv("text", { x: 22, y: 150, class: "rm-t rm-t-s", "text-anchor": "middle", transform: "rotate(-90 22 150)", text: T.miles }));
      return svgRoot(320, 282, words, kids);
    },
    /* A section in quarters, one quarter in quarters again. */
    section: function (o, words) {
      function box(x, y, w, cls) { return sv("rect", { x: x, y: y, width: w - 3, height: w - 3, rx: 5, class: cls }); }
      return svgRoot(320, 250, words, [
        box(40, 6, 120, "rm-fs"), box(160, 6, 120, "rm-fs"), box(40, 126, 120, "rm-fs"),
        box(160, 126, 60, "rm-fa"), box(220, 126, 60, "rm-fc"), box(160, 186, 60, "rm-fc"), box(220, 186, 60, "rm-fc"),
        txt(99, 58, "NW ¼", "rm-t rm-t-b"), txt(99, 78, T.acres160, "rm-t rm-t-s"), txt(219, 58, "NE ¼", "rm-t rm-t-b"), txt(219, 78, T.acres160, "rm-t rm-t-s"),
        txt(99, 178, "SW ¼", "rm-t rm-t-b"), txt(99, 198, T.acres160, "rm-t rm-t-s"), txt(189, 160, T.acres40, "rm-t rm-t-b rm-t-ona")
      ]);
    }
  };

  /* ---- a lesson card ---- */

  function block(b) {
    var kind = b[0];
    if (kind === "p") return el("p", { class: "rm-p", text: b[1] });
    if (kind === "key") return el("div", { class: "rm-key" }, [P.icon("gem"), el("p", { text: b[1] })]);
    if (kind === "eq") return el("div", { class: "rm-eq" }, b[1].map(function (line) { return el("p", { text: line }); }));
    if (kind === "list") return el("ul", { class: "rm-list" }, b[1].map(function (line) { return el("li", { text: line }); }));
    if (kind === "ex") return el("div", { class: "rm-ex" }, [el("p", { class: "rm-ex-q", text: b[1] }), el("ol", { class: "rm-steps" }, b[2].map(function (line) { return el("li", { text: line }); }))]);
    if (kind === "pic") return el("figure", { class: "rm-fig" }, PICS[b[1]](b[2], b[3]));
    if (kind === "src") return sourceNote(b[1], b[2]);
    return null;
  }

  /* ---- one question, then what was right and why ---- */

  var LETTERS = ["A", "B", "C", "D"];

  function questionBlock(run, labels) {
    var q = run.list[run.i], picked = run.picked, answered = picked >= 0;
    function choose(i) {
      return function () {
        if (run.picked >= 0) return;
        run.picked = i;
        var ok = i === q.answer;
        run.log.push({ q: q, picked: i });
        run.streak = ok ? run.streak + 1 : 0;
        run.bestStreak = Math.max(run.bestStreak, run.streak);
        remember(q.topic, ok);
        if (run.kind === "drill") { S.drill.total++; if (ok) S.drill.right++; S.drill.best = Math.max(S.drill.best || 0, run.streak); }
        save();
        redraw("rm-feed");
      };
    }
    var kids = [
      el("p", { class: "rm-q", id: "rm-q", text: q.text }),
      el("div", { class: "rm-choices", role: "group", "aria-labelledby": "rm-q" }, q.choices.map(function (c, i) {
        var cls = "rm-choice" + (answered ? (i === q.answer ? " rm-right" : i === picked ? " rm-wrong" : " rm-dim") : "");
        return el("button", { type: "button", class: cls, "aria-disabled": answered ? "true" : null, on: { click: choose(i) } }, [
          el("span", { class: "rm-letter", "aria-hidden": "true", text: LETTERS[i] }), el("span", { class: "rm-choice-t", text: c }),
          answered && i === q.answer ? check() : answered && i === picked ? el("span", { class: "rm-x" }, P.icon("close")) : null
        ]);
      }))
    ];
    if (answered) {
      var ok = picked === q.answer;
      kids.push(el("div", { class: "rm-feed " + (ok ? "rm-feed-ok" : "rm-feed-no"), id: "rm-feed", tabindex: "-1" }, [
        el("p", { class: "rm-feed-h" }, [ok ? check() : null, el("strong", { text: ok ? T.right : T.wrong })]),
        ok ? null : el("p", { class: "rm-feed-a", text: fill(T.answerIs, { a: q.choices[q.answer] }) }),
        el("p", { class: "rm-how", text: T.how }),
        el("ol", { class: "rm-steps" }, q.steps.map(function (s) { return el("li", { text: s }); }))
      ]));
      kids.push(el("div", { class: "btn-row" }, [btn(labels.next, labels.onNext, 1, "arrowRight"), labels.extra || null]));
    } else if (labels.extra) kids.push(el("div", { class: "btn-row" }, labels.extra));
    return kids;
  }

  function newRun(kind, topic, list) { return { kind: kind, topic: topic || "", list: list, i: 0, picked: -1, log: [], streak: 0, bestStreak: 0 }; }
  function tallyOf(run) { return run.log.filter(function (a) { return a.picked === a.q.answer; }).length; }
  function meter(done, total) {
    return sv("svg", { viewBox: "0 0 100 6", preserveAspectRatio: "none", class: "rm-meter", "aria-hidden": "true" }, [
      sv("rect", { x: 0, y: 0, width: 100, height: 6, rx: 3, class: "rm-fs" }),
      done > 0 ? sv("rect", { x: 0, y: 0, width: Math.max(3, 100 * done / total), height: 6, rx: 3, class: "rm-fb" }) : null
    ]);
  }

  /* ---- home ---- */

  function startLesson(id) { V.lesson = { id: id, card: 0, stage: "cards", run: null }; show("lesson"); }
  function startQuiz(kind, topic) {
    var seed = G.newSeed(), list = kind === "mixed" ? G.mixed(25, seed) : kind === "drill" ? G.series(G.TOPICS[0].templates, 1, seed) : G.quiz(topic, 10, seed);
    V.quiz = newRun(kind, topic, list);
    V.result = null;
    show("quiz");
  }

  function homeView() {
    var done = lessonsDone(), total = L.LESSONS.length, nextAt = -1, weak = weakTopics();
    L.LESSONS.forEach(function (l, i) { if (nextAt < 0 && !S.lessons[l.id]) nextAt = i; });
    var mixedBest = bestOf("mixed");
    return [
      head(T.title, T.sub),
      el("div", { class: "rm-hero" }, [
        ring(done / total, done + "/" + total, fill(T.ringLessons, { n: done, of: total }), "rm-ring-lg"),
        el("div", { class: "rm-hero-t" }, [
          el("p", { class: "rm-hero-n", text: fill(T.ringLessons, { n: done, of: total }) }),
          nextAt >= 0 ? el("p", { class: "rm-hero-s", text: T.nextUp + ": " + L.LESSONS[nextAt].title }) : el("p", { class: "rm-hero-s", text: T.allDone })
        ]),
        nextAt >= 0 ? btn(done ? fill(T.start, { n: nextAt + 1 }) : T.startFirst, function () { startLesson(L.LESSONS[nextAt].id); }, 1, "arrowRight")
          : btn(T.mixed, function () { startQuiz("mixed"); }, 1, "arrowRight")
      ]),
      weak.length ? section(T.weak, T.weakSub, [el("ul", { class: "rm-weak" }, weak.slice(0, 3).map(function (w) {
        return el("li", null, [
          el("div", { class: "rm-weak-t" }, [el("strong", { text: topicName(w.id) }), el("span", { text: fill(T.weakRow, { r: w.r, n: w.n }) })]),
          el("div", { class: "rm-weak-b" }, [
            el("button", { type: "button", class: "rm-chip", on: { click: function () { startLesson(w.id); } } }, T.openLesson),
            el("button", { type: "button", class: "rm-chip rm-chip-on", on: { click: function () { startQuiz("topic", w.id); } } }, T.quiz10)
          ])
        ]);
      }))], "rm-sec-weak") : null,
      section(T.lessons, T.lessonsSub, [el("ol", { class: "rm-lessons" }, L.LESSONS.map(function (l, i) {
        var isDone = !!S.lessons[l.id], b = bestOf("t:" + l.id);
        return el("li", null, el("button", { type: "button", class: "rm-lesson" + (isDone ? " rm-lesson-done" : ""), on: { click: function () { startLesson(l.id); } } }, [
          el("span", { class: "rm-num", "aria-hidden": "true" }, isDone ? P.icon("check") : String(i + 1)),
          el("span", { class: "rm-lesson-b" }, [
            el("span", { class: "rm-lesson-t", text: l.title }), el("span", { class: "rm-lesson-s", text: l.sub }),
            isDone || b ? el("span", { class: "rm-tags" }, [isDone ? el("span", { class: "rm-tag rm-tag-ok", text: T.done }) : null,
              b ? el("span", { class: "rm-tag", text: fill(T.best, { r: b.r, n: b.n }) }) : null]) : null
          ]),
          el("span", { class: "rm-end" }, P.icon("chevronRight"))
        ]));
      }))]),
      section(T.practice, T.practiceSub, [
        el("button", { type: "button", class: "rm-test rm-test-a", on: { click: function () { startQuiz("drill"); } } }, [
          el("span", { class: "rm-test-i" }, P.icon("refresh")),
          el("span", { class: "rm-test-b" }, [el("strong", { text: T.drill }), el("span", { text: T.drillSub }),
            S.drill.total ? el("span", { class: "rm-tag", text: fill(T.drillStat, { r: S.drill.right, n: S.drill.total, s: S.drill.best || 0 }) }) : null]),
          el("span", { class: "rm-end" }, P.icon("chevronRight"))
        ]),
        el("button", { type: "button", class: "rm-test rm-test-b2", on: { click: function () { startQuiz("mixed"); } } }, [
          el("span", { class: "rm-test-i" }, P.icon("survey")),
          el("span", { class: "rm-test-b" }, [el("strong", { text: T.mixed }), el("span", { text: T.mixedSub }),
            el("span", { class: "rm-tag", text: mixedBest ? fill(T.best, { r: mixedBest.r, n: mixedBest.n }) : T.noBest })]),
          el("span", { class: "rm-end" }, P.icon("chevronRight"))
        ]),
        el("div", { class: "rm-quick" }, [
          el("h3", { class: "rm-h3", text: T.quick }), el("p", { class: "rm-sub", text: T.quickSub }),
          el("div", { class: "rm-quick-grid" }, G.TOPICS.map(function (t) {
            var b = bestOf("t:" + t.id), frac = b ? b.r / b.n : 0;
            return el("button", { type: "button", class: "rm-topic", on: { click: function () { startQuiz("topic", t.id); } } }, [
              ring(frac, b ? String(b.r) : "", t.name + ". " + (b ? fill(T.best, { r: b.r, n: b.n }) : T.noBest), "rm-ring-sm"),
              el("span", { class: "rm-topic-t", text: t.name }), el("span", { class: "rm-topic-s", text: b ? fill(T.best, { r: b.r, n: b.n }) : T.noBest })
            ]);
          }))
        ])
      ]),
      el("div", { class: "btn-row" }, btn(T.formulas, openSheet, 2, "book")),
      section(T.exam, null, [
        el("ul", { class: "rm-facts" }, L.EXAM.facts.map(function (f) { return el("li", null, [el("strong", { text: f[0] }), el("span", { text: f[1] })]); })),
        el("ul", { class: "rm-list" }, L.EXAM.lines.map(function (s) { return el("li", { text: s }); })),
        sourceNote(fill(T.checked, { date: L.CHECKED }), L.EXAM.src)
      ], "rm-sec-exam"),
      el("p", { class: "rm-foot", text: T.saved })
    ];
  }

  /* ---- a lesson ---- */

  function lessonView() {
    var at = lessonAt(V.lesson.id), lesson = L.LESSONS[at], st = V.lesson, n = lesson.cards.length;
    var top = head(lesson.title, null, backBtn(T.lessons, shut), fill(T.lessonN, { n: at + 1, of: L.LESSONS.length }));
    function go(to) { return function () { st.card = to; redraw("rm-h"); }; }
    if (st.stage === "cards") {
      var card = lesson.cards[st.card], last = st.card === n - 1;
      return [top,
        el("div", { class: "rm-progress" }, [el("span", { text: fill(T.card, { n: st.card + 1, of: n + 1 }) }), meter(st.card + 1, n + 1)]),
        el("article", { class: "rm-card" }, [el("h2", { class: "rm-card-h", text: card[0] })].concat(card[1].map(block))),
        el("div", { class: "rm-nav" }, [
          st.card > 0 ? btn(T.back, go(st.card - 1), 2) : null,
          btn(last ? T.toPractice : T.next, last ? function () {
            var seed = G.newSeed();
            st.run = newRun("lesson", lesson.id, lesson.practice.map(function (id, i) { return G.build(id, seed + i * 7919); }));
            st.stage = "practice";
            redraw("rm-h");
          } : go(st.card + 1), 1, "arrowRight")
        ])
      ];
    }
    if (st.stage === "practice") {
      var run = st.run, lastQ = run.i === run.list.length - 1;
      return [top,
        el("div", { class: "rm-progress" }, [el("span", { text: T.practiceHead + ". " + fill(T.qOf, { n: run.i + 1, of: run.list.length }) }), meter(run.i + (run.picked >= 0 ? 1 : 0), run.list.length)]),
        el("article", { class: "rm-card" }, [run.i === 0 && run.picked < 0 ? el("p", { class: "rm-sub", text: T.practiceIntro }) : null].concat(questionBlock(run, {
          next: lastQ ? T.finishLesson : T.nextQ,
          onNext: function () {
            if (!lastQ) { run.i++; run.picked = -1; redraw("rm-h"); return; }
            S.lessons[lesson.id] = new Date().toISOString().slice(0, 10);
            save();
            st.stage = "done";
            redraw("rm-h");
          }
        })))
      ];
    }
    var right = tallyOf(st.run), total = st.run.list.length, nextL = L.LESSONS[at + 1];
    return [top,
      el("article", { class: "rm-card rm-donecard" }, [
        ring(right / total, right + "/" + total, fill(T.lessonScore, { r: right, n: total }), "rm-ring-lg"),
        el("h2", { class: "rm-card-h", text: T.lessonDone }),
        el("p", { class: "rm-p", text: fill(T.lessonScore, { r: right, n: total }) }),
        el("div", { class: "btn-row" }, [
          nextL ? btn(fill(T.nextLesson, { t: nextL.title }), function () { V.lesson = { id: nextL.id, card: 0, stage: "cards", run: null }; redraw("rm-h"); }, 1, "arrowRight") : null,
          btn(T.quiz10, function () { startQuiz("topic", lesson.id); }, nextL ? 2 : 1),
          btn(T.backLessons, shut, 2)
        ])
      ])
    ];
  }

  /* ---- a test ---- */

  function finishQuiz() {
    var run = V.quiz, right = tallyOf(run), total = run.log.length;
    if (total && run.kind !== "drill") keepBest(run.kind === "mixed" ? "mixed" : "t:" + run.topic, right, total);
    save();
    V.result = { kind: run.kind, topic: run.topic, right: right, total: total, log: run.log, bestStreak: run.bestStreak };
    V.quiz = null;
    V.view = "result";
    redraw("rm-h");
  }

  function quizView() {
    var run = V.quiz, drill = run.kind === "drill", total = run.list.length, q = run.list[run.i], lastQ = !drill && run.i === total - 1;
    var title = drill ? T.drill : run.kind === "mixed" ? T.mixed : topicName(run.topic);
    return [
      head(title, null, backBtn(T.topicsAll, shut)),
      el("div", { class: "rm-progress" }, [
        el("span", { text: drill ? fill(T.qDrill, { n: run.i + 1 }) : fill(T.qOf, { n: run.i + 1, of: total }) }),
        el("span", { class: "rm-progress-r", text: drill ? fill(T.streak, { s: run.streak }) + " · " + fill(T.tally, { r: tallyOf(run), n: run.log.length }) : fill(T.tally, { r: tallyOf(run), n: run.log.length }) }),
        drill ? null : meter(run.i + (run.picked >= 0 ? 1 : 0), total)
      ]),
      el("article", { class: "rm-card" }, [run.kind === "mixed" ? el("p", { class: "rm-eyebrow", text: topicName(q.topic) }) : null].concat(questionBlock(run, {
        next: lastQ ? T.finish : T.nextQ,
        onNext: function () {
          if (lastQ) return finishQuiz();
          if (drill) {
            // One more, never the question she has just seen.
            var next = null;
            for (var tries = 0; tries < 6; tries++) { next = G.series(G.TOPICS[0].templates, 1, G.newSeed() + tries)[0]; if (next.text !== q.text) break; }
            run.list.push(next);
          }
          run.i++;
          run.picked = -1;
          redraw("rm-h");
        },
        extra: drill ? btn(T.stop, finishQuiz, 2) : null
      })))
    ];
  }

  /* ---- the score ---- */

  function resultView() {
    var R = V.result, frac = R.total ? R.right / R.total : 0, drill = R.kind === "drill", by = {}, order = [];
    R.log.forEach(function (a) {
      if (!by[a.q.topic]) { by[a.q.topic] = { r: 0, n: 0 }; order.push(a.q.topic); }
      by[a.q.topic].n++;
      if (a.picked === a.q.answer) by[a.q.topic].r++;
    });
    var weak = order.filter(function (t) { return by[t].r / by[t].n < 0.7; }).sort(function (a, b) { return by[a].r / by[a].n - by[b].r / by[b].n; });
    var missed = R.log.filter(function (a) { return a.picked !== a.q.answer; });
    var words = !R.total ? T.drillNone : drill ? fill(T.drillDone, { s: R.bestStreak }) : frac >= 0.9 ? T.r90 : frac >= 0.75 ? T.r75 : T.r0;
    var title = drill ? T.drill : R.kind === "mixed" ? T.mixed : topicName(R.topic);
    return [
      head(T.result, title, backBtn(T.topicsAll, shut)),
      el("article", { class: "rm-card rm-donecard" }, [
        ring(frac, Math.round(frac * 100) + "%", fill(T.tally, { r: R.right, n: R.total }), "rm-ring-xl" + (frac >= 0.75 ? " rm-ring-ok" : "")),
        el("p", { class: "rm-score", text: fill(T.tally, { r: R.right, n: R.total }) }),
        el("p", { class: "rm-p", text: words })
      ]),
      weak.length ? section(T.weakNow, null, [el("ul", { class: "rm-weak" }, weak.slice(0, 3).map(function (t) {
        return el("li", null, [
          el("div", { class: "rm-weak-t" }, [el("strong", { text: topicName(t) }), el("span", { text: fill(T.tally, { r: by[t].r, n: by[t].n }) })]),
          el("div", { class: "rm-weak-b" }, [
            el("button", { type: "button", class: "rm-chip", on: { click: function () { V.lesson = { id: t, card: 0, stage: "cards", run: null }; V.result = null; V.view = "lesson"; redraw("rm-h"); } } }, T.openLesson),
            el("button", { type: "button", class: "rm-chip rm-chip-on", on: { click: function () { startQuiz("topic", t); } } }, T.quiz10)
          ])
        ]);
      }))], "rm-sec-weak") : null,
      order.length > 1 ? section(T.byTopic, null, [el("ul", { class: "rm-by" }, order.map(function (t) {
        return el("li", null, [el("span", { class: "rm-by-t", text: topicName(t) }), meter(by[t].r, by[t].n), el("strong", { text: by[t].r + "/" + by[t].n })]);
      }))]) : null,
      missed.length ? section(T.missed, null, missed.map(function (a) {
        return el("details", { class: "rm-miss" }, [
          el("summary", { text: a.q.text }),
          el("p", { class: "rm-feed-a", text: fill(T.youPicked, { a: a.q.choices[a.picked] }) + " " + fill(T.answerIs, { a: a.q.choices[a.q.answer] }) }),
          el("ol", { class: "rm-steps" }, a.q.steps.map(function (s) { return el("li", { text: s }); }))
        ]);
      })) : null,
      el("div", { class: "btn-row" }, [btn(T.again, function () { startQuiz(R.kind, R.topic); }, 1, "refresh"), btn(T.home, shut, 2)])
    ];
  }

  /* ---- the formula sheet ---- */

  function sheetView() {
    return [
      head(T.formulas, T.formulasSub, backBtn(T.close, shut)),
      el("div", { class: "rm-sheet" }, L.FORMULAS.map(function (g) {
        return el("section", { class: "rm-card rm-sheet-g" }, [el("h2", { class: "rm-card-h", text: g[0] }),
          el("dl", { class: "rm-dl" }, g[1].map(function (row) { return el("div", null, [el("dt", { text: row[0] }), el("dd", { text: row[1] })]); }))]);
      })),
      el("section", { class: "rm-sec" }, [el("h2", { class: "rm-h2", text: T.sources }), el("p", { class: "rm-sub", text: fill(T.checked, { date: L.CHECKED }) }), sourceList(L.FORMULA_SOURCES)]),
      el("div", { class: "btn-row" }, btn(T.close, shut, 2))
    ];
  }

  root.CCCReMath = {
    screen: function () {
      P = P || root.CCCPortal;
      wire();
      route = "remath";
      if (!V) { V = { view: "home", sheet: false, tri: {}, lesson: null, quiz: null, result: null }; S = load(); }
      var view = V.sheet ? sheetView() : V.view === "lesson" ? lessonView() : V.view === "quiz" ? quizView() : V.view === "result" ? resultView() : homeView();
      return el("div", { class: "rm rm-v-" + (V.sheet ? "sheet" : V.view) }, view);
    },
    /* Leaving the screen starts it at its home next time. What was saved on the phone stays. */
    route: function (name) {
      route = name;
      if (name !== "remath") V = null;
    },
    reset: function () { V = null; S = null; },
    debug: function () { return V && { view: V.view, sheet: V.sheet, depth: depth(), saved: S }; }
  };
})(window);
