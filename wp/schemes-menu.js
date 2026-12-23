/* SaralHelp Schemes portal menu (page 18, /schemes/)
   Served from R2 at https://saralhelp.com/media/site/schemes-menu.v4.js (immutable; bump the version on every change).
   Menu only: 6 primary tabs, 4 sub-pills per tab (markup comes from the page content, schemes-menu.html).
   Hash routes: #scheme-finder/quick-match, #central-schemes/housing-energy, ... Deep links, Back/Forward,
   Arrow/Home/End keys. Scheme Finder is the default active tab. Mounts strictly below the masthead; the
   masthead and site chrome are untouched. Behaviour mirrors finance-menu.v1.js. */
(function () {
  'use strict';
  var root = document.querySelector('.sm');
  if (!root) return;
  var TABS = ['central-schemes', 'state-schemes', 'by-beneficiary', 'apply-track', 'guides'];
  var DEFAULT = 'scheme-finder';
  var reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };

  function $(sel, el) { return (el || root).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); }

  var tabs = $all('.sm-tab');
  var views = {};
  $all('.sm-view').forEach(function (v) { views[v.getAttribute('data-tab')] = v; });

  /* v4: Fluent selection bubble — one aria-hidden pill behind the labels, glided between tabs
     (curveDecelerateMid 200ms, slight scaleX stretch mid-move; interrupted moves continue from
     the pill's live position; reduced motion or first placement repositions instantly). */
  var tabsBox = $('.sm-tabs');
  var bubbleCtl = (function () {
    if (!tabsBox) return null;
    var pill = document.createElement('span');
    pill.className = 'sm-bubble';
    pill.setAttribute('aria-hidden', 'true');
    tabsBox.insertBefore(pill, tabsBox.firstChild);
    var placed = false, last = null;
    function move(btn, glide) {
      if (!btn) return;
      last = btn;
      var x = btn.offsetLeft, y = btn.offsetTop, w = btn.offsetWidth, h = btn.offsetHeight;
      var br = pill.getBoundingClientRect(), tr = tabsBox.getBoundingClientRect();
      var x0 = br.left - tr.left, w0 = br.width; // live position: interrupted moves continue from here
      pill.style.top = y + 'px';
      pill.style.height = h + 'px';
      // commit the end state first — the glide only paints the transition, so frozen or
      // throttled animations can never leave the pill on the wrong tab.
      pill.style.width = w + 'px';
      pill.style.transform = 'translateX(' + x + 'px)';
      pill.getAnimations().forEach(function (a) { a.cancel(); });
      if (reduce.matches || !glide || !placed) { placed = true; return; }
      placed = true;
      if (Math.abs(x0 - x) < 1 && Math.abs(w0 - w) < 1) return;
      pill.animate([
        { transform: 'translateX(' + x0 + 'px)', width: w0 + 'px' },
        { transform: 'translateX(' + (x0 + x) / 2 + 'px) scaleX(1.06)', width: (w0 + w) / 2 + 'px', offset: 0.5 },
        { transform: 'translateX(' + x + 'px)', width: w + 'px' }
      ], { duration: 200, easing: 'cubic-bezier(0, 0, 0, 1)' });
    }
    function reposition() { if (last) move(last, false); }
    window.addEventListener('resize', reposition);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reposition);
    return { move: move };
  })();

  function activeTab() {
    return tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0];
  }

  function setPressed(list, active) {
    list.forEach(function (b) {
      var on = b === active;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }

  function selectSub(tab, sub, opts) {
    opts = opts || {};
    var view = views[tab];
    if (!view) return null;
    var st = $all('.sm-subtab', view);
    if (!st.length) return null;
    var btn = st.filter(function (t) { return t.getAttribute('data-sub') === sub; })[0] || st[0];
    sub = btn.getAttribute('data-sub');
    setPressed(st, btn);
    var panel = $('.sm-panel', view);
    if (panel) panel.setAttribute('aria-labelledby', btn.id);
    if (opts.push) pushHash(tab + '/' + sub);
    if (opts.focus) btn.focus();
    return sub;
  }

  function selectTab(tab, sub, opts) {
    opts = opts || {};
    if (TABS.indexOf(tab) < 0) tab = DEFAULT;
    var btn = tabs.filter(function (t) { return t.getAttribute('data-tab') === tab; })[0] || tabs[0];
    tab = btn.getAttribute('data-tab');
    setPressed(tabs, btn);
    if (bubbleCtl) bubbleCtl.move(btn, true);
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== tab; });
    var view = views[tab];
    var st = $all('.sm-subtab', view);
    var current = st.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
    var wanted = sub || (current && current.getAttribute('data-sub')) || (st[0] && st[0].getAttribute('data-sub'));
    var chosen = selectSub(tab, wanted);
    if (opts.push) pushHash(tab + '/' + chosen);
    if (opts.focus) btn.focus();
    if (opts.scroll) scrollToView(view);
  }

  function pushHash(h) {
    var want = '#' + h;
    if (location.hash === want) return;
    try { history.pushState(null, '', location.pathname + location.search + want); } catch (e) {}
    // v2: let content studios (schemes-studio.js) re-render on tab/sub switches.
    window.dispatchEvent(new CustomEvent('sm:navigate'));
  }

  function applyHash(opts) {
    var raw = (location.hash || '').replace(/^#/, '');
    try { raw = decodeURIComponent(raw); } catch (e) {}
    var parts = raw.split('/').filter(Boolean);
    var tab = parts[0] || DEFAULT;
    if (TABS.indexOf(tab) < 0) tab = DEFAULT;
    selectTab(tab, parts[1] || null, opts || {});
  }

  function headerH() {
    var h = document.querySelector('.sh-lg') || document.querySelector('header');
    return h ? Math.round(h.getBoundingClientRect().height) : 0;
  }
  function measureHeader() {
    var h = headerH();
    if (h) root.style.setProperty('--sm-header-h', h + 'px');
  }
  function scrollToView(view) {
    if (!view) return;
    measureHeader();
    var bar = $('.sm-bar');
    var off = headerH() + (bar ? bar.offsetHeight : 0) + 8;
    var top = view.getBoundingClientRect().top + window.pageYOffset - off;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce.matches ? 'auto' : 'smooth' });
  }

  function keyNav(tablist, onPick) {
    tablist.addEventListener('keydown', function (e) {
      var list = $all('[role="tab"]', tablist).filter(function (b) { return !b.disabled; });
      var i = list.indexOf(document.activeElement);
      if (i < 0) return;
      var next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = list[(i + 1) % list.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = list[(i - 1 + list.length) % list.length];
      else if (e.key === 'Home') next = list[0];
      else if (e.key === 'End') next = list[list.length - 1];
      if (!next) return;
      e.preventDefault();
      onPick(next);
    });
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      selectTab(t.getAttribute('data-tab'), null, { push: true, scroll: true });
    });
  });
  var topList = $('.sm-tabs');
  if (topList) keyNav(topList, function (next) {
    selectTab(next.getAttribute('data-tab'), null, { push: true, scroll: true, focus: true });
  });

  TABS.concat([DEFAULT]).forEach(function (tab) {
    var view = views[tab];
    if (!view) return;
    $all('.sm-subtab', view).forEach(function (t) {
      t.addEventListener('click', function () {
        selectSub(tab, t.getAttribute('data-sub'), { push: true });
      });
    });
    var holder = $('.sm-subtabs', view);
    if (holder) keyNav(holder, function (next) {
      selectSub(tab, next.getAttribute('data-sub'), { push: true, focus: true });
    });
  });

  window.addEventListener('popstate', function () { applyHash({ scroll: true }); });
  window.addEventListener('hashchange', function () { applyHash({ scroll: false }); });
  window.addEventListener('resize', measureHeader);
  var raf = 0;
  window.addEventListener('scroll', function () {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; measureHeader(); });
  }, { passive: true });

  measureHeader();
  applyHash({ scroll: false });
})();
