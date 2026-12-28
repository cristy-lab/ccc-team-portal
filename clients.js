/* CCC Team Portal client view, lazily loaded with clients_i18n.js and clients.css.
 * Contract: docs/API.md section 23.
 *
 * A client account sees its own homes, turns, invoices and a way into its chats. The office and the owner
 * see the list of clients, the same page for one of them, and the form that makes a client chat.
 *
 * The rules this screen keeps:
 *   * The backend decides everything. This file draws what client_view sent and asks for nothing else.
 *   * Nothing is written to phone storage. It all lives in memory and goes at sign out.
 *   * Every word from the backend is drawn as text, never as HTML, and a link is checked again here.
 */
(function (root) {
  "use strict";

  var doc = root.document, I = root.CCC_I18N, P = null;
  var V = null, route = "", timer = 0, wired = false;
  var LIVE_MS = 45000, CALM_MS = 300000, RECENT = 5;

  /* data: the client_view answer. pick: the client the office opened. opts: client_chat_options.
     form: the chat being made or changed, or null. */
  function blank() {
    return { data: null, pick: "", list: null, opts: null, form: null, err: null, stale: false, busy: false, fresh: true,
      seq: 0, more: false, said: "" };
  }

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function lang() { return P.state.lang; }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }
  function isClient() { return !!(P.state.person && P.state.person.client === true); }

  function errKey(res) {
    var c = (res && res.error && res.error.code) || "";
    return c === "NETWORK" ? "error_network" : c === "FORBIDDEN" ? "cl_err_closed" : "error_server";
  }
  function signedOut(res) {
    var c = (res && res.error && res.error.code) || "";
    // FORBIDDEN on a client's own page: the office changed the role, so the saved session is out of date.
    if (c !== "AUTH_INVALID" && c !== "AUTH_EXPIRED" && !(c === "FORBIDDEN" && isClient())) return false;
    P.signOut("signin_again");
    return true;
  }

  /* https with no name or password in it. The backend checked it already; this is the second lock. */
  function link(url) {
    try {
      var u = new URL(str(url));
      return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
    } catch (e) { return ""; }
  }

  /* ---- Asking ---- */

  /* Only the newest answer counts, and one for another client or another session is dropped. */
  function load() {
    if (!V) return;
    var was = V, mine = ++V.seq, token = P.state.token, pick = V.pick, body = { token: token };
    if (pick) body.client_id = pick;
    V.fresh = false;
    V.busy = true;
    P.api("client_view", body).then(function (res) {
      if (V !== was || mine !== V.seq || token !== P.state.token) return;
      V.busy = false;
      if (signedOut(res)) return;
      var before = JSON.stringify([V.data, V.list, V.err, V.stale]);
      if (res && res.ok) {
        V.err = null;
        V.stale = false;
        if (res.view === "office") V.list = arr(res.clients);
        else V.data = res;
      } else if (V.data || V.list) {
        V.stale = true;
      } else {
        V.err = errKey(res);
      }
      // A refresh that changed nothing never redraws, so it never moves the page under a finger.
      if (JSON.stringify([V.data, V.list, V.err, V.stale]) !== before && !V.form) redraw();
      plan();
    });
  }

  function loadChats() {
    var was = V, token = P.state.token, pick = V.pick;
    P.api("client_chat_options", { token: token, client_id: pick }).then(function (res) {
      if (V !== was || token !== P.state.token || pick !== V.pick || signedOut(res)) return;
      if (res && res.ok) V.opts = res;
      if (!V.form) redraw();
    });
  }

  /* From the people list of a client chat: finds the client of that chat and opens its form. */
  function openForm(tid) {
    var was = V = blank(), token = P.state.token;
    V.fresh = false;
    V.busy = V.finding = true;
    function gone() { return V !== was || token !== P.state.token; }
    function fail(res) { V.busy = V.finding = false; V.err = errKey(res); redraw(); }
    P.api("client_view", { token: token }).then(function (res) {
      if (gone() || signedOut(res)) return;
      if (!res || !res.ok) return fail(res);
      V.list = arr(res.clients);
      (function next(i) {
        if (i >= V.list.length) { V.busy = V.finding = false; return redraw(); }
        var id = str(V.list[i].client_id);
        P.api("client_chat_options", { token: token, client_id: id }).then(function (o) {
          if (gone() || signedOut(o)) return;
          if (!o || !o.ok) return fail(o);
          var c = arr(o.chats).filter(function (x) { return x.thread_id === tid; })[0];
          if (!c) return next(i + 1);
          V.finding = false;
          V.pick = id;
          V.opts = o;
          load();
          if (route === "clients") edit(c);
        });
      })(0);
    });
  }

  function live() {
    return !!(V && V.data && arr(V.data.turns).some(function (x) { return x.inspection_status === "in_progress"; }));
  }
  function plan() {
    root.clearTimeout(timer);
    timer = 0;
    if (route !== "clients" || !V || doc.visibilityState === "hidden") return;
    timer = root.setTimeout(load, live() ? LIVE_MS : CALM_MS);
  }

  /* Draws again and keeps the focus where it was. */
  function redraw() {
    if (route !== "clients") return;
    var a = doc.activeElement, k = a && a.getAttribute && a.getAttribute("data-k");
    P.render();
    var n = k && doc.querySelector('#app [data-k="' + k + '"]');
    if (n) n.focus({ preventScroll: true });
  }
  function redrawTop() {
    P.render();
    root.scrollTo(0, 0);
    var h1 = doc.querySelector("#app h1");
    if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
  }

  /* ---- Words ---- */

  function money(cents) {
    var n = Number(cents);
    if (!isFinite(n)) return "";
    try {
      return new Intl.NumberFormat(I.locales[lang()], { style: "currency", currency: "USD" }).format(n / 100);
    } catch (e) { return "$" + (n / 100).toFixed(2); }
  }
  function day(ymd) {
    var text = I.formatShort(ymd, lang()) || str(ymd), year = str(ymd).slice(0, 4), now = str(V.data.today).slice(0, 4);
    return year && now && year !== now ? text + ", " + year : text;
  }
  function clock(hm) {
    var m = /^(\d\d):(\d\d)$/.exec(str(hm));
    if (!m) return "";
    return new Date(2026, 0, 1, +m[1], +m[2]).toLocaleTimeString(I.locales[lang()], { hour: "numeric", minute: "2-digit" });
  }
  function times(x) {
    var a = clock(x.start_time), b = clock(x.end_time);
    return a && b ? t("cl_time_range", { a: a, b: b }) : a ? t("cl_time_from", { a: a }) : "";
  }
  function pctOf(x) {
    var n = x.inspection_progress_pct;
    return typeof n === "number" && isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
  }
  /* The one word for a turn. The inspection says more than the clean, so it goes first. */
  function stateOf(x) {
    if (x.inspection_status === "completed") return "inspected";
    if (x.inspection_status === "in_progress") return "inspecting";
    return x.clean_status === "completed" ? "cleaned" : x.clean_status === "in_progress" ? "cleaning" : "scheduled";
  }

  /* ---- Pieces ---- */

  function button(cls, label, onClick, k, attrs) {
    var a = attrs || {};
    a.type = "button";
    a.class = cls;
    a["data-k"] = k;
    a.on = { click: onClick };
    return el("button", a, label);
  }
  function section(title, kids, cls) {
    return el("section", { class: "cl-sec" + (cls ? " " + cls : "") }, [el("h2", { class: "cl-h2", text: title })].concat(kids));
  }
  function empty(key) { return el("p", { class: "cl-empty", text: t(key) }); }
  function outLink(url, words, about) {
    return el("a", { class: "btn btn-secondary cl-link", href: url, target: "_blank", rel: "noopener noreferrer" },
      [el("span", { text: words }), el("span", { class: "sr-only", text: ", " + about + " " + t("opens_new_tab") }), P.icon("external")]);
  }

  function bar(x) {
    var n = pctOf(x), fill = el("span", { class: "cl-fill" });
    if (n !== null) fill.style.width = n + "%";
    return el("div", { class: "cl-live" }, [
      el("div", { class: "cl-bar" + (n === null ? " is-unknown" : ""), role: "progressbar", "aria-label": t("cl_progress") + ", " + str(x.home),
        "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": n === null ? null : String(n) }, fill),
      n === null ? null : el("p", { class: "cl-pct", text: t("cl_pct", { n: n }) })
    ]);
  }

  function turnCard(x, today) {
    var s = stateOf(x), report = x.clean_status === "completed" ? link(x.cleaner_report_url) : "", when = times(x);
    var name = str(x.inspector_name);
    return el("li", { class: "cl-card is-" + s, "data-turn": str(x.turn_id) }, [
      el("div", { class: "cl-top" }, [
        el("h3", { class: "cl-home", text: str(x.home) }),
        el("span", { class: "cl-pill is-" + s, text: t("cl_st_" + s) })
      ]),
      el("p", { class: "cl-when", text: [today ? "" : day(x.date), when].filter(Boolean).join(", ") }),
      s === "inspecting" ? bar(x) : null,
      s === "inspected" && (name || today) ? el("p", { class: "cl-by" }, [P.icon("check"), el("span", null, [
        name ? el("span", { text: t("cl_by", { name: name }) }) : null,
        today ? el("span", { class: "cl-ready", text: t("cl_ready") }) : null
      ])]) : null,
      report ? outLink(report, t("cl_report"), str(x.home)) : null
    ]);
  }

  function cards(list, today) {
    return el("ul", { class: "cl-list" }, list.map(function (x) { return turnCard(x, today); }));
  }

  function homes(d) {
    var next = {};
    arr(d.turns).forEach(function (x) {
      if (x.date > d.today && !next["h:" + x.property_id]) next["h:" + x.property_id] = x.date;
    });
    return arr(d.homes).length ? el("ul", { class: "cl-list cl-homes" }, d.homes.map(function (p) {
      var n = next["h:" + p.property_id];
      return el("li", { class: "cl-row" }, [P.icon("pin"), el("div", null, [
        el("h3", { class: "cl-home", text: str(p.name) }),
        p.address ? el("p", { class: "cl-when", text: str(p.address) }) : null,
        el("p", { class: "cl-when", text: n ? t("cl_home_next", { date: day(n) }) : t("cl_home_no_next") })
      ])]);
    })) : empty("cl_homes_none");
  }

  function invoices(d) {
    return arr(d.invoices).length ? el("ul", { class: "cl-list" }, d.invoices.map(function (x) {
      var url = link(x.url), st = /^(paid|open|partial|overdue)$/.test(x.status) ? x.status : "open";
      var title = t("cl_invoice_n", { n: str(x.number) });
      return el("li", { class: "cl-card" }, [
        el("div", { class: "cl-top" }, [el("h3", { class: "cl-home", text: title }), el("span", { class: "cl-pill is-inv-" + st, text: t("cl_inv_" + st) })]),
        el("div", { class: "cl-top" }, [el("p", { class: "cl-when", text: day(x.date) }), el("p", { class: "cl-money", text: money(x.amount_cents) })]),
        url ? outLink(url, t("cl_invoice_open"), title) : null
      ]);
    })) : empty("cl_invoices_none");
  }

  /* The page of one client, the same for them and for the office. */
  function page(d) {
    if (!d.client) {
      return [el("div", { class: "cl-wait" }, [el("h2", { class: "cl-h2", text: t("cl_waiting_title") }), el("p", { text: t("cl_waiting_body") })])];
    }
    var turns = arr(d.turns), now = [], next = [], past = [];
    turns.forEach(function (x) { (x.date === d.today ? now : x.date > d.today ? next : past).push(x); });
    // A home being inspected today is what somebody opened the app for, so it is first.
    var rank = { inspecting: 0, inspected: 1, cleaning: 2, cleaned: 3, scheduled: 4 };
    now.sort(function (a, b) { return rank[stateOf(a)] - rank[stateOf(b)]; });
    past.reverse();
    return [
      section(t("cl_today"), now.length ? cards(now, true) : empty("cl_today_none")),
      section(t("cl_next"), next.length ? cards(next, false) : empty("cl_next_none")),
      section(t("cl_homes"), homes(d)),
      section(t("cl_recent"), past.length ? [cards(V.more ? past : past.slice(0, RECENT), false),
        past.length > RECENT && !V.more ? button("btn btn-secondary", t("cl_more"), function () { V.more = true; redraw(); }, "more") : null] : empty("cl_recent_none")),
      section(t("cl_invoices"), invoices(d), "cl-inv")
    ];
  }

  function footer() {
    return el("footer", { class: "footer" }, [
      el("p", { class: "footer-signout" }, [el("span", { text: t("not_you") }), button("link-btn", t("sign_out"), function () { P.signOut("signed_out"); }, "out")]),
      el("p", { class: "tagline", text: t("tagline") })
    ]);
  }

  function clientScreen() {
    var d = V.data, person = P.state.person || {}, m = (d && d.messages) || {};
    return [
      el("div", { class: "page-head" }, [
        el("h1", { text: t("cl_welcome", { name: str(person.first_name) }) }),
        d.client ? el("p", { class: "page-sub", text: str(d.client.name) }) : null
      ]),
      note(),
      m.enabled === true ? button("tile cl-chat", [
        el("span", { class: "tile-icon ti-lblue" }, P.icon("chat")),
        el("span", { class: "tile-body" }, [el("span", { class: "tile-title" }, [t("cl_messages"), " "].concat(P.badge(m.badge) || [])),
          el("span", { class: "tile-sub", text: t("cl_messages_sub") })]),
        el("span", { class: "tile-end" }, P.icon("chevronRight"))
      ], function () { P.go("messages"); }, "msg") : null
    ].concat(page(d), footer());
  }

  function note() {
    if (V.said) return el("div", { role: "status" }, P.msgBox("info", "check", t(V.said)));
    return V.stale ? el("div", { role: "status" }, P.msgBox("wait", "wifiOff", t("cl_stale"))) : null;
  }

  /* ---- The office ---- */

  function pickClient(id) {
    V.seq++;
    V.pick = id;
    V.data = V.opts = V.form = V.err = null;
    V.more = V.stale = false;
    V.said = "";
    redrawTop();
    load();
    if (id) loadChats();
  }

  function back(words, onClick) {
    return button("back-btn", [P.icon("chevronLeft"), el("span", { text: words })], onClick, "back");
  }

  function listScreen() {
    return [
      el("div", { class: "page-head" }, [P.backButton("home"), el("h1", { text: t("cl_title") }), el("p", { class: "page-sub", text: t("cl_pick") })]),
      note(),
      V.list.length ? el("ul", { class: "cl-list" }, V.list.map(function (c, i) {
        return el("li", null, button("cl-pick", [el("span", { text: str(c.name) }), P.icon("chevronRight")], function () { pickClient(str(c.client_id)); }, "c" + i));
      })) : empty("cl_none")
    ];
  }

  function officeScreen() {
    var d = V.data;
    return [
      el("div", { class: "page-head" }, [back(t("cl_all"), function () { pickClient(""); }), el("h1", { text: str(d.client && d.client.name) }),
        el("p", { class: "page-sub", text: t("cl_office_note") })]),
      note(),
      section(t("cl_chats"), chats(), "cl-chats")
    ].concat(page(d));
  }

  function chats() {
    var o = V.opts;
    if (!o) return P.loading(false);
    var list = arr(o.chats);
    return [
      el("p", { class: "cl-when", text: t("cl_chats_note") }),
      list.length ? el("ul", { class: "cl-list" }, list.map(function (c, i) {
        return el("li", { class: "cl-card" }, [
          el("div", { class: "cl-top" }, [el("h3", { class: "cl-home", text: str(c.name && c.name[lang()]) }),
            c.active === true ? null : el("span", { class: "cl-pill", text: t("cl_chat_closed") })]),
          el("p", { class: "cl-when", text: names(o.accounts, c.account_ids).concat(names(o.supervisors, c.supervisor_ids), names(o.team, c.team_ids)).join(", ") }),
          el("div", { class: "cl-acts" }, [
            c.active === true ? button("btn btn-secondary", t("cl_chat_open"), function () { P.state.openThread = str(c.thread_id); P.go("messages"); }, "o" + i) : null,
            button("btn btn-secondary", t("cl_chat_edit"), function () { edit(c); }, "e" + i)
          ])
        ]);
      })) : empty("cl_chats_none"),
      button("btn btn-primary", t("cl_chat_new"), function () { edit(null); }, "new")
    ];
  }
  function names(people, ids) {
    return arr(people).filter(function (p) { return arr(ids).indexOf(p.id) >= 0; }).map(function (p) { return str(p.name); });
  }

  function edit(c) {
    var only = arr(V.opts.accounts).length === 1 ? [V.opts.accounts[0].id] : [];
    V.said = "";
    V.form = c ? { group_id: c.group_id, en: str(c.name.en), es: str(c.name.es), accounts: arr(c.account_ids).slice(), sups: arr(c.supervisor_ids).slice(), team: arr(c.team_ids).slice(),
      active: c.active === true, err: null, busy: false }
      : { group_id: "", en: "", es: "", accounts: only, sups: [], team: [], active: true, err: null, busy: false };
    redrawTop();
  }

  function checks(people, picked, k) {
    return arr(people).map(function (p, i) {
      var box = el("input", { type: "checkbox", checked: picked.indexOf(p.id) >= 0, "data-k": k + i, on: { change: function () {
        var at = picked.indexOf(p.id);
        if (box.checked && at < 0) picked.push(p.id);
        else if (!box.checked && at >= 0) picked.splice(at, 1);
      } } });
      return el("label", { class: "cl-check" }, [box, el("span", { text: str(p.name) + (p.region ? ", " + p.region : "") })]);
    });
  }

  function field(id, label, value, set) {
    var input = el("input", { id: id, class: "cl-input", type: "text", maxLength: 60, autocomplete: "off", value: value, "data-k": id,
      on: { input: function () { set(input.value); } } });
    return [el("label", { class: "cl-label", for: id, text: label }), input];
  }

  function formScreen() {
    var f = V.form, o = V.opts;
    var open = el("input", { type: "checkbox", checked: f.active, "data-k": "act", on: { change: function () { f.active = open.checked; } } });
    return [
      el("div", { class: "page-head" }, [back(str(o.client.name), function () { V.form = null; redrawTop(); }),
        el("h1", { text: f.group_id ? str(f.en) : t("cl_chat_new") }), el("p", { class: "page-sub", text: t("cl_chats_note") })]),
      el("form", { class: "cl-form", novalidate: true, on: { submit: function (e) { e.preventDefault(); save(); } } }, [].concat(
        field("cl-en", t("cl_f_name_en"), f.en, function (v) { f.en = v; }),
        field("cl-es", t("cl_f_name_es"), f.es, function (v) { f.es = v; }),
        el("fieldset", { class: "cl-set" }, [el("legend", { class: "cl-label", text: t("cl_f_accounts") })].concat(
          arr(o.accounts).length ? checks(o.accounts, f.accounts, "a") : empty("cl_f_accounts_none"))),
        arr(o.supervisors).length ? el("fieldset", { class: "cl-set" }, [el("legend", { class: "cl-label", text: t("cl_f_sups") })].concat(checks(o.supervisors, f.sups, "s"))) : [],
        // Long, so it starts closed.
        arr(o.team).length ? el("details", { class: "cl-set" }, [el("summary", { class: "cl-label cl-more", "data-k": "team", text: t("cl_f_team") })].concat(checks(o.team, f.team, "t"))) : [],
        f.group_id ? el("label", { class: "cl-check" }, [open, el("span", { text: t("cl_f_active") })]) : [],
        f.err ? el("div", { role: "alert" }, P.msgBox("error", "alert", t(f.err))) : [],
        el("button", { type: "submit", class: "btn btn-primary", disabled: f.busy, "data-k": "save" }, t(f.busy ? "cl_saving" : "cl_save")),
        button("btn btn-secondary", t("cl_cancel"), function () { V.form = null; redrawTop(); }, "cancel")
      ))
    ];
  }

  function save() {
    var f = V.form, was = V, token = P.state.token;
    if (f.busy) return;
    f.err = !f.en.trim() ? "cl_err_name" : !f.accounts.length ? "cl_err_accounts" : null;
    if (f.err) return redraw();
    var body = { token: token, client_id: V.pick, name_en: f.en, name_es: f.es, supervisor_ids: f.sups, team_ids: f.team, account_ids: f.accounts, active: f.active };
    if (f.group_id) body.group_id = f.group_id;
    f.busy = true;
    redraw();
    P.api("client_chat_save", body).then(function (res) {
      if (V !== was || token !== P.state.token || V.form !== f || signedOut(res)) return;
      f.busy = false;
      if (res && res.ok) {
        V.form = null;
        V.said = "cl_saved";
        loadChats();
        return redrawTop();
      }
      var e = (res && res.error) || {};
      f.err = e.code !== "VALIDATION" ? errKey(res) : e.reason === "DUPLICATE" ? "cl_err_dup" : e.reason === "REQUIRED" ? "cl_err_accounts"
        : e.reason === "NOT_ALLOWED" ? "cl_err_people" : /^name/.test(e.field || "") ? "cl_err_name" : "error_server";
      redraw();
    });
  }

  /* ---- The screen ---- */

  function wire() {
    if (wired) return;
    wired = true;
    doc.addEventListener("visibilitychange", function () {
      if (route !== "clients" || !V) return;
      if (doc.visibilityState === "hidden") plan();
      else if (!V.busy) load();
    });
    root.addEventListener("online", function () { if (route === "clients" && V && !V.busy) load(); });
  }

  function screen() {
    P = P || root.CCCPortal;
    wire();
    route = "clients";
    if (!V) V = blank();
    if (P.state.editClientChat && !isClient()) {
      openForm(P.state.editClientChat);
      P.state.editClientChat = "";
    }
    if (V.fresh) {
      V.fresh = false;
      root.setTimeout(function () { if (V && !V.busy) { load(); if (V.pick) loadChats(); } }, 0);
    }
    var office = !isClient(), body;
    if (V.form) body = formScreen();
    else if (office && V.pick ? V.data : office ? V.list && !V.finding : V.data) body = !office ? clientScreen() : V.pick ? officeScreen() : listScreen();
    else {
      body = [el("div", { class: "page-head" }, [office ? V.pick ? back(t("cl_all"), function () { pickClient(""); }) : P.backButton("home") : null,
        el("h1", { text: office ? t("cl_title") : t("app_name") })]),
        V.err ? el("div", { class: "load-error" }, [P.msgBox("error", "alert", t(V.err)), P.retry(function () { V.err = null; redraw(); load(); })]) : P.loading(false)];
      if (!office) body.push(footer());
    }
    return el("div", { class: "cl" }, body);
  }

  root.CCCClients = {
    screen: screen,
    /* Leaving the screen stops the checks. Coming back asks again. */
    route: function (r) {
      var was = route;
      route = r;
      if (r === "clients") return;
      root.clearTimeout(timer);
      if (V && was === "clients") { V.fresh = true; V.form = null; V.said = ""; }
    },
    /* Sign out: everything goes. */
    reset: function () {
      root.clearTimeout(timer);
      V = null;
    },
    link: link,
    stateOf: stateOf,
    debug: function () { return V && { pick: V.pick, live: live(), form: !!V.form, timer: !!timer }; }
  };
})(window);
