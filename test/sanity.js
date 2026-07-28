// Quick sanity checks for the calculation modules. Run with: node test/sanity.js
var assert = require('assert');
var tax = require('../js/tax');
var nsw = require('../js/nsw');
var loan = require('../js/loan');
var property = require('../js/property');

function approx(a, b, tol, msg) {
  tol = tol || 1;
  assert(Math.abs(a - b) <= tol, (msg || '') + ' expected ~' + b + ' got ' + a);
}

// --- tax.js ---
approx(tax.incomeTax(18200), 0, 0.01, 'tax-free threshold');
approx(tax.incomeTax(45000), 4020, 0.01, 'bracket 2 ceiling: 15% of 26800');
approx(tax.incomeTax(100000), 4020 + 0.30 * 55000, 0.01, '30% bracket');
approx(tax.marginalRate(200000), 0.45, 0.001, 'top marginal rate');
var loss = -10000;
var delta = tax.taxDelta(100000, loss);
assert(delta < 0, 'a rental loss should reduce tax payable');
approx(delta, -0.32 * 10000, 0.5, 'loss fully inside the 30% bracket should save ~32% incl. 2% Medicare levy');

// --- nsw.js: transfer duty ---
approx(nsw.standardTransferDuty(304000), 9575, 5, 'anchor at 304k');
approx(nsw.standardTransferDuty(1013000), 41480, 5, 'anchor at 1.013m');
var fhb = nsw.transferDuty({ dutiableValue: 750000, isFirstHomeBuyer: true, isOwnerOccupied: true });
approx(fhb.dutyAfterConcession, 0, 0.01, 'FHB full exemption under 800k');
var fhbConcession = nsw.transferDuty({ dutiableValue: 900000, isFirstHomeBuyer: true, isOwnerOccupied: true });
assert(fhbConcession.dutyAfterConcession > 0 && fhbConcession.dutyAfterConcession < fhbConcession.standardDuty, 'FHB concession should be partial between 800k-1m');
var foreign = nsw.transferDuty({ dutiableValue: 1000000, isForeignPurchaser: true });
approx(foreign.foreignSurchargeDuty, 90000, 0.01, '9% foreign surcharge');

// --- nsw.js: land tax ---
var ppor = nsw.landTax({ landValue: 2000000, isPrincipalResidence: true });
approx(ppor.totalAnnualLandTax, 0, 0.01, 'PPOR exempt from land tax');
var investorLand = nsw.landTax({ landValue: 1275000, isPrincipalResidence: false });
approx(investorLand.baseLandTax, 100 + 0.016 * 200000, 0.01, 'land tax above general threshold');

// --- loan.js ---
var m = loan.monthlyRepaymentPI(600000, 6, 30);
approx(m, 3597, 5, '600k @6% over 30y P&I ~ $3597/mo');
var io = loan.monthlyRepaymentIO(600000, 6);
approx(io, 3000, 0.01, 'IO repayment is pure interest');
var bp = loan.estimateBorrowingPower({ annualNetIncome: 150000, annualLivingExpenses: 40000, annualOtherDebtRepayments: 0, actualRatePct: 6, bufferPct: 3, termYears: 30 });
assert(bp > 0, 'borrowing power should be positive for healthy surplus');

// --- property.js integration ---
var result = property.compare({
  propertyValue: 900000,
  loanAmount: 720000,
  personalInterestRatePct: 6.0,
  investmentInterestRatePct: 6.4,
  loanTermYears: 30,
  repaymentType: 'PI',
  isFirstHomeBuyer: false,
  yourAnnualSalary: 130000,
  spouseAnnualSalary: 90000,
  weeklyRent: 650,
  annualCouncilRates: 2200,
  annualLandlordInsurance: 600,
  annualMaintenance: 1500,
  landValueRatioPct: 50
});
assert(result.personal.monthlyRepayment > 0, 'personal repayment computed');
assert(result.investment.rental.grossYieldPct > 0, 'gross yield computed');
assert(typeof result.investment.negativeGearing.isNegativelyGeared === 'boolean', 'negative gearing flag present');
approx(result.investment.rental.annualGrossRent, 650 * 52, 0.01, 'annual rent from weekly rent');

console.log('All sanity checks passed.');
console.log(JSON.stringify(result, null, 2));
