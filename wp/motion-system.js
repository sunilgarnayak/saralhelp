/* SaralHelp sitewide motion system — dependency-free, reduced-motion safe.
   Auto-enhances: scroll progress bar, ripple buttons, blur-fade reveals on cards,
   cursor spotlight on cards, one border-beam featured card per page.
   Utilities: [data-sh-ticker] number count-up; .sh-shine, .sh-marquee, .sh-list-in. */
(function () {
  'use strict';
  if (window.__shMotionInit) return;
  window.__shMotionInit = true;

  function reduce() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function initProgress() {
    if (document.getElementById('sh-progress')) return;
    var bar = document.createElement('div');
    bar.id = 'sh-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    var raf = 0;
    function update() {
      raf = 0;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var v = h > 80 ? window.scrollY / h : 0;
      bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, v)) + ')';
    }
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  function initRipple() {
    document.addEventListener('click', function (e) {
      if (reduce()) return;
      var host = e.target && e.target.closest ? e.target.closest('button, a.btn, a[class*="btn"], input[type="submit"]') : null;
      if (!host || host.disabled) return;
      var r = host.getBoundingClientRect();
      if (r.width < 56 || r.height < 24) return;
      var cs = window.getComputedStyle(host);
      if (cs.position === 'static') host.style.position = 'relative';
      if (cs.overflow === 'visible') host.style.overflow = 'hidden';
      var size = Math.max(r.width, r.height);
      var s = document.createElement('span');
      s.className = 'sh-ripple-ink';
      s.setAttribute('aria-hidden', 'true');
      s.style.width = s.style.height = size + 'px';
      s.style.left = (e.clientX - r.left - size / 2) + 'px';
      s.style.top = (e.clientY - r.top - size / 2) + 'px';
      host.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 650);
    }, true);
  }

  var revealSel = '.shf-card, .shlead-card, .shrep-card, .shw-card, .rmw-card, .ab-card, .shfr-card, .sx-card, .lc-card, .sha-card, .news-card, .shb-rtc-list > li';
  var revealIO = null;

  function scanReveal() {
    if (reduce() || typeof IntersectionObserver === 'undefined') return;
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var el = en.target;
          revealIO.unobserve(el);
          el.classList.add('sh-in');
          var done = function () {
            el.classList.remove('sh-reveal', 'sh-in');
            el.style.removeProperty('--sh-reveal-delay');
            el.removeEventListener('transitionend', done);
          };
          el.addEventListener('transitionend', done);
          setTimeout(done, 900);
        });
      }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });
    }
    var els = document.querySelectorAll(revealSel);
    var batch = 0;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.__shReveal || el.hasAttribute('data-sh-no-reveal')) continue;
      el.__shReveal = true;
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92) continue;
      if (r.height > 900 || el.closest('nav, header')) continue;
      el.classList.add('sh-reveal');
      el.style.setProperty('--sh-reveal-delay', (batch % 4) * 55 + 'ms');
      batch++;
      revealIO.observe(el);
    }
  }

  var spotSel = '.shlead-card, .shw-card, .rmw-card, .shrep-card, .lc-card, .ab-card';
  function initSpotlight() {
    if (reduce()) return;
    var els = document.querySelectorAll(spotSel);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.classList.contains('sh-spot')) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      el.classList.add('sh-spot');
      if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
      var glow = document.createElement('span');
      glow.className = 'sh-spot-glow';
      glow.setAttribute('aria-hidden', 'true');
      el.appendChild(glow);
    }
    if (initSpotlight.bound) return;
    initSpotlight.bound = true;
    document.addEventListener('pointermove', function (e) {
      var host = e.target && e.target.closest ? e.target.closest('.sh-spot') : null;
      if (!host) return;
      var r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      host.style.setProperty('--sh-mx', ((e.clientX - r.left) / r.width * 100) + '%');
      host.style.setProperty('--sh-my', ((e.clientY - r.top) / r.height * 100) + '%');
    }, { passive: true });
  }

  function initBeam() {
    if (reduce()) return;
    if (document.querySelector('.sh-beam-ring')) return;
    var host = document.querySelector('[data-sh-beam]') ||
      Array.prototype.find.call(document.querySelectorAll('.shrep-card, .shw-card, .lc-card, .ab-card'), function (el) {
        var r = el.getBoundingClientRect();
        return r.width > 120 && r.height > 60 && r.top < window.innerHeight * 1.2;
      });
    if (!host) return;
    if (window.getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var ring = document.createElement('span');
    ring.className = 'sh-beam-ring';
    ring.setAttribute('aria-hidden', 'true');
    host.appendChild(ring);
  }

  function parseNumeric(text) {
    var m = String(text).match(/-?[\d,]+(?:\.\d+)?/);
    if (!m) return null;
    var raw = m[0];
    var num = parseFloat(raw.replace(/,/g, ''));
    if (!isFinite(num)) return null;
    return { num: num, raw: raw, index: m.index, prefix: String(text).slice(0, m.index), suffix: String(text).slice(m.index + raw.length) };
  }

  function fmt(num, decimals) {
    return num.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  function initTickers() {
    if (reduce()) return;
    var els = document.querySelectorAll('[data-sh-ticker]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.__shTicker) continue;
      el.__shTicker = true;
      var parsed = parseNumeric(el.textContent);
      if (!parsed) continue;
      var decimals = (parsed.raw.split('.')[1] || '').length;
      var target = parsed.num;
      el.classList.add('sh-ticker-num');
      var run = function () {
        var t0 = performance.now(), dur = 1400;
        (function frame(now) {
          var p = Math.min(1, (now - t0) / dur);
          var e = 1 - Math.pow(1 - p, 3);
          el.textContent = parsed.prefix + fmt(target * e, decimals) + parsed.suffix;
          if (p < 1) requestAnimationFrame(frame);
        })(t0);
      };
      if (typeof IntersectionObserver !== 'undefined') {
        (function (node) {
          new IntersectionObserver(function (es, o) {
            if (es[0].isIntersecting) { run(); o.disconnect(); }
          }).observe(node);
        })(el);
      } else run();
    }
  }

  function scan() {
    try {
      initSpotlight();
      scanReveal();
      initBeam();
      initTickers();
    } catch (e) {}
  }

  function start() {
    if (document.body) {
      initProgress();
      initRipple();
      scan();
      setTimeout(scan, 900);
      setTimeout(scan, 2200);
      if (typeof MutationObserver !== 'undefined') {
        var timer = 0;
        new MutationObserver(function () {
          if (timer) return;
          timer = setTimeout(function () { timer = 0; scan(); }, 450);
        }).observe(document.body, { childList: true, subtree: true });
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
