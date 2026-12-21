/* SaralHelp Find Routes - find-routes.v1.js (page-level asset for /travel/ #find-routes).
   Deterministic journey planner: real rail trains + real OSRM road route, ranked Fastest /
   Most economical / Balanced; the flight leg asks the server (Google Flights live -> Travelpayouts
   indicative -> great-circle estimate) and falls back to a Skyscanner deep link when no airport matches.
   Data sources carry checked dates; nothing is invented. See
   docs/superpowers/specs/2026-12-22-find-routes-design.md. */
(function () {
  'use strict';

  var PLACES_URL = 'https://saralhelp.com/media/site/routes-places.v3.json';
  var MAPLIBRE_CSS = 'https://saralhelp.com/media/site/maplibre.v1.css';
  var MAPLIBRE_JS = 'https://saralhelp.com/media/site/maplibre.v1.js';
  var OFM_LIGHT = 'https://tiles.openfreemap.org/styles/positron';
  var OFM_DARK = 'https://tiles.openfreemap.org/styles/dark';
  var INDIA_BOUNDS = [[68, 6], [98, 38]];
  var PLACE_URL = '/wp-json/saralhelp/v1/routes/place';
  var REVERSE_URL = '/wp-json/saralhelp/v1/routes/reverse';
  var RAIL_BETWEEN = '/wp-json/saralhelp/v1/rail/between';
  var ROAD_URL = '/wp-json/saralhelp/v1/routes/road';
  var FARE_URL = '/wp-json/saralhelp/v1/routes/fare';
  var FLIGHT_URL = '/wp-json/saralhelp/v1/flights/lookup';
  var FLIGHT_MIN_KM = 400; /* below this a flight is not a sensible leg: no source is called */
  var PRICES_URL = '/wp-json/shw/v1/prices';
  var IRCTC_URL = 'https://www.irctc.co.in/nget/train-search';
  var NHAI_URL = 'https://nhai.gov.in/';
  var SKY_BASE = 'https://www.skyscanner.co.in/transport/flights/';

  /* Every third-party endpoint and token lives here. Swap a value to self-host; no other edit needed. */
  var CONFIG = {
    mapillaryToken: 'MLY|30186022211083355|941c6b904bff71fda7210eded28fd0f2',
    mapillaryJs: 'https://unpkg.com/mapillary-js@4.1.2/dist/mapillary.js',
    mapillaryCss: 'https://unpkg.com/mapillary-js@4.1.2/dist/mapillary.css',
    mapillaryGraph: 'https://graph.mapillary.com/images',
    osrmBase: 'https://router.project-osrm.org/route/v1/',
    esriTile: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    terrariumDem: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    overpass: [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.private.coffee/api/interpreter'
    ]
  };

  var FUEL_CITIES = {
    Bhubaneswar: [20.2961, 85.8245],
    Delhi: [28.6139, 77.2090],
    Mumbai: [19.0760, 72.8777],
    Kolkata: [22.5726, 88.3639]
  };
  var WEEK_MASK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var JS_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var BUFFERS = { train: 30, road: 0, flight: 120 };

  var ICONS = {
    swap: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h12m0 0-3-3m3 3-3 3M16 13H4m0 0 3 3m-3-3 3-3"></path></svg>',
    train: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="10" height="12" rx="2.5"></rect><path d="M5 9.5h10M7.5 14.5 6 17.5m6.5-3 1.5 3M8 12h.01M12 12h.01"></path></svg>',
    road: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16h14M4.5 16V9.5l2.2-4.2A1.6 1.6 0 0 1 8.1 4.5h3.8a1.6 1.6 0 0 1 1.4.8l2.2 4.2V16"></path><path d="M4.5 10h11M6.5 13h.01M13.5 13h.01"></path></svg>',
    flight: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.5 12.4 8l5.6 1.4-1 1.9-5.3-.5-2.1 4.4 1.6 1.6-.9 1-2.4-1.2-2.4 1.2-.9-1 1.6-1.6-2.1-4.4-5.3.5-1-1.9L6.6 8Z"></path></svg>',
    arrow: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10h13m0 0-4.5-4.5M16.5 10 12 14.5"></path></svg>',
    go: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h11m0 0-4-4m4 4-4 4"></path></svg>',
    ext: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10"></path></svg>',
    swap_small: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h10M3 10h10"></path></svg>'
  };

  /* ---------- small helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function isoToday() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtDur(min) {
    min = Math.max(0, Math.round(Number(min) || 0));
    var h = Math.floor(min / 60), m = min % 60;
    if (h && m) return h + 'h ' + pad2(m) + 'm';
    if (h) return h + 'h';
    return m + 'm';
  }
  function parseDur(s) {
    var p = String(s || '0').split('.');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function fmtTime(s) { return String(s || '').replace('.', ':'); }
  function money(n) { return '\u20B9' + Math.round(Number(n) || 0).toLocaleString('en-IN'); }
  function fmtDateLong(iso) {
    var d = new Date(iso + 'T12:00:00');
    if (isNaN(d.getTime())) return iso;
    try { return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return iso; }
  }
  function fmtDateShort(iso) {
    var d = new Date(iso + 'T12:00:00');
    if (isNaN(d.getTime())) return iso;
    try { return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return iso; }
  }
  function haversine(a, b) {
    var R = 6371, r = Math.PI / 180;
    var dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function dayIndexForDate(iso) { return (new Date(iso + 'T12:00:00').getDay() + 6) % 7; }
  function runsOn(mask, iso) { return String(mask || '').charAt(dayIndexForDate(iso)) === '1'; }
  function nextRunDay(mask, iso) {
    var m = String(mask || '');
    for (var add = 0; add < 7; add++) {
      var d = new Date(iso + 'T12:00:00');
      d.setDate(d.getDate() + add);
      var idx = (d.getDay() + 6) % 7;
      if (m.charAt(idx) === '1') return { add: add, name: JS_DAYS[d.getDay()] };
    }
    return null;
  }
  function daysLabel(mask) {
    var m = String(mask || '');
    if (m === '1111111') return 'Runs daily';
    var on = [];
    for (var i = 0; i < 7; i++) if (m.charAt(i) === '1') on.push(WEEK_MASK[i]);
    if (!on.length) return 'Running days not listed';
    return 'Runs ' + on.join(', ');
  }
  function costsKnown(c) { return !!(c && c.cost && c.cost.known); }
  function cmpTime(a, b) {
    if (a.totalTime !== b.totalTime) return a.totalTime - b.totalTime;
    var ca = costsKnown(a) ? a.cost.perPerson : Infinity, cb = costsKnown(b) ? b.cost.perPerson : Infinity;
    if (ca !== cb) return ca - cb;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }
  function skyscannerUrl(from, to, dateISO, travellers) {
    if (!from || !to || !from.iata || !to.iata || !dateISO) return '';
    var d = String(dateISO).replace(/-/g, '').slice(2);
    if (d.length !== 6) return '';
    return SKY_BASE + String(from.iata).toLowerCase() + '/' + String(to.iata).toLowerCase() + '/' + d +
      '/?adultsv2=' + encodeURIComponent(travellers) + '&cabinclass=economy&childrenv2=&ref=home&rtn=0&outboundaltsenabled=false&inboundaltsenabled=false';
  }
  /* great-circle km between the nearest airports of the two places */
  function flightKm(search) {
    var a = search && search.from, b = search && search.to;
    if (!a || !b || !a.iataLat || !b.iataLat) return 0;
    return Math.round(haversine([a.iataLat, a.iataLon], [b.iataLat, b.iataLon]));
  }
  function flightEstimateMin(km) { return Math.round(km / 750 * 60) + 25; }
  function flightViewUrl(search) {
    return '/travel/?fltFrom=' + encodeURIComponent(search.from.iata) + '&fltTo=' + encodeURIComponent(search.to.iata) +
      '&fltDate=' + encodeURIComponent(search.date) + '&fltPax=' + search.travellers + '#flight';
  }
  /* the server runs live -> indicative -> estimate; nothing is asked for a short hop */
  function flightLookup(search) {
    var km = flightKm(search);
    if (!km || km < FLIGHT_MIN_KM) return Promise.resolve(null);
    var qs = '?from=' + encodeURIComponent(search.from.iata) + '&to=' + encodeURIComponent(search.to.iata) +
      '&date=' + encodeURIComponent(search.date) + '&pax=' + search.travellers + '&km=' + km;
    return fetch(FLIGHT_URL + qs, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('flight ' + r.status); return r.json(); })
      .then(function (d) { return d && d.ok ? d : null; })
      .catch(function () { return null; });
  }

  /* ---------- ranking (pure) ---------- */
  function rankCandidates(cands) {
    var list = cands || [];
    var byTime = list.slice().sort(cmpTime);
    var fastest = byTime.length ? byTime[0].id : null;
    var byCost = list.filter(costsKnown).slice().sort(function (a, b) {
      if (a.cost.perPerson !== b.cost.perPerson) return a.cost.perPerson - b.cost.perPerson;
      return cmpTime(a, b);
    });
    var eco = byCost.length ? byCost[0].id : null;
    var balanced = null;
    if (byCost.length) {
      var ts = byCost.map(function (c) { return c.totalTime; });
      var cs = byCost.map(function (c) { return c.cost.perPerson; });
      var minT = Math.min.apply(null, ts), maxT = Math.max.apply(null, ts);
      var minC = Math.min.apply(null, cs), maxC = Math.max.apply(null, cs);
      var scored = byCost.map(function (c) {
        var nt = maxT === minT ? 0 : (c.totalTime - minT) / (maxT - minT);
        var nc = maxC === minC ? 0 : (c.cost.perPerson - minC) / (maxC - minC);
        return { c: c, s: 0.5 * nt + 0.5 * nc };
      }).sort(function (a, b) {
        if (a.s !== b.s) return a.s - b.s;
        var t = cmpTime(a.c, b.c);
        return t;
      });
      balanced = scored[0].c.id;
    }
    var badges = {};
    function add(id, badge) {
      if (!id) return;
      if (!badges[id]) badges[id] = [];
      badges[id].push(badge);
    }
    add(fastest, { key: 'fast', label: 'Fastest' });
    add(eco, { key: 'eco', label: 'Most economical' });
    add(balanced, { key: 'bal', label: 'Balanced' });
    var order = [];
    [fastest, eco, balanced].forEach(function (id) { if (id && order.indexOf(id) < 0) order.push(id); });
    while (order.length < 3) {
      var rest = list.filter(function (c) { return order.indexOf(c.id) < 0; }).sort(cmpTime);
      if (!rest.length) break;
      if (!badges[rest[0].id]) badges[rest[0].id] = [];
      if (!badges[rest[0].id].some(function (b) { return b.key === 'runner'; })) {
        badges[rest[0].id].push({ key: 'runner', label: 'Runner-up' });
      }
      order.push(rest[0].id);
    }
    return {
      fastest: fastest, eco: eco, balanced: balanced,
      badges: badges,
      cards: order.slice(0, 3)
    };
  }

  function buildRoadCandidate(roadRes, search, fuel) {
    if (!roadRes || !roadRes.ok) return null;
    var travellers = Math.max(1, parseInt(search.travellers, 10) || 1);
    var fuelPrice = Number(fuel.fuel) > 0 ? Number(fuel.fuel) : 0;
    var mileage = Number(fuel.mileage) > 0 ? Number(fuel.mileage) : 0;
    var known = fuelPrice > 0 && mileage > 0;
    var litres = known ? roadRes.km / mileage : 0;
    var total = known ? litres * fuelPrice : 0;
    var perPerson = known ? total / travellers : 0;
    return {
      id: 'road:1', kind: 'road', mode: 'Road', modeIcon: 'road', short: 'road',
      totalTime: roadRes.minutes + BUFFERS.road,
      driveMin: roadRes.minutes,
      km: roadRes.km,
      cost: {
        known: known,
        total: total,
        perPerson: perPerson,
        litres: litres,
        fuelPrice: fuelPrice,
        mileage: mileage,
        travellers: travellers
      },
      road: roadRes,
      source: roadRes.source
    };
  }

  function trainCandidates(trains, faresMap, dateISO, board, alight, source) {
    var valid = (trains || []).filter(function (t) { return t && t.n && t.dur; });
    if (!valid.length) return { candidates: [], note: 'no-direct', fastestInfo: null };
    var onDate = valid.filter(function (t) { return runsOn(t.days, dateISO); });
    var note = '';
    var pool = onDate.length ? onDate : valid;
    if (!onDate.length) {
      var soon = valid.slice().sort(function (a, b) { return parseDur(a.dur) - parseDur(b.dur); })[0];
      var nr = nextRunDay(soon.days, dateISO);
      note = 'No direct train runs on ' + JS_DAYS[new Date(dateISO + 'T12:00:00').getDay()] +
        (nr ? '; next running train ' + soon.n + ' runs on ' + nr.name : '') + '.';
    }
    function mk(t, role) {
      var n = String(t.n);
      var fare = faresMap ? faresMap[n] : null;
      var durMin = parseDur(t.dur);
      var known = !!(fare && fare.minFare > 0);
      return {
        id: 'train:' + n + ':' + role, kind: 'train', mode: 'Train', modeIcon: 'train',
        short: 'train ' + n,
        totalTime: durMin + BUFFERS.train,
        durMin: durMin,
        cost: known ? {
          known: true, perPerson: fare.minFare, minFare: fare.minFare,
          classCode: fare.minClass, classLabel: fare.minLabel, classes: fare.classes || []
        } : { known: false },
        train: {
          n: n, name: t.name || ('Train ' + n), dep: t.dep, arr: t.arr, dur: t.dur,
          days: t.days, fromCode: t.fromCode, toCode: t.toCode
        },
        board: board, alight: alight,
        fareSource: source || null,
        fareKnown: known,
        dr: null
      };
    }
    var sorted = pool.slice().sort(function (a, b) {
      var d = parseDur(a.dur) - parseDur(b.dur);
      if (d) return d;
      return String(a.n).localeCompare(String(b.n));
    });
    var fastT = sorted[0];
    var fast = mk(fastT, 'fast');
    // fastest train that has no fare still competes for Fastest; note its missing fare honestly
    // cheapest = lowest known fare across pool (fall back to all valid if date pool has no fares)
    function cheapestFrom(arr) {
      var bestT = null, bestF = null;
      arr.forEach(function (t) {
        var f = faresMap ? faresMap[String(t.n)] : null;
        if (!f || !(f.minFare > 0)) return;
        if (!bestF || f.minFare < bestF.minFare || (f.minFare === bestF.minFare && parseDur(t.dur) < parseDur(bestT.dur))) {
          bestT = t; bestF = f;
        }
      });
      return bestT;
    }
    var cheapT = cheapestFrom(pool) || cheapestFrom(valid);
    var cheapest = null;
    if (cheapT) {
      var cheapN = String(cheapT.n);
      var fastFare = faresMap ? faresMap[String(fastT.n)] : null;
      var isSameAsFast = cheapN === String(fastT.n);
      if (!isSameAsFast) {
        cheapest = mk(cheapT, 'cheap');
      } else if (!fastFare) {
        // shouldn't happen: cheapestFrom only returns trains with fares
      }
    }
    var cands = [fast];
    if (cheapest) cands.push(cheapest);
    return { candidates: cands, note: note, fastestInfo: fast, cheapestInfo: cheapest };
  }

  /* ---------- Node self-check hook (pure helpers only) ---------- */
  if (typeof document === 'undefined') {
    globalThis.ShFindRoutes = {
      rankCandidates: rankCandidates, parseDur: parseDur, fmtDur: fmtDur, runsOn: runsOn,
      nextRunDay: nextRunDay, skyscannerUrl: skyscannerUrl, stationPairs: stationPairs,
      trainCandidates: trainCandidates, buildRoadCandidate: buildRoadCandidate, arcPoints: arcPoints,
      daysLabel: daysLabel, money: money
    };
    return;
  }

  /* ---------- DOM references / state ---------- */
  var doc = document;
  var section = doc.getElementById('find-routes');
  if (!section) return;
  var form = $('#frForm', section);
  var fromInput = $('#frFrom', section);
  var toInput = $('#frTo', section);
  var fromList = $('#frFromList', section);
  var toList = $('#frToList', section);
  var swapBtn = $('#frSwap', section);
  var dateInput = $('#frDate', section);
  var travellersSel = $('#frTravellers', section);
  var fuelInput = $('#frFuel', section);
  var mileageInput = $('#frMileage', section);
  var fuelHint = $('#frFuelHint', section);
  var statusEl = $('#frStatus', section);
  var errorEl = $('#frError', section);
  var errMsgEl = $('#frErrorMsg', section);
  var retryBtn = $('#frRetry', section);
  var goBtn = $('#frGo', section);
  var resultsEl = $('#frResults', section);
  var resFromEl = $('#frResFrom', section);
  var resToEl = $('#frResTo', section);
  var resMetaEl = $('#frResMeta', section);
  var resTitle = $('#frResTitle', section);
  var cardsEl = $('#frCards', section);
  var allModesEl = $('#frAllModes', section);
  var emptyEl = $('#frEmpty', section);
  var planEl = $('#frPlan', section);
  var timelineEl = $('#frTimeline', section);
  var beforeEl = $('#frBefore', section);
  var mapWrap = $('#frMapWrap', section);
  var mapEl = $('#frMap', section);
  var mapFallback = $('#frMapFallback', section);
  var geoBtn = $('#frGeo', section);
  var profileBar = $('#frProfileBar', section);
  var stopsEl = $('#frStops', section);
  var addStopBtn = $('#frAddStop', section);
  var layerBar = $('#frLayerBar', section);
  var routeInfoEl = $('#frRouteInfo', section);
  var streetToggle = $('#frStreetToggle', section);
  var shareBtn = $('#frShare', section);
  var saveBtn = $('#frSave', section);
  var exportBtn = $('#frExport', section);
  var nearbyChips = $('#frNearbyChips', section);
  var nearbyDetails = $('#frNearbyDetails', section);
  var nearbyList = $('#frNearbyList', section);
  var stepsDetails = $('#frStepsDetails', section);
  var streetPanel = $('#frStreetPanel', section);
  var streetViewer = $('#frStreetViewer', section);
  var streetFallback = $('#frStreetFallback', section);
  var toastEl = $('#frToast', section);

  var state = {
    places: null, placesPromise: null,
    prices: null, pricesPromise: null, fuelTouched: false,
    from: null, to: null,
    search: null, searchToken: 0,
    roadData: null, modelInfo: null, flightData: null,
    candidates: [], rank: null, selectedId: null,
    map: null, mapReady: false, mapRoute: null,
    markers: [], maplibrePromise: null,
    remoteToken: { from: 0, to: 0 },
    planToken: 0,
    profile: 'driving',
    stops: [],
    layerMode: 'vector',
    terrainOn: false,
    nearbyFilter: null,
    nearbyMarkers: [],
    streetOpen: false,
    streetViewer: null,
    savedRoutes: []
  };
  var memo = {};

  /* ---------- comboboxes ---------- */
  function loadPlaces() {
    if (state.places) return Promise.resolve(state.places);
    if (state.placesPromise) return state.placesPromise;
    state.placesPromise = fetch(PLACES_URL, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('places'); return r.json(); })
      .then(function (d) {
        var base = (d && d.places) || [];
        var pins = (d && d.pins) || {};
        var postal = (d && d.postal) || [];
        var offices = postal.map(function (row) {
          var label = row[0], pin = row[1], lat = row[2], lon = row[3];
          var meta = pins[pin] || {};
          return {
            id: 'p' + pin + '|' + label,
            kind: 'office',
            label: label,
            region: meta.state || '',
            detail: (meta.district ? meta.district + ' · ' : '') + (pin ? 'PIN ' + pin : ''),
            lat: lat,
            lon: lon,
            pincode: pin
          };
        });
        state.places = base.concat(offices);
        return state.places;
      })
      .catch(function () { state.placesPromise = null; state.places = []; return []; });
    return state.placesPromise;
  }
  function scorePlace(p, q, raw) {
    if (!q) return 0;
    var label = p.label.toLowerCase(), region = (p.region || '').toLowerCase();
    var code = (p.code || '').toLowerCase(), iata = (p.iata || '').toLowerCase();
    var upper = !!raw && raw === raw.toUpperCase();
    var kindPenalty = p.kind === 'office' ? 4 : 0;
    if (code && q === code) return upper ? 170 : 80;
    if (iata && q === iata) return upper ? 165 : 75;
    if (p.pincode && q === p.pincode) return 160 - kindPenalty;
    if (label === q) return 150 - kindPenalty;
    if (label.indexOf(q) === 0) return 100 - kindPenalty;
    if (region.indexOf(q) === 0) return 60 - kindPenalty;
    if (label.indexOf(' ' + q) >= 0) return 70 - kindPenalty;
    if (label.indexOf(q) >= 0) return 50 - kindPenalty;
    if (region.indexOf(q) >= 0) return 30 - kindPenalty;
    return 0;
  }
  function filterPlaces(query) {
    var raw = String(query || '').trim();
    var q = raw.toLowerCase();
    var list = state.places || [];
    if (!list.length) return [];
    if (!q) {
      return list.slice().sort(function (a, b) {
        var sa = (b.pop || 0) + (a.kind === 'city' ? 500000 : 0);
        var sb = (a.pop || 0) + (b.kind === 'city' ? 500000 : 0);
        return sb - sa;
      }).slice(0, 8);
    }
    var scored = [];
    for (var i = 0; i < list.length; i++) {
      var s = scorePlace(list[i], q, raw);
      if (s > 0) scored.push({ p: list[i], s: s });
    }
    scored.sort(function (a, b) {
      if (b.s !== a.s) return b.s - a.s;
      var pa = (a.p.pop || 0) + (a.p.kind === 'city' && a.p.stationCodes && a.p.stationCodes.length ? 250000 : 0);
      var pb = (b.p.pop || 0) + (b.p.kind === 'city' && b.p.stationCodes && b.p.stationCodes.length ? 250000 : 0);
      if (pb !== pa) return pb - pa;
      return a.p.label.localeCompare(b.p.label);
    });
    return scored.slice(0, 8).map(function (x) { return x.p; });
  }
  var combo = {};
  function displayPlace(p) {
    if (!p) return '';
    if (p.kind === 'station' && p.code) return p.label + ' (' + p.code + ')';
    return p.label;
  }
  function attachLocal(place) {
    if (!place || !place.lat || !place.lon || !state.places || !state.places.length) return;
    var stationCity = null, stationD = Infinity, airportCity = null, airportD = Infinity;
    for (var i = 0; i < state.places.length; i++) {
      var p = state.places[i];
      if (p.kind !== 'city') continue;
      var d = haversine([place.lat, place.lon], [p.lat, p.lon]);
      if (p.stationCodes && p.stationCodes.length && d < stationD) { stationD = d; stationCity = p; }
      if (p.iata && d < airportD) { airportD = d; airportCity = p; }
    }
    if (stationCity && stationD <= 250 && !(place.stationCodes && place.stationCodes.length)) place.stationCodes = stationCity.stationCodes.slice(0);
    if (airportCity && airportD <= 250 && !place.iata) { place.iata = airportCity.iata; place.iataKm = Math.round(airportD); }
  }
  function mergeSuggestions(local, remote) {
    var out = (local || []).slice();
    (remote || []).forEach(function (p) {
      if (out.some(function (x) {
        return (x.label && p.label && x.label.toLowerCase() === p.label.toLowerCase()) ||
          (Math.abs((x.lat || 0) - p.lat) < 0.004 && Math.abs((x.lon || 0) - p.lon) < 0.004);
      })) return;
      out.push(p);
    });
    return out.slice(0, 14);
  }
  function remoteCenter(which) {
    var other = which === 'from' ? state.to : state.from;
    return other && typeof other.lat === 'number' ? [other.lat, other.lon] : [22, 79];
  }
  function photonLookup(q, center) {
    var query = String(q || '').trim();
    if (query.length < 3) return Promise.resolve([]);
    var url = PLACE_URL + '?q=' + encodeURIComponent(query) +
      '&lat=' + encodeURIComponent(center[0]) + '&lon=' + encodeURIComponent(center[1]);
    return memoJSON('place:' + query.toLowerCase() + ':' + center[0].toFixed(2) + ':' + center[1].toFixed(2), url)
      .then(function (d) { return (d && d.ok && Array.isArray(d.places)) ? d.places : []; })
      .catch(function () { return []; });
  }
  function scheduleRemote(which) {
    var c = combo[which]; if (!c) return;
    var token = ++state.remoteToken[which];
    if (c.remoteTimer) clearTimeout(c.remoteTimer);
    c.remoteTimer = setTimeout(function () {
      photonLookup(c.input.value, remoteCenter(which)).then(function (list) {
        if (token !== state.remoteToken[which]) return;
        refreshCombo(which, list);
      });
    }, 280);
  }
  function closeCombo(which) {
    var c = combo[which]; if (!c) return;
    c.list.hidden = true;
    c.input.setAttribute('aria-expanded', 'false');
    c.input.removeAttribute('aria-activedescendant');
    c.active = -1;
  }
  function selectPlace(which, place) {
    var c = combo[which]; if (!c || !place) return;
    if (!place.stationCodes || !place.stationCodes.length) attachLocal(place);
    if (place.photon) place.photon = true;
    if (which === 'from') state.from = place; else state.to = place;
    c.input.value = displayPlace(place);
    c.input.removeAttribute('aria-invalid');
    closeCombo(which);
    state.remoteToken[which]++;
    if (c.remoteTimer) clearTimeout(c.remoteTimer);
    if (which === 'from') {
      if (!state.fuelTouched) applyPriceForOrigin();
    }
  }
  function paintCombo(which, items) {
    var c = combo[which]; if (!c) return;
    c.items = items;
    clear(c.list);
    c.active = -1;
    c.input.removeAttribute('aria-activedescendant');
    if (!items.length) {
      if (state.places && state.places.length) {
        var none = el('li', 'shfr-opt shfr-opt-none', 'No matching place');
        none.setAttribute('role', 'option');
        none.setAttribute('aria-disabled', 'true');
        c.list.appendChild(none);
        c.list.hidden = false;
        c.input.setAttribute('aria-expanded', 'true');
      } else {
        c.list.hidden = true;
        c.input.setAttribute('aria-expanded', 'false');
      }
      return;
    }
    items.forEach(function (p, i) {
      var li = el('li', 'shfr-opt');
      li.id = c.list.id + '-opt-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.dataset.idx = String(i);
      var main = el('span', 'shfr-opt-main');
      main.appendChild(el('span', 'shfr-opt-label', displayPlace(p)));
      var metaBits = [];
      if (p.region) metaBits.push(p.region);
      if (p.detail) metaBits.push(p.detail);
      if (p.kind === 'city') metaBits.push((p.stationCodes && p.stationCodes.length) ? 'Rail: ' + p.stationCodes.slice(0, 2).join(', ') : 'City');
      else if (p.kind !== 'station') metaBits.push(p.kind);
      if (p.iata) metaBits.push('Airport ' + p.iata);
      main.appendChild(el('span', 'shfr-opt-meta', metaBits.join(' \u00B7 ')));
      li.appendChild(main);
      var kind = p.kind === 'station' ? 'Station'
        : p.kind === 'city' ? (p.iata ? 'City + airport' : 'City')
        : p.kind;
      li.appendChild(el('span', 'shfr-opt-kind', kind));
      li.addEventListener('mousedown', function (ev) { ev.preventDefault(); selectPlace(which, p); });
      c.list.appendChild(li);
    });
    c.list.hidden = false;
    c.input.setAttribute('aria-expanded', 'true');
  }
  function setActive(which, idx) {
    var c = combo[which]; if (!c || !c.items || !c.items.length) return;
    var opts = c.list.querySelectorAll('.shfr-opt[role="option"]');
    if (!opts.length) return;
    if (idx < 0) idx = opts.length - 1;
    if (idx >= opts.length) idx = 0;
    for (var i = 0; i < opts.length; i++) opts[i].setAttribute('aria-selected', i === idx ? 'true' : 'false');
    c.active = idx;
    c.input.setAttribute('aria-activedescendant', opts[idx].id);
    if (opts[idx].scrollIntoView) opts[idx].scrollIntoView({ block: 'nearest' });
  }
  function refreshCombo(which, remote) {
    var c = combo[which]; if (!c) return;
    paintCombo(which, mergeSuggestions(filterPlaces(c.input.value), remote));
  }
  function initCombo(which) {
    var input = which === 'from' ? fromInput : toInput;
    var list = which === 'from' ? fromList : toList;
    if (!input || !list) return;
    var c = combo[which] = { input: input, list: list, items: [], active: -1 };
    function open(remote) {
      loadPlaces().then(function () {
        if (remote) scheduleRemote(which);
        else refreshCombo(which);
      });
    }
    input.addEventListener('focus', function () { open(false); });
    input.addEventListener('click', function () { open(false); });
    input.addEventListener('input', function () {
      if (which === 'from') state.from = null; else state.to = null;
      open(true);
    });
    input.addEventListener('keydown', function (ev) {
      var openNow = !list.hidden;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!openNow) { open(); return; }
        setActive(which, ev.key === 'ArrowDown' ? c.active + 1 : c.active - 1);
      } else if (ev.key === 'Enter') {
        if (openNow && c.active >= 0 && c.items[c.active]) {
          ev.preventDefault();
          selectPlace(which, c.items[c.active]);
        }
      } else if (ev.key === 'Escape') {
        if (openNow) { ev.preventDefault(); closeCombo(which); }
      } else if (ev.key === 'Tab') {
        closeCombo(which);
      }
    });
    input.addEventListener('blur', function () { setTimeout(function () { closeCombo(which); }, 120); });
  }
  initCombo('from');
  initCombo('to');

  /* ---------- use my location ---------- */
  function initGeo() {
    if (!geoBtn || !fromInput) return;
    geoBtn.addEventListener('click', function () {
      if (!('geolocation' in navigator)) {
        setStatus('Location is not available in this browser. Enter a place manually.');
        return;
      }
      geoBtn.disabled = true;
      setStatus('Finding your location\u2026');
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = Number(pos && pos.coords && pos.coords.latitude);
        var lon = Number(pos && pos.coords && pos.coords.longitude);
        if (!isFinite(lat) || !isFinite(lon) || lat < 6 || lat > 38 || lon < 68 || lon > 98) {
          geoBtn.disabled = false;
          setStatus('Your location is outside SaralHelp\u2019s India coverage. Enter a place manually.');
          return;
        }
        memoJSON('reverse:' + lat.toFixed(4) + ':' + lon.toFixed(4), REVERSE_URL + '?lat=' + lat + '&lon=' + lon)
          .then(function (d) {
            if (!d || !d.ok || !d.place) throw new Error('reverse');
            var place = d.place;
            place.id = 'geo:' + lat.toFixed(5) + ',' + lon.toFixed(5);
            place.kind = place.kind || 'Address';
            place.photon = true;
            attachLocal(place);
            state.from = place;
            fromInput.value = displayPlace(place);
            fromInput.removeAttribute('aria-invalid');
            closeCombo('from');
            state.remoteToken.from++;
            if (combo.from && combo.from.remoteTimer) clearTimeout(combo.from.remoteTimer);
            if (!state.fuelTouched) applyPriceForOrigin();
            geoBtn.disabled = false;
            setStatus('Using ' + place.label + ' as the starting point.');
          })
          .catch(function () {
            geoBtn.disabled = false;
            setStatus('Could not name your location. Enter a place manually.');
          });
      }, function (err) {
        geoBtn.disabled = false;
        setStatus(err && err.code === 1
          ? 'Location permission was denied. Enter a place manually.'
          : 'Could not get your location. Enter a place manually.');
      }, { timeout: 10000, maximumAge: 300000 });
    });
  }
  initGeo();

  /* ---------- toast ---------- */
  var toastTimer = null;
  function showToast(msg, kind) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = 'shfr-toast' + (kind === 'error' ? ' is-error' : kind === 'ok' ? ' is-ok' : '');
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 4000);
  }

  /* ---------- travel profile ---------- */
  function setProfile(profile) {
    state.profile = profile;
    Array.prototype.forEach.call(section.querySelectorAll('.shfr-profile-chip'), function (b) {
      b.setAttribute('aria-pressed', b.dataset.profile === profile ? 'true' : 'false');
    });
    if (state.search && state.roadData) refreshRoad();
  }
  Array.prototype.forEach.call(section.querySelectorAll('.shfr-profile-chip'), function (b) {
    b.addEventListener('click', function () { setProfile(b.dataset.profile); });
  });

  /* ---------- multi-stop ---------- */
  var stopSeq = 0;
  function addStop(place) {
    if (state.stops.length >= 6) { showToast('Maximum 6 intermediate stops.', 'error'); return; }
    state.stops.push({ id: 'stop-' + (++stopSeq), place: place || null });
    renderStops();
  }
  function removeStop(idx) {
    state.stops.splice(idx, 1);
    renderStops();
    if (state.search && state.modelInfo) refreshRoad();
  }
  function renderStops() {
    if (!stopsEl) return;
    clear(stopsEl);
    state.stops.forEach(function (s, idx) {
      var row = el('div', 'shfr-stop');
      row.appendChild(el('span', 'shfr-stop-n', String(idx + 1)));
      var wrap = el('div', 'shfr-input-wrap');
      var box = el('div', 'shfr-input-box');
      var input = el('input');
      input.type = 'text';
      input.placeholder = 'Stop ' + (idx + 1) + ' \u2014 city or PIN';
      input.setAttribute('role', 'combobox');
      input.setAttribute('aria-expanded', 'false');
      input.setAttribute('aria-autocomplete', 'list');
      input.value = s.place ? displayPlace(s.place) : '';
      input.dataset.stopIdx = String(idx);
      var list = el('ul', 'shfr-opts');
      list.setAttribute('role', 'listbox');
      list.hidden = true;
      box.appendChild(input);
      wrap.appendChild(box);
      wrap.appendChild(list);
      row.appendChild(wrap);
      var up = el('button', 'shfr-stop-btn');
      up.type = 'button';
      up.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M8 12V4m0 0L4.5 7.5M8 4l3.5 3.5"></path></svg>';
      up.setAttribute('aria-label', 'Move stop up');
      up.disabled = idx === 0;
      up.addEventListener('click', function () {
        if (idx > 0) { state.stops.splice(idx - 1, 0, state.stops.splice(idx, 1)[0]); renderStops(); if (state.search) refreshRoad(); }
      });
      row.appendChild(up);
      var rm = el('button', 'shfr-stop-btn shfr-stop-btn--remove');
      rm.type = 'button';
      rm.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"></path></svg>';
      rm.setAttribute('aria-label', 'Remove stop ' + (idx + 1));
      rm.addEventListener('click', function () { removeStop(idx); });
      row.appendChild(rm);
      stopsEl.appendChild(row);
      /* combobox for stop */
      input.addEventListener('input', function () {
        s.place = null;
        refreshStopCombo(list, input.value);
      });
      input.addEventListener('blur', function () { setTimeout(function () { list.hidden = true; }, 120); });
    });
    Array.prototype.forEach.call(section.querySelectorAll('.shfr-stop-n'), function (n, i) { n.textContent = String(i + 1); });
  }
  function refreshStopCombo(list, query) {
    var c = { list: list, items: filterPlaces(query), input: { value: query } };
    paintStopCombo(list, c.items);
  }
  function paintStopCombo(list, items) {
    clear(list);
    if (!items.length) { list.hidden = true; return; }
    items.forEach(function (p, i) {
      var li = el('li', 'shfr-opt');
      li.id = 'shfr-stop-opt-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.textContent = displayPlace(p);
      li.addEventListener('mousedown', function (ev) {
        ev.preventDefault();
        var input = list.parentElement.querySelector('input');
        var idx = parseInt(input.dataset.stopIdx, 10);
        if (!isNaN(idx) && state.stops[idx]) {
          state.stops[idx].place = p;
          input.value = displayPlace(p);
          list.hidden = true;
          if (state.search && state.modelInfo) refreshRoad();
        }
      });
      list.appendChild(li);
    });
    list.hidden = false;
  }
  if (addStopBtn) addStopBtn.addEventListener('click', function () { addStop(); });

  /* ---------- layer switcher ---------- */
  var OFM_LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';
  var ESRI_TILE = CONFIG.esriTile;
  var TERRARIUM_DEM = CONFIG.terrariumDem;
  function setLayerMode(mode) {
    state.layerMode = mode;
    Array.prototype.forEach.call(section.querySelectorAll('.shfr-layer-btn'), function (b) {
      b.setAttribute('aria-pressed', b.dataset.layer === mode ? 'true' : 'false');
    });
    if (!state.map || !state.mapReady) return;
    var map = state.map;
    if (mode === 'satellite') {
      var style = {
        version: 8,
        sources: { esri: { type: 'raster', tiles: [ESRI_TILE], tileSize: 256, attribution: '\u00A9 Esri, Maxar, Earthstar Geographics' } },
        layers: [{ id: 'satellite-bg', type: 'background', paint: { 'background-color': '#0b0b0b' } }, { id: 'satellite', type: 'raster', source: 'esri' }]
      };
      map.setStyle(style, { diff: false });
    } else {
      map.setStyle(OFM_LIBERTY, { diff: false });
    }
  }
  function toggleTerrain(on) {
    state.terrainOn = !!on;
    if (!state.map || !state.mapReady) return;
    if (state.terrainOn) {
      if (!state.map.getSource('shfr-dem')) {
        state.map.addSource('shfr-dem', { type: 'raster-dem', encoding: 'terrarium', tiles: [TERRARIUM_DEM], tileSize: 256, maxzoom: 15 });
      }
      state.map.setTerrain({ source: 'shfr-dem', exaggeration: 1.4 });
      state.map.setPitch(55);
    } else {
      state.map.setTerrain(null);
      state.map.setPitch(0);
    }
  }
  Array.prototype.forEach.call(section.querySelectorAll('.shfr-layer-btn'), function (b) {
    b.addEventListener('click', function () {
      setLayerMode(b.dataset.layer);
      toggleTerrain(b.dataset.layer === 'terrain');
    });
  });

  /* ---------- nearby places (Overpass) ---------- */
  var OVERPASS_URLS = CONFIG.overpass;
  var NEARBY_FILTERS = {
    fuel: '["amenity"~"^(fuel|charging_station)$"]',
    restaurant: '["amenity"="restaurant"]',
    cafe: '["amenity"="cafe"]',
    hospital: '["amenity"~"^(hospital|clinic)$"]',
    atm: '["amenity"="atm"]',
    parking: '["amenity"="parking"]'
  };
  function fetchNearby(filter) {
    if (!state.map || !state.mapReady) return Promise.resolve([]);
    var b = state.map.getBounds();
    var bbox = '(' + b.getSouth().toFixed(4) + ',' + b.getWest().toFixed(4) + ',' + b.getNorth().toFixed(4) + ',' + b.getEast().toFixed(4) + ')';
    var query = '[out:json][timeout:15];nwr' + bbox + NEARBY_FILTERS[filter] + ';out center 40;';
    var idx = 0;
    function tryNext() {
      if (idx >= OVERPASS_URLS.length) return Promise.resolve([]);
      return fetch(OVERPASS_URLS[idx] + '?data=' + encodeURIComponent(query), { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('overpass ' + r.status); return r.json(); })
        .then(function (d) {
          var els = (d && d.elements) || [];
          return els.filter(function (e) { return (e.lat || (e.center && e.center.lat)) && (e.lon || (e.center && e.center.lon)); })
            .slice(0, 40)
            .map(function (e) {
              return {
                id: e.type + '/' + e.id,
                label: (e.tags && (e.tags.name || e.tags.operator)) || 'Unnamed',
                lat: e.lat || e.center.lat,
                lon: e.lon || e.center.lon,
                tags: e.tags || {}
              };
            });
        })
        .catch(function () { idx++; return tryNext(); });
    }
    return tryNext();
  }
  function clearNearbyMarkers() {
    state.nearbyMarkers.forEach(function (m) { m.remove(); });
    state.nearbyMarkers = [];
  }
  var gl = null;
  function getGL() { return window.maplibregl || null; }
  function renderNearby(results) {
    clearNearbyMarkers();
    clear(nearbyList);
    if (!results.length) {
      nearbyList.appendChild(el('p', 'shfr-nearby-empty', 'No matching OpenStreetMap places visible in the current map view.'));
      return;
    }
    var GL = getGL();
    results.forEach(function (p) {
      var li = el('div', 'shfr-nearby-item');
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      var body = el('div');
      body.appendChild(el('span', 'shfr-nearby-item-label', p.label));
      var meta = [];
      if (p.tags && p.tags.amenity) meta.push(p.tags.amenity);
      if (p.tags && p.tags['cuisine']) meta.push(p.tags.cuisine);
      if (meta.length) body.appendChild(el('span', 'shfr-nearby-item-meta', meta.join(' \u00B7 ')));
      li.appendChild(body);
      var add = el('button', 'shfr-nearby-add');
      add.type = 'button';
      add.textContent = 'Add as stop';
      add.addEventListener('click', function (ev) {
        ev.stopPropagation();
        addStop({ id: 'osm:' + p.id, kind: 'place', label: p.label, region: '', lat: p.lat, lon: p.lon });
        showToast('Added ' + p.label + ' as a stop.', 'ok');
      });
      li.appendChild(add);
      li.addEventListener('click', function () {
        state.map.flyTo([p.lon, p.lat], Math.max(state.map.getZoom(), 15));
      });
      li.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); li.click(); } });
      nearbyList.appendChild(li);
      if (GL && state.map) {
        var node = doc.createElement('div');
        node.className = 'shfr-pin shfr-pin--stop';
        node.setAttribute('role', 'img');
        node.setAttribute('aria-label', p.label);
        node.appendChild(el('span', 'shfr-pin-dot'));
        state.nearbyMarkers.push(new GL.Marker({ element: node, anchor: 'center' }).setLngLat([p.lon, p.lat]).addTo(state.map));
      }
    });
  }
  Array.prototype.forEach.call(section.querySelectorAll('.shfr-nearby-chip'), function (chip) {
    chip.addEventListener('click', function () {
      var filter = chip.dataset.nearby;
      var on = chip.getAttribute('aria-pressed') === 'true';
      if (on) { chip.setAttribute('aria-pressed', 'false'); state.nearbyFilter = null; clearNearbyMarkers(); clear(nearbyList); nearbyList.appendChild(el('p', 'shfr-nearby-empty', 'Pick a filter above to see matching places.')); return; }
      Array.prototype.forEach.call(section.querySelectorAll('.shfr-nearby-chip'), function (c) { c.setAttribute('aria-pressed', 'false'); });
      chip.setAttribute('aria-pressed', 'true');
      state.nearbyFilter = filter;
      chip.disabled = true;
      showToast('Searching OpenStreetMap\u2026');
      fetchNearby(filter).then(function (results) {
        chip.disabled = false;
        showToast(results.length ? 'Found ' + results.length + ' nearby places.' : 'No matching places in view.', results.length ? 'ok' : '');
        renderNearby(results);
        if (nearbyDetails && !nearbyDetails.open) nearbyDetails.open = true;
      });
    });
  });

  /* ---------- street view (Mapillary) ---------- */
  var MAPILLARY_TOKEN = CONFIG.mapillaryToken;
  var MAPILLARY_JS = CONFIG.mapillaryJs;
  var MAPILLARY_CSS = CONFIG.mapillaryCss;
  /* moveTo() takes an image id, so find the nearest image with the Graph API first. */
  function nearestMapillaryImage(lon, lat) {
    var d = 0.01; /* ~1 km box; widened once if empty */
    function query(pad) {
      var bbox = [lon - pad, lat - pad, lon + pad, lat + pad].join(',');
      var url = CONFIG.mapillaryGraph + '?access_token=' + encodeURIComponent(MAPILLARY_TOKEN) +
        '&fields=id,computed_geometry&limit=100&bbox=' + bbox;
      return fetch(url).then(function (r) { return r.ok ? r.json() : { data: [] }; });
    }
    function closest(j) {
      var best = null, bestD = Infinity;
      (j.data || []).forEach(function (img) {
        var c = img.computed_geometry && img.computed_geometry.coordinates;
        if (!c) return;
        var dx = c[0] - lon, dy = c[1] - lat, dd = dx * dx + dy * dy;
        if (dd < bestD) { bestD = dd; best = img.id; }
      });
      return best;
    }
    return query(d).then(function (j) {
      var id = closest(j);
      return id || query(d * 8).then(closest);
    }).catch(function () { return null; });
  }
  function toggleStreetView() {
    state.streetOpen = !state.streetOpen;
    streetToggle.setAttribute('aria-pressed', state.streetOpen ? 'true' : 'false');
    streetPanel.hidden = !state.streetOpen;
    if (!state.streetOpen) return;
    if (!MAPILLARY_TOKEN) {
      streetFallback.textContent = 'Street view needs a free Mapillary access token. Add it in the JS config (CONFIG.mapillaryToken) to enable the 360\u00B0 viewer.';
      streetFallback.hidden = false;
      return;
    }
    var origin = state.search && state.search.from && typeof state.search.from.lon === 'number' ? state.search.from : null;
    streetFallback.textContent = 'Looking for street-level imagery nearby\u2026';
    streetFallback.hidden = false;
    loadMapillary().then(function (mly) {
      if (!state.streetViewer) {
        state.streetViewer = new mly.Viewer({
          container: 'frStreetViewer',
          accessToken: MAPILLARY_TOKEN,
          component: { cover: false, stats: false }
        });
      }
      if (!origin) {
        streetFallback.textContent = 'Search a place first, then open street view to see imagery there.';
        return;
      }
      return nearestMapillaryImage(origin.lon, origin.lat).then(function (id) {
        if (!id) {
          streetFallback.textContent = 'No street-level imagery near ' + (origin.name || 'this point') + ' yet. Mapillary is community-captured, so coverage is thin outside big cities.';
          return;
        }
        streetFallback.hidden = true;
        return state.streetViewer.moveTo(id).catch(function () {
          streetFallback.textContent = 'That street-level image could not be loaded. Try again in a moment.';
          streetFallback.hidden = false;
        });
      });
    }).catch(function () {
      streetFallback.textContent = 'Mapillary viewer could not load. Check your connection and try again.';
      streetFallback.hidden = false;
    });
  }
  var mapillaryPromise = null;
  function loadMapillary() {
    if (window.mapillary && window.mapillary.Viewer) return Promise.resolve(window.mapillary);
    if (mapillaryPromise) return mapillaryPromise;
    mapillaryPromise = new Promise(function (resolve, reject) {
      var link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = MAPILLARY_CSS;
      doc.head.appendChild(link);
      var s = doc.createElement('script');
      s.src = MAPILLARY_JS;
      s.async = true;
      s.onload = function () { if (window.mapillary && window.mapillary.Viewer) resolve(window.mapillary); else reject(new Error('mapillary')); };
      s.onerror = function () { mapillaryPromise = null; reject(new Error('mapillary')); };
      doc.head.appendChild(s);
    });
    return mapillaryPromise;
  }
  if (streetToggle) streetToggle.addEventListener('click', toggleStreetView);

  /* ---------- save / share / GPX ---------- */
  var STORAGE_KEY = 'sh-saved-routes';
  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch (e) { return []; }
  }
  function saveRoute() {
    if (!state.search) { showToast('Search a route first.', 'error'); return; }
    var entry = {
      label: state.search.from.label + ' \u2192 ' + state.search.to.label,
      from: { label: state.search.from.label, lat: state.search.from.lat, lon: state.search.from.lon },
      to: { label: state.search.to.label, lat: state.search.to.lat, lon: state.search.to.lon },
      profile: state.profile,
      stops: state.stops.map(function (s) { return s.place ? { label: s.place.label, lat: s.place.lat, lon: s.place.lon } : null; }).filter(Boolean),
      saved: new Date().toISOString()
    };
    var saved = loadSaved();
    saved.unshift(entry);
    if (saved.length > 20) saved = saved.slice(0, 20);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); showToast('Route saved locally.', 'ok'); }
    catch (e) { showToast('Could not save route (storage full).', 'error'); }
  }
  function shareRoute() {
    if (!state.search) { showToast('Search a route first.', 'error'); return; }
    var pts = [];
    if (state.search.from) pts.push([state.search.from.lon.toFixed(4), state.search.from.lat.toFixed(4)].join(','));
    state.stops.forEach(function (s) { if (s.place) pts.push([s.place.lon.toFixed(4), s.place.lat.toFixed(4)].join(',')); });
    if (state.search.to) pts.push([state.search.to.lon.toFixed(4), state.search.to.lat.toFixed(4)].join(','));
    var url = location.origin + location.pathname + '#wp=' + encodeURIComponent(pts.join(';')) + '&p=' + state.profile;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { showToast('Share link copied.', 'ok'); })
        .catch(function () { showToast(url); });
    } else showToast(url);
  }
  function exportGPX() {
    if (!state.search) { showToast('Search a route first.', 'error'); return; }
    var coords = (state.mapRoute && state.mapRoute.coords) || [];
    if (!coords.length) { showToast('No road route to export.', 'error'); return; }
    var wpts = [];
    if (state.search.from) wpts.push('<wpt lat="' + state.search.from.lat + '" lon="' + state.search.from.lon + '"><name>' + escXml(state.search.from.label) + '</name></wpt>');
    state.stops.forEach(function (s) { if (s.place) wpts.push('<wpt lat="' + s.place.lat + '" lon="' + s.place.lon + '"><name>' + escXml(s.place.label) + '</name></wpt>'); });
    if (state.search.to) wpts.push('<wpt lat="' + state.search.to.lat + '" lon="' + state.search.to.lon + '"><name>' + escXml(state.search.to.label) + '</name></wpt>');
    var trkpts = coords.map(function (c) { return '<trkpt lat="' + c[1] + '" lon="' + c[0] + '"></trkpt>'; }).join('');
    var gpx = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="SaralHelp" xmlns="http://www.topografix.com/GPX/1/1">\n' + wpts.join('\n') + '\n<trk><name>' + escXml(state.search.from.label + ' to ' + state.search.to.label) + '</name><trkseg>' + trkpts + '</trkseg></trk>\n</gpx>';
    var blob = new Blob([gpx], { type: 'application/gpx+xml' });
    var a = doc.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'saralhelp-route.gpx';
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    showToast('GPX downloaded.', 'ok');
  }
  function escXml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  if (saveBtn) saveBtn.addEventListener('click', saveRoute);
  if (shareBtn) shareBtn.addEventListener('click', shareRoute);
  if (exportBtn) exportBtn.addEventListener('click', exportGPX);

  /* ---------- fuel price defaults ---------- */
  function readFuel() {
    var f = parseFloat(fuelInput && fuelInput.value);
    var m = parseFloat(mileageInput && mileageInput.value);
    return { fuel: isFinite(f) && f > 0 ? f : 0, mileage: isFinite(m) && m > 0 ? m : 0 };
  }
  function nearestFuelCity(place) {
    var coord = place && typeof place.lat === 'number' ? [place.lat, place.lon] : FUEL_CITIES.Delhi;
    var best = null, bd = Infinity;
    Object.keys(FUEL_CITIES).forEach(function (city) {
      var d = haversine(coord, FUEL_CITIES[city]);
      if (d < bd) { bd = d; best = city; }
    });
    return best || 'Delhi';
  }
  function loadPrices() {
    if (state.prices || state.pricesPromise) return state.pricesPromise || Promise.resolve(state.prices);
    state.pricesPromise = fetch(PRICES_URL, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('prices'); return r.json(); })
      .then(function (d) {
        if (!d || !d.data) throw new Error('prices');
        state.prices = d;
        if (!state.fuelTouched) applyPriceForOrigin();
        return d;
      })
      .catch(function () {
        state.pricesPromise = null;
        if (fuelHint) fuelHint.textContent = 'Fuel price unavailable - enter today\u2019s local price to include road cost.';
        return null;
      });
    return state.pricesPromise;
  }
  function applyPriceForOrigin() {
    if (!fuelInput) return;
    if (state.fuelTouched) return;
    if (!state.prices || !state.prices.data) {
      fuelHint.textContent = 'Fuel price unavailable - enter today\u2019s local price to include road cost.';
      return;
    }
    var city = nearestFuelCity(state.from);
    var row = state.prices.data[city] || state.prices.data.Delhi;
    if (!row || !(row.petrol > 0)) return;
    fuelInput.value = String(row.petrol);
    var day = state.prices.day || String(state.prices.updated_at || '').slice(0, 10);
    fuelHint.textContent = city + ' petrol ' + money(row.petrol) + '/L on ' + fmtDateShort(day) +
      ' (goodreturns.in via SaralHelp' + (state.from ? '; nearest covered city' : '; default') + '). Editable.';
  }

  /* ---------- fetch helpers ---------- */
  function memoJSON(key, url) {
    if (Object.prototype.hasOwnProperty.call(memo, key)) return Promise.resolve(memo[key]);
    return fetch(url, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { memo[key] = d; return d; });
  }
  function stationPairs(from, to) {
    var a = (from && from.stationCodes) || [], b = (to && to.stationCodes) || [];
    if (!a.length || !b.length) return [];
    var combos = [[0, 0], [0, 1], [1, 0], [0, 2], [2, 0]];
    var seen = {}, out = [];
    combos.forEach(function (c) {
      if (c[0] < a.length && c[1] < b.length) {
        var k = a[c[0]] + ':' + b[c[1]];
        if (!seen[k]) { seen[k] = 1; out.push([a[c[0]], b[c[1]]]); }
      }
    });
    return out.slice(0, 5);
  }
  function railLookup(from, to) {
    var pairs = stationPairs(from, to);
    if (!pairs.length) return Promise.resolve({ ok: true, trains: [], none: 'no-station', pair: null, meta: null });
    var lastErr = null;
    function tryNext(i) {
      if (i >= pairs.length) {
        if (lastErr) return { ok: false, error: lastErr, trains: [], pair: null, meta: null };
        return { ok: true, trains: [], none: 'no-direct', pair: pairs[0], meta: null };
      }
      var p = pairs[i];
      return memoJSON('between:' + p[0] + ':' + p[1], RAIL_BETWEEN + '?from=' + encodeURIComponent(p[0]) + '&to=' + encodeURIComponent(p[1]))
        .then(function (d) {
          if (d && d.ok && Array.isArray(d.trains)) {
            if (d.trains.length) {
              return { ok: true, trains: d.trains, none: '', pair: p, meta: { from: d.from, to: d.to, count: d.count } };
            }
            lastErr = null;
            return tryNext(i + 1);
          }
          lastErr = (d && d.error) || 'source-failed';
          return tryNext(i + 1);
        })
        .catch(function () { lastErr = 'network'; return tryNext(i + 1); });
    }
    return Promise.resolve(tryNext(0));
  }
  function fareLookup(pair) {
    if (!pair) return Promise.resolve({ ok: false, map: {}, source: null });
    return memoJSON('fare:' + pair[0] + ':' + pair[1], FARE_URL + '?from=' + encodeURIComponent(pair[0]) + '&to=' + encodeURIComponent(pair[1]))
      .then(function (d) {
        if (!d || !d.ok || !Array.isArray(d.trains)) return { ok: false, map: {}, source: d && d.source ? d.source : null };
        var map = {};
        d.trains.forEach(function (t) { if (t && t.n) map[String(t.n)] = t; });
        return { ok: true, map: map, source: d.source || null };
      })
      .catch(function () { return { ok: false, map: {}, source: null }; });
  }
  function roadLookup(search) {
    var qs = 'fl=' + encodeURIComponent(search.from.lat) + '&fo=' + encodeURIComponent(search.from.lon) +
      '&tl=' + encodeURIComponent(search.to.lat) + '&to=' + encodeURIComponent(search.to.lon);
    var key = 'road:' + [search.from.lat, search.from.lon, search.to.lat, search.to.lon].map(function (n) { return Number(n).toFixed(3); }).join(',');
    return memoJSON(key, ROAD_URL + '?' + qs).catch(function () { return { ok: false, error: 'network' }; });
  }

  /* OSRM direct call for multi-stop / profile support */
  var OSRM_BASE = CONFIG.osrmBase;
  function fetchOSRMRoute(waypoints, profile) {
    var coords = waypoints.map(function (wp) { return [wp.lon, wp.lat]; }).join(';');
    var url = OSRM_BASE + profile + '/' + encodeURIComponent(coords) + '?overview=full&geometries=geojson&steps=true&alternatives=true';
    var key = 'osrm:' + profile + ':' + coords;
    if (memo[key]) return Promise.resolve(memo[key]);
    return fetch(url, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('osrm ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || d.code !== 'Ok' || !Array.isArray(d.routes) || !d.routes.length) return { ok: false, error: 'no-route' };
        var routes = d.routes.map(function (r) {
          return {
            ok: true,
            km: Math.round(r.distance / 1000 * 10) / 10,
            minutes: Math.max(1, Math.round(r.duration / 60)),
            geometry: r.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }),
            steps: (r.legs && r.legs[0] && r.legs[0].steps) ? r.legs[0].steps.slice(0, 120).map(function (s) {
              return {
                name: s.name || '',
                type: s.maneuver && s.maneuver.type || '',
                modifier: s.maneuver && s.maneuver.modifier || '',
                exit: s.maneuver && s.maneuver.exit || null,
                distance: s.distance || 0,
                duration: s.duration || 0,
                location: s.maneuver && s.maneuver.location ? s.maneuver.location : null
              };
            }) : [],
            stepsTruncated: r.legs && r.legs[0] && r.legs[0].steps && r.legs[0].steps.length > 120
          };
        });
        memo[key] = { ok: true, routes: routes, profile: profile };
        return memo[key];
      })
      .catch(function () { return { ok: false, error: 'network' }; });
  }

  /* ---------- rendering ---------- */
  function setStatus(text) { if (statusEl) statusEl.textContent = text || ''; }
  function setBusy(busy) {
    if (goBtn) {
      goBtn.disabled = !!busy;
      goBtn.classList.toggle('is-busy', !!busy);
      var lbl = goBtn.querySelector('.shfr-submit-lbl');
      if (lbl) lbl.textContent = busy ? 'Finding routes\u2026' : 'Find routes';
    }
    section.setAttribute('aria-busy', busy ? 'true' : 'false');
  }
  function showError(msg) {
    if (!errorEl) return;
    errorEl.hidden = false;
    if (errMsgEl) errMsgEl.textContent = msg;
    if (resultsEl) resultsEl.hidden = true;
  }
  function hideError() { if (errorEl) errorEl.hidden = true; }

  function iconSpan(name) {
    var s = el('span', 'shfr-ico');
    s.innerHTML = ICONS[name] || ICONS.arrow;
    return s;
  }
  function badgeClass(b) {
    return b.key === 'fast' ? 'is-fast' : b.key === 'eco' ? 'is-eco' : b.key === 'bal' ? 'is-bal' : 'is-runner';
  }
  function reasonFor(c, badges, cands) {
    var has = function (k) { return badges.some(function (b) { return b.key === k; }); };
    var parts = [];
    if (has('fast')) {
      var others = cands.filter(function (x) { return x.id !== c.id; }).sort(cmpTime);
      if (others.length && others[0].totalTime > c.totalTime) parts.push('Quickest by ' + fmtDur(others[0].totalTime - c.totalTime) + ' over ' + others[0].short);
      else parts.push('Quickest option found');
    }
    if (has('eco')) {
      var oc = cands.filter(function (x) { return x.id !== c.id && costsKnown(x); }).sort(function (a, b) { return a.cost.perPerson - b.cost.perPerson; });
      if (oc.length && oc[0].cost.perPerson > c.cost.perPerson) parts.push('Cheapest by ' + money(oc[0].cost.perPerson - c.cost.perPerson) + ' per person');
      else parts.push('Lowest known cost');
    }
    if (has('bal')) parts.push('Best mix of time and cost');
    if (!parts.length) parts.push('Next best option by time');
    return parts.join(' \u00B7 ');
  }
  function cardTitle(c) {
    if (c.kind === 'train') return c.train.n + ' ' + c.train.name;
    if (c.kind === 'road') return c.km.toLocaleString('en-IN') + ' km drive';
    return c.mode;
  }
  function costMain(c) {
    if (c.kind === 'road') {
      return c.cost.known ? money(c.cost.perPerson) : 'Fuel cost not set';
    }
    return c.cost.known ? money(c.cost.perPerson) : 'See IRCTC';
  }
  function costSub(c) {
    if (c.kind === 'road') {
      if (!c.cost.known) return 'Enter fuel price and mileage above';
      return money(c.cost.total) + ' fuel total \u00B7 tolls excluded';
    }
    if (c.cost.known) return 'per person \u00B7 ' + c.cost.classLabel + ' (' + c.cost.classCode + ')';
    return 'per person \u00B7 fare not returned';
  }
  function timeSub(c) {
    if (c.kind === 'train') return 'train ' + fmtDur(c.durMin) + ' + 30m station buffer';
    if (c.kind === 'road') return 'drive ' + fmtDur(c.driveMin) + ' \u00B7 no buffer';
    return '';
  }
  function renderCards() {
    if (!cardsEl) return;
    clear(cardsEl);
    var ids = (state.rank && state.rank.cards) || [];
    if (!ids.length) return;
    ids.forEach(function (id) {
      var c = state.candidates.find(function (x) { return x.id === id; });
      if (!c) return;
      var cardBadges = (state.rank.badges && state.rank.badges[id]) || [];
      var btn = el('button', 'shfr-card shfr-card--' + c.kind);
      btn.type = 'button';
      btn.dataset.cand = c.id;
      btn.setAttribute('aria-pressed', c.id === state.selectedId ? 'true' : 'false');
      var top = el('span', 'shfr-card-top');
      var badges = el('span', 'shfr-badges');
      cardBadges.forEach(function (b) { badges.appendChild(el('span', 'shfr-badge ' + badgeClass(b), b.label)); });
      top.appendChild(badges);
      top.appendChild(el('span', 'shfr-card-sel', 'Showing'));
      btn.appendChild(top);
      var mode = el('span', 'shfr-card-mode');
      mode.appendChild(iconSpan(c.modeIcon));
      mode.appendChild(el('span', 'shfr-card-mode-name', c.mode));
      mode.appendChild(el('span', 'shfr-card-mode-detail', cardTitle(c)));
      btn.appendChild(mode);
      var time = el('span', 'shfr-card-time', fmtDur(c.totalTime));
      time.appendChild(el('span', 'shfr-card-time-sub', timeSub(c)));
      btn.appendChild(time);
      var cost = el('span', 'shfr-card-cost', costMain(c));
      cost.appendChild(el('span', 'shfr-card-cost-sub', costSub(c)));
      btn.appendChild(cost);
      btn.appendChild(el('span', 'shfr-card-reason', reasonFor(c, cardBadges, state.candidates)));
      btn.addEventListener('click', function () { selectCandidate(c.id, true); });
      cardsEl.appendChild(btn);
    });
  }
  function selectCandidate(id, announce) {
    if (!state.candidates.some(function (c) { return c.id === id; })) return;
    state.selectedId = id;
    if (cardsEl) {
      Array.prototype.forEach.call(cardsEl.querySelectorAll('.shfr-card'), function (b) {
        b.setAttribute('aria-pressed', b.dataset.cand === id ? 'true' : 'false');
      });
    }
    var c = state.candidates.find(function (x) { return x.id === id; });
    if (c) renderPlan(c);
    if (announce) {
      var badges = (state.rank && state.rank.badges[id] || []).map(function (b) { return b.label; }).join(', ');
      setStatus('Showing ' + (badges || 'selected') + ' plan: ' + c.mode + ', ' + fmtDur(c.totalTime) + ', ' + costMain(c) + ' ' + costSub(c) + '.');
    }
  }

  function modeTile(kind, icon, title, sub, extra) {
    var tile = el('div', 'shfr-mode shfr-mode--' + kind);
    var ic = el('span', 'shfr-mode-ico');
    ic.innerHTML = ICONS[icon] || '';
    tile.appendChild(ic);
    var body = el('div', 'shfr-mode-body');
    body.appendChild(el('p', 'shfr-mode-name', title));
    if (sub) body.appendChild(el('p', 'shfr-mode-sub', sub));
    if (extra) body.appendChild(extra);
    tile.appendChild(body);
    return tile;
  }
  function extLink(href, label) {
    var a = el('a', 'shfr-link');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.appendChild(doc.createTextNode(label));
    var ic = el('span', 'shfr-ico shfr-ico-ext');
    ic.innerHTML = ICONS.ext;
    a.appendChild(ic);
    return a;
  }
  function renderAllModes() {
    if (!allModesEl) return;
    clear(allModesEl);
    allModesEl.appendChild(el('h4', 'shfr-all-head', 'All modes'));
    var grid = el('div', 'shfr-all-grid');
    var info = state.modelInfo || {};
    var search = state.search || {};
    var srcChecked = info.checked || '';

    /* Train */
    var trainCands = state.candidates.filter(function (c) { return c.kind === 'train'; });
    var fastInfo = info.fastestInfo || null;
    if (trainCands.length && fastInfo) {
      var tr = fastInfo.train;
      var boardCode = (fastInfo.board && fastInfo.board.code) || tr.fromCode || '';
      var alightCode = (fastInfo.alight && fastInfo.alight.code) || tr.toCode || '';
      var sub = fmtDur(fastInfo.durMin) + ' \u00B7 dep ' + fmtTime(tr.dep) + ' ' + boardCode + ' \u2192 arr ' + fmtTime(tr.arr) + ' ' + alightCode + ' \u00B7 ' + daysLabel(tr.days);
      var fares = info.fareMap || {};
      var fareBits = trainCands.map(function (c) {
        return c.cost.known ? money(c.cost.perPerson) + ' (' + c.cost.classCode + ')' : null;
      }).filter(Boolean);
      if (fareBits.length) sub += ' \u00B7 from ' + fareBits.join(' / ') + ' per person';
      else sub += ' \u00B7 fare not returned, check IRCTC';
      if (info.trainNote) sub += ' \u00B7 ' + info.trainNote;
      var extraT = null;
      if (info.fareSource && info.fareSource.checked) extraT = el('p', 'shfr-mode-note', 'Source: ' + info.fareSource.name + ', checked ' + info.fareSource.checked + '.');
      grid.appendChild(modeTile('train', 'train', 'Train \u00B7 ' + tr.n + ' ' + tr.name, sub, extraT));
    } else if (info.railOk === false) {
      grid.appendChild(modeTile('train', 'train', 'Train', 'Train data unavailable right now.'));
    } else if (info.railOk) {
      grid.appendChild(modeTile('train', 'train', 'Train', info.railNone === 'no-station' ? 'No railway station matched one of these places.' : 'No direct train found between these stations.'));
    }

    /* Road */
    if (state.roadData) {
      var rc = state.candidates.find(function (c) { return c.kind === 'road'; });
      var rsub = state.roadData.km.toLocaleString('en-IN') + ' km \u00B7 ' + fmtDur(state.roadData.minutes) + ' drive';
      if (rc && rc.cost.known) rsub += ' \u00B7 ' + money(rc.cost.total) + ' fuel total \u00B7 ' + money(rc.cost.perPerson) + ' per person';
      else rsub += ' \u00B7 enter fuel price and mileage for a fuel estimate';
      var rex = el('p', 'shfr-mode-note', 'Source: ' + (state.roadData.source ? state.roadData.source.name : 'OSRM') + ', checked ' + ((state.roadData.source && state.roadData.source.checked) || srcChecked) + ' \u00B7 tolls excluded.');
      grid.appendChild(modeTile('road', 'road', 'Road \u00B7 self-drive', rsub, rex));
    } else {
      grid.appendChild(modeTile('road', 'road', 'Road', 'Road route unavailable right now.'));
    }

    /* Flight - live or indicative fare from the server, else a duration estimate + View Flights */
    var flyKm = flightKm(search);
    var hasAirports = !!(search.from && search.from.iata && search.to && search.to.iata);
    if (!hasAirports) {
      var missing = [];
      if (!search.from || !search.from.iata) missing.push(search.from ? search.from.label : 'origin');
      if (!search.to || !search.to.iata) missing.push(search.to ? search.to.label : 'destination');
      grid.appendChild(modeTile('flight', 'flight', 'Flight', 'No airport in the dataset for ' + missing.join(' or ') + ' - no flight link generated.'));
    } else if (!flyKm) {
      var skyOnly = skyscannerUrl(search.from, search.to, search.date, search.travellers);
      grid.appendChild(modeTile('flight', 'flight', 'Flight \u00B7 compare on Skyscanner',
        'Airports ' + search.from.iata + ' \u2192 ' + search.to.iata + ' \u00B7 ' + fmtDateLong(search.date) + ' \u00B7 ' +
        search.travellers + ' traveller' + (search.travellers > 1 ? 's' : '') + '. No coordinates for these airports, so no fare can be quoted.',
        skyOnly ? extLink(skyOnly, 'Search flights on Skyscanner') : null));
    } else {
      var paxLabel = search.travellers + ' traveller' + (search.travellers > 1 ? 's' : '');
      var airports = search.from.iata + ' \u2192 ' + search.to.iata;
      var fd = state.flightData, fl = fd && fd.flight;
      if (fl) {
        var bits = [];
        if (fl.dep) bits.push('dep ' + fl.dep + (fl.arr ? ' \u2192 arr ' + fl.arr + (fl.nextDay ? ' +1' : '') : ''));
        if (fl.durationMin) bits.push(fmtDur(fl.durationMin));
        bits.push(fl.stops ? fl.stops + ' stop' + (fl.stops > 1 ? 's' : '') : 'nonstop');
        if (fl.priceTotal) {
          bits.push(search.travellers > 1
            ? money(fl.priceTotal) + ' for ' + paxLabel + ' \u00B7 ' + money(fl.price) + ' each'
            : money(fl.price) + ' from');
        }
        var flyExtra = el('div', 'shfr-mode-extra');
        if (fl.source === 'indicative') flyExtra.appendChild(el('span', 'shfr-badge is-ind', 'Indicative fare'));
        flyExtra.appendChild(el('p', 'shfr-mode-note',
          'Source: ' + (fl.source === 'indicative' ? 'Travelpayouts Data API' : 'Google Flights') + ', checked ' + (fd.checked || isoToday()) +
          '. One-way ' + fmtDateLong(search.date) + ' \u00B7 ' + paxLabel + ' \u00B7 ' + flyKm.toLocaleString('en-IN') + ' km great-circle. Fares change; the booking site is the final word.'));
        if (fl.link) flyExtra.appendChild(extLink(fl.link, fl.source === 'indicative' ? 'See this fare on Aviasales' : 'Compare on Google Flights'));
        grid.appendChild(modeTile('flight', 'flight', 'Flight \u00B7 ' + airports + (fl.airline ? ' \u00B7 ' + fl.airline : ''), bits.join(' \u00B7 '), flyExtra));
      } else {
        var estMin = flightEstimateMin(flyKm); /* same formula server-side, but the client's km is the one on screen */
        var viewLink = el('a', 'shfr-link', 'View Flights');
        viewLink.href = flightViewUrl(search);
        grid.appendChild(modeTile('flight', 'flight', 'Flight \u00B7 ' + airports,
          'Airports ' + search.from.iata + ' \u2192 ' + search.to.iata + ': ' + flyKm.toLocaleString('en-IN') + ' km great-circle \u00B7 about ' + fmtDur(estMin) +
          ' in the air (estimate, not a schedule) \u00B7 ' + fmtDateLong(search.date) + ' \u00B7 ' + paxLabel +
          '. ' + (flyKm < FLIGHT_MIN_KM
            ? 'Under ' + FLIGHT_MIN_KM + ' km, so no fare is looked up - the Flight desk has the booking links.'
            : 'No live fare came back for this route, so none is quoted.'), viewLink));
      }
    }
    allModesEl.appendChild(grid);
  }

  /* ---------- plan timeline ---------- */
  function addStep(ol, n, title, detailParts) {
    var li = el('li', 'shfr-step');
    li.appendChild(el('span', 'shfr-step-n', String(n)));
    var body = el('div', 'shfr-step-body');
    body.appendChild(el('h5', 'shfr-step-title', title));
    (detailParts || []).forEach(function (part) {
      if (part === null || part === undefined || part === '') return;
      if (typeof part === 'string') body.appendChild(el('p', 'shfr-step-text', part));
      else body.appendChild(part);
    });
    li.appendChild(body);
    ol.appendChild(li);
  }
  function linkLine(prefix, url, label, suffix) {
    var p = el('p', 'shfr-step-text');
    if (prefix) p.appendChild(doc.createTextNode(prefix + ' '));
    p.appendChild(extLink(url, label));
    if (suffix) p.appendChild(doc.createTextNode(' ' + suffix));
    return p;
  }
  function beforeList(items) {
    var wrap = el('div', 'shfr-before');
    wrap.appendChild(el('h5', 'shfr-before-title', 'Before you go'));
    var ul = el('ul', 'shfr-before-list');
    items.forEach(function (it) {
      var li = el('li');
      if (typeof it === 'string') li.textContent = it;
      else li.appendChild(it);
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
    return wrap;
  }
  var MODIFIERS = {
    left: 'left', right: 'right', 'sharp left': 'sharp left', 'sharp right': 'sharp right',
    'slight left': 'slightly left', 'slight right': 'slightly right',
    straight: 'straight ahead', uturn: 'around'
  };
  function turnInstruction(step) {
    var m = (step && step.maneuver) || {};
    var name = String(step && step.name || '').trim();
    var mod = MODIFIERS[m.modifier] || m.modifier || '';
    var onto = name ? ' onto ' + name : '';
    switch (m.type) {
      case 'depart': return 'Start' + (name ? ' on ' + name : ' the route');
      case 'arrive': return 'Arrive' + (name ? ' at ' + name : ' at the destination');
      case 'turn': return 'Turn ' + mod + onto;
      case 'new name': return 'Continue on ' + (name || 'the same road');
      case 'merge': return 'Merge ' + (mod ? mod + ' ' : '') + 'into ' + (name || 'the road');
      case 'fork': return 'Keep ' + (mod || 'ahead') + onto;
      case 'on ramp': return 'Take the ramp' + (mod ? ' ' + mod : '') + onto;
      case 'off ramp': return 'Take the exit' + (mod ? ' ' + mod : '') + onto;
      case 'end of road': return 'At the end of the road, ' + (mod ? 'turn ' + mod : 'continue') + onto;
      case 'continue': return 'Continue' + (mod ? ' ' + mod : '') + onto;
      case 'roundabout':
      case 'rotary':
      case 'roundabout turn': return 'At the roundabout' + (m.exit ? ', take exit ' + m.exit : '') + onto;
      case 'exit roundabout':
      case 'exit rotary': return 'Leave the roundabout' + (mod ? ' ' + mod : '') + onto;
      case 'notification': return 'Continue on ' + (name || 'the same road');
      default: return name ? 'Follow ' + name : 'Continue on the road';
    }
  }
  function fmtDistance(km) {
    var m = Math.max(0, Math.round((Number(km) || 0) * 1000));
    if (m < 1000) return m + ' m';
    return (m / 1000).toFixed(m % 1000 === 0 ? 0 : 1) + ' km';
  }
  function turnList(steps, truncated) {
    if (!Array.isArray(steps) || !steps.length) return null;
    var wrap = el('details', 'shfr-turns');
    var summary = el('summary', null, 'Show turn-by-turn directions (' + steps.length + ')');
    wrap.appendChild(summary);
    var ol = el('ol', 'shfr-turns-list');
    steps.forEach(function (s) {
      var li = el('li', 'shfr-turn');
      var text = turnInstruction(s);
      if (s && s.distance) text += ' \u00B7 ' + fmtDistance(s.distance / 1000);
      li.appendChild(el('span', 'shfr-turn-text', text));
      if (s && s.name && text.indexOf(s.name) === -1) li.appendChild(el('span', 'shfr-turn-name', s.name));
      ol.appendChild(li);
    });
    wrap.appendChild(ol);
    if (truncated) {
      wrap.appendChild(el('p', 'shfr-turn-note', 'Showing the first ' + steps.length + ' turns. The full road list is in OSRM.'));
    }
    wrap.appendChild(el('p', 'shfr-turn-note', 'Turns are the reported OSRM road sequence (OpenStreetMap data); traffic is not included.'));
    return wrap;
  }
  function renderPlan(cand) {
    if (!cand || !planEl) return;
    planEl.hidden = false;
    var token = ++state.planToken;
    planEl.dataset.kind = cand.kind;
    /* update route info bar */
    if (routeInfoEl && state.search) {
      var sub = (state.search.from.label + ' \u2192 ' + state.search.to.label);
      if (cand.kind === 'road' && cand.road) sub += ' \u00B7 ' + cand.road.km.toLocaleString('en-IN') + ' km \u00B7 ' + fmtDur(cand.road.minutes);
      else if (cand.kind === 'train' && cand.durMin) sub += ' \u00B7 ' + fmtDur(cand.durMin);
      routeInfoEl.textContent = sub;
    }
    var search = state.search;
    clear(timelineEl);
    clear(beforeEl);
    var step = 0;

    if (cand.kind === 'road') {
      var road = state.roadData || cand.road;
      var c = cand.cost;
      addStep(timelineEl, ++step, 'Drive ' + road.km.toLocaleString('en-IN') + ' km from ' + search.from.label + ' to ' + search.to.label, [
        'Driving route: ' + road.km.toLocaleString('en-IN') + ' km, about ' + fmtDur(road.minutes) + ' at the reported OSRM pace. Source: ' + (road.source ? road.source.name : 'OSRM') + ', checked ' + ((road.source && road.source.checked) || '') + '.',
        'Route time is the live OSRM estimate with no buffer. Actual traffic, stops and breaks will change it.',
        turnList(road.steps, road.stepsTruncated)
      ]);
      if (c.known) {
        addStep(timelineEl, ++step, 'Fuel for the drive', [
          road.km.toLocaleString('en-IN') + ' km \u00F7 ' + c.mileage + ' km/L = ' + c.litres.toFixed(1) + ' L \u00D7 ' + money(c.fuelPrice) + '/L = ' + money(c.total) + ' total fuel.',
          'Split across ' + c.travellers + ' traveller' + (c.travellers > 1 ? 's' : '') + ': ' + money(c.perPerson) + ' per person. Fuel price and mileage are editable assumptions above - change them to match your car and city.'
        ]);
      } else {
        addStep(timelineEl, ++step, 'Fuel for the drive', [
          'Enter a fuel price and mileage above to estimate fuel. Until then the road option is ranked on time only and excluded from cost ranking.'
        ]);
      }
      addStep(timelineEl, ++step, 'Tolls, parking and permits', [
        'Not included in this estimate. Check official NHAI toll information before you drive.',
        linkLine('', NHAI_URL, 'NHAI official website')
      ]);
      addStep(timelineEl, ++step, 'What to carry', [
        'Carry your driving licence, vehicle RC, insurance and PUC. Keep a FASTag for national highway toll plazas.'
      ]);
      beforeEl.appendChild(beforeList([
        'This is a self-drive estimate - no booking is needed.',
        'Fuel price is pre-filled from the nearest covered city in SaralHelp\u2019s price data; edit it if your city differs.',
        'Tolls, parking, state permits, food and stays are not included.',
        'Check your route and road conditions before leaving.'
      ]));
    } else if (cand.kind === 'train') {
      var tr = cand.train;
      var board = cand.board || { name: search.from.label, code: '' };
      var alight = cand.alight || { name: search.to.label, code: '' };
      var fsrc = cand.fareSource || {};
      addStep(timelineEl, ++step, 'Reach ' + (board.name || search.from.label) + (board.code ? ' (' + board.code + ')' : '') + ' 30 minutes before departure', [
        'Boarding station: ' + (board.name || search.from.label) + (board.code ? ' (' + board.code + ')' : '') + '. A 30-minute station buffer is added to the train time when ranking.'
      ]);
      var scheduleText = 'Departs ' + fmtTime(tr.dep) + ' \u2192 arrives ' + fmtTime(tr.arr) + ' \u00B7 ' + fmtDur(cand.durMin) + ' \u00B7 ' + daysLabel(tr.days) + '.';
      var detailParts = [scheduleText];
      if (state.modelInfo && state.modelInfo.trainNote) detailParts.push(state.modelInfo.trainNote);
      detailParts.push('Alight at ' + (alight.name || search.to.label) + (alight.code ? ' (' + alight.code + ')' : '') + '. Source: ' + ((state.modelInfo && state.modelInfo.railSource) || 'Indian Railways (erail.in)') + ', checked ' + ((state.modelInfo && state.modelInfo.checked) || '') + '.');
      addStep(timelineEl, ++step, 'Take train ' + tr.n + ' ' + tr.name, detailParts);
      if (cand.cost.known) {
        var parts = ['Cheapest class on this train: ' + cand.cost.classLabel + ' (' + cand.cost.classCode + ') at ' + money(cand.cost.perPerson) + ' per person.'];
        if (cand.cost.classes && cand.cost.classes.length > 1) {
          parts.push('Other classes on this train: ' + cand.cost.classes.slice(1).map(function (cl) { return cl.label + ' (' + cl.code + ') ' + money(cl.fare); }).join(' \u00B7 ') + '.');
        }
        if (fsrc.name) parts.push('Fare source: ' + fsrc.name + ', checked ' + (fsrc.checked || '') + '.');
        parts.push(linkLine('Book on the official Indian Railways channel:', IRCTC_URL, 'IRCTC train search'));
        addStep(timelineEl, ++step, 'Fare and booking', parts);
      } else {
        addStep(timelineEl, ++step, 'Fare and booking', [
          'A fare for this train was not returned by the data source, so it is excluded from cost ranking. The train still competes on time.',
          linkLine('Check the fare on the official Indian Railways channel:', IRCTC_URL, 'IRCTC train search')
        ]);
      }
      addStep(timelineEl, ++step, 'After booking', [
        'Carry an original photo ID accepted by Indian Railways. Check your coach and seat after the chart is prepared, and reach the station at least 30 minutes before departure.'
      ]);
      beforeEl.appendChild(beforeList([
        'Book only through IRCTC, the official Indian Railways booking channel.',
        'Fares are per person and exclude catering and other optional charges.',
        'Seat availability changes - check IRCTC before booking.',
        'Trains were filtered by the running days for ' + fmtDateLong(search.date) + '; verify the departure date and time on IRCTC.'
      ]));
    }

    drawMap(cand, token);
  }

  /* ---------- MapLibre map (lazy) ---------- */
  function isDark() { return doc.documentElement.getAttribute('data-theme') === 'dark'; }
  function mapFallbackOn() {
    if (mapEl) mapEl.hidden = true;
    if (mapFallback) mapFallback.hidden = false;
  }
  function routeColors() {
    return isDark()
      ? { casing: '#F2F7FC', road: '#5B9BFF', rail: '#5FD8E0' }
      : { casing: '#0A1F33', road: '#0A4FD6', rail: '#0F766E' };
  }
  function loadMaplibre() {
    if (window.maplibregl && window.maplibregl.Map) return Promise.resolve(window.maplibregl);
    if (state.maplibrePromise) return state.maplibrePromise;
    state.maplibrePromise = new Promise(function (resolve, reject) {
      var link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = MAPLIBRE_CSS;
      doc.head.appendChild(link);
      var s = doc.createElement('script');
      s.src = MAPLIBRE_JS;
      s.async = true;
      s.onload = function () { if (window.maplibregl && window.maplibregl.Map) resolve(window.maplibregl); else reject(new Error('maplibre')); };
      s.onerror = function () { state.maplibrePromise = null; reject(new Error('maplibre')); };
      doc.head.appendChild(s);
    });
    return state.maplibrePromise;
  }
  function setMarkers(map, from, to) {
    state.markers.forEach(function (m) { m.remove(); });
    state.markers = [];
    var gl = window.maplibregl;
    [['from', from], ['to', to]].forEach(function (pair) {
      var kind = pair[0], p = pair[1];
      if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return;
      var node = doc.createElement('div');
      node.className = 'shfr-pin shfr-pin--' + kind;
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', (kind === 'from' ? 'From: ' : 'To: ') + p.label);
      node.appendChild(el('span', 'shfr-pin-dot'));
      state.markers.push(new gl.Marker({ element: node, anchor: 'center' }).setLngLat([p.lon, p.lat]).addTo(map));
    });
  }
  function routeCoords(cand) {
    var from = state.search.from, to = state.search.to;
    var pts = (cand.kind === 'road' && cand.road && Array.isArray(cand.road.geometry) && cand.road.geometry.length > 1)
      ? cand.road.geometry
      : arcPoints([from.lat, from.lon], [to.lat, to.lon]);
    return pts.map(function (p) { return [p[1], p[0]]; });
  }
  function setRouteData(map, coords) {
    if (!map || !map.getSource('fr-route')) return;
    map.getSource('fr-route').setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: coords }
    });
  }
  function paintRouteLayers(map) {
    if (!map || !state.mapRoute) return;
    var colors = routeColors();
    if (!map.getSource('fr-route')) {
      map.addSource('fr-route', {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: state.mapRoute.coords } }
      });
    } else {
      setRouteData(map, state.mapRoute.coords);
    }
    if (!map.getLayer('fr-route-casing')) {
      map.addLayer({
        id: 'fr-route-casing', type: 'line', source: 'fr-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': colors.casing, 'line-width': 7, 'line-opacity': 0.75 }
      });
    } else {
      map.setPaintProperty('fr-route-casing', 'line-color', colors.casing);
    }
    if (!map.getLayer('fr-route')) {
      map.addLayer({
        id: 'fr-route', type: 'line', source: 'fr-route',
        layout: { 'line-cap': 'round', 'line-join': 'round', visibility: state.mapRoute.dashed ? 'none' : 'visible' },
        paint: { 'line-color': colors.road, 'line-width': 4, 'line-opacity': 0.96 }
      });
    } else {
      map.setPaintProperty('fr-route', 'line-color', colors.road);
      map.setLayoutProperty('fr-route', 'visibility', state.mapRoute.dashed ? 'none' : 'visible');
    }
    if (!map.getLayer('fr-route-dashed')) {
      map.addLayer({
        id: 'fr-route-dashed', type: 'line', source: 'fr-route',
        layout: { 'line-cap': 'round', 'line-join': 'round', visibility: state.mapRoute.dashed ? 'visible' : 'none' },
        paint: { 'line-color': colors.rail, 'line-width': 3.4, 'line-opacity': 0.96, 'line-dasharray': [1.4, 1.6] }
      });
    } else {
      map.setPaintProperty('fr-route-dashed', 'line-color', colors.rail);
      map.setLayoutProperty('fr-route-dashed', 'visibility', state.mapRoute.dashed ? 'visible' : 'none');
    }
  }
  function animateRoute(map, coords, dashed) {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !map || !map.getSource('fr-route')) { setRouteData(map, coords); return; }
    var i = 1, last = coords.length;
    var step = Math.max(1, Math.ceil(last / 70));
    function tick() {
      if (i >= last) { setRouteData(map, coords); return; }
      setRouteData(map, coords.slice(0, i));
      i += step;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  function fitRouteBounds(map, coords) {
    if (!coords || coords.length < 2) return;
    var minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
    coords.forEach(function (c) {
      if (c[0] < minLon) minLon = c[0];
      if (c[0] > maxLon) maxLon = c[0];
      if (c[1] < minLat) minLat = c[1];
      if (c[1] > maxLat) maxLat = c[1];
    });
    map.fitBounds([[minLon, minLat], [maxLon, maxLat]], {
      padding: { top: 66, bottom: 66, left: 42, right: 42 },
      maxZoom: 14,
      duration: 0,
      animate: false
    });
  }
  function ensureMap() {
    if (state.map) return Promise.resolve(state.map);
    return loadMaplibre().then(function (gl) {
      if (state.map) return state.map;
      return new Promise(function (resolve, reject) {
        try {
          var map = new gl.Map({
            container: mapEl,
            style: OFM_LIBERTY,
            center: [79, 22],
            zoom: 3.7,
            attributionControl: true,
            interactive: true,
            scrollZoom: false,
            boxZoom: true,
            maxBounds: INDIA_BOUNDS,
            minZoom: 2.5,
            maxZoom: 16,
            pitchWithRotate: true
          });
          state.map = map;
          map.on('load', function () { state.mapReady = true; resolve(map); });
          map.on('style.load', function () {
            paintRouteLayers(map);
            if (state.mapRoute) fitRouteBounds(map, state.mapRoute.coords);
            if (state.search && state.search.from && state.search.to) setMarkers(map, state.search.from, state.search.to);
            if (state.terrainOn) toggleTerrain(true);
          });
          map.addControl(new gl.NavigationControl({ showCompass: true, showZoom: true, visualizePitch: true }), 'top-right');
          map.addControl(new gl.FullscreenControl(), 'top-right');
          map.addControl(new gl.ScaleControl({ unit: 'metric' }), 'bottom-left');
          if (typeof MutationObserver !== 'undefined') {
            new MutationObserver(function () {
              if (state.map && state.layerMode !== 'satellite') map.setStyle(OFM_LIBERTY, { diff: false });
            }).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
          }
        } catch (err) {
          state.map = null;
          reject(err);
        }
      });
    });
  }
  function arcPoints(a, b) {
    var lat1 = a[0], lon1 = a[1], lat2 = b[0], lon2 = b[1];
    var mx = (lat1 + lat2) / 2, my = (lon1 + lon2) / 2;
    var dx = lon2 - lon1, dy = lat2 - lat1;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len, ny = dx / len;
    var bend = Math.min(2.4, Math.max(0.25, len * 0.17));
    var cx = mx + nx * bend, cy = my + ny * bend;
    var pts = [];
    for (var i = 0; i <= 40; i++) {
      var t = i / 40, u = 1 - t;
      pts.push([u * u * lat1 + 2 * u * t * cx + t * t * lat2, u * u * lon1 + 2 * u * t * cy + t * t * lon2]);
    }
    return pts;
  }
  function drawMap(cand, token) {
    if (!mapWrap || !mapEl) return;
    mapEl.hidden = false;
    if (mapFallback) mapFallback.hidden = true;
    ensureMap().then(function (map) {
      if (token !== state.planToken || !state.search) return;
      var from = state.search.from, to = state.search.to;
      setMarkers(map, from, to);
      var coords = routeCoords(cand);
      state.mapRoute = { coords: coords, dashed: cand.kind !== 'road' };
      mapEl.setAttribute('aria-label', cand.kind === 'road'
        ? 'Map showing the OSRM driving route from ' + from.label + ' to ' + to.label + ', ' + cand.road.km.toLocaleString('en-IN') + ' km, about ' + fmtDur(cand.road.minutes) + '.'
        : 'Schematic map arc, not the actual rail alignment, from ' + from.label + ' to ' + to.label + '.');
      paintRouteLayers(map);
      if (token !== state.planToken) return;
      animateRoute(map, coords, state.mapRoute.dashed);
      fitRouteBounds(map, coords);
    }).catch(function () { mapFallbackOn(); });
  }

  /* ---------- model assembly ---------- */
  function applyModel(modelInfo, roadRes, railRes, fareRes) {
    state.modelInfo = modelInfo;
    var search = state.search;
    var fuel = readFuel();
    var cands = [];
    var tc = trainCandidates(railRes && railRes.trains, fareRes && fareRes.map, search.date, modelInfo.board, modelInfo.alight, fareRes && fareRes.source);
    modelInfo.trainNote = tc.note || '';
    modelInfo.fastestInfo = tc.fastestInfo;
    tc.candidates.forEach(function (c) { cands.push(c); });
    var roadCand = buildRoadCandidate(state.roadData, search, fuel);
    if (roadCand) cands.push(roadCand);
    state.candidates = cands;
    state.rank = rankCandidates(cands);
    if (!state.selectedId || !cands.some(function (c) { return c.id === state.selectedId; })) {
      state.selectedId = state.rank.cards.length ? state.rank.cards[0] : null;
    }
    renderCards();
    renderAllModes();
    if (emptyEl) emptyEl.hidden = !!cands.length;
    var sel = cands.find(function (c) { return c.id === state.selectedId; });
    if (sel) renderPlan(sel);
    else if (planEl) { planEl.hidden = true; state.planToken++; }
  }
  function refreshRoad() {
    if (!state.search || !state.modelInfo) return;
    var prev = state.selectedId;
    var ids = state.candidates.map(function (c) { return c.id; });
    state.selectedId = ids.indexOf(prev) >= 0 ? prev : state.selectedId;
    var hasStops = state.stops.some(function (s) { return s.place; });
    var isDriving = state.profile === 'driving';
    if (hasStops || !isDriving) {
      var wps = [state.search.from];
      state.stops.forEach(function (s) { if (s.place) wps.push(s.place); });
      wps.push(state.search.to);
      fetchOSRMRoute(wps, state.profile).then(function (d) {
        if (d && d.ok) { state.roadData = d.routes[0]; }
        applyModel(state.modelInfo, state.roadData, { trains: state.modelInfo.railTrains || [], ok: state.modelInfo.railOk }, { map: state.modelInfo.fareMap || {}, ok: state.modelInfo.fareOk, source: state.modelInfo.fareSource });
      });
    } else {
      applyModel(state.modelInfo, state.roadData, { trains: state.modelInfo.railTrains || [], ok: state.modelInfo.railOk }, { map: state.modelInfo.fareMap || {}, ok: state.modelInfo.fareOk, source: state.modelInfo.fareSource });
    }
  }

  function updateBoardHead(search) {
    if (resFromEl) resFromEl.textContent = search.from.label;
    if (resToEl) resToEl.textContent = search.to.label;
    if (resMetaEl) resMetaEl.textContent = fmtDateLong(search.date) + ' \u00B7 ' + search.travellers + ' traveller' + (search.travellers > 1 ? 's' : '') + ' \u00B7 ranked from live road + rail data';
  }

  /* ---------- search flow ---------- */
  function validate() {
    var bad = null;
    [fromInput, toInput].forEach(function (inp) { inp.removeAttribute('aria-invalid'); });
    if (!state.from) { fromInput.setAttribute('aria-invalid', 'true'); bad = bad || fromInput; }
    if (!state.to) { toInput.setAttribute('aria-invalid', 'true'); bad = bad || toInput; }
    if (bad) {
      setStatus('Choose both a From and a To place from the suggestions.');
      bad.focus();
      return false;
    }
    if (state.from.id === state.to.id) {
      toInput.setAttribute('aria-invalid', 'true');
      setStatus('From and To must be different places.');
      toInput.focus();
      return false;
    }
    var d = dateInput && dateInput.value ? dateInput.value : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      if (dateInput) { dateInput.value = isoToday(); dateInput.removeAttribute('aria-invalid'); }
      d = dateInput ? dateInput.value : isoToday();
    }
    return true;
  }

  function runSearch() {
    if (!validate()) return;
    var dateISO = dateInput.value || isoToday();
    var travellers = Math.min(9, Math.max(1, parseInt(travellersSel.value, 10) || 1));
    travellersSel.value = String(travellers);
    var token = ++state.searchToken;
    state.selectedId = null;
    state.roadData = null;
    setStatus('Checking trains and the road route\u2026');
    hideError();
    setBusy(true);
    resultsEl.hidden = true;
    planEl.hidden = true;

    Promise.all([loadPrices(), loadPlaces()]).then(function () {
      if (!state.fuelTouched) applyPriceForOrigin();
      var search = { from: state.from, to: state.to, date: dateISO, travellers: travellers };
      state.search = search;
      state.flightData = null;
      flightLookup(search).then(function (fd) {
        if (token !== state.searchToken) return;
        state.flightData = fd;
        if (resultsEl && !resultsEl.hidden) renderAllModes();
      });
      /* multi-stop + profile: call OSRM directly */
      var hasStops = state.stops.some(function (s) { return s.place; });
      var isDriving = state.profile === 'driving';
      var roadP;
      if (hasStops || !isDriving) {
        var wps = [search.from];
        state.stops.forEach(function (s) { if (s.place) wps.push(s.place); });
        wps.push(search.to);
        roadP = fetchOSRMRoute(wps, state.profile).then(function (d) {
          return d && d.ok ? d.routes[0] : { ok: false, error: d && d.error || 'no-route' };
        });
      } else {
        roadP = roadLookup(search);
      }
      var railP = railLookup(search.from, search.to).then(function (rr) {
        if (!rr.ok || !rr.trains.length) return { rail: rr, fare: { ok: false, map: {}, source: null } };
        return fareLookup(rr.pair).then(function (fr) { return { rail: rr, fare: fr }; });
      }).catch(function () { return { rail: { ok: false, error: 'network', trains: [] }, fare: { ok: false, map: {}, source: null } }; });
      return Promise.all([roadP, railP]).then(function (arr) {
        if (token !== state.searchToken) return;
        var roadRes = arr[0], railRes = arr[1].rail, fareRes = arr[1].fare;
        var roadOk = !!(roadRes && roadRes.ok);
        var railOk = !!(railRes && railRes.ok);
        if (!roadOk && !railOk) {
          setBusy(false);
          setStatus('');
          showError('We could not reach the train and road data right now. Check your connection and try again.');
          return;
        }
        state.roadData = roadOk ? roadRes : null;
        var meta = (railRes && railRes.meta) || null;
        var board = (meta && meta.from) ? meta.from : { name: search.from.label, code: railRes && railRes.pair ? railRes.pair[0] : '' };
        var alight = (meta && meta.to) ? meta.to : { name: search.to.label, code: railRes && railRes.pair ? railRes.pair[1] : '' };
        var checked = (roadRes && roadRes.source && roadRes.source.checked) || (railRes && railRes.meta && '') || '';
        var modelInfo = {
          railOk: railOk,
          railError: railRes ? railRes.error || '' : '',
          railNone: railRes ? railRes.none || '' : '',
          railSource: (railRes && railRes.source && railRes.source.name) || 'Indian Railways timetable data via erail.in',
          railTrains: (railRes && railRes.trains) || [],
          fareOk: !!(fareRes && fareRes.ok),
          fareMap: (fareRes && fareRes.map) || {},
          fareSource: (fareRes && fareRes.source) || null,
          board: board,
          alight: alight,
          checked: checked || isoToday()
        };
        state.selectedId = null;
        updateBoardHead(search);
        resultsEl.hidden = false;
        applyModel(modelInfo, roadRes, railRes, fareRes);
        /* show the map immediately \u2014 the user asked for it */
        if (planEl && planEl.hidden && state.selectedId) {
          var first = state.candidates.find(function (c) { return c.id === state.selectedId; });
          if (first) renderPlan(first);
        }
        setBusy(false);
        setStatus(state.candidates.length ? 'Found ' + state.candidates.length + ' ranked options across train and road.' : 'No direct train or road option was found for this pair.');
        if (resTitle && resTitle.focus) {
          try { resTitle.focus({ preventScroll: false }); } catch (e) { resTitle.focus(); }
        }
      });
    }).catch(function () {
      if (token !== state.searchToken) return;
      setBusy(false);
      setStatus('');
      showError('Something went wrong while finding routes. Please try again.');
    });
  }

  /* ---------- events ---------- */
  if (form) form.addEventListener('submit', function (ev) { ev.preventDefault(); runSearch(); });
  if (retryBtn) retryBtn.addEventListener('click', function () { hideError(); runSearch(); });
  if (swapBtn) swapBtn.addEventListener('click', function () {
    var f = state.from, t = state.to;
    state.from = t; state.to = f;
    if (fromInput) fromInput.value = displayPlace(state.from);
    if (toInput) toInput.value = displayPlace(state.to);
    [fromInput, toInput].forEach(function (i) { if (i) i.removeAttribute('aria-invalid'); });
    if (!state.fuelTouched) applyPriceForOrigin();
    setStatus(state.from && state.to ? 'Swapped origin and destination.' : 'Swap needs both places chosen.');
  });
  if (dateInput) { dateInput.value = isoToday(); dateInput.min = isoToday(); }
  if (fuelInput) fuelInput.addEventListener('input', function () {
    state.fuelTouched = true;
    if (fuelHint) fuelHint.textContent = 'Using your figure. Clear the field to drop the fuel estimate.';
    if (state.search && state.modelInfo) refreshRoad();
  });
  if (mileageInput) mileageInput.addEventListener('input', function () {
    if (state.search && state.modelInfo) refreshRoad();
  });
  if (travellersSel) {
    clear(travellersSel);
    for (var i = 1; i <= 9; i++) {
      var o = doc.createElement('option');
      o.value = String(i); o.textContent = i === 1 ? '1 traveller' : i + ' travellers';
      travellersSel.appendChild(o);
    }
    travellersSel.value = '1';
  }
  // paint icons that are server-rendered placeholders if any
  Array.prototype.forEach.call(section.querySelectorAll('[data-shfr-icon]'), function (n) {
    var k = n.getAttribute('data-shfr-icon');
    if (ICONS[k]) n.innerHTML = ICONS[k];
  });

  // first focus warms the places dataset so the first suggestion paint is instant
  [fromInput, toInput].forEach(function (inp) {
    if (!inp) return;
    inp.addEventListener('focus', function once() { loadPlaces(); inp.removeEventListener('focus', once); }, { once: true });
  });
  loadPrices();

  /* test hook for the pure helpers (node) */
  globalThis.ShFindRoutes = {
    rankCandidates: rankCandidates, parseDur: parseDur, fmtDur: fmtDur, runsOn: runsOn,
    nextRunDay: nextRunDay, skyscannerUrl: skyscannerUrl, stationPairs: stationPairs,
    trainCandidates: trainCandidates, buildRoadCandidate: buildRoadCandidate, arcPoints: arcPoints,
    daysLabel: daysLabel, money: money
  };
})();
