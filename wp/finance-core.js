/* SaralHelp Finance core helpers (vanilla JS, no dependencies).
   Source: wp/finance-core.js. Deploy to R2 as media/site/finance-core.vN.js.
   Shared: INR formatting, animated counters, toasts, carousel arrows + edge fades, glass drawer/modal
   with focus return + Escape, copy-to-clipboard, downloads, logo hydration. */
(function (root) {
  'use strict';
  var doc = root.document;
  var reduce = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function inr(n, decimals) {
    if (!isFinite(n)) return '—';
    var d = decimals == null ? 0 : decimals;
    try {
      return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
    } catch (e) { return '₹' + Math.round(n); }
  }
  function pct(n, d) { return isFinite(n) ? Number(n).toFixed(d == null ? 2 : d) + '%' : '—'; }
  function num(v, fallback) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : (fallback || 0); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function debounce(fn, ms) {
    var t = 0; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms || 120); };
  }
  function toast(msg) {
    var el = doc.getElementById('abToast');
    if (!el) { el = doc.createElement('div'); el.id = 'abToast'; el.className = 'ab-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); doc.body.appendChild(el); }
    el.textContent = msg; el.classList.add('is-on');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('is-on'); }, 2400);
  }
  function animateNumber(el, to, fmt, ms) {
    if (!el) return;
    var from = parseFloat(el.getAttribute('data-val'));
    if (!isFinite(from)) from = 0;
    el.setAttribute('data-val', String(to));
    if (reduce.matches || ms === 0) { el.textContent = fmt(to); return; }
    var dur = ms || 420, start = null, token = (el._anim || 0) + 1; el._anim = token;
    function frame(ts) {
      if (el._anim !== token) return;
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function fetchJSON(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function download(filename, mime, content) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = doc.createElement('a');
    a.href = url; a.download = filename; doc.body.appendChild(a); a.click();
    setTimeout(function () { doc.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { toast('Copied ' + text); }, fallback);
    }
    fallback();
    function fallback() {
      try {
        var ta = doc.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        doc.body.appendChild(ta); ta.select(); doc.execCommand('copy'); doc.body.removeChild(ta); toast('Copied ' + text);
      } catch (e) { toast('Copy failed — select and copy manually'); }
    }
  }

  /* Carousels: arrows scroll one card, edge fade masks follow scroll position. Native touch-drag via overflow scrolling. */
  function initCarousels(scope) {
    Array.prototype.forEach.call((scope || doc).querySelectorAll('.ab-rail-wrap'), function (wrap) {
      if (wrap._railInit) return; wrap._railInit = true;
      var rail = wrap.querySelector('.ab-rail');
      if (!rail) return;
      // Keyboard-scrollable region (axe: scrollable-region-focusable)
      if (!rail.hasAttribute('tabindex')) rail.tabIndex = 0;
      if (!rail.hasAttribute('role')) rail.setAttribute('role', 'region');
      if (!rail.hasAttribute('aria-label')) {
        var names = { lnSchemes: 'Quick-pick loan schemes', fdHighlights: 'Top yield picks', ccFeatured: 'Featured credit cards', dirPillars: 'Five banking pillars' };
        rail.setAttribute('aria-label', names[rail.id] || wrap.getAttribute('data-label') || 'Scrollable cards');
      }
      var prev = wrap.querySelector('.ab-rail-btn.prev'), next = wrap.querySelector('.ab-rail-btn.next');
      function update() {
        var max = rail.scrollWidth - rail.clientWidth - 2;
        var l = rail.scrollLeft > 4, r = rail.scrollLeft < max;
        wrap.classList.toggle('has-fade-l', l);
        wrap.classList.toggle('has-fade-r', r && max > 4);
        if (prev) prev.disabled = !l;
        if (next) next.disabled = !r;
      }
      function step(dir) {
        var card = rail.querySelector(':scope > *');
        var w = card ? card.getBoundingClientRect().width + 14 : 280;
        rail.scrollBy({ left: dir * w, behavior: reduce.matches ? 'auto' : 'smooth' });
      }
      if (prev) prev.addEventListener('click', function () { step(-1); });
      if (next) next.addEventListener('click', function () { step(1); });
      rail.addEventListener('scroll', function () { clearTimeout(rail._st); rail._st = setTimeout(update, 60); }, { passive: true });
      root.addEventListener('resize', debounce(update, 150));
      // desktop mouse drag-to-scroll (touch devices already drag natively)
      var down = false, sx = 0, sl = 0, moved = false;
      rail.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft; });
      rail.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx; if (Math.abs(dx) > 4) { moved = true; rail.scrollLeft = sl - dx; } });
      function up() { down = false; }
      rail.addEventListener('pointerup', up); rail.addEventListener('pointerleave', up); rail.addEventListener('pointercancel', up);
      rail.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
      update(); setTimeout(update, 80); setTimeout(update, 600);
      wrap._railUpdate = update;
    });
  }

  /* Overlays: one shared scrim + drawer + modal, mounted inside the .ab root so tokens apply. */
  var overlay = null, lastFocus = null, activeKind = null;
  function ensureOverlay(scope) {
    if (overlay && overlay.host === scope) return overlay;
    if (overlay) overlay.detach();
    var scrim = doc.createElement('div'); scrim.className = 'ab-scrim'; scrim.setAttribute('aria-hidden', 'true');
    var drawer = doc.createElement('aside'); drawer.className = 'ab-drawer'; drawer.id = 'abDrawer';
    drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-labelledby', 'abDrawerTitle'); drawer.tabIndex = -1;
    var modal = doc.createElement('div'); modal.className = 'ab-modal'; modal.id = 'abModal';
    modal.innerHTML = '<div class="ab-modal-panel" role="dialog" aria-modal="true" aria-labelledby="abModalTitle" tabindex="-1"></div>';
    scope.appendChild(scrim); scope.appendChild(drawer); scope.appendChild(modal);
    scrim.addEventListener('click', closeOverlay);
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); closeOverlay(); return; }
      if (e.key === 'Tab') {
        var host = activeKind === 'drawer' ? drawer : (activeKind === 'modal' ? modal.querySelector('.ab-modal-panel') : null);
        if (!host) return;
        var f = Array.prototype.filter.call(host.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), function (el) { return !el.disabled && el.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    doc.addEventListener('keydown', onKey);
    overlay = {
      host: scope, scrim: scrim, drawer: drawer, modal: modal,
      detach: function () { doc.removeEventListener('keydown', onKey); [scrim, drawer, modal].forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); }
    };
    return overlay;
  }
  function openOverlay(kind, scope, html) {
    var o = ensureOverlay(scope || doc.querySelector('.ab'));
    lastFocus = doc.activeElement;
    if (kind === 'drawer') {
      o.drawer.innerHTML = html;
      o.modal.classList.remove('is-open');
      o.drawer.classList.add('is-open');
      activeKind = 'drawer';
      setTimeout(function () { o.drawer.focus(); }, 40);
    } else {
      var panel = o.modal.querySelector('.ab-modal-panel');
      panel.innerHTML = html;
      o.drawer.classList.remove('is-open');
      o.modal.classList.add('is-open');
      activeKind = 'modal';
      setTimeout(function () { panel.focus(); }, 40);
    }
    o.scrim.classList.add('is-open');
    doc.documentElement.style.overflow = 'hidden';
    if (root.SHCore && root.SHCore.initCarousels) root.SHCore.initCarousels(o.drawer);
    if (root.BankLogo && root.BankLogo.hydrate) root.BankLogo.hydrate(o.drawer);
    return o;
  }
  function closeOverlay() {
    if (!overlay || !activeKind) return;
    overlay.scrim.classList.remove('is-open');
    overlay.drawer.classList.remove('is-open');
    overlay.modal.classList.remove('is-open');
    doc.documentElement.style.overflow = '';
    activeKind = null;
    // clear content: a hidden-but-populated drawer leaves focusable off-screen DOM behind
    overlay.drawer.innerHTML = '';
    var mp = overlay.modal.querySelector('.ab-modal-panel'); if (mp) mp.innerHTML = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  function openDrawer(scope, html) { return openOverlay('drawer', scope, html); }
  function openModal(scope, html) { return openOverlay('modal', scope, html); }
  function drawerShell(title, inner, subtitle) {
    return '<div class="ab-drawer-head"><div><span class="ab-kicker" style="margin:0 0 4px;display:block">' + esc(subtitle || 'SaralHelp Banking') + '</span><h3 id="abDrawerTitle">' + esc(title) + '</h3></div><button class="ab-iconbtn" type="button" data-ab-close aria-label="Close panel">✕</button></div><div class="ab-drawer-body">' + inner + '</div>';
  }
  function modalShell(title, inner) {
    return '<div class="ab-modal-head"><h3 id="abModalTitle">' + esc(title) + '</h3><button class="ab-iconbtn" type="button" data-ab-close aria-label="Close dialog">✕</button></div>' + inner;
  }
  function wireCloseButtons(scope) {
    Array.prototype.forEach.call((scope || doc).querySelectorAll('[data-ab-close]'), function (b) {
      if (b._abClose) return; b._abClose = true;
      b.addEventListener('click', function (e) { e.preventDefault(); closeOverlay(); });
    });
  }

  var themeFns = [], themeObs = null;
  function onThemeChange(fn) {
    themeFns.push(fn);
    if (!themeObs && root.MutationObserver && doc.documentElement) {
      themeObs = new MutationObserver(function () { themeFns.forEach(function (f) { try { f(); } catch (e) {} }); });
      themeObs.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  root.SHCore = {
    esc: esc, inr: inr, pct: pct, num: num, clamp: clamp, debounce: debounce, toast: toast,
    animateNumber: animateNumber, fetchJSON: fetchJSON, download: download, copyText: copyText,
    initCarousels: initCarousels, openDrawer: openDrawer, openModal: openModal, closeOverlay: closeOverlay,
    drawerShell: drawerShell, modalShell: modalShell, wireCloseButtons: wireCloseButtons, reduce: reduce,
    onThemeChange: onThemeChange,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SHCore;
})(typeof window !== 'undefined' ? window : globalThis);
