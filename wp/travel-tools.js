/* SaralHelp passenger rail tools (travel-tools.v1.js) — page /travel/ #rail-tools section.
   v1 skeleton: APG tab wiring for the 7-tool picker (roving tabindex + arrows, pattern from
   travel-rail.js) + no-op tool stubs. Tool logic (refund / booking dates / berth / chart /
   139 SMS / TDR) lands in the next version; every computation stays in the browser — zero
   API, zero keys. Rule text per docs/superpowers/specs/2026-12-21-rail-tools-design.md. */
(function () {
  'use strict';

  var root = document.getElementById('rail-tools');
  if (!root) return;
  root.classList.add('trvt-js');

  var tabs = Array.prototype.slice.call(root.querySelectorAll('.trvt-tab'));

  /* ---- tool picker (APG tabs: roving tabindex, arrows, Home/End) ---- */
  function activate(btn, moveFocus) {
    tabs.forEach(function (t) {
      var on = t === btn;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var pan = document.getElementById(t.getAttribute('aria-controls'));
      if (pan) { pan.classList.toggle('is-on', on); pan.hidden = !on; }
    });
    if (moveFocus && btn.focus) btn.focus();
  }
  tabs.forEach(function (t, i) {
    t.tabIndex = t.classList.contains('is-on') ? 0 : -1;
    t.addEventListener('click', function () { activate(t, false); });
    t.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i + tabs.length - 1) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); activate(next, true); }
    });
  });
  var current = root.querySelector('.trvt-tab.is-on') || tabs[0];
  if (current) activate(current, false);

  /* ---- tool stubs — no-ops until the logic version fills them ---- */
  function noop() { return null; }

  [
    ['trvtDatesCalc', noop],
    ['trvtDatesIcs', noop],
    ['trvtBerthGo', noop],
    ['trvtChartGo', noop],
    ['trvtSmsCopy', noop]
  ].forEach(function (h) {
    var el = document.getElementById(h[0]);
    if (el) el.addEventListener('click', h[1]);
  });
  /* trvtRefund* inputs, trvtSmsSend href and trvtBerthBay drawing are wired in the logic version. */

  /* pure functions will be added in Task 2 (refund, booking, berth, chart, sms, tdr) */
  if (typeof module !== 'undefined') { module.exports = { }; }
})();
