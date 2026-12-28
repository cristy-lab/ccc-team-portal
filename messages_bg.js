/* CCC Team Portal Messages, chat backgrounds (Cristy, December 28, 2026). Loaded before messages.js.
 * Each person picks their own. The choice stays on that phone, so nobody else sees it and the backend is unchanged.
 * The pictures are original art, drawn here as SVG from a fixed seed, so they always look the same and nothing is downloaded. */
(function (root) {
  "use strict";
  var W = 900, H = 1800, made = {};
  var ART = ["logo", "diamonds", "stars", "flowers", "sunset"];
  var WORDS = {
    open: ["Background", "Fondo"], title: ["Chat background", "Fondo del chat"],
    mine: ["Only you can see the background you pick.", "Solo usted ve el fondo que elija."],
    all: ["All my chats", "Todos mis chats"], one: ["Only this chat", "Solo este chat"], where: ["Where to use it", "Dónde usarlo"], done: ["Done", "Listo"],
    plain: ["Plain", "Sin fondo"], logo: ["Cristal Clear", "Cristal Clear"], diamonds: ["Diamonds", "Diamantes"],
    stars: ["Starry night", "Noche estrellada"], flowers: ["Flowers", "Flores"], sunset: ["Beach sunset", "Atardecer en la playa"]
  };

  /* ---- The art ---- */
  var seed = 1;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function ran(a, b) { return a + rnd() * (b - a); }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function n(v) { return String(Math.round(v * 10) / 10); }
  function many(k, fn) { var s = "", i; for (i = 0; i < k; i++) s += fn(i); return s; }
  function stops(a) { return a.map(function (x) { return '<stop offset="' + x[0] + '" stop-color="' + x[1] + '" stop-opacity="' + (x[2] === undefined ? 1 : x[2]) + '"/>'; }).join(""); }
  function lin(id, a, x, y) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (x || 0) + '" y2="' + (y === undefined ? 1 : y) + '">' + stops(a) + "</linearGradient>"; }
  function rad(id, a, r) { return '<radialGradient id="' + id + '"' + (r ? ' gradientUnits="userSpaceOnUse" cx="0" cy="0" r="' + r + '"' : "") + ">" + stops(a) + "</radialGradient>"; }
  function glow(id, c, o) { return rad(id, [[0, c, o], [1, c, 0]]); }
  function path(d, more) { return '<path d="' + d + '" ' + (more || "") + "/>"; }
  function disc(x, y, r, fill, more) { return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="' + fill + '" ' + (more || "") + "/>"; }
  function oval(x, y, a, b, fill, more) { return '<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(a) + '" ry="' + n(b) + '" fill="' + fill + '" ' + (more || "") + "/>"; }
  function use(id, x, y, s, r, more) { return '<use href="#' + id + '" transform="translate(' + n(x) + " " + n(y) + ") rotate(" + n(r || 0) + ") scale(" + (Math.round((s || 1) * 100) / 100) + ')" ' + (more || "") + "/>"; }
  function sky(id) { return '<rect width="900" height="1800" fill="url(#' + id + ')"/>'; }
  var SPARK = '<path id="s" d="M0-10C1-2.4 2.4-1 10 0 2.4 1 1 2.4 0 10-1 2.4-2.4 1-10 0-2.4-1-1-2.4 0-10z"/>';
  // The cut diamond of the brand: peach and light blue on top, blue below.
  var GEM = '<g id="g">' + [["-95-55L-60-100-40-55", "#F9B596"], ["-60-100H-20L-40-55", "#B7DFFD"], ["-40-55L-20-100 0-55", "#F6A078"], ["-20-100H20L0-55", "#D8EEFE"],
    ["0-55L20-100 40-55", "#F9B596"], ["20-100H60L40-55", "#82CAFB"], ["40-55L60-100 95-55", "#F28E62"], ["-95-55H-40L0 55", "#82CAFB"], ["-40-55H0V55", "#6BA9F8"],
    ["0-55H40L0 55", "#4F86E0"], ["40-55H95L0 55", "#3A66C4"]].map(function (f) { return path("M" + f[0] + "z", 'fill="' + f[1] + '"'); }).join("") +
    path("M-60-100H60L95-55 0 55-95-55zM-95-55H95M-60-100L-40-55-20-100 0-55 20-100 40-55 60-100M-40-55L0 55 40-55M0-55V55", 'fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" stroke-linejoin="round"') + "</g>";

  var DRAW = {
    /* Pearl with the sweep of the logo. The logo itself is the picture file, laid over it in messages.css. */
    logo: function (night) {
      seed = 77;
      var d = lin("b", night ? [[0, "#262080"], [0.5, "#17134E"], [1, "#0E0B34"]] : [[0, "#DCEEFE"], [0.42, "#FFFDFC"], [0.62, "#FFFDFC"], [1, "#FCDFD0"]], 0.5) + glow("u", "#82CAFB", night ? 0.3 : 0.6) + glow("p", "#F6A078", night ? 0.28 : 0.5) + SPARK + GEM +
        lin("x", [[0, "#4F86E0", 0], [0.45, "#6BA9F8", 0.6], [1, "#82CAFB", 0.05]], 1, 0) + lin("y", [[0, "#F6A078", 0.05], [0.55, "#F6A078", 0.62], [1, "#F6A078", 0]], 1, 0);
      var b = sky("b") + disc(860, 150, 520, "url(#u)") + disc(30, 1680, 580, "url(#p)");
      // Faint facets, like light through a stone.
      b += '<g stroke="#6BA9F8" stroke-opacity=".13" fill="none">' + many(8, function (r) { return many(6, function (c) {
        var x = c * 180 + (r % 2 ? 90 : 0) - 90, y = r * 260 - 60; return path("M" + x + " " + y + "l90 130 90-130M" + (x + 90) + " " + (y + 130) + "l-90 130M" + (x + 90) + " " + (y + 130) + "l90 130"); }); }) + "</g>";
      b += '<g transform="translate(450 800)">' + path("M-620 150C-480-330 330-560 640-250 300-470-400-260-620 150z", 'fill="url(#y)"') + path("M620-120C560 330-300 560-650 330-280 480 440 250 620-120z", 'fill="url(#x)"') +
        path("M-640 230C-560-250 260-520 660-330", 'fill="none" stroke="#F6A078" stroke-opacity=".4" stroke-width="2"') + path("M640-20C500 420-260 620-660 420", 'fill="none" stroke="#6BA9F8" stroke-opacity=".45" stroke-width="2"') + "</g>";
      [[130, 210, 0.62, -14], [760, 330, 0.8, 12], [690, 1330, 0.95, -10], [190, 1440, 1.15, 12], [560, 1660, 0.62, 16]].forEach(function (a) { b += use("g", a[0], a[1], a[2], a[3], 'opacity=".36"'); });
      return [d, b + many(34, function (i) { return use("s", ran(20, 880), ran(20, 1780), pick([0.7, 1, 1.5, 2.2]), 0, 'opacity=".7" fill="' + (i % 2 ? "#F6A078" : "#6BA9F8") + '"'); })];
    },

    /* Navy facets, as if from inside a cut stone, with loose diamonds. */
    diamonds: function () {
      seed = 4242;
      var P = [], T = [], i, j, nx = 6, ny = 11, all = "";
      for (i = 0; i <= nx; i++) for (P[i] = [], j = 0; j <= ny; j++) P[i][j] = [i * W / nx + (i && i < nx ? ran(-52, 52) : 0), j * H / ny + (j && j < ny ? ran(-52, 52) : 0)];
      for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) {
        var a = P[i][j], c = P[i + 1][j], e = P[i + 1][j + 1], g = P[i][j + 1];
        T.push.apply(T, (i + j) % 2 ? [[a, c, e], [a, e, g]] : [[a, c, g], [c, e, g]]);
      }
      var d = lin("b", [[0, "#2B2490"], [0.5, "#1B175A"], [1, "#0E0B34"]], 0.5) + glow("u", "#6BA9F8", 0.55) + glow("p", "#F6A078", 0.4) + SPARK + GEM, b = sky("b");
      T.forEach(function (t) {
        var s = "M" + t.map(function (q) { return n(q[0]) + " " + n(q[1]); }).join("L") + "z", q = rnd(), dark = q >= 0.72 && q < 0.92;
        all += s;
        b += path(s, 'fill="' + (q < 0.5 ? "#82CAFB" : q < 0.72 ? "#fff" : dark ? "#080626" : "#F6A078") + '" fill-opacity="' + (Math.round(ran(0.015, 0.13) * (dark ? 1800 : 1000)) / 1000) + '"');
      });
      b += path(all, 'fill="none" stroke="#A9D3FB" stroke-opacity=".17"') + disc(760, 300, 430, "url(#u)") + disc(120, 1400, 470, "url(#p)") + disc(760, 1640, 380, "url(#u)");
      [[715, 330, 1.75, 14, 0.95], [170, 560, 0.8, -18, 0.75], [560, 760, 0.5, 22, 0.55], [190, 1240, 1.35, -12, 0.9], [735, 1050, 0.72, -8, 0.65], [680, 1560, 1.55, 10, 0.92], [330, 1660, 0.55, 16, 0.55], [330, 190, 0.55, -14, 0.6]]
        .forEach(function (x) { b += use("g", x[0], x[1], x[2], x[3], 'opacity="' + x[4] + '"'); });
      b += many(46, function () { return use("s", ran(10, 890), ran(10, 1790), pick([0.35, 0.45, 0.6, 0.9, 1.3]), 0, 'opacity="' + pick([0.4, 0.6, 0.85]) + '" fill="' + pick(["#fff", "#CFE8FD", "#FCD9C8"]) + '"'); });
      [[820, 190, 3.4], [282, 1118, 2.8], [832, 1418, 3], [234, 484, 1.8]].forEach(function (x) { b += use("s", x[0], x[1], x[2], 0, 'fill="#fff"'); });
      return [d, b];
    },

    stars: function () {
      seed = 2323;
      var d = lin("b", [[0, "#0B0A2E"], [0.38, "#1F1A66"], [0.66, "#4A3A97"], [0.84, "#B0709F"], [0.95, "#F6A078"]]) + glow("v", "#9C8CF0", 0.42) + glow("c", "#82CAFB", 0.32) + glow("h", "#FFF6E3", 0.5) +
        lin("t", [[0, "#fff", 0], [1, "#fff", 1]], 1, 0) + SPARK + lin("x", [[0, "#6A4C96"], [1, "#3B2E7C"]]) + lin("y", [[0, "#3C2F80"], [1, "#1F1A5C"]]) + lin("z", [[0, "#1C1852"], [1, "#0B092B"]]), b = sky("b"), G = {};
      [[180, 1010, 330, 150, "v"], [420, 760, 360, 170, "v"], [640, 520, 350, 165, "c"], [820, 270, 330, 170, "v"], [330, 880, 240, 90, "c"], [720, 420, 230, 90, "c"]].forEach(function (a) {
        b += oval(a[0], a[1], a[2], a[3], "url(#" + a[4] + ")", 'transform="rotate(-48 ' + a[0] + " " + a[1] + ')"'); });
      function dot(x, y, r, o) { var k = pick(["#fff", "#CFE8FD", "#FFE3D2"]) + "|" + o + "|" + r; G[k] = (G[k] || "") + "M" + n(x) + " " + n(y) + "h0"; }
      function off() { return (rnd() + rnd() + rnd() - 1.5) * 150; }
      many(430, function () { var q = rnd(); dot(80 + q * 820 + off(), 1130 - q * 960 + off(), pick([1.6, 2.2, 3]), pick([0.45, 0.75])); return ""; });
      many(230, function () { dot(ran(0, W), ran(0, 1330), pick([2, 3, 4.2]), pick([0.5, 0.9])); return ""; });
      Object.keys(G).forEach(function (k) { var q = k.split("|"); b += path(G[k], 'stroke="' + q[0] + '" stroke-opacity="' + q[1] + '" stroke-width="' + q[2] + '" stroke-linecap="round" fill="none"'); });
      [[130, 200, 2], [300, 530, 1.3], [520, 170, 1.6], [760, 760, 1.8], [130, 760, 1.1], [610, 960, 1.3], [400, 1180, 1.5], [830, 1080, 1.1], [80, 1180, 1.2]].forEach(function (a) { b += use("s", a[0], a[1], a[2], 0, 'fill="#fff"'); });
      b += disc(700, 300, 210, "url(#h)") + path("M742 236A72 72 0 1 0 768 340 60 60 0 1 1 742 236z", 'fill="#FFF3DA"') +
        '<g transform="rotate(28 250 330)">' + path("M90 330L330 327.5A2.5 2.5 0 0 1 330 332.500z", 'fill="url(#t)"') + disc(331, 330, 4, "#fff") + "</g>";
      function ridge(y, a) { return "M0 1800V" + n(y) + many(14, function (k) { return "L" + n((k + 1) * W / 14) + " " + n(y + ran(-a, a) * (k % 2 ? 1 : -0.6)); }) + "V1800z"; }
      b += path(ridge(1490, 80), 'fill="url(#x)"') + path(ridge(1600, 60), 'fill="url(#y)"');
      var x = 0, p = "M0 1800V1725";
      while (x < W) {
        var w = ran(24, 46), h = ran(60, 150), q = 1730 + 20 * Math.sin(x / 140);
        p += "L" + n(x + w * 0.2) + " " + n(q - h * 0.35) + "L" + n(x + w / 2) + " " + n(q - h) + "L" + n(x + w * 0.8) + " " + n(q - h * 0.35) + "L" + n(x + w) + " " + n(q);
        x += w;
      }
      return [d, b + path(p + "V1800z", 'fill="url(#z)"')];
    },

    flowers: function (night) {
      seed = 99;
      function petal(w, l, c) { return "M0 0C" + [n(w), n(-l * 0.25), n(w * 1.02), n(-l * 0.98), 0, n(-l * (1 - c)), n(-w * 1.02), n(-l * 0.98), n(-w), n(-l * 0.25), 0, 0].join(" ") + "z"; }
      var d = lin("b", night ? [[0, "#241E6E"], [0.5, "#17134E"], [1, "#100D3A"]] : [[0, "#FFF8F4"], [0.5, "#FFFDFB"], [1, "#F1F7FE"]], 0.4) + glow("u", "#F9C6AD", night ? 0.22 : 0.5) + glow("v", "#B7DFFD", night ? 0.24 : 0.55) + lin("l", [[0, "#A9C9AE"], [1, "#5F9077"]]) + lin("m", [[0, "#BFD9DB"], [1, "#7BA6B4"]]);
      // A full bloom: four rings of petals, darker at the heart, with a gold center.
      [["A", ["#E77F6C", "#F8B9A4", "#FEE6DC"], "#C9604F"], ["B", ["#5E8FE0", "#A9CDF9", "#E6F2FE"], "#3F6FC0"], ["C", ["#F3B79E", "#FCE6DB", "#FFFDFB"], "#DE9A7E"]].forEach(function (f) {
        var s = "";
        [[8, 46, 104], [7, 38, 82], [6, 29, 60], [5, 20, 40]].forEach(function (r, k) {
          var o = ran(0, 50);
          d += rad(f[0] + k, [[0.05, f[1][0]], [0.6, f[1][1]], [1, f[1][2]]], r[2] + 2);
          s += many(r[0], function (i) { return path(petal(r[1] * ran(0.92, 1.08), r[2] * ran(0.93, 1.07), 0.07), 'transform="rotate(' + n(o + i * 360 / r[0] + ran(-5, 5)) + ')" fill="url(#' + f[0] + k + ')" stroke="' + f[2] + '" stroke-opacity=".35"'); });
        });
        d += '<g id="' + f[0] + '">' + s + many(13, function () { var a = ran(0, 6.28), r = ran(2, 13); return disc(r * Math.cos(a), r * Math.sin(a), 2.4, "#D9A441"); }) + "</g>";
      });
      [["D", "#FBD3C4", "#E08E76"], ["E", "#CFE4FC", "#6BA9F8"]].forEach(function (f) {
        d += '<g id="' + f[0] + '">' + many(5, function (k) { return path(petal(19, 44, 0.1), 'transform="rotate(' + k * 72 + ')" fill="' + f[1] + '" stroke="' + f[2] + '" stroke-opacity=".5"'); }) + disc(0, 0, 7, "#E7B65C") + disc(0, 0, 3.5, "#C98F2F") + "</g>"; });
      [["L", "l"], ["K", "m"]].forEach(function (f) {
        d += '<g id="' + f[0] + '">' + path("M0 0C24-26 26-78 0-122C-26-78-24-26 0 0z", 'fill="url(#' + f[1] + ')"') + path("M0 0V-108M0-30L12-46M0-30L-12-46M0-56L13-72M0-56L-13-72", 'stroke="#fff" stroke-opacity=".5" fill="none" stroke-width="1.4"') + "</g>"; });
      d += '<g id="T">' + path("M0 0C10-60-8-120 14-190", 'stroke="#8DB09A" stroke-width="3" fill="none" stroke-linecap="round"') + many(7, function (k) {
        var s = k % 2 ? 1 : -1, x = 5 * Math.sin(k) + k * 1.6 + 14 * s, y = -28 - k * 25; return oval(x, y, 7, 15, k % 3 ? "#9CC0A6" : "#B9D5C0", 'transform="rotate(' + 48 * s + " " + n(x) + " " + y + ')"'); }) + "</g>" +
        '<g id="G">' + path("M0 0C-6-50 14-90 4-150M0-60C16-74 26-86 30-112M2-80C-14-92-20-108-24-126", 'stroke="#C99B45" stroke-width="2" fill="none"') + disc(4, -154, 6, "#E4BE74") + disc(31, -116, 5, "#E4BE74") + disc(-25, -130, 5, "#E4BE74") + "</g>";
      var b = sky("b") + disc(880, 140, 520, "url(#u)") + disc(20, 1700, 600, "url(#v)") + disc(60, 700, 330, "url(#u)", 'opacity=".5"');
      // One spray at the top right, one at the bottom left: leaves first, flowers over them.
      ["L 760 70 1.5 -118", "L 690 150 1.25 -150", "L 880 330 1.5 178", "L 800 360 1.2 -160", "K 610 90 1.2 -100", "K 860 470 1.2 170", "T 640 60 1.3 -95", "T 850 400 1.3 186", "G 700 190 1.2 -140", "G 780 330 1.1 -168",
        "B 858 300 1.15 0", "C 650 56 1.1 20", "A 800 130 1.75 12", "D 700 250 1.1 10", "E 560 60 .95 30", "D 872 452 1.05 40",
        "L 130 1700 1.6 58", "L 210 1640 1.3 30", "L 20 1460 1.5 4", "L 100 1450 1.2 24", "K 300 1730 1.25 74", "K 40 1330 1.2 -6", "T 280 1760 1.35 84", "T 50 1400 1.35 6", "G 205 1610 1.2 40", "G 120 1480 1.1 14",
        "A 44 1500 1.2 40", "C 262 1748 1.15 0", "B 112 1660 1.75 20", "E 208 1556 1.1 0", "D 372 1764 1 20", "E 34 1348 1.05 50"].forEach(function (s) { var a = s.split(" "); b += use(a[0], +a[1], +a[2], +a[3], +a[4]); });
      return [d, b + many(20, function () { return path(petal(13, 30, 0), 'transform="translate(' + n(ran(40, 860)) + " " + n(ran(420, 1420)) + ") rotate(" + n(ran(0, 359)) + ") scale(" + n(ran(0.6, 1.2)) + ')" fill="' + pick(["#F8B9A4", "#FBD3C4", "#B9D6FA", "#D7E9FD"]) + '" opacity=".55"'); })];
    },

    sunset: function () {
      seed = 3131;
      var d = lin("b", [[0, "#3A2C86"], [0.2, "#7A4FA0"], [0.4, "#E07F93"], [0.56, "#F9AE82"], [0.68, "#FFDDA6"]]) + rad("h", [[0, "#FFF4CF", 0.95], [0.35, "#FFD79A", 0.5], [1, "#FFC58A", 0]]) + lin("z", [[0, "#FFFBE8"], [1, "#FFC271"]]);
      var dots = many(60, function () { return "M" + n(ran(0, W)) + " " + n(ran(0, 420)) + "h0"; });
      var b = sky("b") + path(dots, 'stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"') + disc(560, 1090, 620, "url(#h)") + disc(560, 1090, 118, "url(#z)");
      [[250, 640, 330, 15, "#FFD3B8", 0.55], [420, 672, 240, 10, "#FFE4CC", 0.6], [740, 790, 280, 13, "#FFE0C2", 0.6], [170, 850, 240, 11, "#FFE9D2", 0.55], [640, 470, 300, 14, "#F0A6B8", 0.4], [120, 420, 220, 11, "#D893BE", 0.4], [800, 985, 200, 9, "#FFF0D6", 0.7], [330, 1000, 190, 8, "#FFF0D6", 0.6]]
        .forEach(function (a) { b += oval(a[0], a[1], a[2], a[3], a[4], 'opacity="' + a[5] + '"'); });
      b += path("M300 760q14-16 28 0q14-16 28 0M372 720q10-12 20 0q10-12 20 0M250 808q9-11 18 0q9-11 18 0", 'fill="none" stroke="#4B3488" stroke-width="4" stroke-linecap="round"') +
        path("M0 1212C90 1150 170 1166 250 1196S380 1212 420 1216V1260H0z", 'fill="#A5689F"') + path("M640 1218C720 1190 800 1172 900 1184V1260H640z", 'fill="#B8719C"');
      [[1214, 5, 300, "#F2A48E", "#C97A98"], [1300, 11, 360, "#C777A0", "#8D5CA6"], [1400, 15, 430, "#8A5AAA", "#5A4699"], [1520, 19, 520, "#594698", "#372C7C"], [1650, 22, 620, "#352A78", "#1B175A"]].forEach(function (a, k) {
        var half = a[2] / 2;
        d += lin("w" + k, [[0, a[3]], [0.5, a[4]]]);
        b += path("M0 1800V" + a[0] + many(Math.ceil(W / half) + 1, function (i) { return "q" + n(half / 2) + " " + (i % 2 ? a[1] : -a[1]) + " " + n(half) + " 0"; }) + "V1800z", 'fill="url(#w' + k + ')"');
        if (k < 4) b += many(5 - k, function (j) { var w = (150 - 20 * k) * ran(0.5, 1); return path("M" + n(560 - w / 2 + ran(-26, 26)) + " " + (a[0] + 20 + j * 15) + "h" + n(w), 'stroke="#FFEFC2" stroke-opacity="' + (0.75 - k * 0.15) + '" stroke-width="' + (4 + k) + '" stroke-linecap="round"'); });
      });
      function palm(x, y, h, lean, s) {
        var tx = x + lean, ty = y - h, o = path("M" + n(x - 13 * s) + " " + y + "Q" + n(x + lean * 0.15 - 9 * s) + " " + n(y - h * 0.55) + " " + n(tx - 5 * s) + " " + ty + "L" + n(tx + 5 * s) + " " + ty + "Q" + n(x + lean * 0.15 + 9 * s) + " " + n(y - h * 0.5) + " " + n(x + 13 * s) + " " + y + "z");
        [[-172, 190], [-148, 200], [-120, 170], [-88, 150], [-58, 175], [-30, 205], [-6, 190], [14, 150], [-196, 150]].forEach(function (a) {
          var r = a[0] * Math.PI / 180, l = a[1] * s, ex = tx + l * Math.cos(r), ey = ty + l * Math.sin(r) * 0.75 + l * 0.42, cx = tx + l * 0.55 * Math.cos(r), cy = ty + l * 0.62 * Math.sin(r) - l * 0.12;
          function at(q) { return [(1 - q) * (1 - q) * tx + 2 * q * (1 - q) * cx + q * q * ex, (1 - q) * (1 - q) * ty + 2 * q * (1 - q) * cy + q * q * ey]; }
          var p = "M" + n(tx) + " " + n(ty) + "Q" + n(cx) + " " + n(cy) + " " + n(ex) + " " + n(ey), k, u, v;
          for (k = 9; k > 0; k--) {
            u = at(k / 9 - 0.06); v = at(Math.max(0, k / 9 - 0.11));
            p += "L" + n(u[0] + (Math.cos(r) > 0 ? 8 : -8) * s) + " " + n(u[1] + (30 + 14 * Math.sin(k * 2.1)) * s * (1 - Math.abs(k / 9 - 0.55) * 0.8)) + "L" + n(v[0]) + " " + n(v[1] + 5 * s);
          }
          o += path(p + "z");
        });
        return o + disc(tx - 7 * s, ty + 9 * s, 8 * s, "#140F44") + disc(tx + 8 * s, ty + 10 * s, 8 * s, "#140F44");
      }
      return [d, b + '<g fill="#140F44">' + path("M0 1800V1650C120 1610 260 1660 360 1730 400 1760 430 1785 450 1800z") + palm(160, 1690, 620, 95, 1.25) + palm(70, 1700, 420, -10, 1) + "</g>"];
    }
  };

  /* The picture as an address for a background. Drawn once, when it is first needed. */
  function art(id, night) {
    var k = id + (night ? "_night" : "");
    if (!made[k]) {
      var a = DRAW[id](night);
      made[k] = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1800" viewBox="0 0 900 1800"><defs>' + a[0] + "</defs>" + a[1] + "</svg>") + '")';
    }
    return made[k];
  }

  /* ---- The choice and its screen ---- */
  root.CCCMsgBg = function (x) {
    var doc = root.document, el = x.el, button = x.button;
    function t(k) { return WORDS[k][x.lang() === "es" ? 1 : 0]; }
    function key() { return "ccc.chatbg:" + x.me(); }
    function known(id) { return ART.indexOf(id) >= 0 ? id : ""; }
    function saved() {
      var s = x.store().getJSON(key());
      return { all: known(s && s.all), one: s && s.one && typeof s.one === "object" && !Array.isArray(s.one) ? s.one : {} };
    }
    function has(s, tid) { return Object.prototype.hasOwnProperty.call(s.one, tid); }
    function now(tid) { var s = saved(); return has(s, tid) ? known(s.one[tid]) : s.all; }
    /* For all chats it also takes the place of any single chat's own. */
    function save(id, tid, only) {
      var s = saved();
      if (only) s.one[tid] = id;
      else s = { all: id, one: {} };
      x.store().setJSON(key(), s);
    }
    function face(node, id) {
      node.className = node.className.replace(/ bg-\w+/g, "") + (id ? " bg-" + id : "");
      node.style.setProperty("--art", id ? art(id) : "none");
      // The two light pages have a night version, for a phone in dark mode (messages.css).
      node.style.setProperty("--art-night", id === "logo" || id === "flowers" ? art(id, true) : "none");
      return node;
    }
    /* The page behind the chat. It stays still while the messages move. */
    function paper(tid) { var id = now(tid), p = el("div", { class: "msg-paper", "aria-hidden": "true" }); p.hidden = !id; return face(p, id); }
    function show(tid) {
      var p = doc.querySelector("#app .msg-paper"), id = now(tid);
      if (!p) return;
      p.hidden = !id;
      face(p, id).parentNode.classList.toggle("has-bg", !!id);
    }
    function pick(opener, tid) {
      var only = has(saved(), tid), cells = [], tabs = [];
      function mark() {
        var id = now(tid);
        cells.forEach(function (c) { c.b.setAttribute("aria-pressed", c.id === id ? "true" : "false"); });
        tabs.forEach(function (c) { c.b.setAttribute("aria-pressed", c.only === only ? "true" : "false"); });
      }
      function set(id) { save(id, tid, only); show(tid); mark(); }
      var grid = el("ul", { class: "msg-bg-grid" }, [""].concat(ART).map(function (id) {
        var b = button("msg-bg-cell", [face(el("span", { class: "msg-bg-pic", "aria-hidden": "true" }), id), el("span", { class: "msg-bg-name", text: t(id || "plain") })], function () { set(id); });
        cells.push({ id: id, b: b });
        return el("li", null, b);
      }));
      var where = el("div", { class: "msg-chips", role: "group", "aria-label": t("where") }, [false, true].map(function (o) {
        var b = button("msg-chip", t(o ? "one" : "all"), function () { var id = now(tid); only = o; set(id); });
        tabs.push({ only: o, b: b });
        return b;
      }));
      mark();
      x.open(t("title"), [el("h2", { class: "msg-h2", text: t("title") }), el("p", { class: "msg-quiet", text: t("mine") }), grid, where,
        button("btn btn-primary", t("done"), function () { x.close(); })], opener, " is-sheet is-bg");
    }
    function add(tid) {
      var b = button("link-btn msg-bg-add", [x.icon("image"), el("span", { text: t("open") })], function () { pick(b, tid); }, { "data-k": "bg" });
      return b;
    }
    return { now: now, paper: paper, add: add };
  };
})(window);
