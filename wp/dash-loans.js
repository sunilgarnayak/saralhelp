/* Dashboard 1 - Loans & EMI studio.
   Source: wp/dash-loans.js. Deploy to R2 as media/site/dash-loans.vN.js. Mounted inside .ab on #banking/loans-emi.
   v6: EMI-schedule PDF rebuilt on the shared SHCore PDF chrome (pdfOpen/pdfSection/pdfTable/pdfLine/pdfFoot).
   v7: Quick-pick rail replaced by the SHLoopem physics carousel (wp/loopem-carousel.js, reusable) —
   full-bleed coverflow with clay-style artwork (5 supplied + 1 hand-drawn SVG for Personal Loan),
   same "from" rates (lowest across lenders), tap/pick still runs applyScheme.
   v8: owner polish - Quick-pick heading row removed (section keeps aria-label), Personal Loan now
   uses the owner-supplied suitcase clay image (loan-personal.v1.jpg) instead of the SVG.
   v9: KCC / Crop Loan card added (finance-model v3 supplies the scheme; tractor clay art loan-kcc.v1.jpg).
   v10: KPI row replaced by a bento visualisation grid (dark frame, pastel tiles: EMI, payable, ring
   gauge of interest share, scheme hero with clay art + from-rate, input snapshot, tool chips, statement
   tile); amortisation chart gets gradient fills, donut gets segment spacing/radius. Same ids (lnK*) so
   update() keeps driving the numbers.
   v3: visible FAQ (native <details>) + WebApplication/FAQPage JSON-LD injected once (SEO/GEO); text of the
   schema mirrors the rendered FAQ verbatim so they cannot drift.
   v4: comparator labels which rates came from the auto-verified feed (meta.lender_rates).
   v5: scheme-card "from" rate = lowest rate across all lenders (auto-verified minimums win). */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var MEDIA = 'https://saralhelp.com/media/site/';

  function mount(el, ctx) {
    var C = root.SHCore, E = root.SHEmiEngine, M = root.SHFinanceModel, B = root.BankLogo;
    var banks = ctx.banks, esc = C.esc, inr = C.inr;
    var st = {
      scheme: 'home', amount: 3500000, rate: 8.35, years: 20,
      tool: 'prepay', prepayMode: 'lumpsum', prepayAmt: 300000,
      btOut: 3000000, btRate: 8.0, btYears: 20, btFee: 0.5,
      income: 150000, existingEmi: 25000,
      schedMode: 'yearly', schedPage: 1, bankCat: 'all', bankPage: 1,
    };
    var charts = { donut: null, area: null }, lastSummary = null, lastRows = [];

    function themeColors() {
      var cs = getComputedStyle(el);
      function v(n) { return cs.getPropertyValue(n).trim() || '#4F46E5'; }
      return { text: v('--ab-text'), muted: v('--ab-muted'), grid: v('--ab-border'), indigo: v('--ab-indigo'), teal: v('--ab-teal'), amber: v('--ab-amber'), rose: v('--ab-rose'), card: v('--ab-card') };
    }

    el.innerHTML =
      '<div class="ab-head"><div><p class="ab-kicker">Banking · Loans &amp; EMI</p><h2 class="ab-title">Loan EMI &amp; Prepayment Studio</h2>' +
      '<p class="ab-sub">Model any retail loan on reducing balance, test a prepayment or balance transfer, check your FOIR headroom and compare indicative rates across ' + banks.length + ' lenders.</p></div>' +
      '<span class="ab-badge ab-badge-amber">Indicative rates — verify with lender</span></div>' +

      '<section class="ab-section" aria-label="Quick-pick loan schemes">' +
      '<div id="lnSchemes" style="margin-top:10px"></div></section>' +

      '<section class="ab-section" aria-label="Loan dashboard at a glance">' +
        '<div class="ln-bento" role="group" aria-label="Loan dashboard at a glance">' +
          '<div class="ln-tile ln-t-emi"><span class="ln-k">Monthly EMI</span><span class="ln-v" id="lnKEmi">—</span><span class="ln-sub">Reducing balance · <b id="lnPerLakh">—</b> per lakh</span></div>' +
          '<div class="ln-tile ln-t-total"><span class="ln-k">Total payable</span><span class="ln-v" id="lnKTot">—</span><span class="ln-sub">Principal + interest</span></div>' +
          '<div class="ln-tile ln-t-hero" id="lnBentoHero">' +
            '<div class="ln-hero-head"><span class="ln-hero-name" id="lnBentoName">Home Loan</span><span class="ln-hero-badge" id="lnBentoBadge"></span></div>' +
            '<img class="ln-hero-art" id="lnBentoArt" alt="" decoding="async">' +
            '<div class="ln-hero-rate"><b id="lnBentoRate">—</b> p.a. from</div>' +
            '<p class="ln-hero-note" id="lnBentoNote"></p></div>' +
          '<div class="ln-tile ln-t-gauge"><span class="ln-k">Interest share</span>' +
            '<div class="ln-ring"><svg viewBox="0 0 100 100" role="img" aria-label="Interest as a share of total payable">' +
              '<circle class="ln-ring-track" cx="50" cy="50" r="44"></circle>' +
              '<circle class="ln-ring-fill" id="lnRing" cx="50" cy="50" r="44"></circle>' +
            '</svg><span class="ln-ring-pct" id="lnRingPct">—</span></div>' +
            '<span class="ln-v ln-v-sm" id="lnKInt">—</span><span class="ln-sub">total interest over the tenure</span></div>' +
          '<div class="ln-tile ln-t-snap"><span class="ln-k">Your inputs</span>' +
            '<div class="ln-snap"><span class="ln-chip ln-chip-plain" id="lnSnapAmt">—</span><span class="ln-chip ln-chip-plain" id="lnSnapRate">—</span><span class="ln-chip ln-chip-plain" id="lnSnapYears">—</span></div>' +
            '<span class="ln-sub">Amount · rate · tenure</span></div>' +
          '<div class="ln-tile ln-t-tools"><span class="ln-k">Smart CA / banker tools</span>' +
            '<div class="ln-snap">' +
              '<button class="ln-chip" type="button" data-tool="prepay">Prepayment</button>' +
              '<button class="ln-chip" type="button" data-tool="bt">Balance transfer</button>' +
              '<button class="ln-chip" type="button" data-tool="foir">FOIR gauge</button>' +
            '</div><span class="ln-sub">Opens in the workbench panel</span></div>' +
          '<div class="ln-tile ln-t-note"><span class="ln-note-big">Indicative model — not a live feed.</span><span class="ln-note-sub">' + banks.length + ' lenders compared · verify final terms with your lender before you sign.</span></div>' +
        '</div>' +
      '</section>' +

      '<section class="ab-section ab-loans-grid" aria-label="EMI workbench">' +
        '<div class="ab-stack"><div class="ab-card ab-controls">' +
          '<div class="ab-between"><h3 class="ab-card-title">Loan inputs</h3><span class="ab-badge ab-badge-neutral" id="lnSchemeTag">Home Loan</span></div>' +
          '<div class="ab-sliders">' +
            '<div class="ab-field"><div class="ab-between"><label for="lnAmt">Loan amount (₹)</label></div>' +
              '<div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="lnAmt" type="number" min="50000" max="50000000" step="10000" value="3500000" inputmode="numeric"></div>' +
              '<input class="ab-range" id="lnAmtR" type="range" min="50000" max="20000000" step="25000" value="3500000" aria-label="Loan amount slider"></div>' +
            '<div class="ab-field"><label for="lnRate">Interest rate (% p.a.)</label>' +
              '<div class="ab-input-group"><input class="ab-input" id="lnRate" type="number" min="1" max="30" step="0.05" value="8.35" inputmode="decimal"><span class="ab-suffix">%</span></div>' +
              '<input class="ab-range" id="lnRateR" type="range" min="5" max="20" step="0.05" value="8.35" aria-label="Interest rate slider"></div>' +
            '<div class="ab-field"><label for="lnYears">Tenure (years)</label>' +
              '<div class="ab-input-group"><input class="ab-input" id="lnYears" type="number" min="1" max="30" step="1" value="20" inputmode="numeric"><span class="ab-suffix">yrs</span></div>' +
              '<input class="ab-range" id="lnYearsR" type="range" min="1" max="30" step="1" value="20" aria-label="Tenure slider"></div>' +
          '</div>' +
          '<p class="ab-small ab-muted" id="lnSchemeNote"></p>' +
        '</div>' +
        '<div class="ab-card ab-toolcard"><h3 class="ab-card-title">Smart CA / banker tools</h3>' +
          '<div class="ab-tooltabs" role="tablist" aria-label="Loan tools" style="margin-top:12px">' +
            '<button class="ab-tooltab" type="button" role="tab" data-tool="prepay" aria-selected="true">Prepayment</button>' +
            '<button class="ab-tooltab" type="button" role="tab" data-tool="bt" aria-selected="false">Balance transfer</button>' +
            '<button class="ab-tooltab" type="button" role="tab" data-tool="foir" aria-selected="false">FOIR gauge</button>' +
          '</div><div class="ab-toolpanel" id="lnToolPanel"></div>' +
        '</div></div>' +

        '<div class="ab-telemetry">' +
          '<div class="ab-charts-row">' +
            '<div class="ab-card ab-chart-card"><div class="ab-between"><h3 class="ab-card-title">Principal vs interest</h3></div><div class="ab-chart ab-chart-sm" style="height:172px"><canvas id="lnDonut" aria-label="Donut chart of principal versus interest" role="img"></canvas></div><div class="ab-legend"><span><i style="background:var(--ab-indigo)"></i>Principal</span><span><i style="background:var(--ab-amber)"></i>Interest</span></div></div>' +
            '<div class="ab-card ab-chart-card"><div class="ab-between"><h3 class="ab-card-title">Year-by-year amortization</h3><span class="ab-small ab-muted" id="lnAreaNote"></span></div><div class="ab-chart" style="height:196px"><canvas id="lnArea" aria-label="Stacked chart of yearly principal and interest paid" role="img"></canvas></div><div class="ab-legend"><span><i style="background:var(--ab-indigo)"></i>Principal paid</span><span><i style="background:var(--ab-amber)"></i>Interest paid</span></div></div>' +
          '</div>' +
          '<div class="ab-card"><div class="ab-between"><div><h3 class="ab-card-title">Amortization schedule</h3><span class="ab-card-note" id="lnSchedNote"></span></div><div class="ab-row">' +
            '<div class="ab-tooltabs" role="group" aria-label="Schedule view" style="width:auto"><button class="ab-tooltab" type="button" data-sched="yearly" aria-pressed="true">Yearly</button><button class="ab-tooltab" type="button" data-sched="monthly" aria-pressed="false">Monthly</button></div>' +
            '<button class="ab-btn ab-btn-sm" type="button" id="lnCsv">Export CSV</button><button class="ab-btn ab-btn-sm" type="button" id="lnPdf">PDF</button></div></div>' +
            '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table" id="lnSched"><thead></thead><tbody></tbody></table></div>' +
            '<div class="ab-pager" id="lnSchedPager"></div></div>' +
          '<p class="ab-disclaimer">Indicative model only. Actual EMI, processing fees and eligibility depend on the lender’s reset date, credit assessment and terms.</p>' +
        '</div>' +
      '</section>' +

      '<section class="ab-section" aria-labelledby="lnBankTitle"><div class="ab-between"><div><h3 class="ab-card-title" id="lnBankTitle">Loan rate comparator</h3><span class="ab-card-note">Indicative starting rates by lender category · EMI calculated for your current amount and tenure</span></div><span class="ab-badge ab-badge-neutral" id="lnBankCount"></span></div>' +
        '<div class="ab-pills" id="lnBankPills" style="margin-top:12px"></div>' +
        '<div class="ab-bank-rows" id="lnBankRows" style="margin-top:12px"></div>' +
        '<div class="ab-pager" id="lnBankPager"></div></section>' +

      '<section class="ab-section" aria-labelledby="lnFaqTitle"><div class="ab-card"><h3 class="ab-card-title" id="lnFaqTitle">Loan rules, in plain terms</h3><span class="ab-card-note">Statutory rules these tools model</span><div class="ab-faq" id="lnFaq"></div></div></section>';

    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };

    // Carousel artwork: 6 owner-supplied clay illustrations (compressed on R2).
    var LOAN_ART = {
      home: { img: MEDIA + 'loan-home.v1.jpg', accent: '#4F46E5' },
      personal: { img: MEDIA + 'loan-personal.v1.jpg', accent: '#E11D48' },
      car: { img: MEDIA + 'loan-car.v1.jpg', accent: '#0D9488' },
      kcc: { img: MEDIA + 'loan-kcc.v1.jpg', accent: '#4D7C0F' },
      education: { img: MEDIA + 'loan-education.v1.jpg', accent: '#D97706' },
      gold: { img: MEDIA + 'loan-gold.v1.jpg', accent: '#B45309' },
      msme: { img: MEDIA + 'loan-msme.v1.jpg', accent: '#15803D' }
    };
    var lcApi = null;

    function schemeCards() {
      var items = M.LOAN_SCHEMES.map(function (s) {
        // "from" rate = lowest across all lenders (auto-verified rates win naturally as the minimum)
        var from = Math.min.apply(null, banks.map(function (b) { return M.loanRate(b, s.id); }));
        var a = LOAN_ART[s.id] || {};
        return { id: s.id, name: s.name, badge: s.tag, rate: C.pct(from, 2), note: s.note, pills: [s.ltv, s.years === 1 ? '1 yr' : s.years + ' yrs'], image: a.img, alt: s.name + ' — clay illustration', accent: a.accent, art: a.art };
      });
      if (lcApi) lcApi.destroy();
      lcApi = root.SHLoopem.mount($('#lnSchemes'), {
        items: items, mode: 'coverflow', fullBleed: true, wrap: true,
        auto: true, autoMs: 4200, picked: st.scheme,
        onPick: function (it) { if (it.id !== st.scheme) applyScheme(it.id); },
        ariaLabel: 'Quick-pick loan schemes'
      });
    }

    function setControls() {
      $('#lnAmt').value = st.amount; $('#lnAmtR').value = Math.min(20000000, st.amount);
      $('#lnRate').value = st.rate; $('#lnRateR').value = st.rate; $('#lnYears').value = st.years; $('#lnYearsR').value = st.years;
      fillRange($('#lnAmtR')); fillRange($('#lnRateR')); fillRange($('#lnYearsR'));
      var s = M.scheme(st.scheme);
      $('#lnSchemeTag').textContent = s.name; $('#lnSchemeNote').textContent = s.note;
    }
    function fillRange(r) {
      if (!r) return; var p = ((+r.value - +r.min) / (+r.max - +r.min)) * 100; r.style.setProperty('--ab-fill', C.clamp(p, 0, 100) + '%');
    }

    function chartData(summary) {
      var col = themeColors();
      var labels = summary.yearly.map(function (y) { return 'Y' + y.year; });
      var principalYear = summary.yearly.map(function (y) { return Math.round(y.principal); });
      var interestYear = summary.yearly.map(function (y) { return Math.round(y.interest); });
      return { col: col, labels: labels, principalYear: principalYear, interestYear: interestYear };
    }

    function areaGrad(rgb) {
      return function (context) {
        var c = context.chart.ctx, a = context.chart.chartArea;
        if (!c || !a) return 'rgba(' + rgb + ',.18)';
        var g = c.createLinearGradient(0, a.top, 0, a.bottom);
        g.addColorStop(0, 'rgba(' + rgb + ',.34)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
        return g;
      };
    }

    function initCharts() {
      if (!root.Chart || !lastSummary) return;
      var d = chartData(lastSummary);
      if (charts.donut) charts.donut.destroy();
      var donutEl = document.getElementById('lnDonut');
      if (donutEl) {
        charts.donut = new root.Chart(donutEl, {
          type: 'doughnut',
          data: { labels: ['Principal', 'Interest'], datasets: [{ data: [lastSummary.principal ? st.amount : 0, lastSummary.totalInterest], backgroundColor: [d.col.indigo, d.col.amber], borderWidth: 0, spacing: 2, borderRadius: 8, hoverOffset: 6 }] },
          options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + inr(c.raw); } } } } }
        });
      }
      if (charts.area) charts.area.destroy();
      var areaEl = document.getElementById('lnArea');
      if (areaEl) {
        charts.area = new root.Chart(areaEl, {
          type: 'line',
          data: { labels: d.labels, datasets: [
            { label: 'Principal paid', data: d.principalYear, borderColor: d.col.indigo, backgroundColor: areaGrad('79,70,229'), fill: true, tension: .35, pointRadius: 0, borderWidth: 2.5 },
            { label: 'Interest paid', data: d.interestYear, borderColor: d.col.amber, backgroundColor: areaGrad('217,119,6'), fill: true, tension: .35, pointRadius: 0, borderWidth: 2.5 },
          ] },
          options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + inr(c.raw); } } } }, scales: {
            x: { grid: { display: false }, ticks: { color: d.col.muted, font: { size: 10 }, maxTicksLimit: 10 } },
            y: { stacked: false, grid: { color: d.col.grid }, ticks: { color: d.col.muted, font: { size: 10 }, callback: function (v) { return '₹' + (v >= 100000 ? (v / 100000).toFixed(1) + 'L' : (v / 1000).toFixed(0) + 'k'); } } }
          } }
        });
      }
    }

    function syncChartData(summary) {
      if (!charts.donut || !charts.area) { initCharts(); return; }
      var d = chartData(summary);
      charts.donut.data.datasets[0].data = [st.amount, summary.totalInterest];
      charts.donut.update('none');
      charts.area.data.labels = d.labels; charts.area.data.datasets[0].data = d.principalYear; charts.area.data.datasets[1].data = d.interestYear;
      charts.area.update('none');
    }

    function renderSchedule() {
      var s = lastSummary; if (!s) return;
      var rows = st.schedMode === 'yearly' ? s.yearly : s.rows;
      lastRows = rows;
      var per = 10, pages = Math.max(1, Math.ceil(rows.length / per)); st.schedPage = Math.min(st.schedPage, pages);
      var slice = rows.slice((st.schedPage - 1) * per, st.schedPage * per);
      var thead = st.schedMode === 'yearly'
        ? '<tr><th>Year</th><th class="ab-right">Principal</th><th class="ab-right">Interest</th><th class="ab-right">Total paid</th><th class="ab-right">Closing balance</th></tr>'
        : '<tr><th>Month</th><th class="ab-right">EMI</th><th class="ab-right">Interest</th><th class="ab-right">Principal</th><th class="ab-right">Balance</th></tr>';
      var tbody = slice.map(function (r) {
        if (st.schedMode === 'yearly') return '<tr><td>Year ' + r.year + '</td><td class="ab-right">' + inr(r.principal) + '</td><td class="ab-right">' + inr(r.interest) + '</td><td class="ab-right">' + inr(r.emi) + '</td><td class="ab-right">' + inr(r.closing) + '</td></tr>';
        return '<tr><td>Month ' + r.month + '</td><td class="ab-right">' + inr(r.emi) + '</td><td class="ab-right">' + inr(r.interest) + '</td><td class="ab-right">' + inr(r.principal) + '</td><td class="ab-right">' + inr(r.closing) + '</td></tr>';
      }).join('');
      el.querySelector('#lnSched thead').innerHTML = thead; el.querySelector('#lnSched tbody').innerHTML = tbody;
      $('#lnSchedNote').textContent = (st.schedMode === 'yearly' ? s.yearly.length + ' years' : s.months + ' months') + ' · page ' + st.schedPage + ' of ' + pages;
      var pager = $('#lnSchedPager'); pager.innerHTML = '';
      function btn(label, page, opts) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (opts && opts.cur) b.setAttribute('aria-current', 'page'); if (opts && opts.disabled) b.disabled = true;
        if (page != null) b.addEventListener('click', function () { st.schedPage = page; renderSchedule(); });
        pager.appendChild(b);
      }
      btn('Prev', st.schedPage - 1, { disabled: st.schedPage <= 1 });
      for (var p = 1; p <= pages; p++) { if (p === 1 || p === pages || Math.abs(p - st.schedPage) <= 1) btn(String(p), p, { cur: p === st.schedPage }); else if (p === 2 || p === pages - 1) { var d = document.createElement('span'); d.textContent = '…'; d.className = 'ab-muted'; pager.appendChild(d); } }
      btn('Next', st.schedPage + 1, { disabled: st.schedPage >= pages });
    }

    function renderTool() {
      var p = $('#lnToolPanel');
      if (st.tool === 'prepay') {
        p.innerHTML = '<div class="ab-tool-grid"><div class="ab-field"><label for="lnPreMode">Prepayment type</label><select class="ab-select" id="lnPreMode">' +
          '<option value="lumpsum"' + (st.prepayMode === 'lumpsum' ? ' selected' : '') + '>Lumpsum (after 12 months)</option>' +
          '<option value="extraMonthly"' + (st.prepayMode === 'extraMonthly' ? ' selected' : '') + '>Extra every month</option>' +
          '<option value="extraAnnual"' + (st.prepayMode === 'extraAnnual' ? ' selected' : '') + '>Extra every year</option></select></div>' +
          '<div class="ab-field"><label for="lnPreAmt">Extra payment (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="lnPreAmt" type="number" min="0" step="10000" value="' + st.prepayAmt + '"></div></div></div>' +
          '<div id="lnToolOut"></div>';
        updatePrepay();
      } else if (st.tool === 'bt') {
        p.innerHTML = '<div class="ab-tool-grid">' +
          '<div class="ab-field"><label for="lnBtOut">Outstanding balance (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="lnBtOut" type="number" min="0" step="50000" value="' + st.btOut + '"></div></div>' +
          '<div class="ab-field"><label for="lnBtRate">New rate (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="lnBtRate" type="number" min="1" max="30" step="0.05" value="' + st.btRate + '"><span class="ab-suffix">%</span></div></div>' +
          '<div class="ab-field"><label for="lnBtYears">New tenure (years)</label><div class="ab-input-group"><input class="ab-input" id="lnBtYears" type="number" min="1" max="30" step="1" value="' + st.btYears + '"><span class="ab-suffix">yrs</span></div></div>' +
          '<div class="ab-field"><label for="lnBtFee">Processing fee (%)</label><div class="ab-input-group"><input class="ab-input" id="lnBtFee" type="number" min="0" max="5" step="0.05" value="' + st.btFee + '"><span class="ab-suffix">%</span></div></div></div>' +
          '<div id="lnToolOut"></div>';
        updateBt();
      } else {
        p.innerHTML = '<div class="ab-tool-grid">' +
          '<div class="ab-field"><label for="lnIncome">Monthly net income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="lnIncome" type="number" min="5000" step="5000" value="' + st.income + '"></div></div>' +
          '<div class="ab-field"><label for="lnExisting">Existing monthly EMIs (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="lnExisting" type="number" min="0" step="1000" value="' + st.existingEmi + '"></div></div></div>' +
          '<p class="ab-small ab-muted">RBI-style FOIR check: total EMIs (existing + new) should stay within 50% of net monthly income.</p><div id="lnToolOut"></div>';
        updateFoir();
      }
    }

    function updatePrepay() {
      var out = $('#lnToolOut'); if (!out) return;
      var opts = {};
      if (st.prepayMode === 'lumpsum') { opts.lumpsum = st.prepayAmt; opts.lumpsumMonth = 12; }
      else if (st.prepayMode === 'extraMonthly') opts.extraMonthly = st.prepayAmt;
      else opts.extraAnnual = st.prepayAmt;
      var r = E.prepayment(st.amount, st.rate, st.years * 12, opts);
      var pctW = Math.max(2, Math.round((r.after.totalInterest / Math.max(1, r.baseline.totalInterest)) * 100));
      out.innerHTML = '<div class="ab-beforeafter ab-mt"><div class="ab-ba-row"><span class="ab-small ab-muted">Baseline</span><div class="ab-bar-track"><div class="ab-bar-fill" style="width:100%;background:var(--ab-muted)"></div></div><b>' + inr(r.baseline.totalInterest) + '</b></div>' +
        '<div class="ab-ba-row"><span class="ab-small ab-muted">With extra</span><div class="ab-bar-track"><div class="ab-bar-fill" style="width:' + pctW + '%;background:var(--ab-teal)"></div></div><b>' + inr(r.after.totalInterest) + '</b></div></div>' +
        '<div class="ab-result-rows ab-mt-sm"><div><span>Tenure after prepayment</span><span>' + r.newMonths + ' months (was ' + r.baseline.months + ')</span></div>' +
        '<div><span>Months saved</span><span class="ab-pos">' + r.monthsSaved + ' months</span></div>' +
        '<div><span>Interest saved</span><span class="ab-pos">' + inr(r.interestSaved) + '</span></div></div>' +
        '<div class="ab-verdict ab-mt-sm">' + (r.interestSaved > 0 ? 'Paying ' + inr(st.prepayAmt) + ' extra saves ' + inr(r.interestSaved) + ' in interest.' : 'No saving at these inputs.') + '</div>';
    }
    function updateBt() {
      var out = $('#lnToolOut'); if (!out) return;
      var months = st.years * 12;
      var r = E.balanceTransfer(st.btOut, st.rate, months, st.btRate, st.btYears * 12, st.btFee, 0);
      out.innerHTML = '<div class="ab-result-rows ab-mt"><div><span>Current EMI at ' + C.pct(st.rate) + '</span><span>' + inr(r.currentEmi) + '</span></div>' +
        '<div><span>New EMI at ' + C.pct(st.btRate) + ' (' + st.btYears + ' yrs)</span><span>' + inr(r.newEmi) + '</span></div>' +
        '<div><span>Interest saved</span><span>' + inr(Math.max(0, r.currentInterest - r.newInterest)) + '</span></div>' +
        '<div><span>Processing fee</span><span>' + inr(r.fee) + '</span></div>' +
        '<div><span>Net lifetime savings</span><span class="' + (r.worthwhile ? 'ab-pos' : 'ab-neg') + '">' + inr(r.netSavings) + '</span></div></div>' +
        '<div class="ab-verdict ab-mt-sm' + (r.worthwhile ? '' : ' is-neg') + '">' + (r.worthwhile ? 'Balance transfer is worth it: net savings of ' + inr(r.netSavings) + ' after the processing fee.' : 'Not worthwhile on these numbers — the fee and/or extra tenure outweigh the lower rate.') + '</div>';
    }
    function updateFoir() {
      var out = $('#lnToolOut'); if (!out) return;
      var r = E.foirEligibility(st.income, st.existingEmi, st.rate, st.years * 12, 50);
      var fill = C.clamp((r.usedPct / 50) * 100, 0, 100);
      out.innerHTML = '<div class="ab-gauge-wrap ab-mt"><svg class="ab-gauge-svg" viewBox="0 0 200 116" role="img" aria-label="FOIR gauge: ' + r.usedPct.toFixed(1) + '% of income used against a 50% cap">' +
        '<path class="ab-gauge-track" d="M 16 100 A 84 84 0 0 1 184 100" fill="none" stroke-width="13" pathLength="100" stroke-linecap="round"/>' +
        '<path class="ab-gauge-fill" d="M 16 100 A 84 84 0 0 1 184 100" fill="none" stroke-width="13" pathLength="100" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="' + (100 - fill) + '"/></svg>' +
        '<div style="margin-top:-20px;text-align:center"><div class="ab-gauge-value">' + r.usedPct.toFixed(1) + '%</div><div class="ab-small ab-muted">existing EMIs as % of net income</div></div>' +
        '<div class="ab-result-rows" style="width:100%;margin-top:8px"><div><span>FOIR headroom (to 50%)</span><span>' + (r.eligible ? inr(r.headroomEmi) + ' / month' : 'No headroom') + '</span></div>' +
        '<div><span>Max safe loan at ' + C.pct(st.rate) + ' for ' + st.years + ' yrs</span><span>' + inr(r.maxLoan) + '</span></div></div>' +
        '<div class="ab-verdict" style="width:100%">' + (r.eligible ? 'If lenders cap total EMIs at 50%, you could service a new EMI of up to ' + inr(r.headroomEmi) + '.' : 'Existing EMIs already cross the 50% FOIR mark — reduce obligations or add a co-applicant.') + '</div></div>';
    }

    function renderBanks() {
      var list = banks.map(function (b) { return { bank: b, rate: M.loanRate(b, st.scheme) }; });
      if (st.bankCat !== 'all') list = list.filter(function (x) { return x.bank.category === st.bankCat; });
      list.sort(function (a, b) { return a.rate - b.rate || a.bank.name.localeCompare(b.bank.name); });
      var per = 10, pages = Math.max(1, Math.ceil(list.length / per)); st.bankPage = Math.min(st.bankPage, pages);
      var slice = list.slice((st.bankPage - 1) * per, st.bankPage * per);
      var months = st.years * 12;
      $('#lnBankRows').innerHTML = slice.map(function (x) {
        var emi = E.emi(st.amount, x.rate, months);
        var logo = B ? B.html({ domain: x.bank.logo_domain || x.bank.domain, name: x.bank.name, color: x.bank.brand_color, size: 32 }) : '';
        var vo = M.verifiedOn(x.bank);
        var tag = vo ? ' · <em style="font-style:normal;color:var(--ab-teal)">auto-verified ' + esc(vo) + '</em>' : '';
        return '<div class="ab-bank-row"><span class="ab-row" style="gap:0">' + logo + '</span><div class="ab-bank-name"><strong>' + esc(x.bank.name) + '</strong><span>' + esc(M.CAT_SHORT[x.bank.category] || x.bank.category) + ' · ' + C.pct(x.rate, 2) + ' p.a. · EMI ' + inr(emi) + ' for ' + inr(st.amount) + tag + '</span></div><button class="ab-btn ab-btn-sm" type="button" data-use-rate="' + x.rate + '">Load rate</button></div>';
      }).join('');
      $('#lnBankCount').textContent = list.length + ' lenders · sorted by rate';
      var pager = $('#lnBankPager'); pager.innerHTML = '';
      function btn(label, page, cur, dis) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cur) b.setAttribute('aria-current', 'page'); b.disabled = !!dis; if (!dis && page !== st.bankPage) b.addEventListener('click', function () { st.bankPage = page; renderBanks(); }); pager.appendChild(b); }
      btn('Prev', st.bankPage - 1, false, st.bankPage <= 1);
      for (var p = 1; p <= pages; p++) { if (p === 1 || p === pages || Math.abs(p - st.bankPage) <= 1) btn(String(p), p, p === st.bankPage, false); else if (p === 2 || p === pages - 1) { var sp = document.createElement('span'); sp.className = 'ab-muted'; sp.textContent = '…'; pager.appendChild(sp); } }
      btn('Next', st.bankPage + 1, false, st.bankPage >= pages);
      if (B) B.hydrate(el);
    }

    function renderPills() {
      var cats = [['all', 'All', banks.length], ['psb', 'PSU', 0], ['private', 'Private', 0], ['sfb', 'SFB', 0], ['rrb', 'RRB', 0], ['nbfc', 'NBFC', 0]];
      banks.forEach(function (b) { var c = cats.filter(function (x) { return x[0] === b.category; })[0]; if (c) c[2]++; });
      $('#lnBankPills').innerHTML = cats.map(function (c) { return '<button class="ab-pill" type="button" data-bcat="' + c[0] + '" aria-pressed="' + (st.bankCat === c[0]) + '">' + c[1] + ' · ' + c[2] + '</button>'; }).join('');
    }

    function updateBento(summary) {
      var s = M.scheme(st.scheme), a = LOAN_ART[st.scheme] || {};
      var art = $('#lnBentoArt'), src = a.img || '';
      if (src && art.getAttribute('src') !== src) { art.src = src; art.alt = s.name + ' — clay illustration'; }
      $('#lnBentoName').textContent = s.name;
      $('#lnBentoBadge').textContent = s.tag;
      $('#lnBentoRate').textContent = C.pct(Math.min.apply(null, banks.map(function (b) { return M.loanRate(b, s.id); })), 2);
      $('#lnBentoNote').textContent = s.note;
      var hero = $('#lnBentoHero');
      if (hero) hero.style.setProperty('--ln-accent', a.accent || '#4F46E5');
      var ring = $('#lnRing');
      if (ring) {
        var c2p = 2 * Math.PI * 44, share = summary.totalPayment ? summary.totalInterest / summary.totalPayment : 0;
        ring.style.strokeDasharray = c2p.toFixed(2);
        ring.style.strokeDashoffset = (c2p * (1 - Math.min(1, Math.max(0, share)))).toFixed(1);
        ring.style.stroke = a.accent || '#4F46E5';
        var pctEl = $('#lnRingPct');
        if (pctEl) pctEl.textContent = (share * 100).toFixed(1) + '%';
      }
      $('#lnPerLakh').textContent = inr(summary.emi / Math.max(1000, st.amount / 100000));
      $('#lnSnapAmt').textContent = inr(st.amount);
      $('#lnSnapRate').textContent = C.pct(st.rate, 2);
      $('#lnSnapYears').textContent = st.years === 1 ? '1 yr' : st.years + ' yrs';
    }

    function update() {
      var summary = E.summary(st.amount, st.rate, st.years * 12);
      lastSummary = summary;
      C.animateNumber($('#lnKEmi'), summary.emi, function (v) { return inr(v); });
      C.animateNumber($('#lnKInt'), summary.totalInterest, function (v) { return inr(v); });
      C.animateNumber($('#lnKTot'), summary.totalPayment, function (v) { return inr(v); });
      updateBento(summary);
      $('#lnAreaNote').textContent = st.years + ' years · ' + summary.months + ' EMIs';
      syncChartData(summary);
      renderSchedule();
      if (st.tool === 'prepay') updatePrepay(); else if (st.tool === 'bt') updateBt(); else updateFoir();
      renderBanks();
      schemeCards();
      if (B) B.hydrate(el);
    }

    function applyScheme(id) {
      var s = M.scheme(id); st.scheme = s.id; st.amount = s.amount; st.rate = s.defaultRate || s.rate; st.years = s.years;
      st.btOut = Math.round(st.amount * 0.85 / 10000) * 10000 || st.amount; st.btYears = s.years;
      setControls(); update(); C.toast(s.name + ' loaded');
    }

    // Statutory/factual FAQ - visible Q&A and the FAQPage schema below must stay verbatim-identical.
    var FAQ_QA = [
      { q: 'How is the EMI on a reducing-balance loan calculated?',
        a: 'EMI = P × r × (1 + r)^n / ((1 + r)^n − 1), where P is the principal, r is the annual rate ÷ 12 ÷ 100 and n is the tenure in months. Interest is charged each month on the outstanding balance, so early EMIs are mostly interest; the calculator above applies exactly this formula.' },
      { q: 'How often do floating-rate loan interest rates reset?',
        a: 'Floating-rate loans linked to an external benchmark (repo-linked EBLR) must reset at least once every three months under RBI guidelines; MCLR-linked loans reset on the annual reset date stated in the sanction letter.' },
      { q: 'Do banks charge a foreclosure or prepayment penalty?',
        a: 'RBI rules bar banks from levying prepayment or foreclosure charges on floating-rate loans taken by individual borrowers for purposes other than business. Fixed-rate loans can carry such charges as per the lender’s sanction terms, so check your document.' },
      { q: 'Should a prepayment reduce the tenure or the EMI?',
        a: 'A prepayment reduces the outstanding principal. Keeping the EMI unchanged and shortening the tenure saves the most total interest because the principal is retired faster; reducing the EMI eases monthly cash flow but saves less. The prepayment tool above shows both side by side.' },
      { q: 'What is FOIR and how much loan can I get?',
        a: 'FOIR (Fixed Obligation to Income Ratio) is total monthly obligations — all existing EMIs plus the proposed EMI — divided by net monthly income. Most Indian lenders keep total obligations at about 50% of net income; the FOIR gauge above reverse-solves the maximum eligible loan at your chosen rate and tenure.' }
    ];
    function renderFaq() {
      var host = $('#lnFaq'); if (!host) return;
      host.innerHTML = FAQ_QA.map(function (x) {
        return '<details class="ab-faq-item"><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>';
      }).join('');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-loans-faq-css')) return;
      var st = document.createElement('style'); st.id = 'sh-loans-faq-css';
      st.textContent = '#bankingDash .ab-faq{display:grid;margin-top:8px}' +
        '#bankingDash .ab-faq-item{border-bottom:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item:first-child{border-top:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item summary{cursor:pointer;padding:12px 4px;padding-right:28px;font-weight:600;color:var(--ab-text);list-style:none;position:relative;font-size:14px}' +
        '#bankingDash .ab-faq-item summary::-webkit-details-marker{display:none}' +
        '#bankingDash .ab-faq-item summary::after{content:"+";position:absolute;right:4px;top:50%;transform:translateY(-50%);color:var(--ab-muted);font-weight:600}' +
        '#bankingDash .ab-faq-item[open] summary::after{content:"−"}' +
        '#bankingDash .ab-faq-item p{margin:0 0 12px;padding:0 4px;color:var(--ab-muted);font-size:13px;line-height:1.6}';
      document.head.appendChild(st);
    }
    function injectBentoCss() {
      if (document.getElementById('sh-loans-bento-css')) return;
      var b = document.createElement('style'); b.id = 'sh-loans-bento-css';
      b.textContent = '#bankingDash .ln-bento{display:grid;gap:12px;grid-template-columns:repeat(4,1fr);grid-template-areas:"emi total hero hero" "gauge snap hero hero" "tools tools note note";background:#0F172A;padding:14px;border-radius:26px}' +
        '#bankingDash .ln-tile{border-radius:20px;padding:18px 20px;display:flex;flex-direction:column;gap:5px;min-width:0}' +
        '#bankingDash .ln-k{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#64748B}' +
        '#bankingDash .ln-v{font-size:26px;font-weight:800;letter-spacing:-.02em;color:#0F172A;font-variant-numeric:tabular-nums;white-space:nowrap}' +
        '#bankingDash .ln-v-sm{font-size:20px}' +
        '#bankingDash .ln-sub{font-size:12px;line-height:1.5;color:#475569}' +
        '#bankingDash .ln-sub b{color:#0F172A}' +
        '#bankingDash .ln-t-emi{grid-area:emi;background:#fff;border:1px solid rgba(15,23,42,.06)}' +
        '#bankingDash .ln-t-total{grid-area:total;background:#fff;border:1px solid rgba(15,23,42,.06)}' +
        '#bankingDash .ln-t-gauge{grid-area:gauge;background:#fff;border:1px solid rgba(15,23,42,.06)}' +
        '#bankingDash .ln-t-snap{grid-area:snap;background:#fff;border:1px solid rgba(15,23,42,.06)}' +
        '#bankingDash .ln-t-tools{grid-area:tools;background:#fff;border:1px solid rgba(15,23,42,.06)}' +
        '#bankingDash .ln-t-hero{grid-area:hero;background:#F8FAFC;background:color-mix(in srgb,var(--ln-accent,#4F46E5) 10%,#fff);border:1px solid rgba(15,23,42,.06);border-radius:24px;padding:18px 22px}' +
        '#bankingDash .ln-hero-head{display:flex;align-items:center;justify-content:space-between;gap:10px}' +
        '#bankingDash .ln-hero-name{font-size:20px;font-weight:800;letter-spacing:-.01em;color:#0F172A}' +
        '#bankingDash .ln-hero-badge{font-size:10.5px;font-weight:600;padding:4px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--ln-accent,#4F46E5) 40%,#fff);background:color-mix(in srgb,var(--ln-accent,#4F46E5) 10%,#fff);color:color-mix(in srgb,var(--ln-accent,#4F46E5) 78%,#000)}' +
        '#bankingDash .ln-hero-art{width:100%;flex:1;min-height:0;object-fit:contain;max-height:290px;margin:6px 0;mix-blend-mode:multiply}' +
        '#bankingDash .ln-hero-rate{font-size:13px;color:#475569}' +
        '#bankingDash .ln-hero-rate b{font-size:24px;font-weight:800;letter-spacing:-.02em;color:color-mix(in srgb,var(--ln-accent,#4F46E5) 88%,#000);font-variant-numeric:tabular-nums}' +
        '#bankingDash .ln-hero-note{margin:0;font-size:12px;line-height:1.5;color:#475569}' +
        '#bankingDash .ln-ring{position:relative;width:132px;height:132px;margin:4px auto}' +
        '#bankingDash .ln-ring svg{width:100%;height:100%;transform:rotate(-90deg)}' +
        '#bankingDash .ln-ring circle{fill:none;stroke-width:9}' +
        '#bankingDash .ln-ring-track{stroke:rgba(15,23,42,.08)}' +
        '#bankingDash .ln-ring-fill{stroke-linecap:round;stroke-dasharray:276.46;transition:stroke-dashoffset .5s ease}' +
        '#bankingDash .ln-ring-pct{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:23px;font-weight:800;color:#0F172A;font-variant-numeric:tabular-nums}' +
        '#bankingDash .ln-snap{display:flex;flex-wrap:wrap;gap:8px}' +
        '#bankingDash .ln-chip,#bankingDash .ln-chip-plain{font-size:12.5px;font-weight:600;color:#0F172A;padding:7px 12px;border-radius:999px;border:1px solid rgba(15,23,42,.12);background:#fff;font-variant-numeric:tabular-nums}' +
        '#bankingDash button.ln-chip{cursor:pointer;font-family:inherit;transition:background-color 140ms ease,border-color 140ms ease,transform 100ms ease}' +
        '#bankingDash button.ln-chip:hover{background:#F1F5F9;border-color:rgba(15,23,42,.2)}' +
        '#bankingDash button.ln-chip:active{transform:scale(.96)}' +
        '#bankingDash button.ln-chip:focus-visible{outline:2px solid var(--ab-indigo,#4F46E5);outline-offset:2px}' +
        '#bankingDash button.ln-chip[aria-selected=true]{background:var(--ab-indigo,#4F46E5);border-color:var(--ab-indigo,#4F46E5);color:#fff}' +
        '#bankingDash .ln-t-note{grid-area:note;background:#0F172A;border-radius:24px;justify-content:center;gap:8px}' +
        '#bankingDash .ln-note-big{font-size:21px;font-weight:800;letter-spacing:-.01em;color:#fff;line-height:1.25}' +
        '#bankingDash .ln-note-sub{font-size:12.5px;line-height:1.5;color:#94A3B8}' +
        '@media (max-width:1024px){#bankingDash .ln-bento{grid-template-columns:repeat(2,1fr);grid-template-areas:"hero hero" "emi total" "gauge snap" "tools tools" "note note"}#bankingDash .ln-hero-art{max-height:220px}}' +
        '@media (max-width:640px){#bankingDash .ln-bento{grid-template-columns:1fr;grid-template-areas:"hero" "emi" "gauge" "total" "snap" "tools" "note";padding:12px}}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash .ln-ring-fill,#bankingDash button.ln-chip{transition:none}}';
      document.head.appendChild(b);
    }

    function injectSchema() {
      if (document.getElementById('sh-loans-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Loan EMI & Prepayment Studio — SaralHelp', url: 'https://saralhelp.com/finance/#banking/loans',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Reducing-balance loan EMI calculator with prepayment, balance-transfer and FOIR eligibility tools plus an indicative rate comparator for ' + banks.length + ' Indian banks and NBFCs.' },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) {
            return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } };
          }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-loans-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }

    // wiring
    el.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : null;
      var schemeBtn = e.target.closest && e.target.closest('[data-scheme]'); if (schemeBtn) { applyScheme(schemeBtn.getAttribute('data-scheme')); return; }
      var toolBtn = e.target.closest && e.target.closest('[data-tool]'); if (toolBtn) { st.tool = toolBtn.getAttribute('data-tool'); $$('[data-tool]').forEach(function (b) { b.setAttribute('aria-selected', b === toolBtn ? 'true' : 'false'); }); renderTool(); return; }
      var schedBtn = e.target.closest && e.target.closest('[data-sched]'); if (schedBtn) { st.schedMode = schedBtn.getAttribute('data-sched'); st.schedPage = 1; $$('[data-sched]').forEach(function (b) { b.setAttribute('aria-pressed', b === schedBtn ? 'true' : 'false'); }); renderSchedule(); return; }
      var useRate = e.target.closest && e.target.closest('[data-use-rate]'); if (useRate) { st.rate = parseFloat(useRate.getAttribute('data-use-rate')); setControls(); update(); C.toast('Rate ' + C.pct(st.rate) + ' loaded into calculator'); return; }
      var pill = e.target.closest && e.target.closest('[data-bcat]'); if (pill) { st.bankCat = pill.getAttribute('data-bcat'); st.bankPage = 1; renderPills(); renderBanks(); return; }
    });

    el.addEventListener('input', function (e) {
      var id = e.target.id;
      if (id === 'lnAmt' || id === 'lnAmtR') { st.amount = C.clamp(C.num(e.target.value, st.amount), 50000, 50000000); if (id === 'lnAmtR') $('#lnAmt').value = st.amount; fillRange($('#lnAmtR')); update(); }
      else if (id === 'lnRate' || id === 'lnRateR') { st.rate = C.clamp(C.num(e.target.value, st.rate), 1, 30); if (id === 'lnRateR') $('#lnRate').value = st.rate; fillRange($('#lnRateR')); update(); }
      else if (id === 'lnYears' || id === 'lnYearsR') { st.years = C.clamp(Math.round(C.num(e.target.value, st.years)), 1, 30); if (id === 'lnYearsR') $('#lnYears').value = st.years; fillRange($('#lnYearsR')); update(); }
      else if (id === 'lnPreMode') { st.prepayMode = e.target.value; updatePrepay(); }
      else if (id === 'lnPreAmt') { st.prepayAmt = Math.max(0, C.num(e.target.value, 0)); updatePrepay(); }
      else if (id === 'lnBtOut') { st.btOut = Math.max(0, C.num(e.target.value, 0)); updateBt(); }
      else if (id === 'lnBtRate') { st.btRate = C.clamp(C.num(e.target.value, 8), 1, 30); updateBt(); }
      else if (id === 'lnBtYears') { st.btYears = C.clamp(Math.round(C.num(e.target.value, 15)), 1, 30); updateBt(); }
      else if (id === 'lnBtFee') { st.btFee = C.clamp(C.num(e.target.value, 0), 0, 5); updateBt(); }
      else if (id === 'lnIncome') { st.income = Math.max(0, C.num(e.target.value, 0)); updateFoir(); }
      else if (id === 'lnExisting') { st.existingEmi = Math.max(0, C.num(e.target.value, 0)); updateFoir(); }
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'lnPreMode') { st.prepayMode = e.target.value; updatePrepay(); }
    });

    el.addEventListener('click', function (e) {
      if (e.target.id === 'lnCsv') {
        var rows = lastRows || [];
        var head = st.schedMode === 'yearly' ? ['Year', 'Principal', 'Interest', 'Total paid', 'Closing balance'] : ['Month', 'EMI', 'Interest', 'Principal', 'Balance'];
        var lines = [head.join(',')];
        rows.forEach(function (r) {
          lines.push(st.schedMode === 'yearly' ? [r.year, r.principal.toFixed(2), r.interest.toFixed(2), r.emi.toFixed(2), r.closing.toFixed(2)].join(',') : [r.month, r.emi.toFixed(2), r.interest.toFixed(2), r.principal.toFixed(2), r.closing.toFixed(2)].join(','));
        });
        C.download('emi-schedule-' + st.scheme + '.csv', 'text/csv;charset=utf-8', lines.join('\n'));
        C.toast('CSV downloaded');
      } else if (e.target.id === 'lnPdf') {
        var perYear = st.schedMode === 'yearly';
        var rowsP = (perYear ? lastSummary.yearly : lastSummary.rows).slice(0, 60);
        var t = C.pdfOpen('Loan EMI Schedule — ' + st.scheme, 'Loan ' + inr(st.amount) + ' · Rate ' + C.pct(st.rate) + ' p.a. · Tenure ' + st.years + ' years. Monthly EMI ' + inr(lastSummary.emi) + ' · total interest ' + inr(lastSummary.totalInterest) + ' · total payable ' + inr(lastSummary.totalPayment) + '. Indicative model only — verify final terms with your lender.');
        if (!t) { C.toast('PDF library unavailable — use Export CSV'); return; }
        C.pdfSection(t, perYear ? 'Yearly schedule (first ' + rowsP.length + ')' : 'Monthly schedule (first ' + rowsP.length + ')');
        C.pdfTable(t,
          perYear
            ? [{ x: 40, w: 60, label: 'Year' }, { x: 100, w: 105, label: 'Principal', align: 'right' }, { x: 205, w: 105, label: 'Interest', align: 'right' }, { x: 310, w: 105, label: 'Total paid', align: 'right' }, { x: 415, w: 140, label: 'Closing balance', align: 'right' }]
            : [{ x: 40, w: 60, label: 'Month' }, { x: 100, w: 105, label: 'EMI', align: 'right' }, { x: 205, w: 105, label: 'Interest', align: 'right' }, { x: 310, w: 105, label: 'Principal', align: 'right' }, { x: 415, w: 140, label: 'Balance', align: 'right' }],
          rowsP.map(function (r) {
            return perYear
              ? [String(r.year), inr(r.principal), inr(r.interest), inr(r.emi), inr(r.closing)]
              : [String(r.month), inr(r.emi), inr(r.interest), inr(r.principal), inr(r.closing)];
          }));
        C.pdfFoot(t);
        t.doc.save('emi-schedule-' + st.scheme + '.pdf');
        C.toast('PDF downloaded');
      }
    });

    C.initCarousels(el);
    C.onThemeChange(function () { initCharts(); });
    renderPills(); setControls(); schemeCards(); renderTool();
    renderFaq(); injectFaqCss(); injectBentoCss(); injectSchema();
    initCharts();
    update();
  }

  root.SHDashboards.loans = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
