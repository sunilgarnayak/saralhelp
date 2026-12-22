/* Project Reports studio — PMEGP / Mudra / MSME DPR estimator + templates & checklists.
   Source: wp/dash-dpr.js. R2: media/site/dash-dpr.vN.js. Draft bankable formats, not an official filing. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var SCHEMES = {
    'pmegp-dpr': { title: 'PMEGP DPR', kicker: 'KVIC / PMEGP margin-money subsidy report', note: 'PMEGP margin money subsidy: 15% urban general, 25% rural general, plus 10% for special category (SC/ST/OBC/women/minority/physically disabled/ex-servicemen/NE/Hill). Promoter contribution 10% (general) / 5% (special). Maximum project cost: ₹50 lakh manufacturing / ₹20 lakh service. Verify current KVIC norms.', tenure: 7, rate: 11 },
    'mudra-dpr': { title: 'Mudra Loan DPR', kicker: 'Shishu · Kishore · Tarun · Tarun Plus business loan report', note: 'Mudra categories: Shishu up to ₹50,000, Kishore ₹50,001–₹5 lakh, Tarun ₹5,00,001–₹10 lakh, Tarun Plus ₹10–20 lakh. Indicative ceiling only; final sanction depends on the lender.', tenure: 5, rate: 11 },
    'msme-others': { title: 'MSME & Others', kicker: 'General MSME · Stand-Up India · CMEGP bankable report', note: 'Stand-Up India term loan ₹10 lakh–₹1 crore for SC/ST/women entrepreneurs. CMEGP and general MSME terms vary by state and lender. Verify eligibility with the bank or state nodal agency.', tenure: 7, rate: 11 },
  };
  var CHECKLISTS = {
    'DPR outline': ['Executive summary and promoter profile', 'Product / service and market demand', 'Project cost and means of finance', 'Projected P&L, balance sheet and cash flow (3–5 years)', 'DSCR, break-even and sensitivity notes', 'Loan request, repayment schedule and security'],
    'CMA data sheet': ['Operating statement (3 years)', 'Balance sheet and fund flow', 'MPBF assessment (Tandon / Nayak)', 'Ratio analysis and DSCR', 'Sensitivity and break-even'],
    'Bank documents': ['PAN, Aadhaar and KYC of promoter(s)', 'Udyam registration / business licences', 'GST registration and returns', 'ITR and financial statements (2–3 years)', 'Bank statements (6–12 months)', 'Quotations for machinery and civil work', 'Proof of promoter contribution', 'Caste / special category certificate if claiming subsidy'],
    'Scheme forms': ['Scheme application (KVIC / Mudra / Stand-Up portal)', 'DPR / project report', 'Promoter contribution proof', 'Quotations and layout plan', 'Statutory approvals / NOCs'],
  };

  function mount(el, ctx) {
    var C = root.SHCore, E = root.SHEmiEngine; var esc = C.esc;
    var active = 'pmegp-dpr';
    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Project Reports</p><h2 class="ab-title" id="prTitle">PMEGP DPR</h2><p class="ab-sub" id="prSub">KVIC / PMEGP margin-money subsidy report.</p></div><span class="ab-badge ab-badge-amber">Draft estimator · verify with bank / KVIC</span></div><div id="prBody"></div>';
    var $ = function (s) { return el.querySelector(s); };
    function money(n) { return isFinite(n) ? '₹' + Math.round(n).toLocaleString('en-IN') : '—'; }

    function renderGenerator(sub) {
      var s = SCHEMES[sub];
      var b = $('#prBody');
      var mudraCats = '<div class="ab-field"><label for="prMudra">Mudra category</label><select class="ab-select" id="prMudra"><option value="shishu">Shishu (up to ₹50,000)</option><option value="kishore" selected>Kishore (₹50,001 – ₹5,00,000)</option><option value="tarun">Tarun (₹5,00,001 – ₹10,00,000)</option><option value="tarunplus">Tarun Plus (₹10,00,000 – ₹20,00,000)</option></select></div>';
      var otherSel = '<div class="ab-field"><label for="prOther">Scheme</label><select class="ab-select" id="prOther"><option value="msme">General MSME term loan</option><option value="standup">Stand-Up India</option><option value="cmegp">CMEGP</option></select></div>';
      b.innerHTML = '<div class="ab-card"><h3 class="ab-card-title">' + esc(s.kicker) + '</h3>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
          '<div class="ab-field"><label for="prName">Promoter name</label><input class="ab-input" id="prName" type="text" value="Applicant name"></div>' +
          '<div class="ab-field"><label for="prUnit">Enterprise / unit name</label><input class="ab-input" id="prUnit" type="text" value="Proposed enterprise"></div>' +
          (sub === 'mudra-dpr' ? mudraCats : sub === 'msme-others' ? otherSel : '<div class="ab-field"><label for="prArea">Location</label><select class="ab-select" id="prArea"><option value="rural">Rural (25% subsidy)</option><option value="urban" selected>Urban (15% subsidy)</option></select></div>') +
          (sub === 'pmegp-dpr' ? '<div class="ab-field"><label for="prCat">Category</label><select class="ab-select" id="prCat"><option value="general" selected>General</option><option value="special">Special category (+10% subsidy)</option></select></div>' : '') +
        '</div>' +
        '<h3 class="ab-card-title" style="margin-top:18px">Project cost &amp; returns</h3>' +
        '<div class="ab-tool-grid" style="margin-top:10px">' +
          '<div class="ab-field"><label for="prFixed">Land, building, plant &amp; machinery, furniture (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prFixed" type="number" min="0" step="10000" value="800000"></div></div>' +
          '<div class="ab-field"><label for="prWc">Working capital margin (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prWc" type="number" min="0" step="10000" value="150000"></div></div>' +
          '<div class="ab-field"><label for="prPre">Preliminary &amp; pre-operative expenses (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prPre" type="number" min="0" step="5000" value="50000"></div></div>' +
          '<div class="ab-field"><label for="prTurn">Projected annual turnover (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prTurn" type="number" min="0" step="50000" value="1400000"></div></div>' +
          '<div class="ab-field"><label for="prOpex">Annual operating cost excl. loan EMI (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="prOpex" type="number" min="0" step="50000" value="1000000"></div></div>' +
          '<div class="ab-field"><label for="prRate">Indicative interest rate (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="prRate" type="number" min="1" max="25" step="0.25" value="' + s.rate + '"><span class="ab-suffix">%</span></div></div>' +
          '<div class="ab-field"><label for="prYrs">Loan tenure (years)</label><div class="ab-input-group"><input class="ab-input" id="prYrs" type="number" min="1" max="15" step="1" value="' + s.tenure + '"><span class="ab-suffix">yrs</span></div></div>' +
        '</div><div id="prOut" style="margin-top:16px"></div></div>' +
        '<p class="ab-disclaimer">' + esc(s.note) + ' This is an indicative draft for discussion with your banker, not an official sanction or filing.</p>';
      update();
      function update() {
        var fixed = Math.max(0, C.num($('#prFixed').value)), wc = Math.max(0, C.num($('#prWc').value)), pre = Math.max(0, C.num($('#prPre').value));
        var total = fixed + wc + pre, turn = Math.max(0, C.num($('#prTurn').value)), opex = Math.max(0, C.num($('#prOpex').value)), rate = C.num($('#prRate').value), yrs = Math.max(1, Math.round(C.num($('#prYrs').value)));
        var promoterPct, subsidy = 0, promoter = 0, schemeLabel = s.title, subsidyLabel = 'Margin money subsidy', capNote = '';
        if (sub === 'pmegp-dpr') {
          var area = $('#prArea').value, cat = $('#prCat').value;
          promoterPct = cat === 'special' ? 5 : 10;
          var subPct = (area === 'rural' ? 25 : 15) + (cat === 'special' ? 10 : 0);
          subsidy = total * subPct / 100; promoter = total * promoterPct / 100;
          subsidyLabel = 'PMEGP margin money subsidy (' + subPct + '%)';
          if (total > 5000000) capNote = 'Project cost exceeds the ₹50 lakh manufacturing ceiling — the DPR needs bank/KVIC review.';
        } else if (sub === 'mudra-dpr') {
          promoterPct = 10; promoter = total * promoterPct / 100;
          var mc = $('#prMudra').value; schemeLabel = 'Mudra ' + ({ shishu: 'Shishu', kishore: 'Kishore', tarun: 'Tarun', tarunplus: 'Tarun Plus' }[mc]);
          var lim = { shishu: [0, 50000], kishore: [50001, 500000], tarun: [500001, 1000000], tarunplus: [1000001, 2000000] }[mc];
          if (total < lim[0] || total > lim[1]) capNote = 'Project cost ' + money(total) + ' is outside the ' + schemeLabel + ' band (' + money(lim[0]) + ' – ' + money(lim[1]) + ').';
        } else {
          promoterPct = 15; promoter = total * promoterPct / 100;
          var sc = $('#prOther') ? $('#prOther').value : 'msme';
          schemeLabel = sc === 'standup' ? 'Stand-Up India' : sc === 'cmegp' ? 'CMEGP' : 'General MSME';
          if (sc === 'standup' && (total < 1000000 || total > 100000000)) capNote = 'Stand-Up India term loan is ₹10 lakh – ₹1 crore.';
        }
        var loan = Math.max(0, total - promoter - subsidy);
        var emi = E.emi(loan, rate, yrs * 12), annualDebt = emi * 12, netSurplus = turn - opex, dscr = annualDebt > 0 ? netSurplus / annualDebt : 0;
        var dscrOk = dscr >= 1.5, dscrClass = dscr >= 1.5 ? 'ab-pos' : dscr >= 1 ? '' : 'ab-neg';
        $('#prOut').innerHTML = '<div class="ab-kpis">' +
          '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">Project cost</div><div class="ab-kpi-v">' + money(total) + '</div><div class="ab-kpi-sub">Fixed + WC margin + pre-operative</div></div>' +
          '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">' + esc(subsidyLabel) + '</div><div class="ab-kpi-v">' + money(subsidy) + '</div><div class="ab-kpi-sub">Promoter contribution ' + promoterPct + '% = ' + money(promoter) + '</div></div>' +
          '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Bank loan required</div><div class="ab-kpi-v">' + money(loan) + '</div><div class="ab-kpi-sub">' + esc(schemeLabel) + ' · ' + yrs + ' yrs @ ' + rate + '%</div></div>' +
          '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Estimated EMI</div><div class="ab-kpi-v">' + money(emi) + '</div><div class="ab-kpi-sub">DSCR ' + (isFinite(dscr) ? dscr.toFixed(2) : '—') + ' · net surplus ' + money(netSurplus) + ' / yr</div></div></div>' +
          (capNote ? '<div class="ab-alert ab-alert-amber" style="margin-top:12px"><span>' + esc(capNote) + '</span></div>' : '') +
          '<div class="ab-verdict ab-mt' + (dscrOk ? '' : ' is-neg') + '">' + (!annualDebt ? 'No loan required at this cost.' : dscr >= 2 ? 'DSCR ' + dscr.toFixed(2) + ': comfortable debt-service cover on these projections.' : dscr >= 1.5 ? 'DSCR ' + dscr.toFixed(2) + ': adequate cover; banks usually prefer 1.5–2.' : dscr >= 1 ? 'DSCR ' + dscr.toFixed(2) + ': tight — the projection only just covers the EMI.' : 'DSCR ' + dscr.toFixed(2) + ': below 1 — projected surplus does not cover the EMI.') + '</div>' +
          '<div class="ab-row" style="margin-top:12px"><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" id="prPdf">Download DPR PDF</button><button class="ab-btn ab-btn-sm" type="button" id="prPrint">Print report</button><span class="ab-small ab-muted">Promoter: ' + esc($('#prName').value) + ' · Unit: ' + esc($('#prUnit').value) + '</span></div>' +
          '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table"><thead><tr><th>Means of finance</th><th class="ab-right">Amount</th></tr></thead><tbody><tr><td>Promoter contribution (' + promoterPct + '%)</td><td class="ab-right">' + money(promoter) + '</td></tr>' + (subsidy ? '<tr><td>' + esc(subsidyLabel) + '</td><td class="ab-right">' + money(subsidy) + '</td></tr>' : '') + '<tr><td>Bank loan</td><td class="ab-right">' + money(loan) + '</td></tr><tr><td><strong>Total</strong></td><td class="ab-right"><strong>' + money(total) + '</strong></td></tr></tbody></table></div>';
      }
      el._prUpdate = update;
    }

    function reportLines() {
      var s = SCHEMES[active] || SCHEMES['pmegp-dpr'];
      var txt = $('#prOut') ? $('#prOut').innerText : '';
      return ['SaralHelp — ' + s.title + ' (draft project report estimate)', 'Promoter: ' + ($('#prName') ? $('#prName').value : ''), 'Unit: ' + ($('#prUnit') ? $('#prUnit').value : ''), 'Scheme: ' + s.kicker, '', txt, '', s.note, 'This is an indicative draft for discussion with your banker, not an official sanction.'];
    }

    function renderTemplates() {
      var b = $('#prBody');
      b.innerHTML = '<div class="ab-grid-2">' + Object.keys(CHECKLISTS).map(function (k) {
        return '<div class="ab-card"><div class="ab-between"><h3 class="ab-card-title">' + esc(k) + '</h3><button class="ab-btn ab-btn-sm" type="button" data-prdl="' + esc(k) + '">Download PDF</button></div><ul style="margin:12px 0 0 18px;padding:0;color:var(--ab-muted);font-size:13.5px;line-height:1.8">' + CHECKLISTS[k].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div><p class="ab-disclaimer">Checklists are general bank-document outlines; the actual format depends on the scheme portal, bank and state nodal agency. No official forms are reproduced here.</p>';
    }

    function downloadTemplate(name) {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      doc.setFontSize(16); doc.text('SaralHelp — ' + name, 40, 50); doc.setFontSize(11);
      var y = 84; CHECKLISTS[name].forEach(function (x, i) { doc.text((i + 1) + '. ' + x, 40, y); y += 20; });
      doc.setFontSize(9); doc.text('General outline only — verify the current format with the scheme portal, bank or nodal agency.', 40, y + 18);
      doc.save(name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pdf');
      C.toast('Downloaded ' + name);
    }
    function downloadDpr() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      var lines = reportLines(); var y = 44;
      lines.forEach(function (ln, i) {
        doc.setFontSize(i === 0 ? 14 : 10);
        var arr = doc.splitTextToSize(String(ln), 515);
        arr.forEach(function (a) { if (y > 800) { doc.addPage(); y = 44; } doc.text(a, 40, y); y += i === 0 ? 22 : 13; });
        y += 2;
      });
      doc.save(active + '-draft.pdf'); C.toast('DPR draft PDF downloaded');
    }

    function renderSub(sub) {
      active = sub;
      var titles = { 'pmegp-dpr': ['PMEGP DPR', 'Generator for KVIC / PMEGP margin-money subsidy project reports.'], 'mudra-dpr': ['Mudra Loan DPR', 'Shishu, Kishore, Tarun and Tarun Plus business loan project reports.'], 'msme-others': ['MSME & Others', 'General MSME, Stand-Up India and CMEGP bankable project reports.'], 'templates-checklists': ['Templates & Checklists', 'Ready-to-download formats and bank document checklists.'] };
      $('#prTitle').textContent = titles[sub][0]; $('#prSub').textContent = titles[sub][1];
      if (sub === 'templates-checklists') renderTemplates(); else renderGenerator(sub);
    }

    el.addEventListener('input', function (e) { if (e.target.id && e.target.id.indexOf('pr') === 0 && el._prUpdate && $('#prOut')) el._prUpdate(); });
    el.addEventListener('change', function (e) { if (e.target.tagName === 'SELECT' && e.target.id && e.target.id.indexOf('pr') === 0 && el._prUpdate && $('#prOut')) el._prUpdate(); });
    el.addEventListener('click', function (e) {
      if (e.target.id === 'prPdf') { downloadDpr(); return; }
      if (e.target.id === 'prPrint') { window.print(); return; }
      var t = e.target.closest && e.target.closest('[data-prdl]'); if (t) { downloadTemplate(t.getAttribute('data-prdl')); return; }
    });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'project-reports') renderSub(e.detail.sub || 'pmegp-dpr'); });

    function show(sub) { renderSub(sub || 'pmegp-dpr'); }
    root.SHDashboards.dpr.show = show;
  }
  root.SHDashboards.dpr = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
