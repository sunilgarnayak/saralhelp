/* SaralHelp flight desk — travel-flights.v3.js (page-level, /travel/ #flight only).
   Zero backend, zero API keys, and no fare ever invented: the desk resolves real airports
   (OpenFlights, ODbL, on R2), computes what those airports prove (great-circle distance,
   an estimated nonstop time, the clock difference), and hands the reader to a booking site.
   Why no live results: every Indian flight source refused a machine search on 22 Dec 2026 —
   ixigo/MMT/Goibibo/Yatra/EaseMyTrip/Trip/Google served 403/404/432/504/WAF pages and
   Skyscanner returned a bot challenge; there is no AbhiBus-style open endpoint for flights.
   Self-check: open /travel/?fltTest=1 and read the console. */
(function () {
  'use strict';
  var R2 = (document.currentScript && document.currentScript.getAttribute('data-base')) || 'https://saralhelp.com/media/site/';
  var URL_IN = R2 + 'airports-in.v1.json';
  var URL_WORLD = R2 + 'airports-world.v1.json';

  var store = { in: null, world: null };
  var request = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- data ---------- */
  function loadJSON(url, key) {
    if (!request[key]) {
      request[key] = fetch(url, { credentials: 'omit' }).then(function (r) {
        if (!r.ok) throw new Error(url + ' ' + r.status);
        return r.json();
      }).then(function (d) {
        store[key] = d.rows.map(function (r) {
          return { code: r[0], name: r[1], city: r[2], country: r[3], lat: +r[4], lon: +r[5], tz: r[6] };
        });
        return store[key];
      }).catch(function () { store[key] = []; return store[key]; });
    }
    return request[key];
  }
  function ensureIndia() { return loadJSON(URL_IN, 'in'); }
  function ensureWorld() { return loadJSON(URL_WORLD, 'world'); }

  /* ---------- time zone maths (Intl only) ---------- */
  function tzParts(date, tz) {
    var p = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).formatToParts(date).reduce(function (a, x) { a[x.type] = x.value; return a; }, {});
    return { y: +p.year, mo: +p.month, d: +p.day, h: p.hour === '24' ? 0 : +p.hour, mi: +p.minute, s: +p.second };
  }
  function tzOffsetMs(date, tz) {
    var p = tzParts(date, tz);
    return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(date.getTime() / 1000) * 1000;
  }
  function wallToUtc(y, mo, d, h, mi, tz) {
    var guess = Date.UTC(y, mo - 1, d, h, mi);
    var t = guess - tzOffsetMs(new Date(guess), tz);
    t = guess - tzOffsetMs(new Date(t), tz);
    return new Date(t);
  }
  function utcOffsetLabel(ms) {
    var m = Math.round(ms / 60000), sign = m < 0 ? '-' : '+';
    m = Math.abs(m);
    return 'UTC' + sign + pad(Math.floor(m / 60)) + (m % 60 ? ':' + pad(m % 60) : '');
  }
  function shiftLabel(mins) {
    var a = Math.abs(mins), h = Math.floor(a / 60), m = a % 60;
    return (h ? h + 'h' : '') + (m ? (h ? ' ' : '') + m + 'm' : '') || '0m';
  }

  /* ---------- airports ---------- */
  function allAirports() { return (store.in || []).concat(store.world || []); }
  var idx = { n1: -1, n2: -1, list: [] };
  function airportIndex() {
    var n1 = (store.in || []).length, n2 = (store.world || []).length;
    if (idx.n1 === n1 && idx.n2 === n2) return idx.list;
    var seen = {};
    idx = {
      n1: n1, n2: n2,
      list: allAirports().filter(function (a) { if (seen[a.code]) return false; seen[a.code] = 1; return true; })
    };
    return idx.list;
  }
  function findAirport(code) {
    var c = String(code || '').toUpperCase();
    if (!c) return null;
    return airportIndex().filter(function (a) { return a.code === c; })[0] || null;
  }
  /* search-only aliases: OpenFlights still carries colonial names and a few misspellings */
  var ALIAS = {
    BLR: 'bengaluru bangalore', BOM: 'mumbai bombay', CCU: 'kolkata calcutta', COK: 'cochin kochi ernakulam',
    GOI: 'panaji panjim goa', GOX: 'goa mopa', IDR: 'indore', IXB: 'bagdogra siliguri', IXE: 'mangaluru mangalore',
    IXR: 'ranchi', JLR: 'jabalpur', MAA: 'chennai madras', PAT: 'patna', TRV: 'thiruvananthapuram trivandrum kazhakoottam',
    VTZ: 'visakhapatnam vizag'
  };
  function searchAirports(q) {
    q = String(q || '').trim().toUpperCase();
    if (!q) return [];
    var list = airportIndex(), out = [];
    for (var i = 0; i < list.length && out.length < 8; i++) {
      var a = list[i];
      if (a.code === q) out.unshift(a);
      else if (a.code.indexOf(q) === 0) out.push(a);
    }
    if (out.length < 8) {
      var ql = q.toLowerCase();
      var re = new RegExp('(^|[^a-z])' + ql.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      for (var j = 0; j < list.length && out.length < 8; j++) {
        var b = list[j];
        if (out.indexOf(b) > -1) continue;
        if ((b.city && b.city.toLowerCase().indexOf(ql) === 0) || re.test(b.name + ' ' + (b.city || '') + ' ' + (ALIAS[b.code] || '') + ' ' + b.code.toLowerCase())) out.push(b);
      }
    }
    return out.slice(0, 8);
  }
  function distanceKm(a, b) {
    var R = 6371, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  /* estimate only: a 780 km/h cruise plus the taxi/climb/descent every hop pays for */
  function estMinutes(km) { return Math.round((km / 780 * 60 + 35) / 5) * 5; }

  /* ---------- combobox ---------- */
  var DOT = ' \u00B7 ';
  function label(a) { return a.code + DOT + (a.city || a.name); }
  function combobox(inputId, listId, onPick) {
    var inp = $(inputId), ul = $(listId);
    if (!inp || !ul) return { get: function () { return null; }, set: function () {} };
    var picked = null, active = -1, items = [];

    function current() { return picked || findAirport(String(inp.value || '').split(DOT)[0]); }
    function close() { ul.hidden = true; ul.innerHTML = ''; items = []; active = -1; inp.setAttribute('aria-expanded', 'false'); }
    function open() {
      if (document.activeElement !== inp) return;
      var found = searchAirports(inp.value);
      if (!found.length) {
        ul.innerHTML = '<li class="sfl-ac-note">No airport matches "' + esc(inp.value.trim()) + '" — try the city name or the three-letter code.</li>';
        ul.hidden = false;
        inp.setAttribute('aria-expanded', 'true');
        items = [];
        return;
      }
      items = found;
      ul.innerHTML = found.map(function (a, i) {
        return '<li class="sfl-ac-row" id="' + listId + '-o' + i + '" role="option" aria-selected="' + (i === active) + '" data-code="' + esc(a.code) + '" aria-label="' +
          esc((a.city || a.name) + ', ' + a.code + ', ' + a.country) + '">' +
          '<span class="sfl-ac-code">' + esc(a.code) + '</span>' +
          '<span class="sfl-ac-name">' + esc(a.city || a.name) + '</span>' +
          '<span class="sfl-ac-meta">' + esc(a.country) + '</span></li>';
      }).join('');
      ul.hidden = false;
      inp.setAttribute('aria-expanded', 'true');
    }
    function pick(a) {
      if (!a) return;
      picked = a;
      inp.value = label(a);
      close();
      onPick(a);
    }
    inp.addEventListener('focus', function () {
      ensureIndia();
      setTimeout(function () { ensureWorld(); }, 1200);
      if (inp.value) open();
    });
    inp.addEventListener('input', function () {
      picked = null;
      active = -1;
      onPick(null);
      ensureIndia().then(ensureWorld).then(function () { open(); });
    });
    inp.addEventListener('keydown', function (e) {
      if (ul.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { open(); return; }
      if (ul.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        active = Math.max(0, Math.min(items.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
        Array.prototype.forEach.call(ul.children, function (li, i) { li.setAttribute('aria-selected', i === active); });
        inp.setAttribute('aria-activedescendant', listId + '-o' + active);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (items.length) pick(items[active > -1 ? active : 0]);
      } else if (e.key === 'Escape') {
        close();
      }
    });
    ul.addEventListener('mousedown', function (e) {
      var li = e.target.closest ? e.target.closest('[data-code]') : null;
      if (li) { e.preventDefault(); pick(items.filter(function (a) { return a.code === li.getAttribute('data-code'); })[0]); }
    });
    inp.addEventListener('blur', function () { setTimeout(close, 160); });
    function setAirport(code) {
      var a = findAirport(String(code || '').trim());
      picked = a || null;
      inp.value = a ? label(a) : String(code || '');
      onPick(a || null);
    }
    return { get: current, set: setAirport };
  }

  /* ---------- live board: the same server route the Find Routes flight leg uses ---------- */
  var BOARD_URL = '/wp-json/saralhelp/v1/flights';
  var boardMemo = {};

  /* ---------- dates ---------- */
  function todayISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function isoAdd(iso, days) {
    var p = String(iso).split('-');
    var t = Date.UTC(+p[0], +p[1] - 1, +p[2]) + days * 86400000;
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  /* booking sites open roughly eleven months of inventory, not more */
  var MAX_AHEAD = 330;
  function dateError(iso, today) {
    today = today || todayISO();
    if (!iso) return 'Pick a travel date.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'That date is not readable — pick it from the calendar.';
    if (iso < today) return 'That date has already gone by — pick today or a later one.';
    if (iso > isoAdd(today, MAX_AHEAD)) {
      return 'Booking sites open about eleven months ahead — pick a date on or before ' + fmtDate(isoAdd(today, MAX_AHEAD)) + '.';
    }
    return null;
  }
  function fmtDate(iso) {
    var p = String(iso).split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
    }).format(d);
  }

  /* ---------- render ---------- */
  var cb = {};
  var state = { token: 0 };

  function clockNote(a, b, iso) {
    var p = iso.split('-');
    var at = wallToUtc(+p[0], +p[1], +p[2], 12, 0, a.tz);
    var mins = Math.round((tzOffsetMs(at, b.tz) - tzOffsetMs(at, a.tz)) / 60000);
    if (!mins) return 'both ends on the same clock (' + utcOffsetLabel(tzOffsetMs(at, a.tz)) + ')';
    return (b.city || b.code) + ' is ' + shiftLabel(mins) + (mins > 0 ? ' ahead of ' : ' behind ') + (a.city || a.code) +
      ' (' + utcOffsetLabel(tzOffsetMs(at, b.tz)) + ' against ' + utcOffsetLabel(tzOffsetMs(at, a.tz)) + ')';
  }

  function rupees(n) { return '\u20B9' + Number(n).toLocaleString('en-IN'); }
  function hm(mins) { return Math.floor(mins / 60) + 'h ' + pad(mins % 60) + 'm'; }

  var ARROW = '<span class="sfl-dep-arrow" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10h13m0 0-5-5m5 5-5 5"></path></svg></span>';

  /* Airline identity: the logos the owner supplied (2026-12-22), downscaled to 64x64 and served from
     our own R2 bucket - their call on the marks, ours on the bytes. An airline with no entry gets no
     mark at all (never a guessed logo, never a neighbouring airline's). The IATA code stays as the
     fallback mark for a carrier we know but have no artwork for. */
  var CODES = {
    'IndiGo': { code: '6E', logo: '/media/site/airlines/indigo.png' },
    'Air India': { code: 'AI', logo: '/media/site/airlines/airindia.png' },
    'Air India Express': { code: 'IX', logo: '/media/site/airlines/airindiaexpress.png' },
    'AIX Connect': { code: 'IX', logo: '/media/site/airlines/airindiaexpress.png' },
    'Akasa Air': { code: 'QP', logo: '/media/site/airlines/akasa.png?v=2' }, /* ?v=2: the first upload is immutable-cached with its white plate */
    'SpiceJet': { code: 'SG', logo: '/media/site/airlines/spicejet.png' },
    'Vistara': { code: 'UK' },
    'Alliance Air': { code: '9I' },
    'AirAsia India': { code: 'I5' }
  };

  /* Google Flights joins codeshares as "Air India Express and Air India" - one mark per carrier */
  function marks(name) {
    return String(name).split(/\s+and\s+/).map(function (n) {
      var a = CODES[n.trim()];
      if (!a) return '';
      return a.logo
        ? '<img class="sfl-mark-img" src="' + esc(a.logo) + '" alt="" width="22" height="22" decoding="async">'
        : '<i class="sfl-mark" aria-hidden="true">' + esc(a.code) + '</i>';
    }).join('');
  }

  function flightRow(f, isCheapest) {
    var name = f.airline || 'Airline not named';
    return '<li class="sfl-dep">' +
      '<p class="sfl-dep-time"><b>' + esc(f.dep) + '</b>' + ARROW +
        '<span class="trv-sr">to</span><b>' + esc(f.arr) + '</b>' + (f.nextDay ? '<em>+1</em>' : '') + '</p>' +
      '<div class="sfl-dep-id">' +
        '<p class="sfl-dep-air">' + marks(name) + '<span>' + esc(name) + '</span></p>' +
        '<p class="sfl-dep-sub">' + (f.stops ? f.stops + (f.stops > 1 ? ' stops' : ' stop') : 'nonstop') +
          (f.durMin ? ' \u00B7 ' + hm(f.durMin) : '') +
          (isCheapest ? '<span class="sfl-chip">Cheapest</span>' : '') + '</p>' +
      '</div>' +
      '<p class="sfl-dep-fare">' + (f.price ? rupees(f.price) : '<span class="sfl-dep-np">fare not shown</span>') + '</p>' +
      '</li>';
  }

  function setHead(count, src) {
    var panel = $('shfPanFind');
    panel.querySelector('[data-shf-board-head]').hidden = false;
    panel.querySelector('[data-shf-board-count]').textContent = count;
    panel.querySelector('[data-shf-board-src]').textContent = src;
  }

  function skeletonRows(n) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<li class="sfl-skel is-in" aria-hidden="true"><i></i><i></i><i></i></li>';
    return out;
  }

  /* Google Flights prices one adult; rows keep its own order (departure time) and its own words */
  function renderBoard(d, o) {
    var panel = $('shfPanFind');
    var list = panel.querySelector('[data-shf-board]');
    var legend = panel.querySelector('.sfl-legend');
    var flights = (d && d.ok && d.flights) || [];
    var priced = flights.filter(function (f) { return f.price; });
    if (!priced.length) {
      list.hidden = true;
      list.innerHTML = '';
      legend.hidden = true;
      setHead('No fares for this date', 'Google Flights listed no fare, so none is quoted. The estimate above stands.');
      return;
    }
    var cheapest = priced.reduce(function (m, f) { return f.price < m.price ? f : m; }, priced[0]);
    list.innerHTML = flights.map(function (f) { return flightRow(f, f === cheapest); }).join('');
    list.hidden = false;
    legend.hidden = false;
    setHead(flights.length + (flights.length > 1 ? ' flights' : ' flight'),
      (d.source || 'Google Flights') + ' \u00B7 checked ' + (d.checked || '') + ' IST \u00B7 fares per adult');
    panel.querySelector('[data-shf-time]').textContent = rupees(cheapest.price);
    panel.querySelector('[data-shf-time-note]').textContent = 'cheapest, per adult';
    panel.querySelector('[data-shf-sr]').textContent = flights.length + ' flights on ' + fmtDate(o.iso) +
      ', cheapest ' + rupees(cheapest.price) + ' per adult.';
  }

  function loadBoard(o) {
    var panel = $('shfPanFind');
    var list = panel.querySelector('[data-shf-board]');
    list.innerHTML = skeletonRows(3);
    list.hidden = false;
    panel.querySelector('.sfl-legend').hidden = true;
    panel.querySelector('[data-shf-time]').textContent = '\u2248 ' + hm(estMinutes(Math.round(distanceKm(o.a, o.b))));
    panel.querySelector('[data-shf-time-note]').textContent = 'nonstop, estimated';
    setHead('Checking fares for this date', 'Google Flights');

    var key = o.a.code + '-' + o.b.code + '-' + o.iso;
    if (!boardMemo[key]) {
      boardMemo[key] = fetch(BOARD_URL + '?from=' + encodeURIComponent(o.a.code) + '&to=' + encodeURIComponent(o.b.code) +
        '&date=' + encodeURIComponent(o.iso), { credentials: 'omit', headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('board ' + r.status); return r.json(); })
        .catch(function () { delete boardMemo[key]; return null; });
    }
    var token = state.token;
    boardMemo[key].then(function (d) {
      if (token !== state.token) return; /* a newer search owns the panel */
      if (!d || !d.ok) {
        list.hidden = true;
        list.innerHTML = '';
        panel.querySelector('.sfl-legend').hidden = true;
        setHead('Fare board unavailable', 'The flight board could not be read just now, so no fare is quoted. The estimate above stands.');
        return;
      }
      renderBoard(d, o);
    });
  }

  function show(o) {
    var km = Math.round(distanceKm(o.a, o.b));
    var mins = estMinutes(km);
    var ledger = $('shfPanFind').querySelector('[data-shf-ledger]');
    var notice = $('shfPanFind').querySelector('[data-shf-notice]');

    $('shfPanFind').querySelector('[data-shf-route]').innerHTML =
      esc(o.a.city || o.a.name) + ' <span class="sfl-code">' + esc(o.a.code) + '</span> ' +
      '<span class="sfl-arrow" role="img" aria-label="to"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10h13m0 0-5-5m5 5-5 5"></path></svg></span> ' +
      esc(o.b.city || o.b.name) + ' <span class="sfl-code">' + esc(o.b.code) + '</span>';
    $('shfPanFind').querySelector('[data-shf-meta]').textContent =
      fmtDate(o.iso) + ' \u00B7 ' + o.pax + (o.pax === 1 ? ' adult' : ' adults') + ' \u00B7 ' + o.cabin + ' \u00B7 one way';
    $('shfPanFind').querySelector('[data-shf-note]').textContent =
      km.toLocaleString('en-IN') + ' km great-circle \u00B7 ' + clockNote(o.a, o.b, o.iso);
    $('shfPanFind').querySelector('[data-shf-time]').textContent =
      '\u2248 ' + Math.floor(mins / 60) + 'h ' + pad(mins % 60) + 'm';

    state.token++;
    loadBoard(o);

    notice.hidden = true;
    ledger.hidden = false;
    $('shfPanFind').querySelector('[data-shf-sr]').textContent =
      'Loading times and fares for ' + o.a.city + ' to ' + o.b.city + ' on ' + fmtDate(o.iso) + '.';
    if (o.scroll) ledger.scrollIntoView({ block: 'nearest' });
  }

  function fail(msg) {
    var panel = $('shfPanFind');
    var notice = panel.querySelector('[data-shf-notice]');
    notice.innerHTML = '<strong>Not yet.</strong> ' + msg;
    notice.hidden = false;
    panel.querySelector('[data-shf-ledger]').hidden = true;
    panel.querySelector('[data-shf-sr]').textContent = msg;
  }

  function run(pull) {
    var a = cb.from.get(), b = cb.to.get(), iso = $('shfDate').value;
    var dateMsg = dateError(iso);
    if (!a) return fail('Type a departure city or airport code in <em>From</em> and pick it from the list.');
    if (!b) return fail('Type an arrival city or airport code in <em>To</em> and pick it from the list.');
    if (a.code === b.code) return fail('That is the same airport at both ends — pick two different airports.');
    if (dateMsg) return fail(esc(dateMsg));
    if (pull) { $('shfFrom').blur(); $('shfTo').blur(); }
    show({
      a: a, b: b, iso: iso, scroll: true,
      pax: parseInt($('shfPax').value, 10) || 1,
      cabin: $('shfCabin').value || 'Economy'
    });
  }

  /* ---------- wiring ---------- */
  function init() {
    var panel = $('shfPanFind');
    if (!panel) return;

    var dateEl = $('shfDate');
    dateEl.value = isoAdd(todayISO(), 1);
    dateEl.min = todayISO();
    dateEl.max = isoAdd(todayISO(), MAX_AHEAD);

    cb.from = combobox('shfFrom', 'shfListFrom', function () {});
    cb.to = combobox('shfTo', 'shfListTo', function () {});

    panel.querySelector('[data-shf-swap]').addEventListener('click', function () {
      var a = cb.from.get(), b = cb.to.get();
      $('shfFrom').value = b ? label(b) : '';
      $('shfTo').value = a ? label(a) : '';
      cb.from.set(b ? b.code : '');
      cb.to.set(a ? a.code : '');
    });

    panel.querySelector('[data-shf-find]').addEventListener('submit', function (e) {
      e.preventDefault();
      ensureIndia().then(ensureWorld).then(function () { run(true); });
    });

    Array.prototype.forEach.call(panel.querySelectorAll('.trvg-chip[data-shf-from]'), function (chip) {
      chip.addEventListener('click', function () {
        ensureIndia().then(ensureWorld).then(function () {
          cb.from.set(chip.getAttribute('data-shf-from'));
          cb.to.set(chip.getAttribute('data-shf-to'));
          run(false);
        });
      });
    });

    /* changing passengers or cabin after a search re-renders the summary in place */
    ['shfPax', 'shfCabin'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        if (!panel.querySelector('[data-shf-ledger]').hidden) run(false);
      });
    });

    ensureIndia().then(ensureWorld);

    /* prefill from Find Routes: /travel/?fltFrom=DEL&fltTo=BOM&fltDate=2026-12-23&fltPax=2#flight */
    var q = new URLSearchParams(location.search);
    var qFrom = (q.get('fltFrom') || '').toUpperCase(), qTo = (q.get('fltTo') || '').toUpperCase();
    if (/^[A-Z]{3}$/.test(qFrom) && /^[A-Z]{3}$/.test(qTo)) {
      ensureIndia().then(ensureWorld).then(function () {
        var d = q.get('fltDate'), p = parseInt(q.get('fltPax'), 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(d || '')) $('shfDate').value = d;
        if (p >= 1 && p <= 9) $('shfPax').value = String(p);
        cb.from.set(qFrom);
        cb.to.set(qTo);
        run(true);
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* ---------- self-check (?fltTest=1) ---------- */
  if (/[?&]fltTest=1/.test(location.search)) {
    var fails = [];
    function eq(name, got, want) { if (String(got) !== String(want)) fails.push(name + ': got ' + got + ' want ' + want); }
    var DEL = { code: 'DEL', city: 'Delhi', lat: 28.5562, lon: 77.1, tz: 'Asia/Calcutta' };
    var BOM = { code: 'BOM', city: 'Mumbai', lat: 19.0887, lon: 72.8679, tz: 'Asia/Calcutta' };
    var DXB = { code: 'DXB', city: 'Dubai', lat: 25.2528, lon: 55.3644, tz: 'Asia/Dubai' };
    var o = { a: DEL, b: BOM, iso: '2026-12-23', pax: 2, cabin: 'Economy' };
    eq('DEL-BOM km', Math.round(distanceKm(DEL, BOM)), 1137);
    eq('est minutes', estMinutes(1137), 120);
    eq('same clock', clockNote(DEL, BOM, '2026-12-23').indexOf('same clock') > -1, true);    eq('dubai note', clockNote(DEL, DXB, '2026-12-23').indexOf('Dubai is 1h 30m behind Delhi') > -1, true);
    eq('isoAdd', isoAdd('2026-12-31', 1), '2027-01-01');
    eq('fmtDate', fmtDate('2026-12-23'), 'Wed, 23 Dec, 2026');
    eq('past date', dateError('2020-01-01', '2026-12-22') !== null, true);
    eq('today ok', dateError('2026-12-22', '2026-12-22'), null);
    eq('330 ok', dateError(isoAdd('2026-12-22', MAX_AHEAD), '2026-12-22'), null);
    eq('331 refused', dateError(isoAdd('2026-12-22', MAX_AHEAD + 1), '2026-12-22') !== null, true);
    eq('empty date', dateError('', '2026-12-22') !== null, true);
    eq('cheapest chip', flightRow({ dep: '7:05 AM', arr: '9:35 AM', airline: 'IndiGo', stops: 0, durMin: 150, price: 13625 }, true).indexOf('sfl-chip') > -1, true);
    eq('no chip, no fare', flightRow({ dep: '7:05 AM', arr: '9:35 AM', price: null }, false).replace(/\n/g, ' ').indexOf('sfl-chip') > -1, false);
    eq('one mark per carrier', (flightRow({ airline: 'Air India Express and Air India' }).match(/sfl-mark/g) || []).length, 2);
    eq('unknown carrier gets none', flightRow({ airline: 'Some Charter' }).indexOf('sfl-mark'), -1);
    eq('logo where we have one', /<img class="sfl-mark-img"[^>]*airlines\/indigo\.png/.test(flightRow({ airline: 'IndiGo' })), true);
    eq('code tile where we have no artwork', /<i class="sfl-mark"[^>]*>UK</.test(flightRow({ airline: 'Vistara' })), true);
    eq('offset label', utcOffsetLabel(330 * 60000), 'UTC+05:30');
    eq('shift label', shiftLabel(-90), '1h 30m');
    if (fails.length) console.error('[fltTest] FAIL', fails); else console.log('[fltTest] all checks passed');
  }
})();
