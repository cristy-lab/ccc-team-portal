/* CCC Team Portal Daily Reads screen, lazily loaded with reads_i18n.js and reads.css.
 * Contract: docs/API.md section 20.
 *
 * Only the owner ever loads these three files: the tile is drawn from dashboard.daily_reads.enabled
 * and the route falls back to home for everybody else, so no other phone downloads them.
 *
 * The rules this screen keeps:
 *   * The reads themselves are not written to phone storage. They live in memory and go when she
 *     leaves the screen or signs out.
 *   * A found book cover address is kept under ccc.rd.covers so the picture is instant next time.
 *     It is only that public address, never the reading, and the lookup never sends her token.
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

  /* ---- The book cover ----
   * Drawn with the words, never waited on. cover_url wins when it is a safe picture address.
   * Otherwise the title and author are matched to Open Library, then Google Books. The painted
   * cover (title and author) stays up when she is offline, when nothing matches, or when the
   * picture fails. Hosts here have to stay in the img-src and connect-src of index.html.
   */

  var COVER_STORE = "ccc.rd.covers";
  var COVER_MISS_MS = 3 * 24 * 60 * 60 * 1000;
  var COVER_NOISE = [
    "workbook", "study guide", "book summary", "summary of", "chapter summary",
    "box set", "boxed set", "collection set", "books collection", "omnibus",
    "cliff notes", "sparknotes", "digest edition"
  ];
  var coverMem = null, coverPending = {}, coverFail = {};

  function fold(s) {
    var t = str(s).toLowerCase().replace(/[\u2018\u2019\u201c\u201d]/g, "").replace(/&/g, " and ");
    try { t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) { /* old webview: skip accents */ }
    return t.replace(/[^a-z0-9]+/g, " ").replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ");
  }
  function coverId(book, author) { return fold(book) + "|" + fold(author); }
  function online() { return root.navigator.onLine !== false; }
  function hasWord(blob, word) {
    var parts = blob ? blob.split(" ") : [], i;
    for (i = 0; i < parts.length; i++) if (parts[i] === word) return true;
    return false;
  }
  function noisy(got, want) {
    var i;
    for (i = 0; i < COVER_NOISE.length; i++) {
      if (got.indexOf(COVER_NOISE[i]) >= 0 && want.indexOf(COVER_NOISE[i]) < 0) return true;
    }
    return got.indexOf(" summary") >= 0 && want.indexOf("summary") < 0;
  }
  /* 3 is the same title. 2 is the same title plus a subtitle on one side. */
  function rankTitle(want, got) {
    var a = fold(want), b = fold(got);
    if (!a || !b || noisy(b, a)) return 0;
    if (a === b) return 3;
    if (a.indexOf(" ") < 0 && a.length < 8) return 0;
    if (b.indexOf(a + " ") === 0 && b.length - a.length <= 80) return 2;
    if (a.indexOf(b + " ") === 0 && a.length - b.length <= 80 && (b.indexOf(" ") >= 0 || b.length >= 8)) return 2;
    return 0;
  }
  function authorOk(author, names) {
    var words = fold(author).split(" ").filter(function (w) { return w.length >= 2; });
    if (!words.length) return false;
    var blob = fold(arr(names).join(" "));
    var last = words[words.length - 1];
    if (last.length >= 4 && hasWord(blob, last)) return true;
    if (words.length < 2) return false;
    for (var i = 0; i < words.length; i++) if (!hasWord(blob, words[i])) return false;
    return true;
  }
  function titleAloneOk(book, rank) {
    if (rank < 3) return false;
    var f = fold(book);
    return f.indexOf(" ") >= 0 || f.length >= 12;
  }
  /* A picture address we are willing to put in an img. Same origin, Open Library covers, or Google Books. */
  function safeCover(url) {
    var s = str(url).trim();
    if (!s || s.length > 600) return "";
    var u;
    try { u = new URL(s, root.location.href); } catch (e) { return ""; }
    if (u.username || u.password) return "";
    if (u.origin === root.location.origin) return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
    if (u.protocol !== "https:") return "";
    var path = u.pathname;
    if (u.hostname === "covers.openlibrary.org" && /^\/b\/(id|isbn|olid)\/[A-Za-z0-9._-]+$/.test(path)) return u.href;
    if (u.hostname === "books.google.com" &&
      (path === "/books/content" || path.indexOf("/books/publisher/content/") === 0)) return u.href;
    return "";
  }
  function coverMap() {
    if (coverMem) return coverMem;
    coverMem = {};
    try {
      var raw = JSON.parse(root.localStorage.getItem(COVER_STORE) || "");
      if (raw && typeof raw === "object" && !Array.isArray(raw)) coverMem = raw;
    } catch (e) { /* empty, blocked, or not JSON */ }
    return coverMem;
  }
  function saveCovers() {
    var map = coverMap(), keys = Object.keys(map), i;
    if (keys.length > 80) {
      keys.sort(function (a, b) { return ((map[a] && map[a].t) || 0) - ((map[b] && map[b].t) || 0); });
      for (i = 0; i < keys.length - 80; i++) delete map[keys[i]];
    }
    try { root.localStorage.setItem(COVER_STORE, JSON.stringify(map)); }
    catch (e) { /* storage blocked or full */ }
  }
  /* A URL, "" when we already know there is no picture, or null when we should look. */
  function storedCover(book, author) {
    var key = coverId(book, author);
    if (coverFail[key]) return "";
    var row = coverMap()[key];
    if (!row || typeof row !== "object") return null;
    if (row.u) return safeCover(row.u) || null;
    var keep = typeof row.m === "number" ? row.m : COVER_MISS_MS;
    if (row.t && Date.now() - row.t < keep) return "";
    return null;
  }
  function storeCover(book, author, url, missMs) {
    var safe = url ? safeCover(url) : "";
    if (url && !safe) return;
    var row = { u: safe, t: Date.now() };
    if (!safe) row.m = missMs || COVER_MISS_MS;
    coverMap()[coverId(book, author)] = row;
    saveCovers();
  }
  function breakCover(key) {
    coverFail[key] = true;
    coverMap()[key] = { u: "", t: Date.now() };
    saveCovers();
  }
  function olIdUrl(id) {
    var n = String(id == null ? "" : id);
    if (!/^[0-9]{2,12}$/.test(n)) return "";
    return "https://covers.openlibrary.org/b/id/" + n + "-L.jpg?default=false";
  }
  function olIsbnUrl(list) {
    var isbn = "", i, s;
    arr(list).forEach(function (raw) {
      if (isbn.length === 13) return;
      s = String(raw == null ? "" : raw).replace(/[^0-9Xx]/g, "");
      if (s.length === 13) isbn = s;
      else if (!isbn && s.length === 10) isbn = s;
    });
    return isbn ? "https://covers.openlibrary.org/b/isbn/" + isbn + "-L.jpg?default=false" : "";
  }
  function httpsBook(raw) {
    var s = str(raw).trim();
    if (!s) return "";
    if (/^http:\/\//i.test(s)) s = "https://" + s.slice(7);
    var u;
    try { u = new URL(s); } catch (e) { return ""; }
    if (u.protocol !== "https:" || u.hostname !== "books.google.com" || u.username || u.password) return "";
    if (u.pathname !== "/books/content" && u.pathname.indexOf("/books/publisher/content/") !== 0) return "";
    var q = u.search.replace(/^\?/, "").split("&").filter(function (part) {
      return part && part.indexOf("edge=") !== 0;
    }).join("&");
    return u.origin + u.pathname + (q ? "?" + q : "");
  }
  function gbImage(links) {
    if (!links || typeof links !== "object") return "";
    var keys = ["extraLarge", "large", "medium", "small", "thumbnail", "smallThumbnail"], i, url;
    for (i = 0; i < keys.length; i++) {
      url = httpsBook(links[keys[i]]);
      if (url) return url;
    }
    return "";
  }
  function pickMatch(book, author, rows) {
    var best = "", bestScore = 0, bestAt = 999;
    arr(rows).forEach(function (row, i) {
      if (!row) return;
      var rank = rankTitle(book, row.title);
      if (!rank) return;
      if (fold(author) ? !authorOk(author, row.authors) : !titleAloneOk(book, rank)) return;
      if (!row.url) return;
      var score = rank * 10 + (row.prefer ? 1 : 0);
      if (score > bestScore || (score === bestScore && i < bestAt)) {
        best = row.url;
        bestScore = score;
        bestAt = i;
      }
    });
    return best;
  }
  function pickOl(book, author, docs) {
    return pickMatch(book, author, arr(docs).map(function (d) {
      if (!d || typeof d !== "object") return null;
      var byId = olIdUrl(d.cover_i);
      return { title: d.title, authors: d.author_name, url: byId || olIsbnUrl(d.isbn), prefer: !!byId };
    }));
  }
  function pickGb(book, author, items) {
    return pickMatch(book, author, arr(items).map(function (item) {
      var info = item && item.volumeInfo;
      if (!info) return null;
      return { title: info.title, authors: info.authors, url: gbImage(info.imageLinks), prefer: true };
    }));
  }
  function getJSON(url) {
    var ctrl = typeof root.AbortController === "function" ? new root.AbortController() : null;
    var timer = ctrl ? root.setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 8000) : 0;
    var opts = { method: "GET", credentials: "omit", referrerPolicy: "no-referrer" };
    var pending;
    if (ctrl) opts.signal = ctrl.signal;
    try { pending = root.fetch(url, opts); }
    catch (e) {
      if (timer) root.clearTimeout(timer);
      return Promise.reject(e);
    }
    return pending.then(function (res) {
      if (timer) root.clearTimeout(timer);
      if (!res || !res.ok) throw new Error("cover");
      return res.json();
    }, function (err) {
      if (timer) root.clearTimeout(timer);
      throw err;
    });
  }
  function olQuery(book, author) {
    var url = "https://openlibrary.org/search.json?limit=8&fields=title,author_name,cover_i,isbn&title=" + encodeURIComponent(book);
    if (author) url += "&author=" + encodeURIComponent(author);
    return getJSON(url).then(function (data) { return arr(data && data.docs); });
  }
  function olSearch(book, author) {
    return olQuery(book, author).then(function (docs) {
      var url = pickOl(book, author, docs);
      if (url || !fold(author)) return url || "";
      if (docs.length) return "";
      return olQuery(book, "").then(function (more) { return pickOl(book, author, more) || ""; });
    });
  }
  var googleDown = false;
  function gbSearch(book, author) {
    if (googleDown) return Promise.reject(new Error("cover"));
    var q = "intitle:\"" + book.replace(/"/g, " ") + "\"";
    if (author) q += " inauthor:\"" + author.replace(/"/g, " ") + "\"";
    var url = "https://www.googleapis.com/books/v1/volumes?printType=books&maxResults=5&fields=" +
      encodeURIComponent("items(volumeInfo/title,volumeInfo/authors,volumeInfo/imageLinks)") +
      "&q=" + encodeURIComponent(q);
    return getJSON(url).then(function (data) {
      return pickGb(book, author, data && data.items) || "";
    }, function (err) {
      googleDown = true;
      throw err;
    });
  }
  function showCover(key, url) {
    var safe = safeCover(url);
    if (!safe || coverFail[key]) return;
    var nodes = doc.querySelectorAll(".rd-cover"), i, box;
    for (i = 0; i < nodes.length; i++) {
      box = nodes[i];
      if (box.getAttribute("data-cover") !== key || box.querySelector(".rd-cover-img")) continue;
      mountImg(box, safe, true);
    }
  }
  function resolveCover(book, author) {
    var key = coverId(book, author), known, settled = false;
    if (coverPending[key] || coverFail[key] || !fold(book)) return;
    known = storedCover(book, author);
    if (known !== null) {
      if (known) showCover(key, known);
      return;
    }
    /* hit: a picture. miss: both catalogs answered and neither had one. soft: Open Library had
       none and Google did not answer, remembered for 12 hours so the next open does not ask again. */
    function finish(url, kind) {
      if (settled) return;
      settled = true;
      delete coverPending[key];
      if (coverFail[key]) return;
      if (kind === "hit" || kind === "miss") storeCover(book, author, url || "");
      else if (kind === "soft") storeCover(book, author, "", 12 * 60 * 60 * 1000);
      if (url) showCover(key, url);
    }
    coverPending[key] = true;
    olSearch(book, author).then(function (url) {
      if (url) { finish(url, "hit"); return; }
      return gbSearch(book, author).then(function (g) {
        finish(g || "", g ? "hit" : "miss");
      }, function () { finish("", "soft"); });
    }, function () {
      gbSearch(book, author).then(function (g) {
        finish(g || "", g ? "hit" : "soft");
      }, function () { finish("", false); });
    });
  }
  function mountImg(box, url, lookup) {
    if (!url || box.querySelector(".rd-cover-img")) return;
    var img = el("img", { class: "rd-cover-img", alt: "", decoding: "async", referrerpolicy: "no-referrer" });
    var dead = false;
    function fail() {
      if (dead) return;
      dead = true;
      if (img.parentNode) img.parentNode.removeChild(img);
      box.classList.remove("rd-cover-on");
      if (lookup && online()) {
        var key = box.getAttribute("data-cover");
        if (key) breakCover(key);
      }
    }
    function reveal() {
      if (dead) return;
      if (img.naturalWidth > 16 && img.naturalHeight > 16) {
        box.classList.add("rd-cover-on");
        return;
      }
      fail();
    }
    img.addEventListener("load", reveal);
    img.addEventListener("error", fail);
    box.appendChild(img);
    img.src = url;
    if (img.complete) reveal();
  }
  function fallbackFace(title, author) {
    return el("span", { class: "rd-cover-fallback" }, [
      el("span", { class: "rd-cover-name", text: title }),
      author ? el("span", { class: "rd-cover-by", text: author }) : null
    ]);
  }
  function coverEl(r, size) {
    var book = str(r.book).trim(), author = str(r.author).trim();
    var box = el("span", { class: "rd-cover rd-cover-" + size, "aria-hidden": "true" });
    var given = safeCover(r.cover_url);
    box.appendChild(fallbackFace(book || headline(r), author));
    if (given) {
      mountImg(box, given, false);
      return box;
    }
    if (!fold(book)) return box;
    var known = storedCover(book, author);
    var key = coverId(book, author);
    if (known) {
      box.setAttribute("data-cover", key);
      mountImg(box, known, true);
    } else if (known === null && online() && typeof root.fetch === "function") {
      box.setAttribute("data-cover", key);
      root.setTimeout(function () { resolveCover(book, author); }, 0);
    }
    return box;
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
      coverEl(r, "card"),
      el("span", { class: "rd-card-copy" }, [
        el("span", { class: "rd-kicker" }, [
          el("span", { text: trackLabel(r) }),
          earlier ? el("span", { class: "chip rd-chip", text: t("rd_earlier_run") }) : null
        ]),
        el("span", { class: "rd-card-title", text: headline(r) }),
        meta ? el("span", { class: "rd-card-meta", text: meta }) : null,
        el("span", { class: "rd-card-foot" }, [
          r.chapter && r.title ? el("span", { text: str(r.chapter) }) : null,
          el("span", { text: t("rd_minutes", { n: minutes(r) }) })
        ])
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
        el("div", { class: "rd-paper-head" }, [
          coverEl(r, "paper"),
          el("div", { class: "rd-paper-copy" }, [
            el("p", { class: "rd-paper-kicker", text: trackLabel(r) + " · " + dayLabel(V.date) }),
            el("h1", { id: "rd-h1", tabindex: "-1", class: "rd-paper-title", text: headline(r) }),
            byline ? el("p", { class: "rd-paper-by", text: byline }) : null,
            r.chapter && r.title ? el("p", { class: "rd-paper-ch", text: str(r.chapter) }) : null
          ])
        ]),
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
