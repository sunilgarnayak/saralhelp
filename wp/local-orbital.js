/* SaralHelp Local — Orbital Horizon hero (page 16, /local/ only).
   Served from R2 at https://saralhelp.com/media/site/local-orbital.v1.js.
   Port of the owner reference "Saral Help Local — Orbital Horizon Hero.html":
   floating stardust motes + volumetric light sweep on the canvas, pointer parallax on the
   photo layer, and the spotlight Explore button pre-filling the existing Local search.
   Honours prefers-reduced-motion (static frame, no parallax) and pauses off-screen. */
(function () {
  'use strict';
  var canvas = document.getElementById('locHeroCanvas');
  var photo = document.getElementById('locPhoto');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var W = 0, H = 0, dpr = 1, t = 0, mx = 0, my = 0, raf = 0, running = false;

  var MOTE_RGB = '191, 219, 254';
  var MOTES = [];
  for (var i = 0; i < 56; i++) {
    MOTES.push({ x: Math.random(), y: Math.random(), r: 0.7 + Math.random() * 2.0, s: 0.002 + Math.random() * 0.005, a: 0.14 + Math.random() * 0.50 });
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced) draw(t);
  }

  function draw(now) {
    if (!W || !H) return;
    t = now;
    ctx.clearRect(0, 0, W, H);
    // Volumetric light sweep
    var sweepX = (((t * 0.08) % 1.6) - 0.3) * W;
    var sheen = ctx.createLinearGradient(sweepX - 240, 0, sweepX + 240, H);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.045)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
    // Floating cosmic stardust motes
    for (var k = 0; k < MOTES.length; k++) {
      var m = MOTES[k];
      if (!reduced) {
        m.y -= m.s * 0.28;
        if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
      }
      var px = m.x * W + mx * 22;
      var py = m.y * H + my * 14;
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + MOTE_RGB + ', ' + (m.a * (0.6 + 0.4 * Math.sin(t * 1.4 + m.x * 12))) + ')';
      ctx.fill();
    }
  }

  function loop() {
    if (!running) return;
    t += 0.016;
    draw(t);
    raf = window.requestAnimationFrame(loop);
  }
  function start() {
    if (reduced) { draw(t); return; }
    if (running || document.hidden) return;
    running = true;
    raf = window.requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
  }

  // Spotlight "Explore" — fill and focus the existing Local search combobox.
  var spotBtn = document.getElementById('locSpotBtn');
  var input = document.getElementById('locSrInput');
  if (spotBtn && input) {
    spotBtn.addEventListener('click', function () {
      input.value = 'Odisha Services';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      // Run after the click finishes bubbling (the site-wide search lift's outside-click
      // handler would otherwise dismiss it): mirror a tap so the lift moves #locSrWrap to
      // its body host, then focus the input so the combobox opens with the caret in place.
      setTimeout(function () {
        try { input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' })); } catch (e) {}
        input.focus();
        setTimeout(function () { if (document.activeElement !== input) input.focus(); }, 60);
      }, 0);
    });
  }

  // Pointer parallax on the photo layer (background-position only; the CSS Ken Burns
  // animation owns the transform).
  if (!reduced && photo) {
    window.addEventListener('mousemove', function (e) {
      mx = (e.clientX / Math.max(1, window.innerWidth)) - 0.5;
      my = (e.clientY / Math.max(1, window.innerHeight)) - 0.5;
      photo.style.backgroundPosition = 'calc(50% + ' + (mx * -18).toFixed(1) + 'px) calc(50% + ' + (my * -12).toFixed(1) + 'px)';
    }, { passive: true });
  }

  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { resize(); if (reduced) draw(t); });
    ro.observe(canvas);
  }
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });

  // Pause the animation when the hero scrolls out of view.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries[0] && entries[0].isIntersecting) start(); else stop();
    }, { threshold: 0.02 });
    io.observe(canvas);
  }
  resize();
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', function () { resize(); start(); }, { once: true });
})();
