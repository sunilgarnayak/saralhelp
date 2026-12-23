/* SaralHelp News Feed \u2014 uniform 3-column story grid under the category bar.
   Served from R2 at https://saralhelp.com/media/site/news-feed.vN.js (immutable; bump version on every change).
   Behaviour: Top Stories shows ONE card per category (its newest story), each paged to that category's
   previous stories by the arrow in the card's right corner; clicking any other chip shows that category's full paginated feed (9 per page,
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
    '<div id="shfGrid" class="shf-masonry" role="feed" aria-busy="true" aria-label="News stories"></div>' +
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
    film: '<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="#191410"/><rect x="60" y="52" width="280" height="140" rx="10" fill="rgba(255,122,0,0.07)" stroke="rgba(255,154,61,0.45)" stroke-width="1.3"/><g fill="rgba(255,197,61,0.5)"><rect x="46" y="60" width="9" height="12" rx="2"/><rect x="46" y="92" width="9" height="12" rx="2"/><rect x="46" y="124" width="9" height="12" rx="2"/><rect x="46" y="156" width="9" height="12" rx="2"/><rect x="345" y="60" width="9" height="12" rx="2"/><rect x="345" y="92" width="9" height="12" rx="2"/><rect x="345" y="124" width="9" height="12" rx="2"/><rect x="345" y="156" width="9" height="12" rx="2"/></g></svg>',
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
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    var t = new Date(String(dateStr)).getTime();   // malformed date: never let NaN poison sort keys
    return isNaN(t) ? Date.UTC(2026, 0, 1) : t;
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
      return getJSON(api + '/posts?per_page=100&page=' + n + '&orderby=date&order=desc&_fields=id,link,title,excerpt,date,categories,featured_media,meta&cb=' + cb)
        .catch(function () { return []; })
        .then(function (rs) {
          if (Array.isArray(rs)) all = all.concat(rs);
          if (Array.isArray(rs) && rs.length === 100 && n < 5) return page(n + 1);   // cap 500 posts
          return all;
        });
    }
    return page(1);
  }
  function pickImg(m) {   // card-sized crop preferred over the full-size original
    if (!m) return '';
    var s = m.media_details && m.media_details.sizes;
    return (s && ((s.medium_large && s.medium_large.source_url) || (s.large && s.large.source_url) || (s.medium && s.medium.source_url))) || m.source_url || '';
  }
  var mediaMap = {};   // featured-media id -> media object; filled after first paint
  function fetchMediaMap(ids, cb) {   // REST drops _embedded when _fields is set, so resolve featured media in bulk instead
    var out = {};
    if (!ids.length) return Promise.resolve(out);
    var chunks = [];
    for (var i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
    return Promise.all(chunks.map(function (chunk) {
      return getJSON(api + '/media?include=' + chunk.join(',') + '&per_page=100&_fields=id,source_url,media_details&cb=' + cb).catch(function () { return []; });
    })).then(function (groups) {
      groups.forEach(function (g) { (Array.isArray(g) ? g : []).forEach(function (m) { out[m.id] = m; }); });
      return out;
    });
  }
  function applyImages() {   // swap SVG art for the real photo on cards already on screen
    var withImg = {};
    items.forEach(function (st) { if (st.img) withImg[st.id] = st; });
    Array.prototype.forEach.call(sec.querySelectorAll('.shf-card'), function (cardEl) {
      if (cardEl.__railRefresh) { cardEl.__railRefresh(); return; }   // rail card: fill() re-reads the live story, which now carries img
      var st = withImg[cardEl.getAttribute('data-shf-id')];
      if (!st) return;
      var media = cardEl.querySelector('.shf-media');
      if (!media || media.querySelector('img')) return;
      var img = document.createElement('img');
      img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
      img.width = 640; img.height = 360; img.src = st.img;
      var mov = media.querySelector('.shf-mov');
      media.innerHTML = '';
      media.appendChild(img);
      if (mov) media.appendChild(mov);
    });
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
      var mediaIds = [];
      posts.forEach(function (p) { if (p.featured_media && mediaIds.indexOf(p.featured_media) === -1) mediaIds.push(p.featured_media); });
      if (posts.length) {
        items = posts.map(function (p) {
          var slugs = (p.categories || []).map(function (id) { return cats[id] ? cats[id].slug : ''; }).filter(Boolean);
          var names = (p.categories || []).map(function (id) { return cats[id] ? cats[id].name : ''; }).filter(Boolean);
          var wall = wallFromLocal(p.date);
          var card = null;                                    // _sh_card: AI-generated dek + "means" points (see agent/generate/means-backfill.mjs)
          try { card = p.meta && p.meta._sh_card ? JSON.parse(p.meta._sh_card) : null; } catch (e) { card = null; }
          var means = card && Array.isArray(card.points) ? card.points.filter(function (x) { return typeof x === 'string' && x.trim(); }) : [];
          return {
            id: 'p' + p.id, url: p.link, title: plain(p.title && p.title.rendered),
            summary: (card && card.dek) || plain(p.excerpt && p.excerpt.rendered), bullets: [],
            means: means,
            cats: slugs, catName: (slugs.map(function (s) { return catByName[s]; }).filter(Boolean)[0]) || names[0] || 'News',
            wall: wall,
            key: keyOf(wall),
            fm: p.featured_media || 0, img: pickImg(mediaMap[p.featured_media]), art: ART_BY_SLUG[slugs[0]] || 'globe',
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
      if (mediaIds.length) fetchMediaMap(mediaIds, cb).then(function (map) {   // never blocks paint: cards draw with art, photos swap in when ready
        mediaMap = map;
        items.forEach(function (st) { if (st.fm && !st.img) st.img = pickImg(map[st.fm]); });
        applyImages();
      }).catch(function () {});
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
  function metaRow(story) {
    var m = el('div', 'shf-meta');
    var c = el('span', 'shf-chip');                       // category chip: the card's one tinted element
    c.appendChild(document.createTextNode(story.catName));
    var dt = el('span', 'meta-time'); dt.textContent = story.key === todayKey ? 'Today' : fmtKey(story.key, true);
    m.appendChild(c); m.appendChild(dt);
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
      var svg = media.firstElementChild;   // fill the frame like a photo instead of letterboxing blank bands
      if (svg && svg.tagName.toLowerCase() === 'svg') svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    }
    if (!bare && isFresh(story)) {   // LIVE flag on the media; the category is the chip under it
      var ov = el('div', 'shf-mov');
      var lv = el('span', 'shf-live');
      lv.innerHTML = '<span class="shf-live-dot"></span>LIVE';
      ov.appendChild(lv);
      media.appendChild(ov);
    }
    return media;
  }
  function footRow(story) {
    var f = el('footer', 'card-footer shf-foot');
    var d = el('span', 'shf-desk');
    d.textContent = story.desk || story.catName;   // desk only: no relative-time label on cards
    f.appendChild(d);
    return f;
  }
  // ---------- "What it means for you": 3 one-line points from _sh_card meta ----------
  // Rendered only when the AI-generated data exists — the card never invents points client-side.
  var MEANS_SKIP = { sports: 1, 'global-sports': 1, entertainment: 1, 'culture-entertainment': 1 };
  // Label follows the story's categories (first mapped slug wins, matching the chip) — keep
  // these buckets in sync with the impact lens in agent/prompts/prompt-m-means.md and
  // agent/generate/means-backfill.mjs.
  var MEANS_LABEL = {
    economy: 'What it means for your money', 'finance-tax': 'What it means for your money', 'mf-insurance': 'What it means for your money',
    'stock-market': 'What it means for your money', 'global-economy-markets': 'What it means for your money', 'company-news': 'What it means for your money',
    politics: 'What it changes for you', 'schemes-policy': 'What it changes for you', 'india-civic': 'What it changes for you',
    'education-jobs': 'What it means for your career',
    'tech-ai': 'What it means for your data', 'tech-cyber': 'What it means for your data',
    international: 'What it means for India', 'geopolitics-conflict': 'What it means for India', 'us-americas': 'What it means for India', 'asia-neighbourhood': 'What it means for India',
    'climate-science': 'Why it matters to you', 'travel-weather': 'What to watch out for',
    'horoscope-panchang': 'For your day',
    opinion: 'The takeaway', 'opinion-explainers': 'The takeaway'
  };
  // Per-bucket identity: the label comes from MEANS_LABEL; the bucket picks the accent colour
  // (CSS tokens) and the Fluent icon trio stamped on the three points.
  var MEANS_BUCKET = {
    economy: 'money', 'finance-tax': 'money', 'mf-insurance': 'money', 'stock-market': 'money', 'global-economy-markets': 'money', 'company-news': 'money',
    politics: 'rules', 'schemes-policy': 'rules', 'india-civic': 'rules',
    'education-jobs': 'career',
    'tech-ai': 'data', 'tech-cyber': 'data',
    international: 'world', 'geopolitics-conflict': 'world', 'us-americas': 'world', 'asia-neighbourhood': 'world',
    'climate-science': 'climate', 'travel-weather': 'weather',
    'horoscope-panchang': 'horoscope',
    opinion: 'opinion', 'opinion-explainers': 'opinion'
  };
  var MEANS_ICONS = {
    money: ['wallet', 'trending', 'shield'], rules: ['gov', 'handshake', 'check'], career: ['briefcase', 'gradcap', 'rocket'],
    data: ['lock', 'sparkle', 'phonelaptop'], world: ['globe', 'flag', 'earth'], climate: ['leaf', 'water', 'earth'],
    weather: ['rain', 'umbrella', 'alert'], horoscope: ['star', 'clock', 'calendar'], opinion: ['bulb', 'chat', 'eye'],
    default: ['person', 'globe', 'check']
  };
  // Fluent 20px regular icon paths (microsoft/fluentui-system-icons, MIT), fill stripped; tinted by CSS currentColor
  var MEANS_ICONS_PATHS = {
    wallet: '<path d="M13.5 11C13.2239 11 13 11.2239 13 11.5C13 11.7761 13.2239 12 13.5 12H14.5C14.7761 12 15 11.7761 15 11.5C15 11.2239 14.7761 11 14.5 11H13.5ZM3 4.5C3 3.67157 3.67157 3 4.5 3H14C15.1046 3 16 3.89543 16 5V5.26756C16.5978 5.61337 17 6.25972 17 7V15C17 16.1046 16.1046 17 15 17H5.5C4.11929 17 3 15.8807 3 14.5V4.5ZM14 4H4.5C4.22386 4 4 4.22386 4 4.5C4 4.77614 4.22386 5 4.5 5H15C15 4.44772 14.5523 4 14 4ZM4.5 6C4.32468 6 4.15639 5.96992 4 5.91465V14.5C4 15.3284 4.67157 16 5.5 16H15C15.5523 16 16 15.5523 16 15V7C16 6.44772 15.5523 6 15 6H4.5Z"/>',
    trending: '<path d="M17.9621 5.30861C17.9377 5.24964 17.9015 5.19439 17.8536 5.14645C17.8056 5.09851 17.7504 5.06234 17.6914 5.03794C17.6324 5.01349 17.5678 5 17.5 5H11.5C11.2239 5 11 5.22386 11 5.5C11 5.77614 11.2239 6 11.5 6H16.2929L10.5 11.7929L8.35355 9.64645C8.15829 9.45118 7.84171 9.45118 7.64645 9.64645L2.14645 15.1464C1.95118 15.3417 1.95118 15.6583 2.14645 15.8536C2.34171 16.0488 2.65829 16.0488 2.85355 15.8536L8 10.7071L10.1464 12.8536C10.3417 13.0488 10.6583 13.0488 10.8536 12.8536L17 6.70711V11.5C17 11.7761 17.2239 12 17.5 12C17.7761 12 18 11.7761 18 11.5V5.5C18 5.43221 17.9865 5.36756 17.9621 5.30861Z"/>',
    shield: '<path d="M9.72265 2.08397C9.8906 1.97201 10.1094 1.97201 10.2774 2.08397C12.2155 3.3761 14.3117 4.1823 16.5707 4.50503C16.817 4.54021 17 4.75117 17 5V9.5C17 9.53323 16.9998 9.56638 16.9995 9.59945C16.6829 9.43763 16.3485 9.30559 16 9.20703V5.42787C14.0146 5.09055 12.1473 4.39606 10.4009 3.34583L10 3.09715L9.59914 3.34583C7.85275 4.39606 5.98541 5.09055 4 5.42787V9.5C4 12.7423 5.79804 15.1434 9.47811 16.7463C9.67284 17.1809 9.92235 17.5857 10.2179 17.9519L10.1795 17.9667C10.064 18.0111 9.93604 18.0111 9.82051 17.9667C5.30699 16.2307 3 13.3913 3 9.5V5C3 4.75117 3.18297 4.54021 3.42929 4.50503C5.68833 4.1823 7.78446 3.3761 9.72265 2.08397ZM19 14.5C19 16.9853 16.9853 19 14.5 19C12.0147 19 10 16.9853 10 14.5C10 12.0147 12.0147 10 14.5 10C16.9853 10 19 12.0147 19 14.5ZM16.8536 12.6464C16.6583 12.4512 16.3417 12.4512 16.1464 12.6464L13.5 15.2929L12.8536 14.6464C12.6583 14.4512 12.3417 14.4512 12.1464 14.6464C11.9512 14.8417 11.9512 15.1583 12.1464 15.3536L13.1464 16.3536C13.3417 16.5488 13.6583 16.5488 13.8536 16.3536L16.8536 13.3536C17.0488 13.1583 17.0488 12.8417 16.8536 12.6464Z"/>',
    gov: '<path d="M9 2.5C9 2.22386 9.22386 2 9.5 2H12.5C12.7761 2 13 2.22386 13 2.5V3.5C13 3.77614 12.7761 4 12.5 4H10V5C12.7614 5 15 7.23858 15 10V11H16C17.1046 11 18 11.8954 18 13V17C18 17.5523 17.5523 18 17 18H3C2.44772 18 2 17.5523 2 17V13C2 11.8954 2.89543 11 4 11H5V10C5 7.58104 6.71776 5.56329 9 5.10002V2.5ZM16 12H14.5C14.2239 12 14 11.7761 14 11.5V10C14 7.79086 12.2091 6 10 6C7.79086 6 6 7.79086 6 10V11.5C6 11.7761 5.77614 12 5.5 12H4C3.44772 12 3 12.4477 3 13V17H8V15C8 14.4477 8.44772 14 9 14H11C11.5523 14 12 14.4477 12 15V17H17V13C17 12.4477 16.5523 12 16 12ZM6 13.5C6 13.2239 5.77614 13 5.5 13C5.22386 13 5 13.2239 5 13.5V15.5C5 15.7761 5.22386 16 5.5 16C5.77614 16 6 15.7761 6 15.5V13.5ZM15 13.5C15 13.2239 14.7761 13 14.5 13C14.2239 13 14 13.2239 14 13.5V15.5C14 15.7761 14.2239 16 14.5 16C14.7761 16 15 15.7761 15 15.5V13.5ZM8.5 9C8.22386 9 8 9.22386 8 9.5V11.5C8 11.7761 8.22386 12 8.5 12C8.77614 12 9 11.7761 9 11.5V9.5C9 9.22386 8.77614 9 8.5 9ZM12 9.5C12 9.22386 11.7761 9 11.5 9C11.2239 9 11 9.22386 11 9.5V11.5C11 11.7761 11.2239 12 11.5 12C11.7761 12 12 11.7761 12 11.5V9.5ZM9 17H11V15H9V17Z"/>',
    handshake: '<path d="M10.2443 3.01172C10.0868 3.01172 9.94636 3.0845 9.85471 3.19825L9.76531 3.26391C8.03947 2.72959 6.07154 3.12226 4.70154 4.44192C3.48555 5.61323 3.0277 7.23829 3.328 8.75128C3.31091 8.76642 3.29407 8.78196 3.2775 8.79792L2.49917 9.54766C1.86242 10.161 1.86242 11.1554 2.49917 11.7688C2.89675 12.1518 3.44857 12.2956 3.96202 12.2003C4.02468 12.489 4.17232 12.7639 4.40493 12.988C4.712 13.2837 5.11107 13.4369 5.51341 13.4474C5.52426 13.835 5.68325 14.2195 5.99038 14.5154C6.29745 14.8112 6.69652 14.9643 7.09887 14.9748C7.10974 15.3624 7.26873 15.7469 7.57583 16.0427C8.17895 16.6237 9.13703 16.6544 9.77764 16.1347L10.2149 16.5559C10.8549 17.1725 11.8926 17.1725 12.5327 16.5559C12.8386 16.2612 12.9983 15.8792 13.0117 15.4933C13.4114 15.481 13.8072 15.3279 14.1124 15.034C14.4183 14.7394 14.5772 14.357 14.5893 13.9712C14.9844 13.9559 15.3747 13.803 15.6764 13.5124C15.9189 13.2787 16.0691 12.9899 16.127 12.6878C16.6338 12.7745 17.175 12.6293 17.5666 12.2521C18.2033 11.6388 18.2033 10.6443 17.5666 10.031L16.8477 9.33849L16.9936 8.7879C17.2916 7.6637 17.1413 6.47324 16.5746 5.45236C15.7385 3.94614 14.1165 3.01562 12.3619 3.01562L11.1326 3.01562C11.0797 3.01303 11.0265 3.01172 10.973 3.01172H10.2443ZM12.6968 6.72764L15.1022 9.04465L15.1051 9.04746L16.8464 10.7247C17.0854 10.9549 17.0854 11.3281 16.8464 11.5584C16.6074 11.7886 16.2199 11.7886 15.9809 11.5584L14.6596 10.2855C14.564 10.1935 14.4345 10.1419 14.2994 10.1419C14.1644 10.1419 14.0348 10.1935 13.9393 10.2855L13.9261 10.2983C13.7272 10.4899 13.7272 10.8005 13.9261 10.9921L14.9562 11.9843C15.1954 12.2147 15.1954 12.5882 14.9562 12.8186C14.738 13.0288 14.3953 13.0474 14.1557 12.8736C13.9522 12.7259 13.6667 12.7459 13.4874 12.9203C13.3081 13.0947 13.2903 13.3699 13.4456 13.5645C13.63 13.7954 13.6119 14.1286 13.3922 14.3402C13.171 14.5533 12.8218 14.5694 12.5819 14.3879C12.3796 14.2348 12.0906 14.2511 11.9082 14.4257C11.7258 14.6004 11.7072 14.8786 11.8649 15.0744C12.0534 15.3084 12.0356 15.6472 11.8124 15.8622C11.5702 16.0956 11.1774 16.0956 10.9351 15.8622L10.5021 15.4451L10.66 15.293C11.2968 14.6796 11.2968 13.6852 10.66 13.0718C10.353 12.7761 9.95389 12.6229 9.55155 12.6124C9.54068 12.2248 9.38169 11.8403 9.07459 11.5445C8.76752 11.2487 8.36844 11.0956 7.9661 11.0851C7.95526 10.6974 7.79627 10.3129 7.48914 10.0171C7.09156 9.63411 6.53973 9.49026 6.02629 9.58554C5.96363 9.29691 5.81599 9.02199 5.58338 8.79792C5.22955 8.4571 4.75356 8.30566 4.29117 8.34361C4.13627 7.20439 4.51314 6.0109 5.42175 5.13567C6.31885 4.27154 7.53801 3.90672 8.70705 4.0412L7.25288 5.10928C6.46627 5.68705 6.31792 6.78377 6.92277 7.54975C7.51917 8.30504 8.62451 8.45456 9.40014 7.88486L10.9757 6.72764H12.6968ZM7.84486 5.91524L10.4365 4.01172H10.973C11.0134 4.01172 11.0535 4.01279 11.0933 4.01491C11.1021 4.01539 11.111 4.01562 11.1199 4.01562L12.3619 4.01562C13.7664 4.01562 15.0468 4.76052 15.7003 5.93771C16.1425 6.7342 16.2583 7.65908 16.027 8.53172L16.0243 8.54203L13.2646 5.87452C13.1707 5.78049 13.0434 5.72764 12.9106 5.72764H10.8118C10.7053 5.72764 10.6016 5.76163 10.5158 5.82466L8.80816 7.0789C8.46671 7.3297 7.97014 7.26253 7.70759 6.93003C7.45348 6.60822 7.51438 6.15797 7.84486 5.91524ZM8.28663 14.5246L8.29625 14.5154L9.07459 13.7657L9.08404 13.7565C9.3237 13.5354 9.70403 13.5385 9.93982 13.7656C10.1788 13.9958 10.1788 14.369 9.93982 14.5992L9.16149 15.349C8.9225 15.5792 8.53503 15.5792 8.29604 15.349C8.06024 15.1218 8.0571 14.7554 8.28663 14.5246ZM8.36378 13.0626L8.35416 13.0718L7.57583 13.8216L7.56638 13.8307C7.32673 14.0518 6.94639 14.0488 6.7106 13.8216C6.47398 13.5937 6.47163 13.2256 6.70354 12.9949L6.7108 12.988L7.48914 12.2382L7.49618 12.2314C7.73568 12.0081 8.11779 12.0104 8.35437 12.2383C8.59018 12.4654 8.59331 12.8318 8.36378 13.0626ZM6.76871 11.5445L5.99038 12.2943L5.98335 12.3011C5.74384 12.5244 5.36173 12.5221 5.12515 12.2942C4.88616 12.064 4.88616 11.6908 5.12515 11.4606L5.90348 10.7108C6.14246 10.4806 6.52994 10.4806 6.76892 10.7108C7.00553 10.9387 7.00788 11.3069 6.77597 11.5376L6.76871 11.5445ZM4.86316 10.3253L4.08483 11.075C3.84584 11.3053 3.45837 11.3053 3.21938 11.075C2.9804 10.8448 2.9804 10.4716 3.21938 10.2414L3.99772 9.49167C4.2367 9.26147 4.62417 9.26147 4.86316 9.49167C5.10215 9.72188 5.10215 10.0951 4.86316 10.3253Z"/>',
    check: '<path d="M10 2C14.4183 2 18 5.58172 18 10C18 14.4183 14.4183 18 10 18C5.58172 18 2 14.4183 2 10C2 5.58172 5.58172 2 10 2ZM10 3C6.13401 3 3 6.13401 3 10C3 13.866 6.13401 17 10 17C13.866 17 17 13.866 17 10C17 6.13401 13.866 3 10 3ZM13.3584 7.64645C13.532 7.82001 13.5513 8.08944 13.4163 8.28431L13.3584 8.35355L9.35355 12.3584C9.17999 12.532 8.91056 12.5513 8.71569 12.4163L8.64645 12.3584L6.64645 10.3584C6.45118 10.1632 6.45118 9.84658 6.64645 9.65131C6.82001 9.47775 7.08944 9.45846 7.28431 9.59346L7.35355 9.65131L9 11.298L12.6513 7.64645C12.8466 7.45118 13.1632 7.45118 13.3584 7.64645Z"/>',
    briefcase: '<path d="M11.25 2C12.2165 2 13 2.7835 13 3.75V5H15C16.6569 5 18 6.34315 18 8V14C18 15.6569 16.6569 17 15 17H5C3.39489 17 2.08421 15.7394 2.00391 14.1543L2 14V8C2 6.34315 3.34315 5 5 5H7V3.75C7 2.7835 7.7835 2 8.75 2H11.25ZM17 11.2314C16.469 11.7077 15.7695 12 15 12H11V12.5C11 12.7761 10.7761 13 10.5 13H9.5C9.22386 13 9 12.7761 9 12.5V12H5C4.23053 12 3.53103 11.7077 3 11.2314V14L3.01074 14.2041C3.113 15.2128 3.96435 16 5 16H15C16.1046 16 17 15.1046 17 14V11.2314ZM5 6C3.89543 6 3 6.89543 3 8V9C3 10.1046 3.89543 11 5 11H9V10.5C9 10.2239 9.22386 10 9.5 10H10.5C10.7761 10 11 10.2239 11 10.5V11H15C16.1046 11 17 10.1046 17 9V8C17 6.89543 16.1046 6 15 6H5ZM8.75 3C8.33579 3 8 3.33579 8 3.75V5H12V3.75C12 3.33579 11.6642 3 11.25 3H8.75Z"/>',
    gradcap: '<path d="M8.5063 3.40025C9.4313 2.86919 10.5687 2.86919 11.4937 3.40025L18.749 7.56566C18.9042 7.65482 19 7.82022 19 7.99928C19 8.17835 18.9042 8.34374 18.7489 8.4329L16 10.0111V14.4993C16 14.6319 15.9473 14.759 15.8536 14.8528L15.852 14.8544L15.8496 14.8567L15.8428 14.8634L15.8201 14.8851C15.801 14.9031 15.7741 14.9281 15.7394 14.9589C15.6701 15.0205 15.5696 15.106 15.4389 15.2071C15.1777 15.4093 14.7948 15.6754 14.2978 15.9404C13.3033 16.4708 11.8479 16.9993 10 16.9993C8.15211 16.9993 6.69675 16.4708 5.70221 15.9404C5.20518 15.6754 4.82226 15.4093 4.5611 15.2071C4.43043 15.106 4.32994 15.0205 4.26059 14.9589C4.22591 14.9281 4.19898 14.9031 4.17992 14.8851C4.07226 14.7812 4 14.653 4 14.4993V10.0111L2 8.86288L2 13.4993C2 13.7754 1.77614 13.9993 1.5 13.9993C1.22386 13.9993 1 13.7754 1 13.4993V7.99928C1 7.8099 1.10529 7.64508 1.26052 7.56023L8.5063 3.40025ZM11.4937 12.5982C10.5687 13.1293 9.43131 13.1293 8.50632 12.5982L5 10.5852V14.2765C5.04686 14.3161 5.10469 14.3633 5.17327 14.4164C5.39649 14.5892 5.73232 14.8232 6.17279 15.0581C7.05325 15.5277 8.34789 15.9993 10 15.9993C11.6521 15.9993 12.9467 15.5277 13.8272 15.0581C14.2677 14.8232 14.6035 14.5892 14.8267 14.4164C14.8953 14.3633 14.9531 14.3161 15 14.2765V10.5852L11.4937 12.5982ZM10.9958 4.26748C10.3791 3.91344 9.62086 3.91344 9.0042 4.26748L2.50423 7.99928L9.00421 11.731C9.62087 12.085 10.3791 12.085 10.9958 11.731L17.4958 7.99928L10.9958 4.26748Z"/>',
    rocket: '<path d="M10.755 6.42594C11.5355 5.64553 12.8007 5.64618 13.5811 6.42655C14.3615 7.20691 14.3621 8.47218 13.5817 9.25259C12.8013 10.033 11.536 10.0324 10.7556 9.25199C9.97527 8.47162 9.97462 7.20636 10.755 6.42594ZM12.874 7.13365C12.4838 6.74343 11.8517 6.74354 11.4621 7.13305C11.0726 7.52256 11.0725 8.15466 11.4627 8.54488C11.853 8.93511 12.4851 8.935 12.8746 8.54549C13.2641 8.15598 13.2642 7.52388 12.874 7.13365ZM11.749 14.5045C11.1922 14.7685 10.5063 14.6702 10.0455 14.2094L9.43624 13.6002L8.70421 14.8203C8.625 14.9524 8.48938 15.0406 8.33656 15.0594C8.18374 15.0782 8.03078 15.0255 7.9219 14.9167L5.09121 12.086C4.98231 11.9771 4.92967 11.8241 4.94853 11.6712C4.96738 11.5184 5.05563 11.3827 5.18773 11.3036L6.40817 10.5721L5.79834 9.96227C5.3376 9.50153 5.23925 8.81563 5.50328 8.25876L4.38361 7.13908C4.18834 6.94382 4.18834 6.62723 4.38361 6.43197L5.44346 5.37211C6.36648 4.4491 7.74102 4.25279 8.8561 4.7832L9.79355 3.84574C11.4497 2.18954 13.8886 1.5899 16.1239 2.28927C16.8847 2.52728 17.4805 3.12307 17.7185 3.88383C18.4179 6.1192 17.8182 8.55803 16.162 10.2142L15.2247 11.1516C15.7552 12.2667 15.5589 13.6414 14.6358 14.5645L13.576 15.6243C13.3807 15.8196 13.0641 15.8196 12.8689 15.6243L11.749 14.5045ZM15.8254 3.24365C13.9451 2.65539 11.8937 3.15977 10.5007 4.55285L9.68516 5.36835L9.68893 5.37211L8.98182 6.07922L8.97805 6.07546L6.85612 8.19738L6.85989 8.20115L6.45741 8.60364C6.31177 8.7994 6.32778 9.0775 6.50545 9.25517L10.7526 13.5023C10.9307 13.6804 11.2096 13.6961 11.4054 13.5494L11.8068 13.148L11.8104 13.1516L13.9323 11.0297L13.9287 11.0261L14.6358 10.319L14.6394 10.3226L15.4549 9.50712C16.848 8.11404 17.3524 6.06266 16.7641 4.18242C16.624 3.73453 16.2732 3.38377 15.8254 3.24365ZM12.5175 13.8587L13.2224 14.5636L13.9287 13.8573C14.4515 13.3346 14.6247 12.5946 14.4484 11.9279L12.5175 13.8587ZM8.07978 5.55951C7.41314 5.38327 6.67329 5.5565 6.15057 6.07922L5.44427 6.78552L6.14902 7.49027L8.07978 5.55951ZM8.70736 12.8713L7.13713 11.3011L6.25137 11.8319L8.17616 13.7567L8.70736 12.8713ZM5.80293 14.9118C5.99819 14.7166 5.99819 14.4 5.80293 14.2047C5.60766 14.0095 5.29108 14.0095 5.09582 14.2047L3.32765 15.9729C3.13239 16.1682 3.13239 16.4848 3.32765 16.68C3.52291 16.8753 3.8395 16.8753 4.03476 16.68L5.80293 14.9118ZM4.38764 12.7895C4.58291 12.9847 4.58291 13.3013 4.38764 13.4966L3.67875 14.2055C3.48349 14.4007 3.1669 14.4007 2.97164 14.2055C2.77638 14.0102 2.77638 13.6936 2.97164 13.4984L3.68054 12.7895C3.8758 12.5942 4.19238 12.5942 4.38764 12.7895ZM7.21833 16.3273C7.41359 16.132 7.41359 15.8154 7.21833 15.6201C7.02307 15.4249 6.70649 15.4249 6.51123 15.6201L5.80233 16.329C5.60707 16.5243 5.60707 16.8409 5.80233 17.0361C5.99759 17.2314 6.31418 17.2314 6.50944 17.0361L7.21833 16.3273Z"/>',
    lock: '<path d="M10 1C12.2091 1 14 2.79086 14 5V7.0498C15.1411 7.28142 16 8.29051 16 9.5V15.5C16 16.8807 14.8807 18 13.5 18H6.5C5.11929 18 4 16.8807 4 15.5V9.5C4 8.29051 4.85886 7.28142 6 7.0498V5C6 2.79086 7.79086 1 10 1ZM6.5 8C5.67157 8 5 8.67157 5 9.5V15.5C5 16.3284 5.67157 17 6.5 17H13.5C14.3284 17 15 16.3284 15 15.5V9.5C15 8.67157 14.3284 8 13.5 8H6.5ZM10 11.5C10.5523 11.5 11 11.9477 11 12.5C11 13.0523 10.5523 13.5 10 13.5C9.44772 13.5 9 13.0523 9 12.5C9 11.9477 9.44772 11.5 10 11.5ZM10 2C8.34315 2 7 3.34315 7 5V7H13V5C13 3.34315 11.6569 2 10 2Z"/>',
    sparkle: '<path d="M7.39804 12.8088C7.57428 12.9331 7.78476 12.9997 8.00043 12.9993C8.21633 12.9995 8.42686 12.932 8.60243 12.8063C8.77993 12.6758 8.91464 12.4955 8.98943 12.2883L9.43643 10.9153C9.55086 10.571 9.74391 10.2581 10.0003 10.0014C10.2566 9.74467 10.5693 9.5512 10.9134 9.4363L12.3044 8.9853C12.4564 8.93095 12.5936 8.84214 12.7055 8.72586C12.8174 8.60957 12.9008 8.46896 12.9492 8.31503C12.9977 8.16111 13.0098 7.99806 12.9847 7.83867C12.9596 7.67927 12.8979 7.52786 12.8044 7.3963C12.6703 7.21038 12.4794 7.07314 12.2604 7.0053L10.8854 6.5583C10.5409 6.44407 10.2278 6.25111 9.97087 5.99472C9.71396 5.73833 9.52035 5.42558 9.40543 5.0813L8.95343 3.6933C8.88113 3.491 8.74761 3.31624 8.57143 3.1933C8.43877 3.09957 8.28607 3.03809 8.12548 3.01375C7.96489 2.9894 7.80083 3.00286 7.64636 3.05306C7.49188 3.10326 7.35125 3.18881 7.23564 3.3029C7.12004 3.417 7.03265 3.5565 6.98043 3.7103L6.52343 5.1103C6.40884 5.44513 6.21967 5.74954 5.97022 6.00055C5.72076 6.25157 5.41753 6.44263 5.08343 6.5593L3.69243 7.0073C3.54065 7.0617 3.40352 7.15048 3.29177 7.26669C3.18001 7.3829 3.09666 7.5234 3.04824 7.67719C2.99982 7.83097 2.98764 7.99388 3.01265 8.15315C3.03767 8.31243 3.0992 8.46376 3.19243 8.5953C3.32027 8.77475 3.50105 8.90972 3.70943 8.9813L5.08343 9.4263C5.52354 9.57278 5.90999 9.84713 6.19343 10.2143C6.35585 10.4249 6.4813 10.6616 6.56443 10.9143L7.01643 12.3053C7.08846 12.5086 7.22179 12.6845 7.39804 12.8088ZM7.48343 5.3943L8.01043 4.0173L8.44943 5.3943C8.61312 5.88745 8.88991 6.33546 9.25767 6.70253C9.62544 7.0696 10.074 7.34554 10.5674 7.5083L11.9734 8.0373L10.5914 8.4853C10.0987 8.6496 9.65095 8.92646 9.28382 9.29393C8.9167 9.66141 8.64026 10.1094 8.47643 10.6023L7.95343 11.9803L7.50443 10.6013C7.34335 10.108 7.06943 9.65913 6.70443 9.2903C6.3356 8.92226 5.88653 8.64467 5.39243 8.4793L4.01443 7.9573L5.40043 7.5073C5.88672 7.33867 6.32775 7.06051 6.68943 6.6943C7.04901 6.3266 7.32049 5.88211 7.48343 5.3943ZM13.5353 16.8513C13.6713 16.9475 13.8337 16.9992 14.0003 16.9993C14.1654 16.9994 14.3264 16.9484 14.4613 16.8533C14.6008 16.7548 14.7058 16.6149 14.7613 16.4533L15.0093 15.6913C15.0625 15.5329 15.1515 15.3888 15.2693 15.2703C15.3867 15.1518 15.5307 15.063 15.6893 15.0113L16.4613 14.7593C16.619 14.7048 16.7557 14.6024 16.8523 14.4663C16.9257 14.3633 16.9736 14.2444 16.9921 14.1193C17.0106 13.9942 16.9992 13.8665 16.9588 13.7467C16.9184 13.6268 16.8501 13.5183 16.7597 13.4299C16.6692 13.3415 16.5591 13.2759 16.4383 13.2383L15.6743 12.9893C15.5162 12.9368 15.3724 12.8481 15.2544 12.7305C15.1364 12.6128 15.0473 12.4693 14.9943 12.3113L14.7423 11.5383C14.6886 11.3805 14.586 11.2439 14.4493 11.1483C14.3473 11.0754 14.2295 11.0274 14.1056 11.0084C13.9816 10.9893 13.8549 10.9997 13.7357 11.0386C13.6164 11.0775 13.508 11.1439 13.4192 11.2325C13.3304 11.321 13.2636 11.4292 13.2243 11.5483L12.9773 12.3103C12.925 12.468 12.8375 12.6116 12.7213 12.7303C12.6066 12.8468 12.4667 12.9354 12.3123 12.9893L11.5393 13.2413C11.3803 13.2952 11.2422 13.3978 11.1447 13.5346C11.0472 13.6713 10.9952 13.8353 10.9961 14.0032C10.997 14.1712 11.0507 14.3346 11.1496 14.4703C11.2486 14.606 11.3877 14.7071 11.5473 14.7593L12.3103 15.0063C12.4692 15.0597 12.6136 15.149 12.7323 15.2673C12.8505 15.3856 12.939 15.5302 12.9903 15.6893L13.2433 16.4633C13.2981 16.6198 13.4001 16.7554 13.5353 16.8513ZM12.6223 14.0583L12.4433 13.9993L12.6273 13.9353C12.9291 13.8304 13.2027 13.6576 13.4273 13.4303C13.6537 13.2013 13.8248 12.9236 13.9273 12.6183L13.9853 12.4403L14.0443 12.6213C14.1463 12.928 14.3185 13.2067 14.5471 13.4352C14.7757 13.6636 15.0545 13.8356 15.3613 13.9373L15.5563 14.0003L15.3763 14.0593C15.0689 14.1615 14.7898 14.3342 14.5611 14.5636C14.3324 14.793 14.1606 15.0727 14.0593 15.3803L14.0003 15.5613L13.9423 15.3803C13.8409 15.0722 13.6687 14.792 13.4394 14.5625C13.2102 14.3329 12.9303 14.1602 12.6223 14.0583Z"/>',
    phonelaptop: '<path d="M3 4.5C3 3.67157 3.67157 3 4.5 3H15.5C16.3284 3 17 3.67157 17 4.5V11.5C17 12.3284 16.3284 13 15.5 13H10V12H15.5C15.7761 12 16 11.7761 16 11.5V4.5C16 4.22386 15.7761 4 15.5 4H4.5C4.22386 4 4 4.22386 4 4.5V6H3V4.5ZM10 15H17.5C17.7761 15 18 14.7761 18 14.5C18 14.2239 17.7761 14 17.5 14H10V15ZM5 15C4.72386 15 4.5 15.2239 4.5 15.5C4.5 15.7761 4.72386 16 5 16H6C6.27614 16 6.5 15.7761 6.5 15.5C6.5 15.2239 6.27614 15 6 15H5ZM2 8.5C2 7.67157 2.67157 7 3.5 7H7.5C8.32843 7 9 7.67157 9 8.5V16.5C9 17.3284 8.32843 18 7.5 18H3.5C2.67157 18 2 17.3284 2 16.5V8.5ZM3.5 8C3.22386 8 3 8.22386 3 8.5V16.5C3 16.7761 3.22386 17 3.5 17H7.5C7.77614 17 8 16.7761 8 16.5V8.5C8 8.22386 7.77614 8 7.5 8H3.5Z"/>',
    globe: '<path d="M10 18C14.4183 18 18 14.4183 18 10C18 5.58172 14.4183 2 10 2C5.58172 2 2 5.58172 2 10C2 14.4183 5.58172 18 10 18ZM10 3C10.6568 3 11.4068 3.59025 12.0218 4.90814C12.2393 5.37419 12.4283 5.90978 12.5806 6.5H7.41936C7.57172 5.90978 7.76073 5.37419 7.97822 4.90814C8.59323 3.59025 9.34315 3 10 3ZM7.07203 4.48526C6.79564 5.07753 6.56498 5.75696 6.38931 6.5H3.93648C4.77295 5.05399 6.11182 3.93497 7.71442 3.38163C7.47297 3.71222 7.25828 4.08617 7.07203 4.48526ZM6.19265 7.5C6.06723 8.28832 6 9.12934 6 10C6 10.8707 6.06723 11.7117 6.19265 12.5H3.45963C3.16268 11.7236 3 10.8808 3 10C3 9.1192 3.16268 8.2764 3.45963 7.5H6.19265ZM6.38931 13.5C6.56498 14.243 6.79564 14.9225 7.07203 15.5147C7.25828 15.9138 7.47297 16.2878 7.71442 16.6184C6.11182 16.065 4.77295 14.946 3.93648 13.5H6.38931ZM7.41936 13.5H12.5806C12.4283 14.0902 12.2393 14.6258 12.0218 15.0919C11.4068 16.4097 10.6568 17 10 17C9.34315 17 8.59323 16.4097 7.97822 15.0919C7.76073 14.6258 7.57172 14.0902 7.41936 13.5ZM12.7938 12.5H7.20617C7.07345 11.7253 7 10.8833 7 10C7 9.11669 7.07345 8.27472 7.20617 7.5H12.7938C12.9266 8.27472 13 9.11669 13 10C13 10.8833 12.9266 11.7253 12.7938 12.5ZM13.6107 13.5H16.0635C15.2271 14.946 13.8882 16.065 12.2856 16.6184C12.527 16.2878 12.7417 15.9138 12.928 15.5147C13.2044 14.9225 13.435 14.243 13.6107 13.5ZM16.5404 12.5H13.8074C13.9328 11.7117 14 10.8707 14 10C14 9.12934 13.9328 8.28832 13.8074 7.5H16.5404C16.8373 8.2764 17 9.1192 17 10C17 10.8808 16.8373 11.7236 16.5404 12.5ZM12.2856 3.38163C13.8882 3.93497 15.2271 5.05399 16.0635 6.5H13.6107C13.435 5.75696 13.2044 5.07753 12.928 4.48526C12.7417 4.08617 12.527 3.71222 12.2856 3.38163Z"/>',
    flag: '<path d="M5 13H16.5C16.8993 13 17.1375 12.5549 16.916 12.2226L14.1009 8L16.916 3.77735C17.1375 3.44507 16.8993 3 16.5 3H4.5C4.22386 3 4 3.22386 4 3.5V17.5C4 17.7761 4.22386 18 4.5 18C4.77614 18 5 17.7761 5 17.5V13ZM5 12V4H15.5657L13.084 7.72265C12.972 7.8906 12.972 8.1094 13.084 8.27735L15.5657 12H5Z"/>',
    earth: '<path d="M1.9996 10.0005C1.9996 5.58193 5.58153 2 10.0001 2C14.4186 2 18.0005 5.58193 18.0005 10.0005C18.0005 14.419 14.4186 18.0009 10.0001 18.0009C5.58153 18.0009 1.9996 14.419 1.9996 10.0005ZM10.0001 3C9.91481 3 9.82992 3.00152 9.74541 3.00455C9.86277 3.22672 9.99802 3.50943 10.1179 3.82797C10.3986 4.57367 10.6445 5.64539 10.2029 6.58568C9.79874 7.44635 9.10599 7.66986 8.57067 7.80818L8.47409 7.83303C7.96809 7.96298 7.71888 8.02698 7.54426 8.29209C7.37409 8.55043 7.41517 8.86656 7.5808 9.4063C7.59297 9.44594 7.60597 9.4874 7.61942 9.53026C7.68564 9.74138 7.76261 9.98674 7.80279 10.2177C7.85262 10.5041 7.86385 10.8535 7.68974 11.1876C7.51061 11.5313 7.27572 11.7617 7.00033 11.9117C6.73961 12.0538 6.46743 12.1088 6.25329 12.1468L6.16544 12.1623C5.75764 12.2337 5.52022 12.2752 5.2982 12.5131C5.12089 12.703 5.01953 13.0212 4.96175 13.4545C4.93802 13.6325 4.92375 13.8091 4.90926 13.9882L4.90154 14.0831C4.88514 14.282 4.86539 14.5017 4.82297 14.6881L4.8185 14.7077C6.09907 16.1165 7.94628 17.0009 10.0001 17.0009C11.3508 17.0009 12.6121 16.6184 13.6817 15.9557C13.5961 15.8704 13.5008 15.7673 13.4072 15.6494C13.136 15.3081 12.798 14.7404 12.9154 14.0798C12.9712 13.7657 13.1407 13.4978 13.3123 13.2851C13.4866 13.069 13.6984 12.8677 13.8882 12.6931C13.9322 12.6525 13.9748 12.6136 14.0159 12.5761C14.162 12.4428 14.2893 12.3265 14.398 12.2127C14.545 12.0587 14.5895 11.9764 14.5975 11.9498C14.6657 11.7244 14.5849 11.5455 14.4722 11.4584C14.3776 11.3852 14.1769 11.3162 13.8615 11.516C13.7428 11.5911 13.6344 11.657 13.5389 11.7071C13.4525 11.7525 13.3335 11.8088 13.2032 11.8295C13.0464 11.8543 12.8282 11.831 12.6589 11.6516C12.5305 11.5156 12.4953 11.3503 12.4814 11.2766C12.4647 11.1875 12.4568 11.0869 12.4505 11.0014L12.4457 10.9346C12.4404 10.8609 12.435 10.7843 12.4268 10.6972C12.4062 10.4756 12.3692 10.2011 12.2833 9.87157C12.1556 9.38104 11.8429 8.98382 11.5194 8.57281C11.472 8.51264 11.4243 8.45204 11.377 8.39094C11.2175 8.18479 11.0143 7.9126 10.9406 7.62168C10.899 7.45762 10.8923 7.26773 10.9655 7.07389C11.0375 6.88366 11.1683 6.73786 11.3171 6.62625C11.7451 6.30525 12.4447 5.61348 13.0603 4.97382C13.3627 4.65957 13.6365 4.36665 13.8349 4.1522C13.8367 4.15025 13.8385 4.14831 13.8403 4.14637C12.7377 3.42163 11.4181 3 10.0001 3ZM14.6379 4.75659C14.6161 4.78026 14.5931 4.80515 14.569 4.83119C14.3676 5.04899 14.089 5.34694 13.7808 5.66723C13.1786 6.29297 12.4294 7.03983 11.926 7.41957C11.9562 7.48601 12.0262 7.59585 12.1679 7.77893C12.2057 7.82783 12.2476 7.8804 12.2922 7.93652C12.6083 8.3337 13.0659 8.90873 13.251 9.61951C13.354 10.0148 13.3983 10.345 13.4225 10.6042L13.4234 10.6133C14.0114 10.2839 14.6326 10.3184 15.0839 10.6673C15.5419 11.0214 15.7365 11.638 15.5547 12.2392C15.4737 12.5073 15.2823 12.7345 15.1213 12.9031C14.9864 13.0445 14.825 13.1917 14.6753 13.3283C14.6377 13.3626 14.6009 13.3962 14.5654 13.4289C14.3775 13.6018 14.2142 13.7597 14.0906 13.9129C13.9643 14.0696 13.913 14.181 13.8999 14.2548C13.8596 14.4817 13.9717 14.7524 14.1902 15.0274C14.2914 15.1548 14.3985 15.2614 14.4813 15.3366C14.4897 15.3443 14.4979 15.3515 14.5057 15.3584C16.0312 14.0743 17.0005 12.1506 17.0005 10.0005C17.0005 7.91313 16.087 6.03917 14.6379 4.75659ZM8.79779 3.35449C8.74469 3.25875 8.69868 3.18155 8.66516 3.12713C5.43739 3.75032 2.9996 6.5907 2.9996 10.0005C2.9996 11.2834 3.34471 12.4857 3.94716 13.5197C3.95402 13.4545 3.96171 13.3885 3.97053 13.3224C4.03285 12.855 4.16354 12.2631 4.56719 11.8307C5.02924 11.3357 5.5926 11.2428 5.97105 11.1803C6.00887 11.1741 6.04484 11.1682 6.07869 11.1622C6.28202 11.1261 6.41456 11.0921 6.52192 11.0336C6.61461 10.9831 6.71115 10.9015 6.80293 10.7254C6.83138 10.6708 6.85039 10.5776 6.81759 10.3891C6.78977 10.2292 6.73747 10.0616 6.67226 9.85264C6.65709 9.80403 6.64122 9.75318 6.6248 9.69967C6.47224 9.20253 6.25094 8.43764 6.70914 7.74201C7.1089 7.1351 7.74861 6.97962 8.18623 6.87325C8.23354 6.86175 8.27848 6.85083 8.32051 6.83997C8.78753 6.7193 9.09242 6.59785 9.29776 6.16061C9.559 5.60431 9.44097 4.8682 9.18202 4.18024C9.05796 3.85064 8.91266 3.56162 8.79779 3.35449Z"/>',
    leaf: '<path d="M2 4.31818V8C2 10.7614 4.23858 13 7 13C7.1971 13 7.39154 12.9886 7.58268 12.9664C7.77267 13.3444 8.00496 13.6975 8.27335 14.0195L6.13604 16.1568C5.94078 16.3521 5.94078 16.6687 6.13604 16.8639C6.3313 17.0592 6.64788 17.0592 6.84314 16.8639L8.98045 14.7266C9.9342 15.5217 11.1612 16 12.5 16C15.5376 16 18 13.5376 18 10.5V6.40909C18 5.63087 17.3691 5 16.5909 5L12.5 5C12.0252 5 11.5644 5.06017 11.1249 5.17331C10.2237 3.86081 8.71238 3 7 3H3.31818C2.59017 3 2 3.59017 2 4.31818ZM9.69114 14.0159L12.8536 10.8535C13.0488 10.6583 13.0488 10.3417 12.8536 10.1464C12.6583 9.95116 12.3417 9.95116 12.1465 10.1464L8.98404 13.3088C8.36823 12.539 8 11.5625 8 10.5C8 8.01472 10.0147 6 12.5 6L16.5909 6C16.8168 6 17 6.18316 17 6.40909V10.5C17 12.9853 14.9853 15 12.5 15C11.4375 15 10.461 14.6318 9.69114 14.0159ZM7 4C8.27614 4 9.4127 4.5976 10.1451 5.52822C9.07236 6.03723 8.19056 6.8832 7.63645 7.92939L5.85351 6.14645C5.65824 5.95118 5.34166 5.95118 5.1464 6.14645C4.95114 6.34171 4.95114 6.65829 5.1464 6.85355L7.22631 8.93346C7.07906 9.42994 7 9.95574 7 10.5C7 11.0181 7.07165 11.5195 7.20557 11.9948C7.13748 11.9983 7.06894 12 7 12C4.79086 12 3 10.2091 3 8L3 4.31818C3 4.14245 3.14246 4 3.31818 4L7 4Z"/>',
    water: '<path d="M15 4C15.2084 4 15.395 4.12928 15.4682 4.32443C15.9082 5.49786 16.7438 5.99989 17.5 5.99989C17.7761 5.99989 18 6.22375 18 6.49989C18 6.77604 17.7761 6.99989 17.5 6.99989C16.5383 6.99989 15.6241 6.50297 15 5.58739C14.3759 6.50297 13.4617 6.9999 12.5 6.99995C11.5384 7 10.6241 6.50315 10 5.58768C9.37591 6.50315 8.46164 7 7.5 7C6.53854 7 5.62443 6.50334 5.00035 5.58819C4.37636 6.50483 3.46202 7.00254 2.50001 7.00255C2.22387 7.00256 2 6.7787 2 6.50256C2 6.22642 2.22385 6.00256 2.49999 6.00255C3.2559 6.00254 4.0916 5.50011 4.53177 4.32503C4.60489 4.12983 4.79144 4.00047 4.99989 4.00042C5.20834 4.00038 5.39495 4.12966 5.46815 4.32483C5.90819 5.49801 6.74371 6 7.5 6C8.25629 6 9.09181 5.49801 9.53185 4.32483C9.60504 4.12969 9.79159 4.00042 10 4.00042C10.2084 4.00042 10.395 4.12969 10.4682 4.32483C10.9082 5.49802 11.7437 5.99999 12.5 5.99995C13.2562 5.99991 14.0918 5.49785 14.5318 4.32443C14.605 4.12928 14.7916 4 15 4ZM15 9C15.2084 9 15.395 9.12928 15.4682 9.32443C15.9082 10.4979 16.7438 10.9999 17.5 10.9999C17.7761 10.9999 18 11.2238 18 11.4999C18 11.776 17.7761 11.9999 17.5 11.9999C16.5383 11.9999 15.6241 11.503 15 10.5874C14.3759 11.503 13.4617 11.9999 12.5 11.9999C11.5384 12 10.6241 11.5032 10 10.5877C9.37591 11.5032 8.46164 12 7.5 12C6.53854 12 5.62443 11.5033 5.00035 10.5882C4.37636 11.5048 3.46202 12.0025 2.50001 12.0026C2.22387 12.0026 2 11.7787 2 11.5026C2 11.2264 2.22385 11.0026 2.49999 11.0026C3.2559 11.0025 4.0916 10.5001 4.53177 9.32503C4.60489 9.12983 4.79144 9.00047 4.99989 9.00042C5.20834 9.00038 5.39495 9.12966 5.46815 9.32483C5.90819 10.498 6.74371 11 7.5 11C8.25629 11 9.09181 10.498 9.53185 9.32483C9.60504 9.12969 9.79159 9.00042 10 9.00042C10.2084 9.00042 10.395 9.12969 10.4682 9.32483C10.9082 10.498 11.7437 11 12.5 10.9999C13.2562 10.9999 14.0918 10.4979 14.5318 9.32443C14.605 9.12928 14.7916 9 15 9ZM15.4682 14.3244C15.395 14.1293 15.2084 14 15 14C14.7916 14 14.605 14.1293 14.5318 14.3244C14.0918 15.4979 13.2562 15.9999 12.5 15.9999C11.7437 16 10.9082 15.498 10.4682 14.3248C10.395 14.1297 10.2084 14.0004 10 14.0004C9.79159 14.0004 9.60504 14.1297 9.53185 14.3248C9.09181 15.498 8.25629 16 7.5 16C6.74371 16 5.90819 15.498 5.46815 14.3248C5.39495 14.1297 5.20834 14.0004 4.99989 14.0004C4.79144 14.0005 4.60489 14.1298 4.53177 14.325C4.0916 15.5001 3.2559 16.0025 2.49999 16.0026C2.22385 16.0026 2 16.2264 2 16.5026C2 16.7787 2.22387 17.0026 2.50001 17.0026C3.46202 17.0025 4.37636 16.5048 5.00035 15.5882C5.62443 16.5033 6.53854 17 7.5 17C8.46164 17 9.37591 16.5032 10 15.5877C10.6241 16.5032 11.5384 17 12.5 16.9999C13.4617 16.9999 14.3759 16.503 15 15.5874C15.6241 16.503 16.5383 16.9999 17.5 16.9999C17.7761 16.9999 18 16.776 18 16.4999C18 16.2238 17.7761 15.9999 17.5 15.9999C16.7438 15.9999 15.9082 15.4979 15.4682 14.3244Z"/>',
    rain: '<path d="M10 4C12.4646 4 13.8627 5.5736 14.066 7.47399L14.1282 7.47399C15.7143 7.47399 17 8.71103 17 10.237C17 11.763 15.7143 13 14.1282 13L13.425 12.999L13.412 13.033L11.9293 15.7367C11.7972 15.9792 11.4935 16.0686 11.251 15.9364C11.0355 15.819 10.9409 15.566 11.0153 15.3409L11.0513 15.2581L12.29 12.999H10.437L10.423 13.033L8.94035 15.7367C8.80819 15.9792 8.5045 16.0686 8.26204 15.9364C8.04651 15.819 7.95191 15.566 8.02637 15.3409L8.06231 15.2581L9.301 12.999H7.432L5.94006 15.7367C5.82259 15.9522 5.56958 16.0468 5.34452 15.9724L5.26175 15.9364C5.04623 15.819 4.95163 15.566 5.02608 15.3409L5.06203 15.2581L6.293 12.999L5.87179 13C4.28575 13 3 11.763 3 10.237C3 8.76755 4.19227 7.56602 5.69687 7.47903L5.93399 7.47399C6.13851 5.56111 7.53544 4 10 4ZM10 5C8.35056 5 6.9129 6.2703 6.9129 8.02495C6.9129 8.30297 6.65891 8.52113 6.36808 8.52112L5.81818 8.5211C4.81403 8.5211 4 9.29988 4 10.2606C4 11.2212 4.81403 12 5.81818 12H14.1818C15.186 12 16 11.2212 16 10.2606C16 9.29988 15.186 8.5211 14.1818 8.5211L13.6319 8.52112C13.3411 8.52113 13.0871 8.30297 13.0871 8.02495C13.0871 6.24779 11.6494 5 10 5Z"/>',
    umbrella: '<path d="M8.5129 9.12963C8.90633 8.7924 9.41895 8.5 10 8.5C10.581 8.5 11.0937 8.7924 11.4871 9.12963C11.6799 9.29486 11.8323 9.46109 11.9362 9.58572C11.9879 9.6477 12.0267 9.69848 12.0518 9.73247L12.0842 9.77761C12.1769 9.91656 12.3329 10 12.5 10C12.6672 10 12.8233 9.91645 12.916 9.77735L12.9482 9.73247C12.9733 9.69848 13.0121 9.6477 13.0638 9.58572C13.1676 9.46109 13.3201 9.29486 13.5129 9.12963C13.9063 8.7924 14.419 8.5 15 8.5C15.581 8.5 16.0937 8.7924 16.4871 9.12963C16.6799 9.29486 16.8323 9.46109 16.9362 9.58572C16.9879 9.6477 17.0267 9.69848 17.0518 9.73247L17.0843 9.77777C17.2065 9.9608 17.4342 10.0423 17.6449 9.97855C17.8558 9.9147 18 9.72033 18 9.5C18 5.72386 14.7761 2 10 2C5.22386 2 2 5.72386 2 9.5C2 9.72033 2.14423 9.9147 2.35511 9.97855C2.56582 10.0423 2.79345 9.9608 2.91574 9.77777L2.94819 9.73247C2.97327 9.69848 3.01215 9.6477 3.0638 9.58572C3.16765 9.46109 3.32012 9.29486 3.5129 9.12963C3.90633 8.7924 4.41895 8.5 5 8.5C5.58105 8.5 6.09367 8.7924 6.4871 9.12963C6.67988 9.29486 6.83235 9.46109 6.9362 9.58572C6.98785 9.6477 7.02673 9.69848 7.05182 9.73247L7.08398 9.77735C7.17671 9.91645 7.33282 10 7.5 10C7.66707 10 7.82309 9.91656 7.91585 9.77761L7.94819 9.73247C7.97328 9.69848 8.01215 9.6477 8.0638 9.58572C8.16765 9.46109 8.32012 9.29486 8.5129 9.12963ZM3.164 8.13353C3.81729 5.41209 6.3757 3 10 3C13.6243 3 16.1827 5.41209 16.836 8.13353C16.3694 7.80014 15.7442 7.5 15 7.5C14.081 7.5 13.3437 7.9576 12.8621 8.37037C12.7239 8.48881 12.6028 8.60693 12.5 8.71553C12.3972 8.60693 12.2761 8.48881 12.1379 8.37037C11.6563 7.9576 10.919 7.5 10 7.5C9.08105 7.5 8.34368 7.9576 7.8621 8.37037C7.72392 8.48881 7.60279 8.60693 7.5 8.71553C7.39722 8.60693 7.27608 8.48881 7.1379 8.37037C6.65633 7.9576 5.91895 7.5 5 7.5C4.25576 7.5 3.63062 7.80014 3.164 8.13353ZM10 9.5C9.8485 9.5 9.67963 9.54939 9.5 9.64992V15.75C9.5 16.4404 8.94036 17 8.25 17C7.55964 17 7 16.4404 7 15.75V15.5C7 15.2239 6.77614 15 6.5 15C6.22386 15 6 15.2239 6 15.5V15.75C6 16.9926 7.00736 18 8.25 18C9.49264 18 10.5 16.9926 10.5 15.75V9.64992C10.3204 9.54939 10.1515 9.5 10 9.5Z"/>',
    alert: '<path d="M9.99766 2C13.1466 2 15.7416 4.33488 15.9821 7.3554L15.9955 7.57762L16 7.80214L15.999 11.398L16.9244 13.6202C16.947 13.6743 16.9647 13.7302 16.9774 13.7871L16.9926 13.8733L17.0013 14.0046C17.0013 14.4526 16.7048 14.8387 16.2521 14.9677L16.1358 14.9945L16.0013 15.0046L12.4996 15.004L12.4946 15.1653C12.4095 16.469 11.3252 17.5 10 17.5C8.67453 17.5 7.58998 16.4685 7.50533 15.1644L7.49962 15.004L3.99891 15.0046C3.91096 15.0046 3.82358 14.993 3.73902 14.9702L3.61456 14.9277C3.20378 14.7567 2.96181 14.3392 3.01221 13.8757L3.0333 13.7483L3.07572 13.6202L3.99902 11.401L4.0001 7.79281L4.0044 7.56824C4.12702 4.45115 6.77104 2 9.99766 2ZM11.4996 15.004H8.49962L8.50697 15.1454C8.57552 15.8581 9.14275 16.425 9.85556 16.4931L10 16.5C10.7797 16.5 11.4205 15.9051 11.4931 15.1445L11.4996 15.004ZM9.99766 3C7.37511 3 5.22717 4.92372 5.01715 7.38498L5.00393 7.59723L5.00002 7.80214V11.5L4.96161 11.6922L3.9989 14.0046L15.9566 14.0066L16.0019 14.0045L15.0384 11.6922L15 11.5L15.0001 7.81241L14.996 7.60831C14.8909 5.0349 12.6947 3 9.99766 3Z"/>',
    star: '<path d="M9.10433 2.89923C9.47114 2.15598 10.531 2.15599 10.8978 2.89923L12.8282 6.81073L17.1448 7.43797C17.9651 7.55715 18.2926 8.56513 17.699 9.14366L14.5755 12.1883L15.3129 16.4875C15.453 17.3044 14.5956 17.9274 13.8619 17.5417L10.0011 15.5119L6.14018 17.5417C5.40655 17.9274 4.54913 17.3044 4.68924 16.4875L5.4266 12.1883L2.30308 9.14366C1.70956 8.56512 2.03708 7.55715 2.8573 7.43797L7.17389 6.81073L9.10433 2.89923ZM10.0011 3.3418L8.07062 7.25329C7.92496 7.54844 7.6434 7.75301 7.31769 7.80034L3.00109 8.42757L6.12461 11.4722C6.3603 11.702 6.46784 12.033 6.41221 12.3574L5.67484 16.6565L9.53572 14.6267C9.82705 14.4736 10.1751 14.4736 10.4664 14.6267L14.3273 16.6565L13.5899 12.3574C13.5343 12.033 13.6418 11.702 13.8775 11.4722L17.001 8.42757L12.6844 7.80034C12.3587 7.75301 12.0772 7.54844 11.9315 7.25329L10.0011 3.3418Z"/>',
    clock: '<path d="M10 6.50012C10 6.22398 9.77614 6.00012 9.5 6.00012C9.22386 6.00012 9 6.22398 9 6.50012V10.5001C9 10.7763 9.22386 11.0001 9.5 11.0001H12.5C12.7761 11.0001 13 10.7763 13 10.5001C13 10.224 12.7761 10.0001 12.5 10.0001H10V6.50012ZM3.35271 7.79998C2.53481 7.22381 2 6.26782 2 5.18705C2 3.43067 3.41353 2 5.16562 2C6.24274 2 7.19218 2.54151 7.76314 3.36501C8.46553 3.1283 9.21778 3 10 3C10.7794 3 11.529 3.12737 12.2292 3.36243C12.801 2.53997 13.7526 2 14.8311 2C16.5823 2 17.9999 3.42268 17.9999 5.17516C17.9999 6.25472 17.462 7.20829 16.6412 7.78159C16.8739 8.4787 17 9.22463 17 10C17 11.753 16.3556 13.3555 15.2908 14.5836L16.8536 16.1463C17.0488 16.3416 17.0488 16.6582 16.8536 16.8534C16.6583 17.0487 16.3417 17.0487 16.1464 16.8534L14.5837 15.2907C13.3556 16.3556 11.7531 17 10 17C8.24696 17 6.64444 16.3556 5.41638 15.2907L3.85356 16.8536C3.6583 17.0489 3.34172 17.0489 3.14645 16.8536C2.95119 16.6584 2.95118 16.3418 3.14644 16.1465L4.70927 14.5836C3.64441 13.3556 3 11.753 3 10C3 9.23144 3.12386 8.49181 3.35271 7.79998ZM3 5.18705C3 5.84915 3.29098 6.44186 3.75071 6.84286C4.41946 5.52174 5.49483 4.44136 6.81222 3.76632C6.41409 3.29611 5.82326 3 5.16562 3C3.97335 3 3 3.97539 3 5.18705ZM16.2416 6.82764C16.7062 6.42841 16.9999 5.83616 16.9999 5.17516C16.9999 3.97273 16.0278 3 14.8311 3C14.1714 3 13.5797 3.2953 13.1813 3.76302C14.4966 4.43524 15.5712 5.51128 16.2416 6.82764ZM4 10C4 13.3137 6.68629 16 10 16C13.3137 16 16 13.3137 16 10C16 6.68629 13.3137 4 10 4C6.68629 4 4 6.68629 4 10Z"/>',
    calendar: '<path d="M7 11C7.55228 11 8 10.5523 8 10C8 9.44771 7.55228 9 7 9C6.44772 9 6 9.44771 6 10C6 10.5523 6.44772 11 7 11ZM8 13C8 13.5523 7.55228 14 7 14C6.44772 14 6 13.5523 6 13C6 12.4477 6.44772 12 7 12C7.55228 12 8 12.4477 8 13ZM10 11C10.5523 11 11 10.5523 11 10C11 9.44771 10.5523 9 10 9C9.44771 9 9 9.44771 9 10C9 10.5523 9.44771 11 10 11ZM11 13C11 13.5523 10.5523 14 10 14C9.44771 14 9 13.5523 9 13C9 12.4477 9.44771 12 10 12C10.5523 12 11 12.4477 11 13ZM13 11C13.5523 11 14 10.5523 14 10C14 9.44771 13.5523 9 13 9C12.4477 9 12 9.44771 12 10C12 10.5523 12.4477 11 13 11ZM17 5.5C17 4.11929 15.8807 3 14.5 3H5.5C4.11929 3 3 4.11929 3 5.5V14.5C3 15.8807 4.11929 17 5.5 17H14.5C15.8807 17 17 15.8807 17 14.5V5.5ZM4 7H16V14.5C16 15.3284 15.3284 16 14.5 16H5.5C4.67157 16 4 15.3284 4 14.5V7ZM5.5 4H14.5C15.3284 4 16 4.67157 16 5.5V6H4V5.5C4 4.67157 4.67157 4 5.5 4Z"/>',
    bulb: '<path d="M10 2C13.3137 2 16 4.59693 16 7.80041C16 9.47737 15.2546 11.0164 13.7961 12.3942C13.7324 12.4544 13.6831 12.5269 13.6512 12.6065L13.6251 12.6883L12.6891 16.6051C12.5048 17.3763 11.8236 17.935 11.0181 17.9947L10.8748 18H9.12546C8.30655 18 7.59 17.4839 7.34866 16.7385L7.31108 16.6047L6.37626 12.6886C6.34955 12.5766 6.29016 12.4745 6.20516 12.3942C4.8153 11.0819 4.07265 9.62354 4.00507 8.03903L4 7.80041L4.00321 7.60894C4.1077 4.49409 6.75257 2 10 2ZM12.045 15H7.955L8.27386 16.3344L8.30004 16.4305C8.39695 16.7298 8.67583 16.9517 9.0116 16.993L9.12546 17L10.8379 17.0007L10.9442 16.9974C11.2865 16.9721 11.5726 16.7609 11.6854 16.4718L11.7165 16.3727L12.045 15ZM10 3C7.36782 3 5.21188 4.95301 5.0151 7.41357L5.00307 7.62569L4.99977 7.77916L5.00416 7.99642C5.05977 9.30026 5.67758 10.5208 6.89167 11.6671C7.07995 11.8449 7.22191 12.0647 7.30572 12.3078L7.34894 12.4564L7.716 14H12.285L12.6722 12.3851L12.7231 12.2343C12.8091 12.0198 12.9409 11.8265 13.1094 11.6673C14.3825 10.4646 15 9.18054 15 7.80041C15 5.15693 12.7689 3 10 3Z"/>',
    chat: '<path d="M10 2C14.4183 2 18 5.58172 18 10C18 14.4183 14.4183 18 10 18C8.72679 18 7.49591 17.7018 6.38669 17.1393L6.266 17.075L2.62109 17.9851C2.31127 18.0625 2.02622 17.8369 2.00131 17.5438L2.00114 17.4624L2.01493 17.3787L2.925 13.735L2.86169 13.6153C2.4066 12.7186 2.12433 11.7422 2.03275 10.7283L2.00738 10.3463L2 10C2 5.58172 5.58172 2 10 2ZM10 3C6.13401 3 3 6.13401 3 10C3 11.217 3.31054 12.3878 3.89352 13.4249C3.94046 13.5084 3.9621 13.603 3.95692 13.6973L3.94274 13.7912L3.187 16.812L6.21104 16.0583C6.27294 16.0429 6.33662 16.0396 6.39873 16.0479L6.4903 16.0691L6.57701 16.1075C7.61362 16.6898 8.7837 17 10 17C13.866 17 17 13.866 17 10C17 6.13401 13.866 3 10 3ZM10.5 11C10.7761 11 11 11.2239 11 11.5C11 11.7455 10.8231 11.9496 10.5899 11.9919L10.5 12H7.5C7.22386 12 7 11.7761 7 11.5C7 11.2545 7.17688 11.0504 7.41012 11.0081L7.5 11H10.5ZM12.5 8C12.7761 8 13 8.22386 13 8.5C13 8.74546 12.8231 8.94961 12.5899 8.99194L12.5 9H7.5C7.22386 9 7 8.77614 7 8.5C7 8.25454 7.17688 8.05039 7.41012 8.00806L7.5 8H12.5Z"/>',
    eye: '<path d="M3.25909 11.6021C3.94254 8.32689 6.79437 6 10 6C13.2057 6 16.0574 8.32688 16.7409 11.6021C16.7974 11.8725 17.0622 12.0459 17.3325 11.9895C17.6029 11.933 17.7763 11.6682 17.7199 11.3979C16.9425 7.67312 13.6934 5 10 5C6.3066 5 3.05742 7.67311 2.28017 11.3979C2.22377 11.6682 2.39718 11.933 2.6675 11.9895C2.93782 12.0459 3.20268 11.8725 3.25909 11.6021ZM10 8C8.067 8 6.5 9.567 6.5 11.5C6.5 13.433 8.067 15 10 15C11.933 15 13.5 13.433 13.5 11.5C13.5 9.567 11.933 8 10 8ZM7.5 11.5C7.5 10.1193 8.61929 9 10 9C11.3807 9 12.5 10.1193 12.5 11.5C12.5 12.8807 11.3807 14 10 14C8.61929 14 7.5 12.8807 7.5 11.5Z"/>',
    person: '<path d="M10 2C7.79086 2 6 3.79086 6 6C6 8.20914 7.79086 10 10 10C12.2091 10 14 8.20914 14 6C14 3.79086 12.2091 2 10 2ZM7 6C7 4.34315 8.34315 3 10 3C11.6569 3 13 4.34315 13 6C13 7.65685 11.6569 9 10 9C8.34315 9 7 7.65685 7 6ZM5.00873 11C3.90315 11 3 11.8869 3 13C3 14.6912 3.83281 15.9663 5.13499 16.7966C6.41697 17.614 8.14526 18 10 18C11.8547 18 13.583 17.614 14.865 16.7966C16.1672 15.9663 17 14.6912 17 13C17 11.8956 16.1045 11 15 11L5.00873 11ZM4 13C4 12.4467 4.44786 12 5.00873 12L15 12C15.5522 12 16 12.4478 16 13C16 14.3088 15.3777 15.2837 14.3274 15.9534C13.2568 16.636 11.7351 17 10 17C8.26489 17 6.74318 16.636 5.67262 15.9534C4.62226 15.2837 4 14.3088 4 13Z"/>'
  };
  function mic(key) {
    return '<svg class="shf-mic" viewBox="0 0 20 20" aria-hidden="true" focusable="false">' + (MEANS_ICONS_PATHS[key] || '') + '</svg>';
  }
  // Impact rail: three Fluent chips threaded by a hairline SVG rail. The pointer bows the rail toward
  // itself and an energy segment rides it to the nearest chip (rAF-lerped); geometry is re-measured
  // every frame, so scroll and font reflow cannot go stale. Touch and reduced-motion get the static rail.
  function meansEl(story) {
    if (!story.means || !story.means.length) return null;
    if (story.cats.some(function (s) { return MEANS_SKIP[s]; })) return null;
    var w = el('div', 'shf-means');
    var label = 'What it means for you', bucket = 'default';
    for (var i = 0; i < story.cats.length; i++) {
      if (MEANS_LABEL[story.cats[i]]) { label = MEANS_LABEL[story.cats[i]]; bucket = MEANS_BUCKET[story.cats[i]] || 'default'; break; }
    }
    w.setAttribute('data-bucket', bucket);
    w.appendChild(el('span', 'shf-means-label', label));
    var wrap = el('div', 'shf-mrail-wrap');
    var svgNS = 'http://www.w3.org/2000/svg';
    var rail = document.createElementNS(svgNS, 'svg');
    rail.setAttribute('class', 'shf-mrail');
    rail.setAttribute('aria-hidden', 'true');
    rail.setAttribute('focusable', 'false');
    var base = document.createElementNS(svgNS, 'path');
    base.setAttribute('class', 'shf-mrail-base');
    base.setAttribute('pathLength', '1');
    var hot = document.createElementNS(svgNS, 'path');
    hot.setAttribute('class', 'shf-mrail-hot');
    hot.setAttribute('pathLength', '1');
    rail.appendChild(base); rail.appendChild(hot);
    wrap.appendChild(rail);
    var icons = MEANS_ICONS[bucket] || MEANS_ICONS.default;
    var ul = el('ul', 'shf-means-list');
    story.means.slice(0, 3).forEach(function (pt, idx) {
      var li = el('li', 'shf-mitem');
      var node = el('span', 'shf-mnode', mic(icons[idx] || icons[0]));
      var txt = el('span', 'shf-mtxt');
      txt.textContent = pt;   // REST meta is untrusted text: never innerHTML
      txt.title = pt;   // full text on hover when the clamp cuts a long point
      li.appendChild(node); li.appendChild(txt);
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
    w.appendChild(wrap);
    w.__shfRail = { means: w, wrap: wrap, base: base, hot: hot, nodes: [], built: false, on: false, bow: 0, fy: 36, x: 12, y0: 12, y1: 60 };
    return w;
  }
  // ---------- impact-rail engine: one pointer, one live rail; a few rect reads per frame ----------
  var railActive = null, railRaf = 0, railPX = 0, railPY = 0;
  function railGeom(r) {
    var wr = r.wrap.getBoundingClientRect();
    r.nodes = [];
    Array.prototype.forEach.call(r.wrap.querySelectorAll('.shf-mnode'), function (n) {
      var b = n.getBoundingClientRect();
      r.nodes.push({ el: n, cx: b.left + b.width / 2 - wr.left, cy: b.top + b.height / 2 - wr.top });
    });
    if (!r.nodes.length) return;
    r.x = r.nodes[0].cx;
    r.y0 = r.nodes[0].cy;
    r.y1 = r.nodes[r.nodes.length - 1].cy;
    r.base.setAttribute('d', 'M' + r.x + ' ' + r.y0 + 'L' + r.x + ' ' + r.y1);
  }
  function railFrame() {
    railRaf = 0;
    var r = railActive;
    if (!r || !r.on) return;
    railGeom(r);
    var wr = r.wrap.getBoundingClientRect();
    var bow = Math.max(-7, Math.min(7, (railPX - wr.left - r.x) * 0.35));
    r.bow += (bow - r.bow) * 0.22;
    var ty = Math.max(r.y0, Math.min(r.y1, railPY - wr.top));
    r.fy += (ty - r.fy) * 0.22;
    var bx = (r.x + r.bow).toFixed(2), f = r.fy.toFixed(2);
    r.hot.setAttribute('d', 'M' + r.x + ' ' + r.y0 + 'C' + bx + ' ' + f + ' ' + bx + ' ' + f + ' ' + r.x + ' ' + r.y1);
    var u = r.y1 > r.y0 ? Math.max(0, Math.min(1, (r.fy - r.y0) / (r.y1 - r.y0))) : 0;
    r.hot.style.strokeDashoffset = (0.07 - u).toFixed(3);   // the energy segment rides centred on the focus point
    var best = 0, bd = 1e9;
    for (var i = 0; i < r.nodes.length; i++) {
      var d = Math.abs(r.nodes[i].cy - r.fy);
      if (d < bd) { bd = d; best = i; }
    }
    for (i = 0; i < r.nodes.length; i++) r.nodes[i].el.classList.toggle('is-hot', i === best);
    railRaf = requestAnimationFrame(railFrame);
  }
  function railOff() {
    if (railRaf) { cancelAnimationFrame(railRaf); railRaf = 0; }
    var r = railActive;
    if (r) {
      r.on = false;
      r.wrap.classList.remove('is-live');
      r.nodes.forEach(function (n) { n.el.classList.remove('is-hot'); });
    }
    railActive = null;
  }
  var railBuildQ = 0;
  function queueRailBuild() {   // geometry one frame after insertion, so the entrance draw runs on a real path
    if (railBuildQ) return;
    railBuildQ = requestAnimationFrame(function () {
      railBuildQ = 0;
      Array.prototype.forEach.call(sec.querySelectorAll('.shf-mrail-wrap'), function (wrap) {
        var r = wrap.parentNode && wrap.parentNode.__shfRail;
        if (!r || r.built) return;
        railGeom(r);
        r.built = true;
        r.means.classList.add('is-in');
      });
    });
  }
  sec.addEventListener('pointermove', function (e) {
    if (reelReduced || e.pointerType === 'touch') return;
    var m = e.target && e.target.closest ? e.target.closest('.shf-means') : null;
    if (railActive && (!m || m !== railActive.means)) railOff();
    if (!m || !m.__shfRail) return;
    railActive = m.__shfRail;
    railPX = e.clientX; railPY = e.clientY;
    if (!railActive.on) { railActive.bow = 0; railActive.fy = (railActive.y0 + railActive.y1) / 2; }
    railActive.on = true;
    railActive.wrap.classList.add('is-live');
    if (!railRaf) railRaf = requestAnimationFrame(railFrame);
  });
  sec.addEventListener('pointerleave', railOff);
  // ---------- uniform card (equal size: media + meta + clamped title + clamped summary + footer) ----------
  function storyBody(box, story, ratioCls) {
    // ratio from the story id, so neighbouring cards never repeat and the columns stagger like a pinboard
    var seed = parseInt(String(story.id).replace(/\D/g, ''), 10) || 0;   // ids are strings ('p1126'): hash the digits
    box.appendChild(mediaEl(story, ratioCls || ['shf-r-tall', 'shf-r-mid', 'shf-r-short'][seed % 3]));
    box.appendChild(metaRow(story));
    var h = el('h3', 'shf-ttl'); var a = el('a', 'shf-link'); a.href = story.url; a.textContent = story.title; h.appendChild(a);
    box.appendChild(h);
    var p = el('p', 'shf-sum'); p.textContent = story.summary || (story.bullets[0] || ''); box.appendChild(p);
    var means = meansEl(story);
    if (means) box.appendChild(means);
    box.appendChild(footRow(story));
  }
  function card(story) {
    var art = el('article', 'shf-card');
    art.setAttribute('data-shf-id', story.id);   // late-arriving featured images find their card through this
    storyBody(art, story);
    return art;
  }

  // ---------- masonry: fixed columns, each card dropped into the shortest one ----------
  // Columns are wrappers so a later page appends below a column and never re-balances the cards
  // already on screen (CSS `columns` would reshuffle everything on every append).
  var colEls = [];
  function colCount() {   // read the tracks the CSS actually built, so the breakpoints cannot drift apart
    var tpl = getComputedStyle(grid).gridTemplateColumns || '';
    return Math.max(1, Math.min(3, tpl.split(' ').filter(Boolean).length || 1));
  }
  function masonryReset() {
    grid.innerHTML = '';
    grid.className = 'shf-masonry';
    colEls = [];
    for (var i = 0, n = colCount(); i < n; i++) {
      var c = el('div', 'shf-col');
      c.setAttribute('role', 'none');   // keep the articles as feed children in the a11y tree
      grid.appendChild(c);
      colEls.push(c);
    }
    lastCols = colEls.length;
    celebPlaced = 0;
    if (gridMore) buildCols(gridMore, colEls2);   // celeb view rebuild (resize re-place): band stays, lower masonry resets
  }

  // ---------- celebrity spotlight band: the fixed 3rd row of the Entertainment (India) /
  // Culture (International) views. The first two rows stay in #shfGrid; the band mounts after
  // them and every later card lands in #shfGridMore below, so pagination never moves it.
  // Celebrity stories live ONLY in the celebrity / global-celebrity categories, so they never
  // reach these card grids, the reel or the rail - the band is their single surface here.
  var CELEB_CATS = { entertainment: 'india', 'culture-entertainment': 'intl' };
  var celebBand = null, celebBandRegion = null, gridMore = null, colEls2 = [];
  var celebSplitAt = 6, celebPlaced = 0;
  function celebLiveRegion() {   // the region the feed is actually showing right now
    return !!(window.shRegionNav && window.shRegionNav.current() === 'International') ? 'intl' : 'india';
  }
  function celebActive() {
    // region-aware: entertainment belongs to India, culture-entertainment to International.
    // Without the region check a band mounted for India survives a switch to International
    // (curCat is still 'entertainment' at the repaint) and shows Indian celebs abroad.
    var want = CELEB_CATS[curCat];
    return !!(want && window.shCelebFlow && want === celebLiveRegion());
  }
  function buildCols(host, into) {
    host.innerHTML = '';
    into.length = 0;
    var tpl = getComputedStyle(host).gridTemplateColumns || '';
    var n = Math.max(1, Math.min(3, tpl.split(' ').filter(Boolean).length || 1));
    for (var i = 0; i < n; i++) {
      var c = el('div', 'shf-col');
      c.setAttribute('role', 'none');
      host.appendChild(c);
      into.push(c);
    }
  }
  function celebMount() {
    if (!gridMore) {
      gridMore = el('div', 'shf-masonry');
      gridMore.id = 'shfGridMore';
      gridMore.setAttribute('role', 'feed');
      gridMore.setAttribute('aria-label', 'More news stories');
    }
    if (!celebBand || celebBandRegion !== CELEB_CATS[curCat]) {   // page jumps keep the band playing
      if (celebBand) celebBand.destroy();
      var intlNow = !!(window.shRegionNav && window.shRegionNav.current() === 'International');
      celebBand = window.shCelebFlow.mount({
        parent: sec, before: pages,
        region: CELEB_CATS[curCat],
        label: intlNow ? 'International' : 'India'
      });
      celebBandRegion = CELEB_CATS[curCat];
    }
    if (!gridMore.parentNode) sec.insertBefore(gridMore, pages);
    buildCols(gridMore, colEls2);
  }
  function celebTeardown() {
    if (celebBand) { celebBand.destroy(); celebBand = null; }
    celebBandRegion = null;
    if (gridMore) {
      if (gridMore.parentNode) gridMore.parentNode.removeChild(gridMore);
      gridMore = null;

    }
    colEls2.length = 0;
    celebPlaced = 0;
  }
  // a region switch must never leave the other region's band on screen: drop it the moment the
  // live region no longer matches the band's region (the next celeb-view paint rebuilds it).
  document.addEventListener('sh-region', function () {
    if (celebBand && celebBandRegion && celebBandRegion !== celebLiveRegion()) celebTeardown();
  });
  // Top Stories: the reel owns the right two columns, so the hero desk card takes the left column
  // beside it instead of the pinboard (three-column layouts only).
  function leadCol() {
    if (!reelTop) return null;
    var split = colCount() === 3;
    reelTop.classList.toggle('is-split', split);
    var lead = reelTop.querySelector('.shf-lead');
    if (!split) {
      if (lead) reelTop.removeChild(lead);
      return null;
    }
    if (!lead) {
      lead = el('div', 'shf-col shf-lead');
      lead.setAttribute('role', 'none');
      reelTop.insertBefore(lead, reelBox);
    }
    return lead;
  }
  function placeAll(cards) {   // plain card feeds (chip views): shortest-column drop, then level the columns
    cards.forEach(place);
    levelCols();
  }
  // Pinterest ends flush: a column that runs short grows the art of its last cards, never the cards
  // themselves, so no white wedge is left under the pinboard.
  function levelCols() {
    var bottoms = [];
    colEls.forEach(function (c) {
      Array.prototype.forEach.call(c.children, function (cardEl) {
        var m = cardEl.querySelector('.shf-media');
        if (m) m.style.height = '';
      });
    });
    colEls.forEach(function (c) { bottoms.push(c.lastElementChild ? c.lastElementChild.getBoundingClientRect().bottom : 0); });
    var max = Math.max.apply(null, bottoms);
    colEls.forEach(function (c, i) {
      var deficit = Math.round(max - bottoms[i]);
      if (deficit < 4) return;
      var kids = Array.prototype.slice.call(c.children).reverse();
      for (var k = 0; k < kids.length && deficit >= 4; k++) {
        if (kids[k].classList.contains('shf-rail') || kids[k].classList.contains('shf-horo')) continue;   // fixed-ratio desk card: never stretched
        var m = kids[k].querySelector('.shf-media');
        if (!m) continue;
        var grow = Math.min(deficit, 150);
        m.style.height = Math.round(m.getBoundingClientRect().height + grow) + 'px';
        deficit -= grow;
      }
    });
  }
  function place(cardEl) {
    var cols = (colEls2.length && celebPlaced >= celebSplitAt) ? colEls2 : colEls;
    var best = cols[0], bh = best ? best.getBoundingClientRect().height : 0;
    for (var i = 1; i < cols.length; i++) {
      var h = cols[i].getBoundingClientRect().height;
      if (h < bh - 1) { best = cols[i], bh = h; }
    }
    if (best) best.appendChild(cardEl);
    celebPlaced++;
  }
  // column count changes with the viewport: re-place once the width settles
  var lastCols = 0, resizeT = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      if (curCat === 'top-stories') { renderLanding(); return; }   // desk cards + hero split rebuild for the new track count
      if (!colEls.length) { lastCols = 0; return; }
      var n = colCount();
      if (n === lastCols) return;
      var cards = Array.prototype.slice.call(sec.querySelectorAll('.shf-card:not(.shf-reel-card):not(.shf-horo):not(.shf-rail)'));
      masonryReset();
      placeAll(cards);
    }, 160);
  }, { passive: true });

  // ---------- celeb & film reel: port of the Framer "infinite-3d-carousel" component ----------
  // Same geometry and motion as framer.com/m/infinite-3d-carousel (5 slots, spring + momentum drag,
  // depth blur), rewritten against plain DOM so the page still loads no React and no Framer runtime.
  var REEL = {
    cw: 430, ch: 440, radius: 24, blur: 6, drag: 1, speed: 28, dir: -1,
    perspective: 1800, sideRotation: 14, sideTilt: 6, stepRatio: 130 / 430   // cardWidth 430 - overlap 300
  };
  var REEL_CHEV_L = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var REEL_CHEV_R = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var reelBox = null, reelTop = null, reelStage = null, reelCap = null, reelCards = [], reelArts = [], reelItems = [];
  var reelCtl = null, reelPrev = null, reelDots = null, reelNext = null, reelPauseBtn = null, reelDotEls = [], reelCur = -1, reelIdleUntil = 0;
  var reelStep = 130, reelCycle = 0, reelRaf = null, reelLast = 0, reelVisible = false;
  var reelTarget = 0, reelRendered = 0, reelMomentum = 0, reelSpringVel = 0;
  var reelPointer = null, reelMoved = false, reelPaused = false, reelLastX = 0, reelLastT = 0, reelIO = null;
  var reelHold = false, reelManual = false;   // reelHold: mouse is over the deck; reelManual: reader pressed Pause (WCAG 2.2.2)
  var reelReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Carousel eligibility by category: a global marker beats the shared 'entertainment' desk,
  // because the global celebrity posts also carry 'entertainment' (the takeover merged it onto all 11).
  var REEL_INTL = { 'global-celebrity': 1, 'culture-entertainment': 1 };
  var REEL_INDIA = { celebrity: 1, entertainment: 1 };
  function reelRegion(st) {   // 'intl' | 'india' | '' - which region's carousel a story belongs to
    var i;
    for (i = 0; i < st.cats.length; i++) if (REEL_INTL[st.cats[i]]) return 'intl';
    for (i = 0; i < st.cats.length; i++) if (REEL_INDIA[st.cats[i]]) return 'india';
    return '';
  }
  function reelList() {   // the active region's celeb & entertainment stories only, newest first, one entry per story
    var reg = celebLiveRegion(), seen = {}, out = [];
    items.forEach(function (st) {
      if (reelRegion(st) !== reg) return;
      if (seen[st.id]) return;
      seen[st.id] = 1;
      out.push(st);
    });
    return out;
  }
  function reelAllIds() {   // every carousel story (either region): never repeated as a card under Top Stories
    var m = {};
    items.forEach(function (st) { if (reelRegion(st)) m[st.id] = 1; });
    return m;
  }
  function smoothstep(e0, e1, x) {
    if (e0 === e1) return x < e0 ? 0 : 1;
    var t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }
  function signedWrap(v, cycle) {
    if (cycle <= 0) return 0;
    return ((v + cycle / 2) % cycle + cycle) % cycle - cycle / 2;
  }
  function reelArt(st) {   // story illustration shown whole inside the card, the way a poster sits in a frame
    var svg = (ART[st.art] || ART.globe).replace('xMidYMid slice', 'xMidYMid meet');
    var base = svg.match(/#[0-9a-fA-F]{6}/);
    return { html: svg, bg: base ? base[0] : '#101A2E' };
  }
  function reelMetrics() {   // card box, slot pitch and loop length, straight from the component's own defaults
    var sw = (reelStage && reelStage.clientWidth) || window.innerWidth;
    // smaller than the component's 430 so the deck sits calmly in its block instead of filling it
    var cw = Math.round(window.innerWidth < 640 ? Math.min(340, sw * 0.78) : Math.min(395, sw * 0.46));   // 0.78 on phones: enough neighbour showing for the 3D to read
    REEL.cw = cw;
    REEL.ch = Math.round(cw * 4 / 3);   // 3:4 portrait cards, as asked
    reelStep = Math.max(70, cw * REEL.stepRatio);
    // one full turn covers every story, not just the 5 rendered slots: otherwise the fold teleports the centre
    reelCycle = (reelItems.length || reelCards.length) * reelStep;
    reelCards.forEach(function (c) {
      c.style.width = cw + 'px';
      c.style.minWidth = cw + 'px';
      c.style.height = REEL.ch + 'px';
    });
    if (reelStage) reelStage.style.height = Math.round(REEL.ch * 1.12) + 'px';   // 1.12 (was 1.18): reserves room for the caption + controls row
  }
  function reelFrame(rendered) {
    if (!reelCards.length || !reelItems.length) return;
    var solo = reelItems.length < 2;   // one story: a single centred poster, no ring of copies
    var signed = signedWrap(rendered, reelCycle);
    var active = -signed / reelStep;
    var nearest = Math.round(active);
    var front = null, frontAbs = 9, frontIdx = 0;
    reelCards.forEach(function (cardEl, slot) {
      if (solo && slot !== 2) { cardEl.style.opacity = '0'; cardEl.style.pointerEvents = 'none'; cardEl.tabIndex = -1; cardEl.setAttribute('aria-hidden', 'true'); return; }
      var virtual = nearest + (slot - 2);
      var n = reelItems.length;
      var itemIdx = ((virtual % n) + n) % n;
      var st = reelItems[itemIdx];
      var raw = virtual - active, abs = Math.abs(raw);
      var clamped = Math.min(abs, 2.25);
      var dir = raw === 0 ? 0 : raw > 0 ? 1 : -1;
      var depth = Math.pow(Math.min(1, clamped / 2), 0.9);
      var blurPx = REEL.blur <= 0 ? 0 : REEL.blur * smoothstep(0.35, 2.25, abs);
      var sh = smoothstep(0, 1.5, abs);
      cardEl.style.zIndex = String(1000 - Math.round(clamped * 100));
      var op = Math.max(0, Math.min(1, 1 - smoothstep(1.35, 2.85, abs)));
      cardEl.style.opacity = String(op);
      if (op <= 0.01) { cardEl.tabIndex = -1; cardEl.setAttribute('aria-hidden', 'true'); }   // faded-off copies leave the tab order and the a11y tree
      else { cardEl.removeAttribute('tabindex'); cardEl.removeAttribute('aria-hidden'); }
      cardEl.style.transform = 'translate3d(calc(-50% + ' + (raw * reelStep) + 'px), -50%, ' + (110 - depth * 160) + 'px)'
        + ' rotateY(' + (-dir * depth * REEL.sideRotation) + 'deg)'
        + ' rotateZ(' + (dir * depth * REEL.sideTilt) + 'deg)'
        + ' scale(' + (1 - depth * 0.24) + ')';
      cardEl.style.filter = blurPx > 0 ? 'blur(' + blurPx + 'px)' : 'none';
      cardEl.style.boxShadow = '0 ' + (20 - sh * 8) + 'px ' + (40 - sh * 12) + 'px rgba(10, 31, 51, ' + Math.max(0.10, 0.30 - sh * 0.09) + ')';   // ink-tinted, not neutral black
      if (cardEl.reelIdx !== itemIdx || (st.img && st.img !== reelArts[slot]._imgFail && reelArts[slot]._imgSrc !== st.img)) {   // slot change, or the story's photo just arrived
        cardEl.reelIdx = itemIdx;
        cardEl.href = st.url;
        cardEl.setAttribute('aria-label', 'Open story: ' + st.title);
        if (st.img && st.img !== reelArts[slot]._imgFail) {   // real featured image covers the card; the SVG art stays the fallback
          if (reelArts[slot]._imgSrc !== st.img) {
            reelArts[slot]._imgSrc = st.img;
            reelArts[slot].innerHTML = '';
            var im = document.createElement('img');
            im.alt = ''; im.decoding = 'async'; im.loading = 'lazy';
            im.draggable = false;   // a natively draggable image fires dragstart -> pointercancel and kills the swipe
            im.src = st.img;
            im.onerror = function () {   // broken photo: keep the SVG art and never retry this URL
              reelArts[slot]._imgFail = st.img;
              var fb = reelArt(st);
              reelArts[slot].innerHTML = fb.html;
              reelArts[slot].style.background = fb.bg;
              cardEl.style.background = fb.bg;
            };
            reelArts[slot].appendChild(im);
          }
          reelArts[slot].style.background = '#101A2E';
          cardEl.style.background = '#101A2E';
        } else {
          reelArts[slot]._imgSrc = '';
          var art = reelArt(st);
          reelArts[slot].innerHTML = art.html;
          reelArts[slot].style.background = art.bg;
          cardEl.style.background = art.bg;   // card takes its artwork's colour, so no white slab behind the deck
        }
      }
      if (abs < frontAbs) { frontAbs = abs; front = st; frontIdx = itemIdx; }
    });
    if (front && reelCap.st !== front) {   // the caption names whichever story is upright
      reelCap.st = front;
      reelCap.textContent = front.title;
      reelCap.href = front.url;
      if (frontIdx !== reelCur) {
        reelCur = frontIdx;
        var win = window.innerWidth < 400 ? 2 : 4;   // five dots at 320px keeps both arrows on screen (32px touch targets)
        reelDotEls.forEach(function (d, i) {
          var gap = Math.min(Math.abs(i - reelCur), reelDotEls.length - Math.abs(i - reelCur));   // wraps round the deck
          d.hidden = gap > win;                  // a window, not a strip: the row never crowds the arrows
          if (i === reelCur) d.setAttribute('aria-current', 'true');
          else d.removeAttribute('aria-current');
        });
      }
    }
  }
  function reelTick(t) {
    reelRaf = null;
    var dt = reelLast > 0 ? Math.min(Math.max((t - reelLast) / 1000, 1 / 240), 1 / 30) : 1 / 60;
    reelLast = t;
    if (reelReduced) {
      reelTarget = reelRendered;
      reelMomentum = reelSpringVel = 0;
    } else {
      if (reelVisible && reelPointer === null && !reelPaused && !reelHold && !reelManual && t >= reelIdleUntil && reelItems.length > 1) reelTarget += REEL.dir * REEL.speed * dt;
      reelTarget += reelMomentum * dt;
      reelMomentum *= Math.pow(0.94, dt * 60);
      if (Math.abs(reelMomentum) < 0.2) reelMomentum = 0;
      var k = reelPointer !== null ? 240 : 170, c = reelPointer !== null ? 30 : 24;
      reelSpringVel += ((reelTarget - reelRendered) * k - reelSpringVel * c) * dt;
      reelRendered += reelSpringVel * dt;
    }
    reelFrame(reelRendered);
    if (!reelReduced || reelPointer !== null
      || Math.abs(reelTarget - reelRendered) > 0.015 || Math.abs(reelSpringVel) > 0.015 || Math.abs(reelMomentum) > 0.015) {
      reelRaf = requestAnimationFrame(reelTick);
    }
  }
  function reelRun() {
    if (reelRaf === null) { reelLast = 0; reelRaf = requestAnimationFrame(reelTick); }
  }
  function reelSettle() {   // reduced motion: jump, never animate
    reelRendered = reelTarget;
    reelMomentum = reelSpringVel = 0;
    reelFrame(reelRendered);
  }
  function reelCurIdx() {   // the story under the centre slot: reelCur is kept in sync by reelFrame, so the buttons can never disagree with the dots
    return reelCur < 0 ? 0 : reelCur;
  }
  function reelGoTo(i) {   // dots and step buttons: animate to story i the shortest way round the loop
    var n = reelItems.length;
    if (!n || !reelStep) return;
    var delta = i - reelCurIdx();
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    reelTarget -= delta * reelStep;
    reelMomentum = reelSpringVel = 0;
    reelIdleUntil = (performance.now ? performance.now() : Date.now()) + 7000;   // let the chosen story be read before the drift resumes
    if (reelReduced) reelSettle(); else reelRun();
    reelSay();
  }
  var reelSayT = 0;
  function reelSay() {   // announce the story the reader moved to, once the spring has settled on it
    clearTimeout(reelSayT);
    reelSayT = setTimeout(function () {
      if (!reelCap || !reelCap.st || !reelItems.length) return;
      sr.textContent = 'Reel: ' + reelCap.st.title + ' (' + (reelCurIdx() + 1) + ' of ' + reelItems.length + ')';
    }, 480);
  }
  function buildReel() {
    var list = reelList();
    if (!list.length) return;   // no carousel story in this region: the landing falls back to the plain grid
    reelItems = list;
    reelBox = el('section', 'shf-reel');
    reelBox.tabIndex = 0;
    reelBox.setAttribute('role', 'region');
    reelBox.setAttribute('aria-roledescription', 'carousel');
    reelBox.setAttribute('aria-label', 'Celebrity and film stories. Drag, or use the left and right arrow keys.');
    var stageEl = reelStage = el('div', 'shf-reel-stage');
    for (var s = 0; s < 5; s++) {
      var a = el('a', 'shf-card shf-reel-card');
      a.draggable = false;
      var art = el('div', 'shf-media shf-reel-art');
      a.appendChild(art);
      stageEl.appendChild(a);
      reelCards.push(a);
      reelArts.push(art);
    }
    reelBox.appendChild(stageEl);
    reelCap = el('a', 'shf-reel-cap');
    reelBox.appendChild(reelCap);
    reelCtl = el('div', 'shf-reel-ctl');
    reelPrev = el('button', 'shf-reel-btn');
    reelPrev.type = 'button';
    reelPrev.setAttribute('aria-label', 'Previous story');
    reelPrev.innerHTML = REEL_CHEV_L;
    reelDots = el('div', 'shf-reel-dots');
    reelDots.setAttribute('role', 'group');
    reelDots.setAttribute('aria-label', 'Choose a story');
    reelNext = el('button', 'shf-reel-btn');
    reelNext.type = 'button';
    reelNext.setAttribute('aria-label', 'Next story');
    reelNext.innerHTML = REEL_CHEV_R;
    reelCtl.appendChild(reelPrev);
    reelCtl.appendChild(reelDots);
    reelCtl.appendChild(reelNext);
    if (list.length < 2) reelCtl.style.display = 'none';
    reelBox.appendChild(reelCtl);
    reelPrev.addEventListener('click', function () { reelGoTo((reelCurIdx() - 1 + reelItems.length) % reelItems.length); });
    reelNext.addEventListener('click', function () { reelGoTo((reelCurIdx() + 1) % reelItems.length); });
    // Pause / start auto-advance in the deck's top-right corner: visible whenever the reel moves on its own.
    var REEL_PAUSE_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5.5 3.5v9M10.5 3.5v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    var REEL_PLAY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 3l8 5-8 5z" fill="currentColor"/></svg>';
    reelPauseBtn = el('button', 'shf-gbtn shf-reel-pause');
    reelPauseBtn.type = 'button';
    function paintPause() {
      reelPauseBtn.innerHTML = reelManual ? REEL_PLAY_ICON : REEL_PAUSE_ICON;
      reelPauseBtn.setAttribute('aria-label', reelManual ? 'Start auto-advance' : 'Pause auto-advance');
    }
    paintPause();
    if (list.length < 2 || reelReduced) reelPauseBtn.hidden = true;
    // resuming from the Start button must not be blocked by the focus-pause on that same button
    reelPauseBtn.addEventListener('click', function () { reelManual = !reelManual; paintPause(); if (!reelManual) { reelPaused = false; reelRun(); } });
    reelBox.appendChild(reelPauseBtn);
    reelDotEls = [];
    list.forEach(function (st, i) {
      var d = el('button', 'shf-reel-dot');
      d.type = 'button';
      d.setAttribute('aria-label', 'Show story ' + (i + 1) + ' of ' + list.length + ': ' + st.title);
      d.addEventListener('click', function () { reelGoTo(i); });
      reelDots.appendChild(d);
      reelDotEls.push(d);
    });
    reelCur = -1;
    reelTop = el('div', 'shf-top');
    reelTop.appendChild(reelBox);
    sec.insertBefore(reelTop, grid);
    reelTop.hidden = curCat !== 'top-stories';
    reelMetrics();
    reelFrame(0);

    reelBox.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || reelItems.length < 2) return;
      reelPointer = e.pointerId;
      reelMoved = false;
      reelLastX = e.clientX;
      reelLastT = e.timeStamp;
      reelTarget = reelRendered;
      reelMomentum = reelSpringVel = 0;
      window.addEventListener('pointerup', reelRelease);       // release can land outside the reel: catch it on the window
      window.addEventListener('pointercancel', reelRelease);
      reelRun();   // no pointer capture yet: capturing here retargets the click to the reel and eats card links
    });
    reelBox.addEventListener('pointermove', function (e) {
      if (reelPointer !== e.pointerId) return;
      var dx = e.clientX - reelLastX;
      if (!reelMoved && Math.abs(dx) > 3) { reelMoved = true; reelBox.setPointerCapture(e.pointerId); }
      var dt = Math.max((e.timeStamp - reelLastT) / 1000, 0.001);
      reelLastX = e.clientX;
      reelLastT = e.timeStamp;
      var sdx = dx * REEL.drag;
      reelTarget += sdx;
      if (reelReduced) reelSettle();
      else {
        var max = Math.max(1400, reelStep * 14);
        var inst = Math.max(-max, Math.min(max, sdx / dt));
        reelMomentum += (inst - reelMomentum) * (1 - Math.exp(-20 * dt));
      }
    });
    function reelRelease(e) {
      if (reelPointer !== e.pointerId) return;
      reelPointer = null;
      window.removeEventListener('pointerup', reelRelease);
      window.removeEventListener('pointercancel', reelRelease);
      if (reelBox.hasPointerCapture(e.pointerId)) reelBox.releasePointerCapture(e.pointerId);
      if (reelReduced) reelSettle(); else reelRun();
      if (reelMoved) reelSay();
    }
    reelBox.addEventListener('dragstart', function (e) { e.preventDefault(); });   // belt and braces: no native drag inside the deck
    reelBox.addEventListener('focusin', function () { reelPaused = true; });     // the card under the ring must not slide away
    reelBox.addEventListener('focusout', function () { reelPaused = false; reelRun(); });
    reelBox.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') reelHold = true; });   // hover pauses the drift too
    reelBox.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { reelHold = false; if (reelPointer === null && !reelReduced) reelRun(); } });
    reelBox.addEventListener('click', function (e) {   // a drag is not a click on the card underneath
      if (reelMoved) { reelMoved = false; e.preventDefault(); e.stopPropagation(); }
    }, true);
    reelBox.addEventListener('keydown', function (e) {
      if (reelItems.length < 2 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      reelTarget += (e.key === 'ArrowRight' ? -1 : 1) * reelStep;
      reelIdleUntil = (performance.now ? performance.now() : Date.now()) + 7000;
      if (reelReduced) reelSettle(); else reelRun();
      reelSay();
    });
    if ('IntersectionObserver' in window) {
      reelIO = new IntersectionObserver(function (rs) {
        reelVisible = rs[0].isIntersecting;
        if (reelVisible) reelRun();
      }, { threshold: 0.2 });
      reelIO.observe(reelBox);
    } else {
      reelVisible = true;
    }
    if (reelReduced) reelSettle(); else reelRun();
  }
  function reelRebuild() {   // region switch: tear the reel down completely so no state or dot survives from the other region
    if (reelRaf !== null) { cancelAnimationFrame(reelRaf); reelRaf = null; }
    if (reelIO) { reelIO.disconnect(); reelIO = null; }
    if (reelTop && reelTop.parentNode) reelTop.parentNode.removeChild(reelTop);
    reelBox = reelTop = reelStage = reelCap = reelCtl = reelPrev = reelDots = reelNext = reelPauseBtn = null;
    reelCards = []; reelArts = []; reelItems = []; reelDotEls = [];
    reelCur = -1; reelTarget = reelRendered = reelMomentum = reelSpringVel = 0;
    reelCycle = 0; reelIdleUntil = 0; reelVisible = false; reelPointer = null;
    reelPaused = false; reelMoved = false; reelHold = false; reelManual = false;
    buildReel();
  }
  var reelRz = 0;
  window.addEventListener('resize', function () {
    clearTimeout(reelRz);
    reelRz = setTimeout(function () {
      if (!reelBox) return;
      reelMetrics();
      reelFrame(reelRendered);
    }, 160);
  }, { passive: true });

  // ---------- pagination: numbered circles + auto-append next page near the bottom ----------
  var PAGE = 9;
  var curPage = 1, totalPages = 1, viewStart = 1, nextSlice = null;   // viewStart = first page currently shown (deep links show one page only)

  function filtered(slug) {
    var reel = slug === 'top-stories' ? reelAllIds() : null;   // carousel stories never repeat as Top Stories cards
    return items.filter(function (st) { return st.cats.indexOf(slug) > -1 && !(reel && reel[st.id]); });
  }
  function paint(append) {
    var f = filtered(curCat);
    var upto = Math.min(curPage * PAGE, f.length);
    if (append) {
      for (var i = Math.min((curPage - 1) * PAGE, f.length); i < upto; i++) place(card(f[i]));
    } else {
      masonryReset();
      if (celebActive()) celebMount();
      else if (celebBand || gridMore) celebTeardown();
      if (!upto) {
        var e = el('div', 'shf-empty');
        var b = el('b'); b.textContent = (catByName[curCat] || curCat) + ' \u2014 no stories filed here yet.';
        var s = el('span'); s.textContent = 'Pick another category above; new stories publish through the day.';
        e.appendChild(b); e.appendChild(s); grid.appendChild(e);
      }
      for (var j = (viewStart - 1) * PAGE; j < upto; j++) place(card(f[j]));
    }
    var oldEnd = grid.querySelector('.shf-feed-end'); if (oldEnd) grid.removeChild(oldEnd);
    if (upto >= f.length) { // end of the feed: a full-width marker, and the scroll sentinel must stop firing
      var end = el('div', 'shf-feed-end'); end.style.cssText = 'grid-column:1/-1;padding:24px 0;text-align:center;color:var(--ink-3,#6b7280);font-size:.9rem';
      end.textContent = 'You\u2019re all caught up \u2014 ' + f.length + ' ' + (f.length === 1 ? 'story' : 'stories') + ' in ' + (catByName[curCat] || curCat) + '.';
      grid.appendChild(end);
    }
    ensureNote();
    grid.setAttribute('aria-busy', 'false');
    queueRailBuild();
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
 if (curCat === 'top-stories' || totalPages <= 1) { pages.hidden = true; return; }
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
 if (hadFocus) { // keep keyboard focus on the pager across repaints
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
function goPage(n, fromMore) {
 if (n < 1 || n > totalPages || n === curPage) return;
 if (curCat === 'top-stories' && nextSlice) { viewStart = curPage = n; paintLandingAppend(); } // landing "View more" appends desk stories
 else if (viewStart < curPage && n === curPage + 1) { curPage = n; paint(true); } // a scrolled-forward tail: Next appends, never drops what was read
 else { curPage = n; paint(false); } // a jump or a deep-linked page: that page alone; viewStart stays until the repaint seats the pager, so Next still fires
 lastJump = Date.now();
 navMode = 'push'; syncHash();
 sr.textContent = 'Page ' + curPage + ' of ' + totalPages + ': ' + (catByName[curCat] || curCat) + '.';
 if (!fromMore) window.scrollTo({ top: feedTop(), behavior: 'smooth' });
}
function checkSentinel() {
 if (curCat === 'top-stories') return; // landing appends its next slice through "View more"
 if (curPage >= totalPages) return;
 if (sent.getBoundingClientRect().top > window.innerHeight + 800) return; // same preload distance as rootMargin
 if (Date.now() - lastJump <= 1500) return; // just jumped: the next scroll/observer event retries
 curPage++;
 paint(true);
 syncHash();
 clearTimeout(sentTimer);
 sentTimer = setTimeout(checkSentinel, 400); // tall viewports: keep loading while the sentinel stays in view
}
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) checkSentinel();
    }, { rootMargin: '0px 0px 800px 0px' }).observe(sent);
  }
  // the sentinel stays "intersecting" across appends, so the observer alone can miss pages — scroll events re-check
  var sentRaf = 0, sentTimer = 0;
  window.addEventListener('scroll', function () {
    if (sentRaf) return;
    sentRaf = requestAnimationFrame(function () { sentRaf = 0; checkSentinel(); });
  }, { passive: true });

function render() {
 lastJump = Date.now(); // stop the observer instantly re-appending after a category switch / popstate
 clearTimeout(sentTimer); // and drop any queued re-check from the previous view
 if (!sportBox && sportsStories().length) buildSports(); // the feed can land after boot(): build it then
 if (location.pathname === '/news/' && !horoCard) buildHoro(); // the card always shows, story or not
 if (reelTop) reelTop.hidden = curCat !== 'top-stories'; // celeb & film reel belongs to the landing view
 if (sportBox) sportBox.hidden = curCat !== 'top-stories'; // sports band belongs to the landing view too
 if (horoCard && horoCard.parentNode && curCat !== 'top-stories') horoCard.parentNode.removeChild(horoCard);
 if (curCat === 'top-stories') { renderLanding(); paintSports(); syncHash(); return; }
 var f = filtered(curCat);
 totalPages = Math.max(1, Math.ceil(f.length / PAGE));
 if (curPage > totalPages) curPage = totalPages;
 viewStart = curPage;
 paint(false);
 syncHash();
}

  // ---------- sports band: newest sports story over the photo of the sport its text names ----------
  // The photos are section art, not reportage: the image is chosen from the story's own words, so a new
  // or edited sports post picks a different picture on the next load.
  var sportBox = null, sportImg = null, sportHead = null, sportLink = null, sportSum = null,
    sportMeta = null, sportCta = null, sportMore = null, sportList = null, sportAll = null, sportImgAlt = null, sportBand = null, sportIO = null;
  var ARROW_R = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/></svg>';
  var SPORT_WORDS = {
    football: ['football', 'soccer', 'striker', 'midfielder', 'keeper', 'goalkeeper', 'offside', 'derby', 'league', 'transfer', 'loan', 'trophy', 'fixture', 'clubs', 'pitch', 'boot'],
    'ice-hockey': ['ice hockey', 'puck', 'rink', 'slap shot'],
    'field-hockey': ['hockey', 'penalty corner'],
    cricket: ['cricket', 'wicket', 'innings', 'stumps', 'batting', 'batsman', 'bowler', 'pacer', 'spinner', 'test match', 'odi', 't20', 'run-rate', 'cover drive'],
    tennis: ['tennis', 'grand-slam', 'grand slam', 'wimbledon', 'ace', 'baseline', 'tiebreak'],
    basketball: ['basketball', 'hoop', 'dunk', 'three-pointer', 'free throw', 'nba'],
    archery: ['archery', 'bow and arrow', 'arrow', 'recurve', 'bullseye'],
    curling: ['curling', 'the stone', 'hammer'],
    billiards: ['billiards', 'snooker', 'pool table', 'cue', 'cushion'],
    skiing: ['skiing', 'ski', 'slalom', 'downhill', 'alpine'],
    surfing: ['surfing', 'surf', 'swell', 'board'],
    swimming: ['swimming', 'swimmer', 'freestyle', 'butterfly', 'backstroke', 'medley', 'lifeguard'],
    badminton: ['badminton', 'shuttlecock', 'shuttle', 'smash'],
    bowling: ['bowling', 'tenpin', 'lane', 'spare', 'split'],
    'beach-volleyball': ['beach volleyball', 'volleyball', 'sand court'],
    racquetball: ['racquetball', 'squash', 'racquet', 'racket court'],
    'table-tennis': ['table tennis', 'ping pong', 'paddle', 'table-tennis'],
    'water-polo': ['water polo', 'polo'],
    darts: ['darts', 'dart', 'bull', 'treble', 'checkout'],
    'disc-golf': ['disc golf', 'frisbee', 'chains', 'disc'],
    golf: ['golf', 'golfer', 'birdie', 'bogey', 'tee', 'fairway', 'green', 'caddie']
  };
  var SPORT_FALLBACK = 'football';   // nothing in the text names a sport: the section's generic field photo
  function sportArt(st) {
    var hay = (st.title + ' ' + (st.summary || '') + ' ' + (st.bullets || []).join(' ')).toLowerCase();
    var head = st.title.toLowerCase(), best = '', bestScore = 0;
    Object.keys(SPORT_WORDS).forEach(function (slug) {
      var score = 0;
      SPORT_WORDS[slug].forEach(function (w) {
        if (hay.indexOf(w) === -1) return;
        score += 1 + (head.indexOf(w) !== -1 ? 2 : 0);   // a sport named in the headline outranks one in passing
      });
      if (score > bestScore) { bestScore = score; best = slug; }
    });
    return best || SPORT_FALLBACK;
  }
  // Strict regional sports: the desk's own category is not enough (misfiled general news lands there),
  // so a story must also read as sport in its title/dek, and an India-bar story must name India.
  var SPORT_TEXT_RE = /\b(cricket(?:er)?s?|test matches?|odis?|t20i?s?|t20s?|wickets?|innings|stumps|batsm[ae]n|batswom[ae]n|bowlers?|all-?rounders?|run-?rate|cover drive|googly|football(?:er)?s?|soccer|strikers?|midfielders?|goalkeepers?|offside|premier league|la liga|serie a|bundesliga|champions league|europa league|fifa|uefa|world cup|indian super league|hockey|penalty corner|penalty stroke|badminton|shuttlecocks?|wimbledon|grand slam|us open|australian open|french open|\batp\b|\bwta\b|tie-?break|athletics|marathon|sprinters?|relay race|long jump|high jump|javelin|discus|shot put|pole vault|olympics?|olympians?|asian games|commonwealth games|kabaddi|chess|grandmaster|checkmate|boxers?|boxing|heavyweight|flyweight|wrestlers?|wrestling|archery|recurve|quiver|weightlifting|weightlifters?|powerlifting|swimmers?|swimming|backstroke|butterfly stroke|medley|gymnastics|gymnasts?|basketball|volleyball|table tennis|ping pong|squash|golf(?:er)?s?|birdie|bogey|fairway|formula (?:1|one)|\bf1\b|grand prix|motogp|motorsport|pole position|podium|sailing|rowing|equestrian|fencing|judo|taekwondo|kho kho|santosh trophy|durand cup|ranji|duleep|deodhar|semi-?finals?|quarter-?finals?|knockouts?|hat-?trick|clean sheet|man of the match|player of the match|medal(?:ist)?s?|title race|league (?:title|cup|crown))\b/i;
  var INDIA_SPORT_RE = /\b(indian?|bcci|ipl|ranji|pro kabaddi|indian super league|hockey india|santosh trophy|durand cup|khelo india|kabaddi league)\b/i;
  function sportDesk() {   // the current region's own sports desk: whichever chip of the visible bar is about sport
    return chips.filter(function (c) { return /sport/.test(c.slug); })[0] || null;
  }
  function sportsStories() {
    var desk = sportDesk();
    if (!desk) return [];
    var intl = desk.slug === 'global-sports';
    return items.filter(function (st) {
      if (st.cats.indexOf(desk.slug) === -1) return false;
      var txt = st.title + ' ' + (st.summary || '') + ' ' + (st.bullets || []).join(' ');
      if (!SPORT_TEXT_RE.test(txt)) return false;   // shortcut: a sport story that never names the sport is dropped until the term list grows
      return intl || INDIA_SPORT_RE.test(txt);
    });
  }
  // pointing at or tabbing to a row previews that story's own art on the poster, so the desk answers the eye
  var sportGen = 0;   // bumped per region so a late image load cannot paint the other region's art
  function previewOn(a, st) {
    var src = 'https://saralhelp.com/media/site/sports/' + sportArt(st) + '.webp';
    var gen = sportGen, want = false;
    a.setAttribute('data-art', src);   // the warm-up reads it, so a preview never fades in empty
    function shown() { return gen === sportGen && want && sportImgAlt.getAttribute('src') === src && sportImgAlt.complete && sportImgAlt.naturalWidth; }
    function loaded() { if (shown()) sportImgAlt.classList.add('is-on'); }   // the handler never flips a newer row's preview on or off
    function apply() {
      if (gen !== sportGen) return;
      if (!want) { sportImgAlt.classList.remove('is-on'); return; }
      if (sportImgAlt.getAttribute('src') !== src) sportImgAlt.setAttribute('src', src);
      if (shown()) sportImgAlt.classList.add('is-on');
      else sportImgAlt.onload = loaded;   // fade in only once the art is there: never a dark hole
    }
    a.addEventListener('pointerenter', function () { want = true; apply(); });
    a.addEventListener('focus', function () { want = true; apply(); });
    a.addEventListener('pointerleave', function () { want = false; apply(); });
    a.addEventListener('blur', function () { want = false; apply(); });
  }
  function paintSports() {
    var pool = sportsStories();
    if (!sportBox) return;
    if (!pool.length) { sportBox.hidden = true; return; }   // the other region may have no sports story
    var lead = pool[0];
    sportImg.src = 'https://saralhelp.com/media/site/sports/' + sportArt(lead) + '.webp';
    sportLink.href = lead.url;
    sportLink.textContent = lead.title;
    sportSum.textContent = lead.summary || (lead.bullets && lead.bullets[0]) || '';
    sportSum.hidden = !sportSum.textContent;
    sportMeta.innerHTML = '';
    [lead.desk || 'Sports Desk', timeLabel(lead), (lead.read || 4) + ' min read'].forEach(function (txt) {
      var cell = el('span', 'shf-sport-metai');
      cell.textContent = txt;
      sportMeta.appendChild(cell);
    });
    sportCta.href = lead.url;
    var desk = sportDesk();
    if (desk) sportAll.href = desk.el.getAttribute('href');   // the region's own sports desk, from the live bar
    sportAll.hidden = !desk;
    sportGen++;   // a late preview load from the previous region is now ignored
    sportImgAlt.classList.remove('is-on');   // a new region starts on its own lead poster
    sportImgAlt.removeAttribute('src');
    sportList.innerHTML = '';
    pool.slice(1, 4).forEach(function (st, i) {   // the rest of the sports desk beside the lead
      var li = el('li', 'shf-sport-li');
      var a = el('a', 'shf-sport-morelink');
      a.href = st.url;
      previewOn(a, st);
      a.appendChild(el('span', 'shf-sport-n', '0' + (i + 1)));
      var ttl = el('span', 'shf-sport-moret');
      ttl.textContent = st.title;
      a.appendChild(ttl);
      var t = el('span', 'shf-sport-time');
      t.textContent = timeLabel(st);
      a.appendChild(t);   // time inside the link so the whole row is one target
      li.appendChild(a);
      sportList.appendChild(li);
    });
    sportMore.hidden = !sportList.children.length;
    sportBox.hidden = curCat !== 'top-stories';
    if (!sportIO && !sportBand.classList.contains('is-in') && 'IntersectionObserver' in window) {   // one reveal, once: the index rises into place as the desk arrives
      sportIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (x) { if (x.isIntersecting) { sportBand.classList.add('is-in'); sportIO.disconnect(); sportIO = null; } });
      }, { rootMargin: '0px 0px -12% 0px' });
      sportIO.observe(sportBand);
    }
  }
  function buildSports() {
    if (!sportsStories().length) return;
    sportBox = el('section', 'shf-sports');        // wrapper: the band plus the cards under it
    sportBox.setAttribute('aria-label', 'Sports');
    sportBand = el('div', 'shf-sport');
    var body = el('div', 'shf-sport-body');
    var media = el('div', 'shf-sport-media');
    sportImg = el('img', 'shf-sport-img');
    sportImg.alt = '';                    // section art; the story is named in the text beside it
    sportImg.width = 1440; sportImg.height = 867;   // reserves the box, so the band cannot shift on load
    sportImg.decoding = 'async'; sportImg.fetchPriority = 'low';
    sportImg.loading = 'lazy';            // sits far below the fold: keep it off the LCP path
    media.appendChild(sportImg);
    sportImgAlt = el('img', 'shf-sport-img shf-sport-img--alt');   // the preview layer: the desk answers the eye
    sportImgAlt.alt = '';
    sportImgAlt.setAttribute('aria-hidden', 'true');
    sportImgAlt.width = 1440; sportImgAlt.height = 867;
    sportImgAlt.decoding = 'async';
    media.appendChild(sportImgAlt);
    body.appendChild(media);

    var main = el('div', 'shf-sport-main');
    var kick = el('p', 'shf-sport-kick'); kick.textContent = 'Sports';
    main.appendChild(kick);
    sportHead = el('h2', 'shf-sport-h');
    sportLink = el('a', 'shf-sport-link');
    sportHead.appendChild(sportLink);
    main.appendChild(sportHead);
    sportSum = el('p', 'shf-sport-sum');
    main.appendChild(sportSum);
    sportMeta = el('div', 'shf-sport-meta');
    main.appendChild(sportMeta);
    sportCta = el('a', 'shf-sport-cta', 'Read the story' + ARROW_R);
    main.appendChild(sportCta);
    body.appendChild(main);

    sportMore = el('div', 'shf-sport-more');
    var mh = el('h3', 'shf-sport-moreh'); mh.textContent = 'More in sports';
    var head = el('div', 'shf-sport-morehead');
    head.appendChild(mh);
    sportAll = el('a', 'shf-sport-all', 'All sports' + ARROW_R);   // the way out to the whole desk
    head.appendChild(sportAll);
    sportMore.appendChild(head);
    sportList = el('ul', 'shf-sport-list');
    // first pointer or tab on the desk fetches the previews, so the poster swaps without a wait
    if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      var warmed = false;
      var warm = function () {
        if (warmed) return;
        warmed = true;
        Array.prototype.forEach.call(sportList.querySelectorAll('a[data-art]'), function (a) { (new Image()).src = a.getAttribute('data-art'); });
      };
      sportList.addEventListener('pointerenter', warm);
      sportList.addEventListener('focusin', warm);
    }
    sportMore.appendChild(sportList);
    body.appendChild(sportMore);
    sportBand.appendChild(body);

    sportBox.appendChild(sportBand);

    sec.appendChild(sportBox);   // fourth row of Top Stories: below the pinboard, above the footer
    paintSports();
  }
  /* ---------- Plasma background: React Bits "Plasma" (reactbits.dev, MIT) ported to vanilla JS ----------
     Self-contained: shfPlasma(host, opts). Creates a WebGL2 canvas in `host`; on any failure it
     simply leaves the host's own CSS background visible (progressive enhancement, no fallback UI).
     Tuned for the horoscope card sky: slow violet nebula, misty folds, edge fade, cursor-reactive. */
  var PLASMA_VERT = `#version 300 es
  in vec2 aPosition;
  void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }`;
  var PLASMA_VOLUME = `#version 300 es
  precision highp float;
  uniform vec2 uView;
  uniform vec2 uScale;
  uniform float uZoom;
  uniform float uTime;
  uniform float uTwist;
  uniform float uWave;
  uniform float uSharpness;
  uniform vec2 uOrbit;
  uniform float uDither;
  out vec4 outColor;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 c = (gl_FragCoord.xy * uScale - 0.5 * uView) / uZoom;
    vec3 rd = normalize(vec3(c, uView.y));
    vec3 ro = vec3(0.0, 0.0, -4.0);
    float cy = cos(uOrbit.x);
    float sy = sin(uOrbit.x);
    float cx = cos(uOrbit.y);
    float sx = sin(uOrbit.y);
    mat3 orbit = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
    ro = orbit * ro;
    rd = orbit * rd;
    float z = 0.0;
    float density = 0.0;
    float band = 0.0;
    for (int i = 0; i < 60; i++) {
      vec3 p = ro + rd * z;
      vec3 s = p;
      float d = p.y - uTime;
      p.x += uWave * (1.0 + p.y) * sin(d + p.x * 0.1) * cos(0.34 * d + p.x * 0.05);
      vec2 q = p.xz *= mat2(cos(p.y * uTwist + vec4(0.0, 11.0, 33.0, 0.0) - uTime));
      float shell = abs(sqrt(length(q * q)) - 0.25 * (5.0 + s.y)) / 3.0;
      float stepLength = shell + 0.0008;
      z += stepLength;
      float phase = s.y + p.z * 0.5 + s.z - length(s - p);
      float weight = (1.0 + sin(phase + 8.0)) * exp(-shell * uSharpness) * stepLength;
      density += weight;
      band += weight * (0.5 + 0.5 * sin(phase * 0.5 + 1.0));
    }
    vec2 encoded = sqrt(vec2(density, band) / (1.0 + vec2(density, band)));
    encoded += (vec2(hash(gl_FragCoord.xy), hash(gl_FragCoord.yx + 17.0)) - 0.5) * uDither;
    outColor = vec4(encoded, 0.0, 1.0);
  }`;
  var PLASMA_COMPOSITE = `#version 300 es
  precision highp float;
  uniform sampler2D uVolume;
  uniform vec2 uResolution;
  uniform vec3 uColor;
  uniform vec3 uHighlight;
  uniform vec3 uInk;
  uniform float uGain;
  uniform float uShine;
  uniform float uPresence;
  uniform float uGrain;
  uniform float uFade;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uLightMode;
  uniform vec3 uHeat;
  out vec4 outColor;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float smootherstep(float edge, float x) {
    float t = clamp(x / max(edge, 0.0001), 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 encoded = clamp(texture(uVolume, uv).rg, 0.0, 0.9995);
    encoded *= encoded;
    vec2 volume = encoded / (1.0 - encoded);
    vec2 offset = (gl_FragCoord.xy - uHeat.xy) / uResolution.y;
    float heat = uHeat.z * exp(-dot(offset, offset) / 0.05);
    float density = volume.r * uGain * uPresence * (1.0 + heat * 0.35);
    float band = clamp(volume.g / max(volume.r, 0.00001), 0.0, 1.0);
    vec3 tint = mix(uColor, uHighlight, band * 0.35);
    vec3 hdr = tint * density + uHighlight * density * density * uShine;
    float peak = max(hdr.r, max(hdr.g, hdr.b));
    float level = 1.0 - exp(-peak);
    float hot = smoothstep(1.0, 3.0, peak);
    float edge = uFade * 0.5;
    float mask = smootherstep(edge, uv.x) * smootherstep(edge, 1.0 - uv.x) * smootherstep(edge, uv.y) * smootherstep(edge, 1.0 - uv.y);
    mask *= uOpacity;
    float grain = (hash(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5) * uGrain;
    if (uLightMode > 0.5) {
      vec3 color = mix(uInk, vec3(1.0), hot * 0.75);
      float alpha = clamp(pow(level, 0.8) * 0.9 * (1.0 + grain), 0.0, 1.0) * mask;
      outColor = vec4(color * alpha, alpha);
    } else {
      vec3 hue = hdr / max(peak, 0.0001);
      vec3 color = mix(hue * level, vec3(level), hot * 0.6);
      color = pow(color, vec3(1.0 / 2.2));
      color = clamp(color + grain * level, 0.0, 1.0) * mask;
      outColor = vec4(color, max(color.r, max(color.g, color.b)));
    }
  }`;
  var PLASMA_INTRO_SECONDS = 1.6;
  var PLASMA_MAX_VOLUME_PIXELS = 1600000;
  function shfPlasma(host, opts) {
    if (!host || host.querySelector('.plasma-canvas')) return;
    var o = {
      color: '#6E3EB8', speed: 0.7, direction: 'forward', scale: 1.15, twist: 1.1,
      wave: 1.4, softness: 0.85, shine: 2.0, brightness: 1.0, grain: 0.05,
      quality: 0.6, mouseInteractive: true, intro: true, fade: 0.5, opacity: 0.65,
      lightMode: true, dpr: 0
    };
    for (var key in (opts || {})) o[key] = opts[key];
    o.scale = Math.max(0.1, o.scale);
    o.wave = Math.max(0, o.wave);
    o.softness = Math.min(1, Math.max(0, o.softness));
    o.shine = Math.max(0, o.shine);
    o.brightness = Math.max(0, o.brightness);
    o.grain = Math.max(0, o.grain);
    o.quality = Math.min(1, Math.max(0.25, o.quality));
    o.fade = Math.min(1, Math.max(0, o.fade));
    o.opacity = Math.min(1, Math.max(0, o.opacity));
    var canvas = document.createElement('canvas');
    canvas.className = 'plasma-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    var gl = canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false,
      depth: false, stencil: false, powerPreference: 'high-performance'
    });
    if (!gl) { canvas.remove(); return null; } // no WebGL2: the drawn CSS sky stays as the fallback
    var floatTargets = !!gl.getExtension('EXT_color_buffer_float');
    function compile(type, source) {
      var shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    }
    function link(fragmentSource) {
      var vertex = compile(gl.VERTEX_SHADER, PLASMA_VERT);
      var fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
      var program = gl.createProgram();
      if (!vertex || !fragment || !program) return null;
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.bindAttribLocation(program, 0, 'aPosition');
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
      var uniforms = {}, count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS), i, info;
      for (i = 0; i < count; i++) { info = gl.getActiveUniform(program, i); if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name); }
      return { program: program, uniforms: uniforms };
    }
    var volumeP = link(PLASMA_VOLUME), compositeP = link(PLASMA_COMPOSITE);
    if (!volumeP || !compositeP) { canvas.remove(); return null; }
    var buffer = gl.createBuffer();
    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var texture = gl.createTexture();
    var framebuffer = gl.createFramebuffer();
    var target = { width: 0, height: 0 };
    function sizeTarget(width, height) {
      if (target.width === width && target.height === height) return;
      target.width = width; target.height = height;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (floatTargets) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    }
    var probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var colorCache = {};
    function toLinear(value) {
      if (colorCache[value]) return colorCache[value];
      var rgb = [1, 1, 1];
      if (probe) {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#ffffff';
        probe.fillStyle = value;
        probe.fillRect(0, 0, 1, 1);
        var d = probe.getImageData(0, 0, 1, 1).data;
        rgb = [Math.pow(d[0] / 255, 2.2), Math.pow(d[1] / 255, 2.2), Math.pow(d[2] / 255, 2.2)];
      }
      colorCache[value] = rgb;
      return rgb;
    }
    var view = { width: 1, height: 1, volumeWidth: 1, volumeHeight: 1 };
    var pointer = { x: 0, y: 0, inside: false };
    var state = {
      clock: 0, intro: (o.intro && !reduce) ? 0 : 1,
      yaw: 0, pitch: 0, yawVelocity: 0, pitchVelocity: 0, heat: 0, heatX: 0, heatY: 0
    };
    var raf = 0, last = 0, visible = true;
    function timeOf() {
      var t = state.clock * 0.4;
      if (o.direction === 'reverse') return -t;
      if (o.direction !== 'pingpong') return t;
      var span = 10, segment = (state.clock % span) / span;
      var eased = segment * segment * (3 - 2 * segment);
      return (Math.floor(state.clock / span) % 2 === 0 ? eased : 1 - eased) * span * 0.4;
    }
    function render() {
      var presence = state.intro * state.intro * (3 - 2 * state.intro);
      gl.bindVertexArray(vao);
      sizeTarget(view.volumeWidth, view.volumeHeight);
      var u = volumeP.uniforms;
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, target.width, target.height);
      gl.useProgram(volumeP.program);
      gl.uniform2f(u.uView, view.width, view.height);
      gl.uniform2f(u.uScale, view.width / target.width, view.height / target.height);
      gl.uniform1f(u.uZoom, o.scale);
      gl.uniform1f(u.uTime, timeOf() + (1 - presence) * 1.4);
      gl.uniform1f(u.uTwist, o.twist);
      gl.uniform1f(u.uWave, 0.4 * o.wave);
      gl.uniform1f(u.uSharpness, 100 - o.softness * 90);
      gl.uniform2f(u.uOrbit, state.yaw, state.pitch);
      gl.uniform1f(u.uDither, floatTargets ? 0 : 1 / 255);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      var c = compositeP.uniforms;
      var base = toLinear(o.color);
      var highlight = [base[0] + (1 - base[0]) * 0.85, base[1] + (1 - base[1]) * 0.85, base[2] + (1 - base[2]) * 0.85];
      var tone = 0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2];
      var depth = Math.min(1, 0.16 / Math.max(tone, 0.001));
      var ink = [Math.pow(Math.min(1, base[0] * depth), 1 / 2.2), Math.pow(Math.min(1, base[1] * depth), 1 / 2.2), Math.pow(Math.min(1, base[2] * depth), 1 / 2.2)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(compositeP.program);
      gl.uniform2f(c.uResolution, canvas.width, canvas.height);
      gl.uniform3fv(c.uColor, base);
      gl.uniform3fv(c.uHighlight, highlight);
      gl.uniform3fv(c.uInk, ink);
      gl.uniform1f(c.uGain, 4.8 * o.brightness);
      gl.uniform1f(c.uShine, 0.025 * o.shine);
      gl.uniform1f(c.uPresence, presence);
      gl.uniform1f(c.uGrain, o.grain);
      gl.uniform1f(c.uFade, o.fade);
      gl.uniform1f(c.uOpacity, o.opacity);
      gl.uniform1f(c.uTime, state.clock % 1000);
      gl.uniform1f(c.uLightMode, o.lightMode ? 1 : 0);
      gl.uniform3f(c.uHeat, (state.heatX * canvas.width) / view.width, ((view.height - state.heatY) * canvas.height) / view.height, state.heat);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(c.uVolume, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    var lastDraw = 0;
    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      var moving = !reduce;
      if (moving) state.clock += dt * o.speed;
      if (!o.intro || reduce) state.intro = 1;
      else if (state.intro < 1) state.intro = Math.min(1, state.intro + dt / PLASMA_INTRO_SECONDS);
      var engaged = o.mouseInteractive && pointer.inside && !reduce;
      // idle drift runs at 30fps: the shader is fill-rate bound and the slow orbit does not need 60
      if (moving && !engaged && state.intro >= 1 && now - lastDraw < 33) { raf = requestAnimationFrame(frame); return; }
      lastDraw = now;
      var goalYaw = engaged ? (pointer.x / view.width - 0.5) * 0.9 : 0;
      var goalPitch = engaged ? (pointer.y / view.height - 0.5) * 0.18 : 0;
      state.yawVelocity += (40 * (goalYaw - state.yaw) - 11 * state.yawVelocity) * dt;
      state.pitchVelocity += (40 * (goalPitch - state.pitch) - 11 * state.pitchVelocity) * dt;
      state.yaw += state.yawVelocity * dt;
      state.pitch += state.pitchVelocity * dt;
      state.heat += ((engaged ? 1 : 0) - state.heat) * (1 - Math.exp(-dt * (engaged ? 4 : 2)));
      state.heatX += (pointer.x - state.heatX) * (1 - Math.exp(-dt * 8));
      state.heatY += (pointer.y - state.heatY) * (1 - Math.exp(-dt * 8));
      render();
      var settling = state.intro < 1 ||
        Math.abs(goalYaw - state.yaw) > 0.0005 ||
        Math.abs(state.yawVelocity) > 0.0005 ||
        Math.abs(goalPitch - state.pitch) > 0.0005 ||
        Math.abs(state.pitchVelocity) > 0.0005 ||
        Math.abs((engaged ? 1 : 0) - state.heat) > 0.002;
      if (moving || settling) raf = requestAnimationFrame(frame);
      else last = 0;
    }
    function wake() {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function resize() {
      var width = Math.max(1, host.clientWidth);
      var height = Math.max(1, host.clientHeight);
      var ratio = Math.min(o.dpr || window.devicePixelRatio || 1, 1.5);   // 1.5 cap: DPR 3 phones were drawing 4.5x the pixels
      view.width = width; view.height = height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      var scale = o.quality;
      if (width * height * scale * scale > PLASMA_MAX_VOLUME_PIXELS) scale = Math.sqrt(PLASMA_MAX_VOLUME_PIXELS / (width * height));
      view.volumeWidth = Math.max(1, Math.round(width * scale));
      view.volumeHeight = Math.max(1, Math.round(height * scale));
      render();
      wake();
    }
    function onPointerMove(event) {
      if (!host.isConnected) return;   // card detached / page switched: do not measure a dead node on every move
      var rect = host.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
      wake();
    }
    function onPointerLeave() { pointer.inside = false; wake(); }
    function onVisibility() { last = 0; wake(); }
    var resizeObserver = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (resizeObserver) resizeObserver.observe(host);
    else window.addEventListener('resize', resize);
    var intersectionObserver = window.IntersectionObserver ? new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    if (visible) { last = 0; wake(); }
    }) : null;
    if (intersectionObserver) intersectionObserver.observe(host);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    resize();
    return {
    canvas: canvas,
    destroy: function () {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; visible = false;
    if (resizeObserver) resizeObserver.disconnect();
    else window.removeEventListener('resize', resize);
    if (intersectionObserver) intersectionObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    var lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext(); // release the GL context now: a theme toggle should not stack contexts
    canvas.remove();
    }
    };
    }
  // ---------- horoscope card: a night plate that sits between the news cards ----------
  // No forecast prose is written here. The CTA opens a real horoscope-panchang post, and each sign
  // states only its element and traditional ruling planet - fixed reference facts, not predictions.
  // Sign line art is the Tabler zodiac set (MIT).
  var horoCard = null, horoDateEl = null, horoPool = [];
  var ZI = {
    aries: 'M12 5a5 5 0 1 0-4 8m8 0a5 5 0 1 0-4-8m0 16V5',
    taurus: 'M6 3a6 6 0 0 0 12 0|M6 15a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
    gemini: 'M3 3a21 21 0 0 0 18 0M3 21a21 21 0 0 1 18 0M7 4.5v15m10-15v15',
    cancer: 'M3 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0m12 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0|M3 12a10 6.5 0 0 1 14-6.5m4 6.5a10 6.5 0 0 1-14 6.5',
    leo: 'M13 17a4 4 0 1 0 8 0M3 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0m4-9a4 4 0 1 0 8 0a4 4 0 1 0-8 0|M7 7c0 3 2 5 2 9m6-9c0 4-2 6-2 10',
    virgo: 'M3 4a2 2 0 0 1 2 2v9m0-9a2 2 0 0 1 4 0v9m0-9a2 2 0 0 1 4 0v10a7 5 0 0 0 7 5|M12 21a7 5 0 0 0 7-5v-2a3 3 0 0 0-6 0',
    libra: 'M5 20h14M5 17h5v-.3a7 7 0 1 1 4 0v.3h5',
    scorpio: 'M3 4a2 2 0 0 1 2 2v9m0-9a2 2 0 0 1 4 0v9m0-9a2 2 0 0 1 4 0v10a3 3 0 0 0 3 3h5l-3-3m0 6l3-3',
    sagittarius: 'M4 20L20 4m-7 0h7v7M6.5 12.5l5 5',
    capricorn: 'M4 4a3 3 0 0 1 3 3v9m0-9a3 3 0 0 1 6 0v11a3 3 0 0 1-3 3m3-4a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    aquarius: 'm3 10l3-3l3 3l3-3l3 3l3-3l3 3M3 17l3-3l3 3l3-3l3 3l3-3l3 3',
    pisces: 'M5 3a21 21 0 0 1 0 18M19 3a21 21 0 0 0 0 18M5 12h14'
  };
  var SIGNS = [
    ['aries', 'Aries', 'Fire', 'Mars'],
    ['taurus', 'Taurus', 'Earth', 'Venus'],
    ['gemini', 'Gemini', 'Air', 'Mercury'],
    ['cancer', 'Cancer', 'Water', 'Moon'],
    ['leo', 'Leo', 'Fire', 'Sun'],
    ['virgo', 'Virgo', 'Earth', 'Mercury'],
    ['libra', 'Libra', 'Air', 'Venus'],
    ['scorpio', 'Scorpio', 'Water', 'Mars'],
    ['sagittarius', 'Sagittarius', 'Fire', 'Jupiter'],
    ['capricorn', 'Capricorn', 'Earth', 'Saturn'],
    ['aquarius', 'Aquarius', 'Air', 'Saturn'],
    ['pisces', 'Pisces', 'Water', 'Jupiter']
  ];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function horoStories() {
    return items.filter(function (s) { return s.cats.indexOf('horoscope-panchang') !== -1; });
  }
  function longDate(k) {
    var p = k.split('-');
    return (+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0];
  }
  function zicon(key) {
    var paths = ZI[key].split('|').map(function (d) { return '<path d="' + d + '"/>'; }).join('');
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  }
  function closeSigns(except) {
    if (!horoCard) return;
    Array.prototype.forEach.call(horoCard.querySelectorAll('.shf-horo-sign'), function (li) {
      if (li === except) return;
      li.classList.remove('on');
      var b = li.querySelector('.shf-horo-disc');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  function buildHoro() {
    horoPool = horoStories();   // may be empty: the card still shows (date, signs, astro desk link)
    var c = el('article', 'shf-card shf-horo');
    c.setAttribute('aria-labelledby', 'shfHoroH');

    var sky = el('div', 'shf-horo-sky');   // drawn sky sits behind, so the glass has something to refract
    sky.setAttribute('aria-hidden', 'true');
    c.appendChild(sky);
    // React Bits Plasma (MIT), vanilla port. Light theme only: on the dark plate the same flow reads as a beige wash.
    var nebula = null, nebObs = null;
    var syncNebula = function () {
    if (document.documentElement.getAttribute('data-theme') === 'dark') {
    if (nebula) { nebula.destroy(); nebula = null; }
    if (nebObs) { nebObs.disconnect(); nebObs = null; }
    return;
    }
    if (nebula) return;
    nebula = shfPlasma(c);
    if (!nebula) return;
    // the hw widget paints an opaque plate over a card-level nebula: move the canvas inside it once it mounts,
    // so the flow sits between the plate's background and its icons (z-index -1 inside their stacking context)
    var nebIntoHw = function () {
    var hw = c.querySelector('.hw');
    if (hw && nebula && !hw.contains(nebula.canvas)) hw.appendChild(nebula.canvas);
    return !!hw;
    };
    if (!nebIntoHw()) {
    nebObs = new MutationObserver(function (muts, mo) { if (nebIntoHw()) { mo.disconnect(); nebObs = null; } });
    nebObs.observe(c, { childList: true });
    }
    };
    syncNebula();
    new MutationObserver(syncNebula).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    var top = el('div', 'shf-horo-top');
    var kick = el('p', 'shf-horo-kick'); kick.textContent = 'Horoscope';
    var h = el('h2', 'shf-horo-h'); h.id = 'shfHoroH'; h.textContent = 'Today\u2019s rashifal';
    horoDateEl = el('p', 'shf-horo-date');
    top.appendChild(kick); top.appendChild(h); top.appendChild(horoDateEl);
    c.appendChild(top);

    var grid = el('ul', 'shf-horo-signs');
    grid.setAttribute('aria-label', 'The twelve signs');
    SIGNS.forEach(function (s) {
      var li = el('li', 'shf-horo-sign');
      var btn = el('button', 'shf-horo-disc');
      btn.type = 'button';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', s[1] + ': ' + s[2] + ', ruled by ' + s[3]);
      btn.innerHTML = zicon(s[0]);
      var pop = el('div', 'shf-horo-pop');
      var nm = el('strong', 'shf-horo-pnm'); nm.textContent = s[1];
      var meta = el('span', 'shf-horo-pmeta'); meta.textContent = s[2] + ' \u00B7 ruled by ' + s[3];
      pop.appendChild(nm); pop.appendChild(meta);
      btn.addEventListener('click', function () {   // phones have no hover: tap toggles the same popover
        var on = !li.classList.contains('on');
        closeSigns(li);
        li.classList.toggle('on', on);
        btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
      li.appendChild(btn); li.appendChild(pop);
      grid.appendChild(li);
    });
    c.appendChild(grid);

    var cta = el('a', 'shf-horo-cta');
    cta.appendChild(document.createTextNode('Read today\u2019s rashifal'));
    cta.appendChild(el('span', '', '\u2192'));
    c.appendChild(cta);

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSigns(null); });
    horoCard = c;
    paintHoro();
  }
  function paintHoro() {
    if (!horoCard) return;
    horoDateEl.textContent = longDate(todayKey) + ' \u00B7 IST';
    horoCard.querySelector('.shf-horo-cta').href = horoPool.length ? horoPool[0].url : '/category/horoscope-panchang/';
  }

  // ---------- Top Stories landing: ONE card per visible category (its newest story) + horoscope + reel.
  // The first desk card takes the lead column beside the reel; the rest fall into the pinboard with the
  // horoscope at the top of column three. Sports has its own band; entertainment/celebrity live in the reel. ----------
  var LANDING_SKIP = { 'top-stories': 1, 'horoscope-panchang': 1 };
  function deskList(slug) {   // a desk's stories newest-first, never repeating a reel story as a card
    var reel = reelAllIds();
    return items.filter(function (st) { return st.cats.indexOf(slug) > -1 && !reel[st.id]; });
  }
function landingMoreCheck() {
 var more = document.getElementById('shfLandingMore');
 if (!more) return;
 var on = !!(nextSlice && curPage < totalPages);
 more.hidden = !on;
 if (!on) return;
 var left = 0;
 nextSlice.forEach(function (d) { if (d.list.length > curPage) left += d.list.length - curPage; });
 var lbl = more.querySelector('.shf-more-lbl');
 if (lbl) lbl.textContent = 'View more stories \u2014 ' + left + ' more';
}
function paintLandingAppend() {
 var more = document.getElementById('shfLandingMore');
 var firstNew = null;
 nextSlice.forEach(function (d) { // one more story per desk, keyed by slug, for every page up to curPage
 var have = d.list.length;
 var upto = Math.min(curPage, have);
 for (var i = curPage - 1; i < upto; i++) {
 var cardEl = deskCard(d.list[i], d.slug);
 cardEl.setAttribute('data-desk-key', d.slug);
 if (!firstNew) firstNew = cardEl;
 if (more) grid.insertBefore(cardEl, more); else grid.appendChild(cardEl);
 }
 });
 var hadMoreFocus = document.activeElement === more;
 landingMoreCheck();
 if (hadMoreFocus && more && more.hidden && firstNew) { // last slice hides the button: hand focus to the new cards
 var link = firstNew.querySelector('a'); if (link) link.focus();
 }
 grid.setAttribute('aria-busy', 'false');
 renderPages();
 queueRailBuild();
}
function renderLanding() {
 if (celebBand || gridMore) celebTeardown(); // arriving from an entertainment/culture chip view
 grid.innerHTML = ''; // continuous card grid: no masonry columns, no leftover pager nodes
 grid.className = 'shf-masonry';
 colEls = [];
 lastCols = colCount();
 var lead = leadCol();
 if (lead) lead.innerHTML = '';
 var reelIds = reelAllIds();
 var seen = {}, desks = [], leadInfo = null;
 chips.forEach(function (c) {
 if (LANDING_SKIP[c.slug] || /sport/.test(c.slug) || REEL_INDIA[c.slug] || REEL_INTL[c.slug]) return;
 var list = deskList(c.slug).filter(function (st) { return !reelIds[st.id] && !seen[st.id]; });
 if (!list.length) return;
 if (lead && !leadInfo) { leadInfo = { slug: c.slug, st: list.shift() }; seen[leadInfo.st.id] = 1; } // hero desk card beside the reel (split layout only)
 if (list.length) { list.forEach(function (st) { seen[st.id] = 1; }); desks.push({ slug: c.slug, list: list }); }
 });
 nextSlice = desks;
 totalPages = Math.max(1, desks.reduce(function (m, d) { return Math.max(m, d.list.length); }, 0));
 if (curPage < 1 || curPage > totalPages) curPage = totalPages;
 if (leadInfo) { var lc = deskCard(leadInfo.st, leadInfo.slug); lc.setAttribute('data-desk-key', leadInfo.slug); lead.appendChild(lc); }
 // page 1 of every desk; horoscope sits at the top of column three
 for (var p = 0; p < curPage; p++) {
 desks.forEach(function (d, di) {
 if (p >= d.list.length) return;
 var cardEl = deskCard(d.list[p], d.slug);
 cardEl.setAttribute('data-desk-key', d.slug);
 grid.appendChild(cardEl);
 if (p === 0 && di === 1 && horoCard) grid.appendChild(horoCard);
 });
 }
 if (horoCard && !horoCard.parentNode) grid.appendChild(horoCard);
 if (!desks.length && !leadInfo) {
 var e = el('div', 'shf-empty');
 var b = el('b'); b.textContent = 'Top Stories \u2014 no stories filed here yet.';
 var s = el('span'); s.textContent = 'Pick another category above; new stories publish through the day.';
 e.appendChild(b); e.appendChild(s); grid.appendChild(e);
 }
 if (totalPages > 1) {
 var more = el('button', 'shf-more'); more.type = 'button'; more.id = 'shfLandingMore';
 var lbl = el('span', 'shf-more-lbl'); more.appendChild(lbl);
 more.addEventListener('click', function () { if (curPage < totalPages) goPage(curPage + 1, true); });
 grid.appendChild(more);
 }
 landingMoreCheck();
 if (reelBox) { reelMetrics(); reelFrame(reelRendered); } // stage width depends on the split above
 ensureNote();
 grid.setAttribute('aria-busy', 'false');
 renderPages(); // hides the numbered pager on the landing
 queueRailBuild();
}
function deskCard(st, slug) {
 var art = el('article', 'shf-card shf-deskcard');
 var name = catByName[slug] || slug;
 var s2 = Object.assign({}, st); s2.catName = name; // pill says the desk, not "Top Stories"
 storyBody(art, s2, 'shf-r-short'); // fixed media ratio keeps every slice steady
 art.setAttribute('data-shf-id', st.id);
 art.setAttribute('data-desk', slug);
 return art;
}
function syncChips() {
    chips.forEach(function (c) {
      var on = c.slug === curCat;
      c.el.classList.toggle('is-active', on);
      if (on) c.el.setAttribute('aria-current', 'true'); else c.el.removeAttribute('aria-current');
    });
    document.dispatchEvent(new CustomEvent('sh-catnav'));   // let the catbar pill retarget (no fake full resize)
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
    curCat = chips[0].slug; curPage = 1; viewStart = 1; nextSlice = null; syncChips(); render();   // back to a plain /news/ URL: reset the feed too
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
  // India/International switch (section-nav) rebuilds the bar: adopt the new chip list, and if the
  // category we were showing belongs to the other region, open that region's Top Stories instead.
  var routing = false;
  document.addEventListener('sh-region', function () {
    collectChips();
    if (location.pathname === '/news/') reelRebuild();   // the reel follows the region's own entertainment desk
    if (routing) return;   // hashRoute() paints the linked category itself
    if (!chips.some(function (c) { return c.slug === curCat; })) { curCat = chips[0].slug; curPage = 1; navMode = 'push'; }
    syncChips();
    render();
  });
  document.addEventListener('click', function (e) {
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
    if (!m) return false;
    var inBar = chips.some(function (c) { return c.slug === m[1]; });
    if (!inBar && window.shRegionNav) {   // a shared link into the other region: that region's bar comes first
      var reg = window.shRegionNav.owner(m[1]);
      if (reg && reg !== window.shRegionNav.current()) {
        routing = true;
        window.shRegionNav.pick(reg);
        routing = false;
        collectChips();
      }
    }
    if (!catByName[m[1]]) return false;             // unknown slug: stay put
    curCat = m[1]; curPage = parseInt(m[2], 10) || 1; viewStart = curPage; // a deep link shows only its own page
    return true;
  }

  // ---------- boot ----------
  todayKey = keyOf(wallIST());
  function boot() { hashRoute(); syncChips(); if (location.pathname === '/news/' && !reelBox) buildReel(); buildSports(); if (location.pathname === '/news/') buildHoro(); render(); }   // a cross-region hashRoute already built the reel
  load().then(boot).catch(function () {
    sample = true;
    items = buildDemo();
    items.sort(function (a, b) { return a.wall - b.wall; });
    items.reverse();
    todayKey = keyOf(wallIST());
    boot();
  });
})();
