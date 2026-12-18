/* CCC Team Portal "Cleaning kit" screen, lazily loaded with supplies_i18n.js and supplies.css.
 *
 * v2 (0.5.4-8), from Cristy Bartley's review: Pink Pinalen beside Pinalen, Fabuloso banned,
 * one abrasive paste required, both Bar Keeper's Friend forms, Windex or Sprayway, the Weiman
 * spray named, three oven choices, Dawn dish soap required, cleaning vinegar, three mold
 * removers, the official cloth colors, and no trash bags or foil.
 *
 * The rules this screen keeps, the same ones Core values keeps:
 *   * It needs nothing from the backend and nothing from the dashboard. "supplies" is not in
 *     DATA_ROUTES, so a dashboard that fails cannot stop it. A phone with no signal that has the
 *     bundle already shows the whole screen. Pictures load lazily, card by card, as they scroll in.
 *   * It writes nothing to phone storage and holds nothing about the person, so there is nothing
 *     to clear when the next person signs in on the same phone.
 *   * Every word comes from supplies_i18n.js. There are no words in this file.
 *   * No prices anywhere. Cleaners see products, never what anything costs or what a client pays.
 *   * Amazon links are plain anchors with target _blank and rel "noopener noreferrer", exactly
 *     what the core externalLink() builds. externalLink is not handed to bundles on CCCPortal,
 *     so the same three attributes are set here rather than reaching into the core bundle.
 */
(function (root) {
  "use strict";

  var P = null;

  var CATEGORIES = ["protection", "cloths", "products", "tools", "floors", "unit"];

  /* Cristy's official cloth colors, in the order she gave them. */
  var COLORS = [
    {"id": "yellow", "swatch": ["#E3B92B"]},
    {"id": "green", "swatch": ["#3E8E4F"]},
    {"id": "blue", "swatch": ["#2E7FB8"]},
    {"id": "orange", "swatch": ["#E8742A"]}
  ];

  /* A group is one requirement with accepted options. The tag lives on the group, not on each card,
     so a cleaner does not read two Required tags and buy both. */
  var GROUPS = {
    apc: "required",
    paste: "required",
    bkf: "required",
    glass: "required",
    oven: "required",
    mold: "pick"
  };

  var ITEMS = [
    {"n": 1, "cat": "protection", "tag": "required", "img": "img/supplies/01-gloves.webp", "url": "https://www.amazon.com/dp/B08MCKD7ZW", "safety": false},
    {"n": 2, "cat": "cloths", "tag": "required", "img": "img/supplies/02-microfiber-cloths.webp", "url": "https://www.amazon.com/dp/B08LN4MVSH", "safety": false},
    {"n": 3, "cat": "cloths", "tag": "required", "img": "img/supplies/03-lycra-cloths.webp", "url": "https://www.amazon.com/dp/B092MG5R9D", "safety": false},
    {"n": 4, "cat": "tools", "tag": "required", "img": "img/supplies/04-scraper.webp", "url": "https://www.amazon.com/dp/B0CZDWV5QG", "safety": false},
    {"n": 5, "cat": "tools", "tag": "required", "img": "img/supplies/05-steel-wool.webp", "url": "https://www.amazon.com/dp/B0014CM2FY", "safety": false},
    {"n": 6, "cat": "tools", "tag": "required", "img": "img/supplies/06-sponges.webp", "url": "https://www.amazon.com/dp/B0043P0E2M", "safety": false},
    {"n": 7, "cat": "products", "tag": "required", "img": "img/supplies/07-bleach-spray.webp", "url": "https://www.amazon.com/dp/B003JXR45Y", "safety": true},
    {"n": 8, "cat": "tools", "tag": "required", "img": "img/supplies/08-spray-bottle.webp", "url": "https://www.amazon.com/dp/B0BHP21PD9", "safety": false},
    {"n": 9, "cat": "products", "tag": "required", "group": "apc", "img": "img/supplies/09-pinalen.webp", "url": "https://www.amazon.com/dp/B0DP5Z65RK", "safety": false},
    {"n": 34, "cat": "products", "tag": "required", "group": "apc", "img": "img/supplies/34-pink-pinalen.webp", "url": "https://www.amazon.com/dp/B0D47ZFC12", "safety": false},
    {"n": 10, "cat": "products", "tag": "required", "group": "paste", "img": "img/supplies/10-powerpaste.webp", "url": "https://www.amazon.com/dp/B087QQRGRS", "safety": false},
    {"n": 35, "cat": "products", "tag": "required", "group": "paste", "img": "img/supplies/35-pink-stuff.webp", "url": "https://www.amazon.com/dp/B00DU5SRIY", "safety": false},
    {"n": 11, "cat": "products", "tag": "required", "img": "img/supplies/11-dawn-powerwash.webp", "url": "https://www.amazon.com/dp/B01HJM6AY6", "safety": false},
    {"n": 32, "cat": "products", "tag": "required", "img": "img/supplies/32-dish-soap.webp", "url": "https://www.amazon.com/dp/B0BBPNPZTC", "safety": false},
    {"n": 12, "cat": "products", "tag": "required", "group": "bkf", "img": "img/supplies/12-bar-keepers-friend.webp", "url": "https://www.amazon.com/dp/B000V72992", "safety": true},
    {"n": 36, "cat": "products", "tag": "required", "group": "bkf", "img": "img/supplies/36-bkf-soft-cleanser.webp", "url": "https://www.amazon.com/dp/B01N5WKJU9", "safety": true},
    {"n": 13, "cat": "products", "tag": "required", "group": "glass", "img": "img/supplies/13-glass-cleaner.webp", "url": "https://www.amazon.com/dp/B0CF3BDBL2", "safety": false},
    {"n": 37, "cat": "products", "tag": "required", "group": "glass", "img": "img/supplies/37-sprayway.webp", "url": "https://www.amazon.com/dp/B0002MBV5O", "safety": false},
    {"n": 14, "cat": "products", "tag": "required", "img": "img/supplies/14-stainless-steel-cleaner.webp", "url": "https://www.amazon.com/dp/B073BKYMCK", "safety": false},
    {"n": 15, "cat": "products", "tag": "required", "group": "oven", "img": "img/supplies/15-easy-off.webp", "url": "https://www.amazon.com/dp/B0040ZOQ24", "safety": false},
    {"n": 40, "cat": "products", "tag": "required", "group": "oven", "img": "img/supplies/40-easy-off-blue.webp", "url": "https://www.amazon.com/dp/B09DDFRQ8Q", "safety": false},
    {"n": 16, "cat": "products", "tag": "required", "group": "oven", "img": "img/supplies/16-degreaser.webp", "url": "https://www.amazon.com/dp/B07KFFMHQF", "safety": false},
    {"n": 42, "cat": "products", "tag": "recommended", "img": "img/supplies/42-cleaning-vinegar.webp", "url": "https://www.amazon.com/dp/B071L9QXPK", "safety": true},
    {"n": 43, "cat": "products", "tag": "pick", "group": "mold", "img": "img/supplies/43-concrobium.webp", "url": "https://www.amazon.com/dp/B084CNTQX2", "safety": true},
    {"n": 44, "cat": "products", "tag": "pick", "group": "mold", "img": "img/supplies/44-rmr-86.webp", "url": "https://www.amazon.com/dp/B01N3Y22K4", "safety": true},
    {"n": 45, "cat": "products", "tag": "pick", "group": "mold", "img": "img/supplies/45-tilex.webp", "url": "https://www.amazon.com/dp/B000VDRLEO", "safety": true},
    {"n": 28, "cat": "products", "tag": "recommended", "img": "img/supplies/28-odor-eliminator.webp", "url": "https://www.amazon.com/dp/B086T517RH", "safety": false},
    {"n": 17, "cat": "tools", "tag": "required", "img": "img/supplies/17-squeegee.webp", "url": "https://www.amazon.com/dp/B082XTPD7G", "safety": false},
    {"n": 18, "cat": "tools", "tag": "required", "img": "img/supplies/18-cleaning-brush.webp", "url": "https://www.amazon.com/dp/B09V57X5WM", "safety": false},
    {"n": 19, "cat": "tools", "tag": "required", "img": "img/supplies/19-caddy.webp", "url": "https://www.amazon.com/dp/B07WHM37L6", "safety": false},
    {"n": 20, "cat": "floors", "tag": "required", "img": "img/supplies/20-spin-mop-bucket.webp", "url": "https://www.amazon.com/dp/B00WSWGVZQ", "safety": false},
    {"n": 21, "cat": "floors", "tag": "required", "img": "img/supplies/21-broom-dustpan.webp", "url": "https://www.amazon.com/dp/B071H7FCXB", "safety": false},
    {"n": 22, "cat": "floors", "tag": "required", "img": "img/supplies/22-vacuum.webp", "url": "https://www.amazon.com/dp/B00JH98GR4", "safety": false},
    {"n": 23, "cat": "floors", "tag": "required", "img": "img/supplies/23-vacuum-attachments.webp", "url": "https://www.amazon.com/dp/B0189SCR2S", "safety": false},
    {"n": 24, "cat": "floors", "tag": "required", "img": "img/supplies/24-ocedar-h2pro.webp", "url": "https://www.amazon.com/dp/B0DWCNSYKK", "safety": false},
    {"n": 25, "cat": "tools", "tag": "recommended", "img": "img/supplies/25-duster.webp", "url": "https://www.amazon.com/dp/B098NRZL3Z", "safety": false},
    {"n": 26, "cat": "tools", "tag": "recommended", "img": "img/supplies/26-magic-eraser.webp", "url": "https://www.amazon.com/dp/B07MF3DY3C", "safety": false},
    {"n": 27, "cat": "tools", "tag": "recommended", "img": "img/supplies/27-pumice-stone.webp", "url": "https://www.amazon.com/dp/B07Q3NYBG1", "safety": false},
    {"n": 29, "cat": "unit", "tag": "recommended", "img": "img/supplies/29-laundry-detergent.webp", "url": "https://www.amazon.com/dp/B0B9YVG4LR", "safety": false},
    {"n": 31, "cat": "cloths", "tag": "recommended", "img": "img/supplies/31-paper-towels.webp", "url": "https://www.amazon.com/dp/B0DQYPYVB6", "safety": false}
  ];

  function fill(s, name) { return String(s).replace("{name}", name); }

  function amazonLink(it, name) {
    var h = P.h, t = P.t;
    return h("a", {
      class: "sk-buy", href: it.url, target: "_blank", rel: "noopener noreferrer",
      "aria-label": fill(t("sk_buy_label"), name)
    }, [h("span", { text: t("sk_buy") })]);
  }

  function photo(it, name) {
    var h = P.h, t = P.t;
    var alt = fill(t("sk_photo_alt"), name);
    var img = P.img(it.img, alt, "sk-photo",
      h("span", { class: "sk-photo sk-photo-missing", role: "img", "aria-label": alt }));
    if (img.tagName === "IMG") { img.loading = "lazy"; img.width = 360; img.height = 360; }
    return img;
  }

  function card(it, inGroup) {
    var h = P.h, t = P.t;
    var k = "sk_" + it.n;
    var name = t(k + "_name");
    var head = [h("h3", { class: "sk-name", text: name })];
    if (!inGroup) head.push(h("span", { class: "sk-tag sk-tag-" + it.tag, text: t("sk_tag_" + it.tag) }));
    var body = [
      h("div", { class: "sk-head" }, head),
      h("p", { class: "sk-use", text: t(k + "_use") })
    ];
    if (it.safety) body.push(h("p", { class: "sk-safety", text: t(k + "_safety") }));
    body.push(amazonLink(it, name));
    return h("li", { class: "sk-card", id: "kit-" + (it.n < 10 ? "0" : "") + it.n }, [
      h("div", { class: "sk-media" }, photo(it, name)),
      h("div", { class: "sk-body" }, body)
    ]);
  }

  function choice(groupId, items) {
    var h = P.h, t = P.t;
    var tag = GROUPS[groupId] || "required";
    var list = h("ul", { class: "sk-choice-list" });
    items.forEach(function (it) { list.appendChild(card(it, true)); });
    return h("li", { class: "sk-choice", id: "kit-group-" + groupId }, [
      h("div", { class: "sk-head" }, [
        h("h3", { class: "sk-choice-title", text: t("sk_group_" + groupId) }),
        h("span", { class: "sk-tag sk-tag-" + tag, text: t("sk_tag_" + tag) })
      ]),
      h("p", { class: "sk-choice-note", text: t("sk_group_" + groupId + "_note") }),
      list
    ]);
  }

  function colors() {
    var h = P.h, t = P.t;
    var list = h("ul", { class: "sk-colors" });
    COLORS.forEach(function (c) {
      var dots = h("span", { class: "sk-dots", "aria-hidden": "true" });
      c.swatch.forEach(function (hex) {
        var dot = h("span", { class: "sk-dot" });
        dot.style.background = hex;
        dots.appendChild(dot);
      });
      list.appendChild(h("li", { class: "sk-color" }, [dots, h("span", { text: t("sk_color_" + c.id) })]));
    });
    return h("section", { class: "sk-panel" }, [
      h("h2", { class: "sk-panel-head", text: t("sk_colors_head") }),
      h("p", { class: "sk-panel-note", text: t("sk_colors_note") }),
      list
    ]);
  }

  function banned() {
    var h = P.h, t = P.t;
    return h("section", { class: "sk-panel sk-ban", role: "note" }, [
      h("h2", { class: "sk-panel-head sk-ban-head", text: t("sk_ban_head") }),
      h("p", { class: "sk-ban-product", text: t("sk_ban_product") }),
      h("p", { class: "sk-panel-note", text: t("sk_ban_body") })
    ]);
  }

  function neverMix() {
    var h = P.h, t = P.t;
    return h("section", { class: "sk-panel sk-warn", role: "note" }, [
      h("h2", { class: "sk-panel-head", text: t("sk_never_head") }),
      h("p", { class: "sk-panel-note", text: t("sk_never_body") })
    ]);
  }

  function groupList(cat) {
    var h = P.h;
    var list = h("ul", { class: "sk-list" });
    var rows = ITEMS.filter(function (it) { return it.cat === cat; });
    var i = 0;
    while (i < rows.length) {
      var it = rows[i];
      if (it.group) {
        var id = it.group;
        var batch = [];
        while (i < rows.length && rows[i].group === id) batch.push(rows[i++]);
        list.appendChild(choice(id, batch));
      } else {
        list.appendChild(card(it, false));
        i++;
      }
    }
    return list;
  }

  function screen() {
    var h = P.h, t = P.t;
    var parts = [
      h("div", { class: "page-head" }, [P.backButton("home"), h("h1", { text: t("sk_title") })]),
      h("p", { class: "sk-intro", text: t("sk_intro") }),
      h("p", { class: "sk-intro sk-legend", text: t("sk_required_note") }),
      banned(),
      colors(),
      neverMix()
    ];
    CATEGORIES.forEach(function (cat) {
      var list = groupList(cat);
      if (!list.childNodes.length) return;
      parts.push(h("section", { class: "sk-group" }, [
        h("h2", { class: "sk-group-head", text: t("sk_cat_" + cat) }),
        list
      ]));
    });
    return h("div", { class: "sk" }, parts);
  }

  root.CCCSupplies = {
    screen: function () {
      P = P || root.CCCPortal;
      return screen();
    }
  };
})(window);
