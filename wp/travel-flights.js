/* SaralHelp flight desk — travel-flights.v1.js (page-level, /travel/ #flight only).
   Zero backend, zero API keys. Data: OpenFlights airports (ODbL) + IATA airline codes on R2.
   Live flight status is never invented — it hands off to the airline's own screen.
   Rule values: DGCA CAR 3/M/IV Rev.4 (25 Jan 2023), CAR 3/M/II Rev.3 (24 Feb 2026),
   Baggage Rules 2026. Self-check: open /travel/?fltTest=1 and read the console. */
(function () {
  'use strict';
  var R2 = (document.currentScript && document.currentScript.getAttribute('data-base')) || 'https://saralhelp.com/media/site/';
  var URL_IN = R2 + 'airports-in.v1.json';
  var URL_WORLD = R2 + 'airports-world.v1.json';
  var URL_AIRLINES = R2 + 'airlines.v1.json';

  var store = { in: null, world: null, airlines: null };
  var request = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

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
  function ensureAirlines() {
    if (!store.airlines) {
      request.airlines = fetch(URL_AIRLINES, { credentials: 'omit' }).then(function (r) { return r.json(); })
        .then(function (d) {
          store.airlines = d.rows.map(function (r) { return { code: r[0], name: r[1], home: r[2], status: r[3], checkin: r[4] }; });
          return store.airlines;
        }).catch(function () { store.airlines = []; return store.airlines; });
    }
    return request.airlines;
  }

  /* ---------- time zone maths (Intl only) ---------- */
  function tzParts(date, tz) {
    var p = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'
    }).formatToParts(date).reduce(function (a, x) { a[x.type] = x.value; return a; }, {});
    return { y: +p.year, mo: +p.month, d: +p.day, h: p.hour === '24' ? 0 : +p.hour, mi: +p.minute, s: +p.second, wd: p.weekday };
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
  function utcToWall(date, tz) {
    var p = tzParts(date, tz);
    return new Date(Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi));
  }

  /* ---------- airports ---------- */
  function allAirports() { return (store.in || []).concat(store.world || []); }
  // india + world overlap: one entry per IATA code, cached until either list changes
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
  // search-only aliases: OpenFlights still carries colonial names and a few misspellings
  var ALIAS = {
    BLR: 'bengaluru bangalore', BOM: 'mumbai bombay', CCU: 'kolkata calcutta', COK: 'cochin kochi ernakulam',
    GOI: 'panaji panjim', IDR: 'indore', IXB: 'bagdogra siliguri', IXE: 'mangaluru mangalore', IXR: 'ranchi',
    JLR: 'jabalpur', MAA: 'chennai madras', PAT: 'patna', TRV: 'thiruvananthapuram trivandrum kazhakoottam',
    VTZ: 'visakhapatnam vizag visakhapatnam'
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
  function estMinutes(km) { return Math.round((km / 780 * 60 + 35) / 5) * 5; }

  /* ---------- combobox ---------- */
  function combobox(inputId, listId, onPick) {
    var inp = $(inputId), ul = $(listId);
    if (!inp || !ul) return { get: function () { return null; }, set: function () {} };
    var picked = null, active = -1, items = [];

    function current() { return picked || findAirport((inp.value.split('·')[0] || '').trim()); }

    function close() { ul.hidden = true; ul.innerHTML = ''; items = []; active = -1; inp.setAttribute('aria-expanded', 'false'); }
    function open() {
      if (document.activeElement !== inp) return;
      var found = searchAirports(inp.value);
      if (!found.length) { close(); return; }
      items = found;
      ul.innerHTML = found.map(function (a, i) {
        return '<li id="' + listId + '-o' + i + '" role="option" aria-selected="' + (i === active) + '" data-code="' + esc(a.code) + '">' +
          '<span class="flt-ac-code">' + esc(a.code) + '</span>' +
          '<span class="flt-ac-name">' + esc(a.city || a.name) + '</span>' +
          '<span class="flt-ac-meta">' + esc(a.country) + '</span></li>';
      }).join('');
      ul.hidden = false;
      inp.setAttribute('aria-expanded', 'true');
    }
    function pick(a) {
      if (!a) return;
      picked = a;
      inp.value = a.code + ' · ' + (a.city || a.name);
      close();
      onPick(a);
    }
    inp.addEventListener('focus', function () {
      ensureIndia();
      setTimeout(function () { ensureWorld(); }, 1200);
      if (inp.value) open();
    });
    inp.addEventListener('input', function () {
      picked = null; active = -1;
      onPick(null);
      ensureIndia().then(ensureWorld).then(function () { open(); onPick(current()); });
    });
    inp.addEventListener('keydown', function (e) {
      if (ul.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { open(); return; }
      if (ul.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = Math.max(0, Math.min(items.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
        Array.prototype.forEach.call(ul.children, function (li, i) { li.setAttribute('aria-selected', i === active); });
        inp.setAttribute('aria-activedescendant', listId + '-o' + active);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        pick(items[active > -1 ? active : 0]);
      } else if (e.key === 'Escape') { close(); }
    });
    ul.addEventListener('mousedown', function (e) {
      var li = e.target.closest ? e.target.closest('li') : null;
      if (li) { e.preventDefault(); pick(items.filter(function (a) { return a.code === li.getAttribute('data-code'); })[0]); }
    });
    inp.addEventListener('blur', function () { setTimeout(close, 160); });
    /* set by code, for the quick-route chips — keeps `picked` in step with the value */
    function setAirport(code) {
      var a = findAirport(String(code || '').trim());
      picked = a || null;
      inp.value = a ? a.code + ' · ' + (a.city || a.name) : String(code || '');
      onPick(a || null);
    }
    return { get: current, set: setAirport };
  }

  /* ---------- cards ---------- */
  function passCard(o) {
    return '<div class="flt-pass"><div class="flt-pass-body">' +
      '<p class="flt-pass-kicker">' + o.kicker + '</p>' +
      '<h3 class="flt-pass-title">' + o.title + '</h3>' +
      (o.sub ? '<p class="flt-pass-sub">' + o.sub + '</p>' : '') +
      (o.rows && o.rows.length ? '<dl class="flt-pass-rows">' + o.rows.map(function (r) {
        return '<div><dt>' + r[0] + '</dt><dd' + (r[2] ? ' class="is-mono"' : '') + '>' + r[1] + '</dd></div>';
      }).join('') + '</dl>' : '') +
      (o.actions || '') +
      '</div><div class="flt-pass-stub"><span class="flt-pass-code">' + o.code + '</span><small>' + (o.stub || 'IATA') + '</small></div></div>';
  }
  function tiles(list) {
    return '<ul class="flt-tiles">' + list.map(function (t) {
      return '<li class="flt-tile"><b>' + t[0] + '</b><span>' + t[1] + '</span></li>';
    }).join('') + '</ul>';
  }
  function verdict(kind, head, body) {
    return '<div class="flt-verdict is-' + kind + '"><b>' + head + '</b><p>' + body + '</p></div>';
  }

  /* ---------- flight status ---------- */
  function parseFlight(v) {
    var s = String(v || '').toUpperCase().replace(/[\s-]/g, '');
    var m = s.match(/^([A-Z0-9]{2})(\d{1,4})$/);
    if (!m || !/[A-Z]/.test(m[1])) return null;
    return { code: m[1], num: m[2] };
  }
  function airlineFor(code) {
    return (store.airlines || []).filter(function (a) { return a.code === code; })[0] || null;
  }
  function renderStatus() {
    var box = $('fltStatusResult'), v = $('fltNo').value, p = parseFlight(v);
    if (!v.trim()) {
      box.innerHTML = '<p class="flt-note">Type a flight number, or try one of these:</p><div class="flt-chips">' +
        ['6E 2345', 'AI 101', 'IX 194', 'QP 1302'].map(function (c) {
          return '<button type="button" class="flt-chip" data-flight="' + c + '">' + c + '</button>';
        }).join('') + '</div>';
      return;
    }
    if (!p) {
      box.innerHTML = verdict('warn', 'That does not look like a flight number',
        'A flight number is a two-character airline code plus up to four digits — <code>6E 2345</code>, <code>AI 101</code>, <code>QP 1302</code>.');
      return;
    }
    ensureAirlines().then(function () {
      var air = airlineFor(p.code);
      if (!air) {
        box.innerHTML = verdict('warn', 'Airline code ' + esc(p.code) + ' is not in our table',
          'We decode Indian carriers and the main airlines flying into India. Check the two letters on your ticket — or open your airline’s site from the booking e-mail.');
        return;
      }
      if (!air.status && !air.home) {
        box.innerHTML = verdict('warn', esc(air.name) + ' · ' + esc(p.code) + ' ' + esc(p.num),
          'We decode the code but have no verified official link for this airline yet — open your booking e-mail for its status page. The airline’s own screen is the only live status that exists.');
        return;
      }
      var actions = '<div class="flt-dock-row" style="margin-top:14px">';
      if (air.status) actions += '<a class="flt-go" href="' + esc(air.status) + '" target="_blank" rel="noopener">Live status on ' + esc(air.name) + '</a>';
      if (air.home) actions += '<a class="flt-go flt-go--ghost" href="' + esc(air.home) + '" target="_blank" rel="noopener">' + (air.status ? 'Airline website' : 'Open ' + air.name + ' — status &amp; check-in') + '</a>';
      if (air.checkin) actions += '<a class="flt-go flt-go--ghost" href="' + esc(air.checkin) + '" target="_blank" rel="noopener">Web check-in</a>';
      actions += '</div>';
      function host(u) { var m = String(u || '').match(/^https?:\/\/([^/]+)/); return m ? m[1].replace(/^www\./, '') : ''; }
      var opensOn = host(air.status || air.home);
      box.innerHTML = passCard({
        kicker: 'Airline decoded offline',
        title: esc(air.name) + ' · ' + esc(p.code) + ' ' + esc(p.num),
        sub: air.status
          ? 'Gate, delay and belt information is the airline’s own — open its live screen below.'
          : 'We link the airline’s official site only: its status page blocks automated checks, so we do not deep-link a guess.',
        rows: [['Airline code', esc(p.code), 1], ['Airline', esc(air.name), 0], ['Opens on', esc(opensOn), 1]],
        actions: actions,
        code: esc(p.code), stub: 'IATA'
      });
    });
  }

  /* ---------- airlines combobox on the flight number ---------- */
  function airlineHints() {
    var inp = $('fltNo'), ul = $('fltAirlineList');
    inp.addEventListener('input', function () {
      var q = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      var code = q.slice(0, 2);
      if (q.length < 1) { ul.hidden = true; return; }
      ensureAirlines().then(function () {
        var hits = (store.airlines || []).filter(function (a) { return a.code.indexOf(code) === 0; }).slice(0, 6);
        if (!hits.length) { ul.hidden = true; return; }
        ul.innerHTML = hits.map(function (a, i) {
          return '<li id="fltAirlineList-o' + i + '" role="option" aria-selected="false" data-code="' + a.code + '">' +
            '<span class="flt-ac-code">' + a.code + '</span><span class="flt-ac-name">' + esc(a.name) + '</span></li>';
        }).join('');
        ul.hidden = false;
        inp.setAttribute('aria-expanded', 'true');
      });
    });
    ul.addEventListener('mousedown', function (e) {
      var li = e.target.closest ? e.target.closest('li') : null;
      if (li) { e.preventDefault(); inp.value = li.getAttribute('data-code') + ' '; ul.hidden = true; inp.focus(); }
    });
    inp.addEventListener('blur', function () { setTimeout(function () { ul.hidden = true; }, 160); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { ul.hidden = true; renderStatus(); } });
  }

  /* ---------- airports panel ---------- */
  function airportCard(a) {
    var now = new Date();
    var wall = utcToWall(now, a.tz);
    var local = pad(wall.getUTCHours()) + ':' + pad(wall.getUTCMinutes());
    var off = tzOffsetMs(now, a.tz) / 60000;
    var offTxt = 'UTC' + (off >= 0 ? '+' : '−') + Math.floor(Math.abs(off) / 60) + (Math.abs(off) % 60 ? ':' + pad(Math.abs(off) % 60) : '');
    return passCard({
      kicker: 'Airport · ' + esc(a.country),
      title: esc(a.name),
      sub: esc(a.city),
      rows: [['IATA', esc(a.code), 1], ['Local time now', local + ' · ' + offTxt, 1],
        ['Time zone', esc(a.tz), 0], ['Coordinates', a.lat.toFixed(2) + ', ' + a.lon.toFixed(2), 1]],
      code: esc(a.code), stub: 'IATA'
    });
  }

  /* ---------- route panel ---------- */
  var cb = {};
  function renderRoute() {
    var box = $('fltRouteResult'), a = cb.from.get(), b = cb.to.get();
    if (!a || !b) { box.innerHTML = ''; return; }
    if (a.code === b.code) { box.innerHTML = verdict('warn', 'Same airport twice', 'Pick two different airports to see a route.'); return; }
    var km = distanceKm(a, b), mins = estMinutes(km);
    var now = new Date();
    var tzDiff = (tzOffsetMs(now, b.tz) - tzOffsetMs(now, a.tz)) / 3600000;
    var depVal = $('fltDepAt').value, arrTxt = '—';
    if (depVal) {
      var dep = new Date(depVal);
      if (!isNaN(dep)) {
        var arrLocal = new Date(dep.getTime() + mins * 60000);
        var w = utcToWall(arrLocal, b.tz);
        arrTxt = pad(w.getUTCHours()) + ':' + pad(w.getUTCMinutes());
      }
    }
    box.innerHTML =
      '<div class="flt-route"><div class="flt-route-end"><span class="flt-route-code">' + esc(a.code) + '</span><span class="flt-route-city">' + esc(a.city) + '</span></div>' +
      '<div class="flt-route-line"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.5 12.4 8l5.6 1.4-1 1.9-5.3-.5-2.1 4.4 1.6 1.6-.9 1-2.4-1.2-2.4 1.2-.9-1 1.6-1.6-2.1-4.4-5.3.5-1-1.9L6.6 8Z"></path></svg></div>' +
      '<div class="flt-route-end"><span class="flt-route-code">' + esc(b.code) + '</span><span class="flt-route-city">' + esc(b.city) + '</span></div></div>' +
      tiles([
        [Math.round(km).toLocaleString('en-IN') + ' km', 'Great-circle distance'],
        [Math.floor(mins / 60) + 'h ' + pad(mins % 60) + 'm', 'Estimated air time'],
        [(tzDiff >= 0 ? '+' : '−') + Math.abs(tzDiff).toFixed(tzDiff % 1 ? 1 : 0) + 'h', 'Time-zone shift'],
        [arrTxt, depVal ? 'Arrival, local at ' + esc(b.code) : 'Add a departure time'],
        [Math.round(km * 0.155).toLocaleString('en-IN') + ' kg', 'CO₂ estimate, per passenger']
      ]) + '<p class="flt-note">Estimate, not a timetable — the airline’s schedule is the real one.</p>';
  }

  /* ---------- rights ---------- */
  function stateOf(groupId, attr) {
    var el = $(groupId);
    if (!el) return null;
    var on = el.querySelector('[aria-pressed="true"]');
    return on ? on.getAttribute(attr) : null;
  }
  function pressGroup(groupId, attr) {
    var el = $(groupId);
    if (!el) return;
    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !el.contains(b)) return;
      Array.prototype.forEach.call(el.children, function (x) { x.setAttribute('aria-pressed', x === b); });
      computeRights();
    });
  }
  function cancelComp(block) {
    return block === '1' ? 5000 : block === '2' ? 7500 : 10000;
  }
  function mealDelay(block) { return block === '1' || block === '2' ? 2 : block === '3' ? 3 : 4; }
  function computeRights() {
    var event = stateOf('fltRightsEvent', 'data-event') || 'delayed';
    var force = stateOf('fltForce', 'data-force') === 'yes';
    var block = $('fltBlock').value;
    var fare = parseFloat($('fltFare').value);
    var out = [], box = $('fltRightsResult');

    $('fltDelayWrap').hidden = event !== 'delayed';
    $('fltNightWrap').hidden = event !== 'delayed';
    $('fltNoticeWrap').hidden = event !== 'cancelled';
    $('fltAlternateWrap').hidden = event !== 'denied';
    $('fltFareLabel').innerHTML = event === 'downgrade'
      ? 'Total ticket cost, including taxes (₹)'
      : event === 'cancelled' || event === 'denied'
        ? 'One-way basic fare + fuel charge (₹)'
        : 'Basic fare + fuel charge (₹, optional)';

    if (force) {
      out.push(verdict('warn', 'Extraordinary circumstances — compensation is exempt',
        'Weather, ATC restrictions, security alerts, natural disasters and political instability fall under the DGCA exemption. A refund of an unused ticket, or the meals a long wait calls for, can still be due.'));
    }

    if (event === 'delayed') {
      var d = parseFloat($('fltDelay').value), need = mealDelay(block);
      var night = stateOf('fltNight', 'data-night') === 'yes';
      out.push(d >= need
        ? verdict('ok', 'Meals and refreshments are due', 'Your delay is ' + d + ' hours against a ' + need + '-hour trigger for this flight time. The DGCA rule sets no rupee value — it is “in relation to the waiting time”.')
        : verdict('bad', 'Below the meal trigger', 'For this flight time refreshments start at ' + need + ' hours of delay; you reported ' + d + ' hours.'));
      if (d > 6) out.push(verdict('ok', 'You may take an alternate flight or a full refund', 'Past 6 hours from the scheduled departure you choose: travel on the alternate the airline gives you, or take a full refund of the ticket.'));
      if (d > 24 || (d > 6 && night)) out.push(verdict('ok', 'Hotel and transfers are due', 'Beyond 24 hours of total delay — or beyond 6 hours when the flight was scheduled between 20:00 and 03:00 — the airline must provide hotel accommodation and transfers.'));
    }

    if (event === 'cancelled') {
      var notice = stateOf('fltNotice', 'data-notice');
      var amt = cancelComp(block);
      if (notice === 'early' && !force) {
        out.push(verdict('ok', 'No compensation, but a refund or alternate flight is due', 'Told two weeks or more ahead, the airline owes you the choice of an alternate flight or a full refund — not the statutory compensation.'));
      } else if (!force) {
        var capped = isNaN(fare) ? amt : Math.min(amt, fare);
        out.push(verdict('ok', 'Compensation of ' + money(capped) + ' plus a full refund',
          'Cancellation without two weeks’ notice: ₹' + amt.toLocaleString('en-IN') + ' by flight time' +
          (isNaN(fare) ? ' — or the basic fare plus fuel charge, whichever is less (enter the fare to see the exact figure).' : ', capped at your basic fare plus fuel charge.') +
          ' The refund goes back within 7 days to a card, or 14 working days through an agent.'));
      }
      out.push(verdict('ok', 'Refund timelines', 'Card: 7 days. Cash at the airline office: immediately. Agent or portal: 14 working days, and the airline carries the onus. Taxes and airport charges are refunded even on a non-refundable basic fare.'));
    }

    if (event === 'denied') {
      var alt = stateOf('fltAlternate', 'data-alt') || '1';
      if (alt === '1') out.push(verdict('ok', 'No compensation if you fly within the hour', 'An alternate departing within one hour of the original — and arriving at a comparable time — closes the claim.'));
      else {
        var pct = alt === '24' ? 200 : 400, capv = alt === '24' ? 10000 : 20000;
        var base = isNaN(fare) ? null : Math.min(fare * pct / 100, capv);
        out.push(verdict('ok', 'Compensation ' + (base ? money(base) : 'up to ' + money(capv)),
          alt === '24'
            ? 'Denied boarding with an alternate within 24 hours: 200% of the basic fare plus fuel charge, capped at ₹10,000.'
            : 'Denied boarding with an alternate later than 24 hours — or no alternate at all: 400% of the basic fare plus fuel charge, capped at ₹20,000' + (alt === 'none' ? ', plus a full refund.' : '.')));
      }
      out.push(verdict('ok', 'They must ask for volunteers first', 'The airline has to call for volunteers before denying anyone boarding, and pay the agreed benefit in cash, by transfer, or by voucher only if you sign for it.'));
    }

    if (event === 'downgrade') {
      out.push(isNaN(fare)
        ? verdict('warn', '75% of the ticket cost, including taxes', 'Enter the total ticket cost to see the refund figure. The DGCA rule refunds 75% of what you paid when you are carried in a lower class on a domestic flight.')
        : verdict('ok', money(fare * 0.75) + ' back', 'Moved to a lower class on a domestic flight: 75% of the total ticket cost, taxes included.'));
    }

    out.push('<p class="flt-note">Complain to the airline in writing first; if it is not settled, escalate to <a href="https://airsewa.gov.in/" target="_blank" rel="noopener">AirSewa</a>.</p>');
    box.innerHTML = out.join('');
  }

  /* ---------- timeline ---------- */
  function computeTimeline() {
    var box = $('fltTimelineResult'), v = $('fltDepTime').value;
    var dep = new Date(v);
    if (!v || isNaN(dep)) { box.innerHTML = ''; return; }
    var intl = $('fltTrip').value === 'intl';
    var arriveEarly = intl ? 180 : 120, boardAt = 40, gateClose = intl ? 30 : 20;
    var travel = parseFloat($('fltToAirport').value);
    var at = function (m) { var d = new Date(dep.getTime() - m * 60000); return hhmm(d); };
    var list = [
      ['At the terminal by', at(arriveEarly), (intl ? '3 hours' : '2 hours') + ' before'],
      ['Check-in counters close', at(intl ? 75 : 60), 'common airline window'],
      ['Boarding starts', at(boardAt), 'about 40 minutes before'],
      ['Gate closes', at(gateClose), (intl ? '30' : '20') + ' minutes before'],
      ['Take off', hhmm(dep), 'scheduled']
    ];
    if (!isNaN(travel)) list.unshift(['Leave home by', at(arriveEarly + travel), travel + ' minutes to the airport']);
    box.innerHTML = tiles(list.map(function (t) { return [t[1], t[0] + ' · ' + t[2]]; })) +
      '<p class="flt-note">Planning windows, not rules — your airline’s check-in screen sets the binding times.</p>';
  }

  /* ---------- layover ---------- */
  function computeLayover() {
    var box = $('fltLayoverResult'), a = $('fltArrAt').value, b = $('fltDepNext').value;
    if (!a || !b) { box.innerHTML = ''; return; }
    function mins(t) { var p = t.split(':'); return (+p[0]) * 60 + (+p[1]); }
    var gap = mins(b) - mins(a) + (($('fltNextDay').value === '1') ? 1440 : 0);
    if (gap < 0) gap += 1440;
    var transfer = parseInt($('fltTerminalChange').value, 10) || 0;
    var usable = gap - 25 - 20 - transfer;
    var cls = usable < 30 ? 'bad' : usable < 45 ? 'warn' : 'ok';
    var head = usable < 30 ? 'This connection usually fails' : usable < 45 ? 'Tight — only on one ticket' : 'Comfortable';
    box.innerHTML = verdict(cls, head,
      'You have ' + Math.floor(gap / 60) + 'h ' + pad(gap % 60) + 'm between landing and departure. After leaving the aircraft, reaching the gate before it closes' +
      (transfer ? ' and the ' + transfer + '-minute terminal change' : '') + ', about ' + Math.max(0, usable) + ' minutes are free.') +
      tiles([[Math.floor(gap / 60) + 'h ' + pad(gap % 60) + 'm', 'Gate-to-gate gap'], [Math.max(0, usable) + ' min', 'Usable after buffers']]);
  }

  /* ---------- baggage ---------- */
  function computeBag() {
    var box = $('fltBagResult'), w = parseFloat($('fltBagKg').value);
    var unit = $('fltBagUnit').value, limit = parseFloat($('fltBagLimit').value);
    if (isNaN(w)) { box.innerHTML = ''; return; }
    var kg = unit === 'lb' ? w * 0.45359237 : w;
    var pieces = Math.max(1, parseInt($('fltBagPieces').value, 10) || 1);
    var out = tiles([
      [kg.toFixed(1) + ' kg', 'Converted weight'],
      [(kg * 2.20462).toFixed(1) + ' lb', 'In pounds'],
      [(kg / pieces).toFixed(1) + ' kg', 'Average per bag']
    ]);
    if (!isNaN(limit) && limit > 0) {
      var over = kg - limit;
      out += over > 0
        ? verdict('bad', 'Over by ' + over.toFixed(1) + ' kg', 'Excess baggage is charged per kilogram and the rate is the airline’s — check it before the airport; it is always cheaper online than at the counter.')
        : verdict('ok', 'Within your ' + limit + ' kg allowance', (limit - kg).toFixed(1) + ' kg spare. Cabin and checked limits are counted separately.');
    }
    box.innerHTML = out;
  }

  /* ---------- duty-free ---------- */
  function computeDuty() {
    var box = $('fltDutyResult'), allowance = parseInt($('fltWho').value, 10) || 0;
    var goods = parseFloat($('fltGoods').value) || 0;
    var booze = parseFloat($('fltBooze').value) || 0;
    var cigs = parseFloat($('fltCigs').value) || 0;
    var laptops = parseFloat($('fltLaptops').value) || 0;
    var taxable = Math.max(0, goods - allowance);
    var duty = taxable * 0.35;
    var notes = [];
    if (booze > 2) notes.push('Liquor above 2 litres is outside the allowance.');
    if (cigs > 100) notes.push('Cigarettes above 100 sticks (or 25 cigars / 125 g) are outside the allowance.');
    if (laptops > 1) notes.push('Only one new laptop is covered.');
    box.innerHTML = tiles([
      [money(allowance), 'Free allowance'],
      [money(taxable), 'Value above allowance'],
      [duty ? money(duty) : '₹0', 'Duty at 35%'],
      [booze ? booze + ' L' : '—', 'Liquor declared'],
      [cigs ? cigs : '—', 'Cigarettes']
    ]) + (notes.length ? verdict('warn', 'Outside the allowance', notes.join(' ')) : verdict('ok', 'Inside the free allowance', 'Nothing to declare on these figures — jewellery, bullion and restricted goods follow separate rules.')) +
      '<p class="flt-note">Planner only: customs decides on the day, and a declaration is expected for anything valuable.</p>';
  }

  /* ---------- jet lag ---------- */
  function computeLag() {
    var box = $('fltLagResult'), a = cb.lagFrom.get(), b = cb.lagTo.get();
    var dep = new Date($('fltLagDep').value), hrs = parseFloat($('fltLagHours').value);
    if (!a || !b || isNaN(dep) || isNaN(hrs)) { box.innerHTML = ''; return; }
    var depUtc = wallToUtc(dep.getFullYear(), dep.getMonth() + 1, dep.getDate(), dep.getHours(), dep.getMinutes(), a.tz);
    var arrUtc = new Date(depUtc.getTime() + hrs * 3600000);
    var arrWall = tzParts(arrUtc, b.tz);
    var shift = (tzOffsetMs(arrUtc, b.tz) - tzOffsetMs(arrUtc, a.tz)) / 3600000;
    var bodyClock = new Date(depUtc.getTime() + hrs * 3600000);
    var bodyWall = tzParts(bodyClock, a.tz);
    var dir = shift > 0 ? 'east' : shift < 0 ? 'west' : 'none';
    var days = Math.ceil(Math.abs(shift) / (dir === 'east' ? 1 : 1.5));
    box.innerHTML = tiles([
      [pad(arrWall.h) + ':' + pad(arrWall.mi), 'Landing, local at ' + b.code],
      [(shift >= 0 ? '+' : '−') + Math.abs(shift).toFixed(Math.abs(shift) % 1 ? 1 : 0) + 'h', 'Clock shift'],
      [pad(bodyWall.h) + ':' + pad(bodyWall.mi), 'Your body clock says'],
      [dir === 'none' ? 'None' : '~' + days + ' day' + (days === 1 ? '' : 's'), 'To settle']
    ]) + verdict('ok', dir === 'none' ? 'No jet lag to plan for' : 'Flying ' + dir,
      dir === 'none'
        ? 'Same time zone — only the flight itself will tire you.'
        : dir === 'east'
          ? 'Chase the morning: get bright daylight early at ' + b.city + ', keep meals on local time, and expect the first two nights to be light.'
          : 'Stay up with the evening: late-afternoon light at ' + b.city + ' helps you stretch the day, and wake a little earlier each morning.');
  }

  /* ---------- wiring ---------- */
  function tabs(root) {
    if (!root) return;
    var btns = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    function select(b) {
      btns.forEach(function (x) {
        var on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-selected', on);
        x.tabIndex = on ? 0 : -1;
        var pan = $(x.getAttribute('aria-controls'));
        if (pan) { pan.hidden = !on; pan.classList.toggle('is-on', on); }
      });
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[role="tab"]') : null;
      if (b && root.contains(b)) select(b);
    });
    root.addEventListener('keydown', function (e) {
      var i = btns.indexOf(document.activeElement);
      if (i < 0) return;
      var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : -1;
      if (n < 0) return;
      e.preventDefault();
      var b = btns[(n + btns.length) % btns.length];
      b.focus();
      select(b);
    });
  }

  function init() {
    var desk = $('fltDesk');
    if (!desk) return;
    tabs(desk.querySelector('.flt-tabs'));
    tabs($('fltTools').querySelector('.flt-tabs'));

    airlineHints();
    $('fltNo').addEventListener('input', renderStatus);
    $('fltStatusResult').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-flight]') : null;
      if (!b) return;
      $('fltNo').value = b.getAttribute('data-flight');
      renderStatus();
    });
    renderStatus();

    function showAirport(a) {
      $('fltAirportResult').innerHTML = a ? airportCard(a) : '';
      $('fltAirportScope').hidden = !!a;
    }

    cb.airport = combobox('fltAirport', 'fltAirportList', showAirport);

    cb.from = combobox('fltFrom', 'fltFromList', renderRoute);
    cb.to = combobox('fltTo', 'fltToList', renderRoute);
    $('fltSwap').addEventListener('click', function () {
      var a = cb.from.get(), b = cb.to.get(), ia = $('fltFrom'), ib = $('fltTo');
      ia.value = b ? b.code + ' · ' + (b.city || b.name) : '';
      ib.value = a ? a.code + ' · ' + (a.city || a.name) : '';
      renderRoute();
    });
    $('fltDepAt').addEventListener('input', renderRoute);

    /* the row's primary button re-runs the panel's own compute step (every panel also
       updates as you type; the button is how the Train row works, so Bus and Flight match) */
    function onFly(sel, fn) {
      var f = desk.querySelector(sel);
      if (f) f.addEventListener('submit', function (e) { e.preventDefault(); fn(); });
    }
    onFly('[data-flt-status]', function () { renderStatus(); $('fltStatusResult').scrollIntoView({ block: 'nearest' }); });
    onFly('[data-flt-airport]', function () {
      var a = cb.airport.get();
      showAirport(a);
      if (!a) $('fltAirport').focus();
    });
    onFly('[data-flt-route]', function () { renderRoute(); $('fltRouteResult').scrollIntoView({ block: 'nearest' }); });

    Array.prototype.forEach.call(desk.querySelectorAll('.trvg-chip[data-flt-from]'), function (chip) {
      chip.addEventListener('click', function () {
        ensureIndia().then(function () {
          cb.from.set(chip.getAttribute('data-flt-from'));
          cb.to.set(chip.getAttribute('data-flt-to'));
          renderRoute();
        });
      });
    });

    cb.lagFrom = combobox('fltLagFrom', 'fltLagFromList', computeLag);
    cb.lagTo = combobox('fltLagTo', 'fltLagToList', computeLag);
    ['fltLagDep', 'fltLagHours'].forEach(function (id) { $(id).addEventListener('input', computeLag); });

    ['fltRightsEvent', 'fltAlternate', 'fltForce', 'fltNight', 'fltNotice'].forEach(function (id) { pressGroup(id, 'data-event'); });
    $('fltBlock').addEventListener('change', computeRights);
    $('fltDelay').addEventListener('change', computeRights);
    $('fltFare').addEventListener('input', computeRights);

    ['fltDepTime', 'fltTrip', 'fltToAirport'].forEach(function (id) { $(id).addEventListener('input', computeTimeline); $(id).addEventListener('change', computeTimeline); });
    ['fltArrAt', 'fltDepNext', 'fltTerminalChange', 'fltNextDay'].forEach(function (id) { $(id).addEventListener('input', computeLayover); $(id).addEventListener('change', computeLayover); });
    ['fltBagKg', 'fltBagUnit', 'fltBagLimit', 'fltBagPieces'].forEach(function (id) { $(id).addEventListener('input', computeBag); $(id).addEventListener('change', computeBag); });
    ['fltWho', 'fltGoods', 'fltBooze', 'fltCigs', 'fltLaptops'].forEach(function (id) { $(id).addEventListener('input', computeDuty); $(id).addEventListener('change', computeDuty); });

    ensureIndia().then(function () { ensureAirlines(); });
    computeRights();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* ---------- self-check (?fltTest=1) ---------- */
  if (/[?&]fltTest=1/.test(location.search)) {
    var fails = [];
    function eq(name, got, want) { if (String(got) !== String(want)) fails.push(name + ': got ' + got + ' want ' + want); }
    eq('parse 6E 2345', JSON.stringify(parseFlight('6E 2345')), '{"code":"6E","num":"2345"}');
    eq('parse ai101', JSON.stringify(parseFlight('ai101')), '{"code":"AI","num":"101"}');
    eq('parse rejects 10123', parseFlight('10123'), 'null');
    eq('parse rejects empty', parseFlight('  '), 'null');
    eq('DEL-BOM km', Math.round(distanceKm({ lat: 28.567, lon: 77.103 }, { lat: 19.089, lon: 72.868 })), 1138);
    eq('est minutes', estMinutes(1138), 125);
    eq('cancel comp >2h', cancelComp('3'), 10000);
    eq('meal trigger 2-5h', mealDelay('3'), 3);
    eq('ist offset', tzOffsetMs(new Date('2026-12-21T00:00:00Z'), 'Asia/Calcutta') / 60000, 330);
    eq('wall->utc IST', wallToUtc(2026, 12, 21, 5, 30, 'Asia/Calcutta').toISOString(), '2026-12-21T00:00:00.000Z');
    eq('utc->wall IST', pad(utcToWall(new Date('2026-12-21T00:00:00Z'), 'Asia/Calcutta').getUTCHours()), '05');
    if (fails.length) console.error('[fltTest] FAIL', fails); else console.log('[fltTest] all checks passed');
  }
})();
