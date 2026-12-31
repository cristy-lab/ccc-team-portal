/* CCC Team Portal, Real estate math: the lessons, the formula sheet and the sources. Owner only,
 * lazily loaded with remath_gen.js, remath.js and remath.css.
 *
 * Words only. remath.js draws them. A lesson is a short run of cards, read one at a time, then a
 * few practice questions made by remath_gen.js. A card is a title and a list of blocks:
 *   ["p", text]                    a paragraph
 *   ["key", text]                  the one thing to remember, in a box
 *   ["eq", [lines]]                formulas
 *   ["list", [lines]]              a short list
 *   ["ex", question, [steps]]      a worked example, the steps are numbered
 *   ["pic", name, options, words]  a drawing, with the words that say what it shows
 *   ["src", text, [source ids]]    a small note that says where a Florida figure comes from
 *
 * Every Florida figure here was read on the official page named in SOURCES on December 31, 2026.
 * tests/remath_copy.test.js works every sum in this file out again and looks for dashes.
 */
(function (root) {
  "use strict";

  var STATUTE = "http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=";

  var SOURCES = {
    deed: ["Florida Statutes, section 201.02(1)(a), stamps on deeds", STATUTE + "0200-0299/0201/Sections/0201.02.html"],
    note: ["Florida Statutes, section 201.08(1), stamps on notes and mortgages", STATUTE + "0200-0299/0201/Sections/0201.08.html"],
    intang: ["Florida Statutes, section 199.133(1), intangible tax on a new mortgage", STATUTE + "0100-0199/0199/Sections/0199.133.html"],
    dorStamps: ["Florida Department of Revenue, Documentary Stamp Tax page, with worked examples", "https://floridarevenue.com/taxes/taxesfees/Pages/doc_stamp.aspx"],
    dorIntang: ["Florida Department of Revenue, Nonrecurring Intangible Tax page", "https://floridarevenue.com/taxes/taxesfees/Pages/nonrecurring_intangible_tax.aspx"],
    md: ["Florida Statutes, sections 201.0205 and 201.031, the Miami-Dade rate and surtax", STATUTE + "0200-0299/0201/Sections/0201.031.html"],
    hs: ["Florida Statutes, section 196.031(1), homestead exemption", STATUTE + "0100-0199/0196/Sections/0196.031.html"],
    hsGuide: ["Florida Department of Revenue, homestead exemption brochure (form PT 113)", "https://floridarevenue.com/property/Documents/pt113.pdf"],
    hsCpi: ["Florida Department of Revenue, homestead inflation chart, revised January 2026", "https://www.floridarevenue.com/property/Documents/cpi_homestead_exemption.pdf"],
    hsNew: ["Florida Department of Revenue, Property Tax Oversight bulletin of November 5, 2026, on Amendment 3", "https://floridarevenue.com/property/Documents/PTO_BUL_26-21.pdf"],
    vote: ["Florida official election results, November 3, 2026, Amendment 3", "https://floridaelectionwatch.gov/Amendments"],
    mill: ["Florida Department of Revenue, homeowner's guide to millage", "https://floridarevenue.com/property/Documents/homeowner_guide_millage.pdf"],
    booklet: ["DBPR Candidate Information Booklet, Real Estate Sales Associate, effective January 2025", "https://www2.myfloridalicense.com/servop/testing/documents/RE_sales_cibs.pdf"],
    course: ["Florida Statutes, section 475.17(2)(a), the 63 hour course", STATUTE + "0400-0499/0475/Sections/0475.17.html"],
    courseExam: ["Florida Administrative Code, Rule 61J2-3.008, the end of course exam", "https://www.flrules.org/gateway/ruleNo.asp?id=61J2-3.008"],
    dbprExam: ["DBPR, Examination Information page", "https://www2.myfloridalicense.com/examination-information/"]
  };

  /* What the state says about the exam itself. */
  var EXAM = {
    facts: [["100", "questions, all multiple choice"], ["3½", "hours to finish"], ["75", "points or more to pass"]],
    lines: [
      "The class before the exam is 63 hours. Its own final exam needs 70% or more to pass.",
      "The state booklet does not say how many of the 100 questions are math. It lists math inside five parts of the exam: commission, legal descriptions, finance, closing computations and taxes.",
      "You may hear that about 10 of the 100 questions are math. We could not confirm that number on an official page, so treat it as a guess.",
      "Calculator rule from the booklet: it must be silent, hand held, battery operated, with no printer and no letter keys.",
      "DBPR says its exams can be taken in English or in Spanish at no extra cost. You ask for it when you book your exam."
    ],
    src: ["booklet", "course", "courseExam", "dbprExam"]
  };

  var LESSONS = [
    {
      id: "percent", title: "Percent basics", sub: "Start here. One simple tool for every percent question.",
      practice: ["p_to_dec", "pct_of", "what_pct", "find_whole", "pct_up"],
      cards: [
        ["What a percent is", [
          ["p", "Percent means out of 100. That is all it is."],
          ["pic", "grid", { n: 25 }, "A square made of 100 small squares. 25 of them are filled in. That is 25 out of 100, or 25%."],
          ["p", "A 6% commission means $6 out of every $100 of the price. A 20% down payment means $20 out of every $100."],
          ["key", "Percent = out of 100."]
        ]],
        ["Percent to decimal", [
          ["p", "Your calculator likes decimals. To turn a percent into a decimal, move the decimal point two places to the left."],
          ["pic", "shift", { from: "6%", to: "0.06", left: true }, "The decimal point in 6% hops two places to the left and it becomes 0.06."],
          ["list", ["6% = 0.06", "7.5% = 0.075", "25% = 0.25", "100% = 1", "150% = 1.5"]],
          ["key", "A number with no decimal point has one hiding at the end. 6 is the same as 6.0, so two hops to the left gives 0.06."]
        ]],
        ["Decimal to percent", [
          ["p", "To go back, move the decimal point two places to the right."],
          ["pic", "shift", { from: "0.075", to: "7.5%", left: false }, "The decimal point in 0.075 hops two places to the right and it becomes 7.5%."],
          ["list", ["0.06 = 6%", "0.8 = 80%", "1.2 = 120%"]],
          ["p", "For a fraction, divide the top by the bottom first. Then move the point."],
          ["eq", ["1 ÷ 4 = 0.25", "0.25 = 25%"]]
        ]],
        ["The T", [
          ["p", "Every percent question has three numbers. The whole is the big total. The rate is the percent. The part is a piece of the whole."],
          ["p", "You are always given two of them. You find the third."],
          ["pic", "tri", { top: "Part", left: "Whole", right: "Rate" }, "A circle cut like the letter T. Part sits on top. Whole and Rate sit side by side on the bottom."],
          ["p", "Tap the one you want to find. Side by side means multiply. Top over bottom means divide."],
          ["eq", ["Part = Whole × Rate", "Rate = Part ÷ Whole", "Whole = Part ÷ Rate"]],
          ["key", "We use this same T for commission, interest, taxes and cap rates. Learn it once."]
        ]],
        ["Find the part", [
          ["p", "The part is on top of the T. The other two sit side by side, so multiply."],
          ["ex", "What is 6% of $250,000?", [
            "The whole is $250,000. The rate is 6%. You want the part.",
            "Change the percent to a decimal. 6% = 0.06",
            "$250,000 × 0.06 = $15,000"
          ]],
          ["key", "The word of almost always means multiply."]
        ]],
        ["Find the rate", [
          ["p", "The rate is on the bottom. Divide the top by the other bottom number."],
          ["ex", "$18,000 is what percent of $240,000?", [
            "The part is $18,000. The whole is $240,000. You want the rate.",
            "$18,000 ÷ $240,000 = 0.075",
            "Move the point two places to the right. 0.075 = 7.5%"
          ]],
          ["key", "Small number ÷ big number, when the part is smaller than the whole."]
        ]],
        ["Find the whole", [
          ["p", "The whole is on the bottom too. Divide the part by the rate."],
          ["ex", "$12,000 is 8% of what amount?", [
            "The part is $12,000. The rate is 8%. You want the whole.",
            "Change the percent to a decimal. 8% = 0.08",
            "$12,000 ÷ 0.08 = $150,000"
          ]],
          ["key", "How to spot the whole: it is the number that comes right after the word of."]
        ]],
        ["Going up and going down", [
          ["p", "When a value changes, the question is how big the change is next to where it started."],
          ["pic", "bars2", { a: ["Before", 200000], b: ["After", 230000] }, "Two bars. The first is $200,000. The second is $230,000. The extra piece on top is the $30,000 change."],
          ["eq", ["Percent change = Change ÷ Starting value"]],
          ["ex", "A home was worth $200,000. Now it is worth $230,000. What is the percent increase?", [
            "Find the change. $230,000 − $200,000 = $30,000",
            "Divide by the starting value. $30,000 ÷ $200,000 = 0.15",
            "0.15 = 15%"
          ]],
          ["key", "Always divide by the old number, never the new one."]
        ]]
      ]
    },
    {
      id: "commission", title: "Commission and net to seller", sub: "What the sale pays, how it is shared, and what price the seller needs.",
      practice: ["comm_total", "comm_two_office", "comm_price", "net_seller", "net_seller_costs"],
      cards: [
        ["Commission is a part of the price", [
          ["p", "Commission is a percent of the sale price. It is the same T. The price is the whole. The commission is the part."],
          ["pic", "tri", { top: "Commission", left: "Sale price", right: "Rate" }, "The T with Commission on top, and Sale price and Rate on the bottom."],
          ["pic", "bar", { segs: [["Seller keeps", 282000, "a"], ["Commission", 18000, "b"]] }, "A bar for a $300,000 sale. $282,000 goes to the seller and $18,000 is commission."],
          ["ex", "A home sells for $300,000. The commission is 6%. How much is the commission?", [
            "Commission = Sale price × Rate.",
            "$300,000 × 0.06 = $18,000"
          ]]
        ]],
        ["Sharing the commission", [
          ["p", "The commission is often shared. First between two offices. Then between the broker and the agent. Work one step at a time, from the top down."],
          ["pic", "bar", { segs: [["You, 70%", 6300, "a"], ["Your broker", 2700, "c"], ["Other office", 9000, "b"]] }, "A bar for an $18,000 commission. The other office gets $9,000. Your office gets $9,000, and of that you get $6,300 and your broker $2,700."],
          ["ex", "The $18,000 commission is split in half between two offices. Your broker pays you 70% of your office's half. What do you earn?", [
            "Your office's half. $18,000 ÷ 2 = $9,000",
            "Your share. $9,000 × 0.7 = $6,300"
          ]]
        ]],
        ["Working backward", [
          ["p", "Sometimes you know the commission and need the price or the rate. Use the T."],
          ["ex", "A brokerage earned $13,500 at a 5% rate. What was the sale price?", [
            "You want the whole. Whole = Part ÷ Rate.",
            "$13,500 ÷ 0.05 = $270,000"
          ]],
          ["ex", "A home sold for $400,000 and the commission was $22,000. What was the rate?", [
            "You want the rate. Rate = Part ÷ Whole.",
            "$22,000 ÷ $400,000 = 0.055",
            "0.055 = 5.5%"
          ]]
        ]],
        ["Net to seller", [
          ["p", "The seller wants a set amount in hand after the commission. What price does that take?"],
          ["pic", "bar", { segs: [["Seller's net, 94%", 235000, "a"], ["Commission, 6%", 15000, "b"]] }, "A bar for a $250,000 price. 94% of it, $235,000, is the seller's net. 6% of it, $15,000, is the commission."],
          ["p", "The price is 100%. The commission takes its percent off the top. What is left is the seller's percent."],
          ["ex", "A seller wants to net $235,000 after a 6% commission. What must the home sell for?", [
            "The seller keeps 100% − 6% = 94%",
            "$235,000 ÷ 0.94 = $250,000",
            "Check it. $250,000 × 0.06 = $15,000",
            "$250,000 − $15,000 = $235,000"
          ]],
          ["key", "Never add the percent to the net. $235,000 × 1.06 = $249,100, and that leaves the seller $846 short. Divide instead."]
        ]],
        ["Net to seller with other costs", [
          ["p", "If the seller also has a loan to pay off or closing costs, add those to the net first. Then divide."],
          ["ex", "A seller wants $100,000 in hand, owes $180,000 on the loan and has $2,000 in closing costs. The commission is 6%. What price?", [
            "Add what the price must cover. $100,000 + $180,000 + $2,000 = $282,000",
            "The seller's side is 94% of the price.",
            "$282,000 ÷ 0.94 = $300,000"
          ]],
          ["eq", ["Price = (Net + Costs) ÷ (100% − Commission rate)"]]
        ]]
      ]
    },
    {
      id: "profit", title: "Profit, loss and value changes", sub: "Profit and loss, appreciation and depreciation.",
      practice: ["profit_pct", "cost_from_profit", "appr_value", "depr_annual", "depr_value"],
      cards: [
        ["Profit and loss", [
          ["p", "Profit is what you made over what you paid. Loss is what you came up short."],
          ["pic", "bars2", { a: ["Paid", 200000], b: ["Sold", 250000] }, "Two bars. Paid $200,000. Sold for $250,000. The extra piece on top is the $50,000 profit."],
          ["eq", ["Percent profit = Profit ÷ Cost", "Percent loss = Loss ÷ Cost"]],
          ["ex", "An owner paid $200,000 and sold for $250,000. What is the percent profit?", [
            "Profit. $250,000 − $200,000 = $50,000",
            "$50,000 ÷ $200,000 = 0.25",
            "0.25 = 25%"
          ]],
          ["key", "Divide by what was paid, the cost. Not by the sale price."]
        ]],
        ["Working back to the cost", [
          ["p", "Sometimes the question gives the sale price and the percent, and asks what was paid."],
          ["p", "The cost is 100%. A profit is added on top of it. A loss is taken off it."],
          ["ex", "A home sold for $264,000. That was a 10% profit. What did the seller pay?", [
            "The sale price is 100% + 10% = 110% of the cost.",
            "$264,000 ÷ 1.1 = $240,000"
          ]],
          ["ex", "A home sold for $180,000. That was a 10% loss. What did the seller pay?", [
            "The sale price is 100% − 10% = 90% of the cost.",
            "$180,000 ÷ 0.9 = $200,000"
          ]]
        ]],
        ["Appreciation", [
          ["p", "Appreciation means the value goes up. Depreciation means the value goes down."],
          ["ex", "A home bought for $300,000 gains 4% of that original price each year for 3 years. What is it worth?", [
            "Gain for one year. $300,000 × 0.04 = $12,000",
            "Gain for 3 years. $12,000 × 3 = $36,000",
            "$300,000 + $36,000 = $336,000"
          ]],
          ["p", "If a question says the gain compounds, work one year at a time. Each year starts from the new value."],
          ["eq", ["Year 1: $300,000 × 1.04 = $312,000", "Year 2: $312,000 × 1.04 = $324,480"]]
        ]],
        ["Straight line depreciation", [
          ["p", "Straight line means the building loses the same amount every year over its useful life."],
          ["eq", ["Yearly depreciation = Cost ÷ Years of useful life"]],
          ["ex", "A building cost $400,000 and has a useful life of 40 years. What is it worth on the books after 12 years?", [
            "Each year. $400,000 ÷ 40 = $10,000",
            "After 12 years. $10,000 × 12 = $120,000",
            "$400,000 − $120,000 = $280,000"
          ]],
          ["key", "Only the building wears out. Land does not depreciate. If a question gives land and building together, take the land out first."]
        ]]
      ]
    },
    {
      id: "finance", title: "Loans and down payments", sub: "Down payment, loan to value, points, interest and the first payment.",
      practice: ["loan_amount", "ltv", "points_cost", "month_interest", "first_principal"],
      cards: [
        ["Down payment and loan", [
          ["p", "The price is paid with two things: the buyer's cash, called the down payment, and the loan."],
          ["pic", "bar", { segs: [["Loan, 80%", 240000, "a"], ["Down, 20%", 60000, "b"]] }, "A bar for a $300,000 price. $240,000 is the loan and $60,000 is the down payment."],
          ["ex", "A buyer pays $300,000 and puts 20% down. How much is the loan?", [
            "Down payment. $300,000 × 0.2 = $60,000",
            "Loan. $300,000 − $60,000 = $240,000"
          ]]
        ]],
        ["Loan to value", [
          ["p", "Loan to value, or LTV, says how much of the home's value is borrowed."],
          ["eq", ["LTV = Loan ÷ Value"]],
          ["ex", "The loan is $240,000 on a $300,000 home. What is the LTV?", [
            "$240,000 ÷ $300,000 = 0.8",
            "0.8 = 80%"
          ]],
          ["p", "If the price and the appraised value are not the same, lenders normally use the lower one as the value."]
        ]],
        ["Discount points", [
          ["p", "Points are a fee paid to the lender at closing, often to get a lower interest rate."],
          ["key", "One point = 1% of the loan amount. Not the price."],
          ["ex", "A lender charges 2 points on a $240,000 loan. What do the points cost?", [
            "2 points is 2%. 2% = 0.02",
            "$240,000 × 0.02 = $4,800"
          ]]
        ]],
        ["Simple interest", [
          ["p", "Interest is rent on borrowed money. It is the T again, with time added."],
          ["pic", "tri", { top: "Interest", left: "Principal", right: "Rate × Time" }, "The T with Interest on top, and Principal and Rate times Time on the bottom."],
          ["eq", ["Interest = Principal × Rate × Time"]],
          ["ex", "You borrow $10,000 at 6% simple interest for 3 years. How much interest?", [
            "One year. $10,000 × 0.06 = $600",
            "Three years. $600 × 3 = $1,800"
          ]],
          ["p", "Time is in years. For months, divide by 12. Nine months of that loan is $600 × 9 ÷ 12 = $450."]
        ]],
        ["Inside the first payment", [
          ["p", "A monthly payment has two pieces. Interest goes to the lender. Principal pays down the loan."],
          ["pic", "bar", { segs: [["Interest", 100000, "b"], ["Principal", 19910, "a"]], cents: true }, "A bar for a $1,199.10 payment. $1,000 of it is interest and $199.10 is principal."],
          ["ex", "A $200,000 loan at 6% has a payment of $1,199.10 a month. How much of the first payment is principal, and what is the new balance?", [
            "Interest for the first month. $200,000 × 0.06 ÷ 12 = $1,000",
            "Principal. $1,199.10 − $1,000 = $199.10",
            "New balance. $200,000 − $199.10 = $199,800.90"
          ]],
          ["key", "Only the principal lowers the balance. Never subtract the whole payment."]
        ]]
      ]
    },
    {
      id: "proptax", title: "Property tax", sub: "Mills, taxable value and the Florida homestead exemption.",
      practice: ["mills_to_dec", "tax_mills", "tax_exempt", "tax_homestead", "tax_homestead_new"],
      cards: [
        ["Taxable value", [
          ["p", "Property tax is not charged on the whole assessed value. Exemptions come off first."],
          ["pic", "bar", { segs: [["Taxable value", 250000, "a"], ["Exemptions", 50000, "c"]] }, "A bar for a $300,000 assessed value. $50,000 is exempt and $250,000 is the taxable value."],
          ["eq", ["Taxable value = Assessed value − Exemptions"]]
        ]],
        ["Mills", [
          ["p", "Tax rates are written in mills. One mill is $1 of tax for every $1,000 of taxable value."],
          ["p", "To use mills in your calculator, divide by 1,000. That moves the decimal point three places to the left."],
          ["list", ["1 mill = 0.001", "18 mills = 0.018", "7.5 mills = 0.0075"]],
          ["pic", "tri", { top: "Tax", left: "Taxable value", right: "Mill rate" }, "The T with Tax on top, and Taxable value and Mill rate on the bottom."],
          ["ex", "The taxable value is $250,000 and the rate is 18 mills. What is the tax?", [
            "18 mills as a decimal is 0.018.",
            "$250,000 × 0.018 = $4,500"
          ]],
          ["src", "One mill is one dollar per $1,000, from the Florida Department of Revenue.", ["mill"]]
        ]],
        ["Florida homestead exemption", [
          ["p", "A Florida resident who owns and lives in the home can get the homestead exemption. The setup most course books teach has two pieces."],
          ["list", [
            "The first $25,000 of assessed value is exempt from all property taxes, school taxes too.",
            "A second exemption, up to $25,000, covers assessed value above $50,000. It does not count for school taxes."
          ]],
          ["pic", "homestead", {}, "A bar of assessed value in four bands. The first $25,000 is exempt from all taxes. The next $25,000 is taxed. The next $25,000 is exempt except for school taxes. Everything above $75,000 is taxed."],
          ["ex", "A homesteaded home is assessed at $200,000. School millage is 6 mills. All other millage is 12 mills. What is the tax?", [
            "School taxes get the first exemption only. $200,000 − $25,000 = $175,000",
            "School tax. $175,000 × 0.006 = $1,050",
            "Other taxes get both. $200,000 − $25,000 − $25,000 = $150,000",
            "Other tax. $150,000 × 0.012 = $1,800",
            "Total. $1,050 + $1,800 = $2,850"
          ]],
          ["src", "The second amount now moves with inflation. The state set it at $25,722 for 2025 and $26,411 for 2026.", ["hs", "hsGuide", "hsCpi"]]
        ]],
        ["New for 2027", [
          ["key", "Florida voters approved Amendment 3 on November 3, 2026. It makes the homestead exemption much bigger, starting with the 2027 tax roll."],
          ["list", [
            "For taxes other than school taxes, the exemption covers assessed value up to $150,000 in 2027, and up to $250,000 in 2028.",
            "School taxes keep the $25,000 exemption.",
            "People who were not Florida residents on December 31, 2026 start with the older amounts."
          ]],
          ["p", "Your course book and the state exam may still use the older $25,000 and $25,000 setup. We could not find when the exam will switch. Ask your instructor which numbers to study."],
          ["p", "The math is the same either way: work school taxes and other taxes apart, each with its own exemption. Every practice question here tells you which amounts to use."],
          ["src", "Read on the state's own pages on December 31, 2026.", ["hsNew", "vote"]]
        ]]
      ]
    },
    {
      id: "transfer", title: "Florida transfer taxes", sub: "Stamps on the deed, stamps on the note and intangible tax.",
      practice: ["deed_stamps", "note_stamps", "intangible", "transfer_all", "deed_md_other"],
      cards: [
        ["Three taxes at closing", [
          ["p", "When Florida real estate changes hands with a new loan, the state charges three taxes. Know which number each one uses."],
          ["pic", "rates", { rows: [["Stamps on the deed", "$0.70", "for each $100 of the price"], ["Stamps on the note", "$0.35", "for each $100 of the note"], ["Intangible tax", "$0.002", "for each $1 of a new mortgage"]] },
            "Three cards. Stamps on the deed are $0.70 for each $100 of the price. Stamps on the note are $0.35 for each $100 of the note. Intangible tax is $0.002 for each $1 of a new mortgage."],
          ["key", "The deed uses the price. The note and the intangible tax use the loan."],
          ["src", "Rates read in the Florida Statutes and on the Department of Revenue pages.", ["deed", "note", "intang", "dorStamps", "dorIntang"]]
        ]],
        ["Round up to the next $100", [
          ["p", "Both stamp taxes are charged for each $100 or any part of $100. So a leftover piece counts as a full $100."],
          ["ex", "A home sells for $287,450. How much are the stamps on the deed?", [
            "Count the hundreds. $287,450 ÷ 100 = 2,874.5",
            "Round up. That is 2,875 taxable units.",
            "2,875 × $0.70 = $2,012.50"
          ]],
          ["p", "When the amount ends in 00 there is nothing to round. The state's own example is a $180,000 sale."],
          ["eq", ["$180,000 ÷ 100 = 1,800", "1,800 × $0.70 = $1,260"]],
          ["src", "The $180,000 example is the Department of Revenue's.", ["dorStamps"]]
        ]],
        ["Intangible tax", [
          ["p", "Intangible tax is charged on a new mortgage. The rate is 2 mills, which is 0.002 as a decimal."],
          ["p", "It is figured on the exact amount. No rounding up to $100."],
          ["eq", ["$150,000 × 0.002 = $300", "$151,250 × 0.002 = $302.50"]],
          ["src", "Both examples are the Department of Revenue's.", ["intang", "dorIntang"]]
        ]],
        ["Put it together", [
          ["ex", "A home sells for $300,000. The buyer gets a new mortgage for $240,000. What are the three taxes in all?", [
            "Deed, on the price. $300,000 ÷ 100 = 3,000",
            "3,000 × $0.70 = $2,100",
            "Note, on the loan. $240,000 ÷ 100 = 2,400",
            "2,400 × $0.35 = $840",
            "Intangible, on the loan. $240,000 × 0.002 = $480",
            "Total. $2,100 + $840 + $480 = $3,420"
          ]]
        ]],
        ["Miami-Dade County", [
          ["p", "One county has its own deed rate. In Miami-Dade County the stamps on the deed are $0.60 for each $100, not $0.70."],
          ["p", "Miami-Dade also adds a surtax of $0.45 for each $100, but not when the deed transfers only a single family home."],
          ["ex", "A vacant lot in Miami-Dade County sells for $500,000. What is the tax on the deed?", [
            "Count the hundreds. $500,000 ÷ 100 = 5,000",
            "County rate. 5,000 × $0.60 = $3,000",
            "Surtax, because it is not a single family home. 5,000 × $0.45 = $2,250",
            "Total. $3,000 + $2,250 = $5,250"
          ]],
          ["src", "This example is the Department of Revenue's.", ["dorStamps", "md"]]
        ]]
      ]
    },
    {
      id: "proration", title: "Prorations", sub: "Splitting taxes, rent and interest between seller and buyer by the day.",
      practice: ["pro_days", "pro_tax_365", "pro_tax_360", "pro_rent", "pro_interest"],
      cards: [
        ["What a proration is", [
          ["p", "A proration splits a bill between the seller and the buyer, by the days each one owns the home."],
          ["pic", "timeline", { m: 3, d: 15 }, "A line for the year, January to December. A mark shows closing on April 15. The part before it is the seller's. The part after it is the buyer's."],
          ["list", ["Step 1. Find the cost for one day.", "Step 2. Count the days.", "Step 3. Multiply."]],
          ["key", "Every proration is: daily amount × number of days."]
        ]],
        ["Two ways to count days", [
          ["p", "The 365 day method uses the real days in each month, and a year of 365 days."],
          ["p", "The 30 day month method treats every month as 30 days, and the year as 360 days."],
          ["list", ["30 days: April, June, September, November.", "28 days: February.", "31 days: all the rest."]],
          ["key", "The question tells you which method to use, and who has the day of closing. If a question on your exam does not say, use the rule in your course book."]
        ]],
        ["Property taxes", [
          ["p", "In these questions the tax bill comes at the end of the year, after closing. The buyer will pay it. So the seller gives the buyer money for the seller's days."],
          ["ex", "Taxes are $3,650 for the year. Closing is June 20 and the buyer has the day of closing. Use the 365 day method. What does the seller owe?", [
            "Seller's days, January 1 through June 19. 31 + 28 + 31 + 30 + 31 + 19 = 170",
            "One day. $3,650 ÷ 365 = $10",
            "$10 × 170 = $1,700"
          ]],
          ["ex", "Same closing, with the 30 day month method.", [
            "Seller's days. Five full months, then 19 days. 5 × 30 + 19 = 169",
            "$3,650 ÷ 360 × 169 = $1,713.47"
          ]],
          ["key", "Keep the full daily number in your calculator. Round only at the end."]
        ]],
        ["Rent", [
          ["p", "Rent is paid ahead, on the first of the month. At closing the seller is holding rent for days the buyer will own."],
          ["pic", "days", { dim: 30, d: 12 }, "Thirty boxes for the days of June. Days 1 to 11 are the seller's. Days 12 to 30 are the buyer's."],
          ["ex", "June rent of $1,500 was paid to the seller. Closing is June 12 and the buyer gets the day of closing. How much goes to the buyer?", [
            "Buyer's days, June 12 through June 30. 30 − 12 + 1 = 19",
            "One day. $1,500 ÷ 30 = $50",
            "$50 × 19 = $950"
          ]],
          ["key", "When you count from one date through another, subtract and add 1."]
        ]],
        ["Loan interest", [
          ["p", "Interest is paid after the month is over. When a buyer takes over the seller's loan, the seller still owes the interest for the days before closing."],
          ["ex", "The loan balance is $146,000 at 5%. Closing is March 16. The seller owes March 1 through March 15. Use a 365 day year.", [
            "Interest for a year. $146,000 × 0.05 = $7,300",
            "One day. $7,300 ÷ 365 = $20",
            "15 days. $20 × 15 = $300"
          ]]
        ]]
      ]
    },
    {
      id: "area", title: "Area and land", sub: "Square feet, acres, front feet, and sections and townships.",
      practice: ["lot_acres", "price_per_sqft", "front_foot", "section_part", "section_cost"],
      cards: [
        ["Square feet", [
          ["p", "Area is how much flat space something covers. For a rectangle, multiply the two sides."],
          ["pic", "lot", { w: 80, d: 125 }, "A lot shaped like a rectangle. It is 80 feet along the road and 125 feet deep."],
          ["eq", ["Rectangle = Length × Width", "Triangle = Base × Height ÷ 2"]],
          ["ex", "A lot is 80 feet by 125 feet. How many square feet?", ["80 × 125 = 10,000"]],
          ["p", "For carpet and other things sold by the square yard, divide square feet by 9. One square yard is 3 feet by 3 feet."]
        ]],
        ["Acres", [
          ["key", "1 acre = 43,560 square feet. Memorize this one."],
          ["eq", ["Acres = Square feet ÷ 43,560", "Square feet = Acres × 43,560"]],
          ["ex", "A parcel is 330 feet by 660 feet. How many acres?", [
            "Square feet. 330 × 660 = 217,800",
            "217,800 ÷ 43,560 = 5"
          ]]
        ]],
        ["Price per foot", [
          ["p", "Land and homes are often priced by a unit. Divide the price by the number of units."],
          ["eq", ["Price per square foot = Price ÷ Square feet", "Price per acre = Price ÷ Acres"]],
          ["ex", "A 2,000 square foot home sells for $350,000. What is the price per square foot?", ["$350,000 ÷ 2,000 = $175"]],
          ["p", "A front foot is one foot along the road. When a lot is written as 80 by 125, the first number is the front."],
          ["ex", "A lot 80 feet wide on the road sells for $500 a front foot. What is the price?", ["80 × $500 = $40,000"]]
        ]],
        ["Sections and townships", [
          ["p", "Much of the country, Florida too, is mapped as a grid of squares."],
          ["pic", "township", {}, "A township drawn as a square of 36 numbered sections, 6 across and 6 down. Section 1 is in the top right corner and the numbers snake back and forth down to 36."],
          ["list", ["A township is 6 miles by 6 miles. It holds 36 sections.", "A section is 1 mile by 1 mile. It is 640 acres.", "One mile is 5,280 feet."]],
          ["key", "1 section = 640 acres. Memorize this one too."]
        ]],
        ["Reading a land description", [
          ["p", "A section is cut into halves and quarters, again and again."],
          ["pic", "section", {}, "A section cut into four quarters of 160 acres. The southeast quarter is cut into four again, and its northwest piece, 40 acres, is filled in."],
          ["p", "For the acres, start with 640 and divide by the bottom number of each fraction."],
          ["ex", "How many acres are in the NW ¼ of the SE ¼ of a section?", ["640 ÷ 4 ÷ 4 = 40"]],
          ["ex", "That land sells for $3,000 an acre. What is the price?", ["40 × $3,000 = $120,000"]],
          ["list", ["¼ of a section = 160 acres", "½ of a ¼ = 80 acres", "¼ of a ¼ = 40 acres"]]
        ]]
      ]
    },
    {
      id: "invest", title: "Investment basics", sub: "Net operating income, cap rate and gross rent multiplier.",
      practice: ["noi", "cap_value", "cap_rate", "cap_noi", "grm_value"],
      cards: [
        ["From rent to net operating income", [
          ["p", "Investors care about what a building earns after it pays its own bills. That number is the net operating income, or NOI."],
          ["pic", "bar", { segs: [["NOI", 60000, "a"], ["Operating expenses", 35000, "c"], ["Vacancy", 5000, "b"]] }, "A bar for $100,000 of possible rent. $5,000 is lost to vacancy, $35,000 pays operating expenses and $60,000 is left as NOI."],
          ["ex", "A building could collect $100,000 a year. Vacancy is 5%. Operating expenses are $35,000. What is the NOI?", [
            "Vacancy loss. $100,000 × 0.05 = $5,000",
            "Income collected. $100,000 − $5,000 = $95,000",
            "NOI. $95,000 − $35,000 = $60,000"
          ]],
          ["key", "The mortgage payment is not an operating expense. Leave it out of NOI."]
        ]],
        ["Cap rate", [
          ["p", "The cap rate ties a building's income to its value. It is the T one more time."],
          ["pic", "tri", { top: "NOI", left: "Value", right: "Cap rate" }, "The T with NOI on top, and Value and Cap rate on the bottom."],
          ["eq", ["NOI = Value × Cap rate", "Cap rate = NOI ÷ Value", "Value = NOI ÷ Cap rate"]],
          ["ex", "A building's NOI is $60,000. Buyers want an 8% cap rate. What is it worth?", ["$60,000 ÷ 0.08 = $750,000"]],
          ["key", "With the same income, a lower cap rate means a higher price."]
        ]],
        ["Gross rent multiplier", [
          ["p", "The gross rent multiplier, or GRM, is a quick way to compare rentals. It uses the rent before any expenses."],
          ["eq", ["GRM = Price ÷ Gross rent", "Value = Gross rent × GRM"]],
          ["ex", "A rental sold for $300,000 and rents for $2,500 a month. What is the GRM, using monthly rent?", ["$300,000 ÷ $2,500 = 120"]],
          ["ex", "A home like it rents for $2,000 a month. What is it worth at that GRM?", ["$2,000 × 120 = $240,000"]],
          ["p", "Some books use the monthly rent and some use the yearly rent. Each question here tells you which one. On your exam, read the question for the same clue."]
        ]]
      ]
    }
  ];

  /* The formula sheet. Each group is a title and rows of [name, formula]. A row with one item is a note. */
  var FORMULAS = [
    ["The T, for every percent question", [
      ["Part", "Whole × Rate"], ["Rate", "Part ÷ Whole"], ["Whole", "Part ÷ Rate"],
      ["Percent to decimal", "move the point 2 places left"], ["Decimal to percent", "move the point 2 places right"],
      ["Percent change", "Change ÷ Starting value"]
    ]],
    ["Commission", [
      ["Commission", "Sale price × Rate"], ["Sale price", "Commission ÷ Rate"],
      ["Price for a net to seller", "(Net + Costs) ÷ (100% − Commission rate)"]
    ]],
    ["Profit, loss and value", [
      ["Percent profit or loss", "Profit or loss ÷ Cost"], ["Cost, from a sale with a profit", "Sale price ÷ (100% + Profit %)"],
      ["Cost, from a sale with a loss", "Sale price ÷ (100% − Loss %)"], ["Straight line depreciation, each year", "Cost ÷ Years of useful life"]
    ]],
    ["Loans", [
      ["Down payment", "Price × Down payment %"], ["Loan", "Price − Down payment"], ["Loan to value (LTV)", "Loan ÷ Value"],
      ["1 discount point", "1% of the loan amount"], ["Simple interest", "Principal × Rate × Time in years"],
      ["Interest for one month", "Balance × Rate ÷ 12"], ["Principal in a payment", "Payment − Interest"], ["New balance", "Old balance − Principal paid"]
    ]],
    ["Property tax", [
      ["Taxable value", "Assessed value − Exemptions"], ["Tax", "Taxable value × Mills ÷ 1,000"], ["1 mill", "0.001, or $1 for each $1,000"],
      ["Homestead, the setup in most books", "$25,000 off for all taxes, plus up to $25,000 more on value above $50,000, not for school taxes"],
      ["Homestead from 2027", "for taxes other than school taxes, up to $150,000 in 2027 and $250,000 in 2028. School taxes keep $25,000"]
    ]],
    ["Florida transfer taxes", [
      ["Stamps on the deed", "$0.70 for each $100 of the price, round up"], ["Stamps on the note", "$0.35 for each $100 of the note, round up"],
      ["Intangible tax", "New mortgage × 0.002, no rounding"], ["Deed in Miami-Dade County", "$0.60 for each $100, plus $0.45 surtax unless it is a single family home"]
    ]],
    ["Prorations", [
      ["Proration", "Daily amount × Days"], ["Daily amount, 365 day method", "Yearly amount ÷ 365"],
      ["Daily amount, 30 day month method", "Yearly amount ÷ 360"], ["Days from one date through another", "Last day − First day + 1"],
      ["Months with 30 days", "April, June, September, November"]
    ]],
    ["Area and land", [
      ["Rectangle", "Length × Width"], ["Triangle", "Base × Height ÷ 2"], ["1 acre", "43,560 square feet"], ["1 square yard", "9 square feet"],
      ["1 mile", "5,280 feet"], ["1 section", "640 acres, 1 mile on each side"], ["1 township", "36 sections, 6 miles on each side"],
      ["¼ of a section", "160 acres"], ["¼ of a ¼ of a section", "40 acres"], ["Front feet", "the feet along the road"]
    ]],
    ["Investment", [
      ["Income collected", "Possible rent − Vacancy loss"], ["Net operating income (NOI)", "Income collected − Operating expenses"],
      ["Value", "NOI ÷ Cap rate"], ["Cap rate", "NOI ÷ Value"], ["Gross rent multiplier (GRM)", "Price ÷ Gross rent"]
    ]]
  ];
  var FORMULA_SOURCES = ["deed", "note", "intang", "dorStamps", "dorIntang", "md", "hs", "hsGuide", "hsCpi", "hsNew", "vote", "mill"];

  var L = { LESSONS: LESSONS, SOURCES: SOURCES, EXAM: EXAM, FORMULAS: FORMULAS, FORMULA_SOURCES: FORMULA_SOURCES, CHECKED: "December 31, 2026" };
  if (typeof module === "object" && module.exports) module.exports = L;
  else root.CCCReMathLessons = L;
})(typeof window !== "undefined" ? window : this);
