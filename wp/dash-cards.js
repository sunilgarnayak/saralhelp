/* Dashboard 3 — Credit Cards studio: 3D card carousel, Spend-to-Reward optimizer, filterable grid,
   slide-over detail drawer, 3-card compare modal. Source: wp/dash-cards.js. R2: media/site/dash-cards.vN.js. */
(function (root) {
  'use strict';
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
    var st = { spends: { online: 15000, dining: 6000, travel: 5000, fuel: 4000, upi: 5000 }, filter: 'all', bank: 'all', fee: 'all', search: '', compare: [] };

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
    function annualRewards(card) {
      var sum = 0; SPENDS.forEach(function (s) { sum += (st.spends[s[0]] || 0) * 12 * ((card.reward_rates_pct && card.reward_rates_pct[s[0]]) || 0) / 100; });
      return sum;
    }
    function netValue(card) { return annualRewards(card) - (card.annual_fee_inr || 0); }

    el.innerHTML =
      '<div class="ab-head"><div><p class="ab-kicker">Banking · Credit Cards</p><h2 class="ab-title">Cards, Rewards &amp; Net Value</h2>' +
      '<p class="ab-sub">' + cards.length + ' real Indian credit cards across nine issuers. Tilt the cards, tune your monthly spends to see which card actually pays you after its annual fee, and compare up to three side by side.</p></div>' +
      '<span class="ab-badge ab-badge-amber">Reward values are estimates · issuer terms prevail</span></div>' +

      '<section class="ab-section" aria-labelledby="ccFeatTitle"><div class="ab-between"><h3 class="ab-card-title" id="ccFeatTitle">Featured cards</h3><span class="ab-small ab-muted">Hover to tilt · tap to open full terms</span></div>' +
      '<div class="ab-rail-wrap ab-cc-featured" style="margin-top:10px"><button class="ab-rail-btn prev" type="button" aria-label="Previous featured cards">' + ICON_L + '</button><div class="ab-rail" id="ccFeatured"></div><button class="ab-rail-btn next" type="button" aria-label="Next featured cards">' + ICON_R + '</button></div></section>' +

      '<section class="ab-section" aria-labelledby="ccOptTitle"><div class="ab-card"><div class="ab-between"><div><h3 class="ab-card-title" id="ccOptTitle">Spend-to-reward optimizer</h3><span class="ab-card-note">Estimated Annual Net Value = annual rewards on your spends − annual fee. Issuer reward caps are not modelled.</span></div><span class="ab-badge ab-badge-neutral" id="ccOptCount"></span></div>' +
        '<div class="ab-optimizer" style="margin-top:14px">' +
          '<div class="ab-spend-sliders" id="ccSliders"></div>' +
          '<div><div class="ab-between" style="margin-bottom:8px"><span class="ab-small ab-muted">Ranked by estimated annual net value</span><span class="ab-small ab-muted" id="ccTotalSpend"></span></div><div class="ab-rank-list" id="ccRankList" style="max-height:520px;overflow:auto;padding-right:2px"></div></div>' +
        '</div></div></section>' +

      '<section class="ab-section" aria-labelledby="ccGridTitle"><div class="ab-between"><div><h3 class="ab-card-title" id="ccGridTitle">All cards</h3><span class="ab-card-note" id="ccGridCount"></span></div></div>' +
        '<div class="ab-explorer-controls"><input class="ab-input" id="ccSearch" type="search" placeholder="Search cards, banks, networks, tags…" aria-label="Search credit cards" style="flex:1 1 240px;max-width:340px"><div class="ab-pills" id="ccFilterPills"></div><select class="ab-select" id="ccBankSel" aria-label="Filter by bank" style="max-width:190px"></select><select class="ab-select" id="ccFeeSel" aria-label="Filter by fee tier" style="max-width:190px"><option value="all">All fee tiers</option><option value="ltf">Lifetime free</option><option value="lt1000">Under ₹1,000</option><option value="1000-5000">₹1,000 – ₹5,000</option><option value="gt5000">Above ₹5,000</option></select></div>' +
        '<div class="ab-card-grid" id="ccGrid"></div>' +
        '<div class="ab-comparebar"><span id="ccCompareText">Compare cards (0/3)</span><div class="ab-row"><button class="ab-btn ab-btn-sm" type="button" id="ccCompareClear">Clear</button><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" id="ccCompareOpen">Compare side by side</button></div></div>' +
      '</section>' +
      '<p class="ab-disclaimer">Card fees, reward rates, lounge visits and forex markups are published-headline data as of December 2026 and can change; the issuer’s most recent terms and conditions prevail. Reward values use effective percentage estimates and ignore monthly caps, exclusions and milestone vouchers. Card artwork is representative product imagery from public listings; logos and trademarks belong to their respective issuers. PSB and regional bank co-brand cards are issued on SBI Card’s network where noted; NBFCs do not issue standalone credit cards in India.</p>';

    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };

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
      var ranked = cards.map(function (c) { return { c: c, net: netValue(c), rew: annualRewards(c) }; }).sort(function (a, b) { return b.net - a.net; });
      var maxNet = Math.max(1, ranked[0] ? ranked[0].net : 1);
      $('#ccOptCount').textContent = ranked.length + ' cards ranked';
      var totalSpend = SPENDS.reduce(function (a, s) { return a + st.spends[s[0]]; }, 0);
      $('#ccTotalSpend').textContent = inr(totalSpend) + ' / month total';
      $('#ccRankList').innerHTML = ranked.map(function (x, i) {
        var b = bankById[x.c.issuer_id] || {};
        var w = Math.max(3, Math.round((Math.max(0, x.net) / maxNet) * 100));
        return '<div class="ab-rank-row" data-card="' + x.c.id + '" role="button" tabindex="0"><span class="ab-rank-no">' + (i + 1) + '</span>' + (B ? B.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: 26 }) : '') +
          '<div class="ab-rank-main"><strong>' + esc(x.c.name) + '</strong><div class="ab-bar-track"><div class="ab-bar-fill" style="width:' + w + '%;background:' + (x.net >= 0 ? 'var(--ab-teal)' : 'var(--ab-rose)') + '"></div></div></div>' +
          '<div class="ab-rank-val ' + (x.net >= 0 ? 'ab-pos' : 'ab-neg') + '">' + inr(x.net) + '<small>rewards ' + inr(x.rew) + ' − fee ' + inr(x.c.annual_fee_inr) + '</small></div></div>';
      }).join('');
      if (B) B.hydrate(el);
    }

    function renderFills() {
      var tags = [['all', 'All'], ['lifetime-free', 'Lifetime Free'], ['cashback', 'Cashback'], ['travel-lounges', 'Travel & Lounges'], ['upi-rupay', 'UPI / RuPay'], ['fuel', 'Fuel'], ['ultra-premium', 'Ultra-Premium'], ['nbfc', 'NBFC co-brand']];
      $('#ccFilterPills').innerHTML = tags.map(function (t) { return '<button class="ab-pill" type="button" data-tag="' + t[0] + '" aria-pressed="' + (st.filter === t[0]) + '">' + t[1] + '</button>'; }).join('');
    }
    function renderSelects() {
      var issuers = []; cards.forEach(function (c) { if (issuers.indexOf(c.issuer) < 0) issuers.push(c.issuer); });
      $('#ccBankSel').innerHTML = '<option value="all">All banks</option>' + issuers.map(function (i) { return '<option value="' + esc(i) + '"' + (st.bank === i ? ' selected' : '') + '>' + esc(i) + '</option>'; }).join('');
    }

    function passes(card) {
      if (st.bank !== 'all' && card.issuer !== st.bank) return false;
      if (st.filter !== 'all' && (card.category_tags || []).indexOf(st.filter) < 0) return false;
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
      $('#ccGridCount').textContent = list.length + ' of ' + cards.length + ' cards shown';
      $('#ccGrid').innerHTML = list.length ? list.map(function (c) {
        var checked = st.compare.indexOf(c.id) > -1, dis = !checked && st.compare.length >= 3;
        return '<article class="ab-card ab-card-tile" data-card="' + c.id + '">' + ccArt(c, 'list-card') +
          '<div><h3><button type="button" class="ab-tile-title" data-open-card="' + c.id + '">' + esc(c.name) + '</button></h3><div class="ab-row" style="gap:5px;margin-top:6px"><span class="ab-badge ' + (c.lifetime_free ? 'ab-badge-teal' : 'ab-badge-neutral') + '">' + esc(feeLabel(c)) + '</span>' + (c.category_tags || []).slice(0, 2).map(function (t) { return '<span class="ab-badge ab-badge-neutral">' + esc(t.replace(/-/g, ' ')) + '</span>'; }).join('') + '</div></div>' +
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
      var html = '<div style="margin-bottom:14px">' + ccArt(card) + '</div>' +
        '<div class="ab-row" style="gap:6px;margin-bottom:10px">' + (card.category_tags || []).map(function (t) { return '<span class="ab-badge ab-badge-neutral">' + esc(t.replace(/-/g, ' ')) + '</span>'; }).join('') + '</div>' +
        '<dl class="ab-dl"><dt>Issuer</dt><dd>' + esc(card.issuer) + '</dd><dt>Network</dt><dd>' + esc(card.network) + '</dd>' +
        '<dt>Joining fee</dt><dd>' + (card.joining_fee_inr ? inr(card.joining_fee_inr) : 'Free') + '</dd><dt>Annual fee</dt><dd>' + (card.lifetime_free ? 'Lifetime free' : inr(card.annual_fee_inr)) + '</dd>' +
        '<dt>Fee waiver spend</dt><dd>' + (card.fee_waiver_spend_inr ? inr(card.fee_waiver_spend_inr) + ' / yr' : '—') + '</dd>' +
        '<dt>Rewards</dt><dd>' + esc(card.reward_currency) + '</dd>' +
        '<dt>Effective rewards</dt><dd>Online ' + C.pct(rp.online, 2) + ' · Dining ' + C.pct(rp.dining, 2) + ' · Travel ' + C.pct(rp.travel, 2) + ' · Fuel ' + C.pct(rp.fuel, 2) + ' · UPI ' + C.pct(rp.upi, 2) + ' · Other ' + C.pct(rp.other, 2) + '</dd>' +
        '<dt>Lounge access</dt><dd>Domestic ' + lounge(card.lounge_domestic) + ' · International ' + lounge(card.lounge_international) + '</dd>' +
        '<dt>Forex markup</dt><dd>' + C.pct(card.forex_markup_pct, 2) + '</dd><dt>Fuel surcharge waiver</dt><dd>' + (card.fuel_surcharge_waiver ? 'Yes' : 'No') + '</dd>' +
        '<dt>Reward caps</dt><dd style="font-weight:500">' + esc(card.reward_caps_note || '—') + '</dd>' + (card.milestone_note ? '<dt>Milestones</dt><dd style="font-weight:500">' + esc(card.milestone_note) + '</dd>' : '') + '</dl>' +
        '<div class="ab-alert ab-alert-teal" style="margin-top:14px"><div><strong>Who should get this:</strong> ' + esc(card.who_should_get) + '</div></div>' +
        '<div class="ab-alert ab-alert-rose" style="margin-top:8px"><div><strong>Who should skip:</strong> ' + esc(card.who_should_skip) + '</div></div>' +
        '<p class="ab-disclaimer">Published-headline terms as of Dec 2026. Confirm the current fee, reward cap and lounge rules with ' + esc(card.issuer) + ' before applying.</p>';
      C.openDrawer(el, C.drawerShell(card.name, html, card.issuer + ' · ' + card.network));
      C.wireCloseButtons(el);
      wireTilt(el.querySelector('.ab-drawer')); if (B) B.hydrate(el);
    }

    function openCompare() {
      var chosen = st.compare.map(function (id) { return byId[id]; }).filter(Boolean);
      if (chosen.length < 2) { C.toast('Select at least 2 cards to compare'); return; }
      var html = '<div class="ab-compare-grid">' + chosen.map(function (c) {
        var rp = c.reward_rates_pct || {};
        return '<div class="ab-compare-col"><div class="ab-row" style="gap:8px">' + (B ? B.html({ domain: (bankById[c.issuer_id] || {}).domain, name: c.issuer, color: (bankById[c.issuer_id] || {}).brand_color, size: 30 }) : '') + '<strong style="font-size:14px;line-height:1.25">' + esc(c.name) + '</strong></div>' +
          '<dl><dt>Annual fee</dt><dd>' + esc(feeLabel(c)) + '</dd><dt>Joining fee</dt><dd>' + (c.joining_fee_inr ? inr(c.joining_fee_inr) : 'Free') + '</dd>' +
          '<dt>Online / dining</dt><dd>' + C.pct(rp.online, 1) + ' / ' + C.pct(rp.dining, 1) + '</dd><dt>Travel / fuel</dt><dd>' + C.pct(rp.travel, 1) + ' / ' + C.pct(rp.fuel, 1) + '</dd><dt>UPI / other</dt><dd>' + C.pct(rp.upi, 1) + ' / ' + C.pct(rp.other, 1) + '</dd>' +
          '<dt>Lounge D / I</dt><dd>' + lounge(c.lounge_domestic) + ' / ' + lounge(c.lounge_international) + '</dd><dt>Forex markup</dt><dd>' + C.pct(c.forex_markup_pct, 2) + '</dd>' +
          '<dt>Estimated net / yr</dt><dd>' + inr(netValue(c)) + '</dd></dl></div>';
      }).join('') + '</div><p class="ab-disclaimer">Estimated net value uses your current monthly spend sliders and effective reward percentages; issuer caps, exclusions and milestone benefits are not included.</p>';
      C.openModal(el, C.modalShell('Compare cards', html));
      C.wireCloseButtons(el); if (B) B.hydrate(el);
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
      if (e.target.closest && e.target.closest('#ccCompareClear')) { st.compare = []; renderGrid(); return; }
    });
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var open = e.target.closest && e.target.closest('[data-card]');
      if (open && e.target === open) { e.preventDefault(); var c = byId[open.getAttribute('data-card')]; if (c) openDrawer(c); }
    });

    C.initCarousels(el); if (B) B.hydrate(el);
    renderFeatured(); renderSliders(); renderRank(); renderFills(); renderSelects(); renderGrid();
  }

  root.SHDashboards.cards = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
