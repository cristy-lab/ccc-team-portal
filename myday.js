/* CCC Team Portal My Day, lazily loaded with myday_i18n.js and myday.css.
 *
 * The houses of today and tomorrow: the time, who goes with you and about what it pays you. The owner and
 * the office see every house. The backend decides what is sent; this file only draws it, as text, and
 * keeps it in memory only.
 */
(function (root) {
  "use strict";

  var doc = root.document, I = root.CCC_I18N, P = null, V = null, route = "", wired = false;
  var KINDS = /^(deep_clean|touch_up|mid_stay|residential|other)$/;

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }
  function lang() { return P.state.lang; }

  function load() {
    if (!V || V.busy) return;
    var was = V, token = P.state.token;
    V.busy = true;
    P.api("myday_list", { token: token }).then(function (res) {
      if (V !== was || token !== P.state.token) return;
      V.busy = false;
      var code = (res && res.error && res.error.code) || "";
      if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") return P.signOut("signin_again");
      if (res && res.ok) { V.data = res; V.err = ""; V.stale = false; }
      else if (code === "FORBIDDEN") { V.data = null; V.err = "md_err_closed"; }
      else if (V.data) V.stale = true;
      else V.err = code === "NETWORK" ? "error_network" : "error_server";
      if (route === "myday") P.render();
    });
  }

  function clock(hm) {
    var m = /^(\d\d):(\d\d)$/.exec(str(hm));
    return m ? new Date(2026, 0, 1, +m[1], +m[2]).toLocaleTimeString(I.locales[lang()], { hour: "numeric", minute: "2-digit" }) : "";
  }
  function money(cents) {
    return (cents / 100).toLocaleString(I.locales[lang()], { style: "currency", currency: "USD" });
  }
  function row(label, value, cls) {
    return el("div", { class: "md-row" + (cls ? " " + cls : "") }, [el("dt", { text: label }), el("dd", { text: value })]);
  }

  function card(x, all) {
    var crew = arr(x.crew).map(str).filter(Boolean), pay = typeof x.pay_cents === "number" && x.pay_cents > 0 ? x.pay_cents : 0;
    var tags = [x.b2b === true ? t("md_b2b") : "", KINDS.test(x.kind) ? t("md_k_" + x.kind) : ""].filter(Boolean);
    return el("li", { class: "md-card" + (all && !crew.length ? " is-open" : "") }, [
      el("div", { class: "md-top" }, [
        el("span", { class: "md-time" + (x.time ? "" : " is-none"), text: clock(x.time) || t("md_no_time") }),
        el("span", { class: "md-tags" }, tags.map(function (w) { return el("span", { class: "md-tag", text: w }); }))
      ]),
      el("h3", { class: "md-name", text: str(x.property) }),
      el("dl", { class: "md-facts" }, [
        all ? row(t("md_crew"), crew.length ? crew.join(", ") : t("md_nobody"))
          : row(t("md_with"), crew.length ? crew.join(", ") : t("md_alone")),
        x.region ? row(t("md_region"), str(x.region)) : null,
        x.note ? row(t("md_note"), str(x.note)) : null,
        all ? null : pay ? row(t("md_pay"), t("md_about", { amount: money(pay) }), "md-pay") : row(t("md_pay"), t("md_pay_later"))
      ])
    ]);
  }

  function section(d, day, list, all) {
    var short = I.formatShort(str(d[day]), lang()), word = t("md_" + day);
    return el("section", { class: "md-sec", "data-day": day }, [
      el("h2", { class: "md-h2", text: short ? word + ", " + short : word }),
      list.length ? el("p", { class: "md-count", text: t(list.length === 1 ? "md_count_one" : "md_count", { n: list.length }) }) : null,
      list.length ? el("ul", { class: "md-list" }, list.map(function (x) { return card(x, all); }))
        : el("p", { class: "md-none", text: t(all ? "md_none_all" : day === "tomorrow" ? "md_none_tomorrow" : "md_none_today") })
    ]);
  }

  function page(d) {
    var all = d.scope === "all", jobs = arr(d.jobs), regions = [];
    jobs.forEach(function (x) { if (x.region && regions.indexOf(x.region) < 0) regions.push(x.region); });
    if (V.region && regions.indexOf(V.region) < 0) V.region = "";
    var list = jobs.filter(function (x) { return !V.region || x.region === V.region; });
    function on(day) { return list.filter(function (x) { return x.day === day; }); }
    return [
      d.preview === true ? P.msgBox("info", "lock", t("md_preview")) : null,
      V.stale ? P.msgBox("wait", "alert", t("md_stale")) : null,
      all && regions.length > 1 ? el("label", { class: "md-field" }, [
        el("span", { text: t("md_f_region") }),
        el("select", { on: { change: function (e) { V.region = e.target.value; P.render(); } } },
          [["", t("md_all_regions")]].concat(regions.sort().map(function (r) { return [r, r]; })).map(function (o) {
            var n = el("option", { value: o[0], text: o[1] });
            n.selected = o[0] === V.region;
            return n;
          }))
      ]) : null,
      section(d, "today", on("today"), all),
      section(d, "tomorrow", on("tomorrow"), all),
      all ? null : el("p", { class: "md-foot", text: t("md_foot") }),
      el("button", { type: "button", class: "btn btn-secondary md-again", on: { click: load } }, [P.icon("refresh"), el("span", { text: t("md_refresh") })])
    ];
  }

  function wire() {
    if (wired) return;
    wired = true;
    // A phone that wakes up asks again, so yesterday's Today is never left on the screen.
    function again() { if (route === "myday" && V && doc.visibilityState !== "hidden") load(); }
    doc.addEventListener("visibilitychange", again);
    root.addEventListener("online", again);
  }

  root.CCCMyDay = {
    screen: function () {
      P = P || root.CCCPortal;
      wire();
      route = "myday";
      if (!V) V = { data: null, region: "", err: "", stale: false, busy: false, fresh: true };
      if (V.fresh) { V.fresh = false; root.setTimeout(load, 0); }
      var d = V.data;
      return el("div", { class: "md" }, [
        el("div", { class: "page-head" }, [P.backButton("home"), el("h1", { text: t("tile_md_title") }),
          d ? el("p", { class: "page-sub", text: t(d.scope === "all" ? "md_sub_all" : "md_sub") }) : null])
      ].concat(d ? page(d) : V.err ? el("div", { class: "load-error" }, [P.msgBox("error", "alert", t(V.err)),
        V.err === "md_err_closed" ? null : P.retry(function () { V.err = ""; P.render(); load(); })]) : P.loading(false)));
    },
    /* Coming back asks again. */
    route: function (r) {
      if (r !== "myday" && route === "myday" && V) V.fresh = true;
      route = r;
    },
    reset: function () { V = null; }
  };
})(window);
