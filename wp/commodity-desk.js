/* SaralHelp — Commodity Desk (Finance -> Markets -> Commodity).
   Source: wp/commodity-desk.js. R2: media/site/commodity-desk.v6.js (immutable; bump every change).
   v6 (2026-12-26): REAL MCX futures replace every INR proxy. MCX Gold / Silver / Crude Oil /
   Natural Gas / Copper / Aluminium / Zinc / Nickel now read the real MCX contract quotes and
   candles (nearest active expiry, expiry + lot shown) from the site's own server-side MCX feed
   bridge (/wp-json/saralhelp/v1/markets/commodities/mcx/chart + /quotes, sourced from Groww's
   public MCX feed; no conversion, no synthetic prices). The index (S&P GSCI) and the
   international futures below use Yahoo Finance through /quotes/chart/. 15 s live refresh.
   Apple/Google-style Apple Stocks / Google Finance panel design. The NSE option chain host is
   hidden while this tab is active. Educational data only — not investment advice. */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  if (root.SHCommodityDesk && root.SHCommodityDesk._loaded) return;

  var API = 'https://saralhelp.com/quotes/chart/';
  var MCX_API = 'https://saralhelp.com/wp-json/saralhelp/v1/markets/commodities/mcx/';
  var LC_URL = 'https://saralhelp.com/media/site/lightweight-charts.v4.2.3.js';
  var lcPromise = null;

  var COMS = [
    { id: 'comdex', short: 'Commodities Index', name: 'Commodities Index (S&P GSCI)', sym: '^SPGSCI', label: '^SPGSCI', kind: 'index', currency: 'USD', prec: 2, unit: 'pts', sub: 'S&P GSCI · 24-commodity production-weighted index · USD · live index level' },
    { id: 'mcxgold', short: 'MCX Gold', name: 'MCX Gold', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ 10 g' },
    { id: 'mcxsilver', short: 'MCX Silver', name: 'MCX Silver', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ kg' },
    { id: 'crude', short: 'Crude Oil', name: 'Crude Oil', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ bbl' },
    { id: 'natgas', short: 'Natural Gas', name: 'Natural Gas', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ MMBtu' },
    { id: 'copper', short: 'Copper', name: 'Copper', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ kg' },
    { id: 'aluminium', short: 'Aluminium', name: 'Aluminium', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ kg' },
    { id: 'zinc', short: 'Zinc', name: 'Zinc', kind: 'mcx', currency: 'INR', prec: 2, unit: '/ kg' },
    { id: 'nickel', short: 'Nickel', name: 'Nickel', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ kg' }
  ];
  var COMS_BY_ID = {}; COMS.forEach(function (x) { COMS_BY_ID[x.id] = x; });
  var MCX_RANGES = ['1D', '5D', '1M', '3M'];
  var RANGES = [
    { key: '1D', range: '1d', interval: '5m', intraday: true },
    { key: '5D', range: '5d', interval: '15m', intraday: true },
    { key: '1M', range: '1mo', interval: '60m', intraday: true },
    { key: '3M', range: '3mo', interval: '1d', intraday: false },
    { key: '6M', range: '6mo', interval: '1d', intraday: false },
    { key: '1Y', range: '1y', interval: '1d', intraday: false },
    { key: '5Y', range: '5y', interval: '1wk', intraday: false },
    { key: 'MAX', range: 'max', interval: '1mo', intraday: false }
  ];
  var RANGE_BY_KEY = {}; RANGES.forEach(function (r) { RANGE_BY_KEY[r.key] = r; });
  var INTL = [
    { sym: 'GC=F', name: 'Gold', unit: '/oz', prec: 2 },
    { sym: 'SI=F', name: 'Silver', unit: '/oz', prec: 2 },
    { sym: 'PL=F', name: 'Platinum', unit: '/oz', prec: 2 },
    { sym: 'CL=F', name: 'WTI Crude', unit: '/bbl', prec: 2 },
    { sym: 'BZ=F', name: 'Brent Crude', unit: '/bbl', prec: 2 },
    { sym: 'NG=F', name: 'Natural Gas', unit: '/MMBtu', prec: 2 },
    { sym: 'HG=F', name: 'Copper', unit: '/lb', prec: 4 },
    { sym: 'ALI=F', name: 'Aluminium', unit: '/t', prec: 1 },
    { sym: 'ZC=F', name: 'Corn', unit: '/bu', prec: 2, cents: true },
    { sym: 'ZW=F', name: 'Wheat', unit: '/bu', prec: 2, cents: true },
    { sym: 'ZS=F', name: 'Soybean', unit: '/bu', prec: 2, cents: true },
    { sym: 'KC=F', name: 'Coffee', unit: '/lb', prec: 2, cents: true },
    { sym: 'SB=F', name: 'Sugar', unit: '/lb', prec: 2, cents: true },
    { sym: 'CT=F', name: 'Cotton', unit: '/lb', prec: 2, cents: true }
  ];
  var INTL_INDEX = { id: 'spgsci', name: 'S&P GSCI', sym: '^SPGSCI', sub: 'S&P GSCI commodity index · USD · real published index level (S&P Dow Jones Indices)', currency: 'USD', prec: 2 };
  var INTL_RANGES = [{ key: '1M', range: '1mo', interval: '60m', intraday: true }, { key: '3M', range: '3mo', interval: '1d', intraday: false }, { key: '1Y', range: '1y', interval: '1d', intraday: false }, { key: '5Y', range: '5y', interval: '1wk', intraday: false }];

  var state = {
    active: false, view: null, body: null, instId: 'mcxgold', rangeKey: '1M', intlRangeKey: '1Y',
    data: null, cache: {}, timer: 0, intlTimer: 0, fs: null, lastFsRefresh: 0, tick: 0,
    chart: null, candle: null, vol: null, ma20: null, ma50: null, legendData: [], drawings: {}, drawTool: 'cursor', drawItems: [], drawDrag: null,
    intlChart: null, intlData: null, intlRows: [], loading: false, reqSeq: 0, faqReady: false, prevOptionsHidden: null, optionHostObserver: null,
    ma: { 20: true, 50: true }, lastError: ''
  };

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isNum(v) { return v != null && isFinite(v); }
  function isDark() { var t = document.documentElement.getAttribute('data-theme'); if (t) return t === 'dark'; return document.documentElement.classList.contains('dark'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function bucket(ms) { return Math.floor(Date.now() / (ms || 60000)); }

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

  function fmtPrice(v, inst) {
    if (!isNum(v)) return '—';
    var cur = inst && inst.currency === 'INR' ? '₹' : '$';
    var prec = inst && isNum(inst.prec) ? inst.prec : 2;
    return cur + Number(v).toLocaleString('en-IN', { minimumFractionDigits: prec, maximumFractionDigits: prec });
  }
  function fmtSigned(v, inst) { var s = fmtPrice(Math.abs(v), inst); return (v > 0 ? '+' : v < 0 ? '−' : '') + s; }
  function fmtPct(v) { if (!isNum(v)) return '—'; return (v > 0 ? '+' : v < 0 ? '−' : '') + Number(Math.abs(v)).toFixed(2) + '%'; }
  function fmtVol(v) { if (!isNum(v) || v <= 0) return '—'; if (v >= 1e7) return (v / 1e7).toFixed(2) + ' Cr'; if (v >= 1e5) return (v / 1e5).toFixed(2) + ' L'; if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K'; return String(Math.round(v)); }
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

  /* ---------------- data ---------------- */
  function fetchChart(sym, r, bucketMs, tries) {
    var t = bucket(bucketMs || 60000);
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
        return { bars: bars, meta: one.meta || {} };
      }).catch(function (e) {
        if (tries > 0) { return sleep(900).then(function () { return fetchChart(sym, r, bucketMs, tries - 1); }); }
        throw e;
      });
  }
  /* Daily quote + previous session close from the 5-day daily bars: Yahoo's 1D meta previousClose is
     unreliable for futures/indices when the session has just closed (it can equal the latest price). */
  function fetchQuote(sym, bucketMs) {
    var bkt = bucket(bucketMs || 60000);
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
        if (time) { sameDay = new Date(last.time * 1000).toISOString().slice(0, 10) === new Date(time * 1000).toISOString().slice(0, 10); }
        prev = sameDay ? prevBar.close : last.close;
      }
      if (prev == null) prev = meta.previousClose != null ? +meta.previousClose : price;
      var out = {
        regularMarketPrice: price, previousClose: prev, regularMarketTime: time,
        regularMarketDayHigh: meta.regularMarketDayHigh != null ? +meta.regularMarketDayHigh : null,
        regularMarketDayLow: meta.regularMarketDayLow != null ? +meta.regularMarketDayLow : null,
        currency: meta.currency || ''
      };
      state.cache[ck] = out; return out;
    });
  }
  function fxValueAt(fxBars, time) {
    if (!fxBars || !fxBars.length) return null;
    var best = null, bestDt = Infinity;
    for (var i = 0; i < fxBars.length; i++) {
      var dt = Math.abs(fxBars[i].time - time);
      if (fxBars[i].time <= time && (best == null || fxBars[i].time > best.time)) { best = fxBars[i]; }
      if (dt < bestDt) bestDt = dt;
    }
    if (!best) { // nearest future bar
      best = fxBars[0]; for (var k = 1; k < fxBars.length; k++) if (fxBars[k].time <= time) best = fxBars[k];
    }
    return best;
  }
  function convertBars(baseBars, fxBars, mult) {
    var out = [];
    for (var i = 0; i < baseBars.length; i++) {
      var b = baseBars[i]; var fx = fxValueAt(fxBars, b.time); if (!fx) continue;
      var k = fx.close * mult;
      out.push({ time: b.time, open: b.open * k, high: b.high * k, low: b.low * k, close: b.close * k, volume: b.volume });
    }
    return out;
  }
  function rangeAllowed(inst, key) { return !inst ? false : (inst.kind === 'mcx' ? MCX_RANGES.indexOf(key) >= 0 : !!RANGE_BY_KEY[key]); }
  function fmtExpiry(iso) {
    if (!iso) return '';
    var p = String(iso).split('-'); if (p.length < 3) return String(iso);
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (+p[2]) + ' ' + (M[+p[1] - 1] || '') + ' ' + p[0];
  }
  /* Real MCX futures candles + live quote from the site's server-side MCX bridge (nearest active expiry). */
  function fetchMcxChart(inst, rangeKey) {
    if (!rangeAllowed(inst, rangeKey)) rangeKey = '1M';
    var bkt = bucket(5000);
    var ck = 'mcx|' + inst.id + '|' + rangeKey + '|' + bkt;
    if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
    var url = MCX_API + 'chart?id=' + encodeURIComponent(inst.id) + '&range=' + encodeURIComponent(rangeKey) + '&t=' + Date.now();
    return fetch(url, { cache: 'no-store', credentials: 'omit' }).then(function (res) {
      return res.text().then(function (t) { var j = null; try { j = JSON.parse(String(t).replace(/^\uFEFF/, '')); } catch (e) {} if (!res.ok || !j || !j.ok) throw new Error((j && j.message) || ('HTTP ' + res.status)); return j; });
    }).then(function (j) {
      var bars = [];
      (j.bars || []).forEach(function (b) {
        if (isNum(b.time) && isNum(b.open) && isNum(b.high) && isNum(b.low) && isNum(b.close)) bars.push({ time: +b.time, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: isNum(b.volume) ? +b.volume : 0 });
      });
      bars.sort(function (a, b) { return a.time - b.time; });
      if (!bars.length) throw new Error('No price history returned');
      var q = j.quote || {}, last = bars[bars.length - 1];
      var price = isNum(q.price) ? +q.price : last.close;
      var prev = isNum(q.prev) ? +q.prev : (bars.length > 1 ? bars[bars.length - 2].close : price);
      var out = {
        inst: inst, rangeKey: rangeKey, range: { key: rangeKey, intraday: rangeKey === '1D' || rangeKey === '5D' },
        bars: bars, price: price, prev: prev, change: isNum(q.change) ? +q.change : price - prev,
        changePct: isNum(q.change_pct) ? +q.change_pct : (prev ? ((price - prev) / prev) * 100 : null),
        time: isNum(q.time) ? +q.time : last.time, contract: j.contract || {}, quote: q,
        source: 'mcx', baseMeta: {}, stale: !!j.stale
      };
      var keys = Object.keys(state.cache); if (keys.length > 180) keys.slice(0, 80).forEach(function (k) { delete state.cache[k]; });
      state.cache[ck] = out; return out;
    });
  }
  function loadInstrument(inst, rangeKey, bucketMs) {
    if (inst.kind === 'mcx') return fetchMcxChart(inst, rangeKey);
    var r = RANGE_BY_KEY[rangeKey] || RANGE_BY_KEY['1Y'];
    var bkt = bucket(bucketMs || 60000);
    var ck = inst.id + '|' + r.key + '|' + bkt;
    if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
    return Promise.all([fetchChart(inst.sym, r, bucketMs), fetchQuote(inst.sym, bucketMs)]).then(function (arr) {
      var res = arr[0], q = arr[1] || {};
      if (!res.bars.length) throw new Error('No price history returned');
      var last = res.bars[res.bars.length - 1];
      var price = q.regularMarketPrice != null ? +q.regularMarketPrice : (res.meta.regularMarketPrice != null ? +res.meta.regularMarketPrice : last.close);
      var prev = q.previousClose != null ? +q.previousClose : (res.bars.length > 1 ? res.bars[res.bars.length - 2].close : price);
      return { inst: inst, rangeKey: r.key, range: r, bars: res.bars, price: price, prev: prev, change: price - prev, changePct: prev ? ((price - prev) / prev) * 100 : null, time: q.regularMarketTime || res.meta.regularMarketTime || last.time, baseMeta: res.meta, source: 'yahoo', stale: false };
    }).then(function (out) {
      var keys = Object.keys(state.cache); if (keys.length > 180) keys.slice(0, 80).forEach(function (k) { delete state.cache[k]; });
      state.cache[ck] = out; return out;
    });
  }

  /* ---------------- Lightweight Charts helpers ---------------- */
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
      rightPriceScale: { borderVisible: false, minimumWidth: 78, scaleMargins: { top: 0.09, bottom: showVol ? 0.24 : 0.08 } },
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

  /* Build a candlestick chart into host; returns { chart, candle, vol, ma20, ma50 } */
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
    candle.setData(candleData(data.bars));
    vol.setData(volData(data.bars));
    ma20.setData(smaSeries(data.bars, 20));
    ma50.setData(smaSeries(data.bars, 50));
    if (data.bars.length > 300) chart.timeScale().setVisibleLogicalRange({ from: data.bars.length - 160, to: data.bars.length + 4 });
    else chart.timeScale().fitContent();
    return { chart: chart, candle: candle, vol: vol, ma20: ma20, ma50: ma50 };
  }
  function applyMaVisibility(obj) {
    if (!obj) return;
    if (obj.ma20) obj.ma20.applyOptions({ visible: state.ma[20] !== false });
    if (obj.ma50) obj.ma50.applyOptions({ visible: state.ma[50] !== false });
  }

  /* ---------------- shell HTML ---------------- */
  function shellHtml() {
    var pills = COMS.map(function (x) { return '<button type="button" class="sfc-pill" data-sfc-inst="' + x.id + '" aria-pressed="false">' + esc(x.short === 'Commodities Index' ? 'S&P GSCI Index' : x.short) + '</button>'; }).join('');
    var ranges = RANGES.map(function (r) { return '<button type="button" class="sfc-tf" data-sfc-range="' + r.key + '" aria-pressed="' + (r.key === state.rangeKey) + '">' + r.key + '</button>'; }).join('');
    var intlRanges = INTL_RANGES.map(function (r) { return '<button type="button" class="sfc-tf" data-sfc-iran="' + r.key + '" aria-pressed="' + (r.key === state.intlRangeKey) + '">' + r.key + '</button>'; }).join('');
    return '<div class="sfc" id="sfcApp">' +
      '<section class="sfc-card sfc-hero" aria-label="Commodity quote">' +
        '<div class="sfc-pills" role="group" aria-label="Choose commodity">' + pills + '</div>' +
        '<div class="sfc-head">' +
          '<div class="sfc-head-id"><div class="sfc-eyebrow"><span class="sfc-dot"></span><span id="sfcKind">Live market</span></div>' +
            '<h2 class="sfc-title" id="sfcTitle">—</h2><p class="sfc-sub" id="sfcSub">—</p></div>' +
          '<div class="sfc-head-px"><div class="sfc-price" id="sfcPrice">—</div><div class="sfc-delta" id="sfcDelta" aria-live="polite">—</div><div class="sfc-upd" id="sfcUpd">Loading chart…</div></div>' +
        '</div>' +
        '<div class="sfc-metrics" id="sfcMetrics" aria-label="Session statistics"></div>' +
      '</section>' +
      '<section class="sfc-card sfc-chartcard" aria-label="Commodity price chart">' +
        '<div class="sfc-ctop"><div class="sfc-brand"><span class="sfc-sym" id="sfcChartSym">—</span><span class="sfc-cname" id="sfcChartName">—</span><span class="sfc-cmeta" id="sfcChartMeta"></span></div>' +
          '<div class="sfc-cactions"><div class="sfc-indset" role="group" aria-label="Moving averages"><button type="button" class="sfc-ind is-on" data-sfc-ma="20" aria-pressed="true"><i class="ma20"></i>MA 20</button><button type="button" class="sfc-ind is-on" data-sfc-ma="50" aria-pressed="true"><i class="ma50"></i>MA 50</button></div>' +
            '<div class="sfc-tfset" id="sfcRanges" role="group" aria-label="Chart range">' + ranges + '</div>' +
            '<button type="button" class="sfc-fsbtn" data-sfc-fs aria-label="Expand chart to full screen" title="Compare commodities in full screen">' + svgExpand() + '<span>Full screen</span></button></div></div>' +
        '<div class="sfc-legend" id="sfcLegend" aria-live="off"><span class="sfc-lg-muted">Loading price history…</span></div>' +
        '<div class="sfc-stage" id="sfcStage">' +
          '<div class="sfc-rail" role="toolbar" aria-label="Chart tools">' +
            '<button type="button" class="sfc-rbtn is-on" data-sfc-tool="cursor" aria-pressed="true" title="Crosshair" aria-label="Crosshair">' + svgCursor() + '</button>' +
            '<button type="button" class="sfc-rbtn" data-sfc-tool="trend" aria-pressed="false" title="Trend line" aria-label="Trend line">' + svgTrend() + '</button>' +
            '<button type="button" class="sfc-rbtn" data-sfc-tool="hline" aria-pressed="false" title="Horizontal line" aria-label="Horizontal line">' + svgHline() + '</button>' +
            '<span class="sfc-rsep" aria-hidden="true"></span>' +
            '<button type="button" class="sfc-rbtn" data-sfc-undo title="Undo drawing" aria-label="Undo drawing">' + svgUndo() + '</button>' +
            '<button type="button" class="sfc-rbtn" data-sfc-clear title="Clear drawings" aria-label="Clear drawings">' + svgTrash() + '</button>' +
            '<span class="sfc-rsep" aria-hidden="true"></span>' +
            '<button type="button" class="sfc-rbtn" data-sfc-fs title="Full screen comparison" aria-label="Full screen comparison">' + svgExpand() + '</button>' +
          '</div>' +
          '<div class="sfc-chart" id="sfcChart"></div><canvas class="sfc-draw" id="sfcDraw" aria-hidden="true"></canvas>' +
          '<div class="sfc-empty" id="sfcEmpty" hidden></div>' +
        '</div>' +
        '<div class="sfc-foot"><span id="sfcSummary"></span><span id="sfcSrc">MCX futures: live exchange feed via Groww · Index &amp; international futures: Yahoo Finance · educational only</span></div>' +
      '</section>' +
      '<section class="sfc-card sfc-intl" aria-label="International commodity index and prices">' +
        '<div class="sfc-sect-head"><div><div class="sfc-eyebrow">Global benchmarks</div><h3 class="sfc-h3">International commodity index &amp; prices</h3>' +
          '<p class="sfc-note">The S&amp;P GSCI commodity index and live international futures in US dollars. Refreshes automatically while this tab is open.</p></div>' +
          '<div class="sfc-tfset" id="sfcIntlRanges" role="group" aria-label="International index range">' + intlRanges + '</div></div>' +
        '<div class="sfc-intl-box"><div class="sfc-intl-head"><div><b>' + INTL_INDEX.name + '</b><span>' + esc(INTL_INDEX.sub) + '</span></div><div class="sfc-intl-px" id="sfcIntlPrice">—</div></div>' +
          '<div class="sfc-chart sfc-chart-sm" id="sfcIntlChart"></div><div class="sfc-legend sfc-legend-sm" id="sfcIntlLegend"></div></div>' +
        '<div class="sfc-intl-grid" id="sfcIntlGrid" aria-live="off"></div>' +
        '<p class="sfc-footnote" id="sfcIntlNote">Grains and softs (corn, wheat, soybean, coffee, sugar, cotton) are quoted in US cents as published by Yahoo Finance (USX).</p>' +
      '</section>' +
      '<p class="sfc-source"><strong>Data notes:</strong> \u201cMCX Gold / Silver / Crude Oil / Natural Gas / Copper / Aluminium / Zinc / Nickel\u201d are real MCX futures quotes and candles for the nearest active expiry contract, read from the live MCX exchange feed via Groww and refreshed every 15 seconds while this tab is open \u2014 no currency conversion and no synthetic prices; the expiry date and lot size of the contract are shown above the chart. The Commodities Index is the published S&amp;P GSCI index, and the international futures below are real US futures quotes from Yahoo Finance (delayed up to about 15 minutes). Verify prices with your broker or the exchange before acting. Educational information only \u2014 not investment advice.</p>' +
    '</div>';
  }
  function svgExpand() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg>'; }
  function svgCursor() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v16l4.2-3.8 2.8 5 2.2-1.2-2.8-4.8H17L5 3z"/></svg>'; }
  function svgTrend() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17 20 6"/><circle cx="4" cy="17" r="1.9"/><circle cx="20" cy="6" r="1.9"/></svg>'; }
  function svgHline() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18"/><circle cx="9" cy="12" r="2"/></svg>'; }
  function svgUndo() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 0 14h-2"/></svg>'; }
  function svgTrash() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>'; }

  /* ---------------- main quote + chart ---------------- */
  function syncMainRanges() {
    var inst = COMS_BY_ID[state.instId] || COMS[0];
    $$('[data-sfc-range]').forEach(function (b) {
      var k = b.getAttribute('data-sfc-range');
      var allow = rangeAllowed(inst, k);
      b.hidden = !allow;
      var on = allow && k === state.rangeKey;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function syncPills() {
    $$('[data-sfc-inst]').forEach(function (b) { var on = b.getAttribute('data-sfc-inst') === state.instId; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    syncMainRanges();
  }
  function metaFor(inst) { return inst.kind === 'mcx' ? 'Live MCX futures' : 'S&P GSCI index'; }
  function instSub(inst, data) {
    if (inst.kind === 'mcx' && data && data.contract && data.contract.name) {
      var c = data.contract;
      return 'MCX ' + c.name + ' · expires ' + fmtExpiry(c.expiry) + ' · lot ' + (isNum(c.lot) ? c.lot : '—') + ' · quoted in ₹ ' + inst.unit + ' · live MCX exchange prices';
    }
    return inst.sub || '';
  }
  function metric(label, value) { return '<div class="sfc-metric"><span class="sfc-mk">' + esc(label) + '</span><b class="sfc-mv">' + value + '</b></div>'; }
  function renderMetrics(data) {
    var host = $('#sfcMetrics'); if (!host) return;
    var inst = data.inst, q = data.quote || {};
    var four = inst.kind !== 'mcx';
    host.classList.toggle('is-four', four);
    if (!four) {
      host.innerHTML =
        metric('Open', isNum(q.open) ? esc(fmtPrice(q.open, inst)) : '—') +
        metric('Day high', isNum(q.high) ? esc(fmtPrice(q.high, inst)) : '—') +
        metric('Day low', isNum(q.low) ? esc(fmtPrice(q.low, inst)) : '—') +
        metric('Prev close', isNum(q.prev) ? esc(fmtPrice(q.prev, inst)) : '—') +
        metric('Volume', isNum(q.volume) ? esc(fmtVol(q.volume)) : '—') +
        metric('Open interest', isNum(q.oi) ? esc(fmtVol(q.oi)) : '—');
    } else {
      var last = data.bars[data.bars.length - 1] || {};
      host.innerHTML =
        metric('Open', isNum(last.open) ? esc(fmtPrice(last.open, inst)) : '—') +
        metric('Day high', isNum(last.high) ? esc(fmtPrice(last.high, inst)) : '—') +
        metric('Day low', isNum(last.low) ? esc(fmtPrice(last.low, inst)) : '—') +
        metric('Prev close', isNum(data.prev) ? esc(fmtPrice(data.prev, inst)) : '—');
    }
  }
  function paintQuoteHeader(data) {
    var inst = data.inst;
    var title = $('#sfcTitle'), sub = $('#sfcSub'), price = $('#sfcPrice'), delta = $('#sfcDelta'), upd = $('#sfcUpd'), kind = $('#sfcKind');
    if (kind) kind.textContent = metaFor(inst);
    if (title) title.textContent = inst.name;
    if (sub) sub.textContent = instSub(inst, data);
    if (price) price.innerHTML = esc(fmtPrice(data.price, inst)) + (inst.unit && inst.kind !== 'index' ? ' <span class="sfc-unit">' + esc(inst.unit) + '</span>' : '');
    var dcls = data.change > 0 ? 'is-up' : data.change < 0 ? 'is-down' : 'is-flat';
    var arrow = data.change > 0 ? '▲' : data.change < 0 ? '▼' : '•';
    if (delta) { delta.className = 'sfc-delta ' + dcls; delta.textContent = arrow + ' ' + fmtSigned(data.change, inst) + ' (' + fmtPct(data.changePct) + ')'; }
    if (upd) upd.textContent = 'Last tick ' + istClock(data.time) + ' · refreshed ' + istClock() + ' · updates every ' + (inst.kind === 'mcx' ? '15' : '60') + ' s' + (data.stale ? ' · cached' : '');
    var cs = $('#sfcChartSym'), cn = $('#sfcChartName'), cm = $('#sfcChartMeta');
    if (cs) cs.textContent = inst.kind === 'mcx' ? ('MCX ' + inst.short.toUpperCase().replace('MCX ', '')) : 'S&P GSCI';
    if (cn) cn.textContent = inst.name + (inst.kind === 'mcx' && data.contract && data.contract.name ? ' · ' + data.contract.name : (inst.kind === 'index' ? ' · S&P GSCI' : ''));
    if (cm) cm.textContent = (inst.currency === 'INR' ? '₹ · ' : '$ · ') + rangeLabel(data.rangeKey) + (inst.kind === 'mcx' && data.contract && data.contract.expiry ? ' · Expiry ' + fmtExpiry(data.contract.expiry) : '');
    var sum = $('#sfcSummary');
    if (sum && data.bars.length) {
      var lo = Infinity, hi = -Infinity; data.bars.forEach(function (b) { if (b.low < lo) lo = b.low; if (b.high > hi) hi = b.high; });
      var first = data.bars[0].open, ret = first ? ((data.price - first) / first) * 100 : 0;
      sum.innerHTML = '<strong>' + esc(data.rangeKey) + ' range</strong> · ' + esc(fmtPrice(lo, inst)) + ' – ' + esc(fmtPrice(hi, inst)) + ' · <span class="' + (ret >= 0 ? 'sfc-up' : 'sfc-down') + '">' + esc(fmtPct(ret)) + '</span> over range · ' + data.bars.length + ' candles';
    }
    renderMetrics(data);
  }
  function rangeLabel(key) { return key; }
  function renderLegend(bar, vol) {
    var el = $('#sfcLegend'); if (!el) return;
    var inst = state.data && state.data.inst; if (!inst) return;
    if (!bar) { el.innerHTML = '<span class="sfc-lg-muted">No candles for this range.</span>'; return; }
    var cls = bar.close >= bar.open ? 'sfc-up' : 'sfc-down';
    el.innerHTML = '<span><i>O</i><b>' + esc(fmtPrice(bar.open, inst)) + '</b></span><span><i>H</i><b>' + esc(fmtPrice(bar.high, inst)) + '</b></span><span><i>L</i><b>' + esc(fmtPrice(bar.low, inst)) + '</b></span><span><i>C</i><b class="' + cls + '">' + esc(fmtPrice(bar.close, inst)) + '</b></span><span><i>Vol</i><b>' + esc(fmtVol(vol)) + '</b></span><span class="sfc-lg-date">' + esc(istTime(bar.time)) + ' IST</span>';
  }
  function disposeMainChart() {
    if (state.chart) { try { state.chart.remove(); } catch (e) {} }
    state.chart = null; state.candle = null; state.vol = null; state.ma20 = null; state.ma50 = null; state._mainResizeObs && state._mainResizeObs.disconnect && state._mainResizeObs.disconnect();
  }
  function renderMainChart(data) {
    var host = $('#sfcChart'); if (!host) return;
    var empty = $('#sfcEmpty');
    disposeMainChart();
    host.innerHTML = '';
    var ov = $('#sfcDraw');
    if (!data.bars.length) { if (empty) { empty.hidden = false; empty.textContent = 'No price history is available for this instrument in the selected range.'; } return; }
    if (empty) empty.hidden = true;
    var built = buildChart(host, data.inst, data);
    state.chart = built.chart; state.candle = built.candle; state.vol = built.vol; state.ma20 = built.ma20; state.ma50 = built.ma50;
    state.legendData = data.bars;
    applyMaVisibility(built);
    var last = data.bars[data.bars.length - 1];
    renderLegend(last, last.volume);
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
    // live tick: update last candle / replace data without rebuilding chart when structure matches
    if (!state.chart || !state.candle) { renderMainChart(data); return; }
    try {
      state.candle.setData(candleData(data.bars));
      state.vol.setData(volData(data.bars));
      state.ma20.setData(smaSeries(data.bars, 20));
      state.ma50.setData(smaSeries(data.bars, 50));
      state.legendData = data.bars;
      var last = data.bars[data.bars.length - 1];
      renderLegend(last, last.volume);
      redrawOverlay();
    } catch (e) { renderMainChart(data); }
  }

  /* ---------------- drawing overlay (trend / horizontal line) ---------------- */
  function currentDrawList() {
    var id = state.instId + ':' + state.rangeKey;
    if (!state.drawings[id]) state.drawings[id] = [];
    return state.drawings[id];
  }
  function setupOverlay() {
    var stage = $('#sfcStage'), cv = $('#sfcDraw'), host = $('#sfcChart');
    if (!stage || !cv || !host) return;
    function size() {
      var r = stage.getBoundingClientRect(); var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
      cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      redrawOverlay();
    }
    if (state._mainResizeObs) { try { state._mainResizeObs.disconnect(); } catch (e) {} }
    if (root.ResizeObserver) { state._mainResizeObs = new ResizeObserver(size); state._mainResizeObs.observe(stage); }
    cv.classList.toggle('is-tool', state.drawTool !== 'cursor');
  }
  function chartPointFromEvent(ev) {
    var cv = $('#sfcDraw'), chart = state.chart, candle = state.candle;
    if (!cv || !chart || !candle) return null;
    var rect = cv.getBoundingClientRect();
    var x = ev.clientX - rect.left, y = ev.clientY - rect.top;
    var plotW = chart.timeScale().width();
    if (x < 0 || x > plotW + 1) return null;
    var logical = chart.timeScale().coordinateToLogical(x);
    var price = candle.coordinateToPrice(y);
    if (logical == null || price == null || !isFinite(price)) return null;
    return { logical: logical, price: price };
  }
  function redrawOverlay() {
    var cv = $('#sfcDraw'), chart = state.chart, candle = state.candle;
    if (!cv || !chart || !candle) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var g = cv.getContext('2d'); if (!g) return;
    var W = cv.width / dpr, H = cv.height / dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var plotW = chart.timeScale().width();
    var items = currentDrawList().slice();
    if (state.drawDrag && state.drawDrag.temp) items.push(state.drawDrag.temp);
    if (!items.length) return;
    var p = palette();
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
  function bindOverlay() {
    var cv = $('#sfcDraw'); if (!cv || cv._sfcBound) return; cv._sfcBound = true;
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
    function finish(ev) {
      if (!state.drawDrag) return; var d = state.drawDrag; state.drawDrag = null;
      var items = currentDrawList();
      if (d.tool === 'hline') items.push({ type: 'hline', price: d.temp ? d.temp.price : d.start.price });
      else {
        var dx = Math.abs((d.temp ? d.temp.l2 : d.start.logical) - d.start.logical);
        if (dx > 1) items.push({ type: 'trend', l1: d.start.logical, p1: d.start.price, l2: d.temp.l2, p2: d.temp.p2 });
      }
      redrawOverlay();
    }
    cv.addEventListener('pointerup', finish); cv.addEventListener('pointercancel', finish);
  }
  function setDrawTool(tool) {
    state.drawTool = tool || 'cursor';
    $$('[data-sfc-tool]').forEach(function (b) { var on = b.getAttribute('data-sfc-tool') === state.drawTool; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var cv = $('#sfcDraw'); if (cv) cv.classList.toggle('is-tool', state.drawTool !== 'cursor');
  }

  /* ---------------- main load / refresh ---------------- */
  function setTitle() {
    var t = document.getElementById('mkTitle'), s = document.getElementById('mkSub');
    if (t) t.textContent = 'Commodity';
    if (s) s.textContent = 'Real MCX futures gold, silver, crude oil and more with live charts, 4-chart comparison and international benchmarks.';
    var head = (state.view || document).querySelector('.ab-head');
    var badge = head ? head.querySelector('.ab-badge') : null;
        if (badge) { if (!state.badgeEl) { state.badgeEl = badge; state.badgeOrig = badge.innerHTML; } badge.textContent = 'Live MCX futures \u00b7 updates every 15 s'; }
  }
  function restoreTitle() {
    if (state.badgeEl && state.badgeOrig != null) { state.badgeEl.innerHTML = state.badgeOrig; state.badgeEl = null; state.badgeOrig = null; }
  }
  function setBusy(on) {
    var host = $('#sfcChart'); if (!host) return;
    var empty = $('#sfcEmpty');
    if (on && !state.data) {
      host.innerHTML = '<div class="sfc-skel" aria-hidden="true"></div>';
      if (empty) empty.hidden = true;
    }
  }
  function showError(msg) {
    var empty = $('#sfcEmpty'), host = $('#sfcChart');
    if (empty) { empty.hidden = false; empty.innerHTML = 'Chart data could not be loaded (' + esc(msg || 'network') + '). <button type="button" class="sfc-retry" data-sfc-retry>Retry</button>'; }
    if (state.chart) { try { state.chart.remove(); } catch (e) {} state.chart = null; state.candle = null; }
    if (host) host.innerHTML = '';
    console.warn('[commodity-desk]', msg);
  }
  function loadMain(opts) {
    opts = opts || {}; var seq = ++state.reqSeq;
    var inst = COMS_BY_ID[state.instId] || COMS[0];
    state.loading = true; setBusy(true);
    syncPills();
    return loadInstrument(inst, state.rangeKey).then(function (data) {
      if (seq !== state.reqSeq || !state.active) return null;
      state.loading = false; state.data = data; state.lastError = '';
      if (data.rangeKey && data.rangeKey !== state.rangeKey) { state.rangeKey = data.rangeKey; syncMainRanges(); }
      paintQuoteHeader(data);
      if (opts.keepChart) updateMainChart(data); else { renderMainChart(data); bindOverlay(); setDrawTool(state.drawTool); }
      return data;
    }).catch(function (err) {
      if (seq !== state.reqSeq || !state.active) return null;
      state.loading = false; state.lastError = String(err && err.message || err);
      showError(state.lastError);
      var upd = $('#sfcUpd'); if (upd) upd.textContent = 'Refresh failed \u2014 retrying automatically';
      return null;
    });
  }
  function refreshLive() {
    if (!state.active) return;
    loadMain({ keepChart: true });
    if (state.fs && Date.now() - state.lastFsRefresh > 55000) { state.lastFsRefresh = Date.now(); refreshFsPanes(); }
  }

  /* ---------------- international section ---------------- */
  function disposeIntlChart() {
    if (state.intlChart) { try { state.intlChart.remove(); } catch (e) {} }
    state.intlChart = null;
  }
  function loadIntlChart() {
    var host = $('#sfcIntlChart'); if (!host) return Promise.resolve();
    var rdef = null; INTL_RANGES.forEach(function (r) { if (r.key === state.intlRangeKey) rdef = r; }); if (!rdef) rdef = INTL_RANGES[2];
    $$('[data-sfc-iran]').forEach(function (b) { var on = b.getAttribute('data-sfc-iran') === state.intlRangeKey; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    return loadLC().then(function () { return Promise.all([fetchChart(INTL_INDEX.sym, rdef, 60000, 1), fetchQuote(INTL_INDEX.sym, 60000)]); }).then(function (arr) {
      if (!state.active) return;
      var res = arr[0], q = arr[1] || {};
      disposeIntlChart(); host.innerHTML = '';
      if (!res.bars.length) { host.innerHTML = '<div class="sfc-empty">No index history returned for ' + esc(INTL_INDEX.name) + '.</div>'; return; }
      var data = { inst: INTL_INDEX, range: rdef, rangeKey: rdef.key, bars: res.bars, meta: res.meta };
      var built = buildChart(host, INTL_INDEX, data); state.intlChart = built.chart; state.intlBuilt = built;
      var last = res.bars[res.bars.length - 1];
      var price = q.regularMarketPrice != null ? +q.regularMarketPrice : (res.meta.regularMarketPrice != null ? +res.meta.regularMarketPrice : last.close);
      var prev = q.previousClose != null ? +q.previousClose : (res.bars.length > 1 ? res.bars[res.bars.length - 2].close : price);
      var ch = price - prev, pct = prev ? (ch / prev) * 100 : null;
      var el = $('#sfcIntlPrice');
      if (el) el.innerHTML = '<b>' + esc(fmtPrice(price, INTL_INDEX)) + '</b><span class="' + (ch >= 0 ? 'sfc-up' : 'sfc-down') + '">' + esc(fmtPct(pct)) + '</span>';
      var lg = $('#sfcIntlLegend');
      if (lg) lg.innerHTML = '<span><i>O</i><b>' + esc(fmtPrice(last.open, INTL_INDEX)) + '</b></span><span><i>H</i><b>' + esc(fmtPrice(last.high, INTL_INDEX)) + '</b></span><span><i>L</i><b>' + esc(fmtPrice(last.low, INTL_INDEX)) + '</b></span><span><i>C</i><b>' + esc(fmtPrice(last.close, INTL_INDEX)) + '</b></span><span class="sfc-lg-date">' + esc(istTime(q.regularMarketTime || res.meta.regularMarketTime || last.time)) + ' IST</span>';
    }).catch(function (e) { console.warn('[commodity-desk] international index', e); var h = $('#sfcIntlChart'); if (h) h.innerHTML = '<div class="sfc-empty">International index chart unavailable (' + esc(e.message || 'network') + ').</div>'; });
  }
  function loadIntlPrices() {
    var grid = $('#sfcIntlGrid'); if (!grid) return Promise.resolve();
    var bkt = bucket(180000); // 3-minute bucket
    return Promise.all(INTL.map(function (it) {
      var ck = 'intl|' + it.sym + '|' + bkt;
      if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
      return fetchQuote(it.sym, 180000).then(function (meta) {
        var price = meta.regularMarketPrice != null ? +meta.regularMarketPrice : null;
        var prev = meta.previousClose != null ? +meta.previousClose : (meta.chartPreviousClose != null ? +meta.chartPreviousClose : null);
        var out = { sym: it.sym, name: it.name, unit: it.unit, prec: it.prec, cents: it.cents, price: price, prev: prev, change: isNum(price) && isNum(prev) ? price - prev : null, changePct: isNum(price) && isNum(prev) && prev ? ((price - prev) / prev) * 100 : null, dayHigh: meta.regularMarketDayHigh != null ? +meta.regularMarketDayHigh : null, dayLow: meta.regularMarketDayLow != null ? +meta.regularMarketDayLow : null, time: meta.regularMarketTime || null };
        out.cur = meta.currency === 'USX' || it.cents ? '¢' : '$';
        state.cache[ck] = out; return out;
      }).catch(function (e) { console.warn('[commodity-desk] intl', it.sym, e.message); return { sym: it.sym, name: it.name, unit: it.unit, prec: it.prec, error: String(e.message || 'unavailable') }; });
    })).then(function (rows) {
      if (!state.active) return; state.intlRows = rows;
      grid.innerHTML = rows.map(function (x) {
        if (x.error) return '<div class="sfc-ic"><div class="sfc-ic-name">' + esc(x.name) + '<span>' + esc(x.sym) + '</span></div><div class="sfc-ic-err">Unavailable</div></div>';
        var up = x.change >= 0, cls = up ? 'sfc-up' : 'sfc-down';
        var fmtRow = function (v) { return isNum(v) ? x.cur + Number(v).toLocaleString('en-IN', { minimumFractionDigits: x.prec, maximumFractionDigits: x.prec }) : '—'; };
        return '<div class="sfc-ic"><div class="sfc-ic-name">' + esc(x.name) + '<span>' + esc(x.sym) + ' · ' + x.cur + esc(x.unit) + '</span></div>' +
          '<div class="sfc-ic-px">' + esc(fmtRow(x.price)) + '</div>' +
          '<div class="sfc-ic-chg ' + (isNum(x.change) ? cls : '') + '">' + (isNum(x.change) ? (up ? '▲ ' : '▼ ') + fmtRow(Math.abs(x.change)) + ' (' + fmtPct(x.changePct) + ')' : '—') + '</div>' +
          '<div class="sfc-ic-range">Day ' + fmtRow(x.dayLow) + ' – ' + fmtRow(x.dayHigh) + '</div></div>';
      }).join('');
      var note = $('#sfcIntlNote');
      if (note) { var newest = rows.reduce(function (m, x) { return x && x.time && x.time > m ? x.time : m; }, 0); note.textContent = 'US futures in dollars (grains and softs in US cents, as published by Yahoo Finance). Last tick ' + (newest ? istClock(newest) : '—') + ' · refreshed ' + new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }) + ' IST.'; }
    });
  }
  function refreshIntl() { loadIntlChart(); loadIntlPrices(); }

  /* ---------------- full screen 4-chart comparison ---------------- */
  function openFs() {
    if (state.fs) return;
    state.fsTrigger = document.activeElement;
    var defaults = ['comdex', 'mcxgold', 'mcxsilver', 'crude'];
    var panes = [];
    if (state.instId) panes.push(state.instId);
    defaults.forEach(function (id) { if (panes.length < 4 && panes.indexOf(id) < 0) panes.push(id); });
    COMS.forEach(function (x) { if (panes.length < 4 && panes.indexOf(x.id) < 0) panes.push(x.id); });
    var el = document.createElement('div');
    el.className = 'sfc-fs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Commodity comparison charts');
    var startRange = state.rangeKey;
    if (!fsPanesAllow(panes.slice(0, 4), '4', startRange)) startRange = '1M';
    state.fs = { el: el, layout: '4', rangeKey: startRange, panes: panes.slice(0, 4), charts: [], seq: 0 };
    el.innerHTML = '<div class="sfc-fs-inner">' +
      '<div class="sfc-fs-head"><div><h3 class="sfc-fs-title">Compare commodities</h3><p class="sfc-fs-eyebrow">Real MCX futures, S&amp;P GSCI index and international benchmarks</p></div>' +
      '<div class="sfc-fs-tools"><div class="sfc-tfset" role="group" aria-label="Full screen layout"><button type="button" class="sfc-tf" data-sfc-fslay="1" aria-pressed="false">1 chart</button><button type="button" class="sfc-tf is-on" data-sfc-fslay="4" aria-pressed="true">4 charts</button></div>' +
      '<div class="sfc-tfset" role="group" aria-label="Comparison range" id="sfcFsRanges">' + RANGES.map(function (r) { return '<button type="button" class="sfc-tf' + (r.key === state.fs.rangeKey ? ' is-on' : '') + '" data-sfc-fsrange="' + r.key + '" aria-pressed="' + (r.key === state.fs.rangeKey) + '">' + r.key + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="sfc-fsclose" data-sfc-fsclose aria-label="Close full screen comparison">' + IC_CLOSE_STR + '<span>Close</span></button></div></div>' +
      '<div class="sfc-fs-body" id="sfcFsBody"></div>' +
      '<div class="sfc-fs-foot"><span>MCX futures: live exchange feed via Groww \u00b7 S&amp;P GSCI &amp; international futures: Yahoo Finance \u00b7 educational only</span><span id="sfcFsUpd"></span></div></div>';
    document.body.appendChild(el);
    document.body.classList.add('sfc-fs-open');
    document.documentElement.classList.add('sfc-fs-open');
    el.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t === el || (t.closest && t.closest('[data-sfc-fsclose]'))) { closeFs(); return; }
      var lay = t.closest && t.closest('[data-sfc-fslay]');
      if (lay) { var lv = lay.getAttribute('data-sfc-fslay') === '4' ? '4' : '1'; if (state.fs && state.fs.layout !== lv) { state.fs.layout = lv; $$('[data-sfc-fslay]', el).forEach(function (b) { var on = b.getAttribute('data-sfc-fslay') === lv; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); syncFsRanges(); renderFsPanes(); } return; }
      var rb = t.closest && t.closest('[data-sfc-fsrange]');
      if (rb) { var rk = rb.getAttribute('data-sfc-fsrange'); if (state.fs && RANGE_BY_KEY[rk] && rk !== state.fs.rangeKey) { state.fs.rangeKey = rk; syncFsRanges(); refreshFsPanes(true); } return; }
    });
    el.addEventListener('change', function (ev) {
      var sel = ev.target.closest && ev.target.closest('[data-sfc-pane]');
      if (sel && state.fs) {
        var i = +sel.getAttribute('data-sfc-pane'); state.fs.panes[i] = sel.value;
        var prevRange = state.fs.rangeKey;
        syncFsRanges();
        var sub = state.fs.el.querySelector('[data-pane-sub="' + i + '"]');
        var inst = COMS_BY_ID[sel.value] || COMS[0];
        if (sub) sub.textContent = inst.kind === 'mcx' ? 'Live MCX futures' : (inst.sub || '');
        if (state.fs.rangeKey !== prevRange) loadFsAll(); else loadFsPane(i);
      }
    });
    el.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); closeFs(); } });
    renderFsPanes();
    requestAnimationFrame(function () { var btn = el.querySelector('[data-sfc-fsclose]'); if (btn) btn.focus(); });
  }
  var IC_CLOSE_STR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function fsDisposeCharts() {
    if (!state.fs) return;
    state.fs.charts.forEach(function (c) { if (c) { try { c.remove(); } catch (e) {} } });
    state.fs.charts = [];
  }
  function fsPanesAllow(panes, layout, rangeKey) {
    var list = layout === '4' ? panes.slice(0, 4) : [panes[0]];
    return list.length > 0 && list.every(function (id) { return rangeAllowed(COMS_BY_ID[id] || COMS[0], rangeKey); });
  }
  function syncFsRanges() {
    var fs = state.fs; if (!fs) return;
    var allowed = RANGES.filter(function (r) { return fsPanesAllow(fs.panes, fs.layout, r.key); }).map(function (r) { return r.key; });
    if (allowed.indexOf(fs.rangeKey) < 0) fs.rangeKey = allowed.indexOf('1M') >= 0 ? '1M' : (allowed.indexOf('1D') >= 0 ? '1D' : allowed[0] || '1M');
    $$('[data-sfc-fsrange]', fs.el).forEach(function (b) {
      var k = b.getAttribute('data-sfc-fsrange'); b.hidden = allowed.indexOf(k) < 0;
      var on = k === fs.rangeKey; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function renderFsPanes() {
    var fs = state.fs; if (!fs) return;
    var body = $('#sfcFsBody', fs.el); if (!body) return;
    fsDisposeCharts();
    syncFsRanges();
    var list = fs.layout === '4' ? fs.panes.slice(0, 4) : [fs.panes[0]];
    body.className = 'sfc-fs-body';
    if (fs.layout === '4') body.classList.add('is-grid');
    var title = $('.sfc-fs-title', fs.el);
    if (title) title.textContent = fs.layout === '4' ? 'Compare commodities' : 'Commodity chart';
    body.innerHTML = list.map(function (id, i) {
      var inst = COMS_BY_ID[id] || COMS[0];
      var opts = COMS.map(function (x) { return '<option value="' + x.id + '"' + (x.id === id ? ' selected' : '') + '>' + esc(x.short) + '</option>'; }).join('');
      return '<section class="sfc-pane" aria-label="' + esc(inst.name) + '">' +
        '<div class="sfc-pane-head"><label class="sfc-pane-pick"><span class="sfc-sr">Commodity ' + (i + 1) + '</span><select class="sfc-psel" data-sfc-pane="' + i + '">' + opts + '</select></label>' +
        '<div class="sfc-pane-px"><b data-pane-price="' + i + '">—</b><span data-pane-delta="' + i + '">—</span></div></div>' +
        '<div class="sfc-pane-sub" data-pane-sub="' + i + '">' + esc(inst.kind === 'mcx' ? 'Live MCX futures' : (inst.sub || '')) + '</div>' +
        '<div class="sfc-pane-chart" data-pane-chart="' + i + '"><div class="sfc-skel sfc-skel-sm" aria-hidden="true"></div></div></section>';
    }).join('');
    loadFsAll();
  }
  function loadFsPane(i) {
    var fs = state.fs; if (!fs) return;
    var host = fs.el.querySelector('[data-pane-chart="' + i + '"]'); if (!host) return;
    var inst = COMS_BY_ID[fs.panes[i]] || COMS[0];
    var sel = fs.el.querySelector('[data-sfc-pane="' + i + '"]'); if (sel && sel.value !== inst.id) sel.value = inst.id;
    var sub = fs.el.querySelector('[data-pane-sub="' + i + '"]'); if (sub) sub.textContent = inst.kind === 'mcx' ? 'Live MCX futures' : (inst.sub || '');
    if (fs.charts[i]) { try { fs.charts[i].remove(); } catch (e) {} fs.charts[i] = null; }
    host.innerHTML = '<div class="sfc-skel sfc-skel-sm" aria-hidden="true"></div>';
    var pEl = fs.el.querySelector('[data-pane-price="' + i + '"]'), dEl = fs.el.querySelector('[data-pane-delta="' + i + '"]');
    if (pEl) pEl.textContent = '—'; if (dEl) { dEl.textContent = '—'; dEl.className = ''; }
    loadLC().then(function () { return loadInstrument(inst, fs.rangeKey); }).then(function (data) {
      if (!state.fs || state.fs !== fs || fs.panes[i] !== inst.id) return;
      host.innerHTML = '';
      var built = buildChart(host, inst, data);
      fs.charts[i] = built.chart; fs.built = fs.built || []; fs.built[i] = built; applyMaVisibility(built);
      if (sub) sub.textContent = instSub(inst, data);
      if (pEl) pEl.innerHTML = esc(fmtPrice(data.price, inst)) + (inst.kind !== 'index' && inst.unit ? ' <span class="sfc-unit">' + esc(inst.unit) + '</span>' : '');
      if (dEl) { dEl.textContent = (data.change > 0 ? '▲ ' : data.change < 0 ? '▼ ' : '• ') + fmtPct(data.changePct); dEl.className = data.change >= 0 ? 'sfc-up' : 'sfc-down'; }
      var upd = $('#sfcFsUpd', fs.el); if (upd) upd.textContent = 'Live · ' + istClock(data.time);
    }).catch(function (e) {
      if (!state.fs || state.fs !== fs) return;
      host.innerHTML = '<div class="sfc-empty">Chart unavailable (' + esc(e.message || 'network') + ').</div>';
      console.warn('[commodity-desk] fs pane', inst.id, e.message);
    });
  }
  function loadFsAll() {
    var fs = state.fs; if (!fs) return;
    var n = fs.layout === '4' ? 4 : 1;
    for (var i = 0; i < n; i++) (function (idx) { loadFsPane(idx); })(i);
  }
  function refreshFsPanes(force) {
    var fs = state.fs; if (!fs) return;
    fsDisposeCharts(); fs.built = [];
    loadFsAll();
  }
  function closeFs() {
    var fs = state.fs; if (!fs) return;
    fsDisposeCharts(); state.fs = null;
    try { fs.el.remove(); } catch (e) {}
    document.body.classList.remove('sfc-fs-open'); document.documentElement.classList.remove('sfc-fs-open');
    var tr = state.fsTrigger; state.fsTrigger = null; if (tr && tr.focus) { try { tr.focus(); } catch (e) {} }
  }

  /* ---------------- FAQ / mount / events ---------------- */
  function mountFaq() {
    var host = document.getElementById('mkFaq'), title = document.getElementById('mkFaqTitle');
    if (title) title.textContent = 'Commodity data rules, in plain terms';
    if (!host) return;
    var items = [
      { q: 'Where do the commodity quotes, index levels and candle history come from?', a: 'MCX Gold, MCX Silver, Crude Oil, Natural Gas, Copper, Aluminium, Zinc and Nickel are real MCX futures contracts. Their prices, day high/low, volume, open interest and candle history are read from the live MCX exchange feed through Groww by this site\u2019s own server bridge, and the open tab refreshes every 15 seconds while MCX is trading. No currency conversion and no synthetic values are used. The Commodities Index is the published S&P GSCI index, and the international futures below are real US futures quotes from Yahoo Finance; exchange feeds can be delayed, and the last-tick time above each panel shows the exact timestamp.' },
      { q: 'Which MCX contract is shown for each commodity?', a: 'The nearest active expiry (front-month) futures contract on MCX \u2014 for example Gold 5 Feb 2027 or Crude Oil 19 Jan 2027. The contract name, expiry date and lot size are printed below the price and refresh automatically when a contract expires and rolls to the next expiry. Prices are quoted in rupees per 10 grams for gold, per kilogram for silver and base metals, per barrel for crude oil and per MMBtu for natural gas, exactly as MCX quotes them.' },
      { q: 'Why do MCX charts show 1D, 5D, 1M and 3M ranges?', a: 'Those are the ranges the live MCX candle feed provides: 5-minute candles for 1D, 30-minute candles for 5D, 4-hour candles for 1M and daily candles for 3M. Longer MCX history is not offered by this feed, so the longer range buttons are hidden for MCX contracts rather than filled with estimates. The S&P GSCI index still carries every range.' },
      { q: 'What is the S&P GSCI commodity index?', a: 'The S&P GSCI (Yahoo symbol ^SPGSCI) is a production-weighted index of 24 commodity futures published by S&P Dow Jones Indices. It is a real published index level, not a value calculated by this site. The international panel below shows the same index with its own range switch.' },
      { q: 'Which international commodities are listed below the index chart?', a: 'Fourteen US-listed commodity futures from Yahoo Finance: gold, silver, platinum, WTI crude, Brent crude, natural gas, copper, aluminium, corn, wheat, soybean, coffee, sugar and cotton. Metals and energy are shown in US dollars; grains and softs are shown in US cents per bushel or pound exactly as Yahoo Finance quotes them (currency USX).' },
      { q: 'What happens in full screen, and can I draw on the chart?', a: 'Full screen opens a four-chart comparison grid so four commodities can be watched side by side; each pane has its own commodity picker, a 1-chart / 4-charts switch and the same range pills (only ranges the selected contracts support are shown). On the main chart, the rail on the left has a crosshair cursor, a trend line, a horizontal line, undo and clear, plus the full-screen button. Drawings stay in this browser, per commodity and range. Escape or Close leaves full screen.' },
      { q: 'Is the NIFTY option chain shown on this tab?', a: 'No. The NSE option chain belongs to the Live Indices tab (indices and F&O stocks) and is hidden while the Commodity tab is open.' },
      { q: 'Is this investment or trading advice?', a: 'No. The Commodity tab is an educational market viewer built from live exchange and public market data. Prices are indicative and can be delayed; nothing here is a recommendation to trade. Verify every figure with your broker or the exchange before acting.' }
    ];
    var cats = [{ id: 'c1', label: 'Data & refresh' }, { id: 'c2', label: 'MCX contracts' }, { id: 'c3', label: 'Index' }, { id: 'c4', label: 'International list' }, { id: 'c5', label: 'Chart & full screen' }];
    if (root.SHFaqGlass && root.SHFaqGlass.mount) root.SHFaqGlass.mount(host, { prefix: 'sfcfaq', items: items, cats: cats, catOf: ['c1', 'c2', 'c3', 'c3', 'c4', 'c5', 'c5', 'c1'], aria: 'Commodity FAQ categories', search: 'Search commodity questions' });
    else host.innerHTML = '<p style="font-weight:700">' + esc(items[0].q) + '</p><p style="font-size:13px;line-height:1.55">' + esc(items[0].a) + '</p>';
    state.faqReady = true;
  }
  function hideOptionChain() {
    var host = document.getElementById('mkOptionsHost');
    if (host) { state.prevOptionsHidden = host.hidden; host.hidden = true; host.style.display = 'none'; }
    document.documentElement.classList.add('sfc-active');
    var bank = document.getElementById('bankingDash'); if (bank) bank.classList.add('sfc-active');
    // The option-chain module observes #mkBody and may re-insert its host; keep it hidden while commodity is active.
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
    document.documentElement.classList.remove('sfc-active');
    var bank = document.getElementById('bankingDash'); if (bank) bank.classList.remove('sfc-active');
    if (state.optionHostObserver) { try { state.optionHostObserver.disconnect(); } catch (e) {} state.optionHostObserver = null; }
    var host = document.getElementById('mkOptionsHost');
    if (host) { host.hidden = !!state.prevOptionsHidden; host.style.display = ''; }
    state.prevOptionsHidden = null;
  }
  function stopTimers() { if (state.timer) { clearInterval(state.timer); state.timer = 0; } if (state.intlTimer) { clearInterval(state.intlTimer); state.intlTimer = 0; } }
  function startTimers() {
    stopTimers();
    state.tick = 0;
    state.timer = setInterval(function () {
      if (!state.active) return;
      state.tick++;
      var inst = COMS_BY_ID[state.instId] || COMS[0];
      if (inst.kind === 'mcx' || state.tick % 4 === 0) refreshLive();
    }, 15000);
    state.intlTimer = setInterval(function () { if (state.active) refreshIntl(); }, 60000);
  }

  function bindEvents() {
    var body = state.body; if (!body || body._sfcEvents) return; body._sfcEvents = true;
    body.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest || !state.active) return;
      var instBtn = t.closest('[data-sfc-inst]');
      if (instBtn) { var nid = instBtn.getAttribute('data-sfc-inst'); if (nid && COMS_BY_ID[nid] && nid !== state.instId) { state.instId = nid; var ninst = COMS_BY_ID[nid]; if (!rangeAllowed(ninst, state.rangeKey)) state.rangeKey = '1M'; state.data = null; syncPills(); disposeMainChart(); var h0 = $('#sfcChart'); if (h0) h0.innerHTML = ''; loadMain({}); } return; }
      var rb = t.closest('[data-sfc-range]');
      if (rb) { var rk = rb.getAttribute('data-sfc-range'); if (rk && RANGE_BY_KEY[rk] && rk !== state.rangeKey) { state.rangeKey = rk; syncPills(); var cs = $('#sfcChart'); if (cs) cs.innerHTML = '<div class="sfc-skel" aria-hidden="true"></div>'; disposeMainChart(); loadMain({}); } return; }
      var tire = t.closest('[data-sfc-iran]');
      if (tire) { var ik = tire.getAttribute('data-sfc-iran'); if (ik) { state.intlRangeKey = ik; loadIntlChart(); } return; }
      var fsb = t.closest('[data-sfc-fs]');
      if (fsb) { openFs(); return; }
      var tool = t.closest('[data-sfc-tool]');
      if (tool) { setDrawTool(tool.getAttribute('data-sfc-tool')); return; }
      var undo = t.closest('[data-sfc-undo]');
      if (undo) { var arr = currentDrawList(); if (arr.length) { arr.pop(); redrawOverlay(); } return; }
      var clr = t.closest('[data-sfc-clear]');
      if (clr) { var arr2 = currentDrawList(); if (arr2.length) { arr2.length = 0; redrawOverlay(); } return; }
      var maBtn = t.closest('[data-sfc-ma]');
      if (maBtn) { var period = maBtn.getAttribute('data-sfc-ma'); state.ma[period] = !state.ma[period]; var on = !!state.ma[period]; maBtn.classList.toggle('is-on', on); maBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); applyMaVisibility(state); return; }
      var retry = t.closest('[data-sfc-retry]');
      if (retry) { loadMain({}); return; }
    });
    body.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.fs) { closeFs(); return; }
      if (e.key === 'Escape' && state.drawTool !== 'cursor') { setDrawTool('cursor'); }
    });
  }

  function openCommodity(view) {
    if (!view) return;
    if (root.SHStockDesk && root.SHStockDesk.close) { try { root.SHStockDesk.close(); } catch (e) {} }
    state.view = view; state.active = true;
    var body = view.querySelector('#mkBody');
    if (!body) return;
    var had = !!body.querySelector('.sfc');
    state.body = body;
    closeFs();
    if (!had) body.innerHTML = shellHtml();
    hideOptionChain();
    setTitle();
    bindEvents();
    if (had) { $$('[data-sfc-inst]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-sfc-inst') === state.instId); b.setAttribute('aria-pressed', b.getAttribute('data-sfc-inst') === state.instId ? 'true' : 'false'); }); }
    mountFaq();
    startTimers();
    // live initial load
    loadLC().then(function () { return loadMain({}); });
    loadIntlChart();
    loadIntlPrices();
    if (root.MutationObserver && !state.themeObs) {
      var wasDark = isDark();
      state.themeObs = new MutationObserver(function () {
        if (!state.active || isDark() === wasDark) return;
        wasDark = isDark();
        if (state.data) renderMainChart(state.data);
        if (state.intlBuilt) loadIntlChart();
        if (state.fs) refreshFsPanes();
      });
      state.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
    document.addEventListener('visibilitychange', onVis);
  }
  function onVis() { if (state.active && !document.hidden) { refreshLive(); } }
  function closeCommodity() {
    if (!state.active) return;
    state.active = false;
    closeFs();
    stopTimers();
    disposeMainChart(); disposeIntlChart();
    state.data = null; state.intlData = null; state.intlBuilt = null; state.loading = false;
    restoreOptionChain();
    restoreTitle();
    document.removeEventListener('visibilitychange', onVis);
  }

  function install() {
    var M = root.SHDashboards && root.SHDashboards.markets;
    if (!M || !M.mount || M._sfcWrapped) return;
    var origMount = M.mount;
    M.mount = function (view, ctx) {
      var out = origMount.call(this, view, ctx);
      var prevShow = M.show;
      M.show = function (sub) {
        if ((sub || '') === 'gold-silver') { openCommodity(view, ctx); return; }
        closeCommodity();
        return prevShow ? prevShow.call(this, sub) : null;
      };
      return out;
    };
    M._sfcWrapped = true;
  }

  root.SHCommodityDesk = {
    _loaded: true, open: openCommodity, close: closeCommodity,
    refresh: function () { refreshLive(); refreshIntl(); }, _state: state, _coms: COMS, _ranges: RANGES,
    _load: function (id, rk) { return loadInstrument(COMS_BY_ID[id] || COMS[0], rk || '1Y'); }
  };
  install();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
})();
