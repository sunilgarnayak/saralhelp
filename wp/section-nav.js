/* SaralHelp section nav — builds the liquid glass category bar under the masthead.
   Served from R2 at https://saralhelp.com/media/site/section-nav.v1.js (immutable; bump the version on every change).
   Destinations are real /category/ pages and on-page anchors that exist on that page.
   v14: /finance/ /local/ /schemes/ /education/ carry the full News region bar — the owner
   asked for the news page replicated exactly on those pillars, and the feed mounts from
   these chips. Travel keeps its own anchor items.
   v16: /travel/ chips are the owner's travel menu — Train, Flight, Bus, Find Routes,
   Destinations — each an anchor to its guide section on the page. With no /category/
   chip the news feed intentionally does not mount on /travel/.
   v17: the four guide sections were removed (owner wants one premium rail dashboard), so
   all five chips anchor #train — the single rail tools dashboard.
   v18: the category/region menu uses the header nav's pill-group + sliding lens look and
   hover/focus behaviour; clicks still filter the feed in place, and region switching/state
   are unchanged.
   v19: each grey pill group sits inside a frosted outer capsule (header-style frost);
   Top Stories red pill restored.
   v20: premium segmented capsule menu (white light / near-black dark outer capsule with
   soft shadow; active segment solid black light / white dark with opposite text, inactive
   plain ink; Top Stories stays red letters, no fill). Header nav untouched.
   v21: Top Stories is marked active by default (its black/white pill shows immediately,
   before the feed REST resolves); the feed's active class still takes over on category or
   region change.
   v22: the menu now mounts on every frontend page, not only the six pillar pages: theme
   pages without .sh-masthead get the nav inserted before main; /category/<slug>/ archives
   mark that category active; other pages default Top Stories active. news-feed still only
   mounts where .sh-masthead exists.
   v23: Flight chip now anchors the real flight desk (#flight) instead of #train.
   v24: Bus chip anchors the real bus desk (#bus) instead of #train.
   v25: Find Routes chip anchors the real route planner (#find-routes) instead of #train.
   v26: travel chips follow the desk in view (Train above, Flight at the flight desk, Bus
        at the bus desk) instead of staying on whichever chip was first.
   v28: the chip stays on the desk that is actually on screen. A desk travel-tabs has
        switched off is display:none and reports top 0, so once the open desk scrolled past
        the reading line the hidden Train section won the tick and the bar read "Train" over
        the Bus desk; hidden desks are skipped now, and a tick with nothing above the reading
        line leaves the chip alone instead of snapping back to Train.
   v29: /finance/ carries its own studios page (Overview + Banking / Markets / Mutual Funds /
        Tax / Project Reports) with its own tab bar, so the news category bar is suppressed
        there; every other page keeps its existing bar.
   v30: /schemes/ carries its own Government Schemes portal menu (schemes-menu.v1.css|.js, page 18),
        so the news category bar is suppressed there too; every other page keeps its existing bar.
   v31: /local/ drops the news category bar and its news feed (owner: remove the India / International /
        Top Stories + news cards strip from the Local page); Local keeps its own map, widgets and tabs. */
(function () {
  var C = function (t, h) { return { t: t, h: h }; };
  var TOP = C('Top Stories', '/category/top-stories/');
  TOP.lead = true;

  var INDIA = [TOP,
    C('India & Civic', '/category/india-civic/'), C('Politics', '/category/politics/'),
    C('Economy', '/category/economy/'), C('Schemes & Policy', '/category/schemes-policy/'),
    C('Tech & Cyber Safety', '/category/tech-cyber/'), C('Entertainment', '/category/entertainment/'),
    C('Sports', '/category/sports/'), C('Education & Jobs', '/category/education-jobs/'),
    C('Travel', '/category/travel-weather/'), C('Opinion & Editorial', '/category/opinion/')];

  var INTERNATIONAL = [C('Top Stories', '/category/top-stories/'),
    C('Geopolitics & Conflict', '/category/geopolitics-conflict/'), C('US & Americas', '/category/us-americas/'),
    C('Asia & Neighbourhood', '/category/asia-neighbourhood/'), C('Global Economy', '/category/global-economy-markets/'),
    C('Tech & AI', '/category/tech-ai/'), C('Climate & Science', '/category/climate-science/'),
    C('Global Sports', '/category/global-sports/'), C('Culture', '/category/culture-entertainment/'),
    C('Opinion', '/category/opinion-explainers/')];
  INTERNATIONAL[0].lead = true;

  var NEWS_REGIONS = { India: INDIA, International: INTERNATIONAL };

  var PAGES = {
    '/news/': { regions: NEWS_REGIONS },
    '/finance/': false,   // v29: finance has its own studios tab bar + workspaces
    '/local/': false,     // v31: local has its own map/directory, no news category bar + feed
    '/schemes/': false,   // v30: schemes has its own Government Schemes portal menu
    '/education/': { regions: NEWS_REGIONS },
    '/travel/': { items: [C('Train', '#train'), C('Flight', '#flight'), C('Bus', '#bus'),
      C('Find Routes', '#find-routes'), C('Destinations', '#train')] }
  };

  var path = location.pathname.replace(/index\.php$/, '');
  if (path.slice(-1) !== '/') path += '/';
  var cfg = Object.prototype.hasOwnProperty.call(PAGES, path) ? PAGES[path] : { regions: NEWS_REGIONS };
  if (!cfg) return;
  var masthead = document.querySelector('.sh-masthead');
  var host = masthead || document.querySelector('main') || document.querySelector('.wp-site-blocks');
  if (!host) return;
  var archiveMatch = path.match(/^\/category\/([a-z0-9-]+)\/$/);
  var archiveSlug = archiveMatch ? archiveMatch[1] : null;

  var reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function item(a) {
    var el = document.createElement('a');
    el.className = 'sh-cat' + (a.lead ? ' is-lead' : '');
    el.href = a.h;
    el.textContent = a.t;
    if (a.h.charAt(0) !== '#' && a.h === path) { el.classList.add('is-active'); el.setAttribute('aria-current', 'page'); }
    return el;
  }

  var nav = document.createElement('div');
  /* alignfull: WP constrains non-aligned children to its 640px reading column. */
  nav.className = 'sh-catnav alignfull';
  var inner = document.createElement('div');
  inner.className = 'sh-catnav-inner';
  nav.appendChild(inner);

  // Region switch (news only): India | International segmented capsule.
  var region = null, regionBtns = [], current = 'India';
  var REGION_KEY = 'sh-news-region';

  // Which region owns a category slug (exact match: 'opinion' and 'opinion-explainers' are different lists).
  // A slug both bars carry (Top Stories) belongs to neither: it must not override the saved region.
  function regionOf(slug) {
    if (!cfg.regions) return null;
    var names = Object.keys(cfg.regions), hit = null, n = 0;
    for (var i = 0; i < names.length; i++) {
      var list = cfg.regions[names[i]];
      for (var j = 0; j < list.length; j++) if (list[j].h === '/category/' + slug + '/') { hit = names[i]; n++; break; }
    }
    return n === 1 ? hit : null;
  }
  function hashRegion() {   // a shared #feed/<slug> link decides the region it belongs to
    var m = location.hash.match(/feed\/([a-z0-9-]+)/);
    return m ? regionOf(m[1]) : null;
  }
  function savedRegion() {
    try { var s = localStorage.getItem(REGION_KEY); return cfg.regions && cfg.regions[s] ? s : null; } catch (e) { return null; }
  }

  if (cfg.regions) {
    current = hashRegion() || (archiveSlug ? regionOf(archiveSlug) : null) || savedRegion() || Object.keys(cfg.regions)[0];
    region = document.createElement('div');
    region.className = 'sh-region sh-glass';
    region.setAttribute('role', 'group');   // two toggle buttons: pressed state, no half-built tablist
    region.setAttribute('aria-label', 'News region');
    Object.keys(cfg.regions).forEach(function (name, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sh-region-btn';
      b.textContent = name;
      b.setAttribute('aria-pressed', name === current ? 'true' : 'false');
      b.addEventListener('click', function () { pickRegion(name); });
      region.appendChild(b);
      regionBtns.push(b);
    });
    region.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var i = regionBtns.indexOf(document.activeElement);
      var next = regionBtns[(i + (e.key === 'ArrowRight' ? 1 : regionBtns.length - 1)) % regionBtns.length];
      next.focus();
      pickRegion(next.textContent);
    });
    inner.appendChild(region);
  }

  var bar = document.createElement('div');
  bar.className = 'sh-catbar sh-glass';
  var track = document.createElement('nav');
  track.className = 'sh-track';
  track.setAttribute('aria-label', (cfg.regions ? 'News' : path.replace(/\//g, ' ').trim()) + ' categories');
  bar.appendChild(track);
  inner.appendChild(bar);

  function edgeFade() {
    var ov = track.scrollWidth > track.clientWidth + 2;
    track.classList.toggle('has-overflow', ov);
    if (!ov) { track.style.maskImage = ''; track.style.webkitMaskImage = ''; return; }
    var l = track.scrollLeft > 2;
    var r = track.scrollLeft + track.clientWidth < track.scrollWidth - 2;
    var g = 'linear-gradient(90deg,' + (l ? 'transparent 0,#000 20px' : '#000 0') + ',' +
      (r ? '#000 calc(100% - 24px),transparent 100%' : '#000 100%') + ')';
    track.style.maskImage = g;
    track.style.webkitMaskImage = g;
  }

  /* Anchor chips (travel): the pill follows the desk actually in view. Measured against a
     reading line, not the very top of the section: scroll-margin-top is captured when a
     jump starts and the header shrinks afterwards, so the section lands a little below it. */
  var SPY = [['#train', 'train'], ['#train', 'rail-tools'], ['#flight', 'flight'], ['#bus', 'bus'], ['#find-routes', 'find-routes']];

  function setActive(chip) {
    if (!chip || chip.classList.contains('is-active')) return;
    track.querySelectorAll('.sh-cat.is-active').forEach(function (el) { el.classList.remove('is-active'); el.removeAttribute('aria-current'); });
    chip.classList.add('is-active');
    chip.setAttribute('aria-current', 'true');
  }

  function spyTick() {
    if (cfg.regions) return;
    var base = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sh-cat-offset')) || 96;
    var line = base + Math.min(180, innerHeight * 0.25);
    var best = null, bestTop = -Infinity, i, el, top;
    /* the section nearest above the reading line wins; DOM order does not matter */
    for (i = 0; i < SPY.length; i++) {
      el = document.getElementById(SPY[i][1]);
      /* desks travel-tabs has switched off are display:none and report top 0 - they must not
         outrank the desk actually on screen once that one scrolls above the line */
      if (!el || !el.getClientRects().length) continue;
      top = el.getBoundingClientRect().top;
      if (top <= line && top > bestTop) { best = SPY[i][0]; bestTop = top; }
    }
    /* nothing above the reading line yet (a jump in progress): keep the chip as it is */
    if (best) setActive(track.querySelector('.sh-cat[href="' + best + '"]'));
  }

  function render() {
    track.querySelectorAll('.sh-cat').forEach(function (el) { el.remove(); });
    (cfg.regions ? cfg.regions[current] : cfg.items).forEach(function (a) {
      var el = item(a);
      el.addEventListener('click', function (e) {
        if (a.h.charAt(0) !== '#') return;
        var target = document.getElementById(a.h.slice(1));
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
      });
      track.appendChild(el);
    });
    /* Active pill is visible immediately: an archive's own category wins; otherwise Top
       Stories (lead) is the default until the feed announces a different active chip. */
    if (!track.querySelector('.sh-cat.is-active')) {
      var seed = track.querySelector('.sh-cat.is-lead') || track.querySelector('.sh-cat');
      if (seed) { seed.classList.add('is-active'); seed.setAttribute('aria-current', 'true'); }
    }
    track.scrollLeft = 0;
    requestAnimationFrame(function () { edgeFade(); });
  }

  function pickRegion(name) {
    if (!cfg.regions || !cfg.regions[name]) return;
    current = name;
    regionBtns.forEach(function (b) {
      var on = b.textContent === name;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    render();
    try { localStorage.setItem(REGION_KEY, name); } catch (e) {}
    // The feed listens for this: its chip list just changed under it.
    document.dispatchEvent(new CustomEvent('sh-region', { detail: name }));
  }

  // Back/forward or a hand-edited hash into the other region brings that region's bar with it.
  // A slug both regions share (Top Stories) never drags the switch around.
  addEventListener('hashchange', function () {
    var m = location.hash.match(/feed\/([a-z0-9-]+)/);
    if (!m) return;
    if ((cfg.regions[current] || []).some(function (a) { return a.h === '/category/' + m[1] + '/'; })) return;
    var reg = regionOf(m[1]);
    if (reg && reg !== current) pickRegion(reg);
  });
  if (cfg.regions) window.shRegionNav = { pick: pickRegion, owner: regionOf, current: function () { return current; } };

  // Sticky nav sits just under the sticky site header; both heights vary by breakpoint
  // and the header can shrink once scrolled, so this re-measures on scroll too.
  // The anchor offset needs the nav's own height, or a jump hides its heading.
  function setVar(name, val) {
    if (document.documentElement.style.getPropertyValue(name) !== val) document.documentElement.style.setProperty(name, val);
  }
  function measureHeader() {
    var header = document.querySelector('.sh-lg') || document.querySelector('header');
    var h = header ? Math.round(header.getBoundingClientRect().height) : 0;
    if (h) setVar('--sh-header-h', h + 'px');
    setVar('--sh-cat-offset', (h + nav.offsetHeight + 20) + 'px');
  }
  var raf = 0;
  addEventListener('scroll', function () {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; measureHeader(); spyTick(); });
  }, { passive: true });

  track.addEventListener('scroll', function () { edgeFade(); });
  addEventListener('resize', function () { measureHeader(); edgeFade(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measureHeader(); edgeFade(); });

  if (masthead) masthead.insertAdjacentElement('afterend', nav);
  else host.parentNode.insertBefore(nav, host);
  document.documentElement.classList.add('sh-catnav-on');
  render();
  measureHeader();
  spyTick();
  addEventListener('hashchange', spyTick);
  addEventListener('load', spyTick);
})();
