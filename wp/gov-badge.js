/* SaralHelp GovBadge — resilient favicon badge for official ministry/state portals.
   Served from R2 at https://saralhelp.com/media/site/gov-badge.v1.js (immutable; bump on every change).
   Usage (schemes studio):
     GovBadge.html({ domain, name, accent })  -> HTML string for the .sx-badge node
     GovBadge.mount(el, opts)                 -> hydrate an .sx-badge container in place
   Favicon via Google s2 (domain-keyed, no tracking of the user); onerror falls back to a crisp
   geometric monogram squircle (initials over the accent gradient). No AI imagery, no stock photos. */
(function () {
  'use strict';

  var FALLBACK_SIZE = 128;

  function initials(name) {
    var words = String(name || '').replace(/[^\w\s]/g, ' ').trim().split(/\s+/);
    var skip = { of: 1, and: 1, the: 1, '—': 1, for: 1, de: 1, 's': 1 };
    var out = [];
    for (var i = 0; i < words.length && out.length < 2; i++) {
      if (words[i] && !skip[words[i].toLowerCase()]) out.push(words[i].charAt(0).toUpperCase());
    }
    if (!out.length) out.push('I', 'N');
    return out.join('');
  }

  function squircleStyle(accent) {
    // Two-stop gradient squircle derived from the scheme's accent colour; stays crisp at any size.
    return accent
      ? 'background:linear-gradient(135deg,' + accent + ',color-mix(in srgb,' + accent + ' 55%, #101828))'
      : 'background:linear-gradient(135deg,#4338CA,#0F766E)';
  }

  function html(opts) {
    opts = opts || {};
    var domain = opts.domain || 'gov.in';
    var name = opts.name || '';
    var accent = opts.accent || '';
    var shield = opts.shield === false ? '' : ' sx-badge--shield';
    var fallback = squircleStyle(accent);
    var img =
      '<img alt="" loading="lazy" decoding="async" width="42" height="42" ' +
      'src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(domain) + '&sz=' + FALLBACK_SIZE + '" ' +
      'onerror="this.style.display=\'none\';this.nextElementSibling&&(this.nextElementSibling.style.opacity=1);">';
    return (
      '<span class="sx-badge' + shield + '" style="' + fallback + '" data-domain="' + domain + '" title="' + name + ' — official portal">' +
      img +
      '<span class="sx-badge-fallback" style="opacity:0" aria-hidden="true">' + initials(name) + '</span>' +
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

  window.GovBadge = { html: html, mount: mount, initials: initials };
})();
