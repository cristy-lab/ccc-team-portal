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
  function el(tag, attrs, kids) {
    if (!P) P = root.CCCPortal;
    return P.h(tag, attrs, kids);
  }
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
   * Drawn with the words, never waited on. A safe cover_url is tried first. Otherwise the title
   * and author are matched to Open Library, then Google Books. Several picture addresses can
   * belong to one book (Open Library id, then ISBN, then Google). A picture that 404s is not
   * remembered as a miss until every candidate has failed. The painted cover (title and author)
   * stays up when she is offline, when nothing matches, or when every picture fails.
   * Hosts here have to stay in the img-src and connect-src of index.html.
   * The lookup never sends her token: credentials are omitted and the token is not in the URL.
   *
   * ccc.rd.covers generation 2 drops misses saved by 0.5.4-9 and 0.5.4-10 (3-day and 12-hour),
   * so a phone that already opened Daily Reads looks those books up again. A real picture address
   * from that older cache is still used.
   */

  var COVER_STORE = "ccc.rd.covers";
  var COVER_GEN = 2;
  var COVER_MISS_MS = 3 * 24 * 60 * 60 * 1000;
  var COVER_NOISE = [
    "workbook", "study guide", "book summary", "summary of", "chapter summary",
    "box set", "boxed set", "collection set", "books collection", "omnibus",
    "cliff notes", "sparknotes", "digest edition"
  ];
  var HONORIFIC = { dr: 1, mr: 1, mrs: 1, ms: 1, miss: 1, prof: 1, professor: 1, sir: 1 };
  var SUFFIX = { jr: 1, sr: 1, ii: 1, iii: 1, iv: 1, phd: 1, md: 1, esq: 1 };
  var coverMem = null, coverJobs = {}, coverSkip = {}, coverInflight = {};
  var gbTail = Promise.resolve();
  var readsOpen = false;

  function fold(s) {
    var t = str(s).toLowerCase().replace(/[\u2018\u2019\u201c\u201d]/g, "'").replace(/&/g, " and ");
    try { t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) { /* old webview: skip accents */ }
    /* Apostrophes and hyphens inside a word stay one word, so "it's" and "anti-fragile" still match. */
    t = t.replace(/([a-z0-9])['-]+([a-z0-9])/g, "$1$2");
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
    if (hasWord(got, "summary") && !hasWord(want, "summary")) return true;
    if (hasWord(got, "summaries") && !hasWord(want, "summaries")) return true;
    return false;
  }
  function titleWords(s) { return fold(s).split(" ").filter(Boolean); }
  /* Drop a leading article so "The 48 Laws of Power" and "48 Laws of Power" are the same book. */
  function coreTitle(words) {
    var w = words.slice();
    if (w.length > 1 && (w[0] === "the" || w[0] === "a" || w[0] === "an")) w.shift();
    return w;
  }
  function isPrefixWords(longer, shorter) {
    var i;
    if (!shorter.length || shorter.length > longer.length) return false;
    for (i = 0; i < shorter.length; i++) if (longer[i] !== shorter[i]) return false;
    return true;
  }
  /* 3 is the same title. 2 is that title plus a subtitle, a leading article, or punctuation. */
  function rankTitle(want, got) {
    var a = fold(want), b = fold(got), aw, bw, extra;
    if (!a || !b || noisy(b, a)) return 0;
    if (a === b) return 3;
    aw = coreTitle(a.split(" "));
    bw = coreTitle(b.split(" "));
    if (!aw.length || !bw.length) return 0;
    if (aw.join(" ") === bw.join(" ")) return 3;
    if (isPrefixWords(bw, aw)) {
      extra = bw.slice(aw.length).join(" ");
      if (extra.length <= 80) return 2;
      return 0;
    }
    if (isPrefixWords(aw, bw)) {
      extra = aw.slice(bw.length).join(" ");
      if (extra.length <= 80) return 2;
    }
    return 0;
  }
  function nameList(names) {
    if (Array.isArray(names)) return names;
    if (typeof names === "string" && names.trim()) return [names];
    return [];
  }
  function authorTokens(name) {
    var parts = fold(name).split(" ").filter(Boolean);
    while (parts.length && HONORIFIC[parts[0]]) parts.shift();
    while (parts.length && SUFFIX[parts[parts.length - 1]]) parts.pop();
    return parts;
  }
  /* Last name, including a short one (Lee, Li) and "Last, First". A suffix or title does not have to appear on both sides. */
  function authorOk(author, names) {
    var raw = str(author).trim(), comma, surnameWords, surname, min, blob;
    if (!raw) return false;
    blob = fold(nameList(names).join(" "));
    if (!blob) return false;
    comma = raw.indexOf(",") >= 0 ? raw.split(",") : null;
    surnameWords = authorTokens(comma ? comma[0] : raw);
    if (!surnameWords.length) return false;
    surname = surnameWords[surnameWords.length - 1];
    min = surnameWords.length === 1 ? 2 : 3;
    return surname.length >= min && hasWord(blob, surname);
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
    var raw = null, kept = {}, migrated = false, row, safe;
    try { raw = JSON.parse(root.localStorage.getItem(COVER_STORE) || ""); }
    catch (e) { raw = null; }
    if (raw && typeof raw === "object" && !Array.isArray(raw) && raw.gen === COVER_GEN &&
      raw.rows && typeof raw.rows === "object" && !Array.isArray(raw.rows)) {
      coverMem = raw.rows;
      return coverMem;
    }
    /* Older saves were a flat map and treated a 404, a rate limit, or a near-miss as "no cover"
       for hours or days. Keep a real picture address. Drop every miss so it is looked up again. */
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (key) {
        if (key === "gen" || key === "rows") return;
        row = raw[key];
        safe = row && typeof row === "object" ? safeCover(row.u) : "";
        if (safe) kept[key] = { u: safe, t: typeof row.t === "number" ? row.t : Date.now() };
      });
      migrated = true;
    }
    coverMem = kept;
    if (migrated) saveCovers();
    return coverMem;
  }
  function saveCovers() {
    var map = coverMap(), keys = Object.keys(map), i;
    if (keys.length > 80) {
      keys.sort(function (a, b) { return ((map[a] && map[a].t) || 0) - ((map[b] && map[b].t) || 0); });
      for (i = 0; i < keys.length - 80; i++) delete map[keys[i]];
    }
    try { root.localStorage.setItem(COVER_STORE, JSON.stringify({ gen: COVER_GEN, rows: map })); }
    catch (e) { /* storage blocked or full */ }
  }
  /* A URL, "" when we already know there is no picture, or null when we should look. */
  function storedCover(book, author) {
    var key = coverId(book, author), row, safe, keep, job;
    if (coverSkip[key]) return "";
    row = coverMap()[key];
    if (!row || typeof row !== "object") return null;
    if (row.u) {
      safe = safeCover(row.u);
      if (!safe) return null;
      job = coverJobs[key];
      if (job && job.failed[safe]) return null;
      return safe;
    }
    keep = typeof row.m === "number" ? row.m : COVER_MISS_MS;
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
  function forgetCover(book, author, url) {
    var key = coverId(book, author), map = coverMap(), row = map[key], saved, gone;
    if (!row || !row.u) return;
    saved = safeCover(row.u);
    gone = safeCover(url) || url;
    if (saved && saved !== gone && saved !== url) return;
    delete map[key];
    saveCovers();
  }
  function olIdUrl(id) {
    var n = String(id == null ? "" : id);
    if (!/^[0-9]{2,12}$/.test(n)) return "";
    return "https://covers.openlibrary.org/b/id/" + n + "-L.jpg?default=false";
  }
  function olIsbnUrls(list) {
    var isbn13 = [], isbn10 = [], seen = {};
    arr(list).forEach(function (raw) {
      var s = String(raw == null ? "" : raw).replace(/[^0-9Xx]/g, "");
      var bucket = s.length === 13 ? isbn13 : s.length === 10 ? isbn10 : null;
      if (!bucket || seen[s]) return;
      seen[s] = 1;
      bucket.push(s);
    });
    return isbn13.concat(isbn10).slice(0, 4).map(function (s) {
      return "https://covers.openlibrary.org/b/isbn/" + s + "-L.jpg?default=false";
    });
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
  function gbImages(links) {
    var keys = ["extraLarge", "large", "medium", "small", "thumbnail", "smallThumbnail"], out = [], i, url;
    if (!links || typeof links !== "object") return out;
    for (i = 0; i < keys.length; i++) {
      url = httpsBook(links[keys[i]]);
      if (url && out.indexOf(url) < 0) out.push(url);
    }
    return out;
  }
  function rowUrls(row) {
    var urls = [];
    if (row.urls && row.urls.length) {
      row.urls.forEach(function (u) {
        var safe = safeCover(u);
        if (safe && urls.indexOf(safe) < 0) urls.push(safe);
      });
    } else if (row.url) {
      var one = safeCover(row.url);
      if (one) urls.push(one);
    }
    return urls;
  }
  function authorsMatch(book, author, row, rank) {
    var named = nameList(row.authors).length > 0;
    if (fold(author)) {
      if (named) return authorOk(author, row.authors);
      return titleAloneOk(book, rank);
    }
    return titleAloneOk(book, rank);
  }
  /* Every picture for the best matching book, best match first. Not a single URL. */
  function pickMatch(book, author, rows) {
    var best = [], bestScore = 0;
    arr(rows).forEach(function (row) {
      var rank, urls, score;
      if (!row) return;
      rank = rankTitle(book, row.title);
      if (!rank || !authorsMatch(book, author, row, rank)) return;
      urls = rowUrls(row);
      if (!urls.length) return;
      score = rank * 10 + (row.prefer ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = urls.slice();
      } else if (score === bestScore) {
        urls.forEach(function (u) { if (best.indexOf(u) < 0) best.push(u); });
      }
    });
    return best;
  }
  function pickOl(book, author, docs) {
    return pickMatch(book, author, arr(docs).map(function (d) {
      var byId, urls;
      if (!d || typeof d !== "object") return null;
      byId = olIdUrl(d.cover_i);
      urls = [];
      if (byId) urls.push(byId);
      olIsbnUrls(d.isbn).forEach(function (u) { urls.push(u); });
      return { title: d.title, authors: d.author_name, urls: urls, prefer: !!byId };
    }));
  }
  function pickGb(book, author, items) {
    return pickMatch(book, author, arr(items).map(function (item) {
      var info = item && item.volumeInfo;
      if (!info) return null;
      return { title: info.title, authors: info.authors, urls: gbImages(info.imageLinks), prefer: true };
    }));
  }
  function getJSON(url) {
    var ctrl = typeof root.AbortController === "function" ? new root.AbortController() : null;
    var timer = ctrl ? root.setTimeout(function () { try { ctrl.abort(); } catch (e2) {} }, 8000) : 0;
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
  function olPick(docs, book, author) { return pickOl(book, author, docs); }
  function olSearch(book, author) {
    return olQuery(book, author).then(function (docs) {
      var urls = olPick(docs, book, author);
      if (urls.length || !fold(author)) return urls;
      return olQuery(book, "").then(function (more) { return olPick(more, book, author); });
    }, function (err) {
      if (!fold(author)) throw err;
      return olQuery(book, "").then(function (more) { return olPick(more, book, author); });
    });
  }
  function gbFetch(book, author) {
    var q = "intitle:\"" + book.replace(/"/g, " ") + "\"";
    if (author) q += " inauthor:\"" + author.replace(/"/g, " ") + "\"";
    var url = "https://www.googleapis.com/books/v1/volumes?printType=books&maxResults=5&fields=" +
      encodeURIComponent("items(volumeInfo/title,volumeInfo/authors,volumeInfo/imageLinks)") +
      "&q=" + encodeURIComponent(q);
    var run = gbTail.then(function () { return getJSON(url); });
    gbTail = run.then(function () { return null; }, function () { return null; });
    return run.then(function (data) { return pickGb(book, author, data && data.items); });
  }
  /* One retry on a transport error. An empty answer with an author is asked once by title alone.
     A failure here is that request's alone: the next book still asks Google. */
  function gbOnce(book, author) {
    return gbFetch(book, author).then(null, function () { return gbFetch(book, author); });
  }
  function gbSearch(book, author) {
    return gbOnce(book, author).then(function (urls) {
      if (urls.length || !fold(author)) return urls;
      return gbOnce(book, "");
    });
  }
  function jobFor(book, author) {
    var key = coverId(book, author), job = coverJobs[key];
    if (!job) {
      job = coverJobs[key] = {
        key: key, book: book, author: author, urls: [], failed: {},
        ol: false, olAnswered: false, gb: false, gbAnswered: false, loaded: false, gbPromise: null
      };
    }
    return job;
  }
  function addUrls(job, urls) {
    arr(urls).forEach(function (u) {
      var safe = safeCover(u);
      if (!safe || job.failed[safe] || job.urls.indexOf(safe) >= 0) return;
      job.urls.push(safe);
    });
  }
  function nextUrl(job) {
    var i;
    for (i = 0; i < job.urls.length; i++) if (!job.failed[job.urls[i]]) return job.urls[i];
    return "";
  }
  function rememberMiss(book, author) {
    var job = jobFor(book, author), cur;
    if (job.loaded || !online() || !fold(book)) return;
    cur = storedCover(book, author);
    if (cur) return;
    storeCover(book, author, "");
  }
  function askGoogle(job) {
    if (job.gbPromise) return job.gbPromise;
    job.gb = true;
    job.gbPromise = gbSearch(job.book, job.author).then(function (urls) {
      job.gbAnswered = true;
      addUrls(job, urls);
      var next = nextUrl(job);
      /* A miss is saved only when Open Library answered too. A dead catalog is tried again next visit. */
      if (!next && job.olAnswered) rememberMiss(job.book, job.author);
      else if (!next) coverSkip[job.key] = true;
      return next || "";
    }, function () {
      /* Google did not answer. Remember it for this visit only, not for three days. */
      coverSkip[job.key] = true;
      return "";
    });
    return job.gbPromise;
  }
  /* The next picture to try, or "" when the painted cover should stay. Does not write a hit:
     the picture is saved only after it actually loads. */
  function lookupCovers(book, author) {
    var job, known, pending, p;
    if (!fold(book) || !online()) return Promise.resolve("");
    job = jobFor(book, author);
    if (coverSkip[job.key]) return Promise.resolve("");
    if (coverInflight[job.key]) return coverInflight[job.key];
    known = storedCover(book, author);
    if (known === "") return Promise.resolve("");
    if (known && !job.failed[known]) return Promise.resolve(known);
    pending = nextUrl(job);
    if (pending) return Promise.resolve(pending);
    if (job.ol) {
      if (!job.gb) return askGoogle(job);
      if (!job.gbAnswered && job.gbPromise) return job.gbPromise;
      return Promise.resolve(nextUrl(job));
    }
    job.ol = true;
    p = olSearch(book, author).then(function (urls) {
      job.olAnswered = true;
      addUrls(job, urls);
      var next = nextUrl(job);
      if (next) return next;
      return askGoogle(job);
    }, function () { return askGoogle(job); });
    coverInflight[job.key] = p;
    return p.then(function (url) {
      if (coverInflight[job.key] === p) delete coverInflight[job.key];
      return url || "";
    }, function (err) {
      if (coverInflight[job.key] === p) delete coverInflight[job.key];
      throw err;
    });
  }
  function imageLoaded(book, author, url) {
    var safe = safeCover(url), job;
    if (!safe || !fold(book)) return;
    job = jobFor(book, author);
    job.loaded = true;
    delete coverSkip[job.key];
    storeCover(book, author, safe);
  }
  function imageFailed(book, author, url) {
    var job = jobFor(book, author), safe = safeCover(url) || str(url);
    if (safe) job.failed[safe] = true;
    forgetCover(book, author, safe);
    function go() {
      var next = nextUrl(job);
      if (next) return Promise.resolve(next);
      if (!job.ol && !coverSkip[job.key]) return lookupCovers(book, author);
      if (!job.gb) return askGoogle(job);
      if (!job.gbAnswered && job.gbPromise) return job.gbPromise.then(function (nextUrl) { return nextUrl || ""; });
      if (job.gbAnswered && job.olAnswered) rememberMiss(book, author);
      else coverSkip[job.key] = true;
      return Promise.resolve("");
    }
    if (coverInflight[job.key]) return coverInflight[job.key].then(go, go);
    return go();
  }
  function showCover(key, url) {
    var safe = safeCover(url);
    if (!safe || !doc || !doc.querySelectorAll) return;
    var nodes = doc.querySelectorAll(".rd-cover"), i, box;
    for (i = 0; i < nodes.length; i++) {
      box = nodes[i];
      if (box.getAttribute("data-cover") !== key || box.querySelector(".rd-cover-img")) continue;
      mountImg(box, safe, true);
    }
  }
  function tagCover(box, book, author) {
    box.setAttribute("data-cover", coverId(book, author));
    box.setAttribute("data-book", book);
    box.setAttribute("data-author", author);
  }
  function mountImg(box, url, lookup) {
    if (!url || box.querySelector(".rd-cover-img")) return;
    var img = el("img", { class: "rd-cover-img", alt: "", decoding: "async", referrerpolicy: "no-referrer" });
    var dead = false;
    function fail() {
      var book, author;
      if (dead) return;
      dead = true;
      if (img.parentNode) img.parentNode.removeChild(img);
      box.classList.remove("rd-cover-on");
      if (!lookup || !online()) return;
      /* A card that already left the page must not wipe a cover the new card is still loading. */
      if (doc && typeof doc.contains === "function" && !doc.contains(box)) return;
      book = box.getAttribute("data-book") || "";
      author = box.getAttribute("data-author") || "";
      if (!fold(book)) return;
      imageFailed(book, author, url).then(function (next) {
        if (next) showCover(coverId(book, author), next);
      }, function () {});
    }
    function reveal() {
      var book, author;
      if (dead) return;
      if (img.naturalWidth > 16 && img.naturalHeight > 16) {
        box.classList.add("rd-cover-on");
        if (lookup) {
          book = box.getAttribute("data-book") || "";
          author = box.getAttribute("data-author") || "";
          imageLoaded(book, author, url);
        }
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
    var given = safeCover(r.cover_url), known;
    box.appendChild(fallbackFace(book || headline(r), author));
    if (!fold(book)) {
      if (given) mountImg(box, given, false);
      return box;
    }
    tagCover(box, book, author);
    if (given) {
      addUrls(jobFor(book, author), [given]);
      mountImg(box, given, true);
      return box;
    }
    known = storedCover(book, author);
    if (known) mountImg(box, known, true);
    else if (known === null && online() && typeof root.fetch === "function") {
      root.setTimeout(function () {
        lookupCovers(book, author).then(function (url) {
          if (url) showCover(coverId(book, author), url);
        }, function () {});
      }, 0);
    }
    return box;
  }
  function resetCovers() {
    coverMem = null;
    coverJobs = {};
    coverSkip = {};
    coverInflight = {};
    gbTail = Promise.resolve();
    readsOpen = false;
    try { root.localStorage.removeItem(COVER_STORE); } catch (e) { /* storage blocked */ }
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
    /* Leaving the screen, or signing out: the reads go. Coming back tries a catalog
       that failed on the last visit, without forgetting a picture that did load. */
    route: function (name) {
      if (name === "reads") {
        if (!readsOpen) {
          readsOpen = true;
          coverSkip = {};
          coverJobs = {};
          coverInflight = {};
        }
        return;
      }
      readsOpen = false;
      V = null;
    },
    reset: function () { V = null; },
    // For tests/web/reads.html only: the markup reader, and what is in memory.
    bodyNodes: function (body) { P = P || root.CCCPortal; return bodyNodes(body); },
    /* Cover lookup, for tests/reads_covers.test.js. The screen uses the same functions. */
    covers: {
      fold: fold,
      id: coverId,
      rankTitle: rankTitle,
      authorOk: authorOk,
      safeCover: safeCover,
      pickOl: pickOl,
      pickGb: pickGb,
      stored: storedCover,
      lookup: lookupCovers,
      imageFailed: imageFailed,
      imageLoaded: imageLoaded,
      reset: resetCovers,
      mount: function (box, url, book, author) {
        if (book) tagCover(box, book, author);
        mountImg(box, url, true);
      }
    },
    debug: function () {
      return V && { date: V.date, dates: V.dates.slice(), open: V.open, busy: V.busy, err: V.err, count: reads().length };
    }
  };
})(window);
