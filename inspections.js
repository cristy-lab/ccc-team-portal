/* CCC Team Portal Inspections, lazily loaded with inspections_i18n.js and inspections.css.
 * Contract: docs/API.md section 24.
 *
 * A supervisor sees their own inspections for today and tomorrow. The office and the owner see every
 * region, with a filter by region and by supervisor. The backend decides whose inspections are sent; this
 * file only draws them. Every word is drawn as text, a Breezeway link is checked again here, and nothing
 * is written to phone storage: it all lives in memory and goes at sign out.
 */
(function (root) {
  "use strict";

  var doc = root.document, I = root.CCC_I18N, P = null;
  var V = null, route = "", wired = false;
  var STATUS = /^(scheduled|in_progress|completed)$/;
  var TASK = /^https:\/\/app\.breezeway\.io\/task\/[1-9][0-9]{0,17}$/;

  function blank() {
    return { data: null, region: "", who: "", err: "", stale: false, busy: false, fresh: true, seq: 0 };
  }

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }
  function lang() { return P.state.lang; }

  /* Only a Breezeway task address with a number, the way the backend makes it. */
  function link(url) { return TASK.test(str(url)) ? url : ""; }

  /* ---- Asking ---- */

  /* Only the newest answer counts, and one for another session is dropped. */
  function load() {
    if (!V) return;
    var was = V, mine = ++V.seq, token = P.state.token, body = { token: token };
    if (V.region) body.region = V.region;
    if (V.who) body.supervisor_id = V.who;
    V.busy = true;
    P.api("inspections_list", body).then(function (res) {
      if (V !== was || mine !== V.seq || token !== P.state.token) return;
      V.busy = false;
      var code = (res && res.error && res.error.code) || "";
      if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") return P.signOut("signin_again");
      if (res && res.ok) {
        V.data = res;
        V.err = "";
        V.stale = false;
      } else if (code === "FORBIDDEN") {
        // No longer a supervisor: nothing already on the screen may stay there.
        V.data = null;
        V.err = "in_err_closed";
      } else if (V.data && V.data.asked === V.region + "|" + V.who) {
        V.stale = true;
      } else {
        V.data = null;
        V.err = code === "NETWORK" ? "error_network" : "error_server";
      }
      if (V.data && !V.stale) V.data.asked = V.region + "|" + V.who;
      redraw();
    });
  }

  /* Draws again and keeps the focus where it was. */
  function redraw() {
    if (route !== "inspections") return;
    var a = doc.activeElement, k = a && a.getAttribute && a.getAttribute("data-k");
    P.render();
    var n = k && doc.querySelector('#app [data-k="' + k + '"]');
    if (n) n.focus({ preventScroll: true });
  }

  /* ---- Pieces ---- */

  function clock(hm) {
    var m = /^(\d\d):(\d\d)$/.exec(str(hm));
    if (!m) return "";
    return new Date(2026, 0, 1, +m[1], +m[2]).toLocaleTimeString(I.locales[lang()], { hour: "numeric", minute: "2-digit" });
  }

  function row(label, value) {
    return value ? el("div", { class: "in-row" }, [el("dt", { text: label }), el("dd", { text: value })]) : null;
  }

  function card(x, all) {
    var status = STATUS.test(x.status) ? x.status : "scheduled", url = link(x.breezeway_url), time = clock(x.scheduled_time);
    var name = str(x.property_name), day = t(x.day === "tomorrow" ? "in_tomorrow" : "in_today");
    var about = [name, str(x.unit)].filter(Boolean).join(", ");
    return el("li", { class: "in-card is-" + status, "data-id": str(x.inspection_id) }, [
      el("div", { class: "in-top" }, [
        el("span", { class: "in-day is-" + (x.day === "tomorrow" ? "tomorrow" : "today"), text: day }),
        el("span", { class: "in-pill is-" + status, text: t("in_st_" + status) })
      ]),
      el("h3", { class: "in-name", text: name }),
      el("dl", { class: "in-facts" }, [
        row(t("in_unit"), str(x.unit)),
        row(t("in_region"), str(x.region)),
        all ? row(t("in_supervisor"), str(x.supervisor_name) || t("in_unassigned")) : null,
        time ? row(t("in_time"), time)
          : row(t("in_window"), t("in_window_v", { a: clock(x.window_start) || clock("08:00"), b: clock(x.latest_start) || clock("09:30") }))
      ]),
      url ? el("a", { class: "btn btn-primary in-link", href: url, target: "_blank", rel: "noopener noreferrer" },
        [el("span", { text: t("in_open") }), el("span", { class: "sr-only", text: ", " + about + " " + t("opens_new_tab") }), P.icon("external")])
        : el("p", { class: "in-none", text: t("in_no_link") })
    ]);
  }

  function section(day, date, list, all) {
    var word = t("in_" + day), short = I.formatShort(str(date), lang());
    return el("section", { class: "in-sec", "data-day": day }, [
      el("h2", { class: "in-h2", text: short ? word + ", " + short : word }),
      list.length ? el("ul", { class: "in-list" }, list.map(function (x) { return card(x, all); }))
        : el("p", { class: "in-none", text: t("in_" + day + "_none") })
    ]);
  }

  function picker(k, label, every, options, value, onPick) {
    var known = options.some(function (o) { return o[0] === value; });
    // A choice that has nothing left today or tomorrow stays in its list, so the page says what it shows.
    var list = [["", every]].concat(options, value && !known ? [[value, V[k + "Name"] || value]] : []);
    return el("label", { class: "in-field" }, [
      el("span", { class: "in-label", text: label }),
      el("select", { class: "in-select", "data-k": k, on: { change: function (e) {
        var s = e.target;
        V[k + "Name"] = s.options[s.selectedIndex].textContent;
        onPick(s.value);
        load();
      } } }, list.map(function (o) {
        var n = el("option", { value: o[0], text: o[1] });
        n.selected = o[0] === value;
        return n;
      }))
    ]);
  }

  function filters(d) {
    var f = d.filters || {};
    return el("div", { class: "in-filters" }, [
      picker("region", t("in_f_region"), t("in_f_all_regions"), arr(f.regions).map(function (r) { return [str(r), str(r)]; }), V.region,
        function (v) { V.region = v; }),
      picker("who", t("in_f_supervisor"), t("in_f_all_people"), arr(f.supervisors).map(function (p) { return [str(p.id), str(p.name)]; }), V.who,
        function (v) { V.who = v; })
    ]);
  }

  function page(d) {
    var all = d.scope === "all", list = arr(d.inspections);
    function on(day) { return list.filter(function (x) { return x.day === day; }); }
    var body = list.length ? [section("today", d.today, on("today"), all), section("tomorrow", d.tomorrow, on("tomorrow"), all)]
      : [el("div", { class: "in-empty" }, [P.icon("check"), el("h2", { class: "in-h2", text: t(all ? "in_empty_all_title" : "in_empty_title") }),
        el("p", { text: t(all ? "in_empty_all" : "in_empty") })])];
    return [all ? filters(d) : null,
      V.stale ? P.msgBox("wait", "alert", t("in_stale")) : null].concat(body, [
      el("button", { type: "button", class: "btn btn-secondary in-again", "data-k": "again", on: { click: function () { if (!V.busy) load(); } } },
        [P.icon("refresh"), el("span", { text: t("in_refresh") })])]);
  }

  /* ---- The screen ---- */

  function wire() {
    if (wired) return;
    wired = true;
    // A phone that wakes up asks again, so yesterday's Today is never left on the screen.
    function again() { if (route === "inspections" && V && !V.busy && doc.visibilityState !== "hidden") load(); }
    doc.addEventListener("visibilitychange", again);
    root.addEventListener("online", again);
  }

  function screen() {
    P = P || root.CCCPortal;
    wire();
    route = "inspections";
    if (!V) V = blank();
    if (V.fresh) {
      V.fresh = false;
      root.setTimeout(load, 0);
    }
    var d = V.data;
    return el("div", { class: "in" }, [
      el("div", { class: "page-head" }, [P.backButton("home"), el("h1", { text: t("tile_insp_title") }),
        d ? el("p", { class: "page-sub", text: t(d.scope === "all" ? "in_sub_all" : "in_sub") }) : null])
    ].concat(d ? page(d) : V.err ? el("div", { class: "load-error" }, [P.msgBox("error", "alert", t(V.err)),
      V.err === "in_err_closed" ? null : P.retry(function () { V.err = ""; redraw(); load(); })]) : P.loading(false)));
  }

  root.CCCInsp = {
    screen: screen,
    /* Coming back to the screen asks again. */
    route: function (r) {
      if (r !== "inspections" && route === "inspections" && V) V.fresh = true;
      route = r;
    },
    /* Sign out: everything goes. */
    reset: function () { V = null; },
    link: link,
    debug: function () { return V && { region: V.region, who: V.who, stale: V.stale }; }
  };
})(window);
