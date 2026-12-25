/* SaralHelp Markets — stock desk under the heat map (page 17).
   Source: wp/mk-stock-desk.js. R2: media/site/mk-stock-desk.vN.js (immutable; bump every change).
   Search over the instrument snapshot we publish (data/stock-search.json), candles, quote and ratios
   from the per-stock payload (data/stock/<KEY>.json). Tools mirror the index chart above it: interval
   switch, SMA/EMA/Bollinger/volume/RSI, a drawing rail, full screen, crosshair legend.
   The strip under the chart shows the published ratios, not an options chain: NSE's option-chain
   endpoint answers nothing to a plain request and blocks non-Indian IPs, so CE/PE strike rows are
   left out rather than invented. Every number here is read from the snapshot; nothing is modelled.
   dash-markets.js rebuilds #mkBody on every refresh, so mounting is driven by a MutationObserver. */
(function (root) {
  'use strict';
  var doc = root.document;
  var DATA = 'https://saralhelp.com/media/site/data/';
  var LC_URL = 'https://saralhelp.com/media/site/lightweight-charts.v4.2.3.js';
  var RANGES = ['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y', 'MAX'];
  var INDS = [['sma', 'SMA 20 / 50'], ['ema', 'EMA 9 / 21'], ['bb', 'Bollinger 20, 2'], ['vol', 'Volume'], ['rsi', 'RSI 14']];
  var MONO = '"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace';
  var FIB = [0, 0.236, 0.382, 0.5, 0.618, 1];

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

  var S = { key: '', range: '1Y', tool: '', sel: -1, ind: { sma: true, ema: false, bb: false, vol: true, rsi: false } };
  var host = null, el = {}, items = [], byKey = {}, cur = null, chart = null, rsiChart = null, ser = {};
  var draws = [], drag = null, lcP = null, syncLock = false, loaded = false, queued = false, timer = 0, ai = 0, opts = [];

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
    bars.forEach(function (b, i) {
      prev = prev == null ? b[4] : b[4] * k + prev * (1 - k);
      if (i >= n - 1) out.push({ time: b[0], value: prev });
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
  function build() {
    host = doc.createElement('section');
    host.className = 'mkd';
    host.id = 'mkStockDesk';
    host.setAttribute('aria-labelledby', 'mkdTitle');
    host.innerHTML =
      '<div class="mk-sec"><h3 class="mk-h3" id="mkdTitle">Stocks: chart, tools and valuation</h3>' +
      '<span class="mk-note" id="mkdCount">Loading the instrument snapshot\u2026</span></div>' +
      '<div class="mkd-bar">' +
      '<div class="mkd-find"><div class="mkd-inw">' + ICON.find +
      '<input class="mkd-in" id="mkdQ" type="search" role="combobox" aria-expanded="false" aria-controls="mkdList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search a stock by name or ticker">' +
      '</div><ul class="mkd-list" id="mkdList" role="listbox" aria-label="Matching stocks" hidden></ul></div>' +
      '<div class="mkd-quote" id="mkdQuote"><span class="mkd-qstamp">Pick a stock to load its chart.</span></div></div>' +
      '<div class="mkd-ctl"><div class="mk-seg" id="mkdRanges" role="group" aria-label="Interval">' +
      RANGES.map(function (r) { return '<button type="button" class="mk-tf" data-range="' + r + '" aria-pressed="' + (r === S.range) + '">' + r + '</button>'; }).join('') +
      '</div><div class="mk-togs" id="mkdInds">' +
      INDS.map(function (t) { return '<label class="mk-tog"><input type="checkbox" data-ind="' + t[0] + '"' + (S.ind[t[0]] ? ' checked' : '') + '>' + t[1] + '</label>'; }).join('') +
      '</div><div class="mkd-right"><button type="button" class="mkd-fsbtn" id="mkdFull" aria-pressed="false">' + ICON.full + '<span>Full screen</span></button></div></div>' +
      '<div class="mkd-stage" id="mkdStage" tabindex="-1">' +
      '<div class="mkd-fshead" id="mkdFsHead" hidden>' +
      '<span class="mkd-fsname" id="mkdFsName"></span><span class="mkd-fsprice" id="mkdFsPrice"></span>' +
      '<span class="mkd-fsstamp" id="mkdFsStamp"></span>' +
      '<button type="button" class="mkd-fsbtn" id="mkdExit">' + ICON.full + '<span>Exit full screen</span></button></div>' +
      '<div class="mkd-rail" id="mkdRail" role="toolbar" aria-label="Drawing tools"></div>' +
      '<div class="mkd-legend" id="mkdLegend"></div>' +
      '<div class="mkd-chart" id="mkdChart"></div>' +
      '<div class="mkd-rsi" id="mkdRsi" hidden></div></div>' +
      '<div id="mkdVals"></div>' +
      '<p class="mk-note mkd-foot" id="mkdFoot">Prices and ratios are the figures published with each quote \u2014 a Yahoo Finance snapshot refreshed about every 30 minutes and delayed by roughly 15 minutes. The chart is drawn from that same payload in your browser. Ratios are shown where the source reports them and left blank where it does not.</p>' +
      '<p class="mkd-status" id="mkdStatus" role="status" aria-live="polite"></p>';

    el.q = host.querySelector('#mkdQ');
    el.list = host.querySelector('#mkdList');
    el.quote = host.querySelector('#mkdQuote');
    el.ranges = host.querySelector('#mkdRanges');
    el.inds = host.querySelector('#mkdInds');
    el.stage = host.querySelector('#mkdStage');
    el.rail = host.querySelector('#mkdRail');
    el.legend = host.querySelector('#mkdLegend');
    el.chart = host.querySelector('#mkdChart');
    el.rsi = host.querySelector('#mkdRsi');
    el.vals = host.querySelector('#mkdVals');
    el.count = host.querySelector('#mkdCount');
    el.status = host.querySelector('#mkdStatus');
    el.full = host.querySelector('#mkdFull');
    el.fsHead = host.querySelector('#mkdFsHead');
    el.fsName = host.querySelector('#mkdFsName');
    el.fsPrice = host.querySelector('#mkdFsPrice');
    el.fsStamp = host.querySelector('#mkdFsStamp');
    el.exit = host.querySelector('#mkdExit');
    el.foot = host.querySelector('#mkdFoot');

    el.rail.innerHTML = TOOLS.map(function (t) {
      return '<button type="button" class="mkd-tool" data-tool="' + t[0] + '" aria-pressed="' + (S.tool === t[0]) + '" title="' + t[1] + '" aria-label="' + t[1] + '">' + t[2] + '</button>';
    }).join('') + '<span class="mkd-railsep" aria-hidden="true"></span>' +
      '<button type="button" class="mkd-tool" data-act="undo" title="Undo last drawing" aria-label="Undo last drawing">' + ICON.undo + '</button>' +
      '<button type="button" class="mkd-tool" data-act="clear" title="Remove all drawings" aria-label="Remove all drawings">' + ICON.clear + '</button>';

    wire();
    return host;
  }

  /* ---------- search ---------- */
  function rank(list, q) {
    var s = q.trim().toLowerCase();
    if (!s) return list.slice().sort(function (a, b) { return (b.marketCap || 0) - (a.marketCap || 0); }).slice(0, 8);
    var pre = [], mid = [];
    for (var i = 0; i < list.length && pre.length + mid.length < 40; i++) {
      var f = list[i]._f;
      if (f.indexOf(s) < 0) continue;
      (f.indexOf(s) === 0 ? pre : mid).push(list[i]);
    }
    return pre.concat(mid).sort(function (a, b) { return (b.marketCap || 0) - (a.marketCap || 0); }).slice(0, 8);
  }
  function openList() {
    opts = rank(items, el.q.value);
    el.list.innerHTML = opts.length ? opts.map(function (it, i) {
      return '<li role="none"><button type="button" class="mkd-opt" role="option" id="mkdOpt' + i + '" aria-selected="false">' +
        '<span class="mkd-oname">' + esc(it.name) + '</span>' +
        '<span class="mkd-opx">' + esc(price(it.price, it.currency)) + '<span class="mkd-opct ' + cls(it.changePct) + '">' + num(it.changePct) + '%</span></span>' +
        '<span class="mkd-osub">' + esc(it.ticker) + ' \u00b7 ' + esc(it.exchangeLabel || it.exchange || '') + (it.sector ? ' \u00b7 ' + esc(it.sector) : '') + '</span></button></li>';
    }).join('') : '<li role="none"><p class="mkd-onone">No stock in the snapshot matches \u201c' + esc(el.q.value.trim()) + '\u201d.</p></li>';
    el.list.hidden = false;
    el.q.setAttribute('aria-expanded', 'true');
    setActive(0);
  }
  function closeList() {
    el.list.hidden = true;
    el.q.setAttribute('aria-expanded', 'false');
    el.q.removeAttribute('aria-activedescendant');
    ai = 0;
  }
  function setActive(i) {
    if (!opts.length) return;
    ai = (i + opts.length) % opts.length;
    var rows = el.list.querySelectorAll('.mkd-opt');
    for (var k = 0; k < rows.length; k++) {
      var on = k === ai;
      rows[k].setAttribute('aria-selected', String(on));
      if (on) { el.q.setAttribute('aria-activedescendant', rows[k].id); rows[k].scrollIntoView({ block: 'nearest' }); }
    }
  }

  /* ---------- charts ---------- */
  function chartOpts(main) {
    var dark = isDark();
    var grid = dark ? 'rgba(255,255,255,.055)' : 'rgba(15,17,21,.06)';
    var cross = dark ? 'rgba(245,245,247,.34)' : 'rgba(15,17,21,.3)';
    return {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'transparent' }, textColor: dark ? '#8E8E93' : '#86868B', fontFamily: MONO, fontSize: 11, attributionLogo: false },
      grid: { vertLines: { color: grid }, horzLines: { color: grid } },
      rightPriceScale: { borderVisible: false, minimumWidth: 78, scaleMargins: { top: main ? 0.08 : 0.12, bottom: main ? 0.26 : 0.12 } },
      timeScale: { borderVisible: false, timeVisible: S.range === '1D', secondsVisible: false, rightOffset: 3 },
      crosshair: {
        mode: root.LightweightCharts.CrosshairMode.Normal,
        vertLine: { color: cross, width: 1, style: 2, labelBackgroundColor: dark ? '#2A3444' : '#0F1115' },
        horzLine: { color: cross, width: 1, style: 2, labelBackgroundColor: dark ? '#2A3444' : '#0F1115' }
      },
      localization: { locale: 'en-IN', priceFormatter: function (p) { return num(p); } },
      handleScroll: { pressedMouseMove: true, mouseWheel: true, horzTouchDrag: true, vertTouchDrag: false }
    };
  }
  function ink() {
    var d = isDark();
    return { s20: d ? '#D8A63F' : '#B7791F', s50: d ? '#A1A1A6' : '#5B6472', e1: d ? '#7EA2FF' : '#0F3FC4', e2: d ? '#6FD3C9' : '#0A5F63', bb: d ? '#9AA0AA' : '#8E8E93', draw: d ? '#E8E8ED' : '#0F1115', volUp: d ? 'rgba(69,201,155,.55)' : 'rgba(15,107,74,.55)', volDn: d ? 'rgba(255,122,133,.5)' : 'rgba(214,31,38,.5)' };
  }
  function line(c, style) {
    return chart.addLineSeries({ color: c, lineWidth: 1, lineStyle: style || 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
  }
  function destroyCharts() {
    [chart, rsiChart].forEach(function (c) { if (c) { try { c.remove(); } catch (e) {} } });
    chart = rsiChart = null; ser = {};
    if (el.draw && el.draw.parentNode) el.draw.parentNode.removeChild(el.draw);
    el.draw = null;
  }
  function makeCharts() {
    if (!root.LightweightCharts || chart) return;
    var k = ink();
    chart = root.LightweightCharts.createChart(el.chart, chartOpts(true));
    ser.candles = chart.addCandlestickSeries({ upColor: '#0F6B4A', downColor: '#D61F26', borderVisible: false, wickUpColor: '#0F6B4A', wickDownColor: '#D61F26', priceLineStyle: 2 });
    ser.vol = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: S.ind.vol ? 0.8 : 1, bottom: 0 } });
    ser.sma20 = line(k.s20); ser.sma50 = line(k.s50);
    ser.ema9 = line(k.e1); ser.ema21 = line(k.e2);
    ser.bbU = line(k.bb, 2); ser.bbM = line(k.bb, 3); ser.bbL = line(k.bb, 2);

    chart.subscribeCrosshairMove(function (p) {
      var b = p && p.seriesData && p.seriesData.get(ser.candles);
      el.legend.innerHTML = b ? legendLine(b, p.seriesData.get(ser.vol)) : lastLine();
    });
    chart.timeScale().subscribeVisibleLogicalRangeChange(paint);

    el.draw = doc.createElement('canvas');
    el.draw.className = 'mkd-drawcv';
    el.draw.setAttribute('aria-hidden', 'true');
    el.chart.appendChild(el.draw);
  }
  /* The RSI pane is built only while it is switched on (the studio does the same): a chart with zero
     width, which is what a hidden pane gives, reports a nonsense visible range to its twin. */
  function ensureRsi() {
    if (rsiChart || !root.LightweightCharts) return;
    var k = ink();
    rsiChart = root.LightweightCharts.createChart(el.rsi, chartOpts(false));
    ser.rsi = rsiChart.addLineSeries({ color: k.s20, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
    ser.rsi.applyOptions({ autoscaleInfoProvider: function () { return { priceRange: { minValue: 0, maxValue: 100 } }; } });
    [70, 30].forEach(function (lvl) {
      ser.rsi.createPriceLine({ price: lvl, color: lvl > 50 ? 'rgba(214,31,38,.55)' : 'rgba(15,107,74,.55)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: lvl > 50 ? 'OB' : 'OS' });
    });
    rsiChart.timeScale().applyOptions({ visible: false });  // the pane shares the price axis; a second time axis just repeats it
    link(chart, rsiChart);
    link(rsiChart, chart);
    if (chart) { try { rsiChart.timeScale().setVisibleLogicalRange(chart.timeScale().getVisibleLogicalRange()); } catch (e) {} }
  }
  function dropRsi() {
    if (!rsiChart) return;
    try { rsiChart.remove(); } catch (e) {}
    rsiChart = null; ser.rsi = null;
  }
  function same(a, b) {
    return !!a && !!b && Math.abs(a.from - b.from) < 0.001 && Math.abs(a.to - b.to) < 0.001;
  }
  function link(a, b) {
    a.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
      if (!r || syncLock || !b || same(r, b.timeScale().getVisibleLogicalRange())) return;
      syncLock = true;
      try { b.timeScale().setVisibleLogicalRange(r); } catch (e) {}
      syncLock = false;
    });
  }

  function bars() { return (cur && cur.chart && cur.chart.ranges && cur.chart.ranges[S.range]) || []; }
  function legendLine(b, v) {
    return 'O <b>' + num(b.open) + '</b> H <b>' + num(b.high) + '</b> L <b>' + num(b.low) + '</b> C <b>' + num(b.close) + '</b>' +
      (v && v.value ? ' \u00b7 V <b>' + num(v.value, 0) + '</b>' : '') + (cur && cur.meta ? ' \u00b7 ' + esc(cur.meta.ticker || '') : '');
  }
  function lastLine() {
    var b = bars(); var l = b.length ? b[b.length - 1] : null;
    if (!l) return '';
    return 'O <b>' + num(l[1]) + '</b> H <b>' + num(l[2]) + '</b> L <b>' + num(l[3]) + '</b> C <b>' + num(l[4]) + '</b>' +
      (l[5] ? ' \u00b7 V <b>' + num(l[5], 0) + '</b>' : '') + ' \u00b7 ' + esc(S.range) + ' \u00b7 last bar';
  }

  function labelChart(b) {
    if (!b.length) { el.chart.removeAttribute('aria-label'); return; }
    var name = (cur && cur.meta && (cur.meta.name || cur.meta.ticker)) || S.key;
    var first = new Date(b[0][0] * 1000), last = new Date(b[b.length - 1][0] * 1000);
    var fmt = function (d) { return d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }); };
    el.chart.setAttribute('role', 'img');
    el.chart.setAttribute('aria-label', name + ', ' + S.range + ' candlestick chart, ' + b.length + ' bars from ' + fmt(first) + ' to ' + fmt(last) +
      ', last close ' + num(b[b.length - 1][4]) + '. The figures are listed beside the chart.');
  }

  function draw() {
    if (!chart) return;
    var b = bars(), k = ink();
    labelChart(b);
    el.chart.setAttribute('aria-busy', 'false');
    chart.applyOptions({ timeScale: { timeVisible: S.range === '1D' } });
    if (rsiChart) rsiChart.applyOptions({ timeScale: { timeVisible: S.range === '1D' } });
    ser.candles.setData(b.map(function (x) { return { time: x[0], open: x[1], high: x[2], low: x[3], close: x[4] }; }));
    ser.vol.setData(S.ind.vol ? b.map(function (x) { return { time: x[0], value: x[5] || 0, color: x[4] >= x[1] ? k.volUp : k.volDn }; }) : []);
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: S.ind.vol ? 0.8 : 1, bottom: 0 } });
    chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.08, bottom: S.ind.vol ? 0.26 : 0.08 } });
    ser.sma20.setData(S.ind.sma ? sma(b, 20) : []);
    ser.sma50.setData(S.ind.sma ? sma(b, 50) : []);
    ser.ema9.setData(S.ind.ema ? ema(b, 9) : []);
    ser.ema21.setData(S.ind.ema ? ema(b, 21) : []);
    var bb = S.ind.bb ? boll(b, 20, 2) : null;
    ser.bbU.setData(bb ? bb.up : []); ser.bbM.setData(bb ? bb.mid : []); ser.bbL.setData(bb ? bb.lo : []);
    el.rsi.hidden = !S.ind.rsi;
    if (!S.ind.rsi) dropRsi();
    else {
      var rb = rsi(b, 14);
      if (!rb.length) {
        dropRsi();
        el.rsi.innerHTML = '<p class="mkd-empty">RSI 14 needs 15 bars; ' + esc(S.range) + ' has ' + b.length + '. Try 1M or longer.</p>';
      } else {
        var note = el.rsi.querySelector('.mkd-empty');
        if (note) el.rsi.removeChild(note);
        ensureRsi();
        if (ser.rsi) ser.rsi.setData(rb);
      }
    }
    // every range switch re-frames the pane: the previous window belongs to the previous series length
    if (b.length > 160) chart.timeScale().setVisibleLogicalRange({ from: b.length - 160, to: b.length + 4 });
    else chart.timeScale().fitContent();
    el.legend.innerHTML = lastLine();
    root.requestAnimationFrame(paint);
  }

  /* ---------- drawing layer (trend, horizontal, vertical, rectangle, Fibonacci) ---------- */
  function storage() { return 'mkd-draw:' + (cur && cur.meta ? cur.meta.symbol : S.key); }
  function loadDraws() {
    draws = []; S.sel = -1;
    try {
      var raw = root.localStorage.getItem(storage());
      if (raw) draws = (JSON.parse(raw) || []).filter(function (d) { return d && d.a && typeof d.a.l === 'number' && typeof d.a.p === 'number'; });
    } catch (e) {}
  }
  function saveDraws() {
    try {
      if (draws.length) root.localStorage.setItem(storage(), JSON.stringify(draws));
      else root.localStorage.removeItem(storage());
    } catch (e) {}
  }
  function paint() {
    var cv = el.draw;
    if (!cv || !chart || !ser.candles) return;
    var w = cv.clientWidth, h = cv.clientHeight, dpr = root.devicePixelRatio || 1;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!draws.length) return;
    var ts = chart.timeScale(), c = ink().draw;
    draws.forEach(function (d, i) {
      var x1 = ts.logicalToCoordinate(d.a.l), y1 = ser.candles.priceToCoordinate(d.a.p);
      if (x1 == null || y1 == null) return;
      var x2 = d.b ? ts.logicalToCoordinate(d.b.l) : x1, y2 = d.b ? ser.candles.priceToCoordinate(d.b.p) : y1;
      if (x2 == null || y2 == null) return;
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.25;
      if (i === S.sel) { ctx.strokeStyle = '#D8A63F'; ctx.fillStyle = '#D8A63F'; ctx.lineWidth = 1.75; }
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
      if (i === S.sel) {
        [[x1, y1], [x2, y2]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 3.4, 0, Math.PI * 2); ctx.fill(); });
      }
    });
  }
  function toXY(e) {
    var r = el.chart.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    var l = chart.timeScale().coordinateToLogical(x), p = ser.candles.coordinateToPrice(y);
    return l == null || p == null ? null : { l: +l.toFixed(3), p: p, x: x, y: y };
  }
  function segDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, len = dx * dx + dy * dy;
    var t = len ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len)) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function hit(px, py) {
    var ts = chart.timeScale();
    for (var i = draws.length - 1; i >= 0; i--) {
      var d = draws[i];
      var x1 = ts.logicalToCoordinate(d.a.l), y1 = ser.candles.priceToCoordinate(d.a.p);
      if (x1 == null || y1 == null) continue;
      var x2 = d.b ? ts.logicalToCoordinate(d.b.l) : x1, y2 = d.b ? ser.candles.priceToCoordinate(d.b.p) : y1;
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
  function renderQuote() {
    if (!cur) return;
    var Q = cur.quote || {}, M = cur.meta || {}, it = byKey[S.key] || {};
    var ch = Q.change, pct = Q.changePct;
    var state = M.marketState === 'OPEN' ? 'Market open' : (M.marketState ? 'Market ' + String(M.marketState).toLowerCase() : '');
    var stamp = esc(state) + (Q.marketTime ? ' \u00b7 quote ' + esc(ist(Q.marketTime, true)) : '') + (M.asOf ? ' \u00b7 snapshot ' + esc(ist(M.asOf, true)) : '') + ' \u00b7 delayed ' + esc(String(Q.delayedBy || 15)) + ' min';
    el.fsName.textContent = (M.name || it.name || '') + (M.ticker || it.ticker ? ' \u00b7 ' + (M.ticker || it.ticker) : '');
    el.fsPrice.innerHTML = '<span class="' + cls(pct) + '">' + esc(price(Q.price, M.currency || it.currency)) +
      (pct == null ? '' : ' ' + num(pct) + '%') + '</span>';
    el.fsStamp.textContent = stamp;
    el.quote.innerHTML =
      '<div class="mkd-qtop"><span class="mkd-qname">' + esc(M.name || it.name || '') + '</span>' +
      '<span class="mkd-qtick">' + esc(M.ticker || it.ticker || '') + ' \u00b7 ' + esc(M.exchangeLabel || it.exchangeLabel || '') + (M.sector || it.sector ? ' \u00b7 ' + esc(M.sector || it.sector) : '') + '</span></div>' +
      '<div class="mkd-qnum"><span class="mkd-price">' + esc(price(Q.price, M.currency || it.currency)) + '</span>' +
      (ch == null ? '' : '<span class="mkd-delta ' + cls(pct) + '">' + arrow(pct) + esc(price(Math.abs(ch), M.currency || it.currency)) + ' (' + num(Math.abs(pct)) + '%)</span>') +
      '</div>' +
      '<span class="mkd-qstamp">' + stamp + '</span>';
  }
  function cell(label, value, sub) {
    return '<div class="mkd-cell"><div class="mk-clab">' + esc(label) + '</div><div class="mk-cval mk-mono">' + value + '</div>' + (sub ? '<div class="mk-csub">' + esc(sub) + '</div>' : '') + '</div>';
  }
  function renderVals() {
    if (!cur) { el.vals.innerHTML = ''; return; }
    var v = cur.valuation || {}, p = cur.profitability || {}, Q = cur.quote || {}, it = byKey[S.key] || {};
    var r = function (n) { return n == null || !isFinite(n) ? 'Not reported' : num(n); };
    var pc = function (n) { return n == null || !isFinite(n) ? 'Not reported' : num(n * 100) + '%'; };
    el.vals.innerHTML = '<div class="mk-sec"><h3 class="mk-h3" style="font-size:17px">Valuation and quality</h3><span class="mk-note">' + esc(cur.meta && cur.meta.quoteAsOf ? 'quote ' + ist(cur.meta.quoteAsOf) : 'published snapshot') + ' \u00b7 ratios, no options chain</span></div>' +
      '<div class="mkd-stats">' +
      cell('P/E \u00b7 trailing', r(v.peTrailing), 'price \u00f7 trailing earnings a share') +
      cell('P/E \u00b7 forward', r(v.peForward), 'price \u00f7 next-year earnings estimate') +
      cell('EV / EBITDA', r(v.evToEbitda), 'enterprise value \u00f7 operating earnings') +
      cell('Price / book', r(v.priceToBook), 'share price \u00f7 book value a share') +
      cell('Return on equity', pc(p.roe != null ? p.roe : it.roe), 'profit \u00f7 shareholders\u2019 funds') +
      cell('Market cap', crore(Q.marketCap != null ? Q.marketCap : it.marketCap, Q.currency || it.currency), 'at this price') +
      '</div>';
  }

  /* ---------- loading a stock ---------- */
  function applyStock(item) {
    S.key = item.key;
    el.chart.setAttribute('aria-busy', 'true');
    
    json(DATA + 'stock/' + item.key + '.json').then(function (p) {
      if (S.key !== item.key) return;
      cur = p;
      var ranges = (p.chart && p.chart.ranges) || {};
      var usable = RANGES.filter(function (x) { return (ranges[x] || []).length > 1; });
      Array.prototype.forEach.call(el.ranges.querySelectorAll('[data-range]'), function (b) {
        b.disabled = usable.indexOf(b.getAttribute('data-range')) < 0;
      });
      if (usable.indexOf(S.range) < 0) S.range = usable.indexOf('1Y') > -1 ? '1Y' : (usable[usable.length - 1] || '1Y');
      Array.prototype.forEach.call(el.ranges.querySelectorAll('[data-range]'), function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-range') === S.range));
      });
      makeCharts();
      loadDraws();
      renderQuote();
      renderVals();
      draw();
      el.status.textContent = (p.meta && p.meta.name ? p.meta.name : item.name) + ' loaded, ' + S.range + ' chart, ' + bars().length + ' bars.';
    }, function (e) {  // only the fetch: a render fault must not be reported as a missing symbol
      cur = null;
      el.chart.setAttribute('aria-busy', 'false');
      el.quote.innerHTML = '<span class="mkd-qstamp">' + esc(item.name) + ' \u2014 the price history for this symbol could not be loaded right now.</span>';
      el.vals.innerHTML = '';
      el.chart.innerHTML = '<p class="mkd-empty">No published chart for this symbol yet.</p>';
      console.warn('stock desk', e);
    });
  }

  /* ---------- wiring ---------- */
  function wire() {
    el.q.addEventListener('focus', function () { if (el.list.hidden) openList(); });
    el.q.addEventListener('input', function () { openList(); });
    el.q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (el.list.hidden) openList(); else setActive(ai + (e.key === 'ArrowDown' ? 1 : -1));
      } else if (e.key === 'Enter') {
        if (!el.list.hidden && opts[ai]) { e.preventDefault(); pick(opts[ai]); }
      } else if (e.key === 'Escape') {
        if (!el.list.hidden) { e.preventDefault(); e.stopPropagation(); closeList(); }
      }
    });
    el.list.addEventListener('mousedown', function (e) { e.preventDefault(); }); // keep focus in the field
    el.list.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.mkd-opt');
      if (!b) return;
      var i = Array.prototype.indexOf.call(el.list.querySelectorAll('.mkd-opt'), b);
      if (opts[i]) pick(opts[i]);
    });
    doc.addEventListener('pointerdown', function (e) {
      if (el.list.hidden || e.target === el.q || el.list.contains(e.target)) return;
      closeList();
    }, true);
    host.addEventListener('focusout', function (e) {
      if (!el.list.hidden && !host.contains(e.relatedTarget)) closeList();
    });

    el.ranges.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-range]');
      if (!b || b.disabled) return;
      S.range = b.getAttribute('data-range');
      Array.prototype.forEach.call(el.ranges.querySelectorAll('[data-range]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      draw();
    });
    el.inds.addEventListener('change', function (e) {
      var c = e.target.closest && e.target.closest('[data-ind]');
      if (!c) return;
      S.ind[c.getAttribute('data-ind')] = c.checked;
      draw();
    });

    el.rail.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-tool]');
      var a = e.target.closest && e.target.closest('[data-act]');
      if (t) {
        S.tool = t.getAttribute('data-tool');
        Array.prototype.forEach.call(el.rail.querySelectorAll('[data-tool]'), function (x) { x.setAttribute('aria-pressed', String(x === t)); });
        if (S.tool) el.chart.setAttribute('data-tool', S.tool); else { el.chart.removeAttribute('data-tool'); S.sel = -1; paint(); }
        return;
      }
      if (!a) return;
      if (a.getAttribute('data-act') === 'undo') { draws.pop(); S.sel = -1; saveDraws(); paint(); }
      else { draws = []; S.sel = -1; saveDraws(); paint(); }
    });

    el.chart.addEventListener('pointerdown', function (e) {
      if (e.button || !chart || !ser.candles) return;
      var pt = toXY(e);
      if (!pt) return;
      if (S.tool) {
        e.preventDefault(); e.stopPropagation();
        if (S.tool === 'hline' || S.tool === 'vline') {
          draws.push({ t: S.tool, a: { l: pt.l, p: pt.p } });
          S.sel = draws.length - 1; saveDraws(); paint();
          return;
        }
        draws.push({ t: S.tool, a: { l: pt.l, p: pt.p }, b: { l: pt.l, p: pt.p } });
        S.sel = draws.length - 1;
        drag = { idx: draws.length - 1, part: 'b', l0: pt.l, p0: pt.p, a: { l: pt.l, p: pt.p }, b: { l: pt.l, p: pt.p } };
        try { el.chart.setPointerCapture(e.pointerId); } catch (err) {}
        paint();
        return;
      }
      var h = hit(pt.x, pt.y);
      if (!h) { if (S.sel > -1) { S.sel = -1; paint(); } return; }
      e.preventDefault(); e.stopPropagation();
      S.sel = h.i;
      var it = draws[h.i];
      drag = { idx: h.i, part: h.part, l0: pt.l, p0: pt.p, a: { l: it.a.l, p: it.a.p }, b: it.b ? { l: it.b.l, p: it.b.p } : null };
      try { el.chart.setPointerCapture(e.pointerId); } catch (err) {}
      paint();
    }, true);

    el.chart.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var pt = toXY(e);
      if (!pt) return;
      e.preventDefault(); e.stopPropagation();
      var it = draws[drag.idx];
      if (!it) { drag = null; return; }
      var dl = pt.l - drag.l0, dp = pt.p - drag.p0;
      if (drag.part === 'body') {
        it.a = { l: +(drag.a.l + dl).toFixed(3), p: drag.a.p + dp };
        if (drag.b) it.b = { l: +(drag.b.l + dl).toFixed(3), p: drag.b.p + dp };
      } else if (drag.part === 'a') {
        it.a = { l: pt.l, p: pt.p };
      } else {
        it.b = { l: pt.l, p: pt.p };
      }
      paint();
    }, true);

    function endDrag() { if (!drag) return; drag = null; saveDraws(); paint(); }
    root.addEventListener('pointerup', endDrag);
    root.addEventListener('pointercancel', endDrag);
    el.chart.addEventListener('keydown', function (e) {
      if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel > -1) {
        e.preventDefault(); draws.splice(S.sel, 1); S.sel = -1; saveDraws(); paint();
      }
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && el.stage.classList.contains('mkd-fs')) setFull(false);
    });

    el.full.addEventListener('click', function () { setFull(!el.stage.classList.contains('mkd-fs')); });
    el.exit.addEventListener('click', function () { setFull(false); el.full.focus(); });
    el.stage.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && el.stage.classList.contains('mkd-fs')) setFull(false);
    });

    var rt = 0;
    root.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(paint, 140); });
  }

  function setFull(on) {
    var keep = chart ? chart.timeScale().getVisibleLogicalRange() : null;
    el.stage.classList.toggle('mkd-fs', on);
    host.classList.toggle('mkd-full', on);
    doc.documentElement.classList.toggle('mkd-lock', on);
    el.full.querySelector('span').textContent = on ? 'Exit full screen' : 'Full screen';
    el.full.setAttribute('aria-pressed', String(on));
    el.fsHead.hidden = !on;
    if (on) { try { el.exit.focus({ preventScroll: true }); } catch (e) {} }
    setTimeout(function () {
      if (chart && keep) { try { chart.timeScale().setVisibleLogicalRange(keep); } catch (e) {} }
      paint();
    }, 260);
  }

  function pick(item) {
    if (!item) return;
    closeList();
    el.q.value = item.ticker || item.symbol;
    if (item.key === S.key && cur) { draw(); return; }
    S.key = item.key;
    applyStock(item);
  }

  /* ---------- mount + refresh ---------- */
  function loadIndex() {
    return json(DATA + 'stock-search.json').then(function (j) {
      items = ((j && j.items) || []).filter(function (x) { return x && x.key && x.type === 'equity'; });
      items.forEach(function (x) {
        x._f = [x.name, x.ticker, x.symbol, (x.aliases || []).join(' ')].join(' ').toLowerCase();
        byKey[x.key] = x;
      });
      el.count.textContent = items.length + ' listed stocks \u00b7 ' + (j && j.source ? String(j.source).replace(/\s*\(.*\)$/, '') : 'Yahoo Finance') + (j && j.asOf ? ' \u00b7 snapshot ' + ist(j.asOf, true) : '');
      el.q.setAttribute('placeholder', 'Search ' + items.length + ' stocks by name or ticker');
      var first = byKey['RELIANCE.NS'] || items.slice().sort(function (a, b) { return (b.marketCap || 0) - (a.marketCap || 0); })[0];
      if (first && !S.key) { el.q.value = first.ticker || first.symbol; applyStock(first); }
      else if (S.key && byKey[S.key]) { renderQuote(); renderVals(); }
      return items.length;
    }).catch(function (e) {
      el.count.textContent = 'The instrument snapshot did not load.';
      console.warn('stock desk', e);
      return 0;
    });
  }

  function refresh() {
    if (!S.key || doc.visibilityState === 'hidden') return;
    var before = cur && cur.meta ? cur.meta.quoteAsOf : '';
    json(DATA + 'stock/' + S.key + '.json').then(function (p) {
      if (!p || !p.meta || p.meta.key !== S.key) return;
      var after = p.meta && p.meta.quoteAsOf;
      if (after === before) return;
      cur = p;
      renderQuote(); renderVals(); draw();
      el.status.textContent = 'New snapshot received at ' + ist(after, true) + '.';
    }).catch(function () {});
    if (Date.now() - lastIndex > 30 * 60000) { lastIndex = Date.now(); loadIndex(); }
  }
  var lastIndex = Date.now();

  function ensure() {
    var box = doc.getElementById('mkPanels');
    if (!box || !box.parentNode) return;
    if (!host) build();
    if (host.previousElementSibling !== box) box.parentNode.insertBefore(host, box.nextSibling);
    if (!loaded) {
      loaded = true;
      ensureLC().then(loadIndex).then(function () { if (!timer) timer = root.setInterval(refresh, 5 * 60000); }).catch(function (e) { console.warn('stock desk', e); });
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
      if (!host || !chart) return;
      destroyCharts();
      makeCharts();
      loadDraws();
      draw();
    }).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
