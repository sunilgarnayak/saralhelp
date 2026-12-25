/* Markets studio — candlestick charts on our own candle files (TradingView Lightweight Charts
   engine, Apache-2.0) + Yahoo snapshot quotes. Candles: agent/finance/chart-series.mjs -> R2.
   Source: wp/dash-markets.js. R2: media/site/dash-markets.vN.js. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var LIVE = 'https://saralhelp.com/media/site/data/finance-live.json';
  var HEAVY = ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'ICICIBANK.NS', 'INFY.NS', 'ITC.NS', 'SBIN.NS'];
  var ETFS = [['NIFTYBEES.NS', 'Nippon India Nifty 50 ETF', 'NIFTY 50'], ['GOLDBEES.NS', 'Nippon India Gold BeES', 'Domestic gold price'], ['BANKBEES.NS', 'Nippon India Bank BeES', 'NIFTY Bank'], ['JUNIORBEES.NS', 'Nippon India Nifty Next 50 ETF', 'NIFTY Next 50'], ['ITBEES.NS', 'Nippon India Nifty IT ETF', 'NIFTY IT'], ['MON100.NS', 'Motilal Oswal Nasdaq 100 ETF', 'Nasdaq 100']];

  function mount(el, ctx) {
    var C = root.SHCore; var esc = C.esc;
    var cache = null; var charts = {}; var active = 'live-indices';
    var names = { 'live-indices': 'Live Indices', 'stock-fundamentals': 'Stock Fundamentals', 'gold-silver': 'Gold & Silver', 'ipos-etfs': 'IPOs & ETFs' };

    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Markets</p><h2 class="ab-title" id="mkTitle" style="font-family:var(--ab-serif)">Live Indices</h2><p class="ab-sub" id="mkSub">Candlesticks from 1 minute to monthly for 42 indices in every region — NIFTY 50, Sensex, S&amp;P 500, Nikkei, DAX and the rest — with a world heat map, gainers, losers and today’s NIFTY heavyweights underneath.</p></div><span class="ab-badge ab-badge-amber">Live candles · own feed</span></div>' +
      '<div id="mkBody"></div>' +
      '<section class="ab-section" aria-labelledby="mkFaqTitle"><h3 class="ab-card-title" id="mkFaqTitle" style="text-align:center">Market data rules, in plain terms</h3><div id="mkFaq" class="fqg-host"></div></section>';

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
      var grad = cv.getContext('2d').createLinearGradient(0, 0, 0, 110); grad.addColorStop(0, up ? 'rgba(21,128,61,.20)' : 'rgba(185,28,28,.20)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      charts[canvasId] = new root.Chart(cv, { type: 'line', data: { labels: data.map(function (_, i) { return i; }), datasets: [{ data: data, borderColor: col, backgroundColor: grad, borderWidth: 2, pointRadius: 0, fill: true, tension: .3 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } }, animation: { duration: C.reduce.matches ? 0 : 450 } } });
    }
    /* ---- Charts: TradingView's Lightweight Charts engine + our own candles -------------------
   free, unlimited by construction: the engine is Apache-2.0 (no embed licence, no symbol
       lock, no per-view quota) and the candles are ours - agent/finance/chart-series.mjs publishes
       42 indices from every region x 7 intervals to R2 (1m/5m every 5 min, the rest every 30). */
    var LC_URL = 'https://saralhelp.com/media/site/lightweight-charts.v4.2.3.js';
    var CHART_BASE = 'https://saralhelp.com/media/site/data/chart/';
    /* TradingView-style intervals. Yahoo has no 10-minute interval, so 10m pairs two of our 5m bars. */
    var TFS = [['1m', '1d-1m'], ['5m', '5d-5m'], ['10m', '5d-5m'], ['15m', '5d-15m'], ['1h', '1mo-60m'], ['1D', '1y-1d'], ['1W', '5y-1wk'], ['1M', 'max-1mo']];
    var COL = { up: '#0F6B4A', down: '#D61F26', s20: '#B7791F', s50: '#5B6472' };
    var AGG = { 2: 2 }; // 10m = two 5m bars
    var MOVERS = 'https://saralhelp.com/media/site/data/chart/movers.json';
    var lcPromise = null, chartApi = null, mainSeries = null, volSeries = null, line20 = null, line50 = null;
    var datasets = {}, curSym = '^NSEI', tf = 1, curBars = [], snap = null, smaOn = true, obOn = false, obPrim = null, meta = null;
    function intraday(n) { return n <= 4; }

    function css() {
      if (document.getElementById('mk-mk-css')) return;
      var s = document.createElement('style'); s.id = 'mk-mk-css';
      s.textContent = '.mk-strip{padding:14px 16px;margin:0 0 12px}' +
        '.mk-strip-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}' +
        '.mk-hat{display:block;font-size:10.5px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--ab-muted)}' +
        '.mk-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#373B42;margin-right:6px;vertical-align:middle}' +
        '.mk-dot[data-state="live"]{background:#0F6B4A;box-shadow:0 0 0 2px rgba(15,107,74,.22)}' +
        '.mk-sel{font:inherit;font-size:14px;font-weight:600;color:var(--ab-text);background:var(--ab-card);border:1px solid var(--ab-border-strong);border-radius:10px;padding:8px 11px;min-height:40px;min-width:190px;max-width:100%}' +
        '.mk-px{font-size:26px;font-weight:700;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums;color:#0F1115}' +
        'html[data-theme="dark"] .mk-px{color:inherit}' +
        '.mk-chg{font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums}' +
        '.mk-tfset{display:flex;gap:3px;margin-left:auto;flex-wrap:wrap}' +
        '.mk-tf{font:inherit;font-size:11.5px;font-weight:600;letter-spacing:.05em;padding:6px 11px;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--ab-muted);cursor:pointer;min-height:32px}' +
        '.mk-tf:hover{border-color:var(--ab-border-strong);color:var(--ab-text)}' +
        '.mk-tf[aria-pressed="true"]{background:var(--ab-text);color:var(--ab-card);border-color:var(--ab-text)}' +
        '.mk-meta{font-size:11px;color:#373B42;margin-top:3px}' +
        'html[data-theme="dark"] .mk-meta{color:var(--ab-muted)}' +
        '.mk-chartwrap{position:relative;margin-top:12px;border:1px solid var(--ab-border);border-radius:14px;background:var(--ab-card);overflow:hidden}' +
        '.mk-chart{height:520px;width:100%}' +
        '.mk-chart[aria-busy="true"]{opacity:.55}' +
        '.mk-legend{position:absolute;left:12px;top:10px;z-index:3;pointer-events:none;font-size:11.5px;line-height:1.5;color:var(--ab-text);background:var(--ab-card);border:1px solid var(--ab-border);border-radius:8px;padding:4px 8px;max-width:calc(100% - 130px);opacity:.96}' +
        '.mk-lgbar{margin-left:6px;color:var(--ab-muted);font-variant-numeric:tabular-nums}' +
        '.mk-lgt{margin-left:6px;color:var(--ab-muted)}' +
        '.mk-ma{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;letter-spacing:.05em;color:var(--ab-muted);border:1px solid var(--ab-border-strong);border-radius:999px;padding:6px 11px;min-height:32px;cursor:pointer}' +
        '.mk-ma input{margin:0;accent-color:#B7791F}' +
        '.mk-fail{padding:48px 20px;text-align:center;color:var(--ab-muted);font-size:13.5px;margin:0}' +
        '.mk-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin-top:12px;border-top:1px solid var(--ab-border)}' +
        '.mk-mcell{padding:11px 12px;border-right:1px solid var(--ab-border);border-bottom:1px solid var(--ab-border)}' +
        '.mk-mcell:nth-child(4n){border-right:0}' +
        '.mk-mlab{font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--ab-muted)}' +
        '.mk-mval{font-size:15px;font-weight:700;margin-top:3px;font-variant-numeric:tabular-nums}' +
        '.mk-track{position:relative;height:6px;border-radius:999px;background:rgba(120,135,160,.22);margin-top:8px}' +
        '.mk-fill{position:absolute;inset:0 auto 0 0;border-radius:999px;background:#B7791F}' +
        '.mk-mark{position:absolute;top:-3px;width:2px;height:12px;background:#0F1115;border-radius:2px}' +
        'html[data-theme="dark"] .mk-mark{background:#E2E8F0}' +
        '.mk-heatrow{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px;align-items:start}' +
        '.mk-heat{grid-column:1/-1;padding:14px}' +
        '.mk-hgrp{margin-top:11px}' +
        '.mk-hgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:5px;margin-top:5px}' +
        '.mk-htile{display:flex;flex-direction:column;gap:1px;text-align:left;font:inherit;border:1px solid var(--ab-border);border-radius:8px;padding:6px 7px;min-height:56px;cursor:pointer;color:var(--ab-text)}' +
        '.mk-htile:hover,.mk-htile:focus-visible{border-color:var(--ab-text);outline:none}' +
        '.mk-hname{font-size:10.5px;font-weight:600;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '.mk-hpct{font-size:12px;font-weight:700;font-variant-numeric:tabular-nums}' +
        '.mk-hpx{font-size:10px;color:var(--ab-muted);font-variant-numeric:tabular-nums}' +
        '.mk-mv{padding:14px}' +
        '.mk-mvrow{display:flex;justify-content:space-between;gap:8px;width:100%;font:inherit;font-size:13px;text-align:left;background:none;border:0;border-bottom:1px solid var(--ab-border);padding:7px 0;cursor:pointer;color:var(--ab-text);min-height:34px}' +
        '.mk-mvrow:hover .mk-mvname{text-decoration:underline}' +
        '.mk-mvname{font-weight:600;font-size:12.5px}' +
        '.mk-mvval{font-variant-numeric:tabular-nums;white-space:nowrap}' +
        '.mk-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}' +
        '.mk-pill{font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;border:1px solid var(--ab-border-strong);font-variant-numeric:tabular-nums}' +
        '@media(max-width:900px){.mk-tfset{margin-left:0;width:100%;justify-content:flex-start;border-top:1px solid var(--ab-border);padding-top:9px}.mk-heatrow{grid-template-columns:1fr}.mk-chart{height:400px}.mk-metrics{grid-template-columns:repeat(2,1fr)}.mk-mcell:nth-child(2n){border-right:0}.mk-mcell:nth-child(4n){border-right:1px solid var(--ab-border)}}' +
        '@media(max-width:560px){.mk-chart{height:380px}.mk-px{font-size:22px}.mk-legend{font-size:10px;max-width:calc(100% - 76px)}.mk-lgt,.mk-o,.mk-h,.mk-l{display:none}}';
      document.head.appendChild(s);
    }

    function isDark() {
      var m = getComputedStyle(el).getPropertyValue('--ab-canvas').trim().match(/(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
      return !!(m && (Number(m[1]) + Number(m[2]) + Number(m[3])) < 300);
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
    function symCur(c) { return c === 'INR' ? '\u20b9' : c === 'USD' ? '$' : ''; }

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
    function loadDataset() {
      var file = TFS[tf][1];
      if (datasets[file]) return Promise.resolve(datasets[file]);
      return fetch(CHART_BASE + file + '.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { if (!j || !j.series) throw new Error('empty series'); datasets[file] = j; return j; });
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
    function sma(bars, n) {
      var out = [], sum = 0;
      for (var k = 0; k < bars.length; k++) {
        sum += bars[k][4];
        if (k >= n) sum -= bars[k - n][4];
        if (k >= n - 1) out.push({ time: bars[k][0], value: sum / n });
      }
      return out;
    }

    function onCross(b) {
      var lg = document.getElementById('mkLegend'); if (!lg) return;
      var last = curBars.length ? curBars[curBars.length - 1] : null;
      var d = b && b.seriesData && mainSeries ? b.seriesData.get(mainSeries) : null;
      var v = d || (last ? { open: last[1], high: last[2], low: last[3], close: last[4] } : null);
      if (!v) { lg.textContent = ''; return; }
      lg.innerHTML = '<b>' + esc((meta && meta.name) || curSym) + '</b><span class="mk-lgbar"><span class="mk-o">O ' + fmt(v.open) + '</span> <span class="mk-h">H ' + fmt(v.high) + '</span> <span class="mk-l">L ' + fmt(v.low) + '</span> <b class="' + (v.close >= v.open ? 'ab-pos' : 'ab-neg') + '">' + fmt(v.close) + '</b></span>' +
        (b && b.time ? '<span class="mk-lgt">' + esc(istTime(b.time)) + '</span>' : '');
    }

    function fillPicker(ds) {
      var wrap = $('#mkFocusWrap'); if (!wrap || wrap.getAttribute('data-filled')) return;
      var regions = {}, order = [];
      Object.keys(ds.series).forEach(function (k) {
        var r = ds.series[k].region || 'Other';
        if (!regions[r]) { regions[r] = []; order.push(r); }
        regions[r].push([k, ds.series[k].name || k]);
      });
      var html = '';
      order.forEach(function (r) {
        html += '<optgroup label="' + esc(r) + '">' + regions[r].sort(function (a, b) { return a[1].localeCompare(b[1]); }).map(function (x) {
          return '<option value="' + esc(x[0]) + '"' + (x[0] === curSym ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
        }).join('') + '</optgroup>';
      });
      wrap.innerHTML = '<label class="mk-hat" for="mkFocus">Index \u00b7 ' + Object.keys(ds.series).length + ' markets</label><select class="mk-sel" id="mkFocus">' + html + '</select>';
      wrap.setAttribute('data-filled', '1');
    }

    function drawChart(keep) {
      var host = $('#mkChart'); if (!host) return;
      host.setAttribute('aria-busy', 'true');
      loadLC().then(loadDataset).then(function (ds) {
        fillPicker(ds);
        host.removeAttribute('aria-busy');
        var sd = ds.series[curSym];
        if (!sd || !sd.bars || !sd.bars.length) {
          if (chartApi) { chartApi.remove(); chartApi = null; }
          host.innerHTML = '<p class="mk-fail">No candles were published for ' + esc(curSym) + ' in the ' + TFS[tf][0] + ' window. Pick another index.</p>';
          return;
        }
        if (chartApi && !host.querySelector('canvas')) { chartApi.remove(); chartApi = null; }
        if (!chartApi) {
          host.innerHTML = '';
          var dark = isDark(), grid = dark ? 'rgba(255,255,255,.07)' : 'rgba(120,135,160,.15)', axis = dark ? 'rgba(255,255,255,.14)' : 'rgba(120,135,160,.3)';
          chartApi = root.LightweightCharts.createChart(host, {
            autoSize: true,
            layout: { background: { type: 'solid', color: 'transparent' }, textColor: dark ? '#AEB6C2' : '#5B6472', fontFamily: '"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace', fontSize: 11 },
            grid: { vertLines: { color: grid }, horzLines: { color: grid } },
            rightPriceScale: { borderColor: axis, scaleMargins: { top: 0.08, bottom: 0.26 } },
            timeScale: { borderColor: axis, timeVisible: true, secondsVisible: false, rightOffset: 3, tickMarkFormatter: tickLabel },
            crosshair: { mode: root.LightweightCharts.CrosshairMode.Normal, vertLine: { color: 'rgba(183,121,31,.55)', width: 1, style: 2, labelBackgroundColor: '#B7791F' }, horzLine: { color: 'rgba(183,121,31,.55)', width: 1, style: 2, labelBackgroundColor: '#B7791F' } },
            localization: { locale: 'en-IN', timeFormatter: istTime },
            handleScroll: { pressedMouseMove: true, mouseWheel: true, horzTouchDrag: true, vertTouchDrag: false }
          });
          mainSeries = chartApi.addCandlestickSeries({ upColor: COL.up, downColor: COL.down, borderVisible: false, wickUpColor: COL.up, wickDownColor: COL.down, priceLineColor: '#B7791F', priceLineStyle: 2 });
          volSeries = chartApi.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
          chartApi.priceScale('vol').applyOptions({ scaleMargins: { top: 0.80, bottom: 0 } });
          line20 = chartApi.addLineSeries({ color: COL.s20, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          line50 = chartApi.addLineSeries({ color: COL.s50, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
          chartApi.subscribeCrosshairMove(onCross);
        }
        meta = sd;
        curBars = AGG[tf] ? aggregate(sd.bars, AGG[tf]) : sd.bars;
        chartApi.applyOptions({ timeScale: { timeVisible: intraday(tf) } });
        var hasVol = curBars.some(function (b) { return b[5] > 0; });
        mainSeries.setData(curBars.map(function (b) { return { time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] }; }));
        volSeries.setData(hasVol ? curBars.map(function (b) { return { time: b[0], value: b[5] || 0, color: b[4] >= b[1] ? 'rgba(15,107,74,.32)' : 'rgba(214,31,38,.28)' }; }) : []);
        chartApi.priceScale('vol').applyOptions({ scaleMargins: { top: hasVol ? 0.80 : 1, bottom: 0 } });
        chartApi.priceScale('right').applyOptions({ scaleMargins: { top: 0.08, bottom: hasVol ? 0.26 : 0.08 } });
        line20.setData(smaOn ? sma(curBars, 20) : []);
        line50.setData(smaOn ? sma(curBars, 50) : []);
        drawOB();
        if (!keep) chartApi.timeScale().fitContent();
        onCross(null);
        renderStrip();
        metrics();
      }).catch(function (e) {
        console.error('markets chart', e);
        host.removeAttribute('aria-busy');
        host.innerHTML = '<p class="mk-fail">The chart could not be loaded (' + esc(e.message || 'network') + '). The quote cards below are independent of it.</p>';
      });
    }

    function renderStrip() {
      var host = $('#mkStrip'); if (!host) return;
      if (host.getAttribute('data-sym') !== curSym || !$('#mkPrice')) {
        host.innerHTML = '<div class="ab-card mk-strip"><div class="mk-strip-row">' +
          '<div id="mkFocusWrap"><label class="mk-hat" for="mkFocus">Index</label><select class="mk-sel" id="mkFocus"><option value="' + esc(curSym) + '">Loading indices\u2026</option></select></div>' +
          '<div id="mkPrice"><span class="mk-meta">Loading candles\u2026</span></div>' +
          '<div class="mk-tfset" role="group" aria-label="Chart timeframe">' + TFS.map(function (t, n) {
            return '<button class="mk-tf" type="button" data-tf="' + n + '" aria-pressed="' + (n === tf ? 'true' : 'false') + '">' + t[0] + '</button>';
          }).join('') + '<label class="mk-ma"><input type="checkbox" id="mkSma"' + (smaOn ? ' checked' : '') + '> MA</label>' +
            '<label class="mk-ma"><input type="checkbox" id="mkOb"' + (obOn ? ' checked' : '') + '> OB</label></div></div></div>';
        host.setAttribute('data-sym', curSym);
      }
      stripPrices();
    }

    function stripPrices() {
      var host = $('#mkPrice'); if (!host) return;
      var q = snap && snap[curSym], last = curBars.length ? curBars[curBars.length - 1] : null;
      if (!last && !q) return;
      var px = q ? q.price : last[4];
      var base = q ? q.previous_close : last[1];
      var chg = px - base, pct = base ? (chg / base) * 100 : 0;
      var cur = (q && q.currency) || (meta && meta.currency) || '';
      var ex = (q && q.exchange) || (meta && meta.exchange) || '';
      var fresh = last && (Date.now() - last[0] * 1000) < 45 * 60000;
      var dotTip = fresh ? 'Newest candle is under 45 minutes old' : 'The newest published candle is older than 45 minutes';
      host.innerHTML = '<span class="mk-hat" title="' + dotTip + '"><span class="mk-dot" data-state="' + (fresh ? 'live' : 'idle') + '" role="img" aria-label="' + dotTip + '"></span>' + esc(ex) + ' \u00b7 ' + TFS[tf][0] + '</span>' +
        '<div class="mk-px">' + symCur(cur) + fmt(px) + '</div>' +
        '<div class="mk-chg ' + pctCls(chg) + '">' + arrow(chg) + ' ' + fmt(Math.abs(chg)) + ' (' + fmt(Math.abs(pct)) + '%) <span class="mk-meta" style="font-weight:500">vs ' + (q ? 'previous close' : 'open of this window') + '</span></div>' +
        '<div class="mk-meta">' + (q ? 'Prev close ' + fmt(q.previous_close) + ' \u00b7 snapshot ' + esc(ago(new Date(snap.__asOf).toISOString()))
          : 'Newest candle ' + esc(istTime(last[0])) + ' IST') + '</div>';
    }

    function rangeBar(lo, hi, at, lab) {
      if (!(hi > lo) || !isFinite(at)) return '<div class="mk-mlab">' + esc(lab) + '</div><div class="mk-mval">\u2014</div>';
      var pc = Math.max(0, Math.min(100, ((at - lo) / (hi - lo)) * 100));
      return '<div class="mk-mlab">' + esc(lab) + '</div><div class="mk-mval">' + fmt(at) + '</div>' +
        '<div class="mk-track" aria-hidden="true"><div class="mk-fill" style="width:' + pc.toFixed(1) + '%"></div><div class="mk-mark" style="left:calc(' + pc.toFixed(1) + '% - 1px)"></div></div>' +
        '<div class="mk-meta">Low ' + fmt(lo) + ' \u00b7 High ' + fmt(hi) + '</div>';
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
      host.innerHTML = '<div class="ab-card" style="margin-top:12px;padding-bottom:6px">' +
        '<div class="ab-between" style="padding:0 0 8px"><h3 class="ab-card-title" style="margin:0">Position, volume and trend</h3><span class="ab-small ab-muted">' + b.length + ' bars \u00b7 ' + esc(TFS[tf][0]) + '</span></div>' +
        '<div class="mk-metrics">' +
          '<div class="mk-mcell">' + rangeBar(wLo, wHi, last[4], 'Range \u00b7 ' + TFS[tf][0] + ' window') + '</div>' +
          (q && q.week52_low && q.week52_high
            ? '<div class="mk-mcell">' + rangeBar(q.week52_low, q.week52_high, q.price, '52-week range') + '</div>'
            : '<div class="mk-mcell"><div class="mk-mlab">52-week range</div><div class="mk-mval">\u2014</div><div class="mk-meta">Published for the indices in our quote snapshot; every other symbol still charts above.</div></div>') +
          '<div class="mk-mcell"><div class="mk-mlab">Volume \u00b7 last bar</div><div class="mk-mval">' + (v ? fmt(v, 0) : '\u2014') + '</div><div class="mk-meta">' + (v && avg ? '20-bar average ' + fmt(avg, 0) : 'Not reported for this index') + '</div></div>' +
          '<div class="mk-mcell"><div class="mk-mlab">Moving averages</div><div class="mk-mval">' + (s20.length ? fmt(s20[s20.length - 1].value) : '\u2014') + '</div><div class="mk-meta">SMA 20 \u00b7 SMA 50 ' + (s50.length ? fmt(s50[s50.length - 1].value) : '\u2014') + '</div></div>' +
        '</div>' +
        '<p class="ab-disclaimer" style="padding:8px 12px 0">Computed in your browser from the chart\u2019s own candles \u2014 no estimated index P/E, P/B, dividend yield or advance/decline counts, which need an exchange fundamentals feed. Candles are the exchange\u2019s open, high, low, close and volume; 1m, 5m and 10m candles republish about every 5 minutes, the rest about every 30.</p></div>';
    }

    function loadMovers() {
      fetch(MOVERS + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { if (j && j.movers && j.movers.length) renderMovers(j); })
        .catch(function (e) { console.error('markets movers', e); });
    }
    function heatCol(p) { return (p >= 0 ? 'rgba(15,107,74,' : 'rgba(214,31,38,') + (0.10 + Math.min(1, Math.abs(p) / 1.6) * 0.34).toFixed(2) + ')'; }
    /* Heat map and movers come from the same published candle files: day change = last close
       vs the close before it. Sorted by change, grouped by region; a tile loads that index. */
    function renderMovers(j) {
      var host = $('#mkMovers'); if (!host) return;
      var list = j.movers, regions = {}, seen = [];
      list.forEach(function (m) { if (!regions[m.region]) { regions[m.region] = []; seen.push(m.region); } regions[m.region].push(m); });
      var order = ['India', 'Asia-Pacific', 'Europe', 'Americas', 'Africa & Middle East'].filter(function (r) { return regions[r]; })
        .concat(seen.filter(function (r) { return !regions[r] ? false : ['India', 'Asia-Pacific', 'Europe', 'Americas', 'Africa & Middle East'].indexOf(r) < 0; }));
      var heat = order.map(function (r) {
        return '<div class="mk-hgrp"><span class="mk-hat">' + esc(r) + '</span><div class="mk-hgrid">' + regions[r].map(function (m) {
          return '<button type="button" class="mk-htile" data-pick="' + esc(m.sym) + '" style="background:' + heatCol(m.pct) + '" title="' + esc(m.name) + ' ' + fmt(m.pct) + '% · load in chart">' +
            '<span class="mk-hname">' + esc(m.name) + '</span>' +
            '<b class="mk-hpct">' + arrow(m.pct) + ' ' + fmt(Math.abs(m.pct)) + '%</b>' +
            '<span class="mk-hpx">' + fmt(m.price) + '</span></button>';
        }).join('') + '</div></div>';
      }).join('');
      var rows = function (a) {
        return a.map(function (m) {
          return '<button type="button" class="mk-mvrow" data-pick="' + esc(m.sym) + '"><span class="mk-mvname">' + esc(m.name) + '</span><span class="mk-mvval"><span class="ab-muted">' + fmt(m.price) + '</span> <b class="' + pctCls(m.pct) + '">' + arrow(m.pct) + ' ' + fmt(Math.abs(m.pct)) + '%</b></span></button>';
        }).join('');
      };
      host.innerHTML = '<div class="mk-heatrow">' +
        '<div class="ab-card mk-heat"><div class="ab-between"><h3 class="ab-card-title" style="margin:0">World heat map</h3><span class="ab-small ab-muted">' + list.length + ' indices · ' + esc(ago(j.as_of)) + '</span></div>' + heat + '</div>' +
        '<div class="ab-card mk-mv"><h3 class="ab-card-title">Top gainers · world indices</h3>' + rows(list.slice(0, 5)) + '</div>' +
        '<div class="ab-card mk-mv"><h3 class="ab-card-title">Top losers · world indices</h3>' + rows(list.slice(-5).reverse()) + '</div></div>';
    }

    function selectSym(sym) {
      if (!sym || sym === curSym) return;
      curSym = sym; datasets = {}; curBars = [];
      renderStrip(); drawChart();
    }

    function liveView() {
      css();
      var b = $('#mkBody');
      b.innerHTML = '<div id="mkStrip"></div>' +
        '<div class="mk-chartwrap"><div class="mk-chart" id="mkChart" role="img" aria-label="Candlestick chart with volume"></div>' +
        '<div class="mk-legend" id="mkLegend"></div></div>' +
        '<div id="mkMetrics"></div>' +
        '<div id="mkMovers"></div>' +
        '<div id="mkLive"><div class="ab-grid-4" style="margin-top:14px" aria-busy="true"><div class="ab-skel" style="height:118px"></div><div class="ab-skel" style="height:118px"></div><div class="ab-skel" style="height:118px"></div><div class="ab-skel" style="height:118px"></div></div></div>' +
        '<p class="ab-disclaimer">Candles for 42 indices across every region in eight intervals, drawn in your browser with TradingView’s open-source Lightweight Charts engine and this site’s own published data — free, unlimited, no per-view cap and no symbol lock. Drag to pan, scroll or pinch to zoom, hover for the OHLC read-out, and switch MA for moving averages or OB for order blocks. 1m, 5m and 10m candles republish about every 5 minutes; 15m, 1h, daily, weekly and monthly about every 30. Snapshot quotes below come from Yahoo Finance. Educational viewer, not investment advice.</p>';
      renderStrip();
      drawChart();
      loadMovers();
      // intraday candles move: re-read the 5-minute feed every 5 minutes, keeping the zoom level
      if (!root.__mkTick) root.__mkTick = setInterval(function () {
        if (document.visibilityState !== 'visible' || document.getElementById('mkChart') === null) return;
        if (!intraday(tf)) return;
        delete datasets[TFS[tf][1]];
        drawChart(true);
      }, 5 * 60000);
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

    /* snapshot body under the chart: four index cards, movers, optional brief */
    function loadLiveBody(j) {
      var m = qBySym(j);
      var idx = [['^NSEI', 'NIFTY 50'], ['^BSESN', 'Sensex'], ['^NSEBANK', 'Bank NIFTY'], ['^GSPC', 'S&P 500']];
      var cards = idx.map(function (x) { var q = m[x[0]]; if (!q) return '';
        return '<div class="ab-card" style="padding:16px"><div class="ab-between"><span class="ab-small ab-muted">' + x[1] + '</span><span class="ab-badge ab-badge-neutral">' + esc(q.currency || '') + '</span></div>' +
          '<div style="font-size:24px;font-weight:700;margin-top:6px">' + fmt(q.price) + '</div>' +
          '<div class="' + pctCls(q.change) + '" style="font-size:13px;font-weight:700">' + arrow(q.change) + ' ' + fmt(Math.abs(q.change)) + ' (' + fmt(q.change_pct) + '%)</div>' +
          '<div style="height:74px;margin-top:8px;position:relative"><canvas id="mkSp_' + x[0].replace(/[^A-Z]/g, '') + '" aria-hidden="true"></canvas></div></div>';
      }).join('');
      var rows = HEAVY.map(function (s) { return m[s]; }).filter(Boolean).sort(function (a, b) { return b.change_pct - a.change_pct; });
      var gain = rows.slice(0, 4), loss = rows.slice(-4).reverse();
      var movers = '<div class="ab-grid-2" style="margin-top:14px"><div class="ab-card"><h3 class="ab-card-title">Top gainers \u00b7 NIFTY heavyweights</h3>' + gain.map(function (q) { return '<div class="ab-between" style="padding:8px 0;border-bottom:1px solid var(--ab-border)"><strong>' + esc(q.symbol.replace('.NS', '')) + '</strong><span><span class="ab-muted">' + fmt(q.price) + '</span> <b class="' + pctCls(q.change) + '">' + arrow(q.change) + ' ' + fmt(q.change_pct) + '%</b></span></div>'; }).join('') + '</div>' +
        '<div class="ab-card"><h3 class="ab-card-title">Top losers \u00b7 NIFTY heavyweights</h3>' + loss.map(function (q) { return '<div class="ab-between" style="padding:8px 0;border-bottom:1px solid var(--ab-border)"><strong>' + esc(q.symbol.replace('.NS', '')) + '</strong><span><span class="ab-muted">' + fmt(q.price) + '</span> <b class="' + pctCls(q.change) + '">' + arrow(q.change) + ' ' + fmt(q.change_pct) + '%</b></span></div>'; }).join('') + '</div></div>';
      var box = $('#mkLive');
      if (!box) return;
      box.innerHTML = '<div class="ab-between" style="margin:14px 0 10px"><span class="ab-small ab-muted">Snapshot quotes as of ' + esc(ago(j.as_of)) + '</span><button class="ab-btn ab-btn-sm" type="button" id="mkRefresh">Refresh quotes</button></div>' +
        '<div class="ab-grid-4">' + cards + '</div>' + movers +
        '<div id="mkBrief" class="ab-card" style="margin-top:14px;display:none"></div>';
      idx.forEach(function (x) { var q = m[x[0]]; if (q) spark('mkSp_' + x[0].replace(/[^A-Z]/g, ''), q.spark, q.change >= 0); });
      // optional periodic NVIDIA brief (if the scheduled job has published one)
      fetch('https://saralhelp.com/media/site/data/finance-insights.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || !d.headline || !Array.isArray(d.points)) return;
        var b2 = document.getElementById('mkBrief'); if (!b2) return;
        b2.style.display = 'block';
        b2.innerHTML = '<div class="ab-between"><span class="ab-badge ab-badge-teal">Daily money brief \u00b7 AI-assisted from live facts</span><span class="ab-small ab-muted">Updated ' + esc(d.generated_at ? new Date(d.generated_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '') + '</span></div>' +
          '<h3 class="ab-card-title" style="margin-top:8px">' + esc(d.headline) + '</h3><ul style="margin:8px 0 0 18px;padding:0;color:var(--ab-muted);font-size:13.5px;line-height:1.65">' + d.points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="ab-disclaimer">Generated only from the live quote and AMFI facts supplied by the scheduled job; verify before acting.</p>';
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
        catOf: ['c1', 'c2', 'c3', 'c3', 'c1', 'c2', 'c3', 'c4'],
        items: [
          { q: 'Where do the live index and stock quotes come from?', a: 'Two sources, both free. The candlestick chart draws this site’s own candle files: a scheduled job reads open, high, low, close and volume for 42 indices from Yahoo Finance, republishes them to our storage (1-minute and 5-minute bars about every five minutes), and the chart renders them in your browser with TradingView’s open-source Lightweight Charts library — no embed licence, no symbol lock, no per-view limit. The four quote cards and the NIFTY heavyweight lists read this site’s Yahoo Finance quote snapshot.' },
          { q: 'Why do the top gainers and losers show only seven stocks?', a: 'The snapshot covers 40+ liquid NSE symbols, but the gainers and losers lists are deliberately limited to seven NIFTY heavyweights — RELIANCE, TCS, HDFCBANK, ICICIBANK, INFY, ITC and SBIN. They are a quick read on the largest names, not the full 50-stock index.' },
          { q: 'Which indices can the chart show?', a: 'Forty-two benchmarks from every region, grouped in the Index picker: NIFTY 50, Sensex, Bank NIFTY, NIFTY IT, NIFTY Next 50, NIFTY Smallcap 100 and India VIX; Nikkei 225, Hang Seng, SSE Composite, KOSPI, TAIEX, ASX 200, Straits Times and more; FTSE 100, DAX, CAC 40, EURO STOXX 50, SMI, IBEX 35 and others; the S&amp;P 500, Dow Jones, Nasdaq Composite, Russell 2000, TSX, BOVESPA and IPC Mexico; plus Tel Aviv, EGX 30 and Tadawul.' },
          { q: 'Which intervals can the chart show, and how fresh are they?', a: 'Eight, in a TradingView-style interval row: 1m, 5m, 10m, 15m, 1h, 1D, 1W and 1M. One-minute bars cover the latest session, five- and ten-minute bars five sessions, fifteen-minute bars five sessions, hourly bars a month, and the daily, weekly and monthly bars carry a year, five years and the full history. 1m, 5m and 10m are republished about every five minutes and the open chart re-reads them on the same cadence; 15m, 1h and the longer intervals refresh about every 30 minutes. Yahoo publishes no ten-minute interval, so 10m bars are built by pairing our 5m bars. The chart opens on 5m. Drag to pan, scroll or pinch to zoom, and hover for the open, high, low and close of any bar.' },
          { q: 'How often does the quote snapshot refresh?', a: 'A scheduled job publishes the snapshot about every 30 minutes, and the timestamp above the cards shows when the data was last refreshed. The Refresh quotes button re-reads the published snapshot rather than calling the exchange directly.' },
          { q: 'What are the world heat map, top gainers and top losers?', a: 'All three read one small file published from the same daily candles: for each of the 42 indices it carries the last close and the previous close, so the day change and its sign are real, not estimated. The heat map tints each index by the size and direction of that change and groups them by region; the gainers and losers lists are the five best and five worst. Click any tile or row to load that index in the chart above. No weights or index market capitalisations are invented, and the lists are a market overview, not recommendations.' },
          { q: 'What does the OB toggle draw?', a: 'Order blocks — a smart-money concept drawn from these same candles. When a bar’s body is at least 1.8 times the average body of the previous fourteen bars, the last opposite-coloured candle before it is marked as a zone; the zone is extended to the right and removed once a later close trades through it. That is a simple, published heuristic computed in your browser, not a proprietary vendor indicator and not a signal to trade. The MA toggle draws the 20- and 50-bar simple moving averages.' },
          { q: 'Is this market data investment advice?', a: 'No. The Markets studio is an educational quote and chart viewer built from this site’s own published candles, TradingView’s open-source chart engine and Yahoo Finance snapshot quotes. It does not rank, recommend or forecast securities — verify prices with your broker or the exchange before acting.' }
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
      active = sub;
      var titles = { 'live-indices': ['Live Indices', 'Candlesticks from 1 minute to monthly for 42 indices in every region — NIFTY 50, Sensex, S&P 500, Nikkei, DAX and the rest — with a world heat map, gainers, losers and today’s NIFTY heavyweights underneath.'], 'stock-fundamentals': ['Stock Fundamentals', 'Look up a live NSE quote with day and 52-week ranges.'], 'gold-silver': ['Gold & Silver', 'Live international bullion futures converted at USD/INR.'], 'ipos-etfs': ['IPOs & ETFs', 'Live ETF prices; IPOs shown only with a verified exchange feed.'] };
      $('#mkTitle').textContent = titles[sub][0]; $('#mkSub').textContent = titles[sub][1];
      if (sub === 'live-indices') loadLive();
      else if (sub === 'stock-fundamentals') { $('#mkBody').innerHTML = ''; loadStock('RELIANCE'); }
      else if (sub === 'gold-silver') loadGold();
      else loadIpos();
      renderMkFaq(sub);
      $('#mkBody').scrollIntoView({ block: 'nearest' });
    }

    el.addEventListener('click', function (e) {
      if (e.target.id === 'mkRefresh' || e.target.id === 'mkRetry') { refreshSnap(); return; }
      if (e.target.id === 'mkStockGo') { loadStock($('#mkStockInput').value); return; }
      var qs = e.target.closest && e.target.closest('[data-mkstock]'); if (qs) { loadStock(qs.getAttribute('data-mkstock')); return; }
      var pick = e.target.closest && e.target.closest('[data-pick]');
      if (pick) { selectSym(pick.getAttribute('data-pick')); return; }
      var tfb = e.target.closest && e.target.closest('.mk-tf');
      if (tfb) {
        tf = Number(tfb.getAttribute('data-tf')) || 0;
        [].forEach.call(el.querySelectorAll('.mk-tf'), function (x) { x.setAttribute('aria-pressed', x === tfb ? 'true' : 'false'); });
        curBars = []; renderStrip(); drawChart();
      }
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'mkSma') { smaOn = !!e.target.checked; drawChart(true); return; }
      if (e.target.id === 'mkOb') { obOn = !!e.target.checked; drawChart(true); return; }
      if (e.target.id !== 'mkFocus') return;
      curSym = e.target.value; curBars = [];
      renderStrip(); drawChart();
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'mkStockInput') { e.preventDefault(); loadStock(e.target.value); } });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'markets') renderSub(e.detail.sub || 'live-indices'); });

    function show(sub) { renderSub(sub || 'live-indices'); }
    root.SHDashboards.markets.show = show;
  }
  root.SHDashboards.markets = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
