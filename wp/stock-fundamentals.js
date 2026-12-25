/* SaralHelp — Company Search & Fundamentals Dashboard
   Source: wp/stock-fundamentals.js. R2: media/site/stock-fundamentals.vN.js (immutable; bump every change).
   v1 (2026-12-25): first release. Mounted on /finance/ before banking-dashboard.js and wraps
   SHDashboards.markets.mount/show so the Markets -> Stock Fundamentals route is owned by this module;
   dash-markets.js stays untouched for Live Indices / Gold & Silver / IPOs & ETFs.
   Reads only same-origin REST: /wp-json/saralhelp/v1/markets/{search,company/{symbol}/overview,statements}.
   All numbers come from the backend snapshot + filings; missing values render "Not reported". */
(function (root) {
  'use strict';
  var API = '/wp-json/saralhelp/v1/markets';
  var RECENT_KEY = 'shfd_recent_v1';
  var WATCH_KEY = 'shfd_watch_v1';
  var RANGES = ['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y', 'MAX'];
  var TABS = [['income', 'Income statement'], ['balance', 'Balance sheet'], ['cashflow', 'Cash flow'], ['ratios', 'Ratios'], ['filings', 'Earnings & filings']];
  var ui = {
    active: false, view: null, body: null, built: false, symbol: null,
    abortSearch: null, abortCompany: null, searchTimer: 0, query: '', resultsQuery: null, results: [], searchAsOf: null,
    searchLoading: false, searchError: false, options: [], listOpen: false, activeOpt: -1, recent: [],
    overview: null, statements: null, range: '1Y', mode: 'investor', comparePeers: true, tab: 'income',
    earnPeriod: 'quarterly', chartGeo: null, companyCache: {}, faqMounted: false, faqTitle: null,
    badgeEl: null, badgeOrig: null, csv: null, loading: false, error: null, errorSymbol: null,
    searchInput: null, listEl: null, srEl: null,
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function symOf(ov) {
    var m = ov && ov.meta || {};
    if (m.currencySymbol) return m.currencySymbol;
    return m.currency === 'USD' ? '$' : m.currency === 'INR' ? '₹' : (m.currency ? m.currency + ' ' : '');
  }
  function fmtNum(v, d) {
    if (!isNum(v)) return '—';
    var dd = d == null ? 2 : d;
    return Number(v).toLocaleString('en-IN', { minimumFractionDigits: dd, maximumFractionDigits: dd });
  }
  function fmtMoney(v, sym, d) {
    if (!isNum(v)) return '—';
    var s = sym == null ? '' : sym;
    return (v < 0 ? '-' : '') + s + fmtNum(Math.abs(v), d == null ? 2 : d);
  }
  function fmtCompact(v, sym) {
    if (!isNum(v)) return '—';
    var sign = v < 0 ? '-' : '', a = Math.abs(v), body;
    if (sym === '₹' || sym === '') {
      if (a >= 1e12) body = fmtNum(a / 1e12, 2) + 'T';
      else if (a >= 1e7) body = fmtNum(a / 1e7, a / 1e7 >= 100 ? 0 : 2) + ' Cr';
      else if (a >= 1e5) body = fmtNum(a / 1e5, 2) + ' L';
      else body = fmtNum(a, a < 10 ? 2 : 0);
    } else {
      if (a >= 1e12) body = fmtNum(a / 1e12, 2) + 'T';
      else if (a >= 1e9) body = fmtNum(a / 1e9, 2) + 'B';
      else if (a >= 1e6) body = fmtNum(a / 1e6, 2) + 'M';
      else body = fmtNum(a, a < 10 ? 2 : 0);
    }
    return sign + (sym == null ? '' : sym) + body;
  }
  function fmtCr(v) {
    if (!isNum(v)) return '—';
    var sign = v < 0 ? '-' : '', a = Math.abs(v), body;
    if (a >= 100000) body = fmtNum(a / 100000, 1) + ' L Cr';
    else if (a >= 1000) body = fmtNum(a / 1000, 1) + 'k Cr';
    else body = fmtNum(a, a < 10 ? 2 : 0) + ' Cr';
    return sign + body;
  }
  function fmtPct(v, d) { return isNum(v) ? fmtNum(v * 100, d == null ? 2 : d) + '%' : '—'; }
  function fmtPctPts(v, d) { return isNum(v) ? fmtNum(v, d == null ? 2 : d) + '%' : '—'; }
  function deltaClass(p) { return !isNum(p) || Math.abs(p) < 0.0001 ? 'is-flat' : p > 0 ? 'is-up' : 'is-down'; }
  function arrow(p) { return !isNum(p) || Math.abs(p) < 0.0001 ? '→' : p > 0 ? '▲' : '▼'; }
  function fmtDate(iso, withTime) {
    if (!iso) return '—';
    var d = new Date(iso); if (isNaN(d.getTime())) return '—';
    try {
      return new Intl.DateTimeFormat('en-IN', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' } : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d) + (withTime ? ' IST' : '');
    } catch (e) { return d.toLocaleDateString('en-IN'); }
  }
  function fmtDateTime(iso) { return fmtDate(iso, true); }
  function dateShort(iso) {
    if (!iso) return '—';
    var d = new Date(iso); if (isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
  }
  function loadingStore(k) { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } }
  function saveStore(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function watchlist() { return loadingStore(WATCH_KEY); }
  function inWatch(sym) { return watchlist().indexOf(sym) > -1; }
  function toggleWatch(sym) {
    var w = watchlist(); var i = w.indexOf(sym);
    if (i > -1) w.splice(i, 1); else w.unshift(sym);
    saveStore(WATCH_KEY, w.slice(0, 30));
    return i < 0;
  }
  function addRecent(item) {
    if (!item || !item.symbol) return;
    var list = loadingStore(RECENT_KEY).filter(function (x) { return x && x.symbol !== item.symbol; });
    list.unshift({ symbol: item.symbol, ticker: item.ticker, name: item.name, exchangeLabel: item.exchangeLabel, type: item.type, currency: item.currency, price: item.price, change: item.change, changePct: item.changePct, spark: item.spark || [] });
    saveStore(RECENT_KEY, list.slice(0, 6));
  }
  function fetchJson(url, signal) {
    return fetch(url, { credentials: 'omit', headers: { accept: 'application/json' }, signal: signal }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) { var err = new Error((j && j.message) || ('Request failed (' + r.status + ')')); err.status = r.status; err.code = j && j.error; throw err; }
        return j;
      });
    });
  }

  /* ---------- icons ---------- */
  var IC = {
    search: '<svg class="sfd-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.4-3.4"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" width="16" height="16"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z"/></svg>',
    compare: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9m5 10V5m5 14v-7m5 7V8"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3 20h18L12 4Zm0 6v5m0 3h.01"/></svg>',
  };

  /* ---------- search shell + wiring ---------- */
  function searchShell() {
    return '<div class="sfd-searchwrap" id="sfdSearchWrap">' +
      '<label class="sfd-sr" for="sfdQ">Search a company, ticker, ISIN, index or ETF</label>' +
      '<div class="sfd-search">' + IC.search +
      '<input id="sfdQ" class="sfd-input" type="text" role="combobox" aria-expanded="false" aria-controls="sfdListbox" aria-autocomplete="list" aria-activedescendant="" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Search company, ticker or ISIN">' +
      '<button type="button" class="sfd-clear" id="sfdClear" aria-label="Clear search" hidden>' + IC.close + '</button>' +
      '<kbd class="sfd-kbd" aria-hidden="true">/</kbd></div>' +
      '<div id="sfdListbox" class="sfd-list" role="listbox" aria-label="Company suggestions" hidden></div>' +
      '<div id="sfdSr" class="sfd-sr" role="status" aria-live="polite"></div>' +
      '</div><div id="sfdBanner"></div><div id="sfdBody"></div>';
  }
  function sparkSvg(spark, up) {
    if (!spark || spark.length < 2) return '';
    var min = Math.min.apply(null, spark), max = Math.max.apply(null, spark), rng = (max - min) || 1;
    var pts = spark.map(function (v, i) { return (i / (spark.length - 1) * 60 + 1).toFixed(1) + ',' + (20 - ((v - min) / rng) * 17).toFixed(1); }).join(' ');
    var col = up ? 'var(--sfd-pos)' : 'var(--sfd-neg)';
    return '<svg class="sfd-opt-spark" viewBox="0 0 62 22" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function optHtml(it, idx, active) {
    var isIdx = it.type === 'index', isEtf = it.type === 'etf';
    var badge = it.exchangeLabel || it.exchange || (isIdx ? 'INDEX' : isEtf ? 'ETF' : '');
    var chg = it.changePct;
    var chgCol = isNum(chg) ? (chg >= 0 ? 'sfd-pos' : 'sfd-neg') : 'sfd-na';
    var priceTxt = isNum(it.price) ? (it.currency === 'INR' ? '₹' : it.currency === 'USD' ? '$' : '') + fmtNum(it.price, 2) : '—';
    var chgTxt = isNum(chg) ? (chg > 0 ? '+' : '') + fmtNum(chg, 2) + '%' : '—';
    return '<div class="sfd-opt' + (active ? ' is-active' : '') + '" role="option" id="sfdOpt' + idx + '" data-idx="' + idx + '" aria-selected="' + (active ? 'true' : 'false') + '">' +
      '<span class="sfd-opt-pill' + (isIdx ? ' is-idx' : isEtf ? ' is-etf' : '') + '">' + esc(badge) + '</span>' +
      '<span class="sfd-opt-main"><span class="sfd-opt-name">' + esc(it.name) + '</span><span class="sfd-opt-sub">' + esc(it.ticker) + (it.sector ? ' · ' + esc(it.sector) : (it.industry ? ' · ' + esc(it.industry) : '')) + (it.isin ? ' · ' + esc(it.isin) : '') + '</span></span>' +
      sparkSvg(it.spark, isNum(chg) ? chg >= 0 : true) +
      '<span class="sfd-opt-right"><span class="sfd-opt-px">' + esc(priceTxt) + '</span><span class="sfd-opt-chg ' + chgCol + '">' + esc(chgTxt) + '</span></span></div>';
  }
  function matchesQuery(it, q) {
    if (!q) return true;
    var s = (it.ticker + ' ' + it.name + ' ' + (it.aliases || []).join(' ')).toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (t) { return s.indexOf(t) > -1; });
  }
  function renderList() {
    var box = ui.listEl; if (!box) return;
    var q = ui.query.trim();
    var html = '';
    var opts = [];
    var recent = ui.recent.filter(function (it) { return matchesQuery(it, q); });
    if (recent.length) {
      html += '<div class="sfd-group" role="group" aria-labelledby="sfdGRecent"><div class="sfd-glabel" id="sfdGRecent">Recent</div>';
      recent.slice(0, 4).forEach(function (it) { var i = opts.length; opts.push(it); html += optHtml(it, i, i === ui.activeOpt); });
      html += '</div>';
    }
    if (ui.searchLoading) {
      html += '<div class="sfd-list-skel" aria-hidden="true"><div class="sfd-skel" style="width:44px;height:24px"></div><div style="flex:1"><div class="sfd-skel" style="width:55%;height:13px"></div><div class="sfd-skel" style="width:36%;height:10px;margin-top:6px"></div></div><div class="sfd-skel" style="width:70px;height:28px"></div></div>' +
        '<div class="sfd-list-skel" aria-hidden="true"><div class="sfd-skel" style="width:44px;height:24px"></div><div style="flex:1"><div class="sfd-skel" style="width:45%;height:13px"></div><div class="sfd-skel" style="width:30%;height:10px;margin-top:6px"></div></div><div class="sfd-skel" style="width:70px;height:28px"></div></div>' +
        '<div class="sfd-list-skel" aria-hidden="true"><div class="sfd-skel" style="width:44px;height:24px"></div><div style="flex:1"><div class="sfd-skel" style="width:60%;height:13px"></div><div class="sfd-skel" style="width:34%;height:10px;margin-top:6px"></div></div><div class="sfd-skel" style="width:70px;height:28px"></div></div>';
    } else if (ui.searchError) {
      html += '<div class="sfd-liststate" role="alert">Search is unavailable right now. <button type="button" class="sfd-btn sfd-btn-sm" data-search-retry>Retry search</button></div>';
    } else {
      var used = {};
      opts.forEach(function (o) { used[o.symbol] = true; });
      var equities = ui.results.filter(function (it) { return it.type === 'equity' && !used[it.symbol]; });
      var others = ui.results.filter(function (it) { return it.type !== 'equity' && !used[it.symbol]; });
      if (equities.length) {
        html += '<div class="sfd-group" role="group" aria-labelledby="sfdGEq"><div class="sfd-glabel" id="sfdGEq">Equities</div>';
        equities.forEach(function (it) { var i = opts.length; opts.push(it); html += optHtml(it, i, i === ui.activeOpt); });
        html += '</div>';
      }
      if (others.length) {
        html += '<div class="sfd-group" role="group" aria-labelledby="sfdGIdx"><div class="sfd-glabel" id="sfdGIdx">Indices &amp; ETFs</div>';
        others.forEach(function (it) { var i = opts.length; opts.push(it); html += optHtml(it, i, i === ui.activeOpt); });
        html += '</div>';
      }
      if (!opts.length && !recent.length) {
        html += '<div class="sfd-liststate">No company, index or ETF matches <strong>“' + esc(q) + '”</strong>.<br>Try a ticker like <strong>TCS</strong> or a name like <strong>Infosys</strong>.</div>';
      }
      if (opts.length || recent.length) {
        html += '<div class="sfd-list-foot"><span>' + (q ? esc(ui.results.length) + ' result' + (ui.results.length === 1 ? '' : 's') : 'Popular searches') + '</span><span>Use ↑ ↓ and Enter · Esc to close</span></div>';
      }
    }
    box.innerHTML = html;
    ui.options = opts;
    if (ui.activeOpt >= opts.length) ui.activeOpt = opts.length - 1;
    if (!ui.listOpen) { box.hidden = true; return; }
    if (box.hidden) box.hidden = false;
    var inp = ui.searchInput;
    if (inp) {
      inp.setAttribute('aria-expanded', 'true');
      if (ui.activeOpt >= 0 && opts[ui.activeOpt]) inp.setAttribute('aria-activedescendant', 'sfdOpt' + ui.activeOpt);
      else inp.removeAttribute('aria-activedescendant');
    }
    if (ui.srEl) ui.srEl.textContent = ui.searchLoading ? 'Searching…' : (ui.options.length ? ui.options.length + ' suggestions available' : (q ? 'No matches' : ''));
  }
  function closeList() {
    ui.listOpen = false; ui.activeOpt = -1;
    if (ui.listEl) ui.listEl.hidden = true;
    if (ui.searchInput) { ui.searchInput.setAttribute('aria-expanded', 'false'); ui.searchInput.removeAttribute('aria-activedescendant'); }
  }
  function openList() {
    if (!ui.listEl) return;
    ui.listOpen = true;
    if (ui.searchInput) ui.searchInput.setAttribute('aria-expanded', 'true');
    var want = ui.searchInput ? ui.searchInput.value.trim() : '';
    if (!ui.searchError && ui.resultsQuery === want && ui.results.length) renderList();
    else runSearch(want);
  }
  function runSearch(q) {
    clearTimeout(ui.searchTimer);
    if (ui.abortSearch) { try { ui.abortSearch.abort(); } catch (e) {} }
    var ctrl = new AbortController(); ui.abortSearch = ctrl;
    ui.searchLoading = true; ui.searchError = false; ui.activeOpt = -1;
    ui.query = q; ui.resultsQuery = null; ui.results = [];
    ui.listOpen = true;
    renderList();
    fetchJson(API + '/search?q=' + encodeURIComponent(q) + '&limit=18', ctrl.signal).then(function (j) {
      if (ctrl.signal.aborted) return;
      ui.searchLoading = false; ui.results = (j && j.results) || []; ui.searchAsOf = j && j.asOf; ui.resultsQuery = q;
      renderList();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      ui.searchLoading = false; ui.searchError = true; ui.resultsQuery = q; renderList();
    });
  }
  function queueSearch(q) {
    clearTimeout(ui.searchTimer);
    ui.query = q; ui.resultsQuery = null; ui.searchLoading = true; ui.searchError = false; ui.results = []; ui.activeOpt = -1;
    var clr = document.getElementById('sfdClear'); if (clr) clr.hidden = !q;
    if (ui.listOpen) renderList();
    ui.searchTimer = setTimeout(function () { runSearch(q); }, 150);
  }
  function moveActive(delta) {
    if (!ui.listOpen) { openList(); return; }
    if (!ui.options.length) return;
    var n = ui.options.length;
    ui.activeOpt = ui.activeOpt < 0 ? (delta > 0 ? 0 : n - 1) : (ui.activeOpt + delta + n) % n;
    renderList();
    var el = document.getElementById('sfdOpt' + ui.activeOpt);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }
  function chooseOption(idx) {
    var it = ui.options[idx]; if (!it) return;
    selectCompany(it.symbol, it);
  }
  function bindSearch() {
    var input = ui.searchInput = document.getElementById('sfdQ');
    ui.listEl = document.getElementById('sfdListbox');
    ui.srEl = document.getElementById('sfdSr');
    if (!input) return;
    ui.recent = loadingStore(RECENT_KEY);
    input.addEventListener('input', function () { queueSearch(input.value); });
    input.addEventListener('focus', function () { openList(); });
    input.addEventListener('blur', function () { setTimeout(function () { if (ui.active && document.activeElement !== input) closeList(); }, 130); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveActive(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveActive(-1); }
      else if (e.key === 'Enter') {
        if (ui.listOpen && ui.activeOpt >= 0) { e.preventDefault(); chooseOption(ui.activeOpt); }
        else if (ui.query.trim()) { e.preventDefault(); runSearch(ui.query.trim()); }
      } else if (e.key === 'Escape') {
        if (ui.listOpen) { e.preventDefault(); closeList(); }
        else { input.blur(); }
      }
    });
    var clr = document.getElementById('sfdClear');
    if (clr) clr.addEventListener('click', function () { input.value = ''; queueSearch(''); input.focus(); });
    ui.listEl.addEventListener('mousedown', function (e) { e.preventDefault(); });
    ui.listEl.addEventListener('click', function (e) {
      var retry = e.target.closest('[data-search-retry]');
      if (retry) { runSearch(ui.query); return; }
      var opt = e.target.closest('[data-idx]');
      if (opt) chooseOption(Number(opt.getAttribute('data-idx')));
    });
    document.addEventListener('pointerdown', function (e) {
      if (!ui.active) return;
      var wrap = document.getElementById('sfdSearchWrap');
      if (wrap && !wrap.contains(e.target)) closeList();
    });
    document.addEventListener('keydown', function (e) {
      if (!ui.active) return;
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) && !e.target.isContentEditable) {
        e.preventDefault(); input.focus(); input.select();
      }
    });
  }

  /* ---------- ensure shell + route wrapper ---------- */
  function readSymbolFromHash() {
    var h = location.hash || '';
    var m = h.match(/[?&]symbol=([^&]+)/);
    if (m) { try { return decodeURIComponent(m[1]); } catch (e) {} }
    var parts = h.replace(/^#/, '').split('/');
    if (parts[0] === 'markets' && parts[1] && parts[1].indexOf('stock-fundamentals') === 0 && parts[2]) { try { return decodeURIComponent(parts[2].split('?')[0]); } catch (e) {} }
    return '';
  }
  function writeSymbolHash(symbol) {
    try {
      var want = location.pathname + location.search + '#markets/stock-fundamentals?symbol=' + encodeURIComponent(symbol);
      history.replaceState(null, '', want);
    } catch (e) {}
  }
  function ensureShell(view) {
    if (!view) return null;
    var body = view.querySelector('#mkBody');
    if (!body) return null;
    var app = body.querySelector('.sfd');
    if (!app) {
      body.innerHTML = '<div class="sfd" id="sfdApp">' + searchShell() + '</div>';
      app = body.querySelector('.sfd');
      ui.built = false;
    }
    ui.body = body;
    if (!ui.built) {
      bindSearch();
      if (!ui.bodyBound) { bindBody(); ui.bodyBound = true; }
      ui.built = true;
    }
    return app;
  }
  function setHeader() {
    var title = document.getElementById('mkTitle'), sub = document.getElementById('mkSub');
    if (title) title.textContent = 'Stock Fundamentals';
    if (sub) sub.textContent = 'Search any Indian or major global company for price history, valuation, profitability, statements and peer comparison — every figure timestamped and sourced.';
    var head = view0().querySelector('.ab-head');
    var badge = head ? head.querySelector('.ab-badge') : null;
    if (badge) { if (!ui.badgeEl) { ui.badgeEl = badge; ui.badgeOrig = badge.innerHTML; } badge.textContent = 'Yahoo Finance + Screener.in · delayed / EOD'; }
  }
  function view0() { return ui.view || document; }
  function restoreHeader() {
    if (ui.badgeEl && ui.badgeOrig != null) { ui.badgeEl.innerHTML = ui.badgeOrig; ui.badgeEl = null; ui.badgeOrig = null; }
  }
  function mountFaq() {
    var host = document.getElementById('mkFaq');
    var title = document.getElementById('mkFaqTitle');
    if (title) title.textContent = 'Stock fundamentals: data rules, in plain terms';
    if (!host) return;
    var cats = [{ id: 'c1', label: 'Data source' }, { id: 'c2', label: 'Coverage' }, { id: 'c3', label: 'Derived metrics' }, { id: 'c4', label: 'Updates' }, { id: 'c5', label: 'Advice' }];
    var items = [
      { q: 'Where does the data on this page come from?', a: 'Prices, valuation ratios, quarterly revenue/net income and chart history come from Yahoo Finance, fetched by a nightly scheduled job and merged with the site\u2019s live quote snapshot where available (about every 30 minutes). For Indian NSE companies, statements, shareholding and ROCE are read on demand from Screener.in (consolidated company filings) and cached for 12 hours. Dividends, splits and earnings dates are from Yahoo Finance. Nothing is entered by hand.' },
      { q: 'Why is a number shown as "Not reported"?', a: 'That field is not present in the source data we receive \u2014 for example banks often have no meaningful debt-to-equity or EV/EBITDA, indices and ETFs have no company fundamentals, and some smaller companies have no analyst estimates. We leave it blank rather than estimate it. Full annual report PDFs are not part of this feed either.' },
      { q: 'Which numbers are derived rather than reported?', a: 'CapEx is derived as trailing operating cash flow minus free cash flow. Net debt is total debt minus total cash. "Other / public" ownership in the Yahoo fallback is the remainder after promoter/insider and institutional stakes. The Trader view\u2019s pivot points are calculated from the last daily candle\u2019s high, low and close using the standard pivot formula. Each derived value is labelled where it appears.' },
      { q: 'How fresh are the prices and how often does the page update?', a: 'Yahoo Finance quotes are delayed by about 15 minutes and may be exchange-dependent; the status chip and timestamp above the company name always show the data time. Live snapshots refresh about every 30 minutes for the covered large caps, while company fundamentals and chart history refresh nightly. Screener.in filings are cached for 12 hours. If the snapshot is more than 36 hours old, a warning banner appears.' },
      { q: 'Why do some companies show FII and DII separately and others only "Institutional"?', a: 'Screener.in publishes the full Indian shareholding pattern (Promoters, FIIs, DIIs, Government, Public) with quarter-over-quarter changes for NSE-listed companies. When that filings page is unavailable or the symbol is a global stock, we show only the Yahoo Finance breakdown: promoter/insider, institutional and a derived public remainder \u2014 never a guessed split.' },
      { q: 'Is this investment advice or a recommendation?', a: 'No. The dashboard is an educational research tool built from delayed public data. Analyst consensus and price targets are third-party estimates, not our views. Verify every figure with the company\u2019s filings or your broker before acting.' }
    ];
    if (root.SHFaqGlass && root.SHFaqGlass.mount) root.SHFaqGlass.mount(host, { prefix: 'sfdfaq', items: items, cats: cats, catOf: ['c1', 'c2', 'c3', 'c4', 'c2', 'c5'], aria: 'Stock fundamentals FAQ categories', search: 'Search stock questions' });
    else host.innerHTML = '<div class="sfd-tworow">' + items.map(function (it) { return '<div class="sfd-card" style="padding:16px"><h4 style="font-weight:700;margin-bottom:6px">' + esc(it.q) + '</h4><p style="color:var(--sfd-muted);font-size:12.5px;line-height:1.55">' + esc(it.a) + '</p></div>'; }).join('') + '</div>';
  }

  function openStock(view) {
    if (!view) return;
    ui.view = view; ui.active = true; ui.faqMounted = true;
    var had = !!view.querySelector('#mkBody .sfd');
    var app = ensureShell(view); if (!app) return;
    setHeader(); mountFaq();
    ui.recent = loadingStore(RECENT_KEY);
    var symbol = readSymbolFromHash() || (ui.recent[0] && ui.recent[0].symbol) || 'RELIANCE.NS';
    if (!had && ui.symbol === symbol && ui.overview && ui.error == null) { renderDashboard(); return; }
    if (had && ui.symbol === symbol && ui.overview && ui.error == null) { return; }
    loadCompany(symbol, false);
  }
  function closeStock() {
    ui.active = false;
    if (ui.abortCompany) { try { ui.abortCompany.abort(); } catch (e) {} ui.abortCompany = null; }
    if (ui.abortSearch) { try { ui.abortSearch.abort(); } catch (e) {} ui.abortSearch = null; }
    clearTimeout(ui.searchTimer);
    ui.faqMounted = false;
    restoreHeader();
  }

  /* ---------- loading company ---------- */
  function skeletonHtml() {
    return '<div class="sfd-loading" aria-busy="true" aria-label="Loading company dashboard">' +
      '<div class="sfd-card sfd-loadcard"><div class="sfd-skel" style="width:38%;height:28px"></div><div class="sfd-skel" style="width:62%;height:12px"></div><div class="sfd-skel" style="width:100%;height:56px;margin-top:4px"></div></div>' +
      '<div class="sfd-grid"><div class="sfd-card sfd-loadcard"><div class="sfd-skel" style="width:30%;height:20px"></div><div class="sfd-skel" style="width:100%;height:230px"></div></div><div class="sfd-card sfd-loadcard"><div class="sfd-skel" style="width:40%;height:20px"></div><div class="sfd-skel" style="width:100%;height:230px"></div></div></div>' +
      '<div class="sfd-card sfd-loadcard"><div class="sfd-skel" style="width:26%;height:20px"></div><div class="sfd-skel" style="width:100%;height:180px"></div></div></div>';
  }
  function loadCompany(symbol, force) {
    symbol = String(symbol || 'RELIANCE.NS').trim().toUpperCase();
    if (ui.abortCompany) { try { ui.abortCompany.abort(); } catch (e) {} }
    var ctrl = new AbortController(); ui.abortCompany = ctrl;
    ui.symbol = symbol; ui.loading = true; ui.error = null; ui.errorSymbol = null;
    closeList();
    writeSymbolHash(symbol);
    var body = document.getElementById('sfdBody'); if (!body) return;
    var cached = ui.companyCache[symbol];
    if (cached && !force && Date.now() - cached.ts < 10 * 60 * 1000) {
      ui.overview = cached.overview; ui.statements = cached.statements; ui.loading = false;
      renderDashboard(); return;
    }
    body.innerHTML = skeletonHtml();
    var base = API + '/company/' + encodeURIComponent(symbol);
    var pSt = fetchJson(base + '/statements', ctrl.signal).catch(function (e) { if (e && e.name === 'AbortError') throw e; return null; });
    Promise.all([fetchJson(base + '/overview', ctrl.signal), pSt]).then(function (rs) {
      if (ctrl.signal.aborted) return;
      ui.overview = rs[0]; ui.statements = rs[1]; ui.loading = false; ui.error = null;
      ui.companyCache[symbol] = { overview: rs[0], statements: rs[1], ts: Date.now() };
      var m = rs[0].meta || {};
      addRecent({ symbol: m.symbol || symbol, ticker: m.ticker, name: m.name, exchangeLabel: m.exchangeLabel, type: m.type, currency: m.currency, price: rs[0].quote && rs[0].quote.price, change: rs[0].quote && rs[0].quote.change, changePct: rs[0].quote && rs[0].quote.changePct, spark: (rs[0].chart && rs[0].chart.ranges && rs[0].chart.ranges['1M'] || []).slice(-12).map(function (p) { return p[1]; }) });
      ui.recent = loadingStore(RECENT_KEY);
      renderDashboard();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      ui.loading = false; ui.error = err || new Error('Could not load'); ui.errorSymbol = symbol;
      renderError();
    });
  }
  function renderError() {
    var body = document.getElementById('sfdBody'); if (!body) return;
    var e = ui.error || {};
    var notFound = e.status === 404;
    body.innerHTML = '<div class="sfd-card sfd-error" role="alert"><div class="sfd-pill is-neg">' + esc(ui.errorSymbol || ui.symbol || '') + '</div>' +
      '<h3>' + (notFound ? 'No fundamentals snapshot for this symbol' : 'This company could not be loaded') + '</h3>' +
      '<p>' + (notFound ? 'The nightly snapshot does not cover this company yet. Try a Nifty 500 company, a major global stock, or an index such as NIFTY 50.' : 'The data service did not answer. Check your connection and retry — your last search is still here.') + '</p>' +
      '<div class="sfd-error-actions"><button type="button" class="sfd-btn sfd-btn-primary" data-retry>Retry</button><button type="button" class="sfd-btn" data-goto="RELIANCE.NS">Open Reliance Industries</button><button type="button" class="sfd-btn" data-goto="AAPL">Open Apple</button><button type="button" class="sfd-btn" data-goto="^NSEI">Open NIFTY 50</button></div></div>';
  }
  function selectCompany(symbol, item) {
    if (!symbol) return;
    if (item) addRecent(item);
    clearTimeout(ui.searchTimer);
    if (ui.abortSearch) { try { ui.abortSearch.abort(); } catch (e) {} ui.abortSearch = null; }
    ui.results = []; ui.resultsQuery = null; ui.query = ''; ui.searchLoading = false; ui.searchError = false;
    var inp = ui.searchInput;
    if (inp) { inp.value = item ? item.name : symbol; inp.blur(); }
    var clr = document.getElementById('sfdClear'); if (clr) clr.hidden = false;
    closeList();
    loadCompany(symbol, false);
  }

  /* ---------- dashboard rendering ---------- */
  function renderDashboard() {
    var body = document.getElementById('sfdBody'); if (!body || !ui.overview) return;
    var ov = ui.overview, st = ui.statements;
    var m = ov.meta || {}, q = ov.quote || {};
    var sym = m.currencySymbol || (m.currency === 'USD' ? '$' : m.currency === 'INR' ? '₹' : '');
    var delta = q.changePct;
    var deltaTxt = isNum(delta) ? arrow(delta) + ' ' + (isNum(q.change) ? fmtMoney(Math.abs(q.change), sym) + ' ' : '') + '(' + fmtNum(Math.abs(delta), 2) + '%)' : 'Change unavailable';
    var isEquity = m.type === 'equity';
    var watch = inWatch(m.symbol);
    var peers = Array.isArray(ov.peers) ? ov.peers : [];
    var html = '';
    if (m.stale) {
      html += '<div class="sfd-banner sfd-banner-warn" role="status">' + IC.warn + '<span><strong>Snapshot is about ' + esc(isNum(m.staleHours) ? Math.round(m.staleHours) : '?') + ' hours old.</strong> The scheduled refresh has not updated this symbol recently — treat the price and fundamentals as historical, not current.</span></div>';
    }
    html += '<section class="sfd-card sfd-headcard" aria-labelledby="sfdCoName">' +
      '<div><div class="sfd-kicker">' + esc(m.sector || (m.type === 'index' ? 'Market index' : m.type === 'etf' ? 'Exchange-traded fund' : 'Company fundamentals')) + (m.industry && m.industry !== m.sector ? ' · ' + esc(m.industry) : '') + '</div>' +
      '<h3 class="sfd-coname" id="sfdCoName">' + esc(m.name || m.ticker) + '</h3>' +
      '<div class="sfd-badges"><span class="sfd-pill is-gold">' + esc(m.exchangeLabel || m.exchange || '') + '</span><span class="sfd-pill">' + esc(m.ticker || '') + '</span>' +
      (m.isin ? '<span class="sfd-pill">ISIN ' + esc(m.isin) + '</span>' : '') +
      '<span class="sfd-pill ' + (m.status === 'delayed' ? 'is-green' : 'is-amber') + '">' + esc(m.statusLabel || (m.isDelayed ? 'Delayed' : 'Snapshot')) + '</span>' +
      (m.marketState ? '<span class="sfd-pill">' + esc(m.marketState) + '</span>' : '') + '</div>' +
      '<div class="sfd-asof">Last price ' + esc(fmtDateTime(m.quoteAsOf || m.asOf)) + ' · data refreshed ' + esc(fmtDateTime(m.asOf)) + ' · Source: ' + esc(m.liveMerged ? 'Yahoo Finance live snapshot' : 'Yahoo Finance nightly snapshot') + (st && st.screener && st.screener.available ? ' + Screener.in filings' : '') + '</div></div>' +
      '<div class="sfd-quote"><div class="sfd-ltp" title="' + (isNum(q.price) ? esc(fmtMoney(q.price, sym)) : 'Not reported') + '">' + esc(fmtMoney(q.price, sym)) + '</div>' +
      '<div class="sfd-delta ' + deltaClass(delta) + '">' + esc(deltaTxt) + '</div></div>' +
      '<div class="sfd-actions">' +
      '<button type="button" class="sfd-btn' + (watch ? ' is-on' : '') + '" data-watch aria-pressed="' + watch + '">' + IC.star + '<span>' + (watch ? 'In watchlist' : 'Add to watchlist') + '</span></button>' +
      (isEquity && peers.length ? '<button type="button" class="sfd-btn' + (ui.comparePeers ? ' is-on' : '') + '" data-compare-toggle aria-pressed="' + ui.comparePeers + '">' + IC.compare + '<span>Compare peers</span></button>' : '') +
      (isEquity && peers.length ? '<label class="sfd-peerwrap"><span>Quick peer</span><select class="sfd-select" data-peer aria-label="Switch to a peer company"><option value="">Choose a peer…</option>' + peers.map(function (p) { return '<option value="' + esc(p.symbol) + '">' + esc(p.ticker + ' — ' + p.name) + '</option>'; }).join('') + '</select></label>' : '') +
      '</div></section>';

    html += '<div class="sfd-hero"><div class="sfd-card sfd-chartcard"><div class="sfd-chartbar"><div class="sfd-tfset" role="group" aria-label="Price chart range">' + RANGES.map(function (r) { return '<button type="button" class="sfd-tf" data-range="' + r + '" aria-pressed="' + (r === ui.range) + '">' + r + '</button>'; }).join('') + '</div><div class="sfd-legend" id="sfdLegend"></div></div>' +
      '<div class="sfd-chart" id="sfdChart" aria-label="Price history chart"></div><div class="sfd-chartfoot" id="sfdChartFoot"></div></div>' +
      '<div class="sfd-card sfd-ranges" id="sfdRanges">' + renderRangesHtml() + '</div></div>';

    if (isEquity) {
      html += renderDiagramsHtml(ov, st);
      html += renderTabsHtml(ov, st);
    } else {
      html += '<div class="sfd-card sfd-diagram" style="margin-bottom:16px"><div class="sfd-card-head"><div><h3 class="sfd-card-title">Fundamentals are not applicable to ' + (m.type === 'etf' ? 'ETFs' : 'indices') + '</h3><p class="sfd-card-note">' + esc(m.name) + ' is a market ' + (m.type === 'etf' ? 'fund' : 'index') + ', so it has no company financial statements or shareholding pattern. The price history, day range and 52-week range above are live market data.</p></div></div>' +
        '<div class="sfd-kpis">' + kpiHtml('Open', q.open != null ? fmtMoney(q.open, sym) : null) + kpiHtml('Previous close', q.previousClose != null ? fmtMoney(q.previousClose, sym) : null) + kpiHtml('Day range', (q.dayLow != null && q.dayHigh != null) ? fmtMoney(q.dayLow, sym) + ' – ' + fmtMoney(q.dayHigh, sym) : null) + kpiHtml('52-week range', (q.week52Low != null && q.week52High != null) ? fmtMoney(q.week52Low, sym) + ' – ' + fmtMoney(q.week52High, sym) : null) + kpiHtml('Volume', q.volume != null ? fmtCompact(q.volume, '') : null) + kpiHtml('Beta', q.beta != null ? fmtNum(q.beta, 2) : null) + '</div>' +
        '<p class="sfd-footer-note">Source: Yahoo Finance, delayed by about 15 minutes. Educational data only — not investment advice.</p></div>';
    }
    html += '<p class="sfd-source"><strong>Data notes:</strong> Prices and ratios are delayed by about 15 minutes unless stated; company fundamentals and charts update nightly; Screener.in filings are cached for 12 hours. Derived values are labelled. Educational information only — not investment advice. <a href="/finance/#markets/stock-fundamentals" data-reset style="color:var(--sfd-gold-ink)">Reset view</a></p>';
    body.innerHTML = html;
    renderChart();
    initAfterRender();
  }
  function kpiHtml(label, val, sub) {
    return '<div class="sfd-kpi"><span>' + esc(label) + '</span><b' + (val == null || val === '—' ? ' class="is-na">Not reported' : '>' + esc(val)) + (val == null || val === '—' ? '' : '') + '</b>' + (sub ? '<small style="display:block;font-size:10.5px;color:var(--sfd-faint);margin-top:1px">' + esc(sub) + '</small>' : '') + '</div>';
  }
  function renderRangesHtml() {
    var ov = ui.overview || {}, q = ov.quote || {}, ch = ov.chart || {}, sym = symOf(ov);
    var mode = ui.mode;
    var html = '<div class="sfd-toggle" role="group" aria-label="Metric view"><button type="button" data-mode="trader" aria-pressed="' + (mode === 'trader') + '">Trader</button><button type="button" data-mode="investor" aria-pressed="' + (mode === 'investor') + '">Investor</button></div>';
    function rangeBar(label, lo, hi, val, neutral) {
      if (!isNum(lo) || !isNum(hi) || !isNum(val) || hi < lo) return '<div class="sfd-range"><div class="sfd-range-head"><span>' + esc(label) + '</span><strong>Not reported</strong></div><div class="sfd-range-track is-neutral" role="img" aria-label="' + esc(label) + ' not available"></div></div>';
      var p = hi > lo ? Math.max(0, Math.min(100, ((val - lo) / (hi - lo)) * 100)) : 50;
      return '<div class="sfd-range"><div class="sfd-range-head"><span>' + esc(label) + '</span><strong>' + esc(fmtMoney(lo, sym)) + ' – ' + esc(fmtMoney(hi, sym)) + '</strong></div>' +
        '<div class="sfd-range-track' + (neutral ? ' is-neutral' : '') + '" role="img" aria-label="' + esc(label + ': low ' + fmtMoney(lo, sym) + ', high ' + fmtMoney(hi, sym) + ', current ' + fmtMoney(val, sym)) + '"><span class="sfd-range-mark" style="left:' + p.toFixed(1) + '%"></span></div>' +
        '<div class="sfd-range-ends"><span>' + esc(fmtMoney(lo, sym)) + '</span><span>' + esc(fmtMoney(hi, sym)) + '</span></div></div>';
    }
    html += rangeBar('Day range', q.dayLow, q.dayHigh, q.price, false) + rangeBar('52-week range', q.week52Low, q.week52High, q.price, false);
    var metrics = [];
    if (mode === 'trader') {
      var ctx = ov.marketContext || {};
      if (ctx.indiaVix && isNum(ctx.indiaVix.value)) metrics.push(['India VIX', fmtNum(ctx.indiaVix.value, 2), isNum(ctx.indiaVix.changePct) ? (ctx.indiaVix.changePct > 0 ? '+' : '') + fmtNum(ctx.indiaVix.changePct, 2) + '%' : 'Market context']);
      if (isNum(q.volume)) metrics.push(['Volume', fmtCompact(q.volume, ''), isNum(q.avgVolume) ? (q.avgVolume ? fmtNum(q.volume / q.avgVolume, 2) + '× 30-day avg' : null) : null]);
      if (isNum(q.fiftyDayAvg)) metrics.push(['50-day average', fmtMoney(q.fiftyDayAvg, sym), q.price != null ? ((q.price >= q.fiftyDayAvg ? '+' : '') + fmtNum(((q.price - q.fiftyDayAvg) / q.fiftyDayAvg) * 100, 2) + '% vs price') : null]);
      if (isNum(q.twoHundredDayAvg)) metrics.push(['200-day average', fmtMoney(q.twoHundredDayAvg, sym), q.price != null ? ((q.price >= q.twoHundredDayAvg ? '+' : '') + fmtNum(((q.price - q.twoHundredDayAvg) / q.twoHundredDayAvg) * 100, 2) + '% vs price') : null]);
      if (isNum(q.beta)) metrics.push(['Beta', fmtNum(q.beta, 2), 'Volatility vs market']);
      if (isNum(q.previousClose)) metrics.push(['Previous close', fmtMoney(q.previousClose, sym), 'Reference line on 1D chart']);
      var lb = ch.lastBar;
      if (lb && isNum(lb.h) && isNum(lb.l) && isNum(lb.c)) {
        var P = (lb.h + lb.l + lb.c) / 3, R1 = 2 * P - lb.l, S1 = 2 * P - lb.h;
        metrics.push(['Pivot (classic)', fmtMoney(P, sym), 'From last daily H/L/C']);
        metrics.push(['R1 / S1', fmtMoney(R1, sym) + ' / ' + fmtMoney(S1, sym), 'Derived pivot levels']);
      } else {
        metrics.push(['Pivot points', null, 'Last daily H/L/C not available']);
      }
    } else {
      var v = ov.valuation || {}, pr = ov.profitability || {}, h = ov.health || {}, d = ov.dividend || {};
      var scr = ov.screener || {};
      metrics.push(['P/E (TTM)', isNum(v.peTrailing) ? fmtNum(v.peTrailing, 2) : null, isNum(v.peForward) ? 'Forward ' + fmtNum(v.peForward, 2) : null]);
      metrics.push(['Price / Book', isNum(v.priceToBook) ? fmtNum(v.priceToBook, 2) : null, isNum(v.bookValue) ? 'Book value ' + fmtMoney(v.bookValue, sym) : null]);
      metrics.push(['ROE', isNum(pr.roe) ? fmtPct(pr.roe) : null, isNum(pr.roa) ? 'ROA ' + fmtPct(pr.roa) : null]);
      metrics.push(['ROCE', scr.available && isNum(scr.roce) ? fmtPctPts(scr.roce) : null, scr.available && isNum(scr.roce) ? 'From Screener.in filings' : (scr.available ? 'Not reported for this company' : 'Not in Yahoo feed')]);
      metrics.push(['Dividend yield', isNum(d.dividendYield) ? fmtPct(d.dividendYield) : null, isNum(d.payoutRatio) ? 'Payout ' + fmtPct(d.payoutRatio) : null]);
      metrics.push(['Debt / Equity', isNum(h.debtToEquity) ? fmtNum(h.debtToEquity / 100, 2) + '×' : null, isNum(h.currentRatio) ? 'Current ratio ' + fmtNum(h.currentRatio, 2) : null]);
      metrics.push(['EPS (TTM)', isNum(v.epsTrailing) ? fmtMoney(v.epsTrailing, sym) : null, isNum(v.epsForward) ? 'Forward ' + fmtMoney(v.epsForward, sym) : null]);
      metrics.push(['Net margin', isNum(pr.profitMargin) ? fmtPct(pr.profitMargin) : null, isNum(pr.operatingMargin) ? 'Operating ' + fmtPct(pr.operatingMargin) : null]);
    }
    html += '<dl class="sfd-metrics">' + metrics.map(function (x) {
      var val = x[1];
      return '<div class="sfd-metric"><dt>' + esc(x[0]) + '</dt><dd' + (val == null ? ' class="is-na">Not reported' : '>' + esc(val)) + '</dd>' + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</div>';
    }).join('') + '</dl>';
    return html;
  }

  /* ---------- price chart (real SVG from daily / intraday closes) ---------- */
  function chartSeries(ov, range) {
    var ch = (ov && ov.chart) || {};
    var arr = (ch.ranges && ch.ranges[range]) || [];
    return arr.filter(function (p) { return Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]); });
  }
  function timeLabel(t, range) {
    var d = new Date(t * 1000);
    try {
      if (range === '1D') return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
      if (range === '5D') return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
      if (range === '5Y' || range === 'MAX') return new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
      return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(d);
    } catch (e) { return d.toLocaleDateString('en-IN'); }
  }
  function fullTimeLabel(t, range) {
    var d = new Date(t * 1000);
    try {
      if (range === '1D') return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d) + ' IST';
      return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d);
    } catch (e) { return d.toLocaleDateString('en-IN'); }
  }
  function priceChartSvg(series, prevClose, range, sym, W, H) {
    if (!series || series.length < 2) return { svg: '<div class="sfd-chartempty">No price history is available for ' + esc(range) + ' on this symbol.</div>', geo: null };
    var padL = 6, padR = 62, padT = 14, padB = 24;
    var plotW = Math.max(60, W - padL - padR), plotH = Math.max(60, H - padT - padB);
    var rawLo = Infinity, rawHi = -Infinity;
    series.forEach(function (p) { if (p[1] < rawLo) rawLo = p[1]; if (p[1] > rawHi) rawHi = p[1]; });
    var usePrev = isNum(prevClose) && (range === '1D' || (prevClose >= rawLo && prevClose <= rawHi));
    var lo = Math.min(rawLo, usePrev ? prevClose : rawLo), hi = Math.max(rawHi, usePrev ? prevClose : rawHi);
    var pad = (hi - lo) * 0.07 || Math.abs(hi || 1) * 0.01 || 1; lo -= pad; hi += pad;
    var baseline = (range === '1D' && isNum(prevClose)) ? prevClose : series[0][1];
    var perf = baseline ? ((series[series.length - 1][1] - baseline) / baseline) * 100 : 0;
    var up = perf >= 0;
    var stroke = up ? '#0F6B4A' : '#D61F26';
    if (document.documentElement.getAttribute('data-theme') === 'dark') stroke = up ? '#4ECB9A' : '#FB7185';
    var n = series.length;
    var pts = series.map(function (p, i) { return { x: padL + (i / (n - 1)) * plotW, y: padT + (1 - (p[1] - lo) / (hi - lo)) * plotH, t: p[0], v: p[1] }; });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(2) + ' ' + p.y.toFixed(2); }).join(' ');
    var area = line + ' L' + (padL + plotW).toFixed(2) + ' ' + (padT + plotH).toFixed(2) + ' L' + padL.toFixed(2) + ' ' + (padT + plotH).toFixed(2) + ' Z';
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Price chart, ' + esc(range) + ', ' + (perf >= 0 ? 'up' : 'down') + ' ' + fmtNum(Math.abs(perf), 2) + ' percent">' +
      '<defs><linearGradient id="sfdAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style="stop-color:' + stroke + ';stop-opacity:.24"/><stop offset="100%" style="stop-color:' + stroke + ';stop-opacity:0"/></linearGradient></defs>';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (plotH * g) / 3, gv = hi - ((hi - lo) * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (padL + plotW).toFixed(1) + '" y2="' + gy.toFixed(1) + '" stroke="var(--sfd-hair-soft)" stroke-width="1"/>' +
        '<text x="' + (W - 2) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="var(--sfd-faint)">' + esc(fmtCompact(gv, sym)) + '</text>';
    }
    if (usePrev) {
      var py = padT + (1 - (prevClose - lo) / (hi - lo)) * plotH;
      svg += '<line x1="' + padL + '" y1="' + py.toFixed(1) + '" x2="' + (padL + plotW).toFixed(1) + '" y2="' + py.toFixed(1) + '" stroke="var(--sfd-muted)" stroke-width="1.3" stroke-dasharray="4 4" opacity=".7"/>';
    }
    svg += '<path d="' + area + '" fill="url(#sfdAreaGrad)"/>' +
      '<path d="' + line + '" fill="none" stroke="' + stroke + '" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + pts[n - 1].x.toFixed(2) + '" cy="' + pts[n - 1].y.toFixed(2) + '" r="8" fill="' + stroke + '" opacity=".14"/>' +
      '<circle cx="' + pts[n - 1].x.toFixed(2) + '" cy="' + pts[n - 1].y.toFixed(2) + '" r="4" fill="' + stroke + '" stroke="var(--sfd-card)" stroke-width="1.6"/>';
    for (var k = 0; k < 5; k++) {
      var idx = Math.round((n - 1) * (k / 4)), px = pts[idx].x;
      var anchor = k === 0 ? 'start' : k === 4 ? 'end' : 'middle';
      svg += '<text x="' + px.toFixed(1) + '" y="' + (H - 5) + '" text-anchor="' + anchor + '" font-size="10.5" fill="var(--sfd-faint)">' + esc(timeLabel(pts[idx].t, range)) + '</text>';
    }
    svg += '<line id="sfdGuide" x1="0" y1="' + padT + '" x2="0" y2="' + (padT + plotH) + '" stroke="var(--sfd-muted)" stroke-width="1" stroke-dasharray="3 3" opacity="0"/>' +
      '<circle id="sfdHover" cx="0" cy="0" r="5" fill="' + stroke + '" stroke="var(--sfd-card)" stroke-width="2" opacity="0"/>' +
      '</svg>';
    return { svg: svg, geo: { pts: pts, padL: padL, padT: padT, plotW: plotW, plotH: plotH, W: W, H: H, range: range, perf: perf, up: up, stroke: stroke, prevUsed: usePrev, prevClose: prevClose } };
  }
  function renderChart() {
    var el = document.getElementById('sfdChart'); if (!el || !ui.overview) return;
    var ov = ui.overview, range = ui.range, sym = symOf(ov);
    var series = chartSeries(ov, range);
    var prevClose = (ov.chart && ov.chart.prevClose != null) ? ov.chart.prevClose : (ov.quote && ov.quote.previousClose);
    var W = el.clientWidth || 640, H = el.clientHeight || 280;
    var r = priceChartSvg(series, prevClose, range, sym, W, H);
    el.innerHTML = r.svg + '<div class="sfd-tip" id="sfdTip" hidden></div>';
    ui.chartGeo = r.geo;
    var legend = document.getElementById('sfdLegend');
    if (legend) {
      if (r.geo) legend.innerHTML = '<span><i' + (r.geo.up ? '' : ' class="is-down"') + '></i>Price</span>' + (r.geo.prevUsed ? '<span><i class="is-dash"></i>Previous close ' + esc(fmtMoney(prevClose, sym)) + '</span>' : '');
      else legend.innerHTML = '';
    }
    var foot = document.getElementById('sfdChartFoot');
    if (foot) {
      if (r.geo) {
        var lo = Math.min.apply(null, series.map(function (p) { return p[1]; })), hi = Math.max.apply(null, series.map(function (p) { return p[1]; }));
        var ret = (r.geo.perf > 0 ? '+' : '') + fmtNum(r.geo.perf, 2) + '%';
        foot.innerHTML = '<span><strong>' + esc(range) + ' return ' + esc(ret) + '</strong> · range ' + esc(fmtMoney(lo, sym)) + ' – ' + esc(fmtMoney(hi, sym)) + ' · ' + series.length + ' points</span><span>' + (range === '1D' ? 'Intraday 5-minute closes, delayed' : 'Daily / weekly closes from Yahoo Finance') + '</span>';
      } else foot.innerHTML = '';
    }
    var svgEl = el.querySelector('svg');
    el.onpointermove = function (ev) {
      if (!ui.chartGeo || !ui.chartGeo.pts.length) return;
      var rect = el.getBoundingClientRect(); var x = ev.clientX - rect.left;
      var geo = ui.chartGeo, pts = geo.pts;
      var rel = (x - geo.padL) / geo.plotW;
      var i = Math.max(0, Math.min(pts.length - 1, Math.round(rel * (pts.length - 1))));
      var pt = pts[i];
      var guide = el.querySelector('#sfdGuide'), hov = el.querySelector('#sfdHover'), tip = el.querySelector('#sfdTip');
      if (guide) { guide.setAttribute('x1', pt.x); guide.setAttribute('x2', pt.x); guide.setAttribute('opacity', '.6'); }
      if (hov) { hov.setAttribute('cx', pt.x); hov.setAttribute('cy', pt.y); hov.setAttribute('opacity', '1'); }
      if (tip) {
        tip.hidden = false;
        tip.innerHTML = '<b>' + esc(fmtMoney(pt.v, sym)) + '</b><span>' + esc(fullTimeLabel(pt.t, geo.range)) + '</span>';
        var tw = tip.offsetWidth || 130;
        tip.style.left = Math.max(tw / 2 + 4, Math.min(geo.W - tw / 2 - 4, pt.x)) + 'px';
        tip.style.top = Math.max(44, pt.y - 8) + 'px';
      }
    };
    el.onpointerleave = function () {
      var guide = el.querySelector('#sfdGuide'), hov = el.querySelector('#sfdHover'), tip = el.querySelector('#sfdTip');
      if (guide) guide.setAttribute('opacity', '0'); if (hov) hov.setAttribute('opacity', '0'); if (tip) tip.hidden = true;
    };
  }

  /* ---------- diagrams ---------- */
  function screenerOn(st) { return !!(st && st.screener && st.screener.available); }
  function findRow(table, needles) {
    if (!table || !table.rows) return null;
    for (var n = 0; n < needles.length; n++) {
      for (var i = 0; i < table.rows.length; i++) {
        var lab = String(table.rows[i].label || '').toLowerCase();
        if (lab.indexOf(needles[n].toLowerCase()) > -1) return table.rows[i];
      }
    }
    return null;
  }
  function tailVals(row, n) {
    if (!row || !row.values) return [];
    var out = [];
    for (var i = Math.max(0, row.values.length - n); i < row.values.length; i++) out.push(row.values[i]);
    return out;
  }
  function incomeModel(ov, st, period) {
    var scr = st && st.screener;
    if (scr && scr.available) {
      var tbl = period === 'quarterly' ? scr.incomeQuarterly : scr.incomeAnnual;
      if (tbl && tbl.periods && tbl.periods.length) {
        var sales = findRow(tbl, ['Sales', 'Revenue']), op = findRow(tbl, ['Operating Profit']), net = findRow(tbl, ['Net Profit']), opm = findRow(tbl, ['OPM']);
        var n = Math.min(period === 'quarterly' ? 5 : 5, tbl.periods.length);
        var rows = [];
        for (var i = tbl.periods.length - n; i < tbl.periods.length; i++) {
          rows.push({ label: tbl.periods[i], revenue: sales ? sales.values[i] : null, operating: op ? op.values[i] : null, net: net ? net.values[i] : null, margin: opm ? opm.values[i] : (net && sales && sales.values[i] ? (net.values[i] / sales.values[i]) * 100 : null) });
        }
        return { rows: rows, unit: 'cr', sym: '₹', source: 'Screener.in (consolidated filings)', hasOperating: !!op, periodLabel: period };
      }
    }
    var earn = (st && st.income) || {};
    var arr = period === 'quarterly' ? earn.quarterly : earn.annual;
    if (!arr || !arr.length) arr = (ov.earnings && (period === 'quarterly' ? ov.earnings.quarterly : ov.earnings.annual)) || [];
    var rows2 = arr.slice(-5).map(function (x) {
      return { label: String(x.label || ''), revenue: isNum(x.revenue) ? x.revenue : null, operating: null, net: isNum(x.earnings) ? x.earnings : null, margin: isNum(x.margin) ? x.margin * 100 : (x.revenue && x.earnings ? (x.earnings / x.revenue) * 100 : null) };
    });
    return { rows: rows2, unit: 'abs', sym: symOf(ov), source: 'Yahoo Finance', hasOperating: false, periodLabel: period };
  }
  function axisFmt(v, unit, sym) { return unit === 'cr' ? fmtCr(v) : fmtCompact(v, sym); }
  function valFmt(v, unit, sym) { return unit === 'cr' ? (isNum(v) ? fmtNum(v, 2) + ' Cr' : 'Not reported') : fmtMoney(v, sym); }
  function revenueSvg(model) {
    var rows = model.rows || [];
    if (!rows.length) return '<div class="sfd-empty">Quarterly and annual revenue / profit history is not available for this company in the current feeds.</div>';
    var W = 560, H = 240, padL = 8, padR = 64, padT = 24, padB = 34;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var vals = [];
    rows.forEach(function (r) { ['revenue', 'operating', 'net'].forEach(function (k) { if (isNum(r[k])) vals.push(r[k]); }); });
    var hi = Math.max.apply(null, vals.concat([0])), lo = Math.min.apply(null, vals.concat([0]));
    if (!hi) hi = 1; if (lo > 0) lo = 0; hi = hi * 1.1;
    var y = function (v) { return padT + (1 - (v - lo) / (hi - lo)) * plotH; };
    var slot = plotW / rows.length, bw = Math.min(22, Math.max(7, slot / 4.4));
    var colors = { revenue: '#B7791F', operating: '#F59E0B', net: '#0F6B4A' };
    var keys = model.hasOperating ? ['revenue', 'operating', 'net'] : ['revenue', 'net'];
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Revenue and profit by ' + esc(model.periodLabel === 'quarterly' ? 'quarter' : 'year') + '">';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (plotH * g) / 3, gv = hi - ((hi - lo) * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--sfd-hair-soft)" stroke-width="1"/>' +
        '<text x="' + (W - 2) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" font-size="9.5" fill="var(--sfd-faint)">' + esc(axisFmt(gv, model.unit, model.sym)) + '</text>';
    }
    if (lo < 0) svg += '<line x1="' + padL + '" y1="' + y(0).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y(0).toFixed(1) + '" stroke="var(--sfd-muted)" stroke-width="1"/>';
    var zero = y(0);
    rows.forEach(function (r, i) {
      var cx = padL + slot * i + slot / 2;
      var totalBars = keys.length;
      var start = cx - (totalBars * bw + (totalBars - 1) * 3) / 2;
      keys.forEach(function (k, j) {
        if (!isNum(r[k])) return;
        var bx = start + j * (bw + 3);
        var top = r[k] >= 0 ? y(r[k]) : zero, bh = Math.abs(y(r[k]) - zero);
        svg += '<rect x="' + bx.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, bh).toFixed(1) + '" rx="2.5" fill="' + colors[k] + '" opacity="' + (k === 'operating' ? '.88' : '1') + '"><title>' + esc(rows[i].label + ' ' + k + ': ' + valFmt(r[k], model.unit, model.sym)) + '</title></rect>';
      });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10" fill="var(--sfd-faint)">' + esc(String(r.label).replace(/^([A-Za-z]{3}) (\d{4})$/, '$1 $2')) + '</text>';
      if (isNum(r.margin)) svg += '<text x="' + cx.toFixed(1) + '" y="' + (padT - 3) + '" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--sfd-muted)">' + esc(fmtNum(r.margin, 1) + '%') + '</text>';
    });
    svg += '</svg>';
    return svg;
  }
  function cashModel(ov, st) {
    var scr = st && st.screener;
    if (scr && scr.available && scr.cashFlow && scr.cashFlow.periods && scr.cashFlow.periods.length) {
      var cf = scr.cashFlow, p = cf.periods.length - 1;
      var ocf = findRow(cf, ['Cash from Operating Activity']), inv = findRow(cf, ['Cash from Investing Activity']), fin = findRow(cf, ['Cash from Financing Activity']), net = findRow(cf, ['Net Cash Flow']);
      var g = function (row) { return row && isNum(row.values[p]) ? row.values[p] : null; };
      return { period: cf.periods[p], items: [
        { label: 'Operating', value: g(ocf), kind: 'total' }, { label: 'Investing', value: g(inv), kind: 'delta' },
        { label: 'Financing', value: g(fin), kind: 'delta' }, { label: 'Net cash', value: g(net), kind: 'total' }
      ], unit: 'cr', sym: '₹', source: 'Screener.in cash flow statement', note: 'Values in ₹ crore for ' + cf.periods[p] + '. Investing usually includes capital expenditure; financing covers borrowings, equity and payouts.' };
    }
    var h = (st && st.cashFlow) || {};
    var ocf2 = h.operatingCashflow, fcf = h.freeCashflow, capex = h.capexDerived, sym = symOf(ov);
    if (!isNum(ocf2) && !isNum(fcf)) return null;
    var items = [];
    if (isNum(ocf2)) items.push({ label: 'Operating cash flow', value: ocf2, kind: 'total' });
    if (isNum(capex)) items.push({ label: 'CapEx (derived)', value: -capex, kind: 'delta' });
    if (isNum(fcf)) items.push({ label: 'Free cash flow', value: fcf, kind: 'total' });
    return { period: 'TTM', items: items, unit: 'abs', sym: sym, source: 'Yahoo Finance (trailing)', note: 'CapEx is derived as operating cash flow minus free cash flow; it is not a reported line item in this feed.' };
  }
  function waterfallSvg(model) {
    var items = (model.items || []).filter(function (x) { return isNum(x.value); });
    if (!items.length) return '';
    var steps = [], cum = 0, lo = 0, hi = 0;
    items.forEach(function (it) {
      var from, to;
      if (it.kind === 'total') { from = 0; to = it.value; cum = it.value; }
      else { from = cum; to = cum + it.value; cum = to; }
      lo = Math.min(lo, from, to); hi = Math.max(hi, from, to);
      steps.push({ label: it.label, value: it.value, from: from, to: to, kind: it.kind });
    });
    if (hi === lo) hi = lo + 1;
    var pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    var W = 560, H = 240, padL = 58, padR = 12, padT = 20, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
    var y = function (v) { return padT + (1 - (v - lo) / (hi - lo)) * plotH; };
    var slot = plotW / steps.length, bw = Math.min(56, slot * 0.5);
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cash flow waterfall for ' + esc(model.period) + '">';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (plotH * g) / 3, gv = hi - ((hi - lo) * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--sfd-hair-soft)" stroke-width="1"/><text x="' + (padL - 6) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" font-size="9.5" fill="var(--sfd-faint)">' + esc(axisFmt(gv, model.unit, model.sym)) + '</text>';
    }
    svg += '<line x1="' + padL + '" y1="' + y(0).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y(0).toFixed(1) + '" stroke="var(--sfd-muted)" stroke-width="1"/>';
    steps.forEach(function (s, i) {
      var cx = padL + slot * i + slot / 2;
      var top = y(Math.max(s.from, s.to)), bh = Math.abs(y(s.from) - y(s.to));
      var positive = s.value >= 0;
      var col = s.kind === 'total' ? (positive ? '#0F6B4A' : '#D61F26') : (positive ? '#B7791F' : '#D61F26');
      if (s.kind === 'delta') col = positive ? '#0F6B4A' : '#B7791F';
      svg += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(2, bh).toFixed(1) + '" rx="4" fill="' + col + '" opacity="' + (s.kind === 'total' ? '1' : '.9') + '"><title>' + esc(s.label + ': ' + valFmt(s.value, model.unit, model.sym)) + '</title></rect>';
      if (i < steps.length - 1) svg += '<line x1="' + (cx + bw / 2).toFixed(1) + '" y1="' + y(s.to).toFixed(1) + '" x2="' + (padL + slot * (i + 1) + slot / 2 - bw / 2).toFixed(1) + '" y2="' + y(s.to).toFixed(1) + '" stroke="var(--sfd-faint)" stroke-width="1" stroke-dasharray="3 3"/>';
      var short = model.unit === 'cr' ? fmtCr(Math.abs(s.value)) : fmtCompact(s.value, model.sym);
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" font-size="9.5" fill="var(--sfd-faint)">' + esc(s.label.length > 14 ? s.label.slice(0, 13) + '…' : s.label) + '</text>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (top - 5).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--sfd-muted)">' + esc((s.kind === 'delta' && s.value > 0 ? '+' : '') + short) + '</text>';
    });
    svg += '</svg>';
    return svg;
  }
  function balanceModel(ov, st) {
    var scr = st && st.screener;
    if (scr && scr.available && scr.balanceSheet && scr.balanceSheet.periods && scr.balanceSheet.periods.length) {
      var bs = scr.balanceSheet, p = bs.periods.length - 1;
      var val = function (names) { var r = findRow(bs, names); return r && isNum(r.values[p]) ? r.values[p] : null; };
      var eqCap = val(['Equity Capital']), res = val(['Reserves']), bor = val(['Borrowings']), oth = val(['Other Liabilities']);
      var fa = val(['Fixed Assets']), cwip = val(['CWIP']), inv = val(['Investments']), oa = val(['Other Assets']);
      var equity = (isNum(eqCap) || isNum(res)) ? (eqCap || 0) + (res || 0) : null;
      var fixed = (isNum(fa) || isNum(cwip)) ? (fa || 0) + (cwip || 0) : null;
      return { period: bs.periods[p], unit: 'cr', sym: '₹', source: 'Screener.in balance sheet', rows: [
        { label: 'Liabilities & equity', total: (equity || 0) + (bor || 0) + (oth || 0), segments: [{ label: 'Equity & reserves', value: equity, color: '#0F6B4A' }, { label: 'Borrowings', value: bor, color: '#B7791F' }, { label: 'Other liabilities', value: oth, color: '#9CA3AF' }] },
        { label: 'Assets', total: (fixed || 0) + (inv || 0) + (oa || 0), segments: [{ label: 'Fixed assets & CWIP', value: fixed, color: '#B7791F' }, { label: 'Investments', value: inv, color: '#F59E0B' }, { label: 'Other assets', value: oa, color: '#0F6B4A' }] }
      ] };
    }
    var h = (st && st.balance) || {}, sym = symOf(ov);
    if (!isNum(h.totalCash) && !isNum(h.totalDebt)) return null;
    var rows = [];
    if (isNum(h.totalDebt) || isNum(h.totalCash)) rows.push({ label: 'Debt vs cash', total: Math.max(h.totalDebt || 0, h.totalCash || 0), segments: [{ label: 'Total debt', value: h.totalDebt, color: '#B7791F' }, { label: 'Cash & equivalents', value: h.totalCash, color: '#0F6B4A' }] });
    return { period: 'Latest reported', unit: 'abs', sym: sym, source: 'Yahoo Finance', rows: rows, kpis: [['Total debt', h.totalDebt], ['Cash', h.totalCash], ['Net debt (derived)', h.netDebt], ['Debt / Equity', h.debtToEquity != null ? ({ v: fmtNum(h.debtToEquity / 100, 2) + '×' }) : null], ['Current ratio', h.currentRatio], ['Quick ratio', h.quickRatio]] };
  }
  function stackSvg(model) {
    if (!model || !model.rows || !model.rows.length) return '';
    var W = 560, rowH = 46, gap = 26, padT = 8, H = padT + model.rows.length * (rowH + gap) + 8;
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Balance sheet composition">';
    model.rows.forEach(function (r, ri) {
      var total = r.segments.reduce(function (a, s) { return a + (isNum(s.value) && s.value > 0 ? s.value : 0); }, 0);
      var yTop = padT + ri * (rowH + gap);
      svg += '<text x="0" y="' + (yTop + 12) + '" font-size="11" font-weight="600" fill="var(--sfd-muted)">' + esc(r.label) + ' · ' + esc(axisFmt(total, model.unit, model.sym)) + '</text>';
      var x = 0, bw = W;
      r.segments.forEach(function (s) {
        if (!isNum(s.value) || s.value <= 0 || !total) return;
        var w = (s.value / total) * bw;
        svg += '<rect x="' + x.toFixed(1) + '" y="' + (yTop + 20) + '" width="' + Math.max(1, w).toFixed(1) + '" height="26" rx="4" fill="' + s.color + '"><title>' + esc(s.label + ': ' + valFmt(s.value, model.unit, model.sym) + ' (' + fmtNum(s.value / total * 100, 1) + '%)') + '</title></rect>';
        if (w > 58) svg += '<text x="' + (x + 7).toFixed(1) + '" y="' + (yTop + 37) + '" font-size="10" font-weight="600" fill="' + (s.color === '#F59E0B' || s.color === '#9CA3AF' || s.color === '#B7791F' ? '#0F1115' : '#FFFFFF') + '">' + esc(fmtNum(s.value / total * 100, 1) + '%') + '</text>';
        x += w;
      });
    });
    svg += '</svg>';
    return svg;
  }
  function ownershipModel(ov, st) {
    var scr = st && st.screener;
    if (scr && scr.available && scr.shareholding && scr.shareholding.periods && scr.shareholding.periods.length) {
      var sh = scr.shareholding, p = sh.periods.length - 1;
      var palette = { Promoters: '#B7791F', FIIs: '#0F6B4A', DIIs: '#F59E0B', Government: '#9CA3AF', Public: '#1D4ED8', Others: '#64748B' };
      var segs = [], qoq = scr.shareholdingQoQ || {};
      (sh.rows || []).forEach(function (r) {
        if (/shareholder/i.test(r.label) || !isNum(r.values[p])) return;
        var key = Object.keys(palette).filter(function (k) { return r.label.toLowerCase().indexOf(k.toLowerCase()) === 0; })[0];
        segs.push({ label: r.label, value: r.values[p], color: key ? palette[key] : '#64748B', qoq: isNum(qoq[r.label]) ? qoq[r.label] : null });
      });
      if (segs.length) return { source: 'Screener.in shareholding pattern', period: sh.periods[p], segments: segs, unit: 'pct' };
    }
    var o = ov.ownership || {};
    var segs2 = [];
    if (isNum(o.insidersPct)) segs2.push({ label: 'Promoter / insiders', value: o.insidersPct * 100, color: '#B7791F', qoq: null });
    if (isNum(o.institutionsPct)) segs2.push({ label: 'Institutional', value: o.institutionsPct * 100, color: '#0F6B4A', qoq: null });
    if (isNum(o.publicDerivedPct)) segs2.push({ label: 'Other / public (derived)', value: o.publicDerivedPct * 100, color: '#9CA3AF', qoq: null });
    if (segs2.length) return { source: 'Yahoo Finance (top-level holders only)', period: 'Latest reported', segments: segs2, unit: 'pct' };
    return null;
  }
  function ownershipSvg(model) {
    if (!model || !model.segments || !model.segments.length) return '';
    var total = model.segments.reduce(function (a, s) { return a + Math.max(0, s.value || 0); }, 0) || 1;
    var W = 560, H = 76, x = 0;
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Shareholding pattern for ' + esc(model.period) + '">';
    model.segments.forEach(function (s) {
      var v = Math.max(0, s.value || 0), w = (v / total) * W;
      if (w <= 0) return;
      svg += '<rect x="' + x.toFixed(1) + '" y="10" width="' + Math.max(1, w).toFixed(1) + '" height="48" rx="7" fill="' + s.color + '"><title>' + esc(s.label + ': ' + fmtNum(v, 2) + '%') + '</title></rect>';
      if (w > 58) svg += '<text x="' + (x + 9).toFixed(1) + '" y="39" font-size="12" font-weight="700" fill="' + (s.color === '#F59E0B' || s.color === '#9CA3AF' || s.color === '#64748B' || s.color === '#B7791F' ? '#0F1115' : '#FFFFFF') + '">' + esc(fmtNum(v, 1) + '%') + '</text>';
      x += w;
    });
    svg += '</svg>';
    return svg;
  }
  function peerSvg(points, xLabel, yLabel) {
    var pts = points.filter(function (p) { return isNum(p.x) && isNum(p.y) && p.x > 0; });
    if (pts.length < 2) return '';
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var xlo = Math.min.apply(null, xs), xhi = Math.max.apply(null, xs), ylo = Math.min.apply(null, ys), yhi = Math.max.apply(null, ys);
    var xp = (xhi - xlo) * 0.16 || 1, yp = (yhi - ylo) * 0.18 || 1;
    xlo -= xp; xhi += xp; ylo -= yp; yhi += yp;
    var W = 520, H = 286, padL = 38, padR = 14, padT = 14, padB = 34, plotW = W - padL - padR, plotH = H - padT - padB;
    var X = function (v) { return padL + ((v - xlo) / (xhi - xlo)) * plotW; };
    var Y = function (v) { return padT + (1 - (v - ylo) / (yhi - ylo)) * plotH; };
    var peersOnly = pts.filter(function (p) { return !p.self; });
    var med = function (arr) { if (!arr.length) return null; var s = arr.slice().sort(function (a, b) { return a - b; }); var m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    var mx = med(peersOnly.map(function (p) { return p.x; })), my = med(peersOnly.map(function (p) { return p.y; }));
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(xLabel + ' versus ' + yLabel + ' scatter plot') + '">';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (plotH * g) / 3, gv = yhi - ((yhi - ylo) * g) / 3;
      var gx = padL + (plotW * g) / 3, gxval = xlo + ((xhi - xlo) * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--sfd-hair-soft)" stroke-width="1"/><text x="' + (padL - 5) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" font-size="9.5" fill="var(--sfd-faint)">' + esc(fmtNum(gv, 1)) + '</text>' +
        '<text x="' + gx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="9.5" fill="var(--sfd-faint)">' + esc(fmtNum(gxval, 1)) + '</text>';
    }
    if (isNum(mx)) svg += '<line x1="' + X(mx).toFixed(1) + '" y1="' + padT + '" x2="' + X(mx).toFixed(1) + '" y2="' + (padT + plotH) + '" stroke="var(--sfd-gold)" stroke-width="1.2" stroke-dasharray="4 4" opacity=".75"/>';
    if (isNum(my)) svg += '<line x1="' + padL + '" y1="' + Y(my).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + Y(my).toFixed(1) + '" stroke="var(--sfd-gold)" stroke-width="1.2" stroke-dasharray="4 4" opacity=".75"/>';
    svg += '<text x="' + (W - padR) + '" y="' + (H - 1) + '" text-anchor="end" font-size="9.5" fill="var(--sfd-faint)">' + esc(xLabel) + '</text><text x="4" y="10" font-size="9.5" fill="var(--sfd-faint)">' + esc(yLabel) + '</text>';
    var placedLabels = [];
    function overlaps(x, y, w, h) {
      for (var q = 0; q < placedLabels.length; q++) {
        var b = placedLabels[q];
        if (x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) return true;
      }
      return false;
    }
    function tryLabel(text, cx, cy, self) {
      var w = text.length * (self ? 6.2 : 5.4) + 4, h = self ? 12 : 10;
      var cand = [[cx + (self ? 10 : 6), cy + (self ? -9 : 3), 'start'], [cx + 6, cy - 7, 'start'], [cx - 6 - w, cy + 3, 'end'], [cx + 6, cy + 14, 'start']];
      for (var k = 0; k < cand.length; k++) {
        var lx = cand[k][0], ly = cand[k][1];
        if (lx < 2 || lx + w > W - 2 || ly < 10 || ly > H - 4) continue;
        var bx = cand[k][2] === 'end' ? lx : lx, by = ly - h + 2;
        if (!self && overlaps(bx, by, w, h)) continue;
        placedLabels.push({ x: bx, y: by, w: w, h: h });
        return '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + cand[k][2] + '" font-size="' + (self ? 10 : 9) + '"' + (self ? ' font-weight="700" fill="var(--sfd-ink)"' : ' fill="var(--sfd-faint)"') + '>' + esc(text) + '</text>';
      }
      return '';
    }
    pts.forEach(function (p) {
      var cx = X(p.x), cy = Y(p.y);
      if (p.self) {
        svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="12" fill="var(--sfd-amber-soft)"/><circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="6" fill="#F59E0B" stroke="#0F1115" stroke-width="1.5"><title>' + esc(p.ticker + ' (this company): ' + xLabel + ' ' + fmtNum(p.x, 2) + ', ' + yLabel + ' ' + fmtNum(p.y, 2)) + '</title></circle>';
      } else {
        svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4.2" fill="var(--sfd-gold)" opacity=".72" stroke="var(--sfd-card)" stroke-width="1"><title>' + esc(p.ticker + ': ' + xLabel + ' ' + fmtNum(p.x, 2) + ', ' + yLabel + ' ' + fmtNum(p.y, 2)) + '</title></circle>';
      }
    });
    // draw self label first so it always wins a spot, then peer labels with collision avoidance
    var ordered = pts.slice().sort(function (a, b) { return (b.self ? 1 : 0) - (a.self ? 1 : 0); });
    ordered.forEach(function (p) {
      var part = tryLabel(p.ticker, X(p.x), Y(p.y), !!p.self);
      if (part) svg += part;
    });
    svg += '</svg>';
    return svg;
  }
  function legendsHtml(items) {
    return '<div class="sfd-legendrow">' + items.map(function (x) { return '<span><i style="background:' + x.color + '"></i>' + esc(x.label) + '</span>'; }).join('') + '</div>';
  }
  function renderDiagramsHtml(ov, st) {
    var sym = symOf(ov);
    var html = '<div class="sfd-grid">';
    // 1. Revenue & profit bridge
    var im = incomeModel(ov, st, ui.earnPeriod);
    html += '<section class="sfd-card sfd-diagram" aria-labelledby="sfdRevTitle"><div class="sfd-card-head"><div><h3 class="sfd-card-title" id="sfdRevTitle">Revenue &amp; profit bridge</h3><p class="sfd-card-note">' + (im.source === 'Yahoo Finance' ? 'Revenue and net income as reported to Yahoo Finance; operating profit is not in this feed.' : 'Sales, operating profit and net profit from consolidated filings; top labels show operating margin.') + '</p></div>' +
      '<div class="sfd-seg" role="group" aria-label="Income period"><button type="button" data-earn-period="quarterly" aria-pressed="' + (ui.earnPeriod === 'quarterly') + '">Quarterly</button><button type="button" data-earn-period="annual" aria-pressed="' + (ui.earnPeriod === 'annual') + '">Annual</button></div></div>' +
      '<div id="sfdRevChart" class="sfd-dchart">' + revenueSvg(im) + '</div>' +
      legendsHtml(im.hasOperating ? [{ label: 'Revenue', color: '#B7791F' }, { label: 'Operating profit', color: '#F59E0B' }, { label: 'Net profit', color: '#0F6B4A' }] : [{ label: 'Revenue', color: '#B7791F' }, { label: 'Net profit', color: '#0F6B4A' }]) +
      '<div class="sfd-footer-note">Source: ' + esc(im.source) + '. ' + (im.unit === 'cr' ? 'Values in ₹ crore. ' : '') + '</div></section>';
    // 2. Cash flow & capital allocation
    var cm = cashModel(ov, st);
    html += '<section class="sfd-card sfd-diagram" aria-labelledby="sfdCashTitle"><div class="sfd-card-head"><div><h3 class="sfd-card-title" id="sfdCashTitle">Cash flow &amp; capital allocation</h3><p class="sfd-card-note">' + (cm ? esc(cm.note) : 'Operating cash flow, CapEx and free cash flow are not available for this symbol.') + '</p></div></div>' +
      (cm ? '<div class="sfd-dchart">' + waterfallSvg(cm) + '</div><div class="sfd-kpis">' + kpiHtml('Operating cash flow (TTM)', st && st.cashFlow && st.cashFlow.operatingCashflow != null ? fmtCompact(st.cashFlow.operatingCashflow, sym) : null) + kpiHtml('Free cash flow (TTM)', st && st.cashFlow && st.cashFlow.freeCashflow != null ? fmtCompact(st.cashFlow.freeCashflow, sym) : null) + kpiHtml('Dividend payout (TTM)', ov.dividend && isNum(ov.dividend.payoutRatio) ? fmtPct(ov.dividend.payoutRatio) : null) + '</div><div class="sfd-footer-note">Source: ' + esc(cm.source) + ' · period ' + esc(cm.period) + (cm.unit === 'cr' ? ' · chart in ₹ crore' : '') + '. KPI strip is trailing-twelve-month from Yahoo Finance. Buyback data is not reported in this feed.</div>' : '<div class="sfd-empty">Cash flow history is not available from the current feeds.</div>') + '</section>';
    // 3. Balance sheet & liquidity
    var bm = balanceModel(ov, st);
    var h = (st && st.balance) || {};
    html += '<section class="sfd-card sfd-diagram" aria-labelledby="sfdBalTitle"><div class="sfd-card-head"><div><h3 class="sfd-card-title" id="sfdBalTitle">Balance sheet &amp; liquidity</h3><p class="sfd-card-note">' + (bm && bm.unit === 'cr' ? 'Composition of liabilities &amp; equity and assets from consolidated filings; KPI strip carries debt, cash and liquidity ratios.' : 'Debt, cash and liquidity ratios from Yahoo Finance. Full balance-sheet line items are not in this feed.') + '</p></div></div>' +
      (bm ? '<div class="sfd-dchart">' + stackSvg(bm) + '</div>' + (bm.rows || []).map(function (r, ri) { return '<div class="sfd-legendrow"><strong>' + esc(ri === 0 ? 'Liabilities & equity:' : 'Assets:') + '</strong>' + r.segments.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.label) + '</span>'; }).join('') + '</div>'; }).join('') : '') +
      '<div class="sfd-kpis">' +
      kpiHtml('Total debt', isNum(h.totalDebt) ? fmtCompact(h.totalDebt, sym) : null) +
      kpiHtml('Cash & equivalents', isNum(h.totalCash) ? fmtCompact(h.totalCash, sym) : null) +
      kpiHtml('Net debt (derived)', isNum(h.netDebt) ? fmtCompact(h.netDebt, sym) : null) +
      kpiHtml('Debt / Equity', isNum(h.debtToEquity) ? fmtNum(h.debtToEquity / 100, 2) + '×' : null) +
      kpiHtml('Current ratio', isNum(h.currentRatio) ? fmtNum(h.currentRatio, 2) : null) +
      kpiHtml('Quick ratio', isNum(h.quickRatio) ? fmtNum(h.quickRatio, 2) : null) + '</div>' +
      '<div class="sfd-footer-note">Source: ' + esc(bm ? bm.source : 'Yahoo Finance') + (bm && bm.unit === 'cr' ? ' · period ' + esc(bm.period) + ' · values in ₹ crore' : '') + '. Net debt is derived as total debt minus total cash.</div></section>';
    // 4. Shareholding & ownership
    var om = ownershipModel(ov, st);
    html += '<section class="sfd-card sfd-diagram" aria-labelledby="sfdOwnTitle"><div class="sfd-card-head"><div><h3 class="sfd-card-title" id="sfdOwnTitle">Shareholding &amp; ownership</h3><p class="sfd-card-note">' + (om ? (om.source.indexOf('Screener') === 0 ? 'Promoters, FIIs, DIIs, government and public stakes with quarter-over-quarter change (' + esc(om.period) + ').' : 'Promoter/insider, institutional and derived public remainder from Yahoo Finance. FII/DII split and QoQ change need the filings feed, which is unavailable for this symbol.') : 'Shareholding data is not available for this symbol.') + '</p></div></div>' +
      (om ? '<div class="sfd-ownwrap"><div class="sfd-dchart">' + ownershipSvg(om) + '</div><div class="sfd-ownleg">' + om.segments.map(function (s) {
        return '<div class="sfd-ownrow"><span class="lbl"><i class="dot" style="background:' + s.color + '"></i>' + esc(s.label.replace(/\s+$/, '')) + '</span><span class="val"><b>' + esc(fmtNum(s.value, 2) + '%') + '</b>' + (s.qoq != null && Math.abs(s.qoq) >= 0.005 ? '<span class="qoq ' + (s.qoq > 0 ? 'sfd-pos' : 'sfd-neg') + '">' + (s.qoq > 0 ? '▲ +' : '▼ ') + esc(fmtNum(s.qoq, 2)) + ' pp QoQ</span>' : '') + '</span></div>';
      }).join('') + '</div></div>' : '<div class="sfd-empty">Ownership breakdown is not available from the current feeds.</div>') +
      '<div class="sfd-footer-note">Source: ' + esc(om ? om.source : '—') + (om && om.period ? ' · ' + esc(om.period) : '') + '. "Other / public" is a derived remainder when shown from the Yahoo fallback.</div></section>';
    // 5. Peer valuation (span 2)
    var peers = Array.isArray(ov.peers) ? ov.peers : [];
    var selfRow = { symbol: ov.meta.symbol, ticker: ov.meta.ticker, name: ov.meta.name, price: ov.quote.price, changePct: ov.quote.changePct, marketCap: ov.valuation.marketCap, pe: ov.valuation.peTrailing, roe: ov.profitability.roe, evEbitda: ov.valuation.evToEbitda, priceToBook: ov.valuation.priceToBook, self: true };
    var all = [selfRow].concat(peers);
    var withEv = all.filter(function (p) { return isNum(p.pe) && isNum(p.evEbitda) && p.pe > 0; });
    var useEv = withEv.length >= 2;
    var points = all.map(function (p) { return { symbol: p.symbol, ticker: p.ticker, x: p.pe, y: useEv ? p.evEbitda : (isNum(p.roe) ? p.roe * 100 : null), self: !!p.self }; });
    var yLabel = useEv ? 'EV / EBITDA (×)' : 'ROE (%)';
    var sc = peerSvg(points, 'P / E (TTM ×)', yLabel);
    html += '<section class="sfd-card sfd-diagram sfd-span2" id="sfdPeerCard" aria-labelledby="sfdPeerTitle"' + (ui.comparePeers ? '' : ' hidden') + '><div class="sfd-card-head"><div><h3 class="sfd-card-title" id="sfdPeerTitle">Peer valuation comparison</h3><p class="sfd-card-note">' + (peers.length ? 'Same-industry / sector companies from the Nifty 500 universe, ranked by market cap. ' + (useEv ? 'Plot: P/E against EV/EBITDA; dashed lines mark the peer median.' : 'Plot: P/E against ROE; dashed lines mark the peer median.') : 'No same-sector peers found in the Nifty 500 universe for this symbol.') + '</p></div></div>' +
      (peers.length ? '<div class="sfd-scatterwrap"><div class="sfd-dchart">' + (sc || '<div class="sfd-empty">Not enough peer data to plot a comparison for this company.</div>') + '</div>' +
        '<div class="sfd-tablewrap" style="margin:0"><table class="sfd-minitable"><thead><tr><th>Company</th><th>P/E</th><th>ROE</th><th>Mkt cap</th></tr></thead><tbody>' +
        all.slice(0, 7).map(function (p) {
          return '<tr class="' + (p.self ? 'is-self' : '') + '"><td>' + (p.self ? esc(p.ticker) + ' (this)' : '<button type="button" data-peer-symbol="' + esc(p.symbol) + '">' + esc(p.ticker) + '</button>') + '</td><td>' + (isNum(p.pe) ? fmtNum(p.pe, 1) : '—') + '</td><td>' + (isNum(p.roe) ? fmtPct(p.roe, 1) : '—') + '</td><td title="' + (isNum(p.marketCap) ? esc(fmtMoney(p.marketCap, sym, 0)) : '') + '">' + (isNum(p.marketCap) ? esc(fmtCompact(p.marketCap, sym)) : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<div class="sfd-peerlist" aria-label="Peers">' + all.map(function (p) {
          return p.self ? '<span class="sfd-peerchip is-self">' + esc(p.ticker) + ' <span>this company</span></span>' : '<button type="button" class="sfd-peerchip" data-peer-symbol="' + esc(p.symbol) + '">' + esc(p.ticker) + ' <span>' + (isNum(p.pe) ? 'P/E ' + fmtNum(p.pe, 1) : esc(p.name)) + '</span></button>';
        }).join('') + '</div>' : '<div class="sfd-empty">Peer set is unavailable for this company right now.</div>') +
      '<div class="sfd-footer-note">Source: Yahoo Finance snapshot (daily). Peer median excludes this company. Click a peer to switch the dashboard.</div></section>';
    html += '</div>';
    return html;
  }

  /* ---------- statements tabs ---------- */
  function formatScreenerCell(label, v) {
    if (v == null || !isFinite(v)) return '—';
    var lbl = String(label || '');
    if (/%|OPM|Payout/i.test(lbl)) return fmtNum(v, 2) + '%';
    if (/EPS|Book Value|Dividend/i.test(lbl) && !/Payout/i.test(lbl)) return '₹' + fmtNum(v, 2);
    return fmtNum(v, Math.abs(v) >= 100 ? 0 : 2);
  }
  function tableHtml(title, periods, rows, opts) {
    opts = opts || {};
    var html = '<div class="sfd-stmt-head"><h4>' + esc(title) + '</h4><span>' + esc(opts.note || '') + '</span></div><div class="sfd-tablewrap"><table class="sfd-table"><thead><tr><th scope="col">' + esc(opts.firstCol || 'Item') + '</th>' + periods.map(function (p) { return '<th scope="col">' + esc(p) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr><td>' + esc(r.label) + '</td>' + r.values.map(function (v, i) { return '<td>' + esc(opts.fmt ? opts.fmt(r.label, v, i) : (isNum(v) ? fmtNum(v, 2) : '—')) + '</td>'; }).join('') + '</tr>';
    });
    return html + '</tbody></table></div>';
  }
  function csvTable(name, periods, rows) {
    return { name: name, rows: [['Item'].concat(periods)].concat(rows.map(function (r) { return [r.label].concat(r.values.map(function (v) { return v == null ? '' : v; })); })) };
  }
  function ratioValue(rows, label, val) { rows.push({ label: label, value: val }); }
  function renderRatiosHtml(ov, st) {
    var v = ov.valuation || {}, p = ov.profitability || {}, h = ov.health || {}, d = ov.dividend || {}, scr = ov.screener || {}, sym = symOf(ov);
    var rowsCsv = [];
    function row(label, val, note) { rowsCsv.push([label, val == null ? 'Not reported' : String(val).replace(/\s+/g, ' '), note]); return '<div class="sfd-rrow"><span class="sfd-rlabel">' + esc(label) + '</span><span class="sfd-rval">' + esc(val == null ? 'Not reported' : val) + '</span><span class="sfd-rnote">' + esc(note) + '</span></div>'; }
    function money(vv) { return isNum(vv) ? fmtCompact(vv, sym) : null; }
    var g1 = '<div class="sfd-rgroup"><h4>Valuation</h4>' +
      row('P/E (trailing)', isNum(v.peTrailing) ? fmtNum(v.peTrailing, 2) + '×' : null, 'Share price divided by trailing twelve-month earnings per share. A higher number means investors are paying more for each rupee of current profit.') +
      row('Forward P/E', isNum(v.peForward) ? fmtNum(v.peForward, 2) + '×' : null, 'Share price divided by the next-year EPS analysts expect. Uses analyst estimates, not reported earnings.') +
      row('Price / Book', isNum(v.priceToBook) ? fmtNum(v.priceToBook, 2) + '×' : null, 'Share price divided by book value per share (net assets). Useful for banks and asset-heavy businesses.') +
      row('PEG ratio', isNum(v.pegRatio) ? fmtNum(v.pegRatio, 2) : null, 'P/E divided by expected earnings growth. A rough check of whether growth is already priced in; compare within the same sector only.') +
      row('EV / EBITDA', isNum(v.evToEbitda) ? fmtNum(v.evToEbitda, 2) + '×' : null, 'Enterprise value (market cap plus net debt) divided by operating EBITDA. Compares companies with different debt levels.') +
      row('EV / Revenue', isNum(v.evToRevenue) ? fmtNum(v.evToRevenue, 2) + '×' : null, 'Enterprise value divided by revenue; often used for early-stage or low-margin companies.') +
      row('EPS (TTM)', isNum(v.epsTrailing) ? fmtMoney(v.epsTrailing, sym) : null, 'Profit attributable to shareholders over the last twelve months, per share.') +
      row('Book value / share', isNum(v.bookValue) ? fmtMoney(v.bookValue, sym) : null, 'Net assets (equity) per share from the latest reported balance sheet.') + '</div>';
    var g2 = '<div class="sfd-rgroup"><h4>Profitability &amp; growth</h4>' +
      row('Return on equity (ROE)', isNum(p.roe) ? fmtPct(p.roe) : null, 'Net profit as a percentage of shareholders\u2019 equity. Shows how efficiently the company turns owners\u2019 capital into profit.') +
      row('Return on assets (ROA)', isNum(p.roa) ? fmtPct(p.roa) : null, 'Net profit as a percentage of total assets. Useful for comparing lenders and capital-intensive businesses.') +
      row('ROCE', scr.available && isNum(scr.roce) ? fmtPctPts(scr.roce) : null, scr.available && isNum(scr.roce) ? 'Return on capital employed from Screener.in filings: operating profit relative to the capital (equity plus debt) used in the business.' : (scr.available ? 'Return on capital employed is not reported for this company in the available filings (banks and NBFCs often do not publish it).' : 'Return on capital employed is not reported in the Yahoo feed for this symbol.')) +
      row('Gross margin', isNum(p.grossMargin) ? fmtPct(p.grossMargin) : null, 'Revenue left after direct cost of goods sold. Available mainly for non-financial companies.') +
      row('Operating margin', isNum(p.operatingMargin) ? fmtPct(p.operatingMargin) : null, 'Operating profit as a share of revenue, before interest and tax.') +
      row('Net profit margin', isNum(p.profitMargin) ? fmtPct(p.profitMargin) : null, 'Final net profit as a share of revenue after interest and tax.') +
      row('Revenue growth', isNum(p.revenueGrowth) ? fmtPct(p.revenueGrowth) : null, 'Latest reported revenue growth against the same period a year earlier.') +
      row('Earnings growth', isNum(p.earningsGrowth) ? fmtPct(p.earningsGrowth) : null, 'Latest reported net profit growth against the same period a year earlier.') + '</div>';
    var g3 = '<div class="sfd-rgroup"><h4>Financial health</h4>' +
      row('Debt / Equity', isNum(h.debtToEquity) ? fmtNum(h.debtToEquity / 100, 2) + '×' : null, 'Total debt divided by shareholders\u2019 equity. Higher leverage cuts the buffer for bad years; banks use different norms.') +
      row('Current ratio', isNum(h.currentRatio) ? fmtNum(h.currentRatio, 2) : null, 'Current assets divided by current liabilities. Above 1 means short-term assets cover short-term dues.') +
      row('Quick ratio', isNum(h.quickRatio) ? fmtNum(h.quickRatio, 2) : null, 'Like the current ratio but without inventory; a stricter short-term liquidity check.') +
      row('Total debt', money(h.totalDebt), 'Total borrowings from the latest reported balance sheet.') +
      row('Cash & equivalents', money(h.totalCash), 'Cash and short-term investments held by the company.') +
      row('Net debt (derived)', money(h.netDebt), 'Derived as total debt minus total cash. Negative means cash exceeds debt.') +
      row('Operating cash flow', money(h.operatingCashflow), 'Cash actually generated by operations over the trailing twelve months, before capital spending.') +
      row('CapEx (derived)', money(h.capexDerived), 'Derived as operating cash flow minus free cash flow; an indication of capital spending, not a reported line item.') +
      row('Free cash flow', money(h.freeCashflow), 'Cash left after operating needs and capital expenditure, available for dividends, buybacks or debt repayment.') + '</div>';
    var g4 = '<div class="sfd-rgroup"><h4>Dividend</h4>' +
      row('Dividend yield', isNum(d.dividendYield) ? fmtPct(d.dividendYield) : null, 'Annual dividend per share divided by the current share price.') +
      row('Payout ratio', isNum(d.payoutRatio) ? fmtPct(d.payoutRatio) : null, 'Share of earnings paid out as dividends. A high payout may leave less room for reinvestment.') +
      row('Dividend per share', isNum(d.dividendRate) ? fmtMoney(d.dividendRate, sym) : null, 'Indicated annual dividend per share from Yahoo Finance.') +
      row('5-year average yield', isNum(d.fiveYearAvgDividendYield) ? fmtPct(d.fiveYearAvgDividendYield) : null, 'Average dividend yield over the past five years, for context against today\u2019s yield.') +
      row('Ex-dividend date', d.exDividendDate ? fmtDate(d.exDividendDate) : null, 'Buy on or after this date and you usually do not receive the declared dividend.') + '</div>';
    var scrTbl = '';
    if (scr.available && st && st.screener && st.screener.ratios) {
      var rt = trimPeriods(st.screener.ratios, 6);
      scrTbl = '<div style="margin-top:16px">' + tableHtml('Filings ratios (Screener.in, last 6 periods)', rt.periods, rt.rows, { note: 'Values in % or days as labelled; from consolidated filings.', fmt: function (label, val) { return isNum(val) ? fmtNum(val, 2) + (/day/i.test(label) ? ' d' : '%') : '—'; } }) + '</div>';
    }
    return { html: '<div class="sfd-ratio-groups">' + g1 + g2 + g3 + g4 + '</div>' + scrTbl + '<div class="sfd-footer-note">Ratios combine the Yahoo Finance snapshot with Screener.in ROCE where available. Plain-English notes explain the metric, not a recommendation.</div>', csv: { name: 'ratios', rows: [['Group', 'Metric', 'Value', 'What it means']].concat(rowsCsv) } };
  }
  function trimPeriods(tbl, n) {
    if (!tbl || !tbl.periods) return { periods: [], rows: [] };
    var start = Math.max(0, tbl.periods.length - n);
    return { periods: tbl.periods.slice(start), rows: tbl.rows.map(function (r) { return { label: r.label, values: r.values.slice(start) }; }) };
  }
  function tableHtml(title, periods, rows, opts) {
    opts = opts || {};
    var html = '<div class="sfd-stmt-head"><h4>' + esc(title) + '</h4><span>' + esc(opts.note || '') + '</span></div><div class="sfd-tablewrap"><table class="sfd-table"><thead><tr><th scope="col">' + esc(opts.firstCol || 'Item') + '</th>' + periods.map(function (p) { return '<th scope="col">' + esc(p) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr><td>' + esc(r.label) + '</td>' + r.values.map(function (v) { return '<td>' + esc(opts.fmt ? opts.fmt(r.label, v) : (isNum(v) ? fmtNum(v, 2) : '—')) + '</td>'; }).join('') + '</tr>';
    });
    return html + '</tbody></table></div>';
  }
  function renderTabsHtml(ov, st) {
    var html = '<section class="sfd-card sfd-stmt" aria-label="Statements and filings"><div class="sfd-tabbar"><div class="sfd-tabs" role="tablist" aria-label="Statements and filings">' + TABS.map(function (t) { return '<button type="button" class="sfd-tab" role="tab" id="sfdTab-' + t[0] + '" data-tab="' + t[0] + '" aria-selected="' + (ui.tab === t[0]) + '" aria-controls="sfdPanel-' + t[0] + '" tabindex="' + (ui.tab === t[0] ? '0' : '-1') + '">' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="sfd-btn sfd-btn-sm sfd-export" data-csv>' + IC.download + 'Export CSV</button></div>' +
      TABS.map(function (t) { return '<div class="sfd-tabpanel" id="sfdPanel-' + t[0] + '" role="tabpanel" aria-labelledby="sfdTab-' + t[0] + '" tabindex="0"' + (ui.tab === t[0] ? '' : ' hidden') + '>' + renderPanelContent(t[0], ov, st) + '</div>'; }).join('') + '</section>';
    return html;
  }
  function renderPanelContent(tab, ov, st) {
    var scr = st && st.screener;
    var hasScr = screenerOn(st);
    if (tab === 'income') {
      if (hasScr && (scr.incomeQuarterly || scr.incomeAnnual)) {
        var q = trimPeriods(scr.incomeQuarterly, 8), a = trimPeriods(scr.incomeAnnual, 7);
        ui.csv = q.periods.length ? csvTable('income-statement-quarterly', q.periods, q.rows) : csvTable('income-statement-annual', a.periods, a.rows);
        return '<div class="sfd-twostack">' + (q.periods.length ? tableHtml('Quarterly results', q.periods, q.rows, { note: 'Consolidated · ₹ crore unless marked %', fmt: formatScreenerCell }) : '') + (a.periods.length ? tableHtml('Annual profit & loss', a.periods, a.rows, { note: 'Consolidated · ₹ crore unless marked %', fmt: formatScreenerCell }) : '') + '</div>' +
          '<div class="sfd-footer-note">Source: Screener.in (consolidated company filings). Values in ₹ crore; OPM and tax rows are percentages; EPS is ₹ per share. TTM = trailing twelve months.</div>';
      }
      var inc = (st && st.income) || {};
      var qq = inc.quarterly || [], aa = inc.annual || [], sym = symOf(ov);
      var rowsQ = qq.slice().reverse().map(function (x) { return { label: x.label, values: [x.revenue, x.earnings, isNum(x.margin) ? x.margin * 100 : null] }; });
      var rowsA = aa.slice().reverse().map(function (x) { return { label: x.label, values: [x.revenue, x.earnings, isNum(x.margin) ? x.margin * 100 : null] }; });
      ui.csv = rowsQ.length ? { name: 'income-statement-quarterly', rows: [['Period', 'Revenue', 'Net income', 'Net margin %']].concat(rowsQ.map(function (r) { return [r.label].concat(r.values.map(function (v) { return v == null ? '' : v; })); })) } : { name: 'income-statement-annual', rows: [['Year', 'Revenue', 'Net income', 'Net margin %']].concat(rowsA.map(function (r) { return [r.label].concat(r.values.map(function (v) { return v == null ? '' : v; })); })) };
      var cols = ['Revenue', 'Net income', 'Net margin'];
      var tbl = function (title, rows, periods) { return '<div><div class="sfd-stmt-head"><h4>' + esc(title) + '</h4><span>' + esc(symOf(ov)) + ' · Yahoo Finance</span></div><div class="sfd-tablewrap"><table class="sfd-table"><thead><tr><th>Period</th>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + esc(r.label) + '</td><td>' + (isNum(r.values[0]) ? esc(fmtCompact(r.values[0], sym)) : '—') + '</td><td>' + (isNum(r.values[1]) ? esc(fmtCompact(r.values[1], sym)) : '—') + '</td><td>' + (isNum(r.values[2]) ? esc(fmtNum(r.values[2], 2) + '%') : '—') + '</td></tr>'; }).join('') + '</tbody></table></div></div>'; };
      return '<div class="sfd-twostack">' + (rowsQ.length ? tbl('Quarterly revenue & net income', rowsQ) : '') + (rowsA.length ? tbl('Annual revenue & net income', rowsA) : '') + '</div>' + (!rowsQ.length && !rowsA.length ? '<div class="sfd-empty">Income statement history is not available for this symbol.</div>' : '<div class="sfd-footer-note">Source: Yahoo Finance. Operating profit, expenses and EPS history are not in the current feed for this symbol.</div>');
    }
    if (tab === 'balance') {
      if (hasScr && scr.balanceSheet) {
        var b = trimPeriods(scr.balanceSheet, 6);
        ui.csv = csvTable('balance-sheet', b.periods, b.rows);
        return tableHtml('Balance sheet', b.periods, b.rows, { note: 'Consolidated · ₹ crore', fmt: formatScreenerCell }) + '<div class="sfd-footer-note">Source: Screener.in (consolidated balance sheet). Values in ₹ crore.</div>';
      }
      var bl = (st && st.balance) || {}, sym2 = symOf(ov);
      ui.csv = { name: 'balance-summary', rows: [['Metric', 'Value']].concat(Object.keys(bl).filter(function (k) { return k !== 'source' && k !== 'note'; }).map(function (k) { return [k, bl[k] == null ? '' : bl[k]]; })) };
      return '<div class="sfd-empty" style="margin-bottom:12px">Full balance-sheet line items are not in the Yahoo feed for this symbol; showing the debt, cash and liquidity summary instead.</div><div class="sfd-kpis">' + kpiHtml('Total debt', isNum(bl.totalDebt) ? fmtCompact(bl.totalDebt, sym2) : null) + kpiHtml('Cash & equivalents', isNum(bl.totalCash) ? fmtCompact(bl.totalCash, sym2) : null) + kpiHtml('Net debt (derived)', isNum(bl.netDebt) ? fmtCompact(bl.netDebt, sym2) : null) + kpiHtml('Debt / Equity', isNum(bl.debtToEquity) ? fmtNum(bl.debtToEquity / 100, 2) + '×' : null) + kpiHtml('Current ratio', isNum(bl.currentRatio) ? fmtNum(bl.currentRatio, 2) : null) + kpiHtml('Quick ratio', isNum(bl.quickRatio) ? fmtNum(bl.quickRatio, 2) : null) + '</div><div class="sfd-footer-note">Source: Yahoo Finance. Net debt is derived as total debt minus total cash.</div>';
    }
    if (tab === 'cashflow') {
      if (hasScr && scr.cashFlow) {
        var c = trimPeriods(scr.cashFlow, 7);
        ui.csv = csvTable('cash-flow', c.periods, c.rows);
        return tableHtml('Cash flow statement', c.periods, c.rows, { note: 'Consolidated · ₹ crore', fmt: formatScreenerCell }) + '<div class="sfd-footer-note">Source: Screener.in (consolidated cash flow statement). Values in ₹ crore. Operating, investing and financing activities are reported as filed.</div>';
      }
      var cf = (st && st.cashFlow) || {}, sym3 = symOf(ov);
      ui.csv = { name: 'cash-flow-summary', rows: [['Metric', 'Value'], ['Operating cash flow (TTM)', cf.operatingCashflow == null ? '' : cf.operatingCashflow], ['CapEx derived (TTM)', cf.capexDerived == null ? '' : cf.capexDerived], ['Free cash flow (TTM)', cf.freeCashflow == null ? '' : cf.freeCashflow], ['Dividend rate', ov.dividend && ov.dividend.dividendRate != null ? ov.dividend.dividendRate : ''], ['Payout ratio', ov.dividend && ov.dividend.payoutRatio != null ? ov.dividend.payoutRatio : '']] };
      return '<div class="sfd-empty" style="margin-bottom:12px">Full cash-flow statement lines are not in the Yahoo feed for this symbol; showing trailing cash flow and capital-return summary.</div><div class="sfd-kpis">' + kpiHtml('Operating cash flow (TTM)', isNum(cf.operatingCashflow) ? fmtCompact(cf.operatingCashflow, sym3) : null) + kpiHtml('CapEx (derived)', isNum(cf.capexDerived) ? fmtCompact(cf.capexDerived, sym3) : null) + kpiHtml('Free cash flow (TTM)', isNum(cf.freeCashflow) ? fmtCompact(cf.freeCashflow, sym3) : null) + kpiHtml('Dividend per share', isNum(ov.dividend && ov.dividend.dividendRate) ? fmtMoney(ov.dividend.dividendRate, sym3) : null) + kpiHtml('Payout ratio', isNum(ov.dividend && ov.dividend.payoutRatio) ? fmtPct(ov.dividend.payoutRatio) : null) + kpiHtml('Buybacks', null) + '</div><div class="sfd-footer-note">Source: Yahoo Finance. CapEx is derived as operating cash flow minus free cash flow. Buyback data is not reported in this feed.</div>';
    }
    if (tab === 'ratios') {
      var rr = renderRatiosHtml(ov, st); ui.csv = rr.csv; return rr.html;
    }
    // filings & earnings
    var e = (st && st.earnings) || {}, fil = (st && st.filings) || {}, cal = (st && st.calendar) || {};
    var hist = (e.history || []).slice().reverse();
    var tl = [];
    if (fil.nextEarnings || cal.nextEarningsDate) tl.push({ date: fil.nextEarnings || cal.nextEarningsDate, title: 'Next earnings date', note: (fil.isEstimate || cal.isEarningsDateEstimate) ? 'Analyst-estimated date from Yahoo Finance; the company has not confirmed it.' : 'Scheduled date from Yahoo Finance.', next: true });
    if (cal.exDividendDate || fil.exDividendDate) tl.push({ date: cal.exDividendDate || fil.exDividendDate, title: 'Ex-dividend date', note: 'Last date on which the stock trades with the declared dividend entitlement.' });
    var rows = hist.map(function (h) { return { label: dateShort(h.periodEnd), values: [h.epsActual, h.epsEstimate, isNum(h.surprisePct) ? h.surprisePct * 100 : null, h.period] }; });
    ui.csv = { name: 'earnings-history', rows: [['Quarter end', 'EPS actual', 'EPS estimate', 'Surprise %', 'Period']].concat(rows.map(function (r) { return [r.label].concat(r.values.map(function (v) { return v == null ? '' : v; })); })) };
    var html = '';
    var tlHtml = tl.length ? '<ol class="sfd-timeline">' + tl.map(function (x) { return '<li' + (x.next ? ' class="is-next"' : '') + '><div class="sfd-tl-date">' + esc(fmtDate(x.date)) + '</div><div class="sfd-tl-title">' + esc(x.title) + '</div><div class="sfd-tl-note">' + esc(x.note) + '</div></li>'; }).join('') + '</ol>' : '';
    html += '<div class="sfd-tworow"><div>' + (tlHtml || '<div class="sfd-empty">No upcoming earnings or dividend dates are available from the current feed.</div>') + '</div><div>';
    if (rows.length) {
      html += '<div class="sfd-stmt-head"><h4>EPS vs analyst estimate</h4><span>Last ' + rows.length + ' quarters · Yahoo Finance</span></div><div class="sfd-tablewrap"><table class="sfd-table"><thead><tr><th>Quarter end</th><th>EPS actual</th><th>Estimate</th><th>Surprise</th></tr></thead><tbody>' + rows.map(function (r) { var sp = r.values[2]; return '<tr><td>' + esc(r.label) + '</td><td>' + (isNum(r.values[0]) ? esc(fmtNum(r.values[0], 2)) : '—') + '</td><td>' + (isNum(r.values[1]) ? esc(fmtNum(r.values[1], 2)) : '—') + '</td><td class="' + (isNum(sp) ? (sp >= 0 ? 'is-pos' : 'is-neg') : '') + '">' + (isNum(sp) ? (sp > 0 ? '+' : '') + fmtNum(sp, 2) + '%' : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    } else html += '<div class="sfd-empty">Quarterly earnings history is not available for this symbol.</div>';
    html += '</div></div><div class="sfd-footer-note">Source: Yahoo Finance. Filings PDF links and full annual reports are not part of this feed; values are reported figures and analyst estimates as labelled. Educational only.</div>';
    return html;
  }

  /* ---------- body events ---------- */
  function refreshRanges() { var el = document.getElementById('sfdRanges'); if (el) el.innerHTML = renderRangesHtml(); }
  function refreshTab(tab) {
    ui.tab = tab;
    $$('.sfd-tab').forEach(function (b) { var on = b.getAttribute('data-tab') === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    $$('.sfd-tabpanel').forEach(function (p) { p.hidden = p.id !== 'sfdPanel-' + tab; });
    var ov = ui.overview, st = ui.statements;
    if (ov && st) { var p = document.getElementById('sfdPanel-' + tab); if (p) p.innerHTML = renderPanelContent(tab, ov, st); }
  }
  function bindBody() {
    var body = document.getElementById('sfdBody'); if (!body) return;
    body.addEventListener('click', function (e) {
      var t = e.target;
      var rangeBtn = t.closest('[data-range]');
      if (rangeBtn) { ui.range = rangeBtn.getAttribute('data-range'); $$('.sfd-tf').forEach(function (b) { b.setAttribute('aria-pressed', b === rangeBtn ? 'true' : 'false'); }); renderChart(); return; }
      var modeBtn = t.closest('[data-mode]');
      if (modeBtn) { ui.mode = modeBtn.getAttribute('data-mode'); refreshRanges(); var nb = $('.sfd-toggle [data-mode="' + ui.mode + '"]'); if (nb) nb.focus(); return; }
      var ep = t.closest('[data-earn-period]');
      if (ep) { ui.earnPeriod = ep.getAttribute('data-earn-period'); $$('[data-earn-period]').forEach(function (b) { b.setAttribute('aria-pressed', b === ep ? 'true' : 'false'); }); var box = document.getElementById('sfdRevChart'); if (box && ui.overview) box.innerHTML = revenueSvg(incomeModel(ui.overview, ui.statements, ui.earnPeriod)); return; }
      var tabBtn = t.closest('[data-tab]');
      if (tabBtn) { refreshTab(tabBtn.getAttribute('data-tab')); tabBtn.focus(); return; }
      var wb = t.closest('[data-watch]');
      if (wb && ui.overview) { var on = toggleWatch(ui.overview.meta.symbol); wb.classList.toggle('is-on', on); wb.setAttribute('aria-pressed', on); wb.querySelector('span').textContent = on ? 'In watchlist' : 'Add to watchlist'; if (ui.srEl) ui.srEl.textContent = on ? 'Added to watchlist' : 'Removed from watchlist'; return; }
      var cp = t.closest('[data-compare-toggle]');
      if (cp) { ui.comparePeers = !ui.comparePeers; cp.classList.toggle('is-on', ui.comparePeers); cp.setAttribute('aria-pressed', ui.comparePeers); var pc = document.getElementById('sfdPeerCard'); if (pc) { pc.hidden = !ui.comparePeers; if (ui.comparePeers && pc.scrollIntoView) pc.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } return; }
      var ps = t.closest('[data-peer-symbol]');
      if (ps) { selectCompany(ps.getAttribute('data-peer-symbol')); return; }
      var csv = t.closest('[data-csv]');
      if (csv && ui.csv) { downloadCsv(ui.csv.name + '.csv', ui.csv.rows); return; }
      var retry = t.closest('[data-retry]');
      if (retry) { loadCompany(ui.errorSymbol || ui.symbol || 'RELIANCE.NS', true); return; }
      var go = t.closest('[data-goto]');
      if (go) { selectCompany(go.getAttribute('data-goto'), null); return; }
      var reset = t.closest('[data-reset]');
      if (reset) { e.preventDefault(); if (ui.searchInput) { ui.searchInput.value = ''; } loadCompany('RELIANCE.NS', true); }
    });
    body.addEventListener('change', function (e) {
      if (e.target.matches('[data-peer]') && e.target.value) selectCompany(e.target.value);
    });
    body.addEventListener('keydown', function (e) {
      var tabBtn = e.target.closest && e.target.closest('.sfd-tab');
      if (!tabBtn) return;
      var list = $$('.sfd-tab'); var i = list.indexOf(tabBtn); var next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = list[(i + 1) % list.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = list[(i - 1 + list.length) % list.length];
      else if (e.key === 'Home') next = list[0]; else if (e.key === 'End') next = list[list.length - 1];
      if (!next) return; e.preventDefault(); next.focus(); refreshTab(next.getAttribute('data-tab'));
    });
  }
  function downloadCsv(filename, rows) {
    var csv = rows.map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\r\n');
    try {
      var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob); var a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 400);
      if (ui.srEl) ui.srEl.textContent = 'CSV downloaded: ' + filename;
    } catch (e) {}
  }
  function initAfterRender() {
    var body = document.getElementById('sfdBody');
    if (body && ui.statements && ui.overview && ui.overview.meta && ui.overview.meta.type === 'equity') {
      // render active tab panel lazily? already rendered in HTML; ui.csv needs setting
      var p = document.getElementById('sfdPanel-' + ui.tab);
      if (p) renderPanelContent(ui.tab, ui.overview, ui.statements);
    }
  }
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    if (!ui.active) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (ui.active && document.getElementById('sfdChart')) renderChart(); }, 150);
  });

  /* ---------- install wrapper around SHDashboards.markets ---------- */
  function install() {
    var M = root.SHDashboards && root.SHDashboards.markets;
    if (!M || !M.mount || M._sfdWrapped) return;
    var origMount = M.mount;
    M.mount = function (view, ctx) {
      var out = origMount.call(this, view, ctx);
      var origShow = M.show;
      M.show = function (sub) {
        if ((sub || '') === 'stock-fundamentals') { openStock(view, ctx); return; }
        closeStock();
        return origShow ? origShow.call(this, sub) : null;
      };
      return out;
    };
    M._sfdWrapped = true;
  }

  root.SHStockDesk = {
    open: openStock, close: closeStock, install: install,
    _state: ui,
    _fmt: { fmtNum: fmtNum, fmtMoney: fmtMoney, fmtCompact: fmtCompact, fmtPct: fmtPct, fmtDate: fmtDate },
    _url: { readSymbolFromHash: readSymbolFromHash },
    _charts: { priceChartSvg: priceChartSvg, chartSeries: chartSeries }
  };
  install();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
})(typeof window !== 'undefined' ? window : globalThis);
