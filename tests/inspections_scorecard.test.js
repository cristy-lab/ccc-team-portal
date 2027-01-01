/* The supervisor scorecard on the Inspections tab (Cristy, December 31, 2026). Run: node tests/inspections_scorecard.test.js */
var fs = require("fs"), path = require("path"), assert = require("assert");
var src = fs.readFileSync(path.join(__dirname, "..", "inspections.js"), "utf8");
var a = src.indexOf("  var BAND ="), b = src.indexOf("  function page(d) {");
assert(a > 0 && b > a, "the scorecard code is there");
function el(tag, attrs, kids) { return { tag: tag, attrs: attrs || {}, kids: (kids || []).filter(Boolean), style: {} }; }
function t(key, vars) { return key + (vars ? JSON.stringify(vars) : ""); }
var draw = new Function("el", "t", "arr", "str", "whole", src.slice(a, b) + "\nreturn scorecard;")(el, t,
  function (x) { return Array.isArray(x) ? x : []; }, function (s) { return typeof s === "string" ? s : ""; },
  function (v, max) { return typeof v === "number" && isFinite(v) && v >= 0 && v <= max ? Math.floor(v) : null; });
function text(n) { return (n.attrs.text || "") + n.kids.map(text).join(" "); }
assert.strictEqual(draw({}), null); assert.strictEqual(draw({ scorecard: { people: [] } }), null); assert.strictEqual(draw({ scorecard: "x" }), null);
var sec = draw({ scorecard: { days: 7, people: [
  { name: "Red R.", done: 2, due: 10, percent: 20, band: "red", untracked: 3 }, { name: "Yel Y.", done: 3, due: 4, percent: 75, band: "yellow", untracked: 0 },
  { name: "Gre G.", done: 9, due: 10, percent: 90, band: "green", untracked: 0 }, { name: "", done: 0, due: 0, percent: null, band: "none", untracked: 2 },
  { name: "Odd", done: 1, due: 1, percent: 100, band: "<script>", untracked: 0 },
  { name: "Vac V.", done: 0, due: 1, percent: 0, band: "away", untracked: 0 }] } });
var rows = sec.kids[3].kids;
assert.strictEqual(rows.length, 6);
assert.strictEqual(rows[5].attrs.class, "in-sc-row is-away");
assert(/in_sc_away /.test(text(rows[5]) + " ") && /in_sc_away_note/.test(text(rows[5])) && !/in_sc_review|0%|in_sc_of/.test(text(rows[5])), "vacation row has no grade");
rows = rows.slice(0, 5);
assert.deepStrictEqual(rows.map(function (r) { return r.attrs.class; }), ["in-sc-row is-red", "in-sc-row is-yellow", "in-sc-row is-green", "in-sc-row is-none", "in-sc-row is-none"]);
assert(/in_sc_review/.test(text(rows[0])), "red says under review");
rows.slice(1).forEach(function (r) { assert(!/in_sc_review/.test(text(r)), "only red says it"); });
assert(/20%/.test(text(rows[0])) && /in_sc_of\{"a":2,"b":10\}/.test(text(rows[0])) && /in_sc_untracked\{"n":3\}/.test(text(rows[0])));
assert(/in_sc_none/.test(text(rows[3])) && /in_unassigned/.test(text(rows[3])) && !/in_sc_of/.test(text(rows[3])));
assert.strictEqual(rows[0].kids[1].kids[0].style.width, "20%");
assert(/in_sc_sub\{"n":7\}/.test(text(sec)));
/* Both languages have every scorecard string, with no dash used as a dash */
var i18n = fs.readFileSync(path.join(__dirname, "..", "inspections_i18n.js"), "utf8");
["title", "sub", "k_green", "k_yellow", "k_red", "of", "untracked", "none", "review", "away", "away_note"].forEach(function (k) {
  var m = new RegExp('\\["in_sc_' + k + '", "([^"]+)", "([^"]+)"\\]').exec(i18n);
  assert(m, "in_sc_" + k); assert(!/[\u2013\u2014]| - /.test(m[1] + m[2]), "no dash in in_sc_" + k);
});
console.log("supervisor scorecard, screen: all passed");
