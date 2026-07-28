(function () {
  'use strict';

  var STORAGE_KEY = 'pfa.inputs.v1';

  var fieldIds = [
    'propertyLink', 'propertyValue', 'landValue', 'isFirstHomeBuyer', 'isForeignPurchaser',
    'yourSalary', 'spouseSalary', 'loanAmount', 'loanTermYears', 'interestRate',
    'investmentInterestRate', 'repaymentType', 'ioYears',
    'livingExpenses', 'otherDebts',
    'weeklyRent', 'managementFeePct', 'councilRates', 'landlordInsurance', 'strataFees',
    'maintenance', 'depreciation', 'ownershipSplit',
    'legalFees', 'buildingPest', 'otherUpfront'
  ];

  function $(id) { return document.getElementById(id); }

  function num(id, fallback) {
    var el = $(id);
    if (!el) return fallback || 0;
    var v = parseFloat(el.value);
    return isNaN(v) ? (fallback || 0) : v;
  }

  function bool(id) {
    var el = $(id);
    return !!(el && el.checked);
  }

  function money(n) {
    if (n == null || isNaN(n)) return '—';
    var sign = n < 0 ? '-' : '';
    return sign + '$' + Math.abs(Math.round(n)).toLocaleString('en-AU');
  }

  function pct(n) {
    if (n == null || isNaN(n)) return '—';
    return n.toFixed(2) + '%';
  }

  function collectInputs() {
    var repaymentType = $('repaymentType').value;
    var rawInvRate = $('investmentInterestRate').value;
    var personalRate = num('interestRate');
    return {
      propertyValue: num('propertyValue'),
      landValue: num('landValue') || null,
      landValueRatioPct: 50,
      isFirstHomeBuyer: bool('isFirstHomeBuyer'),
      isForeignPurchaser: bool('isForeignPurchaser'),
      yourAnnualSalary: num('yourSalary'),
      spouseAnnualSalary: num('spouseSalary'),
      loanAmount: num('loanAmount'),
      loanTermYears: num('loanTermYears', 30),
      personalInterestRatePct: personalRate,
      investmentInterestRatePct: rawInvRate ? parseFloat(rawInvRate) : round2(personalRate + 0.4),
      repaymentType: repaymentType,
      ioYears: num('ioYears', 5),
      weeklyRent: num('weeklyRent'),
      managementFeePct: num('managementFeePct', 7),
      annualCouncilRates: num('councilRates'),
      annualLandlordInsurance: num('landlordInsurance'),
      annualStrataFees: num('strataFees'),
      annualMaintenance: num('maintenance'),
      annualDepreciation: num('depreciation'),
      ownershipSplitPct: num('ownershipSplit', 100),
      legalFees: num('legalFees', 2000),
      buildingPestInspection: num('buildingPest', 600),
      otherUpfrontCosts: num('otherUpfront', 0)
    };
  }

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function saveInputs() {
    var data = {};
    fieldIds.forEach(function (id) {
      var el = $(id);
      if (!el) return;
      data[id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
    var el = $('lastSaved');
    if (el) el.textContent = 'Inputs saved locally in your browser at ' + new Date().toLocaleTimeString('en-AU');
  }

  function loadInputs() {
    var raw;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return; }
    if (!raw) return;
    var data;
    try { data = JSON.parse(raw); } catch (e) { return; }
    fieldIds.forEach(function (id) {
      if (!(id in data)) return;
      var el = $(id);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!data[id];
      else el.value = data[id];
    });
    toggleIoField();
  }

  function toggleIoField() {
    var isIO = $('repaymentType').value === 'IO';
    $('ioYearsField').hidden = !isIO;
  }

  function row(table, label, value, cls) {
    var tr = document.createElement('tr');
    var td1 = document.createElement('td');
    td1.textContent = label;
    var td2 = document.createElement('td');
    td2.textContent = value;
    if (cls) td2.className = cls;
    tr.appendChild(td1);
    tr.appendChild(td2);
    table.appendChild(tr);
  }

  function clearTable(table) { table.innerHTML = ''; }

  function renderResults(result, inputs) {
    var personal = result.personal;
    var investment = result.investment;

    $('propertyLinkOut').innerHTML = $('propertyLink').value
      ? 'Property: <a href="' + $('propertyLink').value + '" target="_blank" rel="noopener">' + $('propertyLink').value + '</a>'
      : '';

    $('personalMonthly').textContent = money(personal.monthlyRepayment) + '/mo';
    $('personalRepaymentNote').textContent = personal.repaymentToIncomePct != null
      ? personal.repaymentToIncomePct.toFixed(1) + '% of gross household income'
      : '';

    $('investmentMonthly').textContent = money(investment.monthlyRepayment) + '/mo';
    var cf = investment.cashFlow.afterTaxMonthlyCashFlow;
    $('investmentCashflowNote').textContent = (cf >= 0 ? 'Positively geared: +' : 'Negatively geared: ') + money(cf) + '/mo after tax';
    $('investmentCashflowNote').className = cf >= 0 ? 'hint value-positive' : 'hint value-negative';

    // Personal tables
    var loanT = $('personalLoanTable'); clearTable(loanT);
    row(loanT, 'Loan amount', money(personal.loanAmount));
    row(loanT, 'Interest rate', pct(personal.interestRatePct));
    row(loanT, 'Repayment type', personal.repaymentType === 'IO' ? 'Interest only' : 'Principal & interest');
    row(loanT, 'Monthly repayment', money(personal.monthlyRepayment));
    row(loanT, 'Annual repayment', money(personal.annualRepayment));
    row(loanT, 'Total interest over loan term', money(personal.totalInterestOverLoan));
    if (personal.repaymentToIncomePct != null) row(loanT, 'Repayment as % of gross household income', pct(personal.repaymentToIncomePct));
    if (personal.affordabilityNote) row(loanT, 'Note', personal.affordabilityNote);

    var costsT = $('personalCostsTable'); clearTable(costsT);
    row(costsT, 'Stamp duty (transfer duty)', money(personal.purchaseCosts.stampDuty));
    if (personal.purchaseCosts.firstHomeBuyerSaving > 0) row(costsT, 'First home buyer saving', money(personal.purchaseCosts.firstHomeBuyerSaving), 'value-positive');
    row(costsT, 'LMI (indicative)', personal.purchaseCosts.lmi ? money(personal.purchaseCosts.lmi) : 'Not required');
    row(costsT, 'Legal / conveyancing', money(personal.purchaseCosts.legalFees));
    row(costsT, 'Building & pest inspection', money(personal.purchaseCosts.buildingPestInspection));
    row(costsT, 'Other upfront costs', money(personal.purchaseCosts.otherUpfrontCosts));
    row(costsT, 'Total upfront costs', money(personal.purchaseCosts.totalUpfrontCosts));

    var landT = $('personalLandTaxTable'); clearTable(landT);
    row(landT, 'Principal place of residence', 'Exempt from NSW land tax');
    if (personal.landTax.foreignSurcharge > 0) row(landT, 'Foreign owner surcharge land tax', money(personal.landTax.foreignSurcharge));

    // Investment tables
    var invLoanT = $('investmentLoanTable'); clearTable(invLoanT);
    row(invLoanT, 'Loan amount', money(investment.loanAmount));
    row(invLoanT, 'Interest rate', pct(investment.interestRatePct));
    row(invLoanT, 'Repayment type', investment.repaymentType === 'IO' ? 'Interest only' : 'Principal & interest');
    row(invLoanT, 'Monthly repayment', money(investment.monthlyRepayment));
    row(invLoanT, 'Annual repayment', money(investment.annualRepayment));

    var invCostsT = $('investmentCostsTable'); clearTable(invCostsT);
    row(invCostsT, 'Stamp duty (transfer duty)', money(investment.purchaseCosts.stampDuty));
    row(invCostsT, 'LMI (indicative)', investment.purchaseCosts.lmi ? money(investment.purchaseCosts.lmi) : 'Not required');
    row(invCostsT, 'Legal / conveyancing', money(investment.purchaseCosts.legalFees));
    row(invCostsT, 'Building & pest inspection', money(investment.purchaseCosts.buildingPestInspection));
    row(invCostsT, 'Other upfront costs', money(investment.purchaseCosts.otherUpfrontCosts));
    row(invCostsT, 'Total upfront costs', money(investment.purchaseCosts.totalUpfrontCosts));

    var yieldT = $('rentalYieldTable'); clearTable(yieldT);
    row(yieldT, 'Weekly rent', money(investment.rental.weeklyRent));
    row(yieldT, 'Annual gross rent', money(investment.rental.annualGrossRent));
    row(yieldT, 'Gross rental yield', pct(investment.rental.grossYieldPct));
    row(yieldT, 'Net rental yield', pct(investment.rental.netYieldPct));

    var expT = $('expensesTable'); clearTable(expT);
    row(expT, 'Property management fees', money(investment.expenses.managementFees));
    row(expT, 'Council & water rates', money(investment.expenses.councilRates));
    row(expT, 'Landlord insurance', money(investment.expenses.landlordInsurance));
    row(expT, 'Strata / body corporate', money(investment.expenses.strataFees));
    row(expT, 'Maintenance allowance', money(investment.expenses.maintenance));
    row(expT, 'Other expenses', money(investment.expenses.other));
    row(expT, 'Land tax (annual)', investment.expenses.landTax.exempt ? 'Exempt' : money(investment.expenses.landTax.totalAnnualLandTax));
    row(expT, 'Total annual cash expenses', money(investment.expenses.totalCashExpenses));

    var ngT = $('negativeGearingTable'); clearTable(ngT);
    var ng = investment.negativeGearing;
    row(ngT, 'Annual gross rent', money(ng.annualGrossRent));
    row(ngT, 'Deductible interest (year 1)', money(ng.firstYearDeductibleInterest));
    row(ngT, 'Deductible cash expenses', money(investment.expenses.totalCashExpenses));
    row(ngT, 'Depreciation (non-cash deduction)', money(ng.depreciation));
    row(ngT, 'Total deductions', money(ng.totalDeductions));
    row(ngT, 'Taxable rental result', money(ng.taxableRentalResult), ng.taxableRentalResult < 0 ? 'value-negative' : 'value-positive');
    row(ngT, 'Status', ng.isNegativelyGeared ? 'Negatively geared (rental loss)' : 'Positively geared (rental profit)');
    row(ngT, 'Your ownership share', pct(ng.ownershipSplitPct));
    if (ng.estimatedAnnualTaxBenefit > 0) {
      row(ngT, 'Estimated annual tax benefit', money(ng.estimatedAnnualTaxBenefit), 'value-positive');
      row(ngT, 'Estimated monthly tax benefit', money(ng.estimatedAnnualTaxBenefit / 12), 'value-positive');
    } else if (ng.estimatedAnnualExtraTax > 0) {
      row(ngT, 'Estimated annual extra tax (positively geared)', money(ng.estimatedAnnualExtraTax), 'value-negative');
    }

    var cfT = $('cashFlowTable'); clearTable(cfT);
    var c = investment.cashFlow;
    row(cfT, 'Total annual cash outflow (repayments + expenses)', money(c.totalCashOutflow));
    row(cfT, 'Pre-tax cash flow (annual)', money(c.pretaxAnnualCashFlow), c.pretaxAnnualCashFlow < 0 ? 'value-negative' : 'value-positive');
    row(cfT, 'Pre-tax cash flow (monthly)', money(c.pretaxMonthlyCashFlow), c.pretaxMonthlyCashFlow < 0 ? 'value-negative' : 'value-positive');
    row(cfT, 'After-tax cash flow (annual)', money(c.afterTaxAnnualCashFlow), c.afterTaxAnnualCashFlow < 0 ? 'value-negative' : 'value-positive');
    row(cfT, 'After-tax cash flow (monthly)', money(c.afterTaxMonthlyCashFlow), c.afterTaxMonthlyCashFlow < 0 ? 'value-negative' : 'value-positive');
    row(cfT, 'After-tax cash flow (weekly)', money(c.afterTaxWeeklyCashFlow), c.afterTaxWeeklyCashFlow < 0 ? 'value-negative' : 'value-positive');

    $('results').hidden = false;
  }

  function onSubmit(e) {
    e.preventDefault();
    saveInputs();
    var inputs = collectInputs();
    var result = window.PFA.property.compare(inputs);
    renderResults(result, inputs);
    $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function onEstimateBorrowingPower() {
    var inputs = collectInputs();
    var annualNetIncomeApprox = estimateNetIncome(inputs.yourAnnualSalary) + estimateNetIncome(inputs.spouseAnnualSalary);
    var bp = window.PFA.loan.estimateBorrowingPower({
      annualNetIncome: annualNetIncomeApprox,
      annualLivingExpenses: num('livingExpenses'),
      annualOtherDebtRepayments: num('otherDebts'),
      actualRatePct: inputs.personalInterestRatePct || 6,
      bufferPct: 3,
      termYears: inputs.loanTermYears || 30
    });
    $('borrowingPowerResult').textContent = 'Indicative borrowing power (assessed at rate + 3% APRA buffer): ' + money(bp) +
      '. This is a rough single-lender estimate — actual pre-approval amounts vary by lender.';
  }

  function estimateNetIncome(gross) {
    if (!gross) return 0;
    var tax = window.PFA.tax.totalTax(gross);
    return gross - tax;
  }

  function initTabs() {
    var btns = document.querySelectorAll('.tab-btn');
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        btns.forEach(function (b) { b.classList.remove('active'); });
        document.querySelectorAll('.tab-content').forEach(function (c) { c.classList.remove('active'); });
        btn.classList.add('active');
        $('tab-' + btn.dataset.tab).classList.add('active');
      });
    });
  }

  function initResetButton() {
    $('resetBtn').addEventListener('click', function () {
      $('analyzer-form').reset();
      toggleIoField();
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
      $('results').hidden = true;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadInputs();
    toggleIoField();
    initTabs();
    initResetButton();
    $('analyzer-form').addEventListener('submit', onSubmit);
    $('repaymentType').addEventListener('change', toggleIoField);
    $('estimateBorrowingBtn').addEventListener('click', onEstimateBorrowingPower);
  });
})();
