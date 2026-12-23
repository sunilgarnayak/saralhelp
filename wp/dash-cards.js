/* Dashboard 3 — Credit Cards studio: 3D card fan carousel, Spend-to-Reward optimizer, filterable grid,
   slide-over detail drawer, 3-card compare modal. Source: wp/dash-cards.js. R2: media/site/dash-cards.vN.js.
   v9: the Featured-cards rail is replaced by a full-bleed dark FAN CAROUSEL (5 visible real cards on an
   infinite arc; drag / click-side / arrow keys / horizontal wheel; details panel with real fee, lounge
   and forex pills + a Full terms button that opens the existing v7 modal). Card faces reuse the real
   ccArt brand colours/images. Dark display case in both site themes; reduced motion = instant reposition.
   v10: static AURORA band in the house hero palette (blue/teal glows on near-black) that dissolves into
   the page at the band's top and bottom edges (mask fade, no animation); card art is transparent-keyed
   (cards/v3 keys) so cards float directly on the aurora — white display-case shells removed; fan cards
   enlarged (352px desktop).
   v11: band edges are crisp (mask fade removed — it mixed dark into the white page as grey mud).
   v12: FAQ ported to the Bank Directory's glass FAQ shell (sidebar category tabs + search + animated
   accordion, dfq-* classes with cc-namespaced ids so both dashboards mount on page 17); FAQ_QA text +
   FAQPage JSON-LD untouched — categories and search are presentation only.
   v7: card detail opens as a CENTERED modal (C.openModal + modalShell) with a 2-col grid:
   fees as colourful tiles, effective reward-rate bar block next to the rewards donut,
   who-should alerts left, facts dl right; disclaimer in the shell foot. Scoped CSS in
   #sh-cc-css (same .dir-* classes the bank-directory dossier injects).
   v6: compare-modal PDF rebuilt on the shared SHCore PDF chrome (pdfOpen/pdfSection/pdfTable/pdfLine/pdfFoot).
   v4: fee math per CA method (18% GST on fees, spend-threshold waiver check), effective-return output strip,
   sort select (net value / lowest fee / most lounges / lowest forex), zero-forex filter pill, fee-waived badges,
   Chart.js reward-breakdown donut in the detail drawer, compare winner highlight + PDF export,
   visible statutory-style FAQ + WebApplication/FAQPage + CreditCard ItemList JSON-LD (mirrors rendered text). */
(function (root) {
  'use strict';
  var doc = root.document;
  // Scoped modal-pop styles — shared with dash-directory's dossier (aurora-banking.css is an owner file).
  if (doc.head && !doc.getElementById('sh-cc-css')) {
    var ccCss = doc.createElement('style');
    ccCss.id = 'sh-cc-css';
    ccCss.textContent =
      '.dir-grid{display:grid;grid-template-columns:1fr;gap:16px}' +
      '@media(min-width:760px){.dir-grid{grid-template-columns:1fr 1fr;align-items:start}}' +
      '.dir-tiles{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px}' +
      '.dir-tile{border-radius:12px;padding:9px 12px;border:1px solid var(--ab-border)}' +
      '.dir-tile span{display:block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--ab-muted);margin-bottom:2px}' +
      '.dir-tile b{font-size:13px;font-weight:700;line-height:1.3;word-break:break-word}' +
      '.dir-bar{display:grid;grid-template-columns:minmax(72px,96px) 1fr 58px;gap:8px;align-items:center;margin-bottom:8px}' +
      '.dir-bar-l{font-size:12px;color:var(--ab-muted)}' +
      '.dir-bar-t{height:10px;border-radius:6px;background:var(--ab-indigo-soft);overflow:hidden;display:block}' +
      '.dir-bar-t i{display:block;height:100%;border-radius:6px}' +
      '.dir-bar b{font-size:12px;text-align:right}' +
      '.dir-bars{margin-bottom:12px}' +
      '.ab-modal-panel .ab-cc-scene{max-width:380px;margin-inline:auto}' +
      /* v11 fan: full-bleed STATIC aurora band (house hero palette) with crisp edges — the v10 mask
         fade mixed dark into the white page as grey mud; card art floats directly on it (no shells) */
      '.cc-fan-band{position:relative;width:100vw;margin-left:calc(50% - 50vw);padding:92px 24px;overflow:hidden;color:#e8edf4;background:none}' +
      '.cc-fan-band::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;' +
      'background:radial-gradient(900px 430px at 16% 8%,rgba(91,155,255,.15),transparent 62%),' +
      'radial-gradient(1050px 520px at 86% 92%,rgba(47,208,222,.12),transparent 64%),' +
      'radial-gradient(700px 400px at 50% 36%,var(--cc-fan-glow,rgba(91,155,255,.2)),transparent 70%),' +
      'linear-gradient(180deg,#0b1018 0%,#06080d 52%,#0a1017 100%)}' +
      '.cc-fan-head{position:relative;z-index:1;display:flex;justify-content:space-between;align-items:baseline;gap:12px;max-width:1160px;margin:0 auto 4px}' +
      '.ab .cc-fan-band .cc-fan-title{margin:0;font-size:18px;font-weight:800;color:#f4f7fb}' +
      '.cc-fan-hint{font-size:12px;color:rgba(232,237,244,.68)}' +
      '.cc-fan-stage{position:relative;height:clamp(264px,32vw,404px);display:flex;align-items:center;justify-content:center;perspective:1400px;cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none}' +
      '.cc-fan-stage:active{cursor:grabbing}' +
      '.cc-fan-stage{--cc-fan-w:352px;--cc-fan-x1:204px;--cc-fan-x2:368px;--cc-fan-xo:472px}' +
      '.cc-fan-card{position:absolute;width:var(--cc-fan-w);border:0;background:none;padding:0;margin:0;cursor:pointer;transform-origin:center 140%;will-change:transform,opacity,filter;' +
      'transition:transform .7s cubic-bezier(.22,1,.36,1),opacity .7s cubic-bezier(.22,1,.36,1),filter .7s cubic-bezier(.22,1,.36,1)}' +
      '.cc-fan-card .ab-cc{width:100%;border:0;background:transparent;box-shadow:none}' +
      '.cc-fan-card .ab-cc.has-img{background:transparent}' +
      '.cc-fan-card .ab-cc-img{background:transparent;filter:drop-shadow(0 20px 24px rgba(0,0,0,.48))}' +
      /* v10 art is transparent-keyed: no dark img backing anywhere; grid/drawer float on the shell gradient */
      '.ab-cc.has-img .ab-cc-img{background:transparent}' +
      '.cc-fan-card.pos-0{z-index:50;opacity:1;filter:brightness(1) saturate(1.06);transform:translateY(-22px) scale(1.1)}' +
      '.cc-fan-card.pos-0 .ab-cc-img{filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}' +
      '.cc-fan-card.pos-neg-1{z-index:35;opacity:.86;filter:brightness(.84) saturate(.92);transform:translateX(calc(-1*var(--cc-fan-x1))) translateY(12px) rotate(-11deg) scale(.92)}' +
      '.cc-fan-card.pos-pos-1{z-index:35;opacity:.86;filter:brightness(.84) saturate(.92);transform:translateX(var(--cc-fan-x1)) translateY(12px) rotate(11deg) scale(.92)}' +
      '.cc-fan-card.pos-neg-2{z-index:20;opacity:.56;filter:brightness(.68) saturate(.8);transform:translateX(calc(-1*var(--cc-fan-x2))) translateY(56px) rotate(-22deg) scale(.76)}' +
      '.cc-fan-card.pos-pos-2{z-index:20;opacity:.56;filter:brightness(.68) saturate(.8);transform:translateX(var(--cc-fan-x2)) translateY(56px) rotate(22deg) scale(.76)}' +
      '.cc-fan-card.pos-hidden-left{z-index:5;opacity:0;filter:brightness(.4);transform:translateX(calc(-1*var(--cc-fan-xo))) translateY(115px) rotate(-32deg) scale(.6);pointer-events:none}' +
      '.cc-fan-card.pos-hidden-right{z-index:5;opacity:0;filter:brightness(.4);transform:translateX(var(--cc-fan-xo)) translateY(115px) rotate(32deg) scale(.6);pointer-events:none}' +
      '.cc-fan-card.pos-neg-1:hover,.cc-fan-card.pos-pos-1:hover{opacity:.96;filter:brightness(.96) saturate(1)}' +
      '.cc-fan-card.pos-neg-2:hover,.cc-fan-card.pos-pos-2:hover{opacity:.78;filter:brightness(.82) saturate(.9)}' +
      '.cc-fan-card:focus-visible{outline:2px solid #fbbf24;outline-offset:4px;border-radius:18px}' +
      '.cc-fan-card img{pointer-events:none;-webkit-user-drag:none}' +
      '.cc-fan-details{position:relative;z-index:1;text-align:center;margin-top:16px;min-height:128px;transition:opacity .28s ease,transform .32s cubic-bezier(.22,1,.36,1)}' +
      '.cc-fan-details.is-switching{opacity:0;transform:translateY(8px)}' +
      '.cc-fan-cat{display:block;font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:rgba(232,237,244,.72)}' +
      '.cc-fan-name{display:block;font-size:clamp(20px,2.6vw,28px);font-weight:800;letter-spacing:-.01em;margin:6px 0 10px;color:#fff}' +
      '.cc-fan-pills{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-bottom:12px}' +
      '.cc-fan-pill{font-size:12.5px;font-weight:600;color:#eef2f8;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);padding:6px 14px;border-radius:999px}' +
      '.cc-fan-terms{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);color:#fff}' +
      '.cc-fan-terms:hover{background:rgba(255,255,255,.2)}' +
      '@media (max-width:1080px){.cc-fan-stage{--cc-fan-w:300px;--cc-fan-x1:172px;--cc-fan-x2:312px;--cc-fan-xo:408px;height:clamp(250px,34vw,344px)}}' +
      '@media (max-width:760px){.cc-fan-stage{--cc-fan-w:248px;--cc-fan-x1:117px;--cc-fan-x2:200px;--cc-fan-xo:286px;height:288px}}' +
      '@media (max-width:480px){.cc-fan-stage{--cc-fan-w:216px;--cc-fan-x1:85px;--cc-fan-x2:146px;--cc-fan-xo:222px;height:252px}}' +
      '@media (prefers-reduced-motion: reduce){.cc-fan-card,.cc-fan-details{transition:none}}';
    doc.head.appendChild(ccCss);
  }
  root.SHDashboards = root.SHDashboards || {};
  var ICON_L = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  var FEATURED = ['hdfc-infinia-metal', 'icici-emeralde-private-metal', 'axis-atlas', 'icici-amazon-pay', 'hdfc-tata-neu-infinity', 'federal-scapia', 'sbi-cashback'];
  var SPENDS = [['online', 'Online shopping', 15000, 100000, 1000], ['dining', 'Dining & food', 6000, 50000, 500], ['travel', 'Travel', 5000, 100000, 1000], ['fuel', 'Fuel', 4000, 30000, 500], ['upi', 'UPI spends', 5000, 50000, 500]];

  function mount(el, ctx) {
    var C = root.SHCore, B = root.BankLogo;
    var banks = ctx.banks, cards = ctx.cards, esc = C.esc, inr = C.inr;
    var byId = {}; cards.forEach(function (c) { byId[c.id] = c; });
    var bankById = {}; banks.forEach(function (b) { bankById[b.id] = b; });
    var st = { spends: { online: 15000, dining: 6000, travel: 5000, fuel: 4000, upi: 5000 }, filter: 'all', bank: 'all', fee: 'all', sort: 'net', search: '', compare: [] };

    function cardLogo(card, size) {
      var b = bankById[card.issuer_id] || { name: card.issuer, domain: '', brand_color: '#1E3A8A' };
      return B ? B.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: size || 20 }) : '';
    }
    function ccArt(card, extraClass, bare) {
      var b = bankById[card.issuer_id] || {};
      var style = '--cc-base:' + (card.card_style && card.card_style.base || '#0f172a') + ';--cc-accent:' + (card.card_style && card.card_style.accent || '#4f46e5');
      var hasImg = !!card.image_url;
      var img = hasImg ? '<img class="ab-cc-img" src="' + esc(card.image_url) + '" alt="' + esc(card.name) + ' credit card" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove(\'has-img\');this.remove()">' : '';
      var inner = '<div class="ab-cc ' + (card.card_style && card.card_style.metal ? 'is-metal ' : '') + (hasImg ? 'has-img ' : '') + (extraClass || '') + '" style="' + style + '">' +
        (hasImg ? '' : '<div class="ab-cc-top"><div class="ab-cc-bank">' + cardLogo(card, 20) + '<span>' + esc(card.issuer) + '</span></div><span class="ab-cc-network">' + esc(card.network) + '</span></div>' +
        '<div class="ab-cc-chip" aria-hidden="true"></div>' +
        '<div class="ab-cc-num" aria-hidden="true">•••• •••• •••• 4721</div>' +
        '<div class="ab-cc-bottom"><div><div class="ab-cc-holder">' + esc(card.network) + ' · Credit</div><div class="ab-cc-name">' + esc(card.name) + '</div></div><span class="ab-cc-network" style="font-size:9.5px;opacity:.72">' + esc(card.issuer) + '</span></div>' +
        '') + img + '</div>';
      return bare ? inner : '<div class="ab-cc-scene" data-tilt>' + inner + '</div>';
    }
    function lounge(v) { return v === 'unlimited' ? 'Unlimited' : (v ? String(v) + ' / yr' : '—'); }
    function feeLabel(card) { return card.lifetime_free ? 'Lifetime free' : inr(card.annual_fee_inr) + ' / yr'; }
    function annualSpendTotal() { var s = 0; SPENDS.forEach(function (x) { s += st.spends[x[0]] || 0; }); return s * 12; }
    function annualRewards(card) {
      var sum = 0; SPENDS.forEach(function (s) { sum += (st.spends[s[0]] || 0) * 12 * ((card.reward_rates_pct && card.reward_rates_pct[s[0]]) || 0) / 100; });
      return sum;
    }
    // CA-style fee math: the next year's fee is waived once annual spend crosses the issuer's waiver threshold;
    // a fee that is not waived carries 18% GST. Lifetime-free cards never carry a fee.
    function isFeeWaived(card) { return !!card.fee_waiver_spend_inr && annualSpendTotal() >= card.fee_waiver_spend_inr; }
    function effectiveFee(card) {
      if (card.lifetime_free || !card.annual_fee_inr) return 0;
      if (isFeeWaived(card)) return 0;
      return card.annual_fee_inr * 1.18;
    }
    function netValue(card) { return annualRewards(card) - effectiveFee(card); }
    function effectiveReturnPct(card) { var s = annualSpendTotal(); return s > 0 ? (netValue(card) / s) * 100 : 0; }
    function loungeScore(card) {
      if (card.lounge_unlimited) return 999;
      return (card.lounge_domestic || 0) + (card.lounge_international || 0);
    }

    el.innerHTML =
      '<div class="ab-head"><div><p class="ab-kicker">Banking · Credit Cards</p><h2 class="ab-title">Cards, Rewards &amp; Net Value</h2>' +
      '<p class="ab-sub">' + cards.length + ' real Indian credit cards across ' + (function () { var n = []; cards.forEach(function (c) { if (n.indexOf(c.issuer) < 0) n.push(c.issuer); }); return n.length; })() + ' issuers. Tilt the cards, tune your monthly spends to see which card actually pays you after its annual fee (with GST and spend-based waivers), and compare up to three side by side.</p></div>' +
      '<span class="ab-badge ab-badge-amber">Reward values are estimates · issuer terms prevail</span></div>' +

      '<section class="ab-section cc-fan-band" aria-labelledby="ccFeatTitle">' +
        '<div class="cc-fan-head"><h3 class="cc-fan-title" id="ccFeatTitle">Featured cards</h3><span class="cc-fan-hint">Drag, click a side card, or use arrow keys</span></div>' +
        '<div class="cc-fan-stage" id="ccFanStage"></div>' +
        '<div class="cc-fan-details" id="ccFanDetails" aria-live="polite"></div>' +
      '</section>' +

      '<section class="ab-section" aria-labelledby="ccOptTitle"><div class="ab-card"><div class="ab-between"><div><h3 class="ab-card-title" id="ccOptTitle">Spend-to-reward optimizer</h3><span class="ab-card-note">Estimated Annual Net Value = annual rewards on your spends − annual fee. Issuer reward caps are not modelled.</span></div><span class="ab-badge ab-badge-neutral" id="ccOptCount"></span></div>' +
        '<div class="ab-optimizer" style="margin-top:14px">' +
          '<div class="ab-spend-sliders" id="ccSliders"></div>' +
          '<div><div class="ab-between" style="margin-bottom:8px"><span class="ab-small ab-muted" id="ccTop1"></span><span class="ab-small ab-muted" id="ccTotalSpend"></span></div><div class="ab-rank-list" id="ccRankList" style="max-height:520px;overflow:auto;padding-right:2px"></div></div>' +
        '</div></div></section>' +

      '<section class="ab-section" aria-labelledby="ccGridTitle"><div class="ab-between"><div><h3 class="ab-card-title" id="ccGridTitle">All cards</h3><span class="ab-card-note" id="ccGridCount"></span></div></div>' +
        '<div class="ab-explorer-controls"><input class="ab-input" id="ccSearch" type="search" placeholder="Search cards, banks, networks, tags…" aria-label="Search credit cards" style="flex:1 1 240px;max-width:340px"><div class="ab-pills" id="ccFilterPills"></div><select class="ab-select" id="ccBankSel" aria-label="Filter by bank" style="max-width:190px"></select><select class="ab-select" id="ccFeeSel" aria-label="Filter by fee tier" style="max-width:190px"><option value="all">All fee tiers</option><option value="ltf">Lifetime free</option><option value="lt1000">Under ₹1,000</option><option value="1000-5000">₹1,000 – ₹5,000</option><option value="gt5000">Above ₹5,000</option></select><select class="ab-select" id="ccSortSel" aria-label="Sort cards" style="max-width:200px"><option value="net">Highest net value</option><option value="fee">Lowest fee</option><option value="lounge">Most lounges</option><option value="forex">Lowest forex markup</option></select></div>' +
        '<div class="ab-card-grid" id="ccGrid"></div>' +
        '<div class="ab-comparebar"><span id="ccCompareText">Compare cards (0/3)</span><div class="ab-row"><button class="ab-btn ab-btn-sm" type="button" id="ccCompareClear">Clear</button><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" id="ccCompareOpen">Compare side by side</button></div></div>' +
      '</section>' +
      '<section class="ab-section" aria-labelledby="ccFaqTitle"><h3 class="ab-card-title" id="ccFaqTitle" style="text-align:center">Card rules, in plain terms</h3><div class="ab-faq" id="ccFaq"></div></section>' +
      '<p class="ab-disclaimer">Card fees, reward rates, lounge visits and forex markups are published-headline data as of December 2026 and can change; the issuer’s most recent terms and conditions prevail. Reward values use effective percentage estimates and ignore monthly caps, exclusions and milestone vouchers. Card artwork is representative product imagery from public listings; logos and trademarks belong to their respective issuers. PSB and regional bank co-brand cards are issued on SBI Card’s network where noted; NBFCs do not issue standalone credit cards in India.</p>';

    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };
    var drawerChart = null, donutCard = null;

    // Reward-breakdown donut: where this card's estimated ₹ rewards come from at the current sliders.
    function drawDonut(card) {
      var cv = document.getElementById('ccDonut');
      if (!root.Chart || !cv) return;
      donutCard = card;
      var cs = getComputedStyle(el);
      function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; }
      var cats = [['online', 'Online shopping', v('--ab-indigo', '#4F46E5')], ['dining', 'Dining & food', v('--ab-amber', '#D97706')], ['travel', 'Travel', v('--ab-teal', '#0D9488')], ['fuel', 'Fuel', v('--ab-rose', '#E11D48')], ['upi', 'UPI', v('--ab-muted', '#64748B')]];
      var rp = card.reward_rates_pct || {};
      var labels = [], data = [], cols = [];
      cats.forEach(function (x) { var val = (st.spends[x[0]] || 0) * 12 * (rp[x[0]] || 0) / 100; if (val > 0) { labels.push(x[1]); data.push(Math.round(val)); cols.push(x[2]); } });
      if (drawerChart) { drawerChart.destroy(); drawerChart = null; }
      if (!data.length) return;
      drawerChart = new root.Chart(cv, {
        type: 'doughnut',
        data: { labels: labels, datasets: [{ data: data, backgroundColor: cols, borderWidth: 0, hoverOffset: 4 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + inr(c.raw) + ' / yr'; } } } } }
      });
    }

    function wireTilt(scope) {
      Array.prototype.forEach.call((scope || el).querySelectorAll('.ab-cc-scene[data-tilt]'), function (scene) {
        if (scene._tilt) return; scene._tilt = true;
        var cc = scene.querySelector('.ab-cc'); if (!cc) return;
        scene.addEventListener('pointermove', function (e) {
          if (e.pointerType === 'touch' || C.reduce.matches) return;
          var r = scene.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
          cc.classList.add('is-tilting');
          cc.style.setProperty('--ry', (px * 14).toFixed(2) + 'deg'); cc.style.setProperty('--rx', (-py * 12).toFixed(2) + 'deg');
        });
        scene.addEventListener('pointerleave', function () { cc.classList.remove('is-tilting'); cc.style.setProperty('--rx', '0deg'); cc.style.setProperty('--ry', '0deg'); });
      });
    }

    /* v9 fan carousel: 5 real cards visible on an infinite arc. Fan cards carry data-idx only —
       the "Full terms" button carries data-card so the studio's existing click delegate opens
       the detail modal; clicking a side card just focuses it (never the drawer). */
    var fanCards = FEATURED.map(function (id) { return byId[id]; }).filter(Boolean);
    var fan = { i: Math.floor(fanCards.length / 2), drag: null, didDrag: false, wheelLock: 0 };
    var FAN_POS = ['pos-0', 'pos-neg-1', 'pos-pos-1', 'pos-neg-2', 'pos-pos-2', 'pos-hidden-left', 'pos-hidden-right'];

    function hexGlow(hex) {
      var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
      return m ? 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',0.26)' : 'rgba(91, 155, 255, 0.2)';
    }
    function fanOffset(idx) {
      var n = fanCards.length, d = (idx - fan.i) % n;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return d;
    }
    function setFan(newI, instant) {
      var n = fanCards.length;
      if (!n) return;
      fan.i = ((newI % n) + n) % n;
      $$('#ccFanStage .cc-fan-card').forEach(function (btn, idx) {
        var d = fanOffset(idx);
        FAN_POS.forEach(function (cls) { btn.classList.remove(cls); });
        btn.classList.add(d === 0 ? 'pos-0' : d === -1 ? 'pos-neg-1' : d === 1 ? 'pos-pos-1' : d === -2 ? 'pos-neg-2' : d === 2 ? 'pos-pos-2' : d < 0 ? 'pos-hidden-left' : 'pos-hidden-right');
        btn.tabIndex = d === 0 ? 0 : -1;
      });
      var band = el.querySelector('.cc-fan-band');
      if (band) band.style.setProperty('--cc-fan-glow', hexGlow((fanCards[fan.i].card_style && fanCards[fan.i].card_style.accent) || ''));
      renderFanDetails(instant);
      var zero = $('#ccFanStage .cc-fan-card.pos-0');
      if (zero && document.activeElement && document.activeElement.closest && document.activeElement.closest('.cc-fan-stage')) zero.focus({ preventScroll: true });
    }
    function renderFanDetails(instant) {
      var box = $('#ccFanDetails'); if (!box) return;
      var c = fanCards[fan.i];
      var pills = [feeLabel(c)];
      if (c.lounge_unlimited) pills.push('Unlimited lounge visits');
      else if (c.lounge_domestic || c.lounge_international) pills.push(lounge((c.lounge_domestic || 0) + (c.lounge_international || 0)) + ' lounge visits / yr');
      if (c.forex_markup_pct != null) pills.push('Forex markup ' + C.pct(c.forex_markup_pct, 1));
      var apply = function () {
        box.innerHTML =
          '<span class="cc-fan-cat">' + esc(c.network) + ' · ' + esc(c.issuer) + '</span>' +
          '<strong class="cc-fan-name">' + esc(c.name) + '</strong>' +
          '<div class="cc-fan-pills">' + pills.map(function (p) { return '<span class="cc-fan-pill">' + esc(p) + '</span>'; }).join('') + '</div>' +
          '<button class="ab-btn ab-btn-sm cc-fan-terms" type="button" data-card="' + esc(c.id) + '">Full terms</button>';
      };
      if (instant) { apply(); return; }
      box.classList.add('is-switching');
      setTimeout(function () { apply(); box.classList.remove('is-switching'); }, 190);
    }
    function wireFan() {
      var stage = $('#ccFanStage');
      if (!stage || stage.dataset.fanWired) return;
      stage.dataset.fanWired = '1';
      // native image drag-and-drop cancels pointermove (pointercancel) and breaks the drag step
      stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
      stage.addEventListener('pointerdown', function (e) { fan.drag = { x: e.clientX, last: e.clientX }; fan.didDrag = false; });
      window.addEventListener('pointermove', function (e) {
        if (!fan.drag) return;
        if (Math.abs(e.clientX - fan.drag.x) > 10) fan.didDrag = true;
        if (Math.abs(e.clientX - fan.drag.last) >= 90) { setFan(fan.i + (e.clientX - fan.drag.last < 0 ? 1 : -1)); fan.drag.last = e.clientX; }
      });
      window.addEventListener('pointerup', function () { if (fan.drag) { fan.drag = null; setTimeout(function () { fan.didDrag = false; }, 0); } });
      stage.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('.cc-fan-card');
        if (!btn || fan.didDrag) return;
        var idx = +btn.getAttribute('data-idx');
        if (idx !== fan.i) setFan(idx);
      });
      stage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); setFan(fan.i + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); setFan(fan.i - 1); }
      });
      stage.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return; // vertical wheel = page scroll
        e.preventDefault();
        if (fan.wheelLock) return;
        fan.wheelLock = 1;
        setFan(fan.i + (e.deltaX > 0 ? 1 : -1));
        setTimeout(function () { fan.wheelLock = 0; }, 260);
      }, { passive: false });
    }
    function renderFan() {
      var stage = $('#ccFanStage');
      if (!stage || !fanCards.length) return;
      stage.innerHTML = fanCards.map(function (c, i) {
        return '<button class="cc-fan-card" type="button" data-idx="' + i + '" aria-label="Show ' + esc(c.name) + '">' + ccArt(c, '', true) + '</button>';
      }).join('');
      setFan(fan.i, true);
      wireFan();
    }

    function renderSliders() {
      $('#ccSliders').innerHTML = SPENDS.map(function (s) {
        var v = st.spends[s[0]];
        return '<div class="ab-field"><div class="ab-between"><label for="ccSp_' + s[0] + '">' + esc(s[1]) + '</label><span class="ab-small" style="font-weight:700" id="ccSpv_' + s[0] + '">' + inr(v) + ' / mo</span></div>' +
          '<input class="ab-range" id="ccSp_' + s[0] + '" type="range" min="0" max="' + s[3] + '" step="' + s[4] + '" value="' + v + '" data-spend="' + s[0] + '" aria-label="' + esc(s[1]) + ' monthly spend"></div>';
      }).join('');
      $$('#ccSliders .ab-range').forEach(function (r) { fillRange(r); });
    }
    function fillRange(r) { var p = ((+r.value - +r.min) / (+r.max - +r.min)) * 100; r.style.setProperty('--ab-fill', C.clamp(p, 0, 100) + '%'); }

    function renderRank() {
      var ranked = cards.map(function (c) { return { c: c, net: netValue(c), rew: annualRewards(c), waived: isFeeWaived(c), fee: effectiveFee(c) }; }).sort(function (a, b) { return b.net - a.net; });
      var maxNet = Math.max(1, ranked[0] ? ranked[0].net : 1);
      $('#ccOptCount').textContent = ranked.length + ' cards ranked';
      $('#ccTotalSpend').textContent = inr(annualSpendTotal()) + ' / year total';
      var top = ranked[0];
      $('#ccTop1').innerHTML = top ? '#1 <strong>' + esc(top.c.name) + '</strong> · net ' + inr(top.net) + ' · ' + C.pct(effectiveReturnPct(top.c), 2) + ' net back' : '';
      $('#ccRankList').innerHTML = ranked.map(function (x, i) {
        var b = bankById[x.c.issuer_id] || {};
        var w = Math.max(3, Math.round((Math.max(0, x.net) / maxNet) * 100));
        var feeTxt = (x.c.lifetime_free || !x.c.annual_fee_inr) ? 'no fee' : (x.waived ? 'fee waived' : 'fee ' + inr(x.fee));
        return '<div class="ab-rank-row" data-card="' + x.c.id + '" role="button" tabindex="0"><span class="ab-rank-no">' + (i + 1) + '</span>' + (B ? B.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: 26 }) : '') +
          '<div class="ab-rank-main"><strong>' + esc(x.c.name) + '</strong><div class="ab-bar-track"><div class="ab-bar-fill" style="width:' + w + '%;background:' + (x.net >= 0 ? 'var(--ab-teal)' : 'var(--ab-rose)') + '"></div></div></div>' +
          '<div class="ab-rank-val ' + (x.net >= 0 ? 'ab-pos' : 'ab-neg') + '">' + inr(x.net) + '<small>rewards ' + inr(x.rew) + ' − ' + feeTxt + '</small></div></div>';
      }).join('');
      if (B) B.hydrate(el);
    }

    function renderFills() {
      var tags = [['all', 'All'], ['lifetime-free', 'Lifetime Free'], ['cashback', 'Cashback'], ['travel-lounges', 'Travel & Lounges'], ['upi-rupay', 'UPI / RuPay'], ['fuel', 'Fuel'], ['zero-forex', 'Zero Forex'], ['ultra-premium', 'Ultra-Premium'], ['nbfc', 'NBFC co-brand']];
      $('#ccFilterPills').innerHTML = tags.map(function (t) { return '<button class="ab-pill" type="button" data-tag="' + t[0] + '" aria-pressed="' + (st.filter === t[0]) + '">' + t[1] + '</button>'; }).join('');
    }
    function renderSelects() {
      var issuers = []; cards.forEach(function (c) { if (issuers.indexOf(c.issuer) < 0) issuers.push(c.issuer); });
      $('#ccBankSel').innerHTML = '<option value="all">All banks</option>' + issuers.map(function (i) { return '<option value="' + esc(i) + '"' + (st.bank === i ? ' selected' : '') + '>' + esc(i) + '</option>'; }).join('');
    }

    function passes(card) {
      if (st.bank !== 'all' && card.issuer !== st.bank) return false;
      if (st.filter !== 'all' && (st.filter === 'zero-forex' ? card.forex_markup_pct !== 0 : (card.category_tags || []).indexOf(st.filter) < 0)) return false;
      if (st.search) {
        var hay = (card.name + ' ' + card.issuer + ' ' + card.network + ' ' + (card.category_tags || []).join(' ') + ' ' + card.reward_currency).toLowerCase();
        if (hay.indexOf(st.search.toLowerCase()) < 0) return false;
      }
      if (st.fee === 'ltf') return !!card.lifetime_free;
      if (st.fee === 'lt1000') return !card.lifetime_free && card.annual_fee_inr < 1000;
      if (st.fee === '1000-5000') return card.annual_fee_inr >= 1000 && card.annual_fee_inr <= 5000;
      if (st.fee === 'gt5000') return card.annual_fee_inr > 5000;
      return true;
    }

    function renderGrid() {
      var list = cards.filter(passes);
      if (st.sort === 'fee') list.sort(function (a, b) { return (a.lifetime_free ? 0 : a.annual_fee_inr || 0) - (b.lifetime_free ? 0 : b.annual_fee_inr || 0); });
      else if (st.sort === 'lounge') list.sort(function (a, b) { return loungeScore(b) - loungeScore(a); });
      else if (st.sort === 'forex') list.sort(function (a, b) { return (a.forex_markup_pct || 0) - (b.forex_markup_pct || 0); });
      else list.sort(function (a, b) { return netValue(b) - netValue(a); });
      $('#ccGridCount').textContent = list.length + ' of ' + cards.length + ' cards shown';
      $('#ccGrid').innerHTML = list.length ? list.map(function (c) {
        var checked = st.compare.indexOf(c.id) > -1, dis = !checked && st.compare.length >= 3;
        return '<article class="ab-card ab-card-tile" data-card="' + c.id + '">' + ccArt(c, 'list-card') +
          '<div><h3><button type="button" class="ab-tile-title" data-open-card="' + c.id + '">' + esc(c.name) + '</button></h3><div class="ab-row" style="gap:5px;margin-top:6px"><span class="ab-badge ' + (c.lifetime_free ? 'ab-badge-teal' : 'ab-badge-neutral') + '">' + esc(feeLabel(c)) + '</span>' + (isFeeWaived(c) ? '<span class="ab-badge ab-badge-teal">Fee waived ✓</span>' : '') + (c.category_tags || []).slice(0, 2).map(function (t) { return '<span class="ab-badge ab-badge-neutral">' + esc(t.replace(/-/g, ' ')) + '</span>'; }).join('') + '</div></div>' +
          '<div class="ab-tile-foot"><span class="ab-small ab-muted">Net ' + inr(netValue(c)) + ' / yr</span><label class="ab-compare-toggle" data-stop="1"><input type="checkbox" data-card-cmp="' + c.id + '"' + (checked ? ' checked' : '') + (dis ? ' disabled' : '') + ' aria-label="Add ' + esc(c.name) + ' to compare"> Compare</label></div></article>';
      }).join('') : '<div class="ab-empty">No cards match these filters. Clear a filter to see more.</div>';
      wireTilt(el); if (B) B.hydrate(el);
      renderCompareBar();
    }

    function renderCompareBar() {
      $('#ccCompareText').textContent = 'Compare cards (' + st.compare.length + '/3)';
      $('#ccCompareOpen').disabled = st.compare.length < 2;
      $('#ccCompareClear').disabled = !st.compare.length;
    }

    function openDrawer(card) {
      var inst = bankById[card.issuer_id] || {};
      var rp = card.reward_rates_pct || {};
      var rwMax = Math.max(rp.online || 0, rp.dining || 0, rp.travel || 0, rp.fuel || 0, rp.upi || 0, rp.other || 0) || 1;
      function rwBar(lbl, val, color) { var w = Math.max(3, (val || 0) / rwMax * 100); return '<div class="dir-bar"><span class="dir-bar-l">' + esc(lbl) + '</span><span class="dir-bar-t"><i style="width:' + w.toFixed(0) + '%;background:' + color + '"></i></span><b>' + C.pct(val, 2) + '</b></div>'; }
      var feeTiles = '<div class="dir-tiles" style="margin-bottom:12px">' +
        '<div class="dir-tile" style="background:var(--ab-indigo-soft)"><span>Joining fee</span><b>' + (card.joining_fee_inr ? inr(card.joining_fee_inr) : 'Free') + '</b></div>' +
        '<div class="dir-tile" style="background:var(--ab-teal-soft)"><span>Annual fee</span><b>' + (card.lifetime_free ? 'Lifetime free' : inr(card.annual_fee_inr)) + '</b></div>' +
        (card.fee_waiver_spend_inr ? '<div class="dir-tile" style="background:var(--ab-amber-soft)"><span>Fee waived at</span><b>' + inr(card.fee_waiver_spend_inr) + ' / yr</b></div>' : '') +
        '</div>';
      var rwBars = '<div class="dir-bars"><div class="ab-small" style="font-weight:700;margin-bottom:8px">Effective reward rate by spend</div>' +
        rwBar('Online', rp.online, 'var(--ab-indigo)') + rwBar('Dining', rp.dining, 'var(--ab-amber)') + rwBar('Travel', rp.travel, 'var(--ab-teal)') + rwBar('Fuel', rp.fuel, 'var(--ab-rose)') + rwBar('UPI', rp.upi, '#64748B') + rwBar('Other', rp.other, '#94A3B8') + '</div>';
      var html = '<div style="margin-bottom:14px">' + ccArt(card) + '</div>' +
        '<div class="ab-row" style="gap:6px;margin-bottom:12px">' + (card.category_tags || []).map(function (t) { return '<span class="ab-badge ab-badge-neutral">' + esc(t.replace(/-/g, ' ')) + '</span>'; }).join('') + '</div>' +
        feeTiles +
        '<div class="dir-grid">' +
          '<div>' +
            '<div class="ab-card ab-chart-card" style="margin-bottom:12px"><div class="ab-between"><span class="ab-small" style="font-weight:700">Estimated rewards on your current sliders</span><span class="ab-small ab-muted">' + inr(annualRewards(card)) + ' / yr</span></div>' +
              '<div class="ab-chart" style="height:168px;margin-top:6px"><canvas id="ccDonut" role="img" aria-label="Breakdown of estimated yearly rewards by spend category"></canvas></div>' +
              '<div class="ab-legend"><span><i style="background:var(--ab-indigo)"></i>Online</span><span><i style="background:var(--ab-amber)"></i>Dining</span><span><i style="background:var(--ab-teal)"></i>Travel</span><span><i style="background:var(--ab-rose)"></i>Fuel</span><span><i style="background:var(--ab-muted)"></i>UPI</span></div></div>' +
            rwBars +
            '<div class="ab-alert ab-alert-teal"><div><strong>Who should get this:</strong> ' + esc(card.who_should_get) + '</div></div>' +
            '<div class="ab-alert ab-alert-rose" style="margin-top:8px"><div><strong>Who should skip:</strong> ' + esc(card.who_should_skip) + '</div></div>' +
          '</div>' +
          '<div>' +
            '<dl class="ab-dl"><dt>Issuer</dt><dd>' + esc(card.issuer) + '</dd><dt>Network</dt><dd>' + esc(card.network) + '</dd>' +
            '<dt>Rewards</dt><dd>' + esc(card.reward_currency) + '</dd>' +
            '<dt>Lounge access</dt><dd>Domestic ' + lounge(card.lounge_domestic) + ' · International ' + lounge(card.lounge_international) + '</dd>' +
            '<dt>Forex markup</dt><dd>' + C.pct(card.forex_markup_pct, 2) + '</dd><dt>Fuel surcharge waiver</dt><dd>' + (card.fuel_surcharge_waiver ? 'Yes' : 'No') + '</dd>' +
            '<dt>Reward caps</dt><dd style="font-weight:500">' + esc(card.reward_caps_note || '—') + '</dd>' + (card.milestone_note ? '<dt>Milestones</dt><dd style="font-weight:500">' + esc(card.milestone_note) + '</dd>' : '') + '</dl>' +
          '</div>' +
        '</div>';
      var ov = C.openModal(el, C.modalShell(card.name, html,
        'Published-headline terms as of Dec 2026. Confirm the current fee, reward cap and lounge rules with ' + esc(card.issuer) + ' before applying.'));
      C.wireCloseButtons(el);
      drawDonut(card);
      wireTilt(ov.modal.querySelector('.ab-modal-panel')); if (B) B.hydrate(el);
    }

    function openCompare() {
      var chosen = st.compare.map(function (id) { return byId[id]; }).filter(Boolean);
      if (chosen.length < 2) { C.toast('Select at least 2 cards to compare'); return; }
      var bestNet = Math.max.apply(null, chosen.map(netValue));
      var html = '<div class="ab-compare-grid">' + chosen.map(function (c) {
        var rp = c.reward_rates_pct || {};
        return '<div class="ab-compare-col"><div class="ab-row" style="gap:8px">' + (B ? B.html({ domain: (bankById[c.issuer_id] || {}).domain, name: c.issuer, color: (bankById[c.issuer_id] || {}).brand_color, size: 30 }) : '') + '<strong style="font-size:14px;line-height:1.25">' + esc(c.name) + '</strong></div>' +
          (netValue(c) === bestNet ? '<div style="margin-top:6px"><span class="ab-badge ab-badge-teal">Highest net value ✓</span></div>' : '') +
          '<dl><dt>Annual fee</dt><dd>' + esc(feeLabel(c)) + (isFeeWaived(c) ? ' (waived at your spend)' : '') + '</dd><dt>Joining fee</dt><dd>' + (c.joining_fee_inr ? inr(c.joining_fee_inr) : 'Free') + '</dd>' +
          '<dt>Online / dining</dt><dd>' + C.pct(rp.online, 1) + ' / ' + C.pct(rp.dining, 1) + '</dd><dt>Travel / fuel</dt><dd>' + C.pct(rp.travel, 1) + ' / ' + C.pct(rp.fuel, 1) + '</dd><dt>UPI / other</dt><dd>' + C.pct(rp.upi, 1) + ' / ' + C.pct(rp.other, 1) + '</dd>' +
          '<dt>Lounge D / I</dt><dd>' + lounge(c.lounge_domestic) + ' / ' + lounge(c.lounge_international) + '</dd><dt>Forex markup</dt><dd>' + C.pct(c.forex_markup_pct, 2) + '</dd>' +
          '<dt>Estimated net / yr</dt><dd class="' + (netValue(c) >= 0 ? 'ab-pos' : 'ab-neg') + '" style="font-weight:700">' + inr(netValue(c)) + '</dd></dl></div>';
      }).join('') + '</div><p class="ab-disclaimer">Estimated net value uses your current monthly spend sliders; fees are compared with 18% GST added and waiver thresholds applied. Issuer caps, exclusions and milestone benefits are not included.</p>' +
        '<div class="ab-row" style="justify-content:flex-end"><button class="ab-btn ab-btn-sm" type="button" id="ccComparePdf">Export PDF</button></div>';
      C.openModal(el, C.modalShell('Compare cards', html));
      C.wireCloseButtons(el); if (B) B.hydrate(el);
    }

    function exportComparePdf() {
      var chosen = st.compare.map(function (id) { return byId[id]; }).filter(Boolean);
      if (!chosen.length) { C.toast('Select cards to compare first'); return; }
      var spends = SPENDS.reduce(function (a, s) { return a + st.spends[s[0]]; }, 0);
      var t = C.pdfOpen('Credit Card Comparison', 'Based on monthly spends of ' + inr(spends) + '. Net value = estimated rewards - annual fee (incl. 18% GST, waiver applied). Issuer caps, exclusions and milestone benefits are not included. Verify terms with each issuer.');
      if (!t) { C.toast('PDF library unavailable'); return; }
      C.pdfSection(t, 'Card comparison on your spends');
      C.pdfTable(t,
        [{ x: 40, w: 245, label: 'Card' }, { x: 285, w: 70, label: 'Fee', align: 'right' }, { x: 355, w: 75, label: 'Lounges D/I', align: 'right' }, { x: 430, w: 55, label: 'Forex', align: 'right' }, { x: 485, w: 70, label: 'Net / yr', align: 'right' }],
        chosen.map(function (c) {
          return [String(c.issuer + ' ' + c.name).slice(0, 35), c.lifetime_free ? 'LTF' : isFeeWaived(c) ? 'Waived' : inr(Math.round(effectiveFee(c))), (c.lounge_domestic || 0) + ' / ' + (c.lounge_international || 0), C.pct(c.forex_markup_pct, 2), inr(Math.round(netValue(c)))];
        }), { bold: false });
      t.y += 4;
      C.pdfLine(t, 'Net value uses the monthly spend sliders at export time; fee waiver thresholds and 18% GST are applied as in the studio. Not a recommendation of any card.', 8.5);
      C.pdfFoot(t);
      t.doc.save('card-comparison.pdf');
      C.toast('PDF downloaded');
    }

    var FAQ_QA = [
      { q: 'How is the estimated net annual value calculated?',
        a: 'For each card: (your monthly spend in each category x 12 x that card\'s effective reward rate for the category) summed, minus the annual fee. A fee that applies is increased by 18% GST, and it is counted as zero once your total annual spend crosses the card\'s published fee-waiver threshold. Issuer monthly reward caps, accelerated portal multipliers and exclusion categories are not modelled, so treat this as a comparison estimate, not a guarantee.' },
      { q: 'Why is 18% GST counted on the annual fee?',
        a: 'Credit card annual fees, joining fees and finance charges in India attract 18% GST, which appears in your card statement. Lifetime-free cards carry no fee and therefore no fee GST; when an issuer waives your fee for meeting a spend threshold, that fee and its GST are not levied for the year.' },
      { q: 'What is a fee-waiver threshold?',
        a: 'Most annual-fee cards waive the next year\'s fee if your spending on the card in the year crosses a threshold set by the issuer. Each card\'s threshold is shown in its detail view. Before paying an annual fee, check whether your natural spending already crosses it — which our optimizer applies automatically from your sliders.' },
      { q: 'They advertise 5% cashback — why is the effective rate here lower?',
        a: 'Headline rates usually apply only to specific accelerated categories, partner portals or capped spends, while common spends such as rent, wallet loads, government payments and fuel are excluded from rewards entirely. The effective rates used here are blended, capped-category-adjusted estimates of what most of your spending actually earns.' },
      { q: 'What should I know about lounge access and forex markups?',
        a: 'Domestic lounge visits on many cards now require minimum quarterly spends rather than simple card ownership, and visit counts differ for domestic versus international lounges — the exact criteria are in each card\'s terms. Forex markup is the extra fee on a transaction in a foreign currency: zero-forex cards waive the issuer markup, but network conversion rates and any GST on the markup still apply to overseas spends.' }
    ];
    /* Glass FAQ — same shell as the Bank Directory (dash-directory dfq-*), ids namespaced cc* */
    var FAQ_CAT = ['optimizer', 'charges', 'optimizer', 'rewards', 'benefits'];
    var DFQ_CATS = [{ id: 'optimizer', label: 'Optimizer' }, { id: 'charges', label: 'Fees & GST' }, { id: 'rewards', label: 'Reward rates' }, { id: 'benefits', label: 'Benefits & access' }];
    var dfqState = { cat: 'optimizer', q: '', open: null };
    function renderFaq() {
      var host = $('#ccFaq'); if (!host) return;
      host.innerHTML =
        '<div class="dfq-shell">' +
          '<aside class="dfq-side"><nav class="dfq-nav" role="tablist" aria-label="Card FAQ categories">' +
            DFQ_CATS.map(function (c) { return '<button class="dfq-tab" type="button" role="tab" data-dfqcat="' + c.id + '">' + esc(c.label) + '</button>'; }).join('') +
          '</nav></aside>' +
          '<section class="dfq-main"><header class="dfq-head"><h4 class="dfq-title" id="ccDfqTitle">Optimizer</h4><input type="search" class="dfq-search" id="ccDfqSearch" placeholder="Search questions" aria-label="Search card questions"></header><div class="dfq-list" id="ccDfqList" role="region" aria-live="polite"></div></section>' +
        '</div>';
      host.addEventListener('click', function (e) {
        var tab = e.target.closest && e.target.closest('.dfq-tab');
        if (tab) { dfqState.cat = tab.getAttribute('data-dfqcat'); dfqState.q = ''; var s = $('#ccDfqSearch'); if (s) s.value = ''; pickFirst(); return; }
        var tr = e.target.closest && e.target.closest('.dfq-trigger');
        if (tr) { var it = tr.closest('.dfq-item'); var idx = +it.getAttribute('data-idx'); dfqState.open = (dfqState.open === idx) ? null : idx; renderFaqList(); }
      });
      var search = $('#ccDfqSearch');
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
      var titleEl = $('#ccDfqTitle');
      if (titleEl) titleEl.textContent = norm ? ('Search results (' + r.items.length + ')') : DFQ_CATS.filter(function (c) { return c.id === dfqState.cat; })[0].label;
      Array.prototype.forEach.call(document.querySelectorAll('#ccFaq .dfq-tab'), function (t) {
        t.setAttribute('aria-selected', String(!norm && t.getAttribute('data-dfqcat') === dfqState.cat));
      });
      var list = $('#ccDfqList'); if (!list) return;
      if (!r.items.length) { list.innerHTML = '<p class="dfq-empty">No results for "' + esc(dfqState.q.trim()) + '". Try another word or pick a category.</p>'; return; }
      list.innerHTML = r.items.map(function (it) {
        var open = dfqState.open === it.i;
        return '<div class="dfq-item" data-open="' + open + '" data-idx="' + it.i + '"><button class="dfq-trigger" type="button" aria-expanded="' + open + '" aria-controls="cc-dfq-p-' + it.i + '"><span>' + esc(it.x.q) + '</span><span class="dfq-icon" aria-hidden="true"></span></button>' +
          '<div class="dfq-panel" id="cc-dfq-p-' + it.i + '" data-open="' + open + '"><div class="dfq-panel-inner"><p class="dfq-answer">' + esc(it.x.a) + '</p></div></div></div>';
      }).join('');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-cards-dfq-css')) return;
      var s = document.createElement('style'); s.id = 'sh-cards-dfq-css';
      s.textContent =
        /* Glass FAQ shell — same rules as the Bank Directory, host #ccFaq */
        '#bankingDash #ccFaq{max-width:1000px;margin:14px auto 0}' +
        '#bankingDash #ccFaq .dfq-shell{display:grid;grid-template-columns:250px 1fr;border-radius:24px;background:rgba(255,255,255,.62);backdrop-filter:blur(28px) saturate(175%);-webkit-backdrop-filter:blur(28px) saturate(175%);border:1px solid rgba(255,255,255,.85);box-shadow:0 20px 50px -20px rgba(15,23,42,.14),inset 0 1px 0 rgba(255,255,255,.9);overflow:hidden;margin-top:0;color:#0f172a;--dfq-text:#0f172a;--dfq-muted:#526071;--dfq-card:rgba(255,255,255,.52);--dfq-card-open:rgba(255,255,255,.85);--dfq-active:rgba(255,255,255,.9);--dfq-border:rgba(15,23,42,.08);--dfq-border-strong:rgba(255,255,255,.9);--dfq-focus:#2563eb}' +
        'html[data-theme="dark"] #bankingDash #ccFaq .dfq-shell{background:rgba(22,26,35,.58);border-color:rgba(255,255,255,.14);color:#f1f5f9;--dfq-text:#f1f5f9;--dfq-muted:#94a3b8;--dfq-card:rgba(255,255,255,.035);--dfq-card-open:rgba(255,255,255,.075);--dfq-active:rgba(255,255,255,.11);--dfq-border:rgba(255,255,255,.09);--dfq-border-strong:rgba(255,255,255,.14);--dfq-focus:#60a5fa;box-shadow:0 24px 60px -20px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.12)}' +
        'html[data-theme="dark"] #bankingDash #ccFaq .dfq-side{background:rgba(14,17,24,.42)}' +
        '#bankingDash #ccFaq .dfq-side{padding:28px 18px;background:rgba(255,255,255,.36);border-right:1px solid var(--dfq-border)}' +
        '#bankingDash #ccFaq .dfq-nav{display:flex;flex-direction:column;gap:4px}' +
        '#bankingDash #ccFaq .dfq-tab{appearance:none;background:transparent;border:1px solid transparent;text-align:left;font:inherit;font-size:14px;font-weight:500;color:var(--dfq-muted);padding:10px 14px;border-radius:12px;cursor:pointer;transition:background-color .16s ease,color .16s ease,box-shadow .16s ease,border-color .16s ease}' +
        '#bankingDash #ccFaq .dfq-tab:hover{color:var(--dfq-text);background:rgba(128,128,128,.08)}' +
        '#bankingDash #ccFaq .dfq-tab[aria-selected="true"]{background:var(--dfq-active);color:var(--dfq-text);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #ccFaq .dfq-tab:focus-visible,#bankingDash #ccFaq .dfq-trigger:focus-visible,#bankingDash #ccFaq .dfq-search:focus-visible{outline:2px solid var(--dfq-focus);outline-offset:2px}' +
        '#bankingDash #ccFaq .dfq-main{padding:32px 36px 36px;min-width:0}' +
        '#bankingDash #ccFaq .dfq-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px}' +
        '#bankingDash #ccFaq .dfq-title{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0;color:var(--dfq-text)}' +
        '#bankingDash #ccFaq .dfq-search{width:230px;height:38px;padding:0 12px;font:inherit;font-size:14px;color:var(--dfq-text);background:var(--dfq-card);border:1px solid var(--dfq-border);border-radius:10px;outline:none;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background-color .15s ease,border-color .15s ease}' +
        '#bankingDash #ccFaq .dfq-search::placeholder{color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-search:focus{background:var(--dfq-active);border-color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-list{display:flex;flex-direction:column;gap:10px}' +
        '#bankingDash #ccFaq .dfq-item{border-radius:14px;background:var(--dfq-card);border:1px solid var(--dfq-border);transition:background-color .18s ease,border-color .18s ease,box-shadow .18s ease}' +
        '#bankingDash #ccFaq .dfq-item[data-open="true"]{background:var(--dfq-card-open);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #ccFaq .dfq-trigger{width:100%;appearance:none;background:transparent;border:0;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:20px;text-align:left;font:inherit;font-size:15px;font-weight:500;color:var(--dfq-text);cursor:pointer}' +
        '#bankingDash #ccFaq .dfq-icon{flex-shrink:0;width:18px;height:18px;position:relative;color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-icon::before,#bankingDash #ccFaq .dfq-icon::after{content:"";position:absolute;background:currentColor;top:50%;left:50%;transform:translate(-50%,-50%);transition:transform .2s cubic-bezier(.22,1,.36,1),opacity .18s ease}' +
        '#bankingDash #ccFaq .dfq-icon::before{width:12px;height:1.5px}' +
        '#bankingDash #ccFaq .dfq-icon::after{width:1.5px;height:12px}' +
        '#bankingDash #ccFaq .dfq-trigger[aria-expanded="true"] .dfq-icon::after{transform:translate(-50%,-50%) rotate(90deg);opacity:0}' +
        '#bankingDash #ccFaq .dfq-panel{display:grid;grid-template-rows:0fr;transition:grid-template-rows .24s cubic-bezier(.22,1,.36,1)}' +
        '#bankingDash #ccFaq .dfq-panel[data-open="true"]{grid-template-rows:1fr}' +
        '#bankingDash #ccFaq .dfq-panel-inner{overflow:hidden}' +
        '#bankingDash #ccFaq .dfq-answer{padding:0 28px 18px 20px;margin:0;font-size:14px;line-height:1.65;color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-empty{padding:36px 4px;margin:0;font-size:14px;color:var(--dfq-muted)}' +
        '@media(max-width:720px){#bankingDash #ccFaq .dfq-shell{grid-template-columns:1fr;border-radius:20px}#bankingDash #ccFaq .dfq-side{padding:16px;border-right:0;border-bottom:1px solid var(--dfq-border)}#bankingDash #ccFaq .dfq-nav{flex-direction:row;overflow-x:auto;gap:6px}#bankingDash #ccFaq .dfq-tab{white-space:nowrap}#bankingDash #ccFaq .dfq-main{padding:22px 18px 24px}#bankingDash #ccFaq .dfq-head{flex-direction:column;align-items:stretch}#bankingDash #ccFaq .dfq-search{width:100%}}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash #ccFaq .dfq-panel,#bankingDash #ccFaq .dfq-icon::before,#bankingDash #ccFaq .dfq-icon::after,#bankingDash #ccFaq .dfq-item{transition:none}}';
      document.head.appendChild(s);
    }
    function injectSchema() {
      if (document.getElementById('sh-cards-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Credit Card Reward Optimizer — SaralHelp', url: 'https://saralhelp.com/finance/#banking/credit-cards',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Compare ' + cards.length + ' Indian credit cards with a spend-based net annual value optimizer (effective reward rates, 18% GST on fees, spend-threshold waivers), reward-breakdown charts, lounge and forex-markup details for ' + (function () { var n = []; cards.forEach(function (c) { if (n.indexOf(c.issuer) < 0) n.push(c.issuer); }); return n.length; })() + ' issuers.' },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) {
            return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } };
          }) },
        { '@type': 'ItemList', name: 'Indian credit cards compared on SaralHelp', itemListElement: cards.map(function (c, i) {
            var fee = c.lifetime_free ? 'Lifetime free' : (c.annual_fee_inr ? '₹' + c.annual_fee_inr + ' annual fee' : 'No annual fee');
            return { '@type': 'ListItem', position: i + 1, item: { '@type': 'CreditCard', name: c.issuer + ' ' + c.name, issuingOrganization: { '@type': 'Organization', name: c.issuer }, description: fee + ', forex markup ' + (c.forex_markup_pct || 0) + '%.' } };
          }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-cards-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }

    // wiring
    el.addEventListener('input', function (e) {
      var key = e.target.getAttribute && e.target.getAttribute('data-spend');
      if (key) {
        st.spends[key] = C.num(e.target.value, 0);
        fillRange(e.target); var out = document.getElementById('ccSpv_' + key); if (out) out.textContent = inr(st.spends[key]) + ' / mo';
        renderRank(); renderGrid(); return;
      }
      if (e.target.id === 'ccSearch') { st.search = e.target.value.trim(); renderGrid(); }
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'ccBankSel') { st.bank = e.target.value; renderGrid(); return; }
      if (e.target.id === 'ccFeeSel') { st.fee = e.target.value; renderGrid(); return; }
      if (e.target.id === 'ccSortSel') { st.sort = e.target.value; renderGrid(); return; }
      var cmp = e.target.getAttribute && e.target.getAttribute('data-card-cmp');
      if (cmp) {
        if (e.target.checked) { if (st.compare.length >= 3) { e.target.checked = false; C.toast('You can compare up to 3 cards'); return; } if (st.compare.indexOf(cmp) < 0) st.compare.push(cmp); }
        else st.compare = st.compare.filter(function (x) { return x !== cmp; });
        renderGrid();
      }
    });
    el.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-stop]')) { e.stopPropagation(); return; }
      var anchor = e.target.closest && e.target.closest('.ab-drawer a, .ab-modal a'); if (anchor) { C.closeOverlay(); return; }
      if (e.target.closest && e.target.closest('[data-ab-close]')) { C.closeOverlay(); return; }
      var open = e.target.closest && e.target.closest('[data-card]');
      if (open && !(e.target.closest('[data-stop]'))) {
        var c = byId[open.getAttribute('data-card')]; if (c) openDrawer(c); return;
      }
      var tag = e.target.closest && e.target.closest('[data-tag]'); if (tag) { st.filter = tag.getAttribute('data-tag'); renderFills(); renderGrid(); return; }
      if (e.target.closest && e.target.closest('#ccCompareOpen')) { openCompare(); return; }
      if (e.target.closest && e.target.closest('#ccComparePdf')) { exportComparePdf(); return; }
      if (e.target.closest && e.target.closest('#ccCompareClear')) { st.compare = []; renderGrid(); return; }
    });
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var open = e.target.closest && e.target.closest('[data-card]');
      if (open && e.target === open) { e.preventDefault(); var c = byId[open.getAttribute('data-card')]; if (c) openDrawer(c); }
    });

    C.initCarousels(el); if (B) B.hydrate(el);
    renderFan(); renderSliders(); renderRank(); renderFills(); renderSelects(); renderGrid(); renderFaq(); injectFaqCss(); injectSchema();
    C.onThemeChange(function () { var dn = document.getElementById('ccDonut'); if (drawerChart && dn && dn.isConnected && donutCard) drawDonut(donutCard); });
  }

  root.SHDashboards.cards = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
