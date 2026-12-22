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


    // ---------- SIP & XIRR — 7-tool wealth workbench (v8) ----------
    /* Indian MF compounding convention (monthly rate R/1200, instalments at month start);
       step-up applied at the start of every 13th instalment. FY 2026-27 equity MF tax:
       STCG 20% (<= 12 months), LTCG 12.5% above Rs 1.25L/FY (> 12 months), +4% cess;
       debt / non-equity gains at slab (post-Apr-2023 purchases). Harvesting the full
       Rs 1.25L LTCG exemption each FY saves 12.5% x 1.25L x 1.04 = Rs 16,250/yr. */
    var SX_TOOLS = [['sip', 'SIP Studio'], ['goal', 'Goal Planner'], ['swp', 'SWP Simulator'], ['xirr', 'XIRR'], ['delay', 'Cost of Delay'], ['tax', 'Tax Harvester'], ['drag', 'Direct vs Regular']];
    var SX_CHIPS = [
      [5000, 0, 12, 15, '₹5k/mo Starter'],
      [15000, 10, 12, 20, '₹15k + 10% Step-Up'],
      [25000, 0, 12, 20, '₹25k/mo Crorepati'],
      [50000, 5, 12, 25, '₹50k/mo FIRE'],
    ];
    var SX_XR_KEY = 'sh-mf-xirr-v8', SX_GOAL_KEY = 'sh-mf-goal-v8';
    var SX_INFL = 6; /* default inflation for real value */
    function sxToday() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function fvSip(m, stepPct, rAnnual, years) {
      var i = rAnnual / 1200, n = Math.round(years * 12), bal = 0, inv = 0, inst = m, sched = [];
      for (var k = 1; k <= n; k++) {
        bal = (bal + inst) * (1 + i);
        inv += inst;
        if (k % 12 === 0) { sched.push([k / 12, inv, bal]); inst *= 1 + stepPct / 100; }
      }
      return { inv: inv, fv: bal, sched: sched };
    }
    function swpRun(corpus, w, rAnnual, wInfPct) {
      var i = rAnnual / 1200, bal = corpus, wd = w, total = 0, curve = [], k, end = 1200;
      for (k = 1; k <= end; k++) {
        bal = bal * (1 + i) - wd;
        total += wd;
        curve.push([k, Math.max(0, bal)]);
        if (bal <= 0) break;
        if (k % 12 === 0) wd *= 1 + wInfPct / 100;
      }
      return { months: bal > 0 ? end : k, curve: curve, total: total, final: Math.max(0, bal), perpetual: bal > 0, lastWd: wd };
    }
    /* Newton-Raphson XIRR with analytic derivative; bisection fallback when NR fails to converge. */
    function xirrNR(flows) {
      if (!flows || flows.length < 2) return NaN;
      var t0 = flows[0].d, yr = 365.25 * 864e5;
      function npv(r) { var s = 0; for (var i = 0; i < flows.length; i++) s += flows[i].a / Math.pow(1 + r, (flows[i].d - t0) / yr); return s; }
      function dnpv(r) { var s = 0; for (var i = 0; i < flows.length; i++) { var y = (flows[i].d - t0) / yr; s += flows[i].a * (-y) / Math.pow(1 + r, y + 1); } return s; }
      var scale = 0, i;
      for (i = 0; i < flows.length; i++) scale += Math.abs(flows[i].a);
      if (!(scale > 0)) return NaN;
      var r = 0.12, conv = false;
      for (var it = 0; it < 60; it++) {
        var f = npv(r), d = dnpv(r);
        if (!isFinite(f) || !isFinite(d) || !d) break;
        var nr = r - f / d;
        if (!isFinite(nr) || nr <= -0.9999) break;
        r = nr; conv = true;
        if (Math.abs(npv(r)) < scale * 1e-9) break;
      }
      if (!conv || !isFinite(r) || Math.abs(npv(r)) > scale * 1e-6) {
        var lo = -0.9, hi = 10;
        if (!(npv(lo) * npv(hi) < 0)) return NaN;
        for (var b = 0; b < 120; b++) { var mid = (lo + hi) / 2; if (npv(mid) > 0) lo = mid; else hi = mid; }
        r = (lo + hi) / 2;
      }
      return r;
    }
    function loadXr() {
      if (st.xr) return;
      try {
        var raw = JSON.parse(localStorage.getItem(SX_XR_KEY) || 'null');
        if (Array.isArray(raw) && raw.length && raw.every(function (r) { return r && typeof r.d === 'string' && isFinite(+r.a); })) {
          st.xr = raw.slice(0, 30).map(function (r) { return { d: String(r.d).slice(0, 10), a: +r.a }; });
          return;
        }
      } catch (e) {}
      st.xr = [
        { d: '2023-01-15', a: -200000 },
        { d: '2023-08-10', a: -150000 },
        { d: '2024-03-01', a: -300000 },
        { d: '2024-09-20', a: 50000 },
        { d: sxToday(), a: 1200000 },
      ];
    }
    function saveXr() { try { localStorage.setItem(SX_XR_KEY, JSON.stringify(st.xr)); } catch (e) {} }
    function saveGoal() {
      try { localStorage.setItem(SX_GOAL_KEY, JSON.stringify({ t: C.num($('#sxGt').value), y: C.num($('#sxGy').value), r: C.num($('#sxGr').value), s: C.num($('#sxGs').value), infl: !!($('#sxGinfl') || {}).checked })); } catch (e) {}
    }
    function sxSlider(id, label, min, max, step, val, suffix, cur) {
      return '<div class="ab-field"><label for="' + id + '">' + label + '</label><div class="ab-input-group">' +
        '<input type="range" id="' + id + 'R" data-sx="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" style="flex:1 1 100%;min-height:44px;accent-color:var(--ab-indigo,#4f46e5)" aria-label="' + label + ' (slider)">' +
        (cur ? '<span class="ab-prefix">' + cur + '</span>' : '') +
        '<input class="ab-input" id="' + id + '" type="number" data-sx="' + id + 'R" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" style="max-width:120px" aria-label="' + label + '">' +
        (suffix ? '<span class="ab-suffix">' + suffix + '</span>' : '') + '</div></div>';
    }
    function sxKpis(rows) {
      return '<div class="ab-kpis" style="margin-top:12px">' + rows.map(function (r) {
        return '<div class="ab-kpi"><span class="ab-small ab-muted" style="display:block">' + r[0] + '</span><strong style="display:block;margin-top:6px;font-size:16px;font-variant-numeric:tabular-nums;color:' + (r[2] === 'pos' ? 'var(--ab-pos,#0d9488)' : r[2] === 'neg' ? 'var(--ab-neg,#e11d48)' : 'inherit') + '">' + r[1] + '</strong></div>';
      }).join('') + '</div>';
    }
    function sxOut(rows) {
      return '<div class="ab-result-rows" style="margin-top:12px">' + rows.map(function (r) {
        return '<div><span>' + r[0] + '</span><span class="' + (r[2] || '') + '" style="font-variant-numeric:tabular-nums">' + r[1] + '</span></div>';
      }).join('') + '</div>';
    }
    function sxSyncTabs() { el.querySelectorAll('[data-sxtool]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-sxtool') === st.calc)); }); }
    function renderSxTools() {
      killAll();
      loadXr();
      if (!SX_TOOLS.some(function (t) { return t[0] === st.calc; })) st.calc = 'sip';
      $('#mfBody').innerHTML =
        '<div class="ab-card"><div class="ab-tooltabs" role="tablist" aria-label="Wealth workbench tools" style="max-width:100%">' + SX_TOOLS.map(function (t) {
          return '<button class="ab-tooltab" type="button" role="tab" data-sxtool="' + t[0] + '" aria-selected="' + (st.calc === t[0]) + '">' + t[1] + '</button>';
        }).join('') + '</div><div id="sxTool" style="margin-top:14px"></div></div>' +
        '<script type="application/ld+json">' + JSON.stringify(sxLd()) + '</' + 'script>' +
        '<p class="ab-disclaimer">All figures are computed in your browser from your own assumptions — nothing is sent anywhere. Monthly compounding uses the Indian mutual-fund convention (rate ÷ 12, instalments at the start of each month); step-up applies from the start of the next year. Equity-fund tax follows FY 2026-27 rules: STCG 20% within 12 months, LTCG 12.5% above ₹1.25 lakh a year (+4% cess), debt and non-equity gains at slab. Illustrative only — actual returns, expense ratios and taxes vary; not investment advice.</p>';
      renderSxTool();
    }
    function sxChartHtml(note) {
      return '<div class="ab-chart" style="height:300px;margin-top:12px" id="sxChartHost"><div class="ab-skel" style="height:280px"></div></div>' + (note ? '<p class="ab-small ab-muted" id="sxNote" style="margin-top:8px">' + note + '</p>' : '');
    }
    function renderSxTool() {
      var t = $('#sxTool'); if (!t) return;
      var html = { sip: htmlSip, goal: htmlGoal, swp: htmlSwp, xirr: htmlXirr, delay: htmlDelay, tax: htmlTax, drag: htmlDrag }[st.calc] || htmlSip;
      t.innerHTML = html();
      if (st.calc === 'xirr') renderXrRows();
      updSx();
    }
    function sxCol() { var cs = getComputedStyle(el); function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; } return { text: v('--ab-text', '#111827'), muted: v('--ab-muted', '#64748B'), grid: v('--ab-border', '#E2E8F0') }; }
    function sxDraw(datasets, opts, type) {
      var host = document.getElementById('sxChartHost'); if (!host) return;
      host.innerHTML = '<canvas id="sxChart" role="img" aria-label="Projection chart"></canvas>';
      var cv = document.getElementById('sxChart'); if (!root.Chart || !cv) return;
      killChart('sx' + st.calc);
      var col = sxCol();
      charts['sx' + st.calc] = new root.Chart(cv, {
        type: type || 'line',
        data: { labels: opts.labels || [], datasets: datasets },
        options: {
          responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10.5 } } },
            tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + (opts.pct ? c.parsed.y.toFixed(2) + '%' : fmtL(c.parsed.y)); } } },
          },
          scales: {
            x: { ticks: { color: col.muted, maxTicksLimit: opts.pct ? 8 : 12, font: { size: 9.5 }, callback: function (v, i) { var l = opts.labels; if (!l) return v; return (opts.pct ? l[i] : (opts.longAxis ? l[i] : 'Y' + l[i])); } }, grid: { display: false } },
            y: { ticks: { color: col.muted, font: { size: 10 }, callback: function (v) { return opts.pct ? v.toFixed(0) : fmtL(v); } }, grid: { color: col.grid } },
          },
        },
      });
    }
    function sxLd() {
      return { '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebApplication', name: 'SaralHelp SIP & XIRR Wealth Workbench', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Seven free calculators for Indian mutual funds: SIP with annual step-up and inflation-adjusted real value, reverse-SIP goal planner, SWP longevity simulator, dated-cashflow Newton-Raphson XIRR, cost of delay, FY 2026-27 LTCG tax harvester and Direct-vs-Regular expense-ratio drag — all computed in the browser.' },
        { '@type': 'FinancialProduct', name: 'SaralHelp SIP & XIRR Workbench', description: 'Free browser-side planning tools for Indian mutual fund investors; no recommendation, ranking or investment advice.', provider: { '@type': 'Organization', name: 'SaralHelp' } },
        { '@type': 'FAQPage', mainEntity: [
          { '@type': 'Question', name: 'How does a step-up SIP change my corpus?', acceptedAnswer: { '@type': 'Answer', text: 'A step-up SIP raises your monthly instalment by a fixed percentage every year — for example 10% more each January. Because each year\u2019s instalments compound for the full remaining horizon, even a 5-10% annual increase typically lifts the final corpus by 30-60% over 15-20 years versus a flat SIP. The SIP Studio here applies the increase at the start of the next year and compounds monthly at your assumed return.' } },
          { '@type': 'Question', name: 'What is XIRR and how is it solved?', acceptedAnswer: { '@type': 'Answer', text: 'XIRR is the single annualised rate that makes all your dated cashflows — investments as outflows, withdrawals and the current value as inflows — net to zero. Mathematically it solves sum of CF_i / (1+r)^t_i = 0 for irregularly dated flows. This workbench uses the Newton-Raphson method on the NPV curve (with an analytic derivative), falling back to bisection only if the curve is non-monotonic, so the answer converges to machine precision on realistic cashflows.' } },
          { '@type': 'Question', name: 'When does an SWP become perpetual?', acceptedAnswer: { '@type': 'Answer', text: 'An SWP never depletes the corpus while the monthly withdrawal stays below the monthly growth. If your assumed return is 9% and you withdraw less than the corpus earns each month, the balance keeps growing despite withdrawals — the simulator marks that as perpetual. Withdrawing more than growth, or adding an annual inflation step-up on the withdrawal, shortens the runway; the curve shows the exact depletion month.' } },
          { '@type': 'Question', name: 'How does LTCG harvesting save tax on mutual funds?', acceptedAnswer: { '@type': 'Answer', text: 'For FY 2026-27, long-term gains on equity mutual funds up to ₹1.25 lakh per financial year are exempt, and the balance above that is taxed at 12.5% plus 4% cess. Realising up to ₹1.25 lakh of gains every March and immediately reinvesting resets your holding without leaving the market, so the exemption is used every year instead of once at the end — saving 12.5% × ₹1.25L × 1.04 = ₹16,250 per year, legally.' } },
          { '@type': 'Question', name: 'Why does the Regular plan cost so much over decades?', acceptedAnswer: { '@type': 'Answer', text: 'Regular plans carry a higher expense ratio than Direct plans for the identical portfolio — commonly around 1-1.2 percentage points more per year. That gap compounds against you every month, so over 20-25 years a SIP can lose 10-18% of its final corpus to distribution commissions. The Direct-vs-Regular tool lets you set both TERs and see the exact rupee gap and erosion percentage on your own SIP.' } },
        ] },
      ] };
    }
    function htmlSip() {
      var r0 = st.sxRate || 12;
      return '<div class="ab-between" style="flex-wrap:wrap;gap:8px"><h3 class="ab-card-title" style="margin:0">SIP & Step-Up Studio</h3><div class="ab-pills" role="group" aria-label="Quick goals">' + SX_CHIPS.map(function (c, i) { return '<button type="button" class="ab-pill" data-sxchip="' + i + '">' + c[4] + '</button>'; }).join('') + '</div></div>' +
        '<div class="ab-grid-2" style="margin-top:12px;align-items:start"><div class="ab-card" style="margin:0;display:grid;gap:10px">' +
        sxSlider('sxM', 'Monthly SIP', 500, 500000, 500, 15000, '₹') +
        sxSlider('sxS', 'Annual step-up', 0, 25, 1, 10, '%') +
        sxSlider('sxR', 'Expected return', 6, 24, 0.5, r0, '%') +
        sxSlider('sxY', 'Tenure', 1, 35, 1, 20, 'yrs') +
        sxSlider('sxF', 'Inflation (for real value)', 0, 15, 0.5, SX_INFL, '%') +
        '<label class="ab-small" style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="sxReal" checked> Show real (today\u2019s-money) value</label>' +
        '<button class="ab-btn ab-btn-sm" type="button" id="sxPdf" style="margin-top:4px">Download Wealth Plan (PDF)</button></div>' +
        '<div><div id="sxOut"></div>' + sxChartHtml('Stacked: invested principal and wealth gained each year. Dashed line = real purchasing power at today\u2019s money (inflation slider).') + '<details style="margin-top:12px"><summary class="ab-small" style="cursor:pointer;font-weight:600">Year-by-year milestones</summary><div class="ab-table-wrap" style="margin-top:10px" id="sxSched"></div></details></div></div>';
    }
    function htmlGoal() {
      return '<h3 class="ab-card-title" style="margin:0">Goal Planner — reverse-SIP solver</h3><div class="ab-grid-2" style="margin-top:12px;align-items:start"><div class="ab-card" style="margin:0;display:grid;gap:10px">' +
        sxSlider('sxGt', 'Target corpus', 1000000, 100000000, 500000, 10000000, '₹') +
        sxSlider('sxGy', 'Years to goal', 1, 35, 1, 15, 'yrs') +
        sxSlider('sxGr', 'Expected return', 6, 24, 0.5, 12, '%') +
        sxSlider('sxGs', 'Annual step-up on SIP', 0, 25, 1, 0, '%') +
        '<label class="ab-small" style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="sxGinfl"> Target is in today\u2019s money (inflate at ' + SX_INFL + '%/yr)</label></div>' +
        '<div><div id="sxOut"></div>' + sxChartHtml('Projected corpus from the required SIP vs. the goal line. Milestones mark 25/50/75/100% of the horizon.') + '<div class="ab-table-wrap" style="margin-top:12px" id="sxSched"></div></div></div>';
    }
    function htmlSwp() {
      return '<h3 class="ab-card-title" style="margin:0">SWP — Systematic Withdrawal Simulator</h3><div class="ab-grid-2" style="margin-top:12px;align-items:start"><div class="ab-card" style="margin:0;display:grid;gap:10px">' +
        sxSlider('sxWc', 'Starting corpus', 1000000, 100000000, 100000, 10000000, '₹') +
        sxSlider('sxWw', 'Monthly withdrawal', 5000, 500000, 1000, 50000, '₹') +
        sxSlider('sxWstep', 'Withdrawal step-up', 0, 10, 0.5, 6, '%') +
        sxSlider('sxWr', 'Expected return', 6, 14, 0.5, 9, '%') + '</div>' +
        '<div><div id="sxBanner" style="margin-top:0"></div><div id="sxOut"></div>' + sxChartHtml('Corpus month by month over a 100-year horizon. A rising curve means withdrawals never exhaust it.') + '</div></div>';
    }
    function htmlXirr() {
      return '<div class="ab-between" style="flex-wrap:wrap;gap:8px"><h3 class="ab-card-title" style="margin:0">XIRR — dated cashflows</h3><button class="ab-btn ab-btn-sm" type="button" id="sxXrAdd">+ Add cashflow</button></div>' +
        '<p class="ab-small ab-muted" style="margin:6px 0 0">Enter investments as negative amounts, withdrawals and the current value as positive. Solved by Newton-Raphson (bisection fallback). Saved in your browser.</p>' +
        '<div class="ab-table-wrap" style="margin-top:12px" id="sxXrRows"></div><div id="sxOut"></div>' + sxChartHtml('Each bar is one cashflow: red = money invested, teal = money back (withdrawal or valuation).');
    }
    function htmlDelay() {
      return '<h3 class="ab-card-title" style="margin:0">Cost of Delay — start today vs later</h3><div class="ab-grid-2" style="margin-top:12px;align-items:start"><div class="ab-card" style="margin:0;display:grid;gap:10px">' +
        sxSlider('sxDm', 'Monthly SIP', 5000, 200000, 500, 10000, '₹') +
        sxSlider('sxDl', 'Expected return', 6, 24, 0.5, 12, '%') +
        sxSlider('sxDh', 'Years to retirement goal', 5, 40, 1, 25, 'yrs') + '</div>' +
        '<div><div id="sxOut"></div>' + sxChartHtml('Same monthly SIP and return, fewer years: each bar is the corpus at the fixed retirement date if you start today, or 1/3/5 years late.') + '</div></div>';
    }
    function htmlTax() {
      return '<h3 class="ab-card-title" style="margin:0">FY 2026-27 MF Tax & ₹1.25L LTCG Harvester</h3><div class="ab-grid-2" style="margin-top:12px;align-items:start"><div class="ab-card" style="margin:0;display:grid;gap:10px">' +
        sxSlider('sxTi', 'Total invested', 10000, 50000000, 10000, 500000, '₹') +
        sxSlider('sxTc', 'Current value', 10000, 100000000, 10000, 800000, '₹') +
        sxSlider('sxTm', 'Holding period', 1, 120, 1, 24, 'mo') +
        '<div class="ab-field"><label for="sxTtype">Fund type</label><select class="ab-input" id="sxTtype"><option value="equity">Equity MF (incl. ELSS, most BAF)</option><option value="debt">Debt MF</option><option value="hybrid">Hybrid / Gold / Other</option></select></div>' +
        '<div class="ab-field" id="sxTslabWrap" hidden><label for="sxTslab">Your income-tax slab</label><select class="ab-input" id="sxTslab"><option value="5">5%</option><option value="10">10%</option><option value="20">20%</option><option value="30" selected>30%</option></select></div></div>' +
        '<div><div id="sxOut"></div><div id="sxBucket" style="margin-top:12px"></div><div class="ab-card" style="margin-top:12px" id="sxTip"></div></div></div>';
    }
    function htmlDrag() {
      return '<h3 class="ab-card-title" style="margin:0">Direct vs Regular — expense-ratio drag</h3><div class="ab-grid-2" style="margin-top:12px;align-items:start"><div class="ab-card" style="margin:0;display:grid;gap:10px">' +
        sxSlider('sxEm', 'Monthly SIP', 5000, 200000, 500, 10000, '₹') +
        sxSlider('sxEg', 'Gross return', 6, 24, 0.5, 12, '%') +
        sxSlider('sxEy', 'Years', 5, 30, 1, 20, 'yrs') +
        sxSlider('sxEt', 'Direct TER', 0.05, 1.5, 0.05, 0.55, '%') +
        sxSlider('sxEr', 'Regular TER', 0.1, 2.5, 0.05, 1.65, '%') + '</div>' +
        '<div><div id="sxOut"></div>' + sxChartHtml('Corpus paths of the same SIP at the two net-of-TER returns. The widening gap is distributor commission compounding against you.') + '</div></div>';
    }
    function sxGet(id, fb) { var n = $('#sxTool') && $('#sxTool').querySelector('#' + id); return n ? C.num(n.value, fb) : fb; }
    function updSx() {
      var f = { sip: updSipStudio, goal: updGoal, swp: updSwp, xirr: updXirr, delay: updDelay, tax: updTax, drag: updDragTool }[st.calc];
      if (f) f();
    }
    function updSipStudio() {
      var m = Math.min(500000, Math.max(500, sxGet('sxM', 15000)));
      var s = Math.min(25, Math.max(0, sxGet('sxS', 10)));
      var r = Math.min(24, Math.max(6, sxGet('sxR', 12)));
      var y = Math.min(35, Math.max(1, sxGet('sxY', 20)));
      var inf = Math.min(15, Math.max(0, sxGet('sxF', SX_INFL)));
      var real = !!($('#sxReal') || {}).checked;
      var res = fvSip(m, s, r, y);
      var realV = res.fv / Math.pow(1 + inf / 100, y);
      var o = $('#sxOut');
      if (o) o.innerHTML = sxKpis([
        ['Total invested', money(res.inv), ''],
        ['Est. wealth gained', money(res.fv - res.inv), 'pos'],
        ['Corpus (nominal)', money(res.fv), ''],
        ['Real value @ ' + inf + '%', real ? money(realV) : 'off', ''],
      ]);
      var ds = [
        { label: 'Invested', data: res.sched.map(function (p) { return [p[0], p[1]]; }), backgroundColor: 'rgba(99,102,241,.35)', borderWidth: 0, fill: true, stack: 'a' },
        { label: 'Wealth gained', data: res.sched.map(function (p) { return [p[0], p[2] - p[1]]; }), backgroundColor: 'rgba(20,184,166,.35)', borderWidth: 0, fill: true, stack: 'a' },
      ];
      if (real) ds.push({ label: 'Real value', data: res.sched.map(function (p) { return [p[0], p[2] / Math.pow(1 + inf / 100, p[0])]; }), borderColor: '#94a3b8', borderDash: [6, 5], borderWidth: 1.6, pointRadius: 0, fill: false });
      sxDraw(ds, { labels: res.sched.map(function (p) { return p[0]; }), longAxis: true });
      var s2 = $('#sxSched');
      if (s2) s2.innerHTML = '<table class="ab-table"><thead><tr><th>Year</th><th class="ab-right">Invested</th><th class="ab-right">Corpus</th><th class="ab-right">Real value</th></tr></thead><tbody>' + res.sched.map(function (p) {
        return '<tr><td>' + p[0] + '</td><td class="ab-right" style="font-variant-numeric:tabular-nums">' + money(p[1]) + '</td><td class="ab-right" style="font-variant-numeric:tabular-nums">' + money(p[2]) + '</td><td class="ab-right" style="font-variant-numeric:tabular-nums">' + money(p[2] / Math.pow(1 + inf / 100, p[0])) + '</td></tr>';
      }).join('') + '</tbody></table>';
    }
    function updGoal() {
      var t = Math.min(100000000, Math.max(1000000, sxGet('sxGt', 10000000)));
      var y = Math.min(35, Math.max(1, sxGet('sxGy', 15)));
      var r = Math.min(24, Math.max(6, sxGet('sxGr', 12)));
      var s = Math.min(25, Math.max(0, sxGet('sxGs', 0)));
      var inflAdj = !!($('#sxGinfl') || {}).checked;
      var tEff = inflAdj ? t * Math.pow(1 + SX_INFL / 100, y) : t;
      var perRupee = fvSip(1, s, r, y).fv;
      var mReq = perRupee > 0 ? tEff / perRupee : NaN;
      var lump = tEff / Math.pow(1 + r / 100, y);
      var m100 = Math.round(mReq / 100) * 100;
      var o = $('#sxOut');
      if (o) o.innerHTML = sxKpis([
        ['Monthly SIP needed' + (s > 0 ? ' (with ' + s + '% step-up)' : ''), money(m100) + '/mo', 'pos'],
        ['One-time lumpsum today', money(Math.round(lump / 1000) * 1000), ''],
        ['Goal corpus at yr ' + y + (inflAdj ? ' (inflated)' : ''), money(tEff), ''],
        ['Total you would invest', money(fvSip(m100, s, r, y).inv), ''],
      ]);
      saveGoal();
      var path = m100 > 0 ? fvSip(m100, s, r, y).sched : [];
      var ds = [
        { label: 'Corpus path', data: path.map(function (p) { return [p[0], p[2]]; }), borderColor: '#4f46e5', backgroundColor: 'rgba(79,70,229,.08)', borderWidth: 2, pointRadius: 0, fill: true, tension: .25 },
        { label: 'Goal', data: path.map(function (p) { return [p[0], tEff]; }), borderColor: '#be123c', borderDash: [6, 5], borderWidth: 1.6, pointRadius: 0, fill: false },
      ];
      sxDraw(ds, { labels: path.map(function (p) { return p[0]; }), longAxis: true });
      var s2 = $('#sxSched');
      if (s2) {
        var marks = [0.25, 0.5, 0.75, 1].map(function (f) { var yr = Math.round(y * f) || 1; var row = path.filter(function (p) { return p[0] === yr; })[0]; return row ? '<tr><td>' + yr + '</td><td class="ab-right" style="font-variant-numeric:tabular-nums">' + money(row[2]) + '</td><td class="ab-right" style="font-variant-numeric:tabular-nums">' + Math.min(100, row[2] / tEff * 100).toFixed(0) + '% of goal</td></tr>' : ''; });
        s2.innerHTML = '<table class="ab-table"><thead><tr><th>Year</th><th class="ab-right">Projected corpus</th><th class="ab-right">Progress</th></tr></thead><tbody>' + marks.join('') + '</tbody></table>';
      }
    }
    function updSwp() {
      var c0 = Math.min(100000000, Math.max(1000000, sxGet('sxWc', 10000000)));
      var w = Math.min(500000, Math.max(5000, sxGet('sxWw', 50000)));
      var ws = Math.min(10, Math.max(0, sxGet('sxWstep', 6)));
      var r = Math.min(14, Math.max(6, sxGet('sxWr', 9)));
      var res = swpRun(c0, w, r, ws);
      var yrs = Math.floor(res.months / 12), mos = res.months % 12;
      var o = $('#sxBanner');
      if (o) o.innerHTML = '<div class="ab-card" style="border:1px solid var(--ab-border);background:' + (res.perpetual ? 'rgba(13,148,136,.08)' : 'rgba(225,29,72,.06)') + ';text-align:center"><strong style="font-size:15px;letter-spacing:.01em">' + (res.perpetual ? 'Perpetual — corpus never runs out ✓' : 'Your corpus lasts ' + yrs + ' years, ' + mos + ' months') + '</strong><div class="ab-small ab-muted" style="margin-top:4px">' + (res.perpetual ? 'Withdrawals stay below growth over a 100-year horizon.' : 'The ' + w.toLocaleString('en-IN') + '/mo withdrawal (growing ' + ws + '%/yr) exhausts the corpus at month ' + res.months + '.') + '</div></div>';
      var out = $('#sxOut');
      if (out) out.innerHTML = sxOut([
        ['Total withdrawn', money(res.total), ''],
        ['Final balance', res.perpetual ? 'still growing' : money(res.final), res.perpetual ? 'pos' : ''],
        ['Withdrawal at the end', money(Math.round(res.lastWd)), ''],
      ]).replace('ab-result-rows', 'ab-result-rows');
      var thin = res.curve.filter(function (p, i) { return i % 6 === 0 || i === res.curve.length - 1; });
      sxDraw([{ label: 'Corpus', data: thin.map(function (p) { return [p[0], p[1]]; }), borderColor: '#0d9488', backgroundColor: 'rgba(13,148,136,.10)', borderWidth: 2, pointRadius: 0, fill: true, tension: .2 }], { labels: thin.map(function (p) { return p[0]; }), longAxis: true });
    }
    function xrFlows() {
      return st.xr.map(function (r) {
        var p = String(r.d).split('-');
        return { d: Date.UTC(+p[0], +p[1] - 1, +p[2]), a: +r.a };
      }).sort(function (x, y) { return x.d - y.d; });
    }
    function updXirr() {
      var host = $('#sxXrRows'); if (!host) return;
      var fl = xrFlows();
      var out = $('#sxOut');
      var inv = 0, ret = 0;
      st.xr.forEach(function (r) { if (r.a < 0) inv += -r.a; else ret += r.a; });
      if (out) {
        if (st.xr.length < 2) { out.innerHTML = '<p class="ab-small ab-muted">Add at least two cashflows.</p>'; }
        else {
          var r = xirrNR(fl);
          var abs = inv > 0 ? (ret - inv) / inv * 100 : NaN;
          out.innerHTML = sxOut([
            ['XIRR (annualised)', isFinite(r) ? ((r * 100).toFixed(2) + '%') : '—', isFinite(r) && r >= 0 ? 'pos' : 'neg'],
            ['Absolute return', isFinite(abs) ? abs.toFixed(1) + '%' : '—', abs >= 0 ? 'pos' : 'neg'],
            ['Net profit', money(ret - inv), ret >= inv ? 'pos' : 'neg'],
            ['Invested ₹' , money(inv), ''],
            ['Withdrawn + value', money(ret), ''],
          ]);
        }
      }
      var ds = [{ label: 'Cashflows', data: st.xr.map(function (r0) { return r0.a; }), backgroundColor: st.xr.map(function (r0) { return r0.a < 0 ? '#e11d48' : '#0d9488'; }), borderRadius: 5, barPercentage: .8 }];
      sxDraw(ds, { labels: st.xr.map(function (r0) { return r0.d.slice(2); }), longAxis: true }, 'bar');
    }
    function renderXrRows() {
      var host = $('#sxXrRows'); if (!host) return;
      host.innerHTML = '<table class="ab-table"><thead><tr><th style="min-width:150px">Date</th><th>Amount (− invest, + back)</th><th style="width:44px"></th></tr></thead><tbody>' + st.xr.map(function (r, i) {
        return '<tr><td><input class="ab-input" type="date" id="sxXrD' + i + '" value="' + esc(r.d) + '" aria-label="Cashflow date ' + (i + 1) + '" style="min-width:140px"></td><td><input class="ab-input" type="number" id="sxXrA' + i + '" step="1000" value="' + r.a + '" aria-label="Cashflow amount ' + (i + 1) + '" style="font-variant-numeric:tabular-nums"></td><td><button class="ab-btn ab-btn-sm" type="button" data-xrdel="' + i + '" aria-label="Delete cashflow ' + (i + 1) + '">✕</button></td></tr>';
      }).join('') + '</tbody></table>';
    }
    function updDelay() {
      var m = Math.min(200000, Math.max(5000, sxGet('sxDm', 10000)));
      var r = Math.min(24, Math.max(6, sxGet('sxDl', 12)));
      var h = Math.min(40, Math.max(5, sxGet('sxDh', 25)));
      var delays = [0, 1, 3, 5];
      var rows = delays.map(function (d) { var yrs2 = h - d; return { d: d, fv: yrs2 >= 1 ? fvSip(m, 0, r, yrs2).fv : 0, inv: Math.max(0, yrs2) * 12 * m }; });
      var lost = rows[0].fv - rows[1].fv;
      var lost5 = rows[0].fv - rows[3].fv;
      var o = $('#sxOut');
      if (o) o.innerHTML = sxOut([
        ['Corpus if you start today (' + h + ' yrs)', money(rows[0].fv), 'pos'],
        ['Corpus if you delay 1 year', money(rows[1].fv) + ' — you lose ' + fmtL(lost), 'neg'],
        ['Corpus if you delay 3 years', money(rows[2].fv) + ' — you lose ' + fmtL(rows[0].fv - rows[2].fv), 'neg'],
        ['Corpus if you delay 5 years', money(rows[3].fv) + ' — you lose ' + fmtL(lost5), 'neg'],
      ]);
      sxDraw([
        { label: 'Corpus at retirement', data: rows.map(function (x) { return [x.d, x.fv]; }), backgroundColor: ['rgba(13,148,136,.75)', 'rgba(217,119,6,.75)', 'rgba(234,88,12,.75)', 'rgba(225,29,72,.75)'], borderRadius: 8, barPercentage: .9 },
      ], { labels: ['Start today', 'Delay 1 yr', 'Delay 3 yrs', 'Delay 5 yrs'], longAxis: true }, 'bar');
    }
    function updTax() {
      var inv = Math.min(50000000, Math.max(10000, sxGet('sxTi', 500000)));
      var cv = Math.min(100000000, Math.max(10000, sxGet('sxTc', 800000)));
      var mo = Math.min(120, Math.max(1, sxGet('sxTm', 24)));
      var type = ($('#sxTtype') || {}).value || 'equity';
      var slab = type === 'equity' ? 0 : C.num(($('#sxTslab') || {}).value, 30) / 100;
      var slabWrap = $('#sxTslabWrap'); if (slabWrap) slabWrap.hidden = type === 'equity';
      var gain = cv - inv, tax = 0, note = '', bucket = '';
      if (gain <= 0) note = 'No gain — nothing to tax.';
      else if (type === 'equity') {
        if (mo <= 12) { tax = gain * 0.20 * 1.04; note = 'Short-term (≤ 12 months): flat 20% STCG + 4% cess.'; }
        else {
          var ex = Math.min(gain, 125000);
          tax = Math.max(0, gain - 125000) * 0.125 * 1.04;
          note = 'Long-term: 12.5% on gains above ₹1.25L + 4% cess.';
          bucket = '<div class="ab-card" style="margin:0"><span class="ab-small" style="font-weight:600">₹1.25L tax-free LTCG bucket — FY use</span><div style="position:relative;height:22px;border-radius:11px;background:color-mix(in srgb,var(--ab-muted) 12%,transparent);margin-top:8px;overflow:hidden"><div style="position:absolute;inset:0;width:' + Math.min(100, ex / 1250) + '%;background:linear-gradient(90deg,#0d9488,#22c55e)"></div></div><div class="ab-between" style="margin-top:6px"><span class="ab-small">Used ' + money(ex, 0) + '</span><span class="ab-small ab-muted">Remaining ₹' + (125000 - ex).toLocaleString('en-IN') + '</span></div></div>';
        }
      } else { tax = gain * slab * 1.04; note = type === 'debt' ? 'Debt fund: gains at your slab rate + 4% cess (units assumed bought after 1 Apr 2023).' : 'Non-equity: at slab + 4% cess. If ≥65% domestic equity, equity rules apply.'; }
      var o = $('#sxOut');
      if (o) o.innerHTML = sxOut([
        ['Gain', money(gain), gain > 0 ? 'pos' : ''],
        ['Tax payable (incl. 4% cess)', money(Math.round(tax)), 'neg'],
        ['In-hand after tax', money(cv - Math.round(tax)), ''],
        ['Rule', note, ''],
      ]);
      var b = $('#sxBucket'); if (b) b.innerHTML = bucket;
      var tip = $('#sxTip');
      if (tip) tip.innerHTML = '<span class="ab-small"><strong>CA tip — annual harvesting:</strong> realising up to ₹1.25L of equity LTCG each FY and reinvesting saves <strong>₹16,250/yr</strong> (12.5% × ₹1.25L × 1.04 cess). Over 10 years that is ≈ ₹1.62 lakh of legal tax saved, resetting your cost base too.</span>';
    }
    function updDragTool() {
      var m = Math.min(200000, Math.max(5000, sxGet('sxEm', 10000)));
      var g = Math.min(24, Math.max(6, sxGet('sxEg', 12)));
      var y = Math.min(30, Math.max(5, sxGet('sxEy', 20)));
      var td = Math.min(1.5, Math.max(0.05, sxGet('sxEt', 0.55)));
      var tr = Math.min(2.5, Math.max(0.1, sxGet('sxEr', 1.65)));
      var fd = fvSip(m, 0, g - td, y), fr = fvSip(m, 0, g - tr, y);
      var lost = fd.fv - fr.fv;
      var o = $('#sxOut');
      if (o) o.innerHTML = sxKpis([
        ['Direct corpus (' + td + '% TER)', money(fd.fv), 'pos'],
        ['Regular corpus (' + tr + '% TER)', money(fr.fv), ''],
        ['Lost to commissions', money(lost), 'neg'],
        ['Wealth eroded', (fd.fv > 0 ? (lost / fd.fv * 100).toFixed(1) : '0') + '%', 'neg'],
      ]);
      var sch = fd.sched.filter(function (p, i) { return i % 2 === 1 || i === fd.sched.length - 1; });
      sxDraw([
        { label: 'Direct plan', data: sch.map(function (p) { return [p[0], p[2]]; }), borderColor: '#0d9488', borderWidth: 2, pointRadius: 0, tension: .2, fill: false },
        { label: 'Regular plan', data: sch.map(function (p) { return [p[0], fr.sched.filter(function (q) { return q[0] === p[0]; })[0][2]]; }), borderColor: '#e11d48', borderDash: [6, 5], borderWidth: 2, pointRadius: 0, tension: .2, fill: false },
        { label: 'Invested', data: sch.map(function (p) { return [p[0], p[1]]; }), borderColor: '#94a3b8', borderWidth: 1.4, pointRadius: 0, tension: .2, fill: false },
      ], { labels: sch.map(function (p) { return p[0]; }), longAxis: true });
    }
    function buildWealthPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      if (!$('#sxM')) { C.toast('Switch to SIP Studio first'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      var m = Math.max(500, sxGet('sxM', 15000)), s = Math.max(0, sxGet('sxS', 10)), r = Math.max(6, sxGet('sxR', 12)), y = Math.max(1, sxGet('sxY', 20)), inf = Math.max(0, sxGet('sxF', SX_INFL));
      var res = fvSip(m, s, r, y);
      var d = new Date(), y0 = 92;
      doc.setFontSize(15); doc.text('SaralHelp - SIP Wealth Plan', 40, 50);
      doc.setFontSize(9);
      doc.text('Prepared ' + d.toLocaleDateString('en-IN') + ' | Inputs: Rs ' + m.toLocaleString('en-IN') + '/mo SIP, step-up ' + s + '%/yr, return ' + r + '%, horizon ' + y + ' yrs, inflation ' + inf + '%', 40, 68);
      function ln(t, size, bold) { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size || 9.5); doc.splitTextToSize(String(t), 515).forEach(function (a) { if (y0 > 790) { doc.addPage(); y0 = 46; } doc.text(a, 40, y0); y0 += (size || 9.5) > 9 ? 13 : 11; }); }
      ln('Plan summary', 11, true);
      ln('Corpus at year ' + y + ': Rs ' + Math.round(res.fv).toLocaleString('en-IN') + ' | Invested: Rs ' + Math.round(res.inv).toLocaleString('en-IN') + ' | Wealth gained: Rs ' + Math.round(res.fv - res.inv).toLocaleString('en-IN'));
      ln('Real purchasing power today (' + inf + '% inflation): Rs ' + Math.round(res.fv / Math.pow(1 + inf / 100, y)).toLocaleString('en-IN'));
      y0 += 6;
      ln('Year-by-year milestones', 11, true);
      res.sched.forEach(function (p) {
        ln('Year ' + String(p[0]).padStart(2) + ' | invested ' + p[1].toLocaleString('en-IN') + ' | corpus ' + Math.round(p[2]).toLocaleString('en-IN') + ' | real ' + Math.round(p[2] / Math.pow(1 + inf / 100, p[0])).toLocaleString('en-IN'), 9);
      });
      y0 += 6;
      ln('Assumptions: monthly compounding at rate/12 with instalments at the start of each month (Indian mutual-fund convention); step-up applied from the start of the next year. Actual returns are not linear and this plan is illustrative only.', 8.5);
      ln('FY 2026-27 tax on equity funds: STCG 20% within 12 months; LTCG 12.5% above Rs 1.25 lakh/year after 12 months (+4% cess). Harvesting the full Rs 1.25L exemption every FY saves about Rs 16,250/yr. Debt-fund gains at slab. Not investment advice.', 8.5);
      doc.save('saralhelp-sip-wealth-plan.pdf');
      C.toast('Wealth Plan PDF downloaded');
    }
    function parseSxQuery() {
      st.sxRate = null;
      var q = /rate=([\d.]+)/.exec(location.hash || '');
      if (q) { var v = +q[1]; if (v >= 6 && v <= 24) st.sxRate = v; }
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
      var titles = { 'fund-compare': ['Fund Compare', 'Search schemes, dock up to four, and read quant metrics from real NAV history.'], 'sip-xirr': ['SIP & XIRR', 'Seven-tool wealth workbench: step-up SIP, goal planner, SWP longevity, true XIRR, cost of delay, LTCG harvester and TER drag.'], 'top-categories': ['Top Categories', 'Browse schemes grouped by category from the live AMFI NAV list.'], 'amc-directory': ['AMC Directory', 'Profiles and scheme counts of Indian asset management companies.'], };
      $('#mfTitle').textContent = titles[sub][0]; $('#mfSub').textContent = titles[sub][1];
      loadedSub = {};
      if (sub === 'sip-xirr') { parseSxQuery(); renderSxTools(); return; }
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
      var sxt = e.target.closest && e.target.closest('[data-sxtool]'); if (sxt) { st.calc = sxt.getAttribute('data-sxtool'); sxSyncTabs(); renderSxTool(); return; }
      var chip = e.target.closest && e.target.closest('[data-sxchip]'); if (chip) { var cc = SX_CHIPS[+chip.getAttribute('data-sxchip')]; if (cc) { ['sxM','sxS','sxR','sxY'].forEach(function (id2, i2) { var nn = document.getElementById(id2); if (nn) { nn.value = cc[i2]; var rr = document.getElementById(id2 + 'R'); if (rr) rr.value = cc[i2]; } }); updSx(); } return; }
      if (e.target.id === 'sxXrAdd') { if (st.xr.length < 30) { var lastD = (st.xr[st.xr.length - 1] || { d: sxToday() }).d; var nd = new Date(lastD + 'T00:00:00'); nd.setMonth(nd.getMonth() + 6); st.xr.push({ d: nd.getFullYear() + '-' + String(nd.getMonth() + 1).padStart(2, '0') + '-' + String(nd.getDate()).padStart(2, '0'), a: -100000 }); saveXr(); renderXrRows(); updXirr(); } return; }
      var xdel = e.target.closest && e.target.closest('[data-xrdel]'); if (xdel) { st.xr.splice(+xdel.getAttribute('data-xrdel'), 1); saveXr(); renderXrRows(); updXirr(); return; }
      if (e.target.id === 'sxPdf') { buildWealthPdf(); return; }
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
      else if (/^sx/.test(e.target.id)) {
              if (e.target.id === 'sxReal' || e.target.id === 'sxGinfl' || e.target.id === 'sxTtype' || e.target.id === 'sxTslab') updSx();
              else if (/^sxXr[DA]/.test(e.target.id)) { var xi = +e.target.id.replace(/^sxXr[DA]/, ''); var xf = e.target.id.charAt(4) === 'D' ? 'd' : 'a'; if (st.xr[xi]) { st.xr[xi][xf] = xf === 'd' ? e.target.value.slice(0, 10) : +e.target.value; saveXr(); updXirr(); } }
              else { var sp = document.getElementById(e.target.getAttribute('data-sx')); if (sp && sp.value !== e.target.value) sp.value = e.target.value; updSx(); }
            }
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
