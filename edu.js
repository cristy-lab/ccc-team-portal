/* CCC Team Portal Education screens (the Trainings tile).
 *
 * This file and web/edu_i18n.js and web/edu.css are the Education bundle. They are fetched the
 * first time someone opens Trainings, so sign in and home never pay for them (README, "Size
 * budgets"). web/app.js loads them and hands over through window.CCCPortal. In the Apps Script
 * build there are no files to fetch, so tools/build_gas_html.py inlines all three instead.
 *
 * Privacy, the rules this file keeps (docs/API.md section 13):
 *   * The answer key never reaches the phone. The pack file has no correct answer, no
 *     explanation and no pass mark, and the server scores every submission.
 *   * Answers live in memory for one attempt and are dropped as soon as the server answers.
 *     A score is on screen and nowhere else. Nothing about a quiz is ever written to storage.
 *   * A person only ever sees their own list, which the backend builds for their token.
 *
 * Security: like web/app.js, everything from the API or a pack file goes into the page with
 * textContent, never as an HTML string.
 *
 * New in 0.3.4 (docs/API.md 13.2 and 13.12):
 *   * Lesson text may hold {{OFFICE_PHONE}} and {{SUPERVISOR_PHONE}}. They are filled in here, as
 *     the words are drawn, from the contact the dashboard sent for this person, as a tap to call
 *     link. With no number they read "the office" or "your supervisor". The pack itself never
 *     holds a phone number, and the quiz and the grading never depend on a token.
 *   * Text wrapped in a pair of ** is drawn bold.
 *   * A draft somebody was named in to preview carries a "Preview, only you can see this" label on
 *     every screen, and its result says that it does not count.
 *   * The questions, and the choices of each question, are shuffled once per attempt (13.2), so
 *     the place of a right answer cannot be learned. Grading is by id, so nothing else changes.
 *   * A callout may be a list: its first line in the box as the heading, the rest as its bullets.
 *   * The contractor checkpoint (13.7): a notice may name quiz questions a contractor answers
 *     after checking the box. The server says only whether all of them were right, and a miss
 *     shows the notice's own "read the notice again" line and nothing else.
 *
 * New in 0.3.5, the presentation player (docs/API.md 13.2):
 *   * Every screen is a slide: a progress row of small diamonds, a big drawing or video, short text,
 *     the guide's speech bubble, and Back and Next, which swipe and the arrow keys also reach.
 *     Swipe never replaces a button, and nothing moves for someone who asks for less motion.
 *   * Blocks "scene", "say" and "video", and a "layout" per screen (hero, split, full). A guide is
 *     img/edu/characters/<id>/<pose>.svg, so any character works without a code change. Only files
 *     of this site are ever drawn.
 *   * A video is never needed to finish: offline or when it fails, its poster, "Video needs
 *     internet" and its text take its place, and Next always works. It never plays by itself.
 *   * A notice stays plain: the guide only in the stop pose, and no video.
 */
(function (root) {
  "use strict";

  var doc = root.document;
  var P = null; // window.CCCPortal, the app shell
  var H = null; // window.CCCHelpers, its pure helpers
  var I = root.CCC_I18N;

  var STATUS_CHIP = { todo: "chip-new", not_passed: "chip-progress", past_due: "chip-pending", done: "chip-done" };
  var PACK_RETRY = 1; // one reload when the pack on the site no longer matches what the server expects
  var LAYOUTS = { hero: 1, split: 1, full: 1 };
  var POSES = { hello: 1, tip: 1, stop: 1, think: 1, celebrate: 1 };
  var ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  // A pack may only name files of this site, under img/edu/ or videos/. Anything else is not drawn.
  var PATH_RE = /^(img\/edu|videos)\/(?!.*\.\.)[\w.\/-]+$/;
  var CAPTION_NAMES = { en: "English", es: "Español" };
  var SLIDES = { lesson: 1, quiz: 1, result: 1, ack: 1, thanks: 1 };
  var wired = false;
  var endFx = null; // stops the confetti of a finish slide

  /* The app walkthrough on the Trainings list (0.5.4-7). Files of this site, under video/.
     guideFor is the app language the pick belongs to, so a change of English or Español
     on the header starts the matching video again. The element is kept so a redraw of the
     list does not throw away a video that is already playing. */
  var GUIDES = {
    en: { src: "video/team-app-guide-en.mp4", poster: "video/team-app-guide-en-poster.webp" },
    es: { src: "video/team-app-guide-es.mp4", poster: "video/team-app-guide-es-poster.webp" }
  };
  var guideFor = "";
  var guidePick = "";
  var guideVideo = null;

  /* One person taking one training. Memory only: never stored, and dropped on sign out. */
  var view = null;

  function blank() {
    return {
      step: "list",     // list, lesson, quiz, result, ack, thanks
      item: null,       // the row from the trainings list
      pack: null,       // the lesson file
      part: null,       // the variant of the pack this person reads
      sha: "",          // the fingerprint of the bytes this phone actually loaded
      session: "",      // the signed session from training_start, empty when offline
      quiz: null,       // {pass_percent, question_count}
      index: 0,         // which lesson screen, or which question
      answers: {},      // question id to choice id, for this attempt only
      order: null,      // the shuffled order of this attempt's questions and choices
      check: false,     // answering the contractor checkpoint rather than the quiz
      boxed: false,     // the contractor checked the confirmation box
      result: null,     // what the server said about this attempt
      done_on: "",      // the date an acknowledgment was saved
      busy: false,
      msg: null,        // {key, vars, kind}
      offline: false,   // opened from the cache with no session
      tries: 0,         // pack reloads after a fingerprint mismatch
      focus: false,     // move the focus to this screen's heading after it is drawn
      nav: null,        // {next, back} of the slide on screen, for swipe and the arrow keys
      dir: "",          // next or back: the way the next slide comes in
      media: {},        // the video elements of the slide on screen, kept across a redraw
      failed: {},       // videos that could not play
      open: {},         // video text shown or hidden, by video
      cheered: false    // the confetti of this finish slide already ran
    };
  }

  function t(key, vars) {
    return P.t(key, vars);
  }

  function lang() {
    return P.state.lang;
  }

  function text(obj) {
    return H.pickText(obj, lang());
  }

  function shortDate(ymd) {
    return ymd ? I.formatShort(ymd, lang()) : "";
  }

  /* ---- Phone tokens and bold in lesson text ---- */

  var TOKEN_RE = /\{\{(OFFICE_PHONE|SUPERVISOR_PHONE)\}\}/g;
  var TOKENS = {
    OFFICE_PHONE: { field: "office_phone", words: "edu_tok_office" },
    SUPERVISOR_PHONE: { field: "supervisor_phone", words: "edu_tok_supervisor" }
  };

  /* The number behind a token, as "+" and digits, or "" when the dashboard has none. */
  function tokenPhone(name) {
    var contact = P.state.dash && P.state.dash.contact;
    var value = contact && contact[TOKENS[name].field];
    return typeof value === "string" && /^\+[0-9]{8,15}$/.test(value) ? value : "";
  }

  /* +19045550100 reads (904) 555 0100. A number from another country keeps its digits. */
  function phoneText(num) {
    var m = /^\+1([0-9]{3})([0-9]{3})([0-9]{4})$/.exec(num);
    return m ? "(" + m[1] + ") " + m[2] + " " + m[3] : num;
  }

  /* One lesson string as nodes: **bold** drawn bold, and each token as a tap to call link, or as
     "the office" or "your supervisor" when there is no number. With plain it is one string, for a
     heading or a quiz choice, where a link does not belong. A ** with no partner shows as typed. */
  function rich(value, plain) {
    var out = [];
    var said = "";
    var parts = String(value === undefined || value === null ? "" : value).split("**");
    parts.forEach(function (part, i) {
      var bold = i % 2 === 1 && i < parts.length - 1;
      if (i % 2 === 1 && !bold) part = "**" + part;
      var nodes = [];
      var last = 0;
      part.replace(TOKEN_RE, function (whole, name, at) {
        said += part.slice(last, at);
        if (at > last) nodes.push(part.slice(last, at));
        var num = tokenPhone(name);
        var words = num ? phoneText(num) : t(TOKENS[name].words);
        // Words that start a sentence start with a capital letter.
        if (!num && /(^|[.!?]\s+)$/.test(said)) words = words.charAt(0).toUpperCase() + words.slice(1);
        nodes.push(num && !plain ? el("a", { class: "edu-tel", href: "tel:" + num, text: words }) : words);
        said += words;
        last = at + whole.length;
        return whole;
      });
      if (last < part.length) nodes.push(part.slice(last));
      said += part.slice(last);
      if (bold && !plain) out.push(el("strong", null, nodes));
      else out = out.concat(nodes);
    });
    return plain ? out.join("") : out;
  }

  function plainText(value) {
    return rich(value, true);
  }

  /* The owner preview (0.4.2, 13.14). The stand in, OFF THE ROW THAT IS OPEN and never from the
     app, so a row from her own list carries none. web/preview.js stamps it, and says why. */
  function pvAs() {
    return (view.item && view.item.op_as) || undefined;
  }

  function isPreview() {
    return !!(view.item && view.item.preview === true);
  }

  /* The label of a preview: only the people named on its Trainings row can see it. */
  function previewTag() {
    return el("p", { class: "edu-preview" }, [P.icon("info"), el("span", { text: t("edu_preview") })]);
  }

  /* Draw again, and move the focus to the new heading when the screen changed. */
  function go(step, focus) {
    view.step = step;
    view.focus = focus !== false;
    P.render();
  }

  function fail(key, vars) {
    view.msg = { key: key, vars: vars || null, kind: "error" };
  }

  /* ---- Talking to the backend ---- */

  function auth(res) {
    var code = res && res.error && res.error.code;
    if (code === "AUTH_INVALID" || code === "AUTH_EXPIRED") {
      P.signOut("signin_again");
      return true;
    }
    return false;
  }

  /* The message for a refused Education call, and whether the list has to be read again. */
  function problem(res) {
    var err = (res && res.error) || {};
    if (err.code === "NETWORK") return { key: "edu_err_send", back: false };
    if (err.code === "RATE_LIMITED") return { key: "err_rate", back: false };
    if (err.code !== "VALIDATION") return { key: "edu_err_send", back: false };
    if (err.reason === "NOT_ASSIGNED") return { key: "edu_err_gone", back: true };
    // 13.14: in a preview the office is not told, so her own bundle carries that line.
    if (err.reason === "NOT_AVAILABLE") return { key: pvAs() ? "op_err_notready" : "edu_err_notready", back: true };
    if (err.reason === "ALREADY_DONE") return { key: "edu_err_already", back: true };
    if (err.reason === "VERSION_CHANGED" || err.reason === "PACK_CHANGED") return { key: "edu_err_changed", back: true };
    if (err.reason === "SESSION_EXPIRED") return { key: "edu_err_session", back: true };
    if (err.reason === "INCOMPLETE") return { key: "edu_answer_first", back: false };
    if (err.reason === "REQUIRED") return { key: "edu_ack_box_first", back: false };
    return { key: "edu_err_send", back: false };
  }

  /* The list. The home banner and the tile badge read the same answer, so app.js keeps it. */
  function loadList(after) {
    var token = P.state.token;
    if (!token) return;
    view.busy = true;
    P.api("trainings", { token: token }).then(function (res) {
      view.busy = false;
      if (token !== P.state.token) return;
      if (res.ok === true) {
        P.setTrainings(res);
        // The list arrived, so a message saying it could not be loaded goes. Any other message,
        // such as a training that is already finished, is the reason we came back here at all.
        if (view.msg && view.msg.key === "edu_err_list") view.msg = null;
      } else if (!auth(res)) {
        // The list, not one training: the old message told somebody whose internet had dropped
        // that we could not load "this training", above an empty list claiming there are none.
        fail(res.error && res.error.code === "NETWORK" ? "edu_err_list" : "edu_err_send");
      }
      if (after) after(res);
      else {
        // The list is the one screen the app shell does not focus for us, because the route did
        // not change while it was loading. Every other screen moves the focus to its heading.
        if (view.step === "list") view.focus = true;
        P.render();
      }
    });
  }

  /* The lesson file, as the exact bytes this phone loaded. */
  function loadPack(url) {
    var full;
    try {
      full = new root.URL(url, root.location.href).href;
    } catch (e) {
      return Promise.resolve(null);
    }
    if (typeof root.fetch !== "function") return Promise.resolve(null);
    return root.fetch(full, { credentials: "omit", redirect: "follow" }).then(function (res) {
      if (!res || !res.ok) return null;
      return res.text();
    }).then(function (body) {
      if (typeof body !== "string") return null;
      var pack;
      try {
        pack = JSON.parse(body);
      } catch (e) {
        return null;
      }
      return fingerprint(body).then(function (sha) {
        return { pack: pack, sha: sha };
      });
    }).catch(function () {
      return null;
    });
  }

  /* SHA 256 of the pack bytes, so the server is told what this phone really read. Old browsers
     and plain http have no crypto.subtle: then the fingerprint the API gave is sent instead. */
  function fingerprint(body) {
    var subtle = root.crypto && root.crypto.subtle;
    if (!subtle || typeof root.TextEncoder !== "function") return Promise.resolve("");
    try {
      return subtle.digest("SHA-256", new root.TextEncoder().encode(body)).then(function (buf) {
        var out = "";
        new Uint8Array(buf).forEach(function (b) { out += (b < 16 ? "0" : "") + b.toString(16); });
        return out;
      }).catch(function () { return ""; });
    } catch (e) {
      return Promise.resolve("");
    }
  }

  function variantOf(pack, kind) {
    var variants = pack && pack.variants;
    var part = variants && variants[kind === "notice" ? "notice" : "full"];
    if (!part || !Array.isArray(part.screens) || !part.screens.length) return null;
    return part;
  }

  /* Open one training: read the lesson file, then ask the backend for a session. */
  function open(item) {
    if (view.busy) return;
    view.item = item;
    view.pack = null;
    view.part = null;
    view.session = "";
    view.quiz = null;
    view.index = 0;
    view.answers = {};
    view.order = null;
    view.check = false;
    view.boxed = false;
    view.result = null;
    view.offline = false;
    view.msg = null;
    view.media = {};
    view.failed = {};
    view.open = {};
    view.cheered = false;
    view.busy = true;
    P.render();
    loadPack(item.pack_url).then(function (loaded) {
      if (!loaded) {
        view.busy = false;
        fail("edu_err_pack");
        P.render();
        return;
      }
      var part = variantOf(loaded.pack, item.kind);
      if (!part || loaded.pack.training_id !== item.training_id || loaded.pack.version !== item.version) {
        view.busy = false;
        fail("edu_err_changed");
        loadList();
        return;
      }
      view.pack = loaded.pack;
      view.part = part;
      view.sha = loaded.sha || item.pack_sha256;
      start();
    });
  }

  /* training_start. Offline, the lessons still open from the cached file, with no session. */
  function start() {
    var token = P.state.token;
    var item = view.item;
    view.busy = true;
    P.api("training_start", {
      token: token,
      training_id: item.training_id,
      version: item.version,
      pack_sha256: view.sha,
      lang: lang(),
      preview_as: pvAs(),
      client_request_id: P.randomId()
    }).then(function (res) {
      view.busy = false;
      if (token !== P.state.token) return;
      if (res.ok === true) {
        view.session = typeof res.session === "string" ? res.session : "";
        view.quiz = res.training && res.training.quiz ? res.training.quiz : null;
        // The backend decides what is a preview, so the label follows what it said just now.
        if (res.training && typeof res.training.preview === "boolean") item.preview = res.training.preview;
        view.offline = false;
        view.msg = null;
        view.dir = "next";
        go("lesson");
        return;
      }
      if (auth(res)) return;
      var code = res.error && res.error.code;
      if (code === "NETWORK") {
        // The file came out of the cache, so this can still be read. Nothing can be sent yet.
        view.offline = true;
        // A notice has no questions, only a confirmation, so it is never told about answers.
        view.msg = { key: view.item.kind === "notice" ? "edu_offline_read_notice" : "edu_offline_read",
          kind: "info" };
        go("lesson");
        return;
      }
      var p = problem(res);
      // The pack on the site moved on from what the backend expects: read it again, once.
      if (res.error && res.error.reason === "PACK_CHANGED" && view.tries < PACK_RETRY) {
        view.tries++;
        loadList(function () { retryOpen(); });
        return;
      }
      fail(p.key);
      if (p.back) loadList(function () { go("list"); });
      else P.render();
    });
  }

  function retryOpen() {
    // 13.14: a preview retries the same row. The pack moved, the row did not.
    var fresh = pvAs() ? view.item : itemFor(view.item.training_id);
    if (!fresh) {
      fail("edu_err_gone");
      go("list");
      return;
    }
    open(fresh);
  }

  function itemFor(id) {
    var items = listItems();
    for (var i = 0; i < items.length; i++) {
      if (items[i].training_id === id) return items[i];
    }
    return null;
  }

  function listItems() {
    var edu = P.state.edu;
    return edu && Array.isArray(edu.items) ? edu.items : [];
  }

  /* training_submit. The server scores it: this phone never knows a correct answer. */
  function submit() {
    if (view.busy) return;
    var item = view.item;
    var answers = answerList();
    if (!answers.length) {
      showMsg("edu_answer_first");
      return;
    }
    if (!view.session || !P.isOnline()) {
      showMsg("edu_offline_send");
      return;
    }
    var token = P.state.token;
    view.busy = true;
    view.msg = null;
    P.render();
    P.api("training_submit", {
      token: token,
      training_id: item.training_id,
      version: item.version,
      pack_sha256: view.sha,
      session: view.session,
      answers: answers,
      lang: lang(),
      preview_as: pvAs(),
      client_request_id: P.randomId()
    }).then(function (res) {
      view.busy = false;
      if (token !== P.state.token) return;
      // The answers did their job. They are dropped whatever happened next.
      view.answers = {};
      if (res.ok === true) {
        view.result = res.result || null;
        view.msg = null;
        view.cheered = false;
        loadList(function () {
          view.dir = "next";
          go("result");
        });
        return;
      }
      if (auth(res)) return;
      var p = problem(res);
      fail(p.key === "edu_err_send" && !P.isOnline() ? "edu_offline_send" : p.key);
      if (p.back) loadList(function () { go("list"); });
      else P.render();
    });
  }

  /* training_ack. Only the date is kept: no score, no minutes, no attempt. With a checkpoint the
     answers go too, and the server says only whether every one of them was right. */
  function acknowledge() {
    if (view.busy) return;
    var item = view.item;
    var check = checkpoint();
    var answers = check ? answerList() : null;
    if (answers && !answers.length) {
      showMsg("edu_answer_first");
      return;
    }
    if (!view.session || !P.isOnline()) {
      showMsg("edu_offline_ack");
      return;
    }
    var token = P.state.token;
    var body = {
      token: token,
      training_id: item.training_id,
      version: item.version,
      pack_sha256: view.sha,
      session: view.session,
      acknowledged: true,
      lang: lang(),
      preview_as: pvAs(),
      client_request_id: P.randomId()
    };
    if (answers) body.answers = answers;
    view.busy = true;
    view.msg = null;
    P.render();
    P.api("training_ack", body).then(function (res) {
      view.busy = false;
      if (token !== P.state.token) return;
      // Like the quiz, the answers are dropped whatever happened next.
      view.answers = {};
      if (res.ok === true) {
        view.done_on = typeof res.completed_on === "string" ? res.completed_on : "";
        view.msg = null;
        view.check = false;
        view.cheered = false;
        loadList(function () {
          view.dir = "next";
          go("thanks");
        });
        return;
      }
      if (auth(res)) return;
      if (check && res.error && res.error.reason === "CHECKPOINT_MISSED") {
        // The notice's own line, and nothing about which question it was.
        view.check = false;
        view.index = 0;
        view.msg = { text: check.on_miss, key: "edu_check_missed", kind: "error" };
        go("ack");
        return;
      }
      var p = problem(res);
      fail(p.key === "edu_err_send" && !P.isOnline() ? "edu_offline_ack" : p.key);
      if (p.back) loadList(function () { go("list"); });
      else P.render();
    });
  }

  /* One answer per question of this attempt, in the order shown, or [] while one is missing. */
  function answerList() {
    var questions = quizQuestions();
    var answers = [];
    questions.forEach(function (q) {
      if (view.answers[q.id]) answers.push({ question_id: q.id, choice_id: view.answers[q.id] });
    });
    return questions.length && answers.length === questions.length ? answers : [];
  }

  /* The contractor checkpoint of this notice, or null: which quiz questions to answer, and the
     line a miss shows. */
  function checkpoint() {
    var c = view.item && view.item.kind === "notice" && view.part && view.part.checkpoint;
    return c && Array.isArray(c.question_ids) && c.question_ids.length ? c : null;
  }

  /* The questions of this attempt, in the lesson file's order: the quiz, or on the notice track the
     checkpoint questions, taken by id from the quiz of the same file. */
  function baseQuestions() {
    var part = view.check ? variantOf(view.pack, "course") : view.part;
    var all = part && part.quiz && Array.isArray(part.quiz.questions) ? part.quiz.questions : [];
    if (!view.check) return all;
    var ids = (checkpoint() || { question_ids: [] }).question_ids;
    var out = all.filter(function (q) { return q && ids.indexOf(q.id) !== -1; });
    return out.length === ids.length ? out : [];
  }

  /* 0 to n minus 1 in a random order (Fisher Yates). */
  function shuffled(n) {
    var out = [];
    var i;
    for (i = 0; i < n; i++) out.push(i);
    for (i = n - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var keep = out[i];
      out[i] = out[j];
      out[j] = keep;
    }
    return out;
  }

  /* A new order for a new attempt, as the approved training asks: the questions, and the choices of
     each question. It is kept until the next attempt, so Next, Back, the language button and a
     redraw all keep it. */
  function newOrder() {
    var base = baseQuestions();
    var choices = {};
    base.forEach(function (q) { choices[q.id] = shuffled(Array.isArray(q.choices) ? q.choices.length : 0); });
    view.order = { questions: shuffled(base.length), choices: choices };
  }

  /* The questions of this attempt, in this attempt's order, each with its choices in order too. */
  function quizQuestions() {
    var base = baseQuestions();
    var order = view.order;
    if (!order || order.questions.length !== base.length) return base;
    return order.questions.map(function (n) {
      var q = base[n];
      var list = Array.isArray(q.choices) ? q.choices : [];
      var idx = order.choices[q.id];
      if (!idx || idx.length !== list.length) return q;
      return { id: q.id, prompt: q.prompt, choices: idx.map(function (k) { return list[k]; }) };
    });
  }

  /* Into the questions: a fresh attempt with nothing picked and a new order. */
  function toQuestions(check) {
    view.msg = null;
    view.check = check;
    view.index = 0;
    view.answers = {};
    view.result = null;
    view.dir = "next";
    newOrder();
    go("quiz");
  }

  function toList() {
    view = blank();
    loadList();
    go("list");
  }

  /* ---- Drawing ---- */

  function el(tag, attrs, kids) {
    return P.h(tag, attrs, kids);
  }

  function head(tag, key, vars) {
    return el(tag, { class: "edu-head", "data-edu-head": "1", text: t(key, vars) });
  }

  function message() {
    if (!view.msg) return null;
    // A line from the lesson file (the checkpoint's miss line) in the language on screen now.
    var body = (view.msg.text && text(view.msg.text)) || t(view.msg.key, view.msg.vars);
    if (view.msg.kind === "info") {
      return el("p", { class: "offline-note", role: "status" }, [P.icon("wifiOff"), el("span", { text: body })]);
    }
    return el("div", { class: "edu-msg", tabindex: "-1", role: "alert" },
      P.msgBox("error", "alert", body));
  }

  /* A message drawn at the top of a long screen is off the screen of the person who caused it,
     so the focus and the view are taken to it. */
  function focusMsg() {
    var node = doc.querySelector(".edu .edu-msg");
    if (!node) return;
    try {
      node.focus({ preventScroll: true });
    } catch (e) {
      node.focus();
    }
    try {
      node.scrollIntoView({ block: "center" });
    } catch (e) { /* ignore */ }
  }

  /* Draw again for a message, without moving to another step, and take the person to it. */
  function showMsg(key, vars) {
    fail(key, vars);
    P.render();
    Promise.resolve().then(focusMsg);
  }

  /* Takes one message off the screen without redrawing it. Redrawing the quiz would throw the
     focus out of the radio group, which for a keyboard or a screen reader means the first arrow
     key press lands at the top of the page. */
  function clearMsg() {
    if (!view.msg) return;
    view.msg = null;
    var node = doc.querySelector(".edu .edu-msg");
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  function button(cls, label, onClick, disabled) {
    return el("button", { type: "button", class: "btn " + cls, disabled: disabled === true, on: { click: onClick } }, label);
  }

  function spinner() {
    return el("p", { class: "msg-quiet", role: "status" }, [el("span", { class: "spinner", "aria-hidden": "true" }), t("edu_opening")]);
  }

  function appLang() {
    return lang() === "es" ? "es" : "en";
  }

  /* The video language. A header change of English or Español wins over a pill tapped before it. */
  function activeGuideLang() {
    var app = appLang();
    if (guideFor !== app) {
      guideFor = app;
      guidePick = app;
    }
    return guidePick === "es" ? "es" : "en";
  }

  /* Pause, point the same element at the other file, and load it. A matching file is left alone. */
  function applyGuide(video, which) {
    var g = GUIDES[which];
    if (!video || !g || video.getAttribute("data-src") === g.src) return;
    video.pause();
    video.setAttribute("poster", g.poster);
    video.setAttribute("src", g.src);
    video.setAttribute("data-src", g.src);
    video.load();
  }

  function markGuidePills(which) {
    var pills = doc.querySelectorAll(".edu-guide-pill");
    for (var i = 0; i < pills.length; i++) {
      pills[i].setAttribute("aria-pressed", pills[i].getAttribute("data-guide-lang") === which ? "true" : "false");
    }
  }

  /* The two pills switch the video on the card. They do not change the language of the app. */
  function chooseGuide(which) {
    if (!GUIDES[which]) return;
    guideFor = appLang();
    guidePick = which;
    applyGuide(guideVideo, which);
    markGuidePills(which);
  }

  function ensureGuideVideo(which) {
    var g = GUIDES[which];
    if (!guideVideo) {
      guideVideo = el("video", {
        controls: true, playsinline: true, preload: "metadata",
        poster: g.poster, src: g.src, "data-src": g.src, "aria-label": t("edu_guide_title")
      });
      guideVideo.playsInline = true;
      return;
    }
    guideVideo.setAttribute("aria-label", t("edu_guide_title"));
    applyGuide(guideVideo, which);
  }

  function pauseGuide() {
    if (guideVideo && !guideVideo.paused) guideVideo.pause();
  }

  function resetGuide() {
    if (guideVideo) {
      try { guideVideo.pause(); } catch (e) { /* already gone */ }
      guideVideo.removeAttribute("src");
      try { guideVideo.load(); } catch (e2) { /* ignore */ }
    }
    guideVideo = null;
    guidePick = "";
    guideFor = "";
  }

  /* The walkthrough card at the top of Trainings. The words follow the app language. */
  function guideCard() {
    var which = activeGuideLang();
    ensureGuideVideo(which);
    var langs = el("div", { class: "edu-guide-langs", role: "group", "aria-label": t("edu_guide_langs") });
    ["en", "es"].forEach(function (code) {
      langs.appendChild(el("button", {
        type: "button", class: "edu-guide-pill", lang: code, "data-guide-lang": code,
        "aria-pressed": code === which ? "true" : "false",
        text: t(code === "en" ? "edu_guide_en" : "edu_guide_es"),
        on: { click: function () { chooseGuide(code); } }
      }));
    });
    var frame = el("div", { class: "edu-guide-frame" });
    frame.appendChild(guideVideo);
    return el("section", { class: "edu-guide", "aria-labelledby": "edu-guide-title" }, [
      el("h2", { class: "edu-guide-title", id: "edu-guide-title", text: t("edu_guide_title") }),
      el("p", { class: "edu-guide-sub", text: t("edu_guide_sub") }),
      langs,
      frame
    ]);
  }

  /* The list of trainings for this person. */
  function listScreen() {
    var guide = guideCard();
    var edu = P.state.edu;
    var items = listItems();
    // What home saved on the phone is the banner alone, so a list is only really here when it
    // carries items. Without this the empty state would claim there is nothing to do while the
    // list was still on its way.
    var ready = !!(edu && Array.isArray(edu.items));
    var parts = [guide, head("h2", "edu_list_head"), el("p", { class: "edu-intro", text: t("edu_intro") })];
    if (!ready && view.busy) return [guide, P.loading(false)];
    // Opening a training is a pack file and a call to the backend, which on a phone is seconds of
    // nothing. The row that is opening says so.
    if (view.busy && view.item) parts.push(spinner());
    if (!items.length) {
      // Only when the list really arrived. Saying there is nothing to do, under a message saying
      // the list could not be loaded, was two wrong things on one screen.
      if (!ready) {
        parts.push(el("div", { class: "btn-row" },
          button("btn-secondary", t("try_again"), function () { loadList(); }, view.busy)));
        return parts;
      }
      parts.push(el("div", { class: "empty" }, [
        el("p", { class: "edu-none-title", text: t("edu_none_title") }),
        el("p", { text: t("edu_none_body") })
      ]));
      return parts;
    }
    var list = el("ul", { class: "edu-list" });
    items.forEach(function (item) {
      list.appendChild(listItem(item));
    });
    parts.push(list);
    return parts;
  }

  function listItem(item) {
    var title = text(item.title);
    var chipKey = "edu_status_" + (STATUS_CHIP[item.status] ? item.status : "todo");
    var meta = [t(item.kind === "notice" ? "edu_notice" : "edu_course")];
    if (item.minutes) meta.push(t("edu_minutes_about", { n: item.minutes }));
    if (item.status === "done" && item.completed_on) meta.push(t("edu_finished_on", { date: shortDate(item.completed_on) }));
    else if (item.due_on) meta.push(t("edu_due", { date: shortDate(item.due_on) }));
    var titleKids = [title];
    if (item.is_new === true) titleKids.push(" ", el("span", { class: "badge", text: t("edu_new") }));
    return el("li", { class: "edu-item" + (item.is_new === true ? " is-new" : "") }, [
      el("div", { class: "edu-item-top" }, [
        el("h3", { class: "edu-item-title" }, titleKids),
        el("span", { class: "chip " + STATUS_CHIP[item.status || "todo"], text: t(chipKey) })
      ]),
      el("p", { class: "edu-item-meta", text: meta.join(" · ") }),
      item.preview === true ? previewTag() : null,
      button("btn-primary edu-open", [
        el("span", { text: t("edu_open") }),
        // The visible word and the title, read once each. Both spans together used to say
        // "Open Open Site safety basics".
        el("span", { class: "sr-only", text: " " + title })
      ], function () { open(item); }, view.busy)
    ]);
  }

  /* ---- Slides (0.3.5) ---- */

  /* A path from the pack, only when it names a file of this site. */
  function path(p) {
    return typeof p === "string" && PATH_RE.test(p) ? p : "";
  }

  /* The guide of this training, from the pack, or "" when it has none (every pack before 0.3.5). */
  function guide() {
    var c = view.pack && view.pack.character;
    return typeof c === "string" && ID_RE.test(c) ? c : "";
  }

  /* The guide in one pose, on its round plate. Decorative: what it says is real text beside it. */
  function figure(pose, cls, who) {
    who = who || guide();
    if (!who || !ID_RE.test(who) || !POSES[pose]) return null;
    var plate = el("span", { class: "edu-char" + (cls ? " " + cls : ""), "aria-hidden": "true" });
    plate.appendChild(el("img", { src: "img/edu/characters/" + who + "/" + pose + ".svg", alt: "", width: "120",
      height: "120", decoding: "async", on: { error: function () { plate.hidden = true; } } }));
    return plate;
  }

  /* The way from one slide to the next: the slide comes in from that side. */
  function turn(step, index, dir) {
    view.dir = dir;
    view.index = index;
    view.msg = null;
    go(step);
  }

  /* One slide: what swipe and the arrow keys do, and the way it comes in. */
  function slide(cls, kids, next, back) {
    view.nav = { next: next || null, back: back || null };
    var motion = view.dir && !(P.reduced && P.reduced()) ? " is-in-" + view.dir : "";
    view.dir = "";
    var node = el("section", { class: "edu-slide " + cls + motion }, kids);
    swipe(node);
    return node;
  }

  /* Back and Next at the foot of a slide, Back first so the order on screen is the order read. */
  function nav(back, next) {
    return el("div", { class: "btn-row edu-nav" }, [back, next]);
  }

  /* True while the page is pinch zoomed in: then a sideways drag pans the page, never a swipe. */
  function zoomed() {
    var vv = root.visualViewport;
    return !!(vv && vv.scale > 1.01);
  }

  /* A swipe to the left is Next and to the right is Back. Never from the edges of the screen (the
     phone's back gesture), on a video (its bar is dragged) or zoomed in (a drag reads the line). */
  function swipe(node) {
    var from = null;
    node.addEventListener("pointerdown", function (e) {
      var w = root.innerWidth || 0;
      from = e.pointerType === "mouse" || e.isPrimary === false || e.clientX < 24 || (w && e.clientX > w - 24) || zoomed() ||
        (e.target && e.target.closest && e.target.closest("video")) ? null : { x: e.clientX, y: e.clientY, at: Date.now() };
    });
    node.addEventListener("pointercancel", function () { from = null; });
    node.addEventListener("pointerup", function (e) {
      var s = from;
      from = null;
      if (!s || !view || !view.nav || view.busy) return;
      var dx = e.clientX - s.x;
      if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(e.clientY - s.y) || Date.now() - s.at > 1000) return;
      var go2 = dx < 0 ? view.nav.next : view.nav.back;
      if (go2) go2();
    });
  }

  /* The left and right arrow keys, like Back and Next. Never inside a field, a choice or a video,
     where the arrows already mean something. */
  function onKey(e) {
    if (!view || !view.nav || view.busy || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var fn = e.key === "ArrowRight" ? view.nav.next : e.key === "ArrowLeft" ? view.nav.back : null;
    var tag = (e.target && e.target.tagName) || "";
    if (!fn || /^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO)$/.test(tag) || !doc.querySelector(".edu-slide") ||
      doc.documentElement.classList.contains("party-open")) return;
    e.preventDefault();
    fn();
  }

  /* Back online with a video that could not play on screen: draw the slide again, so it can. Open
     video text stays open and the focus stays where it was, never thrown to the top of the page. */
  function onOnline() {
    if (!view || view.step !== "lesson" || !doc.querySelector(".edu-video.is-off")) return;
    var a = doc.activeElement;
    var s = doc.querySelector(".edu-slide");
    var had = !!(s && a && s.contains(a));
    var ctl = had ? a.getAttribute("aria-controls") : "";
    var at = had && a.parentNode.classList.contains("edu-nav") ? [].indexOf.call(a.parentNode.children, a) : -1;
    Object.keys(view.open).forEach(function (k) {
      if (/off$/.test(k) && view.open[k] === true) view.open[k.slice(0, -3)] = true;
    });
    view.failed = {};
    P.render();
    if (!had) return;
    var n = (ctl && doc.querySelector('.edu [aria-controls="' + ctl + '"]')) || (at >= 0 && doc.querySelector(".edu-nav").children[at]);
    if (n) n.focus();
    else focusHead();
  }

  function wire() {
    if (wired) return;
    wired = true;
    doc.addEventListener("keydown", onKey);
    root.addEventListener("online", onOnline);
    var vv = root.visualViewport;
    if (vv) vv.addEventListener("resize", function () { doc.documentElement.classList.toggle("edu-zoomed", zoomed()); });
  }

  /* The diamonds, one per screen: the ones passed are filled light, the one on screen is the big
     peach gem. is-on marks every screen reached, as the bar of 0.3.4 did. */
  function steps(i, total, label) {
    var bar = el("div", { class: "edu-steps" + (total > 16 ? " is-many" : ""), "aria-hidden": "true" });
    for (var n = 0; n < total; n++) {
      bar.appendChild(el("span", { class: "edu-step" + (n <= i ? " is-on" : "") + (n === i ? " is-now" : "") }));
    }
    return el("div", { class: "edu-progress" }, [
      // The label introduces the step, so it is read before it and not after.
      el("span", { class: "sr-only", text: t("edu_progress") }),
      label,
      bar
    ]);
  }

  /* One lesson screen as a slide. With a layout, the first drawing or video of the screen is the
     big picture: above the heading (hero, or full, edge to edge), or beside it (split). Without
     one, every block is drawn in order under the heading, exactly like 0.3.4. */
  function lessonScreen() {
    var screens = view.part.screens;
    var total = screens.length;
    var i = Math.min(view.index, total - 1);
    var page = screens[i];
    var last = i === total - 1;
    var course = view.item.kind !== "notice";
    var list = Array.isArray(page.blocks) ? page.blocks : [];
    var layout = LAYOUTS[page.layout] ? page.layout : "";
    var lead = -1;
    for (var k = 0; layout && lead < 0 && k < list.length; k++) {
      if (list[k] && (list[k].type === "scene" || (course && list[k].type === "video"))) lead = k;
    }
    // Only the videos of this slide are kept, so the ones of the slide before stop and go.
    view.kept = view.media;
    view.media = {};
    var next = last ? function () {
      view.msg = null;
      if (course) toQuestions(false);
      else {
        view.dir = "next";
        go("ack");
      }
    } : function () { turn("lesson", i + 1, "next"); };
    var back = i > 0 ? function () { turn("lesson", i - 1, "back"); } : null;
    var title = el("h2", { class: "edu-head", "data-edu-head": "1", text: plainText(text(page.title)) });
    var media = lead >= 0 ? el("div", { class: "edu-media" }, block(list[lead], lead)) : null;
    var split = layout === "split" && media && list[lead].type === "scene";
    return [slide("is-" + (layout || "flow"), [
      // A safety notice is often one screen, where "Step 1 of 1" over one diamond says nothing.
      total > 1 ? steps(i, total, el("p", { class: "edu-step-text", text: t("edu_step", { n: i + 1, total: total }) })) : null,
      // The heading first, so reading on reaches the picture. edu.css still shows the picture on top.
      split ? el("div", { class: "edu-split" }, [title, media]) : title,
      split ? null : media,
      blocks(list, lead),
      nav(back ? button("btn-secondary", t("edu_prev"), back) : null,
        button("btn-primary", t(!last ? "edu_next" : course ? "edu_to_quiz" : "edu_to_ack"), next))
    ], next, back)];
  }

  function blocks(list, skip) {
    var box = el("div", { class: "edu-body" });
    (Array.isArray(list) ? list : []).forEach(function (b, k) {
      var node = k === skip ? null : block(b, k);
      if (node) box.appendChild(node);
    });
    return box;
  }

  function lines(value, tag, cls) {
    var list = el(tag, { class: cls });
    value.forEach(function (line) { list.appendChild(el("li", null, rich(line))); });
    return list;
  }

  function block(b, k) {
    if (!b || typeof b !== "object") return null;
    var notice = view.item && view.item.kind === "notice";
    if (b.type === "scene") return scene(b);
    if (b.type === "say") return say(b, notice);
    // A notice stays short and plain, so it never plays a video.
    if (b.type === "video") return notice ? null : video(b, "s" + view.index + "b" + k);
    var value = b[lang()] !== undefined ? b[lang()] : b.en;
    if (b.type === "steps" && Array.isArray(value)) return lines(value, "ol", "edu-steps-list");
    if (b.type === "callout" && Array.isArray(value)) {
      // A callout list: its first line is the heading in the box, and the rest are its bullets.
      return el("div", { class: "edu-callout" }, [el("p", null, rich(value[0])),
        value.length > 1 ? lines(value.slice(1), "ul", "edu-bullets") : null]);
    }
    if (b.type === "callout") return el("p", { class: "edu-callout" }, rich(value));
    if (Array.isArray(value)) return lines(value, "ul", "edu-bullets");
    return el("p", null, rich(value));
  }

  /* A drawing, with its alt text in the language on screen, or none when it is only decoration.
     Offline and never saved, its words take its place, so nothing it says is lost. */
  function scene(b) {
    var src = path(b.src);
    if (!src) return null;
    var alt = b.decorative === true ? "" : text(b.alt);
    var cap = b.caption ? text(b.caption) : "";
    var fig = el("figure", { class: "edu-scene" });
    fig.appendChild(el("img", { src: src, alt: alt, width: "400", height: "300", decoding: "async", on: { error: function () {
      if (!alt) {
        fig.hidden = true;
        return;
      }
      fig.classList.add("is-missing");
      fig.insertBefore(el("p", { class: "edu-scene-alt", text: alt }), fig.firstChild);
    } } }));
    if (cap) fig.appendChild(el("figcaption", null, rich(cap)));
    return fig;
  }

  /* The guide says one line, as real text in a speech bubble. In a notice, only the stop pose. */
  function say(b, notice) {
    var line = b[lang()] !== undefined ? b[lang()] : b.en;
    if (typeof line !== "string" || !line) return null;
    var pose = notice ? "stop" : b.pose;
    return el("div", { class: "edu-say is-" + (POSES[pose] ? pose : "plain") },
      [figure(pose, "", b.character), el("p", { class: "edu-bubble" }, rich(line))]);
  }

  function clock(s) {
    s = Math.max(0, Math.round(Number(s) || 0));
    return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
  }

  /* A video from this site: the native player, never playing by itself, with captions in both
     languages and its text a tap away. Offline or when it fails: the poster, "Video needs
     internet" and the text, and Next still works. The same element is kept through a redraw of
     the slide (the language button), so it keeps playing where it was. */
  function video(b, key) {
    var src = path(b.src);
    var poster = path(b.poster);
    var title = text(b.title);
    if (!src) return null;
    var off = !!view.failed[key] || !P.isOnline();
    // The text is open whenever the video cannot play, until the person closes it there.
    var slot = off ? key + "off" : key;
    if (off && view.open[slot] === undefined) view.open[slot] = true;
    var shown = view.open[slot] === true;
    var frame = el("div", { class: "edu-video-frame" });
    if (off) {
      if (poster) frame.appendChild(el("img", { class: "edu-poster", src: poster, alt: "", on: { error: function () { this.hidden = true; } } }));
      frame.appendChild(el("p", { class: "edu-video-off", role: "status" }, [P.icon("wifiOff"), el("span", { text: t("edu_video_off") })]));
    } else {
      var v = view.kept && view.kept[key];
      if (!v || v.getAttribute("data-src") !== src) {
        v = el("video", { controls: true, playsinline: true, preload: "metadata", poster: poster || null, src: src, "data-src": src });
        ["en", "es"].forEach(function (l) {
          var track = b.captions && path(b.captions[l]);
          if (track) v.appendChild(el("track", { kind: "captions", srclang: l, label: CAPTION_NAMES[l], src: track, default: l === lang() }));
        });
        v.addEventListener("error", function () { broke(b, key, v); });
      } else {
        // The captions follow the language button, when they are on.
        var tracks = v.textTracks || [];
        var on = false;
        for (var n = 0; n < tracks.length; n++) if (tracks[n].mode === "showing") on = true;
        for (n = 0; on && n < tracks.length; n++) tracks[n].mode = tracks[n].language === lang() ? "showing" : "disabled";
      }
      v.setAttribute("aria-label", title);
      view.media[key] = v;
      frame.appendChild(v);
    }
    var said = b.transcript ? b.transcript[lang()] || b.transcript.en : "";
    var box = el("div", { class: "edu-transcript", id: "edu-vt-" + key, hidden: !shown },
      (Array.isArray(said) ? said : [said]).filter(function (s) { return typeof s === "string"; })
        .map(function (s) { return el("p", null, rich(s)); }));
    var toggle = el("button", { type: "button", class: "link-btn edu-text-btn", "aria-controls": "edu-vt-" + key,
      "aria-expanded": shown ? "true" : "false", text: t(shown ? "edu_video_text_hide" : "edu_video_text_show"),
      on: { click: function () {
        // In place, so the focus stays on this button.
        var now = box.hidden;
        view.open[slot] = now;
        box.hidden = !now;
        toggle.setAttribute("aria-expanded", now ? "true" : "false");
        toggle.textContent = t(now ? "edu_video_text_hide" : "edu_video_text_show");
      } } });
    return el("figure", { class: "edu-video" + (off ? " is-off" : "") }, [
      el("figcaption", { class: "edu-video-head" }, [el("span", { class: "edu-video-title", text: title }),
        el("span", { class: "edu-video-len", text: t("edu_video_len", { time: clock(b.seconds) }) })]),
      frame, toggle, box
    ]);
  }

  /* The video could not play: swap in the poster and the text where it stood, without a redraw. */
  function broke(b, key, v) {
    if (!view) return;
    view.failed[key] = true;
    delete view.media[key];
    var fig = v.parentNode && v.parentNode.parentNode;
    if (!fig || !fig.parentNode) return;
    var had = fig.contains(doc.activeElement);
    var fresh = video(b, key);
    fig.parentNode.replaceChild(fresh, fig);
    if (had) fresh.querySelector(".edu-text-btn").focus();
  }

  /* One question at a time. No choice here is ever marked right or wrong: the server scores it. */
  function quizScreen() {
    var questions = quizQuestions();
    var total = questions.length;
    var i = Math.min(view.index, total - 1);
    var q = questions[i];
    var last = i === total - 1;
    var picked = view.answers[q.id] || "";
    var promptId = "edu-q-" + q.id;
    // The heading carries the question, and the group points at it, so a screen reader reads the
    // question once as the heading and again only as the label of the choices.
    var group = el("fieldset", { class: "edu-choices", "aria-labelledby": promptId });
    (Array.isArray(q.choices) ? q.choices : []).forEach(function (c) {
      group.appendChild(el("label", { class: "choice" }, [
        el("input", {
          type: "radio", name: "edu-" + q.id, value: c.id, checked: picked === c.id,
          on: { change: function () {
            view.answers[q.id] = c.id;
            // Never redraw here: an arrow key moving through the choices fires this, and a redraw
            // would destroy the input that fired it and drop the focus to the top of the page.
            clearMsg();
          } }
        }),
        el("span", { class: "choice-face" }, [P.icon("check"), el("span", { text: plainText(text(c)) })])
      ]));
    });
    var intro = null;
    if (i === 0 && !view.check && view.quiz && view.quiz.pass_percent) {
      intro = el("p", { class: "edu-quiz-intro", text: t("edu_quiz_intro", { n: view.quiz.pass_percent }) });
    } else if (i === 0 && view.offline) {
      // Offline there is no session, so the pass mark never arrived. Say what can be done here.
      intro = el("p", { class: "edu-quiz-intro", text: t("edu_offline_quiz") });
    }
    var next = last ? null : function () {
      if (!view.answers[q.id]) {
        showMsg("edu_answer_first");
        return;
      }
      turn("quiz", i + 1, "next");
    };
    var back = function () {
      view.msg = null;
      view.dir = "back";
      if (i === 0 && view.check) {
        // The checkpoint was reached from the confirmation box, so Back returns there.
        view.check = false;
        go("ack");
      } else if (i === 0) {
        // Back to the lesson screen they were last on, the way the confirmation screen does it,
        // and not to the first one.
        view.index = view.part.screens.length - 1;
        go("lesson");
      } else {
        turn("quiz", i - 1, "back");
      }
    };
    return [slide("is-quiz", [
      // The guide thinks along on the quiz. Never on a contractor's checkpoint: no coaching there.
      el("div", { class: "edu-top" }, [
        steps(i, total, el("p", { class: "edu-qnum", text: t("edu_question", { n: i + 1, total: total }) })),
        view.check ? null : figure("think", "is-small")
      ]),
      intro,
      el("h2", { class: "edu-head edu-prompt", id: promptId, "data-edu-head": "1", text: plainText(text(q.prompt)) }),
      group,
      // The last question is sent only with its button: a swipe or a key never sends answers.
      nav(button("btn-secondary", t("edu_prev"), back, view.busy), last
        // The checkpoint goes with the confirmation, the quiz on its own.
        ? button("btn-primary", view.busy ? t("edu_sending") : t("edu_send"), view.check ? acknowledge : submit, view.busy)
        : button("btn-primary", t("edu_next"), next))
    ], next, view.busy ? null : back)];
  }

  /* The top of a finish slide: the guide celebrating, or thinking after a try that did not pass,
     with the mark beside it. A pack with no guide shows the mark alone, as before. */
  function finishTop(pose, pass) {
    var who = figure(pose, "is-big");
    return el("div", { class: "edu-finish-top" + (who ? " has-char" : "") }, [who,
      el("div", { class: "edu-result-mark " + (pass ? "is-pass" : "is-try") }, P.icon(pass ? "check" : "refresh"))]);
  }

  /* The app's own confetti, once, when someone passes or a contractor confirms. None at all for
     someone who asks for less motion, and it never covers a button: it falls and is gone. */
  function cheer() {
    if (view.cheered || !P.fx || (P.reduced && P.reduced()) || !doc.querySelector(".edu-finish")) return;
    view.cheered = true;
    stopFx();
    var canvas = el("canvas", { class: "edu-fx", "aria-hidden": "true" });
    doc.body.appendChild(canvas);
    var fx = P.fx(canvas);
    fx.resize();
    var top = doc.querySelector(".edu-finish-top");
    var r = top ? top.getBoundingClientRect() : null;
    var x = r ? r.left + r.width / 2 : fx.width() / 2;
    var y = r ? r.top + r.height / 2 : fx.height() / 3;
    fx.burst(x, y, 110, 0, Math.PI * 2, 5, 17);
    var more = root.setTimeout(function () { fx.burst(x, y, 60, -Math.PI * 0.9, -Math.PI * 0.1, 8, 15); }, 260);
    var done = root.setTimeout(stopFx, 5000);
    endFx = function () {
      root.clearTimeout(more);
      root.clearTimeout(done);
      fx.stop();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };
  }

  function stopFx() {
    var f = endFx;
    endFx = null;
    if (f) f();
  }

  /* What the server said. Only the questions that were wrong come back, with no right answer. */
  function resultScreen() {
    var r = view.result || {};
    var passed = r.passed === true;
    // "Almost there" over a score of zero is not true. Anybody who got at least one right is
    // almost there; nobody who got none is.
    var title = passed ? "edu_pass_title" : (r.correct > 0 ? "edu_fail_title" : "edu_fail_title_zero");
    var parts = [
      finishTop(passed ? "celebrate" : "think", passed),
      el("h2", { class: "edu-head edu-result-title", "data-edu-head": "1", text: t(title) }),
      el("p", { class: "edu-score", text: t("edu_score", { correct: r.correct, total: r.total }) }),
      // A preview does not count, so it never says the office has a record of it.
      el("p", { class: "edu-result-body", text: t(isPreview() ? "edu_preview_note" : passed ? "edu_pass_body" : "edu_fail_body") })
    ];
    // Paid time is for taking the training, not for passing it, so the line belongs on both.
    if (r.paid_minutes) {
      parts.push(el("p", { class: "edu-paid" }, [P.icon("clock"),
        el("span", { text: t(passed ? "edu_pass_paid" : "edu_fail_paid", { n: r.paid_minutes }) })]));
    }
    var missed = Array.isArray(r.missed) ? r.missed : [];
    if (missed.length) {
      var list = el("ul", { class: "edu-missed" });
      var questions = quizQuestions();
      missed.forEach(function (m) {
        // The question itself, so "Please look at this again" says what to look at. The server
        // never sends the right answer, and this is the prompt this phone already has.
        var q = questions.filter(function (x) { return x && x.id === m.question_id; })[0];
        list.appendChild(el("li", null, [
          q ? el("p", { class: "edu-missed-q", text: plainText(text(q.prompt)) }) : null,
          m.must_pass === true ? el("p", { class: "edu-must" }, [P.icon("alert"), el("span", { text: t("edu_must_pass") })]) : null,
          el("p", { class: "edu-why" }, rich(text(m.why)))
        ]));
      });
      parts.push(el("h3", { class: "edu-review-head", text: t("edu_review_head") }), list);
    }
    var row = [];
    if (!passed) {
      row.push(button("btn-primary", t("edu_retake"), function () { toQuestions(false); }));
      row.push(button("btn-secondary", t("edu_read_again"), function () {
        view.index = 0;
        view.answers = {};
        view.result = null;
        view.msg = null;
        view.dir = "back";
        go("lesson");
      }));
    }
    row.push(button(passed ? "btn-primary" : "btn-secondary", t("edu_back_list"), toList));
    parts.push(el("div", { class: "btn-row" }, row));
    if (passed) Promise.resolve().then(cheer);
    return [slide("edu-finish" + (passed ? " is-pass" : ""), parts, null, null)];
  }

  /* The acknowledgment a contractor signs. Only the date is stored. Plain, with no guide. */
  function ackScreen() {
    var ack = (view.part && view.part.ack) || {};
    var line = text(ack.text) || t("edu_ack_send");
    var backTo = function () {
      view.msg = null;
      turn("lesson", view.part.screens.length - 1, "back");
    };
    var back = button("btn-secondary", t("edu_prev"), backTo, view.busy);
    if (checkpoint()) {
      // With a checkpoint the confirmation is a box to check, then the questions (13.7).
      return [slide("is-ack", [
        head("h2", "edu_ack_head"),
        el("p", { class: "edu-ack-hint", text: t("edu_ack_hint") }),
        el("div", { class: "edu-choices edu-ack-box" }, el("label", { class: "choice" }, [
          el("input", { type: "checkbox", checked: view.boxed === true, on: { change: function (e) {
            view.boxed = e.target.checked === true;
            clearMsg();
          } } }),
          el("span", { class: "choice-face" }, [P.icon("check"), el("span", { class: "edu-ack-line", text: plainText(line) })])
        ])),
        nav(back, button("btn-primary", t("edu_to_quiz"), function () {
          if (view.boxed !== true) {
            showMsg("edu_ack_box_first");
            return;
          }
          toQuestions(true);
        }, view.busy))
      ], null, view.busy ? null : backTo)];
    }
    return [slide("is-ack", [
      head("h2", "edu_ack_head"),
      el("p", { class: "edu-ack-hint", text: t("edu_ack_hint") }),
      el("p", { class: "edu-ack-text" }, rich(line)),
      // A confirmation is only ever sent with its button, never with a swipe or a key.
      nav(back, button("btn-primary", view.busy ? t("edu_sending") : t("edu_ack_send"), acknowledge, view.busy))
    ], null, view.busy ? null : backTo)];
  }

  function thanksScreen() {
    Promise.resolve().then(cheer);
    return [slide("edu-finish is-pass", [
      finishTop("celebrate", true),
      el("h2", { class: "edu-head edu-result-title", "data-edu-head": "1", text: t("edu_ack_done_title") }),
      el("p", { class: "edu-result-body", text: isPreview() ? t("edu_preview_note_notice")
        : t("edu_ack_done_body", { date: shortDate(view.done_on) }) }),
      el("div", { class: "btn-row" }, button("btn-primary", t("edu_back_list"), toList))
    ], null, null)];
  }

  var STEPS = { list: listScreen, lesson: lessonScreen, quiz: quizScreen, result: resultScreen, ack: ackScreen, thanks: thanksScreen };
  /* Steps with no button of their own to show that something is happening. */
  var QUIET = { lesson: 1, result: 1, thanks: 1 };

  /* Back from the list leaves Trainings. Anywhere else it goes back one step inside it. */
  function backNode() {
    if (view.step === "list") return P.backButton("home");
    return P.h("button", { type: "button", class: "back-btn", on: { click: toList } },
      [P.icon("chevronLeft"), P.h("span", { text: t("edu_back_list") })]);
  }

  function screen() {
    if (!view) view = blank();
    if (view.step !== "list") pauseGuide();
    // A step whose training went away (a language reload, a sign out and back in) starts over.
    if (view.step !== "list" && (!view.item || !view.part)) view = blank();
    view.nav = null;
    if (view.step !== "result" && view.step !== "thanks") stopFx();
    var body;
    try {
      body = STEPS[view.step] ? STEPS[view.step]() : listScreen();
    } catch (e) {
      view = blank();
      fail("edu_err_pack");
      body = listScreen();
    }
    var slides = SLIDES[view.step] === 1;
    var page = P.h("div", { class: "edu edu-" + view.step + (slides ? " is-slides" : "") }, [
      // On a slide the heading of the page is the training itself, small, so the slide has the room.
      P.h("div", { class: "page-head" }, [backNode(), P.h("h1", { text: slides && view.item && text(view.item.title) ||
        t("tile_training_title") })]),
      // Every screen of a preview says so, from the first lesson to the result.
      view.step !== "list" && isPreview() ?
        ((root.CCCPreview && root.CCCPreview.tag(pvAs())) || previewTag()) : null,
      view.busy && QUIET[view.step] ? spinner() : null,
      message()
    ]);
    // Each step hands back a flat list of nodes.
    body.forEach(function (node) {
      if (node) page.appendChild(node);
    });
    if (view.focus) {
      view.focus = false;
      // A microtask, so the screen is already in the page when the focus moves.
      Promise.resolve().then(focusHead);
    }
    return page;
  }

  /* The screen changed inside Trainings, so a screen reader is put on the new heading. The FIRST
     marked node, so a preview's banner, which carries the mark too, is read first (13.14). */
  function focusHead() {
    var node = doc.querySelector(".edu [data-edu-head]");
    if (!node) return;
    node.setAttribute("tabindex", "-1");
    try {
      node.focus({ preventScroll: true });
    } catch (e) {
      node.focus();
    }
    try {
      root.scrollTo(0, 0);
    } catch (e) { /* ignore */ }
  }

  root.CCCEdu = {
    screen: function () {
      if (!P) {
        P = root.CCCPortal;
        H = root.CCCHelpers;
      }
      wire();
      if (!view) {
        view = blank();
        loadList();
      }
      return screen();
    },
    /* Sign out, or a new person on the same phone: nothing about a training stays behind. */
    reset: function () {
      stopFx();
      view = null;
      resetGuide();
    },
    /* 0.4.2: her catalogue opens a row through this same path (13.14). */
    open: open,
    /* For tests: the step and whether an answer is held, never the answers themselves. */
    debug: function () {
      return view ? { step: view.step, index: view.index, answered: Object.keys(view.answers).length, offline: view.offline,
        check: view.check, next: !!(view.nav && view.nav.next), back: !!(view.nav && view.nav.back) } : null;
    }
  };
})(window);
