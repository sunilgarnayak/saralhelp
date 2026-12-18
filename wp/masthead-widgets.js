/* SaralHelp - masthead city widgets.
   Injects one row (weather, petrol & diesel, LPG & CNG) inside .sh-masthead .unified-plate,
   directly below .v2-top. Safe to load site-wide: it renders nothing without a masthead.
   Design ported from the approved "Responsive Widgets Showcase (2)" mockup: solid cards,
   sparkline + delta pill per price row, 1.45fr weather column, mobile swipe with dots.
   Live data: Open-Meteo (weather), /wp-json/shw/v1/prices (fuel, refreshed by the
   masthead-prices mu-plugin). Built-in values are the last known snapshot used until they arrive. */
(function () {
  'use strict';
  if (window.__shwWidgets) return;
  window.__shwWidgets = true;

  var PRICES_URL = '/wp-json/shw/v1/prices';
  var WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=%LAT%&longitude=%LON%' +
    '&current=temperature_2m,weather_code' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&forecast_days=6&timezone=Asia%2FKolkata';

  /* Grain filter + the palette the approved icons are drawn with. */
  var DEFS =
    '<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute">' +
    '<defs>' +
    '<filter id="shwGr" x="-5%" y="-5%" width="110%" height="110%">' +
    '<feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="4" result="n"/>' +
    '<feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -1.6 1.25" result="s"/>' +
    '<feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/>' +
    '<feBlend in="SourceGraphic" in2="s2" mode="multiply"/>' +
    '</filter>' +
    '<linearGradient id="shwCl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9b9bb"/><stop offset="1" stop-color="#8a8a8d"/></linearGradient>' +
    '<radialGradient id="shwSn" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ff9a8f"/><stop offset="1" stop-color="#ff6f78"/></radialGradient>' +
    '<radialGradient id="shwSp" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffb0b8"/><stop offset="1" stop-color="#ff7e8c"/></radialGradient>' +
    '<linearGradient id="shwPump" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9a9e"/><stop offset="1" stop-color="#ff5e78"/></linearGradient>' +
    '<linearGradient id="shwHose" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6cc4f2"/><stop offset="1" stop-color="#2d8fd0"/></linearGradient>' +
    '<linearGradient id="shwCyl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe0c4"/><stop offset="1" stop-color="#2fae92"/></linearGradient>' +
    '<radialGradient id="shwFlm" cx=".5" cy=".7" r=".7"><stop offset="0" stop-color="#ffd28a"/><stop offset="1" stop-color="#ff8a3d"/></radialGradient>' +
    '</defs></svg>';

  function svg(inner) {
    return '<svg viewBox="0 0 120 110" width="100%" height="100%" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  var CLOUD = '<path filter="url(#shwGr)" fill="url(#shwCl)" d="M26 78c-11 0-19-8-19-18 0-9 7-17 16-18 3-11 13-19 25-19 13 0 23 8 26 20 9 1 16 8 16 17 0 10-8 18-19 18z"/>';
  var DROPS = '<path d="M38 92l-3 9M58 92l-3 9M78 92l-3 9" stroke="#2d9cdb" stroke-width="5" stroke-linecap="round"/>';

  var I = {
    partly: svg('<circle filter="url(#shwGr)" fill="url(#shwSp)" cx="76" cy="38" r="26"/>' + CLOUD),
    rain: svg('<g transform="translate(0,-8)">' + CLOUD + '</g>' + DROPS),
    sun: svg('<circle filter="url(#shwGr)" fill="url(#shwSn)" cx="60" cy="60" r="38"/>'),
    petrol: svg(
      '<g filter="url(#shwGr)">' +
      '<rect x="24" y="16" width="52" height="76" rx="12" fill="url(#shwPump)"/>' +
      '<rect x="34" y="28" width="32" height="22" rx="5" fill="#fff" opacity=".88"/>' +
      '<rect x="18" y="88" width="64" height="10" rx="5" fill="#8a8a8d"/>' +
      '<path d="M76 34h8a10 10 0 0 1 10 10v30a8 8 0 0 1-16 0V54" fill="none" stroke="url(#shwHose)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="50" cy="68" r="7" fill="#fff" opacity=".45"/>' +
      '</g>'
    ),
    lpg: svg(
      '<g filter="url(#shwGr)">' +
      '<path d="M44 26h32v10H44z" fill="#8a8a8d"/>' +
      '<rect x="40" y="16" width="40" height="8" rx="4" fill="#8a8a8d"/>' +
      '<rect x="28" y="34" width="64" height="60" rx="22" fill="url(#shwCyl)"/>' +
      '<rect x="28" y="54" width="64" height="8" fill="#fff" opacity=".28"/>' +
      '<path d="M60 48c7 8 11 13 11 19a11 11 0 1 1-22 0c0-6 4-11 11-19z" fill="url(#shwFlm)"/>' +
      '</g>'
    ),
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="#ff8a63" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 15l7-7 7 7"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="#2d9cdb" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 9l7 7 7-7"/></svg>',
    cloudy: svg(CLOUD),
    fog: svg('<g transform="translate(0,-10)">' + CLOUD + '</g>' +
      '<path d="M30 88h60M38 100h44" stroke="#b9b9bb" stroke-width="6" stroke-linecap="round"/>'),
    snow: svg('<g transform="translate(0,-8)">' + CLOUD + '</g>' +
      '<path d="M40 86v12M34 92h12M60 90v12M54 96h12M80 86v12M74 92h12" stroke="#bcdcf5" stroke-width="4.5" stroke-linecap="round"/>'),
    storm: svg('<g transform="translate(0,-10)">' + CLOUD + '</g>' +
      '<path d="M66 68 50 92h8l-6 18 22-26h-10l6-16z" fill="#ffd24a" stroke="#f5a623" stroke-width="2" stroke-linejoin="round"/>'),
    moon: svg('<path filter="url(#shwGr)" fill="#cdd7e6" d="M76 14a42 42 0 1 0 30 70 34 34 0 1 1-30-70z"/>'),
    gps: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg>'
  };

  /* shortcut: the feed exposes only the daily change, so the sparkline is a schematic of
     that direction (rising/falling/flat), not a price history. Upgrade if history lands. */
  var SPARK = {
    up: ['M3 17 L14 15 L25 16 L36 12 L47 13 L58 9 L69 6', 6],
    flat: ['M3 12 L14 12 L25 12 L36 12 L47 12 L58 12 L69 12', 12],
    down: ['M3 7 L14 8 L25 10 L36 10 L47 13 L58 15 L69 18', 18]
  };
  function spark(cls, color) {
    var p = SPARK[cls] || SPARK.flat;
    return '<svg viewBox="0 0 72 24" aria-hidden="true" focusable="false">' +
      '<path d="' + p[0] + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="69" cy="' + p[1] + '" r="2.8" fill="' + color + '"/></svg>';
  }

  /* shortcut: snapshot values (goodreturns.in, 2026-12-18) shown until the live feeds land; keep in step with the source. */
  var CITIES = {
    Bhubaneswar: { lat: 20.2961, lon: 85.8245, cond: 'Partly cloudy', temp: 21, hi: 27, lo: 14, petrol: '108.97', diesel: '100.68', cng: '95.00', lpg: '968' },
    Delhi: { lat: 28.6139, lon: 77.2090, cond: 'Hazy sun', temp: 13, hi: 19, lo: 9, petrol: '102.12', diesel: '95.20', cng: '86.98', lpg: '942' },
    Mumbai: { lat: 19.0760, lon: 72.8777, cond: 'Breezy clear', temp: 26, hi: 32, lo: 19, petrol: '111.21', diesel: '97.83', cng: '91.50', lpg: '941.50' },
    Kolkata: { lat: 22.5726, lon: 88.3639, cond: 'Mild mist', temp: 17, hi: 23, lo: 13, petrol: '113.51', diesel: '99.82', cng: '103.00', lpg: '968' }
  };

  /* Placeholder week so the card keeps its height until Open-Meteo answers. */
  var DAYS = [
    ['Mon', I.partly, '27', 0], ['Tue', I.rain, '27', 45], ['Wed', I.sun, '27', 0],
    ['Thu', I.partly, '27', 0], ['Fri', I.partly, '27', 0], ['Sat', I.rain, '27', 30]
  ];
  var WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  var DEG = '\u00B0';
  var RUPEE = '\u20B9';
  var UP_TRI = ' \u25B2';
  var DOWN_TRI = ' \u25BC';
  var FLAT_DASH = ' \u2014';
  var state = { city: 'Bhubaneswar', source: '', loading: false, prices: null, wx: {} };
  var row = null;
  var status = null;

  function priceRow(valueKey, label, deltaKey, sparkKey, secondary) {
    return '<div class="shw-price-row"><div class="shw-price-left">' +
      '<div class="shw-val' + (secondary ? ' secondary' : '') + '"><small>' + RUPEE + '</small><span data-shw="' + valueKey + '"></span></div>' +
      '<div class="shw-lbl">' + label + '</div>' +
      '</div><div class="shw-price-right">' +
      '<span class="shw-spark" data-shw="' + sparkKey + '"></span>' +
      '<span class="shw-delta" data-shw="' + deltaKey + '">0.00' + FLAT_DASH + '</span>' +
      '</div></div>';
  }

  function squareCard(icon, aria, row1, row2) {
    return '<section class="shw-card shw-sq" aria-label="' + aria + '">' +
      '<div class="shw-sq-top"><span class="shw-mi">' + icon + '</span><span class="shw-sq-city" data-shw="cityLabel"></span></div>' +
      '<div class="shw-sq-dash"></div>' +
      '<div class="shw-prices">' + row1 + '<div class="shw-row-rule"></div>' + row2 + '</div>' +
      '</section>';
  }

  function daysMarkup() {
    return DAYS.map(function (d) {
      return '<div class="shw-day">' + fill(d[3]) +
        '<div class="shw-dn">' + d[0] + '</div>' +
        '<div class="shw-di">' + d[1] + '</div>' +
        '<div class="shw-dt">' + d[2] + DEG + '</div></div>';
    }).join('');
  }

  /* The bar under each day is that day's chance of rain. */
  function fill(pct) {
    return pct > 0 ? '<div class="shw-fill" style="height:' + Math.min(96, Math.round(pct)) + '%"></div>' : '';
  }

  function markup() {
    return '<section class="shw-card shw-wx" aria-label="Weather">' +
      '<div class="shw-top">' +
      '<span class="shw-mi" data-shw="wxIcon">' + I.partly + '</span>' +
      '<div class="shw-info">' +
      '<div class="shw-city"><span data-shw="city"></span>' +
      '<button class="shw-gps" type="button" aria-label="Use my location for these widgets" aria-pressed="false" title="Use my location">' + I.gps + '</button></div>' +
      '<div class="shw-cond" data-shw="cond"></div>' +
      '</div>' +
      '<div class="shw-temp">' +
      '<div class="shw-big"><span data-shw="temp"></span><small>' + DEG + '</small></div>' +
      '<div class="shw-hl"><div><span data-shw="hi"></span>' + I.up + '</div><div><span data-shw="lo"></span>' + I.down + '</div></div>' +
      '</div>' +
      '</div>' +
      '<div class="shw-days">' + daysMarkup() + '</div>' +
      '</section>' +
      squareCard(I.petrol, 'Petrol and diesel prices',
        priceRow('fuelVal', 'Petrol price', 'fuelDelta', 'fuelSpark', false),
        priceRow('fuelVal2', 'Diesel price', 'dieselDelta', 'dieselSpark', true)) +
      squareCard(I.lpg, 'CNG and LPG prices',
        priceRow('gasVal', 'CNG price', 'gasDelta', 'gasSpark', false),
        priceRow('gasVal2', 'LPG price', 'lpgDelta', 'lpgSpark', true));
  }

  function set(key, text) {
    var el = row && row.querySelector('[data-shw="' + key + '"]');
    if (el) el.textContent = text;
  }

  function setHtml(key, html) {
    var el = row && row.querySelector('[data-shw="' + key + '"]');
    if (el) el.innerHTML = html;
  }

  /* Delta pill + matching trend line, one per price row (showcase style: always visible). */
  function setPrice(valueKey, deltaKey, sparkKey, value, delta, color) {
    set(valueKey, value);
    var n = typeof delta === 'number' ? delta : 0;
    var cls = n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
    var chip = row && row.querySelector('[data-shw="' + deltaKey + '"]');
    if (chip) {
      chip.className = 'shw-delta ' + cls;
      chip.textContent = (n > 0 ? '+' + n.toFixed(2) : n < 0 ? n.toFixed(2) : '0.00') +
        (n > 0 ? UP_TRI : n < 0 ? DOWN_TRI : FLAT_DASH);
    }
    setHtml(sparkKey, spark(cls, color));
  }

  function money(value, whole) {
    var n = parseFloat(value);
    if (isNaN(n)) return '--';
    var s = n.toFixed(2);
    return whole ? s.replace(/\.00$/, '') : s;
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
    setPrice('fuelVal', 'fuelDelta', 'fuelSpark', money(fx ? fx.petrol : base.petrol), d.petrol, '#ff7e8c');
    setPrice('fuelVal2', 'dieselDelta', 'dieselSpark', money(fx ? fx.diesel : base.diesel), d.diesel, '#479ef5');
    setPrice('gasVal', 'gasDelta', 'gasSpark', money(fx ? fx.cng : base.cng), d.cng, '#3fc1a5');
    setPrice('gasVal2', 'lpgDelta', 'lpgSpark', money(fx ? fx.lpg : base.lpg, true), d.lpg, '#ff8a3d');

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
    host.innerHTML = days.map(function (d) {
      return '<div class="shw-day">' + fill(d.rain) +
        '<div class="shw-dn">' + d.label + '</div>' +
        '<div class="shw-di">' + d.icon + '</div>' +
        '<div class="shw-dt">' + Math.round(d.max) + DEG + '</div></div>';
    }).join('');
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
    if (code >= 51 && code <= 57) return ['Drizzle', I.rain];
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
          return {
            label: WEEK[new Date(iso + 'T12:00:00').getDay()],
            icon: wxInfo(d.daily.weather_code[i])[1],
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
    /* ?cb= is deliberate: LiteSpeed caches cookieless GETs for days and ignores the
       endpoint's max-age=300; the refresh itself is TTL-locked server-side, so this stays cheap. */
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

  /* Mobile swipe: dots + gentle auto-advance (showcase behaviour). */
  function carousel() {
    var cards = row.querySelectorAll('.shw-card');
    if (!cards.length) return;
    var wrap = document.createElement('div');
    wrap.className = 'shw-dots';
    wrap.setAttribute('role', 'tablist');
    wrap.setAttribute('aria-label', 'Widget slides');
    var names = ['Weather widget', 'Petrol and Diesel widget', 'LPG and CNG widget'];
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
