/* SaralHelp - Currency & Crypto desk (Finance -> Markets -> Currency & Crypto).
   Source: wp/currency-desk.js. R2: media/site/currency-desk.v7.js (immutable; bump every change).
   v7 (2026-12-26): time frames replace ranges - per-chart select is 1m/3m/5m/10m/15m/30m/1h/4h/1D/1W
   (1m/5m/15m/30m/1h/1D/1W are Yahoo candles; 3m/10m/4h merge real 1m/5m/60m bars). Default 1h.
   v6 (2026-12-26): every chart in the 4-chart workspace is independent - its own pair/coin search box
   (replaces the old select), its own range select, its own drawing rail and its own studies menu
   (MA 1 / MA 2 periods, Volume); the shared range row now only drives the 1-chart layout.
   v4 (2026-12-27): Stock-Fundamentals-style signal board below the chart (day & 52-week range bars, returns 1W-1Y, facts tiles, related instruments).
   v2 (2026-12-26): body-guard observer re-asserts the Currency & Crypto view if dash-markets' legacy sh-finance-route listener asynchronously paints its old IPOs cards into #mkBody; v1 opened fine from Live Indices but was overwritten when arriving from Commodity.
   v1 (2026-12-26): new sub-tab beside Commodity. Searchable Currency (USDINR, EURINR, GBPINR, JPYINR,
   EURUSD, GBPUSD, USDJPY, AUDUSD, USDCHF, USDCAD, NZDUSD, EURGBP, DXY) and Crypto (BTCUSD, ETHUSD,
   SOLUSD, XRPUSD, DOGEUSD, ADAUSD, BNBUSD, BTCINR, ETHINR, SOLINR) with Live-Indices-style candles
   (Lightweight Charts), MA20/50, drawing rail, metrics tiles, 4-chart comparison overlay, 20 s live
   refresh. Data: Yahoo Finance through the site's /quotes/chart/ proxy; real quotes, no synthesis.
   Hides the NSE option chain while active. Educational data only - not investment advice. */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  if (root.SHCurrencyDesk && root.SHCurrencyDesk._loaded) return;

  var API = 'https://saralhelp.com/quotes/chart/';
  var LC_URL = 'https://saralhelp.com/media/site/lightweight-charts.v4.2.3.js';
  var lcPromise = null;

  var FX_LIST = [
    { id: 'usdinr', short: 'USDINR', name: 'USD / INR', sym: 'USDINR=X', market: 'fx', kind: 'fx', ccy: 'INR', prec: 4, unit: 'per USD', keys: 'usdinr usd inr dollar rupee forex' },
    { id: 'eurinr', short: 'EURINR', name: 'EUR / INR', sym: 'EURINR=X', market: 'fx', kind: 'fx', ccy: 'INR', prec: 4, unit: 'per EUR', keys: 'eurinr euro rupee forex' },
    { id: 'gbinr', short: 'GBPINR', name: 'GBP / INR', sym: 'GBPINR=X', market: 'fx', kind: 'fx', ccy: 'INR', prec: 4, unit: 'per GBP', keys: 'gbpinr pound sterling rupee forex' },
    { id: 'jpyinr', short: 'JPYINR', name: 'JPY / INR', sym: 'JPYINR=X', market: 'fx', kind: 'fx', ccy: 'INR', prec: 4, unit: 'per JPY', keys: 'jpyinr yen rupee forex' },
    { id: 'audinr', short: 'AUDINR', name: 'AUD / INR', sym: 'AUDINR=X', market: 'fx', kind: 'fx', ccy: 'INR', prec: 4, unit: 'per AUD', keys: 'audinr australian dollar rupee forex' },
    { id: 'cadinr', short: 'CADINR', name: 'CAD / INR', sym: 'CADINR=X', market: 'fx', kind: 'fx', ccy: 'INR', prec: 4, unit: 'per CAD', keys: 'cadinr canadian dollar rupee forex' },
    { id: 'eurusd', short: 'EURUSD', name: 'EUR / USD', sym: 'EURUSD=X', market: 'fx', kind: 'fx', ccy: 'USD', prec: 4, unit: 'USD per EUR', keys: 'eurusd euro dollar forex' },
    { id: 'gbpusd', short: 'GBPUSD', name: 'GBP / USD', sym: 'GBPUSD=X', market: 'fx', kind: 'fx', ccy: 'USD', prec: 4, unit: 'USD per GBP', keys: 'gbpusd pound dollar forex' },
    { id: 'usdjpy', short: 'USDJPY', name: 'USD / JPY', sym: 'USDJPY=X', market: 'fx', kind: 'fx', ccy: 'JPY', prec: 3, unit: 'JPY per USD', keys: 'usdjpy dollar yen forex' },
    { id: 'audusd', short: 'AUDUSD', name: 'AUD / USD', sym: 'AUDUSD=X', market: 'fx', kind: 'fx', ccy: 'USD', prec: 4, unit: 'USD per AUD', keys: 'audusd aussie dollar forex' },
    { id: 'usdchf', short: 'USDCHF', name: 'USD / CHF', sym: 'USDCHF=X', market: 'fx', kind: 'fx', ccy: 'CHF', prec: 4, unit: 'CHF per USD', keys: 'usdchf swiss franc forex' },
    { id: 'usdcad', short: 'USDCAD', name: 'USD / CAD', sym: 'USDCAD=X', market: 'fx', kind: 'fx', ccy: 'CAD', prec: 4, unit: 'CAD per USD', keys: 'usdcad canadian dollar forex' },
    { id: 'nzdusd', short: 'NZDUSD', name: 'NZD / USD', sym: 'NZDUSD=X', market: 'fx', kind: 'fx', ccy: 'USD', prec: 4, unit: 'USD per NZD', keys: 'nzdusd kiwi dollar forex' },
    { id: 'eurgbp', short: 'EURGBP', name: 'EUR / GBP', sym: 'EURGBP=X', market: 'fx', kind: 'fx', ccy: 'GBP', prec: 4, unit: 'GBP per EUR', keys: 'eurgbp euro pound forex' },
    { id: 'dxy', short: 'DXY', name: 'US Dollar Index', sym: 'DX-Y.NYB', market: 'fx', kind: 'fx', ccy: null, prec: 3, unit: 'index pts', keys: 'dxy dollar index usdx forex' }
  ];
  var CRYPTO_LIST = [
    { id: 'btcusd', short: 'BTCUSD', name: 'Bitcoin', sym: 'BTC-USD', market: 'crypto', kind: 'crypto', ccy: 'USD', prec: 2, unit: 'per BTC', keys: 'btc btcusd bitcoin crypto' },
    { id: 'ethusd', short: 'ETHUSD', name: 'Ethereum', sym: 'ETH-USD', market: 'crypto', kind: 'crypto', ccy: 'USD', prec: 2, unit: 'per ETH', keys: 'eth ethusd ethereum ether crypto' },
    { id: 'solusd', short: 'SOLUSD', name: 'Solana', sym: 'SOL-USD', market: 'crypto', kind: 'crypto', ccy: 'USD', prec: 2, unit: 'per SOL', keys: 'sol solusd solana crypto' },
    { id: 'xrpusd', short: 'XRPUSD', name: 'XRP', sym: 'XRP-USD', market: 'crypto', kind: 'crypto', ccy: 'USD', prec: 4, unit: 'per XRP', keys: 'xrp xrpusd ripple crypto' },
    { id: 'dogeusd', short: 'DOGEUSD', name: 'Dogecoin', sym: 'DOGE-USD', market: 'crypto', kind: 'crypto', ccy: 'USD', prec: 4, unit: 'per DOGE', keys: 'doge dogeusd dogecoin crypto' },
    { id: 'adausd', short: 'ADAUSD', name: 'Cardano', sym: 'ADA-USD', market: 'crypto', kind: 'crypto', ccy: 'USD', prec: 5, unit: 'per ADA', keys: 'ada adausd cardano crypto' },
    { id: 'bnbusd', short: 'BNBUSD', name: 'BNB', sym: 'BNB-USD', market: 'crypto', kind: 'crypto', ccy: 'USD', prec: 2, unit: 'per BNB', keys: 'bnb bnbusd binance crypto' },
    { id: 'btcinr', short: 'BTCINR', name: 'Bitcoin (INR)', sym: 'BTC-INR', market: 'crypto', kind: 'crypto', ccy: 'INR', prec: 2, unit: 'INR per BTC', keys: 'btc btcinr bitcoin inr rupee crypto' },
    { id: 'ethinr', short: 'ETHINR', name: 'Ethereum (INR)', sym: 'ETH-INR', market: 'crypto', kind: 'crypto', ccy: 'INR', prec: 2, unit: 'INR per ETH', keys: 'eth ethinr ethereum inr rupee crypto' },
    { id: 'solinr', short: 'SOLINR', name: 'Solana (INR)', sym: 'SOL-INR', market: 'crypto', kind: 'crypto', ccy: 'INR', prec: 2, unit: 'INR per SOL', keys: 'sol solinr solana inr rupee crypto' }
  ];
  var ALL = FX_LIST.concat(CRYPTO_LIST);
  var BYID = {}; ALL.forEach(function (x) { BYID[x.id] = x; });
  /* Candle size first, window second. Yahoo serves 1m/5m/15m/30m/60m/1d/1wk directly; 3m, 10m and
     4h are built by merging that interval's own bars, so every candle is real published data. */
  var TFS = [
    { key: '1m', range: '1d', interval: '1m', intraday: true },
    { key: '3m', range: '5d', interval: '1m', agg: 3, intraday: true },
    { key: '5m', range: '5d', interval: '5m', intraday: true },
    { key: '10m', range: '5d', interval: '5m', agg: 2, intraday: true },
    { key: '15m', range: '1mo', interval: '15m', intraday: true },
    { key: '30m', range: '1mo', interval: '30m', intraday: true },
    { key: '1h', range: '3mo', interval: '60m', intraday: true },
    { key: '4h', range: '6mo', interval: '60m', agg: 4, intraday: true },
    { key: '1D', range: '2y', interval: '1d', intraday: false },
    { key: '1W', range: '5y', interval: '1wk', intraday: false }
  ];
  var TF_BY_KEY = {}; TFS.forEach(function (r) { TF_BY_KEY[r.key] = r; });
  var TF_SECONDS = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '60m': 3600, '1d': 86400, '1wk': 604800 };
  function mergeBars(bars, n, base) {
    if (!n || n < 2 || !bars.length || !base) return bars;
    var span = n * base, out = [], cur = null;
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i], t = Math.floor(b.time / span) * span;
      if (!cur || cur.time !== t) { cur = { time: t, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }; out.push(cur); }
      else { if (b.high > cur.high) cur.high = b.high; if (b.low < cur.low) cur.low = b.low; cur.close = b.close; cur.volume += b.volume || 0; }
    }
    return out;
  }

  var state = {
    active: false, view: null, body: null, instId: 'usdinr', mode: 'fx', lastByMode: { fx: 'usdinr', crypto: 'btcusd' },
    rangeKey: '1h', searchOpen: false, searchIndex: 0, searchResults: [], searchQuery: '',
    data: null, cache: {}, timer: 0, lastFsRefresh: 0, tick: 0, fs: null,
    chart: null, candle: null, vol: null, ma20: null, ma50: null, legendData: [], drawings: {}, drawTool: 'cursor', drawDrag: null,
    loading: false, reqSeq: 0, faqReady: false, prevOptionsHidden: null, optionHostObserver: null, docSearchBound: false,
    ma: { 20: true, 50: true }, lastError: '', badgeEl: null, badgeOrig: null
  };

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function isNum(v) { return v != null && v !== '' && isFinite(v); }
  function isDark() { var t = document.documentElement.getAttribute('data-theme'); if (t) return t === 'dark'; return document.documentElement.classList.contains('dark'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function bucket(ms) { return Math.floor(Date.now() / (ms || 20000)); }
  function listForMode(mode) { return mode === 'crypto' ? CRYPTO_LIST : FX_LIST; }
  function currentInst() { return BYID[state.instId] || FX_LIST[0]; }

  function loadLC() {
    if (root.LightweightCharts) return Promise.resolve();
    if (!lcPromise) {
      lcPromise = new Promise(function (res, rej) {
        var sc = document.createElement('script'); sc.src = LC_URL; sc.async = true;
        sc.onload = function () { res(); }; sc.onerror = function () { lcPromise = null; rej(new Error('Chart engine could not be loaded.')); };
        document.head.appendChild(sc);
      });
    }
    return lcPromise;
  }
  function fmtNum(v, prec) { return Number(v).toLocaleString('en-IN', { minimumFractionDigits: prec, maximumFractionDigits: prec }); }
  function fmtPrice(v, inst) {
    if (!isNum(v)) return '\u2014';
    var pre = inst.kind === 'crypto' ? (inst.ccy === 'INR' ? '\u20B9' : '$') : (inst.ccy === 'INR' ? '\u20B9' : '');
    return pre + fmtNum(v, inst.prec);
  }
  function fmtSigned(v, inst) { var s = fmtPrice(Math.abs(v), inst); return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + s; }
  function fmtPct(v) { if (!isNum(v)) return '\u2014'; return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Number(Math.abs(v)).toFixed(2) + '%'; }
  function fmtVol(v) { if (!isNum(v) || v <= 0) return '\u2014'; if (v >= 1e9) return (v / 1e9).toFixed(2) + ' B'; if (v >= 1e7) return (v / 1e7).toFixed(2) + ' Cr'; if (v >= 1e5) return (v / 1e5).toFixed(2) + ' L'; if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K'; return String(Math.round(v)); }
  function istTime(t) { return new Date(t * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function istClock(t) { return new Date((t || Date.now()) * (t ? 1000 : 1)).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }) + ' IST'; }
  function tickLabel(t, type) {
    var o = { timeZone: 'Asia/Kolkata' };
    if (type >= 3) { o.hour = '2-digit'; o.minute = '2-digit'; }
    else if (type === 2) { o.day = 'numeric'; o.month = 'short'; }
    else if (type === 1) { o.month = 'short'; o.year = '2-digit'; }
    else { o.year = 'numeric'; }
    return new Date(t * 1000).toLocaleString('en-IN', o);
  }

  /* ---------------- data (Yahoo via /quotes/chart/) ---------------- */
  function fetchChart(sym, r, bucketMs, tries) {
    var t = bucket(bucketMs || 20000);
    var url = API + encodeURIComponent(sym) + '?range=' + r.range + '&interval=' + r.interval + '&t=' + t;
    tries = tries == null ? 1 : tries;
    return fetch(url, { cache: 'no-store', credentials: 'omit' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (j) {
        var one = j && j.chart && j.chart.result && j.chart.result[0];
        if (!one) { var msg = (j && j.chart && j.chart.error && j.chart.error.description) || 'No chart data'; throw new Error(msg); }
        var ts = one.timestamp || [], q = (one.indicators && one.indicators.quote && one.indicators.quote[0]) || {};
        var bars = [];
        for (var i = 0; i < ts.length; i++) {
          var o = q.open && q.open[i], h = q.high && q.high[i], l = q.low && q.low[i], c = q.close && q.close[i];
          if (!isNum(o) || !isNum(h) || !isNum(l) || !isNum(c)) continue;
          bars.push({ time: ts[i], open: +o, high: +h, low: +l, close: +c, volume: isNum(q.volume && q.volume[i]) ? +q.volume[i] : 0 });
        }
        bars.sort(function (a, b) { return a.time - b.time; });
        return { bars: mergeBars(bars, r.agg, TF_SECONDS[r.interval]), meta: one.meta || {} };
      }).catch(function (e) {
        if (tries > 0) return sleep(700).then(function () { return fetchChart(sym, r, bucketMs, tries - 1); });
        throw e;
      });
  }
  function fetchQuote(sym, bucketMs) {
    var bkt = bucket(bucketMs || 20000);
    var ck = 'quote|' + sym + '|' + bkt;
    if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
    return fetchChart(sym, { key: '5D', range: '5d', interval: '1d' }, bucketMs, 1).then(function (res) {
      var meta = res.meta || {}, bars = res.bars || [];
      var price = meta.regularMarketPrice != null ? +meta.regularMarketPrice : (bars.length ? bars[bars.length - 1].close : null);
      var time = meta.regularMarketTime || (bars.length ? bars[bars.length - 1].time : null);
      var prev = null;
      if (bars.length >= 2) {
        var last = bars[bars.length - 1], prevBar = bars[bars.length - 2];
        var sameDay = false;
        if (time) sameDay = new Date(last.time * 1000).toISOString().slice(0, 10) === new Date(time * 1000).toISOString().slice(0, 10);
        prev = sameDay ? prevBar.close : last.close;
      }
      if (prev == null) prev = meta.previousClose != null ? +meta.previousClose : price;
      var out = { regularMarketPrice: price, previousClose: prev, regularMarketTime: time, dayHigh: meta.regularMarketDayHigh != null ? +meta.regularMarketDayHigh : (bars.length ? bars[bars.length - 1].high : null), dayLow: meta.regularMarketDayLow != null ? +meta.regularMarketDayLow : (bars.length ? bars[bars.length - 1].low : null), volume: bars.length ? bars[bars.length - 1].volume || 0 : 0 };
      state.cache[ck] = out; return out;
    });
  }
  function loadInstrument(inst, rangeKey, bucketMs) {
    var r = TF_BY_KEY[rangeKey] || TF_BY_KEY['1h'];
    var bkt = bucket(bucketMs || 20000);
    var ck = inst.id + '|' + r.key + '|' + bkt;
    if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
    return Promise.all([fetchChart(inst.sym, r, bucketMs), fetchQuote(inst.sym, bucketMs)]).then(function (arr) {
      var res = arr[0], q = arr[1] || {};
      if (!res.bars.length) throw new Error('No price history returned');
      var last = res.bars[res.bars.length - 1];
      var price = q.regularMarketPrice != null ? +q.regularMarketPrice : last.close;
      var prev = q.previousClose != null ? +q.previousClose : (res.bars.length > 1 ? res.bars[res.bars.length - 2].close : price);
      var out = { inst: inst, rangeKey: r.key, range: r, bars: res.bars, price: price, prev: prev, change: price - prev, changePct: prev ? ((price - prev) / prev) * 100 : null, time: q.regularMarketTime || res.meta.regularMarketTime || last.time, dayHigh: q.dayHigh != null ? q.dayHigh : last.high, dayLow: q.dayLow != null ? q.dayLow : last.low, volume: q.volume != null ? q.volume : (last.volume || 0) };
      var keys = Object.keys(state.cache); if (keys.length > 160) keys.slice(0, 70).forEach(function (k) { delete state.cache[k]; });
      state.cache[ck] = out; return out;
    });
  }

  /* ---------------- Lightweight Charts ---------------- */
  function palette() {
    var dark = isDark();
    return {
      dark: dark, up: dark ? '#3FCF8E' : '#0F9D6E', down: dark ? '#FF6B74' : '#E0414D',
      text: dark ? '#9BA1AC' : '#7A8290', grid: dark ? 'rgba(255,255,255,.065)' : 'rgba(15,23,42,.06)',
      cross: dark ? 'rgba(245,247,250,.35)' : 'rgba(15,23,42,.28)', chip: dark ? '#3A3A3C' : '#1D1D1F',
      ma20: '#C98A1B', ma50: dark ? '#8A99AE' : '#6B7A90',
      volUp: dark ? 'rgba(63,207,142,.36)' : 'rgba(15,157,110,.28)', volDown: dark ? 'rgba(255,107,116,.34)' : 'rgba(224,65,77,.24)'
    };
  }
  function makeOptions(inst, intraday, showVol) {
    var p = palette();
    return {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: p.text, fontFamily: '"IBM Plex Mono", ui-monospace, monospace', fontSize: 11, attributionLogo: false },
      grid: { vertLines: { color: p.grid }, horzLines: { color: p.grid } },
      rightPriceScale: { borderVisible: false, minimumWidth: 82, scaleMargins: { top: 0.09, bottom: showVol ? 0.24 : 0.08 } },
      leftPriceScale: { visible: false },
      timeScale: { borderVisible: false, timeVisible: !!intraday, secondsVisible: false, rightOffset: 3, tickMarkFormatter: tickLabel },
      crosshair: { mode: root.LightweightCharts.CrosshairMode.Normal, vertLine: { color: p.cross, width: 1, style: 2, labelBackgroundColor: p.chip }, horzLine: { color: p.cross, width: 1, style: 2, labelBackgroundColor: p.chip } },
      localization: { locale: 'en-IN', timeFormatter: istTime, priceFormatter: function (v) { return fmtPrice(v, inst); } },
      handleScroll: { pressedMouseMove: true, mouseWheel: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true }
    };
  }
  function smaSeries(bars, period) {
    var out = [], sum = 0;
    for (var i = 0; i < bars.length; i++) {
      sum += bars[i].close;
      if (i >= period) sum -= bars[i - period].close;
      if (i >= period - 1) out.push({ time: bars[i].time, value: sum / period });
    }
    return out;
  }
  function candleData(bars) { return bars.map(function (b) { return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }; }); }
  function volData(bars) { var p = palette(); return bars.map(function (b) { return { time: b.time, value: b.volume || 0, color: b.close >= b.open ? p.volUp : p.volDown }; }); }
  function buildChart(host, inst, data) {
    var p = palette(), r = data.range;
    var chart = root.LightweightCharts.createChart(host, makeOptions(inst, r.intraday, true));
    var candle = chart.addCandlestickSeries({
      upColor: p.up, downColor: p.down, borderVisible: false, wickUpColor: p.up, wickDownColor: p.down,
      priceLineColor: p.dark ? 'rgba(245,247,250,.4)' : 'rgba(15,17,21,.32)', priceLineStyle: 2,
      priceFormat: { type: 'price', precision: inst.prec, minMove: 1 / Math.pow(10, inst.prec) }
    });
    var vol = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.80, bottom: 0 } });
    var ma20 = chart.addLineSeries({ color: p.ma20, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    var ma50 = chart.addLineSeries({ color: p.ma50, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    candle.setData(candleData(data.bars)); vol.setData(volData(data.bars));
    ma20.setData(smaSeries(data.bars, 20)); ma50.setData(smaSeries(data.bars, 50));
    if (data.bars.length > 300) chart.timeScale().setVisibleLogicalRange({ from: data.bars.length - 160, to: data.bars.length + 4 });
    else chart.timeScale().fitContent();
    return { chart: chart, candle: candle, vol: vol, ma20: ma20, ma50: ma50 };
  }
  function applyMaVisibility(obj) {
    if (!obj) return;
    if (obj.ma20) obj.ma20.applyOptions({ visible: state.ma[20] !== false });
    if (obj.ma50) obj.ma50.applyOptions({ visible: state.ma[50] !== false });
  }
  function svgExpand() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg>'; }
  function svgGrid4() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.6"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.6"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.6"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.6"/></svg>'; }
  function svgCursor() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v16l4.2-3.8 2.8 5 2.2-1.2-2.8-4.8H17L5 3z"/></svg>'; }
  function svgTrend() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17 20 6"/><circle cx="4" cy="17" r="1.9"/><circle cx="20" cy="6" r="1.9"/></svg>'; }
  function svgHline() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18"/><circle cx="9" cy="12" r="2"/></svg>'; }
  function svgUndo() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 0 14h-2"/></svg>'; }
  function svgTrash() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>'; }
  var IC_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  /* ---------------- shell ---------------- */
  function shellHtml() {
    var ranges = TFS.map(function (r) { return '<button type="button" class="shcc-tf" data-shcc-range="' + r.key + '" aria-pressed="' + (r.key === state.rangeKey) + '">' + r.key + '</button>'; }).join('');
    return '<div class="shcc" id="shccApp">' +
      '<section class="shcc-card shcc-hero" aria-label="Currency or crypto quote">' +
        '<div class="shcc-nav">' +
          '<div class="shcc-modes" role="group" aria-label="Market">' +
            '<button type="button" class="shcc-mode is-on" data-shcc-mode="fx" aria-pressed="true">Currency</button>' +
            '<button type="button" class="shcc-mode" data-shcc-mode="crypto" aria-pressed="false">Crypto</button>' +
          '</div>' +
          '<div class="shcc-search">' +
            '<svg class="shcc-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/></svg>' +
            '<input class="shcc-search-in" id="shccSearchInput" type="search" role="combobox" aria-expanded="false" aria-controls="shccSearchList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search USDINR, EURUSD, GBPINR, dollar index" aria-label="Search currencies">' +
            '<button type="button" class="shcc-search-clear" data-shcc-search-clear aria-label="Clear search" hidden>\u00d7</button>' +
            '<ul class="shcc-search-list" id="shccSearchList" role="listbox" aria-label="Matching instruments" hidden></ul>' +
          '</div>' +
        '</div>' +
        '<div class="shcc-head">' +
          '<div class="shcc-head-id"><div class="shcc-eyebrow"><span class="shcc-dot"></span><span id="shccKind">Live market</span></div>' +
            '<h2 class="shcc-title" id="shccTitle">\u2014</h2><p class="shcc-sub" id="shccSub">\u2014</p></div>' +
          '<div class="shcc-head-px"><div class="shcc-price" id="shccPrice">\u2014</div><div class="shcc-delta" id="shccDelta" aria-live="polite">\u2014</div><div class="shcc-upd" id="shccUpd">Loading chart\u2026</div></div>' +
        '</div>' +
        '<div class="shcc-metrics" id="shccMetrics" aria-label="Session statistics"></div>' +
      '</section>' +
      '<section class="shcc-card shcc-chartcard" aria-label="Price chart">' +
        '<div class="shcc-ctop"><div class="shcc-brand"><span class="shcc-sym" id="shccChartSym">\u2014</span><span class="shcc-cname" id="shccChartName">\u2014</span><span class="shcc-cmeta" id="shccChartMeta"></span></div>' +
          '<div class="shcc-cactions"><div class="shcc-indset" role="group" aria-label="Moving averages"><button type="button" class="shcc-ind is-on" data-shcc-ma="20" aria-pressed="true"><i class="ma20"></i>MA 20</button><button type="button" class="shcc-ind is-on" data-shcc-ma="50" aria-pressed="true"><i class="ma50"></i>MA 50</button></div>' +
            '<div class="shcc-tfset" id="shccRanges" role="group" aria-label="Chart time frame">' + ranges + '</div>' +
            '<button type="button" class="shcc-fsbtn" data-shcc-fs4 aria-label="Compare four charts side by side" title="Compare 4 charts side by side">' + svgGrid4() + '<span>4 charts</span></button>' +
            '<button type="button" class="shcc-fsbtn" data-shcc-fs aria-label="Expand chart to full screen" title="Open full screen charts">' + svgExpand() + '<span>Full screen</span></button></div></div>' +
        '<div class="shcc-legend" id="shccLegend" aria-live="off"><span class="shcc-lg-muted">Loading price history\u2026</span></div>' +
        '<div class="shcc-stage" id="shccStage">' +
          '<div class="shcc-rail" role="toolbar" aria-label="Chart tools">' +
            '<button type="button" class="shcc-rbtn is-on" data-shcc-tool="cursor" aria-pressed="true" title="Crosshair" aria-label="Crosshair">' + svgCursor() + '</button>' +
            '<button type="button" class="shcc-rbtn" data-shcc-tool="trend" aria-pressed="false" title="Trend line" aria-label="Trend line">' + svgTrend() + '</button>' +
            '<button type="button" class="shcc-rbtn" data-shcc-tool="hline" aria-pressed="false" title="Horizontal line" aria-label="Horizontal line">' + svgHline() + '</button>' +
            '<span class="shcc-rsep" aria-hidden="true"></span>' +
            '<button type="button" class="shcc-rbtn" data-shcc-undo title="Undo drawing" aria-label="Undo drawing">' + svgUndo() + '</button>' +
            '<button type="button" class="shcc-rbtn" data-shcc-clear title="Clear drawings" aria-label="Clear drawings">' + svgTrash() + '</button>' +
          '</div>' +
          '<div class="shcc-chart" id="shccChart"></div><canvas class="shcc-draw" id="shccDraw" aria-hidden="true"></canvas>' +
          '<div class="shcc-empty" id="shccEmpty" hidden></div>' +
        '</div>' +
        '<div class="shcc-foot"><span id="shccSummary"></span><span id="shccSrc">Yahoo Finance quotes, delayed \u00b7 educational only</span></div>' +
      '</section>' +
      '<section class="shcc-card shcc-signal" id="shccSignal" aria-label="Price range and key metrics"></section>' +
      '<p class="shcc-source"><strong>Data notes:</strong> Currency pairs and crypto prices are real quotes from Yahoo Finance through this site\u2019s quotes bridge and refresh every 20 seconds while this tab is open. Prices can be delayed by the exchange or data provider; crypto trades 24/7 and foreign-exchange quotes pause on weekends. Verify with your bank, broker or exchange before acting. Educational information only \u2014 not investment advice.</p>' +
    '</div>';
  }

  /* ---------------- search ---------------- */
  function searchKeys(inst) { return (inst.short + ' ' + inst.name + ' ' + inst.sym + ' ' + (inst.keys || '')).toLowerCase(); }
  function filterAll(mode, q) {
    var list = listForMode(mode), s = String(q || '').trim().toLowerCase();
    if (!s) return list.slice();
    var words = s.split(/\s+/).filter(Boolean);
    return list.filter(function (x) { var k = searchKeys(x); return words.every(function (w) { return k.indexOf(w) >= 0; }); });
  }
  function updateSearchUI() {
    var inst = currentInst(), input = $('#shccSearchInput'), clr = $('[data-shcc-search-clear]');
    if (input) {
      input.placeholder = state.mode === 'crypto' ? 'Search BTCUSD, ETHUSD, SOLUSD, BTCINR' : 'Search USDINR, EURUSD, GBPINR, dollar index';
      input.setAttribute('aria-label', state.mode === 'crypto' ? 'Search crypto' : 'Search currency pairs');
      if (!state.searchOpen) input.value = inst.short;
    }
    if (clr) clr.hidden = !(state.searchOpen && input && input.value && input.value.toLowerCase() !== inst.short.toLowerCase());
    $$('[data-shcc-mode]').forEach(function (b) { var on = b.getAttribute('data-shcc-mode') === state.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function renderSearchList(q) {
    var list = $('#shccSearchList'); if (!list) return;
    var rows = filterAll(state.mode, q);
    state.searchResults = rows; state.searchQuery = q || '';
    if (state.searchIndex >= rows.length) state.searchIndex = 0;
    if (!rows.length) list.innerHTML = '<li class="shcc-search-empty" role="presentation">No matching ' + (state.mode === 'crypto' ? 'crypto' : 'currency pairs') + ' for \u201c' + esc(q) + '\u201d</li>';
    else list.innerHTML = rows.map(function (x, i) {
      var sel = i === state.searchIndex;
      return '<li class="shcc-search-opt' + (sel ? ' is-active' : '') + '" id="shccOpt' + i + '" role="option" aria-selected="' + (sel ? 'true' : 'false') + '" data-shcc-opt="' + x.id + '">' +
        '<span class="shcc-search-opt-main"><b>' + esc(x.name) + '</b><span>' + esc(x.short) + ' \u00b7 ' + esc(x.sym) + ' \u00b7 ' + esc(x.unit) + '</span></span>' +
        '<span class="shcc-search-opt-badge">' + (x.kind === 'crypto' ? 'CRYPTO' : 'FX') + '</span></li>';
    }).join('');
    var input = $('#shccSearchInput');
    if (input) { input.setAttribute('aria-expanded', 'true'); if (rows.length) input.setAttribute('aria-activedescendant', 'shccOpt' + state.searchIndex); else input.removeAttribute('aria-activedescendant'); }
  }
  function openSearch(q, selectAll) {
    state.searchOpen = true; state.searchIndex = 0;
    var input = $('#shccSearchInput'), list = $('#shccSearchList');
    if (!input || !list) return;
    if (selectAll && input.select) { try { input.select(); } catch (e) {} }
    renderSearchList(q || ''); list.hidden = false;
    var wrap = input.closest('.shcc-search'); if (wrap) wrap.classList.add('is-open');
    var clr = $('[data-shcc-search-clear]'); if (clr) clr.hidden = !(input.value && input.value.toLowerCase() !== currentInst().short.toLowerCase());
    if (!q && input.value && input.value.toLowerCase() === currentInst().short.toLowerCase()) renderSearchList('');
  }
  function closeSearch() {
    state.searchOpen = false; state.searchQuery = '';
    var input = $('#shccSearchInput'), list = $('#shccSearchList');
    if (list) list.hidden = true;
    if (input) { input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); input.value = currentInst().short; }
    var wrap = document.querySelector('.shcc-search'); if (wrap) wrap.classList.remove('is-open');
    var clr = $('[data-shcc-search-clear]'); if (clr) clr.hidden = true;
  }
  function moveSearch(delta) {
    var rows = state.searchResults || [];
    if (!rows.length) return;
    state.searchIndex = (state.searchIndex + delta + rows.length) % rows.length;
    renderSearchList(state.searchQuery || '');
    var act = $('#shccSearchList') ? $('#shccSearchList').querySelector('.shcc-search-opt.is-active') : null;
    if (act && act.scrollIntoView) { try { act.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }
  function selectInstrument(id) {
    if (!BYID[id]) return;
    var inst = BYID[id];
    state.mode = inst.market;
    state.lastByMode[state.mode] = id;
    if (id !== state.instId) {
      state.instId = id; state.data = null;
      closeSearch(); syncRanges(); disposeMainChart();
      var h0 = $('#shccChart'); if (h0) h0.innerHTML = '';
      loadMain({});
    } else { closeSearch(); syncRanges(); }
  }
  function setMode(mode) {
    if (mode !== 'fx' && mode !== 'crypto') return;
    if (state.mode === mode) { updateSearchUI(); return; }
    state.mode = mode;
    selectInstrument(state.lastByMode[mode] || (mode === 'crypto' ? 'btcusd' : 'usdinr'));
  }
  function syncRanges() {
    $$('[data-shcc-range]').forEach(function (b) { var on = b.getAttribute('data-shcc-range') === state.rangeKey; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    updateSearchUI();
  }

  /* ---------------- quote + chart ---------------- */
  function metric(label, value) { return '<div class="shcc-metric"><span class="shcc-mk">' + esc(label) + '</span><b class="shcc-mv">' + value + '</b></div>'; }
  var RELATED_CC = {
    usdinr: ['eurinr', 'gbinr', 'jpyinr', 'dxy'], eurinr: ['gbinr', 'eurusd', 'usdinr'], gbinr: ['gbpusd', 'eurinr', 'usdinr'], jpyinr: ['usdjpy', 'usdinr'],
    audinr: ['audusd', 'usdinr'], cadinr: ['usdcad', 'usdinr'], eurusd: ['gbpusd', 'usdjpy', 'dxy'], gbpusd: ['eurusd', 'usdjpy', 'dxy'], usdjpy: ['eurusd', 'gbpusd', 'dxy'],
    audusd: ['nzdusd', 'usdcad', 'eurusd'], usdchf: ['eurusd', 'gbpusd', 'dxy'], usdcad: ['usdinr', 'audusd', 'usdjpy'], nzdusd: ['audusd', 'usdcad'], eurgbp: ['eurusd', 'gbpusd'],
    dxy: ['usdinr', 'eurusd', 'usdjpy'], btcusd: ['ethusd', 'solusd', 'btcinr'], ethusd: ['btcusd', 'solusd', 'ethinr'], solusd: ['btcusd', 'ethusd', 'solinr'],
    xrpusd: ['btcusd', 'ethusd', 'adausd'], dogeusd: ['btcusd', 'xrpusd', 'adausd'], adausd: ['btcusd', 'xrpusd', 'dogeusd'], bnbusd: ['btcusd', 'ethusd', 'solusd'],
    btcinr: ['btcusd', 'ethinr', 'solinr'], ethinr: ['ethusd', 'btcinr', 'solinr'], solinr: ['solusd', 'btcinr', 'ethinr']
  };
  function rangeBarCc(label, low, high, cur, fmt) {
    if (!isNum(low) || !isNum(high) || high <= low) return '<div class="shcc-range"><div class="shcc-range-head"><span>' + esc(label) + '</span><strong>\u2014</strong></div><div class="shcc-range-track is-neutral"></div></div>';
    var pos = Math.max(0, Math.min(100, ((cur - low) / (high - low)) * 100));
    var txt = fmt(low) + ' \u2013 ' + fmt(high);
    return '<div class="shcc-range"><div class="shcc-range-head"><span>' + esc(label) + '</span><strong>' + esc(txt) + '</strong></div>' +
      '<div class="shcc-range-track" role="img" aria-label="' + esc(label + ': ' + txt + ', current ' + fmt(cur)) + '"><span class="shcc-range-mark" style="left:' + pos.toFixed(1) + '%"></span></div>' +
      '<div class="shcc-range-ends"><span>' + esc(fmt(low)) + '</span><span>' + esc(fmt(high)) + '</span></div></div>';
  }
  function retChipCc(label, pct) {
    return '<span class="shcc-ret"><i>' + esc(label) + '</i><b class="' + (!isNum(pct) ? '' : pct >= 0 ? 'shcc-up' : 'shcc-down') + '">' + (isNum(pct) ? esc(fmtPct(pct)) : '\u2014') + '</b></span>';
  }
  function rangeReturnsCc(bars, price, periods) {
    // Use daily bars so a short intraday feed never reads as the 52-week/3-month range.
    var daily = [], prevDay = null, cur = null;
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i], day = new Date(b.time * 1000).toISOString().slice(0, 10);
      if (day !== prevDay) { cur = { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }; daily.push(cur); prevDay = day; }
      else { if (b.high > cur.high) cur.high = b.high; if (b.low < cur.low) cur.low = b.low; cur.close = b.close; cur.time = b.time; cur.volume += b.volume || 0; }
    }
    var src = daily.length >= 2 ? daily : bars;
    var lastT0 = src[src.length - 1].time;
    // 52-week / 3-month range uses at most the trailing 365 days.
    var win = src.filter(function (b) { return b.time >= lastT0 - 365 * 86400; });
    if (!win.length) win = src;
    var lo = Infinity, hi = -Infinity;
    win.forEach(function (b) { if (b.low < lo) lo = b.low; if (b.high > hi) hi = b.high; });
    var lastT = lastT0, out = [];
    periods.forEach(function (p) {
      var target = lastT - p.days * 86400, ref = null;
      for (var k = src.length - 1; k >= 0; k--) { if (src[k].time <= target) { ref = src[k]; break; } }
      out.push({ key: p.key, pct: ref && ref.close ? ((price - ref.close) / ref.close) * 100 : null });
    });
    return { low: lo, high: hi, returns: out };
  }

  function renderSignalCc(data) {
    var host = $('#shccSignal'); if (!host) return;
    var inst = data.inst, last = data.bars[data.bars.length - 1] || {};
    var fmt = function (v) { return fmtPrice(v, inst); };
    var periods = [{ key: '1W', days: 7 }, { key: '1M', days: 30 }, { key: '3M', days: 90 }, { key: '6M', days: 182 }, { key: '1Y', days: 365 }];
    var dHigh = isNum(data.dayHigh) ? data.dayHigh : last.high, dLow = isNum(data.dayLow) ? data.dayLow : last.low, dVol = isNum(data.volume) ? data.volume : (last.volume || 0);
    var facts = [['Symbol', inst.sym], ['Quote unit', inst.unit], ['Prev close', isNum(data.prev) ? fmt(data.prev) : '\u2014'], ['Day high', isNum(dHigh) ? fmt(dHigh) : '\u2014'], ['Day low', isNum(dLow) ? fmt(dLow) : '\u2014'], ['Volume', dVol > 0 ? fmtVol(dVol) : '\u2014']];
    var factsHtml = facts.map(function (f) { return '<div class="shcc-fact"><span class="shcc-mk">' + esc(f[0]) + '</span><b class="shcc-fv">' + esc(f[1]) + '</b></div>'; }).join('');
    var relList = RELATED_CC[inst.id] || [];
    var relHtml = relList.map(function (id) { var r = BYID[id]; return r ? '<button type="button" class="shcc-relbtn" data-shcc-related="' + id + '">' + esc(r.short) + '</button>' : ''; }).join('');
    host.innerHTML = '<div class="shcc-sect-head shcc-sig-head"><div><div class="shcc-eyebrow">Signal board</div><h3 class="shcc-h3">Price range &amp; key metrics</h3>' +
      '<p class="shcc-note">Where the current price sits in today\u2019s range and the 52-week range, with period returns and market facts.</p></div>' +
      (relHtml ? '<div class="shcc-related" aria-label="Related instruments"><span>Related</span>' + relHtml + '</div>' : '') + '</div>' +
      '<div class="shcc-sig-grid"><div class="shcc-sig-ranges">' +
        '<div id="shccSigDay">' + rangeBarCc('Day range', dLow, dHigh, data.price, fmt) + '</div>' +
        '<div id="shccSigPeriod">' + rangeBarCc('52-week range', null, null, data.price, fmt) + '</div>' +
      '</div><div class="shcc-sig-tiles">' + factsHtml + '</div></div>' +
      '<div class="shcc-sig-lower"><div class="shcc-returns" id="shccSigReturns"><span class="shcc-ret-k">Returns</span>' + periods.map(function (p) { return retChipCc(p.key, null); }).join('') + '</div>' +
      '<span class="shcc-sig-src">Range and returns are calculated from the same real Yahoo Finance candle history.</span></div>';
    var seq = (state.sigSeq = (state.sigSeq || 0) + 1), instId = inst.id;
    fetchChart(inst.sym, { key: '2Y', range: '2y', interval: '1d' }, 60000, 1).then(function (extra) {
      if (seq !== state.sigSeq || !state.active || state.instId !== instId) return;
      var bars = extra.bars || []; if (!bars.length) return;
      var res = rangeReturnsCc(bars, data.price, periods);
      var daily = [], prevDay = null, cur = null;
      for (var bi = 0; bi < bars.length; bi++) { var b = bars[bi], day = new Date(b.time * 1000).toISOString().slice(0, 10); if (day !== prevDay) { cur = { time: b.time, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }; daily.push(cur); prevDay = day; } else { if (b.high > cur.high) cur.high = b.high; if (b.low < cur.low) cur.low = b.low; cur.close = b.close; cur.volume += b.volume || 0; } }
      var lastD = daily.length ? daily[daily.length - 1] : bars[bars.length - 1];
      var dEl = $('#shccSigDay'); if (dEl && lastD && isNum(lastD.low) && isNum(lastD.high)) dEl.innerHTML = rangeBarCc('Day range', lastD.low, lastD.high, data.price, fmt);
      var pEl = $('#shccSigPeriod'); if (pEl) pEl.innerHTML = rangeBarCc('52-week range', res.low, res.high, data.price, fmt);
      var rEl = $('#shccSigReturns'); if (rEl) rEl.innerHTML = '<span class="shcc-ret-k">Returns</span>' + res.returns.map(function (x) { return retChipCc(x.key, x.pct); }).join('');
    }).catch(function () {});
  }
  function renderMetrics(data) {
    var host = $('#shccMetrics'); if (!host) return;
    var inst = data.inst, last = data.bars[data.bars.length - 1] || {};
    host.innerHTML =
      metric('Open', isNum(last.open) ? esc(fmtPrice(last.open, inst)) : '\u2014') +
      metric('Day high', isNum(last.high) ? esc(fmtPrice(last.high, inst)) : '\u2014') +
      metric('Day low', isNum(last.low) ? esc(fmtPrice(last.low, inst)) : '\u2014') +
      metric('Prev close', isNum(data.prev) ? esc(fmtPrice(data.prev, inst)) : '\u2014') +
      metric('Volume', isNum(last.volume) && last.volume > 0 ? esc(fmtVol(last.volume)) : '\u2014');
  }
  function rangeLabel(key) { return key + ' candles'; }
  function paintQuoteHeader(data) {
    var inst = data.inst;
    var title = $('#shccTitle'), sub = $('#shccSub'), price = $('#shccPrice'), delta = $('#shccDelta'), upd = $('#shccUpd'), kind = $('#shccKind');
    if (kind) kind.textContent = inst.kind === 'crypto' ? 'Live crypto' : 'Live currency';
    if (title) title.textContent = inst.name;
    if (sub) sub.textContent = inst.short + ' \u00b7 ' + inst.sym + ' \u00b7 ' + inst.unit + ' \u00b7 live ' + (inst.kind === 'crypto' ? 'crypto price' : 'foreign-exchange quote');
    if (price) price.innerHTML = esc(fmtPrice(data.price, inst)) + ' <span class="shcc-unit">' + esc(inst.unit) + '</span>';
    var dcls = data.change > 0 ? 'is-up' : data.change < 0 ? 'is-down' : 'is-flat';
    var arrow = data.change > 0 ? '\u25B2' : data.change < 0 ? '\u25BC' : '\u2022';
    if (delta) { delta.className = 'shcc-delta ' + dcls; delta.textContent = arrow + ' ' + fmtSigned(data.change, inst) + ' (' + fmtPct(data.changePct) + ')'; }
    if (upd) upd.textContent = 'Last tick ' + istClock(data.time) + ' \u00b7 refreshed ' + istClock() + ' \u00b7 updates every 20 s';
    var cs = $('#shccChartSym'), cn = $('#shccChartName'), cm = $('#shccChartMeta');
    if (cs) cs.textContent = inst.short;
    if (cn) cn.textContent = inst.name + ' \u00b7 ' + inst.sym;
    if (cm) cm.textContent = (inst.kind === 'crypto' ? (inst.ccy === 'INR' ? '\u20B9' : '$') : (inst.ccy === 'INR' ? '\u20B9' : '')) + ' \u00b7 ' + rangeLabel(data.rangeKey);
    var sum = $('#shccSummary');
    if (sum && data.bars.length) {
      var lo = Infinity, hi = -Infinity; data.bars.forEach(function (b) { if (b.low < lo) lo = b.low; if (b.high > hi) hi = b.high; });
      var first = data.bars[0].open, ret = first ? ((data.price - first) / first) * 100 : 0;
      sum.innerHTML = '<strong>' + esc(data.rangeKey) + ' candles</strong> \u00b7 ' + esc(fmtPrice(lo, inst)) + ' \u2013 ' + esc(fmtPrice(hi, inst)) + ' \u00b7 <span class="' + (ret >= 0 ? 'shcc-up' : 'shcc-down') + '">' + esc(fmtPct(ret)) + '</span> over the window \u00b7 ' + data.bars.length + ' candles';
    }
    renderMetrics(data);
    renderSignalCc(data);
  }
  function renderLegend(bar, vol) {
    var el = $('#shccLegend'); if (!el) return;
    var inst = state.data && state.data.inst; if (!inst) return;
    if (!bar) { el.innerHTML = '<span class="shcc-lg-muted">No candles for this range.</span>'; return; }
    var cls = bar.close >= bar.open ? 'shcc-up' : 'shcc-down';
    el.innerHTML = '<span><i>O</i><b>' + esc(fmtPrice(bar.open, inst)) + '</b></span><span><i>H</i><b>' + esc(fmtPrice(bar.high, inst)) + '</b></span><span><i>L</i><b>' + esc(fmtPrice(bar.low, inst)) + '</b></span><span><i>C</i><b class="' + cls + '">' + esc(fmtPrice(bar.close, inst)) + '</b></span><span><i>Vol</i><b>' + esc(fmtVol(vol)) + '</b></span><span class="shcc-lg-date">' + esc(istTime(bar.time)) + ' IST</span>';
  }
  function disposeMainChart() {
    if (state.chart) { try { state.chart.remove(); } catch (e) {} }
    state.chart = null; state.candle = null; state.vol = null; state.ma20 = null; state.ma50 = null;
    if (state._mainResizeObs) { try { state._mainResizeObs.disconnect(); } catch (e) {} state._mainResizeObs = null; }
  }
  function renderMainChart(data) {
    var host = $('#shccChart'); if (!host) return;
    var empty = $('#shccEmpty');
    disposeMainChart(); host.innerHTML = '';
    if (!data.bars.length) { if (empty) { empty.hidden = false; empty.textContent = 'No price history is available for this instrument in the selected range.'; } return; }
    if (empty) empty.hidden = true;
    var built = buildChart(host, data.inst, data);
    state.chart = built.chart; state.candle = built.candle; state.vol = built.vol; state.ma20 = built.ma20; state.ma50 = built.ma50;
    state.legendData = data.bars; applyMaVisibility(built);
    var last = data.bars[data.bars.length - 1]; renderLegend(last, last.volume);
    built.chart.subscribeCrosshairMove(function (param) {
      if (!param || !param.time) { renderLegend(last, last.volume); return; }
      var b = param.seriesData && param.seriesData.get(built.candle);
      var v = param.seriesData && param.seriesData.get(built.vol);
      if (b) renderLegend({ time: param.time, open: b.open, high: b.high, low: b.low, close: b.close }, v ? v.value : null);
    });
    built.chart.timeScale().subscribeVisibleLogicalRangeChange(function () { redrawOverlay(); });
    setupOverlay();
  }
  function updateMainChart(data) {
    if (!state.chart || !state.candle) { renderMainChart(data); return; }
    try {
      state.candle.setData(candleData(data.bars)); state.vol.setData(volData(data.bars));
      state.ma20.setData(smaSeries(data.bars, 20)); state.ma50.setData(smaSeries(data.bars, 50));
      state.legendData = data.bars;
      var last = data.bars[data.bars.length - 1]; renderLegend(last, last.volume); redrawOverlay();
    } catch (e) { renderMainChart(data); }
  }

  /* ---------------- drawing overlay ---------------- */
  function currentDrawList() { var id = state.instId + ':' + state.rangeKey; if (!state.drawings[id]) state.drawings[id] = []; return state.drawings[id]; }
  function setupOverlay() {
    var stage = $('#shccStage'), cv = $('#shccDraw'), host = $('#shccChart');
    if (!stage || !cv || !host) return;
    function size() {
      var r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
      cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px'; redrawOverlay();
    }
    if (state._mainResizeObs) { try { state._mainResizeObs.disconnect(); } catch (e) {} }
    if (root.ResizeObserver) { state._mainResizeObs = new ResizeObserver(size); state._mainResizeObs.observe(stage); }
    cv.classList.toggle('is-tool', state.drawTool !== 'cursor');
  }
  function ptFromEv(ev, cv, chart, candle) {
    if (!cv || !chart || !candle) return null;
    var rect = cv.getBoundingClientRect(), x = ev.clientX - rect.left, y = ev.clientY - rect.top;
    if (x < 0 || x > chart.timeScale().width() + 1) return null;
    var logical = chart.timeScale().coordinateToLogical(x), price = candle.coordinateToPrice(y);
    if (logical == null || price == null || !isFinite(price)) return null;
    return { logical: logical, price: price };
  }
  function chartPointFromEvent(ev) { return ptFromEv(ev, $('#shccDraw'), state.chart, state.candle); }
  function paintDraw(g, items, chart, candle, plotW, H) {
    items.forEach(function (d) {
      if (!d) return;
      g.save(); g.strokeStyle = '#1453D6'; g.fillStyle = '#1453D6'; g.lineWidth = 1.7; g.lineCap = 'round';
      if (d.ghost) g.setLineDash([5, 4]);
      if (d.type === 'hline') {
        var y = candle.priceToCoordinate(d.price); if (y == null) { g.restore(); return; }
        y = Math.max(0, Math.min(H, y));
        g.beginPath(); g.moveTo(0, y); g.lineTo(plotW, y); g.stroke();
        g.beginPath(); g.arc(14, y, 3.4, 0, Math.PI * 2); g.fill();
      } else if (d.type === 'trend') {
        var x1 = chart.timeScale().logicalToCoordinate(d.l1), y1 = candle.priceToCoordinate(d.p1);
        var x2 = chart.timeScale().logicalToCoordinate(d.l2), y2 = candle.priceToCoordinate(d.p2);
        if (x1 == null || x2 == null || y1 == null || y2 == null) { g.restore(); return; }
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.beginPath(); g.arc(x1, y1, 3.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x2, y2, 3.5, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    });
  }
  function redrawOverlay() {
    var cv = $('#shccDraw'), chart = state.chart, candle = state.candle; if (!cv || !chart || !candle) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), g = cv.getContext('2d'); if (!g) return;
    var W = cv.width / dpr, H = cv.height / dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var items = currentDrawList().slice();
    if (state.drawDrag && state.drawDrag.temp) items.push(state.drawDrag.temp);
    if (!items.length) return;
    paintDraw(g, items, chart, candle, chart.timeScale().width(), H);
  }
  function bindOverlay() {
    var cv = $('#shccDraw'); if (!cv || cv._shccBound) return; cv._shccBound = true;
    cv.addEventListener('pointerdown', function (ev) {
      if (state.drawTool === 'cursor') return;
      var pt = chartPointFromEvent(ev); if (!pt) return;
      state.drawDrag = { tool: state.drawTool, start: pt, temp: state.drawTool === 'hline' ? { type: 'hline', price: pt.price, ghost: true } : { type: 'trend', l1: pt.logical, p1: pt.price, l2: pt.logical, p2: pt.price, ghost: true } };
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
      ev.preventDefault(); redrawOverlay();
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!state.drawDrag) return;
      var pt = chartPointFromEvent(ev); if (!pt) return;
      var d = state.drawDrag;
      if (d.tool === 'hline') d.temp = { type: 'hline', price: pt.price, ghost: true };
      else d.temp = { type: 'trend', l1: d.start.logical, p1: d.start.price, l2: pt.logical, p2: pt.price, ghost: true };
      redrawOverlay();
    });
    function finish() {
      if (!state.drawDrag) return; var d = state.drawDrag; state.drawDrag = null; var items = currentDrawList();
      if (d.tool === 'hline') items.push({ type: 'hline', price: d.temp ? d.temp.price : d.start.price });
      else if (Math.abs((d.temp ? d.temp.l2 : d.start.logical) - d.start.logical) > 1) items.push({ type: 'trend', l1: d.start.logical, p1: d.start.price, l2: d.temp.l2, p2: d.temp.p2 });
      redrawOverlay();
    }
    cv.addEventListener('pointerup', finish); cv.addEventListener('pointercancel', finish);
  }
  function setDrawTool(tool) {
    state.drawTool = tool || 'cursor';
    $$('[data-shcc-tool]').forEach(function (b) { var on = b.getAttribute('data-shcc-tool') === state.drawTool; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var cv = $('#shccDraw'); if (cv) cv.classList.toggle('is-tool', state.drawTool !== 'cursor');
  }

  /* ---------------- load / refresh ---------------- */
  function setTitle() {
    var t = document.getElementById('mkTitle'), s = document.getElementById('mkSub');
    if (t) t.textContent = 'Currency & Crypto';
    if (s) s.textContent = 'Live currency pairs and crypto prices with search, charts, drawing tools and 4-chart comparison.';
    var head = (state.view || document).querySelector('.ab-head');
    var badge = head ? head.querySelector('.ab-badge') : null;
    if (badge) { if (!state.badgeEl) { state.badgeEl = badge; state.badgeOrig = badge.innerHTML; } badge.textContent = 'Live FX & crypto \u00b7 updates every 20 s'; }
  }
  function restoreTitle() { if (state.badgeEl && state.badgeOrig != null) { state.badgeEl.innerHTML = state.badgeOrig; state.badgeEl = null; state.badgeOrig = null; } }
  function setBusy(on) {
    var host = $('#shccChart'); if (!host) return;
    var empty = $('#shccEmpty');
    if (on && !state.data) { host.innerHTML = '<div class="shcc-skel" aria-hidden="true"></div>'; if (empty) empty.hidden = true; }
  }
  function showError(msg) {
    var empty = $('#shccEmpty'), host = $('#shccChart');
    if (empty) { empty.hidden = false; empty.innerHTML = 'Chart data could not be loaded (' + esc(msg || 'network') + '). <button type="button" class="shcc-retry" data-shcc-retry>Retry</button>'; }
    if (state.chart) { try { state.chart.remove(); } catch (e) {} state.chart = null; state.candle = null; }
    if (host) host.innerHTML = '';
    console.warn('[currency-desk]', msg);
  }
  function loadMain(opts) {
    opts = opts || {}; var seq = ++state.reqSeq;
    var inst = currentInst();
    state.loading = true; setBusy(true); syncRanges();
    return loadInstrument(inst, state.rangeKey).then(function (data) {
      if (seq !== state.reqSeq || !state.active) return null;
      state.loading = false; state.data = data; state.lastError = '';
      paintQuoteHeader(data);
      if (opts.keepChart) updateMainChart(data); else { renderMainChart(data); bindOverlay(); setDrawTool(state.drawTool); }
      return data;
    }).catch(function (err) {
      if (seq !== state.reqSeq || !state.active) return null;
      state.loading = false; state.lastError = String(err && err.message || err);
      showError(state.lastError);
      var upd = $('#shccUpd'); if (upd) upd.textContent = 'Refresh failed \u2014 retrying automatically';
      return null;
    });
  }
  function refreshLive() {
    if (!state.active) return;
    loadMain({ keepChart: true });
    // refresh each pane's data in place: rebuilding the pane DOM would close an open search or studies menu
    if (state.fs && Date.now() - state.lastFsRefresh > 55000) { state.lastFsRefresh = Date.now(); loadFsAll(); }
  }

  /* ---------------- full screen 4-chart compare ---------------- */
  function mkPaneObj(id, rangeKey) {
    var inst = BYID[id] || ALL[0];
    return {
      id: inst.id, i: 0, rangeKey: TF_BY_KEY[rangeKey] ? rangeKey : '1h', tool: 'cursor',
      ind: { s1: 20, s2: 50, on1: state.ma[20] !== false, on2: state.ma[50] !== false, vol: true },
      chart: null, candle: null, vol: null, ma1: null, ma2: null, bars: null, cv: null, host: null, ro: null,
      hits: null, hi: 0, drag: null
    };
  }
  function openFs(layoutArg) {
    if (state.fs) return;
    state.fsTrigger = document.activeElement;
    var initLayout = layoutArg === '1' ? '1' : '4';
    var defaults = ['usdinr', 'eurusd', 'btcusd', 'ethusd', 'gbpinr', 'dxy'];
    var ids = []; if (state.instId) ids.push(state.instId);
    defaults.forEach(function (id) { if (ids.length < 4 && BYID[id] && ids.indexOf(id) < 0) ids.push(id); });
    ALL.forEach(function (x) { if (ids.length < 4 && ids.indexOf(x.id) < 0) ids.push(x.id); });
    var el = document.createElement('div');
    el.className = 'shcc-fs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Currency and crypto comparison charts');
    state.fs = { el: el, layout: initLayout, panes: ids.slice(0, 4).map(function (id, i) { var p = mkPaneObj(id, state.rangeKey); p.i = i; return p; }) };
    el.innerHTML = '<div class="shcc-fs-inner">' +
      '<div class="shcc-fs-head"><div><h3 class="shcc-fs-title">Compare markets</h3><p class="shcc-fs-eyebrow">Currency pairs and crypto side by side</p></div>' +
      '<div class="shcc-fs-tools"><div class="shcc-tfset" role="group" aria-label="Layout"><button type="button" class="shcc-tf' + (initLayout === '1' ? ' is-on' : '') + '" data-shcc-fslay="1" aria-pressed="' + (initLayout === '1') + '">1 chart</button><button type="button" class="shcc-tf' + (initLayout === '4' ? ' is-on' : '') + '" data-shcc-fslay="4" aria-pressed="' + (initLayout === '4') + '">4 charts</button></div>' +
      '<div class="shcc-tfset" role="group" aria-label="Chart time frame" id="shccFsRanges">' + TFS.map(function (r) { return '<button type="button" class="shcc-tf" data-shcc-fsrange="' + r.key + '" aria-pressed="false">' + r.key + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="shcc-fsclose" data-shcc-fsclose aria-label="Close full screen comparison">' + IC_CLOSE + '<span>Close</span></button></div></div>' +
      '<div class="shcc-fs-body" id="shccFsBody"></div>' +
      '<div class="shcc-fs-foot"><span>Yahoo Finance quotes, may be delayed \u00b7 educational only</span><span id="shccFsUpd"></span></div></div>';
    document.body.appendChild(el);
    document.body.classList.add('shcc-fs-open'); document.documentElement.classList.add('shcc-fs-open');
    el.addEventListener('click', function (ev) {
      var t = ev.target; if (!t || !t.closest) return;
      if (t === el || t.closest('[data-shcc-fsclose]')) { closeFs(); return; }
      var lay = t.closest('[data-shcc-fslay]');
      if (lay) { var lv = lay.getAttribute('data-shcc-fslay') === '4' ? '4' : '1'; if (state.fs && state.fs.layout !== lv) { state.fs.layout = lv; $$('[data-shcc-fslay]', el).forEach(function (b) { var on = b.getAttribute('data-shcc-fslay') === lv; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); renderFsPanes(); } return; }
      var rb = t.closest('[data-shcc-fsrange]');
      if (rb) { var rk = rb.getAttribute('data-shcc-fsrange'), f0 = state.fs && state.fs.panes[0]; if (f0 && TF_BY_KEY[rk] && rk !== f0.rangeKey) { f0.rangeKey = rk; syncFsRanges(); loadFsPane(0); } return; }
      // ---- per-pane controls: every chart owns its search, range, rail and studies ----
      var po = t.closest('[data-shcc-popt]');
      if (po) { panePick(state.fs && state.fs.panes[+po.getAttribute('data-pane')], po.getAttribute('data-shcc-popt')); return; }
      var ib = t.closest('[data-shcc-pindbtn]');
      if (ib) { var ip = state.fs && state.fs.panes[+ib.getAttribute('data-shcc-pindbtn')]; if (ip) { state.fs.panes.forEach(function (o) { if (o !== ip) paneIndOpen(o, false); }); paneIndOpen(ip); } return; }
      if (!t.closest('[data-shcc-pind]')) fsPanes().forEach(function (o) { paneIndOpen(o, false); });
      var pt = t.closest('[data-shcc-ptool]');
      if (pt) { var pp = state.fs && state.fs.panes[+pt.getAttribute('data-pane')]; if (pp) { var want = pt.getAttribute('data-shcc-ptool'); pp.tool = pp.tool === want ? 'cursor' : want; drawPaneBar(pp); } return; }
      var pact = t.closest('[data-shcc-pact]');
      if (pact) { var pa = state.fs && state.fs.panes[+pact.getAttribute('data-pane')]; if (pa) { var arr = paneDrawList(pa); if (pact.getAttribute('data-shcc-pact') === 'undo') arr.pop(); else arr.length = 0; drawPaneBar(pa); paneRedraw(pa); } return; }
      if (!t.closest('.shcc-pane-srch')) fsPanes().forEach(function (o) { paneSearchClose(o); });
    });
    el.addEventListener('change', function (ev) {
      var t = ev.target, fs = state.fs; if (!fs) return;
      if (t.getAttribute && t.getAttribute('data-shcc-ptf') != null) { var pr = fs.panes[+t.getAttribute('data-shcc-ptf')]; if (pr && TF_BY_KEY[t.value]) { pr.rangeKey = t.value; loadFsPane(pr.i); } return; }
      if (t.getAttribute && t.getAttribute('data-shcc-pon')) {
        var pn = fs.panes[+t.getAttribute('data-pane')], k = t.getAttribute('data-shcc-pon');
        if (pn) { if (k === 'vol') pn.ind.vol = !!t.checked; else if (k === 's1') pn.ind.on1 = !!t.checked; else pn.ind.on2 = !!t.checked; paneStudies(pn); }
        return;
      }
      if (t.getAttribute && t.getAttribute('data-shcc-pnum')) {
        var pq = fs.panes[+t.getAttribute('data-pane')]; if (!pq) return;
        var key = t.getAttribute('data-shcc-pnum'), v = Math.round(Number(t.value));
        if (!isFinite(v)) v = pq.ind[key];
        v = Math.max(2, Math.min(400, v)); t.value = v; pq.ind[key] = v; paneStudies(pq);
      }
    });
    el.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t.getAttribute && t.getAttribute('data-shcc-pq') != null) { var ps = state.fs && state.fs.panes[+t.getAttribute('data-shcc-pq')]; if (ps) paneSearch(ps, t.value); }
    });
    el.addEventListener('focusin', function (ev) {
      var t = ev.target; if (!(t.getAttribute && t.getAttribute('data-shcc-pq') != null)) return;
      // the field shows the current instrument, so a click selects it and typing replaces it
      if (t.select) { try { t.select(); } catch (e) {} }
      var p = state.fs && state.fs.panes[+t.getAttribute('data-shcc-pq')];
      fsPanes().forEach(function (o) { if (o !== p) paneSearchClose(o); });
    });
    el.addEventListener('focusout', function (ev) {
      var t = ev.target; if (!(t.getAttribute && t.getAttribute('data-shcc-pq') != null)) return;
      var p = state.fs && state.fs.panes[+t.getAttribute('data-shcc-pq')];
      setTimeout(function () { if (p && document.activeElement !== t) { paneSearchClose(p); t.value = (BYID[p.id] || ALL[0]).short; } }, 160);
    });
    el.addEventListener('keydown', function (ev) {
      var t = ev.target;
      if (t.getAttribute && t.getAttribute('data-shcc-pq') != null) {
        var p = state.fs && state.fs.panes[+t.getAttribute('data-shcc-pq')];
        var list = p ? $('#shccPList' + p.i, el) : null, open = list && !list.hidden;
        if (ev.key === 'ArrowDown') { ev.preventDefault(); if (open) paneSearchStep(p, 1); else paneSearch(p, t.value); return; }
        if (ev.key === 'ArrowUp') { ev.preventDefault(); if (open) paneSearchStep(p, -1); return; }
        if (ev.key === 'Enter') { ev.preventDefault(); if (open && p && p.hits && p.hits[p.hi || 0]) panePick(p, p.hits[p.hi || 0].id); return; }
        if (ev.key === 'Tab' && p) paneSearchClose(p);
      }
    });
    // Escape must leave the workspace from anywhere (the focus can sit on a pane canvas or outside the dialog)
    state.fsKey = function (ev) {
      if (ev.key !== 'Escape' || !state.fs) return;
      var t = ev.target;
      if (t && t.getAttribute && t.getAttribute('data-shcc-pq') != null) {
        var p = state.fs.panes[+t.getAttribute('data-shcc-pq')];
        var list = p ? state.fs.el.querySelector('#shccPList' + p.i) : null;
        if (p && list && !list.hidden) { ev.preventDefault(); ev.stopPropagation(); paneSearchClose(p); return; }
      }
      ev.preventDefault(); closeFs();
    };
    document.addEventListener('keydown', state.fsKey, true);
    renderFsPanes();
    requestAnimationFrame(function () { var btn = el.querySelector('[data-shcc-fsclose]'); if (btn) btn.focus(); });
  }
  function svgInd() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l4.5-5.5 3.5 3 8-8"/><path d="M4 20h16"/></svg>'; }
  function fsPanes() {
    var fs = state.fs; if (!fs) return [];
    return fs.layout === '4' ? fs.panes.slice(0, 4) : [fs.panes[0]];
  }
  function disposePaneChart(p) {
    if (!p) return;
    if (p.ro) { try { p.ro.disconnect(); } catch (e) {} p.ro = null; }
    if (p.chart) { try { p.chart.remove(); } catch (e) {} }
    p.chart = null; p.candle = null; p.vol = null; p.ma1 = null; p.ma2 = null; p.bars = null; p.drag = null;
  }
  function fsDisposeCharts() {
    if (!state.fs) return;
    state.fs.panes.forEach(disposePaneChart);
  }
  function syncFsRanges() {
    var fs = state.fs; if (!fs) return;
    var row = $('#shccFsRanges', fs.el);
    // each pane carries its own range in the 4-chart layout, so the shared row only drives the single chart
    if (row) row.hidden = fs.layout === '4';
    var cur = fs.panes[0].rangeKey;
    $$('[data-shcc-fsrange]', fs.el).forEach(function (b) {
      var on = b.getAttribute('data-shcc-fsrange') === cur; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function paneHtml(p) {
    var inst = BYID[p.id] || ALL[0];
    return '<section class="shcc-pane" data-pane-i="' + p.i + '" aria-label="' + esc(inst.name) + '">' +
      '<div class="shcc-pane-head"><div class="shcc-pane-srch">' +
        '<input class="shcc-pq" id="shccPq' + p.i + '" data-shcc-pq="' + p.i + '" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="shccPList' + p.i + '" aria-label="Search a pair or coin for chart ' + (p.i + 1) + '" autocomplete="off" spellcheck="false" value="' + esc(inst.short) + '">' +
        '<ul class="shcc-plist" id="shccPList' + p.i + '" role="listbox" aria-label="Instruments for chart ' + (p.i + 1) + '" hidden></ul></div>' +
      '<select class="shcc-ptf" data-shcc-ptf="' + p.i + '" aria-label="Time frame for chart ' + (p.i + 1) + '">' + TFS.map(function (r) { return '<option value="' + r.key + '"' + (r.key === p.rangeKey ? ' selected' : '') + '>' + r.key + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="shcc-rbtn" data-shcc-pindbtn="' + p.i + '" aria-expanded="false" aria-controls="shccPInd' + p.i + '" aria-label="Indicators for chart ' + (p.i + 1) + '" title="Indicators">' + svgInd() + '</button>' +
      '<div class="shcc-pane-px"><b data-pane-price="' + p.i + '">\u2014</b><span data-pane-delta="' + p.i + '">\u2014</span></div></div>' +
      '<div class="shcc-pane-sub" data-pane-sub="' + p.i + '">' + esc(inst.sym + ' \u00b7 ' + inst.unit) + '</div>' +
      '<div class="shcc-pane-bar" data-shcc-pbar="' + p.i + '" role="toolbar" aria-label="Drawing tools for chart ' + (p.i + 1) + '"></div>' +
      '<div class="shcc-pind" id="shccPInd' + p.i + '" data-shcc-pind="' + p.i + '" role="group" aria-label="Indicators for chart ' + (p.i + 1) + '" hidden></div>' +
      '<div class="shcc-pane-chart" data-pane-chart="' + p.i + '">' +
        '<div class="shcc-pane-cv" data-pane-cv="' + p.i + '"></div>' +
        '<canvas class="shcc-pane-draw" data-pane-draw="' + p.i + '" aria-hidden="true"></canvas>' +
        '<div class="shcc-skel shcc-skel-sm" aria-hidden="true"></div></div></section>';
  }
  function renderFsPanes() {
    var fs = state.fs; if (!fs) return;
    var body = $('#shccFsBody', fs.el); if (!body) return;
    fsDisposeCharts();
    syncFsRanges();
    var list = fsPanes();
    body.className = 'shcc-fs-body'; if (fs.layout === '4') body.classList.add('is-grid');
    var title = $('.shcc-fs-title', fs.el);
    if (title) title.textContent = fs.layout === '4' ? 'Compare markets' : ('Chart \u00b7 ' + ((BYID[fs.panes[0].id] || ALL[0]).short));
    body.innerHTML = list.map(paneHtml).join('');
    list.forEach(function (p) {
      p.host = body.querySelector('[data-pane-cv="' + p.i + '"]');
      p.cv = body.querySelector('[data-pane-draw="' + p.i + '"]');
      drawPaneBar(p);
    });
    loadFsAll();
  }
  function loadFsPane(i) {
    var fs = state.fs; if (!fs) return;
    var p = fs.panes[i]; if (!p) return;
    var host = p.host || (p.host = fs.el.querySelector('[data-pane-cv="' + i + '"]'));
    var cv = p.cv || (p.cv = fs.el.querySelector('[data-pane-draw="' + i + '"]'));
    if (!host) return;
    var inst = BYID[p.id] || ALL[0], rangeKey = p.rangeKey;
    // keep the pane's range select in step when the shared row (1-chart layout) drives it
    var tsel = fs.el.querySelector('[data-shcc-ptf="' + i + '"]'); if (tsel && tsel.value !== rangeKey) tsel.value = rangeKey;
    var sub = fs.el.querySelector('[data-pane-sub="' + i + '"]');
    disposePaneChart(p);
    host.innerHTML = '<div class="shcc-skel shcc-skel-sm" aria-hidden="true"></div>';
    var pEl = fs.el.querySelector('[data-pane-price="' + i + '"]'), dEl = fs.el.querySelector('[data-pane-delta="' + i + '"]');
    if (pEl) pEl.textContent = '\u2014'; if (dEl) { dEl.textContent = '\u2014'; dEl.className = ''; }
    loadLC().then(function () { return loadInstrument(inst, rangeKey); }).then(function (data) {
      if (!state.fs || state.fs !== fs || p.id !== inst.id || p.rangeKey !== rangeKey) return;
      host.innerHTML = '';
      var built = buildChart(host, inst, data);
      p.chart = built.chart; p.candle = built.candle; p.vol = built.vol; p.ma1 = built.ma20; p.ma2 = built.ma50; p.bars = data.bars;
      paneStudies(p);
      if (root.ResizeObserver && cv) { p.ro = new ResizeObserver(function () { paneSize(p); paneRedraw(p); }); p.ro.observe(host); }
      p.chart.timeScale().subscribeVisibleLogicalRangeChange(function () { paneSize(p); paneRedraw(p); });
      paneSize(p); paneBind(p); paneRedraw(p); drawPaneBar(p);
      if (sub) sub.textContent = inst.sym + ' \u00b7 ' + inst.unit + (data.range ? ' \u00b7 ' + data.rangeKey + ' candles' : '');
      if (pEl) pEl.innerHTML = esc(fmtPrice(data.price, inst)) + ' <span class="shcc-unit">' + esc(inst.unit) + '</span>';
      if (dEl) { dEl.textContent = (data.change > 0 ? '\u25B2 ' : data.change < 0 ? '\u25BC ' : '\u2022 ') + fmtPct(data.changePct); dEl.className = data.change >= 0 ? 'shcc-up' : 'shcc-down'; }
      var upd = $('#shccFsUpd', fs.el); if (upd) upd.textContent = 'Live \u00b7 ' + istClock(data.time);
    }).catch(function (e) {
      if (!state.fs || state.fs !== fs) return;
      host.innerHTML = '<div class="shcc-empty">Chart unavailable (' + esc(e.message || 'network') + ').</div>';
      console.warn('[currency-desk] fs pane', inst.id, e.message);
    });
  }
  function loadFsAll() { fsPanes().forEach(function (p) { loadFsPane(p.i); }); }

  /* ---------------- per-pane workstations: every chart owns its search, range, drawings and studies ---------------- */
  function filterAllInst(q) {
    var s = String(q || '').trim().toLowerCase();
    if (!s) return ALL.slice();
    var words = s.split(/\s+/).filter(Boolean);
    return ALL.filter(function (x) { var k = searchKeys(x); return words.every(function (w) { return k.indexOf(w) >= 0; }); });
  }
  function paneDrawList(p) { var k = p.id + ':' + p.rangeKey; if (!state.drawings[k]) state.drawings[k] = []; return state.drawings[k]; }
  function paneSize(p) {
    if (!p.cv || !p.host) return;
    var r = p.host.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    p.cv.width = Math.max(1, Math.round(r.width * dpr)); p.cv.height = Math.max(1, Math.round(r.height * dpr));
    p.cv.style.width = r.width + 'px'; p.cv.style.height = r.height + 'px';
  }
  function paneRedraw(p) {
    if (!p.cv || !p.chart || !p.candle) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), g = p.cv.getContext('2d'); if (!g) return;
    var W = p.cv.width / dpr, H = p.cv.height / dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var items = paneDrawList(p).slice();
    if (p.drag && p.drag.temp) items.push(p.drag.temp);
    if (items.length) paintDraw(g, items, p.chart, p.candle, p.chart.timeScale().width(), H);
  }
  function paneBind(p) {
    var cv = p.cv; if (!cv || cv._shccPaneBound) return; cv._shccPaneBound = true;
    cv.addEventListener('pointerdown', function (ev) {
      if (p.tool === 'cursor') return;
      var pt = ptFromEv(ev, cv, p.chart, p.candle); if (!pt) return;
      p.drag = { tool: p.tool, start: pt, temp: p.tool === 'hline' ? { type: 'hline', price: pt.price, ghost: true } : { type: 'trend', l1: pt.logical, p1: pt.price, l2: pt.logical, p2: pt.price, ghost: true } };
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
      ev.preventDefault(); paneRedraw(p);
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!p.drag) return;
      var pt = ptFromEv(ev, cv, p.chart, p.candle); if (!pt) return;
      var d = p.drag;
      if (d.tool === 'hline') d.temp = { type: 'hline', price: pt.price, ghost: true };
      else d.temp = { type: 'trend', l1: d.start.logical, p1: d.start.price, l2: pt.logical, p2: pt.price, ghost: true };
      paneRedraw(p);
    });
    function finish() {
      if (!p.drag) return; var d = p.drag; p.drag = null;
      var items = paneDrawList(p);
      if (d.tool === 'hline') items.push({ type: 'hline', price: d.temp ? d.temp.price : d.start.price });
      else if (d.temp && Math.abs(d.temp.l2 - d.start.logical) > 1) items.push({ type: 'trend', l1: d.start.logical, p1: d.start.price, l2: d.temp.l2, p2: d.temp.p2 });
      drawPaneBar(p); paneRedraw(p);
    }
    cv.addEventListener('pointerup', finish); cv.addEventListener('pointercancel', finish);
  }
  function paneStudies(p) {
    if (!p.candle || !p.chart) return;
    var ind = p.ind, bars = p.bars || [];
    p.ma1.setData(ind.on1 ? smaSeries(bars, ind.s1) : []);
    p.ma2.setData(ind.on2 ? smaSeries(bars, ind.s2) : []);
    p.vol.setData(ind.vol ? volData(bars) : []);
    p.chart.priceScale('vol').applyOptions({ scaleMargins: { top: ind.vol ? 0.80 : 1, bottom: 0 } });
    p.chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.09, bottom: ind.vol ? 0.24 : 0.08 } });
  }
  function paneIndHtml(p) {
    var ind = p.ind;
    var row = function (k, label, on, aria) {
      return '<div class="shcc-inrow"><input type="checkbox" id="shccPIn' + p.i + '-' + k + '" data-shcc-pon="' + k + '" data-pane="' + p.i + '"' + (on ? ' checked' : '') +
        '><label class="shcc-inm" for="shccPIn' + p.i + '-' + k + '">' + label + '</label>';
    };
    var num = function (k, aria) {
      return '<input class="shcc-innum" type="number" inputmode="numeric" min="2" max="400" step="1" value="' + ind[k] + '" data-shcc-pnum="' + k + '" data-pane="' + p.i + '" aria-label="' + aria + ' on chart ' + (p.i + 1) + '"></div>';
    };
    return '<p class="shcc-indh">Studies on this chart</p>' +
      row('s1', 'MA 1', ind.on1) + num('s1', 'First moving-average period') +
      row('s2', 'MA 2', ind.on2) + num('s2', 'Second moving-average period') +
      row('vol', 'Volume', ind.vol) + '</div>' +
      '<p class="shcc-indf">Computed here from this chart\u2019s own candles.</p>';
  }
  function paneIndOpen(p, on) {
    var fs = state.fs; if (!fs || !p) return;
    var box = fs.el.querySelector('[data-shcc-pind="' + p.i + '"]'), btn = fs.el.querySelector('[data-shcc-pindbtn="' + p.i + '"]');
    if (!box) return;
    if (on === undefined) on = box.hidden;
    if (on) box.innerHTML = paneIndHtml(p);
    box.hidden = !on;
    if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { var f = box.querySelector('input'); if (f) f.focus(); }
  }
  function drawPaneBar(p) {
    var fs = state.fs; if (!fs || !p) return;
    var bar = fs.el.querySelector('[data-shcc-pbar="' + p.i + '"]'); if (!bar) return;
    var n = paneDrawList(p).length;
    bar.innerHTML =
      '<button type="button" class="shcc-rbtn' + (p.tool === 'cursor' ? ' is-on' : '') + '" data-shcc-ptool="cursor" data-pane="' + p.i + '" aria-pressed="' + (p.tool === 'cursor') + '" title="Crosshair" aria-label="Crosshair on chart ' + (p.i + 1) + '">' + svgCursor() + '</button>' +
      '<button type="button" class="shcc-rbtn' + (p.tool === 'trend' ? ' is-on' : '') + '" data-shcc-ptool="trend" data-pane="' + p.i + '" aria-pressed="' + (p.tool === 'trend') + '" title="Trend line" aria-label="Trend line on chart ' + (p.i + 1) + '">' + svgTrend() + '</button>' +
      '<button type="button" class="shcc-rbtn' + (p.tool === 'hline' ? ' is-on' : '') + '" data-shcc-ptool="hline" data-pane="' + p.i + '" aria-pressed="' + (p.tool === 'hline') + '" title="Horizontal line" aria-label="Horizontal line on chart ' + (p.i + 1) + '">' + svgHline() + '</button>' +
      '<span class="shcc-psep" role="separator"></span>' +
      '<button type="button" class="shcc-rbtn" data-shcc-pact="undo" data-pane="' + p.i + '"' + (n ? '' : ' disabled') + ' title="Undo" aria-label="Undo last drawing on chart ' + (p.i + 1) + '">' + svgUndo() + '</button>' +
      '<button type="button" class="shcc-rbtn" data-shcc-pact="clear" data-pane="' + p.i + '"' + (n ? '' : ' disabled') + ' title="Clear drawings" aria-label="Clear drawings on chart ' + (p.i + 1) + '">' + svgTrash() + '</button>';
    if (p.cv) p.cv.classList.toggle('is-tool', p.tool !== 'cursor');
  }
  function paneSearch(p, q) {
    var fs = state.fs; if (!fs || !p) return;
    var list = fs.el.querySelector('#shccPList' + p.i), inp = fs.el.querySelector('[data-shcc-pq="' + p.i + '"]');
    if (!list || !inp) return;
    p.hits = filterAllInst(q).slice(0, 30); p.hi = 0;
    if (!p.hits.length) list.innerHTML = '<li class="shcc-popt" role="presentation">No instrument matches \u201c' + esc(q) + '\u201d</li>';
    else list.innerHTML = p.hits.map(function (x, i) {
      return '<li class="shcc-search-opt shcc-popt' + (i === 0 ? ' is-active' : '') + '" id="shccPOpt' + p.i + '_' + i + '" role="option" aria-selected="' + (i === 0) + '" data-shcc-popt="' + x.id + '" data-pane="' + p.i + '">' +
        '<span class="shcc-search-opt-main"><b>' + esc(x.name) + '</b><span>' + esc(x.short) + ' \u00b7 ' + esc(x.sym + ' \u00b7 ' + x.unit) + '</span></span>' +
        '<span class="shcc-search-opt-badge">' + (x.kind === 'crypto' ? 'Crypto' : 'FX') + '</span></li>';
    }).join('');
    list.hidden = false;
    inp.setAttribute('aria-expanded', 'true');
    if (p.hits.length) inp.setAttribute('aria-activedescendant', 'shccPOpt' + p.i + '_0'); else inp.removeAttribute('aria-activedescendant');
  }
  function paneSearchClose(p) {
    var fs = state.fs; if (!fs || !p) return;
    var list = fs.el.querySelector('#shccPList' + p.i), inp = fs.el.querySelector('[data-shcc-pq="' + p.i + '"]');
    if (list) list.hidden = true;
    if (inp) { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
  }
  function paneSearchStep(p, d) {
    if (!p || !p.hits || !p.hits.length) return;
    p.hi = Math.max(0, Math.min(p.hits.length - 1, (p.hi || 0) + d));
    var fs = state.fs, list = fs && fs.el.querySelector('#shccPList' + p.i), inp = fs && fs.el.querySelector('[data-shcc-pq="' + p.i + '"]');
    if (!list) return;
    Array.prototype.forEach.call(list.children, function (li, i) {
      if (li.getAttribute('role') !== 'option') return;
      li.classList.toggle('is-active', i === p.hi); li.setAttribute('aria-selected', i === p.hi ? 'true' : 'false');
    });
    var act = list.children[p.hi];
    if (act && act.scrollIntoView) { try { act.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    if (inp && act) inp.setAttribute('aria-activedescendant', act.id);
  }
  function panePick(p, id) {
    var fs = state.fs; if (!fs || !p || !BYID[id]) return;
    var inst = BYID[id];
    p.id = inst.id;
    var inp = fs.el.querySelector('[data-shcc-pq="' + p.i + '"]'); if (inp) inp.value = inst.short;
    paneSearchClose(p);
    syncFsRanges();
    loadFsPane(p.i);
  }
  function closeFs() {
    var fs = state.fs; if (!fs) return;
    if (state.fsKey) { document.removeEventListener('keydown', state.fsKey, true); state.fsKey = null; }
    fsDisposeCharts(); state.fs = null;
    try { fs.el.remove(); } catch (e) {}
    document.body.classList.remove('shcc-fs-open'); document.documentElement.classList.remove('shcc-fs-open');
    var tr = state.fsTrigger; state.fsTrigger = null; if (tr && tr.focus) { try { tr.focus(); } catch (e) {} }
  }

  /* ---------------- FAQ / option chain / timers ---------------- */
  function mountFaq() {
    var host = document.getElementById('mkFaq'), title = document.getElementById('mkFaqTitle');
    if (title) title.textContent = 'Currency & crypto data rules, in plain terms';
    if (!host) return;
    var items = [
      { q: 'Where do the currency and crypto prices come from?', a: 'Every quote and candle on this tab is real market data from Yahoo Finance, read through this site\\u2019s /quotes/chart/ bridge. Currency pairs use Yahoo\\u2019s FX symbols (USDINR=X, EURUSD=X, DX-Y.NYB and so on) and crypto uses Yahoo\\u2019s crypto symbols (BTC-USD, ETH-USD, BTC-INR). The open tab refreshes the active chart every 20 seconds; forex pauses on weekends while crypto trades 24/7. Quotes can be delayed by the provider.' },
      { q: 'How do I find a pair or coin?', a: 'Pick Currency or Crypto, then type a name or ticker in the search bar \\u2014 for example USDINR, EURUSD, GBPINR, dollar index, BTCUSD, ETHUSD, SOLUSD or BTCINR. Matching instruments appear in a list; use the mouse or the up/down arrow keys and Enter to load one.' },
      { q: 'What is DXY and what do the pair names mean?', a: 'DXY is the ICE US Dollar Index (DX-Y.NYB), which measures the US dollar against a basket of major currencies. A pair such as USDINR is the number of Indian rupees for one US dollar; EURUSD is US dollars per euro. The quote line shows the price and the unit so there is no ambiguity.' },
      { q: 'What happens in 4 charts or full screen?', a: 'The 4 charts button (and full-screen) fills the screen with four independent charts: each has its own search box (type any currency pair or coin), its own time frame (1m, 3m, 5m, 10m, 15m, 30m, 1h, 4h, 1D or 1W candles), its own drawing rail (crosshair, trend line, horizontal line, undo, clear) and its own studies menu (MA 1 and MA 2 periods, Volume on or off) computed from that chart\\u2019s own candles. Drawings stay in this browser, keyed by instrument and time frame, so a pane and the main chart share the drawing set. Use the 1 chart / 4 charts switch at the top to change the layout; in the single-chart layout one time-frame row drives that chart. Escape or Close leaves the workspace.' },
      { q: 'Are crypto INR prices converted by this site?', a: 'No. BTCINR, ETHINR and SOLINR are Yahoo Finance\\u2019s own rupee-quoted crypto symbols, not a conversion this site performs. USD crypto pairs are quoted in US dollars.' },
      { q: 'Is this investment advice?', a: 'No. This tab is an educational quote and chart viewer for currencies and crypto built from public market data. Prices can be delayed and volatile; nothing here is a recommendation to trade. Verify with your bank, broker or exchange before acting.' }
    ];
    var cats = [{ id: 'c1', label: 'Data source' }, { id: 'c2', label: 'Search & pairs' }, { id: 'c3', label: 'Charts' }, { id: 'c4', label: 'Disclaimer' }];
    if (root.SHFaqGlass && root.SHFaqGlass.mount) root.SHFaqGlass.mount(host, { prefix: 'shccfaq', items: items, cats: cats, catOf: ['c1', 'c2', 'c2', 'c3', 'c1', 'c4'], aria: 'Currency and crypto FAQ categories', search: 'Search currency and crypto questions' });
    else host.innerHTML = '<p style="font-weight:700">' + esc(items[0].q) + '</p><p style="font-size:13px;line-height:1.55">' + esc(items[0].a) + '</p>';
    state.faqReady = true;
  }
  function hideOptionChain() {
    var host = document.getElementById('mkOptionsHost');
    if (host) { state.prevOptionsHidden = host.hidden; host.hidden = true; host.style.display = 'none'; }
    document.documentElement.classList.add('shcc-active');
    var bank = document.getElementById('bankingDash'); if (bank) bank.classList.add('shcc-active');
    if (!state.optionHostObserver && root.MutationObserver) {
      var body = document.getElementById('mkBody');
      if (body) {
        state.optionHostObserver = new MutationObserver(function () {
          if (!state.active) return;
          var h = document.getElementById('mkOptionsHost');
          if (h) { h.hidden = true; h.style.display = 'none'; }
        });
        state.optionHostObserver.observe(body, { childList: true });
      }
    }
  }
  function restoreOptionChain() {
    document.documentElement.classList.remove('shcc-active');
    var bank = document.getElementById('bankingDash'); if (bank) bank.classList.remove('shcc-active');
    if (state.optionHostObserver) { try { state.optionHostObserver.disconnect(); } catch (e) {} state.optionHostObserver = null; }
    var host = document.getElementById('mkOptionsHost');
    if (host) { host.hidden = !!state.prevOptionsHidden; host.style.display = ''; }
    state.prevOptionsHidden = null;
  }
  function stopTimers() { if (state.timer) { clearInterval(state.timer); state.timer = 0; } }
  function startTimers() {
    stopTimers(); state.tick = 0;
    state.timer = setInterval(function () { if (state.active) refreshLive(); }, 20000);
  }

  /* ---------------- events ---------------- */
  function bindEvents() {
    var body = state.body; if (!body || body._shccEvents) return; body._shccEvents = true;
    body.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest || !state.active) return;
      var opt = t.closest('[data-shcc-opt]'); if (opt) { e.preventDefault(); selectInstrument(opt.getAttribute('data-shcc-opt')); return; }
      var mb = t.closest('[data-shcc-mode]'); if (mb) { setMode(mb.getAttribute('data-shcc-mode')); return; }
      var cb = t.closest('[data-shcc-search-clear]'); if (cb) { var inp = $('#shccSearchInput'); if (inp) { inp.value = ''; inp.focus(); openSearch('', false); renderSearchList(''); } return; }
      var rel = t.closest('[data-shcc-related]');
      if (rel) { e.preventDefault(); selectInstrument(rel.getAttribute('data-shcc-related')); return; }
      var fs4 = t.closest('[data-shcc-fs4]'); if (fs4) { openFs('4'); return; }
      var fsb = t.closest('[data-shcc-fs]'); if (fsb) { openFs('4'); return; }
      var rb = t.closest('[data-shcc-range]'); if (rb) { var rk = rb.getAttribute('data-shcc-range'); if (rk && TF_BY_KEY[rk] && rk !== state.rangeKey) { state.rangeKey = rk; syncRanges(); var cs = $('#shccChart'); if (cs) cs.innerHTML = '<div class="shcc-skel" aria-hidden="true"></div>'; disposeMainChart(); loadMain({}); } return; }
      var tool = t.closest('[data-shcc-tool]'); if (tool) { setDrawTool(tool.getAttribute('data-shcc-tool')); return; }
      var undo = t.closest('[data-shcc-undo]'); if (undo) { var arr = currentDrawList(); if (arr.length) { arr.pop(); redrawOverlay(); } return; }
      var clr = t.closest('[data-shcc-clear]'); if (clr) { var arr2 = currentDrawList(); if (arr2.length) { arr2.length = 0; redrawOverlay(); } return; }
      var maBtn = t.closest('[data-shcc-ma]'); if (maBtn) { var period = maBtn.getAttribute('data-shcc-ma'); state.ma[period] = !state.ma[period]; var on = !!state.ma[period]; maBtn.classList.toggle('is-on', on); maBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); applyMaVisibility(state); return; }
      var retry = t.closest('[data-shcc-retry]'); if (retry) { loadMain({}); return; }
    });
    body.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'shccSearchInput') {
        state.searchOpen = true; state.searchIndex = 0;
        var list = $('#shccSearchList'); if (list) list.hidden = false;
        var wrap = e.target.closest('.shcc-search'); if (wrap) wrap.classList.add('is-open');
        renderSearchList(e.target.value);
        var clr = $('[data-shcc-search-clear]'); if (clr) clr.hidden = !(e.target.value && e.target.value.toLowerCase() !== currentInst().short.toLowerCase());
      }
    });
    body.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'shccSearchInput' && !state.searchOpen) openSearch('', true); });
    body.addEventListener('keydown', function (e) {
      var target = e.target;
      if (target && target.id === 'shccSearchInput') {
        if (e.key === 'ArrowDown') { e.preventDefault(); if (!state.searchOpen) openSearch(''); else moveSearch(1); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); if (state.searchOpen) moveSearch(-1); return; }
        if (e.key === 'Enter') { e.preventDefault(); if (state.searchOpen && state.searchResults.length) selectInstrument(state.searchResults[state.searchIndex].id); return; }
        if (e.key === 'Escape') { e.preventDefault(); closeSearch(); target.blur(); return; }
        if (e.key === 'Tab') { closeSearch(); return; }
      }
      if (e.key === 'Escape' && state.fs) { closeFs(); return; }
      if (e.key === 'Escape' && state.searchOpen) { closeSearch(); return; }
      if (e.key === 'Escape' && state.drawTool !== 'cursor') { setDrawTool('cursor'); }
    });
    if (!state.docSearchBound) {
      state.docSearchBound = true;
      document.addEventListener('click', function (e) {
        if (!state.active || !state.searchOpen) return;
        var wrap = e.target && e.target.closest ? e.target.closest('.shcc-search') : null;
        if (!wrap) closeSearch();
      });
    }
  }

  function openCurrency(view) {
    if (!view) return;
    if (root.SHCommodityDesk && root.SHCommodityDesk.close) { try { root.SHCommodityDesk.close(); } catch (e) {} }
    if (root.SHStockDesk && root.SHStockDesk.close) { try { root.SHStockDesk.close(); } catch (e) {} }
    state.view = view; state.active = true;
    var body = view.querySelector('#mkBody'); if (!body) return;
    var had = !!body.querySelector('.shcc');
    state.body = body; closeFs();
    if (!had) body.innerHTML = shellHtml();
    hideOptionChain(); setTitle(); bindEvents(); syncRanges(); closeSearch();
    mountFaq(); startTimers();
    loadLC().then(function () { return loadMain({}); });
    // dash-markets also listens to sh-finance-route and may asynchronously paint its legacy IPOs view
    // into this same #mkBody; re-assert the Currency & Crypto view whenever the active body loses it.
    if (root.MutationObserver && !state.bodyGuardObs) {
      state.bodyGuardObs = new MutationObserver(function () {
        if (!state.active || state.reasserting) return;
        var b = document.getElementById('mkBody'); if (!b || b.querySelector('.shcc')) return;
        state.reasserting = true;
        setTimeout(function () {
          state.reasserting = false;
          if (!state.active) return;
          var body2 = document.getElementById('mkBody');
          if (!body2 || body2.querySelector('.shcc')) return;
          state.body = body2; body2.innerHTML = shellHtml();
          hideOptionChain(); setTitle(); bindEvents(); syncRanges(); closeSearch();
          loadLC().then(function () { return loadMain({}); });
        }, 80);
      });
      state.bodyGuardObs.observe(document.getElementById('mkBody') || body, { childList: true });
    }
    if (root.MutationObserver && !state.themeObs) {
      var wasDark = isDark();
      state.themeObs = new MutationObserver(function () {
        if (!state.active || isDark() === wasDark) return;
        wasDark = isDark();
        if (state.data) renderMainChart(state.data);
        if (state.fs) renderFsPanes();
      });
      state.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
    document.addEventListener('visibilitychange', onVis);
  }
  function onVis() { if (state.active && !document.hidden) refreshLive(); }
  function closeCurrency() {
    if (!state.active) return;
    state.active = false; closeFs(); stopTimers(); disposeMainChart();
    state.data = null; state.loading = false;
    if (state.bodyGuardObs) { try { state.bodyGuardObs.disconnect(); } catch (e) {} state.bodyGuardObs = null; }
    restoreOptionChain(); restoreTitle();
    document.removeEventListener('visibilitychange', onVis);
  }

  function install() {
    var M = root.SHDashboards && root.SHDashboards.markets;
    if (!M || !M.mount || M._shccWrapped) return;
    var origMount = M.mount;
    M.mount = function (view, ctx) {
      var out = origMount.call(this, view, ctx);
      var prevShow = M.show;
      M.show = function (sub) {
        if ((sub || '') === 'currency-crypto') { openCurrency(view, ctx); return; }
        closeCurrency();
        return prevShow ? prevShow.call(this, sub) : null;
      };
      return out;
    };
    M._shccWrapped = true;
  }

  root.SHCurrencyDesk = {
    _loaded: true, open: openCurrency, close: closeCurrency, refresh: function () { refreshLive(); },
    _state: state, _fx: FX_LIST, _crypto: CRYPTO_LIST, _select: selectInstrument
  };
  install();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
})();
