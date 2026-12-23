/* CCC Team Portal: the holiday backgrounds (POP-179, Cristy, Dec 23, 2026).

   Fetched only inside a holiday window. The list of windows and the loader are at the end of
   web/views.js, which calls show(window, day) and hide(). Everything is drawn here with inline SVG and
   web/holiday_theme.css: no pictures, no other host. The art is one layer behind the page that nobody
   can tap and a screen reader never reads. The greeting is one line above the screen.

   A new holiday: one row in WINDOWS (web/views.js), its words in WORDS and its art in SCENES, by id.

   It shows on the sign in screens. On home only the greeting shows, on the first visit of that holiday
   on this phone. Nothing here talks to the backend. */
(function () {
  "use strict";
  var doc = document, root = window, html = doc.documentElement;
  if (root.CCCHolidayTheme) return;

  var WORDS = {
    hd_christmas: ["Merry Christmas", "¡Feliz Navidad!"],
    hd_christmas_sub: ["Warm wishes from your CCC family", "Con cariño, de tu familia CCC"],
    hd_newyear: ["Happy New Year", "¡Feliz Año Nuevo!"],
    hd_newyear_sub: ["Wishing you health, joy and light", "Te deseamos salud, alegría y luz"]
  };
  var SIGN_IN = { login: 1, choose: 1, verify: 1 };
  var SEEN = "ccc.holiday.seen";
  var NS = "http://www.w3.org/2000/svg";
  var ids = 0;

  function t(key) { return WORDS[key][html.getAttribute("lang") === "es" ? 1 : 0]; }

  function div(cls, kids) {
    var n = doc.createElement("div");
    n.className = cls;
    (kids || []).forEach(function (k) { n.appendChild(k); });
    return n;
  }
  /* One SVG shape: s("path", "class", {d: ...}, [children]). */
  function s(tag, cls, attrs, kids) {
    var n = doc.createElementNS(NS, tag);
    if (cls) n.setAttribute("class", cls);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (k) { n.appendChild(k); });
    return n;
  }
  function art(cls, box, kids, attrs) {
    var n = s("svg", cls, attrs, kids);
    n.setAttribute("viewBox", box);
    n.setAttribute("aria-hidden", "true");
    n.setAttribute("focusable", "false");
    return n;
  }
  function path(cls, d) { return s("path", cls, { d: d }); }
  function circle(cls, x, y, r) { return s("circle", cls, { cx: x, cy: y, r: r }); }
  /* A top to bottom gradient. The colors are the classes hd-<name>1 and hd-<name>2 in the CSS. */
  function shade(id, name) {
    return s("linearGradient", "", { id: id, x1: 0, y1: 0, x2: 0.35, y2: 1 },
      [s("stop", "hd-" + name + "1", { offset: 0 }), s("stop", "hd-" + name + "2", { offset: 1 })]);
  }

  /* A cut diamond with its light, around x, y. */
  function diamond(x, y, r, n) {
    var w = r * 0.8;
    return s("g", "", { transform: "translate(" + x + "," + y + ")" }, [
      path("hd-gem", "M0," + -r + "L" + w + ",0L0," + r + "L" + -w + ",0Z"),
      path("hd-gem-face", "M0," + -r + "L" + w + ",0L0,0Z"),
      path("hd-spark hd-d" + n % 5, star(r * 1.9, 4, 0.13))
    ]);
  }
  /* A star of n points around 0,0. */
  function star(r, n, inner) {
    var d = "", i, a, k;
    for (i = 0; i < n * 2; i++) {
      a = Math.PI * i / n;
      k = i % 2 ? r * inner : r;
      d += (i ? "L" : "M") + (Math.sin(a) * k).toFixed(1) + "," + (-Math.cos(a) * k).toFixed(1);
    }
    return d + "Z";
  }

  /* ---- Christmas ---- */
  var GEMS = [[100, 76, 4], [82, 108, 4.5], [119, 112, 4], [101, 138, 5], [66, 166, 4.5], [138, 164, 5], [92, 186, 4.5],
    [118, 208, 5], [52, 226, 5], [80, 238, 4.5], [148, 232, 5], [112, 252, 4.5]];

  function tree(cls) {
    var id = "hd-tree" + (++ids), kids = [s("defs", "", {}, [shade(id, "tree")]),
      s("ellipse", "hd-shadow", { cx: 100, cy: 291, rx: 74, ry: 7 }),
      path("hd-trunk", "M89,258H111L114,291H86Z")];
    // From the bottom up: top, foot, half width.
    [[118, 262, 88], [72, 200, 69], [32, 138, 49]].forEach(function (b) {
      var top = b[0], y = b[1], w = b[2], k = (y - top) * 0.62 + top;
      var edge = "Q" + 100 + "," + (y + 17) + " " + (100 - w) + "," + y;
      kids.push(s("path", "", { fill: "url(#" + id + ")", d: "M100," + top + "Q" + (100 + w * 0.34) + "," + k + " " +
        (100 + w) + "," + y + edge + "Q" + (100 - w * 0.34) + "," + k + " 100," + top + "Z" }));
      kids.push(path("hd-frost", "M" + (100 + w) + "," + y + edge));
      kids.push(path("hd-garland", "M" + (100 - w * 0.52) + "," + (y - 30) + "Q" + 104 + "," + (y + 4) + " " + (100 + w * 0.4) + "," + (y - 42)));
    });
    GEMS.forEach(function (g, i) { kids.push(diamond(g[0], g[1], g[2] * 1.35, i)); });
    kids.push(s("g", "", { transform: "translate(100,28)" }, [
      circle("hd-halo", 0, 0, 25), path("hd-gold", star(19, 8, 0.42)), path("hd-gem-face", star(9, 4, 0.3))]));
    return art("hd-tree " + cls, "0 0 200 300", kids);
  }

  function santaHead() {
    return [
      path("hd-skin", "M15,34a17,17 0 0 0 34,0V28H15Z"),
      path("hd-white", "M13,33C10,50 20,61 32,61S54,50 51,33C48,40 43,41 39,39.500Q32,36 25,39.500C21,41 16,40 13,33Z"),
      path("hd-white hd-tache", "M32,40C28,37 21,39 19,43C24,47 30,46 32,43C34,46 40,47 45,43C43,39 36,37 32,40Z"),
      circle("hd-ink", 25.5, 32.5, 1.8), circle("hd-ink", 38.5, 32.5, 1.8),
      circle("hd-blush", 21, 37, 2.6), circle("hd-blush", 43, 37, 2.6),
      circle("hd-nose", 32, 37, 2.8),
      path("hd-red", "M14,26C15,9 28,2 40,5C50,7 56,16 57,27C52,20 49,18 46,18L50,27Z"),
      s("rect", "hd-white", { x: 10, y: 22.500, width: 44, height: 8, rx: 4 }),
      circle("hd-white", 57, 29, 5)
    ];
  }

  function santa(cls) {
    return art("hd-santa " + cls, "0 0 120 160", [
      s("ellipse", "hd-shadow", { cx: 62, cy: 153, rx: 48, ry: 5 }),
      path("hd-sack", "M12,96C2,120 6,148 26,150H52V84C36,78 20,80 12,96Z"),
      path("hd-garland", "M20,88Q32,95 46,86"),
      path("hd-ink", "M42,136H60V151H37Q36,143 42,143ZM66,136H84Q90,143 89,151H66Z"),
      path("hd-red", "M38,76Q63,62 88,76L96,136Q63,146 30,136Z"),
      path("hd-white", "M29,130Q63,141 97,130L98,139Q63,150 28,139ZM59,76H67V136H59Z"),
      path("hd-ink", "M34,107Q63,115 92,107L93,116Q63,124 33,116Z"),
      s("rect", "hd-gold", { x: 55, y: 108, width: 16, height: 13, rx: 2.500 }),
      s("g", "hd-wave", {}, [
        path("hd-red", "M82,78Q100,76 104,54L115,58Q112,90 90,96Z"),
        path("hd-white", "M101,51L117,56L115,63L100,58Z"), circle("hd-ink", 110, 47, 7)]),
      path("hd-red", "M44,78Q28,90 30,108L42,110Q43,98 53,92Z"), circle("hd-ink", 36, 112, 6.5),
      s("g", "", { transform: "translate(27,18)scale(1.12)" }, santaHead())
    ]);
  }

  function flake() {
    var kids = [], i;
    for (i = 0; i < 6; i++) kids.push(s("path", "", { d: "M0,0V-9M0,-5.500L2.600,-8M0,-5.500L-2.600,-8", transform: "rotate(" + i * 60 + ")" }));
    return art("hd-flake", "-10 -10 20 20", kids);
  }

  /* Even spread without a random number, so the same phone always draws the same sky. */
  function spread(i, by) { return (i * by) % 1; }

  function snow(count) {
    var out = [], i, fall, size;
    for (i = 0; i < count; i++) {
      size = i % 3 ? 4 + spread(i, 0.37) * 5 : 12 + spread(i, 0.71) * 9;
      fall = div("hd-fall", [i % 3 ? div("hd-dot") : flake()]);
      fall.style.left = (spread(i + 0.5, 0.618) * 98).toFixed(1) + "%";
      fall.style.width = fall.firstChild.style.height = size.toFixed(1) + "px";
      fall.style.setProperty("--y", (spread(i + 0.3, 0.377) * 96).toFixed(1) + "%");
      fall.style.animationDuration = (17 + spread(i, 0.53) * 15).toFixed(1) + "s";
      fall.style.animationDelay = (-spread(i, 0.29) * 32).toFixed(1) + "s";
      out.push(fall);
    }
    return out;
  }

  function hills() {
    return art("hd-hills", "0 0 400 120", [
      path("hd-hill-far", "M0,46Q90,6 210,34T400,22V120H0Z"), path("hd-hill", "M0,62Q120,32 240,56T400,50V120H0Z")
    ], { preserveAspectRatio: "none" });
  }

  /* ---- New Year's ---- */
  function burst(tone, n) {
    var rays = [], i, a, x, y, r;
    for (i = 0; i < 24; i++) {
      a = Math.PI * i / 12;
      r = i % 2 ? 58 : 86;
      x = Math.sin(a);
      y = -Math.cos(a);
      rays.push(path("", "M" + (x * r * 0.32).toFixed(1) + "," + (y * r * 0.32).toFixed(1) + "L" + (x * r).toFixed(1) + "," + (y * r).toFixed(1)));
      rays.push(circle("hd-tip", (x * (r + 7)).toFixed(1), (y * (r + 7)).toFixed(1), i % 2 ? 2 : 2.8));
    }
    rays.push(path("hd-tip", star(15, 4, 0.2)));
    return art("hd-burst hd-is-" + tone + " hd-b" + n, "-100 -100 200 200", [s("g", "", {}, rays)]);
  }

  function glitter(count) {
    var out = [], i, n;
    for (i = 0; i < count; i++) {
      n = art("hd-glint hd-d" + i % 5 + (i % 3 ? "" : " hd-is-silver"), "-10 -10 20 20", [path("hd-tip", star(9, 4, 0.18))]);
      n.style.left = (spread(i + 0.5, 0.618) * 96).toFixed(1) + "%";
      n.style.top = (spread(i + 0.4, 0.377) * 94).toFixed(1) + "%";
      n.style.width = n.style.height = (7 + spread(i, 0.71) * 9).toFixed(1) + "px";
      out.push(n);
    }
    return out;
  }

  /* back: the whole background. mark: the two small drawings beside the greeting. */
  var SCENES = {
    christmas: {
      back: function () {
        return [hills(), tree("hd-t1"), tree("hd-t2"), tree("hd-t3"), tree("hd-t4"), santa("hd-s1")].concat(snow(26));
      },
      mark: function () { return [art("hd-mark", "4 0 60 62", santaHead()), tree("hd-mark")]; }
    },
    newyear: {
      back: function () {
        return [div("hd-glow")].concat(["gold", "silver", "champagne", "gold", "champagne", "silver"].map(burst), glitter(18));
      },
      mark: function () { return [burst("gold", "m"), burst("silver", "m")]; }
    }
  };

  var now = null, layer = null, banner = null, homeKey = "", watch = null;

  function remove(n) { if (n && n.parentNode) n.parentNode.removeChild(n); return null; }

  /* The holiday and the year it started in, so January 2 is still the same New Year's. */
  function keyOf(w, day) {
    var year = Number(day.slice(0, 4));
    return w.id + "." + (w.from > w.to && day.slice(5) <= w.to ? year - 1 : year);
  }
  /* The greeting on home: the first visit to home of each holiday, until the person leaves home. */
  function homeTurn() {
    var key = keyOf(now.w, now.day), seen = null;
    if (homeKey === key) return true;
    try { seen = root.localStorage.getItem(SEEN); } catch (e) { /* storage blocked */ }
    if (seen === key || homeKey === "left." + key) return false;
    homeKey = key;
    try { root.localStorage.setItem(SEEN, key); } catch (e) { /* storage blocked: once a visit */ }
    return true;
  }

  function drawBanner(place) {
    var app = doc.getElementById("app"), marks, words, hi, sub;
    if (!app) return;
    if (!banner) {
      marks = SCENES[now.w.id].mark();
      words = div("hd-words");
      hi = words.appendChild(doc.createElement("p"));
      hi.className = "hd-hi";
      sub = words.appendChild(doc.createElement("p"));
      sub.className = "hd-sub";
      banner = div("hd-banner", [marks[0], words, marks[1]]);
      app.parentNode.insertBefore(banner, app);
    }
    banner.setAttribute("data-place", place);
    banner.querySelector(".hd-hi").textContent = t(now.w.greeting);
    banner.querySelector(".hd-sub").textContent = t(now.w.greeting + "_sub");
  }

  function draw() {
    var screen = html.getAttribute("data-screen"), signIn = !!SIGN_IN[screen];
    if (!now) return;
    if (screen !== "home" && homeKey && homeKey.indexOf("left.") !== 0) homeKey = "left." + homeKey;
    if (signIn && !layer) {
      layer = div("hd-layer " + now.w.theme, SCENES[now.w.id].back());
      layer.setAttribute("aria-hidden", "true");
      doc.body.insertBefore(layer, doc.body.firstChild);
      html.setAttribute("data-holiday", now.w.id);
    } else if (!signIn) clearLayer();
    if (signIn || (screen === "home" && homeTurn())) drawBanner(signIn ? "login" : "home");
    else banner = remove(banner);
  }
  function clearLayer() {
    layer = remove(layer);
    html.removeAttribute("data-holiday");
  }

  function hide() {
    if (watch) watch.disconnect();
    watch = now = null;
    clearLayer();
    banner = remove(banner);
  }

  function show(w, day) {
    if (!SCENES[w.id]) return hide();
    if (now && now.w !== w) hide();
    now = { w: w, day: day };
    if (!watch) {
      watch = new MutationObserver(draw);
      watch.observe(html, { attributes: true, attributeFilter: ["data-screen", "lang"] });
    }
    draw();
  }

  /* On a phone's very first visit these two files arrive before the service worker looks after the page,
     so they are asked for once more when it does, and it keeps them for a day with no signal. */
  function keep() {
    var sw = root.navigator.serviceWorker, mine = (doc.currentScript && doc.currentScript.src) || "";
    if (!sw || !root.caches || !/holiday_theme\.js/.test(mine)) return;
    function save() {
      if (!sw.controller) return;
      [mine, mine.replace("theme.js", "theme.css")].forEach(function (url) {
        root.caches.match(url).then(function (hit) { return hit || root.fetch(url); }).catch(function () { /* next time */ });
      });
    }
    save();
    sw.addEventListener("controllerchange", save);
  }

  root.CCCHolidayTheme = { show: show, hide: hide };
  try { keep(); } catch (e) { /* offline support is optional */ }
})();
