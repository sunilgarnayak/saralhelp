/* SaralHelp — Daylight Silkscreen shared hero entrance (News, Finance, Schemes, Education, Travel).
   Served from R2: https://saralhelp.com/media/site/silkscreen-heroes.v1.js
   Adds .is-in so the CSS stagger runs; honours prefers-reduced-motion through the CSS media query. */
(function () {
  'use strict';
  var heroes = document.querySelectorAll('.sh-masthead.shd-hero');
  if (!heroes.length) return;
  function reveal() {
    for (var i = 0; i < heroes.length; i++) {
      if (!heroes[i].classList.contains('is-in')) {
        (function (h) { window.requestAnimationFrame(function () { h.classList.add('is-in'); }); })(heroes[i]);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal, { once: true });
  else reveal();
})();
