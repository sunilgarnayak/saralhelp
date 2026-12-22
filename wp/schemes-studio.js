/* SaralHelp Schemes Studio — Government Schemes portal content (page 18, /schemes/).
   Served from R2 at https://saralhelp.com/media/site/schemes-studio.v15.js (immutable; bump the version on every change).
   One-stop wave (owner brief 2026-12-22): Apply Online + Track Status desks — task-first deep links straight
   into official application forms and status checkers (data: apply-track.v1.json; every URL verified live).
   Guides wave: 6th tab "Guides" (owner-requested) — animated DBT flow, subsidy/loan split calculator,
   eligibility gates explorer, per-scheme journey path. All figures from the verified dataset only.
   Phase 2: Studio 1 — Scheme Finder (Quick Match wizard + Benefit Value Stacker, By Ministry carousel,
   Subsidy & Loans estimator with /finance DPR deep-links, New Launches timeline).
   Phase 3: Central Schemes (4 themed collections covering all 36) + State Schemes (Odisha pinned + 3 regions).
   Phase 4: By Beneficiary (4 groups) + Apply & Track (checklist, DBT chain, official portals, CSC help).
   Master-spec wave: command palette (Ctrl+K), compare (x/3), persistent bookmarks & checklist,
   toasts, benefit-mix donut, flagship fan carousel, jsPDF checklist export, FAQ JSON-LD.
   Mounts strictly inside .sm-panel (below the menu's sub-pills). The masthead, the 5-tab capsule bar and
   the sub-pills are untouched. Data: /media/data/schemes/*.v1.json (owner-verified 2026; no fabricated
   figures — the few derived credit caps in LOAN_ACCESS come from published scheme rules, commented).
   Routing: schemes-menu.v2.js dispatches 'sm:navigate'; this file re-renders the active panel's sub-view. */
(function () {
  'use strict';

  var DATA_BASE = 'https://saralhelp.com/media/data/schemes/';
  var DPR_BASE = '/finance/#project-reports/';
  var USD = '\u20B9'; /* ₹ */

  var DATA = { central: null, state: null, portals: null, applytrack: null };
  var loaded = false;
  var loadFailed = false;
  var currentKey = null;          /* 'tab/sub' currently rendered */
  var cache = {};                 /* rendered per sub-view? re-render each time; wizard state kept below */

  /* ---------- wizard state (persists across tab switches in this session) ---------- */
  var W = { state: 'Odisha', age: 30, gender: 'All', income: 1, pills: [] };

  var INCOME_BRACKETS = [
    { label: 'Under ' + USD + '1 lakh', max: 100000 },
    { label: USD + '1\u20132.5 lakh', max: 250000 },
    { label: USD + '2.5\u20135 lakh', max: 500000 },
    { label: USD + '5\u20138 lakh', max: 800000 },
    { label: 'Above ' + USD + '8 lakh', max: Infinity }
  ];

  var PILL_MAP = {
    'Farmer': ['farmers', 'dairy/fisheries farmers', 'aquaculture farmers', 'fishers', 'landless agricultural labourers', 'producer groups', 'farmers & workers'],
    'Woman': ['women', 'girl child', 'pregnant women', 'mothers', 'shg members', 'women & child', 'widows'],
    'Student': ['students & youth', 'obc/ebc/dnt students', 'iti trainees', 'job seekers', 'rural youth'],
    'MSME/Artisan': ['msme/artisan', 'artisans', 'craftsmen', 'street vendors', 'fpos'],
    'Senior Citizen': ['senior citizens', 'senior citizens & sc/st/obc'],
    'SC/ST/OBC': ['sc/st/obc', 'tribal communities', 'sc communities', 'obc/ebc/dnt students', 'poor & vulnerable families', 'bpl/rural households']
  };
  var UNIVERSAL = ['households', 'all families', 'homeowners', 'rural households', 'bank account holders', 'workers', 'property owners', 'secc families', 'adults', 'girl child', 'women', 'farmers', 'students & youth'];

  /* Recurring annual cash/DBT schemes (figures = benefitValueAnnual in the dataset).
     One-time grants (Lado, Kanya Bibaha, PMAY-G, PMMVY) and covers (PM-JAY) are excluded on purpose. */
  var CASH_ANNUAL = {
    'pm-kisan': 1, 'cm-kisan': 1, 'subhadra': 1, 'pmuy': 1, 'ladli-behna': 1, 'majhi-ladki-bahin': 1,
    'namo-shetkari': 1, 'gruha-lakshmi': 1, 'kalaignar-urimai': 1, 'pudhumai-penn': 1, 'maiya-samman': 1,
    'orunodoi': 1, 'mahalakshmi-tg': 1, 'delhi-mahila-samman': 1, 'ntr-bharosa-pension': 1, 'apy': 1,
    'namo-laxmi': 1, 'kanyashree': 1, 'lakshmir-bhandar': 1, 'rythu-bharosa-tg': 1
  };

  /* Published loan/subsidy caps (project/loan limit from scheme rules — see each benefitHeadline).
     PMEGP: urban-general worst case = 75% of a ₹50L project financed by the bank. */
  var LOAN_ACCESS = {
    'stand-up-india': 10000000, 'pm-mudra': 2000000, 'pmegp': 3750000, 'pm-vishwakarma': 300000,
    'kcc': 300000, 'pm-svanidhi': 50000, 'pm-surya-ghar': 78000, 'pm-fme': 1000000,
    'bihar-scc': 400000, 'bihar-yuva-udyami': 500000, 'pm-vidyalaxmi': 750000
  };

  var STACK_TAGS = { 'cm-kisan': 'Stacks + PM-KISAN', 'namo-shetkari': 'Stacks + PM-KISAN' };

  var STATES = ['All India', 'Odisha', 'Madhya Pradesh', 'Uttar Pradesh', 'Bihar', 'Rajasthan', 'Delhi',
    'Haryana', 'Punjab', 'Maharashtra', 'Gujarat', 'Karnataka', 'Tamil Nadu', 'Kerala', 'Andhra Pradesh',
    'Telangana', 'West Bengal', 'Jharkhand', 'Assam', 'Meghalaya'];

  /* ---------- helpers ---------- */
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) {
    if (n == null) return '\u2014';
    return USD + Math.round(n).toLocaleString('en-IN');
  }
  function rupee(n) { return n > 0 ? '<span class="sx-rupee">' + USD + '</span>' + Math.round(n).toLocaleString('en-IN') : '\u2014'; }
  function allSchemes() {
    return (DATA.central ? DATA.central.schemes : []).concat(DATA.state ? DATA.state.schemes : []);
  }
  function badges(s, extra) {
    var out = [];
    if (s.isNew2025_2026) out.push('<span class="sx-tag sx-tag--new">New 2025\u201326</span>');
    if (extra) out.push('<span class="sx-tag sx-tag--stack">' + esc(extra) + '</span>');
    if (s.isLoanOrSubsidy) out.push('<span class="sx-tag sx-tag--loan">Loan/Subsidy</span>');
    out.push('<span class="sx-tag">' + esc(s.level === 'Central' ? 'Central' : s.state) + '</span>');
    return out.join('');
  }
  function cardDpr(s) {
    if (!s.financeDeepLink) return '';
    return '<a class="sx-btn sx-btn--dpr" href="' + esc(DPR_BASE + s.financeDeepLink.split('/finance/#project-reports/')[1]) + '">Generate Project Report \u2192</a>';
  }
  function cardOfficial(s) {
    return '<a class="sx-card-official" href="' + esc(s.officialUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(s.officialDomain) + ' \u2197</a>';
  }
  function ringHtml(score, id) {
    var r = 22, c = 2 * Math.PI * r;
    var color = score >= 85 ? 'var(--sx-emerald)' : score >= 60 ? 'var(--sx-amber)' : 'var(--sx-muted)';
    return '<div class="sx-ring" role="img" aria-label="' + score + ' percent match"><svg width="52" height="52" viewBox="0 0 52 52">' +
      '<circle class="sx-ring-track" cx="26" cy="26" r="' + r + '"></circle>' +
      '<circle class="sx-ring-fill" cx="26" cy="26" r="' + r + '" style="stroke:' + color + ';stroke-dasharray:' + c.toFixed(1) + ';stroke-dashoffset:' + c.toFixed(1) + '" data-target="' + (c * (1 - score / 100)).toFixed(1) + '"></circle>' +
      '</svg><span class="sx-ring-label num">' + score + '%</span></div>';
  }
  function animateRings(scope) {
    requestAnimationFrame(function () {
      $all('.sx-ring-fill', scope).forEach(function (el) { el.style.strokeDashoffset = el.getAttribute('data-target'); });
    });
  }
  function countUp(el, target, opts) {
    opts = opts || {};
    var start = 0, t0 = null, dur = 700;
    var prefix = opts.prefix === false ? '' : USD;
    if (!target || target <= 0) { el.textContent = '\u2014'; return; }
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * e).toLocaleString('en-IN');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function badgesNode(s) {
    return '<div class="sx-card-tags">' + badges(s, STACK_TAGS[s.id]) + '</div>';
  }
  function cardHtml(s, score) {
    return '<article class="sx-card" data-id="' + esc(s.id) + '">' +
      '<div class="sx-card-top">' +
        '<span data-govbadge="' + esc(s.officialDomain) + '" data-name="' + esc(s.shortName || s.name) + '"></span>' +
        '<div><h4 class="sx-card-name">' + esc(s.name) + '</h4>' +
        '<p class="sx-card-min">' + esc(s.ministry) + '</p></div>' +
        (score != null ? ringHtml(score) : '') +
      '</div>' +
      '<p class="sx-card-benefit num">' + esc(s.benefitHeadline) + '</p>' +
      '<p class="sx-card-elig">' + esc(s.eligibility.summary) + '</p>' +
      badgesNode(s) +
      '<div class="sx-card-actions">' +
        '<button class="sx-btn" type="button" data-guide="' + esc(s.id) + '">View Full Guide</button>' +
        cardDpr(s) + cardOfficial(s) +
      '</div>' +
      '<div class="sx-card-tools">' +
        '<button class="sx-btn sx-btn--ghost" type="button" data-bookmark="' + esc(s.id) + '" aria-pressed="' + (saved.indexOf(s.id) >= 0) + '"><span class="sx-bm-label">' + (saved.indexOf(s.id) >= 0 ? '\u2605 Saved' : '\u2606 Save') + '</span></button>' +
        '<button class="sx-btn sx-btn--ghost" type="button" data-compare="' + esc(s.id) + '" aria-pressed="' + (cmp.indexOf(s.id) >= 0) + '"><span class="sx-bm-label">Compare</span></button>' +
      '</div>' +
    '</article>';
  }
  function gridHtml(list, scoreMap, emptyMsg) {
    if (!list.length) return '<div class="sx-empty"><b>No matches</b>' + esc(emptyMsg || 'Loosen a filter to see more schemes.') + '</div>';
    return '<div class="sx-grid sx-stagger">' + list.map(function (s) {
      return cardHtml(s, scoreMap ? scoreMap[s.id] : null);
    }).join('') + '</div>';
  }
  function hydrateBadges(scope) {
    $all('[data-govbadge]', scope).forEach(function (el) {
      if (window.GovBadge) window.GovBadge.mount(el, {
        domain: el.getAttribute('data-govbadge'),
        name: el.getAttribute('data-name') || ''
      });
    });
  }
  function paginate(total, page, per, onChangeId) {
    var pages = Math.max(1, Math.ceil(total / per));
    if (pages <= 1) return '';
    var out = '<nav class="sx-pager" aria-label="Pagination" data-pager="' + esc(onChangeId) + '">';
    out += '<button type="button" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + ' aria-label="Previous page">\u2190</button>';
    out += '<span class="sx-pager-info">' + page + ' / ' + pages + '</span>';
    out += '<button type="button" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + ' aria-label="Next page">\u2192</button>';
    return out + '</nav>';
  }

  /* ---------- matching engine ---------- */
  function pillMatches(pill, s) {
    var sets = PILL_MAP[pill] || [];
    var ben = s.beneficiaries.map(function (b) { return b.toLowerCase(); });
    for (var i = 0; i < sets.length; i++) {
      for (var j = 0; j < ben.length; j++) {
        if (ben[j].indexOf(sets[i]) >= 0 || sets[i].indexOf(ben[j]) >= 0) return true;
      }
    }
    for (var k = 0; k < UNIVERSAL.length; k++) {
      for (var l = 0; l < ben.length; l++) {
        if (ben[l].indexOf(UNIVERSAL[k]) >= 0) return 'universal';
      }
    }
    return false;
  }
  function scoreScheme(s) {
    /* hard filters */
    if (s.state !== 'All India' && s.state !== W.state) return null;
    if (s.eligibility.minAge > 0 && (W.age < s.eligibility.minAge || W.age > s.eligibility.maxAge)) return null;
    if (s.eligibility.gender !== 'All' && s.eligibility.gender !== W.gender) return null;
    var incMax = INCOME_BRACKETS[W.income].max;
    if (s.eligibility.maxIncome != null && incMax > s.eligibility.maxIncome) return null;
    /* beneficiary score */
    var ratio;
    if (!W.pills.length) ratio = 0.45;
    else {
      var hits = 0;
      for (var i = 0; i < W.pills.length; i++) {
        var m = pillMatches(W.pills[i], s);
        hits += m === true ? 1 : m === 'universal' ? 0.4 : 0;
      }
      if (hits === 0) return null; /* zero relevance: never shown, never counted */
      ratio = hits / W.pills.length;
    }
    var score = Math.round(55 + 45 * Math.min(1, ratio));
    return Math.min(99, score);
  }
  function computeMatch() {
    var list = allSchemes().map(function (s) {
      var score = scoreScheme(s);
      return score == null ? null : { s: s, score: score };
    }).filter(Boolean);
    list.sort(function (a, b) {
      return b.score - a.score || b.s.benefitValueAnnual - a.s.benefitValueAnnual ||
        String(a.s.name).localeCompare(String(b.s.name));
    });
    var cash = 0, access = 0;
    list.forEach(function (m) {
      var s = m.s;
      if (CASH_ANNUAL[s.id]) cash += s.benefitValueAnnual || 0;
      if (s.isLoanOrSubsidy && LOAN_ACCESS[s.id]) access = Math.max(access, LOAN_ACCESS[s.id]);
    });
    return { list: list, cash: cash, access: access };
  }

  /* ---------- drawer ---------- */
  var drawer = null, drawerOpenTrigger = null;
  function ensureDrawer() {
    if (drawer) return drawer;
    var back = document.createElement('div');
    back.className = 'sx-drawer-backdrop';
    var d = document.createElement('aside');
    d.className = 'sx-drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'sx-drawer-title');
    d.innerHTML = '<div class="sx-drawer-head"></div><div class="sx-drawer-body"></div>';
    document.body.appendChild(back); document.body.appendChild(d);
    drawer = { back: back, d: d };
    back.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (!drawer || !drawer.d.classList.contains('is-open')) return;
      if (e.key === 'Escape') { closeDrawer(); return; }
      if (e.key === 'Tab') {
        var f = $all('a[href], button:not([disabled]), input, select', drawer.d).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    return drawer;
  }
  function openDrawer(s) {
    var dr = ensureDrawer();
    drawerOpenTrigger = document.activeElement;
    var g = GovBadgeHtml(s);
    $('.sx-drawer-head', dr.d).innerHTML = g +
      '<div><h3 id="sx-drawer-title" style="margin:0;font:700 20px/1.3 var(--sx-serif)">' + esc(s.name) + '</h3>' +
      '<p style="margin:2px 0 0;font:600 12px/1.3 var(--sx-ui);color:var(--sx-muted)">' + esc(s.ministry) + '</p></div>' +
      '<button class="sx-drawer-close" type="button" aria-label="Close">\u00D7</button>';
    $('.sx-drawer-close', dr.d).addEventListener('click', closeDrawer);
    wireCards(dr.d);
    $('.sx-drawer-body', dr.d).innerHTML =
      '<div>' + badges(s, STACK_TAGS[s.id]) + '</div>' +
      '<p class="sx-card-benefit num">' + esc(s.benefitHeadline) + '</p>' +
      '<div><h4>Who is eligible</h4><p style="margin:0;font-size:14px;color:var(--sx-ink-2)">' + esc(s.eligibility.summary) + '</p>' +
      (s.eligibility.maxIncome != null ? '<p style="margin:6px 0 0;font-size:13px;color:var(--sx-muted)" class="num">Family income limit: ' + fmt(s.eligibility.maxIncome) + '/year</p>' : '') + '</div>' +
      '<div class="sx-drawer-step"><h4>How to apply</h4><ol>' + s.applySteps.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></div>' +
      '<div><h4>Documents to keep ready</h4><ul>' + s.documents.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' +
      (s.helpline ? '<p class="num" style="margin:0;font-size:13px;color:var(--sx-ink-2)">Helpline: <b>' + esc(s.helpline) + '</b></p>' : '') +
      '<div class="sx-card-actions" style="margin-top:4px">' +
        '<a class="sx-btn sx-btn--primary" href="' + esc(s.officialUrl) + '" target="_blank" rel="noopener noreferrer">Open official portal \u2197</a>' +
        cardDpr(s) +
        '<button class="sx-btn sx-btn--ghost" type="button" data-bookmark="' + esc(s.id) + '" aria-pressed="' + (saved.indexOf(s.id) >= 0) + '"><span class="sx-bm-label">' + (saved.indexOf(s.id) >= 0 ? '\u2605 Saved' : '\u2606 Save') + '</span></button>' +
      '</div>' +
      '<p style="margin:0;font:500 11.5px/1.4 var(--sx-ui);color:var(--sx-muted)">Verified official source: ' + esc(s.officialDomain) + '. SaralHelp links out only to official government portals.</p>';
    dr.back.classList.add('is-open'); dr.d.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    $('.sx-drawer-close', dr.d).focus();
  }
  function closeDrawer() {
    if (!drawer) return;
    drawer.back.classList.remove('is-open'); drawer.d.classList.remove('is-open');
    document.body.style.overflow = (cmpModal && cmpModal.m.classList.contains('is-open')) ? 'hidden' : '';
    if (drawerOpenTrigger && drawerOpenTrigger.focus) drawerOpenTrigger.focus();
  }
  function GovBadgeHtml(s) {
    return '<span data-govbadge="' + esc(s.officialDomain) + '" data-name="' + esc(s.shortName || s.name) + '"></span>';
  }
  function hydrateDrawerBadges() {
    if (drawer) hydrateBadges(drawer.d);
  }

  /* ---------- Studio 1: Quick Match ---------- */
  function buildQuickMatch() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var stateOpts = STATES.map(function (st) {
      return '<option value="' + esc(st) + '"' + (st === W.state ? ' selected' : '') + '>' + esc(st) + '</option>';
    }).join('');
    var genders = ['All', 'Male', 'Female', 'Other'].map(function (g) {
      return '<button type="button" class="sx-filter" data-gender="' + g + '" aria-pressed="' + (W.gender === g) + '">' + (g === 'All' ? 'Everyone' : g) + '</button>';
    }).join('');
    var incomes = INCOME_BRACKETS.map(function (b, i) {
      return '<button type="button" class="sx-filter num" data-income="' + i + '" aria-pressed="' + (W.income === i) + '">' + esc(b.label) + '</button>';
    }).join('');
    var pills = Object.keys(PILL_MAP).map(function (p) {
      return '<button type="button" class="sx-filter" data-pill="' + esc(p) + '" aria-pressed="' + (W.pills.indexOf(p) >= 0) + '">' + esc(p) + '</button>';
    }).join('');

    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Scheme Finder</p>' +
        '<h3>Quick Match \u2014 schemes you can actually claim</h3>' +
        '<p>Answer 5 fields. Results show verified ' + USD + ' values and official .gov.in links only \u2014 no sign-up, no data stored.</p></header>' +
      '<div class="sx-wizard" role="search" aria-label="Eligibility wizard">' +
        '<div class="sx-field"><label for="sx-wiz-state">Your state</label><select id="sx-wiz-state" class="sx-select">' + stateOpts + '</select></div>' +
        '<div class="sx-field"><label for="sx-wiz-age">Your age</label><input id="sx-wiz-age" class="sx-range" type="range" min="18" max="100" step="1" value="' + W.age + '"><span class="sx-range-val num" id="sx-wiz-age-val">' + W.age + ' years</span></div>' +
        '<div class="sx-field"><span class="sx-field-label" id="sx-lbl-gender">Gender</span><div class="sx-pills" role="group" aria-labelledby="sx-lbl-gender">' + genders + '</div></div>' +
        '<div class="sx-field"><span class="sx-field-label" id="sx-lbl-income">Annual family income</span><div class="sx-pills sx-pills--scroll" role="group" aria-labelledby="sx-lbl-income">' + incomes + '</div></div>' +
        '<div class="sx-field" style="grid-column:1/-1"><span class="sx-field-label" id="sx-lbl-pills">You are (select all that apply)</span><div class="sx-pills" role="group" aria-labelledby="sx-lbl-pills">' + pills + '</div></div>' +
        '<div class="sx-wizard-actions"><button type="button" class="sx-btn sx-btn--primary" id="sx-wiz-reset">Reset filters</button>' +
        '<span class="sx-wizard-hint">Defaults: Odisha \u00B7 age 30. Stackable combinations (e.g. PM-KISAN + CM-KISAN) are tagged in results.</span></div>' +
      '</div>' +
      '<section id="sx-results" aria-live="polite" aria-label="Matched schemes"></section>';

    /* events */
    $('#sx-wiz-state', el).addEventListener('change', function () { W.state = this.value; renderResults(el); });
    $('#sx-wiz-age', el).addEventListener('input', function () {
      W.age = +this.value; $('#sx-wiz-age-val', el).textContent = W.age + ' years'; renderResults(el);
    });
    $all('[data-gender]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        W.gender = b.getAttribute('data-gender');
        $all('[data-gender]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        renderResults(el);
      });
    });
    $all('[data-income]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        W.income = +b.getAttribute('data-income');
        $all('[data-income]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        renderResults(el);
      });
    });
    $all('[data-pill]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-pill');
        var i = W.pills.indexOf(p);
        if (i >= 0) W.pills.splice(i, 1); else W.pills.push(p);
        b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false');
        renderResults(el);
      });
    });
    $('#sx-wiz-reset', el).addEventListener('click', function () {
      W.state = 'Odisha'; W.age = 30; W.gender = 'All'; W.income = 1; W.pills = [];
      el.replaceWith(buildQuickMatch());
    });

    renderResults(el);
    return el;
  }

  function prismHtml(m) {
    return '<dl class="sx-prism">' +
      '<div><dt class="sx-prism-label">Schemes matched</dt><dd class="sx-prism-value"><span class="sx-count num" id="sx-count-n">' + m.list.length + '</span></dd></div>' +
      '<div><dt class="sx-prism-label">Estimated annual cash benefit</dt><dd class="sx-prism-value num" id="sx-count-cash">' + rupee(m.cash) + '</dd></div>' +
      '<div><dt class="sx-prism-label">Max loan/subsidy access</dt><dd class="sx-prism-value num" id="sx-count-loan">' + rupee(m.access) + '</dd></div>' +
    '</dl>';
  }
  /* Benefit-mix donut (master spec): how the matched schemes pay — honest 3 buckets, no invented categories. */
  function donutHtml(m) {
    var cash = 0, loan = 0, other = 0;
    m.list.forEach(function (x) {
      if (CASH_ANNUAL[x.s.id]) cash++;
      else if (x.s.isLoanOrSubsidy) loan++;
      else other++;
    });
    var total = m.list.length || 1;
    var segs = [
      { n: cash, c: 'var(--sx-emerald)', label: 'Annual cash (DBT)' },
      { n: loan, c: 'var(--sx-indigo)', label: 'Loan / subsidy' },
      { n: other, c: 'var(--sx-amber)', label: 'Covers, one-time & services' }
    ];
    var r = 34, c = 2 * Math.PI * r, off = 0;
    var rings = segs.filter(function (s) { return s.n > 0; }).map(function (s) {
      var len = c * s.n / total;
      var el = '<circle cx="45" cy="45" r="' + r + '" fill="none" stroke="' + s.c + '" stroke-width="13" stroke-dasharray="' + len.toFixed(1) + ' ' + (c - len).toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 45 45)"></circle>';
      off += len;
      return el;
    }).join('');
    return '<div class="sx-donut"><svg width="90" height="90" viewBox="0 0 90 90" role="img" aria-label="Benefit type mix of your matches">' +
      '<circle cx="45" cy="45" r="' + r + '" fill="none" stroke="var(--sx-line)" stroke-width="13"></circle>' + rings +
      '</svg><dl class="sx-donut-legend">' + segs.map(function (s) {
        return '<div><dt><i style="background:' + s.c + '"></i>' + s.label + '</dt><dd class="num">' + s.n + '</dd></div>';
      }).join('') + '</dl></div>';
  }
  function renderResults(el) {
    var box = $('#sx-results', el);
    if (!box) return;
    var m = computeMatch();
    var scoreMap = null;
    if (W.pills.length) { /* rings only mean something once categories are picked */
      scoreMap = {};
      m.list.forEach(function (x) { scoreMap[x.s.id] = x.score; });
    }
    var list = m.list.map(function (x) { return x.s; });
    box.innerHTML = prismHtml(m) + donutHtml(m) +
      '<div class="sx-head" style="margin-top:6px"><h3 style="font-size:19px">Your matches</h3><p>Tap a card for the full guide \u2014 eligibility, documents, step-by-step apply flow, verified portal.</p></div>' +
      gridHtml(list.slice(0, 10), scoreMap, 'Nothing matches these filters \u2014 try raising the income bracket or clearing a category.') +
      paginate(list.length, 1, 10, 'finder');
    hydrateBadges(box);
    animateRings(box);
    /* spring count-up on the two money cells */
    var cEl = $('#sx-count-cash', box), lEl = $('#sx-count-loan', box);
    if (cEl) countUp(cEl, m.cash);
    if (lEl) countUp(lEl, m.access);
    wireCards(box);
    box.__pagerGo = function (page) {
      var startN = (page - 1) * 10;
      var slice = list.slice(startN, startN + 10);
      var grid = $('.sx-grid', box);
      if (grid) {
        grid.innerHTML = slice.map(function (s) { return cardHtml(s, scoreMap[s.id]); }).join('');
        hydrateBadges(grid); wireCards(grid); animateRings(grid);
        grid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      var pager = $('[data-pager="finder"]', box);
      if (pager) {
        var pages = Math.max(1, Math.ceil(list.length / 10));
        pager.innerHTML = '<button type="button" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + ' aria-label="Previous page">\u2190</button>' +
          '<span class="sx-pager-info">' + page + ' / ' + pages + '</span>' +
          '<button type="button" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + ' aria-label="Next page">\u2192</button>';
        wirePager(box);
      }
    };
    wirePager(box);
  }
  function wirePager(scope) {
    if (!scope.__pagerGo) return;
    $all('.sx-pager button', scope).forEach(function (b) {
      if (b.__wired) return; b.__wired = true;
      b.addEventListener('click', function () {
        scope.__pagerGo(+b.getAttribute('data-page'));
      });
    });
  }

  /* ---------- card + drawer wiring ---------- */
  function wireCards(scope) {
    $all('[data-guide]', scope).forEach(function (b) {
      if (b.__wired) return; b.__wired = true;
      b.addEventListener('click', function () {
        var s = byId(b.getAttribute('data-guide'));
        if (s) { openDrawer(s); hydrateDrawerBadges(); }
      });
    });
    $all('[data-bookmark]', scope).forEach(function (b) {
      if (b.__wired) return; b.__wired = true;
      b.addEventListener('click', function () { toggleSave(b.getAttribute('data-bookmark')); });
    });
    $all('[data-compare]', scope).forEach(function (b) {
      if (b.__wired) return; b.__wired = true;
      b.addEventListener('click', function () { toggleCompare(b.getAttribute('data-compare')); });
    });
  }
  function byId(id) {
    var all = allSchemes();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }

  /* ---------- Studio 1: By Ministry ---------- */
  function ministryDomain(schemes) {
    var counts = {};
    schemes.forEach(function (s) { counts[s.officialDomain] = (counts[s.officialDomain] || 0) + 1; });
    var best = null, n = 0;
    Object.keys(counts).forEach(function (d) { if (counts[d] > n) { n = counts[d]; best = d; } });
    return best;
  }
  function buildByMinistry() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var central = DATA.central.schemes;
    var groups = {};
    central.forEach(function (s) { (groups[s.ministry] = groups[s.ministry] || []).push(s); });
    var keys = Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length; });
    var accents = { 'Housing & Energy': 'var(--sx-amber)', 'Health & Insurance': 'var(--sx-teal)', 'Business & Skills': 'var(--sx-indigo)', 'Agriculture & Rural': 'var(--sx-emerald)', 'Women, Youth & Social': 'var(--sx-rose)' };

    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Scheme Finder</p>' +
        '<h3>By Ministry</h3><p>' + keys.length + ' Union ministries run ' + central.length + ' flagship schemes. Pick a ministry to see its schemes with verified figures.</p></header>' +
      '<div class="sx-carousel" aria-label="Ministries carousel">' +
        '<button class="sx-carousel-nav sx-carousel-nav--prev" type="button" aria-label="Scroll ministries left" disabled>\u2190</button>' +
        '<button class="sx-carousel-nav sx-carousel-nav--next" type="button" aria-label="Scroll ministries right">\u2192</button>' +
        '<div class="sx-carousel-track">' +
        keys.map(function (m) {
          var g = groups[m];
          return '<button type="button" class="sx-card" data-ministry="' + esc(m) + '" style="min-height:0">' +
            '<div class="sx-card-top"><span style="--sx-squircle:' + (accents[g[0].category] || 'var(--sx-indigo)') + '" data-govbadge="' + esc(ministryDomain(g)) + '" data-name="' + esc(m) + '"></span>' +
            '<div><h4 class="sx-card-name" style="font-size:14.5px">' + esc(m) + '</h4>' +
            '<p class="sx-card-min num">' + g.length + ' scheme' + (g.length > 1 ? 's' : '') + '</p></div></div></button>';
        }).join('') +
        '</div></div>' +
      '<section id="sx-min-grid" aria-live="polite"></section>';

    hydrateBadges(el);
    wireCarousel(el);

    var grid = $('#sx-min-grid', el);
    function show(m, page) {
      page = page || 1;
      var list = groups[m] || [];
      var slice = list.slice((page - 1) * 10, page * 10);
      grid.innerHTML = '<div class="sx-head" style="margin:8px 0 12px"><h3 style="font-size:19px">' + esc(m) + '</h3></div>' +
        gridHtml(slice, null, 'No schemes under this ministry yet.') +
        paginate(list.length, page, 10, 'ministry');
      hydrateBadges(grid); wireCards(grid); animateRings(grid);
      grid.__go = function (p) { show(m, p); };
      $all('.sx-pager button', grid).forEach(function (b) {
        b.addEventListener('click', function () { grid.__go(+b.getAttribute('data-page')); });
      });
    }
    $all('[data-ministry]', el).forEach(function (b) {
      b.addEventListener('click', function () { show(b.getAttribute('data-ministry'), 1); });
    });
    show(keys[0], 1);
    return el;
  }

  function wireCarousel(scope) {
    var track = $('.sx-carousel-track', scope);
    if (!track) return;
    var prev = $('.sx-carousel-nav--prev', scope), next = $('.sx-carousel-nav--next', scope);
    function update() {
      prev.disabled = track.scrollLeft < 10;
      next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 10;
    }
    prev.addEventListener('click', function () { track.scrollBy({ left: -track.clientWidth * 0.8, behavior: 'smooth' }); });
    next.addEventListener('click', function () { track.scrollBy({ left: track.clientWidth * 0.8, behavior: 'smooth' }); });
    track.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- Studio 1: Subsidy & Loans ---------- */
  function buildSubsidyLoans() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var credit = allSchemes().filter(function (s) { return s.isLoanOrSubsidy; });

    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Scheme Finder</p>' +
        '<h3>Subsidy &amp; Loans</h3><p>Credit-linked schemes with exact government subsidy maths \u2014 then generate a bank-ready project report before you apply.</p></header>' +
      '<div class="sx-card" style="margin-bottom:16px">' +
        '<h4 class="sx-card-name">Quick Subsidy Estimator \u2014 PMEGP</h4>' +
        '<p class="sx-card-elig">Published PMEGP rules: margin-money subsidy 15% (urban general) / 25% (rural general) / 25% (urban special) / 35% (rural special); own contribution 10% (general) or 5% (special). Project cost up to ' + USD + '50 lakh (manufacturing).</p>' +
        '<div class="sx-wizard" style="margin-top:12px;padding:14px">' +
          '<div class="sx-field"><label for="sx-est-cost">Project cost (' + USD + ' lakh)</label><input id="sx-est-cost" class="sx-range" type="range" min="1" max="50" step="1" value="10"><span class="sx-range-val num" id="sx-est-cost-val">' + USD + '10,00,000</span></div>' +
          '<div class="sx-field"><span class="sx-field-label">Area</span><div class="sx-pills" id="sx-est-area">' +
            '<button type="button" class="sx-filter" data-area="rural" aria-pressed="true">Rural</button>' +
            '<button type="button" class="sx-filter" data-area="urban" aria-pressed="false">Urban</button></div></div>' +
          '<div class="sx-field"><span class="sx-field-label">Category</span><div class="sx-pills" id="sx-est-cat">' +
            '<button type="button" class="sx-filter" data-cat="general" aria-pressed="true">General</button>' +
            '<button type="button" class="sx-filter" data-cat="special" aria-pressed="false">Special (Women / SC / ST / OBC / NE)</button></div></div>' +
          '<div class="sx-field" style="grid-column:1/-1" id="sx-est-out" aria-live="polite"></div>' +
        '</div>' +
      '</div>' +
      '<div class="sx-head" style="margin:8px 0 12px"><h3 style="font-size:19px">All credit-linked schemes</h3></div>' +
      gridHtml(credit.slice(0, 10), null, 'No credit schemes found.') +
      paginate(credit.length, 1, 10, 'credit');

    var cost = 10, area = 'rural', cat = 'general';
    var out = $('#sx-est-out', el);
    function calc() {
      var costRs = cost * 100000;
      var marginPct = area === 'rural' ? (cat === 'special' ? 35 : 25) : (cat === 'special' ? 25 : 15);
      var ownPct = cat === 'special' ? 5 : 10;
      var margin = Math.round(costRs * marginPct / 100);
      var own = Math.round(costRs * ownPct / 100);
      var loan = costRs - margin - own;
      var max = costRs || 1;
      out.innerHTML =
        '<div class="sx-stack">' +
          '<div class="sx-stack-row"><span class="sx-stack-name">Govt subsidy (margin money)</span><span class="sx-stack-bar"><i id="sx-bar-s" style="background:var(--sx-emerald)"></i></span><span class="sx-stack-amt num" id="sx-amt-s">' + fmt(margin) + ' (' + marginPct + '%)</span></div>' +
          '<div class="sx-stack-row"><span class="sx-stack-name">Bank loan</span><span class="sx-stack-bar"><i id="sx-bar-l" style="background:var(--sx-indigo)"></i></span><span class="sx-stack-amt num" id="sx-amt-l">' + fmt(loan) + '</span></div>' +
          '<div class="sx-stack-row"><span class="sx-stack-name">Your own contribution</span><span class="sx-stack-bar"><i id="sx-bar-o" style="background:var(--sx-amber)"></i></span><span class="sx-stack-amt num" id="sx-amt-o">' + fmt(own) + ' (' + ownPct + '%)</span></div>' +
        '</div>' +
        '<div class="sx-stack-total"><span>Total project</span><b id="sx-amt-t">' + fmt(costRs) + '</b></div>' +
        '<p style="margin:8px 0 0;font-size:12.5px;color:var(--sx-muted)">Indicative, per published PMEGP norms. Final figures are set by the bank and KVIC/DIC appraisal.</p>' +
        '<div class="sx-card-actions" style="margin-top:10px"><a class="sx-btn sx-btn--dpr" href="' + DPR_BASE + 'pmegp-dpr">Generate PMEGP Project Report \u2192</a></div>';
      var bars = { s: margin, l: loan, o: own };
      ['s', 'l', 'o'].forEach(function (k) {
        var bar = $('#sx-bar-' + k, out);
        if (bar) { requestAnimationFrame(function () { bar.style.width = Math.round(bars[k] / max * 100) + '%'; }); }
      });
    }
    $('#sx-est-cost', el).addEventListener('input', function () {
      cost = +this.value;
      $('#sx-est-cost-val', el).textContent = fmt(cost * 100000);
      calc();
    });
    $all('#sx-est-area .sx-filter', el).forEach(function (b) {
      b.addEventListener('click', function () {
        area = b.getAttribute('data-area');
        $all('#sx-est-area .sx-filter', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        calc();
      });
    });
    $all('#sx-est-cat .sx-filter', el).forEach(function (b) {
      b.addEventListener('click', function () {
        cat = b.getAttribute('data-cat');
        $all('#sx-est-cat .sx-filter', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        calc();
      });
    });
    calc();

    hydrateBadges(el); wireCards(el); animateRings(el);
    var gridEl = $('.sx-grid', el);
    gridEl.__go = function (page) {
      var slice = credit.slice((page - 1) * 10, page * 10);
      gridEl.innerHTML = slice.map(function (s) { return cardHtml(s, null); }).join('');
      hydrateBadges(gridEl); wireCards(gridEl);
    };
    $all('.sx-pager button', el).forEach(function (b) {
      b.addEventListener('click', function () { gridEl.__go(+b.getAttribute('data-page')); });
    });
    return el;
  }

  /* ---------- Studio 1: New Launches ---------- */
  function buildNewLaunches() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var fresh = allSchemes().filter(function (s) { return s.isNew2025_2026; });
    var central = fresh.filter(function (s) { return s.level === 'Central'; });
    var state = fresh.filter(function (s) { return s.level !== 'Central'; });

    /* flagship fan: the five biggest 2025–26 launches by headline value (annual figure or published loan cap) */
    var fanList = fresh.slice().sort(function (a, b) {
      return (b.benefitValueAnnual || LOAN_ACCESS[b.id] || 0) - (a.benefitValueAnnual || LOAN_ACCESS[a.id] || 0);
    }).slice(0, 5);

    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Scheme Finder</p>' +
        '<h3>New Launches \u2014 2025\u201326</h3><p>Budget-year launches and upgraded schemes, Central and State. Figures verified against official portals.</p></header>' +
      fanHtml(fanList) +
      '<div class="sx-head" style="margin:10px 0 8px"><h3 style="font-size:19px">Launch timeline</h3></div>' +
      '<ul class="sx-timeline">' + fresh.map(function (s) {
        var label = s.level === 'Central' ? 'CENTRAL' : s.state.toUpperCase();
        return '<li><span class="sx-tl-date num">' + esc(label) + '</span> <b>' + esc(s.shortName) + '</b> \u2014 <span class="num" style="font-weight:600">' + esc(s.benefitHeadline) + '</span>' +
          '<div style="margin-top:6px"><button class="sx-btn" type="button" data-guide="' + esc(s.id) + '">View Full Guide</button></div></li>';
      }).join('') + '</ul>';

    hydrateBadges(el); wireCards(el); wireFan(el); animateRings(el);
    return el;
  }

  /* ---------- Phase 3: Central + State collection views ----------
     The menu's four Central sub-pills each own a themed collection; the dataset's
     'Women, Youth & Social' schemes are folded into the closest theme by id so all
     36 Central schemes stay reachable without touching the approved sub-pill bar. */
  var CENTRAL_VIEWS = {
    'housing-energy': {
      title: 'Housing & Energy',
      desc: 'Urban and rural housing assistance, rooftop-solar subsidy and solar pumps, tap-water connections \u2014 with exact subsidy maths and apply steps.',
      cats: ['Housing & Energy'], extra: []
    },
    'health-insurance': {
      title: 'Health, Insurance & Family Welfare',
      desc: 'Cashless treatment covers for every family and for 70+ seniors, life/accident insurance at \u20B91\u20132/day, maternity support and women-safety services.',
      cats: ['Health & Insurance'], extra: ['pmmvy', 'mission-shakti']
    },
    'business-skills': {
      title: 'Business, Skills, Education & Savings',
      desc: 'Collateral-free business and education loans, skilling missions, scholarships and tax-free savings \u2014 every Central route to earn, learn and save.',
      cats: ['Business & Skills'], extra: ['pm-yasasvi', 'pm-vidyalaxmi', 'ssy']
    },
    'agriculture-rural': {
      title: 'Agriculture & Rural Livelihood',
      desc: 'Annual income support, crop insurance, rural roads and houses, tap water, self-help-group livelihoods and tribal village development.',
      cats: ['Agriculture & Rural'], extra: ['lakhpati-didi', 'pm-ajay', 'pm-vanbandhu']
    }
  };
  var STATE_VIEWS = {
    'odisha': {
      title: 'Odisha \u2014 State Schemes',
      desc: 'SUBHADRA, CM-KISAN, Samrudha Krushak, GJAY, Kanya Bibaha and Krushi Vidya Nidhi \u2014 Odisha\u2019s flagship schemes with 2026 figures from state portals.',
      region: 'Odisha'
    },
    'north-central': {
      title: 'North & Central India \u2014 State Schemes',
      desc: 'MP Ladli Behna, UP Mahila Samman, Maiya Samman (Jharkhand), Lado Protsahan (Rajasthan), Delhi Mahila Samman and more.',
      region: 'North & Central'
    },
    'west-south': {
      title: 'West & South India \u2014 State Schemes',
      desc: 'Majhi Ladki Bahin (Maharashtra), Namo Laxmi (Gujarat), Gruha Lakshmi (AP), Mahalakshmi (Telangana), Kalaignar Urimai (Tamil Nadu) and more.',
      region: 'West & South'
    },
    'east-northeast': {
      title: 'East & North-East \u2014 State Schemes',
      desc: 'Lakshmir Bhandar and Kanyashree (West Bengal), Orunodoi (Assam), Yuva Udyami (Bihar), Rythu Bharosa and FPO support.',
      region: 'East & North-East'
    }
  };

  function buildCollectionView(kind, key) {
    var cfg = kind === 'central' ? CENTRAL_VIEWS[key] : STATE_VIEWS[key];
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var list = kind === 'central'
      ? allSchemes().filter(function (s) {
          return s.level === 'Central' && (cfg.cats.indexOf(s.category) >= 0 || cfg.extra.indexOf(s.id) >= 0);
        })
      : DATA.state.schemes.filter(function (s) { return s.region === cfg.region; });
    var stats = '';
    if (kind === 'state') {
      var topCash = 0, maxLoan = 0;
      list.forEach(function (s) {
        if (CASH_ANNUAL[s.id] && (s.benefitValueAnnual || 0) > topCash) topCash = s.benefitValueAnnual;
        if (LOAN_ACCESS[s.id] > maxLoan) maxLoan = LOAN_ACCESS[s.id];
      });
      stats = '<dl class="sx-prism">' +
        '<div><dt class="sx-prism-label">Schemes listed</dt><dd class="sx-prism-value num">' + list.length + '</dd></div>' +
        '<div><dt class="sx-prism-label">Top annual cash benefit</dt><dd class="sx-prism-value num">' + rupee(topCash) + '</dd></div>' +
        '<div><dt class="sx-prism-label">Max loan / subsidy access</dt><dd class="sx-prism-value num">' + rupee(maxLoan) + '</dd></div>' +
      '</dl>';
    } else {
      stats = '<dl class="sx-prism"><div><dt class="sx-prism-label">Schemes listed</dt><dd class="sx-prism-value num">' + list.length + '</dd></div>' +
        '<div><dt class="sx-prism-label">Level</dt><dd class="sx-prism-value" style="font-size:16px">Government of India</dd></div>' +
        '<div><dt class="sx-prism-label">Sources</dt><dd class="sx-prism-value" style="font-size:16px">Official .gov.in portals</dd></div></dl>';
    }
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">' + (kind === 'central' ? 'Central Schemes' : 'State Schemes') + '</p>' +
        '<h3>' + esc(cfg.title) + '</h3><p>' + esc(cfg.desc) + '</p></header>' +
      stats +
      gridHtml(list, null, 'No schemes listed yet.') +
      '<p style="margin:14px 0 0;font-size:12.5px;color:var(--sx-muted)">Tap <b>View Full Guide</b> on any card for eligibility, documents and the step-by-step apply flow. Figures per the owner-verified 2026 dataset; schemes whose one-off grants or covers don\u2019t annualise are excluded from cash totals.</p>';
    hydrateBadges(el); wireCards(el); animateRings(el);
    return el;
  }

  /* ---------- Phase 4a: By Beneficiary ---------- */
  var BEN_VIEWS = {
    'women-child': {
      title: 'Women & Child',
      desc: 'Monthly and annual cash support, girl-child savings, maternity grants, safety services and converged health covers \u2014 Central and State in one list.',
      match: ['women', 'girl child', 'pregnant women', 'mothers', 'shg members', 'widows', 'women & child']
    },
    'students-youth': {
      title: 'Students & Youth',
      desc: 'Scholarships, collateral-free education loans, skilling and apprenticeships, first-business credit for young entrepreneurs.',
      match: ['students & youth', 'obc/ebc/dnt students', 'iti trainees', 'job seekers', 'rural youth']
    },
    'farmers-workers': {
      title: 'Farmers & Workers',
      desc: 'Income support and crop insurance, solar pumps, credit cards, pensions, street-vendor loans and artisan credit.',
      match: ['farmers', 'dairy/fisheries farmers', 'fishers', 'landless agricultural labourers', 'producer groups', 'street vendors', 'artisans', 'craftsmen', 'farmers & workers', 'workers']
    },
    'seniors-scst-obc': {
      title: 'Senior Citizens & SC/ST/OBC',
      desc: 'Pensions, 70+ health cover, scholarships and village-development grants for SC, ST and OBC families.',
      match: ['senior citizens', 'sc/st/obc', 'tribal communities', 'sc communities', 'secc families', 'poor & vulnerable families', 'bpl/rural households']
    }
  };

  function benMatches(cfg, s) {
    var ben = s.beneficiaries.map(function (b) { return b.toLowerCase(); });
    for (var i = 0; i < cfg.match.length; i++) {
      for (var j = 0; j < ben.length; j++) {
        if (ben[j].indexOf(cfg.match[i]) >= 0 || cfg.match[i].indexOf(ben[j]) >= 0) return true;
      }
    }
    return false;
  }

  function statStrip(list) {
    var topCash = 0, maxLoan = 0;
    list.forEach(function (s) {
      if (CASH_ANNUAL[s.id] && (s.benefitValueAnnual || 0) > topCash) topCash = s.benefitValueAnnual;
      if (LOAN_ACCESS[s.id] > maxLoan) maxLoan = LOAN_ACCESS[s.id];
    });
    return '<dl class="sx-prism">' +
      '<div><dt class="sx-prism-label">Schemes listed</dt><dd class="sx-prism-value num">' + list.length + '</dd></div>' +
      '<div><dt class="sx-prism-label">Top annual cash benefit</dt><dd class="sx-prism-value num">' + rupee(topCash) + '</dd></div>' +
      '<div><dt class="sx-prism-label">Max loan / subsidy access</dt><dd class="sx-prism-value num">' + rupee(maxLoan) + '</dd></div>' +
    '</dl>';
  }

  function buildBeneficiaryView(key) {
    var cfg = BEN_VIEWS[key];
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var list = allSchemes().filter(function (s) { return benMatches(cfg, s); });
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">By Beneficiary</p>' +
        '<h3>' + esc(cfg.title) + '</h3><p>' + esc(cfg.desc) + '</p></header>' +
      statStrip(list) +
      gridHtml(list, null, 'No schemes match this group yet.') +
      '<p style="margin:14px 0 0;font-size:12.5px;color:var(--sx-muted)">Schemes that serve everyone (like PM-JAY or Jal Jeevan Mission) appear under their primary group. A scheme can appear in more than one list when it serves both.</p>';
    hydrateBadges(el); wireCards(el); animateRings(el);
    return el;
  }

  /* ---------- Phase 4b: Apply & Track ---------- */
  var CHECKLIST = [
    { t: 'Aadhaar card \u2014 with your bank account Aadhaar-seeded', why: 'DBT credits only reach Aadhaar-seeded accounts; seed it at the bank or on the NPCI portal.' },
    { t: 'One active bank account in your name', why: 'Multiple accounts can break DBT routing \u2014 keep the one you use.' },
    { t: 'Aadhaar-linked mobile number', why: 'Every portal OTPs to this number; link it at the bank or CSC if it isn\u2019t.' },
    { t: 'Ration card / SECC or income-proof record', why: 'Eligibility lists (SECC/BPL) and state databases match on these.' },
    { t: 'Income, caste or domicile certificate in your state\u2019s format', why: 'Needed by most state schemes; get it from e-district or CSC.' },
    { t: 'Bank passbook / cancelled cheque + recent photograph', why: 'Standard attachments for application forms.' }
  ];

  function buildChecklist() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var stored = loadChecks();
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Apply &amp; Track</p>' +
        '<h3>Document Checklist \u2014 one wallet for every scheme</h3>' +
        '<p>Six items unlock nearly every Central and State scheme. Tick what you already have \u2014 progress is saved on this device only, nothing is sent anywhere.</p></header>' +
      '<div class="sx-card">' +
        '<div class="sx-progress"><i id="sx-check-bar"></i></div>' +
        '<p class="sx-progress-label" id="sx-check-label"></p>' +
        '<div class="sx-check" id="sx-check-list" role="group" aria-label="Document checklist">' +
        CHECKLIST.map(function (c, i) {
          return '<label><input type="checkbox" data-check="' + i + '"' + (stored[i] ? ' checked' : '') + '><span><b>' + esc(c.t) + '</b><br><span style="font-size:12.5px;color:var(--sx-muted)">' + esc(c.why) + '</span></span></label>';
        }).join('') +
        '</div>' +
        '<div class="sx-card-actions" style="margin-top:14px"><button class="sx-btn sx-btn--primary" type="button" id="sx-check-pdf">Download PDF \u2193</button>' +
        '<span class="sx-wizard-hint">Printable checklist + your \u2606 saved schemes, generated on your device.</span></div>' +
      '</div>' +
      '<p style="margin:12px 0 0;font-size:12.5px;color:var(--sx-muted)">Each scheme\u2019s <b>View Full Guide</b> drawer lists its exact additional documents. Missing something? CSC centres make Aadhaar corrections, certificates and bank linking in one visit.</p>';
    function refresh() {
      var boxes = $all('[data-check]', el);
      var done = boxes.filter(function (b) { return b.checked; }).length;
      var bar = $('#sx-check-bar', el);
      bar.style.width = Math.round(done / boxes.length * 100) + '%';
      $('#sx-check-label', el).textContent = done + ' of ' + boxes.length + ' ready' + (done === boxes.length ? ' \u2014 you can apply to every scheme on this portal' : '');
      var arr = [];
      boxes.forEach(function (b) { arr.push(b.checked ? 1 : 0); });
      try { localStorage.setItem(CHECK_KEY, JSON.stringify(arr)); } catch (e) {}
    }
    $all('[data-check]', el).forEach(function (b) { b.addEventListener('change', refresh); });
    $('#sx-check-pdf', el).addEventListener('click', exportChecklistPdf);
    refresh();
    return el;
  }

  function buildDbt() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var steps = [
      { n: '1', name: 'Aadhaar-seeded account', desc: 'Seed your Aadhaar at the bank; it\u2019s the DBT address.' },
      { n: '2', name: 'Scheme approval', desc: 'Your application is verified against the scheme\u2019s database.' },
      { n: '3', name: 'DBT transfer', desc: 'Money moves from the ministry/state straight to that account.' },
      { n: '4', name: 'Track & confirm', desc: 'Check the credit on PFMS or in your bank SMS.' }
    ];
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Apply &amp; Track</p>' +
        '<h3>How the money reaches you \u2014 the DBT chain</h3>' +
        '<p>Nearly every scheme on this portal pays through Direct Benefit Transfer. Tap each step to mark where you are.</p></header>' +
      '<div class="sx-card">' +
        '<div class="sx-dbt" id="sx-dbt-flow">' +
        steps.map(function (st) {
          return '<button type="button" class="sx-dbt-step" data-step="' + st.n + '" style="appearance:none;border:0;background:transparent;cursor:pointer;font:inherit">' +
            '<span class="sx-dbt-dot">' + st.n + '</span>' +
            '<span class="sx-dbt-name">' + esc(st.name) + '</span>' +
            '<span class="sx-dbt-desc">' + esc(st.desc) + '</span></button>';
        }).join('') +
        '</div>' +
        '<p id="sx-dbt-note" style="margin:10px 0 0;font-size:13px;color:var(--sx-ink-2)"></p>' +
      '</div>' +
      '<div class="sx-grid" style="margin-top:14px">' +
        '<a class="sx-portal" href="https://pfms.nic.in" target="_blank" rel="noopener noreferrer"><span data-govbadge="pfms.nic.in" data-name="PFMS"></span><span><span class="sx-portal-name">PFMS \u2014 track your payment</span><span class="sx-portal-desc" style="display:block">Public Financial Management System: search your name/bank for every DBT credit.</span></span><span class="sx-portal-launch">Track \u2192</span></a>' +
        '<a class="sx-portal" href="https://umang.gov.in" target="_blank" rel="noopener noreferrer"><span data-govbadge="umang.gov.in" data-name="UMANG"></span><span><span class="sx-portal-name">UMANG app</span><span class="sx-portal-desc" style="display:block">Track EPFO, pension and scheme applications from one government app.</span></span><span class="sx-portal-launch">Open \u2192</span></a>' +
      '</div>' +
      '<div class="sx-card" style="margin-top:14px;border-left:3px solid var(--sx-amber)">' +
        '<p style="margin:0;font-size:13.5px"><b>Warning:</b> no government scheme charges an agent fee for DBT, and no official asks for your OTP or PIN. Anyone promising \u201Cguaranteed approval for a fee\u201D is a fraud \u2014 report on the scheme\u2019s official helpline.</p>' +
      '</div>';
    var notes = {
      1: 'Good start \u2014 every DBT scheme needs this. If your account isn\u2019t seeded, your money bounces.',
      2: 'Once approved, the department pushes the payment instruction to the bank.',
      3: 'DBT usually lands in 1\u201315 days of approval, per the scheme\u2019s instalment calendar.',
      4: 'Confirm the credit amount matches the scheme\u2019s published figure \u2014 if not, raise it on the scheme helpline.'
    };
    $all('[data-step]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        b.classList.toggle('is-done');
        var done = $all('[data-step].is-done', el).length;
        $('#sx-dbt-note', el).textContent = done ? notes[$all('[data-step]', el).filter(function (x) { return x.classList.contains('is-done'); }).length] : '';
      });
    });
    hydrateBadges(el);
    return el;
  }

  function buildPortals() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var rows = DATA.portals.portals.map(function (p) {
      return '<a class="sx-portal" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<span data-govbadge="' + esc(p.domain) + '" data-name="' + esc(p.name.split(' \u2014 ')[0]) + '"></span>' +
        '<span><span class="sx-portal-name">' + esc(p.name) + '</span>' +
        '<span class="sx-portal-desc" style="display:block">' + esc(p.description) + '</span></span>' +
        '<span class="sx-verified">Official</span><span class="sx-portal-launch">Open \u2192</span></a>';
    }).join('');
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Apply &amp; Track</p>' +
        '<h3>Official Portals \u2014 go to the source</h3>' +
        '<p>Every portal below is a genuine government service, verified on .gov.in domains. SaralHelp never stands between you and the official site.</p></header>' +
      '<div class="sx-grid" style="grid-template-columns:1fr">' + rows + '</div>';
    hydrateBadges(el);
    return el;
  }

  /* One-stop wave: task-first rows straight into official forms / checkers.
     Row shape reuses .sx-portal (ledger row) + .sx-tag chips for "what you need". */
  function applyRow(entry, launchLabel) {
    var chips = (entry.chips || []).map(function (c) { return '<span class="sx-tag">' + esc(c) + '</span>'; }).join('');
    var helpline = entry.helpline ? '<span class="sx-tag sx-tag--stack">Helpline ' + esc(entry.helpline) + '</span>' : '';
    return '<a class="sx-portal" href="' + esc(entry.url) + '" target="_blank" rel="noopener noreferrer">' +
      '<span data-govbadge="' + esc(entry.domain) + '" data-name="' + esc(entry.name.split(' \u2014 ')[0]) + '"></span>' +
      '<span><span class="sx-portal-name">' + esc(entry.name) + '</span>' +
      '<span class="sx-portal-desc" style="display:block">' + esc(entry.desc) + '</span>' +
      (chips || helpline ? '<span class="sx-needs" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + chips + helpline + '</span>' : '') +
      '</span>' +
      '<span class="sx-verified">Official</span><span class="sx-portal-launch">' + launchLabel + ' \u2192</span></a>';
  }

  function buildApplyOnline() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var rows = DATA.applytrack.apply.map(function (s) { return applyRow(s, 'Apply'); }).join('');
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Apply &amp; Track</p>' +
        '<h3>Apply online \u2014 straight to the official form</h3>' +
        '<p>Thirteen services, each linked to the exact application page (not a homepage detour). Every link was opened and verified before it was wired. What each one asks for is listed under it.</p></header>' +
      '<div class="sx-grid" style="grid-template-columns:1fr">' + rows + '</div>';
    hydrateBadges(el);
    return el;
  }

  function buildTrackStatus() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var rows = DATA.applytrack.track.map(function (s) { return applyRow(s, 'Track'); }).join('');
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Apply &amp; Track</p>' +
        '<h3>Track status \u2014 the official checker for your money</h3>' +
        '<p>Pick what you are waiting on: DBT credits (PFMS), a PM-KISAN instalment, a scholarship, housing, a grievance. Each checker lists exactly what to have ready.</p></header>' +
      '<div class="sx-grid" style="grid-template-columns:1fr">' + rows + '</div>';
    hydrateBadges(el);
    return el;
  }

  function buildCsc() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    el.innerHTML =
      '<header class="sx-head"><p class="sx-kicker">Apply &amp; Track</p>' +
        '<h3>CSC &amp; Offline Help</h3>' +
        '<p>No internet, no smartphone, or stuck mid-application? Government-run Common Services Centres do it with you \u2014 for the government\u2019s printed fee, not more.</p></header>' +
      '<div class="sx-grid" style="grid-template-columns:1fr">' +
        '<a class="sx-portal" href="https://locator.csccloud.in/" target="_blank" rel="noopener noreferrer"><span data-govbadge="csc.gov.in" data-name="CSC"></span><span><span class="sx-portal-name">Find your nearest CSC</span><span class="sx-portal-desc" style="display:block">Official locator \u2014 search by state, district or PIN. VLEs help with applications, certificates, Aadhaar corrections and bank linking.</span></span><span class="sx-verified">Official</span><span class="sx-portal-launch">Locate \u2192</span></a>' +
        '<a class="sx-portal" href="https://www.digilocker.gov.in" target="_blank" rel="noopener noreferrer"><span data-govbadge="digilocker.gov.in" data-name="DigiLocker"></span><span><span class="sx-portal-name">DigiLocker \u2014 your documents, always ready</span><span class="sx-portal-desc" style="display:block">Store Aadhaar, marksheets and certificates in the government\u2019s own wallet; accepted by every portal on this page.</span></span><span class="sx-verified">Official</span><span class="sx-portal-launch">Open \u2192</span></a>' +
        '<a class="sx-portal" href="https://umang.gov.in" target="_blank" rel="noopener noreferrer"><span data-govbadge="umang.gov.in" data-name="UMANG"></span><span><span class="sx-portal-name">UMANG \u2014 2,000+ services on your phone</span><span class="sx-portal-desc" style="display:block">Apply and track from one government app, in 13 languages.</span></span><span class="sx-verified">Official</span><span class="sx-portal-launch">Open \u2192</span></a>' +
      '</div>' +
      '<div class="sx-card" style="margin-top:14px">' +
        '<h4 class="sx-card-name">What to expect at a CSC</h4>' +
        '<ul style="margin:8px 0 0;padding-left:18px;color:var(--sx-ink-2);font-size:13.5px;display:grid;gap:5px">' +
        '<li>Carry Aadhaar, bank passbook and your mobile \u2014 the VLE fills forms with you.</li>' +
        '<li>Digitisation fees are small and printed (typically \u20B810\u201330 per service); ask for the receipt.</li>' +
        '<li>Scheme money is never handed over by the CSC \u2014 it lands in your bank account via DBT.</li>' +
        '<li>CSC helpdesk: 011 4975 4975 (published on the official locator).</li>' +
        '</ul>' +
      '</div>';
    hydrateBadges(el);
    return el;
  }

  /* ---------- master-spec wave: toast, bookmarks, compare, command palette, fan, PDF ---------- */
  var CHECK_KEY = 'sx-checklist';
  function loadChecks() {
    try { var a = JSON.parse(localStorage.getItem(CHECK_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }

  var saved = [];
  try { saved = JSON.parse(localStorage.getItem('sx-bookmarks') || '[]'); if (!Array.isArray(saved)) saved = []; } catch (e) { saved = []; }
  function persistSaved() { try { localStorage.setItem('sx-bookmarks', JSON.stringify(saved)); } catch (e) {} }

  var toastRoot = null;
  function toast(msg) {
    if (!toastRoot) { toastRoot = document.createElement('div'); toastRoot.className = 'sx-toast'; toastRoot.setAttribute('role', 'status'); document.body.appendChild(toastRoot); }
    toastRoot.textContent = msg;
    toastRoot.classList.add('is-show');
    clearTimeout(toast.__t);
    toast.__t = setTimeout(function () { toastRoot.classList.remove('is-show'); }, 2400);
  }

  function refreshBookmarkButtons(id) {
    var on = saved.indexOf(id) >= 0;
    $all('[data-bookmark="' + id + '"]').forEach(function (b) {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var l = $('.sx-bm-label', b);
      if (l) l.textContent = on ? '\u2605 Saved' : '\u2606 Save';
    });
  }
  function toggleSave(id) {
    var i = saved.indexOf(id);
    if (i >= 0) { saved.splice(i, 1); toast('Removed from saved'); }
    else { saved.push(id); toast('Saved \u2014 press Search (\u2318/Ctrl+K) to revisit'); }
    persistSaved();
    refreshBookmarkButtons(id);
    if (paletteOpen) { palIdx = 0; renderPalette(); }
  }

  /* ---------- compare (up to 3) ---------- */
  var cmp = [];
  var cmpBar = null, cmpModal = null;
  function refreshCompareButtons(id) {
    var on = cmp.indexOf(id) >= 0;
    $all('[data-compare="' + id + '"]').forEach(function (b) {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var l = $('.sx-bm-label', b);
      if (l) l.textContent = on ? '\u2713 Comparing' : 'Compare';
    });
  }
  function toggleCompare(id) {
    var i = cmp.indexOf(id);
    if (i >= 0) cmp.splice(i, 1);
    else if (cmp.length >= 3) { toast('Compare holds 3 schemes \u2014 remove one first'); return; }
    else cmp.push(id);
    refreshCompareButtons(id);
    renderCompareBar();
  }
  function renderCompareBar() {
    if (!cmpBar) {
      cmpBar = document.createElement('div');
      cmpBar.className = 'sx-cmp-bar';
      cmpBar.setAttribute('role', 'region'); cmpBar.setAttribute('aria-label', 'Compare selection');
      document.body.appendChild(cmpBar);
    }
    if (!cmp.length) { cmpBar.classList.remove('is-show'); return; }
    cmpBar.innerHTML = '<span class="sx-cmp-count num">Compare ' + cmp.length + '/3</span>' +
      cmp.map(function (id) {
        var s = byId(id);
        return s ? '<button type="button" class="sx-cmp-chip" data-cmp-rm="' + esc(id) + '">' + esc(s.shortName || s.name) + ' \u00D7</button>' : '';
      }).join('') +
      '<button type="button" class="sx-btn sx-btn--primary" data-cmp-open>Compare \u2192</button>';
    cmpBar.classList.add('is-show');
    $all('[data-cmp-rm]', cmpBar).forEach(function (b) {
      b.addEventListener('click', function () { toggleCompare(b.getAttribute('data-cmp-rm')); });
    });
    $('[data-cmp-open]', cmpBar).addEventListener('click', openCompare);
  }
  function openCompare() {
    if (!cmp.length) return;
    if (!cmpModal) {
      var back = document.createElement('div'); back.className = 'sx-drawer-backdrop sx-cmp-backdrop';
      var m = document.createElement('div'); m.className = 'sx-drawer sx-cmp';
      m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'sx-cmp-title');
      document.body.appendChild(back); document.body.appendChild(m);
      cmpModal = { back: back, m: m };
      back.addEventListener('click', closeCompare);
      document.addEventListener('keydown', function (e) {
        if (cmpModal.m.classList.contains('is-open') && e.key === 'Escape') closeCompare();
      });
    }
    var list = cmp.map(byId).filter(Boolean);
    var best = 0;
    list.forEach(function (s) { best = Math.max(best, s.benefitValueAnnual || 0); });
    var m = cmpModal.m;
    m.innerHTML =
      '<div class="sx-drawer-head"><div><h3 id="sx-cmp-title" style="margin:0;font:700 20px/1.3 var(--sx-serif)">Side-by-side comparison</h3>' +
        '<p style="margin:2px 0 0;font:600 12px/1.3 var(--sx-ui);color:var(--sx-muted)">Highest annual figure is outlined \u2014 schemes pay differently (annual vs one-off vs cover), so read the benefit line.</p></div>' +
        '<button class="sx-drawer-close" type="button" aria-label="Close">\u00D7</button></div>' +
      '<div class="sx-drawer-body"><div class="sx-cmp-grid">' + list.map(function (s) {
        var isTop = best > 0 && s.benefitValueAnnual === best;
        return '<div class="sx-cmp-col' + (isTop ? ' sx-cmp-col--top' : '') + '">' +
          '<div class="sx-card-top"><span data-govbadge="' + esc(s.officialDomain) + '" data-name="' + esc(s.shortName || s.name) + '"></span>' +
          '<div><h4 class="sx-card-name" style="font-size:15px">' + esc(s.name) + '</h4><p class="sx-card-min">' + esc(s.ministry) + '</p></div></div>' +
          badgesNode(s) +
          '<p class="sx-card-benefit num" style="font-size:13px">' + esc(s.benefitHeadline) + '</p>' +
          '<dl class="sx-cmp-rows">' +
            '<div><dt>Level</dt><dd>' + esc(s.level === 'Central' ? 'Central' : s.state) + '</dd></div>' +
            '<div><dt>Annual figure</dt><dd class="num">' + (s.benefitValueAnnual ? fmt(s.benefitValueAnnual) + '/yr' : '\u2014') + '</dd></div>' +
            '<div><dt>Income cap</dt><dd class="num">' + (s.eligibility.maxIncome != null ? fmt(s.eligibility.maxIncome) + '/yr' : 'None in dataset') + '</dd></div>' +
            '<div><dt>Documents</dt><dd class="num">' + s.documents.length + ' listed</dd></div>' +
            (s.helpline ? '<div><dt>Helpline</dt><dd class="num">' + esc(s.helpline) + '</dd></div>' : '') +
          '</dl>' +
          '<div class="sx-card-actions"><button class="sx-btn" type="button" data-guide="' + esc(s.id) + '">Full guide</button>' + cardOfficial(s) + '</div>' +
        '</div>';
      }).join('') + '</div></div>';
    hydrateBadges(m); wireCards(m);
    $('.sx-drawer-close', m).addEventListener('click', closeCompare);
    cmpModal.back.classList.add('is-open'); m.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    $('.sx-drawer-close', m).focus();
  }
  function closeCompare() {
    if (!cmpModal) return;
    cmpModal.back.classList.remove('is-open'); cmpModal.m.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  /* ---------- command palette (Ctrl/Cmd + K) ---------- */
  var palette = null, paletteOpen = false, palIdx = 0, palItems = [];
  function ensurePalette() {
    if (palette) return palette;
    var back = document.createElement('div'); back.className = 'sx-drawer-backdrop sx-pal-backdrop';
    var p = document.createElement('div'); p.className = 'sx-drawer sx-palette';
    p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', 'Search schemes and portals');
    document.body.appendChild(back); document.body.appendChild(p);
    palette = { back: back, p: p };
    back.addEventListener('click', closePalette);
    return palette;
  }
  function registerPaletteKeys() {
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (paletteOpen) closePalette(); else openPalette();
        return;
      }
      if (!paletteOpen) return;
      if (e.key === 'Escape') closePalette();
      else if (e.key === 'ArrowDown') { e.preventDefault(); palIdx = Math.min(palItems.length - 1, palIdx + 1); paintPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palIdx = Math.max(0, palIdx - 1); paintPalette(); }
      else if (e.key === 'Enter' && palItems[palIdx]) { e.preventDefault(); runPaletteItem(palItems[palIdx]); }
    });
  }
  function openPalette() {
    var pl = ensurePalette();
    paletteOpen = true;
    pl.back.classList.add('is-open'); pl.p.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    pl.p.innerHTML =
      '<div class="sx-pal-head"><input id="sx-pal-input" type="search" autocomplete="off" placeholder="Search schemes, ministries, benefits, portals\u2026" aria-label="Search schemes and portals"></div>' +
      '<div class="sx-pal-list" id="sx-pal-list" role="listbox" aria-label="Results"></div>' +
      '<p class="sx-pal-hint">\u2191\u2193 navigate \u00B7 Enter opens the full guide \u00B7 Esc closes</p>';
    $('#sx-pal-input', pl.p).addEventListener('input', function () { palIdx = 0; renderPalette(); });
    palIdx = 0;
    renderPalette();
    $('#sx-pal-input', pl.p).focus();
  }
  function closePalette() {
    if (!palette || !paletteOpen) return;
    paletteOpen = false;
    palette.back.classList.remove('is-open'); palette.p.classList.remove('is-open');
    if (!(cmpModal && cmpModal.m.classList.contains('is-open'))) document.body.style.overflow = '';
  }
  function renderPalette() {
    if (!paletteOpen || !DATA.portals) return;
    var q = ($('#sx-pal-input', palette.p).value || '').trim().toLowerCase();
    var out = [];
    saved.forEach(function (id) { var s = byId(id); if (s) out.push({ kind: 'saved', s: s }); });
    if (q) {
      allSchemes().forEach(function (s) {
        var hay = (s.name + ' ' + (s.shortName || '') + ' ' + s.ministry + ' ' + s.beneficiaries.join(' ') + ' ' + s.benefitHeadline).toLowerCase();
        if (hay.indexOf(q) >= 0 && saved.indexOf(s.id) < 0) out.push({ kind: 'scheme', s: s });
      });
      DATA.portals.portals.forEach(function (p) {
        if ((p.name + ' ' + p.description).toLowerCase().indexOf(q) >= 0) out.push({ kind: 'portal', p: p });
      });
    } else {
      allSchemes().forEach(function (s) { if (out.length < 12 && saved.indexOf(s.id) < 0) out.push({ kind: 'scheme', s: s }); });
      DATA.portals.portals.slice(0, 5).forEach(function (p) { out.push({ kind: 'portal', p: p }); });
    }
    palItems = out.slice(0, 14);
    palIdx = Math.min(palIdx, Math.max(0, palItems.length - 1));
    paintPalette();
  }
  function paintPalette() {
    var box = $('#sx-pal-list', palette.p);
    if (!box) return;
    if (!palItems.length) {
      box.innerHTML = '<p class="sx-pal-empty"><b>No matches.</b> Try a scheme name, ministry, or a benefit like \u201Crooftop solar\u201D.</p>';
      return;
    }
    box.innerHTML = palItems.map(function (it, i) {
      var sel = i === palIdx;
      if (it.kind === 'portal') {
        return '<button type="button" class="sx-pal-item' + (sel ? ' is-sel' : '') + '" data-pal-i="' + i + '" role="option" aria-selected="' + sel + '">' +
          '<span class="sx-pal-kind">Portal</span><span class="sx-pal-txt"><b>' + esc(it.p.name) + '</b><span class="sx-pal-sub">' + esc(it.p.domain) + '</span></span></button>';
      }
      return '<button type="button" class="sx-pal-item' + (sel ? ' is-sel' : '') + '" data-pal-i="' + i + '" role="option" aria-selected="' + sel + '">' +
        '<span class="sx-pal-kind' + (it.kind === 'saved' ? ' sx-pal-kind--saved' : '') + '">' + (it.kind === 'saved' ? 'Saved' : 'Scheme') + '</span>' +
        '<span class="sx-pal-txt"><b>' + esc(it.s.name) + '</b><span class="sx-pal-sub num">' + esc(it.s.benefitHeadline) + '</span></span></button>';
    }).join('');
    $all('[data-pal-i]', box).forEach(function (b) {
      b.addEventListener('click', function () { runPaletteItem(palItems[+b.getAttribute('data-pal-i')]); });
      b.addEventListener('mousemove', function () {
        var n = +b.getAttribute('data-pal-i');
        if (n !== palIdx) { palIdx = n; paintPalette(); }
      });
    });
    var selEl = $('.sx-pal-item.is-sel', box);
    if (selEl) selEl.scrollIntoView({ block: 'nearest' });
  }
  function runPaletteItem(it) {
    if (!it) return;
    closePalette();
    if (it.kind === 'portal') { window.open(it.p.url, '_blank', 'noopener'); return; }
    openDrawer(it.s);
    hydrateDrawerBadges();
  }

  /* ---------- flagship 3D fan carousel ---------- */
  function fanHtml(list) {
    return '<section aria-label="Flagship launches fan carousel">' +
      '<div class="sx-head" style="margin:4px 0 4px"><h3 style="font-size:19px">Flagship fan</h3>' +
      '<p>The five biggest 2025\u201326 launches by headline value. Tap the centre card for its full guide; arrows flip the fan.</p></div>' +
      '<div class="sx-fan" id="sx-fan">' +
        list.map(function (s, i) {
          return '<button type="button" class="sx-fan-card" data-fan-i="' + i + '" data-guide="' + esc(s.id) + '">' +
            '<span style="--sx-squircle:var(--sx-teal)" data-govbadge="' + esc(s.officialDomain) + '" data-name="' + esc(s.shortName || s.name) + '"></span>' +
            '<b>' + esc(s.shortName || s.name) + '</b>' +
            '<span class="num sx-fan-benefit">' + esc(s.benefitHeadline) + '</span>' +
            '<i>Tap for full guide</i></button>';
        }).join('') +
        '<button type="button" class="sx-fan-nav" data-fan-prev aria-label="Previous flagship">\u2190</button>' +
        '<button type="button" class="sx-fan-nav" data-fan-next aria-label="Next flagship">\u2192</button>' +
      '</div></section>';
  }
  function wireFan(el) {
    var fan = $('#sx-fan', el);
    if (!fan) return;
    var cards = $all('.sx-fan-card', fan);
    var i = 0, n = cards.length;
    function layout() {
      cards.forEach(function (card, idx) {
        var k = idx - i;
        /* pivot sits below the card so rotation arcs sideways like a hand of playing cards */
        card.style.transform = 'translate(-50%,-50%) rotate(' + (k * 9) + 'deg) scale(' + (k === 0 ? 1 : 0.94) + ')';
        card.style.zIndex = String(10 - Math.abs(k));
        card.style.opacity = Math.abs(k) > 2 ? '0' : '1';
        card.style.pointerEvents = Math.abs(k) > 2 ? 'none' : 'auto';
      });
    }
    $('[data-fan-prev]', fan).addEventListener('click', function () { i = (i - 1 + n) % n; layout(); });
    $('[data-fan-next]', fan).addEventListener('click', function () { i = (i + 1) % n; layout(); });
    layout();
  }

  /* ---------- checklist PDF export (self-hosted jsPDF, lazy-loaded on click) ---------- */
  var jsPdfLoading = false;
  function exportChecklistPdf() {
    function run() {
      try {
        var JsPDF = window.jspdf && window.jspdf.jsPDF;
        if (!JsPDF) throw new Error('no lib');
        var doc = new JsPDF({ unit: 'pt', format: 'a4' });
        var y = 54;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
        doc.text('My Schemes & Documents Checklist', 48, y); y += 20;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
        doc.text('saralhelp.com/schemes  \u00B7  generated ' + new Date().toLocaleDateString('en-IN'), 48, y); y += 26;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
        doc.text('Documents to keep ready', 48, y); y += 18;
        var checks = loadChecks();
        CHECKLIST.forEach(function (c, i) {
          var lines = doc.splitTextToSize((checks[i] ? '[x] ' : '[ ] ') + c.t, 490);
          doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
          if (y + lines.length * 14 > 780) { doc.addPage(); y = 60; }
          doc.text(lines, 48, y);
          y += lines.length * 14 + 6;
        });
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13); y += 10;
        if (y > 720) { doc.addPage(); y = 60; }
        doc.text('Saved schemes (' + saved.length + ')', 48, y); y += 18;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
        if (!saved.length) { doc.text('Tap \u2606 Save on any scheme card to list it here for your CSC visit.', 48, y); y += 16; }
        saved.forEach(function (id) {
          var s = byId(id);
          if (!s) return;
          var lines = doc.splitTextToSize('\u2022 ' + s.name + ' \u2014 ' + s.benefitHeadline, 490) .concat(doc.splitTextToSize('   Apply at: ' + s.officialUrl, 490));
          if (y + lines.length * 13 > 780) { doc.addPage(); y = 60; }
          doc.text(lines, 48, y);
          y += lines.length * 13 + 6;
        });
        if (y > 760) { doc.addPage(); y = 60; }
        doc.setFontSize(9);
        doc.text(doc.splitTextToSize('Figures from the owner-verified 2026 dataset. Apply only on official .gov.in portals; no government scheme charges an agent fee for DBT.', 490), 48, y);
        doc.save('saralhelp-schemes-checklist.pdf');
        toast('PDF downloaded');
      } catch (e) {
        toast('PDF library failed \u2014 print this page instead (Ctrl+P)');
      }
    }
    if (window.jspdf && window.jspdf.jsPDF) { run(); return; }
    if (jsPdfLoading) { toast('PDF library is loading \u2014 try again in a moment'); return; }
    jsPdfLoading = true;
    var sc = document.createElement('script');
    sc.src = 'https://saralhelp.com/media/site/jspdf.umd.min.v1.js';
    sc.onload = function () { jsPdfLoading = false; run(); };
    sc.onerror = function () { jsPdfLoading = false; toast('PDF library failed to load \u2014 check your connection'); };
    document.head.appendChild(sc);
  }

  /* ---------- boot chrome: floating search button + FAQ JSON-LD (real dataset figures only) ---------- */
  var chromeMounted = false;
  function mountChrome() {
    if (chromeMounted) return;
    chromeMounted = true;
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'sx-kbd-fab';
    fab.setAttribute('aria-label', 'Search schemes and portals (Control+K)');
    fab.innerHTML = 'Search <b>Ctrl K</b>';
    fab.addEventListener('click', openPalette);
    document.body.appendChild(fab);
    /* FAQ schema mirrors visible drawer content; every answer is a dataset line, nothing authored. */
    try {
      if (!document.getElementById('sx-faq-ld')) {
        var pick = function (id) { var s = byId(id); return s ? { '@type': 'Question', name: s.name, acceptedAnswer: { '@type': 'Answer', text: s.benefitHeadline + ' Official portal: ' + s.officialUrl + '. SaralHelp source: 2026 verified dataset.' } } : null; };
        var faqs = [];
        ['subhadra', 'pm-kisan', 'pm-jay', 'pm-surya-ghar', 'pmegp'].forEach(function (id) { var q = pick(id); if (q) faqs.push(q); });
        if (faqs.length) {
          var ld = document.createElement('script');
          ld.type = 'application/ld+json';
          ld.id = 'sx-faq-ld';
          ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs });
          document.head.appendChild(ld);
        }
      }
    } catch (e) {}
  }

  /* ---------- Guides tab (owner-requested 6th tab) ----------
     Every figure comes straight from the verified dataset; diagrams are drawn
     with CSS/SVG only — no images, no fabricated stats. */
  function guideHead(kicker, title, desc) {
    return '<header class="sx-head"><p class="sx-kicker">' + kicker + '</p><h3>' + title + '</h3><p>' + desc + '</p></header>';
  }
  function buildGuideDbt() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var pmk = byId('pm-kisan');
    el.innerHTML = guideHead('Guides', 'How the money actually reaches you', 'Direct Benefit Transfer (DBT) is how nearly every scheme on this portal pays. Five steps, one bank account — follow the light.') +
      '<div class="sx-card"><div class="sx-flow" id="sx-dbt-flow">' +
        [
          ['1', 'Aadhaar-seeded account', 'Seed your Aadhaar at the bank — this is the payment address.'],
          ['2', 'Apply + e-KYC', 'OTP on your Aadhaar-linked mobile proves it is you.'],
          ['3', 'Department verification', 'Your details are matched against the scheme\u2019s eligibility list.'],
          ['4', 'Payment order', 'The department releases the funds through PFMS / state treasury.'],
          ['5', 'DBT credit', 'Money lands in the account; an SMS from the bank confirms.']
        ].map(function (n, i) {
          return '<div class="sx-flow-node" data-fi="' + i + '"><span class="sx-flow-dot num">' + n[0] + '</span><b>' + n[1] + '</b><span>' + n[2] + '</span></div>';
        }).join('') +
      '</div><p class="sx-flow-cap" id="sx-dbt-live"></p></div>' +
      '<div class="sx-grid" style="margin-top:14px">' +
        '<div class="sx-card"><div class="sx-card-top"><span style="--sx-squircle:var(--sx-emerald)" data-govbadge="pfms.nic.in" data-name="PFMS"></span><div><h4 class="sx-card-name">Know the money moved? Track it</h4></div></div>' +
          '<p class="sx-card-elig">PFMS shows every DBT credit against your name/Aadhaar; your bank\u2019s SMS is the second proof. If a scheme\u2019s instalment is late, raise it on the scheme\u2019s own helpline \u2014 never with an agent.</p>' +
          '<div class="sx-card-actions"><a class="sx-btn sx-btn--primary" href="https://pfms.nic.in" target="_blank" rel="noopener noreferrer">Open PFMS \u2197</a></div></div>' +
        '<div class="sx-card"><div class="sx-card-top"><span style="--sx-squircle:var(--sx-teal)" data-govbadge="uidai.gov.in" data-name="Aadhaar"></span><div><h4 class="sx-card-name">One fix prevents most failures</h4></div></div>' +
          '<p class="sx-card-elig">Aadhaar not seeded to the account is the top reason DBT bounces. Seed it once at the bank branch or a CSC \u2014 then every scheme\u2019s payment reaches the same address.</p>' +
          '<div class="sx-card-actions"><a class="sx-btn" href="https://resident.uidai.gov.in/bank-mapper" target="_blank" rel="noopener noreferrer">Check Aadhaar\u2013bank link \u2197</a></div></div>' +
      '</div>' +
      (pmk ? '<div class="sx-card" style="margin-top:14px;border-left:3px solid var(--sx-amber)"><p style="margin:0;font-size:13.5px;color:var(--sx-ink-2)"><b>Real example:</b> ' + esc(pmk.name) + ' pays ' + esc(pmk.benefitHeadline) + '. Instituted as three DBT credits a year \u2014 if the credit is missing, it is trackable at every step above.</p></div>' : '');
    if (window.__sxFlowTimer) clearInterval(window.__sxFlowTimer);
    var nodes = $all('.sx-flow-node', el);
    var caps = ['Every scheme on this portal pays to this one account.', 'e-KYC = one OTP. No documents change hands.', 'Eligibility lists (SECC / state databases) are matched here.', 'PFMS routes the order to your bank.', 'Credit + bank SMS. Track on PFMS anytime.'];
    var i = 0;
    function light() {
      nodes.forEach(function (n, j) {
        n.classList.toggle('is-active', j === i);
        n.classList.toggle('is-done', j < i);
      });
      var cap = document.getElementById('sx-dbt-live');
      if (cap) cap.textContent = caps[i];
      i = (i + 1) % nodes.length;
    }
    light();
    window.__sxFlowTimer = setInterval(light, 1900);
    hydrateBadges(el);
    return el;
  }
  function buildGuideLoans() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    el.innerHTML = guideHead('Guides', 'Subsidy &amp; loan maths \u2014 see your project split', 'Pick a credit scheme, move the cost slider, and watch the government\u2019s share, the bank\u2019s share and your own contribution draw themselves.') +
      '<div class="sx-card"><div class="sx-wizard" style="grid-template-columns:1fr">' +
        '<div class="sx-field"><label for="sx-lm-scheme">Scheme</label><select id="sx-lm-scheme" class="sx-select">' +
          '<option value="pmegp">PMEGP (margin-money subsidy)</option>' +
          '<option value="mudra">PM MUDRA (business loan tiers)</option>' +
          '<option value="surya">PM Surya Ghar (rooftop-solar subsidy)</option>' +
          '<option value="vishwakarma">PM Vishwakarma (artisan loan @ 5%)</option></select></div>' +
        '<div class="sx-field" id="sx-lm-area-f"><span class="sx-field-label">Project location</span><div class="sx-pills"><button type="button" class="sx-filter" data-area="rural" aria-pressed="true">Rural</button><button type="button" class="sx-filter" data-area="urban" aria-pressed="false">Urban</button></div></div>' +
        '<div class="sx-field" id="sx-lm-cat-f"><span class="sx-field-label">Category</span><div class="sx-pills"><button type="button" class="sx-filter" data-cat="general" aria-pressed="true">General</button><button type="button" class="sx-filter" data-cat="special" aria-pressed="false">SC/ST/OBC/Women/North-East</button></div></div>' +
        '<div class="sx-field"><label for="sx-lm-cost" id="sx-lm-cost-l">Project cost</label><input id="sx-lm-cost" class="sx-range" type="range" min="50000" max="5000000" step="50000" value="1000000"><span class="sx-range-val num" id="sx-lm-cost-v">\u20B910,00,000</span></div>' +
      '</div>' +
      '<div class="sx-bar3" id="sx-lm-bar"></div>' +
      '<dl class="sx-prism" style="margin:14px 0 0"><div><dt class="sx-prism-label">Government subsidy</dt><dd class="sx-prism-value num" id="sx-lm-sub">\u2014</dd></div>' +
      '<div><dt class="sx-prism-label">Bank loan</dt><dd class="sx-prism-value num" id="sx-lm-loan">\u2014</dd></div>' +
      '<div><dt class="sx-prism-label">Your own share</dt><dd class="sx-prism-value num" id="sx-lm-own">\u2014</dd></div></dl>' +
      '<p id="sx-lm-note" style="margin:10px 0 0;font-size:12.5px;color:var(--sx-muted)"></p></div>' +
      '<div class="sx-card" style="margin-top:14px;"><h4 class="sx-card-name">The published rules behind the drawing</h4>' +
      '<ul style="margin:8px 0 0;padding-left:18px;color:var(--sx-ink-2);font-size:13.5px;display:grid;gap:5px">' +
      '<li><b>PMEGP</b> \u2014 margin-money subsidy on project cost: rural 25% general / 35% special; urban 15% / 25%. Own contribution: 10% rural / 5% urban. Bank finances the rest.</li>' +
      '<li><b>PM MUDRA</b> \u2014 collateral-free tiers: Shishu \u2264\u20B950,000 \u00B7 Kishore \u2264\u20B95 lakh \u00B7 Tarun \u2264\u20B910 lakh \u00B7 Tarun Plus \u2264\u20B920 lakh. No subsidy \u2014 the guarantee is the point.</li>' +
      '<li><b>PM Surya Ghar</b> \u2014 \u20B930,000 per kW for the first 2 kW, \u20B918,000 per extra kW, capped at \u20B978,000 (3 kW+).</li>' +
      '<li><b>PM Vishwakarma</b> \u2014 collateral-free artisan credit \u20B915,000 \u2192 \u20B93 lakh in two tranches at a fixed 5% interest.</li>' +
      '</ul></div>';
    var g = $('#sx-lm-cost', el), schemeEl = $('#sx-lm-scheme', el), area = 'rural', cat = 'general';
    function fmtN(n) { return '\u20B9' + Math.round(n).toLocaleString('en-IN'); }
    function seg(obj) {
      var total = obj.own + obj.loan + obj.subsidy;
      function w(v) { return total > 0 ? (v / total * 100) : 0; }
      return [
        { k: 'Your share', v: obj.own, c: 'var(--sx-line-strong, rgba(15,23,42,0.18))', t: 'w' },
        { k: 'Bank loan', v: obj.loan, c: 'var(--sx-indigo)' },
        { k: 'Govt subsidy', v: obj.subsidy, c: 'var(--sx-emerald)' }
      ].map(function (s) {
        var pct = w(s.v);
        return '<div class="sx-bar3-seg" style="width:' + pct.toFixed(2) + '%;background:' + s.c + '" title="' + s.k + '">' +
          (pct > 14 ? '<span class="num" style="color:' + (s.k === 'Your share' ? 'var(--sx-ink-2)' : '#fff') + '">' + s.k + ' ' + Math.round(pct) + '%</span>' : '') + '</div>';
      }).join('');
    }
    function calc() {
      var cost = +g.value, out, note = '';
      if (schemeEl.value === 'pmegp') {
        var mm = area === 'rural' ? (cat === 'special' ? 0.35 : 0.25) : (cat === 'special' ? 0.25 : 0.15);
        var ownR = area === 'rural' ? 0.10 : 0.05;
        out = { subsidy: cost * mm, own: cost * ownR, loan: cost * (1 - mm - ownR) };
        note = 'PMEGP margin money: ' + Math.round(mm * 100) + '% subsidy, ' + Math.round(ownR * 100) + '% own. Bank finances the balance. Actual sanction follows bank appraisal.';
      } else if (schemeEl.value === 'mudra') {
        out = { subsidy: 0, own: 0, loan: cost };
        var tier = cost <= 50000 ? 'Shishu' : cost <= 500000 ? 'Kishore' : cost <= 1000000 ? 'Tarun' : 'Tarun Plus';
        if (cost > 2000000) { cost = 2000000; g.value = 2000000; }
        note = 'MUDRA tier for this amount: ' + tier + '. Collateral-free; no subsidy \u2014 the credit guarantee + interest subvention do the work.';
      } else if (schemeEl.value === 'surya') {
        var kw = Math.max(1, Math.min(10, Math.round(cost / 500000)));
        var sub = kw <= 2 ? 30000 * kw : 60000 + 18000 * (kw - 2);
        sub = Math.min(78000, sub);
        var sysCost = kw * 55000;
        out = { subsidy: sub, own: sysCost - sub, loan: 0 };
        note = kw + ' kW system at a typical \u20B955,000/kW installed price \u2192 subsidy ' + fmtN(sub) + ', you fund ' + fmtN(sysCost - sub) + ' (or a solar loan). GSCI/empanelled vendor required.';
        $('#sx-lm-cost-l', el).textContent = 'System size: ' + kw + ' kW';
        $('#sx-lm-cost-v', el).textContent = kw + ' kW \u2248 ' + fmtN(sysCost);
      } else {
        out = { subsidy: 0, own: 0, loan: Math.min(cost, 300000) };
        note = 'Vishwakarma: first tranche \u2264\u20B915,000; up to \u20B93,00,000 in the second at 5% fixed. Collateral-free, digital in the Vishwakarma app.';
        if (cost > 300000) note += ' Slider capped to the \u20B93 lakh credit for clarity.';
      }
      $('#sx-lm-bar', el).innerHTML = seg(out);
      $('#sx-lm-sub', el).textContent = out.subsidy ? fmtN(out.subsidy) : '\u2014';
      $('#sx-lm-loan', el).textContent = out.loan ? fmtN(out.loan) : '\u2014';
      $('#sx-lm-own', el).textContent = out.own ? fmtN(out.own) : '\u2014';
      $('#sx-lm-note', el).textContent = note;
    }
    schemeEl.addEventListener('change', function () {
      var isP = this.value === 'pmegp';
      $('#sx-lm-area-f', el).style.display = isP ? '' : 'none';
      $('#sx-lm-cat-f', el).style.display = isP ? '' : 'none';
      var isS = this.value === 'surya';
      g.min = isS ? 50000 : 50000;
      g.max = isS ? 5000000 : (this.value === 'vishwakarma' ? 500000 : 5000000);
      g.step = isS ? 50000 : 50000;
      g.value = isS ? 550000 : (this.value === 'vishwakarma' ? 300000 : 1000000);
      $('#sx-lm-cost-l', el).textContent = isS ? 'System size' : 'Project cost';
      calc();
    });
    g.addEventListener('input', calc);
    $all('[data-area]', el).forEach(function (b) { b.addEventListener('click', function () { area = b.getAttribute('data-area'); $all('[data-area]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); calc(); }); });
    $all('[data-cat]', el).forEach(function (b) { b.addEventListener('click', function () { cat = b.getAttribute('data-cat'); $all('[data-cat]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); calc(); }); });
    calc();
    return el;
  }
  function buildGuideGates() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var gates = [
      ['Residence', 'Some schemes are Central (all India), some belong to one state.'],
      ['Age', 'Every scheme has a band \u2014 e.g. scholarships for students, pensions for seniors.'],
      ['Gender', 'Women-only schemes (SUBHADRA, Ladli Behna) gate here.'],
      ['Income cap', 'Household income below the scheme\u2019s limit \u2014 the most common gate.'],
      ['Category', 'Farmers, women, students, artisans, SC/ST/OBC \u2014 the scheme\u2019s own people.'],
      ['Bank + Aadhaar', 'A seeded account and linked mobile \u2014 the payment gate itself.']
    ];
    el.innerHTML = guideHead('Guides', 'Eligibility gates \u2014 where applications are decided', 'Applications are not judged by people first; they are judged by six data gates. Tap any gate to see the real thresholds used across this portal\u2019s ' + allSchemes().length + ' schemes.') +
      '<div class="sx-card"><div class="sx-gates" role="tablist">' + gates.map(function (gn, i) {
        return '<button type="button" class="sx-gate' + (i === 0 ? ' is-on' : '') + '" data-gate="' + i + '" role="tab" aria-selected="' + (i === 0) + '"><span class="num">' + (i + 1) + '</span>' + gn[0] + '</button>';
      }).join('') + '</div><div class="sx-gate-panel" id="sx-gate-panel" aria-live="polite"></div></div>';
    var panels = [
      function () {
        var cen = allSchemes().filter(function (s) { return s.level === 'Central'; }).length;
        var states = {};
        allSchemes().forEach(function (s) { if (s.level !== 'Central') states[s.state] = (states[s.state] || 0) + 1; });
        var top = Object.keys(states).sort(function (a, b) { return states[b] - states[a]; }).slice(0, 6);
        return '<b>Where you live decides the list.</b> ' + cen + ' Central schemes apply everywhere. State schemes: ' + top.map(function (st) { return esc(st) + ' (' + states[st] + ')'; }).join(' \u00B7 ') + '. On the Quick Match tab, the state field filters exactly this.';
      },
      function () {
        var bands = {};
        allSchemes().forEach(function (s) {
          if (s.eligibility.minAge > 0) { var k = s.eligibility.minAge + '\u2013' + s.eligibility.maxAge; (bands[k] = bands[k] || []).push(s.shortName || s.name); }
        });
        var keys = Object.keys(bands).slice(0, 8);
        return '<b>Age bands in the portal\u2019s data:</b> ' + keys.map(function (k) { return k + ' yrs \u2192 ' + bands[k].slice(0, 2).map(esc).join(', '); }).join(' \u00B7 ') + '. If your age falls outside the band, the wizard drops the scheme silently.';
      },
      function () {
        var w = allSchemes().filter(function (s) { return s.eligibility.gender === 'Female'; }).length;
        return '<b>Gender gates are exact.</b> ' + w + ' schemes in this portal are women-only \u2014 from \u20B910,000/yr SUBHADRA to collateral-free loans. Gender \u201COther/All\u201D opens the remaining schemes.';
      },
      function () {
        var caps = {};
        allSchemes().forEach(function (s) {
          if (s.eligibility.maxIncome != null) { var k = s.eligibility.maxIncome; (caps[k] = caps[k] || []).push(s.shortName || s.name); }
        });
        var keys = Object.keys(caps).sort(function (a, b) { return a - b; }).slice(0, 7);
        return '<b>Real income caps in force (per year):</b> ' + keys.map(function (k) { return '\u20B9' + (+k).toLocaleString('en-IN') + ' \u2192 ' + caps[k].slice(0, 3).map(esc).join(', '); }).join(' \u00B7 ') + '. Above the cap, the wizard excludes the scheme \u2014 that is how the real databases reject too.';
      },
      function () {
        return '<b>Category = the scheme\u2019s own people.</b> Farmers (PM-KISAN, KCC), street vendors (PM SVANidhi), artisans (Vishwakarma), students, SC/ST/OBC, seniors. Quick Match\u2019s \u201CYou are\u201D pills apply these tags for you.';
      },
      function () {
        return '<b>The final gate is your bank account.</b> Aadhaar-seeded account + linked mobile = payments land. Not seeded? Money bounces. Fix it once at any bank branch or CSC \u2014 see the <i>How DBT Works</i> guide.';
      }
    ];
    function show(i) {
      $('#sx-gate-panel', el).innerHTML = '<p style="margin:0;font-size:14px;line-height:1.6;color:var(--sx-ink-2)">' + panels[i]() + '</p>';
      $all('.sx-gate', el).forEach(function (b, j) { b.classList.toggle('is-on', j === i); b.setAttribute('aria-selected', j === i); });
    }
    $all('.sx-gate', el).forEach(function (b) { b.addEventListener('click', function () { show(+b.getAttribute('data-gate')); }); });
    show(0);
    return el;
  }
  function buildGuideJourney() {
    var el = document.createElement('div');
    el.className = 'sx sx-aurora sx-rise';
    var list = allSchemes();
    el.innerHTML = guideHead('Guides', 'Scheme journey \u2014 every step, drawn', 'Pick any scheme and see its whole journey as a path: who qualifies, what to carry, each apply step in order, and the official portal at the end.') +
      '<div class="sx-card"><div class="sx-field" style="max-width:520px"><label for="sx-j-select">Choose a scheme</label><select id="sx-j-select" class="sx-select">' +
      list.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.name) + ' \u2014 ' + esc(s.level === 'Central' ? 'Central' : s.state) + '</option>'; }).join('') +
      '</select></div><div id="sx-j-body" aria-live="polite"></div></div>';
    function chipRow(s) {
      var chips = [];
      if (s.eligibility.minAge > 0) chips.push('Age ' + s.eligibility.minAge + '\u2013' + s.eligibility.maxAge);
      chips.push(s.eligibility.gender === 'All' ? 'All genders' : s.eligibility.gender + ' only');
      chips.push(s.eligibility.maxIncome != null ? 'Income \u2264 ' + fmt(s.eligibility.maxIncome) + '/yr' : 'No income cap listed');
      chips.push(s.level === 'Central' ? 'All India' : s.state);
      return '<div class="sx-j-chips">' + chips.map(function (c) { return '<span class="sx-tag">' + esc(c) + '</span>'; }).join('') + '</div>';
    }
    function draw(s) {
      $('#sx-j-body', el).innerHTML =
        '<div class="sx-card-top" style="margin-top:4px"><span data-govbadge="' + esc(s.officialDomain) + '" data-name="' + esc(s.shortName || s.name) + '"></span>' +
        '<div><h4 class="sx-card-name" style="font-size:18px">' + esc(s.name) + '</h4><p class="sx-card-min">' + esc(s.ministry) + '</p></div></div>' +
        '<p class="sx-card-benefit num" style="font-size:15px">' + esc(s.benefitHeadline) + '</p>' +
        chipRow(s) +
        '<div class="sx-j-steps">' +
        '<div class="sx-j-stephead">The gates you pass</div>' +
        '<p style="margin:4px 0 12px;font-size:13.5px;color:var(--sx-ink-2)">' + esc(s.eligibility.summary) + '</p>' +
        '<div class="sx-j-stephead">The apply path \u2014 ' + s.applySteps.length + ' steps</div>' +
        '<ol class="sx-j-steps-list">' + s.applySteps.map(function (t, i) {
          return '<li style="--i:' + i + '"><span class="sx-j-dot num">' + (i + 1) + '</span><span>' + esc(t) + '</span></li>';
        }).join('') + '</ol>' +
        '<div class="sx-j-stephead">Documents to carry</div>' +
        '<div class="sx-j-docs">' + s.documents.map(function (d) { return '<span class="sx-tag">' + esc(d) + '</span>'; }).join('') + '</div>' +
        (s.helpline ? '<p class="num" style="margin:10px 0 0;font-size:13px;color:var(--sx-ink-2)">Stuck? Helpline: <b>' + esc(s.helpline) + '</b></p>' : '') +
        '<div class="sx-card-actions" style="margin-top:12px"><a class="sx-btn sx-btn--primary" href="' + esc(s.officialUrl) + '" target="_blank" rel="noopener noreferrer">Open official portal \u2197</a>' +
        '<button class="sx-btn" type="button" data-guide="' + esc(s.id) + '">Reference guide drawer</button></div>' +
        '</div>';
      hydrateBadges(el); wireCards(el);
    }
    $('#sx-j-select', el).addEventListener('change', function () { draw(byId(this.value)); });
    draw(list[0]);
    return el;
  }

  /* ---------- render pipeline ---------- */
  var BUILDERS = {
    'quick-match': buildQuickMatch,
    'by-ministry': buildByMinistry,
    'subsidy-loans': buildSubsidyLoans,
    'new-launches': buildNewLaunches,
    'document-checklist': buildChecklist,
    'apply-online': buildApplyOnline,
    'track-status': buildTrackStatus,
    'status-dbt': buildDbt,
    'official-portals': buildPortals,
    'csc-offline': buildCsc,
    'guide-dbt': buildGuideDbt,
    'guide-loans': buildGuideLoans,
    'guide-gates': buildGuideGates,
    'guide-journey': buildGuideJourney
  };

  function route() {
    var tab = $('.sm-tab[aria-selected="true"]');
    var view = tab ? $('.sm-view[data-tab="' + tab.getAttribute('data-tab') + '"]') : null;
    var sub = view ? $('.sm-subtab[aria-selected="true"]', view) : null;
    if (!tab || !sub) return;
    var t = tab.getAttribute('data-tab');
    var s = sub.getAttribute('data-sub');
    var key = t + '/' + s;
    if (key === currentKey) return;
    currentKey = key;
    if (t !== 'scheme-finder' && t !== 'central-schemes' && t !== 'state-schemes' && t !== 'by-beneficiary' && t !== 'apply-track' && t !== 'guides') return;
    var panel = view ? $('.sm-panel', view) : null;
    if (!panel) return;
    if (loadFailed) {
      panel.innerHTML = '<div class="sx sx-empty"><b>Couldn\u2019t load the scheme database</b>A network problem blocked the verified data files. <button class="sx-btn" type="button" id="sx-retry">Retry</button></div>';
      $('#sx-retry', panel).addEventListener('click', function () { currentKey = null; load(); });
      return;
    }
    if (!loaded) {
      panel.innerHTML = '<div class="sx sx-empty"><b>Loading verified scheme data\u2026</b>Fetching the 2026 datasets from SaralHelp\u2019s servers.</div>';
      return;
    }
    var build = null;
    if (t === 'scheme-finder') build = BUILDERS[s];
    else if (t === 'central-schemes' && CENTRAL_VIEWS[s]) build = function () { return buildCollectionView('central', s); };
    else if (t === 'state-schemes' && STATE_VIEWS[s]) build = function () { return buildCollectionView('state', s); };
    else if (t === 'by-beneficiary' && BEN_VIEWS[s]) build = function () { return buildBeneficiaryView(s); };
    else if (t === 'apply-track' && BUILDERS[s]) build = BUILDERS[s];
    else if (t === 'guides' && BUILDERS[s]) build = BUILDERS[s];
    if (!build) { panel.innerHTML = '<div class="sx sx-empty"><b>Coming soon</b>This desk is next in the build queue.</div>'; return; }
    panel.innerHTML = '';
    panel.appendChild(build());
  }

  /* ---------- boot ---------- */
  function load() {
    loadFailed = false;
    Promise.all([
      fetch(DATA_BASE + 'central-schemes.v1.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch(DATA_BASE + 'state-schemes.v1.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch(DATA_BASE + 'official-portals.v1.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch(DATA_BASE + 'apply-track.v1.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    ]).then(function (res) {
      DATA.central = res[0]; DATA.state = res[1]; DATA.portals = res[2]; DATA.applytrack = res[3];
      loaded = true;
      mountChrome();
      currentKey = null;
      route();
    }).catch(function () {
      loadFailed = true; loaded = false;
      currentKey = null;
      route();
    });
  }

  ['sm:navigate', 'hashchange', 'popstate'].forEach(function (ev) {
    window.addEventListener(ev, function () { setTimeout(route, 0); });
  });
  registerPaletteKeys();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
