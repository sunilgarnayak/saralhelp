/* SaralHelp masthead search experience v1 — shared across section mastheads.
   On /finance/ /schemes/ /education/ (static search bars): wires the full Fluent combobox —
   focus pops the bar over a blurred page, typing shows a dropdown catalog derived from the
   page's own real links (guide/tool cards + topic nav), free text searches news posts.
   On /news/ (news-masthead.js owns the combobox): injects only the shared scrims; the open
   state class .sh-msearch-open is set by news-masthead.js itself.
   /travel/ keeps its own implementation (travel-masthead.js) and never loads this file.
   Background inert while open; no fabricated catalog entries anywhere.
   Served from R2 media/site/masthead-search.vN.js (immutable). */
(function () {
  'use strict';
  var mast = document.querySelector('.sh-masthead');
  if (!mast) return;
  var plate = mast.querySelector('.unified-plate');
  if (!plate) return;

  // ---------- scrims (every page, Travel included if it ever loads this) ----------
  if (!mast.querySelector('.sh-ms-scrim')) {
    var scrim = document.createElement('div');
    scrim.className = 'sh-ms-scrim';
    scrim.setAttribute('aria-hidden', 'true');
    mast.insertBefore(scrim, mast.firstChild);
  }
  if (!plate.querySelector('.sh-ms-plate-scrim')) {
    var pscrim = document.createElement('div');
    pscrim.className = 'sh-ms-plate-scrim';
    pscrim.setAttribute('aria-hidden', 'true');
    plate.insertBefore(pscrim, plate.querySelector('.v2-top'));
  }

  // ---------- News: news-masthead.js owns the combobox; stop after scrims ----------
  if (mast.querySelector('.arc-stage')) return;

  // ---------- static sections: wire the combobox ----------
  var wrap = mast.querySelector('.search-wrap');
  var input = wrap ? wrap.querySelector('input[type="search"]') : null;
  if (!wrap || !input) return;

  // Auto-catalog from the page's own real links: guide/tool cards first, then the topic nav.
  var catalog = [];
  var seen = {};
  function push(href, label, meta, keys) {
    var k = href + '|' + label;
    if (seen[k] || !href || !label) return;
    seen[k] = 1;
    catalog.push({ href: href, label: label, meta: meta, keys: (label + ' ' + meta + ' ' + (keys || '')).toLowerCase() });
  }
  var cardLinks = mast.querySelectorAll('.unified-plate ul[class$="-cards"] a, .unified-plate ul[class$="-tools"] a');
  for (var i = 0; i < cardLinks.length; i++) {
    var a = cardLinks[i];
    var name = a.querySelector('[class$="-name"]');
    push(a.getAttribute('href'), (name ? name.textContent : a.textContent).replace(/\s+/g, ' ').trim(), 'On this page', a.textContent);
  }
  var topicLinks = mast.querySelectorAll('.unified-plate nav[class$="-topics"] a');
  for (var j = 0; j < topicLinks.length; j++) {
    push(topicLinks[j].getAttribute('href'), topicLinks[j].textContent.replace(/\s+/g, ' ').trim(), 'Topic', '');
  }
  if (!catalog.length) return;   // nothing honest to suggest

  var list = wrap.querySelector('.sr-dropdown');
  if (!list) {
    list = document.createElement('div');
    list.className = 'sr-dropdown';
    list.id = 'msDropdown';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Search suggestions');
    wrap.appendChild(list);
  }
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-autocomplete', 'list');

  // While the pop is open the blurred background must not stay focusable (WCAG 2.4.3/2.4.11, D-012).
  var INERT_SEL = ['[class$="-cards"]', '[class$="-tools"]', 'nav[class$="-topics"]', '.sh-page-shell', '.sh-lg-header', '.sh-lg-footer'];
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
    mast.classList.toggle('sh-msearch-open', on);
    input.setAttribute('aria-expanded', on ? 'true' : 'false');
    setInert(on);
    if (!on) setActive(-1);
  }

  function render() {
    var raw = input.value.trim();
    var q = raw.toLowerCase();
    var items = [];
    for (var i = 0; i < catalog.length; i++) {
      if (!q || catalog[i].keys.indexOf(q) > -1) items.push(catalog[i]);
    }
    var groups = [];
    items.forEach(function (it) {
      var g = groups[groups.length - 1];
      if (!g || g.meta !== it.meta) { g = { meta: it.meta, items: [] }; groups.push(g); }
      g.items.push(it);
    });
    if (raw) {
      groups.push({ meta: 'News search', items: [{ label: 'Search news for \u201C' + raw + '\u201D', meta: 'Posts', href: '/?s=' + encodeURIComponent(raw) + '&post_type=post', all: true }] });
    }
    matches = [];
    var html = '';
    groups.forEach(function (g, gi) {
      html += '<div class="sr-group" role="group" aria-labelledby="msGrp-' + gi + '"><div class="sr-group-label" id="msGrp-' + gi + '" role="presentation">' + esc(g.meta) + '</div>';
      g.items.forEach(function (it) {
        var idx = matches.length;
        matches.push(it);
        html += '<a class="sr-item' + (it.all ? ' sr-all' : '') + '" id="msOpt-' + idx + '" role="option" aria-selected="false" tabindex="-1" data-idx="' + idx + '" href="' + esc(it.href) + '"><span>' + esc(it.label) + '</span><small>' + esc(it.meta) + '</small></a>';
      });
      html += '</div>';
    });
    list.innerHTML = html || '<div class="sr-empty">No matches. Try a topic or a scheme name.</div>';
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
