/* Real estate math: every generated question is worked out a second time here, a different way,
 * and the answer the app marks as right has to be that answer. Run: node tests/remath_gen.test.js
 *
 * The app does its sums in ordinary numbers. This file does them in exact whole number arithmetic
 * (BigInt fractions), from the numbers the question gives, so a rounding slip on either side shows.
 */
var assert = require("assert"), path = require("path");
var G = require(path.join(__dirname, "..", "remath_gen.js"));

var passed = 0;
function test(name, fn) { fn(); passed++; }

/* ---- exact arithmetic ---- */
function B(n) { assert(Number.isInteger(n), "a whole number: " + n); return BigInt(n); }
/* num / den rounded to the nearest whole number, a half goes up. */
function rdiv(num, den) { return Number((2n * num + den) / (2n * den)); }
function exact(num, den) { assert(num % den === 0n, "divides evenly: " + num + " / " + den); return Number(num / den); }
function up100(d) { return (B(d) + 99n) / 100n; }
var DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function dayOfYear(m, d) { var n = d; for (var i = 0; i < m; i++) n += DIM[i]; return n; }
var SECTION = 640n;

/* ---- the second way: template id to (given numbers) to [value, unit] ---- */
var SOLVE = {
  p_to_dec: function (g) { return [g.bp * 10, "dec"]; },
  dec_to_p: function (g) { return [g.bp, "pct"]; },
  frac_to_p: function (g) { return [exact(B(g.top) * 10000n, B(g.bottom)), "pct"]; },
  pct_of: function (g) { return [exact(B(g.whole) * B(g.bp), 100n), "usd"]; },
  what_pct: function (g) { return [exact(B(g.part) * 10000n, B(g.whole)), "pct"]; },
  find_whole: function (g) { return [exact(B(g.part) * 1000000n, B(g.bp)), "usd"]; },
  pct_up: function (g) { return [exact(B(g.to - g.from) * 10000n, B(g.from)), "pct"]; },
  pct_down: function (g) { return [exact(B(g.from - g.to) * 10000n, B(g.from)), "pct"]; },
  add_pct: function (g) { return [exact(B(g.from) * (10000n + B(g.bp)), 100n), "usd"]; },
  sub_pct: function (g) { return [exact(B(g.from) * (10000n - B(g.bp)), 100n), "usd"]; },

  comm_total: function (g) { return [exact(B(g.price) * B(g.bp), 100n), "usd"]; },
  comm_split: function (g) { return [exact(B(g.price) * B(g.bp) * B(g.share), 10000n), "usd"]; },
  comm_two_office: function (g) { return [exact(B(g.price) * B(g.bp) * B(g.share), 20000n), "usd"]; },
  comm_rate: function (g) { return [exact(B(g.comm) * 100n, B(g.price)), "pct"]; },
  comm_price: function (g) { return [exact(B(g.comm) * 10000n, B(g.bp)), "usd"]; },
  net_seller: function (g) { return [exact(B(g.net) * 1000000n, 10000n - B(g.bp)), "usd"]; },
  net_seller_costs: function (g) { return [exact(B(g.net + g.loan + g.costs) * 1000000n, 10000n - B(g.bp)), "usd"]; },
  comm_tiered: function (g) { return [exact(B(g.first) * B(g.bp1) + B(g.price - g.first) * B(g.bp2), 100n), "usd"]; },

  profit_pct: function (g) { return [exact(B(g.sold - g.cost) * 10000n, B(g.cost)), "pct"]; },
  loss_pct: function (g) { return [exact(B(g.cost - g.sold) * 10000n, B(g.cost)), "pct"]; },
  cost_from_profit: function (g) { return [exact(B(g.sold) * 1000000n, 10000n + B(g.bp)), "usd"]; },
  cost_from_loss: function (g) { return [exact(B(g.sold) * 1000000n, 10000n - B(g.bp)), "usd"]; },
  appr_value: function (g) { return [exact(B(g.cost) * (10000n + B(g.bp) * B(g.years)), 100n), "usd"]; },
  depr_annual: function (g) { return [exact(B(g.cost) * 100n, B(g.life)), "usd"]; },
  depr_value: function (g) { return [exact(B(g.cost) * 100n * B(g.life - g.years), B(g.life)), "usd"]; },

  down_payment: function (g) { return [exact(B(g.price) * B(g.bp), 100n), "usd"]; },
  loan_amount: function (g) { return [exact(B(g.price) * (10000n - B(g.bp)), 100n), "usd"]; },
  ltv: function (g) { return [exact(B(g.loan) * 10000n, B(g.value)), "pct"]; },
  points_cost: function (g) { return [exact(B(g.loan) * B(g.bp), 100n), "usd"]; },
  simple_interest: function (g) { return [exact(B(g.loan) * B(g.bp) * B(g.years), 100n), "usd"]; },
  interest_months: function (g) { return [rdiv(B(g.loan) * B(g.bp) * B(g.months), 1200n), "usd"]; },
  month_interest: function (g) { return [rdiv(B(g.loan) * B(g.bp), 1200n), "usd"]; },
  first_principal: function (g) { return [g.pmt - rdiv(B(g.loan) * B(g.bp), 1200n), "usd"]; },
  first_balance: function (g) { return [g.loan * 100 - (g.pmt - rdiv(B(g.loan) * B(g.bp), 1200n)), "usd"]; },

  mills_to_dec: function (g) { return [g.mt * 10, "dec"]; },
  tax_mills: function (g) { return [exact(B(g.value) * B(g.mt), 100n), "usd"]; },
  tax_exempt: function (g) { return [exact(B(g.assessed - g.exempt) * B(g.mt), 100n), "usd"]; },
  tax_homestead: function (g) {
    return [exact(B(g.assessed - g.h1) * B(g.st) + B(g.assessed - g.h1 - g.h2) * B(g.ot), 100n), "usd"];
  },
  tax_homestead_new: function (g) {
    return [exact(B(g.assessed - g.hs) * B(g.st) + B(g.assessed - g.ho) * B(g.ot), 100n), "usd"];
  },
  mills_from_tax: function (g) { return [exact(B(g.tax) * 1000n, B(g.value)), "mills"]; },

  /* 70 and 35 cents for each $100 or part of $100, and 2 mills on the exact amount. Typed here
     again on purpose, not read from the app, so a wrong rate in the app fails. */
  deed_stamps: function (g) { return [Number(up100(g.price) * 70n), "usd"]; },
  note_stamps: function (g) { return [Number(up100(g.note) * 35n), "usd"]; },
  intangible: function (g) { return [exact(B(g.loan) * 2n, 10n), "usd"]; },
  transfer_all: function (g) { return [Number(up100(g.price) * 70n + up100(g.loan) * 35n) + exact(B(g.loan) * 2n, 10n), "usd"]; },
  deed_md_home: function (g) { return [Number(up100(g.price) * 60n), "usd"]; },
  deed_md_other: function (g) { return [Number(up100(g.price) * 105n), "usd"]; },

  pro_days: function (g) { return [dayOfYear(g.m, g.d), "days"]; },
  pro_tax_365: function (g) { return [rdiv(B(g.tax) * 100n * B(dayOfYear(g.m, g.d) - 1), 365n), "usd"]; },
  pro_tax_360: function (g) { return [rdiv(B(g.tax) * 100n * B(g.m * 30 + g.d - 1), 360n), "usd"]; },
  pro_rent: function (g) { return [rdiv(B(g.rent) * 100n * B(DIM[g.m] - g.d + 1), B(DIM[g.m])), "usd"]; },
  pro_interest: function (g) { return [rdiv(B(g.balance) * B(g.bp) * B(g.d - 1), 36500n), "usd"]; },

  area_rect: function (g) { return [g.l * g.w * 100, "sqft"]; },
  sqft_to_acres: function (g) { return [exact(B(g.sqft) * 100n, 43560n), "acres"]; },
  acres_to_sqft: function (g) { return [g.acres100 * 43560, "sqft"]; },
  lot_acres: function (g) { return [exact(B(g.l) * B(g.w) * 100n, 43560n), "acres"]; },
  price_per_sqft: function (g) { return [exact(B(g.price) * 100n, B(g.sqft)), "usd"]; },
  cost_per_acre: function (g) { return [exact(B(g.l) * B(g.w) * B(g.perAcre) * 100n, 43560n), "usd"]; },
  front_foot: function (g) { return [g.front * g.rate * 100, "usd"]; },
  section_part: function (g) { return [exact(SECTION * 100n, g.shape.reduce(function (p, n) { return p * B(n); }, 1n)), "acres"]; },
  section_cost: function (g) { return [exact(SECTION * B(g.perAcre) * 100n, g.shape.reduce(function (p, n) { return p * B(n); }, 1n)), "usd"]; },
  sections_acres: function (g) { return [g.n * 640 * 100, "acres"]; },
  carpet_cost: function (g) { return [exact(B(g.l) * B(g.w) * B(g.perYard) * 100n, 9n), "usd"]; },
  triangle: function (g) { return [exact(B(g.base) * B(g.height) * 100n, 2n), "sqft"]; },

  noi: function (g) { return [exact(B(g.gross) * B(100 - g.vac), 1n) - g.expenses * 100, "usd"]; },
  cap_value: function (g) { return [exact(B(g.noi) * 1000000n, B(g.bp)), "usd"]; },
  cap_rate: function (g) { return [exact(B(g.noi) * 10000n, B(g.value)), "pct"]; },
  cap_noi: function (g) { return [exact(B(g.value) * B(g.bp), 100n), "usd"]; },
  grm_find: function (g) { return [exact(B(g.price) * 100n, B(g.rent)), "num"]; },
  grm_value: function (g) { return [g.rent * g.grm * 100, "usd"]; }
};

var IDS = Object.keys(G.TEMPLATES), RUNS = 400;
/* A dash of any kind, or a hyphen standing alone between words. The minus sign of a sum is U+2212. */
var DASH = /[\u2012\u2013\u2014\u2015]| - |--/;
/* The one hyphen allowed is in a name: Miami-Dade County. */
function hyphens(s) { return s.replace(/Miami-Dade/g, "").indexOf("-") >= 0; }

test("every template has a second way to work it out, and nothing is left over", function () {
  assert.deepStrictEqual(IDS.slice().sort(), Object.keys(SOLVE).sort());
  assert(IDS.length >= 60, "at least 60 kinds of question, there are " + IDS.length);
});

test("the marked answer is the computed answer, " + RUNS + " times for every template", function () {
  IDS.forEach(function (id) {
    for (var seed = 1; seed <= RUNS; seed++) {
      var q = G.build(id, seed * 7919 + 13), want = SOLVE[id](q.given), where = id + " seed " + q.seed + ": " + q.text;
      assert.strictEqual(q.unit, want[1], where);
      assert.strictEqual(q.value, want[0], where);
      assert.strictEqual(q.choices[q.answer], G.fmt(want[0], want[1]), where);
    }
  });
});

test("four different choices, one right answer, and every wrong one is a real amount", function () {
  IDS.forEach(function (id) {
    for (var seed = 1; seed <= RUNS; seed++) {
      var q = G.build(id, seed * 104729 + 7), where = id + " seed " + q.seed;
      assert.strictEqual(q.choices.length, 4, where);
      assert.strictEqual(new Set(q.choices).size, 4, where + " repeats a choice: " + q.choices.join(" | "));
      assert(q.answer >= 0 && q.answer < 4, where);
      assert.strictEqual(q.choices.filter(function (c) { return c === q.choices[q.answer]; }).length, 1, where);
      q.choices.forEach(function (c) { assert(/^\$?\d[\d,]*(\.\d+)?(%| sq ft| acres?| mills?| days?)?$/.test(c), where + " odd choice: " + c); });
    }
  });
});

test("the right answer is not always in the same place", function () {
  var at = [0, 0, 0, 0];
  IDS.forEach(function (id) { for (var s = 1; s <= 100; s++) at[G.build(id, s * 31 + 5).answer]++; });
  at.forEach(function (n) { assert(n > IDS.length * 100 * 0.2 && n < IDS.length * 100 * 0.3, "about a quarter each: " + at.join(", ")); });
});

test("every question has a worked solution that ends on the marked answer", function () {
  IDS.forEach(function (id) {
    for (var seed = 1; seed <= 150; seed++) {
      var q = G.build(id, seed * 613 + 1), where = id + " seed " + q.seed, right = q.choices[q.answer];
      assert(Array.isArray(q.steps) && q.steps.length >= 2 && q.steps.length <= 6, where + " has 2 to 6 steps");
      var last = q.steps[q.steps.length - 1], bare = right.replace(/ (sq ft|acres?|mills?|days?)$/, "");
      assert(last.indexOf(right) >= 0 || last.indexOf(bare) >= 0, where + ": the last step names " + right + " but says: " + last);
      q.steps.concat([q.text]).forEach(function (s) {
        assert(typeof s === "string" && s.length > 8, where);
        assert(!/NaN|undefined|Infinity|null/.test(s), where + ": " + s);
        assert(!DASH.test(s) && !hyphens(s), where + " has a dash: " + s);
        assert(!/\$0(?!\.\d)|\$\d[\d,]*\.\d(?!\d)/.test(s.replace(/\$\d+\.\d{4}/g, "")), where + " has an odd amount: " + s);
      });
    }
  });
});

test("the same seed gives the same question, and a new seed a new one", function () {
  IDS.forEach(function (id) {
    assert.deepStrictEqual(G.build(id, 4242), G.build(id, 4242), id);
    var texts = new Set();
    for (var s = 1; s <= 60; s++) texts.add(G.build(id, s).text);
    assert(texts.size >= 6, id + " makes at least 6 different questions in 60, it made " + texts.size);
  });
});

test("the Florida calculators agree with the Department of Revenue's own worked examples", function () {
  /* floridarevenue.com/taxes/taxesfees/Pages/doc_stamp.aspx, read December 31, 2026 */
  assert.strictEqual(G.calc.deedStamps(180000), 126000, "Escambia County, $180,000: $1,260");
  assert.strictEqual(G.calc.deedStamps(40675), 28490, "Sarasota County, $40,675: $284.90");
  assert.strictEqual(G.calc.deedStamps(5000), 3500, "Bay County, $5,000: $35");
  assert.strictEqual(G.calc.deedStampsMiamiDade(225132.75, true), 135120, "Miami-Dade home, $225,132.75: 2,252 units, $1,351.20");
  assert.strictEqual(G.calc.deedStampsMiamiDade(500000, false), 525000, "Miami-Dade vacant lot, $500,000: $3,000 + $2,250");
  /* floridarevenue.com/taxes/taxesfees/Pages/nonrecurring_intangible_tax.aspx */
  assert.strictEqual(G.calc.intangible(151250), 30250, "$151,250 x 0.002 = $302.50");
  assert.strictEqual(G.calc.intangible(150000), 30000, "$150,000 x 0.002 = $300");
  /* s. 201.08(1): 35 cents for each $100 or fraction */
  assert.strictEqual(G.calc.noteStamps(100000), 35000);
  assert.strictEqual(G.calc.noteStamps(100001), 35035, "one dollar over rounds up a whole $100");
  assert.deepStrictEqual(G.FL, { deed: 70, mdDeed: 60, mdSurtax: 45, note: 35, intangibleMills: 2 });
});

test("numbers are written the way a person reads them", function () {
  assert.strictEqual(G.fmt(123456700, "usd"), "$1,234,567");
  assert.strictEqual(G.fmt(123450, "usd"), "$1,234.50");
  assert.strictEqual(G.fmt(5, "usd"), "$0.05");
  assert.strictEqual(G.fmt(750, "pct"), "7.5%");
  assert.strictEqual(G.fmt(625, "pct"), "6.25%");
  assert.strictEqual(G.fmt(7500, "dec"), "0.075");
  assert.strictEqual(G.fmt(100, "acres"), "1 acre");
  assert.strictEqual(G.fmt(250, "acres"), "2.5 acres");
  assert.strictEqual(G.fmt(1, "days"), "1 day");
  assert.strictEqual(G.fmt(4356000, "sqft"), "43,560 sq ft");
  assert.strictEqual(G.fmt(1850, "mills"), "18.5 mills");
});

test("a topic quiz has 10 questions of that topic, none repeated", function () {
  G.TOPICS.forEach(function (t) {
    assert(t.templates.length >= 5, t.id + " has at least 5 kinds of question");
    for (var seed = 1; seed <= 40; seed++) {
      var list = G.quiz(t.id, 10, seed);
      assert.strictEqual(list.length, 10);
      list.forEach(function (q) { assert.strictEqual(q.topic, t.id); });
      assert.strictEqual(new Set(list.map(function (q) { return q.text; })).size, 10, t.id + " seed " + seed + " repeats a question");
      assert(new Set(list.map(function (q) { return q.id; })).size >= Math.min(t.templates.length, 5), t.id + " mixes its kinds");
    }
  });
});

test("the mixed test has 25 questions and reaches all nine topics", function () {
  for (var seed = 1; seed <= 60; seed++) {
    var list = G.mixed(25, seed), topics = {};
    assert.strictEqual(list.length, 25);
    list.forEach(function (q) { topics[q.topic] = (topics[q.topic] || 0) + 1; });
    assert.strictEqual(Object.keys(topics).length, 9, "seed " + seed);
    Object.keys(topics).forEach(function (t) { assert(topics[t] >= 2 && topics[t] <= 3, t + " has 2 or 3"); });
    assert.strictEqual(new Set(list.map(function (q) { return q.text; })).size, 25);
  }
  assert.notDeepStrictEqual(G.mixed(25, 1).map(function (q) { return q.text; }), G.mixed(25, 2).map(function (q) { return q.text; }), "two tests are not the same test");
});

test("percent drills never run out", function () {
  var texts = new Set(), list = G.series(G.TOPICS[0].templates, 300, 99);
  list.forEach(function (q) { assert.strictEqual(q.topic, "percent"); texts.add(q.text); });
  /* Fractions come in only 16 kinds and the two decimal drills in about 60, so a long run shows
     some of those again. The rest are new every time. */
  assert(texts.size >= 200, "300 drills, at least 200 different questions, got " + texts.size);
});

console.log("real estate math generators: " + passed + " tests passed, " + IDS.length + " kinds of question, each worked " + RUNS + " times");
