/* SaralHelp landing — Snapa-led demo behaviour. No dependencies.
   Hero drift is on at every viewport with motion allowed (html.pin);
   reduced motion renders everything as a plain vertical stack.
   Live data (falls back to the in-page snapshot, marked as Snapshot):
   markets        -> saralhelp.com/media/site/data/finance-live.json
   fuel / bullion -> saralhelp.com/wp-json/local/v1/{prices,bullion} (hero price cards, Delhi)
   news           -> saralhelp.com/wp-json/wp/v2/posts (+ /media for images) */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var API = window.__SH_API || 'https://saralhelp.com';
  // Every viewport with motion allowed pins the hero (desktop, tablet, phone, landscape): mobile gets the desktop behaviour.
  var PIN_MQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)') : { matches: false };

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function el(tag, cls, text) {
    var n = d.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var T = 12000; // upstream caches can take several seconds on first hit
  function getJSON(url, ms) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, ms || T);
    return fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' }, credentials: 'omit', mode: 'cors' })
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.text(); })
      // feed bodies can start with a BOM; JSON.parse rejects it
      .then(function (t) { clearTimeout(timer); return JSON.parse(t.replace(/^[\uFEFF\uFFFD?\s]+/, '')); })
      .catch(function (e) { clearTimeout(timer); throw e; });
  }
  function decode(html) {
    try {
      var doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
      return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (e) { return ''; }
  }
  var fallback = {};
  try { fallback = JSON.parse($('#sh-fallback').textContent); } catch (e) {}

  /* ---------- theme: Paper / Ink ---------- */
  function setTheme(t) {
    t = t === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', t);
    $$('[data-theme-set]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-theme-set') === t ? 'true' : 'false'); });
    var m = $('#metaTheme');
    if (m) { m.setAttribute('content', '#000000'); }
    try { localStorage.setItem('sh-landing-theme', t); } catch (e) {}
  }
  $$('[data-theme-set]').forEach(function (b) {
    b.addEventListener('click', function () { setTheme(b.getAttribute('data-theme-set')); });
  });
  setTheme(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

  /* ============ header: 6-desk liquid menu + sky toggle
   (ports of 21st.dev components: Liquid Glass Tab Bar by @floodesign,
   extended stage geometry to six desks; sky toggle rebuilt from
   @ravikatiyar162's Sky Toggle; drawer/frost idioms local) ============ */
(function () {
  var nav = document.querySelector('.sh-nav'), sky = document.getElementById('shSkyToggle');
  var root = document.documentElement;
  if (!nav || !sky) { return; }

  /* ---- six-desk liquid tab bar ---- */
  var B6 = [290, 560, 830, 1100, 1370, 1640], PL = 140;
  var S = B6.map(function (cx, n) {
    return { lens: cx, x: B6.map(function (v, j) {
      return v + (j < n ? -1 : j > n ? 1 : 0) * 12 * Math.min(Math.abs(j - n), 2);
    }) };
  });
  var stage = nav.querySelector('.lgt-stage');
  var lens = nav.querySelector('.lens'), rim = nav.querySelector('.rim');
  var refrs = nav.querySelectorAll('.refr'), lc = nav.querySelector('.lc');
  var items = Array.prototype.slice.call(nav.querySelectorAll('.item'));
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cur = { lens: S[0].lens, x: S[0].x.slice() }, raf = 0;

  function paint() {
    var L = cur.lens - 245;
    lens.style.left = rim.style.left = L + 'px';
    lens.style.setProperty('--L', L + 'px');
    refrs[0].style.left = refrs[1].style.left = (PL - L) + 'px';
    lc.style.left = (L - PL) + 'px';
    items.forEach(function (el, j) { el.style.left = cur.x[j] + 'px'; });
  }
  function fit() {
    var k = Math.max(0.12, Math.min(0.26, (nav.clientWidth - 16) / 1880));
    stage.style.transform = 'scale(' + k + ') translate(-50%,-50%)';
  }
  if (window.ResizeObserver) { new ResizeObserver(fit).observe(nav); }
  window.addEventListener('resize', fit);
  fit(); paint();

  /* damped spring (~14% overshoot): same constants as the original component */
  var z = 0.53, wn = 11.1, wd = wn * Math.sqrt(1 - z * z), kz = z / Math.sqrt(1 - z * z);
  function sp(t) { return t <= 0 ? 0 : 1 - Math.exp(-z * wn * t) * (Math.cos(wd * t) + kz * Math.sin(wd * t)); }
  items.forEach(function (el, n) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      items.forEach(function (o, j) { o.classList.toggle('on', j === n); });
      var from = { lens: cur.lens, x: cur.x.slice() }, to = S[n];
      cancelAnimationFrame(raf);
      if (reduce) { cur = { lens: to.lens, x: to.x.slice() }; paint(); }
      else {
        var t0 = performance.now();
        (function tick(now) {
          var t = (now - t0) / 1000, p = t > 1.2 ? 1 : sp(t);
          cur = { lens: from.lens + (to.lens - from.lens) * p, x: from.x.map(function (v, j) { return v + (to.x[j] - v) * p; }) };
          paint();
          if (p < 1) { raf = requestAnimationFrame(tick); }
        })(t0);
      }
      var href = el.getAttribute('href');
      window.setTimeout(function () { window.location.href = href; }, reduce ? 0 : 330);
    });
  });

  /* ---- sky toggle: same Paper/Ink system, one playful switch ---- */
  function syncSky() {
    sky.setAttribute('aria-checked', String(root.getAttribute('data-theme') === 'dark'));
  }
  syncSky();
  if (window.MutationObserver) {
    new MutationObserver(syncSky).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  }
  sky.addEventListener('click', function () {
    var nextDark = root.getAttribute('data-theme') !== 'dark';
    var b = document.querySelector('[data-theme-set="' + (nextDark ? 'dark' : 'light') + '"]');
    if (b) { b.click(); }
    syncSky();
  });

})();

/* ---------- reveals ---------- */
  (function initReveal() {
    var nodes = $$('.rv');
    if (PIN_MQ.matches === false && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach(function (n) { n.classList.add('in'); }); return;
    }
    if (!('IntersectionObserver' in window)) { nodes.forEach(function (n) { n.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px', threshold: 0.01 });
    nodes.forEach(function (n) {
      // The hero is in the first viewport by definition; revealing it on scroll would hide
      // bottom-anchored pieces (the H1 on phones) until the offset finishes.
      if (n.closest('.hero')) { n.classList.add('in'); } else { io.observe(n); }
    });
  })();

  /* ---------- hero wheel: 12 flip cards on a circle; the top card is active, sets the hero wallpaper (.hero-bg
     layers are in card order), its name is written inside the arc and its keyword line under the wordmark. Rotates
     every 2.8 s until the reader pauses, hovers, focuses or swipes (WCAG 2.2.2). Hovering flips any card (pointer
     devices); tapping the top card flips it on touch. Reduced motion starts paused; the Play button is the opt-in.
     Auto ticks leave the live regions off so screen readers are not interrupted. */
  var paintHeroLine = function () {}; // set by initWheel; re-called when a live price changes the active card's city
  (function initWheel() {
    var wheel = $('.wheel'), ring = $('.wheel-ring'), stage = $('.wheel-stage');
    var cards = wheel ? $$('.hcard', wheel) : [], nameEl = $('#wheelName'), nameTxt = $('#wheelNameTxt'), bgs = $$('.hero-bg img');
    var lineEl = $('#heroLine'), lineTxt = $('#heroLineTxt');
    if (!wheel || !ring || !stage || cards.length < 2) { return; }
    var n = cards.length, step = 360 / n, pos = 0, idx = -1, swiped = false;
    var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    var toggleBtn = $('[data-wheel="toggle"]'); // the hero pause/play circle sits outside the wheel, in the hero corner
    var userPaused = reduceMQ.matches, hoverPause = false, focusPause = false, inView = true, timer = 0;

    function paint() {
      ring.style.transform = 'rotate(' + (-pos * step) + 'deg)';
      var i = ((pos % n) + n) % n;
      if (i === idx) { return; }
      idx = i;
      cards.forEach(function (c, k) {
        var off = ((k - i) % n + n) % n;
        if (off > n / 2) { off -= n; }
        var a = Math.abs(off);
        c.classList.toggle('is-on', a === 0);
        c.classList.toggle('is-near', a === 1);
        c.classList.toggle('is-far', a === 2);
        c.classList.toggle('is-off', a > 2);
        if (a > 0) { c.classList.remove('is-flipped'); }
        c.setAttribute('aria-hidden', a === 0 ? 'false' : 'true');
      });
      bgs.forEach(function (b, k) {
        var on = k === i;
        if (on && b.dataset.src && b.getAttribute('src') !== b.dataset.src) {
          if (b.dataset.srcset) { b.srcset = b.dataset.srcset; }
          b.src = b.dataset.src;
        }
        b.classList.toggle('is-on', on);
      });
      if (nameEl) {
        (nameTxt || nameEl).textContent = cards[i].getAttribute('data-name') || '';
        nameEl.classList.remove('is-in');
        void nameEl.offsetWidth; // restart the name-in animation
        nameEl.classList.add('is-in');
      }
      if (lineTxt && lineEl) {
        lineTxt.textContent = heroLine(cards[i]);
        lineEl.classList.remove('is-in');
        void lineEl.offsetWidth; // restart the line-in animation
        lineEl.classList.add('is-in');
      }
    }
    // the keyword line under the wordmark: per-card data-line, {place} filled from the card's city label
    function heroLine(c) {
      var city = $('[id$="City"]', c);
      return (c.getAttribute('data-line') || '').replace('{place}', city ? city.textContent.trim() : '');
    }
    function paintLine() {
      if (lineTxt && cards[idx]) { lineTxt.textContent = heroLine(cards[idx]); }
    }
    paintHeroLine = paintLine;
    function go(dir) { pos += dir; paint(); }
    function manual(dir) { userPaused = true; go(dir); sync(); }
    var warm = 5600; // first automatic turn waits a few seconds so the opening frame settles (stable LCP) before the ring starts moving
    function sync() {
      var run = !userPaused && inView && !hoverPause && !focusPause && !d.hidden;
      if (run && !timer) {
        if (warm > 0) { timer = setTimeout(function () { timer = 0; if (warm > 0) { warm = 0; go(1); sync(); } }, warm); }
        else { timer = setInterval(function () { go(1); }, 2800); }
      } else if (!run && timer) { clearTimeout(timer); clearInterval(timer); timer = 0; }
      wheel.classList.toggle('is-paused', userPaused);
      if (nameEl) { nameEl.setAttribute('aria-live', userPaused ? 'polite' : 'off'); }
      if (lineEl) { lineEl.setAttribute('aria-live', userPaused ? 'polite' : 'off'); }
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-label', userPaused ? 'Play automatic rotation' : 'Pause automatic rotation');
        toggleBtn.classList.toggle('is-paused', userPaused);
      }
    }
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        userPaused = !userPaused;
        if (!userPaused) { hoverPause = false; focusPause = false; }
        sync();
      });
    }
    wheel.addEventListener('mouseenter', function () { hoverPause = true; sync(); });
    wheel.addEventListener('mouseleave', function () { hoverPause = false; sync(); });
    wheel.addEventListener('focusin', function () { focusPause = true; sync(); });
    wheel.addEventListener('focusout', function (e) { if (!wheel.contains(e.relatedTarget)) { focusPause = false; sync(); } });
    wheel.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); manual(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); manual(1); }
    });
    d.addEventListener('visibilitychange', sync);
    // swipe / drag across the stage steps the wheel
    var x0 = null, y0 = null;
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) { return; }
      x0 = e.clientX; y0 = e.clientY; swiped = false;
    });
    stage.addEventListener('pointerup', function (e) {
      if (x0 == null) { return; }
      var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) { swiped = true; manual(dx < 0 ? 1 : -1); }
    });
    stage.addEventListener('pointercancel', function () { x0 = null; });
    // tap / click the top card to flip it (hover flips it on pointer devices via CSS)
    stage.addEventListener('click', function (e) {
      if (swiped) { swiped = false; return; }
      var c = e.target && e.target.closest ? e.target.closest('.hcard') : null;
      if (c && c.classList.contains('is-on')) { c.classList.toggle('is-flipped'); }
    });
    var hero = wheel.closest ? wheel.closest('.hero') : null;
    if (hero && window.IntersectionObserver) {
      new IntersectionObserver(function (en) { inView = en[0].isIntersecting; sync(); }, { threshold: 0.15 }).observe(hero);
    }
    function onReduce(e) { if (e.matches) { userPaused = true; sync(); } }
    if (reduceMQ.addEventListener) { reduceMQ.addEventListener('change', onReduce); }
    else if (reduceMQ.addListener) { reduceMQ.addListener(onReduce); }
    paint();
    sync();
  })();

  /* ---------- number + trend helpers ---------- */
  function money(n) {
    var v = Number(n);
    if (!isFinite(v)) { return '—'; }
    try { return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(v); } catch (e) { return String(v); }
  }
  function money2(n) {
    var v = Number(n);
    if (!isFinite(v)) { return '—'; }
    try { return new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v); } catch (e) { return String(v); }
  }
  function trend(change) {
    var c = Number(change);
    if (!isFinite(c) || Math.abs(c) < 0.0005) { return { cls: 'flat', arrow: '–', spoken: 'no change' }; }
    return c > 0 ? { cls: 'up', arrow: '▲', spoken: 'up' } : { cls: 'down', arrow: '▼', spoken: 'down' };
  }

  /* ---------- hero cards: markets (Finance card back) ---------- */
  var fanNifty = $('#fanNifty'), fanNiftyChg = $('#fanNiftyChg');
  var fanBankNifty = $('#fanBankNifty'), fanBankNiftyChg = $('#fanBankNiftyChg');
  // Finance card back: level, then direction + points + percent (e.g. "▼ 245.60 (0.96%)")
  function setFanMarket(valEl, chgEl, q) {
    if (!q) { return; }
    if (valEl) { valEl.textContent = money2(q.price); }
    if (chgEl) {
      var t = trend(q.change), pct = Math.abs(Number(q.pct) || 0);
      chgEl.className = 'hc-mchg ' + t.cls;
      chgEl.textContent = t.cls === 'flat' ? '–' : t.arrow + ' ' + money2(Math.abs(Number(q.change) || 0)) + ' (' + pct.toFixed(2) + '%)';
    }
  }
  function renderMarkets(rows) {
    if (!rows.length) { return; }
    var byId = {};
    rows.forEach(function (q) { byId[q.id] = q; });
    setFanMarket(fanNifty, fanNiftyChg, byId['^NSEI'] || rows[0]);
    setFanMarket(fanBankNifty, fanBankNiftyChg, byId['^NSEBANK']);
  }
  (function loadMarkets() {
    if (fallback.markets && fallback.markets.length) { renderMarkets(fallback.markets); }
    getJSON(API + '/media/site/data/finance-live.json').then(function (j) {
      var want = [['^NSEI', 'NIFTY 50'], ['^BSESN', 'SENSEX'], ['^NSEBANK', 'NIFTY BANK'], ['INR=X', 'USD/INR']];
      var rows = [];
      want.forEach(function (p) {
        var q = j && j.quotes && j.quotes[p[0]];
        if (q && isFinite(q.price)) { rows.push({ id: p[0], name: p[1], price: +q.price, change: +q.change, pct: +q.change_pct }); }
      });
      if (!rows.length) { throw new Error('empty'); }
      renderMarkets(rows);
    }).catch(function () {});
  })();

  /* ---------- hero cards: fuel + gold live prices (Delhi) ---------- */
  // The hero price cards mirror the Delhi feeds; each price sets its card value and city label.
  var heroPriceEls = { petrol: $('#fanPetrol'), diesel: $('#fanDiesel'), cng: $('#fanCng'), lpg: $('#fanLpg'), gold: $('#fanGold'), silver: $('#fanSilver') };
  function setHeroPrice(key, value, place) {
    if (value == null) { return; }
    if (heroPriceEls[key]) { heroPriceEls[key].textContent = '₹' + (key === 'gold' || key === 'silver' ? money(value) : money2(value)); }
    var c = $('#fan' + key.charAt(0).toUpperCase() + key.slice(1) + 'City');
    if (c && place) { c.textContent = place; }
    paintHeroLine();
  }
  function setFuelPrices(j, placeOverride) {
    var dta = (j && j.data) || {};
    ['petrol', 'diesel', 'cng', 'lpg'].forEach(function (k) {
      if (dta[k] != null) { setHeroPrice(k, dta[k], placeOverride || j.city); }
    });
  }
  function setGoldPrices(j, placeOverride) {
    var dta = (j && j.data) || {};
    if (dta.gold24 != null) { setHeroPrice('gold', dta.gold24, placeOverride || j.city || j.state); }
    if (dta.silver != null) { setHeroPrice('silver', dta.silver, placeOverride || j.city || j.state); }
  }
  (function loadDefaultPlaces() {
    getJSON(API + '/wp-json/local/v1/prices?city=' + encodeURIComponent('Central Delhi'))
      .then(function (j) {
        var dta = (j && j.data) || {};
        if (dta.petrol != null) { setFuelPrices(j, 'Central Delhi'); }
        // Central Delhi's feed carries no CNG price; the neighbouring New Delhi feed does, so the hero CNG card stays live.
        if (dta.cng == null) {
          return getJSON(API + '/wp-json/local/v1/prices?city=' + encodeURIComponent('New Delhi')).then(function (n) {
            if (n && n.data && n.data.cng != null) { setHeroPrice('cng', n.data.cng, n.city || 'New Delhi'); }
          });
        }
      }).catch(function () {});
    getJSON(API + '/wp-json/local/v1/bullion?state=' + encodeURIComponent('Delhi'))
      .then(function (j) { if (j && j.data) { setGoldPrices(j, 'Delhi'); } }).catch(function () {});
  })();

  /* ---------- 01 · latest news spotlight (live posts → copy column | hero image | story list) ---------- */
  var CATS = { 10: 'Top Stories', 12: 'India & Civic', 13: 'Politics', 14: 'Schemes & Policy', 21: 'International', 22: 'Celebrity & Entertainment', 31: 'Geopolitics & Conflict', 36: 'Climate & Science' };
  var spot = $('#newsSpot'), storyList = [], storyN = 0, newsIdx = 0, newsKey = '';
  var NEWS_REFRESH = 300000; // poll the live feed every 5 min while the tab is visible
  function fmtPostDay(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) { return ''; }
    try { return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))); } catch (e) { return ''; }
  }
  // hero News card back shows the lead story (snapshot first, then the live feed)
  function renderHeroNews(it) {
    var img = $('#hcNewsImg'), wrap = $('#hcNewsImgWrap'), ttl = $('#hcNewsTitle'), meta = $('#hcNewsMeta');
    if (!it) { return; }
    if (img && wrap) { var src = it.imgSm || it.img; if (src) { img.src = src; img.alt = it.title || ''; wrap.hidden = false; } else { wrap.hidden = true; } }
    if (ttl) { ttl.textContent = it.title || ''; }
    if (meta) { meta.textContent = [it.cat, fmtPostDay(it.date)].filter(Boolean).join(' · '); }
  }
  function trimEx(s) {
    s = String(s || '').trim();
    if (!s) { return ''; }
    // WordPress excerpts sometimes stop mid-sentence; close them with an ellipsis.
    return /[.!?…"’”)\]]$/.test(s) ? s : s.replace(/[\s,;:—-]+$/, '') + '…';
  }
  var SVG_GO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function storyLabel(i, it) { return 'Story ' + (i + 1 < 10 ? '0' : '') + (i + 1) + ': ' + it.title; }
  function buildMini(it) {
    var a = el('a', 'n-mini'); a.href = it.link;
    if (it.img && /^https:\/\//.test(it.img)) {
      var img = d.createElement('img'); img.className = 'n-mini-img'; img.src = it.imgMd || it.img; if (it.imgMd && it.imgSm) { img.srcset = it.imgSm + ' 300w, ' + it.imgMd + ' 768w'; img.sizes = '(max-width: 759px) 46vw, 320px'; } img.alt = it.title || ''; img.width = 768; img.height = 432; img.loading = 'lazy'; img.decoding = 'async';
      a.appendChild(img);
    }
    if (it.cat) { a.appendChild(el('span', 'n-mini-cat', it.cat)); }
    a.appendChild(el('span', 'n-mini-title', it.title));
    var go = el('span', 'n-mini-go'); go.setAttribute('aria-hidden', 'true'); go.innerHTML = SVG_GO;
    a.appendChild(go);
    return a;
  }
  function renderSpot(items) {
    if (!spot) { return; }
    var list = items.slice(0, 3);
    if (!list.length) { return; }
    // keep the reader's pick if that story is still in the latest three, otherwise lead with the latest
    var prevId = storyList[newsIdx] ? storyList[newsIdx].id : null, keep = 0;
    for (var k = 0; k < list.length; k++) { if (list[k].id === prevId) { keep = k; break; } }
    storyList = list; storyN = list.length;
    renderHeroNews(list[0]);
    var thumbs = $('#nThumbs', spot), nums = $('#nNums', spot), dots = $('#nDots', spot);
    if (thumbs) {
      thumbs.textContent = '';
      list.forEach(function (it, i) {
        var b = el('button', 'n-thumb'); b.type = 'button'; b.setAttribute('data-story', String(i)); b.setAttribute('aria-label', storyLabel(i, it));
        if (it.img && /^https:\/\//.test(it.img)) {
          var im = d.createElement('img'); im.src = it.imgTh || it.imgSm || it.img; im.alt = it.title || ''; im.width = 44; im.height = 44; im.loading = 'lazy'; im.decoding = 'async'; b.appendChild(im);
        }
        thumbs.appendChild(b);
      });
    }
    if (nums) {
      nums.textContent = '';
      list.forEach(function (it, i) {
        var b = el('button', null, (i + 1 < 10 ? '0' : '') + (i + 1)); b.type = 'button'; b.setAttribute('data-story', String(i)); b.setAttribute('aria-label', storyLabel(i, it));
        nums.appendChild(b);
      });
    }
    if (dots) {
      dots.textContent = '';
      list.forEach(function (it, i) {
        var b = el('button'); b.type = 'button'; b.setAttribute('data-story', String(i)); b.setAttribute('aria-label', storyLabel(i, it));
        dots.appendChild(b);
      });
    }
    newsKey = JSON.stringify(list);
    setSpotIdx(keep, true);
  }
  function setSpotIdx(i, force) {
    if (!spot || !storyN) { return; }
    i = clamp(i, 0, storyN - 1);
    if (!force && i === newsIdx) { return; }
    newsIdx = i;
    spot.setAttribute('data-story', String(i)); // picks the panel + mini-card pastels in landing.css
    var it = storyList[i];
    function aria(sel) { $$(sel + ' button', spot).forEach(function (b, idx) { b.setAttribute('aria-current', idx === i ? 'true' : 'false'); }); }
    aria('#nThumbs'); aria('#nNums'); aria('#nDots');
    var ttl = $('#newsTitle', spot);
    if (ttl) { ttl.textContent = ''; var ta = el('a', null, it.title); ta.href = it.link; ttl.appendChild(ta); }
    var cat = $('#nLeadCat', spot); if (cat) { cat.textContent = it.cat || ''; cat.hidden = !it.cat; }
    var ex = $('#nLeadEx', spot); if (ex) { var tx = trimEx(it.excerpt); ex.textContent = tx; ex.hidden = !tx; }
    var read = $('#nLeadRead', spot); if (read) { read.href = it.link; }
    var desk = $('#nLeadDesk', spot); if (desk) { desk.textContent = it.cat || '—'; }
    var day = fmtPostDay(it.date);
    var date = $('#nLeadDate', spot); if (date) { date.dateTime = String(it.date || '').slice(0, 10); date.textContent = day; }
    var hi = $('#nHeroImg', spot);
    if (hi) { var hsrc = it.imgMd || it.img; if (it.img && /^https:\/\//.test(it.img)) { if (hi.getAttribute('src') !== hsrc) { hi.src = hsrc; } if (it.imgMd && it.imgSm) { hi.srcset = it.imgSm + ' 300w, ' + it.imgMd + ' 768w'; } hi.alt = it.title || ''; hi.hidden = false; } else { hi.hidden = true; } }
    var cap = $('#nHeroCap', spot); if (cap) { cap.textContent = it.cat || ''; cap.hidden = !it.cat; }
    var hd = $('#nHeroDate', spot); if (hd) { hd.textContent = day; }
    var sub = $('#nStripSub', spot); if (sub) { sub.textContent = [it.cat, day].filter(Boolean).join(' · '); }
    var minis = $('#nMinis', spot);
    if (minis) {
      minis.textContent = '';
      storyList.forEach(function (s, idx) { if (idx !== i) { minis.appendChild(buildMini(s)); } });
    }
  }
  if (spot) {
    spot.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!t || !spot.contains(t)) { return; }
      var st = t.getAttribute('data-story');
      if (st != null) { setSpotIdx(Number(st)); }
      else if (t.hasAttribute('data-n-next')) { setSpotIdx(newsIdx + 1 >= storyN ? 0 : newsIdx + 1); }
      else if (t.hasAttribute('data-n-prev')) { setSpotIdx(newsIdx - 1 < 0 ? storyN - 1 : newsIdx - 1); }
    });
    // ←/→ cycle stories (and with them the panel pastel) while the panel is on screen; never while typing
    d.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !storyN) { return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') { return; }
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) { return; }
      var r = spot.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight) { return; }
      e.preventDefault();
      var fromMini = !!(t && t.closest && t.closest('#nMinis'));
      setSpotIdx(e.key === 'ArrowRight' ? (newsIdx + 1) % storyN : (newsIdx - 1 + storyN) % storyN);
      if (fromMini) { var cur = $('.n-nums button[aria-current="true"]', spot); if (cur) { cur.focus(); } }
    });
  }
  // WordPress resized siblings of a "-hero.webp" upload; the snapshot uses them too so the first render never pulls a full-size file
  function wpSize(url, size) { return /\/wp-content\/uploads\//.test(url) && /-hero\.webp$/.test(url) ? url.replace(/-hero\.webp$/, '-hero-' + size + '.webp') : url; }
  var newsSnapImg = {};
  (fallback.posts || []).forEach(function (p) {
    if (p.img) {
      newsSnapImg[p.id] = p.img;
      p.imgMd = wpSize(p.img, '768x432'); p.imgSm = wpSize(p.img, '300x169'); p.imgTh = wpSize(p.img, '150x150');
    }
  });
  var newsTrying = false, newsTried = 0;
  function fetchNews() {
    if (!spot || newsTrying) { return; }
    newsTrying = true; newsTried = Date.now();
    getJSON(API + '/wp-json/wp/v2/posts?per_page=3&orderby=date&order=desc&_fields=id,title,link,date,categories,excerpt,featured_media').then(function (posts) {
      if (!Array.isArray(posts) || !posts.length) { throw new Error('empty'); }
      var ids = posts.map(function (p) { return +p.featured_media || 0; }).filter(Boolean);
      var mediaP = ids.length
        ? getJSON(API + '/wp-json/wp/v2/media?include=' + ids.join(',') + '&per_page=20&_fields=id,source_url,media_details').catch(function () { return []; })
        : Promise.resolve([]);
      return mediaP.then(function (media) {
        var map = {};
        (Array.isArray(media) ? media : []).forEach(function (m) {
          var sz = (m.media_details && m.media_details.sizes) || {};
          var md = sz.medium_large || sz.large || sz.full || sz.medium, sm = sz.medium || sz.thumbnail, th = sz.thumbnail || sm;
          map[m.id] = { full: m.source_url, md: (md && md.source_url) || m.source_url, sm: (sm && sm.source_url) || m.source_url, th: (th && th.source_url) || (sm && sm.source_url) || m.source_url };
        });
        var items = posts.map(function (p) {
          return {
            id: p.id,
            title: decode(p.title && p.title.rendered),
            link: p.link,
            date: p.date,
            cat: CATS[(p.categories || [])[0]] || '',
            excerpt: decode(p.excerpt && p.excerpt.rendered),
            img: (map[p.featured_media] && map[p.featured_media].full) || newsSnapImg[p.id] || '', imgMd: map[p.featured_media] && map[p.featured_media].md, imgSm: map[p.featured_media] && map[p.featured_media].sm, imgTh: map[p.featured_media] && map[p.featured_media].th
          };
        }).filter(function (x) { return x.title && /^https:\/\//.test(x.link || ''); });
        if (!items.length) { throw new Error('bad'); }
        // same three stories as already shown: leave the DOM alone (no flicker, keeps the reader's pick)
        if (JSON.stringify(items) === newsKey) { return; }
        renderSpot(items);
      });
    }).catch(function () { /* keep the snapshot or the last good fetch on screen */ }).then(function () { newsTrying = false; });
  }
  if (spot) {
    if (fallback.posts && fallback.posts.length) { renderSpot(fallback.posts); }
    fetchNews();
    // "auto updated": re-check the live feed every 5 min while the tab is visible, and when a hidden tab is shown again
    setInterval(function () { if (!d.hidden) { fetchNews(); } }, NEWS_REFRESH);
    d.addEventListener('visibilitychange', function () { if (!d.hidden && Date.now() - newsTried >= NEWS_REFRESH) { fetchNews(); } });
  }

  /* ---------- pinned scroll: hero drift ---------- */
  var heroEl = $('.hero');
  var pinned = false, ticking = false;

  function update() {
    ticking = false;
    if (!pinned || !heroEl) { return; }
    var y = window.scrollY || window.pageYOffset || 0;
    heroEl.style.setProperty('--hp', clamp(y / Math.max(1, window.innerHeight), 0, 1).toFixed(3));
  }
  function onScroll() {
    if (ticking) { return; }
    ticking = true;
    window.requestAnimationFrame(update);
  }
  function setPin(on) {
    pinned = !!on;
    root.classList.toggle('pin', pinned);
    if (!pinned) { if (heroEl) { heroEl.style.removeProperty('--hp'); } } else { onScroll(); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  if (PIN_MQ.addEventListener) { PIN_MQ.addEventListener('change', function (e) { setPin(e.matches); }); }
  else if (PIN_MQ.addListener) { PIN_MQ.addListener(function (e) { setPin(e.matches); }); }
  setPin(PIN_MQ.matches);

  /* ---------- about gallery: drag-free carousel (21st.dev carousel-08 motion) ----------
     Port of ShadcnSpace "Apple Card Carousel" (carousel-08, MIT) motion to the existing pastel cards: drag-free glide with
     momentum and no snap points (touch uses the native momentum scroller), mouse/pen drag with a fling, and the two round
     arrows page one card at a time with a tween. Card lift (1.02) and arrow turn (45deg) live in landing.css. */
  (function () {
    var track = $('#aboutCards'), prev = $('[data-ac-prev]'), next = $('[data-ac-next]');
    if (!track || !prev || !next) { return; }
    var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    var want = null; // card index the arrows are heading to, so quick double-clicks queue up instead of re-reading mid-scroll
    function step() {
      var a = $('.acell', track);
      return a ? a.getBoundingClientRect().width + (parseFloat(window.getComputedStyle(track).columnGap) || 0) : 0;
    }
    function sync() {
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
      if (want !== null && Math.abs(track.scrollLeft - want * step()) <= 2) { want = null; }
    }
    function go(dir) {
      stopGlide();
      var s = step();
      if (!s) { return; }
      var last = Math.round((track.scrollWidth - track.clientWidth) / s);
      var cur = want !== null ? want : Math.round(track.scrollLeft / s);
      want = Math.max(0, Math.min(last, cur + dir));
      track.scrollTo({ left: want * s, behavior: calm.matches ? 'auto' : 'smooth' });
    }
    /* drag-free fling for mouse/pen (touch already scrolls natively with momentum) */
    var drag = null, glide = 0, gRaf = 0, noClick = false;
    function stopGlide() { if (gRaf) { window.cancelAnimationFrame(gRaf); } gRaf = 0; glide = 0; }
    function glideStep() {
      gRaf = 0;
      var max = track.scrollWidth - track.clientWidth;
      var before = track.scrollLeft, after = Math.max(0, Math.min(max, before + glide));
      track.scrollLeft = after;
      glide *= .93;
      if (Math.abs(glide) < .5 || after === before) { glide = 0; want = null; sync(); return; }
      gRaf = window.requestAnimationFrame(glideStep);
    }
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button !== 0) { return; }
      stopGlide(); want = null;
      drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, left: track.scrollLeft, lastX: e.clientX, t: performance.now(), v: 0, moved: false };
      try { track.setPointerCapture(e.pointerId); } catch (err) {}
    });
    track.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) { return; }
      if (!drag.moved && Math.abs(e.clientX - drag.x0) > 4) { drag.moved = true; track.classList.add('is-dragging'); }
      if (!drag.moved) { return; }
      e.preventDefault();
      var now = performance.now(), dt = Math.max(8, now - drag.t);
      drag.v = drag.v * .7 + ((drag.lastX - e.clientX) / dt) * .3; // px per ms, positive = forward
      drag.lastX = e.clientX; drag.t = now;
      track.scrollLeft = drag.left - (e.clientX - drag.x);
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) { return; }
      var d = drag; drag = null;
      track.classList.remove('is-dragging');
      try { track.releasePointerCapture(e.pointerId); } catch (err) {}
      if (!d.moved) { return; }
      noClick = true; window.setTimeout(function () { noClick = false; }, 80);
      if (performance.now() - d.t > 90) { d.v = 0; } // pointer rested before release: no fling
      glide = Math.max(-42, Math.min(42, d.v * 16.7 * 1.35));
      if (Math.abs(glide) > 1 && !calm.matches) { gRaf = window.requestAnimationFrame(glideStep); } else { want = null; sync(); }
    }
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('click', function (e) { if (noClick) { e.preventDefault(); e.stopPropagation(); } }, true);
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    track.addEventListener('scroll', sync, { passive: true });
    track.addEventListener('scrollend', function () { want = null; });
    window.addEventListener('resize', function () { want = null; sync(); });
    window.addEventListener('load', sync);
    sync();
  })();

  /* ---------- topbar CTA tone: light pill over the hero / dark paper, dark pill over light paper ---------- */
  (function () {
    var bar = $('.topbar'), cta = bar && $('.pill-cta', bar);
    if (!cta || !d.elementsFromPoint) { return; }
    var raf = 0;
    function toneOf(el) {
      while (el && el.nodeType === 1) {
        var m = /rgba?\(([^)]+)\)/.exec(window.getComputedStyle(el).backgroundColor);
        if (m) {
          var p = m[1].split(',');
          if (p.length < 4 || parseFloat(p[3]) > 0) {
            // 0.60 keeps the light pill on anything short of a clearly light surface (it stays AA over mid tones)
            return (0.2126 * parseFloat(p[0]) + 0.7152 * parseFloat(p[1]) + 0.0722 * parseFloat(p[2])) / 255 > 0.6 ? 'light' : 'dark';
          }
        }
        el = el.parentElement;
      }
      return 'dark';
    }
    function sample() {
      raf = 0;
      var r = cta.getBoundingClientRect(), stack = d.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2), under = null;
      for (var i = 0; i < stack.length; i++) { if (!bar.contains(stack[i])) { under = stack[i]; break; } }
      bar.setAttribute('data-bar', under ? toneOf(under) : 'dark');
    }
    function queue() { if (!raf) { raf = window.requestAnimationFrame(sample); } }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    window.addEventListener('load', queue);
    if (window.MutationObserver) { new MutationObserver(queue).observe(d.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); }
    queue();
  })();

  /* ---------- 02 · six desks + 03 · why: pinned scroll scenes ----------
     #desks (apple.com/iphone style): the black scene sticks for 100svh inside a 600svh track with the active desk's photo
     as a full-screen wallpaper (.dk-ink, an ink-blot carousel ported from the 21st.dev Ink Blot Carousel by kedhareswer:
     the next photo spreads in through an SVG mask of circles grown from an origin point and displaced by fractal noise).
     Scroll alone drives it: each scroll step picks the next desk (no timer, no controls under the photo). On the wallpaper
     a tap jumps to the next desk with the blot blooming from the tap point, swipe left/right or ArrowLeft/ArrowRight on
     the focused wallpaper jump to the next/previous desk (all of them scroll the page to that step). Over the wallpaper
     each desk is a statement stack (giant wordmark, hairline, light line, Open the desk link); the five cards rise in on
     the bottom edge. #why (Inversa style): the scene sticks; scroll progress picks one of six desks and scrubs the orbit
     plates with --f. Both pins use the same gate as the rest of the page: every viewport with motion allowed (landscape
     phones and short windows included; landing.css has compact layouts for them). Reduced motion keeps .is-pin off and
     shows the static fallback. */
  var PIN_STAGE_MQ = '(prefers-reduced-motion: no-preference)';
  (function initScrollScenes() {
    var secD = $('#desks');
    var mq = window.matchMedia ? window.matchMedia(PIN_STAGE_MQ) : null;
    if (!secD || !mq) { return; }
    var dTrack = $('.desks-track', secD), dScene = $('.desks-scene', secD), dList = $('.dk-list', secD);
    var dItems = dList ? $$(':scope > .dk', dList) : [];
    if (!dTrack || !dScene || !dList || !dItems.length) { return; }
    var dCur = -1, raf = 0;

    /* ink-blot wallpaper (ported from the 21st.dev Ink Blot Carousel by kedhareswer) */
    var INK_MS = 1400; // ms one blot takes (the reference uses 2400; shorter here so each step reads quickly)
    var dInk = null, dInkImg = null, dInkIdx = -1, inkSeq = 0, dPending = null, dDown = null;
    function easeInk(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function inkDrops(seed, n) {
      var s = seed >>> 0 || 1, out = [], i;
      function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
      for (i = 0; i < n; i++) { var a = rnd() * Math.PI * 2, L = 40 + rnd() * 140; out.push([Math.cos(a) * L, Math.sin(a) * L, .25 + rnd() * .4]); }
      return out;
    }
    function deskInfo(li) {
      var row = $('.dk-wide', li), img = row && $('img', row);
      return row && img ? { href: row.getAttribute('href'), aria: row.getAttribute('aria-label'), src: img.getAttribute('src'), alt: img.getAttribute('alt') } : null;
    }
    function inkCommit(idx) {
      var info = deskInfo(dItems[idx]);
      if (info) { dInkImg.src = info.src; dInkImg.alt = info.alt; }
      dInkIdx = idx;
      var old = $('.dk-blot', dInk);
      if (old) { old.parentNode.removeChild(old); }
    }
    function inkTo(idx, dir) {
      if (!dInk) { return; }
      var to = deskInfo(dItems[idx]), pending = $('.dk-blot', dInk), org = dPending;
      dPending = null;
      if (!to) { return; }
      if (pending) { inkCommit(+pending.getAttribute('data-to')); } // an unfinished blot becomes the base for the next one
      if (dInkIdx === idx) { return; }
      var w = dInk.clientWidth, h = dInk.clientHeight;
      if (dInkIdx < 0 || !w || !h) { inkCommit(idx); return; }
      var seq = ++inkSeq, rnd = (seq * .618) % 1, x, y;
      if (org) { x = w * org.rx; y = h * org.ry; }
      else { x = w * (dir >= 0 ? .62 + rnd * .25 : .13 + rnd * .25); y = h * (.3 + rnd * .4); }
      var circles = [[0, 0, 1]].concat(inkDrops(Math.round(x * 7 + y * 13), 7));
      var reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.3;
      var ns = 'http://www.w3.org/2000/svg', fid = 'dkt' + seq, mid = 'dkm' + seq, i;
      var svg = d.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'dk-blot'); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('data-to', String(idx));
      var s = '<defs><filter id="' + fid + '" x="-25%" y="-25%" width="150%" height="150%">' +
        '<feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="3"></feTurbulence>' +
        '<feDisplacementMap in="SourceGraphic" scale="90" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>' +
        '<feGaussianBlur stdDeviation="1.5"></feGaussianBlur></filter>' +
        '<mask id="' + mid + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + w + '" height="' + h + '">' +
        '<rect width="' + w + '" height="' + h + '" fill="black"></rect><g filter="url(#' + fid + ')">';
      for (i = 0; i < circles.length; i++) {
        s += '<circle cx="' + (x + circles[i][0]).toFixed(1) + '" cy="' + (y + circles[i][1]).toFixed(1) + '" r="0" fill="white"></circle>';
      }
      svg.innerHTML = s + '</g></mask></defs><image href="' + to.src + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid slice" mask="url(#' + mid + ')"></image>';
      dInk.appendChild(svg);
      if (!window.requestAnimationFrame || !window.performance) { inkCommit(idx); return; }
      var cs = $$('circle', svg), t0 = performance.now();
      function step(now) {
        if (seq !== inkSeq) { return; }
        var t = Math.min(1, (now - t0) / INK_MS), e = easeInk(t);
        for (var k = 0; k < cs.length; k++) { cs[k].setAttribute('r', String(reach * e * (k ? circles[k][2] * 1.6 : 1))); }
        if (t < 1) { window.requestAnimationFrame(step); } else { inkCommit(idx); }
      }
      window.requestAnimationFrame(step);
    }
    function jump(i) {
      if (i < 0 || i > dItems.length - 1) { return; }
      var total = dTrack.offsetHeight - window.innerHeight;
      if (total <= 0) { return; }
      var top = dTrack.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
      // land a third into the step: the statement and cards have settled and the blot is well under way
      window.scrollTo({ top: Math.round(top + total * ((i + .35) / dItems.length)), behavior: 'smooth' });
    }
    function inkGo(dir, px, py) {
      var next = dCur + dir;
      if (next < 0 || next > dItems.length - 1) { return; }
      var w = dInk ? dInk.clientWidth : 0, h = dInk ? dInk.clientHeight : 0;
      dPending = px != null && w && h ? { rx: clamp(px / w, 0, 1), ry: clamp(py / h, 0, 1) } : null;
      jump(next);
    }
    function buildInk() {
      if (dInk) { return; }
      dInk = el('div', 'dk-ink');
      dInk.setAttribute('role', 'region'); dInk.setAttribute('aria-roledescription', 'carousel'); dInk.setAttribute('aria-label', 'Desk photos'); dInk.tabIndex = 0;
      dInkImg = el('img'); dInkImg.alt = 'Desk photo'; dInkImg.decoding = 'async'; dInkImg.width = 1600; dInkImg.height = 900; dInkImg.draggable = false;
      dInk.appendChild(dInkImg);
      dScene.appendChild(dInk); // after the slides: Tab order is the active desk link, then the wallpaper
      dInk.addEventListener('pointerdown', function (e) { dDown = { x: e.clientX, y: e.clientY }; });
      dInk.addEventListener('pointerup', function (e) {
        if (!dDown) { return; }
        var dx = e.clientX - dDown.x, dy = e.clientY - dDown.y, b = dInk.getBoundingClientRect();
        dDown = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { inkGo(dx < 0 ? 1 : -1); }
        else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { inkGo(1, e.clientX - b.left, e.clientY - b.top); } // tap: the blot blooms from the tap point
      });
      dInk.addEventListener('pointercancel', function () { dDown = null; });
      dInk.addEventListener('keydown', function (e) {
        if (e.target !== dInk || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) { return; }
        e.preventDefault(); inkGo(e.key === 'ArrowRight' ? 1 : -1);
      });
    }

    /* magnetic desk tiles — port of the Osty theme's ms_magnetic hero (theme.madsparrow.me/osty): pointer velocity near
       a tile (falling off with distance) kicks it in the pointer's direction and a spring swings it back with a
       little overshoot; the tile tilts with the kick. The spring runs in JS (per-frame vars) rather than a CSS
       transition, because a transition retargeted every frame never advances. Loop stops once everything settles. */
    var magRaf = 0, magX = 0, magY = 0, magPX = 0, magPY = 0, magVX = 0, magVY = 0, magCards = [];
    function magReset() {
      magCards = [];
      $$('.dk-cards > li', dList).forEach(function (li) {
        li.style.removeProperty('--offsetX'); li.style.removeProperty('--offsetY'); li.style.removeProperty('--velocity');
        li._mx = li._my = li._mvx = li._mvy = 0;
      });
    }
    function magMeasure() {
      magCards = [];
      var on = $('.dk.is-on', dList);
      if (!on) { return; }
      var ul = $('.dk-cards', on), sr = dScene.getBoundingClientRect(), ur = ul.getBoundingClientRect();
      $$(':scope > li', ul).forEach(function (li) {
        li._mx = li._my = li._mvx = li._mvy = 0;
        magCards.push({ li: li, cx: ur.left - sr.left + li.offsetLeft + li.offsetWidth / 2, cy: ur.top - sr.top + li.offsetTop + li.offsetHeight / 2, w: li.offsetWidth });
      });
    }
    function magFrame() {
      magRaf = 0;
      if (!secD.classList.contains('is-pin') || !magCards.length) { return; }
      magVX += .9 * (magX - magPX); magVY += .9 * (magY - magPY);
      magVX *= .86; magVY *= .86; magPX = magX; magPY = magY;
      var moving = false;
      for (var k = 0; k < magCards.length; k++) {
        var c = magCards[k], li = c.li;
        var dx = magX - c.cx, dy = magY - c.cy;
        var p = Math.max(0, Math.min(1, 1 - Math.sqrt(dx * dx + dy * dy) / c.w));
        var tx = Math.max(Math.min(magVX * p, 120), -120), ty = Math.max(Math.min(magVY * p, 66), -66);
        li._mvx += (tx - li._mx) * .18; li._mvx *= .72; li._mx += li._mvx;
        li._mvy += (ty - li._my) * .18; li._mvy *= .72; li._my += li._mvy;
        if (Math.abs(li._mx) + Math.abs(li._mvy) + Math.abs(li._mvx) + Math.abs(li._mvy) < .12) {
          li._mx = li._my = li._mvx = li._mvy = 0;
          li.style.setProperty('--offsetX', '0'); li.style.setProperty('--offsetY', '0'); li.style.setProperty('--velocity', '0');
          continue;
        }
        moving = true;
        var vel = Math.max(Math.min(-.35 * (li._mx - li._my) / 2, 16), -16);
        li.style.setProperty('--offsetX', li._mx.toFixed(2));
        li.style.setProperty('--offsetY', li._my.toFixed(2));
        li.style.setProperty('--velocity', vel.toFixed(2));
      }
      if (moving || Math.abs(magVX) + Math.abs(magVY) >= .04) { magRaf = window.requestAnimationFrame(magFrame); }
      else { magVX = 0; magVY = 0; }
    }
    dScene.addEventListener('pointermove', function (e) {
      if (!secD.classList.contains('is-pin')) { return; }
      var r = dScene.getBoundingClientRect();
      magX = e.clientX - r.left; magY = e.clientY - r.top;
      if (!magRaf) { magRaf = window.requestAnimationFrame(magFrame); }
    }, { passive: true });
    // touch: the moving finger is the pointer, so a finger sweeping across the fan kicks the same spring as the mouse
    dScene.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || !secD.classList.contains('is-pin')) { return; }
      var r = dScene.getBoundingClientRect();
      magPX = magX = e.clientX - r.left; magPY = magY = e.clientY - r.top;
      magVX = magVY = 0;
    }, { passive: true });

    function stepDesks(idx) {
      if (idx === dCur) { return; }
      var prev = dCur;
      dCur = idx;
      magReset();
      dItems.forEach(function (li, k) { li.classList.toggle('is-on', k === idx); });
      magMeasure();
      if (dInk) { inkTo(idx, prev < 0 ? 1 : idx - prev); }
    }
    function onDesks() {
      var total = dTrack.offsetHeight - window.innerHeight;
      if (total <= 0) { return; }
      var n = dItems.length;
      var p = clamp(-dTrack.getBoundingClientRect().top / total, 0, 1) * n;
      var idx = Math.min(n - 1, Math.floor(p));
      dScene.style.setProperty('--f', clamp(p - idx, 0, 1).toFixed(3)); // scroll progress inside the step: drives the wallpaper zoom
      stepDesks(idx);
    }
    function update() { raf = 0; if (secD.classList.contains('is-pin')) { onDesks(); } }
    function schedule() { if (!raf) { raf = window.requestAnimationFrame(update); } }
    function setPin() {
      var on = !!mq.matches;
      if (on) { buildInk(); }
      secD.classList.toggle('is-pin', on);
      dCur = -1; dInkIdx = -1; dPending = null; dDown = null; inkSeq++;
      if (on) {
        onDesks();
      } else {
        dItems.forEach(function (li) { li.classList.remove('is-on'); });
        magReset();
        if (dInk) { var old = $('.dk-blot', dInk); if (old) { old.parentNode.removeChild(old); } }
        dScene.style.removeProperty('--f');
      }
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', function () {
      // a blot measured for the old size is committed as-is; the next step starts a fresh one
      if (dInk) { var b = $('.dk-blot', dInk); if (b) { inkSeq++; inkCommit(+b.getAttribute('data-to')); } }
      if (secD.classList.contains('is-pin')) { magMeasure(); }
      schedule();
    });
    if (mq.addEventListener) { mq.addEventListener('change', setPin); } else if (mq.addListener) { mq.addListener(setPin); }
    setPin();
  })();

  /* ---------- 03 · why: "Plain words" orbit carousel (scroll-pinned) ----------
     Port of the 21st.dev Food Menu Scroll Carousel by Kedhareswer Naidu (MIT) to vanilla JS.
     Scroll progress swings each desk's plate out on an orbit as the next swings in, morphs the ribbon
     band colour and wash through the six desk tints, crossfades the head + info card at the midpoint,
     wipes the two-weight desk title in, and drives the pager dots, thumbnail strip and arrows.
     Pin runs at every viewport size with motion allowed (same mq as #desks; landing.css lays the scene out for
     phones/tablets); with reduced motion the static cards stay. */
  (function initWhyOrbit() {
    var sec = $('#why'); if (!sec) { return; }
    var track = $('.ow-track', sec), scene = $('.ow-scene', sec);
    var slides = $$('.ow-slide', sec), n = slides.length;
    if (!track || !scene || n < 2) { return; }
    var mq = window.matchMedia ? window.matchMedia(PIN_STAGE_MQ) : null;
    if (!mq) { return; }
    var dots = $$('.ow-dot', sec), thumbs = $$('.ow-thumb', sec);
    var thumbsIn = $('.ow-thumbs-in', sec), thumbsVp = $('.ow-thumbs', sec), band = $('.ow-band', sec), live = $('#owLive', sec);
    var plates = slides.map(function (s) { return $('.ow-plate', s); });
    var tabs = slides.map(function (s) { return $$('.ow-tab', s); });
    var panels = slides.map(function (s) { return $$('.ow-body', s); });
    var names = slides.map(function (s) { var h = $('.ow-cname', s); return h ? h.textContent.replace(/\s*desk$/i, '') : ''; });
    var tints = slides.map(function (s) {
      var m = /#([0-9a-fA-F]{6})/.exec(s.style.getPropertyValue('--tint') || '');
      if (!m) { return [200, 200, 200]; }
      var v = parseInt(m[1], 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    });
    var BAND_DX = [16, -2, 0, 2, 4, 5], BAND_ROT = [1.4, -1.6, 0, .8, 1.4, 1.8]; // ribbon swing per desk
    var DEG = Math.PI / 180;
    var pinned = false, cur = -1, raf = 0, step = 0, pitch = 0, vis = 4, winStart = -1;

    function smooth(t) { return t * t * (3 - 2 * t); }
    function mix(a, b, t) { return a + (b - a) * t; }

    /* tabs: Overview / Inside (Overview and Inside both show in the static fallback) */
    function setTab(i, k) {
      tabs[i].forEach(function (b, j) { b.classList.toggle('is-on', j === k); b.setAttribute('aria-selected', j === k ? 'true' : 'false'); b.tabIndex = j === k ? 0 : -1; });
      panels[i].forEach(function (p, j) { p.hidden = pinned ? j !== k : false; });
    }
    slides.forEach(function (s, i) {
      tabs[i].forEach(function (b, k) {
        b.addEventListener('click', function () { setTab(i, k); });
        b.addEventListener('keydown', function (e) {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') { return; }
          e.preventDefault(); var j = k ? 0 : 1; setTab(i, j); tabs[i][j].focus();
        });
      });
      var inside = $('[data-ow-inside]', s);
      if (inside) { inside.addEventListener('click', function () { setTab(i, 1); if (pinned && tabs[i][1]) { tabs[i][1].focus(); } }); }
      var nx = $('[data-ow-next]', s);
      if (nx) { nx.addEventListener('click', function () { go(i + 1); }); }
    });

    /* controls: every one scrolls the track to the chosen desk */
    function slideTop(i) {
      return Math.round(track.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) + step * i);
    }
    function go(i) {
      if (!pinned || !step) { return; }
      i = ((i % n) + n) % n;
      window.scrollTo({ top: slideTop(i), behavior: 'smooth' });
    }
    dots.concat(thumbs).forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-goto')); }); });
    var prevB = $('[data-ow-prev]', sec), nextB = $('[data-ow-nextp]', sec);
    if (prevB) { prevB.addEventListener('click', function () { go(Math.max(0, cur) - 1 < 0 ? n - 1 : cur - 1); }); }
    if (nextB) { nextB.addEventListener('click', function () { go((cur + 1) % n); }); }
    scene.addEventListener('keydown', function (e) {
      if (!pinned || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) { return; }
      if (e.target.closest && e.target.closest('[role="tablist"], input, textarea, select')) { return; }
      e.preventDefault(); go(e.key === 'ArrowRight' ? (cur + 1) % n : (cur - 1 + n) % n);
    });

    function layout() {
      if (!pinned) { return; }
      step = Math.max(1, (track.offsetHeight - window.innerHeight) / (n - 1));
      if (thumbs.length && thumbsVp) { pitch = thumbs[0].offsetWidth || 1; vis = Math.max(1, Math.floor((thumbsVp.clientWidth + 1) / pitch)); }
      winStart = -1;
    }

    function setActive(idx) {
      if (idx === cur) { return; }
      var prev = cur, focusLost = false; cur = idx;
      slides.forEach(function (s, i) {
        var on = i === idx;
        if (!on && s.contains(d.activeElement)) { focusLost = true; }
        s.classList.toggle('is-on', on);
        if ('inert' in s) { s.inert = !on; }
        if (on) { s.removeAttribute('aria-hidden'); } else { s.setAttribute('aria-hidden', 'true'); }
      });
      // an outgoing slide made inert must not drop keyboard focus to the body (WCAG 2.4.3): hand it to the same desk's thumb
      if (focusLost) { var ft = thumbs[idx] || dots[idx]; if (ft) { ft.focus({ preventScroll: true }); } }
      dots.forEach(function (b, i) { b.classList.toggle('is-on', i === idx); if (i === idx) { b.setAttribute('aria-current', 'true'); } else { b.removeAttribute('aria-current'); } });
      thumbs.forEach(function (b, i) { b.classList.toggle('is-on', i === idx); if (i === idx) { b.setAttribute('aria-current', 'true'); } else { b.removeAttribute('aria-current'); } });
      if (thumbsIn && pitch) {
        var start = Math.max(0, Math.min(n - vis, idx - Math.floor((vis - 1) / 2)));
        if (start !== winStart) { winStart = start; thumbsIn.style.transform = 'translate3d(' + (-start * pitch) + 'px,0,0)'; }
      }
      if (live && prev !== idx) { live.textContent = 'Desk ' + (idx + 1) + ' of ' + n + ': ' + names[idx]; }
    }

    function render() {
      raf = 0;
      if (!pinned) { return; }
      var total = track.offsetHeight - window.innerHeight;
      if (total <= 0) { return; }
      var p = clamp(-track.getBoundingClientRect().top / total, 0, 1) * (n - 1);
      var idx = Math.max(0, Math.min(n - 1, Math.round(p)));
      var k = Math.min(n - 2, Math.floor(p)), f = smooth(clamp(p - k, 0, 1));
      var c0 = tints[k], c1 = tints[k + 1] || c0;
      scene.style.setProperty('--ow-tint', Math.round(mix(c0[0], c1[0], f)) + ' ' + Math.round(mix(c0[1], c1[1], f)) + ' ' + Math.round(mix(c0[2], c1[2], f)));
      if (band) {
        var bi = (k + 1) % n;
        band.style.transform = 'translate3d(' + mix(BAND_DX[k % 6], BAND_DX[bi % 6], f).toFixed(2) + '%,0,0) rotate(' + mix(BAND_ROT[k % 6], BAND_ROT[bi % 6], f).toFixed(2) + 'deg)';
      }
      /* plates: d = i - p; d in (0,1) incoming from upper right on an orbit, d in (-1,0] outgoing to the left */
      for (var i = 0; i < n; i++) {
        var pl = plates[i]; if (!pl) { continue; }
        var d = i - p, x = 0, y = 0, sc = 1, op = 1, vz = 'visible', z = 2;
        var size = pl.offsetWidth || 320;
        if (d > 0 && d < 1) {
          var e = smooth(1 - d), th = (1 - e) * 62 * DEG, R = size * 2.15;
          x = R * Math.sin(th); y = -R * (1 - Math.cos(th)); sc = 1 + .41 * (1 - e); z = 2;
          /* fade in only as the arc drops below the centred section statement (top band) */
          op = Math.min(1, Math.max(0, (e - .72) / .28)); op = op * op * (3 - 2 * op);
        } else if (d <= 0 && d > -1) {
          var t = -d, eo = smooth(t), th2 = eo * 50 * DEG, R2 = size * 2.5;
          x = -R2 * Math.sin(th2); y = -R2 * (1 - Math.cos(th2)) * .5; sc = 1 + .24 * eo;
          op = t < .7 ? 1 : Math.max(0, 1 - (t - .7) / .3); z = 1;
        } else if (i !== idx) { op = 0; vz = 'hidden'; }
        pl.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) scale(' + sc.toFixed(4) + ')';
        pl.style.opacity = op.toFixed(3);
        pl.style.visibility = vz;
        pl.style.zIndex = z;
      }
      /* head + card: nearest desk only, fading out over the first / last of a step */
      var a = Math.abs(p - idx), cop = 1 - smooth(clamp((a - .15) / .35, 0, 1));
      for (var j = 0; j < n; j++) { slides[j].style.setProperty('--op', j === idx ? cop.toFixed(3) : '0'); }
      setActive(idx);
    }
    function schedule() { if (pinned && !raf) { raf = window.requestAnimationFrame(render); } }

    function setPin() {
      var on = !!mq.matches; pinned = on;
      sec.classList.toggle('is-pin', on);
      cur = -1; winStart = -1;
      if (on) {
        layout();
        for (var i = 0; i < n; i++) { setTab(i, 0); slides[i].style.removeProperty('--op'); }
        render();
      } else {
        slides.forEach(function (s, i) {
          s.classList.remove('is-on'); s.removeAttribute('aria-hidden'); s.style.removeProperty('--op');
          if ('inert' in s) { s.inert = false; }
          if (plates[i]) { plates[i].style.cssText = ''; }
          setTab(i, 0);
        });
        dots.concat(thumbs).forEach(function (b) { b.classList.remove('is-on'); b.removeAttribute('aria-current'); });
        if (thumbsIn) { thumbsIn.style.transform = ''; }
        scene.style.removeProperty('--ow-tint');
        if (band) { band.style.transform = ''; }
        if (live) { live.textContent = ''; }
        if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
      }
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', function () { if (pinned) { layout(); schedule(); } });
    if (mq.addEventListener) { mq.addEventListener('change', setPin); } else if (mq.addListener) { mq.addListener(setPin); }
    setPin();
  })();
})();

/* ---------- scroll-choreographed mark: topbar-centre home -> free side-gutter dock per section ----------
   Active section = the topmost <section> under the viewport centre line (elementFromPoint skips the sticky
   hero once the paper sheets slide over it); at the absolute page bottom the closing section wins.
   Hero: calm at home. Paper sections: docked at the bottom of the content column's free side gutter when the
   viewport is wide enough to have one (about -> right, news -> left, desks -> right, why -> left; sizes
   168/144/120/100px at >=1024px, 132/112/96/80 below) - a candidate must clear the section's content column
   (about-wrap / news swrap / desks-scene / why-scene content box) by 4px AND pass a 5x5 content hit-test, so
   the mark only ever sits on empty paper. Docked = glow + kineticBurstLoop; the dock is re-checked while
   scrolling and the mark re-picks the other corner, or glides home, when incoming content reaches it. With
   no free gutter it stays home and fires kineticBurst once per section change. #open at >=768px docks beside
   the closing title (168/140px) and tracks it. Phones and prefers-reduced-motion keep the mark home; reduced
   motion fires no burst. */
(function () {
  var logo = document.querySelector('.float-logo');
  if (!logo) { return; }
  var spin = logo.querySelector('.float-spin');
  var openSec = document.getElementById('open');
  var closeTitle = document.querySelector('.close-title');
  var credit = document.querySelector('.end-credit');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var PREF = { about: ['br', 'bl'], news: ['bl', 'br'], desks: ['br', 'bl'], why: ['bl', 'br'] };
  var active = null, mode = null, dockBox = null, queued = 0, lastCheck = 0;

  function home() {
    var vw = window.innerWidth, small = vw < 900;
    var size = small ? 44 : 40, y = small ? 8 : 12;
    var slot = document.querySelector('.sh-nav'), sr = slot ? slot.getBoundingClientRect() : null;
    if (sr && sr.width > 0) { return { size: size, x: Math.max(16, sr.left - size - 18), y: y, big: false }; }
    return { size: size, x: (vw - size) / 2, y: y, big: false };
  }
  function titleDock() {
    var vw = window.innerWidth, vh = window.innerHeight;
    if (!openSec) { return null; }
    var phone = vw < 768;
    // phones: a smaller mark on the right of the headline (the CSS leaves a right-hand column for it); tablet/desktop unchanged
    var size = phone ? Math.round(Math.max(64, Math.min(104, vw * 0.22))) : (vw < 1024 ? 140 : 168);
    var mx = phone ? 16 : (vw < 1024 ? 128 : 232); // 76px further in from the right than before (owner, 03:05)
    var gap = phone ? 10 : 24, edge = phone ? 12 : 16;
    var tr = closeTitle && closeTitle.getBoundingClientRect();
    var cy = tr && tr.height ? tr.top + tr.height / 2 : vh / 2;
    var y = Math.max(phone ? 56 : 64, Math.min(cy - size / 2, vh - size - 44));
    // sit mx from the right edge, but never closer than 24px (10px on phones) to the widest headline line (the .ln blocks
    // are full width; the inner spans are the ink width)
    var right = 0;
    if (closeTitle) {
      var sp = closeTitle.querySelectorAll('.ln > span');
      for (var i = 0; i < sp.length; i++) { var r = sp[i].getBoundingClientRect(); if (r.right > right) { right = r.right; } }
    }
    var x = Math.max(vw - size - mx, right + gap);
    x = Math.min(x, vw - size - edge);
    return { size: size, x: x, y: y, big: true, noCredit: phone };
  }
  function placeCredit(d) {
    if (!credit) { return; }
    credit.classList.add('is-docked');
    var w = credit.offsetWidth, vw = window.innerWidth;
    var left = Math.max(16, Math.min(d.x + d.size / 2 - w / 2, vw - w - 16));
    credit.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(d.y + d.size + 14) + 'px,0)';
  }
  function clearCredit() {
    if (!credit) { return; }
    credit.classList.remove('is-docked');
    credit.style.transform = '';
  }
  /* horizontal content column of a paper section (padding removed) */
  function edges(sec) {
    var w = sec.querySelector('.desks-scene, .why-scene') || sec.querySelector('.about-wrap') || sec.querySelector('.swrap');
    if (!w) { return null; }
    var r = w.getBoundingClientRect(), cs = window.getComputedStyle(w);
    return { l: r.left + (parseFloat(cs.paddingLeft) || 0), r: r.right - (parseFloat(cs.paddingRight) || 0) };
  }
  function contentAt(el) {
    if (el.closest('.float-logo, .hero-bg, .hero-glow, .cglow')) { return false; }
    if (/^(IMG|SVG|BUTTON|INPUT|VIDEO|CANVAS|PICTURE|HR|A|H1|H2|H3|H4|P|DT|DD|TIME|LI|STRONG|EM|B|I|LABEL)$/.test(el.tagName)) { return true; }
    for (var n = el.firstChild; n; n = n.nextSibling) { if (n.nodeType === 3 && /\S/.test(n.textContent)) { return true; } }
    var cs = window.getComputedStyle(el);
    var m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor);
    if (m) { var p = m[1].split(','); if (p.length < 4 || parseFloat(p[3]) > 0.05) { return true; } }
    if (cs.backgroundImage && cs.backgroundImage !== 'none') { return true; }
    for (var k = 0; k < 4; k++) {
      var s = ['Top', 'Right', 'Bottom', 'Left'][k];
      if (parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(cs['border' + s + 'Color'])) { return true; }
    }
    return false;
  }
  function boxFree(x, y, size) {
    var pad = 2, x0 = x - pad, y0 = y - pad, w = size + 2 * pad, vw = window.innerWidth, vh = window.innerHeight;
    for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++) {
      var px = x0 + w * i / 4, py = y0 + w * j / 4;
      if (px < 0 || py < 0 || px > vw - 1 || py > vh - 1) { return false; }
      var stack = document.elementsFromPoint(px, py);
      for (var s = 0; s < stack.length; s++) {
        var el = stack[s];
        // a section / main / page canvas is opaque: nothing below it is visible
        if (el === document.body || el === document.documentElement || el.tagName === 'MAIN' || el.tagName === 'SECTION') { break; }
        if (contentAt(el)) { return false; }
      }
    }
    return true;
  }
  function pick(sec, id) {
    var vw = window.innerWidth, vh = window.innerHeight, e = edges(sec);
    if (!e) { return null; }
    var big = vw >= 1024, sizes = big ? [168, 144, 120, 100] : [132, 112, 96, 80];
    var mx = big ? 24 : 16, mb = big ? 28 : 18;
    var cs = PREF[id] || ['br', 'bl'];
    for (var c = 0; c < cs.length; c++) for (var k = 0; k < sizes.length; k++) {
      var z = sizes[k], x = cs[c] === 'br' ? vw - z - mx : mx, y = vh - z - mb;
      if (cs[c] === 'br' ? x < e.r + 4 : x + z > e.l - 4) { continue; }
      if (boxFree(x, y, z)) { return { size: z, x: x, y: y, big: true }; }
    }
    return null;
  }
  function place(p) {
    logo.style.width = p.size + 'px';
    logo.style.height = p.size + 'px';
    logo.style.transform = 'translate3d(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px,0)';
    logo.classList.toggle('is-enlarged', p.big);
  }
  function burst(cls) {
    if (cls === 'burst-loop' && spin.classList.contains('burst-loop')) { return; }
    spin.classList.remove('burst-once', 'burst-loop');
    void spin.offsetWidth;
    if (cls) { spin.classList.add(cls); }
  }
  function currentSection() {
    var vw = window.innerWidth, vh = window.innerHeight, doc = document.documentElement;
    if (openSec && window.pageYOffset + vh >= doc.scrollHeight - 2) { return 'open'; }
    var el = document.elementFromPoint(vw / 2, vh / 2);
    var sec = el && el.closest ? el.closest('main > section') : null;
    return sec ? sec.id : null;
  }
  function settle(sec, id) {
    if (id === 'top') { mode = 'home'; dockBox = null; place(home()); clearCredit(); burst(null); return; }
    if (id === 'open') {
      var d = titleDock();
      if (d) { mode = 'title'; dockBox = null; place(d); if (d.noCredit) { clearCredit(); } else { placeCredit(d); } burst('burst-loop'); }
      else { mode = 'home'; dockBox = null; place(home()); clearCredit(); burst('burst-once'); }
      return;
    }
    var p = pick(sec, id);
    if (p) { mode = 'dock'; dockBox = p; place(p); clearCredit(); burst('burst-loop'); }
    else { mode = 'home'; dockBox = null; place(home()); clearCredit(); burst('burst-once'); }
  }
  function go() {
    queued = 0;
    if (reduce.matches) {
      place(home());
      clearCredit();
      if (active !== 'reduced') { active = 'reduced'; mode = 'home'; dockBox = null; burst(null); }
      return;
    }
    var id = currentSection();
    if (!id) { return; }
    var sec = document.getElementById(id);
    if (id !== active) { active = id; settle(sec, id); return; }
    if (mode === 'title') { var t = titleDock(); if (t) { place(t); if (t.noCredit) { clearCredit(); } else { placeCredit(t); } } return; }
    if (mode === 'dock') {
      var now = Date.now();
      if (now - lastCheck < 90) { return; }
      lastCheck = now;
      if (boxFree(dockBox.x, dockBox.y, dockBox.size)) { return; }
      var q = pick(sec, id);
      if (q) { dockBox = q; place(q); }
      else { mode = 'home'; dockBox = null; place(home()); clearCredit(); burst(null); }
    }
  }
  function queue() { if (!queued) { queued = requestAnimationFrame(go); } }
  function onResize() {
    if (reduce.matches) { place(home()); clearCredit(); return; }
    if (mode === 'title') { var t = titleDock(); if (t) { place(t); if (t.noCredit) { clearCredit(); } else { placeCredit(t); } } return; }
    if (mode === 'dock') {
      var sec = document.getElementById(active), q = sec ? pick(sec, active) : null;
      if (q) { dockBox = q; place(q); }
      else { mode = 'home'; dockBox = null; place(home()); clearCredit(); burst(null); }
      return;
    }
    if (active && active !== 'reduced') { place(home()); }
  }

  // JS drives top/left so the CSS home fallback (left 50% / margin) cannot double-offset
  logo.style.left = '0';
  logo.style.top = '0';
  logo.style.marginLeft = '0';
  logo.style.transition = 'none';
  go();
  requestAnimationFrame(function () { requestAnimationFrame(function () { logo.style.transition = ''; }); });

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', function () { onResize(); queue(); });
  if (reduce.addEventListener) {
    reduce.addEventListener('change', function () {
      logo.style.transition = 'none';
      queue();
      requestAnimationFrame(function () { logo.style.transition = ''; });
    });
  }
})();
