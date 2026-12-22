/* SaralHelp EMI Engine — reducing-balance maths, schedule, prepayment, balance transfer, FOIR.
   Source: wp/emi-engine.js. Deploy to R2 as media/site/emi-engine.vN.js. Pure functions; no DOM. */
(function (root) {
  'use strict';

  // Monthly reducing-balance EMI. annualRatePct in % p.a., months integer >= 1.
  function emi(principal, annualRatePct, months) {
    principal = Number(principal); annualRatePct = Number(annualRatePct); months = Math.round(Number(months));
    if (!(principal > 0) || !(months >= 1) || !(annualRatePct >= 0)) return 0;
    var r = annualRatePct / 1200;
    if (r === 0) return principal / months;
    var f = Math.pow(1 + r, months);
    return principal * r * f / (f - 1);
  }

  // Monthly amortization. opts: { extraMonthly, annualExtra, lumpsum, lumpsumMonth }
  // The EMI stays at the original value; extra payments shorten the tenure (standard banker approach).
  function schedule(principal, annualRatePct, months, opts) {
    opts = opts || {};
    principal = Number(principal); annualRatePct = Number(annualRatePct); months = Math.round(Number(months));
    var baseEmi = emi(principal, annualRatePct, months);
    var r = annualRatePct / 1200;
    var balance = principal, rows = [], totalInterest = 0, totalPaid = 0, m = 0;
    var extraMonthly = Math.max(0, Number(opts.extraMonthly) || 0);
    var annualExtra = Math.max(0, Number(opts.annualExtra) || 0);
    var lumpsum = Math.max(0, Number(opts.lumpsum) || 0);
    var lumpsumMonth = Math.round(Number(opts.lumpsumMonth) || 0);
    var maxMonths = months + 1;
    while (balance > 0.005 && m < maxMonths) {
      m++;
      var interest = balance * r;
      var payment = baseEmi;
      var extra = extraMonthly;
      if (annualExtra && m % 12 === 0) extra += annualExtra;
      if (lumpsum && m === lumpsumMonth) extra += lumpsum;
      var principalPart = payment - interest + extra;
      if (principalPart > balance) principalPart = balance;
      var closing = Math.max(0, balance - principalPart);
      var closingInterest = (closing > 0.005 && m === months) ? interest : interest; // interest already computed on opening balance
      rows.push({
        month: m, year: Math.ceil(m / 12), opening: balance, emi: principalPart + interest,
        interest: interest, principal: principalPart, extra: extra, closing: closing
      });
      totalInterest += interest;
      totalPaid += principalPart + interest;
      balance = closing;
      if (extra && m === maxMonths - 1) break;
    }
    return {
      emi: baseEmi, months: rows.length, requestedMonths: months, rows: rows,
      totalInterest: totalInterest, totalPayment: principal + totalInterest, principal: principal,
      totalExtra: rows.reduce(function (a, x) { return a + x.extra; }, 0)
    };
  }

  function yearly(rows) {
    var map = {}, out = [];
    rows.forEach(function (x) {
      var y = map[x.year] || (map[x.year] = { year: x.year, principal: 0, interest: 0, extra: 0, closing: 0, emi: 0 });
      y.principal += x.principal; y.interest += x.interest; y.extra += x.extra; y.closing = x.closing; y.emi += x.emi;
    });
    Object.keys(map).forEach(function (k) { out.push(map[k]); });
    out.sort(function (a, b) { return a.year - b.year; });
    return out;
  }

  function summary(principal, annualRatePct, months) {
    var s = schedule(principal, annualRatePct, months);
    var ipRatio = principal > 0 ? (s.totalInterest / principal) * 100 : 0;
    return { emi: s.emi, totalInterest: s.totalInterest, totalPayment: s.totalPayment, interestToPrincipalPct: ipRatio, months: s.months, rows: s.rows, yearly: yearly(s.rows) };
  }

  // Compare baseline (no extra payments) with a prepayment plan.
  function prepayment(principal, annualRatePct, months, opts) {
    var base = schedule(principal, annualRatePct, months);
    var next = schedule(principal, annualRatePct, months, opts);
    return {
      baseline: base, after: next,
      monthsSaved: Math.max(0, base.months - next.months),
      interestSaved: Math.max(0, base.totalInterest - next.totalInterest),
      newMonths: next.months, newInterest: next.totalInterest,
    };
  }

  // Balance transfer: outstanding at currentRate for remainingMonths vs newRate for newMonths + fee.
  function balanceTransfer(outstanding, currentRatePct, remainingMonths, newRatePct, newMonths, feePct, feeFlat) {
    outstanding = Math.max(0, Number(outstanding) || 0);
    remainingMonths = Math.max(1, Math.round(Number(remainingMonths) || 1));
    newMonths = Math.max(1, Math.round(Number(newMonths) || remainingMonths));
    var curEmi = emi(outstanding, currentRatePct, remainingMonths);
    var curTotal = curEmi * remainingMonths;
    var curInterest = curTotal - outstanding;
    var newEmi = emi(outstanding, newRatePct, newMonths);
    var newTotalPayments = newEmi * newMonths;
    var newInterest = newTotalPayments - outstanding;
    var fee = outstanding * (Math.max(0, Number(feePct) || 0) / 100) + Math.max(0, Number(feeFlat) || 0);
    var netSavings = curInterest - newInterest - fee;
    return {
      currentEmi: curEmi, currentInterest: curInterest, currentTotal: curTotal,
      newEmi: newEmi, newInterest: newInterest, newTotalPayments: newTotalPayments, fee: fee,
      netSavings: netSavings, worthwhile: netSavings > 0,
    };
  }

  // FOIR: max safe EMI = netIncome * foir% - existingEmis; max loan = PV of that EMI at rate/tenure.
  function foirEligibility(netIncome, existingEmi, annualRatePct, tenureMonths, foirPct) {
    netIncome = Math.max(0, Number(netIncome) || 0);
    existingEmi = Math.max(0, Number(existingEmi) || 0);
    tenureMonths = Math.max(1, Math.round(Number(tenureMonths) || 1));
    var cap = (foirPct == null ? 50 : Number(foirPct)) / 100;
    var maxTotalEmi = netIncome * cap;
    var headroom = Math.max(0, maxTotalEmi - existingEmi);
    var r = Math.max(0, Number(annualRatePct) || 0) / 1200;
    var maxLoan = r === 0 ? headroom * tenureMonths : headroom * (1 - Math.pow(1 + r, -tenureMonths)) / r;
    var usedPct = netIncome > 0 ? (existingEmi / netIncome) * 100 : 0;
    var capacityPct = netIncome > 0 ? ((existingEmi + headroom) / netIncome) * 100 : 0;
    return {
      maxTotalEmi: maxTotalEmi, headroomEmi: headroom, maxLoan: maxLoan,
      existingEmi: existingEmi, netIncome: netIncome, usedPct: usedPct,
      capacityPct: capacityPct, eligible: headroom > 0, foirPct: foirPct == null ? 50 : foirPct,
    };
  }

  root.SHEmiEngine = { emi: emi, schedule: schedule, yearly: yearly, summary: summary, prepayment: prepayment, balanceTransfer: balanceTransfer, foirEligibility: foirEligibility };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SHEmiEngine;
})(typeof window !== 'undefined' ? window : globalThis);
