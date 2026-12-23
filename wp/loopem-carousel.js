/* SHLoopem — reusable physics card carousel (adapted from the Loopem Loan Carousel).
   Source: wp/loopem-carousel.js. Deploy to R2 as media/site/loopem-carousel.v1.js.
   Designed to be reused across studios: light aurora theme, 7 layout modes, spring physics,
   drag / wheel / keyboard / autoplay, reduced-motion safe. No dependencies.
   API: root.SHLoopem.mount(elOrSelector, opts) -> { goTo(i), setActive(id), destroy() }
   opts: {
     items: [{ id, name, badge, rate, note, pills[], image, alt, art (raw HTML/SVG overrides image), accent (css colour) }],
     mode: 'coverflow' | 'line' | 'arc' | 'wheel' | 'fan' | 'stack' | 'wave'  (default coverflow),
     wrap: true, auto: false, autoMs: 3500, picked: '<item id>',
     fullBleed: true  -> section stretches past the container to full viewport width,
     onPick: function (item) — fired on card click / Enter,
     ariaLabel: '...' }
   v1: initial extraction from the Loopem reference, re-themed to the site's light aurora
   palette (white cards, --ab-* tokens with standalone fallbacks), wheel handler only hijacks
   horizontal scroll (vertical keeps native page scroll).
   v2: onPick fires on ANY card click (side cards are pick intents, not just the centered one);
   autoplay stops on pointerdown (user takes control); card images eager (6 small files, no blank
   side cards mid-drag). v1 key burnt - never reference loopem-carousel.v1.js.
   v3: button and keyboard navigation also stop autoplay (manual control always wins). v2 burnt.
   v4: pointer capture is taken only once a real drag starts (>4px) - capturing on pointerdown
   retargeted the click event to the stage in Chrome, killing card pick clicks. v3 burnt. */
(function (root) {
  'use strict';
  var CSS_ID = 'sh-loopem-css';
  var CSS = [
    '.lc-root{position:relative;--lc-w:min(300px,74vw);--lc-h:calc(var(--lc-w)*1.3333);color:var(--ab-text,#0F172A);padding-block:4px;}',
    '.lc-root.lc-fullbleed{margin-inline:calc(50% - 50vw);overflow:hidden;}',
    '.lc-tick{width:1px;height:26px;margin:0 auto;background:linear-gradient(to bottom,rgba(79,70,229,0),rgba(79,70,229,.5),rgba(79,70,229,0));}',
    '.lc-tick-top{margin-bottom:10px}.lc-tick-bottom{margin-top:10px}',
    '.lc-stage{position:relative;width:100%;height:calc(var(--lc-h) + 44px);display:flex;align-items:center;justify-content:center;perspective:1100px;perspective-origin:50% 50%;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab;}',
    '.lc-stage.is-dragging{cursor:grabbing}',
    '.lc-stage:focus-visible{outline:2px solid var(--ab-indigo,#4F46E5);outline-offset:2px;border-radius:16px}',
    '.lc-track{position:relative;width:var(--lc-w);height:var(--lc-h);transform-style:preserve-3d;}',
    '.lc-card{position:absolute;inset:0;border-radius:22px;overflow:hidden;background:#fff;border:1px solid var(--ab-border,rgba(15,23,42,.08));box-shadow:0 18px 40px -18px rgba(15,23,42,.35),inset 0 1px 0 rgba(255,255,255,.8);display:flex;flex-direction:column;text-align:left;backface-visibility:hidden;cursor:pointer;}',
    '.lc-card.is-active{border-color:color-mix(in srgb,var(--lc-accent,#4F46E5) 45%,#fff);box-shadow:0 0 0 3px color-mix(in srgb,var(--lc-accent,#4F46E5) 16%,transparent),0 24px 52px -20px rgba(15,23,42,.42);}',
    '.lc-art{flex:1;min-height:0;background:color-mix(in srgb,var(--lc-accent,#4F46E5) 9%,#fff);display:flex;align-items:center;justify-content:center;overflow:hidden;pointer-events:none;}',
    '.lc-art img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply;display:block;}',
    '.lc-art svg{width:100%;height:100%;display:block;}',
    '.lc-info{padding:12px 14px 13px;background:#fff;border-top:1px solid var(--ab-border,rgba(15,23,42,.08));}',
    '.lc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;}',
    '.lc-title{font-size:14px;font-weight:700;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.lc-badge{flex-shrink:0;padding:3px 9px;border-radius:999px;font-size:10.5px;font-weight:600;white-space:nowrap;color:var(--lc-accent,#4F46E5);background:color-mix(in srgb,var(--lc-accent,#4F46E5) 11%,#fff);border:1px solid color-mix(in srgb,var(--lc-accent,#4F46E5) 28%,transparent);}',
    '.lc-rate{font-size:26px;font-weight:800;letter-spacing:-.03em;line-height:1.05;color:var(--lc-accent,#4F46E5);}',
    '.lc-rate span{font-size:12px;font-weight:600;letter-spacing:0;color:var(--ab-muted,#475569);}',
    '.lc-note{font-size:11.5px;line-height:1.35;color:var(--ab-muted,#475569);margin:5px 0 9px;min-height:31px;}',
    '.lc-pills{display:flex;flex-wrap:wrap;gap:6px;}',
    '.lc-pill{padding:4px 10px;border-radius:999px;font-size:10.5px;font-weight:600;background:rgba(15,23,42,.05);border:1px solid var(--ab-border,rgba(15,23,42,.08));color:#334155;}',
    '.lc-bar{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:14px;max-width:1180px;margin:0 auto;padding:12px 10px 2px;}',
    '.lc-eyebrow{display:block;font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--ab-muted,#475569);margin-bottom:2px;}',
    '.lc-name{font-size:17px;font-weight:700;letter-spacing:-.02em;}',
    '.lc-transport{display:flex;gap:8px;}',
    '.lc-btn{width:40px;height:40px;border-radius:11px;border:1px solid var(--ab-border,rgba(15,23,42,.08));background:#fff;color:var(--ab-text,#0F172A);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color 140ms ease,border-color 140ms ease,transform 100ms ease;}',
    '.lc-btn:hover:not(:disabled){background:#F1F5F9;border-color:var(--ab-border-strong,rgba(15,23,42,.16));}',
    '.lc-btn:active:not(:disabled){transform:scale(.95);}',
    '.lc-btn:disabled{opacity:.35;cursor:not-allowed;}',
    '.lc-btn:focus-visible{outline:2px solid var(--ab-indigo,#4F46E5);outline-offset:2px;}',
    '.lc-btn svg{width:16px;height:16px;}',
    '.lc-hint{text-align:right;font-size:11px;color:var(--ab-muted,#475569);}',
    '@media (max-width:760px){.lc-root{--lc-w:min(258px,72vw)}.lc-bar{grid-template-columns:1fr;justify-items:center;text-align:center;gap:10px}.lc-selected{text-align:center}.lc-hint{display:none}}',
    '@media (prefers-reduced-motion:reduce){.lc-btn,.lc-card{transition:none}}'
  ].join('\n');

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* place(d) -> {x,y,rotateY,rotateZ,scale,opacity,z} for signed card distance d */
  function place(mode, d, w) {
    var abs = Math.abs(d), sign = d === 0 ? 0 : Math.sign(d), step = Math.max(190, w * 0.72);
    switch (mode) {
      case 'line': return { x: d * (w * 1.08), y: 0, rotateY: 0, rotateZ: 0, scale: 1 - Math.min(abs * 0.06, 0.18), opacity: clamp(1 - Math.max(0, abs - 1.5) * 0.35, 0.18, 1), z: Math.round(100 - abs * 10) };
      case 'arc': return { x: d * (w * 0.92), y: abs * abs * 22, rotateY: -d * 8, rotateZ: d * 6, scale: 1 - Math.min(abs * 0.08, 0.28), opacity: clamp(1 - Math.max(0, abs - 1.6) * 0.38, 0.15, 1), z: Math.round(100 - abs * 12) };
      case 'wheel': return { x: Math.sin(d * 0.52) * (w * 1.55), y: (1 - Math.cos(d * 0.52)) * 96, rotateY: -d * 24, rotateZ: d * 10, scale: 1 - Math.min(abs * 0.14, 0.42), opacity: clamp(1 - Math.max(0, abs - 1.4) * 0.45, 0, 1), z: Math.round(100 - abs * 18) };
      case 'fan': return { x: d * (w * 0.52), y: abs * 18, rotateY: -d * 6, rotateZ: d * 9, scale: 1 - Math.min(abs * 0.06, 0.24), opacity: clamp(1 - Math.max(0, abs - 2) * 0.35, 0.2, 1), z: Math.round(100 - abs * 10) };
      case 'stack': return { x: d < 0 ? d * (w * 0.85) : d * 28, y: d < 0 ? 0 : d * 8, rotateY: d < 0 ? 12 : -4 * d, rotateZ: d < 0 ? -4 : d * 1.5, scale: d < 0 ? 1 - abs * 0.04 : Math.max(0.72, 1 - d * 0.09), opacity: d < -1.1 ? 0 : clamp(1 - Math.max(0, abs - 2.2) * 0.35, 0.2, 1), z: Math.round(100 - abs * 14) };
      case 'wave': return { x: d * (w * 0.88), y: Math.sin(d * 1.45) * 44, rotateY: -d * 16, rotateZ: Math.cos(d * 1.2) * 4, scale: 1 - Math.min(abs * 0.1, 0.3), opacity: clamp(1 - Math.max(0, abs - 1.6) * 0.36, 0.2, 1), z: Math.round(100 - abs * 12) };
      case 'coverflow':
      default: return { x: sign * Math.min(abs, 1) * step + Math.max(0, abs - 1) * sign * (step * 0.56), y: abs * 4, rotateY: clamp(-d * 34, -56, 56), rotateZ: 0, scale: 1 - Math.min(abs * 0.13, 0.34), opacity: clamp(1 - Math.max(0, abs - 1.8) * 0.38, 0.22, 1), z: Math.round(100 - abs * 15) };
    }
  }

  var ICONS = {
    first: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 20 9 12l10-8v16Z"/><path d="M5 19V5"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    last: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4l10 8-10 8V4Z"/><path d="M19 5v14"/></svg>'
  };

  function mount(target, opts) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el || !opts || !opts.items || !opts.items.length) return null;
    if (!document.getElementById(CSS_ID)) {
      var st = document.createElement('style'); st.id = CSS_ID; st.textContent = CSS; document.head.appendChild(st);
    }

    var items = opts.items;
    var count = items.length;
    var s = {
      mode: opts.mode || 'coverflow', offset: 0, target: 0, velocity: 0,
      wrap: opts.wrap !== false, autoMs: opts.autoMs || 3500,
      dragging: false, dragStartX: 0, dragStartOffset: 0, dragDistance: 0,
      lastPointerX: 0, lastPointerTime: 0, rafId: 0, lastFrame: 0, autoTimer: 0, active: -1, cardW: 300
    };
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    el.className = 'lc-root' + (opts.fullBleed ? ' lc-fullbleed' : '') + (el.className && el.className.indexOf('lc-root') < 0 ? ' ' + el.className : '');
    el.innerHTML =
      '<div class="lc-tick lc-tick-top" aria-hidden="true"></div>' +
      '<div class="lc-stage" role="listbox" tabindex="0"' + (opts.ariaLabel ? ' aria-label="' + esc(opts.ariaLabel) + '"' : '') + '><div class="lc-track"></div></div>' +
      '<div class="lc-tick lc-tick-bottom" aria-hidden="true"></div>' +
      '<footer class="lc-bar">' +
        '<div class="lc-selected"><span class="lc-eyebrow">Selected</span><span class="lc-name"></span></div>' +
        '<div class="lc-transport" role="group" aria-label="Carousel navigation">' +
          '<button class="lc-btn" type="button" data-lc="first" aria-label="First">' + ICONS.first + '</button>' +
          '<button class="lc-btn" type="button" data-lc="prev" aria-label="Previous">' + ICONS.prev + '</button>' +
          '<button class="lc-btn" type="button" data-lc="play" aria-label="Toggle autoplay" aria-pressed="false">' + ICONS.play + '</button>' +
          '<button class="lc-btn" type="button" data-lc="next" aria-label="Next">' + ICONS.next + '</button>' +
          '<button class="lc-btn" type="button" data-lc="last" aria-label="Last">' + ICONS.last + '</button>' +
        '</div>' +
        '<div class="lc-hint">Drag, scroll sideways or use arrow keys</div>' +
      '</footer>';

    var stage = el.querySelector('.lc-stage'), track = el.querySelector('.lc-track');
    var nameEl = el.querySelector('.lc-name'), playBtn = el.querySelector('[data-lc="play"]');
    var cards = [];

    items.forEach(function (it, i) {
      var card = document.createElement('div');
      card.className = 'lc-card';
      card.id = 'lc-opt-' + i;
      card.setAttribute('role', 'option');
      card.setAttribute('aria-selected', 'false');
      card.setAttribute('aria-label', it.name + ', ' + it.rate + ' p.a. from');
      if (it.accent) card.style.setProperty('--lc-accent', it.accent);
      var art = it.art ? '<div class="lc-art">' + it.art + '</div>'
        : '<div class="lc-art"><img src="' + esc(it.image) + '" alt="' + esc(it.alt || it.name) + '" decoding="async"></div>'; // eager: 6 small images, avoids blank side cards during drag
      card.innerHTML = art +
        '<div class="lc-info">' +
          '<div class="lc-head"><span class="lc-title">' + esc(it.name) + '</span>' + (it.badge ? '<span class="lc-badge">' + esc(it.badge) + '</span>' : '') + '</div>' +
          '<div class="lc-rate">' + esc(it.rate) + '<span> p.a. from</span></div>' +
          '<p class="lc-note">' + esc(it.note) + '</p>' +
          '<div class="lc-pills">' + (it.pills || []).map(function (p) { return '<span class="lc-pill">' + esc(p) + '</span>'; }).join('') + '</div>' +
        '</div>';
      card.addEventListener('click', function () {
        if (s.dragDistance > 6) return;
        var d = shortest(i, s.offset);
        if (Math.abs(d) > 0.05) goTo(Math.round(s.offset) + Math.round(d));
        if (opts.onPick) opts.onPick(it); // any card click is a pick intent, not just the centered one
      });
      track.appendChild(card);
      cards.push(card);
    });

    function wrapIdx(v) { return ((v % count) + count) % count; }
    function shortest(i, off) {
      var d = i - off;
      if (s.wrap) d = ((((d + count / 2) % count) + count) % count) - count / 2;
      return d;
    }
    function measure() {
      var r = track.getBoundingClientRect();
      if (r.width > 0) s.cardW = r.width;
    }
    function setActiveUI(idx) {
      s.active = idx;
      nameEl.textContent = items[idx].name;
      stage.setAttribute('aria-activedescendant', 'lc-opt-' + idx);
      cards.forEach(function (c, i) {
        c.setAttribute('aria-selected', String(i === idx));
        c.classList.toggle('is-active', i === idx);
      });
      var dis = !s.wrap;
      el.querySelector('[data-lc="first"]').disabled = dis && Math.round(s.target) <= 0;
      el.querySelector('[data-lc="prev"]').disabled = dis && Math.round(s.target) <= 0;
      el.querySelector('[data-lc="next"]').disabled = dis && Math.round(s.target) >= count - 1;
      el.querySelector('[data-lc="last"]').disabled = dis && Math.round(s.target) >= count - 1;
    }
    function render() {
      for (var i = 0; i < count; i++) {
        var p = place(s.mode, shortest(i, s.offset), s.cardW);
        var c = cards[i];
        c.style.transform = 'translate3d(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px,0) rotateY(' + p.rotateY.toFixed(2) + 'deg) rotateZ(' + p.rotateZ.toFixed(2) + 'deg) scale(' + p.scale.toFixed(3) + ')';
        c.style.opacity = p.opacity.toFixed(3);
        c.style.zIndex = String(p.z);
        c.style.pointerEvents = p.opacity < 0.08 ? 'none' : 'auto';
      }
      var a = wrapIdx(Math.round(s.offset));
      if (a !== s.active) setActiveUI(a);
    }
    function tick(now) {
      var dt = Math.min((now - s.lastFrame) / 1000, 0.05);
      s.lastFrame = now;
      if (!s.dragging) {
        s.velocity += ((s.target - s.offset) * 170 - s.velocity * 22) * dt;
        s.offset += s.velocity * dt;
        if (Math.abs(s.target - s.offset) < 0.0015 && Math.abs(s.velocity) < 0.002) {
          s.offset = s.target; s.velocity = 0; s.rafId = 0;
          render(); setActiveUI(wrapIdx(Math.round(s.offset)));
          return;
        }
      }
      render();
      s.rafId = requestAnimationFrame(tick);
    }
    function startTicker() {
      if (s.rafId) return;
      s.lastFrame = performance.now();
      s.rafId = requestAnimationFrame(tick);
    }
    function goTo(i) {
      s.target = s.wrap ? i : clamp(i, 0, count - 1);
      startTicker();
      setActiveUI(wrapIdx(Math.round(s.target)));
    }
    function stepBy(d) { goTo(Math.round(s.target) + d); }
    function stopAuto() {
      s.auto = false; clearInterval(s.autoTimer); s.autoTimer = 0;
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.innerHTML = ICONS.play;
    }
    function toggleAuto() {
      if (s.auto) { stopAuto(); return; }
      if (reduced.matches) return;
      s.auto = true;
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.innerHTML = ICONS.pause;
      s.autoTimer = setInterval(function () { if (!s.dragging) stepBy(1); }, s.autoMs);
    }

    el.querySelector('[data-lc="first"]').addEventListener('click', function () { if (s.auto) stopAuto(); goTo(0); });
    el.querySelector('[data-lc="prev"]').addEventListener('click', function () { if (s.auto) stopAuto(); stepBy(-1); });
    el.querySelector('[data-lc="next"]').addEventListener('click', function () { if (s.auto) stopAuto(); stepBy(1); });
    el.querySelector('[data-lc="last"]').addEventListener('click', function () { if (s.auto) stopAuto(); goTo(count - 1); });
    playBtn.addEventListener('click', toggleAuto);

    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (s.auto) stopAuto(); // any direct interaction hands control back to the user
      s.dragging = true;
      s.dragStartX = e.clientX; s.dragStartOffset = s.offset; s.dragDistance = 0;
      s.lastPointerX = e.clientX; s.lastPointerTime = performance.now(); s.velocity = 0;
      startTicker();
    });
    stage.addEventListener('pointermove', function (e) {
      if (!s.dragging) return;
      var dx = e.clientX - s.dragStartX;
      s.dragDistance = Math.max(s.dragDistance, Math.abs(dx));
      if (s.dragDistance > 4 && !s._captured) { // capture only once a real drag starts - capturing on pointerdown retargets the click to the stage in Chrome
        try { stage.setPointerCapture(e.pointerId); s._captured = true; } catch (err) { /* pointer gone */ }
        stage.classList.add('is-dragging');
      }
      var ppi = Math.max(160, s.cardW * 0.72);
      s.offset = s.wrap ? s.dragStartOffset - dx / ppi : clamp(s.dragStartOffset - dx / ppi, -0.35, count - 0.65);
      var now = performance.now();
      s.velocity = -((e.clientX - s.lastPointerX) / ppi) / (Math.max(now - s.lastPointerTime, 1) / 1000);
      s.lastPointerX = e.clientX; s.lastPointerTime = now;
    });
    function endDrag(e) {
      if (!s.dragging) return;
      s.dragging = false;
      stage.classList.remove('is-dragging');
      if (s._captured) { try { stage.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ } s._captured = false; }
      goTo(Math.round(s.offset + clamp(s.velocity * 0.16, -1.2, 1.2)));
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    stage.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scroll stays native
      e.preventDefault();
      s._wheelAcc = (s._wheelAcc || 0) + e.deltaX;
      if (Math.abs(s._wheelAcc) > 65) { stepBy(s._wheelAcc > 0 ? 1 : -1); s._wheelAcc = 0; }
    }, { passive: false });

    stage.addEventListener('keydown', function (e) {
      var nav = true;
      switch (e.key) {
        case 'ArrowRight': e.preventDefault(); stepBy(1); break;
        case 'ArrowLeft': e.preventDefault(); stepBy(-1); break;
        case 'PageDown': e.preventDefault(); stepBy(2); break;
        case 'PageUp': e.preventDefault(); stepBy(-2); break;
        case 'Home': e.preventDefault(); goTo(0); break;
        case 'End': e.preventDefault(); goTo(count - 1); break;
        case 'Enter': case ' ': {
          var it = items[wrapIdx(Math.round(s.target))];
          e.preventDefault();
          if (opts.onPick) opts.onPick(it);
          break;
        }
        default: nav = false;
      }
      if (nav && s.auto) stopAuto();
    });

    var onResize = function () { measure(); render(); };
    window.addEventListener('resize', onResize);
    var onRm = function (e) { if (e.matches && s.auto) stopAuto(); };
    if (reduced.addEventListener) reduced.addEventListener('change', onRm);

    measure();
    var startIdx = Math.max(0, items.map(function (i) { return i.id; }).indexOf(opts.picked));
    if (s.wrap && startIdx > 0) { s.offset = startIdx; s.target = startIdx; }
    setActiveUI(startIdx);
    render();
    if (opts.auto && !reduced.matches) toggleAuto();

    return {
      goTo: goTo,
      setActive: function (id) {
        var i = items.map(function (x) { return x.id; }).indexOf(id);
        if (i >= 0) { s.offset = i; s.target = i; render(); setActiveUI(i); }
      },
      destroy: function () {
        stopAuto();
        if (s.rafId) cancelAnimationFrame(s.rafId);
        window.removeEventListener('resize', onResize);
        if (reduced.removeEventListener) reduced.removeEventListener('change', onRm);
        el.innerHTML = '';
      }
    };
  }

  root.SHLoopem = { mount: mount, place: place };
})(window);
