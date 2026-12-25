/* SaralHelp Local — MLA / MP profiles below the map (page 16).
   Served from R2: https://saralhelp.com/media/site/local-reps.v14.js
   Before any PIN/place search it shows the President, Prime Minister and Vice President of India
   in the leaders showcase (wp/local-leaders.css). On the first shmap:place event (same event the
   map and widgets use) it fetches the MyNeta (ADR) index from R2, matches district / constituency /
   PC, and renders the MLA and MP cards with affidavit data: age, party, education, relatives,
   professions, assets, liabilities, ITR income and criminal cases. Fields not present in affidavits
   are shown as not published instead of being estimated. */
(function () {
  'use strict';
  var BASE = 'https://saralhelp.com/media/site/data/reps/';
  var PINS_URL = BASE + 'pins.json';
  var root = document.getElementById('local-reps');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var subEl = $('shrep-sub'), tagEl = $('shrepTag'), pickersEl = $('shrepPickers'), mlaPills = $('shrepMlaPills'), mpPills = $('shrepMpPills'), mlcRow = $('shrepMlcRow'), mlcPills = $('shrepMlcPills');
  var gridEl = $('shrepGrid'), emptyEl = $('shrepEmpty');

  var indexPromise = null, indexData = null, detailCache = {}, pinsPromise = null, pinsData = null;
  var verifiedFields = {}, verifiedLoaded = false, verifiedPromise = null, queuedIds = {};
  function loadVerified() {
    if (!verifiedPromise) {
      var bucket = Math.floor(Date.now() / 300000);
      verifiedPromise = fetch(BASE + 'verified-fields.v1.json?v=' + bucket, { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('verified ' + r.status); return r.json(); })
        .then(function (d) { verifiedFields = (d && typeof d === 'object') ? d : {}; verifiedLoaded = true; return verifiedFields; })
        .catch(function () { verifiedFields = verifiedFields || {}; return verifiedFields; });
    }
    return verifiedPromise;
  }
  // On-demand public-record lookup: queue this representative for the NIM worker once per session
  // when the card is shown, unless it was already checked in the last 21 days.
  function queueRep(r) {
    if (!r || !r.id || queuedIds[r.id]) return;
    var v = verifiedFields[r.id];
    if (v) {
      var age = Date.now() - Date.parse(v.checked || 0);
      if (isFinite(age) && age >= 0 && age < 21 * 86400000) return;
    }
    queuedIds[r.id] = 1;
    try {
      fetch('/wp-json/local/v1/enrich-queue', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ id: r.id, house: r.house, name: r.name, constituency: r.constituency, state: r.state })
      }).catch(function () {});
    } catch (e) { /* queueing must never block the card */ }
  }
  var state = { mlas: [], mps: [], mlcs: [], showList: [], mpFallback: false, mlaFallback: false, selMla: null, selMp: null, selMlc: null, place: '', stateName: '', councilState: '', loading: 0, pinLabel: '', pinGeo: '', pinMlasEmpty: false, pinMpsEmpty: false };

  // Constitutional leaders shown under MyNeta before a PIN/place search. Facts checked against
  // presidentofindia.nic.in, vicepresidentofindia.nic.in and pmindia.gov.in (updated 25 Dec 2026).
  var LEADERS = [
    {
      id: 'president', title: 'President of India', eyebrow: 'President of India',
      role1: 'PRESIDENT', role2: 'OF INDIA', name: 'Smt. Droupadi Murmu',
      intro: 'Smt. Droupadi Murmu was sworn in as the 15th President of India on 25 July 2022. She previously served as the Governor of Jharkhand from 2015 to 2021.',
      photo: 'https://saralhelp.com/media/site/leaders/president-of-india.v1.jpg',
      photoAlt: 'Official portrait of President Droupadi Murmu',
      sinceShort: 'Since 25 July 2022',
      facts: [['Sworn in', '25 Jul 2022'], ['Born', '20 Jun 1958'], ['Prior office', 'Governor, Jharkhand']],
      ctaLabel: 'Official profile', ctaUrl: 'https://presidentofindia.nic.in/Profile',
      contactLabel: 'Contact Rashtrapati Bhavan', contactUrl: 'https://presidentofindia.nic.in/contact-us',
      cardRole: 'HEAD OF STATE', cardSub: 'Supreme Commander of the Armed Forces'
    },
    {
      id: 'pm', title: 'Prime Minister of India', eyebrow: 'Prime Minister of India',
      role1: 'PRIME', role2: 'MINISTER', name: 'Shri Narendra Modi',
      intro: 'Shri Narendra Modi was sworn in as Prime Minister of India on 9 June 2024 for a third consecutive term. He previously served as Chief Minister of Gujarat from 2001 to 2014.',
      photo: 'https://saralhelp.com/media/site/leaders/prime-minister.v1.jpg',
      photoAlt: 'Official portrait of Prime Minister Narendra Modi',
      sinceShort: 'Since 9 June 2024',
      facts: [['Sworn in', '9 Jun 2024'], ['Born', '17 Sep 1950'], ['Prior office', 'CM, Gujarat']],
      ctaLabel: 'Official profile', ctaUrl: 'https://www.pmindia.gov.in/en/pms-profile/',
      contactLabel: 'Write to the PM', contactUrl: 'https://www.pmindia.gov.in/en/interact-with-honble-pm/',
      cardRole: 'HEAD OF GOVERNMENT', cardSub: 'Leads the Union Council of Ministers'
    },
    {
      id: 'vp', title: 'Vice President of India', eyebrow: 'Vice President · Deputy to the President',
      role1: 'VICE', role2: 'PRESIDENT', name: 'Shri C. P. Radhakrishnan',
      intro: 'Shri C. P. Radhakrishnan assumed office as the 15th Vice President of India on 12 September 2025. He is the ex-officio Chairman of the Rajya Sabha and previously served as Governor of Maharashtra.',
      photo: 'https://saralhelp.com/media/site/leaders/vice-president.v1.jpg',
      photoAlt: 'Official portrait of Vice President C. P. Radhakrishnan',
      sinceShort: 'Since 12 September 2025',
      facts: [['Assumed office', '12 Sep 2025'], ['Born', '4 May 1957'], ['Prior office', 'Governor, Maharashtra']],
      ctaLabel: 'Official profile', ctaUrl: 'https://vicepresidentofindia.nic.in/about-department/profile-of-president-of-india/',
      contactLabel: 'Contact office', contactUrl: 'https://vicepresidentofindia.nic.in/contact-us/',
      cardRole: 'DEPUTY PRESIDENT', cardSub: 'Chairman, Rajya Sabha · Uprashtrapati Bhavan'
    }
  ];
  var LEADER_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var LEADER_PREV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>';
  var LEADER_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>';
  var leaderIdx = 0;
  var leadEl = null;

  var PARTY_COLORS = {
    'BJP': '#C2410C', 'INC': '#1453D6', 'INDIAN NATIONAL CONGRESS': '#1453D6', 'CONGRESS': '#1453D6', 'BJD': '#0F7A55',
    'AITC': '#0F766E', 'TMC': '#0F766E', 'DMK': '#9E1734', 'AIADMK': '#0F6B4A', 'ADMK': '#0F6B4A', 'AAP': '#1453D6',
    'TDP': '#B45309', 'YSRCP': '#9E1734', 'JDU': '#0F766E', 'RJD': '#0F6B4A', 'SHS': '#C2410C', 'NCP': '#0F766E',
    'SP': '#9E1734', 'BSP': '#1453D6', 'JMM': '#0F766E', 'BRS': '#B45309', 'TRS': '#B45309', 'CPI(M)': '#9E1734',
    'CPI': '#9E1734', 'JDS': '#0F6B4A', 'ZPM': '#0F766E', 'NPP': '#0F766E', 'SKM': '#0F766E', 'AGP': '#0F766E',
    'AINRC': '#B45309', 'AIMIM': '#0F6B4A', 'IND': '#6B6F76', 'INDEPENDENT': '#6B6F76', 'OTHER': '#6B6F76'
  };
  var FALLBACK_PARTY = ['#1453D6', '#0F7A55', '#B45309', '#9E1734', '#0F766E', '#4F46E5', '#C2410C'];

  function partyColor(p) {
    p = String(p || '').trim();
    if (!p) return '#6B6F76';
    var up = p.toUpperCase();
    if (PARTY_COLORS[up]) return PARTY_COLORS[up];
    for (var k in PARTY_COLORS) {
      if (PARTY_COLORS.hasOwnProperty(k) && (up.indexOf(k) > -1) && k.length >= 3) return PARTY_COLORS[k];
    }
    var h = 0;
    for (var i = 0; i < p.length; i++) h = (h * 31 + p.charCodeAt(i)) >>> 0;
    return FALLBACK_PARTY[h % FALLBACK_PARTY.length];
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function money(n) {
    if (n == null || isNaN(n)) return '--';
    n = Number(n);
    if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr';
    if (n >= 1e5) return '₹' + (n / 1e5).toFixed(2) + ' L';
    if (n >= 1000) return '₹' + Math.round(n).toLocaleString('en-IN');
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }
  function exactMoney(n) {
    if (n == null || isNaN(n)) return '--';
    return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }
  function initials(name) {
    var skip = /^(prof|dr|shri|smt|mr|mrs|ms|late|adv|er|sri|kumari|km)\.?$/i;
    var words = String(name || '').replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(function (w) { return w && !skip.test(w); });
    return ((words[0] || '?')[0] + ((words[1] || '')[0] || '')).toUpperCase();
  }
  function prettyState(s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (s === s.toUpperCase()) return s.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
    return s;
  }

  function loadIndex() {
    if (indexData) return Promise.resolve(indexData);
    if (!indexPromise) {
      indexPromise = fetch(BASE + 'index.json', { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('index ' + r.status); return r.json(); })
        .then(function (d) { indexData = d.records || []; return indexData; });
    }
    return indexPromise;
  }
  function loadPins() {
    if (pinsData) return Promise.resolve(pinsData);
    if (!pinsPromise) {
      pinsPromise = fetch(PINS_URL, { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('pins ' + r.status); return r.json(); })
        .then(function (d) { pinsData = d; return d; });
    }
    return pinsPromise;
  }
  function loadGroup(g) {
    if (!detailCache[g]) {
      detailCache[g] = fetch(BASE + g + '.json', { headers: { Accept: 'application/json' } }).then(function (r) {
        if (!r.ok) throw new Error('group ' + r.status);
        return r.json();
      });
    }
    return detailCache[g];
  }

  function matchIndex(records, placeRaw, stateRaw) {
    var q = norm(placeRaw);
    var st = norm(stateRaw);
    var aliases = { bangalore: 'bengaluru', mysore: 'mysuru', baroda: 'vadodara', poona: 'pune', calcutta: 'kolkata', bombay: 'mumbai', madras: 'chennai', trivandrum: 'thiruvananthapuram', cochin: 'kochi', gurgaon: 'gurugram', allahabad: 'prayagraj', faizabad: 'ayodhya' };
    var generic = /^(district|city|town|rural|urban|tehsil|taluk|division|region|nagar)$/;
    var stTokens = st ? st.split(' ') : [];
    var tokens = q.split(' ').filter(function (t) {
      if (t.length < 2 || generic.test(t)) return false;
      if (stTokens.indexOf(t) > -1) return false;
      return true;
    }).map(function (t) { return aliases[t] || t; });
    // keep the full phrase too
    var extra = aliases[q];
    if (extra && tokens.indexOf(extra) === -1) tokens.push(extra);

    function stateOk(r) {
      if (!st) return true;
      var a = norm(r.s), b = st;
      if (!a) return false;
      if (a === b || a.indexOf(b) > -1 || b.indexOf(a) > -1) return true;
      var ax = a.replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim();
      var bx = b.replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim();
      if (ax === bx) return true;
      if (a.indexOf(b + ' ') === 0 || b.indexOf(a + ' ') === 0) return true;
      return false;
    }
    function hit(value) {
      var n = norm(value);
      if (!n) return false;
      if (q && (n === q || n.indexOf(q) > -1 || q.indexOf(n) > -1)) return true;
      if (tokens.length) return tokens.some(function (t) { return n.indexOf(t) > -1; });
      return false;
    }
    function score(r) {
      var c = norm(r.c), d = norm(r.d || '');
      if (c === q) return 100;
      if (d && d === q) return 90;
      if (c.indexOf(q) === 0) return 80;
      if (d && d.indexOf(q) === 0) return 75;
      if (c.indexOf(q) > -1) return 65;
      if (d && d.indexOf(q) > -1) return 55;
      if (tokens.some(function (t) { return c.indexOf(t) > -1; })) return 45;
      if (tokens.some(function (t) { return d && d.indexOf(t) > -1; })) return 40;
      if (q.indexOf(c) > -1) return 35;
      return 10;
    }
    function sortFn(a, b) { return score(b) - score(a) || a.n.localeCompare(b.n); }

    var mlas = records.filter(function (r) { return r.h === 'MLA' && stateOk(r) && (hit(r.d) || hit(r.c)); }).sort(sortFn).slice(0, 32);
    var mps = records.filter(function (r) { return r.h === 'MP' && stateOk(r) && hit(r.c); }).sort(sortFn);
    var mpFallback = false;
    if (!mps.length && st) {
      var stMps = records.filter(function (r) { return r.h === 'MP' && stateOk(r); }).sort(function (a, b) { return a.c.localeCompare(b.c); });
      if (stMps.length && stMps.length <= 45) { mps = stMps; mpFallback = true; }
    }
    mps = mps.slice(0, 45);
    return { mlas: mlas, mps: mps, mpFallback: mpFallback };
  }

  function photoHtml(r) {
    var init = initials(r.name);
    if (!r.photo) return '<div class="shrep-photo">' + esc(init) + '</div>';
    // Initials sit behind the absolute-fill photo so the tile is never blank while it loads or if it fails.
    return '<div class="shrep-photo" data-initials="' + esc(init) + '">' + esc(init) + '<img src="' + esc(r.photo) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'"></div>';
  }
  function barRow(label, value, max, color) {
    if (value == null || isNaN(value)) return '';
    var pct = max > 0 ? Math.max(2, Math.min(100, value / max * 100)) : 0;
    return '<div class="shrep-bar-row"><span>' + esc(label) + '</span><div class="shrep-track"><i style="width:' + pct.toFixed(1) + '%;--bar:' + color + '"></i></div><b title="' + esc(exactMoney(value)) + '">' + esc(money(value)) + '</b></div>';
  }
  function uniqueCases(cases) {
    var seen = {}, out = [];
    (cases || []).forEach(function (c) {
      var key = [c.type || '', c.fir || '', c.case_no || '', c.sections || '', c.court || ''].join('|').toLowerCase();
      if (seen[key]) return;
      seen[key] = 1; out.push(c);
    });
    return out;
  }
  function cardHtml(r) {
    var isMla = r.house === 'MLA';
    var role = isMla ? 'MLA' : 'MP';
    var roleSlug = role.toLowerCase();
    var chevron = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    var stateNm0 = r.state || '';
    var eyebrowTxt = isMla ? (stateNm0 ? stateNm0 + ' Legislative Assembly' : 'Member of Legislative Assembly') : ('Lok Sabha' + (stateNm0 ? ' · ' + stateNm0 : ''));
    var color = partyColor(r.party);
    var cases = uniqueCases(r.cases);
    var cr = Number(r.crime_count) || cases.length || 0;
    var crimeCls = cr === 0 ? 'zero' : (cr <= 2 ? 'low' : 'high');
    var assets = r.assets, liab = r.liabilities || 0;
    var maxW = Math.max(assets || 0, liab, r.immovable_assets || 0, r.movable_assets || 0, 1);
    var hasAssets = assets != null;
    var net = hasAssets ? assets - liab : null;
    var selfItr = (r.itr || []).filter(function (x) { return x.relation === 'self' && x.income > 0; }).slice(0, 4);
    var maxItr = selfItr.reduce(function (m, x) { return Math.max(m, x.income || 0); }, 0) || 1;
    var contacts = r.contacts || {};
    var verifiedRec = verifiedFields[r.id] || null;
    var vf = (verifiedRec && verifiedRec.fields) || {};
    var emails = (contacts.emails || []).slice(0, 2), phones = (contacts.phones || []).slice(0, 2);
    if (vf.email && vf.email.value && emails.indexOf(vf.email.value) === -1) emails = emails.concat([vf.email.value]).slice(0, 2);
    if (vf.phone && vf.phone.value && phones.indexOf(vf.phone.value) === -1) phones = phones.concat([vf.phone.value]).slice(0, 2);
    function vLink(v) { return (v && v.source) ? ' <a class="shrep-vsrc" href="' + esc(v.source) + '" target="_blank" rel="noopener noreferrer">source</a>' : ''; }
    var list = state.showList || [];
    var other = null;
    for (var li = 0; li < list.length; li++) if (list[li].id !== r.id) { other = list[li]; break; }
    var houses = [
      { h: 'MLA', label: 'MLA', no: 1, card: 'shlead-card-mla', present: list.some(function (x) { return x.house === 'MLA'; }) },
      { h: 'MP', label: 'MP', no: 2, card: 'shlead-card-mp', present: list.some(function (x) { return x.house === 'MP'; }) }
    ].filter(function (x) { return x.present; });
    var myPos = 0;
    for (var hi = 0; hi < houses.length; hi++) if (houses[hi].h === r.house) myPos = hi;
    var prevHouse = myPos > 0 ? houses[myPos - 1] : null;
    var nextHouse = myPos < houses.length - 1 ? houses[myPos + 1] : null;

    // ---- details (full affidavit) blocks ----
    var crimeHtml;
    if (!cr && !cases.length) {
      crimeHtml = '<p class="shrep-ok">No criminal cases declared in the affidavit.</p>';
    } else {
      crimeHtml = '<div class="shrep-case-list">' + cases.slice(0, 12).map(function (c, ci) {
        var title = c.fir || c.case_no || ('Case ' + (ci + 1));
        var secs = [];
        if (c.sections) String(c.sections).split(/[,\s]+/).forEach(function (x) { x = x.replace(/[^\w()\/.-]/g, ''); if (x && !/^(ipc|bns)$/i.test(x)) secs.push((c.type || 'IPC') + ' ' + x); });
        if (c.other) String(c.other).split(/[,\s]+/).forEach(function (x) { x = x.replace(/[^\w()\/.-]/g, ''); if (x && /^\d/.test(x)) secs.push((c.type || 'IPC') + ' ' + x); });
        secs = secs.filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 12);
        var framed = /^yes$/i.test(String(c.charges_framed || '').trim());
        var framedKnown = /^(yes|no)$/i.test(String(c.charges_framed || '').trim());
        var chip = framedKnown ? '<span class="shrep-case-chip ' + (framed ? 'is-yes' : 'is-no') + '">Charges framed: ' + (framed ? 'Yes' : 'No') + '</span>' : '';
        var subBits = [];
        if (c.court) subBits.push('Court: <b>' + esc(String(c.court).replace(/\.\s*$/, '')) + '</b>');
        if (secs.length) subBits.push(secs.length + ' ' + (c.type || 'IPC') + ' section' + (secs.length === 1 ? '' : 's'));
        if (c.status) subBits.push('Status: ' + esc(c.status));
        if (c.punishment) subBits.push('Punishment: ' + esc(c.punishment));
        var secChips = secs.length ? '<p class="shrep-case-label">' + esc(c.type || 'IPC') + ' sections invoked</p><div class="shrep-case-secs">' + secs.map(function (s, si) { return '<span class="shrep-case-sec' + (si === secs.length - 1 && secs.length > 3 ? ' is-alert' : '') + '">' + esc(s) + '</span>'; }).join('') + '</div>' : '';
        return '<div class="shrep-case-card">' +
          '<button type="button" class="shrep-case-toggle" aria-expanded="' + (ci === 0 ? 'true' : 'false') + '" aria-controls="shrep-case-body-' + roleSlug + '-' + ci + '">' +
            '<span class="shrep-case-head"><span class="shrep-case-title">' + esc(title) + '</span>' + chip + '</span>' +
            (subBits.length ? '<span class="shrep-case-sub">' + subBits.join(' · ') + '</span>' : '') +
            '<span class="shrep-case-chev" aria-hidden="true">' + chevron + '</span>' +
          '</button>' +
          '<div class="shrep-case-body" id="shrep-case-body-' + roleSlug + '-' + ci + '"' + (ci === 0 ? '' : ' hidden') + '>' + secChips + '</div>' +
        '</div>';
      }).join('') + '</div>' + (cases.length > 12 ? '<p class="shrep-cases-more">+' + (cases.length - 12) + ' more cases on the affidavit page.</p>' : '');
    }
    // ---- declared ITR income: bars + trend line/area (chronological) ----
    var itrYears = selfItr.slice().reverse();
    var itrPeak = 0;
    for (var yi = 1; yi < itrYears.length; yi++) if (itrYears[yi].income > itrYears[itrPeak].income) itrPeak = yi;
    var itrBars = '', itrTrend = '', itrAvg = 0;
    if (itrYears.length) {
      itrBars = '<div class="shrep-itr-bars">' + itrYears.slice().reverse().map(function (x) {
        var i = itrYears.indexOf(x);
        var pct = Math.max(2, Math.min(100, x.income / maxItr * 100));
        var peak = i === itrPeak && itrYears.length > 1;
        return '<div class="shrep-itr-row' + (peak ? ' is-peak' : '') + '"><span class="shrep-itr-fy">' + esc(x.fy) + '</span>' +
          '<span class="shrep-itr-track"><i style="width:' + pct.toFixed(1) + '%"></i></span>' +
          '<b>' + esc(money(x.income)) + '</b></div>';
      }).join('') + '</div>';
      itrAvg = itrYears.reduce(function (a, x) { return a + x.income; }, 0) / itrYears.length;
      var W = 440, H = 165, x0 = 58, x1 = 402, yTop = 30, yBot = 124;
      var yMax = Math.max.apply(null, itrYears.map(function (x) { return x.income; })) || 1;
      yMax = yMax * 1.12;
      var n = itrYears.length;
      var pts = itrYears.map(function (x, i) {
        var px = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1);
        var py = yBot - (yBot - yTop) * (x.income / yMax);
        return { x: px, y: py, d: x };
      });
      var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + ' ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join(' ');
      var area = line + ' L ' + pts[pts.length - 1].x.toFixed(1) + ' ' + yBot + ' L ' + pts[0].x.toFixed(1) + ' ' + yBot + ' Z';
      var gy = [yTop, (yTop + yBot) / 2, yBot].map(function (y) { return '<line x1="' + (x0 - 14) + '" y1="' + y + '" x2="' + x1 + '" y2="' + y + '" stroke="#E2E8F0" stroke-dasharray="3 3" stroke-width="1"/>'; }).join('');
      var yl = [[yTop, yMax], [(yTop + yBot) / 2, yMax * 0.6], [yBot, 0]].map(function (a) { return '<text x="' + (x0 - 22) + '" y="' + (a[0] + 3) + '" text-anchor="end" class="shrep-itr-axis">' + esc(money(a[1]).replace('₹', '₹')) + '</text>'; }).join('');
      var nodes = pts.map(function (p, i) {
        var pk = i === itrPeak && n > 1;
        var lab = p.d.fy.replace(/^(\d{4})-(\d{4})$/, function (m, a, b) { return a.slice(2) + '–' + b.slice(2); });
        return '<g><circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (pk ? 6 : 5) + '" fill="' + (pk ? '#1453D6' : '#FFFFFF') + '" stroke="' + (pk ? '#FFFFFF' : '#1453D6') + '" stroke-width="2.5"/>' +
          (pk ? '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 12).toFixed(1) + '" text-anchor="middle" class="shrep-itr-peak">Peak ' + esc(money(p.d.income)) + '</text>' : '') +
          '<text x="' + p.x.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" class="shrep-itr-xl' + (pk ? ' is-peak' : '') + '">' + esc(lab) + '</text></g>';
      }).join('');
      itrTrend = '<div class="shrep-itr-trend" hidden><svg viewBox="0 0 ' + W + ' ' + H + '" class="shrep-itr-svg" role="img" aria-label="Declared ITR income trend">' +
        '<defs><linearGradient id="shrepItrGrad-' + roleSlug + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1453D6" stop-opacity="0.18"/><stop offset="100%" stop-color="#1453D6" stop-opacity="0"/></linearGradient></defs>' +
        gy + yl + '<path d="' + area + '" fill="url(#shrepItrGrad-' + roleSlug + ')"/><path d="' + line + '" fill="none" stroke="#1453D6" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>' + nodes + '</svg></div>';
    } else {
      itrBars = '<p class="shrep-note">No self ITR income declared in the affidavit.</p>';
    }
    var pl = isMla ? 'MLA local area fund utilisation' : 'MPLADS fund utilisation';
    var contactsHtml = '';
    if (emails.length || phones.length) {
      contactsHtml = '<div class="shrep-contacts">' +
        (emails.length ? '<div class="shrep-contact"><span>Official email</span>' + emails.map(function (e) { return '<a href="mailto:' + esc(e) + '">' + esc(e) + '</a>'; }).join('') + '</div>' : '') +
        (phones.length ? '<div class="shrep-contact"><span>Public phone</span>' + phones.map(function (p) { return '<a href="tel:' + esc(String(p).replace(/[^\d+]/g, '')) + '">' + esc(p) + '</a>'; }).join('') + '</div>' : '') +
        '</div>';
    }
    function dBar(label, value, max, cls, exact, share) {
      if (value == null || isNaN(value)) return '';
      var pct = max > 0 ? Math.max(2, Math.min(100, value / max * 100)) : 0;
      var tip = esc(label + ' · ' + exact + (share ? ' · ' + share : ''));
      return '<div class="shrep-dbar ' + cls + '" title="' + tip + '" aria-label="' + tip + '"><span class="shrep-dbar-l">' + esc(label) + '</span>' +
        '<span class="shrep-dbar-track"><i style="width:' + pct.toFixed(1) + '%"></i></span>' +
        '<b class="shrep-dbar-v">' + esc(money(value)) + '</b></div>';
    }
    var fundHtml = '';
    if (!isMla && r.mplads) {
      var f = r.mplads;
      var util = Number(f.utilizationPct), expPct = Number(f.expenditurePct);
      var maxF = Math.max(f.allocated || 0, f.recommended || 0, f.spent || 0, 1);
      var utilClamped = Math.max(0, Math.min(100, isFinite(util) ? util : 0));
      fundHtml = '<div class="shrep-dcard shrep-d-fund shrep-d-fund-mp"><div class="shrep-dhead"><h4>MPLADS fund utilisation</h4><span class="shrep-dpill is-cyan-pill"><i></i>' + (isFinite(util) ? util.toFixed(1) + '%' : '--') + '</span></div>' +
        '<div class="shrep-fund-meter" role="img" aria-label="MPLADS utilisation ' + (isFinite(util) ? util.toFixed(1) + ' percent' : 'not available') + '"><i style="width:' + utilClamped.toFixed(1) + '%"></i></div>' +
        '<div class="shrep-fund-stats">' +
          '<div><span>Allocated</span><strong>' + esc(money(f.allocated)) + '</strong></div>' +
          '<div><span>Recommended</span><strong>' + esc(money(f.recommended)) + '</strong></div>' +
          '<div><span>Spent</span><strong>' + esc(money(f.spent)) + '</strong></div>' +
          '<div><span>Unspent</span><strong>' + esc(money(f.unspent)) + '</strong></div>' +
        '</div>' +
        '<div class="shrep-dbars">' +
          dBar('Recommended', f.recommended, maxF, 'is-cyan', exactMoney(f.recommended), f.allocated ? Math.round(f.recommended / f.allocated * 100) + '% of allocated' : '') +
          dBar('Spent', f.spent, maxF, 'is-cobalt', exactMoney(f.spent), f.allocated ? (f.spent / f.allocated * 100).toFixed(1) + '% of allocated' : '') +
          dBar('Unspent', f.unspent, maxF, 'is-rose', exactMoney(f.unspent), f.allocated ? (f.unspent / f.allocated * 100).toFixed(1) + '% of allocated' : '') +
        '</div>' +
        '<p class="shrep-note">' + (f.worksRecommended || 0) + ' works recommended, ' + (f.worksCompleted || 0) + ' completed, ' + (f.pendingWorks || 0) + ' pending. Utilisation is the recommended amount against allocation, as published on MPLADS (mplads.mospi.gov.in) via empoweredindian.in' + (isFinite(expPct) ? '; expenditure is ' + expPct.toFixed(1) + '% of allocation' : '') + '.</p></div>';
    } else if (!isMla) {
      fundHtml = '<div class="shrep-dcard shrep-d-fund shrep-d-fund-na"><div class="shrep-dhead"><h4>MPLADS fund utilisation</h4><span class="shrep-dpill is-amber"><i></i>MPLADS</span></div>' +
        '<div class="shrep-dempty"><span class="shrep-dempty-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M4 18h16M6 18V9m4 9V9m4 9V9m4 9V9M3 9l9-5 9 5"/></svg></span>' +
        '<strong>Not matched yet</strong><p>MPLADS record is not matched for this MP in the current dataset.</p></div></div>';
    } else {
      fundHtml = '<div class="shrep-dcard shrep-d-fund shrep-d-fund-na"><div class="shrep-dhead"><h4>MLA local area fund</h4><span class="shrep-dpill is-amber"><i></i>External registry</span></div>' +
        '<div class="shrep-dempty"><span class="shrep-dempty-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M4 18h16M6 18V9m4 9V9m4 9V9m4 9V9M3 9l9-5 9 5"/></svg></span>' +
        '<strong>Not included in election affidavit</strong><p>MLA local area fund utilisation is published by state legislatures, not in the affidavit or a national API, so it is not shown yet.</p></div>' +
        '<details class="shrep-dnote"><summary>Data coverage note<span aria-hidden="true">⌄</span></summary><p>ECI Form 26 affidavits capture personal assets, liabilities, criminal history and ITR filings. MLALAD fund releases and utilisation certificates are maintained separately by the ' + esc(stateNm || 'state') + ' Legislative Assembly and district planning offices.</p></details></div>';
    }
    var hasSansadContact = (contacts.emails && contacts.emails.length) || (contacts.phones && contacts.phones.length);
    var verifiedContact = vf.email || vf.phone;
    var contactTile = (emails.length || phones.length)
      ? '<div><span>Public email / phone</span><strong>' + (hasSansadContact ? 'Listed on sansad.in' : 'Listed in public record') + (verifiedContact ? vLink(verifiedContact) : '') + '</strong></div>'
      : '<div><span>Public email / phone</span><strong class="shrep-na">Not published in affidavit</strong></div>';
    var conviction = 'None declared';
    if (cases.some(function (c) { return /convict/i.test([c.status, c.punishment, c.charges_framed].join(' ')); })) conviction = 'Conviction mentioned in affidavit';
    else if (cr > 0) conviction = 'Not stated in affidavit';

    // ---- hero data ----
    var consti = String(r.constituency || '');
    var isLong = consti.length > 12;
    var stateNm = r.state || '';
    var factsHtml =
      '<div><span>Age</span><strong>' + esc(r.age || 'Not stated') + '</strong></div>' +
      '<div><span>Education</span><strong>' + esc(r.education || 'Not stated') + '</strong></div>' +
      '<div><span>Election</span><strong>' + esc(r.election || 'Not stated') + '</strong></div>';
    var intro;
    if (hasAssets) {
      intro = role + ' for ' + consti + (stateNm ? ', ' + stateNm : '') + '. Party: ' + (r.party || 'Independent') + '. Declared in the ' + (r.election || 'ECI') + ' affidavit: assets ' + money(assets) + ', liabilities ' + money(liab) + ' and ' + cr + ' criminal case' + (cr === 1 ? '' : 's') + '.';
    } else {
      intro = role + ' for ' + consti + (stateNm ? ', ' + stateNm : '') + '. Party: ' + (r.party || 'Not stated') + ' · ' + (r.election || 'Election') + '. Affidavit figures are not in the current dataset.';
    }
    var srcIsNeta = /myneta/i.test(r.source || '');
    var srcLabel = srcIsNeta ? 'View affidavit' : 'View source';
    var srcUrl = r.source || 'https://www.myneta.info/';

    // dark stat cards on the right
    var stat1Label = 'Assets & liabilities';
    var stat1Val = hasAssets ? (net < 0 ? '-' + money(Math.abs(net)) : money(net)) : '--';
    var stat1Sub = hasAssets ? ('Net worth · assets ' + money(assets) + ' · liabilities ' + money(liab)) : 'Not in the current affidavit dataset';
    var stat2Label, stat2Val, stat2Sub;
    if (!isMla && r.mplads) {
      var pu = Number(r.mplads.utilizationPct);
      stat2Label = 'MPLADS utilisation';
      stat2Val = isFinite(pu) ? pu.toFixed(1) + '%' : '--';
      stat2Sub = 'Recommended ' + money(r.mplads.recommended) + ' · spent ' + money(r.mplads.spent);
    } else if (!isMla) {
      stat2Label = 'MPLADS utilisation'; stat2Val = '--'; stat2Sub = 'MPLADS record not matched for this MP';
    } else {
      stat2Label = 'Criminal cases';
      stat2Val = cr + ' declared';
      stat2Sub = cr ? 'Cases listed in the ECI affidavit' : 'No criminal cases declared in the affidavit';
    }
    var indexHtml = houses.map(function (x) {
      return '<li><button type="button" data-jump="' + x.card + '" aria-current="' + (x.h === r.house ? 'true' : 'false') + '" aria-label="Jump to the ' + x.label + ' card">0' + x.no + '</button></li>';
    }).join('');
    var dotsHtml = houses.map(function (x) {
      return '<button type="button" class="shlead-dot" data-jump="' + x.card + '" aria-label="Jump to the ' + x.label + ' card" aria-current="' + (x.h === r.house ? 'true' : 'false') + '"></button>';
    }).join('');
    var docIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>';
    var initialsTxt = initials(r.name);
    var otherSwitch = other ? '<div class="shlead-switch">' +
        '<div class="shlead-avs"><button type="button" class="shlead-avatar" data-jump="' + (other.house === 'MLA' ? 'shlead-card-mla' : 'shlead-card-mp') + '" aria-label="Jump to ' + esc(other.house + ' ' + other.name) + '">' + (other.photo ? '<img src="' + esc(other.photo) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '<span>' + esc(initials(other.name)) + '</span>') + '</button></div>' +
        '<div class="shlead-switch-text"><strong>Switch to ' + esc(other.house) + '</strong><span>' + esc(other.name) + ' · ' + esc(other.constituency) + '</span></div>' +
        '<button type="button" class="shlead-nextbtn" data-jump="' + (other.house === 'MLA' ? 'shlead-card-mla' : 'shlead-card-mp') + '" aria-label="Jump to ' + esc(other.house) + ' ' + esc(other.name) + '">' + LEADER_ARROW + '</button>' +
      '</div>' : '';

    var contactBtns = '';
    if (emails[0]) contactBtns += '<a class="shlead-contact" href="mailto:' + esc(emails[0]) + '">Email</a>';
    if (phones[0]) contactBtns += '<a class="shlead-contact" href="tel:' + esc(String(phones[0]).replace(/[^\d+]/g, '')) + '">Call</a>';

    return '<article class="shlead shrep-show" id="shlead-card-' + roleSlug + '" tabindex="-1" style="--party:' + color + '">' +
      '<div class="shlead-shell shrep-show-shell">' +
        '<div class="shlead-left">' +
          '<p class="shlead-eyebrow">' + esc(eyebrowTxt) + '</p>' +
          '<h3 class="shlead-title' + (isLong ? ' is-long' : '') + '"><span class="shlead-l1">' + role + '</span><span class="shlead-l2">' + esc(consti) + '</span></h3>' +
          '<p class="shlead-person">' + esc(r.name) + '</p>' +
          '<p class="shlead-intro">' + esc(intro) + '</p>' +
          '<div class="shlead-actions">' +
            '<a class="shlead-cta" href="' + esc(srcUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(srcLabel) + '<span class="shlead-cta-i">' + LEADER_ARROW + '</span></a>' +
            contactBtns +
          '</div>' +
          '<div class="shlead-facts">' + factsHtml + '</div>' +
          otherSwitch +
        '</div>' +
        '<div class="shlead-center">' +
          '<figure class="shlead-photo">' +
            '<span class="shrep-noimg" aria-hidden="true">' + esc(initialsTxt) + '</span>' +
            (r.photo ? '<img src="' + esc(r.photo) + '" alt="Portrait of ' + esc(r.name) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') +
            '<figcaption class="shlead-photo-cap"><span class="shlead-photo-role">' + role + ' · ' + esc(consti) + '</span>' + (r.election ? '<span class="shlead-photo-since">' + esc(r.election) + '</span>' : '') + '</figcaption>' +
          '</figure>' +
        '</div>' +
        '<div class="shlead-right">' +
          '<ol class="shlead-index">' + indexHtml + '</ol>' +
          '<div class="shlead-cards">' +
            '<button type="button" class="shlead-card shrep-statcard" data-open-det="' + roleSlug + '" aria-label="Open full affidavit details: assets and liabilities">' +
              '<span class="shlead-card-role">' + esc(stat1Label) + '</span><span class="shlead-statval">' + esc(stat1Val) + '</span><span class="shlead-card-sub">' + esc(stat1Sub) + '</span><span class="shlead-card-arrow" aria-hidden="true">' + LEADER_ARROW + '</span>' +
            '</button>' +
            '<button type="button" class="shlead-card shrep-statcard" data-open-det="' + roleSlug + '" aria-label="Open full affidavit details: ' + esc(stat2Label) + '">' +
              '<span class="shlead-card-role">' + esc(stat2Label) + '</span><span class="shlead-statval">' + esc(stat2Val) + '</span><span class="shlead-card-sub">' + esc(stat2Sub) + '</span><span class="shlead-card-arrow" aria-hidden="true">' + LEADER_ARROW + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="shlead-nav">' +
            '<button type="button" class="shlead-arrow" data-jump="' + (prevHouse ? prevHouse.card : '') + '" aria-label="Previous card"' + (prevHouse ? '' : ' disabled') + '>' + LEADER_PREV + '</button>' +
            '<div class="shlead-dots">' + dotsHtml + '</div>' +
            '<button type="button" class="shlead-arrow" data-jump="' + (nextHouse ? nextHouse.card : '') + '" aria-label="Next card"' + (nextHouse ? '' : ' disabled') + '>' + LEADER_ARROW + '</button>' +
          '</div>' +
        '</div>' +
        '<details class="shrep-det shrep-dash" id="shrep-det-' + roleSlug + '">' +
          '<summary><span class="shrep-det-ic">' + docIcon + '</span><span class="shrep-det-sum"><strong>Full affidavit details</strong><small>Assets &amp; liabilities, criminal cases, ITR income' + ((emails.length || phones.length) ? ', contacts' : '') + '</small></span><span class="shrep-det-chev">' + chevron + '</span></summary>' +
          '<div class="shrep-det-body">' +
            '<div class="shrep-dash-grid">' +
              '<section class="shrep-dcard shrep-d-wealth">' +
                '<div class="shrep-dhead"><h4>Assets &amp; liabilities</h4><span class="shrep-dpill is-cobalt"><i class="is-ok"></i>Net worth ' + esc(hasAssets ? (net < 0 ? '-' + money(Math.abs(net)) : money(net)) : '--') + '</span></div>' +
                '<div class="shrep-dbars">' +
                  (hasAssets
                    ? dBar('Total assets', assets, maxW, 'is-cobalt', exactMoney(assets), hasAssets && assets ? Math.round(assets / assets * 100) + '% of total assets' : '') +
                      dBar('Immovable', r.immovable_assets, maxW, 'is-slate', exactMoney(r.immovable_assets), hasAssets && r.immovable_assets != null ? (r.immovable_assets / assets * 100).toFixed(1) + '% of total assets' : '') +
                      dBar('Movable', r.movable_assets, maxW, 'is-cyan', exactMoney(r.movable_assets), hasAssets && r.movable_assets != null ? (r.movable_assets / assets * 100).toFixed(1) + '% of total assets' : '') +
                      dBar('Liabilities', liab, maxW, 'is-rose', exactMoney(liab), hasAssets && assets ? (liab / assets * 100).toFixed(1) + '% of total assets' : '')
                    : '<p class="shrep-note">Asset figures are not in the current affidavit dataset for this representative.</p>') +
                '</div>' +
                '<p class="shrep-dfoot">Totals: assets <b>' + esc(exactMoney(assets)) + '</b>, liabilities <b>' + esc(exactMoney(liab)) + '</b>. Movable is derived as total assets minus immovable assets from the affidavit tables.</p>' +
              '</section>' +
              fundHtml +
              '<section class="shrep-dcard shrep-d-crime">' +
                '<div class="shrep-dhead"><h4>Criminal cases</h4><span class="shrep-dpill ' + (cr === 0 ? 'is-ok-pill' : 'is-rose-pill') + '"><i></i>' + cr + ' declared</span></div>' + crimeHtml +
              '</section>' +
              '<section class="shrep-dcard shrep-d-itr">' +
                '<div class="shrep-dhead"><h4>Declared ITR income <span class="shrep-dtag">Self</span></h4>' +
                  (selfItr.length > 1 ? '<div class="shrep-seg" role="tablist" aria-label="ITR view mode"><button type="button" role="tab" aria-selected="true" data-itr="bars">Bars</button><button type="button" role="tab" aria-selected="false" data-itr="trend">Trend</button></div>' : '') +
                '</div>' + itrBars + itrTrend +
                (selfItr.length ? '<div class="shrep-dfoot shrep-dfoot-row"><span>Income declared in self income-tax returns across recent years.</span><span class="shrep-dpill is-plain">' + itrYears.length + '-yr avg: ' + esc(money(itrAvg)) + '</span></div>' : '') +
              '</section>' +
            '</div>' +
            contactsHtml +
            '<div class="shrep-account">' +
              '<div><span>Attendance in House</span>' + (vf.attendance ? '<strong>' + esc(vf.attendance.value) + vLink(vf.attendance) + '</strong>' : '<strong class="shrep-na">Not published in affidavit</strong>') + '</div>' +
              '<div><span>' + pl + '</span>' + ((!isMla && r.mplads) ? '<strong class="shrep-na">Shown in the MPLADS tile above</strong>' : (vf.fund ? '<strong>' + esc(vf.fund.value) + vLink(vf.fund) + '</strong>' : '<strong class="shrep-na">Not published in affidavit</strong>')) + '</div>' +
              '<div><span>Convictions</span><strong>' + (vf.convictions ? esc(vf.convictions.value) + vLink(vf.convictions) : esc(conviction)) + '</strong></div>' +
              contactTile +
            '</div>' +
            (state.pinLabel ? '<p class="shrep-pin-line">' + esc(state.pinLabel) + '</p>' : '') +
            '<p class="shrep-src">Source: Election Commission affidavit filed for ' + esc(r.election || 'the election') + ', archived by <a href="' + esc(r.source || 'https://www.myneta.info/') + '" target="_blank" rel="noopener noreferrer">MyNeta (ADR)</a>' + (r.mplads ? '; fund utilisation from MPLADS via empoweredindian.in' : '') + (contacts.official ? '; official contacts from <a href="' + esc(contacts.official) + '" target="_blank" rel="noopener noreferrer">sansad.in</a>' : '') + '. Self-declared affidavit data; fields not present in the affidavit are shown as not published rather than estimated.' + (verifiedRec ? ' Public-record lookup checked ' + esc(String(verifiedRec.checked || '').slice(0, 10)) + '.' : '') + '</p>' +
          '</div>' +
        '</details>' +
      '</div>' +
    '</article>';
  }

  var LEADERS_SUB = 'Search a PIN code or place name above for your MLA, MP and MLC — or read about the President, Prime Minister and Vice President of India below.';
  function renderLeaders(idx, focusSel) {
    if (!leadEl) return;
    leaderIdx = ((idx % LEADERS.length) + LEADERS.length) % LEADERS.length;
    var L = LEADERS[leaderIdx];
    var others = [];
    for (var i = 0; i < LEADERS.length; i++) if (i !== leaderIdx) others.push({ i: i, d: LEADERS[i] });
    var avHtml = LEADERS.map(function (x, n) {
      return '<button type="button" class="shlead-avatar" data-shlead="' + n + '" aria-pressed="' + (n === leaderIdx ? 'true' : 'false') + '" aria-label="Show ' + esc(x.title) + '"><img src="' + esc(x.photo) + '" alt="" loading="lazy" decoding="async"></button>';
    }).join('');
    var indexHtml = LEADERS.map(function (x, n) {
      return '<li><button type="button" data-shlead="' + n + '" aria-current="' + (n === leaderIdx ? 'true' : 'false') + '" aria-label="Show ' + esc(x.title) + '">0' + (n + 1) + '</button></li>';
    }).join('');
    var cardsHtml = others.map(function (o) {
      var x = o.d;
      return '<button type="button" class="shlead-card" data-shlead="' + o.i + '" aria-label="Show ' + esc(x.title) + ' — ' + esc(x.name) + '">' +
        '<img class="shlead-card-img" src="' + esc(x.photo) + '" alt="" loading="lazy" decoding="async">' +
        '<span class="shlead-card-role">' + esc(x.cardRole) + '</span>' +
        '<span class="shlead-card-name">' + esc(x.name) + '</span>' +
        '<span class="shlead-card-sub">' + esc(x.cardSub) + '</span>' +
        '<span class="shlead-card-arrow" aria-hidden="true">' + LEADER_ARROW + '</span></button>';
    }).join('');
    var factsHtml = L.facts.map(function (f) { return '<div><span>' + esc(f[0]) + '</span><strong>' + esc(f[1]) + '</strong></div>'; }).join('');
    var dotsHtml = LEADERS.map(function (x, n) {
      return '<button type="button" class="shlead-dot" data-shlead="' + n + '" aria-label="Show ' + esc(x.title) + '" aria-current="' + (n === leaderIdx ? 'true' : 'false') + '"></button>';
    }).join('');
    leadEl.innerHTML = '<div class="shlead-shell">' +
      '<div class="shlead-left">' +
        '<p class="shlead-eyebrow">' + esc(L.eyebrow) + '</p>' +
        '<h3 class="shlead-title"><span class="shlead-l1">' + esc(L.role1) + '</span><span class="shlead-l2">' + esc(L.role2) + '</span></h3>' +
        '<p class="shlead-person">' + esc(L.name) + '</p>' +
        '<p class="shlead-intro">' + esc(L.intro) + '</p>' +
        '<div class="shlead-actions">' +
          '<a class="shlead-cta" href="' + esc(L.ctaUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(L.ctaLabel) + '<span class="shlead-cta-i">' + LEADER_ARROW + '</span></a>' +
          '<a class="shlead-contact" href="' + esc(L.contactUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(L.contactLabel) + '</a>' +
        '</div>' +
        '<div class="shlead-facts">' + factsHtml + '</div>' +
        '<div class="shlead-switch">' +
          '<div class="shlead-avs">' + avHtml + '</div>' +
          '<div class="shlead-switch-text"><strong>' + esc(L.title) + '</strong><span>President · Prime Minister · Vice President</span></div>' +
          '<button type="button" class="shlead-nextbtn" data-shlead="next" aria-label="Next leader">' + LEADER_ARROW + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="shlead-center">' +
        '<figure class="shlead-photo">' +
          '<img src="' + esc(L.photo) + '" alt="' + esc(L.photoAlt) + '" decoding="async">' +
          '<figcaption class="shlead-photo-cap"><span class="shlead-photo-role">' + esc(L.title) + '</span><span class="shlead-photo-since">' + esc(L.sinceShort) + '</span></figcaption>' +
        '</figure>' +
      '</div>' +
      '<div class="shlead-right">' +
        '<ol class="shlead-index">' + indexHtml + '</ol>' +
        '<div class="shlead-cards">' + cardsHtml + '</div>' +
        '<div class="shlead-nav">' +
          '<button type="button" class="shlead-arrow" data-shlead="prev" aria-label="Previous leader">' + LEADER_PREV + '</button>' +
          '<div class="shlead-dots">' + dotsHtml + '</div>' +
          '<button type="button" class="shlead-arrow" data-shlead="next" aria-label="Next leader">' + LEADER_ARROW + '</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<p class="shlead-src">Profiles: <a href="https://presidentofindia.nic.in/" target="_blank" rel="noopener noreferrer">President of India</a> · <a href="https://vicepresidentofindia.nic.in/" target="_blank" rel="noopener noreferrer">Vice President of India</a> · <a href="https://www.pmindia.gov.in/" target="_blank" rel="noopener noreferrer">PMIndia</a> official websites; portraits via <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>. Verified 25 Dec 2026.</p>' +
    '<p class="shlead-hint">' + LEADER_PIN + '<span><strong>Search a PIN code or place name</strong> above to see your MLA, MP and MLC for that area.</span></p>';
    leadEl.hidden = false;
    root.classList.add('is-leaders');
    root.classList.remove('is-results');
    if (gridEl) { gridEl.hidden = true; gridEl.innerHTML = ''; }
    if (emptyEl) emptyEl.hidden = true;
    if (pickersEl) pickersEl.hidden = true;
    if (tagEl) tagEl.hidden = true;
    if (subEl) subEl.textContent = LEADERS_SUB;
    if (focusSel != null) { var f = leadEl.querySelector('[data-shlead="' + focusSel + '"]'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } } }
  }
  function initLeaders() {
    if (!gridEl || !gridEl.parentNode) return;
    leadEl = document.createElement('div');
    leadEl.className = 'shlead-wrap shlead';
    leadEl.id = 'shleadWrap';
    gridEl.parentNode.insertBefore(leadEl, gridEl);
    leadEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-shlead]');
      if (!b) return;
      var a = b.getAttribute('data-shlead');
      var next = a === 'next' ? leaderIdx + 1 : a === 'prev' ? leaderIdx - 1 : parseInt(a, 10);
      if (isNaN(next)) return;
      var norm = ((next % LEADERS.length) + LEADERS.length) % LEADERS.length;
      renderLeaders(norm, norm);
    });
    renderLeaders(0);
  }

  function setPickers() {
    var showMla = state.mlas.length > 1, showMp = state.mps.length > 1, showMlc = state.mlcs.length > 0;
    if (!showMla && !showMp && !showMlc) { pickersEl.hidden = true; return; }
    pickersEl.hidden = false;
    function fill(container, list, selId, attr, withName) {
      container.innerHTML = list.map(function (r) {
        var on = r.id === selId;
        var label = withName ? r.n : (r.c + (r.p ? ' · ' + r.p : ''));
        return '<button type="button" class="shrep-pill" ' + attr + '="' + esc(r.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(r.n + ' · ' + r.p) + '">' + esc(label) + '</button>';
      }).join('');
    }
    fill(mlaPills, state.mlas, state.selMla, 'data-mla', false);
    fill(mpPills, state.mps, state.selMp, 'data-mp', false);
    fill(mlcPills, state.mlcs, state.selMlc, 'data-mlc', false);
    pickersEl.hidden = false;
    var mlaRow = mlaPills.parentElement, mpRow = mpPills.parentElement;
    if (mlaRow) mlaRow.hidden = !showMla;
    if (mpRow) mpRow.hidden = !showMp;
    if (mlcRow) mlcRow.hidden = !showMlc;
  }
  function bindPickers() {
    mlaPills.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mla]'); if (!b) return;
      state.selMla = b.getAttribute('data-mla'); renderSelected();
    });
    mpPills.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mp]'); if (!b) return;
      state.selMp = b.getAttribute('data-mp'); renderSelected();
    });
    if (mlcPills) mlcPills.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mlc]'); if (!b) return;
      var id = b.getAttribute('data-mlc');
      state.selMlc = state.selMlc === id ? null : id;
      renderSelected();
    });
  }
  var cardsById = {};
  function renderSelected() {
    setPickers();
    var a = state.mlas.filter(function (r) { return r.id === state.selMla; })[0];
    var b = state.mps.filter(function (r) { return r.id === state.selMp; })[0];
    var html = '';
    var mlaRec = a ? (cardsById[a.id] || null) : null;
    var mpRec = b ? (cardsById[b.id] || null) : null;
    state.showList = [];
    if (mlaRec) state.showList.push(mlaRec);
    if (mpRec) state.showList.push(mpRec);
    if (verifiedLoaded) state.showList.forEach(queueRep);
    function roleHtml(rec, house) {
      if (rec) return cardHtml(rec);
      var msg = house === 'MLA'
        ? 'The MLA record for this seat is not in the current affidavit dataset. Pick a district or state MLA from the pills above.'
        : 'The MP record for this seat is not in the current affidavit dataset. Pick a constituency from the MP pills above.';
      var geoLine = state.pinLabel ? '<p class="shrep-role-geo">' + esc(state.pinGeo) + '</p>' : '';
      return '<article class="shrep-card shrep-role-missing"><div class="shrep-role-body"><span class="shrep-house">' + house + '</span><h3>' + house + ' seat tagged to this area</h3>' + geoLine + '<p>' + esc(msg) + '</p></div></article>';
    }
    if (mlaRec) html += roleHtml(mlaRec, 'MLA');
    else if (!a && state.pinGeo && state.pinMlasEmpty) html += roleHtml(null, 'MLA');
    if (mpRec) html += roleHtml(mpRec, 'MP');
    else if (!b && state.pinGeo && state.pinMpsEmpty) html += roleHtml(null, 'MP');
    else if (!b && state.mpFallback) {
      html += '<article class="shrep-card shrep-mp-choose"><div class="shrep-choose"><span class="shrep-house">MP</span><h4>Choose your Lok Sabha constituency</h4><p>A district can span several parliamentary seats, and the seat for this search was not matched by name. Pick your seat from the MP list above to open that MP\'s affidavit card.</p></div></article>';
    }
    var mlc = state.selMlc ? state.mlcs.filter(function (r) { return r.id === state.selMlc; })[0] : null;
    if (mlc) {
      html += '<article class="shrep-card shrep-role-missing shrep-mlc-card"><div class="shrep-role-body"><span class="shrep-house">MLC</span><h3>' + esc(mlc.n) + '</h3>' +
        '<p class="shrep-role-geo">' + esc(mlc.p || 'Party not listed') + ' · ' + esc(mlc.c || 'Legislative Council') + '</p>' +
        '<p>Member of the ' + esc(mlc.s) + ' Legislative Council. MLCs are elected by MLAs, local authorities, graduates and teachers, or nominated, so they are not tied to a single PIN code — this is the council for your state. Source: Wikipedia list of members of the ' + esc(mlc.s) + ' Legislative Council.</p></div></article>';
    }
    gridEl.innerHTML = html;
    emptyEl.hidden = true;
  }

  function stateMatches(a, b) {
    if (!b) return true;
    var x = norm(a), y = norm(b);
    if (!x) return false;
    if (x === y || x.indexOf(y) > -1 || y.indexOf(x) > -1) return true;
    x = x.replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim();
    y = y.replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim();
    return x === y || x.indexOf(y) === 0 || y.indexOf(x) === 0;
  }
  function show(detail) {
    if (!detail || detail.lat == null) return;
    var placeRaw = prettyState(detail.place || detail.label || '');
    var stateRaw = prettyState(detail.state || '');
    if (/^na$/i.test(placeRaw)) placeRaw = '';
    if (/^na$/i.test(stateRaw)) stateRaw = '';
    var pin = detail.pin ? String(detail.pin) : '';
    if (!placeRaw && !pin) return;
    if (!placeRaw) placeRaw = pin;
    var key = norm(placeRaw) + '|' + norm(stateRaw) + '|' + pin;
    if (root.dataset.shrepKey === key && gridEl.children.length) return;
    root.dataset.shrepKey = key;
    if (leadEl) leadEl.hidden = true;
    root.classList.remove('is-leaders');
    root.classList.add('is-results');
    gridEl.hidden = false;
    // One render at a time: a newer search bumps seq so a slow earlier lookup cannot overwrite it.
    var seq = (show._seq = (show._seq || 0) + 1);
    state.place = placeRaw; state.stateName = stateRaw; state.pinLabel = ''; state.pinGeo = ''; state.pinMlasEmpty = false; state.pinMpsEmpty = false; state.selMlc = null; state.mlcs = []; state.councilState = '';
    tagEl.hidden = false; tagEl.textContent = pin ? 'PIN ' + pin + (stateRaw ? ' · ' + stateRaw : '') : (placeRaw + (stateRaw ? ' · ' + stateRaw : ''));
    subEl.textContent = 'Loading the latest affidavit records for this area…';
    emptyEl.hidden = true;
    gridEl.innerHTML = '<div class="shrep-loading"><i></i>Looking up MLAs and MPs for ' + esc(pin ? 'PIN ' + pin : placeRaw) + '…</div>';

    loadIndex().then(function (records) {
      if (seq !== show._seq) return;
      var pinP = pin ? loadPins().catch(function () { return null; }) : Promise.resolve(null);
      return pinP.then(function (pins) {
        if (seq !== show._seq) return;
        var m = matchIndex(records, placeRaw, stateRaw);
        var pe = pin && pins && pins[pin] ? pins[pin] : null;
        var pinMlas = [], pinMps = [];
        if (pe) {
          if (pe.m && pe.m.length) pinMlas = records.filter(function (r) { return r.h === 'MLA' && pe.m.indexOf(r.id) > -1; });
          if (pe.mp && pe.mp.length) pinMps = records.filter(function (r) { return r.h === 'MP' && pe.mp.indexOf(r.id) > -1; });
        }
        var mlas = pinMlas.length ? pinMlas : m.mlas;
        var mps = pinMps.length ? pinMps : m.mps;
        var mpFallback = pinMps.length ? false : m.mpFallback;
        var mlaFallback = false;
        var seatState = pe && pe.s && pe.s !== 'NA' ? pe.s : stateRaw;
        if (!mlas.length && seatState) {
          var stM = records.filter(function (r) { return r.h === 'MLA' && stateMatches(r.s, seatState); })
            .sort(function (a, b) { return a.c.localeCompare(b.c); }).slice(0, 40);
          if (stM.length) { mlas = stM; mlaFallback = true; }
        }
        if (!mps.length && seatState) {
          var stP = records.filter(function (r) { return r.h === 'MP' && stateMatches(r.s, seatState); })
            .sort(function (a, b) { return a.c.localeCompare(b.c); }).slice(0, 45);
          if (stP.length) { mps = stP; mpFallback = true; }
        }
        if (!mlas.length && !mps.length) {
          subEl.textContent = 'No elected representative matched ' + placeRaw + (stateRaw ? ', ' + stateRaw : '') + ' in the current dataset.';
          gridEl.innerHTML = '';
          emptyEl.hidden = false;
          emptyEl.classList.remove('is-error');
          emptyEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg><span>No MLA or MP matched <strong>' + esc(placeRaw) + '</strong> in the current index. Try a district or constituency name.</span>';
          return;
        }
        state.mlas = mlas; state.mps = mps; state.mpFallback = mpFallback; state.mlaFallback = mlaFallback;
        if (pe) {
          state.pinGeo = pe.a + ' assembly · ' + pe.p + ' Lok Sabha';
          state.pinMlasEmpty = !pinMlas.length; state.pinMpsEmpty = !pinMps.length;
        }
        state.selMla = mlas.length ? mlas[0].id : null;
        state.selMp = mps.length ? (mpFallback ? null : mps[0].id) : null;
        if (pe) {
          state.pinLabel = 'Tagged to PIN ' + pin + ' → ' + pe.a + ' assembly constituency · ' + pe.p + ' Lok Sabha constituency.' +
            (pinMlas.length ? '' : ' No MLA record for this seat is available in the current dataset, so district/state MLAs are shown.') +
            (pinMps.length ? '' : ' No MP record for this seat is available in the current dataset, so the state MP list is shown.');
        }
        var groups = {};
        mlas.concat(mps).forEach(function (r) { groups[r.g] = 1; });
        return Promise.all(Object.keys(groups).map(function (g) { return loadGroup(g).then(function (obj) { for (var k in obj) cardsById[k] = obj[k]; }); })).then(function () {
          if (seq !== show._seq) return;
          cardsById = cardsById || {};
          if (pe) {
            state.pinGeo = pe.a + ' assembly · ' + pe.p + ' Lok Sabha';
            state.pinMlasEmpty = !pinMlas.length; state.pinMpsEmpty = !pinMps.length;
            state.pinLabel = 'Tagged to PIN ' + pin + ' → ' + pe.a + ' assembly constituency · ' + pe.p + ' Lok Sabha constituency.' +
              (pinMlas.length ? '' : ' No MLA record for this seat is available in the current dataset, so district/state MLAs are shown.') +
              (pinMps.length ? '' : ' No MP record for this seat is available in the current dataset, so the state MP list is shown.');
          }
          var noteState = seatState || stateRaw;
          var mlaNote;
          if (mlas.length === 1) mlaNote = 'MLA for ' + mlas[0].c;
          else if (mlaFallback) mlaNote = mlas.length + ' MLAs in ' + noteState + ' (pick your seat)';
          else mlaNote = mlas.length + ' MLAs in this district' + (noteState ? ', ' + noteState : '');
          var mpNote;
          if (!mps.length) mpNote = 'No MP matched';
          else if (mpFallback) mpNote = 'MPs for ' + noteState;
          else if (mps.length === 1) mpNote = 'MP for ' + mps[0].c;
          else mpNote = 'MPs matched to this area';
          state.councilState = noteState || '';
          state.mlcs = state.councilState ? records.filter(function (r) { return r.h === 'MLC' && stateMatches(r.s, state.councilState); })
            .sort(function (x, y) { return String(x.c || '').localeCompare(String(y.c || '')) || String(x.n || '').localeCompare(String(y.n || '')); }) : [];
          var mlcNote = state.mlcs.length ? ' ' + state.mlcs.length + ' MLCs in the ' + state.councilState + ' Legislative Council are listed in the MLC row.' : '';
          subEl.textContent = mlaNote + ' · ' + mpNote + (mlas.length > 1 || mps.length > 1 ? '. Pick a name to switch the card.' : '.') + mlcNote;
          if (seq !== show._seq) return;
          renderSelected();
        });
      });
    }).catch(function () {
      subEl.textContent = 'The representatives data could not load.';
      gridEl.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.classList.add('is-error');
      emptyEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg><span>Representatives data could not load from the network. It will try again on your next search.</span>';
      root.dataset.shrepKey = '';
    });
  }

  initLeaders();
  bindPickers();
  gridEl.addEventListener('click', function (e) {
    var ct = e.target.closest('.shrep-case-toggle');
    if (ct) {
      var openNow = ct.getAttribute('aria-expanded') === 'true';
      ct.setAttribute('aria-expanded', openNow ? 'false' : 'true');
      var body = document.getElementById(ct.getAttribute('aria-controls'));
      if (body) body.hidden = openNow;
      return;
    }
    var it = e.target.closest('[data-itr]');
    if (it) {
      var tile = it.closest('.shrep-d-itr'); if (!tile) return;
      var mode = it.getAttribute('data-itr');
      var segBtns = tile.querySelectorAll('.shrep-seg button');
      for (var si = 0; si < segBtns.length; si++) segBtns[si].setAttribute('aria-selected', segBtns[si] === it ? 'true' : 'false');
      var barsV = tile.querySelector('.shrep-itr-bars'), trendV = tile.querySelector('.shrep-itr-trend');
      if (barsV) barsV.hidden = mode !== 'bars';
      if (trendV) trendV.hidden = mode !== 'trend';
      return;
    }
    var j = e.target.closest('[data-jump]');
    if (j) {
      var jid = j.getAttribute('data-jump');
      if (!jid) return;
      var target = document.getElementById(jid);
      if (target) {
        var red = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: red ? 'auto' : 'smooth', block: 'start' });
        try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
      }
      return;
    }
    var od = e.target.closest('[data-open-det]');
    if (od) {
      var det = document.getElementById('shrep-det-' + od.getAttribute('data-open-det'));
      if (det) {
        det.open = true;
        var red2 = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        det.scrollIntoView({ behavior: red2 ? 'auto' : 'smooth', block: 'nearest' });
        var sm = det.querySelector('summary');
        if (sm) { try { sm.focus({ preventScroll: true }); } catch (err) { sm.focus(); } }
      }
      return;
    }
    var b = e.target.closest('[data-photo-size]');
    if (!b) return;
    var card = b.closest('.shrep-card');
    if (!card) return;
    var compact = !card.classList.contains('is-compact');
    card.classList.toggle('is-compact', compact);
    b.setAttribute('aria-pressed', compact ? 'true' : 'false');
    b.setAttribute('aria-label', compact ? 'Show the full-height photo' : 'Show a compact photo');
    b.innerHTML = '<span aria-hidden="true">⤢</span> ' + (compact ? 'Full photo' : 'Compact');
  });
  // details disclosure: replay the dashboard entrance/bars/shimmer each time it opens
  root.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || !d.classList || !d.classList.contains('shrep-det')) return;
    if (d.open) {
      d.classList.add('shrep-details-open');
      setTimeout(function () { d.classList.remove('shrep-details-open'); }, 1400);
    } else {
      d.classList.remove('shrep-details-open');
    }
  }, true);
  loadVerified().then(function () {
    verifiedLoaded = true;
    if (state.showList && state.showList.length) {
      state.showList.forEach(queueRep);
      if (!document.querySelector('#local-reps .shrep-det[open]')) renderSelected();
    }
  });
  window.addEventListener('shmap:place', function (ev) { show(ev.detail); });
})();
