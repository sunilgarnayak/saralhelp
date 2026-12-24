/* Markets studio — live Yahoo quotes via /wp-json/saralhelp/v1/finance/markets proxy.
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

    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Markets</p><h2 class="ab-title" id="mkTitle" style="font-family:var(--ab-serif)">Live Indices</h2><p class="ab-sub" id="mkSub">NIFTY 50, Sensex and Bank NIFTY with live prices and a one-month trend.</p></div><span class="ab-badge ab-badge-amber">Yahoo Finance quotes · refreshed ~30 min</span></div>' +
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
        var qs = symbols.map(function (s) { return j.quotes[s]; }).filter(Boolean);
        return { as_of: j.as_of, quotes: qs };
      });
    }
    function qBySym(j) { var m = {}; (j.quotes || []).forEach(function (q) { m[q.symbol] = q; }); return m; }
    function ago(iso) { try { return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }

    function spark(canvasId, data, up) {
      if (!root.Chart || !data || data.length < 2) return;
      var cv = document.getElementById(canvasId); if (!cv) return;
      if (charts[canvasId]) charts[canvasId].destroy();
      var cs = getComputedStyle(el), col = up ? cs.getPropertyValue('--ab-pos').trim() : cs.getPropertyValue('--ab-neg').trim();
      var grad = cv.getContext('2d').createLinearGradient(0, 0, 0, 110); grad.addColorStop(0, up ? 'rgba(21,128,61,.20)' : 'rgba(185,28,28,.20)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      charts[canvasId] = new root.Chart(cv, { type: 'line', data: { labels: data.map(function (_, i) { return i; }), datasets: [{ data: data, borderColor: col, backgroundColor: grad, borderWidth: 2, pointRadius: 0, fill: true, tension: .3 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } }, animation: { duration: C.reduce.matches ? 0 : 450 } } });
    }

    function loadLive() {
      var b = $('#mkBody');
      b.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-grid-4"><div class="ab-skel" style="height:118px"></div><div class="ab-skel" style="height:118px"></div><div class="ab-skel" style="height:118px"></div><div class="ab-skel" style="height:118px"></div></div></div>';
      fetchQ(['^NSEI', '^BSESN', '^NSEBANK', '^GSPC'].concat(HEAVY)).then(function (j) {
        var m = qBySym(j), idx = [['^NSEI', 'NIFTY 50'], ['^BSESN', 'Sensex'], ['^NSEBANK', 'Bank NIFTY'], ['^GSPC', 'S&P 500']];
        var cards = idx.map(function (x) { var q = m[x[0]]; if (!q) return '';
          return '<div class="ab-card" style="padding:16px"><div class="ab-between"><span class="ab-small ab-muted">' + x[1] + '</span><span class="ab-badge ab-badge-neutral">' + esc(q.currency || '') + '</span></div>' +
            '<div style="font-size:24px;font-weight:700;margin-top:6px">' + fmt(q.price) + '</div>' +
            '<div class="' + pctCls(q.change) + '" style="font-size:13px;font-weight:700">' + arrow(q.change) + ' ' + fmt(Math.abs(q.change)) + ' (' + fmt(q.change_pct) + '%)</div>' +
            '<div style="height:74px;margin-top:8px;position:relative"><canvas id="mkSp_' + x[0].replace(/[^A-Z]/g, '') + '" aria-hidden="true"></canvas></div></div>';
        }).join('');
        var rows = HEAVY.map(function (s) { return m[s]; }).filter(Boolean).sort(function (a, b) { return b.change_pct - a.change_pct; });
        var gain = rows.slice(0, 4), loss = rows.slice(-4).reverse();
        var movers = '<div class="ab-grid-2" style="margin-top:14px"><div class="ab-card"><h3 class="ab-card-title">Top gainers · NIFTY heavyweights</h3>' + gain.map(function (q) { return '<div class="ab-between" style="padding:8px 0;border-bottom:1px solid var(--ab-border)"><strong>' + esc(q.symbol.replace('.NS', '')) + '</strong><span><span class="ab-muted">' + fmt(q.price) + '</span> <b class="' + pctCls(q.change) + '">' + arrow(q.change) + ' ' + fmt(q.change_pct) + '%</b></span></div>'; }).join('') + '</div>' +
          '<div class="ab-card"><h3 class="ab-card-title">Top losers · NIFTY heavyweights</h3>' + loss.map(function (q) { return '<div class="ab-between" style="padding:8px 0;border-bottom:1px solid var(--ab-border)"><strong>' + esc(q.symbol.replace('.NS', '')) + '</strong><span><span class="ab-muted">' + fmt(q.price) + '</span> <b class="' + pctCls(q.change) + '">' + arrow(q.change) + ' ' + fmt(q.change_pct) + '%</b></span></div>'; }).join('') + '</div></div>';
        b.innerHTML = '<div class="ab-between" style="margin-bottom:10px"><span class="ab-small ab-muted">Quotes as of ' + esc(ago(j.as_of)) + ' · refresh to update</span><button class="ab-btn ab-btn-sm" type="button" id="mkRefresh">Refresh quotes</button></div>' +
          '<div class="ab-grid-4">' + cards + '</div>' + movers +
          '<div id="mkBrief" class="ab-card" style="margin-top:14px;display:none"></div>' +
          '<p class="ab-disclaimer">Live quotes are sourced from Yahoo Finance (delayed/exchange-dependent) and refreshed by a scheduled job about every 30 minutes. Top gainers/losers cover seven NIFTY heavyweights, not the full 50-stock index. Not investment advice.</p>';
        idx.forEach(function (x) { var q = m[x[0]]; if (q) spark('mkSp_' + x[0].replace(/[^A-Z]/g, ''), q.spark, q.change >= 0); });
        // optional periodic NVIDIA brief (if the scheduled job has published one)
        fetch('https://saralhelp.com/media/site/data/finance-insights.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          if (!d || !d.headline || !Array.isArray(d.points)) return;
          var box = document.getElementById('mkBrief'); if (!box) return;
          box.style.display = 'block';
          box.innerHTML = '<div class="ab-between"><span class="ab-badge ab-badge-teal">Daily money brief · AI-assisted from live facts</span><span class="ab-small ab-muted">Updated ' + esc(d.generated_at ? new Date(d.generated_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '') + '</span></div>' +
            '<h3 class="ab-card-title" style="margin-top:8px">' + esc(d.headline) + '</h3><ul style="margin:8px 0 0 18px;padding:0;color:var(--ab-muted);font-size:13.5px;line-height:1.65">' + d.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul><p class="ab-disclaimer">Generated by NVIDIA NIM only from the live quote and AMFI facts supplied by the scheduled job; verify before acting.</p>';
        }).catch(function () {});
      }).catch(function (e) { b.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>Live market data could not be loaded (' + esc(e.message || 'network') + '). <button class="ab-btn ab-btn-sm" type="button" id="mkRetry" style="margin-left:8px">Retry</button></span></div>'; });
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
        catOf: ['c1', 'c2', 'c3', 'c1', 'c4'],
        items: [
          { q: 'Where do the live index and stock quotes come from?', a: 'Index levels (NIFTY 50, Sensex, Bank NIFTY, S&P 500), heavyweight prices and the one-month trend sparklines come from a scheduled Yahoo Finance snapshot published about every 30 minutes. Prices are delayed or exchange-dependent, so treat them as indicative.' },
          { q: 'Why do the top gainers and losers show only seven stocks?', a: 'The snapshot covers 40+ liquid NSE symbols, but the gainers and losers lists are deliberately limited to seven NIFTY heavyweights — RELIANCE, TCS, HDFCBANK, ICICIBANK, INFY, ITC and SBIN. They are a quick read on the largest names, not the full 50-stock index.' },
          { q: 'What does the one-month trend sparkline show?', a: 'Each sparkline plots the recent price series packaged with the same Yahoo Finance snapshot as the quote. It shows the shape of the month without axis labels; the current price and day change beside it come from the same snapshot.' },
          { q: 'How often does the quote snapshot refresh?', a: 'A scheduled job publishes the snapshot about every 30 minutes, and the timestamp above the cards shows when the data was last refreshed. The Refresh quotes button re-reads the published snapshot rather than calling the exchange directly.' },
          { q: 'Is this market data investment advice?', a: 'No. The Markets studio is an educational quote viewer built from delayed Yahoo Finance data. It does not rank, recommend or forecast securities — verify prices with your broker or the exchange before acting.' }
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
      var titles = { 'live-indices': ['Live Indices', 'NIFTY 50, Sensex and Bank NIFTY with live prices and a one-month trend.'], 'stock-fundamentals': ['Stock Fundamentals', 'Look up a live NSE quote with day and 52-week ranges.'], 'gold-silver': ['Gold & Silver', 'Live international bullion futures converted at USD/INR.'], 'ipos-etfs': ['IPOs & ETFs', 'Live ETF prices; IPOs shown only with a verified exchange feed.'] };
      $('#mkTitle').textContent = titles[sub][0]; $('#mkSub').textContent = titles[sub][1];
      if (sub === 'live-indices') loadLive();
      else if (sub === 'stock-fundamentals') { $('#mkBody').innerHTML = ''; loadStock('RELIANCE'); }
      else if (sub === 'gold-silver') loadGold();
      else loadIpos();
      renderMkFaq(sub);
      $('#mkBody').scrollIntoView({ block: 'nearest' });
    }

    el.addEventListener('click', function (e) {
      if (e.target.id === 'mkRefresh') { cache = null; loadLive(); return; }
      if (e.target.id === 'mkRetry') { cache = null; loadLive(); return; }
      if (e.target.id === 'mkStockGo') { loadStock($('#mkStockInput').value); return; }
      var qs = e.target.closest && e.target.closest('[data-mkstock]'); if (qs) { loadStock(qs.getAttribute('data-mkstock')); return; }
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'mkStockInput') { e.preventDefault(); loadStock(e.target.value); } });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'markets') renderSub(e.detail.sub || 'live-indices'); });

    function show(sub) { renderSub(sub || 'live-indices'); }
    root.SHDashboards.markets.show = show;
  }
  root.SHDashboards.markets = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
