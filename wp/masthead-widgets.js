/* SaralHelp - masthead city widgets (v9 markup: "Glass almanac").
   Injects one row (weather, petrol & diesel, CNG & LPG) inside .sh-masthead .unified-plate,
   directly below .v2-top. Safe to load site-wide: it renders nothing without a masthead.
   Live data: Open-Meteo (weather), /wp-json/shw/v1/prices (fuel, refreshed by the
   masthead-prices mu-plugin). Built-in values are the last known snapshot used until they arrive.
   Markup contract kept for masthead-forecast.js: .shw-row, .shw-wx, [data-shw="city"]. */
(function () {
  'use strict';
  if (window.__shwWidgets) return;
  window.__shwWidgets = true;

  var PRICES_URL = '/wp-json/shw/v1/prices';
  var WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=%LAT%&longitude=%LON%' +
    '&current=temperature_2m,weather_code' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&forecast_days=6&timezone=Asia%2FKolkata';

  function icon(inner) {
    return '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  /* One shared gradient set for the weather glyphs (cloud, sun, moon); fixed artwork
     tones so they read on both the light frosted card and the dark night glass. */
  var DEFS = '<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute"><defs>' +
    '<linearGradient id="shwCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#93b2d4"/></linearGradient>' +
    '<radialGradient id="shwSunG" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#ffd37a"/><stop offset="1" stop-color="#ef992f"/></radialGradient>' +
    '<linearGradient id="shwMoon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5faff"/><stop offset="1" stop-color="#b7d1ee"/></linearGradient>' +
    '</defs></svg>';

  /* One cloud union on a 24 grid: flat rounded base, three soft mounds. */
  var CLOUD = '<g fill="url(#shwCloud)">' +
    '<circle cx="8.3" cy="14.6" r="3.5"/><circle cx="13.2" cy="11.9" r="4.4"/>' +
    '<circle cx="16.4" cy="14.6" r="3.5"/><rect x="8.3" y="15" width="8.1" height="3.1"/></g>';

  function cloudUp(dy, scale) {
    return '<g transform="translate(' + (scale ? (12 - 12 * scale).toFixed(2) : '0') + ' ' + (dy || 0) + ')' +
      (scale ? ' scale(' + scale + ')' : '') + '">' + CLOUD + '</g>';
  }

  var SUN_RAYS = '<g stroke="var(--shw-sun-ray, #e08a2e)" stroke-width="1.8" stroke-linecap="round">' +
    '<path d="M12 2.4v2.1M12 19.5v2.1M2.4 12h2.1M19.5 12h2.1M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/></g>';

  var I = {
    sun: icon('<circle cx="12" cy="12" r="4.5" fill="url(#shwSunG)"/>' + SUN_RAYS),
    partly: icon(
      '<circle cx="16.4" cy="6.6" r="3.2" fill="url(#shwSunG)"/>' +
      '<g stroke="var(--shw-sun-ray, #e08a2e)" stroke-width="1.7" stroke-linecap="round">' +
      '<path d="M16.4 1.4v1.7M21.4 6.6h1.7M20.3 2.7l-1.2 1.2M20.6 10.5l1.2 1.2"/></g>' +
      cloudUp(3.4, 0.8)),
    cloudy: icon(
      '<g fill="#b9cde2" opacity="0.9">' +
      '<circle cx="7.4" cy="9.8" r="2.4"/><circle cx="10.4" cy="8.5" r="3"/><circle cx="12.9" cy="9.9" r="2.3"/></g>' +
      '<g transform="translate(1.6 2.6) scale(0.86)">' + CLOUD + '</g>'),
    rain: icon(
      cloudUp(-2.8) +
      '<g stroke="var(--shw-drop, #2f86cf)" stroke-width="1.9" stroke-linecap="round">' +
      '<path d="M9 18.2l-.9 2.6M12.8 18.4l-.9 2.6M16.4 18.2l-.9 2.6"/></g>'),
    drizzle: icon(
      cloudUp(-2.8) +
      '<g fill="var(--shw-drop, #2f86cf)"><circle cx="9.2" cy="19.2" r="1.1"/><circle cx="12.2" cy="20.6" r="1.1"/>' +
      '<circle cx="15.2" cy="19.2" r="1.1"/><circle cx="17.6" cy="20.4" r="1"/></g>'),
    snow: icon(
      cloudUp(-2.8) +
      '<g fill="#ffffff" stroke="var(--shw-cloud-line, #8fa6bd)" stroke-width="1">' +
      '<circle cx="9.4" cy="19.2" r="1.3"/><circle cx="13" cy="20.5" r="1.3"/><circle cx="16.6" cy="19.2" r="1.3"/></g>'),
    storm: icon(
      cloudUp(-3) +
      '<path d="M13.3 16.4l-2.7 3.8h2.5l-1.3 3.5 4.3-4.3h-2.5l1.4-3z" fill="var(--shw-bolt, #f0a020)"/>'),
    fog: icon(
      cloudUp(-2.8) +
      '<g stroke="var(--shw-cloud-line, #8fa6bd)" stroke-width="1.7" stroke-linecap="round">' +
      '<path d="M5.4 19.1h13.2M8.4 21.8h7.2"/></g>'),
    moon: icon(
      '<path d="M15.4 3.4a8.3 8.3 0 1 0 5.2 12.4 7.2 7.2 0 0 1-5.2-12.4z" fill="url(#shwMoon)" stroke="var(--shw-moon-line, #9db8d4)" stroke-width="0.8"/>'),
    petrol: icon(
      '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M5.5 20.5V6.8a2 2 0 0 1 2-2h4.8a2 2 0 0 1 2 2v13.7"/>' +
      '<path d="M3.8 20.5h11.8"/>' +
      '<path d="M14.3 10.5h1.5a1.7 1.7 0 0 1 1.7 1.7v4.9a1.6 1.6 0 0 0 3.2 0V11l-1.6-1.6"/></g>' +
      '<rect x="7.4" y="7.8" width="4.8" height="3.6" rx="0.9" fill="currentColor"/>'),
    lpg: icon(
      '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M8 9.3a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v8.2a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3z"/>' +
      '<path d="M11.2 6.3V4.6M12.8 6.3V4.6M10.4 4.6h3.2"/></g>' +
      '<path d="M12 11.1c1.1 1.2 1.7 2 1.7 2.9a1.7 1.7 0 1 1-3.4 0c0-.9.6-1.7 1.7-2.9z" fill="currentColor"/>'),
    upSm: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9.8V2.4M2.9 5.5 6 2.4l3.1 3.1"/></svg>',
    downSm: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 2.2v7.4M2.9 6.5 6 9.6l3.1-3.1"/></svg>',
    gps: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 21s6.2-5.4 6.2-10.3a6.2 6.2 0 1 0-12.4 0C5.8 15.6 12 21 12 21z"/><circle cx="12" cy="10.4" r="2.2"/></svg>'
  };

  /* shortcut: snapshot values (goodreturns.in, 2026-12-18) shown until the live feeds land; keep in step with the source. */
  var CITIES = {
    Bhubaneswar: { lat: 20.2961, lon: 85.8245, cond: 'Partly cloudy', temp: 21, hi: 27, lo: 14, petrol: '108.97', diesel: '100.68', cng: '95.00', lpg: '968' },
    Delhi: { lat: 28.6139, lon: 77.2090, cond: 'Hazy sun', temp: 13, hi: 19, lo: 9, petrol: '102.12', diesel: '95.20', cng: '86.98', lpg: '942' },
    Mumbai: { lat: 19.0760, lon: 72.8777, cond: 'Breezy clear', temp: 26, hi: 32, lo: 19, petrol: '111.21', diesel: '97.83', cng: '91.50', lpg: '941.50' },
    Kolkata: { lat: 22.5726, lon: 88.3639, cond: 'Mild mist', temp: 17, hi: 23, lo: 13, petrol: '113.51', diesel: '99.82', cng: '103.00', lpg: '968' }
  };

  /* Placeholder week so the card keeps its height until Open-Meteo answers. */
  var DAYS = [
    { label: 'Mon', icon: I.partly, max: 27, rain: 0, cond: 'Partly cloudy' },
    { label: 'Tue', icon: I.rain, max: 27, rain: 45, cond: 'Rain' },
    { label: 'Wed', icon: I.sun, max: 28, rain: 0, cond: 'Clear sky' },
    { label: 'Thu', icon: I.partly, max: 28, rain: 0, cond: 'Partly cloudy' },
    { label: 'Fri', icon: I.partly, max: 27, rain: 0, cond: 'Partly cloudy' },
    { label: 'Sat', icon: I.rain, max: 26, rain: 30, cond: 'Rain' }
  ];
  var WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  var DEG = '\u00B0';
  var RUPEE = '\u20B9';
  var state = { city: 'Bhubaneswar', source: '', loading: false, prices: null, wx: {} };
  var row = null;
  var status = null;

  /* The arrow carries the sign, so the figure never reads "+" twice; flat stays quiet. */
  function deltaMarkup(n) {
    if (n > 0) return I.upSm + '<span>' + RUPEE + Math.abs(n).toFixed(2) + '</span><span class="shw-delta-note">vs yesterday</span>';
    if (n < 0) return I.downSm + '<span>' + RUPEE + Math.abs(n).toFixed(2) + '</span><span class="shw-delta-note">vs yesterday</span>';
    return '<span class="shw-delta-note">No change</span>';
  }

  function priceRow(label, unit, valueKey, deltaKey) {
    return '<div class="shw-price-row"><div class="shw-price-left">' +
      '<span class="shw-lbl">' + label + '</span><span class="shw-unit">' + unit + '</span>' +
      '</div><div class="shw-price-right">' +
      '<div class="shw-val"><small>' + RUPEE + '</small><span data-shw="' + valueKey + '"></span></div>' +
      '<span class="shw-delta flat" data-shw="' + deltaKey + '"></span>' +
      '</div></div>';
  }

  function squareCard(iconSvg, badgeClass, aria, title, row1, row2) {
    return '<section class="shw-card shw-sq" aria-label="' + aria + '">' +
      '<div class="shw-sq-top"><span class="shw-badge ' + badgeClass + '" aria-hidden="true">' + iconSvg + '</span>' +
      '<div class="shw-sq-head"><span class="shw-sq-title">' + title + '</span>' +
      '<span class="shw-sq-city" data-shw="cityLabel"></span></div></div>' +
      '<div class="shw-rule" aria-hidden="true"></div>' +
      '<div class="shw-prices">' + row1 + '<div class="shw-row-rule" aria-hidden="true"></div>' + row2 + '</div>' +
      '</section>';
  }

  function dayMarkup(d) {
    var pct = d.rain > 0 ? Math.min(100, Math.round(d.rain)) : 0;
    var wet = pct >= 10 ? ' is-wet' : '';
    var label = d.label + ', ' + (d.cond || '') + ', high ' + Math.round(d.max) + DEG +
      ', ' + (pct > 0 ? pct + '% chance of rain' : 'no rain expected');
    return '<div class="shw-day' + wet + '" role="listitem" aria-label="' + label + '">' + fill(pct) +
      '<span class="shw-dn">' + d.label + '</span>' +
      '<span class="shw-di" aria-hidden="true">' + d.icon + '</span>' +
      '<span class="shw-dt">' + Math.round(d.max) + DEG + '</span>' +
      '<span class="shw-dp">' + (pct > 0 ? pct + '%' : '') + '</span></div>';
  }

  function daysMarkup() {
    return DAYS.map(dayMarkup).join('');
  }

  /* The water line under each day is that day's chance of rain. */
  function fill(pct) {
    return pct > 0 ? '<div class="shw-fill" style="height:' + Math.min(96, Math.round(pct)) + '%"></div>' : '';
  }

  function markup() {
    return '<section class="shw-card shw-wx" aria-label="Weather">' +
      '<div class="shw-top">' +
      '<span class="shw-sky" aria-hidden="true"><span class="shw-mi" data-shw="wxIcon">' + I.partly + '</span></span>' +
      '<div class="shw-info">' +
      '<div class="shw-city"><span data-shw="city"></span></div>' +
      '<div class="shw-cond" data-shw="cond"></div>' +
      '<div class="shw-range">' +
      '<span class="shw-rng"><i class="shw-rng-k">H</i><span data-shw="hi"></span></span>' +
      '<span class="shw-rng"><i class="shw-rng-k">L</i><span data-shw="lo"></span></span>' +
      '</div>' +
      '</div>' +
      '<div class="shw-big"><span data-shw="temp"></span><small>' + DEG + '</small></div>' +
      '</div>' +
      '<div class="shw-rule" aria-hidden="true"></div>' +
      '<div class="shw-days" role="list" aria-label="Six-day forecast">' + daysMarkup() + '</div>' +
      '<button class="shw-gps" type="button" aria-label="Use my location for these widgets" aria-pressed="false" title="Use my location">' + I.gps + '</button>' +
      '</section>' +
      squareCard(I.petrol, 'shw-badge-fuel', 'Petrol and diesel prices', 'Petrol &amp; diesel',
        priceRow('Petrol', 'per litre', 'fuelVal', 'fuelDelta'),
        priceRow('Diesel', 'per litre', 'fuelVal2', 'dieselDelta')) +
      squareCard(I.lpg, 'shw-badge-gas', 'CNG and LPG prices', 'CNG &amp; LPG',
        priceRow('CNG', 'per kg', 'gasVal', 'gasDelta'),
        priceRow('LPG', 'per 14.2 kg cylinder', 'gasVal2', 'lpgDelta'));
  }

  function set(key, text) {
    var el = row && row.querySelector('[data-shw="' + key + '"]');
    if (el) el.textContent = text;
  }

  function setHtml(key, html) {
    var el = row && row.querySelector('[data-shw="' + key + '"]');
    if (el) el.innerHTML = html;
  }

  /* Delta line + arrow, one per price row: real day-over-day change only (no schematic series). */
  function setPrice(valueKey, deltaKey, value, delta) {
    set(valueKey, value);
    var n = typeof delta === 'number' ? delta : 0;
    var cls = n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
    var chip = row && row.querySelector('[data-shw="' + deltaKey + '"]');
    if (chip) {
      chip.className = 'shw-delta ' + cls;
      chip.innerHTML = deltaMarkup(n);
    }
  }

  /* One figure format across the ledger: two decimals, tabular. */
  function money(value) {
    var n = parseFloat(value);
    if (isNaN(n)) return '--';
    return n.toFixed(2);
  }

  function live(city) {
    return (state.prices && state.prices[city]) || null;
  }

  function paint() {
    if (!row) return;
    var base = CITIES[state.city] || CITIES.Bhubaneswar;
    var fx = live(state.city);
    var wx = state.wx[state.city] || base;

    set('city', state.city);
    set('cond', wx.cond);
    set('temp', String(Math.round(wx.temp)));
    set('hi', Math.round(wx.hi) + DEG);
    set('lo', Math.round(wx.lo) + DEG);
    if (wx.days) paintDays(wx.days);

    var labels = row.querySelectorAll('[data-shw="cityLabel"]');
    for (var i = 0; i < labels.length; i++) labels[i].textContent = state.city;

    var d = (fx && fx.delta) || {};
    setPrice('fuelVal', 'fuelDelta', money(fx ? fx.petrol : base.petrol), d.petrol);
    setPrice('fuelVal2', 'dieselDelta', money(fx ? fx.diesel : base.diesel), d.diesel);
    setPrice('gasVal', 'gasDelta', money(fx ? fx.cng : base.cng), d.cng);
    setPrice('gasVal2', 'lpgDelta', money(fx ? fx.lpg : base.lpg), d.lpg);

    var gpsBtn = row.querySelector('.shw-gps');
    if (gpsBtn) {
      gpsBtn.classList.toggle('is-active', !!state.source);
      gpsBtn.classList.toggle('is-loading', state.loading);
      gpsBtn.setAttribute('aria-pressed', state.source ? 'true' : 'false');
      gpsBtn.setAttribute('aria-busy', state.loading ? 'true' : 'false');
    }
  }

  function paintDays(days) {
    var host = row.querySelector('.shw-days');
    if (!host) return;
    host.innerHTML = days.map(dayMarkup).join('');
  }

  function announce(text) {
    if (status) status.textContent = text;
  }

  /* WMO weather codes -> icon + label. hour (0-23, site timezone) swaps sun for moon at night. */
  function wxInfo(code, hour) {
    var night = typeof hour === 'number' && (hour < 6 || hour >= 19);
    if (code === 0) return night ? ['Clear night', I.moon] : ['Clear sky', I.sun];
    if (code === 1) return night ? ['Mainly clear', I.moon] : ['Mainly clear', I.partly];
    if (code === 2) return ['Partly cloudy', I.partly];
    if (code === 3) return ['Overcast', I.cloudy];
    if (code === 45 || code === 48) return ['Fog', I.fog];
    if (code >= 51 && code <= 57) return ['Drizzle', I.drizzle];
    if (code >= 61 && code <= 67) return ['Rain', I.rain];
    if (code >= 71 && code <= 77) return ['Snow', I.snow];
    if (code === 85 || code === 86) return ['Snow showers', I.snow];
    if (code >= 80 && code <= 82) return ['Showers', I.rain];
    if (code >= 95) return ['Thunderstorm', I.storm];
    return ['Light rain', I.rain];
  }
  window.__shwWx = wxInfo; /* test hook: page-side mapping assertions */

  function loadWeather() {
    var c = CITIES[state.city] || CITIES.Bhubaneswar;
    var url = WX_URL.replace('%LAT%', c.lat).replace('%LON%', c.lon);
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.current || !d.daily) return;
      var info = wxInfo(d.current.weather_code, +String(d.current.time).slice(11, 13));
      state.wx[state.city] = {
        cond: info[0],
        temp: d.current.temperature_2m,
        hi: d.daily.temperature_2m_max[0],
        lo: d.daily.temperature_2m_min[0],
        days: d.daily.time.map(function (iso, i) {
          var dayInfo = wxInfo(d.daily.weather_code[i]);
          return {
            label: WEEK[new Date(iso + 'T12:00:00').getDay()],
            icon: dayInfo[1],
            cond: dayInfo[0],
            max: d.daily.temperature_2m_max[i],
            rain: d.daily.precipitation_probability_max ? (d.daily.precipitation_probability_max[i] || 0) : 0
          };
        })
      };
      setHtml('wxIcon', info[1]);
      paint();
    }).catch(function () { /* keep the snapshot */ });
  }

  function loadPrices() {
    /* ?cb= is deliberate: LiteSpeed caches cookieless GETs for days and ignores
       the endpoint's max-age=300; the refresh itself is TTL-locked server-side, so this stays cheap. */
    fetch(PRICES_URL + "?cb=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.data) return;
      state.prices = d.data;
      paint();
    }).catch(function () { /* keep the snapshot */ });
  }

  function nearestCity(lat, lon) {
    var best = 'Bhubaneswar';
    var bestDist = Infinity;
    Object.keys(CITIES).forEach(function (key) {
      var c = CITIES[key];
      var dist = Math.hypot(c.lat - lat, c.lon - lon);
      if (dist < bestDist) { bestDist = dist; best = key; }
    });
    return best;
  }

  function located(lat, lon, via) {
    state.city = nearestCity(lat, lon);
    state.loading = false;
    state.source = via;
    paint();
    loadWeather();
    announce(via === 'gps'
      ? 'Showing weather and prices for ' + state.city + '.'
      : 'Showing weather and prices for ' + state.city + ', the nearest covered city to your network location.');
  }

  function failed() {
    state.loading = false;
    paint();
    announce('Could not find your location. Showing ' + state.city + '.');
  }

  /* IP lookup works where the browser blocks GPS (for example a locked-down site policy). */
  function locateByNetwork() {
    fetch('https://ipwho.is/').then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.success !== false && typeof d.latitude === 'number' && typeof d.longitude === 'number') {
        located(d.latitude, d.longitude, 'ip');
      } else {
        failed();
      }
    }).catch(failed);
  }

  function onGps() {
    if (state.loading) return;
    state.loading = true;
    paint();
    if (!navigator.geolocation) { locateByNetwork(); return; }
    navigator.geolocation.getCurrentPosition(
      function (pos) { located(pos.coords.latitude, pos.coords.longitude, 'gps'); },
      locateByNetwork,
      { timeout: 8000, maximumAge: 600000 }
    );
  }

  /* Mobile swipe: dots + gentle auto-advance. */
  function carousel() {
    var cards = row.querySelectorAll('.shw-card');
    if (!cards.length) return;
    var wrap = document.createElement('div');
    wrap.className = 'shw-dots';
    wrap.setAttribute('role', 'tablist');
    wrap.setAttribute('aria-label', 'Widget slides');
    var names = ['Weather widget', 'Petrol and diesel widget', 'CNG and LPG widget'];
    for (var i = 0; i < names.length; i++) {
      wrap.insertAdjacentHTML('beforeend',
        '<button type="button" class="shw-dot' + (i === 0 ? ' active' : '') + '" role="tab" aria-label="' + names[i] + '" data-slide="' + i + '"></button>');
    }
    row.insertAdjacentElement('afterend', wrap);
    var dots = wrap.querySelectorAll('.shw-dot');
    var mobile = window.matchMedia('(max-width: 959px)');
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var active = 0, timer = 0, resumeTimer = 0;

    function update(index) {
      active = index;
      for (var j = 0; j < dots.length; j++) dots[j].classList.toggle('active', j === index);
    }
    function goTo(index) {
      var safe = (index + cards.length) % cards.length;
      row.scrollTo({ left: cards[safe].offsetLeft - row.offsetLeft, behavior: reduced ? 'auto' : 'smooth' });
      update(safe);
    }
    function stop() { if (timer) { clearInterval(timer); timer = 0; } }
    function start() {
      stop();
      if (reduced || !mobile.matches || document.hidden) return;
      timer = setInterval(function () { goTo(active + 1); }, 4500);
    }
    function pause() {
      stop();
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = setTimeout(start, 7000);
    }
    row.addEventListener('scroll', function () {
      if (!mobile.matches) return;
      var w = cards[0].getBoundingClientRect().width + 12;
      update(Math.max(0, Math.min(cards.length - 1, Math.round(row.scrollLeft / w))));
    }, { passive: true });
    ['touchstart', 'pointerdown', 'mouseenter', 'focusin'].forEach(function (evt) {
      row.addEventListener(evt, pause, { passive: true });
    });
    for (var k = 0; k < dots.length; k++) {
      (function (dot) {
        dot.addEventListener('click', function () { goTo(parseInt(dot.getAttribute('data-slide'), 10)); pause(); });
      })(dots[k]);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    if (mobile.addEventListener) mobile.addEventListener('change', function () { row.scrollLeft = 0; update(0); start(); });
    start();
  }

  function boot() {
    var top = document.querySelector('.sh-masthead .unified-plate > .v2-top');
    if (!top || document.querySelector('.shw-row')) return;

    if (!document.getElementById('shwDefs')) {
      var holder = document.createElement('div');
      holder.id = 'shwDefs';
      holder.setAttribute('aria-hidden', 'true');
      holder.innerHTML = DEFS;
      document.body.appendChild(holder);
    }

    row = document.createElement('div');
    row.className = 'shw-row';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Weather and fuel prices');
    row.innerHTML = markup() + '<span class="shw-sr" role="status" aria-live="polite"></span>';

    top.classList.add('shw-after');
    top.insertAdjacentElement('afterend', row);

    status = row.querySelector('.shw-sr');
    var gpsBtn = row.querySelector('.shw-gps');
    if (gpsBtn) gpsBtn.addEventListener('click', onGps);
    paint();
    loadPrices();
    loadWeather();
    carousel();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
