/**
 * NSW-specific costs: transfer (stamp) duty, land tax, and an indicative
 * Lenders Mortgage Insurance (LMI) estimate.
 *
 * Figures verified via web search, July 2026, against NSW Government /
 * industry calculator summaries (revenue.nsw.gov.au itself blocks
 * automated fetches, so this is a best-effort reconstruction, not a
 * scrape of the primary source):
 *   - General transfer duty: $9,575 cumulative at $304,000,
 *     $41,480 cumulative at $1,013,000, 4.5% marginal band between them,
 *     5.5% marginal band above $1,013,000.
 *   - Premium transfer duty band starts at $3,721,000 (kept as a
 *     continuation of the 5.5% band below it for internal consistency —
 *     a marketing-site figure quoted a lower cumulative base at that
 *     threshold which would make the schedule non-monotonic).
 *   - First Home Buyer Assistance Scheme (FHBAS): full exemption up to
 *     $800,000, concession phasing out linearly to $1,000,000.
 *   - Surcharge purchaser duty for foreign persons: 9% (increased from
 *     8% in Jan 2025).
 *   - Land tax 2026 land tax year: general threshold $1,075,000
 *     ($100 + 1.6% of land value above it), premium threshold
 *     $6,571,000 ($88,036 + 2% above it). A person's principal place of
 *     residence is exempt. Thresholds are indexed annually — these are
 *     fixed for the 2025 and 2026 land tax years per Revenue NSW.
 *   - Foreign owner land tax surcharge: 5%.
 *
 * Duty/land-tax law changes and is indexed each year — treat this module
 * as indicative and confirm real figures at revenue.nsw.gov.au or with a
 * conveyancer before settling on a property.
 */
(function (root) {
  'use strict';

  var SUB_304K_BRACKETS = [
    { upTo: 17000, rate: 0.0125, base: 0 },
    { upTo: 36000, rate: 0.015, base: 213 },
    { upTo: 97000, rate: 0.0175, base: 498 },
    { upTo: 304000, rate: 0.0387, base: 1566 }
  ];

  var GENERAL_BAND_START = 304000;
  var GENERAL_BAND_BASE = 9575;
  var GENERAL_BAND_RATE = 0.045;

  var TOP_BAND_START = 1013000;
  var TOP_BAND_BASE = 41480;
  var TOP_BAND_RATE = 0.055;

  var PREMIUM_BAND_START = 3721000;
  var PREMIUM_BAND_BASE = TOP_BAND_BASE + (PREMIUM_BAND_START - TOP_BAND_START) * TOP_BAND_RATE;
  var PREMIUM_BAND_RATE = 0.07;

  var FHB_FULL_EXEMPTION_MAX = 800000;
  var FHB_CONCESSION_MAX = 1000000;

  var FOREIGN_SURCHARGE_DUTY_RATE = 0.09;
  var FOREIGN_LAND_TAX_SURCHARGE_RATE = 0.05;

  var LAND_TAX_GENERAL_THRESHOLD = 1075000;
  var LAND_TAX_PREMIUM_THRESHOLD = 6571000;
  var LAND_TAX_GENERAL_BASE = 100;
  var LAND_TAX_GENERAL_RATE = 0.016;
  var LAND_TAX_PREMIUM_BASE = 88036;
  var LAND_TAX_PREMIUM_RATE = 0.02;

  function standardTransferDuty(dutiableValue) {
    var v = Math.max(0, dutiableValue);
    if (v <= SUB_304K_BRACKETS[0].upTo) return round2(v * SUB_304K_BRACKETS[0].rate);
    if (v <= GENERAL_BAND_START) {
      for (var i = 1; i < SUB_304K_BRACKETS.length; i++) {
        var b = SUB_304K_BRACKETS[i];
        var prev = SUB_304K_BRACKETS[i - 1];
        if (v <= b.upTo) return round2(b.base + (v - prev.upTo) * b.rate);
      }
    }
    if (v <= TOP_BAND_START) {
      return round2(GENERAL_BAND_BASE + (v - GENERAL_BAND_START) * GENERAL_BAND_RATE);
    }
    if (v <= PREMIUM_BAND_START) {
      return round2(TOP_BAND_BASE + (v - TOP_BAND_START) * TOP_BAND_RATE);
    }
    return round2(PREMIUM_BAND_BASE + (v - PREMIUM_BAND_START) * PREMIUM_BAND_RATE);
  }

  /**
   * Full NSW transfer duty calculation including the First Home Buyer
   * Assistance Scheme (owner-occupier first home buyers only) and the
   * foreign purchaser surcharge.
   */
  function transferDuty(opts) {
    opts = opts || {};
    var value = Math.max(0, opts.dutiableValue || 0);
    var isFirstHomeBuyer = !!opts.isFirstHomeBuyer && opts.isOwnerOccupied !== false;
    var isForeign = !!opts.isForeignPurchaser;

    var standard = standardTransferDuty(value);
    var afterConcession = standard;
    var fhbSaving = 0;

    if (isFirstHomeBuyer) {
      if (value <= FHB_FULL_EXEMPTION_MAX) {
        afterConcession = 0;
      } else if (value <= FHB_CONCESSION_MAX) {
        var proportion = (value - FHB_FULL_EXEMPTION_MAX) / (FHB_CONCESSION_MAX - FHB_FULL_EXEMPTION_MAX);
        afterConcession = round2(standard * proportion);
      }
      fhbSaving = round2(standard - afterConcession);
    }

    var foreignSurcharge = isForeign ? round2(value * FOREIGN_SURCHARGE_DUTY_RATE) : 0;

    return {
      dutiableValue: value,
      standardDuty: standard,
      firstHomeBuyerSaving: fhbSaving,
      dutyAfterConcession: afterConcession,
      foreignSurchargeDuty: foreignSurcharge,
      totalDutyPayable: round2(afterConcession + foreignSurcharge)
    };
  }

  function landTax(opts) {
    opts = opts || {};
    var landValue = Math.max(0, opts.landValue || 0);
    var isPrincipalResidence = !!opts.isPrincipalResidence;
    var isForeign = !!opts.isForeignPurchaser;

    if (isPrincipalResidence) {
      return {
        landValue: landValue,
        exempt: true,
        baseLandTax: 0,
        foreignSurcharge: isForeign ? round2(landValue * FOREIGN_LAND_TAX_SURCHARGE_RATE) : 0,
        totalAnnualLandTax: isForeign ? round2(landValue * FOREIGN_LAND_TAX_SURCHARGE_RATE) : 0
      };
    }

    var base = 0;
    if (landValue > LAND_TAX_PREMIUM_THRESHOLD) {
      base = LAND_TAX_PREMIUM_BASE + (landValue - LAND_TAX_PREMIUM_THRESHOLD) * LAND_TAX_PREMIUM_RATE;
    } else if (landValue > LAND_TAX_GENERAL_THRESHOLD) {
      base = LAND_TAX_GENERAL_BASE + (landValue - LAND_TAX_GENERAL_THRESHOLD) * LAND_TAX_GENERAL_RATE;
    }
    var surcharge = isForeign ? landValue * FOREIGN_LAND_TAX_SURCHARGE_RATE : 0;

    return {
      landValue: landValue,
      exempt: false,
      baseLandTax: round2(base),
      foreignSurcharge: round2(surcharge),
      totalAnnualLandTax: round2(base + surcharge)
    };
  }

  // Indicative LMI premium as a % of the loan amount by LVR band. Actual
  // premiums vary significantly by lender/insurer, loan size, and
  // borrower profile — treat as a rough order-of-magnitude estimate only.
  // A ~10% loading is applied to approximate stamp duty/GST on the
  // premium itself, which is common industry practice.
  var LMI_BANDS = [
    { maxLvr: 0.80, rate: 0 },
    { maxLvr: 0.85, rate: 0.009 },
    { maxLvr: 0.90, rate: 0.018 },
    { maxLvr: 0.95, rate: 0.031 },
    { maxLvr: 1.01, rate: 0.047 }
  ];

  function estimateLmi(loanAmount, propertyValue) {
    if (!propertyValue) return { lvr: 0, premium: 0, note: 'No property value provided.' };
    var lvr = loanAmount / propertyValue;
    if (lvr <= 0.80) {
      return { lvr: lvr, premium: 0, note: 'LVR at or below 80% — LMI typically not required.' };
    }
    if (lvr > 0.95) {
      return {
        lvr: lvr,
        premium: null,
        note: 'LVR above 95% — most lenders will not lend without a guarantor or government scheme; LMI not reliably estimable.'
      };
    }
    var band = LMI_BANDS.find(function (b) { return lvr <= b.maxLvr; });
    var premium = loanAmount * band.rate * 1.1;
    return { lvr: lvr, premium: round2(premium), note: 'Indicative only — get an exact quote from your lender.' };
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  var api = {
    standardTransferDuty: standardTransferDuty,
    transferDuty: transferDuty,
    landTax: landTax,
    estimateLmi: estimateLmi,
    constants: {
      FHB_FULL_EXEMPTION_MAX: FHB_FULL_EXEMPTION_MAX,
      FHB_CONCESSION_MAX: FHB_CONCESSION_MAX,
      FOREIGN_SURCHARGE_DUTY_RATE: FOREIGN_SURCHARGE_DUTY_RATE,
      FOREIGN_LAND_TAX_SURCHARGE_RATE: FOREIGN_LAND_TAX_SURCHARGE_RATE,
      LAND_TAX_GENERAL_THRESHOLD: LAND_TAX_GENERAL_THRESHOLD,
      LAND_TAX_PREMIUM_THRESHOLD: LAND_TAX_PREMIUM_THRESHOLD
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PFA = root.PFA || {};
    root.PFA.nsw = api;
  }
})(typeof window !== 'undefined' ? window : this);
