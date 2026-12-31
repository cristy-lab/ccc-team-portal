/* People is the owner's alone. Run: node tests/people_gate.test.js
 *
 * The backend refuses everybody but the owner on every call (that is proved with the backend's own tests).
 * This file is about the app: the tile and the route are drawn for the owner only, nobody else's phone
 * fetches the People files, the screen keeps nothing on the phone, and its words carry no dashes.
 * The pieces are lifted out of app.js and run for an owner, a cleaner, an office person and a phone whose
 * dashboard has not arrived, so the rule cannot be loosened by accident.
 */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
var dir = path.join(__dirname, "..");
function read(name) { return fs.readFileSync(path.join(dir, name), "utf8"); }
var app = read("app.js"), passed = 0;
function test(name, fn) { fn(); passed++; }
function lift(re, what) { var m = re.exec(app); assert(m, "app.js still has " + what); return m[0]; }

var isOwnerSrc = lift(/function isOwner\(\) \{[\s\S]*?\n  \}/, "isOwner");
var gateSrc = lift(/if \(route === "people" && !isOwner\(\)\) route = "home";/, "the route gate");
var tileSrc = lift(/isOwner\(\) \? tile\(\{ route: "people"[^\n]*\}\) : null,/, "the tile, drawn for the owner only");

var WHO = {
  "the owner": [{ worker_status: { owner: true } }, true],
  "a cleaner": [{ worker_status: { owner: false } }, false],
  "an office person, whose dashboard says nothing about owner": [{ worker_status: {} }, false],
  "a supervisor, whose dashboard says role supervisor": [{ worker_status: { owner: false }, role: "supervisor" }, false],
  "a dashboard with no worker_status at all": [{}, false],
  "a dashboard that has not arrived": [null, false],
  "a dashboard that says owner in words, not as true": [{ worker_status: { owner: "true" } }, false]
};

test("the route opens for the owner and sends everybody else home", function () {
  var open = new Function("state", "route", isOwnerSrc + "\n" + gateSrc + "\nreturn route;");
  Object.keys(WHO).forEach(function (who) {
    assert.strictEqual(open({ dash: WHO[who][0] }, "people"), WHO[who][1] ? "people" : "home", who);
  });
});

test("the tile is drawn for the owner and for nobody else", function () {
  var draw = new Function("state", "tile", "t", isOwnerSrc + "\nreturn [" + tileSrc.replace(/,$/, "") + "];");
  Object.keys(WHO).forEach(function (who) {
    var got = draw({ dash: WHO[who][0] }, function (o) { return o.route; }, function (k) { return k; })[0];
    assert.strictEqual(got, WHO[who][1] ? "people" : null, who);
  });
});

test("the gate runs before the screen is drawn, and a signed out phone goes to sign in", function () {
  assert(app.indexOf(gateSrc) < app.indexOf("var screen = SCREENS[route]();"), "the gate comes first");
  assert(/var AUTH_ROUTES = \{[^}]*\bpeople: 1[^}]*\}/.test(app), "the route needs a session");
  assert(/var ROUTES = \[[^\]]*"people"[^\]]*\]/.test(app), "the route exists");
  assert.strictEqual(app.match(/route: "people"/g).length, 2, "one tile and one bundle, nothing else links to it");
  assert(/if \(root\.CCCPeople\) root\.CCCPeople\.reset\(\);/.test(app), "sign out clears the screen");
  assert(/if \(root\.CCCPeople\) root\.CCCPeople\.route\(route\);/.test(app), "leaving the page is told to it");
});

test("nobody's phone fetches the People files until the owner opens the page", function () {
  assert.strictEqual(app.match(/bundleReady\("people"\)/g).length, 1);
  assert(/SCREENS\.people = function \(\) \{\s*var pay = bundleReady\("pay"\), own = bundleReady\("people"\);/.test(app));
  assert(!/loadBundle\("people"/.test(app), "never fetched ahead of time");
  assert(!/people/.test(read("index.html")), "not in the page everybody loads");
  var sw = read("sw.js"), shell = /var SHELL = \[[\s\S]*?\];/.exec(sw);
  assert(shell && !/people/.test(shell[0]), "not in the files every phone keeps");
  var keep = /\/\\\/\(status\|[^\n]*?\)\(_i18n\)\?\\\.\(js\|css\)\$\//.exec(sw);
  assert(keep, "sw.js still has its list of owner files");
  ["people.js", "people_i18n.js", "people.css"].forEach(function (f) {
    assert(new RegExp(keep[0].slice(1, -1)).test("/" + f), "her phone keeps the code of " + f + " once she has opened it");
  });
  // The service worker keeps files, never an answer of the backend.
  assert(!/people_(list|person|zelle_set)/.test(sw));
});

test("the screen keeps nothing on the phone and talks only to the three owner actions", function () {
  var src = read("people.js"), bare = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert(!/localStorage|sessionStorage|indexedDB|\bcaches\b|document\.cookie|P\.store|setJSON/.test(bare), "no storage of any kind");
  assert(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|importScripts/.test(bare), "no request of its own");
  assert(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(bare), "no HTML strings");
  assert(!/\.style\b|setAttribute\("style"|style: (?!"currency")/.test(bare), "no inline style, which the page's rules forbid");
  assert(!/https?:\/\/|maps\.|mailto:/.test(bare), "an address or an email is never put in a link to another site");
  assert(!/console\./.test(bare), "nothing is written to the console");
  var actions = (bare.match(/call\("([a-z_]+)"/g) || []).map(function (s) { return s.slice(6, -1); }).sort();
  assert.deepStrictEqual(actions, ["people_list", "people_person", "people_zelle_set"]);
  assert.strictEqual((bare.match(/P\.api\(/g) || []).length, 1, "one way to the backend");
  // Leaving the page, signing out and a refusal each drop what was on screen.
  assert(/route: function \(r\) \{\s*if \(r !== "people" && route === "people"\) V = null;/.test(src));
  assert(/reset: function \(\) \{ V = null; \}/.test(src));
  assert(/function close\(key\) \{[\s\S]*?V = blank\(\);/.test(src));
  // The Zelle box starts from what was saved, never from another field.
  assert(/V\.z = \{ text: str\(V\.one\.zelle\.value\), busy: false, msg: null \};/.test(src));
  assert.strictEqual((bare.match(/z\.text = /g) || []).length, 2, "only her typing and the saved answer set it");
});

test("no personal value is in the files of the public site", function () {
  ["people.js", "people_i18n.js", "people.css"].forEach(function (f) {
    var src = read(f);
    assert(!/\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/.test(src), f + " holds no phone number");
    assert(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/.test(src), f + " holds no email address");
    assert(!/\b\d{1,5} [A-Z][a-z]+ (Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Lane|Ln|Court|Ct)\b/.test(src), f + " holds no street address");
  });
});

/* ---- the words ---- */
var strings = { en: {}, es: {} };
vm.runInNewContext(read("people_i18n.js"), { window: { CCC_I18N: { strings: strings } } });
var main = { en: {}, es: {} };
(function () {
  var i18n = read("i18n.js");
  ["tile_pp_title", "tile_pp_sub"].forEach(function (k) {
    var all = i18n.match(new RegExp(k + ': "([^"]*)"', "g")) || [];
    assert.strictEqual(all.length, 2, k + " is there in English and in Spanish");
    main.en[k] = /"([^"]*)"/.exec(all[0])[1]; main.es[k] = /"([^"]*)"/.exec(all[1])[1];
  });
})();

test("every word the screen asks for exists, in English and in Spanish", function () {
  var src = read("people.js"), used = {};
  (src.match(/"(pp_[a-z0-9_]+)"/g) || []).forEach(function (k) { used[k.slice(1, -1)] = 1; });
  ["owner", "office", "supervisor", "cleaner"].forEach(function (r) { used["pp_role_" + r] = 1; });
  delete used.pp_role_;
  Object.keys(used).forEach(function (k) {
    ["en", "es"].forEach(function (l) { assert(typeof strings[l][k] === "string" && strings[l][k].trim(), k + " in " + l); });
  });
  Object.keys(strings.en).forEach(function (k) {
    assert(used[k], k + " is used by the screen");
    assert(strings.es[k] && strings.es[k] !== strings.en[k] || /^(Supervisor|Zelle)$/.test(strings.en[k]), k + " is translated");
    var a = (strings.en[k].match(/\{[a-z]+\}/g) || []).sort().join(), b = (strings.es[k].match(/\{[a-z]+\}/g) || []).sort().join();
    assert.strictEqual(a, b, k + " carries the same blanks in both languages");
  });
  assert(Object.keys(strings.en).length >= 60);
});

test("no dashes in anything written for her", function () {
  [strings.en, strings.es, main.en, main.es].forEach(function (set) {
    Object.keys(set).forEach(function (k) {
      assert(!/[-\u2010-\u2015\u2212]/.test(set[k]), k + ": " + set[k]);
      assert(!/\s{2,}|^\s|\s$/.test(set[k]), k + " has tidy spaces");
    });
  });
});

test("the borrowed statement is the person's own view with nothing to tap but the PDF", function () {
  var pay = read("pay.js"), ui = read("people.js");
  var peek = /function peek\(name, p, fail\) \{[\s\S]*?\n  \}/.exec(pay);
  assert(peek, "pay.js has peek");
  assert(/summaryBox\(p\)/.test(peek[0]) && /pdfButton\(/.test(peek[0]) && /lineCard\(l, \{ act: false, peek: true \}\)/.test(peek[0]));
  assert(!/payCall|P\.api|V\./.test(peek[0]), "it asks the backend nothing and touches none of the pay screen's state");
  var card = /function lineCard\(line, opts\) \{[\s\S]*?\n  \}/.exec(pay)[0];
  assert(card.indexOf("if (opts.peek) return card;") < card.indexOf("openForm(line)"), "the card comes back before any button is added");
  assert(card.indexOf("if (opts.peek) return card;") < card.indexOf("openRemove(line)"));
  // My pay draws the same summary through the same function.
  assert.strictEqual(pay.match(/summaryBox\(p\)/g).length, 3);
  assert(/root\.CCCPay\.peek\(name, p, /.test(ui));
});

test("one version number everywhere", function () {
  var v = /APP_VERSION: "([^"]+)"/.exec(read("config.js"))[1], sw = read("sw.js"), html = read("index.html");
  assert.strictEqual(/var CACHE_VERSION = "([^"]+)"/.exec(sw)[1], v);
  assert.strictEqual(/var ASSET_VERSION = "([^"]+)"/.exec(sw)[1], v);
  html.match(/\?v=[^"]+/g).forEach(function (q) { assert.strictEqual(q, "?v=" + v); });
});

console.log("people gate: " + passed + " tests passed");
