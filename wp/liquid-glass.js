/* SaralHelp Liquid Glass header behaviour (Variation 1: Floating Capsule Nav).
   Served from R2 at https://saralhelp.com/media/site/liquid-glass.v9.js (immutable; bump the version on every change). */
(function () {
  'use strict';
  var root = document.documentElement;
  var THEME_KEY = 'sh-lg-headers-theme';

  // Software rendering (no GPU / hardware acceleration off): WebGL exists only with a major performance caveat
  // or reports a CPU rasteriser. Tag <html> so CSS swaps the per-frame full-viewport backdrop blur for a
  // cached layer blur of the same radius. WebGL blocked entirely (privacy browsers) also takes the cheaper path.
  (function () {
    var soft = true;
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: true });
      if (gl) {
        var ext = gl.getExtension('WEBGL_debug_renderer_info');
        var name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
        soft = /swiftshader|llvmpipe|softpipe|lavapipe|basic render|basic display|warp|software/i.test(name);
        var lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
    } catch (e) {}
    if (soft) root.classList.add('sh-no-gpu');
  })();
  var PILLARS = [
    { key: 'news', label: 'News', url: 'https://saralhelp.com/news/' },
    { key: 'local', label: 'Local', url: 'https://saralhelp.com/local/' },
    { key: 'finance', label: 'Finance', url: 'https://saralhelp.com/finance/' },
    { key: 'schemes', label: 'Schemes', url: 'https://saralhelp.com/schemes/' },
    { key: 'education', label: 'Education', url: 'https://saralhelp.com/education/' },
    { key: 'travel', label: 'Travel', url: 'https://saralhelp.com/travel/' }
  ];
  var POLICIES = [
    { label: 'About', url: 'https://saralhelp.com/about/' },
    { label: 'Contact', url: 'https://saralhelp.com/contact/' },
    { label: 'Editorial Policy', url: 'https://saralhelp.com/editorial-policy/' },
    { label: 'Corrections', url: 'https://saralhelp.com/corrections/' },
    { label: 'Privacy Policy', url: 'https://saralhelp.com/privacy-policy-2/' },
    { label: 'Terms & Conditions', url: 'https://saralhelp.com/terms/' },
    { label: 'Disclaimer', url: 'https://saralhelp.com/disclaimer/' }
  ];
  function $(id) { return document.getElementById(id); }
  function qsa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  // Theme: saved choice, else system preference. Sets data-theme for CSS + both islands.
  try {
    var saved = localStorage.getItem(THEME_KEY);
    var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
    else if (!root.getAttribute('data-theme')) root.setAttribute('data-theme', sysDark ? 'dark' : 'light');
  } catch (e) { if (!root.getAttribute('data-theme')) root.setAttribute('data-theme', 'light'); }
  function syncTheme() {
    var dark = root.getAttribute('data-theme') === 'dark';
    qsa('[data-sh-theme-ic]').forEach(function (u) { u.setAttribute('href', dark ? '#sh-ic-sun' : '#sh-ic-moon'); });
    qsa('[data-sh-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
      b.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }
  function toggleTheme() {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    syncTheme();
  }
  syncTheme();
  qsa('[data-sh-theme]').forEach(function (b) { b.addEventListener('click', toggleTheme); });

  // Build pillar/policy links (same registry as the design source).
  var path = location.pathname.replace(/\/+$/, '') || '/';
  var activeKey = path === '/' ? 'news' : null;
  if (!activeKey) {
    PILLARS.forEach(function (p) {
      var u = p.url.replace('https://saralhelp.com', '').replace(/\/+$/, '');
      if (path === u) activeKey = p.key;
    });
  }
  function mkPillars() {
    return PILLARS.map(function (p) {
      var active = p.key === activeKey;
      return '<a href="' + p.url + '" data-pk="' + p.key + '"' + (active ? ' class="active" aria-current="page"' : '') + '>' + p.label + '</a>';
    }).join('');
  }
  function mkPolicies() {
    return POLICIES.map(function (p) { return '<a href="' + p.url + '">' + p.label + '</a>'; }).join('');
  }
  // Drawer keeps only About + Contact; the rest stay in the footer and the "More" popover.
  function mkDrawerPolicies() {
    return POLICIES.slice(0, 2).map(function (p) { return '<a href="' + p.url + '">' + p.label + '</a>'; }).join('');
  }
  var nav = $('shPrimaryNav');
  if (nav) nav.insertAdjacentHTML('beforeend', mkPillars());
  var drawerPillars = $('shDrawerPillars');
  if (drawerPillars) drawerPillars.innerHTML = mkPillars();
  var drawerPolicies = $('shDrawerPolicies');
  if (drawerPolicies) drawerPolicies.innerHTML = mkDrawerPolicies();
  qsa('[data-sh-pop]').forEach(function (el) { el.innerHTML = mkPolicies(); });

  // Sliding liquid-glass lens under the active pillar.
  var lens = $('shLens');
  var lensTm;
  function syncLens() {
    if (!nav || !lens) return;
    var act = nav.querySelector('a.active');
    clearTimeout(lensTm);
    if (!act || !act.offsetWidth) { lens.style.width = '0px'; lens.style.opacity = '0'; return; }
    lens.style.opacity = '1';
    lens.style.width = act.offsetWidth + 'px';
    lens.style.transform = 'translateX(' + act.offsetLeft + 'px)';
    // Land the lens exactly on the active link once the 320ms transition should be done;
    // guards against a stalled width transition (seen in headless Chromium).
    lensTm = setTimeout(function () {
      if (!act.offsetWidth) return;
      lens.style.transition = 'none';
      lens.style.width = act.offsetWidth + 'px';
      lens.style.transform = 'translateX(' + act.offsetLeft + 'px)';
      void lens.offsetWidth;
      lens.style.transition = '';
    }, 340);
  }
  syncLens();
  if (window.requestAnimationFrame) requestAnimationFrame(syncLens);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncLens);
  var resizeTm;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTm);
    resizeTm = setTimeout(syncLens, 60);
  });

  // Header shrink on scroll: compact while scrolled, restored at the top.
  var headerWrap = document.querySelector('.sh-lg-header');
  if (headerWrap) {
    var isShrunk = false;
    var scrollRaf = false;
    var applyScrollState = function () {
      scrollRaf = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      // Hysteresis stops flicker around the threshold.
      var next = isShrunk ? y > 16 : y > 40;
      if (next === isShrunk) return;
      isShrunk = next;
      headerWrap.classList.toggle('is-scrolled', isShrunk);
      document.body.classList.toggle('sh-head-shrink', isShrunk);
      syncLens();
      setTimeout(syncLens, 460); // after the 420ms size transition ends
    };
    window.addEventListener('scroll', function () {
      if (scrollRaf) return;
      scrollRaf = true;
      if (window.requestAnimationFrame) requestAnimationFrame(applyScrollState); else setTimeout(applyScrollState, 16);
    }, { passive: true });
    applyScrollState();
  }

  // "More" glass popover. Closed = inert, so its links are not invisible tab stops.
  function moreInert(wrap, on) {
    var pop = wrap && wrap.querySelector('[data-sh-pop]');
    if (pop && 'inert' in pop) pop.inert = on;
  }
  qsa('.more-wrap').forEach(function (w) { moreInert(w, !w.classList.contains('open')); });
  function closeMore() {
    qsa('.sh-lg-header .more-wrap.open').forEach(function (w) {
      w.classList.remove('open');
      moreInert(w, true);
      var b = w.querySelector('[data-sh-more]');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var trig = e.target.closest('[data-sh-more]');
    if (trig) {
      e.stopPropagation();
      var wrap = trig.closest('.more-wrap');
      var wasOpen = wrap.classList.contains('open');
      closeMore();
      if (!wasOpen) {
        wrap.classList.add('open');
        moreInert(wrap, false);
        trig.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    if (!e.target.closest('.more-wrap')) closeMore();
  });

  // Search spotlight: long conic-beam bar over a blurred backdrop (source: code (1).html).
  var searchBtn = document.querySelector('[data-sh-search]');
  var searchScrim = $('shSearchScrim');
  var searchLayer = $('shSearchLayer');
  var searchInput = $('shSearchInput');
  var searchCloseBtn = $('shSearchClose');
  var searchHeader = document.querySelector('.sh-lg-header');
  var PLACEHOLDER_LONG = 'Search news, schemes, banks, tax tools...';
  var PLACEHOLDER_SHORT = 'Search SaralHelp...';
  function syncSearchPlaceholder() {
    if (!searchInput) return;
    searchInput.setAttribute('placeholder', window.innerWidth < 720 ? PLACEHOLDER_SHORT : PLACEHOLDER_LONG);
  }
  syncSearchPlaceholder();
  window.addEventListener('resize', syncSearchPlaceholder);
  // Modal search spotlight: the page behind goes inert and Tab stays inside the layer.
  var searchInert = [];
  function searchModalInert(on) {
    if (!('inert' in document.documentElement)) return;
    if (on) {
      searchInert = [];
      Array.prototype.forEach.call(document.body.children, function (c) {
        if (c === searchLayer || c === searchScrim || c.contains(searchLayer) || c.contains(searchScrim)) return;
        if (!c.inert) { c.inert = true; searchInert.push(c); }
      });
    } else {
      searchInert.forEach(function (c) { c.inert = false; });
      searchInert = [];
    }
  }
  function trapSearchFocus(e) {
    if (e.key !== 'Tab' || !searchLayer || searchLayer.hidden) return;
    var f = searchLayer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!searchLayer.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  }
  function openSearch() {
    if (!searchLayer) return;
    closeMore();
    searchLayer.hidden = false;
    if (searchScrim) searchScrim.hidden = false;
    document.body.classList.add('sh-search-open');
    // Compensate the scrollbar that overflow:hidden removes, so the page does not shift.
    var sbw = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.paddingRight = sbw > 0 ? sbw + 'px' : '';
    if (searchHeader && 'inert' in searchHeader) searchHeader.inert = true;
    searchModalInert(true);
    document.addEventListener('keydown', trapSearchFocus, true);
    if (searchBtn) searchBtn.setAttribute('aria-expanded', 'true');
    if (searchInput) searchInput.focus();
    probeSlow();
  }
  // Self-heal for devices the WebGL check missed (masked renderer string, throttled CPU): if the spotlight still runs
  // slow after its 240ms open animation, switch this page view to the cached-blur path (html.sh-no-gpu).
  var slowChecked = false;
  function probeSlow() {
    if (slowChecked || !window.requestAnimationFrame || root.classList.contains('sh-no-gpu')) return;
    slowChecked = true;
    var prev = 0, start = 0, slow = 0, n = 0;
    var tick = function (t) {
      if (!start) start = t;
      if (t - start < 300) { prev = t; window.requestAnimationFrame(tick); return; }
      if (prev) { n++; if (t - prev > 28) slow++; }
      prev = t;
      if (n < 12) { window.requestAnimationFrame(tick); return; }
      if (!document.hidden && slow >= 9) root.classList.add('sh-no-gpu');
    };
    window.requestAnimationFrame(tick);
  }
  function closeSearch(restoreFocus) {
    if (!searchLayer || searchLayer.hidden) return;
    searchLayer.hidden = true;
    if (searchScrim) searchScrim.hidden = true;
    document.body.classList.remove('sh-search-open');
    document.body.style.paddingRight = '';
    document.removeEventListener('keydown', trapSearchFocus, true);
    searchModalInert(false);
    if (searchHeader && 'inert' in searchHeader) searchHeader.inert = false;
    if (searchBtn) {
      searchBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) searchBtn.focus();
    }
  }
  if (searchBtn && searchLayer) {
    searchBtn.addEventListener('click', function () {
      if (searchLayer.hidden) openSearch(); else closeSearch(true);
    });
  }
  if (searchScrim) searchScrim.addEventListener('click', function () { closeSearch(true); });
  if (searchCloseBtn) searchCloseBtn.addEventListener('click', function () { closeSearch(true); });

  // Sign in pill (Google / GitHub icons): auth is not enabled yet — honest toast.
  var toastEl = $('shToast');
  var toastTm;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTm);
    toastTm = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  qsa('[data-sh-signin]').forEach(function (b) {
    b.addEventListener('click', function () { showToast('Reader sign-in is coming soon.'); });
  });

  // Emergency pill: rolls through 112 (all-in-one), 100 (police), 108 (ambulance); tapping dials the number shown.
  var EMG_ORDER = ['112', '100', '108'];
  var emgStep = 0, emgTimer = null, emgPaused = false;
  var emgPills = qsa('[data-sh-emg]');
  var emgStill = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function emgApply(animate) {
    var num = EMG_ORDER[emgStep];
    emgPills.forEach(function (pill) {
      pill.setAttribute('href', 'tel:' + num);
      var wrap = pill.querySelector('[data-sh-emg-wrap]');
      var cur = wrap && wrap.querySelector('.emg-num.cur');
      if (!cur || cur.textContent === num) return;
      if (!animate) { cur.textContent = num; return; }
      var next = document.createElement('span');
      next.className = 'emg-num enter';
      next.textContent = num;
      wrap.appendChild(next);
      void next.offsetWidth; // commit the enter state so the glide transitions
      next.classList.remove('enter');
      next.classList.add('cur');
      cur.classList.remove('cur');
      cur.classList.add('leave');
      setTimeout(function () { if (cur.parentNode) cur.parentNode.removeChild(cur); }, 420);
    });
  }
  function emgStart() {
    if (emgStill || emgTimer || !emgPills.length) return;
    emgTimer = setInterval(function () {
      if (emgPaused) return;
      // Keep the blurred layer still while the no-GPU spotlight is open (rolling text would re-invalidate it every frame).
      if (root.classList.contains('sh-no-gpu') && document.body.classList.contains('sh-search-open')) return;
      emgStep = (emgStep + 1) % EMG_ORDER.length;
      emgApply(true);
    }, 2600);
  }
  if (emgPills.length) {
    emgPills.forEach(function (pill) {
      pill.addEventListener('pointerenter', function () { emgPaused = true; });
      pill.addEventListener('pointerleave', function () { emgPaused = false; });
      pill.addEventListener('focusin', function () { emgPaused = true; });
      pill.addEventListener('focusout', function () { emgPaused = false; });
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { clearInterval(emgTimer); emgTimer = null; } else emgStart();
    });
    emgApply(false);
    emgStart();
  }

  // Mobile drawer.
  // Server-markup self-heal: the FSE template still ships legacy <aside> + div groups; normalize client-side.
  (function () {
    var d = document.getElementById('shMobileDrawer');
    if (d && d.tagName !== 'DIV') {
      var n = document.createElement('div');
      for (var i = 0; i < d.attributes.length; i++) n.setAttribute(d.attributes[i].name, d.attributes[i].value);
      while (d.firstChild) n.appendChild(d.firstChild);
      d.parentNode.replaceChild(n, d);
    }
    ['shDrawerPillars', 'shDrawerPolicies'].forEach(function (id, k) {
      var el = document.getElementById(id);
      if (el && el.tagName !== 'NAV') {
        var nav = document.createElement('nav');
        nav.id = id;
        nav.setAttribute('aria-label', k ? 'About and policies' : 'Site sections');
        while (el.firstChild) nav.appendChild(el.firstChild);
        el.parentNode.replaceChild(nav, el);
      }
    });
    // Group headings ("Quick actions", "Pillars", "About & Policies") are gone: the navs are labelled.
    Array.prototype.slice.call(document.querySelectorAll('#shMobileDrawer .drawer-grp > h1, #shMobileDrawer .drawer-grp > h2, #shMobileDrawer .drawer-grp > h3, #shMobileDrawer .drawer-grp > h4')).forEach(function (h) { h.remove(); });
  })();
  var drawer = $('shMobileDrawer');
  var scrim = $('shDrawerScrim');
  var openBtn = document.querySelector('[data-sh-open-drawer]');
  var closeBtn = $('shCloseDrawer');
  // Fluent dialog pattern: keep Tab focus inside the drawer while it is open.
  function trapFocus(e) {
    if (e.key !== 'Tab' || !drawer) return;
    var f = drawer.querySelectorAll('a[href], button:not([disabled])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!drawer.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  }
  function setDrawer(open, restoreFocus) {
    if (!drawer) return;
    drawer.classList.toggle('show', open);
    if (scrim) scrim.classList.toggle('show', open);
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    if ('inert' in drawer) drawer.inert = !open;
    if (openBtn) openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('sh-drawer-open', open);
    document.removeEventListener('keydown', trapFocus, true);
    if (open) { document.addEventListener('keydown', trapFocus, true); requestAnimationFrame(function () { if (closeBtn) closeBtn.focus(); }); setTimeout(function () { if (drawer.classList.contains('show') && !drawer.contains(document.activeElement) && closeBtn) closeBtn.focus(); }, 80); }
    else if (restoreFocus && openBtn) openBtn.focus();
  }
  if (drawer) {
    drawer.setAttribute('aria-hidden', 'true');
    if ('inert' in drawer) drawer.inert = true;
  }
  if (openBtn) openBtn.addEventListener('click', function () { setDrawer(true); });
  if (closeBtn) closeBtn.addEventListener('click', function () { setDrawer(false, true); });
  if (scrim) scrim.addEventListener('click', function () { setDrawer(false, true); });
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) setDrawer(false, false);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var drawerOpen = drawer && drawer.classList.contains('show');
    if (drawerOpen) setDrawer(false, true);
    closeMore();
    if (searchLayer && !searchLayer.hidden) closeSearch(true);
  });

  /* Masthead search: while the field is in use, lift the pill onto <body> into a fixed host that
     repeats its box, so the veil above the page can blur the whole page (masthead card included)
     and the pill still floats crisp on top. The host carries .sh-masthead so the pill keeps its
     section styling. Lifting starts on pointerdown, before focus, so the move never blurs the
     field mid-open. Delegated because this file loads in <head>, before the masthead exists. */
  var srWrap = null, srHost = null, srHolder = null, srVeil = null, srBound = null, srLifting = false;
  var asSearch = function (t) { return t && t.closest ? t.closest('.sh-masthead .search-wrap') : null; };
  /* Closing is the section's job (aria, inert, /local/'s portalled panel); every section's script
     closes on a document click outside the wrap, so hand it one. Without this, /local/ kept its
     open state and the pill stayed at 1.5x after the lift was dropped. */
  var dismiss = function () {
    if (srWrap && srWrap.classList.contains('open')) {
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      if (srWrap.classList.contains('open')) {
        srWrap.classList.remove('open');
        document.body.classList.remove('sh-loc-search-open');
      }
    }
    dropSearch();
    var inp = srWrap && srWrap.querySelector('input');
    if (inp && document.activeElement === inp) inp.blur();
  };
  var liftSearch = function () {
    if (srHost || srLifting || !srWrap.parentNode || (srWrap.closest && srWrap.closest('.sh-search-lift'))) return;
    srLifting = true;
    var r = srWrap.getBoundingClientRect();
    srHolder = document.createComment('search');
    srWrap.parentNode.insertBefore(srHolder, srWrap);
    srVeil = document.createElement('div');
    srVeil.className = 'sh-search-veil';
    /* pointerdown covers mouse, touch and pen; stopping it also stops a tap leaking to the page. */
    srVeil.addEventListener('pointerdown', function (e) { e.preventDefault(); dismiss(); });
    srHost = document.createElement('div');
    srHost.className = 'sh-masthead sh-search-lift';
    srHost.style.left = r.left + 'px';
    srHost.style.top = r.top + 'px';
    srHost.style.width = r.width + 'px';
    srHost.appendChild(srWrap);
    document.body.appendChild(srVeil);
    document.body.appendChild(srHost);
    document.documentElement.classList.add('sh-search-lift');
    /* /local/ portals its panel to <body> and centres it on this value. */
    document.documentElement.style.setProperty('--sh-sr-cx', (r.left + r.width / 2) + 'px');
    /* the move above fires a synchronous focusout -> dismiss()/dropSearch() null the state mid-lift (v20 crash); ignore it until the lift is done */
    srLifting = false;
  };
  var dropSearch = function () {
    if (!srHost || srLifting) return;
    /* Clear the state first: moving a focused node fires focusout synchronously, which re-enters. */
    var host = srHost, holder = srHolder, veil = srVeil;
    srHost = srHolder = srVeil = null;
    document.documentElement.classList.remove('sh-search-lift');
    document.documentElement.style.removeProperty('--sh-sr-cx');
    if (holder.parentNode) { holder.parentNode.insertBefore(srWrap, holder); holder.remove(); }
    else { var v2t = document.querySelector('.sh-masthead:not(.sh-search-lift) .v2-top'); if (v2t) v2t.appendChild(srWrap); }
    host.remove();
    veil.remove();
  };
  var bindSearch = function (w) {
    srWrap = w;
    if (srBound === w) return;
    srBound = w;
    /* Esc closes the section's panel without moving focus; put the pill back on the page then. */
    new MutationObserver(function () {
      if (srHost && !w.classList.contains('open')) dropSearch();
    }).observe(w, { attributes: true, attributeFilter: ['class'] });
  };
  document.addEventListener('pointerdown', function (e) {
    var w = asSearch(e.target);
    if (w) { bindSearch(w); liftSearch(); }
  }, true);
  document.addEventListener('focusin', function (e) {
    var w = asSearch(e.target);
    if (w) { bindSearch(w); liftSearch(); }
  });
  document.addEventListener('focusout', function (e) {
    if (!srHost || srLifting) return;
    /* Moving into the portalled suggestion panel is not a dismissal. */
    if (srHost.contains(e.relatedTarget) || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.sr-dropdown'))) return;
    dismiss();
  });

  /* Header nav hover glow: port of the category bar's springy slide (user request, all pages). */
  (function navGlow() {
    var nav = document.querySelector('.sh-lg .v1-nav');
    if (!nav || nav.querySelector('.v1-glow')) return;
    var glow = document.createElement('span');
    glow.className = 'v1-glow';
    glow.setAttribute('aria-hidden', 'true');
    nav.insertBefore(glow, nav.firstChild);
    var cur = null;
    function place(el) {
      cur = el || null;
      if (!el) { glow.classList.remove('is-on'); return; }
      var nr = nav.getBoundingClientRect(), r = el.getBoundingClientRect();
      glow.style.width = r.width + 'px';
      glow.style.transform = 'translateX(' + (r.left - nr.left - 3).toFixed(1) + 'px)';
      glow.classList.add('is-on');
    }
    function home() { place(nav.querySelector('a.active')); }
    Array.prototype.slice.call(nav.querySelectorAll('a')).forEach(function (a) {
      a.addEventListener('mouseenter', function () { place(a); });
      a.addEventListener('focus', function () { place(a); });
    });
    nav.addEventListener('mouseleave', home);
    nav.addEventListener('focusout', function (e) { if (!nav.contains(e.relatedTarget)) home(); });
    var raf = 0;
    function reflow() {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; if (cur) place(cur); });
    }
    addEventListener('resize', reflow);
    addEventListener('scroll', reflow, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reflow);
    home();
  })();
})();
