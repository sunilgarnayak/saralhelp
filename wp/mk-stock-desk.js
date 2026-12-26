/* SaralHelp Markets — stock desk under the heat map (page 17).
   Source: wp/mk-stock-desk.js. R2: media/site/mk-stock-desk.v14.js (immutable; bump every change).
   Search over the instrument snapshot we publish (data/stock-search.json); quote, ratios and the
   daily candles come from the per-stock payload (data/stock/<KEY>.json). Intraday candles come from
   our own REST proxy (/wp-json/saralhelp/v1/markets/intraday, Groww NSE/BSE cash bars incl. the
   Indian indices): the data feed
   sends no CORS header, so the browser cannot read it directly. The option strip under the chart is
   the live INDEX chain from /wp-json/saralhelp/v1/markets/option-chain: no source we can reach
   publishes a single-stock CE/PE chain, so none is invented. Full screen can hold 1, 2 or 4 charts,
   each with its own symbol, timeframe, indicators and drawings.
   v14 (2026-12-26): valuation section gets the mkd-vhead class for the Apple/Google soft-tile redesign (CSS only; numbers unchanged).
   Every number here is read from a published snapshot; nothing is modelled.
   dash-markets.js rebuilds #mkBody on every refresh, so mounting is driven by a MutationObserver. */
(function (root) {
  'use strict';
  var doc = root.document;
  var DATA = 'https://saralhelp.com/media/site/data/';
  var API_INTRA = 'https://saralhelp.com/wp-json/saralhelp/v1/markets/intraday';
  var API_OPT = 'https://saralhelp.com/wp-json/saralhelp/v1/markets/option-chain';
  var LC_URL = 'https://saralhelp.com/media/site/lightweight-charts.v4.2.3.js';
  var INTRA = ['1m', '3m', '5m', '10m', '15m', '1h', '4h'];
  var DAILY = ['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y', 'MAX'];
  /* The indices ride the same live feed (the proxy maps these names to Groww's index symbols), so a
     reader can open NIFTY 50, Bank NIFTY, Sensex, NIFTY IT or India VIX here as well. No stock payload
     exists for them, so they open on the candles and keep to the intraday timeframes. */
  var INDICES = [
    { key: '^NSEI', name: 'NIFTY 50', ticker: 'NIFTY', type: 'index', exchange: 'NSE', exchangeLabel: 'NSE', currency: 'INR' },
    { key: '^NSEBANK', name: 'Bank NIFTY', ticker: 'BANKNIFTY', type: 'index', exchange: 'NSE', exchangeLabel: 'NSE', currency: 'INR' },
    { key: '^BSESN', name: 'Sensex', ticker: 'SENSEX', type: 'index', exchange: 'BSE', exchangeLabel: 'BSE', currency: 'INR' },
    { key: '^CNXIT', name: 'NIFTY IT', ticker: 'NIFTYIT', type: 'index', exchange: 'NSE', exchangeLabel: 'NSE', currency: 'INR' },
    { key: '^INDIAVIX', name: 'India VIX', ticker: 'INDIAVIX', type: 'index', exchange: 'NSE', exchangeLabel: 'NSE', currency: 'INR' }
  ];
  var ALL = INTRA.concat(DAILY);
  /* Defaults for charts 1-4 in full screen, so a four-chart view opens on four different windows
     instead of four copies of the same one. Each pane's setup is the reader's to change after that. */
  var PANE_TF = ['1D', '1m', '5m', '6M'];
  var INDS = [['sma', 'SMA 20 / 50'], ['ema', 'EMA 9 / 21'], ['bb', 'Bollinger 20, 2'], ['vol', 'Volume'], ['rsi', 'RSI 14']];
  var MONO = '"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace';
  var FIB = [0, 0.236, 0.382, 0.5, 0.618, 1];
  var UNDERS = [['nifty', 'NIFTY 50'], ['nifty-bank', 'NIFTY Bank']];
  /* TradingView is linked, not embedded: their public widget answers "this symbol isn't available
     here" for every NSE symbol and serves BSE end-of-day only (checked 2026-12-25 on NSE:RELIANCE,
     NSE:NIFTY, BSE:RELIANCE, NASDAQ:AAPL, TVC:GOLD, FX_IDC:USDINR). The link opens the reader's own
     TradingView account, where their plan decides how fresh the chart is. */
  var TV_URL = 'https://www.tradingview.com/chart/?symbol=';
  var TV_TF = { '1m': '1', '3m': '3', '5m': '5', '10m': '10', '15m': '15', '1h': '60', '4h': '240' };

  function isIntra(r) { return INTRA.indexOf(r) > -1; }
  function ic(d) { return '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    cursor: ic('<circle cx="10" cy="10" r="3.6"/><path d="M10 1.6v3M10 15.4v3M1.6 10h3M15.4 10h3"/>'),
    trend: ic('<path d="M5.2 14.8L14.8 5.2"/><circle cx="5" cy="15" r="1.6"/><circle cx="15" cy="5" r="1.6"/>'),
    hline: ic('<path d="M4.5 10h11"/><circle cx="3.2" cy="10" r="1.6"/><circle cx="16.8" cy="10" r="1.6"/>'),
    vline: ic('<path d="M10 4.5v11"/><circle cx="10" cy="3.2" r="1.6"/><circle cx="10" cy="16.8" r="1.6"/>'),
    rect: ic('<rect x="4" y="5.5" width="12" height="9" rx="1"/>'),
    fib: ic('<path d="M4 5.5h12M4 9.17h9.5M4 12.83h7M4 14.5h12"/>'),
    undo: ic('<path d="M5 8.5h7.5a3.5 3.5 0 0 1 0 7H9"/><path d="M7.5 5L4 8.5 7.5 12"/>'),
    clear: ic('<path d="M4 6h12M8 6V4.5h4V6M6 6l.6 9.5A1.5 1.5 0 0 0 8.1 17h3.8a1.5 1.5 0 0 0 1.5-1.5L14 6"/>'),
    full: ic('<path d="M8 3.5H3.5V8M12 3.5h4.5V8M8 16.5H3.5V12M12 16.5h4.5V12"/>'),
    find: ic('<circle cx="9" cy="9" r="5.2"/><path d="M12.8 12.8 17 17"/>')
  };
  var TOOLS = [['', 'Cursor', ICON.cursor], ['trend', 'Trend line', ICON.trend], ['hline', 'Horizontal line', ICON.hline],
    ['vline', 'Vertical line', ICON.vline], ['rect', 'Rectangle', ICON.rect], ['fib', 'Fib retracement', ICON.fib]];

  var host = null, el = {}, items = [], byKey = {}, payloads = {}, intraCache = {}, lcP = null, loaded = false, queued = false;
  var panes = [], active = null, layout = 1, timer = 0, liveTimer = 0, optTimer = 0, optUnder = 'nifty', optSeq = 0, lastIndex = Date.now(), tick = 0;

  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function isDark() { return (doc.documentElement.getAttribute('data-theme') || '') === 'dark'; }
  function curSym(cur0) { return ({ INR: '\u20b9', USD: '$', EUR: '\u20ac', GBP: '\u00a3', JPY: '\u00a5' })[cur0] || (cur0 ? cur0 + ' ' : ''); }
  function num(n, d) { return n == null || !isFinite(n) ? '\u2014' : Number(n).toLocaleString('en-IN', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); }
  function price(n, c) { return n == null || !isFinite(n) ? '\u2014' : curSym(c) + num(n); }
  function crore(n, c) {
    if (n == null || !isFinite(n)) return '\u2014';
    if ((c || 'INR') !== 'INR') return curSym(c) + (n >= 1e9 ? num(n / 1e9) + ' bn' : num(n, 0));
    if (n >= 1e12) return '\u20b9' + num(n / 1e12) + ' lakh crore';
    if (n >= 1e7) return '\u20b9' + num(n / 1e7, 0) + ' crore';
    return '\u20b9' + num(n, 0);
  }
  function ist(iso, withTime) {
    var d = new Date(iso); if (isNaN(d.getTime())) return '';
    var o = { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' };
    if (withTime) { o.hour = '2-digit'; o.minute = '2-digit'; o.hour12 = false; } else { o.year = 'numeric'; }
    return d.toLocaleString('en-IN', o) + (withTime ? ' IST' : '');
  }
  function barTime(sec, withTime) {
    var o = { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' };
    if (withTime) { o.hour = '2-digit'; o.minute = '2-digit'; o.hour12 = false; }
    return new Date(sec * 1000).toLocaleString('en-IN', o);
  }
  function cls(v) { return v == null || !isFinite(v) ? '' : (v >= 0 ? 'mkd-up' : 'mkd-dn'); }
  function arrow(v) {
    return v == null || !isFinite(v) ? '' : (v >= 0
      ? '<svg class="mkd-ar" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.6 9 8.6H1z"/></svg>'
      : '<svg class="mkd-ar" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 8.4 1 1.4h8z"/></svg>');
  }
  function json(u) {
    return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function ensureLC() {
    if (root.LightweightCharts) return Promise.resolve();
    if (!lcP) lcP = new Promise(function (res, rej) {
      var sc = doc.createElement('script'); sc.src = LC_URL; sc.async = true;
      sc.onload = function () { res(); }; sc.onerror = function () { rej(new Error('chart engine unavailable')); };
      doc.head.appendChild(sc);
    });
    return lcP;
  }

  /* ---------- indicators (same maths as the index chart, computed in the browser) ---------- */
  function sma(bars, n) {
    var out = [], sum = 0;
    for (var i = 0; i < bars.length; i++) {
      sum += bars[i][4];
      if (i >= n) sum -= bars[i - n][4];
      if (i >= n - 1) out.push({ time: bars[i][0], value: sum / n });
    }
    return out;
  }
  function ema(bars, n) {
    var out = [], k = 2 / (n + 1), prev = null;
    bars.forEach(function (b) {
      prev = prev == null ? b[4] : b[4] * k + prev * (1 - k);
      if (prev != null && bars.indexOf(b) >= n - 1) out.push({ time: b[0], value: prev });
    });
    return out;
  }
  function boll(bars, n, mult) {
    var up = [], mid = [], lo = [];
    for (var i = n - 1; i < bars.length; i++) {
      var m = 0, v = 0, j;
      for (j = i - n + 1; j <= i; j++) m += bars[j][4];
      m /= n;
      for (j = i - n + 1; j <= i; j++) v += Math.pow(bars[j][4] - m, 2);
      var sd = Math.sqrt(v / n);
      up.push({ time: bars[i][0], value: m + mult * sd });
      mid.push({ time: bars[i][0], value: m });
      lo.push({ time: bars[i][0], value: m - mult * sd });
    }
    return { up: up, mid: mid, lo: lo };
  }
  function rsi(bars, n) {
    var out = [], gain = 0, loss = 0, i;
    if (bars.length < n + 1) return out;
    for (i = 1; i <= n; i++) {
      var d = bars[i][4] - bars[i - 1][4];
      if (d >= 0) gain += d; else loss -= d;
    }
    gain /= n; loss /= n;
    out.push({ time: bars[n][0], value: loss === 0 ? 100 : 100 - 100 / (1 + gain / loss) });
    for (i = n + 1; i < bars.length; i++) {
      var ch = bars[i][4] - bars[i - 1][4];
      gain = (gain * (n - 1) + Math.max(ch, 0)) / n;
      loss = (loss * (n - 1) + Math.max(-ch, 0)) / n;
      out.push({ time: bars[i][0], value: loss === 0 ? 100 : 100 - 100 / (1 + gain / loss) });
    }
    return out;
  }

  /* ---------- shell ---------- */
  function chip(p, list, kind) {
    return list.map(function (r) {
      var on = kind === 'range' ? p.range === r : !!p.ind[r];
      if (kind === 'range') return '<button type="button" class="mk-tf" data-range="' + r + '" aria-pressed="' + on + '">' + r + '</button>';
      return '<label class="mk-tog"><input type="checkbox" data-ind="' + r[0] + '"' + (on ? ' checked' : '') + '>' + r[1] + '</label>';
    }).join('');
  }
  function paneHtml(i) {
    return '<div class="mkd-pane" data-i="' + i + '">' +
      '<div class="mkd-phead" hidden>' +
      '<div class="mkd-pfind"><input class="mkd-in mkd-pin" type="search" role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off" spellcheck="false" aria-label="Chart ' + (i + 1) + ' symbol" placeholder="Symbol"></div>' +
      '<span class="mkd-pname"></span>' +
      '<select class="mkd-psel" aria-label="Chart ' + (i + 1) + ' timeframe">' +
      ALL.map(function (r) { return '<option value="' + r + '">' + r + '</option>'; }).join('') + '</select>' +
      '<div class="mkd-pinds">' + chip({ ind: {} }, INDS, 'ind') + '</div>' +
      '</div>' +
      '<div class="mkd-rail" role="toolbar" aria-label="Drawing tools"></div>' +
      '<div class="mkd-legend"></div>' +
      '<div class="mkd-chart"></div>' +
      '<div class="mkd-rsi" hidden></div>' +
      '<p class="mkd-empty" hidden></p></div>';
  }

  function build() {
    host = doc.createElement('section');
    host.className = 'mkd';
    host.id = 'mkStockDesk';
    host.setAttribute('aria-labelledby', 'mkdTitle');
    host.innerHTML =
      '<div class="mk-sec"><h3 class="mk-h3" id="mkdTitle">Stocks: chart, tools and valuation</h3>' +
      '</div>' +
      '<div class="mkd-bar">' +
      '<div class="mkd-find"><div class="mkd-inw">' + ICON.find +
      '<input class="mkd-in" id="mkdQ" type="search" role="combobox" aria-expanded="false" aria-controls="mkdList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search a stock by name or ticker">' +
      '</div><ul class="mkd-list" id="mkdList" role="listbox" aria-label="Matching stocks" hidden></ul></div>' +
      '<div class="mkd-quote" id="mkdQuote"><span class="mkd-qstamp">Pick a stock to load its chart.</span></div></div>' +
      '<div class="mkd-ctl"><div class="mk-seg mkd-segi" id="mkdRanges" role="group" aria-label="Timeframe"></div>' +
      '<span class="mkd-sep" aria-hidden="true"></span>' +
      '<div class="mk-seg mkd-segd" id="mkdRangesD" role="group" aria-label="Daily timeframe"></div>' +
      '<div class="mk-togs" id="mkdInds">' + chip({ ind: { sma: true, vol: true } }, INDS, 'ind') + '</div>' +
      '<div class="mkd-right"><a class="mkd-fsbtn mkd-lnk" id="mkdTvLink" href="https://www.tradingview.com/" target="_blank" rel="noopener">Open on TradingView<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v8M16 4 7 13"/></svg></a>' +
      '<button type="button" class="mkd-fsbtn" id="mkdFull" aria-pressed="false">' + ICON.full + '<span>Full screen</span></button></div></div>' +

      '<div class="mkd-stage" id="mkdStage" tabindex="-1">' +
      '<div class="mkd-fshead" id="mkdFsHead" hidden>' +
      '<span class="mkd-lay" id="mkdLay" role="group" aria-label="Charts on screen">' +
      [1, 2, 4].map(function (n) { return '<button type="button" class="mkd-layb" data-layout="' + n + '" aria-pressed="' + (n === 1) + '">' + n + '</button>'; }).join('') + '</span>' +
      '<span class="mkd-fsname" id="mkdFsName"></span><span class="mkd-fsprice" id="mkdFsPrice"></span>' +
      '<span class="mkd-fsstamp" id="mkdFsStamp"></span>' +
      '<button type="button" class="mkd-fsbtn" id="mkdExit">' + ICON.full + '<span>Exit full screen</span></button></div>' +
      '<div class="mkd-grid" id="mkdGrid" data-layout="1"></div></div>' +

      '<div id="mkdVals"></div>' +

      '<p class="mkd-status" id="mkdStatus" role="status" aria-live="polite"></p>';

    el.q = host.querySelector('#mkdQ');
    el.list = host.querySelector('#mkdList');
    el.quote = host.querySelector('#mkdQuote');
    el.rangesI = host.querySelector('#mkdRanges');
    el.rangesD = host.querySelector('#mkdRangesD');
    el.inds = host.querySelector('#mkdInds');
    el.tvLink = host.querySelector('#mkdTvLink');
    el.stage = host.querySelector('#mkdStage');
    el.grid = host.querySelector('#mkdGrid');
    el.vals = host.querySelector('#mkdVals');
    el.status = host.querySelector('#mkdStatus');
    el.full = host.querySelector('#mkdFull');
    el.fsHead = host.querySelector('#mkdFsHead');
    el.fsName = host.querySelector('#mkdFsName');
    el.fsPrice = host.querySelector('#mkdFsPrice');
    el.fsStamp = host.querySelector('#mkdFsStamp');
    el.exit = host.querySelector('#mkdExit');
    el.lay = host.querySelector('#mkdLay');
    el.opts = host.querySelector('#mkdOpts');
    el.optU = host.querySelector('#mkdOptU');
    el.optRows = host.querySelector('#mkdOptRows');
    el.optStamp = host.querySelector('#mkdOptStamp');

    el.rangesI.innerHTML = chip({ range: '1D' }, INTRA, 'range');
    el.rangesD.innerHTML = chip({ range: '1D' }, DAILY, 'range');

    addPane(0);
    wire();
    return host;
  }

  /* ---------- panes ---------- */
  function addPane(i) {
    var wrap = doc.createElement('div');
    wrap.innerHTML = paneHtml(i);
    var node = wrap.firstChild;
    el.grid.appendChild(node);
    var p = {
      i: i, key: '', range: PANE_TF[i] || '1D', tool: '', sel: -1,
      ind: { sma: i === 0, ema: false, bb: false, vol: i === 0, rsi: false },
      draws: [], drag: null, cur: null, intra: null, said: false
    };
    p.el = {
      node: node,
      head: node.querySelector('.mkd-phead'),
      find: node.querySelector('.mkd-pfind'),
      pin: node.querySelector('.mkd-pin'),
      name: node.querySelector('.mkd-pname'),
      sel: node.querySelector('.mkd-psel'),
      inds: node.querySelector('.mkd-pinds'),
      rail: node.querySelector('.mkd-rail'),
      legend: node.querySelector('.mkd-legend'),
      chart: node.querySelector('.mkd-chart'),
      rsi: node.querySelector('.mkd-rsi'),
      empty: node.querySelector('.mkd-empty')
    };
    p.el.rail.innerHTML = TOOLS.map(function (t) {
      return '<button type="button" class="mkd-tool" data-tool="' + t[0] + '" aria-pressed="false" title="' + t[1] + '" aria-label="' + t[1] + '">' + t[2] + '</button>';
    }).join('') + '<span class="mkd-railsep" aria-hidden="true"></span>' +
      '<button type="button" class="mkd-tool" data-act="undo" title="Undo last drawing" aria-label="Undo last drawing">' + ICON.undo + '</button>' +
      '<button type="button" class="mkd-tool" data-act="clear" title="Remove all drawings" aria-label="Remove all drawings">' + ICON.clear + '</button>';
    p.el.chart.setAttribute('aria-busy', 'false');
    panes.push(p);
    if (!active) active = p;
    wirePane(p);
    return p;
  }

  function activePane() { return active || panes[0]; }

  function setActive(p) {
    if (!p) return;
    active = p;
    panes.forEach(function (x) { x.el.node.classList.toggle('is-active', x === p); });
    syncControls();
    renderQuote(p);
    renderVals(p);
  }

  /* ---------- charts ---------- */
  function chartOpts(showTime) {
    var dark = isDark();
    var grid = dark ? 'rgba(255,255,255,.055)' : 'rgba(15,17,21,.06)';
    var cross = dark ? 'rgba(245,245,247,.34)' : 'rgba(15,17,21,.3)';
    return {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'transparent' }, textColor: dark ? '#8E8E93' : '#86868B', fontFamily: MONO, fontSize: 11, attributionLogo: false },
      grid: { vertLines: { color: grid }, horzLines: { color: grid } },
      rightPriceScale: { borderVisible: false, minimumWidth: 78, scaleMargins: { top: 0.08, bottom: 0.26 } },
      timeScale: { borderVisible: false, timeVisible: !!showTime, secondsVisible: false, rightOffset: 3 },
      crosshair: {
        mode: root.LightweightCharts.CrosshairMode.Normal,
        vertLine: { color: cross, width: 1, style: 2, labelBackgroundColor: dark ? '#2A3444' : '#0F1115' },
        horzLine: { color: cross, width: 1, style: 2, labelBackgroundColor: dark ? '#2A3444' : '#0F1115' }
      },
      localization: { locale: 'en-IN', priceFormatter: function (v) { return num(v); } },
      handleScroll: { pressedMouseMove: true, mouseWheel: true, horzTouchDrag: true, vertTouchDrag: false }
    };
  }
  function ink() {
    var d = isDark();
    return { s20: d ? '#D8A63F' : '#B7791F', s50: d ? '#A1A1A6' : '#5B6472', e1: d ? '#7EA2FF' : '#0F3FC4', e2: d ? '#6FD3C9' : '#0A5F63', bb: d ? '#9AA0AA' : '#8E8E93', draw: d ? '#E8E8ED' : '#0F1115', volUp: d ? 'rgba(69,201,155,.55)' : 'rgba(15,107,74,.55)', volDn: d ? 'rgba(255,122,133,.5)' : 'rgba(214,31,38,.5)' };
  }
  function line(p, c, style) {
    return p.chart.addLineSeries({ color: c, lineWidth: 1, lineStyle: style || 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
  }
  function destroyPaneCharts(p) {
    [p.chart, p.rsiChart].forEach(function (c) { if (c) { try { c.remove(); } catch (e) {} } });
    p.chart = p.rsiChart = null; p.ser = {};
    if (p.draw && p.draw.parentNode) p.draw.parentNode.removeChild(p.draw);
    p.draw = null;
  }
  function makeCharts(p) {
    if (!root.LightweightCharts || p.chart) return;
    var k = ink();
    p.chart = root.LightweightCharts.createChart(p.el.chart, chartOpts(isIntra(p.range) || p.range === '1D'));
    // the drawing layer rides on top of the candles and never takes the pointer: clicks reach the
    // chart's own canvas and bubble to the pane handlers, so there is exactly one hit path
    p.draw = doc.createElement('canvas');
    p.draw.className = 'mkd-drawcv';
    p.draw.setAttribute('aria-hidden', 'true');
    p.el.chart.appendChild(p.draw);
    p.ser = {};
    p.ser.candles = p.chart.addCandlestickSeries({ upColor: '#0F6B4A', downColor: '#D61F26', borderVisible: false, wickUpColor: '#0F6B4A', wickDownColor: '#D61F26', priceLineStyle: 2 });
    p.ser.vol = p.chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
    p.chart.priceScale('vol').applyOptions({ scaleMargins: { top: p.ind.vol ? 0.8 : 1, bottom: 0 } });
    p.ser.sma20 = line(p, k.s20); p.ser.sma50 = line(p, k.s50);
    p.ser.ema9 = line(p, k.e1); p.ser.ema21 = line(p, k.e2);
    p.ser.bbU = line(p, k.bb, 2); p.ser.bbM = line(p, k.bb, 3); p.ser.bbL = line(p, k.bb, 2);

    p.chart.subscribeCrosshairMove(function (pos) {
      var b = pos && pos.seriesData && pos.seriesData.get(p.ser.candles);
      p.el.legend.innerHTML = b ? legendMark(p) + 'O <b>' + num(b.open) + '</b> H <b>' + num(b.high) + '</b> L <b>' + num(b.low) + '</b> C <b>' + num(b.close) + '</b>' +
        (pos.seriesData.get(p.ser.vol) && pos.seriesData.get(p.ser.vol).value ? ' \u00b7 V <b>' + num(pos.seriesData.get(p.ser.vol).value, 0) + '</b>' : '') +
        ' \u00b7 ' + esc(barTime(b.time, isIntra(p.range) || p.range === '1D')) : lastLine(p);
    });
    p.chart.timeScale().subscribeVisibleLogicalRangeChange(function () { paintPane(p); });
    wireChartPointers(p);
  }
  /* The RSI pane is built only while it is switched on (the studio does the same): a chart with zero
     width, which is what a hidden pane gives, reports a nonsense visible range to its twin. */
  function ensureRsi(p) {
    if (p.rsiChart || !root.LightweightCharts || !p.chart) return;
    var k = ink();
    p.rsiChart = root.LightweightCharts.createChart(p.el.rsi, chartOpts(isIntra(p.range) || p.range === '1D'));
    p.ser.rsi = p.rsiChart.addLineSeries({ color: k.s20, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
    p.ser.rsi.applyOptions({ autoscaleInfoProvider: function () { return { priceRange: { minValue: 0, maxValue: 100 } }; } });
    [70, 30].forEach(function (lvl) {
      p.ser.rsi.createPriceLine({ price: lvl, color: lvl > 50 ? 'rgba(214,31,38,.55)' : 'rgba(15,107,74,.55)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: lvl > 50 ? 'OB' : 'OS' });
    });
    p.rsiChart.timeScale().applyOptions({ visible: false });  // the pane shares the price axis; a second time axis just repeats it
    link(p, p.chart, p.rsiChart);
    link(p, p.rsiChart, p.chart);
    try { p.rsiChart.timeScale().setVisibleLogicalRange(p.chart.timeScale().getVisibleLogicalRange()); } catch (e) {}
  }
  function dropRsi(p) {
    if (!p.rsiChart) return;
    try { p.rsiChart.remove(); } catch (e) {}
    p.rsiChart = null; p.ser.rsi = null;
  }
  function same(a, b) { return !!a && !!b && Math.abs(a.from - b.from) < 0.001 && Math.abs(a.to - b.to) < 0.001; }
  function link(p, a, b) {
    a.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
      if (!r || p.syncLock || !b || same(r, b.timeScale().getVisibleLogicalRange())) return;
      p.syncLock = true;
      try { b.timeScale().setVisibleLogicalRange(r); } catch (e) {}
      p.syncLock = false;
    });
  }

  function bars(p) {
    if (isIntra(p.range)) return (p.intra && p.intra.interval === p.range && p.intra.bars) || [];
    var c = p.cur && p.cur.chart && p.cur.chart.ranges;
    return (c && c[p.range]) || [];
  }
  /* The feed's delay is not published anywhere, so the desk shows the facts instead of a promise:
     the newest bar it got and when our proxy fetched it, both in IST. */
  function freshNote(p) {
    if (!isIntra(p.range) || !p.intra || !p.intra.bars.length) return '';
    var last = p.intra.bars[p.intra.bars.length - 1][0] * 1000;
    var got = new Date(p.intra.ltpAt || p.intra.updatedAt).getTime();
    var clock = function (ms) { return new Date(ms).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }); };
    return ' \u00b7 bars to <b>' + esc(clock(last)) + '</b> IST \u00b7 ' + (p.intra.ltpAt ? 'last trade' : 'fetched') + ' <b>' + esc(isFinite(got) ? clock(got) : '?') + '</b> IST' +
      (p.intra.open ? ' \u00b7 market open, ticking every few seconds' : ' \u00b7 market closed') + (p.intra.stale ? ' \u00b7 last good snapshot' : '');
  }

  // Logo tile + symbol/name at the start of the pane legend (cards use the same marks via SHMkMovers).
  function legendMark(p) {
    var M = (p && p.cur && p.cur.meta) || {}, it = (p && byKey[p.key]) || {};
    var tk = String((M.ticker || it.ticker || '') + '').replace(/^\^+/, '').replace(/\.(NS|BO)$/i, '').toUpperCase();
    var name = M.name || it.name || '';
    var mark = '';
    try { if (tk && it.type !== 'index' && root.SHMkMovers && root.SHMkMovers.logoImg) mark = '<span class="mkd-lmark" aria-hidden="true">' + root.SHMkMovers.logoImg(tk, 'mkd-limg') + '</span>'; } catch (e) {}
    if (!mark && !tk && !name) return '';
    return mark + (tk ? '<b class="mkd-ltk">' + esc(tk) + '</b>' : '') + (name && name !== tk ? '<span class="mkd-lname">' + esc(name) + '</span>' : '');
  }
  function lastLine(p) {
    var b = bars(p), l = b.length ? b[b.length - 1] : null;
    if (!l) return '';
    var v = volSeries(b, isIntra(p.range));
    return legendMark(p) + 'O <b>' + num(l[1]) + '</b> H <b>' + num(l[2]) + '</b> L <b>' + num(l[3]) + '</b> C <b>' + num(l[4]) + '</b>' +
      (v.length && v[v.length - 1] ? ' \u00b7 V <b>' + num(v[v.length - 1], 0) + '</b>' : '') + ' \u00b7 ' + esc(p.range) + ' \u00b7 last bar';
  }
  function labelChart(p) {
    var b = bars(p);
    if (!b.length) { p.el.chart.removeAttribute('aria-label'); return; }
    var name = (p.cur && p.cur.meta && (p.cur.meta.name || p.cur.meta.ticker)) || p.key;
    var withTime = isIntra(p.range);
    p.el.chart.setAttribute('role', 'img');
    p.el.chart.setAttribute('aria-label', name + ', ' + p.range + ' candlestick chart, ' + b.length + ' bars from ' +
      barTime(b[0][0], withTime) + ' to ' + barTime(b[b.length - 1][0], withTime) + ', last close ' + num(b[b.length - 1][4]) +
      '. The figures are listed beside the chart.');
  }

  /* The Groww feed puts the session's running total in the volume column, not the bar's own size:
     inside one day it only ever rises (Reliance 1m: 121,702 at 09:15 to 8,845,110 at 15:30, the day's
     volume). The histogram is therefore drawn from the difference; a bar that starts a day keeps its
     own total, and a source that sends per-bar sizes (a value that drops) is used as it comes. */
  function volSeries(b, intra) {
    var out = [], prev = null, day = '';
    b.forEach(function (x) {
      var v = x[5] || 0;
      if (!intra) { out.push(v); return; }
      var d = new Date((x[0] + 19800) * 1000).toISOString().slice(0, 10);
      out.push(d !== day || prev == null || v < prev ? v : v - prev);
      prev = v; day = d;
    });
    return out;
  }

  function drawPane(p) {
    if (!p.chart || !p.ser.candles) return;
    var b = bars(p), k = ink();
    var timed = isIntra(p.range) || p.range === '1D';
    labelChart(p);
    p.el.chart.setAttribute('aria-busy', 'false');
    p.chart.applyOptions({ timeScale: { timeVisible: timed } });
    if (p.rsiChart) p.rsiChart.applyOptions({ timeScale: { timeVisible: timed } });
    var vols = volSeries(b, isIntra(p.range));
    p.ser.candles.setData(b.map(function (x) { return { time: x[0], open: x[1], high: x[2], low: x[3], close: x[4] }; }));
    p.ser.vol.setData(p.ind.vol ? b.map(function (x, i) { return { time: x[0], value: vols[i], color: x[4] >= x[1] ? k.volUp : k.volDn }; }) : []);
    p.chart.priceScale('vol').applyOptions({ scaleMargins: { top: p.ind.vol ? 0.8 : 1, bottom: 0 } });
    p.chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.08, bottom: p.ind.vol ? 0.26 : 0.08 } });
    p.ser.sma20.setData(p.ind.sma ? sma(b, 20) : []);
    p.ser.sma50.setData(p.ind.sma ? sma(b, 50) : []);
    p.ser.ema9.setData(p.ind.ema ? ema(b, 9) : []);
    p.ser.ema21.setData(p.ind.ema ? ema(b, 21) : []);
    var bb = p.ind.bb ? boll(b, 20, 2) : null;
    p.ser.bbU.setData(bb ? bb.up : []); p.ser.bbM.setData(bb ? bb.mid : []); p.ser.bbL.setData(bb ? bb.lo : []);
    p.el.rsi.hidden = !p.ind.rsi;
    if (!p.ind.rsi) dropRsi(p);
    else {
      var rb = rsi(b, 14);
      if (!rb.length) {
        dropRsi(p);
        p.el.rsi.innerHTML = '<p class="mkd-empty">RSI 14 needs 15 bars; ' + esc(p.range) + ' has ' + b.length + '. Try a longer timeframe.</p>';
      } else {
        var note = p.el.rsi.querySelector('.mkd-empty');
        if (note) p.el.rsi.removeChild(note);
        ensureRsi(p);
        if (p.ser.rsi) p.ser.rsi.setData(rb);
      }
    }
    // every timeframe switch re-frames the pane: the previous window belongs to the previous series length
    if (b.length > 160) p.chart.timeScale().setVisibleLogicalRange({ from: b.length - 160, to: b.length + 4 });
    else p.chart.timeScale().fitContent();
    p.el.legend.innerHTML = lastLine(p) + freshNote(p);
    root.requestAnimationFrame(function () { paintPane(p); });
  }

  /* ---------- drawing layer (trend, horizontal, vertical, rectangle, Fibonacci) ---------- */
  function drawKey(p) { return 'mkd-draw:' + (p.key || '') + '|' + p.range; }
  function loadDraws(p) {
    p.draws = []; p.sel = -1;
    try {
      var raw = root.localStorage.getItem(drawKey(p));
      if (raw) p.draws = (JSON.parse(raw) || []).filter(function (d) { return d && d.a && typeof d.a.l === 'number' && typeof d.a.p === 'number'; });
    } catch (e) {}
  }
  function saveDraws(p) {
    try {
      if (p.draws.length) root.localStorage.setItem(drawKey(p), JSON.stringify(p.draws));
      else root.localStorage.removeItem(drawKey(p));
    } catch (e) {}
  }
  function paintPane(p) {
    var cv = p.draw;
    if (!cv || !p.chart || !p.ser.candles) return;
    var w = cv.clientWidth, h = cv.clientHeight, dpr = root.devicePixelRatio || 1;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!p.draws.length) return;
    var ts = p.chart.timeScale(), c = ink().draw;
    p.draws.forEach(function (d, i) {
      var x1 = ts.logicalToCoordinate(d.a.l), y1 = p.ser.candles.priceToCoordinate(d.a.p);
      if (x1 == null || y1 == null) return;
      var x2 = d.b ? ts.logicalToCoordinate(d.b.l) : x1, y2 = d.b ? p.ser.candles.priceToCoordinate(d.b.p) : y1;
      if (x2 == null || y2 == null) return;
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.25;
      if (i === p.sel) { ctx.strokeStyle = '#D8A63F'; ctx.fillStyle = '#D8A63F'; ctx.lineWidth = 1.75; }
      if (d.t === 'hline') {
        ctx.save(); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, y1); ctx.lineTo(w - 78, y1); ctx.stroke(); ctx.restore();
      } else if (d.t === 'vline') {
        ctx.save(); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x1, 0); ctx.lineTo(x1, h); ctx.stroke(); ctx.restore();
      } else if (d.t === 'rect') {
        ctx.globalAlpha = 0.09; ctx.fillRect(x1, y1, x2 - x1, y2 - y1); ctx.globalAlpha = 1;
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      } else if (d.t === 'fib') {
        var hi = Math.max(y1, y2), lo = Math.min(y1, y2), xa = Math.min(x1, x2), xb = Math.max(x1, x2);
        ctx.font = '10px ' + MONO; ctx.textBaseline = 'bottom';
        FIB.forEach(function (lv) {
          var y = lo - (lo - hi) * lv;
          ctx.globalAlpha = lv === 0 || lv === 1 ? 0.8 : 0.45;
          ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xb, y); ctx.stroke();
          ctx.globalAlpha = 1; ctx.fillText(lv.toFixed(3), xb + 4, y);
        });
      } else {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      if (i === p.sel) {
        [[x1, y1], [x2, y2]].forEach(function (pt) { ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.4, 0, Math.PI * 2); ctx.fill(); });
      }
    });
  }
  function toXY(p, e) {
    var r = p.el.chart.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    var l = p.chart.timeScale().coordinateToLogical(x), pr = p.ser.candles.coordinateToPrice(y);
    return l == null || pr == null ? null : { l: +l.toFixed(3), p: pr, x: x, y: y };
  }
  function segDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, len = dx * dx + dy * dy;
    var t = len ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len)) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function hitOf(p, px, py) {
    var ts = p.chart.timeScale();
    for (var i = p.draws.length - 1; i >= 0; i--) {
      var d = p.draws[i];
      var x1 = ts.logicalToCoordinate(d.a.l), y1 = p.ser.candles.priceToCoordinate(d.a.p);
      if (x1 == null || y1 == null) continue;
      var x2 = d.b ? ts.logicalToCoordinate(d.b.l) : x1, y2 = d.b ? p.ser.candles.priceToCoordinate(d.b.p) : y1;
      if (x2 == null || y2 == null) continue;
      if (d.b && Math.hypot(px - x1, py - y1) <= 8) return { i: i, part: 'a' };
      if (d.b && Math.hypot(px - x2, py - y2) <= 8) return { i: i, part: 'b' };
      if (d.t === 'hline' && Math.abs(py - y1) <= 6) return { i: i, part: 'body' };
      if (d.t === 'vline' && Math.abs(px - x1) <= 6) return { i: i, part: 'body' };
      if (d.t === 'rect' || d.t === 'fib') {
        if (px >= Math.min(x1, x2) - 5 && px <= Math.max(x1, x2) + 5 && py >= Math.min(y1, y2) - 5 && py <= Math.max(y1, y2) + 5) return { i: i, part: 'body' };
      } else if (d.t === 'trend' && segDist(px, py, x1, y1, x2, y2) <= 6) return { i: i, part: 'body' };
    }
    return null;
  }

  /* ---------- quote, ratios ---------- */
  function renderQuote(p) {
    p = p || activePane();
    if (!p || !p.cur) return;
    var Q = p.cur.quote || {}, M = p.cur.meta || {}, it = byKey[p.key] || {};
    var ch = Q.change, pct = Q.changePct;
    el.fsName.textContent = (M.name || it.name || '') + (M.ticker || it.ticker ? ' \u00b7 ' + (M.ticker || it.ticker) : '');
    el.fsPrice.innerHTML = '<span class="' + cls(pct) + '">' + esc(price(Q.price, M.currency || it.currency)) +
      (pct == null ? '' : ' ' + num(pct) + '%') + '</span>';
    el.quote.innerHTML =
      '<div class="mkd-qtop"><span class="mkd-qname">' + esc(M.name || it.name || '') + '</span>' +
      '<span class="mkd-qtick">' + esc(M.ticker || it.ticker || '') + ' \u00b7 ' + esc(M.exchangeLabel || it.exchangeLabel || '') + (M.sector || it.sector ? ' \u00b7 ' + esc(M.sector || it.sector) : '') + '</span></div>' +
      '<div class="mkd-qnum"><span class="mkd-price">' + esc(price(Q.price, M.currency || it.currency)) + '</span>' +
      (ch == null ? '' : '<span class="mkd-delta ' + cls(pct) + '">' + arrow(pct) + esc(price(Math.abs(ch), M.currency || it.currency)) + ' (' + num(Math.abs(pct)) + '%)</span>') +
      '</div>';
    var nm = M.name || it.name || '';
    p.el.name.textContent = nm + ' \u00b7 ' + (M.ticker || it.ticker || '');
  }
  function cell(label, value, sub) {
    return '<div class="mkd-cell"><div class="mk-clab">' + esc(label) + '</div><div class="mk-cval mk-mono">' + value + '</div>' + (sub ? '<div class="mk-csub">' + esc(sub) + '</div>' : '') + '</div>';
  }
  function renderVals(p) {
    p = p || activePane();
    if (!p || !p.cur) { el.vals.innerHTML = ''; return; }
    var v = p.cur.valuation || {}, pr = p.cur.profitability || {}, Q = p.cur.quote || {}, it = byKey[p.key] || {};
    var r = function (n) { return n == null || !isFinite(n) ? 'Not reported' : num(n); };
    var pc = function (n) { return n == null || !isFinite(n) ? 'Not reported' : num(n * 100) + '%'; };
    var vcard = function (label, val, sub, kind, cls) {
      var na = val === 'Not reported';
      return '<div class="mkd-vcard' + (cls ? ' ' + cls : '') + '" data-kind="' + kind + '"><span class="mkd-vk">' + esc(label) + '</span><b class="mkd-vv' + (na ? ' is-na' : '') + '">' + esc(val) + '</b><span class="mkd-vs">' + esc(sub) + '</span></div>';
    };
    el.vals.innerHTML = '<div class="mk-sec mkd-vhead"><h3 class="mk-h3">Valuation and quality</h3><span class="mk-note">' + esc(p.cur.meta && p.cur.meta.quoteAsOf ? 'quote ' + ist(p.cur.meta.quoteAsOf) : 'published snapshot') + ' \u00b7 ratios, no options chain</span></div>' +
      '<div class="mkd-vbento">' +
        '<section class="mkd-vpanel mkd-vpanel-main" aria-label="Valuation multiples">' +
          '<div class="mkd-vlabel"><span>Valuation multiples</span></div>' +
          '<div class="mkd-vtiles">' +
            vcard('P/E \u00b7 trailing', r(v.peTrailing), 'Price \u00f7 trailing earnings a share', 'pe', 'is-hero') +
            vcard('P/E \u00b7 forward', r(v.peForward), 'Price \u00f7 next-year earnings estimate', 'pef') +
            vcard('EV / EBITDA', r(v.evToEbitda), 'Enterprise value \u00f7 operating earnings', 'ev') +
            vcard('Price / book', r(v.priceToBook), 'Share price \u00f7 book value a share', 'pb') +
          '</div>' +
        '</section>' +
        '<section class="mkd-vpanel mkd-vpanel-side" aria-label="Returns and size">' +
          '<div class="mkd-vlabel"><span>Returns &amp; size</span></div>' +
          '<div class="mkd-vtiles is-side">' +
            vcard('Return on equity', pc(pr.roe != null ? pr.roe : it.roe), 'Profit \u00f7 shareholders\u2019 funds', 'roe', 'is-quality') +
            vcard('Market cap', crore(Q.marketCap != null ? Q.marketCap : it.marketCap, Q.currency || it.currency), 'At this price', 'mcap', 'is-dark') +
          '</div>' +
        '</section>' +
      '</div>';
  }

  /* ---------- loading a stock ---------- */
  function isIndexPane(p) { var it = p && byKey[p.key]; return !!(it && it.type === 'index'); }
  function applyIndex(p, item) {
    p.key = item.key;
    if (!isIntra(p.range)) p.range = '5m';
    p.cur = { meta: { name: item.name, ticker: item.ticker, currency: item.currency, exchange: item.exchange, exchangeLabel: item.exchangeLabel }, quote: {} };
    payloads[item.key] = p.cur;
    p.el.empty.hidden = true;
    makeCharts(p);
    loadDraws(p);
    syncControls(p);
    el.vals.innerHTML = '';
    renderQuote(p);
    loadIntra(p);
  }
  function applyStock(p, item) {
    if (!p || !item) return;
    if (item.type === 'index') { applyIndex(p, item); return; }
    p.key = item.key;
    p.el.chart.setAttribute('aria-busy', 'true');
    var cached = payloads[item.key];
    var go = cached ? Promise.resolve(cached) : json(DATA + 'stock/' + item.key + '.json').then(function (d) { payloads[item.key] = d; return d; });
    go.then(function (d) {
      if (p.key !== item.key) return;
      p.cur = d;
      p.el.empty.hidden = true;
      makeCharts(p);
      loadDraws(p);
      syncControls(p);
      renderQuote(p);
      renderVals(p);
      if (isIntra(p.range)) loadIntra(p); else drawPane(p);
      if (p === activePane()) el.status.textContent = (d.meta && d.meta.name ? d.meta.name : item.name) + ' loaded, ' + p.range + ' chart.';
    }, function (e) {  // only the fetch: a render fault must not be reported as a missing symbol
      p.cur = null;
      p.el.chart.setAttribute('aria-busy', 'false');
      el.quote.innerHTML = '<span class="mkd-qstamp">' + esc(item.name) + ' \u2014 the price history for this symbol could not be loaded right now.</span>';
      el.vals.innerHTML = '';
      p.el.empty.hidden = false;
      p.el.empty.textContent = 'No published chart for this symbol yet.';
      console.warn('stock desk', e);
    });
  }

  function intraSymbol(p) {
    var M = (p.cur && p.cur.meta) || {};
    var it = byKey[p.key] || {};
    var raw = M.ticker || M.symbol || it.ticker || it.symbol || String(p.key || '').replace(/_([A-Z]{2})$/, '.$1');
    return String(raw).replace(/\.(NS|BO)$/i, '');
  }

  function loadIntra(p, quiet) {
    var sym = intraSymbol(p);
    var ck = sym + '|' + p.range;
    var hit = intraCache[ck];
    p.el.empty.hidden = true;
    if (hit && Date.now() - hit.at < (quiet ? 6000 : 30000)) { useIntra(p, hit.data, ck); return; }
    if (!quiet) {
      p.el.chart.setAttribute('aria-busy', 'true');
      p.el.legend.innerHTML = 'Loading ' + esc(p.range) + ' candles\u2026';
    }
    json(API_INTRA + '?symbol=' + encodeURIComponent(sym) + '&interval=' + encodeURIComponent(p.range))
      .then(function (d) { intraCache[ck] = { at: Date.now(), data: d }; useIntra(p, d, ck); },
        function (e) {
          if (quiet) return; // a tick that fails leaves the chart it already drew
          p.el.chart.setAttribute('aria-busy', 'false');
          dropRsi(p);
          p.el.rsi.hidden = true;
          if (p.ser.candles) p.ser.candles.setData([]);
          p.el.legend.innerHTML = '';
          p.el.empty.hidden = false;
          p.el.empty.textContent = 'Intraday candles for ' + (p.key || 'this symbol') + ' are unavailable right now.'
            + (isIndexPane(p) ? ' Try another timeframe.' : ' Daily timeframes still work.');
          console.warn('stock desk intraday', e);
        });
  }
  function useIntra(p, d, ck) {
    if (intraCache[ck] !== undefined && d !== intraCache[ck].data) return; // a newer request won
    if (d && d.interval && d.interval !== p.range) return; // the reader moved on before this arrived
    var barsArr = (d && d.bars) || [];
    if (!barsArr.length) {
      p.el.chart.setAttribute('aria-busy', 'false');
      dropRsi(p);
      p.el.rsi.hidden = true;
      if (p.ser.candles) p.ser.candles.setData([]);
      p.el.legend.innerHTML = '';
      p.el.empty.hidden = false;
      p.el.empty.textContent = d && d.ok === true
        ? 'The intraday feed does not cover ' + (d.symbol || p.key) + '. Daily timeframes still work.'
        : 'Intraday candles are unavailable right now.';
      return;
    }
    // The live tick of the forming candle, from the last traded price the proxy passes through.
    if (d.marketOpen && d.ltp && d.stale !== true) {
      var mins = p.range === '1h' ? 60 : p.range === '4h' ? 240 : parseInt(p.range, 10) || 1;
      var last = barsArr[barsArr.length - 1];
      var t = last[0] * 1000;
      if (Date.now() >= t + mins * 60000) {
        barsArr.push([Math.floor((t + mins * 60000) / 1000), d.ltp, d.ltp, d.ltp, d.ltp, d.ltpVolume || 0]);
      } else {
        last[4] = d.ltp;
        last[2] = Math.max(last[2], d.ltp);
        last[3] = Math.min(last[3], d.ltp);
        if (d.ltpVolume) last[5] = Math.max(last[5] || 0, d.ltpVolume);
      }
    }
    p.intra = { interval: p.range, bars: barsArr, at: Date.now(), stale: !!d.stale, updatedAt: d.updatedAt || '', open: !!d.marketOpen, ltpAt: d.ltpAt || '' };
    p.el.empty.hidden = true;
    p.el.chart.setAttribute('aria-busy', 'false');
    if (!p.chart) makeCharts(p);
    drawPane(p);
    if (isIndexPane(p)) { p.cur.quote = { price: barsArr[barsArr.length - 1][4] }; renderQuote(p); }
    if (p === activePane()) el.status.textContent = (d.symbol || p.key) + ' ' + p.range + ' chart, ' + barsArr.length + ' bars' + (d.stale ? ', last snapshot' : '') + '.';
  }

  function setRange(p, r) {
    if (!p || ALL.indexOf(r) < 0) return;
    if (!isIntra(r) && isIndexPane(p)) return; // indices are published on the intraday timeframes only
    p.range = r;
    syncControls(p);
    loadDraws(p);
    if (isIntra(r)) loadIntra(p);
    else { p.intra = null; if (p.chart) drawPane(p); }
  }

  /* ---------- TradingView (linked, never embedded) ---------- */
  function tvSymbol(p) {
    var M = (p && p.cur && p.cur.meta) || {}, it = (p && byKey[p.key]) || {};
    var t = String(M.ticker || it.ticker || String((p && p.key) || '').replace(/_([A-Z]{2})$/, '.$1')).replace(/\.(NS|BO)$/i, '');
    if (!t) return '';
    var ex = String(M.exchange || it.exchange || 'NSE').toUpperCase();
    if (ex === 'NS') ex = 'NSE';
    return ex + ':' + t;
  }
  function syncTvLink(p) {
    var s = tvSymbol(p);
    if (!s) return;
    el.tvLink.href = TV_URL + encodeURIComponent(s) + '&interval=' + (TV_TF[p.range] || 'D');
    el.tvLink.setAttribute('aria-label', 'Open ' + s + ' on TradingView in a new tab');
  }

  /* ---------- page controls synced to the active pane ---------- */
  function chipsOn(container, attr, value) {
    if (!container) return;
    Array.prototype.forEach.call(container.querySelectorAll('[' + attr + ']'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute(attr) === value));
    });
  }
  function syncControls(p) {
    p = p || activePane();
    if (!p) return;
    var idx = isIndexPane(p);
    chipsOn(el.rangesI, 'data-range', p.range);
    chipsOn(el.rangesD, 'data-range', p.range);
    if (el.rangesD) el.rangesD.hidden = idx;
    Array.prototype.forEach.call(el.inds.querySelectorAll('[data-ind]'), function (c) { c.checked = !!p.ind[c.getAttribute('data-ind')]; });
    p.el.sel.value = p.range;
    Array.prototype.forEach.call(p.el.sel.options, function (o) { o.disabled = idx && !isIntra(o.value); });
    Array.prototype.forEach.call(p.el.inds.querySelectorAll('[data-ind]'), function (c) { c.checked = !!p.ind[c.getAttribute('data-ind')]; });
    Array.prototype.forEach.call(p.el.rail.querySelectorAll('[data-tool]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-tool') === p.tool));
    });
    if (p.tool) p.el.chart.setAttribute('data-tool', p.tool); else p.el.chart.removeAttribute('data-tool');
    if (p.key && byKey[p.key] && doc.activeElement !== el.q) el.q.value = byKey[p.key].ticker || byKey[p.key].symbol;
    syncTvLink(p);
  }

  /* ---------- search (one wiring per input) ---------- */
  function rank(q) {
    var s = q.trim().toLowerCase();
    if (!s) return items.slice().sort(function (a, b) { return (b.marketCap || 0) - (a.marketCap || 0); }).slice(0, 8);
    var pre = [], mid = [];
    for (var i = 0; i < items.length && pre.length + mid.length < 40; i++) {
      var f = items[i]._f;
      if (f.indexOf(s) < 0) continue;
      (f.indexOf(s) === 0 ? pre : mid).push(items[i]);
    }
    return pre.concat(mid).sort(function (a, b) { return (b.marketCap || 0) - (a.marketCap || 0); }).slice(0, 8);
  }
  function wireSearch(input, list, onPick) {
    var opts = [], ai = 0;
    function render() {
      opts = rank(input.value);
      list.innerHTML = opts.length ? opts.map(function (it, i) {
        return '<li role="none"><button type="button" class="mkd-opt" role="option" id="' + list.id + 'o' + i + '" aria-selected="false">' +
          '<span class="mkd-oname">' + esc(it.name) + '</span>' +
          (it.type === 'index' ? '' : '<span class="mkd-opx">' + esc(price(it.price, it.currency)) + '<span class="mkd-opct ' + cls(it.changePct) + '">' + num(it.changePct) + '%</span></span>') +
          '<span class="mkd-osub">' + esc(it.ticker) + ' \u00b7 ' + esc(it.exchangeLabel || it.exchange || '') + (it.sector ? ' \u00b7 ' + esc(it.sector) : '') + '</span></button></li>';
      }).join('') : '<li role="none"><p class="mkd-onone">No stock in the snapshot matches \u201c' + esc(input.value.trim()) + '\u201d.</p></li>';
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      setActive(0);
    }
    function close() {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      ai = 0;
    }
    function setActive(i) {
      if (!opts.length) { input.removeAttribute('aria-activedescendant'); return; }
      ai = (i + opts.length) % opts.length;
      var rows = list.querySelectorAll('.mkd-opt');
      for (var k = 0; k < rows.length; k++) {
        var on = k === ai;
        rows[k].setAttribute('aria-selected', String(on));
        if (on) { input.setAttribute('aria-activedescendant', rows[k].id); rows[k].scrollIntoView({ block: 'nearest' }); }
      }
    }
    input.addEventListener('focus', function () { if (list.hidden) render(); });
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) render(); else setActive(ai + (e.key === 'ArrowDown' ? 1 : -1));
      } else if (e.key === 'Enter') {
        if (!list.hidden && opts[ai]) { e.preventDefault(); close(); onPick(opts[ai]); }
      } else if (e.key === 'Escape') {
        if (!list.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
      }
    });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); }); // keep focus in the field
    list.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.mkd-opt');
      if (!b) return;
      var i = Array.prototype.indexOf.call(list.querySelectorAll('.mkd-opt'), b);
      if (opts[i]) { close(); onPick(opts[i]); }
    });
    doc.addEventListener('pointerdown', function (e) {
      if (list.hidden || e.target === input || list.contains(e.target)) return;
      close();
    }, true);
    return { close: close };
  }

  /* ---------- wiring ---------- */
  function wirePageControls(p) {
    if (p) return;
    el.rangesI.addEventListener('click', onRangeClick);
    el.rangesD.addEventListener('click', onRangeClick);
    function onRangeClick(e) {
      var b = e.target.closest && e.target.closest('[data-range]');
      if (!b || b.disabled) return;
      setRange(activePane(), b.getAttribute('data-range'));
    }
    el.inds.addEventListener('change', function (e) {
      var c = e.target.closest && e.target.closest('[data-ind]');
      if (!c) return;
      activePane().ind[c.getAttribute('data-ind')] = c.checked;
      drawPane(activePane());
    });
  }

  function wirePane(p) {
    wireSearch(p.el.pin, p.el.find.appendChild(doc.createElement('ul')), function (item) {
      p.el.pin.value = item.ticker || item.symbol;
      applyStock(p, item);
      setActive(p);
    });
    var list = p.el.find.querySelector('ul');
    list.className = 'mkd-list';
    list.id = 'mkdList' + p.i;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Matching stocks');
    list.hidden = true;
    p.el.pin.setAttribute('aria-controls', list.id);

    p.el.sel.addEventListener('change', function () { setRange(p, p.el.sel.value); setActive(p); });
    p.el.inds.addEventListener('change', function (e) {
      var c = e.target.closest && e.target.closest('[data-ind]');
      if (!c) return;
      p.ind[c.getAttribute('data-ind')] = c.checked;
      if (p === activePane()) syncControls(p);
      drawPane(p);
    });
    p.el.rail.addEventListener('click', function (e) {
      setActive(p);
      var t = e.target.closest && e.target.closest('[data-tool]');
      var a = e.target.closest && e.target.closest('[data-act]');
      if (t) {
        p.tool = t.getAttribute('data-tool');
        syncControls(p);
        if (!p.tool) { p.sel = -1; paintPane(p); }
        return;
      }
      if (!a) return;
      if (a.getAttribute('data-act') === 'undo') { p.draws.pop(); p.sel = -1; }
      else { p.draws = []; p.sel = -1; }
      saveDraws(p); paintPane(p);
    });
    p.el.node.addEventListener('pointerdown', function () { setActive(p); }, true);
    p.el.node.addEventListener('focusin', function () { setActive(p); });
    p.el.node.addEventListener('keydown', function (e) {
      if ((e.key === 'Delete' || e.key === 'Backspace') && p.sel > -1) {
        e.preventDefault(); p.draws.splice(p.sel, 1); p.sel = -1; saveDraws(p); paintPane(p);
      }
    });
  }

  function wireChartPointers(p) {
    p.el.chart.addEventListener('pointerdown', function (e) {
      if (e.button || !p.chart || !p.ser.candles) return;
      var pt = toXY(p, e);
      if (!pt) return;
      setActive(p);
      if (p.tool) {
        e.preventDefault(); e.stopPropagation();
        if (p.tool === 'hline' || p.tool === 'vline') {
          p.draws.push({ t: p.tool, a: { l: pt.l, p: pt.p } });
          p.sel = p.draws.length - 1; saveDraws(p); paintPane(p);
          return;
        }
        p.draws.push({ t: p.tool, a: { l: pt.l, p: pt.p }, b: { l: pt.l, p: pt.p } });
        p.sel = p.draws.length - 1;
        p.drag = { idx: p.draws.length - 1, part: 'b', l0: pt.l, p0: pt.p, a: { l: pt.l, p: pt.p }, b: { l: pt.l, p: pt.p } };
        try { p.el.chart.setPointerCapture(e.pointerId); } catch (err) {}
        paintPane(p);
        return;
      }
      var h = hitOf(p, pt.x, pt.y);
      if (!h) { if (p.sel > -1) { p.sel = -1; paintPane(p); } return; }
      e.preventDefault(); e.stopPropagation();
      p.sel = h.i;
      var it = p.draws[h.i];
      p.drag = { idx: h.i, part: h.part, l0: pt.l, p0: pt.p, a: { l: it.a.l, p: it.a.p }, b: it.b ? { l: it.b.l, p: it.b.p } : null };
      try { p.el.chart.setPointerCapture(e.pointerId); } catch (err) {}
      paintPane(p);
    }, true);

    p.el.chart.addEventListener('pointermove', function (e) {
      if (!p.drag) return;
      var pt = toXY(p, e);
      if (!pt) return;
      e.preventDefault(); e.stopPropagation();
      var it = p.draws[p.drag.idx];
      if (!it) { p.drag = null; return; }
      var dl = pt.l - p.drag.l0, dp = pt.p - p.drag.p0;
      if (p.drag.part === 'body') {
        it.a = { l: +(p.drag.a.l + dl).toFixed(3), p: p.drag.a.p + dp };
        if (p.drag.b) it.b = { l: +(p.drag.b.l + dl).toFixed(3), p: p.drag.b.p + dp };
      } else if (p.drag.part === 'a') {
        it.a = { l: pt.l, p: pt.p };
      } else {
        it.b = { l: pt.l, p: pt.p };
      }
      paintPane(p);
    }, true);

    function endDrag() { if (!p.drag) return; p.drag = null; saveDraws(p); paintPane(p); }
    p.el.chart.addEventListener('pointerup', endDrag);
    p.el.chart.addEventListener('pointercancel', endDrag);
    p.el.chart.addEventListener('pointerleave', function () { if (p.drag) { p.drag = null; saveDraws(p); } });
  }

  function wire() {
    wirePageControls();
    wireSearch(el.q, el.list, function (item) {
      el.q.value = item.ticker || item.symbol;
      var p = activePane();
      applyStock(p, item);
    });

    el.full.addEventListener('click', function () { setFull(!el.stage.classList.contains('mkd-fs')); });
    el.exit.addEventListener('click', function () { setFull(false); el.full.focus(); });
    el.stage.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && el.stage.classList.contains('mkd-fs')) setFull(false);
    });
    el.lay.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-layout]');
      if (!b) return;
      setLayout(parseInt(b.getAttribute('data-layout'), 10) || 1);
      var pane = activePane();
      if (pane && pane === panes[0] && layout > 1) {
        try { b.focus(); } catch (err) {}
      }
    });

    if (el.optU) el.optU.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-under]');
      if (!b || b.getAttribute('data-under') === optUnder) return;
      optUnder = b.getAttribute('data-under');
      chipsOn(el.optU, 'data-under', optUnder);
      optSeq++;
      el.optRows.innerHTML = '<tr><td colspan="5" class="mkd-optcell">Loading the live chain\u2026</td></tr>';
      loadOptions();
    });

    var rt = 0;
    root.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { panes.forEach(paintPane); }, 140);
    });
  }

  function setLayout(n) {
    layout = n;
    while (panes.length < n) addPane(panes.length);
    panes.forEach(function (p, i) {
      var show = i < n;
      p.el.node.hidden = !show;
      p.el.head.hidden = n < 2;
    });
    el.grid.setAttribute('data-layout', String(n));
    el.grid.classList.toggle('mkd-multi', n > 1);
    chipsOn(el.lay, 'data-layout', String(n));
    // a pane created in the full-screen grid has no chart yet
    for (var i = 0; i < n; i++) {
      var p = panes[i];
      if (!p.cur) {
        var base = panes[0];
        var it = base && base.key ? byKey[base.key] : (items.length ? items.slice().sort(function (a, b) { return (b.marketCap || 0) - (a.marketCap || 0); })[0] : null);
        if (it) { p.el.pin.value = it.ticker || it.symbol; applyStock(p, it); }
      } else if (!p.chart) { makeCharts(p); if (isIntra(p.range)) loadIntra(p); else drawPane(p); }
    }
    setTimeout(function () { panes.forEach(function (p) { if (p.chart) { try { p.chart.timeScale().fitContent(); } catch (e) {} } paintPane(p); }); }, 200);
  }

  function setFull(on) {
    var keep = panes.map(function (p) { return p.chart ? p.chart.timeScale().getVisibleLogicalRange() : null; });
    el.stage.classList.toggle('mkd-fs', on);
    host.classList.toggle('mkd-full', on);
    doc.documentElement.classList.toggle('mkd-lock', on);
    el.full.querySelector('span').textContent = on ? 'Exit full screen' : 'Full screen';
    el.full.setAttribute('aria-pressed', String(on));
    el.fsHead.hidden = !on;
    if (!on && layout !== 1) setLayout(1);
    if (on) { try { el.exit.focus({ preventScroll: true }); } catch (e) {} }
    setTimeout(function () {
      panes.forEach(function (p, i) {
        if (p.chart && keep[i]) { try { p.chart.timeScale().setVisibleLogicalRange(keep[i]); } catch (e) {} }
        paintPane(p);
      });
    }, 260);
  }

  /* ---------- index options strip (real index chain only) ---------- */
  function optCell(v, isPct) {
    if (v == null || !isFinite(v)) return '<span class="mkd-optna">\u2014</span>';
    return (isPct ? num(v) + '%' : num(v));
  }
  function loadOptions() {
    if (!el.opts) return; // options strip removed by owner (2026-12-25) — no fetch, no render
    var seq = optSeq;
    json(API_OPT + '?underlying=' + encodeURIComponent(optUnder) + '&strikes=7').then(function (d) {
      if (seq !== optSeq) return;
      if (!d || !d.ok || !(d.rows || []).length) { optEmpty(d && d.message ? d.message : 'The live index chain is unavailable right now.'); return; }
      el.opts.hidden = false;
      var u = d.underlying || {};
      el.optStamp.textContent = (u.name || optUnder) + ' ' + (u.ltp == null ? '' : price(u.ltp, 'INR')) +
        (u.changePct == null ? '' : ' ' + num(u.changePct) + '%') +
        (d.expiryLabel ? ' \u00b7 expiry ' + d.expiryLabel : '') + (d.stale ? ' \u00b7 last snapshot' : '') + ' \u00b7 ' + (d.source || 'Groww') + ', NSE';
      el.optRows.innerHTML = d.rows.map(function (r) {
        var ce = r.ce || {}, pe = r.pe || {};
        return '<tr' + (r.atm ? ' class="mkd-atm"' : '') + '>' +
          '<td class="mkd-optltp">' + optCell(ce.ltp) + '</td>' +
          '<td class="mkd-optchg ' + cls(ce.chgPct) + '">' + optCell(ce.chgPct, true) + '</td>' +
          '<th scope="row" class="mkd-optk">' + num(r.strike, 0) + (r.atm ? '<span class="mkd-atmpill">ATM</span>' : '') + '</th>' +
          '<td class="mkd-optchg ' + cls(pe.chgPct) + '">' + optCell(pe.chgPct, true) + '</td>' +
          '<td class="mkd-optltp">' + optCell(pe.ltp) + '</td></tr>';
      }).join('');
    }, function () {
      if (seq !== optSeq) return;
      optEmpty('The live index chain is unavailable right now.');
    });
  }
  function optEmpty(msg) {
    if (!el.opts) return;
    el.opts.hidden = false;
    el.optStamp.textContent = msg;
    el.optRows.innerHTML = '<tr><td colspan="5" class="mkd-optcell">' + esc(msg) + '</td></tr>';
  }

  /* ---------- mount + refresh ---------- */
  function loadIndex() {
    return json(DATA + 'stock-search.json').then(function (j) {
      items = ((j && j.items) || []).filter(function (x) { return x && x.key && x.type === 'equity'; });
      items.forEach(function (x) {
        x._f = [x.name, x.ticker, x.symbol, (x.aliases || []).join(' ')].join(' ').toLowerCase();
        byKey[x.key] = x;
      });
      INDICES.forEach(function (x) {
        x._f = [x.name, x.ticker, x.key].join(' ').toLowerCase();
        byKey[x.key] = x;
        if (items.indexOf(x) < 0) items.push(x);
      });
      el.q.setAttribute('placeholder', 'Search ' + items.length + ' stocks and indices by name or ticker');
      var first = byKey['RELIANCE.NS'] || items.slice().sort(function (a, b) { return (b.marketCap || 0) - (a.marketCap || 0); })[0];
      var p0 = panes[0];
      if (first && p0 && !p0.key) { el.q.value = first.ticker || first.symbol; applyStock(p0, first); }
      else if (p0 && p0.key && byKey[p0.key]) { renderQuote(p0); renderVals(p0); }
      return items.length;
    }).catch(function (e) {
      console.warn('stock desk', e);
      return 0;
    });
  }

  /* The published snapshot behind the quote and ratios changes about every 30 minutes, so it is
     polled every fifth minute; the candles themselves are moved by liveTick. */
  /* NSE trades 09:15 to 15:30 IST, Monday to Friday. The reader's own clock decides whether to ask;
     the payload decides what may be drawn, so a wrong clock costs nothing but a cached request. */
  function nseOpen() {
    var d = new Date(Date.now() + 19800 * 1000);
    var wd = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
    return wd >= 1 && wd <= 5 && m >= 555 && m <= 930;
  }

  /* Every 8 s during the session each visible intraday pane re-reads its candles, which the proxy
     answers from an 8 s cache carrying the live tick, so the forming candle moves instead of
     jumping once a minute. Nothing is shown as loading: a failed tick keeps the drawn chart. */
  function liveTick() {
    if (doc.visibilityState === 'hidden' || !nseOpen()) return;
    panes.forEach(function (q) {
      if (q.el.node.hidden || !q.key || !isIntra(q.range)) return;
      delete intraCache[intraSymbol(q) + '|' + q.range];
      loadIntra(q, true);
    });
  }

  function refresh() {
    if (doc.visibilityState === 'hidden') return;
    var p = activePane();
    if (p && p.key && (++tick % 5 === 0 || !p.cur)) {
      json(DATA + 'stock/' + p.key + '.json').then(function (d) {
        if (!d || !d.meta || d.meta.key !== p.key) return;
        var before = p.cur && p.cur.meta ? p.cur.meta.quoteAsOf : '';
        var after = d.meta.quoteAsOf;
        if (after === before) return;
        payloads[p.key] = d; p.cur = d;
        renderQuote(p); renderVals(p);
        if (!isIntra(p.range)) drawPane(p);
        el.status.textContent = 'New snapshot received at ' + ist(after, true) + '.';
      }).catch(function () {});
    }
    // intraday candles move every minute: refresh every open pane on an intraday timeframe
    panes.forEach(function (q) {
      if (q.el.node.hidden || !q.key || !isIntra(q.range)) return;
      if (q.intra && !q.intra.open) return; // book closed: the source has nothing newer to give
      delete intraCache[intraSymbol(q) + '|' + q.range];
      loadIntra(q);
    });
    if (Date.now() - lastIndex > 30 * 60000) { lastIndex = Date.now(); loadIndex(); }
  }

  function ensure() {
    var box = doc.getElementById('mkPanels');
    if (!box || !box.parentNode) return;
    if (!host) build();
    if (host.previousElementSibling !== box) box.parentNode.insertBefore(host, box.nextSibling);
    if (!loaded) {
      loaded = true;
      ensureLC().then(loadIndex).then(function () {
        loadOptions();
        if (!timer) timer = root.setInterval(refresh, 60000);
        if (!liveTimer) liveTimer = root.setInterval(liveTick, 8000);
        if (!optTimer) optTimer = root.setInterval(function () { if (doc.visibilityState !== 'hidden') loadOptions(); }, 30000);
      }).catch(function (e) { console.warn('stock desk', e); });
    }
  }
  function schedule() {
    if (queued) return;
    queued = true;
    root.requestAnimationFrame(function () { queued = false; ensure(); });
  }
  function boot() {
    schedule();
    if (root.__mkdObs) return;
    root.__mkdObs = new MutationObserver(schedule);
    root.__mkdObs.observe(doc.getElementById('abViews') || doc.body, { childList: true, subtree: true });
    new MutationObserver(function () {
      if (!host || !panes.length) return;
      panes.forEach(function (p) {
        if (!p.chart) return;
        destroyPaneCharts(p);
        makeCharts(p);
        loadDraws(p);
        drawPane(p);
      });
    }).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
