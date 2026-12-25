/* SaralHelp Markets — Top Gainers / Top Losers as two carousel fan decks directly BELOW the Live Indices chart (page 17).
   Source: wp/mk-movers.js. R2: media/site/mk-movers.vN.js (immutable; bump every change).
   v3 (2026-12-25): owner: "TOP GAINERS AND TOP LOOSERS TO SHOW AS CAROUSEL FAN CARDS WITH REAL LOGOS".
   - Placement: host #mkMoversHost is inserted right after #mkStage inside #mkBody; the original plain
     .mk-lists inside #mkPanels is hidden (.mkm-hide).
   - Deck: each side is a 3D fan (perspective stage, cards fanned left/right, the active card upright in
     the centre) same mechanics as the Live Indices snapshot fan: auto-advance (4.2s), click a side card
     or dot to bring it forward, prev/next buttons, Left/Right arrows while focused, pauses on hover/focus,
     respects prefers-reduced-motion.
   - Data: reads the existing rows rendered by dash-markets.js (name, price, %) — nothing is invented.
     Ranked by % move (losses sorted most-negative first). Peer-index rows remain buttons with data-pick
     so dash-markets' own click delegation loads that index into the chart; constituent rows are not
     clickable (single click brings the card forward only).
   - Logos: real company marks only. Candidate chain per symbol: self-hosted copy
     https://saralhelp.com/media/site/stock-logos/<SYM>.png|webp|jpg|ico (scripts/fetch_stock_logos.mjs),
     then live Google faviconV2 (sz=128) for the known homepage domain, then a ticker monogram. The <img>
     carries referrerpolicy=no-referrer and alt="" (decorative; the ticker + name are the text label). */
(function (root) {
  'use strict';
  var doc = root.document;
  var lastSig = '';
  var HOST_ID = 'mkMoversHost';
  var LOGO_BASE = 'https://saralhelp.com/media/site/stock-logos/';
  // Self-hosted marks on R2 (scripts/fetch_stock_logos.mjs). Anything else resolves through the live
  // Google faviconV2 fallback below, and finally a ticker monogram.
  var LOGO_LOCAL = { ADANIENT: 1, ADANIPORTS: 1, BAJFINANCE: 1, BAJAJFINSV: 1, BEL: 1, BHARTIARTL: 1, BSE: 1, COALINDIA: 1, DRREDDY: 1, HCLTECH: 1, HDFCLIFE: 1, JSWSTEEL: 1, 'M&M': 1, MAXHEALTH: 1, POWERGRID: 1, SBILIFE: 1, SHRIRAMFIN: 1, SUNPHARMA: 1, TATACONSUM: 1, TATASTEEL: 1, TECHM: 1, TITAN: 1, ULTRACEMCO: 1, DIXON: 1, POLYCAB: 1, VOLTAS: 1, CROMPTON: 1, DMART: 1, HAVELLS: 1, BLUESTARCO: 1, PAGEIND: 1 };
  var LOGO_EXT = ['png'];
  // Homepage domains for the NIFTY 50 / Bank / IT / Smallcap members shown in the fan decks (live remote fallback).
  var DOMAINS = {
    ADANIENT: 'adanienterprises.com', ADANIPORTS: 'adaniports.com', APOLLOHOSP: 'apollohospitals.com', ASIANPAINT: 'asianpaints.com',
    AXISBANK: 'axisbank.com', 'BAJAJ-AUTO': 'bajajauto.com', BAJFINANCE: 'bajajfinserv.in', BAJAJFINSV: 'bajajfinserv.in', BEL: 'bel-india.in',
    BHARTIARTL: 'airtel.in', BSE: 'bseindia.com', CIPLA: 'cipla.com', COALINDIA: 'coalindia.in', DRREDDY: 'drreddys.com', EICHERMOT: 'eichermotors.com',
    ETERNAL: 'eternal.com', GRASIM: 'grasimindustries.com', HCLTECH: 'hcltech.com', HDFCBANK: 'hdfcbank.com', HDFCLIFE: 'hdfclife.com',
    HINDALCO: 'hindalco.com', HINDUNILVR: 'hul.co.in', ICICIBANK: 'icicibank.com', INFY: 'infosys.com', INDIGO: 'goindigo.in', ITC: 'itcportal.com',
    JIOFIN: 'jiofinancialservices.com', JSWSTEEL: 'jsw.in', KOTAKBANK: 'kotak.com', LT: 'larsentoubro.com', 'M&M': 'mahindra.com',
    MARUTI: 'marutisuzuki.com', MAXHEALTH: 'maxhealthcare.in', NESTLEIND: 'nestle.in', NTPC: 'ntpc.co.in', ONGC: 'ongcindia.com', POWERGRID: 'powergrid.in',
    RELIANCE: 'ril.com', SBILIFE: 'sbilife.co.in', SHRIRAMFIN: 'shriramfinance.in', SBIN: 'sbi.co.in', SUNPHARMA: 'sunpharma.com', TCS: 'tcs.com',
    TATACONSUM: 'tataconsumer.com', TMPV: 'tatamotors.com', TATASTEEL: 'tatasteel.com', TECHM: 'techmahindra.com', TITAN: 'titancompany.in',
    TRENT: 'trentlimited.com', ULTRACEMCO: 'ultratechcement.com', AUBANK: 'aubank.in', BANKBARODA: 'bankofbaroda.in', CANBK: 'canarabank.com',
    FEDERALBNK: 'federalbank.co.in', IDFCFIRSTB: 'idfcfirstbank.com', PNB: 'pnbindia.in', BANDHANBNK: 'bandhanbank.com', COFORGE: 'coforge.com',
    MPHASIS: 'mphasis.com', PERSISTENT: 'persistent.com', LTIM: 'ltimindtree.com', OFSS: 'oracle.com', ZENSARTECH: 'zensar.com', SONATSOFTW: 'sonata-software.com'
  };
  var IC_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var IC_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  // Symbol + logo manifest (media/site/stock-logos/manifest.v1.json, built by scripts/fetch_stock_logos.mjs):
  // logos = { NSE_SYMBOL: extension }, names = { normalised company/index name: symbol }. Constituent
  // rows in the movers lists carry only a company name, so the manifest is what lets the cards use
  // the real NSE symbol (ADANIENT, TECHM...) and the real logo instead of name-derived pseudo tickers.
  var LOGO_MANIFEST_URL = 'https://saralhelp.com/media/site/stock-logos/manifest.v1.json';
  var logoManifest = null, manifestLoading = false;
  function normName(s) {
    return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/\b(limited|ltd|plc|inc|incorporated|corporation|corp|company|co)\b/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function loadLogoManifest() {
    if (logoManifest || manifestLoading) return;
    manifestLoading = true;
    fetch(LOGO_MANIFEST_URL, { cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) {
        manifestLoading = false;
        var j = null; try { j = JSON.parse(t.replace(/^\uFEFF/, '')); } catch (e) {}
        if (!j || !j.logos) return;
        logoManifest = j;
        lastSig = ''; // rebuild the decks so the newly resolved symbols/logos appear
        try { upgrade(); } catch (e) {}
        // chart legend marks rendered before the manifest arrived: refresh their logo chain in place
        Array.prototype.forEach.call(doc.querySelectorAll('img[data-mkm-tk]'), function (img) {
          if (img.closest && img.closest('#mkMoversHost')) return;
          var urls = logoCandidates(img.getAttribute('data-mkm-tk'));
          img.setAttribute('data-mkm-src', JSON.stringify(urls));
          img.setAttribute('data-mkm-i', '0');
          img.src = urls[0];
        });
        try { doc.dispatchEvent(new CustomEvent('sh-mkm-symbols')); } catch (e) {}
      })
      .catch(function () { manifestLoading = false; });
  }
  function resolveSymbol(r) {
    if (r && r.sym) return String(r.sym).trim();
    if (logoManifest && logoManifest.names && r && r.name) {
      var n = normName(r.name);
      var hit = logoManifest.names[n] || logoManifest.names[n.replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim()];
      if (hit) return hit;
      var raw = String(r.name).toLowerCase().trim();
      if (logoManifest.names[raw]) return logoManifest.names[raw];
    }
    return '';
  }
  function symbolFor(sym, name) {
    return resolveSymbol({ sym: sym, name: name });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function parseNum(t) {
    var n = parseFloat(String(t == null ? '' : t).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : null;
  }
  function parseRows(col) {
    var out = [];
    if (!col) return out;
    var rows = col.querySelectorAll('.mk-lrow');
    Array.prototype.forEach.call(rows, function (r) {
      var nameEl = r.querySelector('.mk-lname'), pxEl = r.querySelector('.mk-lpx'), pctEl = r.querySelector('.mk-lpct');
      if (!nameEl || !pctEl) return;
      var pct = parseNum(pctEl.textContent);
      if (pct == null) return;
      var up = pct >= 0;
      if (/[▼\-]/.test(pctEl.textContent || '')) up = false;
      out.push({
        name: (nameEl.textContent || '').trim(),
        price: pxEl ? (pxEl.textContent || '').trim() : '',
        pct: Math.abs(pct), up: up,
        sym: r.getAttribute('data-pick') || '',
        clickable: r.hasAttribute('data-pick')
      });
    });
    return out;
  }
  function tickerOf(r) {
    var s = resolveSymbol(r);
    if (s) return String(s).replace(/^\^+/, '').replace(/\.(NS|BO)$/i, '').toUpperCase();
    var t = (r.name || '').toUpperCase().replace(/&/g, ' ').replace(/[^A-Z0-9]+/g, ' ').trim().split(/\s+/);
    var skip = /^(THE|AND|OF|LTD|LIMITED|INDIA|INDUSTRIES|ENTERPRISES|CORP|CORPORATION|COMPANY|CO|BANK|INDUSTRIAL)$/;
    var w = t.filter(function (x) { return !skip.test(x); });
    if (!w.length) w = t;
    return w.slice(0, 2).map(function (x) { return x.slice(0, 5); }).join('').slice(0, 9) || '—';
  }
  function logoCandidates(ticker) {
    var t = String(ticker || '').toUpperCase().replace(/^\^+/, '').replace(/[^A-Z0-9_&-]/g, '') || 'X';
    var urls = [];
    var ext = logoManifest && logoManifest.logos ? logoManifest.logos[t] : '';
    if (ext) urls.push(LOGO_BASE + encodeURIComponent(t) + '.' + ext);
    else if (LOGO_LOCAL[t]) urls = LOGO_EXT.map(function (e) { return LOGO_BASE + encodeURIComponent(t) + '.' + e; });
    var dom = DOMAINS[t];
    if (dom) urls.push('https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://' + encodeURIComponent(dom) + '&size=128');
    var mons = t.replace(/[^A-Z0-9]/g, '').slice(0, 2) || '—';
    urls.push('data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0F172A"/><text x="32" y="40" font-family="IBM Plex Mono,monospace" font-size="24" font-weight="600" text-anchor="middle" fill="#F8FAFC">' + mons + '</text></svg>'));
    return urls;
  }
  function logoHtml(ticker) {
    var urls = logoCandidates(ticker);
    return '<img src="' + esc(urls[0]) + '" alt="" width="28" height="28" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-mkm-src="' + esc(JSON.stringify(urls)) + '" data-mkm-i="0">';
  }
  function logoImg(ticker, cls) {
    var urls = logoCandidates(ticker);
    return '<img class="' + esc(cls || '') + '" src="' + esc(urls[0]) + '" alt="" width="18" height="18" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-mkm-tk="' + esc(String(ticker || '').toUpperCase()) + '" data-mkm-src="' + esc(JSON.stringify(urls)) + '" data-mkm-i="0">';
  }

  function deckHtml(title, kind, rows, maxAbs, deckId) {
    var isLoss = kind === 'losers';
    var cards = rows.map(function (r, i) {
      var tk = tickerOf(r);
      var w = maxAbs > 0 ? Math.max(6, Math.min(100, (r.pct / maxAbs) * 100)) : 50;
      var tag = r.clickable && r.sym ? 'button type="button" class="mkm-card"' : 'div class="mkm-card"';
      var attrs = r.clickable && r.sym ? ' data-mkm-pick="' + esc(r.sym) + '" title="Load ' + esc(r.name) + ' in the chart"' : '';
      return '<' + tag + ' data-mkm-i="' + i + '"' + attrs + ' aria-label="' + esc(tk + ', ' + r.name + ', ' + r.price + ', ' + (r.up ? 'up ' : 'down ') + r.pct.toFixed(2) + ' percent') + '">' +
        '<span class="mkm-top"><span class="mkm-logo">' + logoHtml(tk) + '</span><span class="mkm-id"><span class="mkm-ticker">' + esc(tk) + '</span><span class="mkm-name">' + esc(r.name) + '</span></span><span class="mkm-rank" aria-hidden="true">' + (i + 1) + '</span></span>' +
        '<span class="mkm-mid"><b class="mkm-px">' + esc(r.price) + '</b><b class="mkm-pct">' + (r.up ? '▲' : '▼') + ' ' + (r.up ? '+' : '-') + esc(r.pct.toFixed(2)) + '%</b></span>' +
        '<span class="mkm-scale" aria-hidden="true"><i style="--mkm-w:' + w.toFixed(1) + '%"></i></span></' + (r.clickable && r.sym ? 'button' : 'div') + '>';
    }).join('');
    var dots = rows.map(function (r, i) { return '<button type="button" class="mkm-dot" data-mkm-dot="' + i + '" aria-label="Show ' + esc(r.name) + '"' + (i === 0 ? ' aria-current="true"' : '') + '></button>'; }).join('');
    return '<section class="mkm-deck mkm-' + kind + '" data-mkm-deck="' + esc(deckId) + '" aria-label="' + esc(title) + '">' +
      '<div class="mkm-deck-head"><h3 class="mkm-title">' + esc(title) + '</h3></div>' +
      '<div class="mkm-stage" data-mkm-stage><div class="mkm-track" data-mkm-track>' + cards + '</div></div>' +
      '<div class="mkm-deck-foot"><span class="mkm-dots" role="tablist" aria-label="' + esc(title) + ' cards">' + dots + '</span>' +
      '<span class="mkm-nav"><button type="button" class="mkm-arrow" data-mkm-prev aria-label="Previous company in ' + esc(title) + '">' + IC_L + '</button><button type="button" class="mkm-arrow" data-mkm-next aria-label="Next company in ' + esc(title) + '">' + IC_R + '</button></span></div>' +
      '<div class="mkm-sr sfd-sr" role="status" aria-live="polite"></div></section>';
  }

  function ensureHost() {
    var stage = doc.getElementById('mkStage');
    if (!stage || !stage.parentNode) return null;
    var host = doc.getElementById(HOST_ID);
    if (!host) {
      host = doc.createElement('div');
      host.id = HOST_ID;
      host.className = 'mkm-cards mkm-docked';
      host.setAttribute('aria-label', 'Top gainers and top losers');
      lastSig = ''; // a recreated host has no decks yet, so upgrade() must build them again
    }
    /* Owner 2026-12-25: price block + Top gainers + Top losers share one row - the dock slot
       #mkHeroDock sits in the quote row (#mkStrip). Fall back to above #mkStage when no slot
       exists. Moving the same node keeps decks, timers and fan state intact. */
    var slot = doc.getElementById('mkHeroDock');
    if (slot && slot.parentNode) {
      if (host.parentNode !== slot) slot.appendChild(host);
    } else if (host.parentNode !== stage.parentNode || host.nextSibling !== stage) {
      stage.parentNode.insertBefore(host, stage);
    }
    return host;
  }

  function placeDeck(deck, on) {
    var stage = deck.querySelector('[data-mkm-stage]'), cards = deck.querySelectorAll('.mkm-card');
    if (!stage || !cards.length) return;
    var head = deck.querySelector('.mkm-deck-head');
    if (head && head.parentNode !== stage) stage.insertBefore(head, stage.firstChild);
    var W = stage.clientWidth || 520;
    // visible neighbours each side: 0/1/2 depending on width (two only when each side gets ~80px+)
    var fit = Math.max(1, Math.floor((W - 120) / 100));
    var span = Math.min(2, Math.floor((cards.length - 1) / 2), fit - 1);
    var n = cards.length;
    Array.prototype.forEach.call(cards, function (c, i) {
      var d = i - on;
      if (d > n / 2) d -= n; else if (d < -n / 2) d += n;
      var ad = Math.abs(d);
      c.classList.toggle('is-side', d !== 0);
      if (d === 0) c.setAttribute('data-on', ''); else c.removeAttribute('data-on');
      var hidden = ad > span;
      // only the active card is exposed to assistive tech; side cards are visual previews
      c.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
      if (d === 0) {
        c.style.opacity = '1'; c.style.pointerEvents = 'auto'; c.style.zIndex = '50';
        c.style.transform = 'translate3d(0,0,0) scale(1)';
        return;
      }
      // Fan layout: level-1 cards sit tucked 24px under the centre card edge (so every side card keeps a
      // readable peek), level-2 cards are pushed out behind them by 24px. Edges are clamped to the stage so
      // the outer card touches the deck edge instead of floating in the middle (no text overlap).
      var s = Math.sign(d), level = ad - 1;
      var cardW = (c.offsetWidth || 250) * (level === 0 ? 0.84 : 0.76);
      var half = W / 2, centreHalf = ((cards[on] && cards[on].offsetWidth) || 250) / 2;
      var dx = centreHalf + cardW * 0.5 - 24 + level * (cardW * 0.5 + 24);
      dx = Math.min(dx, half - cardW / 2 - 6);
      var cx = s * dx;
      var y = 10 + 10 * level, rot = -s * (14 + 3 * level), sc = level === 0 ? 0.84 : 0.76, z = -50 * ad;
      // solid cards: side cards stay fully opaque so overlapping cards never show through each other
      var op = hidden ? 0 : 1;
      c.style.opacity = String(op);
      c.style.pointerEvents = hidden ? 'none' : 'auto';
      c.style.zIndex = String(40 - ad);
      c.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z + 'px) rotateY(' + rot + 'deg) scale(' + sc.toFixed(3) + ')';
    });
    var dots = deck.querySelectorAll('[data-mkm-dot]');
    Array.prototype.forEach.call(dots, function (d, i) { if (i === on) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    deck._on = on;
    deck._span = span;
  }
  function gotoDeck(deck, on) {
    var cards = deck.querySelectorAll('.mkm-card'); if (!cards.length) return;
    on = ((on % cards.length) + cards.length) % cards.length;
    placeDeck(deck, on);
    var sr = deck.querySelector('.mkm-sr'); if (sr) sr.textContent = 'Showing ' + cards[on].getAttribute('aria-label');
  }
  function deckTimer(deck) {
    if (deck._timer) clearInterval(deck._timer);
    deck._timer = setInterval(function () {
      if (doc.hidden || deck._hold || !deck.isConnected) return;
      gotoDeck(deck, (deck._on || 0) + 1);
    }, 4200);
  }

  function wireDeck(deck) {
    if (deck._wired) return; deck._wired = true;
    deck.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var nav = t.closest('[data-mkm-prev],[data-mkm-next]');
      if (nav) { e.preventDefault(); e.stopPropagation(); deck._hold = true; gotoDeck(deck, (deck._on || 0) + (nav.hasAttribute('data-mkm-next') ? 1 : -1)); setTimeout(function () { deck._hold = false; }, 2500); return; }
      var dot = t.closest('[data-mkm-dot]');
      if (dot) { e.preventDefault(); e.stopPropagation(); deck._hold = true; gotoDeck(deck, Number(dot.getAttribute('data-mkm-dot'))); setTimeout(function () { deck._hold = false; }, 2500); return; }
      // peer-index deck: the dash-markets click delegation treats any [data-pick] ancestor as a pick
      if (t.closest('[data-mkm-pick]')) return;
      // side card click brings that card forward instead of following through
      var card = t.closest('.mkm-card');
      if (card && card.classList.contains('is-side')) { e.preventDefault(); e.stopPropagation(); deck._hold = true; gotoDeck(deck, Number(card.getAttribute('data-mkm-i'))); setTimeout(function () { deck._hold = false; }, 2500); return; }
      // a non-interactive centre card swallows the click so it never bubbles into a parent [data-pick]
      // host (e.g. #mkFan) when this deck is moved outside the chart wrapper
      if (card && card.hasAttribute('data-on') && !t.closest('a')) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    deck.addEventListener('mouseenter', function () { deck._hover = true; });
    deck.addEventListener('mouseleave', function () { deck._hover = false; });
    deck.addEventListener('focusin', function () { deck._focus = true; });
    deck.addEventListener('focusout', function () { deck._focus = false; });
    deck.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (!e.target.closest || !e.target.closest('[data-mkm-stage]')) return;
      e.preventDefault(); gotoDeck(deck, (deck._on || 0) + (e.key === 'ArrowRight' ? 1 : -1));
    });
    deck.addEventListener('mousemove', function () { deck._hold = true; });
    deck.addEventListener('mouseleave', function () { deck._hold = false; });
  }
  // One document-level capture listener drives the logo fallback chain (self-hosted mark -> remote
  // favicon -> ticker monogram) for card tiles and for chart legend marks that reuse logoImg().
  function wireLogos() {
    if (doc._mkmLogoBound) return; doc._mkmLogoBound = true;
    doc.addEventListener('error', function (e) {
      var img = e.target; if (!img || img.tagName !== 'IMG' || !img.hasAttribute('data-mkm-src')) return;
      var list = []; try { list = JSON.parse(img.getAttribute('data-mkm-src')); } catch (x) {}
      var i = Number(img.getAttribute('data-mkm-i') || 0) + 1;
      if (i < list.length) { img.setAttribute('data-mkm-i', i); img.src = list[i]; }
      else img.style.display = 'none';
    }, true);
  }

  function upgrade() {
    var lists = doc.querySelector('.mk-lists');
    if (!lists || !lists.parentNode) return;
    var cols = lists.querySelectorAll(':scope > div');
    if (cols.length < 2) return;
    var gainRows = parseRows(cols[0]), lossRows = parseRows(cols[1]);
    if (!gainRows.length && !lossRows.length) return;
    var host = ensureHost(); if (!host) return;
    if (lists.classList) lists.classList.add('mkm-hide');
    var sig = JSON.stringify([gainRows, lossRows]);
    if (sig === lastSig) { wireDecks(); return; }
    lastSig = sig;
    gainRows.sort(function (a, b) { return b.pct - a.pct; });
    lossRows.sort(function (a, b) { return b.pct - a.pct; });
    var maxAbs = 0; gainRows.concat(lossRows).forEach(function (r) { if (r.pct > maxAbs) maxAbs = r.pct; });
    var prev = {};
    Array.prototype.forEach.call(host.querySelectorAll('[data-mkm-deck]'), function (d) { prev[d.getAttribute('data-mkm-deck')] = d._on || 0; });
    host.innerHTML = (gainRows.length ? deckHtml('Top gainers', 'gainers', gainRows, maxAbs, 'gainers') : '') + (lossRows.length ? deckHtml('Top losers', 'losers', lossRows, maxAbs, 'losers') : '');
    Array.prototype.forEach.call(host.querySelectorAll('[data-mkm-deck]'), function (deck) {
      wireDeck(deck); gotoDeck(deck, prev[deck.getAttribute('data-mkm-deck')] || 0); deckTimer(deck);
    });
    if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      Array.prototype.forEach.call(host.querySelectorAll('[data-mkm-deck]'), function (d) { if (d._timer) { clearInterval(d._timer); d._timer = null; } });
    }
  }
  function wireDecks() {
    var host = doc.getElementById(HOST_ID); if (!host) return;
    Array.prototype.forEach.call(host.querySelectorAll('[data-mkm-deck]'), function (deck) { wireDeck(deck); if (!deck._timer) deckTimer(deck); });
  }
  var relayout = 0;
  root.addEventListener('resize', function () {
    clearTimeout(relayout);
    relayout = setTimeout(function () { Array.prototype.forEach.call(doc.querySelectorAll('#mkMoversHost [data-mkm-deck]'), function (d) { placeDeck(d, d._on || 0); }); }, 120);
  });

  function watch() {
    var stage = doc.getElementById('mkStage'), panels = doc.getElementById('mkPanels');
    if (!stage || !panels) return false;
    upgrade();
    if (!panels._mkmObs) {
      var pending = 0;
      panels._mkmObs = new MutationObserver(function () {
        if (pending) return;
        pending = requestAnimationFrame(function () { pending = 0; try { upgrade(); } catch (e) {} });
      });
      panels._mkmObs.observe(panels, { childList: true, subtree: true, characterData: true });
    }
    if (!stage._mkmStageObs) {
      stage._mkmStageObs = new MutationObserver(function () { try { var h = ensureHost(); if (h) upgrade(); } catch (e) {} });
      stage._mkmStageObs.observe(stage.parentNode, { childList: true });
    }
    return true;
  }
  function start() {
    wireLogos();
    loadLogoManifest();
    if (watch()) return;
    var tries = 0;
    var timer = setInterval(function () { tries++; if (watch() || tries > 80) clearInterval(timer); }, 400);
    doc.addEventListener('sh-finance-route', function () { setTimeout(watch, 50); });
  }

  root.SHMkMovers = { upgrade: upgrade, watch: watch, ensureHost: ensureHost, _parseRows: parseRows, _tickerOf: tickerOf, _logoSrc: logoCandidates, logoImg: logoImg, symbolFor: symbolFor, loadManifest: loadLogoManifest };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
