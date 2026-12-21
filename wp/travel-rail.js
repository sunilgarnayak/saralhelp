/* SaralHelp Travel rail tools console (travel-rail.v23.js) â€” page /travel/ Train section.
   v16: owner's "Live Train Status" Fluent 2 + liquid-glass design. v19: seat-availability
   chips on the between cards. v20: PNR in-page (WS proxy) + coach position. v21: horizontal
   coach-position visualizer (owner's LHB visualizer adapted). v22: real train shapes â€”
   sculpted WAP-7 nose, windowed coaches on bogies, rails/sleepers, slide-in arrival with
   replay (reduced-motion safe) + capped schedule plate. v28: coach position delegates to the
   animated station visualizer (travel-coachviz.v1.* / window.railCoachViz) with the flat strip
   kept only as a load fallback; no result path opens a popup any more - everything renders
   in-page (owner directive).
   Data = same-origin proxy (mu-plugin saralhelp-rail.php, Indian Railways enquiry);
   Zero AI, zero keys. */
(function () {
  'use strict';
  var root = document.querySelector('[data-trv-console]');
  if (!root) return;
  root.classList.add('trv-js');

  var STATIONS_URL = 'https://saralhelp.com/media/site/stations.v1.json';
  var API_BASE = 'https://saralhelp.com/wp-json/saralhelp/v1/rail';
  var CODE_RE = /^[A-Z0-9]{2,6}$/;
  var CODE_IN_VALUE = /\(([A-Z0-9]{2,6})\)\s*$/;
  var LIMIT = 8;

  var tabs = Array.prototype.slice.call(root.querySelectorAll('.trv-tab'));
  var pill = root.querySelector('.trv-pill');
  var sr = root.querySelector('[data-trv-sr]');

  function reduce() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /* ---- tabs (APG: roving tabindex, arrows, sliding pill, re-click = fresh search) ---- */
  function placePill(btn) {
    if (!pill || !btn) return;
    if (window.getComputedStyle && getComputedStyle(pill).display === 'none') return;
    pill.style.width = btn.offsetWidth + 'px';
    pill.style.transform = 'translateX(' + btn.offsetLeft + 'px)';
  }
  function activate(btn, moveFocus) {
    var wasActive = btn.classList.contains('is-on');
    tabs.forEach(function (t) {
      var on = t === btn;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var pan = document.getElementById(t.getAttribute('aria-controls'));
      if (pan) { pan.classList.toggle('is-on', on); pan.hidden = !on; }
    });
    placePill(btn);
    if (wasActive) freshSearch(btn);
    if (moveFocus && btn.focus) btn.focus();
  }
  function freshSearch(btn) {
    var pan = document.getElementById(btn.getAttribute('aria-controls'));
    if (!pan) return;
    Array.prototype.forEach.call(pan.querySelectorAll('[data-tool] input'), function (i) {
      if (i.type !== 'date') i.value = '';
      i.removeAttribute('aria-invalid');
      if (i.dataset) i.dataset.code = '';
    });
    var hint = pan.querySelector('[data-trv-hint]');
    if (hint && !hint.classList.contains('trv-static')) hint.hidden = true;
    var res = pan.querySelector('[data-trv-results]');
    if (res) { res.hidden = true; res.innerHTML = ''; }
    var skel = pan.querySelector('[data-trv-skel]');
    if (skel) skel.hidden = true;
    var first = pan.querySelector('[data-tool] input');
    if (first && first.focus) first.focus();
    announce('Fresh search â€” the form is cleared.');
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
  activate(current, false);
  addEventListener('resize', function () { placePill(root.querySelector('.trv-tab.is-on')); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placePill(root.querySelector('.trv-tab.is-on')); });

  /* ---- station dataset (lazy, once) ---- */
  var stations = null, stationsFail = false, stationsPromise = null;
  function loadStations() {
    if (stations || stationsFail) return stationsPromise;
    stationsPromise = fetch(STATIONS_URL, { credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) { stations = j; return stations; }).catch(function () { stationsFail = true; return null; });
    return stationsPromise;
  }

  /* ---- autocomplete combobox ---- */
  function Autocomplete(input, listEl) {
    this.input = input; this.list = listEl; this.active = -1; this.items = [];
    var self = this;
    var timer = 0;
    input.addEventListener('input', function () {
      input.removeAttribute('aria-invalid');
      self.clearErr();
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { self.query(input.value.trim()); }, 60);
    });
    input.addEventListener('focus', function () { if (input.value.trim().length) self.query(input.value.trim()); });
    input.addEventListener('keydown', function (e) { self.onKey(e); });
    input.addEventListener('blur', function () { setTimeout(function () { self.close(); }, 140); });
    listEl.addEventListener('pointerdown', function (e) {
      var opt = e.target.closest ? e.target.closest('.trv-ac-opt') : null;
      if (!opt) return;
      e.preventDefault();
      self.pick(Number(opt.getAttribute('data-idx')));
    });
    listEl.addEventListener('click', function (e) {
      var opt = e.target.closest ? e.target.closest('.trv-ac-opt') : null;
      if (!opt) return;
      self.pick(Number(opt.getAttribute('data-idx')));
    });
  }
  Autocomplete.prototype.clearErr = function () {
    var hint = this.input.form.querySelector('[data-trv-hint]');
    if (hint) hint.hidden = true;
    this.input.removeAttribute('aria-invalid');
  };
  Autocomplete.prototype.open = function () { this.list.hidden = false; this.input.setAttribute('aria-expanded', 'true'); };
  Autocomplete.prototype.close = function () {
    this.list.hidden = true;
    this.input.setAttribute('aria-expanded', 'false');
    this.input.removeAttribute('aria-activedescendant');
    this.active = -1;
  };
  Autocomplete.prototype.render = function (rows, status) {
    var self = this;
    if (status) {
      this.list.innerHTML = '<div class="trv-ac-status">' + status + '</div>';
      this.items = [];
      this.open();
      return;
    }
    var html = '';
    this.items = rows;
    rows.forEach(function (row, i) {
      html += '<div class="trv-ac-opt" role="option" id="' + self.list.id + '-o' + i + '" data-idx="' + i + '">' +
        '<span>' + esc(row[1]) + '</span><span class="code">' + esc(row[0]) + '</span></div>';
    });
    this.list.innerHTML = html;
    this.active = -1;
    this.open();
  };
  Autocomplete.prototype.query = function (q) {
    var self = this;
    if (!q) { this.close(); return; }
    if (CODE_IN_VALUE.test(q.toUpperCase())) { this.close(); return; }   // a picked selection is never re-queried
    if (stations) { this.filter(q); return; }
    this.render(null, 'Loading stations\u2026');
    loadStations().then(function () { if (stations) self.filter(q); else self.render(null, 'Station list unavailable \u2014 type the station code.'); });
  };
  Autocomplete.prototype.filter = function (q) {
    var ql = q.toLowerCase();
    var exact = [], prefix = [], nameHits = [];
    for (var i = 0; i < stations.length; i++) {
      var code = stations[i][0].toLowerCase(), name = stations[i][1].toLowerCase();
      if (code === ql) exact.push(stations[i]);
      else if (code.indexOf(ql) === 0) prefix.push(stations[i]);
      else if (name.indexOf(ql) > -1) nameHits.push(stations[i]);
    }
    var rows = exact.concat(prefix, nameHits).slice(0, LIMIT);
    if (rows.length) this.render(rows, null);
    else this.render(null, 'No station matches \u2014 check the spelling or type the code.');
  };
  Autocomplete.prototype.setActive = function (idx) {
    var opts = this.list.querySelectorAll('.trv-ac-opt');
    if (!opts.length) return;
    if (this.active > -1 && opts[this.active]) opts[this.active].classList.remove('is-active');
    this.active = (idx + opts.length) % opts.length;
    var el = opts[this.active];
    el.classList.add('is-active');
    this.input.setAttribute('aria-activedescendant', el.id);
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  };
  Autocomplete.prototype.onKey = function (e) {
    var opts = this.list.querySelectorAll('.trv-ac-opt');
    var isOpen = !this.list.hidden;
    if (e.key === 'ArrowDown') {
      if (!isOpen) { this.query(this.input.value.trim()); e.preventDefault(); return; }
      if (opts.length) { this.setActive(this.active + 1); e.preventDefault(); }
    } else if (e.key === 'ArrowUp') {
      if (isOpen && opts.length) { this.setActive(this.active <= 0 ? opts.length - 1 : this.active - 1); e.preventDefault(); }
    } else if (e.key === 'Enter') {
      if (isOpen && opts.length) { e.preventDefault(); this.pick(this.active > -1 ? this.active : 0); }
    } else if (e.key === 'Escape') {
      if (isOpen) { this.close(); e.preventDefault(); }
    }
  };
  Autocomplete.prototype.pick = function (idx) {
    var row = this.items[idx];
    if (!row) return;
    this.input.value = row[1] + ' (' + row[0] + ')';
    this.input.dataset.code = row[0];
    this.close();
    announce('Selected ' + row[1] + ' (' + row[0] + ').');
    if (this.input.focus) this.input.focus();
  };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  new Autocomplete(document.getElementById('trvFrom'), document.getElementById('trvListFrom'));
  new Autocomplete(document.getElementById('trvTo'), document.getElementById('trvListTo'));

  /* ---- shared helpers ---- */
  function announce(msg) { if (sr) sr.textContent = msg; }
  function fail(input, msg) {
    input.setAttribute('aria-invalid', 'true');
    var hint = input.form.querySelector('[data-trv-hint]');
    if (hint) { hint.hidden = false; hint.classList.add('is-err'); hint.textContent = msg; }
    input.focus();
    announce(msg);
  }
  function codeOf(input) {
    if (input.dataset.code) {
      var v = input.value.trim();
      if (v.indexOf('(' + input.dataset.code + ')') === v.length - input.dataset.code.length - 2) return input.dataset.code;
    }
    var m = CODE_IN_VALUE.exec(input.value.trim().toUpperCase());
    if (m) return m[1];
    var raw = input.value.trim().toUpperCase();
    if (CODE_RE.test(raw)) return raw;
    return null;
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  /* ---- places a reader can confirm the in-page answer (every URL opened 22 Dec 2026) ----
     indianrail.gov.in and NTES are the official railway sites, but neither accepts the
     PNR / train / route in the URL (indianrail adds a captcha, NTES posts a form), so they
     open on their enquiry page. erail.in and RailMitra are third-party readers of the same
     railway data and are the only ones whose URLs carry the value through. */
  var LINKS = {
    ntes: 'https://enquiry.indianrail.gov.in/mntes/',
    pnr: 'https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html?locale=en',
    irctc: 'https://www.irctc.co.in/nget/train-search',
    erailPnr: function (p) { return 'https://erail.in/pnr-status/' + encodeURIComponent(p) + '/'; },
    erailLive: function (t) { return 'https://erail.in/train-running-status/' + encodeURIComponent(t) + '/'; },
    erailBetween: function (a, b) { return 'https://erail.in/trains-between-stations/' + a.toLowerCase() + '/' + b.toLowerCase(); },
    railmitra: function (a, b) { return 'https://www.railmitra.com/trains-between-stations/' + a.toLowerCase() + '/' + b.toLowerCase() + '/'; }
  };
  function linkRow(text, items) {
    var p = el('p', 'trv-src');
    p.appendChild(document.createTextNode(text + ' '));
    items.forEach(function (it, i) {
      if (i) p.appendChild(document.createTextNode(' \u00b7 '));
      var a = el('a', 'trv-link', it.label);
      a.href = it.href;
      a.target = '_blank';
      a.rel = 'noopener';
      p.appendChild(a);
    });
    return p;
  }
  function timeFmt(t) { return String(t || '').replace('.', ':'); }
  function rlineFor(route) {
    var r = Array.prototype.slice.call(route || []);
    var a = r[0] && r[0].name, b = r.length > 1 ? r[r.length - 1].name : '';
    return a && b ? a + ' \u2192 ' + b : '';
  }
  function durFmt(d) {
    var m = /^(\d+)\.(\d+)$/.exec(String(d || ''));
    return m ? m[1] + 'h ' + m[2] + 'm' : String(d || '');
  }
  function resultsOf(tool) { return root.querySelector('#trvPan' + (tool === 'between' ? 'Bet' : tool === 'live' ? 'Live' : 'Pnr') + ' [data-trv-results]'); }
  function showHint(form, msg) {
    var hint = form.querySelector('[data-trv-hint]');
    if (hint) { hint.hidden = false; hint.classList.add('is-err'); hint.textContent = msg; }
    announce(msg);
  }
  /* owner directive (2026-12-22): nothing on this console opens an erail/RailMitra window
     any more - failures stay in-page as honest notices plus manual confirm links. */

  /* ---- journey date (between stations): defaults to today; filters by the running-days bitmask (Mon-first, verified) ---- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  var dateInput = document.getElementById('trvDate');
  if (dateInput) {
    var now = new Date();
    var iso = now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
    dateInput.value = iso;
    dateInput.min = iso;
  }
  function dateLabel(dateVal) {
    var d = dateVal ? new Date(dateVal + 'T12:00:00') : new Date();
    if (isNaN(d.getTime())) return '';
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return days[d.getDay()] + ', ' + d.getDate() + ' ' + mons[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* ---- Fluent reveal: pointer-tracking specular sheen ---- */
  if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointermove', function (e) {
      var surfaces = root.querySelectorAll('.trvg-reveal, .trvg-btn-primary');
      Array.prototype.forEach.call(surfaces, function (node) {
        var r = node.getBoundingClientRect();
        if (e.clientX < r.left - 80 || e.clientX > r.right + 80 || e.clientY < r.top - 80 || e.clientY > r.bottom + 80) return;
        node.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        node.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    }, { passive: true });
  }

  /* ---- animated count-up (telemetry bento) ---- */
  function countUp(node, target, suffix) {
    if (!node) return;
    if (reduce() || isNaN(target)) { node.textContent = (isNaN(target) ? '' : target) + (suffix || ''); return; }
    var start = null, dur = 520;
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      node.textContent = Math.round(eased * target) + (suffix || '');
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ======================================================================
     BETWEEN STATIONS â€” glass result cards with Track Live
     ====================================================================== */
  function renderBetween(res, d, fromCode, toCode, dateVal) {
    res.innerHTML = '';
    var dayIdx = dateVal ? (new Date(dateVal + 'T12:00:00').getDay() + 6) % 7 : -1;
    var list = dayIdx > -1 ? d.trains.filter(function (t) { return String(t.days).charAt(dayIdx) === '1'; }) : d.trains;
    if (!list.length) {
      var head = el('div', 'trv-res-head');
      var dated = dateVal ? ' \u00b7 ' + dateLabel(dateVal) : '';
      var title = el('span', 'trv-res-title', '0 trains \u00b7 ' + fromCode + ' \u2192 ' + toCode + dated);
      head.appendChild(title);
      res.appendChild(head);
      res.appendChild(el('div', 'trv-ac-status', 'No trains run on ' + dateLabel(dateVal) + ' for this route.'));
      var showAll = el('button', 'trv-link', 'Show all trains');
      showAll.type = 'button';
      showAll.addEventListener('click', function () {
        renderCards(res, d, fromCode, toCode, d.trains, dateVal);
      });
      res.appendChild(showAll);
      res.hidden = false;
      return;
    }
    renderCards(res, d, fromCode, toCode, list, dateVal);
    res.hidden = false;
  }
  function renderCards(res, d, fromCode, toCode, list, dateVal) {
    /* departures board: the signature results moment (owner master directive).
       Dark station-display panel, LED-amber times, per-class seats, ghost Track Live. */
    var board = el('div', 'trvg-board');
    var head = el('div', 'trvg-board-head');
    var title = el('div', 'trvg-board-title', 'Departures');
    title.appendChild(el('small', '', list.length + ' train' + (list.length === 1 ? '' : 's') + ' \u00b7 ' + fromCode + ' \u2192 ' + toCode + (dateVal ? ' \u00b7 ' + dateLabel(dateVal) : '')));
    head.appendChild(title);
    head.appendChild(el('div', 'trvg-board-note', 'Live seats from Indian Railways availability'));
    board.appendChild(head);
    var rows = el('div', 'trvg-board-rows');
    /* seat availability: the proxy's per-class matrix is anchored to d.anchor (search date);
       index the picked date into it (0..10), show only classes with numeric counts (honest gaps). */
    var avlOff = -1;
    if (dateVal && d.anchor) {
      avlOff = Math.round((new Date(dateVal + 'T12:00:00') - new Date(d.anchor + 'T12:00:00')) / 864e5);
      if (!(avlOff >= 0 && avlOff <= 10)) avlOff = -1;
    }
    list.forEach(function (t) {
      var row = el('div', 'trvg-board-row');
      row.appendChild(el('span', 'trvg-board-num', t.n));
      var main = el('div', 'trvg-board-main');
      var nameRow = el('div', 'trvg-board-name-row');
      nameRow.appendChild(el('span', 'trvg-board-name', t.name));
      if (String(t.days) === '1111111') nameRow.appendChild(el('span', 'trvg-mini-tag', 'Daily'));
      main.appendChild(nameRow);
      main.appendChild(el('span', 'trvg-board-sub', t.from + ' \u2192 ' + t.to + ' \u00b7 ' + fromCode + ' \u2192 ' + toCode));
      if (avlOff > -1 && t.avl) {
        var seats = el('span', 'trvg-board-seats');
        var chips = 0;
        Object.keys(t.avl).forEach(function (cls) {
          var v = String((t.avl[cls] || [])[avlOff] == null ? '' : t.avl[cls][avlOff]).trim();
          if (!/^\d+$/.test(v) || chips >= 4) return;
          chips++;
          var chip = el('span', 'trvg-board-seat' + (v === '0' ? ' trvg-seat-full' : ''), cls + ' ' + v);
          chip.title = cls + ' \u00b7 ' + v + ' seat' + (v === '1' ? '' : 's') + ' available on ' + (dateVal ? dateLabel(dateVal) : 'today') + ' \u00b7 Indian Railways snapshot';
          seats.appendChild(chip);
        });
        if (chips) main.appendChild(seats);
      }
      row.appendChild(main);
      var times = el('div', 'trvg-board-times');
      var dep = el('span', 'trvg-board-time'); dep.appendChild(el('small', '', 'DEP')); dep.appendChild(document.createTextNode(timeFmt(t.dep)));
      var dur = el('span', 'trvg-board-dur', durFmt(t.dur));
      var arr = el('span', 'trvg-board-time'); arr.appendChild(el('small', '', 'ARR')); arr.appendChild(document.createTextNode(timeFmt(t.arr)));
      times.appendChild(dep); times.appendChild(dur); times.appendChild(arr);
      row.appendChild(times);
      var act = el('div', 'trvg-board-act');
      var live = el('button', 'trvg-board-track', 'Track Live');
      live.type = 'button';
      live.addEventListener('click', function () { trackLive(t.n); });
      act.appendChild(live);
      row.appendChild(act);
      rows.appendChild(row);
    });
    board.appendChild(rows);
    res.appendChild(board);
    res.appendChild(linkRow('Confirm this route on', [
      { href: LINKS.erailBetween(fromCode, toCode), label: 'erail.in' },
      { href: LINKS.railmitra(fromCode, toCode), label: 'RailMitra' },
      { href: LINKS.irctc, label: 'IRCTC booking (official)' }
    ]));
  }

  /* ======================================================================
     LIVE STATUS â€” telemetry card + beacon timeline (owner's design)
     ====================================================================== */
  var liveState = { d: null, showAll: false };

  function renderLive(res, d, form) {
    res.innerHTML = '';
    liveState.d = d;
    liveState.showAll = false;

    var route = d.route || [];
    var doneIdx = [];
    route.forEach(function (s, i) { if (s.done) doneIdx.push(i); });
    var done = doneIdx.length;
    var total = route.length;
    var nextIdx = -1;
    route.forEach(function (s, i) { if (!s.done && nextIdx === -1) nextIdx = i; });
    var nextStop = nextIdx > -1 ? route[nextIdx] : null;
    var pct = total ? Math.round(100 * done / total) : 0;
    var origin = route.length ? route[0].name : '';
    var dest = route.length ? route[route.length - 1].name : '';
    var delayText = d.state ? d.state.text : '';
    var isLate = d.state ? d.state.kind !== 'ok' : false;
    var distNext = d.next && d.next.km ? parseInt(d.next.km, 10) : NaN;
    var nextEta = nextStop && nextStop.arr ? nextStop.arr : '';

    var stack = el('div', 'trvg-liveview');

    /* --- telemetry card --- */
    var tel = el('article', 'trvg-glass-card trvg-reveal trvg-telemetry');
    var hd = el('div', 'trvg-tel-header');
    var gid = el('div', 'trvg-train-id');
    gid.appendChild(el('span', 'trvg-num-pill', d.train || ''));
    gid.appendChild(el('h3', 'trvg-train-heading', d.name || ''));
    var routePill = [d.type, origin && dest ? origin + ' \u2192 ' + dest : ''].filter(Boolean).join(' \u00b7 ');
    if (routePill) gid.appendChild(el('span', 'trvg-route-pill', routePill));
    hd.appendChild(gid);
    if (d.updated) hd.appendChild(el('span', 'trv-res-note', d.updated));
    tel.appendChild(hd);

    var banner = el('div', 'trvg-status-banner');
    if (delayText) {
      var pill1 = el('span', 'trvg-status-pill ' + (isLate ? 'trvg-status-pill--alert' : 'trvg-status-pill--success'));
      pill1.appendChild(el('span', 'trvg-status-dot'));
      pill1.appendChild(document.createTextNode(delayText));
      banner.appendChild(pill1);
    }
    if (d.next && d.next.name) {
      banner.appendChild(el('span', 'trvg-status-pill trvg-status-pill--info', 'Next: ' + d.next.name + (d.next.km ? ' \u00b7 ' + d.next.km : '')));
    }
    var nar = el('span', 'trvg-narrative');
    if (d.departed && d.departed.station) {
      nar.appendChild(document.createTextNode('Departed '));
      nar.appendChild(el('strong', '', d.departed.station));
      nar.appendChild(document.createTextNode(' \u00b7 ' + d.departed.time));
      if (d.passing) {
        nar.appendChild(document.createTextNode(' \u00b7 Passing '));
        nar.appendChild(el('strong', '', d.passing));
      }
    } else if (d.position) {
      nar.textContent = d.position;
    }
    if (nar.textContent) banner.appendChild(nar);
    tel.appendChild(banner);

    if (total) {
      var tbox = el('div', 'trvg-track-box');
      var ends = el('div', 'trvg-track-ends');
      ends.appendChild(el('span', '', origin));
      ends.appendChild(el('span', '', dest));
      tbox.appendChild(ends);
      var stage = el('div', 'trvg-rail-stage');
      var railBg = el('div', 'trvg-rail-bg');
      var fill = el('div', 'trvg-rail-fill');
      railBg.appendChild(fill);
      stage.appendChild(railBg);
      var marker = el('div', 'trvg-rail-marker');
      marker.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="13.5" rx="3"></rect><path d="M5 10.5h14M9 13.5h.01M15 13.5h.01"></path></svg>';
      stage.appendChild(marker);
      tbox.appendChild(stage);
      tel.appendChild(tbox);
      setTimeout(function () {
        fill.style.width = pct + '%';
        marker.style.left = pct + '%';
      }, reduce() ? 0 : 60);
    }

    var bento = el('div', 'trvg-bento');
    var t1 = el('div', 'trvg-bento-tile trvg-reveal');
    t1.appendChild(el('span', 'trvg-micro', 'Stops completed'));
    var v1 = el('span', 'trvg-bento-val trvg-tabular');
    var cStops = el('span', '', '0');
    v1.appendChild(cStops);
    v1.appendChild(document.createTextNode(' / ' + total));
    t1.appendChild(v1);
    t1.appendChild(el('span', 'trvg-bento-sub trvg-tabular', pct + '% of journey'));
    bento.appendChild(t1);

    var t2 = el('div', 'trvg-bento-tile trvg-reveal');
    t2.appendChild(el('span', 'trvg-micro', 'Current status'));
    t2.appendChild(el('span', 'trvg-bento-val trvg-tabular ' + (isLate ? 'trvg-bento-val--alert' : 'trvg-bento-val--success'), delayText || '\u2014'));
    t2.appendChild(el('span', 'trvg-bento-sub', isLate ? 'Behind schedule' : 'Running on time'));
    bento.appendChild(t2);

    var t3 = el('div', 'trvg-bento-tile trvg-reveal');
    t3.appendChild(el('span', 'trvg-micro', 'Next stop ETA'));
    t3.appendChild(el('span', 'trvg-bento-val trvg-tabular', nextEta || '\u2014'));
    t3.appendChild(el('span', 'trvg-bento-sub', nextStop ? nextStop.name : '\u2014'));
    bento.appendChild(t3);

    var t4 = el('div', 'trvg-bento-tile trvg-reveal');
    t4.appendChild(el('span', 'trvg-micro', 'Distance to next'));
    var v4 = el('span', 'trvg-bento-val trvg-tabular');
    var cKm = el('span', '', '\u2014');
    v4.appendChild(cKm);
    t4.appendChild(v4);
    t4.appendChild(el('span', 'trvg-bento-sub', nextStop ? 'To ' + nextStop.name : '\u2014'));
    bento.appendChild(t4);
    tel.appendChild(bento);
    stack.appendChild(tel);
    /* coach position: full-width animated station visualizer between the two plates (owner request) */
    var rakeStripLive = rakeStrip(d.rake, [], { number: d.train, name: d.name, route: rlineFor(d.route) });
    if (rakeStripLive) stack.appendChild(rakeStripLive);
    else stack.appendChild(el('p', 'rcv-none', 'Coach composition for this train is not in the live feed right now.'));

    /* --- timeline card --- */
    var tlCard = el('article', 'trvg-glass-card trvg-tl-card');
    var bar = el('div', 'trvg-tl-toolbar');
    var tg = el('div', 'trvg-tl-title-group');
    tg.appendChild(el('h3', 'trvg-tl-title', 'Route schedule'));
    tg.appendChild(el('span', 'trvg-tl-sub', 'Tap a station row for its expected times'));
    bar.appendChild(tg);
    var ctr = el('div', 'trvg-tl-controls');
    var filter = el('div', 'trvg-filter');
    var fSlider = el('span', 'trvg-filter-slider');
    filter.appendChild(fSlider);
    var upCount = total - done;
    var bUp = el('button', 'trvg-filter-btn is-active', 'Upcoming \u00b7 ' + upCount);
    bUp.type = 'button';
    var bAll = el('button', 'trvg-filter-btn', 'All stops \u00b7 ' + total);
    bAll.type = 'button';
    filter.appendChild(bUp);
    filter.appendChild(bAll);
    ctr.appendChild(filter);
    var locate = el('button', 'trvg-locate', '');
    locate.type = 'button';
    locate.setAttribute('aria-label', 'Locate train near you');
    locate.innerHTML = '<span class="trvg-locate-ic" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="3.1"></circle><circle cx="10" cy="10" r="6.9"></circle><path d="M10 .6v2.6M10 16.8v2.6M.6 10h2.6M16.8 10h2.6"></path></svg></span><span class="trvg-locate-lb">Locate train</span>';
    ctr.appendChild(locate);
    var geoNote = el('span', 'trvg-geo-note', '');
    geoNote.setAttribute('data-trv-geo', '');
    geoNote.hidden = true;
    ctr.appendChild(geoNote);
    bar.appendChild(ctr);
    tlCard.appendChild(bar);
    var vp = el('div', 'trvg-tl-viewport');
    tlCard.appendChild(vp);
    stack.appendChild(tlCard);
    stack.appendChild(linkRow('Live position as last reported \u00b7 confirm on', [
      { href: LINKS.ntes, label: 'NTES (official)' },
      { href: LINKS.erailLive(String(d.train || '')), label: 'erail.in' }
    ]));
    res.appendChild(stack);
    res.hidden = false;

    countUp(cStops, done, '');
    countUp(cKm, isNaN(distNext) ? '' : distNext, isNaN(distNext) ? '' : ' km');

    function drawTimeline() {
      vp.innerHTML = '';
      var head = el('div', 'trvg-tl-grid trvg-tl-sticky');
      head.appendChild(el('div', 'trvg-micro', 'Arrival'));
      head.appendChild(el('div', 'trvg-micro trvg-tl-center', 'Track'));
      head.appendChild(el('div', 'trvg-micro', 'Station & live detail'));
      head.appendChild(el('div', 'trvg-micro trvg-tl-right trvg-tl-h-halt', 'Platform'));
      head.appendChild(el('div', 'trvg-micro trvg-tl-right', 'Departure'));
      vp.appendChild(head);

      var visible = [];
      route.forEach(function (s, i) { if (liveState.showAll || !s.done) visible.push({ s: s, i: i }); });
      var beaconPlaced = false;
      visible.forEach(function (item, k) {
        var s = item.s;
        var isNext = item.i === nextIdx;
        if (!s.done && !beaconPlaced && nextStop && (done > 0 || d.position)) {
          beaconPlaced = true;
          var beacon = el('div', 'trvg-live-beacon');
          beacon.setAttribute('data-trv-beacon', '');
          beacon.appendChild(el('span', 'trvg-beacon-tag', 'In transit'));
          var btxt = d.next && d.next.name
            ? (d.next.km ? d.next.km + ' to ' : '') + d.next.name
            : (d.position || '');
          beacon.appendChild(el('span', 'trvg-beacon-text', btxt));
          if (d.passing) beacon.appendChild(el('span', 'trvg-beacon-pass', 'Passing ' + d.passing));
          vp.appendChild(beacon);
        }
        var wrap = el('div', 'trvg-tl-item');
        wrap.style.animationDelay = Math.min(k * 28, 300) + 'ms';
        var row = el('div', 'trvg-tl-grid trvg-tl-row' + (s.done ? ' is-passed' : '') + (isNext ? ' is-next' : ''));
        row.setAttribute('tabindex', '0');
        row.setAttribute('role', 'button');
        row.setAttribute('aria-expanded', 'false');
        var tcol = el('div', 'trvg-tl-timestack');
        tcol.appendChild(el('span', 'trvg-tl-time', s.arr || '\u2014'));
        if (s.delay) tcol.appendChild(el('span', 'trvg-tl-tag trvg-tl-tag--late', s.delay + ' late'));
        else if (s.done && s.arr) tcol.appendChild(el('span', 'trvg-tl-tag trvg-tl-tag--ontime', 'On time'));
        row.appendChild(tcol);
        var track = el('div', 'trvg-tl-trackcol');
        track.appendChild(el('span', 'trvg-tl-rail'));
        var node = el('span', 'trvg-tl-node');
        if (s.done) node.innerHTML = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5 5 9l4.5-5.5"></path></svg>';
        track.appendChild(node);
        row.appendChild(track);
        var stn = el('div', 'trvg-tl-station');
        var sline = el('div', 'trvg-tl-station-line');
        sline.appendChild(el('span', 'trvg-tl-stname', s.name));
        if (isNext) sline.appendChild(el('span', 'trvg-tl-nextbadge', 'Next stop'));
        stn.appendChild(sline);
        row.appendChild(stn);
        row.appendChild(el('div', 'trvg-tl-halt trvg-tl-h-col-halt', s.pf || '\u2014'));
        var dcol = el('div', 'trvg-tl-timestack trvg-tl-right');
        dcol.appendChild(el('span', 'trvg-tl-time', s.dep || '\u2014'));
        row.appendChild(dcol);
        wrap.appendChild(row);
        var drawer = el('div', 'trvg-tl-drawer');
        var metrics = el('div', 'trvg-tl-drawer-metrics');
        [['Expected arrival', s.arr || '\u2014'], ['Expected departure', s.dep || '\u2014'], ['Platform', s.pf || '\u2014'], ['Delay', s.delay ? s.delay + ' late' : (s.done ? 'None' : 'No update yet')]].forEach(function (pair) {
          var ds = el('div', 'trvg-tl-dstat');
          ds.appendChild(el('span', 'trvg-micro', pair[0]));
          ds.appendChild(el('span', 'trvg-tl-dval', pair[1]));
          metrics.appendChild(ds);
        });
        drawer.appendChild(metrics);
        wrap.appendChild(drawer);
        vp.appendChild(wrap);
        (function (r, w) {
          function toggle() {
            var open = w.classList.toggle('is-open');
            r.setAttribute('aria-expanded', open ? 'true' : 'false');
          }
          r.addEventListener('click', toggle);
          r.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
          });
        })(row, wrap);
      });
    }
    drawTimeline();

    function setFilter(all) {
      liveState.showAll = all;
      bUp.classList.toggle('is-active', !all);
      bAll.classList.toggle('is-active', all);
      fSlider.style.transform = all ? 'translateX(100%)' : 'translateX(0%)';
      drawTimeline();
    }
    bUp.addEventListener('click', function () { setFilter(false); });
    bAll.addEventListener('click', function () { setFilter(true); });
    var geoAsked = false;
    locate.addEventListener('click', function () {
      var highlight = function (node) {
        if (!node) return;
        node.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'center' });
        node.classList.add('is-highlighted');
        setTimeout(function () { node.classList.remove('is-highlighted'); }, 1400);
      };
      highlight(vp.querySelector('[data-trv-beacon]') || vp.querySelector('.trvg-tl-row'));
      var say = function (msg) {
        geoNote.textContent = msg;
        geoNote.hidden = !msg;
        announce(msg);
      };
      if (!('geolocation' in navigator)) { say('Location is not supported in this browser.'); return; }
      if (geoAsked) return;
      geoAsked = true;
      say('Asking for your location\u2026');
      navigator.geolocation.getCurrentPosition(function (pos) {
        fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&lat=' + pos.coords.latitude + '&lon=' + pos.coords.longitude, { headers: { Accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (g) {
            var a = (g && g.address) || {};
            var city = String(a.city || a.town || a.village || a.county || a.state_district || a.state || '').toUpperCase().trim();
            if (!city) { say('Could not read your location \u2014 showing the train\u2019s live position.'); return; }
            var hit = null;
            route.forEach(function (s) {
              var n = String(s.name || '').toUpperCase().replace(/\s*JN\.?$/, '');
              if (!hit && n && (n.indexOf(city) > -1 || city.indexOf(n) === 0)) hit = s;
            });
            if (!hit) { say('No stop on this route is near ' + city + '.'); return; }
            if (!liveState.showAll && hit.done) setFilter(true);
            setTimeout(function () {
              var row = null;
              Array.prototype.forEach.call(vp.querySelectorAll('.trvg-tl-row'), function (r) {
                if (!row && r.textContent.toUpperCase().indexOf(String(hit.name || '').toUpperCase()) > -1) row = r;
              });
              highlight(row);
            }, 80);
            say('You are near ' + hit.name + (hit.arr ? ' \u00b7 scheduled ' + hit.arr : ''));
          })
          .catch(function () { say('Could not read your location \u2014 showing the train\u2019s live position.'); });
      }, function () {
        say('Location access denied \u2014 showing the train\u2019s live position.');
      }, { timeout: 8000 });
    });
  }

  /* ======================================================================
     PNR STATUS â€” in-page glass card + coach position (owner's design)
     ====================================================================== */
  function rakeStrip(rake, highlight, ctx) {
    if (!rake || rake.length < 2) return null;
    /* the animated station visualizer owns coach position when it is loaded;
       the flat strip below stays only as a load fallback. */
    if (window.railCoachViz && typeof window.railCoachViz.render === 'function') {
      var rviz = el('div', 'trvg-rviz');
      try {
        if (window.railCoachViz.render(rviz, {
          number: (ctx && ctx.number) || '',
          name: (ctx && ctx.name) || '',
          route: (ctx && ctx.route) || '',
          coaches: rake,
          highlight: highlight || []
        }) && rviz.firstChild) return rviz;
      } catch (e) { /* fall through to the flat strip */ }
    }
    var you = (highlight || []).map(function (h) { return String(h).toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    var bar = el('div', 'trvg-rakebar');
    var train = el('div', 'trvg-rakebar-train');
    var info = el('p', 'trvg-rakebar-info', 'Tap a coach for its details.');
    info.hidden = true;
    var choose = function (box, coach, idx) {
      var t = rakeType(coach);
      var pos = t.engine ? 'Lead unit (engine)' : '#' + idx + ' from the engine';
      info.innerHTML = '<b>' + String(coach.n || '').toUpperCase() + '</b> \u00b7 ' + t.name
        + ' \u00b7 <span class="trvg-tabular">' + pos + '</span> \u00b7 ' + t.berths;
      info.hidden = false;
      Array.prototype.forEach.call(bar.querySelectorAll('.is-you'), function (u) { u.classList.remove('is-you'); });
      box.classList.add('is-you');
    };
    rake.forEach(function (c, idx) {
      var t = rakeType(c);
      var unit = el('div', 'trvg-rakebar-unit');
      var box = el('div', 'trvg-rakebox' + (t.engine ? ' trvg-rakebox--engine' : ''));
      box.style.setProperty('--rake-c', t.c);
      box.setAttribute('role', 'button');
      box.setAttribute('tabindex', '0');
      box.setAttribute('aria-label', String(c.n || '').toUpperCase() + ' \u00b7 ' + t.name + ' \u00b7 position ' + (idx + 1));
      if (t.engine) {
        var cab = el('span', 'trvg-rakebar-cab'); cab.setAttribute('aria-hidden', 'true'); box.appendChild(cab);
        var band = el('span', 'trvg-rakebar-band'); band.setAttribute('aria-hidden', 'true'); box.appendChild(band);
        var beam = el('span', 'trvg-rakebar-beam');
        beam.appendChild(el('i', ''));
        beam.appendChild(el('i', ''));
        beam.setAttribute('aria-hidden', 'true');
        box.appendChild(beam);
      } else if (t.tag !== '\u2014') {
        var win = el('span', 'trvg-rakebar-win'); win.setAttribute('aria-hidden', 'true'); box.appendChild(win);
        var dl = el('span', 'trvg-rakebar-door dl'); dl.setAttribute('aria-hidden', 'true'); box.appendChild(dl);
        var dr = el('span', 'trvg-rakebar-door dr'); dr.setAttribute('aria-hidden', 'true'); box.appendChild(dr);
      }
      var badge = el('span', 'trvg-rakebar-badge');
      badge.appendChild(el('b', '', c.n));
      badge.appendChild(el('i', '', '#' + (idx + 1)));
      box.appendChild(badge);
      var bogies = el('span', 'trvg-rakebar-bogies');
      bogies.appendChild(el('i', ''));
      bogies.appendChild(el('i', ''));
      bogies.setAttribute('aria-hidden', 'true');
      box.appendChild(bogies);
      var act = function () { choose(box, c, idx); };
      box.addEventListener('click', act);
      box.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
      if (you.indexOf(String(c.n || '').toUpperCase().replace(/[^A-Z0-9]/g, '')) > -1) box.classList.add('is-you');
      unit.appendChild(box);
      train.appendChild(unit);
      if (idx < rake.length - 1) train.appendChild(el('span', 'trvg-rakebar-coupler'));
    });
    bar.appendChild(train);
    var host = el('div', 'trvg-rakebar-card trvg-glass-card trvg-tl-card trvg-reveal');
    var head = el('div', 'trvg-rakebar-head');
    var hg = el('div', 'trvg-tl-title-group');
    hg.appendChild(el('h3', 'trvg-tl-title', 'Coach position'));
    hg.appendChild(el('span', 'trvg-tl-sub', 'From the engine \u00b7 tap a coach to inspect'));
    head.appendChild(hg);
    if (!reduce()) {
      var replay = el('button', 'trvg-rakebar-replay', 'Replay arrival');
      replay.type = 'button';
      replay.addEventListener('click', function () {
        bar.classList.remove('trvg-rakebar-play');
        void bar.getBoundingClientRect();
        bar.classList.add('trvg-rakebar-play');
        announce('Replaying the train arrival.');
      });
      head.appendChild(replay);
      bar.classList.add('trvg-rakebar-play');
    }
    host.appendChild(head);
    host.appendChild(bar);
    host.appendChild(info);
    return host;
  }
  var RAKE_TYPES = {
    En: { name: 'WAP-7 Electric Locomotive', tag: 'LOCO', berths: 'Crew cab', c: '#dc2626', engine: true },
    Engine: { name: 'WAP-7 Electric Locomotive', tag: 'LOCO', berths: 'Crew cab', c: '#dc2626', engine: true },
    S: { name: 'Sleeper Class (SL)', tag: 'SL', berths: '72\u201380 berths', c: '#d97706' },
    B: { name: 'AC 3-Tier (3A)', tag: '3A', berths: '72 berths', c: '#0891b2' },
    A: { name: 'AC 2-Tier (2A)', tag: '2A', berths: '52 berths', c: '#4f46e5' },
    H: { name: 'AC First Class (1A)', tag: '1A', berths: '24 berths', c: '#b45309' },
    M: { name: 'AC 3-Economy (3E)', tag: '3E', berths: '83 berths', c: '#0e7490' },
    PC: { name: 'Pantry Car', tag: 'PC', berths: 'Catering unit', c: '#ea580c' },
    GEN: { name: 'General Unreserved (GS)', tag: 'UR', berths: '~90 seats', c: '#64748b' },
    GN: { name: 'General Unreserved (GS)', tag: 'UR', berths: '~90 seats', c: '#64748b' },
    SLR: { name: 'Guard & Luggage Van', tag: 'SLR', berths: 'Guard + parcel', c: '#334155' },
    LPR: { name: 'Luggage & Parcel Van', tag: 'SLR', berths: 'Guard + parcel', c: '#475569' },
    SLRD: { name: 'Guard & Luggage Van', tag: 'SLR', berths: 'Guard + parcel', c: '#334155' },
    EOG: { name: 'Power Car (EOG)', tag: 'PWR', berths: 'Equipment bay', c: '#475569' },
    VP: { name: 'Vestibule / Empty coach', tag: '\u2014', berths: '\u2014', c: '#94a3b8' },
    Empty: { name: 'Vestibule / Empty coach', tag: '\u2014', berths: '\u2014', c: '#94a3b8' },
    '2S': { name: 'Second Sitting (2S)', tag: '2S', berths: '~108 seats', c: '#16a34a' },
    CC: { name: 'AC Chair Car (CC)', tag: 'CC', berths: '~78 seats', c: '#0e7490' },
    EC: { name: 'AC Executive Chair (EC)', tag: 'EC', berths: '~56 seats', c: '#7c3aed' }
  };
  function rakeType(coach) {
    var key = String((coach && coach.c) || '').trim();
    if (RAKE_TYPES[key]) return RAKE_TYPES[key];
    var k = key.toUpperCase();
    if (RAKE_TYPES[k]) return RAKE_TYPES[k];
    if (/^S\d+$/.test(k)) return RAKE_TYPES.S;
    if (/^B\d+$/.test(k)) return RAKE_TYPES.B;
    if (/^A\d+$/.test(k)) return RAKE_TYPES.A;
    if (/^H\d+$/.test(k)) return RAKE_TYPES.H;
    if (/^M\d+$/.test(k)) return RAKE_TYPES.M;
    return { name: 'Coach ' + key, tag: key, berths: '\u2014', c: '#64748b' };
  }

  function renderPnr(res, d) {
    res.innerHTML = '';
    var stack = el('div', 'trvg-liveview');

    var card = el('article', 'trvg-glass-card trvg-reveal trvg-telemetry trvg-pnr');
    var hd = el('div', 'trvg-tel-header');
    var gid = el('div', 'trvg-train-id');
    gid.appendChild(el('span', 'trvg-num-pill', d.train && d.train.no ? d.train.no : 'PNR'));
    gid.appendChild(el('h3', 'trvg-train-heading', (d.train && d.train.name) || 'PNR ' + d.pnr));
    var jline = [d.journey && d.journey.from ? d.journey.from.name || d.journey.from.code : '', d.journey && d.journey.to ? d.journey.to.name || d.journey.to.code : ''].filter(Boolean).join(' \u2192 ');
    if (jline) gid.appendChild(el('span', 'trvg-route-pill', jline));
    hd.appendChild(gid);
    var meta = [d.journey && d.journey.date ? datePnrFmt(d.journey.date) : '', d.class, d.quota ? d.quota + ' quota' : ''].filter(Boolean).join(' \u00b7 ');
    if (meta) hd.appendChild(el('span', 'trv-res-note', meta));
    card.appendChild(hd);

    var banner = el('div', 'trvg-status-banner');
    var chart = String(d.chart || '');
    if (chart) {
      var chartDone = /CHART.*PREPARED|CHARTING DONE/i.test(chart) && !/NOT/i.test(chart);
      var pill = el('span', 'trvg-status-pill ' + (chartDone ? 'trvg-status-pill--success' : 'trvg-status-pill--info'), 'Chart: ' + chart);
      banner.appendChild(pill);
    }
    card.appendChild(banner);

    var table = el('div', 'trvg-pnr-table');
    d.passengers.forEach(function (p) {
      var row = el('div', 'trvg-pnr-row');
      row.appendChild(el('span', 'trvg-pnr-no', 'P' + p.no));
      var bs = String(p.current || p.booking || '').toUpperCase();
      var cnf = bs.indexOf('CNF') === 0 || bs.indexOf('CAN') === 0;
      var rac = bs.indexOf('RAC') === 0;
      row.appendChild(el('span', 'trvg-pnr-status ' + (cnf ? 'trvg-pnr-ok' : rac ? 'trvg-pnr-rac' : 'trvg-pnr-wl'), p.current || p.booking || '\u2014'));
      if (p.coach) row.appendChild(el('span', 'trvg-pnr-coach trvg-tabular', p.coach + ' / ' + (p.berth || '\u2014')));
      table.appendChild(row);
    });
    card.appendChild(table);
    if (d.updated) card.appendChild(el('span', 'trv-res-note', 'Checked ' + d.updated + ' \u00b7 Indian Railways enquiry'));
    stack.appendChild(card);

    /* coach position below the result, passenger coaches highlighted */
    var you = [];
    d.passengers.forEach(function (p) { if (p.coach) you.push(p.coach); });
    var strip = rakeStrip(d.rake, you, {
      number: d.train && d.train.no ? d.train.no : '',
      name: d.train && d.train.name ? d.train.name : '',
      route: jline
    });
    if (strip) stack.appendChild(strip);
    else stack.appendChild(el('p', 'rcv-none', 'Coach composition for this train is not available right now.'));
    stack.appendChild(linkRow('Checked ' + (d.updated || 'just now') + ' \u00b7 confirm on', [
      { href: LINKS.pnr, label: 'indianrail.gov.in (official, captcha)' },
      { href: LINKS.erailPnr(d.pnr), label: 'erail.in' }
    ]));
    res.appendChild(stack);
    res.hidden = false;
  }
  function datePnrFmt(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
    if (!m) return String(s || '');
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return parseInt(m[3], 10) + ' ' + months[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }

  /* switch to the Live tab and track a train number (Track Live + quick chips) */
  function trackLive(n) {
    var liveTab = document.getElementById('trvTabLive');
    activate(liveTab, false);
    document.getElementById('trvTrain').value = n;
    var form = root.querySelector('#trvPanLive [data-tool="live"]');
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  /* ======================================================================
     FORM SUBMITS
     ====================================================================== */
  Array.prototype.forEach.call(root.querySelectorAll('[data-tool]'), function (form) {
    var tool = form.getAttribute('data-tool');
    var inputs = form.querySelectorAll('input');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.addEventListener('input', function () {
        inp.removeAttribute('aria-invalid');
        var hint = form.querySelector('[data-trv-hint]');
        if (hint) hint.hidden = true;
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (tool === 'between') {
        var from = codeOf(document.getElementById('trvFrom'));
        var to = codeOf(document.getElementById('trvTo'));
        if (!from) return fail(document.getElementById('trvFrom'), 'Pick a from station from the list, or type its code \u2014 e.g. BBS.');
        if (!to) return fail(document.getElementById('trvTo'), 'Pick a to station from the list, or type its code \u2014 e.g. NDLS.');
        if (from === to) return fail(document.getElementById('trvTo'), 'From and to stations are the same \u2014 change one of them.');
        var res = resultsOf('between');
        var dateVal = dateInput ? dateInput.value : '';
        res.hidden = false;
        res.innerHTML = '<div class="trv-ac-status">Loading trains\u2026</div>';
        announce('Loading trains between ' + from + ' and ' + to + '.');
        fetch(API_BASE + '/between?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to))
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.ok && d.trains && d.trains.length) {
              renderBetween(res, d, from, to, dateVal);
              announce(d.count + ' trains found between ' + from + ' and ' + to + '.');
            } else if (d && d.error === 'no-trains') {
              showNotice('between', 'No direct trains found for <b>' + from + ' \u2192 ' + to + '</b>' + (dateVal ? ' on ' + dateLabel(dateVal) : '') + '.');
              noticeLinks('between', [
                { href: LINKS.erailBetween(from, to), label: 'check this route on erail.in' },
                { href: LINKS.railmitra(from, to), label: 'RailMitra' }
              ]);
            } else {
              showNotice('between', humanise(d && d.error));
              noticeLinks('between', [
                { href: LINKS.railmitra(from, to), label: 'RailMitra' }
              ]);
            }
          })
          .catch(function () {
            showNotice('between', humanise('source-failed'));
            noticeLinks('between', [
              { href: LINKS.erailBetween(from, to), label: 'check this route on erail.in' }
            ]);
          });
      } else if (tool === 'live') {
        var t = document.getElementById('trvTrain').value.replace(/\D/g, '');
        if (t.length < 4 || t.length > 5) return fail(document.getElementById('trvTrain'), 'Enter the 4\u20135 digit train number, e.g. 12841.');
        while (t.length < 5) t = '0' + t;
        var resL = resultsOf('live');
        var skel = root.querySelector('[data-trv-skel]');
        var started = Date.now();
        resL.hidden = true;
        resL.innerHTML = '';
        if (skel) skel.hidden = false;
        announce('Loading live status for train ' + t + '.');
        fetch(API_BASE + '/live?train=' + encodeURIComponent(t))
          .then(function (r) { return r.json(); })
          .then(function (d) {
            var wait = Math.max(0, 320 - (Date.now() - started));
            setTimeout(function () {
              if (skel) skel.hidden = true;
              if (d && d.ok && d.route && d.route.length) {
                renderLive(resL, d, form);
                announce('Live status loaded for train ' + t + '.');
              } else {
                showNotice('live', humanise(d && d.error));
                noticeLinks('live', [
                  { href: LINKS.ntes, label: 'NTES (official)' },
                  { href: LINKS.erailLive(t), label: 'erail.in' }
                ]);
              }
            }, reduce() ? 0 : wait);
          })
          .catch(function () {
            if (skel) skel.hidden = true;
            showNotice('live', humanise('source-failed'));
            noticeLinks('live', [
              { href: LINKS.ntes, label: 'NTES (official)' },
              { href: LINKS.erailLive(t), label: 'erail.in' }
            ]);
          });
      } else if (tool === 'pnr') {
        var p = document.getElementById('trvPnr').value.replace(/\D/g, '');
        if (p.length !== 10) return fail(document.getElementById('trvPnr'), 'A PNR has exactly 10 digits \u2014 check your ticket and try again.');
        var resP = resultsOf('pnr');
        var skelP = root.querySelector('#trvPanPnr [data-trv-skel]');
        var startedP = Date.now();
        resP.hidden = true;
        resP.innerHTML = '<div class="trv-ac-status">Checking the PNR with Indian Railways\u2026</div>';
        resP.hidden = false;
        announce('Checking PNR ' + p + '.');
        fetch(API_BASE + '/pnr?pnr=' + encodeURIComponent(p))
          .then(function (r) { return r.json(); })
          .then(function (d) {
            var waitP = Math.max(0, 320 - (Date.now() - startedP));
            setTimeout(function () {
              if (skelP) skelP.hidden = true;
              if (d && d.ok && d.passengers) {
                renderPnr(resP, d);
                announce('PNR status loaded.');
              } else {
                showNotice('pnr', humanise(d && d.error));
                noticeLinks('pnr', [
                  { href: LINKS.pnr, label: 'indianrail.gov.in (official, captcha)' },
                  { href: LINKS.erailPnr(p), label: 'erail.in' }
                ]);
              }
            }, reduce() ? 0 : waitP);
          })
          .catch(function () {
            if (skelP) skelP.hidden = true;
            showNotice('pnr', humanise('source-failed'));
            noticeLinks('pnr', [
              { href: LINKS.pnr, label: 'indianrail.gov.in (official, captcha)' },
              { href: LINKS.erailPnr(p), label: 'erail.in' }
            ]);
          });
      }
    });
  });

  /* ---- human notices (no raw error dumps, no upstream names) ---- */
  var NOTICE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.2"></circle><path d="M12 8v4.6M12 15.8h.01"></path></svg>';
  function showNotice(tool, html) {
    var res = resultsOf(tool);
    if (!res) return;
    res.hidden = false;
    res.innerHTML = '<div class="trvg-notice">' + NOTICE_ICON + '<span>' + html + '</span></div>';
    announce(res.textContent);
  }
  /* a notice plus the places to confirm the answer by hand */
  function noticeLinks(tool, items) {
    var res = resultsOf(tool);
    if (res) res.appendChild(linkRow('Confirm on', items));
  }
  function humanise(msg) {
    var m = String(msg || '');
    if (/FLUSHED PNR/i.test(m)) return 'Indian Railways does not carry this PNR \u2014 it may have been flushed, or is too new to exist yet.';
    if (/busy/i.test(m)) return 'The enquiry desks are busy right now \u2014 try again in a few seconds.';
    if (/source-failed|parse-failed|negotiate-failed|ws-connect-failed|ws-upgrade-failed|peer-failed|pnr-timeout/i.test(m)) return 'The enquiry source did not answer just now \u2014 please try again in a moment.';
    return m;
  }

  /* ---- dock the Live/PNR submit button inside the centred beam (like the header search) ---- */
  Array.prototype.forEach.call(root.querySelectorAll('.trvg-form[data-tool="live"], .trvg-form[data-tool="pnr"]'), function (form) {
    var btn = form.querySelector('button.trvg-btn-primary');
    var beam = form.querySelector('.trvg-beam-in');
    if (btn && beam) beam.appendChild(btn);
  });

  /* ---- quick chips ---- */
  Array.prototype.forEach.call(root.querySelectorAll('.trvg-chip[data-train]'), function (chip) {
    chip.addEventListener('click', function () {
      Array.prototype.forEach.call(root.querySelectorAll('.trvg-chip[data-train]'), function (c) { c.classList.toggle('is-active', c === chip); });
      trackLive(chip.getAttribute('data-train'));
    });
  });
  Array.prototype.forEach.call(root.querySelectorAll('.trvg-chip[data-from]'), function (chip) {
    chip.addEventListener('click', function () {
      var f = document.getElementById('trvFrom'), t = document.getElementById('trvTo');
      if (!f || !t) return;
      var fc = chip.getAttribute('data-from'), tc = chip.getAttribute('data-to');
      f.value = fc; f.dataset.code = fc;
      t.value = tc; t.dataset.code = tc;
      var form = root.querySelector('#trvPanBet [data-tool="between"]');
      if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  });

  /* ---- swap button ---- */
  var swap = root.querySelector('.trv-swap');
  if (swap) swap.addEventListener('click', function () {
    var f = document.getElementById('trvFrom'), t = document.getElementById('trvTo');
    if (!f || !t) return;
    var v = f.value; f.value = t.value; t.value = v;
    var c = f.dataset.code; f.dataset.code = t.dataset.code; t.dataset.code = c;
    announce('Stations swapped.');
  });
})();
