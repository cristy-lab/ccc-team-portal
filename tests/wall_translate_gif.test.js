/* Translation toggle and GIF picker. Run with: node --test tests/wall_translate_gif.test.js
   The wall screen is a browser file. These tests load the pure parts it exports. */
var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var rootDir = path.join(__dirname, "..");

function loadWall() {
  var window = {
    document: {},
    atob: function (s) { return Buffer.from(s, "base64").toString("binary"); },
    clearTimeout: clearTimeout,
    setTimeout: setTimeout
  };
  window.window = window;
  var ctx = vm.createContext(window);
  ["i18n.js", "wall_i18n.js", "wall.js"].forEach(function (file) {
    vm.runInContext(fs.readFileSync(path.join(rootDir, file), "utf8"), ctx, { filename: file });
  });
  return window;
}

var w = loadWall();
var P = w.CCCWall.parts;
var rows = w.CCC_WALL_I18N;

test("both languages have the same wall strings, with no dash used as a dash", function () {
  assert.ok(rows.length > 20);
  rows.forEach(function (r) {
    assert.equal(r.length, 3, r[0]);
    assert.equal(typeof r[1], "string");
    assert.equal(typeof r[2], "string");
    assert.ok(r[1].length > 0 && r[2].length > 0, r[0]);
    assert.equal(r[1].indexOf("\u2014"), -1, r[0]);
    assert.equal(r[2].indexOf("\u2014"), -1, r[0]);
    assert.equal(r[1].indexOf("\u2013"), -1, r[0]);
    assert.equal(r[2].indexOf("\u2013"), -1, r[0]);
    assert.equal(r[1].indexOf(" - "), -1, r[0]);
    assert.equal(r[2].indexOf(" - "), -1, r[0]);
    assert.equal((r[1] + r[2]).indexOf("Crystal"), -1, r[0]);
  });
  var byKey = {};
  rows.forEach(function (r) { byKey[r[0]] = r; });
  assert.equal(byKey.wall_translate[1], "Translate");
  assert.equal(byKey.wall_translate[2], "Traducir");
  assert.equal(byKey.wall_see_original[1], "See original");
  assert.equal(byKey.wall_see_original[2], "Ver original");
});

test("guessLang tells English, Spanish, and text that is not words", function () {
  assert.equal(P.guessLang("Happy birthday to the whole team. A great day."), "en");
  assert.equal(P.guessLang("Feliz cumpleaños a todo el equipo. Gran día."), "es");
  assert.equal(P.guessLang("Gracias"), "es");
  assert.equal(P.guessLang("Thanks"), "en");
  assert.equal(P.guessLang("OK"), "none");
  assert.equal(P.guessLang("🔥🎉"), "none");
  assert.equal(P.guessLang(""), "none");
});

test("translationPlan follows the app language and the saved translation", function () {
  var es = "Feliz cumpleaños a todo el equipo.";
  var en = "Happy birthday to the whole team.";
  var toEnglish = P.translationPlan(es, "en", en, "en");
  assert.equal(toEnglish.show, true);
  assert.equal(toEnglish.target, "en");
  assert.equal(toEnglish.serverText, en);

  var already = P.translationPlan(en, "en", "", "");
  assert.equal(already.show, false);

  var toSpanish = P.translationPlan(en, "es", "", "");
  assert.equal(toSpanish.show, true);
  assert.equal(toSpanish.target, "es");
  assert.equal(toSpanish.serverText, "");

  var same = P.translationPlan(en, "en", en, "en");
  assert.equal(same.show, false);

  var emoji = P.translationPlan("🔥", "es", "", "");
  assert.equal(emoji.show, false);

  var fromTrObject = P.translationPlan(es, "en", "", "");
  assert.equal(fromTrObject.show, true);
  assert.equal(fromTrObject.serverText, "");
});

test("parseGtx joins every sentence Google returns", function () {
  var data = [[["Happy birthday. ", "Feliz cumpleaños. ", null], ["Great day.", "Gran día.", null]], null, "es"];
  assert.equal(P.parseGtx(data), "Happy birthday. Great day.");
  assert.equal(P.parseGtx(null), "");
  assert.equal(P.parseGtx({}), "");
});

test("translateCached stores the answer and does not ask again", function () {
  P.trClear();
  var calls = 0;
  function fetcher() {
    calls += 1;
    return [[["Feliz cumpleaños equipo", "Happy birthday team", null]], null, "en"];
  }
  return P.translateCached("Happy birthday team", "es", fetcher).then(function (first) {
    assert.equal(first.fromCache, false);
    assert.equal(first.same, false);
    assert.equal(first.text, "Feliz cumpleaños equipo");
    assert.equal(calls, 1);
    return P.translateCached("Happy birthday team", "es", fetcher);
  }).then(function (second) {
    assert.equal(second.fromCache, true);
    assert.equal(second.text, "Feliz cumpleaños equipo");
    assert.equal(calls, 1);
    return P.translateCached("Happy birthday team", "en", function () { return "Happy birthday team"; });
  }).then(function (same) {
    assert.equal(same.same, true);
    assert.equal(same.text, "Happy birthday team");
  });
});

test("a failed translation is not cached, so the next tap can try again", function () {
  P.trClear();
  var calls = 0;
  function fetcher() {
    calls += 1;
    if (calls === 1) return "";
    return "Hola equipo";
  }
  return P.translateCached("Hello team", "es", fetcher).then(function () {
    assert.fail("empty translation should reject");
  }, function () {
    assert.equal(calls, 1);
    return P.translateCached("Hello team", "es", fetcher);
  }).then(function (res) {
    assert.equal(res.fromCache, false);
    assert.equal(res.text, "Hola equipo");
    assert.equal(calls, 2);
  });
});

test("gif list keeps only ids on our host, and drops blocked or oversized ones", function () {
  var page = P.readGifPage({
    data: [
      { id: "giphy_abc", title: "Happy Birthday Dance", width: 200, height: 200, url: "https://evil.example/x.gif" },
      { id: "../etc", title: "nope", width: 20, height: 20 },
      { id: "bad word", title: "nope", width: 20, height: 20 },
      { id: "nsfw1", title: "ok", nsfw: true, width: 20, height: 20 },
      { id: "porn1", title: "funny porn joke", width: 20, height: 20 },
      { id: "huge1", title: "too big", width: 2000, height: 200 },
      { id: "giphy_abc", title: "duplicate", width: 20, height: 20 }
    ],
    pagination: { has_next: true }
  });
  assert.equal(page.more, true);
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].id, "giphy_abc");
  assert.equal(page.items[0].file, "https://media.gifsnap.com/gifs/giphy_abc.gif");
  assert.equal(page.items[0].preview, "https://media.gifsnap.com/thumbnails/giphy_abc.webp");
  assert.equal(page.items[0].title, "Happy Birthday Dance");
  assert.equal(P.gifUrlOk(page.items[0].file), true);
  assert.equal(P.gifUrlOk("https://evil.example/x.gif"), false);
  assert.equal(P.gifUrlOk("javascript:alert(1)"), false);
});

test("gif search builds trending and a keyword search, and caches the page", function () {
  assert.equal(P.gifEndpoint("", 1), "https://gifsnap.com/api/v1/gifs/trending?page=1&limit=18");
  assert.equal(P.gifEndpoint("  happy birthday  ", 2), "https://gifsnap.com/api/v1/gifs/search?q=happy%20birthday&page=2&limit=18");
  P.gifClear();
  var calls = 0;
  var payload = { data: [{ id: "cake1", title: "Birthday cake", width: 200, height: 180 }], pagination: { has_next: false } };
  function fetcher(url) {
    calls += 1;
    assert.equal(url, "https://gifsnap.com/api/v1/gifs/search?q=birthday&page=1&limit=18");
    return payload;
  }
  return P.gifPageCached("birthday", 1, fetcher).then(function (first) {
    assert.equal(first.fromCache, false);
    assert.equal(first.page.items.length, 1);
    assert.equal(first.page.items[0].file, "https://media.gifsnap.com/gifs/cake1.gif");
    assert.equal(calls, 1);
    return P.gifPageCached("birthday", 1, fetcher);
  }).then(function (second) {
    assert.equal(second.fromCache, true);
    assert.equal(second.page.items[0].id, "cake1");
    assert.equal(calls, 1);
  });
});

test("gifCheck accepts a real GIF header and refuses anything else", function () {
  var tiny = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  var ok = P.gifCheck(tiny);
  assert.equal(ok.ok, true);
  assert.equal(ok.w, 1);
  assert.equal(ok.h, 1);
  assert.equal(P.gifCheck("aGVsbG8=").ok, false);
  assert.equal(P.gifCheck("").ok, false);
});

test("a comment keeps its words and one trusted GIF address", function () {
  var url = "https://media.gifsnap.com/gifs/giphy_abc.gif";
  var only = P.composeComment("", url);
  assert.equal(only.text, url);
  var both = P.composeComment("  Great   job  ", url);
  assert.equal(both.text, "Great job\n" + url);
  var split = P.splitGifComment("Great job " + url + " thanks");
  assert.equal(split.url, url);
  assert.equal(split.text, "Great job thanks");
  var plain = P.splitGifComment("Just words");
  assert.equal(plain.url, "");
  assert.equal(plain.text, "Just words");
  assert.equal(P.composeComment("", "").error, "empty");
  assert.equal(P.composeComment("hi", "https://evil.example/a.gif").error, "wall_err_gif");
  var long = new Array(290).join("a");
  assert.equal(P.composeComment(long, url).error, "wall_err_comment_long");
});
