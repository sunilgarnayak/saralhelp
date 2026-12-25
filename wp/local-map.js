/* SaralHelp Local — interactive map + civic directory below the /local/ hero (page 16).
   Served from R2: https://saralhelp.com/media/site/local-map.v12.js
   MapLibre GL is self-hosted (media/site/maplibre.v1.css|.js) and lazy-loaded when the map section
   approaches the viewport. Basemaps: OpenFreeMap (positron / dark / liberty 3D) + Esri satellite.
   Live civic offices come from the OpenStreetMap Overpass API (multi-mirror fallback); place and
   PIN search uses Photon with Nominatim and a small built-in city fallback. No keys, no fabricated POIs. */
(function () {
  'use strict';
  var section = document.getElementById('shmapFrame');
  if (!section || section.dataset.shmapReady) return;
  section.dataset.shmapReady = '1';

  // keep the map directly below the Local hero even though other scripts inject the
  // category bar and feed right after the hero markup
  function placeBelowHero() {
    var hero = document.querySelector('.sh-local-masthead');
    var wrap = document.getElementById('local-map');
    if (!hero || !wrap || !hero.parentNode || !wrap.parentNode) return;
    if (hero.parentNode === wrap.parentNode && hero.nextElementSibling !== wrap) {
      hero.parentNode.insertBefore(wrap, hero.nextElementSibling);
    }
  }
  placeBelowHero();
  window.addEventListener('load', placeBelowHero);
  setTimeout(placeBelowHero, 500);
  (function () {
    var hero = document.querySelector('.sh-local-masthead');
    if (hero && hero.parentNode && window.MutationObserver) {
      new MutationObserver(placeBelowHero).observe(hero.parentNode, { childList: true });
    }
  })();

  var MAPLIBRE_CSS = 'https://saralhelp.com/media/site/maplibre.v1.css';
  var MAPLIBRE_JS = 'https://saralhelp.com/media/site/maplibre.v1.js';
  var STYLE_STREET = 'https://tiles.openfreemap.org/styles/positron';
  var STYLE_DARK = 'https://tiles.openfreemap.org/styles/dark';
  var STYLE_LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';
  var SATELLITE_STYLE = {
    version: 8,
    projection: { type: 'globe' },
    sky: {
      'sky-color': '#0B1220',
      'horizon-color': '#1B2A41',
      'fog-color': '#0B1220',
      'sky-horizon-blend': 0.55,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.4,
      'atmosphere-blend': 0.9
    },
    sources: {
      'esri-imagery': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Tiles &copy; Esri - Esri, Maxar, Earthstar Geographics'
      },
      'esri-ref': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19
      }
    },
    layers: [
      { id: 'space', type: 'background', paint: { 'background-color': '#0B1220' } },
      { id: 'esri-imagery-layer', type: 'raster', source: 'esri-imagery' },
      { id: 'esri-ref-layer', type: 'raster', source: 'esri-ref', paint: { 'raster-opacity': 0.88 } }
    ]
  };
  var DEFAULT_CENTER = [82.2, 21.6];
  var DEFAULT_ZOOM = 1.7;
  var LOCAL_DIR_URL = 'https://saralhelp.com/media/site/data/local-directory.v2.json';
  var OVERPASS_MIRRORS = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass.osm.ch/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];
  var CATEGORIES = {
    all: { label: 'All civic', color: '#1453D6', svg: '<circle cx="12" cy="12" r="4" fill="currentColor"/>' },
    government: { label: 'Govt office', color: '#4F46E5', svg: '<path d="M3 21h18M4 10h16M5 6l7-3 7 3M6 10v8M10 10v8M14 10v8M18 10v8"/>' },
    police: { label: 'Police', color: '#0284C7', svg: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>' },
    fire: { label: 'Fire station', color: '#DC2626', svg: '<path d="M12 22c3.8 0 6.5-2.6 6.5-6 0-2.6-1.5-4.6-3.4-6.2-.3 1.4-1.1 2.3-2 2.7.2-2.9-1.2-6.1-4.1-8.5.2 2.7-1.1 4.6-2.6 6.4C5.2 12 5.5 13.8 5.5 16c0 3.4 2.7 6 6.5 6z"/>' },
    hospital: { label: 'Hospital', color: '#BE1E44', svg: '<path d="M12 5v14M5 12h14"/>' },
    post_office: { label: 'Post office', color: '#B45309', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>' },
    bank: { label: 'Bank', color: '#0F7A55', svg: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>' },
    school: { label: 'School / College', color: '#6D28D9', svg: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>' },
    courthouse: { label: 'Court', color: '#C2410C', svg: '<path d="M12 3v18M5 7h14M5 7l-2 6h4l-2-6zM19 7l-2 6h4l-2-6z"/>' },
    utility: { label: 'Utility', color: '#0E7490', svg: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>' },
    tourism: { label: 'Tourist spot', color: '#0F7A55', svg: '<path d="M3 21h18M5 21V10M19 21V10M3 10l9-6 9 6M9 21v-5h6v5"/>' }
  };
  var LOCAL_PLACES = [
    { name: 'New Delhi', detail: 'New Delhi, Delhi 110001, India', lat: 28.6139, lng: 77.2090, pin: '110001', state: 'Delhi' },
    { name: 'Mumbai', detail: 'Mumbai, Maharashtra 400001, India', lat: 18.9388, lng: 72.8354, pin: '400001', state: 'Maharashtra' },
    { name: 'Bengaluru', detail: 'Bengaluru, Karnataka 560001, India', lat: 12.9716, lng: 77.5946, pin: '560001', state: 'Karnataka' },
    { name: 'Bhubaneswar', detail: 'Bhubaneswar, Odisha 751001, India', lat: 20.2961, lng: 85.8245, pin: '751001', state: 'Odisha' },
    { name: 'Angul', detail: 'Angul, Odisha 759122, India', lat: 20.8409, lng: 85.1012, pin: '759122', state: 'Odisha' },
    { name: 'Bargarh', detail: 'Bargarh, Odisha 768028, India', lat: 21.3350, lng: 83.6190, pin: '768028', state: 'Odisha' },
    { name: 'Kolkata', detail: 'Kolkata, West Bengal 700001, India', lat: 22.5726, lng: 88.3639, pin: '700001', state: 'West Bengal' },
    { name: 'Hyderabad', detail: 'Hyderabad, Telangana 500001, India', lat: 17.3850, lng: 78.4867, pin: '500001', state: 'Telangana' },
    { name: 'Chennai', detail: 'Chennai, Tamil Nadu 600001, India', lat: 13.0827, lng: 80.2707, pin: '600001', state: 'Tamil Nadu' }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var mapEl = $('shmap'), fallbackEl = $('shmapFallback');
  var searchInput = $('shmapSearchInput'), searchDrop = $('shmapSearchDrop'), searchSpin = $('shmapSpinner'), searchClear = $('shmapClear');
  var drawer = $('shmapDrawer'), drawerToggle = $('shmapDrawerToggle'), drawerClose = $('shmapDrawerClose');
  var drawerTitle = $('shmapDrawerTitle'), drawerSub = $('shmapDrawerSub'), countEl = $('shmapCount');
  var filterInput = $('shmapFilter'), listEl = $('shmapList'), errorEl = $('shmapError'), retryBtn = $('shmapRetry'), oSpin = $('shmapOverpassSpin');
  var detailEl = $('shmapDetail'), detailBody = $('shmapDetailBody'), detailBack = $('shmapBack');
  var areaBtn = $('shmapAreaBtn'), toastEl = $('shmapToast'), coordsEl = $('shmapCoords'), zoomEl = $('shmapZoom');
  var compassNeedle = $('shmapCompassNeedle'), btn3D = $('shmap3D'), btnStreetView = $('shmapStreetView'), btnLocate = $('shmapLocate');
  var frameEl = section;

  var map = null, currentLayer = 'satellite', activeCategory = 'all';
  var poiCache = {}, currentPois = [], poiMarkers = [], searchMarker = null, locMarker = null, contextPopup = null;
  var engineData = null, externalCats = null, engineMode = false;
  var activeController = null, hasMoved = false, searchDebounce = null, toastTimer = null;
  var svToolActive = false, pendingTarget = null, mapData = null, mapDataPromise = null;

  function toast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, ms || 2600);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function safeUrl(u) {
    if (!u) return '';
    try { var x = new URL(String(u).trim(), location.href); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : ''; } catch (e) { return ''; }
  }
  function haversineKm(a, b, c, d) {
    var R = 6371, dLat = (c - a) * Math.PI / 180, dLon = (d - b) * Math.PI / 180;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  function fmtDist(km) { return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km'; }
  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(label || 'Copied'); }, function () { fallbackCopy(text, label); });
    } else fallbackCopy(text, label);
  }
  function fallbackCopy(text, label) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(label || 'Copied'); } catch (e) { toast('Unable to copy'); }
    document.body.removeChild(ta);
  }
  function siteIsDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
  function baseLayerForTheme() { return siteIsDark() ? 'dark' : 'street'; }
  function fetchTimeout(url, opts, ms) {
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, ms || 5000);
    return fetch(url, Object.assign({}, opts || {}, { signal: ctrl.signal })).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }

  /* ---------- Drawer ---------- */
  function isMobile() { return window.innerWidth <= 760; }
  function setDrawer(open) {
    drawer.setAttribute('data-collapsed', open ? 'false' : 'true');
    drawerToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    drawerToggle.setAttribute('aria-label', open ? 'Hide directory' : 'Show directory');
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
  function drawerOpen() { return drawer.getAttribute('data-collapsed') !== 'true'; }
  drawerToggle.addEventListener('click', function () { setDrawer(!drawerOpen()); });
  drawerClose.addEventListener('click', function () { setDrawer(false); });

  /* ---------- Load MapLibre lazily ---------- */
  function loadScript(src, done, fail) {
    var s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = done; s.onerror = fail;
    document.head.appendChild(s);
  }
  function loadCss(href) {
    if (document.querySelector('link[data-shmap-css]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-shmap-css', '1');
    document.head.appendChild(l);
  }
  var started = false;
  function start() {
    if (started) return; started = true;
    if (window.maplibregl && window.maplibregl.Map) { initMap(); return; }
    loadCss(MAPLIBRE_CSS);
    loadScript(MAPLIBRE_JS, function () {
      if (window.maplibregl && window.maplibregl.Map) initMap();
      else fallback('The map library could not load. Check your connection and reload.');
    }, function () { fallback('The map library could not load. Check your connection and reload.'); });
  }
  function fallback(msg) {
    if (fallbackEl) { fallbackEl.hidden = false; fallbackEl.textContent = msg; }
    if (mapEl) mapEl.style.visibility = 'hidden';
    drawEmpty('Map could not start here. The directory search still works in the hero above.');
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { io.disconnect(); start(); break; }
      }
    }, { rootMargin: '320px 0px' });
    io.observe(section);
  } else start();

  // hero directory lookup (PIN / place / post office) tells the map where to fly
  window.addEventListener('shmap:flyto', function (ev) {
    var t = ev && ev.detail;
    if (!t || t.lat == null || t.lng == null) return;
    var target = { lat: +t.lat, lng: +t.lng, zoom: t.zoom || 14.2, label: t.label || '', place: t.place || '', state: t.state || '', pin: t.pin || '', _fromHero: true };
    window.dispatchEvent(new CustomEvent('shmap:place', { detail: { lat: target.lat, lng: target.lng, place: target.place || target.label, state: target.state, pin: target.pin } }));
    if (!map) { pendingTarget = target; start(); return; }
    if (!map.loaded()) { pendingTarget = target; return; }
    flyToTarget(target);
  });

  // "Show on map" from the service tabs below the map: fly to the POI without firing shmap:place,
  // so the MLA/MP search and widgets for the user's PIN stay untouched.
  window.addEventListener('shmap:focus', function (ev) {
    var t = ev && ev.detail;
    if (!t || t.lat == null || t.lng == null) return;
    if (t.poi && engineData) {
      // make sure the pin is rendered (clear map pill/tab filters if needed), then select + popup
      var target = null;
      for (var k = 0; k < currentPois.length; k++) if (currentPois[k].id === t.poi.id) { target = currentPois[k]; break; }
      if (!target) {
        activeCategory = 'all'; externalCats = null;
        var cbs = section.querySelectorAll('.shmap-cat');
        for (var c0 = 0; c0 < cbs.length; c0++) cbs[c0].setAttribute('aria-pressed', cbs[c0].getAttribute('data-cat') === 'all' ? 'true' : 'false');
        applyEnginePois();
        for (var k2 = 0; k2 < currentPois.length; k2++) if (currentPois[k2].id === t.poi.id) { target = currentPois[k2]; break; }
      }
      selectPoi(target || engineMapPoi(t.poi));
      return;
    }
    flyToTarget({ lat: +t.lat, lng: +t.lng, zoom: t.zoom || 16, label: t.label || '', place: t.label || '', state: t.state || '', _fromHero: true });
  });

  /* ---------- Shared local directory dataset (local-directory-engine.v1.js) ---------- */
  function engineMapPoi(p) {
    return {
      id: p.id, name: p.name, category: p.mapCategory || p.category, lat: +p.lat, lng: +(p.lon != null ? p.lon : p.lng),
      address: p.address || '', phone: p.phone || '', email: p.email || '', website: p.website || '', openingHours: p.hours || '',
      operator: p.operator || '', distanceKm: +p.distanceKm || 0, subType: p.subType || '', tabGroup: p.tabGroup || '',
      summary: p.summary || '', imageUrl: p.imageUrl || '', source: p.source || ''
    };
  }
  function setPill(name) {
    activeCategory = name || 'all';
    var cbs = section.querySelectorAll('.shmap-cat');
    for (var k = 0; k < cbs.length; k++) cbs[k].setAttribute('aria-pressed', cbs[k].getAttribute('data-cat') === activeCategory ? 'true' : 'false');
  }
  function applyEnginePois() {
    if (!engineData) return;
    if (activeController) activeController.abort();
    areaBtn.hidden = true; errorEl.hidden = true; oSpin.hidden = true;
    engineMode = true;
    var list = (engineData.all || []).map(engineMapPoi);
    if (activeCategory && activeCategory !== 'all') list = list.filter(function (p) { return p.category === activeCategory; });
    if (externalCats && externalCats.length) list = list.filter(function (p) { return externalCats.indexOf(p.category) > -1; });
    list.sort(function (a, b) { return a.distanceKm - b.distanceKm; });
    currentPois = list;
    renderPois();
  }
  window.addEventListener('shlocaldir:update', function (ev) {
    engineData = ev && ev.detail || null;
    if (engineData && map) applyEnginePois();
  });
  window.addEventListener('shlocaldir:tabfilter', function (ev) {
    var d = ev && ev.detail || {};
    externalCats = d.cats || null;
    if (engineData && map) {
      setPill('all');
      applyEnginePois();
    }
  });

  function initMap() {
    if (map) return;
    loadCss(MAPLIBRE_CSS);
    try {
      map = new maplibregl.Map({
        container: 'shmap',
        style: SATELLITE_STYLE,
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        minZoom: 0.8,
        maxZoom: 20,
        maxPitch: 65,
        pitch: 0,
        bearing: 0,
        antialias: true,
        attributionControl: false
      });
    } catch (e) { fallback('WebGL is unavailable, so the map cannot render here.'); return; }
    currentLayer = 'satellite';
    updateLayerButtons();

    if (fallbackEl) fallbackEl.hidden = true;
    mapEl.style.visibility = 'visible';
    map.on('error', function (e) { if (e && e.error && /Failed to fetch/i.test(e.error.message || '')) return; });

    map.on('load', function () {
      updateReadout();
      setDrawer(false);
      if (pendingTarget) {
        var t = pendingTarget; pendingTarget = null;
        flyToTarget(t);
      } else fetchPois();
    });
    map.on('move', updateReadout);
    map.on('moveend', function () {
      if (hasMoved && map.getZoom() >= 11 && !engineData) { areaBtn.hidden = false; }
      hasMoved = true;
    });
    map.on('contextmenu', function (e) { e.preventDefault(); openPinPopup(e.lngLat); });
    map.on('click', function (e) {
      if (closeDrawerOnMapClick && !isMobile() && drawerOpen()) closeDrawerOnMapClick = false;
      if (svToolActive) {
        openPinPopup(e.lngLat);
        svToolActive = false; btnStreetView.setAttribute('aria-pressed', 'false'); mapEl.classList.remove('shmap-streetview');
      }
    });

    btnStreetView.addEventListener('click', function () {
      svToolActive = !svToolActive;
      btnStreetView.setAttribute('aria-pressed', svToolActive ? 'true' : 'false');
      mapEl.classList.toggle('shmap-streetview', svToolActive);
      if (svToolActive) toast('Click anywhere on the map to drop a Street View pin');
    });
    btnLocate.addEventListener('click', function () {
      if (!navigator.geolocation) { toast('Geolocation is not supported in this browser'); return; }
      toast('Finding your location…');
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude, lng = pos.coords.longitude;
        if (locMarker) locMarker.remove();
        var dot = document.createElement('div'); dot.className = 'shmap-locate-dot';
        locMarker = new maplibregl.Marker({ element: dot }).setLngLat([lng, lat]).addTo(map);
        map.flyTo({ center: [lng, lat], zoom: 15.2, speed: 1.4 });
        map.once('moveend', fetchPois);
      }, function () { toast('Location permission denied or unavailable'); }, { enableHighAccuracy: true, timeout: 8000 });
    });
    $('shmapZoomIn').addEventListener('click', function () { map.zoomIn({ duration: 260 }); });
    $('shmapZoomOut').addEventListener('click', function () { map.zoomOut({ duration: 260 }); });
    $('shmapCompass').addEventListener('click', function () {
      map.easeTo({ bearing: 0, pitch: 0, duration: 500 });
      if (currentLayer === 'vector3d') btn3D.setAttribute('aria-pressed', 'false');
    });
    btn3D.addEventListener('click', function () {
      if (currentLayer !== 'vector3d') { setLayer('vector3d'); return; }
      if ((map.getPitch() || 0) < 10) {
        map.easeTo({ pitch: 55, zoom: Math.max(map.getZoom(), 14.8), duration: 650 });
        btn3D.setAttribute('aria-pressed', 'true');
        map.once('idle', add3DBuildings);
      } else setLayer(map.getZoom() < 6 ? 'satellite' : baseLayerForTheme());
    });

    var layerBtns = section.querySelectorAll('.shmap-layer');
    for (var i = 0; i < layerBtns.length; i++) {
      (function (b) {
        b.addEventListener('click', function () { setLayer(b.getAttribute('data-layer')); });
      })(layerBtns[i]);
    }
    // follow site theme for the two auto layers
    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (currentLayer === 'street' || currentLayer === 'dark') {
          var want = baseLayerForTheme();
          if (want !== currentLayer) applyStyle(want);
        }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    // initial style may already be loaded before handlers attached
    if (map.loaded()) { updateReadout(); if (pendingTarget) { var t0 = pendingTarget; pendingTarget = null; flyToTarget(t0); } else fetchPois(); }
  }
  var closeDrawerOnMapClick = false;

  function updateReadout() {
    if (!map) return;
    var c = map.getCenter(), z = map.getZoom();
    if (coordsEl) coordsEl.textContent = Math.abs(c.lat).toFixed(4) + '° ' + (c.lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(c.lng).toFixed(4) + '° ' + (c.lng >= 0 ? 'E' : 'W');
    if (zoomEl) zoomEl.textContent = 'Z ' + z.toFixed(1);
    if (compassNeedle) compassNeedle.style.transform = 'rotate(' + (-map.getBearing()) + 'deg)';
  }

  /* ---------- Layers ---------- */
  function updateLayerButtons() {
    var btns = section.querySelectorAll('.shmap-layer');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-layer') === currentLayer;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (btn3D) btn3D.setAttribute('aria-pressed', currentLayer === 'vector3d' ? 'true' : 'false');
  }
  function add3DBuildings() {
    if (!map) return;
    var style = map.getStyle();
    if (!style || !style.sources || map.getLayer('shmap-3d-buildings')) return;
    var vectorId = Object.keys(style.sources).filter(function (k) { return style.sources[k].type === 'vector'; })[0];
    if (!vectorId) return;
    var label = null, layers = style.layers || [];
    for (var j = 0; j < layers.length; j++) { if (layers[j].type === 'symbol' && layers[j].layout && layers[j].layout['text-field']) { label = layers[j]; break; } }
    try {
      map.addLayer({
        id: 'shmap-3d-buildings',
        source: vectorId,
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 13,
        paint: {
          'fill-extrusion-color': '#D6D2C9',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 16],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
          'fill-extrusion-opacity': 0.84
        }
      }, label ? label.id : undefined);
    } catch (e) { /* building layer absent on this style */ }
  }
  function applyStyle(key) {
    currentLayer = key;
    updateLayerButtons();
    if (key === 'satellite') {
      map.setStyle(SATELLITE_STYLE);
      map.easeTo({ pitch: 0, bearing: 0, duration: 550 });
      return;
    }
    if (key === 'vector3d') {
      map.setStyle(STYLE_LIBERTY);
      map.once('style.load', function () { map.setProjection({ type: 'mercator' }); add3DBuildings(); });
      if (map.getZoom() < 6) map.easeTo({ center: [77.209, 28.6139], zoom: 14.8, pitch: 55, duration: 1400 });
      else map.easeTo({ pitch: 55, zoom: Math.max(map.getZoom(), 14.8), duration: 700 });
      return;
    }
    map.setStyle(key === 'dark' ? STYLE_DARK : STYLE_STREET);
    map.once('style.load', function () { map.setProjection({ type: 'mercator' }); });
    map.easeTo({ pitch: 0, bearing: 0, duration: 500 });
  }
  function setLayer(key) {
    if (!map || key === currentLayer) return;
    applyStyle(key);
  }

  /* ---------- Overpass civic directory ---------- */
  function buildQuery(bounds, cat) {
    var bb = [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()];
    var spanLat = bb[2] - bb[0], spanLng = bb[3] - bb[1];
    // keep queries small even if someone drags fast at low zoom
    if (spanLat > 0.22 || spanLng > 0.26) {
      var cLat = (bb[0] + bb[2]) / 2, cLng = (bb[1] + bb[3]) / 2;
      bb = [cLat - 0.11, cLng - 0.13, cLat + 0.11, cLng + 0.13];
    }
    var s = bb[0].toFixed(5) + ',' + bb[1].toFixed(5) + ',' + bb[2].toFixed(5) + ',' + bb[3].toFixed(5);
    var f = {
      government: 'nwr["office"="government"](' + s + ');',
      police: 'nwr["amenity"="police"](' + s + ');',
      hospital: 'nwr["amenity"="hospital"](' + s + ');',
      post_office: 'nwr["amenity"="post_office"](' + s + ');',
      bank: 'nwr["amenity"="bank"](' + s + ');',
      school: 'nwr["amenity"="school"](' + s + ');',
      courthouse: 'nwr["amenity"="courthouse"](' + s + ');'
    };
    var body = cat === 'all' ? Object.keys(f).map(function (k) { return f[k]; }).join('\n') : (f[cat] || f.government);
    return '[out:json][timeout:14];(\n' + body + '\n);out center 80;';
  }
  function classify(tags) {
    tags = tags || {};
    if (tags.office === 'government') return 'government';
    if (tags.amenity === 'police') return 'police';
    if (tags.amenity === 'hospital') return 'hospital';
    if (tags.amenity === 'post_office') return 'post_office';
    if (tags.amenity === 'bank') return 'bank';
    if (tags.amenity === 'school') return 'school';
    if (tags.amenity === 'courthouse') return 'courthouse';
    return 'government';
  }
  function addressOf(t) {
    var p = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] || t['addr:neighbourhood'], t['addr:city'] || t['addr:town'] || t['addr:district'], t['addr:state'], t['addr:postcode']].filter(Boolean);
    return p.length ? p.join(', ') : (t['addr:full'] || 'Address not listed in OpenStreetMap');
  }
  function overpassFetch(query, outerSignal) {
    var i = 0;
    function attempt() {
      if (i >= OVERPASS_MIRRORS.length) return Promise.reject(new Error('overpass unavailable'));
      var url = OVERPASS_MIRRORS[i++];
      var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 11000);
      var onOuter = function () { ctrl.abort(); };
      outerSignal.addEventListener('abort', onOuter, { once: true });
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'Accept': 'application/json' }, body: 'data=' + encodeURIComponent(query), signal: ctrl.signal })
        .then(function (res) {
          clearTimeout(timer); outerSignal.removeEventListener('abort', onOuter);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .catch(function (err) {
          clearTimeout(timer); outerSignal.removeEventListener('abort', onOuter);
          if (outerSignal.aborted) throw err;
          return attempt();
        });
    }
    return attempt();
  }
  function clearMarkers() {
    for (var i = 0; i < poiMarkers.length; i++) { try { poiMarkers[i].marker.remove(); } catch (e) {} }
    poiMarkers = [];
  }
  function drawEmpty(html, withBtn) {
    listEl.innerHTML = '';
    var d = document.createElement('div'); d.className = 'shmap-empty';
    d.textContent = html;
    if (withBtn) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Zoom in';
      b.addEventListener('click', function () { map.easeTo({ zoom: 13.5, duration: 600 }); });
      d.appendChild(document.createElement('br')); d.appendChild(b);
    }
    listEl.appendChild(d);
    countEl.textContent = '0';
  }
  function fetchPois() {
    if (!map) return;
    if (engineData) { applyEnginePois(); return; }
    if (activeController) activeController.abort();
    activeController = new AbortController();
    areaBtn.hidden = true;
    errorEl.hidden = true;
    engineMode = false;

    if (map.getZoom() < 11) {
      drawEmpty('Search a place or PIN code, then the civic offices around it load here.', false);
      drawerSub.textContent = 'Search a place or PIN code';
      clearMarkers();
      return;
    }
    var bounds = map.getBounds();
    var key = activeCategory + ':' + bounds.getSouth().toFixed(2) + ',' + bounds.getWest().toFixed(2) + ',' + bounds.getNorth().toFixed(2) + ',' + bounds.getEast().toFixed(2);
    if (poiCache[key]) { currentPois = poiCache[key]; renderPois(); return; }

    oSpin.hidden = false;
    drawerSub.textContent = 'Loading live offices from OpenStreetMap…';
    var centre = map.getCenter();
    var query = buildQuery(bounds, activeCategory);
    overpassFetch(query, activeController.signal).then(function (data) {
      var parsed = (data.elements || []).map(function (el) {
        var lat = el.lat != null ? el.lat : (el.center && el.center.lat);
        var lon = el.lon != null ? el.lon : (el.center && el.center.lon);
        if (lat == null || lon == null) return null;
        var tags = el.tags || {};
        var cat = classify(tags);
        return {
          id: el.type + '-' + el.id,
          name: tags.name || tags['name:en'] || (CATEGORIES[cat].label + ' (unnamed)'),
          category: cat, lat: lat, lng: lon,
          address: addressOf(tags),
          phone: tags.phone || tags['contact:phone'] || tags['contact:mobile'] || tags.mobile || '',
      email: tags.email || tags['contact:email'] || '',
          website: tags.website || tags['contact:website'] || '',
          openingHours: tags.opening_hours || '',
          operator: tags.operator || '',
          distanceKm: haversineKm(centre.lat, centre.lng, lat, lon)
        };
      }).filter(Boolean).sort(function (a, b) { return a.distanceKm - b.distanceKm; });
      poiCache[key] = parsed;
      currentPois = parsed;
      renderPois();
    }).catch(function (err) {
      if (activeController && activeController.signal.aborted) return;
      errorEl.hidden = false;
      drawerSub.textContent = 'Live directory is busy, click Retry';
      if (!currentPois.length) drawEmpty('Live civic offices could not load right now.');
    }).then(function () { oSpin.hidden = true; });
  }
  function renderPois() {
    clearMarkers();
    var q = filterInput.value.trim().toLowerCase();
    var visible = q ? currentPois.filter(function (p) {
      return p.name.toLowerCase().indexOf(q) > -1 || p.address.toLowerCase().indexOf(q) > -1 || (CATEGORIES[p.category].label + 's').toLowerCase().indexOf(q) > -1;
    }) : currentPois;
    countEl.textContent = String(visible.length);
    if (engineMode && engineData && engineData.place) {
      var eName = engineData.place.name || engineData.query || 'your area';
      drawerTitle.textContent = activeCategory === 'all' ? 'Civic directory' : CATEGORIES[activeCategory].label + 's';
      drawerSub.textContent = visible.length
        ? visible.length + ' places near ' + eName + (engineData.statewide ? ' · nearest first · includes state-wide listings' : ' · within ' + (engineData.radiusKm || 25) + ' km · nearest first')
        : 'No places match this filter near ' + eName;
    } else {
      drawerTitle.textContent = activeCategory === 'all' ? 'Civic directory' : CATEGORIES[activeCategory].label + 's';
      drawerSub.textContent = visible.length ? visible.length + ' places in current view' : 'No places in this view';
    }

    if (!visible.length) {
      listEl.innerHTML = '';
      var d = document.createElement('div'); d.className = 'shmap-empty';
      d.textContent = currentPois.length ? 'No listed offices match that filter.' : 'No civic offices are mapped in this view. Pan the map or click Search this area.';
      listEl.appendChild(d);
      return;
    }
    var frag = document.createDocumentFragment();
    visible.forEach(function (poi) {
      var meta = CATEGORIES[poi.category] || CATEGORIES.government;
      var el = document.createElement('button');
      el.type = 'button'; el.className = 'shmap-pin'; el.style.setProperty('--c', meta.color);
      el.setAttribute('aria-label', poi.name + ' (' + meta.label + ')');
      el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + meta.svg + '</svg>';
      el.addEventListener('click', function (ev) { ev.stopPropagation(); selectPoi(poi); });
      var marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([poi.lng, poi.lat]).addTo(map);
      poiMarkers.push({ id: poi.id, marker: marker, el: el });

      var row = document.createElement('button');
      row.type = 'button'; row.className = 'shmap-row'; row.style.setProperty('--c', meta.color);
      row.innerHTML = '<span class="shmap-row-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + meta.svg + '</svg></span>' +
        '<span class="shmap-row-body"><span class="shmap-row-top"><span class="shmap-row-name"></span><span class="shmap-row-dist"></span></span>' +
        '<span class="shmap-row-meta"><span class="shmap-tag"></span><span class="shmap-row-addr"></span></span></span>';
      row.querySelector('.shmap-row-name').textContent = poi.name;
      row.querySelector('.shmap-row-dist').textContent = fmtDist(poi.distanceKm);
      row.querySelector('.shmap-tag').textContent = poi.subType || meta.label;
      row.querySelector('.shmap-row-addr').textContent = poi.address || poi.source || '';
      var contact = [poi.phone, poi.email].filter(Boolean).join(' · ');
      if (contact) { var cl = document.createElement('span'); cl.className = 'shmap-row-contact'; cl.textContent = contact; row.querySelector('.shmap-row-body').appendChild(cl); }
      row.addEventListener('click', function () { selectPoi(poi); });
      frag.appendChild(row);
    });
    listEl.innerHTML = '';
    listEl.appendChild(frag);
  }
  function selectPoi(poi) {
    for (var i = 0; i < poiMarkers.length; i++) poiMarkers[i].el.classList.toggle('is-selected', poiMarkers[i].id === poi.id);
    setDrawer(true);
    var pad = (!isMobile() && drawerOpen()) ? 330 : 0;
    map.flyTo({ center: [poi.lng, poi.lat], zoom: Math.max(map.getZoom(), 16.6), speed: 1.4, essential: true, padding: { left: pad, top: 40, right: 0, bottom: 20 } });
    var meta = CATEGORIES[poi.category] || CATEGORIES.government;
    var latS = poi.lat.toFixed(6), lngS = poi.lng.toFixed(6);
    var sv = 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' + latS + ',' + lngS;
    var dir = 'https://www.google.com/maps/dir/?api=1&destination=' + latS + ',' + lngS;
    detailBody.innerHTML = '';
    var tag = document.createElement('span'); tag.className = 'shmap-detail-tag'; tag.style.setProperty('--c', meta.color);
    tag.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + meta.svg + '</svg><span></span>';
    tag.querySelector('span').textContent = poi.subType || meta.label;
    detailBody.appendChild(tag);
    var h = document.createElement('h4'); h.textContent = poi.name; detailBody.appendChild(h);
    if (poi.operator) { var op = document.createElement('p'); op.className = 'shmap-detail-op'; op.textContent = poi.operator; detailBody.appendChild(op); }
    if (poi.summary) { var sm = document.createElement('p'); sm.className = 'shmap-detail-op'; sm.textContent = poi.summary; detailBody.appendChild(sm); }
    var actions = document.createElement('div'); actions.className = 'shmap-detail-actions';
    var a1 = document.createElement('a'); a1.className = 'shmap-btn-amber'; a1.href = sv; a1.target = '_blank'; a1.rel = 'noopener noreferrer'; a1.textContent = 'Street View'; actions.appendChild(a1);
    var a2 = document.createElement('a'); a2.className = 'shmap-btn-primary'; a2.href = dir; a2.target = '_blank'; a2.rel = 'noopener noreferrer'; a2.textContent = 'Directions'; actions.appendChild(a2);
    detailBody.appendChild(actions);
    var fields = document.createElement('div'); fields.className = 'shmap-detail-fields';
    function field(label, value, href, ext) {
      var wrap = document.createElement('div');
      var hh = document.createElement('h5'); hh.textContent = label; wrap.appendChild(hh);
      if (href) { var a = document.createElement('a'); a.href = href; a.textContent = value; if (ext) { a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'shmap-ext'; } wrap.appendChild(a); }
      else { var div = document.createElement('div'); div.textContent = value; wrap.appendChild(div); }
      fields.appendChild(wrap);
    }
    field('Address', poi.address);
    if (poi.phone) { var tel = 'tel:' + poi.phone.replace(/[^\d+]/g, ''); field('Phone', poi.phone, tel); }
    if (poi.email) field('Email', poi.email, 'mailto:' + poi.email);
    if (poi.openingHours) field('Hours', poi.openingHours);
    if (poi.website) { var wu = safeUrl(poi.website); if (wu) field('Website', wu.replace(/^https?:\/\//, '').replace(/\/$/, ''), wu, true); }
    var crow = document.createElement('div'); crow.className = 'shmap-coord-row';
    var code = document.createElement('code'); code.textContent = latS + ', ' + lngS;
    var cb = document.createElement('button'); cb.type = 'button'; cb.textContent = 'Copy';
    cb.addEventListener('click', function () { copyText(latS + ', ' + lngS, 'Coordinates copied'); });
    crow.appendChild(code); crow.appendChild(cb); fields.appendChild(crow);
    detailBody.appendChild(fields);
    detailEl.hidden = false;
    detailBody.scrollTop = 0;
    // open a compact map popup at the POI as well
    try {
      if (contextPopup) contextPopup.remove();
      var pw = document.createElement('div'); pw.className = 'shmap-pop';
      pw.innerHTML = '<div class="shmap-pop-head"><i></i><span></span></div><div class="shmap-pop-links"><div class="row"><a class="dir" target="_blank" rel="noopener noreferrer" href="' + dir + '">Directions</a></div></div>';
      pw.querySelector('span').textContent = poi.name;
      contextPopup = new maplibregl.Popup({ offset: 16, maxWidth: '240px' }).setLngLat([poi.lng, poi.lat]).setDOMContent(pw).addTo(map);
    } catch (e) {}
  }
  detailBack.addEventListener('click', function () {
    detailEl.hidden = true;
    for (var i = 0; i < poiMarkers.length; i++) poiMarkers[i].el.classList.remove('is-selected');
  });
  retryBtn.addEventListener('click', fetchPois);
  areaBtn.addEventListener('click', fetchPois);
  filterInput.addEventListener('input', renderPois);

  /* ---------- Street View / dropped pin popup ---------- */
  function openPinPopup(lngLat) {
    var lat = lngLat.lat.toFixed(6), lng = lngLat.lng.toFixed(6);
    var sv = 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' + lat + ',' + lng;
    var dir = 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng;
    if (contextPopup) contextPopup.remove();
    var wrap = document.createElement('div'); wrap.className = 'shmap-pop';
    wrap.innerHTML = '<div class="shmap-pop-head"><i></i><span>Dropped pin</span></div>' +
      '<div class="shmap-pop-coords">' + lat + ', ' + lng + '</div>' +
      '<div class="shmap-pop-links"><a class="sv" target="_blank" rel="noopener noreferrer" href="' + sv + '">Open Street View</a>' +
      '<div class="row"><a class="dir" target="_blank" rel="noopener noreferrer" href="' + dir + '">Directions</a>' +
      '<button type="button" class="copy">Copy coords</button></div></div>';
    wrap.querySelector('.copy').addEventListener('click', function () { copyText(lat + ', ' + lng, 'Coordinates copied'); });
    contextPopup = new maplibregl.Popup({ offset: 10, maxWidth: '250px' }).setLngLat(lngLat).setDOMContent(wrap).addTo(map);
  }

  /* ---------- Category pills ---------- */
  var catBtns = section.querySelectorAll('.shmap-cat');
  for (var c = 0; c < catBtns.length; c++) {
    (function (b) {
      b.addEventListener('click', function () {
        for (var k = 0; k < catBtns.length; k++) catBtns[k].setAttribute('aria-pressed', catBtns[k] === b ? 'true' : 'false');
        activeCategory = b.getAttribute('data-cat');
        externalCats = null;
        detailEl.hidden = true;
        fetchPois();
      });
    })(catBtns[c]);
  }

  /* ---------- Place / PIN search ---------- */
  function loadLocalData() {
    if (mapData) return Promise.resolve(mapData);
    if (!mapDataPromise) {
      mapDataPromise = fetch(LOCAL_DIR_URL, { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { mapData = d; return d; })
        .catch(function () { return null; });
    }
    return mapDataPromise;
  }
  function localSearch(q) {
    var out = [];
    if (!mapData) return out;
    var ql = q.toLowerCase();
    if (/^\d{6}$/.test(q) && mapData.pins && mapData.pins[q] && mapData.pinCoords && mapData.pinCoords[q]) {
      out.push({ title: 'PIN ' + q + ' · ' + mapData.pins[q][0], subtitle: mapData.pins[q][1], lat: mapData.pinCoords[q][0], lng: mapData.pinCoords[q][1], zoom: 13.4, place: mapData.pins[q][0], state: mapData.pins[q][1], pin: q });
    }
    var places = mapData.places || [];
    for (var i = 0; i < places.length && out.length < 5; i++) {
      var nm = places[i][0];
      if (nm && nm.toLowerCase().indexOf(ql) === 0 && places[i][2] != null) {
        out.push({ title: nm + ', ' + places[i][1], subtitle: 'Place in ' + places[i][1], lat: places[i][2], lng: places[i][3], zoom: 13.2, place: nm, state: places[i][1] });
      }
    }
    return out;
  }
  function localMatches(q) {
    var l = q.toLowerCase();
    return LOCAL_PLACES.filter(function (p) { return p.name.toLowerCase().indexOf(l) > -1 || p.detail.toLowerCase().indexOf(l) > -1 || p.pin.indexOf(l) > -1; })
      .map(function (p) { return { title: p.name, subtitle: p.detail, lat: p.lat, lng: p.lng, zoom: 13.2, place: p.name, state: p.state || '' }; });
  }
  function flyToTarget(item) {
    if (!item || item.lat == null || item.lng == null) return;
    if (!map) { pendingTarget = item; start(); return; }
    if (!map.loaded()) { pendingTarget = item; return; }
    if (!item._fromHero) {
      window.dispatchEvent(new CustomEvent('shmap:place', { detail: { lat: item.lat, lng: item.lng, place: item.place || item.title || item.label || '', state: item.state || '', pin: item.pin || '' } }));
    }
    var fromEarth = map.getZoom() < 6;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    areaBtn.hidden = true;
    detailEl.hidden = true;
    if (searchMarker) searchMarker.remove();
    var pin = document.createElement('div'); pin.className = 'shmap-search-pin';
    searchMarker = new maplibregl.Marker({ element: pin }).setLngLat([item.lng, item.lat]).addTo(map);
    var side = !isMobile() && (fromEarth || drawerOpen()) ? 340 : 0;
    var opts = { center: [item.lng, item.lat], zoom: item.zoom || 14.2, essential: true, padding: { left: side, top: 30, right: 0, bottom: 20 } };
    if (fromEarth && !reduced) {
      opts.duration = 4600; opts.curve = 1.42; opts.pitch = 48; opts.bearing = -16;
      toast('Zooming to ' + (item.label || item.title || 'your place'), 3600);
    } else {
      opts.duration = reduced ? 0 : 1900; opts.speed = 1.3;
    }
    map.flyTo(opts);
    map.once('moveend', function () {
      setTimeout(function () {
        fetchPois();
        if (fromEarth && !isMobile()) setDrawer(true);
      }, fromEarth ? 450 : 200);
    });
  }
  function renderSearch(list, query) {
    searchDrop.innerHTML = '';
    if (!list.length) {
      var e = document.createElement('div'); e.className = 'shmap-sres-empty';
      e.textContent = 'No matching places or PIN codes found.';
      searchDrop.appendChild(e);
    } else {
      list.slice(0, 6).forEach(function (r) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'shmap-sres';
        b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg><span><strong></strong><small></small></span>';
        b.querySelector('strong').textContent = r.title;
        b.querySelector('small').textContent = r.subtitle;
        b.addEventListener('click', function () { chooseResult(r); });
        searchDrop.appendChild(b);
      });
    }
    searchDrop.hidden = false;
  }
  function doSearch(q) {
    if (!q || q.length < 2) { searchDrop.hidden = true; searchSpin.hidden = true; return; }
    searchSpin.hidden = false;
    if (/^\d{6}$/.test(q)) {
      loadLocalData().then(function () {
        if (searchInput.value.trim() !== q) return;
        searchSpin.hidden = true;
        renderSearch(localSearch(q), q);
      });
      return;
    }
    var netP = fetchTimeout('https://photon.komoot.io/api/?q=' + encodeURIComponent(q) + '&limit=6&lang=en', {}, 4800)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        return (d && d.features) ? d.features.map(function (f) {
          var p = f.properties || {};
          var title = p.name || p.city || p.postcode || q;
          var sub = [p.city, p.state, p.postcode, p.country].filter(Boolean).join(', ');
          return { title: title, subtitle: sub || title, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], place: p.city || p.district || p.county || p.name || title, state: p.state || '' };
        }) : [];
      }, function () { return []; });
    var localP = loadLocalData().then(function () { return localSearch(q); }, function () { return []; });
    Promise.all([localP, netP]).then(function (res) {
      var local = res[0] || [], net = res[1] || [];
      if (net.length) return { local: local, net: net };
      return fetchTimeout('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } }, 4800)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var arr = Array.isArray(d) ? d.map(function (x) {
            return { title: String(x.display_name || q).split(',')[0], subtitle: x.display_name || q, lat: parseFloat(x.lat), lng: parseFloat(x.lon), place: String(x.display_name || q).split(',')[0], state: '' };
          }) : [];
          return { local: local, net: arr };
        }, function () { return { local: local, net: [] }; });
    }).then(function (o) {
      var results = (o.local || []).concat(o.net || []);
      if (!results.length) results = localMatches(q);
      searchSpin.hidden = true;
      if (searchInput.value.trim() !== q) return;
      renderSearch(results, q);
    });
  }
  function chooseResult(item) {
    searchInput.value = item.title;
    searchClear.hidden = false;
    searchDrop.hidden = true;
    flyToTarget({ lat: item.lat, lng: item.lng, zoom: item.zoom || 14.2, label: item.title, place: item.place || item.title, state: item.state || '', pin: item.pin || '' });
  }
  searchInput.addEventListener('focus', function () { loadLocalData(); });
  searchInput.addEventListener('input', function () {
    var v = searchInput.value.trim();
    searchClear.hidden = v.length === 0;
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(function () { doSearch(v); }, 340);
  });
  searchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { clearTimeout(searchDebounce); doSearch(searchInput.value.trim()); }
    else if (e.key === 'Escape') { searchDrop.hidden = true; }
  });
  searchClear.addEventListener('click', function () {
    searchInput.value = ''; searchClear.hidden = true; searchDrop.hidden = true;
    if (searchMarker) { searchMarker.remove(); searchMarker = null; }
    searchInput.focus();
  });
  document.addEventListener('click', function (e) {
    var w = searchInput.closest('.shmap-searchwrap');
    if (w && !w.contains(e.target)) searchDrop.hidden = true;
  });
})();
