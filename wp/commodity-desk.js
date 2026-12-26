/* SaralHelp — Commodity Desk (Finance -> Markets -> Commodity).
   Source: wp/commodity-desk.js. R2: media/site/commodity-desk.v12.js (immutable; bump every change).
   v12 (2026-12-26): time frames replace ranges - per-chart select is 5m/15m/30m/1h/4h/1D/1W.
   MCX 5m/30m/1D are the published feed bars; 15m/1h/4h/1W merge those same real bars (3x5m,
   2x30m, 4x30m, 5xdaily); no 1m for MCX (the feed publishes none). Fullscreen fill fixes.
   v11 (2026-12-26): every chart in the 4-chart workspace is independent — its own commodity search
   box (replaces the old select), its own range select, its own drawing rail and its own studies
   menu (SMA 1 / SMA 2 periods, Volume); the shared range row now only drives the 1-chart layout.
   v8 (2026-12-27): Stock-Fundamentals-style signal board below the chart (day & 52-week/3-month range bars, returns chips, contract/facts tiles, related instruments).
   v7 (2026-12-26): search bar + MCX India / Global USD market switcher (no pill row), 18 MCX contracts + 15 global USD contracts, per-chart 4-chart compare button.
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

  /* Two searchable markets inside the Commodity tab:
     - MCX India: real MCX futures contracts (rupees; live exchange feed via Groww).
     - Global USD: dollar-denominated international contracts (USOIL, XAUUSD, silver, metals, grains,
       softs) plus the S&P GSCI index, quoted in USD (grains/softs in US cents, as Yahoo publishes). */
  var MCX_LIST = [
    { id: 'mcxgold', short: 'MCX Gold', name: 'MCX Gold', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ 10 g', keys: 'mcx gold xau bullion 24k' },
    { id: 'mcxsilver', short: 'MCX Silver', name: 'MCX Silver', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ kg', keys: 'mcx silver xag bullion' },
    { id: 'crude', short: 'Crude Oil', name: 'Crude Oil', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ bbl', keys: 'mcx crude oil crudeoil wti petroleum' },
    { id: 'natgas', short: 'Natural Gas', name: 'Natural Gas', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ MMBtu', keys: 'mcx natural gas natgas ng gas' },
    { id: 'copper', short: 'Copper', name: 'Copper', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ kg', keys: 'mcx copper base metal' },
    { id: 'aluminium', short: 'Aluminium', name: 'Aluminium', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ kg', keys: 'mcx aluminium aluminum base metal' },
    { id: 'zinc', short: 'Zinc', name: 'Zinc', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 2, unit: '/ kg', keys: 'mcx zinc base metal' },
    { id: 'nickel', short: 'Nickel', name: 'Nickel', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ kg', keys: 'mcx nickel base metal' },
    { id: 'mcxgoldm', short: 'Gold Mini', name: 'Gold Mini', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ 10 g', keys: 'mcx gold mini goldm' },
    { id: 'mcxsilverm', short: 'Silver Mini', name: 'Silver Mini', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ kg', keys: 'mcx silver mini silverm' },
    { id: 'mcxcrudeoilm', short: 'Crude Oil Mini', name: 'Crude Oil Mini', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ bbl', keys: 'mcx crude oil mini crudeoilm' },
    { id: 'goldpetal', short: 'Gold Petal', name: 'Gold Petal', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ g', keys: 'mcx gold petal 1 gram' },
    { id: 'goldten', short: 'Gold Ten', name: 'Gold Ten', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ 10 g', keys: 'mcx gold ten 10 gram' },
    { id: 'goldguinea', short: 'Gold Guinea', name: 'Gold Guinea', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ 8 g', keys: 'mcx gold guinea 8 gram' },
    { id: 'silvermic', short: 'Silver Micro', name: 'Silver Micro', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 0, unit: '/ kg', keys: 'mcx silver micro silvermic' },
    { id: 'natgasmini', short: 'Natural Gas Mini', name: 'Natural Gas Mini', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 1, unit: '/ MMBtu', keys: 'mcx natural gas mini natgasmini' },
    { id: 'zincmini', short: 'Zinc Mini', name: 'Zinc Mini', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 2, unit: '/ kg', keys: 'mcx zinc mini zincmini' },
    { id: 'elecdmbl', short: 'Electricity', name: 'Electricity', market: 'mcx', kind: 'mcx', currency: 'INR', prec: 2, unit: '/ MWh', keys: 'mcx electricity power elecdmbl' }
  ];
  var USD_LIST = [
    { id: 'spgsci', short: 'S&P GSCI Index', name: 'S&P GSCI Commodity Index', market: 'usd', kind: 'index', sym: '^SPGSCI', currency: 'USD', prec: 2, unit: 'pts', keys: 'sp gsci commodities index benchmark', sub: 'S&P GSCI \u00b7 24-commodity production-weighted index \u00b7 USD \u00b7 live published index level' },
    { id: 'usoil', short: 'USOIL', name: 'WTI Crude Oil', market: 'usd', kind: 'usd', sym: 'CL=F', currency: 'USD', prec: 2, unit: '/ bbl', keys: 'usoil wti crude oil cl=f petroleum dollar', sub: 'USOIL \u00b7 WTI crude oil future (CL=F, NYMEX) \u00b7 quoted in USD per barrel' },
    { id: 'ukoil', short: 'UKOIL', name: 'Brent Crude Oil', market: 'usd', kind: 'usd', sym: 'BZ=F', currency: 'USD', prec: 2, unit: '/ bbl', keys: 'ukoil brent crude oil bz=f petroleum dollar', sub: 'UKOIL \u00b7 Brent crude oil future (BZ=F, NYMEX) \u00b7 quoted in USD per barrel' },
    { id: 'xauusd', short: 'XAUUSD', name: 'Gold', market: 'usd', kind: 'usd', sym: 'GC=F', currency: 'USD', prec: 2, unit: '/ oz', keys: 'xauusd gold xau bullion comex gc=f dollar', sub: 'XAUUSD \u00b7 COMEX gold future (GC=F) \u00b7 quoted in USD per troy ounce' },
    { id: 'xagusd', short: 'XAGUSD', name: 'Silver', market: 'usd', kind: 'usd', sym: 'SI=F', currency: 'USD', prec: 2, unit: '/ oz', keys: 'xagusd silver xag bullion comex si=f dollar', sub: 'XAGUSD \u00b7 COMEX silver future (SI=F) \u00b7 quoted in USD per troy ounce' },
    { id: 'xptusd', short: 'XPTUSD', name: 'Platinum', market: 'usd', kind: 'usd', sym: 'PL=F', currency: 'USD', prec: 2, unit: '/ oz', keys: 'xptusd platinum xpt nysex pl=f dollar', sub: 'XPTUSD \u00b7 NYMEX platinum future (PL=F) \u00b7 quoted in USD per troy ounce' },
    { id: 'xngusd', short: 'XNGUSD', name: 'Natural Gas', market: 'usd', kind: 'usd', sym: 'NG=F', currency: 'USD', prec: 3, unit: '/ MMBtu', keys: 'xngusd natural gas natgas henry hub ng=f dollar', sub: 'XNGUSD \u00b7 Henry Hub natural gas future (NG=F, NYMEX) \u00b7 quoted in USD per MMBtu' },
    { id: 'xcuusd', short: 'XCUUSD', name: 'Copper', market: 'usd', kind: 'usd', sym: 'HG=F', currency: 'USD', prec: 4, unit: '/ lb', keys: 'xcuusd copper hg=f comex metal dollar', sub: 'XCUUSD \u00b7 COMEX copper future (HG=F) \u00b7 quoted in USD per pound' },
    { id: 'aluusd', short: 'ALUUSD', name: 'Aluminium', market: 'usd', kind: 'usd', sym: 'ALI=F', currency: 'USD', prec: 1, unit: '/ t', keys: 'aluusd aluminium aluminum ali=f comex metal dollar', sub: 'ALUUSD \u00b7 COMEX aluminium future (ALI=F) \u00b7 quoted in USD per tonne' },
    { id: 'corn', short: 'CORN', name: 'Corn', market: 'usd', kind: 'usd', sym: 'ZC=F', currency: 'USD', cents: true, prec: 2, unit: '/ bu', keys: 'corn maize zc=f cbt grain dollar cents', sub: 'CORN \u00b7 CBOT corn future (ZC=F) \u00b7 quoted in US cents per bushel' },
    { id: 'wheat', short: 'WHEAT', name: 'Wheat', market: 'usd', kind: 'usd', sym: 'ZW=F', currency: 'USD', cents: true, prec: 2, unit: '/ bu', keys: 'wheat zw=f cbt grain dollar cents', sub: 'WHEAT \u00b7 CBOT wheat future (ZW=F) \u00b7 quoted in US cents per bushel' },
    { id: 'soybean', short: 'SOYBEAN', name: 'Soybean', market: 'usd', kind: 'usd', sym: 'ZS=F', currency: 'USD', cents: true, prec: 2, unit: '/ bu', keys: 'soybean soy zs=f cbt grain dollar cents', sub: 'SOYBEAN \u00b7 CBOT soybean future (ZS=F) \u00b7 quoted in US cents per bushel' },
    { id: 'coffee', short: 'COFFEE', name: 'Coffee', market: 'usd', kind: 'usd', sym: 'KC=F', currency: 'USD', cents: true, prec: 2, unit: '/ lb', keys: 'coffee kc=f soft dollar cents', sub: 'COFFEE \u00b7 ICE coffee future (KC=F) \u00b7 quoted in US cents per pound' },
    { id: 'sugar', short: 'SUGAR', name: 'Sugar', market: 'usd', kind: 'usd', sym: 'SB=F', currency: 'USD', cents: true, prec: 2, unit: '/ lb', keys: 'sugar sb=f soft dollar cents', sub: 'SUGAR \u00b7 ICE sugar future (SB=F) \u00b7 quoted in US cents per pound' },
    { id: 'cotton', short: 'COTTON', name: 'Cotton', market: 'usd', kind: 'usd', sym: 'CT=F', currency: 'USD', cents: true, prec: 2, unit: '/ lb', keys: 'cotton ct=f soft dollar cents', sub: 'COTTON \u00b7 ICE cotton future (CT=F) \u00b7 quoted in US cents per pound' }
  ];
  var COMS = MCX_LIST.concat(USD_LIST);
  var COMS_BY_ID = {}; COMS.forEach(function (x) { COMS_BY_ID[x.id] = x; });
  function listForMode(mode) { return mode === 'usd' ? USD_LIST : MCX_LIST; }
  /* Candle size first, window second. Global USD contracts read Yahoo's own candles (1m to 1d);
     MCX's feed publishes 5m (1D), 30m (5D), 4h (1M) and daily (3M) bars only, so MCX offers every
     candle size that feed actually publishes plus 15m/1h/1W merged from those bars, and no 1m. */
  var TFS = [
    { key: '1m', range: '1d', interval: '1m', intraday: true },
    { key: '5m', range: '5d', interval: '5m', intraday: true, mcx: { win: '1D' } },
    { key: '15m', range: '5d', interval: '15m', intraday: true, mcx: { win: '1D', agg: 3, base: 300 } },
    { key: '30m', range: '5d', interval: '30m', intraday: true, mcx: { win: '5D' } },
    { key: '1h', range: '3mo', interval: '60m', intraday: true, mcx: { win: '5D', agg: 2, base: 1800 } },
    { key: '4h', range: '6mo', interval: '60m', agg: 4, intraday: true, mcx: { win: '1M' } },
    { key: '1D', range: '2y', interval: '1d', intraday: false, mcx: { win: '3M' } },
    { key: '1W', range: '5y', interval: '1wk', intraday: false, mcx: { win: '3M', agg: 5, base: 86400 } }
  ];
  var TF_BY_KEY = {}; TFS.forEach(function (r) { TF_BY_KEY[r.key] = r; });
  var TF_SECONDS = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '60m': 3600, '1d': 86400, '1wk': 604800 };
  function mergeBars(bars, n, base) {
    if (!n || n < 2 || !bars.length || !base) return bars;
    var span = n * base, out = [], cur = null;
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i], ts = Math.floor(b.time / span) * span;
      if (!cur || cur.time !== ts) { cur = { time: ts, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }; out.push(cur); }
      else { if (b.high > cur.high) cur.high = b.high; if (b.low < cur.low) cur.low = b.low; cur.close = b.close; cur.volume += b.volume || 0; }
    }
    return out;
  }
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
    active: false, view: null, body: null, instId: 'mcxgold', mode: 'mcx', lastByMode: { mcx: 'mcxgold', usd: 'usoil' },
    rangeKey: '30m', intlRangeKey: '1Y',
    searchOpen: false, searchIndex: 0, searchResults: [],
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
    var cur = inst && inst.cents ? '¢' : (inst && inst.currency === 'INR' ? '₹' : '$');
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
        return { bars: mergeBars(bars, r.agg, TF_SECONDS[r.interval]), meta: one.meta || {} };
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
  function rangeAllowed(inst, key) { var tf = TF_BY_KEY[key]; return !!inst && !!tf && (inst.kind !== 'mcx' || !!tf.mcx); }
  function defaultTf(inst) { return inst && inst.kind === 'mcx' ? '30m' : '1D'; }
  function fmtExpiry(iso) {
    if (!iso) return '';
    var p = String(iso).split('-'); if (p.length < 3) return String(iso);
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (+p[2]) + ' ' + (M[+p[1] - 1] || '') + ' ' + p[0];
  }
  /* Real MCX futures candles + live quote from the site's server-side MCX bridge (nearest active expiry). */
  function fetchMcxChart(inst, rangeKey) {
    var tf = rangeAllowed(inst, rangeKey) ? TF_BY_KEY[rangeKey] : TF_BY_KEY[defaultTf(inst)];
    var m = tf.mcx;
    var bkt = bucket(5000);
    var ck = 'mcx|' + inst.id + '|' + tf.key + '|' + bkt;
    if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
    var url = MCX_API + 'chart?id=' + encodeURIComponent(inst.id) + '&range=' + encodeURIComponent(m.win) + '&t=' + Date.now();
    return fetch(url, { cache: 'no-store', credentials: 'omit' }).then(function (res) {
      return res.text().then(function (t) { var j = null; try { j = JSON.parse(String(t).replace(/^\uFEFF/, '')); } catch (e) {} if (!res.ok || !j || !j.ok) throw new Error((j && j.message) || ('HTTP ' + res.status)); return j; });
    }).then(function (j) {
      var bars = [];
      (j.bars || []).forEach(function (b) {
        if (isNum(b.time) && isNum(b.open) && isNum(b.high) && isNum(b.low) && isNum(b.close)) bars.push({ time: +b.time, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: isNum(b.volume) ? +b.volume : 0 });
      });
      bars.sort(function (a, b) { return a.time - b.time; });
      bars = mergeBars(bars, m.agg, m.base);
      if (!bars.length) throw new Error('No price history returned');
      var q = j.quote || {}, last = bars[bars.length - 1];
      var price = isNum(q.price) ? +q.price : last.close;
      var prev = isNum(q.prev) ? +q.prev : (bars.length > 1 ? bars[bars.length - 2].close : price);
      var out = {
        inst: inst, rangeKey: tf.key, range: { key: tf.key, intraday: !!tf.intraday },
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
    if (!rangeAllowed(inst, rangeKey)) rangeKey = defaultTf(inst);
    if (inst.kind === 'mcx') return fetchMcxChart(inst, rangeKey);
    var r = TF_BY_KEY[rangeKey] || TF_BY_KEY['1D'];
    var bkt = bucket(bucketMs || (inst.kind === 'usd' ? 30000 : 60000));
    var ck = inst.id + '|' + r.key + '|' + bkt;
    if (state.cache[ck]) return Promise.resolve(state.cache[ck]);
    return Promise.all([fetchChart(inst.sym, r, bucketMs), fetchQuote(inst.sym, bucketMs)]).then(function (arr) {
      var res = arr[0], q = arr[1] || {};
      if (!res.bars.length) throw new Error('No price history returned');
      var last = res.bars[res.bars.length - 1];
      var price = q.regularMarketPrice != null ? +q.regularMarketPrice : (res.meta.regularMarketPrice != null ? +res.meta.regularMarketPrice : last.close);
      var prev = q.previousClose != null ? +q.previousClose : (res.bars.length > 1 ? res.bars[res.bars.length - 2].close : price);
      return { inst: inst, rangeKey: r.key, range: r, bars: res.bars, price: price, prev: prev, change: price - prev, changePct: prev ? ((price - prev) / prev) * 100 : null, time: q.regularMarketTime || res.meta.regularMarketTime || last.time, baseMeta: res.meta, source: 'yahoo', stale: false, quote: { open: last.open, high: q.regularMarketDayHigh != null ? +q.regularMarketDayHigh : last.high, low: q.regularMarketDayLow != null ? +q.regularMarketDayLow : last.low, prev: prev, volume: last.volume || 0 } };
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
    var ranges = TFS.map(function (r) { return '<button type="button" class="sfc-tf" data-sfc-range="' + r.key + '" aria-pressed="' + (r.key === state.rangeKey) + '">' + r.key + '</button>'; }).join('');
    var intlRanges = INTL_RANGES.map(function (r) { return '<button type="button" class="sfc-tf" data-sfc-iran="' + r.key + '" aria-pressed="' + (r.key === state.intlRangeKey) + '">' + r.key + '</button>'; }).join('');
    return '<div class="sfc" id="sfcApp">' +
      '<section class="sfc-card sfc-hero" aria-label="Commodity quote">' +
        '<div class="sfc-nav">' +
          '<div class="sfc-modes" role="group" aria-label="Commodity market">' +
            '<button type="button" class="sfc-mode is-on" data-sfc-mode="mcx" aria-pressed="true">MCX India</button>' +
            '<button type="button" class="sfc-mode" data-sfc-mode="usd" aria-pressed="false">Global USD</button>' +
          '</div>' +
          '<div class="sfc-search">' +
            '<svg class="sfc-search-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/></svg>' +
            '<input class="sfc-search-in" id="sfcSearchInput" type="search" role="combobox" aria-expanded="false" aria-controls="sfcSearchList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search gold, silver, crude oil, natural gas, copper" aria-label="Search commodities">' +
            '<button type="button" class="sfc-search-clear" data-sfc-search-clear aria-label="Clear search" hidden>\u00d7</button>' +
            '<ul class="sfc-search-list" id="sfcSearchList" role="listbox" aria-label="Matching commodities" hidden></ul>' +
          '</div>' +
        '</div>' +
        '<div class="sfc-head">' +
          '<div class="sfc-head-id"><div class="sfc-eyebrow"><span class="sfc-dot"></span><span id="sfcKind">Live market</span></div>' +
            '<h2 class="sfc-title" id="sfcTitle">\u2014</h2><p class="sfc-sub" id="sfcSub">\u2014</p></div>' +
          '<div class="sfc-head-px"><div class="sfc-price" id="sfcPrice">\u2014</div><div class="sfc-delta" id="sfcDelta" aria-live="polite">\u2014</div><div class="sfc-upd" id="sfcUpd">Loading chart\u2026</div></div>' +
        '</div>' +
        '<div class="sfc-metrics" id="sfcMetrics" aria-label="Session statistics"></div>' +
      '</section>' +
      '<section class="sfc-card sfc-chartcard" aria-label="Commodity price chart">' +
        '<div class="sfc-ctop"><div class="sfc-brand"><span class="sfc-sym" id="sfcChartSym">\u2014</span><span class="sfc-cname" id="sfcChartName">\u2014</span><span class="sfc-cmeta" id="sfcChartMeta"></span></div>' +
          '<div class="sfc-cactions"><div class="sfc-indset" role="group" aria-label="Moving averages"><button type="button" class="sfc-ind is-on" data-sfc-ma="20" aria-pressed="true"><i class="ma20"></i>MA 20</button><button type="button" class="sfc-ind is-on" data-sfc-ma="50" aria-pressed="true"><i class="ma50"></i>MA 50</button></div>' +
            '<div class="sfc-tfset" id="sfcRanges" role="group" aria-label="Chart time frame">' + ranges + '</div>' +
            '<button type="button" class="sfc-fsbtn" data-sfc-fs4 aria-label="Compare four charts side by side" title="Compare 4 charts side by side">' + svgGrid4() + '<span>4 charts</span></button>' +
            '<button type="button" class="sfc-fsbtn" data-sfc-fs aria-label="Expand chart to full screen" title="Open full screen charts">' + svgExpand() + '<span>Full screen</span></button></div></div>' +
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
      '<section class="sfc-card sfc-signal" id="sfcSignal" aria-label="Price range and key metrics"></section>' +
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
  function svgGrid4() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.6"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.6"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.6"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.6"/></svg>'; }
  function svgCursor() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v16l4.2-3.8 2.8 5 2.2-1.2-2.8-4.8H17L5 3z"/></svg>'; }
  function svgTrend() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17 20 6"/><circle cx="4" cy="17" r="1.9"/><circle cx="20" cy="6" r="1.9"/></svg>'; }
  function svgHline() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18"/><circle cx="9" cy="12" r="2"/></svg>'; }
  function svgUndo() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 0 14h-2"/></svg>'; }
  function svgTrash() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>'; }

  /* ---------------- main quote + chart ---------------- */
  function currentInst() { return COMS_BY_ID[state.instId] || MCX_LIST[0]; }
  function syncMainRanges() {
    var inst = currentInst();
    $$('[data-sfc-range]').forEach(function (b) {
      var k = b.getAttribute('data-sfc-range');
      var allow = rangeAllowed(inst, k);
      b.hidden = !allow;
      var on = allow && k === state.rangeKey;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function searchKeys(inst) { return (inst.short + ' ' + inst.name + ' ' + (inst.sym || '') + ' ' + (inst.keys || '')).toLowerCase(); }
  function filterComs(mode, q) {
    var list = listForMode(mode), s = String(q || '').trim().toLowerCase();
    if (!s) return list.slice();
    var words = s.split(/\s+/).filter(Boolean);
    return list.filter(function (x) { var k = searchKeys(x); return words.every(function (w) { return k.indexOf(w) >= 0; }); });
  }
  function updateSearchUI() {
    var inst = currentInst(), input = $('#sfcSearchInput'), clr = $('[data-sfc-search-clear]');
    if (input) {
      input.placeholder = state.mode === 'usd' ? 'Search USOIL, UKOIL, XAUUSD, silver, copper, corn' : 'Search gold, silver, crude oil, natural gas, copper';
      input.setAttribute('aria-label', state.mode === 'usd' ? 'Search global USD commodities' : 'Search MCX India commodities');
      if (!state.searchOpen && document.activeElement !== input) input.value = inst.short;
      else if (!state.searchOpen) input.value = inst.short;
    }
    if (clr) clr.hidden = !(state.searchOpen && input && input.value && input.value.toLowerCase() !== inst.short.toLowerCase());
    $$('[data-sfc-mode]').forEach(function (b) { var on = b.getAttribute('data-sfc-mode') === state.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function renderSearchList(q) {
    var list = $('#sfcSearchList'); if (!list) return;
    var rows = filterComs(state.mode, q);
    state.searchResults = rows; state.searchQuery = q || '';
    if (state.searchIndex >= rows.length) state.searchIndex = 0;
    if (!rows.length) {
      list.innerHTML = '<li class="sfc-search-empty" role="presentation">No matching ' + (state.mode === 'usd' ? 'USD contracts' : 'MCX contracts') + ' for \u201c' + esc(q) + '\u201d</li>';
    } else {
      list.innerHTML = rows.map(function (x, i) {
        var sel = i === state.searchIndex;
        var tag = x.kind === 'mcx' ? ('MCX \u00b7 \u20b9 ' + x.unit) : (x.kind === 'index' ? 'S&P GSCI index \u00b7 USD' : (x.sym + ' \u00b7 USD ' + x.unit));
        return '<li class="sfc-search-opt' + (sel ? ' is-active' : '') + '" id="sfcOpt' + i + '" role="option" aria-selected="' + (sel ? 'true' : 'false') + '" data-sfc-opt="' + x.id + '">' +
          '<span class="sfc-search-opt-main"><b>' + esc(x.name) + '</b><span>' + esc(x.short) + ' \u00b7 ' + esc(tag) + '</span></span>' +
          '<span class="sfc-search-opt-badge">' + (x.kind === 'mcx' ? 'MCX' : 'USD') + '</span></li>';
      }).join('');
    }
    var input = $('#sfcSearchInput');
    if (input) {
      input.setAttribute('aria-expanded', 'true');
      if (rows.length) input.setAttribute('aria-activedescendant', 'sfcOpt' + state.searchIndex); else input.removeAttribute('aria-activedescendant');
    }
  }
  function openSearch(q, selectAll) {
    state.searchOpen = true; state.searchIndex = 0;
    var input = $('#sfcSearchInput'), list = $('#sfcSearchList');
    if (!input || !list) return;
    if (selectAll && input.select) { try { input.select(); } catch (e) {} }
    renderSearchList(q || '');
    list.hidden = false;
    var wrap = input.closest('.sfc-search'); if (wrap) wrap.classList.add('is-open');
    var clr = $('[data-sfc-search-clear]'); if (clr) clr.hidden = !(input.value && input.value.toLowerCase() !== currentInst().short.toLowerCase());
    // query focus should show the full list: if value equals the selected label, show all
    if (!q && input.value && input.value.toLowerCase() === currentInst().short.toLowerCase()) renderSearchList('');
  }
  function closeSearch() {
    state.searchOpen = false; state.searchQuery = '';
    var input = $('#sfcSearchInput'), list = $('#sfcSearchList');
    if (list) list.hidden = true;
    if (input) { input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); input.value = currentInst().short; }
    var wrap = document.querySelector('.sfc-search'); if (wrap) wrap.classList.remove('is-open');
    var clr = $('[data-sfc-search-clear]'); if (clr) clr.hidden = true;
  }
  function moveSearch(delta) {
    var rows = state.searchResults || [];
    if (!rows.length) return;
    state.searchIndex = (state.searchIndex + delta + rows.length) % rows.length;
    renderSearchList(state.searchQuery || '');
    var list = $('#sfcSearchList'); var act = list ? list.querySelector('.sfc-search-opt.is-active') : null;
    if (act && act.scrollIntoView) { try { act.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }
  function selectInstrument(id, opts) {
    opts = opts || {};
    if (!COMS_BY_ID[id]) return;
    var inst = COMS_BY_ID[id];
    state.mode = inst.market || 'mcx';
    state.lastByMode[state.mode] = id;
    if (id !== state.instId) {
      state.instId = id;
      if (!rangeAllowed(inst, state.rangeKey)) state.rangeKey = defaultTf(inst);
      state.data = null;
      closeSearch();
      syncPills();
      disposeMainChart();
      var h0 = $('#sfcChart'); if (h0) h0.innerHTML = '';
      loadMain({});
    } else {
      closeSearch();
      syncPills();
    }
  }
  function setMode(mode) {
    if (mode !== 'mcx' && mode !== 'usd') return;
    if (state.mode === mode) { syncPills(); return; }
    state.mode = mode;
    var target = state.lastByMode[mode] || (mode === 'usd' ? 'usoil' : 'mcxgold');
    var tin = COMS_BY_ID[target];
    if (!rangeAllowed(tin, state.rangeKey)) state.rangeKey = defaultTf(tin);
    selectInstrument(target);
  }
  function syncPills() { syncMainRanges(); updateSearchUI(); }
  function metaFor(inst) { return inst.kind === 'mcx' ? 'Live MCX futures' : (inst.kind === 'usd' ? 'Global USD futures' : 'S&P GSCI index'); }
  function instSub(inst, data) {
    var tf = data && data.rangeKey ? ' \u00b7 ' + data.rangeKey + ' candles' : '';
    if (inst.kind === 'mcx' && data && data.contract && data.contract.name) {
      var c = data.contract;
      return 'MCX ' + c.name + ' · expires ' + fmtExpiry(c.expiry) + ' · lot ' + (isNum(c.lot) ? c.lot : '—') + ' · quoted in ₹ ' + inst.unit + tf;
    }
    return (inst.sub || '') + tf;
  }
  var RELATED = {
    mcxgold: ['mcxsilver', 'mcxgoldm', 'goldten', 'goldguinea'], mcxsilver: ['mcxgold', 'mcxsilverm', 'silvermic'],
    crude: ['mcxcrudeoilm', 'natgas', 'natgasmini'], natgas: ['natgasmini', 'crude', 'copper'],
    copper: ['aluminium', 'zinc', 'zincmini', 'nickel'], aluminium: ['copper', 'zinc', 'nickel'], zinc: ['zincmini', 'copper', 'aluminium'], nickel: ['copper', 'aluminium', 'zinc'],
    mcxgoldm: ['mcxgold', 'goldpetal', 'goldten'], mcxsilverm: ['mcxsilver', 'silvermic', 'mcxgold'], mcxcrudeoilm: ['crude', 'natgas'],
    goldpetal: ['mcxgold', 'mcxgoldm', 'goldten'], goldten: ['mcxgold', 'mcxgoldm', 'goldguinea'], goldguinea: ['mcxgold', 'mcxgoldm', 'goldpetal'],
    silvermic: ['mcxsilver', 'mcxsilverm', 'mcxgold'], natgasmini: ['natgas', 'crude'], zincmini: ['zinc', 'copper', 'aluminium'], elecdmbl: ['crude', 'natgas', 'copper'],
    spgsci: ['usoil', 'xauusd', 'xagusd', 'xcuusd'], usoil: ['ukoil', 'xngusd', 'spgsci', 'mcxcrudeoilm'], ukoil: ['usoil', 'xngusd', 'spgsci'],
    xauusd: ['xagusd', 'xptusd', 'mcxgold'], xagusd: ['xauusd', 'xptusd', 'mcxsilver'], xptusd: ['xauusd', 'xagusd'], xngusd: ['usoil', 'natgasmini', 'spgsci'],
    xcuusd: ['aluusd', 'xauusd', 'copper'], aluusd: ['xcuusd', 'nickel', 'aluminium'], corn: ['wheat', 'soybean', 'spgsci'], wheat: ['corn', 'soybean', 'spgsci'], soybean: ['corn', 'wheat', 'spgsci'],
    coffee: ['sugar', 'cotton', 'spgsci'], sugar: ['coffee', 'cotton', 'spgsci'], cotton: ['sugar', 'coffee', 'spgsci']
  };
  function rangeBarSfc(label, low, high, cur, fmt) {
    if (!isNum(low) || !isNum(high) || high <= low) {
      return '<div class="sfc-range"><div class="sfc-range-head"><span>' + esc(label) + '</span><strong>\u2014</strong></div><div class="sfc-range-track is-neutral"></div></div>';
    }
    var pos = Math.max(0, Math.min(100, ((cur - low) / (high - low)) * 100));
    var txt = fmt(low) + ' \u2013 ' + fmt(high);
    return '<div class="sfc-range"><div class="sfc-range-head"><span>' + esc(label) + '</span><strong>' + esc(txt) + '</strong></div>' +
      '<div class="sfc-range-track" role="img" aria-label="' + esc(label + ': ' + txt + ', current ' + fmt(cur)) + '"><span class="sfc-range-mark" style="left:' + pos.toFixed(1) + '%"></span></div>' +
      '<div class="sfc-range-ends"><span>' + esc(fmt(low)) + '</span><span>' + esc(fmt(high)) + '</span></div></div>';
  }
  function retChipSfc(label, pct) {
    return '<span class="sfc-ret"><i>' + esc(label) + '</i><b class="' + (!isNum(pct) ? '' : pct >= 0 ? 'sfc-up' : 'sfc-down') + '">' + (isNum(pct) ? esc(fmtPct(pct)) : '\u2014') + '</b></span>';
  }
  function rangeReturnsSfc(bars, price, periods) {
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
      if (!ref && src.length && Math.abs(src[0].time - target) <= 20 * 86400) ref = src[0];
      out.push({ key: p.key, pct: ref && ref.close ? ((price - ref.close) / ref.close) * 100 : null });
    });
    return { low: lo, high: hi, returns: out };
  }

  function renderSignal(data) {
    var host = $('#sfcSignal'); if (!host) return;
    var inst = data.inst, q = data.quote || {}, last = data.bars[data.bars.length - 1] || {};
    var dayLow = isNum(q.low) ? q.low : last.low, dayHigh = isNum(q.high) ? q.high : last.high;
    var fmt = function (v) { return fmtPrice(v, inst); };
    var facts;
    if (inst.kind === 'mcx') {
      var c = data.contract || {};
      facts = [['Contract', c.name || inst.name], ['Expiry', fmtExpiry(c.expiry) || '\u2014'], ['Lot size', isNum(c.lot) ? String(c.lot) : '\u2014'], ['Quote unit', '\u20b9 ' + inst.unit], ['Open interest', isNum(q.oi) ? fmtVol(q.oi) : '\u2014'], ['Volume', isNum(q.volume) ? fmtVol(q.volume) : '\u2014']];
    } else {
      facts = [['Instrument', inst.kind === 'index' ? 'S&P GSCI index' : 'USD futures'], ['Symbol', inst.sym || '\u2014'], ['Quote unit', (inst.cents ? '\u00a2 ' : '$ ') + inst.unit], ['Prev close', isNum(data.prev) ? fmt(data.prev) : '\u2014'], ['Day high', isNum(dayHigh) ? fmt(dayHigh) : '\u2014'], ['Day low', isNum(dayLow) ? fmt(dayLow) : '\u2014']];
    }
    var factsHtml = facts.map(function (f) { return '<div class="sfc-fact"><span class="sfc-mk">' + esc(f[0]) + '</span><b class="sfc-fv">' + esc(f[1]) + '</b></div>'; }).join('');
    var relList = RELATED[inst.id] || [];
    var relHtml = relList.map(function (id) { var r = COMS_BY_ID[id]; return r ? '<button type="button" class="sfc-relbtn" data-sfc-related="' + id + '">' + esc(r.short) + '</button>' : ''; }).join('');
    var periods = inst.kind === 'mcx' ? [{ key: '1W', days: 7 }, { key: '1M', days: 30 }, { key: '3M', days: 90 }] : [{ key: '1W', days: 7 }, { key: '1M', days: 30 }, { key: '3M', days: 90 }, { key: '6M', days: 182 }, { key: '1Y', days: 365 }];
    var rangeLabelTxt = inst.kind === 'mcx' ? '3-month range' : '52-week range';
    host.innerHTML = '<div class="sfc-sect-head sfc-sig-head"><div><div class="sfc-eyebrow">Signal board</div><h3 class="sfc-h3">Price range &amp; key metrics</h3>' +
      '<p class="sfc-note">Where the current price sits in today\u2019s range and the period range, with returns and contract facts.</p></div>' +
      (relHtml ? '<div class="sfc-related" aria-label="Related instruments"><span>Related</span>' + relHtml + '</div>' : '') + '</div>' +
      '<div class="sfc-sig-grid"><div class="sfc-sig-ranges">' +
        rangeBarSfc('Day range', dayLow, dayHigh, data.price, fmt) +
        '<div id="sfcSigPeriod">' + rangeBarSfc(rangeLabelTxt, null, null, data.price, fmt) + '</div>' +
      '</div><div class="sfc-sig-tiles">' + factsHtml + '</div></div>' +
      '<div class="sfc-sig-lower"><div class="sfc-returns" id="sfcSigReturns"><span class="sfc-ret-k">Returns</span>' + periods.map(function (p) { return retChipSfc(p.key, null); }).join('') + '</div>' +
      '<span class="sfc-sig-src">Range and returns are calculated from the same real ' + (inst.kind === 'mcx' ? 'MCX' : 'Yahoo Finance') + ' candle history.</span></div>';
    var seq = (state.sigSeq = (state.sigSeq || 0) + 1), instId = inst.id;
    var job = inst.kind === 'mcx' ? fetchMcxChart(inst, '1D') : fetchChart(inst.sym, { key: '2Y', range: '2y', interval: '1d' }, 60000, 1).then(function (r) { return { bars: r.bars }; });
    job.then(function (extra) {
      if (seq !== state.sigSeq || !state.active || state.instId !== instId) return;
      var bars = extra.bars || []; if (!bars.length) return;
      var res = rangeReturnsSfc(bars, data.price, periods);
      var pEl = $('#sfcSigPeriod'); if (pEl) pEl.innerHTML = rangeBarSfc(rangeLabelTxt, res.low, res.high, data.price, fmt);
      if (inst.kind === 'mcx') {
        // 3M range first (feed limit), then upgrade to a 52-week range when the daily contract feed covers a year.
      }
      var rEl = $('#sfcSigReturns'); if (rEl) rEl.innerHTML = '<span class="sfc-ret-k">Returns</span>' + res.returns.map(function (x) { return retChipSfc(x.key, x.pct); }).join('');
    }).catch(function () {});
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
    if (cs) cs.textContent = inst.kind === 'mcx' ? ('MCX ' + inst.short.toUpperCase().replace('MCX ', '')) : (inst.kind === 'usd' ? inst.short : 'S&P GSCI');
    if (cn) cn.textContent = inst.name + (inst.kind === 'mcx' && data.contract && data.contract.name ? ' \u00b7 ' + data.contract.name : (inst.kind === 'index' ? ' \u00b7 S&P GSCI' : (inst.kind === 'usd' ? ' \u00b7 ' + inst.short + ' (' + inst.sym + ')' : '')));
    if (cm) cm.textContent = (inst.cents ? '\u00a2 \u00b7 ' : (inst.currency === 'INR' ? '\u20b9 \u00b7 ' : '$ \u00b7 ')) + rangeLabel(data.rangeKey) + (inst.kind === 'mcx' && data.contract && data.contract.expiry ? ' \u00b7 Expiry ' + fmtExpiry(data.contract.expiry) : '');
    var sum = $('#sfcSummary');
    if (sum && data.bars.length) {
      var lo = Infinity, hi = -Infinity; data.bars.forEach(function (b) { if (b.low < lo) lo = b.low; if (b.high > hi) hi = b.high; });
      var first = data.bars[0].open, ret = first ? ((data.price - first) / first) * 100 : 0;
      sum.innerHTML = '<strong>' + esc(data.rangeKey) + ' candles</strong> · ' + esc(fmtPrice(lo, inst)) + ' – ' + esc(fmtPrice(hi, inst)) + ' · <span class="' + (ret >= 0 ? 'sfc-up' : 'sfc-down') + '">' + esc(fmtPct(ret)) + '</span> over the window · ' + data.bars.length + ' candles';
    }
    renderMetrics(data);
    renderSignal(data);
  }
  function rangeLabel(key) { return key + ' candles'; }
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
  function ptFromEv(ev, cv, chart, candle) {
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
  function chartPointFromEvent(ev) { return ptFromEv(ev, $('#sfcDraw'), state.chart, state.candle); }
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
    paintDraw(g, items, chart, candle, plotW, H);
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
    if (s) s.textContent = 'Search MCX India commodities or global USD contracts like USOIL, XAUUSD and copper, with live charts and 4-chart comparison.';
    var head = (state.view || document).querySelector('.ab-head');
    var badge = head ? head.querySelector('.ab-badge') : null;
            if (badge) { if (!state.badgeEl) { state.badgeEl = badge; state.badgeOrig = badge.innerHTML; } badge.textContent = 'MCX India & Global USD \u00b7 4-chart compare'; }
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
    // refresh each pane's data in place: rebuilding the pane DOM would close an open search or studies menu
    if (state.fs && Date.now() - state.lastFsRefresh > 55000) { state.lastFsRefresh = Date.now(); loadFsAll(); }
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
  function mkPaneObj(id, rangeKey) {
    var inst = COMS_BY_ID[id] || COMS[0];
    return {
      id: inst.id, i: 0, rangeKey: rangeAllowed(inst, rangeKey) ? rangeKey : defaultTf(inst), tool: 'cursor',
      ind: { s1: 20, s2: 50, on1: state.ma[20] !== false, on2: state.ma[50] !== false, vol: true },
      chart: null, candle: null, vol: null, ma1: null, ma2: null, bars: null, cv: null, host: null, ro: null,
      hits: null, hi: 0, drag: null
    };
  }
  function openFs(layoutArg) {
    if (state.fs) return;
    state.fsTrigger = document.activeElement;
    var initLayout = layoutArg === '1' ? '1' : '4';
    var defaults = ['mcxgold', 'crude', 'usoil', 'xauusd', 'mcxsilver', 'spgsci'];
    var panes = [];
    if (state.instId) panes.push(state.instId);
    defaults.forEach(function (id) { if (panes.length < 4 && panes.indexOf(id) < 0) panes.push(id); });
    COMS.forEach(function (x) { if (panes.length < 4 && panes.indexOf(x.id) < 0) panes.push(x.id); });
    var el = document.createElement('div');
    el.className = 'sfc-fs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Commodity comparison charts');
    state.fs = { el: el, layout: initLayout, panes: panes.slice(0, 4).map(function (id, i) { var p = mkPaneObj(id, state.rangeKey); p.i = i; return p; }), seq: 0 };
    el.innerHTML = '<div class="sfc-fs-inner">' +
      '<div class="sfc-fs-head"><div><h3 class="sfc-fs-title">Compare commodities</h3><p class="sfc-fs-eyebrow">MCX India futures, global USD contracts like USOIL / XAUUSD and the S&amp;P GSCI index</p></div>' +
      '<div class="sfc-fs-tools"><div class="sfc-tfset" role="group" aria-label="Full screen layout"><button type="button" class="sfc-tf' + (initLayout === '1' ? ' is-on' : '') + '" data-sfc-fslay="1" aria-pressed="' + (initLayout === '1') + '">1 chart</button><button type="button" class="sfc-tf' + (initLayout === '4' ? ' is-on' : '') + '" data-sfc-fslay="4" aria-pressed="' + (initLayout === '4') + '">4 charts</button></div>' +
      '<div class="sfc-tfset" role="group" aria-label="Chart time frame" id="sfcFsRanges">' + TFS.map(function (r) { return '<button type="button" class="sfc-tf" data-sfc-fsrange="' + r.key + '" aria-pressed="false">' + r.key + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="sfc-fsclose" data-sfc-fsclose aria-label="Close full screen comparison">' + IC_CLOSE_STR + '<span>Close</span></button></div></div>' +
      '<div class="sfc-fs-body" id="sfcFsBody"></div>' +
      '<div class="sfc-fs-foot"><span>MCX India: live exchange feed via Groww \u00b7 Global USD, S&amp;P GSCI &amp; watchlist: Yahoo Finance \u00b7 educational only</span><span id="sfcFsUpd"></span></div></div>';
    document.body.appendChild(el);
    document.body.classList.add('sfc-fs-open');
    document.documentElement.classList.add('sfc-fs-open');
    el.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t === el || (t.closest && t.closest('[data-sfc-fsclose]'))) { closeFs(); return; }
      var lay = t.closest && t.closest('[data-sfc-fslay]');
      if (lay) { var lv = lay.getAttribute('data-sfc-fslay') === '4' ? '4' : '1'; if (state.fs && state.fs.layout !== lv) { state.fs.layout = lv; $$('[data-sfc-fslay]', el).forEach(function (b) { var on = b.getAttribute('data-sfc-fslay') === lv; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); renderFsPanes(); } return; }
      var rb = t.closest && t.closest('[data-sfc-fsrange]');
      if (rb) { var rk = rb.getAttribute('data-sfc-fsrange'); var f0 = state.fs && state.fs.panes[0]; if (f0 && TF_BY_KEY[rk] && rk !== f0.rangeKey && rangeAllowed(COMS_BY_ID[f0.id] || COMS[0], rk)) { f0.rangeKey = rk; syncFsRanges(); loadFsPane(0); } return; }
      // ---- per-pane controls: every chart owns its search, range, rail and studies ----
      var po = t.closest && t.closest('[data-sfc-popt]');
      if (po) { panePick(state.fs && state.fs.panes[+po.getAttribute('data-pane')], po.getAttribute('data-sfc-popt')); return; }
      var ib = t.closest && t.closest('[data-sfc-pindbtn]');
      if (ib) { var ip = state.fs && state.fs.panes[+ib.getAttribute('data-sfc-pindbtn')]; if (ip) { state.fs.panes.forEach(function (o) { if (o !== ip) paneIndOpen(o, false); }); paneIndOpen(ip); } return; }
      if (!(t.closest && t.closest('[data-sfc-pind]'))) fsPanes().forEach(function (o) { paneIndOpen(o, false); });
      var pt = t.closest && t.closest('[data-sfc-ptool]');
      if (pt) { var pp = state.fs && state.fs.panes[+pt.getAttribute('data-pane')]; if (pp) { var want = pt.getAttribute('data-sfc-ptool'); pp.tool = pp.tool === want ? 'cursor' : want; drawPaneBar(pp); } return; }
      var pact = t.closest && t.closest('[data-sfc-pact]');
      if (pact) { var pa = state.fs && state.fs.panes[+pact.getAttribute('data-pane')]; if (pa) { var arr = paneDrawList(pa); if (pact.getAttribute('data-sfc-pact') === 'undo') arr.pop(); else arr.length = 0; if (!arr.length) delete state.drawings[pa.id + ':' + pa.rangeKey]; drawPaneBar(pa); paneRedraw(pa); } return; }
      if (!(t.closest && t.closest('.sfc-pane-srch'))) fsPanes().forEach(function (o) { paneSearchClose(o); });
    });
    el.addEventListener('change', function (ev) {
      var t = ev.target, fs = state.fs; if (!fs) return;
      if (t.getAttribute && t.getAttribute('data-sfc-ptf') != null) { var pr = fs.panes[+t.getAttribute('data-sfc-ptf')]; if (pr && TF_BY_KEY[t.value] && rangeAllowed(COMS_BY_ID[pr.id] || COMS[0], t.value)) { pr.rangeKey = t.value; loadFsPane(pr.i); } return; }
      if (t.getAttribute && t.getAttribute('data-sfc-pon')) {
        var pn = fs.panes[+t.getAttribute('data-pane')], k = t.getAttribute('data-sfc-pon');
        if (pn) { if (k === 'vol') pn.ind.vol = !!t.checked; else if (k === 's1') pn.ind.on1 = !!t.checked; else pn.ind.on2 = !!t.checked; paneStudies(pn); }
        return;
      }
      if (t.getAttribute && t.getAttribute('data-sfc-pnum')) {
        var pq = fs.panes[+t.getAttribute('data-pane')]; if (!pq) return;
        var key = t.getAttribute('data-sfc-pnum'), v = Math.round(Number(t.value));
        if (!isFinite(v)) v = pq.ind[key];
        v = Math.max(2, Math.min(400, v)); t.value = v; pq.ind[key] = v; paneStudies(pq);
      }
    });
    el.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t.getAttribute && t.getAttribute('data-sfc-pq') != null) { var ps = state.fs && state.fs.panes[+t.getAttribute('data-sfc-pq')]; if (ps) paneSearch(ps, t.value); }
    });
    el.addEventListener('focusin', function (ev) {
      var t = ev.target; if (!(t.getAttribute && t.getAttribute('data-sfc-pq') != null)) return;
      // the field shows the current contract, so a click selects it and typing replaces it
      if (t.select) { try { t.select(); } catch (e) {} }
      var p = state.fs && state.fs.panes[+t.getAttribute('data-sfc-pq')];
      fsPanes().forEach(function (o) { if (o !== p) paneSearchClose(o); });
    });
    el.addEventListener('focusout', function (ev) {
      var t = ev.target; if (!(t.getAttribute && t.getAttribute('data-sfc-pq') != null)) return;
      var p = state.fs && state.fs.panes[+t.getAttribute('data-sfc-pq')];
      setTimeout(function () { if (p && document.activeElement !== t) { paneSearchClose(p); t.value = (COMS_BY_ID[p.id] || COMS[0]).short; } }, 160);
    });
    el.addEventListener('keydown', function (ev) {
      var t = ev.target;
      if (t.getAttribute && t.getAttribute('data-sfc-pq') != null) {
        var p = state.fs && state.fs.panes[+t.getAttribute('data-sfc-pq')];
        var list = p ? $('#sfcPList' + p.i, el) : null, open = list && !list.hidden;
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
      if (t && t.getAttribute && t.getAttribute('data-sfc-pq') != null) {
        var p = state.fs.panes[+t.getAttribute('data-sfc-pq')];
        var list = p ? state.fs.el.querySelector('#sfcPList' + p.i) : null;
        if (p && list && !list.hidden) { ev.preventDefault(); ev.stopPropagation(); paneSearchClose(p); return; }
      }
      ev.preventDefault(); closeFs();
    };
    document.addEventListener('keydown', state.fsKey, true);
    renderFsPanes();
    requestAnimationFrame(function () { var btn = el.querySelector('[data-sfc-fsclose]'); if (btn) btn.focus(); });
  }
  var IC_CLOSE_STR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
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
    var row = $('#sfcFsRanges', fs.el);
    // each pane carries its own range in the 4-chart layout, so the shared row only drives the single chart
    if (row) row.hidden = fs.layout === '4';
    var inst = COMS_BY_ID[fs.panes[0].id] || COMS[0], cur = fs.panes[0].rangeKey;
    $$('[data-sfc-fsrange]', fs.el).forEach(function (b) {
      var k = b.getAttribute('data-sfc-fsrange'), allow = rangeAllowed(inst, k);
      b.hidden = !allow;
      var on = allow && k === cur; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function paneHtml(p) {
    var inst = COMS_BY_ID[p.id] || COMS[0];
    var tfs = TFS.filter(function (r) { return rangeAllowed(inst, r.key); });
    return '<section class="sfc-pane" data-pane-i="' + p.i + '" aria-label="' + esc(inst.name) + '">' +
      '<div class="sfc-pane-head"><div class="sfc-pane-srch">' +
        '<input class="sfc-pq" id="sfcPq' + p.i + '" data-sfc-pq="' + p.i + '" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="sfcPList' + p.i + '" aria-label="Search a commodity for chart ' + (p.i + 1) + '" autocomplete="off" spellcheck="false" value="' + esc(inst.short) + '">' +
        '<ul class="sfc-plist" id="sfcPList' + p.i + '" role="listbox" aria-label="Commodities for chart ' + (p.i + 1) + '" hidden></ul></div>' +
      '<select class="sfc-ptf" data-sfc-ptf="' + p.i + '" aria-label="Time frame for chart ' + (p.i + 1) + '">' + tfs.map(function (r) { return '<option value="' + r.key + '"' + (r.key === p.rangeKey ? ' selected' : '') + '>' + r.key + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="sfc-rbtn" data-sfc-pindbtn="' + p.i + '" aria-expanded="false" aria-controls="sfcPInd' + p.i + '" aria-label="Indicators for chart ' + (p.i + 1) + '" title="Indicators">' + svgInd() + '</button>' +
      '<div class="sfc-pane-px"><b data-pane-price="' + p.i + '">—</b><span data-pane-delta="' + p.i + '">—</span></div></div>' +
      '<div class="sfc-pane-sub" data-pane-sub="' + p.i + '">' + esc(inst.kind === 'mcx' ? 'Live MCX futures' : (inst.kind === 'usd' ? inst.short + ' \u00b7 Global USD' : (inst.sub || ''))) + '</div>' +
      '<div class="sfc-pane-bar" data-sfc-pbar="' + p.i + '" role="toolbar" aria-label="Drawing tools for chart ' + (p.i + 1) + '"></div>' +
      '<div class="sfc-pind" id="sfcPInd' + p.i + '" data-sfc-pind="' + p.i + '" role="group" aria-label="Indicators for chart ' + (p.i + 1) + '" hidden></div>' +
      '<div class="sfc-pane-chart" data-pane-chart="' + p.i + '">' +
        '<div class="sfc-pane-cv" data-pane-cv="' + p.i + '"></div>' +
        '<canvas class="sfc-pane-draw" data-pane-draw="' + p.i + '" aria-hidden="true"></canvas>' +
        '<div class="sfc-skel sfc-skel-sm" aria-hidden="true"></div></div></section>';
  }
  function renderFsPanes() {
    var fs = state.fs; if (!fs) return;
    var body = $('#sfcFsBody', fs.el); if (!body) return;
    fsDisposeCharts();
    syncFsRanges();
    var list = fsPanes();
    body.className = 'sfc-fs-body';
    if (fs.layout === '4') body.classList.add('is-grid');
    var title = $('.sfc-fs-title', fs.el);
    if (title) title.textContent = fs.layout === '4' ? 'Compare commodities' : ('Commodity chart \u00b7 ' + ((COMS_BY_ID[fs.panes[0].id] || COMS[0]).short));
    body.innerHTML = list.map(paneHtml).join('');
    list.forEach(function (p) {
      p.host = body.querySelector('[data-pane-cv="' + p.i + '"]');
      p.cv = body.querySelector('[data-pane-draw="' + p.i + '"]');
      drawPaneBar(p);
      loadFsPane(p.i);
    });
  }
  function loadFsPane(i) {
    var fs = state.fs; if (!fs) return;
    var p = fs.panes[i]; if (!p) return;
    var host = p.host || (p.host = fs.el.querySelector('[data-pane-cv="' + i + '"]'));
    var cv = p.cv || (p.cv = fs.el.querySelector('[data-pane-draw="' + i + '"]'));
    if (!host) return;
    var inst = COMS_BY_ID[p.id] || COMS[0], rangeKey = p.rangeKey;
    // keep the pane's range select in step when the shared row (1-chart layout) drives it
    var tsel = fs.el.querySelector('[data-sfc-ptf="' + i + '"]'); if (tsel && tsel.value !== rangeKey) tsel.value = rangeKey;
    var sub = fs.el.querySelector('[data-pane-sub="' + i + '"]'); if (sub) sub.textContent = inst.kind === 'mcx' ? 'Live MCX futures' : (inst.sub || '');
    disposePaneChart(p);
    host.innerHTML = '<div class="sfc-skel sfc-skel-sm" aria-hidden="true"></div>';
    var pEl = fs.el.querySelector('[data-pane-price="' + i + '"]'), dEl = fs.el.querySelector('[data-pane-delta="' + i + '"]');
    if (pEl) pEl.textContent = '—'; if (dEl) { dEl.textContent = '—'; dEl.className = ''; }
    loadLC().then(function () { return loadInstrument(inst, rangeKey); }).then(function (data) {
      if (!state.fs || state.fs !== fs || p.id !== inst.id || p.rangeKey !== rangeKey) return;
      host.innerHTML = '';
      var built = buildChart(host, inst, data);
      p.chart = built.chart; p.candle = built.candle; p.vol = built.vol; p.ma1 = built.ma20; p.ma2 = built.ma50; p.bars = data.bars;
      paneStudies(p);
      if (root.ResizeObserver && cv) { p.ro = new ResizeObserver(function () { paneSize(p); paneRedraw(p); }); p.ro.observe(host); }
      p.chart.timeScale().subscribeVisibleLogicalRangeChange(function () { paneSize(p); paneRedraw(p); });
      paneSize(p); paneBind(p); paneRedraw(p); drawPaneBar(p);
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
    fsPanes().forEach(function (p) { loadFsPane(p.i); });
  }
  function refreshFsPanes(force) { renderFsPanes(); }
  function closeFs() {
    var fs = state.fs; if (!fs) return;
    if (state.fsKey) { document.removeEventListener('keydown', state.fsKey, true); state.fsKey = null; }
    fsDisposeCharts(); state.fs = null;
    try { fs.el.remove(); } catch (e) {}
    document.body.classList.remove('sfc-fs-open'); document.documentElement.classList.remove('sfc-fs-open');
    var tr = state.fsTrigger; state.fsTrigger = null; if (tr && tr.focus) { try { tr.focus(); } catch (e) {} }
  }

  /* ---------------- per-pane workstations: every chart owns its search, range, drawings and studies ---------------- */
  function svgInd() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l4.5-5.5 3.5 3 8-8"/><path d="M4 20h16"/></svg>'; }
  function filterAllComs(q) {
    var s = String(q || '').trim().toLowerCase();
    if (!s) return COMS.slice();
    var words = s.split(/\s+/).filter(Boolean);
    return COMS.filter(function (x) { var k = searchKeys(x); return words.every(function (w) { return k.indexOf(w) >= 0; }); });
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
    var cv = p.cv; if (!cv || cv._sfcPaneBound) return; cv._sfcPaneBound = true;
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
    var row = function (k, label, on) {
      return '<div class="sfc-inrow"><input type="checkbox" id="sfcPIn' + p.i + '-' + k + '" data-sfc-pon="' + k + '" data-pane="' + p.i + '"' + (on ? ' checked' : '') +
        '><label class="sfc-inm" for="sfcPIn' + p.i + '-' + k + '">' + label + '</label>';
    };
    var num = function (k) {
      return '<input class="sfc-innum" type="number" inputmode="numeric" min="2" max="400" step="1" value="' + ind[k] + '" data-sfc-pnum="' + k + '" data-pane="' + p.i + '" aria-label="' + k.toUpperCase() + ' period on chart ' + (p.i + 1) + '">';
    };
    return '<p class="sfc-indh">Studies on this chart</p>' +
      row('s1', 'SMA 1', ind.on1) + num('s1') + '</div>' +
      row('s2', 'SMA 2', ind.on2) + num('s2') + '</div>' +
      row('vol', 'Volume', ind.vol) + '</div>' +
      '<p class="sfc-indf">Computed here from this chart\u2019s own candles.</p>';
  }
  function paneIndOpen(p, on) {
    var fs = state.fs; if (!fs || !p) return;
    var box = fs.el.querySelector('[data-sfc-pind="' + p.i + '"]'), btn = fs.el.querySelector('[data-sfc-pindbtn="' + p.i + '"]');
    if (!box) return;
    if (on === undefined) on = box.hidden;
    if (on) box.innerHTML = paneIndHtml(p);
    box.hidden = !on;
    if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { var f = box.querySelector('input'); if (f) f.focus(); }
  }
  function drawPaneBar(p) {
    var fs = state.fs; if (!fs || !p) return;
    var bar = fs.el.querySelector('[data-sfc-pbar="' + p.i + '"]'); if (!bar) return;
    var n = paneDrawList(p).length;
    bar.innerHTML =
      '<button type="button" class="sfc-rbtn' + (p.tool === 'cursor' ? ' is-on' : '') + '" data-sfc-ptool="cursor" data-pane="' + p.i + '" aria-pressed="' + (p.tool === 'cursor') + '" title="Crosshair" aria-label="Crosshair on chart ' + (p.i + 1) + '">' + svgCursor() + '</button>' +
      '<button type="button" class="sfc-rbtn' + (p.tool === 'trend' ? ' is-on' : '') + '" data-sfc-ptool="trend" data-pane="' + p.i + '" aria-pressed="' + (p.tool === 'trend') + '" title="Trend line" aria-label="Trend line on chart ' + (p.i + 1) + '">' + svgTrend() + '</button>' +
      '<button type="button" class="sfc-rbtn' + (p.tool === 'hline' ? ' is-on' : '') + '" data-sfc-ptool="hline" data-pane="' + p.i + '" aria-pressed="' + (p.tool === 'hline') + '" title="Horizontal line" aria-label="Horizontal line on chart ' + (p.i + 1) + '">' + svgHline() + '</button>' +
      '<span class="sfc-psep" role="separator"></span>' +
      '<button type="button" class="sfc-rbtn" data-sfc-pact="undo" data-pane="' + p.i + '"' + (n ? '' : ' disabled') + ' title="Undo" aria-label="Undo last drawing on chart ' + (p.i + 1) + '">' + svgUndo() + '</button>' +
      '<button type="button" class="sfc-rbtn" data-sfc-pact="clear" data-pane="' + p.i + '"' + (n ? '' : ' disabled') + ' title="Clear drawings" aria-label="Clear drawings on chart ' + (p.i + 1) + '">' + svgTrash() + '</button>';
    if (p.cv) p.cv.classList.toggle('is-tool', p.tool !== 'cursor');
  }
  function paneSearch(p, q) {
    var fs = state.fs; if (!fs || !p) return;
    var list = fs.el.querySelector('#sfcPList' + p.i), inp = fs.el.querySelector('[data-sfc-pq="' + p.i + '"]');
    if (!list || !inp) return;
    p.hits = filterAllComs(q).slice(0, 30); p.hi = 0;
    if (!p.hits.length) list.innerHTML = '<li class="sfc-popt" role="presentation">No commodity matches \u201c' + esc(q) + '\u201d</li>';
    else list.innerHTML = p.hits.map(function (x, i) {
      return '<li class="sfc-search-opt sfc-popt' + (i === 0 ? ' is-active' : '') + '" id="sfcPOpt' + p.i + '_' + i + '" role="option" aria-selected="' + (i === 0) + '" data-sfc-popt="' + x.id + '" data-pane="' + p.i + '">' +
        '<span class="sfc-search-opt-main"><b>' + esc(x.name) + '</b><span>' + esc(x.short) + ' \u00b7 ' + esc(x.kind === 'mcx' ? 'MCX \u00b7 \u20b9 ' + x.unit : (x.sym ? x.sym + ' \u00b7 USD ' + x.unit : 'S&P GSCI index')) + '</span></span>' +
        '<span class="sfc-search-opt-badge">' + (x.kind === 'mcx' ? 'MCX' : 'USD') + '</span></li>';
    }).join('');
    list.hidden = false;
    inp.setAttribute('aria-expanded', 'true');
    if (p.hits.length) inp.setAttribute('aria-activedescendant', 'sfcPOpt' + p.i + '_0'); else inp.removeAttribute('aria-activedescendant');
  }
  function paneSearchClose(p) {
    var fs = state.fs; if (!fs || !p) return;
    var list = fs.el.querySelector('#sfcPList' + p.i), inp = fs.el.querySelector('[data-sfc-pq="' + p.i + '"]');
    if (list) list.hidden = true;
    if (inp) { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
  }
  function paneSearchStep(p, d) {
    if (!p || !p.hits || !p.hits.length) return;
    p.hi = Math.max(0, Math.min(p.hits.length - 1, (p.hi || 0) + d));
    var fs = state.fs, list = fs && fs.el.querySelector('#sfcPList' + p.i), inp = fs && fs.el.querySelector('[data-sfc-pq="' + p.i + '"]');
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
    var fs = state.fs; if (!fs || !p || !COMS_BY_ID[id]) return;
    var inst = COMS_BY_ID[id];
    p.id = inst.id;
    if (!rangeAllowed(inst, p.rangeKey)) p.rangeKey = defaultTf(inst);
    var inp = fs.el.querySelector('[data-sfc-pq="' + p.i + '"]'); if (inp) inp.value = inst.short;
    paneSearchClose(p);
    // the time-frame list follows the contract: MCX's feed publishes no 1m candles
    var sel = fs.el.querySelector('[data-sfc-ptf="' + p.i + '"]');
    if (sel) sel.innerHTML = TFS.filter(function (r) { return rangeAllowed(inst, r.key); }).map(function (r) { return '<option value="' + r.key + '"' + (r.key === p.rangeKey ? ' selected' : '') + '>' + r.key + '</option>'; }).join('');
    syncFsRanges();
    loadFsPane(p.i);
  }

  /* ---------------- FAQ / mount / events ---------------- */
  function mountFaq() {
    var host = document.getElementById('mkFaq'), title = document.getElementById('mkFaqTitle');
    if (title) title.textContent = 'Commodity data rules, in plain terms';
    if (!host) return;
    var items = [
      { q: 'Where do the commodity quotes, index levels and candle history come from?', a: 'MCX India contracts are real MCX futures. Their prices, day high/low, volume, open interest and candles are read from the live MCX exchange feed through Groww by this site\u2019s own server bridge, refreshed every 15 seconds while the tab is open. The Global USD contracts (USOIL, UKOIL, XAUUSD, silver, metals, grains and softs) and the S&P GSCI index are real international futures and index data from Yahoo Finance, refreshed every 30 seconds; the last-tick time above each chart always shows the exact timestamp, and exchange feeds can be delayed.' },
      { q: 'How does the search work?', a: 'Pick MCX India or Global USD, then type a name or ticker in the search bar \u2014 for example gold, crude oil, natural gas, copper, zinc, USOIL, UKOIL, XAUUSD, XAGUSD, corn or cotton. A list of matching contracts opens; use the mouse or the up/down arrow keys and Enter to load one. The range buttons and chart controls adapt to the instrument you pick.' },
      { q: 'What is the difference between MCX India and Global USD?', a: 'MCX India shows rupee-quoted MCX futures for the nearest active expiry contract (for example Gold 5 Feb 2027 or Crude Oil 19 Jan 2027) with the contract name, expiry and lot size printed below the price. Global USD shows dollar-quoted international benchmarks \u2014 USOIL is the WTI crude future (CL=F), UKOIL is Brent (BZ=F), XAUUSD is COMEX gold (GC=F) and so on; metals and energy are in US dollars per ounce, pound, tonne or MMBtu, and grains and softs are in US cents per bushel or pound exactly as Yahoo Finance publishes them. No currency conversion and no synthetic values are used.' },
      { q: 'Which candle sizes can I pick on the commodity charts?', a: 'Every chart has its own time-frame select: 5m, 15m, 30m, 1h, 4h, 1D and 1W. Global USD contracts and the S&P GSCI index are read straight from Yahoo Finance candles from 1 minute up, so every size is exact. The live MCX feed publishes 5-minute candles for its 1-day window, 30-minute candles for its 5-day window and daily candles for 3 months, so MCX 5m, 30m and 1D are those published bars; 15m (three 5m bars), 1h (two 30m bars), 4h (four 30m bars) and 1W (five daily bars) are those same real bars merged into longer candles \u2014 never estimated. MCX has no 1-minute feed, so no 1m option is offered for MCX contracts.' },
      { q: 'What happens when I open 4 charts or full screen, and can I draw on the chart?', a: 'The 4 charts button (and the full-screen button) opens a comparison workspace where each chart is fully independent: its own search box (type any MCX India or global USD contract), its own time-frame select (1m to 1W), its own drawing rail (crosshair, trend line, horizontal line, undo, clear) and its own studies menu (SMA 1 and SMA 2 periods, Volume on or off) computed from that chart\u2019s own candles. Use the 1 chart / 4 charts switch at the top to change the layout; in the single-chart layout one time-frame row drives that chart. Drawings stay in this browser, keyed by instrument and time frame, so a pane and the main chart show the same drawings for the same contract. Escape or Close leaves the workspace.' },
      { q: 'Which international commodities are listed in the watchlist below?', a: 'Fourteen US-listed commodity futures from Yahoo Finance: gold, silver, platinum, WTI crude, Brent crude, natural gas, copper, aluminium, corn, wheat, soybean, coffee, sugar and cotton, with the S&P GSCI index chart above them. Grains and softs are shown in US cents per bushel or pound as Yahoo Finance quotes them (currency USX).' },
      { q: 'Is the NIFTY option chain shown on this tab?', a: 'No. The NSE option chain belongs to the Live Indices tab (indices and F&O stocks) and is hidden while the Commodity tab is open.' },
      { q: 'Is this investment or trading advice?', a: 'No. The Commodity tab is an educational market viewer built from live exchange and public market data. Prices are indicative and can be delayed; nothing here is a recommendation to trade. Verify every figure with your broker or the exchange before acting.' }
    ];
    var cats = [{ id: 'c1', label: 'Data & refresh' }, { id: 'c2', label: 'Search & markets' }, { id: 'c3', label: 'Contracts' }, { id: 'c4', label: 'Charts & watchlist' }, { id: 'c5', label: 'Disclaimer' }];
    if (root.SHFaqGlass && root.SHFaqGlass.mount) root.SHFaqGlass.mount(host, { prefix: 'sfcfaq', items: items, cats: cats, catOf: ['c1', 'c2', 'c2', 'c3', 'c4', 'c4', 'c4', 'c5'], aria: 'Commodity FAQ categories', search: 'Search commodity questions' });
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
      if (inst.kind === 'mcx' || (inst.kind === 'usd' && state.tick % 2 === 0) || state.tick % 4 === 0) refreshLive();
    }, 15000);
    state.intlTimer = setInterval(function () { if (state.active) refreshIntl(); }, 60000);
  }

  function bindEvents() {
    var body = state.body; if (!body || body._sfcEvents) return; body._sfcEvents = true;
    body.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest || !state.active) return;
      var opt = t.closest('[data-sfc-opt]');
      if (opt) { e.preventDefault(); selectInstrument(opt.getAttribute('data-sfc-opt')); return; }
      var modeBtn = t.closest('[data-sfc-mode]');
      if (modeBtn) { setMode(modeBtn.getAttribute('data-sfc-mode')); return; }
      var clearBtn = t.closest('[data-sfc-search-clear]');
      if (clearBtn) { var inp = $('#sfcSearchInput'); if (inp) { inp.value = ''; inp.focus(); openSearch('', false); renderSearchList(''); } return; }
      var rel = t.closest('[data-sfc-related]');
      if (rel) { e.preventDefault(); selectInstrument(rel.getAttribute('data-sfc-related')); return; }
      var fs4 = t.closest('[data-sfc-fs4]');
      if (fs4) { openFs('4'); return; }
      var rb = t.closest('[data-sfc-range]');
      if (rb) { var rk = rb.getAttribute('data-sfc-range'); if (rk && rangeAllowed(COMS_BY_ID[state.instId] || COMS[0], rk) && rk !== state.rangeKey) { state.rangeKey = rk; syncPills(); var cs = $('#sfcChart'); if (cs) cs.innerHTML = '<div class="sfc-skel" aria-hidden="true"></div>'; disposeMainChart(); loadMain({}); } return; }
      var tire = t.closest('[data-sfc-iran]');
      if (tire) { var ik = tire.getAttribute('data-sfc-iran'); if (ik) { state.intlRangeKey = ik; loadIntlChart(); } return; }
      var fsb = t.closest('[data-sfc-fs]');
      if (fsb) { openFs('4'); return; }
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
    body.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'sfcSearchInput') {
        state.searchOpen = true; state.searchIndex = 0;
        var list = $('#sfcSearchList'); if (list) list.hidden = false;
        var wrap = e.target.closest('.sfc-search'); if (wrap) wrap.classList.add('is-open');
        renderSearchList(e.target.value);
        var clr = $('[data-sfc-search-clear]'); if (clr) clr.hidden = !(e.target.value && e.target.value.toLowerCase() !== currentInst().short.toLowerCase());
      }
    });
    body.addEventListener('focusin', function (e) {
      if (e.target && e.target.id === 'sfcSearchInput' && !state.searchOpen) openSearch('', true);
    });
    body.addEventListener('keydown', function (e) {
      var target = e.target;
      if (target && target.id === 'sfcSearchInput') {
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
        var wrap = e.target && e.target.closest ? e.target.closest('.sfc-search') : null;
        if (!wrap) closeSearch();
      });
    }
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
    syncPills(); closeSearch();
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
    _loaded: true, open: openCommodity, close: closeCommodity, _mcxList: MCX_LIST, _usdList: USD_LIST, _select: selectInstrument,
    refresh: function () { refreshLive(); refreshIntl(); }, _state: state, _coms: COMS, _ranges: TFS,
    _load: function (id, rk) { return loadInstrument(COMS_BY_ID[id] || COMS[0], rk || '1Y'); }
  };
  install();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
})();
