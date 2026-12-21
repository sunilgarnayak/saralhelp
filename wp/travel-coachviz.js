/* SaralHelp rail coach-position visualizer (travel-coachviz.v1.js) - /travel/ Live Status + PNR.
   Port of the owner's "Indian Railways - Animated Coach Position Visualizer" reference:
   multi-layer SVG coach sprites (WAP-7 loco, LHB red/blue/grey, Vande Bharat nose/chair cars),
   LED guidance boards, right-to-left arrival deceleration, YOUR COACH badge, quick pills,
   find-my-coach search, drag/swipe track. All styles scoped to .rail-coach-visualizer
   (travel-coachviz.v1.css); theme follows the site's html[data-theme].
   Wired to the same-origin proxy rake data (mu-plugin saralhelp-rail.php) by travel-rail.js
   through window.railCoachViz.render(host, cfg). No popups, no erail opens - in-site only.
   Zero keys, zero AI. */
(function () {
  'use strict';

  /* ======================================================================
     SHARED SVG DEFS (metallic gradients, glass, wheels, beam, AO shadow)
     ====================================================================== */
  var DEFS = '<svg id="rcv-defs" width="0" height="0" style="position:absolute;visibility:hidden" aria-hidden="true">'
    + '<defs>'
    + '<linearGradient id="grad-lhb-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f87171"/><stop offset="14%" stop-color="#dc2626"/><stop offset="55%" stop-color="#b91c1c"/><stop offset="88%" stop-color="#7f1d1d"/><stop offset="100%" stop-color="#450a0a"/></linearGradient>'
    + '<linearGradient id="grad-lhb-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="18%" stop-color="#e2e8f0"/><stop offset="58%" stop-color="#cbd5e1"/><stop offset="88%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#64748b"/></linearGradient>'
    + '<linearGradient id="grad-lhb-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#60a5fa"/><stop offset="16%" stop-color="#2563eb"/><stop offset="56%" stop-color="#1d4ed8"/><stop offset="88%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#172554"/></linearGradient>'
    + '<linearGradient id="grad-vb-saffron" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fdba74"/><stop offset="18%" stop-color="#f97316"/><stop offset="62%" stop-color="#ea580c"/><stop offset="100%" stop-color="#9a3412"/></linearGradient>'
    + '<linearGradient id="grad-vb-white" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="22%" stop-color="#f1f5f9"/><stop offset="68%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/></linearGradient>'
    + '<linearGradient id="grad-roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#94a3b8"/><stop offset="50%" stop-color="#64748b"/><stop offset="100%" stop-color="#334155"/></linearGradient>'
    + '<linearGradient id="grad-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e293b"/><stop offset="35%" stop-color="#0f172a"/><stop offset="50%" stop-color="#334155"/><stop offset="65%" stop-color="#0f172a"/><stop offset="100%" stop-color="#020617"/></linearGradient>'
    + '<linearGradient id="grad-glass-warm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e293b"/><stop offset="30%" stop-color="#334155"/><stop offset="75%" stop-color="#475569"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>'
    + '<radialGradient id="grad-wheel" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#94a3b8"/><stop offset="35%" stop-color="#334155"/><stop offset="72%" stop-color="#1e293b"/><stop offset="88%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/></radialGradient>'
    + '<linearGradient id="grad-beam" x1="1" y1="0.5" x2="0" y2="0.5"><stop offset="0%" stop-color="#fef08a" stop-opacity="0.85"/><stop offset="40%" stop-color="#fde047" stop-opacity="0.32"/><stop offset="100%" stop-color="#fef08a" stop-opacity="0"/></linearGradient>'
    + '<linearGradient id="grad-ao" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#000000" stop-opacity="0.65"/><stop offset="100%" stop-color="#000000" stop-opacity="0"/></linearGradient>'
    + '</defs></svg>';

  function ensureDefs() {
    if (!document.getElementById('rcv-defs')) {
      var holder = document.createElement('div');
      holder.innerHTML = DEFS;
      document.body.appendChild(holder.firstChild);
    }
  }

  /* ======================================================================
     CODE NORMALIZER - Indian Railways coach codes -> sprite + facts
     ====================================================================== */
  var FACTS = {
    engine: { sprite: 'wap7', cls: 'WAP-7 Electric Locomotive', cap: '6,350 HP', amts: ['3-phase AC drive', '140 km/h max', 'HOG enabled'], badge: 'slate' },
    eog: { sprite: 'eog', cls: 'Generator / Guard & Luggage Van', cap: 'Staff + parcel', amts: ['Power supply', 'Luggage & brake van'], badge: 'slate' },
    pc: { sprite: 'pc', cls: 'Pantry Car', cap: 'Catering unit', amts: ['Hot meals', 'E-catering', 'Beverages'], badge: 'ac' },
    ac1: { sprite: 'ac', cls: 'AC First Class (1A)', cap: '24 berths', amts: ['Private cabins', 'Attendant call', 'Air conditioned'], badge: 'ac1' },
    ac2: { sprite: 'ac', cls: 'AC 2-Tier (2A)', cap: '52 berths', amts: ['Air conditioned', 'Privacy curtains', 'Charging ports'], badge: 'ac2' },
    ac3: { sprite: 'ac', cls: 'AC 3-Tier (3A)', cap: '72 berths', amts: ['Air conditioned', 'Charging ports', 'Reading lights'], badge: 'ac3' },
    ac3e: { sprite: 'ac', cls: 'AC 3-Tier Economy (3E)', cap: '83 berths', amts: ['Air conditioned', 'Charging ports', 'Reading lights'], badge: 'ac3e' },
    sl: { sprite: 'sl', cls: 'Sleeper Class (SL)', cap: '72\u201380 berths', amts: ['Charging ports', 'Bio-toilet', 'Fans'], badge: 'gen' },
    gen: { sprite: 'gen', cls: 'General Unreserved (GS)', cap: '~90 seats', amts: ['Unreserved', 'Bio-toilets', 'Fans'], badge: 'gen' },
    sec: { sprite: 'gen', cls: 'Second Sitting (2S)', cap: '~108 seats', amts: ['Reserved or unreserved', 'Fans', 'Large windows'], badge: 'gen' },
    cc: { sprite: 'cc', cls: 'AC Chair Car (CC)', cap: '~78 seats', amts: ['Reclining seats', 'Charging ports', 'Large windows'], badge: 'vb' },
    ec: { sprite: 'ec', cls: 'Executive Chair Car (EC)', cap: '~56 seats', amts: ['Rotating seats', 'Extra legroom', 'Meal service'], badge: 'vb' },
    vbfront: { sprite: 'vb-front', cls: 'Driving Trailer Car (front nose)', cap: 'Driver cab', amts: ['Aerodynamic nose', 'Automatic doors'], badge: 'vb' },
    vbrear: { sprite: 'vb-rear', cls: 'Driving Trailer Car (rear nose)', cap: 'Driver cab', amts: ['Aerodynamic tail', 'Automatic doors'], badge: 'vb' },
    unknown: { sprite: 'grey', cls: '', cap: '', amts: [], badge: 'slate' },
    empty: { sprite: 'grey', cls: 'Vestibule / empty coach', cap: '', amts: [], badge: 'slate' }
  };

  function normalize(coach, vb, isFirst, isLast) {
    var n = String((coach && coach.n) || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    var c = String((coach && coach.c) || '').trim();
    var cu = c.toUpperCase();
    var code = n || cu || '\u2014';
    var f;
    if (code === 'ENG' || code === 'LOCO' || code === 'E' || /^(en|engine|loco)$/i.test(c)) f = FACTS.engine;
    else if (/^(EOG|SLR|SLRD|LSLRD|LPR|GRD|GDS|PWR|EB)$/.test(code) || /^(EOG|SLR|SLRD|LPR|PWR)$/i.test(c)) f = FACTS.eog;
    else if (code === 'PC' || code === 'PANTRY' || cu === 'PC') f = FACTS.pc;
    else if (/^H\d/.test(code) || code === 'HA1' || code === '1A' || cu === 'H') f = FACTS.ac1;
    else if (/^A\d/.test(code) || code === 'AB1' || code === '2A' || cu === 'A') f = FACTS.ac2;
    else if (/^B\d/.test(code) || code === 'BE1' || code === '3A' || cu === 'B') f = FACTS.ac3;
    else if (/^M\d/.test(code) || code === '3E' || cu === 'M') f = FACTS.ac3e;
    else if (/^S\d/.test(code) || code === 'SL' || cu === 'S') f = FACTS.sl;
    else if (vb && (/^C\d/.test(code) || code === 'CC' || cu === 'CC')) f = FACTS.cc;
    else if (/^E\d/.test(code) || code === 'EA1' || code === 'EV' || code === 'EC' || cu === 'EC') f = FACTS.ec;
    else if (!vb && (code === 'CC' || cu === 'CC')) f = FACTS.cc;
    else if (/^D\d*$/.test(code) || /^(GEN|GN|GS|UR)$/.test(code) || /^(GEN|GN|UR)$/i.test(c)) f = FACTS.gen;
    else if (code === '2S' || cu === '2S') f = FACTS.sec;
    else if (/^(VP|EMPTY|VST)$/.test(code) || /^(VP|Empty)$/i.test(c)) f = FACTS.empty;
    else f = FACTS.unknown;
    if (f === FACTS.unknown && code !== '\u2014') { f = Object.create(FACTS.unknown); f.cls = 'Coach ' + code; }
    /* Vande Bharat nose cars: the trainset has no locomotive - first/last units are the noses */
    if (vb) {
      if (isFirst) f = FACTS.vbfront;
      else if (isLast) f = FACTS.vbrear;
    }
    return { code: code, type: f.sprite, badge: f.badge, className: f.cls, capacity: f.cap, amenities: f.amts };
  }

  /* ======================================================================
     SVG SPRITES (verbatim craft from the reference - do not flatten)
     ====================================================================== */
  function renderBogiesSVG(width) {
    var leftX = 24;
    var rightX = width - 58;
    function bogie(x) {
      return '<g transform="translate(' + x + ', 72)">'
        + '<rect x="0" y="3" width="34" height="7" rx="2" fill="#1e293b" stroke="#475569" stroke-width="0.8"/>'
        + '<rect x="11" y="1" width="12" height="9" rx="1.5" fill="#334155"/>'
        + '<line x1="6" y1="3" x2="6" y2="9" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="1.5 1"/>'
        + '<line x1="28" y1="3" x2="28" y2="9" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="1.5 1"/>'
        + '<circle cx="7" cy="11" r="6.5" fill="url(#grad-wheel)" stroke="#0f172a" stroke-width="0.8"/>'
        + '<circle cx="7" cy="11" r="2.2" fill="#cbd5e1"/>'
        + '<circle cx="27" cy="11" r="6.5" fill="url(#grad-wheel)" stroke="#0f172a" stroke-width="0.8"/>'
        + '<circle cx="27" cy="11" r="2.2" fill="#cbd5e1"/>'
        + '</g>';
    }
    return '<rect x="8" y="84" width="' + (width - 16) + '" height="8" rx="4" fill="url(#grad-ao)"/>'
      + '<rect x="' + (width * 0.36) + '" y="72" width="' + (width * 0.28) + '" height="8" rx="1.5" fill="#0f172a" stroke="#334155" stroke-width="0.7"/>'
      + '<rect x="' + (width * 0.41) + '" y="74" width="' + (width * 0.08) + '" height="4" rx="0.5" fill="#1e293b"/>'
      + '<rect x="' + (width * 0.52) + '" y="74" width="' + (width * 0.08) + '" height="4" rx="0.5" fill="#1e293b"/>'
      + bogie(leftX) + bogie(rightX);
  }

  function buildWap7SVG() {
    var w = 186;
    return '<svg width="' + w + '" height="94" viewBox="0 0 ' + w + ' 94" fill="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible;">'
      + '<polygon class="headlight-beam" points="6,52 -150,24 -150,86 6,62" fill="url(#grad-beam)"/>'
      + '<g stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
      + '<line x1="126" y1="14" x2="144" y2="-16"/><line x1="144" y1="-16" x2="122" y2="-40"/>'
      + '<line x1="112" y1="-40" x2="134" y2="-40" stroke="#e2e8f0" stroke-width="2.2"/>'
      + '<rect x="120" y="12" width="14" height="4" rx="1" fill="#475569" stroke="none"/></g>'
      + '<path d="M26 16 Q96 10 176 16 L176 22 L20 22 Z" fill="url(#grad-roof)"/>'
      + '<rect x="52" y="12" width="42" height="5" rx="2" fill="#475569"/>'
      + '<path d="M12 68 L18 24 Q20 17 28 17 L180 17 Q184 17 184 21 L184 72 L12 72 Z" fill="url(#grad-lhb-silver)" stroke="#64748b" stroke-width="0.8"/>'
      + '<path d="M14 48 L184 48 L184 56 L13 56 Z" fill="url(#grad-lhb-red)"/>'
      + '<path d="M13 56 L184 56 L184 58 L13 58 Z" fill="#1e293b"/>'
      + '<path d="M19 25 L34 25 L34 40 L17 40 Z" fill="url(#grad-glass)" stroke="#334155" stroke-width="1"/>'
      + '<line x1="21" y1="38" x2="29" y2="27" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>'
      + '<rect x="40" y="26" width="16" height="14" rx="2" fill="url(#grad-glass)" stroke="#475569" stroke-width="0.8"/>'
      + '<g fill="#64748b" opacity="0.65"><rect x="66" y="26" width="24" height="14" rx="1.5"/><rect x="96" y="26" width="24" height="14" rx="1.5"/><rect x="126" y="26" width="24" height="14" rx="1.5"/></g>'
      + '<g stroke="#e2e8f0" stroke-width="0.7" opacity="0.55">'
      + '<line x1="68" y1="29" x2="88" y2="29"/><line x1="68" y1="33" x2="88" y2="33"/><line x1="68" y1="37" x2="88" y2="37"/>'
      + '<line x1="98" y1="29" x2="118" y2="29"/><line x1="98" y1="33" x2="118" y2="33"/><line x1="98" y1="37" x2="118" y2="37"/>'
      + '<line x1="128" y1="29" x2="148" y2="29"/><line x1="128" y1="33" x2="148" y2="33"/><line x1="128" y1="37" x2="148" y2="37"/></g>'
      + '<text x="158" y="38" font-family="Consolas, monospace" font-size="8" font-weight="800" fill="#1e293b">WAP-7</text>'
      + '<rect x="8" y="49" width="6" height="8" rx="2" fill="#fef08a" stroke="#ca8a04" stroke-width="0.8"/>'
      + '<circle cx="10" cy="53" r="3" fill="#ffffff"/>'
      + '<path d="M4 76 L14 66 L22 76 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.8"/>'
      + '<line x1="8" y1="76" x2="15" y2="69" stroke="#fef08a" stroke-width="1"/>'
      + renderBogiesSVG(w)
      + '</svg>';
  }

  function buildLhbCoachSVG(coach) {
    var w = 176;
    var isEOG = coach.type === 'eog';
    var isPC = coach.type === 'pc';
    var isGrey = coach.type === 'grey';
    var isBlue = coach.type === 'sl' || coach.type === 'gen';
    var bodyGrad = isGrey ? 'url(#grad-lhb-silver)' : isBlue ? 'url(#grad-lhb-blue)' : 'url(#grad-lhb-red)';
    var windowCount = isEOG ? 2 : isPC ? 4 : 7;
    var windowsSVG = '';
    var i, wx;
    if (isEOG || isGrey) {
      windowsSVG = '<rect x="34" y="28" width="44" height="18" rx="2" fill="#334155" stroke="#1e293b" stroke-width="0.8"/>'
        + '<rect x="96" y="28" width="44" height="18" rx="2" fill="#334155" stroke="#1e293b" stroke-width="0.8"/>'
        + '<g stroke="#94a3b8" stroke-width="0.8" opacity="0.5">'
        + '<line x1="38" y1="32" x2="74" y2="32"/><line x1="38" y1="36" x2="74" y2="36"/><line x1="38" y1="40" x2="74" y2="40"/>'
        + '<line x1="100" y1="32" x2="136" y2="32"/><line x1="100" y1="36" x2="136" y2="36"/><line x1="100" y1="40" x2="136" y2="40"/></g>';
    } else {
      var startX = 28;
      var gap = isPC ? 29 : 17.5;
      var winW = isPC ? 21 : 13.5;
      for (i = 0; i < windowCount; i++) {
        wx = startX + i * gap;
        windowsSVG += '<rect x="' + wx + '" y="28" width="' + winW + '" height="15" rx="2" fill="url(#grad-glass)" stroke="#1e293b" stroke-width="0.9"/>'
          + '<line x1="' + (wx + 2) + '" y1="41" x2="' + (wx + 8) + '" y2="30" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>';
      }
    }
    return '<svg width="' + w + '" height="94" viewBox="0 0 ' + w + ' 94" fill="none" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="M4 18 Q88 12 172 18 L172 22 L4 22 Z" fill="url(#grad-roof)"/>'
      + (isPC || (!isBlue && !isGrey && !isEOG)
        ? '<rect x="24" y="13" width="28" height="4.5" rx="1.5" fill="#475569" stroke="#94a3b8" stroke-width="0.5"/><rect x="124" y="13" width="28" height="4.5" rx="1.5" fill="#475569" stroke="#94a3b8" stroke-width="0.5"/>'
        : '<rect x="42" y="14" width="12" height="3" rx="1" fill="#475569"/><rect x="82" y="14" width="12" height="3" rx="1" fill="#475569"/><rect x="122" y="14" width="12" height="3" rx="1" fill="#475569"/>')
      + '<rect x="2" y="20" width="' + (w - 4) + '" height="52" rx="4" fill="' + bodyGrad + '" stroke="rgba(15,23,42,0.45)" stroke-width="0.8"/>'
      + '<rect x="2" y="25" width="' + (w - 4) + '" height="22" fill="url(#grad-lhb-silver)" opacity="0.92"/>'
      + '<line x1="6" y1="22" x2="' + (w - 6) + '" y2="22" stroke="rgba(255,255,255,0.4)" stroke-width="1.2"/>'
      + '<g><rect x="7" y="24" width="13" height="44" rx="1.5" fill="rgba(15,23,42,0.22)" stroke="rgba(15,23,42,0.45)" stroke-width="0.8"/>'
      + '<rect x="10" y="29" width="7" height="10" rx="1.5" fill="url(#grad-glass)"/>'
      + '<line x1="6" y1="45" x2="6" y2="62" stroke="#e2e8f0" stroke-width="1.2"/>'
      + '<rect x="' + (w - 20) + '" y="24" width="13" height="44" rx="1.5" fill="rgba(15,23,42,0.22)" stroke="rgba(15,23,42,0.45)" stroke-width="0.8"/>'
      + '<rect x="' + (w - 17) + '" y="29" width="7" height="10" rx="1.5" fill="url(#grad-glass)"/>'
      + '<line x1="' + (w - 6) + '" y1="45" x2="' + (w - 6) + '" y2="62" stroke="#e2e8f0" stroke-width="1.2"/></g>'
      + windowsSVG
      + '<rect x="' + (w / 2 - 19) + '" y="53" width="38" height="13" rx="3" fill="rgba(15,23,42,0.78)" stroke="rgba(255,255,255,0.2)" stroke-width="0.7"/>'
      + '<text x="' + (w / 2) + '" y="62.5" text-anchor="middle" font-family="Consolas, monospace" font-size="9" font-weight="800" fill="#ffffff">' + coach.code + '</text>'
      + (isPC ? '<rect x="' + (w / 2 + 23) + '" y="54" width="32" height="11" rx="5.5" fill="#f59e0b"/><text x="' + (w / 2 + 39) + '" y="61.5" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="6.5" font-weight="800" fill="#0f172a">MEALS</text>' : '')
      + renderBogiesSVG(w)
      + '</svg>';
  }

  function buildVandeBharatSVG(coach) {
    var isFront = coach.type === 'vb-front';
    var isRear = coach.type === 'vb-rear';
    var isEC = coach.type === 'ec';
    var w = (isFront || isRear) ? 192 : 176;
    var flip = isRear ? 'translate(' + w + ', 0) scale(-1, 1)' : '';
    if (isFront || isRear) {
      return '<svg width="' + w + '" height="94" viewBox="0 0 ' + w + ' 94" fill="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible;">'
        + '<g transform="' + flip + '">'
        + (isFront ? '<polygon class="headlight-beam" points="6,58 -155,30 -155,88 6,66" fill="url(#grad-beam)"/>' : '')
        + '<path d="M56 17 L186 17 L186 22 L48 22 Z" fill="url(#grad-roof)"/>'
        + '<path d="M4 66 Q10 46 34 30 Q52 18 76 18 L188 18 Q190 18 190 21 L190 72 L10 72 Q4 72 4 66 Z" fill="url(#grad-vb-white)" stroke="#64748b" stroke-width="0.8"/>'
        + '<path d="M5 64 Q14 54 44 52 L190 52 L190 72 L10 72 Q4 72 5 64 Z" fill="url(#grad-vb-saffron)"/>'
        + '<path d="M12 53 L190 53 L190 56 L10 56 Z" fill="#1e293b"/>'
        + '<path d="M22 39 Q38 25 60 25 L178 25 L178 44 L18 44 Q18 41 22 39 Z" fill="url(#grad-glass)" stroke="#0f172a" stroke-width="1"/>'
        + '<line x1="34" y1="42" x2="48" y2="27" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>'
        + '<line x1="88" y1="42" x2="98" y2="27" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>'
        + '<line x1="138" y1="42" x2="148" y2="27" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>'
        + '<ellipse cx="14" cy="59" rx="5" ry="2.5" fill="' + (isFront ? '#fef08a' : '#ef4444') + '"/>'
        + '</g>'
        + '<rect x="' + (w / 2 - 20) + '" y="55" width="40" height="13" rx="3" fill="rgba(15,23,42,0.82)"/>'
        + '<text x="' + (w / 2) + '" y="64.5" text-anchor="middle" font-family="Consolas, monospace" font-size="8.5" font-weight="800" fill="#ffffff">' + coach.code + '</text>'
        + renderBogiesSVG(w)
        + '</svg>';
    }
    return '<svg width="' + w + '" height="94" viewBox="0 0 ' + w + ' 94" fill="none" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="M2 17 L174 17 L174 22 L2 22 Z" fill="url(#grad-roof)"/>'
      + '<rect x="52" y="13.5" width="72" height="4" rx="2" fill="#475569"/>'
      + '<rect x="2" y="19" width="' + (w - 4) + '" height="53" rx="3" fill="url(#grad-vb-white)" stroke="#64748b" stroke-width="0.8"/>'
      + '<rect x="2" y="52" width="' + (w - 4) + '" height="20" fill="url(#grad-vb-saffron)"/>'
      + '<rect x="2" y="50" width="' + (w - 4) + '" height="3.5" fill="' + (isEC ? '#facc15' : '#1e293b') + '"/>'
      + '<rect x="18" y="25" width="' + (w - 36) + '" height="19" rx="2.5" fill="url(#grad-glass)" stroke="#0f172a" stroke-width="0.9"/>'
      + '<g stroke="rgba(255,255,255,0.22)" stroke-width="1.3">'
      + '<line x1="36" y1="42" x2="45" y2="27"/><line x1="76" y1="42" x2="85" y2="27"/><line x1="116" y1="42" x2="125" y2="27"/></g>'
      + '<rect x="5" y="24" width="10" height="44" rx="1.5" fill="rgba(15,23,42,0.18)" stroke="#475569" stroke-width="0.8"/>'
      + '<rect x="7.5" y="28" width="5" height="12" rx="1" fill="url(#grad-glass)"/>'
      + '<rect x="' + (w - 15) + '" y="24" width="10" height="44" rx="1.5" fill="rgba(15,23,42,0.18)" stroke="#475569" stroke-width="0.8"/>'
      + '<rect x="' + (w - 12.5) + '" y="28" width="5" height="12" rx="1" fill="url(#grad-glass)"/>'
      + '<rect x="' + (w / 2 - 18) + '" y="55" width="36" height="13" rx="3" fill="rgba(15,23,42,0.82)"/>'
      + '<text x="' + (w / 2) + '" y="64.5" text-anchor="middle" font-family="Consolas, monospace" font-size="9" font-weight="800" fill="' + (isEC ? '#facc15' : '#ffffff') + '">' + coach.code + '</text>'
      + renderBogiesSVG(w)
      + '</svg>';
  }

  function getCoachSpriteSVG(coach) {
    if (coach.type === 'wap7') return buildWap7SVG();
    if (coach.type === 'vb-front' || coach.type === 'vb-rear' || coach.type === 'cc' && coach.vb || coach.type === 'ec' && coach.vb) return buildVandeBharatSVG(coach);
    return buildLhbCoachSVG(coach);
  }

  /* ======================================================================
     RENDER ENGINE
     ====================================================================== */
  function reduce() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function render(host, cfg) {
    if (!host || !cfg || !cfg.coaches || cfg.coaches.length < 2) return false;
    var name = String(cfg.name || '').trim();
    var number = String(cfg.number || '').trim();
    var hasC = cfg.coaches.some(function (c) { return /^C\d/.test(String(c.n || '').toUpperCase()); });
    var vb = /vande\s*bharat/i.test(name) || hasC;
    var coaches = cfg.coaches.map(function (c, i) {
      var m = normalize(c, vb, i === 0, i === cfg.coaches.length - 1);
      m.vb = vb && (m.type === 'cc' || m.type === 'ec');
      return m;
    });
    ensureDefs();

    host.innerHTML = '';
    var widget = el('div', 'rail-coach-visualizer');
    var shell = el('div', 'rcv-shell');

    /* header */
    var head = el('div', 'rcv-head');
    var id = el('div', 'rcv-id');
    var ic = el('div', 'rcv-ic');
    ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 19l-2 2m10-2l2 2M5 11h14M6 15h.01M18 15h.01M7 3h10a3 3 0 013 3v9a4 4 0 01-4 4H8a4 4 0 01-4-4V6a3 3 0 013-3z"/></svg>';
    id.appendChild(ic);
    var idtxt = el('div', 'rcv-idtxt');
    var titlerow = el('div', 'rcv-title-row');
    titlerow.appendChild(el('h3', 'rcv-title', (number ? number + ' ' : '') + (name || 'Coach position')));
    idtxt.appendChild(titlerow);
    var rakeType = vb ? 'Vande Bharat trainset' : 'LHB rake';
    var subBits = [cfg.route || '', rakeType, coaches.length + ' coaches'].filter(Boolean);
    idtxt.appendChild(el('p', 'rcv-sub', subBits.join(' \u2022 ')));
    id.appendChild(idtxt);
    head.appendChild(id);

    var actions = el('div', 'rcv-actions');
    var replay = el('button', 'rcv-replay');
    replay.type = 'button';
    replay.setAttribute('title', 'Replay the train arrival animation');
    replay.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg><span>Replay</span>';
    actions.appendChild(replay);
    head.appendChild(actions);
    shell.appendChild(head);

    /* find-my-coach bar */
    var find = el('div', 'rcv-find');
    var findleft = el('div', 'rcv-findleft');
    var search = el('div', 'rcv-search');
    search.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>';
    var input = el('input', 'rcv-search-in');
    input.type = 'text';
    input.placeholder = 'Find coach (e.g. B2, S3)';
    input.setAttribute('aria-label', 'Find a coach by its code, e.g. B2 or S3');
    search.appendChild(input);
    findleft.appendChild(search);
    var pills = el('div', 'rcv-pills');
    findleft.appendChild(pills);
    find.appendChild(findleft);
    var dir = el('div', 'rcv-dir');
    var dirchip = el('span', 'rcv-dir-chip');
    dirchip.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18"/></svg><span>Direction of travel (engine front)</span>';
    dir.appendChild(dirchip);
    find.appendChild(dir);
    shell.appendChild(find);

    /* station stage */
    var stage = el('div', 'rcv-stage');
    var env = el('div', 'rcv-env');
    env.appendChild(el('i', 'rcv-wire-a'));
    env.appendChild(el('i', 'rcv-wire-b'));
    stage.appendChild(env);
    var arrowL = el('button', 'rcv-arrow rcv-arrow--l');
    arrowL.type = 'button';
    arrowL.setAttribute('aria-label', 'Scroll the train left');
    arrowL.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>';
    var arrowR = el('button', 'rcv-arrow rcv-arrow--r');
    arrowR.type = 'button';
    arrowR.setAttribute('aria-label', 'Scroll the train right');
    arrowR.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>';
    stage.appendChild(arrowL);
    stage.appendChild(arrowR);
    var scroller = el('div', 'rcv-scroller');
    scroller.setAttribute('tabindex', '0');
    var consist = el('div', 'rcv-consist');
    scroller.appendChild(consist);
    stage.appendChild(scroller);
    stage.appendChild(el('div', 'rcv-sleepers'));
    stage.appendChild(el('div', 'rcv-track'));
    var platform = el('div', 'rcv-platform');
    platform.appendChild(el('i', 'rcv-tactile'));
    platform.appendChild(el('span', 'rcv-plat-hint', '\u25C0 Drag or scroll track to inspect all coaches \u25B6'));
    platform.appendChild(el('span', 'rcv-plat-brand', 'INDIAN RAILWAYS \u2022 COACH GUIDANCE'));
    stage.appendChild(platform);
    shell.appendChild(stage);

    /* details drawer */
    var details = el('div', 'rcv-details');
    details.setAttribute('aria-live', 'polite');
    var dleft = el('div', 'rcv-dleft');
    var dbadge = el('div', 'rcv-dbadge rcv-dbadge--slate', '\u2014');
    dleft.appendChild(dbadge);
    var dright = el('div', 'rcv-dright');
    var dnamerow = el('div', 'rcv-dname-row');
    var dname = el('h4', 'rcv-dname', 'Select a coach on the track');
    var dcap = el('span', 'rcv-dcap');
    dnamerow.appendChild(dname);
    dnamerow.appendChild(dcap);
    dright.appendChild(dnamerow);
    var dguide = el('p', 'rcv-dguide', 'Its position from the engine and the walking distance appear here.');
    dright.appendChild(dguide);
    dleft.appendChild(dright);
    details.appendChild(dleft);
    var damts = el('div', 'rcv-damts');
    details.appendChild(damts);
    shell.appendChild(details);

    widget.appendChild(shell);
    host.appendChild(widget);

    /* ---- state + interactions ---- */
    var selected = null;
    var ledTimer = 0;

    function paint(coach, index, smooth) {
      selected = coach.code;
      var i, node;
      var units = consist.children;
      for (i = 0; i < units.length; i++) {
        node = units[i];
        if (node.getAttribute('data-code') === coach.code) node.classList.add('is-selected');
        else node.classList.remove('is-selected');
      }
      var pillEls = pills.children;
      for (i = 0; i < pillEls.length; i++) {
        pillEls[i].classList.toggle('active', pillEls[i].getAttribute('data-pill') === coach.code);
      }
      if (smooth !== false && !reduce()) {
        var unit = consist.querySelector('[data-code="' + coach.code + '"]');
        if (unit) {
          var left = unit.offsetLeft - scroller.clientWidth / 2 + unit.clientWidth / 2;
          scroller.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
        }
      }
      dbadge.textContent = coach.code;
      dbadge.className = 'rcv-dbadge rcv-dbadge--' + coach.badge;
      dname.textContent = coach.className || 'Coach ' + coach.code;
      dcap.textContent = coach.capacity || '';
      dcap.hidden = !coach.capacity;
      var metres = index * 23.5;
      dguide.textContent = index === 0
        ? 'Lead unit (engine front) \u2022 0 m from the engine'
        : 'Coach #' + (index + 1) + ' from the engine \u2022 about ' + Math.round(metres) + ' m of walking from the engine';
      damts.innerHTML = '';
      (coach.amenities || []).forEach(function (a) {
        var chip = el('span', 'rcv-amt');
        chip.appendChild(el('i', ''));
        chip.appendChild(document.createTextNode(a));
        damts.appendChild(chip);
      });
    }

    function paintNone() {
      selected = null;
      var units = consist.children, i;
      for (i = 0; i < units.length; i++) units[i].classList.remove('is-selected');
      var pillEls = pills.children;
      for (i = 0; i < pillEls.length; i++) pillEls[i].classList.remove('active');
      dbadge.textContent = '\u2014';
      dbadge.className = 'rcv-dbadge rcv-dbadge--slate';
      dname.textContent = 'Select a coach on the track';
      dcap.hidden = true;
      dguide.textContent = 'Its position from the engine and the walking distance appear here.';
      damts.innerHTML = '';
    }

    coaches.forEach(function (coach, index) {
      if (index > 0) consist.appendChild(el('span', 'rcv-coupler'));
      var unit = el('div', 'rcv-unit');
      unit.setAttribute('data-code', coach.code);
      unit.setAttribute('role', 'button');
      unit.setAttribute('tabindex', '0');
      unit.setAttribute('aria-label', coach.code + ' \u00b7 ' + (coach.className || 'coach') + ' \u00b7 position ' + (index + 1) + ' from the engine');
      unit.innerHTML = '<span class="rcv-yours">YOUR COACH</span>'
        + '<span class="rcv-led"><span class="rcv-led-t">' + coach.code + '</span></span>'
        + '<span class="rcv-ring"></span>';
      var spriteHolder = document.createElement('span');
      spriteHolder.innerHTML = getCoachSpriteSVG(coach);
      unit.appendChild(spriteHolder.firstChild);
      var act = function () { paint(coach, index, true); };
      unit.addEventListener('click', act);
      unit.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); }
      });
      consist.appendChild(unit);

      var pill = el('button', 'rcv-pill', coach.code);
      pill.type = 'button';
      pill.setAttribute('data-pill', coach.code);
      pill.setAttribute('aria-label', 'Select coach ' + coach.code);
      pill.addEventListener('click', function () { paint(coach, index, true); input.value = ''; });
      pills.appendChild(pill);
    });

    /* arrival animation + sequential LED light-up */
    function arrive() {
      if (ledTimer) { clearTimeout(ledTimer); ledTimer = 0; }
      if (reduce()) {
        consist.classList.remove('is-arriving');
        var leds = consist.querySelectorAll('.rcv-led');
        for (var i = 0; i < leds.length; i++) leds[i].classList.add('is-lit');
        return;
      }
      consist.classList.remove('is-arriving');
      void consist.offsetWidth;
      consist.classList.add('is-arriving');
      var boards = consist.querySelectorAll('.rcv-led');
      var gen = Number(consist.getAttribute('data-gen') || 0) + 1;
      consist.setAttribute('data-gen', String(gen));
      Array.prototype.forEach.call(boards, function (board, i) {
        board.classList.remove('is-lit');
        ledTimer = setTimeout(function () {
          if (Number(consist.getAttribute('data-gen')) === gen) board.classList.add('is-lit');
        }, 900 + i * 75);
      });
    }
    replay.addEventListener('click', function () {
      scroller.scrollTo({ left: 0, behavior: reduce() ? 'auto' : 'smooth' });
      arrive();
    });

    /* find-my-coach */
    input.addEventListener('input', function () {
      var q = input.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!q) return;
      var idx = -1;
      for (var i = 0; i < coaches.length; i++) {
        if (coaches[i].code.toUpperCase().replace(/[^A-Z0-9]/g, '') === q) { idx = i; break; }
      }
      if (idx > -1) paint(coaches[idx], idx, true);
    });

    /* arrows + drag-to-scroll + native touch swipe */
    arrowL.addEventListener('click', function () { scroller.scrollBy({ left: -380, behavior: reduce() ? 'auto' : 'smooth' }); });
    arrowR.addEventListener('click', function () { scroller.scrollBy({ left: 380, behavior: reduce() ? 'auto' : 'smooth' }); });
    var down = false, startX = 0, startLeft = 0;
    scroller.addEventListener('mousedown', function (e) {
      down = true; startX = e.pageX - scroller.offsetLeft; startLeft = scroller.scrollLeft;
      scroller.style.scrollBehavior = 'auto';
    });
    scroller.addEventListener('mouseleave', function () { down = false; scroller.style.scrollBehavior = ''; });
    scroller.addEventListener('mouseup', function () { down = false; scroller.style.scrollBehavior = ''; });
    scroller.addEventListener('mousemove', function (e) {
      if (!down) return;
      e.preventDefault();
      scroller.scrollLeft = startLeft - (e.pageX - scroller.offsetLeft - startX) * 1.4;
    });

    /* initial selection: the passenger's coach (PNR) or nothing (live) */
    var youIdx = -1;
    (cfg.highlight || []).forEach(function (h) {
      var code = String(h).toUpperCase().replace(/[^A-Z0-9]/g, '');
      for (var i = 0; i < coaches.length; i++) {
        if (coaches[i].code.toUpperCase().replace(/[^A-Z0-9]/g, '') === code) { youIdx = i; break; }
      }
    });
    arrive();
    if (youIdx > -1) {
      paint(coaches[youIdx], youIdx, false);
      var target = consist.querySelector('[data-code="' + coaches[youIdx].code + '"]');
      if (target) {
        setTimeout(function () {
          scroller.scrollTo({ left: Math.max(0, target.offsetLeft - scroller.clientWidth / 2 + target.clientWidth / 2), behavior: reduce() ? 'auto' : 'smooth' });
        }, reduce() ? 0 : 2400);
      }
    } else {
      paintNone();
    }
    return true;
  }

  window.railCoachViz = { render: render };
})();
