/* Dashboard 2 — FD & RD Rates studio.
   Source: wp/dash-fd.js. Deploy to R2 as media/site/dash-fd.vN.js. Mounted inside .ab on #banking/fd-rd-rates.
   v47: FD ladder rebuilt on owner reference "Fixed Deposit Ladder.html" (Apple HIG restraint: bento\n   cards, editable Total Allocation, Maturity Corpus card, bar timeline + detail strip); calculator\n   stays on the Fluent 2 solid-card look (owner reference (5).html).\n   v44: Fluent 2 pass — calculator + ladder rebuilt on Microsoft Fluent 2 tokens (@fluentui/tokens
   values mapped to --f-* CSS vars under .fn-scope, light + dark): Segoe UI, neutral grey ramp,
   brandWeb blue #0f6cbd, 4-8px radii, stroke-based cards with shadow2/4/8, 150-250ms easy-ease
   motion; segmented controls are Fluent outlined tabs, inputs Fluent underline-height
   outlines, sliders 4px track + brand thumb, hero card brand top strip + 56px/600 figure,
   stacked SVG bars brand + grey38, TDS metrics hairline data display, info/warn MessageBar-like
   banners; ladder retinted (Fluent card, brand inspector bar, brand-selected rungs/chips).
   v42: owner "boring, full of AI slop, improve 10000x" pass — Vault & Ledger direction: warm paper
   ledger sheet for parameters (serif title, 2px ink top rule, underline inputs, 30px serif amount,
   2px sliders, full-width segmented), deep pine-ink vault card as the one bold moment (58px serif
   maturity figure, cream palette, emerald-bright interest, hairline stats), hand-built stacked SVG
   growth ledger (ink principal + emerald interest bars per year, dashed grid, last-bar value tag,
   hover titles, grow-in animation) replacing the stock Chart.js line; ladder retinted into the same
   pine/ivory/emerald world (pine inspector strip, serif section title, 26px serif KPI figures).
   v35: calculator rebuilt on owner reference (Maturity & TDS Calculator (1).html) in the private-bank
   style: left Deposit parameters card (segmented type/tier/slab, amount input + slider + presets,
   tenure/rate inputs + sliders + tenure chips, what-if rate override, payout select), right stack:
   Maturity value hero (serif figure + interest/yield/invested stats + sentence meta), year-by-year
   growth chart, conditional post-tax strip, Section 194A TDS card (3-metric hairline row + check /
   warning banner).
   v29: owner design pass (ui-ux-pro-max / unslop / hallmark) — ladder restyled as a quiet
   private-bank statement: tracked-caps labels removed (sentence case), 4 boxed KPI tiles replaced
   by a hairline-divided stat strip with serif figures, one emerald accent (maturity + interest),
   rung cards lose the inverted black block/bounce hover/rise animation (selected = ink ring +
   soft surface), inspector is the single ink moment with serif figures, radii 18/12/9, mode switch
   and presets recomposed; light + dark tokens.
   v16: Smart FD laddering rebuilt on the owner reference (Smart FD Laddering Interactive.html):
   shell card with Liquidity strategy header + 3/5-rung mode switch, total-allocation big figure
   with ₹1L–₹25L presets and a styled slider, senior bonus toggle synced with the studio citizen
   tier, 4 KPI tiles (invested / maturity corpus / total return with 3Y benchmark / blended yield),
   rung cards (rate, maturity month, payout, +interest, principal/interest split bar, active dark)
   and a dark tranche inspector; rates come from the finance model per category + tier; 2Y/4Y
   interpolated; 3-rung/5-rung grid + dark-theme tokens via .fdl-* CSS.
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
    var st = { product: 'fd', citizen: 'general', category: 'all', amount: 500000, years: 3, rdMonthly: 10000, rdMonths: 36, payout: 'cumulative', slab: 0, ladderRungs: 5, rateAdj: null, page: 1, sortKey: 'special', sortDir: 'desc', compare: [] };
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
      var modelRate = st.product === 'taxsaver' ? fr.y5 : fr.special;
      var rate = (typeof st.rateAdj === 'number' && isFinite(st.rateAdj)) ? st.rateAdj : modelRate;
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
      // Owner 2026-12-24: the header strip is removed. Keep it out - the desk name stays as a hidden h2 so the
      // page keeps a valid h2 before its h3 section titles. Do not restore .ab-head.
      '<h2 class="fd-sr">Deposits, TDS &amp; Yield Studio</h2>' +

      '<section class="ab-section" aria-labelledby="fdPickTitle"><div class="fd-fan-head"><h3 class="ab-card-title" id="fdPickTitle">Top yield picks</h3></div>' +
      '<div class="fd-fan" id="fdFan" role="group" aria-roledescription="carousel" aria-label="Top yield picks">' +
        '<div class="fd-fan-aurora" aria-hidden="true"><i></i><i></i><i></i></div>' +
        '<div class="fd-fan-stage" id="fdHighlights" tabindex="0" aria-label="Top yield picks — use the arrow keys to change pick"></div>' +
        '<div class="fd-fan-ctl"><button class="fd-fan-btn" type="button" data-step="-1" aria-label="Previous pick">' + ICON_L + '</button>' +
          '<div class="fd-fan-dots" id="fdFanDots"></div>' +
          '<button class="fd-fan-btn" type="button" data-step="1" aria-label="Next pick">' + ICON_R + '</button></div>' +
        '<p class="fd-fan-live" id="fdFanLive" aria-live="polite"></p>' +
      '</div></section>' +

      '<section class="ab-section" aria-label="Deposit calculator"><div id="fdCalc"></div></section>' +

      '<section class="ab-section" aria-labelledby="fdLadderTitle"><div id="fdLadder" class="fn-scope"></div></section>' +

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
          badge: p.badge || M.CAT_SHORT[p.x.b.category] || 'Bank', acc: p.x.b.brand_color || '#1E3A8A', logo: logo(p.x), glyph: ''
        };
      });
      picks.push({ label: 'DICGC insurance shield', bank: '₹5 lakh cover', metric: '₹5,00,000', unit: 'per depositor', sub: 'Per depositor, per bank — NBFC deposits are not covered', foot: 'DICGC · banks only', badge: 'Safety', acc: '#0F766E', logo: '', glyph: '<svg class="fd-fan-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 4.5 39 9.8v13.4c0 9.6-6.4 16.9-15 20.3-8.6-3.4-15-10.7-15-20.3V9.8Z"/><path d="M17.4 24.2l4.7 4.7 8.7-9.6"/></svg>' });

      $('#fdHighlights').innerHTML = picks.map(function (c, i) {
        return '<article class="fd-fan-card" data-i="' + i + '" style="--fd-acc:' + esc(c.acc) + '" role="group" aria-roledescription="pick" aria-label="' +
          esc(c.label + ' — ' + c.bank + ', ' + c.metric + ' ' + c.unit) + '">' +
          '<div class="fd-fan-top"><span class="fd-fan-badge">' + esc(c.badge) + '</span></div>' +
          '<div class="fd-fan-mid">' + (c.logo || c.glyph ? '<span class="fd-fan-mark">' + (c.logo || c.glyph) + '</span>' : '') +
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
        var sw = stage.offsetWidth;
        // A 7-card fan of tall cards is wider than a tablet or phone column, so narrow stages show fewer
        // neighbours and step tighter, keeping the whole fan inside the stage.
        var span = sw < 640 ? 1 : sw < 900 ? 2 : 3;
        var spacing = Math.round(W * (sw < 640 ? 0.20 : sw < 900 ? 0.24 : 0.28));
        var angle = sw < 640 ? 4 : sw < 900 ? 5 : 7, arc = sw < 640 ? 8 : sw < 900 ? 9 : 12;
        var bottom = 0;
        cardEls.forEach(function (cardEl, i) {
          var d = ((i - idx) % n + n) % n;
          if (d > n / 2) d -= n;
          var ad = Math.abs(d);
          var scale = Math.max(0.78, 1 - ad * 0.072), ty = Math.pow(ad, 1.45) * arc;
          cardEl.style.zIndex = String(50 - Math.round(ad * 10));
          cardEl.style.transform = 'translate3d(' + (d * spacing) + 'px,' + ty.toFixed(1) + 'px,0) rotate(' + (d * angle) + 'deg) scale(' + scale.toFixed(3) + ')';
          cardEl.style.opacity = ad > span ? '0' : '1';
          cardEl.style.pointerEvents = ad > span ? 'none' : '';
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


    // Fluent 2 theme layer (values from @fluentui/tokens): neutral ramp + brandWeb ramp, alias tokens
    // mapped to --f-* custom properties; remapped under html[data-theme="dark"].
    var FL_TOKENS_CSS = ':root{' +
      '--f-brand10:#061724;--f-brand20:#082338;--f-brand30:#0a2e4a;--f-brand40:#0c3b5e;--f-brand50:#0e4775;--f-brand60:#0f548c;--f-brand70:#115ea3;--f-brand80:#0f6cbd;--f-brand90:#2886de;--f-brand100:#479ef5;--f-brand110:#62abf5;--f-brand120:#77b7f7;--f-brand130:#96c6fa;--f-brand140:#b4d6fa;--f-brand150:#cfe4fa;--f-brand160:#ebf3fc;' +
      '--f-grey98:#fafafa;--f-grey96:#f5f5f5;--f-grey94:#f0f0f0;--f-grey92:#ebebeb;--f-grey90:#e6e6e6;--f-grey86:#dbdbdb;--f-grey82:#d1d1d1;--f-grey74:#bdbdbd;--f-grey62:#9e9e9e;--f-grey50:#808080;--f-grey46:#757575;--f-grey38:#616161;--f-grey34:#575757;--f-grey26:#424242;--f-grey20:#333333;--f-grey14:#242424;--f-grey12:#1f1f1f;' +
      '}' +
      'html[data-theme="dark"]{' +
      '--f-grey98:#242424;--f-grey96:#1f1f1f;--f-grey94:#1a1a1a;--f-grey92:#141414;--f-grey90:#111111;--f-grey86:#333;--f-grey82:#3d3d3d;--f-grey74:#555;--f-grey62:#707070;--f-grey50:#8f8f8f;--f-grey46:#989898;--f-grey38:#b3b3b3;--f-grey34:#c2c2c2;--f-grey26:#d6d6d6;--f-grey20:#e0e0e0;--f-grey14:#f2f2f2;--f-grey12:#fafafa;--f-brand80:#62abf5;--f-brand70:#77b7f7;--f-brand60:#96c6fa;--f-brand160:#0a2e4a;--f-brand150:#0c3b5e;--f-brand140:#115ea3;' +
      '}' +
      '.fn-scope{' +
        '--f-ink1:var(--f-grey14);--f-ink2:var(--f-grey38);--f-ink3:var(--f-grey46);--f-ink-dis:var(--f-grey62);' +
        '--f-bg1:#ffffff;--f-bg2:var(--f-grey98);--f-bg3:var(--f-grey96);--f-bg4:var(--f-grey94);--f-bg5:var(--f-grey92);' +
        '--f-stroke1:var(--f-grey82);--f-stroke2:var(--f-grey90);--f-stroke3:var(--f-grey96);' +
        '--f-brand:var(--f-brand80);--f-brand-hover:var(--f-brand70);--f-brand-pressed:var(--f-brand60);--f-brand-ink:var(--f-brand70);--f-brand-bg2:var(--f-brand160);--f-brand-stroke:var(--f-brand80);' +
        '--f-on-brand:#ffffff;' +
        '--f-shadow2:0 1px 2px rgba(0,0,0,.14),0 0 2px rgba(0,0,0,.12);' +
        '--f-shadow4:0 2px 4px rgba(0,0,0,.14),0 0 2px rgba(0,0,0,.12);' +
        '--f-shadow8:0 4px 8px rgba(0,0,0,.14),0 0 2px rgba(0,0,0,.12);' +
        '--f-shadow16:0 8px 16px rgba(0,0,0,.14),0 0 2px rgba(0,0,0,.12);' +
        '--f-focus:0 0 0 1px #ffffff,0 0 0 3px var(--f-grey14);' +
        '--f-ease:cubic-bezier(0.33,0,0.67,1);--f-fast:150ms;--f-normal:200ms;' +
      '}' +
      'html[data-theme="dark"] .fn-scope{' +
        '--f-ink1:var(--f-grey14);--f-ink2:var(--f-grey34);--f-ink3:var(--f-grey38);--f-ink-dis:var(--f-grey46);' +
        '--f-bg1:var(--f-grey92);--f-bg2:var(--f-grey94);--f-bg3:var(--f-grey96);--f-bg4:#161616;--f-bg5:#1b1b1b;' +
        '--f-stroke1:var(--f-grey74);--f-stroke2:var(--f-grey82);--f-stroke3:var(--f-grey86);' +
        '--f-brand:var(--f-brand80);--f-brand-hover:var(--f-brand70);--f-brand-pressed:var(--f-brand60);--f-brand-ink:var(--f-brand80);--f-brand-bg2:var(--f-brand160);--f-brand-stroke:var(--f-brand80);' +
        '--f-on-brand:#0a2e4a;' +
        '--f-shadow2:0 1px 2px rgba(0,0,0,.5),0 0 2px rgba(0,0,0,.4);--f-shadow4:0 2px 4px rgba(0,0,0,.5),0 0 2px rgba(0,0,0,.4);--f-shadow8:0 4px 8px rgba(0,0,0,.5),0 0 2px rgba(0,0,0,.4);--f-shadow16:0 8px 16px rgba(0,0,0,.5),0 0 2px rgba(0,0,0,.4);' +
        '--f-focus:0 0 0 1px #1a1a1a,0 0 0 3px #f5f5f5;' +
      '}' +
      '.fn-scope,.fn-scope *{box-sizing:border-box;font-family:"Segoe UI","Segoe UI Variable","Segoe UI Web (West European)",-apple-system,BlinkMacSystemFont,Roboto,"Helvetica Neue",sans-serif}' +
      '.fn-scope ::selection{background:var(--f-brand150)}';
    if (!document.getElementById('sh-fd-fluent-tokens')) { var ft = document.createElement('style'); ft.id = 'sh-fd-fluent-tokens'; ft.textContent = FL_TOKENS_CSS; document.head.appendChild(ft); }

    // Maturity & TDS calculator: owner reference "Maturity & TDS Calculator (5).html" (Fluent 2 solids).
    // Keeps ids/state/wiring (st, calcResult, data-prod/citizen/slab, chips, updateCalc).
    function injectCalcCss() {
      if (document.getElementById('sh-fd-calc-css')) return;
      var s = document.createElement('style'); s.id = 'sh-fd-calc-css';
      s.textContent = "#fdCalc .fdc-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:stretch}#fdCalc .fdc-grid>*{min-width:0}@media(min-width:1024px){#fdCalc .fdc-grid{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}}#fdCalc .fdc-col{display:flex;flex-direction:column;gap:12px;min-width:0;height:100%}#fdCalc .fdc-card{background:var(--f-bg1);border:1px solid var(--f-stroke2);border-radius:8px;color:var(--f-ink1);padding:20px;box-shadow:var(--f-shadow2)}#fdCalc .fdc-grow{flex:1;display:flex;flex-direction:column;justify-content:space-between}#fdCalc .fdc-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}#fdCalc .fdc-title{margin:0;font-size:18px;line-height:1.3;font-weight:600;letter-spacing:-.015em;flex:0 0 auto;white-space:nowrap}#fdCalc .fdc-card:first-child .fdc-head{align-items:flex-start}#fdCalc .fdc-card:first-child .fdc-rate{white-space:normal;text-align:right;line-height:1.25;max-width:48%}#fdCalc .fdc-title-sm{margin:0;font-size:18px;line-height:1.3;font-weight:600;letter-spacing:-.015em;display:flex;align-items:center;gap:8px}#fdCalc .fdc-rate{display:inline-flex;align-items:center;padding:3px 8px;border-radius:4px;font-size:12px;line-height:1.3;font-weight:600;white-space:nowrap;color:var(--f-brand-ink);background:var(--f-brand-bg2);border:1px solid var(--f-brand150)}html[data-theme=\"dark\"] #fdCalc .fdc-rate{border-color:var(--f-brand140)}#fdCalc .fdc-group{margin-bottom:14px}#fdCalc .fdc-group:last-child{margin-bottom:0}#fdCalc .fdc-lrow{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}#fdCalc .fdc-lrow-tight{margin-bottom:4px}#fdCalc .fdc-label{display:block;font-size:12px;font-weight:600;line-height:16px;color:var(--f-ink1);margin-bottom:6px}#fdCalc .fdc-lrow .fdc-label{margin-bottom:0}#fdCalc .fdc-sub{display:block;font-size:14px;font-weight:600;line-height:1.35}#fdCalc .fdc-hint{font-size:12px;line-height:16px;color:var(--f-ink2);font-variant-numeric:tabular-nums}#fdCalc .fdc-cap{font-size:12px;line-height:1.35;color:var(--f-ink3)}#fdCalc .fdc-seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2px;padding:2px;background:var(--f-bg4);border-radius:4px}#fdCalc .fdc-seg[aria-labelledby=\"fdcLblType\"]{grid-template-columns:repeat(3,minmax(0,1fr))}#fdCalc .fdc-seg[aria-labelledby=\"fdcLblType\"] .fdc-segbtn{padding-left:4px;padding-right:4px}#fdCalc .fdc-segbtn{appearance:none;border:0;background:transparent;color:var(--f-ink2);font:inherit;font-size:12px;font-weight:400;padding:6px;border-radius:3px;cursor:pointer;white-space:nowrap;transition:background-color .16s var(--f-ease),color .16s var(--f-ease),box-shadow .16s var(--f-ease)}#fdCalc .fdc-segbtn:hover:not([aria-pressed=\"true\"]){color:var(--f-ink1);background:var(--f-bg5)}#fdCalc .fdc-segbtn[aria-pressed=\"true\"]{background:var(--f-brand);color:var(--f-on-brand);font-weight:600;box-shadow:var(--f-shadow2)}#fdCalc .fdc-segbtn:focus-visible,#fdCalc .fdc-chip:focus-visible,#fdCalc .fdc-select select:focus-visible{outline:none;box-shadow:var(--f-focus)}#fdCalc .fdc-range:focus-visible{outline:none}#fdCalc .fdc-div{height:1px;background:var(--f-stroke3);margin:14px 0;border:0}#fdCalc .fdc-inbox{display:flex;align-items:center;border:1px solid var(--f-stroke1);border-bottom:1px solid var(--f-ink3);border-radius:4px;background:var(--f-bg1);padding:0 10px;transition:border-color .15s ease}#fdCalc .fdc-inbox:hover{background:var(--f-bg2)}#fdCalc .fdc-inbox:focus-within{background:var(--f-bg1);border-bottom:2px solid var(--f-brand)}#fdCalc .fdc-affix{font-size:14px;font-weight:400;color:var(--f-ink2);user-select:none}#fdCalc .fdc-suffix{font-size:12px}#fdCalc .fdc-input{width:100%;flex:1;min-width:0;border:0;outline:none;background:transparent;font:inherit;font-size:16px;font-weight:600;color:var(--f-ink1);padding:7px 6px;font-variant-numeric:tabular-nums}#fdCalc .fdc-input-sm{font-size:14px;padding:6px 4px}#fdCalc .fdc-input:disabled{color:var(--f-ink3);cursor:default}#fdCalc .fdc-input::-webkit-outer-spin-button,#fdCalc .fdc-input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}#fdCalc .fdc-input[type=number]{-moz-appearance:textfield;appearance:textfield}#fdCalc .fdc-amount{margin-top:6px}#fdCalc .fdc-slider{margin:12px 0 10px;display:flex;align-items:center}#fdCalc .fdc-slider-tight{margin:8px 0 0}#fdCalc .fdc-range{-webkit-appearance:none;appearance:none;width:100%;height:4px;border-radius:2px;background:var(--f-stroke1);outline:none;cursor:pointer}#fdCalc .fdc-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:18px;height:18px;border-radius:50%;background:var(--f-brand);border:4px solid var(--f-bg1);box-shadow:0 0 0 1px var(--f-stroke1);cursor:pointer;transition:transform .14s var(--f-ease),background-color .14s ease}#fdCalc .fdc-range::-webkit-slider-thumb:hover{background:var(--f-brand-hover);transform:scale(1.1)}#fdCalc .fdc-range::-webkit-slider-thumb:active{background:var(--f-brand-pressed);transform:scale(.95)}#fdCalc .fdc-range::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:var(--f-brand);border:4px solid var(--f-bg1);box-shadow:0 0 0 1px var(--f-stroke1);cursor:pointer}#fdCalc .fdc-chips{display:flex;flex-wrap:wrap;gap:6px}#fdCalc .fdc-chips-top{margin-top:10px}#fdCalc .fdc-chip{appearance:none;border:1px solid var(--f-stroke1);background:var(--f-bg1);color:var(--f-ink1);font:inherit;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;padding:5px 10px;border-radius:4px;cursor:pointer;transition:background-color .15s ease,border-color .15s ease,color .15s ease}#fdCalc .fdc-chip:hover:not([aria-pressed=\"true\"]):not(:disabled){background:var(--f-bg2);border-color:var(--f-stroke1)}#fdCalc .fdc-chip:disabled{opacity:.45;cursor:not-allowed}#fdCalc .fdc-chip[aria-pressed=\"true\"]{background:var(--f-brand);border-color:var(--f-brand);color:var(--f-on-brand)}#fdCalc [data-fdcamt][aria-pressed=\"true\"]{background:#5c2e91;border-color:#5c2e91}#fdCalc [data-fdcyrs][aria-pressed=\"true\"]{background:#038387;border-color:#038387}html[data-theme=\"dark\"] #fdCalc [data-fdcamt][aria-pressed=\"true\"]{background:#8764b8;border-color:#8764b8;color:#fff}html[data-theme=\"dark\"] #fdCalc [data-fdcyrs][aria-pressed=\"true\"]{background:#0b8f93;border-color:#0b8f93;color:#fff}#fdCalc .fdc-twocol{display:grid;grid-template-columns:1fr 1fr;gap:10px}#fdCalc .fdc-select{position:relative;display:flex;align-items:center}#fdCalc .fdc-select select{appearance:none;-webkit-appearance:none;width:100%;border:1px solid var(--f-stroke1);border-bottom:1px solid var(--f-ink3);border-radius:4px;background:var(--f-bg1);font:inherit;font-size:13px;font-weight:400;color:var(--f-ink1);padding:7px 10px;cursor:pointer;outline:none}#fdCalc .fdc-select select:focus{border-bottom:2px solid var(--f-brand)}#fdCalc .fdc-select select:disabled{color:var(--f-ink3);cursor:default}#fdCalc .fdc-select svg{position:absolute;right:10px;top:50%;transform:translateY(-50%);width:14px;height:14px;color:var(--f-ink2);pointer-events:none}#fdCalc .fdc-note{margin:8px 0 0;font-size:12px;line-height:1.35;color:var(--f-ink3)}#fdCalc .fdc-hero{position:relative;overflow:hidden;background:var(--f-bg1);border:1px solid var(--f-stroke2);border-radius:8px;padding:20px;color:var(--f-ink1);box-shadow:var(--f-shadow4)}#fdCalc .fdc-hero::before{content:\"\";position:absolute;left:0;right:0;top:0;height:4px;background:var(--f-brand)}#fdCalc .fhc-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px}#fdCalc .fhc-label{font-size:12px;font-weight:600;color:var(--f-ink2)}#fdCalc .fhc-meta{font-size:12px;color:var(--f-ink3);font-variant-numeric:tabular-nums}#fdCalc .fhc-big{margin:10px 0 14px;font-size:40px;line-height:1.1;font-weight:600;letter-spacing:-.025em;font-variant-numeric:tabular-nums}#fdCalc .fhc-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding-top:12px;border-top:1px solid var(--f-stroke3)}#fdCalc .fhc-stats span{display:block;font-size:12px;color:var(--f-ink2);margin-bottom:2px}#fdCalc .fhc-stats strong{display:block;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}#fdCalc .fhc-extra{display:flex;gap:12px;flex-wrap:wrap;align-items:baseline;margin-top:10px;font-size:12px;color:var(--f-ink2)}#fdCalc .fhc-extra:empty{display:none}#fdCalc .fhc-extra strong{font-weight:600;color:var(--f-ink1);font-variant-numeric:tabular-nums}#fdCalc .fhc-herometa{margin:10px 0 0;font-size:12px;color:var(--f-ink3)}#fdCalc .fdc-charthead{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}#fdCalc .fdc-h4{margin:0;font-size:18px;font-weight:600;letter-spacing:-.015em;line-height:1.3}#fdCalc .fdc-legend{display:flex;align-items:center;gap:16px;font-size:12px;color:var(--f-ink2)}#fdCalc .fdc-legend span{display:inline-flex;align-items:center;gap:6px}#fdCalc .fdc-legend i{width:10px;height:10px;border-radius:2px;display:inline-block}#fdCalc .fdc-dot-em{background:#0078d4}#fdCalc .fdc-dot-ink{background:#2b3a4a}html[data-theme=\"dark\"] #fdCalc .fdc-dot-ink{background:#7a8796}#fdCalc .fdc-viz{width:100%;min-width:0;overflow:hidden}#fdCalc .fdc-svg{width:100%;max-width:100%;min-width:0;height:auto;display:block}#fdCalc .fdc-svg-grid{stroke:var(--f-stroke3);stroke-width:1}#fdCalc .fdc-svg-tick{fill:var(--f-ink3);font-size:11px;font-family:inherit;font-variant-numeric:tabular-nums}#fdCalc .fdc-svg-x{font-size:12px}#fdCalc .fdc-svg-val{fill:#8764b8;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums}html[data-theme=\"dark\"] #fdCalc .fdc-svg-val{fill:#c3a6e8}#fdCalc .fdc-svg-princ{fill:#2b3a4a;transform-box:fill-box;transform-origin:50% 100%;animation:fdcBar .55s var(--f-ease) both}#fdCalc .fdc-svg-int{fill:#0078d4;transform-box:fill-box;transform-origin:50% 100%;animation:fdcBar .55s var(--f-ease) both}html[data-theme=\"dark\"] #fdCalc .fdc-svg-princ{fill:#7a8796}@keyframes fdcBar{from{transform:scaleY(0);opacity:.25}to{transform:scaleY(1);opacity:1}}#fdCalc .fdc-posttax{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border:1px solid var(--f-stroke2);border-left:4px solid var(--f-brand);border-radius:4px;padding:10px 14px;background:var(--f-bg2);color:var(--f-ink1)}#fdCalc .fdc-posttax[hidden]{display:none}#fdCalc .fdc-pt-title{margin:0;font-size:13px;line-height:18px;font-weight:600}#fdCalc .fdc-pt-sub{margin:2px 0 0;font-size:12px;line-height:16px;color:var(--f-ink3)}#fdCalc .fdc-pt-val{font-size:20px;line-height:28px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.015em}#fdCalc .fdc-tds-title{margin:0;font-size:18px;line-height:1.3;font-weight:600;letter-spacing:-.015em}#fdCalc .fdc-tag{display:inline-flex;align-items:center;padding:3px 8px;border-radius:4px;font-size:12px;font-weight:600;line-height:1.3;white-space:nowrap;background:#fff4ce;color:#8a5300;border:1px solid #e6b800}html[data-theme=\"dark\"] #fdCalc .fdc-tag{background:#433519;color:#fce100;border-color:#7a5d00}#fdCalc .fdc-tdsgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:12px}#fdCalc .fdc-metric{background:var(--f-bg2);border:1px solid var(--f-stroke2);border-left:4px solid var(--f-stroke1);border-radius:4px;padding:12px 16px;min-width:0;transition:background-color .18s var(--f-ease),border-color .18s var(--f-ease),box-shadow .18s var(--f-ease),transform .18s var(--f-ease)}#fdCalc .fdc-metric:hover{transform:translateY(-1px);box-shadow:var(--f-shadow2)}#fdCalc .fdc-metric span{display:block;font-size:12px;font-weight:400;color:var(--f-ink2);margin-bottom:4px}#fdCalc .fdc-metric strong{display:block;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.015em;color:var(--f-ink1)}#fdCalc .fdc-m-azure{background:var(--f-brand-bg2);border-color:var(--f-brand150);border-left-color:var(--f-brand)}#fdCalc .fdc-m-azure strong{color:var(--f-brand-ink)}#fdCalc .fdc-m-grape{background:#f6f2fa;border-color:#d6c7e8;border-left-color:#8764b8}#fdCalc .fdc-m-grape strong{color:#5c2e91}#fdCalc .fdc-m-success{background:#f1faf1;border-color:#9fd89f;border-left-color:#107c10}#fdCalc .fdc-m-success strong{color:#107c10}#fdCalc .fdc-m-danger{background:#fdf3f2;border-color:#f1bbbc;border-left-color:#c50f1f}#fdCalc .fdc-m-danger strong{color:#c50f1f}html[data-theme=\"dark\"] #fdCalc .fdc-m-azure{background:#0a2e4a;border-color:#115ea3;border-left-color:#62abf5}html[data-theme=\"dark\"] #fdCalc .fdc-m-azure strong{color:#8ec5f8}html[data-theme=\"dark\"] #fdCalc .fdc-m-grape{background:#2a1f3a;border-color:#5c3d86;border-left-color:#a78bda}html[data-theme=\"dark\"] #fdCalc .fdc-m-grape strong{color:#c9b2ee}html[data-theme=\"dark\"] #fdCalc .fdc-m-success{background:#142a14;border-color:#2f6b2f;border-left-color:#5cc45c}html[data-theme=\"dark\"] #fdCalc .fdc-m-success strong{color:#7fd67f}html[data-theme=\"dark\"] #fdCalc .fdc-m-danger{background:#33130f;border-color:#7a2a24;border-left-color:#f1707f}html[data-theme=\"dark\"] #fdCalc .fdc-m-danger strong{color:#ff9aa4}#fdCalc .fdc-msg{padding:10px 14px;border-radius:4px;font-size:13px;font-weight:400;border:1px solid #9fd89f;background:#f1faf1;color:#0c5e0c}#fdCalc .fdc-msg.is-warn{border-color:#f1bbbc;background:#fdf3f2;color:#a80d1a}html[data-theme=\"dark\"] #fdCalc .fdc-msg{background:#142a14;border-color:#2f6b2f;color:#9be09b}html[data-theme=\"dark\"] #fdCalc .fdc-msg.is-warn{background:#33130f;border-color:#7a2a24;color:#ffb0b8}@media(max-width:1024px){#fdCalc .fdc-card{padding:16px}}@media(max-width:680px){#fdCalc .fdc-tdsgrid{grid-template-columns:1fr}#fdCalc .fhc-big{font-size:32px}}@media(prefers-reduced-motion:reduce){#fdCalc .fdc-svg-princ,#fdCalc .fdc-svg-int{animation:none}#fdCalc .fdc-range::-webkit-slider-thumb,#fdCalc .fdc-metric{transition:none}}";
      document.head.appendChild(s);
    }
    function buildCalcShell() {
      var host = $('#fdCalc'); if (!host) return;
      host.innerHTML = '<div class="fdc-grid fn-scope">' +
        '<div class="fdc-col">' +
          '<section class="fdc-card" aria-label="Calculator setup">' +
            '<div class="fdc-head"><h3 class="fdc-title">Maturity &amp; TDS<br>calculator</h3><span class="fdc-rate" id="fdRateTag">—</span></div>' +
            '<div class="fdc-group"><div class="fdc-lrow"><span class="fdc-label" id="fdcLblType">Deposit type</span></div><div class="fdc-seg" role="group" aria-labelledby="fdcLblType">' +
              '<button type="button" class="fdc-segbtn" data-prod="fd" aria-pressed="true">Fixed deposit</button>' +
              '<button type="button" class="fdc-segbtn" data-prod="rd" aria-pressed="false">Recurring</button>' +
              '<button type="button" class="fdc-segbtn" data-prod="taxsaver" aria-pressed="false">Tax-saver 80C</button></div></div>' +
            '<div class="fdc-group"><div class="fdc-lrow"><span class="fdc-label" id="fdcLblTier">Citizen tier</span><span class="fdc-hint" id="fdTierHint">Base rate</span></div><div class="fdc-seg" role="group" aria-labelledby="fdcLblTier">' +
              '<button type="button" class="fdc-segbtn" data-citizen="general" aria-pressed="true">General</button>' +
              '<button type="button" class="fdc-segbtn" data-citizen="senior" aria-pressed="false">Senior 60+</button>' +
              '<button type="button" class="fdc-segbtn" data-citizen="super" aria-pressed="false">Super 80+</button></div></div>' +
            '<div class="fdc-group"><div class="fdc-lrow"><span class="fdc-label" id="fdcLblSlab">Income tax slab</span><span class="fdc-hint" id="fdSlabHint">Post-tax projection</span></div><div class="fdc-seg" role="group" aria-labelledby="fdcLblSlab">' +
              '<button type="button" class="fdc-segbtn" data-slab="0" aria-pressed="true">0%</button>' +
              '<button type="button" class="fdc-segbtn" data-slab="10" aria-pressed="false">10%</button>' +
              '<button type="button" class="fdc-segbtn" data-slab="20" aria-pressed="false">20%</button>' +
              '<button type="button" class="fdc-segbtn" data-slab="30" aria-pressed="false">30%</button></div></div>' +
          '</section>' +
          '<section class="fdc-card fdc-grow" aria-label="Deposit parameters">' +
            '<div><div id="fdcFields"></div></div>' +
            '<div>' +
              '<hr class="fdc-div">' +
              '<div class="fdc-group"><label class="fdc-label" for="fdPayout">Interest payout</label><div class="fdc-select"><select id="fdPayout"><option value="cumulative">Cumulative, quarterly compounding</option><option value="monthly">Monthly payout</option><option value="quarterly">Quarterly payout</option></select><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></div></div>' +
              '<p class="fdc-note" id="fdProductNote"></p>' +
            '</div>' +
          '</section>' +
        '</div>' +
        '<div class="fdc-col">' +
          '<section class="fdc-hero" aria-label="Maturity value">' +
            '<div class="fhc-top"><span class="fhc-label">Maturity value</span><span class="fhc-meta" id="fdGrowthNote">—</span></div>' +
            '<p class="fhc-big" id="fdResultBig">—</p>' +
            '<div class="fhc-stats">' +
              '<div><span>Interest earned</span><strong id="fdPillInterest">—</strong></div>' +
              '<div><span>Effective yield</span><strong id="fdPillYield">—</strong></div>' +
              '<div><span>Invested</span><strong id="fdPillPrincipal">—</strong></div></div>' +
            '<div class="fhc-extra" id="fdResultRows"></div>' +
            '<p class="fhc-herometa" id="fdHeroMeta">—</p>' +
          '</section>' +
          '<section class="fdc-card fdc-grow" aria-label="Year-by-year growth">' +
            '<div><div class="fdc-charthead"><h4 class="fdc-h4">Year-by-year growth</h4>' +
              '<div class="fdc-legend"><span><i class="fdc-dot-em"></i>Interest</span><span><i class="fdc-dot-ink"></i>Principal</span></div></div>' +
              '<div class="fdc-viz" id="fdGrowthChart" role="img" aria-label="Stacked bars of principal and interest by year"></div></div>' +
            '<p class="fdc-note">Each column stacks your principal with the interest it has earned by that year. Cumulative deposits compound quarterly at rate ÷ 4; payout modes pay simple interest.</p>' +
          '</section>' +
          '<section class="fdc-posttax" id="fdPostTax" aria-label="Post-tax maturity estimate" hidden></section>' +
          '<section class="fdc-card" aria-label="Section 194A TDS estimator">' +
            '<div class="fdc-head"><h3 class="fdc-tds-title">Section 194A TDS estimator</h3><span class="fdc-tag">PAN furnished, 10%</span></div>' +
            '<div id="fdTds"></div>' +
          '</section>' +
        '</div>' +
      '</div>';
    }
    function calcModelRate() {
      var cat = st.category === 'all' ? 'private' : st.category;
      var fr = M.fdRates({ id: 'calc-' + cat, category: cat }, tier());
      return st.product === 'taxsaver' ? fr.y5 : fr.special;
    }
    function fdcChips(attr, list) {
      return list.map(function (c) { return '<button type="button" class="fdc-chip" ' + attr + '="' + c[0] + '" aria-pressed="false">' + c[1] + '</button>'; }).join('');
    }
    function renderFields() {
      var host = $('#fdCalc'); if (!host) return;
      if (!host.querySelector('.fdc-grid')) buildCalcShell();
      injectCalcCss();
      var box = $('#fdcFields'); if (!box) return;
      var eff = (typeof st.rateAdj === 'number' && isFinite(st.rateAdj)) ? st.rateAdj : calcModelRate();
      var effClamped = Number(Math.min(15, Math.max(2, eff))).toFixed(2);
      var rateGroup = '<div class="fdc-group"><div class="fdc-lrow"><label class="fdc-label" for="fdRateInput">Interest rate</label><span class="fdc-hint">What-if, defaults to the indicative rate</span></div>' +
        '<div class="fdc-inbox"><input class="fdc-input fdc-input-sm fdc-rate-input" id="fdRateInput" type="number" min="2" max="15" step="0.05" value="' + Number(eff).toFixed(2) + '" inputmode="decimal"><span class="fdc-affix fdc-suffix">%</span></div>' +
        '<div class="fdc-slider"><input class="fdc-range" id="fdRateR" type="range" min="2" max="15" step="0.05" value="' + effClamped + '" aria-label="Interest rate slider"></div></div>';
      if (st.product === 'rd') {
        box.innerHTML =
          '<div class="fdc-group"><div class="fdc-lrow"><label class="fdc-sub" for="fdRdMonthly">Monthly deposit</label><span class="fdc-cap" id="fdAmtHint">₹500 – ₹1,00,000 / mo</span></div>' +
            '<div class="fdc-inbox fdc-amount"><span class="fdc-affix">₹</span><input class="fdc-input" id="fdRdMonthly" type="number" min="500" step="500" value="' + st.rdMonthly + '" inputmode="numeric"></div>' +
            '<div class="fdc-slider"><input class="fdc-range" id="fdRdMonthlyR" type="range" min="500" max="100000" step="500" value="' + Math.min(100000, Math.max(500, st.rdMonthly)) + '" aria-label="Monthly deposit slider"></div>' +
            '<div class="fdc-chips fdc-chips-top" role="group" aria-label="Monthly deposit presets">' + fdcChips('data-fdcrdm', [['5000', '₹5k'], ['10000', '₹10k'], ['25000', '₹25k'], ['50000', '₹50k']]) + '</div></div>' +
          '<div class="fdc-group"><div class="fdc-lrow"><label class="fdc-label" for="fdRdMonths">Tenure</label><span class="fdc-cap">6 – 120 months</span></div>' +
            '<div class="fdc-inbox"><input class="fdc-input fdc-input-sm" id="fdRdMonths" type="number" min="6" max="120" step="3" value="' + st.rdMonths + '" inputmode="numeric"><span class="fdc-affix fdc-suffix">months</span></div>' +
            '<div class="fdc-slider"><input class="fdc-range" id="fdRdMonthsR" type="range" min="6" max="120" step="3" value="' + Math.min(120, Math.max(6, st.rdMonths)) + '" aria-label="RD tenure slider"></div>' +
            '<div class="fdc-chips fdc-chips-top" role="group" aria-label="Tenure presets">' + fdcChips('data-fdcrdmo', [['12', '1Y'], ['24', '2Y'], ['36', '3Y'], ['60', '5Y']]) + '</div></div>' +
          rateGroup;
        $('#fdPayout').disabled = true; $('#fdPayout').value = 'cumulative';
        $('#fdProductNote').textContent = 'Each monthly instalment compounds quarterly for the months it stays invested. Minimum shown is 6 months.';
      } else {
        var isTax = st.product === 'taxsaver';
        var amtChips = isTax ? [['100000', '₹1L'], ['150000', '₹1.5L']] : [['100000', '₹1L'], ['250000', '₹2.5L'], ['500000', '₹5L'], ['1000000', '₹10L'], ['2500000', '₹25L']];
        var yrs = isTax ? Math.max(5, st.years) : st.years;
        box.innerHTML =
          '<div class="fdc-group"><div class="fdc-lrow"><label class="fdc-sub" for="fdAmount">' + (isTax ? 'Deposit amount, max ₹1.5L for 80C' : 'Deposit amount') + '</label><span class="fdc-cap" id="fdAmtHint">' + (isTax ? '₹1,000 – ₹1,50,000' : '₹1,000 – ₹1 crore') + '</span></div>' +
            '<div class="fdc-inbox fdc-amount"><span class="fdc-affix">₹</span><input class="fdc-input" id="fdAmount" type="number" min="1000" step="5000" value="' + st.amount + '" inputmode="numeric"></div>' +
            '<div class="fdc-slider"><input class="fdc-range" id="fdAmountR" type="range" min="10000" max="5000000" step="10000" value="' + Math.min(5000000, Math.max(10000, Math.round(st.amount / 10000) * 10000)) + '" aria-label="Deposit amount slider"></div>' +
            '<div class="fdc-chips" role="group" aria-label="Deposit amount presets">' + fdcChips('data-fdcamt', amtChips) + '</div></div>' +
          '<div class="fdc-twocol">' +
            '<div class="fdc-group"><div class="fdc-lrow fdc-lrow-tight"><label class="fdc-label" for="fdYears">Tenure</label><span class="fdc-cap">' + (isTax ? '5Y lock-in' : 'Flexible') + '</span></div><div class="fdc-inbox"><input class="fdc-input fdc-input-sm" id="fdYears" type="number" min="' + (isTax ? 5 : 1) + '" max="20" step="1" value="' + yrs + '"' + (isTax ? ' disabled' : '') + ' inputmode="numeric"><span class="fdc-affix fdc-suffix">yrs</span></div></div>' +
            '<div class="fdc-group"><div class="fdc-lrow fdc-lrow-tight"><label class="fdc-label" for="fdRateInput">Interest rate</label></div><div class="fdc-inbox"><input class="fdc-input fdc-input-sm fdc-rate-input" id="fdRateInput" type="number" min="2" max="15" step="0.05" value="' + Number(eff).toFixed(2) + '" inputmode="decimal"><span class="fdc-affix fdc-suffix">%</span></div></div>' +
          '</div>' +
          (isTax ? '<p class="fdc-note" style="margin:0 0 12px">Tax-saver FD has a 5-year lock-in and qualifies under Section 80C (old regime) up to ₹1.5 lakh.</p>' :
            '<div class="fdc-group"><div class="fdc-chips fdc-chips-top" role="group" aria-label="Tenure presets">' + fdcChips('data-fdcyrs', [['1', '1Y'], ['3', '3Y'], ['5', '5Y'], ['7', '7Y'], ['10', '10Y']]) + '</div></div>') +
          '<div class="fdc-group"><div class="fdc-lrow"><label class="fdc-label" for="fdRateR">Adjust rate</label><span class="fdc-hint" id="fdRateVal"></span></div>' +
            '<div class="fdc-slider fdc-slider-tight"><input class="fdc-range" id="fdRateR" type="range" min="2" max="15" step="0.05" value="' + effClamped + '" aria-label="Interest rate slider"></div></div>';
        $('#fdPayout').disabled = isTax;
        $('#fdPayout').value = isTax ? 'cumulative' : st.payout;
        $('#fdProductNote').textContent = isTax ? 'Interest is compounded quarterly; tenure is fixed at the 5-year 80C lock-in.' : 'Cumulative uses quarterly compounding; monthly or quarterly payout pays simple interest.';
      }
      updateCalc();
    }

    function updateGrowth(res) {
      var box = document.getElementById('fdGrowthChart'); if (!box) return;
      var labels = [], vals = [], principal = [];
      if (st.product === 'rd') {
        var months = st.rdMonths, maxY = Math.max(1, Math.ceil(months / 12));
        for (var y = 1; y <= maxY; y++) {
          var m = Math.min(months, y * 12);
          var r = D.rdMaturity(st.rdMonthly, res.rate, m);
          labels.push('Y' + y); vals.push(Math.round(r.maturity)); principal.push(Math.round(r.invested));
        }
      } else {
        var yrs = res.years, rate = res.rate;
        var maxYr = Math.max(1, Math.round(yrs));
        for (var yy = 1; yy <= maxYr; yy++) {
          var f = D.fdMaturity(st.amount, rate, yy);
          labels.push('Y' + yy); vals.push(Math.round(f.maturity)); principal.push(st.amount);
        }
      }
      // keep the chart readable for long tenures: max 10 columns, evenly sampled
      if (labels.length > 10) {
        var step = Math.ceil(labels.length / 10), nl = [], nv = [], np = [];
        for (var i = 0; i < labels.length; i += step) { nl.push(labels[i]); nv.push(vals[i]); np.push(principal[i]); }
        if (nl[nl.length - 1] !== labels[labels.length - 1]) { nl.push(labels[labels.length - 1]); nv.push(vals[vals.length - 1]); np.push(principal[principal.length - 1]); }
        labels = nl; vals = nv; principal = np;
      }
      var n = labels.length, W = 640, H = 290, padL = 52, padR = 10, padT = 36, padB = 30;
      function niceStep(v) {
        var raw = Math.max(1, v) / 3, pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / pow;
        return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
      }
      var stepV = niceStep(Math.max.apply(null, vals) || 1), niceMax = stepV * 3;
      var innerW = W - padL - padR, innerH = H - padT - padB;
      function yOf(v) { return padT + innerH - (v / niceMax) * innerH; }
      function shortInr(v) { return v >= 10000000 ? '₹' + (v / 10000000).toFixed(1).replace(/\.0$/, '') + 'Cr' : v >= 100000 ? '₹' + (v / 100000).toFixed(1).replace(/\.0$/, '') + 'L' : v >= 1000 ? '₹' + Math.round(v / 1000) + 'k' : '₹' + Math.round(v); }
      var colW = innerW / n, barW = Math.min(60, Math.max(10, colW * 0.5));
      var svg = '<svg class="fdc-svg" viewBox="0 0 ' + W + ' ' + H + '" role="presentation" focusable="false">';
      for (var g = 0; g <= 3; g++) {
        var gv = (niceMax * g) / 3, gy = yOf(gv);
        svg += '<line class="fdc-svg-grid" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + gy.toFixed(1) + '" y2="' + gy.toFixed(1) + '"></line>' +
          '<text class="fdc-svg-tick" x="' + (padL - 10) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end">' + shortInr(gv) + '</text>';
      }
      for (var c = 0; c < n; c++) {
        var cx = padL + c * colW + colW / 2, bx = cx - barW / 2;
        var base = padT + innerH;
        var yTot = yOf(vals[c]), yPr = yOf(principal[c]);
        var intH = Math.max(2, yPr - yTot), prH = Math.max(2, base - yPr);
        svg += '<g><title>' + esc('Year ' + labels[c].replace('Y', '') + ': ' + inr(vals[c]) + ' (' + inr(principal[c]) + ' principal + ' + inr(vals[c] - principal[c]) + ' interest)') + '</title>' +
          '<rect class="fdc-svg-int" x="' + bx.toFixed(1) + '" y="' + yTot.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + intH.toFixed(1) + '" rx="3"></rect>' +
          '<rect class="fdc-svg-princ" x="' + bx.toFixed(1) + '" y="' + yPr.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + prH.toFixed(1) + '" rx="2"></rect>' +
          '<text class="fdc-svg-tick fdc-svg-x" x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(labels[c]) + '</text></g>';
      }
      var lx = padL + (n - 1) * colW + colW / 2;
      svg += '<text class="fdc-svg-val" x="' + lx.toFixed(1) + '" y="' + (yOf(vals[n - 1]) - 6).toFixed(1) + '" text-anchor="middle">' + esc(inr(vals[n - 1])) + '</text>';
      svg += '</svg>';
      box.innerHTML = svg;
    }

    function syncCalcUi(res) {
      var host = $('#fdCalc'); if (!host) return;
      if (st.product === 'rd') {
        var m = $('#fdRdMonthly'); if (m && document.activeElement !== m) m.value = st.rdMonthly;
        var mR = $('#fdRdMonthlyR'); if (mR) mR.value = Math.min(100000, Math.max(500, st.rdMonthly));
        var mo = $('#fdRdMonths'); if (mo && document.activeElement !== mo) mo.value = st.rdMonths;
        var moR = $('#fdRdMonthsR'); if (moR) moR.value = Math.min(120, Math.max(6, st.rdMonths));
      } else {
        var a = $('#fdAmount'); if (a && document.activeElement !== a) a.value = st.amount;
        var aR = $('#fdAmountR'); if (aR) aR.value = Math.min(5000000, Math.max(10000, Math.round(st.amount / 10000) * 10000));
        var y = $('#fdYears'); if (y && document.activeElement !== y) y.value = st.product === 'taxsaver' ? Math.max(5, st.years) : st.years;
        var yR = $('#fdYearsR'); if (yR) yR.value = Math.min(20, Math.max(1, st.years));
      }
      var ri = $('#fdRateInput'); if (ri && document.activeElement !== ri) ri.value = Number(res.rate).toFixed(2);
      var rr = $('#fdRateR'); if (rr) rr.value = Number(Math.min(15, Math.max(2, res.rate))).toFixed(2);
      var rv = $('#fdRateVal'); if (rv) rv.textContent = C.pct(res.rate, 2);
      Array.prototype.forEach.call(host.querySelectorAll('[data-fdcamt]'), function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-fdcamt')) === st.amount)); });
      Array.prototype.forEach.call(host.querySelectorAll('[data-fdcyrs]'), function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-fdcyrs')) === st.years)); });
      Array.prototype.forEach.call(host.querySelectorAll('[data-fdcrdm]'), function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-fdcrdm')) === st.rdMonthly)); });
      Array.prototype.forEach.call(host.querySelectorAll('[data-fdcrdmo]'), function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-fdcrdmo')) === st.rdMonths)); });
      var th = $('#fdTierHint'); if (th) th.textContent = st.citizen === 'super' ? 'Bonus +0.65%' : st.citizen === 'senior' ? 'Bonus +0.50%' : 'Base rate';
      var sh = $('#fdSlabHint');
      if (sh) {
        if (st.slab > 0 && res) {
          var afterTax = res.interest * (1 - st.slab / 100);
          sh.textContent = 'Post-tax int: ' + inr(afterTax);
        } else sh.textContent = 'Post-tax projection';
      }
    }
    function updateCalc() {
      var res = calcResult();
      var overridden = (typeof st.rateAdj === 'number' && isFinite(st.rateAdj));
      var tierName = st.citizen === 'super' ? 'Super senior 80+' : st.citizen === 'senior' ? 'Senior 60+' : 'General';
      var tag = $('#fdRateTag'); if (tag) tag.textContent = (overridden ? 'What-if ' : 'Indicative ') + C.pct(res.rate, 2) + ' · ' + tierName;
      var big = $('#fdResultBig'); if (big) C.animateNumber(big, res.maturity, function (v) { return inr(v); });
      var pi = $('#fdPillInterest'); if (pi) pi.textContent = '+' + inr(res.interest);
      var py = $('#fdPillYield'); if (py) py.textContent = C.pct(res.yieldPct, 2);
      var pp = $('#fdPillPrincipal'); if (pp) pp.textContent = inr(res.principal);
      var rows = $('#fdResultRows');
      if (rows) rows.innerHTML = res.payout !== 'cumulative' ? '<span>' + (res.payout === 'monthly' ? 'Monthly payout' : 'Quarterly payout') + '</span><strong>' + inr(res.payoutPerPeriod) + '</strong>' : '';
      var tenureTxt = st.product === 'rd' ? (st.rdMonths === 1 ? '1 month' : st.rdMonths + ' months') : (res.years === 1 ? '1 year' : res.years + ' years');
      var kindTxt = st.product === 'rd' ? 'Recurring deposit' : st.product === 'taxsaver' ? 'Tax-saver fixed deposit' : 'Fixed deposit';
      var modeTxt = res.payout === 'cumulative' ? 'quarterly compounding' : (res.payout === 'monthly' ? 'monthly payout' : 'quarterly payout');
      var hm = $('#fdHeroMeta'); if (hm) hm.textContent = kindTxt + ' at ' + C.pct(res.rate, 2) + ' p.a. for ' + tenureTxt + ', ' + modeTxt;
      var kindShort = st.product === 'rd' ? 'RD' : st.product === 'taxsaver' ? '80C FD' : 'FD';
      var gn = $('#fdGrowthNote'); if (gn) gn.textContent = kindShort + ' · ' + tenureTxt;
      var pt = $('#fdPostTax');
      if (pt) {
        if (st.slab > 0) {
          var ptax = D.postTax(res.principal, res.interest, res.years, st.slab / 100);
          var taxAmt = res.interest - ptax.netInterest;
          pt.hidden = false;
          pt.innerHTML = '<div><p class="fdc-pt-title">Post-tax maturity at ' + st.slab + '% slab</p><p class="fdc-pt-sub">Tax on interest ' + inr(taxAmt) + ', net yield ' + C.pct(ptax.netYieldPct, 2) + '</p></div><span class="fdc-pt-val">' + inr(res.principal + ptax.netInterest) + '</span>';
        } else { pt.hidden = true; pt.innerHTML = ''; }
      }
      var annualInterest = res.payout === 'cumulative' ? res.interest / Math.max(1, st.product === 'rd' ? st.rdMonths / 12 : res.years) : res.principal * res.rate / 100;
      var ti = D.tdsInfo(annualInterest, isSenior());
      var tds = $('#fdTds');
      if (tds) {
        tds.innerHTML = '<div class="fdc-tdsgrid">' +
          '<div class="fdc-metric fdc-m-azure"><span>Annual interest</span><strong>' + inr(annualInterest) + '</strong></div>' +
          '<div class="fdc-metric fdc-m-grape"><span>Threshold, ' + (isSenior() ? 'senior' : 'general') + '</span><strong>' + inr(ti.threshold) + '</strong></div>' +
          '<div class="fdc-metric ' + (ti.applicable ? 'fdc-m-danger' : 'fdc-m-success') + '"><span>Est. TDS per year</span><strong>' + inr(ti.tds10) + '</strong></div>' +
          '</div><div class="fdc-msg' + (ti.applicable ? ' is-warn' : '') + '">' + esc(ti.note) + '</div>';
      }
      syncCalcUi(res);
      updateGrowth(res);
      renderLadder(res);
    }

    // FD ladder: owner reference "Fixed Deposit Ladder.html" (Apple HIG restraint: bento cards,
    // big allocation input + slider, maturity corpus card, bar timeline + detail strip).
    // State/rates stay wired to the studio (st.amount, st.citizen, st.ladderRungs, finance model).
    var ladSel = 1, ladHover = null;
    function injectLadderCss() {
      if (document.getElementById('sh-fd-lad-css')) return;
      var s = document.createElement('style'); s.id = 'sh-fd-lad-css';
      s.textContent = "#fdLadder .fdl-shell{--l-surface:#ffffff;--l-canvas:#f5f5f7;--l-subtle:#f2f2f5;--l-control:#ebebef;--l-pill-hover:#e5e5ea;--l-line:rgba(0,0,0,.06);--l-line-hover:rgba(0,0,0,.12);--l-divider:rgba(0,0,0,.07);--l-text:#1d1d1f;--l-text2:#6e6e73;--l-text3:#86868b;--l-blue:#0071e3;--l-blue-solid:#0071e3;--l-blue-soft:rgba(0,113,227,.08);--l-blue-ring:rgba(0,113,227,.22);--l-green:#1e8e3e;--l-track:#e5e5ea;--l-shadow-card:0 1px 2px rgba(0,0,0,.02),0 4px 16px rgba(0,0,0,.025);--l-shadow-hover:0 2px 6px rgba(0,0,0,.03),0 10px 26px rgba(0,0,0,.045);--l-shadow-thumb:0 1px 3px rgba(0,0,0,.14),0 2px 8px rgba(0,0,0,.08);--l-ease:cubic-bezier(.22,1,.36,1);--l-ease2:cubic-bezier(.25,.1,.25,1);display:flex;flex-direction:column;gap:16px;color:var(--l-text)}html[data-theme=\"dark\"] #fdLadder .fdl-shell{--l-surface:#141414;--l-canvas:#1a1a1d;--l-subtle:#1f1f1f;--l-control:#26262a;--l-pill-hover:#333338;--l-line:rgba(255,255,255,.09);--l-line-hover:rgba(255,255,255,.16);--l-divider:rgba(255,255,255,.08);--l-text:#f2f2f2;--l-text2:#b3b3b3;--l-text3:#8f8f8f;--l-blue:#62abf5;--l-blue-solid:#0a6fd6;--l-blue-soft:rgba(98,171,245,.14);--l-blue-ring:rgba(98,171,245,.3);--l-green:#5cc45c;--l-track:#333338;--l-shadow-card:none;--l-shadow-hover:none;--l-shadow-thumb:0 1px 3px rgba(0,0,0,.5),0 2px 8px rgba(0,0,0,.4)}#fdLadder .fdl-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap}#fdLadder .fdl-title{margin:0;font-size:32px;font-weight:600;letter-spacing:-.03em;line-height:1.12;color:var(--l-text)}#fdLadder .fdl-sub{margin:6px 0 0;font-size:15px;font-weight:400;letter-spacing:-.01em;color:var(--l-text2);max-width:540px;line-height:1.45}#fdLadder .fdl-controls{display:flex;align-items:center;gap:18px;flex-wrap:wrap}#fdLadder .fdl-seg{position:relative;display:inline-grid;grid-template-columns:1fr 1fr;padding:3px;background:var(--l-control);border-radius:10px;border:1px solid rgba(0,0,0,.04);user-select:none}html[data-theme=\"dark\"] #fdLadder .fdl-seg{border-color:rgba(255,255,255,.05)}#fdLadder .fdl-glider{position:absolute;top:3px;left:3px;bottom:3px;width:calc(50% - 3px);background:var(--l-surface);border-radius:7px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 0 1px rgba(0,0,0,.04);transition:transform .34s var(--l-ease);pointer-events:none}#fdLadder .fdl-seg[data-active=\"5\"] .fdl-glider{transform:translateX(100%)}#fdLadder .fdl-segbtn{position:relative;z-index:1;appearance:none;border:0;background:transparent;font:inherit;font-size:13px;font-weight:500;color:var(--l-text2);padding:7px 14px;cursor:pointer;white-space:nowrap;transition:color .2s var(--l-ease2)}#fdLadder .fdl-segbtn[aria-pressed=\"true\"]{color:var(--l-text);font-weight:600}#fdLadder .fdl-segbtn:focus-visible{outline:2px solid var(--l-blue-solid);outline-offset:2px;border-radius:6px}#fdLadder .fdl-toggle{display:inline-flex;align-items:center;gap:10px;cursor:pointer;user-select:none;font-size:13px;font-weight:500;color:var(--l-text)}#fdLadder .fdl-sr{position:absolute;opacity:0;width:1px;height:1px}#fdLadder .fdl-switch{position:relative;width:44px;height:26px;background:#d2d2d7;border-radius:999px;transition:background-color .25s var(--l-ease2);flex:0 0 44px}html[data-theme=\"dark\"] #fdLadder .fdl-switch{background:#3d3d42}#fdLadder .fdl-switch i{position:absolute;top:2px;left:2px;width:22px;height:22px;border-radius:50%;background:#ffffff;box-shadow:var(--l-shadow-thumb);transition:transform .3s var(--l-ease)}#fdLadder .fdl-sr:checked + .fdl-switch{background:var(--l-green)}#fdLadder .fdl-sr:checked + .fdl-switch i{transform:translateX(18px)}#fdLadder .fdl-sr:focus-visible + .fdl-switch{box-shadow:0 0 0 4px var(--l-blue-ring)}#fdLadder .fdl-bonus{color:var(--l-green);font-weight:600;margin-left:2px}#fdLadder .fdl-bento{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px}#fdLadder .fdl-card{background:var(--l-surface);border:1px solid var(--l-line);border-radius:22px;padding:28px;box-shadow:var(--l-shadow-card);transition:box-shadow .28s var(--l-ease),border-color .28s var(--l-ease2);min-width:0}#fdLadder .fdl-card:hover{border-color:var(--l-line-hover);box-shadow:var(--l-shadow-hover)}#fdLadder .fdl-alloc{grid-column:span 7;display:flex;flex-direction:column;justify-content:space-between;min-height:248px}#fdLadder .fdl-corpus{grid-column:span 5;display:flex;flex-direction:column;justify-content:space-between;min-height:248px}#fdLadder .fdl-timeline{grid-column:span 12}#fdLadder .fdl-eyebrow{font-size:12px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--l-text3)}#fdLadder .fdl-alloc-row{display:flex;align-items:baseline;gap:6px;margin-top:10px}#fdLadder .fdl-cur{font-size:36px;font-weight:500;color:var(--l-text3);letter-spacing:-.02em;user-select:none}#fdLadder .fdl-alloc-input{width:100%;min-width:0;border:0;background:transparent;font:inherit;font-size:52px;font-weight:600;letter-spacing:-.04em;line-height:1.05;color:var(--l-text);outline:none;padding:0;font-variant-numeric:tabular-nums}#fdLadder .fdl-alloc-input:focus{color:var(--l-blue)}#fdLadder .fdl-alloc-meta{margin:8px 0 0;font-size:13px;color:var(--l-text2);font-variant-numeric:tabular-nums}#fdLadder .fdl-slider-wrap{position:relative;height:28px;display:flex;align-items:center;margin:18px 0 16px}#fdLadder .fdl-track-bg{position:absolute;left:0;right:0;height:4px;border-radius:2px;background:var(--l-track);pointer-events:none}#fdLadder .fdl-track-fill{position:absolute;left:0;height:4px;border-radius:2px;background:var(--l-blue);pointer-events:none;transition:width .08s linear}#fdLadder .fdl-range{position:relative;z-index:2;-webkit-appearance:none;appearance:none;width:100%;height:28px;background:transparent;cursor:pointer;outline:none;margin:0}#fdLadder .fdl-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:24px;height:24px;border-radius:50%;background:#ffffff;border:1px solid rgba(0,0,0,.08);box-shadow:var(--l-shadow-thumb);cursor:grab;transition:transform .2s var(--l-ease),box-shadow .2s var(--l-ease2)}#fdLadder .fdl-range::-webkit-slider-thumb:hover{transform:scale(1.08)}#fdLadder .fdl-range::-webkit-slider-thumb:active{cursor:grabbing;transform:scale(.98);box-shadow:0 0 0 5px var(--l-blue-ring),var(--l-shadow-thumb)}#fdLadder .fdl-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 5px var(--l-blue-ring),var(--l-shadow-thumb)}#fdLadder .fdl-range::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:#ffffff;border:1px solid rgba(0,0,0,.08);box-shadow:var(--l-shadow-thumb);cursor:grab}#fdLadder .fdl-presets{display:flex;flex-wrap:wrap;gap:8px}#fdLadder .fdl-preset{appearance:none;border:1px solid transparent;background:var(--l-subtle);color:var(--l-text);font:inherit;font-size:13px;font-weight:500;padding:7px 14px;border-radius:999px;cursor:pointer;font-variant-numeric:tabular-nums;transition:background-color .2s var(--l-ease2),color .2s var(--l-ease2),transform .18s var(--l-ease)}#fdLadder .fdl-preset:hover:not([aria-pressed=\"true\"]){background:var(--l-pill-hover)}#fdLadder .fdl-preset:active{transform:scale(.96)}#fdLadder .fdl-preset[aria-pressed=\"true\"]{background:var(--l-blue-solid);color:#ffffff;font-weight:600}#fdLadder .fdl-preset:focus-visible{outline:2px solid var(--l-blue-solid);outline-offset:2px}#fdLadder .fdl-corpus-val{font-size:48px;font-weight:600;letter-spacing:-.04em;line-height:1.08;color:var(--l-text);margin-top:10px;font-variant-numeric:tabular-nums}#fdLadder .fdl-corpus-cap{margin:6px 0 0;font-size:13px;color:var(--l-text2);font-variant-numeric:tabular-nums}#fdLadder .fdl-submetrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding-top:20px;border-top:1px solid var(--l-divider);margin-top:20px}#fdLadder .fdl-mlabel{font-size:12px;font-weight:500;color:var(--l-text3);margin-bottom:4px}#fdLadder .fdl-mval{font-size:16px;font-weight:600;letter-spacing:-.015em;color:var(--l-text);font-variant-numeric:tabular-nums}#fdLadder .fdl-green{color:var(--l-green)}#fdLadder .fdl-blue{color:var(--l-blue)}#fdLadder .fdl-tl-head{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:24px}#fdLadder .fdl-tl-title{margin:0;font-size:20px;font-weight:600;letter-spacing:-.02em;color:var(--l-text)}#fdLadder .fdl-legend{display:flex;align-items:center;gap:16px;font-size:12px;font-weight:500;color:var(--l-text2)}#fdLadder .fdl-legend span{display:inline-flex;align-items:center;gap:7px}#fdLadder .fdl-legend i{width:9px;height:9px;border-radius:50%;display:inline-block}#fdLadder .fdl-dot-ink{background:var(--l-text)}#fdLadder .fdl-dot-green{background:var(--l-green)}#fdLadder .fdl-stage{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px;align-items:end;min-height:236px;padding:8px 4px 12px}#fdLadder .fdl-stage.is-3{grid-template-columns:repeat(3,minmax(0,1fr))}#fdLadder .fdl-rung{appearance:none;border:0;background:transparent;font:inherit;width:100%;min-width:0;display:flex;flex-direction:column;align-items:center;cursor:pointer;padding:12px 10px;border-radius:16px;color:var(--l-text);transition:opacity .25s var(--l-ease2),background-color .22s var(--l-ease2),transform .28s var(--l-ease)}#fdLadder .fdl-rung:focus-visible{outline:2px solid var(--l-blue-solid);outline-offset:2px}#fdLadder .fdl-stage.has-selection .fdl-rung:not(.is-active){opacity:.42}#fdLadder .fdl-stage.has-selection .fdl-rung:not(.is-active):hover{opacity:.78;background:rgba(0,0,0,.02)}html[data-theme=\"dark\"] #fdLadder .fdl-stage.has-selection .fdl-rung:not(.is-active):hover{background:rgba(255,255,255,.04)}#fdLadder .fdl-rung.is-active{opacity:1;background:var(--l-subtle)}#fdLadder .fdl-rung-top{font-size:14px;font-weight:600;letter-spacing:-.015em;color:var(--l-text);margin-bottom:10px;white-space:nowrap;font-variant-numeric:tabular-nums;transition:color .2s var(--l-ease2),transform .28s var(--l-ease)}#fdLadder .fdl-rung.is-active .fdl-rung-top{color:var(--l-blue);transform:translateY(-2px)}#fdLadder .fdl-bar-well{width:100%;max-width:78px;height:156px;display:flex;flex-direction:column;justify-content:flex-end;align-items:stretch}#fdLadder .fdl-bar-stack{width:100%;height:100%;display:flex;flex-direction:column;justify-content:flex-end;transform-origin:bottom center;transition:transform .34s var(--l-ease);animation:fdlRise .55s var(--l-ease) both}#fdLadder .fdl-rung.is-active .fdl-bar-stack{transform:scaleX(1.06)}#fdLadder .fdl-bar{display:block;width:100%;transition:height .55s var(--l-ease)}#fdLadder .fdl-bar-int{background:var(--l-green);border-radius:8px 8px 0 0;margin-bottom:2px;min-height:4px}#fdLadder .fdl-bar-pr{background:var(--l-text);border-radius:0 0 8px 8px;min-height:8px}#fdLadder .fdl-rung-year{font-size:14px;font-weight:600;color:var(--l-text);margin-top:12px}#fdLadder .fdl-rung-sub{font-size:12px;color:var(--l-text2);margin-top:2px;font-variant-numeric:tabular-nums}@keyframes fdlRise{from{transform:scaleY(.08);opacity:.2}to{transform:scaleY(1);opacity:1}}#fdLadder .fdl-detail{margin-top:20px;padding:18px 22px;background:var(--l-canvas);border:1px solid var(--l-line);border-radius:14px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px;align-items:center}#fdLadder .fdl-dlabel{font-size:12px;font-weight:500;color:var(--l-text3);margin-bottom:4px}#fdLadder .fdl-dval{font-size:16px;font-weight:600;letter-spacing:-.015em;color:var(--l-text);font-variant-numeric:tabular-nums}#fdLadder .fdl-note{margin:14px 0 0;font-size:12px;color:var(--l-text3);line-height:1.5}#fdLadder .fdl-note strong{color:var(--l-text);font-weight:600;font-variant-numeric:tabular-nums}@media(max-width:960px){#fdLadder .fdl-alloc,#fdLadder .fdl-corpus{grid-column:span 12;min-height:0}#fdLadder .fdl-detail{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:640px){#fdLadder .fdl-head{gap:16px}#fdLadder .fdl-card{padding:20px;border-radius:18px}#fdLadder .fdl-title{font-size:26px}#fdLadder .fdl-alloc-input{font-size:38px}#fdLadder .fdl-cur{font-size:26px}#fdLadder .fdl-corpus-val{font-size:36px}#fdLadder .fdl-submetrics{grid-template-columns:1fr;gap:10px}#fdLadder .fdl-stage,#fdLadder .fdl-stage.is-3{gap:6px;padding-left:0;padding-right:0}#fdLadder .fdl-rung{padding:8px 3px;border-radius:12px}#fdLadder .fdl-rung-top{font-size:10.5px;letter-spacing:-.03em;margin-bottom:8px}#fdLadder .fdl-bar-well{height:132px}#fdLadder .fdl-rung-year{font-size:12px;margin-top:10px}#fdLadder .fdl-rung-sub{font-size:10.5px;text-align:center}#fdLadder .fdl-detail{grid-template-columns:repeat(2,minmax(0,1fr));padding:16px}}@media(prefers-reduced-motion:reduce){#fdLadder .fdl-glider,#fdLadder .fdl-bar-stack,#fdLadder .fdl-bar,#fdLadder .fdl-rung,#fdLadder .fdl-switch,#fdLadder .fdl-switch i,#fdLadder .fdl-range::-webkit-slider-thumb,#fdLadder .fdl-preset,#fdLadder .fdl-card{animation:none;transition:none}}";
      document.head.appendChild(s);
    }
    function ladFmt(v) {
      try { return Number(Math.round(v)).toLocaleString('en-IN'); } catch (e) { return String(Math.round(v)); }
    }
    function buildLadderShell(host) {
      host.innerHTML = '<div class="fdl-shell">' +
        '<header class="fdl-head"><div>' +
          '<h3 class="fdl-title" id="fdLadderTitle">Fixed Deposit Ladder</h3>' +
          '<p class="fdl-sub">Split your capital across staggered maturities so one tranche unlocks every year while compounding continues.</p>' +
        '</div><div class="fdl-controls">' +
          '<div class="fdl-seg" id="fdlSeg" role="group" aria-label="Number of ladder rungs" data-active="5">' +
            '<span class="fdl-glider" aria-hidden="true"></span>' +
            '<button type="button" class="fdl-segbtn" data-ladder="3" aria-pressed="false">3 rungs · 1/3/5y</button>' +
            '<button type="button" class="fdl-segbtn" data-ladder="5" aria-pressed="true">5 rungs · 1–5y</button>' +
          '</div>' +
          '<label class="fdl-toggle"><input id="fdlSenior" class="fdl-sr" type="checkbox"><span class="fdl-switch" aria-hidden="true"><i></i></span><span>Senior Citizen <span class="fdl-bonus">(+0.50%)</span></span></label>' +
        '</div></header>' +
        '<div class="fdl-bento">' +
          '<article class="fdl-card fdl-alloc">' +
            '<div>' +
              '<div class="fdl-eyebrow">Total Allocation</div>' +
              '<div class="fdl-alloc-row"><span class="fdl-cur">₹</span><input id="fdlAllocInput" class="fdl-alloc-input" type="text" inputmode="numeric" value="5,00,000" aria-label="Total allocation amount in rupees"></div>' +
              '<p class="fdl-alloc-meta" id="fdlPerRungMeta">—</p>' +
            '</div>' +
            '<div>' +
              '<div class="fdl-slider-wrap"><div class="fdl-track-bg"></div><div class="fdl-track-fill" id="fdlSliderFill"></div>' +
                '<input id="fdlDeposit" class="fdl-range" type="range" min="50000" max="5000000" step="50000" value="500000" aria-label="Total allocation slider"></div>' +
              '<div class="fdl-presets" role="group" aria-label="Allocation presets">' +
                '<button type="button" class="fdl-preset" data-fdlpreset="100000">₹1L</button>' +
                '<button type="button" class="fdl-preset" data-fdlpreset="250000">₹2.5L</button>' +
                '<button type="button" class="fdl-preset" data-fdlpreset="500000">₹5L</button>' +
                '<button type="button" class="fdl-preset" data-fdlpreset="1000000">₹10L</button>' +
                '<button type="button" class="fdl-preset" data-fdlpreset="2500000">₹25L</button>' +
              '</div>' +
            '</div>' +
          '</article>' +
          '<article class="fdl-card fdl-corpus">' +
            '<div>' +
              '<div class="fdl-eyebrow">Maturity Corpus</div>' +
              '<div class="fdl-corpus-val" id="fdlKpiMaturity">—</div>' +
              '<p class="fdl-corpus-cap" id="fdlCorpusCap">—</p>' +
            '</div>' +
            '<div class="fdl-submetrics">' +
              '<div><div class="fdl-mlabel">Invested Capital</div><div class="fdl-mval" id="fdlKpiPrincipal">—</div></div>' +
              '<div><div class="fdl-mlabel">Total Return</div><div class="fdl-mval fdl-green" id="fdlKpiInterest">—</div></div>' +
              '<div><div class="fdl-mlabel">Effective Yield</div><div class="fdl-mval" id="fdlKpiYield">—</div></div>' +
            '</div>' +
          '</article>' +
          '<article class="fdl-card fdl-timeline">' +
            '<div class="fdl-tl-head"><h4 class="fdl-tl-title">Maturity Timeline</h4>' +
              '<div class="fdl-legend"><span><i class="fdl-dot-ink"></i>Principal</span><span><i class="fdl-dot-green"></i>Interest Earned</span></div></div>' +
            '<div class="fdl-stage" id="fdlGrid" role="list" aria-label="Year-by-year maturity rungs"></div>' +
            '<div class="fdl-detail" id="fdlInspector" aria-live="polite">' +
              '<div><div class="fdl-dlabel">Principal</div><div class="fdl-dval" id="fdlInspPrincipal">—</div></div>' +
              '<div><div class="fdl-dlabel">Rate (p.a.)</div><div class="fdl-dval" id="fdlInspRate">—</div></div>' +
              '<div><div class="fdl-dlabel">Maturity Date</div><div class="fdl-dval" id="fdlInspDate">—</div></div>' +
              '<div><div class="fdl-dlabel">Interest Earned</div><div class="fdl-dval fdl-green" id="fdlInspInterest">—</div></div>' +
              '<div><div class="fdl-dlabel">Maturity Value</div><div class="fdl-dval fdl-blue" id="fdlInspMaturity">—</div></div>' +
            '</div>' +
            '<p class="fdl-note">Quarterly compounding. Two-year and four-year rates are interpolated between the 1Y, 3Y and 5Y benchmarks. A single 3-year FD would return <strong id="fdlCompare">—</strong>.</p>' +
          '</article>' +
        '</div>' +
      '</div>';
      var shell = host.querySelector('.fdl-shell');
      shell.addEventListener('click', function (e) {
        var rung = e.target.closest && e.target.closest('[data-fdlyear]');
        if (rung) { ladSel = Number(rung.getAttribute('data-fdlyear')) || 1; ladHover = null; updateLadder(); return; }
        var pre = e.target.closest && e.target.closest('[data-fdlpreset]');
        if (pre) { st.amount = Number(pre.getAttribute('data-fdlpreset')) || 500000; updateCalc(); }
      });
      shell.addEventListener('input', function (e) {
        if (e.target.id === 'fdlDeposit') { st.amount = Number(e.target.value) || 500000; updateCalc(); return; }
        if (e.target.id === 'fdlAllocInput') {
          var digits = e.target.value.replace(/[^0-9]/g, '');
          if (!digits) return;
          var val = Math.min(10000000, Math.max(10000, parseInt(digits, 10)));
          st.amount = val; updateCalc();
        }
      });
      shell.addEventListener('focusout', function (e) {
        if (e.target.id === 'fdlAllocInput') e.target.value = ladFmt(st.amount);
      });
      shell.addEventListener('change', function (e) {
        if (e.target.id === 'fdlSenior') {
          st.citizen = e.target.checked ? 'senior' : 'general';
          $$('[data-citizen]').forEach(function (p) { p.setAttribute('aria-pressed', p.getAttribute('data-citizen') === st.citizen ? 'true' : 'false'); });
          updateCalc();
        }
      });
      shell.addEventListener('mouseover', function (e) {
        var r = e.target.closest && e.target.closest('.fdl-rung'); if (!r) return;
        var y = Number(r.getAttribute('data-fdlyear'));
        if (ladHover !== y) { ladHover = y; updateLadder(); }
      });
      shell.addEventListener('mouseout', function (e) {
        var r = e.target.closest && e.target.closest('.fdl-rung'); if (!r) return;
        if (e.relatedTarget && r.contains(e.relatedTarget)) return;
        if (ladHover !== null) { ladHover = null; updateLadder(); }
      });
    }
    function updateLadder() {
      var host = $('#fdLadder'); if (!host) return;
      var shell = host.querySelector('.fdl-shell'); if (!shell) return;
      var years = st.ladderRungs === 3 ? [1, 3, 5] : [1, 2, 3, 4, 5];
      if (years.indexOf(ladSel) < 0) ladSel = years[0];
      var cat = st.category === 'all' ? 'private' : st.category;
      var fr = M.fdRates({ id: 'calc-' + cat, category: cat }, tier());
      var ratesByYear = st.ladderRungs === 3
        ? { 1: fr.y1, 3: fr.y3, 5: fr.y5 }
        : { 1: fr.y1, 2: (fr.y1 + fr.y3) / 2, 3: fr.y3, 4: (fr.y3 + fr.y5) / 2, 5: fr.y5 };
      var L = D.ladder(st.amount, ratesByYear);
      if (!L.rungs.length) return;
      var totalInterest = L.totalMaturity - st.amount;
      var b3 = D.fdMaturity(st.amount, fr.y3, 3).maturity;
      var now = new Date(), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      var startMon = MON[now.getMonth()], y0 = now.getFullYear();
      function g(id) { return shell.querySelector('#' + id); }
      var seg = g('fdlSeg'); if (seg) seg.setAttribute('data-active', String(st.ladderRungs));
      Array.prototype.forEach.call(shell.querySelectorAll('[data-ladder]'), function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-ladder')) === st.ladderRungs)); });
      g('fdlAllocInput').value = document.activeElement === g('fdlAllocInput') ? g('fdlAllocInput').value : ladFmt(st.amount);
      g('fdlPerRungMeta').textContent = inr(L.rungs[0].amount) + ' per tranche · ' + (st.ladderRungs === 5 ? 'Matures every year' : 'Matures in years 1, 3 & 5');
      g('fdlKpiMaturity').textContent = inr(L.totalMaturity);
      g('fdlCorpusCap').textContent = 'Combined payout across ' + years.length + ' staggered deposits';
      g('fdlKpiPrincipal').textContent = inr(st.amount);
      g('fdlKpiInterest').textContent = '+' + inr(totalInterest);
      g('fdlKpiYield').textContent = C.pct(L.blendedYieldPct, 2);
      g('fdlCompare').textContent = inr(b3);
      var range = g('fdlDeposit'), MIN = 50000, MAX = 5000000;
      var clamped = Math.min(MAX, Math.max(MIN, Math.round(st.amount / 50000) * 50000));
      if (document.activeElement !== range) range.value = String(clamped);
      var fill = g('fdlSliderFill'); if (fill) fill.style.width = (((+range.value - MIN) / (MAX - MIN)) * 100).toFixed(2) + '%';
      Array.prototype.forEach.call(shell.querySelectorAll('[data-fdlpreset]'), function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-fdlpreset')) === st.amount)); });
      g('fdlSenior').checked = st.citizen !== 'general';
      var grid = g('fdlGrid');
      grid.className = 'fdl-stage has-selection' + (st.ladderRungs === 3 ? ' is-3' : '');
      var cols = grid.querySelectorAll('.fdl-rung');
      if (cols.length !== L.rungs.length) {
        grid.innerHTML = L.rungs.map(function (r, i) {
          return '<button type="button" class="fdl-rung" data-fdlyear="' + r.years + '" role="listitem" aria-pressed="false">' +
            '<span class="fdl-rung-top"></span>' +
            '<span class="fdl-bar-well"><span class="fdl-bar-stack" style="animation-delay:' + (i * 45) + 'ms"><span class="fdl-bar fdl-bar-int"></span><span class="fdl-bar fdl-bar-pr"></span></span></span>' +
            '<span class="fdl-rung-year">Year ' + r.years + '</span><span class="fdl-rung-sub"></span></button>';
        }).join('');
        cols = grid.querySelectorAll('.fdl-rung');
      }
      var maxM = Math.max.apply(null, L.rungs.map(function (r) { return r.maturity; })) || 1;
      var activeYear = ladHover !== null && years.indexOf(ladHover) >= 0 ? ladHover : ladSel;
      L.rungs.forEach(function (r, i) {
        var btn = cols[i]; if (!btn) return;
        var active = r.years === activeYear;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', r.years === ladSel ? 'true' : 'false');
        btn.querySelector('.fdl-rung-top').textContent = inr(r.maturity);
        btn.querySelector('.fdl-rung-sub').textContent = C.pct(r.rate, 2) + ' · ' + startMon + ' ' + (y0 + r.years);
        btn.querySelector('.fdl-bar-pr').style.height = ((r.amount / maxM) * 100).toFixed(2) + '%';
        btn.querySelector('.fdl-bar-int').style.height = ((r.interest / maxM) * 100).toFixed(2) + '%';
      });
      var sel = L.rungs.filter(function (r) { return r.years === activeYear; })[0] || L.rungs[0];
      g('fdlInspPrincipal').textContent = inr(sel.amount);
      g('fdlInspRate').textContent = C.pct(sel.rate, 2);
      g('fdlInspDate').textContent = startMon + ' ' + (y0 + sel.years);
      g('fdlInspInterest').textContent = '+' + inr(sel.interest);
      g('fdlInspMaturity').textContent = inr(sel.maturity);
    }
    function renderLadder(res) {
      var host = $('#fdLadder'); if (!host) return;
      if (st.product === 'rd' || res.kind !== 'FD') {
        host.innerHTML = '<div class="ab-card"><p class="ab-small ab-muted" style="margin:0">Laddering applies to lump-sum FDs — switch to the Fixed Deposit mode to plan a ladder.</p></div>';
        return;
      }
      if (!host.querySelector('.fdl-shell')) buildLadderShell(host);
      updateLadder();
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
      st.textContent = '#bankingDash .fd-fan{position:relative;margin-top:14px;isolation:isolate}' +
        '#bankingDash .fd-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}' +
        '#bankingDash .fd-fan-head{display:flex;justify-content:center;text-align:center}' +
        '#bankingDash .fd-fan-head .ab-card-title{margin:0}' +
        // Slowed aurora behind the deck: three soft brand-tinted washes drifting on the gap the fan leaves
        // under the pick. Decorative only (aria-hidden), transform-animated so it paints on the compositor.
        '#bankingDash .fd-fan-aurora{position:absolute;left:50%;bottom:34px;width:min(820px,94%);height:270px;transform:translateX(-50%);z-index:0;opacity:.9;filter:blur(32px) saturate(1.75);pointer-events:none}' +
        '#bankingDash .fd-fan-aurora i{position:absolute;inset:0;border-radius:50%;display:block;will-change:transform}' +
        '#bankingDash .fd-fan-aurora i:nth-child(1){background:radial-gradient(closest-side,rgba(13,148,136,.95),rgba(13,148,136,0) 68%);animation:fdAur1 17s ease-in-out infinite alternate}' +
        '#bankingDash .fd-fan-aurora i:nth-child(2){background:radial-gradient(closest-side,rgba(29,78,216,.7),rgba(29,78,216,0) 68%);animation:fdAur2 23s ease-in-out infinite alternate}' +
        '#bankingDash .fd-fan-aurora i:nth-child(3){background:radial-gradient(closest-side,rgba(245,158,11,.6),rgba(245,158,11,0) 68%);animation:fdAur3 29s ease-in-out infinite alternate}' +
        '@keyframes fdAur1{from{transform:translate3d(-20%,6%,0) scale(.86)}to{transform:translate3d(14%,-8%,0) scale(1.18)}}' +
        '@keyframes fdAur2{from{transform:translate3d(18%,-6%,0) scale(1.1)}to{transform:translate3d(-12%,8%,0) scale(.9)}}' +
        '@keyframes fdAur3{from{transform:translate3d(0,10%,0) scale(.92)}to{transform:translate3d(6%,-6%,0) scale(1.14)}}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash .fd-fan-aurora i{animation:none}}' +
        '#bankingDash .fd-fan-stage{position:relative;height:400px;overflow-x:clip}' +
        '#bankingDash .fd-fan-stage:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:6px;border-radius:20px}' +
        '#bankingDash .fd-fan-card{position:absolute;top:16px;left:0;right:0;margin:0 auto;width:340px;height:420px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:24px;border-radius:26px;overflow:hidden;cursor:pointer;text-align:center;color:#0F172A;transform-origin:50% 125%;will-change:transform;' +
          'background:#fff;' +
          'box-shadow:0 12px 26px -16px rgba(15,23,42,.42),inset 0 0 0 1px color-mix(in srgb,var(--fd-acc,#1E3A8A) 20%,#C6D2E0);' +
          'transition:transform .6s cubic-bezier(.22,1.15,.36,1),opacity .3s ease,box-shadow .4s ease}' +
        '#bankingDash .fd-fan-card.is-active{cursor:default;box-shadow:0 28px 50px -24px rgba(15,23,42,.5),inset 0 0 0 1px color-mix(in srgb,var(--fd-acc,#1E3A8A) 46%,#D3DCE8)}' +
        '#bankingDash .fd-fan-top{position:relative;display:flex;justify-content:center}' +
        '#bankingDash .fd-fan-badge{font-size:10.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;padding:5px 11px;border-radius:999px;background:color-mix(in srgb,var(--fd-acc,#1E3A8A) 10%,#fff);border:1px solid color-mix(in srgb,var(--fd-acc,#1E3A8A) 26%,#fff);color:#0F172A}' +
        '#bankingDash .fd-fan-mark{display:flex;align-items:center;justify-content:center;width:150px;height:104px;margin:8px auto 10px}' +
        '#bankingDash .fd-fan-logo{width:100%;height:100%;object-fit:contain;display:block}' +
        '#bankingDash .fd-fan-glyph{width:100%;height:100%;color:var(--fd-acc,#0F766E)}' +
        '#bankingDash .fd-fan-mid{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%}' +
        '#bankingDash .fd-fan-label{margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#64748B}' +
        '#bankingDash .fd-fan-metric{font-family:var(--ab-serif);font-size:46px;font-weight:700;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}' +
        '#bankingDash .fd-fan-metric span{margin-left:6px;font-family:var(--ab-sans);font-size:13px;font-weight:600;letter-spacing:0;color:#64748B}' +
        '#bankingDash .fd-fan-name{display:block;margin-top:14px;font-size:19px;font-weight:700;line-height:1.25}' +
        '#bankingDash .fd-fan-sub{margin:4px 0 0;font-size:13px;line-height:1.45;color:#475569}' +
        '#bankingDash .fd-fan-foot{position:relative;width:100%;padding-top:14px;border-top:1px solid #E6EBF2;font-size:12.5px;font-weight:600;letter-spacing:.02em;color:#475569}' +
        // A card behind the pick is a designed back: an inset hairline frame and the institution's own mark,
        // sized to sit fully inside the face so nothing is cut at the card edge. Only the pick carries text.
        '#bankingDash .fd-fan-card:not(.is-active){justify-content:center}' +
        '#bankingDash .fd-fan-card:not(.is-active)::after{content:"";position:absolute;inset:11px;border-radius:18px;border:1px solid color-mix(in srgb,var(--fd-acc,#1E3A8A) 15%,#fff);pointer-events:none}' +
        '#bankingDash .fd-fan-card:not(.is-active) .fd-fan-top,#bankingDash .fd-fan-card:not(.is-active) .fd-fan-label,#bankingDash .fd-fan-card:not(.is-active) .fd-fan-metric,#bankingDash .fd-fan-card:not(.is-active) .fd-fan-name,#bankingDash .fd-fan-card:not(.is-active) .fd-fan-sub,#bankingDash .fd-fan-card:not(.is-active) .fd-fan-foot{display:none}' +
        '#bankingDash .fd-fan-card:not(.is-active) .fd-fan-mid{justify-content:center;align-items:center}' +
        '#bankingDash .fd-fan-card:not(.is-active) .fd-fan-mark{width:76%;height:56%;margin:0;opacity:.3}' +
        '#bankingDash .fd-fan-ctl{position:relative;z-index:60;display:flex;align-items:center;justify-content:center;gap:14px;margin-top:20px}' +
        '#bankingDash .fd-fan-btn{width:42px;height:42px;border-radius:50%;border:1px solid var(--ab-border-strong);background:var(--ab-card);color:var(--ab-text);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:border-color .2s,color .2s}' +
        '#bankingDash .fd-fan-btn:hover{border-color:var(--ab-indigo);color:var(--ab-indigo)}' +
        '#bankingDash .fd-fan-dots{display:flex;align-items:center;gap:2px;padding:6px 10px;border-radius:999px;border:1px solid var(--ab-border);background:var(--ab-card)}' +
        '#bankingDash .fd-fan-dot{position:relative;width:24px;height:24px;padding:0;border:0;background:transparent;cursor:pointer}' +
        '#bankingDash .fd-fan-dot::after{content:"";position:absolute;inset:0;margin:auto;width:8px;height:8px;border-radius:999px;background:color-mix(in srgb,var(--ab-muted) 45%,transparent);transition:width .3s ease,background .2s}' +
        '#bankingDash .fd-fan-dot:hover::after{background:var(--ab-muted)}' +
        '#bankingDash .fd-fan-dot[aria-current]::after{width:22px;background:var(--ab-text)}' +
        '#bankingDash .fd-fan-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
        '@media (min-width:641px) and (max-width:900px){#bankingDash .fd-fan-card{width:300px;height:370px;padding:22px}' +
          '#bankingDash .fd-fan-metric{font-size:40px}' +
          '#bankingDash .fd-fan-mark{width:132px;height:92px}}' +
        '@media (max-width:640px){#bankingDash .fd-fan-card{width:min(276px,78vw);height:372px;padding:20px}' +
          // Full-bleed stage: the fan is cut by the screen edge, not by an invisible column line.
          '#bankingDash .fd-fan-stage{margin-inline:calc(50% - 50vw)}' +
          '#bankingDash .fd-fan-metric{font-size:36px}' +
          '#bankingDash .fd-fan-name{font-size:17px}' +
          '#bankingDash .fd-fan-mark{width:118px;height:82px;margin:6px auto 8px}}' +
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
      var prod = e.target.closest && e.target.closest('[data-prod]'); if (prod) { st.product = prod.getAttribute('data-prod'); st.rateAdj = null; if (st.product === 'taxsaver') st.amount = Math.min(150000, st.amount); $$('[data-prod]').forEach(function (b) { b.setAttribute('aria-pressed', b === prod ? 'true' : 'false'); }); renderFields(); return; }
      var cit = e.target.closest && e.target.closest('[data-citizen]'); if (cit) { st.citizen = cit.getAttribute('data-citizen'); st.rateAdj = null; $$('[data-citizen]').forEach(function (b) { b.setAttribute('aria-pressed', b === cit ? 'true' : 'false'); }); renderMatrix(); var ri = $('#fdRateInput'); if (ri && document.activeElement === ri) ri.blur(); updateCalc(); return; }
      var slab = e.target.closest && e.target.closest('[data-slab]'); if (slab) { st.slab = Number(slab.getAttribute('data-slab')) || 0; $$('[data-slab]').forEach(function (b) { b.setAttribute('aria-pressed', b === slab ? 'true' : 'false'); }); updateCalc(); return; }
      var amtChip = e.target.closest && e.target.closest('[data-fdcamt]'); if (amtChip) { var av = Number(amtChip.getAttribute('data-fdcamt')); st.amount = st.product === 'taxsaver' ? Math.min(150000, av) : av; updateCalc(); return; }
      var yrChip = e.target.closest && e.target.closest('[data-fdcyrs]'); if (yrChip) { st.years = C.clamp(Number(yrChip.getAttribute('data-fdcyrs')) || st.years, 1, 20); updateCalc(); return; }
      var rdmChip = e.target.closest && e.target.closest('[data-fdcrdm]'); if (rdmChip) { st.rdMonthly = Number(rdmChip.getAttribute('data-fdcrdm')) || st.rdMonthly; updateCalc(); return; }
      var rdmoChip = e.target.closest && e.target.closest('[data-fdcrdmo]'); if (rdmoChip) { st.rdMonths = C.clamp(Number(rdmoChip.getAttribute('data-fdcrdmo')) || st.rdMonths, 6, 120); updateCalc(); return; }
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
      else if (id === 'fdAmountR') { st.amount = Math.max(10000, Number(e.target.value) || st.amount); if (st.product === 'taxsaver') st.amount = Math.min(150000, st.amount); updateCalc(); }
      else if (id === 'fdYearsR') { st.years = C.clamp(Number(e.target.value) || st.years, 1, 20); updateCalc(); }
      else if (id === 'fdRateInput' || id === 'fdRateR') { var rv = parseFloat(e.target.value); if (isFinite(rv)) { st.rateAdj = C.clamp(rv, 2, 15); updateCalc(); } }
      else if (id === 'fdRdMonthlyR') { st.rdMonthly = Math.max(500, Number(e.target.value) || st.rdMonthly); updateCalc(); }
      else if (id === 'fdRdMonthsR') { st.rdMonths = C.clamp(Math.round(Number(e.target.value) || st.rdMonths), 6, 120); updateCalc(); }
    });

    C.initCarousels(el);
    C.onThemeChange(function () { updateCalc(); });
    injectFanCss(); injectLadderCss(); injectCalcCss(); renderHighlights(); renderFields(); renderPills(); renderMatrix(); updateCalc(); renderFaq(); injectFaqCss(); injectSchema();
  }

  root.SHDashboards.fd = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
