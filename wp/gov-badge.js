/* SaralHelp GovBadge — resilient badge for official ministry/state portals.
   Served from R2 at https://saralhelp.com/media/site/gov-badge.v2.js (immutable; bump the version on every change).
   Design: crisp geometric monogram squircle FIRST (zero network, zero console errors, consistent craft);
   then a silent upgrade to the domain's REAL favicon, self-hosted on R2 at
   https://saralhelp.com/media/data/favicons/<domain>.png — only for domains verified to have one
   (FAVICON_ALLOW below, generated 2026-12-22; add a domain after its icon lands on R2).
   No third-party runtime requests, no AI imagery, no placeholder globes.
   Usage: GovBadge.html({ domain, name, accent }) -> HTML string; GovBadge.mount(el, opts) -> hydrate. */
(function () {
  'use strict';

  var ICON_BASE = 'https://saralhelp.com/media/data/favicons/';
  var FAVICON_ALLOW = [
    'ap.gov.in', 'dfpd.gov.in', 'digilocker.gov.in', 'dosje.gov.in', 'eshram.gov.in', 'haryana.gov.in',
    'indiapost.gov.in', 'jaljeevanmission.gov.in', 'jansamarth.in', 'jharkhand.gov.in', 'kerala.gov.in',
    'krushak.odisha.gov.in', 'maharashtra.gov.in', 'meghalaya.gov.in', 'mofpi.gov.in', 'msde.gov.in',
    'myscheme.gov.in', 'panchayat.gov.in', 'pmay-urban.gov.in', 'pmfby.gov.in', 'pmkusum.mnre.gov.in',
    'pmsuryaghar.gov.in', 'pmuy.gov.in', 'pmvishwakarma.gov.in', 'rajasthan.gov.in', 'scholarships.gov.in',
    'subhadra.odisha.gov.in', 'svamitva.nic.in', 'telangana.gov.in', 'tn.gov.in', 'umang.gov.in',
    'wb.gov.in', 'wcd.gov.in'
  ];
  var ALLOWED = {};
  FAVICON_ALLOW.forEach(function (d) { ALLOWED[d] = 1; });

  function initials(name) {
    var words = String(name || '').replace(/[^\w\s]/g, ' ').trim().split(/\s+/);
    var skip = { of: 1, and: 1, the: 1, '—': 1, for: 1, de: 1, s: 1 };
    var out = [];
    for (var i = 0; i < words.length && out.length < 2; i++) {
      if (words[i] && !skip[words[i].toLowerCase()]) out.push(words[i].charAt(0).toUpperCase());
    }
    if (!out.length) out.push('I', 'N');
    return out.join('');
  }

  function html(opts) {
    opts = opts || {};
    var domain = opts.domain || 'gov.in';
    var name = opts.name || '';
    var accent = opts.accent || '';
    var shield = opts.shield === false ? '' : ' sx-badge--shield';
    var bg = accent
      ? 'linear-gradient(135deg,' + accent + ',color-mix(in srgb,' + accent + ' 55%, #101828))'
      : 'linear-gradient(135deg,#4338CA,#0F766E)';
    var img = ALLOWED[domain]
      ? '<img alt="" loading="lazy" decoding="async" width="42" height="42" style="opacity:0;transition:opacity 220ms ease" ' +
        'src="' + ICON_BASE + domain.replace(/[^a-z0-9.-]/gi, '_') + '.png" ' +
        'onload="this.style.opacity=1;this.nextElementSibling&&(this.nextElementSibling.style.opacity=0)" ' +
        'onerror="this.remove()">'
      : '';
    return (
      '<span class="sx-badge' + shield + '" style="background:' + bg + '" data-domain="' + domain + '" title="' + name + ' — official portal">' +
      '<span class="sx-badge-fallback" aria-hidden="true">' + initials(name) + '</span>' +
      img +
      '</span>'
    );
  }

  function mount(el, opts) {
    if (!el) return null;
    el.innerHTML = html(opts);
    var badge = el.querySelector('.sx-badge');
    if (badge) badge.__govbadge = opts || {};
    return badge;
  }

  window.GovBadge = { html: html, mount: mount, initials: initials, FAVICON_ALLOW: FAVICON_ALLOW };
})();
