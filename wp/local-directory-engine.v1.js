/* SaralHelp Local — multi-source local directory engine (page 16).
   Served from R2: https://saralhelp.com/media/site/local-directory-engine.v15.js
   Shared dataset for the map Civic directory/pins and the bottom service tabs:
   PIN/place resolution (India Post + Nominatim/Photon), OpenStreetMap Overpass (5→15→25→40 km with
   mirror fallback), Wikipedia GeoSearch enrichment for Tourist Attractions, India Post post offices
   injected into Government Offices, optional local dataset layer, dedupe (similar name ≤150 m),
   Haversine distance, 24h localStorage cache. No API keys, nothing fabricated — every record keeps its
   source. Does NOT touch the MyNeta panel or local-reps.js. */
(function () {
  'use strict';
  if (window.SHLocalDir) return;
  var UA = 'SaralHelpLocalDirectory/1.0 (https://saralhelp.com/local/)';
  var OVERPASS = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass-api.de/api/interpreter'
  ];
  var PHOTON = 'https://photon.komoot.io/api/';
  var NOMINATIM = 'https://nominatim.openstreetmap.org/search';
  var WIKI = 'https://en.wikipedia.org/w/api.php';
  var INDIA_POST = 'https://api.postalpincode.in/pincode/';
  var CACHE_TTL = 24 * 3600 * 1000;
  var CACHE_PREFIX = 'shlocaldir:v4:';
  var LS_MAX = 500; // cache cap per tab after dedupe

  // mapCategory -> tabGroup + labels/colours (map pills use mapCategory keys)
  var META = {
    hospital:    { tab: 'hospitals',  label: 'Hospital',        color: '#BE1E44' },
    school:      { tab: 'schools',    label: 'School / College', color: '#6D28D9' },
    police:      { tab: 'government', label: 'Police',          color: '#0284C7' },
    fire:        { tab: 'utility',    label: 'Fire station',    color: '#DC2626' },
    courthouse:  { tab: 'government', label: 'Court',           color: '#C2410C' },
    post_office: { tab: 'government', label: 'Post office',     color: '#B45309' },
    bank:        { tab: 'utility',    label: 'Bank',            color: '#0F7A55' },
    government:  { tab: 'government', label: 'Govt office',     color: '#4F46E5' },
    utility:     { tab: 'utility',    label: 'Utility',         color: '#0E7490' },
    tourism:     { tab: 'tourism',    label: 'Tourist spot',    color: '#0F7A55' }
  };
  var TABS = ['hospitals', 'schools', 'government', 'utility', 'tourism'];
  var GROUP_KEYS = TABS;
  var FP = 'Function('; // reserved; not used

  // Overpass clauses per bottom tab; classify() splits into fine mapCategory values.
  var TAB_QUERY = {
    hospitals: function (a) { return 'nwr["amenity"~"hospital|clinic|doctors|pharmacy"]' + a + 'nwr["healthcare"~"hospital|clinic|centre"]' + a; },
    schools: function (a) { return 'nwr["amenity"~"school|college|university|kindergarten"]' + a; },
    government: function (a) {
      return 'nwr["office"="government"]' + a + 'nwr["amenity"~"townhall|police|courthouse|post_office"]' + a;
    },
    utility: function (a) {
      return 'nwr["office"~"utility|water_utility|energy_supplier|telecommunication|electricity|gas"]' + a +
        'nwr["amenity"~"bus_station|railway_station|public_building|fire_station|bank|atm"]' + a;
    },
    tourism: function (a) {
      return 'nwr["tourism"~"attraction|museum|viewpoint|theme_park|zoo"]' + a + 'nwr["historic"]' + a + 'nwr["leisure"="park"]' + a;
    }
  };

  var state = { query: '', place: null, dataset: null, loading: false, error: null };
  var mem = {}, token = 0, listeners = [];
  var pendingOpts = {};

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function norm(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function slug(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function titleCase(s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (s === s.toUpperCase()) s = s.toLowerCase();
    return s.replace(/(^|[\s\-/('])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  function haversineKm(a, b, c, d) {
    var R = 6371, toRad = Math.PI / 180;
    var dLat = (c - a) * toRad, dLng = (d - b) * toRad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a * toRad) * Math.cos(c * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function fetchTimeout(url, opts, ms) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, ms || 9000);
    return fetch(url, Object.assign({}, opts || {}, { signal: ctl.signal })).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }
  function inIndia(lat, lng) { return lat >= 6 && lat <= 37.5 && lng >= 67.5 && lng <= 98; }
  function emit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {} }
  function warn() { try { console.warn.apply(console, ['[local-directory]'].concat([].slice.call(arguments))); } catch (e) {} }
  function readLS(key) {
    try {
      var raw = localStorage.getItem(CACHE_PREFIX + key); if (!raw) return null;
      var obj = JSON.parse(raw); if (!obj || !obj.t || Date.now() - obj.t > CACHE_TTL || !obj.data || !obj.data.tabs) return null;
      return obj.data;
    } catch (e) { return null; }
  }
  function writeLS(key, data) {
    try {
      var slim = { query: data.query, place: data.place, origin: data.origin, radiusKm: data.radiusKm, statewide: !!data.statewide, localStatewide: !!data.localStatewide, localTotal: data.localTotal || 0, localCounts: data.localCounts || {}, tabs: {}, errors: data.errors || [], sources: data.sources || {}, generatedAt: data.generatedAt, total: data.total, all: [] };
      // Cache everything the engine rendered (deduped, nearest first); 500/tab keeps localStorage under control.
      TABS.forEach(function (k) { slim.tabs[k] = (data.tabs[k] || []).slice(0, 500); });
      slim.all = [].concat.apply([], TABS.map(function (k) { return slim.tabs[k]; }));
      slim.total = slim.all.length;
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ t: Date.now(), data: slim }));
    } catch (e) { /* quota / private mode — memory cache still works */ }
  }

  /* ---------- Geocoding ---------- */
  function photon(q) {
    return fetchTimeout(PHOTON + '?q=' + encodeURIComponent(q) + '&limit=6&lang=en', { headers: { Accept: 'application/json' } }, 8000)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var feats = (d && d.features) || [];
        if (!feats.length) return null;
        var qn = norm(String(q).replace(/,?\s*india\s*$/i, '').replace(/,\s*[a-z ]+$/i, ''));
        var best = null, bestScore = -999;
        feats.forEach(function (f) {
          if (!f || !f.geometry) return;
          var lat = f.geometry.coordinates[1], lng = f.geometry.coordinates[0]; if (!inIndia(lat, lng)) return;
          var p = f.properties || {}, s = 0;
          if (p.osm_key === 'place') {
            var v = String(p.osm_value || '');
            s += ({ city: 14, town: 13, village: 10, hamlet: 9, suburb: 7, quarter: 6, neighbourhood: 5, locality: 6, isolated_dwelling: 4 }[v] || 6);
          } else if (p.osm_key === 'boundary' || /administrative|county|district|state/.test(String(p.type || ''))) {
            s -= 7;
          } else if (/railway|highway|building|amenity|shop|tourism/.test(String(p.osm_key || ''))) {
            s -= 4;
          } else { s += 2; }
          if (p.name && norm(p.name) === qn) s += 5;
          if (p.postcode && /\d{6}/.test(q) && p.postcode === String(q).match(/\d{6}/)[0]) s += 8;
          if (s > bestScore) { bestScore = s; best = f; }
        });
        var f = best || feats[0]; if (!f || !f.geometry) return null;
        var lat = f.geometry.coordinates[1], lng = f.geometry.coordinates[0]; if (!inIndia(lat, lng)) return null;
        var p = f.properties || {};
        return { lat: lat, lng: lng, name: p.name || p.city || p.district || '', state: p.state || '', district: p.county || p.district || p.city || '', postcode: p.postcode || '' };
      }).catch(function (e) { warn('Photon geocode failed', q, e && e.message); return null; });
  }
  function nominatim(params) {
    var qs = Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetchTimeout(NOMINATIM + '?' + qs + '&countrycodes=in&format=jsonv2&limit=5&addressdetails=1', { headers: { Accept: 'application/json' } }, 9000)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (a) {
        if (!a || !a.length) return null;
        var okTypes = /^(city|town|village|hamlet|suburb|municipality|locality|neighbourhood|quarter|isolated_dwelling)$/i;
        var x = a.filter(function (z) { return okTypes.test(String(z.addresstype || '')) || String(z.class || '') === 'place'; })[0] || a[0];
        var lat = parseFloat(x.lat), lng = parseFloat(x.lon); if (!inIndia(lat, lng)) return null;
        var ad = x.address || {};
        return { lat: lat, lng: lng, name: x.name || String(x.display_name || '').split(',')[0], state: ad.state || '', district: ad.state_district || ad.county || ad.city || '', postcode: ad.postcode || '' };
      }).catch(function (e) { warn('Nominatim geocode failed', JSON.stringify(params), e && e.message); return null; });
  }
  function firstGeo(promises) {
    return Promise.allSettled(promises).then(function (res) {
      for (var i = 0; i < res.length; i++) if (res[i].status === 'fulfilled' && res[i].value) return res[i].value;
      return null;
    });
  }

  function indiaPost(pin) {
    return fetchTimeout(INDIA_POST + encodeURIComponent(pin), { headers: { Accept: 'application/json' } }, 8000)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var block = j && j[0]; if (!block || String(block.Status).toLowerCase() !== 'success' || !Array.isArray(block.PostOffice)) return null;
        var offices = block.PostOffice.map(function (o) {
          return { name: titleCase(o.Name || ''), block: titleCase(o.Block || ''), district: titleCase(o.District || ''), state: titleCase(o.State || ''), pincode: String(o.Pincode || pin), type: o.Type || '' };
        }).filter(function (o) { return o.name; });
        if (!offices.length) return null;
        var first = offices[0];
        var stateName = titleCase(first.state).replace(/\bAndaman And Nicobar\b/i, 'Andaman and Nicobar').replace(/\bJammu And Kashmir\b/i, 'Jammu & Kashmir');
        return {
          pin: pin, state: stateName,
          district: titleCase(first.district || offices[1] && offices[1].district || ''),
          block: titleCase(first.block || first.district || ''),
          offices: offices
        };
      }).catch(function (e) { warn('India Post PIN lookup failed', pin, e && e.message); return null; });
  }

  function resolvePlace(raw, opts) {
    opts = opts || {};
    var fb = opts.fallback || {};
    var q = String(raw || '').trim();
    var isPin = /^\d{6}$/.test(q);
    if (isPin) {
      var pinP = indiaPost(q);
      var geoP = firstGeo([
        nominatim({ postalcode: q, country: 'India' }),
        photon(q + ' India'),
        photon(q)
      ]);
      return Promise.allSettled([pinP, geoP]).then(function (res) {
        var post = res[0].status === 'fulfilled' ? res[0].value : null;
        var geo = res[1].status === 'fulfilled' ? res[1].value : null;
        var stateName = (post && post.state) || (geo && geo.state && titleCase(geo.state)) || titleCase(fb.state || '');
        var district = (post && post.district) || (geo && geo.district && titleCase(geo.district)) || '';
        var block = (post && post.block) || district;
        var fallbackLat = (fb.lat != null && inIndia(+fb.lat, +fb.lng)) ? +fb.lat : null;
        var pinGeoP = geo ? Promise.resolve(geo) : firstGeo([
          photon((district || block || fb.place || q) + (stateName ? ', ' + stateName : '') + ', India'),
          nominatim({ q: (block || district || '') + ', ' + (district || '') + ', ' + stateName + ', India' })
        ]);
        return pinGeoP.then(function (centre) {
          if (!centre && fallbackLat != null) centre = { lat: fallbackLat, lng: +fb.lng, name: fb.place || district || q };
          if (!centre) centre = { lat: 21.1458, lng: 79.0882, name: district || 'India' };
          if (!inIndia(+centre.lat, +centre.lng) && fallbackLat != null) centre = { lat: fallbackLat, lng: +fb.lng, name: fb.place || district || q };
          if (!stateName && fb.state) stateName = titleCase(fb.state);
          if (!district) district = titleCase(centre.name || '');
          if (!block) block = district;
          var name = titleCase(block || district || (post && post.offices[0] && post.offices[0].name) || fb.place || q);
          if (block && district && norm(block) !== norm(district)) name = titleCase(block) + ' (' + titleCase(district) + ' district)';
          var place = {
            query: q, kind: 'pin', pin: q, name: name, district: district, block: block, state: stateName,
            lat: +centre.lat, lng: +centre.lng, postOffices: (post && post.offices) || [], districtCentre: null
          };
          // district / town centre fallback when the PIN point differs from the parent town
          var dcPromise = firstGeo([
            photon((district || block) + (stateName ? ', ' + stateName : '') + ', India'),
            nominatim({ q: (district || block) + ', ' + stateName + ', India' })
          ]);
          return dcPromise.then(function (dc) {
            if (dc && haversineKm(place.lat, place.lng, dc.lat, dc.lng) > 2) place.districtCentre = { lat: dc.lat, lng: dc.lng, name: dc.name || district };
            return place;
          });
        });
      });
    }
    // place name
    return firstGeo([
      photon(q + ', India'),
      nominatim({ q: q + ', India' }),
      photon(q)
    ]).then(function (geo) {
      var fbOk = fb.lat != null && inIndia(+fb.lat, +fb.lng);
      if (!geo && fbOk) geo = { lat: +fb.lat, lng: +fb.lng, name: fb.place || q, state: fb.state || '', district: '' };
      if (!geo) geo = { lat: 20.5937, lng: 78.9629, name: q, state: fb.state || '', district: '' };
      var stateName = titleCase(geo.state || fb.state || '');
      var district = titleCase(geo.district || '');
      var name = titleCase(geo.name || fb.place || q);
      var pin = /^\d{6}$/.test(String(geo.postcode || '')) ? String(geo.postcode) : '';
      // Use the town's postcode to inject India Post offices into Government Offices too.
      var postP = pin ? indiaPost(pin) : Promise.resolve(null);
      return postP.then(function (post) {
        return {
          query: q, kind: 'place', pin: post ? pin : '', name: name, district: district, block: district, state: stateName,
          lat: +geo.lat, lng: +geo.lng, postOffices: (post && post.offices) || [], districtCentre: null
        };
      });
    });
  }

  /* ---------- Overpass ---------- */
  function overpassFetch(query) {
    var i = 0;
    function attempt() {
      if (i >= OVERPASS.length) return Promise.reject(new Error('all Overpass mirrors failed'));
      var url = OVERPASS[i++];
      var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 22000);
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' },
        body: 'data=' + encodeURIComponent(query), signal: ctrl.signal
      }).then(function (res) {
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).catch(function (err) {
        clearTimeout(timer);
        warn('Overpass mirror failed', url, err && err.message);
        return attempt();
      });
    }
    return attempt();
  }
  // Per-tab Overpass query (each category capped independently so a dense category can never
  // truncate the others). Waves run tabs sequentially to avoid public-mirror parallel rate limits.
  function tabQuery(tab, lat, lng, radiusKm, cap) {
    var a = '(around:' + Math.round(radiusKm * 1000) + ',' + lat.toFixed(5) + ',' + lng.toFixed(5) + ');';
    return '[out:json][timeout:25];(\n' + TAB_QUERY[tab](a) + '\n);out center ' + (cap || 140) + ';';
  }
  function fetchOverpassTab(tab, lat, lng, radiusKm) {
    return overpassFetch(tabQuery(tab, lat, lng, radiusKm)).then(function (data) {
      return (data.elements || []).map(function (el) { return parseEl(el, tab, lat, lng, radiusKm); }).filter(function (p) { return p && p.tabGroup === tab; });
    });
  }
  function fetchOverpassTabs(tabs, lat, lng, radiusKm) {
    return fetchOverpassTab(tabs[0], lat, lng, radiusKm).then(function (arr) {
      if (tabs.length === 1) return arr;
      return fetchOverpassTabs(tabs.slice(1), lat, lng, radiusKm).then(function (rest) { return arr.concat(rest); });
    });
  }

  function classify(t) {
    t = t || {};
    function has(v, list) { return list.split('|').indexOf(String(v || '').toLowerCase()) > -1; }
    if (has(t.amenity, 'hospital|clinic|doctors|pharmacy') || has(t.healthcare, 'hospital|clinic|centre')) {
      var sub = 'Hospital';
      if (t.healthcare === 'clinic' || t.amenity === 'clinic') sub = 'Clinic';
      else if (t.healthcare === 'centre') sub = 'Health centre';
      else if (t.amenity === 'doctors') sub = 'Doctors';
      else if (t.amenity === 'pharmacy') sub = 'Pharmacy';
      if (t.healthcare_speciality && sub === 'Hospital') sub = 'Hospital · ' + titleCase(String(t.healthcare_speciality).replace(/_/g, ' '));
      return { mapCategory: 'hospital', tabGroup: 'hospitals', subType: sub };
    }
    if (has(t.amenity, 'school|college|university|kindergarten')) {
      var sm = { school: 'School', college: 'College', university: 'University', kindergarten: 'Kindergarten' };
      return { mapCategory: 'school', tabGroup: 'schools', subType: sm[t.amenity] || 'School' };
    }
    if (t.amenity === 'police') return { mapCategory: 'police', tabGroup: 'government', subType: 'Police station' };
    if (t.amenity === 'fire_station') return { mapCategory: 'fire', tabGroup: 'utility', subType: 'Fire station' };
    if (t.amenity === 'courthouse') return { mapCategory: 'courthouse', tabGroup: 'government', subType: 'Court' };
    if (t.amenity === 'post_office') return { mapCategory: 'post_office', tabGroup: 'government', subType: 'Post office' };
    if (t.amenity === 'bank') return { mapCategory: 'bank', tabGroup: 'utility', subType: 'Bank' };
    if (t.amenity === 'atm') return { mapCategory: 'bank', tabGroup: 'utility', subType: 'ATM' };
    if (t.office === 'government') return { mapCategory: 'government', tabGroup: 'government', subType: t.government ? titleCase(String(t.government).replace(/_/g, ' ')) : 'Government office' };
    if (t.amenity === 'townhall') return { mapCategory: 'government', tabGroup: 'government', subType: 'Town hall' };
    if (t.office && /^(utility|water_utility|energy_supplier|telecommunication|electricity|gas)$/i.test(t.office)) {
      var om = { utility: 'Utility office', water_utility: 'Water utility', energy_supplier: 'Energy supplier', telecommunication: 'Telecom office', electricity: 'Electricity office', gas: 'Gas office' };
      return { mapCategory: 'utility', tabGroup: 'utility', subType: om[String(t.office).toLowerCase()] || 'Utility office' };
    }
    if (has(t.amenity, 'bus_station|railway_station|public_building')) {
      var am = { bus_station: 'Bus station', railway_station: 'Railway station', public_building: 'Public building' };
      return { mapCategory: 'utility', tabGroup: 'utility', subType: am[t.amenity] || 'Public building' };
    }
    if (t.tourism && t.tourism !== 'no') {
      var tm = { attraction: 'Tourist attraction', museum: 'Museum', viewpoint: 'Viewpoint', theme_park: 'Theme park', zoo: 'Zoo', monument: 'Monument', gallery: 'Gallery', artwork: 'Artwork', aquarium: 'Aquarium', picnic_site: 'Picnic site', camp_site: 'Campsite' };
      return { mapCategory: 'tourism', tabGroup: 'tourism', subType: tm[t.tourism] || titleCase(String(t.tourism).replace(/_/g, ' ')) };
    }
    if (t.historic && t.historic !== 'no') return { mapCategory: 'tourism', tabGroup: 'tourism', subType: titleCase(String(t.historic).replace(/_/g, ' ')) || 'Historic site' };
    if (t.leisure === 'park') return { mapCategory: 'tourism', tabGroup: 'tourism', subType: 'Park' };
    return null;
  }
  function addressOf(t) {
    var p = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] || t['addr:neighbourhood'], t['addr:city'] || t['addr:town'] || t['addr:village'] || t['addr:district'], t['addr:state'], t['addr:postcode']].filter(Boolean);
    return p.length ? p.join(', ') : (t['addr:full'] || '');
  }
  function parseEl(el, tab, originLat, originLng) {
    var lat = el.lat != null ? el.lat : (el.center && el.center.lat);
    var lng = el.lon != null ? el.lon : (el.center && el.center.lon);
    if (lat == null || lng == null) return null;
    var t = el.tags || {};
    var nm = t.name || t['name:en'] || '';
    if (!nm) return null;
    var c = classify(t);
    if (!c) {
      c = { mapCategory: tab === 'government' ? 'government' : tab === 'utility' ? 'utility' : tab === 'schools' ? 'school' : tab === 'hospitals' ? 'hospital' : 'tourism', tabGroup: tab, subType: tab === 'schools' ? 'School' : tab === 'hospitals' ? 'Hospital' : tab === 'tourism' ? 'Tourist spot' : 'Office' };
    }
    return {
      id: 'osm-' + el.type + '-' + el.id, name: String(nm).trim(), category: c.mapCategory, mapCategory: c.mapCategory, tabGroup: c.tabGroup, subType: c.subType,
      address: addressOf(t), lat: +lat, lon: +lng,
      distanceKm: haversineKm(originLat, originLng, +lat, +lng),
      source: 'OpenStreetMap', phone: t.phone || t['contact:phone'] || t['contact:mobile'] || t.mobile || '', email: t.email || t['contact:email'] || '', website: t.website || t['contact:website'] || '',
      hours: t.opening_hours || '', operator: t.operator || '', imageUrl: '', summary: ''
    };
  }

  /* ---------- Wikipedia GeoSearch (Tourist Attraction enrichment) ---------- */
  var TOURISM_RE = /(temple|mandir|devalaya|shrine|\bdham\b|monastery|stupa|\bfort\b|qila|palace|\bmahal\b|museum|\bpark\b|garden|waterfall|\bfalls\b|\bdam\b|reservoir|\blake\b|sagar|beach|\bhill\b|peak|mountain|\bcave\b|monument|memorial|\btomb\b|mazar|dargah|mosque|masjid|church|cathedral|gurudwara|\bzoo\b|sanctuary|wildlife|heritage|historic|archaeolog|excavation|\btower\b|minar|observatory|planetarium|gallery|tourist|tourism|island|valley|\bghat\b|\bspring\b|jagannath|shiva|vishnu|hanuman|durga|\bkali\b|kalika|goddess|buddhist|\bjain\b|stadium|arena|sports complex)/i;
  var SKIP_RE = /(constituency|district|tehsil|taluk|block|municipality|assembly|parliament|railway|station|airport|university|college|school|institute|hospital|expressway|highway|road|river|disambiguation|list of|category:)/i;
  function wikiSub(title) {
    var t = String(title || '');
    if (/waterfall|\bfalls\b/i.test(t)) return 'Waterfall';
    if (/\bfort\b|qila|\bgarh\b/i.test(t)) return 'Fort';
    if (/palace|\bmahal\b/i.test(t)) return 'Palace';
    if (/museum/i.test(t)) return 'Museum';
    if (/stadium|arena|sports complex/i.test(t)) return 'Stadium / Arena';
    if (/temple|mandir|devalaya|shrine|\bdham\b|jagannath|shiva|vishnu|hanuman|durga|\bkali\b|kalika/i.test(t)) return 'Temple';
    if (/mosque|masjid|dargah|mazar/i.test(t)) return 'Mosque / Dargah';
    if (/church|cathedral/i.test(t)) return 'Church';
    if (/\bpark\b|garden/i.test(t)) return 'Park / Garden';
    if (/\blake\b|\bsagar\b|reservoir|\bdam\b/i.test(t)) return 'Lake / Dam';
    if (/monument|memorial|\btomb\b|stupa/i.test(t)) return 'Monument';
    if (/\bcave\b/i.test(t)) return 'Cave';
    if (/\bhill\b|peak|mountain/i.test(t)) return 'Hill / Peak';
    if (/\bzoo\b|sanctuary|wildlife/i.test(t)) return 'Wildlife';
    return 'Tourist spot';
  }
  function wikiGeosearch(lat, lng, radiusM, originLat, originLng) {
    radiusM = Math.min(10000, radiusM || 10000); // MediaWiki geosearch caps gsradius at 10,000 m
    var u = WIKI + '?action=query&list=geosearch&gscoord=' + lat.toFixed(5) + '%7C' + lng.toFixed(5) + '&gsradius=' + radiusM + '&gslimit=20&format=json&origin=*';
    return fetchTimeout(u, { headers: { Accept: 'application/json' } }, 9000).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var list = (d && d.query && d.query.geosearch) || [];
      if (!list.length) return [];
      var ids = list.map(function (x) { return x.pageid; }).filter(Boolean);
      var pu = WIKI + '?action=query&pageids=' + ids.join('|') + '&prop=pageimages|extracts&exintro=1&explaintext=1&exchars=190&pithumbsize=280&format=json&origin=*';
      return fetchTimeout(pu, { headers: { Accept: 'application/json' } }, 9000).then(function (r) { return r.ok ? r.json() : null; }).then(function (pd) {
        var pages = (pd && pd.query && pd.query.pages) || {};
        var out = [];
        list.forEach(function (g) {
          var p = pages[String(g.pageid)]; if (!p || p.missing != null) return;
          var title = String(p.title || g.title || '');
          var text = String(p.extract || '').replace(/\s+/g, ' ').trim();
          if (SKIP_RE.test(title)) return;
          if (!TOURISM_RE.test(title) && !TOURISM_RE.test(text.slice(0, 240))) return;
          var cleanText = text.replace(/^.*? is (?:a|an|the) /, function (m) { return m; });
          var summary = cleanText.length > 185 ? cleanText.slice(0, 182).replace(/\s+\S*$/, '') + '…' : cleanText;
          out.push({
            id: 'wiki-' + g.pageid, name: title, category: 'tourism', mapCategory: 'tourism', tabGroup: 'tourism', subType: wikiSub(title),
            address: '', lat: +g.lat, lon: +g.lon, distanceKm: haversineKm(originLat, originLng, +g.lat, +g.lon),
            source: 'Wikipedia', phone: '', website: 'https://en.wikipedia.org/?curid=' + g.pageid, hours: '', operator: '',
            imageUrl: (p.thumbnail && p.thumbnail.source) || '', summary: summary
          });
        });
        return out;
      });
    }).catch(function (e) { warn('Wikipedia geosearch failed', radiusM, e && e.message); return []; });
  }

  /* ---------- India Post offices -> Government Offices ---------- */
  function postOfficeItems(place) {
    if (!place || !place.postOffices || !place.postOffices.length) return [];
    return place.postOffices.map(function (o, i) {
      var ang = i * 2.399963, rad = 0.0008 * Math.sqrt(i + 1); // small deterministic spread around PIN centre
      var lat = place.lat + Math.cos(ang) * rad * 0.9, lng = place.lng + Math.sin(ang) * rad * 1.05;
      var sub = /H\.?\s*O\b|Head Post Office/i.test(o.name) ? 'Head post office' : (/S\.?\s*O\b|Sub Post Office/i.test(o.name) ? 'Sub post office' : (/B\.?\s*O\b|Branch Post Office/i.test(o.name) ? 'Branch post office' : 'Post office'));
      var addr = [o.block && o.block !== o.district ? o.block + ' block' : '', o.district, o.state, o.pincode].filter(Boolean).join(', ');
      return {
        id: 'indiapost-' + slug(o.name + '-' + o.pincode) + '-' + i, name: o.name, category: 'post_office', mapCategory: 'post_office', tabGroup: 'government',
        subType: sub, address: addr, lat: lat, lon: lng, distanceKm: haversineKm(place.lat, place.lng, lat, lng),
        source: 'India Post', phone: '', website: '', hours: '', operator: 'India Post', imageUrl: '', summary: 'Official India Post office for PIN ' + o.pincode + ' · ' + (o.block || o.district) + ' block'
      };
    });
  }

  /* ---------- Optional local dataset layer (/data/local-pois/{state}.json) ---------- */
  function classifyExternal(item) {
    var raw = String(item.category || item.subType || item.primary_category || item.tabGroup || '').toLowerCase();
    if (/hospital/.test(raw)) return { mapCategory: 'hospital', tabGroup: 'hospitals', subType: item.subType || 'Hospital' };
    if (/clinic|doctor|pharmac/.test(raw)) return { mapCategory: 'hospital', tabGroup: 'hospitals', subType: item.subType || titleCase(raw) };
    if (/college|university|school|kindergarten|education/.test(raw)) return { mapCategory: 'school', tabGroup: 'schools', subType: item.subType || titleCase(raw) };
    if (/police/.test(raw)) return { mapCategory: 'police', tabGroup: 'government', subType: 'Police station' };
    if (/fire/.test(raw)) return { mapCategory: 'fire', tabGroup: 'utility', subType: 'Fire station' };
    if (/court/.test(raw)) return { mapCategory: 'courthouse', tabGroup: 'government', subType: 'Court' };
    if (/post/.test(raw)) return { mapCategory: 'post_office', tabGroup: 'government', subType: 'Post office' };
    if (/atm/.test(raw)) return { mapCategory: 'bank', tabGroup: 'utility', subType: 'ATM' };
    if (/bank/.test(raw)) return { mapCategory: 'bank', tabGroup: 'utility', subType: 'Bank' };
    if (/utilit|electric|water|telecom|energy|gas|bus_station|railway|public_building/.test(raw)) return { mapCategory: 'utility', tabGroup: 'utility', subType: item.subType || titleCase(raw.replace(/_/g, ' ')) };
    if (/tourist|tourism|museum|park|temple|monument|historic|attraction|viewpoint|fort|waterfall|zoo|festival|culture|beach|lake|hill|heritage/.test(raw)) return { mapCategory: 'tourism', tabGroup: 'tourism', subType: item.subType || titleCase(raw) };
    if (/government|townhall|govt/.test(raw)) return { mapCategory: 'government', tabGroup: 'government', subType: item.subType || 'Government office' };
    return null;
  }
  function fetchLocalDataset(place) {
    if (!place || !place.state) return Promise.resolve([]);
    var st = slug(place.state); if (!st) return Promise.resolve([]);
    var urls = ['https://saralhelp.com/media/site/data/local-pois/' + st + '.json.gz', 'https://saralhelp.com/media/site/data/local-pois/' + st + '.json', '/data/local-pois/' + st + '.json'];
    function tryUrl(i) {
      if (i >= urls.length) return Promise.resolve([]);
      var url = urls[i];
      return fetchTimeout(url, { headers: { Accept: 'application/json' } }, 20000).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        if (/\.gz(\?|$)/.test(url) && typeof DecompressionStream === 'function' && r.body) {
          return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
        }
        return r.json();
      }).then(function (j) {
        var arr = Array.isArray(j) ? j : (j && (j.items || j.places || j.records)) || [];
        var out = [];
        arr.forEach(function (x, idx) {
          if (!x || !x.name || x.lat == null || x.lon == null) return;
          var lat = +x.lat, lon = +(x.lon != null ? x.lon : x.lng); if (!inIndia(lat, lon)) return;
          var c = classifyExternal(x); if (!c) return;
          var dist = haversineKm(place.lat, place.lng, lat, lon);
          out.push({
            id: x.id || ('local-' + idx), name: String(x.name).trim(), category: c.mapCategory, mapCategory: c.mapCategory, tabGroup: c.tabGroup, subType: c.subType,
            address: x.address || [x.street, x.locality, x.district, x.state].filter(Boolean).join(', ') || '', lat: lat, lon: lon, distanceKm: dist,
            source: x.source || 'Local dataset', phone: x.phone || '', website: x.website || '', hours: x.hours || x.opening_hours || '', operator: x.operator || '',
            imageUrl: x.imageUrl || x.image_url || '', logo: !!x.logo, imageCredit: x.imageCredit || '', summary: x.summary || ''
          });
        });
        return out;
      }).catch(function (e) { if (i === urls.length - 1) warn('Local POI dataset unavailable for', place.state, e && e.message); return tryUrl(i + 1); });
    }
    return tryUrl(0);
  }

  /* ---------- Dedupe + ranking ---------- */
  function dedupeName(s) {
    var n = norm(s);
    n = n.replace(/\b(h o|ho|head post office)\b/g, 'post office').replace(/\b(s o|so|sub post office)\b/g, 'post office').replace(/\b(b o|bo|branch post office)\b/g, 'post office');
    n = n.replace(/\b(the|shri|sri|smt)\b/g, ' ');
    return n.replace(/\s+/g, ' ').trim();
  }
  function similarName(a, b) {
    var A = dedupeName(a), B = dedupeName(b); if (!A || !B) return false;
    if (A === B) return true;
    var ca = A.replace(/\s+/g, ''), cb = B.replace(/\s+/g, '');
    if (ca === cb) return true;
    // never merge a short generic name into a longer unrelated one ("Ram Mandir" vs "Ram Mandir Road Park")
    var short = ca.length <= cb.length ? ca : cb, long = ca.length <= cb.length ? cb : ca;
    if (short.length >= 8 && long.indexOf(short) > -1 && long.length <= short.length * 1.6) return true;
    var ta = A.split(' ').filter(function (x) { return x.length > 2; }), tb = B.split(' ').filter(function (x) { return x.length > 2; });
    if (!ta.length || !tb.length) return false;
    var hit = ta.filter(function (x) { return tb.indexOf(x) > -1; }).length;
    return hit / Math.min(ta.length, tb.length) >= 0.8 && hit >= 2 && ta.length <= 6 && tb.length <= 6;
  }
  function richness(p) {
    return (p.address ? 1 : 0) + (p.phone ? 1 : 0) + (p.website ? 1 : 0) + (p.hours ? 1 : 0) + (p.operator ? 1 : 0) + (p.imageUrl ? 3 : 0) + (p.summary ? 2 : 0) + (p.source === 'Wikipedia' || /\+/.test(p.source || '') ? 2 : 0) + (p.source === 'OpenStreetMap' ? 1 : 0);
  }
  function dedupe(items) {
    var groups = {}, out = [];
    items.forEach(function (p) { (groups[p.tabGroup] = groups[p.tabGroup] || []).push(p); });
    Object.keys(groups).forEach(function (g) {
      var list = groups[g].slice().sort(function (a, b) { return richness(b) - richness(a) || a.distanceKm - b.distanceKm; });
      var kept = [];
      list.forEach(function (p) {
        var mergeInto = null;
        for (var i = 0; i < kept.length; i++) {
          var q = kept[i];
          if (haversineKm(p.lat, p.lon, q.lat, q.lon) * 1000 <= 150 && similarName(p.name, q.name)) { mergeInto = q; break; }
        }
        if (!mergeInto) { kept.push(p); return; }
        ['address', 'phone', 'website', 'hours', 'operator', 'imageUrl', 'summary'].forEach(function (f) { if (!mergeInto[f] && p[f]) mergeInto[f] = p[f]; });
        if (p.source && mergeInto.source.indexOf(p.source) === -1) mergeInto.source += ' + ' + p.source;
        if (p.subType && /More specific|Tourist spot/.test(mergeInto.subType) === false && mergeInto.subType === 'Tourist spot' && p.subType !== 'Tourist spot') mergeInto.subType = p.subType;
        if (p.distanceKm < mergeInto.distanceKm) mergeInto.distanceKm = p.distanceKm;
      });
      kept.forEach(function (p) { out.push(p); });
    });
    out.sort(function (a, b) { return a.distanceKm - b.distanceKm; });
    return out;
  }

  /* ---------- Pipeline ---------- */
  function settleInto(tabs, group, items) {
    (items || []).forEach(function (p) { if (p && tabs[p.tabGroup]) tabs[p.tabGroup].push(p); });
  }
  function counts(tabs) { var c = {}; TABS.forEach(function (k) { c[k] = (tabs[k] || []).length; }); return c; }

  function runFetch(place, opts, myToken) {
    opts = opts || {};
    var origin = { lat: place.lat, lng: place.lng };
    var tabs = {}; TABS.forEach(function (k) { tabs[k] = []; });
    var errors = [], sources = { overpass: false, wikipedia: false, indiapost: false, local: false };
    var maxRadius = 5, districtUsed = false;
    var postItems = postOfficeItems(place); if (postItems.length) { settleInto(tabs, 'government', postItems); sources.indiapost = true; }

    function wave(keys, radiusKm, lat, lng, withWiki) {
      // sequential per-tab Overpass requests + optional Wikipedia GeoSearch in parallel
      var wikiP = withWiki ? wikiGeosearch(lat, lng, withWiki, origin.lat, origin.lng).then(function (w) { return { ok: true, items: w }; }).catch(function () { return { ok: false, items: [] }; }) : Promise.resolve(null);
      var seq = Promise.resolve();
      keys.forEach(function (k) {
        seq = seq.then(function () {
          return fetchOverpassTab(k, lat, lng, radiusKm).then(function (items) {
            items.forEach(function (p) { p.distanceKm = haversineKm(origin.lat, origin.lng, p.lat, p.lon); });
            if (items.length) { sources.overpass = true; settleInto(tabs, k, items); }
          }).catch(function (err) {
            errors.push({ source: 'openstreetmap', category: k, radiusKm: radiusKm, message: String(err && err.message || err) });
            warn('Overpass failed', k, radiusKm + ' km', err && err.message);
          });
        });
      });
      return Promise.allSettled([seq, wikiP]).then(function (res) {
        var wiki = res[1] && res[1].status === 'fulfilled' ? res[1].value : null;
        if (wiki && wiki.items.length) { sources.wikipedia = true; settleInto(tabs, 'tourism', wiki.items); }
        if (radiusKm > maxRadius) maxRadius = radiusKm;
      });
    }
    function refresh() {
      // dedupe per wave boundary so sparse checks see real counts
      var all = []; TABS.forEach(function (k) { all = all.concat(tabs[k]); });
      var d = dedupe(all);
      tabs = {}; TABS.forEach(function (k) { tabs[k] = []; });
      d.forEach(function (p) { if (tabs[p.tabGroup]) tabs[p.tabGroup].push(p); });
    }
    function sparseTabs() { refresh(); return TABS.filter(function (k) { return tabs[k].length < 3; }); }

    var localAll = [], localStatewide = false, localTotal = 0, localCounts = {};
    function addStatewideLocal() {
      if (!localAll.length) return;
      refresh();
      TABS.forEach(function (k) {
        var have = {}; tabs[k].forEach(function (p) { have[p.id] = 1; });
        var near = tabs[k].length;
        // State-wide fallback: rural PINs keep a useful tourism/culture list (plus at least 8 per tab) nearest-first.
        var need = k === 'tourism' ? 90 : 8;
        var add = Math.max(0, need - near);
        if (!add) return;
        var extras = localAll.filter(function (p) { return p.tabGroup === k && p.distanceKm > 45 && !have[p.id]; })
          .sort(function (a, b) { return a.distanceKm - b.distanceKm; });
        extras.slice(0, add).forEach(function (p) { tabs[k].push(p); localStatewide = true; });
      });
    }

    // Collect every state's postal dataset (one compact request) so the Government Offices tab shows
    // all India Post offices for the searched PIN (PIN itself is already injected before merge).
    var postP = Promise.resolve([]);
    var localP = Promise.all([fetchLocalDataset(place), postP]).then(function (res) {
      var items = res[0], posts = res[1] || [];
      posts.forEach(function (o, i) {
        if (o.pincode !== place.pin) return;
        var sub = /H\.?\s*O\b|Head Post Office/i.test(o.name) ? 'Head post office' : (/S\.?\s*O\b|Sub Post Office/i.test(o.name) ? 'Sub post office' : (/B\.?\s*O\b|Branch Post Office/i.test(o.name) ? 'Branch post office' : 'Post office'));
        var addr = [o.block && o.block !== o.district ? o.block + ' block' : '', o.district, o.state, o.pincode].filter(Boolean).join(', ');
        // small deterministic spread around the PIN centre so map pins do not stack on one pixel
        var ang = i * 2.399963, rad = 0.0008 * Math.sqrt(i + 1);
        var lat = place.lat + Math.cos(ang) * rad * 0.9, lng = place.lng + Math.sin(ang) * rad * 1.05;
        items.push({
          id: 'indiapost-' + slug(o.name + '-' + o.pincode) + '-' + i, name: o.name, category: 'post_office', mapCategory: 'post_office', tabGroup: 'government',
          subType: sub, address: addr, lat: lat, lon: lng, distanceKm: haversineKm(place.lat, place.lng, lat, lng),
          source: 'India Post', phone: o.phone || '', website: '', hours: '', operator: 'India Post', imageUrl: '', summary: 'Official India Post office for PIN ' + o.pincode + ' · ' + (o.block || o.district) + ' block'
        });
      });
      localAll = items; localTotal = items.length; localCounts = {};
      if (!items.length) return items;
      sources.local = true;
      var byTab = {};
      items.forEach(function (p) { (byTab[p.tabGroup] = byTab[p.tabGroup] || []).push(p); localCounts[p.tabGroup] = (localCounts[p.tabGroup] || 0) + 1; });
      TABS.forEach(function (k) {
        var list = (byTab[k] || []).sort(function (a, b) { return a.distanceKm - b.distanceKm; });
        // Nearby local records (<= 45 km), nearest first; capped for DOM speed, the full state DB stays on R2.
        var cap = k === 'tourism' ? 300 : 250;
        var taken = {};
        list.filter(function (p) { return p.distanceKm <= 45; }).slice(0, cap).forEach(function (p) { tabs[k].push(p); taken[p.id] = 1; });
        // Statewide festivals and culture stay visible even when a metro has hundreds of closer sights.
        if (k === 'tourism') {
          list.filter(function (p) { return /festival|culture|fair/i.test(String(p.subType || '')); }).slice(0, 28).forEach(function (p) {
            if (taken[p.id]) return; taken[p.id] = 1; tabs[k].push(p);
          });
        }
      });
      // The India Post entries were pre-settled before the Overpass waves; drop duplicates by id after merge.
      return items;
    });

    return localP.then(function () {
      // wave 1: 5 km + Wikipedia 10 km
      return wave(TABS, 5, origin.lat, origin.lng, 10000);
    }).then(function () {
      if (myToken !== token) return null;
      emit('shlocaldir:progress', { query: place.query, radiusKm: 5, phase: '5 km' });
      var sparse = sparseTabs(); if (!sparse.length) return null;
      // wave 2: 15 km for sparse tabs (+ Wikipedia 20 km for tourism)
      var wiki2 = sparse.indexOf('tourism') > -1 ? 20000 : 0;
      return wave(sparse, 15, origin.lat, origin.lng, wiki2).then(function () {
        if (myToken !== token) return null;
        emit('shlocaldir:progress', { query: place.query, radiusKm: 15, phase: '15 km' });
        var s2 = sparseTabs(); if (!s2.length) return null;
        // wave 3: 25 km around the PIN/place, then around the parent district centre for rural PINs
        return wave(s2, 25, origin.lat, origin.lng, s2.indexOf('tourism') > -1 ? 20000 : 0).then(function () {
          if (myToken !== token) return null;
          emit('shlocaldir:progress', { query: place.query, radiusKm: 25, phase: '25 km' });
          var s3 = sparseTabs();
          if (!s3.length || !place.districtCentre) return null;
          districtUsed = true;
          return wave(s3, 25, place.districtCentre.lat, place.districtCentre.lng, s3.indexOf('tourism') > -1 ? 20000 : 0);
        });
      });
    }).then(function () {
      if (myToken !== token) return null;
      if (opts.expandTo === 40) {
        var s4 = sparseTabs();
        if (s4.length) return wave(s4, 40, origin.lat, origin.lng, s4.indexOf('tourism') > -1 ? 20000 : 0).then(function () { maxRadius = 40; });
      }
      return null;
    }).then(function () {
      if (myToken !== token) return null;
      refresh();
      // The India Post entries can appear twice (pre-settled + state dataset); drop by id after dedupe.
      if (tabs.government) {
        var seen = {}, gov = [];
        tabs.government.forEach(function (p) { if (!seen[p.id]) { seen[p.id] = 1; gov.push(p); } });
        tabs.government = gov;
      }
      // State-wide fallback adds the nearest tourism/culture entries beyond 45 km (and a minimum for other tabs).
      addStatewideLocal();
      var all = []; TABS.forEach(function (k) { all = all.concat(tabs[k]); });
      var dataset = {
        query: place.query, place: place, origin: origin, radiusKm: maxRadius, districtUsed: districtUsed,
        statewide: !!(sources.local || localStatewide), localStatewide: localStatewide, localTotal: localTotal, localCounts: localCounts,
        tabs: tabs, all: all, total: all.length, errors: errors, sources: sources,
        generatedAt: new Date().toISOString(), cached: false
      };
      state.dataset = dataset; state.place = place; state.query = place.query; state.loading = false; state.error = null;
      mem[place.query.toLowerCase()] = dataset;
      writeLS(place.query.toLowerCase(), dataset);
      emit('shlocaldir:update', dataset);
      return dataset;
    });
  }

  function search(raw, opts) {
    opts = opts || {};
    var q = String(raw || '').trim(); if (!q) return Promise.reject(new Error('empty query'));
    var key = q.toLowerCase();
    if (!opts.force && mem[key]) {
      state.dataset = mem[key]; state.place = mem[key].place; state.query = q; state.loading = false; state.error = null;
      emit('shlocaldir:update', mem[key]);
      return Promise.resolve(mem[key]);
    }
    if (!opts.force && !opts.expandTo) {
      var c = readLS(key);
      if (c) {
        c.cached = true; mem[key] = c; state.dataset = c; state.place = c.place; state.query = q; state.loading = false; state.error = null;
        emit('shlocaldir:update', c);
        return Promise.resolve(c);
      }
    }
    var my = ++token;
    state.loading = true; state.error = null; state.query = q;
    emit('shlocaldir:loading', { query: q, loading: true });
    return resolvePlace(q, opts).then(function (place) {
      if (my !== token) return null;
      return runFetch(place, opts, my);
    }).then(function (ds) {
      return ds;
    }).catch(function (err) {
      if (my !== token) return null;
      warn('Directory search failed', q, err && err.message);
      state.loading = false; state.error = String(err && err.message || err);
      emit('shlocaldir:error', { query: q, message: state.error });
      return null;
    });
  }

  function expand(radiusKm) {
    var cur = state.dataset; if (!cur || !cur.place) return Promise.resolve(null);
    var place = cur.place; var my = ++token;
    state.loading = true; emit('shlocaldir:loading', { query: place.query, loading: true, expand: true });
    // Fetch all sparse tabs at 40 km; if every tab already has items, refetch all at 40 km for the expand button context.
    var tabsNow = cur.tabs || {}; var sparse = TABS.filter(function (k) { return !(tabsNow[k] && tabsNow[k].length); });
    var keys = sparse.length ? sparse : TABS;
    var origin = { lat: place.lat, lng: place.lng };
    var errors = (cur.errors || []).slice();
    var fetch40 = fetchOverpassTabs(keys, origin.lat, origin.lng, radiusKm || 40).then(function (items) { return { ok: true, items: items }; }).catch(function (err) {
      errors.push({ source: 'openstreetmap', category: keys.join(','), radiusKm: radiusKm || 40, message: String(err && err.message || err) });
      warn('Overpass 40 km expansion failed', keys.join(','), err && err.message);
      return { ok: false, items: [] };
    });
    var wikiP40 = (keys.indexOf('tourism') > -1) ? wikiGeosearch(origin.lat, origin.lng, 10000, origin.lat, origin.lng) : Promise.resolve([]);
    return Promise.allSettled([fetch40, wikiP40]).then(function (res) {
      if (my !== token) return null;
      var tabs = {}; TABS.forEach(function (k) { tabs[k] = (tabsNow[k] || []).slice(); });
      var got = res[0].status === 'fulfilled' ? res[0].value.items : [];
      got.filter(function (p) { return keys.indexOf(p.tabGroup) > -1; }).forEach(function (p) { p.distanceKm = haversineKm(origin.lat, origin.lng, p.lat, p.lon); tabs[p.tabGroup].push(p); });
      var w = res[1] && res[1].status === 'fulfilled' ? res[1].value : [];
      if (w && w.length) tabs.tourism = tabs.tourism.concat(w);
      var all = []; TABS.forEach(function (k) { all = all.concat(tabs[k]); });
      var d = dedupe(all); tabs = {}; TABS.forEach(function (k) { tabs[k] = []; });
      d.forEach(function (p) { if (tabs[p.tabGroup]) tabs[p.tabGroup].push(p); });
      all = []; TABS.forEach(function (k) { all = all.concat(tabs[k]); });
      var ds = Object.assign({}, cur, { tabs: tabs, all: all, total: all.length, radiusKm: radiusKm || 40, errors: errors, generatedAt: new Date().toISOString(), cached: false });
      state.dataset = ds; state.loading = false; mem[ds.query.toLowerCase()] = ds; writeLS(ds.query.toLowerCase(), ds);
      emit('shlocaldir:update', ds);
      return ds;
    });
  }

  function current() { return { query: state.query, place: state.place, dataset: state.dataset, loading: state.loading, error: state.error }; }

  window.SHLocalDir = {
    META: META, TABS: TABS,
    search: search, expand: expand, current: current,
    get dataset() { return state.dataset; },
    get loading() { return state.loading; },
    subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; }
  };

  // One engine search per hero / map search (local-map dispatches shmap:place after flying).
  window.addEventListener('shmap:place', function (ev) {
    var d = ev && ev.detail; if (!d || d.lat == null || d.lng == null) return;
    var q = d.pin ? String(d.pin) : String(d.place || d.label || '').trim();
    if (!q) return;
    if (state.query && state.query.toLowerCase() === q.toLowerCase() && state.loading) return;
    search(q, { fallback: { lat: +d.lat, lng: +d.lng, state: d.state || '', place: d.place || '', label: d.label || '' } });
  });
})();
