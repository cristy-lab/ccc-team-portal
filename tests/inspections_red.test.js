/* Inspections turn red at 4 PM at the home (Cristy, December 29, 2026). Run: node tests/inspections_red.test.js */
var fs = require("fs"), path = require("path"), assert = require("assert");
var src = fs.readFileSync(path.join(__dirname, "..", "inspections.js"), "utf8");
var a = src.indexOf("  var ZONES ="), b = src.indexOf("  function tally(");
assert(a > 0 && b > a, "the code of the red time is there");
function at(iso) {
  var Real = Date;
  function Fake() { return new Real(iso); }
  return new Function("Date", "str", src.slice(a, b) + "\nreturn { late: late, due: due };")(Fake, function (v) { return v == null ? "" : String(v); });
}
function insp(region, more) { return Object.assign({ region: region, date: "2026-12-29", status: "scheduled", latest_start: "09:30", scheduled_time: "08:00" }, more); }
[["California", "2026-12-29T18:36:00Z", false], ["California", "2026-12-30T00:00:00Z", false], ["California", "2026-12-30T00:01:00Z", true],
 ["Jacksonville", "2026-12-29T21:00:00Z", false], ["Jacksonville", "2026-12-29T21:01:00Z", true], ["Memphis", "2026-12-29T21:30:00Z", false], ["Memphis", "2026-12-29T22:01:00Z", true]
].forEach(function (c) { assert.strictEqual(at(c[1]).late(insp(c[0])), c[2], c.join(" ")); });
var night = at("2026-12-30T04:00:00Z");
assert.strictEqual(night.late(insp("Jacksonville", { status: "completed" })), false);
assert.strictEqual(night.late(insp("Jacksonville", { status: "in_progress" })), false);
assert.strictEqual(night.late(insp("Jacksonville", { date: "2026-12-30" })), false, "tomorrow is never red");
assert.strictEqual(at("2026-12-29T21:30:00Z").late(insp("Jacksonville", { scheduled_time: "17:00" })), false, "its own later time wins");
assert.strictEqual(night.due({}), "16:00");
assert.strictEqual(night.due({ latest_start: "18:00" }), "18:00");
console.log("inspections red time: all passed");
