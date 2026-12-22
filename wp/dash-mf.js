/* Mutual Funds studio — live AMFI NAV dataset (daily sync -> R2), search, compare, calculators, categories, AMCs.
   Source: wp/dash-mf.js. R2: media/site/dash-mf.vN.js.
   v5: fund-compare sub rebuilt as a live quant terminal — 4-slot dock with AMFI autocomplete,
   curated preset trios, 5-mode Chart.js terminal (₹1L lumpsum base-100, ₹10k/mo SIP backtest
   with bisection XIRR, underwater drawdown, 3Y rolling returns, risk–return scatter),
   timeframe pills 1Y–MAX, quant matrix with winner badges + indicative Riskometer gauge,
   Direct-vs-Regular trail-drag model (FY 2026-27 tax note), jsPDF tearsheet.
   Data: same-origin daily AMFI NAV index + bundled NAV history for 43 flagship Direct-Growth
   schemes at media/site/data/mf-history.v1.json (api.mfapi.in sends no CORS header and its
   /search returns no results, so history is bundled server-side; the daily file splices the
   newest NAV onto the bundled series).
   Verified facts (22 Dec 2026): FY 2026-27 equity tax STCG 20% ≤12m / LTCG 12.5% >₹1.25L
   (+4% cess), debt at slab; RBI repo 6.00% (4 Dec 2026 MPC) = risk-free proxy. Riskometer
   here is volatility-derived and indicative — the official one is set by each AMC. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var DATA = 'https://saralhelp.com/media/site/data/amfi-nav.json';

  function mount(el, ctx) {
    var C = root.SHCore; var esc = C.esc;
    var data = null, loadP = null, active = 'fund-compare';
    var st = { q: '', cat: 'all', catQ: '', page: 1, amcQ: '', slots: null, mode: 'lumpsum', tf: '5Y', dragY: 15, calc: 'sip' };
    var loadedSub = {};

    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Mutual Funds</p><h2 class="ab-title" id="mfTitle">Fund Compare</h2><p class="ab-sub" id="mfSub">Search schemes, dock up to four, and read quant metrics from real NAV history.</p></div><span class="ab-badge ab-badge-teal" id="mfMeta">AMFI NAV · daily</span></div><div id="mfBody"><div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:140px"></div></div></div>';
    var $ = function (s) { return el.querySelector(s); };

    function ensure() {
      if (data) return Promise.resolve(data);
      if (loadP) return loadP;
      loadP = C.fetchJSON(DATA).then(function (j) {
        data = { meta: j.meta || {}, rows: (j.rows || []).map(function (r) { return { code: r[0], name: r[1], plan: r[2], option: r[3], nav: r[4], date: r[5], amc: r[6], cat: r[7] }; }) };
        return data;
      }).catch(function (e) { loadP = null; throw e; });
      return loadP;
    }
    function withData(cb) {
      var body = $('#mfBody');
      body.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:22px;width:40%"></div><div class="ab-skel" style="height:44px;margin-top:14px"></div><div class="ab-skel" style="height:120px;margin-top:14px"></div></div>';
      ensure().then(function () { cb(); }).catch(function (e) { body.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>Fund data could not be loaded (' + esc(e.message || 'network') + '). Try again shortly.</span></div>'; });
    }
    function money(n, d) { return isFinite(n) ? '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) : '—'; }
    function pct(n, d) { return isFinite(n) ? Number(n).toFixed(d == null ? 2 : d) + '%' : '—'; }

    /* ---------- Fund Compare v5 — live quant terminal ----------
       Data: daily AMFI index (same-origin R2, synced daily) for search + latest NAV;
       NAV history for 43 flagship Direct-Growth schemes bundled at media/site/data/mf-history.v1.json
       (generated server-side from api.mfapi.in — its /mf/{code} endpoint sends no CORS header
       and /mf/search returns no results, so browser-direct fetch is not possible).
       Client splices the daily file's newer NAV onto the bundled series when available.
       Verified facts (22 Dec 2026): flagship codes 122639 / 118989 / 118778 live with full history;
       FY 2026-27 equity MF tax — STCG 20% (holding <= 12 months), LTCG 12.5% above Rs 1.25L (> 12
       months), + 4% cess; debt-fund gains taxed at slab. RBI repo 6.00% (4 Dec 2026 MPC) is the
       risk-free proxy for Sharpe / Sortino. Riskometer tier here is volatility-derived and indicative —
       the official Riskometer is set by each AMC. */
    var MF_HIST_URL = 'https://saralhelp.com/media/site/data/mf-history.v1.json';
    var MF_RF = 6.0; /* RBI repo, Dec 2026 */
    var MF_TAX = { stcg: 20, ltcg: 12.5, ltcgEx: 125000, cess: 4 };
    var MF_SLOTS_KEY = 'sh-mf-slots-v5';
    var MF_DEFAULT_SLOTS = ['122639', '118989', '118778'];
    var MF_COLORS = ['#6366f1', '#14b8a6', '#f59e0b', '#e11d48'];
    var MF_PRESETS = [
      { n: 'Flexi-cap trio', slots: ['122639', '118955', '120166'] },
      { n: 'Mid-cap trio', slots: ['118989', '118668', '147622'] },
      { n: 'Small-cap trio', slots: ['118778', '125497', '125354'] },
      { n: 'Nifty 50 index vs active', slots: ['120716', '120586', '119018'] },
      { n: 'ELSS tax savers', slots: ['120847', '135781', '118285'] },
    ];
    var MF_AMC_DOMAIN = { 'Parag Parikh': 'ppfas.com', HDFC: 'hdfcfund.com', 'ICICI Prudential': 'icicipruamc.com', Axis: 'axisamc.com', SBI: 'sbimf.com', 'Nippon India': 'nipponindia-mf.com', UTI: 'utimf.com', Kotak: 'kotakmf.com', 'Mirae Asset': 'miraeassetmf.co.in', Quant: 'quantmutual.com', 'Motilal Oswal': 'motilaloswalmf.com', 'Aditya Birla Sun Life': 'adityabirlacapital.com', 'Franklin India': 'franklintempletonindia.com', 'Templeton India': 'franklintempletonindia.com', 'Canara Robeco': 'canararobecomutualfund.com', Invesco: 'invescoindia.com', DSP: 'dspim.com', Edelweiss: 'edelweissmf.com', JM: 'jmfinancialmf.com', Bandhan: 'bandhanmutualfund.com', HSBC: 'hsbc.com', 'Baroda BNP Paribas': 'barodabnpparibasmf.in', 'PGIM India': 'pgimindia.com', ITI: 'itiamc.com', Samco: 'samco.in', Groww: 'groww.in', Navi: 'navimf.com', 'Mahindra Manulife': 'mahindramanulife.com', Sundaram: 'sundarammutual.com', Tata: 'tatamutualfund.com', Union: 'unionmf.com', Shriram: 'shriramamc.com', Taurus: 'taurusmutualfund.com', WhiteOak: 'whiteoakamc.com', Helios: 'heliosmf.com', '360 ONE': '360.one', 'Angel One': 'angelone.in', Zerodha: 'zerodha.com', Nippon: 'nipponindia-mf.com' };
    var MF_FAQ = [
      { q: 'What is a rolling return and why does it matter more than point-to-point CAGR?', a: 'A rolling return repeats the same measurement over every overlapping window in history — for example every 3-year window month by month — and shows the minimum, median and maximum outcome. Point-to-point CAGR depends entirely on the two dates you pick, so one lucky or unlucky start date can flatter or bury a fund. Rolling returns show what a patient investor actually experienced across entry timings.' },
      { q: 'What do the Sharpe and Sortino ratios mean?', a: 'Sharpe divides a fund\u2019s excess annualised return (return minus the risk-free rate, proxied here by the RBI repo rate of 6.00% as of December 2026) by its annualised volatility — return per unit of total ups-and-downs. Sortino does the same but counts only downside volatility, so upside jumps are not penalised. Higher is better for both; compare within the same category, not across equity and debt funds.' },
      { q: 'What is the difference between Direct and Regular plans?', a: 'Direct and Regular plans hold the identical portfolio; they differ only in distribution expense. The Regular plan pays a trail commission to the distributor out of the scheme\u2019s expense ratio, so its published NAV grows slightly slower every day. Over long SIPs that small annual gap compounds into lakhs of rupees, which the drag visualiser on this page quantifies. Buying Direct usually means doing the paperwork and research yourself.' },
      { q: 'How are mutual fund gains taxed in FY 2026-27?', a: 'For equity-oriented funds (65%+ domestic equity, including most ELSS and balanced-advantage funds taxed as equity): gains within 12 months are short-term and taxed at 20%; after 12 months, long-term gains up to Rs 1.25 lakh a financial year are exempt and the balance is taxed at 12.5%, plus 4% cess. Debt-fund gains are added to income and taxed at the investor\u2019s slab rate. The ₹1.25 lakh exemption applies per financial year across all equity LTCG.' },
      { q: 'How should I read the Riskometer gauge here?', a: 'SEBI requires every scheme to display a 6-tier Riskometer (Low to Very High) set by the AMC from its portfolio characteristics. The gauge on this page is an independent, volatility-derived estimate computed from the scheme\u2019s actual realised NAV swings over the selected window, so it can differ from the official label. It is a visual aid, not the scheme\u2019s regulatory classification.' },
    ];

    // ---------- Fund Compare (v5 quant terminal) ----------
    var charts = {}, HIST = null, histP = null, SER = {}, qCache = {};
    function mfcColor(i) { return MF_COLORS[i % MF_COLORS.length]; }
    function themeColors() {
      var cs = getComputedStyle(el);
      function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; }
      return { text: v('--ab-text', '#111827'), muted: v('--ab-muted', '#64748B'), grid: v('--ab-border', '#E2E8F0') };
    }
    function killChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }
    function killAll() { Object.keys(charts).forEach(killChart); }
    function ensureHist() {
      if (HIST) return Promise.resolve(HIST);
      if (histP) return histP;
      histP = C.fetchJSON(MF_HIST_URL).then(function (j) {
        var map = {};
        (j.funds || []).forEach(function (f) { map[String(f.c)] = f; });
        HIST = { map: map, generated_at: j.generated_at, rf: j.risk_free_pct || MF_RF };
        return HIST;
      }).catch(function (e) { histP = null; throw e; });
      return histP;
    }
    var MMM = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
    function pdAny(s) {
      var p = String(s).split('-');
      if (p.length !== 3) return NaN;
      if (/[A-Za-z]/.test(p[1])) return Date.UTC(+p[2], MMM[p[1].slice(0, 3).toLowerCase()], +p[0]);
      return Date.UTC(+p[2], +p[1] - 1, +p[0]);
    }
    function rowOf(code) { return data.rows.filter(function (r) { return r.code === code; })[0]; }
    function ser(code) {
      if (SER[code]) return SER[code];
      var f = HIST && HIST.map[code];
      if (!f || !f.s || f.s.length < 30) return null;
      var s = f.s.map(function (p) { return [pdAny(p[0]), p[1]]; });
      var row = rowOf(code);
      if (row && row.nav && row.date) {
        var t = pdAny(row.date), lastT = s[s.length - 1][0];
        if (t > lastT) s.push([t, +row.nav]);
      }
      if (s.length < 30) return null;
      SER[code] = s;
      return s;
    }
    function tfYears(tf) { return { '1Y': 1, '3Y': 3, '5Y': 5, '10Y': 10 }[tf] || 0; }
    function sliceSer(s, tf) {
      if (!s) return null;
      var y = tfYears(tf);
      if (!y || s[s.length - 1][0] - s[0][0] <= y * 365.25 * 864e5) return s;
      var cutoff = s[s.length - 1][0] - y * 365.25 * 864e5;
      var out = s.filter(function (p) { return p[0] >= cutoff; });
      return out.length > 20 ? out : s;
    }
    function cagrOf(s) {
      if (!s || s.length < 30) return NaN;
      var days = (s[s.length - 1][0] - s[0][0]) / 864e5;
      if (days < 200) return NaN;
      return Math.pow(s[s.length - 1][1] / s[0][1], 365.25 / days) - 1;
    }
    function base100(s) {
      var n0 = s[0][1];
      return s.map(function (p) { return [p[0], p[1] / n0 * 100000]; });
    }
    function maxDD(s) {
      var peak = -Infinity, dd = 0, dds = [];
      for (var i = 0; i < s.length; i++) {
        var v = s[i][1];
        if (v > peak) peak = v;
        var d = peak > 0 ? (v / peak - 1) : 0;
        dds.push([s[i][0], d * 100]);
        if (d < dd) dd = d;
      }
      return { series: dds, max: dd * 100 };
    }
    function volStats(s) {
      if (!s || s.length < 60) return null;
      var rets = [];
      for (var i = 1; i < s.length; i++) { var a = s[i - 1][1], b = s[i][1]; if (a > 0 && b > 0) rets.push(Math.log(b / a)); }
      if (rets.length < 50) return null;
      var mean = rets.reduce(function (x, y) { return x + y; }, 0) / rets.length;
      var va = 0, dn = 0;
      for (var j = 0; j < rets.length; j++) { var d = rets[j] - mean; va += d * d; if (rets[j] < 0) dn += rets[j] * rets[j]; }
      var sigma = Math.sqrt(va / rets.length) * Math.sqrt(252);
      var ddev = Math.sqrt(dn / rets.length) * Math.sqrt(252);
      return { sigma: sigma, ddev: ddev };
    }
    function sipBacktest(s, amt, tf) {
      var w = sliceSer(s, tf);
      if (!w || w.length < 60) return null;
      var byMonth = {}, months = 0, units = 0, curve = [], invCurve = [], flows = [];
      for (var i = 0; i < w.length; i++) {
        var t = w[i][0], nav = w[i][1], d = new Date(t), key = d.getUTCFullYear() + '-' + d.getUTCMonth();
        if (!byMonth[key]) { byMonth[key] = true; months++; units += amt / nav; flows.push([t, -amt]); }
        curve.push([t, units * nav]);
        invCurve.push([t, amt * months]);
      }
      if (months < 12) return null;
      flows.push([w[w.length - 1][0], units * w[w.length - 1][1]]);
      return { curve: curve, invCurve: invCurve, invested: amt * months, value: units * w[w.length - 1][1], flows: flows, months: months };
    }
    /* Bisection XIRR — chosen over Newton-Raphson because it cannot diverge on signed cash flows. */
    function xirr(flows) {
      if (!flows || flows.length < 3) return NaN;
      var t0 = flows[0][0], yr = 365.25 * 864e5;
      function npv(r) { var s = 0; for (var i = 0; i < flows.length; i++) s += flows[i][1] / Math.pow(1 + r, (flows[i][0] - t0) / yr); return s; }
      var lo = -0.9, hi = 5;
      if (!(npv(lo) > 0 && npv(hi) < 0)) return NaN;
      for (var i = 0; i < 100; i++) { var mid = (lo + hi) / 2; if (npv(mid) > 0) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    }
    function rolling3y(s) {
      if (!s) return null;
      var span = 3 * 365.25 * 864e5, t0 = s[0][0], t1 = s[s.length - 1][0];
      if (t1 - t0 < span) return null;
      var vals = [], step = 30 * 864e5;
      for (var t = t0; t + span <= t1; t += step) {
        var w = s.filter(function (p) { return p[0] >= t && p[0] <= t + span; });
        var c = cagrOf(w);
        if (isFinite(c)) vals.push(c);
      }
      if (!vals.length) return null;
      vals.sort(function (a, b) { return a - b; });
      return { min: vals[0], max: vals[vals.length - 1], median: vals[Math.floor(vals.length / 2)], n: vals.length, pct12: vals.filter(function (v) { return v > 0.12; }).length / vals.length * 100 };
    }
    function riskTier(sigma) {
      var t = [7.5, 12, 17, 22, 27], i = 0;
      while (i < t.length && sigma >= t[i]) i++;
      return i; /* 0..5 */
    }
    function riskGauge(tier) {
      var cols = ['#0d9488', '#65a30d', '#d97706', '#ea580c', '#dc2626', '#991b1b'];
      var labels = ['Low', 'Low-Mod', 'Moderate', 'Mod-High', 'High', 'V-High'];
      var cx = 60, cy = 58, r = 44, paths = '', a0 = 180, step = 30;
      for (var i = 0; i < 6; i++) {
        var s1 = (a0 + i * step) * Math.PI / 180, s2 = (a0 + (i + 1) * step) * Math.PI / 180;
        var x1 = cx + r * Math.cos(s1), y1 = cy + r * Math.sin(s1), x2 = cx + r * Math.cos(s2), y2 = cy + r * Math.sin(s2);
        paths += '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" fill="none" stroke="' + cols[i] + '" stroke-width="9" stroke-linecap="butt"' + (i === tier ? ' opacity="1"' : ' opacity="0.32"') + '/>';
      }
      var ang = (a0 + tier * step + step / 2) * Math.PI / 180;
      var nx = cx + (r - 12) * Math.cos(ang), ny = cy + (r - 12) * Math.sin(ang);
      return '<svg viewBox="0 0 120 68" width="120" height="68" role="img" aria-label="Indicative Riskometer tier: ' + labels[tier] + '">' + paths +
        '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="3" fill="currentColor"/>' +
        '<text x="' + cx + '" y="' + (cy - 10) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">' + labels[tier] + '</text></svg>';
    }
    function logoHtml(amc, color) {
      var d = MF_AMC_DOMAIN[amc] || '';
      var mono = esc(String(amc || '?').split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase());
      var img = d ? '<img alt="" loading="lazy" src="https://logo.clearbit.com/' + d + '" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff" onerror="var s=+this.dataset.s||0;if(s===0){this.dataset.s=1;this.src=\'https://www.google.com/s2/favicons?domain=' + d + '&sz=128\';}else{this.remove();}">' : '';
      return '<span style="position:relative;width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,' + color + ',' + color + 'cc);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:13px;flex:none;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.12)">' + mono + img + '</span>';
    }
    function fmtL(n) {
      if (!isFinite(n)) return '—';
      var a = Math.abs(n);
      if (a >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr';
      if (a >= 1e5) return '₹' + (n / 1e5).toFixed(2) + ' L';
      if (a >= 1e3) return '₹' + (n / 1e3).toFixed(1) + 'k';
      return '₹' + n.toFixed(0);
    }
    function slotFunds() { return st.slots.map(function (c) { return { code: c, row: rowOf(c) }; }).filter(function (x) { return x.row; }); }
    function quantFor(code) {
      var key = code + '|' + st.tf;
      if (qCache[key]) return qCache[key];
      var s = ser(code);
      if (!s) return null;
      var w = sliceSer(s, st.tf);
      var v = volStats(w), c = cagrOf(w), dd = maxDD(w), roll = rolling3y(s);
      var sip = sipBacktest(s, 10000, st.tf);
      var sipTf = sip ? xirr(sip.flows) : NaN;
      var out = {
        cagr: c, cagr1: cagrOf(sliceSer(s, '1Y')), cagr3: cagrOf(sliceSer(s, '3Y')), cagr5: cagrOf(sliceSer(s, '5Y')),
        sigma: v ? v.sigma : NaN, ddev: v ? v.ddev : NaN, dd: dd,
        sharpe: (v && isFinite(c)) ? (c * 100 - HIST.rf) / (v.sigma * 100) : NaN,
        sortino: (v && isFinite(c) && v.ddev > 0) ? (c * 100 - HIST.rf) / (v.ddev * 100) : NaN,
        roll: roll, sipXirr: sipTf, sip: sip, tier: v ? riskTier(v.sigma) : -1, base: base100(w),
      };
      qCache[key] = out;
      return out;
    }
    function loadSlots() {
      if (st.slots) return;
      try {
        var raw = JSON.parse(localStorage.getItem(MF_SLOTS_KEY) || 'null');
        if (Array.isArray(raw)) {
          var ok = raw.filter(function (c) { return typeof c === 'string'; }).slice(0, 4);
          if (ok.length && ok.every(function (c) { return rowOf(c); })) { st.slots = ok; return; }
        }
      } catch (e) {}
      st.slots = MF_DEFAULT_SLOTS.slice();
    }
    function saveSlots() { try { localStorage.setItem(MF_SLOTS_KEY, JSON.stringify(st.slots)); } catch (e) {} }
    function syncModes() { el.querySelectorAll('[data-mfmode]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-mfmode') === st.mode)); }); }
    function syncTf() { el.querySelectorAll('[data-mftf]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mftf') === st.tf)); }); }
    function syncYears() { el.querySelectorAll('[data-mfyears]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-mfyears') === st.dragY)); }); }
    function renderCompare() {
      killAll();
      loadSlots();
      var b = $('#mfBody');
      b.innerHTML =
        '<div class="ab-card"><div class="ab-between" style="flex-wrap:wrap;gap:8px"><div class="ab-row" style="flex:1 1 340px;gap:8px"><input class="ab-input" id="mfSearch" type="search" placeholder="Search 14,500+ AMFI schemes — press Ctrl+K" aria-label="Search mutual fund schemes" value="' + esc(st.q) + '" style="flex:1 1 260px" autocomplete="off"><label class="ab-small" style="display:flex;gap:6px;align-items:center;white-space:nowrap;cursor:pointer"><input type="checkbox" id="mfDgOnly" checked> Direct Growth only</label></div><span class="ab-badge ab-badge-neutral">' + data.meta.count + ' schemes · NAV ' + esc(data.rows[0] ? data.rows[0].date : '') + '</span></div><div id="mfResults" style="margin-top:10px"></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between" style="flex-wrap:wrap;gap:8px"><h3 class="ab-card-title">Compare dock (up to 4)</h3><div class="ab-pills" role="group" aria-label="Curated comparison sets">' + MF_PRESETS.map(function (p, i) { return '<button type="button" class="ab-pill" data-mfpreset="' + i + '">' + esc(p.n) + '</button>'; }).join('') + '</div></div>' +
        '<div class="ab-kpis" style="margin-top:12px" id="mfDock"></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between" style="flex-wrap:wrap;gap:8px"><div class="ab-tooltabs" role="tablist" aria-label="Chart mode" style="max-width:640px">' + [['lumpsum', '₹1L Lumpsum'], ['sip', 'SIP Backtest'], ['dd', 'Drawdown'], ['roll', '3Y Rolling'], ['rr', 'Risk–Return']].map(function (m) { return '<button class="ab-tooltab" type="button" role="tab" aria-selected="' + (st.mode === m[0]) + '" data-mfmode="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div><div class="ab-pills" role="group" aria-label="Timeframe">' + ['1Y', '3Y', '5Y', '10Y', 'MAX'].map(function (t) { return '<button type="button" class="ab-pill" data-mftf="' + t + '" aria-pressed="' + (st.tf === t) + '">' + t + '</button>'; }).join('') + '</div></div>' +
        '<div class="ab-chart" style="height:340px;margin-top:12px" id="mfChartHost"><div class="ab-skel" style="height:320px"></div></div>' +
        '<p class="ab-small ab-muted" id="mfChartNote" style="margin-top:8px"></p></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between" style="flex-wrap:wrap;gap:8px"><h3 class="ab-card-title">Institutional quant matrix</h3><button class="ab-btn ab-btn-sm" type="button" id="mfPdf">Download comparison report (PDF)</button></div><div class="ab-table-wrap" style="margin-top:12px" id="mfMatrix"></div><p class="ab-small ab-muted" id="mfHistNote" style="margin-top:8px">Loading NAV history…</p></div>' +
        '<div class="ab-card" style="margin-top:14px"><h3 class="ab-card-title">Direct vs Regular — what a 1% trail really costs</h3><p class="ab-small ab-muted" style="margin:6px 0 0">Regular-plan NAVs grow slower because the scheme pays distributor trail out of its expense ratio. Same portfolio, same manager — a small annual drag that compounds. Model your own SIP:</p>' +
        '<div class="ab-tool-grid" style="margin-top:10px"><div class="ab-field"><label for="mfDragAmt">Monthly SIP (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfDragAmt" type="number" min="500" step="500" value="15000"></div></div><div class="ab-field"><label for="mfDragPct">Regular-plan drag (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="mfDragPct" type="number" min="0" max="3" step="0.05" value="1.00"><span class="ab-suffix">%</span></div></div><div class="ab-field"><label for="mfDragRate">Assumed gross return (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="mfDragRate" type="number" min="1" max="30" step="0.5" value="12"><span class="ab-suffix">%</span></div></div></div>' +
        '<div class="ab-pills" style="margin-top:10px" role="group" aria-label="SIP years">' + [10, 15, 20].map(function (y) { return '<button type="button" class="ab-pill" data-mfyears="' + y + '" aria-pressed="' + (st.dragY === y) + '">' + y + ' years</button>'; }).join('') + '</div>' +
        '<div class="ab-result-rows" id="mfDragOut" style="margin-top:10px"></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">FY 2026-27 tax on equity funds: STCG 20% within 12 months; LTCG 12.5% on gains above ₹1.25L per year after 12 months (+4% cess). The erosion above is pre-tax; redemption gains also attract the above tax regardless of plan.</p></div>' +
        '<p class="ab-disclaimer">NAV history for ' + (HIST ? Object.keys(HIST.map).length + ' flagship Direct-Growth schemes (bundled ' + esc(String(HIST.generated_at).slice(0, 10)) + ')' : 'flagship schemes (loading…)') + ' via api.mfapi.in (AMFI), spliced with the daily AMFI NAV sync; other schemes show latest published NAV only. Volatility, Sharpe, Sortino, drawdown and the Riskometer gauge are computed from realised NAVs and are indicative, not advice; the official Riskometer is set by each AMC. Past performance does not guarantee future returns. Not investment advice.</p>' +
        '<script type="application/ld+json">' + JSON.stringify(ldJson()) + '</' + 'script>';
      renderResults();
      updateDragOut();
      refreshQuant();
      ensureHist().then(function () {
        histReady();
        refreshQuant();
      }).catch(function () {
        var n = $('#mfHistNote');
        if (n) n.textContent = 'NAV history could not be loaded just now — latest-NAV comparison only. Reload to retry.';
      });
    }
    function histReady() {
      var note = $('#mfHistNote');
      if (note) note.textContent = 'NAV history bundled for ' + Object.keys(HIST.map).length + ' flagship Direct-Growth schemes (synced ' + String(HIST.generated_at).slice(0, 10) + '); other schemes show latest NAV only in the matrix.';
    }
    function ldJson() {
      return { '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebApplication', name: 'SaralHelp Fund Compare — Institutional Quant Terminal', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Compare Indian mutual fund schemes side by side with real AMFI NAV history: ₹1-lakh lumpsum growth, ₹10,000/month SIP backtest with XIRR, underwater drawdown, 3-year rolling returns, volatility, Sharpe and Sortino ratios, and an indicative Riskometer — computed in the browser from real NAVs.' },
        { '@type': 'FinancialProduct', name: 'SaralHelp Fund Compare', description: 'Free browser-side mutual fund comparison terminal using published AMFI NAV history; no recommendation, ranking or investment advice.', provider: { '@type': 'Organization', name: 'SaralHelp' } },
        { '@type': 'FAQPage', mainEntity: MF_FAQ.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) },
      ] };
    }
    function renderResults() {
      var box = $('#mfResults'); if (!box) return;
      var q = st.q.trim().toLowerCase();
      if (!q) { box.innerHTML = ''; return; }
      var dgEl = document.getElementById('mfDgOnly');
      var dgOnly = !dgEl || dgEl.checked;
      var hits = data.rows.filter(function (r) {
        return (!dgOnly || (/direct/i.test(r.plan) && /growth/i.test(r.option))) && (r.name + ' ' + r.amc + ' ' + r.cat).toLowerCase().indexOf(q) > -1;
      });
      if (!hits.length) { box.innerHTML = '<div class="ab-empty">No schemes match “' + esc(st.q) + '”' + (dgOnly ? ' under Direct Growth — untick the filter to search Regular/IDCW too.' : '.') + '</div>'; return; }
      var show = hits.slice(0, 12);
      box.innerHTML = '<div class="ab-small ab-muted" style="margin-bottom:6px">' + hits.length + ' matches · showing first ' + show.length + '</div><div class="ab-stack">' + show.map(function (r) {
        var idx = st.slots.indexOf(r.code), added = idx > -1, full = st.slots.length >= 4 && !added;
        return '<div class="ab-between" style="padding:9px 12px;border:1px solid var(--ab-border);border-radius:12px;background:var(--ab-card);gap:10px"><div style="min-width:0;flex:1"><strong style="font-size:13.5px">' + esc(r.name) + '</strong><div class="ab-small ab-muted">' + esc(r.amc) + ' · ' + esc(r.cat) + ' · ' + esc(r.plan + ' · ' + r.option) + ' · NAV ' + money(r.nav, 4) + ' (' + esc(r.date) + ')</div></div><button class="ab-btn ab-btn-sm' + (added ? '' : ' ab-btn-primary') + '" type="button" data-mfadd="' + esc(r.code) + '"' + (added || full ? ' disabled' : '') + '>' + (added ? 'In dock' : full ? 'Dock full' : 'Add') + '</button></div>';
      }).join('') + '</div>';
    }
    function renderDock() {
      var host = document.getElementById('mfDock'); if (!host) return;
      var cards = '';
      for (var i = 0; i < 4; i++) {
        var code = st.slots[i], row = code ? rowOf(code) : null;
        if (!row) { cards += '<button type="button" class="ab-kpi" data-mfslot-open="' + i + '" style="cursor:pointer;text-align:left;border-style:dashed;color:var(--ab-muted)"><span class="ab-small" style="display:block;font-weight:600">+ Add fund ' + (i + 1) + '</span><span class="ab-small ab-muted" style="margin-top:6px;display:block">Search above or load a preset</span></button>'; continue; }
        var q = quantFor(code), delta = '';
        if (q && q.base && q.base.length > 1) {
          var d = (q.base[q.base.length - 1][1] / q.base[q.base.length - 2][1] - 1) * 100;
          delta = '<span class="ab-small" style="color:' + (d >= 0 ? 'var(--ab-pos,#0d9488)' : 'var(--ab-neg,#e11d48)') + '">' + (d >= 0 ? '▲' : '▼') + ' ' + Math.abs(d).toFixed(2) + '% 1D</span>';
        }
        var c3 = (q && isFinite(q.cagr3)) ? '<div class="ab-small ab-muted">3Y ' + (q.cagr3 * 100).toFixed(1) + '% · σ ' + (isFinite(q.sigma) ? (q.sigma * 100).toFixed(1) + '%' : '—') + '</div>' : '<div class="ab-small ab-muted">3Y — · σ —</div>';
        cards += '<div class="ab-kpi" style="border-top:3px solid ' + mfcColor(i) + '"><div class="ab-between" style="gap:8px"><span style="display:flex;gap:8px;align-items:center;min-width:0">' + logoHtml(row.amc, mfcColor(i)) + '</span><button type="button" class="ab-btn ab-btn-sm" data-mfslot-x="' + i + '" aria-label="Remove ' + esc(row.name) + '" style="flex:none">✕</button></div><div style="font-size:13px;font-weight:600;margin-top:8px;line-height:1.35;min-height:2.7em">' + esc(row.name) + '</div>' + c3 + '<div class="ab-between" style="margin-top:6px"><strong style="font-variant-numeric:tabular-nums">' + money(row.nav, 4) + '</strong>' + delta + '</div><div class="ab-small ab-muted">NAV ' + esc(row.date) + '</div></div>';
      }
      host.innerHTML = cards;
    }
    function drawTerm() {
      var host = document.getElementById('mfChartHost'); if (!host) return;
      var funds = slotFunds().filter(function (x) { return ser(x.code); });
      if (!funds.length) {
        host.innerHTML = '<div class="ab-empty">' + (HIST ? 'No bundled NAV history for the docked schemes — add a flagship scheme or load a preset.' : 'Loading NAV history…') + '</div>';
        noteTerm(); return;
      }
      host.innerHTML = '<canvas id="mfChart" aria-label="Comparison chart" role="img"></canvas>';
      var cv = document.getElementById('mfChart'); if (!root.Chart || !cv) return;
      killChart('term');
      var col = themeColors();
      var ds = [], type = 'line', xTime = false;
      function thin(s) { var step = Math.max(1, Math.ceil(s.length / 460)); return s.filter(function (p, i) { return i % step === 0 || i === s.length - 1; }); }
      function pts(a) { return thin(a).map(function (p) { return { x: p[0], y: Math.round(p[1] * 100) / 100 }; }); }
      function days(a) { return thin(a).map(function (p) { return { x: p[0], y: Math.round(p[1] * 100) / 100 }; }); }
      if (st.mode === 'lumpsum') {
        funds.forEach(function (f, i) { var b = base100(sliceSer(ser(f.code), st.tf)); ds.push({ label: f.row.amc, data: pts(b), borderColor: mfcColor(i), backgroundColor: mfcColor(i) + '14', borderWidth: 2, pointRadius: 0, tension: .25, fill: true }); });
        xTime = true;
      } else if (st.mode === 'sip') {
        funds.forEach(function (f, i) { var s = sipBacktest(ser(f.code), 10000, st.tf); if (s) ds.push({ label: f.row.amc, data: pts(s.curve), borderColor: mfcColor(i), borderWidth: 2, pointRadius: 0, tension: .25, fill: false }); });
        var s0 = funds.length && sipBacktest(ser(funds[0].code), 10000, st.tf);
        if (s0) ds.push({ label: 'Invested (dashed)', data: days(s0.invCurve), borderColor: col.muted, borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, fill: false });
        xTime = true;
      } else if (st.mode === 'dd') {
        funds.forEach(function (f, i) { var d = maxDD(sliceSer(ser(f.code), st.tf)); ds.push({ label: f.row.amc, data: days(d.series), borderColor: '#be123c', backgroundColor: 'rgba(190,18,60,.10)', borderWidth: 1.6, pointRadius: 0, tension: .2, fill: true }); });
        xTime = true;
      } else if (st.mode === 'roll') {
        type = 'bar';
        var rdata = [], rmed = [];
        funds.forEach(function (f, i) {
          var r = rolling3y(ser(f.code));
          if (!r) return;
          rdata.push({ label: f.row.amc, data: [[+(r.min * 100).toFixed(1), +(r.max * 100).toFixed(1)]], backgroundColor: mfcColor(i) + '55', borderColor: mfcColor(i), borderWidth: 1.5, borderRadius: 6, barPercentage: .6 });
          rmed.push({ label: f.row.amc, data: [+(r.median * 100).toFixed(1)], backgroundColor: mfcColor(i), borderColor: mfcColor(i), borderWidth: 0, pointRadius: 5, type: 'line', showLine: false });
        });
        ds = rdata.concat(rmed);
      } else {
        type = 'scatter';
        funds.forEach(function (f, i) {
          var q = quantFor(f.code);
          if (q && isFinite(q.sigma) && isFinite(q.cagr)) ds.push({ label: f.row.amc, data: [{ x: +(q.sigma * 100).toFixed(1), y: +(q.cagr * 100).toFixed(1) }], backgroundColor: mfcColor(i), borderColor: mfcColor(i), pointRadius: 9, pointHoverRadius: 11 });
        });
      }
      var yTitle = { lumpsum: '₹1 lakh becomes', sip: 'SIP corpus', dd: '% below peak', roll: '3Y CAGR %', rr: 'CAGR %' }[st.mode] || '';
      charts.term = new root.Chart(cv, {
        type: type,
        data: (st.mode === 'rr' || st.mode === 'roll') ? { datasets: ds } : { datasets: ds },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'nearest', intersect: st.mode === 'rr' },
          plugins: {
            legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10.5 } } },
            tooltip: {
              callbacks: {
                title: xTime ? function (items) { return items.length ? new Date(items[0].parsed.x).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; } : undefined,
                label: function (c) {
                  if (st.mode === 'rr') return c.dataset.label + ': σ ' + c.parsed.x + '% · CAGR ' + c.parsed.y + '%';
                  if (st.mode === 'dd') return c.dataset.label + ': ' + c.parsed.y.toFixed(1) + '% below peak';
                  if (st.mode === 'roll') return c.dataset.label + ': ' + (Array.isArray(c.raw) ? c.raw[0].toFixed(1) + '%–' + c.raw[1].toFixed(1) + '%' : c.parsed.y.toFixed(1) + '% median');
                  var v = c.parsed.y;
                  return c.dataset.label + ': ' + (st.mode === 'sip' ? fmtL(v) : '₹' + Math.round(v).toLocaleString('en-IN'));
                },
              },
            },
          },
          scales: {
            x: st.mode === 'rr'
              ? { title: { display: true, text: 'Annualised volatility σ % (window)', color: col.muted, font: { size: 10.5 } }, ticks: { color: col.muted, font: { size: 10 } }, grid: { color: col.grid } }
              : st.mode === 'roll'
                ? { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }
                : { type: 'linear', ticks: { color: col.muted, maxTicksLimit: 9, font: { size: 9.5 }, callback: function (v) { return new Date(v).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }); } }, grid: { display: false } },
            y: { title: { display: !!yTitle, text: yTitle, color: col.muted, font: { size: 10.5 } }, ticks: { color: col.muted, font: { size: 10 }, callback: function (v) { if (st.mode === 'lumpsum' || st.mode === 'sip') return fmtL(v); if (st.mode === 'dd') return v.toFixed(0) + '%'; return v; } }, grid: { color: col.grid } },
          },
        },
      });
      noteTerm();
    }
    function noteTerm() {
      var n = document.getElementById('mfChartNote'); if (!n) return;
      n.textContent = {
        lumpsum: 'Growth of a ₹1,00,000 lumpsum invested at the start of the window, using actual NAV dates. Hover for values.',
        sip: '₹10,000 invested on the first NAV of every month of the window; XIRR annualises the real cash flows. Dashed line = amount invested.',
        dd: 'Depth below the running peak within the window — how far and how long each fund fell, and how fast it recovered.',
        roll: 'Every overlapping 3-year window in full history: bar = worst-to-best CAGR range, dot = median. Consistency beats a lucky start date.',
        rr: 'One dot per fund: annualised volatility vs CAGR over the window. Top-left = higher return for lower risk.',
      }[st.mode] || '';
    }
    function renderMatrix() {
      var host = document.getElementById('mfMatrix'); if (!host) return;
      var funds = slotFunds();
      if (!funds.length) { host.innerHTML = '<p class="ab-small ab-muted">Add funds to the dock to see the comparison matrix.</p>'; return; }
      var qmap = {};
      funds.forEach(function (f) { qmap[f.code] = quantFor(f.code); });
      function val(q, key) { return key === 'ddmax' ? (q ? q.dd.max : NaN) : q ? q[key] : NaN; }
      function bestOf(key, dir) { /* dir 1 = higher wins, -1 = lower wins */
        var best = null;
        funds.forEach(function (f) { var v = val(qmap[f.code], key); if (isFinite(v) && (!best || (dir > 0 ? v > val(qmap[best], key) : v < val(qmap[best], key)))) best = f.code; });
        return best;
      }
      function td(q, key, fmt, best) {
        var v = val(q, key);
        return '<td class="ab-right" style="font-variant-numeric:tabular-nums;white-space:nowrap">' + (isFinite(v) ? fmt(v) + (best ? ' <span class="ab-badge ab-badge-teal" style="font-size:10.5px;white-space:normal;max-width:100%">★ Best</span>' : '') : '—') + '</td>';
      }
      var rows = [];
      rows.push('<tr><td style="white-space:nowrap">Latest NAV &amp; date</td>' + funds.map(function (f) { return '<td class="ab-right" style="font-variant-numeric:tabular-nums"><strong>' + money(f.row.nav, 4) + '</strong> <span class="ab-small ab-muted">' + esc(f.row.date) + '</span></td>'; }).join('') + '</tr>');
      [['1Y CAGR', 'cagr1'], ['3Y CAGR', 'cagr3'], ['5Y CAGR', 'cagr5']].forEach(function (r) {
        var best = bestOf(r[1], 1);
        rows.push('<tr><td>' + r[0] + '</td>' + funds.map(function (f) { return td(qmap[f.code], r[1], function (v) { return (v * 100).toFixed(1) + '%'; }, best === f.code); }).join('') + '</tr>');
      });
      rows.push('<tr><td>SIP XIRR (₹10k/mo, ' + st.tf + ')</td>' + funds.map(function (f) { var q = qmap[f.code], v = q ? q.sipXirr : NaN; return '<td class="ab-right" style="font-variant-numeric:tabular-nums">' + (isFinite(v) ? (v * 100).toFixed(1) + '%' : '—') + '</td>'; }).join('') + '</tr>');
      [['Volatility σ p.a. (' + st.tf + ')', 'sigma', function (v) { return (v * 100).toFixed(1) + '%'; }, -1], ['Max drawdown (' + st.tf + ')', 'ddmax', function (v) { return v.toFixed(1) + '%'; }, 1], ['Sharpe (rf ' + MF_RF.toFixed(2) + '%, ' + st.tf + ')', 'sharpe', function (v) { return v.toFixed(2); }, 1], ['Sortino (' + st.tf + ')', 'sortino', function (v) { return v.toFixed(2); }, 1]].forEach(function (r) {
        var best = bestOf(r[1], r[3]);
        rows.push('<tr><td>' + r[0] + '</td>' + funds.map(function (f) { return td(qmap[f.code], r[1], r[2], best === f.code); }).join('') + '</tr>');
      });
      rows.push('<tr><td>3Y rolling median (full history)</td>' + funds.map(function (f) { var q = qmap[f.code], v = q && q.roll ? q.roll.median : NaN; return '<td class="ab-right" style="font-variant-numeric:tabular-nums">' + (isFinite(v) ? (v * 100).toFixed(1) + '%' : '—') + '</td>'; }).join('') + '</tr>');
      rows.push('<tr><td>Riskometer (' + st.tf + ' window, indicative)</td>' + funds.map(function (f) { var q = qmap[f.code]; return '<td style="text-align:right">' + (q && q.tier >= 0 ? riskGauge(q.tier) : '<span class="ab-small ab-muted">—</span>') + '</td>'; }).join('') + '</tr>');
      var head = '<tr><th style="min-width:200px">Metric</th>' + funds.map(function (f, i) { return '<th class="ab-right" style="min-width:130px"><span style="display:inline-flex;align-items:center;gap:6px;justify-content:flex-end">' + logoHtml(f.row.amc, mfcColor(i)) + '<span style="text-align:left;white-space:normal;min-width:90px;font-weight:600">' + esc(f.row.name) + '</span></span></th>'; }).join('') + '</tr>';
      host.innerHTML = '<table class="ab-table"><thead>' + head + '</thead><tbody>' + rows.join('') + '</tbody></table>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">σ = annualised standard deviation of daily log returns × √252. Sharpe/Sortino excess return uses the RBI repo rate (6.00%, Dec 2026). Window metrics use the selected timeframe; the rolling median uses full history. Funds without bundled history show —.</p>';
    }
    function updateDragOut() {
      var host = document.getElementById('mfDragOut'); if (!host) return;
      var m = Math.max(500, C.num(($('#mfDragAmt') || {}).value, 15000) || 15000);
      var drag = Math.min(3, Math.max(0, C.num(($('#mfDragPct') || {}).value, 1)));
      var r = Math.min(30, Math.max(1, C.num(($('#mfDragRate') || {}).value, 12)));
      var y = st.dragY, n = y * 12, i1 = r / 1200, i2 = Math.max(0.01, r - drag) / 1200;
      function fv(i) { return i === 0 ? m * n : m * ((Math.pow(1 + i, n) - 1) / i) * (1 + i); }
      var d1 = fv(i1), d2 = fv(i2), er = d1 - d2;
      var erPct = d1 > 0 ? er / d1 * 100 : 0;
      host.innerHTML =
        '<div><span>Direct plan — no trail</span><span class="ab-pos">' + fmtL(d1) + '</span></div>' +
        '<div><span>Regular plan (' + drag.toFixed(2) + '% trail)</span><span>' + fmtL(d2) + '</span></div>' +
        '<div><span>Silent erosion over ' + y + ' years</span><span class="ab-neg">−' + fmtL(er) + ' (' + erPct.toFixed(1) + '% of corpus)</span></div>';
    }
    /* ---------- Fund Compare PDF tearsheet ---------- */
    function buildComparePdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var funds = slotFunds();
      if (!funds.length) { C.toast('Add funds to the dock first'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      var d = new Date(), y = 92;
      doc.setFontSize(15); doc.text('SaralHelp - Fund Comparison Tearsheet', 40, 50);
      doc.setFontSize(9);
      doc.text('Prepared ' + d.toLocaleDateString('en-IN') + ' | NAVs from AMFI (daily sync) + bundled history (api.mfapi.in, synced ' + (HIST ? String(HIST.generated_at).slice(0, 10) : 'n/a') + ')', 40, 68);
      function ln(t, size, bold) { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size || 9.5); doc.splitTextToSize(String(t), 515).forEach(function (a) { if (y > 790) { doc.addPage(); y = 46; } doc.text(a, 40, y); y += (size || 9.5) > 9 ? 13 : 11; }); }
      ln('Schemes compared', 11, true);
      funds.forEach(function (f, i) { ln((i + 1) + '. ' + f.row.name + ' - ' + f.row.amc + ' | ' + f.row.cat + ' | NAV ' + f.row.nav.toFixed(4) + ' (' + f.row.date + ')'); });
      y += 6;
      ln('Quant matrix (' + st.tf + ' window where applicable; rf = RBI repo 6.00%)', 11, true);
      funds.forEach(function (f) {
        var q = quantFor(f.code);
        if (!q) { ln(f.row.name + ': NAV-history metrics not bundled for this scheme.'); return; }
        if (y > 700) { doc.addPage(); y = 46; }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(f.row.amc + ' - ' + f.row.name, 40, y); y += 13;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
        [
          'CAGR 1Y ' + (q.cagr1 * 100).toFixed(1) + '% | 3Y ' + (q.cagr3 * 100).toFixed(1) + '% | 5Y ' + (q.cagr5 * 100).toFixed(1) + '% | ' + st.tf + ' ' + (q.cagr * 100).toFixed(1) + '%',
          'SIP XIRR (Rs10k/mo, ' + st.tf + ') ' + (isFinite(q.sipXirr) ? (q.sipXirr * 100).toFixed(1) + '%' : 'n/a') + ' | invested ' + (q.sip ? 'Rs ' + Math.round(q.sip.invested).toLocaleString('en-IN') : 'n/a') + ' -> ' + (q.sip ? 'Rs ' + Math.round(q.sip.value).toLocaleString('en-IN') : 'n/a'),
          'Volatility ' + (q.sigma * 100).toFixed(1) + '% | Max DD ' + q.dd.max.toFixed(1) + '% | Sharpe ' + q.sharpe.toFixed(2) + ' | Sortino ' + (isFinite(q.sortino) ? q.sortino.toFixed(2) : 'n/a'),
          '3Y rolling median ' + (q.roll ? (q.roll.median * 100).toFixed(1) + '%' : 'n/a') + ' (min ' + (q.roll ? (q.roll.min * 100).toFixed(1) : 'n/a') + ', max ' + (q.roll ? (q.roll.max * 100).toFixed(1) : 'n/a') + ', windows >12%: ' + (q.roll ? q.roll.pct12.toFixed(0) : 'n/a') + '%)',
        ].forEach(function (t) { ln(t, 9); });
        y += 4;
      });
      y += 6;
      ln('FY 2026-27 tax (equity-oriented funds): STCG 20% within 12 months; LTCG 12.5% above Rs 1.25 lakh/year after 12 months (+4% cess). Debt-fund gains at slab rate.', 9);
      ln('Metrics are computed in-browser from realised NAVs (sigma = annualised daily log-return standard deviation; Sharpe/Sortino excess return vs repo). The Riskometer tier shown on the web page is volatility-derived and indicative - the official Riskometer is set by each AMC. Past performance does not guarantee future returns. This tearsheet is not investment advice or a solicitation.', 8.5);
      doc.save('saralhelp-fund-compare.pdf');
      C.toast('Comparison tearsheet downloaded');
    }
    function refreshQuant() {
      renderDock();
      drawTerm();
      renderMatrix();
    }


    // ---------- SIP & XIRR calculators ----------
    function calcHtml(kind) {
      if (kind === 'sip') return '<div class="ab-tool-grid"><div class="ab-field"><label for="mfSipM">Monthly investment (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfSipM" type="number" min="100" step="500" value="10000"></div></div><div class="ab-field"><label for="mfSipR">Expected return (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="mfSipR" type="number" min="0" step="0.5" value="12"><span class="ab-suffix">%</span></div></div><div class="ab-field"><label for="mfSipY">Period (years)</label><div class="ab-input-group"><input class="ab-input" id="mfSipY" type="number" min="0.5" max="50" step="1" value="10"><span class="ab-suffix">yrs</span></div></div></div><div id="mfCalcOut" class="ab-result-rows" style="margin-top:12px"></div>';
      if (kind === 'stepup') return '<div class="ab-tool-grid"><div class="ab-field"><label for="mfSuM">Starting monthly SIP (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfSuM" type="number" min="100" step="500" value="10000"></div></div><div class="ab-field"><label for="mfSuStep">Annual step-up (%)</label><div class="ab-input-group"><input class="ab-input" id="mfSuStep" type="number" min="0" max="50" step="1" value="10"><span class="ab-suffix">%</span></div></div><div class="ab-field"><label for="mfSuR">Expected return (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="mfSuR" type="number" min="0" step="0.5" value="12"><span class="ab-suffix">%</span></div></div><div class="ab-field"><label for="mfSuY">Period (years)</label><div class="ab-input-group"><input class="ab-input" id="mfSuY" type="number" min="1" max="40" step="1" value="10"><span class="ab-suffix">yrs</span></div></div></div><div id="mfCalcOut" class="ab-result-rows" style="margin-top:12px"></div>';
      if (kind === 'lumpsum') return '<div class="ab-tool-grid"><div class="ab-field"><label for="mfLsP">Lumpsum investment (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfLsP" type="number" min="500" step="5000" value="500000"></div></div><div class="ab-field"><label for="mfLsR">Expected return (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="mfLsR" type="number" min="0" step="0.5" value="12"><span class="ab-suffix">%</span></div></div><div class="ab-field"><label for="mfLsY">Period (years)</label><div class="ab-input-group"><input class="ab-input" id="mfLsY" type="number" min="0.5" max="50" step="1" value="10"><span class="ab-suffix">yrs</span></div></div></div><div id="mfCalcOut" class="ab-result-rows" style="margin-top:12px"></div>';
      if (kind === 'swp') return '<div class="ab-tool-grid"><div class="ab-field"><label for="mfSwC">Starting corpus (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfSwC" type="number" min="10000" step="50000" value="1000000"></div></div><div class="ab-field"><label for="mfSwW">Monthly withdrawal (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfSwW" type="number" min="500" step="1000" value="8000"></div></div><div class="ab-field"><label for="mfSwR">Expected return (% p.a.)</label><div class="ab-input-group"><input class="ab-input" id="mfSwR" type="number" min="0" step="0.5" value="9"><span class="ab-suffix">%</span></div></div><div class="ab-field"><label for="mfSwY">Period (years)</label><div class="ab-input-group"><input class="ab-input" id="mfSwY" type="number" min="1" max="50" step="1" value="15"><span class="ab-suffix">yrs</span></div></div></div><div id="mfCalcOut" class="ab-result-rows" style="margin-top:12px"></div>';
      return '<div class="ab-tool-grid"><div class="ab-field"><label for="mfXm">Monthly SIP invested (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfXm" type="number" min="100" step="500" value="10000"></div></div><div class="ab-field"><label for="mfXv">Current value (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="mfXv" type="number" min="100" step="1000" value="2400000"></div></div><div class="ab-field"><label for="mfXy">Invested for (years)</label><div class="ab-input-group"><input class="ab-input" id="mfXy" type="number" min="0.5" max="50" step="1" value="10"><span class="ab-suffix">yrs</span></div></div></div><div id="mfCalcOut" class="ab-result-rows" style="margin-top:12px"></div>';
    }
    function renderCalc() {
      var b = $('#mfBody');
      b.innerHTML = '<div class="ab-card"><div class="ab-tooltabs" role="tablist" aria-label="Mutual fund calculators" style="max-width:560px">' + [['sip', 'SIP'], ['stepup', 'Step-Up SIP'], ['lumpsum', 'Lumpsum'], ['swp', 'SWP'], ['xirr', 'XIRR']].map(function (t) { return '<button class="ab-tooltab" type="button" role="tab" data-mfcalc="' + t[0] + '" aria-selected="' + (st.calc === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div><div style="margin-top:14px">' + calcHtml(st.calc) + '</div><p class="ab-small ab-muted" id="mfCalcNote" style="margin-top:10px"></p></div>';
      if (st.calc === 'sip') $('#mfCalcNote').textContent = 'Assumes the same monthly instalment at the start of each month and a constant annual return, compounded monthly. Illustrative only; actual returns vary.';
      else if (st.calc === 'stepup') $('#mfCalcNote').textContent = 'Increases your monthly SIP by the chosen % at the start of each year; each instalment then compounds monthly at the expected annual return.';
      else if (st.calc === 'lumpsum') $('#mfCalcNote').textContent = 'One-time investment compounded annually at a constant expected return.';
      else if (st.calc === 'swp') $('#mfCalcNote').textContent = 'Withdrawals happen at the end of each month after the portfolio grows at the expected monthly rate; shows how long the corpus lasts.';
      else $('#mfCalcNote').textContent = 'XIRR (annualised irregular cash-flow return) solved from monthly SIP outflows and the current value as the final inflow.';
      runCalc();
    }
    function out(rows) { $('#mfCalcOut').innerHTML = rows.map(function (r) { return '<div><span>' + r[0] + '</span><span class="' + (r[2] || '') + '">' + r[1] + '</span></div>'; }).join(''); }
    function runCalc() {
      if (!$('#mfCalcOut')) return;
      var k = st.calc, fv, invested, gain, i, months;
      if (k === 'sip') { var m = C.num($('#mfSipM').value), r = C.num($('#mfSipR').value), y = C.num($('#mfSipY').value); months = Math.round(y * 12); i = r / 1200; fv = !(m > 0 && y > 0 && r >= 0) ? NaN : i === 0 ? m * months : m * ((Math.pow(1 + i, months) - 1) / i) * (1 + i); invested = m * months; out([['Estimated future value', money(fv), 'ab-pos'], ['Amount invested', money(invested)], ['Estimated gain', money(fv - invested), 'ab-pos']]); }
      else if (k === 'stepup') { var m2 = C.num($('#mfSuM').value), step = C.num($('#mfSuStep').value), r2 = C.num($('#mfSuR').value), y2 = Math.round(C.num($('#mfSuY').value)); if (!(m2 > 0 && y2 > 0 && r2 >= 0 && step >= 0)) { out([['Enter valid inputs', '—']]); return; } var bal = 0, inv = 0, rate = r2 / 1200; for (var yr = 0; yr < y2; yr++) { var inst = m2 * Math.pow(1 + step / 100, yr); for (var mo = 0; mo < 12; mo++) { bal = (bal + inst) * (1 + rate); inv += inst; } } out([['Estimated future value', money(bal), 'ab-pos'], ['Total invested', money(inv)], ['Estimated gain', money(bal - inv), 'ab-pos']]); }
      else if (k === 'lumpsum') { var p = C.num($('#mfLsP').value), r3 = C.num($('#mfLsR').value), y3 = C.num($('#mfLsY').value); var v = (p > 0 && y3 > 0 && r3 >= 0) ? p * Math.pow(1 + r3 / 100, y3) : NaN; out([['Estimated future value', money(v), 'ab-pos'], ['Amount invested', money(p)], ['Estimated gain', money(v - p), 'ab-pos']]); }
      else if (k === 'swp') { var corpus = C.num($('#mfSwC').value), w = C.num($('#mfSwW').value), r4 = C.num($('#mfSwR').value), y4 = Math.round(C.num($('#mfSwY').value)); if (!(corpus > 0 && w > 0 && y4 > 0 && r4 >= 0)) { out([['Enter valid inputs', '—']]); return; } var cr = r4 / 1200, bal2 = corpus, mth = 0, totalW = 0; for (mth = 0; mth < y4 * 12; mth++) { bal2 = bal2 * (1 + cr); if (bal2 < w) break; bal2 -= w; totalW += w; } out([['Corpus lasts', (mth >= y4 * 12 ? y4 + ' years (full period)' : mth + ' months'), mth >= y4 * 12 ? 'ab-pos' : 'ab-neg'], ['Remaining corpus', money(Math.max(0, bal2))], ['Total withdrawn', money(totalW)]]); }
      else { var xm = C.num($('#mfXm').value), xv = C.num($('#mfXv').value), xy = C.num($('#mfXy').value); var n = Math.round(xy * 12); if (!(xm > 0 && xv > 0 && n >= 1)) { out([['Enter valid inputs', '—']]); return; } function npv(rateAnnual) { var r = rateAnnual, sum = 0; for (var t = 0; t < n; t++) sum -= xm / Math.pow(1 + r, t / 12); sum += xv / Math.pow(1 + r, n / 12); return sum; } var lo = -0.5, hi = 10, fLo = npv(lo); for (var it = 0; it < 100; it++) { var mid = (lo + hi) / 2, fMid = npv(mid); if ((fLo < 0) === (fMid < 0)) { lo = mid; fLo = fMid; } else hi = mid; } var xr = ((lo + hi) / 2) * 100; out([['XIRR (annualised)', pct(xr, 2), xr >= 0 ? 'ab-pos' : 'ab-neg'], ['Total invested', money(xm * n)], ['Current value', money(xv)], ['Absolute gain', money(xv - xm * n), xv >= xm * n ? 'ab-pos' : 'ab-neg']]); }
    }

    // ---------- Top Categories ----------
    function renderCategories() {
      var b = $('#mfBody');
      var cats = []; data.rows.forEach(function (r) { if (cats.indexOf(r.cat) < 0) cats.push(r.cat); });
      var q = st.catQ.trim().toLowerCase();
      var list = data.rows.filter(function (r) { return (st.cat === 'all' || r.cat === st.cat) && (!q || (r.name + ' ' + r.amc).toLowerCase().indexOf(q) > -1); });
      var per = 10, pages = Math.max(1, Math.ceil(list.length / per)); st.page = Math.min(st.page, pages);
      var slice = list.slice((st.page - 1) * per, st.page * per);
      b.innerHTML = '<div class="ab-card"><div class="ab-row"><div class="ab-pills">' + [['all', 'All (' + data.rows.length + ')']].concat(cats.map(function (c) { return [c, c]; })).map(function (x) { return '<button class="ab-pill" type="button" data-mfcat="' + esc(x[0]) + '" aria-pressed="' + (st.cat === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div></div><div class="ab-row" style="margin-top:10px"><input class="ab-input" id="mfCatSearch" type="search" placeholder="Search inside category or AMC…" value="' + esc(st.catQ) + '" aria-label="Search schemes in category" style="max-width:360px"><span class="ab-badge ab-badge-neutral">' + list.length + ' schemes</span></div>' +
        '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table"><thead><tr><th>Scheme</th><th>AMC</th><th>Category</th><th>Plan / Option</th><th class="ab-right">Latest NAV</th><th>Date</th></tr></thead><tbody>' + slice.map(function (r) { return '<tr><td class="ab-wrap" style="white-space:normal;min-width:220px">' + esc(r.name) + '</td><td>' + esc(r.amc) + '</td><td>' + esc(r.cat) + '</td><td>' + esc(r.plan + ' · ' + r.option) + '</td><td class="ab-right"><strong>' + money(r.nav, 4) + '</strong></td><td>' + esc(r.date) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="ab-pager" id="mfCatPager"></div><p class="ab-disclaimer">Schemes are grouped by SEBI-style category inferred from the AMFI scheme name; alphabetical, not ranked as recommendations. Latest NAV only — past returns need NAV history.</p></div>';
      var pager = $('#mfCatPager');
      function btn(label, page, cur, dis) { var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = label; if (cur) bt.setAttribute('aria-current', 'page'); bt.disabled = !!dis; if (!dis && page !== st.page) bt.addEventListener('click', function () { st.page = page; renderCategories(); }); pager.appendChild(bt); }
      btn('Prev', st.page - 1, false, st.page <= 1);
      for (var p = 1; p <= pages; p++) { if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) btn(String(p), p, p === st.page, false); else if (p === 2 || p === pages - 1) { var sp = document.createElement('span'); sp.className = 'ab-muted'; sp.textContent = '…'; pager.appendChild(sp); } }
      btn('Next', st.page + 1, false, st.page >= pages);
    }

    // ---------- AMC Directory ----------
    function amcIndex() {
      var map = {};
      data.rows.forEach(function (r) { var m = map[r.amc] || (map[r.amc] = { name: r.amc, count: 0, cats: {}, schemes: [] }); m.count++; m.cats[r.cat] = (m.cats[r.cat] || 0) + 1; m.schemes.push(r); });
      return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.count - a.count; });
    }
    function renderAmcs() {
      var b = $('#mfBody'); var amcs = amcIndex(); var q = st.amcQ.trim().toLowerCase();
      var list = amcs.filter(function (a) { return !q || a.name.toLowerCase().indexOf(q) > -1; });
      b.innerHTML = '<div class="ab-card"><div class="ab-row"><input class="ab-input" id="mfAmcSearch" type="search" placeholder="Search fund house (e.g. HDFC, Nippon, Parag Parikh)" value="' + esc(st.amcQ) + '" aria-label="Search AMCs" style="max-width:380px"><span class="ab-badge ab-badge-neutral">' + list.length + ' fund houses · ' + data.rows.length + ' schemes</span></div></div>' +
        '<div class="ab-bank-grid" style="margin-top:12px">' + list.map(function (a) {
          var topCats = Object.keys(a.cats).sort(function (x, y) { return a.cats[y] - a.cats[x]; }).slice(0, 3);
          return '<button type="button" class="ab-bank-card" data-mfamc="' + esc(a.name) + '"><span class="bl" aria-hidden="true" style="--bl-size:40px;--bl-color:#0f766e;color:#fff"><span class="bl-mono">' + esc(a.name.split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase()) + '</span></span><div class="ab-bank-card-body"><h3>' + esc(a.name) + '</h3><div class="ab-bank-card-meta">' + a.count + ' schemes in AMFI NAV list</div><div class="ab-bank-card-stats">' + topCats.map(function (c) { return '<span class="ab-badge ab-badge-neutral">' + esc(c) + ' · ' + a.cats[c] + '</span>'; }).join('') + '</div></div></button>';
        }).join('') + '</div><p class="ab-disclaimer">Fund houses are derived from scheme names in the live AMFI NAV list; click a fund house to see its schemes and latest NAV.</p>';
    }
    function openAmc(name) {
      var amc = amcIndex().filter(function (a) { return a.name === name; })[0]; if (!amc) return;
      var schemes = amc.schemes.slice(0, 120);
      var html = '<dl class="ab-dl"><dt>Fund house</dt><dd>' + esc(amc.name) + '</dd><dt>Schemes in list</dt><dd>' + amc.count + '</dd></dl>' +
        '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table"><thead><tr><th>Scheme</th><th class="ab-right">NAV</th><th>Date</th></tr></thead><tbody>' + schemes.map(function (r) { return '<tr><td class="ab-wrap" style="white-space:normal;min-width:190px">' + esc(r.name) + '<br><span class="ab-small ab-muted">' + esc(r.plan + ' · ' + r.option) + '</span></td><td class="ab-right">' + money(r.nav, 4) + '</td><td>' + esc(r.date) + '</td></tr>'; }).join('') + '</tbody></table></div>' + (amc.count > 120 ? '<p class="ab-small ab-muted" style="margin-top:8px">Showing first 120 schemes; use Fund Compare search to find any of the ' + amc.count + '.</p>' : '');
      C.openDrawer(el, C.drawerShell(amc.name, html, 'AMC · AMFI NAV list'));
      C.wireCloseButtons(el);
    }

    function renderSub(sub) {
      active = sub;
      var titles = { 'fund-compare': ['Fund Compare', 'Search schemes, dock up to four, and read quant metrics from real NAV history.'], 'sip-xirr': ['SIP & XIRR', 'Plan investments with SIP, Step-Up SIP, lumpsum, SWP and XIRR calculators.'], 'top-categories': ['Top Categories', 'Browse schemes grouped by category from the live AMFI NAV list.'], 'amc-directory': ['AMC Directory', 'Profiles and scheme counts of Indian asset management companies.'], };
      $('#mfTitle').textContent = titles[sub][0]; $('#mfSub').textContent = titles[sub][1];
      loadedSub = {};
      if (sub === 'sip-xirr') { $('#mfBody').innerHTML = ''; renderCalc(); return; }
      withData(function () {
        $('#mfMeta').textContent = 'AMFI NAV · ' + data.meta.count + ' schemes';
        if (sub === 'fund-compare') renderCompare();
        else if (sub === 'top-categories') { st.cat = 'all'; st.page = 1; renderCategories(); }
        else renderAmcs();
      });
    }

    el.addEventListener('click', function (e) {
      var add = e.target.closest && e.target.closest('[data-mfadd]');
      if (add) { var code = add.getAttribute('data-mfadd'); if (st.slots.indexOf(code) < 0 && st.slots.length < 4) { st.slots.push(code); saveSlots(); renderResults(); refreshQuant(); } return; }
      if (e.target.id === 'mfClear') { st.slots = []; st.q = ''; var si0 = document.getElementById('mfSearch'); if (si0) si0.value = ''; saveSlots(); renderResults(); refreshQuant(); return; }
      var pr = e.target.closest && e.target.closest('[data-mfpreset]');
      if (pr) { var p = MF_PRESETS[+pr.getAttribute('data-mfpreset')]; if (p) { st.slots = p.slots.slice(); saveSlots(); renderResults(); refreshQuant(); C.toast('Loaded: ' + p.n); } return; }
      var sx = e.target.closest && e.target.closest('[data-mfslot-x]');
      if (sx) { st.slots.splice(+sx.getAttribute('data-mfslot-x'), 1); saveSlots(); refreshQuant(); return; }
      var so = e.target.closest && e.target.closest('[data-mfslot-open]');
      if (so) { var si = $('#mfSearch'); if (si) { si.focus(); si.scrollIntoView({ block: 'center' }); } return; }
      var mo = e.target.closest && e.target.closest('[data-mfmode]');
      if (mo) { var mode = mo.getAttribute('data-mfmode'); if (mode !== st.mode) { st.mode = mode; syncModes(); drawTerm(); } return; }
      var mt = e.target.closest && e.target.closest('[data-mftf]');
      if (mt) { var tf = mt.getAttribute('data-mftf'); if (tf !== st.tf) { st.tf = tf; qCache = {}; syncTf(); refreshQuant(); } return; }
      var my = e.target.closest && e.target.closest('[data-mfyears]');
      if (my) { st.dragY = +my.getAttribute('data-mfyears'); syncYears(); updateDragOut(); return; }
      if (e.target.id === 'mfPdf') { buildComparePdf(); return; }
      var mc = e.target.closest && e.target.closest('[data-mfcalc]'); if (mc) { st.calc = mc.getAttribute('data-mfcalc'); renderCalc(); return; }
      var cat = e.target.closest && e.target.closest('[data-mfcat]'); if (cat) { st.cat = cat.getAttribute('data-mfcat'); st.page = 1; renderCategories(); return; }
      var amc = e.target.closest && e.target.closest('[data-mfamc]'); if (amc) { openAmc(amc.getAttribute('data-mfamc')); return; }
      if (e.target.closest && e.target.closest('[data-ab-close]')) { C.closeOverlay(); return; }
    });
    el.addEventListener('input', function (e) {
      if (e.target.id === 'mfSearch') { st.q = e.target.value; renderResults(); }
      else if (e.target.id === 'mfCatSearch') { st.catQ = e.target.value; st.page = 1; renderCategories(); var a = document.getElementById('mfCatSearch'); if (a) { a.focus(); try { a.setSelectionRange(a.value.length, a.value.length); } catch (err) {} } }
      else if (e.target.id === 'mfAmcSearch') { st.amcQ = e.target.value; renderAmcs(); var b = document.getElementById('mfAmcSearch'); if (b) { b.focus(); try { b.setSelectionRange(b.value.length, b.value.length); } catch (err) {} } }
      else if (/^mfDrag/.test(e.target.id)) updateDragOut();
      else if (e.target.id === 'mfDgOnly') renderResults();
      else if (/^mf(Sip|Su|Ls|Sw|X)/.test(e.target.id)) runCalc();
    });

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K') && active === 'fund-compare') {
        var si = $('#mfSearch');
        if (si) { e.preventDefault(); si.focus(); if (si.select) si.select(); }
      }
    });
    function show(sub) { renderSub(sub || 'fund-compare'); }
    root.SHDashboards.mf.show = show;
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'mutual-funds') renderSub(e.detail.sub || 'fund-compare'); });
  }
  root.SHDashboards.mf = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
