/* Tax studio — FY 2026-27 old vs new regime, Form 16 helper, GST tools, salary & capital gains calculators.
   Rules loaded from R2 data/tax-fy-2026-27.json. Source: wp/dash-tax.js. R2: media/site/dash-tax.vN.js. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var RULES_URL = 'https://saralhelp.com/media/site/data/tax-fy-2026-27.json';

  function mount(el, ctx) {
    var C = root.SHCore; var esc = C.esc;
    var rules = null, loadP = null;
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
        rows.push({ band: s.up_to == null ? 'Above ₹' + (prev / 100000) + ' lakh' : '₹' + (prev / 100000) + '–' + (s.up_to / 100000) + ' lakh', rate: s.rate_pct, amount: amt, tax: amt * s.rate_pct / 100 });
        prev = s.up_to == null ? income : s.up_to;
        if (s.up_to != null && income <= s.up_to) break;
      }
      return { tax: tax, rows: rows.filter(function (r) { return r.amount > 0 || r.rate === 0; }) };
    }
    function taxRegime(regime, taxable) {
      var r = regime === 'new' ? rules.new_regime : rules.old_regime;
      var t = slabTax(taxable, r.slabs), tax = t.tax, rebate = 0;
      var rb = r.rebate_87a;
      if (taxable <= rb.max_taxable_income) rebate = Math.min(tax, rb.max_rebate);
      else if (rb.marginal_relief && taxable > rb.max_taxable_income && tax > taxable - rb.max_taxable_income) rebate = tax - (taxable - rb.max_taxable_income);
      var after = Math.max(0, tax - rebate), cess = after * r.cess_pct / 100;
      return { slabTax: tax, rebate: rebate, taxable: taxable, cess: cess, total: after + cess, rows: t.rows, std: r.standard_deduction };
    }
    function inputsToTaxable(v) {
      // v: grossSalary, otherIncome, basic, hraRec, rent, metro(bool), c80, d80, nps, home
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

    // ---- Income Tax ----
    function renderIncomeTax() {
      var b = $('#txBody');
      b.innerHTML = '<div class="ab-card"><div class="ab-tool-grid">' +
        '<div class="ab-field"><label for="txGross">Annual gross salary / income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txGross" type="number" min="0" step="10000" value="1500000"></div></div>' +
        '<div class="ab-field"><label for="txOther">Other income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txOther" type="number" min="0" step="5000" value="0"></div></div>' +
        '<div class="ab-field"><label for="txDed">Deductions eligible in old regime (80C, 80D, NPS, HRA, home loan) (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txDed" type="number" min="0" step="10000" value="150000"></div></div>' +
        '<div class="ab-field"><label>Financial year</label><div class="ab-input" style="display:flex;align-items:center">FY 2026-27 · AY 2027-28</div></div></div>' +
        '<div id="txIncomeOut" style="margin-top:16px"></div></div>' +
        '<p class="ab-disclaimer">' + esc(rules.meta.status) + '. New regime allows standard deduction ₹75,000 and does not allow 80C/80D/HRA/home-loan chapter VI-A deductions (except employer NPS 80CCD(2), not modelled).</p>';
      updateIncomeTax();
    }
    function updateIncomeTax() {
      var gross = C.num($('#txGross').value), other = C.num($('#txOther').value), ded = Math.max(0, C.num($('#txDed').value));
      var oldT = Math.max(0, gross - rules.old_regime.standard_deduction + other - ded), newT = Math.max(0, gross - rules.new_regime.standard_deduction + other);
      var o = taxRegime('old', oldT), n = taxRegime('new', newT);
      var better = n.total <= o.total ? 'new' : 'old';
      function card(name, r, taxable, accent) {
        return '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><div class="ab-between"><h3 class="ab-card-title">' + name + ' regime</h3>' + (better === (name === 'New' ? 'new' : 'old') ? '<span class="ab-badge ab-badge-teal">Lower tax</span>' : '') + '</div>' +
          '<div class="ab-result-rows"><div><span>Taxable income</span><span>' + money(taxable) + '</span></div><div><span>Tax before rebate</span><span>' + money(r.slabTax) + '</span></div><div><span>Rebate u/s 87A</span><span class="ab-pos">− ' + money(r.rebate) + '</span></div><div><span>Health &amp; education cess (4%)</span><span>' + money(r.cess) + '</span></div><div style="border-top:2px solid var(--ab-border-strong)"><span><strong>Total tax payable</strong></span><span><strong>' + money(r.total) + '</strong></span></div></div></div>';
      }
      function table(name, r) { return '<details class="ab-mt" style="border:1px solid var(--ab-border);border-radius:12px;padding:12px 14px;background:var(--ab-card)"><summary style="cursor:pointer;font-weight:600;font-size:13.5px">' + name + ' slab-wise breakdown</summary><div class="ab-table-wrap" style="margin-top:10px;border:0"><table class="ab-table"><thead><tr><th>Income band</th><th class="ab-right">Rate</th><th class="ab-right">Income in band</th><th class="ab-right">Tax</th></tr></thead><tbody>' + r.rows.map(function (x) { return '<tr><td>' + x.band + '</td><td class="ab-right">' + x.rate + '%</td><td class="ab-right">' + money(x.amount) + '</td><td class="ab-right">' + money(x.tax) + '</td></tr>'; }).join('') + '</tbody></table></div></details>'; }
      $('#txIncomeOut').innerHTML = '<div class="ab-grid-2">' + card('Old', o, oldT, 'amber') + card('New', n, newT, 'indigo') + '</div>' +
        '<div class="ab-verdict ab-mt">' + (better === 'new' ? 'New regime saves ' + money(o.total - n.total) + ' at this income and deduction level.' : 'Old regime saves ' + money(n.total - o.total) + ' — your deductions outweigh the lower new-regime slabs.') + '</div>' + table('Old', o) + table('New', n);
    }

    // ---- Form 16 Helper ----
    var F16 = { gross: 1500000, basic: 600000, hraRec: 240000, rent: 300000, metro: true, c80: 150000, d80: 25000, nps: 50000, home: 0, other: 0 };
    function renderForm16() {
      var b = $('#txBody');
      function f(id, label, val, step) { return '<div class="ab-field"><label for="' + id + '">' + label + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" data-f16="' + id + '" id="' + id + '" type="number" min="0" step="' + (step || 10000) + '" value="' + val + '"></div></div>'; }
      b.innerHTML = '<div class="ab-card"><div class="ab-between"><div><h3 class="ab-card-title">Form 16 &amp; deduction analyser</h3><span class="ab-card-note">Type the figures from Part A and Part B of your Form 16. Nothing is uploaded.</span></div><label class="ab-compare-toggle"><input type="checkbox" id="txMetro" checked> Metro city (50% HRA limit)</label></div>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' + f('f16Gross', 'Gross salary (Part B, 17(1))', F16.gross) + f('f16Basic', 'Basic salary + DA', F16.basic) + f('f16Hra', 'HRA received', F16.hraRec) + f('f16Rent', 'Annual rent paid', F16.rent) +
        f('f16C80', '80C investments (PF, PPF, ELSS, LIC)', F16.c80) + f('f16D80', '80D health insurance', F16.d80) + f('f16Nps', 'NPS 80CCD(1B)', F16.nps) + f('f16Home', 'Home loan interest (24b)', F16.home) + f('f16Other', 'Other income / savings interest', F16.other, 5000) + '</div>' +
        '<div id="txF16Out" style="margin-top:16px"></div></div>' +
        '<p class="ab-disclaimer">Enter figures from your own Form 16 and proofs; this is a calculator, not a parser of PDFs. Deduction caps: 80C ₹1.5L, 80D ₹25k, NPS ₹50k, home-loan interest ₹2L. Verify with your CA or the income-tax portal.</p>';
      updateF16();
    }
    function updateF16() {
      var v = { grossSalary: C.num($('#f16Gross').value), basic: C.num($('#f16Basic').value), hraRec: C.num($('#f16Hra').value), rent: C.num($('#f16Rent').value), metro: $('#txMetro').checked, c80: C.num($('#f16C80').value), d80: C.num($('#f16D80').value), nps: C.num($('#f16Nps').value), home: C.num($('#f16Home').value), otherIncome: C.num($('#f16Other').value) };
      var t = inputsToTaxable(v), o = taxRegime('old', t.oldTaxable), n = taxRegime('new', t.newTaxable);
      var caps = rules.old_regime.deduction_caps, warnings = [];
      if (v.c80 > caps['80C']) warnings.push('80C entered ₹' + v.c80.toLocaleString('en-IN') + ' exceeds the ₹1.5L cap; only ₹1.5L counted.');
      if (v.d80 > caps['80D']) warnings.push('80D entered exceeds the ₹25,000 cap (senior-citizen higher limits not modelled).');
      if (v.nps > caps['80CCD1B']) warnings.push('NPS 80CCD(1B) entered exceeds the ₹50,000 cap.');
      if (v.home > caps.home_loan_interest) warnings.push('Home-loan interest exceeds the ₹2L cap for self-occupied property.');
      $('#txF16Out').innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">HRA exemption (old regime)</div><div class="ab-kpi-v">' + money(t.hraEx) + '</div><div class="ab-kpi-sub">Least of HRA received, rent − 10% basic, 50%/40% basic</div></div>' +
        '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Old regime tax</div><div class="ab-kpi-v">' + money(o.total) + '</div><div class="ab-kpi-sub">Taxable ' + money(t.oldTaxable) + '</div></div>' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">New regime tax</div><div class="ab-kpi-v">' + money(n.total) + '</div><div class="ab-kpi-sub">Taxable ' + money(t.newTaxable) + '</div></div></div>' +
        '<div class="ab-verdict ab-mt">' + (n.total <= o.total ? 'New regime is lower by ' + money(o.total - n.total) + '.' : 'Old regime is lower by ' + money(n.total - o.total) + ' with these deductions.') + '</div>' +
        (warnings.length ? '<div class="ab-alert ab-alert-amber" style="margin-top:10px"><div><strong>Deduction caps applied:</strong><br>' + warnings.map(esc).join('<br>') + '</div></div>' : '');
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
      var titles = { 'income-tax': ['Income Tax', 'Compare the old and new regimes with slab-wise tax, rebate and cess.'], 'form-16-helper': ['Form 16 Helper', 'Enter Form 16 Part A and Part B figures for an interactive deduction and regime analysis.'], 'gst-tools': ['GST Tools', 'Add or remove GST and check the current rate slabs.'], 'salary-gains': ['Salary & Gains', 'HRA, gratuity and capital gains (LTCG/STCG) calculators.'] };
      $('#txTitle').textContent = titles[sub][0]; $('#txSub').textContent = titles[sub][1];
      if (sub === 'gst-tools') withRules(renderGst);
      else if (sub === 'form-16-helper') withRules(renderForm16);
      else if (sub === 'salary-gains') withRules(renderSalary);
      else withRules(renderIncomeTax);
    }

    el.addEventListener('input', function (e) {
      var id = e.target.id;
      if (id.indexOf('txGross') === 0 || id === 'txOther' || id === 'txDed') updateIncomeTax();
      else if (e.target.getAttribute && e.target.getAttribute('data-f16')) updateF16();
      else if (id.indexOf('txGst') === 0) updateGst();
      else if (id.indexOf('txHra') === 0) updSalary();
      else if (id.indexOf('txGrat') === 0) updSalary();
      else if (id.indexOf('txCg') === 0) updSalary();
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'txMetro') updateF16();
      else if (e.target.id === 'txHraMetro' || e.target.id === 'txCgType') updSalary();
      else if (e.target.id === 'txGstRate' || e.target.id === 'txGstMode') updateGst();
    });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'tax') renderSub(e.detail.sub || 'income-tax'); });

    function show(sub) { renderSub(sub || 'income-tax'); }
    root.SHDashboards.tax.show = show;
  }
  root.SHDashboards.tax = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
