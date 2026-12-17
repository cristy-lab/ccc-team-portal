/* CCC Team Portal Daily Reads screen, lazily loaded with reads_i18n.js and reads.css.
 * Contract: docs/API.md section 20.
 *
 * Only the owner ever loads these three files: the tile is drawn from dashboard.daily_reads.enabled
 * and the route falls back to home for everybody else, so no other phone downloads them.
 *
 * The rules this screen keeps:
 *   * Nothing is written to phone storage. The reads live in memory and go when she leaves the
 *     screen or signs out.
 *   * Every word from the backend is drawn as text. The body's simple markup (## headers, numbered
 *     lines, **bold** and _italic_) is turned into elements one piece at a time, never from an
 *     HTML string, so nothing in a read can ever become a tag.
 */
(function (root) {
  "use strict";

  var doc = root.document, I = root.CCC_I18N, P = null;
  var V = null, wired = false;

  /* Everything this screen holds, in memory only. byDate: date to the answer for that day. */
  function blank() {
    return { byDate: {}, dates: [], date: "", want: "", open: "", busy: false, loaded: false, err: null, seq: 0 };
  }

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function lang() { return P.state.lang; }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }

  function errKey(res) {
    var e = (res && res.error) || {};
    if (e.code === "FORBIDDEN") return "rd_err_private";
    if (e.code === "VALIDATION") return "rd_err_date";
    if (e.code === "NETWORK") return "error_network";
    return "error_server";
  }

  /* ---- The read ---- */

  /* Only the newest request counts: a day picked while another is on its way wins. */
  function load(date) {
    if (!V) return;
    var token = P.state.token, mine = ++V.seq, was = V;
    V.busy = true;
    V.want = date || "";
    var body = { token: token };
    if (date) body.date = date;
    P.api("daily_reads", body).then(function (res) {
      if (V !== was || mine !== V.seq || token !== P.state.token) return;
      V.busy = false;
      if (res && res.ok) {
        V.err = null;
        V.loaded = true;
        V.dates = arr(res.dates).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); });
        V.date = str(res.date);
        V.byDate[V.date] = arr(res.reads);
        if (V.open && !findRead(V.open)) V.open = "";
      } else if (res && res.error && (res.error.code === "AUTH_INVALID" || res.error.code === "AUTH_EXPIRED")) {
        P.signOut("signin_again");
        return;
      } else {
        V.err = errKey(res);
      }
      P.render();
    });
  }

  function reads() { return arr(V && V.byDate[V.date]); }
  function findRead(id) {
    var list = reads();
    for (var i = 0; i < list.length; i++) if (list[i].read_id === id) return list[i];
    return null;
  }

  /* Go to a day: from memory if it was read already in this visit, from the backend otherwise. */
  function showDay(date) {
    if (!V || !date || date === V.date) return;
    V.open = "";
    if (V.byDate[date]) {
      V.date = date;
      P.render();
      focusHead();
      return;
    }
    V.date = date;
    V.err = null;
    load(date);
    P.render();
  }

  /* ---- Words ---- */

  function trackLabel(r) {
    if (r.track === "Robert Greene") return t("rd_track_rg");
    if (r.track === "Library") return t("rd_track_lib_n", { n: r.slot === 2 ? 2 : 1 });
    if (r.track === "Business") return t("rd_track_biz");
    return str(r.track);
  }
  function toneOf(r) {
    return r.track === "Robert Greene" ? "rd-tone-rg" : r.track === "Library" ? "rd-tone-lib" : "rd-tone-biz";
  }
  function headline(r) { return str(r.title) || str(r.chapter) || str(r.book) || trackLabel(r); }
  function minutes(r) {
    var words = str(r.body).split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  }
  /* The long day for the reading view, the short one for the day picker, which must fit 320 px. */
  function dayLabel(ymd, short) {
    var text = (short ? I.formatShort(ymd, lang()) : I.formatLong(ymd, lang())) || ymd;
    var year = String(ymd).slice(0, 4);
    if (year && year !== String(new Date().getFullYear())) text += ", " + year;
    return ymd === I.toYMD(new Date()) ? t("rd_today") + ", " + text : text;
  }
  /* Which reads repeat a track and slot already shown above them that day (a second run). */
  function earlierRuns(list) {
    var seen = {}, out = {};
    list.forEach(function (r) {
      var k = r.track + "|" + r.slot;
      if (seen[k]) out[r.read_id] = true;
      seen[k] = true;
    });
    return out;
  }

  /* ---- The body: plain text with a little markup, built as elements ---- */

  /* **bold** and _italic_ inside one line. Anything else is text, exactly as it came. */
  function inline(text) {
    var out = [], re = /\*\*([^*\n]+?)\*\*|(^|[\s("'])_([^_\n]+?)_(?=$|[\s.,;:!?)"'])/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m[1] !== undefined) {
        if (m.index > last) out.push(text.slice(last, m.index));
        out.push(el("strong", { text: m[1] }));
      } else {
        var start = m.index + m[2].length;
        if (start > last) out.push(text.slice(last, start));
        out.push(el("em", { text: m[3] }));
      }
      last = re.lastIndex;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }

  function bodyNodes(body) {
    var nodes = [], list = null, listKind = "";
    function endList() { list = null; listKind = ""; }
    str(body).split("\n").forEach(function (raw) {
      var line = raw.replace(/\s+$/, "");
      if (!line.trim()) { endList(); return; }
      var head = /^##\s+(.+)$/.exec(line);
      if (head) {
        endList();
        nodes.push(el("h2", { class: "rd-h" }, inline(head[1])));
        return;
      }
      var num = /^(\d{1,2})[.)]\s+(.+)$/.exec(line);
      var dot = /^[-•]\s+(.+)$/.exec(line);
      if (num || dot) {
        var kind = num ? "ol" : "ul";
        if (!list || listKind !== kind) {
          list = el(kind, { class: "rd-list" });
          if (num && num[1] !== "1") list.setAttribute("start", num[1]);
          listKind = kind;
          nodes.push(list);
        }
        list.appendChild(el("li", null, inline(num ? num[2] : dot[1])));
        return;
      }
      endList();
      nodes.push(el("p", null, inline(line)));
    });
    return nodes;
  }

  /* ---- The screens ---- */

  function head(title, back) {
    return el("div", { class: "page-head" }, [back, el("h1", { id: "rd-h1", tabindex: "-1", text: title })]);
  }

  function focusHead() {
    root.setTimeout(function () {
      var h1 = doc.getElementById("rd-h1");
      if (h1) h1.focus({ preventScroll: true });
    }, 0);
  }

  function switcher() {
    var i = V.dates.indexOf(V.date);
    var older = i >= 0 ? V.dates[i + 1] : V.dates.filter(function (d) { return d < V.date; })[0];
    var newer = i > 0 ? V.dates[i - 1] : i < 0 ? V.dates.filter(function (d) { return d > V.date; }).pop() : "";
    var options = V.dates.slice();
    if (V.date && options.indexOf(V.date) < 0) options.push(V.date);
    options.sort().reverse();
    var pick = el("select", {
      class: "rd-pick", id: "rd-pick", "aria-label": t("rd_pick"),
      on: { change: function (e) { showDay(e.currentTarget.value); } }
    }, options.map(function (d) {
      var o = el("option", { value: d, text: dayLabel(d, true) });
      if (d === V.date) o.selected = true;
      return o;
    }));
    function arrow(target, key, iconName) {
      return el("button", {
        type: "button", class: "rd-arrow", "aria-label": t(key), title: t(key), disabled: !target,
        on: { click: function () { if (target) showDay(target); } }
      }, P.icon(iconName));
    }
    return el("div", { class: "rd-days" }, [arrow(older, "rd_prev", "chevronLeft"), pick, arrow(newer, "rd_next", "chevronRight")]);
  }

  function card(r, earlier) {
    var meta = [str(r.book), r.author ? t("rd_by", { author: r.author }) : ""].filter(Boolean).join(" ");
    return el("li", null, el("button", {
      type: "button", class: "rd-card " + toneOf(r), "data-id": r.read_id,
      on: { click: function () { openRead(r.read_id); } }
    }, [
      el("span", { class: "rd-kicker" }, [
        el("span", { text: trackLabel(r) }),
        earlier ? el("span", { class: "chip rd-chip", text: t("rd_earlier_run") }) : null
      ]),
      el("span", { class: "rd-card-title", text: headline(r) }),
      meta ? el("span", { class: "rd-card-meta", text: meta }) : null,
      el("span", { class: "rd-card-foot" }, [
        r.chapter && r.title ? el("span", { text: str(r.chapter) }) : null,
        el("span", { text: t("rd_minutes", { n: minutes(r) }) })
      ]),
      el("span", { class: "rd-card-go" }, P.icon("chevronRight"))
    ]));
  }

  function listScreen() {
    var list = reads();
    var loading = !V.err && (!V.loaded || V.busy) && !V.byDate[V.date];
    var again = earlierRuns(list);
    var parts = [
      head(t("rd_title"), P.backButton("home")),
      el("p", { class: "rd-private" }, [P.icon("lock"), el("span", { text: t("rd_private") })])
    ];
    if (V.dates.length || V.date) parts.push(switcher());
    if (V.err) {
      parts.push(el("div", { class: "load-error" }, [
        P.msgBox("error", V.err === "error_network" ? "wifiOff" : "alert", t(V.err)),
        V.err === "rd_err_private" ? null : P.retry(function () { V.err = null; P.render(); load(V.want); })
      ]));
    } else if (loading) {
      parts.push(el("div", { role: "status", class: "rd-wait" }, el("span", { class: "sr-only", text: t("loading") })));
    } else if (!list.length) {
      parts.push(el("div", { class: "rd-empty" }, [
        el("h2", { text: t("rd_empty_title") }),
        el("p", { text: t("rd_empty_body") })
      ]));
    } else {
      parts.push(el("p", { class: "rd-count", text: list.length === 1 ? t("rd_count_one") : t("rd_count_n", { n: list.length }) }));
      parts.push(el("ul", { class: "rd-cards" }, list.map(function (r) { return card(r, again[r.read_id]); })));
    }
    return el("div", { class: "rd" }, parts);
  }

  function readScreen(r) {
    var list = reads(), at = list.indexOf(r), next = list[at + 1];
    var back = el("button", { type: "button", class: "back-btn", on: { click: closeRead } },
      [P.icon("chevronLeft"), el("span", { text: t("rd_back_list") })]);
    var byline = [str(r.book), r.author ? t("rd_by", { author: r.author }) : ""].filter(Boolean).join(" ");
    return el("div", { class: "rd rd-reading" }, [
      el("div", { class: "page-head" }, [back]),
      el("article", { class: "rd-paper " + toneOf(r), lang: "en" }, [
        el("p", { class: "rd-paper-kicker", text: trackLabel(r) + " · " + dayLabel(V.date) }),
        el("h1", { id: "rd-h1", tabindex: "-1", class: "rd-paper-title", text: headline(r) }),
        byline ? el("p", { class: "rd-paper-by", text: byline }) : null,
        r.chapter && r.title ? el("p", { class: "rd-paper-ch", text: str(r.chapter) }) : null,
        el("div", { class: "rd-text" }, bodyNodes(r.body))
      ]),
      next
        ? el("button", { type: "button", class: "rd-next " + toneOf(next), on: { click: function () { openRead(next.read_id, true); } } }, [
          el("span", { class: "rd-next-label", text: t("rd_up_next") }),
          el("span", { class: "rd-next-title", text: trackLabel(next) + ": " + headline(next) }),
          P.icon("arrowRight")
        ])
        : el("p", { class: "rd-done", text: t("rd_all_done") })
    ]);
  }

  /* Opening a read is a history step, so Android back and the button both go back to the cards. */
  function openRead(id, replace) {
    if (!V || !findRead(id)) return;
    var st = root.history.state || {};
    var entry = { cccIdx: (typeof st.cccIdx === "number" ? st.cccIdx : 0) + (replace ? 0 : 1), rdOpen: id };
    try {
      if (replace && st.rdOpen) root.history.replaceState(entry, "", root.location.href);
      else root.history.pushState(entry, "", root.location.href);
    } catch (e) { /* the in page state below still works */ }
    V.open = id;
    P.render();
    root.scrollTo(0, 0);
    focusHead();
  }

  function closeRead() {
    if (!V || !V.open) return;
    if (root.history.state && root.history.state.rdOpen) { root.history.back(); return; }
    V.open = "";
    P.render();
    focusHead();
  }

  function wire() {
    if (wired) return;
    wired = true;
    root.addEventListener("popstate", function () {
      if (!V) return;
      var st = root.history.state;
      var want = st && st.rdOpen ? st.rdOpen : "";
      if (want === V.open) return;
      V.open = want && findRead(want) ? want : "";
      if (P.state && P.state.token && /^#\/reads/.test(root.location.hash)) {
        P.render();
        focusHead();
      }
    });
  }

  function screen() {
    wire();
    if (!V) {
      V = blank();
      root.setTimeout(function () { load(""); }, 0);
    }
    var open = V.open && findRead(V.open);
    return open ? readScreen(open) : listScreen();
  }

  root.CCCReads = {
    screen: function () {
      P = P || root.CCCPortal;
      return screen();
    },
    /* Leaving the screen, or signing out: the reads go. */
    route: function (name) {
      if (name === "reads") return;
      V = null;
    },
    reset: function () { V = null; },
    // For tests/web/reads.html only: the markup reader, and what is in memory.
    bodyNodes: function (body) { P = P || root.CCCPortal; return bodyNodes(body); },
    debug: function () {
      return V && { date: V.date, dates: V.dates.slice(), open: V.open, busy: V.busy, err: V.err, count: reads().length };
    }
  };
})(window);
