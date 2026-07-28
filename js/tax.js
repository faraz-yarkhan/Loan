/**
 * Australian resident individual income tax — FY2026-27.
 * Source: ATO resident tax rates (stage-3+ cut applied from 1 Jul 2026,
 * second bracket 16% -> 15%). Verified via web search July 2026:
 *   $0            - $18,200  : nil
 *   $18,201       - $45,000  : 15%
 *   $45,001       - $135,000 : 30%
 *   $135,001      - $190,000 : 37%
 *   $190,001+                : 45%
 * These brackets are legislated and change over time — re-check
 * ato.gov.au before relying on this for real decisions.
 */
(function (root) {
  'use strict';

  var BRACKETS_2026_27 = [
    { upTo: 18200, rate: 0, base: 0 },
    { upTo: 45000, rate: 0.15, base: 0 },
    { upTo: 135000, rate: 0.30, base: 4020 },
    { upTo: 190000, rate: 0.37, base: 31020 },
    { upTo: Infinity, rate: 0.45, base: 51370 }
  ];

  // Medicare levy: simplified. Full 2% applies above a low-income
  // threshold, with a 10% phase-in between the threshold and 1.1x the
  // threshold. Threshold indicative (single, no dependents) — actual
  // threshold is indexed annually and differs for families/seniors.
  var MEDICARE_LOW_INCOME_THRESHOLD = 27222;
  var MEDICARE_RATE = 0.02;

  function incomeTax(taxableIncome) {
    var income = Math.max(0, taxableIncome);
    for (var i = 0; i < BRACKETS_2026_27.length; i++) {
      var b = BRACKETS_2026_27[i];
      var prevUpTo = i === 0 ? 0 : BRACKETS_2026_27[i - 1].upTo;
      if (income <= b.upTo) {
        return b.base + (income - prevUpTo) * b.rate;
      }
    }
    return 0;
  }

  function marginalRate(taxableIncome) {
    var income = Math.max(0, taxableIncome);
    for (var i = 0; i < BRACKETS_2026_27.length; i++) {
      if (income <= BRACKETS_2026_27[i].upTo) return BRACKETS_2026_27[i].rate;
    }
    return BRACKETS_2026_27[BRACKETS_2026_27.length - 1].rate;
  }

  function medicareLevy(taxableIncome) {
    var income = Math.max(0, taxableIncome);
    var upper = MEDICARE_LOW_INCOME_THRESHOLD * 1.1;
    if (income <= MEDICARE_LOW_INCOME_THRESHOLD) return 0;
    if (income <= upper) return (income - MEDICARE_LOW_INCOME_THRESHOLD) * 0.10;
    return income * MEDICARE_RATE;
  }

  function totalTax(taxableIncome) {
    return incomeTax(taxableIncome) + medicareLevy(taxableIncome);
  }

  /**
   * Exact tax impact of adding (or removing) `delta` from a base taxable
   * income, computed by full re-evaluation rather than a flat marginal
   * rate — accurate even when the delta straddles a bracket boundary.
   * A negative delta (e.g. a negative-gearing loss) returns a negative
   * number: the reduction in tax payable (a "benefit").
   */
  function taxDelta(baseTaxableIncome, delta) {
    var before = totalTax(baseTaxableIncome);
    var after = totalTax(baseTaxableIncome + delta);
    return after - before;
  }

  var api = {
    BRACKETS_2026_27: BRACKETS_2026_27,
    incomeTax: incomeTax,
    marginalRate: marginalRate,
    medicareLevy: medicareLevy,
    totalTax: totalTax,
    taxDelta: taxDelta
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PFA = root.PFA || {};
    root.PFA.tax = api;
  }
})(typeof window !== 'undefined' ? window : this);
