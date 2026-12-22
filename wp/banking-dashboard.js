/* Finance dashboards boot: data loader, RBI ticker, route handler for all 5 studios, lazy view mount.
   Source: wp/banking-dashboard.js. R2: media/site/banking-dashboard.v6.js.
   v6: applies auto-verified rate overrides (meta.lender_rates) to the finance model after data load.
   Mounts only inside [data-banking-dash] below the finance sub-pills; never touches the masthead or menu. */
(function (root) {
  'use strict';
  var doc = root.document;
  var host = doc.querySelector('[data-banking-dash]');
  if (!host) return;
  var C = root.SHCore;
  var DATA_BANKS = 'https://saralhelp.com/media/site/data/banks-master.v1.json';
  var DATA_CARDS = 'https://saralhelp.com/media/site/data/credit-cards.v2.json';
  var SUBS = {
    'banking': ['loans-emi', 'fd-rd-rates', 'credit-cards', 'bank-directory'],
    'markets': ['live-indices', 'stock-fundamentals', 'gold-silver', 'ipos-etfs'],
    'mutual-funds': ['fund-compare', 'sip-xirr', 'top-categories', 'amc-directory'],
    'tax': ['income-tax', 'form-16-helper', 'gst-tools', 'salary-gains'],
    'project-reports': ['pmegp-dpr', 'mudra-dpr', 'msme-others', 'templates-checklists'],
  };
  var STUDIO_MODS = { 'markets': 'markets', 'mutual-funds': 'mf', 'tax': 'tax', 'project-reports': 'dpr' };
  var BANK_VIEWS = {
    'loans-emi': { key: 'loans', mod: 'loans' },
    'fd-rd-rates': { key: 'fd', mod: 'fd' },
    'credit-cards': { key: 'cards', mod: 'cards' },
    'bank-directory': { key: 'directory', mod: 'directory' },
  };
  var ALIAS = { banking: { loans: 'loans-emi', 'fd-rd': 'fd-rd-rates' } };
  var state = { loading: null, data: null, ticker: false, mounted: {}, shownKey: null, mods: {} };

  function parseRoute() {
    var raw = (location.hash || '').replace(/^#/, '');
    try { raw = decodeURIComponent(raw); } catch (e) {}
    var p = raw.split('/').filter(Boolean);
    var studio = p[0] || 'banking';
    if (!SUBS[studio]) return null;
    var sub = String(p[1] || '').split('?')[0] || SUBS[studio][0];
    if (ALIAS[studio] && ALIAS[studio][sub]) sub = ALIAS[studio][sub];
    if (SUBS[studio].indexOf(sub) < 0) sub = SUBS[studio][0];
    return { studio: studio, sub: sub };
  }

  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function fmtMpc(range) {
    var m = String(range || '').match(/^(\d{4})-(\d{2})-(\d{2})\s+to\s+(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return range || '—';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var m1 = months[+m[2] - 1], m2 = months[+m[5] - 1];
    if (m[1] === m[4] && m[2] === m[5]) return m1 + ' ' + (+m[3]) + '–' + (+m[6]) + ', ' + m[1];
    return m1 + ' ' + (+m[3]) + ' – ' + m2 + ' ' + (+m[6]) + ', ' + m[4];
  }
  function tickerHtml(meta) {
    var rp = meta.rbi_policy || {};
    function item(k, v, sub) { return '<div class="ab-ticker-item"><span class="ab-ticker-k">' + k + '</span><span class="ab-ticker-v">' + v + (sub ? ' <small>' + sub + '</small>' : '') + '</span></div>'; }
    var eff = rp.repo_effective ? fmtDate(rp.repo_effective) : '';
    return '<div class="ab-ticker" role="group" aria-label="RBI policy rates" tabindex="0">' +
      item('RBI Repo Rate', '<span class="ab-ticker-dot"></span>' + Number(rp.repo_rate).toFixed(2) + '%', eff ? 'eff. ' + eff : '') +
      item('SDF', Number(rp.sdf).toFixed(2) + '%') +
      item('MSF / Bank Rate', Number(rp.msf).toFixed(2) + '%') +
      item('Stance', C.esc(rp.stance || '—')) +
      item('Next MPC', fmtMpc(rp.next_mpc)) +
      '</div>';
  }

  function buildShell() {
    host.innerHTML = '<div id="abTicker" class="ab-ticker-wrap"></div><div id="abViews"></div>';
    doc.getElementById('abTicker').innerHTML = tickerHtml(state.data.meta || {});
    state.ticker = true;
  }
  function load() {
    if (state.data) return Promise.resolve(state.data);
    if (state.loading) return state.loading;
    state.loading = Promise.all([C.fetchJSON(DATA_BANKS), C.fetchJSON(DATA_CARDS)]).then(function (rs) {
      var meta = Object.assign({}, rs[0].meta || {});
      meta.cards = rs[1].meta || {};
      state.data = { banks: rs[0].institutions || [], meta: meta, cards: rs[1].cards || [] };
      try { if (root.SHFinanceModel && root.SHFinanceModel.applyRates) root.SHFinanceModel.applyRates(meta); } catch (e) {}
      return state.data;
    }).catch(function (e) { state.loading = null; throw e; });
    return state.loading;
  }
  function showError() {
    host.hidden = false;
    host.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><div><strong>Finance data could not be loaded.</strong> Check your connection and try again.<br><button class="ab-btn ab-btn-sm" type="button" id="abRetry" style="margin-top:8px">Retry</button></div></div>';
    var b = doc.getElementById('abRetry'); if (b) b.addEventListener('click', function () { state.loading = null; route(); });
  }
  function showSkeleton() {
    host.hidden = false;
    host.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:16px;width:34%"></div><div class="ab-skel" style="height:44px;margin-top:16px"></div><div class="ab-grid-4" style="margin-top:16px"><div class="ab-skel" style="height:96px"></div><div class="ab-skel" style="height:96px"></div><div class="ab-skel" style="height:96px"></div><div class="ab-skel" style="height:96px"></div></div><div class="ab-skel" style="height:180px;margin-top:16px"></div></div>';
  }
  function ensureView(key, label) {
    var view = doc.getElementById('abView-' + key);
    if (!view) {
      view = doc.createElement('section');
      view.className = 'ab-view ab-reveal';
      view.id = 'abView-' + key;
      view.setAttribute('aria-label', label);
      doc.getElementById('abViews').appendChild(view);
    }
    Array.prototype.forEach.call(doc.getElementById('abViews').children, function (v) { v.hidden = v !== view; });
    return view;
  }
  function scrollToDash() {
    var hdr = doc.querySelector('.sh-lg'), menu = doc.querySelector('.fm');
    var off = (hdr ? hdr.getBoundingClientRect().height : 0) + (menu ? menu.getBoundingClientRect().height : 0) + 14;
    var y = host.getBoundingClientRect().top + root.pageYOffset - off;
    root.scrollTo({ top: Math.max(0, y), behavior: C.reduce.matches ? 'auto' : 'smooth' });
  }

  function route() {
    var r = parseRoute();
    if (!r) { host.hidden = true; host.innerHTML = ''; state.ticker = false; state.shownKey = null; return; }
    if (!state.data) {
      showSkeleton();
      load().then(function () { host.hidden = true; host.innerHTML = ''; route(); }).catch(showError);
      return;
    }
    host.hidden = false;
    if (!state.ticker) buildShell();
    var tick = doc.getElementById('abTicker'); if (tick) tick.hidden = r.studio !== 'banking';
    var key = r.studio + '/' + r.sub;
    var prevKey = state.shownKey;
    if (prevKey === key) return;
    state.shownKey = key;
    var view, modName, mod;
    if (r.studio === 'banking') {
      var def = BANK_VIEWS[r.sub];
      view = ensureView(def.key, r.sub.replace(/-/g, ' '));
      modName = def.mod;
      var bankKey = 'banking/' + def.key;
      if (!state.mounted[bankKey]) {
        mod = root.SHDashboards && root.SHDashboards[modName];
        if (!mod || !mod.mount) { view.innerHTML = '<div class="ab-empty">Dashboard module failed to load.</div>'; return; }
        state.mounted[bankKey] = true;
        try { mod.mount(view, { banks: state.data.banks, meta: state.data.meta, cards: state.data.cards, core: C }); } catch (e) { view.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>This dashboard could not start: ' + C.esc(e.message || e) + '</span></div>'; state.mounted[bankKey] = false; }
      }
    } else {
      view = ensureView(r.studio, r.studio.replace(/-/g, ' ') + ' dashboards');
      modName = STUDIO_MODS[r.studio];
      mod = state.mods[r.studio];
      if (!mod) {
        var base = root.SHDashboards && root.SHDashboards[modName];
        if (!base || !base.mount) { view.innerHTML = '<div class="ab-empty">Dashboard module failed to load.</div>'; return; }
        state.mods[r.studio] = base;
        mod = base;
        try { mod.mount(view, { banks: state.data.banks, meta: state.data.meta, cards: state.data.cards, core: C }); } catch (e) { view.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>This dashboard could not start: ' + C.esc(e.message || e) + '</span></div>'; state.mods[r.studio] = null; return; }
      }
      if (mod.show) { try { mod.show(r.sub); } catch (e) { C.toast('Could not open this view'); } }
    }
    view.classList.remove('ab-reveal'); void view.offsetWidth; view.classList.add('ab-reveal');
    if (C && C.initCarousels) C.initCarousels(view);
    if (C && C.wireCloseButtons) C.wireCloseButtons(host);
    if (prevKey && prevKey !== key) scrollToDash();
  }

  doc.addEventListener('sh-finance-route', function () { if (C) C.closeOverlay(); setTimeout(route, 0); });
  root.addEventListener('hashchange', function () { if (C) C.closeOverlay(); route(); });
  root.addEventListener('popstate', function () { if (C) C.closeOverlay(); route(); });
  route();
})(typeof window !== 'undefined' ? window : globalThis);
