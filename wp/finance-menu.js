/* SaralHelp Finance menu (page 17, /finance/)
   Served from R2 at https://saralhelp.com/media/site/finance-menu.v2.js (immutable; bump the version on every change).
   Same behaviour shape as the news bars: row 1 = 5 studios, row 2 = the active studio's 4 compact sub-pills.
   Hash routes: #banking, #banking/loans-emi. Deep links, Back/Forward, Arrow/Home/End keys.
   v3: dispatches `sh-finance-route` on document so the banking dashboards mount inside the content container below the sub-pills.
   v4: scroll drift - as the page scrolls the two pill rows ease horizontally in opposite directions
   (row 1 left, row 2 right, up to 26px after one viewport of scroll, scroll-linked both ways);
   disabled under reduced motion. */
(function () {
  'use strict';
  var root = document.querySelector('.fm');
  if (!root) return;
  var STUDIOS = ['banking', 'markets', 'mutual-funds', 'tax', 'project-reports'];
  var reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function $(sel, el) { return (el || root).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); }

  var studios = $all('.fm-studio');
  var bars = {};
  $all('.fm-bar').forEach(function (b) { bars[b.getAttribute('data-studio')] = b; });

  function setPressed(list, active) {
    list.forEach(function (b) {
      var on = b === active;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }
  function displayName(b) { return b.getAttribute('data-name') || b.textContent.trim(); }

  function pickSub(studio, sub, opts) {
    opts = opts || {};
    var bar = bars[studio];
    if (!bar) return null;
    var btns = $all('.fm-sub', bar);
    if (!btns.length) return null;
    /* query-tolerant: '#mutual-funds/sip-xirr?rate=14.5' must match the 'sip-xirr' pill, not fall back to btns[0] */
    var base = String(sub || '').split('?')[0];
    var btn = btns.filter(function (b) { return b.getAttribute('data-sub') === base; })[0] || btns[0];
    sub = btn.getAttribute('data-sub');
    setPressed(btns, btn);
    bar.setAttribute('aria-label', studioName(studio) + ' sub-menus');
    if (opts.push) pushHash(studio + '/' + sub);
    try { document.dispatchEvent(new CustomEvent('sh-finance-route', { detail: { studio: studio, sub: sub } })); } catch (e) {}
    if (opts.focus) btn.focus();
    return sub;
  }

  function studioName(id) {
    var s = studios.filter(function (b) { return b.getAttribute('data-studio') === id; })[0];
    return s ? displayName(s) : id;
  }

  function pickStudio(studio, sub, opts) {
    opts = opts || {};
    if (STUDIOS.indexOf(studio) < 0) studio = STUDIOS[0];
    var top = studios.filter(function (b) { return b.getAttribute('data-studio') === studio; })[0] || studios[0];
    studio = top.getAttribute('data-studio');
    setPressed(studios, top);
    Object.keys(bars).forEach(function (k) { bars[k].hidden = k !== studio; });
    var bar = bars[studio];
    var current = bar ? $all('.fm-sub', bar).filter(function (b) { return b.getAttribute('aria-selected') === 'true'; })[0] : null;
    var chosen = pickSub(studio, sub || (current && current.getAttribute('data-sub')), opts);
    if (top.scrollIntoView && window.innerWidth <= 1023) {
      try { top.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce.matches ? 'auto' : 'smooth' }); } catch (e) {}
    }
    if (opts.push && !chosen) pushHash(studio);
    if (opts.focus) top.focus();
    drift();
    return chosen;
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
    var studio = parts[0] || STUDIOS[0];
    if (STUDIOS.indexOf(studio) < 0) studio = STUDIOS[0];
    pickStudio(studio, parts[1] || null, opts || {});
  }

  function keyNav(track, onPick) {
    track.addEventListener('keydown', function (e) {
      var list = $all('[role="tab"]', track).filter(function (b) { return !b.disabled; });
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

  studios.forEach(function (b) {
    b.addEventListener('click', function () {
      pickStudio(b.getAttribute('data-studio'), null, { push: true });
    });
  });
  var topTrack = $all('.fm-track')[0];
  if (topTrack) keyNav(topTrack, function (next) {
    pickStudio(next.getAttribute('data-studio'), null, { push: true, focus: true });
  });

  STUDIOS.forEach(function (studio) {
    var bar = bars[studio];
    if (!bar) return;
    $all('.fm-sub', bar).forEach(function (b) {
      b.addEventListener('click', function () {
        pickSub(studio, b.getAttribute('data-sub'), { push: true });
      });
    });
    var track = $('.fm-track', bar);
    if (track) keyNav(track, function (next) {
      pickSub(studio, next.getAttribute('data-sub'), { push: true, focus: true });
    });
  });

  window.addEventListener('popstate', function () { applyHash({}); });
  window.addEventListener('hashchange', function () { applyHash({}); });

  // Scroll drift: the two pill rows ease apart horizontally as the page scrolls (row 1 left, row 2
  // right), scroll-linked so scrolling back re-centres them. Subtle: 26px max after one viewport.
  var DRIFT = 26;
  var driftRaf = 0;
  function drift() {
    driftRaf = 0;
    if (reduce.matches) { topTrack.style.transform = ''; bars && Object.keys(bars).forEach(function (k) { var t = $('.fm-track', bars[k]); if (t) t.style.transform = ''; }); return; }
    var p = Math.min(Math.max(window.scrollY / Math.max(window.innerHeight, 1), 0), 1);
    if (topTrack) topTrack.style.transform = 'translateX(' + (-p * DRIFT).toFixed(1) + 'px)';
    var bar = Object.keys(bars).map(function (k) { return bars[k]; }).filter(function (b) { return !b.hidden; })[0];
    var t2 = bar ? $('.fm-track', bar) : null;
    if (t2) t2.style.transform = 'translateX(' + (p * DRIFT).toFixed(1) + 'px)';
  }
  window.addEventListener('scroll', function () {
    if (driftRaf || reduce.matches) return;
    driftRaf = requestAnimationFrame(drift);
  }, { passive: true });

  // Sticky sits under the site header, whose height changes at breakpoints / on scroll.
  function measureHeader() {
    var h = document.querySelector('.sh-lg') || document.querySelector('header');
    var v = h ? Math.round(h.getBoundingClientRect().height) : 0;
    if (v) root.style.setProperty('--fm-header-h', v + 'px');
  }
  window.addEventListener('resize', measureHeader);
  var raf = 0;
  window.addEventListener('scroll', function () {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; measureHeader(); });
  }, { passive: true });

  measureHeader();
  drift();
  applyHash({});
})();
