/* SaralHelp Finance menu (page 17, /finance/)
   Served from R2 at https://saralhelp.com/media/site/finance-menu.v1.js (immutable; bump the version on every change).
   Menu only: Overview (no sub-pills) + 5 studios, each with 4 compact sub-pills in its view header.
   Hash routes: #overview, #banking, #banking/loans-emi. Deep links, Back/Forward, Arrow/Home/End keys. */
(function () {
  'use strict';
  var root = document.querySelector('.fm');
  if (!root) return;
  var STUDIOS = ['banking', 'markets', 'mutual-funds', 'tax', 'project-reports'];
  var reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };

  function $(sel, el) { return (el || root).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); }

  var tabs = $all('.fm-tab');
  var views = {};
  $all('.fm-view').forEach(function (v) { views[v.getAttribute('data-studio')] = v; });

  function setPressed(list, active) {
    list.forEach(function (b) {
      var on = b === active;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }

  function selectSub(studio, sub, opts) {
    opts = opts || {};
    var view = views[studio];
    if (!view) return null;
    var st = $all('.fm-subtab', view);
    if (!st.length) return null;
    var tab = st.filter(function (t) { return t.getAttribute('data-sub') === sub; })[0] || st[0];
    sub = tab.getAttribute('data-sub');
    setPressed(st, tab);
    var panel = $('.fm-panel', view);
    if (panel) panel.setAttribute('aria-labelledby', tab.id);
    if (opts.push) pushHash(studio + '/' + sub);
    if (opts.focus) tab.focus();
    return sub;
  }

  function selectStudio(studio, sub, opts) {
    opts = opts || {};
    if (studio !== 'overview' && STUDIOS.indexOf(studio) < 0) studio = 'overview';
    var tab = tabs.filter(function (t) { return t.getAttribute('data-studio') === studio; })[0] || tabs[0];
    studio = tab.getAttribute('data-studio');
    setPressed(tabs, tab);
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== studio; });
    var chosen = null;
    if (studio !== 'overview') {
      var view = views[studio];
      var st = $all('.fm-subtab', view);
      var current = st.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
      var wanted = sub || (current && current.getAttribute('data-sub')) || (st[0] && st[0].getAttribute('data-sub'));
      chosen = selectSub(studio, wanted);
    }
    if (opts.push) pushHash(studio === 'overview' ? 'overview' : studio + '/' + chosen);
    if (opts.focus) tab.focus();
    if (opts.scroll) scrollToView(views[studio]);
  }

  function pushHash(h) {
    var want = '#' + h;
    if (location.hash === want) return;
    try { history.pushState(null, '', location.pathname + location.search + want); } catch (e) {}
  }

  function applyHash(opts) {
    var raw = (location.hash || '').replace(/^#/, '');
    try { raw = decodeURIComponent(raw); } catch (e) {}
    var parts = raw.split('/').filter(Boolean);
    var studio = parts[0] || 'overview';
    if (studio !== 'overview' && STUDIOS.indexOf(studio) < 0) studio = 'overview';
    selectStudio(studio, parts[1] || null, opts || {});
  }

  function headerH() {
    var h = document.querySelector('.sh-lg') || document.querySelector('header');
    return h ? Math.round(h.getBoundingClientRect().height) : 0;
  }
  function measureHeader() {
    var h = headerH();
    if (h) root.style.setProperty('--fm-header-h', h + 'px');
  }
  function scrollToView(view) {
    if (!view) return;
    measureHeader();
    var bar = $('.fm-bar');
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
      selectStudio(t.getAttribute('data-studio'), null, { push: true, scroll: true });
    });
  });
  var topList = $('.fm-tabs');
  if (topList) keyNav(topList, function (next) {
    selectStudio(next.getAttribute('data-studio'), null, { push: true, scroll: true, focus: true });
  });

  STUDIOS.forEach(function (studio) {
    var view = views[studio];
    if (!view) return;
    $all('.fm-subtab', view).forEach(function (t) {
      t.addEventListener('click', function () {
        selectSub(studio, t.getAttribute('data-sub'), { push: true });
      });
    });
    var holder = $('.fm-subtabs', view);
    if (holder) keyNav(holder, function (next) {
      selectSub(studio, next.getAttribute('data-sub'), { push: true, focus: true });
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
