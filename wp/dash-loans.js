/* Dashboard 1 - Loans & EMI studio.
   Source: wp/dash-loans.js. Deploy to R2 as media/site/dash-loans.vN.js. Mounted inside .ab on #banking/loans-emi.
   v35: rate sync — input rate initialises from the model's scheme rate (auto-verified) instead of
   the hardcoded 8.35, and the hero rate shows the live working rate (st.rate) with caption
   'current model rate' (was the static lowest-lender from-rate) — input slider, hero and comparator
   now agree and the hero follows rate edits.
   v34: bugfix — picking a scheme (carousel card) now re-renders the Loan rate comparator
   (applyScheme calls renderBanks + resets bankPage) so its rates/EMIs match the picked scheme.
   v33: FAQ ported to the Bank Directory's glass FAQ shell (sidebar category tabs + search + animated
   accordion, dfq-* classes with ln-namespaced ids so both dashboards can mount on page 17); FAQ_QA
   text + FAQPage JSON-LD untouched — categories and search are presentation only.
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
   v13: owner redesign - the whole workbench (loan inputs, CA tools, both charts, amortization schedule,
   statement) merges INTO the bento as one full-bleed horizontal strip (dark frame spans the viewport,
   tiles capped ~1240px); "Your inputs" chips and the tool chips tile dropped (real sliders + tabs live
   in the grid now); tile labels are h3.ln-k to keep the heading outline. All element ids unchanged.
   v14: owner premium pass - donut tile and Total-payable tile removed (redundant with the ring gauge),
   10 tiles -> 8; stacked year-by-year chart replaced by one animated "balance over time" line;
   segmented dark pill tabs for the tools, denser schedule rows, tighter paddings/gaps, shorter copy
   (scheme-note paragraph dropped - hero note is the single home for it). Element ids unchanged.
   v16: KCC modelled as what it is - a cash-credit limit, not an EMI loan. update() builds a CC
   summary for kcc (interest = drawn amount x rate for the crop year; one renewal row: principal +
   interest paid in full, closing 0) instead of calling the EMI engine; EMI tile label flips to
   "Interest per year"; monthly schedule tab + EMI tools disabled with an explanatory line (early
   repayment before the due date may earn an interest subvention); PDF intro gets a KCC-correct line.
   v18: owner polish - --ln-accent moved to the whole bento container so the accent (picked loan's
   card colour) drives: label bullets, balance-chart line/gradient/legend dot, active tool pill (was
   static dark), on top of ring/hero already wired. Tile labels restyled (12.5px/700 dark, accent
   square bullet - replaces the pale tiny caps). Hero art max-height 300->430 so the tile fills;
   prepay comparison bars rounded; pager spacing tightened.
   v20: owner polish - per-tile subtle tints (accent-derived color-mix at 3-14% so tiles stay light,
   differ from each other and re-theme with the picked loan; inputs neutral slate) and a hover lift
   (translateY -3px + soft shadow + accent border tint, 250ms; disabled under reduced motion).
   v21: owner pass - dark frame background becomes an apple-aurora gradient (teal/green/violet/pink
   radial blobs over deep navy, replaces flat #0F172A); the dark statement tile (.ln-t-note) is
   removed entirely (7 tiles) - its disclaimer lives on the header badge + hero note + PDF footer.
   v22: 21st.dev Stats&KPIs pass - Umami/Baserow mini-KPI cards (bigger 30px tabular values, accent
   chip captions: 'per lakh', 'of total payable'), Plausible right-aligned tabular schedule numerics,
   Origin accent top-hairline glow on tiles, Kinsta ring micro-caption, Stripe-style hero rate with
   caps caption, Scalenut-style bold result rows in the tools panel.
   v23: owner follow-up ("use those elements properly") - full KPI-card anatomy: accent icon badges
   (27px tinted rounded squares, inline SVG icons: banknote/pie/line-chart/sliders/table/wand) on
   every tile label replacing the square bullet; ring gauge stroke becomes an accent->soft gradient
   (linearGradient stops re-themed per scheme); schedule zebra rows + hover tint; prepay comparison
   bars themed (baseline slate, with-extra accent).
   v25: owner pass - icon badges removed from tile labels (plain bold caps labels); everything else
   from v24 (gradient ring, chips, zebra rows, themed bars) stays.
   v26: owner pass - the studio header removed entirely (kicker, 'Loan EMI & Prepayment Studio'
   title, sub line, indicative-rates badge) - the carousel is the section's entry point; disclaimer
   remains on the comparator card note + hero note + PDF footer.
   v27: bento entrance animation (dribbble bento-card style) - tiles start hidden (opacity 0, rise
   26px + scale .97) while .ln-anim is on the grid, then IntersectionObserver fires once the strip
   is ~12% visible and tiles rise in sequence (70ms stagger, 550ms ease-out-quart); cleanup removes
   .ln-anim afterwards so hover lift returns to 250ms; no-JS and reduced-motion users skip it.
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
    // start from the model's scheme rate (auto-verified when available) so input and hero always agree
    st.rate = M.scheme(st.scheme).rate;
    var charts = { area: null }, lastSummary = null, lastRows = [];

    function themeColors() {
      var cs = getComputedStyle(el);
      function v(n) { return cs.getPropertyValue(n).trim() || '#4F46E5'; }
      return { text: v('--ab-text'), muted: v('--ab-muted'), grid: v('--ab-border'), indigo: v('--ab-indigo'), teal: v('--ab-teal'), amber: v('--ab-amber'), rose: v('--ab-rose'), card: v('--ab-card') };
    }

    el.innerHTML =
      '<section class="ab-section" aria-label="Quick-pick loan schemes">' +
      '<div id="lnSchemes" style="margin-top:10px"></div></section>' +

      '<section class="ab-section" aria-label="Loan dashboard at a glance">' +
        '<div class="ln-bento" role="group" aria-label="Loan dashboard at a glance">' +
          '<div class="ln-tile ln-t-emi"><h3 class="ln-k"><span id="lnKEmiLabel">Monthly EMI</span></h3><span class="ln-v" id="lnKEmi">—</span><span class="ln-chip"><b id="lnPerLakh">—</b>&nbsp;per lakh</span></div>' +
          '<div class="ln-tile ln-t-gauge"><h3 class="ln-k">Interest share</h3>' +
            '<div class="ln-ring"><svg viewBox="0 0 100 100" role="img" aria-label="Interest as a share of total payable">' +
              '<defs><linearGradient id="lnRingGrad" x1="0" y1="0" x2="1" y2="1"><stop id="lnGs1" offset="0"/><stop id="lnGs2" offset="1" stop-opacity=".35"/></linearGradient></defs>' +
              '<circle class="ln-ring-track" cx="50" cy="50" r="44"></circle>' +
              '<circle class="ln-ring-fill" id="lnRing" cx="50" cy="50" r="44" stroke="url(#lnRingGrad)"></circle>' +
            '</svg><span class="ln-ring-pct"><b id="lnRingPct">—</b><i>interest</i></span></div>' +
            '<span class="ln-v ln-v-sm" id="lnKInt">—</span><span class="ln-chip">of total payable</span></div>' +
          '<div class="ln-tile ln-t-hero" id="lnBentoHero">' +
            '<div class="ln-hero-head"><span class="ln-hero-name" id="lnBentoName">Home Loan</span><span class="ln-hero-badge" id="lnBentoBadge"></span></div>' +
            '<img class="ln-hero-art" id="lnBentoArt" alt="" decoding="async">' +
            '<div class="ln-hero-rate"><b id="lnBentoRate">—</b><span class="ln-hero-rate-cap">p.a. · current model rate</span></div>' +
            '<p class="ln-hero-note" id="lnBentoNote"></p></div>' +
          '<div class="ln-tile ln-t-inputs"><div class="ln-tile-head"><h3 class="ln-k">Loan inputs</h3><span class="ab-badge ab-badge-neutral" id="lnSchemeTag">Home Loan</span></div>' +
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
            '</div></div>' +
          '<div class="ln-tile ln-t-chart"><h3 class="ln-k">Balance over time</h3><div class="ab-chart" style="height:150px"><canvas id="lnArea" aria-label="Line chart of outstanding loan balance by year" role="img"></canvas></div><div class="ab-legend"><span><i style="background:var(--ln-accent,#4F46E5)"></i>Outstanding balance</span></div></div>' +
          '<div class="ln-tile ln-t-sched"><div class="ln-sched-head">' +
              '<div><h3 class="ln-k">Amortization schedule</h3><span class="ab-small ab-muted" id="lnSchedNote"></span></div>' +
              '<div class="ab-row"><div class="ab-tooltabs" role="group" aria-label="Schedule view" style="width:auto"><button class="ab-tooltab" type="button" data-sched="yearly" aria-pressed="true">Yearly</button><button class="ab-tooltab" type="button" data-sched="monthly" aria-pressed="false">Monthly</button></div>' +
              '<button class="ab-btn ab-btn-sm" type="button" id="lnCsv">Export CSV</button><button class="ab-btn ab-btn-sm" type="button" id="lnPdf">PDF</button></div>' +
            '</div>' +
            '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table" id="lnSched"><thead></thead><tbody></tbody></table></div>' +
            '<div class="ab-pager" id="lnSchedPager"></div></div>' +
          '<div class="ln-tile ln-t-tools"><h3 class="ln-k">Smart tools</h3>' +
            '<div class="ab-tooltabs" role="tablist" aria-label="Loan tools">' +
              '<button class="ab-tooltab" type="button" role="tab" data-tool="prepay" aria-selected="true">Prepay</button>' +
              '<button class="ab-tooltab" type="button" role="tab" data-tool="bt" aria-selected="false">Transfer</button>' +
              '<button class="ab-tooltab" type="button" role="tab" data-tool="foir" aria-selected="false">FOIR</button>' +
            '</div><div class="ab-toolpanel" id="lnToolPanel"></div></div>' +
        '</div>' +
      '</section>' +



      '<section class="ab-section" aria-labelledby="lnBankTitle"><div class="ab-between"><div><h3 class="ab-card-title" id="lnBankTitle">Loan rate comparator</h3><span class="ab-card-note">Indicative starting rates by lender category · EMI calculated for your current amount and tenure</span></div><span class="ab-badge ab-badge-neutral" id="lnBankCount"></span></div>' +
        '<div class="ab-pills" id="lnBankPills" style="margin-top:12px"></div>' +
        '<div class="ab-bank-rows" id="lnBankRows" style="margin-top:12px"></div>' +
        '<div class="ab-pager" id="lnBankPager"></div></section>' +

      '<section class="ab-section" aria-labelledby="lnFaqTitle"><h3 class="ab-card-title" id="lnFaqTitle" style="text-align:center">Loan rules, in plain terms</h3><div class="ab-faq" id="lnFaq"></div></section>';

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
      $('#lnSchemeTag').textContent = s.name;
    }
    function fillRange(r) {
      if (!r) return; var p = ((+r.value - +r.min) / (+r.max - +r.min)) * 100; r.style.setProperty('--ab-fill', C.clamp(p, 0, 100) + '%');
    }

    function chartData(summary) {
      var col = themeColors();
      var acc = (LOAN_ART[st.scheme] || {}).accent || '#4F46E5';
      var labels = ['Y0'].concat(summary.yearly.map(function (y) { return 'Y' + y.year; }));
      var balanceYear = [st.amount].concat(summary.yearly.map(function (y) { return Math.round(y.closing); }));
      return { col: col, acc: acc, labels: labels, balanceYear: balanceYear };
    }

    function hexRgb(h) { var n = parseInt(h.slice(1), 16); return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }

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
      if (charts.area) charts.area.destroy();
      var areaEl = document.getElementById('lnArea');
      if (areaEl) {
        charts.area = new root.Chart(areaEl, {
          type: 'line',
          data: { labels: d.labels, datasets: [
            { label: 'Outstanding balance', data: d.balanceYear, borderColor: d.acc, backgroundColor: areaGrad(hexRgb(d.acc)), fill: true, tension: .38, pointRadius: 0, pointHoverRadius: 4, pointHoverBackgroundColor: d.acc, borderWidth: 2.5 },
          ] },
          options: { responsive: true, maintainAspectRatio: false, animation: { duration: 650, easing: 'easeOutQuart' }, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return 'Balance after ' + c.label + ': ' + inr(c.raw); } } } }, scales: {
            x: { grid: { display: false }, ticks: { color: d.col.muted, font: { size: 10 }, maxTicksLimit: 8 } },
            y: { beginAtZero: true, grid: { color: d.col.grid }, ticks: { color: d.col.muted, font: { size: 10 }, maxTicksLimit: 5, callback: function (v) { return '₹' + (v >= 100000 ? (v / 100000).toFixed(0) + 'L' : (v / 1000).toFixed(0) + 'k'); } } }
          } }
        });
      }
    }

    function syncChartData(summary) {
      if (!charts.area) { initCharts(); return; }
      var d = chartData(summary);
      var ds = charts.area.data.datasets[0];
      ds.data = d.balanceYear; ds.borderColor = d.acc; ds.backgroundColor = areaGrad(hexRgb(d.acc)); ds.pointHoverBackgroundColor = d.acc;
      charts.area.data.labels = d.labels;
      charts.area.update();
    }

    function renderSchedule() {
      var s = lastSummary; if (!s) return;
      var rows = st.schedMode === 'yearly' ? s.yearly : (s.rows || s.yearly);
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
      if (st.scheme === 'kcc') {
        p.innerHTML = '<p class="ab-small ab-muted" style="margin:2px 0 0">KCC is a cash-credit limit — there is no EMI. Interest accrues on the drawn amount and the limit is renewed yearly by paying principal and interest in full. Repaying before the due date may earn an interest subvention if you are eligible — confirm with your lender.</p>';
        return;
      }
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
          '<div id="lnToolOut"></div>';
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
      var isKcc = st.scheme === 'kcc';
      var lab = $('#lnKEmiLabel');
      if (lab) lab.textContent = isKcc ? 'Interest per year' : 'Monthly EMI';
      var mb = el.querySelector('[data-sched="monthly"]');
      if (mb) mb.disabled = isKcc;
      var toolTabs = el.querySelector('.ln-t-tools .ab-tooltabs');
      if (toolTabs) toolTabs.style.display = isKcc ? 'none' : '';
      var art = $('#lnBentoArt'), src = a.img || '';
      if (src && art.getAttribute('src') !== src) { art.src = src; art.alt = s.name + ' — clay illustration'; }
      $('#lnBentoName').textContent = s.name;
      $('#lnBentoBadge').textContent = s.tag;
      $('#lnBentoRate').textContent = C.pct(st.rate, 2);
      $('#lnBentoNote').textContent = s.note;
      var box = el.querySelector('.ln-bento');
      if (box) box.style.setProperty('--ln-accent', a.accent || '#4F46E5');
      var ring = $('#lnRing');
      if (ring) {
        var c2p = 2 * Math.PI * 44, share = summary.totalPayment ? summary.totalInterest / summary.totalPayment : 0;
        ring.style.strokeDasharray = c2p.toFixed(2);
        ring.style.strokeDashoffset = (c2p * (1 - Math.min(1, Math.max(0, share)))).toFixed(1);
        var gs1 = document.getElementById('lnGs1'), gs2 = document.getElementById('lnGs2');
        if (gs1) gs1.setAttribute('stop-color', a.accent || '#4F46E5');
        if (gs2) gs2.setAttribute('stop-color', a.accent || '#4F46E5');
        var pctEl = $('#lnRingPct');
        if (pctEl) pctEl.textContent = (share * 100).toFixed(1) + '%';
      }
      $('#lnPerLakh').textContent = inr(summary.emi / Math.max(0.5, st.amount / 100000));
    }

    function update() {
      var summary;
      if (st.scheme === 'kcc') {
        // KCC is a cash-credit limit, not an EMI loan: interest accrues on the drawn amount for the
        // crop year, then the limit is renewed by paying principal + interest in full (no EMI).
        var kI = st.amount * st.rate / 100;
        summary = { emi: kI, totalInterest: kI, totalPayment: st.amount + kI, months: 12, yearly: [{ year: 1, principal: st.amount, interest: kI, emi: st.amount + kI, closing: 0 }] };
      } else {
        summary = E.summary(st.amount, st.rate, st.years * 12);
      }
      lastSummary = summary;
      C.animateNumber($('#lnKEmi'), summary.emi, function (v) { return inr(v); });
      C.animateNumber($('#lnKInt'), summary.totalInterest, function (v) { return inr(v); });
      updateBento(summary);
      syncChartData(summary);
      renderSchedule();
      if (st.tool === 'prepay') updatePrepay(); else if (st.tool === 'bt') updateBt(); else updateFoir();
      renderBanks();
      schemeCards();
      if (B) B.hydrate(el);
    }

    function applyScheme(id) {
      var s = M.scheme(id); st.scheme = s.id; st.amount = s.amount; st.rate = s.defaultRate || s.rate; st.years = s.years;
      if (id === 'kcc' && st.schedMode !== 'yearly') st.schedMode = 'yearly';
      st.btOut = Math.round(st.amount * 0.85 / 10000) * 10000 || st.amount; st.btYears = s.years;
      setControls(); renderTool(); st.bankPage = 1; renderBanks(); update(); C.toast(s.name + ' loaded');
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
    /* Glass FAQ — same shell as the Bank Directory (dash-directory dfq-*), ids namespaced ln* */
    var FAQ_CAT = ['general', 'rates', 'prepay', 'prepay', 'general'];
    var DFQ_CATS = [{ id: 'general', label: 'General' }, { id: 'rates', label: 'Rates & resets' }, { id: 'prepay', label: 'Prepayment' }];
    var dfqState = { cat: 'general', q: '', open: null };
    function renderFaq() {
      var host = $('#lnFaq'); if (!host) return;
      host.innerHTML =
        '<div class="dfq-shell">' +
          '<aside class="dfq-side"><nav class="dfq-nav" role="tablist" aria-label="Loan FAQ categories">' +
            DFQ_CATS.map(function (c) { return '<button class="dfq-tab" type="button" role="tab" data-dfqcat="' + c.id + '">' + esc(c.label) + '</button>'; }).join('') +
          '</nav></aside>' +
          '<section class="dfq-main"><header class="dfq-head"><h4 class="dfq-title" id="lnDfqTitle">General</h4><input type="search" class="dfq-search" id="lnDfqSearch" placeholder="Search questions" aria-label="Search loan questions"></header><div class="dfq-list" id="lnDfqList" role="region" aria-live="polite"></div></section>' +
        '</div>';
      host.addEventListener('click', function (e) {
        var tab = e.target.closest && e.target.closest('.dfq-tab');
        if (tab) { dfqState.cat = tab.getAttribute('data-dfqcat'); dfqState.q = ''; var s = $('#lnDfqSearch'); if (s) s.value = ''; pickFirst(); return; }
        var tr = e.target.closest && e.target.closest('.dfq-trigger');
        if (tr) { var it = tr.closest('.dfq-item'); var idx = +it.getAttribute('data-idx'); dfqState.open = (dfqState.open === idx) ? null : idx; renderFaqList(); }
      });
      var search = $('#lnDfqSearch');
      if (search) search.addEventListener('input', function () { dfqState.q = search.value; pickFirst(); });
      var nav = host.querySelector('.dfq-nav');
      if (nav) nav.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        var idx = DFQ_CATS.map(function (c) { return c.id; }).indexOf(dfqState.cat);
        var n = (idx + (e.key === 'ArrowDown' ? 1 : DFQ_CATS.length - 1)) % DFQ_CATS.length;
        dfqState.cat = DFQ_CATS[n].id; dfqState.q = ''; if (search) search.value = ''; pickFirst();
        var tabs = host.querySelectorAll('.dfq-tab'); if (tabs[n]) tabs[n].focus();
      });
      pickFirst();
    }
    function dfqItems() {
      var norm = dfqState.q.trim().toLowerCase();
      var out = [];
      FAQ_QA.forEach(function (x, i) {
        if (norm) { if ((x.q + ' ' + x.a).toLowerCase().indexOf(norm) > -1) out.push({ i: i, x: x }); }
        else if (FAQ_CAT[i] === dfqState.cat) out.push({ i: i, x: x });
      });
      return { norm: norm, items: out };
    }
    function pickFirst() {
      var r = dfqItems();
      dfqState.open = r.items.length ? r.items[0].i : null;
      renderFaqList();
    }
    function renderFaqList() {
      var r = dfqItems(), norm = r.norm;
      var titleEl = $('#lnDfqTitle');
      if (titleEl) titleEl.textContent = norm ? ('Search results (' + r.items.length + ')') : DFQ_CATS.filter(function (c) { return c.id === dfqState.cat; })[0].label;
      Array.prototype.forEach.call(document.querySelectorAll('#lnFaq .dfq-tab'), function (t) {
        t.setAttribute('aria-selected', String(!norm && t.getAttribute('data-dfqcat') === dfqState.cat));
      });
      var list = $('#lnDfqList'); if (!list) return;
      if (!r.items.length) { list.innerHTML = '<p class="dfq-empty">No results for "' + esc(dfqState.q.trim()) + '". Try another word or pick a category.</p>'; return; }
      list.innerHTML = r.items.map(function (it) {
        var open = dfqState.open === it.i;
        return '<div class="dfq-item" data-open="' + open + '" data-idx="' + it.i + '"><button class="dfq-trigger" type="button" aria-expanded="' + open + '" aria-controls="ln-dfq-p-' + it.i + '"><span>' + esc(it.x.q) + '</span><span class="dfq-icon" aria-hidden="true"></span></button>' +
          '<div class="dfq-panel" id="ln-dfq-p-' + it.i + '" data-open="' + open + '"><div class="dfq-panel-inner"><p class="dfq-answer">' + esc(it.x.a) + '</p></div></div></div>';
      }).join('');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-loans-dfq-css')) return;
      var s = document.createElement('style'); s.id = 'sh-loans-dfq-css';
      s.textContent =
        /* Glass FAQ shell — same rules as the Bank Directory, host #lnFaq */
        '#bankingDash #lnFaq{max-width:1000px;margin:14px auto 0}' +
        '#bankingDash #lnFaq .dfq-shell{display:grid;grid-template-columns:250px 1fr;border-radius:24px;background:rgba(255,255,255,.62);backdrop-filter:blur(28px) saturate(175%);-webkit-backdrop-filter:blur(28px) saturate(175%);border:1px solid rgba(255,255,255,.85);box-shadow:0 20px 50px -20px rgba(15,23,42,.14),inset 0 1px 0 rgba(255,255,255,.9);overflow:hidden;margin-top:0;color:#0f172a;--dfq-text:#0f172a;--dfq-muted:#526071;--dfq-card:rgba(255,255,255,.52);--dfq-card-open:rgba(255,255,255,.85);--dfq-active:rgba(255,255,255,.9);--dfq-border:rgba(15,23,42,.08);--dfq-border-strong:rgba(255,255,255,.9);--dfq-focus:#2563eb}' +
        'html[data-theme="dark"] #bankingDash #lnFaq .dfq-shell{background:rgba(22,26,35,.58);border-color:rgba(255,255,255,.14);color:#f1f5f9;--dfq-text:#f1f5f9;--dfq-muted:#94a3b8;--dfq-card:rgba(255,255,255,.035);--dfq-card-open:rgba(255,255,255,.075);--dfq-active:rgba(255,255,255,.11);--dfq-border:rgba(255,255,255,.09);--dfq-border-strong:rgba(255,255,255,.14);--dfq-focus:#60a5fa;box-shadow:0 24px 60px -20px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.12)}' +
        'html[data-theme="dark"] #bankingDash #lnFaq .dfq-side{background:rgba(14,17,24,.42)}' +
        '#bankingDash #lnFaq .dfq-side{padding:28px 18px;background:rgba(255,255,255,.36);border-right:1px solid var(--dfq-border)}' +
        '#bankingDash #lnFaq .dfq-nav{display:flex;flex-direction:column;gap:4px}' +
        '#bankingDash #lnFaq .dfq-tab{appearance:none;background:transparent;border:1px solid transparent;text-align:left;font:inherit;font-size:14px;font-weight:500;color:var(--dfq-muted);padding:10px 14px;border-radius:12px;cursor:pointer;transition:background-color .16s ease,color .16s ease,box-shadow .16s ease,border-color .16s ease}' +
        '#bankingDash #lnFaq .dfq-tab:hover{color:var(--dfq-text);background:rgba(128,128,128,.08)}' +
        '#bankingDash #lnFaq .dfq-tab[aria-selected="true"]{background:var(--dfq-active);color:var(--dfq-text);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #lnFaq .dfq-tab:focus-visible,#bankingDash #lnFaq .dfq-trigger:focus-visible,#bankingDash #lnFaq .dfq-search:focus-visible{outline:2px solid var(--dfq-focus);outline-offset:2px}' +
        '#bankingDash #lnFaq .dfq-main{padding:32px 36px 36px;min-width:0}' +
        '#bankingDash #lnFaq .dfq-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px}' +
        '#bankingDash #lnFaq .dfq-title{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0;color:var(--dfq-text)}' +
        '#bankingDash #lnFaq .dfq-search{width:230px;height:38px;padding:0 12px;font:inherit;font-size:14px;color:var(--dfq-text);background:var(--dfq-card);border:1px solid var(--dfq-border);border-radius:10px;outline:none;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background-color .15s ease,border-color .15s ease}' +
        '#bankingDash #lnFaq .dfq-search::placeholder{color:var(--dfq-muted)}' +
        '#bankingDash #lnFaq .dfq-search:focus{background:var(--dfq-active);border-color:var(--dfq-muted)}' +
        '#bankingDash #lnFaq .dfq-list{display:flex;flex-direction:column;gap:10px}' +
        '#bankingDash #lnFaq .dfq-item{border-radius:14px;background:var(--dfq-card);border:1px solid var(--dfq-border);transition:background-color .18s ease,border-color .18s ease,box-shadow .18s ease}' +
        '#bankingDash #lnFaq .dfq-item[data-open="true"]{background:var(--dfq-card-open);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #lnFaq .dfq-trigger{width:100%;appearance:none;background:transparent;border:0;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:20px;text-align:left;font:inherit;font-size:15px;font-weight:500;color:var(--dfq-text);cursor:pointer}' +
        '#bankingDash #lnFaq .dfq-icon{flex-shrink:0;width:18px;height:18px;position:relative;color:var(--dfq-muted)}' +
        '#bankingDash #lnFaq .dfq-icon::before,#bankingDash #lnFaq .dfq-icon::after{content:"";position:absolute;background:currentColor;top:50%;left:50%;transform:translate(-50%,-50%);transition:transform .2s cubic-bezier(.22,1,.36,1),opacity .18s ease}' +
        '#bankingDash #lnFaq .dfq-icon::before{width:12px;height:1.5px}' +
        '#bankingDash #lnFaq .dfq-icon::after{width:1.5px;height:12px}' +
        '#bankingDash #lnFaq .dfq-trigger[aria-expanded="true"] .dfq-icon::after{transform:translate(-50%,-50%) rotate(90deg);opacity:0}' +
        '#bankingDash #lnFaq .dfq-panel{display:grid;grid-template-rows:0fr;transition:grid-template-rows .24s cubic-bezier(.22,1,.36,1)}' +
        '#bankingDash #lnFaq .dfq-panel[data-open="true"]{grid-template-rows:1fr}' +
        '#bankingDash #lnFaq .dfq-panel-inner{overflow:hidden}' +
        '#bankingDash #lnFaq .dfq-answer{padding:0 28px 18px 20px;margin:0;font-size:14px;line-height:1.65;color:var(--dfq-muted)}' +
        '#bankingDash #lnFaq .dfq-empty{padding:36px 4px;margin:0;font-size:14px;color:var(--dfq-muted)}' +
        '@media(max-width:720px){#bankingDash #lnFaq .dfq-shell{grid-template-columns:1fr;border-radius:20px}#bankingDash #lnFaq .dfq-side{padding:16px;border-right:0;border-bottom:1px solid var(--dfq-border)}#bankingDash #lnFaq .dfq-nav{flex-direction:row;overflow-x:auto;gap:6px}#bankingDash #lnFaq .dfq-tab{white-space:nowrap}#bankingDash #lnFaq .dfq-main{padding:22px 18px 24px}#bankingDash #lnFaq .dfq-head{flex-direction:column;align-items:stretch}#bankingDash #lnFaq .dfq-search{width:100%}}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash #lnFaq .dfq-panel,#bankingDash #lnFaq .dfq-icon::before,#bankingDash #lnFaq .dfq-icon::after,#bankingDash #lnFaq .dfq-item{transition:none}}';
      document.head.appendChild(s);
    }
    function injectBentoCss() {
      if (document.getElementById('sh-loans-bento-css')) return;
      var b = document.createElement('style'); b.id = 'sh-loans-bento-css';
      // The band draws nothing itself: a dotted drafting plate sits behind the tiles on ::before and
      // is masked to zero opacity at both edges (--ln-fade), so the plate thins into the page instead
      // of ending on a line. The fade runs under the outer cards, which hide it.
      b.textContent = '#bankingDash .ln-bento{--ln-fade:150px;--ab-indigo:var(--ln-accent,#4F46E5);position:relative;isolation:isolate;display:grid;gap:10px;grid-template-columns:repeat(4,1fr);grid-template-areas:"emi gauge hero hero" "chart inputs hero hero" "sched sched tools tools";padding-block:52px;margin-inline:calc(50% - 50vw);padding-inline:max(14px,calc(50vw - 620px))}' +
        '#bankingDash .ln-bento::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background-color:#E6EEF9;background-image:radial-gradient(circle at 1.1px 1.1px,rgba(30,58,138,.32) 1.1px,transparent 1.5px);background-size:22px 22px;-webkit-mask-image:linear-gradient(180deg,transparent 0,rgba(0,0,0,.06) calc(var(--ln-fade)*.3),rgba(0,0,0,.3) calc(var(--ln-fade)*.6),rgba(0,0,0,.72) calc(var(--ln-fade)*.85),#000 var(--ln-fade),#000 calc(100% - var(--ln-fade)),rgba(0,0,0,.72) calc(100% - var(--ln-fade)*.85),rgba(0,0,0,.3) calc(100% - var(--ln-fade)*.6),rgba(0,0,0,.06) calc(100% - var(--ln-fade)*.3),transparent 100%);mask-image:linear-gradient(180deg,transparent 0,rgba(0,0,0,.06) calc(var(--ln-fade)*.3),rgba(0,0,0,.3) calc(var(--ln-fade)*.6),rgba(0,0,0,.72) calc(var(--ln-fade)*.85),#000 var(--ln-fade),#000 calc(100% - var(--ln-fade)),rgba(0,0,0,.72) calc(100% - var(--ln-fade)*.85),rgba(0,0,0,.3) calc(100% - var(--ln-fade)*.6),rgba(0,0,0,.06) calc(100% - var(--ln-fade)*.3),transparent 100%)}' +
        'html[data-theme="dark"] #bankingDash .ln-bento::before{background-color:#0E1729;background-image:radial-gradient(circle at 1.1px 1.1px,rgba(148,163,184,.32) 1.1px,transparent 1.5px)}' +
        '#bankingDash .ln-t-emi,#bankingDash .ln-t-gauge{align-items:center;justify-content:center;text-align:center}' +
        '#bankingDash .ln-hero-rate{display:flex;flex-direction:column;align-items:center;text-align:center}' +
        '#bankingDash .ln-hero-note{text-align:center}' +
        '#bankingDash .ln-tile{position:relative;border-radius:18px;padding:14px 18px;display:flex;flex-direction:column;gap:5px;min-width:0;border:1px solid rgba(15,23,42,.05);box-shadow:0 1px 2px rgba(15,23,42,.05),0 16px 32px -24px rgba(15,23,42,.45);transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}' +
        '#bankingDash .ln-tile::after{content:"";position:absolute;top:0;left:16px;right:16px;height:2px;border-radius:999px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--ln-accent,#4F46E5) 55%,transparent),transparent);opacity:.75;pointer-events:none}' +
        '#bankingDash .ln-tile:hover{transform:translateY(-3px);box-shadow:0 12px 28px rgba(15,23,42,.10);border-color:color-mix(in srgb,var(--ln-accent,#4F46E5) 30%,#fff)}' +
        '#bankingDash .ln-k{font-size:12.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#0F172A;margin:0}' +
        '#bankingDash .ln-tile-head{display:flex;align-items:center;justify-content:space-between;gap:10px}' +
        '#bankingDash .ln-v{font-size:30px;font-weight:800;letter-spacing:-.02em;color:#0F172A;font-variant-numeric:tabular-nums;white-space:nowrap}' +
        '#bankingDash .ln-chip{display:inline-flex;align-items:center;width:fit-content;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:600;color:color-mix(in srgb,var(--ln-accent,#4F46E5) 80%,#000);background:color-mix(in srgb,var(--ln-accent,#4F46E5) 9%,#fff);border:1px solid color-mix(in srgb,var(--ln-accent,#4F46E5) 22%,#fff)}' +
        '#bankingDash .ln-chip b{color:inherit;font-variant-numeric:tabular-nums}' +
        '#bankingDash .ln-v-sm{font-size:20px}' +
        '#bankingDash .ln-sub{font-size:12px;line-height:1.45;color:#475569}' +
        '#bankingDash .ln-sub b{color:#0F172A}' +
        '#bankingDash .ln-t-emi{background:color-mix(in srgb,var(--ln-accent,#4F46E5) 7%,#fff)}' +
        '#bankingDash .ln-t-gauge{background:color-mix(in srgb,var(--ln-accent,#4F46E5) 14%,#fff)}' +
        '#bankingDash .ln-t-chart{background:color-mix(in srgb,var(--ln-accent,#4F46E5) 4%,#fff)}' +
        '#bankingDash .ln-t-inputs{background:#F8FAFC}' +
        '#bankingDash .ln-t-sched{background:color-mix(in srgb,var(--ln-accent,#4F46E5) 3%,#F8FAFC)}' +
        '#bankingDash .ln-t-tools{background:color-mix(in srgb,var(--ln-accent,#4F46E5) 10%,#fff)}' +
        '#bankingDash .ln-t-emi,#bankingDash .ln-t-gauge,#bankingDash .ln-t-inputs,#bankingDash .ln-t-chart,#bankingDash .ln-t-sched,#bankingDash .ln-t-tools{border:1px solid rgba(15,23,42,.06)}' +
        '#bankingDash .ln-t-emi{grid-area:emi}' +
        '#bankingDash .ln-t-gauge{grid-area:gauge}' +
        '#bankingDash .ln-t-chart{grid-area:chart}' +
        '#bankingDash .ln-t-inputs{grid-area:inputs}' +
        '#bankingDash .ln-t-sched{grid-area:sched}' +
        '#bankingDash .ln-t-tools{grid-area:tools}' +
        '#bankingDash .ln-sched-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}' +
        '#bankingDash .ln-t-sched .ab-table th,#bankingDash .ln-t-sched .ab-table td{padding:7px 10px;font-size:12.5px}' +
        '#bankingDash .ln-t-sched .ab-table th:nth-child(n+2),#bankingDash .ln-t-sched .ab-table td:nth-child(n+2){text-align:right;font-variant-numeric:tabular-nums}' +
        '#bankingDash .ln-t-sched .ab-table tbody tr{transition:background .15s ease}' +
        '#bankingDash .ln-t-sched .ab-table tbody tr:nth-child(even){background:color-mix(in srgb,var(--ln-accent,#4F46E5) 5%,transparent)}' +
        '#bankingDash .ln-t-sched .ab-table tbody tr:hover{background:color-mix(in srgb,var(--ln-accent,#4F46E5) 10%,transparent)}' +
        '#bankingDash .ln-t-hero{grid-area:hero;background:#F8FAFC;background:color-mix(in srgb,var(--ln-accent,#4F46E5) 10%,#fff);border:1px solid rgba(15,23,42,.06);border-radius:22px;padding:16px 20px}' +
        '#bankingDash .ln-hero-head{display:flex;align-items:center;justify-content:space-between;gap:10px}' +
        '#bankingDash .ln-hero-name{font-size:20px;font-weight:800;letter-spacing:-.01em;color:#0F172A}' +
        '#bankingDash .ln-hero-badge{font-size:10.5px;font-weight:600;padding:4px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--ln-accent,#4F46E5) 40%,#fff);background:color-mix(in srgb,var(--ln-accent,#4F46E5) 10%,#fff);color:color-mix(in srgb,var(--ln-accent,#4F46E5) 78%,#000)}' +
        '#bankingDash .ln-hero-art{width:100%;flex:1;min-height:0;object-fit:contain;max-height:430px;margin:2px 0;mix-blend-mode:multiply}' +
        '#bankingDash .ln-hero-rate{display:flex;flex-direction:column;gap:1px;font-size:13px;color:#475569}' +
        '#bankingDash .ln-hero-rate b{font-size:28px;font-weight:800;letter-spacing:-.02em;color:color-mix(in srgb,var(--ln-accent,#4F46E5) 88%,#000);font-variant-numeric:tabular-nums}' +
        '#bankingDash .ln-hero-rate-cap{font-size:10.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:#64748B}' +
        '#bankingDash .ln-hero-note{margin:0;font-size:12px;line-height:1.5;color:#475569}' +
        '#bankingDash .ln-ring{position:relative;width:118px;height:118px;margin:2px auto}' +
        '#bankingDash .ln-ring svg{width:100%;height:100%;transform:rotate(-90deg)}' +
        '#bankingDash .ln-ring circle{fill:none;stroke-width:9}' +
        '#bankingDash .ln-ring-track{stroke:rgba(15,23,42,.08)}' +
        '#bankingDash .ln-ring-fill{stroke-linecap:round;stroke-dasharray:276.46;transition:stroke-dashoffset .6s cubic-bezier(.22,1,.36,1)}' +
        '#bankingDash .ln-ring-pct{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#0F172A;font-variant-numeric:tabular-nums}' +
        '#bankingDash .ln-ring-pct i{font-style:normal;font-size:8.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#64748B}' +
        '#bankingDash .ln-t-tools .ab-tooltabs{display:inline-flex;background:#F1F5F9;border-radius:12px;padding:3px;gap:2px;width:fit-content}' +
        '#bankingDash .ln-t-tools .ab-tooltab{border:0;background:transparent;border-radius:9px;padding:6px 14px;font-size:12.5px;font-weight:600;color:#475569;transition:background .2s,color .2s}' +
        '#bankingDash .ln-t-tools .ab-tooltab[aria-selected=true]{background:color-mix(in srgb,var(--ln-accent,#4F46E5) 82%,#000);color:#fff}' +
        '#bankingDash .ln-t-tools .ab-toolpanel{margin-top:4px}' +
        '#bankingDash .ln-t-tools .ab-bar-track{height:8px;border-radius:999px}' +
        '#bankingDash .ln-t-tools .ab-bar-fill{border-radius:999px}' +
        '#bankingDash .ln-t-tools .ab-beforeafter .ab-ba-row:nth-child(1) .ab-bar-fill{background:#CBD5E1!important}' +
        '#bankingDash .ln-t-tools .ab-beforeafter .ab-ba-row:nth-child(2) .ab-bar-fill{background:var(--ln-accent,#4F46E5)!important}' +
        '#bankingDash .ln-t-tools .ab-result-rows span:last-child{font-weight:700;color:#0F172A;font-variant-numeric:tabular-nums}' +
        '#bankingDash .ln-t-sched .ab-pager{margin-top:4px}' +
        '@media (max-width:1024px){#bankingDash .ln-bento{grid-template-columns:repeat(2,1fr);grid-template-areas:"hero hero" "emi gauge" "chart chart" "inputs inputs" "sched sched" "tools tools"}#bankingDash .ln-hero-art{max-height:220px}}' +
        '@media (max-width:640px){#bankingDash .ln-bento{grid-template-columns:1fr;grid-template-areas:"hero" "emi" "gauge" "chart" "inputs" "sched" "tools";padding-block:32px;padding-inline:14px}}' +
        '#bankingDash .ln-bento.ln-anim:not(.ln-in) .ln-tile{opacity:0;transform:translateY(26px) scale(.97)}' +
        '#bankingDash .ln-bento.ln-anim .ln-tile{transition:opacity .55s cubic-bezier(.22,1,.36,1),transform .55s cubic-bezier(.22,1,.36,1),box-shadow .25s ease,border-color .25s ease}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash .ln-ring-fill{transition:none}#bankingDash .ln-tile{transition:none}#bankingDash .ln-bento.ln-anim:not(.ln-in) .ln-tile{opacity:1;transform:none}}' +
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
        var intro = st.scheme === 'kcc'
          ? 'Cash-credit limit ' + inr(st.amount) + ' · Rate ' + C.pct(st.rate) + ' p.a. · Interest per year ' + inr(lastSummary.emi) + ' · limit renewed yearly by paying principal + interest in full. Indicative model only — verify final terms with your lender.'
          : 'Loan ' + inr(st.amount) + ' · Rate ' + C.pct(st.rate) + ' p.a. · Tenure ' + st.years + ' years. Monthly EMI ' + inr(lastSummary.emi) + ' · total interest ' + inr(lastSummary.totalInterest) + ' · total payable ' + inr(lastSummary.totalPayment) + '. Indicative model only — verify final terms with your lender.';
        var t = C.pdfOpen('Loan EMI Schedule — ' + st.scheme, intro);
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
    /* bento entrance: staggered rise-in when the strip scrolls into view (bento-card dribbble style).
       Hidden state exists only while .ln-anim is present, so no-JS/reduced-motion users see tiles. */
    (function () {
      var box = el.querySelector('.ln-bento');
      if (!box || !('IntersectionObserver' in root) || C.reduce.matches) return;
      var tiles = box.querySelectorAll(':scope > .ln-tile');
      box.classList.add('ln-anim');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          io.disconnect();
          Array.prototype.forEach.call(tiles, function (t, i) { t.style.transitionDelay = (i * 70) + 'ms'; });
          requestAnimationFrame(function () { box.classList.add('ln-in'); });
          setTimeout(function () {
            box.classList.remove('ln-anim');
            Array.prototype.forEach.call(tiles, function (t) { t.style.transitionDelay = ''; });
          }, 70 * tiles.length + 650);
        });
      }, { threshold: 0.12 });
      io.observe(box);
    })();
    initCharts();
    update();
  }

  root.SHDashboards.loans = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
