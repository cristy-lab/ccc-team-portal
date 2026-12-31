/* CCC Team Portal "Payment Statements" screen (0.5.4, payroll phase 1), lazily loaded with
 * pay_i18n.js and pay.css.
 *
 * WHAT THIS SCREEN IS IN PHASE 1: the lock, and nothing behind it yet. A person makes a personal
 * 6 number pay passcode, enters it to open pay, and pay locks again by itself after 10 minutes. The
 * open screen says statements are coming. There is NO pay data anywhere in this file, and no call
 * here can return any (docs/API.md section 17).
 *
 * The rules this screen keeps:
 *   * The pay pass the backend hands back lives in memory only, in V below. It is never written to
 *     phone storage, never put in the address, and it is gone at sign out (reset()), when the page
 *     closes, and when it runs out. The passcode itself is held only while it is being typed and is
 *     wiped from V the moment it is sent.
 *   * Every decision is the backend's. The app shows the passcode rules so a person is not surprised,
 *     but the backend is what refuses a weak passcode, a phone that is not trusted, and a sixth wrong
 *     try. A changed copy of this file cannot open pay.
 *   * The screen closes when the pass runs out: a timer set to the backend's expires_at puts the lock
 *     back, even if the person never touches the phone again.
 *   * The owner has no pay lock (Cristy, December 23, 2026): when pay_status says passcode_required is
 *     false the screen opens at once, with no pass and no timer. That only picks the screen. Every pay
 *     call is still decided by the backend from the sign in token, so a changed copy of this file, or
 *     of that answer, gets PAY_LOCKED and the passcode screen.
 *   * pay_unlock and pay_passcode_set are never retried by web/api.js (they are not in
 *     RETRY_ACTIONS), because a retry would count as a second wrong try.
 *   * Every word comes from pay_i18n.js. There are no strings in this file.
 */
(function (root) {
  "use strict";

  var P = null;
  var V = null;
  var timer = 0;

  function blank() {
    return {
      step: "loading",     // loading, off, untrusted, set, unlock, change, open, error
      busy: false,
      msg: null,           // { key, vars, kind: "error" | "info" }
      f: { a: "", b: "", c: "" },
      pass: "",            // the pay pass, memory only
      exp: 0,              // when the pay pass runs out, ms
      noLock: false,       // the backend said this person has no pay lock (the owner)
      lockedUntil: 0,      // too many wrong tries: no tries before this, ms
      checked: false
    };
  }

  function now() { return Date.now(); }

  function stopTimer() {
    if (timer) root.clearTimeout(timer);
    timer = 0;
  }

  /* One timer, for whichever comes next: the pass running out, or the wrong try lock ending. */
  function arm() {
    stopTimer();
    var at = V.step === "open" ? (V.noLock ? 0 : V.exp) : V.lockedUntil > now() ? V.lockedUntil : 0;
    if (!at) return;
    timer = root.setTimeout(function () {
      timer = 0;
      if (!V) return;
      if (V.step === "open" && now() >= V.exp - 500) relock("pay_relocked");
      else if (V.lockedUntil && now() >= V.lockedUntil - 500) { V.lockedUntil = 0; V.msg = null; P.render(); }
      else arm();
    }, Math.max(at - now(), 0) + 250);   // at most 15 minutes away, the longest wrong try lock
  }

  function relock(key) {
    V.s = null;          // the pay lines go with the pass: nothing of them stays in memory
    V.pass = "";
    V.exp = 0;
    V.checked = false;
    V.step = "unlock";
    V.msg = key ? { key: key, kind: "info" } : null;
    stopTimer();
    P.render();
  }

  function wipe() { V.f = { a: "", b: "", c: "" }; }

  function opened(res) {
    var exp = Date.parse(res.expires_at || "");
    V.pass = String(res.pay_pass || "");
    V.exp = isNaN(exp) ? now() + 600000 : exp;
    V.step = V.pass ? "open" : "unlock";
    V.lockedUntil = 0;
    V.checked = false;
    arm();
  }

  /* What every refusal means for this screen. Returns true when it was handled. */
  function failed(res) {
    var e = (res && res.error) || {};
    var code = e.code || "SERVER";
    var reason = e.reason || "";
    if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") { P.signOut("signin_again"); return true; }
    if (reason === "PAY_OFF") { V.step = "off"; V.msg = null; return true; }
    if (reason === "PHONE_NOT_TRUSTED") { V.step = "untrusted"; V.msg = null; return true; }
    if (reason === "NO_PASSCODE") { V.step = "set"; V.msg = null; return true; }
    if (reason === "PAY_LOCKED") { V.noLock = false; V.pass = ""; V.exp = 0; V.step = "unlock"; V.msg = { key: "pay_relocked", kind: "info" }; return true; }
    if (code === "RATE_LIMITED" && reason === "PASSCODE_TRIES") {
      V.lockedUntil = now() + (Number(e.retry_after_s) || 900) * 1000;
      V.msg = null;
      arm();
      return true;
    }
    if (code === "BAD_PASSCODE") { V.msg = { key: "pay_err_bad", kind: "error" }; return true; }
    if (code === "VALIDATION") {
      V.msg = { kind: "error", key: reason === "TOO_SIMPLE" ? "pay_err_simple" : reason === "LIKE_PIN" ? "pay_err_pin"
        : reason === "LIKE_CODE" ? "pay_err_code" : "pay_err_format" };
      return true;
    }
    V.msg = { key: code === "NETWORK" ? "pay_err_network" : "pay_err_server", kind: "error" };
    return false;
  }

  /* ---- calls ---- */

  function status() {
    V.busy = true;
    P.api("pay_status", { token: P.state.token }).then(function (res) {
      if (!V) return;
      V.busy = false;
      if (res.ok === true) {
        V.msg = null;
        if (!res.trusted_phone) V.step = "untrusted";
        else if (res.passcode_required === false) { V.noLock = true; V.step = "open"; }
        else if (!res.has_passcode) V.step = "set";
        else {
          V.step = "unlock";
          var s = Number(res.locked_s) || 0;
          if (s > 0) { V.lockedUntil = now() + s * 1000; arm(); }
        }
      } else if (!failed(res)) {
        V.step = "error";
      }
      P.render();
    });
  }

  /* The one pay endpoint of Phase 1. It proves the pass is good, and holds no pay data. */
  function check() {
    V.checked = true;
    P.api("pay_check", { token: P.state.token, pay_pass: V.pass }).then(function (res) {
      if (!V || V.step !== "open") return;
      if (res.ok === true) {
        var exp = Date.parse(res.expires_at || "");
        if (!isNaN(exp)) { V.exp = exp; arm(); }
        return;
      }
      if (failed(res)) P.render();
    });
  }

  function sixDigits(s) { return /^[0-9]{6}$/.test(s); }

  function submitSet() {
    if (V.busy) return;
    var changing = V.step === "change";
    var fresh = V.f.a, again = V.f.b, current = V.f.c;
    if (!sixDigits(fresh) || (changing && !sixDigits(current))) { V.msg = { key: "pay_err_format", kind: "error" }; P.render(); return; }
    if (fresh !== again) { V.msg = { key: "pay_err_mismatch", kind: "error" }; V.f.b = ""; P.render(); return; }
    var body = { token: P.state.token, passcode: fresh };
    if (changing) body.current = current;
    wipe();
    V.busy = true;
    V.msg = null;
    P.render();
    P.api("pay_passcode_set", body).then(function (res) {
      if (!V) return;
      V.busy = false;
      if (res.ok === true) {
        opened(res);
        if (res.changed) V.msg = { key: "pay_changed", kind: "info" };
      } else {
        failed(res);
      }
      P.render();
    });
  }

  function submitUnlock() {
    if (V.busy || V.lockedUntil > now()) return;
    var code = V.f.a;
    if (!sixDigits(code)) { V.msg = { key: "pay_err_format", kind: "error" }; P.render(); return; }
    wipe();
    V.busy = true;
    V.msg = null;
    P.render();
    P.api("pay_unlock", { token: P.state.token, passcode: code }).then(function (res) {
      if (!V) return;
      V.busy = false;
      if (res.ok === true) opened(res);
      else failed(res);
      P.render();
    });
  }

  /* ---- drawing ---- */

  function field(key, label, auto, onEnter) {
    var h = P.h;
    var id = "pay-" + key;
    return h("label", { class: "pay-field", for: id }, [
      h("span", { class: "pay-label", text: label }),
      h("input", {
        id: id, type: "password", inputmode: "numeric", pattern: "[0-9]*", maxlength: "6",
        autocomplete: auto, class: "code-input pay-input", value: V.f[key], disabled: V.busy,
        on: {
          input: function (e) {
            var clean = String(e.target.value || "").replace(/[^0-9]/g, "").slice(0, 6);
            if (clean !== e.target.value) e.target.value = clean;
            V.f[key] = clean;
          },
          keydown: function (e) { if (e.key === "Enter") { e.preventDefault(); onEnter(); } }
        }
      })
    ]);
  }

  function button(label, fn, secondary) {
    return P.h("button", {
      type: "button", class: "btn " + (secondary ? "btn-secondary" : "btn-primary"), disabled: V.busy,
      on: { click: fn }
    }, label);
  }

  function lead(head, body) {
    var h = P.h;
    return [h("h2", { class: "pay-head", text: head }), body ? h("p", { class: "pay-body", text: body }) : null];
  }

  function timeOf(ms) {
    try {
      return new Date(ms).toLocaleTimeString(P.state.lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return new Date(ms).toTimeString().slice(0, 5);
    }
  }

  /* ================================================================== */
  /* Payment Statements (docs/API.md section 19)                         */
  /* ================================================================== */
  /* HARD RULE (Cristy, December 17, 2026): cleaners never see what clients pay CCC. This screen
     draws only what the backend's whitelist sends: each person's own pay, the facts of each line, and
     the flags. It has no field for anything else, keeps nothing in phone storage, writes no data
     attribute with a value in it, and logs nothing. Everything below lives in V.s, in memory, and is
     dropped the moment pay locks again. */

  var SERVICES = ["turnover", "deep_clean", "mid_stay", "touch_up", "inspection", "laundry", "other"];
  var FIELDS = ["local_date", "property", "service", "crew_names", "clock_in", "clock_out"];
  /* A clean that is not on a statement (POP-174, docs/API.md 19.7): the kind of its card, and its types. */
  var MISSING = "missing_clean";
  var CLEAN_TYPES = ["turnover", "mid_stay", "deep_clean", "inspection", "other"];
  /* A request to remove a clean (POP-176, docs/API.md 19.8): the kind of its card, and its reasons. */
  var REMOVE = "remove_clean";
  var WHYS = ["not_done", "wrong_assignment", "duplicate", "other"];

  function blankStatements() {
    return {
      owner: V.noLock,     // only the owner has no pay lock
      loading: true, at: 0, error: null, stmt: null, review: null, role: "", tab: "mine", period: 0,
      form: null,          // { line, values, err, field, busy, reply } while a correction is being entered
      box: null,           // { id, mode, text, err } while a note is being written: return, reply or reject
      notes: {},           // correction_id -> Cristy's note for Claude, while she types it
      pick: "",            // the pay period chosen in Team review or Final approval
      note: null,          // { key, kind } after an action
      acting: "",          // the correction id an approve or reject is on its way for
      openPeople: {}       // person_id -> true while that cleaner's full statement is open in Team review
    };
  }

  function lang() { return P.state.lang === "es" ? "es" : "en"; }
  function locale() { return lang() === "es" ? "es-US" : "en-US"; }

  function money(cents) {
    if (cents === null || cents === undefined) return P.t("ps_amount_unknown");
    try {
      return (cents / 100).toLocaleString(locale(), { style: "currency", currency: "USD" });
    } catch (e) {
      return (cents < 0 ? "-$" : "$") + (Math.abs(cents) / 100).toFixed(2);
    }
  }

  var ROLES = ["cleaner", "supervisor", "office", "owner"];
  var MONTHS_ES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."];
  var WEEKDAYS_ES = ["dom.", "lun.", "mar.", "mié.", "jue.", "vie.", "sáb."];

  function dayWords(ymd, withYear) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || "")) return "";
    if (P.state.lang === "es") {
      // Written out by hand so every Spanish date reads like the "Revisado por" label from the
      // backend: "jue. 10 de dic." and "24 de dic. de 2026".
      var parts = ymd.split("-"), y = +parts[0], m = +parts[1], d = +parts[2];
      var wd = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
      return withYear ? d + " de " + MONTHS_ES[m - 1] + " de " + y : WEEKDAYS_ES[wd] + " " + d + " de " + MONTHS_ES[m - 1];
    }
    var opts = { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" };
    if (withYear) { delete opts.weekday; opts.year = "numeric"; }
    try { return new Date(ymd + "T12:00:00Z").toLocaleDateString(locale(), opts); } catch (e) { return ymd; }
  }

  function clockWords(stamp) {
    var m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(stamp || "");
    if (!m) return "";
    try {
      return new Date(m[1] + "T" + m[2] + ":00Z").toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
    } catch (e) { return m[2]; }
  }

  function momentWords(iso) {
    var ms = Date.parse(iso || "");
    if (isNaN(ms)) return "";
    try {
      if (P.state.lang === "es") {
        var ny = {};
        new Intl.DateTimeFormat("en-US", { year: "numeric", month: "numeric", day: "numeric", timeZone: "America/New_York" })
          .formatToParts(new Date(ms)).forEach(function (x) { ny[x.type] = x.value; });
        var clock = new Date(ms).toLocaleTimeString("es-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
        return ny.day + " de " + MONTHS_ES[+ny.month - 1] + ", " + clock;
      }
      return new Date(ms).toLocaleString(locale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
    } catch (e) { return iso; }
  }

  /* Durations are shown in minutes, never decimal hours (Cristy, December 21, 2026), so nobody reads
     0.46 hours as 46 minutes. Display only: line.hours and every pay figure stay exactly as sent. */

  /* Whole minutes between two "YYYY-MM-DDTHH:MM" clock times, or null. */
  function clockMinutes(a, b) {
    var ra = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(a || "");
    var rb = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(b || "");
    if (!ra || !rb) return null;
    var ms = Date.UTC(+rb[1], +rb[2] - 1, +rb[3], +rb[4], +rb[5]) - Date.UTC(+ra[1], +ra[2] - 1, +ra[3], +ra[4], +ra[5]);
    return isNaN(ms) || ms < 0 ? null : Math.round(ms / 60000);
  }

  /* Whole minutes from hours stored rounded to 2 decimals (no clock times, such as California
     inspections). The real time is anywhere from 18 seconds under to 18 seconds over the stored
     value; this is the smallest whole minute that real time could round to, so a value is never
     overstated: 0.46 gives 27 (really 27 min 25 s), 0.47 gives 28, 0.51 gives 30, 1.75 gives 105.
     Worked in whole seconds, so no floating point error moves a minute. */
  function storedHoursMinutes(n) {
    var hrs = Number(n);
    if (n === null || n === undefined || n === "" || !isFinite(hrs) || hrs < 0) return null;
    var centi = Math.round(hrs * 100);
    if (centi === 0) return 0;
    var lowest = centi * 36 - 18;
    return Math.max(1, Math.floor((lowest - 30) / 60) + 1);
  }

  /* "27 min", "1 h 15 min", "2 h" (the same in English and Spanish). */
  function minutesWords(min) {
    if (min === null || min === undefined) return "";
    var hh = Math.floor(min / 60), mm = min % 60;
    if (!hh) return P.t("ps_dur_min", { m: String(mm) });
    return mm ? P.t("ps_dur_hm", { h: String(hh), m: String(mm) }) : P.t("ps_dur_h", { h: String(hh) });
  }

  /* The duration of a line in words, or "" when it has no hours recorded (as before). */
  function durationWords(line) {
    if (line.hours === null || line.hours === undefined || line.hours === "") return "";
    var min = line.clock_in && line.clock_out ? clockMinutes(line.clock_in, line.clock_out) : null;
    if (min === null) min = storedHoursMinutes(line.hours);
    return minutesWords(min);
  }

  function serviceWords(code) { return code ? P.t("ps_svc_" + (SERVICES.indexOf(code) !== -1 ? code : "other")) : ""; }

  function fieldValueWords(field, v) {
    if (field === "amount_cents") return money(v === "" || isNaN(Number(v)) ? null : Number(v));
    if (v === null || v === undefined || v === "") return P.t("ps_not_recorded");
    if (field === "local_date") return dayWords(v, true);
    if (field === "service") return serviceWords(v);
    if (field === "cleaned_with" && v === "solo") return P.t("ps_mc_solo");
    if (field === "clock_in" || field === "clock_out") return dayWords(String(v).slice(0, 10)) + ", " + clockWords(v);
    return String(v);
  }

  /* ---- calls ---- */

  function payCall(action, fields) {
    var body = { token: P.state.token };
    if (!V.noLock) body.pay_pass = V.pass;
    for (var k in (fields || {})) body[k] = fields[k];
    return P.api(action, body);
  }

  /* A refusal that is about the lock (signed out, pass ran out, pay switched off) is handled by the lock. */
  function lockFailure(res) {
    var e = (res && res.error) || {};
    if (e.code === "AUTH_INVALID" || e.code === "AUTH_EXPIRED" || e.reason === "PAY_LOCKED" ||
        e.reason === "PAY_OFF" || e.reason === "PHONE_NOT_TRUSTED") {
      failed(res);
      if (V.step !== "open") V.s = null;
      P.render();
      return true;
    }
    return false;
  }

  function load() {
    if (!V || !V.s || V.step !== "open") return;
    var s = V.s;
    s.loading = true;
    s.at = now();
    loadLogo();
    var wantReview = s.role !== "cleaner";
    var pick = s.pick || (s.review && s.review.period ? s.review.period.period_id : "");
    // The owner has no statement of her own on this screen, so only the review is asked for. Everybody
    // else sees their own pay the moment it comes, without waiting for the longer Team review.
    var mine = s.owner ? Promise.resolve(null) : payCall("pay_statement");
    if (!s.stmt && wantReview) mine.then(function (st) {
      if (!V || V.s !== s || !s.loading || !st || st.ok !== true) return;
      s.stmt = st;
      P.render();
    });
    Promise.all([
      mine,
      wantReview ? payCall("pay_review", pick ? { period_id: pick } : {}) : Promise.resolve(null)
    ]).then(function (out) {
      if (!V || V.s !== s) return;
      var st = out[0], rv = out[1];
      if (st && st.ok !== true && lockFailure(st)) return;
      if (rv && rv.ok !== true && lockFailure(rv)) return;
      s.loading = false;
      if (s.owner) st = rv;
      if (!st || st.ok !== true) {
        s.error = st && st.error && st.error.code === "NETWORK" ? "pay_err_network" : "pay_err_server";
      } else {
        s.error = null;
        if (!s.owner) s.stmt = st;
        if (!s.owner && s.period >= st.periods.length) s.period = 0;
      }
      if (rv && rv.ok === true) {
        s.review = rv; s.role = rv.role;
        // Cristy, Dec 17, 2026: the owner sees only the owner side (Final approval, Team review), never a
        // personal "My pay" statement like an employee. Final approval opens first.
        if (s.role === "owner" && s.tab !== "final" && s.tab !== "review") s.tab = "final";
      }
      else if (rv && rv.error && rv.error.reason === "NOT_REVIEWER") { s.review = null; s.role = "cleaner"; if (s.tab !== "mine") s.tab = "mine"; }
      P.render();
    });
  }

  function errKey(res) {
    var e = (res && res.error) || {};
    var known = ["PAY_NOT_EDITABLE", "FIELD_NOT_ALLOWED", "NO_CHANGE", "DATE_PERIOD", "SERVICE_LIST", "TIME_FORMAT",
      "CLOCK_IN_DATE", "CLOCK_ORDER", "SHIFT_LONG", "TEXT", "REASON", "NOT_YOURS", "NOT_RED", "OPEN_CORRECTION",
      "WRONG_ORDER", "CLOSED", "NOT_FOUND", "NOT_OWNER", "SUPERVISOR_ONLY", "NOTE", "CLIENT_PAY", "CHANGED", "NO_SUPERVISOR",
      "DATE_FUTURE", "DUPLICATE_CLEAN", "ON_STATEMENT", "PERIOD_PAID",
      "REMOVAL_PENDING", "REMOVE_REASON", "NOT_A_CLEAN", "NOT_PAYER", "PAY_METHOD", "CHECK_NUMBER"];
    if (known.indexOf(e.reason) !== -1) return "ps_err_" + e.reason;
    return e.code === "NETWORK" ? "pay_err_network" : "pay_err_server";
  }

  /* ---- the correction form ---- */

  function isTimed(line) { return !!line.clock_in || !!line.clock_out || (line.hours !== null && line.hours !== undefined); }

  /* reply: the note already typed, when a supervisor also fixes the facts while answering Cristy. The
     form then starts from what the correction already says. */
  function openForm(line, reply) {
    if (line.kind === MISSING) { openAdd(line, reply); return; }
    var at = { local_date: line.date, property: line.property, service: line.service, crew_names: (line.crew || []).join(", "),
      clock_in: line.clock_in, clock_out: line.clock_out };
    var isReply = reply !== undefined;
    if (isReply) line.correction.changes.forEach(function (ch) { if (ch.field in at) at[ch.field] = ch.new; });
    V.s.form = {
      line: line, err: null, field: "", busy: false, reply: isReply, at: at,
      values: {
        local_date: at.local_date || "", property: at.property || "", service: at.service || "", crew_names: at.crew_names,
        clock_in: (at.clock_in || "").slice(11), clock_out: (at.clock_out || "").slice(11), reason: reply || ""
      }
    };
    V.s.note = null;
    P.render();
    root.setTimeout(function () { var el = root.document.getElementById("ps-form-head"); if (el && el.focus) el.focus(); }, 0);
  }

  /* Only the values that differ from the line are sent, so an untouched field is never a change. */
  function formChanges(f) {
    var at = f.at, v = f.values, out = {};
    var day = v.local_date || at.local_date;
    if (v.local_date && v.local_date !== at.local_date) out.local_date = v.local_date;
    if (v.property.trim() !== (at.property || "")) out.property = v.property.trim();
    if (v.service && v.service !== at.service) out.service = v.service;
    if (v.crew_names.trim() !== at.crew_names) out.crew_names = v.crew_names.trim();
    if (isTimed(f.line)) {
      var cin = v.clock_in ? day + "T" + v.clock_in : "";
      var cout = v.clock_out ? day + "T" + v.clock_out : "";
      if (cin !== (at.clock_in || "") && cin) out.clock_in = cin;
      if (cout !== (at.clock_out || "") && cout) out.clock_out = cout;
    }
    return out;
  }

  function submitForm() {
    var f = V.s.form;
    if (!f || f.busy) return;
    var changes = formChanges(f);
    // Cristy, Dec 19, 2026: when the facts are already right, the note alone can be sent (a reason
    // only correction, for example a supervisor explaining the right rate). Only an empty form with
    // no note is still refused.
    if (!f.reply && !Object.keys(changes).length && f.values.reason.trim().length < 5) { f.err = "ps_err_NO_CHANGE"; f.field = "reason"; P.render(); return; }
    if (f.values.reason.trim().length < (f.reply ? 2 : 5)) { f.err = f.reply ? "ps_err_NOTE" : "ps_err_REASON"; f.field = "reason"; P.render(); return; }
    f.busy = true;
    f.err = null;
    P.render();
    var body = { changes: changes, reason: f.values.reason.trim() };
    if (f.reply) body.correction_id = f.line.correction.correction_id;
    else body.line_id = f.line.line_id;
    payCall(f.reply ? "pay_correction_reply" : "pay_correction_propose", body).then(function (res) {
      if (!V || !V.s || V.s.form !== f) return;
      f.busy = false;
      if (res.ok === true) {
        V.s.form = null;
        V.s.box = null;
        V.s.note = { key: V.s.role === "owner" ? "ps_sent_owner" : "ps_sent", kind: "info" };
        load();
      } else if (!lockFailure(res)) {
        f.err = errKey(res);
        f.field = (res.error && res.error.field) || "";
      }
      P.render();
    });
  }

  function formInput(f, name, type, label, extra) {
    var h = P.h, id = "ps-f-" + name;
    var attrs = {
      id: id, class: "ps-input", type: type, value: f.values[name], disabled: f.busy,
      "aria-invalid": f.field === name ? "true" : null,
      on: { input: function (e) { f.values[name] = String(e.target.value || ""); } }
    };
    for (var k in (extra || {})) attrs[k] = extra[k];
    return h("label", { class: "ps-field", for: id }, [h("span", { class: "ps-label", text: label }), h("input", attrs)]);
  }

  /* ---- a missing clean (POP-174, Cristy, December 23, 2026) ---- */

  function focusOn(id) {
    root.setTimeout(function () { var el = root.document.getElementById(id); if (el && el.focus) el.focus(); }, 0);
  }

  /* who: a person of Team review, or, with a reply, the missing clean Cristy sent back. */
  function openAdd(who, reply) {
    var rv = V.s.review, isReply = reply !== undefined, at = { local_date: "", property: "", service: "", cleaned_with: "" };
    if (isReply) who.correction.changes.forEach(function (ch) { at[ch.field] = ch.new; });
    var id = isReply ? who.period_id : rv.period.period_id;
    var solo = at.cleaned_with === "solo";
    V.s.form = {
      missing: true, who: who, at: at, reply: isReply, err: null, field: "", busy: false,
      period: (rv.period_list || []).concat(rv.period || []).filter(function (p) { return p.period_id === id; })[0] || { period_id: id, start: "", end: "" },
      values: { local_date: at.local_date, property: at.property, service: at.service, who: solo ? "solo" : at.cleaned_with ? "team" : "",
        names: solo ? "" : at.cleaned_with, reason: reply || "" }
    };
    V.s.note = null;
    P.render();
    focusOn("ps-form-head");
  }

  function today() {
    var d = new Date(now()), two = function (n) { return ("0" + n).slice(-2); };
    return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  }

  /* The first thing that is missing or wrong, [field, words], or null. The backend checks it all again. */
  function addProblem(f, clean) {
    var d = clean.local_date, p = f.period, v = f.values;
    if (!d || (p.start && d < p.start) || (p.end && d > p.end)) return ["local_date", "ps_err_DATE_PERIOD"];
    if (d > today()) return ["local_date", "ps_err_DATE_FUTURE"];
    if (!clean.property) return ["property", "ps_err_TEXT"];
    if (!v.who) return ["who", "ps_mc_err_with"];
    if (!clean.cleaned_with) return ["names", "ps_err_TEXT"];
    if (!clean.service) return ["service", "ps_mc_err_type"];
    var n = v.reason.trim().length;
    return n < (f.reply ? 2 : 5) ? ["reason", f.reply ? "ps_err_NOTE" : "ps_err_REASON"] : null;
  }

  function addWrong(f, field, key) {
    if (field === "cleaned_with") field = f.values.who === "team" ? "names" : "who";
    f.err = key;
    f.field = ["local_date", "property", "who", "names", "service", "reason", "reason_code"].indexOf(field) !== -1 ? field : "";
    if (f.field) focusOn("ps-f-" + f.field);
  }

  function submitAdd() {
    var f = V.s.form, v = f.values;
    if (f.busy) return;
    var clean = { local_date: v.local_date, property: v.property.trim(), service: v.service,
      cleaned_with: v.who === "solo" ? "solo" : v.who === "team" ? v.names.trim() : "" };
    var bad = addProblem(f, clean);
    if (bad) { addWrong(f, bad[0], bad[1]); P.render(); return; }
    var body = { reason: v.reason.trim() };
    if (f.reply) {
      body.correction_id = f.who.correction.correction_id;
      body.changes = {};
      for (var k in clean) if (clean[k] !== f.at[k]) body.changes[k] = clean[k];
    } else {
      body.person_id = f.who.person_id;
      body.period_id = f.period.period_id;
      body.clean = clean;
    }
    f.busy = true;
    f.err = null;
    f.field = "";
    P.render();
    payCall(f.reply ? "pay_correction_reply" : "pay_missing_clean_add", body).then(function (res) {
      if (!V || !V.s || V.s.form !== f) return;
      f.busy = false;
      if (res.ok === true) {
        V.s.form = null;
        V.s.box = null;
        V.s.note = { key: V.s.role === "owner" ? "ps_sent_owner" : "ps_mc_sent", kind: "info" };
        load();
      } else if (!lockFailure(res)) {
        addWrong(f, res.error && res.error.field, errKey(res));
      }
      P.render();
    });
  }

  /* What the forms for adding and for removing a clean share. */
  function formParts(f) {
    var h = P.h, t = P.t, v = f.values;
    var wrong = function () { return h("div", { role: "alert" }, P.msgBox("error", "alert", t(f.err))); };
    // Each problem is said right under its own field, so a phone shows both at once.
    var row = function (name, el) { return h("div", null, [el, f.err && f.field === name ? wrong() : null]); };
    var pick = function (name, label, options, redraw) {
      var id = "ps-f-" + name;
      return row(name, h("label", { class: "ps-field", for: id }, [
        h("span", { class: "ps-label", text: label }),
        h("select", {
          id: id, class: "ps-input", disabled: f.busy, "aria-invalid": f.field === name ? "true" : null,
          on: { change: function (e) { v[name] = String(e.target.value || ""); if (redraw) { P.render(); focusOn(id); } } }
        }, [["", t("ps_mc_choose")]].concat(options).map(function (o) {
          var el = h("option", { value: o[0], text: o[1] });
          if (o[0] === v[name]) el.selected = true;
          return el;
        }))
      ]));
    };
    var note = function (label, help) {
      return row("reason", h("label", { class: "ps-field", for: "ps-f-reason" }, [
        h("span", { class: "ps-label", text: label }),
        help ? h("span", { class: "ps-corr-meta", text: help }) : null,
        h("textarea", {
          id: "ps-f-reason", class: "textarea ps-reason", maxlength: "500", disabled: f.busy, value: v.reason,
          "aria-invalid": f.field === "reason" ? "true" : null,
          on: { input: function (e) { v.reason = String(e.target.value || ""); } }
        })
      ]));
    };
    var end = function (label, send) {
      var go = button(label, send);
      go.disabled = f.busy;
      return [f.err && !f.field ? wrong() : null, h("div", { class: "btn-row ps-actions" }, [
        go, button(t("pay_cancel"), function () { V.s.form = null; P.render(); }, true)])];
    };
    // A problem goes away once its field is changed. Not a render: that would close the keyboard.
    var fixing = function (e) {
      if (!f.field || e.target.id !== "ps-f-" + f.field) return;
      var said = this.querySelector("[role=alert]");
      if (said) said.parentNode.removeChild(said);
      e.target.removeAttribute("aria-invalid");
      f.err = null;
      f.field = "";
    };
    return { row: row, pick: pick, note: note, end: end, fixing: fixing };
  }

  function addView() {
    var h = P.h, t = P.t, f = V.s.form, v = f.values, parts = formParts(f), row = parts.row, pick = parts.pick;
    var p = f.period, last = p.end && p.end < today() ? p.end : today();
    return [h("div", { class: "ps-form", role: "form", "aria-labelledby": "ps-form-head", on: { input: parts.fixing } }, [
      h("h2", { id: "ps-form-head", class: "pay-head", tabindex: "-1", text: t(f.reply ? "ps_reply_label" : "ps_mc_add") }),
      h("p", { class: "ps-person", text: f.who.person_name + (p.start ? " · " + t("ps_period", { start: dayWords(p.start), end: dayWords(p.end) }) : "") }),
      place(f.who),
      h("p", { class: "pay-body", text: t("ps_mc_lead") }),
      f.reply ? thread(f.who.correction) : null,
      h("div", { class: "ps-paynote" }, [P.icon("lock"), h("p", { text: t("ps_mc_pay_note") })]),
      row("local_date", formInput(f, "local_date", "date", t("ps_mc_date"), { min: p.start || null, max: last, required: true })),
      row("property", formInput(f, "property", "text", t("ps_mc_unit"), { maxlength: "80", autocomplete: "off", required: true })),
      pick("who", t("ps_mc_with"), [["solo", t("ps_mc_solo")], ["team", t("ps_mc_team")]], true),
      v.who === "team" ? row("names", formInput(f, "names", "text", t("ps_mc_names"), { maxlength: "80", autocomplete: "off", required: true })) : null,
      pick("service", t("ps_mc_type"), CLEAN_TYPES.map(function (c) { return [c, serviceWords(c)]; })),
      parts.note(t(f.reply ? "ps_reply_label" : "ps_mc_notes"), f.reply ? "" : t("ps_mc_notes_help"))
    ].concat(parts.end(t("ps_send"), submitAdd)))];
  }

  /* ---- removing a clean (POP-176, Cristy, December 23, 2026) ---- */

  function openRemove(line) {
    V.s.form = { remove: true, line: line, err: null, field: "", busy: false, values: { reason_code: "", reason: "" } };
    V.s.note = null;
    P.render();
    focusOn("ps-form-head");
  }

  function submitRemove() {
    var f = V.s.form, v = f.values, n = v.reason.trim().length;
    if (f.busy) return;
    if (!v.reason_code) { addWrong(f, "reason_code", "ps_err_REMOVE_REASON"); P.render(); return; }
    if (n < 5 && (n || v.reason_code === "other")) { addWrong(f, "reason", "ps_err_REASON"); P.render(); return; }
    f.busy = true;
    f.err = null;
    f.field = "";
    P.render();
    payCall("pay_clean_remove", { line_id: f.line.line_id, person_id: f.line.person_id, period_id: f.line.period_id,
      reason_code: v.reason_code, reason: v.reason.trim() }).then(function (res) {
      if (!V || !V.s || V.s.form !== f) return;
      f.busy = false;
      if (res.ok === true) {
        V.s.form = null;
        V.s.note = { key: V.s.role === "owner" ? "ps_rm_done" : "ps_rm_sent", kind: "info" };
        load();
      } else if (!lockFailure(res)) {
        addWrong(f, res.error && res.error.field, errKey(res));
      }
      P.render();
    });
  }

  function removeView() {
    var h = P.h, t = P.t, f = V.s.form, parts = formParts(f), owner = V.s.role === "owner";
    return [h("div", { class: "ps-form", role: "form", "aria-labelledby": "ps-form-head", on: { input: parts.fixing } }, [
      h("h2", { id: "ps-form-head", class: "pay-head", tabindex: "-1", text: t("ps_rm_remove") }),
      h("p", { class: "ps-person", text: f.line.person_name }),
      place(f.line),
      lineCard(f.line, { compact: true }),
      h("p", { class: "pay-body", text: t(owner ? "ps_rm_lead_owner" : "ps_rm_lead") }),
      parts.pick("reason_code", t("ps_rm_why"), WHYS.map(function (c) { return [c, t("ps_rm_why_" + c)]; }), true),
      parts.note(t(f.values.reason_code === "other" ? "ps_rm_notes_needed" : "ps_rm_notes"), t("ps_rm_notes_help"))
    ].concat(parts.end(t(owner ? "ps_rm_now" : "ps_send"), submitRemove)))];
  }

  function badge(key) { return P.h("p", { class: "ps-mc-badge" }, [P.icon("alert"), P.h("span", { text: P.t(key) })]); }

  /* A removal on its own: in Final approval, back with the supervisor, or, once approved, what is left of the clean. */
  function removalCard(line, opts) {
    var h = P.h, t = P.t, c = line.correction, gone = c.status === "owner_approved";
    var facts = [["ps_mc_date", fieldValueWords("local_date", line.date)], ["ps_mc_unit", fieldValueWords("property", line.property)],
      ["ps_mc_type", fieldValueWords("service", line.service)]];
    if (!gone) facts.push(["ps_field_amount_cents", money(line.amount_cents)]);
    facts.push(["ps_rm_by", c.entered_by.name]);
    if (WHYS.indexOf(c.removal_reason) !== -1) facts.push(["ps_rm_reason", t("ps_rm_why_" + c.removal_reason)]);
    var card = h("article", { class: "ps-line ps-missing ps-removal" }, [
      badge(gone ? "ps_rm_gone" : "ps_rm_remove"),
      opts.person ? h("p", { class: "ps-person", text: line.person_name }) : null,
      opts.person ? place(line) : null,
      h("dl", { class: "ps-mc" }, facts.map(function (r) { return h("div", null, [h("dt", { text: t(r[0]) }), h("dd", { text: r[1] })]); }))
    ]);
    card.appendChild(correctionBox(c, line, opts.act !== false));
    return card;
  }

  /* What Cristy needs at a glance: who, when, where, what and with whom. The notes are in the box under it. */
  function missingCard(line, opts) {
    var h = P.h, t = P.t, facts = {};
    line.correction.changes.forEach(function (ch) { facts[ch.field] = ch.new; });
    var card = h("article", { class: "ps-line ps-missing" }, [
      badge("ps_mc_badge"),
      opts.person ? h("p", { class: "ps-person", text: line.person_name }) : null,
      opts.person ? place(line) : null,
      h("dl", { class: "ps-mc" }, [["ps_mc_date", "local_date"], ["ps_mc_unit", "property"], ["ps_mc_type", "service"], ["ps_field_cleaned_with", "cleaned_with"]].map(function (r) {
        return h("div", null, [h("dt", { text: t(r[0]) }), h("dd", { text: fieldValueWords(r[1], facts[r[1]]) })]);
      }))
    ]);
    card.appendChild(correctionBox(line.correction, line, opts.act !== false));
    return card;
  }

  function formView() {
    var h = P.h, t = P.t, f = V.s.form, line = f.line, v = f.values;
    var timed = isTimed(line);
    var input = function (name, type, label, extra) { return formInput(f, name, type, label, extra); };
    var svc = h("label", { class: "ps-field", for: "ps-f-service" }, [
      h("span", { class: "ps-label", text: t("ps_f_service") }),
      h("select", {
        id: "ps-f-service", class: "ps-input", disabled: f.busy,
        on: { change: function (e) { v.service = String(e.target.value || ""); } }
      }, SERVICES.map(function (code) {
        var o = h("option", { value: code, text: serviceWords(code) });
        if (code === v.service) o.selected = true;
        return o;
      }))
    ]);
    var stmt = V.s.stmt;
    var per = stmt && stmt.periods ? stmt.periods.filter(function (p) { return p.period_id === line.period_id; })[0] : null;
    var range = per ? { min: per.start, max: per.end } : (V.s.review && V.s.review.period ? { min: V.s.review.period.start, max: V.s.review.period.end } : {});
    return [
      h("div", { class: "ps-form", role: "form", "aria-labelledby": "ps-form-head" }, [
        h("h2", { id: "ps-form-head", class: "pay-head", tabindex: "-1", text: t(f.reply ? "ps_reply_label" : "ps_edit") }),
        h("p", { class: "pay-body", text: t("ps_form_lead") }),
        lineCard(line, { compact: true }),
        f.reply ? thread(line.correction) : null,
        h("div", { class: "ps-paynote" }, [P.icon("lock"), h("p", { text: t("ps_f_pay_note") })]),
        input("local_date", "date", t("ps_f_date"), { min: range.min, max: range.max }),
        input("property", "text", t("ps_f_property"), { maxlength: "80", autocomplete: "off" }),
        svc,
        input("crew_names", "text", t("ps_f_crew"), { maxlength: "80", autocomplete: "off" }),
        timed ? h("div", { class: "ps-times" }, [
          input("clock_in", "time", t("ps_f_in")),
          input("clock_out", "time", t("ps_f_out"))
        ]) : null,
        timed ? h("p", { class: "pay-note", text: t("ps_f_shift_note") }) : null,
        h("label", { class: "ps-field", for: "ps-f-reason" }, [
          h("span", { class: "ps-label", text: t(f.reply ? "ps_reply_label" : "ps_f_reason") }),
          h("textarea", {
            id: "ps-f-reason", class: "textarea ps-reason", maxlength: "500", disabled: f.busy, value: v.reason,
            "aria-invalid": f.field === "reason" ? "true" : null,
            on: { input: function (e) { v.reason = String(e.target.value || ""); } }
          })
        ]),
        f.err ? h("div", { role: "alert" }, P.msgBox("error", "alert", t(f.err))) : null,
        h("div", { class: "btn-row ps-actions" }, [
          button(t("ps_send"), submitForm),
          button(t("pay_cancel"), function () { V.s.form = null; P.render(); }, true)
        ])
      ])
    ];
  }

  /* ---- between the supervisor and Cristy (December 23, 2026) ---- */

  var DONE = { approve: "ps_final_msg", "return": "ps_returned_msg", reply: "ps_sent", sup: "ps_sent", reject: "ps_rejected_msg", keep: "ps_rm_kept" };

  /* what: approve, return, keep (Cristy, on a removal: a no, the clean stays), reply (the supervisor), sup or reject (the supervisor, on a
     correction a cleaner entered before December 23, 2026). */
  function decide(c, what, note, line) {
    if (V.s.acting) return;
    V.s.acting = c.correction_id;
    V.s.note = null;
    P.render();
    var body = { correction_id: c.correction_id };
    if (note) body.reason = note;
    var action = "pay_correction_final";
    if (what === "reply") action = "pay_correction_reply";
    else if (what === "sup" || what === "reject") { action = "pay_correction_approve"; body.decision = what === "sup" ? "approve" : "reject"; }
    else { body.decision = what === "keep" ? "reject" : what; body.seen_status = c.status; }
    payCall(action, body).then(function (res) {
      if (!V || !V.s) return;
      V.s.acting = "";
      if (res.ok === true) {
        V.s.box = null;
        delete V.s.notes[c.correction_id];
        V.s.note = { key: what !== "approve" || !line ? DONE[what] : line.kind === MISSING ? "ps_mc_done" : line.kind === REMOVE ? "ps_rm_done" : DONE.approve, kind: "info" };
        load();
      } else if (!lockFailure(res)) {
        if (V.s.box) V.s.box.err = errKey(res);
        else V.s.note = { key: errKey(res), kind: "error" };
        if (res.error && res.error.reason === "CHANGED") load();
      }
      P.render();
    });
  }

  function noteField(id, label, value, onInput, help) {
    var h = P.h;
    return h("label", { class: "ps-field ps-notefield", for: id }, [
      h("span", { class: "ps-label", text: label }),
      help ? h("span", { class: "ps-corr-meta", text: help }) : null,
      h("textarea", {
        id: id, class: "textarea ps-reason", maxlength: "500", value: value, disabled: !!V.s.acting,
        on: { input: function (e) { onInput(String(e.target.value || "")); } }
      })
    ]);
  }

  function openBox(c, mode) { V.s.box = { id: c.correction_id, mode: mode, text: "", err: null }; P.render(); }

  /* One note being written on one line: Cristy's note back, the supervisor's reply, or a no. */
  function noteBox(c, line) {
    var h = P.h, t = P.t, b = V.s.box;
    var min = b.mode === "reject" ? 5 : 2, keep = b.mode === "keep";
    return h("div", { class: "ps-reject" }, [
      noteField("ps-box-" + c.correction_id, t("ps_" + b.mode + "_label"), b.text, function (v) { b.text = v; }),
      b.err ? h("div", { role: "alert" }, P.msgBox("error", "alert", t(b.err))) : null,
      h("div", { class: "ps-decide" }, [
        button(t(b.mode === "reply" ? "ps_send" : keep ? "ps_rm_keep" : "ps_note_send"), function () {
          if (b.text.trim().length < min && !(keep && !b.text.trim())) { b.err = min === 5 ? "ps_err_REASON" : "ps_err_NOTE"; P.render(); return; }
          b.err = null;
          decide(c, b.mode, b.text.trim());
        }),
        button(t("pay_cancel"), function () { V.s.box = null; P.render(); }, true)
      ]),
      b.mode === "reply" && line.kind !== REMOVE ? h("button", { type: "button", class: "link-btn pay-link", on: { click: function () { openForm(line, b.text); } } }, t("ps_reply_facts")) : null
    ]);
  }

  function changeList(changes) {
    var h = P.h, t = P.t;
    return h("ul", { class: "ps-changes" }, (changes || []).map(function (ch) {
      return h("li", null, [
        h("span", { class: "ps-change-field", text: t("ps_field_" + ch.field) }),
        h("span", { text: t("ps_change", { old: fieldValueWords(ch.field, ch.old), new: fieldValueWords(ch.field, ch.new) }) })
      ]);
    }));
  }

  /* Every note on the line, oldest first, the same for the supervisor and Cristy. */
  var KINDS = ["sent", "approved", "returned", "replied", "final", "question", "kept"];
  function thread(c) {
    var h = P.h, t = P.t, L = lang();
    if (!c.thread || !c.thread.length) return null;
    return h("ol", { class: "ps-thread", "aria-label": t("ps_thread") }, c.thread.map(function (n) {
      var kind = KINDS.indexOf(n.kind) !== -1 ? n.kind : "sent";
      return h("li", { class: "ps-note ps-note-" + kind }, [
        h("p", { class: "ps-corr-meta", text: t(kind === "final" && c.removes_line_id ? "ps_rm_final" : "ps_th_" + kind) + " · " + n.name + ", " + momentWords(n.at) }),
        h("p", { class: "ps-note-text", text: n.note[L] || n.note.en })
      ]);
    }));
  }

  function correctionBox(c, line, act) {
    var h = P.h, t = P.t, L = lang();
    var closed = c.status === "owner_approved" ? "check" : c.status === "rejected" ? "close" : "";
    var cls = "ps-corr" + (closed === "check" ? " ps-corr-ok" : closed ? " ps-corr-no" : c.status === "returned" || c.status === "needs_clarification" ? " ps-corr-back" : "");
    var talk = thread(c);
    var out = h("div", { class: cls }, [
      h("p", { class: "ps-corr-status" }, [P.icon(closed || "clock"), h("strong", { text: c.words[L] })]),
      line.kind === MISSING || c.removes_line_id ? null : changeList(c.changes),
      talk,
      !talk && c.reason ? h("p", { class: "ps-corr-meta", text: t("ps_rev_reason", { reason: c.reason }) }) : null,
      !talk && c.entered_by ? h("p", { class: "ps-corr-meta", text: t("ps_rev_entered", { name: c.entered_by.name, date: momentWords(c.entered_by.at) }) }) : null,
      !talk && c.supervisor_approval ? h("p", { class: "ps-corr-meta", text: t("ps_rev_sup", { name: c.supervisor_approval.name, date: momentWords(c.supervisor_approval.at) }) }) : null,
      c.rejection ? h("p", { class: "ps-corr-meta", text: t(c.rejection.reason && !talk ? "ps_rev_rejected" : "ps_rev_rejected_by", { name: c.rejection.name, reason: c.rejection.reason }) }) : null,
      c.fix && c.fix.changes.length ? h("div", { class: "ps-fix" }, [h("strong", { text: t("ps_fix") }), changeList(c.fix.changes)]) : null,
      c.fix && c.fix.note && c.fix.note[L] ? h("p", { class: "ps-corr-meta", text: c.fix.note[L] }) : null
    ]);
    if (!act) return out;
    if (V.s.acting === c.correction_id) out.setAttribute("aria-busy", "true");
    if (V.s.box && V.s.box.id === c.correction_id) { out.appendChild(noteBox(c, line)); return out; }
    var id = c.correction_id, btns = [];
    if (line.can_reply) btns.push(button(t("ps_reply"), function () { openBox(c, "reply"); }));
    else if (line.can_approve && V.s.role === "owner") {
      out.appendChild(noteField("ps-final-" + id, t(line.kind === REMOVE ? "ps_rm_note" : "ps_final_note"), V.s.notes[id] || "", function (v) { V.s.notes[id] = v; },
        t(line.kind === MISSING ? "ps_mc_note_help" : line.kind === REMOVE ? "ps_rm_note_help" : "ps_final_note_help")));
      btns.push(button(t("ps_final_approve"), function () { decide(c, "approve", (V.s.notes[id] || "").trim(), line); }));
      if (line.can_return) btns.push(button(t("ps_return"), function () { openBox(c, "return"); }, true));
      if (line.kind === REMOVE) btns.push(button(t("ps_rm_keep"), function () { openBox(c, "keep"); }, true));
    } else if (line.can_approve) {
      btns.push(button(t("ps_approve"), function () { decide(c, "sup"); }), button(t("ps_reject"), function () { openBox(c, "reject"); }, true));
    }
    if (btns.length) out.appendChild(h("div", { class: "ps-decide" + (btns.length === 1 ? " ps-decide-one" : "") }, btns));
    return out;
  }

  /* ---- a line ---- */

  function lineCard(line, opts) {
    var h = P.h, t = P.t, L = lang();
    opts = opts || {};
    if (line.kind === MISSING && line.correction) return missingCard(line, opts);
    if (line.kind === REMOVE && line.correction) return removalCard(line, opts);
    var red = line.red === true;
    var check = line.flag && line.flag.level === "check";
    var cls = "ps-line" + (red ? " ps-red" : check ? " ps-check" : "") + (line.on_hold ? " ps-held" : "");
    var title = line.title ? line.title[L] : line.property || t("ps_kind_" + line.kind);
    var meta = [];
    if (line.title && line.date) meta.push(dayWords(line.date));
    if (line.service) meta.push(serviceWords(line.service));
    if (line.crew && line.crew.length > 1) meta.push(t("ps_crew", { names: line.crew.join(", ") }));
    var timeLine = "";
    var dur = durationWords(line);
    if (line.clock_in && line.clock_out) timeLine = t("ps_clock", { in: clockWords(line.clock_in), out: clockWords(line.clock_out) }) + (dur ? ", " + dur : "");
    else if (line.clock_in) timeLine = t("ps_clock_open", { in: clockWords(line.clock_in) });
    else timeLine = dur;
    var card = h("article", { class: cls }, [
      // "Reviewed by" reads as done (green, a check) even while the line waits for Cristy's final step.
      line.flag ? h("div", { class: "ps-flag ps-flag-" + (line.flag.reviewed ? "check" : line.flag.level) }, [
        P.icon(line.flag.reviewed ? "check" : red ? "alert" : "clock"),
        h("strong", { text: line.flag.label[L] })
      ]) : null,
      opts.person ? h("p", { class: "ps-person", text: line.person_name }) : null,
      opts.person ? place(line) : null,
      h("div", { class: "ps-top" }, [
        h("div", { class: "ps-what" }, [
          !line.title && line.date ? h("p", { class: "ps-date", text: dayWords(line.date) }) : null,
          h("p", { class: "ps-title", text: title })
        ]),
        h("p", { class: "ps-amount" + (line.amount_cents !== null && line.amount_cents < 0 ? " ps-neg" : "") + (line.on_hold ? " ps-amount-held" : ""),
          text: money(line.amount_cents) })
      ]),
      meta.length ? h("p", { class: "ps-meta", text: meta.join(" · ") }) : null,
      timeLine ? h("p", { class: "ps-meta", text: timeLine }) : null,
      line.on_hold ? h("p", { class: "ps-hold" }, [P.icon("clock"), h("span", { text: t("ps_on_hold") })]) : null,
      line.flag && line.flag.reasons[L].length ? h("ul", { class: "ps-reasons" },
        line.flag.reasons[L].map(function (r) { return h("li", { text: r }); })) : null
    ]);
    if (opts.compact) return card;
    if (line.correction) card.appendChild(correctionBox(line.correction, line, opts.act !== false));
    // A removal is answered on its own card. Here it only shows, with its notes for whoever is sent them.
    var rm = line.removal;
    if (rm) {
      if (rm.waiting_for === "owner") card.appendChild(badge("ps_rm_pending"));
      card.appendChild(rm.thread && rm.thread.length ? correctionBox(rm, line, false) : h("p", { class: "ps-meta", text: rm.words[L] }));
    }
    if (opts.peek) return card;   // People: the card as the person reads it, with nothing to tap
    // Only a supervisor or Cristy corrects a line. The backend refuses everybody else too.
    if (line.can_correct && (V.s.role === "supervisor" || V.s.role === "owner")) {
      card.appendChild(h("button", {
        type: "button", class: "btn btn-secondary ps-wrong",
        on: { click: function () { openForm(line); } }
      }, [P.icon("survey"), h("span", { text: t("ps_edit") })]));
    }
    // The backend says on which lines (their own team, a period not paid yet), and checks it again.
    if (opts.remove && line.can_remove === true && (V.s.role === "supervisor" || V.s.role === "owner")) {
      card.appendChild(h("button", { type: "button", class: "btn btn-secondary ps-wrong ps-rm", on: { click: function () { openRemove(line); } } },
        [P.icon("close"), h("span", { text: t("ps_rm_remove") })]));
    }
    return card;
  }

  /* ---- the statement as a PDF (Cristy, December 27, 2026) ---- */
  /* Made on the phone from what this screen already holds, one pay period at a time. Nothing is sent
     anywhere and nothing is kept: a person can only save what the backend already let them see. */

  var COMPANY = "Cristal Clear Cleaning LLC";
  var logo = null;     // { data, w, h } once it is in. Without it the statement is made with words only.

  function loadLogo() {
    if (logo || !root.Image) return;
    var img = new root.Image();
    img.onload = function () {
      try {
        var c = root.document.createElement("canvas"), g = c.getContext("2d");
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
        logo = { data: root.atob(c.toDataURL("image/jpeg", 0.92).split(",")[1]), w: c.width, h: c.height };
      } catch (e) { logo = null; }
    };
    img.src = "img/logo.png";
  }

  /* Widths of Helvetica and Helvetica Bold, characters 32 to 126, in thousandths. */
  var W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  var W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

  /* Letters the PDF fonts know. Anything else becomes a plain letter or a question mark. */
  function pdfText(s) {
    s = String(s === null || s === undefined ? "" : s).replace(/[\s\u00a0\u202f\u2009]+/g, " ").replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\u2026/g, "...").trim();
    if (s.normalize) s = s.normalize("NFC");
    return s.replace(/[^\x20-\x7e\u00a1-\u00ff]/g, function (c) {
      var plain = c.normalize ? c.normalize("NFD").charAt(0) : "?";
      return /[\x20-\x7e]/.test(plain) ? plain : "?";
    });
  }

  function textWidth(s, size, bold) {
    var tab = bold ? W_BOLD : W_REG, n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c > 126) c = s.charAt(i).normalize ? s.charAt(i).normalize("NFD").charCodeAt(0) : 110;
      n += tab[c - 32] || 556;
    }
    return n * size / 1000;
  }

  function wrap(s, size, bold, width) {
    var out = [], row = "";
    pdfText(s).split(" ").forEach(function (word) {
      while (textWidth(word, size, bold) > width) {   // one very long word is cut, never lost
        var cut = word.length - 1;
        while (cut > 1 && textWidth(word.slice(0, cut), size, bold) > width) cut--;
        if (row) { out.push(row); row = ""; }
        out.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      var next = row ? row + " " + word : word;
      if (row && textWidth(next, size, bold) > width) { out.push(row); row = word; }
      else row = next;
    });
    if (row) out.push(row);
    return out;
  }

  /* d: { name, period: { start, end, payday }, lines, total_cents, held_count, paid }. Returns the bytes. */
  function statementPdf(d) {
    var t = P.t, L = lang(), pages = [], ops, y;
    var NAVY = "0.110 0.090 0.373", INK = "0.13 0.13 0.20", GRAY = "0.38 0.38 0.45", GREEN = "0.078 0.318 0.184", AMBER = "0.478 0.286 0.020";
    var LEFT = 48, RIGHT = 564, BOTTOM = 64;
    var fill = function (rgb, x, top, w, h) { ops.push(rgb + " rg " + x + " " + (792 - top - h).toFixed(2) + " " + w + " " + h + " re f"); };
    var put = function (s, x, base, size, o) {
      o = o || {};
      s = pdfText(s);
      if (o.right) x -= textWidth(s, size, o.bold);
      ops.push("BT /" + (o.bold ? "F2" : "F1") + " " + size + " Tf " + (o.color || INK) + " rg " + x.toFixed(2) + " " + (792 - base).toFixed(2) +
        " Td (" + s.replace(/([\\()])/g, "\\$1") + ") Tj ET");
    };
    var COL = { date: LEFT + 8, home: 134, service: 326, time: 408, amount: RIGHT - 8 };
    var head = function () {
      fill(NAVY, LEFT, y, RIGHT - LEFT, 22);
      [["date", "ps_pdf_date"], ["home", "ps_pdf_home"], ["service", "ps_pdf_service"], ["time", "ps_pdf_time"], ["amount", "ps_pdf_amount"]].forEach(function (c) {
        put(t(c[1]), COL[c[0]], y + 15, 9.5, { bold: true, color: "1 1 1", right: c[0] === "amount" });
      });
      y += 22;
    };
    var page = function (first) {
      ops = [];
      pages.push(ops);
      if (first) return;
      put(COMPANY, LEFT, 52, 10, { bold: true, color: NAVY });
      put(d.name + ", " + span, RIGHT, 52, 10, { color: GRAY, right: true });
      y = 66;
      head();
    };
    var span = t("ps_period", { start: dayWords(d.period.start, true), end: dayWords(d.period.end, true) });

    page(true);
    if (logo) {
      var lw = 216, lh = lw * logo.h / logo.w;
      ops.push("q " + lw.toFixed(2) + " 0 0 " + lh.toFixed(2) + " " + LEFT + " " + (792 - 42 - lh).toFixed(2) + " cm /Logo Do Q");
    } else put(COMPANY, LEFT, 76, 17, { bold: true, color: NAVY });
    put(t("ps_pdf_title"), RIGHT, 68, 18, { bold: true, color: NAVY, right: true });
    if (logo) put(COMPANY, RIGHT, 86, 11, { color: GRAY, right: true });
    fill(NAVY, LEFT, 112, RIGHT - LEFT, 2);

    y = 138;
    var facts = [["ps_pdf_name", d.name], ["ps_pdf_period", span]];
    if (d.period.payday) facts.push(["ps_pdf_payday", dayWords(d.period.payday, true)]);
    facts.forEach(function (f) {
      put(t(f[0]), LEFT, y, 9.5, { color: GRAY });
      wrap(f[1], 11.5, true, 200).forEach(function (row) { put(row, LEFT + 78, y, 11.5, { bold: true }); y += 15; });
      y += 5;
    });
    var boxTop = 126, tone = d.paid ? GREEN : NAVY, by = d.paid ? paidBy(d.paid) : "", boxTall = by ? 88 : 72, bySize = 10;
    fill(tone, 346, boxTop, RIGHT - 346, boxTall);
    put(t("ps_pdf_total"), 360, boxTop + 20, 10, { color: "1 1 1" });
    put(money(d.total_cents), 360, boxTop + 44, 22, { bold: true, color: "1 1 1" });
    put(d.paid ? t("ps_pdf_paid", { date: momentWords(d.paid.at).replace(/,\s*\d{1,2}:.*$/, "") }) : t("ps_pdf_unpaid"), 360, boxTop + 61, 10, { bold: true, color: "1 1 1" });
    while (bySize > 8 && textWidth(pdfText(by), bySize, true) > RIGHT - 372) bySize -= 0.5;
    if (by) put(by, 360, boxTop + 76, bySize, { bold: true, color: "1 1 1" });
    y = Math.max(y, boxTop + boxTall) + 20;

    var notes = [];
    if (!d.paid) notes.push(t("ps_pdf_notfinal"));
    else if (d.paid.amount_cents !== d.total_cents) notes.push(t("ps_pdf_diff", { amount: money(d.paid.amount_cents), total: money(d.total_cents) }));
    if (d.held_count) notes.push(t(d.held_count === 1 ? "ps_held_one" : "ps_held_many", { n: d.held_count }));
    notes.forEach(function (n) { wrap(n, 10, false, RIGHT - LEFT).forEach(function (row) { put(row, LEFT, y, 10, { color: AMBER }); y += 14; }); });
    if (notes.length) y += 4;

    head();
    var lines = d.lines.slice().sort(function (a, b) {
      var da = a.date || "9", db = b.date || "9";
      return da < db ? -1 : da > db ? 1 : a.line_id < b.line_id ? -1 : a.line_id > b.line_id ? 1 : 0;
    });
    lines.forEach(function (l, i) {
      var home = wrap(l.title ? l.title[L] : l.property || t("ps_kind_" + l.kind), 10, true, COL.service - COL.home - 10);
      var small = l.crew && l.crew.length > 1 ? wrap(t("ps_crew", { names: l.crew.join(", ") }), 8.5, false, COL.service - COL.home - 10) : [];
      var service = l.service ? wrap(serviceWords(l.service), 9.5, false, COL.time - COL.service - 8) : [];
      var time = [], dur = durationWords(l);
      if (l.clock_in && l.clock_out) time.push(t("ps_clock", { in: clockWords(l.clock_in), out: clockWords(l.clock_out) }));
      else if (l.clock_in) time = wrap(t("ps_clock_open", { in: clockWords(l.clock_in) }), 8.5, false, 92);
      if (dur) time.push(dur);
      time = [].concat.apply([], time.map(function (s) { return wrap(s, 8.5, false, 96); }));
      var amount = l.on_hold ? [t("ps_pdf_hold")] : [money(l.amount_cents)];
      var tall = Math.max(home.length * 12.5 + small.length * 11, service.length * 12, time.length * 11, 12.5) + 11;
      if (y + tall > 792 - BOTTOM) page(false);
      if (i % 2) fill("0.957 0.957 0.976", LEFT, y, RIGHT - LEFT, +tall.toFixed(2));
      var base = y + 15;
      put(l.date ? dayWords(l.date) : "", COL.date, base, 9.5);
      home.forEach(function (s, k) { put(s, COL.home, base + k * 12.5, 10, { bold: true }); });
      small.forEach(function (s, k) { put(s, COL.home, base + home.length * 12.5 + k * 11 - 1, 8.5, { color: GRAY }); });
      service.forEach(function (s, k) { put(s, COL.service, base + k * 12, 9.5); });
      time.forEach(function (s, k) { put(s, COL.time, base + k * 11, 8.5, { color: GRAY }); });
      put(amount[0], COL.amount, base, l.on_hold ? 9.5 : 10.5, { bold: true, right: true, color: l.on_hold ? AMBER : INK });
      y += tall;
    });
    if (y + 34 > 792 - BOTTOM) page(false);
    fill(NAVY, LEFT, y + 2, RIGHT - LEFT, 1.2);
    put(t("ps_pdf_total"), COL.home, y + 21, 11.5, { bold: true });
    put(money(d.total_cents), COL.amount, y + 21, 13, { bold: true, right: true, color: tone });

    var made = t("ps_pdf_made", { date: momentWords(new Date(now()).toISOString()) });
    pages.forEach(function (o, i) {
      ops = o;
      put(COMPANY + ". " + made, LEFT, 792 - 34, 8.5, { color: GRAY });
      put(t("ps_pdf_page", { n: i + 1, of: pages.length }), RIGHT, 792 - 34, 8.5, { color: GRAY, right: true });
    });

    /* The file: catalog, page list, two fonts, the logo, then a page and its drawing for each page. */
    var objs = [null, "<< /Type /Catalog /Pages 2 0 R /Lang (" + (L === "es" ? "es-US" : "en-US") + ") >>", ""];
    objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    var res = "/Font << /F1 3 0 R /F2 4 0 R >>";
    if (logo) {
      objs.push("<< /Type /XObject /Subtype /Image /Width " + logo.w + " /Height " + logo.h +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + logo.data.length + " >>\nstream\n" + logo.data + "\nendstream");
      res += " /XObject << /Logo 5 0 R >>";
    }
    objs.push("<< /Title (" + pdfText(COMPANY + ", " + t("ps_pdf_title") + ", " + d.name).replace(/([\\()])/g, "\\$1") + ") /Author (" + COMPANY + ") >>");
    var info = objs.length - 1, kids = [];
    pages.forEach(function (o) {
      var s = o.join("\n");
      kids.push(objs.length + " 0 R");
      objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << " + res + " >> /Contents " + (objs.length + 1) + " 0 R >>");
      objs.push("<< /Length " + s.length + " >>\nstream\n" + s + "\nendstream");
    });
    objs[2] = "<< /Type /Pages /Count " + pages.length + " /Kids [" + kids.join(" ") + "] >>";
    var file = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n", at = [];
    for (var i = 1; i < objs.length; i++) { at.push(file.length); file += i + " 0 obj\n" + objs[i] + "\nendobj\n"; }
    var xref = file.length;
    file += "xref\n0 " + objs.length + "\n0000000000 65535 f \n" + at.map(function (n) { return ("000000000" + n).slice(-10) + " 00000 n \n"; }).join("") +
      "trailer\n<< /Size " + objs.length + " /Root 1 0 R /Info " + info + " 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    var bytes = new Uint8Array(file.length);
    for (var b = 0; b < file.length; b++) bytes[b] = file.charCodeAt(b) & 255;
    return bytes;
  }

  /* On an iPhone the app on the home screen has no way back from an opened file (the calendar PDF,
     September 29, 2026), so there the share sheet opens over the app: Save to Files, Print, Mail. */
  function saveFile(bytes, name) {
    var nav = root.navigator || {}, type = { type: "application/pdf" };
    var link = function () {
      var url = root.URL.createObjectURL(new root.Blob([bytes], type));
      var a = P.h("a", { href: url, download: name });
      a.hidden = true;
      root.document.body.appendChild(a);
      a.click();
      a.remove();
      root.setTimeout(function () { root.URL.revokeObjectURL(url); }, 60000);
    };
    var apple = /iPhone|iPad|iPod/.test(nav.userAgent || "") || (/Mac/.test(nav.platform || "") && nav.maxTouchPoints > 1);
    var file = null;
    try { file = new root.File([bytes], name, type); } catch (e) { file = null; }
    if (apple && file && nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      return nav.share({ files: [file] }).catch(function (e) { if (!e || e.name !== "AbortError") link(); });
    }
    link();
    return Promise.resolve();
  }

  function download(d) {
    if (V && V.s) V.s.note = null;
    try {
      var who = pdfText(d.name).normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").trim() || "CCC";
      saveFile(statementPdf(d), pdfText(P.t("ps_pdf_file")) + " " + who + " " + d.period.start + " to " + d.period.end + ".pdf");
    } catch (e) {
      if (d.fail) return d.fail();      // People says it on its own screen
      V.s.note = { key: "ps_pdf_err", kind: "error" };
      P.render();
    }
  }

  function pdfButton(d, forName) {
    var h = P.h;
    return h("button", { type: "button", class: "btn btn-secondary ps-personbtn ps-pdfbtn", on: { click: function () { download(d); } } },
      [P.icon("download"), h("span", { text: P.t("ps_pdf_get") }), forName ? h("span", { class: "sr-only", text: ", " + forName }) : null]);
  }

  /* ---- the three tabs ---- */

  function summaryBox(p) {
    var h = P.h, t = P.t;
    return h("section", { class: "ps-summary" + (p.paid ? " ps-is-paid" : ""), "aria-label": t("ps_total") }, [
      p.paid ? h("p", { class: "ps-paidtag" }, [P.icon("check"), h("span", { text: t("ps_paid_tag") })]) : null,
      h("p", { class: "ps-sum-label", text: t("ps_period", { start: dayWords(p.start), end: dayWords(p.end, true) }) }),
      h("p", { class: "ps-sum-total", text: money(p.total_cents) }),
      h("p", { class: "ps-sum-sub", text: t("ps_total") }),
      p.payday ? h("p", { class: "ps-sum-sub", text: t("ps_payday", { date: dayWords(p.payday, true) }) }) : null,
      p.held_count ? h("p", { class: "ps-sum-held", text: t(p.held_count === 1 ? "ps_held_one" : "ps_held_many", { n: p.held_count }) }) : null
    ]);
  }

  /* People (Cristy, December 31, 2026). One pay period of one person for the owner's People screen: the same
     summary, cards and PDF that person gets on My pay, in the same order, with nothing on it to tap but the
     PDF. It asks the backend for nothing, keeps nothing and never touches this screen's own state, so it
     works whether or not Payment Statements was opened first. fail runs if the PDF cannot be made. */
  function peek(name, p, fail) {
    var h = P.h, t = P.t, out = [summaryBox(p)];
    if (p.paid) out.push(paidBox(p.paid, "ps_paid_mine"));
    out.push(pdfButton({ name: name, period: p, lines: p.lines, total_cents: p.total_cents, held_count: p.held_count, paid: p.paid, fail: fail }, name));
    if (p.red_count) {
      out.push(h("div", { class: "ps-redbanner", role: "status" }, [P.icon("alert"), h("div", null, [
        h("strong", { text: t(p.red_count === 1 ? "ps_red_one" : "ps_red_many", { n: p.red_count }) })
      ])]));
    }
    var lines = p.lines.slice().sort(function (a, b) { return (b.red ? 1 : 0) - (a.red ? 1 : 0); });
    out.push(h("div", { class: "ps-lines" }, lines.map(function (l) { return lineCard(l, { act: false, peek: true }); })));
    return out;
  }

  function mineView() {
    var h = P.h, t = P.t, s = V.s, stmt = s.stmt;
    if (!stmt.periods.length) return [h("p", { class: "pay-body ps-empty", text: t("ps_empty") })];
    var p = stmt.periods[s.period] || stmt.periods[0];
    var out = [];
    if (stmt.periods.length > 1) {
      out.push(h("div", { class: "ps-periods", role: "group", "aria-label": t("ps_period_pick") }, stmt.periods.map(function (q, i) {
        return h("button", {
          type: "button", class: "ps-chip", "aria-pressed": i === s.period ? "true" : "false",
          on: { click: function () { s.period = i; P.render(); } }
        }, t("ps_period", { start: dayWords(q.start), end: dayWords(q.end) }));
      })));
    }
    out.push(summaryBox(p));
    if (p.paid) out.push(paidBox(p.paid, "ps_paid_mine"));
    out.push(pdfButton({ name: (stmt.me && stmt.me.full_name) || (P.state.person && P.state.person.display_name) || "", period: p, lines: p.lines,
      total_cents: p.total_cents, held_count: p.held_count, paid: p.paid }));
    var sup = s.role === "supervisor" || s.role === "owner";
    if (p.red_count) {
      out.push(h("div", { class: "ps-redbanner", role: "status" }, [P.icon("alert"), h("div", null, [
        h("strong", { text: t(p.red_count === 1 ? "ps_red_one" : "ps_red_many", { n: p.red_count }) }),
        h("p", { text: t(sup ? "ps_red_help_sup" : "ps_red_help") })
      ])]));
    }
    var lines = p.lines.slice().sort(function (a, b) { return (b.red ? 1 : 0) - (a.red ? 1 : 0); });
    out.push(h("div", { class: "ps-lines" }, lines.map(function (l) { return lineCard(l); })));
    out.push(h("p", { class: "pay-note", text: t("ps_daily_note") }));
    if (sup) out.push(h("button", { type: "button", class: "link-btn pay-link", on: { click: function () { P.go("request"); } } }, t("ps_other_wrong")));
    return out;
  }

  function counts(c) {
    var h = P.h, t = P.t;
    var chip = function (n, key, cls) { return h("span", { class: "ps-count " + cls, text: t(key, { n: n }) }); };
    return h("div", { class: "ps-counts" }, [
      chip(c.red, "ps_rev_red", "ps-count-red"), chip(c.held, "ps_rev_held", ""),
      chip(c.waiting_supervisor, "ps_rev_wait_sup", ""), chip(c.waiting_owner, "ps_rev_wait_owner", "")
    ]);
  }

  function reviewHead(rv) {
    var h = P.h, t = P.t;
    if (!rv.period) return null;
    // Last period's lines are still being fixed while this one runs, so every period can be opened.
    if (rv.period_list && rv.period_list.length > 1) {
      return h("div", { class: "ps-periods", role: "group", "aria-label": t("ps_period_pick") }, rv.period_list.map(function (q) {
        return h("button", {
          type: "button", class: "ps-chip", "aria-pressed": q.period_id === rv.period.period_id ? "true" : "false", disabled: V.s.loading,
          on: { click: function () { V.s.pick = q.period_id; load(); P.render(); } }
        }, t("ps_period", { start: dayWords(q.start), end: dayWords(q.end) }));
      }));
    }
    return h("p", { class: "ps-sum-label", text: t("ps_period", { start: dayWords(rv.period.start), end: dayWords(rv.period.end, true) }) });
  }

  /* Region and division under a name, wherever somebody approves (Cristy, December 27, 2026). */
  function placeWords(o) {
    var d = o && o.division, r = (o && o.region) || "";
    var w = d ? P.t(d.letter ? "ps_div_letter" : "ps_div", { x: d.letter, who: d.leader }) : "";
    return r && w ? r + " · " + w : r || w;
  }
  function place(o) {
    var w = placeWords(o);
    return w ? P.h("p", { class: "ps-place", text: w }) : null;
  }

  // Team review by cleaner (Cristy, December 17, 2026): supervisors write the checks, so each
  // cleaner they review gets a card with the total to pay and a full statement that matches what
  // that cleaner sees on My pay. The backend groups only the lines this reviewer may already see.
  function reviewPeople(rv) {
    if (rv.people && rv.people.length) return rv.people;
    var by = {}, list = [];
    rv.lines.forEach(function (l) {
      var g = by[l.person_id];
      if (!g) { g = by[l.person_id] = { person_id: l.person_id, person_name: l.person_name, region: l.region, division: l.division, line_count: 0, total_cents: 0, held_count: 0, red_count: 0 }; list.push(g); }
      g.line_count++;
      if (l.on_hold) g.held_count++;
      else if (l.amount_cents !== null && l.amount_cents !== undefined) g.total_cents += l.amount_cents;
      if (l.red) g.red_count++;
    });
    return list;
  }

  /* How it was paid (Cristy, December 27, 2026). She chooses it, or one of the six supervisors she named for
     their own team. The backend says who may (can_mark_paid) and decides again on every press. */
  var METHODS = ["zelle", "direct_deposit", "check"];

  /* Payment sent (Cristy, December 25, 2026): green, with a check and words, never colour alone. */
  function paidBy(paid) {
    if (METHODS.indexOf(paid.method) === -1) return "";   // marked before December 27, 2026
    return P.t("ps_by_" + paid.method, { n: paid.check_number });
  }

  function paidBox(paid, key) {
    var h = P.h, by = paidBy(paid);
    return h("div", { class: "ps-paid", role: "status" }, [P.icon("check"), h("div", null, [
      h("strong", { text: P.t("ps_paid_title") }),
      h("p", { text: P.t(key, { amount: money(paid.amount_cents), date: momentWords(paid.at) }) }),
      by ? h("p", { class: "ps-paidby", text: by }) : null
    ])]);
  }

  /* It says what should be true, so a second tap changes nothing. */
  function markPaid(rv, g, paid) {
    if (V.s.paying) return;
    var s = V.s, body = { period_id: rv.period.period_id, person_id: g.person_id, paid: paid, seen_total_cents: g.total_cents };
    if (paid) {
      var how = howOf(rv, g);
      how.err = METHODS.indexOf(how.method) === -1 ? "ps_err_PAY_METHOD" : how.method === "check" && !/^\d{1,12}$/.test(how.number) ? "ps_err_CHECK_NUMBER" : "";
      if (how.err) {
        P.render();
        focusOn(howId(g, how.err === "ps_err_CHECK_NUMBER" ? "number" : METHODS[0]));
        return;
      }
      body.method = how.method;
      if (how.method === "check") body.check_number = how.number;
    }
    s.paying = g.person_id;
    s.note = null;
    P.render();
    payCall("pay_mark_paid", body).then(function (res) {
      if (!V || V.s !== s) return;
      s.paying = "";
      if (res && res.ok === true) {
        if (!g.paid || !res.paid) { g.can_undo_paid = true; delete g.paid_by; }   // the one just recorded is this person's own
        g.paid = res.paid;
        delete howAll()[howKey(rv, g)];
      }
      else {
        if (lockFailure(res)) return;
        s.note = { key: errKey(res), kind: "error" };
        load();   // the answer may have been lost on the way: ask what is true
      }
      P.render();
    });
  }

  function howKey(rv, g) { return rv.period.period_id + "|" + g.person_id; }
  function howAll() { return V.s.how || (V.s.how = {}); }
  function howOf(rv, g) {
    var all = howAll(), k = howKey(rv, g);
    return all[k] || (all[k] = { method: "", number: "", err: "", open: false });
  }
  function howId(g, what) { return "ps-how-" + what + "-" + g.person_id; }

  /* The three choices, and the number only for a check. What is typed is kept without drawing again. */
  function howPart(rv, g) {
    var h = P.h, t = P.t, how = howOf(rv, g), off = !!V.s.paying;
    return h("div", { class: "ps-how", role: "group", "aria-label": t("ps_how_title") + " " + g.person_name }, [
      h("p", { class: "ps-label", text: t("ps_how_title") }),
      h("div", { class: "ps-how-row" }, METHODS.map(function (m) {
        return h("button", { type: "button", id: howId(g, m), class: "ps-how-btn", "aria-pressed": how.method === m ? "true" : "false", disabled: off,
          on: { click: function () { how.method = m; how.err = ""; P.render(); focusOn(howId(g, m === "check" ? "number" : m)); } } },
          [how.method === m ? P.icon("check") : null, h("span", { text: t("ps_how_" + m) })]);
      })),
      how.method === "check" ? h("div", { class: "ps-field" }, [
        h("label", { class: "ps-label", for: howId(g, "number"), text: t("ps_how_number") }),
        h("input", { id: howId(g, "number"), class: "ps-input", type: "text", inputmode: "numeric", autocomplete: "off", maxlength: "12", value: how.number,
          disabled: off, "aria-invalid": how.err === "ps_err_CHECK_NUMBER" ? "true" : "false",
          on: { input: function (e) { how.number = e.target.value.replace(/\D/g, ""); if (e.target.value !== how.number) e.target.value = how.number; } } })
      ]) : null,
      how.err ? h("p", { class: "ps-how-err", role: "alert", text: t(how.err) }) : null
    ]);
  }

  function payPart(rv, g) {
    var h = P.h, t = P.t, busy = V.s.paying === g.person_id;
    if (g.can_mark_paid !== true || !rv.period) return null;
    var payButton = function (key) {
      return h("button", { type: "button", class: "btn ps-personbtn ps-paybtn", disabled: !!V.s.paying,
        on: { click: function () { markPaid(rv, g, true); } } }, [P.icon("check"), h("span", { text: t(busy ? "ps_pay_saving" : key) }),
        h("span", { class: "sr-only", text: ", " + g.person_name })]);
    };
    if (!g.paid) {
      return h("div", { class: "ps-paidpart" }, [howPart(rv, g), payButton("ps_pay_mark")]);
    }
    return h("div", { class: "ps-paidpart" }, [
      paidBox(g.paid, "ps_paid_owner"),
      g.paid_by ? h("p", { class: "pay-note", text: t("ps_paid_who", { name: g.paid_by }) }) : null,
      g.paid.amount_cents !== g.total_cents ? h("p", { class: "ps-paiddiff", text: t("ps_paid_diff", { amount: money(g.total_cents - g.paid.amount_cents) }) }) : null,
      paidBy(g.paid) ? null : howOf(rv, g).open ? h("div", { class: "ps-paidpart" }, [howPart(rv, g), payButton("ps_how_save")]) :
        h("button", { type: "button", class: "link-btn ps-how-add", disabled: !!V.s.paying, on: { click: function () { howOf(rv, g).open = true; P.render(); focusOn(howId(g, METHODS[0])); } } },
          [h("span", { text: t("ps_how_add") }), h("span", { class: "sr-only", text: ", " + g.person_name })]),
      g.can_undo_paid === false ? null : h("button", { type: "button", class: "link-btn", disabled: !!V.s.paying, on: { click: function () { markPaid(rv, g, false); } } },
        [h("span", { text: t(busy ? "ps_pay_saving" : "ps_paid_undo") }), h("span", { class: "sr-only", text: ", " + g.person_name })])
    ]);
  }

  function personCard(rv, g) {
    var h = P.h, t = P.t, s = V.s;
    var open = !!s.openPeople[g.person_id];
    var chips = [h("span", { class: "ps-count", text: t(g.line_count === 1 ? "ps_team_lines_one" : "ps_team_lines_many", { n: g.line_count }) })];
    if (g.held_count) chips.push(h("span", { class: "ps-count", text: t("ps_rev_held", { n: g.held_count }) }));
    if (g.red_count) chips.push(h("span", { class: "ps-count ps-count-red", text: t("ps_rev_red", { n: g.red_count }) }));
    var card = h("section", { class: "ps-personcard" + (g.red_count ? " ps-personcard-red" : "") + (g.paid ? " ps-personcard-paid" : "") }, [
      h("h3", { class: "ps-personname", text: g.person_name }),
      place(g),
      h("p", { class: "ps-persontotal", text: money(g.total_cents) }),
      h("p", { class: "ps-sum-sub", text: t("ps_team_total") }),
      h("div", { class: "ps-counts" }, chips),
      g.held_count ? h("p", { class: "ps-sum-held", text: t(g.held_count === 1 ? "ps_held_one" : "ps_held_many", { n: g.held_count }) }) : null,
      payPart(rv, g),
      rv.role === "owner" && rv.period ? pdfButton({ name: g.full_name || g.person_name, period: rv.period,
        lines: rv.lines.filter(function (l) { return l.person_id === g.person_id; }),
        total_cents: g.total_cents, held_count: g.held_count, paid: g.paid }, g.person_name) : null,
      h("button", {
        type: "button", class: "btn btn-secondary ps-personbtn", "aria-expanded": open ? "true" : "false",
        on: { click: function () { if (open) delete s.openPeople[g.person_id]; else s.openPeople[g.person_id] = true; P.render(); } }
      }, t(open ? "ps_team_hide" : "ps_team_see"))
    ]);
    if (open) {
      var mine = rv.lines.filter(function (l) { return l.person_id === g.person_id; }).sort(function (a, b) {
        var da = a.date || "9", db = b.date || "9";
        return da < db ? -1 : da > db ? 1 : a.line_id < b.line_id ? -1 : 1;
      });
      mine.sort(function (a, b) { return (b.red ? 1 : 0) - (a.red ? 1 : 0); });
      // The backend decides who may add one here, and refuses everybody else.
      if (g.can_add_clean === true) {
        card.appendChild(h("button", {
          type: "button", class: "btn btn-primary ps-personbtn ps-mc-add", on: { click: function () { openAdd(g); } }
        }, t("ps_mc_add")));
      }
      mine = (rv.missing_cleans || []).filter(function (l) { return l.person_id === g.person_id; }).concat(mine,
        (rv.removals || []).filter(function (l) { return l.person_id === g.person_id && l.correction.status === "owner_approved"; }));
      card.appendChild(h("div", { class: "ps-lines ps-personlines" }, mine.map(function (l) { return lineCard(l, { act: !needsMe(rv, l), remove: true }); })));
    }
    return card;
  }

  /* A supervisor's own turn: Cristy sent the line back, or a cleaner entered it before December 23,
     2026. Shown once, at the top of Team review, whatever period the line is in. */
  function myTurn(rv) {
    return rv.role === "supervisor" ? (rv.queue || []).filter(function (l) { return l.can_reply || l.can_approve; }) : [];
  }
  function needsMe(rv, line) { return myTurn(rv).some(function (l) { return l.line_id === line.line_id; }); }

  function cards(list) {
    return P.h("div", { class: "ps-lines" }, list.map(function (l) { return lineCard(l, { person: true }); }));
  }

  function reviewView() {
    var h = P.h, t = P.t, rv = V.s.review;
    var turn = myTurn(rv);
    var out = turn.length ? [h("h2", { class: "ps-h2", text: t("ps_turn_title") }), h("p", { class: "pay-note", text: t("ps_turn_lead") }), cards(turn)] : [];
    out.push(reviewHead(rv), counts(rv.counts), h("p", { class: "pay-note", text: t(rv.role === "office" ? "ps_rev_office" : "ps_rev_lead") }));
    if (!rv.lines.length) { out.push(h("p", { class: "pay-body ps-empty", text: t("ps_rev_empty") })); return out; }
    var people = reviewPeople(rv).slice().sort(function (a, b) {
      if ((a.red_count > 0) !== (b.red_count > 0)) return a.red_count > 0 ? -1 : 1;
      var ka = String(a.person_name).toLowerCase(), kb = String(b.person_name).toLowerCase();
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    out.push(h("h2", { class: "ps-h2", text: t("ps_team_title") }));
    out.push(h("p", { class: "pay-note", text: t("ps_team_lead") }));
    people.forEach(function (g) { out.push(personCard(rv, g)); });
    return out;
  }

  function auditList(c) {
    var h = P.h, t = P.t;
    return h("ol", { class: "ps-audit" }, c.audit.map(function (a) {
      var fact = a.field && a.field !== "reason_only" && a.field !== MISSING && a.field !== REMOVE;
      // A missing clean had no values before: its facts are only said.
      var what = fact && !a.old && c.audit[0].field === MISSING ? t("ps_field_" + a.field) + ": " + fieldValueWords(a.field, a.new) : fact ? t("ps_audit_change", { field: t("ps_field_" + a.field), old: fieldValueWords(a.field, a.old), new: fieldValueWords(a.field, a.new) }) : "";
      return h("li", null, [
        h("p", { class: "ps-audit-head", text: t("ps_audit_" + a.event) + " · " + a.actor_name + " (" + t("ps_role_" + (ROLES.indexOf(a.role) !== -1 ? a.role : "cleaner")) + ")" }),
        h("p", { class: "ps-corr-meta", text: momentWords(a.at) }),
        what ? h("p", { class: "ps-corr-meta", text: what }) : null,
        a.reason ? h("p", { class: "ps-corr-meta", text: t("ps_rev_reason", { reason: a.reason }) }) : null
      ]);
    }));
  }

  function finalView() {
    var h = P.h, t = P.t, rv = V.s.review;
    var byLine = {};
    rv.lines.concat(rv.missing_cleans || [], rv.removals || []).forEach(function (l) { byLine[l.line_id] = l; });
    // Every region and every period: what waits for her, then what she sent back.
    var all = (rv.queue || rv.lines).filter(function (l) { return l.correction && l.can_approve; });
    var back = all.filter(function (l) { return l.correction.status === "returned"; });
    var waiting = all.filter(function (l) { return back.indexOf(l) < 0; });
    var out = [h("p", { class: "pay-body", text: t("ps_final_lead") })];
    out.push(waiting.length ? cards(waiting) : h("p", { class: "pay-body ps-empty", text: t("ps_final_empty") }));
    if (back.length) out.push(h("h2", { class: "ps-h2", text: t("ps_back_title") }), cards(back));
    out.push(h("h2", { class: "ps-h2", text: t("ps_audit_title") }), reviewHead(rv));
    if (!rv.corrections.length) out.push(h("p", { class: "pay-note", text: t("ps_audit_empty") }));
    rv.corrections.slice().reverse().forEach(function (c) {
      var l = byLine[c.line_id];
      out.push(h("section", { class: "ps-auditcard" }, [
        h("p", { class: "ps-person", text: c.person_name + (l ? " · " + dayWords(l.date) + " · " + (l.property || "") : "") }),
        place(c.division || c.region ? c : l),
        h("p", { class: "ps-corr-meta", text: (l && l.kind === MISSING ? t("ps_mc_badge") + " · " : l && l.kind === REMOVE ? t("ps_rm_remove") + " · " : "") + c.correction_id }),
        auditList(c)
      ]));
    });
    return out;
  }

  function statements() {
    var h = P.h, t = P.t, s = V.s;
    if (s.form) return s.form.missing ? addView() : s.form.remove ? removeView() : formView();
    var out = [];
    if (s.note) out.push(h("div", { role: s.note.kind === "error" ? "alert" : "status" }, P.msgBox(s.note.kind === "error" ? "error" : "info", s.note.kind === "error" ? "alert" : "check", t(s.note.key))));
    var owner = !!(s.review && s.role === "owner");
    if (s.loading && !s.stmt && !owner) {
      out.push(h("div", { role: "status" }, P.msgBox("wait", "clock", t("ps_loading"))));
      return out;
    }
    if (s.error && !s.stmt && !owner) {
      out.push(P.msgBox("error", "alert", t(s.error)));
      out.push(button(t("pay_retry"), function () { s.error = null; s.loading = true; P.render(); load(); }));
      return out;
    }
    // The owner gets only the owner tabs, Final approval first; no "My pay" (Cristy, Dec 17, 2026).
    var tabs = owner ? [["final", "ps_tab_final"], ["review", "ps_tab_review"]] : [["mine", "ps_tab_mine"]];
    if (!owner && s.review) tabs.push(["review", "ps_tab_review"]);
    if (tabs.length > 1) {
      out.push(h("div", { class: "ps-tabs", role: "tablist" }, tabs.map(function (tb) {
        var badge = tb[0] === "review" ? s.review.counts.red + myTurn(s.review).filter(function (l) {
          return !l.red || !s.review.period || l.period_id !== s.review.period.period_id;
        }).length : tb[0] === "final" ? s.review.counts.waiting_owner : 0;
        return h("button", {
          type: "button", role: "tab", class: "ps-tab", "aria-selected": s.tab === tb[0] ? "true" : "false",
          on: { click: function () { s.tab = tb[0]; s.note = null; s.box = null; P.render(); } }
        }, [h("span", { text: t(tb[1]) }), badge ? h("span", { class: "ps-tab-badge", text: String(badge) }) : null]);
      })));
    }
    var view = s.tab === "review" && s.review ? reviewView() : owner || (s.tab === "final" && s.review) ? finalView() : mineView();
    out.push(h("div", { class: "ps-body", role: tabs.length > 1 ? "tabpanel" : null, "aria-busy": s.loading ? "true" : null }, view));
    out.push(h("button", { type: "button", class: "link-btn pay-link", disabled: s.loading, on: { click: function () { load(); P.render(); } } },
      [P.icon("refresh"), h("span", { text: t("ps_refresh") })]));
    return out;
  }

  /* With no lock nothing drops the lines after 10 minutes, so the owner's are asked for again when the
     screen is drawn and they are older than that, never while she is writing or answering. */
  function stale(s) {
    return V.noLock && !s.loading && !s.form && !s.box && !s.acting && now() - s.at > 600000 &&
      !Object.keys(s.notes).some(function (k) { return s.notes[k]; });
  }

  function body() {
    var t = P.t, h = P.h;
    switch (V.step) {
      case "loading":
        return [h("div", { role: "status" }, P.msgBox("wait", "clock", t("pay_loading")))];
      case "off":
        return [P.msgBox("info", "lock", t("pay_err_off"))];
      case "error":
        return [button(t("pay_retry"), function () { V.step = "loading"; V.msg = null; P.render(); status(); })];
      case "untrusted":
        return lead(t("pay_untrusted_head"), t("pay_untrusted_body"));
      case "set":
        return lead(t("pay_set_head"), t("pay_set_body")).concat([
          field("a", t("pay_new"), "new-password", submitSet),
          field("b", t("pay_again"), "new-password", submitSet),
          button(t("pay_set_btn"), submitSet)
        ]);
      case "change":
        return lead(t("pay_change_head"), t("pay_set_body")).concat([
          field("c", t("pay_current"), "current-password", submitSet),
          field("a", t("pay_new"), "new-password", submitSet),
          field("b", t("pay_again"), "new-password", submitSet),
          button(t("pay_change_btn"), submitSet),
          button(t("pay_cancel"), function () { wipe(); V.msg = null; V.step = "open"; P.render(); }, true)
        ]);
      case "unlock": {
        var waitMs = V.lockedUntil - now();
        var out = lead(t("pay_unlock_head"), t("pay_unlock_body"));
        if (waitMs > 0) {
          out.push(P.msgBox("wait", "clock", t("pay_err_tries", { min: Math.max(1, Math.ceil(waitMs / 60000)) })));
        } else {
          out.push(field("a", t("pay_passcode"), "current-password", submitUnlock), button(t("pay_unlock_btn"), submitUnlock));
        }
        out.push(h("p", { class: "pay-note", text: t("pay_forgot") }));
        return out;
      }
      case "open":
        if (!V.checked && !V.noLock) root.setTimeout(check, 0);
        if (!V.s) { V.s = blankStatements(); root.setTimeout(load, 0); }
        else if (stale(V.s)) load();
        if (V.noLock) return statements();
        return statements().concat([
          h("p", { class: "pay-note ps-lockline", text: t("pay_open_until", { time: timeOf(V.exp).replace(/\.$/, "") }) }),
          button(t("pay_lock_now"), function () { relock(null); }),
          h("button", {
            type: "button", class: "link-btn pay-link", disabled: V.busy,
            on: { click: function () { wipe(); V.msg = null; V.step = "change"; P.render(); } }
          }, t("pay_change_link"))
        ]);
    }
    return [];
  }

  function screen() {
    if (!V) {
      V = blank();
      // Cristy has no pay lock, so her lines are asked for at once instead of after a first question. The
      // backend still decides on every call: a wrong guess here gets PAY_LOCKED and the passcode screen.
      if (P.state.dash && P.state.dash.worker_status && P.state.dash.worker_status.owner === true) { V.noLock = true; V.step = "open"; }
      else status();
    }
    var h = P.h, t = P.t;
    var page = h("div", { class: "pay pay-" + V.step }, [
      h("div", { class: "page-head" }, [P.backButton("home"), h("h1", { text: t("pay_title") })]),
      V.msg ? h("div", { role: V.msg.kind === "error" ? "alert" : "status" }, P.msgBox(
        V.msg.kind === "error" ? "error" : "info",
        V.msg.kind !== "error" ? "info" : P.isOnline() ? "alert" : "wifiOff",
        t(V.msg.key, V.msg.vars))) : null
    ]);
    body().forEach(function (n) { if (n) page.appendChild(n); });
    return page;
  }

  root.CCCPay = {
    screen: function () {
      P = P || root.CCCPortal;
      return screen();
    },
    /* For the People bundle, owner only: see peek above. The words of a period are the ones on its chip. */
    peek: function (name, period, fail) {
      P = P || root.CCCPortal;
      loadLogo();
      return peek(name, period, fail);
    },
    periodWords: function (period) {
      P = P || root.CCCPortal;
      return P.t("ps_period", { start: dayWords(period.start), end: dayWords(period.end) });
    },
    /* The tests read this. Never the pass and never a passcode, only what the screen is doing. */
    debug: function () {
      if (!V) return null;
      return { step: V.step, busy: V.busy, open: !!V.pass || (V.noLock && V.step === "open"), exp: V.exp, locked: V.lockedUntil > now(), msg: V.msg ? V.msg.key : null };
    },
    /* Sign out, or a new person on this shared phone: the pay pass and anything typed are gone. */
    reset: function () {
      stopTimer();
      V = null;
    }
  };
})(window);
