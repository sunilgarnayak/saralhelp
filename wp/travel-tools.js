/* SaralHelp passenger rail tools (travel-tools.v5.js) — page /travel/ #rail-tools section.
   v5: D-107 enquiry-desk redesign — refund stage gains a refund/deduction split bar, the 139
   SMS preview renders inside a phone frame; tool rail + instrument-stage layout live in CSS.
   Logic identical to v4 (pure functions untouched). Zero API, zero keys. Rule values per
   docs/superpowers/specs/2026-12-21-rail-tools-design.md (checked 21 Dec 2026). */
(function () {
  'use strict';

  var HONESTY = '<span class="trvt-honesty">Rules checked 21 Dec 2026 — indicative; verify with IRCTC / your ticket.</span>';

  /* ============ pure functions (also run under node via module.exports) ============ */

  /* refund(cls, status, fare, hoursLeft) -> {deduction, net, ruleLine} | {error} */
  function refund(cls, status, fare, hoursLeft) {
    var fareN = typeof fare === 'number' ? fare : Number(fare);
    var hrsN = typeof hoursLeft === 'number' ? hoursLeft : Number(hoursLeft);
    if (!isFinite(hrsN) || hrsN < 0) return { error: 'Enter the hours before scheduled departure as a number of 0 or more.' };
    var st = String(status || '').toLowerCase().replace(/[^a-z]/g, '');
    if (st === 'wl') st = 'waitlisted';
    var flats = { '1A': 240, 'EA': 240, '2A': 200, 'FC': 200, '3A': 180, 'CC': 180, '3E': 180, 'SL': 120, '2S': 60 };
    var flat = flats[cls];
    if (!flat) return { error: 'Pick a class from the list.' };
    if (!isFinite(fareN) || fareN <= 0) return { error: 'Enter the fare paid in ₹ (a number greater than 0).' };
    var f = Math.round(fareN * 100) / 100;
    var r;
    if (st === 'confirmed') {
      if (hrsN > 48) {
        r = { deduction: flat, ruleLine: 'More than 48 h before departure: flat charge ₹' + flat + ' per passenger (+GST); this flat amount is the 25%-of-fare minimum flat used within 48 h.' };
      } else if (hrsN > 12) {
        r = { deduction: Math.max(flat, Math.round(0.25 * f * 100) / 100), ruleLine: '48–12 h before departure: 25% of fare, subject to the 25%-of-fare minimum flat ₹' + flat + ' (+GST).' };
      } else if (hrsN >= 4) {
        r = { deduction: Math.max(flat, Math.round(0.5 * f * 100) / 100), ruleLine: '12–4 h before departure: 50% of fare, subject to the 25%-of-fare minimum flat ₹' + flat + ' (+GST).' };
      } else {
        r = { deduction: f, ruleLine: 'Less than 4 h before departure: no refund.' };
      }
    } else if (st === 'tatkalconfirmed') {
      r = { deduction: f, ruleLine: 'No refund on a confirmed Tatkal ticket.' };
    } else if (st === 'rac' || st === 'waitlisted' || st === 'tatkalwaitlisted') {
      if (hrsN >= 0.5) {
        var gst = (cls === '1A' || cls === '2A' || cls === '3A' || cls === '3E' || cls === 'CC');
        r = { deduction: 60, ruleLine: '₹60 clerkage per passenger' + (gst ? ' (+GST applies on AC classes)' : '') + ' — RAC/waitlisted cancellations up to 30 minutes before scheduled departure.' };
      } else {
        r = { deduction: f, ruleLine: 'No refund — RAC/waitlisted tickets cancelled less than 30 minutes before departure.' };
      }
    } else {
      return { error: 'Pick a ticket status from the list.' };
    }
    r.net = Math.max(0, Math.round((f - r.deduction) * 100) / 100);
    return r;
  }

  /* booking(journeyDateISO 'YYYY-MM-DD') -> {general, tatkalAC, tatkalNonAC} Date objects */
  function booking(journeyDateISO) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(journeyDateISO || ''));
    if (!m) return { error: 'Pick a journey date.' };
    var y = +m[1], mo = +m[2], d = +m[3];
    var day = new Date(y, mo - 1, d);
    if (day.getFullYear() !== y || day.getMonth() !== mo - 1 || day.getDate() !== d) return { error: 'Pick a valid journey date.' };
    return {
      general: new Date(y, mo - 1, d - 60, 8, 0, 0),
      tatkalAC: new Date(y, mo - 1, d - 1, 10, 0, 0),
      tatkalNonAC: new Date(y, mo - 1, d - 1, 11, 0, 0)
    };
  }

  /* berth(no, cls) -> {type, bay, inBay, indicative?, note?, error?} */
  function berth(no, cls) {
    var n = typeof no === 'number' ? no : Number(no);
    if (!isFinite(n) || n < 1 || n % 1 !== 0) return { error: 'Enter a berth number (a whole number of 1 or more).' };
    var maxes = { 'SL': 80, '3A': 72, '2A': 54, '3E': 72 };
    var max = maxes[cls];
    if (!max) return { error: 'Pick a class from the list.' };
    if (n > max) {
      var msg = cls === 'SL' ? 'SL coaches have berths 1–80 (older ICF rakes 1–72) — enter a number from 1–80.'
        : cls === '2A' ? '2A coaches have berths 1–54 — enter a number from 1–54.'
        : cls === '3A' ? '3A coaches have berths 1–72 — enter a number from 1–72.'
        : '3E coach layouts vary (typically berths 1–72) — check your ticket.';
      return { error: msg };
    }
    var mod = cls === '2A' ? 6 : 8;
    var r = n % mod;
    var type;
    if (mod === 8) type = [ 'Side Upper (SU)', 'Lower (LB)', 'Middle (MB)', 'Upper (UB)', 'Lower (LB)', 'Middle (MB)', 'Upper (UB)', 'Side Lower (SL)' ][r];
    else type = [ 'Side Upper (SU)', 'Lower (LB)', 'Upper (UB)', 'Lower (LB)', 'Upper (UB)', 'Side Lower (SL)' ][r];
    var out = { type: type, bay: Math.floor((n - 1) / mod) + 1, inBay: ((n - 1) % mod) + 1 };
    if (cls === '3E') { out.indicative = true; out.note = '3E layouts vary by coach — check your ticket.'; }
    return out;
  }

  /* chart(depHHMM 'HH:MM') -> {first, firstWhen, firstLabel, second, secondWhen, note} */
  function chart(depHHMM) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(depHHMM || ''));
    if (!m) return { error: 'Pick the scheduled departure time.' };
    var h = +m[1], mi = +m[2];
    if (h > 23 || mi > 59) return { error: 'Pick a valid departure time.' };
    var mins = h * 60 + mi;
    var pad = function (v) { return (v < 10 ? '0' : '') + v; };
    var fmt = function (v) { return pad(Math.floor(v / 60)) + ':' + pad(v % 60); };
    var first, when, label;
    if (mins > 300 && mins <= 840) { /* 05:01–14:00 → 20:00 previous day */
      first = '20:00'; when = 'previous day';
      label = 'First chart: by 20:00 the previous day (departure between 05:01 and 14:00).';
    } else { /* 14:01–23:59 & 00:00–05:00 → 10 hours before */
      var t = (mins - 600 + 1440) % 1440;
      first = fmt(t); when = mins < 600 ? 'previous day' : 'same day';
      label = 'First chart: by ' + first + ' ' + (when === 'previous day' ? 'the previous day' : 'the same day') + ' — 10 hours before departure.';
    }
    var s = (mins - 30 + 1440) % 1440;
    return {
      first: first, firstWhen: when, firstLabel: label,
      second: fmt(s), secondWhen: mins < 30 ? 'previous day' : 'same day',
      note: 'Railway Board circular (16 Dec 2025, in force): first chart is issued “preferably” by this time — timings can shift. The old “4 hours before” rule is retired.'
    };
  }

  /* tdr(reason, travelled) -> {verdict, deadline, note} | {error} */
  function tdr(reason, travelled) {
    var rules = {
      'late': {
        verdict: 'Eligible — full refund.',
        deadline: 'File the TDR before the train’s actual departure.',
        note: 'This claim is for passengers who did not travel — file before departure, not after.'
      },
      'ac': {
        verdict: 'Eligible — claim for AC failure.',
        deadline: 'Within 20 hours of the train’s actual arrival at your destination.',
        note: 'A TTE certificate confirming the AC failure is required.'
      },
      'diverted': {
        verdict: 'Eligible — fare-difference refund.',
        deadline: 'Within 72 hours of the scheduled departure at your boarding station.',
        note: 'Keep proof of the diversion (station announcement or notification).'
      },
      'short': {
        verdict: 'Eligible — refund for the untravelled portion.',
        deadline: 'Within 72 hours of the scheduled arrival at your destination.',
        note: 'A TTE certificate helps establish where you actually alighted.'
      },
      'class': {
        verdict: 'Eligible — fare-difference refund.',
        deadline: 'Within 2 days (excluding holidays) of receiving the TTE certificate.',
        note: 'Ask for the TTE certificate for the lower class before you leave the train.'
      }
    };
    var rule = rules[reason] || (reason === 'lower' ? rules['class'] : null); /* markup chip is "class" */
    if (!rule) return { error: 'Pick what happened to check TDR eligibility.' };
    if (reason === 'late' && travelled === true) {
      /* IRCTC's late-train TDR requires the journey not undertaken — travelling cancels the claim. */
      rule = {
        verdict: 'Not eligible — the late-train refund applies only if you did not travel.',
        deadline: 'No TDR claim for the late-train reason once you have travelled.',
        note: 'This claim is for passengers who did not travel — file before departure, not after.'
      };
    }
    if (!rule) return { error: 'Pick what happened to check TDR eligibility.' };
    return {
      verdict: rule.verdict,
      deadline: rule.deadline,
      note: rule.note + (travelled === true ? ' (You marked: travelled.)' : travelled === false ? ' (You marked: did not travel.)' : '')
    };
  }

  /* ics(journeyDateISO) -> RFC 5545 blob text: 3 VEVENTs (general 08:00, Tatkal AC 10:00,
     non-AC 11:00 on the computed dates), 15-min reminders, floating local times with a
     X-WR-TIMEZONE:Asia/Kolkata note, unique UIDs, DTSTAMP now. */
  function ics(journeyDateISO) {
    var b = booking(journeyDateISO);
    if (b.error) return b;
    var pad = function (v) { return (v < 10 ? '0' : '') + v; };
    var fmtLocal = function (d) { return '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00'; };
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    var tag = String(journeyDateISO).replace(/-/g, '');
    var ev = function (uid, start, summary, desc) {
      return 'BEGIN:VEVENT\r\n' +
        'UID:' + uid + '@saralhelp.com\r\n' +
        'DTSTAMP:' + stamp + '\r\n' +
        'DTSTART:' + start + '\r\n' +
        'DTEND:' + endOf(start) + '\r\n' +
        'SUMMARY:' + summary + '\r\n' +
        'DESCRIPTION:' + desc + '\r\n' +
        'BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Reminder\r\nTRIGGER:-PT15M\r\nEND:VALARM\r\n' +
        'END:VEVENT\r\n';
    };
    var endOf = function (start) { /* +30 min, floating */
      var t = +start.slice(9, 11) * 60 + +start.slice(11, 13) + 30;
      return start.slice(0, 9) + pad(Math.floor(t / 60) % 24) + pad(t % 60) + '00';
    };
    return 'BEGIN:VCALENDAR\r\n' +
      'VERSION:2.0\r\n' +
      'PRODID:-//SaralHelp//Rail Tools//EN\r\n' +
      'CALSCALE:GREGORIAN\r\n' +
      'METHOD:PUBLISH\r\n' +
      'X-WR-TIMEZONE:Asia/Kolkata\r\n' +
      ev('saralhelp-rail-general-' + tag, fmtLocal(b.general),
        'IRCTC general booking opens — train for ' + journeyDateISO,
        'General-quota ARP opens 60 days before the journey date at 08:00 IST. Book on IRCTC. Generated by SaralHelp rail tools.') +
      ev('saralhelp-rail-tatkal-ac-' + tag, fmtLocal(b.tatkalAC),
        'Tatkal booking opens — AC classes (10:00 IST)',
        'Tatkal opens 1 day before the journey: AC classes 10:00 IST. Book on IRCTC. Generated by SaralHelp rail tools.') +
      ev('saralhelp-rail-tatkal-nonac-' + tag, fmtLocal(b.tatkalNonAC),
        'Tatkal booking opens — non-AC, SL/2S (11:00 IST)',
        'Tatkal opens 1 day before the journey: non-AC (SL/2S) 11:00 IST. Book on IRCTC. Generated by SaralHelp rail tools.') +
      'END:VCALENDAR\r\n';
  }

  var exports_ = { refund: refund, booking: booking, berth: berth, chart: chart, tdr: tdr, ics: ics };
  /* package.json sets "type": "module", so node loads this .js as ESM — there the
     module.exports guard is dead and globalThis carries the exports for the test. */
  if (typeof module !== 'undefined') module.exports = exports_;
  (typeof window !== 'undefined' ? window : globalThis).TravelTools = exports_;
  if (typeof document === 'undefined') return; /* node: pure functions only */

  /* ============ DOM wiring (browser only) ============ */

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

  /* ---- shared render helpers ---- */
  function byId(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function setResult(el, html) { el.hidden = false; el.innerHTML = html; }
  function clearResult(el) { el.hidden = true; el.textContent = ''; }
  function inr(v) { return typeof v.toLocaleString === 'function' ? v.toLocaleString('en-IN') : String(v); }
  function fmtDT(d) {
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var pad = function (v) { return (v < 10 ? '0' : '') + v; };
    return days[d.getDay()] + ' ' + d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear() + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /* ---- 1. refund calculator (live on input) ---- */
  var rClass = byId('trvtRefundClass'), rStatus = byId('trvtRefundStatus'),
      rFare = byId('trvtRefundFare'), rHrs = byId('trvtRefundHrs'), rOut = byId('trvtRefundResult');
  function refundCalc() {
    var fare = rFare.value.trim() === '' ? NaN : Number(rFare.value);
    var hrs = rHrs.value.trim() === '' ? NaN : Number(rHrs.value);
    var res = refund(rClass.value, rStatus.value, fare, hrs);
    if (res.error) {
      rOut.classList.add('is-err');
      setResult(rOut, esc(res.error) + '<br>' + HONESTY);
      return;
    }
    rOut.classList.remove('is-err');
    var netPct = Math.round((res.net / fare) * 100);
    var cutPct = 100 - netPct;
    setResult(rOut,
      '<span class="trvt-fig-main">₹' + inr(res.net) + '</span>' +
      '<span class="trvt-fig-sub">back of ₹' + inr(fare) + ' · deduction ₹' + inr(res.deduction) + ' per passenger</span>' +
      '<span class="trvt-fig-split"><span class="trvt-fig-bar"><i style="width:' + netPct + '%"></i><i class="is-cut" style="width:' + cutPct + '%"></i></span>' +
      '<span class="trvt-fig-key"><i>Refund ' + netPct + '%</i><i class="is-cut">Kept by railway</i></span></span>' +
      '<span class="trvt-fig-rule">' + esc(res.ruleLine) + '</span>');
  }
  [rClass, rStatus, rFare, rHrs].forEach(function (el) {
    if (el) el.addEventListener('input', refundCalc);
  });

  /* ---- 2. booking & Tatkal dates (live on date input) ---- */
  var jDate = byId('trvtJourneyDate'), datesOut = byId('trvtDatesResult');
  function fmtD(d) {
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return days[d.getDay()] + ', ' + d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }
  function dateRangeError(iso) {
    /* boundary check: journey date must be today..+365 days (pure fn only validates format) */
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return null;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d < today) return 'Pick a journey date from today onwards.';
    var lim = new Date(today); lim.setDate(lim.getDate() + 365);
    if (d > lim) return 'Pick a journey date within the next 365 days.';
    return null;
  }
  function datesCalc() {
    var iso = jDate.value;
    var rangeErr = dateRangeError(iso);
    var res = booking(iso);
    var err = rangeErr || res.error;
    if (err) {
      datesOut.classList.add('is-err');
      setResult(datesOut, esc(err) + '<br>' + HONESTY);
      return null;
    }
    datesOut.classList.remove('is-err');
    var tile = function (label, d, time) {
      return '<span class="trvt-tile"><b>' + label + '</b><span>' + esc(fmtD(d)) + '</span><i>' + time + '</i></span>';
    };
    setResult(datesOut,
      tile('General booking opens', res.general, '08:00') +
      tile('Tatkal opens — AC', res.tatkalAC, '10:00') +
      tile('Tatkal opens — non-AC', res.tatkalNonAC, '11:00'));
    return res;
  }
  function downloadIcs() {
    var iso = jDate.value;
    var text = ics(iso);
    var rangeErr = dateRangeError(iso);
    if ((text && text.error) || rangeErr) {
      datesOut.classList.add('is-err');
      setResult(datesOut, esc(rangeErr || text.error) + '<br>' + HONESTY);
      return;
    }
    try {
      var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'rail-booking-' + iso + '.ics';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      datesOut.classList.remove('is-err');
      setResult(datesOut, 'Calendar saved — 3 reminders: general 08:00, Tatkal AC 10:00, Tatkal non-AC 11:00.');
    } catch (e) {
      setResult(datesOut, 'Could not build the calendar file in this browser — use the times above.<br>' + HONESTY);
    }
  }
  if (jDate) jDate.addEventListener('input', datesCalc);
  byId('trvtDatesIcs').addEventListener('click', downloadIcs);

  /* ---- 3. berth finder (live on input) ---- */
  var bNo = byId('trvtBerthNo'), bClass = byId('trvtBerthClass'),
      bOut = byId('trvtBerthResult'), bBay = byId('trvtBerthBay');
  function drawBay(cls, bay, inBay) {
    /* coach cross-section: left stack (top→bottom), side berths across the aisle, right stack */
    var mod = cls === '2A' ? 6 : 8;
    var labels = mod === 8 ? ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'] : ['LB', 'UB', 'LB', 'UB', 'SL', 'SU'];
    var nOf = function (i) { return (bay - 1) * mod + i; };
    var cell = function (i) {
      var hit = i === inBay;
      return '<span class="trvt-cell' + (hit ? ' is-hit' : '') + '"><b>' + nOf(i) + '</b><i>' + labels[i - 1] + '</i></span>';
    };
    var html;
    if (mod === 8) {
      html =
        '<div class="trvt-baycol">' + cell(3) + cell(2) + cell(1) + '</div>' +
        '<div class="trvt-aisle">' + cell(8) + cell(7) + '</div>' +
        '<div class="trvt-baycol">' + cell(6) + cell(5) + cell(4) + '</div>' +
        '<span class="trvt-bayfoot">bay ' + bay + ' · aisle →</span>';
    } else {
      html =
        '<div class="trvt-baycol">' + cell(2) + cell(1) + '</div>' +
        '<div class="trvt-aisle">' + cell(6) + cell(5) + '</div>' +
        '<div class="trvt-baycol">' + cell(4) + cell(3) + '</div>' +
        '<span class="trvt-bayfoot">bay ' + bay + ' · aisle →</span>';
    }
    bBay.innerHTML = html;
  }
  function berthCalc() {
    var res = berth(bNo.value === '' ? NaN : Number(bNo.value), bClass.value);
    if (res.error) {
      bBay.innerHTML = '';
      bOut.classList.add('is-err');
      setResult(bOut, esc(res.error) + '<br>' + HONESTY);
      return;
    }
    bOut.classList.remove('is-err');
    drawBay(bClass.value, res.bay, res.inBay);
    var html = 'Berth <b>' + esc(bNo.value) + '</b> is a <b>' + esc(res.type) + '</b> <span class="trvt-fig-sub">— bay ' + res.bay + ', position ' + res.inBay + '</span>';
    if (res.note) html += '<br><em>' + esc(res.note) + '</em>';
    setResult(bOut, html);
  }
  [bNo, bClass].forEach(function (el) {
    if (el) el.addEventListener('input', berthCalc);
  });

  /* ---- 4. chart time estimator (live on time input) ---- */
  var depTime = byId('trvtDepTime'), chartOut = byId('trvtChartResult');
  function chartCalc() {
    var res = chart(depTime.value);
    if (res.error) {
      chartOut.classList.add('is-err');
      setResult(chartOut, esc(res.error) + '<br>' + HONESTY);
      return;
    }
    chartOut.classList.remove('is-err');
    var node = function (cls, label, time, when) {
      return '<span class="trvt-node ' + cls + '"><i>' + label + '</i><b>' + esc(time) + '</b><span>' + when + '</span></span>';
    };
    setResult(chartOut,
      '<span class="trvt-timeline">' +
      node('is-dep', 'Departure', depTime.value, 'scheduled') +
      node('', 'First chart', res.first, res.firstWhen === 'previous day' ? 'previous day' : 'same day') +
      node('', 'Final chart', res.second, res.secondWhen === 'previous day' ? 'previous day' : 'same day') +
      '</span>');
  }
  if (depTime) depTime.addEventListener('input', chartCalc);

  /* ---- 5. 139 SMS builder ---- */
  var smsModeRadios = Array.prototype.slice.call(root.querySelectorAll('input[name="trvtSmsMode"]')),
      smsNo = byId('trvtSmsNo'), smsNoLbl = byId('trvtSmsNoLbl'),
      smsSend = byId('trvtSmsSend'), smsCopy = byId('trvtSmsCopy'), smsOut = byId('trvtSmsResult');
  var smsMsg = ''; /* valid message text, '' until input validates */
  function smsMode() {
    var sel = smsModeRadios.filter(function (r) { return r.checked; })[0];
    return sel ? sel.value : 'PNR';
  }
  function smsLen() { return smsMode() === 'PNR' ? 10 : 5; }
  function smsRecalc() {
    var mode = smsMode(), len = smsLen(), v = smsNo.value.replace(/\D/g, '').slice(0, len);
    if (smsNo.value !== v) smsNo.value = v; /* re-trim when the mode switched length */
    var label = mode === 'PNR' ? 'PNR number' : 'Train number';
    smsNoLbl.textContent = label;
    smsNo.maxLength = len;
    smsNo.placeholder = mode === 'PNR' ? '10-digit PNR' : '5-digit train no. (e.g. 12951)';
    if (v.length === len) {
      smsMsg = mode + ' ' + v;
      smsSend.setAttribute('href', 'sms:139?body=' + encodeURIComponent(smsMsg));
      smsSend.removeAttribute('aria-disabled');
      smsOut.classList.remove('is-err');
      setResult(smsOut, smsPhone(smsMsg, 'Message ready — tap Send'));
    } else {
      smsMsg = '';
      smsSend.setAttribute('href', '#');
      smsSend.setAttribute('aria-disabled', 'true');
      clearResult(smsOut);
    }
  }
  smsModeRadios.forEach(function (r) { r.addEventListener('change', smsRecalc); });
  if (smsNo) {
    smsNo.addEventListener('input', smsRecalc);
  }
  if (smsSend) {
    smsSend.addEventListener('click', function (e) {
      if (!smsMsg) e.preventDefault(); /* unwired link must not jump the page */
    });
  }
  function smsPhone(msg, note) {
    return '<span class="trvt-phone"><span class="trvt-phone-head"><b>To 139</b><span>SMS</span></span>' +
      '<span class="trvt-sms-bubble"><b>' + esc(msg) + '</b><span>' + esc(note) + '</span></span></span>';
  }
  function legacyCopy(text) {    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  if (smsCopy) {
    smsCopy.addEventListener('click', function () {
      if (!smsMsg) {
        smsOut.classList.add('is-err');
        setResult(smsOut, 'Enter a valid ' + (smsLen() === 10 ? '10-digit PNR' : '5-digit train number') + ' first.<br>' + HONESTY);
        return;
      }
      var copied = smsPhone(smsMsg, 'Copied — paste it in any SMS app');
      var fail = function () { setResult(smsOut, 'Copy failed — long-press “' + esc(smsMsg) + '” to copy it manually.<br>' + HONESTY); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(smsMsg).then(function () { setResult(smsOut, copied); }, function () {
          setResult(smsOut, legacyCopy(smsMsg) ? copied : fail());
        });
      } else {
        setResult(smsOut, legacyCopy(smsMsg) ? copied : fail());
      }
    });
  }

  /* ---- 6. TDR eligibility checker (chips + travelled radios) ---- */
  var chips = Array.prototype.slice.call(root.querySelectorAll('#trvtTdrReason .trvt-chip')),
      travelledRadios = Array.prototype.slice.call(root.querySelectorAll('input[name="trvtTdrTravelled"]')),
      tdrOut = byId('trvtTdrResult');
  var tdrReason = null;
  function travelled() {
    var sel = travelledRadios.filter(function (r) { return r.checked; })[0];
    return sel ? sel.value === 'yes' : null;
  }
  function tdrCalc() {
    if (!tdrReason) { clearResult(tdrOut); tdrOut.classList.remove('is-bad'); return; }
    var res = tdr(tdrReason, travelled());
    if (res.error) {
      setResult(tdrOut, esc(res.error) + '<br>' + HONESTY);
      return;
    }
    tdrOut.classList.toggle('is-bad', res.verdict.indexOf('Not eligible') === 0);
    setResult(tdrOut,
      '<b>' + esc(res.verdict) + '</b>' +
      '<span>Deadline: ' + esc(res.deadline) + '</span>' +
      '<em>' + esc(res.note.replace(/\s*\(You marked:[^)]*\)\s*$/, '')) + '</em>');
  }
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var on = chip.getAttribute('aria-pressed') === 'true';
      chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      tdrReason = on ? null : chip.getAttribute('data-reason');
      chip.setAttribute('aria-pressed', tdrReason ? 'true' : 'false');
      tdrCalc();
    });
  });
  travelledRadios.forEach(function (r) { r.addEventListener('change', tdrCalc); });

  /* ---- 5. waitlist code decoder (chips + detail card + priority ladder) ---- */
  /* Meanings from the indianrail.gov.in PNR legend (checked 21 Dec 2026); ladder order is
     the typical confirmation order, drawn as relative position marks — not a measured chance. */
  var WL = [
    { code: 'RAC', meaning: 'Reservation Against Cancellation — you board with a shared side-lower berth; a full berth can open up from cancellations.', rank: 1 },
    { code: 'GNWL', meaning: 'General waitlist — the ordinary waiting list for your class and route; clears first.', rank: 2 },
    { code: 'RLWL', meaning: 'Remote location waitlist — quota for an intermediate station pair on the route.', rank: 3 },
    { code: 'PQWL', meaning: 'Pooled quota waitlist — for a stretch of stations partway along the route.', rank: 4 },
    { code: 'TQWL', meaning: 'Tatkal waitlist — you paid the Tatkal premium; confirmation and refund rules differ from general tickets.', rank: 5 },
    { code: 'NOSB', meaning: 'No Side Berth — two passengers share one berth (like RAC, but no side berth is allotted).', rank: 0 },
    { code: 'REGRET / WL', meaning: 'Booking closed — the waitlist is full and no more tickets are being sold for that train and class.', rank: 0 },
    { code: 'CAN', meaning: 'Cancelled — the ticket is no longer valid for travel.', rank: 0 }
  ];
  var wlChips = byId('trvtWlChips'), wlOut = byId('trvtWlResult');
  function wlRender(code) {
    var d = WL.filter(function (x) { return x.code === code; })[0];
    if (!d) return;
    var ladder = '';
    if (d.rank) {
      ladder = '<div class="trvt-ladder"><i>Typical confirmation order</i>';
      WL.filter(function (x) { return x.rank; }).forEach(function (x) {
        ladder += '<span class="trvt-rung' + (x.code === d.code ? ' is-on' : '') + '"><i>' + x.rank + '</i><code>' + x.code + '</code><span class="bar" style="--x:' + ((x.rank - 1) * 25) + '%"></span></span>';
      });
      ladder += '<i>best chance at the left</i></div>';
    }
    wlOut.innerHTML =
      '<div class="trvt-wl-code"><b>' + d.code + '</b><span>' + d.meaning + '</span>' +
      (d.rank ? '' : '<em>Not a confirmation queue.</em>') +
      '<em>On the ticket: <code>' + (d.code === 'REGRET / WL' ? 'REGRET/WL' : d.code) + '/42</code> — 42 is your position; it moves up as earlier tickets confirm.</em></div>' +
      ladder;
    wlOut.classList.remove('is-empty');
  }
  if (wlChips && wlOut) {
    WL.forEach(function (d, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'trvt-chip';
      b.setAttribute('aria-pressed', i === 1 ? 'true' : 'false');
      b.textContent = d.code;
      b.addEventListener('click', function () {
        var chipsAll = Array.prototype.slice.call(wlChips.children);
        chipsAll.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        wlRender(d.code);
      });
      wlChips.appendChild(b);
    });
    wlRender('GNWL');
  }

  /* ---- empty-stage hints → seeded examples (the stage IS the visual) ---- */
  var hint = function (el, text) { if (el) { el.hidden = false; el.innerHTML = '<span class="trvt-hint">' + text + '</span>'; } };
  if (rFare && !rFare.value) { rFare.value = '1800'; rHrs.value = '30'; refundCalc(); }
  else hint(rOut, 'Enter a fare and the hours left — the refund figure updates as you type.');
  hint(datesOut, 'Pick a journey date — the three booking windows appear here.');
  if (bNo && !bNo.value) { bNo.value = '47'; berthCalc(); }
  else hint(bOut, 'Enter a berth number — its place in the bay lights up.');
  if (depTime && !depTime.value) { depTime.value = '21:30'; chartCalc(); }
  else hint(chartOut, 'Pick a departure time — the two chart windows land on the rail.');
  hint(byId('trvtSmsResult'), 'Type a PNR or train number — the message preview builds as you type.');
  hint(tdrOut, 'Pick what happened — the verdict appears here.');

  /* keep the FOCUSED tab visible in the scrollable picker row — keyboard focus only:
     scrolling on pointer focus would move the tab out from under the mouse mid-click */
  tabs.forEach(function (t) {
    t.addEventListener('focus', function () {
      var kb = true;
      try { kb = t.matches(':focus-visible'); } catch (e) { kb = true; }
      if (!kb) return;
      try { t.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* old engines */ }
    });
  });
})();
