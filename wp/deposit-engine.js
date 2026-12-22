/* SaralHelp Deposit Engine — FD/RD maturity, effective yield, TDS (Sec 194A), Form 15G/15H guidance.
   Source: wp/deposit-engine.js. Deploy to R2 as media/site/deposit-engine.vN.js. Pure functions; no DOM.
   Banks compound cumulative FD/RD interest quarterly (r/400 per quarter). Payout modes are simple interest. */
(function (root) {
  'use strict';

  // Cumulative FD: quarterly compounding. years may be fractional (months/12).
  function fdMaturity(principal, annualRatePct, years) {
    principal = Number(principal); annualRatePct = Number(annualRatePct); years = Number(years);
    if (!(principal > 0) || !(years > 0) || !(annualRatePct >= 0)) return { maturity: 0, interest: 0, effectiveYieldPct: 0 };
    var quarters = years * 4;
    var maturity = principal * Math.pow(1 + annualRatePct / 400, quarters);
    return {
      maturity: maturity, interest: maturity - principal,
      effectiveYieldPct: (Math.pow(maturity / principal, 1 / years) - 1) * 100,
    };
  }

  // Non-cumulative FD (monthly/quarterly payout): simple interest over the deposit period, principal returned at maturity.
  function fdPayout(principal, annualRatePct, years, mode) {
    principal = Number(principal); annualRatePct = Number(annualRatePct); years = Number(years);
    if (!(principal > 0) || !(years > 0) || !(annualRatePct >= 0)) return { maturity: 0, interest: 0, payoutPerPeriod: 0, periodsPerYear: 12, effectiveYieldPct: 0 };
    var interest = principal * annualRatePct / 100 * years;
    var monthly = mode === 'monthly';
    return {
      maturity: principal, interest: interest,
      payoutPerPeriod: interest / years / (monthly ? 12 : 4),
      periodsPerYear: monthly ? 12 : 4,
      effectiveYieldPct: (interest / principal / years) * 100,
    };
  }

  // RD: monthly instalment, each instalment compounds quarterly for its remaining months (fractional quarters allowed).
  function rdMaturity(monthlyDeposit, annualRatePct, months) {
    monthlyDeposit = Number(monthlyDeposit); annualRatePct = Number(annualRatePct); months = Math.round(Number(months));
    if (!(monthlyDeposit > 0) || !(months >= 1) || !(annualRatePct >= 0)) return { maturity: 0, invested: 0, interest: 0, effectiveYieldPct: 0 };
    var qRate = annualRatePct / 400;
    var maturity = 0;
    for (var m = 1; m <= months; m++) {
      var remainingMonths = months - m + 1;
      maturity += monthlyDeposit * Math.pow(1 + qRate, remainingMonths / 3);
    }
    var invested = monthlyDeposit * months;
    var years = months / 12;
    return {
      maturity: maturity, invested: invested, interest: maturity - invested,
      effectiveYieldPct: years > 0 ? (Math.pow(maturity / invested, 1 / years) - 1) * 100 : 0,
    };
  }

  function growthSeries(principal, annualRatePct, years) {
    var out = [], y;
    var whole = Math.max(1, Math.round(Number(years) || 0));
    for (y = 1; y <= whole; y++) {
      var r = fdMaturity(principal, annualRatePct, y);
      out.push({ year: y, value: r.maturity, principal: principal, interest: r.interest });
    }
    return out;
  }

  // Section 194A TDS on bank interest: threshold ₹40,000 general / ₹50,000 senior citizen (60+) per financial year per bank.
  // TDS is 10% when PAN is furnished (20% if PAN not furnished). Form 15G (general) / 15H (senior) can be filed if tax liability is nil.
  function tdsInfo(annualInterest, senior) {
    annualInterest = Math.max(0, Number(annualInterest) || 0);
    var threshold = senior ? 50000 : 40000;
    var applicable = annualInterest > threshold;
    return {
      threshold: threshold, annualInterest: annualInterest, applicable: applicable,
      tds10: applicable ? annualInterest * 0.10 : 0,
      tds20: applicable ? annualInterest * 0.20 : 0,
      form: senior ? 'Form 15H' : 'Form 15G',
      note: applicable
        ? 'TDS at 10% applies when PAN is furnished (20% without PAN). Submit ' + (senior ? 'Form 15H' : 'Form 15G') + ' with the bank if your total income is below the taxable limit.'
        : 'No TDS applies at this interest level (threshold ' + (senior ? '₹50,000' : '₹40,000') + ' per financial year per bank).',
    };
  }

  root.SHDepositEngine = { fdMaturity: fdMaturity, fdPayout: fdPayout, rdMaturity: rdMaturity, growthSeries: growthSeries, tdsInfo: tdsInfo };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SHDepositEngine;
})(typeof window !== 'undefined' ? window : globalThis);
