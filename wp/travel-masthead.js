/* SaralHelp Travel masthead search behaviour — v2 Fluent combobox (page /travel/ only).
   v2: catalog follows the owner's travel menu (Train, Flight, Bus, Find Routes, Destinations).
   Focus pops the bar over a blurred page (dual acrylic scrims, mechanics of the site spotlight D-012);
   typing shows a dropdown of travel guides + real routes; free text searches news posts.
   Fluent/APG details: options are tabindex="-1" (aria-activedescendant owns selection), groups are
   role="group" + labelled, and the background is inert while the pop is open (D-012 mechanism).
   ES5, mirrors news-masthead.js patterns. Served from R2 media/site/travel-masthead.vN.js (immutable). */
(function () {
  'use strict';
  var mast = document.querySelector('.sh-travel-masthead');
  if (!mast) return;
  var wrap = document.getElementById('srWrap');
  var input = document.getElementById('trvSrInput');
  var list = document.getElementById('srDropdown');
  if (!wrap || !input || !list) return;

  // Static, honest catalog: the page's own guides + real routes. Nothing fabricated.
  var catalog = [
    { cat: 'Travel guides', label: 'Train', meta: 'Guide', href: '#train', k: 'train rail pnr quota tatkal booking window irctc indian railways reservation' },
    { cat: 'Travel guides', label: 'Flight', meta: 'Guide', href: '#flight', k: 'flight airfare airport dgca visa baggage airline rule' },
    { cat: 'Travel guides', label: 'Bus', meta: 'Guide', href: '#bus', k: 'bus state carrier rtc booking pass concession route' },
    { cat: 'Travel guides', label: 'Find Routes', meta: 'Guide', href: '#find-routes', k: 'find route road distance fuel toll cost driving car highway' },
    { cat: 'Travel guides', label: 'Destinations', meta: 'Guide', href: '#destinations', k: 'destination trip checklist packing documents seasonal advisory heritage tourism' },
    { cat: 'Travel news & topics', label: 'Travel & Weather News', meta: 'Category', href: '/category/travel-weather/', k: 'travel weather rail rule flight airfare visa advisory news' },
    { cat: 'Travel news & topics', label: 'Weather for Your District', meta: 'Local', href: '/local/', k: 'weather district imd alert rain forecast' },
    { cat: 'Travel news & topics', label: 'Latest News', meta: 'News', href: '/news/', k: 'latest news headlines today' }
  ];
  catalog.forEach(function (it) { it.hay = (it.label + ' ' + it.meta + ' ' + it.k).toLowerCase(); });

  // While the pop is open the blurred background must not stay focusable (WCAG 2.4.3/2.4.11, D-012).
  var INERT_SEL = ['.trv-tools', '.trv-topics', '.sh-page-shell', '.sh-lg-header', '.sh-lg-footer'];
  function setInert(on) {
    for (var i = 0; i < INERT_SEL.length; i++) {
      var el = document.querySelector(INERT_SEL[i]);
      if (!el) continue;
      if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    }
  }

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
    mast.classList.toggle('trv-search-open', on);
    input.setAttribute('aria-expanded', on ? 'true' : 'false');
    setInert(on);
    if (!on) setActive(-1);
  }

  function render() {
    var raw = input.value.trim();
    var q = raw.toLowerCase();
    var items = [];
    for (var i = 0; i < catalog.length; i++) {
      if (!q || catalog[i].hay.indexOf(q) > -1) items.push(catalog[i]);
    }
    var groups = [];
    items.forEach(function (it) {
      var g = groups[groups.length - 1];
      if (!g || g.cat !== it.cat) { g = { cat: it.cat, items: [] }; groups.push(g); }
      g.items.push(it);
    });
    if (raw) {
      groups.push({ cat: 'News search', items: [{ label: 'Search travel news for \u201C' + raw + '\u201D', meta: 'Posts', href: '/?s=' + encodeURIComponent(raw) + '&post_type=post', all: true }] });
    }
    matches = [];
    var html = '';
    groups.forEach(function (g, gi) {
      html += '<div class="sr-group" role="group" aria-labelledby="trvGrp-' + gi + '"><div class="sr-group-label" id="trvGrp-' + gi + '" role="presentation">' + esc(g.cat) + '</div>';
      g.items.forEach(function (it) {
        var idx = matches.length;
        matches.push(it);
        html += '<a class="sr-item' + (it.all ? ' sr-all' : '') + '" id="trvOpt-' + idx + '" role="option" aria-selected="false" tabindex="-1" data-idx="' + idx + '" href="' + esc(it.href) + '"><span>' + esc(it.label) + '</span><small>' + esc(it.meta) + '</small></a>';
      });
      html += '</div>';
    });
    list.innerHTML = html || '<div class="sr-empty">No matches. Try rail, toll, visa or weather.</div>';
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
      if (active > -1) { e.preventDefault(); pick(active); }   // no active option: the form submits /?s=...&post_type=post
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
})();
