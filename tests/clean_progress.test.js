/* The clean line on an inspection card (Cristy, December 30, 2026). Run: node tests/clean_progress.test.js
 * Loads the real i18n.js, inspections_i18n.js and inspections.js on a small stand in for the page. */
var fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
function read(f) { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); }

var made = [], timers = [], later = [], answer = null;
function node(tag) {
  var n = { tag: tag, kids: [], attrs: {}, style: {}, className: "", textContent: "" };
  n.setAttribute = function (k, v) { n.attrs[k] = v; };
  n.appendChild = function (k) { n.kids.push(k); return k; };
  n.addEventListener = function () {};
  made.push(n);
  return n;
}
var win = { document: { createElement: node, addEventListener: function () {}, visibilityState: "visible", activeElement: null, querySelector: function () { return null; } },
  addEventListener: function () {}, setTimeout: function (fn) { later.push(fn); }, setInterval: function (fn, ms) { timers.push(ms); }, navigator: { language: "en-US" } };
win.window = win;
vm.createContext(win);
vm.runInContext(read("i18n.js"), win, { filename: "i18n.js" });
var I = win.CCC_I18N, state = { lang: "en", token: "x" };
/* The two helpers of app.js the bundle uses, written the same way. */
win.CCCPortal = {
  state: state,
  t: function (key, vars) { return I.t(state.lang, key, vars); },
  h: function (tag, attrs, kids) {
    var n = node(tag);
    Object.keys(attrs || {}).forEach(function (k) { var v = attrs[k]; if (v === null || v === undefined || v === false) return; if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k !== "on") n.setAttribute(k, String(v)); });
    (kids || []).forEach(function (k) { if (k) n.appendChild(k); });
    return n;
  },
  api: function () { return { then: function (cb) { answer = cb; } }; }, icon: function () { return node("svg"); }, backButton: function () { return node("button"); },
  loading: function () { return node("div"); }, msgBox: function () { return node("div"); }, retry: function () { return node("button"); }, render: function () {}, signOut: function () {}
};
vm.runInContext(read("inspections_i18n.js"), win, { filename: "inspections_i18n.js" });
vm.runInContext(read("inspections.js"), win, { filename: "inspections.js" });
var words = win.CCCInsp.cleanWords;
function insp(clean, more) { return Object.assign({ inspection_id: "I1", property_name: "Home", unit: "U", region: "Jacksonville", date: "2026-12-30", day: "today", status: "scheduled", clean: clean }, more); }
function w(clean, more) { var r = words(insp(clean, more)); return r && JSON.parse(JSON.stringify(r)); }
var passed = 0;
function test(name, fn) { fn(); passed++; }

test("every word is there in both languages, with no dash", function () {
  var keys = win.CCC_INSPECTIONS_I18N.filter(function (r) { return /^in_cl_/.test(r[0]); });
  assert.strictEqual(keys.length, 16);
  keys.forEach(function (r) {
    assert(r[1] && r[2], r[0]);
    assert(!/[\u2013\u2014]| - /.test(r[1] + r[2]), r[0] + " has a dash");
    assert.deepStrictEqual((r[1].match(/\{\w+\}/g) || []).sort(), (r[2].match(/\{\w+\}/g) || []).sort(), r[0] + " has the same blanks in both");
  });
});
test("in progress with a percent says about, and how long ago it started", function () {
  var r = w({ state: "in_progress", percent: 60, minutes: 90, usual_minutes: 140, started_at: "2026-12-30T16:50:00Z", checked_at: "2026-12-30T18:20:00Z" });
  assert.strictEqual(r.state, "in_progress");
  assert.strictEqual(r.pct, 60);
  assert.strictEqual(r.main, "About 60% done");
  assert.strictEqual(r.note, "Started 1 h 30 min ago. An estimate, from the time this home usually takes.");
  assert(/^Updated \d{1,2}:20/.test("Updated " + r.checked), r.checked);
  state.lang = "es";
  r = w({ state: "in_progress", percent: 60, minutes: 45, checked_at: "2026-12-30T18:20:00Z" });
  assert.strictEqual(r.main, "Cerca del 60%");
  assert.strictEqual(r.note, "Empezó hace 45 min. Es un cálculo, según lo que suele tardar esta casa.");
  state.lang = "en";
});
test("in progress with no percent gives minutes only, never a made up number", function () {
  var r = w({ state: "in_progress", percent: null, minutes: 120, checked_at: "2026-12-30T18:20:00Z" });
  assert.strictEqual(r.pct, null);
  assert.strictEqual(r.main, "In progress, started 2 h ago");
  assert.strictEqual(r.note, "");
  assert.strictEqual(w({ state: "in_progress", percent: null, minutes: null }).main, "In progress");
  assert.strictEqual(w({ state: "in_progress", percent: 100, minutes: 10 }).pct, null, "100 is only for finished");
  assert.strictEqual(w({ state: "in_progress", percent: "60", minutes: 10 }).pct, null, "a number sent as text is not trusted");
  assert.strictEqual(w({ state: "in_progress", percent: -5, minutes: 10 }).pct, null);
});
test("finished shows the time at the home and says to head over", function () {
  var c = { state: "finished", percent: 100, minutes: 120, finished_at: "2026-12-30T19:54:54Z", checked_at: "2026-12-30T20:00:00Z" };
  assert.strictEqual(w(c).main.replace(/\u202f/g, " "), "Finished, 2:54 PM");
  assert.strictEqual(w(c, { region: "California" }).main.replace(/\u202f/g, " "), "Finished, 11:54 AM");
  assert.strictEqual(w(c, { region: "Memphis" }).main.replace(/\u202f/g, " "), "Finished, 1:54 PM");
  assert.strictEqual(w(c).note, "You can head over.");
  assert.strictEqual(w(c).pct, 100);
  assert.strictEqual(w({ state: "finished", finished_at: "soon" }).main, "Finished");
  state.lang = "es";
  assert.strictEqual(w(c).note, "Ya puedes ir.");
  assert(/^Terminada, /.test(w(c).main));
  state.lang = "en";
});
test("not started, no clean and unknown", function () {
  assert.strictEqual(w({ state: "not_started", percent: 0 }).main, "Not started yet");
  assert.strictEqual(w({ state: "not_started", percent: 0 }).pct, 0);
  assert.strictEqual(w({ state: "no_clean" }).main, "No clean found for this home today. Check with the back office.");
  assert.strictEqual(w({ state: "no_clean" }).pct, null);
  assert.strictEqual(w({ state: "unknown" }).main, "No live information. Check with the back office.");
  state.lang = "es";
  assert.strictEqual(w({ state: "unknown" }).main, "Sin información por ahora. Consulta con la oficina.");
  assert.strictEqual(w({ state: "not_started" }).main, "Todavía no empieza");
  state.lang = "en";
});
test("nothing is drawn without a clean, for tomorrow, or once the inspection is done", function () {
  assert.strictEqual(w(undefined), null, "the backend of today sends no clean: the card is as before");
  assert.strictEqual(w(null), null);
  assert.strictEqual(w("in_progress"), null);
  assert.strictEqual(w({ state: "exploded" }), null);
  assert.strictEqual(w({ state: "in_progress", percent: 50 }, { day: "tomorrow" }), null);
  assert.strictEqual(w({ state: "in_progress", percent: 50 }, { status: "completed" }), null);
});
test("an open screen asks again every five minutes", function () {
  made.length = 0;
  win.CCCInsp.screen();
  assert.deepStrictEqual(timers, [300000]);
  win.CCCInsp.screen();
  assert.deepStrictEqual(timers, [300000], "one timer, however often the screen is drawn");
});
test("the card draws the line and its bar, and a card with no clean is as before", function () {
  later.splice(0).forEach(function (fn) { fn(); });
  assert.strictEqual(typeof answer, "function", "the screen asked for the list");
  answer({ ok: true, scope: "own", today: "2026-12-30", tomorrow: "2026-12-31", inspections: [
    insp({ state: "in_progress", percent: 60, minutes: 90, checked_at: "2026-12-30T18:20:00Z" }, { inspection_id: "A" }),
    insp({ state: "finished", percent: 100, finished_at: "2026-12-30T19:54:54Z", checked_at: "2026-12-30T20:00:00Z" }, { inspection_id: "B" }),
    insp({ state: "unknown" }, { inspection_id: "C" }),
    insp(undefined, { inspection_id: "D" })] });
  made.length = 0;
  win.CCCInsp.screen();
  function cls(c) { return made.filter(function (n) { return n.className === c; }); }
  assert.strictEqual(made.filter(function (n) { return /^in-card /.test(n.className); }).length, 4);
  assert.strictEqual(cls("in-cl is-in_progress").length, 1);
  assert.strictEqual(cls("in-cl is-finished").length, 1);
  assert.strictEqual(cls("in-cl is-unknown").length, 1);
  assert.strictEqual(made.filter(function (n) { return /^in-cl /.test(n.className); }).length, 3, "the fourth card has no clean line");
  var bars = cls("in-cl-bar");
  assert.strictEqual(bars.length, 2, "unknown has no bar");
  assert.deepStrictEqual(bars.map(function (b) { return b.kids[0].style.width; }), ["60%", "100%"]);
  assert.strictEqual(bars[0].attrs["aria-valuenow"], "60");
  assert.strictEqual(bars[0].attrs["aria-valuetext"], "About 60% done");
  assert.deepStrictEqual(cls("in-cl-main").map(function (n) { return n.textContent.replace(/\u202f/g, " "); }), ["About 60% done", "Finished, 2:54 PM", "No live information. Check with the back office."]);
});
console.log("clean line on the inspection card: " + passed + " tests passed");
