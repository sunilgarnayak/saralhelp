/* Banking dashboards boot: data loader, RBI ticker, route handler for #banking/*, lazy view mount.
   Source: wp/banking-dashboard.js. R2: media/site/banking-dashboard.vN.js.
   Mounts only inside [data-banking-dash] below the finance sub-pills; never touches the masthead or menu. */
(function (root) {
  'use strict';
  var doc = root.document;
  var host = doc.querySelector('[data-banking-dash]');
  if (!host) return;
  var C = root.SHCore;
  var DATA_BANKS = 'https://saralhelp.com/media/site/data/banks-master.v1.json';
  var DATA_CARDS = 'https://saralhelp.com/media/site/data/credit-cards.v1.json';
  var VIEWS = {
    'loans-emi': { key: 'loans', mod: 'loans' },
    'fd-rd-rates': { key: 'fd', mod: 'fd' },
    'credit-cards': { key: 'cards', mod: 'cards' },
    'bank-directory': { key: 'directory', mod: 'directory' },
  };
  var ALIAS = { loans: 'loans-emi', 'fd-rd': 'fd-rd-rates' };
  var state = { loading: null, data: null, err: null, ticker: false, mounted: {}, shown: null };

  function currentBankingSub() {
    var raw = (location.hash || '').replace(/^#/, '');
    try { raw = decodeURIComponent(raw); } catch (e) {}
    var p = raw.split('/').filter(Boolean);
    if (!p.length) return 'loans-emi';            // default finance view = Banking · Loans & EMI (matches the menu default)
    if (p[0] !== 'banking') return null;
    var sub = ALIAS[p[1]] || p[1] || 'loans-emi';
    if (!VIEWS[sub]) return null;
    return sub;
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
      return state.data;
    }).catch(function (e) { state.loading = null; throw e; });
    return state.loading;
  }

  function showError() {
    host.hidden = false;
    host.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><div><strong>Banking data could not be loaded.</strong> Check your connection and try again.<br><button class="ab-btn ab-btn-sm" type="button" id="abRetry" style="margin-top:8px">Retry</button></div></div>';
    var b = doc.getElementById('abRetry'); if (b) b.addEventListener('click', function () { state.loading = null; route(); });
  }

  function showSkeleton() {
    host.hidden = false;
    host.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:16px;width:34%"></div><div class="ab-skel" style="height:44px;margin-top:16px"></div><div class="ab-grid-4" style="margin-top:16px"><div class="ab-skel" style="height:96px"></div><div class="ab-skel" style="height:96px"></div><div class="ab-skel" style="height:96px"></div><div class="ab-skel" style="height:96px"></div></div><div class="ab-skel" style="height:180px;margin-top:16px"></div></div>';
  }

  function route() {
    var sub = currentBankingSub();
    if (!sub) {
      if (state.shown) { state.shown = null; host.hidden = true; host.innerHTML = ''; if (state.ticker) state.ticker = false; }
      host.hidden = true;
      return;
    }
    if (!state.data) {
      showSkeleton();
      load().then(function () { host.hidden = true; host.innerHTML = ''; route(); }).catch(showError);
      return;
    }
    host.hidden = false;
    if (!state.ticker) buildShell();
    if (state.shown === sub) return;
    var prevShown = state.shown;
    state.shown = sub;
    var viewDef = VIEWS[sub];
    var view = doc.getElementById('abView-' + viewDef.key);
    var viewsHost = doc.getElementById('abViews');
    if (!view) {
      view = doc.createElement('section');
      view.className = 'ab-view ab-reveal';
      view.id = 'abView-' + viewDef.key;
      view.setAttribute('aria-label', sub.replace(/-/g, ' '));
      viewsHost.appendChild(view);
    }
    Array.prototype.forEach.call(viewsHost.children, function (v) { v.hidden = v !== view; });
    var mod = root.SHDashboards && root.SHDashboards[viewDef.mod];
    if (!mod || !mod.mount) { view.innerHTML = '<div class="ab-empty">Dashboard module failed to load.</div>'; return; }
    if (!state.mounted[viewDef.key]) {
      state.mounted[viewDef.key] = true;
      try {
        mod.mount(view, { banks: state.data.banks, meta: state.data.meta, cards: state.data.cards, core: C });
      } catch (e) {
        view.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>This dashboard could not start: ' + C.esc(e.message || e) + '</span></div>';
        state.mounted[viewDef.key] = false;
      }
    }
    // Re-show reveal animation when switching views
    view.classList.remove('ab-reveal'); void view.offsetWidth; view.classList.add('ab-reveal');
    if (C && C.initCarousels) C.initCarousels(view);
    if (C && C.wireCloseButtons) C.wireCloseButtons(host);
    // Switching sub-pill: bring the user to the top of the dashboard, clear of the sticky header + menu.
    if (prevShown && prevShown !== sub) {
      var hdr = doc.querySelector('.sh-lg'), menu = doc.querySelector('.fm');
      var off = (hdr ? hdr.getBoundingClientRect().height : 0) + (menu ? menu.getBoundingClientRect().height : 0) + 14;
      var y = host.getBoundingClientRect().top + root.pageYOffset - off;
      root.scrollTo({ top: Math.max(0, y), behavior: C.reduce.matches ? 'auto' : 'smooth' });
    }
  }

  // Close any open drawer/modal when the banking view changes or is left.
  doc.addEventListener('sh-finance-route', function () { if (C) C.closeOverlay(); setTimeout(route, 0); });
  root.addEventListener('hashchange', function () { if (C) C.closeOverlay(); route(); });
  root.addEventListener('popstate', function () { if (C) C.closeOverlay(); route(); });
  route();
})(typeof window !== 'undefined' ? window : globalThis);
