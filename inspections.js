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
    var status = STATUS.test(x.status) ? late(x) ? "late" : x.status : "scheduled", url = link(x.breezeway_url), time = clock(x.scheduled_time);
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
          : row(t("in_window"), t("in_window_v", { a: clock(x.window_start) || clock("08:00"), b: clock(due(x)) }))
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

  /* ---- How the day is going ---- */

  // The window is the time at the home, so California is not late at 6:30 in the morning.
  var ZONES = { california: "America/Los_Angeles", memphis: "America/Chicago", arizona: "America/Phoenix", hawaii: "Pacific/Honolulu" };
  function there(region) {
    var p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: ZONES[str(region).toLowerCase()] || "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return p.year + "-" + p.month + "-" + p.day + " " + p.hour + ":" + p.minute;
  }
  /* Red starts at 4 PM check in at the home, never sooner, because homes are cleaned during the day (Cristy, December 29, 2026). */
  function due(x) { var end = str(x.latest_start); return end > "16:00" ? end : "16:00"; }
  /* Not started and past 4 PM (or its own time, when that is later). */
  function late(x) {
    if (x.status === "completed" || x.status === "in_progress") return false;
    var end = due(x), own = str(x.scheduled_time);
    return there(x.region) > str(x.date) + " " + (own > end ? own : end);
  }

  function tally(list) {
    var n = { all: list.length, done: 0, going: 0, late: 0 };
    list.forEach(function (x) { if (x.status === "completed") n.done++; else if (x.status === "in_progress") n.going++; else if (late(x)) n.late++; });
    return n;
  }

  function bar(n, label) {
    function part(k, v) { var s = el("span", { class: "in-bar-" + k }); s.style.width = (n.all ? v * 100 / n.all : 0) + "%"; return s; }
    return el("div", { class: "in-bar", role: "progressbar", "aria-label": label, "aria-valuemin": "0", "aria-valuemax": String(n.all), "aria-valuenow": String(n.done),
      "aria-valuetext": t("in_pg_of", { a: n.done, b: n.all }) }, [part("done", n.done), part("going", n.going), part("late", n.late)]);
  }

  /* Today only. The office and the owner also see each supervisor, the one with the most left first. */
  function progress(list, all) {
    if (!list.length) return null;
    var n = tally(list), left = n.all - n.done - n.going - n.late, people = {};
    if (all) list.forEach(function (x) { var k = "p:" + str(x.supervisor_id); (people[k] = people[k] || { name: str(x.supervisor_name) || t("in_unassigned"), list: [] }).list.push(x); });
    var rows = Object.keys(people).map(function (k) { return { name: people[k].name, n: tally(people[k].list) }; });
    rows.sort(function (a, b) { return b.n.late - a.n.late || (b.n.all - b.n.done) - (a.n.all - a.n.done) || a.name.localeCompare(b.name); });
    return el("section", { class: "in-pg" }, [
      el("div", { class: "in-pg-top" }, [el("h2", { class: "in-h2", text: t("in_pg_title") }), el("strong", { class: "in-pg-pct", text: Math.floor(n.done * 100 / n.all) + "%" })]),
      el("p", { class: "in-pg-all", text: t(n.all === 1 ? "in_pg_all_1" : all ? "in_pg_all" : "in_pg_mine", { n: n.all }) }),
      bar(n, t("in_pg_title")),
      el("ul", { class: "in-pg-key" }, [["done", n.done, "in_pg_done"], ["going", n.going, "in_pg_going"], ["left", left, "in_pg_left"], ["late", n.late, "in_pg_late"]].map(function (k) {
        return el("li", { class: k[0] === "late" && k[1] ? "is-late" : null }, [el("span", { class: "in-dot is-" + k[0], "aria-hidden": "true" }), el("span", { text: t(k[2], { n: k[1] }) })]); })),
      n.late ? el("p", { class: "in-pg-warn", role: "alert" }, [P.icon("alert"), el("span", { text: t(all ? "in_late_all" : n.late === 1 ? "in_late_1" : "in_late", { n: n.late }) })]) : null,
      rows.length > 1 ? el("ul", { class: "in-pg-who" }, rows.map(function (r) {
        return el("li", null, [el("div", { class: "in-pg-row" }, [el("span", { text: r.name }), el("strong", null, [t("in_pg_of", { a: r.n.done, b: r.n.all }), r.n.late ? el("span", { class: "in-late-n", text: t("in_pg_late", { n: r.n.late }) }) : null])]), bar(r.n, r.name)]); })) : null
    ]);
  }

  function page(d) {
    var all = d.scope === "all", list = arr(d.inspections);
    function on(day) { return list.filter(function (x) { return x.day === day; }); }
    var body = list.length ? [section("today", d.today, on("today"), all), section("tomorrow", d.tomorrow, on("tomorrow"), all)]
      : [el("div", { class: "in-empty" }, [P.icon("check"), el("h2", { class: "in-h2", text: t(all ? "in_empty_all_title" : "in_empty_title") }),
        el("p", { text: t(all ? "in_empty_all" : "in_empty") })])];
    return [all ? filters(d) : null,
      V.stale ? P.msgBox("wait", "alert", t("in_stale")) : null, progress(on("today"), all)].concat(body, [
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
