/* Celebrity spotlight band - glassy coverflow carousel (owner-approved 21st.dev reference,
   rebuilt vanilla): clean poster cards, caption + counter dock below the stage, glass CTA on
   the centred card, drag/keyboard/autoplay with reduced-motion support.
   Mounted by the news feed hook in the Entertainment (India) / Culture (International) views.
   Data: /wp-json/saralhelp/v1/celebrity?region=india|intl (mu-plugin saralhelp-celebrity.php). */
(function () {
  'use strict';

  var API = '/wp-json/saralhelp/v1/celebrity';
  var AUTOPLAY_MS = 4600;
  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  // an MQL object is always truthy - test .matches, not the object
  function isReduced() { return !!(reduceMq && reduceMq.matches); }
  var cache = {};   // region -> { items } - remounts on region switches are instant after the first mount

  function el(tag, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  function fetchRegion(region) {
    if (cache[region]) return Promise.resolve(cache[region]);
    return fetch(API + '?region=' + region, { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (j) {
        if (j && j.items) cache[region] = j;
        return j;
      });
  }

  var CHEV_L = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var CHEV_R = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  var IC_PAUSE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  var IC_PLAY = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>';
  var IC_CTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><polyline points="13 6 19 12 13 18"/></svg>';

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /**
   * mount({ parent, before, region, label }) -> { el, destroy }
   * parent/before: insertion point (band goes before `before`, or appends to parent).
   * region: 'india' | 'intl'.  label: visible region tag ("India" / "International").
   */
  function mount(opts) {
    var parent = opts.parent, before = opts.before || null;
    var region = opts.region, label = opts.label || '';
    var items = [], N = 0, pos = 0, posF = 0;
    var step = 0, dragging = false, suppressClick = false;
    var timer = 0, playing = !isReduced();
    var destroyed = false;
    var band, track, stage, cta, hl, meta, countCur, countAll, btnPrev, btnNext, btnPlay, credit, sr;

    band = el('section', 'shf-celeband');
    band.setAttribute('aria-labelledby', 'sh-ceb-h2');

    var head = el('div', 'shf-ceb-head');
    var h2 = el('h2', 'shf-ceb-title');
    h2.id = 'sh-ceb-h2';
    h2.textContent = 'Celebrity spotlight';
    var tag = el('span', 'shf-ceb-region');
    tag.textContent = label;
    head.appendChild(h2); head.appendChild(tag);
    band.appendChild(head);

    stage = el('div', 'shf-ceb-stage');
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-roledescription', 'carousel');
    stage.setAttribute('aria-labelledby', 'sh-ceb-h2');
    stage.setAttribute('tabindex', '0');
    track = el('div', 'shf-ceb-track');
    stage.appendChild(track);
    // the reference's "Watch trailer" slot: glass pill on the centred card -> "Read story".
    // aria-hidden + tabindex -1: a visual duplicate of the centred card link, not a second tab stop.
    cta = el('a', 'shf-ceb-cta');
    cta.setAttribute('aria-hidden', 'true');
    cta.setAttribute('tabindex', '-1');
    cta.innerHTML = IC_CTA + '<span>Read story</span>';
    stage.appendChild(cta);
    band.appendChild(stage);

    var cap = el('div', 'shf-ceb-cap');
    hl = el('a', 'shf-ceb-headline');
    meta = el('span', 'shf-ceb-meta');
    cap.appendChild(hl); cap.appendChild(meta);
    band.appendChild(cap);

    var dock = el('div', 'shf-ceb-dock');
    var count = el('span', 'shf-ceb-count');
    count.setAttribute('aria-hidden', 'true');   // the live region carries position for AT
    countCur = el('b'); countCur.textContent = '01';
    countAll = document.createTextNode(' / 01');
    count.appendChild(countCur); count.appendChild(countAll);
    btnPrev = el('button', 'shf-ceb-btn');
    btnPrev.type = 'button';
    btnPrev.setAttribute('aria-label', 'Previous story');
    btnPrev.innerHTML = CHEV_L;
    btnPlay = el('button', 'shf-ceb-btn is-main');
    btnPlay.type = 'button';
    btnPlay.setAttribute('aria-label', 'Pause auto-advance');   // named from creation - setPlaying only refines it
    btnPlay.innerHTML = IC_PAUSE;
    btnNext = el('button', 'shf-ceb-btn');
    btnNext.type = 'button';
    btnNext.setAttribute('aria-label', 'Next story');
    btnNext.innerHTML = CHEV_R;
    dock.appendChild(count); dock.appendChild(btnPrev); dock.appendChild(btnPlay); dock.appendChild(btnNext);
    band.appendChild(dock);

    var hint = el('p', 'shf-ceb-hint');
    hint.innerHTML = 'Drag to explore or <span class="shf-ceb-kbd">\u2190 \u2192</span> to browse';
    band.appendChild(hint);

    credit = el('p', 'shf-ceb-credit');
    band.appendChild(credit);

    sr = el('p', 'shf-ceb-sr');
    sr.setAttribute('role', 'status');
    sr.setAttribute('aria-live', 'polite');
    band.appendChild(sr);

    function wrapIdx(i) { return ((i % N) + N) % N; }

    // ---------- glide engine: posF eases toward pos with rAF exponential ease-out ----------
    var raf = 0;
    function tick() {
      raf = 0;
      var diff = pos - posF;
      if (Math.abs(diff) < 0.0015) {            // settled
        posF = pos;
        render();
        return;
      }
      posF += diff * 0.16;                      // glide: big moves fast, settle slow (premium feel)
      render();
      raf = requestAnimationFrame(tick);
    }
    function glide() {
      if (destroyed || dragging || raf) return;
      if (isReduced()) { posF = pos; render(); return; }   // reduced motion: no animation
      raf = requestAnimationFrame(tick);
    }
    function stopGlide() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    function render() {
      var n = N;
      if (!n) return;
      for (var i = 0; i < n; i++) {
        var card = track.children[i];
        var d = i - posF;
        d = ((d % n) + n) % n;
        if (d > n / 2) d -= n;                     // shortest signed cyclic distance
        var ad = Math.abs(d);
        var near = Math.min(ad, 2);
        // proportional rotation/scale/opacity: every value moves smoothly through the whole motion
        var rot = Math.max(-30, Math.min(30, -d * 30));
        card.style.transform =
          'translate3d(' + Math.round(d * step) + 'px,' + Math.round(-Math.min(ad, 2) * 8) + 'px,' + Math.round(-near * 120) + 'px)' +
          ' rotateY(' + rot.toFixed(2) + 'deg) scale(' + (1 - near * 0.1).toFixed(3) + ')';
        card.style.opacity = String(Math.max(0.35, 1 - near * 0.24));
        card.style.zIndex = String(20 - Math.round(ad));
        card.style.visibility = ad <= 2.4 ? 'visible' : 'hidden';
        var centered = wrapIdx(Math.round(pos)) === i;
        card.tabIndex = centered ? 0 : -1;
      }
      var cur = wrapIdx(Math.round(pos));
      var it = items[cur];
      countCur.textContent = pad2(cur + 1);
      countAll.textContent = ' / ' + pad2(n);
      if (it) {
        hl.href = it.link || '#';
        hl.textContent = it.title || '';
        var names = it.names && it.names.length ? it.names.join(', ') : '';
        meta.textContent = '';
        if (names) {
          var b = document.createElement('b');
          b.textContent = names;
          meta.appendChild(b);
          if (it.source) meta.appendChild(document.createTextNode(' \u00B7 ' + it.source));
        } else if (it.source) {
          meta.textContent = it.source;
        }
        credit.textContent = it.credit || '';
        cta.href = it.link || '#';
      }
    }

    function announce() {
      var it = items[wrapIdx(pos)];
      if (it) sr.textContent = 'Story ' + (wrapIdx(pos) + 1) + ' of ' + N + ': ' + it.title;
    }

    function goTo(i, user) {
      pos = wrapIdx(i);
      glide();                                    // ease to the new card instead of snapping
      if (user) { announce(); restart(); }
    }

    function startTimer() {
      if (isReduced() || destroyed || N < 2) return;
      stopTimer();
      timer = setInterval(function () {
        if (!document.hidden) { pos = wrapIdx(pos + 1); glide(); }
      }, AUTOPLAY_MS);
    }
    function stopTimer() {
      if (timer) { clearInterval(timer); timer = 0; }
    }
    function restart() {
      if (playing && !isReduced()) startTimer();
    }
    function setPlaying(on) {
      playing = on;
      btnPlay.innerHTML = on ? IC_PAUSE : IC_PLAY;
      btnPlay.setAttribute('aria-label', on ? 'Pause auto-advance' : 'Resume auto-advance');
      btnPlay.setAttribute('aria-pressed', String(on));
      if (on) startTimer(); else stopTimer();
    }

    // ---------- pointer drag with intent (port of the feed reel's engine) ----------
    // 1:1 while dragging, then release glides to the nearest card - a fast fling carries momentum.
    var sx = null, startPosF = 0, lastX = 0, lastT = 0, vx = 0;   // vx: px/ms, smoothed
    function onDown(e) {
      if (e.button && e.button !== 0) return;
      stopGlide();
      dragging = false;
      suppressClick = false;
      sx = e.clientX;
      startPosF = posF;
      lastX = e.clientX; lastT = e.timeStamp; vx = 0;
    }
    function onMove(e) {
      if (sx == null) return;
      var dx = e.clientX - sx;
      if (!dragging && Math.abs(dx) > 8) {
        dragging = true;
        suppressClick = true;
        stopTimer();
        stopGlide();
        if (stage.setPointerCapture) {
          try { stage.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
        }
      }
      if (dragging) {
        posF = startPosF - dx / step;
        if (lastT) {
          var dt = Math.max(1, e.timeStamp - lastT);
          vx = 0.75 * vx + 0.25 * ((e.clientX - lastX) / dt);
        }
        lastX = e.clientX; lastT = e.timeStamp;
        render();
      }
    }
    function onUp() {
      if (sx == null) return;
      sx = null;
      if (dragging) {
        // project ~160ms of momentum onto the track, then settle on the nearest card
        var target = Math.round(posF - (vx * 160) / step);
        var near = Math.round(posF);
        if (target > near + 2) target = near + 2;      // a fling never skips more than two cards
        if (target < near - 2) target = near - 2;
        pos = wrapIdx(target);
        dragging = false;
        glide();
      }
      restart();
    }
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('lostpointercapture', onUp);
    // a drag must never also navigate the centred card or CTA
    stage.addEventListener('click', function (e) {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
    }, true);

    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(pos - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(pos + 1, true); }
    });
    stage.addEventListener('pointerenter', function () { stopTimer(); });
    stage.addEventListener('pointerleave', function () { restart(); });
    stage.addEventListener('focusin', function () { stopTimer(); });
    stage.addEventListener('focusout', function () { restart(); });

    btnPrev.addEventListener('click', function () { goTo(pos - 1, true); });
    btnNext.addEventListener('click', function () { goTo(pos + 1, true); });
    btnPlay.addEventListener('click', function () { setPlaying(!playing); });

    (parent || document.body).insertBefore(band, before);

    // ---------- build from the endpoint ----------
    fetchRegion(region).then(function (j) {
      if (destroyed || !j) return;
      items = j.items || [];
      N = items.length;
      if (!N) { band.hidden = true; return; }        // never ship an empty band
      items.forEach(function (it, i) {
        var card = el('a', 'shf-ceb-card' + (it.image ? '' : ' shf-ceb-noimg'));
        card.href = it.link || '#';
        card.setAttribute('data-initial', ((it.names && it.names[0] ? it.names[0] : '?').trim().charAt(0) || '?'));
        if (it.image) {
          var img = document.createElement('img');
          img.className = 'shf-ceb-photo';
          img.src = it.image;
          img.width = 640; img.height = 832;
          img.alt = (it.names && it.names.length ? it.names.join(', ') : it.title);
          img.decoding = 'async';
          if (i === 0) { img.setAttribute('fetchpriority', 'high'); }
          else { img.loading = 'lazy'; }
          card.appendChild(img);
        }
        track.appendChild(card);
      });
      step = measure();
      if (!step) step = 360;
      pos = 0; posF = 0;
      render();
      announce();
      setPlaying(playing);   // syncs button (off under reduced motion) + starts timer
      // warm the other region once the band is up
      var other = region === 'india' ? 'intl' : 'india';
      if (!cache[other]) {
        (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(function () {
          if (!destroyed) fetchRegion(other).catch(function () { /* warming is best-effort */ });
        });
      }
    }).catch(function () {
      if (destroyed) return;
      band.textContent = '';
      var err = el('p', 'shf-ceb-err');
      err.setAttribute('role', 'status');
      err.textContent = 'Celebrity spotlight is unavailable right now.';
      band.appendChild(err);
    });

    function measure() {
      var w = track.children.length ? Math.round(track.children[0].getBoundingClientRect().width) : 0;
      var cardW = w || 340;
      return Math.round(cardW * 1.06);   // card width + small gap (reference spacing: cards nearly touch)
    }
    var rz = 0;
    function onResize() {
      clearTimeout(rz);
      rz = setTimeout(function () {
        if (destroyed) return;
        var s = measure();
        if (s) { step = s; render(); }
      }, 160);
    }
    window.addEventListener('resize', onResize, { passive: true });

    return {
      el: band,
      destroy: function () {
        destroyed = true;
        stopTimer();
        stopGlide();
        clearTimeout(rz);
        window.removeEventListener('resize', onResize);
        if (band.parentNode) band.parentNode.removeChild(band);
      }
    };
  }

  window.shCelebFlow = {
    mount: mount,
    prefetch: function (region) { fetchRegion(region).catch(function () {}); }
  };
})();
