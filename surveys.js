/* CCC Team Portal Survey answers, lazily loaded with surveys_i18n.js and surveys.css. Owner only.
 *
 * The survey is anonymous: this draws the region, the supervisor and the words, exactly as they were
 * written, and never a guess about who wrote them. Everything is drawn as text and lives in memory only.
 */
(function (root) {
  "use strict";

  var I = root.CCC_I18N, P = null, V = null, route = "";

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }

  function load() {
    if (!V || V.busy) return;
    var was = V, token = P.state.token;
    V.busy = true;
    P.api("surveys_list", { token: token }).then(function (res) {
      if (V !== was || token !== P.state.token) return;
      V.busy = false;
      var code = (res && res.error && res.error.code) || "";
      if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") return P.signOut("signin_again");
      if (res && res.ok) { V.list = arr(res.surveys); V.err = ""; V.stale = false; }
      else if (code === "FORBIDDEN") { V.list = null; V.err = "sv_err_closed"; }
      else if (V.list) V.stale = true;
      else V.err = code === "NETWORK" ? "error_network" : "error_server";
      if (route === "surveys") P.render();
    });
  }

  function card(s) {
    var facts = arr(s.answers).map(function (a) {
      var score = (a.key === "talks" || a.key === "answers") && /^([0-9]|10)$/.test(str(a.answer));
      return el("div", { class: "sv-row" + (score ? " sv-score" : "") }, [
        el("dt", { text: a.key ? t("sv_q_" + a.key) : str(a.question) }),
        el("dd", { class: score && +a.answer <= 5 ? "sv-low" : null, text: score ? t("sv_of10", { n: a.answer }) : str(a.answer) })
      ]);
    });
    return el("li", { class: "sv-card" }, [
      el("p", { class: "sv-when", text: [I.formatLong(str(s.date), P.state.lang) || str(s.date), str(s.region)].filter(Boolean).join(" · ") }),
      el("h2", { class: "sv-who", text: s.supervisor ? t("sv_about", { who: s.supervisor }) : t("sv_no_who") }),
      el("dl", { class: "sv-facts" }, facts)
    ]);
  }

  function page() {
    var who = [];
    V.list.forEach(function (s) { if (s.supervisor && who.indexOf(s.supervisor) < 0) who.push(s.supervisor); });
    var list = V.list.filter(function (s) { return !V.who || s.supervisor === V.who; });
    return [
      P.msgBox("info", "lock", t("sv_anon")),
      V.stale ? P.msgBox("wait", "alert", t("sv_stale")) : null,
      who.length > 1 ? el("label", { class: "sv-field" }, [
        el("span", { text: t("sv_filter") }),
        el("select", { on: { change: function (e) { V.who = e.target.value; P.render(); } } }, [["", t("sv_all")]].concat(who.sort().map(function (w) { return [w, w]; })).map(function (o) {
          var n = el("option", { value: o[0], text: o[1] });
          n.selected = o[0] === V.who;
          return n;
        }))
      ]) : null,
      el("p", { class: "sv-count", role: "status", text: list.length ? t(list.length === 1 ? "sv_count_one" : "sv_count", { n: list.length }) : t("sv_empty") }),
      el("ul", { class: "sv-list" }, list.map(card)),
      el("button", { type: "button", class: "btn btn-secondary", on: { click: load } }, [P.icon("refresh"), el("span", { text: t("sv_refresh") })])
    ];
  }

  root.CCCSurveys = {
    screen: function () {
      P = P || root.CCCPortal;
      route = "surveys";
      if (!V) V = { list: null, who: "", err: "", stale: false, busy: false, fresh: true };
      if (V.fresh) { V.fresh = false; root.setTimeout(load, 0); }
      return el("div", { class: "sv" }, [
        el("div", { class: "page-head" }, [P.backButton("home"), el("h1", { text: t("tile_sv_title") }), el("p", { class: "page-sub", text: t("sv_sub") })])
      ].concat(V.list ? page() : V.err ? el("div", { class: "load-error" }, [P.msgBox("error", "alert", t(V.err)),
        V.err === "sv_err_closed" ? null : P.retry(function () { V.err = ""; P.render(); load(); })]) : P.loading(false)));
    },
    /* Coming back asks again, so a new answer is there. */
    route: function (r) {
      if (r !== "surveys" && route === "surveys" && V) V.fresh = true;
      route = r;
    },
    reset: function () { V = null; }
  };
})(window);
