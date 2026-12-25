/* SaralHelp Local — live weather, air quality, fuel and gold/silver widgets above the map (page 16).
   Served from R2: https://saralhelp.com/media/site/local-widgets.v6.js
   Data: Open-Meteo forecast + air-quality (no key), and /wp-json/local/v1/prices + /bullion
   (server-cached goodreturns city pages via mu-plugin saralhelp-local-prices.php). Updates on
   shmap:place events from the hero directory search and the map search; refreshes weather/AQI
   every 10 min, fuel/bullion 30 min. */
(function () {
  'use strict';
  var root = document.getElementById('shmapWidgets');
  if (!root) return;

  var $ = function (id) { return document.getElementById(id); };
  var wxCard = root.querySelector('.shw-weather'), aqiCard = root.querySelector('.shw-aqi'), fuelCard = root.querySelector('.shw-fuel');
  var wxPlace = $('shwWxPlace'), wxIcon = $('shwWxIcon'), tempEl = $('shwTemp'), condEl = $('shwCond'), wxSub = $('shwWxSub');
  var humBar = $('shwHumBar'), rainBar = $('shwRainBar'), cloudBar = $('shwCloudBar');
  var humEl = $('shwHum'), rainEl = $('shwRain'), cloudEl = $('shwCloud'), bars = root.querySelectorAll('.shw-bar');
  var aqiNum = $('shwAqiNum'), aqiCat = $('shwAqiCat'), aqiNote = $('shwAqiNote'), aqiPm = $('shwAqiPm'), gaugeArc = $('shwGaugeArc'), gaugeKnob = $('shwGaugeKnob');
  var fuelPlace = $('shwFuelPlace'), fuelSrc = $('shwFuelSrc');
  var vals = { petrol: $('shwPetrol'), diesel: $('shwDiesel'), cng: $('shwCng'), lpg: $('shwLpg'), petrolD: $('shwPetrolDelta'), dieselD: $('shwDieselDelta'), cngD: $('shwCngDelta'), lpgD: $('shwLpgDelta') };

  /* ---------- Gold & silver card (owner 2026-12-25: right of the fuel card, state-wise) ---------- */
  var bullCard = null, bullPlace = null, bullSrc = null, bvals = {};
  if (fuelCard && fuelCard.parentNode) {
    bullCard = document.createElement('article');
    bullCard.className = 'shw-card shw-bullion is-loading';
    bullCard.setAttribute('aria-labelledby', 'shwBullTitle');
    bullCard.innerHTML =
      '<div class="shw-head"><h3 id="shwBullTitle">Gold &amp; silver</h3>' +
      '<div class="shw-head-right"><span class="shw-pill" id="shwBullPlace">New Delhi</span>' +
      '<span class="shw-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.2v9.6M9.4 9.4c.6-.8 1.5-1.2 2.6-1.2 1.4 0 2.3.7 2.3 1.6 0 2.2-4.8 1.3-4.8 3.4 0 1 1 1.7 2.5 1.7 1.2 0 2-.4 2.6-1.1"/></svg></span></div></div>' +
      '<div class="shw-fuel-grid shw-bull-grid">' +
      '<div class="shw-tile shw-tile-gold24"><span class="shw-tile-name">Gold 24K</span><span class="shw-tile-val" id="shwGold24">--</span><span class="shw-tile-foot"><span>/ gram</span><em id="shwGold24Delta"></em></span></div>' +
      '<div class="shw-tile shw-tile-gold22"><span class="shw-tile-name">Gold 22K</span><span class="shw-tile-val" id="shwGold22">--</span><span class="shw-tile-foot"><span>/ gram</span><em id="shwGold22Delta"></em></span></div>' +
      '<div class="shw-tile shw-tile-silver"><span class="shw-tile-name">Silver</span><span class="shw-tile-val" id="shwSilver">--</span><span class="shw-tile-foot"><span>/ gram</span><em id="shwSilverDelta"></em></span></div>' +
      '</div>' +
      '<div class="shw-fuel-src" id="shwBullSrc"></div>';
    fuelCard.parentNode.insertBefore(bullCard, fuelCard.nextSibling);
    bullPlace = $('shwBullPlace'); bullSrc = $('shwBullSrc');
    bvals = { gold24: $('shwGold24'), gold22: $('shwGold22'), silver: $('shwSilver'), gold24D: $('shwGold24Delta'), gold22D: $('shwGold22Delta'), silverD: $('shwSilverDelta') };
  }

  var ICONS = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.2V4.4M12 19.6V21.8M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2.2 12H4.4M19.6 12H21.8M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56"/></svg>',
    partly: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="2.6"/><path d="M8 2.6v1.6M2.6 8h1.6M4.2 4.2l1.1 1.1M11.8 4.2l-1.1 1.1"/><path d="M9.5 19h8.7a3.3 3.3 0 0 0 .5-6.57A4.6 4.6 0 0 0 9.6 11.5 3.9 3.9 0 0 0 9.5 19Z"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18.5h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 6.8 9.7 4.5 4.5 0 0 0 7 18.5Z"/></svg>',
    fog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9h16M3 13h18M5 17h14M7 5h10"/></svg>',
    rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 15.5h10a3.8 3.8 0 0 0 .6-7.56A5.2 5.2 0 0 0 7 7.1 4.2 4.2 0 0 0 7 15.5Z"/><path d="M8.5 18.5l-.8 2M12.2 18.5l-.8 2M15.9 18.5l-.8 2"/></svg>',
    snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14.5h10a3.8 3.8 0 0 0 .6-7.56A5.2 5.2 0 0 0 7 6.1 4.2 4.2 0 0 0 7 14.5Z"/><path d="M8.5 18h.01M12 20h.01M15.5 18h.01M12 16.5h.01"/></svg>',
    thunder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14.5h10a3.8 3.8 0 0 0 .6-7.56A5.2 5.2 0 0 0 7 6.1 4.2 4.2 0 0 0 7 14.5Z"/><path d="M12.6 15.5 10.5 18.6h2.3l-1 3 3.2-4h-2.4l1-2.1Z"/></svg>'
  };

  function wxInfo(code) {
    if (code === 0) return { key: 'sun', label: 'Clear sky' };
    if (code === 1) return { key: 'partly', label: 'Mainly clear' };
    if (code === 2) return { key: 'partly', label: 'Partly cloudy' };
    if (code === 3) return { key: 'cloud', label: 'Overcast' };
    if (code === 45 || code === 48) return { key: 'fog', label: 'Fog' };
    if (code >= 51 && code <= 57) return { key: 'rain', label: 'Drizzle' };
    if (code >= 61 && code <= 67) return { key: 'rain', label: 'Rain' };
    if (code >= 71 && code <= 77) return { key: 'snow', label: 'Snow' };
    if (code >= 80 && code <= 82) return { key: 'rain', label: 'Rain showers' };
    if (code === 85 || code === 86) return { key: 'snow', label: 'Snow showers' };
    if (code >= 95) return { key: 'thunder', label: 'Thunderstorm' };
    return { key: 'cloud', label: 'Cloudy' };
  }
  /* Local palette ramp (owner palette 2026-12-25): Electric Cyan -> Cobalt -> Vermilion shades. */
  function aqiInfo(v) {
    if (v <= 20) return { label: 'Good', color: '#00B4D8', note: 'Air is clean right now.' };
    if (v <= 40) return { label: 'Fair', color: '#1453D6', note: 'Air is fair. A good time to be outdoors.' };
    if (v <= 60) return { label: 'Moderate', color: '#EB7F71', note: 'Moderate air. Sensitive groups should ease off long outdoor effort.' };
    if (v <= 80) return { label: 'Poor', color: '#E03A24', note: 'Poor air. Limit long or intense outdoor activity.' };
    if (v <= 100) return { label: 'Very poor', color: '#B3261E', note: 'Very poor air. Keep outdoor time short.' };
    return { label: 'Extremely poor', color: '#862316', note: 'Extremely poor air. Stay indoors where possible.' };
  }
  function pretty(s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (s === s.toUpperCase()) return s.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
    return s;
  }
  function clampPct(v) { v = Number(v); if (!isFinite(v)) return 0; return Math.max(4, Math.min(100, Math.round(v))); }
  function setBar(barEl, fillEl, valueEl, v) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    var p = clampPct(n);
    fillEl.style.height = p + '%';
    valueEl.textContent = Math.round(n) + '%';
  }
  function fetchJson(url, ms) {
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, ms || 9000);
    return fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
      .then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }

  /* ---------- Weather + AQI ---------- */
  function loadWeather(lat, lng, reqId) {
    wxCard.classList.add('is-loading'); aqiCard.classList.add('is-loading');
    wxCard.classList.remove('is-error'); aqiCard.classList.remove('is-error');
    var wxUrl = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lng +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1';
    var aqiUrl = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + lat + '&longitude=' + lng +
      '&current=european_aqi,pm2_5,pm10&timezone=auto';
    var pWx = fetchJson(wxUrl, 9000).then(function (r) { if (!r.ok) throw new Error('wx ' + r.status); return r.json(); });
    var pAqi = fetchJson(aqiUrl, 9000).then(function (r) { if (!r.ok) throw new Error('aqi ' + r.status); return r.json(); });

    pWx.then(function (d) {
      if (reqId !== state.reqId) return;
      var c = d.current || {}, day = d.daily || {};
      var t = c.temperature_2m, code = c.weather_code;
      var info = wxInfo(code);
      tempEl.textContent = (t == null) ? '--°' : Math.round(t) + '°';
      condEl.textContent = info.label;
      wxIcon.innerHTML = ICONS[info.key] || ICONS.cloud;
      var hi = day.temperature_2m_max && day.temperature_2m_max[0], lo = day.temperature_2m_min && day.temperature_2m_min[0];
      var feels = c.apparent_temperature;
      wxSub.textContent = 'Feels like ' + (feels == null ? '--' : Math.round(feels)) + '° · H ' + (hi == null ? '--' : Math.round(hi)) + '° / L ' + (lo == null ? '--' : Math.round(lo)) + '° · Wind ' + (c.wind_speed_10m == null ? '--' : Math.round(c.wind_speed_10m)) + ' km/h';
      setBar(null, humBar, humEl, c.relative_humidity_2m);
      var rain = day.precipitation_probability_max && day.precipitation_probability_max[0];
      setBar(null, rainBar, rainEl, rain == null ? 0 : rain);
      setBar(null, cloudBar, cloudEl, c.cloud_cover);
      bars.forEach(function (b) { b.classList.remove('is-loading'); });
      wxCard.classList.remove('is-loading');
    }).catch(function () {
      if (reqId !== state.reqId) return;
      wxCard.classList.remove('is-loading'); wxCard.classList.add('is-error');
      tempEl.textContent = '--°'; condEl.textContent = 'Weather unavailable';
      wxSub.textContent = 'Could not reach Open-Meteo. It updates again on the next search.';
    });

    pAqi.then(function (d) {
      if (reqId !== state.reqId) return;
      var c = d.current || {};
      var v = c.european_aqi;
      if (v == null) throw new Error('no aqi');
      var info = aqiInfo(v);
      var pct = Math.max(0, Math.min(100, v));
      var len = 276.46;
      gaugeArc.setAttribute('stroke', info.color);
      gaugeArc.setAttribute('stroke-dasharray', (pct / 100 * len).toFixed(1) + ' ' + len);
      var ang = Math.PI - (pct / 100) * Math.PI;
      gaugeKnob.setAttribute('cx', (110 + 88 * Math.cos(ang)).toFixed(1));
      gaugeKnob.setAttribute('cy', (108 - 88 * Math.sin(ang)).toFixed(1));
      gaugeKnob.setAttribute('stroke', info.color);
      aqiNum.textContent = Math.round(v);
      aqiCat.textContent = info.label;
      aqiCat.style.color = info.color;
      aqiCat.style.background = 'color-mix(in srgb, ' + info.color + ' 16%, transparent)';
      var pm = (c.pm2_5 != null) ? 'PM2.5 ' + Math.round(c.pm2_5) + ' µg/m³' : '';
      aqiNote.textContent = info.note;
      aqiPm.textContent = pm;
      aqiPm.hidden = !pm;
      aqiCard.classList.remove('is-loading');
    }).catch(function () {
      if (reqId !== state.reqId) return;
      aqiCard.classList.remove('is-loading'); aqiCard.classList.add('is-error');
      aqiNum.textContent = '--'; aqiCat.textContent = 'Unavailable';
      aqiCat.style.color = '#ffb4a8'; aqiCat.style.background = 'rgba(255,180,168,.12)';
      aqiPm.textContent = ''; aqiPm.hidden = true;
      aqiNote.textContent = 'Air quality readings could not load. It updates again on the next search.';
    });
  }

  /* ---------- Fuel prices ---------- */
  function money(v) {
    var n = Number(v);
    if (!isFinite(n)) return '--';
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function setFuel(key, val, delta) {
    vals[key].textContent = money(val);
    var d = Number(delta);
    var txt = 'today';
    if (delta != null && isFinite(d)) txt = (d === 0) ? 'no change' : (d > 0 ? '+' : '-') + '₹' + Math.abs(d).toFixed(2);
    vals[key + 'D'].textContent = txt;
  }
  function setFuelSource(refCity, when, iso, el) {
    var target = el || fuelSrc;
    if (!target) return;
    target.textContent = '';
    var lead = document.createElement('span');
    lead.className = 'shw-src-lead';
    if (refCity) {
      var city = document.createElement('strong');
      city.textContent = refCity + ' rate';
      lead.appendChild(city);
      lead.appendChild(document.createTextNode(' · '));
    }
    var src = document.createElement('span');
    src.className = 'shw-src-name';
    src.textContent = 'goodreturns.in';
    lead.appendChild(src);
    target.appendChild(lead);
    if (when) {
      var t = document.createElement('time');
      t.className = 'shw-src-time';
      if (iso) t.dateTime = iso;
      t.textContent = when + ' IST';
      target.appendChild(t);
    }
    target.title = (refCity ? refCity + ' rate · ' : '') + 'goodreturns.in' + (when ? ' · ' + when + ' IST' : '');
  }
  function loadFuel(place, stateName, reqId) {
    fuelCard.classList.add('is-loading'); fuelCard.classList.remove('is-error');
    var scope = stateName || place;
    fuelSrc.removeAttribute('title');
    fuelSrc.textContent = 'Loading ' + scope + ' rates...';
    var url = stateName
      ? '/wp-json/local/v1/prices?state=' + encodeURIComponent(stateName)
      : '/wp-json/local/v1/prices?city=' + encodeURIComponent(place);
    fetchJson(url, 16000)
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (res) {
        if (reqId !== state.reqId) return;
        if (!res.ok || !res.j || !res.j.data) {
          if (res.status === 404) {
            fuelCard.classList.remove('is-loading'); fuelCard.classList.add('is-error');
            ['petrol', 'diesel', 'cng', 'lpg'].forEach(function (k) { vals[k].textContent = '--'; vals[k + 'D'].textContent = ''; });
            fuelSrc.removeAttribute('title');
            fuelSrc.textContent = 'No fuel prices listed for ' + scope + ' yet.';
            return;
          }
          throw new Error('prices ' + res.status);
        }
        var d = res.j.data, de = d.delta || {};
        setFuel('petrol', d.petrol, de.petrol);
        setFuel('diesel', d.diesel, de.diesel);
        setFuel('cng', d.cng, de.cng);
        setFuel('lpg', d.lpg, de.lpg);
        var upd = res.j.updated_at ? new Date(res.j.updated_at) : null;
        var when = upd ? upd.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
        var ref = res.j.state ? res.j.ref_city : '';
        setFuelSource(ref, when, res.j.updated_at || '');
        fuelCard.classList.remove('is-loading');
      }).catch(function () {
        if (reqId !== state.reqId) return;
        fuelCard.classList.remove('is-loading'); fuelCard.classList.add('is-error');
        fuelSrc.removeAttribute('title');
        fuelSrc.textContent = 'Fuel prices could not load. They refresh on the next search.';
      });
  }

  /* ---------- Gold & silver prices ---------- */
  function money0(v) {
    if (v == null) return '--';
    var n = Number(v);
    if (!isFinite(n)) return '--';
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }
  function setBull(key, val, delta) {
    if (!bvals[key]) return;
    bvals[key].textContent = money0(val);
    var dEl = bvals[key + 'D'];
    if (!dEl) return;
    var d = Number(delta);
    dEl.textContent = (delta == null || !isFinite(d)) ? '' : (d === 0 ? 'no change' : (d > 0 ? '+' : '-') + '₹' + Math.abs(d).toLocaleString('en-IN'));
  }
  function loadBullion(place, stateName, reqId) {
    if (!bullCard) return;
    bullCard.classList.add('is-loading'); bullCard.classList.remove('is-error');
    var scope = stateName || place;
    bullSrc.removeAttribute('title');
    bullSrc.textContent = 'Loading ' + scope + ' rates...';
    var url = stateName
      ? '/wp-json/local/v1/bullion?state=' + encodeURIComponent(stateName)
      : '/wp-json/local/v1/bullion?city=' + encodeURIComponent(place);
    fetchJson(url, 16000)
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (res) {
        if (reqId !== state.reqId) return;
        if (!res.ok || !res.j || !res.j.data) {
          if (res.status === 404) {
            bullCard.classList.remove('is-loading'); bullCard.classList.add('is-error');
            ['gold24', 'gold22', 'silver'].forEach(function (k) { setBull(k, null, null); });
            bullSrc.removeAttribute('title');
            bullSrc.textContent = 'No gold/silver prices listed for ' + scope + ' yet.';
            return;
          }
          throw new Error('bullion ' + res.status);
        }
        var d = res.j.data;
        setBull('gold24', d.gold24, d.gold24_delta);
        setBull('gold22', d.gold22, d.gold22_delta);
        setBull('silver', d.silver, d.silver_delta);
        var upd = res.j.updated_at ? new Date(res.j.updated_at) : null;
        var when = upd ? upd.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
        var ref = res.j.state ? res.j.ref_city : '';
        setFuelSource(ref, when, res.j.updated_at || '', bullSrc);
        bullCard.classList.remove('is-loading');
      }).catch(function () {
        if (reqId !== state.reqId) return;
        bullCard.classList.remove('is-loading'); bullCard.classList.add('is-error');
        bullSrc.removeAttribute('title');
        bullSrc.textContent = 'Gold/silver prices could not load. They refresh on the next search.';
      });
  }

  /* ---------- State + events ---------- */
  var state = { lat: 28.6139, lng: 77.2090, place: 'New Delhi', stateName: 'Delhi', key: '', reqId: 0, started: false };
  function update(detail) {
    if (!detail || detail.lat == null || detail.lng == null) return;
    var place = pretty(detail.place || detail.label || state.place || 'New Delhi');
    var stateName = pretty(detail.state || '');
    if (!place) place = 'New Delhi';
    var key = (+detail.lat).toFixed(3) + ',' + (+detail.lng).toFixed(3) + '|' + place.toLowerCase() + '|' + stateName.toLowerCase();
    if (state.started && key === state.key) return;
    state.lat = +detail.lat; state.lng = +detail.lng; state.place = place; state.stateName = stateName; state.key = key;
    state.started = true;
    state.reqId += 1;
    wxPlace.textContent = place;
    fuelPlace.textContent = stateName || place;
    fuelPlace.title = stateName ? stateName + ' state fuel rates' : place + ' fuel rates';
    if (bullPlace) {
      bullPlace.textContent = stateName || place;
      bullPlace.title = stateName ? stateName + ' gold/silver rates' : place + ' gold/silver rates';
    }
    wxIcon.title = place;
    loadWeather(state.lat, state.lng, state.reqId);
    loadFuel(place, stateName, state.reqId);
    loadBullion(place, stateName, state.reqId);
  }

  window.addEventListener('shmap:place', function (ev) { update(ev.detail); });

  function start() {
    if (state.started) return;
    update({ lat: state.lat, lng: state.lng, place: state.place, state: state.stateName });
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { io.disconnect(); start(); break; }
      }
    }, { rootMargin: '380px 0px' });
    io.observe(root);
  } else start();

  // realtime refresh while the page is open and visible
  setInterval(function () {
    if (!state.started || document.visibilityState !== 'visible') return;
    state.reqId += 1;
    loadWeather(state.lat, state.lng, state.reqId);
  }, 10 * 60 * 1000);
  setInterval(function () {
    if (!state.started || document.visibilityState !== 'visible') return;
    state.reqId += 1;
    loadFuel(state.place, state.stateName, state.reqId);
    loadBullion(state.place, state.stateName, state.reqId);
  }, 30 * 60 * 1000);
})();
