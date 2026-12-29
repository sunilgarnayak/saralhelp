/* SaralHelp Local — Education Atlas panel (page 16).
   Served from R2: https://saralhelp.com/media/site/edu-atlas.v1.js
   Official open-data directory of Indian schools, colleges, universities and standalone
   institutions, mapped to PIN codes. Reacts to the shared local-directory search
   (window.SHLocalDir events) and renders into the "Education" tab panel #ltab-education.
   Sources (nothing invented; empty field = not published):
   - UDISE+ Basic Details of Schools, Ministry of Education (via India Data Portal)
   - AISHE Higher Education Institution Directory, Ministry of Education
   - NCOG college locations via Indian Open Maps / india-geodata (CC BY 4.0)
   - Staffroom board-affiliated schools (CBSE/CISCE/Cambridge/IB), CC BY 4.0
   Data files: media/site/data/edu-atlas/{manifest.v1.json, school/{p3}.json.gz, hei/{state}.json.gz} */
(function () {
  'use strict';
  if (window.SHEduAtlas) return;

  var BASE = (window.SHEduAtlasBase || 'https://saralhelp.com/media/site/data/edu-atlas/').replace(/\/?$/, '/');
/* IDX (from media/site/edu-atlas-index.vN.js, loaded before this file) carries the shard map
   inline so pin lookups never wait on a manifest roundtrip. */
  var PAGE_SIZE = 14;
  var STATE_SLUGS = {
    'andaman and nicobar islands': 'andaman-and-nicobar-islands', 'andhra pradesh': 'andhra-pradesh',
    'arunachal pradesh': 'arunachal-pradesh', assam: 'assam', bihar: 'bihar', chandigarh: 'chandigarh',
    chhattisgarh: 'chhattisgarh', 'dadra and nagar haveli and daman and diu': 'dadra-and-nagar-haveli-and-daman-and-diu',
    delhi: 'delhi', 'new delhi': 'delhi', 'nct of delhi': 'delhi', goa: 'goa', gujarat: 'gujarat', haryana: 'haryana',
    'himachal pradesh': 'himachal-pradesh', 'jammu and kashmir': 'jammu-and-kashmir', jharkhand: 'jharkhand',
    karnataka: 'karnataka', kerala: 'kerala', ladakh: 'ladakh', lakshadweep: 'lakshadweep',
    'madhya pradesh': 'madhya-pradesh', maharashtra: 'maharashtra', manipur: 'manipur', meghalaya: 'meghalaya',
    mizoram: 'mizoram', nagaland: 'nagaland', odisha: 'odisha', orissa: 'odisha', puducherry: 'puducherry',
    'pondicherry': 'puducherry', punjab: 'punjab', rajasthan: 'rajasthan', sikkim: 'sikkim',
    'tamil nadu': 'tamil-nadu', telangana: 'telangana', tripura: 'tripura', 'uttar pradesh': 'uttar-pradesh',
    uttarakhand: 'uttarakhand', 'west bengal': 'west-bengal'
  };
  var KIND = {
    s: { label: 'School', src: 'UDISE+', color: '#6D28D9', order: 3 },
    b: { label: 'Board school', src: 'Board listing', color: '#7C3AED', order: 3 },
    c: { label: 'College', src: 'AISHE', color: '#0284C7', order: 1 },
    u: { label: 'University', src: 'AISHE', color: '#1453D6', order: 0 },
    n: { label: 'Standalone', src: 'AISHE', color: '#0E7490', order: 2 },
    r: { label: 'Research inst.', src: 'AISHE', color: '#475569', order: 2 }
  };
  var FILTERS = [
    { key: 'all', label: 'All institutions' },
    { key: 'u', label: 'Universities' },
    { key: 'c', label: 'Colleges' },
    { key: 's', label: 'Schools', re: 'sb' },
    { key: 'n', label: 'Other HEIs', re: 'nr' }
  ];
  var ICONS = {
    s: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    b: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    c: '<path d="M3 21h18M5 21V8l7-4 7 4v13"/><path d="M9 21v-6h6v6M9 9h.01M15 9h.01"/>',
    u: '<path d="M2 10 12 4l10 6-10 6-10-6Z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/><path d="M22 10v6"/>',
    n: '<path d="M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14M2 19h20M9 8h6"/>',
    r: '<path d="M9 3h6M10 3v5L5 19a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3L14 8V3M7 15h10"/>'
  };
  var panel = document.getElementById('ltab-education');
  if (!panel) return;
  var tabBtn = document.getElementById('shtab-education');

  var st = { ds: null, loading: false, records: null, counts: null, area: '', filter: 'all', shown: PAGE_SIZE, token: 0, manifest: null };
  var mem = {};

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function norm(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function pretty(s) { s = String(s || '').trim(); if (!s) return ''; if (s === s.toUpperCase()) s = s.toLowerCase(); return s.replace(/(^|[\s\-/'("(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function fmtNum(n) { try { return Number(n).toLocaleString('en-IN'); } catch (e) { return String(n); } }
  function icon(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[k] || ICONS.s) + '</svg>'; }
  function slug() {
    var p = st.ds && st.ds.place; if (!p || !p.state) return '';
    return STATE_SLUGS[norm(p.state)] || '';
  }
  function districtKey(s) { return norm(s); }

  function isActive() { return tabBtn && tabBtn.getAttribute('aria-selected') === 'true'; }

  function fetchJSON(url, ms) {
    var hit = mem[url];
    if (hit) return typeof (hit && hit.then) === 'function' ? hit : Promise.resolve(hit);
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 30000) : null;
    var p = fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (/\.gz($|\?)/.test(url) && typeof DecompressionStream === 'function' && r.body) {
        return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
      }
      return r.json();
    }).then(function (j) { if (timer) clearTimeout(timer); return j; },
      function (e) { if (timer) clearTimeout(timer); throw e; });
    mem[url] = p;
    return p;
  }

  /* record = [kind,pin,name,district,locality,cat,mgmt,classFrom,classTo,boards,la,lo,yr,sr,courses,web,affil] */
  function r(p, i) { return p[i]; }
  function recKind(rec) { return KIND[rec[0]] ? rec[0] : 's'; }
  function recName(rec) { return rec[2]; }
  function recDistrict(rec) { return rec[3]; }
  function recPin(rec) { return rec[1]; }

  function addressOf(rec) {
    var bits = [rec[4], recDistrict(rec)].filter(Boolean);
    if (rec[1]) bits.push('PIN ' + rec[1]);
    return bits.join(', ');
  }
  function factsOf(rec) {
    var out = [];
    if (rec[6]) out.push(esc(rec[6]));
    if (rec[7] && rec[8]) out.push('Classes ' + esc(rec[7]) + '\u2013' + esc(rec[8]));
    if (rec[9]) out.push('Board: ' + esc(rec[9]));
    if (rec[16]) out.push('Affiliated to ' + esc(rec[16]));
    return out;
  }

  function badge(n) {
    if (!tabBtn) return;
    var base = 'Education';
    tabBtn.innerHTML = esc(base) + (n ? ' <span class="shtab-n">' + fmtNum(n) + '</span>' : '');
  }

  function headHtml(c, sub) {
    return '<div class="shsvc-head"><div><h2>' + esc(c.title) + '</h2><p>' + esc(sub || '') + '</p></div>' +
      (c.tag ? '<span class="shsvc-tag">' + icon('u') + esc(c.tag) + '</span>' : '') + '</div>';
  }
  function stateHtml(kind, msg) {
    var ico = kind === 'error' ? '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>' : '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>';
    return '<div class="shsvc-state' + (kind === 'error' ? ' is-error' : '') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ico + '</svg><span>' + msg + '</span>' +
      (kind === 'error' ? '<button type="button" id="edaRetry">Retry</button>' : '') + '</div>';
  }
  function skeleton() {
    var cards = '';
    for (var i = 0; i < 6; i++) cards += '<div class="shb-skel" aria-hidden="true"><span class="shb-skel-top"></span><span class="shb-skel-title"></span><span class="shb-skel-line"></span><span class="shb-skel-line short"></span></div>';
    return headHtml({ title: 'Education directory' }, 'Loading the education directory for your search…') + '<div class="shb-grid" aria-busy="true">' + cards + '</div>';
  }

  function countsOf(recs) {
    var c = { s: 0, b: 0, c: 0, u: 0, n: 0, r: 0 };
    for (var i = 0; i < recs.length; i++) { var k = recKind(recs[i]); if (c[k] != null) c[k]++; }
    return c;
  }

  function overviewHtml(c, counts) {
    var tiles = [
      ['Universities', counts.u + counts.r, 'u'],
      ['Colleges', counts.c, 'c'],
      ['Schools', counts.s + counts.b, 's'],
      ['Standalone', counts.n, 'n']
    ];
    var html = '<section class="eda-overview" aria-label="Education directory summary">';
    for (var i = 0; i < tiles.length; i++) {
      html += '<article class="eda-tile" style="--c:' + KIND[tiles[i][2]].color + '">' +
        '<span class="eda-tile-ic">' + icon(tiles[i][2]) + '</span>' +
        '<div><strong>' + fmtNum(tiles[i][1]) + '</strong><span>' + esc(tiles[i][0]) + '</span></div></article>';
    }
    return html + '</section>';
  }
  function chipsHtml() {
    var counts = st.counts;
    var html = '<section class="shb-cats"><div class="shb-sechead"><h3>Browse</h3><span>Filter the directory for this area</span></div><div class="shb-catgrid">';
    for (var i = 0; i < FILTERS.length; i++) {
      var f = FILTERS[i];
      var n = 0;
      if (f.key === 'all') n = st.records.length;
      else if (f.key === 's') n = counts.s + counts.b;
      else if (f.key === 'n') n = counts.n + counts.r;
      else n = counts[f.key];
      if (!n) continue;
      html += '<button type="button" class="shb-cat' + (st.filter === f.key ? ' is-on' : '') + '" data-eda-filter="' + esc(f.key) + '" aria-pressed="' + (st.filter === f.key ? 'true' : 'false') + '">' +
        '<span class="shb-cat-ic">' + (f.key === 'all' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>' : icon(f.key === 'n' ? 'n' : f.key)) + '</span>' +
        '<span class="shb-cat-txt"><b>' + esc(f.label) + '</b><small>' + fmtNum(n) + '</small></span></button>';
    }
    return html + '</div></section>';
  }
  function filterRecs() {
    var f = st.filter;
    if (f === 'all') return st.records;
    if (f === 's') return st.records.filter(function (x) { return x[0] === 's' || x[0] === 'b'; });
    if (f === 'n') return st.records.filter(function (x) { return x[0] === 'n' || x[0] === 'r'; });
    return st.records.filter(function (x) { return x[0] === f; });
  }
  function sourceOf(rec) {
    var k = recKind(rec);
    if (k === 'b') return 'Board listing (staffroom, CC BY 4.0)';
    if (k === 's') return rec[13] ? 'UDISE+ + board listing' : 'UDISE+ (MoE)';
    return KIND[k].src + (rec[11] != null || rec[10] != null ? ' · NCOG' : '');
  }
  function cardHtml(rec, idx) {
    var k = recKind(rec);
    var meta = factsOf(rec);
    var web = String(rec[15] || '').trim();
    var html = '<article class="shb-card" style="--c:' + KIND[k].color + '">' +
      '<div class="shb-card-top"><span class="shb-type">' + icon(k) + esc(KIND[k].label) + '</span>' +
      (rec[17] ? '<span class="shb-dist">In ' + esc(rec[17]) + '</span>' : (rec[1] ? '<span class="shb-dist">PIN ' + esc(rec[1]) + '</span>' : '')) + '</div>' +
      '<h4 class="shb-name">' + esc(recName(rec)) + '</h4>' +
      (rec[5] ? '<p class="shb-sum">' + esc(rec[5]) + '</p>' : '') +
      (addressOf(rec) ? '<p class="shb-addr">' + esc(addressOf(rec)) + '</p>' : '') +
      (meta.length ? '<p class="shb-meta">' + meta.join(' · ') + '</p>' : '') +
      (rec[14] ? '<p class="shb-meta"><span class="eda-courses">' + esc('Programmes: ' + rec[14]) + '</span></p>' : '') +
      '<div class="shb-card-foot"><div class="shb-actions">';
    if (rec[10] != null && rec[11] != null) {
      html += '<button type="button" class="shb-btn shb-btn-primary" data-edamap="' + idx + '">View on map</button>' +
        '<a class="shb-btn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=' + rec[10] + ',' + rec[11] + '">Directions</a>';
    }
    if (web && /^https?:\/\//i.test(web)) html += '<a class="shb-btn" target="_blank" rel="noopener noreferrer" href="' + esc(web) + '">Website</a>';
    html += '</div><span class="shb-src">' + esc(sourceOf(rec)) + '</span></div></article>';
    return html;
  }
  function listHtml() {
    var all = filterRecs();
    all.sort(function (a, b) {
      var d = (KIND[recKind(a)].order - KIND[recKind(b)].order) || String(a[1]).localeCompare(String(b[1])) || recName(a).localeCompare(recName(b));
      return d;
    });
    var total = all.length;
    var slice = all.slice(0, st.shown);
    if (!total) {
      return '<div class="shb-sechead shb-sechead-list"><h3>Directory</h3><span class="shb-listcount">Nothing to show</span></div>' +
        '<div class="shsvc-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg><span>No institutions in this category for this area.</span></div>';
    }
    var html = '<div class="shb-sechead shb-sechead-list"><h3>Directory</h3><span class="shb-listcount">Showing ' + fmtNum(slice.length) + ' of ' + fmtNum(total) + '</span></div>';
    html += '<div class="shb-grid">' + slice.map(cardHtml).join('') + '</div>';
    st.visible = slice; // card data-edamap indexes into this exact displayed order
    if (slice.length < total) {
      var left = Math.min(PAGE_SIZE, total - slice.length);
      html += '<div class="shb-morewrap"><button type="button" class="shb-btn shb-more" data-eda-more="' + left + '">Show ' + left + ' more</button><span>' + fmtNum(total - slice.length) + ' more in this view</span></div>';
    }
    return html;
  }
  function sourcesLine() {
    var idx = window.EDU_ATLAS_IDX || st.manifest || {};
    var built = idx.builtAt ? String(idx.builtAt).slice(0, 10) : '';
    return '<p class="eda-src">Sources: UDISE+ (Ministry of Education, via India Data Portal) · AISHE HEI Directory (MoE) · NCOG locations via india-geodata (CC BY 4.0) · staffroom board listings (CC BY 4.0). Retrieved ' + esc(built) + '. Official directories publish no institution emails/phones as open data; contact fields appear only when a source provides them.</p>';
  }
  function paint() {
    if (!st.records) return;
    var p = st.ds && st.ds.place;
    var pin = p && p.pin;
    var title = 'Education directory' + (p && (pin ? ' — PIN ' + pin : (p.name ? ' — ' + p.name : '')));
    var tag = pin ? 'PIN ' + pin + (p.state ? ' · ' + pretty(p.state) : '') : (p && p.name ? pretty(p.name) + (p.state ? ' · ' + pretty(p.state) : '') : '');
    var c = { title: title, tag: tag };
    var counts = st.counts;
    var nTotal = st.records.length;
    var sub = nTotal
      ? fmtNum(nTotal) + ' institutions on file for ' + esc(c.tag || 'this area') + '. Records come from official open-data directories; verify current details with the institution.'
      : 'No institutions on file yet for ' + esc(c.tag || 'this area') + ' in the open datasets. Try a nearby PIN code or the map search.';
    var html = headHtml(c, sub);
    if (!nTotal) {
      html += stateHtml('empty', 'Nothing on file for this area yet. <strong>Open datasets do not carry every school\'s PIN</strong> — the live "Schools &amp; Colleges" tab may still list places near you.');
      html += sourcesLine();
      panel.innerHTML = html;
      badge(0);
      return;
    }
    html += overviewHtml(c, counts) + chipsHtml() +
      '<div class="shb-listwrap" data-eda-listwrap>' + listHtml() + '</div>' + sourcesLine();
    panel.innerHTML = html;
    badge(nTotal);
  }

  function combine(pinList, districtList, pinDistrict) {
    var seen = {};
    var out = [];
    function push(rec, areaTag) {
      var key = recKind(rec) + '|' + norm(recName(rec)) + '|' + norm(recDistrict(rec)) + '|' + rec[1];
      if (seen[key]) return;
      seen[key] = 1;
      rec[17] = areaTag || '';
      out.push(rec);
    }
    (pinList || []).forEach(function (x) { push(x, ''); });
    (districtList || []).forEach(function (x) { push(x, pinDistrict ? 'district' : ''); });
    st.records = out;
    st.counts = countsOf(out);
    st.filter = 'all';
    st.shown = PAGE_SIZE;
  }

  function manifestInfo() {
    if (window.EDU_ATLAS_IDX) return Promise.resolve(window.EDU_ATLAS_IDX);
    if (st.manifest) return Promise.resolve(st.manifest);
    return fetchJSON(BASE + 'manifest.v1.json').then(function (m) { st.manifest = m; return m; }).catch(function () { return null; });
  }

  function refresh() {
    var t = ++st.token;
    var ds = st.ds;
    if (!ds || !ds.place) { st.records = null; panel.innerHTML = headHtml({ title: 'Education directory' }, 'Search a PIN code or place name above to open the education directory for that area.') + stateHtml('empty', 'Search a <strong>PIN code</strong> or place name in the hero or map search above.'); badge(0); return; }
    panel.innerHTML = skeleton();
    var p = ds.place;
    var pin = /^\d{6}$/.test(String(p.pin || '')) ? p.pin : '';
    var district = p.district || p.block || '';
    var dk = districtKey(district);
    var mySlug = slug();
    manifestInfo().then(function (idx) {
      // index carries the shard map inline (no roundtrip); fall back to the manifest file
      var shards = (idx && idx.shards) || (st.manifest && st.manifest.shards) || null;
      var shardP = pin && shards && shards[pin.slice(0, 3)] ? fetchJSON(BASE + 'school/' + pin.slice(0, 3) + '.json.gz').catch(function () { return null; }) : Promise.resolve(null);
      var heiP = mySlug ? fetchJSON(BASE + 'hei/' + mySlug + '.json.gz').catch(function () { return null; }) : Promise.resolve(null);
      return Promise.all([shardP, heiP]);
    }).then(function (res) {
      if (t !== st.token) return; // superseded by a newer search
      var shard = res[0];
      var hei = res[1];
      var pinList = [];
      var districtList = [];
      var usedDistrictFallback = false;
      if (shard && shard.r) {
        shard.r.forEach(function (rec) { if (rec[1] === pin) pinList.push(rec); });
        if (!pinList.length && dk) {
          shard.r.forEach(function (rec) { if (districtKey(recDistrict(rec)) === dk && rec[0] === 's') districtList.push(rec); });
          if (districtList.length) usedDistrictFallback = true;
        }
      }
      if (hei && hei.r && dk) {
        var heiSel = [];
        hei.r.forEach(function (rec) { if (districtKey(recDistrict(rec)) === dk) heiSel.push(rec); });
        // no district in the resolved place: fall back to the whole state, capped
        if (!heiSel.length && !dk) heiSel = hei.r.slice(0, 240);
        districtList = districtList.concat(heiSel);
        if (heiSel.length) usedDistrictFallback = true;
      }
      if (t !== st.token) return;
      combine(pinList, districtList, usedDistrictFallback);
      paint();
      if (!isActive()) return;
    });
  }

  /* events */
  window.addEventListener('shlocaldir:loading', function () {
    st.loading = true; st.ds = null; st.records = null;
    badge(0);
  });
  window.addEventListener('shlocaldir:update', function (ev) {
    st.loading = false;
    st.ds = ev && ev.detail || null;
    refresh(); /* runs for every search (like other tabs' badge counts) even while hidden */
  });
  window.addEventListener('shlocaldir:error', function () {
    st.loading = false; st.records = null;
    panel.innerHTML = headHtml({ title: 'Education directory' }, '') + stateHtml('error', 'The education directory could not load right now.');
    badge(0);
  });
  // late tab switch: if a search already resolved and nothing rendered, render now
  window.addEventListener('shlocaldir:tabfilter', function (ev) {
    if (ev && ev.detail && ev.detail.tab === 'education' && st.ds && !st.records) refresh();
    else if (ev && ev.detail && ev.detail.tab === 'education' && st.records) paint();
  });

  panel.addEventListener('click', function (e) {
    var f = e.target.closest('[data-eda-filter]');
    if (f) {
      st.filter = f.getAttribute('data-eda-filter') || 'all';
      st.shown = PAGE_SIZE;
      var wrap = panel.querySelector('[data-eda-listwrap]');
      if (wrap) { wrap.innerHTML = listHtml(); var grid = panel.querySelectorAll('[data-eda-filter]'); for (var i = 0; i < grid.length; i++) { var on = grid[i].getAttribute('data-eda-filter') === st.filter; grid[i].classList.toggle('is-on', on); grid[i].setAttribute('aria-pressed', on ? 'true' : 'false'); } }
      try { f.focus({ preventScroll: true }); } catch (er) { }
      var lst = panel.querySelector('[data-eda-listwrap] .shb-sechead'); if (lst && lst.scrollIntoView) lst.scrollIntoView({ block: 'nearest' });
      return;
    }
    var more = e.target.closest('[data-eda-more]');
    if (more) {
      st.shown += parseInt(more.getAttribute('data-eda-more'), 10) || PAGE_SIZE;
      var w = panel.querySelector('[data-eda-listwrap]');
      if (w) { w.innerHTML = listHtml(); var next = w.querySelector('[data-eda-more]'); if (next) { try { next.focus({ preventScroll: true }); } catch (er2) { } } }
      return;
    }
    var mp = e.target.closest('[data-edamap]');
    if (mp) {
      var idx = parseInt(mp.getAttribute('data-edamap'), 10);
      var rec = st.visible && st.visible[idx];
      if (rec && rec[10] != null && rec[11] != null) {
        window.dispatchEvent(new CustomEvent('shmap:focus', { detail: { lat: rec[10], lng: rec[11], zoom: 16, label: recName(rec), state: st.ds && st.ds.place && st.ds.place.state || '', poi: { name: recName(rec), lat: rec[10], lon: rec[11] } } }));
        var frame = document.getElementById('shmapFrame');
        if (frame && frame.scrollIntoView) frame.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    if (e.target.closest('#edaRetry')) { refresh(); }
  });

  window.SHEduAtlas = { current: function () { return { ds: st.ds, records: st.records, counts: st.counts }; }, refresh: refresh };
})();
