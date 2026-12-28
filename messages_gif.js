/* CCC Team Portal Messages, GIFs in the group chats (Cristy, December 28, 2026). Loaded before messages.js.
 * A GIF is sent as its GifSnap address, the way the wall sends one in a comment, so the backend is unchanged.
 * Only an address of that one shape is ever drawn. The search and its filter are the ones of the wall. */
(function (root) {
  "use strict";

  var HOST = "https://media.gifsnap.com/", FIND = /https:\/\/media\.gifsnap\.com\/gifs\/([A-Za-z0-9_-]{1,80})\.gif/;
  var ID = /^[A-Za-z0-9_-]{1,80}$/, MAX_PX = 1280;
  var BLOCK = /\b(porn|porno|nsfw|nude|naked|hentai|xxx|sexo|desnudo|desnuda)\b/i;
  var WORDS = {
    add: ["Add a GIF", "Agregar un GIF"], title: ["GIFs", "GIFs"], find: ["Search GIFs", "Buscar GIFs"],
    wait: ["Loading GIFs", "Cargando GIFs"], none: ["No GIFs for that. Try another word.", "No hay GIFs para eso. Pruebe otra palabra."],
    err: ["GIFs could not be loaded. Try again.", "No se pudieron cargar los GIFs. Intente otra vez."],
    again: ["Try again", "Intentar otra vez"], more: ["More GIFs", "Más GIFs"], send: ["Send GIF", "Enviar GIF"],
    back: ["Choose another", "Elegir otro"], gone: ["This GIF is not available.", "Este GIF no está disponible."]
  };

  function idIn(text) { var f = FIND.exec(String(text || "")); return f ? f[1] : ""; }

  function read(answer) {
    var seen = {};
    return (answer && Array.isArray(answer.data) ? answer.data : []).filter(function (g) {
      var id = String((g && g.id) || "");
      if (!ID.test(id) || seen[id] || g.nsfw === true || g.is_nsfw === true || BLOCK.test(String(g.title || ""))) return false;
      if (+g.width > MAX_PX || +g.height > MAX_PX) return false;
      return (seen[id] = true);
    }).map(function (g) { return { id: String(g.id), title: String(g.title || "").trim() }; });
  }

  root.CCCMsgGif = function (x) {
    var doc = root.document, el = x.el, button = x.button;
    function t(k) { return WORDS[k][x.lang() === "es" ? 1 : 0]; }
    function pic(id, small, alt, lost) {
      var i = el("img", { alt: alt || "", decoding: "async", loading: "lazy", src: HOST + (small ? "thumbnails/" + id + ".webp" : "gifs/" + id + ".gif") });
      i.addEventListener("error", function () { lost(i); });
      return i;
    }

    /* The GIF of a message, or null. */
    function node(m) {
      var id = m.erased === true ? "" : idIn(m.text);
      if (!id) return null;
      return el("span", { class: "msg-gif" }, pic(id, false, "GIF", function (i) {
        if (i.parentNode) i.parentNode.replaceChild(el("span", { class: "msg-gone", text: t("gone") }), i);
      }));
    }

    /* The message without the address, for the words under the GIF. */
    function rest(m) {
      if (!idIn(m.text)) return m;
      return { seq: m.seq, from: m.from, state: m.state, lang: m.lang, tr: null, text: String(m.text).replace(FIND, "").trim() };
    }

    function pick(opener, send) {
      var S = { q: "", page: 1, items: [], more: false, turn: 0, timer: 0 };
      var body = el("div", { class: "msg-gif-body" });
      var input = el("input", { type: "search", class: "msg-gif-q", maxlength: "60", placeholder: t("find"), "aria-label": t("find"), autocomplete: "off", enterkeyhint: "search",
        on: { input: function () {
          S.q = input.value.replace(/\s+/g, " ").trim();
          root.clearTimeout(S.timer);
          S.timer = root.setTimeout(function () { load(1); }, 350);
        } } });
      x.open(t("title"), [el("h2", { class: "msg-h2", text: t("title") }), input, body, button("btn btn-secondary", x.t("close"), function () { x.close(); })], opener, " is-sheet is-gif");

      function empty() { while (body.firstChild) body.removeChild(body.firstChild); }
      function line(k) { body.appendChild(el("p", { class: "msg-quiet", role: "status", text: t(k) })); }

      function load(page) {
        var turn = ++S.turn;
        input.hidden = false;
        if (page === 1) { empty(); line("wait"); }
        root.fetch("https://gifsnap.com/api/v1/gifs/" + (S.q ? "search?q=" + encodeURIComponent(S.q) + "&" : "trending?") + "page=" + page + "&limit=18",
          { credentials: "omit", cache: "no-store" }).then(function (r) {
          if (!r.ok) throw new Error("gif");
          return r.json();
        }).then(function (a) {
          if (turn !== S.turn) return;
          S.page = page;
          S.items = (page === 1 ? [] : S.items).concat(read(a).filter(function (g) { return page === 1 || !S.items.some(function (o) { return o.id === g.id; }); }));
          S.more = !!(a && a.pagination && a.pagination.has_next);
          grid();
        }).catch(function () {
          if (turn !== S.turn) return;
          empty();
          line("err");
          body.appendChild(button("btn btn-secondary", t("again"), function () { load(1); }));
        });
      }

      function grid() {
        empty();
        input.hidden = false;
        if (!S.items.length) return line("none");
        body.appendChild(el("ul", { class: "msg-gif-grid" }, S.items.map(function (g) {
          return el("li", null, button("msg-gif-cell", pic(g.id, true, "", function (i) {
            if (i.getAttribute("data-full")) { var li = i.closest("li"); if (li) li.hidden = true; return; }
            i.setAttribute("data-full", "1");
            i.src = HOST + "gifs/" + g.id + ".gif";
          }), function () { chosen(g); }, { "aria-label": "GIF: " + (g.title || "GIF") }));
        })));
        if (S.more) body.appendChild(button("link-btn", t("more"), function () { load(S.page + 1); }));
      }

      /* One more tap before it goes to the whole group. */
      function chosen(g) {
        empty();
        input.hidden = true;
        var yes = button("btn btn-primary", t("send"), function () {
          x.close();
          send(HOST + "gifs/" + g.id + ".gif");
        });
        body.appendChild(el("div", { class: "msg-gif is-big" }, pic(g.id, false, g.title || "GIF", function () { yes.disabled = true; line("gone"); })));
        body.appendChild(yes);
        body.appendChild(button("btn btn-secondary", t("back"), grid));
        yes.focus();
      }

      load(1);
    }

    function add(onClick) { return button("msg-icon msg-gif-add", el("span", { "aria-hidden": "true", text: "GIF" }), onClick, { "aria-label": t("add"), "data-k": "gif" }); }

    return { node: node, rest: rest, pick: pick, add: add, read: read };
  };
})(window);
