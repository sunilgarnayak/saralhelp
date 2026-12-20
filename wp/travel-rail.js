/* SaralHelp Travel rail tools console (travel-rail.v13.js) — page /travel/ Train section.
   v9: results render in their own surface sheet below the form (outside the form element);
   re-clicking the active tab resets the panel to a fresh search. Between stations + live status
   render in-page from the same-origin proxy (mu-plugin saralhelp-rail.php, cached, erail.in /
   Indian Railways data); popup deep links stay as the automatic fallback. PNR stays a popup
   deep link. Station-name autocomplete over stations.v1.json. Zero AI, zero keys. ES5. */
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

  /* ---- tabs (APG: roving tabindex, arrows, sliding pill) ---- */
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
    if (wasActive) freshSearch(btn);      // re-click the active tab = fresh search
    if (moveFocus && btn.focus) btn.focus();
  }
  function freshSearch(btn) {
    var pan = document.getElementById(btn.getAttribute('aria-controls'));
    if (!pan) return;
    Array.prototype.forEach.call(pan.querySelectorAll('.trv-form input'), function (i) {
      i.value = '';
      i.removeAttribute('aria-invalid');
      if (i.dataset) i.dataset.code = '';
    });
    var hint = pan.querySelector('[data-trv-hint]');
    if (hint) hint.hidden = true;
    var res = pan.querySelector('[data-trv-results]');
    if (res) { res.hidden = true; res.innerHTML = ''; }
    var first = pan.querySelector('.trv-form input');
    if (first && first.focus) first.focus();
    announce('Fresh search — the form is cleared.');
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
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function timeFmt(t) { return String(t || '').replace('.', ':'); }
  function durFmt(d) {
    var m = /^(\d+)\.(\d+)$/.exec(String(d || ''));
    return m ? m[1] + 'h ' + m[2] + 'm' : String(d || '');
  }

  /* ---- in-page results ---- */
  function resultsOf(tool) { return root.querySelector('#trvPan' + (tool === 'between' ? 'Bet' : 'Live') + ' [data-trv-results]'); }
  function loading(res) {
    res.hidden = false;
    res.innerHTML = '';
    res.appendChild(el('div', 'trv-ac-status', 'Loading\u2026'));
  }
  function showHint(form, msg) {
    var hint = form.querySelector('[data-trv-hint]');
    if (hint) { hint.hidden = false; hint.classList.add('is-err'); hint.textContent = msg; }
    announce(msg);
  }

  function renderBetween(res, d, fromCode, toCode, form, dateVal) {
    res.innerHTML = '';
    var dayIdx = dateVal ? (new Date(dateVal + 'T12:00:00').getDay() + 6) % 7 : -1;
    var list = dayIdx > -1 ? d.trains.filter(function (t) { return String(t.days).charAt(dayIdx) === '1'; }) : d.trains;
    var head = el('div', 'trv-res-head');
    var dated = dateVal ? ' \u00b7 ' + dateLabel(dateVal) : '';
    head.appendChild(el('span', 'trv-res-title', list.length + ' train' + (list.length === 1 ? '' : 's') + ' \u00b7 ' + fromCode + ' \u2192 ' + toCode + dated));
    head.appendChild(el('span', 'trv-res-note', 'Data: ' + d.source));
    res.appendChild(head);
    if (!list.length) {
      res.appendChild(el('div', 'trv-ac-status', 'No trains run on ' + dateLabel(dateVal) + ' for this route.'));
      var showAll = el('button', 'trv-link', 'Show all trains');
      showAll.type = 'button';
      showAll.addEventListener('click', function () {
        renderRows(res, d.trains);
        var h = res.querySelector('.trv-res-title');
        if (h) h.textContent = d.trains.length + ' train' + (d.trains.length === 1 ? '' : 's') + ' \u00b7 ' + fromCode + ' \u2192 ' + toCode;
      });
      res.appendChild(showAll);
      res.hidden = false;
      return;
    }
    renderRows(res, list);
    res.hidden = false;
  }
  function renderRows(res, list) {
    list.forEach(function (t) {
      var row = el('div', 'trv-row');
      row.appendChild(el('span', 'trv-row-no', t.n));
      var main = el('div', 'trv-row-main');
      main.appendChild(el('span', 'trv-row-name', t.name));
      if (String(t.days) === '1111111') main.appendChild(el('span', 'trv-row-days', 'Runs daily'));
      row.appendChild(main);
      row.appendChild(el('span', 'trv-row-dep', timeFmt(t.dep)));
      var mid = el('span', 'trv-row-mid');
      mid.appendChild(el('span', 'trv-row-dur', durFmt(t.dur)));
      row.appendChild(mid);
      row.appendChild(el('span', 'trv-row-arr', timeFmt(t.arr)));
      res.appendChild(row);
    });
    res.hidden = false;
  }

  function renderLive(res, d, form) {
    res.innerHTML = '';
    var head = el('div', 'trv-res-head');
    var title = el('span', 'trv-res-title', (d.train ? d.train + ' ' : '') + d.name + (d.type ? ' \u00b7 ' + d.type : ''));
    head.appendChild(title);
    if (d.updated) head.appendChild(el('span', 'trv-res-note', d.updated));
    res.appendChild(head);

    /* status hero: where the train is, what's next, journey progress */
    var hero = el('div', 'trv-live-hero');
    var st = el('div', 'trv-state');
    if (d.state && d.state.text) st.appendChild(el('span', 'trv-chip ' + (d.state.kind === 'late' ? 'late' : 'ok'), d.state.text));
    if (d.next && d.next.name) st.appendChild(el('span', 'trv-chip trv-chip-next', 'Next: ' + d.next.name + (d.next.km ? ' \u00b7 ' + d.next.km : '')));
    hero.appendChild(st);
    if (d.progress && d.progress.total) {
      var prog = el('div', 'trv-progress');
      var bar = el('div', 'trv-progress-bar');
      var fill = el('i', 'trv-progress-fill');
      bar.appendChild(fill);
      prog.appendChild(bar);
      prog.appendChild(el('span', 'trv-progress-note', d.progress.done + ' of ' + d.progress.total + ' stops completed'));
      hero.appendChild(prog);
      var pct = Math.round(100 * d.progress.done / d.progress.total);
      if (reduce()) fill.style.width = pct + '%';
      else setTimeout(function () { fill.style.width = pct + '%'; }, 60);
    }
    if (d.departed && d.departed.station) {
      hero.appendChild(el('p', 'trv-departed', 'Departed ' + d.departed.station + ' \u00b7 ' + d.departed.time));
    } else if (d.position) {
      hero.appendChild(el('p', 'trv-departed', d.position));
    }
    res.appendChild(hero);

    /* route timeline with the train marker after the last completed stop */
    if (d.route && d.route.length) {
      var tl = el('div', 'trv-tl');
      var hd = el('div', 'trv-tl-head');
      hd.appendChild(el('span', 'trv-tl-h', 'Arrival'));
      hd.appendChild(el('span', 'trv-tl-h', 'Station'));
      hd.appendChild(el('span', 'trv-tl-h', 'Departure'));
      tl.appendChild(hd);
      var lastDone = -1;
      d.route.forEach(function (s, i) { if (s.done) lastDone = i; });
      d.route.forEach(function (s, i) {
        var row = el('div', 'trv-tl-row' + (s.done ? ' is-done' : ''));
        row.appendChild(el('span', 'trv-tl-t', s.arr || '\u2014'));
        var dotcol = el('span', 'trv-tl-dotcol');
        dotcol.appendChild(el('i', 'trv-tl-dot'));
        row.appendChild(dotcol);
        var stn = el('div', 'trv-tl-st');
        stn.appendChild(el('b', 'trv-tl-name', s.name));
        var meta = [s.delay, s.pf].filter(Boolean).join(' \u00b7 ');
        if (meta) stn.appendChild(el('span', 'trv-tl-meta', meta));
        row.appendChild(stn);
        row.appendChild(el('span', 'trv-tl-d', s.dep || '\u2014'));
        tl.appendChild(row);
        if (i === lastDone && lastDone < d.route.length - 1) {
          var marker = el('div', 'trv-tl-trainrow');
          var mark = el('span', 'trv-tl-train');
          mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2C8.7 2 5 4.3 5 8v7c0 1.9 1.6 3.5 3.5 3.5h7c1.9 0 3.5-1.6 3.5-3.5V8c0-3.7-3.7-6-7-6zM8.5 10.5c0-.8.7-1.5 1.5-1.5h4c.8 0 1.5.7 1.5 1.5S14.8 12 14 12h-4c-.8 0-1.5-.7-1.5-1.5zM9.2 17a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2zm5.6 0a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2z"/></svg>';
          marker.appendChild(mark);
          tl.appendChild(marker);
        }
      });
      res.appendChild(tl);
    }
    res.hidden = false;
  }

  function popupFallback(tool) {
    if (tool === 'between') openResults('https://www.railmitra.com/', 'RailMitra');
    else openResults('https://erail.in/', 'erail.in');
  }

  /* ---- journey date (between stations): defaults to today; filters by the running-days bitmask (Mon-first, verified against erail live pages) ---- */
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

  Array.prototype.forEach.call(root.querySelectorAll('.trv-form'), function (form) {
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
        loading(res);
        announce('Loading trains between ' + from + ' and ' + to + '.');
        fetch(API_BASE + '/between?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to))
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.ok && d.trains && d.trains.length) {
              renderBetween(res, d, from, to, form, dateVal);
              announce(d.count + ' trains found between ' + from + ' and ' + to + '.');
            } else if (d && d.error === 'no-trains') {
              res.hidden = true;
              showHint(form, 'No direct trains found for ' + from + ' \u2192 ' + to + ' \u2014 check the codes, or open RailMitra for connecting routes.');
              openResults('https://www.railmitra.com/trains-between-stations/' + from.toLowerCase() + '/' + to.toLowerCase() + '/', 'RailMitra');
            } else {
              res.hidden = true;
              showHint(form, 'The data source did not answer \u2014 opened RailMitra in a popup instead.');
              popupFallback('between');
            }
          })
          .catch(function () {
            res.hidden = true;
            showHint(form, 'The data source did not answer \u2014 opened RailMitra in a popup instead.');
            popupFallback('between');
          });
      } else if (tool === 'live') {
        var t = document.getElementById('trvTrain').value.replace(/\D/g, '');
        if (t.length < 4 || t.length > 5) return fail(document.getElementById('trvTrain'), 'Enter the 4\u20135 digit train number, e.g. 12841.');
        while (t.length < 5) t = '0' + t;
        var resL = resultsOf('live');
        loading(resL);
        announce('Loading live status for train ' + t + '.');
        fetch(API_BASE + '/live?train=' + encodeURIComponent(t))
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.ok) {
              renderLive(resL, d, form);
              announce('Live status loaded for train ' + t + '.');
            } else {
              resL.hidden = true;
              showHint(form, 'Live data unavailable right now \u2014 opened erail.in in a popup instead.');
              openResults('https://erail.in/train-running-status/' + t + '/', 'erail.in');
            }
          })
          .catch(function () {
            resL.hidden = true;
            showHint(form, 'Live data unavailable right now \u2014 opened erail.in in a popup instead.');
            openResults('https://erail.in/train-running-status/' + t + '/', 'erail.in');
          });
      } else if (tool === 'pnr') {
        var p = document.getElementById('trvPnr').value.replace(/\D/g, '');
        if (p.length !== 10) return fail(document.getElementById('trvPnr'), 'A PNR has exactly 10 digits \u2014 check your ticket and try again.');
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
    var c = f.dataset.code; f.dataset.code = t.dataset.code; t.dataset.code = c;
    announce('Stations swapped.');
  });
})();
