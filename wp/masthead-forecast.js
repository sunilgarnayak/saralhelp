/* SaralHelp — "Full forecast" for the masthead weather card.
   Adds one button to .shw-wx and opens a native <dialog> over a blurred backdrop:
   current conditions, next 24 hours, 10-day outlook, sun and wind.
   Data: Open-Meteo forecast + air-quality (no key, CORS *).
   Palette and shape come from the SaralHelp design specimen (Neel, Haldi, Kesari,
   Kumkum, Mor, Dhaan on ink/canvas neutrals; flat fills, 16px cards, 28px sheet). */
(function () {
  'use strict';
  if (window.__shwfForecast) return;
  window.__shwfForecast = true;

  /* shortcut: coordinates mirror CITIES in masthead-widgets.js — add a city in both files. */
  var CITY = {
    Bhubaneswar: [20.2961, 85.8245],
    Delhi: [28.6139, 77.2090],
    Mumbai: [19.0760, 72.8777],
    Kolkata: [22.5726, 88.3639]
  };
  var DEG = '\u00B0';
  var WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var CACHE_MS = 6 * 60 * 1000;

  /* ---------- icons (one family: 24px grid, 1.7 stroke / flat fills) ---------- */
  var CLOUD = 'M6.6 18.4h10.6a4.1 4.1 0 0 0 .5-8.2 5.7 5.7 0 0 0-10.9-.8 3.7 3.7 0 0 0-.2 9Z';
  var I = {
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="var(--shwf-sun)"/><g stroke="var(--shwf-sun)" stroke-width="1.7" stroke-linecap="round"><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M18.6 5.4l-1.4 1.4M6.8 17.2l-1.4 1.4"/></g></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 3.4a9 9 0 1 0 5.2 11.9A7.2 7.2 0 0 1 15.4 3.4Z" fill="var(--shwf-sun)"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CLOUD + '" fill="var(--shwf-cloud)"/></svg>',
    partly: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.4" r="3.4" fill="var(--shwf-sun)"/><path d="M6.2 19.4h11a4.1 4.1 0 0 0 .5-8.2 5.7 5.7 0 0 0-10.9-.8 3.7 3.7 0 0 0-.6 9Z" fill="var(--shwf-cloud)"/></svg>',
    night: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.2 4.6a6.4 6.4 0 1 0 4.2 9.1 5.2 5.2 0 0 1-4.2-9.1Z" fill="var(--shwf-sun)"/><path d="M6.4 19.8h11a3.8 3.8 0 0 0 .6-7.5 5.4 5.4 0 0 0-10.3-.6 3.5 3.5 0 0 0-1.3 8.1Z" fill="var(--shwf-cloud)"/></svg>',
    rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CLOUD + '" fill="var(--shwf-cloud)"/><g stroke="var(--shwf-rain)" stroke-width="1.8" stroke-linecap="round"><path d="M8.6 17.8l-.8 2.4M12 17.8l-.8 2.4M15.4 17.8l-.8 2.4"/></g></svg>',
    storm: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CLOUD + '" transform="translate(0 -1.4)" fill="var(--shwf-cloud)"/><path d="M12.6 15.2l-2.8 3.6h2l-1 2.8 3.4-3.9h-2.1l1-2.5Z" fill="var(--shwf-bolt)"/></svg>',
    snow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CLOUD + '" transform="translate(0 -1.6)" fill="var(--shwf-cloud)"/><g fill="var(--shwf-rain)"><circle cx="8.6" cy="19" r="1.1"/><circle cx="12" cy="20" r="1.1"/><circle cx="15.4" cy="19" r="1.1"/></g></svg>',
    fog: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CLOUD + '" transform="translate(0 -2.2)" fill="var(--shwf-cloud)"/><g stroke="var(--shwf-cloud)" stroke-width="1.8" stroke-linecap="round"><path d="M4.6 16.6h14.8M6.6 19.4h10.8"/></g></svg>'
  };

  /* metric glyphs for the stat tiles: same 24px grid, 1.7 stroke, currentColor
     so each tile's own hue paints its badge */
  var T = {
    rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7.3 14.4h9.2a3.2 3.2 0 0 0 .4-6.4 4.6 4.6 0 0 0-8.9-.7 3 3 0 0 0-.7 7.1Z"/><path d="M9.2 17.4l-.7 2.2M12.2 17.4l-.7 2.2M15.2 17.4l-.7 2.2"/></g></svg>',
    hum: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8c3 3.4 4.7 5.8 4.7 8a4.7 4.7 0 1 1-9.4 0c0-2.2 1.7-4.6 4.7-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    wind: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.6h9.4a2.5 2.5 0 1 0-2.5-2.5"/><path d="M4 13h13.8"/><path d="M4 17.4h8a2.3 2.3 0 1 1-2.3 2.3"/></g></svg>',
    gust: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 7.4h8.2a2.2 2.2 0 1 0-2.2-2.2"/><path d="M3.2 12h12.4a2.2 2.2 0 1 1-2.2 2.2"/><path d="M3.2 16.6h6.4"/></g></svg>',
    air: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19.6 4.6C11.2 5 5.2 9.6 5.2 16.4c0 1 .1 2 .4 3 6.8.3 11.4-5.6 14-14.8Z"/><path d="M6.8 17.4c2.8-3.8 6.4-7 10.4-9.2M4.4 20.6l1.2-1.2"/></g></svg>',
    uv: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></g></svg>',
    rise: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.8 20a5.2 5.2 0 0 1 10.4 0Z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M12 2.6v3.8M9.9 4.5 12 2.4l2.1 2.1"/></g></svg>',
    set: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.8 20a5.2 5.2 0 0 1 10.4 0Z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M12 2.6v3.8M9.9 4.7 12 6.8l2.1-2.1"/></g></svg>'
  };

  /* hi/lo chevrons, the same pair the weather card shows beside its temperature */
  var UP = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 7.4 6 4.4l3 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var DOWN = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.6 6 7.6l3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* WMO weather code -> [label, icon]. */
  function codeInfo(code, isNight) {
    if (code === 0) return [isNight ? 'Clear' : 'Sunny', isNight ? I.moon : I.sun];
    if (code === 1) return ['Mainly clear', isNight ? I.night : I.partly];
    if (code === 2) return ['Partly cloudy', isNight ? I.night : I.partly];
    if (code === 3) return ['Overcast', I.cloud];
    if (code === 45 || code === 48) return ['Fog', I.fog];
    if (code >= 51 && code <= 57) return ['Drizzle', I.rain];
    if (code >= 61 && code <= 67) return [code >= 65 ? 'Heavy rain' : 'Rain', I.rain];
    if (code >= 71 && code <= 77) return ['Snow', I.snow];
    if (code >= 80 && code <= 82) return [code === 82 ? 'Heavy showers' : 'Showers', I.rain];
    if (code === 85 || code === 86) return ['Snow showers', I.snow];
    if (code === 95) return ['Thunderstorm', I.storm];
    if (code === 96 || code === 99) return ['Thunderstorm, hail', I.storm];
    return ['Cloudy', I.cloud];
  }

  /* US AQI -> [word, Fluent status]. Colour never carries the meaning alone:
     the same word is always printed next to the dot. */
  function aqiBand(a) {
    if (a == null) return null;
    if (a <= 50) return ['Good', 'ok'];
    if (a <= 100) return ['Moderate', 'warn'];
    if (a <= 150) return ['Unhealthy for some', 'bad'];
    if (a <= 200) return ['Unhealthy', 'bad'];
    if (a <= 300) return ['Very unhealthy', 'bad'];
    return ['Hazardous', 'bad'];
  }

  function uvBand(u) {
    if (u < 3) return ['Low', ''];
    if (u < 6) return ['Moderate', 'warn'];
    if (u < 8) return ['High', 'warn'];
    if (u < 11) return ['Very high', 'bad'];
    return ['Extreme', 'bad'];
  }

  /* "2026-12-18T15:00" -> "3 pm" / "3:05 pm"; never parsed as a Date, so no timezone drift. */
  function clock(iso, withMinutes) {
    var t = String(iso).slice(11, 16).split(':');
    var h = +t[0], m = +t[1];
    var ap = h >= 12 ? 'pm' : 'am';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return withMinutes ? h12 + ':' + (m < 10 ? '0' + m : m) + ' ' + ap : h12 + ' ' + ap;
  }

  function minutes(iso) {
    var t = String(iso).slice(11, 16).split(':');
    return +t[0] * 60 + +t[1];
  }

  function duration(mins) {
    return Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm';
  }

  function compass(deg) {
    var dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(((deg % 360) / 45)) % 8];
  }

  function cityName() {
    var el = document.querySelector('.shw-row [data-shw="city"]');
    var name = el && el.textContent ? el.textContent.trim() : '';
    return CITY[name] ? name : 'Bhubaneswar';
  }

  /* ---------- data ---------- */
  var cache = {};
  function load(city) {
    var c = CITY[city];
    var hit = cache[city];
    if (hit && Date.now() - hit.t < CACHE_MS) return Promise.resolve(hit.d);
    var q = 'latitude=' + c[0] + '&longitude=' + c[1] + '&timezone=Asia%2FKolkata';
    var wx = 'https://api.open-meteo.com/v1/forecast?' + q +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code,is_day' +
      '&hourly=temperature_2m,weather_code,precipitation_probability,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max,wind_speed_10m_max' +
      '&forecast_days=10';
    var aq = 'https://air-quality-api.open-meteo.com/v1/air-quality?' + q + '&current=us_aqi';
    return Promise.all([
      fetch(wx, { cache: 'no-store' }).then(function (r) { return r.json(); }),
      fetch(aq, { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (res) {
      var d = res[0];
      if (!d || !d.current || !d.daily) throw new Error('no forecast');
      var out = { wx: d, aqi: res[1] && res[1].current ? res[1].current.us_aqi : null };
      cache[city] = { t: Date.now(), d: out };
      return out;
    });
  }

  /* ---------- markup ---------- */
  var DLG = '<dialog class="shwf-dlg" aria-labelledby="shwfTitle">' +
    '<div class="shwf-panel">' +
    '<header class="shwf-hd">' +
    '<div class="shwf-hd-row">' +
    '<div>' +
    '<span class="shwf-k">Weather</span>' +
    '<h2 class="shwf-title" id="shwfTitle">Full forecast</h2>' +
    '<p class="shwf-meta">' +
    '<span class="shwf-live" aria-hidden="true"></span>' +
    '<span data-shwf="city"></span>' +
    '<span class="shwf-sep" aria-hidden="true">\u00B7</span>' +
    'Updated <span data-shwf="upd"></span> IST</p>' +
    '</div>' +
    '<button class="shwf-x" type="button" aria-label="Close forecast">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
    '</button>' +
    '</div>' +
    '</header>' +
    '<section class="shwf-now">' +
    '<div class="shwf-now-row" data-shwf="now"></div>' +
    '<div class="shwf-arc" data-shwf="arc"></div>' +
    '</section>' +
    '<div class="shwf-body">' +
    '<div class="shwf-chips" data-shwf="chips"></div>' +
    '<h3 class="shwf-h">Next 24 hours</h3>' +
    '<div class="shwf-hours" data-shwf="hours" role="list"></div>' +
    '<h3 class="shwf-h">10-day forecast</h3>' +
    '<div class="shwf-days" data-shwf="days"></div>' +
    '<h3 class="shwf-h">Sun and wind</h3>' +
    '<div class="shwf-details" data-shwf="details"></div>' +
    '<p class="shwf-src">Forecast and air quality by Open-Meteo, model data refreshed hourly. Not an official warning service.</p>' +
    '<p class="shwf-state" data-shwf="state" role="status" aria-live="polite"></p>' +
    '</div>' +
    '</div>' +
    '</dialog>';

  var dlg = null, opener = null;

  function part(name) { return dlg.querySelector('[data-shwf="' + name + '"]'); }
  function put(name, html) { var el = part(name); if (el) el.innerHTML = html; }
  function putText(name, text) { var el = part(name); if (el) el.textContent = text; }

  function render(city, data) {
    var d = data.wx, cur = d.current, day = d.daily;
    var isNight = String(cur.is_day) === '0';
    var now = codeInfo(cur.weather_code, isNight);
    var rainToday = Math.round(day.precipitation_probability_max[0] || 0);

    putText('city', city);
    putText('upd', clock(cur.time, true));

    /* current conditions: same anatomy as the masthead weather card -
       glyph, 50px figure, condition line, hi/lo stack on the right */
    put('now',
      '<span class="shwf-now-ic">' + now[1] + '</span>' +
      '<div class="shwf-now-tx">' +
      '<span class="shwf-temp">' + Math.round(cur.temperature_2m) + '<small>' + DEG + 'C</small></span>' +
      '<span class="shwf-cond">' + now[0] + ' \u00B7 feels like ' + Math.round(cur.apparent_temperature) + DEG + '</span>' +
      '</div>' +
      '<div class="shwf-hl">' +
      '<div>' + UP + Math.round(day.temperature_2m_max[0]) + DEG + '</div>' +
      '<div>' + DOWN + Math.round(day.temperature_2m_min[0]) + DEG + '</div>' +
      '</div>');

    /* sun arc between today's sunrise and sunset */
    var rise = minutes(day.sunrise[0]), set = minutes(day.sunset[0]), nowM = minutes(cur.time);
    var pct = Math.max(0, Math.min(97.5, ((nowM - rise) / (set - rise)) * 100));
    var daylight = nowM >= rise && nowM <= set;
    put('arc',
      '<span class="shwf-arc-l">' + clock(day.sunrise[0], true) + '</span>' +
      '<span class="shwf-arc-t' + (daylight ? '' : ' is-night') + '">' +
      '<i style="left:' + pct.toFixed(1) + '%"></i></span>' +
      '<span class="shwf-arc-r">' + clock(day.sunset[0], true) + '</span>');

    /* metric tiles: the widget card's anatomy (glyph badge, micro label, 600
       figure) with one hue per reading; status words stay beside the value */
    var band = aqiBand(data.aqi);
    var windDir = compass(cur.wind_direction_10m);
    put('chips',
      tile('rain', '', T.rain, 'Rain today', rainToday + '%', 'peak chance') +
      tile('hum', '', T.hum, 'Humidity', Math.round(cur.relative_humidity_2m) + '%', 'right now') +
      tile('wind', '', T.wind, 'Wind',
        '<span class="shwf-wind"><i style="transform:rotate(' + (cur.wind_direction_10m + 180) + 'deg)"></i>' +
        Math.round(cur.wind_speed_10m) + '<small>km/h</small></span>', 'from ' + windDir) +
      tile('air', band ? band[1] : '', T.air, 'Air quality', data.aqi == null ? '\u2014' : Math.round(data.aqi),
        band ? band[0] + ' \u00B7 US AQI' : 'unavailable'));

    /* next 24 hours from the current hour */
    var hStamp = String(cur.time).slice(0, 13);
    var times = d.hourly.time, start = 0;
    for (var i = 0; i < times.length; i++) { if (times[i].slice(0, 13) >= hStamp) { start = i; break; } }
    var hours = '';
    for (var j = start; j < Math.min(start + 24, times.length); j++) {
      var nightHour = String(d.hourly.is_day ? d.hourly.is_day[j] : 1) === '0';
      var hi = codeInfo(d.hourly.weather_code[j], nightHour);
      var pop = Math.round(d.hourly.precipitation_probability ? (d.hourly.precipitation_probability[j] || 0) : 0);
      hours += '<div class="shwf-hour' + (j === start ? ' is-now' : '') + '" role="listitem">' +
        '<span class="shwf-hr-t">' + (j === start ? 'Now' : clock(times[j], false)) + '</span>' +
        '<span class="shwf-hr-i">' + hi[1] + '</span>' +
        '<span class="shwf-hr-d">' + Math.round(d.hourly.temperature_2m[j]) + DEG + '</span>' +
        (pop >= 10
          ? '<span class="shwf-hr-r"><i style="width:' + Math.min(100, pop) + '%"></i></span>'
          : '<span class="shwf-hr-gap"></span>') +
        '</div>';
    }
    put('hours', hours);

    /* 10-day outlook on one shared low-to-high scale */
    var lows = day.temperature_2m_min.slice(0, 10), highs = day.temperature_2m_max.slice(0, 10);
    var lo = Math.min.apply(null, lows), hiMax = Math.max.apply(null, highs);
    var span = Math.max(1, hiMax - lo);
    var rows = '';
    for (var k = 0; k < Math.min(10, day.time.length); k++) {
      var wd = WEEK[new Date(day.time[k] + 'T12:00:00').getDay()];
      var ci = codeInfo(day.weather_code[k], false);
      var popDay = Math.round(day.precipitation_probability_max[k] || 0);
      rows += '<div class="shwf-day">' +
        '<span class="shwf-day-n">' + (k === 0 ? 'Today' : wd) + '</span>' +
        '<span class="shwf-day-i">' + ci[1] + '</span>' +
        '<span class="shwf-day-r' + (popDay >= 60 ? ' is-wet' : popDay === 0 ? ' is-dry' : '') + '">' + popDay + '%</span>' +
        '<span class="shwf-day-lo">' + Math.round(lows[k]) + DEG + '</span>' +
        '<span class="shwf-day-bar"><i style="left:' +
        (((lows[k] - lo) / span) * 100).toFixed(1) + '%;width:' +
        Math.max(8, ((highs[k] - lows[k]) / span) * 100).toFixed(1) + '%"></i></span>' +
        '<span class="shwf-day-hi">' + Math.round(highs[k]) + DEG + '</span>' +
        '<span class="shwf-sr">' + ci[0] + ', ' + popDay + '% chance of rain</span>' +
        '</div>';
    }
    put('days', rows);

    var uvNum = Math.round(day.uv_index_max[0]);
    var uv = uvBand(uvNum);
    put('details',
      tile('rise', '', T.rise, 'Sunrise', clock(day.sunrise[0], true), nowM >= rise ? duration(nowM - rise) + ' ago' : 'in ' + duration(rise - nowM)) +
      tile('set', '', T.set, 'Sunset', clock(day.sunset[0], true), nowM <= set ? duration(set - nowM) + ' of light left' : 'night now') +
      tile('uv', uv[1], T.uv, 'UV index', uvNum, uv[0] + ' \u00B7 peak today') +
      tile('gust', '', T.gust, 'Gusts', Math.round(day.wind_speed_10m_max[0]) + ' <small>km/h</small>', 'strongest today'));

    putText('state', '');
  }

  function note(status, text) {
    return '<span class="shwf-note">' +
      (status ? '<i class="shwf-st shwf-st-' + status + '" aria-hidden="true"></i>' : '') +
      text + '</span>';
  }

  function tile(tone, status, icon, label, value, text) {
    return '<div class="shwf-chip is-' + tone + (status ? ' is-' + status : '') + '">' +
      '<span class="shwf-badge" aria-hidden="true">' + icon + '</span>' +
      '<span class="shwf-k">' + label + '</span>' +
      '<span class="shwf-v">' + value + '</span>' +
      note(status, text) + '</div>';
  }

  function open(city) {
    if (!dlg || dlg.open) return;
    opener = document.activeElement;
    putText('city', city);
    putText('state', 'Loading the forecast\u2026');
    dlg.showModal();
    document.documentElement.classList.add('shwf-lock');
    var stale = cache[city] && cache[city].d;
    if (stale) render(city, stale);
    load(city).then(function (data) {
      if (dlg.open) render(city, data);
    }).catch(function () {
      putText('state', 'The forecast could not be loaded. Check the connection and try again.');
    });
  }

  function close() { if (dlg && dlg.open) dlg.close(); }

  function build() {
    var card = document.querySelector('.shw-row .shw-wx');
    if (!card || card.querySelector('.shwf-btn')) return false;

    var more = document.createElement('div');
    more.className = 'shwf-more';
    more.innerHTML = '<button class="shwf-btn" type="button" aria-haspopup="dialog">Full forecast' +
      '<svg class="shwf-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '</button>';
    card.appendChild(more);
    more.querySelector('.shwf-btn').addEventListener('click', function () { open(cityName()); });

    var host = document.createElement('div');
    host.innerHTML = DLG;
    dlg = host.firstChild;
    document.body.appendChild(dlg);

    dlg.querySelector('.shwf-x').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('close', function () {
      document.documentElement.classList.remove('shwf-lock');
      if (opener && opener.focus) opener.focus();
    });
    return true;
  }

  var tries = 0;
  function boot() {
    if (build()) return;
    if (tries++ < 30) setTimeout(boot, 120);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
