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
  // Nimbus "Waterline" nav items (see initNvNav below): labels only (icons removed on the owner's request, 2026-12-28).
  function mkNvItems() {
    return PILLARS.map(function (p) {
      var active = p.key === activeKey;
      return '<a class="nv-item" href="' + p.url + '" data-pk="' + p.key + '"' + (active ? ' aria-current="page"' : '') + '><span class="nv-label">' + p.label + '</span></a>';
    }).join('');
  }
  function mkPolicies() {
    return POLICIES.map(function (p) { return '<a href="' + p.url + '">' + p.label + '</a>'; }).join('');
  }
  // Drawer keeps only About + Contact; the rest stay in the footer and the "More" popover.
  function mkDrawerPolicies() {
    return POLICIES.slice(0, 2).map(function (p) { return '<a href="' + p.url + '">' + p.label + '</a>'; }).join('');
  }
  // Primary nav: Nimbus "Waterline" items (icon + label, water-drop indicator); the drawer keeps plain links.
  var nav = $('shPrimaryNav');
  var nvCtl = null;
  if (nav) {
    nav.innerHTML = mkNvItems();
    var nvHost = nav.closest ? nav.closest('.v1-capsule') : null;
    if (nvHost) nvCtl = initNvNav(nav, nvHost);
  }
  function nvRefresh() { if (nvCtl) nvCtl.refresh(); }
  var drawerPillars = $('shDrawerPillars');
  if (drawerPillars) drawerPillars.innerHTML = mkPillars();
  var drawerPolicies = $('shDrawerPolicies');
  if (drawerPolicies) drawerPolicies.innerHTML = mkDrawerPolicies();
  qsa('[data-sh-pop]').forEach(function (el) { el.innerHTML = mkPolicies(); });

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
      nvRefresh();
      setTimeout(nvRefresh, 460); // after the 420ms size transition ends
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
  // Keep the modal outside <body> so page-level transforms cannot trap its fixed position.
  if (searchLayer && searchLayer.parentElement !== document.documentElement) document.documentElement.appendChild(searchLayer);
  if (searchScrim && searchScrim.parentElement !== document.documentElement) document.documentElement.appendChild(searchScrim);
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
    if (searchInput) { try { searchInput.focus({ preventScroll: true }); } catch (e) { searchInput.focus(); } }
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

  // Sign in (circular Google / GitHub buttons in the header + drawer): auth is not enabled yet - honest toast.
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
    b.addEventListener('click', function () {
      var p = b.getAttribute('data-sh-auth');
      showToast(p === 'github' ? 'GitHub sign-in is coming soon.' : (p === 'google' ? 'Google sign-in is coming soon.' : 'Reader sign-in is coming soon.'));
    });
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

  /* ===== Nimbus UI "Waterline" nav - vanilla port for the SaralHelp header =====
     Source: Nimbus UI - Liquid Navbar "Waterline" by Guglielmo Giannattasio, MIT licence
     (https://21st.dev/@gughigug/components/liquid-glass-navbar). The React wrapper is gone;
     the shader, two-body drop physics, droplet split, ripples and focus keeping are the component's
     own, re-hosted on the header capsule (.nv-capsule in liquid-glass.css). Nav labels only (no icons). */
  function initNvNav(navEl, hostEl) {
    var PAD = 14;
    var NV_VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    var NV_FRAG = `precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform float uTime;uniform vec4 uPill;
uniform vec4 uBlob[6];uniform float uSy[6];uniform vec4 uRip[6];uniform vec3 uMouse;uniform float uDark;uniform float uAmb;
float sdRB(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float sdCap(vec2 p,vec4 B,float sy){p-=B.xy;p.y/=sy;p.x=max(abs(p.x)-B.z,0.);return(length(p)-B.w)*min(1.,sy);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float dropD(vec2 p){float d=1e4;for(int i=0;i<6;i++){if(uBlob[i].w>.5){d=smin(d,sdCap(p,uBlob[i],uSy[i]),13.);}}return d;}
float pillD(vec2 p){vec2 h=uPill.zw*.5;return sdRB(p-uPill.xy-h,h,h.y);}
float lens(float d,float w){float t=clamp(-d/w,0.,1.);return sqrt(1.-(1.-t)*(1.-t));}
float waves(vec2 p){float w=0.;
 for(int i=0;i<6;i++){vec4 R=uRip[i];if(R.w>0.){float x=length(p-R.xy)-R.z*240.;w+=R.w*exp(-R.z*1.7)*sin(x*.3)*exp(-x*x/700.);}}
 vec2 m=p-uMouse.xy;w+=uMouse.z*3.6*exp(-dot(m,m)/1000.);
 w+=uAmb*(sin(p.x*.05+uTime*1.2)*.45+sin(p.x*.13-uTime*.85+p.y*.2)*.25);return w;}
float H(vec2 p){float dp=pillD(p);return lens(dp,uPill.w*.36)*2.4+lens(dropD(p),11.)*7.5+waves(p)*smoothstep(0.,7.,-dp);}
float caus(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.1+t),cos(q.x*1.3-t*.7))*.6;c+=1./(1.+16.*abs(sin(q.x)*sin(q.y)));}return c/3.;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
 float dp=pillD(p);float dd=dropD(p);
 float h0=H(p);vec3 n=normalize(vec3(h0-H(p+vec2(1.,0.)),h0-H(p+vec2(0.,1.)),1.));
 vec3 V=vec3(0.,0.,1.);
 float spec=pow(max(dot(reflect(-normalize(vec3(-.45,-.8,.85)),n),V),0.),70.);
 float spec2=pow(max(dot(reflect(-normalize(vec3(.6,.75,.7)),n),V),0.),22.)*.3;
 float fres=clamp((1.-n.z)*4.,0.,1.);
 vec3 irid=.5+.5*cos(6.2831*(vec3(0.,.33,.67)+fres*.85+p.x*.0028+uTime*.035));
 float pm=smoothstep(1.,-1.,dp);float dm=smoothstep(1.,-1.,dd)*smoothstep(1.,-2.,dp);
 float sh=smoothstep(9.,-9.,dropD(p-vec2(0.,5.)))*(1.-dm)*pm*(.11+.07*uDark);
 vec3 c=vec3(0.,.14,.36)*sh;float a=sh;
 float pa=clamp(pm*(fres*.5+spec*.9+spec2),0.,1.);
 c=mix(vec3(1.),irid,.5*fres)*pa+c*(1.-pa);a=pa+a*(1.-pa);
 float th=lens(dd,11.);
 float cs=caus((p+n.xy*th*18.)*.085,uTime*.9);
 vec3 tint=mix(vec3(.80,.95,1.),vec3(.55,.82,1.),uDark);
 float rim=dm*(1.-smoothstep(0.,8.,-dd));
 float cres=dm*smoothstep(.12,.55,dot(n.xy,normalize(vec2(.55,.85))))*smoothstep(0.,3.,-dd);
 float body=.5+.5*clamp(-n.y*3.,-1.,1.);
 float da=dm*(.26+.14*body)*(1.-.35*uDark);vec3 dc=mix(tint,vec3(1.),body*.6);
 float la=rim*.22;vec3 lc=mix(vec3(0.,.42,.78),vec3(.1,.55,.95),uDark);dc=lc*la+dc*da*(1.-la);da=la+da*(1.-la);
 la=clamp(cres*.7+smoothstep(.6,1.,cs)*.28*th*dm,0.,1.);dc=vec3(1.)*la+dc*(1.-la);da=la+da*(1.-la);
 la=clamp(dm*(spec*1.2+spec2*.5),0.,1.);dc=vec3(1.)*la+dc*(1.-la);da=la+da*(1.-la);
 la=dm*smoothstep(-2.,0.,dd)*.4;dc=mix(vec3(1.),irid,.35)*la+dc*(1.-la);da=la+da*(1.-la);
 c=dc+c*(1.-da);a=da+a*(1.-da);
 gl_FragColor=vec4(c,a);
}`;

    // Host = the header capsule. Markup is shipped in snippet 31; this covers older cached markup too.
    navEl.classList.add('nv-nav');
    navEl.classList.remove('v1-nav');
    hostEl.classList.add('nv-capsule');
    if (!hostEl.querySelector('.nv-glass')) {
      var gloss = document.createElement('span'); gloss.className = 'nv-glass'; gloss.setAttribute('aria-hidden', 'true');
      hostEl.insertBefore(gloss, hostEl.firstChild);
    }
    /* v27 (owner 2026-12-29): the coloured water pill is gone - keep the capsule glass, skip the water layer entirely
       (no canvas sizing, no shader, no drop physics, no RAF loop; CSS v61 hides the markup's canvas/drop spans). */
    return { refresh: function () {} };
    var canvas = hostEl.querySelector('.nv-water');
    if (!canvas) { canvas = document.createElement('canvas'); canvas.className = 'nv-water'; canvas.id = 'shNvWater'; canvas.setAttribute('aria-hidden', 'true'); hostEl.insertBefore(canvas, hostEl.querySelector('.v1-left')); }
    var dropEl = hostEl.querySelector('.nv-drop');
    if (!dropEl) { dropEl = document.createElement('span'); dropEl.className = 'nv-drop'; dropEl.id = 'shNvDrop'; dropEl.setAttribute('aria-hidden', 'true'); hostEl.insertBefore(dropEl, hostEl.querySelector('.v1-left')); }

    var st = {
      a: { x: 0, v: 0 }, b: { x: 0, v: 0 }, sy: { s: 1, v: 0 }, lead: 0, lagFrom: 0,
      sats: [], rips: [], t: { x: 0, cy: 0, q: 0, r: 21 }, q: 0,
      mouse: { x: 0, y: 0, s: 0, on: false }, moving: false, split: false, ready: false,
      w: 0, h: 0, visible: false, on: false, onPrev: false, reduce: false,
      raf: 0, last: 0, time: 0, glc: null, glTried: false, target: -1
    };
    var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    st.reduce = !!(mqReduce && mqReduce.matches);
    var lastPointer = 'mouse';
    var navTimer = 0;

    function isDark() { return root.getAttribute('data-theme') === 'dark'; }
    function list() { return Array.prototype.slice.call(navEl.querySelectorAll('.nv-item')); }
    function activeIndexOf(l) { for (var i = 0; i < l.length; i++) { if (l[i].getAttribute('aria-current') === 'page') return i; } return 0; }

    function initGL(cv) {
      var gl = null;
      try { gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); } catch (e) {}
      if (!gl) return null;
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
      var vs = sh(gl.VERTEX_SHADER, NV_VERT), fs = sh(gl.FRAGMENT_SHADER, NV_FRAG);
      if (!vs || !fs) return null;
      var p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      gl.useProgram(p);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      var u = {};
      ['uRes', 'uDpr', 'uTime', 'uPill', 'uBlob', 'uSy', 'uRip', 'uMouse', 'uDark', 'uAmb'].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
      return { gl: gl, u: u };
    }

    function draw() {
      var s = st, T = s.t;
      var sep = Math.abs(s.a.x - s.b.x);
      var thin = Math.min(sep / (2 * (s.q + T.r) || 1), 1);
      var r = T.r * (1 - 0.3 * thin);
      if (s.glc) {
        var g = s.glc.gl, u = s.glc.u;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight);
        g.uniform2f(u.uRes, s.w + PAD * 2, s.h + PAD * 2);
        g.uniform1f(u.uDpr, dpr);
        g.uniform1f(u.uTime, s.time);
        g.uniform4f(u.uPill, PAD, PAD, s.w, s.h);
        var blobs = new Float32Array(24), sy = new Float32Array([1, 1, 1, 1, 1, 1]);
        sy[0] = sy[1] = s.sy.s;
        var head = s.lead === 0 ? s.a : s.b, tail = s.lead === 0 ? s.b : s.a;
        blobs.set([head.x, T.cy, s.q * (1 - 0.25 * thin), T.r * (1 - 0.12 * thin), tail.x, T.cy, s.q * (1 - 0.8 * thin), T.r * (1 - 0.5 * thin)], 0);
        s.sats.slice(0, 4).forEach(function (d, i) { blobs.set([d.x, d.y, 0, d.r], 8 + i * 4); });
        g.uniform4fv(u.uBlob, blobs);
        g.uniform1fv(u.uSy, sy);
        var rips = new Float32Array(24);
        s.rips.slice(-6).forEach(function (p, i) { rips.set([p.x, p.y, p.age, p.amp], i * 4); });
        g.uniform4fv(u.uRip, rips);
        g.uniform3f(u.uMouse, s.mouse.x, s.mouse.y, s.mouse.s);
        g.uniform1f(u.uDark, isDark() ? 1 : 0);
        g.uniform1f(u.uAmb, s.reduce ? 0 : 1);
        g.clearColor(0, 0, 0, 0);
        g.clear(g.COLOR_BUFFER_BIT);
        g.drawArrays(g.TRIANGLES, 0, 3);
      } else if (dropEl) {
        var left = Math.min(s.a.x, s.b.x) - s.q - r - PAD;
        var width = sep + 2 * (s.q + r);
        dropEl.style.width = width + 'px';
        dropEl.style.transform = 'translateX(' + left + 'px) scaleY(' + s.sy.s + ')';
      }
    }

    function pushRip(x, y, amp) { if (st.rips.length >= 6) st.rips.shift(); st.rips.push({ x: x, y: y, age: 0, amp: amp }); }

    function step(dt, now) {
      var s = st, T = s.t;
      s.time += dt;
      s.q += (T.q - s.q) * Math.min(1, dt * 12);
      var bodies = [s.a, s.b];
      var still = true;
      if (s.reduce) {
        s.a.x = s.b.x = T.x; s.a.v = s.b.v = 0; s.sy.s = 1; s.sats = [];
      } else {
        bodies.forEach(function (B, i) {
          var lead = i === s.lead;
          var k = lead ? 210 : 72;
          var c = lead ? 25 : 13;
          var f = !lead && now < s.lagFrom ? 0.08 : 1;
          B.v += (k * (T.x - B.x) - c * B.v) * dt * f;
          B.x += B.v * dt;
          var lo = PAD + 6 + s.q + T.r - 3, hi = PAD + s.w - 6 - s.q - T.r + 3;
          if (B.x < lo || B.x > hi) {
            s.sy.v -= Math.min(Math.abs(B.v), 900) * 0.0016;
            B.x = Math.max(lo, Math.min(hi, B.x));
            B.v *= -0.25;
          }
          if (Math.abs(T.x - B.x) > 0.3 || Math.abs(B.v) > 3) still = false;
        });
        var L = bodies[s.lead];
        var syT = 1 - 0.2 * Math.min(Math.abs(L.v) / 1500, 1);
        s.sy.v += (280 * (syT - s.sy.s) - 9 * s.sy.v) * dt;
        s.sy.s += s.sy.v * dt;
        if (Math.abs(s.sy.s - 1) > 0.002 || Math.abs(s.sy.v) > 0.02) still = false;
        // break the neck: spawn droplets between head and tail
        var sep = Math.abs(s.a.x - s.b.x);
        var r = T.r * (1 - 0.3 * Math.min(sep / (2 * (T.q + T.r) || 1), 1));
        if (!s.split && s.moving && sep - 2 * T.q - 2 * r > -6) {
          s.split = true;
          var lo2 = bodies[1 - s.lead], hi2 = bodies[s.lead];
          [0.3, 0.5, 0.72].forEach(function (t, j) {
            s.sats.push({
              x: lo2.x + (hi2.x - lo2.x) * t + (Math.random() - 0.5) * 6,
              y: T.cy + (Math.random() - 0.5) * 10,
              vx: (lo2.v + hi2.v) * 0.45,
              vy: (Math.random() - 0.5) * 60,
              r: 5 + Math.random() * 3 - j * 0.5,
              k: 70 + Math.random() * 90
            });
          });
        }
        s.sats = s.sats.filter(function (d) {
          d.vx += (d.k * (T.x - d.x) - 9 * d.vx) * dt;
          d.vy += (90 * (T.cy - d.y) - 7 * d.vy) * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.x = Math.max(PAD + 8 + d.r, Math.min(PAD + s.w - 8 - d.r, d.x));
          d.y = Math.max(T.cy - T.r + d.r, Math.min(T.cy + T.r - d.r, d.y));
          if (Math.abs(T.x - d.x) < T.q + T.r * 0.5) d.r -= dt * 26;
          return d.r > 0.6;
        });
        if (s.sats.length) still = false;
      }
      if (s.moving && still) {
        s.moving = false;
        if (s.split || !s.reduce) pushRip(T.x, T.cy, s.split ? 1.2 : 0.7);
      }
      s.rips.forEach(function (p) { p.age += dt; });
      s.rips = s.rips.filter(function (p) { return p.age < 2.4; });
      s.mouse.s += ((s.mouse.on ? 1 : 0) - s.mouse.s) * Math.min(1, dt * 7);
    }

    function loop() {
      var s = st;
      if (s.raf || !s.on) return;
      s.last = performance.now();
      var tick = function (now) {
        var dt = Math.min((now - s.last) / 1000, 1 / 30);
        s.last = now;
        step(dt, now);
        draw();
        var busy = s.moving || s.rips.length || s.sats.length || s.mouse.s > 0.01;
        // GL: ambient water moves while visible; CSS fallback: only animate while busy.
        if (s.on && s.visible && (s.glc ? (!s.reduce || busy) : busy)) s.raf = requestAnimationFrame(tick);
        else s.raf = 0;
      };
      s.raf = requestAnimationFrame(tick);
    }

    function geom(el) {
      var hr = hostEl.getBoundingClientRect(), r = el.getBoundingClientRect();
      return { x: r.left - hr.left + r.width / 2 + PAD, cy: r.top - hr.top + r.height / 2 + PAD, r: r.height / 2, q: Math.max(0, r.width / 2 - r.height / 2) };
    }

    function measure() {
      var s = st;
      var nr = navEl.getBoundingClientRect();
      if (!(nr.width > 10 && nr.height > 5)) {
        s.on = false; s.onPrev = false;
        if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0; }
        return;
      }
      s.on = true;
      if (!s.glTried) {
        s.glTried = true;
        if (root.classList.contains('sh-no-gpu')) { hostEl.setAttribute('data-nv-gl', 'off'); }
        else { s.glc = initGL(canvas); hostEl.setAttribute('data-nv-gl', s.glc ? 'on' : 'off'); }
      }
      var l = list(); if (!l.length) return;
      var idx = s.target >= 0 ? s.target : activeIndexOf(l);
      var el = l[idx] || l[0]; if (!el) return;
      s.w = hostEl.offsetWidth; s.h = hostEl.offsetHeight;
      var g = geom(el), T = s.t, nx = g.x;
      T.r = g.r; T.q = g.q; T.cy = g.cy;
      if (!s.ready || !s.onPrev) {
        s.a.x = s.b.x = nx; s.q = T.q; s.ready = true; s.onPrev = true;
        T.x = nx;
      } else if (Math.abs(nx - T.x) > 0.5) {
        s.lead = Math.abs(nx - s.a.x) <= Math.abs(nx - s.b.x) ? 0 : 1;
        s.lagFrom = performance.now() + 70;
        s.moving = true; s.split = false;
        T.x = nx;
      } else { T.x = nx; }
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var W = s.w + PAD * 2, H = s.h + PAD * 2;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      if (!s.glc) draw();
      loop();
    }

    function ripple(x, y, amp) {
      if (st.reduce || !st.glc || !st.on) return;
      pushRip(x, y, amp);
      loop();
    }
    // Anchor click: play the drop travel (stretch / split / merge), then navigate (~360 ms).
    // Modified clicks, keyboard activation, touch and reduced-motion navigate immediately.
    list().forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var href = a.getAttribute('href'); if (!href) return;
        var l = list(), i = l.indexOf(a);
        var wasCurrent = a.getAttribute('aria-current') === 'page';
        e.preventDefault();
        if (navTimer) { clearTimeout(navTimer); navTimer = 0; }
        l.forEach(function (x, k) { if (k === i) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
        st.target = i;
        measure();
        var instant = !st.on || st.reduce || lastPointer === 'touch' || e.detail === 0 || wasCurrent;
        if (instant) { window.location.href = href; return; }
        navTimer = setTimeout(function () { navTimer = 0; window.location.href = href; }, 360);
      });
    });
    navEl.addEventListener('keydown', function (e) {
      var k = e.key; if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End') return;
      var l = list(), i = l.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault();
      var n = k === 'Home' ? 0 : k === 'End' ? l.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + l.length) % l.length;
      l[n].focus();
    });
    hostEl.addEventListener('pointerdown', function (e) {
      lastPointer = e.pointerType || 'mouse';
      if (!st.on || st.reduce || !st.glc) return;
      var hr = hostEl.getBoundingClientRect();
      ripple(e.clientX - hr.left + PAD, e.clientY - hr.top + PAD, 0.8);
    }, true);
    hostEl.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (!st.on || !st.glc) return;
      var hr = hostEl.getBoundingClientRect();
      st.mouse.x = e.clientX - hr.left + PAD; st.mouse.y = e.clientY - hr.top + PAD; st.mouse.on = true;
      loop();
    }, { passive: true });
    hostEl.addEventListener('pointerleave', function () { st.mouse.on = false; loop(); });

    function onReduce() {
      st.reduce = !!(mqReduce && mqReduce.matches);
      if (st.reduce) { st.a.x = st.b.x = st.t.x; st.a.v = st.b.v = 0; st.sy.s = 1; st.sats = []; st.moving = false; }
      loop();
    }
    if (mqReduce) { if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduce); else if (mqReduce.addListener) mqReduce.addListener(onReduce); }
    if (window.ResizeObserver) new ResizeObserver(function () { measure(); }).observe(hostEl);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        var e = entries[entries.length - 1]; st.visible = !!e.isIntersecting; if (st.visible) loop();
      }).observe(hostEl);
    } else { st.visible = true; }
    document.addEventListener('visibilitychange', function () {
      st.visible = document.visibilityState === 'visible';
      if (st.visible) loop();
    });
    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault(); st.glc = null; hostEl.setAttribute('data-nv-gl', 'off'); measure(); draw();
    });
    if (window.MutationObserver) new MutationObserver(function () { draw(); loop(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); });
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      var l = list(), ai = -1;
      l.forEach(function (x, k) { if (x.getAttribute('data-pk') === activeKey) ai = k; });
      if (ai >= 0) l.forEach(function (x, k) { if (k === ai) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
      st.target = -1; measure();
    });
    measure();
    return { refresh: measure };
  }
})();

/* Search spotlight panel: desk filter pills, suggestion chips and in-panel tile filter (v25). */
(function () {
  'use strict';
  var layer = document.getElementById('shSearchLayer');
  if (!layer) return;
  var input = document.getElementById('shSearchInput');
  var tabs = Array.prototype.slice.call(layer.querySelectorAll('[data-sh-search-tab]'));
  var tiles = Array.prototype.slice.call(layer.querySelectorAll('.sh-search-tile'));
  var chips = Array.prototype.slice.call(layer.querySelectorAll('[data-sh-search-q]'));
  var empty = document.getElementById('shSearchEmpty');
  var activeDesk = 'all';
  function filter() {
    var q = (input && input.value || '').trim().toLowerCase();
    var words = q ? q.split(/\s+/).filter(Boolean) : [];
    var shown = 0;
    tiles.forEach(function (tile) {
      var deskOk = activeDesk === 'all' || tile.getAttribute('data-desk') === activeDesk;
      var hay = ((tile.getAttribute('data-keywords') || '') + ' ' + (tile.textContent || '')).toLowerCase();
      var qOk = !words.length || words.every(function (w) { return hay.indexOf(w) !== -1; });
      var show = deskOk && qOk;
      tile.hidden = !show;
      if (show) shown++;
    });
    if (empty) {
      empty.hidden = shown > 0;
      empty.textContent = q ? 'Press Enter to search all of SaralHelp for \u201c' + (input.value || '').trim() + '\u201d.' : 'No desks on this tab yet.';
    }
  }
  function selectDesk(desk) {
    activeDesk = desk;
    tabs.forEach(function (t) {
      var on = (t.getAttribute('data-sh-search-tab') || 'all') === desk;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      selectDesk(tab.getAttribute('data-sh-search-tab') || 'all');
      filter();
    });
  });
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      if (!input) return;
      input.value = chip.getAttribute('data-sh-search-q') || '';
      selectDesk('all');
      input.focus();
      filter();
    });
  });
  if (input) input.addEventListener('input', filter);
  filter();
})();
