/* CCC Team Portal Choose your division, lazily loaded with division_i18n.js and division.css.
 * Contract: docs/API.md section 21.
 *
 * Two screens:
 *   #/division   the cleaner's one time picker, shown after sign in while dashboard division.pick
 *                is true: a region, then a supervisor (or I'm not sure), then saved for good.
 *   #/divisions  the office's review, for the office and the owner (dashboard division.review):
 *                every choice, the cleaners still to choose, and Change and Clear.
 *
 * The rules this bundle keeps:
 *   * Only what the backend sends is shown: region names and supervisors as a first name and a last
 *     initial. Nothing else about anybody is ever asked for.
 *   * Every word from the backend is drawn as text, never as HTML, and nothing is written to phone
 *     storage except the dashboard flag the core already saves (division.pick goes false).
 */
(function (root) {
  "use strict";

  var I = root.CCC_I18N, P = null;
  var V = null; // the picker, in memory only
  var R = null; // the review, in memory only

  function t(key, vars) { return P.t(key, vars); }
  function el(tag, attrs, kids) { return P.h(tag, attrs, kids); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(s) { return typeof s === "string" ? s : ""; }
  function code(res) { return res && res.error && res.error.code ? res.error.code : "SERVER"; }
  function authGone(res) {
    var c = code(res);
    if (c !== "AUTH_INVALID" && c !== "AUTH_EXPIRED") return false;
    P.signOut("signin_again");
    return true;
  }
  function errKey(res) {
    var c = code(res);
    if (c === "NETWORK") return "error_network";
    if (c === "VALIDATION") return "dv_err_changed";
    return "error_server";
  }
  function head(title, back) {
    return el("div", { class: "page-head" }, [back || null, el("h1", { id: "dv-h1", tabindex: "-1", text: title })]);
  }
  function focusHead() {
    root.setTimeout(function () {
      var h1 = root.document.getElementById("dv-h1");
      if (h1) h1.focus({ preventScroll: true });
    }, 0);
  }
  function errBox(key, retry) {
    return el("div", { class: "load-error" }, [
      P.msgBox("error", key === "error_network" ? "wifiOff" : "alert", t(key)),
      retry ? P.retry(retry) : null
    ]);
  }
  function wait() { return el("div", { role: "status", class: "dv-wait" }, el("span", { class: "sr-only", text: t("loading") })); }
  function regionOf(list, name) {
    for (var i = 0; i < list.length; i++) if (list[i].region === name) return list[i];
    return null;
  }
  function radio(name, value, label, sub, checked, onPick) {
    return el("label", { class: "choice dv-choice" }, [
      el("input", { type: "radio", name: name, value: value, checked: checked, on: { change: function () { onPick(value); } } }),
      el("span", { class: "choice-face" }, [P.icon("check"), el("span", { class: "dv-face" }, [
        el("span", { text: label }), sub ? el("span", { class: "dv-face-sub", text: sub }) : null
      ])])
    ]);
  }

  /* ================================================================ */
  /* The cleaner's picker                                              */
  /* ================================================================ */

  function pickBlank() {
    return { loaded: false, regions: [], step: 1, region: "", sup: "", busy: false, err: null, hint: null, done: null, seq: 0 };
  }

  /* Not asked any more (answered on another phone, or the office set it): home, and no more asking. */
  function noLongerAsked() {
    var d = P.state.dash;
    if (d && d.division) d.division.pick = false;
    P.saveDash();
    V = null;
    P.go("home", true);
  }

  function loadOptions() {
    var token = P.state.token, mine = ++V.seq, was = V;
    V.busy = true;
    P.api("division_options", { token: token }).then(function (res) {
      if (V !== was || mine !== V.seq || token !== P.state.token) return;
      V.busy = false;
      if (res && res.ok) {
        V.loaded = true;
        V.regions = arr(res.regions).filter(function (r) { return r && typeof r.region === "string" && r.region; });
        if (!V.region && str(res.current_region) && regionOf(V.regions, res.current_region)) V.region = res.current_region;
        if (V.region && !regionOf(V.regions, V.region)) V.region = "";
        V.err = V.err === "dv_err_changed" ? V.err : null;
      } else if (authGone(res)) {
        return;
      } else if (code(res) === "FORBIDDEN") {
        noLongerAsked();
        return;
      } else {
        V.err = errKey(res);
      }
      P.render();
    });
  }

  function save() {
    if (!V || V.busy) return;
    if (V.sup === "") { V.hint = "dv_pick_sup"; P.render(); return; }
    var body = { token: P.state.token, region: V.region };
    if (V.sup === "?") body.not_sure = true;
    else body.supervisor_id = V.sup;
    var was = V;
    V.busy = true;
    V.err = null;
    P.render();
    P.api("division_select", body).then(function (res) {
      if (V !== was) return;
      V.busy = false;
      if (res && res.ok) {
        V.done = res.choice || {};
        var d = P.state.dash;
        if (d && d.division) {
          d.division.pick = false;
          P.saveDash();
          // In memory only: the thank you stays on screen until Go to home.
          d.division.done = true;
        }
        P.render();
        focusHead();
        return;
      }
      if (authGone(res)) return;
      if (code(res) === "FORBIDDEN") { noLongerAsked(); return; }
      V.err = errKey(res);
      if (V.err === "dv_err_changed") {
        // A supervisor or a region went from the list while this screen was open: choose again.
        V.step = 1;
        V.sup = "";
        loadOptions();
      }
      P.render();
    });
  }

  function stepOne() {
    var parts = [
      head(t("dv_title")),
      el("p", { class: "page-sub dv-intro", text: t("dv_intro") })
    ];
    if (V.err) parts.push(errBox(V.err, V.err === "dv_err_changed" ? null : function () { V.err = null; loadOptions(); P.render(); }));
    if (!V.loaded) {
      if (!V.err) parts.push(wait());
      return el("div", { class: "dv" }, parts);
    }
    parts.push(el("fieldset", { class: "dv-set" }, [
      el("legend", null, [el("span", { class: "dv-step", text: t("dv_step", { n: 1 }) }), el("span", { class: "dv-q", text: t("dv_region_q") })]),
      el("div", { class: "choice-grid dv-regions" + (V.hint === "dv_pick_region" ? " is-invalid" : "") }, V.regions.map(function (r) {
        return radio("dv-region", r.region, r.region, "", V.region === r.region, function (v) {
          if (V.region !== v) V.sup = "";
          V.region = v;
          V.hint = null;
          P.render();
        });
      }))
    ]));
    if (V.hint === "dv_pick_region") parts.push(el("p", { class: "field-error", role: "alert" }, [P.icon("alert"), el("span", { text: t(V.hint) })]));
    parts.push(el("div", { class: "btn-row" }, [
      el("button", { type: "button", class: "btn btn-primary", on: { click: function () {
        if (!V.region) { V.hint = "dv_pick_region"; P.render(); return; }
        V.step = 2;
        V.hint = null;
        V.err = null;
        P.render();
        focusHead();
      } } }, [el("span", { text: t("dv_next") }), P.icon("arrowRight")]),
      el("button", { type: "button", class: "link-btn dv-link", on: { click: function () {
        V.region = "";
        V.sup = "?";
        V.step = 2;
        V.hint = null;
        V.err = null;
        P.render();
        focusHead();
      } } }, t("dv_no_region"))
    ]));
    parts.push(el("p", { class: "dv-later" }, el("button", { type: "button", class: "link-btn", on: { click: function () {
      P.divLater();
      V = null;
      P.go("home", true);
    } } }, t("dv_later"))));
    return el("div", { class: "dv" }, parts);
  }

  function stepTwo() {
    var region = regionOf(V.regions, V.region);
    var sups = region ? arr(region.supervisors) : [];
    var options = sups.map(function (s) {
      return radio("dv-sup", s.supervisor_id, str(s.name), "", V.sup === s.supervisor_id, pickSup);
    });
    options.push(radio("dv-sup", "?", t("dv_not_sure"), t("dv_not_sure_sub"), V.sup === "?", pickSup));
    var parts = [
      head(t("dv_title")),
      el("div", { class: "dv-picked" }, [
        el("span", { class: "dv-picked-label", text: t("dv_region") }),
        el("span", { class: "dv-picked-value", text: V.region || t("dv_unknown") }),
        el("button", { type: "button", class: "link-btn", disabled: V.busy, on: { click: function () {
          V.step = 1;
          V.hint = null;
          if (!V.region) V.sup = "";
          P.render();
          focusHead();
        } } }, t("dv_change_region"))
      ])
    ];
    if (V.err) parts.push(errBox(V.err, null));
    var set = [el("legend", null, [el("span", { class: "dv-step", text: t("dv_step", { n: 2 }) }), el("span", { class: "dv-q", text: t("dv_sup_q") })])];
    if (V.region && !sups.length) set.push(el("p", { class: "dv-note", text: t("dv_no_sups", { region: V.region }) }));
    set.push(el("div", { class: "dv-list" + (V.hint === "dv_pick_sup" ? " is-invalid" : "") }, options));
    parts.push(el("fieldset", { class: "dv-set" }, set));
    if (V.hint === "dv_pick_sup") parts.push(el("p", { class: "field-error", role: "alert" }, [P.icon("alert"), el("span", { text: t(V.hint) })]));
    parts.push(P.msgBox("info", "lock", t("dv_once")));
    parts.push(el("div", { class: "btn-row" }, [
      el("button", { type: "button", class: "btn btn-primary", id: "dv-save", disabled: V.busy, "aria-busy": V.busy ? "true" : "false",
        on: { click: save } }, V.busy ? [el("span", { class: "spinner", "aria-hidden": "true" }), el("span", { text: t("dv_saving") })]
        : [P.icon("check"), el("span", { text: t("dv_save") })])
    ]));
    return el("div", { class: "dv" }, parts);
  }
  function pickSup(v) {
    V.sup = v;
    V.hint = null;
    P.render();
  }

  function doneScreen() {
    var c = V.done;
    return el("div", { class: "dv" }, [
      el("div", { class: "dv-done" }, [
        el("span", { class: "dv-done-mark", "aria-hidden": "true" }, P.icon("check")),
        el("h1", { id: "dv-h1", tabindex: "-1", text: t("dv_done_title") }),
        el("p", { text: t("dv_done_body") }),
        el("dl", { class: "dv-sum" }, [
          el("dt", { text: t("dv_region") }), el("dd", { text: str(c.region) || t("dv_unknown") }),
          el("dt", { text: t("dv_supervisor") }), el("dd", { text: c.not_sure ? t("dv_unknown") : str(c.supervisor_name) || t("dv_unknown") })
        ]),
        el("div", { class: "btn-row" }, el("button", { type: "button", class: "btn btn-primary", on: { click: function () {
          var d = P.state.dash;
          if (d && d.division) delete d.division.done;
          V = null;
          P.go("home", true);
        } } }, [el("span", { text: t("dv_home") }), P.icon("arrowRight")]))
      ])
    ]);
  }

  function pickScreen() {
    if (!V) {
      V = pickBlank();
      root.setTimeout(function () { if (V && !V.loaded && !V.busy) loadOptions(); }, 0);
    }
    if (V.done) return doneScreen();
    return V.step === 2 && V.loaded ? stepTwo() : stepOne();
  }

  /* ================================================================ */
  /* The office's review                                               */
  /* ================================================================ */

  function reviewBlank() {
    return { loaded: false, data: null, busy: false, err: null, edit: "", editRegion: "", editSup: "", confirm: "", note: "", seq: 0 };
  }

  function loadReview() {
    var token = P.state.token, mine = ++R.seq, was = R;
    R.busy = true;
    P.api("division_choices", { token: token }).then(function (res) {
      if (R !== was || mine !== R.seq || token !== P.state.token) return;
      R.busy = false;
      if (res && res.ok) {
        R.loaded = true;
        R.err = null;
        R.data = { picker_on: res.picker_on === true, choices: arr(res.choices), waiting: arr(res.waiting), regions: arr(res.regions) };
      } else if (authGone(res)) {
        return;
      } else {
        R.err = code(res) === "FORBIDDEN" ? "dv_err_office" : errKey(res);
      }
      P.render();
    });
  }

  function act(action, body, noteKey, noteVars) {
    if (R.busy) return;
    var was = R;
    R.busy = true;
    R.note = "";
    P.render();
    body.token = P.state.token;
    P.api(action, body).then(function (res) {
      if (R !== was) return;
      R.busy = false;
      if (res && res.ok) {
        R.edit = "";
        R.confirm = "";
        R.note = t(noteKey, noteVars);
        loadReview();
      } else if (authGone(res)) {
        return;
      } else {
        R.err = code(res) === "FORBIDDEN" ? "dv_err_office" : errKey(res);
        if (R.err === "dv_err_changed") loadReview();
      }
      P.render();
    });
  }

  function openEditor(personId, region, supId) {
    R.edit = personId;
    R.confirm = "";
    R.editRegion = region && regionOf(R.data.regions, region) ? region : "";
    R.editSup = supId || "";
    R.note = "";
    P.render();
  }

  function editor(personId, name) {
    var regions = R.data.regions;
    var region = regionOf(regions, R.editRegion);
    var sups = region ? arr(region.supervisors) : [];
    var idR = "dv-er-" + personId, idS = "dv-es-" + personId;
    var regionSel = el("select", { id: idR, class: "dv-select", on: { change: function (e) {
      R.editRegion = e.currentTarget.value;
      R.editSup = "";
      P.render();
    } } }, [el("option", { value: "", text: t("dv_no_region_val") })].concat(regions.map(function (r) {
      var o = el("option", { value: r.region, text: r.region });
      if (r.region === R.editRegion) o.selected = true;
      return o;
    })));
    var supSel = el("select", { id: idS, class: "dv-select", on: { change: function (e) { R.editSup = e.currentTarget.value; } } },
      [el("option", { value: "", text: t("dv_no_sup_yet") })].concat(sups.map(function (s) {
        var o = el("option", { value: s.supervisor_id, text: str(s.name) });
        if (s.supervisor_id === R.editSup) o.selected = true;
        return o;
      })));
    return el("div", { class: "dv-editor" }, [
      el("label", { class: "dv-label", for: idR, text: t("dv_region") }), regionSel,
      el("label", { class: "dv-label", for: idS, text: t("dv_supervisor") }), supSel,
      el("div", { class: "dv-actions" }, [
        el("button", { type: "button", class: "btn btn-primary dv-small", disabled: R.busy, on: { click: function () {
          var body = { person_id: personId, region: R.editRegion };
          if (R.editSup) body.supervisor_id = R.editSup;
          else body.not_sure = true;
          act("division_set", body, "dv_saved", { name: name });
        } } }, t("dv_save_short")),
        el("button", { type: "button", class: "btn btn-secondary dv-small", on: { click: function () { R.edit = ""; P.render(); } } }, t("dv_cancel"))
      ])
    ]);
  }

  function when(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return "";
    return I.formatShort(I.toYMD(d), P.state.lang) || "";
  }

  function choiceCard(c) {
    var name = str(c.display_name);
    var office = c.source === "office";
    var kids = [
      el("div", { class: "dv-card-top" }, [
        el("h3", { class: "dv-name", text: name }),
        el("span", { class: "chip " + (office ? "chip-current" : "chip-new"), text: t(office ? "dv_src_office" : "dv_src_self") })
      ]),
      el("dl", { class: "dv-sum dv-sum-row" }, [
        el("dt", { text: t("dv_region") }), el("dd", { text: str(c.region) || t("dv_unknown") }),
        el("dt", { text: t("dv_supervisor") }), el("dd", { text: c.not_sure || !c.supervisor_name ? t("dv_unknown") : str(c.supervisor_name) })
      ]),
      el("p", { class: "dv-meta", text: t("dv_when", { date: when(c.updated_at || c.chosen_at), name: str(c.updated_by) }) })
    ];
    if (R.edit === c.person_id) {
      kids.push(editor(c.person_id, name));
    } else if (R.confirm === c.person_id) {
      kids.push(el("div", { class: "dv-confirm", role: "group", "aria-label": t("dv_clear") }, [
        el("p", { text: t("dv_clear_q", { name: name }) }),
        el("div", { class: "dv-actions" }, [
          el("button", { type: "button", class: "btn btn-primary dv-small dv-danger", disabled: R.busy, on: { click: function () {
            act("division_clear", { person_id: c.person_id }, "dv_cleared", { name: name });
          } } }, t("dv_yes_clear")),
          el("button", { type: "button", class: "btn btn-secondary dv-small", on: { click: function () { R.confirm = ""; P.render(); } } }, t("dv_cancel"))
        ])
      ]));
    } else {
      kids.push(el("div", { class: "dv-actions" }, [
        el("button", { type: "button", class: "btn btn-secondary dv-small", disabled: R.busy, on: { click: function () {
          openEditor(c.person_id, c.region, c.not_sure ? "" : c.supervisor_id);
        } } }, t("dv_change")),
        el("button", { type: "button", class: "btn btn-secondary dv-small", disabled: R.busy, on: { click: function () {
          R.confirm = c.person_id;
          R.edit = "";
          R.note = "";
          P.render();
        } } }, t("dv_clear"))
      ]));
    }
    return el("li", { class: "dv-card", "data-person": c.person_id }, kids);
  }

  function waitingRow(w) {
    var name = str(w.display_name);
    var kids = [el("div", { class: "dv-card-top" }, [
      el("h3", { class: "dv-name", text: name }),
      el("span", { class: "dv-meta", text: str(w.region) || t("dv_no_region_val") })
    ])];
    if (R.edit === w.person_id) kids.push(editor(w.person_id, name));
    else {
      kids.push(el("div", { class: "dv-actions" }, el("button", { type: "button", class: "btn btn-secondary dv-small", disabled: R.busy,
        on: { click: function () { openEditor(w.person_id, w.region, ""); } } }, t("dv_set"))));
    }
    return el("li", { class: "dv-card dv-card-wait", "data-person": w.person_id }, kids);
  }

  function reviewScreen() {
    if (!R) {
      R = reviewBlank();
      root.setTimeout(function () { if (R && !R.loaded && !R.busy) loadReview(); }, 0);
    }
    var parts = [
      head(t("tile_div_title"), P.backButton("home")),
      el("p", { class: "page-sub dv-intro", text: t("dv_review_intro") })
    ];
    if (R.note) parts.push(el("p", { class: "dv-ok", role: "status" }, [P.icon("check"), el("span", { text: R.note })]));
    if (R.err) parts.push(errBox(R.err, R.err === "dv_err_office" ? null : function () { R.err = null; loadReview(); P.render(); }));
    if (!R.loaded) {
      if (!R.err) parts.push(wait());
      return el("div", { class: "dv dv-review" }, parts);
    }
    var d = R.data;
    if (!d.picker_on) parts.push(P.msgBox("info", "alert", t("dv_off_note")));
    if (d.waiting.length) {
      parts.push(el("h2", { class: "dv-h2", text: t("dv_waiting_h", { n: d.waiting.length }) }));
      parts.push(el("ul", { class: "dv-cards" }, d.waiting.map(waitingRow)));
    }
    parts.push(el("h2", { class: "dv-h2", text: t("dv_choices_h", { n: d.choices.length }) }));
    parts.push(d.choices.length ? el("ul", { class: "dv-cards" }, d.choices.map(choiceCard))
      : el("p", { class: "dv-empty", text: t("dv_none") }));
    return el("div", { class: "dv dv-review" }, parts);
  }

  root.CCCDiv = {
    screen: function (route) {
      P = P || root.CCCPortal;
      return route === "divisions" ? reviewScreen() : pickScreen();
    },
    /* Leaving a screen, or signing out: what it held goes. */
    route: function (name) {
      if (name !== "division") {
        var d = P && P.state.dash;
        if (d && d.division) delete d.division.done;
        V = null;
      }
      if (name !== "divisions") R = null;
    },
    reset: function () { V = null; R = null; },
    // For tests/web/division.html only.
    debug: function () {
      return { pick: V && { step: V.step, region: V.region, sup: V.sup, busy: V.busy, err: V.err, loaded: V.loaded },
        review: R && { edit: R.edit, confirm: R.confirm, busy: R.busy, err: R.err, note: R.note } };
    }
  };
})(window);
