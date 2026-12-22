/* SaralHelp Finance Model — indicative rate mats for the Banking dashboards.
   Source: wp/finance-model.js. Deploy to R2 as media/site/finance-model.vN.js.
   NOTE: lender-specific rates are NOT a live feed. Rates below are deterministic indicative
   starting rates by lender category (anchored to the 6.00% repo) for modelling only; every
   screen that shows them labels them Indicative and tells the user to verify with the lender. */
(function (root) {
  'use strict';
  var LOAN_SCHEMES = [
    { id: 'home', name: 'Home Loan', rate: 8.35, ltv: 'Up to 90% LTV', tag: 'EBLR linked', amount: 3500000, years: 20, note: 'Longest tenure, lowest rate in the group.' },
    { id: 'personal', name: 'Personal Loan', rate: 10.80, ltv: 'Unsecured', tag: 'Fixed rate', amount: 500000, years: 5, note: 'No collateral; rate is indicative.' },
    { id: 'car', name: 'Car Loan', rate: 8.70, ltv: 'Up to 90% LTV', tag: 'Fixed / EBLR', amount: 1000000, years: 7, note: 'New car; used-car rates are higher.' },
    { id: 'education', name: 'Education Loan', rate: 8.55, ltv: 'Up to 100% LTV', tag: 'EBLR linked', amount: 1500000, years: 15, note: 'Moratorium during course is not modelled.' },
    { id: 'gold', name: 'Gold Loan', rate: 9.10, ltv: 'Up to 75% LTV', tag: 'Fixed / bullet', amount: 300000, years: 3, note: 'RBI LTV cap up to 75%.' },
    { id: 'msme', name: 'MSME / Business', rate: 9.25, ltv: 'Up to 75% LTV', tag: 'EBLR linked', amount: 1000000, years: 7, note: 'Working capital and term loan blended.' },
  ];
  var LOAN_BASE = {
    psb: { home: 8.35, personal: 10.80, car: 8.70, education: 8.55, gold: 9.10, msme: 9.25 },
    private: { home: 8.50, personal: 11.50, car: 9.00, education: 9.25, gold: 9.50, msme: 9.75 },
    sfb: { home: 9.25, personal: 13.25, car: 10.25, education: 10.50, gold: 10.75, msme: 11.50 },
    rrb: { home: 8.90, personal: 12.50, car: 9.75, education: 9.50, gold: 10.00, msme: 10.50 },
    nbfc: { home: 9.75, personal: 14.50, car: 11.25, education: 11.75, gold: 12.50, msme: 12.75 },
  };
  var FD_BASE = {
    psb: { y1: 6.80, y3: 7.00, y5: 6.90, special: 7.15 },
    private: { y1: 7.00, y3: 7.25, y5: 7.10, special: 7.40 },
    sfb: { y1: 7.25, y3: 7.50, y5: 7.75, special: 8.00 },
    rrb: { y1: 6.90, y3: 7.15, y5: 7.05, special: 7.30 },
    nbfc: { y1: 7.20, y3: 7.60, y5: 7.50, special: 8.10 },
  };
  var CAT_SHORT = { psb: 'PSU', private: 'Private', sfb: 'SFB', rrb: 'RRB', nbfc: 'NBFC' };

  function hash(str) { var h = 2166136261; for (var i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }
  function r2(n) { return Math.round(n * 100) / 100; }

  function loanRate(inst, schemeId) {
    var base = (LOAN_BASE[inst.category] || LOAN_BASE.psb)[schemeId] || LOAN_BASE.psb.home;
    var jitter = ((hash(inst.id + ':' + schemeId) % 7) - 3) * 0.05; // -0.15 .. +0.15
    return r2(base + jitter);
  }
  function fdRates(inst, tier) {
    var base = FD_BASE[inst.category] || FD_BASE.psb;
    var jitter = (hash(inst.id + ':fd') % 6) * 0.05; // 0 .. 0.25
    var bonus = tier === 'super' ? 0.65 : tier === 'senior' ? 0.50 : 0;
    var out = { y1: r2(base.y1 + jitter + bonus), y3: r2(base.y3 + jitter + bonus), y5: r2(base.y5 + jitter + bonus), special: r2(base.special + jitter + bonus), seniorBonus: bonus };
    out.max = Math.max(out.y1, out.y3, out.y5, out.special);
    return out;
  }
  function fdEffectiveYield(rate) { return r2((Math.pow(1 + rate / 400, 4) - 1) * 100); }
  function scheme(id) { return LOAN_SCHEMES.filter(function (s) { return s.id === id; })[0] || LOAN_SCHEMES[0]; }

  root.SHFinanceModel = { LOAN_SCHEMES: LOAN_SCHEMES, CAT_SHORT: CAT_SHORT, loanRate: loanRate, fdRates: fdRates, fdEffectiveYield: fdEffectiveYield, scheme: scheme, hash: hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SHFinanceModel;
})(typeof window !== 'undefined' ? window : globalThis);
