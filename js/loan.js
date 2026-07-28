/**
 * Mortgage repayment math and an indicative borrowing-power estimate.
 */
(function (root) {
  'use strict';

  /**
   * Standard principal & interest amortised monthly repayment.
   */
  function monthlyRepaymentPI(loanAmount, annualRatePct, termYears) {
    var r = (annualRatePct / 100) / 12;
    var n = termYears * 12;
    if (loanAmount <= 0 || n <= 0) return 0;
    if (r === 0) return loanAmount / n;
    var factor = Math.pow(1 + r, n);
    return loanAmount * (r * factor) / (factor - 1);
  }

  function monthlyRepaymentIO(loanAmount, annualRatePct) {
    return loanAmount * (annualRatePct / 100) / 12;
  }

  /**
   * First-year interest paid, used for negative-gearing / deductibility
   * calculations. For IO loans this is just 12 months of interest-only
   * payments; for P&I it is derived from the amortisation schedule since
   * the interest/principal split changes every month.
   */
  function firstYearInterest(loanAmount, annualRatePct, termYears, repaymentType) {
    var r = (annualRatePct / 100) / 12;
    if (repaymentType === 'IO') {
      return loanAmount * (annualRatePct / 100);
    }
    var payment = monthlyRepaymentPI(loanAmount, annualRatePct, termYears);
    var balance = loanAmount;
    var totalInterest = 0;
    for (var m = 0; m < 12 && m < termYears * 12; m++) {
      var interest = balance * r;
      var principal = payment - interest;
      balance -= principal;
      totalInterest += interest;
    }
    return totalInterest;
  }

  function totalInterestOverLoan(loanAmount, annualRatePct, termYears, repaymentType, ioYears) {
    if (repaymentType === 'IO') {
      ioYears = ioYears || termYears;
      var ioInterest = loanAmount * (annualRatePct / 100) * ioYears;
      var remainingYears = termYears - ioYears;
      var piPayment = monthlyRepaymentPI(loanAmount, annualRatePct, remainingYears > 0 ? remainingYears : termYears);
      var piTotal = piPayment * (remainingYears > 0 ? remainingYears : termYears) * 12;
      return ioInterest + (remainingYears > 0 ? piTotal - loanAmount : 0);
    }
    var payment = monthlyRepaymentPI(loanAmount, annualRatePct, termYears);
    return payment * termYears * 12 - loanAmount;
  }

  /**
   * Indicative borrowing-power estimate using the APRA-style approach:
   * lenders assess serviceability at the loan rate plus a buffer
   * (APRA guidance: at least 3 percentage points), against net income
   * less living expenses and other debt commitments (also stressed).
   * This is a simplified single-lender approximation, not a substitute
   * for an actual pre-approval — real servicing calculators also weight
   * rental income (usually ~75-80%), HECS/HELP debt, dependants, credit
   * card limits, etc.
   */
  function estimateBorrowingPower(opts) {
    opts = opts || {};
    var annualNetIncome = opts.annualNetIncome || 0;
    var annualLivingExpenses = opts.annualLivingExpenses || 0;
    var annualOtherDebtRepayments = opts.annualOtherDebtRepayments || 0;
    var assessmentRatePct = (opts.actualRatePct || 6) + (opts.bufferPct != null ? opts.bufferPct : 3);
    var termYears = opts.termYears || 30;

    var surplus = annualNetIncome - annualLivingExpenses - annualOtherDebtRepayments;
    if (surplus <= 0) return 0;

    var r = (assessmentRatePct / 100) / 12;
    var n = termYears * 12;
    var monthlyCapacity = surplus / 12;
    if (r === 0) return monthlyCapacity * n;
    var factor = Math.pow(1 + r, n);
    var maxLoan = monthlyCapacity * (factor - 1) / (r * factor);
    return Math.max(0, maxLoan);
  }

  var api = {
    monthlyRepaymentPI: monthlyRepaymentPI,
    monthlyRepaymentIO: monthlyRepaymentIO,
    firstYearInterest: firstYearInterest,
    totalInterestOverLoan: totalInterestOverLoan,
    estimateBorrowingPower: estimateBorrowingPower
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PFA = root.PFA || {};
    root.PFA.loan = api;
  }
})(typeof window !== 'undefined' ? window : this);
