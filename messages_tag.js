/* CCC Team Portal Messages, tags (Cristy, December 28, 2026). Loaded before messages.js.
 * In a group or a client chat, @ opens the people in it, and a tap writes "@Ana S." in the box. The tag is only words, so
 * nothing new is sent. The backend reads it and gives that person their own notice (portalPushTagged_ in Push.gs). */
(function (root) {
  "use strict";
  var WORDS = {
    who: ["Tag someone", "Mencionar a alguien"], none: ["Nobody in this chat has that name.", "Nadie en este chat tiene ese nombre."],
    wait: ["Loading names", "Cargando nombres"], err: ["The names could not be loaded. Type @ again.", "No se pudieron cargar los nombres. Escriba @ otra vez."]
  };
  var KEEP_MS = 300000; // the people of a chat are asked for again after five minutes

  root.CCCMsgTag = function (x) {
    var doc = root.document, el = x.el, button = x.button, people = {}, box = null, ta = null, tid = "";
    function t(k) { return WORDS[k][x.lang() === "es" ? 1 : 0]; }
    function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""); }
    function bare(name) { return fold(name).replace(/\s+/g, " ").replace(/[. ]+$/, ""); }

    /* Who is in the chat, asked for once and only when a tag needs it. done() runs when the answer is in. */
    function load(id, done) {
      var p = people[id];
      if (p && !p.busy && !p.err && x.now() - p.at < KEEP_MS) return done();
      if (p && p.busy) return p.wait.push(done);
      p = people[id] = { list: (p && p.list) || null, busy: true, err: false, at: x.now(), wait: [done] };
      x.api("messages_members", { thread_id: id }, function (res) {
        p.busy = false;
        p.err = !res.ok;
        if (res.ok) p.list = (Array.isArray(res.members) ? res.members : []).filter(function (m) { return m && m.name; })
          .map(function (m) { return { name: String(m.name), role: m.role, avatar: m.avatar, you: m.you === true }; });
        p.wait.splice(0).forEach(function (fn) { fn(); });
      });
    }

    /* The half written tag right before the cursor: {at, q}, or null. */
    function typed() {
      var end = ta.selectionStart, m = end === ta.selectionEnd && /(^|[^A-Za-z0-9])@([^@\n]{0,40})$/.exec(ta.value.slice(0, end));
      return m ? { at: end - m[2].length - 1, end: end, q: m[2] } : null;
    }

    function shut() { if (box) { box.hidden = true; while (box.firstChild) box.removeChild(box.firstChild); } }

    function draw() {
      var now = ta && doc.body.contains(ta) && typed(), p = people[tid];
      shut();
      if (!now || !p) return;
      var q = bare(now.q), list = (p.list || []).filter(function (m) {
        // A client account has no phone notices, so it is not offered.
        return !m.you && m.role !== "client" && (!q || (" " + bare(m.name)).indexOf(" " + q) >= 0);
      });
      // A finished tag, or words that go on after it: nothing to pick.
      if (/\s/.test(now.q) && !list.length) return;
      if (list.length === 1 && q === bare(list[0].name) && /[. ]$/.test(now.q)) return;
      if (!list.length) {
        if (p.busy || p.err || q.length < 2) box.appendChild(el("p", { class: "msg-quiet", role: "status", text: t(p.busy ? "wait" : p.err ? "err" : "none") }));
        else return;
      }
      list.slice(0, 30).forEach(function (m) {
        var b = button("msg-tag-row", [x.face(m.avatar, m.name), el("span", { text: m.name })], function () { put(m.name); });
        // The keyboard stays open.
        b.addEventListener("pointerdown", function (e) { e.preventDefault(); });
        box.appendChild(b);
      });
      box.hidden = false;
      box.scrollTop = 0;
      x.pictures();
    }

    function put(name) {
      var now = typed(), v = ta.value, cut = now ? now.at : v.length, rest = now ? v.slice(now.end) : "", s = "@" + name + (/^\s/.test(rest) ? "" : " ");
      if (cut + s.length + rest.length > ta.maxLength) return shut();
      ta.value = v.slice(0, cut) + s + rest;
      shut();
      ta.focus();
      ta.setSelectionRange(cut + s.length, cut + s.length);
      x.changed();
    }

    /* The list over the box, for the chat on screen. */
    function list(id, area) {
      tid = id;
      ta = area;
      box = el("div", { class: "msg-tags", role: "group", "aria-label": t("who"), hidden: true });
      box.hidden = true;
      ["keyup", "click"].forEach(function (ev) { area.addEventListener(ev, function (e) { if (e.key !== "Escape") write(); }); });
      area.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) { e.stopPropagation(); shut(); } });
      return box;
    }
    function write() {
      if (!typed()) return shut();
      var id = tid;
      load(id, function () { if (id === tid) draw(); });
      draw();
    }

    /* The words of a message with the tags in them marked: [text, node, text]. One of the reader is marked stronger. */
    function words(id, text) {
      var p = people[id], all = p && p.list, out = [], from = 0, i = 0;
      if (text.indexOf("@") < 0) return null;
      if (!all) {
        if (!p) load(id, function () { x.redraw(id); });
        return null;
      }
      var names = all.map(function (m) { return { n: m.name.replace(/[. ]+$/, ""), you: m.you }; }).sort(function (a, b) { return b.n.length - a.n.length; });
      while ((i = text.indexOf("@", i)) >= 0) {
        var hit = !/[A-Za-z0-9]/.test(text.charAt(i - 1)) && names.filter(function (m) {
          return m.n && fold(text.substr(i + 1, m.n.length)) === fold(m.n) && !/[\p{L}\p{N}]/u.test(text.charAt(i + 1 + m.n.length)); })[0];
        if (!hit) { i++; continue; }
        var end = i + 1 + hit.n.length;
        if (text.charAt(end) === ".") end++;
        if (i > from) out.push(text.slice(from, i));
        out.push(el("strong", { class: "msg-at" + (hit.you ? " is-you" : ""), text: text.slice(i, end) }));
        from = i = end;
      }
      if (!out.length) return null;
      if (from < text.length) out.push(text.slice(from));
      return out;
    }

    return { list: list, write: write, shut: shut, words: words };
  };
})(window);
