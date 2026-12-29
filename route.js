/* CCC Team Portal My Route, lazily loaded with route_i18n.js and route.css.
 *
 * The houses of one day as one trip: a map, the address of each stop (it opens Google Maps) and how far it
 * is from the stop before. The owner and the office pick a person first. The backend decides what is sent;
 * this file only draws it, as text, and keeps it in memory only.
 */
(function (root) {
  "use strict";

  var doc = root.document, I = root.CCC_I18N, P = null, V = null, route = "", wired = false;
  var GO = "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=";

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }
  function lang() { return P.state.lang; }
  /* The key of Google's live map: the backend's if it sends one, else the app's own public Google key. */
  function mapKey(d) { var f = (root.CCC_CONFIG || {}).FIREBASE; return str(d.map_key) || str(f && f.config && f.config.apiKey); }

  function ask(action, done) {
    var was = V, token = P.state.token, day = V.day, who = V.who, body = { token: token, day: day };
    if (who) body.person_id = who;
    P.api(action, body).then(function (res) {
      if (V !== was || token !== P.state.token || day !== V.day || who !== V.who) return;
      var code = (res && res.error && res.error.code) || "";
      if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") return P.signOut("signin_again");
      done(res || {}, code);
      if (route === "route") P.render();
    });
  }

  function load() {
    if (!V) return;
    ask("route_list", function (res, code) {
      if (res.ok) {
        V.data = res; V.err = ""; V.stale = false;
        if (arr(res.stops).length && !mapKey(res)) ask("route_map", function (m) { V.png = m.ok && /^[A-Za-z0-9+/=]{20,}$/.test(str(m.png)) ? m.png : ""; });
        else V.png = "";
      }
      else if (code === "FORBIDDEN") { V.data = null; V.err = "rt_err_closed"; }
      else if (V.data) V.stale = true;
      else V.err = code === "NETWORK" ? "error_network" : "error_server";
    });
  }

  function pick(day, who) {
    V.day = day; V.who = who; V.data = null; V.png = ""; V.err = "";
    P.render();
    load();
  }

  function clock(hm) {
    var m = /^(\d\d):(\d\d)$/.exec(str(hm));
    return m ? new Date(2026, 0, 1, +m[1], +m[2]).toLocaleTimeString(I.locales[lang()], { hour: "numeric", minute: "2-digit" }) : "";
  }
  function miles(m) { var n = m / 1609.344; return n.toLocaleString(I.locales[lang()], { maximumFractionDigits: n < 10 ? 1 : 0, minimumFractionDigits: n < 10 ? 1 : 0 }); }

  /* The whole trip from where the phone is now. Google Maps takes nine stops on the way and the last one. */
  function tripUrl(stops) {
    var a = [];
    stops.forEach(function (s) { if (s.address && a[a.length - 1] !== s.address) a.push(s.address); });
    if (a.length < 2 || a.length > 10) return "";
    return GO + encodeURIComponent(a[a.length - 1]) + "&waypoints=" + a.slice(0, -1).map(encodeURIComponent).join("%7C");
  }

  /* Google's own map of the trip, to move and zoom. Its key comes from the backend, and without one there is the picture. */
  function live(stops, key) {
    var a = [], u = "https://www.google.com/maps/embed/v1/";
    if (!/^AIza[A-Za-z0-9_-]{35}$/.test(str(key))) return null;
    stops.forEach(function (s) { if (s.address && a[a.length - 1] !== s.address) a.push(s.address); });
    if (!a.length || a.length > 22) return null;
    u += a.length === 1 ? "place?key=" + key + "&q=" + encodeURIComponent(a[0])
      : "directions?key=" + key + "&mode=driving&units=imperial&origin=" + encodeURIComponent(a[0]) + "&destination=" + encodeURIComponent(a[a.length - 1]) +
        (a.length > 2 ? "&waypoints=" + a.slice(1, -1).map(encodeURIComponent).join("%7C") : "");
    u += "&language=" + (lang() === "es" ? "es" : "en");
    // The same trip keeps the same map, so a refresh does not throw away where the person zoomed to.
    if (V.frame && V.frameUrl === u) return V.frame;
    var n = el("iframe", { class: "rt-live", title: t("rt_map_alt"), loading: "lazy", referrerpolicy: "strict-origin-when-cross-origin", allowfullscreen: "" });
    n.src = u;
    V.frame = n;
    V.frameUrl = u;
    return n;
  }

  function leg(s) {
    if (typeof s.meters !== "number") return null;
    var near = s.meters < 100;
    return el("p", { class: "rt-leg" }, [P.icon(near ? "check" : "arrowRight"),
      el("span", { text: near ? t("rt_same") : t(s.minutes > 1 ? "rt_leg" : "rt_leg_1", { mi: miles(s.meters), min: s.minutes }) })]);
  }

  function stop(s, i) {
    var address = str(s.address), work = arr(s.work), time = clock(s.time);
    var tags = [work.indexOf("clean") >= 0 ? t("rt_clean") : "", work.indexOf("inspect") >= 0 ? t(s.done === true ? "rt_inspected" : "rt_inspect") : "",
      s.b2b === true ? t("rt_b2b") : ""].filter(Boolean);
    return el("li", { class: "rt-stop" }, [
      i ? leg(s) : null,
      el("div", { class: "rt-card" }, [
        el("span", { class: "rt-n", "aria-hidden": "true", text: String(i + 1) }),
        el("div", { class: "rt-body" }, [
          el("h3", { class: "rt-name", text: str(s.property) }),
          time ? el("p", { class: "rt-time", text: time }) : null,
          el("p", { class: "rt-tags" }, tags.map(function (w) { return el("span", { class: "rt-tag", text: w }); })),
          s.note ? el("p", { class: "rt-note", text: str(s.note) }) : null,
          address ? el("a", { class: "rt-go", href: GO + encodeURIComponent(address), target: "_blank", rel: "noopener noreferrer" }, [
            el("span", { class: "rt-addr", text: address }),
            el("span", { class: "rt-go-w" }, [el("span", { text: t("rt_go") }), el("span", { class: "sr-only", text: " " + t("opens_new_tab") }), P.icon("external")])])
            : el("p", { class: "rt-none", text: t("rt_no_address") })
        ])
      ])
    ]);
  }

  function trip(d) {
    var stops = arr(d.stops), url = tripUrl(stops), m = 0, min = 0;
    stops.forEach(function (s) { if (typeof s.meters === "number") { m += s.meters; min += s.minutes || 0; } });
    if (!stops.length) return [el("p", { class: "rt-none", text: t(d.scope === "all" ? (V.who ? "rt_none_who" : "rt_pick") : V.day === "tomorrow" ? "rt_none_tomorrow" : "rt_none_today") })];
    var sum = t(stops.length === 1 ? "rt_sum_1" : "rt_sum", { n: stops.length }) + (m >= 100 ? ". " + t("rt_total", { mi: miles(m), min: min }) : "");
    return [
      live(stops, mapKey(d)) || (V.png ? (function () { var n = el("img", { class: "rt-map", alt: t("rt_map_alt"), width: "640", height: "400" }); n.src = "data:image/png;base64," + V.png; return n; })() : null),
      el("p", { class: "rt-sum", text: sum }),
      url ? el("a", { class: "btn btn-primary rt-all", href: url, target: "_blank", rel: "noopener noreferrer" },
        [el("span", { text: t("rt_all") }), el("span", { class: "sr-only", text: " " + t("opens_new_tab") }), P.icon("external")]) : null,
      el("ol", { class: "rt-list" }, stops.map(stop)),
      el("p", { class: "rt-foot", text: t("rt_foot") })
    ];
  }

  function page(d) {
    var all = d.scope === "all";
    return [
      d.preview === true ? P.msgBox("info", "lock", t("rt_preview")) : null,
      V.stale ? P.msgBox("wait", "alert", t("rt_stale")) : null,
      all ? el("label", { class: "rt-field" }, [
        el("span", { text: t("rt_who") }),
        el("select", { on: { change: function (e) { pick(V.day, e.target.value); } } },
          [["", t("rt_who_none")]].concat(arr(d.people).map(function (p) { return [str(p.id), str(p.name) + " (" + p.stops + ")"]; })).map(function (o) {
            var n = el("option", { value: o[0], text: o[1] });
            n.selected = o[0] === V.who;
            return n;
          }))
      ]) : null
    ].concat(trip(d), [
      el("button", { type: "button", class: "btn btn-secondary rt-again", on: { click: load } }, [P.icon("refresh"), el("span", { text: t("rt_refresh") })])
    ]);
  }

  function days() {
    return el("div", { class: "rt-days", role: "group", "aria-label": t("rt_day") }, ["today", "tomorrow"].map(function (k) {
      return el("button", { type: "button", class: "rt-day", "aria-pressed": V.day === k ? "true" : "false", on: { click: function () { if (V.day !== k) pick(k, V.who); } } }, [el("span", { text: t("rt_" + k) })]);
    }));
  }

  function wire() {
    if (wired) return;
    wired = true;
    // A phone that wakes up asks again, so yesterday's trip is never left on the screen.
    function again() { if (route === "route" && V && doc.visibilityState !== "hidden") load(); }
    doc.addEventListener("visibilitychange", again);
    root.addEventListener("online", again);
  }

  root.CCCRoute = {
    screen: function () {
      P = P || root.CCCPortal;
      wire();
      route = "route";
      if (!V) V = { data: null, day: "today", who: "", png: "", err: "", stale: false, fresh: true };
      if (V.fresh) { V.fresh = false; root.setTimeout(load, 0); }
      var d = V.data;
      return el("div", { class: "rt" }, [
        el("div", { class: "page-head" }, [P.backButton("home"), el("h1", { text: t("tile_rt_title") }), el("p", { class: "page-sub", text: t("rt_sub") })]),
        days()
      ].concat(d ? page(d) : V.err ? el("div", { class: "load-error" }, [P.msgBox("error", "alert", t(V.err)),
        V.err === "rt_err_closed" ? null : P.retry(function () { V.err = ""; P.render(); load(); })]) : P.loading(false)));
    },
    /* Coming back asks again. */
    route: function (r) {
      if (r !== "route" && route === "route" && V) V.fresh = true;
      route = r;
    },
    reset: function () { V = null; }
  };
})(window);
