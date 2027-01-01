/* Could not get in, on the Inspections tab (Cristy, December 31, 2026). Run: node tests/inspections_blocked.test.js */
var fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
function read(f) { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); }
function node(tag, attrs, kids) { return { tag: tag, attrs: attrs || {}, kids: (Array.isArray(kids) ? kids : kids ? [kids] : []).filter(Boolean), style: {}, click: function () { this.clicked = true; } }; }
function find(n, k) { if (!n) return null; if (Array.isArray(n)) { for (var i = 0; i < n.length; i++) { var f = find(n[i], k); if (f) return f; } return null; }
  if (n.attrs && n.attrs["data-k"] === k) return n; return find(n.kids, k); }
function text(n) { return !n ? "" : Array.isArray(n) ? n.map(text).join(" ") : (n.attrs.text || "") + " " + text(n.kids); }
function has(n, cls) { if (!n) return false; if (Array.isArray(n)) return n.some(function (x) { return has(x, cls); }); return (" " + (n.attrs.class || "") + " ").indexOf(" " + cls + " ") >= 0 || has(n.kids, cls); }
var calls = [], answers = {}, timers = [], signedOut = 0, renders = 0;
var strings = { en: {}, es: {} };
var win = { document: { addEventListener: function () {}, activeElement: null, querySelector: function () { return null; }, visibilityState: "visible" },
  addEventListener: function () {}, setInterval: function () {}, setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms }); }, Intl: Intl, Date: Date, Promise: Promise,
  CCC_I18N: { strings: strings, locales: { en: "en-US", es: "es-US" }, formatShort: function () { return ""; } },
  CCCPortal: { h: node, icon: function (n) { return node("svg", { icon: n }); }, state: { lang: "en", token: "tok" }, randomId: (function () { var n = 0; return function () { n++; return "id" + ("00000000000000" + n).slice(-14); }; })(),
    t: function (k, v) { return k + (v ? JSON.stringify(v) : ""); }, render: function () { renders++; }, signOut: function () { signedOut++; }, backButton: function () { return node("back"); },
    msgBox: function (kind, icon, words) { return node("box", { class: "msg-" + kind, text: words }); }, loading: function () { return node("loading"); }, retry: function () { return node("retry"); },
    withMessages: function (fn) { win.CCCMsg = win.CCCMsgLater; fn(win.CCCMsg || null); },
    api: function (action, body) { calls.push({ action: action, body: body }); var a = answers[action]; return Promise.resolve(typeof a === "function" ? a(body) : a); } } };
win.window = win; vm.createContext(win);
vm.runInContext(read("inspections_i18n.js"), win); vm.runInContext(read("inspections.js"), win);
var I = win.CCCInsp;
function tick() { return new Promise(function (ok) { setImmediate(ok); }); }
function runTimers(max) { timers.splice(0).forEach(function (x) { if (x.ms <= max) x.fn(); else timers.push(x); }); }
function insp(id, more) { return Object.assign({ inspection_id: id, property_name: "Home " + id, unit: "2", region: "Jacksonville", date: "2026-12-31", day: "today", scheduled_time: "", window_start: "08:00",
  latest_start: "09:30", status: "scheduled", supervisor_id: "s1", supervisor_name: "Sup", breezeway_url: "" }, more); }
function listAnswer(more) { return Object.assign({ ok: true, scope: "own", today: "2026-12-31", tomorrow: "2027-01-01", block_thread: "g:leaders",
  inspections: [insp("A", { can_block: true }), insp("B"), insp("C", { blocked: { reason: "owner", at: "x" } }), insp("D", { status: "completed", blocked: { reason: "guest" } })] }, more); }
(async function () {
  /* The words: both languages, no dash used as a dash */
  win.CCC_INSPECTIONS_I18N.filter(function (r) { return /^in_(bl_|st_blocked|pg_blocked|sc_excused)/.test(r[0]); }).forEach(function (r) {
    assert(r[1] && r[2], r[0]); assert(!/[\u2013\u2014]| - /.test(r[1] + r[2]), "no dash in " + r[0]); });
  ["guest", "owner"].forEach(function (k) { ["in_bl_r_", "in_bl_note_", "in_bl_msg_"].forEach(function (p) { assert(strings.en[p + k] && strings.es[p + k], p + k); }); });
  assert.deepStrictEqual([I.blockedWhy({ blocked: { reason: "owner" } }), I.blockedWhy({ blocked: { reason: "<b>" } }), I.blockedWhy({ blocked: "x" }), I.blockedWhy({ status: "completed", blocked: { reason: "guest" } }), I.blockedWhy({})],
    ["owner", "guest", "", "", ""]);

  /* The list: the button only where the backend says so, a blocked card says why, a completed one is just completed */
  answers.inspections_list = listAnswer();
  I.screen(); runTimers(0); await tick();
  var s = I.screen();
  assert(find(s, "bl-open-A"), "A has the button"); assert(!find(s, "bl-open-B") && !find(s, "bl-open-C") && !find(s, "bl-open-D"));
  assert(/in_bl_note_owner/.test(text(s)) && !/in_bl_note_guest/.test(text(s)));
  assert(has(s, "is-blocked") && /in_pg_blocked\{"n":1\}/.test(text(s)), "counted apart, never as overdue");
  /* With no block_thread there is no button at all */
  answers.inspections_list = listAnswer({ block_thread: "" }); find(s, "again").attrs.on.click(); await tick();
  assert(!find(I.screen(), "bl-open-A"));
  answers.inspections_list = listAnswer(); find(I.screen(), "again").attrs.on.click(); await tick();

  /* Opening the form: Send waits for a picture */
  find(I.screen(), "bl-open-A").attrs.on.click();
  s = I.screen();
  assert(find(s, "bl-send").attrs.disabled === true && find(s, "bl-guest").attrs["aria-pressed"] === "true");
  find(s, "bl-owner").attrs.on.click(); s = I.screen();
  assert.strictEqual(find(s, "bl-owner").attrs["aria-pressed"], "true");
  /* A picture that cannot be read */
  win.CCCMsgLater = { preparePhoto: function () { return Promise.reject(new Error("bad")); } };
  var fileInput = s.kids.length && (function pick(n) { if (Array.isArray(n)) { for (var i = 0; i < n.length; i++) { var f = pick(n[i]); if (f) return f; } return null; } return n.attrs && n.attrs.type === "file" ? n : pick(n.kids); })(s);
  assert(fileInput && fileInput.attrs.accept === "image/*");
  fileInput.attrs.on.change({ target: { files: [{ size: 10 }] } }); await tick();
  s = I.screen(); assert(/in_bl_err_photo/.test(text(s)) && find(s, "bl-send").attrs.disabled === true);
  /* A good picture */
  win.CCCMsg.preparePhoto = function () { return Promise.resolve({ full: "FULL", thumb: "THUMB", w: 10, h: 10 }); };
  fileInput.attrs.on.change({ target: { files: [{ size: 10 }] } }); await tick();
  s = I.screen(); assert.strictEqual(find(s, "bl-send").attrs.disabled, false); assert(!/in_bl_err/.test(text(s)));

  /* The picture does not send: nothing is reported, and Send is there again */
  calls = []; answers.messages_send = { ok: false, error: { code: "SERVER" } };
  find(s, "bl-send").attrs.on.click(); await tick(); await tick();
  assert.deepStrictEqual(calls.map(function (c) { return c.action; }), ["messages_send"]);
  var sent = calls[0].body;
  assert.deepStrictEqual([sent.thread_id, sent.photo.full, sent.photo.thumb, sent.lang, /^[A-Za-z0-9_-]{16,64}$/.test(sent.client_msg_id)], ["g:leaders", "FULL", "THUMB", "en", true]);
  assert(/in_bl_msg_owner\{"home":"Home A, 2"\}/.test(sent.text));
  s = I.screen(); assert(/in_bl_err_send/.test(text(s)));
  /* Not in the leaders chat */
  answers.messages_send = { ok: false, error: { code: "FORBIDDEN" } }; find(s, "bl-send").attrs.on.click(); await tick(); await tick();
  assert(/in_bl_err_chat/.test(text(I.screen())));
  /* The picture sends, the report does not: the second try reports only, with the same message */
  calls = []; answers.messages_send = { ok: true, message: { seq: 77 } }; answers.inspection_blocked = { ok: false, error: { code: "SERVER" } };
  find(I.screen(), "bl-send").attrs.on.click(); await tick(); await tick(); await tick();
  assert.deepStrictEqual(calls.map(function (c) { return c.action; }), ["messages_send", "inspection_blocked"]);
  assert.strictEqual(calls[0].body.client_msg_id, sent.client_msg_id, "the same picture keeps its id");
  assert.deepStrictEqual([calls[1].body.inspection_id, calls[1].body.reason, calls[1].body.msg_seq], ["A", "owner", 77]);
  s = I.screen(); assert(/in_bl_err_save/.test(text(s)) && find(s, "bl-owner").attrs.disabled === true, "the reason is fixed once the picture is in the chat");
  calls = []; answers.inspection_blocked = { ok: true, blocked: { reason: "owner", at: "now" }, already: false };
  answers.inspections_list = listAnswer({ inspections: [insp("A", { blocked: { reason: "owner", at: "now" } }), insp("B")] });
  find(s, "bl-send").attrs.on.click(); await tick(); await tick(); await tick();
  assert.deepStrictEqual(calls.map(function (c) { return c.action; }), ["inspection_blocked", "inspections_list"], "the picture is never sent twice");
  s = I.screen();
  assert(/in_bl_done/.test(text(s)) && /in_bl_note_owner/.test(text(s)) && !find(s, "bl-open-A") && !find(s, "bl-send"));
  assert.strictEqual(signedOut, 0);
  /* The scorecard line */
  var sc = I.scorecard({ scorecard: { days: 7, people: [{ name: "E", done: 2, due: 4, percent: 50, band: "red", untracked: 0, excused: 2 }] } });
  assert(/in_sc_excused\{"n":2\}/.test(text(sc)));
  console.log("could not get in, screen: all passed");
})().catch(function (e) { console.error(e); process.exit(1); });
