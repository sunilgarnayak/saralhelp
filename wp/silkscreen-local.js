/* SaralHelp Local — Daylight Silkscreen hero (page 16 only).
   Served from R2: https://saralhelp.com/media/site/silkscreen-local.v1.js
   Adds .is-in on first frame so the CSS curtain/rise choreography runs after the stylesheet
   is applied; honours prefers-reduced-motion automatically through the CSS media query. */
(function () {
  'use strict';
  var hero = document.querySelector('.sh-local-masthead.sh-daylight');
  if (!hero) return;
  function reveal() {
    if (hero.classList.contains('is-in')) return;
    window.requestAnimationFrame(function () { hero.classList.add('is-in'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal, { once: true });
  else reveal();
})();
