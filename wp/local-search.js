/* SaralHelp Local search helper (page-level asset of /local/ ONLY).
   Two jobs, both because the shared scripts cannot do them here:
   1. masthead-search.v1.js owns the combobox (catalog = the hidden .loc-topics links + news
      search), but the clear button's visibility class (.has-val) and its click behaviour belong
      to news-masthead.v10.js on /news/ - which cannot wire this page (hero/search ids are loc*,
      deliberate - see wp/saralhelp-local-masthead.html). This helper toggles .has-val and
      clears + refocuses on click.
   2. WATCHDOG: the site-wide search "lift" (liquid-glass.vN.js moves the bar to a body-level
      host while in use) has a known unguarded restore path; under rapid interactions the bar
      could end up detached from the page entirely (owner report: "search bar disappeared when
      I clicked in local page search"). Every 800ms: if the bar is disconnected from the
      document, or sits in neither the masthead nor a live lift host, put it back into
      .v2-top and remove any stuck veil/lift classes.
   v2: adds the watchdog. Bump the version in page 16 content on every change. */
(function () {
  'use strict';
  function init() {
    var wrap = document.getElementById('locSrWrap');
    var input = document.getElementById('locSrInput');
    var clear = document.getElementById('locSrClear');
    if (!wrap || !input || !clear || input.dataset.locHelper) return;
    input.dataset.locHelper = '1';

    /* 1. clear button */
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

    /* 2. watchdog - heal FIRST (appendChild), cleanup after: the orphan state this fixes is
       "wrap inside a lift host that was itself removed", so any DOM cleanup can throw
       (parentNode null on a detached tree) and must never prevent the re-insert. */
    function restore() {
      var v2top = document.querySelector('.sh-local-masthead .v2-top');
      if (!v2top) return;
      try { v2top.appendChild(wrap); } catch (e) { return; }
      wrap.classList.remove('open');
      wrap.classList.remove('has-val');
      try {
        var host = wrap.closest('.sh-search-lift');
        if (host && host.parentNode) host.parentNode.removeChild(host);
        var veil = document.querySelector('.sh-search-veil');
        if (veil && veil.parentNode) veil.parentNode.removeChild(veil);
        document.documentElement.classList.remove('sh-search-lift');
        document.documentElement.style.removeProperty('--sh-sr-cx');
      } catch (e) { /* cleanup is best-effort; the bar is already back */ }
    }
    setInterval(function () {
      try {
        if (!wrap.isConnected) { restore(); return; }
        var inMast = wrap.closest('.sh-masthead:not(.sh-search-lift)');
        var lifted = wrap.closest('.sh-search-lift');
        if (!inMast && !lifted) restore();
      } catch (e) { /* never let one tick kill the watchdog */ }
    }, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
