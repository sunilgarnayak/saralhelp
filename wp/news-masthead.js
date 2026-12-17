/* SaralHelp News masthead behaviour — V2 Centered Editorial & Horizontal Arc Ribbon (/news/ only).
   Served from R2 at https://saralhelp.com/media/site/news-masthead.v1.js (immutable; bump the version on every change).
   Declarative cards + links stay in the HTML; this only adds phrase cycling, search suggestions and the 3D arc. */
(function () {
  'use strict';
  var root = document.documentElement;
  var mast = document.querySelector('.sh-masthead');
  if (!mast) return;
  function $(id) { return document.getElementById(id); }
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Software rendering (html.sh-no-gpu, set by liquid-glass.js): keep the static look, skip decorative loops (D-016).
  var still = reduce || root.classList.contains('sh-no-gpu');

  // ---------- Cycling second line of the H1 ----------
  var phrases = [
    'verified from official sources.',
    'in plain English, updated daily.',
    'built for quick citizen decisions.',
    'zero clutter, zero guesswork.'
  ];
  var phraseEl = $('srPhrase');
  if (phraseEl && !reduce) {
    var pIdx = 0;
    setInterval(function () {
      if (document.hidden) return;
      phraseEl.classList.add('exit');
      setTimeout(function () {
        pIdx = (pIdx + 1) % phrases.length;
        phraseEl.textContent = phrases[pIdx];
        phraseEl.classList.remove('exit');
        phraseEl.classList.add('enter');
        void phraseEl.offsetWidth; // commit the enter state so the glide transitions
        window.requestAnimationFrame(function () { phraseEl.classList.remove('enter'); });
      }, 360);
    }, 3200);
  }

  // ---------- Hero search: combobox over real site destinations; typing + Enter runs the site search ----------
  var catalog = [
    { cat: 'Pillars', label: 'News — top stories & daily briefings', meta: 'News', href: '/news/', k: 'news headlines today briefing' },
    { cat: 'Pillars', label: 'Local — district rates, weather & updates', meta: 'Local', href: '/local/', k: 'local district city petrol diesel gold rate weather mandi pincode ifsc' },
    { cat: 'Pillars', label: 'Finance — tax, mutual funds & markets', meta: 'Finance', href: '/finance/', k: 'finance money tax income tax gst slab regime sip mutual fund emi market nifty sensex rbi' },
    { cat: 'Pillars', label: 'Schemes — central & state government schemes', meta: 'Schemes', href: '/schemes/', k: 'schemes yojana pmegp mudra pm-kisan subsidy pmay eligibility' },
    { cat: 'Pillars', label: 'Education — exams, jobs & form tools', meta: 'Education', href: '/education/', k: 'education exam upsc ssc job result photo signature resizer' },
    { cat: 'Pillars', label: 'Travel — routes, fuel & toll estimates', meta: 'Travel', href: '/travel/', k: 'travel route distance toll pnr tatkal trip' },
    { cat: 'News categories', label: 'Top Stories', meta: 'Category', href: '/category/top-stories/', k: 'top stories headlines' },
    { cat: 'News categories', label: 'India & Civic', meta: 'Category', href: '/category/india-civic/', k: 'india civic' },
    { cat: 'News categories', label: 'Politics', meta: 'Category', href: '/category/politics/', k: 'politics parliament' },
    { cat: 'News categories', label: 'Schemes & Policy', meta: 'Category', href: '/category/schemes-policy/', k: 'schemes policy government' },
    { cat: 'News categories', label: 'Stock Market', meta: 'Category', href: '/category/stock-market/', k: 'stock market nifty sensex shares' },
    { cat: 'News categories', label: 'Company News', meta: 'Category', href: '/category/company-news/', k: 'company news corporate' },
    { cat: 'News categories', label: 'Mutual Funds & Insurance', meta: 'Category', href: '/category/mf-insurance/', k: 'mutual funds insurance sip' },
    { cat: 'News categories', label: 'Personal Finance & Tax', meta: 'Category', href: '/category/finance-tax/', k: 'personal finance tax income tax gst' },
    { cat: 'News categories', label: 'Education & Jobs', meta: 'Category', href: '/category/education-jobs/', k: 'education jobs exam upsc ssc' },
    { cat: 'News categories', label: 'Tech & Cyber Safety', meta: 'Category', href: '/category/tech-cyber/', k: 'tech cyber safety online fraud' },
    { cat: 'News categories', label: 'International', meta: 'Category', href: '/category/international/', k: 'international world' },
    { cat: 'News categories', label: 'Celebrity & Entertainment', meta: 'Category', href: '/category/entertainment/', k: 'celebrity entertainment cinema' },
    { cat: 'News categories', label: 'Horoscope & Panchang', meta: 'Category', href: '/category/horoscope-panchang/', k: 'horoscope panchang rashifal' },
    { cat: 'News categories', label: 'Travel & Weather', meta: 'Category', href: '/category/travel-weather/', k: 'travel weather forecast' },
    { cat: 'News categories', label: 'Opinion & Editorial', meta: 'Category', href: '/category/opinion/', k: 'opinion editorial' }
  ];
  catalog.forEach(function (it) { it.hay = (it.label + ' ' + it.meta + ' ' + it.k).toLowerCase(); });

  var wrap = $('srWrap'), input = $('srInput'), list = $('srDropdown'), clear = $('srClear');
  if (wrap && input && list) {
    var matches = [], active = -1;
    var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

    function setActive(i) {
      active = i;
      var opts = list.querySelectorAll('.sr-item');
      for (var j = 0; j < opts.length; j++) {
        var on = Number(opts[j].getAttribute('data-idx')) === active;
        opts[j].classList.toggle('active', on);
        opts[j].setAttribute('aria-selected', on ? 'true' : 'false');
      }
      if (active > -1 && opts[active]) {
        input.setAttribute('aria-activedescendant', opts[active].id);
        if (opts[active].scrollIntoView) opts[active].scrollIntoView({ block: 'nearest' });
      } else {
        input.removeAttribute('aria-activedescendant');
      }
    }
    function open(on) {
      wrap.classList.toggle('open', on);
      input.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (!on) setActive(-1);
    }
    function render() {
      var raw = input.value.trim();
      var q = raw.toLowerCase();
      wrap.classList.toggle('has-val', raw.length > 0);
      var items = [];
      for (var i = 0; i < catalog.length; i++) {
        if (!q || catalog[i].hay.indexOf(q) > -1) items.push(catalog[i]);
      }
      if (raw) {
        items.push({ cat: '', label: 'Search SaralHelp for \u201C' + raw + '\u201D', meta: 'Site search', href: '/?s=' + encodeURIComponent(raw), all: true });
      }
      matches = items;
      var html = '', lastCat = null;
      items.forEach(function (it, idx) {
        if (it.cat && it.cat !== lastCat) {
          html += '<div class="sr-group-label" role="presentation">' + esc(it.cat) + '</div>';
          lastCat = it.cat;
        }
        html += '<a class="sr-item' + (it.all ? ' sr-all' : '') + '" id="srOpt-' + idx + '" role="option" aria-selected="false" data-idx="' + idx + '" href="' + esc(it.href) + '"><span>' + esc(it.label) + '</span><small>' + esc(it.meta) + '</small></a>';
      });
      list.innerHTML = html || '<div class="sr-empty">No results. Try RBI, tax, gold, or PMEGP.</div>';
      setActive(-1);
    }
    function pick(idx) {
      var it = matches[idx];
      if (!it) return;
      open(false);
      window.location.href = it.href;
    }

    input.addEventListener('focus', function () { render(); open(true); });
    input.addEventListener('input', function () { render(); open(true); });
    input.addEventListener('keydown', function (e) {
      var isOpen = wrap.classList.contains('open');
      if (e.key === 'ArrowDown') {
        if (!isOpen) { render(); open(true); }
        setActive(Math.min(active + 1, matches.length - 1));
        e.preventDefault();
      } else if (e.key === 'ArrowUp') {
        if (!isOpen) { render(); open(true); }
        setActive(Math.max(active - 1, 0));
        e.preventDefault();
      } else if (e.key === 'Enter' && isOpen) {
        if (active > -1) { e.preventDefault(); pick(active); }   // no active option: the form submits to /?s=...
      } else if (e.key === 'Escape' && isOpen) {
        open(false);
        e.preventDefault();
      }
    });
    list.addEventListener('click', function (e) {
      var a = e.target.closest('.sr-item');
      if (!a) return;
      e.preventDefault();
      pick(Number(a.getAttribute('data-idx')));
    });
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) open(false); });
    wrap.addEventListener('focusout', function (e) { if (!wrap.contains(e.relatedTarget)) open(false); });
    if (clear) {
      clear.addEventListener('click', function () { input.value = ''; render(); open(true); input.focus(); });
    }
    // Short placeholder on narrow screens so the prompt is not cut mid-word.
    var narrow = window.matchMedia('(max-width: 520px)');
    function setPlaceholder() { input.placeholder = narrow.matches ? 'Search SaralHelp...' : 'Search RBI rules, tax slabs, schemes, gold rate...'; }
    setPlaceholder();
    if (narrow.addEventListener) narrow.addEventListener('change', setPlaceholder);
  }

  // ---------- Horizontal Arc Ribbon ----------
  var stage = $('arcStage');
  var cards = stage ? Array.prototype.slice.call(stage.querySelectorAll('.arc-card')) : [];
  if (cards.length) {
    var n = cards.length, idx = 0, timer = null, hover = false, focusIn = false, pinned = false;
    var toggle = $('arcToggle');
    var ctrl = $('arcCtrl');

    function layout() {
      var gap = window.innerWidth < 680 ? 220 : 272;
      cards.forEach(function (el, i) {
        var d = i - idx;
        if (d > n / 2) d -= n;
        if (d < -n / 2) d += n;
        var a = Math.abs(d);
        var sc = Math.max(0.78, 1 - a * 0.09);
        el.classList.toggle('is-front', a === 0);
        el.style.transform = 'translate3d(' + (d * gap) + 'px, ' + (a * 14) + 'px, ' + (-a * 86) + 'px) rotateY(' + (-d * 16) + 'deg) scale(' + sc.toFixed(3) + ')';
        el.style.opacity = a === 0 ? '1' : a === 1 ? '0.80' : a === 2 ? '0.48' : '0';
        el.style.filter = a === 0 ? 'none' : 'saturate(' + (a === 1 ? 0.78 : 0.55) + ')';
        el.style.zIndex = String(10 - a);
      });
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function start() {
      stop();
      if (still || pinned) return;
      timer = setInterval(function () {
        if (document.hidden || hover || focusIn) return;
        idx = (idx + 1) % n;
        layout();
      }, 4000);
    }
    function select(i) { idx = ((i % n) + n) % n; layout(); start(); }

    stage.classList.add('is-arc');
    mast.classList.add('arc-ready');
    if (toggle) {
      // No auto-rotation under reduced motion or software rendering, so there is nothing to pause.
      if (still && ctrl) ctrl.hidden = true;
      toggle.addEventListener('click', function () {
        pinned = !pinned;
        toggle.classList.toggle('is-paused', pinned);
        toggle.querySelector('span').textContent = pinned ? 'Play rotation' : 'Pause rotation';
        start();
      });
    }
    stage.addEventListener('click', function (e) {
      var card = e.target.closest('.arc-card');
      if (!card) return;
      var i = cards.indexOf(card);
      if (i === idx) return; // front card: follow its link
      e.preventDefault();    // side card: bring it to the front first
      select(i);
    });
    stage.addEventListener('pointerenter', function () { hover = true; });
    stage.addEventListener('pointerleave', function () { hover = false; });
    stage.addEventListener('focusin', function () {
      focusIn = true;
      var card = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.arc-card') : null;
      var i = card ? cards.indexOf(card) : -1;
      if (i > -1 && i !== idx) select(i);
    });
    stage.addEventListener('focusout', function (e) { if (!stage.contains(e.relatedTarget)) focusIn = false; });
    window.addEventListener('resize', layout);

    idx = 0;
    layout();
    start();
  }
})();
