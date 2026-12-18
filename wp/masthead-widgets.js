/* SaralHelp - masthead city widgets.
   Injects one row (weather, petrol & diesel, LPG & CNG) inside .sh-masthead .unified-plate,
   directly below .v2-top. Safe to load site-wide: it renders nothing without a masthead.
   Colours/radii live in masthead-widgets.css; this file only builds and updates the DOM. */
(function () {
  'use strict';
  if (window.__shwWidgets) return;
  window.__shwWidgets = true;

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
    gps: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg>'
  };

  /* shortcut: approved static snapshot per city; swap for a live feed when one is available. */
  var CITIES = {
    Bhubaneswar: { lat: 20.2961, lon: 85.8245, cond: 'Partly cloudy', temp: '31', hi: '31', lo: '27', petrol: '101.06', diesel: '92.64', fuelDelta: '0.12', fuelDir: 'up', cng: '86.50', lpg: '853', gasDelta: '0.50', gasDir: 'down' },
    Delhi: { lat: 28.6139, lon: 77.2090, cond: 'Hazy sun', temp: '24', hi: '26', lo: '14', petrol: '94.72', diesel: '87.62', fuelDelta: '0.00', fuelDir: 'up', cng: '75.09', lpg: '803', gasDelta: '0.00', gasDir: 'down' },
    Mumbai: { lat: 19.0760, lon: 72.8777, cond: 'Breezy clear', temp: '32', hi: '33', lo: '24', petrol: '103.44', diesel: '89.97', fuelDelta: '0.05', fuelDir: 'up', cng: '77.00', lpg: '802', gasDelta: '0.25', gasDir: 'down' },
    Kolkata: { lat: 22.5726, lon: 88.3639, cond: 'Mild mist', temp: '27', hi: '29', lo: '18', petrol: '104.95', diesel: '91.76', fuelDelta: '0.08', fuelDir: 'up', cng: '82.00', lpg: '829', gasDelta: '0.10', gasDir: 'down' }
  };

  var DAYS = [
    ['Mon', I.partly, '27'],
    ['Tue', I.rain, '27', 45],
    ['Wed', I.sun, '27'],
    ['Thu', I.partly, '27'],
    ['Fri', I.partly, '27'],
    ['Sat', I.rain, '27', 30]
  ];

  var DEG = '\u00B0';
  var RUPEE = '\u20B9';
  var state = { city: 'Bhubaneswar', gps: false, loading: false };
  var row = null;
  var status = null;

  function priceBlock(valueKey, labelKey, deltaKey, secondary) {
    return '<div class="shw-price-block">' +
      '<div class="shw-price-left">' +
      '<div class="shw-val' + (secondary ? ' is-secondary' : '') + '"><small>' + RUPEE + '</small><span data-shw="' + valueKey + '"></span></div>' +
      '<div class="shw-lbl" data-shw="' + labelKey + '"></div>' +
      '</div>' +
      (deltaKey ? '<span class="shw-delta"><span data-shw="' + deltaKey + '"></span><span data-shw="' + deltaKey + 'Icon"></span></span>' : '') +
      '</div>';
  }

  function squareCard(icon, aria, valueKey, labelKey, deltaKey, value2Key, label2Key) {
    return '<section class="shw-card shw-sq" aria-label="' + aria + '">' +
      '<div class="shw-sq-top"><span class="shw-mi">' + icon + '</span><span class="shw-sq-city" data-shw="cityLabel"></span></div>' +
      '<div class="shw-rule"></div>' +
      '<div class="shw-prices">' + priceBlock(valueKey, labelKey, deltaKey, false) + priceBlock(value2Key, label2Key, null, true) + '</div>' +
      '</section>';
  }

  function daysMarkup() {
    return DAYS.map(function (d) {
      var fill = d[3] ? '<div class="shw-fill" style="height:' + d[3] + '%"></div>' : '';
      return '<div class="shw-day">' + fill +
        '<div class="shw-dn">' + d[0] + '</div>' +
        '<div class="shw-di">' + d[1] + '</div>' +
        '<div class="shw-dt">' + d[2] + DEG + '</div></div>';
    }).join('');
  }

  function markup() {
    return '<section class="shw-card shw-wx" aria-label="Weather">' +
      '<div class="shw-top">' +
      '<span class="shw-mi">' + I.partly + '</span>' +
      '<div class="shw-info">' +
      '<div class="shw-city"><span data-shw="city"></span>' +
      '<button class="shw-gps" type="button" aria-label="Use my location for these widgets" title="Use my location">' + I.gps + '</button></div>' +
      '<div class="shw-cond" data-shw="cond"></div>' +
      '</div>' +
      '<div class="shw-temp">' +
      '<div class="shw-big"><span data-shw="temp"></span><small>' + DEG + '</small></div>' +
      '<div class="shw-hl"><div><span data-shw="hi"></span>' + I.up + '</div><div><span data-shw="lo"></span>' + I.down + '</div></div>' +
      '</div>' +
      '</div>' +
      '<div class="shw-days">' + daysMarkup() + '</div>' +
      '</section>' +
      squareCard(I.petrol, 'Petrol and diesel prices', 'fuelVal', 'fuelLbl', 'fuelDelta', 'fuelVal2', 'fuelLbl2') +
      squareCard(I.lpg, 'CNG and LPG prices', 'gasVal', 'gasLbl', 'gasDelta', 'gasVal2', 'gasLbl2');
  }

  function set(key, text) {
    var el = row && row.querySelector('[data-shw="' + key + '"]');
    if (el) el.textContent = text;
  }

  function setDelta(key, value, dir) {
    set(key, (dir === 'down' ? '-' : '+') + value);
    var icon = row && row.querySelector('[data-shw="' + key + 'Icon"]');
    if (icon) icon.innerHTML = dir === 'down' ? I.down : I.up;
  }

  function paint() {
    if (!row) return;
    var c = CITIES[state.city] || CITIES.Bhubaneswar;
    set('city', state.city);
    set('cond', c.cond);
    set('temp', c.temp);
    set('hi', c.hi + DEG);
    set('lo', c.lo + DEG);
    var labels = row.querySelectorAll('[data-shw="cityLabel"]');
    for (var i = 0; i < labels.length; i++) labels[i].textContent = state.city;
    set('fuelVal', c.petrol);
    set('fuelVal2', c.diesel);
    set('fuelLbl', 'Petrol price');
    set('fuelLbl2', 'Diesel price');
    setDelta('fuelDelta', c.fuelDelta, c.fuelDir);
    set('gasVal', c.cng);
    set('gasVal2', c.lpg);
    set('gasLbl', 'CNG price');
    set('gasLbl2', 'LPG price');
    setDelta('gasDelta', c.gasDelta, c.gasDir);
    var gpsBtn = row.querySelector('.shw-gps');
    if (gpsBtn) {
      gpsBtn.classList.toggle('is-active', state.gps);
      gpsBtn.classList.toggle('is-loading', state.loading);
      gpsBtn.setAttribute('aria-pressed', state.gps ? 'true' : 'false');
      gpsBtn.setAttribute('aria-busy', state.loading ? 'true' : 'false');
    }
  }

  function announce(text) {
    if (status) status.textContent = text;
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

  function onGps() {
    if (state.loading) return;
    if (!navigator.geolocation) {
      announce('Location is not available in this browser. Showing ' + state.city + '.');
      return;
    }
    state.loading = true;
    paint();
    navigator.geolocation.getCurrentPosition(function (pos) {
      state.city = nearestCity(pos.coords.latitude, pos.coords.longitude);
      state.loading = false;
      state.gps = true;
      paint();
      announce('Showing weather and prices for ' + state.city + '.');
    }, function (err) {
      state.loading = false;
      paint();
      announce(err && err.code === 1
        ? 'Location access is off, so ' + state.city + ' is shown. Allow location in your browser to use your city.'
        : 'Could not get your location. Showing ' + state.city + '.');
    }, { timeout: 8000, maximumAge: 600000 });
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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
