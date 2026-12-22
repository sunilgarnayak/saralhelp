/* Mutual Funds studio — live AMFI NAV dataset (daily sync -> R2), search, compare, calculators, categories, AMCs.
   Source: wp/dash-mf.js. R2: media/site/dash-mf.vN.js. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var DATA = 'https://saralhelp.com/media/site/data/amfi-nav.json';

  function mount(el, ctx) {
    var C = root.SHCore; var esc = C.esc;
    var data = null, loadP = null, active = 'fund-compare';
    var st = { q: '', cat: 'all', catQ: '', page: 1, amcQ: '', selected: [], calc: 'sip' };
    var loadedSub = {};

    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Mutual Funds</p><h2 class="ab-title" id="mfTitle">Fund Compare</h2><p class="ab-sub" id="mfSub">Search AMFI schemes and compare latest published NAV side by side.</p></div><span class="ab-badge ab-badge-teal" id="mfMeta">AMFI NAV · daily</span></div><div id="mfBody"><div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:140px"></div></div></div>';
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
      ensure().then(function () { cb(); }).catch(function (e) { body.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>AMFI NAV data could not be loaded (' + esc(e.message || 'network') + '). Try again shortly.</span></div>'; });
    }
    function money(n, d) { return isFinite(n) ? '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) : '—'; }
    function pct(n, d) { return isFinite(n) ? Number(n).toFixed(d == null ? 2 : d) + '%' : '—'; }

    // ---------- Fund Compare ----------
    function renderCompare() {
      var b = $('#mfBody');
      var sel = st.selected.map(function (code) { return data.rows.filter(function (r) { return r.code === code; })[0]; }).filter(Boolean);
      b.innerHTML = '<div class="ab-card"><div class="ab-row"><input class="ab-input" id="mfSearch" type="search" placeholder="Search scheme or fund house (e.g. Parag Parikh Flexi Cap)" aria-label="Search mutual fund schemes" value="' + esc(st.q) + '" style="flex:1 1 320px"><span class="ab-badge ab-badge-neutral">' + data.meta.count + ' schemes</span></div><div id="mfResults" style="margin-top:12px"></div></div>' +
        '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">Compare side by side (' + sel.length + '/3)</h3><button class="ab-btn ab-btn-sm" type="button" id="mfClear" ' + (sel.length ? '' : 'disabled') + '>Clear</button></div>' +
        (sel.length ? '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table"><thead><tr><th>Scheme</th><th>AMC</th><th>Category</th><th>Plan / Option</th><th class="ab-right">Latest NAV</th><th>NAV date</th></tr></thead><tbody>' + sel.map(function (r) { return '<tr><td class="ab-wrap" style="white-space:normal;min-width:220px"><strong>' + esc(r.name) + '</strong></td><td>' + esc(r.amc) + '</td><td>' + esc(r.cat) + '</td><td>' + esc(r.plan + ' · ' + r.option) + '</td><td class="ab-right"><strong>' + money(r.nav, 4) + '</strong></td><td>' + esc(r.date) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="ab-small ab-muted" style="margin-top:8px">Search a fund above, then add up to three schemes to compare their latest published NAV, plan, option and category.</p>') +
        '<p class="ab-disclaimer">Latest AMFI NAV per scheme' + (data.meta.generated_at ? ' (AMFI list synced ' + esc(data.meta.generated_at) + ')' : '') + '. One NAV snapshot cannot compute returns or overlap; no funds are ranked or recommended.</p></div>';
      renderResults();
    }
    function renderResults() {
      var box = $('#mfResults'); if (!box) return;
      var q = st.q.trim().toLowerCase();
      if (!q) { box.innerHTML = '<p class="ab-small ab-muted">Start typing a scheme name, fund house or category to see matches.</p>'; return; }
      var hits = data.rows.filter(function (r) { return (r.name + ' ' + r.amc + ' ' + r.cat).toLowerCase().indexOf(q) > -1; });
      if (!hits.length) { box.innerHTML = '<div class="ab-empty">No schemes match “' + esc(st.q) + '”. Try a shorter name or the fund house.</div>'; return; }
      var show = hits.slice(0, 15);
      box.innerHTML = '<div class="ab-small ab-muted" style="margin-bottom:8px">' + hits.length + ' matches · showing first ' + show.length + '</div><div class="ab-stack">' + show.map(function (r) {
        var added = st.selected.indexOf(r.code) > -1, dis = !added && st.selected.length >= 3;
        return '<div class="ab-between" style="padding:10px 12px;border:1px solid var(--ab-border);border-radius:12px;background:var(--ab-card);gap:10px"><div style="min-width:0"><strong style="font-size:13.5px">' + esc(r.name) + '</strong><div class="ab-small ab-muted">' + esc(r.amc) + ' · ' + esc(r.cat) + ' · ' + esc(r.plan + ' · ' + r.option) + ' · NAV ' + money(r.nav, 4) + ' (' + esc(r.date) + ')</div></div><button class="ab-btn ab-btn-sm' + (added ? '' : ' ab-btn-primary') + '" type="button" data-mfadd="' + esc(r.code) + '"' + (added || dis ? ' disabled' : '') + '>' + (added ? 'Added' : 'Add') + '</button></div>';
      }).join('') + '</div>';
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
      var titles = { 'fund-compare': ['Fund Compare', 'Search AMFI schemes and compare latest published NAV side by side.'], 'sip-xirr': ['SIP & XIRR', 'Plan investments with SIP, Step-Up SIP, lumpsum, SWP and XIRR calculators.'], 'top-categories': ['Top Categories', 'Browse schemes grouped by category from the live AMFI NAV list.'], 'amc-directory': ['AMC Directory', 'Profiles and scheme counts of Indian asset management companies.'], };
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
      if (add) { var code = add.getAttribute('data-mfadd'); if (st.selected.indexOf(code) < 0 && st.selected.length < 3) st.selected.push(code); renderCompare(); return; }
      if (e.target.id === 'mfClear') { st.selected = []; renderCompare(); return; }
      var mc = e.target.closest && e.target.closest('[data-mfcalc]'); if (mc) { st.calc = mc.getAttribute('data-mfcalc'); renderCalc(); return; }
      var cat = e.target.closest && e.target.closest('[data-mfcat]'); if (cat) { st.cat = cat.getAttribute('data-mfcat'); st.page = 1; renderCategories(); return; }
      var amc = e.target.closest && e.target.closest('[data-mfamc]'); if (amc) { openAmc(amc.getAttribute('data-mfamc')); return; }
      if (e.target.closest && e.target.closest('[data-ab-close]')) { C.closeOverlay(); return; }
    });
    el.addEventListener('input', function (e) {
      if (e.target.id === 'mfSearch') { st.q = e.target.value; renderResults(); }
      else if (e.target.id === 'mfCatSearch') { st.catQ = e.target.value; st.page = 1; renderCategories(); var a = document.getElementById('mfCatSearch'); if (a) { a.focus(); try { a.setSelectionRange(a.value.length, a.value.length); } catch (err) {} } }
      else if (e.target.id === 'mfAmcSearch') { st.amcQ = e.target.value; renderAmcs(); var b = document.getElementById('mfAmcSearch'); if (b) { b.focus(); try { b.setSelectionRange(b.value.length, b.value.length); } catch (err) {} } }
      else if (/^mf(Sip|Su|Ls|Sw|X)/.test(e.target.id)) runCalc();
    });

    function show(sub) { renderSub(sub || 'fund-compare'); }
    root.SHDashboards.mf.show = show;
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'mutual-funds') renderSub(e.detail.sub || 'fund-compare'); });
  }
  root.SHDashboards.mf = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
