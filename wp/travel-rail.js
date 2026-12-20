/* SaralHelp Travel rail tools console (travel-rail.v1.js) — page /travel/ Train section.
   Owner plan: the search interface is ours (liquid glass console); results open in a NEW TAB on
   verified provider deep links — between = railmitra.com/{from}/{to}, live + PNR = erail.in.
   Zero backend: no proxy, no API, no AI credits. ES5, no dependencies. */
(function () {
  'use strict';
  var root = document.querySelector('[data-trv-console]');
  if (!root) return;
  root.classList.add('trv-js');

  var tabs = Array.prototype.slice.call(root.querySelectorAll('.trv-tab'));
  var pill = root.querySelector('.trv-pill');
  var sr = root.querySelector('[data-trv-sr]');
  var CODE_RE = /^[A-Z0-9]{2,6}$/;

  function reduce() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /* ---- tabs (APG: roving tabindex, arrows, sliding pill) ---- */
  function placePill(btn) {
    if (!pill || !btn) return;
    if (window.getComputedStyle && getComputedStyle(pill).display === 'none') return;
    pill.style.width = btn.offsetWidth + 'px';
    pill.style.transform = 'translateX(' + btn.offsetLeft + 'px)';
  }
  function activate(btn, moveFocus) {
    tabs.forEach(function (t) {
      var on = t === btn;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var pan = document.getElementById(t.getAttribute('aria-controls'));
      if (pan) { pan.classList.toggle('is-on', on); pan.hidden = !on; }
    });
    placePill(btn);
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
  var current = root.querySelector('.trv-tab.is-on') || tabs[0];
  activate(current, false);            // set the initial hidden/is-on state (markup ships without hidden for no-JS)
  addEventListener('resize', function () { placePill(root.querySelector('.trv-tab.is-on')); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placePill(root.querySelector('.trv-tab.is-on')); });

  /* ---- forms: validate here, results open on the provider in a new tab ---- */
  function announce(msg) { if (sr) sr.textContent = msg; }
  function fail(input, hint, msg) {
    input.setAttribute('aria-invalid', 'true');
    hint.classList.add('is-err');
    hint.textContent = msg;
    input.focus();
    announce(msg);
  }
  function pass(input, hint, fallback) {
    input.removeAttribute('aria-invalid');
    hint.classList.remove('is-err');
    hint.textContent = fallback;
  }
  function openResults(url, label) {
    /* sized popup window (desktop). Phones ignore size features and open a tab - platform behaviour. */
    var w = Math.min(620, (screen && screen.availWidth) ? Math.max(320, screen.availWidth - 40) : 620);
    var h = Math.min(780, (screen && screen.availHeight) ? Math.max(420, screen.availHeight - 90) : 780);
    var feat = 'width=' + w + ',height=' + h + ',noopener';
    if (screen && screen.availWidth) {
      feat += ',left=' + Math.max(0, Math.round((screen.availWidth - w) / 2));
      feat += ',top=' + Math.max(0, Math.round((screen.availHeight - h) / 4));
    }
    window.open(url, 'trvResults', feat);
    announce('Opening ' + label + ' results in a popup window.');
  }

  var HINTS = {
    bet: 'Type the 2\u20136 letter station code printed on your ticket \u2014 e.g. BBS, NDLS, HWH, SBC.',
    live: 'The 5-digit train number \u2014 e.g. 12841 (Coromandel Express).',
    pnr: 'The 10-digit PNR printed at the top of your ticket.'
  };

  Array.prototype.forEach.call(root.querySelectorAll('.trv-form'), function (form) {
    var tool = form.getAttribute('data-tool');
    var inputs = form.querySelectorAll('input');
    var hint = form.querySelector('.trv-hint');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.addEventListener('input', function () { pass(inp, hint, HINTS[tool]); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var vals = [];
      Array.prototype.forEach.call(inputs, function (inp) { vals.push(inp.value.trim().toUpperCase()); });

      if (tool === 'between') {
        if (!CODE_RE.test(vals[0])) return fail(inputs[0], hint, 'Enter a valid from station code \u2014 2\u20136 letters, e.g. BBS.');
        if (!CODE_RE.test(vals[1])) return fail(inputs[1], hint, 'Enter a valid to station code \u2014 2\u20136 letters, e.g. NDLS.');
        if (vals[0] === vals[1]) return fail(inputs[1], hint, 'From and to stations are the same \u2014 change one of them.');
        openResults('https://www.railmitra.com/trains-between-stations/' + vals[0].toLowerCase() + '/' + vals[1].toLowerCase() + '/', 'RailMitra');
      } else if (tool === 'live') {
        var t = vals[0].replace(/\D/g, '');
        if (t.length < 4 || t.length > 5) return fail(inputs[0], hint, 'Enter the 4\u20135 digit train number, e.g. 12841.');
        while (t.length < 5) t = '0' + t;
        openResults('https://erail.in/train-running-status/' + t + '/', 'erail.in');
      } else if (tool === 'pnr') {
        var p = vals[0].replace(/\D/g, '');
        if (p.length !== 10) return fail(inputs[0], hint, 'A PNR has exactly 10 digits \u2014 check your ticket and try again.');
        openResults('https://erail.in/pnr-status/' + p + '/', 'erail.in');
      }
    });
  });

  /* swap button (between stations) */
  var swap = root.querySelector('.trv-swap');
  if (swap) swap.addEventListener('click', function () {
    var f = document.getElementById('trvFrom'), t = document.getElementById('trvTo');
    if (!f || !t) return;
    var v = f.value; f.value = t.value; t.value = v;
    announce('Stations swapped.');
  });
})();
