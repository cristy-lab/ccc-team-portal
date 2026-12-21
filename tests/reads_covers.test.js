/* Daily Reads book covers. Run with: node --test tests/reads_covers.test.js
   The screen is a browser file. These tests load the cover lookup it exports. */
var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var rootDir = path.join(__dirname, "..");
var STORE = "ccc.rd.covers";
var MISS_MS = 3 * 24 * 60 * 60 * 1000;
var OL = "https://covers.openlibrary.org/b/id/240727-L.jpg?default=false";
var GB = "https://books.google.com/books/content?id=abc&img=1&zoom=1";

function makeNode(tag) {
  var node = {
    tag: tag,
    attrs: {},
    children: [],
    parentNode: null,
    listeners: {},
    naturalWidth: 0,
    naturalHeight: 0,
    complete: false,
    _src: ""
  };
  node.classList = {
    add: function (c) { node.attrs["on-" + c] = "1"; },
    remove: function (c) { delete node.attrs["on-" + c]; }
  };
  node.setAttribute = function (k, v) { node.attrs[k] = String(v); };
  node.getAttribute = function (k) {
    return Object.prototype.hasOwnProperty.call(node.attrs, k) ? node.attrs[k] : null;
  };
  node.appendChild = function (c) { c.parentNode = node; node.children.push(c); return c; };
  node.removeChild = function (c) {
    var i = node.children.indexOf(c);
    if (i >= 0) node.children.splice(i, 1);
    c.parentNode = null;
  };
  node.addEventListener = function (type, fn) { node.listeners[type] = fn; };
  node.querySelector = function (sel) {
    var i, child, hit;
    for (i = 0; i < node.children.length; i++) {
      child = node.children[i];
      if (sel === ".rd-cover-img" && child.attrs.class === "rd-cover-img") return child;
      if (child.querySelector) {
        hit = child.querySelector(sel);
        if (hit) return hit;
      }
    }
    return null;
  };
  Object.defineProperty(node, "src", {
    configurable: true,
    get: function () { return node._src; },
    set: function (v) { node._src = String(v); }
  });
  return node;
}

function loadReads() {
  var store = {};
  var page = [];
  var window = {
    document: {
      querySelectorAll: function (sel) { return sel === ".rd-cover" ? page.slice() : []; }
    },
    location: { href: "https://portal.example/", origin: "https://portal.example" },
    navigator: { onLine: true },
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[k] = String(v); },
      removeItem: function (k) { delete store[k]; }
    },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    URL: URL,
    AbortController: AbortController,
    fetch: function () { return Promise.reject(new Error("fetch not stubbed")); },
    CCCPortal: {
      h: function (tag, attrs) {
        var node = makeNode(tag);
        if (attrs) {
          Object.keys(attrs).forEach(function (k) {
            var v = attrs[k];
            if (v === null || v === undefined || v === false || k === "on") return;
            if (k === "class") node.attrs.class = v;
            else node.setAttribute(k, v);
          });
        }
        return node;
      }
    }
  };
  window.window = window;
  vm.runInContext(fs.readFileSync(path.join(rootDir, "reads.js"), "utf8"), vm.createContext(window), { filename: "reads.js" });
  window.__store = store;
  window.__page = page;
  return window;
}

function okJson(body) {
  return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(body); } });
}
function httpFail(status) {
  return Promise.resolve({ ok: false, status: status || 429, json: function () { return Promise.resolve({}); } });
}
function wait() { return new Promise(function (resolve) { setTimeout(resolve, 0); }); }

var w = loadReads();
var C = w.CCCReads.covers;

function fresh() {
  w.navigator.onLine = true;
  C.reset();
}
function dump() {
  var raw = w.__store[STORE];
  return raw ? JSON.parse(raw) : null;
}
function seed(raw) {
  fresh();
  w.__store[STORE] = JSON.stringify(raw);
}
function olDoc(title, authors, id, isbns) {
  return { title: title, author_name: authors, cover_i: id, isbn: isbns || [] };
}
function gbItem(title, authors, links) {
  return { volumeInfo: { title: title, authors: authors, imageLinks: links } };
}

test("titles match across subtitles, punctuation, articles, and short names", function () {
  fresh();
  assert.equal(C.rankTitle("Mastery", "Mastery: The Keys to Success and Long-Term Fulfillment"), 2);
  assert.equal(C.rankTitle("Grit", "Grit: The Power of Passion and Perseverance"), 2);
  assert.equal(C.rankTitle("It", "It: A Novel"), 2);
  assert.equal(C.rankTitle("The 48 Laws of Power", "48 Laws of Power"), 3);
  assert.equal(C.rankTitle("Laws of Human Nature", "The Laws of Human Nature"), 3);
  assert.equal(C.rankTitle("It's Not How Good You Are, It's How Good You Want to Be",
    "It\u2019s Not How Good You Are, It\u2019s How Good You Want to Be"), 3);
  assert.equal(C.rankTitle("Good and Great", "Good & Great"), 3);
  assert.equal(C.rankTitle("Anti-Fragile", "Antifragile"), 3);
  assert.equal(C.rankTitle("Power", "The 48 Laws of Power"), 0);
  assert.equal(C.rankTitle("The 48 Laws of Power", "Summary of The 48 Laws of Power"), 0);
  assert.equal(C.rankTitle("The 48 Laws of Power", "The 48 Laws of Power: A Summary"), 0);
  assert.equal(C.rankTitle("The 48 Laws of Power", "The 48 Laws of Power Workbook"), 0);
  assert.equal(C.fold("It\u2019s a book"), "its a book");
});

test("author names match when the surname is short, reversed, or has a suffix", function () {
  fresh();
  assert.equal(C.authorOk("Robert Greene", ["Robert Greene"]), true);
  assert.equal(C.authorOk("Robert Greene Jr.", ["Robert Greene"]), true);
  assert.equal(C.authorOk("Dr. Robert Greene", ["Greene, Robert"]), true);
  assert.equal(C.authorOk("Greene, Robert", ["Robert Greene"]), true);
  assert.equal(C.authorOk("Greene, Robert", ["Robert Kiyosaki"]), false);
  assert.equal(C.authorOk("Ann Lee", ["Lee"]), true);
  assert.equal(C.authorOk("A. Lee", ["Ann Lee"]), true);
  assert.equal(C.authorOk("Li", ["Wei Li"]), true);
  assert.equal(C.authorOk("Ng", ["Celeste Ng"]), true);
  assert.equal(C.authorOk("Robert Greene", "Robert W. Greene"), true);
  assert.equal(C.authorOk("John Smith", ["John Doe"]), false);
});

test("Open Library keeps the real book and every cover address, and skips summaries", function () {
  fresh();
  var urls = C.pickOl("The 48 Laws of Power", "Robert Greene", [
    olDoc("Summary of The 48 Laws of Power", ["Robert Greene"], 11, ["9780000000001"]),
    olDoc("The 48 Laws of Power Workbook", ["Robert Greene"], 22),
    olDoc("48 Laws of Power", ["Greene, Robert"], 48, ["9780140280197", "0140280197", "978-0-14-028019-7"])
  ]);
  assert.ok(urls[0].indexOf("/b/id/48-L.jpg") >= 0);
  assert.ok(urls.some(function (u) { return u.indexOf("/b/isbn/9780140280197-L.jpg") >= 0; }));
  assert.ok(urls.some(function (u) { return u.indexOf("/b/isbn/0140280197-L.jpg") >= 0; }));
  assert.equal(urls.some(function (u) { return u.indexOf("/b/id/11-") >= 0 || u.indexOf("/b/id/22-") >= 0; }), false);

  var mastery = C.pickOl("Mastery", "Robert Greene Jr.", [
    olDoc("Mastery: The Keys to Success and Long-Term Fulfillment", ["Robert Greene"], 240727, ["9780670022030"])
  ]);
  assert.equal(mastery[0], "https://covers.openlibrary.org/b/id/240727-L.jpg?default=false");
  assert.ok(mastery[1].indexOf("9780670022030") >= 0);

  var xisbn = C.pickOl("The Catcher in the Rye", "J. D. Salinger", [
    { title: "The Catcher in the Rye", author_name: ["Salinger, J. D."], isbn: ["0316769487", "080701429X"] }
  ]);
  assert.ok(xisbn.some(function (u) { return u.indexOf("080701429X") >= 0; }));
});

test("Google Books upgrades http, drops the curl edge, and tries a smaller image too", function () {
  fresh();
  var urls = C.pickGb("Deep Work", "Cal Newport", [
    gbItem("Deep Work", ["Someone Else"], { thumbnail: "https://books.google.com/books/content?id=no&img=1" }),
    gbItem("Deep Work: Rules for Focused Success in a Distracted World", ["Cal Newport"], {
      thumbnail: "http://books.google.com/books/content?id=abc&img=1&zoom=1&edge=curl&source=gbs_api",
      small: "http://books.google.com/books/content?id=abc&img=1&zoom=2&edge=curl&source=gbs_api"
    })
  ]);
  assert.equal(urls.length, 2);
  assert.ok(urls[0].indexOf("https://books.google.com/books/content?") === 0);
  assert.ok(urls[0].indexOf("zoom=2") >= 0);
  assert.ok(urls[1].indexOf("zoom=1") >= 0);
  assert.equal(urls[0].indexOf("edge="), -1);
  assert.equal(urls[1].indexOf("edge="), -1);
  assert.equal(C.pickGb("Deep Work", "Cal Newport", [
    gbItem("Deep Work", ["Someone Else"], { thumbnail: "https://books.google.com/books/content?id=no&img=1" })
  ]).length, 0);
});

test("only safe cover hosts are accepted", function () {
  fresh();
  assert.ok(C.safeCover(OL).indexOf("https://covers.openlibrary.org/b/id/240727-") === 0);
  assert.ok(C.safeCover("https://covers.openlibrary.org/b/isbn/9780670022030-L.jpg?default=false"));
  assert.ok(C.safeCover(GB));
  assert.ok(C.safeCover("https://books.google.com/books/publisher/content/images/frontcover/abc"));
  assert.equal(C.safeCover("http://covers.openlibrary.org/b/id/240727-L.jpg"), "");
  assert.equal(C.safeCover("https://user:pass@covers.openlibrary.org/b/id/240727-L.jpg"), "");
  assert.equal(C.safeCover("https://evil.example/b/id/240727-L.jpg"), "");
  assert.equal(C.safeCover("https://books.google.com/books/other?id=abc"), "");
  assert.equal(C.safeCover("https://books.googleusercontent.com/books/content?id=abc"), "");
  assert.equal(C.safeCover("javascript:alert(1)"), "");
});

test("a saved miss from the old cache is looked up again, and a saved picture is kept", function () {
  var hitId = C.id("Deep Work", "Cal Newport");
  var missId = C.id("Mastery", "Robert Greene");
  var softId = C.id("Grit", "Angela Duckworth");
  var bareId = C.id("Dune", "Frank Herbert");
  seed({
    [hitId]: { u: OL, t: Date.now() - 1000 },
    [missId]: { u: "", t: Date.now(), m: MISS_MS },
    [softId]: { u: "", t: Date.now(), m: 12 * 60 * 60 * 1000 },
    [bareId]: { u: "", t: Date.now() }
  });
  assert.equal(C.stored("Deep Work", "Cal Newport"), OL);
  assert.equal(C.stored("Mastery", "Robert Greene"), null);
  assert.equal(C.stored("Grit", "Angela Duckworth"), null);
  assert.equal(C.stored("Dune", "Frank Herbert"), null);
  var saved = dump();
  assert.equal(saved.gen, 2);
  assert.ok(saved.rows[hitId].u.indexOf("/b/id/240727-") >= 0);
  assert.equal(saved.rows[missId], undefined);
  assert.equal(saved.rows[softId], undefined);
  assert.equal(saved.rows[bareId], undefined);
});

test("a miss saved by this version still waits, and an expired one is tried again", function () {
  var id = C.id("Dune", "Frank Herbert");
  seed({ gen: 2, rows: { [id]: { u: "", t: Date.now(), m: MISS_MS } } });
  assert.equal(C.stored("Dune", "Frank Herbert"), "");
  var calls = 0;
  w.fetch = function () { calls += 1; return okJson({ docs: [] }); };
  return C.lookup("Dune", "Frank Herbert").then(function (url) {
    assert.equal(url, "");
    assert.equal(calls, 0);
    seed({ gen: 2, rows: { [id]: { u: "", t: Date.now() - 4 * MISS_MS, m: MISS_MS } } });
    w.fetch = function (url) {
      calls += 1;
      assert.equal(String(url).indexOf("openlibrary.org") >= 0, true);
      return okJson({ docs: [olDoc("Dune", ["Frank Herbert"], 99)] });
    };
    calls = 0;
    return C.lookup("Dune", "Frank Herbert");
  }).then(function (url) {
    assert.ok(url.indexOf("/b/id/99-") >= 0);
    assert.ok(calls >= 1);
  });
});

test("author search misses fall through to the title, and the request carries no token", function () {
  fresh();
  var seen = [];
  w.fetch = function (url, opts) {
    var u = String(url);
    seen.push(u);
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.referrerPolicy, "no-referrer");
    assert.equal(opts.method, "GET");
    assert.equal(u.indexOf("token="), -1);
    assert.equal(u.indexOf("key="), -1);
    assert.ok(!opts.headers || !opts.headers.Authorization);
    if (u.indexOf("openlibrary.org") >= 0) {
      if (u.indexOf("author=") >= 0) {
        return okJson({ docs: [olDoc("Summary of Mastery", ["Robert Greene"], 11)] });
      }
      return okJson({ docs: [olDoc("Mastery", ["Greene, Robert"], 22, ["9780670022030"])] });
    }
    return httpFail(500);
  };
  return C.lookup("Mastery", "Robert Greene").then(function (url) {
    assert.ok(url.indexOf("/b/id/22-") >= 0);
    assert.equal(seen.length, 2);
    assert.ok(seen[0].indexOf("author=") >= 0);
    assert.equal(seen[1].indexOf("author="), -1);
    assert.equal(seen.some(function (u) { return u.indexOf("googleapis.com") >= 0; }), false);
    assert.equal(dump(), null);
  });
});

test("a cover that fails to load tries the next candidate and then Google, and is not a miss yet", function () {
  fresh();
  var googleCalls = 0;
  w.fetch = function (url) {
    var u = String(url);
    if (u.indexOf("openlibrary.org") >= 0) {
      return okJson({ docs: [olDoc("Mastery", ["Robert Greene"], 240727, ["9780670022030"])] });
    }
    googleCalls += 1;
    assert.equal(u.indexOf("token="), -1);
    return okJson({ items: [gbItem("Mastery", ["Robert Greene"], { thumbnail: "http://books.google.com/books/content?id=abc&img=1&zoom=1&edge=curl" })] });
  };
  return C.lookup("Mastery", "Robert Greene").then(function (first) {
    assert.ok(first.indexOf("/b/id/240727-") >= 0);
    assert.equal(googleCalls, 0);
    assert.equal(dump(), null);
    return C.imageFailed("Mastery", "Robert Greene", first);
  }).then(function (isbn) {
    assert.ok(isbn.indexOf("/b/isbn/9780670022030-") >= 0);
    assert.equal(googleCalls, 0);
    assert.equal(dump(), null);
    return C.imageFailed("Mastery", "Robert Greene", isbn);
  }).then(function (google) {
    assert.ok(google.indexOf("https://books.google.com/books/content?") === 0);
    assert.equal(google.indexOf("edge="), -1);
    assert.equal(googleCalls, 1);
    assert.equal(C.stored("Mastery", "Robert Greene"), null);
    C.imageLoaded("Mastery", "Robert Greene", google);
    assert.equal(C.stored("Mastery", "Robert Greene"), google);
    var row = dump().rows[C.id("Mastery", "Robert Greene")];
    assert.equal(row.u, google);
    assert.equal(row.m, undefined);
  });
});

test("the painted cover is remembered only when every catalog really has nothing", function () {
  fresh();
  w.fetch = function (url) {
    if (String(url).indexOf("openlibrary.org") >= 0) return okJson({ docs: [] });
    if (String(url).indexOf("inauthor") >= 0) return okJson({ items: [] });
    return okJson({ items: [] });
  };
  return C.lookup("Nope", "Nobody Writer").then(function (url) {
    assert.equal(url, "");
    var row = dump().rows[C.id("Nope", "Nobody Writer")];
    assert.equal(row.u, "");
    assert.equal(row.m, MISS_MS);
    assert.equal(C.stored("Nope", "Nobody Writer"), "");
  });
});

test("a Google error is not remembered for days and does not block the next book", function () {
  fresh();
  var googleCalls = 0;
  w.fetch = function (url) {
    var u = String(url);
    if (u.indexOf("openlibrary.org") >= 0) return okJson({ docs: [] });
    googleCalls += 1;
    if (googleCalls <= 2) return httpFail(429);
    if (u.indexOf("Deep%20Work") >= 0) {
      return okJson({ items: [gbItem("Deep Work", ["Cal Newport"], {
        thumbnail: "https://books.google.com/books/content?id=deep&img=1"
      })] });
    }
    return okJson({ items: [gbItem("Atomic Habits", ["James Clear"], {
      thumbnail: "https://books.google.com/books/content?id=habit&img=1"
    })] });
  };
  return C.lookup("Deep Work", "Cal Newport").then(function (first) {
    assert.equal(first, "");
    assert.equal(dump(), null);
    assert.equal(C.stored("Deep Work", "Cal Newport"), "");
    var afterFail = googleCalls;
    return C.lookup("Deep Work", "Cal Newport").then(function (again) {
      assert.equal(again, "");
      assert.equal(googleCalls, afterFail);
      return C.lookup("Atomic Habits", "James Clear");
    });
  }).then(function (second) {
    assert.ok(second.indexOf("id=habit") >= 0);
    assert.ok(googleCalls > 2);
    assert.equal(dump(), null);
    w.CCCReads.route("home");
    w.CCCReads.route("reads");
    return C.lookup("Deep Work", "Cal Newport");
  }).then(function (retried) {
    assert.ok(retried.indexOf("id=deep") >= 0);
    assert.equal(dump(), null);
  });
});

test("an Open Library outage is not saved as a miss when Google has no picture", function () {
  fresh();
  var calls = 0;
  w.fetch = function (url) {
    calls += 1;
    if (String(url).indexOf("openlibrary.org") >= 0) return httpFail(503);
    return okJson({ items: [] });
  };
  return C.lookup("Mastery", "Robert Greene").then(function (url) {
    assert.equal(url, "");
    assert.equal(dump(), null);
    assert.equal(C.stored("Mastery", "Robert Greene"), "");
    var firstCalls = calls;
    return C.lookup("Mastery", "Robert Greene").then(function (again) {
      assert.equal(again, "");
      assert.equal(calls, firstCalls);
      w.CCCReads.route("home");
      w.CCCReads.route("reads");
      w.fetch = function (url) {
        calls += 1;
        if (String(url).indexOf("openlibrary.org") >= 0) {
          return okJson({ docs: [olDoc("Mastery", ["Robert Greene"], 240727)] });
        }
        return okJson({ items: [] });
      };
      return C.lookup("Mastery", "Robert Greene");
    });
  }).then(function (url) {
    assert.ok(url.indexOf("/b/id/240727-") >= 0);
    assert.equal(dump(), null);
  });
});

test("one Google failure is retried, and an empty author query is asked by title", function () {
  fresh();
  var googleCalls = 0;
  w.fetch = function (url) {
    var u = String(url);
    if (u.indexOf("openlibrary.org") >= 0) return okJson({ docs: [] });
    googleCalls += 1;
    if (googleCalls === 1) return httpFail(503);
    if (u.indexOf("inauthor") >= 0) return okJson({ items: [] });
    return okJson({ items: [gbItem("Deep Work", ["Newport, Cal"], {
      small: "https://books.google.com/books/content?id=dw&img=1&zoom=2",
      thumbnail: "https://books.google.com/books/content?id=dw&img=1&zoom=1"
    })] });
  };
  return C.lookup("Deep Work", "Cal Newport").then(function (url) {
    assert.ok(url.indexOf("zoom=2") >= 0);
    assert.ok(googleCalls >= 2);
  });
});

test("offline leaves the painted cover and does not ask either catalog", function () {
  fresh();
  var calls = 0;
  w.navigator.onLine = false;
  w.fetch = function () { calls += 1; return okJson({ docs: [olDoc("Dune", ["Frank Herbert"], 5)] }); };
  return C.lookup("Dune", "Frank Herbert").then(function (url) {
    assert.equal(url, "");
    assert.equal(calls, 0);
    assert.equal(dump(), null);
  });
});

test("a broken image on the card tries the next cover and a loaded image is saved", function () {
  fresh();
  var box = makeNode("span");
  w.__page.push(box);
  w.fetch = function (url) {
    if (String(url).indexOf("openlibrary.org") >= 0) {
      return okJson({ docs: [olDoc("Mastery", ["Robert Greene"], 240727, ["9780670022030"])] });
    }
    return httpFail(500);
  };
  C.mount(box, GB, "Mastery", "Robert Greene");
  var first = box.querySelector(".rd-cover-img");
  assert.equal(first.src, GB);
  first.naturalWidth = 1;
  first.naturalHeight = 1;
  first.listeners.load();
  return wait().then(function () {
    var next = box.querySelector(".rd-cover-img");
    assert.ok(next);
    assert.ok(next.src.indexOf("/b/id/240727-") >= 0);
    assert.equal(C.stored("Mastery", "Robert Greene"), null);
    assert.equal(box.attrs["on-rd-cover-on"], undefined);
    next.naturalWidth = 200;
    next.naturalHeight = 300;
    next.listeners.load();
    assert.equal(box.attrs["on-rd-cover-on"], "1");
    assert.ok(C.stored("Mastery", "Robert Greene").indexOf("/b/id/240727-") >= 0);
    w.__page.pop();
  });
});

test("the page cache version matches, and cover hosts stay inside the content security policy", function () {
  var sw = fs.readFileSync(path.join(rootDir, "sw.js"), "utf8");
  var html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  var cfg = fs.readFileSync(path.join(rootDir, "config.js"), "utf8");
  var reads = fs.readFileSync(path.join(rootDir, "reads.js"), "utf8");
  var version = /var CACHE_VERSION = "([^"]+)"/.exec(sw)[1];
  assert.equal(version, "0.5.4-15");
  assert.ok(sw.indexOf('var ASSET_VERSION = "' + version + '"') >= 0);
  assert.ok(html.indexOf("app.js?v=" + version) >= 0);
  assert.ok(cfg.indexOf('APP_VERSION: "' + version + '"') >= 0);
  assert.equal(reads.indexOf("googleDown"), -1);
  assert.equal(reads.indexOf("12 * 60 * 60 * 1000"), -1);
  assert.ok(html.indexOf("script-src 'self'") >= 0);
  assert.ok(html.indexOf("https://openlibrary.org") >= 0);
  assert.ok(html.indexOf("https://www.googleapis.com") >= 0);
  assert.ok(html.indexOf("https://covers.openlibrary.org") >= 0);
  assert.ok(html.indexOf("https://books.google.com") >= 0);
  assert.equal(html.indexOf("https://books.googleusercontent.com"), -1);
});
