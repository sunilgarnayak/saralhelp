/* SaralHelp news section - scroll morph driver for the category bar.
   Served from R2 at https://saralhelp.com/media/site/news-scroll-morph.v1.js (immutable; bump on change).
   Scrolling down past the bar collapses it to one row: the region switch on the left, the selected
   category on the right. Clicking a chip in that state opens the full bar again; scrolling up (or
   back to the top) restores the original stacked, centred layout. */
(function () {
  var nav = document.querySelector('.sh-catnav');
  if (!nav) return;
  var inner = nav.querySelector('.sh-catnav-inner');
  var region = nav.querySelector('.sh-region');
  var bar = nav.querySelector('.sh-catbar');
  var track = nav.querySelector('.sh-track');
  if (!inner || !region || !bar || !track) return;   // not the news bar

  var ON_AT = 280;      // px scrolled before it collapses
  var OFF_UP = 120;     // px of climb back before it opens again (ignores layout jitter)
  var HOLD = 1500;      // a click keeps the full bar open this long
  var STEP = 8;         // px of travel before the direction flips
  var compact = false;
  var dir = 'down';
  var peak = 0;         // deepest point reached while collapsed
  var lastY = window.scrollY;
  var held = 0;
  var dirty = true;

  function setProp(k, v) { if (nav.style.getPropertyValue(k) !== v) nav.style.setProperty(k, v); }

  function shown() {
    return track.querySelector('.sh-cat.is-active') ||
      track.querySelector('.sh-cat.is-lead') || track.querySelector('.sh-cat');
  }

  // The live transform of an element, so positions can be read mid-animation and still be exact.
  function shift(el) {
    var m = getComputedStyle(el).transform;
    if (!m || m === 'none') return { x: 0, y: 0 };
    var d = new DOMMatrixReadOnly(m);
    return { x: d.m41, y: d.m42 };
  }

  // Rects are the truth here: offsetLeft is relative to a different box per element, and the
  // current translate has to be removed before the target can be worked out.
  function place() {
    var prev = nav.querySelector('.sh-morph-show');
    if (prev) prev.classList.remove('sh-morph-show');
    var c = shown();
    dirty = false;
    if (!compact || !c) return;
    c.classList.add('sh-morph-show');
    var ir = inner.getBoundingClientRect(), rs = shift(region), rg = region.getBoundingClientRect();
    var bs = shift(bar), bb = bar.getBoundingClientRect(), cr = c.getBoundingClientRect();
    var ics = getComputedStyle(inner);
    var left = ir.left + (parseFloat(ics.paddingLeft) || 0);        // content edge, not border edge
    var right = ir.right - (parseFloat(ics.paddingRight) || 0);
    var nr = nav.getBoundingClientRect();
    setProp('--m-dx-region', (left - (rg.left - rs.x)).toFixed(1) + 'px');
    setProp('--m-dy-bar', ((rg.top + rg.height / 2 - bb.height / 2) - (bb.top - bs.y)).toFixed(1) + 'px');
    setProp('--m-dx-bar', (right - (cr.right - bs.x)).toFixed(1) + 'px');
    // The rail the row sits on: the content column, 12px of breathing room around the capsules.
    setProp('--m-rail-l', (left - nr.left).toFixed(1) + 'px');
    setProp('--m-rail-w', (right - left).toFixed(1) + 'px');
    setProp('--m-rail-t', (rg.top - rs.y - nr.top - 12).toFixed(1) + 'px');
    setProp('--m-rail-h', (rg.height + 24).toFixed(1) + 'px');
  }

  function apply() {
    if (compact) place();
    else {
      nav.querySelectorAll('.sh-morph-show').forEach(function (el) { el.classList.remove('sh-morph-show'); });
    }
    nav.classList.toggle('is-compact', compact);
  }

  function onScroll() {
    var y = window.scrollY;
    if (y > lastY + STEP) dir = 'down';
    else if (y < lastY - STEP) dir = 'up';
    lastY = y;
    if (Date.now() < held) return;
    if (!compact) {
      if (dir === 'down' && y > ON_AT) { compact = true; peak = y; apply(); }
      return;
    }
    if (y > peak) peak = y;
    // Expand only after a real climb: the page's own scroll handling nudges scrollY by a few
    // pixels, and that must not read as "scrolling up".
    if (dir === 'up' && y < peak - OFF_UP) { compact = false; apply(); }
    else if (dirty) place();
  }

  // A chip (or the region switch) clicked while collapsed opens the full bar; the next
  // scroll after the hold closes it again.
  nav.addEventListener('click', function (e) {
    if (!compact || !e.target.closest) return;
    if (!e.target.closest('.sh-cat, .sh-region-btn')) return;
    held = Date.now() + HOLD;
    compact = false;
    apply();
  });

  // Region switch rebuilds the chips; resize/boot/back-navigation change which chip is active.
  new MutationObserver(function () { dirty = true; if (compact) place(); }).observe(track, { childList: true });
  window.addEventListener('resize', function () { dirty = true; if (compact) place(); });
  window.addEventListener('hashchange', function () { dirty = true; if (compact) place(); });
  window.addEventListener('scroll', onScroll, { passive: true });

  peak = window.scrollY;
  if (peak > ON_AT) { compact = true; apply(); }   // opened mid-page, or restored from bfcache
})();
