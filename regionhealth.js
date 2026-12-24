/* CCC Team Portal "Region Health" (Dec 21, 2026), docs/region-health.md. Each person sees the regions the
 * backend sends them (POP-180); no money; words drawn as text; color with its name and shape. */
(function (root) {
  "use strict";

  var doc = root.document, P = null, V = null;
  var SVGNS = "http://www.w3.org/2000/svg";
  var COLORS = ["green", "yellow", "red"];
  var STAFF = ["ok", "staffed", "tight", "understaffed", "overstaffed", "unknown"];
  var SET_STAFF = ["understaffed", "staffed", "overstaffed"];
  var LEVERS = ["guest", "recleans", "complaints", "inspections", "staffing"];
  var STALE_MS = 5 * 60 * 1000;
  var KINDS = ["reclean", "guest_complaint", "client_complaint"];
  var MON = "JanFebMarAprMayJunJulAugSepOctNovDec", MES = "enefebmarabrmayjunjulagosepoctnovdic";

  /* As config/region_health_rules.json (tests/test_region_health.py). Only the legend reads them. */
  var RULES = { window: 7, green: 80, yellow: 60, tight: 10,
    levers: { guest: [6, 40], recleans: [8, 40], complaints: [10, 40], inspections: [5, 30] } };

  /* config/region_health_sample.json, short: points and inspection steps worked out, no missed list. A row:
   * region, score, staffing, spots, note, guest, recleans, complaints, inspections done, total, steps. */
  var SAMPLE = /* SAMPLE START */{"steps":[
["Stay fully staffed","Mantén el equipo completo"],
["Close out 1 open reclean and confirm it with a photo inspection","Cierra 1 relimpieza pendiente y confírmala con una inspección con fotos"],
["Keep client complaints at zero","Mantén en cero las quejas de clientes"],
["Reach out to the guest who was unhappy and log the fix","Comunícate con 1 huésped que no quedó conforme y registra la solución"],
["Keep recleans at zero this week","Mantén las relimpiezas en cero esta semana"],
["Do a final walkthrough before you leave so every guest is happy","Haz un recorrido final antes de salir para que cada huésped quede feliz"],
["Add 1 backup cleaner so the schedule is not tight (tight staffing keeps the region out of Green)","Suma 1 persona de respaldo para que el horario no quede justo (con personal justo la región no llega a Verde)"],
["Follow up with the client on 1 complaint within 24 hours","Da seguimiento a 1 queja de cliente en menos de 24 horas"],
["Fill 2 open cleaner spots (understaffed turns the region Red)","Cubre 2 puestos de limpieza abiertos (la falta de personal pone la región en Rojo)"],
["Reach out to the 2 guests who were unhappy and log the fix","Comunícate con 2 huéspedes que no quedaron conformes y registra la solución"],
["Keep new issues at zero so the score climbs # points back to Green (80 or more)","Mantén en cero los problemas nuevos para que el puntaje suba # puntos hasta Verde (80 o más)"],
["Follow up with the client on 2 complaints within 24 hours","Da seguimiento a 2 quejas de clientes en menos de 24 horas"],
["Close out 3 open recleans and confirm each with a photo inspection","Cierra 3 relimpiezas pendientes y confirma cada una con una inspección con fotos"],
["Tell the office how staffed the region is this week","Avísale a la oficina cómo está el personal de la región esta semana"]
],"regions":[
["Jacksonville",86,"ok",0,"",1,1,0,18,18,[0,1,2,3]],
["St. Augustine",100,"ok",0,"",0,0,0,12,12,[0,4,2,5]],
["South Florida",79,"tight",1,"One cleaner out this week",0,0,1,null,null,[6,7]],
["Memphis",49,"understaffed",2,"Two open spots since the holidays",0,1,0,9,9,[8,1]],
["Athens",70,"ok",0,"",2,1,1,null,null,[7,1,9,10]],
["California",40,"ok",0,"",1,3,2,10,12,[11,12,3,10]],
["Hawaii",100,"unknown",0,"",0,0,0,null,null,[13,4,2,5]],
["Arizona",82,"ok",0,"",0,1,1,null,null,[0,1,7,5]]
]}/* SAMPLE END */;
  SAMPLE = SAMPLE.regions.map(function (x) {
    var g = x[5] * 6, c = x[6] * 8, q = x[7] * 10, i = (x[9] - x[8]) * 5;
    function path(l) { return x[10].map(function (n) { return SAMPLE.steps[n][l].replace("#", 80 - x[1]); }); }
    return { region: x[0], region_key: x[0].toLowerCase().replace(/[^a-z]+/g, "_"), score: x[1], staffing_status: x[2],
      open_spots: x[3], staffing_note: x[4], guest_issues: x[5], recleans: x[6], complaints: x[7],
      lever_guest: g, lever_recleans: c, lever_complaints: q, lever_inspections: i, lever_staffing: 100 - g - c - q - i - x[1],
      inspections_completed: x[8], inspections_total: x[9], path_en: path(0), path_es: path(1),
      updated_at: "2026-12-21T12:00:00Z" };
  });

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function lang() { return P.state.lang === "es" ? "es" : "en"; }
  function str(s, max) { return String(s === null || s === undefined ? "" : s).trim().slice(0, max || 300); }
  function num(v, lo, hi, fallback) {
    var n = typeof v === "number" ? v : parseFloat(str(v));
    if (!isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, Math.round(n)));
  }
  function whole(v) { return /^\d{1,4}$/.test(str(v)) ? +v : null; }
  function items(v) {
    var list = Array.isArray(v) ? v : str(v, 4000).split("|");
    return list.map(function (s) { return str(s); }).filter(Boolean).slice(0, 8);
  }

  /* What happened this week: plain text, no link, no $ amount (the backend does it too). */
  function plain(s, n) {
    return str(s && typeof s == "object" ? "" : s, 2e3).replace(/<[^<>|]*\|([^<>]*)>/g, "$1").replace(/<[^<>]*>/g, " ")
      .replace(/[a-z][\w+.-]*:\/\/\S*|\bwww\.\S*|\S*\.(com|net|org|io|co|app|ly|me|us)\b\S*|\$\s*\d[\d,.]*/gi, " ").replace(/\s+/g, " ").trim().slice(0, n);
  }
  function read(v, max, one) {
    return (Array.isArray(v) ? v : []).map(function (x) { return one(x || {}); }).filter(Boolean).slice(0, max);
  }
  function incidents(v) {
    return read(v, 12, function (x) {
      var u = plain(x.unit, 80), s = plain(x.summary, 320);
      return KINDS.indexOf(x.category) + 1 && u && s ? { kind: x.category, unit: u, date: plain(x.date, 20), text: s, es: plain(x.summary_es, 480) } : 0;
    });
  }
  /* Missed inspections (POP-170). The link is checked again, as in portalRhBreezewayUrl_. */
  var BZ = /^https:\/\/app\.breezeway\.io\/(?!\S*(?:[Tt]oken|[Pp]ass|[Ss]ecret|[Kk]ey|[Aa]uth)\w*=)[A-Za-z0-9._~\/?#=&%+,:;-]*$/;
  function missed(v) {
    return read(v, 60, function (x) {
      var w = plain(x.assignee, 60), u = x.breezeway_url, p = plain(x.property, 80);
      return p && { unit: p, date: plain(x.date, 20), who: /^(unassigned|sin asignar)$/i.test(w) ? "" : w,
        url: typeof u == "string" && u.length <= 300 && BZ.test(u) ? u : "", text: plain(x.title, 100) };
    });
  }
  /* "2026-12-17" or "Dec 17" both show as "Dec 17", "17 dic" in Spanish. */
  function day(s) {
    var m = /^\d{4}-(\d\d)-(\d\d)$/.exec(s);
    if (m && m[1] > 0 && m[1] < 13) s = MON.substr(m[1] * 3 - 3, 3) + " " + +m[2];
    m = lang() === "es" && /^([A-Z][a-z]{2}) (\d\d?)$/.exec(s);
    var i = m ? MON.indexOf(m[1]) : -1;
    return i < 0 ? s : +m[2] + " " + MES.substr(i, 3);
  }

  function svg(tag, attrs, kids) {
    var n = doc.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  /* ---- The answer, read through the whitelist ---- */

  function cleanRegion(r) {
    if (!r || typeof r !== "object") return null;
    var name = str(r.region, 60), score = num(r.score, 0, 100, null);
    if (!name || score === null) return null;
    var staffing = STAFF.indexOf(r.staffing_status) >= 0 ? r.staffing_status : "unknown";
    var color = COLORS.indexOf(r.color) >= 0 ? r.color : score >= RULES.green ? "green" : score >= RULES.yellow ? "yellow" : "red";
    if (staffing === "understaffed") { color = "red"; score = Math.min(score, 49); }
    else if (staffing === "tight" && color === "green") { color = "yellow"; score = Math.min(score, RULES.green - 1); }
    var lv = {};
    LEVERS.forEach(function (k) { lv[k] = num(r["lever_" + k], 0, 100, 0); });
    var done = whole(r.inspections_completed), total = whole(r.inspections_total);
    return {
      region: name,
      key: str(r.region_key, 40).replace(/[^a-z0-9_]/g, "") || "region",
      score: score,
      color: color,
      staffing: staffing,
      spots: num(r.open_spots, 0, 99, 0),
      note: str(r.staffing_note, 200),
      guest: num(r.guest_issues, 0, 999, 0),
      recleans: num(r.recleans, 0, 999, 0),
      complaints: num(r.complaints, 0, 999, 0),
      lv: lv,
      // null: not reported yet, which is never drawn as 0 of 0.
      insp: done === null || total === null ? null : { done: Math.min(done, total), total: total, missed: Math.max(0, total - done) },
      path_en: items(r.path_en),
      path_es: items(r.path_es),
      updated: str(r.updated_at, 40),
      window: num(r.window_days, 1, 90, RULES.window),
      inc: incidents(r.incidents),
      miss: missed(r.missed_inspections)
    };
  }

  function clean(res, sample) {
    var regions = (Array.isArray(res.regions) ? res.regions : []).map(cleanRegion).filter(Boolean).slice(0, 40);
    var th = res.thresholds || {};
    var green = num(th.green, 1, 100, RULES.green), yellow = num(th.yellow, 0, 100, RULES.yellow);
    if (yellow >= green) { green = RULES.green; yellow = RULES.yellow; }
    return {
      regions: regions,
      green: green,
      yellow: yellow,
      updated: regions.map(function (r) { return r.updated; }).sort().pop(),
      window: regions.length ? regions[0].window : RULES.window,
      sample: sample || res.sample,
      scope: res.scope
    };
  }

  /* ---- Loading ---- */

  function blank() {
    return { token: P.state.token, region: myRegion(), seq: 0, open: {} };
  }

  function myRegion() { return (P.state.person || {}).region; }

  /* No scope: our sample or an older backend, so every region. Only the owner and the office see that. */
  function sees(d) {
    var v = (P.state.dash || {}).division;
    return d.scope || (owner() || v && v.review === true ? "all" : "");
  }

  function signedOut(res) {
    var out = res && res.error && /^AUTH_(INVALID|EXPIRED)$/.test(res.error.code);
    if (out) P.signOut("signin_again");
    return out;
  }

  function unknownAction(res) {
    return !!res && !!res.error && /unknown action/i.test(str(res.error.message));
  }

  function load() {
    if (!V) return;
    var token = P.state.token, mine = ++V.seq, was = V;
    V.busy = true;
    P.api("region_health", { token: token }).then(function (res) {
      if (V !== was || mine !== V.seq || token !== P.state.token) return;
      V.busy = false;
      V.at = Date.now();
      if (res && res.ok) {
        V.data = clean(res);
        V.offline = false;
      } else if (signedOut(res)) return;
      else {
        // No region_health yet, or the call failed: our own sample.
        V.data = clean({ regions: SAMPLE }, true);
        V.offline = !unknownAction(res);
      }
      P.render();
    });
  }

  /* ---- Pieces ---- */

  function colorName(c) { return t("rh_" + c); }

  /* Each color's shape: circle and check, triangle and mark, octagon and cross. */
  function shape(color, cls) {
    var body = color === "green" ? svg("circle", { cx: 8, cy: 8, r: 7.5 })
      : color === "yellow" ? svg("path", { d: "M8 1 15.4 14.5H.6z" })
        : svg("path", { d: "M5.1.6h5.8l4.5 4.5v5.8l-4.5 4.5H5.1L.6 10.9V5.1z" });
    var glyph = color === "green" ? "M4.6 8.3l2.2 2.2 4.6-4.8" : color === "yellow" ? "M8 5.9v3.5M8 12v.1" : "M5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6";
    return svg("svg", { viewBox: "0 0 16 16", class: "rh-shape " + (cls || ""), "aria-hidden": "true", focusable: "false" },
      [body, svg("path", { d: glyph, class: "rh-glyph" })]);
  }

  function badge(color) {
    return el("span", { class: "rh-badge rh-c-" + color }, [shape(color), el("span", { text: colorName(color) })]);
  }

  /* The gauge: a half circle from 0 on the left to 100 on the right, in three zones. */
  var CX = 110, CY = 112, R = 88;
  function pt(s, rad) {
    var a = Math.PI * (1 - s / 100);
    return (CX + rad * Math.cos(a)).toFixed(2) + " " + (CY - rad * Math.sin(a)).toFixed(2);
  }
  function arc(from, to, cls) {
    return svg("path", { d: "M" + pt(from, R) + "A" + R + " " + R + " 0 0 1 " + pt(to, R), class: cls });
  }

  function gauge(r, d) {
    var kids = [arc(0, 100, "rh-track"), arc(0, d.yellow - 0.6, "rh-zone rh-z-red"),
      arc(d.yellow + 0.6, d.green - 0.6, "rh-zone rh-z-yellow"), arc(d.green + 0.6, 100, "rh-zone rh-z-green")];
    for (var s = 0; s <= 100; s += 5) {
      var major = s % 50 === 0 || s === d.yellow || s === d.green;
      if (s % 10 && !major) continue;
      kids.push(svg("path", { d: "M" + pt(s, R - 15) + "L" + pt(s, major ? R - 25 : R - 21), class: major ? "rh-tick rh-tick-major" : "rh-tick" }));
    }
    // Labels sit outside the arc so the needle never covers one.
    [0, d.yellow, d.green, 100].forEach(function (s) {
      var end = s === 0 || s === 100, p = (end ? pt(s, R) : pt(s, R + 17)).split(" ");
      kids.push(svg("text", { x: p[0], y: Number(p[1]) + (end ? 19 : 4), class: "rh-tick-label", "text-anchor": end || s === 50 ? "middle" : s < 50 ? "end" : "start" },
        [doc.createTextNode(String(s))]));
    });
    var needle = svg("g", { class: "rh-needle" }, [
      svg("path", { d: "M" + (CX - 4.5) + " " + CY + "L" + CX + " " + (CY - R + 18) + "L" + (CX + 4.5) + " " + CY + "Z" })
    ]);
    needle.style.transform = "rotate(" + (r.score * 1.8 - 90).toFixed(1) + "deg)";
    kids.push(needle, svg("circle", { cx: CX, cy: CY, r: 9, class: "rh-hub" }), svg("circle", { cx: CX, cy: CY, r: 3.5, class: "rh-hub-dot" }));
    var label = t("rh_gauge_label", { region: r.region, score: r.score, color: colorName(r.color) });
    return el("div", { class: "rh-gauge" }, [
      svg("svg", { viewBox: "0 -6 220 140", role: "img", "aria-label": label, class: "rh-gauge-svg" }, [svg("title", {}, [doc.createTextNode(label)])].concat(kids)),
      el("p", { class: "rh-score", "aria-hidden": "true" }, [
        el("span", { class: "rh-score-n", text: String(r.score) }),
        el("span", { class: "rh-score-of", text: t("rh_of_100") })
      ])
    ]);
  }

  function pts(n) { return n === 0 ? t("rh_pts_0") : n === 1 ? t("rh_pts_1") : t("rh_pts", { n: n }); }
  function count(n) { return n === 0 ? t("rh_count_0") : t("rh_count_n", { n: n }); }

  /* One lever: name, value, a bar for the points it took, the points in words. */
  function lever(name, value, taken, tone, of) {
    var fill = Math.max(0, Math.min(100, Math.round(100 * taken / (of || 40))));
    return el("li", { class: "rh-lever rh-t-" + tone }, [
      el("span", { class: "rh-lever-name", text: t("rh_lv_" + name) }),
      el("span", { class: "rh-lever-val", text: value }),
      el("span", { class: "rh-bar", "aria-hidden": "true" }, svg("svg", { class: "rh-bar-svg", viewBox: "0 0 100 8", preserveAspectRatio: "none", focusable: "false" }, [
        svg("rect", { class: "rh-bar-fill", x: 0, y: 0, width: taken ? Math.max(fill, 6) : 0, height: 8 })
      ])),
      el("span", { class: "rh-lever-pts", text: pts(taken) })
    ]);
  }

  function issueTone(taken) { return taken === 0 ? "ok" : taken >= 20 ? "bad" : "warn"; }

  function inspLever(r) {
    var i = r.insp, off = i ? r.lv.inspections : 0;
    return lever("inspections", !i ? t("rh_insp_none") : !i.total ? t("rh_insp_0") : t(i.total === 1 ? "rh_insp_1" : "rh_insp_n", { c: i.done, n: i.total }),
      off, !i ? "none" : i.missed && !off ? "warn" : issueTone(off), 30);
  }

  /* The sheet's steps, plus the inspection step when they have none: missed goes after staffing, else last. */
  function stepsOf(r) {
    var es = lang() === "es" && (r.path_es.length || !r.path_en.length), list = (es ? r.path_es : r.path_en).slice(), i = r.insp;
    if (!i || !i.total || /breezeway|missed inspection|inspecci\S+ pendiente/i.test(list.join(" "))) return list;
    var key = i.missed > 1 ? "rh_do_n" : "rh_do_" + i.missed;
    var step = root.CCC_I18N.t(es ? "es" : "en", key, { n: i.missed });
    list.splice(!i.missed ? list.length : r.color === "green" || /tight|under|unknown/.test(r.staffing) ? 1 : 0, 0, step);
    return list;
  }

  function levers(r) {
    var staffTone = { ok: "ok", staffed: "ok", overstaffed: "ok", tight: "warn", understaffed: "bad", unknown: "none" }[r.staffing];
    var staffVal = t("rh_st_" + r.staffing);
    if (r.spots && (r.staffing === "understaffed" || r.staffing === "tight")) {
      staffVal += ", " + (r.spots === 1 ? t("rh_spots_1") : t("rh_spots_n", { n: r.spots }));
    }
    var flag = r.staffing === "understaffed" ? ["bad", "rh_forced_red", "red"] : r.staffing === "tight" ? ["warn", "rh_capped", "yellow"] : null;
    return el("div", { class: "rh-levers-wrap" }, [
      el("h4", { class: "rh-levers-h", text: t("rh_levers") }),
      el("ul", { class: "rh-levers" }, [
        lever("staffing", staffVal, r.lv.staffing, staffTone, 51)
      ].concat(LEVERS.slice(0, 3).map(function (k) { return lever(k, count(r[k]), r.lv[k], issueTone(r.lv[k])); }), inspLever(r))),
      flag ? el("p", { class: "rh-flag rh-t-" + flag[0] + " rh-c-" + flag[2] }, [shape(flag[2]), el("span", { text: t(flag[1]) })]) : null,
      r.note ? el("p", { class: "rh-note", text: r.note }) : null
    ]);
  }

  function card(r, d) {
    return el("li", { class: "rh-card rh-c-" + r.color, "data-region": r.key, "data-color": r.color }, [
      el("div", { class: "rh-card-head" }, [el("h3", { class: "rh-name", text: r.region }), badge(r.color)]),
      gauge(r, d),
      levers(r),
      missedList(r),
      happened(r),
      staffToggle(r)
    ]);
  }

  /* A folding list under the levers; nothing when it is empty. */
  function fold(cls, id, open, title, note, list, more) {
    if (!list.length) return null;
    return el("details", { class: cls, open: id in V.open ? V.open[id] : open, on: { toggle: function (e) { if (V) V.open[id] = e.target.open; } } }, [
      el("summary", { class: "rh-inc-h", text: title }),
      note ? el("p", { class: "rh-inc-sum", text: note }) : null,
      el("ul", { class: "rh-inc-list" }, list.map(function (x) {
        return el("li", { class: cls + "-row rh-inc-row", "data-kind": x.kind }, [
          el("p", { class: "rh-inc-top" }, [x.kind ? el("span", { class: "rh-inc-kind", text: t("rh_k_" + x.kind) }) : null,
            el("span", { class: "rh-inc-unit", text: x.unit }), x.date ? el("span", { class: "rh-inc-date", text: day(x.date) }) : null]),
          x.text ? el("p", { class: "rh-inc-sum", text: lang() === "es" && x.es || x.text }) : null
        ].concat(more ? more(x) : []));
      }))
    ]);
  }

  /* The week's recleans, guest issues and client complaints. */
  function happened(r) {
    return fold("rh-inc", r.key, false, t("rh_inc_title", { n: r.inc.length }), "", r.inc);
  }

  /* Each missed inspection with its person and Breezeway link. A short list starts open. */
  function missedList(r) {
    var n = r.miss.length, all = Math.max(n, r.insp ? r.insp.missed : 0), go = t("rh_miss_open");
    return fold("rh-miss", r.key + " miss", n < 6, t("rh_miss_title", { n: all }), n < all ? t("rh_miss_part", { n: n, m: all }) : "", r.miss, function (x) {
      return [el("p", { class: "rh-who" }, [t("rh_miss_who") + " ", el("b", { text: x.who || t("rh_miss_none") })]),
        x.url ? el("a", { class: "rh-open", href: x.url, target: "_blank", rel: "noopener noreferrer", "aria-label": go + ", " + x.unit, text: go }) : null];
    });
  }

  function summary(d) {
    return el("ul", { class: "rh-summary", "aria-label": t("rh_summary") }, COLORS.map(function (c) {
      var n = d.regions.filter(function (r) { return r.color === c; }).length;
      return el("li", { class: "rh-sum rh-c-" + c, "data-color": c }, [
        shape(c, "rh-sum-shape"),
        el("span", { class: "rh-sum-n", text: String(n) }),
        el("span", { class: "rh-sum-label", text: colorName(c) })
      ]);
    }));
  }

  var ORDER = { red: 0, yellow: 1, green: 2 };

  function pathSection(d, all) {
    var list = d.regions.slice().sort(function (a, b) {
      return ORDER[a.color] - ORDER[b.color] || a.score - b.score;
    });
    return el("section", { class: "rh-path", "aria-labelledby": "rh-path-h" }, [
      el("h2", { id: "rh-path-h", class: "rh-h2", text: t("rh_path_title") }),
      all ? el("p", { class: "rh-muted", text: t("rh_path_sub") }) : null,
      el("ol", { class: "rh-path-list" }, list.map(function (r) {
        var steps = stepsOf(r);
        return el("li", { class: "rh-step rh-c-" + r.color, "data-region": r.key }, [
          el("div", { class: "rh-step-head" }, [
            el("h3", { class: "rh-step-name", text: r.region }),
            badge(r.color),
            el("span", { class: "rh-step-score", text: t("rh_score") + " " + r.score })
          ]),
          el("p", { class: "rh-step-kind", text: t(r.color === "green" ? "rh_keep_green" : "rh_to_green") }),
          steps.length ? el("ul", { class: "rh-step-items" }, steps.map(function (s) { return el("li", { class: "rh-item", text: s }); }))
            : el("p", { class: "rh-muted", text: t("rh_no_steps") })
        ]);
      }))
    ]);
  }

  function legend(d) {
    var row = function (c, text) {
      return el("li", { class: "rh-leg-row" }, [badge(c), el("span", { text: text })]);
    };
    return el("section", { class: "rh-legend", "aria-labelledby": "rh-legend-h" }, [
      el("h2", { id: "rh-legend-h", class: "rh-h2", text: t("rh_legend_title") }),
      el("ul", { class: "rh-leg-colors" }, [
        row("green", t("rh_legend_green", { g: d.green })),
        row("yellow", t("rh_legend_yellow", { y: d.yellow, g1: d.green - 1 })),
        row("red", t("rh_legend_red", { y: d.yellow }))
      ]),
      el("p", { text: t("rh_legend_start", { n: d.window }) }),
      el("ul", { class: "rh-leg-levers" }, LEVERS.slice(0, 4).map(function (k) {
        return el("li", null, [el("strong", { text: t("rh_lv_" + k) + ": " }),
          el("span", { text: t(k === "inspections" ? "rh_legend_insp" : "rh_legend_lever", { per: RULES.levers[k][0], max: RULES.levers[k][1] }) })]);
      }).concat([
        el("li", null, [el("strong", { text: t("rh_lv_staffing") + ": " }), el("span", { text: t("rh_legend_tight", { n: RULES.tight }) + " " + t("rh_legend_under") })])
      ])),
      el("p", { class: "rh-muted", text: t("rh_legend_slack", { n: d.window }) })
    ]);
  }

  function when(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return "";
    try {
      return d.toLocaleString(lang() === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", year: "numeric",
        hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
    } catch (e) {
      return iso.slice(0, 10);
    }
  }

  /* The staffing buttons: owner only. */
  function owner() {
    var w = P.state.dash && P.state.dash.worker_status;
    return !!(w && w.owner === true);
  }

  function staffToggle(r) {
    if (!owner()) return null;
    var saving = V.saving === r.key;
    var box = el("div", { class: "rh-staff", role: "group", "aria-label": t("rh_staff_for", { region: r.region }) },
      SET_STAFF.map(function (s) {
        var on = r.staffing === s || (s === "staffed" && r.staffing === "ok");
        return el("button", { type: "button", class: "rh-staff-btn", "data-staff": s, "aria-pressed": on ? "true" : "false",
          disabled: !!V.saving, text: t("rh_st_" + s), on: { click: function () { if (!on) setStaff(r.key, s); } } });
      }));
    var msg = saving ? t("rh_staff_saving") : V.staffErr === r.key ? t("rh_staff_err") : "";
    return el("div", { class: "rh-staff-wrap" }, [box,
      el("p", { class: "rh-staff-msg", role: "status", text: msg })]);
  }

  function setStaff(key, staffing) {
    if (!V || V.saving) return;
    var token = P.state.token, was = V;
    V.saving = key;
    V.staffErr = "";
    P.render();
    P.api("region_health_set_staffing", { token: token, region: key, staffing: staffing }).then(function (res) {
      if (V !== was || token !== P.state.token) return;
      V.saving = "";
      if (res && res.ok && Array.isArray(res.regions)) {
        V.seq++;
        V.data = clean(res);
        V.offline = false;
        V.at = Date.now();
      } else if (signedOut(res)) return;
      else V.staffErr = key;
      P.render();
      var b = doc.querySelector('.rh-card[data-region="' + key + '"] .rh-staff-btn[aria-pressed="true"]');
      if (b) b.focus();
    });
  }

  /* ---- The screen ---- */

  function screen() {
    if (!V || V.token !== P.state.token || V.region !== myRegion()) {
      V = blank();
      load();
    } else if (!V.busy && V.at && Date.now() - V.at > STALE_MS) {
      load();
    }
    var d = V.data, scope = d && sees(d), all = scope === "all";
    var parts = [
      el("div", { class: "page-head" }, [P.backButton("home"), el("h1", { id: "rh-h1", tabindex: "-1", text: t("rh_title") })]),
      all ? el("p", { class: "rh-sub", text: t("rh_sub") }) : null
    ];
    if (!d) {
      parts.push(el("div", { role: "status", class: "rh-wait" }, [
        el("span", { class: "sr-only", text: t("rh_loading") }),
        el("div", { class: "skeleton rh-skel", "aria-hidden": "true" }),
        el("div", { class: "skeleton rh-skel", "aria-hidden": "true" })
      ]));
      return el("div", { class: "rh" }, parts);
    }
    var again = function () { return P.retry(function () { V.offline = false; load(); P.render(); }); };
    if (!scope || !d.regions.length) {
      parts.push(P.msgBox("info", "alert", t(scope ? "rh_none" : "rh_no_load")), scope ? null : again());
      return el("div", { class: "rh" }, parts);
    }
    var stamp = when(d.updated);
    parts.push(el("div", { class: "rh-meta" }, [
      stamp ? el("span", { class: "rh-chip", text: t("rh_updated", { date: stamp }) }) : null,
      el("span", { class: "rh-chip", text: t("rh_window", { n: d.window }) }),
      d.sample ? el("span", { class: "rh-chip rh-chip-sample", text: t("rh_sample") }) : null
    ]));
    if (d.sample) {
      parts.push(el("div", { class: "rh-sample-note" }, [
        P.msgBox("info", V.offline ? "wifiOff" : "alert", t(V.offline ? "rh_sample_offline" : "rh_sample_note")),
        V.offline ? again() : null
      ]));
    }
    if (all) parts.push(summary(d));
    var names = d.regions.map(function (r) { return r.region; });
    var grid = el("ul", { class: "rh-grid" + (V.swept || P.reduced() ? "" : " rh-sweep"), "aria-label": t("rh_regions") },
      d.regions.map(function (r) { return card(r, d); }));
    V.swept = true;
    parts.push(el("section", { class: "rh-regions", "aria-labelledby": "rh-regions-h" }, [
      el("h2", { id: "rh-regions-h", class: "rh-h2" + (all ? " sr-only" : ""),
        text: t(all ? "rh_regions" : names[1] ? "rh_mine_n" : "rh_mine", { r: names.join(" & ") }) }), grid]));
    parts.push(el("div", { class: "rh-lower" }, [pathSection(d, all), legend(d)]));
    return el("div", { class: "rh" + (all ? "" : " rh-mine") }, parts);
  }

  root.CCCRH = {
    screen: function () {
      P = P || root.CCCPortal;
      return screen();
    },
    reset: function () { V = null; },
    /* For tests/web/regionhealth.html. */
    sample: function () { return SAMPLE.slice(); }
  };
})(window);
