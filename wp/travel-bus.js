/* SaralHelp bus section (travel-bus.v6.js) — page /travel/ #bus.
   Find buses = live AbhiBus search (public MCP endpoint, no key, no backend).
   Every other tool computes in the browser from values the traveller enters; the only
   published rules used are the free-cancellation windows on redBus, the GST treatment
   of AC vs non-AC bus tickets (CBIC 11/2017-CT(Rate) No.8(ii); GST Council 56th meeting
   FAQ Q58) and NHAI's 1033 line. Checked 21 Dec 2026 — spec: docs/superpowers/specs/2026-12-21-bus-tools.md. */
(function () {
  'use strict';

  var MCP = 'https://www.abhibus.com/mcp';

  /* ================= pure helpers (also run under node) ================= */

  /* Normalise an MCP search_buses markdown reply into rows. Never throws. */
  function parseSearch(text) {
    var out = { ok: false, route: '', date: '', count: null, fromPrice: null, rows: [], filters: [], hasMore: false, note: '', unknown: false };
    if (!text || typeof text !== 'string') return out;
    var cut = text.indexOf('[assistant notes');
    var body = cut >= 0 ? text.slice(0, cut) : text;
    var lines = body.split(/\r?\n/);
    var refs = {};
    var i, m;
    /* busRefs sit under the "assistant notes" line; they are used for booking links only, never shown */
    var refLines = text.match(/option\s+(\d+)\s+busRef:\s*(\S+)/g) || [];
    for (i = 0; i < refLines.length; i++) {
      m = /option\s+(\d+)\s+busRef:\s*(\S+)/.exec(refLines[i]);
      if (m) refs[m[1]] = m[2];
    }
    for (i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!out.route && /^###\s+/.test(line)) out.route = line.replace(/^###\s+/, '').trim();
      if (!out.date && /^\w{3},\s+\d{1,2}\s+\w{3}\s+\d{4}/.test(line)) out.date = line.split('·')[0].trim();
      if (out.count === null && /\bbuses\b/.test(line)) {
        var c = /(\d[\d,]*)\s+buses/.exec(line);
        if (c) out.count = Number(c[1].replace(/,/g, ''));
        var p = /from\s*\*?\*?₹\s*([\d,]+)/.exec(line);
        if (p) out.fromPrice = Number(p[1].replace(/,/g, ''));
      }
      if (/^Filters:/.test(line)) {
        var fm = line.match(/`([^`]+?)\(\s*(\d+)\s*\)`/g) || [];
        for (var k = 0; k < fm.length; k++) {
          var one = /^`(.+?)\(\s*(\d+)\s*\)`$/.exec(fm[k]);
          if (one) out.filters.push({ label: one[1].trim(), count: Number(one[2]) });
        }
      }
      if (/\bfor the next\s+\d+|say\s+"more"/i.test(line)) out.hasMore = true;
    }
    for (i = 0; i < lines.length; i++) {
      var row = lines[i].trim();
      if (row.charAt(0) !== '|') continue;
      var cells = row.split('|').map(function (s) { return s.trim(); }).filter(function (s, idx, arr) {
        return !(idx === 0 && s === '') && !(idx === arr.length - 1 && s === '');
      });
      if (cells.length < 4 || /^#?$/.test(cells[0]) || /^-+$/.test(cells[1])) continue;
      var times = /(\d{1,2}:\d{2}\s*[AP]M)\s*(?:→|-|to)\s*(\d{1,2}:\d{2}\s*[AP]M)/.exec(cells[1].replace(/\*/g, ''));
      if (!times) continue;
      var busBits = cells[2].replace(/\*\*/g, '').split('·').map(function (s) { return s.trim(); });
      var rating = '';
      var type = [];
      for (var b = 1; b < busBits.length; b++) {
        var star = /^★\s*([\d.]+)$/.exec(busBits[b]);
        if (star) rating = star[1]; else if (busBits[b]) type.push(busBits[b]);
      }
      var fare = /₹\s*([\d,]+)/.exec(cells[3].replace(/\*/g, ''));
      var n = Number(String(cells[0]).replace(/[^\d]/g, ''));
      out.rows.push({
        n: n,
        dep: times[1], arr: times[2],
        operator: busBits[0], type: type.join(' · '), rating: rating,
        fare: fare ? Number(fare[1].replace(/,/g, '')) : null,
        href: refs[String(n)] ? bookHref(refs[String(n)]) : ''
      });
    }
    if (!out.rows.length) {
      /* AbhiBus's reply is written for an assistant ("**Shall I try another date?**", "I could not
         find a city called ..."). Keep only its first factual sentence; we write the rest. */
      var fact = body.replace(/\*\*|__|\*/g, '').replace(/\s+/g, ' ').trim();
      out.unknown = /no city|find a city|could not find/i.test(fact);
      var end = fact.indexOf('?');
      out.note = (end > 0 ? fact.slice(0, end) : fact).replace(/[.,;\s]+$/, '');
      out.note = out.note.replace(/^I\s+(?:could not|couldn't|cannot|can't)\s+find\s+/i,
        'AbhiBus lists no ').replace(/^I\s+/i, '');
    }
    out.ok = out.rows.length > 0;
    return out;
  }

  /* "5:00 PM" -> { h: '5:00', ap: 'PM' } (null when the reply has something else) */
  function clockParts(t) {
    var m = /^(\d{1,2}:\d{2})\s*([AP]M)$/i.exec(String(t || '').replace(/\s+/g, ' ').trim());
    return m ? { h: m[1], ap: m[2].toUpperCase() } : null;
  }
  function minutesOf(t) {
    var p = clockParts(t);
    if (!p) return null;
    var hm = p.h.split(':');
    return (Number(hm[0]) % 12 + (p.ap === 'PM' ? 12 : 0)) * 60 + Number(hm[1]);
  }
  /* Clock difference between the two times on the ticket. A bus that lands at an earlier
     clock time than it left has crossed midnight: that is a day, not a guess. */
  function trip(dep, arr) {
    var a = minutesOf(dep), b = minutesOf(arr);
    if (a === null || b === null) return null;
    var d = b - a;
    if (d < 0) d += 1440;
    return { day: b < a ? 1 : 0, text: Math.floor(d / 60) + 'h' + (d % 60 ? ' ' + (d % 60) + 'm' : '') };
  }
  /* AbhiBus's own words: "Bharat Benz AC Sleeper (2 + 1)". The coach make stays one
     chip ("Bharat Benz"); amenities and layout follow it. */
  var TAG_CUE = /^(non-?ac|ac|sleeper|seater|semi-?sleeper|recliner|pushback)$/i;
  function tagsOf(type) {
    var make = [], cues = [], layout = [];
    String(type || '')
      .replace(/\(([^)]*)\)/g, function (m, inner) { layout.push(inner.replace(/\s*\+\s*/g, '+')); return ' '; })
      .split(/\s+/).filter(Boolean)
      .forEach(function (w) { (TAG_CUE.test(w) ? cues : make).push(w); });
    return (make.length ? [make.join(' ')] : []).concat(cues, layout).slice(0, 4);
  }

  /* busRef "srcId/Src City/dstId/Dst City/YYYY-MM-DD/serviceId" -> AbhiBus search URL */
  function bookHref(ref) {
    var p = String(ref || '').split('/');
    if (p.length < 6) return '';
    var d = p[4].split('-');
    if (d.length !== 3) return '';
    return 'https://www.abhibus.com/bus_search/' + encodeURIComponent(p[1]) + '/' + p[0] + '/' +
      encodeURIComponent(p[3]) + '/' + p[2] + '/' + d[2] + '-' + d[1] + '-' + d[0] + '/O';
  }

  /* "Filters: AC (346) Non-AC (218) ..." chip label -> search_buses argument patch */
  function chipArgs(label) {
    var l = String(label || '').toLowerCase();
    if (l === 'ac') return { ac: true };
    if (l === 'non-ac') return { ac: false };
    if (l === 'sleeper') return { seatType: 'sleeper' };
    if (l === 'seater') return { seatType: 'seater' };
    if (l.indexOf('offer') === 0) return { offers: true };
    if (l.indexOf('government') === 0) return { operatorType: 'government' };
    if (l.indexOf('private') === 0) return { operatorType: 'private' };
    if (l.indexOf('toilet') === 0) return { amenities: ['Toilet'] };
    if (l.indexOf('women') === 0) return { womenSeats: true };
    if (l.indexOf('brand new') === 0) return { newBus: true };
    if (l.indexOf('assured') === 0) return { assured: true };
    if (l.indexOf('live') === 0) return { liveTracking: true };
    return null;
  }

  /* Free-cancellation planner. windowH: 6 or 12, or null when the ticket's own cut-off is used. */
  function refundPlan(depISO, depHHMM, fare, windowH, ownHours, ownPct) {
    var dep = combine(depISO, depHHMM);
    if (!dep) return { error: 'Pick the departure date and time from your ticket.' };
    var fareN = Number(fare);
    if (!isFinite(fareN) || fareN <= 0) return { error: 'Enter the fare you paid in ₹.' };
    var plan = { dep: dep, fare: fareN, windows: [] };
    if (windowH) {
      var w = Number(windowH);
      plan.cutoff = new Date(dep.getTime() - w * 3600000);
      plan.refund = Math.round(fareN * 100) / 100;
      plan.label = 'Full fare back if you cancel by ' + clock(plan.cutoff) + ', ' + w + ' h before departure.';
      plan.windows.push({ hours: w, at: plan.cutoff, pct: 100 });
    } else {
      var hrs = Number(ownHours), pct = Number(ownPct);
      if (!isFinite(hrs) || hrs < 0) return { error: 'Enter the cut-off from your ticket, in hours before departure.' };
      if (!isFinite(pct) || pct < 0 || pct > 100) return { error: 'Enter the refund percentage your ticket shows (0–100).' };
      plan.cutoff = new Date(dep.getTime() - hrs * 3600000);
      plan.refund = Math.round(fareN * pct) / 100;
      plan.label = pct + '% of the fare if you cancel before ' + clock(plan.cutoff) + '.';
      plan.windows.push({ hours: hrs, at: plan.cutoff, pct: pct });
    }
    plan.now = new Date();
    plan.hoursLeft = Math.round((plan.cutoff.getTime() - plan.now.getTime()) / 36000) / 100;
    plan.missed = plan.cutoff.getTime() < plan.now.getTime();
    return plan;
  }

  /* Boarding planner: leave-by / reach-by clocks from the departure moment. */
  function boardingPlan(depISO, depHHMM, minutesToStop, bufferMin) {
    var dep = combine(depISO, depHHMM);
    if (!dep) return { error: 'Pick the departure date and time from your ticket.' };
    var travel = Number(minutesToStop), buffer = Number(bufferMin);
    if (!isFinite(travel) || travel < 0) return { error: 'Enter the minutes it takes you to reach the boarding point.' };
    if (!isFinite(buffer) || buffer < 0) return { error: 'Enter a buffer in minutes (0 or more).' };
    var reach = new Date(dep.getTime() - buffer * 60000);
    var leave = new Date(reach.getTime() - travel * 60000);
    return {
      dep: dep, reach: reach, leave: leave, buffer: buffer, travel: travel,
      minutesLeft: Math.round((leave.getTime() - Date.now()) / 60000)
    };
  }

  /* Trip cost: GST 5% on AC bus tickets, exempt on non-AC (CBIC 11/2017-CT(Rate) No.8(ii)). */
  function tripCost(fare, seats, ac, fee, roundTrip) {
    var f = Number(fare), s = Number(seats), x = Number(fee || 0);
    if (!isFinite(f) || f <= 0) return { error: 'Enter the fare per seat in ₹.' };
    if (!isFinite(s) || s < 1 || s % 1 !== 0) return { error: 'Enter the number of travellers (a whole number of 1 or more).' };
    if (!isFinite(x) || x < 0) return { error: 'Enter the booking fee in ₹ (0 if none).' };
    var legs = roundTrip ? 2 : 1;
    var base = f * s * legs;
    var gst = ac ? base * 0.05 : 0;
    var total = base + gst + x;
    return {
      base: round2(base), gst: round2(gst), fee: round2(x), total: round2(total),
      perHead: round2(total / s), legs: legs, seats: s
    };
  }

  /* Solar position (NOAA short form). Returns azimuth/altitude in degrees. */
  function sunPos(ms, lat, lon) {
    var rad = Math.PI / 180;
    var JD = ms / 86400000 + 2440587.5;
    var T = (JD - 2451545.0) / 36525;
    var L0 = mod360(280.46646 + T * (36000.76983 + 0.0003032 * T));
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
    var C = Math.sin(M * rad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
      Math.sin(2 * M * rad) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * rad) * 0.000289;
    var omega = 125.04 - 1934.136 * T;
    var lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * rad);
    var eps = eps0 + 0.00256 * Math.cos(omega * rad);
    var dec = Math.asin(Math.sin(eps * rad) * Math.sin(lambda * rad)) / rad;
    var y = Math.pow(Math.tan(eps * rad / 2), 2);
    var eqTime = 4 / rad * (y * Math.sin(2 * L0 * rad) - 2 * e * Math.sin(M * rad) +
      4 * e * y * Math.sin(M * rad) * Math.cos(2 * L0 * rad) -
      0.5 * y * y * Math.sin(4 * L0 * rad) - 1.25 * e * e * Math.sin(2 * M * rad));
    var minutesUTC = (ms / 60000) % 1440;
    var lst = mod360((minutesUTC + eqTime + 4 * lon) / 4) * 4;
    var ha = lst / 4 - 180;
    var zen = Math.acos(Math.sin(lat * rad) * Math.sin(dec * rad) +
      Math.cos(lat * rad) * Math.cos(dec * rad) * Math.cos(ha * rad)) / rad;
    var az = Math.atan2(Math.sin(ha * rad), Math.cos(ha * rad) * Math.sin(lat * rad) -
      Math.tan(dec * rad) * Math.cos(lat * rad)) / rad + 180;
    return { azimuth: mod360(az), altitude: 90 - zen };
  }

  /* Great-circle initial bearing, degrees clockwise from north. */
  function bearing(lat1, lon1, lat2, lon2) {
    var rad = Math.PI / 180;
    var dLon = (lon2 - lon1) * rad;
    var y = Math.sin(dLon) * Math.cos(lat2 * rad);
    var x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos(dLon);
    return mod360(Math.atan2(y, x) / rad);
  }

  /* Sun side of the coach: 'right' | 'left' | 'ahead' | 'behind' | 'night' */
  function sunSide(azimuth, heading, altitude) {
    if (altitude < 1) return { side: 'night', rel: 0 };
    var rel = ((azimuth - heading + 540) % 360) - 180;
    var abs = Math.abs(rel);
    var side = abs < 25 ? 'ahead' : abs > 155 ? 'behind' : rel > 0 ? 'right' : 'left';
    return { side: side, rel: Math.round(rel) };
  }

  /* Seat plan for the three common Indian layouts. */
  var LAYOUTS = {
    '2+2': { cols: 4, aisle: 2, rows: 10, decks: ['Lower'], berth: false },
    '2+1': { cols: 3, aisle: 2, rows: 6, decks: ['Lower', 'Upper'], berth: true },
    '1+1': { cols: 2, aisle: 1, rows: 6, decks: ['Lower', 'Upper'], berth: true }
  };

  function seatPlan(layoutKey, deck) {
    var L = LAYOUTS[layoutKey] || LAYOUTS['2+2'];
    var isUpper = L.decks.indexOf('Upper') >= 0 && deck === 'Upper';
    var rows = [], n = 0;
    for (var r = 0; r < L.rows; r++) {
      var row = [];
      for (var c = 0; c < L.cols; c++) {
        n += 1;
        var leftHalf = c < L.aisle;
        var window = (c === 0) || (c === L.cols - 1);
        row.push({
          label: String(n) + (L.berth ? (isUpper ? 'U' : 'L') : ''),
          row: r + 1,
          pos: window ? 'window' : 'aisle',
          side: leftHalf ? 'left' : 'right',
          deck: isUpper ? 'Upper' : (L.berth ? 'Lower' : 'Seater')
        });
      }
      rows.push(row);
    }
    return { layout: layoutKey, berth: L.berth, cols: L.cols, aisle: L.aisle, deck: isUpper ? 'Upper' : (L.berth ? 'Lower' : 'Seater'), rows: rows };
  }

  function seatNotes(seat, plan) {
    var out = [];
    if (plan.berth) {
      out.push(seat.deck === 'Upper' ? 'Upper berth: quieter, needs a climb, less headroom.' : 'Lower berth: easier to reach and you can sit upright.');
      out.push('Window-louvre berth: the sun and the road view both land here.');
    } else {
      out.push(seat.pos === 'window'
        ? 'Window seat: light and air, but you are boxed in until the aisle clears.'
        : 'Aisle seat: easiest to get out at a halt, but people brush past you.');
    }
    if (!plan.berth && seat.row === LAYOUTS[plan.layout].rows) out.push('Back row: usually the hardest ride and often no recline.');
    if (plan.berth && seat.row === LAYOUTS[plan.layout].rows) out.push('Last bay: furthest from the door, quietest on the berth deck.');
    if (plan.layout === '2+1' || plan.layout === '1+1') out.push('Layout has single berths, so one side of the aisle has no neighbour.');
    return out;
  }

  /* ================= small utilities ================= */
  function mod360(v) { return ((v % 360) + 360) % 360; }
  function round2(v) { return Math.round(v * 100) / 100; }
  function inr(v) { return '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dayName(d) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]; }
  function combine(iso, hhmm) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    var t = /^(\d{2}):(\d{2})/.exec(String(hhmm || ''));
    if (!m || !t) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], +t[1], +t[2], 0, 0);
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return d;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Photon writes some names with diacritics ("Rāe Bareli"); AbhiBus looks places up by their
     ordinary English spelling, so fold them back before the name leaves the page. */
  function plain(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseSearch: parseSearch, bookHref: bookHref, chipArgs: chipArgs, refundPlan: refundPlan, boardingPlan: boardingPlan, tripCost: tripCost, sunPos: sunPos, bearing: bearing, sunSide: sunSide, seatPlan: seatPlan, seatNotes: seatNotes, LAYOUTS: LAYOUTS };
  }
  if (typeof document === 'undefined') return;

  /* ================= browser wiring ================= */

  var root = document.querySelector('#bus [data-shb]');
  if (!root) return;
  var section = document.getElementById('bus');

  var CITIES = [
    ['Agartala', 23.83, 91.28], ['Agra', 27.18, 78.02], ['Ahmedabad', 23.02, 72.57], ['Aizawl', 23.73, 92.72],
    ['Amritsar', 31.63, 74.87], ['Bengaluru', 12.97, 77.59], ['Bhopal', 23.26, 77.41], ['Bhubaneswar', 20.30, 85.82],
    ['Chandigarh', 30.73, 76.78], ['Chennai', 13.08, 80.27], ['Coimbatore', 11.02, 76.96], ['Cuttack', 20.46, 85.88],
    ['Dehradun', 30.32, 78.03], ['Delhi', 28.61, 77.21], ['Dhanbad', 23.80, 86.43], ['Dharamshala', 32.22, 76.32],
    ['Goa (Panaji)', 15.50, 73.83], ['Guwahati', 26.14, 91.74], ['Gwalior', 26.22, 78.18], ['Hyderabad', 17.39, 78.49],
    ['Indore', 22.72, 75.86], ['Jaipur', 26.91, 75.79], ['Jodhpur', 26.29, 73.02], ['Kanpur', 26.45, 80.33],
    ['Kochi', 9.93, 76.27], ['Kolkata', 22.57, 88.36], ['Kota', 25.21, 75.86], ['Lucknow', 26.85, 80.95],
    ['Ludhiana', 30.90, 75.86], ['Madurai', 9.93, 78.12], ['Mangaluru', 12.91, 74.86], ['Mumbai', 19.08, 72.88],
    ['Mysuru', 12.30, 76.64], ['Nagpur', 21.15, 79.09], ['Nashik', 20.00, 73.79], ['Patna', 25.59, 85.14],
    ['Puducherry', 11.94, 79.83], ['Pune', 18.52, 73.86], ['Raipur', 21.25, 81.63], ['Rajkot', 22.30, 70.80],
    ['Ranchi', 23.34, 85.31], ['Shillong', 25.58, 91.89], ['Shimla', 31.10, 77.17], ['Siliguri', 26.73, 88.40],
    ['Surat', 21.17, 72.83], ['Thiruvananthapuram', 8.52, 76.94], ['Tirupati', 13.63, 79.42], ['Udaipur', 24.58, 73.71],
    ['Vadodara', 22.31, 73.18], ['Varanasi', 25.32, 82.97], ['Vijayawada', 16.51, 80.65], ['Visakhapatnam', 17.69, 83.22]
  ];

  /* ---- tabs (APG: arrow keys, Home/End) ---- */
  var tabs = [].slice.call(root.querySelectorAll('.shb-tab'));
  var pill = root.querySelector('.shb-pill');
  function movePill() {
    if (!pill) return;
    var on = root.querySelector('.shb-tab.is-on');
    if (!on || !on.offsetWidth) { pill.style.opacity = '0'; return; }
    pill.style.opacity = '';
    pill.style.width = on.offsetWidth + 'px';
    pill.style.transform = 'translateX(' + on.offsetLeft + 'px)';
  }
  root.classList.add('shb-js');
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var pan = document.getElementById(t.getAttribute('aria-controls'));
      if (pan) { pan.hidden = !on; pan.classList.toggle('is-on', on); }
    });
    movePill();
    if (focus) tab.focus();
  }
  movePill();
  window.addEventListener('resize', movePill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);
  tabs.forEach(function (t, idx) {
    t.addEventListener('click', function () { selectTab(t); });
    t.addEventListener('keydown', function (e) {
      var go = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') go = 0;
      else if (e.key === 'End') go = tabs.length - 1;
      if (go > -1) { e.preventDefault(); selectTab(tabs[go], true); }
    });
  });

  /* ---- From / To: any place in India ------------------------------------------------
     Photon (OpenStreetMap) through our own proxy - the same open geocoder Find routes uses,
     no key, no hard-coded city list. The panel is the same reading pattern as the masthead
     search: a rounded sheet, one line per place, the state in small type. Free text still
     works: AbhiBus takes a city name, so a place Photon has never heard of is not a dead end. */
  var PLACE_API = 'https://saralhelp.com/wp-json/saralhelp/v1/routes/place?q=';

  function CityCombo(input, list) {
    if (!input || !list) return;
    var rows = [], at = -1, seq = 0, timer = 0;

    function close() {
      seq++;                 // a pending lookup must not reopen the sheet after it was closed
      clearTimeout(timer);
      rows = []; at = -1;
      list.textContent = '';
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function draw(note) {
      list.textContent = '';
      if (note) {
        var p = document.createElement('li');
        p.className = 'shb-ac-note';
        p.textContent = note;
        list.appendChild(p);
      }
      rows.forEach(function (place, i) {
        var li = document.createElement('li');
        li.className = 'shb-ac-row';
        li.id = list.id + '-' + i;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', i === at ? 'true' : 'false');
        var name = document.createElement('span');
        name.textContent = place.label;
        li.appendChild(name);
        var meta = place.detail || place.region;
        if (meta) {
          var small = document.createElement('small');
          small.textContent = meta;
          li.appendChild(small);
        }
        /* mousedown, not click: the pick has to land before the input loses focus */
        li.addEventListener('mousedown', function (e) { e.preventDefault(); pick(i); });
        list.appendChild(li);
      });
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }
    function highlight(i) {
      at = i;
      [].forEach.call(list.querySelectorAll('.shb-ac-row'), function (li, k) {
        li.setAttribute('aria-selected', k === i ? 'true' : 'false');
        if (k === i) {
          li.scrollIntoView({ block: 'nearest' });
          input.setAttribute('aria-activedescendant', li.id);
        }
      });
    }
    function pick(i) {
      var place = rows[i];
      if (!place) return;
      input.value = plain(place.label);
      /* the state travels with the pick, so the route can point at the right corporation */
      input.dataset.region = place.region || '';
      close();
      input.focus();
      if (typeof drawAlso === 'function') drawAlso();
    }
    function search(q) {
      var id = ++seq;
      draw('Searching places…');
      fetch(PLACE_API + encodeURIComponent(q), { headers: { accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (id !== seq) return;
          var seen = {}, found = [];
          (d && d.places || []).forEach(function (place) {
            if (!place || !place.label || place.kind !== 'Place') return;
            var key = plain(place.label).toLowerCase() + '|' + (place.region || '');
            if (seen[key]) return;
            seen[key] = 1;
            found.push(place);
          });
          /* the place the reader is typing first, then the shorter, plainer names */
          var want = plain(q).toLowerCase();
          found.sort(function (a, b) {
            var aq = plain(a.label).toLowerCase().indexOf(want);
            var bq = plain(b.label).toLowerCase().indexOf(want);
            return (aq < 0) - (bq < 0) || (aq - bq) || (a.label.length - b.label.length);
          });
          rows = found.slice(0, 6);
          at = -1;
          draw(rows.length ? '' : 'No place here is named “' + q + '”. Type the city name and search anyway — AbhiBus looks it up by name.');
        })
        .catch(function () {
          if (id !== seq) return;
          rows = []; at = -1;
          draw('Place search is unavailable right now. Type the city name and search — AbhiBus looks it up by name.');
        });
    }

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('autocomplete', 'off');

    input.addEventListener('input', function () {
      clearTimeout(timer);
      /* typing after a pick makes the state stale - the next search resolves it again */
      input.dataset.region = '';
      var q = input.value.trim();
      if (q.length < 2) { close(); return; }
      timer = setTimeout(function () { search(q); }, 220);
    });
    input.addEventListener('keydown', function (e) {
      var open = !list.hidden && rows.length > 0;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!open) return;
        e.preventDefault();
        highlight(e.key === 'ArrowDown' ? (at + 1) % rows.length : (at <= 0 ? rows.length - 1 : at - 1));
      } else if (e.key === 'Enter') {
        if (open && at >= 0) { e.preventDefault(); pick(at); }
      } else if (e.key === 'Escape') {
        if (!list.hidden) { e.preventDefault(); close(); }
      } else if (e.key === 'Tab') {
        close();
      }
    });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    return { close: close };
  }

  /* ---- sun-side city selects (a fixed set is what a diagonal test needs) ---- */
  var sunFrom = document.getElementById('shbSunFrom');
  var sunTo = document.getElementById('shbSunTo');
  if (sunFrom && sunTo) {
    var opts = CITIES.map(function (c) { return '<option value="' + esc(c[0]) + '">' + esc(c[0]) + '</option>'; }).join('');
    sunFrom.innerHTML = opts;
    sunTo.innerHTML = opts;
    sunFrom.value = 'Delhi';
    sunTo.value = 'Jaipur';
  }

  /* ---- dates default to today ---- */
  var today = new Date();
  var iso = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
  ['shbDate', 'shbRefDep', 'shbBrdDate', 'shbSunDate'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el && !el.value) el.value = iso;
  });
  ['shbRefTime', 'shbBrdTime', 'shbSunTime'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el && !el.value) el.value = '22:00';
  });

  /* ---- MCP call ---- */
  function mcpSearch(args) {
    var body = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_buses', arguments: args } };
    return fetch(MCP, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (text) {
      var line = text.split(/\r?\n/).filter(function (l) { return l.indexOf('data: ') === 0; })[0];
      if (!line) throw new Error('no reply');
      var msg = JSON.parse(line.slice(6));
      if (msg.error) throw new Error(msg.error.message || 'search failed');
      var content = msg.result && msg.result.content && msg.result.content[0];
      if (!content || !content.text) throw new Error('empty reply');
      return content.text;
    });
  }

  /* ---- Find buses ---- */
  var findForm = root.querySelector('[data-shb-find]');
  var ledger = root.querySelector('[data-shb-ledger]');
  var rowsEl = root.querySelector('[data-shb-rows]');
  var chipsEl = root.querySelector('[data-shb-chips]');
  var noticeEl = root.querySelector('[data-shb-notice]');
  var srEl = root.querySelector('[data-shb-sr]');
  var moreBtn = root.querySelector('[data-shb-more]');
  var routeEl = root.querySelector('[data-shb-route]');
  var metaEl = root.querySelector('[data-shb-meta]');
  var fromPriceEl = root.querySelector('[data-shb-from]');
  var fromValEl = root.querySelector('[data-shb-fromval]');
  var alsoEl = root.querySelector('[data-shb-also]');
  var findState = { args: null, page: 1, rows: 0, busy: false };

  /* State road transport corporations, keyed by the state name Photon returns. Each sells its own
     tickets on its own site; we point at the corporation that covers each end of the route rather
     than dumping every corporation on the page. Home pages checked 22 Dec 2026. */
  var RTC = {
    'Andhra Pradesh': ['APSRTC', 'https://www.apsrtconline.in/'],
    'Assam': ['ASTC', 'https://astc.assam.gov.in/'],
    'Bihar': ['BSRTC', 'https://bsrtc.bihar.gov.in/'],
    'Gujarat': ['GSRTC', 'https://www.gsrtc.in/'],
    'Himachal Pradesh': ['HRTC', 'https://hrtchp.com/'],
    'Karnataka': ['KSRTC', 'https://www.ksrtc.in/'],
    'Kerala': ['Kerala RTC', 'https://www.keralartc.com/'],
    'Maharashtra': ['MSRTC', 'https://msrtc.maharashtra.gov.in/'],
    'Odisha': ['OSRTC', 'https://osrtc.odisha.gov.in/'],
    'Punjab': ['Punjab Roadways', 'https://punjabroadways.punjab.gov.in/'],
    'Rajasthan': ['RSRTC', 'https://rsrtconline.rajasthan.gov.in/'],
    'Tamil Nadu': ['TNSTC', 'https://www.tnstc.in/OTRSOnline/'],
    'Telangana': ['TGSRTC', 'https://www.tgsrtc.telangana.gov.in/'],
    'Uttar Pradesh': ['UPSRTC', 'https://upsrtc.up.gov.in/'],
    'West Bengal': ['WBTC', 'https://wbtconline.in/home']
  };

  function drawAlso() {
    if (!alsoEl) return;
    var seen = {}, items = [];
    [document.getElementById('shbFrom'), document.getElementById('shbTo')].forEach(function (el) {
      var rtc = el && RTC[el.dataset.region];
      if (!rtc || seen[rtc[0]]) return;
      seen[rtc[0]] = 1;
      items.push('<a href="' + rtc[1] + '" target="_blank" rel="noopener">' + esc(rtc[0]) +
        '<span class="shb-corp-state">' + esc(el.dataset.region) + '</span></a>');
    });
    alsoEl.innerHTML = items.length ? '<span class="shb-corp-label">Book direct</span>' + items.join('') : '';
    alsoEl.hidden = !items.length;
  }

  /* a typed place has no state yet: ask the same geocoder once, quietly */
  function learnRegion(el) {
    if (!el || el.dataset.region || !el.value.trim()) return;
    var name = el.value.trim();
    fetch(PLACE_API + encodeURIComponent(name), { headers: { accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        /* Only a name that means one state is safe: "Goa" also matches two villages in
           Himachal and Arunachal, so a guess there would name the wrong corporation. */
        var want = plain(name).toLowerCase(), regions = {};
        (d && d.places || []).forEach(function (x) {
          if (!x || x.kind !== 'Place' || !x.region) return;
          if (plain(x.label).toLowerCase() !== want) return;
          regions[x.region] = 1;
        });
        var found = Object.keys(regions);
        if (found.length === 1 && el.value.trim() === name) { el.dataset.region = found[0]; drawAlso(); }
      })
      .catch(function () {});
  }

  function say(msg) { if (srEl) srEl.textContent = msg; }
  function notice(html, isErr) {
    if (!noticeEl) return;
    noticeEl.hidden = !html;
    noticeEl.className = 'shb-notice' + (isErr ? ' shb-notice--err' : '');
    noticeEl.innerHTML = html || '';
  }

  function rowNode(row) {
    var li = document.createElement('li');
    li.className = 'shb-item';
    var book = row.href
      ? '<a class="shb-book" href="' + esc(row.href) + '" target="_blank" rel="noopener">Seats<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"></path></svg><span class="trv-sr"> on AbhiBus</span></a>'
      : '';
    var span = trip(row.dep, row.arr);
    var dep = clockParts(row.dep);
    var arr = clockParts(row.arr);
    var times = dep && arr
      ? '<span class="trv-sr">Departs ' + esc(dep.h + ' ' + dep.ap) + ', arrives ' + esc(arr.h + ' ' + arr.ap) +
        (span && span.day ? ' the next day' : '') + (span ? ', ' + esc(span.text) : '') + '.</span>' +
        '<span class="shb-time" aria-hidden="true"><b>' + esc(dep.h) + '</b><em>' + esc(dep.ap) + '</em></span>' +
        '<span class="shb-mid" aria-hidden="true">' + (span ? '<span class="shb-dur">' + esc(span.text) + '</span>' : '') + '<span class="shb-bar"></span></span>' +
        '<span class="shb-time" aria-hidden="true"><b>' + esc(arr.h) + '</b><em>' + esc(arr.ap) + '</em>' +
        (span && span.day ? '<sup title="arrives the next day">+1</sup>' : '') + '</span>'
      : '<span class="shb-time"><b>' + esc(row.dep || '—') + '</b><em>' + esc(row.arr || '') + '</em></span>';
    var tags = tagsOf(row.type).map(function (t) { return '<span class="shb-tag">' + esc(t) + '</span>'; }).join('');
    li.innerHTML =
      '<div class="shb-times">' + times + '</div>' +
      '<div class="shb-id"><p class="shb-op">' + esc(row.operator) + '</p>' +
      (tags || row.rating ? '<p class="shb-tags">' + tags +
        (row.rating ? '<span class="shb-rating"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.6l1.9 4.2 4.6.5-3.4 3.1.9 4.6L8 11.7l-4 2.3.9-4.6L1.5 6.3l4.6-.5z"></path></svg>' + esc(row.rating) + '<span class="trv-sr"> out of 5</span></span>' : '') + '</p>' : '') +
      '</div>' +
      '<div class="shb-fare"><span class="shb-price">' + (row.fare ? esc(inr(row.fare)) : '—') + '</span>' + book + '</div>';
    return li;
  }

  function renderSearch(parsed, append) {
    if (!ledger) return;
    ledger.hidden = false;
    if (!append) {
      rowsEl.textContent = '';
      findState.rows = 0;
      if (routeEl) routeEl.innerHTML = esc(parsed.route || '').replace(/ ?\u2192 ?/, '<span class="shb-arrow" aria-hidden="true">\u2192</span>');
      drawAlso();
      if (metaEl) {
        var bits = [];
        if (parsed.date) bits.push(esc(parsed.date));
        if (parsed.count !== null) bits.push('<b>' + parsed.count + '</b> buses');
        metaEl.innerHTML = bits.join(' \u00b7 ');
      }
      if (fromPriceEl && fromValEl) {
        fromPriceEl.hidden = parsed.fromPrice === null;
        fromValEl.textContent = parsed.fromPrice === null ? '' : inr(parsed.fromPrice);
      }
      if (chipsEl) {
        chipsEl.textContent = '';
        parsed.filters.forEach(function (f) {
          var args = chipArgs(f.label);
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'shb-chip';
          b.innerHTML = esc(f.label) + '<i>' + f.count + '</i>';
          if (args) {
            b.addEventListener('click', function () {
              var next = Object.assign({}, findState.args, args);
              runSearch(next, 1, false, b);
            });
          } else {
            b.disabled = true;
          }
          chipsEl.appendChild(b);
        });
      }
    }
    parsed.rows.forEach(function (row) {
      findState.rows += 1;
      rowsEl.appendChild(rowNode(row));
    });
    rowsEl.hidden = !parsed.rows.length;
    if (moreBtn) moreBtn.hidden = !parsed.hasMore;
    if (parsed.ok) {
      notice('');
      say(findState.rows + ' buses shown for ' + (parsed.route || 'your route') + '.');
    } else {
      var a = findState.args || {};
      var links = ' Search the same route on <a href="' + esc(deepLink(a)) + '" target="_blank" rel="noopener">AbhiBus</a>.';
      /* which of the two names AbhiBus did not recognise: the one its reply actually says */
      var named = [a.source, a.destination].filter(function (v) {
        return v && parsed.note.toLowerCase().indexOf(String(v).toLowerCase()) >= 0;
      })[0] || (parsed.note.match(/["“]([^"”]+)["”]/) || [])[1];
      notice(parsed.unknown
        ? (named
          ? '<strong>No place called “' + esc(named) + '”.</strong> AbhiBus matches places by its own city names, so check the spelling or pick one from the list.' + links
          : '<strong>AbhiBus doesn’t know one of those two places.</strong> Check the spelling of both, or pick each from the list.' + links)
        : '<strong>No buses from ' + esc(a.source) + ' to ' + esc(a.destination) + ' on that date.</strong> Another date, or the nearest big town, may have them.' + links, false);
      say(parsed.unknown ? 'That place name was not found.' : 'No buses on that date.');
    }
  }

  function deepLink(args) {
    return 'https://www.abhibus.com/bus_search/' +
      encodeURIComponent(args.source) + '/' + encodeURIComponent(args.destination) + '/' +
      (args.jdate || '');
  }

  function skeleton() {
    rowsEl.textContent = '';
    for (var s = 0; s < 3; s++) {
      var li = document.createElement('li');
      li.className = 'shb-sk';
      li.innerHTML = '<i></i><i></i><i></i>';
      rowsEl.appendChild(li);
    }
    rowsEl.hidden = false;
    ledger.hidden = false;
  }

  function runSearch(args, page, append, chipBtn) {
    if (findState.busy) return;
    findState.busy = true;
    findState.args = args;
    findState.page = page;
    var btn = findForm.querySelector('.shb-go');
    if (!append) {
      if (btn) { btn.disabled = true; }
      if (chipsEl) { [].slice.call(chipsEl.children).forEach(function (c) { c.classList.remove('is-on'); }); }
      if (chipBtn) chipBtn.classList.add('is-on');
      if (rowsEl) skeleton();
      if (routeEl) routeEl.innerHTML = esc(args.source) + '<span class="shb-arrow" aria-hidden="true">\u2192</span>' + esc(args.destination);
      if (metaEl) metaEl.textContent = 'Searching AbhiBus\u2026';
      if (fromPriceEl) fromPriceEl.hidden = true;
      notice('');
    }
    var payload = Object.assign({}, args);
    if (page > 1) payload.page = page;
    mcpSearch(payload).then(function (text) {
      var parsed = parseSearch(text);
      renderSearch(parsed, append);
    }).catch(function (err) {
      if (!append) { ledger.hidden = true; }
      notice('<strong>Live search is not answering right now.</strong> ' +
        '<a href="' + esc(deepLink(args)) + '" target="_blank" rel="noopener">Check the same route on AbhiBus</a> or ' +
        '<a href="https://www.redbus.in/bus-tickets/' + encodeURIComponent(String(args.source).toLowerCase().replace(/\s+/g, '-')) +
        '-to-' + encodeURIComponent(String(args.destination).toLowerCase().replace(/\s+/g, '-')) + '" target="_blank" rel="noopener">on redBus</a>.' +
        ' <span class="shb-opmeta">(' + esc(err.message) + ')</span>', true);
      say('Live search failed. Use the links to search on AbhiBus or redBus.');
    }).then(function () {
      findState.busy = false;
      if (btn) btn.disabled = false;
      if (moreBtn && !moreBtn.hidden) moreBtn.disabled = false;
    });
  }

  if (findForm) {
    var fromEl = document.getElementById('shbFrom');
    var toEl = document.getElementById('shbTo');
    var combos = [
      CityCombo(fromEl, document.getElementById('shbListFrom')),
      CityCombo(toEl, document.getElementById('shbListTo'))
    ];
    var swapBtn = root.querySelector('[data-shb-swap]');
    if (swapBtn) {
      swapBtn.addEventListener('click', function () {
        var a = fromEl.value; fromEl.value = toEl.value; toEl.value = a;
        var r = fromEl.dataset.region; fromEl.dataset.region = toEl.dataset.region || ''; toEl.dataset.region = r || '';
        drawAlso();
        fromEl.focus();
      });
    }
    [].forEach.call(root.querySelectorAll('.trvg-chip-bar .trvg-chip'), function (chip) {
      chip.addEventListener('click', function () {
        fromEl.value = chip.getAttribute('data-from');
        toEl.value = chip.getAttribute('data-to');
        fromEl.dataset.region = '';
        toEl.dataset.region = '';
        drawAlso();
        var go = findForm.querySelector('.trvg-btn-primary');
        if (go) go.focus();
      });
    });
    findForm.addEventListener('submit', function (e) {
      e.preventDefault();
      combos.forEach(function (c) { if (c) c.close(); });
      var source = plain(document.getElementById('shbFrom').value).trim();
      var destination = plain(document.getElementById('shbTo').value).trim();
      var jdate = document.getElementById('shbDate').value;
      if (!source || !destination) {
        notice('<strong>Add both cities.</strong> AbhiBus needs a from and a to — try the full city name.', true);
        (source ? document.getElementById('shbTo') : document.getElementById('shbFrom')).focus();
        return;
      }
      learnRegion(fromEl);
      learnRegion(toEl);
      var args = { source: source, destination: destination, jdate: jdate };
      var ac = document.getElementById('shbAc').value;
      var seating = document.getElementById('shbSeating').value;
      if (ac === 'ac') args.ac = true;
      if (ac === 'nonac') args.ac = false;
      if (seating) args.seatType = seating;
      runSearch(args, 1, false, null);
    });
  }
  if (moreBtn) {
    moreBtn.addEventListener('click', function () {
      if (!findState.args) return;
      moreBtn.disabled = true;
      runSearch(findState.args, findState.page + 1, true, null);
    });
  }

  /* ---- Refund ---- */
  var refForm = root.querySelector('[data-shb-refund]');
  var refOut = root.querySelector('[data-shb-refund-out]');
  var refNote = root.querySelector('[data-shb-refund-note]');
  if (refForm) {
    var policySel = document.getElementById('shbRefPolicy');
    function toggleOwn() {
      var own = policySel.value === 'own';
      root.querySelector('[data-shb-own-dep]').hidden = !own;
      root.querySelector('[data-shb-own-pct]').hidden = !own;
    }
    policySel.addEventListener('change', toggleOwn);
    toggleOwn();
    refForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var own = policySel.value === 'own';
      var plan = refundPlan(
        document.getElementById('shbRefDep').value,
        document.getElementById('shbRefTime').value,
        document.getElementById('shbRefFare').value,
        own ? null : policySel.value,
        document.getElementById('shbRefOwn').value,
        document.getElementById('shbRefPct').value
      );
      refOut.hidden = false;
      if (plan.error) {
        refOut.className = 'shb-fig shb-fig--err';
        refOut.innerHTML = '<span class="shb-fig-main">' + esc(plan.error) + '</span>';
        refNote.hidden = true;
        return;
      }
      refOut.className = 'shb-fig';
      var left = plan.missed ? 'That window has closed for a due departure — the operator decides what is left.' :
        plan.hoursLeft >= 1 ? Math.floor(plan.hoursLeft) + ' h ' + Math.round((plan.hoursLeft % 1) * 60) + ' m left to cancel' :
          plan.hoursLeft > 0 ? Math.round(plan.hoursLeft * 60) + ' minutes left to cancel' : 'That window has closed.';
      refOut.innerHTML = '<span class="shb-fig-main">' + esc(inr(plan.refund)) + '</span>' +
        '<span class="shb-fig-sub">' + esc(plan.label) + '</span>' +
        '<p class="shb-fig-note">Departure ' + esc(dayName(plan.dep) + ' ' + clock(plan.dep)) + ' · ' + esc(left) + '. ' +
        'The cut-off is ' + esc(clock(plan.cutoff)) + '.</p>';
      refNote.hidden = false;
      refNote.innerHTML = own
        ? 'Using the percentage you entered from your own ticket — that table is the one that governs your refund.'
        : '<strong>redBus free cancellation</strong> refunds the full fare when you cancel at least 6 or 12 hours before departure (whichever your booking shows); add-ons, the convenience fee and service charges are not refunded, and rescheduled tickets are excluded. Without that option, each operator sets its own slabs — read yours on the ticket.' +
          ' <span class="shb-opmeta">Source: redbus.in/freeCancellation, checked 21 Dec 2026.</span>';
    });
  }

  /* ---- Boarding ---- */
  var brdForm = root.querySelector('[data-shb-board]');
  var brdOut = root.querySelector('[data-shb-board-out]');
  var brdSteps = root.querySelector('[data-shb-board-steps]');
  var brdNote = root.querySelector('[data-shb-board-note]');
  var brdIcs = root.querySelector('[data-shb-board-ics]');
  var brdPlan = null;

  function icsFor(plan) {
    function z(d) {
      return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z';
    }
    var start = plan.dep, end = new Date(plan.dep.getTime() + 6 * 3600000);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SaralHelp//Bus boarding//EN', 'BEGIN:VEVENT',
      'UID:' + plan.dep.getTime() + '@saralhelp.com', 'DTSTAMP:' + z(new Date()),
      'DTSTART:' + z(start), 'DTEND:' + z(end),
      'SUMMARY:Leave for the bus', 'DESCRIPTION:Reach the boarding point by ' + clock(plan.reach) + '. Bus departs ' + clock(plan.dep) + '.',
      'BEGIN:VALARM', 'TRIGGER:-PT' + Math.max(1, Math.round((plan.dep.getTime() - plan.leave.getTime()) / 60000)) + 'M',
      'ACTION:DISPLAY', 'DESCRIPTION:Leave for the bus', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }

  if (brdForm) {
    brdForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var plan = boardingPlan(
        document.getElementById('shbBrdDate').value,
        document.getElementById('shbBrdTime').value,
        document.getElementById('shbBrdTravel').value,
        document.getElementById('shbBrdBuffer').value
      );
      brdOut.hidden = false;
      brdSteps.hidden = true;
      brdIcs.hidden = true;
      brdNote.hidden = true;
      if (plan.error) {
        brdOut.className = 'shb-fig shb-fig--err';
        brdOut.innerHTML = '<span class="shb-fig-main">' + esc(plan.error) + '</span>';
        return;
      }
      brdPlan = plan;
      var lead = plan.minutesLeft;
      var leadText = lead > 0
        ? (lead >= 2880 ? Math.floor(lead / 1440) + ' days ' + Math.round((lead % 1440) / 60) + ' h from now'
          : lead >= 120 ? Math.floor(lead / 60) + ' h ' + Math.round(lead % 60) + ' m from now'
            : lead + ' minutes from now')
        : 'This departure has already gone — check the clock on your ticket.';
      brdOut.className = 'shb-fig';
      brdOut.innerHTML = '<span class="shb-fig-main">Leave by ' + esc(clock(plan.leave)) + '</span>' +
        '<span class="shb-fig-sub">' + esc(dayName(plan.dep) + ' · bus at ' + clock(plan.dep)) + '</span>' +
        '<p class="shb-fig-note">' + esc(plan.travel) + ' min to the stop plus a ' + esc(plan.buffer) + ' min buffer. ' +
        esc(leadText) + '</p>';
      brdSteps.hidden = false;
      brdSteps.innerHTML =
        '<li class="shb-step"><time>' + esc(clock(plan.leave)) + '</time><p><b>Leave</b> — your travel time to the boarding point.</p></li>' +
        '<li class="shb-step"><time>' + esc(clock(plan.reach)) + '</time><p><b>Reach the stop</b> — find the exact spot on a map before you go; many boarding points are a highway shoulder, not a stand.</p></li>' +
        '<li class="shb-step"><time>' + esc(clock(plan.dep)) + '</time><p><b>Departs</b> — boarding usually closes a few minutes before this; the cut-off is printed on your ticket.</p></li>';
      brdIcs.hidden = false;
      brdNote.hidden = false;
      brdNote.innerHTML = 'The buffer is your call, not an operator rule: 30 minutes is enough at a bus stand, but give longer where boarding points are roadside halts on a highway.';
    });
    brdIcs.addEventListener('click', function () {
      if (!brdPlan) return;
      var blob = new Blob([icsFor(brdPlan)], { type: 'text/calendar;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'bus-boarding.ics';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    });
  }

  /* ---- Seat map ---- */
  var seatLayout = document.getElementById('shbSeatLayout');
  var deckWrap = root.querySelector('[data-shb-deck]');
  var decksEl = root.querySelector('[data-shb-decks]');
  var seatRead = root.querySelector('[data-shb-seat-read]');
  var currentDeck = 'Lower';

  function drawSeats() {
    if (!seatLayout || !deckWrap) return;
    var plan = seatPlan(seatLayout.value, currentDeck);
    var decks = LAYOUTS[seatLayout.value].decks;
    if (decksEl) {
      decksEl.hidden = decks.length < 2;
      decksEl.innerHTML = decks.map(function (d) {
        return '<button type="button" class="shb-deck-btn' + (d === currentDeck ? ' is-on' : '') + '" data-deck="' + d + '" aria-pressed="' + (d === currentDeck) + '">' + d + '</button>';
      }).join('');
    }
    deckWrap.innerHTML = '';
    plan.rows.forEach(function (row) {
      var bay = document.createElement('div');
      bay.className = 'shb-bay shb-bay--' + plan.cols;
      row.forEach(function (seat, idx) {
        if (idx === plan.aisle) {
          var aisle = document.createElement('span');
          aisle.className = 'shb-aisle';
          aisle.setAttribute('aria-hidden', 'true');
          bay.appendChild(aisle);
        }
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'shb-seat';
        b.textContent = seat.label;
        b.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-label', (plan.berth ? 'Berth ' : 'Seat ') + seat.label + ', ' + seat.deck + ', ' + seat.side + ' side, ' + seat.pos);
        b.addEventListener('click', function () {
          [].slice.call(deckWrap.querySelectorAll('.shb-seat')).forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); });
          b.classList.add('is-on');
          b.setAttribute('aria-pressed', 'true');
          var sideWord = seat.side === 'left' ? 'left-hand side' : 'right-hand side';
          if (seatRead) {
            seatRead.innerHTML = '<b>' + esc((plan.berth ? 'Berth ' : 'Seat ') + seat.label) + '</b> · ' + esc(seat.deck) + ' deck · ' +
              esc(sideWord) + ' · ' + esc(seat.pos) + ' · row ' + seat.row + '. ' + esc(seatNotes(seat, plan).join(' '));
          }
        });
        bay.appendChild(b);
      });
      deckWrap.appendChild(bay);
    });
    if (seatRead) seatRead.innerHTML = 'Pick a seat to see where it sits in a typical coach.';
  }

  if (seatLayout) {
    seatLayout.addEventListener('change', function () { currentDeck = 'Lower'; drawSeats(); });
    if (decksEl) decksEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-deck]');
      if (!btn) return;
      currentDeck = btn.getAttribute('data-deck');
      drawSeats();
    });
    drawSeats();
  }

  /* ---- Sun side ---- */
  var sunForm = root.querySelector('[data-shb-sun]');
  var sunOut = root.querySelector('[data-shb-sun-out]');
  var compassEl = root.querySelector('[data-shb-compass]');
  var sunNote = root.querySelector('[data-shb-sun-note]');

  function compassSvg(heading, azimuth, altitude) {
    var cx = 160, cy = 104, r = 76;
    function pt(deg, radius) {
      var a = (deg - 90) * Math.PI / 180;
      return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
    }
    var h = pt(heading, r - 16);
    var s = pt(azimuth, r - 8);
    var ticks = [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']].map(function (t) {
      var p = pt(t[0], r + 12);
      return '<text class="shb-compass-label" x="' + p[0].toFixed(1) + '" y="' + (p[1] + 3).toFixed(1) + '" text-anchor="middle">' + t[1] + '</text>';
    }).join('');
    var sun = altitude >= 1
      ? '<circle class="shb-sun" cx="' + s[0].toFixed(1) + '" cy="' + s[1].toFixed(1) + '" r="6"></circle>'
      : '<circle class="shb-sun" cx="' + s[0].toFixed(1) + '" cy="' + s[1].toFixed(1) + '" r="6" opacity=".25"></circle>';
    return '<svg viewBox="0 0 320 200" role="img" aria-label="Compass: bus heading ' + Math.round(heading) + ' degrees, sun at ' + Math.round(azimuth) + ' degrees">' +
      '<circle class="shb-axis" cx="' + cx + '" cy="' + cy + '" r="' + r + '"></circle>' + ticks +
      '<line class="shb-axis-bus" x1="' + cx + '" y1="' + cy + '" x2="' + h[0].toFixed(1) + '" y2="' + h[1].toFixed(1) + '"></line>' +
      '<title>Bus heading</title>' + sun + '</svg>' +
      '<p class="shb-compass-key"><span><i></i>Bus heading</span><span><i class="shb-key-sun"></i>Sun at departure</span></p>';
  }

  if (sunForm) {
    sunForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fromC = CITIES.filter(function (c) { return c[0] === sunFrom.value; })[0];
      var toC = CITIES.filter(function (c) { return c[0] === sunTo.value; })[0];
      var dep = combine(document.getElementById('shbSunDate').value, document.getElementById('shbSunTime').value);
      sunOut.hidden = false;
      compassEl.hidden = true;
      sunNote.hidden = true;
      if (!dep) {
        sunOut.className = 'shb-fig shb-fig--err';
        sunOut.innerHTML = '<span class="shb-fig-main">Pick a travel date and a departure time.</span>';
        return;
      }
      var head = bearing(fromC[1], fromC[2], toC[1], toC[2]);
      var midLat = (fromC[1] + toC[1]) / 2, midLon = (fromC[2] + toC[2]) / 2;
      var sun = sunPos(dep.getTime(), midLat, midLon);
      var side = sunSide(sun.azimuth, head, sun.altitude);
      var verdict = {
        right: 'Sit on the right-hand side.',
        left: 'Sit on the left-hand side.',
        ahead: 'The sun is straight ahead — either side is much the same.',
        behind: 'The sun is behind the bus — both sides are shaded.',
        night: 'This is a night departure — no sun side to pick.'
      }[side.side];
      sunOut.className = 'shb-fig';
      sunOut.innerHTML = '<span class="shb-fig-main">' + esc(verdict) + '</span>' +
        '<span class="shb-fig-sub">' + esc(fromC[0] + ' → ' + toC[0] + ' · ' + dayName(dep) + ' ' + clock(dep)) + '</span>' +
        '<p class="shb-fig-note">Bus heading ' + Math.round(head) + '° · sun at ' + Math.round(sun.azimuth) + '°, ' +
        Math.max(0, Math.round(sun.altitude)) + '° above the horizon' +
        (sun.altitude < 10 && sun.altitude >= 1 ? ' — low enough to glare through the windows' : '') + '.</p>';
      compassEl.hidden = false;
      compassEl.innerHTML = compassSvg(head, sun.azimuth, sun.altitude);
      sunNote.hidden = false;
      sunNote.innerHTML = 'Seats face forward, so the sunny side is the side with the sunlight. Sun angles are computed for the midpoint of the route at departure — an overnight run changes sides as the sun moves.';
    });
  }

  /* ---- Trip cost ---- */
  var costForm = root.querySelector('[data-shb-cost]');
  var costOut = root.querySelector('[data-shb-cost-out]');
  var costNote = root.querySelector('[data-shb-cost-note]');
  if (costForm) {
    costForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var res = tripCost(
        document.getElementById('shbCostFare').value,
        document.getElementById('shbCostSeats').value,
        document.getElementById('shbCostType').value === 'ac',
        document.getElementById('shbCostFee').value,
        document.getElementById('shbCostWay').value === 'return'
      );
      costOut.hidden = false;
      costNote.hidden = false;
      if (res.error) {
        costOut.innerHTML = '<li class="is-total"><span>' + esc(res.error) + '</span><span></span></li>';
        costNote.hidden = true;
        return;
      }
      costOut.innerHTML =
        '<li><span>Fare × ' + res.seats + (res.legs === 2 ? ' × 2 legs' : '') + '</span><span>' + esc(inr(res.base)) + '</span></li>' +
        (res.gst ? '<li><span>GST at 5% (AC coach)</span><span>' + esc(inr(res.gst)) + '</span></li>' : '<li><span>GST</span><span>Not charged on non-AC</span></li>') +
        (res.fee ? '<li><span>Booking fee</span><span>' + esc(inr(res.fee)) + '</span></li>' : '') +
        '<li class="is-total"><span>Total</span><span>' + esc(inr(res.total)) + '</span></li>' +
        '<li><span>Per traveller</span><span>' + esc(inr(res.perHead)) + '</span></li>';
      costNote.innerHTML = 'GST is 5% on AC bus tickets and nil on non-AC ones; an operator may instead charge 18% with full input credit, which shows on the ticket. Platform fees sit outside GST here.' +
        ' <span class="shb-opmeta">Source: CBIC 11/2017-CT(Rate) No.8(ii); GST Council 56th meeting FAQs (Q58), checked 21 Dec 2026.</span>';
    });
  }
})();
