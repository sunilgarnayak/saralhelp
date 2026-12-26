/* Markets studio — candlestick charts on our own candle files plus the live exchange feed
   (TradingView Lightweight Charts engine, Apache-2.0) + Yahoo snapshot quotes.
   Intraday for NSE/BSE symbols: /wp-json/saralhelp/v1/markets/intraday (proxy over Groww).
   Published candles: agent/finance/chart-series.mjs -> R2.
   Source: wp/dash-markets.js. R2: media/site/dash-markets.vN.js. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var LIVE = 'https://saralhelp.com/media/site/data/finance-live.json';
  var ETFS = [['NIFTYBEES.NS', 'Nippon India Nifty 50 ETF', 'NIFTY 50'], ['GOLDBEES.NS', 'Nippon India Gold BeES', 'Domestic gold price'], ['BANKBEES.NS', 'Nippon India Bank BeES', 'NIFTY Bank'], ['JUNIORBEES.NS', 'Nippon India Nifty Next 50 ETF', 'NIFTY Next 50'], ['ITBEES.NS', 'Nippon India Nifty IT ETF', 'NIFTY IT'], ['MON100.NS', 'Motilal Oswal Nasdaq 100 ETF', 'Nasdaq 100']];

  function mount(el, ctx) {
    var C = root.SHCore; var esc = C.esc;
    var cache = null; var charts = {}; var active = 'live-indices';
    var names = { 'live-indices': 'Live Indices', 'stock-fundamentals': 'Stock Fundamentals', 'gold-silver': 'Gold & Silver', 'ipos-etfs': 'IPOs & ETFs' };

    el.innerHTML = '<div class="ab-head mk-head"><h2 class="ab-title mk-flow" id="mkTitle" style="font-family:var(--ab-serif)">Live Indices</h2></div>' +
      '<div id="mkBody" class="mk-body"></div>' +
      '<section class="ab-section" aria-labelledby="mkFaqTitle"><h3 class="ab-card-title" id="mkFaqTitle" style="text-align:center">Market data rules, in plain terms</h3><div id="mkFaq" class="fqg-host"></div></section>';
    el.classList.add('mk');

    var $ = function (s) { return el.querySelector(s); };
    function fmt(n, d) { return isFinite(n) ? Number(n).toLocaleString('en-IN', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) : '—'; }
    function pctCls(v) { return v >= 0 ? 'ab-pos' : 'ab-neg'; }
    function arrow(v) { return v >= 0 ? '▲' : '▼'; }
    function fetchSnapshot() {
      if (cache) return Promise.resolve(cache);
      return C.fetchJSON(LIVE + '?t=' + Date.now()).then(function (j) {
        if (!j || !j.quotes) throw new Error('empty snapshot');
        // normalise to array; note snapshot time (refreshed by the scheduled job, ~30 min cadence)
        j.as_of = j.as_of || new Date().toISOString();
        cache = j; return j;
      });
    }
    function fetchQ(symbols) {
      return fetchSnapshot().then(function (j) {
        var m = qBySym(j), qs = symbols.map(function (s) { return m[s]; }).filter(Boolean);
        return { as_of: j.as_of, quotes: qs };
      });
    }
    function qBySym(j) { var m = {}, qs = j.quotes || {}; if (Array.isArray(qs)) qs.forEach(function (q) { m[q.symbol] = q; }); else Object.keys(qs).forEach(function (k) { var q = qs[k]; m[(q && q.symbol) || k] = q; }); return m; }
    function ago(iso) { try { return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }

    function spark(canvasId, data, up) {
      if (!root.Chart || !data || data.length < 2) return;
      var cv = document.getElementById(canvasId); if (!cv) return;
      if (charts[canvasId]) charts[canvasId].destroy();
      var cs = getComputedStyle(el), col = up ? cs.getPropertyValue('--ab-pos').trim() : cs.getPropertyValue('--ab-neg').trim();
      var grad = cv.getContext('2d').createLinearGradient(0, 0, 0, 110); grad.addColorStop(0, up ? 'rgba(15,107,74,.16)' : 'rgba(214,31,38,.14)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      charts[canvasId] = new root.Chart(cv, { type: 'line', data: { labels: data.map(function (_, i) { return i; }), datasets: [{ data: data, borderColor: col, backgroundColor: grad, borderWidth: 2, pointRadius: 0, fill: true, tension: .3 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } }, animation: { duration: C.reduce.matches ? 0 : 450 } } });
    }
    /* ---- Charts: TradingView's Lightweight Charts engine + our own candles -------------------
   free, unlimited by construction: the engine is Apache-2.0 (no embed licence, no symbol
       lock, no per-view quota) and the candles are ours - agent/finance/chart-series.mjs publishes
       42 indices from every region x 7 intervals to R2 (1m/5m every 5 min, the rest every 30). */
    var LC_URL = 'https://saralhelp.com/media/site/lightweight-charts.v4.2.3.js';
    var CHART_BASE = 'https://saralhelp.com/media/site/data/chart/';
    /* Live intraday: our own proxy over Groww's NSE/BSE bars (the service behind the stock desk).
       It carries every NSE stock AND the indices, so one path serves each symbol on the chart. */
    var INTRA_API = 'https://saralhelp.com/wp-json/saralhelp/v1/markets/intraday?symbol=';
    var INTRA_TF = { 0: '1m', 1: '5m', 2: '10m', 3: '15m', 4: '1h', 5: '4h' };
    /* TradingView-style intervals. Yahoo has no 10-minute interval, so 10m pairs two of our 5m bars. */
    var TFS = [['1m', '7d-1m'], ['5m', '60d-5m'], ['10m', '60d-5m'], ['15m', '60d-15m'], ['1h', '1y-60m'], ['4h', '1y-60m'], ['1D', '1y-1d'], ['1W', '5y-1wk'], ['1M', 'max-1mo']];
    var COL = { up: '#0F6B4A', down: '#D61F26', s20: '#B7791F', s50: '#5B6472', e1: '#0F3FC4', e2: '#0A5F63', bb: '#8E8E93' };
    /* Studies the viewer switches on, with their own periods. SMA has its own on/off (the MA toggle
       above the chart); the rest live here and are remembered on this device. */
    var ST = { sma: [20, 50], ema: [9, 21], bb: [20, 2], rsi: [14, 70, 30], on: { ema: false, bb: false, rsi: false, vol: true } };
    var AGG = { 2: 2, 5: 4 }; // 10m = two 5m bars, 4h = four 1h bars
    var MOVERS = 'https://saralhelp.com/media/site/data/chart/movers.json';
    var INDICES_URL = 'https://saralhelp.com/media/site/data/chart/indices.json';
    var STOCKS_URL = 'https://saralhelp.com/media/site/data/chart/stocks.json';
    var STOCK_CHART = 'https://saralhelp.com/media/site/data/chart/stocks/';
    /* daily/weekly/monthly are the only intervals stocks are published in (indices keep all 8) */
    var STOCK_TFS = { 6: 1, 7: 1, 8: 1 };
    var lcPromise = null, chartApi = null, mainSeries = null, volSeries = null, line20 = null, line50 = null;
    var emaA = null, emaB = null, bbU = null, bbM = null, bbL = null, rsiApi = null, rsiS = null, rsiLines = [], syncing = false, indLab = '';
    var datasets = {}, curSym = '^NSEI', tf = 1, curBars = [], snap = null, smaOn = true, obOn = false, obPrim = null, meta = null, metaSym = '';
    /* the last index the viewer opened is remembered on this device, so a reload
       reopens the same symbol instead of dropping back to NIFTY 50 */
    try { var _savedSym = window.localStorage.getItem('shmk-sym'); if (_savedSym) curSym = _savedSym; } catch (e) {}
    /* Drawings are anchored to bar index + price, so they stay put through zoom, pan and interval
       changes; they are kept per index in localStorage. */
    var MEMBERS_URL = 'https://saralhelp.com/media/site/data/chart/members.json';
    var MEMBER_LABELS = { '^NSEI': 'NIFTY 50', '^NSEBANK': 'Bank NIFTY', '^CNXIT': 'NIFTY IT', '^CNXSC': 'NIFTY Smallcap 100' };
    var mvData = null, memData = null, idxData = null, stockData = null, stockSet = {}, manifestP = null;
    /* 20x20, 1.5px stroke, currentColor - one icon family, no emoji, no mixed weights. */
    function svg(d) { return '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
    var ICONS = {
      '': svg('<circle cx="10" cy="10" r="3.6"/><path d="M10 1.6v3M10 15.4v3M1.6 10h3M15.4 10h3"/>'),
      trend: svg('<path d="M5.2 14.8L14.8 5.2"/><circle cx="5" cy="15" r="1.6"/><circle cx="15" cy="5" r="1.6"/>'),
      hline: svg('<path d="M4.5 10h11"/><circle cx="3.2" cy="10" r="1.6"/><circle cx="16.8" cy="10" r="1.6"/>'),
      vline: svg('<path d="M10 4.5v11"/><circle cx="10" cy="3.2" r="1.6"/><circle cx="10" cy="16.8" r="1.6"/>'),
      rect: svg('<rect x="4" y="5.5" width="12" height="9" rx="1"/>'),
      fib: svg('<path d="M4 5.5h12M4 9.17h9.5M4 12.83h7M4 14.5h12"/>'),
      undo: svg('<path d="M5 8.5h7.5a3.5 3.5 0 0 1 0 7H9"/><path d="M7.5 5L4 8.5 7.5 12"/>'),
      clear: svg('<path d="M4 6h12M8 6V4.5h4V6M6 6l.6 9.5A1.5 1.5 0 0 0 8.1 17h3.8a1.5 1.5 0 0 0 1.5-1.5L14 6"/>'),
      del: svg('<path d="M4 6h12M8 6V4.5h4V6M6 6l.6 9.5A1.5 1.5 0 0 0 8.1 17h3.8a1.5 1.5 0 0 0 1.5-1.5L14 6"/><path d="M8.4 9.4l3.2 3.2M11.6 9.4l-3.2 3.2"/>'),
      full: svg('<path d="M8 3.5H3.5V8M12 3.5h4.5V8M8 16.5H3.5V12M12 16.5h4.5V12"/>'),
      ind: svg('<path d="M3.5 7h13M3.5 13h13"/><circle cx="8" cy="7" r="1.9"/><circle cx="12.5" cy="13" r="1.9"/>')
    };
    var TOOLS = [['', 'Cursor'], ['trend', 'Trend line'], ['hline', 'Horizontal line'], ['vline', 'Vertical line'], ['rect', 'Rectangle'], ['fib', 'Fib retracement']];
    var tool = '', drawInk = '#0F1115', drawCard = '#FFFFFF';
    var mainDrawer = null, activeDrawer = null;
    /* 4-chart full-screen layout: four independent panes, each with its own index picker and drawer. */
    var grid = { on: false, pref: '1', syms: ['^NSEI', '^GSPC', '^GDAXI', '^N225'], panes: [] };
    function intraday(n) { return n <= 5; }
    /* NSE trades 09:15-15:30 IST, Monday to Friday. The reader's clock decides whether to ask
       again; the payload decides what may be drawn, so a wrong clock costs only a cached request. */
    function nseOpenLive() {
      var d = new Date(Date.now() + 19800 * 1000), wd = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
      return wd >= 1 && wd <= 5 && m >= 555 && m <= 930;
    }

    function css() {
      if (document.getElementById('mk-mk-css')) return;
      var s = document.createElement('style'); s.id = 'mk-mk-css';
      /* Apple-style surface: hairline separators instead of boxes, one accent per number, and space
         doing the grouping work. Tokens stay local so nothing here leaks into the other studios. */
      s.textContent = '.mk{--mk-hair:rgba(0,0,0,.075);--mk-hair2:rgba(0,0,0,.16);--mk-sub:#6E6E73;--mk-ter:#86868B;--mk-fill:rgba(120,120,128,.13);--mk-panel:#FFFFFF;--mk-up:#0F6B4A;--mk-down:#D61F26;--mk-ink:#0F1115;' +
        '--mk-glass:rgba(255,255,255,.70);--mk-glass-fs:rgba(255,255,255,.92);--mk-glassb:rgba(255,255,255,.9);' +
        '--mk-sheen:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0) 20%);' +
        '--mk-glasss:0 0 0 1px rgba(10,31,51,.055),0 1px 2px rgba(10,31,51,.06),0 18px 40px -18px rgba(10,31,51,.22),0 48px 90px -46px rgba(10,31,51,.32),inset 0 0 0 1px rgba(255,255,255,1),inset 0 1px 0 rgba(255,255,255,1)}' +
        'html[data-theme="dark"] .mk{--mk-hair:rgba(255,255,255,.10);--mk-hair2:rgba(255,255,255,.22);--mk-sub:#A1A1A6;--mk-ter:#8E8E93;--mk-fill:rgba(120,120,128,.26);--mk-panel:#121A27;--mk-ink:#F5F5F7;' +
        '--mk-glass:rgba(18,26,39,.62);--mk-glass-fs:rgba(18,26,39,.93);--mk-glassb:rgba(255,255,255,.13);' +
        '--mk-sheen:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,0) 22%);' +
        '--mk-glasss:0 0 0 1px rgba(0,0,0,.4),0 1px 2px rgba(0,0,0,.35),0 18px 40px -18px rgba(0,0,0,.6),0 48px 90px -46px rgba(0,0,0,.8),inset 0 0 0 1px rgba(255,255,255,.06),inset 0 1px 0 rgba(255,255,255,.14)}' +
        '.mk-body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI Variable Text","Segoe UI",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}' +
        '.mk-body .ab-card{border-radius:16px;border-color:var(--mk-hair);box-shadow:none}' +
        '.mk-mono{font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums}' +
        '.mk-eyebrow{display:block;font-size:15px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--mk-ink)}' +
        /* only the index label carries the animated ink-flow gradient; the price stays solid ink */
        '#mkPrice>.mk-eyebrow.mk-flow{font-size:clamp(15px,1.35vw,20px);letter-spacing:.09em;line-height:1.2}' +
        '.mk-quote{margin-top:14px}' +
        '.mk-note{font-size:12.5px;line-height:1.5;color:var(--mk-ter)}' +
        '.mk-top{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;flex-wrap:wrap;padding:2px 0 20px}' +
        '.mk-top{padding-bottom:20px}' +
        '.mk-topright{display:flex;align-items:center;gap:16px;flex-wrap:wrap}' +
        '.mk-seg{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:10px;background:var(--mk-fill)}' +
        '.mk-tf{font:inherit;font-size:12.5px;font-weight:500;color:var(--mk-sub);background:transparent;border:0;border-radius:8px;padding:0 11px;min-height:30px;min-width:36px;cursor:pointer;transition:background .12s,color .12s}' +
        '.mk-tf:hover{color:var(--mk-ink)}' +
        '.mk-tf[aria-pressed="true"]{background:var(--ab-card);color:var(--mk-ink);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.12),0 0 0 .5px rgba(0,0,0,.06)}' +
        'html[data-theme="dark"] .mk-tf[aria-pressed="true"]{background:rgba(255,255,255,.16)}' +
        '.mk-togs{display:inline-flex;align-items:center;gap:14px}' +
        '.mk-tog{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;color:var(--mk-sub);cursor:pointer;min-height:30px}' +
        '.mk-tog:hover{color:var(--mk-ink)}' +
        '.mk-tog input{margin:0;width:15px;height:15px;accent-color:#0F6B4A;cursor:pointer}' +
        /* owner: the price block, Top gainers and Top losers sit in one row */
        '.mk-quote{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;padding:0 0 20px}' +
        /* the eyebrow sits centred over the price number, and the delta line centres under it */
        '.mk-quote>#mkPrice{flex:0 1 auto;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center}' +
        '.mk-dock{flex:1 1 auto;min-width:0;display:flex;justify-content:flex-end}' +
        '@media(max-width:900px){.mk-quote{align-items:flex-start}.mk-dock{flex-basis:100%;justify-content:flex-start}}' +
        '.mk-price{font-size:clamp(34px,3.8vw,48px);font-weight:500;letter-spacing:-.04em;line-height:1.02;color:var(--mk-ink);margin-top:6px}' +
        '.mk-delta{display:flex;align-items:baseline;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:10px;font-size:17px;font-weight:600}' +
        '.mk-up{color:var(--mk-up)}' +
        '.mk-down{color:var(--mk-down)}' +
        '.mk-vs{font-size:13px;font-weight:400;color:var(--mk-ter)}' +
                '.mk-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#C7C7CC;margin-right:7px;vertical-align:1px}' +
        '.mk-dot[data-state="live"]{background:#0F6B4A}' +
        '.mk-tools{position:absolute;left:10px;top:10px;z-index:5;display:flex;flex-direction:column;align-items:center;gap:1px;padding:4px;border-radius:11px;background:var(--mk-panel);border:1px solid var(--mk-hair);box-shadow:0 6px 22px rgba(0,0,0,.13),0 1px 2px rgba(0,0,0,.06)}' +
        'html[data-theme="dark"] .mk-tools{box-shadow:0 6px 22px rgba(0,0,0,.55),0 1px 2px rgba(0,0,0,.4)}' +
        '.mk-tool{display:inline-flex;align-items:center;justify-content:center;width:31px;height:31px;padding:0;color:var(--mk-sub);background:transparent;border:0;border-radius:7px;cursor:pointer;transition:background .12s,color .12s}' +
        '.mk-tool:hover:not([disabled]){background:var(--mk-fill);color:var(--mk-ink)}' +
        '.mk-tool[aria-pressed="true"]{background:var(--mk-ink);color:var(--mk-panel)}' +
        '.mk-tool[disabled]{opacity:.28;cursor:default}' +
        '.mk-tool:focus-visible{outline:2px solid var(--mk-up);outline-offset:1px}' +
        '.mk-rail-sep{width:15px;height:1px;background:var(--mk-hair2);margin:4px 0;flex:none}' +
        '.mk-quiet{font:inherit;font-size:12.5px;font-weight:500;color:var(--mk-sub);background:transparent;border:0;padding:0 4px;min-height:30px;cursor:pointer}' +
        '.mk-quiet:hover:not([disabled]){color:var(--mk-ink)}' +
        '.mk-quiet[disabled]{opacity:.4;cursor:default}' +
        '.mk-tfnote{margin:0 0 8px;font-size:12.5px;color:var(--mk-sub)}' +
        /* The chart section sits on the masthead's own plate: 24px radius, 62% white over a 28px frost,
           a white hairline, an inset top highlight and a soft cast shadow (14,29,46 .62 in dark).
           The tool rail lives in the plate's left gutter, so it never covers a candle or the legend. */
        '.mk-stage{position:relative;margin:14px 0 0;padding:16px 16px 12px 58px;border-radius:24px;background-color:var(--mk-glass);background-image:var(--mk-sheen);-webkit-backdrop-filter:blur(28px) saturate(180%);backdrop-filter:blur(28px) saturate(180%);border:1px solid var(--mk-glassb);box-shadow:var(--mk-glasss)}' +
        '.mk-chartwrap{position:relative;padding:0}' +
        '.mk-chart{height:520px;width:100%}' +
        '.mk-chart[data-tool]{cursor:crosshair}' +
        '.mk-tools{left:-50px;top:2px}' +
        '.mk-fs .mk-tools{top:10px;left:-50px}' +
        '.mk-stage.mk-fs{position:fixed;inset:0;z-index:9000;padding:8px 16px 14px 66px;display:flex;flex-direction:column;overflow:hidden;background-color:var(--mk-glass-fs);border:0;border-radius:0;box-shadow:none}' +
        '.mk-fs .mk-chartwrap{flex:1 1 auto;min-height:0;margin-top:4px}' +
        '.mk-fs .mk-chart{height:100%}' +
        // the search field and the interval row ride above the full-screen overlay; toggleFull sets the top padding
        '.mk.mk-ison .mk-top{position:fixed;top:0;left:0;right:0;z-index:9001;padding:14px 16px;background:var(--mk-panel);border-bottom:1px solid var(--mk-hair);align-items:center;gap:12px}' +
        '.mk.mk-ison .mk-topright{gap:12px}' +
        'html.mk-noscroll,html.mk-noscroll body{overflow:hidden}' +
        '.mk-chart[aria-busy="true"]{opacity:.55}' +
        '.mk-ind{position:absolute;left:52px;top:12px;z-index:6;width:252px;padding:12px 13px 11px;border:1px solid var(--mk-hair);border-radius:13px;background:var(--mk-panel);box-shadow:0 24px 54px -26px rgba(8,12,20,.6),0 2px 6px -3px rgba(8,12,20,.12)}' +
        'html[data-theme="dark"] .mk-ind{box-shadow:0 26px 56px -26px rgba(0,0,0,.9),0 1px 3px rgba(0,0,0,.5)}' +
        '.mk-ind[hidden]{display:none}' +
        '.mk-indh{margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mk-ter)}' +
        '.mk-inrow{display:flex;align-items:center;gap:7px;min-height:32px;font-size:13px;color:var(--mk-ink)}' +
        '.mk-inrow>input[type="checkbox"]{flex:none;margin:0;width:15px;height:15px;accent-color:#0F6B4A;cursor:pointer}' +
        '.mk-inm{flex:1 1 auto;font-weight:500;cursor:pointer}' +
        '.mk-innum{flex:none;width:46px;height:26px;padding:0 4px;text-align:center;border:1px solid var(--mk-hair2);border-radius:7px;background:transparent;color:var(--mk-ink);font:inherit;font-size:12px;font-variant-numeric:tabular-nums;-moz-appearance:textfield}' +
        '.mk-innum:focus-visible{outline:2px solid var(--mk-up);outline-offset:1px}' +
        '.mk-insub{gap:6px}' +
        '.mk-inlab2{font-size:10px;letter-spacing:.05em;text-transform:uppercase;color:var(--mk-ter)}' +
        '.mk-insub .mk-inlab2:first-child{flex:1 1 auto}' +
        '.mk-inf{margin:8px 0 0;padding-top:8px;border-top:1px solid var(--mk-hair);font-size:11px;line-height:1.45;color:var(--mk-ter)}' +
      '.mk-volno{margin-left:auto;font-size:10px;color:var(--mk-ter)}' +
        '.mk-rsi{height:132px;margin-top:4px;flex:none}' +
        '.mk-rsi[hidden]{display:none}' +
        '.mk-fs .mk-ind{top:16px;left:58px}' +
        '.mk-fs .mk-chartwrap{display:flex;flex-direction:column}' +
        '.mk-fs .mk-chart{flex:1 1 auto;min-height:0;height:auto}' +
        /* 4-chart layout: the control appears only in full screen; the grid sits where the single chart was. */
        '.mk-lay{display:none}' +
        '.mk-ison .mk-lay{display:inline-flex}' +
        '.mk-grid{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:10px;flex:1 1 auto;min-height:0}' +
        '.mk-grid[hidden]{display:none}' +
        '.mk-gridon .mk-chart,.mk-gridon .mk-rsi,.mk-gridon .mk-legend{display:none}' +
        '.mk-pane{position:relative;display:flex;flex-direction:column;min-height:0;min-width:0;border:1px solid var(--mk-hair);border-radius:14px;background:rgba(255,255,255,.34);overflow:hidden}' +
        'html[data-theme="dark"] .mk-pane{background:rgba(255,255,255,.03)}' +
        '.mk-pane[data-active]{border-color:var(--mk-hair2)}' +
        '.mk-phead{display:flex;align-items:center;gap:8px;padding:7px 10px 5px;min-width:0}' +
        '.mk-psel{min-width:0;max-width:62%;height:26px;padding:0 22px 0 8px;border:1px solid var(--mk-hair);border-radius:8px;background:var(--mk-panel);color:var(--mk-ink);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;text-overflow:ellipsis;-webkit-appearance:none;appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--mk-sub) 50%),linear-gradient(135deg,var(--mk-sub) 50%,transparent 50%);background-position:calc(100% - 13px) 11px,calc(100% - 9px) 11px;background-size:4px 4px,4px 4px;background-repeat:no-repeat}' +
        '.mk-psel:focus-visible{outline:2px solid var(--mk-up);outline-offset:1px}' +
        '.mk-ppx{margin-left:auto;font-size:12px;color:var(--mk-sub);white-space:nowrap}' +
        '.mk-ppx b{color:var(--mk-ink);font-weight:600}' +
        '.mk-pchart{flex:1 1 auto;min-height:0;position:relative}' +
        '.mk-pchart[data-tool]{cursor:crosshair}' +
        /* Each pane carries its own search, interval, drawing rail and studies, so four charts on
           screen are four independent workstations instead of one shared toolbar. */
        '.mk-psrch{position:relative;flex:1 1 auto;min-width:0;max-width:56%}' +
        '.mk-pq{width:100%;height:26px;padding:0 8px;border:1px solid var(--mk-hair);border-radius:8px;background:var(--mk-panel);color:var(--mk-ink);font:inherit;font-size:12.5px;font-weight:600;text-overflow:ellipsis}' +
        '.mk-pq::placeholder{color:var(--mk-ter);font-weight:500}' +
        '.mk-pq:focus-visible{outline:2px solid var(--mk-up);outline-offset:1px}' +
        '.mk-plist{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:9;max-height:216px;overflow:auto;margin:0;padding:4px;list-style:none;border:1px solid var(--mk-hair);border-radius:10px;background:var(--mk-panel);box-shadow:0 18px 44px -24px rgba(8,12,20,.55)}' +
        '.mk-plist[hidden]{display:none}' +
        '.mk-popt{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:6px 8px;border-radius:7px;font-size:12.5px;line-height:1.35;color:var(--mk-ink);cursor:pointer}' +
        '.mk-popt:hover,.mk-popt[aria-selected="true"]{background:var(--mk-fill)}' +
        '.mk-popt .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '.mk-popt .rg{flex:none;font-size:11px;color:var(--mk-ter);white-space:nowrap}' +
        '.mk-ptf{flex:none;height:26px;padding:0 19px 0 7px;border:1px solid var(--mk-hair);border-radius:8px;background:var(--mk-panel);color:var(--mk-ink);font:inherit;font-size:12px;font-weight:600;cursor:pointer;-webkit-appearance:none;appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--mk-sub) 50%),linear-gradient(135deg,var(--mk-sub) 50%,transparent 50%);background-position:calc(100% - 12px) 11px,calc(100% - 8px) 11px;background-size:4px 4px,4px 4px;background-repeat:no-repeat}' +
        '.mk-ptf:focus-visible{outline:2px solid var(--mk-up);outline-offset:1px}' +
        '.mk-pbar{display:flex;flex-wrap:wrap;align-items:center;gap:1px;padding:0 7px 4px}' +
        '.mk-pbar .mk-tool{width:26px;height:26px;border-radius:6px}' +
        '.mk-pbar .mk-tool svg{width:16px;height:16px}' +
        '.mk-psep{width:1px;height:14px;background:var(--mk-hair2);margin:0 4px;flex:none}' +
        '.mk-pind{position:absolute;right:8px;top:40px;z-index:8;width:218px;padding:10px 11px 9px;border:1px solid var(--mk-hair);border-radius:11px;background:var(--mk-panel);box-shadow:0 22px 48px -24px rgba(8,12,20,.55),0 2px 6px -3px rgba(8,12,20,.12)}' +
        '.mk-pind[hidden]{display:none}' +
        '.mk-gridon .mk-ind{display:none}' +
        '.mk-pind .mk-inrow{min-height:28px;font-size:12px}' +
        '.mk-pind .mk-innum{width:42px;height:24px;font-size:11.5px}' +
        '.mk-pind .mk-inf{font-size:10.5px}' +
        '@media(max-width:640px){.mk-grid{grid-template-columns:1fr;grid-template-rows:none;grid-auto-rows:minmax(300px,1fr);gap:8px;overflow-y:auto;overscroll-behavior:contain}.mk-phead{gap:6px;padding:6px 8px 4px}.mk-pq{height:28px;font-size:12px}.mk-ptf{height:28px}.mk-ppx{font-size:11px}.mk-pbar{padding:0 6px 4px}.mk-pbar .mk-tool{width:28px;height:28px}}' +
        '.mk-legend{position:absolute;left:6px;top:8px;z-index:3;pointer-events:none;font-size:11.5px;line-height:1.6;color:var(--mk-sub);font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace}' +
        '.mk-legend b{color:var(--mk-ink);font-weight:600}' +
        '.mk-lgmark{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:5px;background:#fff;border:1px solid var(--mk-hair2,rgba(15,23,42,.14));overflow:hidden;vertical-align:-4px;margin-right:6px}' +
        '.mk-lgmark img{width:100%;height:100%;object-fit:contain;display:block}' +
        '.mk-lgname{margin-left:7px;color:var(--mk-sub);font-weight:500}' +
        '.mk-lgbar{margin-left:8px}' +
        '.mk-lgt{margin-left:8px}' +
        '.mk-fail{padding:48px 20px;text-align:center;color:var(--mk-sub);font-size:13.5px;margin:0}' +
        '.mk-sec{display:flex;align-items:baseline;justify-content:space-between;gap:14px;flex-wrap:wrap;margin:40px 0 14px}' +
        '.mk-h3{font-size:22px;font-weight:600;letter-spacing:-.02em;color:var(--mk-ink);margin:0}' +
        '.mk-stats{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--mk-hair);border-bottom:1px solid var(--mk-hair)}' +
        '.mk-cell{padding:20px 22px;border-left:1px solid var(--mk-hair)}' +
        '.mk-cell:first-child{border-left:0;padding-left:0}' +
        '.mk-clab{font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mk-ter)}' +
        '.mk-cval{font-size:23px;font-weight:500;letter-spacing:-.02em;margin-top:8px;color:var(--mk-ink);font-variant-numeric:tabular-nums}' +
        '.mk-csub{font-size:12.5px;color:var(--mk-sub);margin-top:6px;font-variant-numeric:tabular-nums}' +
        '.mk-track{position:relative;height:4px;border-radius:999px;background:var(--mk-fill);margin-top:14px}' +
        '.mk-fill{position:absolute;inset:0 auto 0 0;border-radius:999px;background:var(--mk-ink);opacity:.45}' +
        '.mk-knob{position:absolute;top:50%;width:11px;height:11px;border-radius:50%;background:var(--ab-card);border:2px solid var(--mk-ink);transform:translate(-50%,-50%)}' +
        '.mk-hgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}' +
        '.mk-htile{display:flex;flex-direction:column;justify-content:space-between;gap:8px;text-align:left;font:inherit;border:0;border-radius:11px;padding:10px 12px 11px;min-height:78px;cursor:pointer;color:var(--mk-ink);transition:transform .12s}' +
        '.mk-htile:hover{transform:translateY(-1px)}' +
        '.mk-htile:focus-visible{outline:2px solid var(--mk-up);outline-offset:2px}' +
        '.mk-htile[data-own]{cursor:default}' +
        '.mk-htile[data-own]:hover{transform:none}' +
        '.mk-hsym{display:block;font-size:11px;font-weight:600;letter-spacing:.03em;line-height:1.3;opacity:.9;font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '.mk-hname{font-size:12px;font-weight:500;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;opacity:.82}' +
        '.mk-hpct{font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}' +
        '.mk-hpx{font-size:11px;opacity:.68;font-variant-numeric:tabular-nums}' +
        '.mk-lists{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:26px}' +
        '.mk-lh{font-size:13px;font-weight:600;color:var(--mk-ink);margin:0 0 6px}' +
        '.mk-lrow{display:grid;grid-template-columns:1fr auto auto;gap:14px;align-items:baseline;padding:11px 0;border-bottom:1px solid var(--mk-hair);font-size:14px}' +
        '.mk-lrow[data-pick]{background:none;border:0;border-bottom:1px solid var(--mk-hair);font:inherit;color:inherit;text-align:left;width:100%;cursor:pointer;min-height:38px}' +
        '.mk-lrow[data-pick]:hover .mk-lname{text-decoration:underline}' +
        '.mk-lrow[data-pick]:focus-visible{outline:2px solid var(--mk-up);outline-offset:-2px}' +
        '.mk-lname{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '.mk-lpx{color:var(--mk-ter);font-variant-numeric:tabular-nums;font-size:13px}' +
        '.mk-lpct{font-weight:600;font-variant-numeric:tabular-nums;min-width:68px;text-align:right}' +
        /* Title takes the masthead ink-flow: the same three-colour sweep the section titles animate with. */
        '.mk .mk-head{display:flex;justify-content:center;text-align:center}' +
        '.mk-flow{background-image:linear-gradient(100deg,#0F3FC4 0%,#0F3FC4 18%,#B3261E 42%,#0A5F63 64%,#0F3FC4 86%,#0F3FC4 100%);background-size:230% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:mkHeadFlow 9s ease-in-out infinite}' +
        'html[data-theme="dark"] .mk-flow{background-image:linear-gradient(100deg,#8FB0FF 0%,#8FB0FF 18%,#FF9A91 42%,#7FE3DD 64%,#8FB0FF 86%,#8FB0FF 100%)}' +
        '@keyframes mkHeadFlow{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}' +
        '.mk-fan{position:relative;height:192px;margin:8px 0 20px;overflow:hidden;perspective:620px;perspective-origin:50% 44%}' +
        '.mk-ftrack{position:absolute;inset:0;transform-style:preserve-3d;pointer-events:none}' +
        '.mk-fcard{position:absolute;left:50%;top:32px;width:232px;height:130px;margin-left:-116px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;padding:14px 17px 15px;border:1px solid var(--mk-hair);border-radius:18px;background:var(--mk-panel);color:var(--mk-ink);text-align:left;font:inherit;cursor:pointer;backface-visibility:hidden;box-shadow:0 20px 44px -26px rgba(8,12,20,.5),inset 0 1px 0 rgba(255,255,255,.75);will-change:transform,opacity;transition:transform .62s cubic-bezier(.22,1,.36,1),opacity .4s,box-shadow .4s}' +
        '.mk-fcard[data-on]{border-color:var(--mk-hair2);box-shadow:0 32px 60px -30px rgba(8,12,20,.55),0 0 0 1px rgba(8,12,20,.03),inset 0 1px 0 rgba(255,255,255,.9);cursor:default}' +
        'html[data-theme="dark"] .mk-fcard{box-shadow:0 22px 44px -28px rgba(0,0,0,.9),inset 0 1px 0 rgba(255,255,255,.06)}' +
        'html[data-theme="dark"] .mk-fcard[data-on]{border-color:var(--mk-hair2);box-shadow:0 34px 62px -30px rgba(0,0,0,1),inset 0 1px 0 rgba(255,255,255,.09)}' +
        '.mk-fcard:focus-visible{outline:2px solid var(--mk-up);outline-offset:3px}' +
        '.mk-freg{display:block;font-size:10px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mk-ter)}' +
        '.mk-fname{display:block;font-size:15.5px;font-weight:600;letter-spacing:-.01em;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '.mk-fnum{display:flex;align-items:baseline;justify-content:flex-start;gap:10px}' +
        '.mk-fpx{font-size:24px;font-weight:500;letter-spacing:-.02em}' +
        '.mk-fchg{font-size:12px;font-weight:600}' +
        '.mk-search{position:relative;z-index:20;flex:0 1 auto;width:min(440px,100%);min-width:0}' +
        '.mk-beam{display:flex;align-items:center;gap:10px;height:46px;padding:0 8px 0 14px;border:1px solid var(--mk-hair);border-radius:999px;background:var(--mk-panel);transition:border-color .18s,box-shadow .18s}' +
        '.mk-beam:focus-within{border-color:var(--mk-hair2);box-shadow:0 0 0 4px rgba(15,63,196,.09)}' +
        '.mk-beam>svg{flex:none;color:var(--mk-ter)}' +
        '.mk-beam input{flex:1 1 auto;min-width:0;height:44px;border:0;background:transparent;font:inherit;font-size:15px;color:var(--mk-ink);padding:0}' +
        '.mk-beam input:focus{outline:none}' +
        '.mk-beam input::placeholder{color:var(--mk-ter)}' +
        '.mk-sclear{flex:none;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:50%;background:var(--mk-fill);color:var(--mk-ter);cursor:pointer;padding:0}' +
        '.mk-sclear:hover{color:var(--mk-ink)}' +
        '.mk-sclear svg{width:14px;height:14px}' +
        '.mk-list{position:absolute;left:0;right:0;top:calc(100% + 8px);max-height:min(320px,52vh);overflow:auto;margin:0;padding:6px;list-style:none;border:1px solid var(--mk-hair);border-radius:16px;background:var(--mk-panel);box-shadow:0 28px 60px -32px rgba(8,12,20,.55),0 2px 8px -4px rgba(8,12,20,.14)}' +
        '.mk-list[hidden]{display:none}' +
        '.mk-opt{display:flex;align-items:baseline;gap:10px;padding:9px 11px;border-radius:10px;cursor:pointer}' +
        '.mk-opt:hover,.mk-opt[aria-selected="true"]{background:var(--mk-fill)}' +
        '.mk-opt .nm{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:600}' +
        '.mk-opt .rg{flex:none;font-size:11px;color:var(--mk-ter)}' +
        '.mk-opt .pc{flex:none;min-width:44px;text-align:right;font-size:12px;font-weight:600}' +
        '.mk-empty{padding:12px 11px;font-size:13px;color:var(--mk-ter)}' +
        '@media(max-width:1000px){.mk-stats{grid-template-columns:repeat(2,1fr)}.mk-cell:nth-child(3){border-left:0;padding-left:0}.mk-cell:nth-child(n+3){border-top:1px solid var(--mk-hair)}.mk-lists{grid-template-columns:1fr;gap:10px}}' +
        '@media(max-width:760px){.mk-top{align-items:flex-start}.mk-seg{max-width:100%;overflow-x:auto}.mk-chart{height:400px}.mk-hgrid{grid-template-columns:repeat(auto-fill,minmax(136px,1fr))}}' +
        '@media(max-width:560px){.mk-tf{min-width:28px;padding:0 6px}.mk-chart{height:360px}.mk-price{font-size:32px}.mk-cell{padding:16px 14px}.mk-hgrid{grid-template-columns:1fr 1fr}.mk-fan{height:176px}.mk-fcard{top:28px;width:246px;height:118px;margin-left:-123px}.mk-fpx{font-size:20px}.mk-legend{font-size:10.5px;left:4px;top:6px}.mk-lgt,.mk-o,.mk-h,.mk-l{display:none}.mk-tool{width:30px;height:30px}.mk-tools{left:-44px;top:2px;padding:4px}.mk-stage{padding:6px 6px 6px 52px;border-radius:18px}.mk-ind{left:46px;top:6px;width:min(252px,calc(100vw - 58px))}.mk-rsi{height:104px}}' +
        '@media(prefers-reduced-motion:reduce){.mk-htile,.mk-tf,.mk-tool{transition:none}.mk-htile:hover{transform:none}.mk-flow{animation:none;background-position:30% 50%}.mk-fcard{transition:opacity .2s}.mk-beam{transition:none}}';
      document.head.appendChild(s);
    }

    function isDark() {
      var c = getComputedStyle(el).getPropertyValue('--ab-canvas').trim(), n, m;
      if (/^#[0-9a-f]{3}$/i.test(c)) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
      n = /^#([0-9a-f]{6})$/i.exec(c) ? [0, parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : null;
      m = n || c.match(/(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
      return !!(m && (Number(m[1]) + Number(m[2]) + Number(m[3])) < 300);
    }
    /* Volume tints: the light-theme values vanish on a dark canvas. */
    function volC() {
      return isDark() ? ['rgba(84,196,148,.42)', 'rgba(255,112,118,.40)'] : ['rgba(15,107,74,.32)', 'rgba(214,31,38,.28)'];
    }
    /* Chart + drawing ink for the current site theme, so a live light/dark switch never leaves white lines on white. */    function pal() {
      var dark = isDark(), grid = dark ? 'rgba(255,255,255,.055)' : 'rgba(120,135,160,.13)', ch = dark ? 'rgba(245,245,247,.35)' : 'rgba(15,17,21,.28)', chip = dark ? '#3A3A3C' : '#1D1D1F';
      drawInk = dark ? '#E8E8ED' : '#0F1115';
      drawCard = dark ? '#121A27' : '#FFFFFF';
      return {
        priceLine: dark ? 'rgba(245,245,247,.4)' : 'rgba(15,17,21,.32)',
        main: { upColor: COL.up, downColor: COL.down, borderVisible: false, wickUpColor: COL.up, wickDownColor: COL.down, priceLineColor: dark ? 'rgba(245,245,247,.4)' : 'rgba(15,17,21,.32)', priceLineStyle: 2 },
        chart: {
          autoSize: true,
          layout: { background: { type: 'solid', color: 'transparent' }, textColor: dark ? '#8E8E93' : '#86868B', fontFamily: '"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace', fontSize: 11, attributionLogo: false },
          grid: { vertLines: { color: grid }, horzLines: { color: grid } },
          rightPriceScale: { borderVisible: false, minimumWidth: 86, scaleMargins: { top: 0.08, bottom: 0.26 } },
          timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 3, tickMarkFormatter: tickLabel },
          crosshair: { mode: root.LightweightCharts.CrosshairMode.Normal, vertLine: { color: ch, width: 1, style: 2, labelBackgroundColor: chip }, horzLine: { color: ch, width: 1, style: 2, labelBackgroundColor: chip } },
          localization: { locale: 'en-IN', timeFormatter: istTime, priceFormatter: function (p) { return fmt(p); } },
          handleScroll: { pressedMouseMove: true, mouseWheel: true, horzTouchDrag: true, vertTouchDrag: false }
        }
      };
    }
    function istTime(t) {
      return new Date(t * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    }
    /* tickMarkType: 0 year, 1 month, 2 day, 3 time, 4 time with seconds. */
    function tickLabel(t, type) {
      var o = { timeZone: 'Asia/Kolkata' };
      if (intraday(tf) && type >= 3) { o.hour = '2-digit'; o.minute = '2-digit'; } else { o.day = 'numeric'; o.month = 'short'; }
      return new Date(t * 1000).toLocaleString('en-IN', o);
    }
    var CUR_SYM = { INR: '\u20b9', USD: '$', EUR: '\u20ac', GBP: '\u00a3', JPY: '\u00a5', HKD: 'HK$', CNY: '\u00a5', KRW: '\u20a9', TWD: 'NT$', BRL: 'R$', CAD: 'C$', AUD: 'A$', NZD: 'NZ$', SGD: 'S$', CHF: 'CHF ', SEK: 'kr ', MYR: 'RM ', THB: '\u0e3f', MXN: 'MX$', IDR: 'Rp', EGP: 'E\u00a3', SAR: 'SR ', ILS: '\u20aa' };
    function symCur(c) { return CUR_SYM[c] || (c ? c + ' ' : ''); }

    function loadLC() {
      if (root.LightweightCharts) return Promise.resolve();
      if (!lcPromise) {
        lcPromise = new Promise(function (res, rej) {
          var sc = document.createElement('script'); sc.src = LC_URL; sc.async = true;
          sc.onload = function () { res(); };
          sc.onerror = function () { rej(new Error('chart engine unavailable')); };
          document.head.appendChild(sc);
        });
      }
      return lcPromise;
    }
    function loadDataset(sym, tfi) {
      sym = sym || curSym; tfi = tfi == null ? tf : tfi;
      var file = TFS[tfi][1], perIndex = intraday(tfi);
      // intraday intervals are published one file per index, so the key carries the symbol too
      var key = perIndex ? file + '|' + sym : file;
      if (datasets[key]) return Promise.resolve(datasets[key]);
      var url = CHART_BASE + (perIndex ? file + '/' + sym.replace(/[^A-Za-z0-9._-]/g, '_') + '.json' : file + '.json');
      // one retry: a large file over a flaky QUIC connection fails occasionally, and a silent
      // blank chart is worse than a second request
      var get = function (left) {
        return fetch(url + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (j) { if (!j || !j.series) throw new Error('empty series'); datasets[key] = j; return j; })
          .catch(function (e) {
            if (left <= 0) throw e;
            return new Promise(function (res) { setTimeout(res, 1200); }).then(function () { return get(left - 1); });
          });
      };
      return get(1).catch(function (e) {
        if (!perIndex) throw e;
        /* interval not published for this index (expanded indices carry 1h + daily):
           substitute the nearest published bars and label it — never a blank chart */
        var clean = sym.replace(/[^A-Za-z0-9._-]/g, '_');
        var tries = [
          { url: CHART_BASE + '1y-60m/' + clean + '.json', to: '1h' },
          { url: CHART_BASE + '1y-1d.json', to: '1D' }
        ];
        var hop = function (i) {
          if (i >= tries.length) throw e;
          return fetch(tries[i].url + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (j) {
              if (!j || !j.series || !j.series[sym] || !j.series[sym].bars || !j.series[sym].bars.length) throw e;
              j.__fallback = { to: tries[i].to, from: TFS[tfi][0] };
              datasets[key] = j;
              return j;
            })
            .catch(function () { return hop(i + 1); });
        };
        return hop(0);
      });
    }
    function isStockSym(sym) { return !!stockSet[sym]; }
    /* Stock candles: one small file per stock holding daily, weekly and monthly bars (the universe
       publisher writes chart/stocks/<sym>.json). Intraday stays indices-only, and the chart shows
       that notice instead of a blank pane. */
    function loadStockSd(sym, tfi) {
      if (!STOCK_TFS[tfi]) { var e = new Error('intraday candles are not published for stocks'); e.code = 'STOCK_INTRADAY'; return Promise.reject(e); }
      var file = TFS[tfi][1], key = 'stock|' + sym;
      var p = datasets[key];
      if (!p) {
        p = fetch(STOCK_CHART + sym.replace(/[^A-Za-z0-9._-]/g, '_') + '.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .catch(function (err) { delete datasets[key]; throw err; });
        datasets[key] = p;
      }
      return p.then(function (j) {
        var bars = j.bars && j.bars[file];
        if (!bars || !bars.length) throw new Error('no ' + TFS[tfi][0] + ' candles for ' + sym);
        return { name: j.name, region: j.region, currency: j.currency, exchange: j.exchange, close: j.close, prev: j.prev, bars: bars };
      });
    }
    function loadSd(sym, tfi) {
      if (intraday(tfi)) return loadIntraOr(sym, tfi);
      return isStockSym(sym) ? loadStockSd(sym, tfi) : loadIndexSd(sym, tfi);
    }
    function loadIndexSd(sym, tfi) {
      return loadDataset(sym, tfi).then(function (j) {
        var sd = j.series && j.series[sym];
        if (!sd) throw new Error('no series for ' + sym);
        return sd;
      });
    }
    function intraError() { var e = new Error('intraday candles are not published for stocks'); e.code = 'STOCK_INTRADAY'; return e; }
    /* Intraday candles from the proxy. The market is open or it is not, but either way the reader gets
       today's bars; a call that has nothing (US symbols) returns null so the caller falls back. */
    function loadIntraSd(sym, tfi) {
      var iv = INTRA_TF[tfi];
      if (!iv) return Promise.resolve(null);
      return C.fetchJSON(INTRA_API + encodeURIComponent(sym) + '&interval=' + iv + '&t=' + Date.now())
        .then(function (j) {
          if (!j || j.ok !== true || !j.bars || j.bars.length < 2) return null;
          var bars = j.bars;
          if (j.marketOpen === true && j.ltp) {
            // the last traded price of a stock moves the forming candle between polls
            var mins = iv === '1h' ? 60 : parseInt(iv, 10) || 1, last = bars[bars.length - 1];
            if (Date.now() >= (last[0] + mins * 60) * 1000) bars.push([last[0] + mins * 60, j.ltp, j.ltp, j.ltp, j.ltp, j.ltpVolume || 0]);
            else {
              last[4] = j.ltp; last[2] = Math.max(last[2], j.ltp); last[3] = Math.min(last[3], j.ltp);
              if (j.ltpVolume) last[5] = Math.max(last[5] || 0, j.ltpVolume);
            }
          }
          return { name: mkName(sym), region: '', currency: 'INR', close: j.close, bars: bars, tick: j.ltpAt || '' };
        })
        .catch(function () { return null; });
    }
    /* Intraday first (proxy), then the published files. Stocks have no published intraday file, so an
       empty proxy answer is the honest "not available" they already saw. */
    function loadIntraOr(sym, tfi) {
      return loadIntraSd(sym, tfi).then(function (sd) {
        if (sd) return sd;
        if (isStockSym(sym)) throw intraError();
        return loadIndexSd(sym, tfi);
      });
    }
    /* One entry point for the main chart: returns the same { series: { sym: sd } } shape it renders. */
    function loadFor(sym, tfi) {
      if (isStockSym(sym) && !intraday(tfi)) return loadStockSd(sym, tfi).then(function (sd) { var o = {}; o[sym] = sd; return { series: o }; });
      if (!intraday(tfi)) return loadDataset(sym, tfi);
      return loadIntraOr(sym, tfi).then(function (sd) { var o = {}; o[sym] = sd; return { series: o }; },
        function (e) {
          if (e && e.code === 'STOCK_INTRADAY') return { series: {}, __stockIntra: TFS[tfi][0] };
          throw e;
        });
    }

    /* 10m is built here: two 5m bars become one. Deterministic from our own published data. */
    function aggregate(bars, n) {
      var out = [], i, g, hi, lo, v;
      for (i = 0; i < bars.length; i += n) {
        g = bars.slice(i, i + n); if (!g.length) continue;
        hi = -Infinity; lo = Infinity; v = 0;
        g.forEach(function (b) { if (b[2] > hi) hi = b[2]; if (b[3] < lo) lo = b[3]; if (b[5]) v += b[5]; });
        out.push([g[0][0], g[0][1], hi, lo, g[g.length - 1][4], v]);
      }
      return out;
    }

    /* Order blocks (smart-money concept), computed from these candles: a displacement bar (body
       >= 1.8x the 14-bar average) marks the last opposite bar before it as a zone; the zone is
       dropped once a later close trades through it. A heuristic, not a vendor indicator. */
    function orderBlocks(bars) {
      var out = [], n = bars.length, bodies = [], i, k, avg, b, bull, j, found, lo, hi, dead, u;
      for (i = 0; i < n; i++) bodies.push(Math.abs(bars[i][4] - bars[i][1]));
      for (i = 15; i < n; i++) {
        avg = 0; for (k = i - 14; k < i; k++) avg += bodies[k];
        avg /= 14; if (!avg || bodies[i] < 1.8 * avg) continue;
        b = bars[i]; bull = b[4] > b[1]; found = -1;
        for (j = i - 1; j >= Math.max(0, i - 6); j--) {
          if (bull ? bars[j][4] < bars[j][1] : bars[j][4] > bars[j][1]) { found = j; break; }
        }
        if (found < 0 || found < n - 150) continue;
        lo = bars[found][3]; hi = bars[found][2]; dead = false;
        for (u = i + 1; u < n; u++) { if (bull ? bars[u][4] < lo : bars[u][4] > hi) { dead = true; break; } }
        if (!dead) out.push({ bull: bull, lo: lo, hi: hi, t: bars[found][0] });
      }
      return out.slice(-8);
    }

    function attachOB(zones) {
      var ts = chartApi.timeScale();
      var prim = {
        paneViews: function () {
          return [{
            zOrder: function () { return 'bottom'; },
            renderer: function () {
              return {
                draw: function (target) {
                  target.useBitmapCoordinateSpace(function (scope) {
                    var ctx = scope.context, hr = scope.horizontalPixelRatio, vr = scope.verticalPixelRatio, W = scope.bitmapSize.width;
                    zones.forEach(function (z) {
                      var y1 = mainSeries.priceToCoordinate(z.hi), y2 = mainSeries.priceToCoordinate(z.lo), x = ts.timeToCoordinate(z.t);
                      if (y1 == null || y2 == null || x == null) return;
                      var top = Math.round(Math.min(y1, y2) * vr), hgt = Math.max(3, Math.round(Math.abs(y2 - y1) * vr)), left = Math.round(x * hr), w = W - left;
                      if (w <= 0) return;
                      ctx.fillStyle = z.bull ? 'rgba(15,107,74,.13)' : 'rgba(214,31,38,.11)';
                      ctx.fillRect(left, top, w, hgt);
                      ctx.strokeStyle = z.bull ? 'rgba(15,107,74,.5)' : 'rgba(214,31,38,.45)';
                      ctx.lineWidth = Math.max(1, vr);
                      ctx.strokeRect(left + .5, top + .5, Math.max(0, w - 1), Math.max(0, hgt - 1));
                    });
                  });
                }
              };
            }
          }];
        }
      };
      mainSeries.attachPrimitive(prim);
      return prim;
    }

    function drawOB() {
      if (obPrim) { try { mainSeries.detachPrimitive(obPrim); } catch (e) {} obPrim = null; }
      if (!obOn || !chartApi) return 0;
      var zs = orderBlocks(curBars);
      if (zs.length) obPrim = attachOB(zs);
      return zs.length;
    }
    /* ---- Drawing tools: trend, horizontal, vertical, rectangle and Fibonacci ------------------------
       Each chart owns one drawer: drawings are anchored to a bar index and a price, so zoom, pan and
       interval changes keep them in place, and they are stored per index only in this browser.
       With the cursor tool a click selects a drawing, dragging its body moves it, a handle adjusts
       it, and Delete/Backspace (or the rail bin) removes the selection. */
    function mkDrawer(getChart, getSeries, getHost, getSym, onState, getTool) {
      var self = { items: [], sel: -1, prim: null, req: null, drag: null };
      function chart() { return getChart(); }
      function series() { return getSeries(); }
      function host() { return typeof getHost === 'function' ? getHost() : getHost; }
      function load() {
        self.items = []; self.sel = -1;
        try {
          var raw = window.localStorage.getItem('mkdraw:' + getSym());
          if (raw) self.items = (JSON.parse(raw) || []).filter(function (d) {
            return d && d.a && typeof d.a.l === 'number' && typeof d.a.p === 'number';
          });
        } catch (e) {}
      }
      function save() {
        try {
          if (self.items.length) window.localStorage.setItem('mkdraw:' + getSym(), JSON.stringify(self.items));
          else window.localStorage.removeItem('mkdraw:' + getSym());
        } catch (e) {}
      }
      function refresh() { if (self.req) self.req(); }
      function notify() { if (onState) onState(self); }

      function paint(target) {
        if (!self.items.length || !chart() || !series()) return;
        var ts = chart().timeScale(), s = series();
        target.useBitmapCoordinateSpace(function (scope) {
          var ctx = scope.context, hr = scope.horizontalPixelRatio, vr = scope.verticalPixelRatio;
          var W = scope.bitmapSize.width, H = scope.bitmapSize.height;
          var R = W - chart().priceScale('right').width() * hr - 3 * hr;
          var ink, card = drawCard, LV = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
          var hair = Math.max(1, Math.round(vr));
          var accent = isDark() ? '#8FB0FF' : '#0F3FC4';
          ctx.save();
          ctx.lineJoin = 'round'; ctx.lineCap = 'round';
          ctx.font = '500 ' + Math.round(10 * vr) + 'px ui-monospace,SFMono-Regular,Menlo,monospace';
          /* One label style everywhere: card surface, hairline border, mono text - the chip of a terminal, not a sticker. */
          function tag(text, x, y, right) {
            var w = ctx.measureText(text).width + 10 * hr, h = 15 * vr, tx = right ? x - w : x, ty = y - h * 0.5 - hair;
            ctx.globalAlpha = 1;
            ctx.fillStyle = card;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(tx, ty, w, h, 2.5 * vr); else ctx.rect(tx, ty, w, h);
            ctx.fill();
            ctx.globalAlpha = 0.22; ctx.strokeStyle = ink; ctx.lineWidth = hair; ctx.stroke();
            ctx.globalAlpha = 0.92; ctx.fillStyle = ink;
            ctx.fillText(text, tx + 5 * hr, ty + h * 0.5 + 3.4 * vr);
          }
          function line(x1, y1, x2, y2, alpha, width) {
            ctx.globalAlpha = alpha; ctx.strokeStyle = ink;
            ctx.lineWidth = Math.max(hair, Math.round(width * vr));
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }
          function dot(x, y) {
            var sz = 2.9 * vr;
            ctx.globalAlpha = 1; ctx.fillStyle = card;
            ctx.beginPath(); ctx.arc(x, y, sz, 0, 6.2832); ctx.fill();
            ctx.globalAlpha = 0.85; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(hair, Math.round(1.1 * vr)); ctx.stroke();
          }
          function handle(x, y) {
            var sz = 7 * vr;
            ctx.globalAlpha = 1; ctx.fillStyle = card; ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
            ctx.globalAlpha = 1; ctx.strokeStyle = accent; ctx.lineWidth = Math.max(hair, Math.round(1.5 * vr)); ctx.strokeRect(x - sz / 2, y - sz / 2, sz, sz);
          }
          self.items.forEach(function (d, di) {
            var selected = di === self.sel;
            ink = selected ? accent : drawInk;
            var x1 = ts.logicalToCoordinate(d.a.l), y1 = s.priceToCoordinate(d.a.p);
            if (x1 == null || y1 == null) return;
            var X1 = x1 * hr, Y1 = y1 * vr, x2, y2, X2, Y2, lo, hi, i, py, Y, lastY = -99;
            if (d.t === 'hline') {
              line(0, Y1, R, Y1, selected ? 1 : 0.85, selected ? 1.6 : 1);
              tag(fmt(d.a.p), R / hr, Y1, true);
              if (selected) handle(R - 8 * hr, Y1);
              return;
            }
            if (d.t === 'vline') {
              line(X1, 0, X1, H, selected ? 1 : 0.85, selected ? 1.6 : 1);
              if (selected) handle(X1, 14 * vr);
              return;
            }
            if (!d.b) return;
            x2 = ts.logicalToCoordinate(d.b.l); y2 = s.priceToCoordinate(d.b.p);
            if (x2 == null || y2 == null) return;
            X2 = x2 * hr; Y2 = y2 * vr;
            if (d.t === 'rect') {
              ctx.globalAlpha = selected ? 0.10 : 0.07; ctx.fillStyle = ink;
              ctx.fillRect(X1, Y1, X2 - X1, Y2 - Y1);
              ctx.globalAlpha = selected ? 1 : 0.85; ctx.strokeStyle = ink;
              ctx.lineWidth = Math.max(hair, Math.round((selected ? 1.6 : 1.1) * vr));
              ctx.strokeRect(X1, Y1, X2 - X1, Y2 - Y1);
              if (selected) { handle(X1, Y1); handle(X2, Y2); } else { dot(X1, Y1); dot(X2, Y1); dot(X1, Y2); dot(X2, Y2); }
            } else if (d.t === 'fib') {
              lo = Math.min(d.a.p, d.b.p); hi = Math.max(d.a.p, d.b.p);
              line(Math.min(X1, X2), Y1, Math.max(X1, X2), Y1, 0.5, 1);
              line(Math.min(X1, X2), Y2, Math.max(X1, X2), Y2, 0.5, 1);
              for (i = 0; i < LV.length; i++) {
                py = s.priceToCoordinate(hi - (hi - lo) * LV[i]);
                if (py == null) continue;
                Y = py * vr;
                var edge = LV[i] === 0 || LV[i] === 1;
                line(0, Y, R, Y, edge ? 0.72 : (LV[i] === 0.5 ? 0.5 : 0.32), LV[i] === 0.5 ? 1.4 : 1);
                if (Math.abs(Y - lastY) > 15 * vr) {
                  tag(LV[i] === 0 || LV[i] === 1 ? LV[i].toFixed(3) : LV[i].toFixed(2) + '  ' + fmt(hi - (hi - lo) * LV[i]), R / hr, Y, true);
                  lastY = Y;
                }
              }
              if (selected) { handle(X1, Y1); handle(X2, Y2); } else { dot(X1, Y1); dot(X2, Y2); }
            } else {
              line(X1, Y1, X2, Y2, selected ? 1 : 0.9, selected ? 1.8 : 1.25);
              if (selected) { handle(X1, Y1); handle(X2, Y2); } else { dot(X1, Y1); dot(X2, Y2); }
            }
          });
          ctx.restore();
        });
      }

      function attach() {
        if (self.prim || !series()) return;
        self.prim = {
          attached: function (p) { self.req = p.requestUpdate; },
          detached: function () { self.req = null; },
          paneViews: function () {
            return [{ zOrder: function () { return 'top'; }, renderer: function () { return { draw: paint }; } }];
          }
        };
        series().attachPrimitive(self.prim);
      }

      /* Nearest drawing under the pointer: endpoints win (adjust), then the body (move). */
      function hitTest(px, py) {
        if (!chart() || !series()) return null;
        var ts = chart().timeScale(), s = series(), i, d, x1, y1, x2, y2;
        function distSeg(ax, ay, bx, by) {
          var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
          var t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
          return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
        }
        for (i = self.items.length - 1; i >= 0; i--) {
          d = self.items[i];
          x1 = ts.logicalToCoordinate(d.a.l); y1 = s.priceToCoordinate(d.a.p);
          if (x1 == null || y1 == null) continue;
          if (d.t === 'hline') { if (Math.abs(py - y1) <= 6) return { i: i, part: 'body' }; continue; }
          if (d.t === 'vline') { if (Math.abs(px - x1) <= 6) return { i: i, part: 'body' }; continue; }
          if (!d.b) continue;
          x2 = ts.logicalToCoordinate(d.b.l); y2 = s.priceToCoordinate(d.b.p);
          if (x2 == null || y2 == null) continue;
          if (Math.hypot(px - x1, py - y1) <= 8) return { i: i, part: 'a' };
          if (Math.hypot(px - x2, py - y2) <= 8) return { i: i, part: 'b' };
          if (d.t === 'rect' || d.t === 'fib') {
            if (px >= Math.min(x1, x2) - 5 && px <= Math.max(x1, x2) + 5 && py >= Math.min(y1, y2) - 5 && py <= Math.max(y1, y2) + 5) return { i: i, part: 'body' };
          } else if (distSeg(x1, y1, x2, y2) <= 6) return { i: i, part: 'body' };
        }
        return null;
      }

      function select(i) { if (self.sel === i) return; self.sel = i; refresh(); notify(); }
      function del(i) {
        if (i == null) i = self.sel;
        if (i < 0 || i >= self.items.length) return false;
        self.items.splice(i, 1); self.sel = -1; save(); refresh(); notify(); return true;
      }
      function undo() { if (!self.items.length) return; self.items.pop(); self.sel = -1; save(); refresh(); notify(); }
      function clearAll() { if (!self.items.length) return; self.items = []; self.sel = -1; save(); refresh(); notify(); }

      var h = host();
      if (h) {
        function pts(e) {
          var r = h.getBoundingClientRect();
          var cx = e.clientX - r.left, cy = e.clientY - r.top;
          var l = chart().timeScale().coordinateToLogical(cx);
          var p = series().coordinateToPrice(cy);
          return (l == null || p == null) ? null : { l: +l.toFixed(3), p: p, x: cx, y: cy };
        }
        h.addEventListener('pointerdown', function (e) {
          if (e.button || !chart() || !series()) return;
          activeDrawer = self;
          var p = pts(e); if (!p) return;
          // the tool belongs to this chart: each pane draws with its own selection
          var tl = getTool ? getTool() : tool;
          if (tl) {
            e.preventDefault(); e.stopPropagation();
            if (tl === 'hline') { self.items.push({ t: 'hline', a: { l: p.l, p: p.p } }); self.sel = self.items.length - 1; save(); refresh(); notify(); return; }
            if (tl === 'vline') { self.items.push({ t: 'vline', a: { l: p.l, p: p.p } }); self.sel = self.items.length - 1; save(); refresh(); notify(); return; }
            self.drag = { mode: 'resize', part: 'b', idx: self.items.length, a: { l: p.l, p: p.p }, b: { l: p.l, p: p.p }, l0: p.l, p0: p.p };
            self.items.push({ t: tl, a: { l: p.l, p: p.p }, b: { l: p.l, p: p.p } });
            self.sel = self.drag.idx;
            try { h.setPointerCapture(e.pointerId); } catch (err) {}
            refresh();
            return;
          }
          var hit = hitTest(p.x, p.y);
          if (!hit) { if (self.sel > -1) select(-1); return; }
          e.preventDefault(); e.stopPropagation();
          self.sel = hit.i;
          var it = self.items[hit.i];
          self.drag = { mode: hit.part === 'body' ? 'move' : 'resize', part: hit.part, idx: hit.i, a: { l: it.a.l, p: it.a.p }, b: it.b ? { l: it.b.l, p: it.b.p } : null, l0: p.l, p0: p.p };
          try { h.setPointerCapture(e.pointerId); } catch (err) {}
          refresh(); notify();
        }, true);
        h.addEventListener('pointermove', function (e) {
          var drag = self.drag; if (!drag) return;
          var p = pts(e); if (!p) return;
          e.preventDefault(); e.stopPropagation();
          var it = self.items[drag.idx]; if (!it) { self.drag = null; return; }
          var dl = p.l - drag.l0, dp = p.p - drag.p0;
          if (drag.mode === 'move') {
            it.a = { l: +(drag.a.l + dl).toFixed(3), p: drag.a.p + dp };
            if (drag.b) it.b = { l: +(drag.b.l + dl).toFixed(3), p: drag.b.p + dp };
          } else if (drag.part === 'a') it.a = { l: +(drag.a.l + dl).toFixed(3), p: drag.a.p + dp };
          else if (drag.part === 'b' && it.b) it.b = { l: +(drag.b.l + dl).toFixed(3), p: drag.b.p + dp };
          refresh();
        }, true);
        function endDrag() {
          var drag = self.drag; if (!drag) return;
          self.drag = null;
          var it = self.items[drag.idx];
          if (it && it.b && Math.abs(it.b.l - it.a.l) < 1 && Math.abs(it.b.p - it.a.p) < 1e-9) { self.items.splice(drag.idx, 1); self.sel = -1; }
          save(); refresh(); notify();
        }
        h.addEventListener('pointerup', endDrag, true);
        h.addEventListener('pointercancel', endDrag, true);
      }

      self.load = load; self.save = save; self.refresh = refresh; self.attach = attach;
      self.select = select; self.del = del; self.undo = undo; self.clearAll = clearAll;
      self.hitTest = hitTest; self.paint = paint;
      return self;
    }
    function isFull() { var s = $('#mkStage'); return !!(s && s.classList.contains('mk-fs')); }
    function syncFull() {
      var btn = $('#mkFull'); if (!btn) return;
      var on = isFull();
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('title', on ? 'Back to the page (Esc)' : 'Full screen');
      btn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
      btn.innerHTML = on ? svg('<path d="M4 4l4.6 4.6M8.6 8.6V4.4M8.6 8.6H4.4M16 16l-4.6-4.6M11.4 11.4v4.2M11.4 11.4h4.2"/>') : ICONS.full;
    }
    function fitFs() {
      var st = $('#mkStage'), bar = el.querySelector('.mk-top'), on = isFull();
      el.classList.toggle('mk-ison', on);
      if (st) st.style.paddingTop = on && bar ? (bar.offsetHeight + 12) + 'px' : '';
    }
    function syncLay() {
      Array.prototype.forEach.call(el.querySelectorAll('[data-lay]'), function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-lay') === grid.pref ? 'true' : 'false');
      });
    }
    function loadGridCfg() {
      try {
        var j = JSON.parse(window.localStorage.getItem('shmk-grid') || '0') || {};
        if (j.pref === '1' || j.pref === '4') grid.pref = j.pref;
        if (Array.isArray(j.syms) && j.syms.length === 4) grid.syms = j.syms.map(String);
      } catch (e) {}
    }
    function saveGridCfg() {
      try { window.localStorage.setItem('shmk-grid', JSON.stringify({ pref: grid.pref, syms: grid.syms })); } catch (e) {}
    }
    function toggleFull() {
      var st = $('#mkStage'); if (!st) return;
      var on = st.classList.toggle('mk-fs');
      document.documentElement.classList.toggle('mk-noscroll', on);
      if (on) { tool = ''; applyTool(); }
      gridShow(on && grid.pref === '4');
      fitFs();
      syncFull();
    }
    /* ---- 4-chart layout (full screen): four independent panes, each with its own index picker,
       candles, drawing drawer and live refresh. Sits where the single chart sat. */
    /* ---- Per-pane workstations: every one of the four charts owns its own symbol search, interval,
       drawing rail and studies. Nothing is shared with the other three or with the single chart. */
    function paneInd(p) {
      if (!p.ind) {
        p.ind = { smaOn: smaOn, sma: ST.sma.slice(), on: { ema: ST.on.ema, bb: ST.on.bb, vol: ST.on.vol }, n: { ema: ST.ema.slice(), bb: ST.bb.slice() } };
      }
      return p.ind;
    }
    function paneStudies(p) {
      if (!p.chart || !p.series) return;
      var ind = paneInd(p), C = indInk(), bars = p.bars || [];
      var hasVol = bars.some(function (b) { return b[5] > 0; }), showVol = hasVol && ind.on.vol, vc = volC();
      p.vol.setData(showVol ? bars.map(function (b) { return { time: b[0], value: b[5] || 0, color: b[4] >= b[1] ? vc[0] : vc[1] }; }) : []);
      p.chart.priceScale('vol').applyOptions({ scaleMargins: { top: showVol ? 0.78 : 1, bottom: 0 } });
      p.chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.1, bottom: showVol ? 0.28 : 0.08 } });
      p.smaA.setData(ind.smaOn ? sma(bars, ind.sma[0]) : []);
      p.smaB.setData(ind.smaOn ? sma(bars, ind.sma[1]) : []);
      p.emaA.setData(ind.on.ema ? emaS(bars, ind.n.ema[0]) : []);
      p.emaB.setData(ind.on.ema ? emaS(bars, ind.n.ema[1]) : []);
      var bb = ind.on.bb ? boll(bars, ind.n.bb[0], ind.n.bb[1]) : null;
      p.bbU.setData(bb ? bb.up : []); p.bbM.setData(bb ? bb.mid : []); p.bbL.setData(bb ? bb.lo : []);
      [p.smaA, p.smaB, p.emaA, p.emaB].forEach(function (s, k) { s.applyOptions({ color: k === 0 ? C.s20 : k === 1 ? C.s50 : k === 2 ? C.e1 : C.e2 }); });
      [p.bbU, p.bbM, p.bbL].forEach(function (s) { s.applyOptions({ color: C.bb }); });
      p.vol.applyOptions({ color: vc[0] });
    }
    function paneIndHtml(p) {
      var ind = paneInd(p);
      var num = function (k, i, lo, hi, step) {
        var v = (k === 'sma' ? ind.sma : ind.n[k])[i];
        return '<input class="mk-innum" type="number" inputmode="decimal" min="' + lo + '" max="' + hi + '" step="' + (step || 1) + '" value="' + v +
          '" data-pnum="' + k + ':' + i + '" data-pane="' + p.i + '" aria-label="' + k.toUpperCase() + ' setting ' + (i + 1) + '">';
      };
      var row = function (k, label, on) {
        return '<div class="mk-inrow"><input type="checkbox" id="mkPIn' + p.i + '-' + k + '" data-pon="' + k + '" data-pane="' + p.i + '"' + (on ? ' checked' : '') +
          '><label class="mk-inm" for="mkPIn' + p.i + '-' + k + '">' + label + '</label>';
      };
      return '<p class="mk-indh">Studies on this chart</p>' +
        row('sma', 'SMA', ind.smaOn) + num('sma', 0, 2, 400) + num('sma', 1, 2, 400) + '</div>' +
        row('ema', 'EMA', ind.on.ema) + num('ema', 0, 2, 400) + num('ema', 1, 2, 400) + '</div>' +
        row('bb', 'Bollinger', ind.on.bb) + num('bb', 0, 2, 400) + num('bb', 1, 0.5, 5, 0.5) + '</div>' +
        row('vol', 'Volume', ind.on.vol) + '</div>' +
        '<p class="mk-inf">Computed here from this chart\u2019s candles. RSI stays on the single chart, where it has its own strip.</p>';
    }
    function paneIndOpen(p, on) {
      var box = el.querySelector('[data-pind="' + p.i + '"]'), btn = el.querySelector('[data-pindbtn="' + p.i + '"]');
      if (!box) return;
      if (on === undefined) on = box.hidden;
      if (on) box.innerHTML = paneIndHtml(p);
      box.hidden = !on;
      if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { var f = box.querySelector('input'); if (f) f.focus(); }
    }
    function drawPaneBar(p) {
      var bar = el.querySelector('[data-pbar="' + p.i + '"]'), host = el.querySelector('#mkPChart' + p.i);
      if (!bar) return;
      var d = p.drawer, n = d ? d.items.length : 0;
      bar.innerHTML = TOOLS.map(function (t) {
        return '<button type="button" class="mk-tool" data-ptool="' + t[0] + '" data-pane="' + p.i + '" aria-pressed="' + (p.tool === t[0] ? 'true' : 'false') +
          '" aria-label="' + t[1] + ' on chart ' + (p.i + 1) + '" title="' + t[1] + (t[0] ? ' \u00b7 drag on this chart' : ' \u00b7 pan and select') + '">' + ICONS[t[0]] + '</button>';
      }).join('') +
        '<span class="mk-psep" role="separator"></span>' +
        '<button type="button" class="mk-tool" data-pact="undo" data-pane="' + p.i + '"' + (n ? '' : ' disabled') + ' aria-label="Undo last drawing on chart ' + (p.i + 1) + '" title="Undo">' + ICONS.undo + '</button>' +
        '<button type="button" class="mk-tool" data-pact="clear" data-pane="' + p.i + '"' + (n ? '' : ' disabled') + ' aria-label="Clear drawings on chart ' + (p.i + 1) + '" title="Clear all">' + ICONS.clear + '</button>';
      if (host) { if (p.tool) host.setAttribute('data-tool', p.tool); else host.removeAttribute('data-tool'); }
      var pane = el.querySelector('#mkGrid .mk-pane[data-pane="' + p.i + '"]');
      if (pane) { if (p.drawer && p.drawer === activeDrawer) pane.setAttribute('data-active', ''); else pane.removeAttribute('data-active'); }
    }
    function paneSearch(p, val) {
      var list = el.querySelector('#mkPList' + p.i), inp = el.querySelector('[data-pq="' + p.i + '"]');
      if (!list || !inp) return;
      var t = String(val || '').trim().toLowerCase();
      p.hits = mkIdx.filter(function (x) { return !t || (x.name + ' ' + x.sym + ' ' + x.region + ' ' + (x.ex || '')).toLowerCase().indexOf(t) > -1; }).slice(0, 30);
      p.hi = 0;
      if (!mkIdx.length) list.innerHTML = '<li class="mk-popt" aria-disabled="true">Markets are still loading \u2026</li>';
      else if (!p.hits.length) list.innerHTML = '<li class="mk-popt" aria-disabled="true">No market matches \u201c' + esc(val) + '\u201d.</li>';
      else list.innerHTML = p.hits.map(function (x, i) {
        return '<li class="mk-popt" role="option" id="mkPOpt' + p.i + '_' + i + '" data-popt="' + esc(x.sym) + '" data-pane="' + p.i + '" aria-selected="' + (i === 0) + '">' +
          '<span class="nm">' + esc(x.name) + '</span><span class="rg">' + esc(x.region + (x.kind === 'stock' ? ' \u00b7 stock' : '')) + '</span></li>';
      }).join('');
      list.hidden = false;
      inp.setAttribute('aria-expanded', 'true');
      if (p.hits.length) inp.setAttribute('aria-activedescendant', 'mkPOpt' + p.i + '_0'); else inp.removeAttribute('aria-activedescendant');
    }
    function paneSearchClose(p) {
      var list = el.querySelector('#mkPList' + p.i), inp = el.querySelector('[data-pq="' + p.i + '"]');
      if (list) list.hidden = true;
      if (inp) { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
    }
    function paneSearchStep(p, d) {
      if (!p.hits || !p.hits.length) return;
      p.hi = Math.max(0, Math.min(p.hits.length - 1, (p.hi || 0) + d));
      var list = el.querySelector('#mkPList' + p.i), inp = el.querySelector('[data-pq="' + p.i + '"]');
      if (!list) return;
      Array.prototype.forEach.call(list.children, function (li, i) { if (li.getAttribute('role') === 'option') li.setAttribute('aria-selected', i === p.hi ? 'true' : 'false'); });
      var act = list.children[p.hi];
      if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
      if (inp && act) inp.setAttribute('aria-activedescendant', act.id);
    }
    function panePick(p, sym) {
      if (!p || !sym) return;
      var inp = el.querySelector('[data-pq="' + p.i + '"]');
      if (inp) inp.value = mkName(sym);
      paneSearchClose(p);
      paneSetSym(p, sym);
    }
    function gridDispose() {
      grid.panes.forEach(function (p) {
        if (p.chart) { try { p.chart.remove(); } catch (e) {} }
        p.chart = null; p.series = null; p.drawer = null; p.bars = null;
        p.vol = p.smaA = p.smaB = p.emaA = p.emaB = p.bbU = p.bbM = p.bbL = null; p.hits = null;
        if (p.host) p.host.innerHTML = '';
      });
      grid.panes = [];
      if (activeDrawer && activeDrawer !== mainDrawer) activeDrawer = mainDrawer;
      drawToolbar();
    }
    function gridShow(on) {
      var host = $('#mkGrid'), st = $('#mkStage'); if (!host) return;
      grid.on = !!on;
      if (on) tool = ''; // the single chart's tool never leaks into a pane
      if (st) st.classList.toggle('mk-gridon', !!on);
      host.hidden = !on;
      if (!on) { gridDispose(); return; }
      buildGrid();
    }
    function paneInit(p) {
      if (p.chart || !root.LightweightCharts) return;
      p.host.innerHTML = '';
      var P = pal(), C = indInk();
      P.chart.rightPriceScale = { borderVisible: false, minimumWidth: 62, scaleMargins: { top: 0.1, bottom: 0.08 } };
      p.chart = root.LightweightCharts.createChart(p.host, P.chart);
      p.series = p.chart.addCandlestickSeries(P.main);
      var line = function (color) {
        return p.chart.addLineSeries({ color: color, lineWidth: 1.2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      };
      p.vol = p.chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
      p.chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
      p.smaA = line(C.s20); p.smaB = line(C.s50); p.emaA = line(C.e1); p.emaB = line(C.e2);
      p.bbU = line(C.bb); p.bbM = line(C.bb); p.bbL = line(C.bb);
      p.drawer = mkDrawer(function () { return p.chart; }, function () { return p.series; }, p.host, function () { return grid.syms[p.i]; },
        function () { drawPaneBar(p); }, function () { return p.tool || ''; });
      p.drawer.load();
      p.drawer.attach();
      drawPaneBar(p);
    }
    function paneHead(p) {
      var sym = grid.syms[p.i], mv = moverOf(sym), q = snap && snap[sym];
      var last = p.bars && p.bars.length ? p.bars[p.bars.length - 1] : null;
      var st = isStockSym(sym), it = null;
      for (var k = 0; k < mkIdx.length; k++) if (mkIdx[k].sym === sym) { it = mkIdx[k]; break; }
      var px = q ? q.price : last ? last[4] : mv ? mv.price : null;
      var base = q ? q.previous_close : mv ? mv.prev : (st && p.bars && p.bars.length > 1) ? p.bars[p.bars.length - 2][4] : last ? last[1] : null;
      var cur = (q && q.currency) || (mv && mv.currency) || (it && it.cur) || '';
      var out = el.querySelector('.mk-ppx[data-ppx="' + p.i + '"]'); if (!out) return;
      if (px == null) { out.textContent = ''; return; }
      var chg = base ? px - base : 0, pct = base ? (chg / base) * 100 : 0;
      out.innerHTML = '<b>' + symCur(cur) + fmt(px) + '</b> <span class="' + (chg >= 0 ? 'mk-up' : 'mk-down') + '">' + (chg >= 0 ? '+' : '\u2212') + fmt(Math.abs(pct)) + '%</span>';
    }
    function paneData(p) {
      var sym = grid.syms[p.i], tfi = p.tf == null ? tf : p.tf;
      loadSd(sym, tfi).then(function (sd) {
        if (!p.chart || grid.syms[p.i] !== sym) return;
        p.bars = AGG[tfi] ? aggregate(sd.bars, AGG[tfi]) : sd.bars;
        p.chart.applyOptions({ timeScale: { timeVisible: intraday(tfi) } });
        p.series.setData(p.bars.map(function (b) { return { time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] }; }));
        paneStudies(p);
        if (p.bars.length > 300) p.chart.timeScale().setVisibleLogicalRange({ from: p.bars.length - 160, to: p.bars.length + 4 });
        else p.chart.timeScale().fitContent();
        p.drawer.refresh();
        paneHead(p);
      }).catch(function (err) {
        var h = el.querySelector('.mk-ppx[data-ppx="' + p.i + '"]');
        if (err && err.code === 'STOCK_INTRADAY') {
          if (p.chart && p.series) { p.bars = []; p.series.setData([]); paneStudies(p); p.drawer.refresh(); }
          if (h) h.textContent = 'no intraday feed \u00b7 choose 1D\u20131M';
          return;
        }
        if (h) h.textContent = 'unavailable';
      });
    }
    function paneSetSym(p, sym) {
      if (!p || !sym || sym === grid.syms[p.i]) return;
      grid.syms[p.i] = sym;
      // stocks are only published daily or slower, so an intraday pane jumps to 1D instead of going blank
      if (isStockSym(sym) && STOCK_TFS[p.tf == null ? tf : p.tf] !== 1) {
        p.tf = 6;
        var ts = el.querySelector('[data-ptf="' + p.i + '"]'); if (ts) ts.value = '6';
      }
      saveGridCfg();
      var qi = el.querySelector('[data-pq="' + p.i + '"]'); if (qi) qi.value = mkName(sym);
      if (p.drawer) { p.drawer.drag = null; p.drawer.load(); p.drawer.refresh(); }
      if (p.chart) paneData(p); else { paneInit(p); paneData(p); }
      activeDrawer = p.drawer || activeDrawer;
      drawPaneBar(p);
      drawToolbar();
    }
    function buildGrid() {
      var host = $('#mkGrid'); if (!host) return;
      if (!grid.panes.length) {
        var tfOpts = TFS.map(function (t, n) { return '<option value="' + n + '">' + t[0] + '</option>'; }).join('');
        host.innerHTML = grid.syms.map(function (s, i) {
          return '<div class="mk-pane" data-pane="' + i + '">' +
            '<div class="mk-phead"><div class="mk-psrch">' +
              '<input class="mk-pq" data-pq="' + i + '" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="mkPList' + i + '" aria-label="Search an index or stock for chart ' + (i + 1) + '" autocomplete="off" spellcheck="false" placeholder="Search index or stock \u2026" value="' + esc(mkName(s)) + '">' +
              '<ul class="mk-plist" id="mkPList' + i + '" role="listbox" aria-label="Markets for chart ' + (i + 1) + '" hidden></ul></div>' +
            '<select class="mk-ptf" data-ptf="' + i + '" aria-label="Interval for chart ' + (i + 1) + '">' + tfOpts + '</select>' +
            '<button type="button" class="mk-tool" data-pindbtn="' + i + '" aria-expanded="false" aria-controls="mkPInd' + i + '" aria-label="Indicators for chart ' + (i + 1) + '" title="Indicators">' + ICONS.ind + '</button>' +
            '<span class="mk-ppx mk-mono" data-ppx="' + i + '"></span></div>' +
            '<div class="mk-pbar" data-pbar="' + i + '" role="toolbar" aria-label="Drawing tools for chart ' + (i + 1) + '"></div>' +
            '<div class="mk-pind" id="mkPInd' + i + '" data-pind="' + i + '" role="group" aria-label="Indicators for chart ' + (i + 1) + '" hidden></div>' +
            '<div class="mk-pchart" id="mkPChart' + i + '"></div></div>';
        }).join('');
        grid.panes = [0, 1, 2, 3].map(function (i) {
          return { i: i, host: document.getElementById('mkPChart' + i), chart: null, series: null, drawer: null, bars: null, tool: '', tf: tf, ind: null, hits: null };
        });
      }
      var first = null;
      grid.panes.forEach(function (p) {
        var sel = el.querySelector('[data-ptf="' + p.i + '"]');
        if (sel) sel.value = String(p.tf == null ? tf : p.tf);
        paneInit(p);
        if (!first) first = p.drawer;
        paneData(p);
      });
      activeDrawer = first || mainDrawer;
      applyScroll();
      drawToolbar();
    }

    /* The rail is shared: it acts on the chart that last took a pointer (the single chart or one of
       the four panes). The bin removes the selected drawing; Delete and Backspace do the same. */
    function drawToolbar() {
      var bar = $('#mkTools'); if (!bar) return;
      // In the 4-chart layout each pane owns its own rail, so the gutter keeps only the exit control.
      if (grid.on) {
        bar.innerHTML = '<button type="button" class="mk-tool" id="mkFull" aria-pressed="false" aria-label="Full screen" title="Full screen">' + ICONS.full + '</button>';
        syncFull(); syncLay();
        return;
      }
      var d = activeDrawer, n = d ? d.items.length : 0, sel = !!(d && d.sel > -1);
      bar.innerHTML = TOOLS.map(function (t) {
        return '<button type="button" class="mk-tool" data-tool="' + t[0] + '" aria-pressed="' + (tool === t[0] ? 'true' : 'false') + '" aria-label="' + t[1] + '" title="' + t[1] + (t[0] ? ' \u00b7 drag on the chart' : ' \u00b7 pan and select') + '">' + ICONS[t[0]] + '</button>';
      }).join('') +
        '<span class="mk-rail-sep" role="separator"></span>' +
        '<button type="button" class="mk-tool" id="mkIndBtn" data-ind aria-expanded="false" aria-controls="mkInd" aria-label="Indicators and settings" title="Indicators">' + ICONS.ind + '</button>' +
        '<span class="mk-rail-sep" role="separator"></span>' +
        '<button type="button" class="mk-tool" id="mkDel"' + (sel ? '' : ' disabled') + ' aria-label="Delete selected drawing" title="Delete selected (Del)">' + ICONS.del + '</button>' +
        '<button type="button" class="mk-tool" id="mkUndo"' + (n ? '' : ' disabled') + ' aria-label="Undo last drawing" title="Undo">' + ICONS.undo + '</button>' +
        '<button type="button" class="mk-tool" id="mkClear"' + (n ? '' : ' disabled') + ' aria-label="Clear all drawings on this index" title="Clear all">' + ICONS.clear + '</button>' +
        '<span class="mk-rail-sep" role="separator"></span>' +
        '<button type="button" class="mk-tool" id="mkFull" aria-pressed="false" aria-label="Full screen" title="Full screen">' + ICONS.full + '</button>';
      var hosts = el.querySelectorAll('#mkChart, #mkGrid .mk-pchart');
      Array.prototype.forEach.call(hosts, function (host) {
        if (tool) host.setAttribute('data-tool', tool); else host.removeAttribute('data-tool');
      });
      Array.prototype.forEach.call(el.querySelectorAll('#mkGrid .mk-pane'), function (pane, i) {
        if (grid.panes[i] && grid.panes[i].drawer === activeDrawer) pane.setAttribute('data-active', ''); else pane.removeAttribute('data-active');
      });
      syncFull();
      syncLay();
    }
    function applyScroll() {
      var hs = function (t) { return { pressedMouseMove: !t, mouseWheel: true, horzTouchDrag: !t, vertTouchDrag: false }; };
      if (chartApi) chartApi.applyOptions({ handleScroll: hs(tool) });
      grid.panes.forEach(function (p) { if (p.chart) p.chart.applyOptions({ handleScroll: hs(p.tool) }); });
    }
    function applyTool() {
      drawToolbar();
      applyScroll();
    }
    function deleteSelected() {
      var d = activeDrawer;
      if (!d || d.sel < 0) return false;
      return d.del();
    }

    function sma(bars, n) {
      var out = [], sum = 0;
      for (var k = 0; k < bars.length; k++) {
        sum += bars[k][4];
        if (k >= n) sum -= bars[k - n][4];
        if (k >= n - 1) out.push({ time: bars[k][0], value: sum / n });
      }
      return out;
    }

    /* ---- Studies the viewer tunes from the indicator menu ------------------------------------------
       EMA, Bollinger Bands, volume and RSI (with overbought / oversold levels). Everything is computed
       in the browser from the candles on screen; nothing is a vendor series. */
    function emaS(bars, n) {
      var out = [], k = 2 / (n + 1), e = null, i;
      for (i = 0; i < bars.length; i++) {
        e = e == null ? bars[i][4] : bars[i][4] * k + e * (1 - k);
        if (i >= n - 1) out.push({ time: bars[i][0], value: e });
      }
      return out;
    }
    function boll(bars, n, m) {
      var up = [], mid = [], lo = [], sum = 0, sq = 0, i, mean, sd;
      for (i = 0; i < bars.length; i++) {
        sum += bars[i][4]; sq += bars[i][4] * bars[i][4];
        if (i >= n) { sum -= bars[i - n][4]; sq -= bars[i - n][4] * bars[i - n][4]; }
        if (i < n - 1) continue;
        mean = sum / n; sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
        mid.push({ time: bars[i][0], value: mean });
        up.push({ time: bars[i][0], value: mean + m * sd });
        lo.push({ time: bars[i][0], value: mean - m * sd });
      }
      return { up: up, mid: mid, lo: lo };
    }
    /* Wilder's RSI, 0-100. */
    function rsiVal(bars, n) {
      var out = [], g = 0, l = 0, i, ch, gain, loss;
      for (i = 1; i < bars.length; i++) {
        ch = bars[i][4] - bars[i - 1][4]; gain = ch > 0 ? ch : 0; loss = ch < 0 ? -ch : 0;
        if (i <= n) { g += gain; l += loss; if (i < n) continue; g /= n; l /= n; }
        else { g = (g * (n - 1) + gain) / n; l = (l * (n - 1) + loss) / n; }
        out.push({ time: bars[i][0], value: l === 0 ? 100 : 100 - 100 / (1 + g / l) });
      }
      return out;
    }
    /* Study ink per theme: the light values are too dark on the dark canvas. */
    function indInk() {
      var d = isDark();
      return { s20: d ? '#D8A63F' : '#B7791F', s50: d ? '#A1A1A6' : '#5B6472', e1: d ? '#7EA2FF' : '#0F3FC4', e2: d ? '#6FD3C9' : '#0A5F63', bb: d ? '#9AA0AA' : '#8E8E93' };
    }
    function applyStudies() {
      if (!chartApi || !mainSeries) return;
      var C = indInk(), hasVol = curBars.some(function (b) { return b[5] > 0; }), showVol = hasVol && ST.on.vol;
      volSeries.setData(showVol ? curBars.map(function (b) { var vc = volC(); return { time: b[0], value: b[5] || 0, color: b[4] >= b[1] ? vc[0] : vc[1] }; }) : []);
      chartApi.priceScale('vol').applyOptions({ scaleMargins: { top: showVol ? 0.80 : 1, bottom: 0 } });
      chartApi.priceScale('right').applyOptions({ scaleMargins: { top: 0.08, bottom: showVol ? 0.26 : 0.08 } });
      line20.setData(smaOn ? sma(curBars, ST.sma[0]) : []);
      line50.setData(smaOn ? sma(curBars, ST.sma[1]) : []);
      emaA.setData(ST.on.ema ? emaS(curBars, ST.ema[0]) : []);
      emaB.setData(ST.on.ema ? emaS(curBars, ST.ema[1]) : []);
      var bb = ST.on.bb ? boll(curBars, ST.bb[0], ST.bb[1]) : null;
      bbU.setData(bb ? bb.up : []); bbM.setData(bb ? bb.mid : []); bbL.setData(bb ? bb.lo : []);
      rsiPane();
      indLab = (smaOn ? '<span style="color:' + C.s20 + '">SMA ' + ST.sma[0] + '</span> <span style="color:' + C.s50 + '">SMA ' + ST.sma[1] + '</span>' : '') +
        (ST.on.ema ? ' <span style="color:' + C.e1 + '">EMA ' + ST.ema[0] + '</span> <span style="color:' + C.e2 + '">EMA ' + ST.ema[1] + '</span>' : '') +
        (ST.on.bb ? ' <span style="color:' + C.bb + '">BB ' + ST.bb[0] + ' \u00b7 ' + ST.bb[1] + '</span>' : '') +
        (ST.on.rsi ? ' <span style="color:' + C.s20 + '">RSI ' + ST.rsi[0] + ' \u00b7 ' + ST.rsi[2] + '/' + ST.rsi[1] + '</span>' : '');
      onCross(null);
    }
    /* RSI gets its own pane under the price chart, the way a terminal stacks studies, and the two
       panes share one time scale so panning either moves both. */
    function linkRange(a, b) {
      if (!a || !b) return;
      a.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
        if (syncing || !r || !b) return;
        syncing = true; try { b.timeScale().setVisibleLogicalRange(r); } catch (e) {} syncing = false;
      });
    }
    function rsiPane() {
      var host = $('#mkRsi'), on = ST.on.rsi && curBars.length > 1;
      if (!host) return;
      if (!on) {
        if (rsiApi) { try { rsiApi.remove(); } catch (e) {} rsiApi = null; rsiS = null; rsiLines = []; }
        host.hidden = true;
        if (chartApi) chartApi.timeScale().applyOptions({ visible: true });
        return;
      }
      host.hidden = false;
      chartApi.timeScale().applyOptions({ visible: false });
      if (!rsiApi) {
        var c = pal().chart;
        c.rightPriceScale = { borderVisible: false, minimumWidth: 86, scaleMargins: { top: 0.06, bottom: 0.06 } };
        c.timeScale = { borderVisible: false, visible: true, timeVisible: intraday(tf), secondsVisible: false, rightOffset: 3, tickMarkFormatter: tickLabel };
        c.grid = { vertLines: c.grid.vertLines, horzLines: { visible: false } };
        rsiApi = root.LightweightCharts.createChart(host, c);
        rsiS = rsiApi.addLineSeries({ color: indInk().s20, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true, priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
        rsiS.applyOptions({ autoscaleInfoProvider: function () { return { priceRange: { minValue: 0, maxValue: 100 } }; } });
        linkRange(chartApi, rsiApi); linkRange(rsiApi, chartApi);
        var r = chartApi.timeScale().getVisibleLogicalRange();
        if (r) { syncing = true; try { rsiApi.timeScale().setVisibleLogicalRange(r); } catch (e) {} syncing = false; }
      }
      rsiApi.timeScale().applyOptions({ timeVisible: intraday(tf) });
      rsiS.applyOptions({ color: indInk().s20 });
      rsiS.setData(rsiVal(curBars, ST.rsi[0]));
      rsiLines.forEach(function (l) { try { rsiS.removePriceLine(l); } catch (e) {} });
      rsiLines = [
        rsiS.createPriceLine({ price: ST.rsi[1], color: 'rgba(214,31,38,.6)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'OB' }),
        rsiS.createPriceLine({ price: ST.rsi[2], color: 'rgba(15,107,74,.6)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'OS' })
      ];
    }

    /* ---- Indicator menu: one row per study, each with its own numbers ------------------------------- */
    function saveInd() {
      try { window.localStorage.setItem('shmk-ind', JSON.stringify({ sma: smaOn, on: ST.on, n: { sma: ST.sma, ema: ST.ema, bb: ST.bb, rsi: ST.rsi } })); } catch (e) {}
    }
    function loadInd() {
      try {
        var j = JSON.parse(window.localStorage.getItem('shmk-ind') || '0') || {};
        if (typeof j.sma === 'boolean') smaOn = j.sma;
        if (j.on) Object.keys(ST.on).forEach(function (k) { if (typeof j.on[k] === 'boolean') ST.on[k] = j.on[k]; });
        if (j.n) Object.keys(j.n).forEach(function (k) { if (ST[k] && Array.isArray(j.n[k]) && j.n[k].length === ST[k].length) ST[k] = j.n[k].map(Number); });
      } catch (e) {}
    }
    function indNum(k, i, lo, hi, step) {
      return '<input class="mk-innum" type="number" inputmode="decimal" min="' + lo + '" max="' + hi + '" step="' + (step || 1) + '" value="' + ST[k][i] +
        '" data-num="' + k + ':' + i + '" aria-label="' + k.toUpperCase() + ' setting ' + (i + 1) + '">';
    }
    function drawInd() {
      var p = $('#mkInd'); if (!p) return;
      var row = function (k, label) {
        return '<div class="mk-inrow"><input type="checkbox" id="mkIn-' + k + '" data-on="' + k + '"' + ((k === 'sma' ? smaOn : ST.on[k]) ? ' checked' : '') +
          '><label class="mk-inm" for="mkIn-' + k + '">' + label + '</label>';
      };
      p.innerHTML = '<p class="mk-indh">Indicators</p>' +
        row('sma', 'SMA') + indNum('sma', 0, 2, 400) + indNum('sma', 1, 2, 400) + '</div>' +
        row('ema', 'EMA') + indNum('ema', 0, 2, 400) + indNum('ema', 1, 2, 400) + '</div>' +
        row('bb', 'Bollinger') + indNum('bb', 0, 2, 400) + indNum('bb', 1, 0.5, 5, 0.5) + '</div>' +
        (curBars.some(function (b) { return b[5] > 0; }) ? row('vol', 'Volume') : row('vol', 'Volume').replace(' checked', '').replace('><label', ' disabled><label')) + (curBars.some(function (b) { return b[5] > 0; }) ? '' : '<span class="mk-volno">no volume in this file</span>') + '</div>' +
        row('rsi', 'RSI') + indNum('rsi', 0, 2, 100) + '</div>' +
        '<div class="mk-inrow mk-insub"><span class="mk-inlab2">Overbought</span>' + indNum('rsi', 1, 51, 99) +
        '<span class="mk-inlab2">Oversold</span>' + indNum('rsi', 2, 1, 49) + '</div>' +
        '<p class="mk-inf">Every line is computed here from the candles on screen. Your settings stay on this device.</p>';
    }
    function openInd(on) {
      var p = $('#mkInd'); if (!p) return;
      if (on === undefined) on = p.hidden;
      if (on) drawInd();
      p.hidden = !on;
      var b = $('#mkIndBtn'); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { var f = p.querySelector('input'); if (f) f.focus(); }
    }

    function onCross(b) {
      var lg = document.getElementById('mkLegend'); if (!lg) return;
      var last = curBars.length ? curBars[curBars.length - 1] : null;
      var d = b && b.seriesData && mainSeries ? b.seriesData.get(mainSeries) : null;
      var v = d || (last ? { open: last[1], high: last[2], low: last[3], close: last[4] } : null);
      if (!v) { lg.textContent = ''; return; }
      var symKey = String(curSym || '').replace(/^\^+/, '').replace(/\.(NS|BO)$/i, '').toUpperCase();
      var stk = false; try { stk = isStockSym(curSym); } catch (e) {}
      var mark = '';
      try { if (symKey && root.SHMkMovers && root.SHMkMovers.logoImg) mark = '<span class="mk-lgmark" aria-hidden="true">' + root.SHMkMovers.logoImg(symKey, 'mk-lglogo') + '</span>'; } catch (e) {}
      var label = stk && symKey
        ? '<b>' + esc(symKey) + '</b><span class="mk-lgname">' + esc((meta && meta.name) || curSym) + '</span>'
        : '<b>' + esc((meta && meta.name) || curSym) + '</b>';
      lg.innerHTML = mark + label + '<span class="mk-lgbar"><span class="mk-o">O ' + fmt(v.open) + '</span> <span class="mk-h">H ' + fmt(v.high) + '</span> <span class="mk-l">L ' + fmt(v.low) + '</span> <b class="' + (v.close >= v.open ? 'ab-pos' : 'ab-neg') + '">' + fmt(v.close) + '</b></span>' +
        (b && b.time ? '<span class="mk-lgt">' + esc(istTime(b.time)) + '</span>' : '') +
        (indLab ? '<span class="mk-lgbar">' + indLab + '</span>' : '');
    }

    /* Index search: type to filter the 42 published markets, arrow keys and Enter to pick one. */
    var mkIdx = [], mkShown = [], mkHi = 0;
    function mkName(sym) {
      for (var i = 0; i < mkIdx.length; i++) if (mkIdx[i].sym === sym) return mkIdx[i].name;
      return (meta && meta.name) || sym;
    }
    function moverOf(sym) { var out = null; ((mvData && mvData.movers) || []).forEach(function (m) { if (m.sym === sym) out = m; }); return out; }
    /* The searchable list is the published universe (movers.json, all 42), not the loaded candle
       file: intraday files hold one index, so reading the list from them showed only that one. */
    function fillPicker(ds) {
      /* source order: published manifest (all verified indices) -> movers (current 42) ->
         the loaded candle file. The manifest is the long-term list; movers stays the fallback
         until the publisher writes it, and the dataset only ever fills a first paint. */
      var man = (idxData && idxData.indices) || [], all = (mvData && mvData.movers) || [];
      var stk = (stockData && stockData.stocks) || [], src;
      var norm = function (m, kind) { return { sym: m.sym, name: m.name, region: m.region || 'Other', kind: kind, cur: m.currency || '', ex: m.exchange || '' }; };
      if (man.length) {
        src = man.map(function (m) { return norm(m, 'index'); });
        stk.forEach(function (m) { src.push(norm(m, 'stock')); });
      } else if (all.length) src = all.map(function (m) { return norm(m, 'index'); });
      else if (ds && ds.series) src = Object.keys(ds.series).map(function (k) { var sd = ds.series[k] || {}; return norm({ sym: k, name: sd.name || k, region: sd.region || 'Other', currency: sd.currency }, 'index'); });
      else src = mkIdx;
      if (src.length) mkIdx = src.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
      stockSet = {};
      mkIdx.forEach(function (x) { if (x.kind === 'stock') stockSet[x.sym] = 1; });
      var ni = 0, ns = 0; mkIdx.forEach(function (x) { if (x.kind === 'stock') ns++; else ni++; });
      var q = $('#mkQuery');
      if (q) q.placeholder = 'Search ' + (ni + ns ? (ni + ' indices' + (ns ? ' & ' + ns + ' stocks' : '')) : 'all markets') + ' \u2014 NIFTY, Apple, Reliance\u2026';
      if (q && document.activeElement !== q && curSym) q.value = mkName(curSym);
      // the pane search boxes hold a name, so refresh them once the catalogue arrives
      grid.panes.forEach(function (p) {
        var pi = el.querySelector('[data-pq="' + p.i + '"]');
        if (pi && document.activeElement !== pi) pi.value = mkName(grid.syms[p.i]);
      });
    }
    function mkOpen(val) {
      var list = $('#mkList'), inp = $('#mkQuery'), wrap = $('#mkFocusWrap');
      if (!list || !inp) return;
      var t = String(val || '').trim().toLowerCase();
      mkShown = mkIdx.filter(function (x) { return !t || (x.name + ' ' + x.sym + ' ' + x.region + ' ' + (x.ex || '')).toLowerCase().indexOf(t) > -1; }).slice(0, 40);
      mkHi = 0;
      if (!mkIdx.length) list.innerHTML = '<li class="mk-empty">Markets are still loading \u2026</li>';
      else if (!mkShown.length) list.innerHTML = '<li class="mk-empty">No market matches \u201c' + esc(val) + '\u201d.</li>';
      else list.innerHTML = mkShown.map(function (x, i) {
        var mv = moverOf(x.sym);
        return '<li class="mk-opt" role="option" id="mkOpt' + i + '" data-opt="' + esc(x.sym) + '" aria-selected="' + (i === 0) + '"><span class="nm">' + esc(x.name) + '</span><span class="rg">' + esc(x.region + (x.kind === 'stock' ? ' \u00b7 stock' : '')) + '</span>' +
          (mv ? '<span class="pc mk-mono ' + (mv.pct >= 0 ? 'mk-up' : 'mk-down') + '">' + fmt(Math.abs(mv.pct)) + '%</span>' : '') + '</li>';
      }).join('');
      list.hidden = false;
      inp.setAttribute('aria-expanded', 'true');
      inp.setAttribute('aria-activedescendant', mkShown.length ? 'mkOpt0' : '');
      if (wrap) wrap.classList.add('open');
    }
    function mkStep(d) {
      if (!mkShown.length) return;
      mkHi = (mkHi + d + mkShown.length) % mkShown.length;
      Array.prototype.forEach.call($('#mkList').querySelectorAll('.mk-opt'), function (o, i) { o.setAttribute('aria-selected', String(i === mkHi)); });
      var inp = $('#mkQuery'), on = document.getElementById('mkOpt' + mkHi);
      if (inp && on) { inp.setAttribute('aria-activedescendant', 'mkOpt' + mkHi); on.scrollIntoView({ block: 'nearest' }); }
    }
    function mkClose(reset) {
      var list = $('#mkList'), inp = $('#mkQuery'), wrap = $('#mkFocusWrap');
      if (list) list.hidden = true;
      if (wrap) wrap.classList.remove('open');
      if (inp) {
        inp.setAttribute('aria-expanded', 'false');
        inp.removeAttribute('aria-activedescendant');
        if (reset !== false) inp.value = mkName(curSym);
      }
    }
    function mkPick(sym) {
      var had = document.activeElement && document.activeElement.id === 'mkQuery';
      mkClose(); selectSym(sym);
      var q = $('#mkQuery'); if (had && q) q.focus();
    }

    function resetMainDrawer() {
      if (mainDrawer) { mainDrawer.prim = null; mainDrawer.req = null; mainDrawer.drag = null; }
    }
    function drawChart(keep) {
      var host = $('#mkChart'); if (!host) return;
      if (!keep) host.setAttribute('aria-busy', 'true');
      loadLC().then(function () { return manifestP || Promise.resolve(); }).then(function () { return loadFor(curSym, tf); }).then(function (ds) {
        fillPicker(ds);
        host.removeAttribute('aria-busy');
        if (ds.__stockIntra) {
          if (chartApi) { chartApi.remove(); chartApi = null; resetMainDrawer(); obPrim = null; }
          if (rsiApi) { try { rsiApi.remove(); } catch (e) {} rsiApi = null; rsiS = null; rsiLines = []; }
          var rsiHost = $('#mkRsi'); if (rsiHost) rsiHost.hidden = true;
          meta = null; metaSym = ''; curBars = [];
          host.innerHTML = '<p class="mk-fail">Intraday candles are not available for ' + esc(mkName(curSym)) + ' right now \u2014 the free feed does not carry this symbol. Daily, weekly and monthly candles still work: choose 1D, 1W or 1M above.</p>';
          renderStrip(); metrics(); renderPanels(); drawToolbar();
          return;
        }
        var sd = ds.series[curSym];
        if (!sd || !sd.bars || !sd.bars.length) {
          if (chartApi) { chartApi.remove(); chartApi = null; resetMainDrawer(); }
          host.innerHTML = '<p class="mk-fail">No candles were published for ' + esc(curSym) + ' in the ' + TFS[tf][0] + ' window. Pick another index or stock.</p>';
          return;
        }
        if (chartApi && !host.querySelector('canvas')) { chartApi.remove(); chartApi = null; resetMainDrawer(); }
        if (!chartApi) {
          host.innerHTML = '';
          var P = pal();
          chartApi = root.LightweightCharts.createChart(host, P.chart);
          mainSeries = chartApi.addCandlestickSeries(P.main);
          volSeries = chartApi.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
          chartApi.priceScale('vol').applyOptions({ scaleMargins: { top: 0.80, bottom: 0 } });
          line20 = chartApi.addLineSeries({ color: COL.s20, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          line50 = chartApi.addLineSeries({ color: COL.s50, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          var C = indInk();
          emaA = chartApi.addLineSeries({ color: C.e1, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          emaB = chartApi.addLineSeries({ color: C.e2, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          bbU = chartApi.addLineSeries({ color: C.bb, lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          bbM = chartApi.addLineSeries({ color: C.bb, lineWidth: 1, lineStyle: 3, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          bbL = chartApi.addLineSeries({ color: C.bb, lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          chartApi.subscribeCrosshairMove(onCross);
        }
        if (!mainDrawer) mainDrawer = mkDrawer(function () { return chartApi; }, function () { return mainSeries; }, host, function () { return curSym; }, drawToolbar);
        if (!grid.on) activeDrawer = mainDrawer;
        resetMainDrawer();
        meta = sd; metaSym = curSym;
        var tn = $('#mkTfNote');
        if (tn) {
          if (ds.__fallback) { tn.hidden = false; tn.textContent = 'Showing ' + ds.__fallback.to + ' bars \u2014 ' + ds.__fallback.from + ' is not published for ' + mkName(curSym) + '.'; }
          else tn.hidden = true;
        }
        mainDrawer.load();
        curBars = AGG[tf] ? aggregate(sd.bars, AGG[tf]) : sd.bars;
        chartApi.applyOptions({ timeScale: { timeVisible: intraday(tf) } });
        mainSeries.setData(curBars.map(function (b) { return { time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] }; }));
        applyStudies();
        drawOB();
        mainDrawer.attach();
        mainDrawer.refresh();
        drawToolbar();
        if (!keep) {
          // deep history: open on the last ~160 bars instead of squeezing 60 days into the width
          if (curBars.length > 300) chartApi.timeScale().setVisibleLogicalRange({ from: curBars.length - 160, to: curBars.length + 4 });
          else chartApi.timeScale().fitContent();
        }
        onCross(null);
        renderStrip();
        metrics();
        renderPanels();
      }).catch(function (e) {
        console.error('markets chart', e);
        host.removeAttribute('aria-busy');
        host.innerHTML = '<p class="mk-fail">The chart could not be loaded (' + esc(e.message || 'network') + '). The index snapshot above the chart is independent of it.</p>';
      });
    }

    function renderStrip() {
      var host = $('#mkStrip'); if (!host) return;
      /* Built once: #mkHeroDock hosts the Top gainers / Top losers decks beside the price block, so
         the row survives symbol changes (the search value and the quote are updated in place). */
      if (!$('#mkPrice') || !$('#mkHeroDock')) {
        host.innerHTML = '<div class="mk-top">' +
          '<div class="mk-search" id="mkFocusWrap"><div class="mk-beam">' + svg('<circle cx="9" cy="9" r="6"/><path d="M13.5 13.5l4 4"/>') +
          '<input id="mkQuery" type="text" role="combobox" aria-expanded="false" aria-controls="mkList" aria-autocomplete="list" aria-label="Search and choose an index or stock" autocomplete="off" spellcheck="false" placeholder="Search indices &amp; stocks \u2014 NIFTY, Apple, Reliance\u2026" value="' + esc(mkName(curSym)) + '">' +
          '<button type="button" class="mk-sclear" id="mkSClear" aria-label="Clear the search">' + svg('<path d="M6 6l8 8M14 6l-8 8"/>') + '</button>' +
          '</div><ul class="mk-list" id="mkList" role="listbox" aria-label="Indices" hidden></ul></div>' +
          '<div class="mk-topright"><div class="mk-seg mk-lay" role="group" aria-label="Chart layout">' +
            '<button class="mk-tf" type="button" data-lay="1" aria-pressed="' + (grid.pref === '1' ? 'true' : 'false') + '" title="Single chart">1 chart</button>' +
            '<button class="mk-tf" type="button" data-lay="4" aria-pressed="' + (grid.pref === '4' ? 'true' : 'false') + '" title="Four charts side by side">4 charts</button>' +
          '</div>' +
          '<div class="mk-seg" role="group" aria-label="Chart interval">' + TFS.map(function (t, n) {
            return '<button class="mk-tf" type="button" data-tf="' + n + '" aria-pressed="' + (n === tf ? 'true' : 'false') + '">' + t[0] + '</button>';
          }).join('') + '</div>' +
          '<div class="mk-togs"><label class="mk-tog"><input type="checkbox" id="mkSma"' + (smaOn ? ' checked' : '') + '>MA</label>' +
          '<label class="mk-tog"><input type="checkbox" id="mkOb"' + (obOn ? ' checked' : '') + '>OB</label></div></div></div>' +
          '<div class="mk-quote"><div id="mkPrice"><span class="mk-eyebrow">Loading</span></div><div class="mk-dock" id="mkHeroDock"></div></div>';
        var q0 = $('#mkQuery'); if (q0) q0.value = mkName(curSym);
        if (root.SHMkMovers && root.SHMkMovers.ensureHost) { try { root.SHMkMovers.ensureHost(); } catch (e) {} }
      }
      host.setAttribute('data-sym', curSym);
      stripPrices();
      syncFull();
    }

    function stripPrices() {
      var pxHost = $('#mkPrice');
      if (!pxHost) return;
      var q = snap && snap[curSym], last = curBars.length ? curBars[curBars.length - 1] : null;
      /* the quote snapshot covers 6 indices; movers.json carries the previous close for all 42,
         so every index can show a real day change instead of a meaningless +0.00 */
      var mv = null, mvName = null, it = null;
      if (mvData && mvData.movers) mvData.movers.forEach(function (m) { if (m.sym === curSym) { mvName = m.name; if (!q) mv = m; } });
      for (var k = 0; k < mkIdx.length; k++) if (mkIdx[k].sym === curSym) { it = mkIdx[k]; break; }
      var st = isStockSym(curSym);
      if (!last && !q && !mv) {
        if (st) pxHost.innerHTML = '<span class="mk-eyebrow">' + esc(mkName(curSym)) + ' \u00b7 stock</span><div class="mk-price mk-mono">\u2014</div><div class="mk-delta"><span class="mk-vs">Intraday candles are not published for stocks \u2014 switch to 1D, 1W or 1M.</span></div>';
        return;
      }
      var px = q ? q.price : (last ? last[4] : mv.price);
      var base = q ? q.previous_close : (mv ? mv.prev : (st && curBars.length > 1 ? curBars[curBars.length - 2][4] : last[1]));
      var chg = px - base, pct = base ? (chg / base) * 100 : 0;
      var cls = chg >= 0 ? 'mk-up' : 'mk-down', sign = chg >= 0 ? '+' : '\u2212';
      var cur = (q && q.currency) || (mv && mv.currency) || (it && it.cur) || (meta && meta.currency) || '';
      var ex = (meta && meta.exchange) || (it && it.ex) || (q && q.exchange) || '';
      var vsLab = (q || mv) ? 'previous close' : st ? (tf === 5 ? 'previous close' : 'previous bar') : 'open of this window ';
      pxHost.innerHTML = '<span class="mk-eyebrow mk-flow">' + esc((metaSym === curSym && meta && meta.name) || mvName || (it && it.name) || (meta && meta.name) || curSym) + (ex ? ' \u00b7 ' + esc(ex) : '') + '</span>' +
        '<div class="mk-price mk-mono">' + symCur(cur) + fmt(px) + '</div>' +
        '<div class="mk-delta"><span class="' + cls + '">' + sign + fmt(Math.abs(chg)) + '</span>' +
        '<span class="' + cls + '">' + sign + fmt(Math.abs(pct)) + '%</span>' +
        (base ? '<span class="mk-vs">' + vsLab + fmt(base) + '</span>' : '') + '</div>';
    }

    function rangeBar(lo, hi, at, lab) {
      if (!(hi > lo) || !isFinite(at)) return '<div class="mk-clab">' + esc(lab) + '</div><div class="mk-cval">\u2014</div>';
      var pc = Math.max(0, Math.min(100, ((at - lo) / (hi - lo)) * 100));
      return '<div class="mk-clab">' + esc(lab) + '</div><div class="mk-cval mk-mono">' + fmt(at) + '</div>' +
        '<div class="mk-track" aria-hidden="true"><div class="mk-fill" style="width:' + pc.toFixed(1) + '%"></div><div class="mk-knob" style="left:' + pc.toFixed(1) + '%"></div></div>' +
        '<div class="mk-csub">Low ' + fmt(lo) + ' \u00b7 High ' + fmt(hi) + '</div>';
    }

    /* Every figure here is computed in the browser from the same candles the chart draws. */
    function metrics() {
      var host = $('#mkMetrics'); if (!host) return;
      var b = curBars, last = b.length ? b[b.length - 1] : null;
      if (!last) { host.innerHTML = ''; return; }
      var wLo = Infinity, wHi = -Infinity, avg = 0, avn = 0;
      b.forEach(function (x) { if (x[3] < wLo) wLo = x[3]; if (x[2] > wHi) wHi = x[2]; });
      b.slice(-21, -1).forEach(function (x) { if (x[5]) { avg += x[5]; avn++; } });
      avg = avn ? avg / avn : 0;
      var s20 = sma(b, 20), s50 = sma(b, 50), q = snap && snap[curSym], v = last[5];
      var tr = s20.length ? s20[s20.length - 1].value : null;
      host.innerHTML = '<div class="mk-sec"><h3 class="mk-h3">Position and trend</h3></div>' +
        '<div class="mk-stats">' +
        '<div class="mk-cell">' + rangeBar(wLo, wHi, last[4], 'Range \u00b7 ' + TFS[tf][0] + ' window') + '</div>' +
        '<div class="mk-cell">' + (q && q.week52_low && q.week52_high
          ? rangeBar(q.week52_low, q.week52_high, q.price, '52-week range')
          : '<div class="mk-clab">52-week range</div><div class="mk-cval">\u2014</div><div class="mk-csub">Published for the indices in the quote snapshot</div>') + '</div>' +
        '<div class="mk-cell"><div class="mk-clab">Volume \u00b7 last bar</div><div class="mk-cval mk-mono">' + (v ? fmt(v, 0) : '\u2014') + '</div><div class="mk-csub">' + (v && avg ? '20-bar average ' + fmt(avg, 0) : 'Not reported for this index') + '</div></div>' +
        '<div class="mk-cell"><div class="mk-clab">SMA 20 \u00b7 50</div><div class="mk-cval mk-mono">' + (tr != null ? fmt(tr) : '\u2014') + '</div><div class="mk-csub">' +
          (tr == null ? 'Needs 20 bars' : (last[4] >= tr ? 'Price above' : 'Price below') + ' the 20-bar mean') +
          (s50.length ? ' \u00b7 50-bar ' + fmt(s50[s50.length - 1].value) : '') + '</div></div>' +
        '</div>';
    }

    function loadPanels() {
      var one = function (u, quiet) {
        return fetch(u + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .catch(function (e) { if (!quiet) console.error('markets panel', u, e); return null; });
      };
      /* the manifests may not exist yet (publisher lands them); their absence is expected, not an error */
      manifestP = Promise.all([one(INDICES_URL, true), one(MOVERS), one(MEMBERS_URL), one(STOCKS_URL, true)]).then(function (a) {
        idxData = a[0]; mvData = a[1]; memData = a[2]; stockData = a[3];
        fillPicker(null);
        /* a remembered symbol the published universe no longer carries falls back honestly */
        if (mkIdx.length && !mkIdx.some(function (x) { return x.sym === curSym; })) { curSym = '^NSEI'; renderStrip(); drawChart(); }
        renderPanels(); renderFan(true);
        stripPrices();
        grid.panes.forEach(function (p) { paneHead(p); });
      }).catch(function () {});
      return manifestP;
    }
    function heatCol(p) { return (p >= 0 ? 'rgba(15,107,74,' : 'rgba(214,31,38,') + (0.12 + Math.min(1, Math.abs(p) / 1.8) * 0.42).toFixed(2) + ')'; }
    function tile(m, own) {
      var deep = Math.abs(m.pct || 0) / 1.8 > 0.62;
      var tag = own ? 'div' : 'button type="button"';
      var code = String(m.sym || '').replace(/^\^/, '');
      var showCode = own && code && code.toUpperCase() !== String(m.name || '').toUpperCase();
      return '<' + tag + ' class="mk-htile"' + (own ? ' data-own=""' : ' data-pick="' + esc(m.sym) + '" title="Load ' + esc(m.name) + ' (' + esc(code) + ') in the chart"') +
        ' style="background:' + heatCol(m.pct) + (deep ? ';color:#fff' : '') + '">' +
        '<span>' + (showCode ? '<span class="mk-hsym">' + esc(code) + '</span>' : '') + '<span class="mk-hname">' + esc(m.name) + '</span></span>' +
        '<span><b class="mk-hpct">' + arrow(m.pct) + ' ' + fmt(Math.abs(m.pct)) + '%</b> <span class="mk-hpx">' + fmt(m.price) + '</span></span></' + (own ? 'div' : 'button') + '>';
    }
    /* The panels follow the index in the chart: its own constituents where a public list exists
       (NSE publishes one for the India indices), its region peers everywhere else. */
    function renderPanels() {
      var host = $('#mkPanels'); if (!host || !mvData) return;
      var list = (mvData && mvData.movers) || [];
      var mine = memData && memData.indices && memData.indices[curSym];
      var self = null;
      list.forEach(function (m) { if (m.sym === curSym) self = m; });
      var region = self && self.region;
      var own = !!(mine && mine.members && mine.members.length);
      var rows = own ? mine.members : list.filter(function (m) { return m.region === region && m.sym !== curSym; });
      if (!rows.length && !own) rows = list.filter(function (m) { return m.sym !== curSym; });
      var title = own ? 'Constituents of ' + ((meta && meta.name) || curSym) : (region ? 'Peer indices \u00b7 ' + region : 'World indices');
      var sorted = rows.slice().sort(function (a, b) { return (b.pct || 0) - (a.pct || 0); });
      var names = Object.keys((memData && memData.indices) || {}).map(function (k) { return MEMBER_LABELS[k] || k; });
      var lrow = function (m) {
        var pct = m.pct || 0;
        var inner = '<span class="mk-lname">' + esc(m.name) + '</span><span class="mk-lpx">' + fmt(m.price) + '</span>' +
          '<b class="mk-lpct ' + (pct >= 0 ? 'mk-up' : 'mk-down') + '">' + arrow(pct) + ' ' + fmt(Math.abs(pct)) + '%</b>';
        return own ? '<div class="mk-lrow">' + inner + '</div>'
          : '<button type="button" class="mk-lrow" data-pick="' + esc(m.sym) + '">' + inner + '</button>';
      };
      host.innerHTML = '<div class="mk-sec"><h3 class="mk-h3">' + esc(title) + '</h3><span class="mk-note">' + rows.length + (own ? ' companies' : ' indices') +
        ' \u00b7 ' + esc(ago((own ? memData : mvData).as_of)) + '</span></div>' +
        (rows.length
          ? '<div class="mk-hgrid">' + rows.map(function (m) { return tile(m, own); }).join('') + '</div>' +
            '<div class="mk-lists"><div><p class="mk-lh">Top gainers</p>' + sorted.slice(0, 5).map(lrow).join('') + '</div>' +
            '<div><p class="mk-lh">Top losers</p>' + sorted.slice(-5).reverse().map(lrow).join('') + '</div></div>'
          : '<p class="mk-note">No published moves for this index right now.</p>');
      stripPrices();
    }

    /* Index snapshot fan: the index loaded in the chart stands upright in front and its own region
       fans out behind it, the deck advancing on its own; a click loads that index in the chart. */
    var fanList = [], fanOn = 0, fanTimer = 0, fanHold = 0;
    function fanPeers(sym) {
      var all = (mvData && mvData.movers) || [], self = null;
      all.forEach(function (m) { if (m.sym === sym) self = m; });
      if (!self) return [];
      return [self].concat(all.filter(function (m) { return m.region === self.region && m.sym !== sym; })
        .sort(function (a, b) { return Math.abs(b.pct) - Math.abs(a.pct); })).slice(0, 9);
    }
    function renderFan(keepFocus) {
      var host = $('#mkFan'); if (!host) return;
      stopFan();
      var list = fanPeers(curSym);
      if (!list.length) { host.innerHTML = ''; host.hidden = true; return; }
      host.hidden = false;
      var keep = keepFocus && fanList[fanOn] ? fanList[fanOn].sym : null;
      fanList = list;
      fanOn = 0;
      if (keep) list.forEach(function (m, i) { if (m.sym === keep) fanOn = i; });
      host.innerHTML = '<div class="mk-ftrack">' + list.map(function (m) {
        return '<button type="button" class="mk-fcard" data-fan="' + esc(m.sym) + '" aria-label="' + esc(m.name) + ', ' + esc(m.region) + ', ' + esc(m.currency) + ' ' + fmt(m.price) + ', ' + (m.pct >= 0 ? 'up' : 'down') + ' ' + fmt(Math.abs(m.pct)) + ' percent. Load in the chart">' +
          '<span><span class="mk-freg mk-mono">' + esc(String(m.sym).replace(/^\^/, '')) + '</span><span class="mk-fname">' + esc(m.name) + '</span></span>' +
          '<span class="mk-fnum"><span class="mk-fpx mk-mono">' + symCur(m.currency) + fmt(m.price) + '</span><span class="mk-fchg mk-mono ' + (m.pct >= 0 ? 'mk-up' : 'mk-down') + '">' + arrow(m.pct) + ' ' + fmt(Math.abs(m.pct)) + '%</span></span></button>';
      }).join('') + '</div>';
      Array.prototype.forEach.call(host.querySelectorAll('[data-fan]'), function (b) {
        b.addEventListener('click', function () { selectSym(b.getAttribute('data-fan')); });
      });
      host.onkeydown = function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); fanStep(e.key === 'ArrowRight' ? 1 : -1);
      };
      fanHold = Date.now() + 7000;
      fanPlace();
      fanStart();
    }
    function fanPlace() {
      var host = $('#mkFan'); if (!host) return;
      var cards = host.querySelectorAll('.mk-fcard'), w = host.clientWidth || 900;
      /* as many cards as fit without ever covering another card's text: the overlap stays inside the
         card's own padding, so 5 cards from about 980px, 3 from about 560px, a single card below that. */
      /* cards overlap by about a quarter of their width, the outermost one allowed to run off the edge */
      /* Coverflow, the Loan EMI grammar: the loaded index faces you, its peers turn away and step back.
         POS is in card widths and grows faster than one width, so a turned card's near edge only ever
         laps the next card's own padding - every ticker, name and figure stays readable. */
      var cardW = (cards[0] && cards[0].offsetWidth) || 232, step = cardW * 0.90;
      var SC = [1, 0.80, 0.70, 0.62], OP = [1, 0.98, 0.9, 0.78], far = 0, room = w / 2 - 6;
      // the first peer sits one step out, each further one another 0.85 of a step: 0.56 of the card width
      // is what a card turned 40 degrees still covers, so the check below never hides a visible figure
      var pos = function (n) { return n <= 1 ? n : 1 + (n - 1) * 0.88; };
      for (var k = 1; k <= 3; k++) { if (pos(k) * step + (cardW * SC[k]) * 0.56 > room) break; far = k; }
      Array.prototype.forEach.call(cards, function (c, i) {
        var half = Math.floor(cards.length / 2);
        var d = ((i - fanOn + half + cards.length) % cards.length) - half, ad = Math.abs(d), on = ad <= far, n = Math.min(ad, 3);
        var x = d === 0 ? 0 : (d < 0 ? -1 : 1) * pos(n) * step;
        c.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + (ad * 9).toFixed(1) + 'px,0) rotateY(' + Math.max(-52, Math.min(52, -d * 44)).toFixed(1) + 'deg) scale(' + SC[n] + ')';
        c.style.opacity = on ? String(OP[n]) : '0';
        c.style.zIndex = String(50 - ad);
        c.style.pointerEvents = on ? 'auto' : 'none';
        c.tabIndex = on ? 0 : -1;
        if (d === 0) c.setAttribute('data-on', ''); else c.removeAttribute('data-on');
        c.setAttribute('aria-current', d === 0 ? 'true' : 'false');
      });
    }
    function fanStep(d) {
      if (!fanList.length) return;
      fanOn = (fanOn + d + fanList.length) % fanList.length;
      fanPlace(); stopFan(); fanStart();
    }
    function fanStart() {
      if (!root.matchMedia || root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      fanTimer = setInterval(function () {
        var host = $('#mkFan');
        if (!host || !fanList.length || isFull() || Date.now() < fanHold || document.visibilityState !== 'visible' || host.matches(':hover') || host.contains(document.activeElement)) return;
        fanOn = (fanOn + 1) % fanList.length;
        fanPlace();
      }, 4200);
    }
    function stopFan() { if (fanTimer) { clearInterval(fanTimer); fanTimer = 0; } }

    /* Interval switch shared by the toolbar and the stock auto-switch (stocks are daily+ only). */
    function setTf(n) {
      tf = n;
      Array.prototype.forEach.call(el.querySelectorAll('[data-tf]'), function (x) {
        x.setAttribute('aria-pressed', Number(x.getAttribute('data-tf')) === n ? 'true' : 'false');
      });
    }
    function changeTf(n) {
      setTf(n);
      curBars = []; renderStrip(); drawChart();
      if (grid.on) grid.panes.forEach(function (p) { paneData(p); });
    }
    function selectSym(sym) {
      if (!sym || sym === curSym) return;
      curSym = sym; datasets = {}; curBars = [];
      var qi = $('#mkQuery'); if (qi) qi.value = mkName(sym);
      try { window.localStorage.setItem('shmk-sym', sym); } catch (e) {}
      renderStrip(); drawChart(); renderFan();
    }

    function liveView() {
      css();
      loadInd();
      loadGridCfg();
      el.classList.add('mk');
      var b = $('#mkBody');
      b.innerHTML = '<div id="mkFan" class="mk-fan"></div>' +
        '<div id="mkStrip"></div>' +
        '<div class="mk-stage" id="mkStage">' +
        '<div id="mkTfNote" class="mk-tfnote" hidden></div><div class="mk-chartwrap"><div class="mk-tools" id="mkTools" role="toolbar" aria-label="Drawing tools"></div>' +
        '<div class="mk-ind" id="mkInd" role="group" aria-label="Indicators" hidden></div>' +
        '<div class="mk-chart" id="mkChart" role="img" aria-label="Candlestick chart with volume, studies and drawing tools"></div>' +
        '<div class="mk-rsi" id="mkRsi" aria-label="RSI pane" hidden></div>' +
        '<div class="mk-legend" id="mkLegend"></div>' +
        '<div class="mk-grid" id="mkGrid" hidden></div></div></div>' +
        '<div id="mkMetrics"></div>' +
        '<div id="mkPanels"></div>' +
        '<div id="mkLive"></div>' +
        '<p class="mk-note" style="margin-top:34px;max-width:82ch">Educational viewer, not investment advice.</p>';
      renderStrip();
      drawToolbar();
      drawChart();
      loadPanels();
      // intraday candles move: re-read the 5-minute feed every 5 minutes, keeping the zoom level
      if (!root.__mkTick) root.__mkTick = setInterval(function () {
        if (document.visibilityState !== 'visible' || document.getElementById('mkChart') === null) return;
        if (!intraday(tf)) return;
        delete datasets[TFS[tf][1] + '|' + curSym];
        drawChart(true);
        grid.panes.forEach(function (p) {
          var s = grid.syms[p.i];
          if (s) delete datasets[TFS[tf][1] + '|' + s];
          if (p.chart) paneData(p);
        });
        loadPanels(); // fresh snapshot for the fan and the heat map
      }, 5 * 60000);
      /* During the session the open chart is re-read every 10 s from the proxy, so the forming candle
         moves live instead of jumping once every five minutes. Every index and every NSE stock. */
      if (!root.__mkLive) root.__mkLive = setInterval(function () {
        if (document.visibilityState !== 'visible' || !intraday(tf) || !nseOpenLive()) return;
        if (document.getElementById('mkChart') === null) return;
        drawChart(true);
        if (grid.on) grid.panes.forEach(function (p) { if (p.chart) paneData(p); });
      }, 10000);
      if (!root.__mkFanResize) root.__mkFanResize = root.addEventListener('resize', function () { fanPlace(); fitFs(); });
      fetchSnapshot().then(applySnap).catch(function (e) {
        console.error('markets snapshot', e);
        var box = $('#mkLive');
        if (box) box.innerHTML = '<div class="ab-alert ab-alert-amber" style="margin-top:14px"><span>The quote snapshot is unavailable right now. The chart above is built from this site\u2019s own published candles and still works.</span></div>';
      });
    }

    function applySnap(j) {
      snap = j.quotes; snap.__asOf = new Date(j.as_of).getTime() || Date.now();
      renderStrip(); metrics();
      loadLiveBody(j);
    }

    /* Under-chart body: only the optional daily brief. The index snapshot now lives in the fan above the chart. */
    function loadLiveBody(j) {
      var box = $('#mkLive');
      if (!box) return;
      box.innerHTML = '<div id="mkBrief" style="display:none;margin-top:26px"></div>';
      // optional periodic NVIDIA brief (if the scheduled job has published one)
      fetch('https://saralhelp.com/media/site/data/finance-insights.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || !d.headline || !Array.isArray(d.points)) return;
        var b2 = document.getElementById('mkBrief'); if (!b2) return;
        b2.style.display = 'block';
        b2.innerHTML = '<div class="mk-sec" style="margin:0 0 10px"><h3 class="mk-h3" style="font-size:18px">' + esc(d.headline) + '</h3><span class="mk-note">Daily brief \u00b7 AI-assisted from live facts \u00b7 ' + esc(d.generated_at ? new Date(d.generated_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '') + '</span></div>' +
          '<ul class="mk-note" style="margin:0 0 0 18px;padding:0;font-size:14px;line-height:1.7;max-width:80ch">' + d.points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
          '<p class="mk-note" style="margin-top:8px">Generated only from the live quote and AMFI facts supplied by the scheduled job; verify before acting.</p>';
      }).catch(function () {});
    }

    function loadLive() { liveView(); }

    function refreshSnap() {
      cache = null;
      fetchSnapshot().then(applySnap).catch(function () { C.toast && C.toast('Quote refresh failed, try again'); });
    }


    function loadStock(sym) {
      var b = $('#mkBody');
      sym = (sym || 'RELIANCE').toUpperCase().trim();
      if (!/^[A-Z0-9^=.\-]{1,24}$/.test(sym)) { C.toast('Enter a valid NSE symbol'); return; }
      var full = sym.indexOf('.') > -1 || sym === '^NSEI' ? sym : sym + '.NS';
      b.innerHTML = '<div class="ab-card"><div class="ab-row"><input class="ab-input" id="mkStockInput" type="text" value="' + esc(sym) + '" aria-label="NSE symbol" style="max-width:260px"><button class="ab-btn ab-btn-primary" type="button" id="mkStockGo">Get quote</button></div><div class="ab-row" style="margin-top:10px;gap:6px"><span class="ab-small ab-muted">Quick:</span>' + ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'ITC', 'SBIN', 'LT', 'BHARTIARTL', 'AXISBANK', 'KOTAKBANK', 'BAJFINANCE', 'MARUTI', 'SUNPHARMA', 'TITAN', 'NTPC', 'WIPRO', 'HCLTECH'].map(function (s) { return '<button class="ab-pill ab-btn-sm" type="button" data-mkstock="' + s + '">' + s + '</button>'; }).join('') + '</div><div id="mkStockOut" style="margin-top:14px"><div class="ab-skel" style="height:120px"></div></div></div>';
      fetchQ([full]).then(function (j) {
        var q = (j.quotes || [])[0]; var out = document.getElementById('mkStockOut'); if (!out) return;
        if (!q) { out.innerHTML = '<div class="ab-alert ab-alert-amber"><span>No quote in the current snapshot for ' + esc(full) + '. The scheduled refresh covers 40+ liquid NSE symbols; try RELIANCE, TCS, INFY, HDFCBANK, ITC, SBIN, LT or BHARTIARTL.</span></div>'; return; }
        var hi = q.week52_high, lo = q.week52_low, pos = (hi && lo && hi > lo) ? Math.max(0, Math.min(100, ((q.price - lo) / (hi - lo)) * 100)) : 50;
        out.innerHTML = '<div class="ab-grid-2"><div><div class="ab-row" style="gap:8px"><h3 style="font-family:var(--ab-serif);font-size:24px">' + esc(q.symbol.replace('.NS', '')) + '</h3><span class="ab-badge ab-badge-neutral">' + esc(q.exchange || 'NSE') + '</span></div>' +
          '<div style="font-size:32px;font-weight:700;margin-top:6px">₹' + fmt(q.price) + '</div><div class="' + pctCls(q.change) + '" style="font-weight:700">' + arrow(q.change) + ' ' + fmt(Math.abs(q.change)) + ' (' + fmt(q.change_pct) + '%)</div>' +
          '<dl class="ab-dl"><dt>Day range</dt><dd>' + (q.day_low ? '₹' + fmt(q.day_low) + ' – ₹' + fmt(q.day_high) : '—') + '</dd><dt>52-week range</dt><dd>' + (lo ? '₹' + fmt(lo) + ' – ₹' + fmt(hi) : '—') + '</dd><dt>Previous close</dt><dd>₹' + fmt(q.previous_close) + '</dd></dl>' +
          '<div class="ab-bar-track" style="margin-top:10px" aria-hidden="true"><div class="ab-bar-fill" style="width:' + pos.toFixed(0) + '%"></div></div></div>' +
          '<div class="ab-card" style="box-shadow:none"><h3 class="ab-card-title" style="font-size:13px">One-month price trend</h3><div style="height:150px;margin-top:8px" class="ab-chart"><canvas id="mkStockSpark" aria-label="One month price trend" role="img"></canvas></div></div></div>' +
          '<div class="ab-alert ab-alert-teal" style="margin-top:12px"><span>Live price, day range and 52-week range come from Yahoo Finance. P/E, ROE and annual-report fundamentals need a filings feed — no estimated ratios are shown here.</span></div>';
        spark('mkStockSpark', q.spark, q.change >= 0);
      }).catch(function (e) { var out = document.getElementById('mkStockOut'); if (out) out.innerHTML = '<div class="ab-alert ab-alert-rose"><span>Quote could not be loaded (' + esc(e.message || 'network') + ').</span></div>'; });
    }

    function loadGold() {
      var b = $('#mkBody');
      b.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:160px"></div></div>';
      fetchQ(['GC=F', 'SI=F', 'INR=X']).then(function (j) {
        var m = qBySym(j), gc = m['GC=F'], si = m['SI=F'], fx = m['INR=X'];
        if (!gc || !si || !fx) { b.innerHTML = '<div class="ab-alert ab-alert-rose"><span>Bullion quotes are unavailable right now.</span></div>'; return; }
        var oz = 31.1034768, inr = fx.price;
        var gold10g = gc.price * inr / oz * 10, silverKg = si.price * inr / oz * 1000;
        var gold22_10g = gold10g * 22 / 24, silver10 = silverKg / 100;
        b.innerHTML = '<div class="ab-grid-3">' +
          '<div class="ab-card"><div class="ab-between"><span class="ab-small ab-muted">Gold · international futures</span><span class="ab-badge ab-badge-amber">XAU proxy</span></div><div style="font-size:28px;font-weight:700;margin-top:8px">₹' + fmt(gold10g, 0) + ' <span class="ab-small ab-muted" style="font-weight:600">/ 10 g (24K)</span></div><div class="ab-small ab-muted" style="margin-top:6px">22K equivalent ₹' + fmt(gold22_10g, 0) + ' / 10 g · COMEX GC=F $' + fmt(gc.price) + ' / oz</div></div>' +
          '<div class="ab-card"><div class="ab-between"><span class="ab-small ab-muted">Silver · international futures</span><span class="ab-badge ab-badge-neutral">COMEX SI=F</span></div><div style="font-size:28px;font-weight:700;margin-top:8px">₹' + fmt(silverKg, 0) + ' <span class="ab-small ab-muted" style="font-weight:600">/ kg</span></div><div class="ab-small ab-muted" style="margin-top:6px">₹' + fmt(silver10, 2) + ' / gram · $' + fmt(si.price) + ' / oz</div></div>' +
          '<div class="ab-card"><div class="ab-between"><span class="ab-small ab-muted">USD / INR</span><span class="ab-badge ab-badge-teal">Live FX</span></div><div style="font-size:28px;font-weight:700;margin-top:8px">₹' + fmt(fx.price, 2) + '</div><div class="' + pctCls(fx.change) + '" style="font-weight:700">' + arrow(fx.change) + ' ' + fmt(fx.change_pct) + '%</div></div></div>' +
          '<div class="ab-alert ab-alert-amber" style="margin-top:14px"><span>These are <strong>international futures converted at live USD/INR</strong> (1 troy ounce = 31.1034768 g). They exclude customs duty, GST, refinery premium and dealer spread, so Indian retail city rates are higher. City-wise 24K/22K retail tables need a licensed bullion feed (GOLDAPI_KEY / METALS_DEV_KEY).</span></div>' +
          '<p class="ab-small ab-muted" style="margin-top:8px">Updated ' + esc(ago(j.as_of)) + ' · source Yahoo Finance · educational only.</p>';
      }).catch(function (e) { b.innerHTML = '<div class="ab-alert ab-alert-rose"><span>Bullion data could not be loaded (' + esc(e.message || 'network') + ').</span></div>'; });
    }

    function loadIpos() {
      var b = $('#mkBody');
      b.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:160px"></div></div>';
      fetchQ(ETFS.map(function (x) { return x[0]; })).then(function (j) {
        var m = qBySym(j);
        b.innerHTML = '<div class="ab-card"><div class="ab-between"><div><h3 class="ab-card-title">Exchange-traded funds · live prices</h3><span class="ab-card-note">Indicative exchange price and day change via Yahoo Finance; ETF tracking index shown for context.</span></div><span class="ab-badge ab-badge-neutral">' + esc(ago(j.as_of)) + '</span></div>' +
          '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table"><thead><tr><th>ETF</th><th>Tracked exposure</th><th class="ab-right">Price</th><th class="ab-right">Day change</th></tr></thead><tbody>' +
          ETFS.map(function (x) { var q = m[x[0]]; return '<tr><td><strong>' + esc(x[1]) + '</strong><br><span class="ab-small ab-muted">' + esc(x[0].replace('.NS', '')) + '</span></td><td>' + esc(x[2]) + '</td><td class="ab-right">' + (q ? '₹' + fmt(q.price) : '—') + '</td><td class="ab-right ' + (q ? pctCls(q.change) : '') + '">' + (q ? arrow(q.change) + ' ' + fmt(q.change_pct) + '%' : '—') + '</td></tr>'; }).join('') +
          '</tbody></table></div></div>' +
          '<div class="ab-card" style="margin-top:14px"><h3 class="ab-card-title">IPOs · live and upcoming</h3><div class="ab-alert ab-alert-amber" style="margin-top:10px"><span>No exchange IPO/GMP feed is configured (NSE/BSE IPO APIs need a licensed data source). To avoid unverified grey-market numbers, no IPO rows or GMP figures are displayed here.</span></div></div>';
      }).catch(function (e) { b.innerHTML = '<div class="ab-alert ab-alert-rose"><span>ETF prices could not be loaded (' + esc(e.message || 'network') + ').</span></div>'; });
    }

    var MK_FQ_SETS = {
      'live-indices': {
        title: 'Market data rules, in plain terms', prefix: 'mkli',
        cats: [{ id: 'c1', label: 'Data source' }, { id: 'c2', label: 'Movers' }, { id: 'c3', label: 'Charts' }, { id: 'c4', label: 'Disclaimer' }],
        catOf: ['c1', 'c2', 'c3', 'c3', 'c1', 'c2', 'c3', 'c3', 'c4'],
        items: [
          { q: 'Where do the live index and stock quotes come from?', a: 'Two feed sources, both free. Candles for NSE and BSE symbols — every NSE stock and the Indian indices (NIFTY 50, Bank NIFTY, Sensex, NIFTY IT, India VIX) — are read live from Groww\u2019s public chart feed by this site\u2019s own server, which holds each answer for a few seconds while the market is open; during the session the open chart re-reads it every ten seconds, so the forming candle moves between minute bars. For benchmarks that feed does not carry (the US and other global indices) the chart falls back to this site\u2019s own candle files, which a scheduled job republishes to our storage from Yahoo Finance every five minutes. Either way the chart is drawn in your browser with TradingView\u2019s open-source Lightweight Charts library — no embed licence, no symbol lock, no per-view limit. The four index cards under the chart read this site\u2019s Yahoo Finance quote snapshot.' },
          { q: 'Do the heat map, gainers and losers follow the index I pick?', a: 'Yes. With NIFTY 50, Bank NIFTY, NIFTY IT or NIFTY Smallcap 100 in the chart, the panels list that index’s own constituents — the companies on NSE’s published constituent list, with their price and day change. For any other index in the picker the same panels show its region peers, because no public constituent list is published for it here. Either way the day change is the last close against the close before it, never an estimate.' },
          { q: 'Which indices and stocks can the chart show?', a: 'Fifty-three benchmarks from every region (NIFTY 50, Sensex, Bank NIFTY, NIFTY IT, NIFTY Next 50, NIFTY Smallcap 100, India VIX, Nikkei 225, Hang Seng, SSE Composite, KOSPI, TAIEX, ASX 200, Straits Times, FTSE 100, DAX, CAC 40, EURO STOXX 50, SMI, IBEX 35, the S&amp;P 500, Dow Jones, Nasdaq Composite, Russell 2000, TSX, BOVESPA, IPC Mexico, TA-125, EGX 30 and Tadawul, plus the verified expanded set) and 578 stocks and ETFs - the 500 NIFTY 500 companies, 67 US large caps and 12 ETFs - in the same search box and the same full-screen 4-chart grid. Indices and NSE-listed stocks carry all eight intervals, because the exchange feed serves intraday bars for both. A US stock or a benchmark the exchange feed does not carry keeps this site\u2019s published candles, so it shows daily, weekly and monthly bars only and says so instead of drawing an empty intraday chart. A stock Yahoo does not return candles for (currently one REIT) is left out of the list rather than listed without data.' },
          { q: 'Which intervals can the chart show, and how fresh are they?', a: 'Eight, in a TradingView-style interval row: 1m, 5m, 10m, 15m, 1h, 1D, 1W and 1M. For NSE and BSE symbols and the Indian indices every intraday interval is read live from the exchange feed: one-minute bars go back about eight trading days and 5m, 10m, 15m and 1h about sixty, and while the session is on the open chart re-reads them every ten seconds. For the benchmarks the exchange feed does not carry (US and other global indices) and for daily bars, the intervals come from this site\u2019s published files: 1m, 5m and 10m about every five minutes, 15m and longer about every thirty minutes, with a year of daily bars, five years of weekly and the full monthly history. Yahoo publishes no ten-minute interval, so the published 10m bars are built by pairing our 5m bars. The chart opens on 5m. Drag to pan, scroll or pinch to zoom, and hover for the open, high, low and close of any bar.' },
          { q: 'How often does the quote snapshot refresh?', a: 'A scheduled job publishes the snapshot about every 30 minutes, and the timestamp above the cards shows when the data was last refreshed. The refresh link re-reads the published snapshot rather than calling the exchange directly.' },
          { q: 'What can I draw on the chart?', a: 'Six tools sit in a rail inside the chart, on its left edge: Cursor (back to panning), Trend for a line between two points, H line for a horizontal level, V line for a vertical one, Rectangle for a box and Fib for a retracement between two prices with the 0, 23.6, 38.2, 50, 61.8, 78.6 and 100% levels labelled. Pick a tool, then drag on the chart. With Cursor, click a drawing to select it, drag its body to move it or a handle to adjust it, and press Delete or Backspace (or the bin in the rail) to remove the selection; Undo removes the last drawing and Clear removes all of them. The last icon in the same rail fills the screen with the chart and every tool, and Esc or the same icon brings the page back; in full screen the 1 chart / 4 charts switch at the top shows four indices side by side, each with its own picker and drawings. Drawings are anchored to a bar and a price, so they survive zooming, interval changes and full screen, and they are stored only in your own browser, per index.' },
          { q: 'What does the OB toggle draw?', a: 'Order blocks — a smart-money concept drawn from these same candles. When a bar’s body is at least 1.8 times the average body of the previous fourteen bars, the last opposite-coloured candle before it is marked as a zone; the zone is extended to the right and removed once a later close trades through it. That is a simple, published heuristic computed in your browser, not a proprietary vendor indicator and not a signal to trade. The MA toggle draws the 20- and 50-bar simple moving averages.' },
          { q: 'Is this market data investment advice?', a: 'No. The Markets studio is an educational quote and chart viewer built from the exchange\u2019s public candle feed, this site\u2019s own published candles, TradingView\u2019s open-source chart engine and Yahoo Finance snapshot quotes. It does not rank, recommend or forecast securities — verify prices with your broker or the exchange before acting.' }
        ]
      },
      'stock-fundamentals': {
        title: 'Stock quote rules, in plain terms', prefix: 'mksf',
        cats: [{ id: 'c1', label: 'Symbol coverage' }, { id: 'c2', label: 'Fundamentals' }, { id: 'c3', label: 'Price ranges' }, { id: 'c4', label: 'Data delay' }],
        catOf: ['c1', 'c2', 'c3', 'c4', 'c3'],
        items: [
          { q: 'Which NSE symbols can I look up?', a: 'Enter any NSE symbol such as RELIANCE, TCS or INFY — .NS is appended automatically — and the quote is read from the published snapshot. The snapshot covers 40+ liquid NSE symbols; a symbol outside that list shows an honest "no quote in the current snapshot" message instead of an estimate.' },
          { q: 'Why are P/E, ROE and annual-report fundamentals not shown?', a: 'Those ratios need a company filings or fundamentals feed, which this site does not subscribe to. Rather than show estimated ratios as if they were reported, the panel shows only the quote data it actually has: price, day range, previous close, 52-week range and the one-month trend.' },
          { q: 'How are the day range and 52-week range calculated?', a: 'Both ranges come from the same Yahoo Finance quote snapshot as the price. The bar below the facts shows where the current price sits between the 52-week low and high on a 0–100 scale.' },
          { q: 'Are the stock prices real-time?', a: 'No. Quotes come from the scheduled snapshot refreshed about every 30 minutes, and Yahoo Finance may itself be delayed or exchange-dependent. Use them for context and confirm live prices with your broker or the exchange.' },
          { q: 'Where does the one-month price chart come from?', a: 'The chart plots the recent price series included in the same snapshot as the quote. It is drawn in your browser with the site\u2019s charting library and is separate from the fundamentals the page does not have.' }
        ]
      },
      'gold-silver': {
        title: 'Bullion data rules, in plain terms', prefix: 'mkgd',
        cats: [{ id: 'c1', label: 'Calculation' }, { id: 'c2', label: 'Retail rates' }, { id: 'c3', label: 'Exchange rate' }],
        catOf: ['c1', 'c2', 'c1', 'c3', 'c2'],
        items: [
          { q: 'How are the gold and silver prices on this page calculated?', a: 'The page takes live COMEX gold (GC=F) and silver (SI=F) futures prices in US dollars and converts them to rupees at the live USD/INR rate. One troy ounce equals 31.1034768 grams; gold is shown per 10 g (24K) with a 22K equivalent at 22/24, and silver per kg and per gram.' },
          { q: 'Why do these prices differ from my jeweller or city rate?', a: 'These are international futures converted at the live exchange rate and exclude customs duty, GST, refinery premium and dealer spread, so Indian retail city rates are higher. They are a global benchmark, not a local jewellery quote.' },
          { q: 'What does the XAU proxy badge mean?', a: 'COMEX gold futures (GC=F) track the international gold benchmark closely, so the card labels the converted figure as an XAU proxy rather than an official LBMA or MCX spot price.' },
          { q: 'Where does the USD/INR rate come from?', a: 'The USD/INR card uses the Yahoo Finance INR=X quote from the same scheduled snapshot, refreshed about every 30 minutes. The timestamp at the bottom of the page shows when the snapshot was last updated.' },
          { q: 'Are city-wise 24K and 22K retail tables available here?', a: 'Not yet. City retail tables need a licensed bullion feed (such as GOLDAPI_KEY or METALS_DEV_KEY), which is not configured, so the page shows only the international-futures conversion and says so.' }
        ]
      },
      'ipos-etfs': {
        title: 'IPO & ETF rules, in plain terms', prefix: 'mkie',
        cats: [{ id: 'c1', label: 'ETF coverage' }, { id: 'c2', label: 'IPOs & GMP' }, { id: 'c3', label: 'Pricing' }, { id: 'c4', label: 'Disclaimer' }],
        catOf: ['c1', 'c2', 'c3', 'c3', 'c4'],
        items: [
          { q: 'Which ETFs does this page track?', a: 'Six NSE-listed ETFs: Nippon India Nifty 50 ETF (NIFTYBEES), Nippon India Gold BeES (GOLDBEES), Nippon India Bank BeES (BANKBEES), Nippon India Nifty Next 50 ETF (JUNIORBEES), Nippon India Nifty IT ETF (ITBEES) and Motilal Oswal Nasdaq 100 ETF (MON100). The table shows each fund\u2019s tracked exposure beside its exchange symbol.' },
          { q: 'Why are no IPO rows or grey-market premium (GMP) figures shown?', a: 'No exchange IPO or GMP feed is configured (NSE/BSE IPO APIs need a licensed data source). To avoid publishing unverified grey-market numbers, the IPO card shows an honest notice instead of guessed issues or premiums.' },
          { q: 'Are the ETF prices shown NAV or market price?', a: 'They are the ETF\u2019s exchange-traded price and day change from the Yahoo Finance snapshot, not the fund house\u2019s official end-of-day NAV. ETFs can trade slightly above or below NAV depending on liquidity and demand.' },
          { q: 'How fresh are the ETF prices?', a: 'Prices come from the same scheduled snapshot that refreshes about every 30 minutes; the timestamp on the table shows the snapshot time. ETF prices are indicative and may be delayed.' },
          { q: 'Is this a list of recommended ETFs or IPOs?', a: 'No. The list is a fixed set of large, well-known ETFs shown for tracking context, and the IPO section deliberately stays empty without a verified feed. This is educational information, not investment advice.' }
        ]
      }
    };
    function renderMkFaq(sub) {
      var host = document.getElementById('mkFaq'), set = MK_FQ_SETS[sub] || MK_FQ_SETS['live-indices'];
      var title = document.getElementById('mkFaqTitle');
      if (title) title.textContent = set.title;
      if (host && root.SHFaqGlass) root.SHFaqGlass.mount(host, { prefix: set.prefix, items: set.items, cats: set.cats, catOf: set.catOf, aria: 'Markets FAQ categories', search: 'Search market questions' });
    }
    function renderSub(sub) {
      active = sub; stopFan();
      document.documentElement.classList.remove('mk-noscroll');
      el.classList.remove('mk-ison');
      var titles = { 'live-indices': 'Live Indices', 'stock-fundamentals': 'Stock Fundamentals', 'gold-silver': 'Gold & Silver', 'ipos-etfs': 'IPOs & ETFs' };
      $('#mkTitle').textContent = titles[sub];
      if (sub === 'live-indices') loadLive();
      else if (sub === 'stock-fundamentals') { $('#mkBody').innerHTML = ''; loadStock('RELIANCE'); }
      else if (sub === 'gold-silver') loadGold();
      else loadIpos();
      renderMkFaq(sub);
      $('#mkBody').scrollIntoView({ block: 'nearest' });
    }

    // A pane search box holds the current index name, so a click selects it and typing replaces it
    // (otherwise "Reliance" would arrive as "RelianceDAX").
    el.addEventListener('focusin', function (e) {
      var t = e.target;
      if (!(t.getAttribute && t.getAttribute('data-pq') != null)) return;
      if (t.select) t.select();
      grid.panes.forEach(function (o) { if (String(o.i) !== t.getAttribute('data-pq')) paneSearchClose(o); });
    });
    el.addEventListener('focusout', function (e) {
      var t = e.target;
      if (!(t.getAttribute && t.getAttribute('data-pq') != null)) return;
      var p = grid.panes[Number(t.getAttribute('data-pq'))];
      setTimeout(function () { if (p && document.activeElement !== t) { paneSearchClose(p); t.value = mkName(grid.syms[p.i]); } }, 160);
    });
    el.addEventListener('click', function (e) {
      if (e.target.id === 'mkRefresh' || e.target.id === 'mkRetry') { refreshSnap(); return; }
      if (e.target.id === 'mkStockGo') { loadStock($('#mkStockInput').value); return; }
      var qs = e.target.closest && e.target.closest('[data-mkstock]'); if (qs) { loadStock(qs.getAttribute('data-mkstock')); return; }
      var pick = e.target.closest && e.target.closest('[data-pick]');
      if (pick) { selectSym(pick.getAttribute('data-pick')); return; }
      var opt = e.target.closest && e.target.closest('.mk-opt[data-opt]');
      if (opt) { mkPick(opt.getAttribute('data-opt')); return; }
      if (e.target.closest && e.target.closest('#mkSClear')) { var sq = $('#mkQuery'); if (sq) { sq.value = ''; sq.focus(); mkOpen(''); } return; }
      if (!(e.target.closest && e.target.closest('#mkFocusWrap'))) mkClose();
      if (!(e.target.closest && e.target.closest('#mkInd,#mkIndBtn'))) openInd(false);
      // ---- per-pane controls: each of the four charts has its own rail, studies and search ----
      var po = e.target.closest && e.target.closest('[data-popt]');
      if (po) { panePick(grid.panes[Number(po.getAttribute('data-pane'))], po.getAttribute('data-popt')); return; }
      var pib = e.target.closest && e.target.closest('[data-pindbtn]');
      if (pib) {
        var pbn = grid.panes[Number(pib.getAttribute('data-pindbtn'))];
        if (pbn) {
          grid.panes.forEach(function (o) { if (o !== pbn) paneIndOpen(o, false); });
          paneIndOpen(pbn);
        }
        return;
      }
      if (!(e.target.closest && e.target.closest('[data-pind]'))) grid.panes.forEach(function (o) { paneIndOpen(o, false); });
      var ptb = e.target.closest && e.target.closest('[data-ptool]');
      if (ptb) {
        var pp = grid.panes[Number(ptb.getAttribute('data-pane'))];
        if (pp) {
          var want = ptb.getAttribute('data-ptool');
          pp.tool = pp.tool === want ? '' : want;
          tool = '';
          if (pp.drawer) activeDrawer = pp.drawer;
          drawPaneBar(pp); applyScroll(); drawToolbar();
        }
        return;
      }
      var pact = e.target.closest && e.target.closest('[data-pact]');
      if (pact) {
        var pa = grid.panes[Number(pact.getAttribute('data-pane'))];
        if (pa && pa.drawer) { if (pact.getAttribute('data-pact') === 'undo') pa.drawer.undo(); else pa.drawer.clearAll(); }
        return;
      }
      var pclose = e.target.closest && e.target.closest('.mk-psrch');
      if (!pclose) grid.panes.forEach(function (o) { paneSearchClose(o); });
      var tb = e.target.closest && e.target.closest('[data-tool]');
      if (tb) { tool = tb.getAttribute('data-tool') || ''; applyTool(); return; }
      // icon buttons: the click lands on the <svg>, so resolve the button first
      var ib = e.target.closest && e.target.closest('#mkUndo,#mkClear,#mkDel,#mkFull,#mkIndBtn'), ibId = ib ? ib.id : e.target.id;
      if (ibId === 'mkIndBtn') { openInd(); return; }
      if (ibId === 'mkUndo') { if (activeDrawer) activeDrawer.undo(); return; }
      if (ibId === 'mkDel') { deleteSelected(); return; }
      if (ibId === 'mkClear') { if (activeDrawer) activeDrawer.clearAll(); return; }
      if (ibId === 'mkFull') { toggleFull(); return; }
      var lb = e.target.closest && e.target.closest('[data-lay]');
      if (lb) {
        var lp = lb.getAttribute('data-lay');
        grid.pref = lp === '4' ? '4' : '1'; saveGridCfg(); syncLay();
        if (isFull()) gridShow(grid.pref === '4');
        return;
      }
      var tfb = e.target.closest && e.target.closest('[data-tf]');
      if (tfb) { changeTf(Number(tfb.getAttribute('data-tf')) || 0); }
    });
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (t.getAttribute && t.getAttribute('data-ptf') != null) {
        var pt = grid.panes[Number(t.getAttribute('data-ptf'))];
        if (pt) { pt.tf = Number(t.value); paneData(pt); }
        return;
      }
      if (t.getAttribute && t.getAttribute('data-pon')) {
        var pn = grid.panes[Number(t.getAttribute('data-pane'))], pk = t.getAttribute('data-pon');
        if (pn) {
          var pi2 = paneInd(pn);
          if (pk === 'sma') pi2.smaOn = !!t.checked; else pi2.on[pk] = !!t.checked;
          paneStudies(pn);
        }
        return;
      }
      if (t.getAttribute && t.getAttribute('data-pnum')) {
        var pq = grid.panes[Number(t.getAttribute('data-pane'))];
        if (!pq) return;
        var pkn = t.getAttribute('data-pnum').split(':'), pkey = pkn[0], pidx = Number(pkn[1]), pind2 = paneInd(pq);
        var pv = Number(t.value), plo = Number(t.min), phi = Number(t.max), parr = pkey === 'sma' ? pind2.sma : pind2.n[pkey];
        if (!isFinite(pv)) pv = parr[pidx];
        pv = Math.max(plo, Math.min(phi, pv)); t.value = pv; parr[pidx] = pv;
        paneStudies(pq);
        return;
      }
      if (t.id === 'mkSma') { smaOn = !!t.checked; var pc = $('#mkIn-sma'); if (pc) pc.checked = smaOn; saveInd(); applyStudies(); return; }
      if (t.id === 'mkOb') { obOn = !!t.checked; drawChart(true); return; }
      if (t.getAttribute && t.getAttribute('data-on')) {
        var k = t.getAttribute('data-on');
        if (k === 'sma') { smaOn = !!t.checked; var top = $('#mkSma'); if (top) top.checked = smaOn; }
        else ST.on[k] = !!t.checked;
        saveInd(); applyStudies(); return;
      }
      if (t.getAttribute && t.getAttribute('data-num')) {
        var kn = t.getAttribute('data-num').split(':'), key = kn[0], i = Number(kn[1]);
        var v = Number(t.value), lo = Number(t.min), hi = Number(t.max);
        if (!isFinite(v)) v = ST[key][i];
        v = Math.max(lo, Math.min(hi, v)); t.value = v; ST[key][i] = v;
        saveInd(); applyStudies(); return;
      }
    });
    el.addEventListener('input', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('data-pq') != null) {
        var ps = grid.panes[Number(e.target.getAttribute('data-pq'))];
        if (ps) paneSearch(ps, e.target.value);
        return;
      }
      if (e.target.id !== 'mkQuery') return;
      var cl = $('#mkSClear'); if (cl) cl.hidden = !e.target.value;
      mkOpen(e.target.value);
    });
    el.addEventListener('keydown', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('data-pq') != null) {
        var pk = grid.panes[Number(e.target.getAttribute('data-pq'))];
        var plist = el.querySelector('#mkPList' + (pk ? pk.i : -1));
        var popen = plist && !plist.hidden;
        if (e.key === 'ArrowDown') { e.preventDefault(); if (popen) paneSearchStep(pk, 1); else paneSearch(pk, e.target.value); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); if (popen) paneSearchStep(pk, -1); return; }
        if (e.key === 'Enter') { e.preventDefault(); if (popen && pk && pk.hits && pk.hits[pk.hi || 0]) panePick(pk, pk.hits[pk.hi || 0].sym); return; }
        if (e.key === 'Escape') { if (popen) { e.preventDefault(); e.stopPropagation(); paneSearchClose(pk); } return; }
        if (e.key === 'Tab') { if (pk) paneSearchClose(pk); }
      }
      if (e.target.id === 'mkQuery') {
        var open = $('#mkList') && !$('#mkList').hidden;
        if (e.key === 'ArrowDown') { e.preventDefault(); if (open) mkStep(1); else mkOpen(e.target.value); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); if (open) mkStep(-1); return; }
        if (e.key === 'Enter' && open && mkShown[mkHi]) { e.preventDefault(); mkPick(mkShown[mkHi].sym); return; }
        if (e.key === 'Escape' && open) { e.preventDefault(); mkClose(); return; }
        if (e.key === 'Tab') mkClose();
      }
      var ip = $('#mkInd');
      if (e.key === 'Escape' && ip && !ip.hidden) { e.stopPropagation(); openInd(false); var ib2 = $('#mkIndBtn'); if (ib2) ib2.focus(); return; }
      if (e.key === 'Escape' && tool && !isFull()) { tool = ''; applyTool(); return; }
      if (e.key === 'Enter' && e.target.id === 'mkStockInput') { e.preventDefault(); loadStock(e.target.value); }
    });
    // Esc leaves full screen from anywhere on the page, not just while a control has focus
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isFull()) { toggleFull(); return; }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      if (deleteSelected()) e.preventDefault();
    });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'markets') renderSub(e.detail.sub || 'live-indices'); });
    // The chart is built once with the ink of the theme it was born in, so a live theme switch rebuilds it.
    var themeDark = isDark();
    new MutationObserver(function () {
      if (isDark() === themeDark) return;
      themeDark = isDark();
      if (chartApi) { chartApi.remove(); chartApi = null; resetMainDrawer(); }
      if (rsiApi) { try { rsiApi.remove(); } catch (e) {} rsiApi = null; rsiS = null; rsiLines = []; }
      var wasGrid = grid.on;
      if (wasGrid) gridDispose();
      if (el.querySelector('#mkChart')) drawChart();
      if (wasGrid) gridShow(true);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    function show(sub) { renderSub(sub || 'live-indices'); }
    root.SHDashboards.markets.show = show;
  }
  root.SHDashboards.markets = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
