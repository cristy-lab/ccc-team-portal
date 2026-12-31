/* Real estate math is the owner's alone. Run: node tests/remath_gate.test.js
 *
 * The page is hidden the way the W2 and 1099 screen is: the backend says who the owner is
 * (dashboard.worker_status.owner), and app.js draws the tile and opens the route only then.
 * This test lifts those pieces out of app.js and runs them for an owner, a cleaner, an office
 * person and a phone whose dashboard has not arrived, so the rule cannot be loosened by accident.
 */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path");
var dir = path.join(__dirname, "..");
function read(name) { return fs.readFileSync(path.join(dir, name), "utf8"); }
var app = read("app.js"), passed = 0;
function test(name, fn) { fn(); passed++; }
function lift(re, what) { var m = re.exec(app); assert(m, "app.js still has " + what); return m[0]; }

var isOwnerSrc = lift(/function isOwner\(\) \{[\s\S]*?\n  \}/, "isOwner");
var gateSrc = lift(/if \(route === "remath" && !isOwner\(\)\) route = "home";/, "the route gate");
var tileSrc = lift(/isOwner\(\) \? tile\(\{ route: "remath"[^\n]*\}\) : null,/, "the tile, drawn for the owner only");

var PEOPLE = {
  "the owner": [{ worker_status: { owner: true } }, true],
  "a cleaner": [{ worker_status: { owner: false } }, false],
  "an office person, whose dashboard says nothing about owner": [{ worker_status: {} }, false],
  "a dashboard with no worker_status at all": [{}, false],
  "a dashboard that has not arrived": [null, false],
  "a dashboard that says owner in words, not as true": [{ worker_status: { owner: "true" } }, false]
};

test("the route opens for the owner and sends everybody else home", function () {
  var open = new Function("state", "route", isOwnerSrc + "\n" + gateSrc + "\nreturn route;");
  Object.keys(PEOPLE).forEach(function (who) {
    assert.strictEqual(open({ dash: PEOPLE[who][0] }, "remath"), PEOPLE[who][1] ? "remath" : "home", who);
  });
});

test("the tile is drawn for the owner and for nobody else", function () {
  var draw = new Function("state", "tile", "t", isOwnerSrc + "\nreturn [" + tileSrc.replace(/,$/, "") + "];");
  Object.keys(PEOPLE).forEach(function (who) {
    var got = draw({ dash: PEOPLE[who][0] }, function (o) { return o.route; }, function (k) { return k; })[0];
    assert.strictEqual(got, PEOPLE[who][1] ? "remath" : null, who);
  });
});

test("the gate runs before the screen is drawn, and a signed out phone goes to sign in", function () {
  assert(app.indexOf(gateSrc) < app.indexOf("var screen = SCREENS[route]();"), "the gate comes first");
  assert(/var AUTH_ROUTES = \{[^}]*\bremath: 1[^}]*\}/.test(app), "the route needs a session");
  assert(/var ROUTES = \[[^\]]*"remath"[^\]]*\]/.test(app), "the route exists");
  assert.strictEqual(app.match(/route: "remath"/g).length, 2, "one tile and one bundle, nothing else links to it");
});

test("nobody's phone fetches the lesson files until the owner opens the page", function () {
  /* The files load only through bundleReady("remath"), inside the screen the gate protects. */
  assert.strictEqual(app.match(/bundleReady\("remath"\)/g).length, 1);
  assert(/SCREENS\.remath = function \(\) \{\s*if \(bundleReady\("remath"\)/.test(app));
  assert(!/loadBundle\("remath"/.test(app), "never fetched ahead of time");
  assert(!/remath/.test(read("index.html")), "not in the page everybody loads");
  var sw = read("sw.js"), shell = /var SHELL = \[[\s\S]*?\];/.exec(sw);
  assert(shell && !/remath/.test(shell[0]), "not in the files every phone keeps");
  ["remath.js", "remath_gen.js", "remath_lessons.js", "remath.css"].forEach(function (f) {
    var keep = /\/\\\/\(status\|[^\n]*?\)\(_i18n\)\?\\\.\(js\|css\)\$\//.exec(sw);
    assert(keep, "sw.js still has its list of owner files");
    assert(new RegExp(keep[0].slice(1, -1)).test("/" + f), "her phone keeps " + f + " for offline use once she has opened it");
  });
});

test("the page asks the backend nothing and sends it nothing", function () {
  ["remath.js", "remath_gen.js", "remath_lessons.js"].forEach(function (f) {
    var src = read(f);
    assert(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|\.api\b|P\.api|importScripts/.test(src), f + " makes no request");
    assert(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(src), f + " writes no HTML strings");
    assert(!/\.style\b|setAttribute\("style"|style:/.test(src), f + " sets no inline style, which the page's rules forbid");
  });
  /* Progress stays on the phone, under one key that carries the person's id. */
  var ui = read("remath.js");
  assert.strictEqual(ui.match(/localStorage\.(setItem|getItem|removeItem)/g).length, 2);
  assert(/"ccc\.remath:" \+/.test(ui));
});

test("one version number everywhere", function () {
  var v = /APP_VERSION: "([^"]+)"/.exec(read("config.js"))[1], sw = read("sw.js"), html = read("index.html");
  assert.strictEqual(/var CACHE_VERSION = "([^"]+)"/.exec(sw)[1], v);
  assert.strictEqual(/var ASSET_VERSION = "([^"]+)"/.exec(sw)[1], v);
  html.match(/\?v=[^"]+/g).forEach(function (q) { assert.strictEqual(q, "?v=" + v); });
});

console.log("real estate math gate: " + passed + " tests passed");
