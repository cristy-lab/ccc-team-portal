/* CCC Team Portal "Payment Statements" screen (0.5.4, payroll phase 1), lazily loaded with
 * pay_i18n.js and pay.css.
 *
 * WHAT THIS SCREEN IS IN PHASE 1: the lock, and nothing behind it yet. A person makes a personal
 * 6 number pay passcode, enters it to open pay, and pay locks again by itself after 10 minutes. The
 * open screen says statements are coming. There is NO pay data anywhere in this file, and no call
 * here can return any (docs/API.md section 17).
 *
 * The rules this screen keeps:
 *   * The pay pass the backend hands back lives in memory only, in V below. It is never written to
 *     phone storage, never put in the address, and it is gone at sign out (reset()), when the page
 *     closes, and when it runs out. The passcode itself is held only while it is being typed and is
 *     wiped from V the moment it is sent.
 *   * Every decision is the backend's. The app shows the passcode rules so a person is not surprised,
 *     but the backend is what refuses a weak passcode, a phone that is not trusted, and a sixth wrong
 *     try. A changed copy of this file cannot open pay.
 *   * The screen closes when the pass runs out: a timer set to the backend's expires_at puts the lock
 *     back, even if the person never touches the phone again.
 *   * pay_unlock and pay_passcode_set are never retried by web/api.js (they are not in
 *     RETRY_ACTIONS), because a retry would count as a second wrong try.
 *   * Every word comes from pay_i18n.js. There are no strings in this file.
 */
(function (root) {
  "use strict";

  var P = null;
  var V = null;
  var timer = 0;

  function blank() {
    return {
      step: "loading",     // loading, off, untrusted, set, unlock, change, open, error
      busy: false,
      msg: null,           // { key, vars, kind: "error" | "info" }
      f: { a: "", b: "", c: "" },
      pass: "",            // the pay pass, memory only
      exp: 0,              // when the pay pass runs out, ms
      lockedUntil: 0,      // too many wrong tries: no tries before this, ms
      checked: false
    };
  }

  function now() { return Date.now(); }

  function stopTimer() {
    if (timer) root.clearTimeout(timer);
    timer = 0;
  }

  /* One timer, for whichever comes next: the pass running out, or the wrong try lock ending. */
  function arm() {
    stopTimer();
    var at = V.step === "open" ? V.exp : V.lockedUntil > now() ? V.lockedUntil : 0;
    if (!at) return;
    timer = root.setTimeout(function () {
      timer = 0;
      if (!V) return;
      if (V.step === "open" && now() >= V.exp - 500) relock("pay_relocked");
      else if (V.lockedUntil && now() >= V.lockedUntil - 500) { V.lockedUntil = 0; V.msg = null; P.render(); }
      else arm();
    }, Math.max(at - now(), 0) + 250);   // at most 15 minutes away, the longest wrong try lock
  }

  function relock(key) {
    V.pass = "";
    V.exp = 0;
    V.checked = false;
    V.step = "unlock";
    V.msg = key ? { key: key, kind: "info" } : null;
    stopTimer();
    P.render();
  }

  function wipe() { V.f = { a: "", b: "", c: "" }; }

  function opened(res) {
    var exp = Date.parse(res.expires_at || "");
    V.pass = String(res.pay_pass || "");
    V.exp = isNaN(exp) ? now() + 600000 : exp;
    V.step = V.pass ? "open" : "unlock";
    V.lockedUntil = 0;
    V.checked = false;
    arm();
  }

  /* What every refusal means for this screen. Returns true when it was handled. */
  function failed(res) {
    var e = (res && res.error) || {};
    var code = e.code || "SERVER";
    var reason = e.reason || "";
    if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") { P.signOut("signin_again"); return true; }
    if (reason === "PAY_OFF") { V.step = "off"; V.msg = null; return true; }
    if (reason === "PHONE_NOT_TRUSTED") { V.step = "untrusted"; V.msg = null; return true; }
    if (reason === "NO_PASSCODE") { V.step = "set"; V.msg = null; return true; }
    if (reason === "PAY_LOCKED") { V.pass = ""; V.exp = 0; V.step = "unlock"; V.msg = { key: "pay_relocked", kind: "info" }; return true; }
    if (code === "RATE_LIMITED" && reason === "PASSCODE_TRIES") {
      V.lockedUntil = now() + (Number(e.retry_after_s) || 900) * 1000;
      V.msg = null;
      arm();
      return true;
    }
    if (code === "BAD_PASSCODE") { V.msg = { key: "pay_err_bad", kind: "error" }; return true; }
    if (code === "VALIDATION") {
      V.msg = { kind: "error", key: reason === "TOO_SIMPLE" ? "pay_err_simple" : reason === "LIKE_PIN" ? "pay_err_pin"
        : reason === "LIKE_CODE" ? "pay_err_code" : "pay_err_format" };
      return true;
    }
    V.msg = { key: code === "NETWORK" ? "pay_err_network" : "pay_err_server", kind: "error" };
    return false;
  }

  /* ---- calls ---- */

  function status() {
    V.busy = true;
    P.api("pay_status", { token: P.state.token }).then(function (res) {
      if (!V) return;
      V.busy = false;
      if (res.ok === true) {
        V.msg = null;
        if (!res.trusted_phone) V.step = "untrusted";
        else if (!res.has_passcode) V.step = "set";
        else {
          V.step = "unlock";
          var s = Number(res.locked_s) || 0;
          if (s > 0) { V.lockedUntil = now() + s * 1000; arm(); }
        }
      } else if (!failed(res)) {
        V.step = "error";
      }
      P.render();
    });
  }

  /* The one pay endpoint of Phase 1. It proves the pass is good, and holds no pay data. */
  function check() {
    V.checked = true;
    P.api("pay_check", { token: P.state.token, pay_pass: V.pass }).then(function (res) {
      if (!V || V.step !== "open") return;
      if (res.ok === true) {
        var exp = Date.parse(res.expires_at || "");
        if (!isNaN(exp)) { V.exp = exp; arm(); }
        return;
      }
      if (failed(res)) P.render();
    });
  }

  function sixDigits(s) { return /^[0-9]{6}$/.test(s); }

  function submitSet() {
    if (V.busy) return;
    var changing = V.step === "change";
    var fresh = V.f.a, again = V.f.b, current = V.f.c;
    if (!sixDigits(fresh) || (changing && !sixDigits(current))) { V.msg = { key: "pay_err_format", kind: "error" }; P.render(); return; }
    if (fresh !== again) { V.msg = { key: "pay_err_mismatch", kind: "error" }; V.f.b = ""; P.render(); return; }
    var body = { token: P.state.token, passcode: fresh };
    if (changing) body.current = current;
    wipe();
    V.busy = true;
    V.msg = null;
    P.render();
    P.api("pay_passcode_set", body).then(function (res) {
      if (!V) return;
      V.busy = false;
      if (res.ok === true) {
        opened(res);
        if (res.changed) V.msg = { key: "pay_changed", kind: "info" };
      } else {
        failed(res);
      }
      P.render();
    });
  }

  function submitUnlock() {
    if (V.busy || V.lockedUntil > now()) return;
    var code = V.f.a;
    if (!sixDigits(code)) { V.msg = { key: "pay_err_format", kind: "error" }; P.render(); return; }
    wipe();
    V.busy = true;
    V.msg = null;
    P.render();
    P.api("pay_unlock", { token: P.state.token, passcode: code }).then(function (res) {
      if (!V) return;
      V.busy = false;
      if (res.ok === true) opened(res);
      else failed(res);
      P.render();
    });
  }

  /* ---- drawing ---- */

  function field(key, label, auto, onEnter) {
    var h = P.h;
    var id = "pay-" + key;
    return h("label", { class: "pay-field", for: id }, [
      h("span", { class: "pay-label", text: label }),
      h("input", {
        id: id, type: "password", inputmode: "numeric", pattern: "[0-9]*", maxlength: "6",
        autocomplete: auto, class: "code-input pay-input", value: V.f[key], disabled: V.busy,
        on: {
          input: function (e) {
            var clean = String(e.target.value || "").replace(/[^0-9]/g, "").slice(0, 6);
            if (clean !== e.target.value) e.target.value = clean;
            V.f[key] = clean;
          },
          keydown: function (e) { if (e.key === "Enter") { e.preventDefault(); onEnter(); } }
        }
      })
    ]);
  }

  function button(label, fn, secondary) {
    return P.h("button", {
      type: "button", class: "btn " + (secondary ? "btn-secondary" : "btn-primary"), disabled: V.busy,
      on: { click: fn }
    }, label);
  }

  function lead(head, body) {
    var h = P.h;
    return [h("h2", { class: "pay-head", text: head }), body ? h("p", { class: "pay-body", text: body }) : null];
  }

  function timeOf(ms) {
    try {
      return new Date(ms).toLocaleTimeString(P.state.lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return new Date(ms).toTimeString().slice(0, 5);
    }
  }

  function body() {
    var t = P.t, h = P.h;
    switch (V.step) {
      case "loading":
        return [h("div", { role: "status" }, P.msgBox("wait", "clock", t("pay_loading")))];
      case "off":
        return [P.msgBox("info", "lock", t("pay_err_off"))];
      case "error":
        return [button(t("pay_retry"), function () { V.step = "loading"; V.msg = null; P.render(); status(); })];
      case "untrusted":
        return lead(t("pay_untrusted_head"), t("pay_untrusted_body"));
      case "set":
        return lead(t("pay_set_head"), t("pay_set_body")).concat([
          field("a", t("pay_new"), "new-password", submitSet),
          field("b", t("pay_again"), "new-password", submitSet),
          button(t("pay_set_btn"), submitSet)
        ]);
      case "change":
        return lead(t("pay_change_head"), t("pay_set_body")).concat([
          field("c", t("pay_current"), "current-password", submitSet),
          field("a", t("pay_new"), "new-password", submitSet),
          field("b", t("pay_again"), "new-password", submitSet),
          button(t("pay_change_btn"), submitSet),
          button(t("pay_cancel"), function () { wipe(); V.msg = null; V.step = "open"; P.render(); }, true)
        ]);
      case "unlock": {
        var waitMs = V.lockedUntil - now();
        var out = lead(t("pay_unlock_head"), t("pay_unlock_body"));
        if (waitMs > 0) {
          out.push(P.msgBox("wait", "clock", t("pay_err_tries", { min: Math.max(1, Math.ceil(waitMs / 60000)) })));
        } else {
          out.push(field("a", t("pay_passcode"), "current-password", submitUnlock), button(t("pay_unlock_btn"), submitUnlock));
        }
        out.push(h("p", { class: "pay-note", text: t("pay_forgot") }));
        return out;
      }
      case "open":
        if (!V.checked) root.setTimeout(check, 0);
        return [
          h("div", { class: "pay-open" }, [
            h("span", { class: "pay-open-icon", "aria-hidden": "true" }, P.icon("lock")),
            h("h2", { class: "pay-head", text: t("pay_open_head") }),
            h("p", { class: "pay-body", text: t("pay_open_body") })
          ]),
          h("p", { class: "pay-note", text: t("pay_open_until", { time: timeOf(V.exp) }) }),
          button(t("pay_lock_now"), function () { relock(null); }),
          h("button", {
            type: "button", class: "link-btn pay-link", disabled: V.busy,
            on: { click: function () { wipe(); V.msg = null; V.step = "change"; P.render(); } }
          }, t("pay_change_link"))
        ];
    }
    return [];
  }

  function screen() {
    if (!V) {
      V = blank();
      status();
    }
    var h = P.h, t = P.t;
    var page = h("div", { class: "pay pay-" + V.step }, [
      h("div", { class: "page-head" }, [P.backButton("home"), h("h1", { text: t("pay_title") })]),
      V.msg ? h("div", { role: V.msg.kind === "error" ? "alert" : "status" }, P.msgBox(
        V.msg.kind === "error" ? "error" : "info",
        V.msg.kind !== "error" ? "info" : P.isOnline() ? "alert" : "wifiOff",
        t(V.msg.key, V.msg.vars))) : null
    ]);
    body().forEach(function (n) { if (n) page.appendChild(n); });
    return page;
  }

  root.CCCPay = {
    screen: function () {
      P = P || root.CCCPortal;
      return screen();
    },
    /* The tests read this. Never the pass and never a passcode, only what the screen is doing. */
    debug: function () {
      if (!V) return null;
      return { step: V.step, busy: V.busy, open: !!V.pass, exp: V.exp, locked: V.lockedUntil > now(), msg: V.msg ? V.msg.key : null };
    },
    /* Sign out, or a new person on this shared phone: the pay pass and anything typed are gone. */
    reset: function () {
      stopTimer();
      V = null;
    }
  };
})(window);
