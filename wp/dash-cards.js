/* Dashboard 3 — Credit Cards studio: 3D card carousel, Spend-to-Reward optimizer, filterable grid,
   slide-over detail drawer, 3-card compare modal. Source: wp/dash-cards.js. R2: media/site/dash-cards.vN.js.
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
      '.ab-modal-panel .ab-cc-scene{max-width:380px;margin-inline:auto}';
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
    function ccArt(card, extraClass) {
      var b = bankById[card.issuer_id] || {};
      var style = '--cc-base:' + (card.card_style && card.card_style.base || '#0f172a') + ';--cc-accent:' + (card.card_style && card.card_style.accent || '#4f46e5');
      var hasImg = !!card.image_url;
      var img = hasImg ? '<img class="ab-cc-img" src="' + esc(card.image_url) + '" alt="' + esc(card.name) + ' credit card" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove(\'has-img\');this.remove()">' : '';
      return '<div class="ab-cc-scene" data-tilt><div class="ab-cc ' + (card.card_style && card.card_style.metal ? 'is-metal ' : '') + (hasImg ? 'has-img ' : '') + (extraClass || '') + '" style="' + style + '">' +
        (hasImg ? '' : '<div class="ab-cc-top"><div class="ab-cc-bank">' + cardLogo(card, 20) + '<span>' + esc(card.issuer) + '</span></div><span class="ab-cc-network">' + esc(card.network) + '</span></div>' +
        '<div class="ab-cc-chip" aria-hidden="true"></div>' +
        '<div class="ab-cc-num" aria-hidden="true">•••• •••• •••• 4721</div>' +
        '<div class="ab-cc-bottom"><div><div class="ab-cc-holder">' + esc(card.network) + ' · Credit</div><div class="ab-cc-name">' + esc(card.name) + '</div></div><span class="ab-cc-network" style="font-size:9.5px;opacity:.72">' + esc(card.issuer) + '</span></div>' +
        '') + img + '</div></div>';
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

      '<section class="ab-section" aria-labelledby="ccFeatTitle"><div class="ab-between"><h3 class="ab-card-title" id="ccFeatTitle">Featured cards</h3><span class="ab-small ab-muted">Hover to tilt · tap to open full terms</span></div>' +
      '<div class="ab-rail-wrap ab-cc-featured" style="margin-top:10px"><button class="ab-rail-btn prev" type="button" aria-label="Previous featured cards">' + ICON_L + '</button><div class="ab-rail" id="ccFeatured"></div><button class="ab-rail-btn next" type="button" aria-label="Next featured cards">' + ICON_R + '</button></div></section>' +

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
      '<section class="ab-section" aria-labelledby="ccFaqTitle"><div class="ab-between"><h3 class="ab-card-title" id="ccFaqTitle">Card rules, in plain terms</h3><span class="ab-small ab-muted">Statutory facts · GST / issuer terms</span></div><div class="ab-faq" id="ccFaq"></div></section>' +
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

    function renderFeatured() {
      $('#ccFeatured').innerHTML = FEATURED.map(function (id) { var c = byId[id]; if (!c) return '';
        return '<div class="ab-cc-slide" data-card="' + c.id + '" role="button" tabindex="0" aria-label="Open ' + esc(c.name) + '">' + ccArt(c) + '<div class="ab-cc-caption"><strong>' + esc(c.name) + '</strong><span>' + esc(feeLabel(c)) + '</span></div></div>';
      }).join('');
      wireTilt(el); if (B) B.hydrate(el);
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
    function renderFaq() {
      var host = $('#ccFaq'); if (!host) return;
      host.innerHTML = FAQ_QA.map(function (x) {
        return '<details class="ab-faq-item"><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>';
      }).join('');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-cards-faq-css')) return;
      var st = document.createElement('style'); st.id = 'sh-cards-faq-css';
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
    renderFeatured(); renderSliders(); renderRank(); renderFills(); renderSelects(); renderGrid(); renderFaq(); injectFaqCss(); injectSchema();
    C.onThemeChange(function () { var dn = document.getElementById('ccDonut'); if (drawerChart && dn && dn.isConnected && donutCard) drawDonut(donutCard); });
  }

  root.SHDashboards.cards = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
