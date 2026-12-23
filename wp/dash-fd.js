/* Dashboard 2 — FD & RD Rates studio.
   Source: wp/dash-fd.js. Deploy to R2 as media/site/dash-fd.vN.js. Mounted inside .ab on #banking/fd-rd-rates.
   v15: owner ask — fan cards bigger (320x400 desktop, 262x356 mobile, larger type and 124x84 logo
   slot), side cards now show their logo/label/rate/footer instead of blank backs (blank rule
   removed; tighter spacing 0.36W, 8deg, arc 14 to keep the bigger deck in frame), and logos use
   the downloaded R2 set (FD_LOGOS map, media/site/logos) with BankLogo fallback on error.
   v2: income-tax-slab post-tax yield, FD laddering simulator (3/5 rungs), visible statutory FAQ +
   WebApplication/FAQPage JSON-LD (mirrors rendered text), PDF export in the compare modal.
   v3: compare PDF rebuilt on the shared SHCore PDF chrome (pdfOpen/pdfSection/pdfTable/pdfLine/pdfFoot).
   v8: fan cards stand upright (rotation removed — laid-back tilt made the rotated bottoms clip at the
   stage edge); side-card drop arc reduced so nothing is cut and the stage hugs the cards. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var ICON_L = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  // Institution logos already downloaded to R2 (media/site/logos/), keyed by bank id (same map as Bank Directory).
  var FD_LOGOS = {"aditya-birla-capital":"https://saralhelp.com/media/site/logos/aditya-birla-capital.svg","andhra-pradesh-grameena-bank":"https://saralhelp.com/media/site/logos/andhra-pradesh-grameena-bank.svg","arunachal-pradesh-rural-bank":"https://saralhelp.com/media/site/logos/arunachal-pradesh-rural-bank.svg","assam-gramin-bank":"https://saralhelp.com/media/site/logos/assam-gramin-bank.png","au-small-finance-bank":"https://saralhelp.com/media/site/logos/au-small-finance-bank.svg","axis-bank":"https://saralhelp.com/media/site/logos/axis-bank.svg","bajaj-finance":"https://saralhelp.com/media/site/logos/bajaj-finance.svg","bandhan-bank":"https://saralhelp.com/media/site/logos/bandhan-bank.svg","bank-of-baroda":"https://saralhelp.com/media/site/logos/bank-of-baroda.svg","bank-of-india":"https://saralhelp.com/media/site/logos/bank-of-india.svg","bank-of-maharashtra":"https://saralhelp.com/media/site/logos/bank-of-maharashtra.svg","bihar-gramin-bank":"https://saralhelp.com/media/site/logos/bihar-gramin-bank.png","canara-bank":"https://saralhelp.com/media/site/logos/canara-bank.svg","capital-small-finance-bank":"https://saralhelp.com/media/site/logos/capital-small-finance-bank.svg","central-bank-of-india":"https://saralhelp.com/media/site/logos/central-bank-of-india.svg","chhattisgarh-gramin-bank":"https://saralhelp.com/media/site/logos/chhattisgarh-gramin-bank.png","cholamandalam-finance":"https://saralhelp.com/media/site/logos/cholamandalam-finance.svg","city-union-bank":"https://saralhelp.com/media/site/logos/city-union-bank.svg","csb-bank":"https://saralhelp.com/media/site/logos/csb-bank.svg","dcb-bank":"https://saralhelp.com/media/site/logos/dcb-bank.svg","dhanlaxmi-bank":"https://saralhelp.com/media/site/logos/dhanlaxmi-bank.svg","equitas-small-finance-bank":"https://saralhelp.com/media/site/logos/equitas-small-finance-bank.svg","esaf-small-finance-bank":"https://saralhelp.com/media/site/logos/esaf-small-finance-bank.svg","federal-bank":"https://saralhelp.com/media/site/logos/federal-bank.svg","gujarat-gramin-bank":"https://saralhelp.com/media/site/logos/gujarat-gramin-bank.png","haryana-gramin-bank":"https://saralhelp.com/media/site/logos/haryana-gramin-bank.png","hdb-financial-services":"https://saralhelp.com/media/site/logos/hdb-financial-services.svg","hdfc-bank":"https://saralhelp.com/media/site/logos/hdfc-bank.svg","himachal-pradesh-gramin-bank":"https://saralhelp.com/media/site/logos/himachal-pradesh-gramin-bank.png","icici-bank":"https://saralhelp.com/media/site/logos/icici-bank.svg","idbi-bank":"https://saralhelp.com/media/site/logos/idbi-bank.svg","idfc-first-bank":"https://saralhelp.com/media/site/logos/idfc-first-bank.svg","indian-bank":"https://saralhelp.com/media/site/logos/indian-bank.svg","indian-overseas-bank":"https://saralhelp.com/media/site/logos/indian-overseas-bank.svg","indusind-bank":"https://saralhelp.com/media/site/logos/indusind-bank.svg","jammu-kashmir-grameen-bank":"https://saralhelp.com/media/site/logos/jammu-kashmir-grameen-bank.png","jana-small-finance-bank":"https://saralhelp.com/media/site/logos/jana-small-finance-bank.svg","jharkhand-gramin-bank":"https://saralhelp.com/media/site/logos/jharkhand-gramin-bank.png","jk-bank":"https://saralhelp.com/media/site/logos/jk-bank.svg","karnataka-bank":"https://saralhelp.com/media/site/logos/karnataka-bank.svg","karnataka-grameena-bank":"https://saralhelp.com/media/site/logos/karnataka-grameena-bank.png","karur-vysya-bank":"https://saralhelp.com/media/site/logos/karur-vysya-bank.svg","kerala-grameena-bank":"https://saralhelp.com/media/site/logos/kerala-grameena-bank.png","kotak-mahindra-bank":"https://saralhelp.com/media/site/logos/kotak-mahindra-bank.svg","lic-housing-finance":"https://saralhelp.com/media/site/logos/lic-housing-finance.svg","lt-finance":"https://saralhelp.com/media/site/logos/lt-finance.svg","madhya-pradesh-gramin-bank":"https://saralhelp.com/media/site/logos/madhya-pradesh-gramin-bank.png","maharashtra-gramin-bank":"https://saralhelp.com/media/site/logos/maharashtra-gramin-bank.svg","mahindra-finance":"https://saralhelp.com/media/site/logos/mahindra-finance.svg","manappuram-finance":"https://saralhelp.com/media/site/logos/manappuram-finance.png","manipur-rural-bank":"https://saralhelp.com/media/site/logos/manipur-rural-bank.png","meghalaya-rural-bank":"https://saralhelp.com/media/site/logos/meghalaya-rural-bank.svg","mizoram-rural-bank":"https://saralhelp.com/media/site/logos/mizoram-rural-bank.png","muthoot-finance":"https://saralhelp.com/media/site/logos/muthoot-finance.svg","nagaland-rural-bank":"https://saralhelp.com/media/site/logos/nagaland-rural-bank.svg","nainital-bank":"https://saralhelp.com/media/site/logos/nainital-bank.svg","north-east-small-finance-bank":"https://saralhelp.com/media/site/logos/north-east-small-finance-bank.png","odisha-grameen-bank":"https://saralhelp.com/media/site/logos/odisha-grameen-bank.png","piramal-finance":"https://saralhelp.com/media/site/logos/piramal-finance.svg","pnb":"https://saralhelp.com/media/site/logos/pnb.svg","pnb-housing-finance":"https://saralhelp.com/media/site/logos/pnb-housing-finance.png","poonawalla-fincorp":"https://saralhelp.com/media/site/logos/poonawalla-fincorp.svg","puducherry-grama-bank":"https://saralhelp.com/media/site/logos/puducherry-grama-bank.svg","punjab-and-sind-bank":"https://saralhelp.com/media/site/logos/punjab-and-sind-bank.svg","punjab-gramin-bank":"https://saralhelp.com/media/site/logos/punjab-gramin-bank.png","rajasthan-gramin-bank":"https://saralhelp.com/media/site/logos/rajasthan-gramin-bank.png","rbl-bank":"https://saralhelp.com/media/site/logos/rbl-bank.svg","sbi":"https://saralhelp.com/media/site/logos/sbi.svg","shivalik-small-finance-bank":"https://saralhelp.com/media/site/logos/shivalik-small-finance-bank.png","shriram-finance":"https://saralhelp.com/media/site/logos/shriram-finance.svg","south-indian-bank":"https://saralhelp.com/media/site/logos/south-indian-bank.svg","sundaram-finance":"https://saralhelp.com/media/site/logos/sundaram-finance.svg","suryoday-small-finance-bank":"https://saralhelp.com/media/site/logos/suryoday-small-finance-bank.svg","tamil-nadu-grama-bank":"https://saralhelp.com/media/site/logos/tamil-nadu-grama-bank.svg","tamilnad-mercantile-bank":"https://saralhelp.com/media/site/logos/tamilnad-mercantile-bank.svg","tata-capital":"https://saralhelp.com/media/site/logos/tata-capital.svg","telangana-grameena-bank":"https://saralhelp.com/media/site/logos/telangana-grameena-bank.png","tripura-gramin-bank":"https://saralhelp.com/media/site/logos/tripura-gramin-bank.png","uco-bank":"https://saralhelp.com/media/site/logos/uco-bank.svg","ujjivan-small-finance-bank":"https://saralhelp.com/media/site/logos/ujjivan-small-finance-bank.svg","union-bank-of-india":"https://saralhelp.com/media/site/logos/union-bank-of-india.svg","unity-small-finance-bank":"https://saralhelp.com/media/site/logos/unity-small-finance-bank.svg","utkarsh-small-finance-bank":"https://saralhelp.com/media/site/logos/utkarsh-small-finance-bank.svg","uttar-pradesh-gramin-bank":"https://saralhelp.com/media/site/logos/uttar-pradesh-gramin-bank.png","uttarakhand-gramin-bank":"https://saralhelp.com/media/site/logos/uttarakhand-gramin-bank.svg","west-bengal-gramin-bank":"https://saralhelp.com/media/site/logos/west-bengal-gramin-bank.png","yes-bank":"https://saralhelp.com/media/site/logos/yes-bank.svg"};

  function mount(el, ctx) {
    var C = root.SHCore, D = root.SHDepositEngine, M = root.SHFinanceModel, B = root.BankLogo;
    var banks = ctx.banks, esc = C.esc, inr = C.inr;
    var st = { product: 'fd', citizen: 'general', category: 'all', amount: 500000, years: 3, rdMonthly: 10000, rdMonths: 36, payout: 'cumulative', slab: 0, ladderRungs: 5, page: 1, sortKey: 'special', sortDir: 'desc', compare: [] };
    var growthChart = null;

    function tier() { return st.citizen === 'super' ? 'super' : st.citizen === 'senior' ? 'senior' : 'general'; }
    function isSenior() { return st.citizen !== 'general'; }
    function themeColors() {
      var cs = getComputedStyle(el); function v(n) { return cs.getPropertyValue(n).trim() || '#4F46E5'; }
      return { text: v('--ab-text'), muted: v('--ab-muted'), grid: v('--ab-border'), indigo: v('--ab-indigo'), teal: v('--ab-teal'), amber: v('--ab-amber') };
    }

    function calcResult() {
      var cat = st.category === 'all' ? 'private' : st.category;
      var fr = M.fdRates({ id: 'calc-' + cat, category: cat }, tier());
      var rate = st.product === 'taxsaver' ? fr.y5 : fr.special;
      if (st.product === 'taxsaver') {
        var yrs = Math.max(5, st.years);
        var fd = D.fdMaturity(st.amount, rate, yrs);
        return { kind: 'FD', rate: rate, years: yrs, principal: st.amount, maturity: fd.maturity, interest: fd.interest, yieldPct: fd.effectiveYieldPct, payout: 'cumulative' };
      }
      if (st.product === 'rd') {
        var rd = D.rdMaturity(st.rdMonthly, rate, st.rdMonths);
        return { kind: 'RD', rate: rate, years: st.rdMonths / 12, principal: rd.invested, maturity: rd.maturity, interest: rd.interest, yieldPct: rd.effectiveYieldPct, payout: 'cumulative' };
      }
      if (st.payout === 'cumulative') {
        var f = D.fdMaturity(st.amount, rate, st.years);
        return { kind: 'FD', rate: rate, years: st.years, principal: st.amount, maturity: f.maturity, interest: f.interest, yieldPct: f.effectiveYieldPct, payout: 'cumulative' };
      }
      var p = D.fdPayout(st.amount, rate, st.years, st.payout);
      return { kind: 'FD', rate: rate, years: st.years, principal: st.amount, maturity: p.maturity, interest: p.interest, yieldPct: p.effectiveYieldPct, payout: st.payout, payoutPerPeriod: p.payoutPerPeriod };
    }

    el.innerHTML =
      '<div class="ab-head"><div><p class="ab-kicker">Banking · FD &amp; RD Rates</p><h2 class="ab-title">Deposits, TDS &amp; Yield Studio</h2>' +
      '<p class="ab-sub">Compare indicative deposit rates across 87 institutions, model quarterly-compounded FD and RD maturity, and check Section 194A TDS before you book.</p></div>' +
      '<span class="ab-badge ab-badge-amber">Indicative rates — verify with bank / NBFC</span></div>' +

      '<section class="ab-section" aria-labelledby="fdPickTitle"><div class="ab-between"><h3 class="ab-card-title" id="fdPickTitle">Top yield picks</h3><span class="ab-small ab-muted">Indicative best-in-group rates · senior bonus +0.50% / super senior +0.65%</span></div>' +
      '<div class="fd-fan" id="fdFan" role="group" aria-roledescription="carousel" aria-label="Top yield picks">' +
        '<div class="fd-fan-stage" id="fdHighlights" tabindex="0" aria-label="Top yield picks — use the arrow keys to change pick"></div>' +
        '<div class="fd-fan-ctl"><button class="fd-fan-btn" type="button" data-step="-1" aria-label="Previous pick">' + ICON_L + '</button>' +
          '<div class="fd-fan-dots" id="fdFanDots"></div>' +
          '<button class="fd-fan-btn" type="button" data-step="1" aria-label="Next pick">' + ICON_R + '</button></div>' +
        '<p class="fd-fan-live" id="fdFanLive" aria-live="polite"></p>' +
      '</div></section>' +

      '<section class="ab-section" aria-label="Deposit calculator"><div class="ab-fd-top">' +
        '<div class="ab-card"><div class="ab-between"><h3 class="ab-card-title">Maturity &amp; TDS calculator</h3><span class="ab-badge ab-badge-neutral" id="fdRateTag"></span></div>' +
          '<div class="ab-row" style="margin-top:12px;gap:8px">' +
            '<button class="ab-pill" type="button" data-prod="fd" aria-pressed="true">Fixed Deposit</button>' +
            '<button class="ab-pill" type="button" data-prod="rd" aria-pressed="false">Recurring Deposit</button>' +
            '<button class="ab-pill" type="button" data-prod="taxsaver" aria-pressed="false">Tax-Saver FD · 80C</button>' +
          '</div>' +
          '<div class="ab-row" style="margin-top:8px;gap:8px" id="fdCitizenRow">' +
            '<span class="ab-small ab-muted">Citizen tier</span>' +
            '<button class="ab-pill ab-btn-sm" type="button" data-citizen="general" aria-pressed="true">General</button>' +
            '<button class="ab-pill ab-btn-sm" type="button" data-citizen="senior" aria-pressed="false">Senior 60+</button>' +
            '<button class="ab-pill ab-btn-sm" type="button" data-citizen="super" aria-pressed="false">Super Senior 80+</button>' +
          '</div>' +
          '<div class="ab-row" style="margin-top:8px;gap:8px" id="fdSlabRow">' +
            '<span class="ab-small ab-muted">Income tax slab</span>' +
            '<button class="ab-pill ab-btn-sm" type="button" data-slab="0" aria-pressed="true">0%</button>' +
            '<button class="ab-pill ab-btn-sm" type="button" data-slab="10" aria-pressed="false">10%</button>' +
            '<button class="ab-pill ab-btn-sm" type="button" data-slab="20" aria-pressed="false">20%</button>' +
            '<button class="ab-pill ab-btn-sm" type="button" data-slab="30" aria-pressed="false">30%</button>' +
          '</div>' +
          '<div class="ab-fd-calc"><div class="ab-stack">' +
            '<div id="fdFields"></div>' +
            '<div class="ab-field"><label for="fdPayout">Interest payout</label><select class="ab-select" id="fdPayout"><option value="cumulative">Cumulative (reinvested, quarterly compound)</option><option value="monthly">Monthly payout (simple interest)</option><option value="quarterly">Quarterly payout (simple interest)</option></select></div>' +
            '<p class="ab-small ab-muted" id="fdProductNote"></p>' +
          '</div>' +
          '<div class="ab-result-big" id="fdResultBig">—</div>' +
          '</div>' +
          '<div class="ab-result-rows" id="fdResultRows"></div>' +
          '<div id="fdTds" style="margin-top:12px"></div>' +
        '</div>' +
        '<div class="ab-card ab-chart-card"><div class="ab-between"><h3 class="ab-card-title">Compounding growth</h3><span class="ab-small ab-muted" id="fdGrowthNote"></span></div>' +
          '<div class="ab-chart ab-growth" style="height:190px"><canvas id="fdGrowth" role="img" aria-label="Deposit growth over tenure"></canvas></div>' +
          '<div class="ab-legend"><span><i style="background:var(--ab-teal)"></i>Maturity value</span><span><i style="background:var(--ab-indigo)"></i>Principal invested</span></div>' +
          '<p class="ab-small ab-muted">FD and RD interest is compounded quarterly at rate ÷ 4. Payout modes pay simple interest and return the principal at maturity.</p>' +
        '</div>' +
      '</div></section>' +

      '<section class="ab-section" aria-labelledby="fdLadderTitle"><div class="ab-between"><div><h3 class="ab-card-title" id="fdLadderTitle">Smart FD laddering</h3><span class="ab-card-note">Split the deposit across staggered maturities so one rung unlocks every year instead of locking everything at once</span></div>' +
        '<div class="ab-row" style="gap:8px"><button class="ab-pill ab-btn-sm" type="button" data-ladder="3" aria-pressed="false">3 rungs · 1/3/5 yrs</button><button class="ab-pill ab-btn-sm" type="button" data-ladder="5" aria-pressed="true">5 rungs · 1-5 yrs</button></div></div>' +
        '<div id="fdLadder" style="margin-top:10px"></div></section>' +

      '<section class="ab-section" aria-labelledby="fdMatrixTitle"><div class="ab-between"><div><h3 class="ab-card-title" id="fdMatrixTitle">Rate comparison matrix</h3><span class="ab-card-note">Indicative card rates by institution · click a column to sort · select up to 3 to compare</span></div><span class="ab-badge ab-badge-neutral" id="fdCount"></span></div>' +
        '<div class="ab-row" style="margin-top:12px"><div class="ab-pills" id="fdCatPills"></div></div>' +
        '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table" id="fdMatrix"><thead></thead><tbody></tbody></table></div>' +
        '<div class="ab-pager" id="fdPager"></div>' +
        '<div class="ab-comparebar"><span id="fdCompareText">Compare deposits (0/3)</span><div class="ab-row"><button class="ab-btn ab-btn-sm" type="button" id="fdCompareClear">Clear</button><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" id="fdCompareOpen">Compare side by side</button></div></div>' +
      '</section>' +

      '<section class="ab-section" aria-labelledby="fdFaqTitle"><div class="ab-between"><h3 class="ab-card-title" id="fdFaqTitle">Deposit rules, in plain terms</h3><span class="ab-small ab-muted">Statutory facts · RBI / Income-tax / DICGC</span></div><div class="ab-faq" id="fdFaq"></div></section>' +
      '<p class="ab-disclaimer">Indicative rates are modelled by lender category for education, not live quotes. DICGC insurance covers up to ₹5 lakh per depositor per bank (not NBFC deposits). TDS is an estimate — confirm with your bank or CA.</p>';

    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };

    function renderHighlights() {
      var all = banks.map(function (b) { return { b: b, r: M.fdRates(b, 'general') }; });
      function best(list, key) {
        return list.slice().sort(function (a, b) { return (b.r[key] || 0) - (a.r[key] || 0); })[0];
      }
      function cat(c) { return all.filter(function (x) { return x.b.category === c; }); }
      function logo(x) { var u = FD_LOGOS[x.b.id]; if (u) return '<img class="fd-fan-logo" src="' + u + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-b="' + esc(x.b.id) + '">'; return B ? B.html({ domain: x.b.logo_domain || x.b.domain, name: x.b.name, color: x.b.brand_color, size: 72 }) : ''; }
      // One card per record the model can actually rank — no card claims a best-of that another card already holds.
      var picks = [
        { label: 'Highest special-tenure rate', x: best(all, 'special'), key: 'special', foot: 'Special tenure' },
        { label: 'Best 1-year FD', x: best(all, 'y1'), key: 'y1', foot: '12-month maturity' },
        { label: 'Best 3-year FD', x: best(all, 'y3'), key: 'y3', foot: '36-month maturity' },
        { label: 'Best 5-year tax-saver FD', x: best(cat('psb').concat(cat('private'), cat('sfb')), 'y5'), key: 'y5', foot: 'Sec 80C · 5-year lock-in', badge: '80C' },
        { label: 'Top small finance bank FD', x: best(cat('sfb'), 'special'), key: 'special', foot: 'Small finance bank' },
        { label: 'Top NBFC deposit rate', x: best(cat('nbfc'), 'special'), key: 'special', foot: 'Not DICGC insured', badge: 'NBFC' }
      ].filter(function (p) { return p.x; }).map(function (p) {
        return {
          label: p.label, bank: p.x.b.name, metric: C.pct(p.x.r[p.key], 2), unit: 'p.a.',
          sub: '', foot: p.foot,
          badge: p.badge || M.CAT_SHORT[p.x.b.category] || 'Bank', acc: p.x.b.brand_color || '#1E3A8A', logo: logo(p.x)
        };
      });
      picks.push({ label: 'DICGC insurance shield', bank: '₹5 lakh cover', metric: '₹5,00,000', unit: 'per depositor', sub: 'Per depositor, per bank — NBFC deposits are not covered', foot: 'DICGC · banks only', badge: 'Safety', acc: '#0F766E', logo: '' });

      $('#fdHighlights').innerHTML = picks.map(function (c, i) {
        return '<article class="fd-fan-card" data-i="' + i + '" style="--fd-acc:' + esc(c.acc) + '" role="group" aria-roledescription="pick" aria-label="' +
          esc(c.label + ' — ' + c.bank + ', ' + c.metric + ' ' + c.unit) + '">' +
          '<div class="fd-fan-top"><span class="fd-fan-badge">' + esc(c.badge) + '</span></div>' +
          '<div class="fd-fan-mid">' + (c.logo ? '<span class="fd-fan-mark">' + c.logo + '</span>' : '') +
            '<p class="fd-fan-label">' + esc(c.label) + '</p>' +
            '<div class="fd-fan-metric">' + esc(c.metric) + '<span>' + esc(c.unit) + '</span></div>' +
            '<strong class="fd-fan-name">' + esc(c.bank) + '</strong>' +
            (c.sub ? '<p class="fd-fan-sub">' + esc(c.sub) + '</p>' : '') + '</div>' +
          '<div class="fd-fan-foot"><span>' + esc(c.foot) + '</span></div></article>';
      }).join('');
      if (B) {
        B.hydrate(el);
        // any failed R2 logo image swaps to the BankLogo monogram chain
        $$('#fdHighlights img.fd-fan-logo').forEach(function (img) {
          img.addEventListener('error', function () {
            var b = banks.filter(function (x) { return x.id === img.getAttribute('data-b'); })[0]; if (!b) return;
            var sp = document.createElement('span');
            sp.innerHTML = B.html({ domain: b.logo_domain || b.domain, name: b.name, color: b.brand_color, size: 72 });
            if (img.parentNode) img.parentNode.replaceChild(sp.firstChild, img);
            B.hydrate(img.parentNode || el);
          });
        });
      }
      // Square-canvas logos (e.g. a 250x250 SVG with a thin wordmark band) render tiny under object-fit,
      // so each mark is cropped to its own ink bounding box. Same-origin assets only; any failure is silent.
      $$('#fdHighlights img.fd-fan-logo').forEach(function (img) {
        function fit() {
          var w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h || w > 1400 || h > 1400) return;
          try {
            var c = document.createElement('canvas'); c.width = w; c.height = h;
            var cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
            var px = cx.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
            for (var y = 0; y < h; y++) {
              for (var x = 0; x < w; x++) {
                if (px[(y * w + x) * 4 + 3] < 12) continue;
                if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
              }
            }
            if (x1 < 0) return;
            var t = y0 / h, b = (h - 1 - y1) / h, l = x0 / w, r = (w - 1 - x1) / w;
            if (t + b + l + r < 0.08) return; // barely padded: leave the asset as drawn
            img.style.setProperty('object-view-box', 'inset(' + (t * 100).toFixed(1) + '% ' + (r * 100).toFixed(1) + '% ' + (b * 100).toFixed(1) + '% ' + (l * 100).toFixed(1) + '%)');
          } catch (e) {}
        }
        if (img.complete && img.naturalWidth) fit(); else img.addEventListener('load', fit, { once: true });
      });
      mountFan(picks);
    }

    // Fan deck (reference: 21st.dev Card Fan Carousel): every card stays in the DOM and pivots around
    // the centred pick — one step right un-centres the old pick and centres the next. Arrows, dots,
    // side-card clicks, arrow keys and swipe all just move which card is upright.
    function mountFan(cards) {
      var stage = $('#fdHighlights'), wrap = $('#fdFan'), dots = $('#fdFanDots'), live = $('#fdFanLive');
      var cardEls = Array.prototype.slice.call(stage.children);
      var n = cards.length, idx = 0, lastSwipe = 0;

      dots.innerHTML = cards.map(function (c, i) {
        return '<button class="fd-fan-dot" type="button" data-i="' + i + '" aria-label="' + esc(c.label + ' — ' + c.bank + ', ' + c.metric + ' ' + c.unit) + '"></button>';
      }).join('');
      var dotEls = Array.prototype.slice.call(dots.children);

      function apply() {
        var W = cardEls[0].offsetWidth || 320, H = cardEls[0].offsetHeight || 400, TOP = 16;
        var tight = stage.offsetWidth < 720;
        var spacing = Math.round(W * (tight ? 0.30 : 0.36));
        var angle = tight ? 6 : 8, arc = tight ? 10 : 14;
        var bottom = 0;
        cardEls.forEach(function (cardEl, i) {
          var d = ((i - idx) % n + n) % n;
          if (d > n / 2) d -= n;
          var ad = Math.abs(d);
          var scale = Math.max(0.78, 1 - ad * 0.072), ty = Math.pow(ad, 1.45) * arc;
          cardEl.style.zIndex = String(50 - Math.round(ad * 10));
          cardEl.style.transform = 'translate3d(' + (d * spacing) + 'px,' + ty.toFixed(1) + 'px,0) rotate(' + (d * angle) + 'deg) scale(' + scale.toFixed(3) + ')';
          cardEl.classList.toggle('is-active', d === 0);
          // Stage height from the target geometry: measuring the DOM
          // mid-transition returns the previous frame, so it is computed instead.
          var r = d * angle * Math.PI / 180, cy = Math.cos(r), sy = Math.sin(r), hw = W / 2;
          bottom = Math.max(bottom, TOP + 1.25 * H + ty + scale * Math.max(hw * sy - 1.25 * H * cy, -hw * sy - 1.25 * H * cy, hw * sy - 0.25 * H * cy, -hw * sy - 0.25 * H * cy));
        });
        stage.style.height = Math.ceil(bottom + 4) + 'px';
        dotEls.forEach(function (b, i) { if (i === idx) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
        var c = cards[idx];
        live.textContent = 'Pick ' + (idx + 1) + ' of ' + n + ': ' + c.label + ' — ' + c.bank + ', ' + c.metric + ' ' + c.unit;
      }
      function go(step) { idx = ((idx + step) % n + n) % n; apply(); }
      function show(i) { if (i !== idx) { idx = i; apply(); } }

      Array.prototype.forEach.call(wrap.querySelectorAll('[data-step]'), function (b) {
        b.addEventListener('click', function () { go(Number(b.getAttribute('data-step'))); });
      });
      dots.addEventListener('click', function (e) {
        var b = e.target.closest('.fd-fan-dot');
        if (b) show(Number(b.getAttribute('data-i')));
      });
      stage.addEventListener('click', function (e) {
        if (Date.now() - lastSwipe < 250) return;
        var card = e.target.closest('.fd-fan-card');
        if (card) show(Number(card.getAttribute('data-i')));
      });
      stage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
        else if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
        else if (e.key === 'Home') { show(0); e.preventDefault(); }
        else if (e.key === 'End') { show(n - 1); e.preventDefault(); }
      });
      // Swipe steps the deck; a tap without movement stays a card click.
      var downX = null;
      stage.addEventListener('pointerdown', function (e) { downX = e.clientX; });
      stage.addEventListener('pointerup', function (e) {
        if (downX === null) return;
        var dx = e.clientX - downX; downX = null;
        if (Math.abs(dx) > 40) { lastSwipe = Date.now(); go(dx < 0 ? 1 : -1); }
      });
      stage.addEventListener('pointercancel', function () { downX = null; });
      var rz;
      root.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(apply, 150); });
      apply();
    }

    function renderFields() {
      var box = $('#fdFields');
      if (st.product === 'rd') {
        box.innerHTML = '<div class="ab-field"><label for="fdRdMonthly">Monthly deposit (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="fdRdMonthly" type="number" min="500" step="500" value="' + st.rdMonthly + '"></div></div>' +
          '<div class="ab-field"><label for="fdRdMonths">Tenure (months)</label><div class="ab-input-group"><input class="ab-input" id="fdRdMonths" type="number" min="6" max="120" step="3" value="' + st.rdMonths + '"><span class="ab-suffix">mo</span></div></div>';
        $('#fdPayout').disabled = true; $('#fdPayout').value = 'cumulative';
        $('#fdProductNote').textContent = 'RD: each monthly instalment compounds quarterly for the months it stays invested. Minimum shown is 6 months.';
      } else {
        box.innerHTML = '<div class="ab-field"><label for="fdAmount">' + (st.product === 'taxsaver' ? 'Deposit amount (₹) — max ₹1.5 lakh for 80C' : 'Deposit amount (₹)') + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="fdAmount" type="number" min="1000" step="5000" value="' + st.amount + '"></div></div>' +
          '<div class="ab-field"><label for="fdYears">Tenure (years)</label><div class="ab-input-group"><input class="ab-input" id="fdYears" type="number" min="' + (st.product === 'taxsaver' ? 5 : 1) + '" max="20" step="1" value="' + (st.product === 'taxsaver' ? Math.max(5, st.years) : st.years) + '"' + (st.product === 'taxsaver' ? ' disabled' : '') + '><span class="ab-suffix">yrs</span></div></div>';
        $('#fdPayout').disabled = st.product === 'taxsaver';
        if (st.product === 'taxsaver') $('#fdPayout').value = 'cumulative'; else $('#fdPayout').value = st.payout;
        $('#fdProductNote').textContent = st.product === 'taxsaver' ? 'Tax-Saver FD has a 5-year lock-in and qualifies for Sec 80C deduction up to ₹1.5 lakh (old regime).' : 'FD cumulative uses quarterly compounding; monthly/quarterly payout pays simple interest.';
      }
    }

    function updateGrowth(res) {
      var col = themeColors();
      var labels = [], vals = [], principal = [];
      if (st.product === 'rd') {
        var months = st.rdMonths, maxY = Math.max(1, Math.ceil(months / 12));
        for (var y = 1; y <= maxY; y++) {
          var m = Math.min(months, y * 12);
          var r = D.rdMaturity(st.rdMonthly, res.rate, m);
          labels.push('Year ' + y); vals.push(Math.round(r.maturity)); principal.push(Math.round(r.invested));
        }
      } else {
        var yrs = res.years, rate = res.rate;
        var maxYr = Math.max(1, Math.round(yrs));
        for (var yy = 1; yy <= maxYr; yy++) {
          var f = D.fdMaturity(st.amount, rate, yy);
          labels.push('Year ' + yy); vals.push(Math.round(f.maturity)); principal.push(st.amount);
        }
      }
      if (!root.Chart) return;
      if (growthChart) growthChart.destroy();
      var cv = document.getElementById('fdGrowth');
      if (!cv) return;
      growthChart = new root.Chart(cv, { type: 'line', data: { labels: labels, datasets: [
        { label: 'Maturity value', data: vals, borderColor: col.teal, backgroundColor: 'rgba(13,148,136,.16)', fill: true, tension: .3, pointRadius: 2, borderWidth: 2 },
        { label: 'Principal invested', data: principal, borderColor: col.indigo, borderDash: [5, 4], fill: false, tension: .2, pointRadius: 0, borderWidth: 1.5 }
      ] }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + inr(c.raw); } } } }, scales: { x: { grid: { display: false }, ticks: { color: col.muted, font: { size: 10 } } }, y: { grid: { color: col.grid }, ticks: { color: col.muted, font: { size: 10 }, callback: function (v) { return '₹' + (v >= 100000 ? (v / 100000).toFixed(1) + 'L' : (v / 1000).toFixed(0) + 'k'); } } } } } });
    }

    function updateCalc() {
      var res = calcResult();
      $('#fdRateTag').textContent = 'Indicative ' + C.pct(res.rate, 2) + ' · ' + (st.citizen === 'super' ? 'Super Senior' : st.citizen === 'senior' ? 'Senior' : 'General');
      C.animateNumber($('#fdResultBig'), res.maturity, function (v) { return inr(v); });
      var rows = '<div><span>' + (res.payout === 'cumulative' ? 'Maturity value' : 'Principal returned at maturity') + '</span><span>' + inr(res.payout === 'cumulative' ? res.maturity : res.maturity) + '</span></div>' +
        '<div><span>Interest earned</span><span class="ab-pos">' + inr(res.interest) + '</span></div>' +
        '<div><span>Effective annualised yield</span><span>' + C.pct(res.yieldPct, 2) + '</span></div>' +
        '<div><span>Amount invested</span><span>' + inr(res.principal) + '</span></div>' +
        (res.payout !== 'cumulative' ? '<div><span>' + (res.payout === 'monthly' ? 'Monthly' : 'Quarterly') + ' payout</span><span>' + inr(res.payoutPerPeriod) + '</span></div>' : '') +
        (st.slab > 0 ? (function () { var pt = D.postTax(res.principal, res.interest, res.years, st.slab / 100); return '<div><span>Post-tax interest @ ' + st.slab + '% slab</span><span>' + inr(pt.netInterest) + '</span></div><div><span>Post-tax net yield</span><span class="ab-pos">' + C.pct(pt.netYieldPct, 2) + '</span></div>'; })() : '');
      $('#fdResultRows').innerHTML = rows;
      $('#fdGrowthNote').textContent = res.kind + ' · ' + C.pct(res.rate, 2) + ' p.a. · ' + (st.product === 'rd' ? st.rdMonths + ' months' : res.years + ' years');
      var annualInterest = res.payout === 'cumulative' ? res.interest / Math.max(1, st.product === 'rd' ? st.rdMonths / 12 : res.years) : res.principal * res.rate / 100;
      var t = D.tdsInfo(annualInterest, isSenior());
      $('#fdTds').innerHTML = '<div class="ab-desk-status ab-small" style="font-weight:600">Section 194A TDS estimator</div>' +
        '<div class="ab-result-rows" style="margin-top:6px"><div><span>Estimated annual interest</span><span>' + inr(annualInterest) + '</span></div>' +
        '<div><span>Threshold (' + (isSenior() ? 'senior 60+' : 'general') + ')</span><span>' + inr(t.threshold) + '</span></div>' +
        '<div><span>TDS @ 10% (PAN furnished)</span><span class="' + (t.applicable ? 'ab-neg' : '') + '">' + inr(t.tds10) + '</span></div></div>' +
        '<div class="ab-alert' + (t.applicable ? '' : ' ab-alert-teal') + '" style="margin-top:8px"><span>' + esc(t.note) + '</span></div>';
      updateGrowth(res);
      renderLadder(res);
    }

    // FD laddering: split st.amount across rungs at this category's tenure rates (2Y/4Y interpolated from 1/3/5).
    function renderLadder(res) {
      var host = $('#fdLadder'); if (!host) return;
      if (st.product === 'rd' || res.kind !== 'FD') { host.innerHTML = '<p class="ab-small ab-muted">Laddering applies to lump-sum FDs — switch to the Fixed Deposit mode to plan a ladder.</p>'; return; }
      var cat = st.category === 'all' ? 'private' : st.category;
      var fr = M.fdRates({ id: 'calc-' + cat, category: cat }, tier());
      var ratesByYear = st.ladderRungs === 3
        ? { 1: fr.y1, 3: fr.y3, 5: fr.y5 }
        : { 1: fr.y1, 2: (fr.y1 + fr.y3) / 2, 3: fr.y3, 4: (fr.y3 + fr.y5) / 2, 5: fr.y5 };
      var L = D.ladder(st.amount, ratesByYear);
      if (!L.rungs.length) { host.innerHTML = ''; return; }
      var maxM = Math.max.apply(null, L.rungs.map(function (r) { return r.maturity; }));
      host.innerHTML = '<div class="ab-result-rows"><div><span>Split across ' + L.rungs.length + ' rungs (' + L.rungs.map(function (r) { return r.years + 'y'; }).join(' / ') + ')</span><span>' + inr(st.amount) + '</span></div>' +
        '<div><span>Total maturity (all rungs)</span><span class="ab-pos">' + inr(L.totalMaturity) + '</span></div>' +
        '<div><span>Blended annualised yield (to last rung)</span><span>' + C.pct(L.blendedYieldPct, 2) + '</span></div>' +
        '<div><span>Liquidity unlocked</span><span>1 rung of ~' + inr(L.rungs[0].amount) + ' matures every ' + (st.ladderRungs === 5 ? 'year' : '1-2 years') + '</span></div></div>' +
        '<div class="ab-stack" style="margin-top:8px">' + L.rungs.map(function (r) {
          var w = Math.round((r.maturity / maxM) * 100);
          return '<div class="ab-mini-row"><span class="ab-small" style="min-width:118px">' + r.years + '-year rung · ' + C.pct(r.rate, 2) + '</span><span class="ab-mini-bar" aria-hidden="true"><i style="width:' + w + '%"></i></span><strong class="ab-small">' + inr(r.maturity) + '</strong></div>';
        }).join('') + '</div>' +
        '<p class="ab-small ab-muted" style="margin-top:6px">2-year and 4-year rung rates are interpolated from the 1/3/5-year indicative card rates. Compare with a single ' + st.years + '-year FD: ' + inr(res.maturity) + ' locked for the full tenure.</p>';
    }

    function renderPills() {
      var counts = { all: banks.length }; banks.forEach(function (b) { counts[b.category] = (counts[b.category] || 0) + 1; });
      var pills = [['all', 'All'], ['psb', 'PSU'], ['private', 'Private'], ['sfb', 'SFB'], ['nbfc', 'NBFC'], ['rrb', 'RRB']];
      $('#fdCatPills').innerHTML = pills.map(function (p) { return '<button class="ab-pill" type="button" data-fdcat="' + p[0] + '" aria-pressed="' + (st.category === p[0]) + '">' + p[1] + ' (' + (counts[p[0]] || 0) + ')</button>'; }).join('');
    }

    function matrixData() {
      var list = banks.map(function (b) { return { b: b, r: M.fdRates(b, tier()) }; });
      if (st.category !== 'all') list = list.filter(function (x) { return x.b.category === st.category; });
      var key = st.sortKey, dir = st.sortDir === 'asc' ? 1 : -1;
      list.sort(function (a, b) {
        var va = key === 'name' ? a.b.name.toLowerCase() : key === 'category' ? a.b.category : a.r[key];
        var vb = key === 'name' ? b.b.name.toLowerCase() : key === 'category' ? b.b.category : b.r[key];
        if (va < vb) return -1 * dir; if (va > vb) return 1 * dir; return a.b.name.localeCompare(b.b.name);
      });
      return list;
    }

    function renderMatrix() {
      st.compare = st.compare.filter(function (id) { return banks.some(function (b) { return b.id === id; }); });
      var list = matrixData(), maxRate = 0; list.forEach(function (x) { if (x.r.special > maxRate) maxRate = x.r.special; });
      var per = 10, pages = Math.max(1, Math.ceil(list.length / per)); st.page = Math.min(st.page, pages);
      var slice = list.slice((st.page - 1) * per, st.page * per);
      function th(key, label) { var arrow = st.sortKey === key ? (st.sortDir === 'asc' ? ' ↑' : ' ↓') : ''; return '<button class="ab-th-btn" type="button" data-sort="' + key + '">' + label + arrow + '</button>'; }
      el.querySelector('#fdMatrix thead').innerHTML = '<tr><th>' + th('name', 'Institution') + '</th><th>Cover</th><th class="ab-right">' + th('y1', '1Y') + '</th><th class="ab-right">' + th('y3', '3Y') + '</th><th class="ab-right">' + th('y5', '5Y') + '</th><th class="ab-right">' + th('special', 'Special max') + '</th><th class="ab-right">Compare</th></tr>';
      el.querySelector('#fdMatrix tbody').innerHTML = slice.map(function (x) {
        var b = x.b, r = x.r, checked = st.compare.indexOf(b.id) > -1, dis = !checked && st.compare.length >= 3;
        var logo = B ? B.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: 28 }) : '';
        var cover = b.category === 'nbfc' ? '<span class="ab-badge ab-badge-amber">NBFC · not DICGC</span>' : '<span class="ab-badge ab-badge-teal">DICGC ₹5L</span>';
        var strength = Math.round((r.special / Math.max(1, maxRate)) * 100);
        return '<tr><td><div class="ab-row" style="gap:8px;flex-wrap:nowrap">' + logo + '<div style="min-width:0"><strong style="display:block;font-size:13px;white-space:normal">' + esc(b.name) + '</strong><span class="ab-small ab-muted">' + esc(M.CAT_SHORT[b.category]) + '</span></div></div></td>' +
          '<td>' + cover + '</td><td class="ab-right">' + C.pct(r.y1, 2) + '</td><td class="ab-right">' + C.pct(r.y3, 2) + '</td><td class="ab-right">' + C.pct(r.y5, 2) + '</td>' +
          '<td class="ab-right ab-strength"><strong class="ab-rate-pill">' + C.pct(r.special, 2) + '</strong><span class="ab-mini-bar" aria-hidden="true"><i style="width:' + strength + '%"></i></span></td>' +
          '<td class="ab-right"><label class="ab-compare"><input type="checkbox" data-cmp="' + b.id + '"' + (checked ? ' checked' : '') + (dis ? ' disabled' : '') + ' aria-label="Select ' + esc(b.name) + ' for comparison"></label></td></tr>';
      }).join('');
      if (B) B.hydrate(el);
      $('#fdCount').textContent = list.length + ' institutions';
      var pager = $('#fdPager'); pager.innerHTML = '';
      function btn(label, page, cur, dis) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cur) b.setAttribute('aria-current', 'page'); b.disabled = !!dis; if (!dis && page !== st.page) b.addEventListener('click', function () { st.page = page; renderMatrix(); }); pager.appendChild(b); }
      btn('Prev', st.page - 1, false, st.page <= 1);
      for (var p = 1; p <= pages; p++) { if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) btn(String(p), p, p === st.page, false); else if (p === 2 || p === pages - 1) { var sp = document.createElement('span'); sp.className = 'ab-muted'; sp.textContent = '…'; pager.appendChild(sp); } }
      btn('Next', st.page + 1, false, st.page >= pages);
      renderCompareBar();
    }

    function renderCompareBar() {
      $('#fdCompareText').textContent = 'Compare deposits (' + st.compare.length + '/3)';
      $('#fdCompareOpen').disabled = st.compare.length < 2;
      $('#fdCompareClear').disabled = !st.compare.length;
    }

    function compareItems() { return st.compare.map(function (id) { return banks.filter(function (b) { return b.id === id; })[0]; }).filter(Boolean).map(function (b) { return { b: b, r: M.fdRates(b, tier()) }; }); }

    function openCompare() {
      var items = compareItems(); if (items.length < 2) { C.toast('Select at least 2 institutions to compare'); return; }
      var html = '<div class="ab-compare-grid">' + items.map(function (x) {
        var b = x.b, r = x.r;
        var logo = B ? B.html({ domain: b.logo_domain || b.domain, name: b.name, color: b.brand_color, size: 36 }) : '';
        return '<div class="ab-compare-col"><div class="ab-profile-logo">' + logo + '<div><h3 style="font-size:16px">' + esc(b.name) + '</h3><span class="ab-small ab-muted">' + esc(M.CAT_SHORT[b.category]) + '</span></div></div>' +
          '<dl><dt>Cover</dt><dd>' + (b.category === 'nbfc' ? 'Not DICGC' : 'DICGC ₹5L') + '</dd><dt>1 year</dt><dd>' + C.pct(r.y1, 2) + '</dd><dt>3 years</dt><dd>' + C.pct(r.y3, 2) + '</dd><dt>5 years</dt><dd>' + C.pct(r.y5, 2) + '</dd><dt>Special max</dt><dd>' + C.pct(r.special, 2) + '</dd><dt>Eff. yield (special)</dt><dd>' + C.pct(M.fdEffectiveYield(r.special), 2) + '</dd></dl></div>';
      }).join('') + '</div><p class="ab-disclaimer">Indicative rates for ' + (st.citizen === 'super' ? 'super senior' : st.citizen === 'senior' ? 'senior citizen' : 'general') + ' depositors; verify current card rates and terms with each institution before booking.</p><div class="ab-row" style="justify-content:flex-end"><button class="ab-btn ab-btn-sm" type="button" id="fdComparePdf">Export PDF</button></div>';
      C.openModal(el, C.modalShell('Compare deposits', html));
      C.wireCloseButtons(el);
      if (B) B.hydrate(el);
    }

    var FAQ_QA = [
      { q: 'How is FD maturity value calculated?',
        a: 'Indian banks compound cumulative fixed deposits quarterly: maturity = P × (1 + r/400)^(4 × years), where r is the annual rate. The calculator above applies exactly this formula, and the effective annualised yield it shows annualises the quarterly-compounded result so you can compare tenures fairly.' },
      { q: 'When does TDS apply on FD interest?',
        a: 'Under Section 194A, a bank deducts TDS once your total interest from all its branches crosses ₹50,000 per financial year for general depositors, or ₹1,00,000 for senior citizens (60+) — limits raised by Budget 2025 with effect from 1 April 2025. TDS is 10% when PAN is furnished and 20% without PAN. Interest from company and NBFC deposits attracts TDS above ₹10,000 a year.' },
      { q: 'What are Form 15G and Form 15H?',
        a: 'They are self-declarations you submit to the bank so it does not deduct TDS when your total income is below the taxable limit. Form 15G is for general depositors below 60; Form 15H is for senior citizens. Filing them does not remove your tax liability — interest is still taxable as income.' },
      { q: 'What does DICGC insurance actually cover?',
        a: 'The Deposit Insurance and Credit Guarantee Corporation insures up to ₹5 lakh per depositor per bank, covering principal plus accrued interest, at commercial banks including public-sector, private, small-finance and regional rural banks. Deposits with NBFCs and housing finance companies are not covered by DICGC.' },
      { q: 'What is a 5-year tax-saver FD?',
        a: 'A tax-saver fixed deposit has a 5-year lock-in and qualifies for a Section 80C deduction of up to ₹1.5 lakh per year under the old tax regime. Premature withdrawal and loans against it are not permitted, and the interest earned is fully taxable at your slab rate.' }
    ];
    function renderFaq() {
      var host = $('#fdFaq'); if (!host) return;
      host.innerHTML = FAQ_QA.map(function (x) {
        return '<details class="ab-faq-item"><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>';
      }).join('');
    }
    function injectFanCss() {
      if (document.getElementById('sh-fd-fan-css')) return;
      var st = document.createElement('style'); st.id = 'sh-fd-fan-css';
      // White deck: the card face stays paper-white in both themes, the institution's brand colour lives in the
      // rim and the badge tint only, so every text pair is ink-on-white and nothing depends on the brand hue.
      st.textContent = '#bankingDash .fd-fan{position:relative;margin-top:14px}' +
        '#bankingDash .fd-fan-stage{position:relative;height:400px;overflow-x:clip}' +
        '#bankingDash .fd-fan-stage:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:6px;border-radius:20px}' +
        '#bankingDash .fd-fan-card{position:absolute;top:16px;left:0;right:0;margin:0 auto;width:320px;height:400px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:22px;border-radius:24px;overflow:hidden;cursor:pointer;text-align:center;color:#0F172A;transform-origin:50% 125%;will-change:transform;' +
          'background:#fff;' +
          'box-shadow:0 10px 22px -14px rgba(15,23,42,.4),0 0 18px -10px rgba(15,23,42,.34),inset 0 0 0 1px #B7C5D6;' +
          'transition:transform .6s cubic-bezier(.22,1.15,.36,1),box-shadow .4s ease}' +
        '#bankingDash .fd-fan-card.is-active{cursor:default;box-shadow:0 24px 44px -22px rgba(15,23,42,.46),inset 0 0 0 1px color-mix(in srgb,var(--fd-acc,#1E3A8A) 46%,#D3DCE8)}' +
        '#bankingDash .fd-fan-top{position:relative;display:flex;justify-content:center}' +
        '#bankingDash .fd-fan-badge{font-size:10.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;padding:5px 11px;border-radius:999px;background:color-mix(in srgb,var(--fd-acc,#1E3A8A) 10%,#fff);border:1px solid color-mix(in srgb,var(--fd-acc,#1E3A8A) 26%,#fff);color:#0F172A}' +
        '#bankingDash .fd-fan-mark{display:flex;align-items:center;justify-content:center;width:124px;height:84px;margin:8px auto 10px}' +
        '#bankingDash .fd-fan-logo{width:100%;height:100%;object-fit:contain;display:block}' +
        '#bankingDash .fd-fan-mid{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%}' +
        '#bankingDash .fd-fan-label{margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#64748B}' +
        '#bankingDash .fd-fan-metric{font-family:var(--ab-serif);font-size:44px;font-weight:700;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}' +
        '#bankingDash .fd-fan-metric span{margin-left:6px;font-family:var(--ab-sans);font-size:13px;font-weight:600;letter-spacing:0;color:#64748B}' +
        '#bankingDash .fd-fan-name{display:block;margin-top:14px;font-size:18px;font-weight:700;line-height:1.25}' +
        '#bankingDash .fd-fan-sub{margin:4px 0 0;font-size:12.5px;line-height:1.45;color:#475569}' +
        '#bankingDash .fd-fan-foot{position:relative;width:100%;padding-top:14px;border-top:1px solid #E6EBF2;font-size:12px;font-weight:600;letter-spacing:.02em;color:#475569}' +
        // Side cards are card backs: the fan only shows the white face and its rim, never half-cut text.
        '#bankingDash .fd-fan-card:not(.is-active) .fd-fan-top,#bankingDash .fd-fan-card:not(.is-active) .fd-fan-mid,#bankingDash .fd-fan-card:not(.is-active) .fd-fan-foot{visibility:hidden}' +
        // Side cards stay readable (no blank backs): their logo/label/rate/footer remain visible.
        '#bankingDash .fd-fan-ctl{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:20px}' +
        '#bankingDash .fd-fan-btn{width:42px;height:42px;border-radius:50%;border:1px solid var(--ab-border-strong);background:var(--ab-card);color:var(--ab-text);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:border-color .2s,color .2s}' +
        '#bankingDash .fd-fan-btn:hover{border-color:var(--ab-indigo);color:var(--ab-indigo)}' +
        '#bankingDash .fd-fan-dots{display:flex;align-items:center;gap:2px;padding:6px 10px;border-radius:999px;border:1px solid var(--ab-border);background:var(--ab-card)}' +
        '#bankingDash .fd-fan-dot{position:relative;width:24px;height:24px;padding:0;border:0;background:transparent;cursor:pointer}' +
        '#bankingDash .fd-fan-dot::after{content:"";position:absolute;inset:0;margin:auto;width:8px;height:8px;border-radius:999px;background:color-mix(in srgb,var(--ab-muted) 45%,transparent);transition:width .3s ease,background .2s}' +
        '#bankingDash .fd-fan-dot:hover::after{background:var(--ab-muted)}' +
        '#bankingDash .fd-fan-dot[aria-current]::after{width:22px;background:var(--ab-text)}' +
        '#bankingDash .fd-fan-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
        '@media (max-width:640px){#bankingDash .fd-fan-card{width:min(262px,74vw);height:356px;padding:18px}' +
          '#bankingDash .fd-fan-metric{font-size:34px}' +
          '#bankingDash .fd-fan-name{font-size:16px}' +
          '#bankingDash .fd-fan-mark{width:96px;height:66px;margin:6px auto 8px}}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash .fd-fan-card{transition:none}}';
      document.head.appendChild(st);
    }

    function injectFaqCss() {
      if (document.getElementById('sh-fd-faq-css')) return;
      var st = document.createElement('style'); st.id = 'sh-fd-faq-css';
      st.textContent = '#bankingDash .ab-faq{display:grid;margin-top:8px}' +
        '#bankingDash .ab-faq-item{border-bottom:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item:first-child{border-top:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item summary{cursor:pointer;padding:12px 4px;padding-right:28px;font-weight:600;color:var(--ab-text);list-style:none;position:relative;font-size:14px}' +
        '#bankingDash .ab-faq-item summary::-webkit-details-marker{display:none}' +
        '#bankingDash .ab-faq-item summary::after{content:"+";position:absolute;right:4px;top:50%;transform:translateY(-50%);color:var(--ab-muted);font-weight:600}' +
        '#bankingDash .ab-faq-item[open] summary::after{content:"−"}' +
        '#bankingDash .ab-faq-item p{margin:0 0 12px;padding:0 4px;color:var(--ab-muted);font-size:13px;line-height:1.6}' +
        '#bankingDash .ab-mini-row{display:flex;align-items:center;gap:10px}' +
        '#bankingDash .ab-mini-row .ab-mini-bar{flex:1}';
      document.head.appendChild(st);
    }
    function injectSchema() {
      if (document.getElementById('sh-fd-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'FD & RD Rate Studio — SaralHelp', url: 'https://saralhelp.com/finance/#banking/fd-rd-rates',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Fixed and recurring deposit calculator with quarterly compounding, Section 194A TDS estimator, post-tax yield by slab, FD laddering and an indicative rate comparison across ' + banks.length + ' Indian banks and NBFCs.' },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) {
            return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } };
          }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-fd-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }

    function exportComparePdf() {
      var items = compareItems(); if (!items.length) { C.toast('Select institutions to compare first'); return; }
      var t = C.pdfOpen('Deposit Comparison', 'Depositor tier: ' + (st.citizen === 'super' ? 'Super senior 80+' : st.citizen === 'senior' ? 'Senior citizen 60+' : 'General') + ' · indicative card rates. Verify current rates and terms with each institution before booking. NBFC deposits are not covered by DICGC insurance.');
      if (!t) { C.toast('PDF library unavailable'); return; }
      C.pdfSection(t, 'Indicative rate comparison');
      C.pdfTable(t,
        [{ x: 40, w: 240, label: 'Institution' }, { x: 280, w: 55, label: '1Y', align: 'right' }, { x: 335, w: 55, label: '3Y', align: 'right' }, { x: 390, w: 55, label: '5Y', align: 'right' }, { x: 445, w: 70, label: 'Special max', align: 'right' }, { x: 515, w: 40, label: 'Cover' }],
        items.map(function (x) {
          return [String(x.b.name).slice(0, 34), C.pct(x.r.y1, 2), C.pct(x.r.y3, 2), C.pct(x.r.y5, 2), C.pct(x.r.special, 2), x.b.category === 'nbfc' ? 'NBFC' : 'DICGC'];
        }));
      C.pdfLine(t, 'Depositor tier ' + (st.citizen === 'super' ? 'Super senior 80+' : st.citizen === 'senior' ? 'Senior citizen 60+' : 'General') + '. Rates are indicative card rates as collected by the rate feed; book only after confirming with the institution.', 8.5);
      C.pdfFoot(t);
      t.doc.save('deposit-comparison.pdf');
      C.toast('PDF downloaded');
    }

    // wiring
    el.addEventListener('click', function (e) {
      var prod = e.target.closest && e.target.closest('[data-prod]'); if (prod) { st.product = prod.getAttribute('data-prod'); $$('[data-prod]').forEach(function (b) { b.setAttribute('aria-pressed', b === prod ? 'true' : 'false'); }); renderFields(); updateCalc(); return; }
      var cit = e.target.closest && e.target.closest('[data-citizen]'); if (cit) { st.citizen = cit.getAttribute('data-citizen'); $$('[data-citizen]').forEach(function (b) { b.setAttribute('aria-pressed', b === cit ? 'true' : 'false'); }); renderMatrix(); updateCalc(); return; }
      var slab = e.target.closest && e.target.closest('[data-slab]'); if (slab) { st.slab = Number(slab.getAttribute('data-slab')) || 0; $$('[data-slab]').forEach(function (b) { b.setAttribute('aria-pressed', b === slab ? 'true' : 'false'); }); updateCalc(); return; }
      var lad = e.target.closest && e.target.closest('[data-ladder]'); if (lad) { st.ladderRungs = Number(lad.getAttribute('data-ladder')) || 5; $$('[data-ladder]').forEach(function (b) { b.setAttribute('aria-pressed', b === lad ? 'true' : 'false'); }); updateCalc(); return; }
      if (e.target.closest && e.target.closest('#fdComparePdf')) { exportComparePdf(); return; }
      var cat = e.target.closest && e.target.closest('[data-fdcat]'); if (cat) { st.category = cat.getAttribute('data-fdcat'); st.page = 1; renderPills(); renderMatrix(); updateCalc(); return; }
      var sort = e.target.closest && e.target.closest('[data-sort]'); if (sort) { var k = sort.getAttribute('data-sort'); if (st.sortKey === k) st.sortDir = st.sortDir === 'desc' ? 'asc' : 'desc'; else { st.sortKey = k; st.sortDir = k === 'name' ? 'asc' : 'desc'; } st.page = 1; renderMatrix(); return; }
      if (e.target.closest && e.target.closest('#fdCompareOpen')) { openCompare(); return; }
      if (e.target.closest && e.target.closest('#fdCompareClear')) { st.compare = []; renderMatrix(); return; }
      var anchor = e.target.closest && e.target.closest('.ab-drawer a, .ab-modal a'); if (anchor) { C.closeOverlay(); return; }
      if (e.target.closest && e.target.closest('[data-ab-close]')) { C.closeOverlay(); return; }
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'fdPayout') { st.payout = e.target.value; updateCalc(); return; }
      if (e.target.getAttribute && e.target.getAttribute('data-cmp') !== null) {
        var id = e.target.getAttribute('data-cmp');
        if (e.target.checked) { if (st.compare.length >= 3) { e.target.checked = false; C.toast('You can compare up to 3'); return; } if (st.compare.indexOf(id) < 0) st.compare.push(id); }
        else st.compare = st.compare.filter(function (x) { return x !== id; });
        renderMatrix();
      }
    });
    el.addEventListener('input', function (e) {
      var id = e.target.id;
      if (id === 'fdAmount') { st.amount = Math.max(1000, C.num(e.target.value, st.amount)); if (st.product === 'taxsaver') { st.amount = Math.min(150000, st.amount); e.target.value = st.amount; } updateCalc(); }
      else if (id === 'fdYears') { st.years = C.clamp(Math.round(C.num(e.target.value, st.years)), st.product === 'taxsaver' ? 5 : 1, 20); updateCalc(); }
      else if (id === 'fdRdMonthly') { st.rdMonthly = Math.max(500, C.num(e.target.value, st.rdMonthly)); updateCalc(); }
      else if (id === 'fdRdMonths') { st.rdMonths = C.clamp(Math.round(C.num(e.target.value, st.rdMonths)), 6, 120); updateCalc(); }
    });

    C.initCarousels(el);
    C.onThemeChange(function () { updateCalc(); });
    injectFanCss(); renderHighlights(); renderFields(); renderPills(); renderMatrix(); updateCalc(); renderFaq(); injectFaqCss(); injectSchema();
  }

  root.SHDashboards.fd = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
