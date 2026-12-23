/* SaralHelp immersive hero scenes — shared 2D-canvas engine (news/finance/education/schemes/home/travel).
   Served from R2 at https://saralhelp.com/media/site/sh-hero-engine.v1.js (immutable; bump on change).
   Local (page 16) stays on its WebGL black hole (local-blackhole.v4.js); these concepts are
   particle/line scenes where a 2D canvas is lighter and has no GPU failure modes.
   Scene is chosen by the canvas' data-scene attribute:
     signal (news)    - rotating particle globe + light arcs between cities
     tide (finance)   - particle flow field drifting upward (rising market)
     constellation (education) - drifting nodes joined by proximity lines
     reach (schemes)  - rings expanding across a dot grid, dots light as each ring passes
     orbit (home)     - glowing core + section-coloured orbit rings
     routes (travel)  - waypoint dots + progressively drawn flight-path arcs
   No-2D / no-canvas: canvas just stays transparent and the plate's CSS art (.plate-art /
   .local-aurora) remains, because the CSS only hides it under :has(.shh-canvas). */
(function () {
  'use strict';
  var canvases = document.querySelectorAll('.shh-canvas[data-scene]');
  if (!canvases.length) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hexA(hex, a) { // '#5B9BFF', 0.5 -> 'rgba(91,155,255,0.5)'
    var h = hex.replace('#', '');
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ------------------------------------------------------------------ scenes */
  var SCENES = {

    /* News: rotating particle globe + arcs firing between cities. */
    signal: {
      setup: function (w, h, rng) {
        var N = 2600, pts = [];
        for (var i = 0; i < N; i++) {
          var y = 1 - (i / (N - 1)) * 2;
          var r = Math.sqrt(Math.max(0, 1 - y * y));
          var th = Math.PI * (3 - Math.sqrt(5)) * i;
          pts.push({ x: Math.cos(th) * r, y: y, z: Math.sin(th) * r });
        }
        return { pts: pts, arcs: [], nextArc: 0.8, spin: 0.0016, rng: rng };
      },
      draw: function (s, ctx, w, h, t, dt, narrow) {
        var R = Math.min(w, h) * (narrow ? 0.58 : 0.5);
        var cx = narrow ? w * 0.5 : w * 0.74;
        var cy = h * 0.46;
        // atmosphere glow so the disc reads at a glance
        var glow = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.28);
        glow.addColorStop(0, hexA('#5B9BFF', 0.10));
        glow.addColorStop(0.75, hexA('#5B9BFF', 0.035));
        glow.addColorStop(1, hexA('#5B9BFF', 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.28, 0, 6.2832);
        ctx.fill();
        var a = t * s.spin;
        var ca = Math.cos(a), sa = Math.sin(a);
        var tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
        var i, p, x, y, z;
        for (i = 0; i < s.pts.length; i++) {
          p = s.pts[i];
          x = p.x * ca + p.z * sa;
          z = -p.x * sa + p.z * ca;
          y = p.y * ct - z * st;
          z = p.y * st + z * ct;
          if (z < 0.05) continue; // back hemisphere
          var sx = cx + x * R, sy = cy + y * R;
          var al = 0.5 + z * 0.5;
          var sz = 1.5 + z * 1.9;
          ctx.fillStyle = hexA('#5B9BFF', al);
          ctx.fillRect(sx, sy, sz, sz);
        }
        // rim
        ctx.strokeStyle = hexA('#5B9BFF', 0.38);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, 6.2832);
        ctx.stroke();
        // arcs: two surface points joined over the top, drawn on then fading
        s.nextArc -= dt;
        if (s.nextArc <= 0 && s.arcs.length < 2) {
          var i1 = Math.floor(s.rng() * s.pts.length), i2 = Math.floor(s.rng() * s.pts.length);
          s.arcs.push({ a: i1, b: i2, age: 0, life: 3.4 + s.rng() * 1.6, liftFrac: 0.55 + 0.25 * s.rng() });
          s.nextArc = 1.1 + s.rng() * 0.9;
        }
        for (i = s.arcs.length - 1; i >= 0; i--) {
          var arc = s.arcs[i];
          arc.age += dt;
          if (arc.age > arc.life) { s.arcs.splice(i, 1); continue; }
          var k = Math.min(1, arc.age / 1.1); // draw-on progress
          var fade = Math.min(1, (arc.life - arc.age) / 1.1);
          var pa = s.pts[arc.a], pb = s.pts[arc.b];
          var ax = cx + pa.x * R, ay = cy + pa.y * R;
          var bx = cx + pb.x * R, by = cy + pb.y * R;
          var mx = (ax + bx) / 2, my = (ay + by) / 2;
          var dx = bx - ax, dy = by - ay, dl = Math.hypot(dx, dy) || 1;
          var lift = R * arc.liftFrac;
          var qx = mx + (-dy / dl) * lift, qy = my + (dx / dl) * lift;
          ctx.strokeStyle = hexA('#9FD0FF', 0.8 * fade);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          var steps = 34, j;
          for (j = 0; j <= steps * k; j++) {
            var u = j / steps;
            var vx = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * qx + u * u * bx;
            var vy = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * qy + u * u * by;
            if (j === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }
      }
    },

    /* Finance: flow-field particles drifting upward, gold + teal. */
    tide: {
      setup: function (w, h, rng) {
        var n = Math.min(900, Math.round(w * h / 3400));
        var ps = [];
        for (var i = 0; i < n; i++) {
          ps.push({ x: rng() * w, y: rng() * h, gold: rng() < 0.4, sp: 34 + rng() * 44 });
        }
        return { ps: ps };
      },
      draw: function (s, ctx, w, h, t, dt) {
        var i, p;
        for (i = 0; i < s.ps.length; i++) {
          p = s.ps[i];
          var ang = Math.sin(p.x * 0.006 + t * 0.22) * 1.55 + Math.cos(p.y * 0.009 - t * 0.17) * 1.55;
          var vx = Math.cos(ang) * p.sp * 0.6;
          var vy = Math.sin(ang) * p.sp * 0.35 - p.sp; // net upward drift
          var nx = p.x + vx * dt, ny = p.y + vy * dt;
          // comet streak along the velocity vector (visible at any fps, unlike a per-frame segment)
          ctx.strokeStyle = hexA(p.gold ? '#FFC53D' : '#2FD0DE', 0.5);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x - vx * 0.4, p.y - vy * 0.4);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          p.x = nx; p.y = ny;
          if (p.y < -12) { p.y = h + 10; p.x = Math.random() * w; }
          if (p.x < -12) p.x = w + 10; else if (p.x > w + 12) p.x = -10;
        }
      }
    },

    /* Education: constellation nodes + proximity lines. */
    constellation: {
      setup: function (w, h, rng) {
        var n = Math.min(110, Math.round(w * h / 11000));
        var ns = [];
        for (var i = 0; i < n; i++) {
          ns.push({
            x: rng() * w, y: rng() * h,
            vx: (rng() - 0.5) * 16, vy: (rng() - 0.5) * 16,
            r: 1.2 + rng() * 1.3, acc: rng() < 0.16,
            ph: rng() * 6.2832, f: 0.4 + rng() * 0.8
          });
        }
        return { ns: ns, LINK: Math.min(150, Math.max(95, w * 0.085)) };
      },
      draw: function (s, ctx, w, h, t, dt) {
        var i, j, p, q;
        for (i = 0; i < s.ns.length; i++) {
          p = s.ns[i];
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < 0) p.x += w; else if (p.x > w) p.x -= w;
          if (p.y < 0) p.y += h; else if (p.y > h) p.y -= h;
        }
        ctx.lineWidth = 1;
        for (i = 0; i < s.ns.length; i++) {
          p = s.ns[i];
          for (j = i + 1; j < s.ns.length; j++) {
            q = s.ns[j];
            var dx = p.x - q.x, dy = p.y - q.y;
            var d2 = dx * dx + dy * dy;
            if (d2 > s.LINK * s.LINK) continue;
            var al = (1 - Math.sqrt(d2) / s.LINK) * 0.42;
            ctx.strokeStyle = hexA('#A9BCF0', al);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
        for (i = 0; i < s.ns.length; i++) {
          p = s.ns[i];
          var tw = 0.55 + 0.45 * Math.sin(t * p.f + p.ph);
          ctx.fillStyle = hexA(p.acc ? '#7FE7A7' : '#C9D6FF', 0.55 + 0.4 * tw);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, 6.2832);
          ctx.fill();
        }
      }
    },

    /* Schemes: rings expanding across a dot grid; dots glow as a ring passes. */
    reach: {
      setup: function (w, h, rng) {
        var gap = 27, cols = Math.ceil(w / gap), rows = Math.ceil(h / gap), dots = [];
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
          dots.push({ x: c * gap + gap / 2, y: r * gap + gap / 2 });
        }
        return { dots: dots, gap: gap, rings: [], next: 0.3, maxR: Math.hypot(w, h) * 0.62, cx: w * 0.72, cy: h * 0.62 };
      },
      draw: function (s, ctx, w, h, t, dt, narrow) {
        if (narrow) { s.cx = w * 0.5; }
        s.next -= dt;
        if (s.next <= 0 && s.rings.length < 3) {
          s.rings.push({ r: 0, age: 0 });
          s.next = 2.4;
        }
        var i, j, ring;
        for (i = s.rings.length - 1; i >= 0; i--) {
          ring = s.rings[i];
          ring.age += dt;
          ring.r += (s.maxR / 5.2) * dt;
          if (ring.r > s.maxR) { s.rings.splice(i, 1); continue; }
        }
        // the ring line itself, faint, so the wave reads even between dots
        for (i = 0; i < s.rings.length; i++) {
          ring = s.rings[i];
          ctx.strokeStyle = hexA('#35C46B', 0.16);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(s.cx, s.cy, ring.r, 0, 6.2832);
          ctx.stroke();
        }
        for (i = 0; i < s.dots.length; i++) {
          var d = s.dots[i];
          var dist = Math.hypot(d.x - s.cx, d.y - s.cy);
          var glow = 0;
          for (j = 0; j < s.rings.length; j++) {
            ring = s.rings[j];
            var band = 1 - Math.abs(dist - ring.r) / 52;
            if (band > 0) glow = Math.max(glow, band);
          }
          var base = 0.12;
          var a = base + glow * 0.88;
          ctx.fillStyle = glow > 0.02 ? hexA('#35C46B', a) : hexA('#3B4C63', base);
          ctx.fillRect(d.x - 1, d.y - 1, 2.4, 2.4);
        }
      }
    },

    /* Home: glowing core + five section-coloured orbit rings. */
    orbit: {
      setup: function () {
        return {
          rings: [
            { rx: 0.16, col: '#5B9BFF', n: 2, sp: 0.42 },   // news
            { rx: 0.24, col: '#FFC53D', n: 2, sp: -0.3 },   // finance
            { rx: 0.32, col: '#FF9A3D', n: 3, sp: 0.22 },   // local
            { rx: 0.40, col: '#7FE7A7', n: 2, sp: -0.17 },  // education
            { rx: 0.48, col: '#2FD0DE', n: 2, sp: 0.13 }    // schemes
          ], t0: 0
        };
      },
      draw: function (s, ctx, w, h, t, dt, narrow) {
        var cx = narrow ? w * 0.5 : w * 0.74;
        var cy = h * 0.55;
        var base = Math.min(w, h) * 1.15;
        var i, j, ring;
        // core glow
        var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.13);
        g.addColorStop(0, hexA('#F7F5F0', 0.55));
        g.addColorStop(0.25, hexA('#F7F5F0', 0.12));
        g.addColorStop(1, hexA('#F7F5F0', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, base * 0.13, 0, 6.2832);
        ctx.fill();
        for (i = 0; i < s.rings.length; i++) {
          ring = s.rings[i];
          var rx = base * ring.rx, ry = rx * 0.34;
          ctx.strokeStyle = hexA(ring.col, 0.2);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, 6.2832);
          ctx.stroke();
          for (j = 0; j < ring.n; j++) {
            var ang = t * ring.sp + (j / ring.n) * 6.2832 + i;
            var px = cx + Math.cos(ang) * rx;
            var py = cy + Math.sin(ang) * ry;
            var depth = Math.sin(ang); // >0 front (below centre for an ellipse tilted like this)
            var r = depth > 0 ? 2.6 : 2.0;
            ctx.fillStyle = hexA(ring.col, depth > 0 ? 0.95 : 0.55);
            ctx.beginPath();
            ctx.arc(px, py, r, 0, 6.2832);
            ctx.fill();
          }
        }
      }
    },

    /* Travel: waypoint dots + flight-path arcs drawing progressively. */
    routes: {
      setup: function (w, h, rng) {
        var n = 13, pts = [];
        for (var i = 0; i < n; i++) {
          pts.push({ x: w * (0.08 + rng() * 0.84), y: h * (0.12 + rng() * 0.72) });
        }
        return { pts: pts, arcs: [], next: 0.5, cols: ['#5B9BFF', '#2FD0DE', '#35C46B', '#FFC53D', '#FF9A3D'], ci: 0 };
      },
      draw: function (s, ctx, w, h, t, dt) {
        var i, p;
        for (i = 0; i < s.pts.length; i++) {
          p = s.pts[i];
          ctx.fillStyle = hexA('#F7F5F0', 0.28);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.7, 0, 6.2832);
          ctx.fill();
        }
        s.next -= dt;
        if (s.next <= 0 && s.arcs.length < 2) {
          var a = Math.floor(Math.random() * s.pts.length), b = Math.floor(Math.random() * s.pts.length);
          if (a !== b) {
            s.arcs.push({ a: a, b: b, age: 0, col: s.cols[s.ci++ % s.cols.length] });
            s.next = 1.4 + Math.random() * 1.2;
          } else { s.next = 0.2; }
        }
        for (i = s.arcs.length - 1; i >= 0; i--) {
          var arc = s.arcs[i];
          arc.age += dt;
          var k = Math.min(1, arc.age / 1.8);
          var fade = Math.min(1, (4.6 - arc.age) / 1.4);
          if (arc.age > 4.6) { s.arcs.splice(i, 1); continue; }
          var pa = s.pts[arc.a], pb = s.pts[arc.b];
          var mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
          var dx = pb.x - pa.x, dy = pb.y - pa.y, dl = Math.hypot(dx, dy) || 1;
          var lift = dl * 0.3 + 30;
          var qx = mx + (-dy / dl) * lift, qy = my + (dx / dl) * lift;
          ctx.strokeStyle = hexA(arc.col, 0.6 * fade);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          var steps = 40, j;
          for (j = 0; j <= steps * k; j++) {
            var u = j / steps;
            var vx = (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * qx + u * u * pb.x;
            var vy = (1 - u) * (1 - u) * pa.y + 2 * (1 - u) * u * qy + u * u * pb.y;
            if (j === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
          }
          ctx.stroke();
          if (k < 1) { // head light while drawing
            var uu = k;
            var hx = (1 - uu) * (1 - uu) * pa.x + 2 * (1 - uu) * uu * qx + uu * uu * pb.x;
            var hy = (1 - uu) * (1 - uu) * pa.y + 2 * (1 - uu) * uu * qy + uu * uu * pb.y;
            ctx.fillStyle = hexA('#FFFFFF', 0.9);
            ctx.beginPath();
            ctx.arc(hx, hy, 2.4, 0, 6.2832);
            ctx.fill();
          }
        }
      }
    }
  };

  /* ---------------------------------------------------------------- wiring */
  Array.prototype.forEach.call(canvases, function (canvas) {
    var sceneName = canvas.getAttribute('data-scene');
    var scene = SCENES[sceneName];
    if (!scene) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return; // no-2D: leave the plate's CSS art visible
    var host = canvas.parentElement || canvas;
    var state = null, w = 0, h = 0, dpr = 1, narrow = false;

    function fit() {
      var rect = host.getBoundingClientRect();
      var cssW = Math.max(1, Math.round(rect.width));
      var cssH = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      narrow = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
      var nw = Math.max(2, Math.round(cssW * dpr)), nh = Math.max(2, Math.round(cssH * dpr));
      if (nw === w && nh === h) return;
      w = nw; h = nh;
      canvas.width = w; canvas.height = h;
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
      state = scene.setup(w / dpr, h / dpr, mulberry32(42));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) paint(7.3, 0); // one tasteful static frame, no animation
    }

    var visible = true, raf = 0, clock = 0, lastFrame = 0;
    function paint(t, dt) {
      ctx.clearRect(0, 0, w / dpr, h / dpr);
      scene.draw(state, ctx, w / dpr, h / dpr, t, dt, narrow, w);
    }
    function tick(now) {
      if (!visible) { lastFrame = now; raf = requestAnimationFrame(tick); return; }
      var dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0;
      lastFrame = now;
      clock += dt;
      paint(clock, dt);
      raf = requestAnimationFrame(tick);
    }

    fit();
    if (!reduced) raf = requestAnimationFrame(tick);
    else paint(7.3, 0);

    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { fit(); }).observe(host);
    } else {
      var rzT = 0;
      window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(fit, 180); });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting !== false; }, { threshold: 0 }).observe(host);
    }
    document.addEventListener('visibilitychange', function () {
      visible = !document.hidden;
      lastFrame = 0;
    });
  });
})();
