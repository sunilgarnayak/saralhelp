/* SaralHelp Local — tab bar + service directory panels below the map (page 16).
   Served from R2: https://saralhelp.com/media/site/local-tabs.v4.js
   Tabs: MyNeta (existing #local-reps — untouched), Hospitals, Schools & Colleges, Government Offices,
   Public Utility Office, Tourist Attraction. All service tabs and the map's Civic directory/pins share
   the single dataset produced by local-directory-engine.v1.js (window.SHLocalDir): India Post +
   Nominatim/Photon geocoding, Overpass (5→15→25→40 km), Wikipedia GeoSearch enrichment, India Post
   post offices, local dataset layer, dedupe, Haversine sort, 24h cache. No invented POIs. */
(function () {
  'use strict';
  var nav = document.getElementById('localTabs');
  if (!nav) return;
  var tabs = [].slice.call(nav.querySelectorAll('[data-ltab]'));
  var reps = document.getElementById('local-reps');
  var panels = {
    hospitals: document.getElementById('ltab-hospitals'),
    schools: document.getElementById('ltab-schools'),
    government: document.getElementById('ltab-government'),
    utility: document.getElementById('ltab-utility'),
    tourism: document.getElementById('ltab-tourism')
  };
  var ICONS = {
    hospitals: '<path d="M12 5v14M5 12h14"/>',
    schools: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    government: '<path d="M3 21h18M4 10h16M5 6l7-3 7 3M6 10v8M10 10v8M14 10v8M18 10v8"/>',
    utility: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    tourism: '<path d="M3 21h18M5 21V10M19 21V10M3 10l9-6 9 6M9 21v-5h6v5"/>',
    pin: '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'
  };
  var CFG = {
    hospitals: { key: 'hospitals', label: 'Hospitals', one: 'hospital', color: '#BE1E44', mapCats: ['hospital'] },
    schools: { key: 'schools', label: 'Schools & Colleges', one: 'school or college', color: '#6D28D9', mapCats: ['school'] },
    government: { key: 'government', label: 'Government Offices', one: 'government office', color: '#4F46E5', mapCats: ['government', 'police', 'courthouse', 'post_office'] },
    utility: { key: 'utility', label: 'Public Utility Offices', one: 'public utility office', color: '#B45309', mapCats: ['utility', 'fire', 'bank'] },
    tourism: { key: 'tourism', label: 'Tourist Attractions', one: 'tourist attraction', color: '#0F7A55', mapCats: ['tourism'] }
  };
  var active = 'myneta';
  var ds = null, loading = false, loadingProgress = '', lastError = '';
  var tabLabels = {};
  tabs.forEach(function (t) { tabLabels[t.getAttribute('data-ltab')] = t.textContent; });

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function safeUrl(u) { u = String(u || '').trim(); if (/^https?:\/\//i.test(u)) return u; if (/^www\./i.test(u)) return 'https://' + u; return ''; }
  function pretty(s) { s = String(s || '').trim(); if (!s) return ''; if (s === s.toUpperCase()) s = s.toLowerCase(); return s.replace(/(^|[\s\-/])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function fmtDist(km) { return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km'; }
  function isReduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function prettyState(s) { return pretty(String(s || '').replace(/\bAndaman And Nicobar\b/i, 'Andaman and Nicobar').replace(/\bJammu And Kashmir\b/i, 'Jammu & Kashmir')); }

  function ctx() {
    var place = ds && ds.place ? ds.place : null;
    var query = (ds && ds.query) || (place && place.query) || '';
    var pn = place && (place.name || place.block || place.district) ? pretty(place.name || place.block || place.district) : (pretty(query) || '');
    if (pn && /^\d{6}$/.test(pn)) pn = 'PIN ' + pn;
    return {
      place: place, name: pn || 'this area', state: prettyState(place && place.state || ''),
      pin: place && place.pin || '', radius: ds && ds.radiusKm || 0, query: query,
      tag: place && place.pin ? 'PIN ' + place.pin + (place.state ? ' · ' + prettyState(place.state) : '') : (pn ? pn + (place && place.state ? ' · ' + prettyState(place.state) : '') : '')
    };
  }
  function headHtml(name, subtitle) {
    var cfg = CFG[name], c = ctx();
    var title = c.query ? cfg.label + ' near ' + c.name : cfg.label;
    return '<div class="shsvc-head"><div><h2>' + esc(title) + '</h2><p id="shsvc-sub-' + name + '">' + esc(subtitle || '') + '</p></div>' +
      (c.tag && c.query ? '<span class="shsvc-tag">' + esc(c.tag) + '</span>' : '') + '</div>';
  }
  function emptyHtml(msg, retryName) {
    return '<div class="shsvc-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS.pin + '</svg><span>' + msg + '</span>' +
      (retryName ? '<button type="button" data-retry="' + esc(retryName) + '">Retry</button>' : '') + '</div>';
  }
  function errorHtml(name, msg) {
    return '<div class="shsvc-state is-error"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS.alert + '</svg><span>' + esc(msg || 'Live places could not load right now.') + '</span><button type="button" data-retry="' + esc(name) + '">Retry</button></div>';
  }
  function skeletonHtml(name) {
    var cfg = CFG[name]; var cards = '';
    for (var i = 0; i < 6; i++) cards += '<div class="shsvc-skel" aria-hidden="true"><span class="shsvc-skel-top"></span><span class="shsvc-skel-title"></span><span class="shsvc-skel-line"></span><span class="shsvc-skel-line short"></span><span class="shsvc-skel-actions"></span></div>';
    return headHtml(name, loadingProgress ? ('Searching ' + cfg.label.toLowerCase() + ' ' + loadingProgress + '…') : ('Finding ' + cfg.label.toLowerCase() + ' around ' + ctx().name + '…')) +
      '<div class="shsvc-grid" aria-busy="true">' + cards + '</div>';
  }

  function iconSvg(name, cls) {
    return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.pin) + '</svg>';
  }
  function cardHtml(name, p, i) {
    var cfg = CFG[name];
    var dir = 'https://www.google.com/maps/dir/?api=1&destination=' + (+p.lat).toFixed(6) + ',' + (+p.lon).toFixed(6);
    var tel = p.phone ? 'tel:' + String(p.phone).replace(/[^\d+]/g, '') : '';
    var web = safeUrl(p.website);
    var img = safeUrl(p.imageUrl);
    var meta = [];
    if (tel && String(p.phone).replace(/\D/g, '').length >= 6) meta.push('<a href="' + esc(tel) + '">' + esc(p.phone) + '</a>');
    if (p.hours) meta.push(esc(p.hours));
    if (web) meta.push('<a href="' + esc(web) + '" target="_blank" rel="noopener noreferrer">Website</a>');
    else if (p.source === 'Wikipedia') meta.push('<a href="' + esc(web || p.website) + '" target="_blank" rel="noopener noreferrer">Wikipedia</a>');
    var thumb = img
      ? '<span class="shsvc-thumb"><img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'is-fallback\');this.remove()"><span class="shsvc-thumb-fb" aria-hidden="true">' + iconSvg(name) + '</span></span>'
      : '<span class="shsvc-thumb is-fallback"><span class="shsvc-thumb-fb" aria-hidden="true">' + iconSvg(name) + '</span></span>';
    return '<article class="shsvc-card" style="--c:' + cfg.color + '">' +
      '<div class="shsvc-top"><span class="shsvc-type">' + iconSvg(name) + esc(p.subType || cfg.label) + '</span>' +
      '<span class="shsvc-dist">' + esc(fmtDist(p.distanceKm)) + ' away</span></div>' +
      '<div class="shsvc-body">' + thumb +
        '<div class="shsvc-text"><h3 class="shsvc-name">' + esc(p.name) + '</h3>' +
          (p.summary ? '<p class="shsvc-sum">' + esc(p.summary) + '</p>' : '') +
          (p.address ? '<p class="shsvc-addr">' + esc(p.address) + '</p>' : '') +
          (meta.length ? '<p class="shsvc-meta">' + meta.join(' · ') + '</p>' : '') +
        '</div>' +
      '</div>' +
      '<div class="shsvc-actions"><button type="button" class="shsvc-btn shsvc-btn-primary" data-viewmap="' + i + '">View on Map</button>' +
      '<a class="shsvc-btn" href="' + esc(dir) + '" target="_blank" rel="noopener noreferrer">Directions</a>' +
      '<span class="shsvc-src">' + esc(p.source || '') + '</span></div></article>';
  }

  function paintEmpty(name, msg, expandable) {
    var panel = panels[name]; if (!panel) return;
    panel.innerHTML = headHtml(name, '') + emptyHtml(msg) +
      (expandable ? '<div class="shsvc-expand-wrap"><button type="button" class="shsvc-btn shsvc-btn-primary shsvc-expand" data-expand="40">Expand search to 40 km</button></div>' : '');
  }

  function paint(name) {
    var panel = panels[name]; if (!panel) return;
    var cfg = CFG[name];
    panel.classList.remove('is-loading');
    if (!ds) {
      if (loading) {
        panel.innerHTML = skeletonHtml(name);
        panel._items = [];
        return;
      }
      panel.innerHTML = headHtml(name, '') + emptyHtml('Search a PIN code or place name in the <strong>hero search</strong> or the <strong>map search</strong> to list ' + esc(cfg.label.toLowerCase()) + ' near you.');
      var sub0 = document.getElementById('shsvc-sub-' + name);
      if (sub0) sub0.textContent = 'Search a place or PIN code above and the ' + cfg.label.toLowerCase() + ' around it load here.';
      panel._items = [];
      return;
    }
    var items = (ds.tabs && ds.tabs[name]) || [];
    var c = ctx();
    var where = ds.statewide
      ? ' near ' + c.name + (c.state ? ', ' + c.state : '')
      : ' within ' + c.radius + ' km of ' + c.name + (c.state ? ', ' + c.state : '');
    var sub = items.length
      ? items.length + ' place' + (items.length === 1 ? '' : 's') + where + (c.pin ? ' · PIN ' + c.pin : '') + ' · nearest first.' + (ds.statewide ? ' Includes state-wide listings.' : '') + (ds.errors && ds.errors.length ? ' · Some live sources timed out.' : '')
      : 'No ' + cfg.one + ' found within ' + (c.radius || 25) + ' km of ' + c.name + (c.state ? ', ' + c.state : '') + (ds.errors && ds.errors.length ? ' · Some live sources timed out.' : '');
    var html = headHtml(name, sub);
    if (!items.length) {
      html += emptyHtml('No ' + esc(cfg.one) + ' is listed in the live sources within ' + (c.radius || 25) + ' km of <strong>' + esc(c.name) + '</strong>.');
      html += '<div class="shsvc-expand-wrap"><button type="button" class="shsvc-btn shsvc-btn-primary shsvc-expand" data-expand="40">Expand search to 40 km</button></div>';
      panel.innerHTML = html; panel._items = [];
      return;
    }
    html += '<div class="shsvc-grid">' + items.map(function (p, i) { return cardHtml(name, p, i); }).join('') + '</div>';
    panel.innerHTML = html;
    panel._items = items;
  }

  function updateCounts() {
    tabs.forEach(function (t) {
      var k = t.getAttribute('data-ltab'); if (k === 'myneta') return;
      var base = tabLabels[k] || (CFG[k] && CFG[k].label) || k;
      var n = ds && ds.tabs && ds.tabs[k] ? ds.tabs[k].length : 0;
      t.innerHTML = esc(base) + (ds ? ' <span class="shtab-n">' + n + '</span>' : '');
      if (CFG[k]) t.setAttribute('aria-label', base + (ds ? ' — ' + n + ' places' : ''));
    });
  }
  function renderActive() { if (active !== 'myneta') paint(active); }

  function setTab(name, opts) {
    if (!name || (name !== 'myneta' && !panels[name])) return;
    active = name;
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-ltab') === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (CFG[t.getAttribute('data-ltab')]) t.classList.remove('is-active');
      if (on && name !== 'myneta') t.classList.add('is-active');
    });
    if (reps) reps.hidden = name !== 'myneta';
    Object.keys(panels).forEach(function (k) { if (panels[k]) panels[k].hidden = k !== name; });
    // filter/highlight matching pins in the map above (null = show all civic pins again)
    try {
      window.dispatchEvent(new CustomEvent('shlocaldir:tabfilter', { detail: { tab: name === 'myneta' ? null : name, cats: name === 'myneta' ? null : (CFG[name] ? CFG[name].mapCats : null) } }));
    } catch (e) {}
    if (name !== 'myneta') paint(name);
    if (opts && opts.focus) { var cur = tabs.filter(function (t) { return t.getAttribute('data-ltab') === name; })[0]; if (cur) cur.focus(); }
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { setTab(t.getAttribute('data-ltab')); });
    t.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(t), n = null;
      if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') n = tabs[0];
      else if (e.key === 'End') n = tabs[tabs.length - 1];
      if (!n) return;
      e.preventDefault();
      setTab(n.getAttribute('data-ltab'), { focus: true });
    });
  });

  Object.keys(panels).forEach(function (name) {
    var panel = panels[name]; if (!panel) return;
    panel.addEventListener('click', function (e) {
      var rb = e.target.closest('[data-retry]');
      if (rb) {
        var cur = window.SHLocalDir && window.SHLocalDir.current();
        if (cur && cur.query && window.SHLocalDir) window.SHLocalDir.search(cur.query, { force: true, fallback: cur.place ? { lat: cur.place.lat, lng: cur.place.lng, state: cur.place.state } : null });
        return;
      }
      var ex = e.target.closest('[data-expand]');
      if (ex) { if (window.SHLocalDir) window.SHLocalDir.expand(Number(ex.getAttribute('data-expand')) || 40); return; }
      var mb = e.target.closest('[data-viewmap]');
      if (!mb) return;
      var idx = parseInt(mb.getAttribute('data-viewmap'), 10);
      var p = panel._items && panel._items[idx]; if (!p) return;
      var c = ctx();
      window.dispatchEvent(new CustomEvent('shmap:focus', { detail: { lat: p.lat, lng: p.lon, zoom: 16.5, label: p.name, state: c.place && c.place.state || '', poi: p } }));
      var frame = document.getElementById('shmapFrame');
      if (frame && frame.scrollIntoView) frame.scrollIntoView({ behavior: isReduced() ? 'auto' : 'smooth', block: 'center' });
    });
  });

  // engine events (single shared dataset for map + tabs)
  window.addEventListener('shlocaldir:loading', function (ev) {
    loading = true; loadingProgress = ''; lastError = '';
    var q = ev && ev.detail && ev.detail.query; if (q) loadingProgress = 'near ' + pretty(q);
    updateCounts(); renderActive();
  });
  window.addEventListener('shlocaldir:progress', function (ev) {
    loading = true; loadingProgress = (ev && ev.detail && ev.detail.phase) ? 'within ' + ev.detail.phase : '';
    if (active !== 'myneta' && !ds) { var sub = document.getElementById('shsvc-sub-' + active); if (sub) sub.textContent = 'Searching ' + CFG[active].label.toLowerCase() + ' ' + loadingProgress + '…'; }
  });
  window.addEventListener('shlocaldir:update', function (ev) {
    ds = ev && ev.detail || null; loading = false; lastError = ''; loadingProgress = '';
    updateCounts(); renderActive();
  });
  window.addEventListener('shlocaldir:error', function (ev) {
    loading = false; lastError = ev && ev.detail && ev.detail.message || 'Directory lookup failed.'; ds = null;
    updateCounts();
    if (active !== 'myneta' && panels[active]) panels[active].innerHTML = headHtml(active, '') + errorHtml(active, lastError);
  });

  // start on MyNeta; existing reps panel keeps its own logic
  if (reps) { reps.setAttribute('role', 'tabpanel'); reps.setAttribute('aria-labelledby', 'shtab-myneta'); }
  updateCounts();
  setTab('myneta');
})();
