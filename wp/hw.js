/* SaralHelp horoscope widget: mounts itself into the news feed's horoscope card slot.
   The card is the twelve signs and nothing else. Hovering slides a glass lens between the tiles;
   choosing one opens a dialog with everything known about that sign: the sign's own facts, a dial
   with today's real sun position, the day's reading, and the day's do/skip guidance - all of it
   computed here or fetched from this site's own endpoint, none of it invented. With no answer the
   panel says so and shows no forecast.
   Every name is local to the IIFE. Writes: the visitor's last sign (localStorage) and the day's
   panel contents (sessionStorage). Pure ASCII on purpose: non-ASCII is written as \u escapes. */
(function () {
  'use strict';

  var API = '/wp-json/saralhelp/v1/horoscope';
  var ART = 'https://saralhelp.com/media/site/hw/zodiac/icons/';
  var PLATES = 'https://saralhelp.com/media/site/hw/zodiac/plates/';   // Urania's Mirror, 1825 (public domain)
  var DAY = new Date().toLocaleDateString('en-CA');   // local calendar date, YYYY-MM-DD

  // Conventional sun-sign facts; the reading and the guidance are the live part.
  var SIGNS = [
    { id: 'aries', n: 'Aries', from: 'Mar 21', to: 'Apr 19', el: 'Fire', mod: 'Cardinal', ru: 'Mars', pol: 'Positive', house: '1st', season: 'Spring' },
    { id: 'taurus', n: 'Taurus', from: 'Apr 20', to: 'May 20', el: 'Earth', mod: 'Fixed', ru: 'Venus', pol: 'Negative', house: '2nd', season: 'Spring' },
    { id: 'gemini', n: 'Gemini', from: 'May 21', to: 'Jun 20', el: 'Air', mod: 'Mutable', ru: 'Mercury', pol: 'Positive', house: '3rd', season: 'Spring' },
    { id: 'cancer', n: 'Cancer', from: 'Jun 21', to: 'Jul 22', el: 'Water', mod: 'Cardinal', ru: 'Moon', pol: 'Negative', house: '4th', season: 'Summer' },
    { id: 'leo', n: 'Leo', from: 'Jul 23', to: 'Aug 22', el: 'Fire', mod: 'Fixed', ru: 'Sun', pol: 'Positive', house: '5th', season: 'Summer' },
    { id: 'virgo', n: 'Virgo', from: 'Aug 23', to: 'Sep 22', el: 'Earth', mod: 'Mutable', ru: 'Mercury', pol: 'Negative', house: '6th', season: 'Summer' },
    { id: 'libra', n: 'Libra', from: 'Sep 23', to: 'Oct 22', el: 'Air', mod: 'Cardinal', ru: 'Venus', pol: 'Positive', house: '7th', season: 'Autumn' },
    { id: 'scorpio', n: 'Scorpio', from: 'Oct 23', to: 'Nov 21', el: 'Water', mod: 'Fixed', ru: 'Pluto', pol: 'Negative', house: '8th', season: 'Autumn' },
    { id: 'sagittarius', n: 'Sagittarius', from: 'Nov 22', to: 'Dec 21', el: 'Fire', mod: 'Mutable', ru: 'Jupiter', pol: 'Positive', house: '9th', season: 'Autumn' },
    { id: 'capricorn', n: 'Capricorn', from: 'Dec 22', to: 'Jan 19', el: 'Earth', mod: 'Cardinal', ru: 'Saturn', pol: 'Negative', house: '10th', season: 'Winter' },
    { id: 'aquarius', n: 'Aquarius', from: 'Jan 20', to: 'Feb 18', el: 'Air', mod: 'Fixed', ru: 'Uranus', pol: 'Positive', house: '11th', season: 'Winter' },
    { id: 'pisces', n: 'Pisces', from: 'Feb 19', to: 'Mar 20', el: 'Water', mod: 'Mutable', ru: 'Neptune', pol: 'Negative', house: '12th', season: 'Winter' }
  ];

  // The six areas the day's guidance covers, in the order the server returns them.
  var AREAS = [
    ['work', 'Work'], ['money', 'Money'], ['people', 'Relationships'],
    ['home', 'Family and home'], ['health', 'Health and routine'], ['travel', 'Travel']
  ];

  var FACT_ICONS = {"Element":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 1.8C8 1.8 3.6 6.6 3.6 10a4.4 4.4 0 008.8 0C12.4 6.6 8 1.8 8 1.8z\"/></svg>',"Modality":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M13.2 8A5.2 5.2 0 1111.6 4.3\"/><path d=\"M13.4 1.6v3h-3\"/></svg>',"Ruler":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"8\" cy=\"8\" r=\"3.2\"/><path d=\"M1.8 9.8c1.7 1.8 4.1 2.7 6.2 2.7s4.5-.9 6.2-2.7\"/></svg>',"Polarity":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 1.8v12.4M5.2 4.6L8 1.8l2.8 2.8M5.2 11.4L8 14.2l2.8-2.8\"/></svg>',"House":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M2.5 7.2L8 2.2l5.5 5M4.2 6.5v6.3h7.6V6.5\"/></svg>',"Season":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M13.2 2.8C7.4 2.8 3.6 6.2 3.6 12.2c5.8 0 9.6-3.4 9.6-9.4z\"/><path d=\"M3.8 12C6 8.8 9 6.2 12.6 3.4\"/></svg>'};
  var GUIDE_ICONS = {"work":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"2\" y=\"5.2\" width=\"12\" height=\"8.3\" rx=\"1.5\"/><path d=\"M5.8 5V3.6A1.4 1.4 0 017.2 2.2h1.6a1.4 1.4 0 011.4 1.4V5\"/></svg>',"money":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"6.2\" cy=\"8\" r=\"4.4\"/><path d=\"M10.2 4.2a4.4 4.4 0 010 7.6\"/></svg>',"people":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"5.4\" cy=\"5.4\" r=\"2.4\"/><path d=\"M1.6 13c.5-2.4 1.9-3.8 3.8-3.8s3.3 1.4 3.8 3.8\"/><circle cx=\"11.4\" cy=\"5.4\" r=\"2.4\"/><path d=\"M11 9.2c1.7.4 2.9 1.7 3.4 3.6\"/></svg>',"home":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M2.5 7.2L8 2.2l5.5 5M4.2 6.5v6.3h7.6V6.5\"/></svg>',"health":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 13.6S2.4 10 2.4 6a3 3 0 015.6-1.6A3 3 0 0113.6 6c0 4-5.6 7.6-5.6 7.6z\"/></svg>',"travel":'<svg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M14.4 1.6L8.8 7.2M14.4 1.6l-4.2 12.8-2.4-5.6L2.2 6z\"/></svg>'};
  var CLOSE = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>';

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  // alt stays empty on purpose: the button carries the sign's name, and the dialog repeats it once.
  function zimg(id) {
    var img = new Image(256, 256);
    img.className = 'hw-art';
    img.src = ART + id + '.webp';
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    return img;
  }

  // ---------- the sun's real position today, for the dial ----------
  function sunLongitude(at) {
    var d = (at.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000, r = Math.PI / 180;
    var L = 280.460 + 0.9856474 * d;
    var g = (357.528 + 0.9856003 * d) * r;
    var lambda = L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g);
    return ((lambda % 360) + 360) % 360;
  }

  // ---------- reading source: one real request per sign per day, cached for the session ----------
  var mem = {};
  function cached(id) {
    if (mem[id]) return mem[id];
    try {
      var raw = sessionStorage.getItem('hw:' + DAY + ':' + id);
      if (raw) return (mem[id] = JSON.parse(raw));
    } catch (e) { /* private mode: the memory cache still works */ }
    return null;
  }
  function getReading(id) {
    var hit = cached(id);
    if (hit) return Promise.resolve(hit);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch(API + '?sign=' + encodeURIComponent(id), ctrl ? { signal: ctrl.signal } : undefined)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        var d = j && j.data;
        if (!d || typeof d.horoscope !== 'string' || !d.horoscope.trim()) throw new Error('empty');
        var out = { text: d.horoscope.trim(), date: d.date || DAY, updated: d.updated || '' };
        mem[id] = out;
        try { sessionStorage.setItem('hw:' + DAY + ':' + id, JSON.stringify(out)); } catch (e) { /* ignore */ }
        return out;
      })
      .finally(function () { clearTimeout(timer); });
  }

  // The day's guidance is written by a model on the server, so it is asked for separately and may
  // take a while; a missing answer simply leaves the section out.
  var gmem = {};
  function getGuide(id) {
    if (id in gmem) return Promise.resolve(gmem[id]);
    var gkey = 'hwb:' + DAY + ':' + id;
    try {
      var raw = sessionStorage.getItem(gkey);
      if (raw) return Promise.resolve((gmem[id] = JSON.parse(raw)));
    } catch (e) { /* ignore */ }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
    return fetch(API + '?part=guide&sign=' + encodeURIComponent(id), ctrl ? { signal: ctrl.signal } : undefined)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        var g = j && j.data && j.data.guide ? j.data.guide : null;
        gmem[id] = g;
        try { sessionStorage.setItem(gkey, JSON.stringify(g)); } catch (e) { /* ignore */ }
        return g;
      })
      .finally(function () { clearTimeout(timer); });
  }
  function prettyDate(iso) {
    var p = String(iso).split('-').map(Number);
    if (p.length !== 3 || !p[0]) return iso;
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function prettyTime(ts) {
    var n = Number(ts);
    if (!n || isNaN(n)) return '';
    return new Date(n * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function loadStored(key) { try { return localStorage.getItem(key) || ''; } catch (e) { return ''; } }
  function store(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* ignore */ } }

  // ---------- build ----------
  var root, els = {}, cur = 0, reqToken = 0, lensOn = false;

  function build() {
    root = h('div', 'hw');

    var panel = h('div', 'hw-panel');
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-labelledby', 'hwTitle');

    var list = h('ul', 'hw-signs');
    els.lens = h('li', 'hw-lens');
    els.lens.setAttribute('aria-hidden', 'true');
    list.appendChild(els.lens);
    els.signBtns = SIGNS.map(function (s, i) {
      var li = h('li', 'hw-cell');
      var b = h('button', 'hw-sign');
      b.type = 'button';
      b.appendChild(zimg(s.id));
      b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-label', s.n + ': ' + s.el + ', ruled by ' + s.ru);
      b.addEventListener('click', function () { open(i, b); });
      b.addEventListener('focus', function () { pointAt(b); });
      b.addEventListener('blur', function () { if (!b.matches(':hover')) lensOff(); });
      li.appendChild(b);
      list.appendChild(li);
      return b;
    });
    list.addEventListener('pointerover', function (ev) {
      var b = ev.target.closest && ev.target.closest('.hw-sign');
      if (b) pointAt(b);
    });
    list.addEventListener('pointerleave', lensOff);
    panel.appendChild(list);
    var head = h('div', 'hw-head');
    head.appendChild(h('h3', 'hw-title', 'Horoscope'));
    head.appendChild(h('p', 'hw-tagline', 'Your sun sign, today\u2019s sky \u2014 in plain words.'));
    root.appendChild(head);
    root.appendChild(panel);

    var title = h('h2', 'hw-sr', 'Today\u2019s horoscope');
    title.id = 'hwTitle';
    root.appendChild(title);

    buildDialog();
    return root;
  }

  // the lens: one glass sheet that slides to whichever tile is under the pointer or focus
  function pointAt(btn) {
    var a = btn.getBoundingClientRect(), b = els.lens.parentNode.getBoundingClientRect();
    els.lens.style.transform = 'translate3d(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px,0)';
    els.lens.style.width = a.width + 'px';
    els.lens.style.height = a.height + 'px';
    // the class turns the slide transition on, so it is added only once the first rect is set:
    // otherwise the sheet would fly in from the top-left corner
    if (!lensOn) { root.classList.add('is-lens'); lensOn = true; }
    var i = els.signBtns.indexOf(btn);
    els.signBtns.forEach(function (x, j) { x.classList.toggle('is-near', j === i); });
  }
  function lensOff() {
    if (!lensOn) return;
    root.classList.remove('is-lens');
    lensOn = false;
    els.signBtns.forEach(function (x) { x.classList.remove('is-near'); });
  }

  function buildDialog() {
    var d = h('dialog', 'hw-pop');
    d.setAttribute('aria-labelledby', 'hwPopName');
    els.pop = d;

    var close = h('button', 'hw-close');
    close.type = 'button';
    close.innerHTML = CLOSE;
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', function () { d.close(); });
    d.appendChild(close);

    var head = h('div', 'hw-pop-head');
    els.popArt = h('div', 'hw-pop-art');
    els.popArt.setAttribute('aria-hidden', 'true');
    els.popName = h('h3', 'hw-pop-name');
    els.popName.id = 'hwPopName';
    els.popDates = h('p', 'hw-pop-dates');
    var nameWrap = h('div', 'hw-pop-title');
    nameWrap.appendChild(els.popName);
    nameWrap.appendChild(els.popDates);
    els.popStamp = h('p', 'hw-pop-stamp');
    nameWrap.appendChild(els.popStamp);
    head.appendChild(els.popArt);
    head.appendChild(nameWrap);
    d.appendChild(head);

    // the constellation plate: a public-domain star chart for this sign, softly alive
    els.plate = h('figure', 'hw-plate');
    var frame = h('div', 'hw-plate-frame');
    els.plateImg = new Image(960, 640);
    els.plateImg.className = 'hw-plate-img';
    els.plateImg.alt = '';
    els.plateImg.decoding = 'async';
    frame.appendChild(els.plateImg);
    els.plate.appendChild(frame);
    els.plate.appendChild(h('figcaption', 'hw-plate-cap', 'Urania\u2019s Mirror, 1825 \u00b7 public domain'));
    d.appendChild(els.plate);

    var facts = h('dl', 'hw-facts');
    ['Element', 'Modality', 'Ruler', 'Polarity', 'House', 'Season'].forEach(function (lab) {
      var cell = h('div', 'hw-fact');
      var ic = h('span', 'hw-f-ic');
      ic.innerHTML = FACT_ICONS[lab] || '';
      ic.setAttribute('aria-hidden', 'true');
      cell.appendChild(ic);
      var dt = h('dt', 'hw-fact-k', lab);
      var dd = h('dd', 'hw-fact-v');
      cell.appendChild(dt); cell.appendChild(dd);
      facts.appendChild(cell);
      els['f_' + lab] = dd;
    });
    d.appendChild(facts);

    els.dial = h('figure', 'hw-dial');
    d.appendChild(els.dial);

    els.popTxt = h('p', 'hw-pop-txt');
    els.popTxt.setAttribute('data-state', 'wait');
    d.appendChild(els.popTxt);
    els.popMore = h('button', 'hw-readmore', 'Read the full reading');
    els.popMore.type = 'button';
    els.popMore.setAttribute('aria-expanded', 'false');
    els.popMore.hidden = true;
    els.popMore.addEventListener('click', function () {
      var opened = els.popTxt.classList.toggle('is-open');
      els.popMore.setAttribute('aria-expanded', opened ? 'true' : 'false');
      els.popMore.textContent = opened ? 'Show less' : 'Read the full reading';
    });
    d.appendChild(els.popMore);

    els.meta = h('ul', 'hw-meta');
    els.meta.hidden = true;
    d.appendChild(els.meta);

    els.guide = h('section', 'hw-guide');
    els.guide.setAttribute('aria-labelledby', 'hwGuideT');
    var gt = h('h4', 'hw-guide-t', 'What to do today');
    gt.id = 'hwGuideT';
    els.guide.appendChild(gt);
    els.guideList = h('dl', 'hw-guide-list');
    els.guide.appendChild(els.guideList);
    d.appendChild(els.guide);

    els.popFoot = h('p', 'hw-pop-foot');
    d.appendChild(els.popFoot);

    els.retry = h('button', 'hw-retry', 'Try again');
    els.retry.type = 'button';
    els.retry.hidden = true;
    els.retry.addEventListener('click', function () { loadInto(cur); });
    d.appendChild(els.retry);

    // Escape and the native close both land here; restore focus to the tile that opened the panel
    d.addEventListener('close', function () {
      if (els.opener && els.opener.isConnected) els.opener.focus();
    });
    // click on the backdrop closes: the dialog is the only child, so a hit on itself is the scrim
    d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });

    document.body.appendChild(d);
  }

  // ---------- the dial: twelve 30-degree sectors, the sun's place marked ----------
  function drawDial(i) {
    var lon = sunLongitude(new Date());
    var R = 74, gap = 4.5, d = [];
    var labels = [];
    for (var k = 0; k < 12; k++) {
      var a0 = (k * 30 - 90 + gap) * Math.PI / 180, a1 = ((k + 1) * 30 - 90 - gap) * Math.PI / 180;
      var on = k === i;
      d.push('<path d="M' + (100 + R * Math.cos(a0)).toFixed(2) + ' ' + (100 + R * Math.sin(a0)).toFixed(2) +
        'A' + R + ' ' + R + ' 0 0 1 ' + (100 + R * Math.cos(a1)).toFixed(2) + ' ' + (100 + R * Math.sin(a1)).toFixed(2) +
        '" class="hw-dial-' + (on ? 'on' : 'off') + '"/>');
      var am = (k * 30 + 15 - 90) * Math.PI / 180;
      labels.push('<text x="' + (100 + 58 * Math.cos(am)).toFixed(1) + '" y="' + (100 + 58 * Math.sin(am)).toFixed(1) +
        '" class="hw-dial-lb' + (on ? ' on' : '') + '">' + SIGNS[k].n.slice(0, 3) + '</text>');
    }
    var ticks = [];
    for (var t = 0; t < 72; t++) {
      var ta = (t * 5 - 90) * Math.PI / 180, big = t % 6 === 0, r1 = big ? 88 : 91, r2 = 95;
      ticks.push('<path d="M' + (100 + r1 * Math.cos(ta)).toFixed(2) + ' ' + (100 + r1 * Math.sin(ta)).toFixed(2) + 'L' + (100 + r2 * Math.cos(ta)).toFixed(2) + ' ' + (100 + r2 * Math.sin(ta)).toFixed(2) + '" class="hw-dial-tick' + (big ? ' big' : '') + '"/>');
    }
    var sa = (lon - 90) * Math.PI / 180;
    var deg = Math.round(lon % 30);
    var svg = '<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">' +
      d.join('') + ticks.join('') + labels.join('') +
      '<circle cx="' + (100 + R * Math.cos(sa)).toFixed(2) + '" cy="' + (100 + R * Math.sin(sa)).toFixed(2) +
      '" r="3.4" class="hw-dial-sun"/>' +
      '<text x="100" y="96" class="hw-dial-k">Sun today</text>' +
      '<text x="100" y="112" class="hw-dial-v">' + deg + '\u00b0 ' + SIGNS[i].n.slice(0, 3) + '</text></svg>';
    var text = 'Zodiac wheel. The sun is ' + deg + ' degrees into ' + SIGNS[i].n + ' today.';
    els.dial.innerHTML = '<div class="hw-dial-ring">' + svg + '</div>';
    els.dial.setAttribute('aria-label', text);
  }

  // ---------- behaviour ----------
  function paint(i) {
    var s = SIGNS[i];
    els.popArt.replaceChildren(zimg(s.id));
    els.popName.textContent = s.n;
    els.popDates.textContent = s.from + ' \u2013 ' + s.to;
    els.pop.style.setProperty('--hwp-art', 'url("' + ART + s.id + '.webp")');
    els.plateImg.src = PLATES + s.id + '.v1.webp';
    els.meta.hidden = true;
    els.meta.replaceChildren();
    els.popStamp.textContent = prettyDate(DAY);
    els.f_Element.textContent = s.el;
    els.f_Modality.textContent = s.mod;
    els.f_Ruler.textContent = s.ru;
    els.f_Polarity.textContent = s.pol;
    els.f_House.textContent = s.house + ' house';
    els.f_Season.textContent = s.season;
    drawDial(i);
    els.popTxt.setAttribute('data-state', 'wait');
    els.popTxt.textContent = 'Reading the sky\u2026';
    els.guide.hidden = true;
    els.guideList.replaceChildren();
    els.popFoot.textContent = '';
    els.retry.hidden = true;
  }

  // ---------- the rewritten daily brief: summary, four quick facts, six areas of do / how / hold back ----------
  function colourHex(name) {
    var n = String(name || '').toLowerCase();
    if (/white|cream|ivory|pearl|ivory|moon|snow/.test(n)) return '#f2ead8';
    if (/saffron|marigold|haldi/.test(n)) return '#f08a1c';
    if (/yellow|gold|amber|honey/.test(n)) return '#e0a400';
    if (/orange|tangerine|rust/.test(n)) return '#e0681c';
    if (/peach|coral/.test(n)) return '#f08a6a';
    if (/pink|rose|blush/.test(n)) return '#e0397a';
    if (/magenta|fuchsia/.test(n)) return '#c2187d';
    if (/maroon|burgundy/.test(n)) return '#7b1e2b';
    if (/red|crimson/.test(n)) return '#c62828';
    if (/purple|violet|lavender|mauve/.test(n)) return '#7a4fc4';
    if (/indigo/.test(n)) return '#3f51b5';
    if (/navy/.test(n)) return '#1e3a8a';
    if (/sky|azure|cerulean/.test(n)) return '#4aa8e8';
    if (/cyan|turquoise|aqua/.test(n)) return '#00a7b8';
    if (/teal/.test(n)) return '#0f8a8a';
    if (/blue/.test(n)) return '#1d63d8';
    if (/olive/.test(n)) return '#6b7a1e';
    if (/leaf|mint|emerald|green|sage/.test(n)) return '#2e7d32';
    if (/brown|earth|copper|terracotta|wood|chocolate/.test(n)) return '#8a5a2b';
    if (/grey|gray|silver/.test(n)) return '#8a8a8a';
    if (/black/.test(n)) return '#222222';
    return '#0f6cbd';
  }

  function renderMeta(g) {
    var items = [];
    if (g.mood) items.push(['Mood', String(g.mood), '']);
    if (g.lucky_colour) items.push(['Lucky colour', String(g.lucky_colour), colourHex(g.lucky_colour)]);
    if (g.lucky_number) items.push(['Lucky number', String(g.lucky_number), '']);
    if (g.focus_area) items.push(['Focus', String(g.focus_area), '']);
    if (!items.length) { els.meta.hidden = true; return; }
    els.meta.replaceChildren.apply(els.meta, items.map(function (it) {
      var li = h('li', 'hw-chip');
      if (it[2]) {
        var sw = h('span', 'hw-chip-sw');
        sw.style.background = it[2];
        sw.setAttribute('aria-hidden', 'true');
        li.appendChild(sw);
      }
      li.appendChild(h('span', 'hw-chip-k', it[0]));
      li.appendChild(h('span', 'hw-chip-v', it[1]));
      return li;
    }));
    els.meta.hidden = false;
  }

  function renderBriefAreas(areas) {
    var line = function (cls, k, val) {
      var p = h('p', cls);
      p.appendChild(h('span', 'hw-g-k', k));
      p.appendChild(document.createTextNode(' ' + val));
      return p;
    };
    var rows = [];
    AREAS.forEach(function (a) {
      var v = areas[a[0]];
      if (!v || typeof v.do !== 'string' || !v.do.trim()) return;
      var row = h('div', 'hw-g-row');
      var gi = h('span', 'hw-g-ic');
      gi.innerHTML = GUIDE_ICONS[a[0]] || '';
      gi.setAttribute('aria-hidden', 'true');
      row.appendChild(gi);
      row.appendChild(h('dt', 'hw-g-area', a[1]));
      var dd = h('dd', 'hw-g-body');
      dd.appendChild(line('hw-g-do', 'Do', v.do.trim()));
      if (typeof v.how === 'string' && v.how.trim()) dd.appendChild(line('hw-g-how', 'How', v.how.trim()));
      if (typeof v.skip === 'string' && v.skip.trim()) dd.appendChild(line('hw-g-skip', 'Hold back', v.skip.trim()));
      row.appendChild(dd);
      rows.push(row);
    });
    if (!rows.length) { els.guide.hidden = true; return; }
    els.guideList.replaceChildren.apply(els.guideList, rows);
    els.guide.hidden = false;
  }

  function renderGuide(g) {
    if (!g) { els.guide.hidden = true; return; }
    var rows = [];
    AREAS.forEach(function (a) {
      var v = g[a[0]];
      if (!v || typeof v.do !== 'string' || !v.do.trim()) return;
      var row = h('div', 'hw-g-row');
      var gi = h('span', 'hw-g-ic');
      gi.innerHTML = GUIDE_ICONS[a[0]] || '';
      gi.setAttribute('aria-hidden', 'true');
      row.appendChild(gi);
      var dt = h('dt', 'hw-g-area', a[1]);
      var dd = h('dd', 'hw-g-body');
      dd.appendChild(h('p', 'hw-g-do', v.do.trim()));
      if (typeof v.skip === 'string' && v.skip.trim()) dd.appendChild(h('p', 'hw-g-skip', 'Hold back: ' + v.skip.trim()));
      row.appendChild(dt); row.appendChild(dd);
      rows.push(row);
    });
    if (!rows.length) { els.guide.hidden = true; return; }
    els.guideList.replaceChildren.apply(els.guideList, rows);
    els.guide.hidden = false;
  }

  function loadInto(i) {
    var s = SIGNS[i], token = ++reqToken;
    els.retry.hidden = true;
    getReading(s.id).then(function (r) {
      if (token !== reqToken) return;
      els.popTxt.removeAttribute('data-state');
      els.popTxt.textContent = r.text;
      els.popTxt.classList.remove('is-open');
      els.popMore.hidden = r.text.length <= 260;
      els.popMore.setAttribute('aria-expanded', 'false');
      els.popMore.textContent = 'Read the full reading';
      var when = prettyTime(r.updated);
      els.popFoot.textContent = 'Daily reading for ' + prettyDate(r.date) + (when ? ', refreshed ' + when : '') +
        ' \u00b7 source: licensed daily horoscope feed';
      els.guide.hidden = false;
      els.guideList.replaceChildren(h('div', 'hw-g-wait', 'Preparing today\u2019s brief\u2026'));
      return getGuide(s.id).then(function (g) {
        if (token !== reqToken) return;
        if (g && typeof g.summary === 'string' && g.areas) {
          // the model's rewrite: summary leads, reading stays one tap away only if it was long
          els.popTxt.removeAttribute('data-state');
          els.popTxt.textContent = g.summary.trim();
          els.popTxt.classList.add('is-open');
          els.popMore.hidden = true;
          els.popMore.setAttribute('aria-expanded', 'false');
          els.popMore.textContent = 'Read the full reading';
          renderMeta(g);
          renderBriefAreas(g.areas);
          els.popFoot.textContent = 'Daily brief for ' + prettyDate(r.date) +
            ' \u00b7 rewritten from the licensed reading by NVIDIA NIM';
          return;
        }
        renderGuide(g);   // older shape or none: the licensed reading stands as it is
        els.meta.hidden = true;
      });
    }, function () {
      if (token !== reqToken) return;
      els.popTxt.setAttribute('data-state', 'err');
      els.popTxt.textContent = 'The reading source did not answer just now. No reading is shown rather than an invented one.';
      els.guide.hidden = true;
      els.retry.hidden = false;
    }).catch(function () {
      if (token !== reqToken) return;
      renderGuide(null);   // no guidance today: the section goes away rather than guessing
    });
  }

  function open(i, btn) {
    cur = (i + SIGNS.length) % SIGNS.length;
    els.opener = btn;
    paint(cur);
    store('hw:sign', SIGNS[cur].id);
    if (typeof els.pop.showModal === 'function') els.pop.showModal();
    else els.pop.setAttribute('open', '');
    loadInto(cur);
  }

  // ---------- mount: find the feed's horoscope card, and re-mount if a resize rebuilds it ----------
  function mount() {
    var card = document.querySelector('.shf-card.shf-horo');
    if (!card || card.classList.contains('is-hw')) return;
    card.classList.add('is-hw');
    card.removeAttribute('aria-labelledby');
    build();
    card.appendChild(root);
  }

  function boot() {
    mount();
    if (!root) {
      var host = document.getElementById('shfGrid') || document.body;
      new MutationObserver(function () { mount(); }).observe(host, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
