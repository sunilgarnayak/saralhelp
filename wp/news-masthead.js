/* SaralHelp News masthead behaviour — V3 Centered Editorial & Latest-News Arc Ribbon (/news/ only).
   Served from R2 at https://saralhelp.com/media/site/news-masthead.vN.js (immutable; bump the version on every change).
   H1 line 1 stays constant; lines 2 (gradient) and 3 follow the card in focus. Also adds search suggestions,
   and the 3D arc of latest-per-category news cards filled from WP REST (data-api). */
(function () {
  'use strict';
  var root = document.documentElement;
  var mast = document.querySelector('.sh-masthead');
  if (!mast) return;
  function $(id) { return document.getElementById(id); }
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Software rendering (html.sh-no-gpu, set by liquid-glass.js): keep the static look, skip decorative loops (D-016).
  var still = reduce || root.classList.contains('sh-no-gpu');

  // ---------- Hero lines 2 and 3: follow the latest-news card in focus (line 1 is constant) ----------
  var heroLead = $('heroLead'), heroDek = $('heroDek'), heroCat = null;
  // Each pair suits its category card; keep them short so line 2 stays on one line at 768px+ and line 3 on one line at desktop.
  var HERO_COPY = {
    opinion: { lead: 'Opinion, without the noise.', dek: 'Editorials and analysis, explained simply.' },
    'india-civic': { lead: 'Your ward, decoded.', dek: 'Civic rules and local services, explained.' },
    politics: { lead: 'Parliament, in plain English.', dek: 'Bills, debates and votes, explained.' },
    'schemes-policy': { lead: 'Schemes that reach you.', dek: 'Eligibility and how to apply, step by step.' },
    'tech-cyber': { lead: 'A step ahead of scams.', dek: 'Fraud alerts and safety steps you can use.' },
    international: { lead: 'The world, explained for India.', dek: 'Global events and their impact on India.' },
    entertainment: { lead: 'Culture, without the clutter.', dek: 'Releases, awards and box office, verified.' },
    sports: { lead: 'Local grounds to the big stage.', dek: 'Results, fixtures and the stories behind them.' }
  };
  // Plate illustrations: each category fades in its own compressed WebP wash behind the veils (slow crossfade + drift).
  var BASE_ART = 'https://saralhelp.com/media/site/news-masthead-bg.v1.webp';
  var ART = {
    opinion: 'https://saralhelp.com/media/site/news-art.opinion.v2.webp',
    'india-civic': 'https://saralhelp.com/media/site/news-art.india-civic.v2.webp',
    politics: 'https://saralhelp.com/media/site/news-art.politics.v2.webp',
    'schemes-policy': 'https://saralhelp.com/media/site/news-art.schemes-policy.v2.webp',
    international: 'https://saralhelp.com/media/site/news-art.international.v2.webp',
    entertainment: 'https://saralhelp.com/media/site/news-art.entertainment.v2.webp',
    sports: 'https://saralhelp.com/media/site/news-art.sports.v2.webp'
  };
  var artShots = Array.prototype.slice.call(document.querySelectorAll('.plate-shot'));
  var artIdx = 0, artUrl = '', artToken = 0;
  function setArt(url) {
    if (!url || url === artUrl || artShots.length < 2) return;
    var token = ++artToken;
    var im = new Image();
    var apply = function () {
      if (token !== artToken || artUrl === url) return;   // a newer card won, or already painted
      artUrl = url;
      var next = artShots[1 - artIdx], cur = artShots[artIdx];
      next.style.backgroundImage = 'url("' + url + '")';
      void next.offsetHeight;   // paint the new image at opacity 0 so the class toggle fades it in
      next.classList.add('is-on');
      cur.classList.remove('is-on');
      artIdx = 1 - artIdx;
    };
    im.onload = apply;   // never fade to a half-downloaded illustration
    im.src = url;
    if (im.complete && im.naturalWidth) apply();
  }
  function preloadArt() {   // only on pages that actually show cards (live has none yet)
    Object.keys(ART).forEach(function (k) { var im = new Image(); im.src = ART[k]; });
  }

  var heroSwapTimer = null;
  function syncHero(slug) {
    if (slug === heroCat) return;
    var copy = HERO_COPY[slug];
    if (!copy) return;
    heroCat = slug;
    setArt(ART[slug] || BASE_ART);   // the wash starts moving while the words hand over
    var paint = function () {
      mast.setAttribute('data-focus', slug);
      if (heroLead) heroLead.textContent = copy.lead;
      if (heroDek) heroDek.textContent = copy.dek;
    };
    if (still || !heroLead || !heroDek) { paint(); return; }
    if (heroSwapTimer) clearTimeout(heroSwapTimer);
    heroLead.classList.add('is-swapping');
    heroDek.classList.add('is-swapping');
    heroSwapTimer = setTimeout(function () {
      paint();
      heroLead.classList.remove('is-swapping');
      heroDek.classList.remove('is-swapping');
      heroSwapTimer = null;
    }, 175);
  }

  // ---------- Hero search: combobox over news categories only; typing + Enter searches news posts only (post_type=post) ----------
  var catalog = [
    { cat: 'India news', label: 'Top Stories', meta: 'Category', href: '/category/top-stories/', k: 'top stories headlines breaking india' },
    { cat: 'India news', label: 'India & Civic', meta: 'Category', href: '/category/india-civic/', k: 'india civic courts legal infrastructure weather' },
    { cat: 'India news', label: 'Politics', meta: 'Category', href: '/category/politics/', k: 'politics parliament elections assemblies parties' },
    { cat: 'India news', label: 'Economy', meta: 'Category', href: '/category/economy/', k: 'economy markets banking trade inflation business gdp rbi budget' },
    { cat: 'India news', label: 'Schemes & Policy', meta: 'Category', href: '/category/schemes-policy/', k: 'schemes policy government welfare regulatory' },
    { cat: 'India news', label: 'Tech & Cyber Safety', meta: 'Category', href: '/category/tech-cyber/', k: 'tech cyber safety ai gadgets digital policy fraud' },
    { cat: 'India news', label: 'Entertainment', meta: 'Category', href: '/category/entertainment/', k: 'entertainment bollywood regional cinema ott celebrity' },
    { cat: 'India news', label: 'Sports', meta: 'Category', href: '/category/sports/', k: 'sports cricket ipl chess national' },
    { cat: 'India news', label: 'Education & Jobs', meta: 'Category', href: '/category/education-jobs/', k: 'education jobs exam results admission scholarship syllabus' },
    { cat: 'India news', label: 'Travel & Weather', meta: 'Category', href: '/category/travel-weather/', k: 'travel weather imd alert rain flights trains holiday' },
    { cat: 'India news', label: 'Opinion & Editorial', meta: 'Category', href: '/category/opinion/', k: 'opinion editorial analysis commentary' },
    { cat: 'International news', label: 'Geopolitics & Conflict', meta: 'Category', href: '/category/geopolitics-conflict/', k: 'geopolitics conflict diplomacy summits wars sanctions un nato' },
    { cat: 'International news', label: 'US & Americas', meta: 'Category', href: '/category/us-americas/', k: 'us americas white house congress canada latin america' },
    { cat: 'International news', label: 'Asia & Neighbourhood', meta: 'Category', href: '/category/asia-neighbourhood/', k: 'asia china pakistan bangladesh sri lanka middle east' },
    { cat: 'International news', label: 'Global Economy', meta: 'Category', href: '/category/global-economy-markets/', k: 'global economy fed reserve oil commodities tariffs inflation earnings markets' },
    { cat: 'International news', label: 'Tech & AI', meta: 'Category', href: '/category/tech-ai/', k: 'tech ai big tech chips regulation cybersecurity launches' },
    { cat: 'International news', label: 'Climate & Science', meta: 'Category', href: '/category/climate-science/', k: 'climate science cop weather space medical breakthroughs' },
    { cat: 'International news', label: 'Global Sports', meta: 'Category', href: '/category/global-sports/', k: 'global sports football premier league fifa tennis f1' },
    { cat: 'International news', label: 'Culture', meta: 'Category', href: '/category/culture-entertainment/', k: 'culture hollywood cinema streaming lifestyle entertainment' },
    { cat: 'International news', label: 'Opinion', meta: 'Category', href: '/category/opinion-explainers/', k: 'opinion explainers backgrounders treaties analysis' }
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
      mast.classList.toggle('sh-msearch-open', on);   // shared masthead-search.css keys the scrims/pop/z-elevation on this
      input.setAttribute('aria-expanded', on ? 'true' : 'false');
      setMsInert(on);
      if (!on) setActive(-1);
    }
    // While the search pop is open the blurred background must not stay focusable (WCAG 2.4.3/2.4.11, D-012).
    var MS_INERT_SEL = ['.arc-stage', '.sh-lg-header', '.sh-lg-footer'];
    function setMsInert(on) {
      for (var i = 0; i < MS_INERT_SEL.length; i++) {
        var el = document.querySelector(MS_INERT_SEL[i]);
        if (!el) continue;
        if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
      }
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
        items.push({ cat: '', label: 'Search news for \u201C' + raw + '\u201D', meta: 'News search', href: '/?s=' + encodeURIComponent(raw) + '&post_type=post', all: true });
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
        if (active > -1) { e.preventDefault(); pick(active); }   // no active option: the form submits to /?s=...&post_type=post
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
  }

  // ---------- Horizontal Arc Ribbon: latest post from each news category (WP REST), hero image + headline only ----------
  var stage = $('arcStage');
  if (stage) {
    var ARC_SLUGS = ['opinion', 'india-civic', 'politics', 'schemes-policy', 'tech-cyber', 'international', 'entertainment', 'sports'];
    var api = (stage.getAttribute('data-api') || '').replace(/\/+$/, '');
    function plain(html) {   // decode REST-rendered titles ("&#8217;", "&amp;") without touching the live DOM
      try { return new DOMParser().parseFromString('<p>' + String(html == null ? '' : html) + '</p>', 'text/html').body.textContent.replace(/\s+/g, ' ').trim(); }
      catch (e) { return String(html == null ? '' : html); }
    }
    function getJSON(url) {
      return fetch(url, { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    }
    function mediaFor(post) {
      var em = post && post._embedded && post._embedded['wp:featuredmedia'] && post._embedded['wp:featuredmedia'][0];
      if (!em || em.code) return '';
      var s = em.media_details && em.media_details.sizes, pick = s && (s.medium_large || s.large || s.medium);
      return (pick && pick.source_url) || em.source_url || '';
    }
    function cardFor(cat, post, i) {
      var a = document.createElement('a');
      a.className = 'arc-card';
      a.setAttribute('data-cat', cat.slug);
      a.href = post.link || '#';
      var src = mediaFor(post);
      if (src) {
        var img = document.createElement('img');
        img.className = 'arc-thumb';
        img.alt = '';
        img.width = 640; img.height = 360;
        img.decoding = 'async';
        img.loading = i < 3 ? 'eager' : 'lazy';
        img.src = src;
        a.appendChild(img);
      }
      var scrim = document.createElement('span'); scrim.className = 'arc-scrim'; scrim.setAttribute('aria-hidden', 'true');
      var body = document.createElement('span'); body.className = 'arc-body';
      var kicker = document.createElement('span'); kicker.className = 'arc-kicker'; kicker.textContent = plain(cat.name) || cat.slug;
      var hl = document.createElement('h3'); hl.className = 'arc-hl'; hl.textContent = plain(post.title && post.title.rendered) || plain(cat.name);
      body.appendChild(kicker); body.appendChild(hl);
      a.appendChild(scrim); a.appendChild(body);
      return a;
    }

    function initArc() {
      var cards = Array.prototype.slice.call(stage.querySelectorAll('.arc-card'));
      if (!cards.length) return;
      var n = cards.length, idx = 0, timer = null, hover = false, focusIn = false, pinned = false;
      var slider = $('arcSlider'), sliderWrap = $('arcSliderWrap'), ctrl = $('arcCtrl');

      function layout() {
        /* Three cards only, parked on the right so the focused category's plate art stays clear on the left.
           The previous/next cards wrap, so all categories still take a turn at the front. */
        var w = cards[0].offsetWidth || 262;
        var gap = Math.round(w * 0.08);
        var slot = w + gap;
        var groupW = w * 3 + gap * 2;
        var shift = Math.max(0, stage.clientWidth / 2 - groupW / 2 - Math.max(24, stage.clientWidth * 0.04));
        var phone = window.innerWidth <= 720;   // phones show the front card only
        if (ctrl) ctrl.style.setProperty('--arc-shift', shift + 'px');
        cards.forEach(function (el, i) {
          var d = i - idx;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          var a = Math.abs(d), shown = phone ? a === 0 : a <= 1;
          var sc = Math.max(0.9, 1 - a * 0.05);
          el.classList.toggle('is-front', a === 0);
          el.style.transform = 'translate3d(' + (d * slot + shift) + 'px, ' + (a * 8) + 'px, ' + (-a * 60) + 'px) rotateY(' + (-d * 10) + 'deg) scale(' + sc.toFixed(3) + ')';
          el.style.opacity = shown ? '1' : '0';
          el.style.filter = a === 0 ? 'none' : 'saturate(0.85)';
          el.style.zIndex = String(10 - a);
          // Off-window cards must leave the tab order and the a11y tree too.
          if (shown) { el.removeAttribute('aria-hidden'); el.removeAttribute('tabindex'); el.style.pointerEvents = ''; }
          else { el.setAttribute('aria-hidden', 'true'); el.setAttribute('tabindex', '-1'); el.style.pointerEvents = 'none'; }
        });
        if (slider) {
          slider.value = String(idx);
          var fk = cards[idx].querySelector('.arc-kicker');
          if (fk) slider.setAttribute('aria-valuetext', fk.textContent);
          if (sliderWrap) sliderWrap.style.setProperty('--p', (6 + (n > 1 ? idx / (n - 1) : 0) * (Math.max(slider.clientWidth || 132, 12) - 12)) + 'px');
        }
        syncHero(cards[idx].getAttribute('data-cat'));
      }
      function stop() { if (timer) { clearInterval(timer); timer = null; } }
      function start() {
        stop();
        if (still || pinned || n < 2) return;
        timer = setInterval(function () {
          if (document.hidden || hover || focusIn) return;
          idx = (idx + 1) % n;
          layout();
        }, 4000);
      }
      function select(i) { idx = ((i % n) + n) % n; layout(); start(); }

      stage.classList.add('is-arc');
      preloadArt();
      if (n > 1) {
        mast.classList.add('arc-ready');
        if (slider) {
          slider.max = String(n - 1);
          // Pointing at or tabbing to the slider holds the rotation; moving it stops the rotation for good.
          if (sliderWrap) {
            sliderWrap.addEventListener('pointerenter', function () { hover = true; });
            sliderWrap.addEventListener('pointerleave', function () { hover = false; });
          }
          slider.addEventListener('focus', function () { focusIn = true; });
          slider.addEventListener('blur', function () { focusIn = false; });
          slider.addEventListener('input', function () { pinned = true; select(Number(slider.value)); });
        }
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

    getJSON(api + '/categories?slug=' + ARC_SLUGS.join(',') + '&per_page=20&_fields=id,slug,name').then(function (cats) {
      var bySlug = {};
      (Array.isArray(cats) ? cats : []).forEach(function (c) { bySlug[c.slug] = c; });
      var ordered = ARC_SLUGS.map(function (s) { return bySlug[s]; }).filter(Boolean);
      return Promise.all(ordered.map(function (cat) {
        return getJSON(api + '/posts?categories=' + encodeURIComponent(cat.id) + '&per_page=1&orderby=date&order=desc&_embed=1').then(function (list) {
          return { cat: cat, post: Array.isArray(list) && list[0] ? list[0] : null };
        });
      }));
    }).then(function (items) {
      var i = 0;
      items.forEach(function (it) { if (it.post) stage.appendChild(cardFor(it.cat, it.post, i++)); });
      if (!i) {   // no published news yet: keep the hero slim instead of showing an empty stage
        stage.style.display = 'none';
        return;   // the slider stays hidden until .arc-ready is set by initArc()
      }
      initArc();
    }).catch(function () {});
  }
})();
