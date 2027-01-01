/* CCC Team Portal app.
 *
 * Structure:
 *   1. Pure helpers, exported as window.CCCHelpers (unit tested in tests/web/).
 *   2. Safe storage, DOM builder and inline SVG icons.
 *   3. State, router and screens.
 *   4. Boot (skipped when window.CCC_NO_BOOT is true, as on the test page).
 *
 * Security: API and storage data is only ever put in the page with textContent
 * or setAttribute. Never assign HTML strings to the page here.
 */
(function (root) {
  "use strict";

  var I = root.CCC_I18N;
  var doc = root.document;

  /* ---- 1. Pure helpers ---- */

  var CATEGORIES = ["schedule", "pay", "my_info", "property", "other"];
  var CONTACTS = ["whatsapp", "call", "text", "none"];
  var DETAILS_MIN = 10;
  var DETAILS_MAX = 1000;
  var KEY_RE = /^[A-Za-z0-9_-]{16,64}$/; // client_request_id

  function ymdToday(now) {
    return I.toYMD(now || new Date());
  }

  /* YYYY-MM-DD in New York (the server's zone), or the phone's date without Intl zones. */
  var nyFmt = null;
  function nyYmd(now) {
    var d = now || new Date();
    try {
      nyFmt = nyFmt || new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
      var p = {};
      nyFmt.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      if (/^\d{4}$/.test(p.year) && p.month && p.day) return p.year + "-" + p.month + "-" + p.day;
    } catch (e) { /* no Intl time zones */ }
    return I.toYMD(d);
  }

  /* Whole calendar days from a to b (b minus a), safe across DST changes. */
  function daysBetween(fromYmd, toYmd) {
    var a = I.parseYMD(fromYmd), b = I.parseYMD(toYmd);
    if (!a || !b) return null;
    var ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((ub - ua) / 86400000);
  }

  function validPeriods(periods) {
    if (!Array.isArray(periods)) return [];
    return periods
      .filter(function (p) {
        return p && I.parseYMD(p.payday) && I.parseYMD(p.period_start) && I.parseYMD(p.period_end);
      })
      .slice()
      .sort(function (a, b) {
        return a.payday < b.payday ? -1 : a.payday > b.payday ? 1 : 0;
      });
  }

  /* The first period whose payday is today or later. A pending payday stays
     "next" for up to 13 days after its placeholder date, until the office confirms it.
     On day 14 the following regular payday is today, so it takes over. */
  function nextPayday(periods, todayYmd) {
    var list = validPeriods(periods);
    for (var i = 0; i < list.length; i++) {
      if (list[i].payday >= todayYmd || (isPending(list[i]) && daysBetween(list[i].payday, todayYmd) < 14)) return list[i];
    }
    return null;
  }

  /* The work period that contains today. */
  function currentPeriod(periods, todayYmd) {
    var list = validPeriods(periods);
    for (var i = 0; i < list.length; i++) {
      if (list[i].period_start <= todayYmd && todayYmd <= list[i].period_end) return list[i];
    }
    return null;
  }

  function isPending(period) {
    return !!period && period.status === "pending";
  }

  /* Countdown for the hero card. kind: pending | today | tomorrow | days | past */
  function countdown(paydayYmd, todayYmd, lang, pending) {
    if (pending) return { kind: "pending", text: I.t(lang, "to_be_confirmed") };
    var n = daysBetween(todayYmd, paydayYmd);
    if (n === null) return { kind: "pending", text: I.t(lang, "to_be_confirmed") };
    if (n < 0) return { kind: "past", text: I.t(lang, "chip_passed") };
    if (n === 0) return { kind: "today", text: I.t(lang, "today_excl") };
    if (n === 1) return { kind: "tomorrow", text: I.t(lang, "tomorrow") };
    return { kind: "days", text: I.t(lang, "in_days", { n: n }) };
  }

  /* A pending period is never "past": the app cannot claim a payday happened. */
  function periodFlags(period, todayYmd) {
    return {
      past: !isPending(period) && period.payday < todayYmd,
      current: period.period_start <= todayYmd && todayYmd <= period.period_end,
      pending: isPending(period)
    };
  }

  function groupByYear(periods) {
    var groups = [];
    validPeriods(periods).forEach(function (p) {
      var y = I.formatYear(p.payday);
      if (!groups.length || groups[groups.length - 1].year !== y) groups.push({ year: y, items: [] });
      groups[groups.length - 1].items.push(p);
    });
    return groups;
  }

  function greetingKey(hour) {
    if (hour < 12) return "greet_morning";
    if (hour < 18) return "greet_afternoon";
    return "greet_evening";
  }

  /* The team in Hawaii gets "Aloha": the region names Hawaii, an island or Honolulu, in any case,
     with or without accents and okinas (Hawái, Oʻahu). */
  function isHawaii(region) {
    var r = String(region == null ? "" : region).toLowerCase();
    if (r.normalize) r = r.normalize("NFD");
    return /hawai|oahu|maui|kauai|honolulu/.test(r.replace(/[^a-z]/g, ""));
  }

  /* The drawn scene behind the home greeting: "hawaii", "california", "tennessee", "georgia", "florida", or "" for none.
     Same reading as isHawaii, and a two letter code (CA, TN, GA, FL) counts only as a whole word, so never "Canada". */
  var SCENES = {
    california: /california|santa ?barbara| ca /,
    tennessee: /tennessee|memphis| tn /,
    georgia: /georgia|athens| ga /,
    florida: /florida|jacksonville|(st|saint) ?augustine|miami|fort ?lauderdale| fl /
  };
  function stateScene(region) {
    if (isHawaii(region)) return "hawaii";
    var r = String(region == null ? "" : region).toLowerCase();
    if (r.normalize) r = r.normalize("NFD");
    r = " " + r.replace(/[̀-ͯ]/g, "").replace(/[^a-z]+/g, " ") + " ";
    for (var k in SCENES) if (SCENES[k].test(r)) return k;
    return "";
  }

  function langFromSearch(search) {
    var m = /[?&]lang=(en|es)(?:&|#|$)/i.exec(search || "");
    return m ? m[1].toLowerCase() : null;
  }

  /* URL wins, then the saved choice, then the roster language, then the phone setting. */
  function resolveLang(o) {
    o = o || {};
    var ok = function (v) { return v === "en" || v === "es"; };
    if (ok(o.urlLang)) return o.urlLang;
    if (ok(o.savedLang)) return o.savedLang;
    if (ok(o.personLang)) return o.personLang;
    if (typeof o.navLang === "string" && /^es\b/i.test(o.navLang)) return "es";
    return "en";
  }

  /* Mirrors the server: drop control characters (U+0000 to U+001F and
     U+007F to U+009F) except newline, then trim. */
  function cleanDetails(text) {
    var s = String(text == null ? "" : text);
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c === 10 || (c > 31 && (c < 127 || c > 159))) out += s.charAt(i);
    }
    return out.trim();
  }

  /* Adds whole days to a YYYY-MM-DD date. */
  function addDays(ymd, n) {
    var d = I.parseYMD(ymd);
    if (!d) return null;
    return I.toYMD(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
  }

  /* Today for pay math, as a New York date: server_today plus the days that passed
     since the dashboard was saved, both counted in New York time (saved_ny_day), so
     it works offline, in any US time zone and with a wrong phone clock. */
  function effectiveToday(serverToday, savedNyDay, nyToday) {
    if (!I.parseYMD(serverToday)) return nyToday;
    if (!I.parseYMD(nyToday)) return serverToday;
    if (!I.parseYMD(savedNyDay)) return nyToday > serverToday ? nyToday : serverToday;
    var passed = daysBetween(savedNyDay, nyToday);
    return passed > 0 ? addDays(serverToday, passed) : serverToday;
  }

  /* Today for a saved dashboard at the moment now. */
  function todayFor(dash, now) {
    return effectiveToday(dash && dash.pay && dash.pay.server_today, dash && dash.saved_ny_day, nyYmd(now));
  }

  function validateRequest(d) {
    d = d || {};
    if (CATEGORIES.indexOf(d.category) < 0) return { ok: false, field: "category", key: "err_topic" };
    var details = cleanDetails(d.details);
    if (details.length < DETAILS_MIN) return { ok: false, field: "details", key: "err_details_short" };
    if (details.length > DETAILS_MAX) return { ok: false, field: "details", key: "err_details_long" };
    var contact = d.contact_pref == null || d.contact_pref === "" ? "whatsapp" : d.contact_pref;
    if (CONTACTS.indexOf(contact) < 0) return { ok: false, field: "contact_pref", key: "err_contact" };
    return { ok: true, value: { category: d.category, details: details, contact_pref: contact } };
  }

  function minutesLeft(untilMs, nowMs) {
    return Math.max(0, Math.ceil((untilMs - nowMs) / 60000));
  }

  function minutesText(n, lang) {
    return n === 60 ? I.t(lang, "time_hour_one") : n === 1 ? I.t(lang, "time_minute_one") : I.t(lang, "time_minutes", { n: n });
  }

  /* "My info" details and office replies never stay on the phone. The server already
     blanks them; this makes sure before anything is shown or saved. */
  function hideInfo(r) {
    if (!r || typeof r !== "object" || (r.category !== "my_info" && r.details_hidden !== true && r.reply_hidden !== true)) return r;
    var c = {};
    Object.keys(r).forEach(function (k) { c[k] = r[k]; });
    c.details = "";
    c.details_hidden = true;
    c.reply_hidden = r.reply_hidden === true || (typeof r.reply === "string" && r.reply.trim() !== "");
    c.reply = "";
    return c;
  }

  function hideDash(d) {
    if (d && Array.isArray(d.requests)) d.requests = d.requests.map(hideInfo);
    return d;
  }

  function statusInfo(status) {
    if (status === "in_progress") return { key: "status_in_progress", cls: "chip-progress" };
    if (status === "done") return { key: "status_done", cls: "chip-done" };
    return { key: "status_new", cls: "chip-new" };
  }

  /* state_interest (0.4.0) is written by the backend, so it is not in CATEGORIES and the Request a
     change form never grows a sixth radio button for it. */
  function categoryKey(cat) {
    return CATEGORIES.indexOf(cat) >= 0 || cat === "state_interest" ? "cat_" + cat : "cat_other";
  }

  /* ISO UTC timestamp to a short local date in the chosen language. */
  function formatIsoDate(iso, lang) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return "";
    return I.formatShort(I.toYMD(d), lang);
  }

  function initialOf(label) {
    var s = String(label || "").trim();
    return s ? s.charAt(0).toLocaleUpperCase() : "?";
  }

  /* Only http(s) links, absolute or relative. Anything else becomes "". */
  function safeUrl(url, base) {
    if (typeof url !== "string" || !url.trim()) return "";
    try {
      var u = new URL(url.trim(), base || root.location.href);
      return u.protocol === "https:" || u.protocol === "http:" ? url.trim() : "";
    } catch (e) {
      return "";
    }
  }

  /* "Friday, September 18" -> "Friday, September&nbsp;18" and
     "viernes, 18 de septiembre" -> "viernes, 18&nbsp;de&nbsp;septiembre",
     so a long date only breaks after the weekday. */
  function noWrapDate(text) {
    return String(text || "").replace(/, (.+)$/, function (m, rest) {
      return ", " + rest.replace(/ /g, "\u00a0");
    });
  }

  function pickText(obj, lang) {
    if (!obj || typeof obj !== "object") return "";
    var a = typeof obj[lang] === "string" ? obj[lang].trim() : "";
    if (a) return a;
    var other = lang === "es" ? "en" : "es";
    return typeof obj[other] === "string" ? obj[other].trim() : "";
  }

  /* ---- Birthdays ---- */

  /* The only wishes the backend accepts: party popper, cake, balloon, partying face, heart, present. */
  var WISH_EMOJIS = ["\uD83C\uDF89", "\uD83C\uDF82", "\uD83C\uDF88", "\uD83E\uDD73", "\u2764\uFE0F", "\uD83C\uDF81"];

  /* The dashboard's celebrations, cleaned, and only while that dashboard is from today in New York. */
  function todaysCelebrations(dash, now) {
    if (!dash || !Array.isArray(dash.celebrations) || !dash.pay || !I.parseYMD(dash.pay.server_today)) return [];
    if (todayFor(dash, now || new Date()) !== dash.pay.server_today) return [];
    return dash.celebrations.filter(function (c) {
      return c && typeof c.person_id === "string" && c.person_id && typeof c.display_name === "string";
    }).map(function (c) {
      return {
        person_id: c.person_id,
        first_name: typeof c.first_name === "string" && c.first_name.trim() ? c.first_name.trim() : c.display_name,
        display_name: c.display_name,
        is_you: c.is_you === true,
        demo: c.demo === true,
        wish_count: Math.max(0, Math.floor(Number(c.wish_count)) || 0),
        my_wishes: WISH_EMOJIS.filter(function (e) { return Array.isArray(c.my_wishes) && c.my_wishes.indexOf(e) >= 0; })
      };
    });
  }

  /* What a card shows: the saved wishes plus the ones still on their way (optimistic). */
  function wishView(c, pending) {
    var mine = c.my_wishes.slice();
    var count = c.wish_count;
    WISH_EMOJIS.forEach(function (e) {
      if (pending && pending[e] && mine.indexOf(e) < 0) {
        mine.push(e);
        count++;
      }
    });
    return { my_wishes: WISH_EMOJIS.filter(function (e) { return mine.indexOf(e) >= 0; }), wish_count: count };
  }

  function wishCountText(n, lang, you) {
    var base = you ? "bday_you_count" : "bday_count";
    return I.t(lang, n === 0 ? base + "_zero" : n === 1 ? base + "_one" : base, { n: n });
  }

  /* The celebration shows once a day per phone for each set of people: the key names the day and the ids. */
  function partyKey(serverToday, list) {
    return "ccc.party:" + serverToday + ":" + list.map(function (c) { return c.person_id; }).sort().join(",");
  }

  /* How the celebration moves. Reduced motion: confetti drawn once, balloons that stand still, no buzz. */
  function partyPlan(reduced) {
    return reduced
      ? { motion: "reduced", bursts: [], field: 90, rain_ms: 0, balloons: "still", vibrate: null }
      : { motion: "full", bursts: [[0, "center", 260], [220, "corners", 140], [700, "center", 180]], field: 0, rain_ms: 4500,
        balloons: "rise", vibrate: [40, 60, 40, 60, 120] };
  }

  function joinNames(names, lang) {
    if (names.length < 2) return names.join("");
    var last = names[names.length - 1];
    // Spanish writes "e" for "y" before the sound i (Isabel, Hilda), but not before hie or hia (Hierro).
    var and = lang === "es" && /^h?[i\u00ed](?![aeiou\u00e1\u00e9\u00ed\u00f3\u00fa])/i.test(last) ? "party_and_i" : "party_and";
    return names.slice(0, -1).join(", ") + " " + I.t(lang, and) + " " + last;
  }

  /* Merges a wish answer into a celebration. A person's wishes of the day only ever grow, so an
     answer that arrives late can never take back a wish or lower the count. */
  function mergeWish(c, res) {
    var mine = (Array.isArray(c.my_wishes) ? c.my_wishes : []).concat(Array.isArray(res.my_wishes) ? res.my_wishes : []);
    return {
      wish_count: Math.max(Math.floor(Number(c.wish_count)) || 0, Math.floor(Number(res.wish_count)) || 0),
      my_wishes: WISH_EMOJIS.filter(function (e) { return mine.indexOf(e) >= 0; })
    };
  }

  /* wishes_received, cleaned: allowed emojis and names only, at most 100. */
  function receivedWishes(dash) {
    var list = dash && Array.isArray(dash.wishes_received) ? dash.wishes_received : [];
    return list.filter(function (w) {
      return w && typeof w.from_display === "string" && WISH_EMOJIS.indexOf(w.emoji) >= 0;
    }).slice(0, 100);
  }

  /* ---- The message from the CEO ---- */

  /* It opens by itself only for a new hire: the dashboard's own person says show_welcome is exactly true
     (a dashboard saved by an older version has no show_welcome, so it never opens by itself). */
  function wantsWelcome(dash) {
    var p = dash && dash.person;
    return !!p && p.show_welcome === true && typeof p.id === "string" && p.id !== "";
  }

  /* Once per person on this phone. The key stays after sign out, so it never opens again for that person. */
  function welcomeKey(personId) {
    return "ccc.welcome:" + personId;
  }

  var Helpers = {
    CATEGORIES: CATEGORIES,
    wantsWelcome: wantsWelcome,
    welcomeKey: welcomeKey,
    WISH_EMOJIS: WISH_EMOJIS,
    todaysCelebrations: todaysCelebrations,
    wishView: wishView,
    wishCountText: wishCountText,
    partyKey: partyKey,
    partyPlan: partyPlan,
    joinNames: joinNames,
    mergeWish: mergeWish,
    receivedWishes: receivedWishes,
    CONTACTS: CONTACTS,
    ymdToday: ymdToday,
    nyYmd: nyYmd,
    todayFor: todayFor,
    daysBetween: daysBetween,
    validPeriods: validPeriods,
    nextPayday: nextPayday,
    currentPeriod: currentPeriod,
    isPending: isPending,
    countdown: countdown,
    periodFlags: periodFlags,
    groupByYear: groupByYear,
    greetingKey: greetingKey,
    isHawaii: isHawaii,
    stateScene: stateScene,
    langFromSearch: langFromSearch,
    resolveLang: resolveLang,
    cleanDetails: cleanDetails,
    addDays: addDays,
    effectiveToday: effectiveToday,
    validateRequest: validateRequest,
    minutesLeft: minutesLeft,
    minutesText: minutesText,
    hideInfo: hideInfo,
    hideDash: hideDash,
    statusInfo: statusInfo,
    categoryKey: categoryKey,
    formatIsoDate: formatIsoDate,
    initialOf: initialOf,
    safeUrl: safeUrl,
    noWrapDate: noWrapDate,
    pickText: pickText
  };
  root.CCCHelpers = Helpers;

  /* ---- 2. Storage, DOM builder, icons ---- */

  var K = {
    token: "ccc.token",
    person: "ccc.person",
    dash: "ccc.dash",
    device: "ccc.device",
    lang: "ccc.lang",
    a2hs: "ccc.a2hs_dismissed",
    lock: "ccc.lock_until",
    draft: "ccc.draft",
    edu: "ccc.edu",
    upd: "ccc.updated_to",
    party: "ccc.party:"
  };

  var memStore = {};
  var store = {
    get: function (k) {
      try {
        var v = root.localStorage.getItem(k);
        if (v !== null) return v;
      } catch (e) { /* storage blocked */ }
      return Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null;
    },
    set: function (k, v) {
      memStore[k] = String(v);
      try { root.localStorage.setItem(k, String(v)); } catch (e) { /* storage blocked or full */ }
    },
    remove: function (k) {
      delete memStore[k];
      try { root.localStorage.removeItem(k); } catch (e) { /* storage blocked */ }
    },
    getJSON: function (k) {
      var v = store.get(k);
      if (v === null) return null;
      try { return JSON.parse(v); } catch (e) { return null; }
    },
    setJSON: function (k, v) {
      try { store.set(k, JSON.stringify(v)); } catch (e) { /* not serializable */ }
    }
  };
  Helpers.store = store;

  function randomId() {
    var bytes = [];
    try {
      var arr = new Uint8Array(16);
      root.crypto.getRandomValues(arr);
      for (var i = 0; i < arr.length; i++) bytes.push(arr[i]);
    } catch (e) {
      for (var j = 0; j < 16; j++) bytes.push(Math.floor(Math.random() * 256));
    }
    return bytes.map(function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
  }

  var PROPS = { disabled: 1, checked: 1, value: 1, hidden: 1, maxLength: 1, rows: 1 };

  /* h("button", {class: "btn", text: "Hi", on: {click: fn}}, [children]) */
  function h(tag, attrs, children) {
    var el = doc.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var v = attrs[key];
        if (v === null || v === undefined || v === false) return;
        if (key === "class") el.className = v;
        else if (key === "text") el.textContent = v;
        else if (key === "on") {
          Object.keys(v).forEach(function (ev) { el.addEventListener(ev, v[ev]); });
        } else if (PROPS[key]) el[key] = v;
        else el.setAttribute(key, v === true ? "" : String(v));
      });
    }
    append(el, children);
    return el;
  }

  function append(el, children) {
    if (children === null || children === undefined) return el;
    if (!Array.isArray(children)) children = [children];
    children.forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      el.appendChild(typeof c === "string" || typeof c === "number" ? doc.createTextNode(String(c)) : c);
    });
    return el;
  }

  var SVGNS = "http://www.w3.org/2000/svg";
  var ICONS = {
    dayOff: [["rect", { x: 3, y: 4, width: 18, height: 18, rx: 2 }], ["path", { d: "M16 2v4M8 2v4M3 10h18M10 14l4 4M14 14l-4 4" }]],
    survey: [["rect", { x: 8, y: 2, width: 8, height: 4, rx: 1 }], ["path", { d: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" }], ["path", { d: "M9 14l2 2 4-4" }]],
    calendar: [["rect", { x: 3, y: 4, width: 18, height: 18, rx: 2 }], ["path", { d: "M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" }]],
    message: [["path", { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" }], ["path", { d: "M8 8h8M8 12h5" }]],
    chevronRight: [["path", { d: "M9 18l6-6-6-6" }]],
    chevronLeft: [["path", { d: "M15 18l-6-6 6-6" }]],
    external: [["path", { d: "M15 3h6v6M10 14L21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }]],
    pin: [["path", { d: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" }], ["circle", { cx: 12, cy: 10, r: 3 }]],
    backspace: [["path", { d: "M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" }], ["path", { d: "M18 9l-6 6M12 9l6 6" }]],
    alert: [["circle", { cx: 12, cy: 12, r: 10 }], ["path", { d: "M12 8v4M12 16h.01" }]],
    clock: [["circle", { cx: 12, cy: 12, r: 10 }], ["path", { d: "M12 6v6l4 2" }]],
    wifiOff: [["path", { d: "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5c4-.4 8.1.9 11.3 3.8M16.9 11.3a10 10 0 0 1 2.2 1.7M5 13a10 10 0 0 1 5.2-2.8M2 2l20 20" }]],
    megaphone: [["path", { d: "M3 11l18-5v12L3 14v-3z" }], ["path", { d: "M11.6 16.8a3 3 0 1 1-5.8-1.6" }]],
    lock: [["rect", { x: 3, y: 11, width: 18, height: 11, rx: 2 }], ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4" }]],
    check: [["path", { d: "M20 6L9 17l-5-5" }]],
    close: [["path", { d: "M18 6L6 18M6 6l12 12" }]],
    info: [["circle", { cx: 12, cy: 12, r: 10 }], ["path", { d: "M12 16v-4M12 8h.01" }]],
    download: [["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" }]],
    share: [["path", { d: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13" }]],
    phone: [["rect", { x: 5, y: 2, width: 14, height: 20, rx: 2 }], ["path", { d: "M12 18h.01" }]],
    reply: [["path", { d: "M9 17l-5-5 5-5M20 18v-2a4 4 0 0 0-4-4H4" }]],
    briefcase: [["rect", { x: 2, y: 7, width: 20, height: 14, rx: 2 }], ["path", { d: "M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" }]],
    refresh: [["path", { d: "M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5" }]],
    wallet: [["rect", { x: 2, y: 6, width: 20, height: 12, rx: 2 }], ["circle", { cx: 12, cy: 12, r: 2 }], ["path", { d: "M6 12h.01M18 12h.01" }]],
    arrowRight: [["path", { d: "M5 12h14M13 6l6 6-6 6" }]],
    cap: [["path", { d: "M22 10L12 5 2 10l10 5 10-5z" }], ["path", { d: "M6 12v5c3 2.7 9 2.7 12 0v-5M22 10v6" }]],
    chat: [["path", { d: "M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 21l2.2-5.4A8.4 8.4 0 1 1 21 11.5z" }]],
    // Dec 21, 2026: the Team wall tile had the same speech bubble as Messages. Cristy: "For the Team
    // wall, can you use a different icon instead of the same one for Messages". A photo frame, for the
    // pictures and moments the team shares on the wall.
    wall: [["rect", { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ["circle", { cx: 9, cy: 9, r: 2 }], ["path", { d: "M21 15l-3.1-3.1a2 2 0 0 0-2.8 0L6 21" }]],
    // 0.4.5: a cut gem for Core values, which is the company mark and the app's own motif.
    team: [["circle", { cx: 9, cy: 8, r: 4 }], ["path", { d: "M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" }]],
    book: [["path", { d: "M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" }], ["path", { d: "M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" }]],
    gem: [["path", { d: "M6 3h12l4 6-10 12L2 9z" }], ["path", { d: "M2 9h20M9 9 6 3M15 9l3-6M9 9l3 12M15 9l-3 12" }]],
    gauge: [["path", { d: "M3 18a9 9 0 0 1 18 0M12 18l4-6" }]],
    percent: [["path", { d: "M19 5L5 19" }], ["circle", { cx: 6.5, cy: 6.5, r: 2.5 }], ["circle", { cx: 17.5, cy: 17.5, r: 2.5 }]]
  };

  function svgEl(tag, attrs, children) {
    var el = doc.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (a) { el.setAttribute(a, String(attrs[a])); });
    (children || []).forEach(function (c) { el.appendChild(c); });
    return el;
  }

  function icon(name) {
    return svgEl("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round",
      "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" },
    (ICONS[name] || []).map(function (spec) { return svgEl(spec[0], spec[1]); }));
  }

  /* A small gem: its outline, the table on top and the facet lines (the PIN dots and the CEO welcome burst). */
  function gemSvg() {
    return svgEl("svg", { viewBox: "0 0 30 26", "aria-hidden": "true" },
      [["pg", "M8 2h14l6.5 8L15 24 1.5 10z"], ["pc", "M8 2l3.5 8h7L22 2z"], ["pf", "M1.5 10h27M8 2l3.5 8L15 24l3.5-14L22 2"]].map(function (p) {
        return svgEl("path", { class: p[0], d: p[1] });
      }));
  }

  /* The birthday cake of the approved preview, with candles that flicker. */
  var CAKE = [
    ["ellipse", { cx: 60, cy: 108, rx: 48, ry: 7, fill: "#000", opacity: 0.18 }],
    ["rect", { x: 10, y: 98, width: 100, height: 8, rx: 4, fill: "#E6E2F5" }],
    ["rect", { x: 16, y: 66, width: 88, height: 34, rx: 8, fill: "url(#ccc-sponge2)" }],
    ["path", { d: "M16 72c6 8 12 8 18 0s12-8 18 0 12 8 18 0 12-8 18 0 10 7 16 0v-6H16z", fill: "url(#ccc-frost)" }],
    ["circle", { cx: 30, cy: 88, r: 3, fill: "#fff" }], ["circle", { cx: 52, cy: 92, r: 3, fill: "#FFD27A" }],
    ["circle", { cx: 74, cy: 88, r: 3, fill: "#fff" }], ["circle", { cx: 92, cy: 92, r: 3, fill: "#FFD27A" }],
    ["rect", { x: 28, y: 40, width: 64, height: 28, rx: 7, fill: "url(#ccc-sponge1)" }],
    ["path", { d: "M28 46c5 7 11 7 16 0s11-7 16 0 11 7 16 0 11-7 16 0v-6H28z", fill: "url(#ccc-frost)" }],
    ["rect", { x: 44, y: 22, width: 5, height: 19, rx: 2, fill: "#6BA9F8" }], ["rect", { x: 58, y: 18, width: 5, height: 23, rx: 2, fill: "#FFC857" }],
    ["rect", { x: 72, y: 22, width: 5, height: 19, rx: 2, fill: "#FF8FB1" }]
  ];

  function cakeSvg(cls) {
    if (!doc.getElementById("ccc-cake-defs")) {
      // The gradients live once in the page, so every cake can point at them.
      doc.body.appendChild(svgEl("svg", { id: "ccc-cake-defs", class: "svg-defs", "aria-hidden": "true", focusable: "false" }, [
        svgEl("defs", null, [["ccc-frost", "#FFFFFF", "#FDEBDD"], ["ccc-sponge1", "#F6A078", "#E9835A"], ["ccc-sponge2", "#82CAFB", "#5FA9E6"]].map(function (g) {
          return svgEl("linearGradient", { id: g[0], x1: 0, x2: 0, y1: 0, y2: 1 }, [
            svgEl("stop", { offset: 0, "stop-color": g[1] }), svgEl("stop", { offset: 1, "stop-color": g[2] })]);
        }))
      ]));
    }
    var kids = CAKE.map(function (spec) { return svgEl(spec[0], spec[1]); });
    [[46.5, 12], [60.5, 8], [74.5, 12]].forEach(function (f) {
      kids.push(svgEl("g", { class: "flame" }, [
        svgEl("path", { d: "M" + f[0] + " " + f[1] + "c3 4 4 6 0 9c-4-3-3-5 0-9z", fill: "#FFB020" }),
        svgEl("path", { d: "M" + f[0] + " " + (f[1] + 3) + "c1.5 2 2 3 0 5c-2-2-1.5-3 0-5z", fill: "#FFF3B0" })
      ]));
    });
    return svgEl("svg", { viewBox: "0 0 120 120", class: cls || "cake", "aria-hidden": "true", focusable: "false" }, kids);
  }

  /* Image that swaps to a text fallback if the file is missing. */
  function imgWithFallback(src, alt, cls, fallbackNode) {
    var img = doc.createElement("img");
    if (cls) img.className = cls;
    img.alt = alt;
    img.decoding = "async";
    img.addEventListener("error", function () {
      if (img.parentNode) img.parentNode.replaceChild(fallbackNode, img);
    });
    img.src = src;
    return img;
  }

  /* ---- 3. State, router, shared UI ---- */

  var CFG = root.CCC_CONFIG || {};
  var APP_VERSION = CFG.APP_VERSION || "0.3.8";

  var state = {
    lang: "en",
    urlLang: null,
    token: null,
    person: null,
    dash: null,
    deviceId: null,
    pin: "",
    busy: false,
    loginMsg: null, // {kind: "error"|"wait"|"info"|"network", key, vars}
    choices: null,
    choicePin: null,
    verifyFor: null, // {pin, pick_id} while the second step at sign in asks for the code (0.5.4)
    code: "",
    lockUntil: 0,
    draft: { category: "", details: "", contact_pref: "whatsapp" },
    reqErrors: {},
    reqStatus: null, // i18n key of a form level message
    sending: false,
    lastRequest: null,
    refreshing: false,
    lastRefresh: 0,
    netDown: false,
    loadError: null,
    installPrompt: null,
    flash: null,
    edu: null,       // the last trainings answer, for the home banner and the tile badge
    bundle: {},      // lazily loaded bundle name to how far it got (see loadBundle)
    wishPending: {} // person id -> {emoji: true} while a wish is on its way
  };

  var ROUTES = ["login", "choose", "verify", "home", "calendar", "request", "requests", "done", "training", "welcome", "messages", "chat", "status", "states", "values", "supplies", "wall", "pay", "reads", "division", "divisions", "regionhealth", "clients", "inspections", "surveys", "myday", "route", "remath", "people", "dayoff"];
  var AUTH_ROUTES = { home: 1, calendar: 1, request: 1, requests: 1, done: 1, training: 1, welcome: 1, messages: 1, chat: 1, status: 1, states: 1, values: 1, supplies: 1, wall: 1, pay: 1, reads: 1, division: 1, divisions: 1, regionhealth: 1, clients: 1, inspections: 1, myday: 1, route: 1, remath: 1, people: 1, dayoff: 1 };
  // states (0.4.0) is not here on purpose: it needs no dashboard, so a failing one cannot stop it.
  var DATA_ROUTES = { home: 1, calendar: 1, requests: 1 };
  var OPEN_RE = /^([do]:[A-Za-z0-9_.]{1,64}|[gc]:[a-z0-9]+(-[a-z0-9]+)*)$/;
  // The five state codes of Where we work (0.4.0), the five the backend's own table produces.
  var STATE_RE = /^(CA|FL|GA|HI|TN)$/;
  var currentRoute = null;
  var lockTimer = null;

  function t(key, vars) {
    return I.t(state.lang, key, vars);
  }

  function $(id) {
    return doc.getElementById(id);
  }

  function isOnline() {
    return root.navigator.onLine !== false;
  }

  function routeFromHash() {
    var m = /^#\/([a-z]+)/.exec(root.location.hash || "");
    return m && ROUTES.indexOf(m[1]) >= 0 ? m[1] : null;
  }

  function histIdx() {
    var st = root.history.state;
    return st && typeof st.cccIdx === "number" ? st.cccIdx : 0;
  }

  function replaceHash(route) {
    var hash = "#/" + route;
    try {
      root.history.replaceState({ cccIdx: histIdx() }, "", root.location.pathname + root.location.search + hash);
    } catch (e) {
      root.location.replace(hash);
    }
  }

  /* Navigate. replace=true keeps the back button from returning to this step. */
  function go(route, replace) {
    if (partyPop) {
      partyPop.next = function () { go(route, replace); };
      return;
    }
    var hash = "#/" + route;
    if (replace || root.location.hash === hash) {
      replaceHash(route);
    } else {
      try {
        root.history.pushState({ cccIdx: histIdx() + 1 }, "", root.location.pathname + root.location.search + hash);
      } catch (e) {
        root.location.hash = hash;
        return; // hashchange renders
      }
    }
    render();
  }

  /* Use real history when the previous entry is ours, so Android back and this button agree. */
  function goBack(target) {
    if (partyPop) partyPop.next = function () { goBack(target); };
    else if (histIdx() > 0) root.history.back();
    else go(target, true);
  }

  function onHistoryChange() {
    var popped = partyPop;
    // Android back while the celebration is open leaves its history entry: close it and stay put.
    if (party && !popped && !(root.history.state && root.history.state.party)) closeParty();
    // 0.3.7: ?open= on the screen it is already on still opens that conversation.
    if (routeFromHash() !== currentRoute || root.location.hash.indexOf("?open=") > 0) render();
    else welcomeNow();
    if (popped) finishPartyPop();
  }

  function render() {
    var route = routeFromHash();
    var signedIn = !!state.token;
    // A tapped notice (0.3.7) opens #/messages?open=<thread id>, which Messages uses once.
    var om = /^#\/messages\?open=(.+)$/.exec(root.location.hash);
    try { om = om && decodeURIComponent(om[1]); } catch (e) { om = ""; }
    if (signedIn && om && OPEN_RE.test(om) && om.length < 67) state.openThread = om;
    if (!route) route = signedIn ? "home" : "login";
    if (!signedIn && AUTH_ROUTES[route]) route = "login";
    if (signedIn && (route === "login" || route === "choose" || route === "verify")) route = "home";
    if (route === "choose" && !state.choices) route = "login";
    if (route === "verify" && !state.verifyFor) route = "login";
    // The W2 and 1099 screen (0.3.9) is the owner's alone. It fails closed: a saved dashboard
    // that has not arrived yet, or one that does not say owner, goes to home.
    if (route === "status" && !isOwner()) route = "home";
    // Daily Reads: the owner's alone, the same way, from dashboard.daily_reads.enabled.
    if (route === "reads" && !readsOn()) route = "home";
    if (route === "surveys" && !isOwner()) route = "home";
    // Real estate math (Cristy, December 31, 2026): the owner's alone, and it fails closed the same way.
    if (route === "remath" && !isOwner()) route = "home";
    // People (Cristy, December 31, 2026): pay statements and payroll details of everybody. The owner's alone,
    // and it fails closed the same way. The backend refuses everybody else again, on every call.
    if (route === "people" && !isOwner()) route = "home";
    if (route === "myday" && !myDayOn()) route = "home";
    if (route === "route" && !routeOn()) route = "home";
    // Choose your division (docs/API.md 21).
    if (route === "division" && !divOn("pick") && !divOn("done")) route = "home";
    if (route === "divisions" && !divOn("review")) route = "home";
    if (route === "done" && !state.lastRequest) route = "home";
    // Client view (docs/API.md 23): a client has these three screens, and a cleaner or supervisor never has clients.
    if (signedIn && isClient()) route = /^(messages|chat)$/.test(route) ? route : "clients";
    else if (route === "clients" && !clientsOn()) route = "home";
    // Inspections (docs/API.md 24): a supervisor, the office and the owner.
    if (route === "inspections" && !inspOn()) route = "home";
    // Day off requests with the supervisor's answer (DayOff.gs): only while the backend opens it.
    if (route === "dayoff" && !dayOffOn()) route = "home";
    // A new hire's first visit: the message from the CEO comes before home and before any birthday celebration.
    if (route === "home" && signedIn && welcomeDue()) {
      route = "welcome";
      welcomeAuto = true;
    } else if (route !== "welcome") {
      welcomeAuto = false;
    }
    // After the letter: a cleaner not yet in a division, unless "Not now" this visit.
    if (route === "home" && signedIn && divOn("pick") && !divLater) route = "division";
    if (root.location.hash !== "#/" + route) replaceHash(route);

    var changed = route !== currentRoute;
    if (changed && currentRoute === "login") stopLockTimer();
    currentRoute = route;
    doc.documentElement.setAttribute("data-screen", route);
    // Messages polls only while its screens show, and hands its badge to home when the person leaves.
    if (root.CCCMsg) root.CCCMsg.route(route);
    // Leaving the W2 and 1099 screen drops its list, its counts and its records (0.3.9).
    if (root.CCCStatus) root.CCCStatus.route(route);
    if (root.CCCReads) root.CCCReads.route(route);
    if (root.CCCDiv) root.CCCDiv.route(route);
    if (root.CCCClients) root.CCCClients.route(route);
    if (root.CCCInsp) root.CCCInsp.route(route);
    if (root.CCCDayOff) root.CCCDayOff.route(route);
    if (root.CCCSurveys) root.CCCSurveys.route(route);
    if (root.CCCMyDay) root.CCCMyDay.route(route);
    if (root.CCCRoute) root.CCCRoute.route(route);
    if (root.CCCReMath) root.CCCReMath.route(route);
    if (root.CCCPeople) root.CCCPeople.route(route);

    var app = $("app");
    if (!app) return;
    var screen = SCREENS[route]();
    if (changed) screen.classList.add("screen");
    screen.setAttribute("data-route", route);
    while (app.firstChild) app.removeChild(app.firstChild);
    app.appendChild(screen);
    updateChrome();
    fillParty();
    if (route === "home") autoParty();
    if (changed && route === "welcome") welcomeOpened(screen);

    if (changed && DATA_ROUTES[route] && booted && Date.now() - state.lastRefresh > 60000) {
      root.setTimeout(refreshDashboard, 0);
    }
    if (changed) {
      try { root.scrollTo(0, 0); } catch (e) { /* ignore */ }
      var h1 = screen.querySelector("h1");
      // The letter's heading takes the focus even when the app opens on it.
      if (h1 && (booted || route === "welcome")) {
        h1.setAttribute("tabindex", "-1");
        try { h1.focus({ preventScroll: true }); } catch (e) { h1.focus(); }
      }
    }
  }

  function updateChrome() {
    doc.documentElement.setAttribute("lang", state.lang);
    doc.title = t("app_name");
    var toggle = $("lang-toggle");
    if (toggle) {
      toggle.setAttribute("aria-label", t("language"));
      var btns = toggle.querySelectorAll(".lang-btn");
      for (var i = 0; i < btns.length; i++) {
        btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-lang") === state.lang ? "true" : "false");
      }
    }
    var brandText = $("brand-text");
    if (brandText) brandText.textContent = t("app_name");
    var brandLink = $("brand-link");
    if (brandLink) {
      brandLink.setAttribute("href", state.token ? "#/home" : "#/login");
      brandLink.setAttribute("aria-label", t("app_name"));
    }
    var banner = $("offline-banner");
    if (banner) {
      var show = !!state.token && (!isOnline() || state.netDown);
      var sig = show ? state.lang : "";
      banner.hidden = !show;
      // Live region: rebuild only when it appears or the language changes.
      if (banner.getAttribute("data-sig") !== sig) {
        banner.setAttribute("data-sig", sig);
        while (banner.firstChild) banner.removeChild(banner.firstChild);
        if (show) {
          var wifi = icon("wifiOff");
          wifi.setAttribute("width", "20");
          wifi.setAttribute("height", "20");
          append(banner, [wifi, h("span", { text: t("offline_banner") })]);
        }
      }
    }
    drawUpdate();
    var submit = $("req-submit");
    if (submit && !state.sending) submit.disabled = !isOnline();
    var offlineNote = $("req-offline");
    if (offlineNote) offlineNote.hidden = isOnline();
  }

  function setLang(lang, remember) {
    lang = I.normLang(lang);
    if (remember) {
      store.set(K.lang, lang);
      state.urlLang = null;
      try {
        var search = root.location.search
          .replace(/([?&])lang=(en|es)(&|$)/i, function (m, a, b, c) { return c ? a : ""; })
          .replace(/\?$/, "");
        root.history.replaceState(root.history.state, "", root.location.pathname + search + root.location.hash);
      } catch (e) { /* ignore */ }
    }
    if (lang === state.lang) return;
    state.lang = lang;
    render();
    if (pushOn()) withPush(function (X) { X.check(); }); // notices follow the app language
  }

  function adoptLang() {
    state.lang = resolveLang({
      urlLang: state.urlLang,
      savedLang: store.get(K.lang),
      personLang: state.person && state.person.language,
      navLang: root.navigator.language || ""
    });
  }

  function api(action, payload) {
    if (!root.CCCApi) return Promise.resolve({ ok: false, error: { code: "NETWORK" } });
    return root.CCCApi.call(action, payload);
  }

  function errCode(res) {
    return res && res.error && res.error.code ? res.error.code : "SERVER";
  }

  function isAuthError(res) {
    var c = errCode(res);
    return c === "AUTH_INVALID" || c === "AUTH_EXPIRED";
  }

  function saveSession(res) {
    state.token = res.token;
    state.person = res.person || null;
    store.set(K.token, res.token);
    store.setJSON(K.person, state.person);
  }

  function clearSession() {
    // This phone's notices end with the session: the Push bundle asks with the old token (0.3.7).
    var tok = state.token, id = pushOn() && state.person.id;
    if (id) withPush(function (X) { X.signOut(tok, id); });
    state.token = null;
    state.person = null;
    state.dash = null;
    state.lastRequest = null;
    state.choices = null;
    state.choicePin = null;
    state.pin = "";
    state.draft = { category: "", details: "", contact_pref: "whatsapp" };
    state.reqErrors = {};
    state.reqStatus = null;
    state.netDown = false;
    state.loadError = null;
    // Forget a dashboard call still running for the old token.
    state.refreshing = false;
    state.lastRefresh = 0;
    state.wishPending = {};
    state.edu = null;
    store.remove(K.edu);
    if (root.CCCEdu) root.CCCEdu.reset();
    if (root.CCCMsg) root.CCCMsg.reset();
    if (root.CCCStatus) root.CCCStatus.reset();
    if (root.CCCReads) root.CCCReads.reset();
    if (root.CCCDiv) root.CCCDiv.reset();
    if (root.CCCClients) root.CCCClients.reset();
    if (root.CCCInsp) root.CCCInsp.reset();
    if (root.CCCDayOff) root.CCCDayOff.reset();
    if (root.CCCSurveys) root.CCCSurveys.reset();
    if (root.CCCMyDay) root.CCCMyDay.reset();
    if (root.CCCRoute) root.CCCRoute.reset();
    if (root.CCCReMath) root.CCCReMath.reset();
    if (root.CCCPeople) root.CCCPeople.reset();
    divLater = false;
    if (root.CCCPreview) root.CCCPreview.reset();
    if (root.CCCWall) root.CCCWall.reset();
    // The pay pass lives only in the Pay bundle's memory, and it ends with the session.
    if (root.CCCPay) root.CCCPay.reset();
    closeParty();
    store.remove(K.token);
    store.remove(K.person);
    store.remove(K.dash);
    store.remove(K.draft);
    // Which people celebrated on which day stays on a shared phone no longer than the session.
    forgetParties(null);
  }

  function signOut(flashKey) {
    clearSession();
    state.loginMsg = flashKey ? { kind: "info", key: flashKey } : null;
    go("login", true);
  }

  /* state.refreshing holds the token of the dashboard call in progress. */
  function refreshDashboard() {
    var token = state.token;
    if (!token || state.refreshing === token || isClient()) return Promise.resolve();
    state.refreshing = token;
    return api("dashboard", { token: token }).then(function (res) {
      if (state.refreshing === token) state.refreshing = false;
      if (token !== state.token) return;
      if (res.ok) {
        res.saved_ny_day = nyYmd(new Date());
        state.dash = hideDash(res);
        if (res.person) state.person = res.person;
        store.setJSON(K.dash, res);
        store.setJSON(K.person, state.person);
        state.netDown = false;
        state.loadError = null;
        state.lastRefresh = Date.now();
        refreshEdu();
        warmBundles();
        if (pushOn() || pushPending()) withPush(function (X) { X.check(); });
        if (DATA_ROUTES[currentRoute]) render();
        else updateChrome();
        return;
      }
      if (isAuthError(res)) {
        signOut("signin_again");
        return;
      }
      if (res.error && res.error.reason === "CLIENT") {
        state.person = { id: (state.person || {}).id, client: true };
        state.dash = null;
        store.remove(K.dash);
        store.setJSON(K.person, state.person);
        return render();
      }
      state.loadError = errCode(res);
      state.netDown = state.loadError === "NETWORK";
      if (DATA_ROUTES[currentRoute] && !state.dash) render();
      else updateChrome();
    });
  }

  function backButton(target) {
    return h("button", {
      type: "button",
      class: "back-btn",
      on: { click: function () { goBack(target); } }
    }, [icon("chevronLeft"), h("span", { text: t("back") })]);
  }

  function msgBox(kind, iconName, text, extra) {
    var cls = kind === "error" ? "msg-error" : kind === "wait" ? "msg-wait" : "msg-info";
    return h("div", { class: "msg-box " + cls }, [icon(iconName), h("div", null, [h("p", { text: text }), extra || null])]);
  }

  function errorKeyFor(code) {
    if (code === "NETWORK") return "error_network";
    if (code === "RATE_LIMITED") return "err_rate";
    return "error_server";
  }

  function externalLink(url, cls, children) {
    return h("a", { class: cls, href: url, target: "_blank", rel: "noopener noreferrer" }, children);
  }

  function isSameOrigin(url) {
    try {
      return new URL(url, root.location.href).origin === root.location.origin;
    } catch (e) {
      return false;
    }
  }

  /* A file that lives on THIS site, such as the pay calendar PDF, is downloaded and never opened as
     a page. Cristy reported the reason on September 29, 2026: "anytime that I click on the PDF for
     the payroll calendar, I have to close the app and open it back up because there's not an exit to
     go back to the portal." A plain link to a same origin file NAVIGATES. In a browser tab that is
     fine, you close the tab. In the app installed on a phone's home screen there is no tab, no
     address bar and no back button, so the portal was simply gone until she force quit it and opened
     it again. The download attribute makes the browser save the file instead, so the app never
     leaves the screen, which is also what this button has always said it does.
     The attribute only works same origin. A calendar_pdf_url pointing at another site keeps the old
     new tab link, and that is not a trap: another site opens the real browser, which has a way back. */
  function fileLink(url, cls, children) {
    if (!isSameOrigin(url)) return externalLink(url, cls, children);
    var name = "";
    try {
      name = new URL(url, root.location.href).pathname.split("/").pop() || "";
    } catch (e) {
      name = "";
    }
    // target stays as the fallback for a browser old enough to ignore download: it then behaves as
    // it did before, which is no worse than today.
    return h("a", {
      class: cls, href: url, download: name, target: "_blank", rel: "noopener noreferrer"
    }, children);
  }

  /* ---- Lazily loaded bundles ---- */

  /* Parts of the app that are their own files, so the core bundle every phone loads at sign in stays
     small (README, "Size budgets"):
       edu       web/edu_i18n.js, web/edu.js and web/edu.css, the Trainings screens
       letter    web/letter.css, the paper of the message from the CEO
       messages  web/messages_i18n.js, web/messages_whatsapp.js, web/messages.js and web/messages.css, Messages (0.3.6)
       party     web/party.css, the birthday celebration (0.3.6), which opens once it is in
       push      web/push_i18n.js, web/push.js and web/push.css, phone notices and the add to home screen card (0.3.7)
       states    web/states_i18n.js, web/states.js and web/states.css, Where we work (0.4.0)
       values    web/values_i18n.js, web/values.js and web/values.css, Core values (0.4.5)
       wall      web/wall_i18n.js, web/wall.js and web/wall.css, the team wall (0.5.0)
       pay       web/pay_i18n.js, web/pay.js and web/pay.css, the pay lock (0.5.4, payroll phase 1)
       preview   web/preview.js and web/preview.css, the owner's preview controls (0.4.2)
     They are fetched the first time they are needed, and nothing is drawn before every part is in,
     so nothing is ever seen unstyled. Apps Script serves no files of its own, so
     tools/build_gas_html.py inlines every bundle and sets BUNDLED, and none of this runs there.
     state.bundle[name]: 0 not asked for, 1 on its way, 2 it did not arrive, 3 ready. */

  var BUNDLES = {
    edu: { route: "training", js: ["edu_i18n.js", "edu.js"] },
    status: { route: "status", js: ["status_i18n.js", "status.js"] },
    states: { route: "states", js: ["states_i18n.js", "states.js"] },
    // 0.4.5: Core values. The strings file comes first, because loadBundle sets async = false,
    // so the words are in place before the screen code that reads them runs.
    values: { route: "values", js: ["values_i18n.js", "values.js"] },
    // 0.5.4-6: the Cleaning kit. Strings first, like every other bundle.
    supplies: { route: "supplies", js: ["supplies_i18n.js", "supplies.js"] },
    // 0.5.0: the team wall. Strings first, like every other bundle, so the words are in place
    // before the screen that reads them runs.
    wall: { route: "wall", js: ["wall_i18n.js", "wall.js"] },
    // 0.5.4, payroll phase 1: the pay lock in front of Payment Statements. Strings first again.
    // People borrows the statement cards and the PDF of this bundle, so its arrival draws that screen too.
    pay: { route: "pay people", js: ["pay_i18n.js", "pay.js"] },
    // Daily Reads, owner only, like the Status bundle: strings first.
    reads: { route: "reads", js: ["reads_i18n.js", "reads.js"] },
    // Choose your division: the picker and the office review.
    division: { route: "division divisions", js: ["division_i18n.js", "division.js"] },
    regionhealth: { route: "regionhealth", js: ["regionhealth_i18n.js", "regionhealth.js"] },
    // The client view: client accounts, the office and the owner.
    clients: { route: "clients", js: ["clients_i18n.js", "clients.js"] },
    inspections: { route: "inspections", js: ["inspections_i18n.js", "inspections.js"] },
    // Day off requests with the supervisor's answer (December 31, 2026).
    dayoff: { route: "dayoff", js: ["dayoff_i18n.js", "dayoff.js"] },
    // The answers to the supervisor survey, owner only.
    surveys: { route: "surveys", js: ["surveys_i18n.js", "surveys.js"] },
    // Real estate math, owner only. The questions, then the lessons, then the screens that use both.
    remath: { route: "remath", js: ["remath_gen.js", "remath_lessons.js", "remath.js"] },
    // People, owner only. Its screen also needs the pay bundle above.
    people: { route: "people", js: ["people_i18n.js", "people.js"] },
    myday: { route: "myday", js: ["myday_i18n.js", "myday.js"] },
    route: { route: "route", js: ["route_i18n.js", "route.js"] },
    // 0.4.2: the owner preview controls, her phone only, like the Status bundle (13.14).
    preview: { route: "training", js: ["preview.js"] },
    letter: { route: "welcome", js: [] },
    messages: { route: "messages chat", js: ["messages_i18n.js", "messages_whatsapp.js", "messages_gif.js", "messages_bg.js", "messages_tag.js", "messages.js"],
      ready: function () { msgQ.splice(0).forEach(function (fn) { fn(root.CCCMsg || null); }); } },
    party: { js: [], ready: partyArrived },
    push: { js: ["push_i18n.js", "push.js"], ready: function () { pushQ.splice(0).forEach(withPush); } },
    // 0.4.1, the globe. Asked for after home has drawn, never before.
    globe: { js: ["globe.js"], ready: function () { globeQ.splice(0).forEach(withGlobe); } }
  };
  var pushQ = [];
  var globeQ = [];

  /* The Messages bundle, when it is here, to whoever asked. 0.5.0: the team wall takes photos
     through CCCMsg.preparePhoto rather than carrying a second copy of that pipeline, and asks for
     the bundle only when a photo is actually attached. Nobody is called back if it does not
     arrive, and the wall says the post failed rather than hanging. */
  function withMessages(fn) {
    if (root.CCCMsg) return fn(root.CCCMsg);
    if (state.bundle.messages === 2) return fn(null);
    msgQ.push(fn);
    if (!state.bundle.messages) loadBundle("messages");
  }
  var msgQ = [];

  /* The globe, when it is here, to everybody who asked. Nobody is called back if the file does not
     arrive: every screen that uses a globe works without one. */
  function withGlobe(fn) {
    if (root.CCCGlobe) fn(root.CCCGlobe);
    else if (state.bundle.globe !== 2) {
      globeQ.push(fn);
      if (!state.bundle.globe) loadBundle("globe");
    }
  }

  /* Where app.js was served from, so a bundle is found whatever page the app runs on. */
  var HERE = ((doc.currentScript && doc.currentScript.src) || "").replace(/[^/]*$/, "");

  function loadBundle(name, quiet) {
    var b = BUNDLES[name];
    state.bundle[name] = 1;
    var left = b.js.length + 1;
    function arrived() {
      if (--left > 0) return;
      state.bundle[name] = 3;
      if (b.ready) b.ready();
      /* And then the screen, if the person is standing on it. These two are NOT alternatives:
         writing them as an else if meant that giving Messages a ready() in 0.5.0, so the wall
         could borrow its photo pipeline, silently stopped the Messages screen being drawn at all.
         b.route is guarded because the party, push and globe bundles have no route. */
      if (currentRoute && b.route && b.route.indexOf(currentRoute) >= 0) {
        currentRoute = null; // draw it as a screen change, so the new heading takes the focus
        render();
      }
    }
    function missing() {
      // One fetched ahead of time that did not come is simply asked for again when it is opened.
      if (quiet && !(b.route && b.route.indexOf(currentRoute) >= 0)) { state.bundle[name] = 0; return; }
      state.bundle[name] = 2;
      render();
    }
    doc.head.appendChild(h("link", { rel: "stylesheet", href: HERE + name + ".css?v=" + APP_VERSION, on: { load: arrived, error: missing } }));
    b.js.forEach(function (file) {
      var s = h("script", { src: HERE + file + "?v=" + APP_VERSION, on: { load: arrived, error: missing } });
      s.async = false; // the strings are in place before the screens that use them run
      doc.head.appendChild(s);
    });
  }

  function bundleReady(name) {
    if (CFG.BUNDLED === true || state.bundle[name] === 3) return true;
    if (!state.bundle[name]) loadBundle(name);
    return false;
  }

  /* The two big screens people open most, fetched while they look at home, so a tap opens them at once. */
  function warmBundles() {
    if (CFG.BUNDLED === true || !isOnline()) return;
    idle(function () {
      ["statements", "wall"].forEach(function (key) {
        var name = key === "wall" ? "wall" : "pay", on = state.token && state.dash && state.dash[key];
        if (on && on.enabled === true && !state.bundle[name]) loadBundle(name, true);
      });
    });
  }

  /* What that screen shows while its files are on the way, or when they did not come. */
  function bundleWait(name) {
    if (state.bundle[name] !== 2) return dataPlaceholder(false);
    return h("div", { class: "load-error" }, [
      msgBox("error", "wifiOff", t("error_network")),
      retryButton(function () { state.bundle[name] = 0; render(); })
    ]);
  }

  var SCREENS = {};

  /* ---- Sign in ---- */

  function lockRemainingMs() {
    return Math.max(0, state.lockUntil - Date.now());
  }

  function keypadLocked() {
    return state.busy || lockRemainingMs() > 0;
  }

  function setLock(untilMs) {
    state.lockUntil = untilMs || 0;
    if (untilMs) store.set(K.lock, String(untilMs));
    else store.remove(K.lock);
  }

  function lockText() {
    return t("login_locked", { time: minutesText(minutesLeft(state.lockUntil, Date.now()), state.lang) });
  }

  function startLockTimer() {
    stopLockTimer();
    lockTimer = root.setInterval(function () {
      if (lockRemainingMs() <= 0) {
        stopLockTimer();
        setLock(0);
        state.loginMsg = { kind: "info", key: "login_unlocked" };
        refreshLogin();
        return;
      }
      var p = $("lock-text");
      var text = lockText();
      if (p && p.textContent !== text) p.textContent = text;
    }, 1000);
  }

  function stopLockTimer() {
    if (lockTimer) root.clearInterval(lockTimer);
    lockTimer = null;
  }

  function unlockKeypad() {
    stopLockTimer();
    setLock(0);
    state.loginMsg = null;
    refreshLogin();
    var k = doc.querySelector("#keypad .key");
    if (k) k.focus();
  }

  function reducedMotion() {
    try {
      return root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      return false;
    }
  }

  function fillLoginMsg(box) {
    var m = state.loginMsg;
    var sig = m ? m.kind + "|" + (m.key || "") + "|" + state.lang : "";
    if (box.getAttribute("data-sig") === sig) return;
    box.setAttribute("data-sig", sig);
    while (box.firstChild) box.removeChild(box.firstChild);
    if (!m) return;
    if (m.kind === "busy") {
      append(box, h("p", { class: "msg-quiet" }, [h("span", { class: "spinner", "aria-hidden": "true" }), t("login_checking")]));
    } else if (m.kind === "wait") {
      // Try again: the office may have ended the pause early, and a LOCKED answer is never counted.
      append(box, h("div", { class: "msg-box msg-wait" }, [icon("clock"), h("div", null, [
        h("p", { id: "lock-text", text: lockText() }),
        h("button", { type: "button", class: "link-btn", on: { click: unlockKeypad } }, t("try_again"))
      ])]));
    } else if (m.kind === "error") {
      append(box, msgBox("error", "alert", t(m.key)));
    } else if (m.kind === "network") {
      var retry = h("div", { class: "msg-actions" }, h("button", {
        type: "button",
        class: "btn btn-secondary",
        on: { click: function () { submitPin(m.retryPick || null); } }
      }, [icon("refresh"), t("try_again")]));
      append(box, h("div", { class: "msg-box msg-error" }, [icon(m.key === "error_network" ? "wifiOff" : "alert"), h("div", null, [h("p", { text: t(m.key) })])]));
      append(box, retry);
    } else {
      append(box, msgBox("info", "info", t(m.key)));
    }
  }

  /* Update the sign in screen in place so focus stays where it is. */
  function refreshLogin() {
    if (currentRoute === "choose" || currentRoute === "verify") {
      render();
      return;
    }
    if (currentRoute !== "login") return;
    var dots = $("pin-dots");
    if (dots) {
      for (var i = 0; i < dots.children.length; i++) {
        dots.children[i].classList.toggle("filled", i < state.pin.length);
      }
    }
    var prog = $("pin-progress");
    if (prog) {
      var ptext = t("login_progress", { n: state.pin.length });
      if (prog.textContent !== ptext) prog.textContent = ptext;
    }
    var box = $("login-msg");
    if (box) fillLoginMsg(box);
    var keys = doc.querySelectorAll("#keypad .key");
    var locked = keypadLocked();
    for (var k = 0; k < keys.length; k++) keys[k].disabled = locked;
  }

  function pressDigit(d) {
    if (keypadLocked() || state.pin.length >= 4) return;
    if (state.loginMsg && state.loginMsg.kind !== "wait") state.loginMsg = null;
    state.pin += d;
    refreshLogin();
    if (state.pin.length === 4) submitPin(null);
  }

  function pressDelete() {
    if (state.busy || !state.pin.length) return;
    if (state.loginMsg && state.loginMsg.kind !== "wait") state.loginMsg = null;
    state.pin = state.pin.slice(0, -1);
    refreshLogin();
  }

  function flashKey(name) {
    var el = doc.querySelector('#keypad [data-key="' + name + '"]');
    if (!el) return;
    el.classList.add("pressed");
    root.setTimeout(function () { el.classList.remove("pressed"); }, 130);
  }

  function shakeAndClear() {
    state.busy = true;
    refreshLogin();
    var dots = $("pin-dots");
    if (dots) {
      dots.classList.remove("shake");
      void dots.offsetWidth; // restart the animation
      dots.classList.add("shake");
    }
    root.setTimeout(function () {
      if (dots) dots.classList.remove("shake");
      state.busy = false;
      state.pin = "";
      refreshLogin();
    }, reducedMotion() ? 150 : 480);
  }

  function submitPin(pickId) {
    var pin = pickId ? state.choicePin : state.pin;
    if (state.busy || !/^[0-9]{4}$/.test(pin || "")) return;
    if (!pickId && lockRemainingMs() > 0) return;
    state.busy = true;
    state.loginMsg = { kind: "busy" };
    refreshLogin();
    var payload = { pin: pin, device_id: state.deviceId };
    if (pickId) payload.pick_id = pickId;

    api("login", payload).then(function (res) {
      state.busy = false;
      if (res.ok && res.status === "signed_in" && res.token) {
        state.pin = "";
        state.choices = null;
        state.choicePin = null;
        state.verifyFor = null;
        state.loginMsg = null;
        setLock(0);
        store.remove(K.dash);
        state.dash = null;
        saveSession(res);
        adoptLang();
        go("home", true);
        refreshDashboard();
        return;
      }
      if (res.ok && res.status === "choose" && Array.isArray(res.choices) && res.choices.length) {
        state.choices = res.choices;
        state.choicePin = pin;
        state.pin = "";
        state.loginMsg = null;
        go("choose");
        return;
      }
      if (res.ok && res.status === "verify") {
        // The second step at sign in (0.5.4): a new phone. Keep the pin and pick to send with the code.
        state.verifyFor = { pin: pin, pick_id: pickId || null };
        state.code = "";
        state.pin = "";
        state.loginMsg = null;
        go("verify");
        return;
      }
      var code = res.ok ? "SERVER" : errCode(res);
      if (code === "LOCKED") {
        var secs = Number(res.error && res.error.retry_after_s) || 900;
        setLock(Date.now() + secs * 1000);
        state.pin = "";
        state.choices = null;
        state.choicePin = null;
        state.loginMsg = { kind: "wait" };
        if (pickId) go("login", true);
        else refreshLogin();
        startLockTimer();
        return;
      }
      if (code === "NO_MATCH" || code === "BAD_PIN_FORMAT") {
        state.loginMsg = { kind: "error", key: "login_no_match" };
        if (pickId) {
          state.choices = null;
          state.choicePin = null;
          state.pin = "";
          go("login", true);
          return;
        }
        shakeAndClear();
        return;
      }
      if (code === "BAD_CODE") {
        // The second step at sign in (0.5.4): a wrong code. Stay on the verify screen.
        state.loginMsg = { kind: "error", key: "verify_bad_code" };
        state.code = "";
        if (currentRoute === "verify") refreshLogin(); else go("verify", true);
        return;
      }
      state.loginMsg = { kind: "network", key: errorKeyFor(code), retryPick: pickId || null };
      refreshLogin();
    });
  }

  SCREENS.login = function () {
    if (state.loginMsg && state.loginMsg.kind === "wait" && lockRemainingMs() <= 0) {
      setLock(0);
      state.loginMsg = null;
    }
    var fallback = h("span", { class: "logo-fallback", text: "Cristal Clear Cleaning" });
    var plate = h("div", { class: "logo-plate" }, imgWithFallback("img/logo.png", t("logo_alt"), null, fallback));

    var dots = h("div", { class: "pin-dots", id: "pin-dots", "aria-hidden": "true" });
    for (var i = 0; i < 4; i++) {
      dots.appendChild(h("span", { class: "dot" + (i < state.pin.length ? " filled" : "") }, gemSvg()));
    }

    var box = h("div", { class: "login-msg", id: "login-msg", role: "status", "aria-live": "polite" });
    fillLoginMsg(box);

    var locked = keypadLocked();
    var keypad = h("div", { class: "keypad", id: "keypad", role: "group", "aria-labelledby": "login-instr" });
    ["1", "2", "3", "4", "5", "6", "7", "8", "9"].forEach(function (d) {
      keypad.appendChild(digitKey(d, locked));
    });
    keypad.appendChild(h("span", { class: "key key-blank", "aria-hidden": "true" }));
    keypad.appendChild(digitKey("0", locked));
    keypad.appendChild(h("button", {
      type: "button",
      class: "key key-del",
      "data-key": "del",
      "aria-label": t("key_delete"),
      disabled: locked,
      on: { click: pressDelete }
    }, icon("backspace")));

    if (state.loginMsg && state.loginMsg.kind === "wait" && lockRemainingMs() > 0 && !lockTimer) startLockTimer();

    return h("section", { class: "login", "aria-labelledby": "login-title" }, [
      plate,
      h("h1", { id: "login-title", class: "login-title", text: t("login_title") }),
      h("p", { id: "login-instr", class: "login-instruction", text: t("login_instruction") }),
      dots,
      h("p", { id: "pin-progress", class: "sr-only", "aria-live": "polite", text: t("login_progress", { n: state.pin.length }) }),
      box,
      keypad,
      h("p", { class: "login-help", text: t("login_help") }),
      h("p", { class: "tagline", text: t("tagline") })
    ]);
  };

  function digitKey(d, locked) {
    return h("button", {
      type: "button",
      class: "key",
      "data-key": d,
      disabled: locked,
      text: d,
      on: { click: function () { pressDigit(d); } }
    });
  }

  function submitCode() {
    // The second step at sign in (0.5.4): send the pin, the pick and the code the person typed.
    var v = state.verifyFor;
    if (state.busy || !v) return;
    var code = (state.code || "").trim();
    if (!code) { state.loginMsg = { kind: "error", key: "verify_no_code" }; refreshLogin(); return; }
    var payload = { pin: v.pin, device_id: state.deviceId, code: code };
    if (v.pick_id) payload.pick_id = v.pick_id;
    state.busy = true;
    state.loginMsg = { kind: "busy" };
    refreshLogin();
    api("login", payload).then(function (res) {
      state.busy = false;
      if (res.ok && res.status === "signed_in" && res.token) {
        state.verifyFor = null;
        state.code = "";
        state.choices = null;
        state.choicePin = null;
        state.loginMsg = null;
        setLock(0);
        store.remove(K.dash);
        state.dash = null;
        saveSession(res);
        adoptLang();
        go("home", true);
        refreshDashboard();
        return;
      }
      var code2 = res.ok ? "SERVER" : errCode(res);
      if (code2 === "BAD_CODE") {
        state.loginMsg = { kind: "error", key: "verify_bad_code" };
        state.code = "";
        refreshLogin();
        return;
      }
      if (code2 === "LOCKED") {
        var secs = Number(res.error && res.error.retry_after_s) || 900;
        setLock(Date.now() + secs * 1000);
        state.verifyFor = null;
        state.code = "";
        state.loginMsg = { kind: "wait" };
        go("login", true);
        startLockTimer();
        return;
      }
      if (code2 === "NO_MATCH" || code2 === "BAD_PIN_FORMAT") {
        state.verifyFor = null;
        state.code = "";
        state.loginMsg = { kind: "error", key: "login_no_match" };
        go("login", true);
        return;
      }
      state.loginMsg = { kind: "network", key: errorKeyFor(code2) };
      refreshLogin();
    });
  }

  SCREENS.verify = function () {
    var box = h("div", { class: "login-msg", id: "login-msg", role: "status", "aria-live": "polite" });
    fillLoginMsg(box);
    var input = h("input", {
      type: "text", inputmode: "numeric", autocomplete: "one-time-code",
      class: "code-input", id: "code-input", value: state.code || "",
      placeholder: t("verify_placeholder"), "aria-label": t("verify_placeholder"),
      disabled: state.busy,
      on: {
        input: function (e) { state.code = e.target.value; },
        keydown: function (e) { if (e.key === "Enter") { e.preventDefault(); submitCode(); } }
      }
    });
    return h("section", { class: "verify" }, [
      h("div", { class: "page-head" }, [
        backButton("login"),
        h("h1", { text: t("verify_title") }),
        h("p", { class: "page-sub", text: t("verify_sub") })
      ]),
      input,
      h("button", {
        type: "button", class: "btn btn-primary", disabled: state.busy,
        on: { click: function () { submitCode(); } }
      }, t("verify_submit")),
      box
    ]);
  };

  SCREENS.choose = function () {
    var list = h("ul", { class: "choice-list" });
    (state.choices || []).forEach(function (c) {
      var label = String((c && c.label) || "");
      list.appendChild(h("li", null, h("button", {
        type: "button",
        class: "person-btn",
        disabled: state.busy,
        on: { click: function () { submitPin(String(c.pick_id)); } }
      }, [
        h("span", { class: "avatar", "aria-hidden": "true", text: initialOf(label) }),
        h("span", { class: "grow", text: label }),
        icon("chevronRight")
      ])));
    });
    var box = h("div", { class: "login-msg", id: "login-msg", role: "status", "aria-live": "polite" });
    fillLoginMsg(box);
    return h("section", { class: "choose" }, [
      h("div", { class: "page-head" }, [
        backButton("login"),
        h("h1", { text: t("choose_title") }),
        h("p", { class: "page-sub", text: t("choose_sub") })
      ]),
      list,
      box
    ]);
  };

  /* ---- Home ---- */

  function todayLocal() {
    return todayFor(state.dash, new Date());
  }

  function navClick(route) {
    return function (e) {
      e.preventDefault();
      go(route);
    };
  }

  function chip(cls, text) {
    return h("span", { class: "chip " + cls, text: text });
  }

  function noteFor(period) {
    var en = typeof period.note_en === "string" ? period.note_en.trim() : "";
    var es = typeof period.note_es === "string" ? period.note_es.trim() : "";
    return state.lang === "es" ? es || en : en || es;
  }

  function retryButton(onClick) {
    return h("button", {
      type: "button",
      class: "btn btn-primary",
      on: {
        click: onClick || function () {
          state.loadError = null;
          render();
          refreshDashboard();
        }
      }
    }, [icon("refresh"), t("try_again")]);
  }

  /* Shown while there is no saved dashboard yet. */
  function dataPlaceholder(skeleton) {
    if (state.loadError) {
      var code = state.loadError;
      return h("div", { class: "load-error" }, [
        msgBox("error", code === "NETWORK" ? "wifiOff" : "alert", t(errorKeyFor(code))),
        retryButton()
      ]);
    }
    if (skeleton) {
      return h("div", { role: "status" }, [
        h("span", { class: "sr-only", text: t("home_loading") }),
        h("div", { class: "skeleton skeleton-hero", "aria-hidden": "true" }),
        h("div", { class: "skeleton skeleton-tile", "aria-hidden": "true" }),
        h("div", { class: "skeleton skeleton-tile", "aria-hidden": "true" }),
        h("div", { class: "skeleton skeleton-tile", "aria-hidden": "true" }),
        h("div", { class: "skeleton skeleton-tile", "aria-hidden": "true" }),
        h("div", { class: "skeleton skeleton-tile", "aria-hidden": "true" })
      ]);
    }
    return h("div", { class: "boot", role: "status" }, [
      h("span", { class: "spinner spinner-lg", "aria-hidden": "true" }),
      h("span", { class: "sr-only", text: t("home_loading") })
    ]);
  }

  function heroCard(dash) {
    var today = todayLocal();
    var next = nextPayday(dash.pay && dash.pay.periods, today);
    var card = h("section", { class: "hero", "aria-labelledby": "hero-label" }, [
      h("h2", { class: "hero-label", id: "hero-label", text: t("next_payday") })
    ]);
    if (!next) {
      append(card, h("p", { class: "hero-empty", text: t("no_payday") }));
      return card;
    }
    var pending = isPending(next);
    var cd = countdown(next.payday, today, state.lang, pending);
    if (pending) {
      append(card, h("p", { class: "hero-date", text: t("to_be_confirmed") }));
    } else {
      append(card, [
        h("p", { class: "hero-date", text: noWrapDate(I.capFirst(I.formatLong(next.payday, state.lang))) }),
        h("p", { class: "hero-count" + (cd.kind === "today" || cd.kind === "tomorrow" ? " is-soon" : "") }, [icon("clock"), cd.text])
      ]);
    }
    append(card, h("p", {
      class: "hero-work",
      text: t("for_work", { range: I.formatRange(next.period_start, next.period_end, state.lang) })
    }));
    var note = noteFor(next);
    if (note) append(card, h("p", { class: "hero-note", text: note }));
    return card;
  }

  /* An unread count: "3" or "9+" on screen, "3 new" to a screen reader. Nothing for 0. */
  function newBadge(n) {
    n = Math.floor(Number(n)) || 0;
    return n < 1 ? null : [h("span", { class: "badge", "aria-hidden": "true", text: n > 9 ? "9+" : String(n) }),
      h("span", { class: "sr-only", text: t(n > 9 ? "msg_new_many" : n > 1 ? "msg_new_n" : "msg_new_one", { n: n }) })];
  }

  function tile(o) {
    var titleKids = [o.title];
    if (o.external) titleKids.push(h("span", { class: "sr-only", text: " " + t("opens_new_tab") }));
    if (o.badge) titleKids = titleKids.concat(" ", typeof o.badge === "string" ? h("span", { class: "badge", text: o.badge }) : o.badge);
    var kids = [
      h("span", { class: "tile-icon " + o.tone }, icon(o.icon)),
      h("span", { class: "tile-body" }, [
        h("span", { class: "tile-title" }, titleKids),
        h("span", { class: "tile-sub", text: o.sub })
      ]),
      h("span", { class: "tile-end" }, icon(o.external ? "external" : "chevronRight"))
    ];
    if (o.external) return externalLink(o.href, "tile", kids);
    return h("a", { class: "tile", href: "#/" + o.route, on: { click: navClick(o.route) } }, kids);
  }

  function tiles(dash) {
    var links = dash.links || {};
    var dayOff = safeUrl(links.day_off_url);
    var survey = safeUrl(links.survey_url);
    var msg = dash.messages;
    return h("nav", { class: "tiles", "aria-label": t("app_name") }, [
      // POP-168: first, and only while the backend says this cleaner is not in a division yet.
      divOn("pick") ? tile({ route: "division", icon: "team", tone: "ti-peach", title: t("tile_pick_title"), sub: t("tile_pick_sub") }) : null,
      // Messages (0.3.6): only when the backend says this person has it. First since
      // December 28, 2026: Cristy asked for it at the top, with the other screens the team opens every day.
      msg && msg.enabled === true ? tile({ route: "messages", icon: "chat", tone: "ti-lblue", title: t("tile_msg_title"),
        sub: t(msg.role === "cleaner" ? "tile_msg_sub" : "tile_msg_sub_staff"), badge: newBadge(msg.badge) }) : null,
      // My Day (Cristy, December 27, 2026): the reason to open the app every day.
      myDayOn() ? tile({ route: "myday", icon: "calendar", tone: "ti-blue", title: t("tile_md_title"), sub: t("tile_md_sub") }) : null,
      // My Route (Cristy, December 28, 2026): the day as one trip, with addresses, distances and a map.
      routeOn() ? tile({ route: "route", icon: "pin", tone: "ti-peach", title: t("tile_rt_title"), sub: t("tile_rt_sub") }) : null,
      // POP-175: first for a supervisor, and never there for a cleaner or a client.
      inspOn() ? tile({ route: "inspections", icon: "survey", tone: "ti-navy", title: t("tile_insp_title"), sub: t("tile_insp_sub") }) : null,
      // Payment Statements (0.5.4, payroll phase 1): only when the backend says this person has
      // it. The switch starts off. Behind the tile is the pay passcode, and in phase 1 no pay data.
      dash.statements && dash.statements.enabled === true ? tile({ route: "pay", icon: "lock", tone: "ti-navy",
        title: t("tile_pay_title"), sub: t("tile_pay_sub") }) : null,
      // The team wall (0.5.0): only when the backend says this person has it, the same rule as
      // Messages above. The switch starts off, so until it is turned on nobody sees this tile.
      dash.wall && dash.wall.enabled === true ? tile({ route: "wall", icon: "wall", tone: "ti-peach",
        title: t("tile_wall_title"), sub: t("tile_wall_sub") }) : null,
      // In the app when the backend opens it (the supervisor answers there), otherwise the old form.
      dayOffOn() ? tile({ route: "dayoff", icon: "dayOff", tone: "ti-peach", title: t("tile_dayoff_title"), sub: t("tile_dayoff_sub"), badge: newBadge(dash.day_off.pending) })
        : dayOff ? tile({ external: true, href: dayOff, icon: "dayOff", tone: "ti-peach", title: t("tile_dayoff_title"), sub: t("tile_dayoff_sub") }) : null,
      survey ? tile({ external: true, href: survey, icon: "survey", tone: "ti-lblue", title: t("tile_survey_title"), sub: t("tile_survey_sub") }) : null,
      tile({ route: "calendar", icon: "calendar", tone: "ti-navy", title: t("tile_calendar_title"), sub: t("tile_calendar_sub") }),
      tile({ route: "request", icon: "message", tone: "ti-blue", title: t("tile_change_title"), sub: t("tile_change_sub") }),
      tile({ route: "training", icon: "cap", tone: "ti-peach", title: t("tile_training_title"), sub: t("tile_training_sub"),
        badge: state.edu && state.edu.new_count > 0 ? t("edu_new") : null }),
      // Core values (0.4.5). Everybody sees it, it asks the backend nothing, and it is the one
      // tile that is not a task: Cristy asked for the values to be in the app where the team can
      // find them, rather than only on the office wall and in the welcome handout.
      tile({ route: "values", icon: "gem", tone: "ti-navy", title: t("tile_values_title"), sub: t("tile_values_sub") }),
      // Cleaning kit (0.5.4-6). Everybody sees it, and like Core values it asks the backend nothing.
      tile({ route: "supplies", icon: "briefcase", tone: "ti-lblue", title: t("tile_supplies_title"), sub: t("tile_supplies_sub") }),
      // Where we work (0.4.5). Cristy asked for a tile: "I want a tile." The globe by the
      // greeting stays, because it is part of that picture, not a button competing with this one.
      tile({ route: "states", icon: "pin", tone: "ti-lblue", title: t("tile_states_title"), sub: t("tile_states_sub") }),
      tile({ route: "regionhealth", icon: "gauge", tone: "ti-blue", title: t("tile_rh_title"), sub: t("tile_rh_sub") }),
      // W2 and 1099 (0.3.9): only the owner, and only because the backend said so.
      isOwner() ? tile({ route: "status", icon: "briefcase", tone: "ti-navy", title: t("tile_status_title"),
        sub: t("tile_status_sub") }) : null,
      // Surveys (Cristy, December 27, 2026): the answers, for the owner alone.
      isOwner() ? tile({ route: "surveys", icon: "survey", tone: "ti-lblue", title: t("tile_sv_title"), sub: t("tile_sv_sub") }) : null,
      // Real estate math (Cristy, December 31, 2026): her own study page, for the owner alone.
      isOwner() ? tile({ route: "remath", icon: "percent", tone: "ti-peach", title: t("tile_rm_title"), sub: t("tile_rm_sub") }) : null,
      // People (Cristy, December 31, 2026): hers alone, like the tiles above.
      isOwner() ? tile({ route: "people", icon: "team", tone: "ti-blue", title: t("tile_pp_title"), sub: t("tile_pp_sub") }) : null,
      // Daily Reads: only the owner, and only because the backend said so.
      readsOn() ? tile({ route: "reads", icon: "book", tone: "ti-peach", title: t("tile_reads_title"),
        sub: t("tile_reads_sub") }) : null,
      // Choose your division: the office and the owner only.
      divOn("review") ? tile({ route: "divisions", icon: "team", tone: "ti-lblue", title: t("tile_div_title"),
        sub: t("tile_div_sub") }) : null,
      // The client view: the office and the owner only.
      clientsOn() ? tile({ route: "clients", icon: "briefcase", tone: "ti-blue", title: t("tile_clients_title"),
        sub: t("tile_clients_sub") }) : null
    ]);
  }

  /* dashboard.worker_status.owner (0.3.9). Always present, like dashboard.messages, so an absent
     key never has to be told apart from false. It says only "you are the owner". */
  function isOwner() {
    var w = state.dash && state.dash.worker_status;
    return !!(w && w.owner === true);
  }

  /* dashboard.division.pick or .review (docs/API.md 21.1). Absent or anything else is false. */
  function divOn(k) {
    var d = state.dash && state.dash.division;
    return !!(d && d[k] === true);
  }
  /* Client accounts carry person.client; dashboard.clients.enabled is there for the office and owner only. */
  function isClient() { return !!(state.person && state.person.client === true); }
  function clientsOn() {
    var c = state.dash && state.dash.clients;
    return !!(c && c.enabled === true);
  }
  /* dashboard.inspections is there for a supervisor, the office and the owner only. */
  function inspOn() {
    var i = state.dash && state.dash.inspections;
    return !!(i && i.enabled === true);
  }
  /* dashboard.day_off is there only while the backend opens day off requests in the app for this person. */
  function dayOffOn() {
    var d = state.dash && state.dash.day_off;
    return !!(d && d.enabled === true);
  }
  /* dashboard.my_day is there only for a person the backend opened My Day for. */
  function myDayOn() {
    var m = state.dash && state.dash.my_day;
    return !!(m && m.enabled === true);
  }
  /* dashboard.my_route, the same way. */
  function routeOn() {
    var m = state.dash && state.dash.my_route;
    return !!(m && m.enabled === true);
  }
  var divLater = false; // "Not now" on the picker, for this visit only

  /* dashboard.daily_reads.enabled: true for the owner only. Absent or anything else is false. */
  function readsOn() {
    var r = state.dash && state.dash.daily_reads;
    return !!(r && r.enabled === true);
  }

  function requestItem(r, compact) {
    var st = statusInfo(r.status);
    var date = formatIsoDate(r.created_at, state.lang);
    var meta = [];
    if (r.request_id) meta.push(t("request_number", { id: String(r.request_id) }));
    if (date) meta.push(t("sent_on", { date: date }));
    var hid = r.reply_hidden === true;
    var reply = hid ? t("req_reply_hidden") : typeof r.reply === "string" ? r.reply.trim() : "";
    // 0.4.0: details is empty on a Where we work row, because the office's sentence is English only.
    var stateLine = STATE_RE.test(r.state) ? t("req_state_line", { state: t("state_" + String(r.state).toLowerCase()) }) : "";
    return h("li", { class: "req" }, [
      h("div", { class: "req-top" }, [
        h("div", null, [
          h("h3", { class: "req-cat", text: t(categoryKey(r.category)) }),
          meta.length ? h("p", { class: "req-meta", text: meta.join(" · ") }) : null
        ]),
        chip(st.cls, t(st.key))
      ]),
      stateLine ? h("p", { class: "req-details", text: stateLine }) : null,
      r.details_hidden ? h("p", { class: "req-details req-hidden", text: t("req_details_hidden") })
        : r.details ? h("p", { class: "req-details" + (compact ? " clamp" : ""), text: String(r.details) }) : null,
      reply ? h("div", { class: "req-reply" }, [
        h("p", { class: "req-reply-label" }, [icon("reply"), t("office_reply")]),
        h("p", { class: "req-reply-text" + (hid ? " req-hidden" : compact ? " req-details clamp" : ""), text: reply })
      ]) : null
    ]);
  }

  function requestList(reqs, compact) {
    var ul = h("ul", { class: "req-list" });
    reqs.forEach(function (r) {
      if (r && typeof r === "object") ul.appendChild(requestItem(r, compact));
    });
    return ul;
  }

  function dashRequests() {
    return state.dash && Array.isArray(state.dash.requests) ? state.dash.requests : [];
  }

  function requestsSection() {
    var reqs = dashRequests();
    return h("section", { "aria-labelledby": "req-head" }, [
      h("div", { class: "section-head" }, [
        h("h2", { id: "req-head", text: t("my_requests") }),
        reqs.length ? h("a", { class: "link-btn", href: "#/requests", on: { click: navClick("requests") } }, t("see_all")) : null
      ]),
      reqs.length ? requestList(reqs.slice(0, 3), true) : h("p", { class: "empty", text: t("no_requests") })
    ]);
  }

  function footer() {
    var support = state.dash && state.dash.support;
    var supportText = support && typeof support[state.lang] === "string" && support[state.lang].trim()
      ? support[state.lang].trim()
      : t("support_default");
    return h("footer", { class: "footer" }, [
      h("p", { class: "footer-support", text: supportText }),
      h("p", { class: "footer-signout" }, [
        h("span", { text: t("not_you") }),
        h("button", { type: "button", class: "link-btn", on: { click: function () { signOut("signed_out"); } } }, t("sign_out"))
      ]),
      h("p", { class: "tagline", text: t("tagline") }),
      h("p", { class: "version", text: t("version", { v: APP_VERSION }) })
    ]);
  }

  function isStandalone() {
    try {
      if (root.matchMedia("(display-mode: standalone)").matches) return true;
    } catch (e) { /* ignore */ }
    return root.navigator.standalone === true;
  }

  function isIOS() {
    var nav = root.navigator;
    return /iPhone|iPad|iPod/.test(nav.userAgent || "") || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  }

  function isPhone() {
    return isIOS() || /Android|Mobi/i.test(root.navigator.userAgent || "");
  }

  /* 0.3.7: the Push bundle draws the add to home screen card and the notice card here; fetched only when one may show. */
  function pushSlot() {
    var m = state.dash.messages || {};
    if (!(m.enabled && m.push) && (store.get(K.a2hs) === "1" || isStandalone() || !isPhone() || !(isIOS() || state.installPrompt))) return null;
    var slot = h("div");
    withPush(function (X) { append(slot, X.homeCard()); });
    return slot;
  }

  function pushOn() {
    var k = state.person && store.getJSON("ccc.push:" + state.person.id);
    return !!(k && k.token && !k.off);
  }

  /* 0.3.7: a phone that turned notices off or signed out with no signal left a token behind. The Push
     bundle tries push_unregister again on every check until the backend confirms it (docs/API.md 15.3). */
  function pushPending() {
    var v = store.getJSON("ccc.push.pending");
    return Array.isArray(v) && v.length > 0;
  }

  function withPush(fn) {
    if (bundleReady("push") && root.CCCPush) fn(root.CCCPush);
    else pushQ.push(fn);
  }

  /* ---- Birthdays: confetti, the celebration and the home cards ---- */

  var FX_COLORS = ["#F6A078", "#6BA9F8", "#82CAFB", "#FFC857", "#FF8FB1", "#FFFFFF", "#B7A6FF"];

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  /* Canvas confetti, the engine of the approved preview. */
  function makeFx(canvas) {
    var ctx = null;
    try { ctx = canvas.getContext("2d"); } catch (e) { ctx = null; }
    var W = 0, H = 0, parts = [], raf = 0, rainUntil = 0;
    function piece(x, y, angle, speed) {
      var shape = Math.random();
      return { x: x, y: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, g: rand(0.18, 0.32), drag: rand(0.965, 0.985),
        w: rand(6, 12), h: rand(10, 18), r: rand(0, 6.3), vr: rand(-0.3, 0.3), tilt: rand(0, 6.3), vt: rand(0.05, 0.2),
        color: FX_COLORS[(Math.random() * FX_COLORS.length) | 0], kind: shape < 0.55 ? 0 : shape < 0.8 ? 1 : 2, life: 0, max: rand(160, 260) };
    }
    function draw(p, alpha) {
      var sy = Math.abs(Math.cos(p.tilt));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.color;
      if (p.kind === 1 && ctx.ellipse) {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.w / 2, p.w / 2 * sy + 0.5, 0, 0, 6.2832);
        ctx.fill();
      } else if (p.kind === 2) ctx.fillRect(-1.5, -p.h, 3, p.h * 2 * sy + 2);
      else ctx.fillRect(-p.w / 2, -p.h / 2 * sy, p.w, p.h * sy);
      ctx.restore();
    }
    function tick(now) {
      raf = 0;
      ctx.clearRect(0, 0, W, H);
      if (now < rainUntil && parts.length < 500) {
        for (var k = 0; k < 4; k++) parts.push(piece(rand(0, W), -20, Math.PI / 2 + rand(-0.4, 0.4), rand(1, 4)));
      }
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.g;
        p.x += p.vx + Math.sin(p.tilt) * 0.6;
        p.y += p.vy;
        p.r += p.vr;
        p.tilt += p.vt;
        p.life++;
        if (p.y > H + 40 || p.life > p.max + 60) parts.splice(i, 1);
        else draw(p, p.life > p.max ? Math.max(0, 1 - (p.life - p.max) / 60) : 1);
      }
      if (parts.length || now < rainUntil) raf = root.requestAnimationFrame(tick);
    }
    function run() {
      if (ctx && !raf) raf = root.requestAnimationFrame(tick);
    }
    return {
      /* True when the size changed, which also clears the canvas. */
      resize: function () {
        var w = root.innerWidth || 390, hh = root.innerHeight || 844, dpr = Math.min(root.devicePixelRatio || 1, 2);
        if (w === W && hh === H) return false;
        W = w;
        H = hh;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return true;
      },
      burst: function (x, y, n, from, to, sMin, sMax) {
        for (var i = 0; i < n; i++) parts.push(piece(x, y, rand(from, to), rand(sMin, sMax)));
        run();
      },
      rain: function (ms) {
        rainUntil = (root.performance && root.performance.now ? root.performance.now() : Date.now()) + ms;
        run();
      },
      /* Reduced motion: confetti drawn once where it landed, nothing moves. */
      field: function (n) {
        if (!ctx) return;
        for (var i = 0; i < n; i++) {
          // Around the edges and above and below the words, so every line stays easy to read.
          var p = piece(rand(0, W), rand(0, H), 0, 0);
          if (p.x > W * 0.14 && p.x < W * 0.86) p.y = Math.random() < 0.6 ? rand(0, H * (H < 700 ? 0.05 : 0.12)) : rand(H * 0.96, H);
          draw(p, 0.95);
        }
      },
      stop: function () {
        if (raf) root.cancelAnimationFrame(raf);
        raf = 0;
        parts = [];
        rainUntil = 0;
        if (ctx) ctx.clearRect(0, 0, W, H);
      },
      width: function () { return W; },
      height: function () { return H; }
    };
  }

  var BALLOON_COLORS = [["#F6A078", "#FFC4A6"], ["#6BA9F8", "#A9CDFB"], ["#FFC857", "#FFE3A1"], ["#FF8FB1", "#FFC2D4"], ["#82CAFB", "#C2E6FD"], ["#B7A6FF", "#DCD3FF"]];
  /* Still balloons (reduced motion) wait at the edges: [left %, top %, size]. */
  var STILL_BALLOONS = [[-3, 6, 0.7], [84, 3, 0.8], [-6, 52, 0.75], [88, 58, 0.7], [6, 78, 0.85], [76, 82, 0.8]];

  function fillBalloons(box, still) {
    while (box.firstChild) box.removeChild(box.firstChild);
    var count = still ? STILL_BALLOONS.length : 9;
    for (var i = 0; i < count; i++) {
      var c = BALLOON_COLORS[i % BALLOON_COLORS.length];
      var scale = still ? STILL_BALLOONS[i][2] : rand(0.75, 1.15);
      var svg = svgEl("svg", { viewBox: "0 0 78 170", class: "balloon" + (still ? " is-still" : "") }, [
        svgEl("defs", null, [svgEl("radialGradient", { id: "ccc-balloon" + i, cx: "35%", cy: "30%", r: "70%" }, [
          svgEl("stop", { offset: 0, "stop-color": c[1] }), svgEl("stop", { offset: 1, "stop-color": c[0] })])]),
        svgEl("ellipse", { cx: 39, cy: 42, rx: 33, ry: 40, fill: "url(#ccc-balloon" + i + ")" }),
        svgEl("ellipse", { cx: 27, cy: 26, rx: 7, ry: 11, fill: "#fff", opacity: 0.45 }),
        svgEl("path", { d: "M35 82l4 7 4-7z", fill: c[0] }),
        svgEl("path", { d: "M39 89c-6 18 8 30 0 48s8 24 2 33", stroke: "#ffffffaa", "stroke-width": 1.6, fill: "none" })
      ]);
      // Styles set through the DOM are allowed by the page's security policy (style-src 'self').
      svg.style.width = 78 * scale + "px";
      svg.style.height = 170 * scale + "px";
      if (still) {
        svg.style.left = STILL_BALLOONS[i][0] + "%";
        svg.style.top = STILL_BALLOONS[i][1] + "%";
      } else {
        svg.style.left = 4 + i * (92 / 9) + rand(-3, 3) + "%";
        svg.style.animationDuration = rand(7, 10.5) + "s";
        svg.style.animationDelay = rand(0, 1.6) + "s";
      }
      box.appendChild(svg);
    }
  }

  var party = null; // the open celebration: {el, fx, timers, opener, list, sig}
  var partyTimer = null;
  var partyPop = null; // while Continue takes the celebration's history entry back: {next, timer}
  var wishFx = null;
  var wishQueue = null;
  var partyWait = null; // [list, opener] while web/party.css is on its way

  /* web/party.css came: open what waited for it, if the person is still on home. */
  function partyArrived() {
    var w = partyWait;
    partyWait = null;
    if (w && state.token && currentRoute === "home") openParty(w[0], w[1]);
  }

  /* The history entry is gone: run the navigation that waited for it (so it is not undone). */
  function finishPartyPop() {
    var p = partyPop;
    partyPop = null;
    if (!p) return;
    root.clearTimeout(p.timer);
    if (p.next) p.next();
    else welcomeNow();
  }

  function onPartyResize() {
    if (!party) return;
    // Resizing clears the canvas. Confetti that stands still is drawn again, moving confetti redraws itself.
    if (party.fx.resize() && party.el.getAttribute("data-motion") === "reduced") party.fx.field(partyPlan(true).field);
    markMoreWishes();
  }

  /* Fades the bottom of the wishes list while more wishes are below. */
  function markMoreWishes() {
    var list = party && party.el.querySelector(".party-wish-list");
    if (list) list.classList.toggle("is-more", list.scrollTop + list.clientHeight < list.scrollHeight - 2);
  }

  function findCelebration(personId) {
    var list = state.dash && Array.isArray(state.dash.celebrations) ? state.dash.celebrations : [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].person_id === personId) return list[i];
    return null;
  }

  function setInert(on) {
    [$("app"), $("offline-banner"), doc.querySelector(".topbar")].forEach(function (el) {
      if (!el) return;
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
  }

  function partyButtons(root2) {
    return Array.prototype.slice.call(root2.querySelectorAll("button, [tabindex='0']"));
  }

  /* Opens the full screen celebration for these people (or refreshes it when it is open). */
  function openParty(list, opener) {
    if (!list || !list.length) return;
    if (partyPop) {
      partyPop.next = function () { openParty(list, opener); };
      return;
    }
    if (party) {
      party.list = list;
      fillParty();
      celebrate();
      return;
    }
    // The celebration's look is its own file (the Party bundle): it opens once that is in.
    if (state.bundle.party === 2) state.bundle.party = 0;
    if (!bundleReady("party")) {
      partyWait = [list, opener];
      return;
    }
    var canvas = h("canvas", { class: "party-canvas", "aria-hidden": "true" });
    var el = h("div", { class: "party", id: "party", role: "dialog", "aria-modal": "true", "aria-labelledby": "party-title",
      "aria-describedby": "party-from", tabindex: "-1" }, [
      h("div", { class: "party-sparkles", "aria-hidden": "true" }),
      h("div", { class: "party-balloons", "aria-hidden": "true" }),
      canvas,
      h("div", { class: "party-card" })
    ]);
    party = { el: el, fx: makeFx(canvas), timers: [], opener: opener || null, list: list, sig: "" };
    // A history entry of its own, so the Android back button closes the celebration instead of the app.
    try {
      var st = root.history.state;
      if (!(st && st.party)) root.history.pushState({ cccIdx: histIdx() + 1, party: true }, "", root.location.pathname + root.location.search + root.location.hash);
    } catch (e) { /* no history here: back works as before */ }
    doc.body.appendChild(el);
    doc.documentElement.classList.add("party-open");
    setInert(true);
    root.addEventListener("resize", onPartyResize);
    party.fx.resize();
    fillParty();
    void el.offsetWidth; // let the fade in start from transparent
    el.classList.add("on");
    celebrate();
    // Focus the dialog itself: a screen reader reads its title, and Tab goes to the buttons.
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  }

  function celebrate() {
    if (!party) return;
    var plan = partyPlan(reducedMotion());
    var fx = party.fx;
    party.el.setAttribute("data-motion", plan.motion);
    party.timers.forEach(root.clearTimeout);
    party.timers = [];
    fx.stop();
    fx.resize();
    fillBalloons(party.el.querySelector(".party-balloons"), plan.balloons === "still");
    var card = party.el.querySelector(".party-card");
    card.classList.remove("pop");
    void card.offsetWidth;
    card.classList.add("pop");
    var W = fx.width(), H = fx.height(), cy = H * 0.42;
    plan.bursts.forEach(function (b) {
      party.timers.push(root.setTimeout(function () {
        if (b[1] === "corners") {
          fx.burst(0, H, b[2], -Math.PI / 2.2, -Math.PI / 6, 14, 26);
          fx.burst(W, H, b[2], -Math.PI + Math.PI / 6, -Math.PI + Math.PI / 2.2, 14, 26);
        } else if (b[0]) fx.burst(W / 2, cy - 40, b[2], 0, Math.PI * 2, 8, 20);
        else fx.burst(W / 2, cy, b[2], 0, Math.PI * 2, 6, 22);
      }, b[0]));
    });
    if (plan.rain_ms) fx.rain(plan.rain_ms);
    if (plan.field) fx.field(plan.field);
    if (plan.vibrate) {
      try { if (root.navigator.vibrate) root.navigator.vibrate(plan.vibrate); } catch (e) { /* not allowed */ }
    }
  }

  function fillParty() {
    if (!party) return;
    var list = party.list;
    var you = list.filter(function (c) { return c.is_you; })[0];
    var others = list.filter(function (c) { return !c.is_you; });
    var received = you ? receivedWishes(state.dash) : [];
    var sig = [state.lang, JSON.stringify(list), JSON.stringify(received)].join("|");
    if (sig === party.sig) return;
    party.sig = sig;
    var card = party.el.querySelector(".party-card");
    var active = doc.activeElement && card.contains(doc.activeElement) ? doc.activeElement.getAttribute("data-act") : null;
    while (card.firstChild) card.removeChild(card.firstChild);
    var from = t("party_from", { company: "{company}" }).split("{company}");
    var parts = [
      you && you.demo ? h("p", { class: "party-tag", text: t("demo_note") }) : null,
      cakeSvg("party-cake"),
      h("h2", { id: "party-title", class: "party-hb" + (you ? " is-you" : ""), text: you ? t("party_title_you", { name: you.first_name }) : t("party_title") })
    ];
    // The dialog's name says whose birthday it is: the title, then the names (or the title with the first name).
    party.el.setAttribute("aria-labelledby", you ? "party-title" : "party-title party-names");
    if (!you) {
      parts.push(h("ul", { class: "party-names" + (others.length > 2 ? " is-many" : ""), id: "party-names",
        "aria-label": joinNames(others.map(function (c) { return c.display_name; }), state.lang) }, others.map(function (c) {
        return h("li", { text: c.display_name });
      })));
    }
    parts.push(h("p", { class: "party-from", id: "party-from" }, [from[0], h("b", { text: "Cristal Clear Cleaning" }), from[1] || ""]));
    if (you) {
      // The total in the title, so a short list that scrolls never looks complete.
      var total = received.length < 100 ? received.length : Math.max(received.length, you.wish_count);
      var box = h("section", { class: "party-wishes", "aria-labelledby": "party-wishes-title" },
        h("h3", { id: "party-wishes-title", text: received.length ? t("party_wishes_title_n", { n: total }) : t("party_wishes_title") }));
      if (received.length) {
        append(box, h("ul", { class: "party-wish-list", tabindex: "0", "data-act": "wishes", "aria-labelledby": "party-wishes-title", on: { scroll: markMoreWishes } }, received.map(function (w) {
          return h("li", null, [h("span", { class: "party-wish-emoji", text: w.emoji }), h("span", { text: w.from_display })]);
        })));
      } else {
        append(box, h("p", { class: "party-empty", text: t("party_wishes_empty") }));
      }
      parts.push(box);
      if (others.length) {
        parts.push(h("p", { class: "party-also", text: t("party_also", { names: joinNames(others.map(function (c) { return c.display_name; }), state.lang) }) }));
      }
    }
    parts.push(h("div", { class: "party-btns" }, [
      h("button", { type: "button", class: "party-btn party-again", "data-act": "again", on: { click: celebrate } }, [
        t("party_again"), h("span", { "aria-hidden": "true", text: " \uD83C\uDF89" })]),
      h("button", { type: "button", class: "party-btn party-go", "data-act": "close", on: { click: function () { closeParty(true); } } }, t("party_continue"))
    ]));
    append(card, parts);
    markMoreWishes();
    var again = active && card.querySelector('[data-act="' + active + '"]');
    if (again) again.focus();
  }

  /* byPerson: Continue or Escape, which also take back the celebration's history entry. */
  function closeParty(byPerson) {
    if (partyTimer) root.clearTimeout(partyTimer);
    partyTimer = null;
    if (!party) return;
    var p = party;
    party = null;
    p.timers.forEach(root.clearTimeout);
    p.fx.stop();
    root.removeEventListener("resize", onPartyResize);
    if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
    doc.documentElement.classList.remove("party-open");
    setInert(false);
    if (byPerson && root.history.state && root.history.state.party) {
      // Navigation waits for the entry to go (finishPartyPop), so a quick tap is not undone by it.
      partyPop = { next: null, timer: root.setTimeout(finishPartyPop, 600) };
      try { root.history.back(); } catch (e) { finishPartyPop(); }
    }
    // Back where the person was: the button that opened it, else the birthday card, else the page title.
    var target = p.opener && doc.body.contains(p.opener) ? p.opener : doc.querySelector(".bday-cake") || doc.querySelector("#app h1");
    if (target) {
      if (target.tagName === "H1") target.setAttribute("tabindex", "-1");
      try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
    }
    if (byPerson && !partyPop) welcomeNow();
  }

  /* Keyboard inside the celebration: Escape closes it, Tab stays inside it. */
  function partyKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeParty(true);
    } else if (e.key === "Tab") {
      var items = partyButtons(party.el);
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      var inside = party.el.contains(doc.activeElement) && doc.activeElement !== party.el;
      if (e.shiftKey && (doc.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (doc.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  /* Forgets which celebrations were shown: every one (keepDay null), or those of other days than keepDay.
     Collect first, remove after. Removing while walking by index skips keys, because a browser may
     move another key into the slot a removal just vacated (0.4.6, README). Never walk and remove. */
  function forgetParties(keepDay) {
    var old = function (k) { return k && k.indexOf(K.party) === 0 && !(keepDay && k.indexOf(K.party + keepDay + ":") === 0); };
    Object.keys(memStore).forEach(function (k) { if (old(k)) delete memStore[k]; });
    try {
      var ls = root.localStorage, doomed = [], i;
      for (i = 0; i < ls.length; i++) {
        if (old(ls.key(i))) doomed.push(ls.key(i));
      }
      for (i = 0; i < doomed.length; i++) ls.removeItem(doomed[i]);
    } catch (e) { /* storage blocked */ }
  }

  /* Remembers that this set of celebrations was shown today. Other sets of today stay remembered. */
  function rememberParty(key, today) {
    forgetParties(today);
    store.set(key, "1");
  }

  /* Shows the celebration by itself once a day on this phone, when home has birthdays. */
  function autoParty() {
    if (party || partyTimer || currentRoute !== "home" || !state.token) return;
    var list = todaysCelebrations(state.dash, new Date());
    if (!list.length || store.get(partyKey(state.dash.pay.server_today, list)) === "1") return;
    partyTimer = root.setTimeout(function () {
      partyTimer = null;
      var now = todaysCelebrations(state.dash, new Date());
      if (party || currentRoute !== "home" || !state.token || !now.length) return;
      var key = partyKey(state.dash.pay.server_today, now);
      if (store.get(key) === "1") return;
      rememberParty(key, state.dash.pay.server_today);
      openParty(now, null);
    }, 350);
  }

  /* A small burst of confetti from a wish button. */
  function miniBurst(btn) {
    if (reducedMotion() || !btn) return;
    var canvas = doc.querySelector(".fx-canvas");
    if (!canvas) {
      canvas = h("canvas", { class: "fx-canvas", "aria-hidden": "true" });
      doc.body.appendChild(canvas);
      wishFx = makeFx(canvas);
    }
    canvas.setAttribute("data-bursts", String(Number(canvas.getAttribute("data-bursts") || 0) + 1));
    wishFx.resize();
    var r = btn.getBoundingClientRect();
    wishFx.burst(r.left + r.width / 2, r.top + r.height / 2, 36, -Math.PI * 0.95, -Math.PI * 0.05, 3, 9);
  }

  function cardFor(personId) {
    var cards = doc.querySelectorAll(".bday");
    for (var i = 0; i < cards.length; i++) if (cards[i].getAttribute("data-person") === personId) return cards[i];
    return null;
  }

  /* Updates one card in place, so the focus stays on the emoji that was tapped. */
  function updateCard(personId, msgKey) {
    var card = cardFor(personId);
    var raw = findCelebration(personId);
    if (!card || !raw) return;
    var c = todaysCelebrations({ celebrations: [raw], pay: state.dash.pay, saved_ny_day: state.dash.saved_ny_day })[0];
    if (!c) return;
    var view = wishView(c, state.wishPending[personId]);
    var btns = card.querySelectorAll(".wish-btn");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", view.my_wishes.indexOf(btns[i].getAttribute("data-emoji")) >= 0 ? "true" : "false");
    }
    var count = card.querySelector(".bday-count");
    var text = wishCountText(view.wish_count, state.lang, false);
    if (count && count.textContent !== text) count.textContent = text;
    var msg = card.querySelector(".bday-msg");
    if (msg && msgKey !== undefined) msg.textContent = msgKey ? t(msgKey) : "";
  }

  function sendWish(personId, emoji, btn) {
    var raw = findCelebration(personId);
    if (!raw || !state.token) return;
    var pending = state.wishPending[personId] || (state.wishPending[personId] = {});
    miniBurst(btn);
    if (pending[emoji] || (Array.isArray(raw.my_wishes) && raw.my_wishes.indexOf(emoji) >= 0)) return;
    pending[emoji] = true;
    updateCard(personId, "");
    var token = state.token;
    var send = function () {
      if (token !== state.token) return null; // signed out while it waited
      return api("wish", { token: token, to_person_id: personId, emoji: emoji }).then(function (res) {
        delete pending[emoji];
        if (token !== state.token) return;
        if (res && res.ok) {
          var cur = findCelebration(personId);
          if (cur) {
            var merged = mergeWish(cur, res);
            cur.wish_count = merged.wish_count;
            cur.my_wishes = merged.my_wishes;
            store.setJSON(K.dash, state.dash);
          }
          updateCard(personId);
          return;
        }
        if (isAuthError(res)) {
          signOut("signin_again");
          return;
        }
        var code = errCode(res);
        var key = code === "NETWORK" ? "wish_err_network" : code === "RATE_LIMITED" ? "wish_err_rate"
          : res && res.error && res.error.reason === "NOT_BIRTHDAY" ? "wish_err_over" : "wish_err_server";
        updateCard(personId, key);
        if (key === "wish_err_over") refreshDashboard();
      });
    };
    // One wish at a time from this phone, in the order tapped: answers come back in order, and a
    // burst of taps never asks the backend for its script lock (which sign in also uses) all at once.
    wishQueue = (wishQueue || Promise.resolve()).then(send, send);
  }

  function birthdayCard(c, all) {
    var id = "bday-" + c.person_id.replace(/[^A-Za-z0-9_]/g, "_");
    var view = wishView(c, state.wishPending[c.person_id]);
    var cake = h("button", {
      type: "button",
      class: "bday-cake",
      "aria-label": t("bday_cake", { name: c.display_name }),
      on: { click: function () { openParty(c.is_you ? all : [c], cake); } }
    }, cakeSvg());
    var kids = [cake, h("div", { class: "bday-text" }, [
      c.demo ? h("span", { class: "badge bday-demo", text: t("demo_label") }) : null,
      h("h2", { id: id, class: "bday-title", text: c.is_you ? t("bday_title_you", { name: c.first_name }) : t("bday_title", { name: c.display_name.replace(/ /g, "\u00a0") }) }),
      h("p", { class: "bday-sub", text: c.is_you ? wishCountText(c.wish_count, state.lang, true) : t("bday_sub") })
    ])];
    if (c.is_you) {
      var see = h("button", { type: "button", class: "btn btn-primary bday-see", on: { click: function () { openParty(all, see); } } }, t("bday_see"));
      kids.push(h("div", { class: "bday-foot" }, [c.demo ? h("p", { class: "bday-note", text: t("demo_note") }) : null, see]));
    } else {
      kids.push(h("div", { class: "wish-row", role: "group", "aria-labelledby": id }, WISH_EMOJIS.map(function (e) {
        var btn = h("button", {
          type: "button",
          class: "wish-btn",
          "data-emoji": e,
          "aria-pressed": view.my_wishes.indexOf(e) >= 0 ? "true" : "false",
          "aria-label": t("wish_send", { emoji: e }),
          on: { click: function () { sendWish(c.person_id, e, btn); } }
        }, [h("span", { class: "wish-emoji", "aria-hidden": "true", text: e }), h("span", { class: "wish-check", "aria-hidden": "true" }, icon("check"))]);
        return btn;
      })));
      kids.push(h("p", { class: "bday-count", text: wishCountText(view.wish_count, state.lang, false) }));
      kids.push(h("p", { class: "bday-msg", role: "status", "aria-live": "polite" }));
    }
    return h("section", { class: "bday" + (c.is_you ? " is-you" : ""), "data-person": c.person_id, "aria-labelledby": id }, kids);
  }

  function birthdayCards(dash) {
    var list = todaysCelebrations(dash, new Date());
    if (!list.length) return null;
    return h("div", { class: "bdays" }, list.map(function (c) { return birthdayCard(c, list); }));
  }

  /* Upcoming birthdays this month banner, top of home (Cristy, December 17, 2026). Hidden when empty or stale. */
  function bdayMonthBanner(dash) {
    var today = dash.pay && dash.pay.server_today, list = dash.upcoming_birthdays;
    if (!Array.isArray(list) || !I.parseYMD(today) || todayFor(dash, new Date()) !== today) return null;
    var md = today.slice(5), es = state.lang === "es";
    list = list.filter(function (x) { return x && typeof x.display_name === "string" && x.display_name.trim() &&
      typeof x.month_day === "string" && x.month_day.slice(0, 2) === md.slice(0, 2) && x.month_day >= md; });
    if (!list.length) return null;
    var title = t("bday_month_title", { month: new Intl.DateTimeFormat(es ? "es-US" : "en-US", { month: "long" }).format(I.parseYMD(today)) });
    return h("section", { class: "bday-month", "aria-label": title }, [
      h("p", { class: "bday-month-title", text: "\uD83C\uDF82 " + title }),
      h("ul", { class: "bday-month-list" }, list.map(function (x) {
        var now = x.month_day === md;
        return h("li", { class: "bday-month-item" + (now ? " is-today" : ""),
          text: x.display_name.trim() + " \u00b7 " + (now ? t("bday_month_today") : I.formatShort(today.slice(0, 4) + "-" + x.month_day, state.lang)) });
      }))
    ]);
  }

  SCREENS.home = function () {
    var person = state.person || {};
    var first = typeof person.first_name === "string" ? person.first_name.trim() : "";
    var scene = stateScene(person.region), hawaii = scene === "hawaii";
    var key = hawaii ? "greet_aloha" : greetingKey(new Date().getHours());
    var greet = t(key, { name: first });
    if (!first) greet = greet.replace(/,\s*$/, "");
    var bits = t(key).split("{name}");
    var parts = [
      h("div", { class: "greeting" + (scene ? " is-scene is-" + scene : "") }, [
        // Hawaii: "Aloha," in gold, then the name. Other states: the usual greeting, with the name in gold.
        // The drawn scene behind it is only decoration, in app.css.
        hawaii ? h("h1", null, first ? [h("span", { class: "aloha", text: t("greet_aloha", { name: "" }).trim() }), " ", h("span", { class: "hi-name", text: first })]
          : [h("span", { class: "aloha", text: greet })])
          : h("h1", null, scene && first && bits.length === 2 ? [bits[0], h("span", { class: "scene-name", text: first }), bits[1]] : greet),
        person.region ? h("p", { class: "region" }, [icon("pin"), h("span", { text: String(person.region) })]) : null
      ])
    ];
    var dash = state.dash;
    var monthBanner = dash && bdayMonthBanner(dash);
    if (monthBanner) parts.unshift(monthBanner);
    if (!dash) {
      parts.push(dataPlaceholder(true));
      parts.push(footer());
      return h("div", { class: "home" }, parts);
    }
    parts.push(birthdayCards(dash));
    parts.push(heroCard(dash));
    var notice = pickText(dash.notice, state.lang);
    if (notice) {
      parts.push(h("section", { class: "notice", "aria-label": t("notice_label") }, [
        icon("megaphone"),
        h("div", null, [h("p", { class: "notice-label", text: t("notice_label") }), h("p", { class: "notice-text", text: notice })])
      ]));
    }
    parts.push(eduBanner());
    parts.push(tiles(dash));
    // A quiet link, not a sixth button: everyone can read the message from the CEO again.
    parts.push(h("a", { class: "ceo-link", href: "#/welcome", on: { click: navClick("welcome") } }, [
      h("span", { class: "ceo-thumb", "aria-hidden": "true" }, imgWithFallback(CEO_PHOTO, "", null, h("span", { text: "C" }))),
      h("span", { class: "ceo-link-text", text: t("ceo_link") }),
      icon("chevronRight")
    ]));
    // Where we work: a globe, not a seventh tile. It was a quiet text link in 0.4.0 and the owner
    // of the company could not find it.
    parts.push(globeLink());
    parts.push(requestsSection());
    parts.push(pushSlot());
    parts.push(footer());
    return h("div", { class: "home" }, parts);
  };

  /* The whole cost of the globe in the core bundle, and already the whole link: a ball drawn by
     web/app.css with the greeting, which opens Where we work on a phone that never gets
     web/globe.js or world.json. The Globe bundle is asked for afterwards, on an idle callback, and
     it names the five pins once there really are five pins to name. */
  function globeLink() {
    var host = h("span", { class: "ww-globe" });
    idle(function () {
      withGlobe(function (G) {
        if (doc.body.contains(host)) {
          try { G.home(host); } catch (e) { /* the ball and the link are untouched */ }
        }
      });
    });
    return h("a", {
      class: "ww-globe-link", href: "#/states", "aria-label": t("ww_globe_name"),
      on: { click: navClick("states") }
    }, [host, h("span", { class: "ww-globe-cap" }, [
      h("span", { class: "ceo-link-text", text: t("ww_link") }),
      icon("chevronRight")
    ])]);
  }

  /* After the browser has nothing better to do, or a beat later on one that has no idea. */
  function idle(fn) {
    if (root.requestIdleCallback) root.requestIdleCallback(fn, { timeout: 2500 });
    else root.setTimeout(fn, 900);
  }

  /* ---- The message from the CEO ---- */

  var CEO_PHOTO = "img/ceo-cristy.jpg";
  var CEO_NAME = "Cristy Bartley";
  var welcomeSeen = {}; // person id -> true once the letter opened in this app session (storage may be blocked)
  var welcomeAuto = false; // the letter on screen opened by itself

  function welcomeDue() {
    if (party || partyPop || !wantsWelcome(state.dash)) return false;
    var id = state.dash.person.id;
    return !welcomeSeen[id] && store.get(welcomeKey(id)) !== "1";
  }

  /* A letter that came due while a celebration was open opens as soon as the celebration closes. */
  function welcomeNow() {
    if (currentRoute === "home" && state.token && welcomeDue()) render();
  }

  /* Remembered as soon as it is really on screen, so a reload never shows it again. Then a burst of
     gems plays once around the photo. Nothing is remembered while web/letter.css is still on its way:
     the letter has not been seen yet, and this runs again when it is drawn. */
  function welcomeOpened(screen) {
    var photo = screen.querySelector(".ceo-photo");
    if (!photo) return;
    if (wantsWelcome(state.dash)) {
      welcomeSeen[state.dash.person.id] = true;
      store.set(welcomeKey(state.dash.person.id), "1");
    }
    if (reducedMotion()) return;
    var burst = h("span", { class: "burst", "aria-hidden": "true" });
    for (var i = 0; i < 10; i++) burst.appendChild(i % 3 === 2 ? h("i") : gemSvg());
    photo.insertBefore(burst, photo.firstChild);
  }

  /* Let's get started: home (where the birthday celebration may open), or back to where the link was. */
  function closeWelcome() {
    if (welcomeAuto) go("home", true);
    else goBack("home");
  }

  SCREENS.welcome = function () {
    // The paper, the gold and the burst are in web/letter.css, which is fetched when it opens.
    if (!bundleReady("letter")) return h("div", { class: "ceo" }, bundleWait("letter"));
    var gem = function (cls) { return h("span", { class: cls, "aria-hidden": "true" }); };
    var alt = CEO_NAME + ", " + t("ceo_role");
    var motto = t("ceo_p3").split("{motto}");
    return h("div", { class: "ceo" }, h("article", { class: "letter", "aria-labelledby": "ceo-title" }, [
      gem("corner c-tl"), gem("corner c-tr"), gem("corner c-bl"), gem("corner c-br"), gem("crest"),
      h("div", { class: "ceo-photo" }, h("div", { class: "ceo-avatar" },
        imgWithFallback(CEO_PHOTO, alt, null, h("span", { class: "ceo-initial", role: "img", "aria-label": alt, text: "C" })))),
      h("h1", { id: "ceo-title", class: "ceo-title", text: t("ceo_title") }),
      h("div", { class: "flourish", "aria-hidden": "true" }, [h("b"), h("i"), h("b")]),
      h("div", { class: "letter-body" }, [
        h("p", { class: "letter-lead", text: t("ceo_lead") }),
        h("p", { text: t("ceo_p1") }),
        h("p", { text: t("ceo_p2") }),
        h("p", null, [motto[0], h("strong", { lang: state.lang === "es" ? "en" : null, text: t("tagline") }), motto[1] || ""])
      ]),
      h("div", { class: "signoff" }, [
        h("p", { class: "signoff-with", text: t("ceo_with") }),
        h("p", { class: "signoff-name", text: CEO_NAME }),
        h("p", { class: "signoff-role", text: t("ceo_role") })
      ]),
      h("button", { type: "button", class: "btn letter-go", on: { click: closeWelcome } }, [h("span", { text: t("ceo_go") }), icon("arrowRight")]),
      gem("crest crest-b")
    ]));
  };

  /* ---- Pay calendar ---- */

  function periodRow(p, today, next) {
    var f = periodFlags(p, today);
    var isNext = !!next && next.payday === p.payday;
    var cls = "period" + (f.current ? " is-current" : "") + (f.pending ? " is-pending" : "") + (f.past ? " is-past" : "");
    var chips = [];
    if (f.current) chips.push(chip("chip-current", t("chip_this_period")));
    if (isNext) chips.push(chip("chip-next", t("next_payday")));
    if (f.pending) chips.push(chip("chip-pending", t("chip_pending")));
    if (f.past) chips.push(chip("chip-paid", t("chip_passed")));
    var note = noteFor(p);
    return h("li", { class: cls, "aria-current": f.current ? "true" : null }, [
      chips.length ? h("div", { class: "period-chips" }, chips) : null,
      h("p", { class: "period-label", text: t("cal_payday") }),
      h("p", { class: "period-payday", text: noWrapDate(I.capFirst(I.formatLong(p.payday, state.lang))) }),
      h("p", { class: "period-line" }, [
        icon("briefcase"),
        h("span", { text: t("cal_work", { range: I.formatRange(p.period_start, p.period_end, state.lang) }) })
      ]),
      h("p", { class: "period-line" }, [
        icon("clock"),
        h("span", { text: t("cal_closes", { date: I.formatWeekdayShort(I.parseYMD(p.closes) ? p.closes : p.period_end, state.lang) }) })
      ]),
      note ? h("p", { class: "period-note", text: note }) : null
    ]);
  }

  SCREENS.calendar = function () {
    var dash = state.dash;
    var parts = [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("cal_title") })]),
      h("div", { class: "info-card" }, [icon("info"), h("p", { text: t("cal_rule") })])
    ];
    var pdf = safeUrl(dash && dash.links && dash.links.calendar_pdf_url);
    if (pdf) {
      parts.push(h("div", { class: "cal-actions" }, fileLink(pdf, "btn btn-primary", [
        icon("download"),
        h("span", { text: t("cal_pdf") }),
        h("span", { class: "sr-only", text: " " + t(isSameOrigin(pdf) ? "saves_file" : "opens_new_tab") })
      ])));
    }
    if (!dash) {
      parts.push(dataPlaceholder(false));
      return h("div", { class: "calendar" }, parts);
    }
    var today = todayLocal();
    var periods = dash.pay && dash.pay.periods;
    var next = nextPayday(periods, today);
    var groups = groupByYear(periods);
    if (!groups.length) parts.push(h("p", { class: "empty", text: t("cal_empty") }));
    groups.forEach(function (g) {
      parts.push(h("h2", { class: "year-head", text: g.year }));
      var ol = h("ol", { class: "periods" });
      g.items.forEach(function (p) { ol.appendChild(periodRow(p, today, next)); });
      parts.push(ol);
    });
    return h("div", { class: "calendar" }, parts);
  };

  /* ---- Request a change ---- */

  function choiceInput(name, value, label, checked, extraCls, onChange) {
    return h("label", { class: "choice" + (extraCls ? " " + extraCls : "") }, [
      h("input", { type: "radio", name: name, value: value, checked: checked, on: { change: onChange } }),
      h("span", { class: "choice-face" }, [icon("check"), h("span", { text: label })])
    ]);
  }

  function fieldError(field, key) {
    return h("p", { id: "err-" + field, class: "field-error", role: "alert" }, [icon("alert"), h("span", { text: t(key) })]);
  }

  function clearErr(field) {
    if (!state.reqErrors[field]) return;
    delete state.reqErrors[field];
    var el = $("err-" + field);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    if (field === "details") {
      var ta = $("req-details");
      if (ta) {
        ta.removeAttribute("aria-invalid");
        ta.setAttribute("aria-describedby", "req-privacy req-foot");
      }
    }
    if (field === "category") {
      var g = $("cat-grid");
      if (g) g.classList.remove("is-invalid");
      var fs = $("cat-fieldset");
      if (fs) fs.removeAttribute("aria-describedby");
    }
  }

  function updateCounter() {
    var c = $("req-counter");
    if (!c) return;
    var n = state.draft.details.length;
    var text = t("req_counter", { n: n });
    if (c.textContent !== text) c.textContent = text;
    c.classList.toggle("is-bad", n > DETAILS_MAX);
  }

  function requestErrors(d) {
    var errs = {};
    if (CATEGORIES.indexOf(d.category) < 0) errs.category = "err_topic";
    var len = cleanDetails(d.details).length;
    if (len < DETAILS_MIN) errs.details = "err_details_short";
    else if (len > DETAILS_MAX) errs.details = "err_details_long";
    return errs;
  }

  /* A "My info" draft is kept in memory only: its details are never written to storage. */
  function saveDraft() {
    var d = state.draft;
    store.setJSON(K.draft, d.category === "my_info" ? { category: d.category, details: "", contact_pref: d.contact_pref } : d);
  }

  function onSubmitRequest(e) {
    e.preventDefault();
    if (state.sending) return;
    var d = state.draft;
    var errs = requestErrors(d);
    if (errs.category || errs.details) {
      state.reqErrors = errs;
      state.reqStatus = null;
      render();
      var target = errs.category ? doc.querySelector('#cat-grid input') : $("req-details");
      if (target) target.focus();
      return;
    }
    if (!isOnline()) {
      updateChrome();
      return;
    }
    var v = validateRequest(d);
    if (!v.ok) {
      state.reqErrors = {};
      state.reqErrors[v.field] = v.key;
      render();
      return;
    }
    // One id per draft: an automatic retry or a second tap on Send for the same text and topic
    // reuses it, so the office gets the request once. Editing the text or topic makes a new one.
    if (!KEY_RE.test(d.client_request_id || "")) d.client_request_id = randomId();
    saveDraft();
    state.sending = true;
    state.reqErrors = {};
    state.reqStatus = null;
    render();
    var token = state.token;
    api("request", {
      token: token,
      category: v.value.category,
      details: v.value.details,
      contact_pref: v.value.contact_pref,
      client_request_id: d.client_request_id
    }).then(function (res) {
      state.sending = false;
      if (token !== state.token) return;
      if (res.ok && res.request) {
        state.lastRequest = hideInfo(res.request);
        d.details = "";
        state.draft = { category: "", details: "", contact_pref: "whatsapp" };
        store.remove(K.draft);
        if (state.dash) {
          // A resend of a saved draft gets the saved request back, which may already be in the list.
          var list = dashRequests().filter(function (r) { return !r || r.request_id !== state.lastRequest.request_id; });
          list.unshift(state.lastRequest);
          state.dash.requests = list.slice(0, 10);
          store.setJSON(K.dash, state.dash);
        }
        go("done", true);
        refreshDashboard();
        return;
      }
      if (isAuthError(res)) {
        signOut("signin_again");
        return;
      }
      var code = res.ok ? "SERVER" : errCode(res);
      if (code === "VALIDATION") {
        var field = res.error && res.error.field;
        if (field === "details") {
          state.reqErrors = { details: cleanDetails(d.details).length > DETAILS_MAX ? "err_details_long" : "err_details_short" };
        } else if (field === "category") {
          state.reqErrors = { category: "err_topic" };
        } else if (field === "contact_pref") {
          state.reqErrors = { contact_pref: "err_contact" };
        } else {
          state.reqStatus = "error_server";
        }
      } else if (code === "NETWORK") {
        // The request may have been saved before the connection failed or timed out.
        state.reqStatus = "err_unsure";
        refreshDashboard();
      } else {
        state.reqStatus = errorKeyFor(code);
      }
      if (currentRoute === "request") render();
    });
  }

  SCREENS.request = function () {
    var d = state.draft;
    var errs = state.reqErrors;

    var catGrid = h("div", { class: "choice-grid" + (errs.category ? " is-invalid" : ""), id: "cat-grid" });
    CATEGORIES.forEach(function (c, i) {
      catGrid.appendChild(choiceInput("category", c, t("cat_" + c), d.category === c, i === CATEGORIES.length - 1 ? "span2" : "", function () {
        d.category = c;
        d.client_request_id = "";
        saveDraft();
        clearErr("category");
      }));
    });

    var ta = h("textarea", {
      id: "req-details",
      class: "textarea",
      name: "details",
      rows: 6,
      maxLength: DETAILS_MAX,
      autocapitalize: "sentences",
      spellcheck: "true",
      "aria-describedby": "req-privacy req-foot" + (errs.details ? " err-details" : ""),
      "aria-invalid": errs.details ? "true" : null
    });
    ta.value = d.details;
    ta.addEventListener("input", function () {
      d.details = ta.value;
      d.client_request_id = "";
      saveDraft();
      updateCounter();
      if (state.reqErrors.details && !requestErrors({ category: "schedule", details: ta.value }).details) clearErr("details");
    });

    var contactGrid = h("div", { class: "choice-grid" });
    CONTACTS.forEach(function (c) {
      contactGrid.appendChild(choiceInput("contact_pref", c, t("contact_" + c), d.contact_pref === c, "", function () {
        d.contact_pref = c;
        saveDraft();
        clearErr("contact_pref");
      }));
    });

    var online = isOnline();
    var unsure = state.reqStatus === "err_unsure";
    var submit = h("button", {
      type: "submit",
      id: "req-submit",
      class: "btn btn-primary",
      disabled: state.sending || !online
    }, state.sending
      ? [h("span", { class: "spinner", "aria-hidden": "true" }), t("req_sending")]
      : [icon("message"), t("req_submit")]);

    var form = h("form", { class: "form", novalidate: true, on: { submit: onSubmitRequest } }, [
      h("fieldset", { id: "cat-fieldset", "aria-describedby": errs.category ? "err-category" : null }, [
        h("legend", { text: t("req_topic") }),
        catGrid,
        errs.category ? fieldError("category", errs.category) : null
      ]),
      h("div", { class: "field" }, [
        h("label", { for: "req-details", class: "field-label", text: t("req_details") }),
        h("p", { id: "req-privacy", class: "privacy" }, [icon("lock"), h("span", { text: t("req_privacy") })]),
        ta,
        h("div", { id: "req-foot", class: "field-foot" }, [
          h("span", { text: t("req_min_hint") }),
          h("span", { id: "req-counter", class: "counter" + (d.details.length > DETAILS_MAX ? " is-bad" : ""), text: t("req_counter", { n: d.details.length }) })
        ]),
        errs.details ? fieldError("details", errs.details) : null
      ]),
      h("fieldset", { "aria-describedby": errs.contact_pref ? "err-contact_pref" : null }, [
        h("legend", { text: t("req_contact") }),
        contactGrid,
        errs.contact_pref ? fieldError("contact_pref", errs.contact_pref) : null
      ]),
      state.reqStatus ? h("div", { class: "form-status", role: "alert" }, msgBox(unsure ? "wait" : "error", unsure ? "info" : "alert", t(state.reqStatus),
        unsure ? h("a", { class: "link-btn", href: "#/requests", on: { click: navClick("requests") } }, t("see_my_requests")) : null)) : null,
      h("div", { class: "submit-wrap" }, [
        h("p", { id: "req-offline", class: "offline-note", hidden: online }, [icon("wifiOff"), h("span", { text: t("req_offline") })]),
        submit
      ])
    ]);

    return h("div", { class: "request" }, [
      h("div", { class: "page-head" }, [
        backButton("home"),
        h("h1", { text: t("req_title") }),
        h("p", { class: "page-sub", text: t("req_intro") })
      ]),
      form
    ]);
  };

  /* ---- Done and My requests ---- */

  function checkAnimation() {
    var svg = doc.createElementNS(SVGNS, "svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("class", "check-anim");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var ring = doc.createElementNS(SVGNS, "circle");
    ring.setAttribute("class", "ring");
    ring.setAttribute("cx", "60");
    ring.setAttribute("cy", "60");
    ring.setAttribute("r", "53");
    var tick = doc.createElementNS(SVGNS, "path");
    tick.setAttribute("class", "tick");
    tick.setAttribute("d", "M37 62l15 15 31-32");
    svg.appendChild(ring);
    svg.appendChild(tick);
    return svg;
  }

  SCREENS.done = function () {
    var r = state.lastRequest || {};
    var id = r.request_id ? String(r.request_id) : "";
    return h("div", { class: "done" }, [
      checkAnimation(),
      h("h1", { text: t("done_title") }),
      id ? h("p", { class: "done-number" }, [
        h("span", { text: t("done_number", { id: "" }).trim() }),
        h("br"),
        h("span", { class: "req-id", text: id })
      ]) : null,
      h("p", { class: "done-body", text: t("done_body") }),
      h("div", { class: "btn-row" }, [
        h("button", { type: "button", class: "btn btn-primary", on: { click: function () { goBack("home"); } } }, t("back_home")),
        h("button", { type: "button", class: "btn btn-secondary", on: { click: function () { go("requests", true); } } }, t("see_my_requests"))
      ])
    ]);
  };

  SCREENS.requests = function () {
    var parts = [h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("my_requests") })])];
    if (!state.dash) {
      parts.push(dataPlaceholder(false));
      return h("div", { class: "requests" }, parts);
    }
    var reqs = dashRequests();
    if (reqs.length) {
      parts.push(requestList(reqs, false));
    } else {
      parts.push(h("div", { class: "empty" }, [
        h("p", { text: t("no_requests") }),
        h("a", { class: "btn btn-primary", href: "#/request", on: { click: navClick("request") } }, t("tile_change_title"))
      ]));
    }
    return h("div", { class: "requests" }, parts);
  };

  /* ---- Trainings ---- */

  /* Everything the Education and Messages bundles use from the app shell. */
  root.CCCPortal = {
    h: h, icon: icon, t: t, state: state, api: api, randomId: randomId, isOnline: isOnline,
    go: go, goBack: goBack, render: render, signOut: signOut, backButton: backButton,
    msgBox: msgBox, loading: dataPlaceholder, setTrainings: setTrainings, fx: makeFx, reduced: reducedMotion,
    icons: ICONS, badge: newBadge, inert: setInert, retry: retryButton, img: imgWithFallback,
    refresh: refreshDashboard, withPush: withPush, withGlobe: withGlobe, withMessages: withMessages, openRe: OPEN_RE, ios: isIOS, standalone: isStandalone, phone: isPhone,
    // Leaving Messages hands its last badge to home, in memory, so home is right at once.
    setBadge: function (n) { if (state.dash && state.dash.messages) state.dash.messages.badge = n; },
    // Choose your division.
    divLater: function () { divLater = true; },
    saveDash: function () { if (state.dash) store.setJSON(K.dash, state.dash); }
  };

  /* Messages (0.3.6): both screens come from the Messages bundle, which reads the switch from the backend. */
  SCREENS.messages = SCREENS.chat = function () {
    if (bundleReady("messages") && root.CCCMsg) return root.CCCMsg.screen(currentRoute);
    return h("div", { class: "msg" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_msg_title") })]),
      bundleWait("messages")
    ]);
  };

  /* The team wall (0.5.0): the whole screen comes from the Wall bundle, fetched when the tile is
     opened. Like Core values it is not in DATA_ROUTES, so a failing dashboard cannot stop it. */
  SCREENS.wall = function () {
    if (bundleReady("wall") && root.CCCWall) return root.CCCWall.screen();
    return h("div", { class: "wl" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_wall_title") })]),
      bundleWait("wall")
    ]);
  };

  /* Payment Statements (0.5.4, payroll phase 1): the pay lock comes from the Pay bundle, fetched
     when the tile is opened. Not in DATA_ROUTES: it asks the backend for itself (pay_status). */
  SCREENS.pay = function () {
    if (bundleReady("pay") && root.CCCPay) return root.CCCPay.screen();
    return h("div", { class: "pay" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_pay_title") })]),
      bundleWait("pay")
    ]);
  };

  /* Core values (0.4.5): the whole screen comes from the Values bundle, fetched when the tile is
     opened. Like Where we work it needs no backend and no dashboard, so it is not in DATA_ROUTES
     and a failing dashboard cannot stop it. It holds nothing about the person, so clearSession
     has nothing to clear here and CCCValues has no reset(). */
  SCREENS.values = function () {
    if (bundleReady("values") && root.CCCValues) return root.CCCValues.screen();
    return h("div", { class: "cv" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_values_title") })]),
      bundleWait("values")
    ]);
  };

  SCREENS.regionhealth = function () {
    if (bundleReady("regionhealth") && root.CCCRH) return root.CCCRH.screen();
    return h("div", { class: "rh" }, [h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_rh_title") })]), bundleWait("regionhealth")]);
  };

  /* Cleaning kit (0.5.4-6): the whole screen comes from the Supplies bundle, fetched when the tile
     is opened. Like Core values it needs no backend and no dashboard, so it is not in DATA_ROUTES,
     and it holds nothing about the person. */
  SCREENS.supplies = function () {
    if (bundleReady("supplies") && root.CCCSupplies) return root.CCCSupplies.screen();
    return h("div", { class: "sk" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_supplies_title") })]),
      bundleWait("supplies")
    ]);
  };

  SCREENS.clients = function () {
    if (bundleReady("clients") && root.CCCClients) return root.CCCClients.screen();
    return h("div", { class: "cl" }, [h("div", { class: "page-head" }, [h("h1", { text: t(isClient() ? "app_name" : "tile_clients_title") })]), bundleWait("clients")]);
  };

  SCREENS.surveys = function () {
    if (bundleReady("surveys") && root.CCCSurveys) return root.CCCSurveys.screen();
    return h("div", { class: "sv" }, [h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_sv_title") })]), bundleWait("surveys")]);
  };

  SCREENS.myday = function () {
    if (bundleReady("myday") && root.CCCMyDay) return root.CCCMyDay.screen();
    return h("div", { class: "md" }, [h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_md_title") })]), bundleWait("myday")]);
  };

  SCREENS.route = function () {
    if (bundleReady("route") && root.CCCRoute) return root.CCCRoute.screen();
    return h("div", { class: "rt" }, [h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_rt_title") })]), bundleWait("route")]);
  };

  SCREENS.dayoff = function () {
    if (bundleReady("dayoff") && root.CCCDayOff) return root.CCCDayOff.screen();
    return h("div", { class: "do" }, [h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_dayoff_title") })]), bundleWait("dayoff")]);
  };
  SCREENS.inspections = function () {
    if (bundleReady("inspections") && root.CCCInsp) return root.CCCInsp.screen();
    return h("div", { class: "in" }, [h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_insp_title") })]), bundleWait("inspections")]);
  };

  /* Where we work (0.4.0): the whole screen comes from the States bundle, fetched when it opens. */
  SCREENS.states = function () {
    if (bundleReady("states") && root.CCCStates) return root.CCCStates.screen();
    return h("div", { class: "ww" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("ww_link") })]),
      bundleWait("states")
    ]);
  };

  /* Choose your division: both screens come from the Division bundle. */
  SCREENS.division = SCREENS.divisions = function () {
    if (bundleReady("division") && root.CCCDiv) return root.CCCDiv.screen(currentRoute);
    return h("div", { class: "dv" }, [h("div", { class: "page-head" }, [h("h1", { text: t("tile_div_title") })]), bundleWait("division")]);
  };

  /* Daily Reads: the whole screen comes from the Reads bundle, which only the owner fetches. */
  SCREENS.reads = function () {
    if (bundleReady("reads") && root.CCCReads) return root.CCCReads.screen();
    return h("div", { class: "rd" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_reads_title") })]),
      bundleWait("reads")
    ]);
  };

  /* Real estate math: the whole screen comes from its own bundle, which only the owner fetches. */
  /* People (Cristy, December 31, 2026): the owner's alone. Two bundles: its own, and the pay bundle whose
     statement cards and PDF it draws with. Neither is fetched by anybody else. */
  SCREENS.people = function () {
    var pay = bundleReady("pay"), own = bundleReady("people");
    if (pay && own && root.CCCPay && root.CCCPeople) return root.CCCPeople.screen();
    return h("div", { class: "pp" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_pp_title") })]),
      bundleWait(state.bundle.pay === 2 ? "pay" : "people")
    ]);
  };

  SCREENS.remath = function () {
    if (bundleReady("remath") && root.CCCReMath) return root.CCCReMath.screen();
    return h("div", { class: "rm" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_rm_title") })]),
      bundleWait("remath")
    ]);
  };

  /* W2 and 1099 (0.3.9): the whole screen comes from the Status bundle, which only the owner fetches. */
  SCREENS.status = function () {
    if (bundleReady("status") && root.CCCStatus) return root.CCCStatus.screen();
    return h("div", { class: "status" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_status_title") })]),
      bundleWait("status")
    ]);
  };

  function setTrainings(res) {
    state.edu = res;
    // Home draws the banner and the badge on the tile, and nothing else. The list itself, which
    // says what this person has and has not finished, stays in memory only: phones here are
    // shared, and a training somebody did not pass is not for the next person to read.
    store.setJSON(K.edu, { ok: true, new_count: res.new_count, banner: res.banner });
  }

  /* Its own call, so nothing about a training is ever inside a saved dashboard. */
  function refreshEdu() {
    var token = state.token;
    api("trainings", { token: token }).then(function (res) {
      if (token !== state.token || res.ok !== true) return;
      setTrainings(res);
      if (currentRoute === "home") render();
    });
  }

  var BANNERS = { past_due: 1, new_training: 1, new_notice: 1 };

  /* One line on home: a new course, a new safety notice, or one that is past due. */
  function eduBanner() {
    var b = state.edu && state.edu.banner;
    if (!b || !BANNERS[b.kind]) return null;
    return h("a", { class: "notice notice-go", href: "#/training", on: { click: navClick("training") } }, [
      icon("cap"),
      h("div", null, [
        h("p", { class: "notice-label", text: t("edu_" + b.kind) }),
        h("p", { class: "notice-text", text: pickText(b.title, state.lang) })
      ]),
      icon("chevronRight")
    ]);
  }

  /* The whole screen comes from the bundle: its heading and its Back button change with the step. */
  /* The owner preview (0.4.2, docs/API.md 13.14): her controls, under her own list on the Trainings
     screen and on no other screen, from a bundle only her phone fetches. It fails closed like the
     W2 and 1099 tile: no dashboard, or one that does not say owner, asks for nothing. */
  function ownerPreview() {
    var at = root.CCCEdu.debug();
    if (!isOwner() || !at || at.step !== "list") return null;
    return bundleReady("preview") && root.CCCPreview ? root.CCCPreview.block() : bundleWait("preview");
  }

  SCREENS.training = function () {
    if (bundleReady("edu") && root.CCCEdu) return append(root.CCCEdu.screen(), ownerPreview());
    return h("div", { class: "training" }, [
      h("div", { class: "page-head" }, [backButton("home"), h("h1", { text: t("tile_training_title") })]),
      bundleWait("edu")
    ]);
  };

  /* ---- 4. Boot ---- */

  var booted = false;
  var REFRESH_AFTER_MS = 5 * 60 * 1000;

  function onKeyDown(e) {
    if (party) {
      partyKeyDown(e);
      return;
    }
    if (currentRoute !== "login" || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      flashKey(e.key);
      pressDigit(e.key);
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      flashKey("del");
      pressDelete();
    }
  }

  /* ---- A newer version (Cristy, December 27, 2026) ----
     The app asks the site which version is live: soon after it opens, every time the person comes back to
     it, and every five minutes on screen. When it is newer, a bar with one button says so on every screen.
     Coming back to home or to sign in, where nothing can be lost, it updates by itself, once per version. */
  var VERSION_MS = 5 * 60 * 1000;
  var version = { next: "", busy: false, at: 0, going: false };

  function drawUpdate() {
    var box = $("update-banner");
    if (!box) return;
    var sig = version.next ? state.lang + (version.going ? "|going" : "") : "";
    box.hidden = !sig;
    if (box.getAttribute("data-sig") === sig) return;
    box.setAttribute("data-sig", sig);
    while (box.firstChild) box.removeChild(box.firstChild);
    if (sig) append(box, [h("span", { text: t("update_ready") }),
      h("button", { type: "button", id: "update-btn", disabled: version.going, on: { click: updateApp } }, t(version.going ? "update_busy" : "update_btn"))]);
  }

  /* The page is asked for past every saved copy first, so the reload really is the new version. */
  function updateApp() {
    if (version.going) return;
    version.going = true;
    drawUpdate();
    var go = function () { root.clearTimeout(late); if (version.going) reloadPage(); };
    var late = root.setTimeout(go, 8000);
    Promise.all(["./", "index.html"].map(function (u) {
      return root.fetch(HERE + u, { cache: "reload" }).catch(function () { return null; });
    })).then(go);
  }

  function reloadPage() {
    if (root.CCCReload) root.CCCReload();   // the tests watch this
    else root.location.reload();
  }

  function checkVersion(back) {
    if (version.busy || version.going || !isOnline()) return;
    if (version.next) { if (back) quietUpdate(); return; }
    if (Date.now() - version.at < 60000) return;
    version.busy = true;
    version.at = Date.now();
    root.fetch(HERE + "config.js?now=" + version.at, { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (txt) {
      version.busy = false;
      var m = /APP_VERSION:\s*"([0-9A-Za-z.\-]{1,20})"/.exec(txt);
      if (!m || m[1] === APP_VERSION) return;
      version.next = m[1];
      drawUpdate();
      if (back) quietUpdate();
    }).catch(function () { version.busy = false; });
  }

  function quietUpdate() {
    if ((currentRoute !== "home" && currentRoute !== "login") || party || state.pin || store.get(K.upd) === version.next) return;
    store.set(K.upd, version.next);
    updateApp();
  }

  function watchVersion() {
    if (CFG.API_MODE === "gas" || CFG.BUNDLED === true || typeof root.fetch !== "function" || !/^https?:$/.test(root.location.protocol)) return;
    root.setTimeout(function () { checkVersion(false); }, 6000);
    root.setInterval(function () { if (doc.visibilityState === "visible") checkVersion(false); }, VERSION_MS);
    doc.addEventListener("visibilitychange", function () { if (doc.visibilityState === "visible") checkVersion(true); });
  }

  function registerServiceWorker() {
    if (CFG.API_MODE === "gas" || !("serviceWorker" in root.navigator)) return;
    // Only the top level app gets offline support (not previews or test frames).
    try {
      if (root.top !== root) return;
    } catch (e) {
      return;
    }
    var loc = root.location;
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname);
    if (loc.protocol !== "https:" && !(loc.protocol === "http:" && local)) return;
    var doRegister = function () {
      root.navigator.serviceWorker.register("sw.js").catch(function () { /* offline support is optional */ });
    };
    // A notice arrived, was tapped, or the push address changed (0.3.7): the Push bundle handles it.
    root.navigator.serviceWorker.addEventListener("message", function (e) {
      if (state.token && e.data && /^ccc-/.test(e.data.type)) withPush(function (X) { X.onWorkerMessage(e.data); });
    });
    if (doc.readyState === "complete") doRegister();
    else root.addEventListener("load", doRegister);
  }

  function loadSaved() {
    var device = store.get(K.device);
    if (!device || !/^[a-f0-9]{16,64}$/.test(device)) {
      device = randomId();
      store.set(K.device, device);
    }
    state.deviceId = device;

    state.urlLang = langFromSearch(root.location.search);
    if (state.urlLang) store.set(K.lang, state.urlLang);

    var token = store.get(K.token);
    if (token && /^[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$/.test(token)) {
      state.token = token;
      var person = store.getJSON(K.person);
      var dash = store.getJSON(K.dash);
      state.dash = dash && typeof dash === "object" && dash.ok === true ? hideDash(dash) : null;
      // Rewrite what an older version saved, so no "My info" details or replies stay on the phone.
      if (state.dash) store.setJSON(K.dash, state.dash);
      state.person = person && typeof person === "object" ? person : (state.dash && state.dash.person) || {};
      var edu = store.getJSON(K.edu);
      state.edu = edu && edu.ok === true ? edu : null;
      var draft = store.getJSON(K.draft);
      if (draft && typeof draft === "object") {
        state.draft = {
          category: CATEGORIES.indexOf(draft.category) >= 0 ? draft.category : "",
          details: typeof draft.details === "string" && draft.category !== "my_info" ? draft.details.slice(0, DETAILS_MAX) : "",
          contact_pref: CONTACTS.indexOf(draft.contact_pref) >= 0 ? draft.contact_pref : "whatsapp",
          client_request_id: KEY_RE.test(draft.client_request_id || "") ? draft.client_request_id : ""
        };
        saveDraft();
      }
    } else if (token) {
      clearSession();
    }

    var lockUntil = Number(store.get(K.lock)) || 0;
    if (lockUntil > Date.now()) {
      state.lockUntil = lockUntil;
      state.loginMsg = { kind: "wait" };
    } else if (lockUntil) {
      store.remove(K.lock);
    }
    adoptLang();
  }

  function wireChrome() {
    var btns = doc.querySelectorAll("#lang-toggle .lang-btn");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () { setLang(btn.getAttribute("data-lang"), true); });
      })(btns[i]);
    }
    var brand = $("brand-link");
    if (brand) {
      brand.addEventListener("click", function (e) {
        e.preventDefault();
        var target = state.token ? "home" : "login";
        if (currentRoute !== target) go(target);
      });
    }
    var mark = $("brand-mark");
    if (mark && !mark.firstChild) {
      mark.appendChild(imgWithFallback("img/mark.png", "", null, h("span", { class: "mark-fallback", "aria-hidden": "true", text: "CCC" })));
    }
  }

  function boot() {
    loadSaved();
    wireChrome();
    // Wake the Apps Script backend while the person types their PIN: the first call after a new
    // deployment can take 25 seconds or answer with an error page. The answer is not used.
    // Somebody already signed in asks for their dashboard at once, and that call wakes it just as well.
    if (!state.token) api("ping");

    root.addEventListener("popstate", onHistoryChange);
    root.addEventListener("hashchange", onHistoryChange);
    root.addEventListener("online", function () {
      updateChrome();
      if (state.token && (state.netDown || !state.dash)) refreshDashboard();
    });
    root.addEventListener("offline", updateChrome);
    doc.addEventListener("keydown", onKeyDown);
    doc.addEventListener("touchstart", function () { /* enables :active styles on iOS */ }, { passive: true });
    doc.addEventListener("visibilitychange", function () {
      if (doc.visibilityState === "visible" && state.token && Date.now() - state.lastRefresh > REFRESH_AFTER_MS) {
        refreshDashboard();
      }
    });
    root.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      state.installPrompt = e;
      if (currentRoute === "home" && state.dash) render();
    });
    root.addEventListener("appinstalled", function () {
      state.installPrompt = null;
      store.set(K.a2hs, "1");
      var c = $("a2hs");
      if (c && c.parentNode) c.parentNode.removeChild(c);
    });

    render();
    booted = true;
    if (state.token) refreshDashboard();
    registerServiceWorker();
    watchVersion();
  }

  if (!root.CCC_NO_BOOT && doc.getElementById("app")) {
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})(window);
