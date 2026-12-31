/* CCC Team Portal, Real estate math: the question generators. Owner only, lazily loaded with
 * remath_lessons.js, remath.js and remath.css.
 *
 * No page code in this file, so node can test it: tests/remath_gen.test.js works every question
 * out a second time, its own way, and checks the marked answer is the computed answer.
 *
 * Every amount is kept as a whole number (cents, hundredths of a percent) so nothing is ever off
 * by a rounding slip. A template hands back:
 *   q  the question            a  [value, unit], the right answer
 *   m  wrong answers that are the common mistakes, always offered when they differ
 *   w  more believable wrong answers, some are picked
 *   s  the worked solution, one short line per step, the last line names the answer
 *   g  the numbers given, which the test uses to work the answer out again
 */
(function (root) {
  "use strict";

  /* Florida figures. Each was read on the official page on December 31, 2026 (see SOURCES in
     remath_lessons.js). Cents for each $100, or part of $100. */
  var FL = {
    deed: 70,          // s. 201.02(1)(a), Florida Statutes
    mdDeed: 60,        // Miami-Dade County, s. 201.0205
    mdSurtax: 45,      // Miami-Dade County, never on a single family home, s. 201.031
    note: 35,          // s. 201.08(1)
    intangibleMills: 2 // s. 199.133(1), on the exact amount, no rounding to $100
  };

  /* ---- numbers to words ---- */

  var UNITS = {
    usd: [100, "$", ""], pct: [100, "", "%"], dec: [100000, "", ""], num: [100, "", ""],
    sqft: [100, "", " sq ft"], acres: [100, "", " acres"], mills: [100, "", " mills"], days: [1, "", " days"]
  };
  var ONE = { acres: " acre", mills: " mill", days: " day" };

  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  function fmt(v, u) {
    var d = UNITS[u], s = d[0], whole = Math.floor(v / s), frac = v - whole * s, out = commas(whole);
    if (frac) {
      var f = String(frac);
      while (f.length < String(s).length - 1) f = "0" + f;
      if (u !== "usd") f = f.replace(/0+$/, "");
      out += "." + f;
    }
    return d[1] + out + (v === s && ONE[u] ? ONE[u] : d[2]);
  }
  function D(dollars) { return fmt(dollars * 100, "usd"); }   // whole dollars
  function C(cents) { return fmt(cents, "usd"); }
  function PC(bp) { return fmt(bp, "pct"); }                    // hundredths of a percent
  function DEC(bp) { return fmt(bp * 10, "dec"); }              // the same rate as a decimal
  function N(n) { return commas(n); }
  /* Whole numbers in, one division, then round. A half always rounds up. */
  function div(num, den) { return Math.round(num / den); }
  function ceil100(dollars) { return Math.ceil(dollars / 100); }

  /* ---- a random number maker that gives the same list for the same seed ---- */

  function rng(seed) {
    var a = seed >>> 0;
    function f() {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      f: f,
      int: function (lo, hi) { return lo + Math.floor(f() * (hi - lo + 1)); },
      pick: function (list) { return list[Math.floor(f() * list.length)]; },
      shuffle: function (list) {
        var out = list.slice();
        for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(f() * (i + 1)), x = out[i]; out[i] = out[j]; out[j] = x; }
        return out;
      }
    };
  }

  /* ---- the calendar, for prorations. A 365 day year: February has 28 days. ---- */

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  /* The day of the year of a date, January 1 is 1. m is 0 for January. */
  function doy(m, d) { var n = d; for (var i = 0; i < m; i++) n += DIM[i]; return n; }
  /* "January 31 + February 28 + 14 days in March = 73 days" */
  function countLine(m, lastDay, total) {
    var parts = [];
    for (var i = 0; i < m; i++) parts.push(MONTHS[i] + " " + DIM[i]);
    if (lastDay > 0) parts.push(lastDay + (lastDay === 1 ? " day" : " days") + " in " + MONTHS[m]);
    return parts.join(" + ") + " = " + fmt(total, "days");
  }

  /* ---- the templates ---- */

  var TEMPLATES = {};
  var TOPICS = [
    { id: "percent", name: "Percent basics" },
    { id: "commission", name: "Commission" },
    { id: "profit", name: "Profit, loss and value changes" },
    { id: "finance", name: "Loans and down payments" },
    { id: "proptax", name: "Property tax" },
    { id: "transfer", name: "Florida transfer taxes" },
    { id: "proration", name: "Prorations" },
    { id: "area", name: "Area and land" },
    { id: "invest", name: "Investment basics" }
  ];
  var BY_TOPIC = {};
  TOPICS.forEach(function (t) { BY_TOPIC[t.id] = t; t.templates = []; });

  function def(topic, id, fn) { TEMPLATES[id] = { topic: topic, fn: fn }; BY_TOPIC[topic].templates.push(id); }

  var RATES = [200, 300, 400, 500, 600, 750, 800, 1000, 1200, 1500, 2000, 2500];

  /* 1. Percent basics */

  def("percent", "p_to_dec", function (r) {
    var bp = r.f() < 0.15 ? r.pick([12500, 15000, 20000]) : r.f() < 0.5 ? r.int(1, 40) * 25 : r.int(1, 19) * 500, a = bp * 10;
    return { q: "Write " + PC(bp) + " as a decimal.", a: [a, "dec"], w: [a * 10, a / 10, a * 100],
      s: ["Percent means out of 100.", "To change a percent to a decimal, divide by 100. That moves the decimal point two places to the left.",
        PC(bp) + " ÷ 100 = " + fmt(a, "dec")], g: { bp: bp } };
  });

  def("percent", "dec_to_p", function (r) {
    var bp = r.f() < 0.15 ? r.pick([12000, 15000, 25000]) : r.f() < 0.5 ? r.int(1, 40) * 25 : r.int(1, 19) * 500;
    return { q: "Write " + DEC(bp) + " as a percent.", a: [bp, "pct"], w: [bp * 10, bp / 10, bp / 100, bp * 100],
      s: ["To change a decimal to a percent, multiply by 100. That moves the decimal point two places to the right.",
        DEC(bp) + " × 100 = " + PC(bp)], g: { bp: bp } };
  });

  def("percent", "frac_to_p", function (r) {
    var f = r.pick([[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 8], [3, 8], [5, 8], [1, 10], [3, 10], [7, 10], [1, 20], [3, 20], [1, 25]]);
    var bp = f[0] * 10000 / f[1];
    return { q: "Write the fraction " + f[0] + "/" + f[1] + " as a percent.", a: [bp, "pct"],
      w: [f[1] * 100, Number(String(f[0]) + String(f[1])) * 100, bp / 10, bp * 10, 10000 - bp],
      s: ["Divide the top number by the bottom number. " + f[0] + " ÷ " + f[1] + " = " + DEC(bp),
        "Multiply by 100 to make it a percent. " + DEC(bp) + " × 100 = " + PC(bp)], g: { top: f[0], bottom: f[1] } };
  });

  def("percent", "pct_of", function (r) {
    var W = r.pick([200, 500, 800, 1200, 2500, 40000, 85000, 120000, 250000, 300000, 450000]), bp = r.pick(RATES.concat([250, 650]));
    var a = W * bp / 100;
    return { q: "What is " + PC(bp) + " of " + D(W) + "?", a: [a, "usd"], w: [a * 10, a / 10, div(W * 1000000, bp), W * (bp + 100) / 100],
      s: ["You want the part. Part = Whole × Rate.", "Change the percent to a decimal. " + PC(bp) + " = " + DEC(bp),
        D(W) + " × " + DEC(bp) + " = " + C(a)], g: { whole: W, bp: bp } };
  });

  def("percent", "what_pct", function (r) {
    var W = r.int(8, 90) * 5000, bp = r.pick(RATES), part = W * bp / 10000;
    return { q: D(part) + " is what percent of " + D(W) + "?", a: [bp, "pct"], m: [div(W * 100, part)], w: [bp * 10, bp / 10, bp + 100, 10000 - bp],
      s: ["You want the rate. Rate = Part ÷ Whole.", D(part) + " ÷ " + D(W) + " = " + DEC(bp),
        "Move the decimal point two places to the right to get the percent. " + DEC(bp) + " = " + PC(bp)], g: { part: part, whole: W } };
  });

  def("percent", "find_whole", function (r) {
    var W = r.int(8, 90) * 5000, bp = r.pick(RATES), part = W * bp / 10000;
    return { q: D(part) + " is " + PC(bp) + " of what amount?", a: [W * 100, "usd"], m: [div(part * bp, 100)],
      w: [W * 1000, W * 10, div(part * (10000 + bp), 100)],
      s: ["You want the whole. Whole = Part ÷ Rate.", "Change the percent to a decimal. " + PC(bp) + " = " + DEC(bp),
        D(part) + " ÷ " + DEC(bp) + " = " + D(W)], g: { part: part, bp: bp } };
  });

  def("percent", "pct_up", function (r) {
    var A = r.int(10, 80) * 10000, bp = r.pick(RATES), B = A * (10000 + bp) / 10000;
    return { q: "A home was worth " + D(A) + ". Now it is worth " + D(B) + ". What is the percent increase?", a: [bp, "pct"],
      m: [div((B - A) * 10000, B)], w: [div(B * 10000, A), bp + 100, bp * 10],
      s: ["Find the change. " + D(B) + " − " + D(A) + " = " + D(B - A), "Divide the change by the starting value, the old number, never the new one.",
        D(B - A) + " ÷ " + D(A) + " = " + DEC(bp), "As a percent that is " + PC(bp)], g: { from: A, to: B } };
  });

  def("percent", "pct_down", function (r) {
    var A = r.int(10, 80) * 10000, bp = r.pick(RATES), B = A * (10000 - bp) / 10000;
    return { q: "A home was listed at " + D(A) + ". The price dropped to " + D(B) + ". What is the percent decrease?", a: [bp, "pct"],
      m: [div((A - B) * 10000, B)], w: [div(B * 10000, A), bp + 100, bp * 10],
      s: ["Find the change. " + D(A) + " − " + D(B) + " = " + D(A - B), "Divide the change by the starting value, the old number, never the new one.",
        D(A - B) + " ÷ " + D(A) + " = " + DEC(bp), "As a percent that is " + PC(bp)], g: { from: A, to: B } };
  });

  def("percent", "add_pct", function (r) {
    var A = r.int(10, 80) * 10000, bp = r.pick(RATES), ch = A * bp / 10000;
    return { q: "A home worth " + D(A) + " goes up " + PC(bp) + " in value. What is it worth now?", a: [(A + ch) * 100, "usd"],
      m: [ch * 100, (A - ch) * 100], w: [A * 100 + ch * 10, A * 100 + ch * 200],
      s: ["Find the increase. " + D(A) + " × " + DEC(bp) + " = " + D(ch), "Add it to the starting value. " + D(A) + " + " + D(ch) + " = " + D(A + ch)],
      g: { from: A, bp: bp } };
  });

  def("percent", "sub_pct", function (r) {
    var A = r.int(10, 80) * 10000, bp = r.pick(RATES), ch = A * bp / 10000;
    return { q: "A home listed at " + D(A) + " is reduced by " + PC(bp) + ". What is the new price?", a: [(A - ch) * 100, "usd"],
      m: [ch * 100, (A + ch) * 100], w: [A * 100 - ch * 10],
      s: ["Find the price cut. " + D(A) + " × " + DEC(bp) + " = " + D(ch), "Take it off the starting price. " + D(A) + " − " + D(ch) + " = " + D(A - ch)],
      g: { from: A, bp: bp } };
  });

  /* 2. Commission */

  var COMM = [300, 400, 450, 500, 550, 600, 650, 700];
  var SPLITS = [50, 55, 60, 65, 70, 75, 80];

  def("commission", "comm_total", function (r) {
    var P = r.int(30, 180) * 5000, bp = r.pick(COMM), c = P * bp / 100;
    return { q: "A home sells for " + D(P) + ". The total commission is " + PC(bp) + ". How much is the commission?", a: [c, "usd"],
      m: [P * 100 - c], w: [c / 10, P * (bp + 100) / 100, P * (bp - 100) / 100],
      s: ["Commission = Sale price × Rate.", "Change the percent to a decimal. " + PC(bp) + " = " + DEC(bp), D(P) + " × " + DEC(bp) + " = " + C(c)],
      g: { price: P, bp: bp } };
  });

  def("commission", "comm_split", function (r) {
    var P = r.int(30, 180) * 5000, bp = r.pick(COMM), s = r.pick(SPLITS), c = P * bp / 100, mine = c * s / 100;
    return { q: "You sell a home for " + D(P) + ". The total commission is " + PC(bp) + ", and it all goes to your brokerage. Your broker pays you " + s + "% of it. How much do you earn?",
      a: [mine, "usd"], m: [c - mine, c], w: [div(mine, 2), P * s],
      s: ["First find the total commission. " + D(P) + " × " + DEC(bp) + " = " + C(c), "Then take your share. " + s + "% = " + DEC(s * 100),
        C(c) + " × " + DEC(s * 100) + " = " + C(mine)], g: { price: P, bp: bp, share: s } };
  });

  def("commission", "comm_two_office", function (r) {
    var P = r.int(15, 90) * 10000, bp = r.pick(COMM), s = r.pick(SPLITS), c = P * bp / 100, office = c / 2, mine = office * s / 100;
    return { q: "A home sells for " + D(P) + " with a " + PC(bp) + " total commission. The listing office and the selling office split it in half. You are the selling agent, and your broker pays you " + s + "% of your office's half. How much do you earn?",
      a: [mine, "usd"], m: [c * s / 100, office], w: [office - mine, c],
      s: ["Total commission. " + D(P) + " × " + DEC(bp) + " = " + C(c), "Your office gets half. " + C(c) + " ÷ 2 = " + C(office),
        "Your share of that half. " + C(office) + " × " + DEC(s * 100) + " = " + C(mine)], g: { price: P, bp: bp, share: s } };
  });

  def("commission", "comm_rate", function (r) {
    var P = r.int(30, 180) * 5000, bp = r.pick(COMM), c = P * bp / 100;
    return { q: "A home sold for " + D(P) + ". The total commission was " + C(c) + ". What was the commission rate?", a: [bp, "pct"],
      w: [div(P * 10000, c), bp * 10, bp + 50, bp + 100, bp - 100],
      s: ["You want the rate. Rate = Part ÷ Whole. The commission is the part, and the price is the whole.", C(c) + " ÷ " + D(P) + " = " + DEC(bp),
        "As a percent that is " + PC(bp)], g: { price: P, comm: c } };
  });

  def("commission", "comm_price", function (r) {
    var P = r.int(30, 180) * 5000, bp = r.pick(COMM), c = P * bp / 100;
    return { q: "A brokerage earned " + C(c) + " on a sale. The commission rate was " + PC(bp) + ". What was the sale price?", a: [P * 100, "usd"],
      m: [div(c * bp, 10000)], w: [P * 1000, P * 10, c + P * 100],
      s: ["You want the whole. Whole = Part ÷ Rate. The commission is the part.", C(c) + " ÷ " + DEC(bp) + " = " + D(P)], g: { comm: c, bp: bp } };
  });

  def("commission", "net_seller", function (r) {
    var P = r.int(15, 90) * 10000, bp = r.pick([400, 500, 550, 600, 650, 700]), N0 = P * (10000 - bp) / 10000;
    return { q: "A seller wants to net " + D(N0) + " after paying a " + PC(bp) + " commission. What must the home sell for?", a: [P * 100, "usd"],
      m: [div(N0 * (10000 + bp), 100)], w: [div(N0 * (10000 - bp), 100)],
      s: ["The sale price is 100%. The commission takes " + PC(bp) + ", so the seller keeps " + PC(10000 - bp) + ".",
        "Net = Price × " + DEC(10000 - bp) + ". You want the price, so divide.", D(N0) + " ÷ " + DEC(10000 - bp) + " = " + D(P),
        "Do not add " + PC(bp) + " to the net. That is the common mistake, and it comes up short. The answer is " + D(P)], g: { net: N0, bp: bp } };
  });

  def("commission", "net_seller_costs", function (r) {
    var P = r.int(20, 90) * 10000, bp = r.pick([400, 500, 600, 700]), T = P * (10000 - bp) / 10000;
    var Cc = r.int(4, 18) * 500, M = Math.floor(T * r.int(30, 60) / 100 / 10000) * 10000, N0 = T - M - Cc, need = N0 + M + Cc;
    return { q: "A seller owes " + D(M) + " on the mortgage and will pay " + D(Cc) + " in closing costs. The commission is " + PC(bp) + ". The seller wants to walk away with " + D(N0) + ". What must the home sell for?",
      a: [P * 100, "usd"], m: [div(need * (10000 + bp), 100), need * 100], w: [div(N0 * 1000000, 10000 - bp)],
      s: ["Add up everything the price must cover before the commission. " + D(N0) + " + " + D(M) + " + " + D(Cc) + " = " + D(need),
        "The commission takes " + PC(bp) + ", so that total is " + PC(10000 - bp) + " of the price.", D(need) + " ÷ " + DEC(10000 - bp) + " = " + D(P)],
      g: { net: N0, loan: M, costs: Cc, bp: bp } };
  });

  def("commission", "comm_tiered", function (r) {
    var F = r.pick([100000, 200000, 250000]), r1 = r.pick([600, 700]), r2 = r.pick([300, 400, 500]), P = F + r.int(2, 30) * 10000;
    var c1 = F * r1 / 100, c2 = (P - F) * r2 / 100;
    return { q: "The commission is " + PC(r1) + " on the first " + D(F) + " of the price and " + PC(r2) + " on the rest. The home sells for " + D(P) + ". What is the total commission?",
      a: [c1 + c2, "usd"], m: [P * r1 / 100, P * r2 / 100], w: [c1, c2],
      s: ["First part. " + D(F) + " × " + DEC(r1) + " = " + C(c1), "The rest of the price. " + D(P) + " − " + D(F) + " = " + D(P - F),
        "Second part. " + D(P - F) + " × " + DEC(r2) + " = " + C(c2), "Add them. " + C(c1) + " + " + C(c2) + " = " + C(c1 + c2)],
      g: { price: P, first: F, bp1: r1, bp2: r2 } };
  });

  /* 3. Profit, loss, appreciation, depreciation */

  var GAINS = [500, 1000, 1200, 1500, 2000, 2500];

  def("profit", "profit_pct", function (r) {
    var A = r.int(8, 60) * 10000, bp = r.pick(GAINS), B = A * (10000 + bp) / 10000;
    return { q: "An investor bought a lot for " + D(A) + " and sold it for " + D(B) + ". What was the percent profit?", a: [bp, "pct"],
      m: [div((B - A) * 10000, B)], w: [div(B * 10000, A), bp + 100, bp * 10],
      s: ["Profit in dollars. " + D(B) + " − " + D(A) + " = " + D(B - A), "Divide the profit by what was paid, the cost, not the sale price.",
        D(B - A) + " ÷ " + D(A) + " = " + DEC(bp), "As a percent that is " + PC(bp)], g: { cost: A, sold: B } };
  });

  def("profit", "loss_pct", function (r) {
    var A = r.int(8, 60) * 10000, bp = r.pick(GAINS), B = A * (10000 - bp) / 10000;
    return { q: "An owner paid " + D(A) + " for a condo and sold it for " + D(B) + ". What was the percent loss?", a: [bp, "pct"],
      m: [div((A - B) * 10000, B)], w: [div(B * 10000, A), bp + 100, bp * 10],
      s: ["Loss in dollars. " + D(A) + " − " + D(B) + " = " + D(A - B), "Divide the loss by what was paid, the cost, not the sale price.",
        D(A - B) + " ÷ " + D(A) + " = " + DEC(bp), "As a percent that is " + PC(bp)], g: { cost: A, sold: B } };
  });

  def("profit", "cost_from_profit", function (r) {
    var A = r.int(10, 60) * 10000, bp = r.pick(GAINS), B = A * (10000 + bp) / 10000;
    return { q: "A home sold for " + D(B) + ". That was a " + PC(bp) + " profit over what the seller paid. What did the seller pay?", a: [A * 100, "usd"],
      m: [div(B * (10000 - bp), 100)], w: [div(B * bp, 100), div(B * (10000 + bp), 100)],
      s: ["The cost is 100%. The profit adds " + PC(bp) + ", so the sale price is " + PC(10000 + bp) + " of the cost.",
        "Sale price = Cost × " + DEC(10000 + bp) + ". You want the cost, so divide.", D(B) + " ÷ " + DEC(10000 + bp) + " = " + D(A)], g: { sold: B, bp: bp } };
  });

  def("profit", "cost_from_loss", function (r) {
    var A = r.int(10, 60) * 10000, bp = r.pick(GAINS), B = A * (10000 - bp) / 10000;
    return { q: "A home sold for " + D(B) + ". That was a " + PC(bp) + " loss from what the seller paid. What did the seller pay?", a: [A * 100, "usd"],
      m: [div(B * (10000 + bp), 100)], w: [div(B * (10000 - bp), 100), div(B * bp, 100)],
      s: ["The cost is 100%. The loss takes away " + PC(bp) + ", so the sale price is " + PC(10000 - bp) + " of the cost.",
        "Sale price = Cost × " + DEC(10000 - bp) + ". You want the cost, so divide.", D(B) + " ÷ " + DEC(10000 - bp) + " = " + D(A)], g: { sold: B, bp: bp } };
  });

  def("profit", "appr_value", function (r) {
    var A = r.int(10, 60) * 10000, bp = r.pick([200, 300, 400, 500]), n = r.int(2, 5), gain = A * bp * n / 10000;
    return { q: "A home was bought for " + D(A) + ". It gained " + PC(bp) + " of that original price each year for " + n + " years. What is it worth now?",
      a: [(A + gain) * 100, "usd"], m: [(A + gain / n) * 100, gain * 100], w: [(A - gain) * 100],
      s: ["Gain for one year. " + D(A) + " × " + DEC(bp) + " = " + D(gain / n), "Gain for " + n + " years. " + D(gain / n) + " × " + n + " = " + D(gain),
        "Add it to the price paid. " + D(A) + " + " + D(gain) + " = " + D(A + gain)], g: { cost: A, bp: bp, years: n } };
  });

  def("profit", "depr_annual", function (r) {
    var n = r.pick([20, 25, 40, 50]), Cst = n * r.int(4, 30) * 1000, per = Cst / n;
    return { q: "A building cost " + D(Cst) + ". Its useful life is " + n + " years. With straight line depreciation, how much value does it lose each year?",
      a: [per * 100, "usd"], w: [Cst * n, per * 1000, per * 10, per * 200],
      s: ["Straight line means the same amount every year.", "Yearly depreciation = Cost ÷ Years of useful life.", D(Cst) + " ÷ " + n + " = " + D(per)],
      g: { cost: Cst, life: n } };
  });

  def("profit", "depr_value", function (r) {
    var n = r.pick([20, 25, 40, 50]), Cst = n * r.int(4, 30) * 1000, per = Cst / n, k = r.int(2, n / 2), lost = per * k;
    return { q: "A building cost " + D(Cst) + " and has a useful life of " + n + " years. With straight line depreciation, what is it worth on the books after " + k + " years?",
      a: [(Cst - lost) * 100, "usd"], m: [lost * 100, (Cst - per) * 100], w: [per * 100],
      s: ["Yearly depreciation. " + D(Cst) + " ÷ " + n + " = " + D(per), "Depreciation so far. " + D(per) + " × " + k + " = " + D(lost),
        "Take it off the cost. " + D(Cst) + " − " + D(lost) + " = " + D(Cst - lost)], g: { cost: Cst, life: n, years: k } };
  });

  /* 4. Loans and down payments */

  def("finance", "down_payment", function (r) {
    var P = r.int(30, 160) * 5000, bp = r.pick([350, 500, 1000, 1500, 2000, 2500]), down = P * bp / 100;
    return { q: "A buyer pays " + D(P) + " for a home and puts " + PC(bp) + " down. How much is the down payment?", a: [down, "usd"],
      m: [P * 100 - down], w: [down / 10, P * (bp + 500) / 100, down * 2],
      s: ["Down payment = Price × Down payment percent.", D(P) + " × " + DEC(bp) + " = " + C(down)], g: { price: P, bp: bp } };
  });

  def("finance", "loan_amount", function (r) {
    var P = r.int(30, 160) * 5000, bp = r.pick([350, 500, 1000, 1500, 2000, 2500]), down = P * bp / 100;
    return { q: "A buyer pays " + D(P) + " for a home and puts " + PC(bp) + " down. How much is the loan?", a: [P * 100 - down, "usd"],
      m: [down], w: [P * 100 - down / 10, P * 100 + down],
      s: ["Down payment. " + D(P) + " × " + DEC(bp) + " = " + C(down), "Loan = Price − Down payment. " + D(P) + " − " + C(down) + " = " + C(P * 100 - down)],
      g: { price: P, bp: bp } };
  });

  def("finance", "ltv", function (r) {
    var P = r.int(15, 90) * 10000, bp = r.pick([7000, 7500, 8000, 8500, 9000, 9500, 9650]), L = P * bp / 10000;
    return { q: "A home is bought for " + D(P) + " and appraises for the same amount. The loan is " + D(L) + ". What is the loan to value ratio (LTV)?",
      a: [bp, "pct"], m: [10000 - bp], w: [div(P * 10000, L), bp - 500, bp + 250],
      s: ["LTV = Loan ÷ Value.", D(L) + " ÷ " + D(P) + " = " + DEC(bp), "As a percent that is " + PC(bp)], g: { value: P, loan: L } };
  });

  def("finance", "points_cost", function (r) {
    var L = r.int(10, 60) * 10000, P = L + r.int(2, 10) * 10000, bp = r.pick([100, 150, 200, 250, 300]), cost = L * bp / 100;
    var pts = fmt(bp, "num") + (bp === 100 ? " discount point" : " discount points");
    return { q: "A buyer pays " + D(P) + " for a home and gets a " + D(L) + " loan. The lender charges " + pts + ". How much do the points cost?",
      a: [cost, "usd"], m: [P * bp / 100], w: [cost / 10, cost * 10],
      s: ["One point is 1% of the loan amount, never the price.", pts.replace(" discount", "") + " = " + PC(bp) + " = " + DEC(bp),
        D(L) + " × " + DEC(bp) + " = " + C(cost)], g: { loan: L, price: P, bp: bp } };
  });

  def("finance", "simple_interest", function (r) {
    var L = r.int(2, 40) * 5000, bp = r.int(8, 18) * 50, t = r.int(2, 5), one = L * bp / 100, a = one * t;
    return { q: "You borrow " + D(L) + " at " + PC(bp) + " simple interest for " + t + " years. How much interest do you pay in all?", a: [a, "usd"],
      m: [one, L * 100 + a], w: [a / 10],
      s: ["Interest = Principal × Rate × Time.", "One year. " + D(L) + " × " + DEC(bp) + " = " + C(one), t + " years. " + C(one) + " × " + t + " = " + C(a)],
      g: { loan: L, bp: bp, years: t } };
  });

  def("finance", "interest_months", function (r) {
    var L = r.int(2, 40) * 6000, bp = r.int(8, 18) * 50, mo = r.pick([3, 6, 9, 18]), one = L * bp / 100, a = div(L * bp * mo, 1200);
    return { q: "You borrow " + D(L) + " at " + PC(bp) + " simple interest a year. You pay it back after " + mo + " months. How much interest do you owe?",
      a: [a, "usd"], m: [one], w: [one * mo, div(one, mo), a * 2],
      s: ["Interest for a full year. " + D(L) + " × " + DEC(bp) + " = " + C(one), "Time has to be in years. " + mo + " months = " + mo + " ÷ 12 of a year.",
        C(one) + " × " + mo + " ÷ 12 = " + C(a)], g: { loan: L, bp: bp, months: mo } };
  });

  def("finance", "month_interest", function (r) {
    var L = r.int(10, 50) * 12000, bp = r.int(8, 16) * 50, year = L * bp / 100, a = div(L * bp, 1200);
    return { q: "A loan balance is " + D(L) + ". The interest rate is " + PC(bp) + " a year. How much interest is due for one month?", a: [a, "usd"],
      m: [year], w: [div(year, 10), a * 2, div(L * bp, 36500)],
      s: ["Interest for a year. " + D(L) + " × " + DEC(bp) + " = " + C(year), "One month is one twelfth of a year. " + C(year) + " ÷ 12 = " + C(a)],
      g: { loan: L, bp: bp } };
  });

  /* The real payment of a 30 year loan, so the numbers look like a real statement. It is a given. */
  function payment(L, bp) { var i = bp / 120000; return Math.round(L * 100 * i / (1 - Math.pow(1 + i, -360))); }

  def("finance", "first_principal", function (r) {
    var L = r.int(10, 50) * 12000, bp = r.int(10, 15) * 50, pmt = payment(L, bp), int = div(L * bp, 1200), prin = pmt - int;
    return { q: "A " + D(L) + " loan at " + PC(bp) + " has a monthly principal and interest payment of " + C(pmt) + ". How much of the first payment goes to principal?",
      a: [prin, "usd"], m: [int], w: [div(pmt, 2), pmt - div(int, 2), prin * 2],
      s: ["First month of interest. " + D(L) + " × " + DEC(bp) + " ÷ 12 = " + C(int), "Whatever is left of the payment pays down the loan.",
        C(pmt) + " − " + C(int) + " = " + C(prin)], g: { loan: L, bp: bp, pmt: pmt } };
  });

  def("finance", "first_balance", function (r) {
    var L = r.int(10, 50) * 12000, bp = r.int(10, 15) * 50, pmt = payment(L, bp), int = div(L * bp, 1200), prin = pmt - int;
    return { q: "A " + D(L) + " loan at " + PC(bp) + " has a monthly principal and interest payment of " + C(pmt) + ". What is the loan balance after the first payment?",
      a: [L * 100 - prin, "usd"], m: [L * 100 - pmt, L * 100 - int], w: [L * 100 + int - prin],
      s: ["First month of interest. " + D(L) + " × " + DEC(bp) + " ÷ 12 = " + C(int), "Principal paid. " + C(pmt) + " − " + C(int) + " = " + C(prin),
        "Only the principal lowers the balance. " + D(L) + " − " + C(prin) + " = " + C(L * 100 - prin)], g: { loan: L, bp: bp, pmt: pmt } };
  });

  /* 5. Property tax. mt is the millage in tenths of a mill. */

  function MILLS(mt) { return fmt(mt * 10, "mills"); }
  function MDEC(mt) { return fmt(mt * 10, "dec"); }

  def("proptax", "mills_to_dec", function (r) {
    var mt = r.pick([80, 120, 180, 200, 250, 75, 155, 225, 60, 100]), a = mt * 10;
    return { q: "Write " + MILLS(mt) + " as a decimal you can multiply by.", a: [a, "dec"], w: [a * 10, a * 100, a / 10, a * 1000],
      s: ["One mill is one thousandth. That is $1 of tax for every $1,000 of taxable value.", "Divide the mills by 1,000. That moves the decimal point three places to the left.",
        MILLS(mt).replace(/ mills?/, "") + " ÷ 1,000 = " + fmt(a, "dec")], g: { mt: mt } };
  });

  def("proptax", "tax_mills", function (r) {
    var V = r.int(8, 60) * 10000, mt = r.int(24, 50) * 5, tax = V * mt / 100;
    return { q: "A property has a taxable value of " + D(V) + ". The total millage rate is " + MILLS(mt) + ". What is the yearly property tax?", a: [tax, "usd"],
      w: [tax * 10, tax / 10, V * (mt + 10) / 100, V * (mt - 10) / 100],
      s: ["Tax = Taxable value × Millage rate.", "Change mills to a decimal by dividing by 1,000. " + MILLS(mt) + " = " + MDEC(mt), D(V) + " × " + MDEC(mt) + " = " + C(tax)],
      g: { value: V, mt: mt } };
  });

  def("proptax", "tax_exempt", function (r) {
    var A = r.int(12, 60) * 10000, E = r.pick([25000, 30000, 50000, 55000]), mt = r.int(24, 50) * 5, tax = (A - E) * mt / 100;
    return { q: "A property has an assessed value of " + D(A) + " and exemptions that total " + D(E) + ". The millage rate is " + MILLS(mt) + ". What is the yearly property tax?",
      a: [tax, "usd"], m: [A * mt / 100], w: [E * mt / 100, tax * 10, (A + E) * mt / 100],
      s: ["Take the exemptions off first. Taxable value = Assessed value − Exemptions.", D(A) + " − " + D(E) + " = " + D(A - E),
        "Change mills to a decimal. " + MILLS(mt) + " = " + MDEC(mt), D(A - E) + " × " + MDEC(mt) + " = " + C(tax)], g: { assessed: A, exempt: E, mt: mt } };
  });

  /* The two homestead amounts are named in the question itself, so it is right whatever the
     current year's adjusted amount is. remath_lessons.js says where the amounts come from. */
  def("proptax", "tax_homestead", function (r) {
    var A = r.int(10, 60) * 10000, h1 = 25000, h2 = 25000, st = r.int(10, 16) * 5, ot = r.int(16, 30) * 5;
    var school = (A - h1) * st / 100, other = (A - h1 - h2) * ot / 100;
    return { q: "A homesteaded home has an assessed value of " + D(A) + ". Use a " + D(h1) + " exemption for all taxes and a second " + D(h2) + " exemption that does not count for school taxes. School millage is " + MILLS(st) + ". All other millage is " + MILLS(ot) + ". What is the total yearly tax?",
      a: [school + other, "usd"], m: [(A - h1 - h2) * (st + ot) / 100, (A - h1) * (st + ot) / 100], w: [A * (st + ot) / 100],
      s: ["School taxes get only the first exemption. " + D(A) + " − " + D(h1) + " = " + D(A - h1), "School tax. " + D(A - h1) + " × " + MDEC(st) + " = " + C(school),
        "All other taxes get both exemptions. " + D(A) + " − " + D(h1) + " − " + D(h2) + " = " + D(A - h1 - h2), "Other tax. " + D(A - h1 - h2) + " × " + MDEC(ot) + " = " + C(other),
        "Add them. " + C(school) + " + " + C(other) + " = " + C(school + other)], g: { assessed: A, h1: h1, h2: h2, st: st, ot: ot } };
  });

  /* The amounts of the 2027 tax roll (Amendment 3, approved November 3, 2026), again named in the
     question: one amount for school taxes, a larger one for everything else. */
  def("proptax", "tax_homestead_new", function (r) {
    var A = r.int(20, 70) * 10000, hs = 25000, ho = 150000, st = r.int(10, 16) * 5, ot = r.int(16, 30) * 5;
    var school = (A - hs) * st / 100, other = (A - ho) * ot / 100;
    return { q: "A homesteaded home has an assessed value of " + D(A) + ". Use a " + D(hs) + " exemption for school taxes and a " + D(ho) + " exemption for all other taxes. School millage is " + MILLS(st) + ". All other millage is " + MILLS(ot) + ". What is the total yearly tax?",
      a: [school + other, "usd"], m: [(A - ho) * (st + ot) / 100, (A - hs) * (st + ot) / 100], w: [A * (st + ot) / 100, (A - hs - ho) * (st + ot) / 100],
      s: ["Work the two kinds of tax apart. Each one has its own exemption.", "School taxable value. " + D(A) + " − " + D(hs) + " = " + D(A - hs),
        "School tax. " + D(A - hs) + " × " + MDEC(st) + " = " + C(school), "Other taxable value. " + D(A) + " − " + D(ho) + " = " + D(A - ho),
        "Other tax. " + D(A - ho) + " × " + MDEC(ot) + " = " + C(other), "Add them. " + C(school) + " + " + C(other) + " = " + C(school + other)],
      g: { assessed: A, hs: hs, ho: ho, st: st, ot: ot } };
  });

  def("proptax", "mills_from_tax", function (r) {
    var V = r.int(8, 60) * 10000, mt = r.int(24, 50) * 5, tax = V * mt / 100;
    return { q: "The yearly tax bill is " + C(tax) + " on a taxable value of " + D(V) + ". What is the millage rate?", a: [mt * 10, "mills"],
      w: [mt, mt * 100, (mt + 10) * 10, (mt - 10) * 10],
      s: ["You want the rate. Rate = Part ÷ Whole. The tax is the part.", C(tax) + " ÷ " + D(V) + " = " + MDEC(mt),
        "Multiply by 1,000 to turn the decimal into mills. " + MDEC(mt) + " × 1,000 = " + MILLS(mt)], g: { tax: tax, value: V } };
  });

  /* 6. Florida transfer taxes */

  function price(r) { return r.int(120, 800) * 1000 + (r.f() < 0.4 ? r.pick([50, 25, 75, 450, 925, 10]) : 0); }
  function roundUpLine(P, units) {
    return P % 100 ? "Count the hundreds, and round any part of $100 up. " + D(P) + " ÷ 100 = " + fmt(P, "num") + ", so " + N(units) + " taxable units."
      : "Count the hundreds. " + D(P) + " ÷ 100 = " + N(units) + " taxable units.";
  }
  function cents(c) { return "$0." + (c < 10 ? "0" : "") + c; }

  def("transfer", "deed_stamps", function (r) {
    var P = price(r), u = ceil100(P), a = u * FL.deed;
    return { q: "A home in Florida, outside Miami-Dade County, sells for " + D(P) + ". How much are the documentary stamps on the deed?", a: [a, "usd"],
      m: [u * FL.note, div(P * 2, 10)], w: [u * FL.mdDeed, a * 10, P % 100 ? div(P * FL.deed, 100) : 0],
      s: ["Stamps on the deed are " + cents(FL.deed) + " for each $100 of the price, or any part of $100.", roundUpLine(P, u), N(u) + " × " + cents(FL.deed) + " = " + C(a)],
      g: { price: P } };
  });

  def("transfer", "note_stamps", function (r) {
    var L = price(r), u = ceil100(L), a = u * FL.note;
    return { q: "A buyer signs a new note and mortgage for " + D(L) + ". How much are the documentary stamps on the note?", a: [a, "usd"],
      m: [u * FL.deed, div(L * 2, 10)], w: [a * 10, u * FL.mdDeed, L % 100 ? div(L * FL.note, 100) : 0],
      s: ["Stamps on the note are " + cents(FL.note) + " for each $100 of the note, or any part of $100.", roundUpLine(L, u), N(u) + " × " + cents(FL.note) + " = " + C(a)],
      g: { note: L } };
  });

  def("transfer", "intangible", function (r) {
    var L = r.int(160, 1200) * 500, a = L / 5, u = ceil100(L);
    return { q: "A buyer takes out a new mortgage for " + D(L) + ". How much is the intangible tax?", a: [a, "usd"],
      m: [u * FL.note, u * FL.deed], w: [a * 10, a / 10],
      s: ["Intangible tax on a new mortgage is 2 mills. As a decimal that is 0.002.", "It is figured on the exact amount. There is no rounding up to $100 here.",
        D(L) + " × 0.002 = " + C(a)], g: { loan: L } };
  });

  def("transfer", "transfer_all", function (r) {
    var P = r.int(120, 800) * 1000, L = Math.round(P * r.pick([75, 80, 90, 95]) / 100000) * 1000, pu = ceil100(P), lu = ceil100(L);
    var deed = pu * FL.deed, note = lu * FL.note, intan = L / 5;
    return { q: "A home in Florida, outside Miami-Dade County, sells for " + D(P) + ". The buyer gets a new mortgage for " + D(L) + ". What is the total of the three state transfer taxes: stamps on the deed, stamps on the note, and intangible tax?",
      a: [deed + note + intan, "usd"], m: [deed + note, deed], w: [deed + pu * FL.note + P / 5, deed + intan, note + intan],
      s: ["Stamps on the deed use the price. " + N(pu) + " × " + cents(FL.deed) + " = " + C(deed), "Stamps on the note use the loan. " + N(lu) + " × " + cents(FL.note) + " = " + C(note),
        "Intangible tax uses the loan. " + D(L) + " × 0.002 = " + C(intan), "Add all three. " + C(deed) + " + " + C(note) + " + " + C(intan) + " = " + C(deed + note + intan)],
      g: { price: P, loan: L } };
  });

  def("transfer", "deed_md_home", function (r) {
    var P = price(r), u = ceil100(P), a = u * FL.mdDeed;
    return { q: "A single family home in Miami-Dade County sells for " + D(P) + ". How much are the documentary stamps on the deed?", a: [a, "usd"],
      m: [u * FL.deed, u * (FL.mdDeed + FL.mdSurtax)], w: [u * FL.mdSurtax, u * FL.note],
      s: ["Miami-Dade County has its own rate. It is " + cents(FL.mdDeed) + " for each $100, or any part of $100.", "A single family home does not pay the extra surtax.",
        roundUpLine(P, u), N(u) + " × " + cents(FL.mdDeed) + " = " + C(a)], g: { price: P } };
  });

  def("transfer", "deed_md_other", function (r) {
    var P = price(r), u = ceil100(P), base = u * FL.mdDeed, sur = u * FL.mdSurtax;
    return { q: "A vacant lot in Miami-Dade County sells for " + D(P) + ". It is not a single family home, so the surtax applies. What is the total tax on the deed?",
      a: [base + sur, "usd"], m: [base, u * FL.deed], w: [sur, u * (FL.deed + FL.mdSurtax)],
      s: [roundUpLine(P, u), "Miami-Dade rate. " + N(u) + " × " + cents(FL.mdDeed) + " = " + C(base), "Surtax. " + N(u) + " × " + cents(FL.mdSurtax) + " = " + C(sur),
        "Add them. " + C(base) + " + " + C(sur) + " = " + C(base + sur)], g: { price: P } };
  });

  /* 7. Prorations. Every question says who has the day of closing and which method to use. */

  function dateOf(m, d) { return MONTHS[m] + " " + d; }
  function daily(amountCents, den) { return "$" + (amountCents / 100 / den).toFixed(4); }

  def("proration", "pro_days", function (r) {
    var m = r.int(1, 10), d = r.int(2, 27), a = doy(m, d);
    return { q: "How many days are there from January 1 through " + dateOf(m, d) + "? Count both days. Use a 365 day year, so February has 28 days.", a: [a, "days"],
      m: [a - 1, m * 30 + d], w: [a + 1, a + 2, a - 2],
      s: ["Add the full months, then the days in the last month.", countLine(m, d, a)], g: { m: m, d: d } };
  });

  def("proration", "pro_tax_365", function (r) {
    var T = r.int(18, 96) * 100, m = r.int(1, 10), d = r.int(2, 27), days = doy(m, d) - 1, a = div(T * 100 * days, 365);
    return { q: "Closing is on " + dateOf(m, d) + ". Property taxes for the year are " + D(T) + " and will be paid at the end of the year. The seller pays for January 1 through the day before closing. The buyer has the day of closing. Use the 365 day method. How much does the seller owe the buyer?",
      a: [a, "usd"], m: [div(T * 100 * (365 - days), 365), div(T * 100 * (days + 1), 365)], w: [div(T * 100 * (m * 30 + d - 1), 360)],
      s: ["Count the seller's days, January 1 through " + dateOf(m, d - 1) + ".", countLine(m, d - 1, days), "Tax for one day. " + D(T) + " ÷ 365 = about " + daily(T * 100, 365) + ". Keep the full number in your calculator.",
        D(T) + " ÷ 365 × " + days + " = " + C(a)], g: { tax: T, m: m, d: d } };
  });

  def("proration", "pro_tax_360", function (r) {
    var T = r.int(18, 96) * 100, m = r.int(1, 10), d = r.int(2, 27), days = m * 30 + d - 1, a = div(T * 100 * days, 360);
    return { q: "Closing is on " + dateOf(m, d) + ". Property taxes for the year are " + D(T) + " and will be paid at the end of the year. The seller pays for January 1 through the day before closing. Use the 30 day month method, where every month has 30 days and the year has 360. How much does the seller owe the buyer?",
      a: [a, "usd"], m: [div(T * 100 * (360 - days), 360), div(T * 100 * (doy(m, d) - 1), 365)], w: [div(T * 100 * (days + 1), 360)],
      s: ["Count the seller's days. " + m + (m === 1 ? " full month" : " full months") + " × 30 = " + m * 30 + ", plus " + (d - 1) + (d === 2 ? " day" : " days") + " in " + MONTHS[m] + " = " + fmt(days, "days"),
        "Tax for one day. " + D(T) + " ÷ 360 = about " + daily(T * 100, 360) + ". Keep the full number in your calculator.", D(T) + " ÷ 360 × " + days + " = " + C(a)],
      g: { tax: T, m: m, d: d } };
  });

  def("proration", "pro_rent", function (r) {
    var m = r.int(0, 11), dim = DIM[m], d = r.int(5, 25), R = r.int(8, 40) * 100, days = dim - d + 1, a = div(R * 100 * days, dim);
    return { q: "A rental home closes on " + dateOf(m, d) + ". The tenant paid " + D(R) + " rent on " + dateOf(m, 1) + " for the whole month, and the seller has it. The buyer gets the rent for the day of closing through the end of the month. " + MONTHS[m] + " has " + dim + " days. How much rent does the seller give the buyer?",
      a: [a, "usd"], m: [div(R * 100 * (d - 1), dim), div(R * 100 * (dim - d), dim)], w: [dim !== 30 ? div(R * 100 * (31 - d), 30) : 0, div(R * 100, 2)],
      s: ["Count the buyer's days, " + dateOf(m, d) + " through " + dateOf(m, dim) + ". " + dim + " − " + d + " + 1 = " + fmt(days, "days") + ". The + 1 is there because the day of closing counts.",
        "Rent for one day. " + D(R) + " ÷ " + dim + " = about " + daily(R * 100, dim), D(R) + " ÷ " + dim + " × " + days + " = " + C(a)], g: { rent: R, m: m, d: d } };
  });

  def("proration", "pro_interest", function (r) {
    var B = r.int(10, 45) * 10000, bp = r.int(8, 14) * 50, m = r.int(0, 11), d = r.int(5, 25), days = d - 1, year = B * bp / 100, a = div(B * bp * days, 36500);
    return { q: "A buyer takes over the seller's loan. The balance is " + D(B) + " at " + PC(bp) + " interest. Interest is paid at the end of each month. Closing is on " + dateOf(m, d) + ", and the seller owes the interest for " + dateOf(m, 1) + " through " + dateOf(m, d - 1) + ". Use a 365 day year. How much interest does the seller owe?",
      a: [a, "usd"], m: [div(B * bp * d, 36500), div(B * bp, 1200)], w: [div(B * bp * days, 36000), year],
      s: ["Interest for a year. " + D(B) + " × " + DEC(bp) + " = " + C(year), "Interest for one day. " + C(year) + " ÷ 365 = about " + daily(year, 365),
        "The seller has " + fmt(days, "days") + ".", C(year) + " ÷ 365 × " + days + " = " + C(a)], g: { balance: B, bp: bp, d: d } };
  });

  /* 8. Area and land */

  var SQFT_ACRE = 43560;
  var ACRE_LOTS = [[165, 264, 100], [330, 264, 200], [330, 660, 500], [660, 660, 1000], [1320, 1320, 4000], [660, 1320, 2000], [330, 330, 250], [165, 528, 200], [132, 330, 100], [264, 825, 500]];

  def("area", "area_rect", function (r) {
    var L = r.int(8, 40) * 5, W = r.int(6, 30) * 5;
    if (W === L) W += 5;
    return { q: "A lot is " + L + " feet by " + W + " feet. How many square feet is it?", a: [L * W * 100, "sqft"], m: [2 * (L + W) * 100],
      w: [(L + W) * 100, L * W * 50, L * W * 200],
      s: ["Area of a rectangle = Length × Width.", L + " × " + W + " = " + fmt(L * W * 100, "sqft")], g: { l: L, w: W } };
  });

  def("area", "sqft_to_acres", function (r) {
    var ac = r.pick([25, 50, 75, 100, 150, 200, 250, 500, 1000]), sq = ac * SQFT_ACRE / 100;
    return { q: "A parcel has " + N(sq) + " square feet. How many acres is that?", a: [ac, "acres"], w: [ac * 10, ac / 10, div(sq * 100, 5280), ac * 2, ac * 4],
      s: ["One acre is 43,560 square feet.", "Square feet ÷ 43,560 = Acres.", N(sq) + " ÷ 43,560 = " + fmt(ac, "acres")], g: { sqft: sq } };
  });

  def("area", "acres_to_sqft", function (r) {
    var ac = r.pick([25, 50, 75, 100, 150, 200, 250, 500, 1000]), sq = ac * SQFT_ACRE / 100;
    return { q: "How many square feet are in " + fmt(ac, "acres") + "?", a: [sq * 100, "sqft"], w: [ac * 5280, ac * 4356, ac * 640, sq * 1000],
      s: ["One acre is 43,560 square feet.", "Acres × 43,560 = Square feet.", fmt(ac, "num") + " × 43,560 = " + fmt(sq * 100, "sqft")], g: { acres100: ac } };
  });

  def("area", "lot_acres", function (r) {
    var p = r.pick(ACRE_LOTS), sq = p[0] * p[1];
    return { q: "A parcel is " + N(p[0]) + " feet by " + N(p[1]) + " feet. How many acres is it?", a: [p[2], "acres"],
      w: [p[2] * 10, p[2] * 2, div(p[2], 2), div(sq * 100, 5280), p[2] * 4],
      s: ["Find the square feet first. " + N(p[0]) + " × " + N(p[1]) + " = " + N(sq), "Then divide by 43,560. " + N(sq) + " ÷ 43,560 = " + fmt(p[2], "acres")],
      g: { l: p[0], w: p[1] } };
  });

  def("area", "price_per_sqft", function (r) {
    var sq = r.int(9, 40) * 100, pp = r.int(110, 420), P = sq * pp;
    return { q: "A home with " + N(sq) + " square feet of living area sells for " + D(P) + ". What is the price per square foot?", a: [pp * 100, "usd"],
      w: [pp * 10, pp * 1000, (pp + 25) * 100, (pp - 20) * 100],
      s: ["Price per square foot = Price ÷ Square feet.", D(P) + " ÷ " + N(sq) + " = " + D(pp)], g: { price: P, sqft: sq } };
  });

  def("area", "cost_per_acre", function (r) {
    var p = r.pick(ACRE_LOTS), ppa = r.int(4, 60) * 1000, sq = p[0] * p[1], total = p[2] * ppa;
    return { q: "Land sells for " + D(ppa) + " an acre. What does a parcel " + N(p[0]) + " feet by " + N(p[1]) + " feet cost?", a: [total, "usd"],
      m: [ppa * 100], w: [total * 2, div(total, 2), total * 10],
      s: ["Square feet. " + N(p[0]) + " × " + N(p[1]) + " = " + N(sq), "Acres. " + N(sq) + " ÷ 43,560 = " + fmt(p[2], "num"),
        "Cost. " + fmt(p[2], "num") + " × " + D(ppa) + " = " + C(total)], g: { l: p[0], w: p[1], perAcre: ppa } };
  });

  def("area", "front_foot", function (r) {
    var front = r.int(10, 30) * 5, depth = r.int(20, 40) * 5, rate = r.int(4, 30) * 50;
    if (depth === front) depth += 5;
    return { q: "A lot has " + front + " feet along the road and is " + depth + " feet deep. It sells for " + D(rate) + " a front foot. What is the price?", a: [front * rate * 100, "usd"],
      m: [depth * rate * 100], w: [(front + depth) * rate * 100, front * rate * 50],
      s: ["Front feet are the feet along the road. The depth does not count.", front + " × " + D(rate) + " = " + D(front * rate)], g: { front: front, depth: depth, rate: rate } };
  });

  var QUARTERS = ["NE", "NW", "SE", "SW"], HALVES = ["N", "S", "E", "W"];
  function sectionPart(r) {
    var shape = r.pick([[4], [4, 4], [2, 4], [4, 4, 4], [2, 4, 4], [2]]), acres = 640, words = [], math = ["640"];
    shape.forEach(function (n) {
      acres = acres / n;
      words.push((n === 4 ? r.pick(QUARTERS) + " ¼" : r.pick(HALVES) + " ½"));
      math.push("÷ " + n);
    });
    return { shape: shape, acres: acres, text: "the " + words.join(" of the ") + " of a section", math: math.join(" ") };
  }
  var SECTION_SIZES = [5, 10, 20, 40, 80, 160, 320, 640];

  def("area", "section_part", function (r) {
    var p = sectionPart(r);
    return { q: "How many acres are in " + p.text + "?", a: [p.acres * 100, "acres"], w: SECTION_SIZES.map(function (n) { return n * 100; }),
      s: ["A section is 640 acres.", "Read the description from the right. Divide by 4 for each ¼ and by 2 for each ½.", p.math + " = " + fmt(p.acres * 100, "acres")],
      g: { shape: p.shape } };
  });

  def("area", "section_cost", function (r) {
    var p = sectionPart(r), ppa = r.int(2, 20) * 500, total = p.acres * ppa;
    return { q: "A buyer pays " + D(ppa) + " an acre for " + p.text + ". What is the total price?", a: [total * 100, "usd"],
      w: [total * 200, total * 50, total * 400, 640 * ppa * 100, total * 25],
      s: ["A section is 640 acres. " + p.math + " = " + fmt(p.acres * 100, "acres"), N(p.acres) + " × " + D(ppa) + " = " + D(total)], g: { shape: p.shape, perAcre: ppa } };
  });

  def("area", "sections_acres", function (r) {
    var n = r.int(2, 9);
    return { q: "How many acres are in " + n + " sections of land?", a: [n * 64000, "acres"], w: [n * 16000, n * 3600, n * 32000, n * 6400],
      s: ["One section is 640 acres. It is one mile on each side.", n + " × 640 = " + fmt(n * 64000, "acres")], g: { n: n } };
  });

  def("area", "carpet_cost", function (r) {
    var L = r.int(4, 10) * 3, W = r.int(3, 8) * 3, pr = r.int(18, 60), yd = L * W / 9;
    return { q: "A room is " + L + " feet by " + W + " feet. Carpet costs " + D(pr) + " a square yard. What does the carpet cost?", a: [yd * pr * 100, "usd"],
      m: [L * W / 3 * pr * 100, L * W * pr * 100], w: [yd * pr * 50],
      s: ["Square feet. " + L + " × " + W + " = " + N(L * W), "One square yard is 3 feet by 3 feet, so it is 9 square feet. " + N(L * W) + " ÷ 9 = " + N(yd) + " square yards.",
        N(yd) + " × " + D(pr) + " = " + D(yd * pr)], g: { l: L, w: W, perYard: pr } };
  });

  def("area", "triangle", function (r) {
    var b = r.int(6, 30) * 10, ht = r.int(4, 20) * 10, a = b * ht / 2;
    return { q: "A lot is a triangle. The base is " + b + " feet and the height is " + ht + " feet. How many square feet is it?", a: [a * 100, "sqft"],
      m: [b * ht * 100], w: [(b + ht) * 100, a * 50],
      s: ["Area of a triangle = Base × Height ÷ 2.", b + " × " + ht + " = " + N(b * ht), N(b * ht) + " ÷ 2 = " + fmt(a * 100, "sqft")], g: { base: b, height: ht } };
  });

  /* 9. Investment basics */

  var CAPS = [500, 600, 700, 750, 800, 900, 1000];

  def("invest", "noi", function (r) {
    var G0 = r.int(6, 40) * 10000, v = r.pick([5, 8, 10]), egi = G0 * (100 - v) / 100;
    var E = Math.round(G0 * r.int(15, 40) / 100000) * 1000, M = r.int(10, 30) * 1000, noi = egi - E;
    return { q: "An apartment building could collect " + D(G0) + " a year if every unit were rented. Vacancy and collection loss is " + v + "%. Operating expenses are " + D(E) + " a year. The owner also pays " + D(M) + " a year on the mortgage. What is the net operating income (NOI)?",
      a: [noi * 100, "usd"], m: [(noi - M) * 100, (G0 - E) * 100], w: [egi * 100, (G0 - E - M) * 100],
      s: ["Take out the vacancy loss first. " + D(G0) + " × " + DEC(v * 100) + " = " + D(G0 - egi), "Income actually collected. " + D(G0) + " − " + D(G0 - egi) + " = " + D(egi),
        "Take out the operating expenses. " + D(egi) + " − " + D(E) + " = " + D(noi), "Leave the mortgage payment out. It is not an operating expense. NOI is " + D(noi)],
      g: { gross: G0, vac: v, expenses: E, mortgage: M } };
  });

  def("invest", "cap_value", function (r) {
    var V = r.int(20, 300) * 10000, bp = r.pick(CAPS), noi = V * bp / 10000;
    return { q: "A building has a net operating income of " + D(noi) + " a year. Buyers in the area want a " + PC(bp) + " cap rate. What is the building worth?", a: [V * 100, "usd"],
      m: [div(noi * bp, 100)], w: [V * 1000, V * 10, div(noi * (10000 + bp), 100)],
      s: ["Value = NOI ÷ Cap rate.", "Change the percent to a decimal. " + PC(bp) + " = " + DEC(bp), D(noi) + " ÷ " + DEC(bp) + " = " + D(V)], g: { noi: noi, bp: bp } };
  });

  def("invest", "cap_rate", function (r) {
    var V = r.int(20, 300) * 10000, bp = r.pick(CAPS), noi = V * bp / 10000;
    return { q: "A building sells for " + D(V) + ". Its net operating income is " + D(noi) + " a year. What is the cap rate?", a: [bp, "pct"],
      w: [div(V * 100, noi), bp + 100, bp - 100, bp * 10, bp + 250],
      s: ["Cap rate = NOI ÷ Value.", D(noi) + " ÷ " + D(V) + " = " + DEC(bp), "As a percent that is " + PC(bp)], g: { noi: noi, value: V } };
  });

  def("invest", "cap_noi", function (r) {
    var V = r.int(20, 300) * 10000, bp = r.pick(CAPS), noi = V * bp / 10000;
    return { q: "An investor pays " + D(V) + " for a building and wants a " + PC(bp) + " cap rate. How much net operating income must it make each year?", a: [noi * 100, "usd"],
      w: [noi * 1000, noi * 10, V * (bp + 100) / 100, V * (bp - 100) / 100],
      s: ["NOI = Value × Cap rate.", D(V) + " × " + DEC(bp) + " = " + D(noi)], g: { value: V, bp: bp } };
  });

  def("invest", "grm_find", function (r) {
    var mult = r.int(18, 36) * 5, R = r.int(10, 40) * 100, P = mult * R;
    return { q: "A rental home sold for " + D(P) + ". It rents for " + D(R) + " a month. Using the monthly rent, what is the gross rent multiplier (GRM)?", a: [mult * 100, "num"],
      m: [div(mult * 100, 12)], w: [mult * 1000, mult * 10, (mult + 12) * 100],
      s: ["GRM = Price ÷ Gross rent. This question says to use the monthly rent.", D(P) + " ÷ " + D(R) + " = " + mult], g: { price: P, rent: R } };
  });

  def("invest", "grm_value", function (r) {
    var mult = r.int(18, 36) * 5, R = r.int(10, 40) * 100, P = mult * R;
    return { q: "Homes like this one sell at a gross rent multiplier of " + mult + ", using the monthly rent. This home rents for " + D(R) + " a month. What is its estimated value?", a: [P * 100, "usd"],
      m: [P * 1200], w: [div(P * 100, 12), R * 1200, P * 1000],
      s: ["Value = Gross rent × GRM. The multiplier was built from monthly rent, so use the monthly rent.", D(R) + " × " + mult + " = " + D(P)], g: { rent: R, grm: mult } };
  });

  /* ---- building a question ---- */

  var FILL = [1.1, 0.9, 2, 0.5, 1.25, 0.75, 1.5, 10, 0.1, 3, 4, 5];

  function build(id, seed) {
    var T = TEMPLATES[id], r = rng(seed), o = T.fn(r), u = o.a[1], a = o.a[0], right = fmt(a, u), seen = {}, wrong = [];
    seen[right] = 1;
    function take(v) {
      if (wrong.length >= 3 || !(v > 0) || v !== Math.round(v)) return;
      var s = fmt(v, u);
      if (seen[s]) return;
      seen[s] = 1;
      wrong.push(s);
    }
    (o.m || []).forEach(take);
    r.shuffle(o.w || []).forEach(take);
    /* A whole dollar answer keeps whole dollar choices, so the right one never stands out. */
    var step = a % UNITS[u][0] === 0 ? UNITS[u][0] : 1, k = 0;
    while (wrong.length < 3 && k < FILL.length) take(Math.round(a * FILL[k++] / step) * step);
    k = 1;
    while (wrong.length < 3) take(a + (k++) * step);
    var choices = r.shuffle([right].concat(wrong));
    return { id: id, topic: T.topic, seed: seed, text: o.q, choices: choices, answer: choices.indexOf(right), steps: o.s, given: o.g, value: a, unit: u };
  }

  /* n questions from a list of templates: every template gets a turn before one comes back, and
     the same wording never shows twice in one test. */
  function series(ids, n, seed) {
    var r = rng(seed), out = [], bag = [], seen = {};
    while (out.length < n) {
      if (!bag.length) bag = r.shuffle(ids);
      var id = bag.pop(), q = null;
      for (var tries = 0; tries < 8; tries++) {
        q = build(id, r.int(1, 2000000000));
        if (!seen[q.text]) break;
      }
      seen[q.text] = 1;
      out.push(q);
    }
    return out;
  }

  function quiz(topic, n, seed) { return series(BY_TOPIC[topic].templates, n, seed); }

  /* The mixed test: the topics take turns, so 25 questions cover all nine about evenly. */
  function mixed(n, seed) {
    var r = rng(seed), order = r.shuffle(TOPICS), counts = {}, out = [];
    for (var i = 0; i < n; i++) { var t = order[i % order.length].id; counts[t] = (counts[t] || 0) + 1; }
    Object.keys(counts).forEach(function (t) { out = out.concat(quiz(t, counts[t], r.int(1, 2000000000))); });
    return r.shuffle(out);
  }

  function newSeed() { return (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0; }

  var G = {
    FL: FL, TOPICS: TOPICS, TEMPLATES: TEMPLATES, fmt: fmt, rng: rng, build: build, series: series, quiz: quiz, mixed: mixed, newSeed: newSeed,
    /* The Florida calculators, in cents. The formula sheet and the tests use them. */
    calc: {
      deedStamps: function (dollars) { return ceil100(dollars) * FL.deed; },
      deedStampsMiamiDade: function (dollars, singleFamily) { return ceil100(dollars) * (FL.mdDeed + (singleFamily ? 0 : FL.mdSurtax)); },
      noteStamps: function (dollars) { return ceil100(dollars) * FL.note; },
      intangible: function (dollars) { return div(dollars * FL.intangibleMills, 10); }
    }
  };
  if (typeof module === "object" && module.exports) module.exports = G;
  else root.CCCReMathGen = G;
})(typeof window !== "undefined" ? window : this);
