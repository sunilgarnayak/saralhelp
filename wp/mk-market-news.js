/* SaralHelp Markets — "Markets & companies" news carousel under the Live Indices chart (page 17).
   Source: wp/mk-market-news.js. R2: media/site/mk-market-news.vN.js (immutable; bump every change).
   Replaces the generated daily brief (#mkBrief — hidden by mk-market-news.css) with this newsroom's own
   stock-market / company stories: WP REST posts from Stock Market (cat 15) + Company News (cat 16).
   Every card is a published article with its real hero image and date; the block keeps itself out of the
   DOM while that desk has no story, so nothing is invented to fill the space.
   dash-markets.js rebuilds #mkBody on every refresh, so mounting is driven by a MutationObserver. */
(function (root) {
  'use strict';
  var doc = root.document;
  var API = 'https://saralhelp.com/wp-json/wp/v2/posts?categories=15,16&per_page=9&_embed=wp%3Afeaturedmedia%2Cwp%3Aterm&_fields=id,link,date,title,excerpt,_embedded,_links';
  var CACHE_KEY = 'shmkn1';
  var CACHE_MS = 5 * 60 * 1000;
  var CATS = { 'stock-market': 'Stock market', 'company-news': 'Company news' };
  var host = null, loaded = false, queued = false;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function text(html) { return new root.DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim(); }
  function clip(s, n) { if (s.length <= n) return s; var cut = s.slice(0, n); return cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : n).replace(/[,;:.]$/, '') + '\u2026'; }
  function day(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  var ICON_PREV = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 3.5 5 8l4.5 4.5"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5 11 8l-4.5 4.5"/></svg>';
  var ICON_GO = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"/></svg>';

  function normalise(p) {
    if (!p || !p.link) return null;
    var media = (p._embedded && p._embedded['wp:featuredmedia'] && p._embedded['wp:featuredmedia'][0]) || null;
    var sizes = (media && media.media_details && media.media_details.sizes) || {};
    var pick = sizes.medium_large || sizes.large || sizes.full || null;
    var terms = (p._embedded && p._embedded['wp:term']) || [];
    var cat = '';
    terms.forEach(function (group) {
      (group || []).forEach(function (t) {
        if (t && t.taxonomy === 'category' && CATS[t.slug] && !cat) cat = t.slug;
      });
    });
    return {
      url: p.link,
      title: text(p.title && p.title.rendered),
      dek: clip(text(p.excerpt && p.excerpt.rendered).replace(/\s*\[(&hellip;|…)\]$/, '').replace(/\s*(…|\[…\])$/, ''), 150),
      date: day(p.date),
      cat: cat,
      img: (pick && pick.source_url) || (media && media.source_url) || '',
      w: (pick && pick.width) || 0,
      h: (pick && pick.height) || 0,
      alt: text(media && media.alt_text) || text(p.title && p.title.rendered)
    };
  }

  function load() {
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { cached = null; }
    if (cached && cached.t && Date.now() - cached.t < CACHE_MS && Array.isArray(cached.posts)) return Promise.resolve(cached.posts);
    return fetch(API, { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (list) {
      var posts = (Array.isArray(list) ? list : []).map(normalise).filter(function (p) { return p && p.title; });
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), posts: posts })); } catch (e) {}
      return posts;
    }).catch(function (e) { console.warn('market news', e); return []; });
  }

  function card(p, i, n) {
    var meta = p.cat ? '<span class="mkn-tag' + (p.cat === 'company-news' ? ' mkn-tag--company' : '') + '">' + esc(CATS[p.cat]) + '</span><span class="mkn-dot" aria-hidden="true"></span>' : '';
    return '<li class="mkn-cell" role="group" aria-roledescription="slide" aria-label="Story ' + (i + 1) + ' of ' + n + '">' +
      '<a class="mkn-card" href="' + esc(p.url) + '">' +
      (p.img ? '<span class="mkn-media"><img src="' + esc(p.img) + '" alt="' + esc(p.alt) + '"' + (p.w && p.h ? ' width="' + p.w + '" height="' + p.h + '"' : '') + ' loading="lazy" decoding="async"></span>' : '') +
      '<span class="mkn-body">' +
      '<span class="mkn-meta">' + meta + '<span class="mkn-date">' + esc(p.date) + '</span></span>' +
      '<span class="mkn-h">' + esc(p.title) + '</span>' +
      (p.dek ? '<span class="mkn-dek">' + esc(p.dek) + '</span>' : '') +
      '<span class="mkn-more">Read story' + ICON_GO + '</span>' +
      '</span></a></li>';
  }

  function build() {
    host = doc.createElement('section');
    host.className = 'mkn';
    host.id = 'mkMarketNews';
    host.hidden = true;
    host.setAttribute('aria-labelledby', 'mknTitle');
    host.innerHTML = '<div class="mkn-head"><div><p class="mkn-eyebrow">Markets &amp; companies</p><h3 class="mkn-title" id="mknTitle">Stock market and company news</h3></div>' +
      '<div class="mkn-ctl"><button class="mkn-btn" type="button" data-dir="-1" aria-label="Previous market stories">' + ICON_PREV + '</button>' +
      '<button class="mkn-btn" type="button" data-dir="1" aria-label="Next market stories">' + ICON_NEXT + '</button></div></div>' +
      '<div class="mkn-vp" tabindex="0" role="group" aria-label="Market and company stories, scroll for more"><ul class="mkn-track"></ul></div>' +
      '<div class="mkn-dots"></div>';
    var vp = host.querySelector('.mkn-vp');
    var dots = host.querySelector('.mkn-dots');
    var prev = host.querySelector('[data-dir="-1"]');
    var next = host.querySelector('[data-dir="1"]');
    var calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');

    function pages() { return Math.max(1, Math.round(vp.scrollWidth / vp.clientWidth)); }
    function current() { return Math.min(pages() - 1, Math.max(0, Math.round(vp.scrollLeft / vp.clientWidth))); }
    function sync() {
      var n = pages(), i = current();
      prev.disabled = i <= 0;
      next.disabled = i >= n - 1;
      if (dots.children.length !== n) {
        dots.innerHTML = '';
        for (var k = 0; k < n; k++) {
          var b = doc.createElement('button');
          b.type = 'button';
          b.setAttribute('aria-label', 'Go to market stories page ' + (k + 1));
          b.dataset.page = k;
          dots.appendChild(b);
        }
        dots.hidden = n < 2;
      }
      for (var j = 0; j < dots.children.length; j++) dots.children[j].setAttribute('aria-current', String(j === i));
    }
    function go(dir) { vp.scrollBy({ left: vp.clientWidth * (dir < 0 ? -1 : 1), behavior: calm && calm.matches ? 'auto' : 'smooth' }); }

    host.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-dir]');
      if (btn) { go(+btn.dataset.dir); return; }
      var dot = e.target.closest && e.target.closest('[data-page]');
      if (dot) { vp.scrollTo({ left: vp.clientWidth * +dot.dataset.page, behavior: calm && calm.matches ? 'auto' : 'smooth' }); }
    });
    vp.addEventListener('scroll', function () { root.requestAnimationFrame(sync); }, { passive: true });
    var rt = 0;
    root.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(sync, 150); });
    host.__sync = sync;
    return host;
  }

  function ensure() {
    var box = doc.getElementById('mkLive');
    if (!box || !box.parentNode) return;
    if (!host) build();
    host.__sync = host.__sync || function () {};
    if (host.previousElementSibling !== box) box.parentNode.insertBefore(host, box.nextSibling);
    if (!loaded) {
      loaded = true;
      load().then(function (posts) {
        if (!posts.length || !host) return;
        host.querySelector('.mkn-track').innerHTML = posts.map(function (p, i) { return card(p, i, posts.length); }).join('');
        host.hidden = false;
        host.__sync();
      });
    }
  }

  function schedule() {
    if (queued) return;
    queued = true;
    root.requestAnimationFrame(function () { queued = false; ensure(); });
  }

  function boot() {
    schedule();
    if (root.__mknObs) return;
    var scope = doc.getElementById('abViews') || doc.body;
    root.__mknObs = new MutationObserver(schedule);
    root.__mknObs.observe(scope, { childList: true, subtree: true });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
