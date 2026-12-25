/* SaralHelp Local — tab bar below the map section (page 16).
   Served from R2: https://saralhelp.com/media/site/local-tabs.v2.js
   Tabs: MyNeta (existing #local-reps), Hospitals, Government Offices, Public Utility Office,
   Tourist Attraction. Service tabs list live OpenStreetMap (Overpass) places around the last
   searched place/PIN, nearest first; no cached or invented POIs. "Show on map" flies the map
   there via the shmap:focus event (local-map.v9.js) without resetting the MLA/MP search. */
(function () {
  'use strict';
  var nav = document.getElementById('localTabs');
  if (!nav) return;
  var tabs = [].slice.call(nav.querySelectorAll('[data-ltab]'));
  var reps = document.getElementById('local-reps');
  var panels = {
    hospitals: document.getElementById('ltab-hospitals'),
    government: document.getElementById('ltab-government'),
    utility: document.getElementById('ltab-utility'),
    tourism: document.getElementById('ltab-tourism')
  };
  var OVERPASS_MIRRORS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass.osm.ch/api/interpreter'
  ];
  var RADIUS_M = 8000;
  var ICONS = {
    hospitals: '<path d="M12 5v14M5 12h14"/>',
    government: '<path d="M3 21h18M4 10h16M5 6l7-3 7 3M6 10v8M10 10v8M14 10v8M18 10v8"/>',
    utility: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    tourism: '<path d="M3 21h18M5 21V10M19 21V10M3 10l9-6 9 6M9 21v-5h6v5"/>',
    pin: '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'
  };
  var CFG = {
    hospitals: {
      title: 'Hospitals', color: '#BE1E44',
      query: function (lat, lng) {
        var a = '(around:' + RADIUS_M + ',' + lat.toFixed(5) + ',' + lng.toFixed(5) + ');';
        return 'nwr["amenity"="hospital"]' + a + 'nwr["healthcare"="hospital"]' + a;
      },
      type: function (t) {
        if (t.amenity !== 'hospital' && t.healthcare !== 'hospital') return '';
        return t.healthcare_speciality ? 'Hospital · ' + pretty(t.healthcare_speciality) : 'Hospital';
      }
    },
    government: {
      title: 'Government Offices', color: '#4F46E5',
      query: function (lat, lng) {
        var a = '(around:' + RADIUS_M + ',' + lat.toFixed(5) + ',' + lng.toFixed(5) + ');';
        return 'nwr["office"="government"]' + a + 'nwr["amenity"="courthouse"]' + a + 'nwr["amenity"="police"]' + a;
      },
      type: function (t) {
        if (t.office === 'government') return t.government ? pretty(t.government.replace(/_/g, ' ')) : 'Government office';
        if (t.amenity === 'courthouse') return 'Court';
        if (t.amenity === 'police') return 'Police station';
        return '';
      }
    },
    utility: {
      title: 'Public Utility Offices', color: '#B45309',
      query: function (lat, lng) {
        var a = '(around:' + RADIUS_M + ',' + lat.toFixed(5) + ',' + lng.toFixed(5) + ');';
        return 'nwr["amenity"="post_office"]' + a + 'nwr["amenity"="bank"]' + a + 'nwr["office"~"utility|electricity|water|gas|telecom|energy|power"]' + a;
      },
      type: function (t) {
        if (t.amenity === 'post_office') return 'Post office';
        if (t.amenity === 'bank') return 'Bank';
        if (t.office) { var o = pretty(String(t.office).replace(/_/g, ' ')); return /office/i.test(o) ? o : o + ' office'; }
        return '';
      }
    },
    tourism: {
      title: 'Tourist Attractions', color: '#0F7A55',
      query: function (lat, lng) {
        var a = '(around:' + RADIUS_M + ',' + lat.toFixed(5) + ',' + lng.toFixed(5) + ');';
        return 'nwr["tourism"~"attraction|museum|viewpoint|zoo|theme_park|monument|gallery|artwork|aquarium|picnic_site|camp_site"]' + a + 'nwr["historic"]' + a;
      },
      type: function (t) {
        if (t.tourism) {
          var tv = String(t.tourism);
          var map = { attraction: 'Tourist attraction', museum: 'Museum', viewpoint: 'Viewpoint', zoo: 'Zoo', theme_park: 'Theme park', monument: 'Monument', gallery: 'Gallery', artwork: 'Artwork', aquarium: 'Aquarium', picnic_site: 'Picnic site', camp_site: 'Campsite' };
          return map[tv] || pretty(tv.replace(/_/g, ' '));
        }
        if (t.historic && t.historic !== 'no') return 'Historic ' + pretty(String(t.historic).replace(/_/g, ' '));
        return '';
      }
    }
  };
  var active = 'myneta', place = null;
  var cache = {}, seq = {};

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function safeUrl(u) {
    u = String(u || '').trim();
    if (/^https?:\/\//i.test(u)) return u;
    if (/^www\./i.test(u)) return 'https://' + u;
    return '';
  }
  function pretty(s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (s === s.toUpperCase()) s = s.toLowerCase();
    return s.replace(/(^|[\s\-/])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  function placeName() {
    if (!place) return 'this area';
    var n = pretty(place.place || place.label || '');
    if (n && !/^\d{6}$/.test(n)) return n;
    return place.pin ? 'PIN ' + place.pin : 'this area';
  }
  function stateName() { return pretty(place && place.state && place.state !== 'NA' ? place.state : ''); }
  function haversineKm(a, b, c, d) {
    var R = 6371, toRad = Math.PI / 180;
    var dLat = (c - a) * toRad, dLng = (d - b) * toRad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a * toRad) * Math.cos(c * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function fmtDist(km) { return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km'; }
  function addressOf(t) {
    var p = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] || t['addr:neighbourhood'], t['addr:city'] || t['addr:town'] || t['addr:district'], t['addr:state'], t['addr:postcode']].filter(Boolean);
    return p.length ? p.join(', ') : '';
  }
  function keyOf(p) { return p.lat.toFixed(2) + ',' + p.lng.toFixed(2); }
  function isReduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  function overpassFetch(query) {
    var i = 0;
    function attempt() {
      if (i >= OVERPASS_MIRRORS.length) return Promise.reject(new Error('overpass unavailable'));
      var url = OVERPASS_MIRRORS[i++];
      var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 14000);
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'Accept': 'application/json' },
        body: 'data=' + encodeURIComponent(query), signal: ctrl.signal
      }).then(function (res) {
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).catch(function (err) { clearTimeout(timer); return attempt(); });
    }
    return attempt();
  }

  function parse(name, data) {
    var cfg = CFG[name], seen = {}, out = [];
    (data.elements || []).forEach(function (el) {
      var lat = el.lat != null ? el.lat : (el.center && el.center.lat);
      var lon = el.lon != null ? el.lon : (el.center && el.center.lon);
      if (lat == null || lon == null) return;
      var t = el.tags || {};
      var nm = t.name || t['name:en'] || '';
      if (!nm) return; // unnamed POIs are not useful in a directory
      var type = cfg.type(t);
      if (!type) return;
      var id = el.type + '-' + el.id;
      if (seen[id]) return;
      seen[id] = 1;
      out.push({
        id: id, name: nm, type: type, lat: lat, lng: lon,
        address: addressOf(t),
        phone: t.phone || t['contact:phone'] || '',
        website: t.website || t['contact:website'] || '',
        hours: t.opening_hours || '',
        dist: haversineKm(place.lat, place.lng, lat, lon)
      });
    });
    out.sort(function (a, b) { return a.dist - b.dist; });
    return out.slice(0, 48);
  }

  function headHtml(name) {
    var cfg = CFG[name], pn = placeName(), sn = stateName();
    if (!place) return '<div class="shsvc-head"><div><h2>' + esc(cfg.title) + '</h2><p id="shsvc-sub-' + name + '"></p></div></div>';
    var tag = place.pin ? 'PIN ' + place.pin + (sn ? ' · ' + sn : '') : (pn + (sn ? ' · ' + sn : ''));
    return '<div class="shsvc-head"><div><h2>' + esc(cfg.title) + ' near ' + esc(pn) + '</h2>' +
      '<p id="shsvc-sub-' + name + '"></p></div>' +
      '<span class="shsvc-tag">' + esc(tag) + '</span></div>';
  }
  function emptyHtml(msg, retryName) {
    return '<div class="shsvc-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS.pin + '</svg><span>' + msg + '</span>' +
      (retryName ? '<button type="button" data-retry="' + esc(retryName) + '">Retry</button>' : '') + '</div>';
  }
  function errorHtml(name) {
    return '<div class="shsvc-state is-error"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS.alert + '</svg><span>Live places could not load from OpenStreetMap right now.</span><button type="button" data-retry="' + esc(name) + '">Retry</button></div>';
  }

  function paint(name, items) {
    var panel = panels[name], cfg = CFG[name];
    if (!panel) return;
    var pn = placeName(), sn = stateName();
    var html = headHtml(name);
    if (!items.length) {
      html += emptyHtml('No ' + esc(cfg.title.toLowerCase()) + ' with a name are mapped in OpenStreetMap within ' + (RADIUS_M / 1000) + ' km of <strong>' + esc(pn) + '</strong>. Try another place or PIN code above.');
      panel.innerHTML = html;
      return;
    }
    html += '<div class="shsvc-grid">' + items.map(function (p, i) {
      var tel = p.phone ? 'tel:' + p.phone.replace(/[^\d+]/g, '') : '';
      var web = safeUrl(p.website);
      var dir = 'https://www.google.com/maps/dir/?api=1&destination=' + p.lat.toFixed(6) + ',' + p.lng.toFixed(6);
      var meta = [];
      if (tel && p.phone.replace(/\D/g, '').length >= 6) meta.push('<a href="' + esc(tel) + '">' + esc(p.phone) + '</a>');
      if (p.hours) meta.push(esc(p.hours));
      return '<article class="shsvc-card" style="--c:' + cfg.color + '">' +
        '<div class="shsvc-top"><span class="shsvc-type"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>' + esc(p.type) + '</span>' +
        '<span class="shsvc-dist">' + esc(fmtDist(p.dist)) + '</span></div>' +
        '<h3 class="shsvc-name">' + esc(p.name) + '</h3>' +
        (p.address ? '<p class="shsvc-addr">' + esc(p.address) + '</p>' : '') +
        (meta.length ? '<p class="shsvc-meta">' + meta.join(' · ') + '</p>' : '') +
        '<div class="shsvc-actions"><button type="button" class="shsvc-btn shsvc-btn-primary" data-maptoi="' + i + '">Show on map</button>' +
        '<a class="shsvc-btn" href="' + esc(dir) + '" target="_blank" rel="noopener noreferrer">Directions</a>' +
        (web ? '<a class="shsvc-link" href="' + esc(web) + '" target="_blank" rel="noopener noreferrer">Website</a>' : '') +
        '</div></article>';
    }).join('') + '</div>';
    panel.innerHTML = html;
    var sub = document.getElementById('shsvc-sub-' + name);
    if (sub) sub.textContent = items.length + ' place' + (items.length === 1 ? '' : 's') + ' mapped in OpenStreetMap within ' + (RADIUS_M / 1000) + ' km of ' + pn + (sn ? ', ' + sn : '') + '. Nearest first.';
    panel._items = items;
  }

  function render(name, force) {
    var panel = panels[name];
    if (!panel) return;
    var cfg = CFG[name];
    panel.innerHTML = headHtml(name);
    if (!place) {
      var sub0 = document.getElementById('shsvc-sub-' + name);
      if (sub0) sub0.textContent = 'Search a place or PIN code above and the ' + cfg.title.toLowerCase() + ' around it load here from OpenStreetMap.';
      panel.insertAdjacentHTML('beforeend', emptyHtml('Search a place or PIN code in the <strong>hero search</strong> or the <strong>map search</strong> to list ' + esc(cfg.title.toLowerCase()) + ' near you.'));
      return;
    }
    var key = keyOf(place);
    if (!cache[name]) cache[name] = {};
    if (!force && cache[name][key]) { paint(name, cache[name][key]); return; }
    var sub = document.getElementById('shsvc-sub-' + name);
    if (sub) sub.textContent = 'Loading ' + cfg.title.toLowerCase() + ' around ' + placeName() + ' from OpenStreetMap…';
    panel.insertAdjacentHTML('beforeend', '<div class="shsvc-loading"><i></i>Loading ' + esc(cfg.title.toLowerCase()) + ' from OpenStreetMap…</div>');
    var my = (seq[name] = (seq[name] || 0) + 1);
    var q = '[out:json][timeout:20];(\n' + cfg.query(place.lat, place.lng) + '\n);out center 80;';
    var at = place;
    overpassFetch(q).then(function (data) {
      if (my !== seq[name] || !place || keyOf(place) !== key) return;
      var items = parse(name, data);
      cache[name][key] = items;
      if (active === name) paint(name, items);
    }).catch(function () {
      if (my !== seq[name] || active !== name) return;
      var p = panels[name];
      if (p) p.innerHTML = headHtml(name) + errorHtml(name);
    });
  }

  function setTab(name, opts) {
    if (!name || (name !== 'myneta' && !panels[name])) return;
    active = name;
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-ltab') === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    if (reps) reps.hidden = name !== 'myneta';
    Object.keys(panels).forEach(function (k) { if (panels[k]) panels[k].hidden = k !== name; });
    if (name !== 'myneta') render(name, false);
    if (!opts || opts.focus) { var cur = tabs.filter(function (t) { return t.getAttribute('data-ltab') === name; })[0]; if (cur && opts && opts.focus) cur.focus(); }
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
    var panel = panels[name];
    if (!panel) return;
    panel.addEventListener('click', function (e) {
      var rb = e.target.closest('[data-retry]');
      if (rb) { render(rb.getAttribute('data-retry'), true); return; }
      var mb = e.target.closest('[data-maptoi]');
      if (!mb) return;
      var idx = parseInt(mb.getAttribute('data-maptoi'), 10);
      var p = panel._items && panel._items[idx];
      if (!p) return;
      window.dispatchEvent(new CustomEvent('shmap:focus', { detail: { lat: p.lat, lng: p.lng, zoom: 16, label: p.name, state: place && place.state || '' } }));
      var frame = document.getElementById('shmapFrame');
      if (frame && frame.scrollIntoView) frame.scrollIntoView({ behavior: isReduced() ? 'auto' : 'smooth', block: 'center' });
    });
  });

  window.addEventListener('shmap:place', function (ev) {
    var d = ev && ev.detail; if (!d || d.lat == null || d.lng == null) return;
    place = { lat: +d.lat, lng: +d.lng, place: d.place || d.label || '', state: d.state || '', pin: d.pin || '' };
    if (active !== 'myneta') render(active, false);
  });

  // start on MyNeta; ensure the existing panel is announced as the active tab panel
  if (reps) { reps.setAttribute('role', 'tabpanel'); reps.setAttribute('aria-labelledby', 'shtab-myneta'); }
  setTab('myneta');
})();
