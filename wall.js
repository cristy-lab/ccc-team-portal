/* CCC Team Portal "Team wall" screen (0.5.0, Instagram style on branch teamwall-ig), lazily loaded
 * with wall_i18n.js and wall.css. Contract: docs/API.md section 18 and CleanerPortal_design/wall/WALL_SPEC.md.
 * Plan: docs/team-wall/instagram-redesign-plan.md.
 *
 * What this screen is: one feed the whole company sees, newest first, like Instagram: a face and a
 * name on top of every post, then the photo, video or GIF, then the caption, the comments and when.
 * Tapping a face or a name opens that person's page: their picture, name, region and a grid of what
 * they posted. A region filter and tappable hashtags, as before.
 *
 * The rules it keeps:
 *   * NO SOCIAL GRAPH. A person's page is a filter by person, like the region chips are a filter by
 *     region. No follow, no follower, no count of either, anywhere.
 *   * The rules screen is read once before a person's first post, kept on the phone by person id, so
 *     a shared phone asks the next person too.
 *   * Nothing about a post, a comment, a face or a video is written to phone storage. Everything the
 *     wall fetches lives in memory and goes on sign out. These phones are shared.
 *   * Every new piece follows its switch from the backend (comments_on, video_on, gif_on, avatars_on),
 *     so the live wall does not change until the office types on.
 *   * The security policy allows no inline style, so colours are classes and sizes are set through
 *     the element's style object, never a style attribute in markup.
 *   * It needs no dashboard, so a failing dashboard cannot stop it.
 */
(function (root) {
  "use strict";

  var P = null, V = null;
  var doc = root.document;
  var SEEN_RULES = "ccc.wall.rules";          // the only thing kept, and it holds person ids only
  var KEY = /^[a-f0-9]{20}$/;
  // The backend's numbers (docs/API.md 18.7), checked here first so a phone never uploads what the
  // backend would refuse. The backend checks again, because a phone can be lied to.
  var LIM = { videoMs: 15000, videoBytes: 7000000, posterBytes: 250000, posterPx: 1280, squeezePx: 720,
              gifBytes: 3000000, gifPx: 1280, comment: 300, note: 200, faces: 24 };

  var EMOJI = [
    { e: "❤️", k: "wall_react_heart" },
    { e: "👏", k: "wall_react_clap" },
    { e: "🎉", k: "wall_react_party" },
    { e: "😂", k: "wall_react_laugh" },
    { e: "🔥", k: "wall_react_fire" },
    { e: "💪", k: "wall_react_strong" }
  ];

  /* In memory only, and dropped by reset(): faces by key, and the media of each post by number. */
  var AV = {}, AVGONE = {}, avAsking = false;
  var MEDIA = {};

  function blank() {
    return {
      step: "list",        // list, rules, compose, person
      items: [],
      more: false,
      busy: false,
      ready: false,
      msg: null,
      region: "",          // "" is everything
      tag: "",
      canHide: false,
      photosOn: false,
      commentsOn: false,
      videoOn: false,
      gifOn: false,
      avatarsOn: false,
      me: null,
      draft: emptyDraft(),
      photoBusy: false,
      viewing: null,       // the one photo opened on its own, or null
      person: null,        // the person's page on screen, or null
      sheet: null,         // the comments of one post, or null
      who: null,           // who reacted to one post, or null
      reacting: 0,         // reactions on their way to the backend
      report: null,        // the report being written, or null
      // Division groups (docs/API.md 18.12): the switch, my groups, and the group tab on screen.
      groupsOn: false,
      groups: [],
      group: "",           // "" is every post this person may see
      reportsOpen: 0,      // the office only: reported things waiting (18.13)
      admin: null,         // the office's groups screen, or null
      review: null,        // the office's reports screen, or null
      // Which posts and comments are showing the translation. Memory only, dropped with V.
      trOn: {},
      trBusy: {},
      trErr: {},
      trSame: {},
      gifs: null           // the GIF sheet, or null
    };
  }
  function emptyDraft() { return { text: "", photo: null, media: null, id: "", audience: "" }; }

  function t(k, p) { return P.t(k, p); }
  function h(tag, a, kids) { return P.h(tag, a, kids); }
  function style(el, prop, value) { el.style[prop] = value; return el; }
  function lang() { return P.state.lang === "es" ? "es" : "en"; }

  /* ---- translation (English and Spanish only) ----
     A post the backend already translated carries tr_text in the reader's language. That text is
     used first, so a tap does not ask again. A comment, or a post with no translation yet, is
     translated when somebody asks, kept in memory for this visit, and dropped on sign out with
     everything else. Nothing is written to phone storage: these phones are shared.
     Photo captions are the post's own words, so they translate with the post. Words printed inside
     a photograph are not read. The backend cannot see into a picture, and this phone has no vision
     service. */
  var TR_CACHE = {};
  var ES_WORDS = { el: 1, la: 1, los: 1, las: 1, una: 1, unos: 1, unas: 1, que: 1, del: 1, por: 1, para: 1, con: 1, sus: 1, esta: 1, esto: 1, hay: 1, muy: 1, bien: 1, gracias: 1, feliz: 1, cumpleanos: 1, equipo: 1, hoy: 1, dia: 1, hola: 1, somos: 1, estamos: 1, ustedes: 1, usted: 1, buen: 1, buena: 1, buenos: 1, buenas: 1, amigo: 1, amiga: 1, amigos: 1, casa: 1, foto: 1, fotos: 1, trabajo: 1, mas: 1, como: 1, pero: 1 };
  var EN_WORDS = { the: 1, and: 1, you: 1, your: 1, we: 1, our: 1, is: 1, are: 1, was: 1, were: 1, this: 1, that: 1, with: 1, for: 1, from: 1, have: 1, has: 1, happy: 1, birthday: 1, team: 1, today: 1, good: 1, great: 1, thanks: 1, thank: 1, hello: 1, love: 1, what: 1, when: 1, where: 1, just: 1, very: 1, really: 1, amazing: 1, beautiful: 1, day: 1, work: 1, they: 1, their: 1, not: 1, but: 1, can: 1, will: 1, her: 1, his: 1, she: 1, he: 1 };

  function normSpace(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  function foldWord(w) { return w.replace(/á/g, "a").replace(/é/g, "e").replace(/í/g, "i").replace(/ó/g, "o").replace(/ú/g, "u").replace(/ü/g, "u").replace(/ñ/g, "n"); }

  /* "es" or "en" when the words lean one way, "" when there are words but no signal, "none" when
     there is nothing to translate (a reaction, a name of two letters, only emoji). */
  function guessLang(text) {
    var s = String(text || "").toLowerCase();
    s = s.replace(/https?:\/\/\S+/g, " ").replace(/#[0-9a-zà-ɏ_]{1,30}/gi, " ");
    var marks = (s.match(/[áéíóúüñ¿¡]/g) || []).length;
    var words = s.replace(/[^a-zà-ɏ¿¡]+/gi, " ").trim().split(/\s+/);
    var es = marks * 3, en = 0, long = 0, i, w, folded;
    for (i = 0; i < words.length; i++) {
      w = words[i];
      if (!w) continue;
      if (w.length >= 3) long++;
      folded = foldWord(w);
      if (ES_WORDS[w] || ES_WORDS[folded]) es += 2;
      if (EN_WORDS[w]) en += 2;
    }
    if (es >= en + 2 && es > 0) return "es";
    if (en >= es + 2 && en > 0) return "en";
    return long ? "" : "none";
  }

  function serverTr(obj) {
    if (!obj || typeof obj !== "object") return { text: "", lang: "" };
    if (typeof obj.tr_text === "string" && obj.tr_text && (obj.tr_lang === "en" || obj.tr_lang === "es")) {
      return { text: obj.tr_text, lang: obj.tr_lang };
    }
    var tr = obj.tr;
    if (tr && typeof tr.text === "string" && tr.text && (tr.lang === "en" || tr.lang === "es")) {
      return { text: tr.text, lang: tr.lang };
    }
    return { text: "", lang: "" };
  }

  /* Whether to offer Translate, and into which language. A post already in the reader's language
     hides the button. One the backend already turned into that language uses the saved words. */
  function translationPlan(text, userLang, trText, trLang) {
    var clean = normSpace(text);
    var target = userLang === "es" ? "es" : "en";
    var source = clean ? guessLang(clean) : "none";
    var server = trText && trLang === target && normSpace(trText) !== clean ? String(trText) : "";
    if (!clean) return { show: false, target: target, serverText: "", source: source };
    if (server) return { show: true, target: target, serverText: server, source: source };
    if (source === "none" || source === target) return { show: false, target: target, serverText: "", source: source };
    return { show: true, target: target, serverText: "", source: source };
  }

  function trKey(target, text) { return target + "\n" + text; }
  function trClear() { TR_CACHE = {}; }

  function parseGtx(data) {
    var rows = data && data[0];
    if (!Array.isArray(rows)) return "";
    var out = "", i;
    for (i = 0; i < rows.length; i++) {
      if (rows[i] && typeof rows[i][0] === "string") out += rows[i][0];
    }
    return out;
  }

  /* fetcher(text, target) resolves a string or a Google translate JSON array. A second call for
     the same words and language does not call fetcher again. */
  function translateCached(text, target, fetcher) {
    var clean = String(text || "");
    var k = trKey(target === "es" ? "es" : "en", clean);
    if (Object.prototype.hasOwnProperty.call(TR_CACHE, k)) {
      return Promise.resolve({ text: TR_CACHE[k], fromCache: true, same: normSpace(TR_CACHE[k]) === normSpace(clean) });
    }
    return Promise.resolve().then(function () { return fetcher(clean, target === "es" ? "es" : "en"); }).then(function (raw) {
      var out = typeof raw === "string" ? raw : parseGtx(raw);
      if (!normSpace(out)) return Promise.reject(new Error("wall_translate_err"));
      var same = normSpace(out) === normSpace(clean);
      TR_CACHE[k] = same ? clean : String(out);
      return { text: TR_CACHE[k], fromCache: false, same: same };
    });
  }

  function fetchGtx(text, target) {
    var tl = target === "es" ? "es" : "en";
    var url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + tl + "&dt=t&q=" + encodeURIComponent(String(text || "").slice(0, 1000));
    return root.fetch(url, { method: "GET", credentials: "omit", cache: "no-store" }).then(function (res) {
      if (!res || !res.ok) throw new Error("wall_translate_err");
      return res.json();
    });
  }

  /* ---- GIFs: a search like the phone keyboard, not the photo library ----
     The old control was a file input that only accepts image/gif. On a phone that library is
     usually empty, because a GIF from the keyboard is not a photo. The grid below asks GifSnap,
     which needs no key, and the chosen file is still checked here before it is posted.
     Ids are rebuilt into one host. A title or an address in the answer cannot point the phone
     anywhere else. */
  var GIF_CACHE = {};
  var GIF_BLOCK = /\b(porn|porno|nsfw|nude|naked|hentai|xxx|sexo|desnudo|desnuda)\b/i;
  var GIF_ID = /^[A-Za-z0-9_-]{1,80}$/;
  var GIF_URL = /^https:\/\/media\.gifsnap\.com\/gifs\/[A-Za-z0-9_-]{1,80}\.gif$/;
  var gifTimer = 0;

  function gifFileUrl(id) {
    return GIF_ID.test(id) ? "https://media.gifsnap.com/gifs/" + id + ".gif" : "";
  }
  function gifPreviewUrl(id) {
    return GIF_ID.test(id) ? "https://media.gifsnap.com/thumbnails/" + id + ".webp" : "";
  }
  function gifUrlOk(url) { return GIF_URL.test(String(url || "")); }

  function gifEndpoint(query, page) {
    var p = page > 0 ? Math.floor(page) : 1;
    var q = normSpace(query).slice(0, 60);
    if (!q) return "https://gifsnap.com/api/v1/gifs/trending?page=" + p + "&limit=18";
    return "https://gifsnap.com/api/v1/gifs/search?q=" + encodeURIComponent(q) + "&page=" + p + "&limit=18";
  }

  function parseGifList(payload) {
    var data = payload && Array.isArray(payload.data) ? payload.data : [];
    var out = [], seen = {}, i, g, id, title, file, w, hgt;
    for (i = 0; i < data.length; i++) {
      g = data[i];
      if (!g || g.nsfw === true || g.is_nsfw === true) continue;
      id = String(g.id || "");
      title = normSpace(g.title || "");
      if (GIF_BLOCK.test(title) || seen[id]) continue;
      file = gifFileUrl(id);
      if (!file) continue;
      w = Math.max(0, Math.round(+g.width || 0));
      hgt = Math.max(0, Math.round(+g.height || 0));
      if (w > LIM.gifPx || hgt > LIM.gifPx) continue;
      seen[id] = 1;
      out.push({ id: id, title: title, file: file, preview: gifPreviewUrl(id), w: w, h: hgt });
    }
    return out;
  }

  function readGifPage(payload) {
    return { items: parseGifList(payload), more: !!(payload && payload.pagination && payload.pagination.has_next) };
  }

  function gifClear() { GIF_CACHE = {}; root.clearTimeout(gifTimer); gifTimer = 0; }

  /* fetcher(url) resolves the JSON body. A repeat of the same search and page does not call it. */
  function gifPageCached(query, page, fetcher) {
    var q = normSpace(query).slice(0, 60);
    var p = page > 0 ? Math.floor(page) : 1;
    var key = (q || "*") + "|" + p;
    if (GIF_CACHE[key]) return Promise.resolve({ page: GIF_CACHE[key], fromCache: true });
    return Promise.resolve().then(function () { return fetcher(gifEndpoint(q, p)); }).then(function (payload) {
      var pageData = readGifPage(payload);
      GIF_CACHE[key] = pageData;
      return { page: pageData, fromCache: false };
    });
  }

  /* The header check the backend repeats. b64 is the raw base64 of the file, not a data: URL. */
  function gifCheck(b64) {
    try {
      var head = root.atob(String(b64 || "").replace(/\s/g, "").slice(0, 16));
      var sig = head.slice(0, 6);
      var w = head.charCodeAt(6) | (head.charCodeAt(7) << 8);
      var hgt = head.charCodeAt(8) | (head.charCodeAt(9) << 8);
      if ((sig !== "GIF87a" && sig !== "GIF89a") || !w || !hgt) return { ok: false, key: "wall_err_gif" };
      if (Math.max(w, hgt) > LIM.gifPx) return { ok: false, key: "wall_err_gif_big" };
      return { ok: true, w: w, h: hgt };
    } catch (e) {
      return { ok: false, key: "wall_err_gif" };
    }
  }

  function splitGifComment(text) {
    var raw = String(text || "");
    var re = /https:\/\/media\.gifsnap\.com\/gifs\/[A-Za-z0-9_-]{1,80}\.gif/;
    var found = re.exec(raw);
    if (!found) return { text: normSpace(raw), url: "" };
    var url = found[0];
    var rest = (raw.slice(0, found.index) + " " + raw.slice(found.index + url.length));
    return { text: normSpace(rest), url: url };
  }

  function composeComment(text, url) {
    var words = normSpace(text);
    if (url) {
      if (!gifUrlOk(url)) return { error: "wall_err_gif" };
      var body = words ? words + "\n" + url : url;
      if (body.length > LIM.comment) return { error: "wall_err_comment_long" };
      return { text: body };
    }
    if (!words) return { error: "empty" };
    if (words.length > LIM.comment) return { error: "wall_err_comment_long" };
    return { text: words };
  }

  /* ---- who has read the rules, on this phone, by person id ---- */
  function hasReadRules() {
    try {
      var raw = root.localStorage.getItem(SEEN_RULES) || "";
      return raw.split(",").indexOf(P.state.person.id) >= 0;
    } catch (e) {
      return false;                           // storage blocked: ask again, which is the safe way
    }
  }
  function rememberRules() {
    try {
      var raw = root.localStorage.getItem(SEEN_RULES) || "";
      var ids = raw.split(",").filter(function (s) { return s; });
      if (ids.indexOf(P.state.person.id) < 0) ids.push(P.state.person.id);
      root.localStorage.setItem(SEEN_RULES, ids.slice(-40).join(","));
    } catch (e) { /* storage blocked, they read it again next time */ }
  }

  /* ---- loading ---- */
  function flags(res) {
    V.canHide = !!res.can_hide;
    V.photosOn = !!res.photos_on;
    V.commentsOn = !!res.comments_on;
    V.videoOn = !!res.video_on;
    V.gifOn = !!res.gif_on;
    V.avatarsOn = !!res.avatars_on;
    if (res.me && typeof res.me === "object") V.me = res.me;
    V.groupsOn = !!res.groups_on;
    V.groups = Array.isArray(res.groups) ? res.groups : [];
    if (typeof res.reports_open === "number") V.reportsOpen = res.reports_open;
  }

  function load(more) {
    if (V.busy) return;
    V.busy = true;
    var body = { token: P.state.token };
    if (V.region) body.region = V.region;
    if (V.tag) body.tag = V.tag;
    if (V.group) body.group = V.group;
    if (more && V.items.length) body.before_seq = V.items[V.items.length - 1].seq;
    var mine = V;
    P.api("feed_list", body).then(function (res) {
      if (V !== mine) return;
      V.busy = false;
      if (res.ok === true) {
        V.items = more ? V.items.concat(res.items || []) : (res.items || []);
        V.more = !!res.more;
        flags(res);
        V.ready = true;
        if (V.msg && V.msg.key === "wall_err_list") V.msg = null;
        thumbs(V.items);
        loadWho();
      } else {
        V.msg = { key: "wall_err_list", kind: "error" };
      }
      P.render();
    });
  }

  /* The thumbnails of whatever is on screen, in one call, after the words are already readable.
     A post is worth reading before its picture arrives, so this never blocks the list. */
  function thumbs(items) {
    var want = items.filter(function (it) { return it.photo && !it.photo.data_url && !it.photo.thumbAsked; })
                    .slice(0, 12);
    if (!want.length) return;
    want.forEach(function (it) { it.photo.thumbAsked = true; });
    P.api("feed_photo", { token: P.state.token, size: "thumb", seqs: want.map(function (it) { return it.seq; }) })
      .then(function (res) {
        if (!V || res.ok !== true || !res.photos) return;
        var by = {};
        res.photos.forEach(function (ph) { by[ph.seq] = ph; });
        var changed = false;
        allItems().forEach(function (it) {
          if (it.photo && by[it.seq]) { it.photo.data_url = by[it.seq].data_url; changed = true; }
        });
        if (changed && !typing()) P.render();
      });
  }

  /* Every post the screen holds: the feed and the person's page, which can share a post. */
  function allItems() {
    var out = V.items.slice();
    if (V.person) out = out.concat(V.person.items);
    return out;
  }

  /* Somebody is writing in a box that a render would replace. Never redraw under them. */
  function typing() {
    var a = doc.activeElement;
    return !!V && (V.step === "compose" || (!!a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && !!a.closest && !!a.closest(".wl")));
  }

  /* ---- faces: a picture when there is one, else initials in the person's own colour ---- */

  /* Six tones, every one of which holds white text in light and in dark. The tone comes from the
     person's id, so somebody is always the same colour. It is set through the element's style
     object: the site's security policy refuses a style attribute written as text, and allows this. */
  var AVATAR_TONES = ["#1B175A", "#2E6F4E", "#8A3B12", "#6A2E6E", "#14506E", "#7A1F3D"];
  var TONES = AVATAR_TONES.length;

  function initials(name) {
    var parts = String(name || "").trim().split(/\s+/);
    var out = "";
    for (var i = 0; i < parts.length && out.length < 2; i++) {
      var c = parts[i].charAt(0);
      if (c && c !== ".") out += c.toUpperCase();
    }
    return out || "?";
  }

  function avatarTone(id) {
    var n = 0, str = String(id || "");
    for (var i = 0; i < str.length; i++) n = (n * 31 + str.charCodeAt(i)) >>> 0;
    return n % TONES;
  }

  function liveKey(k) { return V && V.avatarsOn && typeof k === "string" && KEY.test(k) && !AVGONE[k] ? k : ""; }

  /* A round face. size is a class: s28, s36 (the default) or s96. */
  function face(pid, name, key, size) {
    var k = liveKey(key);
    var a = h("span", { class: "wl-ava " + (size || "s36"), "aria-hidden": "true",
                        "data-ini": initials(name), "data-avk": k && !AV[k] ? k : null });
    style(a, "backgroundColor", AVATAR_TONES[avatarTone(pid)]);
    paint(a, k);
    return a;
  }

  function paint(a, k) {
    while (a.firstChild) a.removeChild(a.firstChild);
    if (k && AV[k]) {
      a.appendChild(h("img", { src: AV[k], alt: "", decoding: "async" }));
      a.classList.add("has-pic");
    } else {
      a.appendChild(doc.createTextNode(a.getAttribute("data-ini") || ""));
    }
  }

  /* The faces on screen that are not in memory yet, 24 at a time, after the words are drawn. */
  function askFaces() {
    if (!V || !V.avatarsOn || avAsking || V.avPaused) return;
    var keys = [];
    Array.prototype.forEach.call(doc.querySelectorAll(".wl [data-avk]"), function (n) {
      var k = n.getAttribute("data-avk");
      if (k && !AV[k] && !AVGONE[k] && keys.indexOf(k) < 0 && keys.length < LIM.faces) keys.push(k);
    });
    if (!keys.length) return;
    avAsking = true;
    var mine = V;
    P.api("feed_avatars", { token: P.state.token, avatars: keys }).then(function (res) {
      avAsking = false;
      if (V !== mine) return;
      if (res.ok !== true) {
        // A limit or a failure leaves initials, which is still a readable wall. Not asked again.
        V.avPaused = true;
        return;
      }
      (res.photos || []).forEach(function (p) {
        if (p && KEY.test(p.avatar) && typeof p.data_url === "string" && p.data_url.indexOf("data:image/jpeg;base64,") === 0) {
          AV[p.avatar] = p.data_url;
        }
      });
      keys.forEach(function (k) {
        if (!AV[k]) AVGONE[k] = true;
        Array.prototype.forEach.call(doc.querySelectorAll('.wl [data-avk="' + k + '"]'), function (a) {
          a.removeAttribute("data-avk");
          paint(a, AV[k] ? k : "");
        });
      });
      askFaces();
    });
  }

  /* ---- time ---- */
  function ago(at) {
    var ms = Date.parse(at || "");
    if (!ms) return "";
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return t("wall_time_now");
    if (s < 3600) return t("wall_time_min", { n: Math.floor(s / 60) });
    if (s < 86400) return t("wall_time_h", { n: Math.floor(s / 3600) });
    if (s < 7 * 86400) return t("wall_time_d", { n: Math.floor(s / 86400) });
    var d = new Date(ms);
    var opts = { month: "short", day: "numeric" };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    try { return d.toLocaleDateString(lang() === "es" ? "es-US" : "en-US", opts); } catch (e) { return d.toDateString(); }
  }
  function when(at, cls) {
    return h("time", { class: cls || "wl-time", datetime: String(at || ""), text: ago(at) });
  }
  function clock(ms) {
    var s = Math.max(1, Math.round((Number(ms) || 0) / 1000));
    return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
  }

  /* ---- the list ---- */
  function regionChips() {
    // The regions people have actually posted from, plus the reader's own, so the row is never
    // a list of places with nothing in them.
    var seen = {};
    V.items.forEach(function (it) { if (it.region) seen[it.region] = true; });
    if (P.state.person.region) seen[P.state.person.region] = true;
    if (V.region) seen[V.region] = true;
    var names = Object.keys(seen).sort();
    var row = h("div", { class: "wl-chips wl-scroll", role: "group", "aria-label": t("wall_filter_label") });
    row.appendChild(chip("", t("wall_all")));
    names.forEach(function (n) { row.appendChild(chip(n, n)); });
    return slide(row);
  }

  /* A row that scrolls sideways (the regions, the groups) runs to both edges of the screen and fades
     out on the side that has more, so it never looks cut off. The fade is a class, set from where the
     row is scrolled to, after each drawing and on every scroll. */
  function slide(row) {
    row.addEventListener("scroll", function () { fade(row); }, { passive: true });
    return row;
  }
  function fade(row) {
    var more = row.scrollWidth - row.clientWidth;
    row.classList.toggle("fade-l", more > 2 && row.scrollLeft > 2);
    row.classList.toggle("fade-r", more > 2 && row.scrollLeft < more - 2);
  }
  function fadeAll() {
    Array.prototype.forEach.call(doc.querySelectorAll(".wl .wl-scroll"), function (row) {
      fade(row);
      // The chosen one in view, so a tab picked off the edge does not stay half hidden.
      var on = row.querySelector(".on");
      if (on && !row.getAttribute("data-shown")) {
        row.setAttribute("data-shown", "1");
        if (on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - 24;
        fade(row);
      }
    });
  }

  function groupName(g) {
    return !g ? "" : lang() === "es" ? (g.name_es || g.name_en || "") : (g.name_en || "");
  }

  /* Division groups (18.12): "All posts" and then each of my groups, as tabs over the wall. Only while
     the switch is on and the person is in a group, so the live wall does not change until then. */
  function groupTabs() {
    if (!V.groupsOn || !V.groups.length) return null;
    var row = h("div", { class: "wl-gtabs wl-scroll", role: "group", "aria-label": t("wall_groups_label") });
    var tab = function (value, label) {
      var on = V.group === value;
      return h("button", { type: "button", class: "wl-gtab" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false", text: label,
        on: { click: function () { if (V.group === value) return; V.group = value; V.items = []; V.ready = false; load(false); P.render(); } } });
    };
    row.appendChild(tab("", t("wall_groups_all")));
    V.groups.forEach(function (g) { row.appendChild(tab(g.group_id, groupName(g))); });
    return slide(row);
  }

  /* The small label on a group post: who it is for. It sits inside the name button, whose own label a
     screen reader reads instead, so the words for a screen reader go beside the button (groupSaid). */
  function groupLabel(aud) {
    if (!aud || !aud.group_id) return null;
    return h("span", { class: "wl-glabel", "aria-hidden": "true" }, [
      h("span", { class: "wl-glock" }), h("span", { text: groupName(aud) })
    ]);
  }
  function groupSaid(aud) {
    return aud && aud.group_id ? h("span", { class: "sr-only", text: t("wall_group_posted", { group: groupName(aud) }) }) : null;
  }

  function chip(value, label) {
    var on = V.region === value;
    return h("button", {
      type: "button", class: "wl-chip" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false",
      text: label,
      on: { click: function () { V.region = value; V.items = []; V.ready = false; load(false); P.render(); } }
    });
  }

  function tagBar() {
    if (!V.tag) return null;
    return h("div", { class: "wl-tagbar" }, [
      h("span", { text: t("wall_showing_tag", { tag: V.tag }) }),
      h("button", {
        type: "button", class: "wl-linkbtn", text: t("wall_tag_clear"),
        on: { click: function () { V.tag = ""; V.items = []; V.ready = false; load(false); P.render(); } }
      })
    ]);
  }

  /* A post's words, with its hashtags made tappable. */
  function words(text, langCode) {
    var out = h("p", { class: "wl-text", lang: langCode === "en" || langCode === "es" ? langCode : null });
    var re = /#([0-9A-Za-zÀ-ɏ_]{1,30})/g;
    var at = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > at) out.appendChild(doc.createTextNode(text.slice(at, m.index)));
      (function (tag) {
        out.appendChild(h("button", {
          type: "button", class: "wl-tag", text: "#" + tag,
          on: { click: function () { showTag(tag.toLowerCase()); } }
        }));
      })(m[1]);
      at = m.index + m[0].length;
    }
    if (at < text.length) out.appendChild(doc.createTextNode(text.slice(at)));
    return out;
  }

  function showTag(tag) {
    V.tag = tag;
    V.items = [];
    V.ready = false;
    V.step = "list";
    V.person = null;
    load(false);
    P.render();
  }

  function reactions(item) {
    var row = h("div", { class: "wl-reacts" });
    EMOJI.forEach(function (x) {
      var mine = (item.mine || []).indexOf(x.e) >= 0;
      var n = (item.counts || {})[x.e] || 0;
      row.appendChild(h("button", {
        type: "button",
        class: "wl-react" + (mine ? " on" : ""),
        "aria-pressed": mine ? "true" : "false",
        "aria-label": t(x.k),
        on: { click: function () { react(item, x.e); } }
      }, [
        h("span", { class: "wl-emoji", "aria-hidden": "true", text: x.e }),
        n ? h("span", { class: "wl-n", text: String(n) }) : null
      ]));
    });
    // The speech bubble, Instagram's comment button, with how many there are.
    if (V.commentsOn || item.comment_count) {
      var n = item.comment_count || 0;
      row.appendChild(h("button", {
        type: "button", class: "wl-bubble",
        "aria-label": n ? t("wall_comments_n", { n: n }) : t("wall_comment_add"),
        on: { click: function () { openSheet(item, !n); } }
      }, [bubbleIcon(), n ? h("span", { class: "wl-n", text: String(n) }) : null]));
    }
    return row;
  }

  function bubbleIcon() {
    var i = P.icon("chat");
    i.setAttribute("class", "wl-ico");
    return i;
  }

  function react(item, emoji) {
    // Shown at once, then corrected by the answer. A reaction that does not land is not worth a
    // spinner, and the next load puts it right.
    var mine = item.mine || (item.mine = []);
    var i = mine.indexOf(emoji);
    item.counts = item.counts || {};
    if (i >= 0) {
      mine.splice(i, 1);
      item.counts[emoji] = Math.max(0, (item.counts[emoji] || 1) - 1);
    } else {
      mine.push(emoji);
      item.counts[emoji] = (item.counts[emoji] || 0) + 1;
    }
    P.render();
    var mineV = V;
    V.reacting++;
    P.api("feed_react", { token: P.state.token, seq: item.seq, emoji: emoji }).then(function () {
      if (V !== mineV) return;
      V.reacting--;
      loadWho();                              // an open list of who reacted follows
    });
  }

  /* A face or a name that opens the person's page. People's pages come with faces, behind
     wall_avatars: with it off nothing here is a button and the wall is the one that is live today. */
  function toPerson(tag, cls, pid, name, kids) {
    if (!V.avatarsOn) return h(tag === "button" ? "span" : tag, { class: cls + " wl-plain" }, kids);
    return h("button", {
      type: "button", class: cls, "aria-label": t("wall_person_open", { name: name }),
      on: { click: function () { openPerson(pid, name); } }
    }, kids);
  }

  /* Who posted it: face, name and region, one button that opens their page. */
  function head(item) {
    var kids = [
      toPerson("button", "wl-whobtn", item.person_id, item.display_name, [
        face(item.person_id, item.display_name, item.avatar),
        h("span", { class: "wl-who" }, [
          h("span", { class: "wl-name", text: item.display_name }),
          item.region ? h("span", { class: "wl-region", text: item.region }) : null,
          groupLabel(item.audience)
        ])
      ]),
      groupSaid(item.audience)
    ];
    // Anybody may report somebody else's post to the office. It came with comments, so it follows
    // that switch: with comments off the wall looks exactly as it does live.
    if (V.commentsOn && !item.is_mine) {
      kids.push(h("button", {
        type: "button", class: "wl-dots", "aria-label": t("wall_report_post"),
        on: { click: function (e) { openReport({ target: "post", seq: item.seq }, e.currentTarget); } }
      }, [h("span", { "aria-hidden": "true", text: "⋯" })]));
    }
    return h("div", { class: "wl-head" }, kids);
  }

  function cachedTr(text, plan) {
    if (plan.serverText) return plan.serverText;
    var k = trKey(plan.target, text);
    return Object.prototype.hasOwnProperty.call(TR_CACHE, k) ? TR_CACHE[k] : "";
  }

  function shownLang(showing, plan) {
    if (showing) return plan.target;
    return plan.source === "en" || plan.source === "es" ? plan.source : "";
  }

  /* A plan whose answer was the same words is not offered again for that language. */
  function livePlan(key, plan) {
    if (V.trSame[key] === plan.target && !plan.serverText) {
      return { show: false, target: plan.target, serverText: "", source: plan.source };
    }
    return plan;
  }

  function translateButton(key, text, plan) {
    if (!plan.show || !text) return null;
    var showing = V.trOn[key] === plan.target;
    var busy = !!V.trBusy[key];
    var label = busy ? t("wall_translating") : showing ? t("wall_see_original") : t("wall_translate");
    return h("button", {
      type: "button", class: "wl-trbtn", disabled: busy ? true : null,
      "aria-busy": busy ? "true" : "false", text: label,
      on: { click: function () { onTranslate(key, text, plan); } }
    });
  }

  function onTranslate(key, text, plan) {
    if (!V || V.trBusy[key]) return;
    delete V.trErr[key];
    if (V.trOn[key] === plan.target) {
      delete V.trOn[key];
      paintWall();
      return;
    }
    var ready = cachedTr(text, plan);
    if (ready) {
      if (normSpace(ready) === normSpace(text)) V.trSame[key] = plan.target;
      else V.trOn[key] = plan.target;
      paintWall();
      return;
    }
    V.trBusy[key] = true;
    paintWall();
    var mine = V;
    translateCached(text, plan.target, fetchGtx).then(function (res) {
      if (V !== mine) return;
      delete V.trBusy[key];
      if (res.same) V.trSame[key] = plan.target;
      else V.trOn[key] = plan.target;
      paintWall();
    }, function () {
      if (V !== mine) return;
      delete V.trBusy[key];
      V.trErr[key] = true;
      paintWall();
    });
  }

  /* A render replaces the comment box. Leave it alone while somebody is typing in it. */
  function paintWall() {
    var box = doc.querySelector(".wl-sheet .wl-cwrite");
    var list = doc.querySelector(".wl-sheet .wl-clist-wrap");
    if (list && box && doc.activeElement === box && !V.gifs) {
      list.parentNode.replaceChild(commentList(), list);
      askFaces();
      return;
    }
    var refocus = doc.activeElement && doc.activeElement.classList && doc.activeElement.classList.contains("wl-gifsearch");
    P.render();
    if (refocus && V && V.gifs) focusLater(".wl-gifsearch");
  }

  function captionBlock(item) {
    var text = normSpace(item.text);
    if (!text) return null;
    var tr = serverTr(item);
    var key = "p" + item.seq;
    var plan = livePlan(key, translationPlan(text, lang(), tr.text, tr.lang));
    var showing = plan.show && V.trOn[key] === plan.target;
    var translated = showing ? cachedTr(text, plan) : "";
    var shown = showing && translated ? translated : item.text;
    var kids = [words(shown, shownLang(!!(showing && translated), plan))];
    var btn = translateButton(key, text, plan);
    if (btn) kids.push(btn);
    if (V.trErr[key]) kids.push(h("p", { class: "wl-trerr", role: "alert", text: t("wall_translate_err") }));
    return h("div", { class: "wl-cap" }, kids);
  }

  function card(item) {
    var body = [head(item)];

    /* THE PHOTOGRAPH, THE VIDEO OR THE GIF IS THE POST: edge to edge, its own shape. */
    var media = mediaBlock(item);
    if (media) body.push(media);

    body.push(reactions(item));
    if (EMOJI.some(function (x) { return (item.counts || {})[x.e]; })) {
      body.push(h("button", { type: "button", class: "wl-whob", "aria-haspopup": "dialog", text: t("wall_who"),
                              on: { click: function () { openWho(item.seq); } } }));
    }

    // The words, under the picture, the way a caption goes. Translate sits on that caption.
    var caption = captionBlock(item);
    if (caption) body.push(caption);

    var talk = commentsPreview(item);
    if (talk) body.push(talk);
    body.push(when(item.at));

    if (V.canHide) {
      body.push(h("div", { class: "wl-admin" }, [
        h("button", {
          type: "button", class: "wl-linkbtn wl-danger", text: t("wall_hide"),
          on: { click: function () { hide(item); } }
        })
      ]));
    }
    /* A post with no picture is still a note, so it keeps a box to sit in. One with a picture does
       not: the picture is its own edge. */
    return h("li", { class: "wl-card" + (item.photo || item.media ? " wl-haspic" : " wl-note"), "data-card": String(item.seq) }, body);
  }

  /* The newest two comments under the caption, one line each, and the way to all of them. */
  function commentsPreview(item) {
    var n = item.comment_count || 0;
    var list = item.comments || [];
    if (!n && !V.commentsOn) return null;
    var kids = [];
    if (n > list.length) {
      kids.push(h("button", { type: "button", class: "wl-allc", text: t("wall_comments_all", { n: n }),
                              on: { click: function () { openSheet(item, false); } } }));
    }
    list.forEach(function (c) { kids.push(commentPreview(c)); });
    if (V.commentsOn) {
      kids.push(h("button", { type: "button", class: "wl-addc", text: t("wall_comment_add"),
                              on: { click: function () { openSheet(item, true); } } }));
    }
    return h("div", { class: "wl-talk" }, kids);
  }

  /* ---- the media of a post ---- */
  /* A video or a GIF keeps its own shape up to 4 by 5, the tallest a post goes on Instagram. A phone
     video is 9 by 16, which drawn full width is a screen and a half of one post. So an upright one is
     held to 4 by 5 and shown WHOLE, nothing cropped, on a soft blurred copy of its own poster, the
     way the big apps show it: no black bars, and nobody's head cut off. The same before and while it
     plays, so tapping play does not change the picture's frame. */
  function isTall(w, hgt) { return w > 0 && hgt > 0 && hgt / w > 1.25; }
  function shape(el, w, hgt) {
    style(el, "aspectRatio", w > 0 && hgt > 0 && !isTall(w, hgt) ? w + " / " + hgt : "4 / 5");
    return el;
  }
  /* The blurred backdrop of an upright clip, or nothing when it is not upright or not here yet. */
  function backdrop(src, w, hgt) {
    return src && isTall(w, hgt) ? h("img", { class: "wl-bg", src: src, alt: "", "aria-hidden": "true" }) : null;
  }

  function mediaBlock(item) {
    if (item.photo) return photoBlock(item);
    var m = item.media;
    if (!m) return null;
    var M = MEDIA[item.seq] || (MEDIA[item.seq] = {});
    var name = item.display_name;
    var tall = isTall(m.w, m.h) ? " wl-tall" : "";
    if (m.type === "gif") {
      var alt = t("wall_gif_alt", { name: name });
      return shape(h("div", { class: "wl-shot wl-media wl-gif" + tall, "data-seq": String(item.seq), "data-kind": "gif" }, [
        backdrop(M.file, m.w, m.h),
        M.file ? h("img", { class: "wl-img wl-fit", src: M.file, alt: alt })
               : h("span", { class: "wl-gone wl-wait", role: "img", "aria-label": alt }),
        h("span", { class: "wl-badge", "aria-hidden": "true", text: "GIF" })
      ]), m.w, m.h);
    }
    // A video: its poster and a play button until it is tapped, then the player itself. The player
    // is one element kept for the whole visit, so a redraw (a reaction, a thumbnail arriving) moves
    // it rather than starting it over.
    if (M.el && M.playing) {
      return shape(h("div", { class: "wl-shot wl-media wl-playing" + tall }, [backdrop(M.poster, m.w, m.h), M.el]), m.w, m.h);
    }
    var label = t("wall_video_play", { name: name, len: clock(m.ms) });
    return shape(h("button", {
      type: "button", class: "wl-shot wl-media wl-video" + tall, "data-seq": String(item.seq), "data-kind": m.poster ? "poster" : null,
      "aria-label": label, on: { click: function () { play(item); } }
    }, [
      backdrop(M.poster, m.w, m.h),
      M.poster ? h("img", { class: "wl-img wl-fit", src: M.poster, alt: "" }) : h("span", { class: "wl-gone wl-dark" }),
      M.busy ? h("span", { class: "wl-play" }, [h("span", { class: "spinner", "aria-hidden": "true" })])
             : h("span", { class: "wl-play", "aria-hidden": "true" }, [h("span", { class: "wl-tri" })]),
      h("span", { class: "wl-badge", "aria-hidden": "true", text: clock(m.ms) })
    ]), m.w, m.h);
  }

  function photoBlock(item) {
    /* 0.5.4: the feed shows the full picture (2048 px for a new post), not the 320 px thumbnail.
       The thumbnail only holds the place, softened so it reads as loading, until the full one arrives. */
    var sharp = item.photo.full_url || "";
    if (sharp || item.photo.data_url) {
      return h("button", {
        type: "button", class: "wl-shot", "aria-label": t("wall_photo_open"),
        "data-seq": String(item.seq), "data-kind": "full",
        on: { click: function () { openPhoto(item); } }
      }, [
        P.img(sharp || item.photo.data_url, t("wall_photo_alt", { name: item.display_name }),
          sharp ? "wl-img" : "wl-img wl-soft",
          h("span", { class: "wl-gone", text: t("wall_photo_gone") }))
      ]);
    }
    // Still on its way. It holds its place so the words do not jump when it lands.
    return shape(h("div", { class: "wl-shot wl-shot-wait" }, [
      h("span", { class: "wl-gone wl-wait", role: "img",
                  "aria-label": t("wall_photo_alt", { name: item.display_name }) })
    ]), item.photo.w, item.photo.h);
  }

  /* Base64 to a Blob URL, so a video plays from memory and the long string can go at once. */
  function blobUrl(dataUrl) {
    var comma = dataUrl.indexOf(",");
    var mime = dataUrl.slice(5, dataUrl.indexOf(";"));
    var bin = root.atob(dataUrl.slice(comma + 1));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return root.URL.createObjectURL(new Blob([bytes], { type: mime }));
  }

  /* Nothing is downloaded for a video until somebody taps play, and nothing plays by itself. */
  function play(item) {
    var M = MEDIA[item.seq] || (MEDIA[item.seq] = {});
    if (M.busy) return;
    if (M.file) return startVideo(item, M);
    M.busy = true;
    P.render();
    var mine = V;
    P.api("feed_media", { token: P.state.token, seq: item.seq, part: "file" }).then(function (res) {
      if (V !== mine) return;
      M.busy = false;
      var got = res.ok === true && res.media && typeof res.media.data_url === "string" &&
                /^data:video\/(mp4|quicktime);base64,/.test(res.media.data_url) ? res.media.data_url : "";
      if (got) {
        try { M.file = blobUrl(got); } catch (e) { M.file = ""; }
      }
      if (M.file) return startVideo(item, M);
      V.msg = { key: res.error && res.error.code === "RATE_LIMITED" ? "wall_err_views" : "wall_err_play", kind: "error" };
      P.render();
    });
  }

  var watchingRoute = false;
  function startVideo(item, M) {
    if (!watchingRoute) {
      // Leaving the wall for another screen never calls back into this file, so the route change
      // is what tells a playing video it has gone.
      watchingRoute = true;
      root.addEventListener("hashchange", function () { root.setTimeout(stopHidden, 0); });
    }
    if (!M.el) {
      var v = doc.createElement("video");
      v.className = "wl-vid";
      v.controls = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.preload = "auto";
      if (M.poster) v.poster = M.poster;
      v.setAttribute("aria-label", t("wall_video_alt", { name: item.display_name }));
      v.addEventListener("error", function () {
        M.playing = false;
        if (V) { V.msg = { key: "wall_err_play", kind: "error" }; P.render(); }
      });
      v.src = M.file;
      M.el = v;
    }
    M.playing = true;
    P.render();
    var p = M.el.play && M.el.play();
    if (p && p.catch) p.catch(function () { /* the controls are there to start it by hand */ });
    if (M.el.focus) M.el.focus();
  }

  /* ---- the full picture, posters and GIFs, fetched as each comes near the screen (0.5.4) ----
     One at a time, so scrolling past twenty posts never asks for twenty files at once and a post
     nobody scrolls to costs nothing. Each is asked for once. A rate limit stops the fetching and
     leaves what is already there, which is still a readable wall. */
  var queue = [];          // {item, kind}, nearest first
  var now = null;          // the one on its way
  var watcher = null;      // the IntersectionObserver over the media on screen

  function asked(item, kind) {
    if (kind === "full") return !!item.photo && (!!item.photo.full_url || !!item.photo.fullAsked);
    var M = MEDIA[item.seq] || (MEDIA[item.seq] = {});
    return kind === "gif" ? (!!M.file || !!M.gifAsked) : (!!M.poster || !!M.posterAsked);
  }
  function markAsked(item, kind, on) {
    if (kind === "full") { item.photo.fullAsked = on; return; }
    MEDIA[item.seq][kind === "gif" ? "gifAsked" : "posterAsked"] = on;
  }

  function want(item, kind, first) {
    if (!V || !item) return;
    if (kind === "full" && (!item.photo || item.photo.full_url)) return;
    if (now && now.item === item && now.kind === kind) return;
    var at = -1;
    queue.forEach(function (q, i) { if (q.item === item && q.kind === kind) at = i; });
    if (at >= 0) {
      if (!first) return;
      queue.splice(at, 1);
    } else if (asked(item, kind) && !first) {
      return;
    }
    markAsked(item, kind, true);
    var entry = { item: item, kind: kind };
    if (first) queue.unshift(entry); else queue.push(entry);
    pump();
  }

  function pump() {
    if (now || !V || V.fullPaused) return;
    var entry = queue.shift();
    if (!entry) return;
    now = entry;
    var mine = V, item = entry.item, kind = entry.kind;
    var call = kind === "full"
      ? P.api("feed_photo", { token: P.state.token, size: "full", seqs: [item.seq] })
      : P.api("feed_media", { token: P.state.token, seq: item.seq, part: kind === "gif" ? "file" : "poster" });
    call.then(function (res) {
      now = null;
      if (V !== mine) return;                       // signed out or reset while it was coming
      if (kind === "full") {
        var got = res.ok === true && res.photos && res.photos[0];
        if (got) item.photo.full_url = got.data_url;
        if (V.viewing && V.viewing.seq === item.seq) {
          V.viewing.url = item.photo.full_url || null;
          V.viewing.busy = false;
        }
      } else {
        var url = res.ok === true && res.media && typeof res.media.data_url === "string" ? res.media.data_url : "";
        var ok = kind === "gif" ? url.indexOf("data:image/gif;base64,") === 0 : url.indexOf("data:image/jpeg;base64,") === 0;
        if (ok) MEDIA[item.seq][kind === "gif" ? "file" : "poster"] = url;
      }
      if (res.error && res.error.code === "RATE_LIMITED") V.fullPaused = true;
      // Never redraw under somebody typing: the box is a new node after a render.
      if (!typing()) P.render();
      pump();
    });
  }

  /* After each drawing: watch the media on screen and ask for each one when it comes within about a
     screen of being seen. Without IntersectionObserver, ask for all of them in order. */
  function watchShots() {
    if (!V || (V.step !== "list" && V.step !== "person")) return;
    if (watcher) { watcher.disconnect(); watcher = null; }
    var bySeq = {};
    allItems().forEach(function (it) { bySeq[String(it.seq)] = it; });
    var shots = Array.prototype.slice.call(doc.querySelectorAll(".wl [data-seq][data-kind]"))
      .filter(function (el) {
        var it = bySeq[el.getAttribute("data-seq")];
        return it && !asked(it, el.getAttribute("data-kind"));
      });
    if (!shots.length) return;
    var go = function (el) { want(bySeq[el.getAttribute("data-seq")], el.getAttribute("data-kind")); };
    if (!root.IntersectionObserver) {
      shots.forEach(go);
      return;
    }
    watcher = new root.IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        if (watcher) watcher.unobserve(en.target);
        go(en.target);
      });
    }, { rootMargin: "800px 0px" });
    shots.forEach(function (el) { watcher.observe(el); });
  }

  function stopFull() {
    if (watcher) { watcher.disconnect(); watcher = null; }
    queue = [];
    now = null;
  }

  /* ---- dialogs: the opened photo, the comments and the report. Escape closes the top one ---- */
  var onEscape = null;
  function listenEscape() {
    if (onEscape) return;
    onEscape = function (e) {
      if (e.key !== "Escape" && e.key !== "Esc") return;
      if (!V) return;
      e.preventDefault();
      if (V.gifs) closeGifs();
      else if (V.report) closeReport();
      else if (V.viewing) closePhoto();
      else if (V.who) closeWho();
      else if (V.sheet) closeSheet();
    };
    doc.addEventListener("keydown", onEscape);
  }
  function quietEscape() {
    if (onEscape && V && !V.viewing && !V.sheet && !V.who && !V.report && !V.gifs) {
      doc.removeEventListener("keydown", onEscape);
      onEscape = null;
    }
  }
  function focusLater(sel) {
    root.setTimeout(function () {
      var n = sel && (typeof sel === "string" ? doc.querySelector(sel) : sel);
      if (n && n.isConnected && n.focus) n.focus();
    }, 0);
  }

  /* Tapping a photo opens it on its own. If its full picture is already here it shows at once; if
     it is on its way the viewer waits for that one; otherwise it goes to the front of the queue. */
  function openPhoto(item) {
    if (!item || !item.photo) return;
    V.viewing = { seq: item.seq, name: item.display_name,
                  url: item.photo.full_url || null, busy: !item.photo.full_url };
    listenEscape();
    P.render();
    if (item.photo.full_url) return;
    // Tapped on purpose, so it is asked for even after a rate limit or a failed try.
    V.fullPaused = false;
    var inQueue = queue.some(function (q) { return q.item === item && q.kind === "full"; });
    if (!(now && now.item === item) && !inQueue) item.photo.fullAsked = false;
    want(item, "full", true);
  }

  function closePhoto() {
    var seq = V.viewing && V.viewing.seq;
    V.viewing = null;
    quietEscape();
    P.render();
    // Put the keyboard back on the photo that was opened, not at the top of the page.
    var back = seq && doc.querySelector('.wl-card [data-seq="' + seq + '"]');
    if (back && back.focus) back.focus();
  }

  function photoViewer() {
    var v = V.viewing;
    var inner = v.url
      ? P.img(v.url, t("wall_photo_alt", { name: v.name }), "wl-big",
          h("span", { class: "wl-gone", text: t("wall_photo_gone") }))
      : h("div", { class: "wl-big-wait" },
          [v.busy ? P.loading(false) : h("span", { text: t("wall_photo_gone") })]);
    var x = closeX(t("wall_photo_close"), closePhoto);
    focusLater(x);
    return h("div", {
      class: "wl-viewer", role: "dialog", "aria-modal": "true", "aria-label": t("wall_photo_big"),
      tabindex: "-1",
      // Tapping the black around the picture closes it, the way it does everywhere else.
      on: { click: function (e) { if (e.target === e.currentTarget) closePhoto(); } }
    }, [x, inner]);
  }

  function closeX(label, fn) {
    return h("button", { type: "button", class: "wl-x", "aria-label": label, on: { click: fn } },
      [h("span", { "aria-hidden": "true", text: "×" })]);
  }

  function hide(item) {
    if (!root.confirm(t("wall_hide_sure"))) return;
    P.api("feed_hide", { token: P.state.token, seq: item.seq }).then(function (res) {
      if (!V) return;
      if (res.ok === true) {
        V.items = V.items.filter(function (x) { return x.seq !== item.seq; });
        if (V.person) {
          V.person.items = V.person.items.filter(function (x) { return x.seq !== item.seq; });
          if (V.person.open === item.seq) V.person.open = null;
          if (V.person.head) V.person.head.posts = Math.max(0, (V.person.head.posts || 1) - 1);
        }
        V.msg = { key: "wall_hidden", kind: "info" };
      } else {
        V.msg = { key: "wall_err_send", kind: "error" };
      }
      P.render();
    });
  }

  /* ---- comments: a sheet that slides up over the wall ---- */
  function openSheet(item, write) {
    V.sheet = { item: item, items: [], more: false, busy: true, ready: false, draft: "", id: "",
                sending: false, note: null, write: !!write, gif: null };
    listenEscape();
    P.render();
    loadComments(false);
  }

  function closeSheet() {
    var seq = V.sheet && V.sheet.item.seq;
    V.sheet = null;
    quietEscape();
    P.render();
    var back = seq && doc.querySelector('.wl-card[data-card="' + seq + '"] .wl-bubble');
    if (back && back.focus) back.focus();
  }

  function loadComments(more) {
    var S = V.sheet;
    if (!S) return;
    S.busy = true;
    var body = { token: P.state.token, seq: S.item.seq };
    if (more && S.items.length) body.after_cseq = S.items[S.items.length - 1].cseq;
    P.api("feed_comments", body).then(function (res) {
      if (!V || V.sheet !== S) return;
      S.busy = false;
      if (res.ok === true) {
        S.items = more ? S.items.concat(res.items || []) : (res.items || []);
        S.more = !!res.more;
        S.ready = true;
        if (typeof res.can_comment === "boolean") V.commentsOn = res.can_comment;
        if (typeof res.count === "number") S.item.comment_count = res.count;
      } else {
        S.note = res.error && res.error.reason === "NOT_FOUND" ? "wall_err_gone" : "wall_err_comments";
      }
      redrawSheet();
    });
  }

  /* The sheet's list is redrawn on its own when the box has something typed in it, so the box, the
     caret and the keyboard stay where they are. Otherwise the whole screen is drawn again. */
  function redrawSheet() {
    var list = doc.querySelector(".wl-sheet .wl-clist-wrap");
    var box = doc.querySelector(".wl-sheet .wl-cwrite");
    if (list && box && doc.activeElement === box) {
      list.parentNode.replaceChild(commentList(), list);
      askFaces();
      return;
    }
    P.render();
  }

  function commentList() {
    var S = V.sheet;
    var kids = [];
    if (!S.ready && S.busy) kids.push(P.loading(false));
    if (S.note) kids.push(h("div", { role: "alert" }, P.msgBox("error", "alert", t(S.note))));
    if (S.ready && !S.items.length && !S.note) kids.push(h("p", { class: "wl-cnone", text: t("wall_comments_none") }));
    if (S.items.length) {
      var ul = h("ul", { class: "wl-clist" });
      S.items.forEach(function (c) { ul.appendChild(commentRow(c)); });
      kids.push(ul);
    }
    if (S.more) {
      kids.push(h("button", { type: "button", class: "wl-linkbtn", text: t("wall_comments_more"),
                              on: { click: function () { loadComments(true); } } }));
    }
    return h("div", { class: "wl-clist-wrap" }, kids);
  }

  function commentKey(c, text) {
    if (c && (typeof c.cseq === "number" || (typeof c.cseq === "string" && c.cseq))) return "c" + c.cseq;
    return "c:" + String(text || "").slice(0, 80);
  }

  function commentView(c) {
    var split = splitGifComment(c.text);
    var tr = serverTr(c);
    var key = commentKey(c, split.text);
    var plan = livePlan(key, translationPlan(split.text, lang(), tr.text, tr.lang));
    var showing = !!(plan.show && V.trOn[key] === plan.target);
    var translated = showing ? cachedTr(split.text, plan) : "";
    var shown = showing && translated ? translated : split.text;
    return { split: split, plan: plan, key: key, shown: shown, lang: shownLang(showing && !!translated, plan) };
  }

  function gifImg(url, name, small) {
    var img = h("img", {
      class: "wl-cgif" + (small ? " wl-cgif-sm" : ""),
      src: url, alt: t("wall_gif_alt", { name: name || "" }), decoding: "async"
    });
    return img;
  }

  function commentPreview(c) {
    var view = commentView(c);
    var line = h("p", { class: "wl-c1", lang: view.lang || null }, [
      toPerson("button", "wl-cname", c.person_id, c.display_name, [doc.createTextNode(c.display_name)]),
      doc.createTextNode(view.shown ? " " + view.shown : "")
    ]);
    var kids = [line];
    var btn = translateButton(view.key, view.split.text, view.plan);
    if (btn) kids.push(btn);
    if (V.trErr[view.key]) kids.push(h("p", { class: "wl-trerr", role: "alert", text: t("wall_translate_err") }));
    if (view.split.url) kids.push(gifImg(view.split.url, c.display_name, true));
    return h("div", { class: "wl-c1wrap" }, kids);
  }

  function commentRow(c) {
    var view = commentView(c);
    var acts = [];
    if (c.is_mine || V.canHide) {
      acts.push(h("button", { type: "button", class: "wl-linkbtn wl-danger",
        text: c.is_mine ? t("wall_comment_delete") : t("wall_hide"),
        on: { click: function () { hideComment(c); } } }));
    }
    if (!c.is_mine && V.commentsOn) {
      acts.push(h("button", { type: "button", class: "wl-linkbtn",
        text: t("wall_report"),
        on: { click: function (e) { openReport({ target: "comment", cseq: c.cseq }, e.currentTarget); } } }));
    }
    var body = [
      h("p", { class: "wl-cline", lang: view.lang || null }, [
        h("span", { class: "wl-name", text: c.display_name }),
        doc.createTextNode(view.shown ? " " + view.shown : "")
      ])
    ];
    var btn = translateButton(view.key, view.split.text, view.plan);
    if (btn) body.push(btn);
    if (V.trErr[view.key]) body.push(h("p", { class: "wl-trerr", role: "alert", text: t("wall_translate_err") }));
    if (view.split.url) body.push(gifImg(view.split.url, c.display_name, false));
    body.push(h("p", { class: "wl-cmeta" }, [when(c.at, "wl-ctime")].concat(acts)));
    return h("li", { class: "wl-crow" }, [
      toPerson("button", "wl-cface", c.person_id, c.display_name, [face(c.person_id, c.display_name, c.avatar, "s28")]),
      h("div", { class: "wl-cbody" }, body)
    ]);
  }

  function sheetScreen() {
    var S = V.sheet;
    var kids = [
      h("div", { class: "wl-sheet-head" }, [
        h("h2", { id: "wl-sheet-title", text: t("wall_comments_title") }),
        closeX(t("wall_comments_close"), closeSheet)
      ]),
      commentList()
    ];
    if (V.commentsOn) {
      var left = h("p", { class: "wl-left", "aria-live": "polite" });
      var count = function () {
        var reserve = S.gif && S.gif.url ? S.gif.url.length + 1 : 0;
        var n = LIM.comment - S.draft.length - reserve;
        left.textContent = n <= 50 ? t("wall_post_left", { n: n }) : "";
      };
      var box = h("textarea", {
        class: "wl-cwrite", rows: "2", maxlength: String(LIM.comment),
        placeholder: t("wall_comment_hint"), "aria-label": t("wall_comment_hint"),
        on: { input: function (e) { S.draft = e.target.value; count(); } }
      });
      box.value = S.draft;
      count();
      if (S.gif && S.gif.url) {
        kids.push(h("div", { class: "wl-commentgif" }, [
          h("img", { src: S.gif.url, alt: t("wall_attached_gif") }),
          h("button", { type: "button", class: "wl-linkbtn", text: t("wall_comment_gif_remove"),
            on: { click: function () { S.gif = null; var b = doc.querySelector(".wl-sheet .wl-cwrite"); if (b) S.draft = b.value; P.render(); } } })
        ]));
      }
      kids.push(h("div", { class: "wl-cform" }, [
        box,
        V.gifOn ? h("button", { type: "button", class: "btn btn-secondary wl-gifbtn", text: t("wall_gif_open"),
          "aria-label": t(S.gif ? "wall_post_gif_change" : "wall_post_gif"),
          on: { click: function () { var b = doc.querySelector(".wl-sheet .wl-cwrite"); if (b) S.draft = b.value; openGifs("comment"); } } }) : null,
        h("button", { type: "button", class: "btn btn-primary wl-csend", disabled: S.sending ? true : null,
                      text: S.sending ? t("wall_post_sending") : t("wall_comment_send"),
                      on: { click: sendComment } })
      ]), left);
    } else {
      kids.push(h("p", { class: "wl-cnone", text: t("wall_comments_off") }));
    }
    // The keyboard stays inside the sheet: on the box when there is something to write, else on
    // the close button whenever a redraw has left it nowhere.
    var wantBox = S.write && V.commentsOn;
    S.write = false;
    root.setTimeout(function () {
      var a = doc.activeElement;
      var n = wantBox ? doc.querySelector(".wl-sheet .wl-cwrite")
        : (!a || a === doc.body ? doc.querySelector(".wl-sheet .wl-x") : null);
      if (n && n.focus) n.focus();
    }, 0);
    return h("div", { class: "wl-scrim", on: { click: function (e) { if (e.target === e.currentTarget) closeSheet(); } } }, [
      h("div", { class: "wl-sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "wl-sheet-title" }, kids)
    ]);
  }

  function sendComment() {
    var S = V.sheet;
    if (!S || S.sending) return;
    var box = doc.querySelector(".wl-sheet .wl-cwrite");
    if (box) S.draft = box.value;
    var built = composeComment(S.draft, S.gif && S.gif.url);
    if (built.error === "empty") { if (box) box.focus(); return; }
    if (built.error) { S.note = built.error; P.render(); return; }
    var text = built.text;
    if (!S.id) S.id = P.randomId();
    S.sending = true;
    S.note = null;
    P.render();
    P.api("feed_comment", { token: P.state.token, seq: S.item.seq, text: text, client_comment_id: S.id }).then(function (res) {
      if (!V || V.sheet !== S) return;
      S.sending = false;
      if (res.ok === true) {
        S.draft = "";
        S.gif = null;
        S.id = "";
        if (res.comment && !res.repeated) {
          S.items.push(res.comment);
          var it = S.item;
          it.comment_count = (it.comment_count || 0) + 1;
          it.comments = (it.comments || []).concat([res.comment]).slice(-2);
        }
        S.write = true;
      } else {
        var r = res.error && res.error.reason;
        S.note = r === "COMMENTS" ? "wall_err_comments_day" : r === "TOO_LONG" ? "wall_err_comment_long"
          : r === "COMMENTS_OFF" ? "wall_comments_off" : r === "NOT_FOUND" ? "wall_err_gone" : "wall_err_send";
        S.write = true;
      }
      P.render();
    });
  }

  function hideComment(c) {
    if (!root.confirm(t(c.is_mine ? "wall_comment_delete_sure" : "wall_hide_sure"))) return;
    var S = V.sheet;
    P.api("feed_comment_hide", { token: P.state.token, cseq: c.cseq }).then(function (res) {
      if (!V || V.sheet !== S) return;
      if (res.ok === true) {
        S.items = S.items.filter(function (x) { return x.cseq !== c.cseq; });
        var it = S.item;
        if (!res.already) it.comment_count = Math.max(0, (it.comment_count || 1) - 1);
        it.comments = (it.comments || []).filter(function (x) { return x.cseq !== c.cseq; });
      } else {
        S.note = "wall_err_send";
      }
      redrawSheet();
    });
  }

  /* ---- who reacted (POP-178): the emoji still react in one tap, the words under them open this ---- */
  function openWho(seq) {
    V.who = { seq: seq, tab: "", groups: null, err: null, asked: 0, top: 0 };
    listenEscape();
    P.render();
    loadWho();
  }

  function closeWho() {
    var at = '.wl-card[data-card="' + V.who.seq + '"] ';
    V.who = null;
    quietEscape();
    P.render();
    // With the last reaction gone the words are gone too, so the keyboard goes to the first emoji.
    var back = doc.querySelector(at + ".wl-whob") || doc.querySelector(at + ".wl-react");
    if (back) back.focus();
  }

  function loadWho() {
    var W = V.who;
    if (!W) return;
    var n = ++W.asked;
    P.api("feed_reactions", { token: P.state.token, seq: W.seq }).then(function (res) {
      if (!V || V.who !== W || W.asked !== n) return;
      W.groups = res.ok === true ? res.groups || [] : null;
      W.err = W.groups ? null : res.error && res.error.reason === "NOT_FOUND" ? "wall_err_gone" : "wall_who_err";
      if (W.groups && !V.reacting) {
        var counts = {};
        W.groups.forEach(function (g) { counts[g.emoji] = g.count; });
        allItems().forEach(function (it) { if (it.seq === W.seq) it.counts = counts; });
      }
      P.render();
    });
  }

  function whoScreen() {
    var W = V.who, all = W.groups || [], total = 0, ul = null;
    var kids = [h("div", { class: "wl-sheet-head" }, [
      h("h2", { id: "wl-who-title", text: t("wall_who_title") }), closeX(t("wall_who_close"), closeWho)
    ])];
    if (!all.some(function (g) { return g.emoji === W.tab; })) W.tab = "";
    if (W.err) kids.push(h("div", { role: "alert" }, P.msgBox("error", "alert", t(W.err))));
    else if (!W.groups) kids.push(P.loading(false));
    else if (!all.length) kids.push(h("p", { class: "wl-cnone", text: t("wall_who_none") }));
    else {
      var tabs = h("div", { class: "wl-gtabs wl-scroll", role: "group", "aria-label": t("wall_filter_label") });
      ul = h("ul", { class: "wl-clist", tabindex: "0", "aria-labelledby": "wl-who-title",
                     on: { scroll: function (e) { W.top = e.target.scrollTop; } } });
      var said = function (e) { return t((EMOJI.filter(function (x) { return x.e === e; })[0] || { k: "wall_who_title" }).k); };
      var tab = function (e, n) {
        var on = W.tab === e;
        tabs.appendChild(h("button", { type: "button", class: "wl-gtab" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false",
          "aria-label": (e ? said(e) : t("wall_all")) + " " + n, text: (e || t("wall_all")) + " " + n,
          on: { click: function () { W.tab = e; W.top = 0; P.render(); focusLater(".wl-whos .wl-gtab.on"); } } }));
      };
      all.forEach(function (g) { total += g.count; });
      tab("", total);
      all.forEach(function (g) {
        tab(g.emoji, g.count);
        if (W.tab && W.tab !== g.emoji) return;
        g.people.forEach(function (p) {
          var name = p.display_name || t("wall_who_left");
          ul.appendChild(h("li", { class: "wl-crow" }, [
            h("div", { class: "wl-cbody" }, [h("p", { class: "wl-cline wl-name", text: name }),
              p.region ? h("p", { class: "wl-region", text: p.region }) : null]),
            h("span", { class: "wl-emoji", role: "img", "aria-label": said(g.emoji), text: g.emoji })
          ]));
        });
      });
      kids.push(slide(tabs), ul);
    }
    root.setTimeout(function () {
      var a = doc.activeElement, x = doc.querySelector(".wl-whos .wl-x");
      if (ul) ul.scrollTop = W.top;           // a redraw behind the sheet keeps the reader's place
      if (x && (!a || a === doc.body)) x.focus();
    }, 0);
    return h("div", { class: "wl-scrim", on: { click: function (e) { if (e.target === e.currentTarget) closeWho(); } } }, [
      h("div", { class: "wl-sheet wl-whos", role: "dialog", "aria-modal": "true", "aria-labelledby": "wl-who-title" }, kids)
    ]);
  }

  /* ---- report a post or a comment to the office ---- */
  function openReport(what, opener) {
    V.report = { target: what.target, seq: what.seq, cseq: what.cseq, note: "", busy: false, done: false, err: null, opener: opener || null };
    listenEscape();
    P.render();
    focusLater(".wl-report textarea");
  }

  function closeReport() {
    var back = V.report && V.report.opener;
    V.report = null;
    quietEscape();
    P.render();
    if (back && back.isConnected && back.focus) back.focus();
  }

  function reportScreen() {
    var R = V.report;
    var kids = [h("h2", { id: "wl-report-title", text: t(R.target === "post" ? "wall_report_post_q" : "wall_report_comment_q") })];
    if (R.done) {
      kids.push(h("p", { role: "status", text: t("wall_report_thanks") }));
      kids.push(h("div", { class: "btn-row" }, [h("button", { type: "button", class: "btn btn-primary", text: t("wall_done"), on: { click: closeReport } })]));
      focusLater(".wl-report .btn-primary");
    } else {
      kids.push(h("p", { class: "wl-intro", text: t("wall_report_body") }));
      var box = h("textarea", { class: "wl-write", rows: "2", maxlength: String(LIM.note),
        placeholder: t("wall_report_hint"), "aria-label": t("wall_report_hint"),
        on: { input: function (e) { R.note = e.target.value; } } });
      box.value = R.note;
      kids.push(box);
      if (R.err) kids.push(h("div", { role: "alert" }, P.msgBox("error", "alert", t(R.err))));
      kids.push(h("div", { class: "btn-row" }, [
        h("button", { type: "button", class: "btn btn-primary", disabled: R.busy ? true : null,
                      text: R.busy ? t("wall_post_sending") : t("wall_report_send"), on: { click: sendReport } }),
        h("button", { type: "button", class: "btn btn-secondary", text: t("wall_post_cancel"), on: { click: closeReport } })
      ]));
    }
    return h("div", { class: "wl-scrim wl-mid", on: { click: function (e) { if (e.target === e.currentTarget) closeReport(); } } }, [
      h("div", { class: "wl-sheet wl-report", role: "dialog", "aria-modal": "true", "aria-labelledby": "wl-report-title" }, kids)
    ]);
  }

  function sendReport() {
    var R = V.report;
    if (!R || R.busy) return;
    R.busy = true;
    R.err = null;
    P.render();
    var body = { token: P.state.token, target: R.target, note: R.note.replace(/\s+/g, " ").trim() };
    if (R.target === "post") body.seq = R.seq; else body.cseq = R.cseq;
    P.api("feed_report", body).then(function (res) {
      if (!V || V.report !== R) return;
      R.busy = false;
      if (res.ok === true) R.done = true;
      else R.err = res.error && res.error.reason === "REPORTS" ? "wall_err_reports" : "wall_err_send";
      P.render();
    });
  }

  /* ---- a person's page: their face, name, region and a grid of what they posted ---- */
  function openPerson(pid, name) {
    if (!pid) return;
    V.sheet = null;
    V.report = null;
    quietEscape();
    V.person = { id: pid, name: name || "", head: null, items: [], more: false, busy: false, ready: false,
                 open: null, err: null, pic: null, picNote: null };
    V.step = "person";
    P.render();
    root.scrollTo(0, 0);
    var mine = V.person;
    P.api("feed_profile", { token: P.state.token, person_id: pid }).then(function (res) {
      if (!V || V.person !== mine) return;
      if (res.ok === true) {
        mine.head = res;
        if (typeof res.avatars_on === "boolean") V.avatarsOn = res.avatars_on;
      } else {
        mine.err = "wall_err_person";
      }
      P.render();
    });
    loadPerson(false);
  }

  function loadPerson(more) {
    var W = V.person;
    if (!W || W.busy) return;
    W.busy = true;
    var body = { token: P.state.token, person_id: W.id };
    if (more && W.items.length) body.before_seq = W.items[W.items.length - 1].seq;
    P.api("feed_list", body).then(function (res) {
      if (!V || V.person !== W) return;
      W.busy = false;
      if (res.ok === true) {
        W.items = more ? W.items.concat(res.items || []) : (res.items || []);
        W.more = !!res.more;
        W.ready = true;
        flags(res);
        thumbs(W.items);
      } else {
        W.err = "wall_err_person";
      }
      P.render();
    });
  }

  function personScreen() {
    var W = V.person;
    var me = W.id === P.state.person.id;
    var hd = W.head && W.head.person;
    var name = hd ? hd.display_name : W.name;
    var parts = [];
    // The name is the page's own title (the heading at the top), so it is not said twice here.
    var top = [face(W.id, name, hd ? hd.avatar : null, "s96"),
      h("div", { class: "wl-pinfo" }, [
        hd && hd.region ? h("p", { class: "wl-region", text: hd.region }) : null,
        W.head ? h("p", { class: "wl-pcount", text: t(W.head.posts === 1 ? "wall_posts_one" : "wall_posts_n", { n: W.head.posts }) }) : null
      ])];
    parts.push(h("div", { class: "wl-phead" }, top));
    if (me && V.avatarsOn) parts = parts.concat(myPicture(W));
    if (!me && V.avatarsOn && V.canHide && hd && liveKey(hd.avatar)) {
      parts.push(h("div", { class: "btn-row" }, [h("button", { type: "button", class: "btn btn-secondary wl-danger",
        text: t("wall_pic_remove_other"), on: { click: function () { removePic(hd.avatar); } } })]));
    }
    if (W.err) parts.push(h("div", { role: "alert" }, P.msgBox("error", "alert", t(W.err))));
    if (!W.ready && W.busy) {
      parts.push(P.loading(false));
      return parts;
    }
    if (W.open !== null) {
      var item = W.items.filter(function (x) { return x.seq === W.open; })[0];
      if (item) {
        parts.push(h("button", { type: "button", class: "wl-linkbtn wl-gridback", text: t("wall_grid_back"),
                                 on: { click: function () { var s = W.open; W.open = null; P.render(); focusLater('.wl-tile[data-tile="' + s + '"]'); } } }));
        parts.push(h("ul", { class: "wl-list" }, [card(item)]));
        return parts;
      }
      W.open = null;
    }
    if (W.ready && !W.items.length) {
      parts.push(h("div", { class: "empty" }, [h("p", { text: t(me ? "wall_person_none_me" : "wall_person_none") })]));
      return parts;
    }
    var grid = h("ul", { class: "wl-grid", "aria-label": t("wall_grid_label", { name: name }) });
    W.items.forEach(function (it) { grid.appendChild(h("li", null, [tile(it)])); });
    parts.push(grid);
    if (W.more) {
      parts.push(h("div", { class: "btn-row" }, [h("button", { type: "button", class: "btn btn-secondary", text: t("wall_more"),
        on: { click: function () { loadPerson(true); } } })]));
    }
    return parts;
  }

  /* One square of the grid: the photo, the video's poster with a play mark, the GIF, or for a post
     with no picture the first words on the brand colour. Tapping it opens the post. */
  function tile(it) {
    var kids = [], kind = null, M = MEDIA[it.seq] || {};
    var label;
    if (it.photo) {
      var src = it.photo.data_url || it.photo.full_url;
      if (src) kids.push(h("img", { src: src, alt: "" }));
      label = t("wall_photo_alt", { name: it.display_name });
    } else if (it.media && it.media.type === "video") {
      kind = it.media.poster ? "poster" : null;
      if (M.poster) kids.push(h("img", { src: M.poster, alt: "" }));
      kids.push(h("span", { class: "wl-tmark", "aria-hidden": "true" }, [h("span", { class: "wl-tri" })]));
      label = t("wall_video_alt", { name: it.display_name });
    } else if (it.media && it.media.type === "gif") {
      kind = "gif";
      if (M.file) kids.push(h("img", { src: M.file, alt: "" }));
      kids.push(h("span", { class: "wl-badge", "aria-hidden": "true", text: "GIF" }));
      label = t("wall_gif_alt", { name: it.display_name });
    } else {
      kids.push(h("span", { class: "wl-ttext", text: String(it.text || "").slice(0, 90) }));
      label = String(it.text || "").slice(0, 90);
    }
    return h("button", { type: "button", class: "wl-tile" + (it.photo || it.media ? "" : " wl-tnote"),
      "data-tile": String(it.seq), "data-seq": kind ? String(it.seq) : null, "data-kind": kind,
      "aria-label": t("wall_tile_open", { what: label, when: ago(it.at) }),
      on: { click: function () { V.person.open = it.seq; P.render(); root.scrollTo(0, 0); } } }, kids);
  }

  /* Your own picture, on your own page (docs/API.md 18.11). The Messages bundle makes the 256 px
     square, the same way it does for a Messages picture: decoded, the middle cropped, drawn through
     a canvas so no location or camera data goes with it. */
  function myPicture(W) {
    var hd = W.head || {};
    var k = liveKey(hd.person && hd.person.avatar);
    var pic = W.pic;
    var out = [h("p", { class: "wl-kept", text: t("wall_pic_rule") })];
    if (hd.avatar_removed_by_office && !k) out.push(P.msgBox("info", "info", t("wall_pic_removed")));
    if (W.picNote) out.push(h("div", { role: pic ? "alert" : "status" }, P.msgBox(W.picNote === "wall_pic_saved" ? "info" : "error",
      W.picNote === "wall_pic_saved" ? "check" : "alert", t(W.picNote))));
    if (pic && pic.b64) {
      out.push(h("div", { class: "wl-picprev" }, [h("img", { src: "data:image/jpeg;base64," + pic.b64, alt: t("wall_pic_preview") })]));
      out.push(h("div", { class: "btn-row" }, [
        h("button", { type: "button", class: "btn btn-primary", disabled: pic.sending ? true : null,
                      text: pic.sending ? t("wall_post_sending") : t("wall_pic_use"), on: { click: usePic } }),
        h("button", { type: "button", class: "btn btn-secondary", text: t("wall_post_cancel"),
                      on: { click: function () { if (!pic.sending) { W.pic = null; P.render(); } } } })
      ]));
      return out;
    }
    if (pic && pic.busy) out.push(P.loading(false));
    var file = h("input", { type: "file", accept: "image/*", class: "wl-file", id: "wl_pfile",
                            on: { change: function (e) { var f = e.target.files && e.target.files[0]; e.target.value = ""; pickPic(f); } } });
    out.push(h("div", { class: "wl-photorow wl-picrow" }, [
      file,
      h("label", { class: "btn btn-secondary wl-filelabel", for: "wl_pfile", text: t(k ? "wall_pic_change" : "wall_pic_add") }),
      k ? h("button", { type: "button", class: "wl-linkbtn wl-danger", text: t("wall_pic_remove"),
                        on: { click: function () { removePic(null); } } }) : null
    ]));
    if (typeof hd.avatar_changes_left === "number" && hd.avatar_changes_left <= 1) {
      out.push(h("p", { class: "wl-left", text: t("wall_pic_left", { n: hd.avatar_changes_left }) }));
    }
    return out;
  }

  function pickPic(f) {
    var W = V.person;
    if (!f || !W) return;
    W.pic = { busy: true };
    W.picNote = null;
    P.render();
    var done = function (b64) {
      if (!V || V.person !== W) return;
      W.pic = b64 ? { b64: b64, id: P.randomId() } : null;
      if (!b64) W.picNote = "wall_pic_bad";
      P.render();
      focusLater(".wl-picprev + .btn-row .btn-primary");
    };
    var run = function () {
      var M = root.CCCMsg;
      if (!M || !M.makePic) return done(null);
      M.makePic(f).then(done, function () { done(null); });
    };
    if (root.CCCMsg && root.CCCMsg.makePic) run(); else P.withMessages(run);
  }

  function usePic() {
    var W = V.person, pic = W && W.pic;
    if (!pic || !pic.b64 || pic.sending) return;
    pic.sending = true;
    P.render();
    P.api("feed_avatar_set", { token: P.state.token, photo: pic.b64, client_req_id: pic.id }).then(function (res) {
      if (!V || V.person !== W) return;
      pic.sending = false;
      if (res.ok === true && KEY.test(res.avatar || "")) {
        AV[res.avatar] = "data:image/jpeg;base64," + pic.b64;
        setMyFace(res.avatar);
        if (W.head) {
          W.head.avatar_removed_by_office = false;
          if (typeof res.avatar_changes_left === "number") W.head.avatar_changes_left = res.avatar_changes_left;
        }
        W.pic = null;
        W.picNote = "wall_pic_saved";
      } else {
        var r = res.error && res.error.reason;
        W.picNote = r === "PROFILE" ? "wall_pic_limit" : r === "AVATARS_OFF" ? "wall_pic_off"
          : res.error && res.error.code === "VALIDATION" ? "wall_pic_bad" : "wall_err_send";
        if (r !== undefined && r !== "AVATARS_OFF" && res.error.code !== "NETWORK") W.pic = null;
      }
      P.render();
    });
  }

  /* Your face, everywhere the screen already has it: the page, the feed, your comments. */
  function setMyFace(key) {
    var id = P.state.person.id;
    if (V.me) V.me.avatar = key;
    if (V.person && V.person.id === id && V.person.head && V.person.head.person) V.person.head.person.avatar = key;
    allItems().forEach(function (it) {
      if (it.person_id === id) it.avatar = key;
      (it.comments || []).forEach(function (c) { if (c.person_id === id) c.avatar = key; });
    });
  }

  function removePic(key) {
    var W = V.person;
    if (!root.confirm(t(key ? "wall_pic_remove_other_sure" : "wall_pic_remove_sure"))) return;
    var body = { token: P.state.token };
    if (key) body.avatar = key;
    P.api("feed_avatar_remove", body).then(function (res) {
      if (!V || V.person !== W) return;
      if (res.ok === true) {
        if (key) {
          AVGONE[key] = true;
          if (W.head && W.head.person) W.head.person.avatar = null;
        } else {
          setMyFace(null);
          if (W.head && typeof W.head.avatar_changes_left === "number" && res.removed) {
            W.head.avatar_changes_left = Math.max(0, W.head.avatar_changes_left - 1);
          }
        }
        W.picNote = null;
        V.msg = { key: "wall_pic_removed_done", kind: "info" };
      } else {
        W.picNote = res.error && res.error.reason === "PROFILE" ? "wall_pic_limit" : "wall_err_send";
      }
      P.render();
    });
  }

  /* ---- the office: division groups (docs/API.md 18.12) ----
     Create a group, rename it, close or open it, and add or remove people by name. The backend checks
     that it is the office every time; this screen is only offered to the office. */
  function openGroups() {
    V.step = "groups";
    V.admin = { busy: true, ready: false, groups: [], people: [], open: null, err: null, note: null,
                newEn: "", newEs: "", find: "", sending: false, edit: null };
    P.render();
    root.scrollTo(0, 0);
    var A = V.admin;
    P.api("feed_groups", { token: P.state.token }).then(function (res) {
      if (!V || V.admin !== A) return;
      A.busy = false;
      if (res.ok === true) {
        A.ready = true;
        A.groups = res.groups || [];
        A.people = res.people || [];
      } else {
        A.err = "wall_err_groups";
      }
      P.render();
    });
  }

  function adminGroup(id) {
    return V.admin.groups.filter(function (g) { return g.group_id === id; })[0] || null;
  }

  /* One call that changes a group, and what the screen says after it. */
  function groupCall(action, body, done) {
    var A = V.admin;
    if (A.sending) return;
    A.sending = true;
    A.err = null;
    A.note = null;
    P.render();
    body.token = P.state.token;
    P.api(action, body).then(function (res) {
      if (!V || V.admin !== A) return;
      A.sending = false;
      if (res.ok === true && res.group) {
        var g = res.group, at = -1;
        A.groups.forEach(function (x, i) { if (x.group_id === g.group_id) at = i; });
        if (at >= 0) A.groups[at] = g; else A.groups.push(g);
        A.groups.sort(function (a, b) { return a.active !== b.active ? (a.active ? -1 : 1) : groupName(a).localeCompare(groupName(b)); });
        V.stale = true;                       // the wall's tabs reload on the way back
        if (done) done(g, res);
      } else {
        var r = res.error && res.error.reason;
        A.err = r === "DUPLICATE" ? "wall_err_group_dup" : r === "NO_TEXT" ? "wall_err_group_name"
          : r === "TOO_LONG" ? "wall_err_group_long" : r === "GROUPS_OFF" ? "wall_err_groups_off" : "wall_err_send";
      }
      P.render();
    });
  }

  function createGroup() {
    var A = V.admin;
    var en = A.newEn.replace(/\s+/g, " ").trim(), es = A.newEs.replace(/\s+/g, " ").trim();
    if (!en) { A.err = "wall_err_group_name"; P.render(); focusLater("#wl_gnew_en"); return; }
    groupCall("feed_group_save", { name_en: en, name_es: es }, function (g) {
      A.newEn = "";
      A.newEs = "";
      A.open = g.group_id;
      A.edit = null;
      A.note = "wall_group_made";
      root.scrollTo(0, 0);
    });
  }

  function personRow(p, button) {
    return h("li", { class: "wl-prow" }, [
      face(p.id, p.display_name, null, "s28"),
      h("span", { class: "wl-pwho" }, [h("span", { class: "wl-name", text: p.display_name }),
        p.region ? h("span", { class: "wl-region", text: p.region }) : null]),
      button
    ]);
  }

  /* The people who match what is typed and are not in the group yet. Redrawn on its own while typing,
     so the box keeps the keyboard. */
  function findList(g) {
    var A = V.admin;
    var q = A.find.trim().toLowerCase();
    var inside = {};
    (g.members || []).forEach(function (m) { inside[m.id] = true; });
    var out = A.people.filter(function (p) {
      return !inside[p.id] && (!q || (p.display_name + " " + p.region).toLowerCase().indexOf(q) >= 0);
    });
    var kids = [];
    if (!out.length) kids.push(h("p", { class: "wl-cnone", text: t(q ? "wall_group_find_none" : "wall_group_all_in") }));
    var ul = h("ul", { class: "wl-plist" });
    out.slice(0, q ? 30 : 12).forEach(function (p) {
      ul.appendChild(personRow(p, h("button", { type: "button", class: "btn btn-secondary wl-small",
        "aria-label": t("wall_group_add_aria", { name: p.display_name }), text: t("wall_group_add_btn"), disabled: A.sending ? true : null,
        on: { click: function () { groupCall("feed_group_member", { group_id: g.group_id, person_id: p.id, op: "add" }); } } })));
    });
    if (out.length) kids.push(ul);
    if (!q && out.length > 12) kids.push(h("p", { class: "wl-kept", text: t("wall_group_find_more", { n: out.length - 12 }) }));
    return h("div", { class: "wl-findlist" }, kids);
  }

  function groupDetail(g) {
    var A = V.admin;
    var e = A.edit || (A.edit = { id: g.group_id, en: g.name_en, es: g.name_es === g.name_en ? "" : g.name_es });
    var members = g.members || [];
    var parts = [
      h("div", { class: "wl-ghead" }, [
        h("h2", { class: "wl-rules-head", text: groupName(g) }),
        g.active ? null : h("span", { class: "wl-closed", text: t("wall_group_closed") })
      ]),
      h("p", { class: "wl-kept", text: t(members.length === 1 ? "wall_group_members_one" : "wall_group_members_n", { n: members.length }) })
    ];
    // The members, each with a way out.
    parts.push(h("h3", { class: "wl-sub", text: t("wall_group_people") }));
    if (!members.length) parts.push(h("p", { class: "wl-cnone", text: t("wall_group_none_people") }));
    var ul = h("ul", { class: "wl-plist" });
    members.forEach(function (m) {
      ul.appendChild(personRow(m, h("button", { type: "button", class: "wl-linkbtn wl-danger",
        "aria-label": t("wall_group_remove_aria", { name: m.display_name }), text: t("wall_group_remove_btn"), disabled: A.sending ? true : null,
        on: { click: function () { groupCall("feed_group_member", { group_id: g.group_id, person_id: m.id, op: "remove" }); } } })));
    });
    if (members.length) parts.push(ul);
    // Adding, by name.
    parts.push(h("h3", { class: "wl-sub", text: t("wall_group_add") }));
    var find = h("input", { type: "search", class: "wl-input", id: "wl_gfind", autocomplete: "off",
      placeholder: t("wall_group_find"), "aria-label": t("wall_group_find"),
      on: { input: function (ev) {
        A.find = ev.target.value;
        var old = doc.querySelector(".wl .wl-findlist");
        if (old) old.parentNode.replaceChild(findList(adminGroup(g.group_id) || g), old);
      } } });
    find.value = A.find;
    parts.push(find, findList(g));
    // The name, and open or closed.
    parts.push(h("h3", { class: "wl-sub", text: t("wall_group_name_head") }));
    var en = h("input", { type: "text", class: "wl-input", id: "wl_gname_en", maxlength: "40",
      on: { input: function (ev) { e.en = ev.target.value; } } });
    en.value = e.en;
    var es = h("input", { type: "text", class: "wl-input", id: "wl_gname_es", maxlength: "40",
      on: { input: function (ev) { e.es = ev.target.value; } } });
    es.value = e.es;
    parts.push(h("label", { class: "wl-flabel", for: "wl_gname_en", text: t("wall_group_name_en") }), en,
      h("label", { class: "wl-flabel", for: "wl_gname_es", text: t("wall_group_name_es") }), es,
      h("div", { class: "btn-row" }, [h("button", { type: "button", class: "btn btn-secondary", disabled: A.sending ? true : null,
        text: t("wall_group_save"), on: { click: function () {
          var n = e.en.replace(/\s+/g, " ").trim();
          if (!n) { A.err = "wall_err_group_name"; P.render(); return; }
          groupCall("feed_group_save", { group_id: g.group_id, name_en: n, name_es: e.es.replace(/\s+/g, " ").trim() },
            function () { A.edit = null; A.note = "wall_group_saved"; });
        } } })]));
    parts.push(h("p", { class: "wl-kept", text: t(g.active ? "wall_group_close_note" : "wall_group_closed_note") }));
    parts.push(h("div", { class: "btn-row" }, [h("button", { type: "button",
      class: "btn btn-secondary" + (g.active ? " wl-danger" : ""), disabled: A.sending ? true : null,
      text: t(g.active ? "wall_group_close" : "wall_group_reopen"), on: { click: function () {
        if (g.active && !root.confirm(t("wall_group_close_sure"))) return;
        groupCall("feed_group_save", { group_id: g.group_id, active: !g.active },
          function (saved) { A.note = saved.active ? "wall_group_opened" : "wall_group_closed_done"; });
      } } })]));
    return parts;
  }

  function groupsScreen() {
    var A = V.admin;
    var parts = [];
    if (A.note) parts.push(h("div", { role: "status" }, P.msgBox("info", "check", t(A.note))));
    if (A.err) parts.push(h("div", { role: "alert" }, P.msgBox("error", "alert", t(A.err))));
    if (!A.ready) {
      parts.push(A.busy ? P.loading(false) : null);
      return parts;
    }
    var open = A.open && adminGroup(A.open);
    if (open) return parts.concat(groupDetail(open));
    parts.push(h("p", { class: "wl-intro", text: t(V.groupsOn ? "wall_groups_intro" : "wall_groups_intro_off") }));
    // A new group.
    var en = h("input", { type: "text", class: "wl-input", id: "wl_gnew_en", maxlength: "40",
      on: { input: function (ev) { A.newEn = ev.target.value; } } });
    en.value = A.newEn;
    var es = h("input", { type: "text", class: "wl-input", id: "wl_gnew_es", maxlength: "40",
      on: { input: function (ev) { A.newEs = ev.target.value; } } });
    es.value = A.newEs;
    parts.push(h("section", { class: "wl-rule wl-newgroup" }, [
      h("h3", { text: t("wall_group_new") }),
      h("label", { class: "wl-flabel", for: "wl_gnew_en", text: t("wall_group_name_en") }), en,
      h("label", { class: "wl-flabel", for: "wl_gnew_es", text: t("wall_group_name_es") }), es,
      h("div", { class: "btn-row" }, [h("button", { type: "button", class: "btn btn-primary", disabled: A.sending ? true : null,
        text: A.sending ? t("wall_post_sending") : t("wall_group_create"), on: { click: createGroup } })])
    ]));
    // The groups, open first.
    if (!A.groups.length) {
      parts.push(h("p", { class: "wl-cnone", text: t("wall_group_empty") }));
      return parts;
    }
    var ul = h("ul", { class: "wl-glist" });
    A.groups.forEach(function (g) {
      var n = g.count || 0;
      ul.appendChild(h("li", null, [h("button", { type: "button", class: "wl-gitem",
        on: { click: function () { A.open = g.group_id; A.edit = null; A.find = ""; A.note = null; A.err = null; P.render(); root.scrollTo(0, 0); } } }, [
          h("span", { class: "wl-gname" }, [h("span", { class: "wl-name", text: groupName(g) }),
            g.active ? null : h("span", { class: "wl-closed", text: t("wall_group_closed") })]),
          h("span", { class: "wl-region", text: t(n === 1 ? "wall_group_members_one" : "wall_group_members_n", { n: n }) }),
          h("span", { class: "wl-chev", "aria-hidden": "true", text: "›" })
        ])]));
    });
    parts.push(ul);
    return parts;
  }

  /* ---- the office: reported posts and comments (docs/API.md 18.13) ---- */
  function openReports() {
    V.step = "reports";
    V.review = { busy: true, ready: false, items: [], err: null, note: null, doing: null, thumbs: {} };
    P.render();
    root.scrollTo(0, 0);
    var R = V.review;
    P.api("feed_reports", { token: P.state.token }).then(function (res) {
      if (!V || V.review !== R) return;
      R.busy = false;
      if (res.ok !== true) { R.err = "wall_err_reports_list"; P.render(); return; }
      R.ready = true;
      R.items = res.items || [];
      V.reportsOpen = R.items.length;
      P.render();
      // The photos of what was reported, small, in one call, so the office sees what it is judging.
      var seqs = R.items.filter(function (i) { return i.post && i.post.photo && !i.already_down; })
        .map(function (i) { return i.seq; }).filter(function (s, k, all) { return all.indexOf(s) === k; }).slice(0, 12);
      if (!seqs.length) return;
      P.api("feed_photo", { token: P.state.token, size: "thumb", seqs: seqs }).then(function (ph) {
        if (!V || V.review !== R || ph.ok !== true) return;
        (ph.photos || []).forEach(function (x) { R.thumbs[x.seq] = x.data_url; });
        P.render();
      });
    });
  }

  function resolveReport(it, decision) {
    var R = V.review;
    if (R.doing) return;
    if (decision === "down" && !it.already_down && !root.confirm(t("wall_hide_sure"))) return;
    R.doing = it;
    R.note = null;
    R.err = null;
    P.render();
    var body = { token: P.state.token, target: it.target, decision: decision };
    if (it.target === "post") body.seq = it.seq; else body.cseq = it.cseq;
    P.api("feed_report_resolve", body).then(function (res) {
      if (!V || V.review !== R) return;
      R.doing = null;
      if (res.ok === true) {
        R.items = R.items.filter(function (x) { return x !== it; });
        V.reportsOpen = R.items.length;
        R.note = decision === "keep" ? "wall_reports_kept" : "wall_reports_downed";
        if (decision === "down") V.stale = true;
      } else {
        R.err = "wall_err_send";
      }
      P.render();
    });
  }

  function reportCard(it) {
    var R = V.review;
    var p = it.post || {}, c = it.comment;
    var who = c ? c.display_name : p.display_name;
    var kids = [h("div", { class: "wl-rhead" }, [
      h("span", { class: "wl-name", text: t(c ? "wall_reports_comment" : "wall_reports_post", { name: who || "?" }) }),
      groupLabel(p.audience), groupSaid(p.audience),
      h("span", { class: "wl-region", text: ago(it.last_at) })
    ])];
    if (!c && R.thumbs[it.seq]) kids.push(h("img", { class: "wl-rthumb", src: R.thumbs[it.seq], alt: t("wall_photo_alt", { name: who }) }));
    else if (!c && (p.photo || p.media)) {
      kids.push(h("p", { class: "wl-kept", text: t(p.media === "video" ? "wall_reports_has_video" : p.media === "gif" ? "wall_reports_has_gif" : "wall_reports_has_photo") }));
    }
    var said = c ? c.text : p.text;
    if (said) kids.push(h("blockquote", { class: "wl-rquote", text: said }));
    if (c && p.text) kids.push(h("p", { class: "wl-kept", text: t("wall_reports_on", { name: p.display_name, text: p.text.slice(0, 80) }) }));
    kids.push(h("p", { class: "wl-rcount", text: t(it.count === 1 ? "wall_reports_once" : "wall_reports_n", { n: it.count }) }));
    var notes = h("ul", { class: "wl-rnotes" });
    it.notes.forEach(function (n) {
      notes.appendChild(h("li", null, [h("span", { class: "wl-name", text: n.display_name }),
        doc.createTextNode(" " + (n.note || t("wall_reports_no_note")))]));
    });
    kids.push(notes);
    var busy = !!R.doing;
    if (it.already_down) {
      kids.push(h("p", { class: "wl-kept", text: t("wall_reports_already") }));
      kids.push(h("div", { class: "btn-row" }, [h("button", { type: "button", class: "btn btn-secondary", disabled: busy ? true : null,
        text: t("wall_reports_clear"), on: { click: function () { resolveReport(it, "down"); } } })]));
    } else {
      kids.push(h("div", { class: "btn-row wl-rbtns" }, [
        h("button", { type: "button", class: "btn btn-secondary", disabled: busy ? true : null, text: t("wall_reports_keep"),
                      on: { click: function () { resolveReport(it, "keep"); } } }),
        h("button", { type: "button", class: "btn btn-primary wl-btn-danger", disabled: busy ? true : null, text: t("wall_reports_down"),
                      on: { click: function () { resolveReport(it, "down"); } } })
      ]));
    }
    return h("li", { class: "wl-rcard" }, kids);
  }

  function reportsScreen() {
    var R = V.review;
    var parts = [h("p", { class: "wl-intro", text: t("wall_reports_intro") })];
    if (R.note) parts.push(h("div", { role: "status" }, P.msgBox("info", "check", t(R.note))));
    if (R.err) parts.push(h("div", { role: "alert" }, P.msgBox("error", "alert", t(R.err))));
    if (!R.ready) {
      if (R.busy) parts.push(P.loading(false));
      return parts;
    }
    if (!R.items.length) {
      parts.push(h("div", { class: "empty" }, [h("p", { class: "wl-none-title", text: t("wall_reports_none_title") }),
        h("p", { text: t("wall_reports_none") })]));
      return parts;
    }
    var ul = h("ul", { class: "wl-rlist" });
    R.items.forEach(function (it) { ul.appendChild(reportCard(it)); });
    parts.push(ul);
    return parts;
  }

  /* The office's two tools, under the post button, for the office only. */
  function officeRow() {
    if (!V.canHide) return null;
    var n = V.reportsOpen || 0;
    return h("div", { class: "wl-office", role: "group", "aria-label": t("wall_office_tools") }, [
      V.groupsOn ? h("button", { type: "button", class: "wl-otool", on: { click: openGroups } }, [
        h("span", { class: "wl-oico wl-oico-g", "aria-hidden": "true" }), h("span", { text: t("wall_office_groups") })]) : null,
      h("button", { type: "button", class: "wl-otool", "aria-label": n ? t("wall_office_reports_n", { n: n }) : t("wall_office_reports"),
                    on: { click: openReports } }, [
        h("span", { class: "wl-oico wl-oico-r", "aria-hidden": "true" }), h("span", { text: t("wall_office_reports") }),
        n ? h("span", { class: "wl-count", "aria-hidden": "true", text: String(n) }) : null])
    ]);
  }

  /* ---- the list screen ---- */
  function listScreen() {
    var meRow = null;
    var me = V.me || P.state.person;
    if (me && me.id && V.avatarsOn) {
      meRow = h("button", { type: "button", class: "wl-mebtn", on: { click: function () { openPerson(me.id, me.display_name); } } },
        [face(me.id, me.display_name, me.avatar), h("span", { text: t("wall_my_page") })]);
    }
    var parts = [
      h("p", { class: "wl-intro", text: t("wall_intro") }),
      h("div", { class: "btn-row wl-toprow" }, [
        h("button", {
          type: "button", class: "btn btn-primary", text: t("wall_post_open"),
          on: { click: function () {
            // Writing from a group's tab starts the post to that group; it can still be changed.
            if (!V.draft.text && !V.draft.photo && !V.draft.media) V.draft.audience = V.group;
            V.step = hasReadRules() ? "compose" : "rules";
            P.render();
          } }
        }),
        meRow
      ]),
      officeRow(),
      groupTabs(),
      // On a group's tab: what groups are for.
      V.groupsOn && V.group ? h("p", { class: "wl-kept wl-gnote", text: t("wall_group_note") }) : null,
      regionChips(),
      tagBar()
    ];
    if (!V.ready && V.busy) {
      parts.push(P.loading(false));
      return parts;
    }
    if (!V.items.length) {
      parts.push(h("div", { class: "empty" }, [
        h("p", { class: "wl-none-title", text: t("wall_none_title") }),
        h("p", { text: V.tag ? t("wall_none_tag") : V.region ? t("wall_none_region") : V.group ? t("wall_none_group") : t("wall_none_body") })
      ]));
      return parts;
    }
    var list = h("ul", { class: "wl-list" });
    V.items.forEach(function (it) { list.appendChild(card(it)); });
    parts.push(list);
    if (V.more) {
      parts.push(h("div", { class: "btn-row" }, [
        h("button", {
          type: "button", class: "btn btn-secondary", text: t("wall_more"),
          on: { click: function () { load(true); } }
        })
      ]));
    }
    return parts;
  }

  /* ---- the rules, once per person per phone ---- */
  function rulesScreen() {
    var blocks = [1, 2, 3, 4].map(function (n) {
      return h("section", { class: "wl-rule" + (n === 1 ? " first" : "") }, [
        h("h3", { text: t("wall_rules_" + n + "_head") }),
        h("p", { text: t("wall_rules_" + n + "_body") })
      ]);
    });
    return [
      h("h2", { class: "wl-rules-head", text: t("wall_rules_head") }),
      h("p", { class: "wl-intro", text: t("wall_rules_intro") })
    ].concat(blocks).concat([
      // The first rule, for video: a camera that pans passes a client's kitchen in one second.
      V.videoOn ? h("p", { class: "wl-rule-video", text: t("wall_rules_video") }) : null,
      h("p", { class: "wl-kept", text: t("wall_rules_kept") }),
      h("div", { class: "btn-row" }, [
        h("button", {
          type: "button", class: "btn btn-primary", text: t("wall_rules_ok"),
          on: { click: function () { rememberRules(); V.step = "compose"; P.render(); } }
        })
      ])
    ]);
  }

  /* ---- the GIF sheet: trending, search, then the one they chose ---- */
  function openGifs(where) {
    V.gifs = { for: where, q: "", items: [], busy: true, err: false, page: 1, more: false, token: 0, picking: "", note: "" };
    listenEscape();
    P.render();
    loadGifs(false);
    focusLater(".wl-gifsearch");
  }

  function closeGifs() {
    root.clearTimeout(gifTimer);
    var where = V.gifs && V.gifs.for;
    V.gifs = null;
    quietEscape();
    P.render();
    focusLater(where === "comment" ? ".wl-sheet .wl-gifbtn" : ".wl-photorow .wl-gifbtn");
  }

  function scheduleGifSearch() {
    root.clearTimeout(gifTimer);
    gifTimer = root.setTimeout(function () { loadGifs(false); }, 350);
  }

  function loadGifs(more) {
    var G = V && V.gifs;
    if (!G || G.picking) return;
    var q = normSpace(G.q).slice(0, 60);
    var page = more ? (G.page || 1) + 1 : 1;
    var token = (G.token = (G.token || 0) + 1);
    var apply = function (pageData) {
      if (!V || V.gifs !== G || G.token !== token) return;
      var have = {};
      G.items.forEach(function (it) { have[it.id] = 1; });
      var fresh = more ? pageData.items.filter(function (it) { return !have[it.id]; }) : pageData.items;
      G.busy = false;
      G.err = false;
      G.page = page;
      G.more = !!pageData.more && fresh.length > 0;
      G.items = more ? G.items.concat(fresh) : fresh;
      var refocus = doc.activeElement && doc.activeElement.classList && doc.activeElement.classList.contains("wl-gifsearch");
      P.render();
      if (refocus) focusLater(".wl-gifsearch");
    };
    var cached = GIF_CACHE[(q || "*") + "|" + page];
    if (cached) { apply(cached); return; }
    G.busy = true;
    G.err = false;
    var refocusBusy = doc.activeElement && doc.activeElement.classList && doc.activeElement.classList.contains("wl-gifsearch");
    P.render();
    if (refocusBusy) focusLater(".wl-gifsearch");
    var mine = V;
    gifPageCached(q, page, function (url) {
      return root.fetch(url, { method: "GET", credentials: "omit", cache: "no-store" }).then(function (res) {
        if (!res || !res.ok) throw new Error("wall_gif_err");
        return res.json();
      });
    }).then(function (got) {
      if (V !== mine || !V.gifs || V.gifs.token !== token) return;
      apply(got.page);
    }, function () {
      if (V !== mine || !V.gifs || V.gifs.token !== token) return;
      V.gifs.busy = false;
      V.gifs.err = true;
      P.render();
      focusLater(".wl-gifsearch");
    });
  }

  function chooseGif(item) {
    var G = V.gifs;
    if (!G || G.picking) return;
    G.picking = item.id;
    G.note = "";
    P.render();
    var mine = V, where = G.for, pickId = item.id;
    root.fetch(item.file, { method: "GET", credentials: "omit", cache: "force-cache" }).then(function (res) {
      if (!res || !res.ok) throw new Error("wall_err_gif");
      return res.blob();
    }).then(function (blob) {
      if (!blob || blob.size > LIM.gifBytes) throw new Error("wall_err_gif_big");
      return prepareGif(blob);
    }).then(function (media) {
      if (V !== mine || !V.gifs || V.gifs.picking !== pickId) return;
      if (where === "comment") {
        if (!V.sheet) return;
        V.sheet.gif = { url: item.file, w: media.w, h: media.h };
      } else {
        keepText();
        V.draft.photo = null;
        V.draft.media = media;
        V.draft.id = "";
      }
      closeGifs();
    }, function (e) {
      if (V !== mine || !V.gifs || V.gifs.picking !== pickId) return;
      V.gifs.picking = "";
      V.gifs.note = e && /^wall_/.test(e.message) ? e.message : "wall_err_gif";
      P.render();
    });
  }

  function gifCell(item, G) {
    var busy = G.picking === item.id;
    var label = item.title || t("wall_gif_open");
    var img = h("img", { alt: "", decoding: "async", src: item.file,
      on: { error: function (e) {
        var node = e.target;
        if (item.preview && node.getAttribute("data-try") !== "1") {
          node.setAttribute("data-try", "1");
          node.src = item.preview;
          return;
        }
        var li = node.parentNode;
        while (li && li.tagName !== "LI") li = li.parentNode;
        if (li && li.parentNode) li.parentNode.removeChild(li);
      } } });
    return h("li", null, [h("button", {
      type: "button", class: "wl-gifcell" + (busy ? " busy" : ""),
      disabled: G.picking ? true : null,
      "aria-label": t("wall_gif_pick", { title: label }),
      on: { click: function () { chooseGif(item); } }
    }, [
      img,
      busy ? h("span", { class: "wl-gifwait" }, [h("span", { class: "spinner", "aria-hidden": "true" })]) : null
    ])]);
  }

  function gifSheet() {
    var G = V.gifs;
    var searching = !!normSpace(G.q);
    var kids = [
      h("div", { class: "wl-sheet-head" }, [
        h("h2", { id: "wl-gif-title", text: t("wall_gif_title") }),
        closeX(t("wall_gif_close"), closeGifs)
      ]),
      h("input", {
        type: "search", class: "wl-gifsearch", value: G.q, maxlength: "60",
        placeholder: t("wall_gif_search"), "aria-label": t("wall_gif_search"),
        autocomplete: "off", enterkeyhint: "search", spellcheck: "false",
        on: { input: function (e) { G.q = e.target.value; scheduleGifSearch(); } }
      })
    ];
    if (G.note) kids.push(h("p", { class: "wl-trerr", role: "alert", text: t(G.note) }));
    if (!searching && G.items.length) kids.push(h("p", { class: "wl-gifstatus", text: t("wall_gif_trending") }));
    if (G.busy && !G.items.length) {
      kids.push(h("p", { class: "wl-gifstatus wl-working", role: "status" }, [
        h("span", { class: "spinner", "aria-hidden": "true" }), " ", t("wall_gif_loading")
      ]));
    }
    if (G.err && !G.items.length) {
      kids.push(h("p", { class: "wl-trerr", role: "alert", text: t("wall_gif_err") }));
      kids.push(h("button", { type: "button", class: "btn btn-secondary", text: t("wall_gif_retry"),
        on: { click: function () { loadGifs(false); } } }));
    }
    if (!G.busy && !G.err && !G.items.length) {
      kids.push(h("p", { class: "wl-gifstatus", text: t(searching ? "wall_gif_none" : "wall_gif_err") }));
    }
    if (G.items.length) {
      var ul = h("ul", { class: "wl-gifgrid" });
      G.items.forEach(function (item) { ul.appendChild(gifCell(item, G)); });
      kids.push(ul);
    }
    if (G.more && G.items.length && !G.picking) {
      kids.push(h("button", { type: "button", class: "wl-linkbtn", text: t("wall_gif_more"),
        on: { click: function () { loadGifs(true); } } }));
    }
    if (G.for !== "comment") {
      var file = h("input", { type: "file", accept: "image/gif", class: "wl-file", id: "wl_giphone",
        on: { change: function (e) {
          var f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!f) return;
          closeGifs();
          pick("gif", f);
        } } });
      kids.push(h("div", { class: "wl-photorow wl-gifphone" }, [
        file,
        h("label", { class: "btn btn-secondary wl-filelabel", for: "wl_giphone", text: t("wall_gif_phone") })
      ]));
    }
    return h("div", { class: "wl-scrim wl-gifscrim", on: { click: function (e) { if (e.target === e.currentTarget) closeGifs(); } } }, [
      h("div", { class: "wl-sheet wl-gifsheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "wl-gif-title" }, kids)
    ]);
  }

  /* ---- writing a post: words, and a photo, a video or a GIF ---- */
  function composeScreen() {
    var left = 1000 - V.draft.text.length;
    /* The counter is kept and written to directly. Rendering on every input rebuilt the textarea
       after every letter and the caret went with it (found by Cristy, October 17, 2026). */
    var count = h("p", { class: "wl-left", text: t("wall_post_left", { n: left }) });
    var box = h("textarea", {
      class: "wl-write", rows: "5", maxlength: "1000",
      placeholder: t(V.draft.audience ? "wall_post_hint_group" : "wall_post_hint"),
      "aria-label": t(V.draft.audience ? "wall_post_hint_group" : "wall_post_hint"),
      on: { input: function (e) {
        V.draft.text = e.target.value;
        count.textContent = t("wall_post_left", { n: 1000 - V.draft.text.length });
      } }
    });
    box.value = V.draft.text;

    var row = [];
    var has = V.draft.photo || V.draft.media;
    var attach = function (id, accept, labelKey, changeKey, on, kind) {
      if (!on) return;
      var mineKind = kind === "photo" ? !!V.draft.photo : !!(V.draft.media && V.draft.media.type === kind);
      if (has && !mineKind) return;          // one file per post: the others step aside
      row.push(h("input", { type: "file", accept: accept, class: "wl-file", id: id,
        on: { change: function (e) { var f = e.target.files && e.target.files[0]; e.target.value = ""; pick(kind, f); } } }));
      row.push(h("label", { class: "btn btn-secondary wl-filelabel", for: id, text: t(mineKind ? changeKey : labelKey) }));
    };
    attach("wl_file", "image/jpeg,image/png,image/heic,image/webp", "wall_post_photo", "wall_post_photo_change", V.photosOn, "photo");
    attach("wl_vfile", "video/mp4,video/quicktime,video/*", "wall_post_video", "wall_post_video_change", V.videoOn, "video");
    if (V.gifOn && (!has || (V.draft.media && V.draft.media.type === "gif"))) {
      var gifMine = !!(V.draft.media && V.draft.media.type === "gif");
      row.push(h("button", {
        type: "button", class: "btn btn-secondary wl-gifbtn",
        text: t(gifMine ? "wall_post_gif_change" : "wall_post_gif"),
        on: { click: function () { keepText(); openGifs("post"); } }
      }));
    }
    if (has) {
      row.push(h("button", {
        type: "button", class: "wl-linkbtn", text: t(V.draft.photo ? "wall_post_photo_remove" : "wall_post_file_remove"),
        on: { click: function () { keepText(); V.draft.photo = null; V.draft.media = null; P.render(); } }
      }));
    }

    return [
      h("h2", { class: "wl-rules-head", text: t("wall_post_head") }),
      // A pointer, never a filter. A group post is coordination, so it steps aside.
      V.draft.audience ? null : h("p", { class: "wl-intro wl-celebrate", text: t("wall_post_celebrate") }),
      h("p", { class: "wl-remind", text: t("wall_post_remind") })
    ].concat(audiencePicker(), [
      box,
      count,
      preview(),
      row.length ? h("div", { class: "wl-photorow" }, row) : null,
      V.photoBusy ? h("p", { class: "wl-working", role: "status" }, [h("span", { class: "spinner", "aria-hidden": "true" }), " ",
        t(V.photoBusy === "squeeze" ? "wall_video_squeezing" : V.photoBusy === "video" ? "wall_video_reading" : V.photoBusy === "gif" ? "wall_gif_getting" : "wall_preparing")]) : null,
      h("div", { class: "btn-row" }, [
        h("button", {
          type: "button", class: "btn btn-primary", disabled: V.busy || V.photoBusy ? true : null,
          text: V.busy ? t("wall_post_sending") : t("wall_post_send"),
          on: { click: send }
        }),
        h("button", {
          type: "button", class: "btn btn-secondary", text: t("wall_post_cancel"),
          on: { click: function () { V.draft = emptyDraft(); V.photoBusy = false; V.step = "list"; V.msg = null; P.render(); } }
        })
      ])
    ]);
  }

  /* Who sees this post (18.12): "Everybody" first, then my groups. Only while groups are on and the
     person is in one, so the post screen is unchanged for everybody else. Three pieces straight on the
     page rather than in a box of their own, so the row of choices can run to the screen's edges. */
  function audiencePicker() {
    if (!V.groupsOn || !V.groups.length) return [];
    var d = V.draft;
    if (d.audience && !V.groups.some(function (g) { return g.group_id === d.audience; })) d.audience = "";
    var pick = function (value, label) {
      var on = d.audience === value;
      return h("button", { type: "button", class: "wl-chip" + (on ? " on" : ""), role: "radio", "aria-checked": on ? "true" : "false",
        text: label, on: { click: function () { keepText(); d.audience = value; P.render(); focusLater('.wl-aud [aria-checked="true"]'); } } });
    };
    var row = h("div", { class: "wl-chips wl-scroll wl-aud", role: "radiogroup", "aria-labelledby": "wl-aud-label" },
      [pick("", t("wall_audience_all"))].concat(V.groups.map(function (g) { return pick(g.group_id, groupName(g)); })));
    var chosen = V.groups.filter(function (g) { return g.group_id === d.audience; })[0];
    return [
      h("p", { class: "wl-flabel wl-audlabel", id: "wl-aud-label", text: t("wall_audience_label") }),
      slide(row),
      h("p", { class: "wl-kept wl-audnote", "aria-live": "polite",
               text: chosen ? t("wall_audience_group", { group: groupName(chosen) }) : t("wall_audience_everybody") })
    ];
  }

  /* What is attached, small, so the person sees what is going up. */
  function preview() {
    var d = V.draft;
    if (d.photo && d.photo.thumb) {
      return h("div", { class: "wl-attached" }, [h("img", { src: "data:image/jpeg;base64," + d.photo.thumb, alt: t("wall_attached_photo") })]);
    }
    if (d.media && d.media.type === "video") {
      return h("div", { class: "wl-attached" }, [
        h("img", { src: "data:image/jpeg;base64," + d.media.poster, alt: t("wall_attached_video", { len: clock(d.media.ms) }) }),
        h("span", { class: "wl-badge", "aria-hidden": "true", text: clock(d.media.ms) })
      ]);
    }
    if (d.media && d.media.type === "gif") {
      return h("div", { class: "wl-attached" }, [h("img", { src: "data:image/gif;base64," + d.media.data, alt: t("wall_attached_gif") }),
        h("span", { class: "wl-badge", "aria-hidden": "true", text: "GIF" })]);
    }
    return null;
  }

  /* Keep whatever is in the box before the screen is redrawn. The textarea is a new node after a
     render, so anything typed and not yet stored would be lost. */
  function keepText() {
    var box = doc.querySelector(".wl-write");
    if (box && V.step === "compose") V.draft.text = box.value;
  }

  function pick(kind, file) {
    if (!file) return;
    keepText();
    V.msg = null;
    if (kind === "photo") return pickPhoto(file);
    var token = P.state.token, mine = V;
    V.photoBusy = kind === "video" ? "video" : "gif";
    P.render();
    var job = kind === "video" ? prepareVideo(file, function () { if (V === mine) { V.photoBusy = "squeeze"; P.render(); } }) : prepareGif(file);
    job.then(function (media) {
      if (V !== mine || token !== P.state.token) return;
      V.photoBusy = false;
      V.draft.photo = null;
      V.draft.media = media;
      V.draft.id = "";
      P.render();
    }, function (e) {
      if (V !== mine) return;
      V.photoBusy = false;
      V.msg = { key: e && /^wall_/.test(e.message) ? e.message : (kind === "gif" ? "wall_err_gif" : "wall_err_video_read"), kind: "error" };
      P.render();
    });
  }

  /* The Messages bundle owns the one photo pipeline. Asked for only when a photo is attached. */
  function pickPhoto(file) {
    V.photoBusy = true;
    P.render();
    var mine = V;
    var done = function (ok) {
      if (V !== mine) return;
      V.photoBusy = false;
      if (!ok) V.msg = { key: "wall_err_send", kind: "error" };
      P.render();
    };
    // 0.5.4: the wall's own sizes (a sharp 2048 px picture plus the kept original). The chat sized
    // preparePhoto is only a fallback for a Messages bundle from before 0.5.4.
    var prep = function () {
      var M = root.CCCMsg;
      return M && (M.prepareWallPhoto || M.preparePhoto);
    };
    var run = function (fn) {
      fn(file).then(function (pair) {
        if (V !== mine) return;
        V.draft.photo = pair;
        V.draft.media = null;
        V.draft.id = "";
        done(true);
      }).catch(function () { done(false); });
    };
    if (prep()) { run(prep()); return; }
    // Not loaded yet: ask for it, then try once more.
    P.withMessages(function () {
      if (prep()) run(prep()); else done(false);
    });
  }

  /* ---- video on the phone (docs/API.md 18.7, plan section 5) ----
     1. The length is read from the file before anything is sent: over 15 seconds is refused here.
     2. A poster frame is drawn through a canvas (so it carries no location) as a JPEG of at most
        1280 px and 250,000 bytes.
     3. Size. A clip of at most 7,000,000 bytes that every phone can play (an MP4) goes as it is.
        A bigger clip, or an iPhone MOV (often HEVC, which many Android phones cannot play), is made
        smaller on the phone: played into a 720 px canvas and recorded as an MP4 at about 2 Mbit a
        second, which makes 15 seconds about 4 MB. That takes about as long as the clip itself. A
        phone that cannot record MP4 (an older Android Chrome) cannot send a clip over 7 MB, and is
        told so in plain words.
     The backend measures the length again from the file's own bytes, because a phone can be lied to. */
  function readB64(blob) {
    return new Promise(function (ok, no) {
      var r = new root.FileReader();
      r.onload = function () { var s = String(r.result || ""); ok(s.slice(s.indexOf(",") + 1)); };
      r.onerror = function () { no(new Error("wall_err_video_read")); };
      r.readAsDataURL(blob);
    });
  }

  function fail(key) { return Promise.reject(new Error(key)); }

  function probe(url) {
    return new Promise(function (ok, no) {
      var v = doc.createElement("video");
      var done = false;
      var end = function (err) {
        if (done) return;
        done = true;
        root.clearTimeout(timer);
        if (err) { v.removeAttribute("src"); v.load(); no(new Error(err)); } else ok(v);
      };
      var timer = root.setTimeout(function () { end("wall_err_video_read"); }, 15000);
      v.muted = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.preload = "auto";
      v.addEventListener("error", function () { end("wall_err_video_read"); });
      var checked = function () {
        if (isFinite(v.duration) && v.duration > LIM.videoMs / 1000) return end("wall_err_video_long");
        if (!v.videoWidth || !v.videoHeight) return end("wall_err_video_read");
        // A frame a little way in: the very first is often black.
        var at = isFinite(v.duration) ? Math.min(0.5, v.duration / 3) : 0;
        if (!at || Math.abs(v.currentTime - at) < 0.01) return end(null);
        v.addEventListener("seeked", function () { end(null); }, { once: true });
        v.currentTime = at;
      };
      v.addEventListener("loadeddata", function () {
        // A clip recorded by a browser (MediaRecorder) says its length is Infinity until it has been
        // read to the end. Asking for a moment far past the end makes the browser find the real one.
        if (v.duration === Infinity) {
          var found = function () {
            if (v.duration === Infinity) return;
            v.removeEventListener("durationchange", found);
            checked();
          };
          v.addEventListener("durationchange", found);
          v.currentTime = 1e101;
          return;
        }
        checked();
      }, { once: true });
      v.src = url;
    });
  }

  function jpegOf(source, w, hgt, maxBytes) {
    var scale = Math.min(1, LIM.posterPx / Math.max(w, hgt));
    var tries = [[scale, 0.82], [scale, 0.7], [scale, 0.58], [scale * 0.75, 0.7], [scale * 0.5, 0.7]];
    var step = function (i) {
      if (i >= tries.length) return fail("wall_err_video_read");
      var cw = Math.max(1, Math.round(w * tries[i][0])), ch = Math.max(1, Math.round(hgt * tries[i][0]));
      var cv = doc.createElement("canvas");
      cv.width = cw;
      cv.height = ch;
      cv.getContext("2d").drawImage(source, 0, 0, cw, ch);
      return new Promise(function (ok) { cv.toBlob(ok, "image/jpeg", tries[i][1]); }).then(function (b) {
        if (!b) return fail("wall_err_video_read");
        if (b.size > maxBytes) return step(i + 1);
        return readB64(b).then(function (b64) { return { b64: b64, w: cw, h: ch }; });
      });
    };
    return step(0);
  }

  function recMime() {
    var MR = root.MediaRecorder;
    if (!MR || !MR.isTypeSupported || !root.HTMLCanvasElement || !root.HTMLCanvasElement.prototype.captureStream) return "";
    var all = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4"];
    for (var i = 0; i < all.length; i++) if (MR.isTypeSupported(all[i])) return all[i];
    return "";
  }

  /* Plays the clip into a canvas and records it smaller. The sound goes into the recording through
     the Web Audio API and not out of the speaker. Resolves an MP4 Blob, or rejects. */
  function squeeze(url, dur) {
    var mime = recMime();
    if (!mime) return fail("wall_err_video_big");
    return new Promise(function (ok, no) {
      var v = doc.createElement("video"), ac = null, rec = null, stopped = false, chunks = [];
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.preload = "auto";
      v.muted = true;
      var timer = null;
      var finish = function (err) {
        if (stopped) return;
        stopped = true;
        root.clearTimeout(timer);
        try { v.pause(); } catch (e) { /* gone */ }
        if (err) {
          try { if (rec && rec.state !== "inactive") rec.stop(); } catch (e) { /* gone */ }
          if (ac && ac.close) ac.close();
          return no(new Error(err));
        }
        if (rec && rec.state !== "inactive") rec.stop();
      };
      v.addEventListener("error", function () { finish("wall_err_video_read"); });
      v.addEventListener("loadeddata", function () {
        var s = Math.min(1, LIM.squeezePx / Math.max(v.videoWidth, v.videoHeight));
        var cw = Math.round(v.videoWidth * s / 2) * 2, ch = Math.round(v.videoHeight * s / 2) * 2;
        var cv = doc.createElement("canvas");
        cv.width = cw;
        cv.height = ch;
        var g = cv.getContext("2d");
        var stream = cv.captureStream(30);
        try {
          var AC = root.AudioContext || root.webkitAudioContext;
          if (AC) {
            ac = new AC();
            var dest = ac.createMediaStreamDestination();
            ac.createMediaElementSource(v).connect(dest);
            dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
            v.muted = false;
            if (ac.resume) ac.resume();
          }
        } catch (e) {
          v.muted = true;            // no sound in the copy rather than no copy
        }
        try {
          rec = new root.MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2000000, audioBitsPerSecond: 96000 });
        } catch (e) {
          return finish("wall_err_video_big");
        }
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          if (ac && ac.close) ac.close();
          stream.getTracks().forEach(function (tr) { tr.stop(); });
          v.removeAttribute("src");
          v.load();
          if (!stopped) return;
          ok(new Blob(chunks, { type: "video/mp4" }));
        };
        var draw = function () {
          if (stopped) return;
          g.drawImage(v, 0, 0, cw, ch);
          if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(draw);
          else root.requestAnimationFrame(draw);
        };
        v.addEventListener("ended", function () { finish(null); });
        timer = root.setTimeout(function () { finish(null); }, dur * 1000 + 8000);
        rec.start(1000);
        var p = v.play();
        draw();
        if (p && p.catch) p.catch(function () { finish("wall_err_video_big"); });
      }, { once: true });
      v.src = url;
    });
  }

  function prepareVideo(file, squeezing) {
    var type = String(file.type || "").toLowerCase();
    var name = String(file.name || "").toLowerCase();
    if (!/^video\//.test(type) && !/\.(mp4|mov|m4v)$/.test(name)) return fail("wall_err_video_type");
    var mov = type === "video/quicktime" || /\.mov$/.test(name);
    var mp4 = type === "video/mp4" || /\.(mp4|m4v)$/.test(name);
    var url = root.URL.createObjectURL(file);
    var free = function () { root.URL.revokeObjectURL(url); };
    var meta;
    return probe(url).then(function (v) {
      var dur = isFinite(v.duration) ? v.duration : 0;
      meta = { w: v.videoWidth, h: v.videoHeight, ms: Math.round(dur * 1000) };
      return jpegOf(v, v.videoWidth, v.videoHeight, LIM.posterBytes).then(function (poster) {
        v.removeAttribute("src");
        v.load();
        meta.poster = poster;
        // An MP4 that already fits goes as it is. A MOV is squeezed when this phone can, so an
        // iPhone clip plays on an Android phone too; when it cannot, a MOV that fits still goes.
        var asIs = file.size <= LIM.videoBytes && (mp4 || (mov && !recMime()));
        if (asIs) return file;
        if (!dur) return fail("wall_err_video_read");
        squeezing();
        return squeeze(url, dur);
      });
    }).then(function (blob) {
      free();
      if (blob.size > LIM.videoBytes) return fail("wall_err_video_big");
      return readB64(blob);
    }, function (e) { free(); throw e; }).then(function (b64) {
      return { type: "video", data: b64, poster: meta.poster.b64, w: meta.poster.w, h: meta.poster.h, ms: meta.ms };
    });
  }

  /* A GIF is checked by its header here as the backend does, so a refusal comes before the upload. */
  function prepareGif(file) {
    if (file.size > LIM.gifBytes) return fail("wall_err_gif_big");
    return readB64(file).then(function (b64) {
      var meta = gifCheck(b64);
      if (!meta.ok) return fail(meta.key);
      return { type: "gif", data: b64, w: meta.w, h: meta.h };
    });
  }

  function send() {
    if (V.busy || V.photoBusy) return;
    keepText();
    var d = V.draft;
    if (!d.text.trim() && !d.photo && !d.media) {
      V.msg = { key: "wall_err_empty", kind: "error" };
      P.render();
      return;
    }
    V.busy = true;
    V.msg = null;
    P.render();
    if (!d.id) d.id = P.randomId();
    var body = { token: P.state.token, text: d.text.trim(), client_post_id: d.id };
    if (d.audience && V.groupsOn) body.audience = d.audience;
    if (d.photo) {
      body.photo = { full: d.photo.full, thumb: d.photo.thumb };
      if (d.photo.original) body.photo.original = d.photo.original;
    } else if (d.media) {
      body.media = d.media.type === "video" ? { type: "video", data: d.media.data, poster: d.media.poster }
                                             : { type: "gif", data: d.media.data };
    }
    var mine = V;
    P.api("feed_post", body).then(function (res) {
      if (V !== mine) return;
      V.busy = false;
      if (res.ok === true) {
        // Back to a tab the new post is on: a post to everybody does not show under a group's tab.
        if (V.group && V.group !== (body.audience || "")) V.group = "";
        V.draft = emptyDraft();
        V.step = "list";
        V.items = [];
        V.ready = false;
        load(false);
      } else {
        V.msg = { key: postError(res, !!d.media && d.media.type), kind: "error" };
      }
      P.render();
    });
  }

  function postError(res, mediaType) {
    var e = res.error || {};
    var r = e.reason;
    if (e.field === "media") {
      if (r === "TOO_LONG") return "wall_err_video_long";
      if (r === "TOO_LARGE") return mediaType === "gif" ? "wall_err_gif_big" : "wall_err_video_big";
      if (r === "HAS_LOCATION") return "wall_err_video_place";
      if (r === "NOT_GIF" || r === "HAS_METADATA") return "wall_err_gif";
      return "wall_err_video_read";
    }
    if (e.field === "audience") return "wall_err_group_gone";
    return r === "TOO_LONG" ? "wall_err_long"
      : r === "GROUPS_OFF" ? "wall_err_groups_off"
      : r === "POSTS" ? "wall_err_posts"
      : r === "PHOTOS" ? (mediaType ? "wall_err_files" : "wall_err_photos")
      : r === "PHOTOS_OFF" ? "wall_err_photo_off"
      : r === "VIDEO_OFF" ? "wall_err_video_off"
      : r === "GIF_OFF" ? "wall_err_gif_off"
      : r === "NO_TEXT" ? "wall_err_empty"
      : "wall_err_send";
  }

  /* ---- the screen ---- */
  function screen() {
    if (!V) {
      V = blank();
      load(false);
    }
    var office = V.canHide;
    var body = V.step === "rules" ? rulesScreen() : V.step === "compose" ? composeScreen()
      : V.step === "person" && V.person ? personScreen()
      : V.step === "groups" && V.admin && office ? groupsScreen()
      : V.step === "reports" && V.review && office ? reportsScreen() : listScreen();
    var back = V.step === "list"
      ? P.backButton("home")
      : h("button", {
          type: "button", class: "back-btn",
          on: { click: function () {
            if (V.step === "compose") keepText();
            // Inside one group, back goes to the list of groups first.
            if (V.step === "groups" && V.admin && V.admin.open) {
              V.admin.open = null;
              V.admin.edit = null;
              V.admin.find = "";
              V.admin.note = null;
              V.admin.err = null;
              P.render();
              root.scrollTo(0, 0);
              return;
            }
            V.step = "list";
            V.person = null;
            V.admin = null;
            V.review = null;
            V.msg = null;
            // A group or a report changed on the office's screens: the wall is read again.
            if (V.stale) { V.stale = false; V.items = []; V.ready = false; load(false); }
            P.render();
          } }
        }, [P.icon("chevronLeft"), h("span", { text: t("back") })]);

    // The heading says where you are: a person's page carries their name, not "Team wall".
    var title = t("wall_title");
    if (V.step === "person" && V.person) {
      var hd = V.person.head && V.person.head.person;
      title = (hd && hd.display_name) || V.person.name || t("wall_person_title");
    } else if (V.step === "groups" && V.admin) {
      title = t("wall_groups_title");
    } else if (V.step === "reports" && V.review) {
      title = t("wall_reports_title");
    }

    var page = h("div", { class: "wl wl-" + V.step }, [
      V.viewing ? photoViewer() : null,
      V.sheet ? sheetScreen() : null,
      V.who ? whoScreen() : null,
      V.gifs ? gifSheet() : null,
      V.report ? reportScreen() : null,
      h("div", { class: "page-head" }, [back, h("h1", { text: title })]),
      /* The message, announced. P.msgBox takes (kind, icon, words). role=alert so a screen reader
         says it without being asked, the same as Messages does. */
      V.msg ? h("div", { role: "alert" }, P.msgBox(
                V.msg.kind === "error" ? "error" : "info",
                V.msg.kind !== "error" ? "info" : P.isOnline() ? "alert" : "wifiOff",
                t(V.msg.key))) : null
    ]);
    body.forEach(function (n) { if (n) page.appendChild(n); });
    // The page is on screen only after this returns, so the media and faces are watched next turn.
    root.setTimeout(function () {
      stopHidden();
      fadeAll();
      if (V && (V.step === "list" || V.step === "person")) { watchShots(); askFaces(); }
    }, 0);
    return page;
  }

  /* A player taken off the screen (another page, the person's grid, leaving the wall) keeps playing
     its sound unless it is told to stop. Back to its poster, ready to play again. */
  function stopHidden() {
    Object.keys(MEDIA).forEach(function (s) {
      var M = MEDIA[s];
      if (M.el && M.playing && !M.el.isConnected) {
        try { M.el.pause(); } catch (e) { /* gone */ }
        M.playing = false;
      }
    });
  }

  function forget() {
    Object.keys(MEDIA).forEach(function (s) {
      var M = MEDIA[s];
      if (M.el) { try { M.el.pause(); M.el.removeAttribute("src"); M.el.load(); } catch (e) { /* gone */ } }
      if (M.file && M.file.indexOf("blob:") === 0) root.URL.revokeObjectURL(M.file);
    });
    MEDIA = {};
    AV = {};
    AVGONE = {};
    avAsking = false;
    trClear();
    gifClear();
  }

  root.CCCWall = {
    screen: function () {
      P = P || root.CCCPortal;
      return screen();
    },
    /* The tests read this. No words and no person, only what the screen is doing. */
    debug: function () {
      if (!V) return null;
      return {
        step: V.step, items: V.items.length, region: V.region, tag: V.tag,
        canHide: V.canHide, photosOn: V.photosOn, commentsOn: V.commentsOn, videoOn: V.videoOn,
        gifOn: V.gifOn, avatarsOn: V.avatarsOn, more: V.more,
        viewing: V.viewing ? V.viewing.seq : null,
        sheet: V.sheet ? V.sheet.item.seq : null,
        who: V.who ? V.who.seq : null,
        report: V.report ? V.report.target : null,
        person: V.person ? V.person.id : null,
        groupsOn: V.groupsOn, groups: V.groups.length, group: V.group, audience: V.draft.audience,
        reportsOpen: V.reportsOpen, admin: V.admin ? (V.admin.open || "list") : null, review: V.review ? V.review.items.length : null,
        faces: Object.keys(AV).length,
        gifs: V.gifs ? V.gifs.items.length : null,
        playing: Object.keys(MEDIA).filter(function (s) { return MEDIA[s].playing; }).map(Number)
      };
    },
    /* For the tests: the pure parts of the video and GIF checks, with no screen in the way. */
    parts: { initials: initials, tone: avatarTone, clock: clock, ago: ago, postError: postError, prepareGif: prepareGif,
             recMime: recMime, limits: LIM, guessLang: guessLang, translationPlan: translationPlan,
             parseGtx: parseGtx, translateCached: translateCached, trClear: trClear, gifCheck: gifCheck,
             parseGifList: parseGifList, readGifPage: readGifPage, gifEndpoint: gifEndpoint, gifClear: gifClear,
             gifPageCached: gifPageCached,
             splitGifComment: splitGifComment, composeComment: composeComment, gifUrlOk: gifUrlOk },
    /* Sign out, or a new person on this shared phone: nothing about the wall stays behind, and
       that includes the Escape listener, the faces, the videos and their Blob URLs. */
    reset: function () {
      if (onEscape) {
        doc.removeEventListener("keydown", onEscape);
        onEscape = null;
      }
      stopFull();
      forget();
      V = null;
    }
  };
})(window);
