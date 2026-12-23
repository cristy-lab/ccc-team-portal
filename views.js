/* CCC Team Portal: List / Thumbnails view toggle (Cristy, Dec 21, 2026).
   "I want the CCC Team Portal to also like, where they can switch if they want the view as a list
   or as thumbnails." ... "Of tabs."

   One small file for every phone, kept apart from the size capped bundles. It watches the screen
   the app draws and, on the Home tab menu and on each tab that shows a collection, puts a
   List / Thumbnails switch above that collection and marks the collection with the chosen view.
   The look of each view is in web/views.css. Each area's choice is kept on the phone under
   ccc.view.<area>, so it stays across reloads. Nothing here talks to the backend. */
(function () {
  "use strict";
  var doc = document, root = window;
  var PREFIX = "ccc.view.";
  var WORDS = {
    en: { group: "View", list: "List", thumbs: "Thumbnails" },
    es: { group: "Vista", list: "Lista", thumbs: "Miniaturas" }
  };

  /* area, the screen (html[data-screen]), the page root, the collections inside it, where the
     switch goes, and the view shown until the person picks one (what the screen looked like before). */
  var AREAS = [
    { area: "home", screen: "home", page: ".home", lists: ".tiles", before: "tiles", fallback: "list" },
    { area: "requests", screen: "requests", page: ".requests", lists: ".req-list", before: "pagehead", fallback: "list" },
    { area: "training", screen: "training", page: ".edu.edu-list", lists: ".edu-list", before: "list", fallback: "list" },
    { area: "values", screen: "values", page: ".cv", lists: ".cv-list", before: "list", fallback: "thumbs" },
    { area: "wall", screen: "wall", page: ".wl.wl-list", lists: "ul.wl-list", before: "list", fallback: "list" },
    { area: "messages", screen: "messages", page: ".msg.is-list", lists: "ul.msg-rows", before: "first", fallback: "list" },
    { area: "status", screen: "status", page: ".status", lists: "ul.st-people", before: "listbox", fallback: "list" },
    { area: "reads", screen: "reads", page: ".rd", lists: ".rd-cards", before: "list", fallback: "thumbs" },
    { area: "divisions", screen: "divisions", page: ".dv-review", lists: "ul.dv-cards", before: "each", fallback: "thumbs" }
  ];

  var memory = {};

  function read(area, fallback) {
    var v = null;
    try { v = root.localStorage.getItem(PREFIX + area); } catch (e) { v = memory[area] || null; }
    if (v === null && memory[area]) v = memory[area];
    return v === "list" || v === "thumbs" ? v : fallback;
  }

  function save(area, v) {
    memory[area] = v;
    try { root.localStorage.setItem(PREFIX + area, v); } catch (e) { /* storage blocked: kept for this visit */ }
  }

  function lang() {
    return doc.documentElement.getAttribute("lang") === "es" ? "es" : "en";
  }

  var SVG = "http://www.w3.org/2000/svg";
  function svg(shapes) {
    var s = doc.createElementNS(SVG, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("fill", "none");
    s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "2");
    s.setAttribute("stroke-linecap", "round");
    s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    shapes.forEach(function (d) {
      var p = doc.createElementNS(SVG, d[0]);
      Object.keys(d[1]).forEach(function (k) { p.setAttribute(k, d[1][k]); });
      s.appendChild(p);
    });
    return s;
  }
  var ICON = {
    list: function () {
      return svg([["path", { d: "M9 6h11" }], ["path", { d: "M9 12h11" }], ["path", { d: "M9 18h11" }],
        ["path", { d: "M4.5 6h.01" }], ["path", { d: "M4.5 12h.01" }], ["path", { d: "M4.5 18h.01" }]]);
    },
    thumbs: function () {
      return svg([["rect", { x: 3.5, y: 3.5, width: 7, height: 7, rx: 1.5 }], ["rect", { x: 13.5, y: 3.5, width: 7, height: 7, rx: 1.5 }],
        ["rect", { x: 3.5, y: 13.5, width: 7, height: 7, rx: 1.5 }], ["rect", { x: 13.5, y: 13.5, width: 7, height: 7, rx: 1.5 }]]);
    }
  };

  function button(area, view) {
    var b = doc.createElement("button");
    b.type = "button";
    b.className = "vt-btn";
    b.setAttribute("data-view", view);
    b.appendChild(ICON[view]());
    var label = doc.createElement("span");
    label.className = "vt-label";
    b.appendChild(label);
    b.addEventListener("click", function () {
      save(area, view);
      apply();
      var again = doc.querySelector('.vt[data-vt="' + area + '"] .vt-btn[data-view="' + view + '"]');
      if (again && again !== b) { try { again.focus({ preventScroll: true }); } catch (e) { again.focus(); } }
    });
    return b;
  }

  function toggle(area) {
    var box = doc.createElement("div");
    box.className = "vt";
    box.setAttribute("data-vt", area);
    box.setAttribute("role", "group");
    box.appendChild(button(area, "list"));
    box.appendChild(button(area, "thumbs"));
    return box;
  }

  function paint(box, area, view) {
    var w = WORDS[lang()];
    if (box.getAttribute("aria-label") !== w.group) box.setAttribute("aria-label", w.group);
    ["list", "thumbs"].forEach(function (v) {
      var b = box.querySelector('.vt-btn[data-view="' + v + '"]');
      var pressed = v === view ? "true" : "false";
      if (b.getAttribute("aria-pressed") !== pressed) b.setAttribute("aria-pressed", pressed);
      var label = b.querySelector(".vt-label");
      if (label.textContent !== w[v]) label.textContent = w[v];
    });
  }

  function mark(list, view) {
    var want = view === "thumbs" ? "vt-thumbs" : "vt-list";
    var other = view === "thumbs" ? "vt-list" : "vt-thumbs";
    if (list.classList.contains(other)) list.classList.remove(other);
    if (!list.classList.contains(want)) list.classList.add(want);
  }

  function slice(list) { return Array.prototype.slice.call(list); }

  function anchors(a, page, lists) {
    if (a.before === "each") return lists.map(function (l) { return l; });
    if (a.before === "tiles" || a.before === "list") return [lists[0]];
    if (a.before === "pagehead") return [lists[0]];
    if (a.before === "first") return [lists[0]];
    if (a.before === "listbox") { var lb = page.querySelector("#st-list"); return lb ? [lb] : []; }
    return [];
  }

  function applyArea(a) {
    var page = doc.querySelector("#app " + a.page);
    var existing = slice(doc.querySelectorAll('.vt[data-vt="' + a.area + '"]'));
    if (!page) { existing.forEach(function (n) { n.parentNode.removeChild(n); }); return; }
    var lists = slice(page.querySelectorAll(a.lists)).filter(function (l) { return page.contains(l); });
    // Messages: only lists that are direct parts of the list screen, never rows inside a thread.
    if (!lists.length) { existing.forEach(function (n) { n.parentNode.removeChild(n); }); return; }
    var view = read(a.area, a.fallback);
    lists.forEach(function (l) { mark(l, view); });
    var spots = anchors(a, page, lists);
    // Drop switches that no longer sit right before their spot (a redraw replaced the page).
    existing.forEach(function (n) {
      if (!spots.some(function (s) { return s.previousSibling === n; })) n.parentNode.removeChild(n);
    });
    spots.forEach(function (s) {
      var box = s.previousSibling;
      if (!(box && box.nodeType === 1 && box.classList.contains("vt") && box.getAttribute("data-vt") === a.area)) {
        box = toggle(a.area);
        s.parentNode.insertBefore(box, s);
      }
      paint(box, a.area, view);
    });
  }

  /* Team wall thumbnails: a tap on a square opens that post in the List view, scrolled to it. A tap
     on the photo, the video or a name keeps doing what it does in the List view. */
  doc.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var cardEl = t.closest(".wl.wl-list ul.wl-list.vt-thumbs > .wl-card");
    if (!cardEl || t.closest("button, a, input, textarea, video")) return;
    var seq = cardEl.getAttribute("data-card");
    save("wall", "list");
    apply();
    var again = seq ? doc.querySelector('.wl-card[data-card="' + seq + '"]') : null;
    if (again) { try { again.scrollIntoView({ block: "start" }); window.scrollBy(0, -70); } catch (x) { /* ignore */ } }
  });

  var queued = false;
  function apply() {
    queued = false;
    var screen = doc.documentElement.getAttribute("data-screen");
    AREAS.forEach(function (a) {
      try { applyArea(a); } catch (e) { /* never break the screen */ }
    });
    return screen;
  }
  function schedule() {
    if (queued) return;
    queued = true;
    (root.requestAnimationFrame || root.setTimeout)(apply);
  }

  function start() {
    apply();
    var mo = new MutationObserver(schedule);
    mo.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-screen", "lang"] });
    var app = doc.getElementById("app");
    if (app) mo.observe(app, { childList: true, subtree: true });
    root.addEventListener("hashchange", schedule);
    root.addEventListener("storage", function (e) {
      if (e.key && e.key.indexOf(PREFIX) === 0) schedule();
    });
  }

  root.CCCViews = {
    apply: apply,
    get: function (area) {
      var a = AREAS.filter(function (x) { return x.area === area; })[0];
      return a ? read(area, a.fallback) : null;
    },
    areas: AREAS.map(function (a) { return a.area; })
  };

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start);
  else start();
})();

/* Holiday backgrounds (POP-179): one row per holiday, both ends included, by the phone's own date.
   web/holiday_theme.js and .css are fetched only inside a window. Test: ?holiday_date=2026-12-25 */
(function () {
  "use strict";
  var doc = document, root = window, CFG = root.CCC_CONFIG || {};
  var WINDOWS = [
    { id: "christmas", from: "12-15", to: "12-26", greeting: "hd_christmas", theme: "hd-christmas" },
    { id: "newyear", from: "12-30", to: "01-02", greeting: "hd_newyear", theme: "hd-newyear" }
  ];
  var forced = null, nodes = [];

  function today() {
    var d = new Date();
    return forced || new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  }
  function find(day) {
    var md = day.slice(5);
    return WINDOWS.filter(function (w) {
      return w.from <= w.to ? md >= w.from && md <= w.to : md >= w.from || md <= w.to;
    })[0];
  }
  function drop() {
    nodes.forEach(function (n) { n.remove(); });
    nodes = [];
  }
  function load() {
    var mine = nodes = [], left = 2;
    ["css", "js"].forEach(function (ext) {
      var css = ext === "css", n = doc.createElement(css ? "link" : "script");
      n.rel = "stylesheet";
      n.onload = function () { if (!--left) { mine.ready = 1; check(); } };
      n.onerror = function () { if (nodes === mine) drop(); };
      n[css ? "href" : "src"] = "holiday_theme." + ext + "?v=" + CFG.APP_VERSION;
      mine.push(doc.head.appendChild(n));
    });
  }
  function check() {
    var day = today(), w = find(day), T = root.CCCHolidayTheme;
    if (!w) { if (T) T.hide(); drop(); } else if (nodes.ready || CFG.BUNDLED) T.show(w, day);
    else if (!nodes.length) load();
  }
  function setDate(day) { forced = isNaN(new Date(day)) ? null : day; check(); }

  root.CCCHoliday = { windows: WINDOWS, today: today, find: find, setDate: setDate };
  doc.addEventListener("visibilitychange", check);
  setInterval(check, 6e4); // midnight, or a lost signal
  setDate((/[?&]holiday_date=(\d{4}-\d\d-\d\d)/.exec(root.location.search) || [])[1]);
})();
