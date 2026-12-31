/* Real estate math: the words. Run: node tests/remath_copy.test.js
 *
 * 1. Every sum written out in a lesson, on the formula sheet and in a worked solution is worked
 *    out again here, the way a calculator does it, left to right.
 * 2. No dashes anywhere in the copy (Cristy's rule). The minus sign of a sum is its own character.
 * 3. Every lesson has what the screen needs, and every source it names exists.
 * 4. The Florida figures in the words are the figures the calculators use.
 */
var assert = require("assert"), path = require("path"), fs = require("fs");
var G = require(path.join(__dirname, "..", "remath_gen.js"));
var L = require(path.join(__dirname, "..", "remath_lessons.js"));

var passed = 0;
function test(name, fn) { fn(); passed++; }

/* ---- every string the person can read ---- */
function lessonStrings() {
  var out = [];
  L.LESSONS.forEach(function (lesson) {
    out.push(lesson.title, lesson.sub);
    lesson.cards.forEach(function (card) {
      out.push(card[0]);
      card[1].forEach(function (b) {
        if (b[0] === "p" || b[0] === "key") out.push(b[1]);
        else if (b[0] === "eq" || b[0] === "list") out = out.concat(b[1]);
        else if (b[0] === "ex") out = out.concat([b[1]], b[2]);
        else if (b[0] === "pic") { out.push(b[3]); JSON.stringify(b[2], function (k, v) { if (typeof v === "string") out.push(v); return v; }); }
        else if (b[0] === "src") out.push(b[1]);
        else assert.fail("a block the screen does not know: " + b[0]);
      });
    });
  });
  L.FORMULAS.forEach(function (g) { out.push(g[0]); g[1].forEach(function (row) { out = out.concat(row); }); });
  L.EXAM.facts.forEach(function (f) { out = out.concat(f); });
  out = out.concat(L.EXAM.lines);
  Object.keys(L.SOURCES).forEach(function (k) { out.push(L.SOURCES[k][0]); });
  G.TOPICS.forEach(function (t) { out.push(t.name); });
  return out;
}

/* ---- the sum checker ---- */
var NUM = "\\$?\\d[\\d,]*(?:\\.\\d+)?%?";
var SUM = new RegExp("(" + NUM + "(?: [×÷+−] " + NUM + ")+) = (" + NUM + ")(?![\\d,]*\\.?\\d)", "g");
var TURN = new RegExp("(?:^|[ .])(\\d[\\d,]*(?:\\.\\d+)?)% = (\\d[\\d,]*(?:\\.\\d+)?)(?![\\d%])", "g");
function val(s) { return Number(s.replace(/[$,%]/g, "")); }
function places(s) { var m = /\.(\d+)/.exec(s.replace(/[$,%]/g, "")); return m ? m[1].length : 0; }
/* Returns how many sums it found in the line. Throws on a wrong one. */
function checkSums(line) {
  var found = 0, m;
  SUM.lastIndex = 0;
  while ((m = SUM.exec(line))) {
    var parts = m[1].split(" "), acc = val(parts[0]);
    for (var i = 1; i < parts.length; i += 2) {
      var n = val(parts[i + 1]);
      acc = parts[i] === "×" ? acc * n : parts[i] === "÷" ? acc / n : parts[i] === "+" ? acc + n : acc - n;
    }
    var want = val(m[2]), slack = 0.5 * Math.pow(10, -places(m[2])) + 1e-9;
    assert(Math.abs(acc - want) <= slack, "this sum is wrong: " + m[0] + " (it comes to " + acc + ") in: " + line);
    found++;
  }
  TURN.lastIndex = 0;
  while ((m = TURN.exec(line))) {
    assert(Math.abs(val(m[1]) / 100 - val(m[2])) < 1e-9, "this percent is not that decimal: " + m[0] + " in: " + line);
    found++;
  }
  return found;
}

var DASH = /[\u2012\u2013\u2014\u2015]| - |--/;
/* Two names keep their own hyphen: the county, and the number of a state rule. */
function hyphen(s) { return s.replace(/Miami-Dade|61J2-3\.008/g, "").indexOf("-") >= 0; }

test("the sum checker itself catches a wrong sum and passes a right one", function () {
  assert.strictEqual(checkSums("$250,000 × 0.06 = $15,000"), 1);
  assert.strictEqual(checkSums("Interest. $200,000 × 0.06 ÷ 12 = $1,000"), 1);
  assert.strictEqual(checkSums("6% = 0.06 and 7.5% = 0.075"), 2);
  assert.strictEqual(checkSums("$3,650 ÷ 360 × 169 = $1,713.47"), 1);
  assert.strictEqual(checkSums("The seller keeps 100% − 6% = 94%"), 1);
  assert.throws(function () { checkSums("$250,000 × 0.06 = $16,000"); });
  assert.throws(function () { checkSums("$3,650 ÷ 360 × 169 = $1,713.48"); });
  assert.throws(function () { checkSums("7.5% = 0.75"); });
  assert.throws(function () { checkSums("31 + 28 + 31 = 91"); });
});

test("every sum in the lessons and on the formula sheet is right", function () {
  var n = 0;
  lessonStrings().forEach(function (s) { n += checkSums(s); });
  assert(n >= 95, "at least 95 sums were found and checked in the lessons, found " + n);
});

test("every sum in every worked solution is right, 150 times for every kind of question", function () {
  var n = 0;
  Object.keys(G.TEMPLATES).forEach(function (id) {
    var here = 0;
    for (var seed = 1; seed <= 150; seed++) G.build(id, seed * 977 + 3).steps.forEach(function (s) { here += checkSums(s); });
    assert(here >= 150 || id === "pro_days", id + " shows its sum in the worked solution");
    n += here;
  });
  assert(n > 15000, "sums checked in worked solutions: " + n);
});

test("no dashes in anything she reads", function () {
  lessonStrings().forEach(function (s) {
    assert(typeof s === "string" && s.trim() === s && s.length > 0, "a real line: " + JSON.stringify(s));
    assert(!DASH.test(s), "a dash in: " + s);
    assert(!hyphen(s), "a hyphen in: " + s);
  });
});

test("every lesson has cards, a drawing, a worked example and 3 to 5 practice questions of its own topic", function () {
  assert.deepStrictEqual(L.LESSONS.map(function (l) { return l.id; }), G.TOPICS.map(function (t) { return t.id; }), "one lesson for each topic, in the same order");
  var PICS = { grid: 1, shift: 1, tri: 1, bar: 1, bars2: 1, rates: 1, homestead: 1, timeline: 1, days: 1, lot: 1, township: 1, section: 1 };
  L.LESSONS.forEach(function (lesson) {
    assert(lesson.cards.length >= 3 && lesson.cards.length <= 8, lesson.id + " is 3 to 8 cards");
    var pics = 0, examples = 0;
    lesson.cards.forEach(function (card) {
      assert(card[1].length >= 1 && card[1].length <= 6, lesson.id + ", " + card[0] + ": a card is short");
      card[1].forEach(function (b) {
        if (b[0] === "pic") { pics++; assert(PICS[b[1]], "a drawing the screen can draw: " + b[1]); assert(b[3].length > 20, "the drawing has words: " + b[1]); }
        if (b[0] === "ex") { examples++; assert(b[2].length >= 1 && b[2].length <= 6); }
        if (b[0] === "src") b[2].forEach(function (id) { assert(L.SOURCES[id], "a source that exists: " + id); });
      });
    });
    assert(pics >= 1, lesson.id + " has a drawing");
    assert(examples >= 1, lesson.id + " has a worked example");
    assert(lesson.practice.length >= 3 && lesson.practice.length <= 5, lesson.id + " has 3 to 5 practice questions");
    lesson.practice.forEach(function (id) { assert(G.TEMPLATES[id] && G.TEMPLATES[id].topic === lesson.id, lesson.id + " practises its own topic: " + id); });
  });
});

test("every source is named and has an official address", function () {
  Object.keys(L.SOURCES).forEach(function (k) {
    var s = L.SOURCES[k];
    assert(s[0].length > 15, k);
    assert(/^https?:\/\/(www\.leg\.state\.fl\.us|(www\.)?floridarevenue\.com|floridaelectionwatch\.gov|www2\.myfloridalicense\.com|www\.flrules\.org)\//.test(s[1]), k + " points at an official Florida site: " + s[1]);
  });
  L.FORMULA_SOURCES.concat(L.EXAM.src).forEach(function (id) { assert(L.SOURCES[id], id); });
});

test("the Florida figures in the words are the figures the calculators use", function () {
  var all = lessonStrings().join("\n");
  function cents(c) { return "$0." + c; }
  [cents(G.FL.deed) + " for each $100 of the price", cents(G.FL.note) + " for each $100 of the note", cents(G.FL.mdDeed) + " for each $100", cents(G.FL.mdSurtax) + " for each $100",
    "New mortgage × 0.002", "43,560", "640 acres", "36 sections", "$25,722 for 2025", "$26,411 for 2026", "up to $150,000 in 2027", "up to $250,000 in 2028", "63 hours"
  ].forEach(function (words) { assert(all.indexOf(words) >= 0, "the words say: " + words); });
  assert.strictEqual(G.FL.intangibleMills, 2);
  assert.deepStrictEqual(L.EXAM.facts.map(function (f) { return f[0]; }), ["100", "3½", "75"]);
  /* The math share is not an official figure, and the screen has to say so. */
  assert(/could not confirm/.test(L.EXAM.lines.join(" ")));
  assert(!/10 percent of the exam|10% of the exam/.test(all));
});

/* The words on the screens themselves: the table between the two copy marks in remath.js. */
function screenCopy() {
  var src = fs.readFileSync(path.join(__dirname, "..", "remath.js"), "utf8");
  var m = /\/\* copy:start[^\n]*\*\/\n([\s\S]*?)\n\s*\/\* copy:end \*\//.exec(src);
  assert(m, "remath.js keeps its words between the copy marks");
  return { table: new Function(m[1] + "\nreturn T;")(), src: src };
}

test("no dashes in the words on the screens, and every blank in them is filled", function () {
  var c = screenCopy(), n = 0;
  Object.keys(c.table).forEach(function (k) {
    [].concat(c.table[k]).forEach(function (s) {
      assert(typeof s === "string" && s.trim() === s && s.length > 0, "a real line: " + k);
      assert(!DASH.test(s), "a dash in: " + s);
      assert(!hyphen(s), "a hyphen in: " + s);
      n++;
    });
    assert(new RegExp("\\bT\\." + k + "\\b").test(c.src.replace(/\/\* copy:start[\s\S]*?copy:end \*\//, "")), "the screens use: " + k);
  });
  assert(n >= 80, "found the words, " + n);
  /* Outside the table the screens write no sentence of their own. */
  var used = c.src.match(/\bT\.(\w+)/g).map(function (x) { return x.slice(2); });
  used.forEach(function (k) { assert(c.table[k] !== undefined, "words that exist: T." + k); });
});

test("the screens can draw every drawing the lessons ask for", function () {
  var src = screenCopy().src;
  L.LESSONS.forEach(function (lesson) {
    lesson.cards.forEach(function (card) {
      card[1].forEach(function (b) { if (b[0] === "pic") assert(new RegExp("\\n    " + b[1] + ": function \\(o, words\\)").test(src), "remath.js draws: " + b[1]); });
    });
  });
});

test("the tile's words, in English and Spanish, carry no dash", function () {
  var src = fs.readFileSync(path.join(__dirname, "..", "i18n.js"), "utf8"), n = 0;
  src.replace(/tile_rm_(?:title|sub): "([^"]+)"/g, function (m, s) { assert(!DASH.test(s) && s.indexOf("-") < 0, s); n++; return m; });
  assert.strictEqual(n, 4, "a title and a line under it, twice");
});

console.log("real estate math words: " + passed + " tests passed");
