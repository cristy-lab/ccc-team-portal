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

  /* Santa from the belt up, his sack behind him. The sleigh hides the rest. */
  function santa(at) {
    return s("g", "hd-santa", { transform: at }, [
      path("hd-sack", "M12,96C2,120 6,148 26,150H52V84C36,78 20,80 12,96Z"),
      path("hd-garland", "M20,88Q32,95 46,86"),
      path("hd-red", "M38,76Q63,62 88,76L96,136H30Z"),
      path("hd-white", "M59,76H67V136H59Z"),
      path("hd-ink", "M34,107Q63,115 92,107L93,116Q63,124 33,116Z"),
      s("rect", "hd-gold", { x: 55, y: 108, width: 16, height: 13, rx: 2.500 }),
      s("g", "hd-wave", {}, [
        path("hd-red", "M82,78Q100,76 104,54L115,58Q112,90 90,96Z"),
        path("hd-white", "M101,51L117,56L115,63L100,58Z"), circle("hd-ink", 110, 47, 7)]),
      path("hd-red", "M44,78Q28,90 30,108L42,110Q43,98 53,92Z"), circle("hd-ink", 36, 112, 6.5),
      s("g", "", { transform: "translate(27,18)scale(1.12)" }, santaHead())
    ]);
  }

  /* One reindeer on the run, x from the left. The first of the team has the red nose. */
  function deer(x, first) {
    return s("g", "hd-deer", { transform: "translate(" + x + ",12)" }, [s("g", "", {}, [
      path("hd-leg hd-far", "M21,54L25,68L17,79M45,53L57,59L60,71"),
      path("hd-leg", "M15,53L8,66L12,80M41,54L51,66L46,78"),
      path("hd-antler", "M55,14Q47,7 49,-5M50,5L42,1M59,13Q62,5 60,-6M61,4L68,-1"),
      path("hd-coat", "M9,47Q8,35 23,36H38Q45,31 47,18Q50,10 60,11Q66,12 74,19Q77,24 71,26L60,26Q59,42 51,50Q44,57 32,55Q11,60 9,47ZM52,15L42,12Q44,20 52,20Z"),
      circle("hd-white", 9, 41, 4),
      path("hd-red", "M22,35H37L35,49Q29,51 24,49Z"),
      path("hd-garland", "M23.500,46Q29,49 35.500,46M46,30Q53,35 60,31"),
      circle("hd-gold", 53, 35, 2.6), circle("hd-ink", 62, 17.500, 1.7)
    ].concat(first ? [circle("hd-halo", 74, 21, 8), circle("hd-red", 74, 21, 4)] : [circle("hd-ink", 74, 21, 2.4)]))]);
  }

  /* Santa in his sleigh behind three reindeer (Cristy, Dec 23, 2026). */
  function sleigh() {
    return art("hd-sleigh", "0 0 356 100", [
      s("g", "hd-ride", {}, [
        santa("translate(20,-8)scale(.6)"),
        path("hd-gold hd-runner", "M8,86Q2,95 14,95H98Q117,95 114,80M34,80V95M82,80V95"),
        path("hd-red", "M8,52Q3,36 15,35Q27,35 31,50Q35,59 47,59H78Q90,58 91,48Q96,38 107,43Q113,48 108,60Q102,83 84,83H32Q12,82 8,52Z"),
        path("hd-gold hd-rim", "M8,52Q3,36 15,35Q27,35 31,50Q35,59 47,59H78Q90,58 91,48Q96,38 107,43"),
        path("hd-garland", "M18,66Q38,80 58,69Q78,80 100,64")
      ]),
      path("hd-gold hd-rein", "M102,50Q140,62 176,47Q214,60 252,47Q290,60 328,47"),
      deer(123), deer(199), deer(275, true)
    ]);
  }

  /* ---- Cristy and Clara (Cristy, Dec 23, 2026) ----
     The official training art, web/img/edu/characters/cris/hello.svg and clara/hello.svg, copied as it is
     so it needs no other file. Only the ids are new, so they never meet another picture on the page. */
  var CRIS =
    '<defs><linearGradient id="hd-cr-sk" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#E4B78F"/><stop offset="1" stop-color="#C99A71"/></linearGradient><linearGradient id="hd-cr-hr" gradientUnits="userSpaceOnUse" x1="0" y1="34" x2="0" y2="278"><stop offset="0" stop-color="#150E0D"/><stop offset=".55" stop-color="#1D1412"/><stop offset=".82" stop-color="#2E1E18"/><stop offset="1" stop-color="#523628"/></linearGradient><linearGradient id="hd-cr-po" gradientUnits="userSpaceOnUse" x1="100" y1="180" x2="200" y2="310"><stop offset="0" stop-color="#B9BBC6"/><stop offset="1" stop-color="#8D8F9C"/></linearGradient><path id="hd-cr-bh" d="M150 34C114 34 90 58 88 98C86 130 88 158 84 184C80 206 70 222 72 244C74 260 66 270 57 277C74 279 88 271 96 262L204 262C212 271 226 279 243 277C234 270 226 260 228 244C230 222 220 206 216 184C212 158 214 130 212 98C210 58 186 34 150 34Z"/><path id="hd-cr-fs" d="M137 37C150 29 174 28 192 38C206 47 212 64 213 88C215 120 210 146 214 170C218 192 234 204 232 228C230 246 220 256 225 273C212 268 206 257 206 246C204 258 195 266 184 269C192 257 192 244 186 234C178 220 186 202 188 184C190 160 195 140 193 118C192 96 180 76 162 67C154 63 146 62 139 62Z"/><path id="hd-cr-to" d="M84 300L84 242C84 224 98 213 118 206C125 203 131 200 136 198L164 198C169 200 175 203 182 206C202 213 216 224 216 242L216 300Z"/><clipPath id="hd-cr-el"><path d="M142.5 115.5C136.5 106.6 124.5 106 118.5 113C124.5 118.4 135.5 120 142.5 115.5Z"/></clipPath><clipPath id="hd-cr-er"><path d="M157.5 115.5C163.5 106.6 175.5 106 181.5 113C175.5 118.4 164.5 120 157.5 115.5Z"/></clipPath><clipPath id="hd-cr-pl"><path d="M-100 -100H400V150H300A150 150 0 0 1 0 150H-100Z"/></clipPath></defs>' +
    '<g clip-path="url(#hd-cr-pl)">' +
    '<g fill="#FFFCFC" stroke="#FFFCFC" stroke-width="6" stroke-linejoin="round"><use href="#hd-cr-bh"/><use href="#hd-cr-fs"/><use href="#hd-cr-to"/><circle cx="208" cy="228" r="15.5"/><path d="M192.5 229L194 275.1L228 272.9L223.5 227Z"/><circle cx="92" cy="228" r="15.5"/><path d="M83 215.4L59 230.7L78.8 258.3L101 240.6Z"/></g>' +
    '<use href="#hd-cr-bh" fill="url(#hd-cr-hr)"/><path d="M84 196C78 214 75 232 78 250" fill="none" stroke="#3E2C25" stroke-width="1.8" stroke-opacity=".8" stroke-linecap="round"/>' +
    '<path d="M127 193C138 186 162 186 173 193L170 202C160 197 140 197 130 202Z" fill="#5C5E6D"/>' +
    '<use href="#hd-cr-to" fill="url(#hd-cr-po)"/><path d="M200 214C211 222 216 234 216 246L216 300L196 300C200 270 202 242 200 214Z" fill="#5C5E6D" fill-opacity=".22"/>' +
    '<path d="M208 228L214 320" fill="none" stroke="#CE9E76" stroke-width="22" stroke-linecap="round"/><circle cx="208" cy="228" r="15.5" fill="url(#hd-cr-po)"/><path d="M192.5 229L194 275.1L228 272.9L223.5 227Z" fill="url(#hd-cr-po)"/><path d="M193.7 270.6L194 275.1L228 272.9L227.7 268.4Z" fill="#7E808E"/><path d="M199 246L200 300" stroke="#5C5E6D" stroke-width="1.6" stroke-opacity=".45"/>' +
    '<path d="M92 228L50 258" fill="none" stroke="#CE9E76" stroke-width="22" stroke-linecap="round"/><circle cx="92" cy="228" r="15.5" fill="url(#hd-cr-po)"/><path d="M83 215.4L59 230.7L78.8 258.3L101 240.6Z" fill="url(#hd-cr-po)"/><path d="M62.7 228.1L59 230.7L78.8 258.3L82.4 255.7Z" fill="#7E808E"/><circle cx="50" cy="258" r="11" fill="#CE9E76"/><path d="M59.9 256.9L49.5 183.2L34.5 184.8L40.1 259.1Z" fill="#CE9E76"/><g transform="translate(42 184) rotate(-20.2) scale(1.4)"><path d="M-10 0C-12-8-13-16-13-24L-13-34A3 3 0 0 1-7-34L-7-39A3.1 3.1 0 0 1-.8-39L-.8-41A3.1 3.1 0 0 1 5.4-41L5.4-38A3 3 0 0 1 11.4-38L11.4-24C11.4-16 11-8 9 0C6 5-7 5-10 0Z" fill="#DDB089" stroke="#A87650" stroke-width=".8" stroke-opacity=".6"/><path d="M9-5C14-9 18-15 20-21C21.5-25.5 17-28 15-24.5C13.5-21 12-18.5 10-17Z" fill="#CE9E76"/><path d="M-7-34V-26M-.8-39V-27M5.4-38V-26" fill="none" stroke="#946447" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".7"/><path d="M7-6C4-11 4-17 6-22" fill="none" stroke="#946447" stroke-width="1" stroke-linecap="round" stroke-opacity=".4"/></g>' +
    '<path d="M136 158L136 206L164 206L164 158Z" fill="#C08E66"/><path d="M136 172C142 189 158 189 164 172L164 187C157 196 143 196 136 187Z" fill="#A8744C" fill-opacity=".5"/><path d="M136 197L150 227L164 197Z" fill="#C08E66"/><path d="M142 204L150 221L158 204" fill="none" stroke="#A8744C" stroke-width="1.2" stroke-opacity=".45"/>' +
    '<g fill="#CBCDD6" stroke="#6F7182" stroke-width="1.8" stroke-linejoin="round"><path d="M137 190L114 211L147 229L150 226L137 198Z"/><path d="M163 190L186 211L153 229L150 226L163 198Z"/></g><path d="M145.5 228H154.5V268H145.5Z" fill="#5C5E6D" fill-opacity=".16"/><path d="M145.5 229V268M154.5 229V268" fill="none" stroke="#5C5E6D" stroke-width="1.1" stroke-opacity=".5"/><g fill="#F2F3F6" stroke="#5C5E6D" stroke-width=".9" stroke-opacity=".55"><circle cx="150" cy="240" r="2.4"/><circle cx="150" cy="256" r="2.4"/></g>' +
    '<path d="M163.4 238.4H176.6L180 242.9L170 253.8L160 242.9Z" fill="#1B175A" stroke="#1B175A" stroke-width="1" stroke-linejoin="round"/><path d="M160.8 242.9H179.2M166.6 238.8L170 242.9L173.4 238.8M170 243.4V251.6" fill="none" stroke="#B9BBC6" stroke-width=".8" stroke-opacity=".8" stroke-linecap="round"/>' +
    '<path d="M105 109C97 102 91 109 92.5 118C94 127 98 133 105 133Z" fill="#CB9A72"/><path d="M101 113C97 114 96 120 98.5 125" fill="none" stroke="#946447" stroke-width="1.2" stroke-opacity=".55" stroke-linecap="round"/><circle cx="98.5" cy="133.5" r="3" fill="#FFFCFC" stroke="#82CAFB" stroke-width="1.1"/>' +
    '<path d="M150 56C177 56 197 78 197 108C197 132 190 152 176 166C167 175 158 181 150 181C142 181 133 175 124 166C110 152 103 132 103 108C103 78 123 56 150 56Z" fill="url(#hd-cr-sk)"/><path d="M191 114C191 140 182 160 166 173C161 177 156 180 150 181C168 169 184 148 185 114Z" fill="#B5845C" fill-opacity=".28"/><path d="M144 62C166 66 184 80 192 104L188 106C180 88 166 75 144 67Z" fill="#9E6E4A" fill-opacity=".14"/>' +
    '<g fill="#F0877A" fill-opacity=".3"><ellipse cx="120" cy="139" rx="9.5" ry="5.5"/><ellipse cx="180" cy="139" rx="9.5" ry="5.5"/></g>' +
    '<path d="M142 100C134 97.4 123 96 115 99.8C122 90.8 133 90.4 141.4 92.4C144 93.2 144 99.2 142 100Z" fill="#1C120F"/><path d="M158 100C166 97.4 177 96 185 99.8C178 90.8 167 90.4 158.6 92.4C156 93.2 156 99.2 158 100Z" fill="#1C120F"/>' +
    '<path d="M142.5 115.5C136.5 106.6 124.5 106 118.5 113C124.5 118.4 135.5 120 142.5 115.5Z" fill="#FFF8F3"/><g clip-path="url(#hd-cr-el)"><circle cx="131" cy="114.7" r="6.6" fill="#5E3522"/><circle cx="131" cy="114.7" r="3.4" fill="#1A0F0B"/></g><circle cx="133.2" cy="112.3" r="1.8" fill="#FFFCFC"/><path d="M142.5 115.5C136.5 106.6 124.5 106 118.5 113L115.5 109.8L119 109.6C124.5 103.4 136.5 104.4 142.9 114.7Z" fill="#1E110D"/><path d="M120 114.8C124.5 118.4 135.5 120 142.5 115.5" fill="none" stroke="#946447" stroke-width="1.1" stroke-opacity=".6" stroke-linecap="round"/><path d="M157.5 115.5C163.5 106.6 175.5 106 181.5 113C175.5 118.4 164.5 120 157.5 115.5Z" fill="#FFF8F3"/><g clip-path="url(#hd-cr-er)"><circle cx="169" cy="114.7" r="6.6" fill="#5E3522"/><circle cx="169" cy="114.7" r="3.4" fill="#1A0F0B"/></g><circle cx="171.2" cy="112.3" r="1.8" fill="#FFFCFC"/><path d="M157.5 115.5C163.5 106.6 175.5 106 181.5 113L184.5 109.8L181 109.6C175.5 103.4 163.5 104.4 157.1 114.7Z" fill="#1E110D"/><path d="M180 114.8C175.5 118.4 164.5 120 157.5 115.5" fill="none" stroke="#946447" stroke-width="1.1" stroke-opacity=".6" stroke-linecap="round"/>' +
    '<path d="M153.5 117C155.5 125 157 131 155.5 135" fill="none" stroke="#B5845C" stroke-width="2.2" stroke-opacity=".45" stroke-linecap="round"/><path d="M145 135.5C147.5 138.8 152.5 138.8 155 135.5" fill="none" stroke="#946447" stroke-width="1.9" stroke-opacity=".8" stroke-linecap="round"/>' +
    '<path d="M131 146C138 142.5 145 142.3 150 143.8C155 142.3 162 142.5 169 146C160 148 140 148 131 146Z" fill="#B5536A"/><path d="M131 146C140 148.6 160 148.6 169 146C166 155.5 159 160.5 150 160.5C141 160.5 134 155.5 131 146Z" fill="#6A2032"/><path d="M134 147.4C143 149.6 157 149.6 166 147.4C164.6 151.8 161.5 155 157.5 156.6C152.5 157.6 147.5 157.6 142.5 156.6C138.5 155 135.4 151.8 134 147.4Z" fill="#FFFCFC"/><path d="M133.5 153C138 160.5 144 163.6 150 163.6C156 163.6 162 160.5 166.5 153C164 162.6 157.6 167 150 167C142.4 167 136 162.6 133.5 153Z" fill="#D07683"/><path d="M128.8 144.2C128.2 146.6 128.9 148.6 130.6 149.8M171.2 144.2C171.8 146.6 171.1 148.6 169.4 149.8" fill="none" stroke="#946447" stroke-width="1.2" stroke-opacity=".45" stroke-linecap="round"/>' +
    '<g fill="url(#hd-cr-hr)"><path d="M139 36C116 37 98 52 94 80C92 94 93 104 96 112L106 107C105 94 110 81 119 72C126 65 132 62 139 62Z"/><use href="#hd-cr-fs"/></g>' +
    '<g fill="none" stroke="#3E2C25" stroke-linecap="round" stroke-width="1.8" stroke-opacity=".9"><path d="M150 38C178 36 200 54 206 88"/><path d="M207 122C205 150 202 170 208 192C214 208 224 220 222 240"/><path d="M196 200C192 216 198 232 196 252"/><path d="M131 42C115 48 104 62 100 86"/><path d="M166 58C182 68 192 86 196 108"/></g><path d="M139 38C139.6 46 139.6 54 139 61" fill="none" stroke="#1A0D0A" stroke-width="1.3" stroke-opacity=".6"/><path d="M146 36C160 32 176 33 188 40" fill="none" stroke="#6A5550" stroke-width="3" stroke-opacity=".55" stroke-linecap="round"/><path d="M96 106C92 88 97 64 113 50C122 42 131 38 138 37M152 34C175 31.5 197 42 205 62C209 74 210.5 88 210 102" fill="none" stroke="#6E5A54" stroke-width="1.6" stroke-opacity=".6" stroke-linecap="round"/>' +
    '<g fill="none" stroke="#82CAFB" stroke-width="3.4" stroke-linecap="round"><path d="M16 110C8 122 8 140 15 152"/><path d="M6 98C-3 116-3 146 5 162"/></g>' +
    '</g>';
  var CLARA =
    '<defs>' +
    '<linearGradient id="hd-cl-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#DCEFFE"/><stop offset="1" stop-color="#9FD0FA"/></linearGradient>' +
    '<linearGradient id="hd-cl-p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FEEBE1"/><stop offset="1" stop-color="#F7B596"/></linearGradient>' +
    '<linearGradient id="hd-cl-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E1F1FE"/></linearGradient>' +
    '<linearGradient id="hd-cl-s" x1="0" y1="104" x2="0" y2="214" gradientUnits="userSpaceOnUse"><stop offset=".4" stop-color="#1B175A" stop-opacity="0"/><stop offset="1" stop-color="#1B175A" stop-opacity=".09"/></linearGradient>' +
    '<linearGradient id="hd-cl-g" x1="36" y1="0" x2="204" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#C29A48"/><stop offset=".3" stop-color="#F3DA9C"/><stop offset=".7" stop-color="#E2BE72"/><stop offset="1" stop-color="#B08638"/></linearGradient>' +
    '<clipPath id="hd-cl-k"><path d="M76 60H164Q170 60 173.4 65L196.6 99Q200 104 196.4 108.9L124.6 207.7Q120 214 115.4 207.7L43.6 108.9Q40 104 43.4 99L66.6 65Q70 60 76 60Z"/></clipPath>' +
    '<path id="hd-cl-bo" d="M76 60H164Q170 60 173.4 65L196.6 99Q200 104 196.4 108.9L124.6 207.7Q120 214 115.4 207.7L43.6 108.9Q40 104 43.4 99L66.6 65Q70 60 76 60Z"/>' +
    '<path id="hd-cl-ho" d="M-6 0C-7-4-8.5-7-9.5-9C-12-11-15.5-13.5-14.5-16.5C-13.5-19-10.5-18-9-16L-7.5-14L-7.8-22C-7.8-25.5-3.4-25.5-3.4-22L-3.2-16L-2.6-24.5C-2.6-28 2.2-28 2.2-24.5L2.2-16L2.8-23.5C2.8-27 7.2-27 7.2-23.5L7.2-15.5L7.6-20C7.6-23 11-23 11-20L10.6-10C10-5 8-2 6 0Z"/>' +
    '<path id="hd-cl-hp" d="M0-6L4-8C8-9.5 12-9.5 15-8.5L27-8.5C30.5-8.5 30.5-3.5 27-3.5L17-3.5C19.5-3.5 19.5 .5 17 .5C19.5 .5 19.5 4.5 17 4.5C19 4.5 19 8 16 8C12 9.5 6 9 3 7L0 6Z"/>' +
    '<path id="hd-cl-hf" d="M0-6C4-9.5 10-9.5 13-6.5C15.5-4 15.5 4 13 6.5C10 9.5 4 9.5 0 6Z"/>' +
    '<path id="hd-cl-sh" d="M111 242H87Q82 242 83.5 238Q86 232.5 95 231.5Q106 231 110.5 236.5Z"/>' +
    '<path id="hd-cl-so" d="M84.8 240H109.7Q111.5 240 111.5 241.8Q111.5 243.6 109.7 243.6H84.8Q83 243.6 83 241.8Q83 240 84.8 240Z"/>' +
    '<path id="hd-cl-sp" d="M0-10C.8-3.2 3.2-.8 10 0C3.2.8.8 3.2 0 10C-.8 3.2-3.2.8-10 0C-3.2-.8-.8-3.2 0-10Z"/>' +
    '</defs>' +
    '<g transform="rotate(3 120 242)">' +
    '<g fill="#FFFCFC" stroke="#FFFCFC" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M52 118C40 113 31 103 28 88 M188 118C199 127 204 139 205 150 M108 190C107 208 104 220 100 233 M132 190C133 208 136 220 140 233" fill="none" stroke-width="19"/>' +
    '<use href="#hd-cl-bo" stroke-width="12"/>' +
    '<g stroke-width="9"><use href="#hd-cl-ho" transform="translate(28 88) rotate(-14) scale(1.15)"/><use href="#hd-cl-hf" transform="translate(205 150) rotate(95) scale(1.1)"/><use href="#hd-cl-sh"/><use href="#hd-cl-sh" transform="matrix(-1 0 0 1 240 0)"/></g>' +
    '</g>' +
    '</g>' +
    '<ellipse cx="120" cy="246" rx="50" ry="5" fill="#1B175A" opacity=".13"/>' +
    '<g transform="rotate(3 120 242)">' +
    '<g fill="none" stroke="#F6A078" stroke-width="3" stroke-linecap="round"><path d="M5 54Q0 63 3 73"/><path d="M52 44Q58 52 57 62"/></g><g transform="translate(208 188) rotate(4) scale(1.2)" stroke="#1B175A" stroke-width="2.2" stroke-linejoin="round"><path d="M-8 0H8Q10 0 10-2.5V-17Q10-21 5.5-23.5H-5.5Q-10-21-10-17V-2.5Q-10 0-8 0Z" fill="#DDF1FE"/><path d="M-10-12H10V-2.5Q10 0 8 0H-8Q-10 0-10-2.5Z" fill="#A9DAFC"/><path d="M-4-23.5V-28H4V-23.5" fill="#1B175A"/><path d="M-6-28H6L14-30.5V-34H-2Q-6-34-6-30Z" fill="#F6A078"/><path d="M4-27Q5-22 8.5-21.5" fill="none" stroke-linecap="round"/></g>' +
    '<path d="M52 118C40 113 31 103 28 88 M188 118C199 127 204 139 205 150 M108 190C107 208 104 220 100 233 M132 190C133 208 136 220 140 233" fill="none" stroke="#1B175A" stroke-width="9.8" stroke-linecap="round"/>' +
    '<g transform="translate(28 88) rotate(-14) scale(1.15)"><use href="#hd-cl-ho" fill="#A9DAFC" stroke="#1B175A" stroke-width="2.4" stroke-linejoin="round"/><rect x="-7.5" y="-3" width="15" height="6" rx="3" fill="#DDF1FE" stroke="#1B175A" stroke-width="2.2"/></g>' +
    '<g fill="#1B175A"><use href="#hd-cl-sh"/><use href="#hd-cl-sh" transform="matrix(-1 0 0 1 240 0)"/></g>' +
    '<g fill="#F6A078"><use href="#hd-cl-so"/><use href="#hd-cl-so" transform="matrix(-1 0 0 1 240 0)"/></g>' +
    '<g clip-path="url(#hd-cl-k)">' +
    '<polygon points="40 104 70 60 86.7 104" fill="url(#hd-cl-p)"/><polygon points="70 60 103.3 60 86.7 104" fill="url(#hd-cl-b)"/><polygon points="86.7 104 103.3 60 120 104" fill="url(#hd-cl-p)"/><polygon points="103.3 60 136.7 60 120 104" fill="url(#hd-cl-b)"/><polygon points="120 104 136.7 60 153.3 104" fill="url(#hd-cl-p)"/><polygon points="136.7 60 170 60 153.3 104" fill="url(#hd-cl-b)"/><polygon points="153.3 104 170 60 200 104" fill="url(#hd-cl-p)"/>' +
    '<polygon points="40 104 72 104 120 214" fill="url(#hd-cl-b)"/>' +
    '<polygon points="72 104 168 104 120 214" fill="url(#hd-cl-f)"/>' +
    '<polygon points="168 104 200 104 120 214" fill="url(#hd-cl-p)"/>' +
    '<polygon points="40 104 200 104 120 214" fill="url(#hd-cl-s)"/>' +
    '<path d="M40 104L70 60L86.7 104L103.3 60L120 104L136.7 60L153.3 104L170 60L200 104M72 104L120 214M168 104L120 214" fill="none" stroke="#FFF" stroke-width="1.4" stroke-linejoin="round" opacity=".85"/>' +
    '<path d="M36 104H204" stroke="#1B175A" stroke-width="8"/><path d="M36 101.2H204" stroke="url(#hd-cl-g)" stroke-width="1.6"/>' +
    '<g stroke="#1B175A" stroke-width="2" stroke-linejoin="round"><rect x="54" y="106" width="15" height="13" rx="3.5" fill="#F6A078"/><rect x="171" y="106" width="15" height="13" rx="3.5" fill="#F6A078"/></g>' +
    '<path d="M54.5 110.5H68.5M171.5 110.5H185.5" stroke="#1B175A" stroke-width="1.6"/>' +
    '<path d="M73 64H87L68 92L62 84Z" fill="#FFF" opacity=".6"/>' +
    '</g>' +
    '<use href="#hd-cl-bo" fill="none" stroke="#1B175A" stroke-width="3.4" stroke-linejoin="round"/>' +
    '<use href="#hd-cl-sp" transform="translate(154 73) scale(.75)" fill="#FFF"/>' +
    '<rect x="111" y="97.5" width="18" height="13" rx="3" fill="url(#hd-cl-g)" stroke="#1B175A" stroke-width="2"/><rect x="116" y="101.5" width="8" height="5" rx="1.2" fill="#1B175A"/>' +
    '<g fill="#F6A078" opacity=".55"><ellipse cx="92" cy="150" rx="7" ry="4"/><ellipse cx="148" cy="150" rx="7" ry="4"/></g><g fill="#1B175A"><ellipse cx="102.5" cy="132.5" rx="9.3" ry="11.8"/><ellipse cx="137.5" cy="132.5" rx="9.3" ry="11.8"/></g><g fill="#FFF"><circle cx="105.7" cy="127.7" r="3.7"/><circle cx="140.7" cy="127.7" r="3.7"/><circle cx="99.3" cy="137.7" r="1.7"/><circle cx="134.3" cy="137.7" r="1.7"/></g><path d="M96 115Q103 110 110 114M130 114Q137 110 144 115" fill="none" stroke="#1B175A" stroke-width="2.6" stroke-linecap="round"/><path d="M108.5 152.5Q120 170 131.5 152.5Z" fill="#1B175A" stroke="#1B175A" stroke-width="2.4" stroke-linejoin="round"/><path d="M114.5 160.5Q120 157 125.5 160.5Q120 165 114.5 160.5Z" fill="#F6A078"/>' +
    '<g transform="translate(205 150) rotate(95) scale(1.1)"><use href="#hd-cl-hf" fill="#A9DAFC" stroke="#1B175A" stroke-width="2.4" stroke-linejoin="round"/><path d="M9.5-3.5H14M9.5 1H14.6" fill="none" stroke="#1B175A" stroke-width="1.8" stroke-linecap="round"/><rect x="-3" y="-7.5" width="6" height="15" rx="3" fill="#DDF1FE" stroke="#1B175A" stroke-width="2.2"/></g>' +
    '</g>';

  /* The Santa hat, drawn on Cristy's head. Clara wears the same one, moved to the top of her diamond. */
  var CONE = 'M97 70C97 28 122-15 164-18C200-20 226 4 233 40L221 46C214 31 207 25 199 24C205 38 208 54 208 70Z';
  var FUR = 'M95 62C104 53 113 56 118 50C126 45 133 50 139 45C147 41 156 41 163 45C169 49 177 45 184 50C190 56 199 53 208 62' +
    'C217 68 215 83 205 85C198 87 193 80 185 78C177 78 172 72 164 73C156 70 147 70 139 73C131 72 126 78 118 78C110 80 105 87 98 85C88 83 86 68 95 62Z';
  function hatEdge(at) {
    return '<g transform="' + at + '" fill="#FFFCFC" stroke="#FFFCFC" stroke-width="6" stroke-linejoin="round"><path d="' + CONE + '"/><circle cx="228" cy="50" r="14"/></g>';
  }
  function hat(id, at) {
    return '<g class="hd-hat" transform="' + at + '"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#E5404B"/><stop offset="1" stop-color="#A81A2B"/></linearGradient></defs>' +
      '<path d="' + CONE + '" fill="url(#' + id + ')"/>' +
      '<path d="M199 24C190 12 176 6 163 7C177 11 189 20 196 36C200 48 201 58 201 70H208C208 54 205 38 199 24Z" fill="#7E1020" fill-opacity=".38"/>' +
      '<path d="M112 48C116 24 131 4 152-4" fill="none" stroke="#FF9A9A" stroke-width="5" stroke-opacity=".5" stroke-linecap="round"/>' +
      '<path d="' + FUR + '" fill="#FFFCFA" stroke="#CFC9DA" stroke-width="1.6"/>' +
      '<path d="M100 77C116 65 133 61 151 61S187 65 203 77" fill="none" stroke="#DAD5E4" stroke-width="3" stroke-linecap="round" stroke-dasharray="7 9"/>' +
      '<circle cx="228" cy="50" r="14" fill="#FFFCFA" stroke="#CFC9DA" stroke-width="1.6"/><path d="M220 56C225 61 233 60 237 54" fill="none" stroke="#DAD5E4" stroke-width="3" stroke-linecap="round"/></g>';
  }
  /* The art is a fixed text in this file, read as SVG. */
  function character(name, box, inside) {
    var file = new DOMParser().parseFromString('<svg xmlns="' + NS + '"><g>' + inside + '</g></svg>', "image/svg+xml");
    return art("hd-who hd-" + name, box, [doc.importNode(file.documentElement.firstChild, true)]);
  }
  function cris() { return character("cris", "-6 -26 256 326", hatEdge("") + CRIS + hat("hd-hat-cris", "")); }
  function clara() {
    var at = "rotate(3 120 242) translate(-1.5 5) scale(.8)";
    return character("clara", "-6 -16 238 270", hatEdge(at) + CLARA + hat("hd-hat-clara", at));
  }

  /* At sign in they stand on the top edge of the keypad, one on each side of the four diamonds: Cristy
     behind the 1, Clara on the 3. They are as big as that space, so they never reach a word or a diamond.
     The other sign in screens have no keypad, and there the CSS puts them on the snow. */
  function stand() {
    var pad = doc.getElementById("keypad"), dot = doc.querySelector("#pin-dots .dot"), say = doc.querySelector(".login-instruction");
    var who = layer && layer.querySelectorAll(".hd-who"), on = !!(pad && dot && say), top, left, k;
    if (!who || !who.length) return;
    // The sleigh and the trees go by the bottom of the keypad, see --hd-foot in the CSS.
    if (pad) layer.style.setProperty("--hd-foot", layer.offsetHeight - at(pad, "offsetTop") - pad.offsetHeight + "px");
    else layer.style.removeProperty("--hd-foot");
    if (on) {
      top = at(pad, "offsetTop");
      left = Math.max(4, at(pad, "offsetLeft") - 28);
      k = Math.max(0.2, Math.min((at(dot, "offsetLeft") - 5 - left) / 256, (top - at(say, "offsetTop") - say.offsetHeight - 2) / 286));
    }
    [[256, 286, "left"], [238, 260, "right"]].forEach(function (w, i) {
      var css = who[i].style;
      css.width = on ? (w[0] * k).toFixed(1) + "px" : "";
      css.top = on ? (top - w[1] * k).toFixed(1) + "px" : "";
      css.bottom = on ? "auto" : "";
      css[w[2]] = on ? left.toFixed(1) + "px" : "";
    });
  }
  /* Where it is on the page once the screen has finished sliding in. */
  function at(n, side) {
    for (var sum = 0; n && n !== doc.body; n = n.offsetParent) sum += n[side];
    return sum;
  }
  /* Again when the screen is drawn again, turned, or a message moves the keypad. */
  function follow() {
    var app = doc.getElementById("app");
    if (!app || !root.ResizeObserver) return stand();
    var size = new ResizeObserver(stand), drawn = new MutationObserver(again);
    function again() {
      size.disconnect();
      // The page, the header and the no signal bar above the screen, and the screen itself.
      [layer, doc.querySelector(".topbar"), doc.getElementById("offline-banner"), app.firstElementChild].forEach(function (n) { if (n) size.observe(n, { box: "border-box" }); });
      stand();
    }
    drawn.observe(app, { childList: true });
    unfollow = function () { size.disconnect(); drawn.disconnect(); unfollow = null; };
    again();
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
        return [hills(), tree("hd-t1"), tree("hd-t2"), tree("hd-t3"), tree("hd-t4"), cris(), clara()].concat(snow(26), sleigh());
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

  var now = null, layer = null, banner = null, homeKey = "", watch = null, unfollow = null;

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
      if (layer.querySelector(".hd-who")) follow();
    } else if (!signIn) clearLayer();
    if (signIn || (screen === "home" && homeTurn())) drawBanner(signIn ? "login" : "home");
    else banner = remove(banner);
    stand(); // the greeting just moved the keypad down
  }
  function clearLayer() {
    if (unfollow) unfollow();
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
