/* SaralHelp Local — Daylight Silkscreen hero (page 16 only).
   Served from R2: https://saralhelp.com/media/site/silkscreen-local.v7.js
   - adds .is-in for the entrance choreography
   - local directory lookup: PIN code or place -> district, state and post offices
     (real data: India Post offices + pincodes compiled from data.gov.in, 2026-12-22)
   - tells the map below where to fly (CustomEvent shmap:flyto) when a PIN / place / office matches
   Lazy-loads the compact directory JSON on the first query (never on page load). */
(function () {
  'use strict';
  var hero = document.querySelector('.sh-local-masthead.sh-daylight');
  if (!hero) return;
  function reveal() {
    if (!hero.classList.contains('is-in')) window.requestAnimationFrame(function () { hero.classList.add('is-in'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal, { once: true });
  else reveal();

  var INFO_URL = 'https://saralhelp.com/media/site/data/local-directory.v2.json';
  var wrap = document.getElementById('locSrWrap');
  var input = document.getElementById('locSrInput');
  var info = document.getElementById('locInfo');
  if (!wrap || !input || !info) return;
  var form = wrap.querySelector('form');
  var data = null, loading = null, failed = false, timer = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function load() {
    if (data) return Promise.resolve(data);
    if (failed) return Promise.reject(new Error('failed'));
    if (!loading) {
      loading = fetch(INFO_URL, { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (j) {
          var byPin = {};
          (j.names || []).forEach(function (n) { (byPin[n[1]] = byPin[n[1]] || []).push(n[0]); });
          j.byPin = byPin; data = j; return j;
        })
        .catch(function (e) { failed = true; throw e; });
    }
    return loading;
  }
  function show(html) { info.innerHTML = html; info.classList.add('is-on'); wrap.classList.add('has-info'); }
  function hide() { info.classList.remove('is-on'); info.innerHTML = ''; wrap.classList.remove('has-info'); }

  function syncMap(lat, lng, label, zoom, place, stateName, pin) {
    if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) return;
    try {
      window.dispatchEvent(new CustomEvent('shmap:flyto', { detail: { lat: +lat, lng: +lng, label: label || '', zoom: zoom || 14.2, place: place || '', state: stateName || '', pin: pin || '' } }));
    } catch (e) { /* map is optional */ }
  }

  function renderOffices(title, sub, offices) {
    var list = offices.length
      ? '<ul class="shd-info-list">' + offices.slice(0, 8).map(function (o) {
          return '<li><span>' + esc(o[0]) + '</span><span>' + esc(o[1] || '') + '</span></li>';
        }).join('') + '</ul>'
      : '<p class="shd-info-empty">No post office is listed for this selection.</p>';
    show('<div class="shd-info-head"><i></i> Local directory</div>' +
      '<p class="shd-info-title">' + esc(title) + '</p>' +
      '<p class="shd-info-sub">' + esc(sub) + '</p>' +
      '<div class="shd-info-grid">' +
        '<div class="shd-info-card"><div class="shd-info-label">Post offices · local offices</div>' + list + '</div>' +
      '</div>');
  }

  function render(qRaw) {
    var q = String(qRaw || '').trim();
    if (q.length < 3) { hide(); return; }
    show('<div class="shd-info-head"><i></i> Local directory</div><p class="shd-info-empty">Looking up “' + esc(q) + '”…</p>');
    load().then(function (d) {
      if (/^\d{6}$/.test(q)) {
        var pin = q;
        var meta = d.pins && d.pins[pin];
        if (!meta) {
          show('<div class="shd-info-head"><i></i> Local directory</div><p class="shd-info-title">PIN ' + esc(pin) + '</p><p class="shd-info-empty">This PIN code is not in the directory yet.</p>');
          return;
        }
        var names = (d.byPin && d.byPin[pin]) || [];
        renderOffices('PIN ' + pin + ' · ' + meta[0], meta[1] + ' · ' + names.length + (names.length === 1 ? ' post office' : ' post offices') + (names.length > 8 ? ' (showing 8)' : ''),
          names.map(function (n) { return [n, pin]; }));
        var pinC = d.pinCoords && d.pinCoords[pin];
        if (pinC) syncMap(pinC[0], pinC[1], 'PIN ' + pin + ' · ' + meta[0], 13.4, meta[0], meta[1], pin);
        return;
      }
      var ql = q.toLowerCase();
      var places = (d.places || []).filter(function (p) { return p[0].toLowerCase().indexOf(ql) === 0; }).slice(0, 4);
      var hits = [];
      var allNames = d.names || [];
      for (var i = 0; i < allNames.length && hits.length < 6; i++) {
        if (allNames[i][0].toLowerCase().indexOf(ql) > -1) hits.push(allNames[i]);
      }
      if (places.length) {
        var p0 = places[0];
        var more = places.length > 1 ? ' · also: ' + places.slice(1).map(function (p) { return p[0]; }).join(', ') : '';
        renderOffices(p0[0] + ', ' + p0[1], 'Place in ' + p0[1] + more + (hits.length ? ' · ' + hits.length + ' matching post offices' : ''),
          hits.map(function (h) { return [h[0], h[1]]; }));
        if (p0[2] != null && p0[3] != null) syncMap(p0[2], p0[3], p0[0] + ', ' + p0[1], 13.2, p0[0], p0[1]);
        return;
      }
      if (hits.length) {
        renderOffices('Post offices matching “' + q + '”', hits.length + ' match' + (hits.length === 1 ? '' : 'es') + ' in the India Post directory',
          hits.map(function (h) { return [h[0], h[1]]; }));
        var hitC = d.pinCoords && d.pinCoords[hits[0][1]];
        var hitMeta = d.pins && d.pins[hits[0][1]];
        if (hitC) syncMap(hitC[0], hitC[1], hits[0][0], 14.6, hitMeta ? hitMeta[0] : '', hitMeta ? hitMeta[1] : '');
        return;
      }
      show('<div class="shd-info-head"><i></i> Local directory</div><p class="shd-info-title">No match for “' + esc(q) + '”</p>' +
        '<p class="shd-info-empty">Try a 6-digit PIN code or a place / post office name.</p>');
    }).catch(function () {
      show('<div class="shd-info-head"><i></i> Local directory</div><p class="shd-info-title">Directory could not load</p><p class="shd-info-empty">Check the connection and type again.</p>');
    });
  }

  input.addEventListener('input', function () {
    var v = input.value;
    if (v.replace(/\D/g, '').length >= 3 || v.trim().length >= 3) {
      clearTimeout(timer);
      timer = setTimeout(function () { render(v); }, 260);
    } else {
      clearTimeout(timer);
      hide();
    }
  });
  if (form) {
    form.addEventListener('submit', function (e) {
      var v = input.value.trim();
      if (!v) return;
      e.preventDefault();
      clearTimeout(timer);
      render(v);
      if (document.activeElement === input) input.blur();
    });
  }
  // hide the panel when the field is cleared by the site's clear button
  input.addEventListener('change', function () { if (!input.value.trim()) hide(); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
})();
