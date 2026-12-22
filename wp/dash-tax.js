/* Tax studio — FY 2026-27 old vs new regime, Form 16 helper, GST tools, salary & capital gains calculators.
   Rules loaded from R2 data/tax-fy-2026-27.v2.json. Source: wp/dash-tax.js. R2: media/site/dash-tax.vN.js.
   v4: surcharge (10/15/25 both regimes, 37% >5cr old only) + surcharge marginal relief, age-based old-regime
   exemption slabs, KPI verdict strip + effective rate + take-home, CA computation-sheet PDF, Chart.js slab
   staircase + break-even deduction curve, advance-tax 234B/234C scheduler, hike what-if simulator,
   deduction-gap planner (income-tax sub), TDS refund reconciler + rent-receipt PDF generator (form-16 sub),
   visible FAQ + WebApplication/FAQPage JSON-LD (mirrors rendered text).
   Not built by design: pdfjs/papaparse document parsing (regex across issuer PDF formats risks silently
   wrong autofill on YMYL numbers), NVIDIA CBDT cron (extractive-only rule), React/ECharts port. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var RULES_URL = 'https://saralhelp.com/media/site/data/tax-fy-2026-27.v2.json';
  var DEFAULT_SC_OLD = [{ over: 5000000, pct: 10 }, { over: 10000000, pct: 15 }, { over: 20000000, pct: 25 }, { over: 50000000, pct: 37 }];
  var DEFAULT_SC_NEW = [{ over: 5000000, pct: 10 }, { over: 10000000, pct: 15 }, { over: 20000000, pct: 25 }];
  var ICON_L = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

  function mount(el, ctx) {
    var C = root.SHCore; var esc = C.esc;
    var rules = null, loadP = null, activeSub = 'income-tax', charts = {};
    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Tax · FY 2026-27 (AY 2027-28)</p><h2 class="ab-title" id="txTitle">Income Tax</h2><p class="ab-sub" id="txSub">Compare the old and new regimes with slab-wise tax, rebate and cess.</p></div><span class="ab-badge ab-badge-amber">Indicative calculator · verify before filing</span></div><div id="txBody"><div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:140px"></div></div></div>';
    var $ = function (s) { return el.querySelector(s); };
    function ensure() {
      if (rules) return Promise.resolve(rules);
      if (loadP) return loadP;
      loadP = C.fetchJSON(RULES_URL).then(function (j) { rules = j; return j; }).catch(function (e) { loadP = null; throw e; });
      return loadP;
    }
    function money(n, d) { return isFinite(n) ? '₹' + Math.round(n).toLocaleString('en-IN') : '—'; }
    function pct(n, d) { return isFinite(n) ? Number(n).toFixed(d == null ? 1 : d) + '%' : '—'; }
    function slabTax(income, slabs) {
      var tax = 0, prev = 0, rows = [];
      income = Math.max(0, income);
      for (var i = 0; i < slabs.length; i++) {
        var s = slabs[i], top = s.up_to == null ? income : Math.min(income, s.up_to);
        var amt = Math.max(0, top - prev);
        tax += amt * s.rate_pct / 100;
        rows.push({ band: s.up_to == null ? 'Above ₹' + (prev / 100000) + ' lakh' : '₹' + (prev / 100000) + '–' + (s.up_to / 100000) + ' lakh', rate: s.rate_pct, amount: amt, tax: amt * s.rate_pct / 100, from: prev, to: s.up_to });
        prev = s.up_to == null ? income : s.up_to;
        if (s.up_to != null && income <= s.up_to) break;
      }
      return { tax: tax, rows: rows.filter(function (r) { return r.amount > 0 || r.rate === 0; }) };
    }
    function cumTax(x, slabs) { return slabTax(x, slabs).tax; }
    // Old-regime slabs vary by age only in the nil band: <60 ₹2.5L, 60-79 ₹3L, 80+ ₹5L.
    function agedSlabs(age) {
      var E = age >= 80 ? 500000 : (age >= 60 ? 300000 : 250000);
      var s = [];
      if (E < 500000) { s.push({ up_to: E, rate_pct: 0 }); s.push({ up_to: 500000, rate_pct: 5 }); }
      else s.push({ up_to: E, rate_pct: 0 });
      s.push({ up_to: 1000000, rate_pct: 20 });
      s.push({ up_to: null, rate_pct: 30 });
      return s;
    }
    function surchargeBands(regime) {
      var r = regime === 'new' ? rules.new_regime : rules.old_regime;
      return r.surcharge || (regime === 'new' ? DEFAULT_SC_NEW : DEFAULT_SC_OLD);
    }
    function baseLiab(r, slabs, taxable) {
      var t = slabTax(taxable, slabs), tax = t.tax, rebate = 0;
      var rb = r.rebate_87a;
      if (taxable <= rb.max_taxable_income) rebate = Math.min(tax, rb.max_rebate);
      else if (rb.marginal_relief && taxable > rb.max_taxable_income && tax > taxable - rb.max_taxable_income) rebate = tax - (taxable - rb.max_taxable_income);
      var after = Math.max(0, tax - rebate);
      return { t: t, rebate: rebate, afterRebate: after };
    }
    function taxRegime(regime, taxable, age) {
      var r = regime === 'new' ? rules.new_regime : rules.old_regime;
      var slabs = regime === 'old' ? agedSlabs(age || 0) : r.slabs;
      var base = baseLiab(r, slabs, taxable);
      var sc = 0, scPct = 0, scRelief = 0, scThr = null;
      var bands = surchargeBands(regime);
      for (var i = bands.length - 1; i >= 0; i--) { if (taxable > bands[i].over) { scPct = bands[i].pct; scThr = bands[i].over; break; } }
      if (scPct > 0) {
        sc = base.afterRebate * scPct / 100;
        // Surcharge marginal relief: total tax + surcharge + cess can't exceed liability at the threshold plus the excess income.
        var thr = baseLiab(r, slabs, scThr);
        var cap = thr.afterRebate + (thr.afterRebate * r.cess_pct / 100) + (taxable - scThr);
        var cessF = 1 + r.cess_pct / 100;
        if ((base.afterRebate + sc) * cessF > cap) scRelief = base.afterRebate + sc - cap / cessF;
        if (scRelief > 0) sc = Math.max(0, sc - scRelief); else scRelief = 0;
      }
      var cess = (base.afterRebate + sc) * r.cess_pct / 100;
      return { slabTax: base.t.tax, rebate: base.rebate, surcharge: sc, surchargePct: scPct, surchargeRelief: scRelief, surchargeThreshold: scThr, taxable: taxable, cess: cess, total: base.afterRebate + sc + cess, rows: base.t.rows, std: r.standard_deduction };
    }
    function inputsToTaxable(v) {
      var gross = Math.max(0, v.grossSalary || 0), other = Math.max(0, v.otherIncome || 0);
      var basic = Math.max(0, v.basic || 0), hraRec = Math.max(0, v.hraRec || 0), rent = Math.max(0, v.rent || 0);
      var hraEx = 0;
      if (rent > 0 && hraRec > 0 && basic > 0) hraEx = Math.max(0, Math.min(hraRec, rent - 0.1 * basic, (v.metro ? 0.5 : 0.4) * basic));
      var caps = rules.old_regime.deduction_caps;
      var c80 = Math.min(caps['80C'], Math.max(0, v.c80 || 0)), d80 = Math.min(caps['80D'], Math.max(0, v.d80 || 0)), nps = Math.min(caps['80CCD1B'], Math.max(0, v.nps || 0)), home = Math.min(caps.home_loan_interest, Math.max(0, v.home || 0));
      var oldTaxable = Math.max(0, gross - rules.old_regime.standard_deduction + other - hraEx - c80 - d80 - nps - home);
      var newTaxable = Math.max(0, gross - rules.new_regime.standard_deduction + other);
      return { oldTaxable: oldTaxable, newTaxable: newTaxable, hraEx: hraEx, deductionsUsed: c80 + d80 + nps + home + hraEx };
    }

    function withRules(cb) {
      var b = $('#txBody');
      b.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:120px"></div></div>';
      ensure().then(function () { cb(); }).catch(function (e) { b.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>Tax rules could not be loaded (' + esc(e.message || 'network') + ').</span></div>'; });
    }

    function themeColors() {
      var cs = getComputedStyle(el);
      function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; }
      return { text: v('--ab-text', '#111827'), muted: v('--ab-muted', '#64748B'), grid: v('--ab-border', '#E2E8F0'), indigo: v('--ab-indigo', '#4F46E5'), amber: v('--ab-amber', '#D97706'), teal: v('--ab-teal', '#0D9488'), rose: v('--ab-rose', '#E11D48') };
    }
    function killChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }

    // ---- Income Tax ----
    var FAQ_QA = [
      { q: 'How much tax does a salaried person pay on ₹12.75 lakh in FY 2026-27?',
        a: 'Zero, in the new regime. Slab-wise tax on ₹12 lakh taxable income (₹12,75,000 salary minus the ₹75,000 standard deduction) is ₹60,000, and the Section 87A rebate is exactly ₹60,000 for resident individuals with taxable income up to ₹12 lakh — so the net tax is nil, before the 4% health and education cess. Just above ₹12 lakh taxable income, marginal relief keeps the total tax below the excess over ₹12 lakh, so the jump at the threshold is gradual, not a cliff.' },
      { q: 'What are the new-regime slabs for FY 2026-27?',
        a: 'For all ages: nil up to ₹4 lakh; 5% from ₹4–8 lakh; 10% from ₹8–12 lakh; 15% from ₹12–16 lakh; 20% from ₹16–20 lakh; 25% from ₹20–24 lakh; and 30% above ₹24 lakh. The new regime allows the ₹75,000 standard deduction and employer NPS under 80CCD(2), but not 80C, 80D, HRA or home-loan interest.' },
      { q: 'How does surcharge and its marginal relief work above ₹50 lakh?',
        a: 'Surcharge is levied on income tax: 10% above ₹50 lakh, 15% above ₹1 crore and 25% above ₹2 crore. The old regime adds 37% above ₹5 crore; the new regime caps surcharge at 25% at every income level. Marginal relief applies at each threshold: for income just above a limit, the surcharge payable cannot exceed the income earned beyond that limit, so there is never a spike that costs more than the raise.' },
      { q: 'When is advance tax mandatory, and what happens if I miss an instalment?',
        a: 'If your net tax after TDS is ₹10,000 or more for the year, you must pay advance tax in instalments: 15% by 15 June, 45% by 15 September, 75% by 15 December and 100% by 15 March. A shortfall at the first three instalments attracts 1% simple interest per month for 3 months on each shortfall, and a shortfall at the March instalment attracts 1% per month for 1 month. If less than 90% of the assessed tax is paid by 31 March, Section 234B adds 1% interest per month from April until payment.' },
      { q: 'Why do old-regime exemption limits change with age, and who should still use the old regime?',
        a: 'In the old regime the basic exemption is ₹2.5 lakh under 60, ₹3 lakh for senior citizens (60–79) and ₹5 lakh for very senior citizens (80+), with the ₹12,500 rebate up to ₹5 lakh taxable income unchanged. The old regime still wins when your real deductions — 80C, 80D, NPS 80CCD(1B), HRA, home-loan interest — exceed roughly ₹4.25 lakh, because the new regime allows none of them; at lower deduction levels the new-regime slabs are almost always cheaper.' }
    ];
    function renderFaq() {
      var host = $('#txFaq'); if (!host) return;
      host.innerHTML = FAQ_QA.map(function (x) { return '<details class="ab-faq-item"><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>'; }).join('');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-tx-faq-css')) return;
      var s = document.createElement('style'); s.id = 'sh-tx-faq-css';
      s.textContent = '#bankingDash .ab-faq{display:grid;margin-top:8px}' +
        '#bankingDash .ab-faq-item{border-bottom:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item:first-child{border-top:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item summary{cursor:pointer;padding:12px 4px;padding-right:28px;font-weight:600;color:var(--ab-text);list-style:none;position:relative;font-size:14px}' +
        '#bankingDash .ab-faq-item summary::-webkit-details-marker{display:none}' +
        '#bankingDash .ab-faq-item summary::after{content:"+";position:absolute;right:4px;top:50%;transform:translateY(-50%);color:var(--ab-muted);font-weight:600}' +
        '#bankingDash .ab-faq-item[open] summary::after{content:"−"}' +
        '#bankingDash .ab-faq-item p{margin:0 0 12px;padding:0 4px;color:var(--ab-muted);font-size:13px;line-height:1.6}';
      document.head.appendChild(s);
    }
    function injectSchema() {
      if (document.getElementById('sh-tx-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Income Tax Optimizer FY 2026-27 — SaralHelp', url: 'https://saralhelp.com/finance/#tax/income-tax',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Old vs new tax regime comparison for FY 2026-27 (AY 2027-28) with slab-wise tax, Section 87A rebate and marginal relief, surcharge with marginal relief, 4% cess, advance-tax instalments with 234B/234C interest, deduction gap planning, a hike simulator, rent-receipt and computation-sheet PDFs. Runs entirely in the browser.' },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-tx-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }

    function renderIncomeTax() {
      var b = $('#txBody');
      b.innerHTML = '<div class="ab-card"><div class="ab-tool-grid">' +
        '<div class="ab-field"><label for="txGross">Annual gross salary / income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txGross" type="number" min="0" step="10000" value="1500000"></div></div>' +
        '<div class="ab-field"><label for="txOther">Other income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txOther" type="number" min="0" step="5000" value="0"></div></div>' +
        '<div class="ab-field"><label for="txDed">Deductions eligible in old regime (80C, 80D, NPS, HRA, home loan) (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txDed" type="number" min="0" step="10000" value="150000"></div></div>' +
        '<div class="ab-field"><label for="txAge">Age band (old regime exemption)</label><select class="ab-select" id="txAge"><option value="0">Below 60</option><option value="60">Senior citizen (60–79)</option><option value="80">Very senior (80+)</option></select></div></div>' +
        '<div id="txKpis" class="ab-grid-3" style="margin-top:14px"></div>' +
        '<div id="txIncomeOut" style="margin-top:14px"></div>' +
        '<div class="ab-row" style="margin-top:12px;justify-content:flex-end"><button class="ab-btn ab-btn-sm" type="button" id="txCompPdf">Download CA computation sheet (PDF)</button></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Slab-wise tax staircase</h3><span class="ab-card-note">₹ taxed in each band at your current inputs</span></div><div class="ab-chart" style="height:200px;margin-top:8px"><canvas id="txStair" role="img" aria-label="Tax charged in each slab band for old and new regime"></canvas></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Break-even deduction curve</h3><span class="ab-card-note" id="txBeNote"></span></div><div class="ab-chart" style="height:220px;margin-top:8px"><canvas id="txBreven" role="img" aria-label="Old regime tax versus total deductions, against the fixed new regime tax"></canvas></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Advance tax &amp; 234B/234C scheduler</h3><span class="ab-card-note">15% Jun 15 · 45% Sep 15 · 75% Dec 15 · 100% Mar 15</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="advLiab">Estimated annual tax liability (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="advLiab" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="advTds">TDS deducted so far (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="advTds" type="number" min="0" step="5000" value="120000"></div></div>' +
          '<div class="ab-field"><label for="advPaid">Advance tax paid till date (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="advPaid" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txAdvOut" style="margin-top:12px"></div><p class="ab-small ab-muted" style="margin-top:8px">Interest is 1% per month (or part) on each instalment shortfall, computed to today on the assumption nothing was paid between due dates. Section 234B (1%/month from 1 April after the FY) applies only after 31 March if under 90% was paid. <a href="https://eportal.incometax.gov.in/" target="_blank" rel="noopener noreferrer">Open e-Pay Tax portal ↗</a></p></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">What-if hike simulator</h3><span class="ab-card-note">Know the true in-hand value of your appraisal</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="wifCtc">Current gross income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="wifCtc" type="number" min="0" step="10000" value="1500000"></div></div>' +
          '<div class="ab-field"><label for="wifHike">Expected hike (%)</label><div class="ab-input-group"><input class="ab-input" id="wifHike" type="number" min="0" step="0.5" value="10"><span class="ab-suffix">%</span></div></div>' +
          '<div class="ab-field"><label for="wifBonus">One-time bonus (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="wifBonus" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txWifOut" style="margin-top:12px"></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Deduction gap &amp; tax-saver planner (old regime)</h3><span class="ab-card-note">What you could still claim before 31 March</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="gapGross">Gross income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapGross" type="number" min="0" step="10000" value="1500000"></div></div>' +
          '<div class="ab-field"><label for="gapC80">80C already used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapC80" type="number" min="0" step="5000" value="60000"></div></div>' +
          '<div class="ab-field"><label for="gapD80">80D already used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapD80" type="number" min="0" step="1000" value="0"></div></div>' +
          '<div class="ab-field"><label for="gapNps">NPS 80CCD(1B) used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapNps" type="number" min="0" step="5000" value="0"></div></div>' +
          '<div class="ab-field"><label for="gapHome">Home-loan interest 24(b) used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapHome" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txGapOut" style="margin-top:12px"></div></div>' +
        '<section class="ab-section" aria-labelledby="txFaqTitle"><div class="ab-between"><h3 class="ab-card-title" id="txFaqTitle">FY 2026-27 rules, in plain terms</h3><span class="ab-small ab-muted">Slabs · 87A · surcharge · advance tax</span></div><div class="ab-faq" id="txFaq"></div></section>' +
        '<p class="ab-disclaimer">' + esc(rules.meta.status) + '. New regime allows standard deduction ₹75,000 and employer NPS 80CCD(2) (not modelled); other Chapter VI-A deductions and HRA apply to the old regime only. Surcharge on special-rate capital-gains income is capped at 15% for individuals (not modelled). Verify with your CA or the income-tax portal before filing.</p>';
      renderFaq(); injectFaqCss(); injectSchema();
      updateIncomeTax(); updateAdv(); updateWif(); updateGap();
    }
    function updateIncomeTax() {
      if (!$('#txGross')) return;
      var gross = C.num($('#txGross').value), other = C.num($('#txOther').value), ded = Math.max(0, C.num($('#txDed').value)), age = C.num($('#txAge').value);
      var oldT = Math.max(0, gross - rules.old_regime.standard_deduction + other - ded), newT = Math.max(0, gross - rules.new_regime.standard_deduction + other);
      var o = taxRegime('old', oldT, age), n = taxRegime('new', newT);
      var better = n.total <= o.total ? 'new' : 'old';
      var win = better === 'new' ? n : o, lose = better === 'new' ? o : n;
      var eff = gross + other > 0 ? win.total / (gross + other) * 100 : 0;
      var takeHome = gross + other - win.total;
      var mth = Math.abs(o.total - n.total) / 12;
      $('#txKpis').innerHTML =
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">Winner · ' + (better === 'new' ? 'New' : 'Old') + ' regime</div><div class="ab-kpi-v">' + money(lose.total - win.total) + ' saved</div><div class="ab-kpi-sub">≈ ' + money(mth) + ' / month difference</div></div>' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">Tax at winning regime</div><div class="ab-kpi-v">' + money(win.total) + '</div><div class="ab-kpi-sub">Old ' + money(o.total) + ' · New ' + money(n.total) + '</div></div>' +
        '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Effective tax rate</div><div class="ab-kpi-v">' + pct(eff, 2) + '</div><div class="ab-kpi-sub">on gross ' + money(gross + other) + '</div></div>' +
        '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Yearly take-home</div><div class="ab-kpi-v">' + money(takeHome) + '</div><div class="ab-kpi-sub">≈ ' + money(takeHome / 12) + ' / month</div></div>';
      function card(name, r, taxable) {
        return '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><div class="ab-between"><h3 class="ab-card-title">' + name + ' regime</h3>' + (better === (name === 'New' ? 'new' : 'old') ? '<span class="ab-badge ab-badge-teal">Lower tax</span>' : '') + '</div>' +
          '<div class="ab-result-rows"><div><span>Taxable income</span><span>' + money(taxable) + '</span></div><div><span>Tax before rebate</span><span>' + money(r.slabTax) + '</span></div>' +
          (r.rebate ? '<div><span>Rebate u/s 87A</span><span class="ab-pos">− ' + money(r.rebate) + '</span></div>' : '') +
          (r.surcharge ? '<div><span>Surcharge (' + r.surchargePct + '%)' + (r.surchargeRelief ? ', after marginal relief −' + money(r.surchargeRelief) : '') + '</span><span>' + money(r.surcharge) + '</span></div>' : '') +
          '<div><span>Health &amp; education cess (4%)</span><span>' + money(r.cess) + '</span></div><div style="border-top:2px solid var(--ab-border-strong)"><span><strong>Total tax payable</strong></span><span><strong>' + money(r.total) + '</strong></span></div></div></div>';
      }
      function table(name, r) { return '<details class="ab-mt" style="border:1px solid var(--ab-border);border-radius:12px;padding:12px 14px;background:var(--ab-card)"><summary style="cursor:pointer;font-weight:600;font-size:13.5px">' + name + ' slab-wise breakdown' + (name === 'Old' && age >= 60 ? ' · age-based exemption applied' : '') + '</summary><div class="ab-table-wrap" style="margin-top:10px;border:0"><table class="ab-table"><thead><tr><th>Income band</th><th class="ab-right">Rate</th><th class="ab-right">Income in band</th><th class="ab-right">Tax</th></tr></thead><tbody>' + r.rows.map(function (x) { return '<tr><td>' + x.band + '</td><td class="ab-right">' + x.rate + '%</td><td class="ab-right">' + money(x.amount) + '</td><td class="ab-right">' + money(x.tax) + '</td></tr>'; }).join('') + '</tbody></table></div></details>'; }
      $('#txIncomeOut').innerHTML = '<div class="ab-grid-2">' + card('Old', o, oldT) + card('New', n, newT) + '</div>' +
        '<div class="ab-verdict ab-mt">' + (better === 'new' ? 'New regime saves ' + money(o.total - n.total) + ' at this income and deduction level.' : 'Old regime saves ' + money(n.total - o.total) + ' — your deductions outweigh the lower new-regime slabs.') + '</div>' + table('Old', o) + table('New', n);
      drawStair(o, n); drawBreven(gross, other, ded, age, n);
    }
    function drawStair(o, n) {
      var cv = document.getElementById('txStair'); if (!root.Chart || !cv) return;
      killChart('stair');
      var col = themeColors();
      var labels = n.rows.map(function (r) { return r.band; });
      var newTax = n.rows.map(function (r) { return Math.round(r.tax); });
      // map old-regime tax into the same bands
      var oldCum = function (x) { return cumTax(x, agedSlabs(C.num($('#txAge').value))); };
      var oldTax = n.rows.map(function (r) {
        var lo = r.from, hi = r.to == null ? Math.max(o.taxable, n.taxable) : r.to;
        return Math.round(Math.max(0, oldCum(Math.min(hi, o.taxable)) - oldCum(Math.min(lo, o.taxable))));
      });
      charts.stair = new root.Chart(cv, {
        type: 'bar',
        data: { labels: labels, datasets: [
          { label: 'New regime', data: newTax, backgroundColor: col.indigo, borderRadius: 4, maxBarThickness: 26 },
          { label: 'Old regime', data: oldTax, backgroundColor: col.amber, borderRadius: 4, maxBarThickness: 26 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw) + ' in this band'; } } } },
          scales: { x: { ticks: { color: col.muted, font: { size: 9 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return v >= 100000 ? '₹' + (v / 100000) + 'L' : '₹' + (v / 1000) + 'k'; }, font: { size: 10 } }, grid: { color: col.grid } } } }
      });
    }
    function drawBreven(gross, other, ded, age, n) {
      var cv = document.getElementById('txBreven'); if (!root.Chart || !cv) return;
      killChart('breven');
      var col = themeColors();
      var maxD = Math.max(600000, Math.ceil(ded / 100000) * 100000 + 100000);
      var xs = [], olds = [];
      var be = null;
      for (var d = 0; d <= maxD; d += 25000) {
        var t = taxRegime('old', Math.max(0, gross - rules.old_regime.standard_deduction + other - d), age).total;
        xs.push(d); olds.push(Math.round(t));
        if (be === null && t <= n.total && d > 0) be = d;
      }
      $('#txBeNote').textContent = be !== null ? 'Old regime wins once total deductions exceed ' + money(be) : 'New regime stays cheaper at every deduction level up to ' + money(maxD);
      var datasets = [
        { label: 'Old regime tax', data: olds, borderColor: col.amber, backgroundColor: 'rgba(217,119,6,.14)', fill: false, tension: .3, pointRadius: 0, borderWidth: 2 },
        { label: 'New regime tax (fixed)', data: xs.map(function () { return Math.round(n.total); }), borderColor: col.indigo, borderDash: [5, 4], fill: false, pointRadius: 0, borderWidth: 2 }];
      if (be !== null) datasets.push({ label: 'Break-even ' + money(be), type: 'scatter', data: [{ x: be, y: Math.round(taxRegime('old', Math.max(0, gross - rules.old_regime.standard_deduction + other - be), age).total) }], pointStyle: 'rectRot', radius: 6, backgroundColor: col.teal });
      charts.breven = new root.Chart(cv, {
        type: 'line',
        data: { labels: xs.map(function (d) { return d === 0 ? '0' : (d / 100000) + 'L'; }), datasets: datasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
          scales: { x: { ticks: { color: col.muted, font: { size: 9 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 9 }, grid: { display: false }, title: { display: true, text: 'Total old-regime deductions', color: col.muted, font: { size: 10 } } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 100000).toFixed(1).replace(/\.0$/, '') + 'L'; }, font: { size: 10 } }, grid: { color: col.grid } } } }
      });
    }
    function exportCompPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J || !rules) { C.toast('PDF library unavailable'); return; }
      var gross = C.num($('#txGross').value), other = C.num($('#txOther').value), ded = Math.max(0, C.num($('#txDed').value)), age = C.num($('#txAge').value);
      var oldT = Math.max(0, gross - rules.old_regime.standard_deduction + other - ded), newT = Math.max(0, gross - rules.new_regime.standard_deduction + other);
      var o = taxRegime('old', oldT, age), n = taxRegime('new', newT);
      var better = n.total <= o.total ? 'New' : 'Old';
      var doc = new J({ unit: 'pt', format: 'a4' });
      doc.setFontSize(15); doc.text('Income-tax computation sheet — FY 2026-27 (AY 2027-28)', 40, 44);
      doc.setFontSize(9);
      doc.text('Prepared ' + new Date().toLocaleDateString('en-IN') + ' · indicative, verify before filing', 40, 60);
      doc.setFontSize(10);
      doc.text('Gross income', 40, 92); doc.text(money(gross + other), 320, 92);
      doc.text('Old-regime deductions claimed', 40, 110); doc.text(money(ded), 320, 110);
      doc.text('Age band', 40, 128); doc.text(age >= 80 ? '80+ (₹5L exemption)' : age >= 60 ? '60-79 (₹3L exemption)' : 'below 60 (₹2.5L exemption)', 320, 128);
      var rows = [['Taxable income', money(o.taxable), money(n.taxable)], ['Tax on slabs', money(o.slabTax), money(n.slabTax)],
        ['Rebate u/s 87A', o.rebate ? '− ' + money(o.rebate) : '—', n.rebate ? '− ' + money(n.rebate) : '—'],
        ['Surcharge', o.surcharge ? money(o.surcharge) + ' (' + o.surchargePct + '%)' : '—', n.surcharge ? money(n.surcharge) + ' (' + n.surchargePct + '%)' : '—'],
        ['Cess 4%', money(o.cess), money(n.cess)], ['Total tax', money(o.total), money(n.total)]];
      var y = 160; doc.setFontSize(10);
      doc.text('', 40, y); doc.text('Old regime', 320, y); doc.text('New regime', 460, y); y += 6; doc.line(40, y, 570, y); y += 16;
      rows.forEach(function (r) {
        doc.setFont('helvetica', r[0] === 'Total tax' ? 'bold' : 'normal');
        doc.text(String(r[0]), 40, y); doc.text(String(r[1]), 320, y); doc.text(String(r[2]), 460, y); y += 16;
      });
      doc.setFont('helvetica', 'bold'); y += 8;
      doc.text('Recommended: ' + better + ' regime, saving ' + money(Math.abs(o.total - n.total)), 40, y);
      doc.setFont('helvetica', 'normal'); y += 26; doc.setFontSize(8);
      doc.text('Slabs, 87A rebate/marginal relief, surcharge (10/15/25% both regimes; 37% >₹5cr old regime only) and 4% cess per FY 2026-27 rules.', 40, y); y += 12;
      doc.text('Special-rate capital gains and employer NPS 80CCD(2) are not modelled. Verify with a CA or the income-tax portal.', 40, y);
      doc.save('income-tax-computation-fy2026-27.pdf');
      C.toast('PDF downloaded');
    }
    // Advance tax scheduler
    function fyDates() {
      var now = new Date(), y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      return [new Date(y, 5, 15), new Date(y, 8, 15), new Date(y, 11, 15), new Date(y + 1, 2, 15)];
    }
    function monthsSince(due, now) {
      var m = (now.getFullYear() - due.getFullYear()) * 12 + (now.getMonth() - due.getMonth());
      if (now.getDate() > due.getDate()) m += 1; // part month counts as one
      return Math.max(1, m);
    }
    function updateAdv() {
      var out = $('#txAdvOut'); if (!out) return;
      var liab = C.num($('#advLiab').value), tds = Math.max(0, C.num($('#advTds').value)), paid = Math.max(0, C.num($('#advPaid').value));
      var base = Math.max(0, liab - tds);
      var targets = [0.15, 0.45, 0.75, 1], dues = fyDates(), now = new Date();
      var totalInt = 0, rows = '<div class="ab-table-wrap"><table class="ab-table"><thead><tr><th>Instalment</th><th class="ab-right">Cumulative target</th><th class="ab-right">₹ required</th><th class="ab-right">234C interest if unpaid to date</th></tr></thead><tbody>';
      dues.forEach(function (d, i) {
        var req = base * targets[i];
        var passed = now > d;
        var int_ = 0;
        if (passed && req > paid) { int_ = (req - paid) * 0.01 * monthsSince(d, now); }
        totalInt += int_;
        var duetxt = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        rows += '<tr><td>' + duetxt + '</td><td class="ab-right">' + (targets[i] * 100) + '%</td><td class="ab-right">' + money(req) + '</td><td class="ab-right">' + (int_ > 0 ? money(int_) : '—') + '</td></tr>';
      });
      rows += '</tbody></table></div>';
      var pending = Math.max(0, base - paid);
      out.innerHTML = rows +
        '<div class="ab-result-rows" style="margin-top:10px"><div><span>Advance tax base (liability − TDS)</span><span>' + money(base) + '</span></div><div><span>Paid till date</span><span>' + money(paid) + '</span></div><div><span>Remaining to pay</span><span><strong>' + money(pending) + '</strong></span></div>' +
        '<div style="border-top:2px solid var(--ab-border-strong)"><span>234C interest accrued if shortfalls stay unpaid today' + '</span><span class="ab-neg"><strong>' + money(totalInt) + '</strong></span></div></div>' +
        (base >= 10000 ? '' : '<p class="ab-small ab-muted" style="margin-top:8px">Advance tax is mandatory only when net tax after TDS is ₹10,000 or more for the year.</p>');
    }
    // What-if hike simulator
    function updateWif() {
      var out = $('#txWifOut'); if (!out) return;
      var ctc = C.num($('#wifCtc').value), hike = Math.max(0, C.num($('#wifHike').value)), bonus = Math.max(0, C.num($('#wifBonus').value));
      var next = ctc * (1 + hike / 100) + bonus;
      var tNow = taxRegime('new', Math.max(0, ctc - rules.new_regime.standard_deduction)).total;
      var tNext = taxRegime('new', Math.max(0, next - rules.new_regime.standard_deduction)).total;
      var extraTax = Math.max(0, tNext - tNow), extraGross = Math.max(0, next - ctc);
      var marginal = extraGross > 0 ? extraTax / extraGross * 100 : 0;
      var inHand = Math.max(0, extraGross - extraTax);
      out.innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Extra tax outflow</div><div class="ab-kpi-v">' + money(extraTax) + '</div><div class="ab-kpi-sub">new regime, incl cess</div></div>' +
        '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Marginal rate on the hike</div><div class="ab-kpi-v">' + pct(marginal, 1) + '</div><div class="ab-kpi-sub">extra tax ÷ extra income</div></div>' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">True extra in-hand</div><div class="ab-kpi-v">' + money(inHand) + ' / yr</div><div class="ab-kpi-sub">≈ ' + money(inHand / 12) + ' / month</div></div></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">On ' + money(ctc) + ' → ' + money(next) + ' (hike ' + pct(hike, 1) + (bonus ? ' + bonus ' + money(bonus) : '') + '). Old regime with large deductions can change the winner — use the optimizer above with the raised income.</p>';
    }
    // Deduction gap planner
    function updateGap() {
      var out = $('#txGapOut'); if (!out) return;
      var gross = C.num($('#gapGross').value);
      var used = { '80C': C.num($('#gapC80').value), '80D': C.num($('#gapD80').value), '80CCD1B': C.num($('#gapNps').value), '24(b)': C.num($('#gapHome').value) };
      var caps = rules.old_regime.deduction_caps;
      var capMap = { '80C': caps['80C'], '80D': caps['80D'], '80CCD1B': caps['80CCD1B'], '24(b)': caps.home_loan_interest };
      // marginal rate of the old regime at the user's taxable income before the missing deductions
      var oldTaxable = Math.max(0, gross - rules.old_regime.standard_deduction);
      var rate = 0, prev = 0;
      var sl = agedSlabs(0);
      for (var i = 0; i < sl.length; i++) { if (oldTaxable > (sl[i].up_to == null ? Infinity : sl[i].up_to)) { prev = sl[i].up_to; continue; } rate = sl[i].rate_pct; break; }
      var meters = '', gapTotal = 0;
      Object.keys(used).forEach(function (k) {
        var gap = Math.max(0, Math.min(capMap[k] - used[k], capMap[k]));
        gapTotal += gap;
        var w = Math.min(100, used[k] / capMap[k] * 100);
        meters += '<div style="margin-bottom:10px"><div class="ab-between"><span class="ab-small" style="font-weight:600">' + esc(k) + ' · cap ' + money(capMap[k]) + '</span><span class="ab-small ab-muted">' + (gap > 0 ? money(gap) + ' unused' : 'fully used') + '</span></div><div class="ab-bar-track"><div class="ab-bar-fill" style="width:' + Math.max(1, w) + '%;background:' + (gap > 0 ? 'var(--ab-amber)' : 'var(--ab-teal)') + '"></div></div></div>';
      });
      var saved = gapTotal * rate / 100;
      out.innerHTML = meters +
        '<div class="ab-result-rows"><div><span>Total unused deduction headroom</span><span><strong>' + money(gapTotal) + '</strong></span></div><div><span>Marginal old-regime slab rate at your income</span><span>' + rate + '%</span></div><div style="border-top:2px solid var(--ab-border-strong)"><span>Tax saved if fully used</span><span class="ab-pos"><strong>' + money(saved) + '</strong></span></div></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Savings estimate uses your top old-regime slab rate and assumes the deductions apply in full. HRA and employer NPS 80CCD(2) are additional, not modelled here.</p>';
    }

    // ---- Form 16 Helper (v5: TRACES-mapped decoder, verdict banner + pre-filing PDF,  ----
    // // AIS/26AS mismatch detector (manual entry), ITR form finder, job-switch consolidator,
    // // filing carousel + localStorage checklist). PDF/JSON file parsing stays out by design:
    // // issuer PDF formats are too varied to regex safely, so all figures are user-entered. ----
    var F16 = { gross: 1500000, basic: 600000, hraRec: 240000, rent: 300000, tds: 180000, c80: 150000, d80: 25000, nps: 50000, home: 0, other: 0 };
    var F16_STEPS = [
      { t: 'Download AIS & 26AS', d: 'Pull your Annual Information Statement and Form 26AS from the e-filing portal; both feed the detector below.', link: 'https://incometax.gov.in/' },
      { t: 'Reconcile Form 16', d: 'Match Part A (TDS) and Part B (salary) against AIS/26AS in the mismatch detector before filing anything.' },
      { t: 'Select optimal regime', d: 'Run the Income Tax optimizer with your decoded figures; the lower-tax regime goes into your ITR.', link: '#tax/income-tax' },
      { t: 'Pay Challan 280 (if due)', d: 'Self-assessment tax, if any, must be paid before submitting the return — otherwise it files as demand.', link: 'https://eportal.incometax.gov.in/' },
      { t: 'e-Verify in 30 days', d: 'Aadhaar OTP or net-banking e-Verification within 30 days, or the return is treated as never filed.' }
    ];
    var CHECKLIST = [
      ['PAN linked with Aadhaar', 'e-Filing will reject returns without linked PAN-Aadhaar.'],
      ['Form 16 Part A & B from every employer', 'Part A shows quarterly TDS; Part B shows the salary structure. Job switchers need one from each.'],
      ['AIS / TIS download', 'Every mismatch against Form 16 should be reconciled or documented.'],
      ['Bank interest certificates', 'Savings + FD interest is the most common 143(1) mismatch.'],
      ['Capital gains statement (if investing)', 'Broker P&L or CAS covers equity LTCG/STCG.'],
      ['Pre-validated bank account for refund', 'Refunds only issue to a pre-validated, PAN-linked account.']
    ];
    function f16Tip(label, tip) { return '<span title="' + esc(tip) + '" style="cursor:help">' + esc(label) + ' <span aria-hidden="true" style="color:var(--ab-muted)">?</span></span>'; }
    function renderForm16() {
      var b = $('#txBody');
      function f(id, label, val, step, tip) { return '<div class="ab-field"><label for="' + id + '">' + (tip ? f16Tip(label, tip) : esc(label)) + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" data-f16="' + id + '" id="' + id + '" type="number" min="0" step="' + (step || 10000) + '" value="' + val + '"></div></div>'; }
      b.innerHTML = '<div class="ab-card" id="f16Banner" style="border-width:2px"></div>' +
        '<div class="ab-card"><div class="ab-between"><div><h3 class="ab-card-title">Form 16 decoder — Part A &amp; B line mapper</h3><span class="ab-card-note">TRACES line items, keyed in from your Form 16. Nothing is uploaded, ever.</span></div><span class="ab-badge ab-badge-teal">100% browser-computed</span></div>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
        f('f16Gross', '1(a) Gross salary u/s 17(1) — Part B', F16.gross, 10000, 'Part B line 1(a): total salary before exemptions, from your employer-issued Form 16.') +
        f('f16Basic', 'Basic salary + DA (for HRA)', F16.basic, 10000, 'Basic pay and dearness allowance as shown in the salary break-up; drives the HRA exemption test.') +
        f('f16Hra', 'HRA received (part of line 2 exempt allowances)', F16.hraRec, 5000, 'House Rent Allowance actually received during the year, from the exempt-allowances table.') +
        f('f16Rent', 'Rent you paid (annual)', F16.rent, 5000, 'Total rent paid to your landlord — exemption applies only if rent exceeds 10% of basic.') +
        f('f16Tds', 'Part A: Total TDS deducted u/s 192', F16.tds, 5000, 'Part A of Form 16: income tax deducted at source by this employer across all quarters.') +
        f('f16Other', 'Interest / dividend you entered', F16.other, 5000, 'Interest and dividend you plan to report under other sources — checked against AIS below.') +
        f('f16C80', '10(a) 80C investments (PF, PPF, ELSS, LIC)', F16.c80) + f('f16D80', '80D health insurance', F16.d80, 1000, 'Chapter VI-A: health insurance premium, capped at ₹25,000 for self+family.') +
        f('f16Nps', '80CCD(1B) additional NPS', F16.nps, 5000, 'Chapter VI-A: extra ₹50,000 NPS deduction over and above the 80C limit.') +
        f('f16Home', '24(b) home-loan interest', F16.home, 5000, 'Interest on self-occupied property, capped at ₹2 lakh.') + '</div>' +
        '<label class="ab-compare-toggle" style="margin-top:10px"><input type="checkbox" id="txMetro" checked> Metro city (50% HRA limit)</label>' +
        '<div id="txF16Out" style="margin-top:14px"></div>' +
        '<div class="ab-grid-2" style="margin-top:10px"><div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><div class="ab-between"><h4 class="ab-card-title" style="font-size:13px">Gross-to-taxable waterfall</h4><span class="ab-card-note">old regime route</span></div><div class="ab-chart" style="height:190px;margin-top:6px"><canvas id="f16Fall" role="img" aria-label="How gross salary reduces to taxable income after exemptions and deductions"></canvas></div></div>' +
        '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><div class="ab-between"><h4 class="ab-card-title" style="font-size:13px">TDS paid vs actual liability</h4><span class="ab-card-note">winning regime</span></div><div class="ab-chart" style="height:190px;margin-top:6px"><canvas id="f16TdsBar" role="img" aria-label="Total TDS paid against actual tax liability for the year"></canvas></div></div></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">AIS / 26AS vs Form 16 — notice detector</h3><span class="ab-card-note">Sec 143(1) mismatch triggers · enter the figures from your AIS and 26AS downloads</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="f16AisSal">AIS gross salary reported (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisSal" type="number" min="0" step="10000" value="1500000"></div></div>' +
          '<div class="ab-field"><label for="f16AisTds">26AS total TDS credit (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisTds" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="f16AisInt">AIS savings + FD interest (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisInt" type="number" min="0" step="1000" value="18000"></div></div>' +
          '<div class="ab-field"><label for="f16AisDiv">AIS dividends (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisDiv" type="number" min="0" step="1000" value="4000"></div></div></div>' +
          '<div id="f16MismatchOut" style="margin-top:12px"></div><p class="ab-small ab-muted" style="margin-top:8px">Files never leave your device — type the few totals from your AIS/26AS PDFs. CpC knows these figures too; unexplained gaps are what trigger 143(1) intimation adjustments.</p></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Which ITR form for FY 2026-27?</h3><span class="ab-card-note">AY 2027-28 · ITR-1 now allows two house properties and 112A LTCG up to ₹1.25L</span></div>' +
          '<div class="ab-row" style="gap:8px;margin-top:12px;flex-wrap:wrap">' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrSal" checked> Salary / pension income</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrHP2"> Up to two house properties</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrHPmore"> More than two house properties</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrCG"> LTCG 112A over ₹1.25L or any STCG</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrBiz"> Business / freelance / F&amp;O income</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrPres" checked> Presumptive scheme (44AD / 44ADA)</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrLo"> Foreign assets, company director, unlisted shares, or total income over ₹50 lakh</label></div>' +
          '<div id="f16ItrOut" style="margin-top:12px"></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Job-switch consolidator</h3><span class="ab-card-note">Two or more Form 16s in one year — merge them before filing</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="jsG1">Employer 1 gross salary (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsG1" type="number" min="0" step="10000" value="900000"></div></div>' +
          '<div class="ab-field"><label for="jsT1">Employer 1 TDS (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsT1" type="number" min="0" step="5000" value="60000"></div></div>' +
          '<div class="ab-field"><label for="jsG2">Employer 2 gross salary (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsG2" type="number" min="0" step="10000" value="600000"></div></div>' +
          '<div class="ab-field"><label for="jsT2">Employer 2 TDS (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsT2" type="number" min="0" step="5000" value="15000"></div></div>' +
          '</div><div id="f16ConsolOut" style="margin-top:12px"></div><p class="ab-small ab-muted" style="margin-top:8px">Merged returns get one standard deduction (₹75,000) — each employer\'s Form 16 already deducts its own, which is why job switchers usually owe extra tax. Add interest via the income-tax optimizer if the gap is large.</p></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">5-step filing plan &amp; document checklist</h3><span style="display:inline-flex;align-items:center;gap:10px"><span id="f16Ring" role="img" aria-label="Filing readiness" style="display:inline-flex;width:44px;height:44px;border-radius:50%;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;color:var(--ab-muted);background:conic-gradient(var(--ab-border) 0deg, var(--ab-border) 360deg)">0%</span><span class="ab-small ab-muted" id="f16RingNote"></span></span></div>' +
          '<div class="ab-rail-wrap" style="margin-top:10px"><button class="ab-rail-btn prev" type="button" aria-label="Previous steps">' + ICON_L + '</button><div class="ab-rail" id="f16Steps"></div><button class="ab-rail-btn next" type="button" aria-label="Next steps">' + ICON_R + '</button></div>' +
          '<div class="ab-stack" style="margin-top:14px" id="f16Checklist"></div>' +
          '<p class="ab-small ab-muted" style="margin-top:8px">Checklist progress is saved in this browser only (localStorage). Official portals: <a href="https://incometax.gov.in/" target="_blank" rel="noopener noreferrer">incometax.gov.in</a> (AIS, ITR, e-verify) and <a href="https://tdscpc.gov.in/" target="_blank" rel="noopener noreferrer">tdscpc.gov.in</a> (Form 26AS / TRACES).</p></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">TDS refund / self-assessment reconciler</h3><span class="ab-card-note">Liability vs tax already paid</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="trLiab">Total tax liability for the year (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="trLiab" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="trTds">TDS deducted (all Form 16s / 26AS) (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="trTds" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="trAdv">Advance tax paid (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="trAdv" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txTrOut" style="margin-top:12px"></div><p class="ab-small ab-muted" style="margin-top:8px">A refund is issued by the department after your ITR is processed — file to claim it. Interest on refunds (234A/244A) is not modelled.</p></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Rent receipt generator (PDF)</h3><span class="ab-card-note">For HRA claims — landlord PAN required if annual rent exceeds ₹1,00,000</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="rrTenant">Tenant name</label><input class="ab-input" id="rrTenant" type="text" value=""></div>' +
          '<div class="ab-field"><label for="rrLandlord">Landlord name</label><input class="ab-input" id="rrLandlord" type="text" value=""></div>' +
          '<div class="ab-field"><label for="rrPan">Landlord PAN</label><input class="ab-input" id="rrPan" type="text" style="text-transform:uppercase" maxlength="10" placeholder="e.g. ABCDE1234F"></div>' +
          '<div class="ab-field"><label for="rrRent">Monthly rent (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="rrRent" type="number" min="0" step="500" value="25000"></div></div>' +
          '<div class="ab-field"><label for="rrStart">First month</label><input class="ab-input" id="rrStart" type="month" value="' + (function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })() + '"></div>' +
          '<div class="ab-field"><label for="rrCount">Number of monthly receipts</label><div class="ab-input-group"><input class="ab-input" id="rrCount" type="number" min="1" max="12" step="1" value="3"><span class="ab-suffix">mo</span></div></div>' +
          '<div class="ab-field" style="grid-column:1/-1"><label for="rrAddr">Property address</label><input class="ab-input" id="rrAddr" type="text" value=""></div></div>' +
          '<div id="txRrOut" style="margin-top:8px"></div><div class="ab-row" style="margin-top:10px;justify-content:flex-end"><button class="ab-btn ab-btn-sm" type="button" id="rrPdf">Download receipts (PDF)</button></div></div>' +
        '<section class="ab-section" aria-labelledby="f16FaqTitle"><div class="ab-between"><h3 class="ab-card-title" id="f16FaqTitle">Form 16 &amp; ITR filing, in plain terms</h3><span class="ab-small ab-muted">Part A/B · 143(1) · ITR choice</span></div><div class="ab-faq" id="f16Faq"></div></section>' +
        '<p class="ab-disclaimer">Enter figures from your own Form 16, AIS and proofs; this is a calculator, not a parser of PDFs — nothing is uploaded. Deduction caps: 80C ₹1.5L, 80D ₹25k, NPS ₹50k, home-loan interest ₹2L. ITR-1 eligibility for FY 2026-27 reflects notified forms (two house properties, 112A LTCG ≤ ₹1.25L). Verify with your CA or the income-tax portal.</p>';
      renderFaq16(); renderSteps(); renderChecklist(); injectFaqCss(); injectSchema16(); updateF16(); updateTr(); updateMismatch(); updateItr(); updateConsol();
    }
    function renderSteps() {
      var host = $('#f16Steps'); if (!host) return;
      host.innerHTML = F16_STEPS.map(function (s, i) {
        return '<div class="ab-card ab-rail-card" style="min-width:220px"><span class="ab-small ab-muted">Step ' + (i + 1) + '</span><b style="font-size:14px">' + esc(s.t) + '</b><span class="ab-small ab-muted" style="flex:1">' + esc(s.d) + '</span>' + (s.link ? '<a class="ab-btn ab-btn-sm" href="' + s.link + '"' + (s.link.indexOf('http') === 0 ? ' target="_blank" rel="noopener noreferrer"' : ' data-close-on-nav') + '>Open ↗</a>' : '') + '</div>';
      }).join('');
      C.initCarousels(el);
    }
    function checklistState() {
      var saved = {};
      try { saved = JSON.parse(localStorage.getItem('sh-f16-checklist') || '{}'); } catch (e) { saved = {}; }
      return CHECKLIST.map(function (x, i) { return { label: x[0], tip: x[1], done: !!saved[i] }; });
    }
    function renderChecklist() {
      var host = $('#f16Checklist'); if (!host) return;
      host.innerHTML = checklistState().map(function (x, i) {
        return '<label class="ab-compare-toggle" style="align-items:flex-start;gap:8px"><input type="checkbox" data-chk="' + i + '"' + (x.done ? ' checked' : '') + '> <span><span style="font-weight:600">' + esc(x.label) + '</span><br><span class="ab-small ab-muted">' + esc(x.tip) + '</span></span></label>';
      }).join('');
      var done = checklistState().filter(function (x) { return x.done; }).length, pct = Math.round(done / CHECKLIST.length * 100);
      var ring = $('#f16Ring'); if (ring) { ring.textContent = pct + '%'; ring.style.background = 'conic-gradient(var(--ab-teal) ' + pct * 3.6 + 'deg, var(--ab-border) 0deg)'; ring.style.color = pct >= 40 ? 'var(--ab-teal)' : 'var(--ab-muted)'; }
      var note = $('#f16RingNote'); if (note) note.textContent = done + ' of ' + CHECKLIST.length + ' ready';
    }
    function saveChecklist(i, on) {
      try {
        var saved = JSON.parse(localStorage.getItem('sh-f16-checklist') || '{}');
        if (on) saved[i] = 1; else delete saved[i];
        localStorage.setItem('sh-f16-checklist', JSON.stringify(saved));
      } catch (e) { /* private mode: progress simply not persisted */ }
      renderChecklist();
    }
    var F16_FAQ = [
      { q: 'What is the difference between Form 16 Part A and Part B?',
        a: 'Part A is the TDS certificate your employer generates on TRACES: it lists quarterly income-tax deducted under section 192, the employer\'s TAN and your PAN. Part B is the annexure prepared by the employer: gross salary under 17(1), exempt allowances under section 10, the standard deduction under 16(ia), professional tax, and Chapter VI-A deductions. Your ITR salary figures should trace exactly to Part B, and your TDS credit to Part A — cross-checked with 26AS.' },
      { q: 'When can a salaried person just file ITR-1 Sahaj in FY 2026-27?',
        a: 'When you are a resident with total income up to ₹50 lakh from salary or pension, up to two house properties, other sources like interest and dividends, listed-equity long-term gains under section 112A up to ₹1.25 lakh, and agricultural income up to ₹5,000. You cannot use ITR-1 if you have any short-term capital gains, 112A gains above ₹1.25 lakh, business or professional income, foreign assets, are a company director or held unlisted equity shares, or are (but not ordinarily) resident. The two-house-property and ITR-1 LTCG relaxations apply from AY 2026-27 as notified.' },
      { q: 'Why do I owe extra tax after switching jobs mid-year?',
        a: 'Each employer applies the standard deduction and the initial lower tax slabs to salary paid by them alone, so both Form 16s understate what tax should total to on the combined salary. In your ITR, gross salaries add up but you get only one standard deduction and one set of slab thresholds, so the reconciled tax is usually higher than the sum of TDS — pay the difference as self-assessment tax before filing to avoid 234B/234C interest.' },
      { q: 'Which AIS or 26AS differences trigger a notice under section 143(1)?',
        a: 'The department\'s CPC runs the same figures you enter: salary reported by employers, TDS credits, and high-value interest/dividends reported by banks and companies. A 143(1) intimation is generated when your returned figures don\'t match — unreported FD interest and dividends, TDS claimed that 26AS doesn\'t show, or salary lower than the employer\'s AIS filings. Small timing differences are routine; large unexplained gaps get adjusted or queried.' },
      { q: 'What happens if I file my ITR but forget to e-verify it?',
        a: 'An unverified return is treated as not filed at all — no processing, no refund. You must e-verify within 30 days of filing, most simply with the Aadhaar OTP on the e-filing portal, or via net-banking/ATM. If the deadline passes you would have to file a condonation request, so treat e-verification as the last step of filing, not an option.' }
    ];
    function renderFaq16() {
      var host = $('#f16Faq'); if (!host) return;
      host.innerHTML = F16_FAQ.map(function (x) { return '<details class="ab-faq-item"><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>'; }).join('');
    }
    function injectSchema16() {
      if (document.getElementById('sh-f16-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Form 16 Helper & ITR Workbench — SaralHelp', url: 'https://saralhelp.com/finance/#tax/form-16',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Decode Form 16 Part A and Part B, reconcile TDS against AIS and Form 26AS with a 143(1) notice-risk detector, find your ITR form (ITR-1 Sahaj to ITR-4 Sugam) for FY 2026-27, merge multiple Form 16s after a job switch, and track a filing checklist — entirely in the browser.' },
        { '@type': 'HowTo', name: 'How to file your ITR as a salaried taxpayer (FY 2026-27)',
          step: F16_STEPS.map(function (s, i) {
            return { '@type': 'HowToStep', position: i + 1, name: s.t, text: s.d };
          }) },
        { '@type': 'FAQPage', mainEntity: F16_FAQ.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-f16-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }
    function updateF16() {
      if (!$('#f16Gross')) return;
      var v = { grossSalary: C.num($('#f16Gross').value), basic: C.num($('#f16Basic').value), hraRec: C.num($('#f16Hra').value), rent: C.num($('#f16Rent').value), metro: $('#txMetro').checked, c80: C.num($('#f16C80').value), d80: C.num($('#f16D80').value), nps: C.num($('#f16Nps').value), home: C.num($('#f16Home').value), otherIncome: C.num($('#f16Other').value) };
      var t = inputsToTaxable(v), o = taxRegime('old', t.oldTaxable, 0), n = taxRegime('new', t.newTaxable);
      var caps = rules.old_regime.deduction_caps, warnings = [];
      if (v.c80 > caps['80C']) warnings.push('80C entered ₹' + v.c80.toLocaleString('en-IN') + ' exceeds the ₹1.5L cap; only ₹1.5L counted.');
      if (v.d80 > caps['80D']) warnings.push('80D entered exceeds the ₹25,000 cap (senior-citizen higher limits not modelled).');
      if (v.nps > caps['80CCD1B']) warnings.push('NPS 80CCD(1B) entered exceeds the ₹50,000 cap.');
      if (v.home > caps.home_loan_interest) warnings.push('Home-loan interest exceeds the ₹2L cap for self-occupied property.');
      var tdsIn = Math.max(0, C.num($('#f16Tds').value));
      var winner = n.total <= o.total ? n : o, wname = n.total <= o.total ? 'new' : 'old';
      var balance = (tdsIn + 0) - winner.total;
      var ver = $('#f16Banner');
      if (ver) ver.innerHTML = '<div class="ab-between"><div><h3 class="ab-card-title">' + (balance > 500 ? 'Tax refund due: ' + money(balance) : balance < -500 ? 'Self-assessment tax payable: ' + money(-balance) : 'Zero balance — ready to file ✓') + '</h3><span class="ab-small ab-muted">' + esc(wname.charAt(0).toUpperCase() + wname.slice(1)) + ' regime is lower (' + money(winner.total) + ' tax) · TDS on record ' + money(tdsIn) + '</span></div><button class="ab-btn ab-btn-sm" type="button" id="f16Pdf">Download ITR pre-filing summary (PDF)</button></div>';
      $('#txF16Out').innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">HRA exemption (old regime)</div><div class="ab-kpi-v">' + money(t.hraEx) + '</div><div class="ab-kpi-sub">Least of HRA received, rent − 10% basic, 50%/40% basic</div></div>' +
        '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Old regime tax</div><div class="ab-kpi-v">' + money(o.total) + '</div><div class="ab-kpi-sub">Taxable ' + money(t.oldTaxable) + '</div></div>' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">New regime tax</div><div class="ab-kpi-v">' + money(n.total) + '</div><div class="ab-kpi-sub">Taxable ' + money(t.newTaxable) + '</div></div></div>' +
        '<div class="ab-verdict ab-mt">' + (n.total <= o.total ? 'New regime is lower by ' + money(o.total - n.total) + '.' : 'Old regime is lower by ' + money(n.total - o.total) + ' with these deductions.') + '</div>' +
        (warnings.length ? '<div class="ab-alert ab-alert-amber" style="margin-top:10px"><div><strong>Deduction caps applied:</strong><br>' + warnings.map(esc).join('<br>') + '</div></div>' : '');
      drawFall(v, t, o); drawTdsBar(tdsIn, winner, wname);
      if ($('#f16Pdf')) { /* wired by click delegation */ }
      if ($('#f16AisSal')) updateMismatch();
    }
    function drawFall(v, t, o) {
      var cv = document.getElementById('f16Fall'); if (!root.Chart || !cv) return;
      killChart('fall');
      var col = themeColors();
      // floating bars: each step spans [previous level, new level] (rose = outflow, indigo = arrive at taxable)
      var gross = Math.max(0, v.grossSalary);
      var afterHra = gross, deductions = Math.min(t.hraEx, gross) + t.deductionsUsed;
      var taxable = t.oldTaxable;
      var rows = [
        { label: 'Gross', lo: 0, hi: gross, color: col.indigo },
        { label: 'Exempt + ded.', lo: Math.max(0, gross - deductions), hi: gross, color: col.rose },
        { label: 'Taxable', lo: 0, hi: taxable, color: col.amber }
      ];
      charts.fall = new root.Chart(cv, {
        type: 'bar',
        data: { labels: rows.map(function (r) { return r.label; }), datasets: [{ data: rows.map(function (r) { return [r.lo, r.hi]; }), backgroundColor: rows.map(function (r) { return r.color; }), borderRadius: 4, borderSkipped: false, maxBarThickness: 44 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { var r = rows[c.dataIndex]; return r.label + ': ' + money(r.hi) + (r.label === 'Exempt + ded.' ? ' (−' + money(r.hi - r.lo) + ')' : ''); } } } },
          scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (val) { return '₹' + (val / 100000) + 'L'; }, font: { size: 10 } }, grid: { color: col.grid } } } }
      });
    }
    function drawTdsBar(tds, winner, wname) {
      var cv = document.getElementById('f16TdsBar'); if (!root.Chart || !cv) return;
      killChart('tdsbar');
      var col = themeColors();
      charts.tdsbar = new root.Chart(cv, {
        type: 'bar',
        data: { labels: ['TDS paid', 'Actual liability (' + wname + ')'], datasets: [{ data: [Math.round(tds), Math.round(winner.total)], backgroundColor: [col.teal, tds >= winner.total ? col.teal : col.rose], borderRadius: 4, maxBarThickness: 44 }] },
        options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw); } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 9 }, callback: function (val) { return '₹' + (val / 1000) + 'k'; } }, grid: { color: col.grid } }, y: { ticks: { color: col.muted, font: { size: 11 } }, grid: { display: false } } } }
      });
    }
    function updateMismatch() {
      var out = $('#f16MismatchOut'); if (!out) return;
      var aisSal = C.num($('#f16AisSal').value), t26 = C.num($('#f16AisTds').value), aisInt = C.num($('#f16AisInt').value), aisDiv = C.num($('#f16AisDiv').value);
      var f16Sal = C.num($('#f16Gross').value), f16Tds = Math.max(0, C.num($('#f16Tds').value)), f16Other = C.num($('#f16Other').value);
      // Two-employer SD duplication is flagged by the consolidator; the detector checks the 4 figures here.
      var flags = [];
      if (aisSal > 0 && Math.abs(aisSal - f16Sal) > 1000) flags.push({ t: 'Gross salary mismatch', d: 'Form 16 shows ' + money(f16Sal) + ' but AIS reports ' + money(aisSal) + '. If you earned arrears, bonus revisions or had a second employer not in this Form 16, include them in the ITR — or your salary figure gets auto-adjusted under 143(1).', sev: 2 });
      if (t26 > 0 && Math.abs(t26 - f16Tds) > 100) flags.push({ t: 'TDS credit mismatch', d: 'Form 16 TDS ' + money(f16Tds) + ' vs 26AS ' + money(t26) + '. Claim only what 26AS actually shows; excess TDS claims are the most common refund-freeze reason.', sev: 2 });
      var unreported = aisInt + aisDiv - f16Other;
      if (unreported > 500) flags.push({ t: 'Unreported interest / dividends', d: 'AIS shows ' + money(aisInt + aisDiv) + ' of interest and dividends but only ' + money(f16Other) + ' is entered as other income. Add about ' + money(unreported) + ' under other sources — bank-reported interest is the top 143(1) trigger.', sev: 2 });
      var sev = flags.length === 0 ? 0 : flags.some(function (x) { return x.sev === 2; }) && flags.length > 1 ? 2 : 1;
      var verdict = flags.length === 0
        ? '<div class="ab-verdict" style="border-color:var(--ab-teal)"><strong>Low risk / clean ✓</strong> — Form 16, AIS and 26AS agree on every trigger. File with confidence.</div>'
        : flags.length === 1 && sev === 1
          ? '<div class="ab-verdict" style="border-color:var(--ab-amber)"><strong>Medium — reconcile before filing</strong> — one flag found; steps below fix it in minutes.</div>'
          : '<div class="ab-verdict" style="border-color:var(--ab-rose)"><strong>High — action needed</strong> — ' + flags.length + ' triggers are live; correcting the return now beats answering a 143(1) intimation later.</div>';
      out.innerHTML = verdict + (flags.length ? '<div class="ab-result-rows" style="margin-top:10px">' + flags.map(function (x) { return '<div><span style="font-weight:600;color:var(--ab-text)">' + esc(x.t) + '</span>' + '' + '</div><div class="ab-small ab-muted" style="display:block;margin:4px 0 10px;max-width:640px">' + esc(x.d) + '</div>'; }).join('') + '</div>' : '');
    }
    function updateItr() {
      var out = $('#f16ItrOut'); if (!out) return;
      var sal = $('#itrSal').checked, hpMore = $('#itrHPmore').checked, cg = $('#itrCG').checked, biz = $('#itrBiz').checked, pres = $('#itrPres').checked, lo = $('#itrLo').checked, hp2 = $('#itrHP2').checked;
      var form, why, sched;
      if (lo && biz) { form = 'ITR-3'; why = 'business income plus foreign assets, directorship or unlisted shares require the full ITR-3 — ITR-4 has no foreign-asset schedule.'; sched = 'Business schedules (BP, P&L, Balance Sheet) plus foreign-asset schedule FA and the schedules that otherwise apply.'; }
      else if (biz && !pres) { form = 'ITR-3'; why = 'business or professional income on regular books is outside both ITR-1 and the presumptive ITR-4.'; sched = 'Schedules BP, P&L and Balance Sheet, plus salary/HP/CG schedules that apply.'; }
      else if (biz) { form = 'ITR-4 (Sugam)'; why = 'presumptive business income under 44AD/44ADA keeps you in the simplified return.'; sched = 'Schedule 44AD/44ADA presumptive turnover table plus salary and house-property schedules if applicable.'; }
      else if (lo || cg || hpMore || !sal) { form = 'ITR-2'; why = lo ? 'foreign assets, directorship or unlisted shares are mandatory ITR-2 triggers.' : cg ? 'capital gains outside the ITR-1 window (112A over ₹1.25L or any STCG) need ITR-2.' : hpMore ? 'more than two house properties need ITR-2.' : 'income beyond salary, pension, one or two house properties and other sources needs ITR-2.'; sched = 'Capital-gains schedules (CG), foreign-asset schedule FA, and one schedule per house property.'; }
      else { form = 'ITR-1 (Sahaj)'; why = 'resident salaried income within ₹50 lakh, up to two house properties and 112A LTCG up to ₹1.25 lakh are all ITR-1-eligible from AY 2026-27.'; sched = 'Salary schedule, house-property schedule (now up to 2), schedule 112A if you have listed-equity LTCG, and Chapter VI-A deductions.'; }
      out.innerHTML = '<div class="ab-verdict"><strong>File ' + esc(form) + '</strong> — ' + esc(why) + '<br><span class="ab-small ab-muted">' + esc(sched) + '</span></div>';
    }
    function updateConsol() {
      var out = $('#f16ConsolOut'); if (!out) return;
      var g1 = C.num($('#jsG1').value), g2 = C.num($('#jsG2').value);
      if (!g1 && !g2) { out.innerHTML = '<p class="ab-small ab-muted">Enter two employers to merge. (Use the decoder above for a single Form 16.)</p>'; return; }
      var t1 = Math.max(0, C.num($('#jsT1').value)), t2 = Math.max(0, C.num($('#jsT2').value));
      var totalGross = g1 + g2, tds = t1 + t2;
      var newTax = taxRegime('new', Math.max(0, totalGross - rules.new_regime.standard_deduction)).total;
      var oldTax = taxRegime('old', Math.max(0, totalGross - rules.old_regime.standard_deduction)).total;
      var winner = Math.min(newTax, oldTax), wname = newTax <= oldTax ? 'new' : 'old';
      var gap = winner - tds;
      // naive sum of what each employer's Form 16 computed (each got its own SD and slabs):
      var naive = taxRegime('new', Math.max(0, g1 - rules.new_regime.standard_deduction)).total + taxRegime('new', Math.max(0, g2 - rules.new_regime.standard_deduction)).total;
      var surprise = Math.max(0, winner - naive);
      out.innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">Merged gross / one SD</div><div class="ab-kpi-v">' + money(totalGross) + '</div><div class="ab-kpi-sub">single ' + (wname === 'new' ? '₹75,000' : '₹50,000') + ' standard deduction</div></div>' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">Correct tax (' + wname + ' regime)</div><div class="ab-kpi-v">' + money(winner) + '</div><div class="ab-kpi-sub">old ' + money(oldTax) + ' · new ' + money(newTax) + '</div></div>' +
        '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Self-assessment payable</div><div class="ab-kpi-v">' + (gap > 0 ? money(gap) : 'Refund ' + money(-gap)) + '</div><div class="ab-kpi-sub">vs combined TDS ' + money(tds) + '</div></div></div>' +
        (surprise > 0 ? '<p class="ab-small" style="margin-top:8px;color:var(--ab-amber, #B45309)">≈ ' + money(surprise) + ' of the gap exists only because each Form 16 was computed standalone — schedule it as advance/self-assessment tax to stop 234B/234C adding interest.</p>' : '');
    }
    function exportPreFilingPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J || !rules) { C.toast('PDF library unavailable'); return; }
      var v = { grossSalary: C.num($('#f16Gross').value), basic: C.num($('#f16Basic').value), hraRec: C.num($('#f16Hra').value), rent: C.num($('#f16Rent').value), metro: $('#txMetro').checked, c80: C.num($('#f16C80').value), d80: C.num($('#f16D80').value), nps: C.num($('#f16Nps').value), home: C.num($('#f16Home').value), otherIncome: C.num($('#f16Other').value) };
      var t = inputsToTaxable(v), o = taxRegime('old', t.oldTaxable, 0), n = taxRegime('new', t.newTaxable);
      var tds = Math.max(0, C.num($('#f16Tds').value)), adv = Math.max(0, C.num($('#trAdv').value));
      var winner = n.total <= o.total ? n : o, wname = n.total <= o.total ? 'New' : 'Old';
      var bal = tds + adv - winner.total;
      var doc = new J({ unit: 'pt', format: 'a4' });
      doc.setFontSize(15); doc.text('ITR pre-filing summary — FY 2026-27 (AY 2027-28)', 40, 44);
      doc.setFontSize(9); doc.text('Prepared ' + new Date().toLocaleDateString('en-IN') + ' · figures keyed in from Form 16 / AIS · indicative', 40, 60);
      doc.setFontSize(10);
      var rows = [
        ['Gross salary u/s 17(1)', money(v.grossSalary)],
        ['HRA exemption (old regime)', money(t.hraEx)],
        ['Deductions claimed (80C/80D/80CCD1B/24b)', money(t.deductionsUsed - t.hraEx)],
        ['Taxable — old regime', money(t.oldTaxable)],
        ['Taxable — new regime', money(t.newTaxable)],
        ['Tax — old regime (incl surcharge/cess)', money(o.total)],
        ['Tax — new regime (incl surcharge/cess)', money(n.total)],
        ['Recommended regime', wname],
        ['TDS on record (Part A) + advance tax', money(tds + adv)],
        [bal > 500 ? 'Refund claimed' : bal < -500 ? 'Self-assessment payable' : 'Zero balance — ready to file', money(Math.abs(bal))]
      ];
      var y = 88;
      rows.forEach(function (r) { doc.setFont('helvetica', r[0] === 'Recommended regime' || r[0] === 'Zero balance — ready to file' ? 'bold' : 'normal'); doc.text(String(r[0]), 40, y); doc.text(String(r[1]), 400, y); y += 16; });
      var itrOut = document.getElementById('f16ItrOut');
      doc.setFont('helvetica', 'bold'); y += 14; doc.text('ITR form check', 40, y); y += 16; doc.setFont('helvetica', 'normal');
      doc.text(doc.splitTextToSize(itrOut ? itrOut.textContent.replace(/\s+/g, ' ').slice(0, 420) : '', 520), 40, y); y += 70;
      doc.setFont('helvetica', 'bold'); doc.text('Document checklist status', 40, y); y += 14; doc.setFont('helvetica', 'normal');
      checklistState().forEach(function (x) { doc.text((x.done ? '[x] ' : '[ ] ') + x.label, 40, y); y += 14; });
      y += 10; doc.setFontSize(8);
      doc.text('Trust note: all figures computed in-browser; nothing was uploaded. Verify against the income-tax portal before filing.', 40, y);
      doc.save('itr-pre-filing-summary-fy2026-27.pdf');
      C.toast('PDF downloaded');
    }function updateTr() {
      var out = $('#txTrOut'); if (!out) return;
      var liab = C.num($('#trLiab').value), tds = Math.max(0, C.num($('#trTds').value)), adv = Math.max(0, C.num($('#trAdv').value));
      var diff = liab - tds - adv;
      out.innerHTML = diff <= 0
        ? '<div class="ab-verdict" style="border-color:var(--ab-teal);color:var(--ab-teal)"><strong>Refund due: ' + money(-diff) + '</strong> — paid ' + money(tds + adv) + ' against a liability of ' + money(liab) + '. File your ITR to receive it.</div>'
        : '<div class="ab-verdict" style="border-color:var(--ab-rose);color:var(--ab-rose)"><strong>Self-assessment tax payable: ' + money(diff) + '</strong> — pay via Challan 280 (e-Pay Tax) before filing.</div>';
    }
    function exportRentReceipts() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var tenant = ($('#rrTenant').value || '').trim(), landlord = ($('#rrLandlord').value || '').trim(), pan = ($('#rrPan').value || '').trim().toUpperCase();
      var rent = C.num($('#rrRent').value), addr = ($('#rrAddr').value || '').trim(), count = Math.min(12, Math.max(1, Math.floor(C.num($('#rrCount').value))));
      if (!tenant || !landlord || !rent) { C.toast('Fill tenant, landlord and monthly rent first'); return; }
      if (rent * count > 100000 && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) { C.toast('Landlord PAN (format ABCDE1234F) is required when annual rent exceeds ₹1,00,000'); return; }
      var start = $('#rrStart').value ? new Date($('#rrStart').value + '-15') : new Date();
      var doc = new J({ unit: 'pt', format: 'a4' });
      for (var i = 0; i < count; i++) {
        var d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        var label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        if (i) doc.addPage();
        doc.setFontSize(16); doc.text('RENT RECEIPT', 297.5, 70, { align: 'center' });
        doc.setFontSize(10);
        doc.text('Received with thanks from ' + tenant, 60, 120);
        doc.text('the sum of ' + money(rent) + ' (Rupees ' + money(rent) + ' only)', 60, 140);
        doc.text('towards rent of the premises at:', 60, 165);
        doc.text(doc.splitTextToSize(addr || '(address not provided)', 480), 60, 185);
        doc.text('Rent for the month of ' + label, 60, 235);
        doc.text('Date: ' + new Date(d.getFullYear(), d.getMonth() + 1, 0).toLocaleDateString('en-IN'), 60, 260);
        if (pan) doc.text("Landlord's PAN: " + pan, 60, 282);
        doc.text("Landlord's signature", 400, 360);
        doc.line(400, 352, 540, 352);
        doc.setFontSize(8); doc.text('Generated free on saralhelp.com — 100% in your browser, nothing uploaded.', 60, 780);
      }
      doc.save('rent-receipts.pdf');
      C.toast('PDF downloaded');
    }
    function updateRr() {
      var out = $('#txRrOut'); if (!out) return;
      var rent = C.num($('#rrRent').value), count = Math.min(12, Math.max(1, Math.floor(C.num($('#rrCount').value))));
      var annual = rent * count, pan = ($('#rrPan').value || '').trim().toUpperCase();
      var needPan = annual > 100000 && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan);
      out.innerHTML = '<p class="ab-small ' + (needPan ? 'ab-neg' : 'ab-muted') + '">' + count + ' receipt' + (count > 1 ? 's' : '') + ' × ' + money(rent) + ' = ' + money(annual) + ' total.' +
        (annual > 100000 ? ' Landlord PAN is mandatory above ₹1,00,000 annual rent.' : '') + (needPan ? ' Enter a valid PAN (ABCDE1234F) to enable the download.' : '') + '</p>';
    }

    // ---- GST Tools ----
    function renderGst() {
      var b = $('#txBody');
      b.innerHTML = '<div class="ab-card"><h3 class="ab-card-title">GST inclusive / exclusive calculator</h3><div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="txGstAmt">Amount (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txGstAmt" type="number" min="1" step="100" value="10000"></div></div>' +
        '<div class="ab-field"><label for="txGstRate">GST rate</label><select class="ab-select" id="txGstRate">' + rules.gst.slabs_pct.map(function (r) { return '<option value="' + r + '"' + (r === 18 ? ' selected' : '') + '>' + r + '%</option>'; }).join('') + '</select></div>' +
        '<div class="ab-field"><label for="txGstMode">Amount is</label><select class="ab-select" id="txGstMode"><option value="exclusive">Before GST (add GST)</option><option value="inclusive">Including GST (remove GST)</option></select></div></div>' +
        '<div id="txGstOut" class="ab-result-rows"></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><h3 class="ab-card-title">Rate slab quick reference</h3><div class="ab-row" style="margin-top:10px">' + rules.gst.slabs_pct.map(function (r) { return '<span class="ab-badge ab-badge-neutral" style="font-size:13px;padding:8px 12px">' + r + '%</span>'; }).join('') + '</div><p class="ab-small ab-muted" style="margin-top:10px">' + esc(rules.gst.note) + '</p><p class="ab-small ab-muted" style="margin-top:6px">Intra-state supply splits GST equally into CGST + SGST; inter-state supply is charged as IGST.</p></div>';
      updateGst();
    }
    function updateGst() {
      var amt = C.num($('#txGstAmt').value), rate = C.num($('#txGstRate').value), inc = $('#txGstMode').value === 'inclusive';
      var base, gst, total;
      if (inc) { base = amt * 100 / (100 + rate); gst = amt - base; total = amt; } else { base = amt; gst = amt * rate / 100; total = amt + gst; }
      $('#txGstOut').innerHTML = '<div><span>' + (inc ? 'Base amount before GST' : 'Total including GST') + '</span><span><strong>' + money(inc ? base : total) + '</strong></span></div><div><span>GST (' + rate + '%)</span><span>' + money(gst) + '</span></div><div><span>' + (inc ? 'Total you pay' : 'Base amount') + '</span><span>' + money(inc ? total : base) + '</span></div>';
    }

    // ---- Salary & Gains ----
    function renderSalary() {
      var b = $('#txBody');
      b.innerHTML = '<div class="ab-grid-2">' +
        '<div class="ab-card"><h3 class="ab-card-title">HRA exemption (old regime)</h3><div class="ab-stack" style="margin-top:10px">' +
          '<div class="ab-field"><label for="txHraBasic">Basic salary + DA (annual ₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txHraBasic" type="number" value="600000"></div></div>' +
          '<div class="ab-field"><label for="txHraRec">HRA received (annual ₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txHraRec" type="number" value="240000"></div></div>' +
          '<div class="ab-field"><label for="txHraRent">Rent paid (annual ₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txHraRent" type="number" value="300000"></div></div>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="txHraMetro" checked> Metro city (50% of basic)</label></div><div id="txHraOut" class="ab-result-rows"></div><p class="ab-small ab-muted" style="margin-top:8px">Exempt = least of HRA received, rent − 10% of basic, and 50% (metro) / 40% (non-metro) of basic.</p></div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Gratuity (non-covered employees)</h3><div class="ab-stack" style="margin-top:10px">' +
          '<div class="ab-field"><label for="txGratSal">Last drawn monthly salary (Basic + DA) (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txGratSal" type="number" value="50000"></div></div>' +
          '<div class="ab-field"><label for="txGratYrs">Completed years of service</label><div class="ab-input-group"><input class="ab-input" id="txGratYrs" type="number" min="0" step="1" value="10"><span class="ab-suffix">yrs</span></div></div></div>' +
          '<div id="txGratOut" class="ab-result-rows"></div><p class="ab-small ab-muted" style="margin-top:8px">Formula: 15 ÷ 26 × last drawn salary × completed years. Statutory exemption cap ₹20 lakh (not modelled above the cap).</p></div>' +
      '</div>' +
      '<div class="ab-card" style="margin-top:14px"><h3 class="ab-card-title">Capital gains on listed equity / equity mutual funds</h3><div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="txCgBuy">Purchase value (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txCgBuy" type="number" value="500000"></div></div>' +
        '<div class="ab-field"><label for="txCgSell">Sale value (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txCgSell" type="number" value="800000"></div></div>' +
        '<div class="ab-field"><label for="txCgType">Holding</label><select class="ab-select" id="txCgType"><option value="ltcg">Long-term (more than 12 months)</option><option value="stcg">Short-term (12 months or less)</option></select></div></div>' +
        '<div id="txCgOut" class="ab-result-rows"></div><p class="ab-small ab-muted" style="margin-top:8px">Equity STCG 20%; LTCG 12.5% on gains above ₹1.25 lakh exemption per financial year (STT-paid listed shares/equity funds). Verify current law.</p></div>';
      updSalary();
    }
    function updSalary() {
      if (!$('#txHraOut')) return;
      var basic = C.num($('#txHraBasic').value), rec = C.num($('#txHraRec').value), rent = C.num($('#txHraRent').value), metro = $('#txHraMetro').checked;
      var ex = Math.max(0, Math.min(rec, rent - 0.1 * basic, (metro ? 0.5 : 0.4) * basic));
      $('#txHraOut').innerHTML = '<div><span>Exempt HRA</span><span class="ab-pos"><strong>' + money(ex) + '</strong></span></div><div><span>Taxable HRA</span><span>' + money(Math.max(0, rec - ex)) + '</span></div>';
      var gSal = C.num($('#txGratSal').value), gYrs = Math.max(0, Math.floor(C.num($('#txGratYrs').value)));
      var grat = 15 / 26 * gSal * gYrs;
      $('#txGratOut').innerHTML = '<div><span>Estimated gratuity</span><span class="ab-pos"><strong>' + money(Math.min(grat, 2000000)) + '</strong></span></div>' + (grat > 2000000 ? '<div><span>Note</span><span>Uncapped ' + money(grat) + ' exceeds ₹20L exemption</span></div>' : '');
      var buy = C.num($('#txCgBuy').value), sell = C.num($('#txCgSell').value), type = $('#txCgType').value, gain = Math.max(0, sell - buy);
      var cgr = rules.capital_gains_equity;
      var taxable = type === 'ltcg' ? Math.max(0, gain - cgr.ltcg_exemption) : gain;
      var rate = type === 'ltcg' ? cgr.ltcg_pct : cgr.stcg_pct;
      $('#txCgOut').innerHTML = '<div><span>Capital gain</span><span>' + money(gain) + '</span></div><div><span>' + (type === 'ltcg' ? 'LTCG exemption' : 'STCG exemption') + '</span><span>' + (type === 'ltcg' ? money(cgr.ltcg_exemption) : '—') + '</span></div><div><span>Taxable gain</span><span>' + money(taxable) + '</span></div><div><span>Estimated tax @ ' + rate + '%</span><span><strong>' + money(taxable * rate / 100) + '</strong></span></div>';
    }

    function renderSub(sub) {
      activeSub = sub;
      var titles = { 'income-tax': ['Income Tax', 'Compare the old and new regimes with slab-wise tax, 87A rebate, surcharge, charts and advance-tax planning.'], 'form-16-helper': ['Form 16 Helper', 'Enter Form 16 figures for regime analysis, TDS reconciliation and rent-receipt PDFs.'], 'gst-tools': ['GST Tools', 'Add or remove GST and check the current rate slabs.'], 'salary-gains': ['Salary & Gains', 'HRA, gratuity and capital gains (LTCG/STCG) calculators.'] };
      $('#txTitle').textContent = titles[sub][0]; $('#txSub').textContent = titles[sub][1];
      Object.keys(charts).forEach(killChart);
      if (sub === 'gst-tools') withRules(renderGst);
      else if (sub === 'form-16-helper') withRules(renderForm16);
      else if (sub === 'salary-gains') withRules(renderSalary);
      else withRules(renderIncomeTax);
    }

    el.addEventListener('input', function (e) {
      var id = e.target.id;
      if (id === 'txGross' || id === 'txOther' || id === 'txDed') updateIncomeTax();
      else if (e.target.getAttribute && e.target.getAttribute('data-f16')) updateF16();
      else if (id.indexOf('txGst') === 0) updateGst();
      else if (id.indexOf('txHra') === 0 || id.indexOf('txGrat') === 0 || id.indexOf('txCg') === 0) updSalary();
      else if (id === 'advLiab' || id === 'advTds' || id === 'advPaid') updateAdv();
      else if (id === 'wifCtc' || id === 'wifHike' || id === 'wifBonus') updateWif();
      else if (id === 'gapGross' || id === 'gapC80' || id === 'gapD80' || id === 'gapNps' || id === 'gapHome') updateGap();
      else if (id === 'trLiab' || id === 'trTds' || id === 'trAdv') updateTr();
      else if (id === 'rrRent' || id === 'rrCount' || id === 'rrPan' || id === 'rrTenant' || id === 'rrLandlord') updateRr();
      else if (id === 'f16AisSal' || id === 'f16AisTds' || id === 'f16AisInt' || id === 'f16AisDiv') updateMismatch();
      else if (id === 'jsG1' || id === 'jsT1' || id === 'jsG2' || id === 'jsT2') { updateConsol(); if ($('#f16MismatchOut')) updateMismatch(); }
    });
    el.addEventListener('change', function (e) {
      var id = e.target.id;
      if (id === 'txMetro') updateF16();
      else if (id === 'txHraMetro' || id === 'txCgType') updSalary();
      else if (id === 'txGstRate' || id === 'txGstMode') updateGst();
      else if (id === 'txAge') updateIncomeTax();
      else if (id === 'rrStart') updateRr();
      else if (id === 'itrSal' || id === 'itrHP2' || id === 'itrHPmore' || id === 'itrCG' || id === 'itrBiz' || id === 'itrPres' || id === 'itrLo') updateItr();
      else if (e.target.getAttribute && e.target.getAttribute('data-chk') != null) saveChecklist(C.num(e.target.getAttribute('data-chk')), e.target.checked);
    });
    el.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#txCompPdf')) { exportCompPdf(); return; }
      if (e.target.closest && e.target.closest('#rrPdf')) { exportRentReceipts(); return; }
      if (e.target.closest && e.target.closest('#f16Pdf')) { exportPreFilingPdf(); return; }
    });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'tax') renderSub(e.detail.sub || 'income-tax'); });
    if (C.onThemeChange) C.onThemeChange(function () {
      if (!rules) return;
      if (activeSub === 'income-tax' && $('#txGross')) updateIncomeTax();
      if (activeSub === 'form-16-helper' && $('#f16Gross')) updateF16();
    });

    function show(sub) { renderSub(sub || 'income-tax'); }
    root.SHDashboards.tax.show = show;
  }
  root.SHDashboards.tax = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
