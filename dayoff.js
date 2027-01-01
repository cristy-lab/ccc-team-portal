/* CCC Team Portal day off requests, lazily loaded with dayoff_i18n.js and dayoff.css.
 *
 * Cristy, December 31, 2026: a person asks for a day off here, their supervisor gets a notice and is the
 * only one who answers: coverage yes or no, approve or not, and why. On a yes the back office is told.
 * The backend (DayOff.gs) decides who may ask, who answers and what is sent; this file only draws it and
 * keeps it in memory only.
 */
(function (root) {
  "use strict";

  var doc = root.document, I = root.CCC_I18N, P = null, V = null, route = "", wired = false;
  var NOTE_MAX = 300, REASON_MAX = 300, REASON_MIN = 3;
  var YMD = /^\d{4}-\d{2}-\d{2}$/, STATUS = /^(pending|approved|denied)$/;

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }
  function lang() { return P.state.lang; }

  /* ---- Words ---- */
  function span(a, b) {
    a = str(a); b = str(b) || a;
    var one = I.formatLong(a, lang()) || a;
    return a === b ? one : t("do_span", { a: I.formatShort(a, lang()) || a, b: I.formatShort(b, lang()) || b });
  }
  /* What the backend refused, as one of our own lines. */
  function errKey(res) {
    var e = (res && res.error) || {}, r = str(e.reason), code = str(e.code);
    if (code === "NETWORK") return "error_network";
    if (r === "PAST") return "do_e_past";
    if (r === "TOO_FAR") return "do_e_far";
    if (r === "ORDER") return "do_e_order";
    if (r === "TOO_LONG") return "do_e_long";
    if (r === "DAYOFF_OPEN") return "do_e_many";
    if (r === "NO_COVERAGE") return "do_e_cover";
    if (r === "REQUIRED") return "do_e_reason";
    if (r === "ANSWERED") return "do_e_answered";
    if (r === "NOT_YOURS" || r === "NOT_FOUND") return "do_e_not_yours";
    if (r === "DAYOFF_OFF") return "do_err_closed";
    if (code === "VALIDATION" && str(e.field) === "date_from") return "do_e_day";
    return "error_server";
  }
  function gone(res) {
    var code = (res && res.error && res.error.code) || "";
    if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") { P.signOut("signin_again"); return true; }
    return false;
  }

  /* ---- Calls ---- */
  function load() {
    if (!V || V.busy) return;
    var was = V, token = P.state.token;
    V.busy = true;
    P.api("dayoff_list", { token: token }).then(function (res) {
      if (V !== was || token !== P.state.token) return;
      V.busy = false;
      if (gone(res)) return;
      var code = (res && res.error && res.error.code) || "";
      if (res && res.ok) {
        V.data = res; V.err = ""; V.stale = false;
        // The home tile's count follows what was just read.
        var d = P.state.dash && P.state.dash.day_off;
        if (d) { d.pending = arr(res.to_decide).length; P.saveDash(); }
      } else if (code === "FORBIDDEN") { V.data = null; V.err = "do_err_closed"; }
      else if (V.data) V.stale = true;
      else V.err = code === "NETWORK" ? "error_network" : "error_server";
      if (route === "dayoff") P.render();
    });
  }

  function send() {
    var f = V.form;
    if (f.busy) return;
    f.err = ""; f.sent = null;
    if (!YMD.test(f.from)) { f.err = "do_e_day"; return P.render(); }
    if (f.to && !YMD.test(f.to)) { f.err = "do_e_day"; return P.render(); }
    if (f.to && f.to < f.from) { f.err = "do_e_order"; return P.render(); }
    if (!f.cid) f.cid = P.randomId();
    var was = V, token = P.state.token;
    f.busy = true;
    P.render();
    P.api("dayoff_request", { token: token, date_from: f.from, date_to: f.to || f.from, note: f.note, client_request_id: f.cid }).then(function (res) {
      if (V !== was || token !== P.state.token) return;
      f.busy = false;
      if (gone(res)) return;
      if (res && res.ok) {
        V.form = { from: "", to: "", note: "", cid: "", busy: false, err: "", sent: { who: str(res.supervisor_name) } };
        load();
      } else f.err = errKey(res);
      if (route === "dayoff") P.render();
    });
  }

  function answer(x, approve) {
    var d = V.dec[x.request_id];
    if (!d || d.busy) return;
    d.err = "";
    var reason = d.reason.replace(/\s+/g, " ").trim();
    if (d.coverage !== true && d.coverage !== false) { d.err = "do_e_pick"; return P.render(); }
    if (reason.length < REASON_MIN) { d.err = "do_e_reason"; return P.render(); }
    if (approve && !d.coverage) { d.err = "do_e_cover"; return P.render(); }
    var was = V, token = P.state.token;
    d.busy = true;
    P.render();
    P.api("dayoff_decide", { token: token, request_id: x.request_id, approve: approve, coverage: d.coverage, reason: reason }).then(function (res) {
      if (V !== was || token !== P.state.token) return;
      d.busy = false;
      if (gone(res)) return;
      if (res && res.ok) {
        delete V.dec[x.request_id];
        V.done = approve ? "do_done_yes" : "do_done_no";
        load();
      } else {
        d.err = errKey(res);
        if (d.err === "do_e_answered" || d.err === "do_e_not_yours") load();
      }
      if (route === "dayoff") P.render();
    });
  }

  /* ---- Pieces ---- */
  function pill(status) {
    var s = STATUS.test(status) ? status : "pending";
    return el("span", { class: "do-pill is-" + s, text: t("do_st_" + s) });
  }
  function fact(label, value) {
    return value ? el("div", { class: "do-row" }, [el("dt", { text: label }), el("dd", { text: value })]) : null;
  }

  /* One request, read only. who is true where the card is about somebody else. */
  function card(x, who) {
    var s = STATUS.test(x.status) ? x.status : "pending";
    return el("li", { class: "do-card is-" + s }, [
      el("div", { class: "do-top" }, [el("h3", { class: "do-when", text: span(x.date_from, x.date_to) }), pill(s)]),
      el("dl", { class: "do-facts" }, [
        who ? fact(t("do_who"), [str(x.person_name), str(x.region)].filter(Boolean).join(", ")) : null,
        fact(t("do_note"), str(x.note)),
        s === "pending" ? fact(t("do_waits"), str(x.supervisor_name) || t("do_office"))
          : fact(t(s === "approved" ? "do_by_yes" : "do_by_no"), str(x.decided_by_name)),
        s === "pending" ? null : fact(t("do_cover"), x.coverage === "yes" ? t("do_yes") : x.coverage === "no" ? t("do_no") : ""),
        s === "pending" ? null : fact(t("do_reason"), str(x.reason))
      ]),
      x.short_notice === true && s === "pending" ? el("p", { class: "do-short", text: t("do_short", { n: (V.data && V.data.notice_days) || 14 }) }) : null
    ]);
  }

  /* One request waiting on this person: coverage, the reason, and the two buttons. */
  function ask(x) {
    var id = str(x.request_id), d = V.dec[id] || (V.dec[id] = { coverage: null, reason: "", busy: false, err: "" });
    function choice(val, key) {
      var on = d.coverage === val;
      return el("button", { type: "button", class: "do-choice" + (on ? " is-on" : ""), "aria-pressed": on ? "true" : "false", disabled: d.busy,
        on: { click: function () { d.coverage = val; d.err = ""; P.render(); } } }, [el("span", { text: t(key) })]);
    }
    var ta = el("textarea", { class: "textarea do-ta", rows: 3, maxLength: REASON_MAX, id: "do-r-" + id, disabled: d.busy, autocapitalize: "sentences" });
    ta.value = d.reason;
    ta.addEventListener("input", function () { d.reason = ta.value; });
    return el("li", { class: "do-card do-ask" }, [
      el("div", { class: "do-top" }, [el("h3", { class: "do-when", text: span(x.date_from, x.date_to) }), pill("pending")]),
      el("dl", { class: "do-facts" }, [
        fact(t("do_who"), [str(x.person_name), str(x.region)].filter(Boolean).join(", ")),
        fact(t("do_note"), str(x.note))
      ]),
      x.short_notice === true ? el("p", { class: "do-short", text: t("do_short", { n: (V.data && V.data.notice_days) || 14 }) }) : null,
      el("p", { class: "do-q", text: t("do_q_cover", { name: str(x.person_name) }) }),
      el("div", { class: "do-choices", role: "group", "aria-label": t("do_cover") }, [choice(true, "do_yes"), choice(false, "do_no")]),
      el("label", { class: "do-q", for: "do-r-" + id, text: t("do_q_reason") }),
      ta,
      d.err ? P.msgBox("error", "alert", t(d.err)) : null,
      el("div", { class: "do-btns" }, [
        el("button", { type: "button", class: "btn btn-primary", disabled: d.busy || d.coverage !== true,
          on: { click: function () { answer(x, true); } } }, [el("span", { text: t(d.busy ? "do_sending" : "do_approve") })]),
        el("button", { type: "button", class: "btn btn-secondary", disabled: d.busy,
          on: { click: function () { answer(x, false); } } }, [el("span", { text: t("do_deny") })])
      ]),
      d.coverage === false ? el("p", { class: "do-hint", text: t("do_hint_cover") }) : null
    ]);
  }

  function form(d) {
    var f = V.form, today = YMD.test(str(d.today)) ? d.today : "";
    function day(id, key, labelKey, min) {
      var inp = el("input", { type: "date", class: "do-date", id: id, min: min || null, disabled: f.busy });
      inp.value = f[key];
      inp.addEventListener("change", function () { f[key] = inp.value; f.cid = ""; f.err = ""; f.sent = null; if (key === "from") P.render(); });
      return el("div", { class: "do-field" }, [el("label", { class: "field-label", for: id, text: t(labelKey) }), inp]);
    }
    var ta = el("textarea", { class: "textarea do-ta", rows: 3, maxLength: NOTE_MAX, id: "do-note", disabled: f.busy, autocapitalize: "sentences" });
    ta.value = f.note;
    ta.addEventListener("input", function () { f.note = ta.value; f.cid = ""; });
    return el("section", { class: "do-sec do-form" }, [
      el("h2", { class: "do-h2", text: t("do_h_ask") }),
      el("p", { class: "do-lead", text: t("do_lead", { n: d.notice_days || 14 }) }),
      f.sent ? P.msgBox("info", "check", f.sent.who ? t("do_sent", { name: f.sent.who }) : t("do_sent_office")) : null,
      day("do-from", "from", "do_f_from", today),
      day("do-to", "to", "do_f_to", f.from || today),
      el("div", { class: "do-field" }, [el("label", { class: "field-label", for: "do-note", text: t("do_f_note") }), ta]),
      f.err ? P.msgBox("error", "alert", t(f.err)) : null,
      el("button", { type: "button", class: "btn btn-primary do-send", disabled: f.busy, on: { click: send } },
        [el("span", { text: t(f.busy ? "do_sending" : "do_send") })])
    ]);
  }

  function list(titleKey, items, who, emptyKey) {
    if (!items.length && !emptyKey) return null;
    return el("section", { class: "do-sec" }, [
      el("h2", { class: "do-h2", text: t(titleKey) }),
      items.length ? el("ul", { class: "do-list" }, items.map(function (x) { return card(x, who); })) : el("p", { class: "do-none", text: t(emptyKey) })
    ]);
  }

  function page(d) {
    var wait = arr(d.to_decide), mine = arr(d.mine), decided = arr(d.decided), all = Array.isArray(d.all) ? d.all : null;
    return [
      V.stale ? P.msgBox("wait", "alert", t("do_stale")) : null,
      V.done ? P.msgBox("info", "check", t(V.done)) : null,
      wait.length ? el("section", { class: "do-sec do-wait" }, [
        el("h2", { class: "do-h2", text: t("do_h_wait") }),
        el("p", { class: "do-lead", text: t("do_wait_lead") }),
        el("ul", { class: "do-list" }, wait.map(ask))
      ]) : null,
      form(d),
      list("do_h_mine", mine, false, "do_none_mine"),
      list("do_h_decided", decided, true, ""),
      all ? list("do_h_all", all, true, "do_none_all") : null,
      el("button", { type: "button", class: "btn btn-secondary do-again", on: { click: function () { V.done = ""; load(); } } }, [P.icon("refresh"), el("span", { text: t("do_refresh") })])
    ];
  }

  function wire() {
    if (wired) return;
    wired = true;
    // A phone that wakes up asks again, unless somebody is in the middle of typing an answer.
    function again() {
      if (route !== "dayoff" || !V || doc.visibilityState === "hidden") return;
      var a = doc.activeElement;
      if (a && /^(TEXTAREA|INPUT)$/.test(a.tagName)) return;
      load();
    }
    doc.addEventListener("visibilitychange", again);
    root.addEventListener("online", again);
  }

  root.CCCDayOff = {
    screen: function () {
      P = P || root.CCCPortal;
      wire();
      route = "dayoff";
      if (!V) V = { data: null, err: "", stale: false, busy: false, fresh: true, done: "", dec: {},
        form: { from: "", to: "", note: "", cid: "", busy: false, err: "", sent: null } };
      if (V.fresh) { V.fresh = false; root.setTimeout(load, 0); }
      var d = V.data;
      return el("div", { class: "do" }, [
        el("div", { class: "page-head" }, [P.backButton("home"), el("h1", { text: t("tile_dayoff_title") }),
          d ? el("p", { class: "page-sub", text: t("do_sub") }) : null])
      ].concat(d ? page(d) : V.err ? el("div", { class: "load-error" }, [P.msgBox("error", "alert", t(V.err)),
        V.err === "do_err_closed" ? null : P.retry(function () { V.err = ""; P.render(); load(); })]) : P.loading(false)));
    },
    /* Coming back asks again. */
    route: function (r) {
      if (r !== "dayoff" && route === "dayoff" && V) { V.fresh = true; V.done = ""; }
      route = r;
    },
    reset: function () { V = null; },
    /* For tests/dayoff.test.js. */
    _errKey: errKey
  };
})(window);
