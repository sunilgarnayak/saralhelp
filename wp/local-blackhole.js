/* SaralHelp Local — black-hole hero (page 16, /local/).
   Served from R2 at https://saralhelp.com/media/site/local-blackhole.v1.js (immutable; bump on change).
   Native WebGL implementation of the black-hole hero technique popularised by yura's
   "blackhole hero section" (21st.dev, MIT): one ray per pixel marched through curved space
   (geodesic bending a = -1.5 h² p / r⁵), so the halo above the shadow is the far side of the
   accretion disc lensed over the hole — not a drawn ring. No dependency, no build step.
   Static render (one frame per resize) — no animation loop, honours reduced-motion by nature.
   Fallback: if WebGL is unavailable the plate keeps a flat radial-gradient (.bh-fallback).
   Owner brief 2026-12-23: replace the Local Earth-photo plate with this hero. */
(function () {
  'use strict';
  var canvas = document.querySelector('.sh-local-masthead .bh-canvas');
  var plate = document.querySelector('.sh-local-masthead .unified-plate');
  if (!canvas || !plate) return;

  var gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' })
        || canvas.getContext('experimental-webgl', { alpha: false });
  if (!gl) { plate.classList.add('bh-fallback'); return; }

  var VERT = 'attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }';

  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes;',
    'uniform vec2 uFocus;',      /* hole centre, 0..1 (x from left, y from bottom) */
    'uniform float uTanF;',      /* tan(fov/2) */
    'uniform float uDist;',
    'uniform float uElev;',      /* camera elevation, radians */
    'uniform float uGlow;',
    'uniform float uSteps;',

    'float hash21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }',
    'float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'float fbm(vec2 p){ float v = 0.0; float a = 0.55;',
    '  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.13; a *= 0.5; } return v; }',

    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / uRes;',                       /* 0..1, y up */
    '  vec2 ndc = (uv - uFocus) * 2.0;',
    '  ndc.x *= uRes.x / uRes.y;',

    /* camera: slightly below the disc plane, aimed at the hole */
    '  float ce = cos(uElev); float se = sin(uElev);',
    '  vec3 camPos = uDist * vec3(0.0, se, ce);',
    '  vec3 fwd = normalize(-camPos);',
    '  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));',
    '  vec3 up = cross(right, fwd);',
    '  vec3 dir = normalize(fwd + right * (ndc.x * uTanF) + up * (ndc.y * uTanF));',

    '  vec3 p = camPos;',
    '  vec3 v = dir;',
    '  vec3 hvec = cross(p, v);',
    '  float h2 = dot(hvec, hvec);',
    '  vec3 col = vec3(0.0);',
    '  bool captured = false;',
    '  for (int i = 0; i < 400; i++) {',
    '    if (float(i) >= uSteps) break;',
    '    float r = length(p);',
    '    if (r < 1.0) { captured = true; break; }',              /* event horizon (r_s = 1) */
    '    if (r > 70.0 && dot(p, v) > 0.0) break;',               /* escaped */
    '    float dt = max(0.08, r * 0.05);',
    '    vec3 a = -1.5 * h2 * p / (r * r * r * r * r);',         /* geodesic bending */
    '    v = normalize(v + a * dt);',
    '    vec3 pNext = p + v * dt;',
    /* disc plane crossing -> accretion emission (both passes; the lensed far side makes the halo) */
    '    if (p.y * pNext.y < 0.0) {',
    '      float t = p.y / (p.y - pNext.y);',
    '      vec3 hit = mix(p, pNext, t);',
    '      float rr = length(hit.xz);',
    '      if (rr > 2.2 && rr < 9.5) {',
    '        float ang = atan(hit.z, hit.x);',
    '        float streak = fbm(vec2(rr * 1.35, ang * 2.4));',
    '        streak = 0.35 + 0.65 * streak;',
    '        float band = smoothstep(9.5, 7.0, rr) * smoothstep(2.2, 3.1, rr);',
    '        vec3 dcol = mix(vec3(1.0, 0.93, 0.80), vec3(0.93, 0.42, 0.10), smoothstep(2.6, 9.0, rr));',
    '        vec3 tangent = normalize(vec3(-hit.z, 0.0, hit.x));',
    '        float doppler = clamp(1.0 + 0.75 * dot(v, tangent), 0.25, 2.2);',
    '        float emiss = band * streak * doppler * (2.4 / (0.4 + rr * rr * 0.06));',
    '        col += dcol * emiss * 0.55 * uGlow;',
    '      }',
    '    }',
    '    p = pNext;',
    '  }',

    /* pure black space for escaped rays — the disc is the only light source */
    '  float vig = smoothstep(1.25, 0.35, length(uv - vec2(0.5)));',
    '  col *= mix(0.72, 1.0, vig);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed');
    }
    return s;
  }

  var prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link failed');
  } catch (e) {
    plate.classList.add('bh-fallback');
    return;
  }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  var U = {
    res: gl.getUniformLocation(prog, 'uRes'),
    focus: gl.getUniformLocation(prog, 'uFocus'),
    tanF: gl.getUniformLocation(prog, 'uTanF'),
    dist: gl.getUniformLocation(prog, 'uDist'),
    elev: gl.getUniformLocation(prog, 'uElev'),
    glow: gl.getUniformLocation(prog, 'uGlow'),
    steps: gl.getUniformLocation(prog, 'uSteps'),
  };

  var narrowMQ = window.matchMedia ? window.matchMedia('(max-width: 767px)') : { matches: true };
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  /* Parameter set mirrors the reference demo's two layouts. */
  function params() {
    return narrowMQ.matches
      ? { focus: [0.5, 0.24], tanF: Math.tan((58 * Math.PI / 180) / 2), dist: 24, elev: -7 * Math.PI / 180, glow: 0.85, steps: 200, res: 0.6 }
      : { focus: [0.72, 0.54], tanF: Math.tan((42 * Math.PI / 180) / 2), dist: 24, elev: -5.5 * Math.PI / 180, glow: 1, steps: 300, res: 0.7 };
  }

  var rafPending = 0;
  function render() {
    rafPending = 0;
    var w = plate.clientWidth, h = plate.clientHeight;
    if (!w || !h) return;
    var prm = params();
    var dpr = Math.min(window.devicePixelRatio || 1, 2) * prm.res;
    var cw = Math.max(2, Math.round(w * dpr));
    var ch = Math.max(2, Math.round(h * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw; canvas.height = ch;
    }
    gl.viewport(0, 0, cw, ch);
    gl.uniform2f(U.res, cw, ch);
    gl.uniform2f(U.focus, prm.focus[0], prm.focus[1]);
    gl.uniform1f(U.tanF, prm.tanF);
    gl.uniform1f(U.dist, prm.dist);
    gl.uniform1f(U.elev, prm.elev);
    gl.uniform1f(U.glow, prm.glow);
    gl.uniform1f(U.steps, prm.steps);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function schedule() {
    if (!rafPending) rafPending = requestAnimationFrame(render);
  }

  var resizeT = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(schedule, 180);
  });
  if (narrowMQ.addEventListener) narrowMQ.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', function () {
    /* static render — nothing to pause; re-render once on return in case of DPR changes */
    if (!document.hidden) schedule();
  });
  /* first paint after layout settles (fonts/plate sizing) */
  if (reduceMQ.matches) {
    setTimeout(render, 60);
  } else {
    schedule();
  }
  setTimeout(schedule, 350);   /* late layout (fonts) can change plate height */
})();
