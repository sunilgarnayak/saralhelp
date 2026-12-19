/* SaralHelp Local search helper (page-level asset of /local/ ONLY).
   masthead-search.v1.js owns the combobox (catalog = the hidden .loc-topics links + news search).
   The clear button's visibility class (.has-val on .search-wrap) and its click behaviour belong to
   news-masthead.v10.js on /news/ - that script cannot wire this page because the hero/search ids
   here are loc* (deliberate, see wp/saralhelp-local-masthead.html). This helper adds just that:
   show .sr-clear while the field has a value, clear + refocus on click.
   v1: initial. Bump the version in page 16 content on every change. */
(function () {
  'use strict';
  function init() {
    var wrap = document.getElementById('locSrWrap');
    var input = document.getElementById('locSrInput');
    var clear = document.getElementById('locSrClear');
    if (!wrap || !input || !clear || input.dataset.locHelper) return;
    input.dataset.locHelper = '1';
    function sync() { wrap.classList.toggle('has-val', input.value.length > 0); }
    input.addEventListener('input', sync);
    input.addEventListener('change', sync);
    clear.addEventListener('click', function () {
      input.value = '';
      sync();
      input.dispatchEvent(new Event('input', { bubbles: true })); /* combobox re-renders + opens */
      input.focus();
    });
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
