/* SaralHelp BankLogo component (vanilla JS; no framework dependency).
   Source: wp/bank-logo.js. Deploy to R2 as media/site/bank-logo.vN.js (immutable; bump every change).

   Usage (JS):      BankLogo({ domain: 'hdfc.com', name: 'HDFC Bank', color: '#1E3A8A', size: 32 })
                    -> returns an HTMLElement (.bl) ready to append.
   Usage (markup):  BankLogo.html({ domain, name, color, size }) -> HTML string for templates;
                    then call BankLogo.hydrate(root) after inserting the markup.
   Equivalent of:   <BankLogo domain={bank.domain} name={bank.name} color={bank.brandColor} />

   Logo chain: https://logo.clearbit.com/{domain} -> https://www.google.com/s2/favicons?domain={domain}&sz=128
   -> crisp brand-coloured monogram squircle (always present underneath, so a blocked/offline logo never leaves a hole). */
(function () {
  'use strict';

  var CLEARBIT = 'https://logo.clearbit.com/';
  var FAVICON = 'https://www.google.com/s2/favicons?domain=';
  var TIMEOUT_MS = 3500;

  function cleanDomain(d) {
    d = String(d || '').trim().toLowerCase();
    d = d.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) ? d : '';
  }
  function safeColor(c) {
    c = String(c || '').trim();
    return /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c) ? c : '#334155';
  }
  function rgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function inkFor(hex) { // dark text on light brand colours, white on dark ones
    var c = rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    var lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return lum > 0.55 ? '#0F172A' : '#FFFFFF';
  }
  function initials(name) {
    var words = String(name || '').replace(/&/g, ' and ').replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    if (!words.length) return 'B';
    var stop = { bank: 1, of: 1, the: 1, and: 1, finance: 1, financial: 1, services: 1, india: 1, limited: 1, ltd: 1 };
    var pick = words.filter(function (w) { return w.length > 1 && !stop[w.toLowerCase()]; });
    if (!pick.length) pick = words;
    if (pick.length === 1) return pick[0].slice(0, 2).toUpperCase();
    return (pick[0][0] + pick[1][0]).toUpperCase();
  }
  function sizeValue(s) {
    var map = { xs: 20, sm: 24, md: 32, lg: 40, xl: 56 };
    if (typeof s === 'string' && map[s]) return map[s];
    var n = parseFloat(s);
    return isFinite(n) && n >= 14 && n <= 160 ? n : 32;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // opts: { domain, name, color, size, alt, round }
  function normalize(opts) {
    opts = opts || {};
    var domain = cleanDomain(opts.domain || opts.logo_domain || '');
    var color = safeColor(opts.color || opts.brand_color);
    return {
      domain: domain,
      name: String(opts.name || opts.short_name || 'Bank'),
      color: color,
      size: sizeValue(opts.size),
      alt: opts.alt ? String(opts.alt) : '',
      round: !!opts.round,
    };
  }

  function attachLogo(el, o) {
    if (!o.domain) return;
    var img = document.createElement('img');
    img.alt = o.alt;             // empty = decorative when the bank name is printed beside it
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.draggable = false;
    var stage = 0, done = false, timer = 0;
    function finishOk() {
      if (done) return; done = true; clearTimeout(timer);
      el.classList.add('has-logo');
    }
    function finishFail() {
      if (done) return; done = true; clearTimeout(timer);
      el.classList.remove('has-logo');
      if (img.parentNode) img.parentNode.removeChild(img);
    }
    function nextStage() {
      if (done) return;
      stage++;
      if (stage === 1) {
        clearTimeout(timer);
        img.src = FAVICON + encodeURIComponent(o.domain) + '&sz=128';
        timer = setTimeout(function () { if (!img.complete || !img.naturalWidth) finishFail(); }, TIMEOUT_MS);
      } else {
        finishFail();
      }
    }
    img.addEventListener('load', function () {
      if (img.naturalWidth > 1) finishOk(); else nextStage(); // Google's 1px placeholder counts as missing
    });
    img.addEventListener('error', nextStage);
    img.src = CLEARBIT + encodeURIComponent(o.domain);
    timer = setTimeout(function () { if (!img.complete || !img.naturalWidth) nextStage(); }, TIMEOUT_MS);
    el.appendChild(img);
  }

  function create(opts) {
    var o = normalize(opts);
    var el = document.createElement('span');
    el.className = 'bl' + (o.round ? ' is-round' : '');
    el.setAttribute('role', 'img');
    if (o.alt) el.setAttribute('aria-label', o.alt);
    else { el.setAttribute('aria-hidden', 'true'); }
    el.style.setProperty('--bl-size', o.size + 'px');
    el.style.setProperty('--bl-color', o.color);
    el.style.color = inkFor(o.color);
    var mono = document.createElement('span');
    mono.className = 'bl-mono';
    mono.textContent = initials(o.name);
    el.appendChild(mono);
    attachLogo(el, o);
    return el;
  }

  function html(opts) {
    var o = normalize(opts);
    return '<span class="bl' + (o.round ? ' is-round' : '') + '"' + (o.alt ? ' role="img" aria-label="' + esc(o.alt) + '"' : ' aria-hidden="true"') +
      ' data-bank-logo="1" data-domain="' + esc(o.domain) + '" data-name="' + esc(o.name) + '" data-color="' + esc(o.color) +
      '" data-size="' + o.size + '" style="--bl-size:' + o.size + 'px;--bl-color:' + o.color + ';color:' + inkFor(o.color) + '">' +
      '<span class="bl-mono">' + esc(initials(o.name)) + '</span></span>';
  }

  function hydrate(root) {
    var list = (root && root.querySelectorAll ? root : document).querySelectorAll('.bl[data-bank-logo]:not([data-bl-ready])');
    Array.prototype.forEach.call(list, function (el) {
      if (el.classList.contains('bl')) {
        el.setAttribute('data-bl-ready', '1');
        if (el.querySelector('img')) return;
        var o = {
          domain: el.getAttribute('data-domain'), name: el.getAttribute('data-name'), color: el.getAttribute('data-color'),
          size: el.getAttribute('data-size'), alt: el.getAttribute('role') === 'img' ? (el.getAttribute('aria-label') || '') : '',
        };
        attachLogo(el, normalize(o));
      }
    });
  }

  function BankLogo(opts) { return create(opts); }
  BankLogo.create = create;
  BankLogo.html = html;
  BankLogo.hydrate = hydrate;
  BankLogo.init = hydrate;
  BankLogo.monogram = function (name) { return initials(name); };
  BankLogo.inkFor = inkFor;
  if (typeof window !== 'undefined') window.BankLogo = BankLogo;
  if (typeof module !== 'undefined' && module.exports) module.exports = BankLogo;

  // Hydrate any server-rendered logos on DOM ready.
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { hydrate(document); });
    else hydrate(document);
  }
})();
