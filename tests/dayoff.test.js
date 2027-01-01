/* Day off requests with the supervisor's answer (Cristy, December 31, 2026). Run: node tests/dayoff.test.js */
var fs = require("fs"), path = require("path"), assert = require("assert");
function read(f) { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); }
var js = read("dayoff.js"), i18n = read("dayoff_i18n.js"), app = read("app.js"), core = read("i18n.js");

/* Every string the screen asks for is there in both languages, with no dash used as a dash */
var win = { CCC_I18N: { strings: { en: {}, es: {} } } };
new Function("window", i18n)(win);
var en = win.CCC_I18N.strings.en, es = win.CCC_I18N.strings.es, rows = win.CCC_DAYOFF_I18N;
assert(rows.length > 40);
rows.forEach(function (r) {
  assert(r.length === 3 && r[1] && r[2], r[0]);
  assert(!/[\u2013\u2014]| - /.test(r[1] + r[2]), "no dash in " + r[0]);
  var a = (r[1].match(/\{\w+\}/g) || []).sort().join(), b = (r[2].match(/\{\w+\}/g) || []).sort().join();
  assert.strictEqual(a, b, "the same blanks in both languages: " + r[0]);
});
var used = {};
(js.match(/"do_[a-z_]+"/g) || []).forEach(function (k) { used[k.slice(1, -1)] = true; });
["do_st_pending", "do_st_approved", "do_st_denied"].forEach(function (k) { used[k] = true; });
delete used.do_st_; delete used.do_r_;
Object.keys(used).forEach(function (k) { if (!/_$/.test(k)) assert(en[k] && es[k], "missing string " + k); });
rows.forEach(function (r) { assert(used[r[0]], "unused string " + r[0]); });
["tile_dayoff_title", "error_network", "error_server"].forEach(function (k) { assert(core.indexOf(k + ":") !== -1, "core string " + k); });

/* What the backend refused, as one of our lines */
var box = { document: {}, CCC_I18N: win.CCC_I18N };
new Function("window", js)(box);
var key = box.CCCDayOff._errKey;
[[{ code: "NETWORK" }, "error_network"], [{ code: "VALIDATION", reason: "PAST", field: "date_from" }, "do_e_past"], [{ code: "VALIDATION", reason: "TOO_FAR" }, "do_e_far"],
 [{ code: "VALIDATION", reason: "ORDER" }, "do_e_order"], [{ code: "VALIDATION", reason: "TOO_LONG" }, "do_e_long"], [{ code: "RATE_LIMITED", reason: "DAYOFF_OPEN" }, "do_e_many"],
 [{ code: "VALIDATION", reason: "NO_COVERAGE" }, "do_e_cover"], [{ code: "VALIDATION", reason: "REQUIRED" }, "do_e_reason"], [{ code: "VALIDATION", reason: "ANSWERED" }, "do_e_answered"],
 [{ code: "FORBIDDEN", reason: "NOT_YOURS" }, "do_e_not_yours"], [{ code: "FORBIDDEN", reason: "NOT_FOUND" }, "do_e_not_yours"], [{ code: "FORBIDDEN", reason: "DAYOFF_OFF" }, "do_err_closed"],
 [{ code: "VALIDATION", field: "date_from" }, "do_e_day"], [{ code: "SERVER" }, "error_server"]
].forEach(function (c) { assert.strictEqual(key({ ok: false, error: c[0] }), c[1], JSON.stringify(c[0])); assert(en[c[1]] || core.indexOf(c[1] + ":") !== -1, c[1]); });
assert.strictEqual(key(null), "error_server");

/* The app: the in app tile only when the backend opens it, and the old form otherwise */
assert(/dayOffOn\(\) \? tile\(\{ route: "dayoff"[^\n]+\n\s+: dayOff \? tile\(\{ external: true/.test(app), "the tile falls back to the old form");
assert(/if \(route === "dayoff" && !dayOffOn\(\)\) route = "home";/.test(app));
assert(/dayoff: \{ route: "dayoff", js: \["dayoff_i18n\.js", "dayoff\.js"\] \}/.test(app));
assert(/\|dayoff\|/.test(read("sw.js")), "the service worker keeps the bundle");
var api = read("api.js");
assert(/dayoff_list: 1, dayoff_request: 1/.test(api) && !/dayoff_decide: 1/.test(api), "an answer is never sent twice by itself");
/* Nothing of a request is kept on the phone */
assert(!/localStorage|sessionStorage|store\./.test(js));
console.log("day off requests, screen: all passed");
