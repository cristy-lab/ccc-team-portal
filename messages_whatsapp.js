/* CCC Team Portal Messages, POP-177 (Cristy, December 23, 2026): hold a message to react or erase it, read
 * receipts, who is typing, Auto translate, and the admins of a custom group. Contract: docs/API.md 14.18 to 14.22. Loaded before messages.js,
 * which hands over its own tools (x) and calls in at a few places. Everything here waits for an answer with
 * "live" in it, so a backend from before POP-177 shows none of it. Text only via textContent. */
(function (root) {
  "use strict";

  // The six the backend takes, in its order (apps-script/MessagesLive.gs).
  var EMOJI = ["\uD83D\uDC4D", "\u2764\uFE0F", "\uD83D\uDE02", "\uD83D\uDE2E", "\uD83D\uDE22", "\uD83D\uDE4F"];
  var HOLD_MS = 450, SLOP = 10, PING_MS = 5000, TYPING_MS = 9000;

  root.CCCMsgWA = function (x) {
    var doc = root.document, t = x.t, el = x.el, button = x.button;
    var press = null, swallow = false, touch = false, spot = null;

    /* The state of the chat on screen, kept in V.wa and gone with the chat: rx (the last reaction change
       known), seen, who types, and when this phone last said that it types. */
    function W() { return x.V() && x.V().wa; }
    function find(seq) { return x.V().msgs.filter(function (m) { return m.seq === seq; })[0]; }
    function node(seq) { var d = x.V().dom; return d && d.list.querySelector('[data-seq="' + seq + '"]'); }
    function icon(cls, d) {
      var NS = "http://www.w3.org/2000/svg", s = doc.createElementNS(NS, "svg"), p = doc.createElementNS(NS, "path");
      s.setAttribute("viewBox", "0 0 24 24");
      s.setAttribute("class", cls);
      s.setAttribute("aria-hidden", "true");
      p.setAttribute("d", d);
      s.appendChild(p);
      return s;
    }

    /* ---- What the answers carry ---- */

    function known(list) { return Array.isArray(list) ? list.filter(function (r) { return r && EMOJI.indexOf(r.emoji) >= 0 && r.n > 0; }) : []; }

    /* An older answer that comes late never undoes a newer one. */
    function put(m, rev, list) {
      if (!m || !(rev >= (m.rev || 0))) return;
      m.rev = rev;
      m.reactions = known(list);
    }

    /* A page of the thread. The first one starts it all. For a later one rx stays, so nothing is skipped. */
    function thread(res) {
      var V = x.V(), l = res.live;
      if (!l) return;
      (res.messages || []).forEach(function (m) { put(find(m.seq), m.rev, m.reactions); });
      if (!V.wa) V.wa = { rx: Number(l.rx) || 0, typing: [], pinged: 0, timer: 0 };
      V.wa.seen = l.seen || { some: 0, all: 0 };
      // How far the phone's clock is from the server's, so the menu goes by the server's time.
      var e = res.thread && res.thread.erase, at = e ? Date.parse(e.now) : NaN;
      V.wa.skew = isNaN(at) ? 0 : at - x.now();
      types(l.typing);
    }

    function poll(res) {
      var w = W(), l = res.live, news = false;
      if (!w || !l || !x.V().dom) return;
      (l.reactions || []).forEach(function (r) {
        var m = find(r.seq);
        if (!m || m.erased) return;
        put(m, r.rev, r.reactions);
        news = true;
        pills(m);
      });
      w.rx = Number(l.rx) || 0;
      if (Array.isArray(l.erased) && l.erased.length) x.wipe(l.erased);
      if (l.seen && (l.seen.some !== w.seen.some || l.seen.all !== w.seen.all)) {
        w.seen = l.seen;
        x.V().msgs.forEach(function (m) {
          var li = m.from.you === true && node(m.seq), old = li && li.querySelector(".msg-tick");
          if (old) old.parentNode.replaceChild(tick(m), old);
        });
      }
      types(l.typing);
      if (news || w.typing.length) x.warm();
    }

    /* ---- Typing ---- */

    function types(names) {
      var w = W();
      w.typing = Array.isArray(names) ? names.map(String) : [];
      root.clearTimeout(w.timer);
      // Nobody types for ever: with no answer in time the line goes by itself.
      if (w.typing.length) w.timer = root.setTimeout(function () { w.typing = []; line(); }, TYPING_MS);
      line();
    }

    function line() {
      var w = W(), d = x.V() && x.V().dom, n = w ? w.typing : [];
      if (!d || !d.typing) return;
      d.typing.hidden = !w;
      var said = !n.length ? "" : n.length === 1 ? t("msg_typing", { name: n[0] }) :
        n.length === 2 ? t("msg_typing_2", { a: n[0], b: n[1] }) : t("msg_typing_n", { n: n.length });
      if (d.typing.textContent !== said) d.typing.textContent = said;
    }

    function typingLine() {
      var p = x.V().dom.typing = el("p", { class: "msg-typing", role: "status" });
      line();
      return p;
    }

    /* The box changed: say so at most every few seconds, and once when it is empty again. */
    function wrote(text) {
      var w = W(), now = Date.now(), on = !!text.trim();
      if (!w || root.navigator.onLine === false) return;
      if (on ? now - w.pinged < PING_MS : !w.pinged) return;
      w.pinged = on ? now : 0;
      if (on) x.warm(true);
      // Nothing waits for it, and a lost one changes nothing.
      x.api("messages_typing", { thread_id: x.V().tid, on: on });
    }
    function sent() { if (W()) W().pinged = 0; }

    /* ---- The bubble: pills, ticks, the button and the hold ---- */

    /* What this person sees: their own tap at once, over what the backend said last. */
    function shown(m) {
      var list = (m.reactions || []).map(function (r) { return { emoji: r.emoji, n: r.n, you: r.you === true }; });
      if (m.want === undefined) return list;
      list.forEach(function (r) { if (r.you) { r.n--; r.you = false; } });
      if (m.want) {
        var r = list.filter(function (o) { return o.emoji === m.want; })[0];
        if (!r) list.push(r = { emoji: m.want, n: 0 });
        r.n++;
        r.you = true;
      }
      return list.filter(function (o) { return o.n > 0; }).sort(function (a, b) { return EMOJI.indexOf(a.emoji) - EMOJI.indexOf(b.emoji); });
    }
    function mine(m) { var r = shown(m).filter(function (o) { return o.you; })[0]; return r ? r.emoji : ""; }

    function pillRow(m) {
      var list = shown(m);
      return el("div", { class: "msg-pills", hidden: !list.length }, list.map(function (r) {
        var b = button("msg-pill" + (r.you ? " is-you" : ""), [el("span", { class: "msg-emo", "aria-hidden": "true", text: r.emoji }), el("span", { "aria-hidden": "true", text: String(r.n) })],
          function () { sheet(m, b, false); }, { "aria-label": t(r.you ? "msg_rx_pill_you" : "msg_rx_pill", { emoji: name(r.emoji), n: r.n }), "aria-haspopup": "dialog",
            "data-k": "pl" + m.seq + "e" + EMOJI.indexOf(r.emoji) });
        return b;
      }));
    }
    function name(e) { return t("msg_rx_" + EMOJI.indexOf(e)); }

    /* Only the pills are drawn again, so the chat never jumps and the focus stays. */
    function pills(m) {
      var li = node(m.seq), old = li && li.querySelector(".msg-pills");
      if (!old) return;
      var k = old.contains(doc.activeElement) && doc.activeElement.getAttribute("data-k"), now = pillRow(m);
      old.parentNode.replaceChild(now, old);
      if (k) x.focus(now.querySelector('[data-k="' + k + '"]') || li.querySelector(".msg-smile"));
    }

    /* One check: sent. Two: somebody read it. Two in blue: everybody did, or in a chat with one person, they did. */
    function tick(m) {
      var s = W().seen, all = m.seq <= s.all, some = all || m.seq <= s.some;
      return el("span", { class: "msg-tick" + (all ? " is-all" : some ? " is-some" : "") }, [
        icon("", some ? "M2 13l4 4L15.5 7M10.5 15.5L12 17l9.5-10" : "M5 13l4 4L19 7"),
        el("span", { class: "sr-only", text: t(all ? "msg_seen_all" : some ? "msg_seen_some" : "msg_seen_no") })]);
    }

    function dress(li, m, meta) {
      if (!W() || m.state) return;
      li.insertBefore(pillRow(m), meta);
      if (m.from.you === true) meta.appendChild(tick(m));
      var b = button("msg-smile", icon("", "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM8.5 14.5c1.8 2.3 5.2 2.3 7 0M9 9.6v.1M15 9.6v.1"), function () { bar(m, b); },
        { "aria-label": x.named(m, "msg_rx_add"), "aria-haspopup": "dialog", "data-k": "rx" + m.seq });
      meta.appendChild(b);
      hold(li.querySelector(".msg-bub"), m);
    }

    /* Hold with a finger or a pen. A mouse keeps selecting text and has the button. */
    function hold(bub, m) {
      function off() { if (press) root.clearTimeout(press.timer); press = null; }
      bub.addEventListener("pointerdown", function (e) {
        off();
        touch = e.pointerType !== "mouse";
        if (!touch || e.isPrimary === false) return;
        press = { x: e.clientX, y: e.clientY, timer: root.setTimeout(function () {
          press = null;
          var li = x.V() && x.V().dom && node(m.seq);
          if (!li) return;
          swallow = true; // the finger still has to come up, and that is not a tap on what is under it
          bar(m, li.querySelector(".msg-smile"));
        }, HOLD_MS) };
      });
      bub.addEventListener("pointermove", function (e) {
        if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) off();
      });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { bub.addEventListener(ev, off); });
      bub.addEventListener("contextmenu", function (e) { if (touch) e.preventDefault(); });
    }
    doc.addEventListener("pointerdown", function () { swallow = false; }, true);
    doc.addEventListener("click", function (e) {
      if (!swallow || !e.detail) return; // a key press on a button has no detail
      swallow = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    /* ---- The floating bar ---- */

    function bar(m, opener) {
      var now = mine(m), li = node(m.seq), words = li && li.querySelector(".msg-text");
      var row = el("div", { class: "msg-bar", role: "group", "aria-label": t("msg_rx_pick") }, EMOJI.map(function (e) {
        return button("msg-bar-e", el("span", { class: "msg-emo", "aria-hidden": "true", text: e }), function () {
          x.close();
          react(m, mine(m) === e ? "" : e);
        }, { "aria-label": name(e), "aria-pressed": e === now ? "true" : "false" });
      }));
      row.addEventListener("keydown", function (e) {
        var all = Array.prototype.slice.call(row.children), i = all.indexOf(doc.activeElement);
        var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
        if (to === undefined || i < 0) return;
        e.preventDefault();
        all[(to + all.length) % all.length].focus();
      });
      spot = li && li.querySelector(".msg-bub");
      x.open(t("msg_rx_pick"), [row, el("div", { class: "msg-acts" }, [
        words ? button("msg-act", t("msg_copy"), function (e) { copy(words.textContent, e.currentTarget); }) : null,
        m.from.you === true || shown(m).length ? button("msg-act", t(m.from.you === true ? "msg_info" : "msg_rx_who"), function () {
          x.close(true);
          sheet(m, opener, m.from.you === true);
        }) : null,
        mayErase(m) ? button("msg-act msg-danger-text", t("msg_erase"), function () { x.close(true); askErase(m, opener); }, { "data-k": "er" + m.seq }) : null])], opener, " is-bar");
    }

    /* ---- Erase (API 14.21) ---- */

    /* Only what the menu offers. The backend decides, by its own clock and the time it saved. */
    function mayErase(m) {
      var e = x.V().th && x.V().th.erase, s = e ? Number(m.from.you === true ? e.own_s : e.any_s) || 0 : 0;
      return s > 0 && !m.erased && !m.state && x.now() + (W().skew || 0) - Date.parse(m.at) <= s * 1000;
    }

    function askErase(m, opener) {
      var q = t("msg_erase_q");
      x.open(q, [el("p", { class: "msg-dlg-q", text: q }), x.yesNo(t("msg_erase_btn"), "msg-danger", function () {
        x.close();
        erase(m);
      })], opener);
    }

    function erase(m) {
      var tid = x.V().tid;
      x.api("messages_erase", { thread_id: tid, seq: m.seq }, function (res) {
        if (tid !== x.V().tid) return;
        if (res.ok) return x.wipe([m.seq]);
        if (x.fatal(res)) return;
        x.note({ TOO_LATE: "msg_erase_late", NOT_YOURS: "msg_erase_not", NOT_FOUND: "msg_rx_gone" }[res.error.reason] || x.errKey(res));
      });
    }

    /* ---- Auto translate, on every group (API 14.22) ----
       The translation came with the message, so this only says which of the two is drawn first. On unless
       this person turned it off in this group. Kept on this phone: the ids of the groups where it is off. */

    function autoKey() { return "ccc.msgtr:" + (x.me() || ""); }
    function offIn() { return String(x.store().get(autoKey()) || "").split(",").filter(Boolean); }
    function auto() { return !x.isGroup() || offIn().indexOf(x.V().tid) < 0; }

    function autoButton() {
      var b = button("msg-auto", [icon("", "M3 5h10M8 3v2M11 5c-1 4-4 7-7.5 8.5M5.5 8c1 2.5 3 4.5 6 5.5M12 21l4.5-10L21 21M13.5 18h6"), el("span", { text: t("msg_auto") }), el("span", { class: "msg-auto-sw", "aria-hidden": "true" })], function () {
        var on = !auto(), tid = x.V().tid, off = offIn().filter(function (id) { return id !== tid; });
        x.store().set(autoKey(), (on ? off : off.concat(tid).slice(-200)).join(","));
        b.setAttribute("aria-checked", on ? "true" : "false");
        x.redraw(t(on ? "msg_auto_on" : "msg_auto_off"));
      }, { role: "switch", "aria-checked": auto() ? "true" : "false", "data-k": "auto" });
      return b;
    }

    /* Called once the dialog is on the page: a tap beside it closes it, and the bar goes next to its bubble. */
    function placed(box, cls) {
      if (!/is-(bar|sheet)/.test(cls || "")) return;
      box.addEventListener("click", function (e) { if (e.target === box) x.close(); });
      root.setTimeout(x.pictures, 0);
      if (cls !== " is-bar" || !spot || !doc.body.contains(spot)) return;
      var card = box.firstChild, r = spot.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, own = !!spot.closest(".is-own");
      var top = r.top - h - 8;
      if (top < 8) top = r.bottom + 8;
      card.style.top = Math.max(8, Math.min(top, root.innerHeight - h - 8)) + "px";
      card.style.left = Math.max(8, Math.min(own ? r.right - w : r.left, doc.documentElement.clientWidth - w - 8)) + "px";
    }

    function copy(text, b) {
      function done(ok) {
        b.textContent = t(ok ? "msg_copied" : "msg_copy_no");
        root.setTimeout(function () { if (doc.body.contains(b)) x.close(); }, 900);
      }
      function old() {
        var ta = el("textarea", { class: "sr-only", readonly: true }), ok = false;
        ta.value = text;
        b.parentNode.appendChild(ta);
        ta.select();
        try { ok = doc.execCommand("copy"); } catch (e) { /* refused */ }
        ta.parentNode.removeChild(ta);
        b.focus();
        done(ok);
      }
      var c = root.navigator.clipboard;
      if (c && c.writeText) c.writeText(text).then(function () { done(true); }, old);
      else old();
    }

    /* On screen at once. One call at a time for a message, and the last tap wins. */
    function react(m, emoji) {
      var tid = x.V().tid;
      m.want = emoji;
      pills(m);
      if (m.asking) return;
      m.asking = true;
      (function ask() {
        var want = m.want;
        x.api("messages_react", { thread_id: tid, seq: m.seq, emoji: want }, function (res) {
          if (res.ok && m.want !== want) return put(m, res.rev, res.reactions), ask();
          m.asking = false;
          delete m.want;
          if (res.ok) put(m, res.rev, res.reactions);
          if (tid !== x.V().tid || !x.V().dom || m.erased) return;
          if (!res.ok && x.fatal(res)) return;
          pills(m);
          if (!res.ok) x.note(res.error.reason === "REACTIONS" ? "msg_rx_limit" : res.error.reason === "NOT_FOUND" ? "msg_rx_gone" : x.errKey(res));
        });
      })();
    }

    /* ---- Who reacted, and for your own message who read it ---- */

    function sheet(m, opener, info) {
      var head = t(info ? "msg_info" : "msg_rx_head"), body = el("div", { class: "msg-who-list" }, x.loading());
      x.open(head, [el("h2", { class: "msg-h2", text: head }), body, button("btn btn-secondary", t("close"), function () { x.close(); })], opener, " is-sheet");
      x.api("messages_info", { thread_id: x.V().tid, seq: m.seq }, function (res) {
        // Drawn also when the sheet is not up yet: it waits for the menu before it to close.
        while (body.firstChild) body.removeChild(body.firstChild);
        if (!res.ok) return x.fatal(res) || body.appendChild(el("p", { class: "msg-quiet", text: t(res.error.reason === "NOT_FOUND" ? "msg_rx_gone" : x.errKey(res)) }));
        function person(p, emoji) {
          var who = p.name ? String(p.name) : t("msg_cg_left");
          return el("li", { class: "msg-mem" }, [x.avatar(p.avatar, who, 36), el("span", { class: "msg-row-title", text: who }), p.you === true ? x.tag(t("msg_you")) : null,
            emoji && p.you === true ? button("link-btn msg-rx-off", t("msg_rx_off"), function () { x.close(); react(m, ""); }) : null,
            emoji ? el("span", { class: "msg-emo", role: "img", "aria-label": name(emoji), text: emoji }) : null]);
        }
        function part(label, list) {
          if (label) body.appendChild(el("h3", { class: "msg-h3", text: label }));
          body.appendChild(el("ul", { class: "msg-rows msg-mems" }, list));
        }
        var rows = [];
        known((res.reactions || []).map(function (r) { return { emoji: r.emoji, n: r.people.length, people: r.people }; })).forEach(function (r) {
          r.people.forEach(function (p) { rows.push(person(p, r.emoji)); });
        });
        if (info) {
          var read = res.read_by || [], not = res.not_read || [];
          part(t("msg_read_by", { n: read.length }), read.length ? read.map(function (p) { return person(p); }) : [el("li", { class: "msg-quiet", text: t("msg_read_none") })]);
          if (not.length) part(t("msg_not_read", { n: not.length }), not.map(function (p) { return person(p); }));
        }
        if (rows.length) part(info ? t("msg_rx_n", { n: rows.length }) : "", rows);
        else if (!info) body.appendChild(el("p", { class: "msg-quiet", text: t("msg_rx_none") }));
        x.pictures();
      });
    }

    /* ---- Group admins, on the settings of a custom group (14.18) ---- */

    /* Who can write. An older backend sends no mode, and then there is nothing to choose. */
    function modes(G) {
      var now = G.group && G.group.mode;
      if (!now) return [];
      return [el("h2", { class: "msg-h2", text: t("msg_cg_mode") }), el("div", { class: "msg-chips", role: "group", "aria-label": t("msg_cg_mode") },
        [["open", "msg_cg_mode_open"], ["announce", "msg_cg_mode_admins"]].map(function (o) {
          return button("msg-chip", t(o[1]), function () {
            if (G.group.mode === o[0] || G.busy) return;
            x.change("messages_group_save", { thread_id: G.tid, mode: o[0] }, function () { return t(o[0] === "open" ? "msg_cg_mode_open_ok" : "msg_cg_mode_admins_ok"); });
          }, { "aria-pressed": now === o[0] ? "true" : "false", "data-k": "gm" + o[0], disabled: G.busy });
        }))];
    }

    function adminTag(m) { return m.admin === true ? x.tag(t("msg_cg_admin")) : null; }

    /* The office and whoever made the group are always admins, so they have no button. */
    function adminButton(G, m) {
      if (typeof m.admin !== "boolean" || m.fixed || m.active === false) return null;
      var self = m.id === x.me(), b = button("link-btn msg-adm", t(m.admin ? "msg_cg_adm_off" : "msg_cg_adm_on"), function () {
        function go() {
          x.change("messages_group_admin", { thread_id: G.tid, person_id: m.id, admin: !m.admin }, function () { return t(m.admin ? "msg_cg_adm_off_ok" : "msg_cg_adm_on_ok", { name: m.name }); });
        }
        if (!self) return go();
        var q = t("msg_cg_adm_self_q");
        x.open(q, [el("p", { class: "msg-dlg-q", text: q }), x.yesNo(t("msg_cg_adm_off"), "msg-danger", function () { x.close(true); go(); })], b);
      }, { "aria-label": t(m.admin ? "msg_cg_adm_off_named" : "msg_cg_adm_on_named", { name: m.name }), "data-k": "adm" + String(m.id).replace(/\W/g, "_"), disabled: G.busy });
      return b;
    }

    return { thread: thread, poll: poll, typingLine: typingLine, wrote: wrote, sent: sent, dress: dress, placed: placed, modes: modes, adminTag: adminTag, adminButton: adminButton,
      auto: auto, autoButton: autoButton,
      emoji: EMOJI, on: function () { return !!W(); } };
  };
})(window);
