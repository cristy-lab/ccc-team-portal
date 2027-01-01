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
    return { data: null, region: "", who: "", err: "", stale: false, busy: false, fresh: true, seq: 0, block: null, done: "" };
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
    var why = blockedWhy(x), status = why ? "blocked" : STATUS.test(x.status) ? late(x) ? "late" : x.status : "scheduled", url = link(x.breezeway_url), time = clock(x.scheduled_time);
    var mine = !why && x.can_block === true && V && V.data && str(V.data.block_thread) && str(x.inspection_id);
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
      clean(x),
      why ? el("p", { class: "in-bl-note" }, [P.icon("check"), el("span", { text: t("in_bl_note_" + why) })]) : null,
      url ? el("a", { class: "btn btn-primary in-link", href: url, target: "_blank", rel: "noopener noreferrer" },
        [el("span", { text: t("in_open") }), el("span", { class: "sr-only", text: ", " + about + " " + t("opens_new_tab") }), P.icon("external")])
        : el("p", { class: "in-none", text: t("in_no_link") }),
      !mine ? null : V.block && V.block.id === mine ? blockForm()
        : el("button", { type: "button", class: "btn btn-secondary in-bl-open", "data-k": "bl-open-" + mine, on: { click: function () { blockOpen(x); } } }, [el("span", { text: t("in_bl_open") })])
    ]);
  }

  /* ---- Could not get in (Cristy, December 31, 2026) ----
     A guest or the owner is in the home: the supervisor sends a picture to the leaders chat, and the
     inspection does not count against them. The picture goes through the one photo pipeline of Messages
     and messages_send; inspection_blocked then records it. The backend checks the picture again, and
     decides who gets the button (can_block) and where the picture goes (block_thread). */
  var REASON = /^(guest|owner)$/;
  /* "guest" or "owner" for an inspection reported as blocked and not completed since, else "". */
  function blockedWhy(x) {
    var b = x && x.blocked;
    if (!b || typeof b !== "object" || x.status === "completed") return "";
    return REASON.test(str(b.reason)) ? b.reason : "guest";
  }
  function blockOpen(x) {
    V.done = "";
    V.block = { id: str(x.inspection_id), home: [str(x.property_name), str(x.unit)].filter(Boolean).join(", "), reason: "guest", photo: null, busy: false, err: "", msgId: P.randomId(), seq: 0 };
    redraw();
  }
  function blockPicked(e) {
    var b = V.block, was = V, file = e.target.files && e.target.files[0], over = false;
    if (!b || !file || b.busy) return;
    b.busy = true; b.err = "";
    redraw();
    function done(pair) {
      if (over) return;
      over = true;
      if (V !== was || V.block !== b) return;
      b.busy = false;
      // A new picture is a new message, so it gets a new id.
      if (pair && pair.full && pair.thumb) { b.photo = pair; b.seq = 0; b.msgId = P.randomId(); } else b.err = "in_bl_err_photo";
      redraw();
    }
    function run() {
      var M = root.CCCMsg;
      if (!M || !M.preparePhoto) return done(null);
      M.preparePhoto(file).then(done, function () { done(null); });
    }
    // The Messages bundle may never arrive on a bad signal: say so instead of waiting for ever.
    root.setTimeout(function () { done(null); }, 30000);
    if (root.CCCMsg) run(); else P.withMessages(run);
  }
  /* Two steps, each safe to try again: the picture keeps its client_msg_id, and a second report of the
     same inspection only answers already. */
  function blockSend() {
    var b = V.block, was = V, token = P.state.token, thread = V.data ? str(V.data.block_thread) : "";
    if (!b || b.busy || !b.photo || !thread) return;
    b.busy = true; b.err = "";
    redraw();
    function gone(res) {
      var code = (res && res.error && res.error.code) || "";
      if (V !== was || V.block !== b || token !== P.state.token) return "stop";
      if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") { P.signOut("signin_again"); return "stop"; }
      return code;
    }
    function fail(key) { b.busy = false; b.err = key; redraw(); }
    function record() {
      P.api("inspection_blocked", { token: token, inspection_id: b.id, reason: b.reason, msg_seq: b.seq }).then(function (res) {
        var code = gone(res);
        if (code === "stop") return;
        if (!res || !res.ok) return fail(code === "NETWORK" ? "error_network" : "in_bl_err_save");
        arr(V.data && V.data.inspections).forEach(function (x) {
          if (str(x.inspection_id) === b.id) { x.blocked = { reason: b.reason }; x.can_block = false; }
        });
        V.block = null;
        V.done = "in_bl_done";
        redraw();
        load();
      });
    }
    if (b.seq) return record();
    P.api("messages_send", { token: token, thread_id: thread, text: t("in_bl_msg_" + b.reason, { home: b.home }), lang: lang(), client_msg_id: b.msgId,
      photo: { full: b.photo.full, thumb: b.photo.thumb } }).then(function (res) {
      var code = gone(res);
      if (code === "stop") return;
      var seq = res && res.ok && res.message ? res.message.seq : null;
      if (typeof seq !== "number") return fail(code === "NETWORK" ? "error_network" : code === "FORBIDDEN" ? "in_bl_err_chat" : "in_bl_err_send");
      b.seq = seq;
      record();
    });
  }
  function blockForm() {
    var b = V.block, file = el("input", { type: "file", accept: "image/*", hidden: true, tabindex: "-1", on: { change: blockPicked } });
    function pick(r) {
      return el("button", { type: "button", class: "in-bl-choice" + (b.reason === r ? " is-on" : ""), "aria-pressed": b.reason === r ? "true" : "false", disabled: b.busy || !!b.seq,
        "data-k": "bl-" + r, on: { click: function () { b.reason = r; redraw(); } } }, [el("span", { text: t("in_bl_r_" + r) })]);
    }
    return el("div", { class: "in-bl" }, [
      el("h4", { class: "in-bl-title", text: t("in_bl_title") }),
      el("p", { class: "in-bl-help", text: t("in_bl_help") }),
      el("div", { class: "in-bl-choices", role: "group", "aria-label": t("in_bl_why") }, [pick("guest"), pick("owner")]),
      file,
      el("button", { type: "button", class: "btn btn-secondary in-bl-pic", disabled: b.busy || !!b.seq, "data-k": "bl-pic", on: { click: function () { file.click(); } } },
        [el("span", { text: t(b.photo ? "in_bl_pic_again" : "in_bl_pic") })]),
      b.photo ? el("img", { class: "in-bl-thumb", src: "data:image/jpeg;base64," + b.photo.thumb, alt: t("in_bl_pic_alt") }) : null,
      b.busy ? el("p", { class: "in-bl-wait", role: "status", text: t(b.photo ? "in_bl_sending" : "in_bl_reading") }) : null,
      b.err ? P.msgBox("error", "alert", t(b.err)) : null,
      el("div", { class: "in-bl-actions" }, [
        el("button", { type: "button", class: "btn btn-primary", disabled: b.busy || !b.photo, "data-k": "bl-send", on: { click: blockSend } }, [el("span", { text: t("in_bl_send") })]),
        el("button", { type: "button", class: "btn btn-secondary", disabled: b.busy, "data-k": "bl-cancel", on: { click: function () { V.block = null; redraw(); } } }, [el("span", { text: t("in_bl_cancel") })])
      ])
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

  /* ---- The clean at the home (Cristy, December 30, 2026) ---- */

  var CLEAN = /^(not_started|in_progress|finished|no_clean|unknown)$/;
  function whole(v, max) { return typeof v === "number" && isFinite(v) && v >= 0 && v <= max ? Math.floor(v) : null; }
  /* 45 min, 1 h, 1 h 15 min. */
  function span(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return h && m ? t("in_cl_hm", { h: h, m: m }) : h ? t("in_cl_h", { h: h }) : t("in_cl_m", { m: m });
  }
  /* A time on the clock of the home (zone given) or of this phone. */
  function hour(iso, zone) {
    var d = new Date(str(iso)), o = { hour: "numeric", minute: "2-digit" };
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(str(iso)) || isNaN(d.getTime())) return "";
    if (zone) o.timeZone = zone;
    return d.toLocaleTimeString(I.locales[lang()], o);
  }
  /* What the card says about the clean, as plain words: { state, main, note, pct, checked }, or null.
     Breezeway has no percent of its own: the backend estimates it by time, so the words say "about". */
  function cleanWords(x) {
    var c = x && x.clean;
    if (!c || typeof c !== "object" || x.day !== "today" || x.status === "completed" || !CLEAN.test(str(c.state))) return null;
    var pct = whole(c.percent, 95), min = whole(c.minutes, 6000), zone = ZONES[str(x.region).toLowerCase()] || "America/New_York";
    var out = { state: c.state, main: "", note: "", pct: null, checked: hour(c.checked_at, "") };
    if (c.state === "in_progress") {
      out.pct = pct;
      out.main = pct !== null ? t("in_cl_pct", { n: pct }) : min !== null ? t("in_cl_going_t", { t: span(min) }) : t("in_cl_going");
      out.note = pct !== null ? (min !== null ? t("in_cl_started", { t: span(min) }) + " " : "") + t("in_cl_estimate") : "";
    } else if (c.state === "finished") {
      var when = hour(c.finished_at, zone);
      out.pct = 100;
      out.main = when ? t("in_cl_done_t", { t: when }) : t("in_cl_done");
      out.note = t("in_cl_go");
    } else if (c.state === "not_started") {
      out.pct = 0;
      out.main = t("in_cl_not_started");
    } else {
      out.main = t(c.state === "no_clean" ? "in_cl_none" : "in_cl_unknown");
    }
    return out;
  }
  function clean(x) {
    var w = cleanWords(x), fill;
    if (!w) return null;
    if (w.pct !== null) { fill = el("span", null); fill.style.width = w.pct + "%"; }
    return el("div", { class: "in-cl is-" + w.state }, [
      el("div", { class: "in-cl-top" }, [el("span", { class: "in-cl-label", text: t("in_cl_label") }), el("strong", { class: "in-cl-main", text: w.main })]),
      fill ? el("div", { class: "in-cl-bar", role: "progressbar", "aria-label": t("in_cl_label"), "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(w.pct), "aria-valuetext": w.main }, [fill]) : null,
      w.note ? el("p", { class: "in-cl-note", text: w.note }) : null,
      w.checked ? el("p", { class: "in-cl-when", text: t("in_cl_checked", { t: w.checked }) }) : null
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
    if (x.status === "completed" || x.status === "in_progress" || (x.blocked && typeof x.blocked === "object")) return false;
    var end = due(x), own = str(x.scheduled_time);
    return there(x.region) > str(x.date) + " " + (own > end ? own : end);
  }

  function tally(list) {
    var n = { all: list.length, done: 0, going: 0, late: 0, blocked: 0 };
    list.forEach(function (x) { if (x.status === "completed") n.done++; else if (blockedWhy(x)) n.blocked++; else if (x.status === "in_progress") n.going++; else if (late(x)) n.late++; });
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
    var n = tally(list), left = n.all - n.done - n.going - n.late - n.blocked, people = {};
    if (all) list.forEach(function (x) { var k = "p:" + str(x.supervisor_id); (people[k] = people[k] || { name: str(x.supervisor_name) || t("in_unassigned"), list: [] }).list.push(x); });
    var rows = Object.keys(people).map(function (k) { return { name: people[k].name, n: tally(people[k].list) }; });
    rows.sort(function (a, b) { return b.n.late - a.n.late || (b.n.all - b.n.done) - (a.n.all - a.n.done) || a.name.localeCompare(b.name); });
    return el("section", { class: "in-pg" }, [
      el("div", { class: "in-pg-top" }, [el("h2", { class: "in-h2", text: t("in_pg_title") }), el("strong", { class: "in-pg-pct", text: (n.all - n.blocked ? Math.floor(n.done * 100 / (n.all - n.blocked)) : 100) + "%" })]),
      el("p", { class: "in-pg-all", text: t(n.all === 1 ? "in_pg_all_1" : all ? "in_pg_all" : "in_pg_mine", { n: n.all }) }),
      bar(n, t("in_pg_title")),
      el("ul", { class: "in-pg-key" }, [["done", n.done, "in_pg_done"], ["going", n.going, "in_pg_going"], ["left", left, "in_pg_left"], ["late", n.late, "in_pg_late"]].concat(n.blocked ? [["blocked", n.blocked, "in_pg_blocked"]] : []).map(function (k) {
        return el("li", { class: k[0] === "late" && k[1] ? "is-late" : null }, [el("span", { class: "in-dot is-" + k[0], "aria-hidden": "true" }), el("span", { text: t(k[2], { n: k[1] }) })]); })),
      n.late ? el("p", { class: "in-pg-warn", role: "alert" }, [P.icon("alert"), el("span", { text: t(all ? "in_late_all" : n.late === 1 ? "in_late_1" : "in_late", { n: n.late }) })]) : null,
      rows.length > 1 ? el("ul", { class: "in-pg-who" }, rows.map(function (r) {
        return el("li", null, [el("div", { class: "in-pg-row" }, [el("span", { text: r.name }), el("strong", null, [t("in_pg_of", { a: r.n.done, b: r.n.all }), r.n.late ? el("span", { class: "in-late-n", text: t("in_pg_late", { n: r.n.late }) }) : null])]), bar(r.n, r.name)]); })) : null
    ]);
  }

  /* ---- Supervisor scorecard (Cristy, December 31, 2026) ----
     Each supervisor's share of inspections completed in Breezeway over the last days, the lowest first.
     Green is 90% and up, yellow 75% to 89%, red below 75%, and red says the supervisor is under review.
     The backend decides who is sent it; with no "scorecard" in the answer nothing is drawn. */
  var BAND = /^(green|yellow|red|none|away)$/;
  function scorecard(d) {
    var s = d && d.scorecard, people = s && typeof s === "object" ? arr(s.people) : [];
    if (!people.length) return null;
    return el("section", { class: "in-sc" }, [
      el("h2", { class: "in-h2", text: t("in_sc_title") }),
      el("p", { class: "in-sc-sub", text: t("in_sc_sub", { n: whole(s.days, 60) || 7 }) }),
      el("ul", { class: "in-sc-key" }, ["green", "yellow", "red"].map(function (k) {
        return el("li", null, [el("span", { class: "in-dot is-sc-" + k, "aria-hidden": "true" }), el("span", { text: t("in_sc_k_" + k) })]); })),
      el("ul", { class: "in-sc-list" }, people.map(function (p) {
        var away = p.band === "away", pct = away ? null : whole(p.percent, 100), band = away ? "away" : pct === null ? "none" : BAND.test(str(p.band)) ? p.band : "none";
        var done = whole(p.done, 9999) || 0, due = whole(p.due, 9999) || 0, un = whole(p.untracked, 9999) || 0, ex = whole(p.excused, 9999) || 0, name = str(p.name) || t("in_unassigned"), fill = el("span", null);
        fill.style.width = (pct === null ? 0 : pct) + "%";
        return el("li", { class: "in-sc-row is-" + band }, [
          el("div", { class: "in-sc-top" }, [el("span", { class: "in-sc-name", text: name }), el("strong", { class: "in-sc-pct", text: away ? t("in_sc_away") : pct === null ? t("in_sc_none") : pct + "%" })]),
          pct === null ? null : el("div", { class: "in-sc-bar", role: "progressbar", "aria-label": name, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct), "aria-valuetext": t("in_sc_of", { a: done, b: due }) }, [fill]),
          away ? el("p", { class: "in-sc-n", text: t("in_sc_away_note") })
            : el("p", { class: "in-sc-n", text: [pct === null ? "" : t("in_sc_of", { a: done, b: due }), un ? t("in_sc_untracked", { n: un }) : "", ex ? t("in_sc_excused", { n: ex }) : ""].filter(Boolean).join(" ") }),
          band === "red" ? el("strong", { class: "in-sc-review", text: t("in_sc_review") }) : null
        ]);
      }))
    ]);
  }

  function page(d) {
    var all = d.scope === "all", list = arr(d.inspections);
    function on(day) { return list.filter(function (x) { return x.day === day; }); }
    var body = list.length ? [section("today", d.today, on("today"), all), section("tomorrow", d.tomorrow, on("tomorrow"), all)]
      : [el("div", { class: "in-empty" }, [P.icon("check"), el("h2", { class: "in-h2", text: t(all ? "in_empty_all_title" : "in_empty_title") }),
        el("p", { text: t(all ? "in_empty_all" : "in_empty") })])];
    return [all ? filters(d) : null,
      V.stale ? P.msgBox("wait", "alert", t("in_stale")) : null, V.done ? P.msgBox("info", "check", t(V.done)) : null, progress(on("today"), all), scorecard(d)].concat(body, [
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
    // The clean is read again every 20 minutes, so a screen left open asks again every 5.
    root.setInterval(again, 300000);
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
    cleanWords: function (x) { P = P || root.CCCPortal; return cleanWords(x); },
    scorecard: function (d) { P = P || root.CCCPortal; return scorecard(d); },
    blockedWhy: blockedWhy,
    debug: function () { return V && { region: V.region, who: V.who, stale: V.stale }; }
  };
})(window);
