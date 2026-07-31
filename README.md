# Property Finance Analyzer (NSW / Australia)

> This repo also contains an unrelated tool, [`ip-masker/`](ip-masker/) — a
> client-side app that redacts IPv4/IPv6 addresses in text, CSV, or JSON
> input. See [`ip-masker/README.md`](ip-masker/README.md).

A local, no-backend web app that compares buying a specific property as an
**owner-occupied (personal)** home vs. an **investment property**, using
NSW/Australian rules for stamp duty, land tax, borrowing costs, rental
yield, and negative gearing.

Everything runs client-side in the browser. Your financial data never
leaves your machine — there is no server, no analytics, no network calls.
Inputs are cached in your browser's `localStorage` only, so the form
remembers your last entry.

## Running it

No build step. Either:

- Open `index.html` directly in a browser, or
- Serve the folder with any static server, e.g. `python3 -m http.server`
  then visit `http://localhost:8000`.

## What it calculates

**Property details**: paste a listing link (stored for reference only —
it is never fetched or scraped) plus the price and, optionally, the land
value from your council rates notice.

**Your finances**: your and your spouse's/partner's salaries, the loan
amount you can borrow, interest rate(s), term, and repayment type
(principal & interest or interest-only). There's also an optional
"estimate my borrowing power" cross-check using an APRA-style 3%
serviceability buffer.

**For both scenarios**:
- Monthly/annual mortgage repayment (standard amortisation formula)
- NSW transfer (stamp) duty, including the First Home Buyer Assistance
  Scheme concession (owner-occupied only) and the foreign purchaser
  surcharge
- An indicative Lenders Mortgage Insurance (LMI) estimate if LVR > 80%
- Total estimated upfront purchase costs

**Investment property additionally calculates**:
- Gross and net rental yield
- All standard deductible expenses (management fees, rates, insurance,
  strata, maintenance, land tax, interest, depreciation)
- **Negative gearing**: the taxable rental result (profit or loss), and
  the exact tax impact — computed by fully re-running the progressive
  Australian tax scale with and without the rental result (not a flat
  marginal-rate approximation), split by ownership percentage between
  you and your spouse
- Pre-tax and after-tax cash flow, weekly/monthly/annual

**Land tax**: your own principal place of residence is exempt under NSW
law; an investment property's land value is tested against the NSW
general/premium land tax thresholds. Note this is a per-property
simplification — in reality Revenue NSW aggregates all your non-exempt
NSW land when assessing the threshold, so if you own other investment
land in NSW your real land tax bill will be higher than this tool shows.

## Assumptions & sources (verify before relying on this)

Rates and thresholds are indexed/updated periodically by government and
were sourced via web search in July 2026. Given the primary source
(revenue.nsw.gov.au) blocks automated fetching, the duty schedule was
reconstructed from third-party summaries and reconciled for internal
consistency — treat the exact dollar breakpoints as indicative, and
confirm the real numbers before signing a contract:

- **Income tax**: ATO resident rates for FY2026-27 (tax-free to $18,200;
  15% to $45,000; 30% to $135,000; 37% to $190,000; 45% above), plus a
  simplified 2% Medicare levy (the real levy has a low-income phase-in
  this tool approximates; family/senior thresholds are not modelled).
- **NSW transfer duty**: general schedule with confirmed anchor points
  at $304,000 ($9,575 cumulative) and $1,013,000 ($41,480 cumulative);
  sub-$304,000 brackets are a smoothed reconstruction, not an exact
  copy of the legislated table. First Home Buyer Assistance Scheme: full
  exemption to $800,000, linear concession to $1,000,000. Foreign
  purchaser surcharge duty: 9%.
- **NSW land tax**: 2026 land tax year general threshold $1,075,000,
  premium threshold $6,571,000; foreign owner surcharge 5%.
- **LMI**: a rough indicative lookup by LVR band — real premiums vary by
  lender, insurer, and borrower profile. Government schemes (e.g. the
  Home Guarantee Scheme / 5% deposit, no LMI) are **not** modelled.
- **Borrowing power estimate**: APRA guidance of a minimum 3 percentage
  point serviceability buffer above the actual rate — a simplified
  single-lender approximation, not real pre-approval.
- Default assumptions (property management fee 7% of rent, legal fees
  $2,000, building & pest inspection $600, investment rate = owner-occ
  rate + 0.4%) are editable in the form and are rough industry norms,
  not quotes.

## Project structure

```
index.html        Form + results UI
style.css          Styling (light/dark aware, responsive)
js/tax.js          Australian progressive income tax + Medicare levy
js/nsw.js          NSW transfer duty, land tax, indicative LMI
js/loan.js         Mortgage amortisation, borrowing-power estimate
js/property.js     Combines the above into personal vs. investment analysis
js/app.js          UI wiring, localStorage persistence, rendering
test/sanity.js     Node-runnable assertions against known reference values
```

Run the sanity checks with `node test/sanity.js`.

## Disclaimer

This is a personal calculator, not licensed financial, tax, or legal
advice. Property purchase decisions of this size should be checked with
a mortgage broker, accountant, and conveyancer/solicitor familiar with
your full circumstances.
