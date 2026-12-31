/* CCC Team Portal People, lazily loaded with people_i18n.js and people.css, and with the pay bundle, whose
 * statement cards and PDF it borrows. Owner only (Cristy, December 31, 2026).
 *
 * Everybody on the team, with what payroll needs: how to reach them, where they live, who to call in an
 * emergency, their Zelle contact, and each pay statement the way that person sees it.
 *
 * The backend decides who may open this, on every call: the home tile and the route are only drawn for the
 * owner, but nothing here trusts that. Everything is drawn as text. Nothing a person's page shows is kept
 * on the phone: it lives in memory, and it is dropped on leaving the page, on sign out and on a new person.
 */
(function (root) {
  "use strict";

  var doc = root.document, P = null, V = null, route = "", wired = false;
  var ZELLE_MAX = 120;

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }

  function blank() {
    return {
      list: null, err: "", stale: false, busy: false, fresh: true,
      q: "", region: "", left: false,
      view: "list",          // list, person or statement
      id: "", seq: 0,        // the person who is open, and a count so a late answer for somebody else is dropped
      one: null, oneErr: "", // what the backend said about that person
      period: 0,             // which of their statements is open
      z: null,               // { text, busy, msg } while the Zelle field is on screen
      note: ""               // a line under the statement when the PDF could not be made
    };
  }

  /* ---- words ---- */

  function locale() { return P.state.lang === "es" ? "es-US" : "en-US"; }
  function dateWords(iso) {
    var d = new Date(str(iso));
    if (!iso || isNaN(d.getTime())) return "";
    try { return d.toLocaleDateString(locale(), { year: "numeric", month: "short", day: "numeric" }); }
    catch (e) { return str(iso).slice(0, 10); }
  }
  function money(cents) {
    if (typeof cents !== "number") return "";
    try { return (cents / 100).toLocaleString(locale(), { style: "currency", currency: "USD" }); }
    catch (e) { return (cents < 0 ? "-$" : "$") + (Math.abs(cents) / 100).toFixed(2); }
  }
  function fold(s) {
    s = str(s).toLowerCase();
    try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) { /* an old phone: search by the plain letters */ }
    return s.replace(/\s+/g, " ").trim();
  }
  function initials(name) {
    var parts = str(name).trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || "").charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : "")).toUpperCase() || "?";
  }
  /* One of six soft colours, always the same one for the same person. */
  function tone(id) {
    var n = 0;
    for (var i = 0; i < str(id).length; i++) n = (n * 31 + str(id).charCodeAt(i)) % 997;
    return "pp-av pp-av-" + (n % 6);
  }
  /* A phone number the form kept as bare digits reads better in groups. Anything else is shown as it is. */
  function phoneWords(v) {
    v = str(v).trim();
    var d = v.replace(/^\+?1(?=\d{10}$)/, "");
    return /^\d{10}$/.test(d) ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) : v;
  }
  var ROLES = ["owner", "office", "supervisor", "cleaner"];
  function roleWords(role) { return t("pp_role_" + (ROLES.indexOf(role) !== -1 ? role : "cleaner")); }
  function typeWords(type) { return type === "w2" ? t("pp_w2") : type === "1099" ? t("pp_1099") : ""; }

  /* ---- the backend ---- */

  function call(action, fields, done) {
    var was = V, token = P.state.token, body = { token: token };
    for (var k in fields) if (Object.prototype.hasOwnProperty.call(fields, k)) body[k] = fields[k];
    P.api(action, body).then(function (res) {
      if (V !== was || token !== P.state.token) return;
      var e = (res && res.error) || {};
      if (e.code === "AUTH_INVALID" || e.code === "AUTH_EXPIRED") return P.signOut("signin_again");
      done(res || {}, e);
    });
  }
  /* A refusal that will not change by trying again: the words for it, or "". */
  function closedKey(e) {
    if (e.code === "FORBIDDEN") return e.reason === "PHONE_NOT_TRUSTED" ? "pp_err_phone" : e.reason === "PAY_OFF" ? "pp_err_off" : "pp_err_closed";
    if (e.code === "BAD_REQUEST") return "pp_err_soon";
    return "";
  }
  /* Closed: everything that was on screen is dropped at once. */
  function close(key) {
    var keep = { err: key };
    V = blank();
    V.fresh = false;
    V.err = keep.err;
    V.closed = true;
  }
  function draw() { if (route === "people") P.render(); }

  function load() {
    if (!V || V.busy) return;
    V.busy = true;
    call("people_list", {}, function (res, e) {
      V.busy = false;
      if (res.ok === true) {
        V.list = arr(res.people).filter(function (p) { return p && typeof p.id === "string" && p.id; });
        V.err = ""; V.stale = false;
      }
      else if (closedKey(e)) close(closedKey(e));
      else if (V.list) V.stale = true;
      else V.err = e.code === "NETWORK" ? "error_network" : "error_server";
      draw();
    });
  }

  function loadOne() {
    if (!V || !V.id) return;
    var seq = V.seq, id = V.id;
    call("people_person", { person_id: id }, function (res, e) {
      if (V.seq !== seq) return;
      if (res.ok === true && res.person && res.person.id === id) {
        V.one = { person: res.person, details: res.details || {}, zelle: res.zelle || {}, periods: arr(res.periods) };
        V.oneErr = "";
        V.z = { text: str(V.one.zelle.value), busy: false, msg: null };
        if (V.period >= V.one.periods.length) V.period = 0;
      }
      else if (closedKey(e)) close(closedKey(e));
      else V.oneErr = e.reason === "NOT_FOUND" ? "pp_err_gone" : e.code === "NETWORK" ? "error_network" : "error_server";
      draw();
    });
  }

  function saveZelle() {
    var z = V && V.z, id = V && V.id, seq = V && V.seq;
    if (!z || z.busy || !V.one) return;
    var value = z.text.replace(/\s+/g, " ").trim();
    if (value.length > ZELLE_MAX) { z.msg = { key: "pp_zelle_bad", kind: "error" }; return draw(); }
    z.busy = true; z.msg = null;
    draw();
    call("people_zelle_set", { person_id: id, zelle: value }, function (res, e) {
      if (V.seq !== seq || V.z !== z) return;
      z.busy = false;
      if (res.ok === true && res.zelle) {
        V.one.zelle = { value: str(res.zelle.value), updated_at: str(res.zelle.updated_at) };
        z.text = V.one.zelle.value;
        z.msg = { key: z.text ? "pp_zelle_saved" : "pp_zelle_cleared", vars: { date: dateWords(V.one.zelle.updated_at) }, kind: "ok" };
        arr(V.list).forEach(function (p) { if (p.id === id) p.has_zelle = !!z.text; });
      }
      else if (closedKey(e) && e.code === "FORBIDDEN") close(closedKey(e));
      else z.msg = { key: e.reason === "ZELLE" ? "pp_zelle_bad" : "pp_zelle_err", kind: "error" };
      draw();
    });
  }

  /* ---- moving between the three views ---- */

  function depth() { return !V ? 0 : V.view === "statement" ? 2 : V.view === "person" ? 1 : 0; }
  function pushEntry() {
    try {
      var st = root.history.state;
      root.history.pushState({ cccIdx: ((st && st.cccIdx) || 0) + 1, pp: depth() }, "", root.location.href);
    } catch (e) { /* no history here: the buttons on the page still go back */ }
  }
  function redraw() {
    P.render();
    root.setTimeout(function () {
      var n = doc.getElementById("pp-h");
      root.scrollTo(0, 0);
      if (n && n.focus) n.focus();
    }, 0);
  }
  function stepBack(to) {
    while (depth() > to) {
      if (V.view === "statement") { V.view = "person"; V.note = ""; }
      else { V.view = "list"; V.id = ""; V.seq++; V.one = null; V.oneErr = ""; V.z = null; V.period = 0; }   // the person's page is dropped
    }
  }
  function shut() {
    var st = root.history.state, d = depth();
    if (d > 0 && st && st.pp === d) { root.history.back(); return; }
    stepBack(d - 1);
    redraw();
  }
  function openPerson(id) {
    V.view = "person"; V.id = id; V.seq++; V.one = null; V.oneErr = ""; V.z = null; V.period = 0; V.note = "";
    pushEntry();
    loadOne();
    redraw();
  }
  function openStatement(i) {
    V.view = "statement"; V.period = i; V.note = "";
    pushEntry();
    redraw();
  }
  function wire() {
    if (wired) return;
    wired = true;
    root.addEventListener("popstate", function () {
      if (route !== "people" || !V) return;
      var st = root.history.state, to = (st && st.pp) || 0;
      if (depth() <= to) return;
      stepBack(to);
      P.render();
      root.setTimeout(function () { root.scrollTo(0, 0); }, 0);
    });
  }

  /* ---- small parts ---- */

  function backBtn(label) {
    return el("button", { type: "button", class: "back-btn", on: { click: shut } }, [P.icon("chevronLeft"), el("span", { text: label })]);
  }
  function head(title, sub, back) {
    return el("div", { class: "page-head" }, [
      back || P.backButton("home"),
      el("h1", { id: "pp-h", tabindex: "-1", text: title }),
      sub ? el("p", { class: "page-sub", text: sub }) : null
    ]);
  }
  function tag(text, kind, iconName) {
    return el("span", { class: "pp-tag" + (kind ? " pp-tag-" + kind : "") }, [iconName ? P.icon(iconName) : null, el("span", { text: text })]);
  }
  function canCopy() { var n = root.navigator; return !!(n && n.clipboard && n.clipboard.writeText); }
  function copyBtn(value, what) {
    if (!value || !canCopy()) return null;
    var label = el("span", { text: t("pp_copy") });
    var btn = el("button", { type: "button", class: "pp-copy", "aria-label": t("pp_copy_what", { what: what }), on: { click: function () {
      root.navigator.clipboard.writeText(value).then(function () {
        label.textContent = t("pp_copied");
        btn.classList.add("pp-copied");
        root.setTimeout(function () { label.textContent = t("pp_copy"); btn.classList.remove("pp-copied"); }, 2000);
      }, function () { /* the phone said no: the words are still on the screen to read */ });
    } } }, [label]);
    return btn;
  }
  /* One fact: its name, the value as text, and a way to copy it. A missing one says so. */
  function fact(labelKey, value, opts) {
    value = str(value); opts = opts || {};
    var digits = value.replace(/[^0-9+]/g, "");
    if (opts.call) value = phoneWords(value);
    return el("div", { class: "pp-fact" }, [
      el("dt", { text: t(labelKey) }),
      el("dd", { class: value ? null : "pp-unknown" }, [
        el("span", { class: "pp-val", text: value || t("pp_unknown") }),
        value ? el("span", { class: "pp-acts" }, [
          opts.call && digits.length >= 7 ? el("a", { class: "pp-copy", href: "tel:" + digits }, [el("span", { text: t("pp_call") })]) : null,
          copyBtn(value, t(labelKey))
        ]) : null
      ])
    ]);
  }

  /* ---- the list ---- */

  function regions() {
    var seen = {}, out = [];
    arr(V.list).forEach(function (p) { var r = str(p.region); if (r && !seen[r]) { seen[r] = 1; out.push(r); } });
    return out.sort(function (a, b) { return a.localeCompare(b); });
  }
  function matches(p) {
    if (V.region && (V.region === "\u0000" ? str(p.region) !== "" : str(p.region) !== V.region)) return false;
    var q = fold(V.q);
    return !q || fold(p.name).indexOf(q) !== -1;
  }
  function row(p) {
    var bits = [roleWords(p.role)];
    if (p.region) bits.push(str(p.region));
    var type = typeWords(p.worker_type);
    return el("li", null, el("button", { type: "button", class: "pp-row" + (p.active ? "" : " pp-row-left"), "aria-label": t("pp_open", { name: str(p.name) }),
      on: { click: function () { openPerson(p.id); } } }, [
      el("span", { class: tone(p.id), "aria-hidden": "true", text: initials(p.name) }),
      el("span", { class: "pp-row-main" }, [
        el("strong", { class: "pp-row-name", text: str(p.name) }),
        el("span", { class: "pp-row-sub", text: bits.join(" \u00b7 ") }),
        el("span", { class: "pp-tags" }, [
          type ? tag(type, p.worker_type === "w2" ? "w2" : "c") : null,
          p.has_zelle ? tag(t("pp_tag_zelle"), "ok", "check") : null,
          p.active ? null : tag(t("pp_tag_left"), "left")
        ])
      ]),
      el("span", { class: "pp-row-end", "aria-hidden": "true" }, P.icon("chevronRight"))
    ]));
  }
  /* The rows under the search box. Drawn on their own, so typing a name does not lose the keyboard. */
  function fillList(box) {
    while (box.firstChild) box.removeChild(box.firstChild);
    var hits = arr(V.list).filter(matches);
    var on = hits.filter(function (p) { return p.active; }), left = hits.filter(function (p) { return !p.active; });
    box.appendChild(el("p", { class: "pp-count", role: "status", text: on.length === 1 ? t("pp_count_one") : t("pp_count", { n: on.length }) }));
    if (on.length) box.appendChild(el("ul", { class: "pp-list" }, on.map(row)));
    else if (!left.length || !V.left) box.appendChild(el("p", { class: "pp-empty", text: t("pp_none") }));
    if (left.length) {
      box.appendChild(el("button", { type: "button", class: "btn btn-secondary pp-leftbtn", "aria-expanded": V.left ? "true" : "false",
        on: { click: function () { V.left = !V.left; fillList(box); } } },
        [el("span", { text: V.left ? t("pp_left_hide") : left.length === 1 ? t("pp_left_show_one") : t("pp_left_show", { n: left.length }) })]));
      if (V.left) {
        box.appendChild(el("h2", { class: "pp-h2", text: t("pp_left_head") }));
        box.appendChild(el("ul", { class: "pp-list" }, left.map(row)));
      }
    }
  }
  function stat(n, labelKey, kind) {
    return el("div", { class: "pp-stat pp-stat-" + kind }, [el("strong", { text: String(n) }), el("span", { text: t(labelKey) })]);
  }
  function listView() {
    var on = V.list.filter(function (p) { return p.active; });
    var box = el("div", { id: "pp-list", class: "pp-listbox" });
    fillList(box);
    var redo = function () { fillList(box); };
    var search = el("input", { id: "pp-q", class: "pp-input", type: "search", autocomplete: "off", autocapitalize: "off", spellcheck: "false",
      enterkeyhint: "search", on: { input: function (e) { V.q = e.target.value; redo(); } } });
    search.value = V.q;
    var opts = [["", t("pp_region_all")]].concat(regions().map(function (r) { return [r, r]; }));
    if (V.list.some(function (p) { return !p.region; })) opts.push(["\u0000", t("pp_region_none")]);
    return [
      head(t("tile_pp_title"), t("pp_sub")),
      V.stale ? P.msgBox("wait", "alert", t("pp_stale")) : null,
      el("div", { class: "pp-stats" }, [
        stat(on.length, "pp_stat_active", "a"),
        stat(on.filter(function (p) { return p.has_zelle; }).length, "pp_stat_zelle", "b"),
        stat(on.filter(function (p) { return !p.has_details; }).length, "pp_stat_missing", "c")
      ]),
      el("p", { class: "pp-private" }, [P.icon("lock"), el("span", { text: t("pp_private") })]),
      el("div", { class: "pp-find" }, [
        el("label", { class: "pp-field" }, [el("span", { text: t("pp_search") }), search]),
        el("label", { class: "pp-field" }, [el("span", { text: t("pp_region") }),
          el("select", { class: "pp-input", on: { change: function (e) { V.region = e.target.value === "none" ? "\u0000" : e.target.value; redo(); } } }, opts.map(function (o) {
            var n = el("option", { value: o[0] === "\u0000" ? "none" : o[0], text: o[1] });
            n.selected = o[0] === V.region;
            return n;
          }))])
      ]),
      box,
      el("button", { type: "button", class: "btn btn-secondary pp-refresh", on: { click: load } }, [P.icon("refresh"), el("span", { text: t("pp_refresh") })])
    ];
  }

  /* ---- one person ---- */

  function zelleCard() {
    var z = V.z, saved = V.one.zelle || {};
    var input = el("input", { id: "pp-zelle", class: "pp-input", type: "text", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false",
      maxlength: String(ZELLE_MAX), "aria-describedby": "pp-zelle-help",
      on: { input: function (e) { z.text = e.target.value; }, keydown: function (e) { if (e.key === "Enter") { e.preventDefault(); saveZelle(); } } } });
    input.value = z.text;
    if (z.busy) input.disabled = true;
    var save = el("button", { type: "button", class: "btn btn-primary pp-save", on: { click: saveZelle } }, [el("span", { text: t(z.busy ? "pp_zelle_saving" : "pp_zelle_save") })]);
    if (z.busy) save.disabled = true;
    return el("section", { class: "pp-card pp-zelle" }, [
      el("h2", { class: "pp-h2", text: t("pp_h_zelle") }),
      saved.value
        ? el("div", { class: "pp-zelle-now" }, [P.icon("check"), el("span", { class: "pp-val", text: str(saved.value) }), copyBtn(str(saved.value), t("pp_h_zelle"))])
        : el("p", { class: "pp-unknown", text: t("pp_zelle_none") }),
      el("label", { class: "pp-field", "for": "pp-zelle" }, [el("span", { text: t("pp_zelle_label") })]),
      el("div", { class: "pp-zelle-row" }, [input, save]),
      el("p", { id: "pp-zelle-help", class: "pp-help", text: t("pp_zelle_help") }),
      z.msg ? el("p", { class: "pp-msg pp-msg-" + z.msg.kind, role: z.msg.kind === "error" ? "alert" : "status", text: t(z.msg.key, z.msg.vars) }) : null,
      !z.msg && saved.value && saved.updated_at ? el("p", { class: "pp-help", text: t("pp_zelle_saved", { date: dateWords(saved.updated_at) }) }) : null
    ]);
  }
  function periodRow(p, i) {
    var words = root.CCCPay.periodWords(p), n = arr(p.lines).length;
    return el("li", null, el("button", { type: "button", class: "pp-pay", "aria-label": t("pp_pay_open", { period: words }), on: { click: function () { openStatement(i); } } }, [
      el("span", { class: "pp-pay-main" }, [
        el("strong", { text: words }),
        el("span", { class: "pp-row-sub", text: n === 1 ? t("pp_lines_one") : t("pp_lines", { n: n }) }),
        el("span", { class: "pp-tags" }, [p.paid ? tag(t("pp_paid"), "ok", "check") : tag(t("pp_unpaid"), "left")])
      ]),
      el("span", { class: "pp-pay-total", text: money(p.total_cents) }),
      el("span", { class: "pp-row-end", "aria-hidden": "true" }, P.icon("chevronRight"))
    ]));
  }
  function personCard(p) {
    var type = typeWords(p.worker_type);
    return el("section", { class: "pp-hero" }, [
      el("span", { class: tone(p.id) + " pp-av-big", "aria-hidden": "true", text: initials(p.name) }),
      el("div", { class: "pp-hero-main" }, [
        el("h1", { id: "pp-h", tabindex: "-1", text: str(p.name) }),
        el("p", { class: "pp-hero-sub", text: [roleWords(p.role), str(p.region)].filter(Boolean).join(" \u00b7 ") }),
        el("p", { class: "pp-hero-sub", text: p.supervisor ? t("pp_sup") + ": " + str(p.supervisor) : t("pp_sup_none") }),
        el("p", { class: "pp-tags" }, [
          tag(type || t("pp_type_none"), p.worker_type === "w2" ? "w2" : p.worker_type === "1099" ? "c" : "left"),
          p.active ? tag(t("pp_tag_active"), "ok", "check") : tag(t("pp_tag_left"), "left")
        ])
      ])
    ]);
  }
  function personView() {
    var known = arr(V.list).filter(function (p) { return p.id === V.id; })[0];
    if (!V.one) {
      return [
        head(known ? str(known.name) : t("tile_pp_title"), null, backBtn(t("pp_back_list"))),
        V.oneErr ? el("div", { class: "load-error" }, [P.msgBox("error", "alert", t(V.oneErr)),
          V.oneErr === "pp_err_gone" ? null : P.retry(function () { V.oneErr = ""; P.render(); loadOne(); })]) : P.loading(false)
      ];
    }
    var one = V.one, p = one.person, d = one.details;
    var has = ["phone", "email", "address", "emergency_name", "emergency_phone"].some(function (k) { return !!str(d[k]); });
    return [
      el("div", { class: "page-head" }, [backBtn(t("pp_back_list"))]),
      personCard(p),
      el("section", { class: "pp-card" }, [
        el("h2", { class: "pp-h2", text: t("pp_h_contact") }),
        el("dl", { class: "pp-facts" }, [fact("pp_phone", d.phone, { call: true }), fact("pp_email", d.email), fact("pp_address", d.address)]),
        el("h2", { class: "pp-h2 pp-h2-next", text: t("pp_h_emergency") }),
        el("dl", { class: "pp-facts" }, [fact("pp_em_name", d.emergency_name), fact("pp_em_phone", d.emergency_phone, { call: true })]),
        el("p", { class: "pp-help", text: has && d.updated_at ? t("pp_details_from", { date: dateWords(d.updated_at) }) : has ? "" : t("pp_details_none") })
      ]),
      zelleCard(),
      el("section", { class: "pp-card" }, [
        el("h2", { class: "pp-h2", text: t("pp_h_pay") }),
        one.periods.length ? el("p", { class: "pp-help", text: t("pp_pay_sub") }) : el("p", { class: "pp-unknown", text: t("pp_pay_none") }),
        one.periods.length ? el("ul", { class: "pp-list" }, one.periods.map(periodRow)) : null
      ])
    ];
  }

  /* ---- one statement, the way that person sees it ---- */

  function statementView() {
    var one = V.one, name = str(one.person.name), periods = one.periods, p = periods[V.period] || periods[0];
    var out = [head(t("pp_stmt_title"), t("pp_stmt_as", { name: name }), backBtn(t("pp_back_person", { name: str(one.person.first_name) || name })))];
    if (periods.length > 1) {
      out.push(el("div", { class: "ps-periods", role: "group", "aria-label": t("pp_h_pay") }, periods.map(function (q, i) {
        return el("button", { type: "button", class: "ps-chip", "aria-pressed": q === p ? "true" : "false",
          on: { click: function () { V.period = i; V.note = ""; P.render(); } } }, root.CCCPay.periodWords(q));
      })));
    }
    if (V.note) out.push(el("div", { role: "alert" }, P.msgBox("error", "alert", t(V.note))));
    // The same summary, cards and PDF that person gets on My pay, drawn by the pay screen's own code.
    root.CCCPay.peek(name, p, function () { V.note = "ps_pdf_err"; draw(); }).forEach(function (n) { if (n) out.push(n); });
    return out;
  }

  function body() {
    if (!V.list) {
      return [head(t("tile_pp_title"), t("pp_sub")),
        V.err ? el("div", { class: "load-error" }, [P.msgBox("error", V.closed ? "lock" : "alert", t(V.err)),
          V.closed ? null : P.retry(function () { V.err = ""; P.render(); load(); })]) : P.loading(false)];
    }
    if (V.view === "statement" && V.one && V.one.periods.length) return statementView();
    if (V.view !== "list") return personView();
    return listView();
  }

  root.CCCPeople = {
    screen: function () {
      P = P || root.CCCPortal;
      route = "people";
      wire();
      if (!V) V = blank();
      if (V.fresh) { V.fresh = false; root.setTimeout(load, 0); }
      var page = el("div", { class: "pp pay pp-" + V.view });
      body().forEach(function (n) { if (n) page.appendChild(n); });
      return page;
    },
    /* Leaving the page drops everything it was showing. Coming back asks the backend again. */
    route: function (r) {
      if (r !== "people" && route === "people") V = null;
      route = r;
    },
    /* The tests read this: where the screen is, never what it shows. */
    debug: function () {
      return V ? { view: V.view, people: V.list ? V.list.length : null, open: !!V.one, err: V.err || V.oneErr || "", closed: V.closed === true } : null;
    },
    /* Sign out, or a new person on this phone. */
    reset: function () { V = null; }
  };
})(window);
