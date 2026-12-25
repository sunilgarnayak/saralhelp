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
    chartTool: 'cursor', ma: { 20: true, 50: true }, drawings: {}, chartKey: '',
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
      if (ctrl.signal.aborted || ui.query !== q) return;
      ui.searchLoading = false; ui.results = (j && j.results) || []; ui.searchAsOf = j && j.asOf; ui.resultsQuery = q;
      renderList();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      if (ui.query !== q) return;
      ui.searchLoading = false; ui.searchError = true; ui.resultsQuery = q; renderList();
    });
  }
  function queueSearch(q) {
    clearTimeout(ui.searchTimer);
    if (ui.abortSearch) { try { ui.abortSearch.abort(); } catch (e) {} ui.abortSearch = null; }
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
      if (ui.fsOpen) return;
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
    if (typeof closeFullscreen === 'function') closeFullscreen();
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
      if (m.symbol && m.symbol !== symbol) { ui.symbol = m.symbol; writeSymbolHash(m.symbol); }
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

    /* ---------- dashboard rendering (Aurora Market Desk v2) ---------- */
  function rangeButtonsHtml(active) {
    return RANGES.map(function (r) { return '<button type="button" class="sfd-tf" data-range="' + r + '" aria-pressed="' + (r === active) + '">' + r + '</button>'; }).join('');
  }
  var IC_EXPAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg>';
  var IC_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var IC_TOOL_CURSOR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v16l4.2-3.8 2.8 5 2.2-1.2-2.8-4.8H17L5 3z"/></svg>';
  var IC_TOOL_TREND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17 20 6"/><circle cx="4" cy="17" r="1.9"/><circle cx="20" cy="6" r="1.9"/></svg>';
  var IC_TOOL_HLINE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18"/><circle cx="9" cy="12" r="2"/></svg>';
  var IC_TOOL_UNDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 0 14h-2"/></svg>';
  var IC_TOOL_CLEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';

  function renderDashboard() {
    var body = document.getElementById('sfdBody'); if (!body || !ui.overview) return;
    var ov = ui.overview, st = ui.statements;
    var m = ov.meta || {}, q = ov.quote || {};
    var sym = symOf(ov);
    var delta = q.changePct;
    var deltaTxt = isNum(delta) ? arrow(delta) + ' ' + (isNum(q.change) ? fmtMoney(Math.abs(q.change), sym) + ' ' : '') + '(' + fmtNum(Math.abs(delta), 2) + '%)' : 'Change unavailable';
    var isEquity = m.type === 'equity';
    var watch = inWatch(m.symbol);
    var peers = Array.isArray(ov.peers) ? ov.peers : [];
    var html = '';
    if (m.stale) {
      html += '<div class="sfd-banner sfd-banner-warn" role="status">' + IC.warn + '<span><strong>Snapshot is about ' + esc(isNum(m.staleHours) ? Math.round(m.staleHours) : '?') + ' hours old.</strong> The scheduled refresh has not updated this symbol recently — treat the price and fundamentals as historical, not current.</span></div>';
    }
    var typeLabel = m.type === 'index' ? 'Market index' : m.type === 'etf' ? 'Exchange-traded fund' : 'Company fundamentals';
    var sector = m.sector || typeLabel;
    var subSector = m.industry && m.industry !== m.sector ? ' · ' + m.industry : '';
    html += '<section class="sfd-card sfd-headcard sfd-rise" style="--d:0" aria-labelledby="sfdCoName">' +
      '<div class="sfd-head-top"><div class="sfd-head-id">' +
      '<div class="sfd-kicker"><span class="sfd-kdot"></span>' + esc(sector) + esc(subSector) + '</div>' +
      '<h3 class="sfd-coname" id="sfdCoName">' + esc(m.name || m.ticker) + '</h3>' +
      '<div class="sfd-badges"><span class="sfd-pill is-exch">' + esc(m.exchangeLabel || m.exchange || '') + '</span><span class="sfd-pill">' + esc(m.ticker || '') + '</span>' +
      (m.isin ? '<span class="sfd-pill">ISIN ' + esc(m.isin) + '</span>' : '') +
      '<span class="sfd-pill ' + (m.status === 'delayed' ? 'is-green' : 'is-amber') + '">' + (m.status === 'delayed' ? '<span class="sfd-live-dot"></span>' : '') + esc(m.statusLabel || (m.isDelayed ? 'Delayed' : 'Snapshot')) + '</span>' +
      (m.marketState ? '<span class="sfd-pill">' + esc(m.marketState) + '</span>' : '') + '</div></div>' +
      '<div class="sfd-head-px"><div class="sfd-ltp" title="' + (isNum(q.price) ? esc(fmtMoney(q.price, sym)) : 'Not reported') + '">' + esc(fmtMoney(q.price, sym)) + '</div>' +
      '<div class="sfd-delta ' + deltaClass(delta) + '">' + esc(deltaTxt) + '</div>' +
      '<div class="sfd-asof">Last price ' + esc(fmtDateTime(m.quoteAsOf || m.asOf)) + ' · refreshed ' + esc(fmtDateTime(m.asOf)) + '<br>Source: ' + esc(m.liveMerged ? 'Yahoo Finance live snapshot' : 'Yahoo Finance nightly snapshot') + (st && st.screener && st.screener.available ? ' + Screener.in filings' : '') + '</div></div></div>' +
      '<div class="sfd-actions">' +
      '<button type="button" class="sfd-btn' + (watch ? ' is-on' : '') + '" data-watch aria-pressed="' + watch + '">' + IC.star + '<span>' + (watch ? 'In watchlist' : 'Add to watchlist') + '</span></button>' +
      (isEquity && peers.length ? '<button type="button" class="sfd-btn' + (ui.comparePeers ? ' is-on' : '') + '" data-compare-toggle aria-pressed="' + ui.comparePeers + '">' + IC.compare + '<span>Compare peers</span></button>' : '') +
      (isEquity && peers.length ? '<label class="sfd-peerwrap"><span>Quick peer</span><select class="sfd-select" data-peer aria-label="Switch to a peer company"><option value="">Choose a peer…</option>' + peers.map(function (p) { return '<option value="' + esc(p.symbol) + '">' + esc(p.ticker + ' — ' + p.name) + '</option>'; }).join('') + '</select></label>' : '') +
      '</div></section>';

    html += '<section class="sfd-chartcard sfd-rise" style="--d:1" aria-label="Price chart">' +
      '<div class="sfd-charttop"><div class="sfd-chart-brand"><span class="sfd-chart-sym">' + esc(m.ticker || '') + '</span><span class="sfd-chart-name">' + esc(m.name || m.ticker || '') + '</span><span class="sfd-chart-meta">' + esc(m.exchangeLabel || '') + ' · <span id="sfdChartRangeLabel">' + esc(ui.range) + '</span> · Candlesticks</span></div>' +
      '<div class="sfd-chart-actions"><div class="sfd-indset" role="group" aria-label="Moving averages"><button type="button" class="sfd-ind' + (ui.ma[20] ? ' is-on' : '') + '" data-ma="20" aria-pressed="' + (ui.ma[20] ? 'true' : 'false') + '"><i class="ma20"></i>MA 20</button><button type="button" class="sfd-ind' + (ui.ma[50] ? ' is-on' : '') + '" data-ma="50" aria-pressed="' + (ui.ma[50] ? 'true' : 'false') + '"><i class="ma50"></i>MA 50</button></div>' +
      '<div class="sfd-tfset" role="group" aria-label="Price chart range">' + rangeButtonsHtml(ui.range) + '</div>' +
      '<button type="button" class="sfd-fsbtn" data-fs aria-label="Expand chart to full screen" title="Expand chart to full screen">' + IC_EXPAND + '<span>Full screen</span></button></div></div>' +
      '<div class="sfd-chart-legend" id="sfdOhlcLegend"></div>' +
      '<div class="sfd-chart-stage" id="sfdChartStage">' +
      '<div class="sfd-chart-rail" role="toolbar" aria-label="Chart tools">' +
      '<button type="button" class="sfd-railbtn' + (ui.chartTool === 'cursor' ? ' is-on' : '') + '" data-tool="cursor" aria-pressed="' + (ui.chartTool === 'cursor' ? 'true' : 'false') + '" title="Crosshair" aria-label="Crosshair">' + IC_TOOL_CURSOR + '</button>' +
      '<button type="button" class="sfd-railbtn' + (ui.chartTool === 'trend' ? ' is-on' : '') + '" data-tool="trend" aria-pressed="' + (ui.chartTool === 'trend' ? 'true' : 'false') + '" title="Trend line" aria-label="Trend line">' + IC_TOOL_TREND + '</button>' +
      '<button type="button" class="sfd-railbtn' + (ui.chartTool === 'hline' ? ' is-on' : '') + '" data-tool="hline" aria-pressed="' + (ui.chartTool === 'hline' ? 'true' : 'false') + '" title="Horizontal line" aria-label="Horizontal line">' + IC_TOOL_HLINE + '</button>' +
      '<span class="sfd-railsep" aria-hidden="true"></span>' +
      '<button type="button" class="sfd-railbtn" data-draw-undo title="Undo drawing" aria-label="Undo drawing">' + IC_TOOL_UNDO + '</button>' +
      '<button type="button" class="sfd-railbtn" data-draw-clear title="Clear drawings" aria-label="Clear drawings">' + IC_TOOL_CLEAR + '</button>' +
      '<span class="sfd-railsep" aria-hidden="true"></span>' +
      '<button type="button" class="sfd-railbtn" data-fs title="Expand chart" aria-label="Expand chart">' + IC_EXPAND + '</button>' +
      '</div>' +
      '<canvas id="sfdChartCanvas" role="img" aria-label="Price candlestick chart"></canvas><div class="sfd-chart-empty" id="sfdChartEmpty" hidden>No price history for this range.</div></div>' +
      '<div class="sfd-chartbottom"><div class="sfd-chart-summary" id="sfdChartSummary"></div><div class="sfd-chart-src">Yahoo Finance · delayed · educational only</div></div></section>';

    html += '<section class="sfd-card sfd-pulse sfd-rise" style="--d:2" aria-label="Price range and key metrics">' +
      '<div class="sfd-pulsehead"><div><div class="sfd-eyebrow">Signal board</div><h3 class="sfd-card-title">Price range &amp; key metrics</h3><p class="sfd-card-note">Where today\u2019s price sits in its day and 52-week range, with the numbers a trader or a long-term investor checks first.</p></div>' +
      '<div class="sfd-toggle" role="group" aria-label="Metric view"><button type="button" data-mode="trader" aria-pressed="' + (ui.mode === 'trader') + '">Trader</button><button type="button" data-mode="investor" aria-pressed="' + (ui.mode === 'investor') + '">Investor</button></div></div>' +
      '<div class="sfd-pulsebody" id="sfdPulseContent">' + renderPulseContent() + '</div></section>';

    if (isEquity) {
      html += renderDiagramsHtml(ov, st);
      html += renderTabsHtml(ov, st);
    } else {
      html += '<div class="sfd-card sfd-diagram sfd-span12 sfd-rise" style="--d:3;margin-bottom:18px"><div class="sfd-card-head"><div><div class="sfd-eyebrow">Market instrument</div><h3 class="sfd-card-title">Fundamentals are not applicable to ' + (m.type === 'etf' ? 'ETFs' : 'indices') + '</h3><p class="sfd-card-note">' + esc(m.name) + ' is a market ' + (m.type === 'etf' ? 'fund' : 'index') + ', so it has no company financial statements or shareholding pattern. The candle chart, day range and 52-week range above are live market data.</p></div></div>' +
        '<div class="sfd-kpis">' + kpiHtml('Open', q.open != null ? fmtMoney(q.open, sym) : null) + kpiHtml('Previous close', q.previousClose != null ? fmtMoney(q.previousClose, sym) : null) + kpiHtml('Day range', (q.dayLow != null && q.dayHigh != null) ? fmtMoney(q.dayLow, sym) + ' – ' + fmtMoney(q.dayHigh, sym) : null) + kpiHtml('52-week range', (q.week52Low != null && q.week52High != null) ? fmtMoney(q.week52Low, sym) + ' – ' + fmtMoney(q.week52High, sym) : null) + kpiHtml('Volume', q.volume != null ? fmtCompact(q.volume, '') : null) + kpiHtml('Beta', q.beta != null ? fmtNum(q.beta, 2) : null) + '</div>' +
        '<p class="sfd-footer-note">Source: Yahoo Finance, delayed by about 15 minutes. Educational data only — not investment advice.</p></div>';
    }
    html += '<p class="sfd-source"><strong>Data notes:</strong> Prices and ratios are delayed by about 15 minutes unless stated; company fundamentals and candle history update nightly; Screener.in filings are cached for 12 hours. Derived values are labelled. Educational information only — not investment advice. <a href="/finance/#markets/stock-fundamentals" data-reset>Reset view</a></p>';
    body.innerHTML = html;
    initAfterRender();
    renderCharts(true);
  }
  function kpiHtml(label, val, sub) {
    var missing = val == null || val === '—';
    return '<div class="sfd-kpi"><span>' + esc(label) + '</span><b' + (missing ? ' class="is-na">Not reported' : '>' + esc(val)) + '</b>' + (sub ? '<small style="display:block;font-size:10.5px;color:var(--sfd-faint);margin-top:1px">' + esc(sub) + '</small>' : '') + '</div>';
  }
  function renderPulseContent() {
    var ov = ui.overview || {}, q = ov.quote || {}, ch = ov.chart || {}, sym = symOf(ov);
    var mode = ui.mode;
    function rangeBar(label, lo, hi, val) {
      if (!isNum(lo) || !isNum(hi) || !isNum(val) || hi < lo) return '<div class="sfd-range"><div class="sfd-range-head"><span>' + esc(label) + '</span><strong>Not reported</strong></div><div class="sfd-range-track is-neutral" role="img" aria-label="' + esc(label) + ' not available"></div></div>';
      var p = hi > lo ? Math.max(0, Math.min(100, ((val - lo) / (hi - lo)) * 100)) : 50;
      return '<div class="sfd-range"><div class="sfd-range-head"><span>' + esc(label) + '</span><strong>' + esc(fmtMoney(lo, sym)) + ' – ' + esc(fmtMoney(hi, sym)) + '</strong></div>' +
        '<div class="sfd-range-track" role="img" aria-label="' + esc(label + ': low ' + fmtMoney(lo, sym) + ', high ' + fmtMoney(hi, sym) + ', current ' + fmtMoney(val, sym)) + '"><span class="sfd-range-mark" style="left:' + p.toFixed(1) + '%"></span></div>' +
        '<div class="sfd-range-ends"><span>' + esc(fmtMoney(lo, sym)) + '</span><span>' + esc(fmtMoney(hi, sym)) + '</span></div></div>';
    }
    var ranges = rangeBar('Day range', q.dayLow, q.dayHigh, q.price) + rangeBar('52-week range', q.week52Low, q.week52High, q.price);
    var metrics = [];
    if (mode === 'trader') {
      var ctx = ov.marketContext || {};
      if (ctx.indiaVix && isNum(ctx.indiaVix.value)) metrics.push(['India VIX', fmtNum(ctx.indiaVix.value, 2), isNum(ctx.indiaVix.changePct) ? (ctx.indiaVix.changePct > 0 ? '+' : '') + fmtNum(ctx.indiaVix.changePct, 2) + '% today' : 'Market context']);
      if (isNum(q.volume)) metrics.push(['Volume', fmtCompact(q.volume, ''), isNum(q.avgVolume) && q.avgVolume ? fmtNum(q.volume / q.avgVolume, 2) + '× 30-day avg' : null]);
      if (isNum(q.fiftyDayAvg)) metrics.push(['50-day average', fmtMoney(q.fiftyDayAvg, sym), q.price != null ? ((q.price >= q.fiftyDayAvg ? '+' : '') + fmtNum(((q.price - q.fiftyDayAvg) / q.fiftyDayAvg) * 100, 2) + '% vs price') : null]);
      if (isNum(q.twoHundredDayAvg)) metrics.push(['200-day average', fmtMoney(q.twoHundredDayAvg, sym), q.price != null ? ((q.price >= q.twoHundredDayAvg ? '+' : '') + fmtNum(((q.price - q.twoHundredDayAvg) / q.twoHundredDayAvg) * 100, 2) + '% vs price') : null]);
      if (isNum(q.beta)) metrics.push(['Beta', fmtNum(q.beta, 2), 'Volatility vs market']);
      if (isNum(q.previousClose)) metrics.push(['Previous close', fmtMoney(q.previousClose, sym), 'Dashed line on 1D chart']);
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
      metrics.push(['P/E (TTM)', isNum(v.peTrailing) ? fmtNum(v.peTrailing, 2) + '×' : null, isNum(v.peForward) ? 'Forward ' + fmtNum(v.peForward, 2) + '×' : null]);
      metrics.push(['Price / Book', isNum(v.priceToBook) ? fmtNum(v.priceToBook, 2) + '×' : null, isNum(v.bookValue) ? 'Book value ' + fmtMoney(v.bookValue, sym) : null]);
      metrics.push(['ROE', isNum(pr.roe) ? fmtPct(pr.roe) : null, isNum(pr.roa) ? 'ROA ' + fmtPct(pr.roa) : null]);
      metrics.push(['ROCE', scr.available && isNum(scr.roce) ? fmtPctPts(scr.roce) : null, scr.available && isNum(scr.roce) ? 'From Screener.in filings' : (scr.available ? 'Not reported for this company' : 'Not in Yahoo feed')]);
      metrics.push(['Dividend yield', isNum(d.dividendYield) ? fmtPct(d.dividendYield) : null, isNum(d.payoutRatio) ? 'Payout ' + fmtPct(d.payoutRatio) : null]);
      metrics.push(['Debt / Equity', isNum(h.debtToEquity) ? fmtNum(h.debtToEquity / 100, 2) + '×' : null, isNum(h.currentRatio) ? 'Current ratio ' + fmtNum(h.currentRatio, 2) : null]);
      metrics.push(['EPS (TTM)', isNum(v.epsTrailing) ? fmtMoney(v.epsTrailing, sym) : null, isNum(v.epsForward) ? 'Forward ' + fmtMoney(v.epsForward, sym) : null]);
      metrics.push(['Net margin', isNum(pr.profitMargin) ? fmtPct(pr.profitMargin) : null, isNum(pr.operatingMargin) ? 'Operating ' + fmtPct(pr.operatingMargin) : null]);
    }
    var metricsHtml = '<dl class="sfd-metrics">' + metrics.map(function (x) {
      var val = x[1];
      return '<div class="sfd-metric"><dt>' + esc(x[0]) + '</dt><dd' + (val == null ? ' class="is-na">Not reported' : '>' + esc(val)) + '</dd>' + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</div>';
    }).join('') + '</dl>';
    return '<div class="sfd-rangeboard">' + ranges + '</div>' + metricsHtml;
  }
  function refreshPulse() {
    var el = document.getElementById('sfdPulseContent');
    if (el) { el.innerHTML = renderPulseContent(); el.classList.remove('sfd-anim-in'); void el.offsetWidth; el.classList.add('sfd-anim-in'); }
    $$('.sfd-toggle [data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === ui.mode)); });
  }

  /* ---------- candlestick chart engine (canvas, real OHLCV) ---------- */
  var CHART_COL = { up: '#0F9D6E', down: '#E0414D', flat: '#94A3B8', text: '#3B4350', faint: '#7A8494', grid: 'rgba(15, 23, 42, 0.06)', cross: 'rgba(15, 23, 42, 0.30)', ma20: '#C98A1B', ma50: '#6B7A90', line: '#1453D6', prev: 'rgba(201, 138, 27, 0.72)' };
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function normalizeBars(ov, range) {
    var ch = (ov && ov.chart) || {};
    var arr = (ch.ranges && ch.ranges[range]) || [];
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var p = arr[i];
      if (!Array.isArray(p) || !isFinite(p[0])) continue;
      if (p.length >= 5) {
        var o = Number(p[1]), h = Number(p[2]), l = Number(p[3]), c = Number(p[4]), v = Number(p[5] || 0);
        if (!isFinite(c)) continue;
        out.push({ t: Number(p[0]), o: isFinite(o) ? o : c, h: isFinite(h) ? h : Math.max(isFinite(o) ? o : c, c), l: isFinite(l) ? l : Math.min(isFinite(o) ? o : c, c), c: c, v: isFinite(v) ? v : 0 });
      } else {
        var cc = Number(p[1]); if (!isFinite(cc)) continue;
        out.push({ t: Number(p[0]), o: cc, h: cc, l: cc, c: cc, v: 0 });
      }
    }
    return out;
  }
  function candleDateLabel(t, range, longForm) {
    var d = new Date(t * 1000);
    try {
      if (range === '1D') return new Intl.DateTimeFormat('en-IN', longForm ? { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' } : { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
      if (range === '5D') return new Intl.DateTimeFormat('en-IN', longForm ? { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
      if (range === '5Y' || range === 'MAX') return new Intl.DateTimeFormat('en-IN', longForm ? { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' } : { month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
      return new Intl.DateTimeFormat('en-IN', longForm ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' } : { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(d);
    } catch (e) { return d.toLocaleDateString('en-IN'); }
  }
  function prevOfBar(bars, i, prevClose) {
    if (i > 0) return bars[i - 1].c;
    if (isNum(prevClose)) return prevClose;
    return bars[i].o;
  }
  function updateLegendHtml(target, bar, prev, range, sym, isFs) {
    if (!target) return;
    if (!bar) { target.innerHTML = '<span style="color:var(--c-muted)">No candles for this range.</span>'; return; }
    var chg = isNum(prev) ? bar.c - prev : null;
    var pct = (chg != null && prev) ? (chg / prev) * 100 : null;
    var up = chg == null ? true : chg >= 0;
    var cls = isFs ? (up ? 'sfd-pos' : 'sfd-neg') : (up ? 'lg-up' : 'lg-down');
    target.innerHTML = '<span><i class="lg-o">O</i><b>' + esc(fmtMoney(bar.o, sym)) + '</b></span>' +
      '<span><i class="lg-h">H</i><b>' + esc(fmtMoney(bar.h, sym)) + '</b></span>' +
      '<span><i class="lg-l">L</i><b>' + esc(fmtMoney(bar.l, sym)) + '</b></span>' +
      '<span><i class="lg-c">C</i><b>' + esc(fmtMoney(bar.c, sym)) + '</b></span>' +
      (chg != null ? '<span class="' + cls + '">' + (up ? '▲' : '▼') + ' ' + esc(fmtMoney(Math.abs(chg), sym)) + ' (' + esc(fmtNum(Math.abs(pct), 2)) + '%)</span>' : '') +
      '<span><i class="lg-o">Vol</i><b>' + (bar.v ? esc(fmtCompact(bar.v, '')) : '—') + '</b></span>' +
      '<span class="lg-date">' + esc(candleDateLabel(bar.t, range, true)) + ' IST</span>';
  }
  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function drawCandleChart(canvas, opts) {
    if (!canvas || !opts) return null;
    var bars = opts.bars || []; var W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    var g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (!bars.length) { canvas._geo = null; return null; }
    var progress = opts.progress == null ? 1 : opts.progress;
    var range = opts.range || '1Y', sym = opts.sym || '', prevClose = opts.prevClose;
    var maOn = opts.ma || { 20: true, 50: true };
    var drawings = opts.drawings || []; var tempDraw = opts.temp || null;
    var n = bars.length;
    var padL = W < 560 ? 12 : 54, padR = W < 460 ? 62 : 76, padT = 12, padB = 26;
    var plotW = Math.max(40, W - padL - padR);
    var hasVol = bars.some(function (b) { return b.v > 0; });
    var volH = hasVol ? Math.max(26, Math.round((H - padT - padB) * 0.17)) : 0;
    var gap = hasVol ? 9 : 0;
    var priceH = Math.max(60, H - padT - padB - volH - gap);
    var hi = -Infinity, lo = Infinity, maxV = 0;
    bars.forEach(function (b) { if (b.h > hi) hi = b.h; if (b.l < lo) lo = b.l; if (b.v > maxV) maxV = b.v; });
    var usePrev = isNum(prevClose) && (range === '1D' || (prevClose >= lo && prevClose <= hi));
    if (usePrev) { hi = Math.max(hi, prevClose); lo = Math.min(lo, prevClose); }
    var span = (hi - lo) || Math.max(1, Math.abs(hi) * 0.01);
    hi += span * 0.07; lo -= span * 0.07;
    var y = function (v) { return padT + (1 - (v - lo) / (hi - lo)) * priceH; };
    var invY = function (yy) { return lo + (1 - (yy - padT) / priceH) * (hi - lo); };
    var slot = plotW / n;
    var bw = Math.max(1.4, Math.min(11, slot * 0.62));
    var hover = opts.hover || null;
    var font = '500 10.5px "IBM Plex Mono", ui-monospace, monospace';

    // grid + price axis labels
    g.font = font; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (var k = 0; k <= 4; k++) {
      var gy = Math.round(padT + (priceH * k) / 4) + 0.5, gv = hi - ((hi - lo) * k) / 4;
      g.strokeStyle = CHART_COL.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(padL, gy); g.lineTo(padL + plotW, gy); g.stroke();
      g.fillStyle = CHART_COL.faint; g.fillText(fmtCompact(gv, sym), W - padR + 8, gy);
    }
    // vertical grid + time labels
    var tickCount = W < 520 ? 4 : 5;
    var lastTickX = -999;
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (var tt = 0; tt < tickCount; tt++) {
      var idx = Math.round((n - 1) * (tt / (tickCount - 1)));
      var tx = padL + slot * idx + slot / 2;
      if (tt === tickCount - 1) { g.textAlign = 'right'; }
      else if (tt > 0) { g.textAlign = 'center'; }
      else { g.textAlign = 'left'; }
      var lbl = candleDateLabel(bars[idx].t, range, false);
      if (tx - lastTickX < 46 && tt > 0) continue;
      lastTickX = tx;
      g.strokeStyle = CHART_COL.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(Math.round(tx) + 0.5, padT); g.lineTo(Math.round(tx) + 0.5, padT + priceH); g.stroke();
      g.fillStyle = CHART_COL.faint; g.fillText(lbl, tt === tickCount - 1 ? Math.min(W - padR, tx + 10) : Math.max(padL, tx), padT + priceH + 8);
    }
    // previous close dashed line
    if (usePrev) {
      var py = y(prevClose);
      g.save(); g.strokeStyle = CHART_COL.prev; g.lineWidth = 1.2; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(padL, py); g.lineTo(padL + plotW, py); g.stroke(); g.restore();
    }
    // clip for reveal animation
    g.save();
    if (progress < 1) { g.beginPath(); g.rect(padL, 0, plotW * progress + 4, H); g.clip(); }
    // candles
    for (var i = 0; i < n; i++) {
      var b = bars[i];
      var cx = padL + slot * i + slot / 2;
      var up = b.c >= b.o, flat = Math.abs(b.c - b.o) < 1e-9;
      var col = flat ? CHART_COL.flat : (up ? CHART_COL.up : CHART_COL.down);
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1, Math.min(1.4, slot * 0.16));
      var xw = Math.round(cx) + 0.5;
      g.beginPath(); g.moveTo(xw, y(b.h)); g.lineTo(xw, y(b.l)); g.stroke();
      var top = y(Math.max(b.o, b.c)), bodyH = Math.max(1, Math.abs(y(b.o) - y(b.c)));
      if (bw >= 2.2) { roundRect(g, Math.round((cx - bw / 2) * 2) / 2, top, Math.round(bw * 2) / 2, bodyH, Math.min(2, bw / 3)); g.fill(); }
      else { g.fillRect(Math.round(cx), top, 1, bodyH); }
    }
    // volume pane
    if (hasVol && maxV > 0) {
      var vt = padT + priceH + gap;
      g.strokeStyle = CHART_COL.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(padL, Math.round(vt) + 0.5); g.lineTo(padL + plotW, Math.round(vt) + 0.5); g.stroke();
      for (var vi = 0; vi < n; vi++) {
        var vb = bars[vi], vh = (vb.v / maxV) * volH;
        g.globalAlpha = 0.34; g.fillStyle = vb.c >= vb.o ? CHART_COL.up : CHART_COL.down;
        g.fillRect(Math.round(padL + slot * vi + slot / 2 - bw / 2), vt + volH - vh, Math.max(1, bw), vh);
      }
      g.globalAlpha = 1;
    }
    // moving averages (simple, close-based) - same overlays as the Live Indices chart
    function drawSMA(period, color) {
      if (n < period) return;
      g.save(); g.strokeStyle = color; g.lineWidth = 1.6; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
      var sum = 0, started = false;
      for (var mi = 0; mi < n; mi++) {
        sum += bars[mi].c;
        if (mi >= period) sum -= bars[mi - period].c;
        if (mi >= period - 1) {
          var mx = padL + slot * mi + slot / 2, my = y(sum / period);
          if (!started) { g.moveTo(mx, my); started = true; } else g.lineTo(mx, my);
        }
      }
      g.stroke(); g.restore();
    }
    if (maOn[50] !== false) drawSMA(50, CHART_COL.ma50);
    if (maOn[20] !== false) drawSMA(20, CHART_COL.ma20);
    g.restore();
    // user drawings (normalised to the plot area so they survive resize)
    function drawShape(d, ghost) {
      if (!d) return;
      g.save(); g.strokeStyle = CHART_COL.line; g.fillStyle = CHART_COL.line; g.lineWidth = 1.7; g.lineCap = 'round';
      if (ghost) g.setLineDash([5, 4]);
      if (d.type === 'hline') {
        var hy = padT + Math.max(0, Math.min(1, d.y != null ? d.y : (d.a ? d.a[1] : 0.5))) * priceH;
        g.beginPath(); g.moveTo(padL, hy); g.lineTo(padL + plotW, hy); g.stroke();
        g.beginPath(); g.arc(padL + 18, hy, 3.2, 0, Math.PI * 2); g.fill();
      } else if (d.type === 'trend' && d.a && d.b) {
        var ax = padL + d.a[0] * plotW, ay = padT + d.a[1] * priceH, bx = padL + d.b[0] * plotW, by = padT + d.b[1] * priceH;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        g.beginPath(); g.arc(ax, ay, 3.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(bx, by, 3.4, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
    drawings.forEach(function (d) { drawShape(d, false); });
    if (tempDraw) drawShape(tempDraw, true);
    // last price line + right-axis price tag (black pill, like the Live Indices chart)
    var last = bars[n - 1];
    var ly = Math.round(y(last.c)) + 0.5;
    var lastCol = last.c >= last.o ? CHART_COL.up : CHART_COL.down;
    g.save(); g.globalAlpha = 0.55; g.strokeStyle = lastCol; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(padL, ly); g.lineTo(padL + plotW, ly); g.stroke(); g.restore();
    var tagTxt = fmtMoney(last.c, sym);
    g.font = (W < 460 ? '600 9.5px ' : '600 10.5px ') + '"IBM Plex Mono", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    roundRect(g, W - padR + 5, ly - 9, padR - 9, 18, 4); g.fillStyle = '#0F1115'; g.fill();
    g.fillStyle = '#FFFFFF'; g.fillText(tagTxt, W - padR / 2 + 1, ly + 0.5);

    // crosshair
    if (hover && hover.i >= 0 && hover.i < n) {
      var hb = bars[hover.i]; var hx = Math.round(padL + slot * hover.i + slot / 2) + 0.5;
      g.save(); g.strokeStyle = CHART_COL.cross; g.lineWidth = 1; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(hx, padT); g.lineTo(hx, padT + priceH); g.stroke();
      var hy = Math.max(padT, Math.min(padT + priceH, hover.y));
      g.beginPath(); g.moveTo(padL, Math.round(hy) + 0.5); g.lineTo(padL + plotW, Math.round(hy) + 0.5); g.stroke(); g.restore();
      // hover price pill on right axis
      var hp = invY(hy); var hpTxt = fmtMoney(hp, sym);
      g.font = (W < 460 ? '600 9.5px ' : '600 10.5px ') + '"IBM Plex Mono", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      roundRect(g, W - padR + 5, hy - 9, padR - 9, 18, 4); g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = 'rgba(15,23,42,0.16)'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#0F1115'; g.fillText(hpTxt, W - padR / 2 + 1, hy + 0.5);
      // time pill on bottom axis
      var tTxt = candleDateLabel(hb.t, range, false); var tw = Math.max(58, g.measureText(tTxt).width + 14);
      var tbX = Math.max(padL, Math.min(padL + plotW - tw / 2, hx));
      roundRect(g, tbX - tw / 2, padT + priceH + 4, tw, 17, 4); g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = 'rgba(15,23,42,0.16)'; g.stroke(); g.fillStyle = '#0F1115'; g.fillText(tTxt, tbX, padT + priceH + 13);
      // hovered candle dot ring
      g.strokeStyle = '#FFFFFF'; g.lineWidth = 1.6; g.beginPath(); g.arc(hx - 0.5, y(hb.c), 4, 0, Math.PI * 2); g.stroke();
    }
    canvas._geo = { W: W, H: H, padL: padL, padR: padR, padT: padT, plotW: plotW, priceH: priceH, slot: slot, lo: lo, hi: hi, bars: bars, invY: invY, y: y, range: range, prevClose: prevClose, sym: sym };
    return canvas._geo;
  }
  function drawKeyOf(opts) { return ((ui.overview && ui.overview.meta && ui.overview.meta.symbol) || ui.symbol || '') + ':' + ((opts && opts.range) || ui.range); }
  function bindChartCanvas(canvas, legendEl, isFs) {
    if (!canvas) return;
    var redraw = function (hover) {
      var opts = canvas._opts; if (!opts) return;
      var k = drawKeyOf(opts);
      drawCandleChart(canvas, { bars: opts.bars, prevClose: opts.prevClose, sym: opts.sym, range: opts.range, hover: hover, progress: 1, ma: ui.ma, drawings: ui.drawings[k] || [], temp: canvas._temp || null });
      var bar = hover ? opts.bars[hover.i] : opts.bars[opts.bars.length - 1];
      var prev = hover ? prevOfBar(opts.bars, hover.i, opts.prevClose) : prevOfBar(opts.bars, opts.bars.length - 1, opts.prevClose);
      updateLegendHtml(legendEl, bar, prev, opts.range, opts.sym, isFs);
    };
    canvas._redraw = redraw;
    function normPoint(ev, geo) {
      var rect = canvas.getBoundingClientRect();
      var x = ev.clientX - rect.left, yy = ev.clientY - rect.top;
      if (x < geo.padL || x > geo.padL + geo.plotW || yy < geo.padT || yy > geo.padT + geo.priceH) return null;
      return [Math.max(0, Math.min(1, (x - geo.padL) / geo.plotW)), Math.max(0, Math.min(1, (yy - geo.padT) / geo.priceH))];
    }
    canvas.onpointerdown = function (ev) {
      if (isFs || ui.chartTool === 'cursor') return;
      var geo = canvas._geo, opts = canvas._opts; if (!geo || !opts || !opts.bars.length) return;
      var pt = normPoint(ev, geo); if (!pt) return;
      canvas._drawing = ui.chartTool; canvas._drawStart = pt;
      canvas._temp = ui.chartTool === 'hline' ? { type: 'hline', a: pt, b: pt } : { type: 'trend', a: pt, b: pt };
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      ev.preventDefault(); redraw(null);
    };
    canvas.onpointermove = function (ev) {
      var geo = canvas._geo, opts = canvas._opts;
      if (!geo || !opts || !opts.bars.length) return;
      if (canvas._drawing) {
        var pt = normPoint(ev, geo);
        if (pt) {
          if (canvas._drawing === 'hline') canvas._temp = { type: 'hline', a: [canvas._drawStart[0], pt[1]], b: pt };
          else canvas._temp = { type: 'trend', a: canvas._drawStart, b: pt };
          redraw(null);
        }
        return;
      }
      if (ui.chartTool !== 'cursor' || isFs) { redraw(null); return; }
      var rect = canvas.getBoundingClientRect();
      var x = ev.clientX - rect.left, yy = ev.clientY - rect.top;
      if (x < geo.padL || x > geo.padL + geo.plotW) { redraw(null); return; }
      var i = Math.max(0, Math.min(opts.bars.length - 1, Math.floor((x - geo.padL) / geo.slot)));
      var hy = Math.max(geo.padT, Math.min(geo.padT + geo.priceH, yy));
      redraw({ i: i, y: hy });
    };
    canvas.onpointerup = function (ev) {
      if (!canvas._drawing) return;
      var temp = canvas._temp, k = drawKeyOf(canvas._opts);
      canvas._drawing = null; canvas._temp = null;
      if (temp) {
        var arr = (ui.drawings[k] = ui.drawings[k] || []);
        if (temp.type === 'hline') arr.push({ type: 'hline', y: temp.a[1] });
        else if (temp.type === 'trend' && Math.abs(temp.b[0] - temp.a[0]) > 0.008) arr.push({ type: 'trend', a: temp.a, b: temp.b });
      }
      redraw(null);
    };
    canvas.onpointercancel = function () { canvas._drawing = null; canvas._temp = null; redraw(null); };
    canvas.onpointerleave = function () { if (!canvas._drawing) redraw(null); };
  }
  function chartSummaryHtml(bars, prevClose, range, sym) {
    if (!bars || !bars.length) return '';
    var first = bars[0], last = bars[bars.length - 1];
    var base = range === '1D' && isNum(prevClose) ? prevClose : first.o;
    var ret = base ? ((last.c - base) / base) * 100 : 0;
    var lo = Infinity, hi = -Infinity;
    bars.forEach(function (b) { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; });
    return '<span><strong>' + esc(range) + ' return <span class="' + (ret >= 0 ? 'ret-up' : 'ret-down') + '">' + (ret > 0 ? '+' : '') + esc(fmtNum(ret, 2)) + '%</span></strong> · range ' + esc(fmtMoney(lo, sym)) + ' – ' + esc(fmtMoney(hi, sym)) + ' · ' + bars.length + ' candles</span>';
  }
  function renderCharts(animate) {
    if (ui.animId) { cancelAnimationFrame(ui.animId); ui.animId = 0; }
    var main = document.getElementById('sfdChartCanvas');
    if (!main || !ui.overview) return;
    var ov = ui.overview, m = ov.meta || {}, sym = symOf(ov), range = ui.range;
    var bars = normalizeBars(ov, range);
    var prevClose = (ov.chart && ov.chart.prevClose != null) ? ov.chart.prevClose : (ov.quote && ov.quote.previousClose);
    var empty = document.getElementById('sfdChartEmpty');
    var label = document.getElementById('sfdChartRangeLabel');
    if (label) label.textContent = range;
    var legend = document.getElementById('sfdOhlcLegend');
    var summary = document.getElementById('sfdChartSummary');
    var fsLegend = document.getElementById('sfdFsLegend');
    var fsSummary = document.getElementById('sfdFsSummary');
    var fsCanvas = ui.fsCanvas;
    if (!bars.length) {
      if (empty) { empty.hidden = false; empty.textContent = 'No candle history is available for ' + range + ' on this symbol.'; }
      var g = main.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, main.width, main.height); main._geo = null; main._opts = null;
      if (legend) legend.innerHTML = '<span style="color:var(--c-muted)">No candles for this range.</span>';
      if (summary) summary.innerHTML = '';
      if (fsCanvas) { var fg = fsCanvas.getContext('2d'); fg.clearRect(0, 0, fsCanvas.width, fsCanvas.height); fsCanvas._geo = null; }
      if (fsLegend) fsLegend.innerHTML = '';
      if (fsSummary) fsSummary.innerHTML = '';
      return;
    }
    if (empty) empty.hidden = true;
    var opts = { bars: bars, prevClose: prevClose, sym: sym, range: range, progress: 1 };
    main._opts = opts; bindChartCanvas(main, legend, false);
    main.classList.toggle('is-drawing', ui.chartTool !== 'cursor');
    var drawK = drawKeyOf(opts);
    var chartOpts = function (hoots) { return { bars: bars, prevClose: prevClose, sym: sym, range: range, progress: hoots && hoots.progress != null ? hoots.progress : 1, hover: hoots && hoots.hover || null, ma: ui.ma, drawings: ui.drawings[drawK] || [], temp: main._temp || null }; };
    var last = bars[bars.length - 1], prev = prevOfBar(bars, bars.length - 1, prevClose);
    updateLegendHtml(legend, last, prev, range, sym, false);
    if (summary) summary.innerHTML = chartSummaryHtml(bars, prevClose, range, sym);
    var lo = Infinity, hi = -Infinity; bars.forEach(function (b) { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; });
    var base = range === '1D' && isNum(prevClose) ? prevClose : bars[0].o;
    var ret = base ? ((last.c - base) / base) * 100 : 0;
    var aria = (m.name || m.ticker) + ' ' + range + ' candlestick chart, ' + bars.length + ' candles, close ' + fmtMoney(last.c, sym) + ', ' + (ret >= 0 ? 'up ' : 'down ') + fmtNum(Math.abs(ret), 2) + ' percent';
    main.setAttribute('aria-label', aria);
    if (animate && !reduceMotion.matches) {
      var t0 = performance.now(), dur = 480;
      var step = function (now) {
        var p = Math.min(1, (now - t0) / dur); var e = 1 - Math.pow(1 - p, 3);
        drawCandleChart(main, chartOpts({ progress: e }));
        if (p < 1) ui.animId = requestAnimationFrame(step); else ui.animId = 0;
      };
      drawCandleChart(main, chartOpts({ progress: 0 }));
      ui.animId = requestAnimationFrame(step);
    } else {
      drawCandleChart(main, chartOpts({ progress: 1 }));
    }
    if (fsCanvas) {
      fsCanvas._opts = opts; bindChartCanvas(fsCanvas, fsLegend, true);
      drawCandleChart(fsCanvas, { bars: bars, prevClose: prevClose, sym: sym, range: range, progress: 1, hover: null, ma: ui.ma, drawings: ui.drawings[drawK] || [], temp: null });
      updateLegendHtml(fsLegend, last, prev, range, sym, true);
      if (fsSummary) fsSummary.innerHTML = chartSummaryHtml(bars, prevClose, range, sym);
      fsCanvas.setAttribute('aria-label', aria);
    }
  }
  function setRange(range) {
    if (RANGES.indexOf(range) < 0 || ui.range === range) return;
    ui.range = range;
    $$('.sfd-tf').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-range') === range)); });
    var mcv = document.getElementById('sfdChartCanvas'); if (mcv) mcv._temp = null;
    renderCharts(true);
  }
  function trapFocus(ev, container) {
    var nodes = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', container).filter(function (el) { return !el.disabled && el.offsetParent !== null; });
    if (!nodes.length) return;
    var first = nodes[0], last = nodes[nodes.length - 1], active = document.activeElement;
    if (ev.shiftKey && active === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && active === last) { ev.preventDefault(); first.focus(); }
  }
  function openFullscreen() {
    if (!ui.overview || ui.fsEl) return;
    ui.fsTrigger = document.activeElement;
    var ov = ui.overview, m = ov.meta || {}, q = ov.quote || {}, sym = symOf(ov);
    var delta = q.changePct;
    var el = document.createElement('div');
    el.className = 'sfd-fs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Full screen candlestick chart');
    el.innerHTML = '<div class="sfd-fs-inner">' +
      '<div class="sfd-fs-head"><div class="sfd-fs-id"><span class="sfd-fs-name">' + esc(m.name || m.ticker) + '</span><span class="sfd-fs-sym">' + esc((m.exchangeLabel || '') + ' · ' + (m.ticker || '') + ' · ' + (m.type || 'equity').toUpperCase()) + '</span></div>' +
      '<div class="sfd-fs-px"><b>' + esc(fmtMoney(q.price, sym)) + '</b><span class="' + (isNum(delta) ? (delta >= 0 ? 'sfd-pos' : 'sfd-neg') : '') + '">' + (isNum(delta) ? arrow(delta) + ' ' + fmtNum(Math.abs(delta), 2) + '%' : '') + '</span></div>' +
      '<button type="button" class="sfd-fs-close" data-fs-close aria-label="Exit full screen">' + IC_CLOSE + '<span>Close</span></button></div>' +
      '<div class="sfd-fs-tools"><div class="sfd-tfset" role="group" aria-label="Chart range">' + rangeButtonsHtml(ui.range) + '</div><div class="sfd-fs-legend" id="sfdFsLegend"></div></div>' +
      '<div class="sfd-fs-stage"><canvas id="sfdFsCanvas" role="img" aria-label="Full screen candlestick chart"></canvas></div>' +
      '<div class="sfd-fs-foot"><span id="sfdFsSummary"></span><span>Yahoo Finance · delayed · educational only</span></div></div>';
    document.body.appendChild(el);
    ui.fsEl = el; ui.fsOpen = true; ui.fsCanvas = el.querySelector('#sfdFsCanvas');
    document.body.classList.add('sfd-fs-open');
    el.addEventListener('click', function (ev) {
      if (ev.target === el || ev.target.closest('[data-fs-close]')) { closeFullscreen(); return; }
      var rb = ev.target.closest('[data-range]'); if (rb) setRange(rb.getAttribute('data-range'));
    });
    el.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeFullscreen(); }
      else if (ev.key === 'Tab') trapFocus(ev, el);
    });
    requestAnimationFrame(function () {
      if (!ui.fsEl) return;
      renderCharts(false);
      var btn = el.querySelector('[data-fs-close]'); if (btn) btn.focus();
    });
  }
  function closeFullscreen() {
    if (!ui.fsEl) return;
    try { ui.fsEl.remove(); } catch (e) {}
    ui.fsEl = null; ui.fsOpen = false; ui.fsCanvas = null;
    document.body.classList.remove('sfd-fs-open');
    var tr = ui.fsTrigger; ui.fsTrigger = null;
    if (tr && tr.focus) { try { tr.focus(); } catch (e) {} }
    renderCharts(false);
  }

  /* ---------- diagrams (bento, data-driven SVG) ---------- */
  function screenerOn(st) { return !!(st && st.screener && st.screener.available); }
  function findRow(table, needles) {
    if (!table || !table.rows) return null;
    for (var n = 0; n < needles.length; n++) {
      for (var i = 0; i < table.rows.length; i++) {
        var lab = String(table.rows[i].label || '').trim().toLowerCase();
        if (lab.indexOf(needles[n].toLowerCase()) === 0 || lab.indexOf(needles[n].toLowerCase()) > -1) return table.rows[i];
      }
    }
    return null;
  }
  function incomeModel(ov, st, period) {
    var scr = st && st.screener;
    if (scr && scr.available) {
      var tbl = period === 'quarterly' ? scr.incomeQuarterly : scr.incomeAnnual;
      if (tbl && tbl.periods && tbl.periods.length) {
        var sales = findRow(tbl, ['Sales', 'Revenue']), op = findRow(tbl, ['Operating Profit']), net = findRow(tbl, ['Net Profit']), opm = findRow(tbl, ['OPM']);
        var n = Math.min(5, tbl.periods.length);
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
    var W = 640, H = 258, padL = 10, padR = 68, padT = 28, padB = 36;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var vals = [];
    rows.forEach(function (r) { ['revenue', 'operating', 'net'].forEach(function (k) { if (isNum(r[k])) vals.push(r[k]); }); });
    var hi = Math.max.apply(null, vals.concat([0])), lo = Math.min.apply(null, vals.concat([0]));
    if (!hi) hi = 1; if (lo > 0) lo = 0; hi = hi * 1.1;
    var y = function (v) { return padT + (1 - (v - lo) / (hi - lo)) * plotH; };
    var slot = plotW / rows.length, bw = Math.min(24, Math.max(8, slot / 4.6));
    var keys = model.hasOperating ? ['revenue', 'operating', 'net'] : ['revenue', 'net'];
    var fills = { revenue: 'url(#sfdGoldGrad)', operating: 'url(#sfdAmberGrad)', net: 'url(#sfdGreenGrad)' };
    var flat = { revenue: '#B7791F', operating: '#F59E0B', net: '#0F6B4A' };
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Revenue and profit by ' + esc(model.periodLabel === 'quarterly' ? 'quarter' : 'year') + '">' +
      '<defs><linearGradient id="sfdGoldGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#D69A3A"/><stop offset="100%" stop-color="#9C6413"/></linearGradient>' +
      '<linearGradient id="sfdAmberGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F7B63A"/><stop offset="100%" stop-color="#D98C0B"/></linearGradient>' +
      '<linearGradient id="sfdGreenGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E9570"/><stop offset="100%" stop-color="#0B5540"/></linearGradient></defs>';
    for (var g = 0; g <= 3; g++) {
      var gy = Math.round(padT + (plotH * g) / 3) + 0.5, gv = hi - ((hi - lo) * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="var(--sfd-hair-soft)" stroke-width="1" stroke-dasharray="' + (g === 0 ? '0' : '2 4') + '"/>' +
        '<text x="' + (W - 2) + '" y="' + (gy + 3.5) + '" text-anchor="end" font-size="10" fill="var(--sfd-faint)">' + esc(axisFmt(gv, model.unit, model.sym)) + '</text>';
    }
    if (lo < 0) svg += '<line x1="' + padL + '" y1="' + y(0) + '" x2="' + (W - padR) + '" y2="' + y(0) + '" stroke="var(--sfd-muted)" stroke-width="1"/>';
    var zero = y(0), bi = 0;
    rows.forEach(function (r, i) {
      var cx = padL + slot * i + slot / 2;
      var start = cx - (keys.length * bw + (keys.length - 1) * 4) / 2;
      keys.forEach(function (k, j) {
        if (!isNum(r[k])) return;
        var bx = start + j * (bw + 4);
        var top = r[k] >= 0 ? y(r[k]) : zero, bh = Math.abs(y(r[k]) - zero);
        svg += '<rect class="sfd-bar" style="--i:' + (bi++) + '" x="' + bx.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(2, bh).toFixed(1) + '" rx="3.5" fill="' + fills[k] + '" data-flat="' + flat[k] + '"><title>' + esc(rows[i].label + ' · ' + (k === 'revenue' ? 'Revenue' : k === 'operating' ? 'Operating profit' : 'Net profit') + ': ' + valFmt(r[k], model.unit, model.sym)) + '</title></rect>';
      });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10.5" fill="var(--sfd-faint)">' + esc(String(r.label)) + '</text>';
      if (isNum(r.margin)) svg += '<text x="' + cx.toFixed(1) + '" y="' + (padT - 10) + '" text-anchor="middle" font-size="10" font-weight="600" fill="var(--sfd-muted)">' + esc(fmtNum(r.margin, 1) + '%') + '</text>';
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
    var pad = (hi - lo) * 0.14; lo -= pad; hi += pad;
    var W = 640, H = 258, padL = 62, padR = 14, padT = 26, padB = 42, plotW = W - padL - padR, plotH = H - padT - padB;
    var y = function (v) { return padT + (1 - (v - lo) / (hi - lo)) * plotH; };
    var slot = plotW / steps.length, bw = Math.min(62, slot * 0.46);
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cash flow waterfall for ' + esc(model.period) + '">';
    for (var g = 0; g <= 3; g++) {
      var gy = Math.round(padT + (plotH * g) / 3) + 0.5, gv = hi - ((hi - lo) * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="var(--sfd-hair-soft)" stroke-width="1" stroke-dasharray="' + (g === 0 ? '0' : '2 4') + '"/>' +
        '<text x="' + (padL - 8) + '" y="' + (gy + 3.5) + '" text-anchor="end" font-size="10" fill="var(--sfd-faint)">' + esc(axisFmt(gv, model.unit, model.sym)) + '</text>';
    }
    svg += '<line x1="' + padL + '" y1="' + y(0) + '" x2="' + (W - padR) + '" y2="' + y(0) + '" stroke="var(--sfd-muted)" stroke-width="1"/>';
    steps.forEach(function (s, i) {
      var cx = padL + slot * i + slot / 2;
      var top = y(Math.max(s.from, s.to)), bh = Math.abs(y(s.from) - y(s.to));
      var positive = s.value >= 0;
      var fill = s.kind === 'total' ? (positive ? 'url(#sfdGreenGrad)' : '#D61F26') : (positive ? 'url(#sfdGoldGrad)' : '#B7791F');
      if (s.kind === 'delta' && positive) fill = 'url(#sfdGreenGrad)';
      if (s.kind === 'delta' && !positive) fill = 'url(#sfdGoldGrad)';
      svg += '<rect class="sfd-bar" style="--i:' + i + '" x="' + (cx - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(3, bh).toFixed(1) + '" rx="4" fill="' + fill + '"><title>' + esc(s.label + ': ' + valFmt(s.value, model.unit, model.sym)) + '</title></rect>';
      if (i < steps.length - 1) svg += '<line x1="' + (cx + bw / 2).toFixed(1) + '" y1="' + y(s.to).toFixed(1) + '" x2="' + (padL + slot * (i + 1) + slot / 2 - bw / 2).toFixed(1) + '" y2="' + y(s.to).toFixed(1) + '" stroke="var(--sfd-faint)" stroke-width="1" stroke-dasharray="3 3"/>';
      var short = model.unit === 'cr' ? fmtCr(Math.abs(s.value)) : fmtCompact(s.value, model.sym);
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" font-size="10.5" fill="var(--sfd-faint)">' + esc(s.label) + '</text>' +
        '<text x="' + cx.toFixed(1) + '" y="' + Math.max(13, top - 7).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--sfd-muted)">' + esc((s.kind === 'delta' && s.value > 0 ? '+' : '') + (s.value < 0 ? '-' : '') + short) + '</text>';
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
    return { period: 'Latest reported', unit: 'abs', sym: sym, source: 'Yahoo Finance', rows: rows };
  }
  function stackSvg(model) {
    if (!model || !model.rows || !model.rows.length) return '';
    var W = 640, rowH = 48, gap = 30, padT = 8, H = padT + model.rows.length * (rowH + gap) + 8;
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Balance sheet composition">';
    var bi = 0;
    model.rows.forEach(function (r, ri) {
      var total = r.segments.reduce(function (a, s) { return a + (isNum(s.value) && s.value > 0 ? s.value : 0); }, 0);
      var yTop = padT + ri * (rowH + gap);
      svg += '<text x="0" y="' + (yTop + 12) + '" font-size="11.5" font-weight="600" fill="var(--sfd-muted)">' + esc(r.label) + ' · ' + esc(axisFmt(total, model.unit, model.sym)) + '</text>';
      var x = 0, bw = W;
      r.segments.forEach(function (s) {
        if (!isNum(s.value) || s.value <= 0 || !total) return;
        var w = (s.value / total) * bw;
        svg += '<rect class="sfd-barx" style="--i:' + (bi++) + '" x="' + x.toFixed(1) + '" y="' + (yTop + 22) + '" width="' + Math.max(1, w).toFixed(1) + '" height="30" rx="6" fill="' + s.color + '"><title>' + esc(s.label + ': ' + valFmt(s.value, model.unit, model.sym) + ' (' + fmtNum(s.value / total * 100, 1) + '%)') + '</title></rect>';
        if (w > 62) svg += '<text x="' + (x + 9).toFixed(1) + '" y="' + (yTop + 41) + '" font-size="11" font-weight="700" fill="' + (s.color === '#F59E0B' || s.color === '#9CA3AF' || s.color === '#B7791F' ? '#0F1115' : '#FFFFFF') + '">' + esc(fmtNum(s.value / total * 100, 1) + '%') + '</text>';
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
        segs.push({ label: r.label.trim(), value: r.values[p], color: key ? palette[key] : '#64748B', qoq: isNum(qoq[r.label]) ? qoq[r.label] : null });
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
    var W = 640, H = 82, x = 0, bi = 0;
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Shareholding pattern for ' + esc(model.period) + '">';
    model.segments.forEach(function (s) {
      var v = Math.max(0, s.value || 0), w = (v / total) * W;
      if (w <= 0) return;
      svg += '<rect class="sfd-barx" style="--i:' + (bi++) + '" x="' + x.toFixed(1) + '" y="12" width="' + Math.max(1, w).toFixed(1) + '" height="52" rx="9" fill="' + s.color + '"><title>' + esc(s.label + ': ' + fmtNum(v, 2) + '%') + '</title></rect>';
      if (w > 62) svg += '<text x="' + (x + 11).toFixed(1) + '" y="43" font-size="13" font-weight="700" fill="' + (s.color === '#F59E0B' || s.color === '#9CA3AF' || s.color === '#64748B' || s.color === '#B7791F' ? '#0F1115' : '#FFFFFF') + '">' + esc(fmtNum(v, 1) + '%') + '</text>';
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
    var W = 580, H = 312, padL = 40, padR = 16, padT = 18, padB = 38, plotW = W - padL - padR, plotH = H - padT - padB;
    var X = function (v) { return padL + ((v - xlo) / (xhi - xlo)) * plotW; };
    var Y = function (v) { return padT + (1 - (v - ylo) / (yhi - ylo)) * plotH; };
    var peersOnly = pts.filter(function (p) { return !p.self; });
    var med = function (arr) { if (!arr.length) return null; var s = arr.slice().sort(function (a, b) { return a - b; }); var m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    var mx = med(peersOnly.map(function (p) { return p.x; })), my = med(peersOnly.map(function (p) { return p.y; }));
    var svg = '<svg class="sfd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(xLabel + ' versus ' + yLabel + ' scatter plot') + '">';
    for (var g = 0; g <= 3; g++) {
      var gy = Math.round(padT + (plotH * g) / 3) + 0.5, gv = yhi - ((yhi - ylo) * g) / 3;
      var gx = padL + (plotW * g) / 3, gxval = xlo + ((xhi - xlo) * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="var(--sfd-hair-soft)" stroke-width="1"/>' +
        '<text x="' + (padL - 8) + '" y="' + (gy + 3.5) + '" text-anchor="end" font-size="10" fill="var(--sfd-faint)">' + esc(fmtNum(gv, 1)) + '</text>' +
        '<text x="' + gx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10" fill="var(--sfd-faint)">' + esc(fmtNum(gxval, 1)) + '</text>';
    }
    if (isNum(mx)) svg += '<line x1="' + X(mx).toFixed(1) + '" y1="' + padT + '" x2="' + X(mx).toFixed(1) + '" y2="' + (padT + plotH) + '" stroke="var(--sfd-gold)" stroke-width="1.2" stroke-dasharray="4 4" opacity=".7"/>';
    if (isNum(my)) svg += '<line x1="' + padL + '" y1="' + Y(my).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + Y(my).toFixed(1) + '" stroke="var(--sfd-gold)" stroke-width="1.2" stroke-dasharray="4 4" opacity=".7"/>';
    svg += '<text x="' + (W - padR) + '" y="' + (H - 1) + '" text-anchor="end" font-size="10" fill="var(--sfd-faint)">' + esc(xLabel) + '</text><text x="4" y="11" font-size="10" fill="var(--sfd-faint)">' + esc(yLabel) + '</text>';
    var placedLabels = [], di = 0;
    function overlaps(x, y, w, h) {
      for (var q = 0; q < placedLabels.length; q++) { var b = placedLabels[q]; if (x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) return true; }
      return false;
    }
    function tryLabel(text, cx, cy, self) {
      var w = text.length * (self ? 6.2 : 5.4) + 4, h = self ? 12 : 10;
      var cand = [[cx + (self ? 11 : 6), cy + (self ? -9 : 3), 'start'], [cx + 6, cy - 7, 'start'], [cx - 6 - w, cy + 3, 'end'], [cx + 6, cy + 14, 'start']];
      for (var k = 0; k < cand.length; k++) {
        var lx = cand[k][0], ly = cand[k][1];
        if (lx < 2 || lx + w > W - 2 || ly < 10 || ly > H - 4) continue;
        var bx = lx, by = ly - h + 2;
        if (!self && overlaps(bx, by, w, h)) continue;
        placedLabels.push({ x: bx, y: by, w: w, h: h });
        return '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + cand[k][2] + '" font-size="' + (self ? 10.5 : 9.5) + '"' + (self ? ' font-weight="700" fill="var(--sfd-ink)"' : ' fill="var(--sfd-faint)"') + '>' + esc(text) + '</text>';
      }
      return '';
    }
    // dots
    pts.forEach(function (p) {
      var cx = X(p.x), cy = Y(p.y);
      if (p.self) {
        svg += '<circle class="sfd-dot" style="--i:' + (di++) + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="13" fill="var(--sfd-amber-soft)"/><circle class="sfd-dot" style="--i:' + (di++) + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="6.5" fill="#F59E0B" stroke="#0F1115" stroke-width="1.6"><title>' + esc(p.ticker + ' (this company): ' + xLabel + ' ' + fmtNum(p.x, 2) + ', ' + yLabel + ' ' + fmtNum(p.y, 2)) + '</title></circle>';
      } else {
        svg += '<circle class="sfd-dot" style="--i:' + (di++) + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4.4" fill="var(--sfd-gold)" opacity=".78" stroke="var(--sfd-card)" stroke-width="1"><title>' + esc(p.ticker + ': ' + xLabel + ' ' + fmtNum(p.x, 2) + ', ' + yLabel + ' ' + fmtNum(p.y, 2)) + '</title></circle>';
      }
    });
    var ordered = pts.slice().sort(function (a, b) { return (b.self ? 1 : 0) - (a.self ? 1 : 0); });
    ordered.forEach(function (p) { var part = tryLabel(p.ticker, X(p.x), Y(p.y), !!p.self); if (part) svg += part; });
    svg += '</svg>';
    return svg;
  }
  function legendsHtml(items) {
    return '<div class="sfd-legendrow">' + items.map(function (x) { return '<span><i style="background:' + x.color + '"></i>' + esc(x.label) + '</span>'; }).join('') + '</div>';
  }
  function renderDiagramsHtml(ov, st) {
    var sym = symOf(ov);
    var html = '<div class="sfd-bento">';
    // 1. Revenue & profit bridge
    var im = incomeModel(ov, st, ui.earnPeriod);
    html += '<section class="sfd-card sfd-diagram sfd-span7 sfd-rise" style="--d:3" aria-labelledby="sfdRevTitle"><div class="sfd-card-head"><div><div class="sfd-eyebrow">Income trend</div><h3 class="sfd-card-title" id="sfdRevTitle">Revenue &amp; profit bridge</h3><p class="sfd-card-note">' + (im.source === 'Yahoo Finance' ? 'Revenue and net income as reported to Yahoo Finance; operating profit is not in this feed.' : 'Sales, operating profit and net profit from consolidated filings; top labels show operating margin.') + '</p></div>' +
      '<div class="sfd-seg" role="group" aria-label="Income period"><button type="button" data-earn-period="quarterly" aria-pressed="' + (ui.earnPeriod === 'quarterly') + '">Quarterly</button><button type="button" data-earn-period="annual" aria-pressed="' + (ui.earnPeriod === 'annual') + '">Annual</button></div></div>' +
      '<div id="sfdRevChart" class="sfd-dchart">' + revenueSvg(im) + '</div>' +
      legendsHtml(im.hasOperating ? [{ label: 'Revenue', color: '#B7791F' }, { label: 'Operating profit', color: '#F59E0B' }, { label: 'Net profit', color: '#0F6B4A' }] : [{ label: 'Revenue', color: '#B7791F' }, { label: 'Net profit', color: '#0F6B4A' }]) +
      '<div class="sfd-footer-note">Source: ' + esc(im.source) + '. ' + (im.unit === 'cr' ? 'Values in ₹ crore.' : '') + '</div></section>';
    // 2. Shareholding & ownership
    var om = ownershipModel(ov, st);
    var ownInsight = '';
    if (om && om.segments && om.segments.length) {
      var topSeg = om.segments.slice().sort(function (a, b) { return b.value - a.value; })[0];
      var moveSeg = om.segments.filter(function (x) { return x.qoq != null; }).sort(function (a, b) { return Math.abs(b.qoq) - Math.abs(a.qoq); })[0];
      ownInsight = '<div class="sfd-insight"><strong>' + esc(topSeg.label) + '</strong> is the largest holder at ' + esc(fmtNum(topSeg.value, 2)) + '%' + (moveSeg && Math.abs(moveSeg.qoq) >= 0.01 ? ' · biggest QoQ move: <strong>' + esc(moveSeg.label) + ' ' + (moveSeg.qoq > 0 ? '+' : '') + esc(fmtNum(moveSeg.qoq, 2)) + ' pp</strong>' : ' · QoQ split is not in this feed') + '.</div>';
    }
    html += '<section class="sfd-card sfd-diagram sfd-span5 is-warm sfd-rise" style="--d:4" aria-labelledby="sfdOwnTitle"><div class="sfd-card-head"><div><div class="sfd-eyebrow">Ownership</div><h3 class="sfd-card-title" id="sfdOwnTitle">Shareholding pattern</h3><p class="sfd-card-note">' + (om ? (om.source.indexOf('Screener') === 0 ? 'Promoters, FIIs, DIIs, government and public stakes with quarter-over-quarter change (' + esc(om.period) + ').' : 'Promoter/insider, institutional and derived public remainder from Yahoo Finance. FII/DII split and QoQ change need the filings feed, which is unavailable for this symbol.') : 'Shareholding data is not available for this symbol.') + '</p></div></div>' +
      (om ? '<div class="sfd-ownwrap"><div class="sfd-dchart">' + ownershipSvg(om) + '</div><div class="sfd-ownleg">' + om.segments.map(function (s) {
        return '<div class="sfd-ownrow"><span class="lbl"><i class="dot" style="background:' + s.color + '"></i>' + esc(s.label.replace(/\s+$/, '')) + '</span><span class="val"><b>' + esc(fmtNum(s.value, 2) + '%') + '</b>' + (s.qoq != null && Math.abs(s.qoq) >= 0.005 ? '<span class="qoq ' + (s.qoq > 0 ? 'sfd-pos' : 'sfd-neg') + '">' + (s.qoq > 0 ? '▲ +' : '▼ ') + esc(fmtNum(s.qoq, 2)) + ' pp QoQ</span>' : '') + '</span></div>';
      }).join('') + '</div></div>' : '<div class="sfd-empty">Ownership breakdown is not available from the current feeds.</div>') +
      ownInsight + '<div class="sfd-footer-note">Source: ' + esc(om ? om.source : '—') + (om && om.period ? ' · ' + esc(om.period) : '') + '. "Other / public" is a derived remainder when shown from the Yahoo fallback.</div></section>';
    // 3. Cash flow & capital allocation
    var cm = cashModel(ov, st);
    html += '<section class="sfd-card sfd-diagram sfd-span7 sfd-rise" style="--d:5" aria-labelledby="sfdCashTitle"><div class="sfd-card-head"><div><div class="sfd-eyebrow">Cash generation</div><h3 class="sfd-card-title" id="sfdCashTitle">Cash flow &amp; capital allocation</h3><p class="sfd-card-note">' + (cm ? esc(cm.note) : 'Operating cash flow, CapEx and free cash flow are not available for this symbol.') + '</p></div></div>' +
      (cm ? '<div class="sfd-dchart">' + waterfallSvg(cm) + '</div><div class="sfd-kpis">' + kpiHtml('Operating cash flow (TTM)', st && st.cashFlow && st.cashFlow.operatingCashflow != null ? fmtCompact(st.cashFlow.operatingCashflow, sym) : null) + kpiHtml('Free cash flow (TTM)', st && st.cashFlow && st.cashFlow.freeCashflow != null ? fmtCompact(st.cashFlow.freeCashflow, sym) : null) + kpiHtml('Dividend payout (TTM)', ov.dividend && isNum(ov.dividend.payoutRatio) ? fmtPct(ov.dividend.payoutRatio) : null) + '</div><div class="sfd-footer-note">Source: ' + esc(cm.source) + ' · period ' + esc(cm.period) + (cm.unit === 'cr' ? ' · chart in ₹ crore' : '') + '. KPI strip is trailing-twelve-month from Yahoo Finance. Buyback data is not reported in this feed.</div>' : '<div class="sfd-empty">Cash flow history is not available from the current feeds.</div>') + '</section>';
    // 4. Balance sheet & liquidity
    var bm = balanceModel(ov, st);
    var h = (st && st.balance) || {};
    html += '<section class="sfd-card sfd-diagram sfd-span5 is-cool sfd-rise" style="--d:6" aria-labelledby="sfdBalTitle"><div class="sfd-card-head"><div><div class="sfd-eyebrow">Balance sheet</div><h3 class="sfd-card-title" id="sfdBalTitle">Debt, assets &amp; liquidity</h3><p class="sfd-card-note">' + (bm && bm.unit === 'cr' ? 'Composition of liabilities & equity and assets from consolidated filings; KPI strip carries debt, cash and liquidity ratios.' : 'Debt, cash and liquidity ratios from Yahoo Finance. Full balance-sheet line items are not in this feed.') + '</p></div></div>' +
      (bm ? '<div class="sfd-dchart">' + stackSvg(bm) + '</div>' + (bm.rows || []).map(function (r, ri) { return '<div class="sfd-legendrow"><strong>' + esc(ri === 0 ? 'Liabilities & equity:' : 'Assets:') + '</strong>' + r.segments.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.label) + '</span>'; }).join('') + '</div>'; }).join('') : '') +
      '<div class="sfd-kpis">' +
      kpiHtml('Total debt', isNum(h.totalDebt) ? fmtCompact(h.totalDebt, sym) : null) +
      kpiHtml('Cash & equivalents', isNum(h.totalCash) ? fmtCompact(h.totalCash, sym) : null) +
      kpiHtml('Net debt (derived)', isNum(h.netDebt) ? fmtCompact(h.netDebt, sym) : null) +
      kpiHtml('Debt / Equity', isNum(h.debtToEquity) ? fmtNum(h.debtToEquity / 100, 2) + '×' : null) +
      kpiHtml('Current ratio', isNum(h.currentRatio) ? fmtNum(h.currentRatio, 2) : null) +
      kpiHtml('Quick ratio', isNum(h.quickRatio) ? fmtNum(h.quickRatio, 2) : null) + '</div>' +
      '<div class="sfd-footer-note">Source: ' + esc(bm ? bm.source : 'Yahoo Finance') + (bm && bm.unit === 'cr' ? ' · period ' + esc(bm.period) + ' · values in ₹ crore' : '') + '. Net debt is derived as total debt minus total cash.</div></section>';
    // 5. Peer valuation
    var peers = Array.isArray(ov.peers) ? ov.peers : [];
    var selfRow = { symbol: ov.meta.symbol, ticker: ov.meta.ticker, name: ov.meta.name, price: ov.quote.price, changePct: ov.quote.changePct, marketCap: ov.valuation.marketCap, pe: ov.valuation.peTrailing, roe: ov.profitability.roe, evEbitda: ov.valuation.evToEbitda, priceToBook: ov.valuation.priceToBook, self: true };
    var all = [selfRow].concat(peers);
    var withEv = all.filter(function (p) { return isNum(p.pe) && isNum(p.evEbitda) && p.pe > 0; });
    var useEv = withEv.length >= 2;
    var points = all.map(function (p) { return { symbol: p.symbol, ticker: p.ticker, x: p.pe, y: useEv ? p.evEbitda : (isNum(p.roe) ? p.roe * 100 : null), self: !!p.self }; });
    var yLabel = useEv ? 'EV / EBITDA (×)' : 'ROE (%)';
    var sc = peerSvg(points, 'P / E (TTM ×)', yLabel);
    html += '<section class="sfd-card sfd-diagram sfd-span12 sfd-rise" style="--d:7" id="sfdPeerCard" aria-labelledby="sfdPeerTitle"' + (ui.comparePeers ? '' : ' hidden') + '><div class="sfd-card-head"><div><div class="sfd-eyebrow">Peers</div><h3 class="sfd-card-title" id="sfdPeerTitle">Peer valuation comparison</h3><p class="sfd-card-note">' + (peers.length ? 'Same-industry / sector companies from the Nifty 500 universe, ranked by market cap. ' + (useEv ? 'Plot: P/E against EV/EBITDA; dashed lines mark the peer median.' : 'Plot: P/E against ROE; dashed lines mark the peer median.') : 'No same-sector peers found in the Nifty 500 universe for this symbol.') + '</p></div></div>' +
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
  function refreshTab(tab) {
    ui.tab = tab;
    $$('.sfd-tab').forEach(function (b) { var on = b.getAttribute('data-tab') === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    var ov = ui.overview, st = ui.statements;
    $$('.sfd-tabpanel').forEach(function (p) {
      var on = p.id === 'sfdPanel-' + tab;
      p.hidden = !on;
      if (on && ov && st) {
        p.innerHTML = renderPanelContent(tab, ov, st);
        p.classList.remove('sfd-anim-in'); void p.offsetWidth; p.classList.add('sfd-anim-in');
      }
    });
  }
  function bindBody() {
    var body = document.getElementById('sfdBody'); if (!body) return;
    body.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var rangeBtn = t.closest('[data-range]');
      if (rangeBtn) { setRange(rangeBtn.getAttribute('data-range')); return; }
      var fsBtn = t.closest('[data-fs]');
      if (fsBtn) { openFullscreen(); return; }
      var toolBtn = t.closest('[data-tool]');
      if (toolBtn) {
        ui.chartTool = toolBtn.getAttribute('data-tool') || 'cursor';
        $$('[data-tool]').forEach(function (b) { var on = b.getAttribute('data-tool') === ui.chartTool; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        var cv = document.getElementById('sfdChartCanvas');
        if (cv) { cv.classList.toggle('is-drawing', ui.chartTool !== 'cursor'); if (cv._redraw) cv._redraw(null); }
        return;
      }
      var maBtn = t.closest('[data-ma]');
      if (maBtn) {
        var mp = maBtn.getAttribute('data-ma'); ui.ma[mp] = !ui.ma[mp];
        maBtn.classList.toggle('is-on', !!ui.ma[mp]); maBtn.setAttribute('aria-pressed', ui.ma[mp] ? 'true' : 'false');
        renderCharts(false); return;
      }
      var undoBtn = t.closest('[data-draw-undo]');
      if (undoBtn) { var dk = drawKeyOf({ range: ui.range }); var arrU = ui.drawings[dk]; if (arrU && arrU.length) { arrU.pop(); renderCharts(false); } return; }
      var clearBtn = t.closest('[data-draw-clear]');
      if (clearBtn) { var ck = drawKeyOf({ range: ui.range }); if (ui.drawings[ck] && ui.drawings[ck].length) { ui.drawings[ck] = []; renderCharts(false); } return; }
      var modeBtn = t.closest('[data-mode]');
      if (modeBtn) { ui.mode = modeBtn.getAttribute('data-mode'); refreshPulse(); return; }
      var ep = t.closest('[data-earn-period]');
      if (ep) { ui.earnPeriod = ep.getAttribute('data-earn-period'); $$('[data-earn-period]').forEach(function (b) { b.setAttribute('aria-pressed', b === ep ? 'true' : 'false'); }); var box = document.getElementById('sfdRevChart'); if (box && ui.overview) box.innerHTML = revenueSvg(incomeModel(ui.overview, ui.statements, ui.earnPeriod)); return; }
      var tabBtn = t.closest('[data-tab]');
      if (tabBtn) { refreshTab(tabBtn.getAttribute('data-tab')); tabBtn.focus(); return; }
      var wb = t.closest('[data-watch]');
      if (wb && ui.overview) { var on = toggleWatch(ui.overview.meta.symbol); wb.classList.toggle('is-on', on); wb.setAttribute('aria-pressed', on); var sp = wb.querySelector('span'); if (sp) sp.textContent = on ? 'In watchlist' : 'Add to watchlist'; if (ui.srEl) ui.srEl.textContent = on ? 'Added to watchlist' : 'Removed from watchlist'; return; }
      var cp = t.closest('[data-compare-toggle]');
      if (cp) { ui.comparePeers = !ui.comparePeers; cp.classList.toggle('is-on', ui.comparePeers); cp.setAttribute('aria-pressed', ui.comparePeers); var pc = document.getElementById('sfdPeerCard'); if (pc) { pc.hidden = !ui.comparePeers; if (ui.comparePeers && pc.scrollIntoView) pc.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' }); } return; }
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
    if (ui.statements && ui.overview && ui.overview.meta && ui.overview.meta.type === 'equity') {
      var p = document.getElementById('sfdPanel-' + ui.tab);
      if (p) { renderPanelContent(ui.tab, ui.overview, ui.statements); p.classList.add('sfd-anim-in'); }
    }
  }
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    if (!ui.active) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!ui.active) return;
      if (document.getElementById('sfdChartCanvas') && ui.overview) renderCharts(false);
    }, 150);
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
    _charts: { normalizeBars: normalizeBars, drawCandleChart: drawCandleChart, renderCharts: renderCharts, setRange: setRange, openFullscreen: openFullscreen, closeFullscreen: closeFullscreen }, _fs: { open: openFullscreen, close: closeFullscreen }
  };
  install();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
})(typeof window !== 'undefined' ? window : globalThis);
