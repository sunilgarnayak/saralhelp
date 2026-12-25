/* SaralHelp Markets — Index option chain panel directly ABOVE the Top Gainers / Top Losers decks
   in the Live Indices studio (page 17).
   Source: wp/mk-options.js. R2: media/site/mk-options.vN.js (immutable; bump every change).
   v1 (2026-12-25): owner: "JUST ABOVE TOP GAINERS AND TOP LOSERS CAN WE SHOW THE OPTIONS LIST
   WITH PRICE LIVE UPDATED, ON LEFT CE ON RIGHT PE".
   - Placement: own host #mkOptionsHost inside #mkBody, kept immediately before #mkMoversHost
     (or right after #mkStage while the movers host is not there yet). Never edits dash-markets.js
     or mk-movers.*; a #mkBody childList observer repositions the host when those scripts inject.
   - Data: GET /wp-json/saralhelp/v1/markets/option-chain?underlying=nifty|nifty-bank&strikes=11
     (mu-plugins/saralhelp-markets-options.php -> Groww public NSE option chain, normalised to an
     around-the-money window). Nothing is estimated here; missing values show an em dash.
   - Live update: polls every 5 s while NSE is open (09:15-15:30 IST Mon-Fri), every 30 s when
     closed, every 10 s after an error; pauses while the tab is hidden. The displayed time is
     the server's fetch time converted to IST. Changed figures get a brief subtle tint flash.
   - Underlying follows the chart's selected symbol (#mkStrip[data-sym], which dash-markets sets on
     renderStrip; NOT the auto-rotating snapshot fan's data-on): ^NSEBANK -> NIFTY Bank
     (nifty-bank); any other symbol keeps the NIFTY 50 chain (nifty). */
(function (root) {
  'use strict';
  var doc = root.document;
  var API = '/wp-json/saralhelp/v1/markets/option-chain';
  var HOST_ID = 'mkOptionsHost';
  var TICK_OPEN = 5000, TICK_CLOSED = 30000, TICK_ERR = 10000;
  var state = {
    slug: '', data: null, prev: {}, timer: 0, inflight: false, lastErr: null,
    host: null, symEl: null, symObs: null, bodyEl: null, bodyObs: null
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fmtPrice(v) {
    if (!isNum(v)) return '—';
    try { return v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    catch (e) { return v.toFixed(2); }
  }
  function fmtStrike(v) {
    if (!isNum(v)) return '—';
    try { return v.toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
    catch (e) { return String(v); }
  }
  function fmtPct(v) {
    if (!isNum(v)) return '—';
    var s = Math.abs(v).toFixed(2) + '%';
    return (v > 0 ? '+' : (v < 0 ? '-' : '')) + s;
  }
  function dirClass(v) { return v > 0 ? 'is-up' : (v < 0 ? 'is-down' : ''); }

  function istParts() {
    try {
      var p = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      var mins = Number(p.hour) * 60 + Number(p.minute);
      var open = !(p.weekday === 'Sat' || p.weekday === 'Sun') && mins >= 555 && mins <= 930;
      return { open: open, time: p.hour + ':' + p.minute + ':' + p.second };
    } catch (e) { return { open: false, time: '' }; }
  }
  function istTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d); }
    catch (e) { return ''; }
  }

  function activeSlug() {
    var strip = doc.getElementById('mkStrip');
    var sym = strip ? (strip.getAttribute('data-sym') || '') : '';
    return String(sym).toUpperCase() === '^NSEBANK' ? 'nifty-bank' : 'nifty';
  }
  function syncSlug() {
    var slug = activeSlug();
    if (slug === state.slug) return false;
    state.slug = slug; state.data = null; state.prev = {}; state.lastErr = null;
    render();
    return true;
  }

  function shellHtml() {
    return '<div class="mko-head">' +
      '<div class="mko-head-l"><h3 class="mko-title" data-mko-title>Option chain</h3>' +
      '<p class="mko-sub"><span data-mko-exp>Expiry —</span><span class="mko-sep" aria-hidden="true">·</span><span data-mko-lot>Lot —</span><span class="mko-sep" aria-hidden="true">·</span><span data-mko-src>Prices via Groww</span></p></div>' +
      '<div class="mko-head-r"><div class="mko-quote"><span class="mko-quote-name" data-mko-qname></span><span class="mko-quote-ltp" data-mko-qlpt>—</span><span class="mko-quote-chg" data-mko-qchg></span></div>' +
      '<div class="mko-status"><i class="mko-dot" data-mko-dot data-state="idle" aria-hidden="true"></i><span data-mko-status>Loading option chain…</span></div></div></div>' +
      '<div class="mko-body"><div class="mko-table-wrap" data-mko-wrap hidden><table class="mko-table">' +
      '<caption class="mko-sr">Index option chain: call (CE) prices on the left, strike in the middle, put (PE) prices on the right</caption>' +
      '<thead><tr>' +
      '<th scope="col" class="mko-th">CE LTP</th><th scope="col" class="mko-th mko-chg">CE Chg %</th><th scope="col" class="mko-th">Strike</th><th scope="col" class="mko-th mko-chg">PE Chg %</th><th scope="col" class="mko-th">PE LTP</th>' +
      '</tr></thead><tbody data-mko-rows></tbody></table></div>' +
      '<div class="mko-msg" data-mko-msg>Loading option chain…</div></div>' +
      '<p class="mko-foot" data-mko-foot hidden>Indicative option prices from NSE via Groww, refreshed automatically. Verify with your broker before trading.</p>';
  }

  function statusInfo() {
    var d = state.data, ist = istParts();
    if (!d) return { state: state.lastErr ? 'error' : 'idle', text: state.lastErr ? 'Option chain unavailable — retrying…' : 'Loading option chain…' };
    var t = d.updatedAt ? istTime(d.updatedAt) : ist.time;
    if (d.stale) return { state: 'warn', text: 'Last available · ' + t + ' IST' };
    if (state.lastErr) return { state: 'warn', text: 'Reconnecting · showing ' + t + ' IST' };
    var open = typeof d.marketOpen === 'boolean' ? d.marketOpen : ist.open;
    if (open) return { state: 'live', text: 'Live · updated ' + t + ' IST' };
    return { state: 'closed', text: 'Market closed · last update ' + t + ' IST' };
  }

  function render() {
    var host = state.host;
    if (!host) return;
    var q = function (sel) { return host.querySelector(sel); };
    var st = statusInfo();
    var dot = q('[data-mko-dot]'), stEl = q('[data-mko-status]');
    if (dot) dot.setAttribute('data-state', st.state);
    if (stEl) stEl.textContent = st.text;

    var d = state.data;
    var wrap = q('[data-mko-wrap]'), msg = q('[data-mko-msg]'), foot = q('[data-mko-foot]');
    if (!d) {
      if (wrap) wrap.hidden = true;
      if (foot) foot.hidden = true;
      if (msg) { msg.hidden = false; msg.textContent = state.lastErr ? 'Live option chain is unavailable right now. Retrying…' : 'Loading option chain…'; }
      return;
    }

    var u = d.underlying || {};
    var name = u.name || u.symbol || 'Index';
    var tEl = q('[data-mko-title]'); if (tEl) tEl.textContent = name + ' option chain';
    var qn = q('[data-mko-qname]'); if (qn) qn.textContent = name;
    var ql = q('[data-mko-qlpt]'); if (ql) ql.textContent = fmtPrice(u.ltp);
    var qc = q('[data-mko-qchg]');
    if (qc) {
      if (isNum(u.changePct)) {
        qc.textContent = (u.changePct >= 0 ? '▲ ' : '▼ ') + fmtPct(u.changePct);
        qc.className = 'mko-quote-chg ' + dirClass(u.changePct);
      } else { qc.textContent = ''; qc.className = 'mko-quote-chg'; }
    }
    var ex = q('[data-mko-exp]'); if (ex) ex.textContent = 'Expiry ' + (d.expiryLabel || d.expiry || '—');
    var lt = q('[data-mko-lot]'); if (lt) lt.textContent = d.lotSize != null ? 'Lot ' + d.lotSize : 'Lot —';
    var sr = q('[data-mko-src]'); if (sr) sr.textContent = 'Prices via ' + (d.source || 'Groww');

    var rows = d.rows || [];
    var rowsEl = q('[data-mko-rows]');
    if (!rows.length) {
      if (wrap) wrap.hidden = true;
      if (foot) foot.hidden = true;
      if (msg) { msg.hidden = false; msg.textContent = 'No option contracts are available for this expiry right now.'; }
      return;
    }
    if (wrap) wrap.hidden = false;
    if (msg) msg.hidden = true;
    if (foot) foot.hidden = false;

    var html = '';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], ce = r.ce, pe = r.pe, k = String(r.strike);
      html += '<tr class="mko-row' + (r.atm ? ' is-atm' : '') + '">' +
        '<td class="mko-td"><b class="mko-ltp" data-mko-k="' + k + '|ce">' + (ce ? fmtPrice(ce.ltp) : '—') + '</b></td>' +
        '<td class="mko-td mko-chg"><span class="mko-pct ' + dirClass(ce && ce.chgPct) + '" data-mko-k="' + k + '|cep">' + (ce ? fmtPct(ce.chgPct) : '—') + '</span></td>' +
        '<td class="mko-td mko-strike"><b>' + fmtStrike(r.strike) + '</b>' + (r.atm ? '<span class="mko-atm">ATM</span>' : '') + '</td>' +
        '<td class="mko-td mko-chg"><span class="mko-pct ' + dirClass(pe && pe.chgPct) + '" data-mko-k="' + k + '|pep">' + (pe ? fmtPct(pe.chgPct) : '—') + '</span></td>' +
        '<td class="mko-td"><b class="mko-ltp" data-mko-k="' + k + '|pe">' + (pe ? fmtPrice(pe.ltp) : '—') + '</b></td>' +
        '</tr>';
    }
    if (rowsEl) rowsEl.innerHTML = html;

    // brief tint flash on figures that changed since the previous poll
    var prev = state.prev, next = {};
    var cells = rowsEl ? rowsEl.querySelectorAll('[data-mko-k]') : [];
    for (var c = 0; c < cells.length; c++) {
      var cell = cells[c], key = cell.getAttribute('data-mko-k'), val = cell.textContent;
      next[key] = val;
      var old = prev[key];
      if (old === undefined || old === val) continue;
      var dir = '';
      if (key.slice(-1) === 'p') {
        if (val.charAt(0) === '-') dir = 'down'; else if (val.charAt(0) === '+') dir = 'up';
      } else {
        var nv = parseFloat(val.replace(/,/g, '')), ov = parseFloat(old.replace(/,/g, ''));
        if (isFinite(nv) && isFinite(ov) && nv !== ov) dir = nv > ov ? 'up' : 'down';
      }
      if (!dir) continue;
      var td = cell.closest ? cell.closest('td') : cell;
      if (td && td.classList) td.classList.add('mko-flash-' + dir);
    }
    state.prev = next;
  }

  function ensureHost() {
    var body = doc.getElementById('mkBody');
    if (!body) return null;
    var host = doc.getElementById(HOST_ID);
    var created = false;
    if (!host) {
      host = doc.createElement('section');
      host.id = HOST_ID;
      host.className = 'mko-host';
      host.setAttribute('aria-label', 'Index option chain');
      host.innerHTML = shellHtml();
      created = true;
    }
    var stage = doc.getElementById('mkStage');
    var movers = doc.getElementById('mkMoversHost');
    if (movers && movers.parentNode === body) {
      if (host.parentNode !== body || host.nextElementSibling !== movers) body.insertBefore(host, movers);
    } else if (stage && stage.parentNode === body) {
      if (host.parentNode !== body || host.previousElementSibling !== stage) body.insertBefore(host, stage.nextSibling);
    } else if (host.parentNode !== body) {
      body.appendChild(host);
    }
    if (host !== state.host) {
      state.host = host;
      state.prev = {};
      if (created) render();
    }
    return host;
  }

  function schedule(delay) {
    clearTimeout(state.timer);
    if (!delay) {
      var open = (state.data && typeof state.data.marketOpen === 'boolean') ? state.data.marketOpen : istParts().open;
      delay = open ? TICK_OPEN : TICK_CLOSED;
    }
    state.timer = setTimeout(function () { refresh(); }, delay);
  }

  function refresh() {
    clearTimeout(state.timer);
    syncSlug();
    var slug = state.slug;
    if (!state.host || doc.hidden) { schedule(); return; }
    if (state.inflight) { schedule(); return; }
    state.inflight = true;
    var url = API + '?underlying=' + encodeURIComponent(slug) + '&strikes=11&_=' + Date.now();
    fetch(url, { cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (res) {
        return res.text().then(function (t) { return { ok: res.ok, body: t.replace(/^\uFEFF/, '') }; });
      })
      .then(function (r) {
        state.inflight = false;
        var j = null;
        try { j = JSON.parse(r.body); } catch (e) {}
        if (r.ok && j && j.ok && j.rows && j.rows.length) {
          if (slug !== activeSlug()) { state.slug = ''; refresh(); return; }
          state.data = j; state.lastErr = null;
          render(); schedule();
        } else {
          state.lastErr = 'error';
          render(); schedule(TICK_ERR);
        }
      })
      .catch(function () {
        state.inflight = false;
        state.lastErr = 'error';
        render(); schedule(TICK_ERR);
      });
  }

  function bindObservers() {
    var strip = doc.getElementById('mkStrip');
    if (strip && strip !== state.symEl) {
      if (state.symObs) state.symObs.disconnect();
      state.symEl = strip;
      state.symObs = new MutationObserver(function () { if (syncSlug()) refresh(); });
      state.symObs.observe(strip, { attributes: true, attributeFilter: ['data-sym'] });
    }
    var body = doc.getElementById('mkBody');
    if (body && body !== state.bodyEl) {
      if (state.bodyObs) state.bodyObs.disconnect();
      state.bodyEl = body;
      state.bodyObs = new MutationObserver(function () { ensureHost(); });
      state.bodyObs.observe(body, { childList: true });
    }
  }

  function tick() {
    var host = ensureHost();
    bindObservers();
    if (!host) return;
    if (state.slug && activeSlug() !== state.slug) { syncSlug(); refresh(); return; }
    if (!state.slug && !state.inflight) { render(); refresh(); }
  }

  function start() {
    tick();
    setInterval(tick, 600);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) refresh(); });
    doc.addEventListener('sh-finance-route', function () { setTimeout(tick, 80); });
  }

  root.SHMkOptions = { refresh: refresh, ensureHost: ensureHost, activeSlug: activeSlug, _state: state };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
