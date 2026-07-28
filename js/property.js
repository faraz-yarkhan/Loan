/**
 * Combines the loan, NSW duty/land-tax, and tax modules into the two
 * headline scenarios: buying as an owner-occupied (personal) property,
 * and buying as an investment property (with negative gearing analysis).
 */
(function (root) {
  'use strict';

  var loanMod = (typeof module !== 'undefined' && module.exports) ? require('./loan') : root.PFA.loan;
  var nswMod = (typeof module !== 'undefined' && module.exports) ? require('./nsw') : root.PFA.nsw;
  var taxMod = (typeof module !== 'undefined' && module.exports) ? require('./tax') : root.PFA.tax;

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  var DEFAULT_LEGAL_FEES = 2000;
  var DEFAULT_BUILDING_PEST = 600;
  var DEFAULT_MANAGEMENT_FEE_PCT = 7; // % of gross rent, typical NSW PM fee

  function purchaseCosts(opts, dutyResult, lmiResult) {
    var legal = opts.legalFees != null ? opts.legalFees : DEFAULT_LEGAL_FEES;
    var inspection = opts.buildingPestInspection != null ? opts.buildingPestInspection : DEFAULT_BUILDING_PEST;
    var otherCosts = opts.otherUpfrontCosts || 0;
    var lmiPremium = lmiResult.premium || 0;
    var total = dutyResult.totalDutyPayable + lmiPremium + legal + inspection + otherCosts;
    return {
      stampDuty: dutyResult.totalDutyPayable,
      firstHomeBuyerSaving: dutyResult.firstHomeBuyerSaving || 0,
      lmi: lmiPremium,
      lmiNote: lmiResult.note,
      legalFees: legal,
      buildingPestInspection: inspection,
      otherUpfrontCosts: otherCosts,
      totalUpfrontCosts: round2(total)
    };
  }

  /**
   * Personal (owner-occupied) scenario.
   */
  function analyzePersonal(inputs) {
    var propertyValue = inputs.propertyValue;
    var loanAmount = inputs.loanAmount;
    var rate = inputs.personalInterestRatePct;
    var term = inputs.loanTermYears;
    var repaymentType = inputs.repaymentType || 'PI';

    var duty = nswMod.transferDuty({
      dutiableValue: propertyValue,
      isFirstHomeBuyer: !!inputs.isFirstHomeBuyer,
      isOwnerOccupied: true,
      isForeignPurchaser: !!inputs.isForeignPurchaser
    });
    var lmi = nswMod.estimateLmi(loanAmount, propertyValue);
    var costs = purchaseCosts(inputs, duty, lmi);

    var monthlyRepayment = repaymentType === 'IO'
      ? loanMod.monthlyRepaymentIO(loanAmount, rate)
      : loanMod.monthlyRepaymentPI(loanAmount, rate, term);
    var totalInterest = loanMod.totalInterestOverLoan(loanAmount, rate, term, repaymentType, inputs.ioYears);

    var householdAnnualIncome = (inputs.yourAnnualSalary || 0) + (inputs.spouseAnnualSalary || 0);
    var householdMonthlyIncome = householdAnnualIncome / 12;
    var repaymentToIncomePct = householdMonthlyIncome > 0
      ? round2((monthlyRepayment / householdMonthlyIncome) * 100)
      : null;

    var landTax = nswMod.landTax({ landValue: inputs.landValue || 0, isPrincipalResidence: true, isForeignPurchaser: !!inputs.isForeignPurchaser });

    return {
      scenario: 'personal',
      propertyValue: propertyValue,
      loanAmount: loanAmount,
      interestRatePct: rate,
      repaymentType: repaymentType,
      monthlyRepayment: round2(monthlyRepayment),
      annualRepayment: round2(monthlyRepayment * 12),
      totalInterestOverLoan: round2(totalInterest),
      purchaseCosts: costs,
      landTax: landTax,
      repaymentToIncomePct: repaymentToIncomePct,
      affordabilityNote: repaymentToIncomePct != null
        ? (repaymentToIncomePct > 30
          ? 'Repayments exceed 30% of gross household income — commonly used as a mortgage-stress rule of thumb.'
          : 'Repayments are within the commonly cited 30%-of-gross-income comfort guideline.')
        : null
    };
  }

  /**
   * Investment scenario, including rental yield and negative gearing.
   */
  function analyzeInvestment(inputs) {
    var propertyValue = inputs.propertyValue;
    var loanAmount = inputs.loanAmount;
    var rate = inputs.investmentInterestRatePct != null ? inputs.investmentInterestRatePct : inputs.personalInterestRatePct;
    var term = inputs.loanTermYears;
    var repaymentType = inputs.repaymentType || 'PI';

    var duty = nswMod.transferDuty({
      dutiableValue: propertyValue,
      isFirstHomeBuyer: false,
      isOwnerOccupied: false,
      isForeignPurchaser: !!inputs.isForeignPurchaser
    });
    var lmi = nswMod.estimateLmi(loanAmount, propertyValue);
    var costs = purchaseCosts(inputs, duty, lmi);

    var monthlyRepayment = repaymentType === 'IO'
      ? loanMod.monthlyRepaymentIO(loanAmount, rate)
      : loanMod.monthlyRepaymentPI(loanAmount, rate, term);
    var annualRepayment = monthlyRepayment * 12;
    var firstYearInterest = loanMod.firstYearInterest(loanAmount, rate, term, repaymentType, inputs.ioYears);

    var weeklyRent = inputs.weeklyRent || 0;
    var annualGrossRent = weeklyRent * 52;
    var grossYieldPct = propertyValue > 0 ? round2((annualGrossRent / propertyValue) * 100) : 0;

    var landValue = inputs.landValue || round2(propertyValue * (inputs.landValueRatioPct != null ? inputs.landValueRatioPct / 100 : 0.5));
    var landTax = nswMod.landTax({ landValue: landValue, isPrincipalResidence: false, isForeignPurchaser: !!inputs.isForeignPurchaser });

    var managementFeePct = inputs.managementFeePct != null ? inputs.managementFeePct : DEFAULT_MANAGEMENT_FEE_PCT;
    var managementFees = round2(annualGrossRent * (managementFeePct / 100));
    var councilRates = inputs.annualCouncilRates || 0;
    var insurance = inputs.annualLandlordInsurance || 0;
    var strata = inputs.annualStrataFees || 0;
    var maintenance = inputs.annualMaintenance || 0;
    var otherExpenses = inputs.annualOtherExpenses || 0;

    var cashExpenses = round2(managementFees + councilRates + insurance + strata + maintenance + otherExpenses + landTax.totalAnnualLandTax);

    var depreciation = inputs.annualDepreciation || 0; // non-cash deduction

    var netYieldPct = propertyValue > 0
      ? round2(((annualGrossRent - cashExpenses) / propertyValue) * 100)
      : 0;

    // --- Negative gearing ---
    var totalDeductions = round2(firstYearInterest + cashExpenses + depreciation);
    var taxableRentalResult = round2(annualGrossRent - totalDeductions);
    var isNegativelyGeared = taxableRentalResult < 0;

    var ownershipSplit = inputs.ownershipSplitPct != null ? inputs.ownershipSplitPct : 100; // % to "you"
    var yourSalary = inputs.yourAnnualSalary || 0;
    var spouseSalary = inputs.spouseAnnualSalary || 0;
    var yourShare = round2(taxableRentalResult * (ownershipSplit / 100));
    var spouseShare = round2(taxableRentalResult - yourShare);

    var yourTaxDelta = taxMod.taxDelta(yourSalary, yourShare);
    var spouseTaxDelta = spouseSalary > 0 || ownershipSplit < 100 ? taxMod.taxDelta(spouseSalary, spouseShare) : 0;
    var totalTaxDelta = round2(yourTaxDelta + spouseTaxDelta); // negative = tax saved

    // Cash flow: cash in (rent) minus cash out (full loan repayment incl.
    // principal + all cash opex). Depreciation is excluded (non-cash).
    var totalCashOutflow = round2(annualRepayment + cashExpenses);
    var pretaxCashFlow = round2(annualGrossRent - totalCashOutflow);
    var afterTaxCashFlow = round2(pretaxCashFlow - totalTaxDelta);

    return {
      scenario: 'investment',
      propertyValue: propertyValue,
      loanAmount: loanAmount,
      interestRatePct: rate,
      repaymentType: repaymentType,
      monthlyRepayment: round2(monthlyRepayment),
      annualRepayment: round2(annualRepayment),
      purchaseCosts: costs,
      rental: {
        weeklyRent: weeklyRent,
        annualGrossRent: annualGrossRent,
        grossYieldPct: grossYieldPct,
        netYieldPct: netYieldPct
      },
      expenses: {
        managementFees: managementFees,
        councilRates: councilRates,
        landlordInsurance: insurance,
        strataFees: strata,
        maintenance: maintenance,
        other: otherExpenses,
        landTax: landTax,
        totalCashExpenses: cashExpenses
      },
      negativeGearing: {
        firstYearDeductibleInterest: round2(firstYearInterest),
        depreciation: depreciation,
        totalDeductions: totalDeductions,
        annualGrossRent: annualGrossRent,
        taxableRentalResult: taxableRentalResult,
        isNegativelyGeared: isNegativelyGeared,
        ownershipSplitPct: ownershipSplit,
        yourShareOfResult: yourShare,
        spouseShareOfResult: spouseShare,
        yourTaxDelta: round2(yourTaxDelta),
        spouseTaxDelta: round2(spouseTaxDelta),
        totalTaxDelta: totalTaxDelta,
        estimatedAnnualTaxBenefit: totalTaxDelta < 0 ? round2(-totalTaxDelta) : 0,
        estimatedAnnualExtraTax: totalTaxDelta > 0 ? round2(totalTaxDelta) : 0
      },
      cashFlow: {
        totalCashOutflow: totalCashOutflow,
        pretaxAnnualCashFlow: pretaxCashFlow,
        pretaxMonthlyCashFlow: round2(pretaxCashFlow / 12),
        afterTaxAnnualCashFlow: afterTaxCashFlow,
        afterTaxMonthlyCashFlow: round2(afterTaxCashFlow / 12),
        afterTaxWeeklyCashFlow: round2(afterTaxCashFlow / 52)
      }
    };
  }

  function compare(inputs) {
    return {
      personal: analyzePersonal(inputs),
      investment: analyzeInvestment(inputs)
    };
  }

  var api = {
    analyzePersonal: analyzePersonal,
    analyzeInvestment: analyzeInvestment,
    compare: compare
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PFA = root.PFA || {};
    root.PFA.property = api;
  }
})(typeof window !== 'undefined' ? window : this);
