/* CCC Team Portal Messages (0.3.6, 0.3.7), lazily loaded with messages_i18n.js and messages.css. Contract:
 * docs/API.md 14 and 15. Text only via textContent, a photo or a picture only from a data:image/jpeg URL,
 * drawn again on a canvas (no location data). Nothing stored but the rules version. Polling only while on
 * screen, every fast_s seconds while a chat on screen is hot (0.3.7). Pictures in memory only, by key. */
(function (root) {
  "use strict";

  var doc = root.document, I = root.CCC_I18N, P = null, H = null;
  // 2: rule 5 changed. 3: the private line. AV: pictures kept in memory, AVB: keys per profile_photos call.
  var RULES_V = "3", JPEG = "data:image/jpeg;base64,", BATCH = 12, AV = 150, AVB = 24, KEY = /^[a-f0-9]{20}$/;
  // Idle time, then the wait: 15 s, 30 s after 2 minutes, 60 s after 5, paused after 15.
  var STEPS = [[900000, 0], [300000, 60000], [120000, 30000], [0, 15000]];
  // Tests run this clock by hand.
  var clock = {
    now: function () { return Date.now(); },
    set: function (fn, ms) { return root.setTimeout(fn, ms); },
    clear: function (id) { root.clearTimeout(id); }
  };
  // restoring: a focus the code puts back, not a tap. WA: reactions, receipts, typing and group admins
  // (messages_whatsapp.js, POP-177).
  var WA = null, GIF = null, BG = null, TAG = null, V = null, route = null, dlg = null, wired = false, popping = false, queued = null, restoring = false;

  /* All Messages holds, in memory only. */
  function blank() {
    return {
      view: "list", list: null, head: 0, fresh: true, busy: false, err: null, off: false, note: null,
      tid: "", hint: {}, th: null, msgs: [], older: "none", out: [], drafts: {}, photo: null,
      filter: { region: "", waiting: false, sup: false }, q: "", qRegion: "", orig: {}, menu: null, below: false,
      readTo: 0, readSent: 0, thumbs: {}, thumbKeys: [], fulls: {}, fullKeys: [], gone: {}, want: [], asking: null,
      poll: { timer: 0, busy: false, active: 0, fails: 0, paused: false, wait: 0 }, dom: null,
      // 0.3.7: when the chat on screen was last active, a thread to open from a notice, the pictures
      // (by key, in memory only), and the picture being made on the settings screen.
      hotAt: 0, pend: "", av: {}, avKeys: [], avGone: {}, avDead: {}, avWant: [], avAsking: null, pic: null, picNote: null,
      grp: null, // the custom group on its settings screen (API 14.18), the office and the group's admins
      wa: null // POP-177: the reactions, receipts and typing of the chat on screen
    };
  }

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function lang() { return P.state.lang; }
  function online() { return root.navigator.onLine !== false; }
  function inside() { return route === "messages" || route === "chat"; }
  function myRole() {
    if (isClient()) return "client";
    var m = P.state.dash && P.state.dash.messages;
    return (V && V.list && V.list.role) || (m && m.role) || "cleaner";
  }
  // A client account (API 23.5) has its client chats and nothing else.
  function isClient() { return !!(P.state.person && P.state.person.client === true); }
  // Only the office reads my thread (API 14.2).
  function priv() { var o = V && V.list && V.list.office_thread; return myRole() === "supervisor" || !!(o && o.office_only); }
  // The private line (API 14.17): the id is the room.
  function pvt() { return V.tid.charAt(0) === "o"; }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }
  function keyOf(s) { return String(s).replace(/\W/g, "_"); }
  function rulesKey() { return "ccc.msgrules:" + ((P.state.person && P.state.person.id) || ""); }
  function rulesOk() { return H.store.get(rulesKey()) === RULES_V; }
  function arr(a) { return Array.isArray(a) ? a : []; }

  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""); }

  function officePhone() {
    var c = P.state.dash && P.state.dash.contact, v = c && c.office_phone;
    return typeof v === "string" && /^\+[0-9]{8,15}$/.test(v) ? v : "";
  }

  function when(iso) {
    var d = new Date(iso || clock.now());
    return isNaN(d.getTime()) ? new Date(clock.now()) : d;
  }

  function timeText(iso) { return when(iso).toLocaleTimeString(I.locales[lang()], { hour: "numeric", minute: "2-digit" }); }

  /* Today, Yesterday or the date, by the phone's clock. */
  function dayText(iso) {
    var ymd = I.toYMD(when(iso)), now = new Date(clock.now());
    if (ymd === I.toYMD(now)) return t("msg_today");
    if (ymd === I.toYMD(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return t("msg_yesterday");
    return I.formatShort(ymd, lang());
  }

  function shortWhen(iso) {
    var d = iso ? dayText(iso) : "";
    return d === t("msg_today") ? timeText(iso) : d;
  }

  function nameOf(m) { return m.from.you ? t("msg_you") : String(m.from.name || ""); }
  /* A label with the sender's name, or "your" for the reader's own message. */
  function named(m, key, vars) {
    vars = vars || {};
    vars.name = nameOf(m);
    return t(m.from.you ? key + "_own" : key, vars);
  }
  function quietFocus(n) {
    restoring = true;
    try { n.focus({ preventScroll: true }); } finally { restoring = false; }
  }

  /* "Olivia, office" in a thread, "Ana S." for a cleaner. */
  function whoLine(m) {
    var r = m.from.role, role = r === "office" ? t("msg_role_office") : r === "supervisor" ? t("msg_role_sup") : r === "client" && !isClient() ? t("msg_role_client") : "";
    return nameOf(m) + (role ? ", " + role : "");
  }

  /* The words for a refused call. */
  function errKey(res) {
    var e = (res && res.error) || {}, c = e.code, r = e.reason;
    if (c === "RATE_LIMITED") {
      return { PHOTOS: "msg_photo_limit", VIEWS: "msg_views_limit", PROFILE: "msg_pic_limit", AVATARS: "msg_av_views" }[r] || "msg_limit";
    }
    if (c === "FORBIDDEN") {
      return { PHOTOS_OFF: "msg_photos_off", MESSAGES_OFF: "msg_off", READ_ONLY: V && V.th && V.th.custom ? "msg_cg_ro" : "msg_ro", NOT_FOUND: "msg_not_found", AVATARS_OFF: "msg_pic_off" }[r] || "error_server";
    }
    if (c === "VALIDATION" && e.field === "photo") return "msg_bad_photo";
    if (c === "NETWORK") return online() ? "error_network" : "msg_offline";
    return "error_server";
  }

  /* Sign in again, Messages off, or a thread gone. True when handled. */
  function fatal(res) {
    var e = res.error || {};
    if (e.code === "AUTH_INVALID" || e.code === "AUTH_EXPIRED") {
      P.signOut("signin_again");
    } else if (e.code === "FORBIDDEN" && e.reason === "MESSAGES_OFF") {
      V.off = true;
      stop();
      P.render();
    } else if (e.code === "FORBIDDEN" && e.reason === "NOT_FOUND") {
      V.tid = "";
      V.th = null;
      V.note = "msg_not_found";
      if (route === "chat") P.goBack("messages");
      else refresh();
    } else {
      return false;
    }
    return true;
  }

  function isMsg(m) { return !!m && typeof m.seq === "number" && typeof m.text === "string" && !!m.from; }

  function heading(text, back, extra) {
    return el("div", { class: "page-head" }, [back, el("h1", { tabindex: "-1", "data-k": "h", text: text })].concat(extra || []));
  }

  function focusHead() { doc.querySelector("#app h1").focus({ preventScroll: true }); }

  function button(cls, label, onClick, attrs) {
    var a = attrs || {};
    a.type = "button";
    a.class = cls;
    a.on = { click: onClick };
    return el("button", a, label);
  }

  function view(name) {
    V.view = name;
    P.render();
    focusHead();
  }

  /* On every Messages screen, never dismissible. */
  function banner(compact) {
    if (isClient()) return null; // the safety lines are for the team
    var phone = officePhone(), m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(phone);
    // No break spaces keep the number on one line.
    var urgent = phone ? t("msg_urgent", { phone: m ? ["(" + m[1] + ")", m[2], m[3]].join("\u00a0") : phone }) : t("msg_urgent_none");
    return el("section", { class: "msg-safe" + (compact ? " is-compact" : ""), "aria-label": t("msg_safety") }, [
      el("a", { class: "msg-sos", href: "tel:911", text: t("msg_sos") }),
      phone ? el("a", { href: "tel:" + phone, text: urgent }) : el("span", { text: urgent }),
      compact ? null : el("p", { class: "msg-watch", text: t("msg_not_watched") })
    ]);
  }

  /* Offline, a problem, paused, cannot connect. */
  function notes() {
    var out = [], n = V.note;
    if (!online() && route !== "chat") out.push(P.msgBox("wait", "wifiOff", t("msg_offline")));
    if (n) out.push(el("div", { role: "alert" }, P.msgBox(n === "msg_offline" ? "wait" : "error", n === "msg_offline" ? "wifiOff" : "alert", t(n))));
    if (V.poll.paused) out.push(button("msg-paused", t("msg_paused"), function () { wake(true); }, { "data-k": "pause" }));
    else if (V.poll.fails >= 3) out.push(el("p", { class: "msg-quiet", role: "status", text: t("msg_retrying") }));
    return out;
  }

  function tag(text, cls) { return el("span", { class: "msg-tag" + (cls ? " " + cls : ""), text: text }); }

  /* ---- Pictures (0.3.7): a key or initials; the key is also the version, so a key is asked for once ---- */

  /* A key the app may show: pictures on, well formed, and not removed since. (live() below is the poll.) */
  function liveKey(k) { return !!(V.list && V.list.avatars) && typeof k === "string" && KEY.test(k) && !V.avDead[k] ? k : ""; }

  /* The first letter of the first and of the last word, in the app language. */
  function initials(name) {
    var w = String(name || "").trim().split(/\s+/).map(function (x) { return (x.match(/\p{L}/u) || [""])[0]; }).filter(Boolean);
    return (w.length > 1 ? w[0] + w[w.length - 1] : w[0] || "").toLocaleUpperCase(I.locales[lang()]);
  }

  /* One of six colors, always the same for a name. */
  function hue(name) {
    var n = 0;
    String(name || "").split("").forEach(function (c) { n = (n * 31 + c.charCodeAt(0)) % 9973; });
    return n % 6;
  }

  function face(k, name, size) {
    var url = k && V.av[k], a = el("span", { class: "msg-av s" + size + " c" + hue(name), "aria-hidden": "true", "data-avk": k || null,
      "data-av": k && !url && !V.avGone[k] ? k : null, "data-ini": initials(name) });
    return paint(a, url);
  }

  function paint(a, url) {
    clear(a).appendChild(url ? img(url, "") : el("span", { text: a.getAttribute("data-ini") }));
    return a;
  }

  /* A picture that opens larger on a tap, named for a screen reader. Inside a dialog (the member list)
     that dialog closes first, because only one is ever open, and the focus goes back to what opened it. */
  function avatar(k, name, size, inDialog) {
    k = liveKey(k);
    var a = face(k, name, size);
    if (!k) return a;
    var b = button("msg-av-btn", a, function () {
      var back = inDialog && dlg ? dlg.opener : b;
      if (inDialog && dlg) closeDialog(true);
      bigPic(k, name, back);
    }, { "aria-label": t("msg_pic_of", { name: name }), "data-k": "av" + k });
    return b;
  }

  /* Pictures on screen and not in memory yet: asked for 24 at a time. */
  function seeAv() {
    if (!V || !inside()) return;
    var h = root.innerHeight;
    Array.prototype.forEach.call(doc.querySelectorAll("[data-av]"), function (n) {
      var k = n.getAttribute("data-av"), r = n.getBoundingClientRect();
      if (!r.height || r.bottom < -200 || r.top > h + 200) return;
      n.removeAttribute("data-av");
      if (!V.av[k] && V.avWant.indexOf(k) < 0 && (V.avAsking || []).indexOf(k) < 0) V.avWant.push(k);
    });
    askAv();
  }

  function askAv() {
    if (!V || V.avAsking || !V.avWant.length) return;
    var token = P.state.token, keys = V.avWant.splice(0, AVB);
    V.avAsking = keys;
    P.api("profile_photos", { token: token, avatars: keys }).then(function (res) {
      if (!V || token !== P.state.token) return;
      V.avAsking = null;
      if (!res.ok) {
        if (!fatal(res) && res.error.reason === "AVATARS") {
          V.note = "msg_av_views";
          redrawNotes();
        }
        return;
      }
      arr(res.photos).forEach(function (p) {
        if (p && keys.indexOf(p.avatar) >= 0 && typeof p.data_url === "string" && p.data_url.indexOf(JPEG) === 0) keep(V.av, V.avKeys, AV, p.avatar, p.data_url);
      });
      keys.forEach(function (k) {
        if (!V.av[k]) V.avGone[k] = 1;
        Array.prototype.forEach.call(doc.querySelectorAll('[data-avk="' + k + '"]'), function (a) { paint(a, V.av[k]); });
      });
      askAv();
    });
  }

  /* The picture larger, with the name; the office can remove it (recorded like a hide). */
  function bigPic(k, name, opener) {
    var label = t("msg_pic_of", { name: name }), kids = [el("h2", { class: "msg-h2", text: name }),
      el("div", { class: "msg-big" }, V.av[k] ? img(V.av[k], label) : face("", name, 96))];
    if (myRole() === "office") {
      kids.push(button("btn btn-secondary msg-danger-text", t("msg_pic_remove"), function () {
        closeDialog(true);
        confirmRm(t("msg_pic_rm_other_q"), opener, { avatar: k });
      }, { "data-k": "rmpic" }));
    }
    openDialog(label, kids.concat(button("btn btn-secondary", t("close"), function () { closeDialog(); })), opener);
  }

  /* Remove a picture: your own (no key), or for the office anybody's by its key. */
  function confirmRm(q, opener, body) {
    openDialog(q, [el("p", { class: "msg-dlg-q", text: q }), dialogButtons(t("msg_rm"), "msg-danger", function () {
      closeDialog(true);
      var token = P.state.token;
      body.token = token;
      P.api("profile_photo_remove", body).then(function (res) {
        if (!V || token !== P.state.token) return;
        if (!res.ok) {
          if (fatal(res)) return;
          V.picNote = V.note = errKey(res);
        } else if (body.avatar) {
          V.avDead[body.avatar] = 1;
        } else {
          V.list.me.avatar = null;
          V.list.me.avatar_changes_left = Math.max(0, (V.list.me.avatar_changes_left || 1) - (res.removed ? 1 : 0));
          V.picNote = null;
        }
        refresh(!!body.avatar); // a removal by the office changes the heading too, so that screen is drawn again
        var n = body.avatar ? (V.dom && V.dom.list) || doc.querySelector("#app h1") : doc.querySelector('#app [data-k="pic"]');
        if (n) quietFocus(n);
      });
    })], opener);
  }

  /* A row that opens a thread. */
  function row(k, title, labels, sub, at, unread, onClick, lead) {
    return el("li", null, button("msg-row", [
      lead || null,
      el("span", { class: "msg-row-main" }, [
        el("span", { class: "msg-row-title" }, [title].concat(labels)),
        sub ? el("span", { class: "msg-row-sub", text: sub }) : null
      ]),
      el("span", { class: "msg-row-end" }, [at ? el("span", { text: shortWhen(at) }) : null].concat(P.badge(unread) || []))
    ], onClick, { "data-k": k }));
  }

  /* The private room on a phone it does not open on: the room is there, with the reason, and
     nothing to tap. No time and no count either, because the backend sends neither (14.17). */
  function shutRow(key) {
    return el("li", { class: "msg-row-shut" }, el("div", { class: "msg-row" }, [
      P.icon("lock"),
      el("span", { class: "msg-row-main" }, [
        el("span", { class: "msg-row-title" }, t("msg_priv")),
        el("span", { class: "msg-row-sub", text: t(key) })
      ])
    ]));
  }

  /* A person's row, with the Supervisor label. */
  function personRow(k, p, more, at, unread) {
    return row(k + keyOf(p.thread_id), String(p.name || ""), [p.supervisor ? tag(t("msg_sup")) : null].concat(more || []).filter(Boolean), p.region || "",
      at, unread, function () { open(p.thread_id, { kind: "direct", name: p.name, region: p.region, supervisor: p.supervisor === true, avatar: p.avatar }); },
      V.list.avatars ? face(liveKey(p.avatar), p.name, 36) : null);
  }

  function chip(label, on, onClick, k) {
    return button("msg-chip", label, onClick, { "aria-pressed": on ? "true" : "false", "data-k": k });
  }

  function chips(regions, current, pick) {
    return el("div", { class: "msg-chips", role: "group", "aria-label": t("msg_regions") },
      [chip(t("msg_all_regions"), !current, function () { pick(""); }, "r_")].concat(arr(regions).map(function (r) {
        return chip(r, current === r, function () { pick(r); }, "r_" + keyOf(r));
      })));
  }

  /* Messages for a cleaner, the Inbox for staff. */
  function listScreen() {
    var L = V.list, role = myRole(), staff = role !== "cleaner" && role !== "client";
    var out = [heading(t(staff ? "msg_inbox" : "msg_title"), P.backButton("home")), banner(false)];
    if (!L) {
      out.push(V.err ? el("div", { class: "load-error" }, [P.msgBox("error", online() ? "alert" : "wifiOff", t(V.err)),
        P.retry(function () { V.err = null; loadList(); refresh(); })]) : P.loading(false));
      return out;
    }
    out = out.concat(notes(), pushCard(false), meLink());
    // Client chats (API 23.5), apart from every team group and always with their own label.
    var cc = arr(L.client_chats), client = role === "client";
    var chats = cc.length ? el("ul", { class: "msg-rows" }, cc.map(function (g) {
      return row("c" + keyOf(g.thread_id), H.pickText(g.name, lang()), client ? [] : [tag(t("msg_client_chat"), "is-client")], "", g.last_at, g.unread,
        function () { open(g.thread_id, { kind: "client", name: g.name }); });
    })) : null;
    var rules = el("p", { class: "msg-links" }, button("link-btn", t("msg_rules"), function () { view("rules"); }, { "data-k": "rules" }));
    if (client) return out.concat(chats || el("p", { class: "empty", text: t("msg_client_none") }), rules);
    var own = L.office_thread, pv = L.private_thread, rooms = [];
    if (own && own.thread_id) {
      rooms.push(row("own", t("msg_office"), [], t(priv() ? "msg_office_sup" : "msg_office_cleaner"),
        own.last_at, own.unread, function () { open(own.thread_id, { kind: "own" }); }));
    }
    // Its own row, with the lock: never written in by accident. locked (0.4.4) is why this phone
    // cannot open it, and then the row says what to do instead of opening (docs/API.md 14.17).
    if (pv && pv.thread_id) {
      rooms.push(pv.locked
        ? shutRow(pv.locked === "SIGN_IN_AGAIN" ? "msg_priv_sign_in" : "msg_priv_new_phone")
        : row("priv", t("msg_priv"), [], t("msg_office_sup"), pv.last_at, pv.unread,
          function () { open(pv.thread_id, { kind: "priv" }); }, P.icon("lock")));
    }
    if (rooms.length) out.push(el("ul", { class: "msg-rows" }, rooms));
    if (chats) out.push(el("h2", { class: "msg-h2", text: t("msg_client_chats") }), chats);
    // Groups first: 80 threads would bury them.
    var groups = arr(L.groups);
    out.push(el("h2", { class: "msg-h2", text: t("msg_groups") }), role === "office" ? newGroupButton() : null, groups.length ? el("ul", { class: "msg-rows" }, groups.map(function (g) {
      var labels = staff ? [tag(t(g.can_post ? "msg_can_write" : "msg_read_only"))] : g.can_post ? [] : [tag(t("msg_announce"))];
      if (g.custom) labels = [tag(t("msg_cg_tag"))];
      return row("g" + keyOf(g.thread_id), H.pickText(g.name, lang()), labels, g.region || "", g.last_at, g.unread,
        function () { open(g.thread_id, { kind: "group", name: g.name }); });
    })) : el("p", { class: "empty", text: t("msg_no_groups") }));
    if (staff && L.inbox) out = out.concat(el("h2", { class: "msg-h2", text: t("msg_people") }), inbox(L.inbox, role));
    out.push(rules);
    return out;
  }

  /* The notice card (panel: the controls on the settings screen), from the Push bundle, fetched when needed. */
  function pushCard(panel) {
    if (!V.list.push || !P.withPush) return null;
    var slot = el("div");
    P.withPush(function (X) {
      var c = panel ? X.panel() : X.messagesCard();
      if (c) slot.appendChild(c);
    });
    return slot;
  }

  /* Your picture and notifications. */
  function meLink() {
    var L = V.list, me = L.me || {};
    if (!L.avatars && !L.push) return null;
    return button("msg-me", [L.avatars ? face(liveKey(me.avatar), me.name, 36) : null, el("span", { text: t("msg_me") }), P.icon("chevronRight")],
      function () { view("me"); }, { "data-k": "me" });
  }

  function inbox(box, role) {
    var f = V.filter;
    var threads = arr(box.threads).filter(function (r) {
      return (!f.region || r.region === f.region) && (!f.waiting || r.waiting) && (!f.sup || r.supervisor);
    });
    // The toggles in their own row, before the regions.
    var toggles = [chip(t("msg_waiting"), f.waiting, function () { f.waiting = !f.waiting; refresh(); }, "fw")];
    if (role === "office") toggles.push(chip(t("msg_sups"), f.sup, function () { f.sup = !f.sup; refresh(); }, "fs"));
    return [
      el("div", { class: "msg-new" }, button("btn btn-primary", [P.icon("chat"), t("msg_new")], function () {
        V.q = V.qRegion = "";
        view("pick");
      }, { "data-k": "new" })),
      el("div", { class: "msg-chips", role: "group", "aria-label": t("msg_filters") }, toggles),
      chips(box.regions, f.region, function (r) { f.region = r; refresh(); }),
      threads.length ? el("ul", { class: "msg-rows" }, threads.map(function (r) {
        return personRow("t", r, [r.private && tag(t("msg_priv")), r.waiting && tag(t("msg_waiting"), "is-wait")], r.last_at, r.unread);
      })) : el("p", { class: "empty", text: t("msg_empty") })
    ];
  }

  /* New message. Accents and case do not matter in the search. */
  function pickScreen() {
    var box = V.list.inbox, list = el("ul", { class: "msg-rows" }), said = el("p", { class: "sr-only", role: "status" });
    var input = el("input", { id: "msg-q", class: "msg-search", type: "search", autocomplete: "off", "data-k": "q", value: V.q,
      on: { input: function () { V.q = input.value; people(); } } });
    function people() {
      var q = fold(V.q).trim(), n = 0;
      clear(list);
      arr(box.people).forEach(function (p) {
        if ((V.qRegion && p.region !== V.qRegion) || (q && fold(p.name).indexOf(q) < 0)) return;
        n++;
        list.appendChild(personRow("p", p));
      });
      if (!n) list.appendChild(el("li", { class: "empty", text: t("msg_nobody") }));
      said.textContent = n ? t("msg_found", { n: n }) : t("msg_nobody");
    }
    people();
    return [
      heading(t("msg_new"), button("back-btn", [P.icon("chevronLeft"), el("span", { text: t("back") })], function () { view("list"); })),
      banner(false),
      // This list opens one person's conversation. A group is made on its own screen (14.18).
      myRole() === "office" ? el("p", { class: "msg-quiet", text: t("msg_cg_pick_hint") }) : null, myRole() === "office" ? newGroupButton() : null,
      el("label", { class: "field-label", for: "msg-q", text: t("msg_search") }), input, said,
      chips(box.regions, V.qRegion, function (r) { V.qRegion = r; refresh(); }), list
    ];
  }

  /* ---- Custom groups (API 14.18): the office, and since POP-177 the admins of that group. A new group starts with nobody. The region and role
     chips only narrow the list; a person is picked by a tap on that person, and there is no "everyone". ---- */

  function newGroupButton() {
    return el("div", { class: "msg-new" }, button("btn btn-secondary", [P.icon("team"), t("msg_cg_new")], function () { openGroup(""); }, { "data-k": "newg" }));
  }

  function openGroup(tid) {
    V.grp = { tid: tid, id: P.randomId(), name: "", es: "", picked: [], q: "", region: "", role: "", people: null, group: null, busy: false, err: null, note: null };
    // The chat behind it is read again on the way back.
    if (tid) { V.th = V.dom = null; V.msgs = []; }
    loadGroup();
    view("group");
  }

  function groupLeave() {
    var G = V.grp;
    V.grp = null;
    if (G && G.tid) return open(G.tid, { kind: "group", name: G.group && G.group.name });
    view("list");
  }

  /* One call of this screen. done(res) runs only while the same screen is still open. */
  function groupCall(action, body, done) {
    var G = V.grp, token = P.state.token;
    body.token = token;
    G.busy = true;
    G.err = G.note = null;
    P.api(action, body).then(function (res) {
      if (!V || token !== P.state.token || V.grp !== G) return;
      G.busy = false;
      if (res.ok) done(G, res);
      else if (!fatal(res)) {
        var e = res.error;
        G.err = { NO_TEXT: "msg_cg_no_name", DUPLICATE: "msg_cg_dup", TOO_LONG: "msg_cg_long", NOT_CUSTOM: "msg_not_found", NOT_OFFICE: "msg_cg_office",
          NOT_FOUND: "msg_cg_gone", ADMIN_FIXED: "msg_cg_fixed", TOO_SMALL: "msg_cg_small" }[e.reason] || errKey(res);
      }
      if (V && V.grp === G) refresh(true);
    });
  }

  function groupIs(G, g) {
    // No settings come back to somebody who just stopped being an admin of it, or left it.
    if (!g) {
      V.grp = null;
      V.note = "msg_cg_no_admin";
      arr(V.list.groups).forEach(function (o) { if (o.thread_id === G.tid) delete o.manage; });
      V.tid = "";
      V.view = "list";
      loadList();
      return route === "chat" ? P.goBack("messages") : view("list");
    }
    G.group = g;
    G.tid = g.thread_id;
    G.name = g.name.en;
    G.es = g.name.es === g.name.en ? "" : g.name.es;
    G.picked = [];
    // The list behind this screen, without asking for all of it again.
    var L = V.list, x = arr(L.groups).filter(function (o) { return o.thread_id === g.thread_id; })[0];
    if (!x) (L.groups = arr(L.groups)).unshift(x = { thread_id: g.thread_id, region: "", mode: "open", can_post: true, admin: true, custom: true, unread: 0, last_at: null });
    x.name = g.name;
    x.members = g.count;
    if (g.mode) x.mode = g.mode;
  }

  function loadGroup() {
    var body = {};
    if (V.grp.tid) body.thread_id = V.grp.tid;
    groupCall("messages_group_info", body, function (G, res) {
      G.people = arr(res.people);
      if (res.group) groupIs(G, res.group);
    });
  }

  /* POP-177: one change of the settings that keeps what is typed and checked. */
  function groupChange(action, body, said) {
    groupCall(action, body, function (now, res) {
      var kept = [now.name, now.es, now.picked];
      groupIs(now, res.group);
      now.name = kept[0];
      now.es = kept[1];
      now.picked = kept[2];
      now.note = said();
    });
    refresh(true);
  }

  function groupName(G) { return G.name.replace(/\s+/g, " ").trim(); }

  function groupField(G, k, label, id) {
    var input = el("input", { id: id, class: "msg-search", type: "text", maxLength: 40, autocomplete: "off", "data-k": id, value: G[k],
      on: { input: function () { G[k] = input.value; } } });
    return [el("label", { class: "field-label", for: id, text: t(label) }), input];
  }

  function roleTag(p) { return p.role === "cleaner" ? null : tag(t(p.role === "office" ? "msg_office" : "msg_sup")); }

  function groupSave() {
    var G = V.grp, name = groupName(G), body = { name: name, name_es: G.es };
    if (!name) {
      G.err = "msg_cg_no_name";
      refresh(true);
      return quietFocus(doc.getElementById("msg-gname"));
    }
    if (G.tid) body.thread_id = G.tid;
    else {
      body.person_ids = G.picked.slice();
      body.client_req_id = G.id;
    }
    groupCall("messages_group_save", body, function (now, res) {
      var made = !now.tid, picked = now.picked;
      groupIs(now, res.group);
      if (made) return groupLeave();
      now.picked = picked; // people checked but not added yet stay checked
      now.note = t("msg_cg_saved");
    });
    refresh(true);
  }

  function groupAdd() {
    var G = V.grp, n = G.picked.length;
    groupCall("messages_group_member", { thread_id: G.tid, add: G.picked.slice() }, function (now, res) {
      var name = now.name, es = now.es;
      groupIs(now, res.group);
      now.name = name; // a name typed and not saved yet stays typed
      now.es = es;
      now.note = t(n === 1 ? "msg_cg_added_1" : "msg_cg_added", { n: n });
    });
    refresh(true);
  }

  function groupRemove(m, opener) {
    var q = t("msg_cg_rm_q", { name: m.name });
    openDialog(q, [el("p", { class: "msg-dlg-q", text: q }), dialogButtons(t("msg_rm"), "msg-danger", function () {
      closeDialog(true);
      groupChange("messages_group_member", { thread_id: V.grp.tid, remove: [m.id] }, function () { return t("msg_cg_removed", { name: m.name }); });
      quietFocus(doc.querySelector("#app h1"));
    })], opener);
  }

  function groupScreen() {
    var G = V.grp, made = !!G.tid, out = [heading(t(made ? "msg_cg_manage" : "msg_cg_new"),
      button("back-btn", [P.icon("chevronLeft"), el("span", { text: t("back") })], groupLeave)), banner(true)];
    if (G.err) out.push(el("div", { role: "alert" }, P.msgBox("error", "alert", t(G.err))));
    if (!G.people) {
      out.push(G.err ? P.retry(function () { loadGroup(); refresh(true); }) : P.loading(false));
      return out;
    }
    out.push(el("p", { class: "msg-pic-note", role: "status", text: G.note || "" }));
    out = out.concat(groupField(G, "name", "msg_cg_name", "msg-gname"), groupField(G, "es", "msg_cg_name_es", "msg-gname-es"));
    if (made) {
      var mem = arr(G.group.members);
      out.push(button("btn btn-secondary", t("msg_cg_save"), groupSave, { "data-k": "gsave", disabled: G.busy }));
      out = out.concat(WA ? WA.modes(G) : []);
      out.push(el("h2", { class: "msg-h2", text: t("msg_cg_in", { n: mem.length }) }),
        mem.length ? el("ul", { class: "msg-rows msg-mems" }, mem.map(function (m) {
          var b = button("link-btn msg-danger-text", t("msg_rm"), function () { groupRemove(m, b); },
            { "aria-label": t("msg_cg_rm_named", { name: m.name }), "data-k": "rm" + keyOf(m.id), disabled: G.busy });
          return el("li", { class: "msg-mem" }, [face("", m.name, 36), el("span", { class: "msg-row-main" }, [
            el("span", { class: "msg-row-title" }, [m.name, roleTag(m), WA && WA.adminTag(m), m.active === false ? tag(t("msg_cg_left")) : null]),
            m.region ? el("span", { class: "msg-row-sub", text: m.region }) : null, WA && WA.adminButton(G, m)]),
          // Only the office takes out the office, or whoever made the group.
          m.fixed && myRole() !== "office" ? null : b]);
        })) : el("p", { class: "empty", text: t("msg_cg_nobody") }));
    }
    out.push(el("p", { class: "msg-quiet", text: t("msg_cg_office_reads") }), el("h2", { class: "msg-h2", text: t(made ? "msg_cg_add" : "msg_cg_who") }),
      el("p", { class: "msg-quiet", text: t(made ? "msg_cg_hint_add" : "msg_cg_hint") }));
    return out.concat(groupPicker(G, made));
  }

  /* Search, filters and one check box a person. A check redraws only the count, so the list never jumps. */
  function groupPicker(G, made) {
    var inside = {}, regions = {}, list = el("ul", { class: "msg-picks" }), chosen = el("div", { class: "msg-chosen" }),
      foot = el("div", { class: "msg-foot msg-gfoot" }), said = el("p", { class: "sr-only", role: "status" });
    if (made) arr(G.group.members).forEach(function (m) { inside[m.id] = 1; });
    var people = G.people.filter(function (p) { return !inside[p.id]; });
    people.forEach(function (p) { if (p.region) regions[p.region] = 1; });
    var input = el("input", { id: "msg-gq", class: "msg-search", type: "search", autocomplete: "off", "data-k": "gq", value: G.q,
      on: { input: function () { G.q = input.value; rows(); } } });

    function pick(id, on) {
      G.picked = G.picked.filter(function (x) { return x !== id; }).concat(on ? id : []);
      count();
    }
    function count() {
      var n = G.picked.length, some = t(n ? n === 1 ? "msg_cg_picked_1" : "msg_cg_picked" : "msg_cg_picked_0", { n: n });
      clear(chosen).appendChild(el("p", { class: "msg-pic-note", role: "status", text: some }));
      if (n) chosen.appendChild(el("div", { class: "msg-chosen-row" }, people.filter(function (p) { return G.picked.indexOf(p.id) >= 0; }).map(function (p) {
        return button("msg-chip", [p.name, P.icon("close")], function () { pick(p.id, false); rows(); quietFocus(input); }, { "aria-label": t("msg_cg_unpick", { name: p.name }) });
      })));
      clear(foot);
      if (made && !n) return;
      foot.appendChild(button("btn btn-primary", t(G.busy ? "msg_cg_wait" : made ? n === 1 ? "msg_cg_add_1" : "msg_cg_add_n" : n ? "msg_cg_create_n" : "msg_cg_create", { n: n }),
        made ? groupAdd : groupSave, { "data-k": "ggo", disabled: G.busy }));
    }
    function rows() {
      var q = fold(G.q).trim(), n = 0;
      clear(list);
      people.forEach(function (p) {
        if ((G.region && p.region !== G.region) || (G.role && p.role !== G.role) || (q && fold(p.name).indexOf(q) < 0)) return;
        n++;
        var box = el("input", { type: "checkbox", "data-k": "p" + keyOf(p.id), on: { change: function () { pick(p.id, box.checked); } } });
        box.checked = G.picked.indexOf(p.id) >= 0;
        list.appendChild(el("li", null, el("label", { class: "msg-pick" }, [box, el("span", { class: "msg-row-main" }, [
          el("span", { class: "msg-row-title" }, [p.name, roleTag(p)]), p.region ? el("span", { class: "msg-row-sub", text: p.region }) : null])])));
      });
      if (!n) list.appendChild(el("li", { class: "empty", text: t("msg_nobody") }));
      said.textContent = n ? t("msg_found", { n: n }) : t("msg_nobody");
    }
    function filter(key, label, any, options) {
      var bar = el("div", { class: "msg-chips", role: "group", "aria-label": t(label) }, [["", t(any)]].concat(options).map(function (o) {
        return chip(o[1], G[key] === o[0], function (e) {
          G[key] = o[0];
          Array.prototype.forEach.call(bar.children, function (b) { b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"); });
          rows();
        }, "g" + key + keyOf(o[0]));
      }));
      return bar;
    }
    count();
    rows();
    return [chosen, el("label", { class: "field-label", for: "msg-gq", text: t("msg_search") }), input, said,
      filter("role", "msg_cg_roles", "msg_cg_any_role", [["supervisor", t("msg_sups")], ["office", t("msg_office")], ["cleaner", t("msg_cg_cleaners")]]),
      filter("region", "msg_regions", "msg_cg_any_region", Object.keys(regions).sort().map(function (r) { return [r, r]; })), list, foot];
  }

  /* Before the first use on each phone, and for a new rules version. */
  function rulesScreen() {
    var role = myRole(), client = role === "client";
    return [
      heading(t("msg_rules_title"), P.backButton("home")), banner(false),
      el("div", { class: "msg-rules" }, [
        role === "office" || client ? null : el("p", { text: t(priv() ? "msg_reads_sup" : "msg_reads_cleaner") }),
        el("p", { text: t("msg_reads_group") }), el("p", { text: t("msg_record") }), el("p", { text: t("msg_tr_note") }),
        el("h2", { class: "msg-h2", text: t("msg_rules_head") }),
        el("ul", null, (client ? [1, 3] : role === "office" ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 7]).map(function (n) { return el("li", { text: t("msg_rule" + n + (n === 5 && (role !== "cleaner" || priv()) ? "_sup" : "")) }); })),
        client ? null : el("p", { text: t("msg_screenshot") }),
        button("btn btn-primary", t("msg_ok"), function () {
          H.store.set(rulesKey(), RULES_V);
          view("list");
        }, { "data-k": "ok" })
      ])
    ];
  }

  /* Your picture and notifications (0.3.7). The rule shows before any file is picked, every time.
     0.3.8: once a photo is picked, the crop tool takes the place of the picture until it is used or
     cancelled, so the person decides what sits in the circle. */
  function meScreen() {
    var L = V.list, me = L.me || {}, k = liveKey(me.avatar), pic = V.pic, busy = !!(pic && (pic.busy || pic.sending));
    var cropping = !!(pic && pic.img), file = el("input", { type: "file", accept: "image/*", hidden: true, tabindex: "-1", on: { change: pickedPic } });
    var said = el("p", { class: "msg-pic-note", role: "status" }), out = [
      heading(t("msg_me"), button("back-btn", [P.icon("chevronLeft"), el("span", { text: t("back") })], function () {
        dropPic();
        view("list");
      })), banner(false), el("h2", { class: "msg-h2", text: t(cropping ? "msg_crop_head" : "msg_pic_head") })];
    if (V.picNote) Promise.resolve().then(function () { said.textContent = t(V.picNote); });
    if (!L.avatars) out.push(el("p", { text: t("msg_pic_off") }));
    else {
      if (!cropping) out.push(el("div", { class: "msg-pic-me" }, [face(k, me.name, 96), el("p", { class: "msg-row-title", text: String(me.name || "") })]));
      if (me.avatar_removed_by_office && !k && !cropping) out.push(P.msgBox("info", "info", t("msg_pic_removed")));
      out.push(el("p", { class: "msg-pic-rule", text: t("msg_pic_rule") }));
      if (cropping) cropTool(pic, said).forEach(function (n) { out.push(n); });
      if (pic && pic.busy) out.push(el("p", { class: "msg-quiet", role: "status" }, [el("span", { class: "spinner", "aria-hidden": "true" }), " ", t("msg_preparing")]));
      out.push(el("div", { class: "msg-pic-btns" }, cropping ? [
        button("btn btn-primary", pic.sending ? t("msg_sending") : t("msg_pic_use"), usePic, { "data-k": "use", "aria-disabled": busy ? "true" : null }),
        // On its way it cannot be called back, so Cancel throws the photo away only before that.
        button("btn btn-secondary", t("msg_cancel"), function () {
          if (busy) return;
          dropPic();
          refresh();
          quietFocus(doc.querySelector('#app [data-k="pic"]'));
        }, { "data-k": "cancel", "aria-disabled": busy ? "true" : null })
      ] : [
        button("btn btn-primary", t(k ? "msg_pic_change" : "msg_pic_choose"), function () { if (!busy) file.click(); }, { "data-k": "pic", "aria-disabled": busy ? "true" : null }),
        k ? button("btn btn-secondary", t("msg_pic_remove"), function (e) { confirmRm(t("msg_pic_rm_q"), e.currentTarget, {}); }, { "data-k": "rm" }) : null
      ]), said, file);
    }
    return out.concat(cropping ? [] : pushCard(true));
  }

  /* ---- The crop tool (0.3.8) ----------------------------------------------------------------
     The crop is held in the photo's own pixels, so it never depends on the size of the screen:
     side is the square being taken and cx, cy its middle. At zoom 1 that square is the largest
     one the photo holds, so the circle is always covered and a gap can never show. */
  var ZMAX = 4, ZSTEP = 0.25, CIRC = 0.78, EDGE = (1 - CIRC) / 2, MOVE = 0.06, HOLD = 2048;

  /* Being cropped: nothing may redraw, because a redraw under the finger ends the drag (0.3.8). */
  function midCrop() { return !!(V && V.pic && V.pic.img); }

  function cropStart(w, h) { return clampCrop({ w: w, h: h, z: 1, cx: w / 2, cy: h / 2 }); }

  function cropSide(c) { return Math.min(c.w, c.h) / Math.min(ZMAX, Math.max(1, c.z || 1)); }

  function clampCrop(c) {
    c.z = Math.min(ZMAX, Math.max(1, c.z || 1));
    var half = cropSide(c) / 2;
    c.cx = Math.min(c.w - half, Math.max(half, c.cx));
    c.cy = Math.min(c.h - half, Math.max(half, c.cy));
    return c;
  }

  /* Zoom while the photo's own point under u, v (0 to 1 across the circle) stays where it is. */
  function cropZoom(c, z, u, v) {
    var s0 = cropSide(c), x = c.cx - s0 / 2 + u * s0, y = c.cy - s0 / 2 + v * s0;
    c.z = Math.min(ZMAX, Math.max(1, z));
    var s1 = cropSide(c);
    c.cx = x + s1 * (0.5 - u);
    c.cy = y + s1 * (0.5 - v);
    return clampCrop(c);
  }

  /* docs/API.md 15.7: what is inside the circle, 256 by 256 on white, a new JPEG of at most 40,000
     bytes. Drawing through the canvas leaves the location, camera and date data behind, as before. */
  function cropPic(pic0, c) {
    var s = cropSide(c), cv = canvas(256, 256);
    cv.getContext("2d").drawImage(pic0, c.cx - s / 2, c.cy - s / 2, s, s, 0, 0, 256, 256);
    return jpeg(cv, [0.85, 0.75, 0.65], 40000).then(function (r) {
      if (!r) throw new Error("big");
      return base64(r.b);
    });
  }

  /* A file straight to a picture, with the middle of the photo in the circle: what the phone did on
     its own before 0.3.8, and what the crop tool starts from. */
  function makePic(file) {
    return decode(file).then(function (pic0) {
      return cropPic(pic0, cropStart(pic0.naturalWidth, pic0.naturalHeight)).then(function (b64) {
        pic0.src = "";
        return b64;
      });
    });
  }

  /* The round frame with the rest of the photo dimmed: drag or the arrow keys move it, pinch, the
     slider or plus and minus zoom, and Back to the middle puts it back where it started. */
  function cropTool(pic, said) {
    var c = pic.crop, im = pic.img, pts = {}, hint = el("p", { class: "msg-crop-hint", id: "msg-crop-hint", text: t("msg_crop_hint") });
    im.className = "msg-crop-photo";
    im.alt = "";
    im.draggable = false;
    var stage = el("div", { class: "msg-crop", tabindex: "0", role: "application", "data-k": "crop",
      "aria-label": t("msg_crop_frame"), "aria-describedby": "msg-crop-hint" }, [im, el("span", { class: "msg-crop-ring", "aria-hidden": "true" })]);
    var zoom = el("input", { type: "range", class: "msg-crop-zoom", min: "1", max: String(ZMAX), step: "0.05",
      "aria-label": t("msg_crop_zoom"), "data-k": "zoom",
      on: { input: function () { if (pic.sending) return; cropZoom(c, parseFloat(zoom.value), 0.5, 0.5); draw(); } } });

    function draw() {
      var s = cropSide(c);
      im.style.width = (100 * CIRC * c.w / s) + "%";
      im.style.left = (100 * (EDGE - CIRC * (c.cx - s / 2) / s)) + "%";
      im.style.top = (100 * (EDGE - CIRC * (c.cy - s / 2) / s)) + "%";
      zoom.value = String(c.z);
      zoom.disabled = !!pic.sending;
      zoom.setAttribute("aria-valuetext", t("msg_crop_zoom_v", { n: Math.round(c.z * 100) }));
    }

    function at(e) {
      var r = stage.getBoundingClientRect();
      return { r: r, k: (r.width * CIRC) / cropSide(c), u: (e.clientX - r.left - r.width * EDGE) / (r.width * CIRC),
        v: (e.clientY - r.top - r.height * EDGE) / (r.height * CIRC) };
    }

    /* The frame has the focus, not the bar, so the new zoom is said here as well as on the bar. */
    function step(by) {
      if (pic.sending) return;
      cropZoom(c, c.z + by, 0.5, 0.5);
      draw();
      said.textContent = t("msg_crop_zoom_v", { n: Math.round(c.z * 100) });
    }

    stage.addEventListener("pointerdown", function (e) {
      if (pic.sending) return;
      // The focus a click would have given the frame, which preventDefault below takes away.
      try { stage.focus({ preventScroll: true }); } catch (x) { /* an older engine */ }
      try { stage.setPointerCapture(e.pointerId); } catch (x) { /* a mouse with no capture */ }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    });
    ["pointerup", "pointercancel"].forEach(function (ev) {
      stage.addEventListener(ev, function (e) { delete pts[e.pointerId]; });
    });
    stage.addEventListener("pointermove", function (e) {
      var p = pts[e.pointerId], ids = Object.keys(pts), pos;
      if (!p || pic.sending) return;
      pos = at(e);
      if (ids.length > 1) {
        // Two fingers: the photo follows the middle of them, and the space between them is the zoom.
        var a = pts[ids[0]], b = pts[ids[1]], d0 = Math.hypot(a.x - b.x, a.y - b.y), m0 = (a.x + b.x) / 2, n0 = (a.y + b.y) / 2;
        p.x = e.clientX;
        p.y = e.clientY;
        var d1 = Math.hypot(a.x - b.x, a.y - b.y), m1 = (a.x + b.x) / 2, n1 = (a.y + b.y) / 2;
        c.cx -= (m1 - m0) / pos.k;
        c.cy -= (n1 - n0) / pos.k;
        clampCrop(c);
        if (d0 > 4 && d1 > 4) cropZoom(c, c.z * d1 / d0, (m1 - pos.r.left - pos.r.width * EDGE) / (pos.r.width * CIRC),
          (n1 - pos.r.top - pos.r.height * EDGE) / (pos.r.height * CIRC));
      } else {
        c.cx -= (e.clientX - p.x) / pos.k;
        c.cy -= (e.clientY - p.y) / pos.k;
        clampCrop(c);
        p.x = e.clientX;
        p.y = e.clientY;
      }
      draw();
    });
    /* The keyboard: the arrows move the photo the way a finger would, plus and minus zoom. */
    stage.addEventListener("keydown", function (e) {
      var by = cropSide(c) * MOVE, key = e.key, x0 = c.cx, y0 = c.cy;
      if (pic.sending || e.altKey || e.ctrlKey || e.metaKey) return;
      if (key === "ArrowLeft") c.cx += by;
      else if (key === "ArrowRight") c.cx -= by;
      else if (key === "ArrowUp") c.cy += by;
      else if (key === "ArrowDown") c.cy -= by;
      else if (key === "+" || key === "=" || key === "-" || key === "_") {
        e.preventDefault();
        return step(key === "-" || key === "_" ? -ZSTEP : ZSTEP);
      } else return;
      e.preventDefault();
      clampCrop(c);
      draw();
      // Nothing moved: say that this is as far as the photo goes, rather than leave a silent key.
      said.textContent = c.cx === x0 && c.cy === y0 ? t("msg_crop_edge") : "";
    });
    draw();
    /* A render Messages did not ask for (the language buttons call render straight) leaves the focus
       on nothing, and then the arrow keys are dead. Put it back on the frame when that happens. */
    Promise.resolve().then(function () {
      if (stage.isConnected && doc.activeElement === doc.body) quietFocus(stage);
    });
    var off = pic.sending ? "true" : null;
    return [stage, hint, el("div", { class: "msg-crop-tools" }, [
      button("msg-crop-step", "−", function () { step(-ZSTEP); }, { "aria-label": t("msg_crop_out"), "data-k": "zoomout", "aria-disabled": off }),
      zoom,
      button("msg-crop-step", "+", function () { step(ZSTEP); }, { "aria-label": t("msg_crop_in"), "data-k": "zoomin", "aria-disabled": off }),
      button("msg-crop-reset", t("msg_crop_reset"), function () {
        if (pic.sending) return;
        c.z = 1;
        c.cx = c.w / 2;
        c.cy = c.h / 2;
        clampCrop(c);
        draw();
        said.textContent = t("msg_crop_middle");
      }, { "data-k": "reset", "aria-disabled": off })
    ])];
  }

  /* The photo being cropped goes, and the decoded picture with it. */
  function dropPic() {
    var im = V.pic && V.pic.img;
    V.pic = V.picNote = null;
    if (im) Promise.resolve().then(function () { im.src = ""; });
  }

  /* A photo longer than HOLD is held at that size and the original goes at once: the crop works in
     whatever pixels the held photo has, and 2048 still gives far more than the 256 that goes up, even
     zoomed all the way in. Otherwise one crop holds a hundred megapixel bitmap for the session. */
  function hold(pic0) {
    if (Math.max(pic0.naturalWidth, pic0.naturalHeight) <= HOLD) return Promise.resolve(pic0);
    return shrink(pic0, HOLD, [0.92], 9e9).then(function (r) {
      pic0.src = "";
      return dataUrl(r.b);
    }).then(function (u) {
      var small = new root.Image();
      return new Promise(function (ok, no) {
        small.onload = ok;
        small.onerror = no;
        small.src = u;
      }).then(function () { return small; });
    });
  }

  function pickedPic(e) {
    var input = e.target, f = input.files && input.files[0];
    input.value = "";
    if (!f) return;
    V.pic = { busy: true };
    V.picNote = null;
    refresh();
    decode(f).then(hold).then(function (pic0) {
      if (!V || !V.pic) {
        pic0.src = "";
        return;
      }
      V.pic = { img: pic0, crop: cropStart(pic0.naturalWidth, pic0.naturalHeight), id: P.randomId() };
      refresh();
      quietFocus(doc.querySelector('#app [data-k="crop"]'));
      // The circle is no use with its buttons under the fold: bring the whole tool onto the screen.
      var btns = doc.querySelector("#app .msg-pic-btns");
      if (btns && btns.scrollIntoView) btns.scrollIntoView({ block: "nearest" });
    }, function () {
      if (!V) return;
      V.pic = null;
      V.picNote = "msg_bad_photo";
      refresh();
    });
  }

  /* Exactly what is in the circle is what goes up. The same circle sent again after a lost answer
     keeps its client_req_id, so that picture is stored once (docs/API.md 15.7). A circle she moved
     after a failed try is a different picture and takes a new id, or the backend would answer the
     first picture's key and everybody else would keep seeing the old crop. It costs one change. */
  function usePic() {
    var pic = V.pic, token = P.state.token;
    if (!pic || pic.sending || !pic.img) return;
    pic.sending = true;
    V.picNote = null;
    refresh();
    cropPic(pic.img, pic.crop).then(function (b64) {
      if (!V || token !== P.state.token) return;
      if (pic.sent && pic.sent !== b64) pic.id = P.randomId();
      pic.sent = b64;
      return P.api("profile_photo_set", { token: token, photo: b64, client_req_id: pic.id }).then(function (res) {
        if (!V || token !== P.state.token) return;
        pic.sending = false;
        if (res.ok && KEY.test(res.avatar || "")) {
          keep(V.av, V.avKeys, AV, res.avatar, JPEG + b64);
          var me = V.list.me = V.list.me || {};
          me.avatar = res.avatar;
          me.avatar_removed_by_office = false;
          if (typeof res.avatar_changes_left === "number") me.avatar_changes_left = res.avatar_changes_left;
          dropPic();
          V.picNote = "msg_pic_saved";
        } else if (!fatal(res)) {
          var why = errKey(res);
          if (why === "msg_bad_photo" || why === "msg_pic_limit" || why === "msg_pic_off") dropPic();
          V.picNote = why;
        }
        refresh();
        quietFocus(doc.querySelector('#app [data-k="' + (V.pic ? "use" : "pic") + '"]'));
      });
    }, function () {
      if (!V) return;
      pic.sending = false;
      V.picNote = "msg_bad_photo";
      refresh();
    });
  }

  function open(tid, hint) {
    var n = blank();
    // A tapped notice can open a chat straight from the picture screen (0.3.8): the photo goes with it.
    dropPic();
    ["th", "msgs", "older", "photo", "note", "orig", "menu", "below", "readTo", "readSent", "want", "view", "busy", "hotAt", "wa"].forEach(function (k) { V[k] = n[k]; });
    V.tid = tid;
    V.hint = hint || {};
    zeroUnread(tid);
    shut(tid);
    P.go("chat");
  }

  /* A chat that opens closes its notices already on the phone (only with the service worker). */
  function shut(tid) {
    try {
      var sw = root.navigator.serviceWorker;
      if (sw && sw.controller) {
        sw.ready.then(function (r) { return r.getNotifications({ tag: "ccc-" + tid }); }).then(function (l) {
          arr(l).forEach(function (x) { x.close(); });
        }, function () {});
      }
    } catch (e) { /* nothing to close */ }
  }

  /* A thread from a tapped notice: with the list's hint when the list has it. */
  function openPending() {
    var id = V.pend, L = V.list, hint = {};
    V.pend = "";
    if (L.office_thread && L.office_thread.thread_id === id) hint = { kind: "own" };
    if (L.private_thread && L.private_thread.thread_id === id) hint = { kind: "priv" };
    arr(L.groups).forEach(function (g) { if (g.thread_id === id) hint = { kind: "group", name: g.name }; });
    arr(L.client_chats).forEach(function (g) { if (g.thread_id === id) hint = { kind: "client", name: g.name }; });
    arr(L.inbox && L.inbox.threads).forEach(function (p) {
      if (p.thread_id === id) hint = { kind: "direct", name: p.name, region: p.region, supervisor: p.supervisor === true, avatar: p.avatar };
    });
    open(id, hint);
  }

  /* Read now: out of the badge (a staff thread counts 1 while waiting and unread). */
  function zeroUnread(tid) {
    var L = V.list, cut = 0;
    if (!L) return;
    [L.office_thread, L.private_thread].concat(arr(L.groups), arr(L.client_chats), arr(L.inbox && L.inbox.threads)).forEach(function (x) {
      if (x && x.thread_id === tid) {
        if (x.waiting === undefined) cut += x.unread || 0;
        else if (x.waiting && x.unread > 0) cut += 1;
        x.unread = 0;
      }
    });
    L.badge = Math.max(0, (L.badge || 0) - cut);
  }

  function loadList() {
    var token = P.state.token;
    P.api("messages_list", { token: token }).then(function (res) {
      if (!V || token !== P.state.token) return;
      if (res.ok) {
        var dm = P.state.dash && P.state.dash.messages;
        V.list = res;
        V.head = Number(res.head) || 0;
        V.err = null;
        if (dm) dm.push = res.push === true;
        if (route === "messages" && V.view !== "pick" && V.view !== "group" && !midCrop()) refresh();
        return plan();
      }
      if (fatal(res)) return;
      V.err = errKey(res);
      if (route === "messages") refresh();
    });
  }

  /* again: everything on screen is read anew, so nothing hidden or erased meanwhile stays. */
  function loadThread(before, again) {
    var tid = V.tid, token = P.state.token, body = { token: token, thread_id: tid };
    if (before) body.before = before;
    if (WA) body.rx = 0; // says that this app knows reactions, receipts and typing
    V.busy = true;
    P.api("messages_thread", body).then(function (res) {
      if (!V || token !== P.state.token || V.tid !== tid) return;
      V.busy = false;
      if (!res.ok) {
        if (fatal(res)) return;
        V.note = errKey(res);
        return V.th ? drawNote() : refresh(true);
      }
      var list = arr(res.messages).filter(isMsg), first = !V.th, height = doc.documentElement.scrollHeight;
      V.th = res.thread || {};
      V.older = res.older;
      V.note = null;
      V.msgs = merge(again ? [] : V.msgs, list);
      if (WA) WA.thread(res);
      if (before) {
        refresh();
        return root.scrollBy(0, doc.documentElement.scrollHeight - height);
      }
      V.readTo = V.readSent = lastSeq();
      refresh(first);
      toBottom();
      // A thread opened a moment after its newest message is live chat already.
      var nw = list[list.length - 1];
      if (nw && clock.now() - when(nw.at).getTime() <= hotMs()) heat();
    });
  }

  function merge(a, b) {
    var seen = {};
    return a.concat(b).filter(function (m) { return !seen[m.seq] && (seen[m.seq] = 1); }).sort(function (x, y) { return x.seq - y.seq; });
  }

  function lastSeq() { return V.msgs.length ? V.msgs[V.msgs.length - 1].seq : 0; }

  function own() { return V.th ? !isGroup() && !V.th.person : V.hint.kind === "own" || V.hint.kind === "priv"; }
  function isGroup() { return /^(group|client)$/.test((V.th || V.hint).kind); }
  /* A client chat as the team sees it: labelled at the top, in the note and above the box. */
  function clientChat() { return V.tid.charAt(0) === "c" && !isClient(); }

  function chatScreen() {
    var th = V.th, person = (th && th.person) || V.hint, title, note, sub = null;
    if (own()) {
      title = t(pvt() ? "msg_priv" : "msg_office");
      note = pvt() || priv() ? "msg_office_sup" : "msg_office_cleaner";
    } else if (isGroup()) {
      title = H.pickText((th && th.name) || V.hint.name, lang());
      note = clientChat() ? "msg_client_note" : th && th.custom ? "msg_cg_note" : "msg_group_note";
      // 0.3.7: who is in the group, with their pictures. A custom group: and its settings, for the office and its admins (14.18).
      sub = th ? el("p", { class: "msg-sub" }, [th.members > 0 ? button("link-btn", t("msg_members", { n: th.members }), function (e) { members(e.currentTarget); },
        { "data-k": "mem" }) : null, WA && WA.autoButton(), th.custom && (myRole() === "office" || th.manage === true) ? button("link-btn", t("msg_cg_manage"), function () { openGroup(V.tid); }, { "data-k": "gman" }) : null]) : null;
      if (clientChat()) sub = [el("p", { class: "msg-sub" }, tag(t("msg_client_chat"), "is-client")), sub];
    } else {
      title = String(person.name || "");
      sub = el("p", { class: "page-sub msg-sub" }, [V.list.avatars ? avatar(person.avatar, title, 36) : null,
        pvt() ? tag(t("msg_priv")) : null, person.supervisor ? tag(t("msg_sup")) : null, person.region ? el("span", { text: person.region }) : null]);
      note = person.supervisor || person.office_only ? "msg_office_sup" : "msg_staff_note";
    }
    var d = V.dom = { top: el("div", { class: "msg-top" }), list: el("ol", { class: "msg-list", "aria-label": t("msg_list"), tabindex: "-1" }), note: el("div"),
      live: el("p", { class: "sr-only", "aria-live": "polite" }) };
    // Each person's own background (messages_bg.js), for the team only.
    var bg = isClient() ? null : BG, look = bg && th && bg.add(V.tid), line = Array.isArray(sub) ? sub[1] : sub;
    // Beside Members in a group, at the end of the line for a person.
    if (look && line) { line.insertBefore(look, isGroup() ? line.children[1] || null : null); look = null; }
    var out = [bg && bg.paper(V.tid), heading(title, P.backButton("messages"), [].concat(sub, el("p", { class: "page-sub", text: t(note) }), look || [])), banner(true), d.top, d.list, d.note, d.live];
    if (!th) d.list.appendChild(el("li", null, P.loading(false)));
    else if (th.can_post === true) out.push(composer());
    else out.push(WA && WA.on() ? WA.typingLine() : null, el("p", { class: "msg-ro", text: t(th.custom ? "msg_cg_ro" : "msg_ro") }));
    drawAll();
    return out;
  }

  function drawAll() { drawTop(); drawList(); drawNote(); drawComp(); }

  function drawTop() {
    var top = V.dom && V.dom.top;
    if (!top) return;
    clear(top);
    if (V.older === "more") {
      top.appendChild(button("link-btn", t("msg_earlier"), function () {
        if (!V.busy && V.msgs.length) loadThread(V.msgs[0].seq);
      }, { "data-k": "earlier" }));
    } else if (V.older === "kept") {
      top.appendChild(el("p", { class: "msg-quiet", text: t("msg_kept") }));
    }
  }

  function drawList() {
    var ol = V.dom && V.dom.list, day = "";
    if (!ol || !V.th) return;
    clear(ol);
    var all = V.msgs.concat(V.out.filter(function (o) { return o.tid === V.tid; })), who = "";
    all.forEach(function (m) {
      var d = dayText(m.at), w = m.from.you ? "" : m.from.name + "|" + m.from.role;
      if (d !== day) {
        ol.appendChild(el("li", { class: "msg-day", text: day = d }));
        who = "";
      }
      // A picture beside the first message of a run from another person (0.3.7).
      ol.appendChild(bubble(m, w && w !== who));
      who = w;
    });
    if (!all.length) ol.appendChild(el("li", { class: "msg-day", text: t("msg_empty") }));
    root.setTimeout(seen, 0);
  }

  function bubble(m, first) {
    var pending = !!m.state, mine = m.from.you === true, pics = !mine && V.list.avatars, gone = m.erased === true;
    var kids = [el("p", mine ? { class: "sr-only", text: t("msg_you") } : { class: "msg-who", text: whoLine(m) })];
    if (gone) kids.push(el("p", { class: "msg-erased", text: t("msg_erased") }));
    else if (m.photo) kids.push(pic(m));
    else if (GIF && GIF.node(m)) kids.push(GIF.node(m));
    var meta = el("div", { class: "msg-meta" }, el("span", { text: timeText(m.at) + (m.state === "sending" ? " · " + t("msg_sending") : "") }));
    var li = el("li", { class: "msg-b" + (mine ? " is-own" : "") + (pics ? " has-av" : "") + (gone ? " is-erased" : ""), tabindex: "-1", "data-seq": pending ? null : m.seq },
      [pics && first ? avatar(m.from.avatar, String(m.from.name || ""), 28) : null, el("div", { class: "msg-bub" }, kids.concat(words(m))), meta]);
    if (gone) return li; // nothing left to react to, hide, copy or translate
    if (m.state === "failed") {
      li.appendChild(el("p", { class: "msg-fail", role: "alert" }, [t("msg_not_sent"), " ",
        button("link-btn", t("msg_retry"), function () { push(m); }, { "data-k": "retry" + m.id })]));
    }
    // Hide message: the owner only (API 14.9, POP-177), which the backend says with thread.admin.
    if (!pending && V.th.admin === true) {
      var isOpen = V.menu === m.seq;
      meta.appendChild(button("msg-more", P.icon("dots"), function () {
        V.menu = isOpen ? null : m.seq;
        refresh();
        var next = doc.querySelector('#app [data-k="' + (isOpen ? "m" : "h") + m.seq + '"]');
        if (next) next.focus();
      }, { "aria-expanded": isOpen ? "true" : "false", "aria-label": named(m, "msg_more"), "data-k": "m" + m.seq }));
      if (isOpen) {
        var hideBtn = button("link-btn msg-hide", t("msg_hide"), function () { askHide(m, hideBtn); },
          { "aria-label": named(m, "msg_hide_named"), "data-k": "h" + m.seq });
        li.appendChild(hideBtn);
      }
    }
    if (WA) WA.dress(li, m, meta);
    return li;
  }

  /* In the reader's language with a switch, but the reader's own words as written first. In a group with
     Auto translate off (POP-177) everything is as written first, and the switch shows the translation. */
  function words(m) {
    if (GIF) m = GIF.rest(m);
    if (!m.text) return [];
    var L = lang(), tr = m.tr && m.tr.lang === L && typeof m.tr.text === "string" && m.tr.text ? m.tr : null;
    var flip = !!V.orig[m.seq], auto = m.from.you !== true && (!WA || WA.auto()), showTr = m.lang !== L && !!tr && auto !== flip;
    var said = showTr ? tr.text : m.text, tags = TAG && isGroup() && TAG.words(V.tid, said);
    var out = [el("p", { class: "msg-text", lang: showTr ? L : /^(en|es)$/.test(m.lang) ? m.lang : null, text: tags ? null : said }, tags || null)];
    if (m.lang !== L && !m.state) {
      out.push(tr ? button("msg-tr", t(showTr ? "msg_translated" : "msg_see_tr"), function () {
        V.orig[m.seq] = !V.orig[m.seq];
        refresh();
      }, { "data-k": "tr" + m.seq }) : el("p", { class: "msg-tr-none", text: t("msg_not_tr") }));
    }
    return out;
  }

  /* The thumbnail button in a box the photo's shape, asked for in view, 12 at a time. */
  function pic(m) {
    var key = V.tid + "|" + m.seq, url = m.state ? JPEG + m.photo.thumb : V.thumbs[key];
    if (!m.state && V.gone[key]) return el("p", { class: "msg-gone", text: t("msg_photo_gone") });
    var frame = el("span", { class: "msg-frame" }, url ? img(url, "") : el("span", { text: t("msg_photo") }));
    if (m.photo.w > 0 && m.photo.h > 0) frame.style.aspectRatio = m.photo.w + " / " + m.photo.h;
    if (m.state) return el("span", { class: "msg-pic" }, frame);
    var b = button("msg-pic", frame, function () { viewer(m, b); }, { "data-pic": m.seq, "data-k": "p" + m.seq, "data-want": url ? null : "1",
      "aria-label": named(m, "msg_open_photo", { time: timeText(m.at) }) });
    return b;
  }

  function img(url, alt) {
    var i = el("img", { alt: alt, decoding: "async" });
    if (url.indexOf(JPEG) === 0) i.src = url;
    return i;
  }

  /* Thumbnails to ask for whose bubble is in or near view (after a draw, on scroll). */
  function seen() {
    var list = V && V.dom && V.dom.list, h = root.innerHeight;
    seeAv();
    if (!list || !doc.body.contains(list)) return;
    Array.prototype.forEach.call(list.querySelectorAll("[data-want]"), function (b) {
      var r = b.getBoundingClientRect();
      if (r.bottom < -200 || r.top > h + 200) return;
      b.removeAttribute("data-want");
      // Not while it is being asked for.
      var s = +b.getAttribute("data-pic");
      if (V.want.indexOf(s) < 0 && (V.asking || []).indexOf(s) < 0) V.want.push(s);
    });
    askThumbs();
  }

  function keep(map, keys, max, key, url) {
    if (!map[key]) keys.push(key);
    map[key] = url;
    while (keys.length > max) delete map[keys.shift()];
  }

  function askThumbs() {
    if (!V || V.asking || !V.want.length) return;
    var tid = V.tid, token = P.state.token, seqs = V.want.splice(0, BATCH);
    V.asking = seqs;
    P.api("messages_photo", { token: token, thread_id: tid, size: "thumb", seqs: seqs }).then(function (res) {
      if (!V || token !== P.state.token) return;
      V.asking = null;
      if (!res.ok) {
        if (!fatal(res) && res.error.reason === "VIEWS") {
          V.note = "msg_views_limit";
          drawNote();
        }
        return; // the rest are asked for the next time the list is drawn
      }
      arr(res.photos).forEach(function (p) {
        if (p && typeof p.data_url === "string" && p.data_url.indexOf(JPEG) === 0) keep(V.thumbs, V.thumbKeys, 60, tid + "|" + p.seq, p.data_url);
      });
      seqs.forEach(function (s) {
        if (!V.thumbs[tid + "|" + s]) V.gone[tid + "|" + s] = 1;
        var node = tid === V.tid && V.dom && V.dom.list.querySelector('[data-pic="' + s + '"]');
        var m = node && V.msgs.filter(function (x) { return x.seq === s; })[0];
        if (!m) return;
        var focused = doc.activeElement === node, again = pic(m);
        node.parentNode.replaceChild(again, node);
        if (focused && again.focus) quietFocus(again);
      });
      askThumbs();
    });
  }

  function openDialog(label, kids, opener, cls) {
    // A closed dialog's Back is still on its way: open after it.
    if (popping) return (queued = [label, kids, opener, cls]);
    var box = el("div", { class: "msg-dlg" + (cls || ""), role: "dialog", "aria-modal": "true", "aria-label": label, tabindex: "-1" },
      el("div", { class: "msg-dlg-card" }, kids));
    // The question is the dialog's description.
    var q = box.querySelector(".msg-dlg-q");
    if (q) {
      q.id = "msg-dlg-q";
      box.setAttribute("aria-describedby", "msg-dlg-q");
    }
    doc.body.appendChild(box);
    P.inert(true);
    dlg = { el: box, opener: opener };
    if (WA) WA.placed(box, cls);
    try {
      var st = root.history.state;
      root.history.pushState({ cccIdx: ((st && st.cccIdx) || 0) + 1, msgDlg: 1 }, "", root.location.href);
    } catch (e) { /* no history here: Escape and the buttons still close it */ }
    (box.querySelector("button") || box).focus();
  }

  function closeDialog(quiet) {
    if (!dlg) return;
    var d = dlg, o = d.opener, st = root.history.state;
    dlg = null;
    d.el.parentNode.removeChild(d.el);
    P.inert(false);
    if (st && st.msgDlg) {
      popping = true;
      root.setTimeout(popped, 600);
      root.history.back();
    }
    if (o && !doc.body.contains(o)) o = doc.querySelector('#app [data-k="' + o.getAttribute("data-k") + '"]');
    if (!quiet && o) o.focus();
  }

  function popped() {
    var q = queued;
    popping = false;
    queued = null;
    if (q) openDialog.apply(null, q);
  }

  function dialogKeys(e) {
    if (!dlg) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeDialog();
    } else if (e.key === "Tab") {
      var all = dlg.el.querySelectorAll("button"), first = all[0], last = all[all.length - 1], a = doc.activeElement;
      var out = !dlg.el.contains(a) || a === dlg.el;
      if (e.shiftKey ? a === first || out : a === last || out) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  }

  function dialogButtons(yes, yesCls, onYes) {
    return el("div", { class: "msg-dlg-btns" }, [button("btn " + yesCls, yes, onYes),
      button("btn btn-secondary", t("msg_cancel"), function () { closeDialog(); })]);
  }

  function viewer(m, opener) {
    var name = named(m, "msg_viewer"), key = V.tid + "|" + m.seq, token = P.state.token;
    var status = el("p", { class: "msg-quiet", role: "status", text: t("msg_loading_photo") }), frame = el("div", { class: "msg-view" });
    openDialog(name, [el("h2", { class: "msg-h2", text: name }), status, frame,
      button("btn btn-secondary", t("close"), function () { closeDialog(); })], opener, " is-viewer");
    function show(url) {
      status.textContent = "";
      frame.appendChild(img(url, name));
    }
    if (V.fulls[key]) return show(V.fulls[key]);
    P.api("messages_photo", { token: token, thread_id: V.tid, size: "full", seqs: [m.seq] }).then(function (res) {
      if (!V || token !== P.state.token || !doc.body.contains(frame)) return;
      var p = res.ok && arr(res.photos)[0];
      if (p && typeof p.data_url === "string" && p.data_url.indexOf(JPEG) === 0) {
        keep(V.fulls, V.fullKeys, 3, key, p.data_url);
        show(p.data_url);
      } else if (res.ok || !fatal(res)) {
        status.textContent = t(res.ok ? "msg_photo_gone" : errKey(res));
      }
    });
  }

  /* Who is in this group (0.3.7): office first, then supervisors, then everyone else. No ids. */
  function members(opener) {
    var tid = V.tid, token = P.state.token, list = el("ul", { class: "msg-rows msg-mems" }, el("li", null, P.loading(false)));
    var head = t("msg_members_head");
    // A client chat: the office changes who is in it on the Clients screen, which opens on this chat.
    var change = tid.charAt(0) === "c" && myRole() === "office" ? button("btn btn-primary", t("msg_client_people"), function () {
      closeDialog(true);
      // Closing the list goes back one step in the history, so the next screen waits for that.
      (function go() {
        if (popping) return root.setTimeout(go, 30);
        P.state.editClientChat = tid;
        P.go("clients");
      })();
    }) : null;
    openDialog(head, [el("h2", { class: "msg-h2", text: head }), list, change, button("btn btn-secondary", t("close"), function () { closeDialog(); })], opener);
    P.api("messages_members", { token: token, thread_id: tid }).then(function (res) {
      if (!V || token !== P.state.token || !doc.body.contains(list)) return;
      clear(list);
      if (!res.ok) return fatal(res) || list.appendChild(el("li", { class: "msg-quiet", text: t(errKey(res)) }));
      arr(res.members).forEach(function (m) {
        var name = String(m.name || ""), r = m.role === "office" ? "msg_office" : m.role === "supervisor" ? "msg_sup" : m.role === "client" && !isClient() ? "msg_client" : "";
        // A tappable picture here, so the office can open and remove a bad one without opening the person's thread.
        list.appendChild(el("li", { class: "msg-mem" }, [V.list.avatars ? avatar(m.avatar, name, 36, true) : null, el("span", { class: "msg-row-title", text: name }),
          r ? tag(t(r)) : null, m.admin === true && m.role !== "office" && V.th && V.th.custom ? tag(t("msg_cg_admin")) : null, m.you === true ? tag(t("msg_you")) : null]));
      });
      seeAv();
    });
  }

  function askHide(m, opener) {
    var q = t(m.photo ? "msg_hide_photo_q" : "msg_hide_q");
    openDialog(q, [el("p", { class: "msg-dlg-q", text: q }), dialogButtons(t("msg_hide_btn"), "msg-danger", function () {
      closeDialog();
      hide(m);
    })], opener);
  }

  function hide(m) {
    var tid = V.tid, token = P.state.token;
    P.api("messages_hide", { token: token, thread_id: tid, seq: m.seq }).then(function (res) {
      if (!V || token !== P.state.token || tid !== V.tid) return;
      var e = res.error || {};
      if (res.ok || (e.field === "seq" && e.reason === "NOT_FOUND")) return drop([m.seq], true);
      if (fatal(res)) return;
      V.note = errKey(res);
      drawNote();
    });
  }

  /* The photo of a message out of the phone's memory. */
  function noPics(m) {
    [[V.thumbs, V.thumbKeys], [V.fulls, V.fullKeys]].forEach(function (c) {
      var key = V.tid + "|" + m.seq, i = c[1].indexOf(key);
      delete c[0][key];
      if (i >= 0) c[1].splice(i, 1);
    });
  }

  /* Erased (API 14.21): the words, the translation and the photo leave the phone too, and what is open about
     the message closes. The bubble stays and says so. */
  function wipe(seqs) {
    var a = doc.activeElement, here = a && a.closest && a.closest("[data-seq]"), about = dlg && dlg.opener && dlg.opener.closest && dlg.opener.closest("[data-seq]"), n = 0;
    V.msgs.forEach(function (m) {
      if (m.erased === true || seqs.indexOf(m.seq) < 0) return;
      noPics(m);
      ["want", "rev", "asking"].forEach(function (k) { delete m[k]; });
      m.erased = true;
      m.text = m.lang = "";
      m.tr = m.photo = null;
      m.reactions = [];
      delete V.orig[m.seq];
      if (V.menu === m.seq) V.menu = null;
      if (about && +about.getAttribute("data-seq") === m.seq) closeDialog(true);
      n++;
    });
    if (!n || !V.dom) return;
    drawList();
    here = here || about;
    var next = here && V.dom.list.querySelector('[data-seq="' + here.getAttribute("data-seq") + '"]');
    if (next && doc.activeElement === doc.body) quietFocus(next);
    say(t("msg_erased"));
  }

  function say(text) {
    var live = V.dom.live;
    live.textContent = "";
    Promise.resolve().then(function () { live.textContent = text; });
  }

  /* Hidden messages off the screen; focus: to the next one, or the heading. */
  function drop(seqs, focus) {
    var at = -1;
    V.msgs = V.msgs.filter(function (m, i) {
      if (seqs.indexOf(m.seq) < 0) return true;
      if (at < 0) at = i;
      noPics(m);
      return false;
    });
    if (at < 0) return;
    drawList();
    var next = focus && V.msgs[at], node = next && V.dom.list.querySelector('[data-seq="' + next.seq + '"]');
    if (node) node.focus();
    else if (focus) focusHead();
  }

  function composer() {
    var d = V.dom;
    d.ta = el("textarea", { id: "msg-ta", class: "msg-ta", rows: 1, maxLength: 1000, "data-k": "ta", autocapitalize: "sentences",
      placeholder: t("msg_write"), "aria-describedby": "msg-count", on: { input: function () {
        V.drafts[V.tid] = d.ta.value;
        sizeBox();
        if (WA) WA.wrote(d.ta.value);
        if (d.tags) TAG.write();
      } } });
    d.ta.value = V.drafts[V.tid] || "";
    // @ tags somebody in a group or a client chat (messages_tag.js).
    d.tags = TAG && isGroup() ? TAG.list(V.tid, d.ta) : null;
    d.file = el("input", { type: "file", accept: "image/*", hidden: true, tabindex: "-1", on: { change: picked } });
    d.photo = button("msg-icon", P.icon("camera"), addPhoto, { "aria-label": t("msg_add_photo"), "data-k": "photo" });
    // GIFs, in a group or a client chat (Cristy, December 28, 2026).
    d.gif = GIF && isGroup() ? GIF.add(function () { GIF.pick(d.gif, sendGif); }) : null;
    d.send = el("button", { type: "submit", class: "btn btn-primary msg-send", "data-k": "send" });
    d.prev = el("div");
    d.count = el("p", { id: "msg-count", class: "msg-count" });
    d.off = el("p", { class: "offline-note" }, [P.icon("wifiOff"), el("span", { text: t("msg_offline_c") })]);
    d.below = button("btn btn-secondary msg-below", t("msg_below"), function () {
      V.below = false;
      drawComp();
      toBottom();
      read();
      if (d.list.lastChild) d.list.lastChild.focus();
    });
    d.band = pvt() ? el("p", { class: "msg-band" }, [P.icon("lock"), el("span", { text: t("msg_priv_band") })])
      : clientChat() ? el("p", { class: "msg-band is-client" }, [P.icon("alert"), el("span", { text: t("msg_client_band") })]) : null;
    return el("div", { class: "msg-foot" }, [WA && WA.on() ? WA.typingLine() : null, d.band, d.below, d.off, d.prev, d.tags,
      el("form", { class: "msg-comp", novalidate: true, on: { submit: function (e) {
        e.preventDefault();
        send();
      } } }, [el("label", { class: "sr-only", for: "msg-ta", text: t("msg_write") }), d.photo, d.gif, d.ta, d.send]),
      d.count, d.file]);
  }

  function drawComp() {
    var d = V.dom, ph = V.photo, ready = !!(ph && ph.full), busy = !!(ph && ph.busy);
    if (!d || !d.ta) return;
    d.off.hidden = online();
    d.photo.hidden = !(V.th.can_photo === true);
    d.photo.disabled = !online() || busy || ready;
    d.send.disabled = !online() || busy;
    if (d.gif) d.gif.disabled = !online();
    clear(d.send);
    d.send.appendChild(P.icon("send"));
    // Under 360 px only the icon shows (messages.css).
    d.send.appendChild(el("span", { class: "msg-send-label", text: t(ready ? "msg_send_photo" : "msg_send") }));
    clear(d.prev);
    if (busy) {
      d.prev.appendChild(el("p", { class: "msg-quiet", role: "status" }, [el("span", { class: "spinner", "aria-hidden": "true" }), " ", t("msg_preparing")]));
    } else if (ready) {
      var line = own() ? t(pvt() || priv() ? "msg_photo_sup" : "msg_photo_cleaner") : "";
      d.prev.appendChild(el("div", { class: "msg-prev" }, [el("span", { class: "msg-frame is-prev" }, img(JPEG + ph.thumb, t("msg_photo"))),
        el("div", null, [line ? el("p", { class: "msg-prev-line", text: line }) : null, button("link-btn", t("msg_remove_photo"), function () {
          V.photo = null;
          drawComp();
          d.photo.focus();
        }, { "data-k": "rmphoto" })])]));
    }
    d.below.hidden = !V.below;
    sizeBox();
  }

  /* The counter from 900; the box grows where field-sizing is missing. */
  function sizeBox() {
    var d = V.dom, n = d.ta.value.length;
    d.count.textContent = n >= 900 ? t("msg_count", { n: n }) : "";
    d.count.hidden = n < 900;
    if (!(root.CSS && CSS.supports && CSS.supports("field-sizing", "content"))) {
      d.ta.style.height = "auto";
      d.ta.style.height = Math.min(d.ta.scrollHeight + 4, 170) + "px";
    }
  }

  function drawNote() {
    var n = V.dom && V.dom.note;
    if (!n) return;
    clear(n);
    notes().forEach(function (x) { n.appendChild(x); });
  }

  /* In a group the photo rule comes first, every time. */
  function addPhoto() {
    var d = V.dom;
    if (!isGroup()) return d.file.click();
    openDialog(t("msg_add_photo"), [el("p", { class: "msg-dlg-q", text: t("msg_group_photo") }), dialogButtons(t("msg_choose"), "btn-primary", function () {
      closeDialog();
      d.file.click();
    })], d.photo);
  }

  function picked(e) {
    var input = e.target, file = input.files && input.files[0], tid = V.tid;
    if (!file) return;
    V.photo = { busy: true };
    V.note = null;
    drawAll();
    prepare(file).then(function (ph) {
      if (!V || V.tid !== tid) return;
      V.photo = ph;
      drawComp();
      V.dom.ta.focus();
    }, function () {
      if (!V || V.tid !== tid) return;
      V.photo = null;
      V.note = "msg_bad_photo";
      drawAll();
    });
    input.value = "";
  }

  /* docs/API.md 14.14: 1600 px on white, a JPEG under 600,000 bytes, a 320 px thumbnail under 40,000. */
  function prepare(file) {
    return decode(file).then(function (pic0) {
      return shrink(pic0, 1600, [0.82, 0.72, 0.62], 600000).then(function (full) {
        return full || shrink(pic0, 1280, [0.72, 0.62], 600000);
      }).then(function (full) {
        pic0.src = "";
        if (!full) throw new Error("big");
        return shrink(full.c, 320, [0.7, 0.6], 40000).then(function (thumb) {
          if (!thumb) throw new Error("thumb");
          return Promise.all([base64(full.b), base64(thumb.b)]).then(function (b) {
            return { full: b[0], thumb: b[1], w: full.c.width, h: full.c.height };
          });
        });
      });
    });
  }

  /* The team wall (0.5.4, docs/API.md 14.14). Cristy's wall photo was blurry because the feed drew
     the 320 px thumbnail across a whole phone, and the only bigger copy was a chat sized 1600 px at
     quality 0.62 to 0.82. A wall photo is the post, edge to edge on a screen about 1170 device pixels
     wide, so it gets three files from one decode, each drawn from the one above it:
       original  up to 4096 px and 16 million pixels (what a phone can safely draw), quality 0.92
                 to 0.85, under 6,000,000 bytes. Stored, never shown.
       full      up to 2048 px, quality 0.88 to 0.85, under 1,500,000 bytes. What the feed and the
                 viewer show.
       thumb     320 px, as for Messages. Only holds the place while the full one loads.
     Every file is a fresh canvas JPEG, so no location, camera or date data goes with any of them. */
  function prepareWall(file) {
    return decode(file).then(function (pic0) {
      return shrink(pic0, 4096, [0.92, 0.88, 0.85], 6000000, 16000000).then(function (orig) {
        return orig || shrink(pic0, 3072, [0.85, 0.8], 6000000, 16000000);
      }).then(function (orig) {
        pic0.src = "";
        if (!orig) throw new Error("big");
        return shrink(orig.c, 2048, [0.88, 0.85], 1500000).then(function (full) {
          return full || shrink(orig.c, 1600, [0.85, 0.8], 1500000);
        }).then(function (full) {
          if (!full) throw new Error("big");
          return shrink(full.c, 320, [0.7, 0.6], 40000).then(function (thumb) {
            if (!thumb) throw new Error("thumb");
            return Promise.all([base64(orig.b), base64(full.b), base64(thumb.b)]).then(function (b) {
              var out = { original: b[0], full: b[1], thumb: b[2], w: full.c.width, h: full.c.height,
                          ow: orig.c.width, oh: orig.c.height };
              orig.c.width = 0;              // a 16 MP canvas is a lot of memory on an old phone
              return out;
            });
          });
        });
      });
    });
  }

  /* A picked file read with FileReader (never a blob: link) and decoded; the phone turned it upright. */
  function decode(file) {
    if (!file || file.size > 30 * 1024 * 1024) return Promise.reject(new Error("size"));
    return dataUrl(file).then(function (url) {
      var pic0 = new root.Image();
      return new Promise(function (ok, no) {
        pic0.onload = ok;
        pic0.onerror = no;
        pic0.src = url;
      }).then(function () {
        if (!pic0.naturalWidth) throw new Error("empty");
        return pic0;
      });
    });
  }

  /* A white canvas: drawing through it writes a new JPEG with no location, camera or date data. */
  function canvas(w, h) {
    var c = doc.createElement("canvas"), g = c.getContext("2d");
    c.width = w;
    c.height = h;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = "high";
    return c;
  }

  /* maxArea (optional): the most pixels, because iPhone Safari refuses a canvas over about 16.7 MP. */
  function shrink(src, max, qs, limit, maxArea) {
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, k = Math.min(1, max / Math.max(w, h));
    if (maxArea && w * h * k * k > maxArea) k = Math.sqrt(maxArea / (w * h));
    var c = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    return jpeg(c, qs, limit);
  }

  /* The first quality that fits the limit, or null. */
  function jpeg(c, qs, limit) {
    var i = 0;
    function next() {
      if (i >= qs.length) return Promise.resolve(null);
      return new Promise(function (ok) { c.toBlob(ok, "image/jpeg", qs[i++]); }).then(function (b) {
        return b && b.size <= limit ? { b: b, c: c } : next();
      });
    }
    return next();
  }

  function dataUrl(blob) {
    return new Promise(function (ok, no) {
      var r = new root.FileReader();
      r.onload = function () { ok(String(r.result)); };
      r.onerror = no;
      r.readAsDataURL(blob);
    });
  }

  function base64(blob) {
    return dataUrl(blob).then(function (u) {
      if (u.indexOf(JPEG) !== 0) throw new Error("not jpeg");
      return u.slice(JPEG.length);
    });
  }

  function send() {
    var d = V.dom, text = H.cleanDetails(d.ta.value), ph = V.photo && V.photo.full ? V.photo : null;
    if (!online()) return drawComp();
    if (!text && !ph) return d.ta.focus();
    var item = { id: P.randomId(), tid: V.tid, text: text, lang: lang(), photo: ph, at: when().toISOString(), from: { you: true } };
    V.out.push(item);
    d.ta.value = V.drafts[V.tid] = "";
    if (d.tags) TAG.shut();
    V.photo = V.note = null;
    drawAll();
    heat(); // at Send, not at the answer
    if (WA) WA.sent();
    push(item);
    toBottom();
    d.ta.focus();
  }

  /* A GIF goes on its own, so words half written in the box stay there. */
  function sendGif(url) {
    if (!V || !V.dom || !online()) return;
    var item = { id: P.randomId(), tid: V.tid, text: url, lang: lang(), photo: null, at: when().toISOString(), from: { you: true } };
    V.out.push(item);
    V.note = null;
    drawAll();
    heat();
    push(item);
    toBottom();
  }

  /* Try again keeps the client_msg_id, so the office gets it once. */
  function push(item) {
    var token = P.state.token, body = { token: token, thread_id: item.tid, text: item.text, lang: item.lang, client_msg_id: item.id };
    if (item.photo) body.photo = { full: item.photo.full, thumb: item.photo.thumb };
    item.state = "sending";
    drawList();
    P.api("messages_send", body).then(function (res) {
      if (!V || token !== P.state.token) return;
      var e = res.error || {};
      if (e.code === "NETWORK" || e.code === "SERVER") {
        item.state = "failed";
        return drawList();
      }
      V.out = V.out.filter(function (o) { return o !== item; });
      if (res.ok && isMsg(res.message)) {
        if (item.photo) keep(V.thumbs, V.thumbKeys, 60, item.tid + "|" + res.message.seq, JPEG + item.photo.thumb);
        if (item.tid !== V.tid) return;
        V.msgs = merge(V.msgs, [res.message]);
        V.readTo = V.readSent = Math.max(V.readSent, res.message.seq);
        return drawList();
      }
      // Refused: the words, and a photo that was not the problem, go back.
      if (fatal(res) || item.tid !== V.tid || !V.dom || !V.dom.ta) return;
      if (e.reason === "PHOTOS_OFF") V.th.can_photo = false;
      if (e.reason === "READ_ONLY") V.th.can_post = false;
      if (!V.dom.ta.value && !(GIF && GIF.node(item))) V.dom.ta.value = V.drafts[V.tid] = item.text;
      if (item.photo && !/PHOTOS|NOT_JPEG|TOO_LARGE/.test(e.reason || "") && e.field !== "photo") V.photo = item.photo;
      V.note = errKey(res);
      refresh(e.reason === "READ_ONLY");
    });
  }

  function atBottom() {
    var h = doc.documentElement;
    return root.innerHeight + root.scrollY >= h.scrollHeight - 120;
  }

  // V.pos: the app's own scroll, not a tap.
  function toBottom() { root.scrollTo(0, doc.documentElement.scrollHeight); V.pos = root.scrollY; }

  function read() { V.readTo = Math.max(V.readTo, lastSeq()); }

  function live() {
    return !!V && !V.off && !!V.list && inside() && V.view !== "rules" && rulesOk() && doc.visibilityState !== "hidden" && online() && !!P.state.token;
  }

  function stop() {
    if (V && V.poll.timer) clock.clear(V.poll.timer);
    if (V) V.poll.timer = 0;
  }

  /* Live chat (0.3.7, docs/API.md 15.1): messages_list.poll says how fast (fast_s 3 to 15, else never) and
     how long activity keeps a chat on screen hot (hot_s). */
  function fastMs() {
    var f = +((V.list && V.list.poll) || {}).fast_s;
    return f >= 3 && f <= 15 && f % 1 === 0 ? f * 1000 : 0;
  }
  function hotMs() {
    var s = +((V.list && V.list.poll) || {}).hot_s;
    return s >= 10 && s <= 600 ? s * 1000 : 120000;
  }
  function hot() { return route === "chat" && !!V.th && !!fastMs() && clock.now() - V.hotAt < hotMs(); }

  /* Activity in the chat on screen: the next poll comes fast_s after the previous answer. */
  function heat() {
    var p = V.poll;
    V.hotAt = clock.now();
    if (hot() && !p.busy && !(p.timer && p.wait <= fastMs())) plan();
  }

  /* The next poll by idle time (docs/API.md 14.7), or fast while hot. floor: at least this long, still pausing. */
  function plan(ms, floor) {
    stop();
    if (!live()) return;
    var p = V.poll, idle = Math.max(0, clock.now() - p.active);
    if (ms === undefined) {
      ms = hot() ? fastMs() : STEPS.filter(function (s) { return idle >= s[0]; })[0][1];
      if (!ms) {
        if (!p.paused) { p.paused = true; redrawNotes(); }
        return;
      }
      if (floor) ms = Math.max(ms, floor);
    }
    p.wait = ms;
    p.timer = clock.set(poll, ms);
  }

  /* A tap, key, focus or scroll (not the app's own): 15 s, polling at once if slowed. */
  function wake(now) {
    if (!V || !inside() || restoring) return;
    var p = V.poll, slow = p.paused || clock.now() - p.active >= STEPS[2][0];
    p.active = clock.now();
    if (p.paused) { p.paused = false; redrawNotes(); }
    if ((slow || now === true) && !p.busy) plan(0);
  }

  function redrawNotes() {
    if (route === "chat") drawNote();
    else if (V.view === "list") refresh();
  }

  function poll() {
    var p = V && V.poll;
    if (!p) return;
    p.timer = 0;
    if (!live() || p.busy) return;
    var token = P.state.token, tid = route === "chat" && V.th ? V.tid : "", body = { token: token, since: V.head };
    if (tid) body.thread_id = tid;
    if (tid && V.readTo > V.readSent) body.read = V.readTo;
    if (tid && V.wa) body.rx = V.wa.rx;
    p.busy = true;
    P.api("messages_poll", body).then(function (res) {
      if (!V || token !== P.state.token) return;
      p.busy = false;
      if (!res.ok) {
        var e = res.error || {};
        if (fatal(res)) return;
        // Too many polls this minute (0.3.7): wait as told, silently, then the normal rhythm, not fast.
        if (e.code === "RATE_LIMITED" && e.reason === "POLLS") {
          V.hotAt = 0;
          return plan(Math.max(1, Math.min(60, +e.retry_after_s || 60)) * 1000);
        }
        if (++p.fails === 3) redrawNotes();
        return plan(undefined, 60000);
      }
      var was = p.fails;
      p.fails = 0;
      if (body.read) V.readSent = Math.max(V.readSent, body.read);
      if (res.reset) {
        loadList();
        if (tid && tid === V.tid) loadThread(0, true);
      } else if (res.changed) {
        apply(res, tid);
        p.active = clock.now();
      } else {
        V.head = Number(res.head) || V.head;
        if (was >= 3) redrawNotes();
      }
      if (tid && tid === V.tid && !res.reset && WA) WA.poll(res); // after the new messages are in
      plan();
    });
  }

  /* News: the lists, the badge, and the thread on screen. */
  function apply(res, tid) {
    var L = V.list, known = {}, fresh = [], bottom = atBottom();
    V.head = Number(res.head) || V.head;
    if (res.inbox && L.inbox) res.inbox.people = L.inbox.people;
    ["office_thread", "private_thread", "inbox", "groups", "badge"].forEach(function (k) { if (res[k] != null) L[k] = res[k]; });
    // Sent only to somebody who is in one, so an answer with a badge and no key means none are left.
    if (res.badge != null) L.client_chats = arr(res.client_chats);
    if (!tid || tid !== V.tid || !V.dom) return route === "messages" && V.view === "list" && refresh();
    V.msgs.forEach(function (m) { known[m.seq] = 1; });
    arr(res.messages).filter(isMsg).forEach(function (m) { if (!known[m.seq]) fresh.push(m); });
    V.msgs = merge(V.msgs, fresh);
    drop(arr(res.hidden), false);
    if (!fresh.length) return;
    V.hotAt = clock.now(); // news in the chat on screen, from anyone: live chat (the poll plans next)
    zeroUnread(tid);
    drawList();
    var theirs = fresh.filter(function (m) { return !m.from.you && !m.erased; });
    say(theirs.length ? t("msg_live", { name: nameOf(theirs[theirs.length - 1]) }) : "");
    if (bottom) { toBottom(); read(); } else if (theirs.length) { V.below = true; drawComp(); }
  }

  /* Draws again, keeping the focus; a chat in place unless full. */
  function refresh(full) {
    if (!V || !inside()) return;
    var a = doc.activeElement, k = a && a.getAttribute && a.getAttribute("data-k");
    if (!full && route === "chat" && V.dom && doc.body.contains(V.dom.list)) drawAll();
    else P.render();
    var n = k && doc.querySelector('#app [data-k="' + k + '"]');
    if (n && n !== doc.activeElement) quietFocus(n);
  }

  function wire() {
    if (wired) return;
    wired = true;
    ["pointerdown", "keydown", "focusin"].forEach(function (ev) { doc.addEventListener(ev, wake, true); });
    doc.addEventListener("keydown", dialogKeys);
    root.addEventListener("scroll", function () {
      if (!V || !inside()) return;
      if (route !== "chat") return seeAv();
      if (root.scrollY !== V.pos) wake();
      seen();
      if (V.below && atBottom()) { V.below = false; drawComp(); read(); }
    }, { passive: true });
    // Hidden or offline: no polling. Visible or online: a poll at once.
    [[doc, "visibilitychange"], [root, "online"], [root, "offline"]].forEach(function (x) {
      x[0].addEventListener(x[1], function () {
        if (!V || !inside()) return;
        V.poll.active = clock.now();
        if (x[0] === root && !midCrop()) refresh();
        plan(0);
      });
    });
    root.addEventListener("popstate", function () {
      if (popping) popped();
      else if (dlg && !(root.history.state && root.history.state.msgDlg)) closeDialog();
    });
    var icons = P.icons;
    icons.camera = [["path", { d: "M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" }], ["circle", { cx: 12, cy: 13, r: 4 }]];
    icons.send = [["path", { d: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" }]];
    GIF = root.CCCMsgGif && root.CCCMsgGif({ el: el, button: button, open: openDialog, close: closeDialog, lang: lang, t: t });
    icons.image = [["rect", { x: 3, y: 4, width: 18, height: 16, rx: 2 }], ["circle", { cx: 8.5, cy: 9.5, r: 1.5 }], ["path", { d: "M21 16l-5-5L5 20" }]];
    BG = root.CCCMsgBg && root.CCCMsgBg({ el: el, button: button, open: openDialog, close: closeDialog, lang: lang, icon: function (k) { return P.icon(k); },
      store: function () { return H.store; }, me: function () { return (P.state.person && P.state.person.id) || ""; } });
    TAG = root.CCCMsgTag && root.CCCMsgTag({ el: el, button: button, lang: lang, now: function () { return clock.now(); }, pictures: seeAv,
      face: function (k, name) { return V.list && V.list.avatars ? face(liveKey(k), name, 28) : null; },
      changed: function () { V.drafts[V.tid] = V.dom.ta.value; sizeBox(); if (WA) WA.wrote(V.dom.ta.value); },
      redraw: function (tid) { if (V && V.tid === tid && V.dom && doc.body.contains(V.dom.list)) { var b = atBottom(); drawList(); if (b) toBottom(); } },
      api: function (action, body, done) {
        var token = body.token = P.state.token;
        P.api(action, body).then(function (res) { if (V && token === P.state.token) done(res); });
      } });
    // The tools messages_whatsapp.js works with.
    WA = root.CCCMsgWA && root.CCCMsgWA({
      V: function () { return V; }, t: t, el: el, button: button, tag: tag, named: named, avatar: function (k, n, size) { return avatar(k, n, size, true); }, pictures: seeAv,
      open: openDialog, close: closeDialog, yesNo: dialogButtons, focus: quietFocus, errKey: errKey, fatal: fatal, change: groupChange,
      loading: function () { return P.loading(false); }, me: function () { return P.state.person && P.state.person.id; },
      warm: function (now) { if (now) heat(); else V.hotAt = clock.now(); },
      note: function (key) { V.note = key; drawNote(); },
      now: function () { return clock.now(); }, store: function () { return H.store; }, wipe: wipe, isGroup: isGroup,
      // The words change their length: whoever was at the newest message stays there.
      redraw: function (said) { var b = atBottom(); V.orig = {}; refresh(); if (b) toBottom(); say(said); },
      api: function (action, body, done) {
        var token = body.token = P.state.token;
        P.api(action, body).then(function (res) { if (done && V && token === P.state.token) done(res); });
      }
    });
    icons.dots = [5, 12, 19].map(function (x) { return ["circle", { cx: x, cy: 12, r: 1.6 }]; });
  }

  function screen(r) {
    P = P || root.CCCPortal;
    H = H || root.CCCHelpers;
    wire();
    route = r;
    V = V || blank();
    var body, cls = V.view;
    // A tapped notice (0.3.7): open that thread once the list is in.
    if (P.state.openThread) {
      V.pend = P.state.openThread;
      P.state.openThread = "";
    }
    if (V.fresh) {
      V.fresh = V.off = false;
      V.poll.active = clock.now();
      V.poll.paused = false;
      V.poll.fails = 0;
      loadList();
    }
    if (V.off) {
      cls = "off";
      body = [heading(t("msg_title"), P.backButton("home")), P.msgBox("info", "info", t("msg_off"))];
    } else if (!rulesOk() || V.view === "rules") {
      cls = "rules";
      body = rulesScreen();
    } else if (V.view === "group" && V.grp && V.list) {
      cls = "group";
      body = groupScreen();
    } else if (r === "chat" && V.tid) {
      cls = "chat";
      if (!V.th && !V.busy) loadThread();
      body = chatScreen();
    } else if (r === "chat") {
      Promise.resolve().then(function () { if (route === "chat" && V && !V.tid) P.go("messages", true); });
      body = [P.loading(false)];
    } else if (!online() && !V.list) {
      body = [heading(t("msg_title"), P.backButton("home")), banner(false), P.msgBox("wait", "wifiOff", t("msg_offline"))];
    } else {
      V.dom = null;
      if (V.pend && V.list && r === "messages") {
        V.view = cls = "list";
        Promise.resolve().then(function () { if (V && V.pend && route === "messages") openPending(); });
      }
      body = V.view === "pick" && V.list && V.list.inbox ? pickScreen() : V.view === "me" && V.list ? meScreen() : listScreen();
    }
    if (!V.poll.timer && !V.poll.busy) plan();
    root.setTimeout(seeAv, 0);
    return el("div", { class: "msg is-" + cls + (cls === "chat" && BG && !isClient() && BG.now(V.tid) ? " has-bg" : "") }, body);
  }

  root.CCCMsg = {
    screen: screen,
    /* 0.5.0: the team wall takes photos the same way Messages does, through this one function,
       rather than carrying a second copy of the shrink and encode pipeline. One pipeline means one
       set of size caps, one JPEG path and one thing to fix when a phone does something odd. The
       wall asks for this bundle only when somebody actually attaches a photo. */
    preparePhoto: prepare,
    /* 0.5.4: the same decode, canvas and JPEG path with the wall's own sizes, so a wall photo is
       sharp on a phone and its full size original is kept (see prepareWall). */
    prepareWallPhoto: prepareWall,
    /* Outside Messages polling stops and home gets the badge. */
    route: function (r) {
      var was = inside(), other = r !== route;
      route = r;
      if (!V) return;
      // The phone's own Back closes the group settings, like the button.
      if (other && V.view === "group") { V.view = "list"; V.grp = null; }
      if (r !== "chat") V.dom = null;
      if (r !== "chat") V.hotAt = 0;
      if (inside()) {
        V.fresh = V.fresh || !was;
        return;
      }
      stop();
      // The photo goes the moment she leaves, the same promise Cancel makes (0.3.8).
      dropPic();
      closeDialog(true);
      V.below = false;
      if (V.list && typeof V.list.badge === "number") P.setBadge(V.list.badge);
    },
    /* Sign out: everything goes. */
    reset: function () {
      stop();
      closeDialog(true);
      V = null;
    },
    /* A notice arrived while Messages is on screen (0.3.7). The chat on screen checks at once and is live
       again. Anything else waits a random moment under 3 seconds, so one announcement to everybody does
       not make every open app call the backend in the same instant (docs/API.md 15.12). */
    pushed: function (open) {
      var p = V && V.poll;
      if (!V || !inside()) return;
      if (route === "chat" && open === V.tid) {
        V.hotAt = clock.now();
        return wake(true);
      }
      p.active = clock.now();
      if (p.paused) { p.paused = false; redrawNotes(); }
      if (!p.busy) plan(1 + Math.floor(Math.random() * 3000));
    },
    clock: clock,
    errKey: errKey,
    prepare: prepare,
    makePic: makePic,
    /* 0.3.8, for the tests: the crop in the photo's own pixels, with no screen in the way. */
    crop: { load: decode, start: cropStart, side: cropSide, clamp: clampCrop, zoom: cropZoom, make: cropPic },
    initials: initials,
    debug: function () {
      return V && { tid: V.tid, poll: V.poll, thumbs: V.thumbKeys.slice(), fulls: V.fullKeys.slice(), dialog: !!dlg, hot: hot(),
        avatars: V.avKeys.slice(), pend: V.pend, crop: (V.pic && V.pic.crop) || null };
    }
  };
})(window);
