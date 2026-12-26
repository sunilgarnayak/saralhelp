/* SaralHelp - IPO calendar widget for Finance -> Markets -> Live Indices (bottom).
   Source: wp/ipo-widget.js. R2: media/site/ipo-widget.v7.js (immutable; bump every change).
   v6 (2026-12-26): single document-level MutationObserver (childList+subtree) mounts the widget whenever #mkBody appears or re-renders; v5 observed only a body that did not exist yet at first route event.
   v5 (2026-12-26): the router removes the old #mkBody (it lives in #abViews, outside the view panel) and creates a fresh one on some route changes, so the observer now also watches the host's parent and mountIfPossible re-finds #mkBody by id. Mounting on load was lost because the observer watched a detached node.
   v7 (2026-12-26): Apple/Google redesign - sans display, summary stat tiles (Open now / Upcoming / Recently listed), monogram company tiles, hairline card rows, tinted pills.
   v4 (2026-12-26): buildRoot is plain DOM nodes (createElement/textContent) - no innerHTML string assignment under the site's Trusted Types CSP; shell icon uses a trustedTypes policy.
   v3 (2026-12-26): mounts right away and re-appends itself through a #mkBody MutationObserver (the router re-renders #mkBody synchronously on the same route event).
   v1 (2026-12-26): replaces the retired IPOs & ETFs sub-tab. Mounts inside #mkBody at the bottom of
   the Live Indices view, reads /wp-json/saralhelp/v1/markets/ipos (NSE public issue data, normalised
   server-side), shows open issues, upcoming issues and recently listed IPOs; refreshes every 2 min
   while the tab is active. Never estimates prices or dates - missing values print a dash. */
(function (root) {
  'use strict';
  var doc = root.document;
  var API = 'https://saralhelp.com/wp-json/saralhelp/v1/markets/ipos';
  var NSE_URL = 'https://www.nseindia.com/market-data/all-upcoming-issues-ipo';
  var REFRESH_MS = 120000;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>';
  var ICON_REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4.5V11h-6"/></svg>';

  var state = {
    active: false, root: null, body: null, updated: null, status: null,
    data: null, fetchedAt: 0, loading: false, error: null, requestId: 0,
    timer: null, globalObserver: null, pendingMount: false
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function parseISO(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    var p = iso.split('-');
    return { y: +p[0], m: +p[1], d: +p[2] };
  }
  function dayUTC(iso) {
    var p = parseISO(iso);
    return p ? Date.UTC(p.y, p.m - 1, p.d) : null;
  }
  function todayIST() {
    try {
      var s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    } catch (e) {}
    var t = new Date(Date.now() + 330 * 60000);
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
  }
  function diffDays(fromISO, toISO) {
    var a = dayUTC(fromISO), b = dayUTC(toISO);
    if (a == null || b == null) return null;
    return Math.round((b - a) / 86400000);
  }
  function fmtDayMonth(iso) {
    var p = parseISO(iso);
    return p ? p.d + ' ' + MON[p.m - 1] : '';
  }
  function fmtFull(iso) {
    var p = parseISO(iso);
    if (!p) return '';
    var wd = WDAY[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
    return wd + ', ' + p.d + ' ' + MON[p.m - 1];
  }
  function inr(n) {
    if (!isNum(n)) return '';
    var s = (Math.round(n * 100) / 100).toString();
    var parts = s.split('.');
    var last3 = parts[0].slice(-3), rest = parts[0].slice(0, -3);
    if (rest) last3 = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
    return last3 + (parts[1] ? '.' + parts[1] : '');
  }
  function fmtBand(it) {
    if (isNum(it.priceMin) && isNum(it.priceMax)) {
      return it.priceMin === it.priceMax ? '\u20B9' + inr(it.priceMin) : '\u20B9' + inr(it.priceMin) + '\u2013' + inr(it.priceMax);
    }
    var t = it.priceText;
    if (!t) return '\u2014';
    return String(t).replace(/Rs\.?\s*/gi, '\u20B9').replace(/\s+to\s+/i, '\u2013').replace(/\s*-\s*/, '\u2013');
  }
  function catLabel(c) {
    c = String(c || '').trim();
    if (/^equity$/i.test(c)) return 'Mainboard';
    if (/^sme$/i.test(c)) return 'SME';
    return c;
  }
  function isSme(c) { return /sme/i.test(String(c || '')); }
  function shortType(t) {
    t = String(t || '').trim();
    var key = t.toLowerCase();
    if (key === 'offer for sale + fresh issue') return 'OFS + fresh issue';
    if (key === 'offer for sale') return 'Offer for sale (OFS)';
    if (key === 'fresh issue') return 'Fresh issue';
    return t;
  }
  function istTime(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    } catch (e) { return ''; }
  }
  function chip(cat) {
    if (!cat) return '';
    return '<span class="ipow-chip' + (isSme(cat) ? ' is-sme' : '') + '">' + esc(cat) + '</span>';
  }
  var ICON_CAL = '<svg class="ipow-cal-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>';
  function initials(name) {
    var words = String(name || '').replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) {
      return w && !/^(limited|ltd|india|indian|and|of|the|pvt|private|company|co)$/i.test(w);
    });
    if (!words.length) words = String(name || 'IPO').split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  function tone(name) {
    var s = 0, str = String(name || '');
    for (var i = 0; i < str.length; i++) s = (s * 31 + str.charCodeAt(i)) % 997;
    return s % 4;
  }
  function ico(name, small) {
    return '<span class="ipow-ico t' + tone(name) + (small ? ' is-sm' : '') + '" aria-hidden="true">' + esc(initials(name)) + '</span>';
  }
  function dateTile(iso) {
    var p = parseISO(iso);
    if (!p) return '<span class="ipow-date" aria-hidden="true"><b>\u2014</b><span>\u2014</span></span>';
    return '<span class="ipow-date" aria-hidden="true"><b>' + esc(pad(p.d)) + '</b><span>' + esc(MON[p.m - 1] || '') + '</span></span>';
  }

  function upcomingWhen(it, today) {
    var diff = diffDays(today, it.startDate);
    if (diff == null) return null;
    if (diff > 1) return { text: 'Opens in ' + diff + ' days', cls: diff <= 3 ? 'is-soon' : '' };
    if (diff === 1) return { text: 'Opens tomorrow', cls: 'is-soon' };
    if (diff === 0) return { text: 'Opens today', cls: 'is-soon' };
    var endDiff = diffDays(today, it.endDate);
    if (endDiff != null && endDiff >= 0) return { text: 'Bidding open', cls: 'is-soon' };
    return { text: 'Closed', cls: '' };
  }
  function currentWhen(it, today) {
    var left = diffDays(today, it.endDate);
    if (left == null) return 'Bidding open';
    if (left < 0) return 'Closed';
    if (left === 0) return 'Closes today';
    if (left === 1) return 'Closes tomorrow';
    return 'Closes in ' + left + ' days';
  }

  function renderUpcoming(it, today) {
    var cat = catLabel(it.category);
    var bits = [];
    if (it.startDate || it.endDate) bits.push(ICON_CAL + '<span>' + esc(fmtDayMonth(it.startDate) || '\u2014') + ' \u2013 ' + esc(fmtDayMonth(it.endDate) || '\u2014') + '</span>');
    if (it.issueType) bits.push('<span>' + esc(shortType(it.issueType)) + '</span>');
    var when = upcomingWhen(it, today);
    var pill = when ? '<span class="ipow-when-pill' + (when.cls ? ' ' + when.cls : '') + '">' + esc(when.text) + '</span>' : '';
    return '<li class="ipow-row">' + dateTile(it.startDate) +
      '<div class="ipow-main"><div class="ipow-name-line"><h5 class="ipow-name">' + esc(it.name) + '</h5>' + chip(cat) + '</div>' +
        '<div class="ipow-meta">' + bits.join('<i aria-hidden="true">\u00B7</i>') + '</div></div>' +
      '<div class="ipow-price"><span class="ipow-price-k">Price band</span><span class="ipow-price-v">' + esc(fmtBand(it)) + '</span></div>' +
      '<div class="ipow-when">' + pill + '</div>' +
      '</li>';
  }

  function renderCurrent(it, today) {
    var cat = catLabel(it.category);
    var meta = [];
    if (cat) meta.push(chip(cat));
    if (it.issueType) meta.push('<span>' + esc(shortType(it.issueType)) + '</span>');
    return '<article class="ipow-open-card">' +
      '<div class="ipow-open-top">' + ico(it.name) + '<span class="ipow-live"><i aria-hidden="true"></i>Bidding open</span><span class="ipow-open-when">' + esc(currentWhen(it, today)) + '</span></div>' +
      '<h5 class="ipow-open-name">' + esc(it.name) + '</h5>' +
      '<div class="ipow-open-meta">' + meta.join(' ') + '</div>' +
      '<div class="ipow-open-foot"><div><span class="ipow-price-k">Price band</span><span class="ipow-open-band">' + esc(fmtBand(it)) + '</span></div>' +
        '<span class="ipow-open-dates">' + esc(fmtDayMonth(it.startDate) || '\u2014') + ' \u2013 ' + esc(fmtDayMonth(it.endDate) || '\u2014') + '</span></div>' +
      '</article>';
  }

  function renderRecent(it, today) {
    var listed = '';
    if (it.listingDate) {
      var dd = diffDays(it.listingDate, today);
      listed = dd === 0 ? 'Listed today' : dd === 1 ? 'Listed yesterday' : 'Listed ' + fmtDayMonth(it.listingDate);
    }
    return '<li class="ipow-rec">' + ico(it.name, true) +
      '<div class="ipow-rec-main"><span class="ipow-rec-name">' + esc(it.name) + '</span>' +
        '<span class="ipow-rec-bot">' + (it.symbol ? '<span class="ipow-sym">' + esc(it.symbol) + '</span>' : '') + '<span>' + esc(listed) + '</span></span></div>' +
      '<span class="ipow-rec-px">' + esc(fmtBand(it)) + '</span>' +
      '</li>';
  }

  function setUpdated() {
    if (!state.updated) return;
    if (state.data) {
      state.updated.innerHTML = ICON_CLOCK + '<span>Updated ' + esc(istTime(state.data.as_of)) + ' IST' + (state.data.stale ? ' \u00B7 cached' : '') + '</span>';
    } else if (state.error && !state.loading) {
      state.updated.innerHTML = ICON_CLOCK + '<span>Update unavailable</span>';
    } else {
      state.updated.innerHTML = ICON_CLOCK + '<span>Loading NSE list\u2026</span>';
    }
  }

  function statTile(label, value, sub, cls) {
    return '<div class="ipow-stat' + (cls ? ' ' + cls : '') + '"><span class="ipow-stat-k">' + esc(label) + '</span><b class="ipow-stat-v">' + esc(value) + '</b><span class="ipow-stat-s">' + esc(sub) + '</span></div>';
  }
  function renderBody() {
    if (!state.body) return;
    var d = state.data;
    if (!d) {
      if (state.error && !state.loading) {
        state.body.removeAttribute('aria-busy');
        state.body.innerHTML = '<div class="ipow-alert" role="alert"><span>The NSE IPO list could not be loaded right now. Check your connection and try again.</span><button type="button" data-ipow-retry>Try again</button></div>';
      } else {
        state.body.setAttribute('aria-busy', 'true');
        state.body.innerHTML = '<div class="ipow-stats"><div class="ipow-skel ipow-skel-stat" aria-hidden="true"></div><div class="ipow-skel ipow-skel-stat" aria-hidden="true"></div><div class="ipow-skel ipow-skel-stat" aria-hidden="true"></div></div><div class="ipow-skel" aria-hidden="true"></div><div class="ipow-skel" aria-hidden="true"></div>';
      }
      setUpdated();
      return;
    }
    var today = todayIST();
    var cur = (d.current || []).slice();
    var up = (d.upcoming || []).slice().sort(function (a, b) {
      var sa = a.startDate || '9999-99-99', sb = b.startDate || '9999-99-99';
      return sa === sb ? String(a.name || '').localeCompare(String(b.name || '')) : sa.localeCompare(sb);
    });
    var recent = (d.recent || []).slice(0, 6);
    var next = up.length ? up[0] : null;
    var html = '';
    if (state.error) {
      html += '<div class="ipow-alert ipow-banner" role="status"><span>Could not refresh from NSE \u2014 showing the last loaded list.</span><button type="button" data-ipow-retry>Try again</button></div>';
    }
    var openSub = cur.length ? 'Bidding on NSE now' : (next && next.startDate ? 'Next ' + fmtFull(next.startDate) : 'Nothing right now');
    var upSub = up.length ? 'Earliest ' + fmtDayMonth(up[0].startDate) : 'No upcoming issues';
    var recSub = recent.length ? 'Latest ' + fmtDayMonth(recent[0].listingDate) : 'No recent listings';
    html += '<div class="ipow-stats" aria-label="IPO summary">' +
      statTile('Open now', String(cur.length), openSub, cur.length ? 'is-live' : 'is-open') +
      statTile('Upcoming', String(up.length), upSub, 'is-dark') +
      statTile('Recently listed', String(recent.length), recSub, 'is-blue') +
      '</div>';
    if (cur.length) {
      html += '<section class="ipow-open" aria-label="IPOs open for bidding now"><div class="ipow-sec-head"><h4 class="ipow-col-title">Open for bidding</h4><span class="ipow-count">' + cur.length + '</span></div>' +
        '<div class="ipow-open-grid">' + cur.map(function (it) { return renderCurrent(it, today); }).join('') + '</div></section>';
    } else if (next) {
      html += '<div class="ipow-notice"><span class="ipow-quiet-dot" aria-hidden="true"></span><span class="ipow-notice-msg">No IPO is open for bidding right now.</span>' +
        '<span class="ipow-notice-next"><span class="ipow-next-label">Next up</span><b>' + esc(next.name) + '</b>' + (next.startDate ? '<span class="ipow-next-when">Opens ' + esc(fmtFull(next.startDate)) + '</span>' : '') + '</span></div>';
    }
    if (up.length || recent.length) {
      html += '<div class="ipow-grid"><section class="ipow-col" aria-label="Upcoming IPOs">' +
        '<div class="ipow-col-head"><h4 class="ipow-col-title">Upcoming IPOs</h4>' + (up.length ? '<span class="ipow-count">' + up.length + '</span>' : '') + '</div>';
      if (up.length) {
        html += '<ol class="ipow-list">' + up.map(function (it) { return renderUpcoming(it, today); }).join('') + '</ol>';
      } else {
        html += '<div class="ipow-empty">No upcoming IPOs are listed on NSE right now.</div>';
      }
      html += '</section>';
      if (recent.length) {
        html += '<aside class="ipow-side" aria-label="Recently listed IPOs"><div class="ipow-col-head"><h4 class="ipow-col-title">Recently listed</h4><span class="ipow-count">' + recent.length + '</span></div>' +
          '<ul class="ipow-recent">' + recent.map(function (it) { return renderRecent(it, today); }).join('') + '</ul></aside>';
      }
      html += '</div>';
    } else {
      html += '<div class="ipow-empty">No IPOs are open, upcoming or recently listed on NSE right now.</div>';
    }
    state.body.removeAttribute('aria-busy');
    state.body.innerHTML = html;
    setUpdated();
  }

  function finishFetch() {
    if (state.root) {
      var btn = state.root.querySelector('.ipow-refresh');
      if (btn) btn.removeAttribute('aria-busy');
    }
    if (state.status && state.data && !state.error) {
      state.status.textContent = 'IPO calendar updated at ' + istTime(state.data.as_of) + ' IST.';
    }
  }

  function fetchData() {
    if (state.loading) return;
    state.loading = true;
    state.error = null;
    var rid = ++state.requestId;
    if (state.root) {
      var btn = state.root.querySelector('.ipow-refresh');
      if (btn) btn.setAttribute('aria-busy', 'true');
    }
    if (!state.data) { renderBody(); } else { setUpdated(); }
    fetch(API + '?t=' + Date.now(), { cache: 'no-store', headers: { 'Accept': 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (t) {
        var j = JSON.parse(String(t).replace(/^\uFEFF/, ''));
        if (!j || typeof j !== 'object') throw new Error('Bad response');
        return j;
      })
      .then(function (j) {
        if (rid !== state.requestId) return;
        state.data = {
          as_of: j.as_of || new Date().toISOString(),
          stale: !!j.stale,
          current: Array.isArray(j.current) ? j.current : [],
          upcoming: Array.isArray(j.upcoming) ? j.upcoming : [],
          recent: Array.isArray(j.recent) ? j.recent : []
        };
        state.fetchedAt = Date.now();
        state.loading = false;
        finishFetch();
        renderBody();
      })
      .catch(function (e) {
        if (rid !== state.requestId) return;
        state.loading = false;
        state.error = (e && e.message) || 'network';
        state.fetchedAt = Date.now();
        finishFetch();
        renderBody();
      });
  }

  /* The site CSP is Trusted Types (require-trusted-types-for 'script'): assigning a string to
     innerHTML throws unless a trustedTypes policy created it. This host honours the default policy
     for unknown sinks, so a throwing innerHTML without one is swallowed - build nodes instead. */
  function dom(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.appendChild(doc.createTextNode(text));
    return n;
  }
  function trustedPolicy() {
    if (!root.trustedTypes || !root.trustedTypes.createPolicy) return null;
    try { return root.trustedTypes.createPolicy('sh-ipo-widget', { createHTML: function (s) { return s; } }); } catch (e) { return null; }
  }

  function buildRoot() {
    var el = dom('section', 'ipow');
    el.setAttribute('data-ipow', '');
    el.setAttribute('aria-labelledby', 'ipow-title');
    var head = dom('header', 'ipow-head');
    var intro = dom('div');
    var h3 = dom('h3', 'ipow-title', 'IPO Calendar'); h3.id = 'ipow-title';
    intro.appendChild(h3);
    intro.appendChild(dom('p', 'ipow-sub', 'Live NSE issues \u2014 open for bidding now, opening next and recently listed.'));
    var tools = dom('div', 'ipow-tools');
    var upd = dom('span', 'ipow-updated'); upd.setAttribute('data-ipow-updated', '');
    var btn = dom('button', 'ipow-refresh'); btn.type = 'button'; btn.setAttribute('aria-label', 'Refresh IPO calendar'); btn.title = 'Refresh IPO calendar';
    var tt = trustedPolicy();
    if (tt) btn.innerHTML = tt.createHTML(ICON_REFRESH);
    tools.appendChild(upd); tools.appendChild(btn);
    head.appendChild(intro); head.appendChild(tools);
    el.appendChild(head);
    var body = dom('div', 'ipow-body'); body.setAttribute('data-ipow-body', '');
    var status = dom('div', 'ipow-sr'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('data-ipow-status', '');
    var foot = dom('footer', 'ipow-foot');
    var src = dom('span', null, 'Source: ');
    var a = dom('a', null, 'NSE India'); a.href = NSE_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
    src.appendChild(a); src.appendChild(doc.createTextNode(' public issue data. Informational only, not investment advice.'));
    foot.appendChild(src);
    foot.appendChild(dom('span', null, 'Updates every 2 minutes while this tab is open'));
    el.appendChild(body); el.appendChild(status); el.appendChild(foot);
    el.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('.ipow-refresh, [data-ipow-retry]') : null;
      if (!t) return;
      e.preventDefault();
      fetchData();
    });
    state.body = el.querySelector('[data-ipow-body]');
    state.updated = el.querySelector('[data-ipow-updated]');
    state.status = el.querySelector('[data-ipow-status]');
    return el;
  }

  /* The router removes and re-creates #mkBody (#abViews) on route changes, so watch the document
     for child-list changes rather than one node: when #mkBody exists and lacks the widget, mount. */
  function observeGlobal() {
    if (state.globalObserver || !root.MutationObserver || !doc.body) return;
    state.globalObserver = new root.MutationObserver(function () {
      if (!state.active || state.pendingMount) return;
      var b = doc.getElementById('mkBody');
      if (b && state.root && state.root.parentNode === b) return;
      state.pendingMount = true;
      root.setTimeout(function () { state.pendingMount = false; mountIfPossible(); }, 0);
    });
    state.globalObserver.observe(doc.body, { childList: true, subtree: true });
  }

  function mountIfPossible() {
    if (!state.active) return;
    var body = doc.getElementById('mkBody');
    if (!body) return;
    observeGlobal();
    if (state.root && state.root.parentNode === body) return;
    if (!state.root) state.root = buildRoot();
    var attached = state.root.parentNode === body;
    if (!attached) {
      body.appendChild(state.root);
      if (!state.data && !state.loading) fetchData();
      else renderBody();
    } else if (!state.data && !state.loading && !state.error && !state.fetchedAt) {
      fetchData();
    }
  }

  function activate() {
    state.active = true;
    observeGlobal();
    // Mount right away if #mkBody already exists (skeleton inside it); otherwise the global observer
    // appends the widget as soon as the router creates #mkBody and renders the Live Indices view.
    mountIfPossible();
    if (!state.timer) {
      state.timer = root.setInterval(function () {
        if (state.active && !doc.hidden) fetchData();
      }, REFRESH_MS);
    }
    if (!state.data || Date.now() - state.fetchedAt > REFRESH_MS) {
      if (!state.loading) fetchData();
    }
  }
  function deactivate() {
    state.active = false;
    if (state.root && state.root.parentNode) state.root.parentNode.removeChild(state.root);
  }

  function routeFromHash() {
    var raw = (root.location && root.location.hash || '').replace(/^#/, '');
    try { raw = decodeURIComponent(raw); } catch (e) {}
    var p = raw.split('/').filter(Boolean);
    var studio = p[0] || 'banking';
    if (studio !== 'markets') return null;
    var sub = String(p[1] || '').split('?')[0];
    if (sub === 'stock-fundamentals' || sub === 'gold-silver') return sub;
    return 'live-indices';
  }

  doc.addEventListener('sh-finance-route', function (e) {
    var d = e.detail || {};
    if (d.studio === 'markets' && (d.sub === 'live-indices' || !d.sub)) activate();
    else deactivate();
  });
  root.addEventListener('hashchange', function () {
    if (routeFromHash() === 'live-indices') activate();
    else deactivate();
  });

  if (routeFromHash() === 'live-indices') activate();

  root.SHIPOWidget = {
    refresh: fetchData,
    routeFromHash: routeFromHash,
    _state: state
  };
})(window);
