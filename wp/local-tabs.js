/* SaralHelp Local — tab bar + bento service directory panels below the map (page 16).
   Served from R2: https://saralhelp.com/media/site/local-tabs.v9.js
   v9: registers the self-rendering Education tab (edu-atlas) — panels map + paint guard + badge skip.
   Tabs: MyNeta (existing #local-reps — untouched), Hospitals, Schools & Colleges, Government Offices,
   Public Utility Office, Tourist Attraction, Education. Every service tab renders a category bento: an accent count
   tile, the nearest/featured place, live stats, category tiles that filter the list, and a photo-led bento
   grid with progressive "Show more". Service tabs share the dataset from
   window.SHLocalDir (local-directory-engine); Education reads the official education-atlas dataset. */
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
    tourism: document.getElementById('ltab-tourism'),
    education: document.getElementById('ltab-education') // rendered by edu-atlas.vN.js (self-rendering)
  };
  var ICONS = {
    hospitals: '<path d="M12 5v14M5 12h14"/>',
    schools: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    government: '<path d="M3 21h18M4 10h16M5 6l7-3 7 3M6 10v8M10 10v8M14 10v8M18 10v8"/>',
    utility: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    tourism: '<path d="M3 21h18M5 21V10M19 21V10M3 10l9-6 9 6M9 21v-5h6v5"/>',
    pin: '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    hospital: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
    clinic: '<path d="M4 20V9l8-4 8 4v11"/><path d="M9 20v-5h6v5"/><path d="M12 7v4M10 9h4"/>',
    pharmacy: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    school: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    college: '<path d="M3 21h18M5 21V8l7-4 7 4v13"/><path d="M9 21v-6h6v6M9 9h.01M15 9h.01"/>',
    university: '<path d="M2 10 12 4l10 6-10 6-10-6Z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/><path d="M22 10v6"/>',
    post: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    police: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    court: '<path d="M12 3v18M5 7h14M5 7l-2 6h4l-2-6zM19 7l-2 6h4l-2-6z"/>',
    civic: '<path d="M3 21h18M4 10h16M5 6l7-3 7 3M6 10v8M10 10v8M14 10v8M18 10v8"/>',
    rto: '<path d="M5 17h14M6 17V9l2-4h8l2 4v8"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/><path d="M6 11h12"/>',
    bank: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    power: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    transport: '<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 20l-1 2M16 20l1 2"/><circle cx="8" cy="14" r="1"/><circle cx="16" cy="14" r="1"/>',
    fire: '<path d="M12 22c3.8 0 6.5-2.6 6.5-6 0-2.6-1.5-4.6-3.4-6.2-.3 1.4-1.1 2.3-2 2.7.2-2.9-1.2-6.1-4.1-8.5.2 2.7-1.1 4.6-2.6 6.4C5.2 12 5.5 13.8 5.5 16c0 3.4 2.7 6 6.5 6z"/>',
    fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M2 21h14M4 10h10M14 8h2l3 3v7a2 2 0 0 1-4 0V8"/>',
    fest: '<path d="m12 2 2.4 6.3L21 9l-5 4.2L17.6 20 12 16.4 6.4 20 8 13.2 3 9l6.6-.7L12 2z"/>',
    heritage: '<path d="M3 21h18M5 21V10M19 21V10M3 10l9-6 9 6M9 21v-5h6v5"/>',
    nature: '<path d="M12 22V12"/><path d="M12 12C7 12 4 9 4 4c5 0 8 3 8 8Z"/><path d="M12 15c4.5 0 7.5-2.5 8-7-4.6 0-7.4 2.5-8 7Z"/>',
    venue: '<path d="M3 9a9 9 0 0 1 18 0v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z"/><path d="M7 13v4a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3v-4"/>',
    other: '<circle cx="12" cy="12" r="9"/><path d="M12 8v.01M11 12h1v4h1"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    ext: '<path d="M7 17 17 7M8 7h9v9"/>'
  };
  var CFG = {
    hospitals: { key: 'hospitals', label: 'Hospitals', one: 'hospital', color: '#BE1E44', mapCats: ['hospital'] },
    schools: { key: 'schools', label: 'Schools & Colleges', one: 'school or college', color: '#5B21B6', mapCats: ['school'] },
    government: { key: 'government', label: 'Government Offices', one: 'government office', color: '#2F45C9', mapCats: ['government', 'police', 'courthouse', 'post_office'] },
    utility: { key: 'utility', label: 'Public Utility Offices', one: 'public utility office', color: '#B45309', mapCats: ['utility', 'fire', 'bank'] },
    tourism: { key: 'tourism', label: 'Tourist Attractions', one: 'tourist attraction', color: '#0F7A55', mapCats: ['tourism'] }
  };
  // Category families: first matching rule wins; `all` precedes, `other` is the fallback.
  var FAMILIES = {
    hospitals: [
      { key: 'all', label: 'All places', icon: 'grid' },
      { key: 'hospital', label: 'Hospitals', icon: 'hospital', re: /hospital|health cent|medical|nursing home|maternity/i },
      { key: 'clinic', label: 'Clinics & doctors', icon: 'clinic', re: /clinic|doctor|dispensar|diagnostic/i },
      { key: 'pharmacy', label: 'Pharmacies', icon: 'pharmacy', re: /pharmac|medical store|chemist|drug store/i },
      { key: 'other', label: 'Other care', icon: 'other', fallback: true }
    ],
    schools: [
      { key: 'all', label: 'All places', icon: 'grid' },
      { key: 'university', label: 'Universities', icon: 'university', re: /university|deemed/i },
      { key: 'college', label: 'Colleges', icon: 'college', re: /college|institute|polytechnic|academy/i },
      { key: 'school', label: 'Schools', icon: 'school', re: /school|kindergarten|vidyalaya|primary|secondary|higher secondary/i },
      { key: 'other', label: 'Other education', icon: 'other', fallback: true }
    ],
    government: [
      { key: 'all', label: 'All places', icon: 'grid' },
      { key: 'rto', label: 'RTO & transport', icon: 'rto', re: /\brto\b|regional transport/i },
      { key: 'post', label: 'Post offices', icon: 'post', re: /post office|head post|sub post|branch post/i },
      { key: 'police', label: 'Police stations', icon: 'police', re: /police|thana/i },
      { key: 'court', label: 'Courts', icon: 'court', re: /court|judicial|tribunal/i },
      { key: 'civic', label: 'Civic & district offices', icon: 'civic', re: /collector|tehsil|tahsil|municipal|nagar|block|town hall|government|ministry|passport|registrar|forest|revenue|treasury|office/i },
      { key: 'other', label: 'Other offices', icon: 'other', fallback: true }
    ],
    utility: [
      { key: 'all', label: 'All places', icon: 'grid' },
      { key: 'fire', label: 'Fire stations', icon: 'fire', re: /fire station|fire brigade/i },
      { key: 'fuel', label: 'Fuel stations', icon: 'fuel', re: /fuel|petrol|diesel|gas station/i },
      { key: 'bank', label: 'Banks & ATMs', icon: 'bank', re: /bank|atm|financial/i },
      { key: 'power', label: 'Power, water & telecom', icon: 'power', re: /electric|water|telecom|bsnl|gas office|energy|utility|power/i },
      { key: 'transport', label: 'Transport hubs', icon: 'transport', re: /bus station|railway|station|transport|public building/i },
      { key: 'other', label: 'Other utilities', icon: 'other', fallback: true }
    ],
    tourism: [
      { key: 'all', label: 'All places', icon: 'grid' },
      { key: 'fest', label: 'Festivals & culture', icon: 'fest', re: /festival|fair|culture|mela|yatra|utsav|carnival|jatra|puja|parba|pongal|bihu/i },
      { key: 'heritage', label: 'Temples & heritage', icon: 'heritage', re: /temple|religious|monument|heritage|fort|palace|museum|ruin|archaeolog|memorial|historic|manor|castle|stupa|tomb|church|mosque|dargah|shrine/i },
      { key: 'nature', label: 'Nature & parks', icon: 'nature', re: /waterfall|park|wildlife|sanctuary|lake|beach|hill|valley|nature|garden|zoo|viewpoint|spring/i },
      { key: 'venue', label: 'Attractions & venues', icon: 'venue', re: /stadium|arena|theme|cinema|theatre|theater|planetarium|gallery|arts|sports|picnic|camp/i },
      { key: 'other', label: 'Other attractions', icon: 'other', fallback: true }
    ]
  };
  var PAGE_SIZE = 12;
  var active = 'myneta';
  var ds = null, loading = false, loadingProgress = '', lastError = '';
  var tabLabels = {};
  tabs.forEach(function (t) { tabLabels[t.getAttribute('data-ltab')] = t.textContent; });

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function safeUrl(u) { u = String(u || '').trim(); if (/^https?:\/\//i.test(u)) return u; if (/^www\./i.test(u)) return 'https://' + u; return ''; }
  function pretty(s) { s = String(s || '').trim(); if (!s) return ''; if (s === s.toUpperCase()) s = s.toLowerCase(); return s.replace(/(^|[\s\-/])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function fmtDist(km) { return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km'; }
  function fmtNum(n) { try { return Number(n).toLocaleString('en-IN'); } catch (e) { return String(n); } }
  function isReduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function prettyState(s) { return pretty(String(s || '').replace(/\bAndaman And Nicobar\b/i, 'Andaman and Nicobar').replace(/\bJammu And Kashmir\b/i, 'Jammu & Kashmir')); }
  function iconSvg(name, cls) {
    return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.pin) + '</svg>';
  }
  function dirUrl(p) { return 'https://www.google.com/maps/dir/?api=1&destination=' + (+p.lat).toFixed(6) + ',' + (+p.lon).toFixed(6); }
  function telOf(p) { return p.phone ? 'tel:' + String(p.phone).replace(/[^\d+]/g, '') : ''; }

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
      (c.tag && c.query ? '<span class="shsvc-tag">' + iconSvg('pin') + esc(c.tag) + '</span>' : '') + '</div>';
  }
  function emptyHtml(msg, retryName) {
    return '<div class="shsvc-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS.pin + '</svg><span>' + msg + '</span>' +
      (retryName ? '<button type="button" data-retry="' + esc(retryName) + '">Retry</button>' : '') + '</div>';
  }
  function errorHtml(name, msg) {
    return '<div class="shsvc-state is-error"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS.alert + '</svg><span>' + esc(msg || 'Live places could not load right now.') + '</span><button type="button" data-retry="' + esc(name) + '">Retry</button></div>';
  }
  function skeletonHtml(name) {
    var cfg = CFG[name];
    var cards = '';
    for (var i = 0; i < 6; i++) cards += '<div class="shsvc-skel" aria-hidden="true"><span class="shsvc-skel-top"></span><span class="shsvc-skel-title"></span><span class="shsvc-skel-line"></span><span class="shsvc-skel-line short"></span><span class="shsvc-skel-actions"></span></div>';
    return headHtml(name, loadingProgress ? ('Searching ' + cfg.label.toLowerCase() + ' ' + loadingProgress + '…') : ('Finding ' + cfg.label.toLowerCase() + ' around ' + ctx().name + '…')) +
      '<div class="shb-skel-overview" aria-hidden="true"><span class="shb-skel-hero"></span><span class="shb-skel-feat"></span><span class="shb-skel-side"><i></i><i></i></span></div>' +
      '<div class="shb-grid" aria-busy="true">' + cards + '</div>';
  }

  /* ---------- Bento helpers ---------- */
  function familyOf(name, p) {
    var rules = FAMILIES[name] || [];
    var text = String(p.subType || '') + ' ' + String(p.name || '') + ' ' + String(p.summary || '').slice(0, 80);
    for (var i = 1; i < rules.length; i++) {
      var r = rules[i]; if (r.re && r.re.test(text)) return r.key;
    }
    return 'other';
  }
  function countsByFamily(name, items) {
    var counts = {};
    items.forEach(function (p) { var k = familyOf(name, p); counts[k] = (counts[k] || 0) + 1; });
    return counts;
  }
  function featureIndex(name, items) {
    var firstLogo = -1;
    var lim = Math.min(items.length, name === 'tourism' ? 16 : 12);
    for (var i = 0; i < lim; i++) {
      if (safeUrl(items[i].imageUrl)) {
        if (!items[i].logo) return i;
        if (firstLogo < 0) firstLogo = i;
      }
    }
    return firstLogo > -1 ? firstLogo : 0;
  }
  function familyForFilter(name, key, items) {
    if (key === 'all') return items.map(function (p, i) { return i; });
    return items.map(function (p, i) { return i; }).filter(function (i) { return familyOf(name, items[i]) === key; });
  }
  function placeMeta(p) {
    var meta = [];
    var tel = telOf(p);
    if (tel && String(p.phone).replace(/\D/g, '').length >= 6) meta.push('<a href="' + esc(tel) + '">' + esc(p.phone) + '</a>');
    if (p.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(p.email))) meta.push('<a href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a>');
    if (p.hours) meta.push(esc(p.hours));
    var web = safeUrl(p.website);
    if (web) meta.push('<a href="' + esc(web) + '" target="_blank" rel="noopener noreferrer">' + (/wikipedia\.org/i.test(web) ? 'Wikipedia' : 'Website') + '</a>');
    return meta;
  }
  function actionsHtml(idx, p) {
    return '<div class="shb-actions">' +
      '<button type="button" class="shb-btn shb-btn-primary" data-viewmap="' + idx + '">' + iconSvg('pin') + 'View on map</button>' +
      '<a class="shb-btn" href="' + esc(dirUrl(p)) + '" target="_blank" rel="noopener noreferrer">Directions' + iconSvg('ext') + '</a>' +
      '</div>';
  }

  function heroHtml(name, items, c) {
    var cfg = CFG[name];
    var counts = countsByFamily(name, items);
    var rules = FAMILIES[name].filter(function (r) { return r.key !== 'all'; });
    var activeCats = rules.filter(function (r) { return counts[r.key] > 0; });
    var featIdx = featureIndex(name, items);
    var feat = items[featIdx];
    var nearest = items[0];
    var featImg = safeUrl(feat.imageUrl);
    var featIsLogo = !!(feat.logo && featImg);
    var featSum = feat.summary || feat.address || '';
    var topFamily = activeCats.slice().sort(function (a, b) { return (counts[b.key] || 0) - (counts[a.key] || 0); })[0];
    var extent = ds && ds.statewide ? 'State-wide directory' : ('Within ' + (c.radius || 25) + ' km');
    var hero = '<article class="shb-tile shb-hero" style="--c:' + cfg.color + '">' +
        '<div class="shb-hero-top"><span class="shb-badge">' + iconSvg(name) + '</span><span class="shb-kicker">' + esc(cfg.label) + (c.query ? ' near ' + esc(c.name) : '') + '</span></div>' +
        '<div class="shb-hero-num">' + fmtNum(items.length) + '</div>' +
        '<div class="shb-hero-label">place' + (items.length === 1 ? '' : 's') + ' in this view</div>' +
        '<div class="shb-hero-foot"><span>' + iconSvg('pin') + 'Nearest ' + esc(fmtDist(nearest.distanceKm)) + '</span><span>' + esc(extent) + '</span></div>' +
      '</article>';
    var featureMedia = featImg
      ? (featIsLogo
        ? '<span class="shb-feat-media is-logo"><img src="' + esc(featImg) + '" alt="" loading="eager" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'is-fallback\');this.remove()"><span class="shb-feat-fb">' + iconSvg(name) + '</span></span>'
        : '<span class="shb-feat-media"><img src="' + esc(featImg) + '" alt="" loading="eager" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'is-fallback\');this.remove()"><span class="shb-feat-fb">' + iconSvg(name) + '</span></span>')
      : '<span class="shb-feat-media is-fallback"><span class="shb-feat-fb">' + iconSvg(name) + '</span><span class="shb-feat-tag">' + esc(feat.subType || cfg.label) + '</span></span>';
    var feature = '<article class="shb-tile shb-feature' + (featImg && !featIsLogo ? ' has-photo' : '') + (featIsLogo ? ' has-logo' : '') + '" style="--c:' + cfg.color + '">' +
        featureMedia +
        '<div class="shb-feat-body">' +
          '<span class="shb-kicker">' + (featIdx > 0 && featImg && !featIsLogo ? 'Featured place' : 'Nearest ' + esc(cfg.one)) + '</span>' +
          '<h3 class="shb-feat-name">' + esc(feat.name) + '</h3>' +
          '<p class="shb-feat-sub">' + esc(feat.subType || cfg.label) + ' · ' + esc(fmtDist(feat.distanceKm)) + ' away</p>' +
          (featSum ? '<p class="shb-feat-sum">' + esc(featSum) + '</p>' : '') +
          actionsHtml(featIdx, feat) +
        '</div>' +
      '</article>';
    var side = '<div class="shb-side">' +
        '<article class="shb-tile shb-stat shb-stat-dark" style="--c:' + cfg.color + '">' +
          '<span class="shb-kicker">Nearest</span>' +
          '<strong class="shb-stat-num">' + esc(fmtDist(nearest.distanceKm)) + '</strong>' +
          '<span class="shb-stat-note">' + esc(nearest.name) + '</span>' +
        '</article>' +
        '<article class="shb-tile shb-stat shb-stat-soft" style="--c:' + cfg.color + '">' +
          '<span class="shb-kicker">' + (topFamily ? 'Largest group' : 'Categories') + '</span>' +
          '<strong class="shb-stat-num">' + (topFamily ? fmtNum(counts[topFamily.key] || 0) : fmtNum(activeCats.length)) + '</strong>' +
          '<span class="shb-stat-note">' + (topFamily ? esc(topFamily.label) : 'All in one list') + '</span>' +
        '</article>' +
      '</div>';
    return '<section class="shb-overview" aria-label="' + esc(cfg.label) + ' overview">' + hero + feature + side + '</section>';
  }

  function catsHtml(name, items) {
    var rules = FAMILIES[name];
    var counts = countsByFamily(name, items);
    var html = '<section class="shb-cats" aria-labelledby="shb-cats-title-' + name + '">' +
      '<div class="shb-sechead"><h3 id="shb-cats-title-' + name + '">Browse by category</h3><span>Tap a category to filter the list</span></div>' +
      '<div class="shb-catgrid" role="group" aria-label="Filter ' + esc(CFG[name].label.toLowerCase()) + ' by category">';
    rules.forEach(function (r) {
      var n = r.key === 'all' ? items.length : (counts[r.key] || 0);
      if (!n) return;
      html += '<button type="button" class="shb-cat" data-shb-cat="' + esc(r.key) + '" aria-pressed="' + (r.key === 'all' ? 'true' : 'false') + '">' +
        '<span class="shb-cat-ic">' + iconSvg(r.icon || 'other') + '</span>' +
        '<span class="shb-cat-txt"><b>' + esc(r.label) + '</b><small>' + fmtNum(n) + ' place' + (n === 1 ? '' : 's') + '</small></span>' +
        '<span class="shb-cat-arrow" aria-hidden="true">' + iconSvg('arrow') + '</span>' +
      '</button>';
    });
    html += '</div></section>';
    return html;
  }

  function tileHtml(name, p, idx) {
    var cfg = CFG[name];
    var img = safeUrl(p.imageUrl);
    var isLogo = !!(img && p.logo);
    var meta = placeMeta(p);
    var addrDup = p.summary && p.address && String(p.summary).toLowerCase().indexOf(String(p.address).toLowerCase()) > -1;
    var visual = '';
    if (isLogo) {
      visual = '<span class="shb-logo"><img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.style.display=\'none\'"></span>';
    } else if (img) {
      visual = '<span class="shb-photo"><img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'is-fallback\');this.remove()"><span class="shb-photo-fb" aria-hidden="true">' + iconSvg(name) + '</span><span class="shb-photo-tag">' + esc(p.subType || cfg.label) + '</span></span>';
    }
    return '<article class="shb-card' + (img && !isLogo ? ' has-photo' : '') + (isLogo ? ' is-logo' : '') + '" style="--c:' + cfg.color + '">' +
      visual +
      '<div class="shb-card-top"><span class="shb-type">' + iconSvg(name) + esc(p.subType || cfg.label) + '</span><span class="shb-dist">' + esc(fmtDist(p.distanceKm)) + '</span></div>' +
      '<h4 class="shb-name">' + esc(p.name) + '</h4>' +
      (p.summary ? '<p class="shb-sum">' + esc(p.summary) + '</p>' : '') +
      (p.address && !addrDup ? '<p class="shb-addr">' + esc(p.address) + '</p>' : '') +
      (meta.length ? '<p class="shb-meta">' + meta.join(' · ') + '</p>' : '') +
      '<div class="shb-card-foot">' + actionsHtml(idx, p) + '<span class="shb-src">' + esc(p.source || '') + '</span></div>' +
      '</article>';
  }

  function listInnerHtml(name, items, state) {
    var cfg = CFG[name];
    var labels = {};
    FAMILIES[name].forEach(function (r) { labels[r.key] = r.label; });
    var idxs = familyForFilter(name, state.family, items);
    var featIdx = featureIndex(name, items);
    // the nearest/featured place already has its own tile above; keep the list free of that duplicate
    var visible = idxs.filter(function (i) { return !(i === featIdx && state.family === 'all'); });
    var total = visible.length;
    var slice = visible.slice(0, state.shown);
    var title = state.family === 'all' ? 'All ' + cfg.label.toLowerCase() : (labels[state.family] || 'Places');
    var html = '<div class="shb-sechead shb-sechead-list"><h3>' + esc(title) + '</h3><span class="shb-listcount">' + (total ? ('Showing ' + slice.length + ' of ' + fmtNum(total)) : 'No matches in this category') + '</span></div>';
    if (!total) {
      html += emptyHtml('No ' + esc(cfg.label.toLowerCase()) + ' in this category for this search. Try <strong>All places</strong> above.');
      return html;
    }
    html += '<div class="shb-grid">' + slice.map(function (i) { return tileHtml(name, items[i], i); }).join('') + '</div>';
    if (slice.length < total) {
      var left = Math.min(PAGE_SIZE, total - slice.length);
      html += '<div class="shb-morewrap"><button type="button" class="shb-btn shb-more" data-shb-more="' + left + '">Show ' + left + ' more' + iconSvg('arrow') + '</button><span>' + fmtNum(total - slice.length) + ' more in this category</span></div>';
    }
    return html;
  }

  function stateOf(panel) { return panel._shb || (panel._shb = { family: 'all', shown: PAGE_SIZE }); }

  function refreshList(name, focusSel) {
    var panel = panels[name]; if (!panel || !panel._items) return;
    var wrap = panel.querySelector('[data-shb-listwrap]'); if (!wrap) return;
    var st = stateOf(panel);
    wrap.innerHTML = listInnerHtml(name, panel._items, st);
    var cats = panel.querySelectorAll('[data-shb-cat]');
    for (var i = 0; i < cats.length; i++) {
      var on = cats[i].getAttribute('data-shb-cat') === st.family;
      cats[i].classList.toggle('is-on', on);
      cats[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (focusSel) { var b = panel.querySelector('[data-shb-cat="' + focusSel + '"]'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } } }
  }

  function paintEmpty(name, msg, expandable) {
    var panel = panels[name]; if (!panel) return;
    panel.style.setProperty('--c', CFG[name].color);
    panel.innerHTML = headHtml(name, '') + emptyHtml(msg) +
      (expandable ? '<div class="shsvc-expand-wrap"><button type="button" class="shb-btn shb-btn-primary shsvc-expand" data-expand="40">Expand search to 40 km</button></div>' : '');
    panel._items = null;
  }

  function paint(name) {
    var panel = panels[name]; if (!panel) return;
    if (!CFG[name]) return; // education (edu-atlas.vN.js) paints its own panel
    var cfg = CFG[name];
    panel.style.setProperty('--c', cfg.color);
    panel.classList.remove('is-loading');
    if (!ds) {
      if (loading) { panel.innerHTML = skeletonHtml(name); panel._items = null; return; }
      panel.innerHTML = headHtml(name, '') + emptyHtml('Search a PIN code or place name in the <strong>hero search</strong> or the <strong>map search</strong> to list ' + esc(cfg.label.toLowerCase()) + ' near you.');
      var sub0 = document.getElementById('shsvc-sub-' + name);
      if (sub0) sub0.textContent = 'Search a place or PIN code above and the ' + cfg.label.toLowerCase() + ' around it load here.';
      panel._items = null;
      return;
    }
    var items = (ds.tabs && ds.tabs[name]) || [];
    var c = ctx();
    var where = ds.statewide
      ? ' near ' + c.name + (c.state ? ', ' + c.state : '')
      : ' within ' + c.radius + ' km of ' + c.name + (c.state ? ', ' + c.state : '');
    var sub = items.length
      ? fmtNum(items.length) + ' place' + (items.length === 1 ? '' : 's') + where + (c.pin ? ' · PIN ' + c.pin : '') + ' · nearest first.' + (ds.statewide ? ' Includes state-wide listings.' : '') + (ds.errors && ds.errors.length ? ' · Some live sources timed out.' : '')
      : 'No ' + cfg.one + ' found within ' + (c.radius || 25) + ' km of ' + c.name + (c.state ? ', ' + c.state : '') + (ds.errors && ds.errors.length ? ' · Some live sources timed out.' : '');
    var html = headHtml(name, sub);
    if (!items.length) {
      html += emptyHtml('No ' + esc(cfg.one) + ' is listed in the live sources within ' + (c.radius || 25) + ' km of <strong>' + esc(c.name) + '</strong>.');
      html += '<div class="shsvc-expand-wrap"><button type="button" class="shb-btn shb-btn-primary shsvc-expand" data-expand="40">Expand search to 40 km</button></div>';
      panel.innerHTML = html; panel._items = null;
      return;
    }
    panel._items = items;
    panel._shb = { family: 'all', shown: PAGE_SIZE };
    html += heroHtml(name, items, c) + catsHtml(name, items) + '<div class="shb-listwrap" data-shb-listwrap>' + listInnerHtml(name, items, panel._shb) + '</div>';
    panel.innerHTML = html;
  }

  function updateCounts() {
    tabs.forEach(function (t) {
      var k = t.getAttribute('data-ltab'); if (k === 'myneta') return;
      if (t.getAttribute('data-self') === '1') return; // education badge is owned by edu-atlas
      var base = tabLabels[k] || (CFG[k] && CFG[k].label) || k;
      var n = ds && ds.tabs && ds.tabs[k] ? ds.tabs[k].length : 0;
      t.innerHTML = esc(base) + (ds ? ' <span class="shtab-n">' + fmtNum(n) + '</span>' : '');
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
      var cb = e.target.closest('[data-shb-cat]');
      if (cb) {
        var st = stateOf(panel);
        st.family = cb.getAttribute('data-shb-cat') || 'all';
        st.shown = PAGE_SIZE;
        refreshList(name, st.family);
        return;
      }
      var more = e.target.closest('[data-shb-more]');
      if (more) {
        var ms = stateOf(panel);
        var step = parseInt(more.getAttribute('data-shb-more'), 10) || PAGE_SIZE;
        ms.shown += step;
        refreshList(name);
        var next = panel.querySelector('[data-shb-more]');
        if (next) { try { next.focus({ preventScroll: true }); } catch (er) { next.focus(); } }
        return;
      }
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
    loading = true; loadingProgress = ''; lastError = ''; ds = null;
    var q = ev && ev.detail && ev.detail.query; if (q) loadingProgress = 'near ' + pretty(q);
    updateCounts(); renderActive();
  });
  window.addEventListener('shlocaldir:progress', function (ev) {
    loading = true; loadingProgress = (ev && ev.detail && ev.detail.phase) ? 'within ' + ev.detail.phase : '';
    if (active !== 'myneta' && !ds) { var sub = document.getElementById('shsvc-sub-' + active); if (sub) sub.textContent = 'Searching ' + CFG[active].label.toLowerCase() + ' ' + loadingProgress + '…'; }
  });
  window.addEventListener('shlocaldir:update', function (ev) {
    ds = ev && ev.detail || null; loading = false; lastError = ''; loadingProgress = '';
    Object.keys(panels).forEach(function (k) { if (panels[k]) panels[k]._shb = { family: 'all', shown: PAGE_SIZE }; });
    updateCounts(); renderActive();
  });
  window.addEventListener('shlocaldir:error', function (ev) {
    loading = false; lastError = ev && ev.detail && ev.detail.message || 'Directory lookup failed.'; ds = null;
    updateCounts();
    if (active !== 'myneta' && panels[active]) { panels[active].style.setProperty('--c', CFG[active].color); panels[active].innerHTML = headHtml(active, '') + errorHtml(active, lastError); panels[active]._items = null; }
  });

  // start on MyNeta; existing reps panel keeps its own logic
  if (reps) { reps.setAttribute('role', 'tabpanel'); reps.setAttribute('aria-labelledby', 'shtab-myneta'); }
  updateCounts();
  setTab('myneta');
})();
