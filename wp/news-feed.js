/* SaralHelp News Feed \u2014 uniform 3-column story grid under the category bar.
   Served from R2 at https://saralhelp.com/media/site/news-feed.vN.js (immutable; bump version on every change).
   Behaviour: Top Stories shows ONE card per category, each paged through that category's posts with
   liquid-glass arrow buttons; clicking any other chip shows that category's full paginated feed (9 per page,
   newest first, next page auto-appends near the bottom). State lives in #feed/slug/p/n. The bar pins while
   scrolling down and releases while scrolling up. Data comes from WP REST; on failure the feed shows
   clearly-labelled sample stories (shortcut: remove DEMO once real posts exist). */
(function () {
  'use strict';
  var mast = document.querySelector('.sh-masthead');
  if (!mast) return;

  var stage = document.getElementById('arcStage');
  var api = (stage && stage.getAttribute('data-api')) || '/wp-json/wp/v2';
  api = api.replace(/\/+$/, '');
  // The feed supersedes the old #arcStage ribbon on this page: drop its nodes so nothing paints into them.
  var arcCtrl = document.getElementById('arcCtrl');
  if (stage) stage.parentNode.removeChild(stage);
  if (arcCtrl) arcCtrl.parentNode.removeChild(arcCtrl);

  // ---------- mount under the sticky category bar (last of the chrome rows in DOM order) ----------
  var anchor = document.querySelector(".sh-catnav") || document.querySelector(".shw-row") || mast;
  var sec = document.createElement('section');
  sec.className = 'sh-feed';
  sec.setAttribute('aria-label', 'News feed');

  sec.innerHTML =
    '<div id="shfGrid" class="shf-grid3" role="feed" aria-busy="true" aria-label="News stories"></div>' +
    '<div class="shf-pages" id="shfPages" hidden></div>' +
    '<div class="shf-sentinel" id="shfSent"></div>' +
    '<div class="shf-sr" role="status" aria-live="polite" id="shfSr"></div>';

  var $ = function (id) { return sec.querySelector("#" + id); };   // sec may still be detached at ref time
  var grid = $('shfGrid'), pages = $('shfPages'), sent = $('shfSent'), sr = $('shfSr');
  var CHEV_L = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
  var CHEV_R = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';

  // ---------- categories from the live catbar (rebuilt on region switch; never invents chips) ----------
  var catByName = {};
  var chips = [];
  function collectChips() {
    chips = [];
    Array.prototype.forEach.call(document.querySelectorAll('.sh-catnav a[href*="/category/"]'), function (a) {
      var m = a.getAttribute('href').match(/category\/([a-z0-9-]+)/);
      if (!m) return;
      // aria-label, not textContent: the chip holds a marquee ticker with the label twice.
      if (!catByName[m[1]]) catByName[m[1]] = (a.getAttribute("aria-label") || a.textContent).trim();
      for (var i = 0; i < chips.length; i++) if (chips[i].slug === m[1]) return;
      chips.push({ slug: m[1], el: a });
    });
  }
  collectChips();
  if (!chips.length) return;   // page without a category bar: nothing to filter
  (anchor.parentNode || document.body).insertBefore(sec, anchor.nextSibling);

  // ---------- desk bylines + tool rows ----------
  var DESK = {
    'top-stories': 'News Desk', opinion: 'Editorial Board', 'india-civic': 'Civic Desk', politics: 'Parliament Desk',
    'schemes-policy': 'Policy Desk', 'stock-market': 'Markets Desk', 'company-news': 'Business Desk',
    'mf-insurance': 'Money Desk', 'finance-tax': 'Tax Desk', 'education-jobs': 'Education Desk', 'tech-cyber': 'Cyber Desk',
    international: 'Foreign Desk', entertainment: 'Entertainment Desk', 'horoscope-panchang': 'Astro Desk',
    'travel-weather': 'Weather Desk', sports: 'Sports Desk', economy: 'Economy Desk', 'geopolitics-conflict': 'Global Desk',
    'us-americas': 'Americas Desk', 'asia-neighbourhood': 'Neighbourhood Desk', 'global-economy-markets': 'World Markets Desk',
    'tech-ai': 'AI Desk', 'climate-science': 'Science Desk', 'global-sports': 'Sports Desk', 'culture-entertainment': 'Culture Desk',
    'opinion-explainers': 'Explainers Desk'
  };

  // ---------- decorative art for image-less stories (line washes, not photos) ----------
  var ART = {
    space: '<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="250" fill="#0D1B2E"/><circle cx="312" cy="74" r="62" fill="rgba(91,155,255,0.14)" stroke="rgba(180,212,248,0.18)"/><path d="M28 214 Q168 62 372 108" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.3" stroke-dasharray="4 6"/><circle cx="242" cy="96" r="5" fill="#7CC0FA"/><circle cx="88" cy="64" r="1.5" fill="rgba(255,255,255,0.6)"/></svg>',
    tech: '<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="#161826"/><rect x="44" y="34" width="312" height="172" rx="18" fill="none" stroke="rgba(255,255,255,0.10)"/><rect x="78" y="75" width="98" height="90" rx="14" fill="rgba(91,155,255,0.08)" stroke="rgba(91,155,255,0.45)" stroke-width="1.3"/><circle cx="272" cy="120" r="45" fill="rgba(255,197,61,0.06)" stroke="rgba(255,197,61,0.40)" stroke-width="1.3"/><line x1="176" y1="120" x2="227" y2="120" stroke="rgba(255,255,255,0.34)" stroke-dasharray="3 4"/><circle cx="176" cy="120" r="3.2" fill="#5B9BFF"/><circle cx="227" cy="120" r="3.2" fill="#FFC53D"/></svg>',
    civic: '<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="250" fill="#0D2426"/><g stroke="rgba(127,224,196,0.30)" stroke-width="1.2" fill="none"><polygon points="58,194 58,116 132,82 206,116 206,194"/><polygon points="184,194 184,102 268,66 344,102 344,194"/><line x1="28" y1="194" x2="372" y2="194" stroke="rgba(255,255,255,0.22)"/></g><line x1="78" y1="148" x2="322" y2="148" stroke="rgba(255,197,61,0.5)" stroke-width="1.5" stroke-dasharray="6 7"/><circle cx="78" cy="148" r="4" fill="#FFC53D"/><circle cx="322" cy="148" r="4" fill="#7FE0C4"/></svg>',
    money: '<svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="225" fill="#1F1912"/><g stroke="rgba(255,255,255,0.10)" fill="none"><line x1="34" y1="184" x2="366" y2="184"/><line x1="34" y1="142" x2="366" y2="142" stroke-dasharray="3 5"/><line x1="34" y1="100" x2="366" y2="100" stroke-dasharray="3 5"/></g><path d="M44 90 L118 90 L158 118 L242 118 L278 136 L354 136" fill="none" stroke="#D7B98A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="158" cy="118" r="3.8" fill="#D7B98A"/><circle cx="354" cy="136" r="5" fill="#F2EFE9"/></svg>',
    civic2: '<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="#101A2E"/><path d="M200 52 L292 96 L108 96 Z" fill="rgba(91,155,255,0.16)" stroke="rgba(147,197,253,0.5)" stroke-width="1.2"/><g stroke="rgba(147,197,253,0.5)" stroke-width="1.2"><line x1="130" y1="102" x2="130" y2="170"/><line x1="175" y1="102" x2="175" y2="170"/><line x1="225" y1="102" x2="225" y2="170"/><line x1="270" y1="102" x2="270" y2="170"/></g><line x1="90" y1="176" x2="310" y2="176" stroke="rgba(255,197,61,0.55)" stroke-width="2"/></svg>',
    play: '<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="250" fill="#0E2417"/><ellipse cx="200" cy="125" rx="150" ry="86" fill="none" stroke="rgba(134,239,172,0.35)" stroke-width="1.4"/><circle cx="200" cy="125" r="30" fill="none" stroke="rgba(134,239,172,0.5)"/><line x1="200" y1="60" x2="200" y2="95" stroke="rgba(255,197,61,0.6)" stroke-width="2"/><rect x="188" y="42" width="24" height="14" rx="3" fill="rgba(255,197,61,0.35)"/></svg>',
    film: '<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="#221226"/><rect x="60" y="52" width="280" height="140" rx="10" fill="rgba(255,122,0,0.07)" stroke="rgba(255,154,61,0.45)" stroke-width="1.3"/><g fill="rgba(255,197,61,0.5)"><rect x="46" y="60" width="9" height="12" rx="2"/><rect x="46" y="92" width="9" height="12" rx="2"/><rect x="46" y="124" width="9" height="12" rx="2"/><rect x="46" y="156" width="9" height="12" rx="2"/><rect x="345" y="60" width="9" height="12" rx="2"/><rect x="345" y="92" width="9" height="12" rx="2"/><rect x="345" y="124" width="9" height="12" rx="2"/><rect x="345" y="156" width="9" height="12" rx="2"/></g></svg>',
    globe: '<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="#0A1F33"/><circle cx="200" cy="120" r="76" fill="none" stroke="rgba(91,155,255,0.45)" stroke-width="1.3"/><ellipse cx="200" cy="120" rx="34" ry="76" fill="none" stroke="rgba(91,155,255,0.30)"/><line x1="124" y1="120" x2="276" y2="120" stroke="rgba(91,155,255,0.30)"/><path d="M136 82 Q200 102 264 82 M136 158 Q200 138 264 158" fill="none" stroke="rgba(255,197,61,0.4)"/></svg>'
  };
  var ART_BY_SLUG = {
    'top-stories': 'space', 'india-civic': 'civic', politics: 'civic2', economy: 'money',
    'schemes-policy': 'civic2', 'tech-cyber': 'tech',
    entertainment: 'film', sports: 'play', 'education-jobs': 'civic2', 'travel-weather': 'globe',
    opinion: 'globe', international: 'globe', 'us-americas': 'globe', 'asia-neighbourhood': 'globe',
    'global-economy-markets': 'money', 'tech-ai': 'tech', 'climate-science': 'space', 'global-sports': 'play',
    'culture-entertainment': 'film', 'opinion-explainers': 'globe', 'stock-market': 'money',
    'company-news': 'money', 'mf-insurance': 'money', 'finance-tax': 'money', 'horoscope-panchang': 'space'
  };

  // ---------- sample stories (only while the DB has zero posts) ----------
  // d = days back (0 = today), hh = IST hour of publish.
  var DEMO = [
    { id: 'd1', t: 'ISRO schedules next Gaganyaan orbital module recovery trial', s: 'Navy vessels and telemetry teams begin sea-state rehearsals ahead of the crew-module splashdown sequence.', b: ['Validates crew recovery safety before India flies humans.', 'Live Bay of Bengal tracking stream opens for viewing.'], c: ['top-stories', 'climate-science'], d: 0, hh: 9, a: 'space', desk: 'Science Desk' },
    { id: 'd2', t: 'RBI holds the repo rate; lenders may trim home-loan spreads', s: 'Policy minutes signal steady liquidity, leaving room for banks to lower rates for high-credit borrowers.', b: ['Existing EBR-linked EMIs stay unchanged this quarter.', 'Borrowers above a 750 score can negotiate lower spreads.'], c: ['top-stories', 'economy', 'finance-tax', 'stock-market', 'mf-insurance'], d: 0, hh: 14, a: 'money', desk: 'Economy Desk' },
    { id: 'd3', t: 'One portal now lists 12 central welfare scheme registries', s: 'Merger cuts duplicate KYC for applicants and pushes benefit dates closer to district offices.', b: ['Single login covers subsidy, pension and skilling registries.', 'Application status arrives by SMS in 11 languages.'], c: ['schemes-policy', 'india-civic', 'top-stories'], d: 0, hh: 11, a: 'civic2', desk: 'Policy Desk' },
    { id: 'd4', t: 'Assembly winter session opens with civic-fee waiver debate', s: 'Opposition tables a list of municipal charges it calls outdated; the government defends the calendar.', b: ['Waiver could affect property-tax bills in 8 city corporations.'], c: ['politics', 'india-civic'], d: 0, hh: 10, a: 'civic2', desk: 'Parliament Desk' },
    { id: 'd5', t: 'India squad named for the border-boxing Test series', s: 'Two debutants ride a domestic season of 900+ runs; selectors bank on pace for green tracks.', b: ['Selections follow a 3-day camp at the National Cricket Centre.'], c: ['sports', 'global-sports', 'top-stories'], d: 0, hh: 16, a: 'play', desk: 'Sports Desk' },
    { id: 'd6', t: 'IMD issues coastal nowcast for the Odisha-Andhra stretch', s: 'Squally weather with intermittent rain is likely over the next 24 hours; fishermen advised to stay at sea ports.', b: ['Hazard warnings now auto-sync to the travel-weather widget.', 'Flight delays at BBI are live in the travel desk table.'], c: ['travel-weather', 'india-civic', 'top-stories'], d: 0, hh: 8, a: 'globe', desk: 'Weather Desk' },
    { id: 'd7', t: 'EU and India finalise a cross-border AI safety audit framework', s: 'Shared standards streamline enterprise cloud while tightening user-data protection on both sides.', b: ['Indian SaaS firms avoid duplicate audits for EU clients.', 'Disclosure rules apply to consumer-facing AI chat tools.'], c: ['international', 'tech-ai', 'top-stories'], d: 1, hh: 12, a: 'tech', desk: 'Global Tech Desk' },
    { id: 'd8', t: 'Six-lane coastal highway links Paradip port to the industrial corridor', s: 'The revised DPR cuts freight transit times by 35% across two district hubs.', b: ['Cold-chain spoilage costs drop for coastal agri exports.', 'Phase-1 land notification is open for district review.'], c: ['india-civic', 'travel-weather', 'top-stories'], d: 1, hh: 13, a: 'civic', desk: 'Bhubaneswar Bureau' },
    { id: 'd9', t: 'UPSC announces 2027 examination calendar with new interview windows', s: 'Prelims move two weeks earlier; state PSCs get a shared question-bank pilot.', b: ['Calendar lands 6 months ahead \u2014 plan attempts before coaching windows.'], c: ['education-jobs', 'schemes-policy'], d: 1, hh: 10, a: 'civic2', desk: 'Education Desk' },
    { id: 'd10', t: 'Regional film sweeps the national awards; OTT window clarified', s: 'Jury prizes 4 performances and the sound design; the theatrical run extends two weeks.', b: ['Streaming release date now tied to the award tour.', 'Box-office recovery gives mid-budget studios a template.'], c: ['entertainment', 'culture-entertainment'], d: 1, hh: 18, a: 'film', desk: 'Culture Desk' },
    { id: 'd11', t: 'Fed cuts 25 bps; Indian IT and rate-sensitive stocks rally', s: 'The first cut of the year pulls the dollar index lower and eases oil pricing.', b: ['IT majors gain on EU/US deal-flow optimism.', 'Gold edges up as real yields fall.'], c: ['global-economy-markets', 'us-americas', 'stock-market', 'company-news'], d: 1, hh: 9, a: 'money', desk: 'Markets Desk' },
    { id: 'd12', t: 'Neighbourhood summit ends with a trade-facilitation pact', s: 'Tariff cuts on 60 goods lines plus a visa-on-arrival pilot for business travellers.', b: ['Exporters gain an 8-week customs lane.', 'Pact text is tabled for parliamentary review.'], c: ['asia-neighbourhood', 'geopolitics-conflict', 'international'], d: 2, hh: 11, a: 'globe', desk: 'Foreign Affairs Desk' },
    { id: 'd13', t: 'Cyber cells warn of a UPI phishing wave keyed to refund scams', s: 'Handlers report QR-swap kits; banks add a cooling window on new payee limits.', b: ['Check: refunds never ask you to scan first.', 'Enable transaction alerts on every linked account.'], c: ['tech-cyber', 'finance-tax', 'top-stories'], d: 0, hh: 15, a: 'tech', desk: 'Cyber Desk' },
    { id: 'd14', t: 'Editorial: budget the potholes before the next monsoon', s: 'Road-maintenance data is public and embarrassing. It should be as headline as the crime numbers.', c: ['opinion', 'opinion-explainers'], d: 2, hh: 7, a: 'civic', desk: 'Editorial Board' },
    { id: 'd15', t: 'Monetary policy recap: what the last 12 months did to your EMI', s: 'Repo moves were few, but base-rate resets shifted real costs across lenders.', c: ['economy', 'mf-insurance'], d: 3, hh: 12, a: 'money', desk: 'Economy Desk' }
  ];

  // ---------- state ----------
  var items = [];          // normalized stories, newest first
  var sample = false;
  var curCat = chips[0].slug;
  var todayKey = '';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function wallIST() { return Date.now() + 198e5; } // epoch shifted so getUTC* parts read the IST wall clock (fixed +05:30)
  function keyOf(wall) { var t = new Date(wall); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }
  function wallFromLocal(dateStr) {  // WP local date 'YYYY-MM-DDTHH:mm:ss' -> IST wall ms
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(dateStr));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : Date.UTC(+String(dateStr).slice(0, 4), 0, 1);
  }
  function plain(htmlStr) {
    try { return new DOMParser().parseFromString('<p>' + (htmlStr || '') + '</p>', 'text/html').body.textContent.replace(/\s+/g, ' ').trim(); }
    catch (e) { return String(htmlStr || ''); }
  }
  function demoWall(dBack, hh) {   // IST wall ms for a demo story dBack days ago at hour hh
    var t = new Date(wallIST());
    return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - dBack, hh, 0, 0);
  }
  function fmtKey(k, wordy) {
    var p = k.split('-');
    var dt = new Date(+p[0], +p[1] - 1, +p[2]);
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][dt.getMonth()];
    var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getDay()];
    return wordy ? mon + ' ' + dt.getDate() : wd + ' ' + mon + ' ' + dt.getDate();
  }

  // ---------- data ----------
  function getJSON(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); });
  }
  function fetchAllPosts() {
    var cb = Math.floor(Date.now() / 600000);   // 10-min bucket busts LiteSpeed's long cookieless REST cache; stays cached within the window
    var all = [];
    function page(n) {
      return getJSON(api + '/posts?per_page=100&page=' + n + '&orderby=date&order=desc&_fields=id,link,title,excerpt,date,categories&cb=' + cb)
        .catch(function () { return []; })
        .then(function (rs) {
          if (Array.isArray(rs)) all = all.concat(rs);
          if (Array.isArray(rs) && rs.length === 100 && n < 5) return page(n + 1);   // cap 500 posts
          return all;
        });
    }
    return page(1);
  }
  function load() {
    var cb = Math.floor(Date.now() / 600000);
    return Promise.all([
      fetchAllPosts(),
      getJSON(api + '/categories?per_page=100&_fields=id,slug,name&cb=' + cb).catch(function () { return []; })
    ]).then(function (rs) {
      var posts = Array.isArray(rs[0]) ? rs[0] : [];
      var cats = {};
      (Array.isArray(rs[1]) ? rs[1] : []).forEach(function (c) { cats[c.id] = c; });
      if (posts.length) {
        items = posts.map(function (p) {
          var slugs = (p.categories || []).map(function (id) { return cats[id] ? cats[id].slug : ''; }).filter(Boolean);
          var names = (p.categories || []).map(function (id) { return cats[id] ? cats[id].name : ''; }).filter(Boolean);
          var wall = wallFromLocal(p.date);
          return {
            id: 'p' + p.id, url: p.link, title: plain(p.title && p.title.rendered),
            summary: plain(p.excerpt && p.excerpt.rendered), bullets: [],
            cats: slugs, catName: (slugs.map(function (s) { return catByName[s]; }).filter(Boolean)[0]) || names[0] || 'News',
            wall: wall,
            key: keyOf(wall),
            img: '', art: ART_BY_SLUG[slugs[0]] || 'globe',
            desk: DESK[slugs[0]] || '', read: 3 + (p.id % 5), sample: false
          };
        });
      } else {
        sample = true;
        items = buildDemo();
      }
      items.sort(function (a, b) { return a.wall - b.wall; });
      items.reverse();
      todayKey = keyOf(wallIST());
    });
  }
  function buildDemo() {
    return DEMO.map(function (s) {
      var wall = demoWall(s.d, s.hh);
      return {
        id: s.id, url: '/news/', title: s.t, summary: s.s, bullets: s.b || [],
        cats: s.c, catName: catByName[s.c[0]] || s.c[0], wall: wall, key: keyOf(wall), img: '', art: s.a,
        desk: s.desk, read: 4, sample: true
      };
    });
  }

  // ---------- time label ----------
  function timeLabel(story) {
    if (story.key === todayKey) {
      var h = Math.floor((wallIST() - story.wall) / 36e5);
      if (h < 1) return 'Just now';
      if (h < 24) return h + 'h ago';
      return 'Today';
    }
    if (story.key === shiftDay(todayKey, -1)) return 'Yesterday';
    return fmtKey(story.key, true);
  }
  function shiftDay(k, n) {
    var p = k.split('-');
    var t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]) + n * 864e5);
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
  }

  // ---------- card builders (real DOM: REST titles never touch innerHTML) ----------
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function isFresh(story) { return story.key === todayKey && (wallIST() - story.wall) < 54e5; }
  function dotCls(art) { return art === 'money' ? ' gold' : art === 'play' ? ' green' : art === 'civic' ? ' teal' : ''; }
  function metaRow(story) {
    var m = el('div', 'shf-meta');
    var d = el('span', 'shf-dot' + dotCls(story.art));
    var c = el('span', null); c.textContent = story.catName;
    var s = el('span', 'meta-sep'); s.textContent = '\u00B7';
    var dt = el('span', 'meta-time'); dt.textContent = story.key === todayKey ? 'Today' : fmtKey(story.key, true);
    var s2 = el('span', 'meta-sep'); s2.textContent = '\u00B7';
    var rd = el('span', 'meta-time'); rd.textContent = (story.read || 4) + ' min read';
    m.appendChild(d); m.appendChild(c); m.appendChild(s); m.appendChild(dt); m.appendChild(s2); m.appendChild(rd);
    return m;
  }
  function mediaEl(story, ratioCls, bare) {
    var media = el('div', 'shf-media ' + (ratioCls || 'shf-r-tall'));
    if (story.img) {
      var img = document.createElement('img');
      img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
      img.width = 640; img.height = 360; img.src = story.img;
      media.appendChild(img);
    } else {
      media.innerHTML = ART[story.art] || ART.globe;
    }
    if (!bare) {
      var ov = el('div', 'shf-mov');
      if (isFresh(story)) {
        var lv = el('span', 'shf-live');
        lv.innerHTML = '<span class="shf-live-dot"></span>LIVE';
        ov.appendChild(lv);
      }
      var cp = el('span', 'shf-mcat');
      cp.innerHTML = '<span class="shf-dot' + dotCls(story.art) + '"></span>';
      cp.appendChild(document.createTextNode(story.catName));
      ov.appendChild(cp);
      media.appendChild(ov);
    }
    return media;
  }
  function footRow(story) {
    var f = el('footer', 'card-footer shf-foot');
    var d = el('span', 'shf-desk');
    d.textContent = (story.desk ? story.desk + ' \u00B7 ' : story.catName + ' \u00B7 ') + timeLabel(story);
    var acts = el('div', 'shf-acts');
    var bm = el('button', 'shf-ibtn' + (mark(story) ? ' on' : ''), bookMarkSVG(mark(story)));
    bm.type = 'button';
    bm.setAttribute('aria-label', 'Save to reading list');
    bm.setAttribute('aria-pressed', mark(story) ? 'true' : 'false');
    bm.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      toggleMark(story);
      bm.className = 'shf-ibtn' + (mark(story) ? ' on' : '');
      bm.innerHTML = bookMarkSVG(mark(story));
      bm.setAttribute('aria-pressed', mark(story) ? 'true' : 'false');
      toast(mark(story) ? 'Saved to reading list' : 'Removed from reading list');
    });
    var sh = el('button', 'shf-ibtn', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>');
    sh.type = 'button'; sh.setAttribute('aria-label', 'Share article');
    sh.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); share(story); });
    acts.appendChild(bm); acts.appendChild(sh);
    f.appendChild(d); f.appendChild(acts);
    return f;
  }
  function bookMarkSVG(on) {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="' + (on ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>';
  }
  // ---------- uniform card (equal size: media + meta + clamped title + clamped summary + footer) ----------
  function storyBody(box, story) {
    box.appendChild(mediaEl(story, 'shf-r-mid'));
    box.appendChild(metaRow(story));
    var h = el('h3', 'shf-ttl'); var a = el('a', 'shf-link'); a.href = story.url; a.textContent = story.title; h.appendChild(a);
    box.appendChild(h);
    var p = el('p', 'shf-sum'); p.textContent = story.summary || (story.bullets[0] || ''); box.appendChild(p);
    box.appendChild(footRow(story));
  }
  function card(story) {
    var art = el('article', 'shf-card');
    storyBody(art, story);
    return art;
  }

  // ---------- pagination: numbered circles + auto-append next page near the bottom ----------
  var PAGE = 9;
  var curPage = 1, totalPages = 1, viewStart = 1;   // viewStart = first page currently shown (deep links show one page only)

  function filtered(slug) {
    return items.filter(function (st) { return st.cats.indexOf(slug) > -1; });
  }
  function paint(append) {
    var f = filtered(curCat);
    var upto = Math.min(curPage * PAGE, f.length);
    if (append) {
      for (var i = Math.min((curPage - 1) * PAGE, f.length); i < upto; i++) grid.appendChild(card(f[i]));
    } else {
      grid.innerHTML = '';
      if (!upto) {
        var e = el('div', 'shf-empty');
        var b = el('b'); b.textContent = (catByName[curCat] || curCat) + ' \u2014 no stories filed here yet.';
        var s = el('span'); s.textContent = 'Pick another category above; new stories publish through the day.';
        e.appendChild(b); e.appendChild(s); grid.appendChild(e);
      }
      for (var j = (viewStart - 1) * PAGE; j < upto; j++) grid.appendChild(card(f[j]));
    }
    ensureNote();
    grid.setAttribute('aria-busy', 'false');
    renderPages();
  }
  function ensureNote() {
    if (sample && !document.getElementById('shfSampleNote')) {
      var note = el('div', 'shf-sample-note'); note.id = 'shfSampleNote';
      note.textContent = 'Sample stories \u2014 placeholder content while the newsroom pipeline is empty. Published posts replace these automatically.';
      sec.insertBefore(note, grid);
    }
  }
  function pageList(cur, n) {   // 1 2 3 ... 12 13 pattern
    var out = [];
    for (var i = 1; i <= n; i++) {
      if (i === 1 || i === n || Math.abs(i - cur) <= 1) out.push(i);
      else if (out[out.length - 1] !== 'dots') out.push('dots');
    }
    return out;
  }
  function renderPages() {
    var hadFocus = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('shf-pg') ? document.activeElement.textContent.trim() : '';
    pages.innerHTML = '';
    if (totalPages <= 1) { pages.hidden = true; return; }
    pages.hidden = false;
    var pv = el('button', 'shf-pnav'); pv.type = 'button'; pv.innerHTML = CHEV_L;
    pv.setAttribute('aria-label', 'Previous page'); pv.disabled = curPage <= 1;
    pv.addEventListener('click', function () { goPage(curPage - 1); });
    pages.appendChild(pv);
    pageList(curPage, totalPages).forEach(function (n) {
      if (n === 'dots') { var d = el('span', 'shf-pdots'); d.textContent = '\u2026'; pages.appendChild(d); return; }
      var b = el('button', 'shf-pg'); b.type = 'button'; b.textContent = n;
      b.setAttribute('aria-label', 'Page ' + n);
      if (n === curPage) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', function () { goPage(n); });
      pages.appendChild(b);
    });
    var nx = el('button', 'shf-pnav'); nx.type = 'button'; nx.innerHTML = CHEV_R;
    nx.setAttribute('aria-label', 'Next page'); nx.disabled = curPage >= totalPages;
    nx.addEventListener('click', function () { goPage(curPage + 1); });
    pages.appendChild(nx);
    if (hadFocus) {   // keep keyboard focus on the pager across repaints
      var again = Array.prototype.filter.call(pages.querySelectorAll('.shf-pg'), function (x) { return x.textContent.trim() === hadFocus; })[0] || pages.querySelector('.shf-pg');
      if (again) again.focus();
    }
  }
  function feedTop() {   // grid top just under the sticky header + category bar
    var nav = document.querySelector('.sh-catnav');
    var hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sh-header-h')) || 82;
    var off = hdr + (nav ? nav.offsetHeight + 12 : 56);
    return Math.max(0, sec.getBoundingClientRect().top + window.scrollY - off);
  }
  var lastJump = 0;
  function goPage(n) {
    if (n < 1 || n > totalPages || n === curPage) return;
    viewStart = curPage = n;   // a page click shows that page; scrolling down then appends the next ones
    paint(false);
    lastJump = Date.now();
    navMode = 'push'; syncHash();
    sr.textContent = 'Page ' + curPage + ' of ' + totalPages + ': ' + (catByName[curCat] || curCat) + '.';
    window.scrollTo({ top: feedTop(), behavior: 'smooth' });
  }
  function checkSentinel() {
    if (curPage >= totalPages) return;
    if (sent.getBoundingClientRect().top > window.innerHeight + 800) return;   // same preload distance as rootMargin
    if (Date.now() - lastJump <= 1500) return;   // just jumped: the next scroll/observer event retries
    curPage++;
    paint(true);
    syncHash();
    setTimeout(checkSentinel, 400);   // tall viewports: keep loading while the sentinel stays in view
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) checkSentinel();
    }, { rootMargin: '0px 0px 800px 0px' }).observe(sent);
  }
  // the sentinel stays "intersecting" across appends, so the observer alone can miss pages — scroll events re-check
  window.addEventListener('scroll', checkSentinel, { passive: true });

  function render() {
    lastJump = Date.now();   // stop the observer instantly re-appending after a category switch / popstate
    if (curCat === 'top-stories') { curPage = viewStart = totalPages = 1; renderRail(); syncHash(); return; }
    var f = filtered(curCat);
    totalPages = Math.max(1, Math.ceil(f.length / PAGE));
    if (curPage > totalPages) curPage = totalPages;
    viewStart = curPage;
    paint(false);
    syncHash();
  }

  // ---------- Top Stories view: one card per category; liquid-glass arrows page through that category ----------
  function renderRail() {
    grid.innerHTML = '';
    chips.forEach(function (c) {
      if (c.slug === 'top-stories') return;
      var list = filtered(c.slug);
      if (list.length) grid.appendChild(railCard(c, list));
    });
    ensureNote();
    grid.setAttribute('aria-busy', 'false');
    pages.hidden = true;
  }
  function railCard(c, list) {
    var art = el('article', 'shf-card shf-rail');
    var name = catByName[c.slug] || c.slug;
    var body = el('div', 'shf-rail-body');
    var idx = 0;
    var cnt = el('span', 'shf-rail-n');
    function fill() {
      body.innerHTML = '';
      var st = Object.assign({}, list[idx]); st.catName = name;   // pill says the desk, not "Top Stories"
      storyBody(body, st);
      cnt.textContent = (idx + 1) + '/' + list.length;
    }
    function step(d) {
      idx = (idx + d + list.length) % list.length;
      fill();
      art.classList.remove('shf-swap'); void art.offsetWidth; art.classList.add('shf-swap');
    }
    var prev = el('button', 'shf-gbtn'); prev.type = 'button'; prev.innerHTML = CHEV_L; prev.setAttribute('aria-label', 'Previous story in ' + name);
    var next = el('button', 'shf-gbtn'); next.type = 'button'; next.innerHTML = CHEV_R; next.setAttribute('aria-label', 'Next story in ' + name);
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    var pg = el('div', 'shf-rail-pg');   // glass pager chip, top-right of the card
    pg.appendChild(prev); pg.appendChild(cnt); pg.appendChild(next);
    art.appendChild(body); art.appendChild(pg);
    fill();
    return art;
  }
  function syncChips() {
    chips.forEach(function (c) {
      var on = c.slug === curCat;
      c.el.classList.toggle('is-active', on);
      if (on) c.el.setAttribute('aria-current', 'true'); else c.el.removeAttribute('aria-current');
    });
    if (window.dispatchEvent) window.dispatchEvent(new Event('resize'));   // let the catbar pill retarget
  }
  function setCat(slug, focus) {
    curCat = slug;
    curPage = 1;
    navMode = 'push';
    syncChips();
    render();
    sr.textContent = 'Showing ' + (catByName[slug] || slug) + '.';
    if (focus && sec.getBoundingClientRect) window.scrollTo({ top: feedTop(), behavior: 'smooth' });
  }


  var booted = false, navMode = 'replace';
  function syncHash() {
    var want = '#feed/' + curCat + (curPage > 1 ? '/p/' + curPage : '');
    if (location.hash !== want) {
      try {
        if (booted && navMode === 'push') history.pushState(null, '', location.pathname + location.search + want);
        else history.replaceState(null, '', location.pathname + location.search + want);
      } catch (e) {}
    }
    booted = true; navMode = 'replace';
  }
  window.addEventListener('popstate', function () {
    if (hashRoute()) { syncChips(); render(); return; }
    curCat = chips[0].slug; curPage = 1; syncChips(); render();   // back to a plain /news/ URL: reset the feed too
  });

  // ---------- bookmarks + share ----------
  function mark(story) {
    try { return !!JSON.parse(localStorage.getItem('shf-bm') || '{}')[story.id]; } catch (e) { return false; }
  }
  function toggleMark(story) {
    var m = {};
    try { m = JSON.parse(localStorage.getItem('shf-bm') || '{}'); } catch (e) {}
    if (m[story.id]) delete m[story.id]; else m[story.id] = 1;
    try { localStorage.setItem('shf-bm', JSON.stringify(m)); } catch (e) {}
  }
  function share(story) {
    var u = story.url && story.url.charAt(0) === '/' ? location.origin + story.url : story.url;
    if (navigator.share) { navigator.share({ title: story.title + ' \u2014 SaralHelp', url: u }).catch(function () {}); return; }
    var tmp = el('textarea'); tmp.value = u + ' \u2014 ' + story.title;
    tmp.style.position = 'fixed'; tmp.style.opacity = '0';
    document.body.appendChild(tmp); tmp.select();
    try { if (document.execCommand('copy')) toast('Link copied to clipboard'); else toast('Copy this link: ' + u.slice(0, 32) + '...'); } catch (e) { toast('Copy this link: ' + u.slice(0, 32) + '...'); }
    document.body.removeChild(tmp);
  }
  var toastTimer = null;
  var toastEl = el('div', 'shf-toast');
  toastEl.setAttribute('role', 'status');
  toastEl.innerHTML = '<span class="shf-toast-dot"></span><span id="shfToastTx"></span>';
  document.body.appendChild(toastEl);
  function toast(msg) {
    toastEl.lastChild.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2500);
  }

  // ---------- category bar: pinned while scrolling down, released while scrolling up (user scrolls only) ----------
  var lastY = window.scrollY, userIntent = 0;
  function markIntent() { userIntent = Date.now(); }
  ['wheel', 'touchmove', 'touchend'].forEach(function (ev) {   // touchend keeps momentum scrolling counted
    window.addEventListener(ev, markIntent, { passive: true });
  });
  window.addEventListener('keydown', function (e) {           // only page-scroll keys, not typing in search
    if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| |Spacebar)$/.test(e.key)) markIntent();
  });
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    // programmatic jumps (pagination, chip clicks) keep the bar pinned
    if (Date.now() - lastJump < 1400 || Date.now() - userIntent > 900) {
      lastY = y;
      if (y > 140) document.body.classList.remove('shf-scr-up');
      return;
    }
    if (y > lastY + 6) document.body.classList.remove('shf-scr-up');
    else if (y < lastY - 6 && y > 140) document.body.classList.add('shf-scr-up');
    lastY = y;
  }, { passive: true });

  // ---------- chip interception: category chips filter in place, no navigation ----------
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.sh-catnav button')) {
      // India/International switch rebuilds the bar: re-collect chips so filtering stays in place
      setTimeout(function () { collectChips(); syncChips(); if (!catByName[curCat]) curCat = 'top-stories'; render(); }, 80);
    }
    var a = e.target.closest && e.target.closest('.sh-catnav a[href*="/category/"]');
    if (!a) return;
    var m = a.getAttribute('href').match(/category\/([a-z0-9-]+)/);
    if (!m) return;
    if (!catByName[m[1]]) collectChips();          // region switch may have rebuilt the bar since boot
    if (!catByName[m[1]]) return;                  // still unknown: let the real link navigate
    e.preventDefault();
    setCat(m[1], true);
  });

  function hashRoute() {
    var m = location.hash.match(/^#?feed\/([a-z0-9-]+)(?:\/p\/(\d+))?/);
    if (m && catByName[m[1]]) { curCat = m[1]; curPage = parseInt(m[2], 10) || 1; return true; }
    return false;
  }

  // ---------- boot ----------
  todayKey = keyOf(wallIST());
  function boot() { hashRoute(); syncChips(); render(); }
  load().then(boot).catch(function () {
    sample = true;
    items = buildDemo();
    items.sort(function (a, b) { return a.wall - b.wall; });
    items.reverse();
    todayKey = keyOf(wallIST());
    boot();
  });
})();
