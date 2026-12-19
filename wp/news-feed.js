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
  function meansEl(story) {
    if (!story.means || !story.means.length) return null;
    if (story.cats.some(function (s) { return MEANS_SKIP[s]; })) return null;
    var w = el('div', 'shf-means');
    var label = 'What it means for you';
    for (var i = 0; i < story.cats.length; i++) if (MEANS_LABEL[story.cats[i]]) { label = MEANS_LABEL[story.cats[i]]; break; }
    w.appendChild(el('span', 'shf-means-label', label));
    var ul = el('ul', 'shf-means-list');
    story.means.slice(0, 3).forEach(function (pt) {
      var li = el('li');
      var sp = el('span', null, pt);
      sp.title = pt;   // full text on hover when the clamp cuts a long point
      li.appendChild(sp);
      ul.appendChild(li);
    });
    w.appendChild(ul);
    return w;
  }
  // ---------- uniform card (equal size: media + meta + clamped title + clamped summary + footer) ----------
  function storyBody(box, story) {
    // ratio from the story id, so neighbouring cards never repeat and the columns stagger like a pinboard
    box.appendChild(mediaEl(story, ['shf-r-tall', 'shf-r-mid', 'shf-r-short'][Math.abs(story.id || 0) % 3]));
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
  }
  // Top Stories: the reel owns the right two columns for the first two rows, so the first two cards
  // take the left column beside it instead of the pinboard.
  function leadCol() {
    if (!reelTop) return null;
    var lead = reelTop.querySelector('.shf-lead');
    var split = colCount() === 3;
    reelTop.classList.toggle('is-split', split);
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
  function placeAll(cards) {
    var lead = leadCol();
    if (lead) lead.innerHTML = '';   // re-renders (region switch, back) must not stack stale lead cards
    var list = cards.slice();
    if (horoCard) list.splice(Math.min(3, list.length), 0, horoCard);   // the night plate sits among the news cards
    var i = 0;
    if (lead) for (; i < 1 && i < list.length; i++) lead.appendChild(list[i]);   // one card, stretched to the deck's height
    for (; i < list.length; i++) place(list[i]);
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
        var m = kids[k].querySelector('.shf-media');
        if (!m) continue;
        var grow = Math.min(deficit, 150);
        m.style.height = Math.round(m.getBoundingClientRect().height + grow) + 'px';
        deficit -= grow;
      }
    });
  }
  function place(cardEl) {
    var best = colEls[0], bh = best.getBoundingClientRect().height;
    for (var i = 1; i < colEls.length; i++) {
      var h = colEls[i].getBoundingClientRect().height;
      if (h < bh - 1) { best = colEls[i]; bh = h; }
    }
    best.appendChild(cardEl);
  }
  // column count changes with the viewport: re-place once the width settles
  var lastCols = 0, resizeT = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      if (!colEls.length) { lastCols = 0; return; }
      var n = colCount();
      if (n === lastCols) return;
      var cards = Array.prototype.slice.call(sec.querySelectorAll('.shf-card:not(.shf-reel-card):not(.shf-horo)'));   // lead column first, then the pinboard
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
  var reelCtl = null, reelPrev = null, reelDots = null, reelNext = null, reelDotEls = [], reelCur = -1, reelIdleUntil = 0;
  var reelStep = 130, reelCycle = 0, reelRaf = null, reelLast = 0, reelVisible = false;
  var reelTarget = 0, reelRendered = 0, reelMomentum = 0, reelSpringVel = 0;
  var reelPointer = null, reelMoved = false, reelPaused = false, reelLastX = 0, reelLastT = 0;
  var reelReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function reelList() {   // celeb and film desks only, newest first, one entry per story
    var intl = !!(window.shRegionNav && window.shRegionNav.current() === 'International');
    var desk = intl ? 'culture-entertainment' : 'entertainment';   // India reel: India entertainment; International: culture-entertainment
    var seen = {}, out = [];
    items.forEach(function (st) {
      if (st.cats.indexOf(desk) < 0) return;
      if (seen[st.id]) return;
      seen[st.id] = 1;
      out.push(st);
    });
    return out;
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
    if (!reelCards.length) return;
    var signed = signedWrap(rendered, reelCycle);
    var active = -signed / reelStep;
    var nearest = Math.round(active);
    var front = null, frontAbs = 9, frontIdx = 0;
    reelCards.forEach(function (cardEl, slot) {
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
      cardEl.style.opacity = String(Math.max(0, Math.min(1, 1 - smoothstep(1.35, 2.85, abs))));
      cardEl.style.transform = 'translate3d(calc(-50% + ' + (raw * reelStep) + 'px), -50%, ' + (110 - depth * 160) + 'px)'
        + ' rotateY(' + (-dir * depth * REEL.sideRotation) + 'deg)'
        + ' rotateZ(' + (dir * depth * REEL.sideTilt) + 'deg)'
        + ' scale(' + (1 - depth * 0.24) + ')';
      cardEl.style.filter = blurPx > 0 ? 'blur(' + blurPx + 'px)' : 'none';
      cardEl.style.boxShadow = '0 ' + (20 - sh * 8) + 'px ' + (40 - sh * 12) + 'px rgba(10, 31, 51, ' + Math.max(0.10, 0.30 - sh * 0.09) + ')';   // ink-tinted, not neutral black
      if (cardEl.reelIdx !== itemIdx || (st.img && reelArts[slot]._imgSrc !== st.img)) {   // slot change, or the story's photo just arrived
        cardEl.reelIdx = itemIdx;
        cardEl.href = st.url;
        cardEl.setAttribute('aria-label', 'Open story: ' + st.title);
        if (st.img) {   // real featured image covers the card; the SVG art stays the fallback
          if (reelArts[slot]._imgSrc !== st.img) {
            reelArts[slot]._imgSrc = st.img;
            reelArts[slot].innerHTML = '';
            var im = document.createElement('img');
            im.alt = ''; im.decoding = 'async'; im.loading = 'lazy';
            im.src = st.img;
            im.onerror = function () {   // broken photo: the slot falls back to its SVG art on the next frame
              reelArts[slot]._imgSrc = '';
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
        var win = window.innerWidth < 400 ? 3 : 4;   // seven dots at 320px keeps both arrows on screen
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
      if (reelVisible && reelPointer === null && !reelPaused && t >= reelIdleUntil) reelTarget += REEL.dir * REEL.speed * dt;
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
  }
  function buildReel() {
    var list = reelList();
    if (list.length < 3) return;   // the wrap needs a couple of stories either side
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
    reelBox.appendChild(reelCtl);
    reelPrev.addEventListener('click', function () { reelGoTo((reelCurIdx() - 1 + reelItems.length) % reelItems.length); });
    reelNext.addEventListener('click', function () { reelGoTo((reelCurIdx() + 1) % reelItems.length); });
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
      if (e.button > 0) return;
      reelPointer = e.pointerId;
      reelMoved = false;
      reelLastX = e.clientX;
      reelLastT = e.timeStamp;
      reelTarget = reelRendered;
      reelMomentum = reelSpringVel = 0;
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
      if (reelBox.hasPointerCapture(e.pointerId)) reelBox.releasePointerCapture(e.pointerId);
      if (reelReduced) reelSettle(); else reelRun();
    }
    reelBox.addEventListener('pointerup', reelRelease);
    reelBox.addEventListener('pointercancel', reelRelease);
    reelBox.addEventListener('focusin', function () { reelPaused = true; });     // the card under the ring must not slide away
    reelBox.addEventListener('focusout', function () { reelPaused = false; reelRun(); });
    reelBox.addEventListener('click', function (e) {   // a drag is not a click on the card underneath
      if (reelMoved) { reelMoved = false; e.preventDefault(); e.stopPropagation(); }
    }, true);
    reelBox.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      reelTarget += (e.key === 'ArrowRight' ? -1 : 1) * reelStep;
      if (reelReduced) reelSettle(); else reelRun();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (rs) {
        reelVisible = rs[0].isIntersecting;
        if (reelVisible) reelRun();
      }, { threshold: 0.2 }).observe(reelBox);
    } else {
      reelVisible = true;
    }
    if (reelReduced) reelSettle(); else reelRun();
  }
  function reelRebuild() {   // region switch: tear the reel down completely so no state or dot survives from the other region
    if (reelRaf !== null) { cancelAnimationFrame(reelRaf); reelRaf = null; }
    if (reelTop && reelTop.parentNode) reelTop.parentNode.removeChild(reelTop);
    reelBox = reelTop = reelStage = reelCap = reelCtl = reelPrev = reelDots = reelNext = null;
    reelCards = []; reelArts = []; reelItems = []; reelDotEls = [];
    reelCur = -1; reelTarget = reelRendered = reelMomentum = reelSpringVel = 0;
    reelCycle = 0; reelIdleUntil = 0; reelVisible = false; reelPointer = null;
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
  var curPage = 1, totalPages = 1, viewStart = 1;   // viewStart = first page currently shown (deep links show one page only)

  function filtered(slug) {
    return items.filter(function (st) { return st.cats.indexOf(slug) > -1; });
  }
  function paint(append) {
    var f = filtered(curCat);
    var upto = Math.min(curPage * PAGE, f.length);
    if (append) {
      for (var i = Math.min((curPage - 1) * PAGE, f.length); i < upto; i++) place(card(f[i]));
    } else {
      masonryReset();
      if (!upto) {
        var e = el('div', 'shf-empty');
        var b = el('b'); b.textContent = (catByName[curCat] || curCat) + ' \u2014 no stories filed here yet.';
        var s = el('span'); s.textContent = 'Pick another category above; new stories publish through the day.';
        e.appendChild(b); e.appendChild(s); grid.appendChild(e);
      }
      for (var j = (viewStart - 1) * PAGE; j < upto; j++) place(card(f[j]));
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
    if (!sportBox && sportsStories().length) buildSports();   // the feed can land after boot(): build it then
    if (!horoCard && horoStories().length) buildHoro();
    if (reelTop) reelTop.hidden = curCat !== 'top-stories';   // celeb & film reel belongs to the landing view
    if (sportBox) sportBox.hidden = curCat !== 'top-stories';   // sports band belongs to the landing view too
    if (horoCard && horoCard.parentNode && curCat !== 'top-stories') horoCard.parentNode.removeChild(horoCard);
    if (curCat === 'top-stories') { curPage = viewStart = totalPages = 1; renderRail(); paintSports(); syncHash(); return; }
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
    sportMeta = null, sportCta = null, sportMore = null, sportList = null, sportAll = null, sportImgAlt = null, sportBand = null;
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
  function sportsStories() {
    // the current region's own sports desk: whichever chip of the visible bar is about sport
    var slugs = chips.filter(function (c) { return /sport/.test(c.slug); }).map(function (c) { return c.slug; });
    if (!slugs.length) return [];
    return items.filter(function (s) {
      return slugs.some(function (x) { return s.cats.indexOf(x) !== -1; });
    });
  }
  // pointing at or tabbing to a row previews that story's own art on the poster, so the desk answers the eye
  var sportGen = 0;   // bumped per region so a late image load cannot paint the other region's art
  function previewOn(a, st) {
    var src = 'https://saralhelp.com/media/site/sports/' + sportArt(st) + '.webp';
    var gen = sportGen, want = false;
    a.setAttribute('data-art', src);   // the warm-up reads it, so a preview never fades in empty
    function apply() {
      if (gen !== sportGen) return;
      if (!want) { sportImgAlt.classList.remove('is-on'); return; }
      if (sportImgAlt.getAttribute('src') !== src) sportImgAlt.setAttribute('src', src);
      if (sportImgAlt.complete && sportImgAlt.naturalWidth) sportImgAlt.classList.add('is-on');
      else sportImgAlt.onload = apply;   // fade in only once the art is there: never a dark hole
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
    var desk = chips.filter(function (c) { return /sport/.test(c.slug); })[0];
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
    if ('IntersectionObserver' in window) {   // one reveal, once: the index rises into place as the desk arrives
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (x) { if (x.isIntersecting) { sportBand.classList.add('is-in'); io.disconnect(); } });
      }, { rootMargin: '0px 0px -12% 0px' });
      io.observe(sportBand);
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
    var pool = horoStories();
    if (!pool.length) return;
    horoPool = pool;
    var c = el('article', 'shf-card shf-horo');
    c.setAttribute('aria-labelledby', 'shfHoroH');

    var sky = el('div', 'shf-horo-sky');   // drawn sky sits behind, so the glass has something to refract
    sky.setAttribute('aria-hidden', 'true');
    c.appendChild(sky);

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
    if (!horoCard || !horoPool.length) return;
    horoDateEl.textContent = longDate(todayKey) + ' \u00B7 IST';
    horoCard.querySelector('.shf-horo-cta').href = horoPool[0].url;
  }

  // ---------- Top Stories view: one card per category; liquid-glass arrows page through that category ----------
  function renderRail() {
    masonryReset();   // same pinboard as a category feed, so /news/ opens on it
    var cards = [];
    chips.forEach(function (c) {
      if (c.slug === 'top-stories') return;
      if (c.slug === 'sports' || c.slug === 'global-sports' || c.slug === 'india-civic') return;   // sports band owns sports; India & Civic is the India bar's own top view
      var list = filtered(c.slug);
      if (list.length) cards.push(railCard(c, list));
    });
    placeAll(cards);
    if (reelBox) { reelMetrics(); reelFrame(reelRendered); }   // stage width depends on the split above
    ensureNote();
    grid.setAttribute('aria-busy', 'false');
    pages.hidden = true;
  }
  function railCard(c, list) {
    var art = el('article', 'shf-card shf-rail');
    var name = catByName[c.slug] || c.slug;
    var body = el('div', 'shf-rail-body');
    var idx = 0;
    function fill() {
      body.innerHTML = '';
      var st = Object.assign({}, list[idx]); st.catName = name;   // pill says the desk, not "Top Stories"
      storyBody(body, st);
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
    var pg = el('div', 'shf-rail-nav');   // two liquid-glass circles, no counter: the deck is self-evident
    pg.appendChild(prev); pg.appendChild(next);
    art.appendChild(body); art.appendChild(pg);
    fill();
    art.__railRefresh = fill;   // featured images arrive late: applyImages re-fills from the live story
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
    curCat = m[1]; curPage = parseInt(m[2], 10) || 1;
    return true;
  }

  // ---------- boot ----------
  todayKey = keyOf(wallIST());
  function boot() { hashRoute(); syncChips(); if (location.pathname === '/news/') buildReel(); buildSports(); buildHoro(); render(); }
  load().then(boot).catch(function () {
    sample = true;
    items = buildDemo();
    items.sort(function (a, b) { return a.wall - b.wall; });
    items.reverse();
    todayKey = keyOf(wallIST());
    boot();
  });
})();
