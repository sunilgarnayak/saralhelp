/* SaralHelp passenger rail tools (travel-tools.v2.js) — page /travel/ #rail-tools section.
   v2: pure tool logic (refund / booking+Tatkal dates / berth / chart time / 139 SMS / TDR
   / .ics builder) + DOM wiring; zero API, zero keys. Rule values per
   docs/superpowers/specs/2026-12-21-rail-tools-design.md (checked 21 Dec 2026). */
(function () {
  'use strict';

  var HONESTY = 'Rules checked 21 Dec 2026 — indicative; verify with IRCTC / your ticket.';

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
  var REFUND_SRC = 'Source: MoR parliament answer AU750 (24 Jul 2026) &amp; IRCTC e-ticket cancellation rules.';
  var REFUND_FOOTNOTE = 'Note: a 72/24/8-hour cancellation revision was announced 24 Mar 2026 — no start date published; VB Sleeper and Amrit Bharat II trains have special slabs.';
  function refundCalc() {
    var fare = rFare.value.trim() === '' ? NaN : Number(rFare.value);
    var hrs = rHrs.value.trim() === '' ? NaN : Number(rHrs.value);
    var res = refund(rClass.value, rStatus.value, fare, hrs);
    if (res.error) { setResult(rOut, esc(res.error) + '<br>' + HONESTY); return; }
    setResult(rOut,
      '<strong>Refund: ₹' + inr(res.net) + '</strong> of ₹' + inr(fare) + ' — deduction ₹' + inr(res.deduction) + ' per passenger.<br>' +
      esc(res.ruleLine) + '<br>' +
      esc(REFUND_FOOTNOTE) + '<br>' + REFUND_SRC + '<br>' + HONESTY);
  }
  [rClass, rStatus, rFare, rHrs].forEach(function (el) {
    if (el) el.addEventListener('input', refundCalc);
  });

  /* ---- 2. booking & Tatkal dates (live on date input + button) ---- */
  var jDate = byId('trvtJourneyDate'), datesOut = byId('trvtDatesResult');
  var DATES_SRC = 'Source: IRCTC ARP (60-day general booking) &amp; Tatkal rules.';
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
    if (err) { setResult(datesOut, esc(err) + '<br>' + HONESTY); return null; }
    setResult(datesOut,
      '<strong>General booking opens ' + esc(fmtDT(res.general)) + ' IST</strong> (60 days before).<br>' +
      'Tatkal opens ' + esc(fmtDT(res.tatkalAC).replace(', ' + res.tatkalAC.getFullYear(), '')) + ' for AC classes (1A/2A/3A/3E/CC), ' +
      esc(fmtDT(res.tatkalNonAC).replace(', ' + res.tatkalNonAC.getFullYear(), '')) + ' for non-AC (SL/2S).<br>' +
      DATES_SRC + '<br>' + HONESTY);
    return res;
  }
  function downloadIcs() {
    var iso = jDate.value;
    var text = ics(iso);
    var rangeErr = dateRangeError(iso);
    if ((text && text.error) || rangeErr) { setResult(datesOut, esc(rangeErr || text.error) + '<br>' + HONESTY); return; }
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
      setResult(datesOut, 'Calendar file downloaded — 3 reminders: general booking (08:00), Tatkal AC (10:00), Tatkal non-AC (11:00).<br>' + DATES_SRC + '<br>' + HONESTY);
    } catch (e) {
      setResult(datesOut, 'Could not build the calendar file in this browser — copy the booking times above instead.<br>' + HONESTY);
    }
  }
  if (jDate) jDate.addEventListener('input', datesCalc);
  byId('trvtDatesCalc').addEventListener('click', datesCalc);
  byId('trvtDatesIcs').addEventListener('click', downloadIcs);

  /* ---- 3. berth finder (live on input + button) ---- */
  var bNo = byId('trvtBerthNo'), bClass = byId('trvtBerthClass'),
      bOut = byId('trvtBerthResult'), bBay = byId('trvtBerthBay');
  function drawBay(cls, bay, inBay) {
    var mod = cls === '2A' ? 6 : 8;
    var labels = mod === 8 ? ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'] : ['LB', 'UB', 'LB', 'UB', 'SL', 'SU'];
    var html = '';
    for (var i = 1; i <= mod; i++) {
      var hit = i === inBay;
      html += '<span class="trvt-cell' + (hit ? ' is-hit' : '') + '">' + ((bay - 1) * mod + i) + ' ' + labels[i - 1] + '</span>';
    }
    bBay.innerHTML = html;
  }
  function berthCalc() {
    var res = berth(bNo.value === '' ? NaN : Number(bNo.value), bClass.value);
    if (res.error) {
      bBay.innerHTML = '';
      setResult(bOut, esc(res.error) + '<br>' + HONESTY);
      return;
    }
    drawBay(bClass.value, res.bay, res.inBay);
    var html = 'Berth <strong>' + esc(bNo.value) + '</strong> in ' + esc(bClass.value) + ': <strong>' + esc(res.type) + '</strong> — berth ' + res.inBay + ' of bay ' + res.bay + '.';
    if (res.note) html += '<br><em>' + esc(res.note) + '</em>';
    html += '<br>Bay layout is indicative — the final allocation is on your ticket.<br>' + HONESTY;
    setResult(bOut, html);
  }
  [bNo, bClass].forEach(function (el) {
    if (el) el.addEventListener('input', berthCalc);
  });
  byId('trvtBerthGo').addEventListener('click', berthCalc);

  /* ---- 4. chart time estimator (live on time input + button) ---- */
  var depTime = byId('trvtDepTime'), chartOut = byId('trvtChartResult');
  function chartCalc() {
    var res = chart(depTime.value);
    if (res.error) { setResult(chartOut, esc(res.error) + '<br>' + HONESTY); return; }
    setResult(chartOut,
      '<strong>' + esc(res.firstLabel) + '</strong><br>' +
      'Second chart: by <strong>' + esc(res.second) + '</strong> ' + (res.secondWhen === 'previous day' ? 'the previous day' : '(same day)') + ' — 30 minutes before departure.<br>' +
      esc(res.note) + '<br>' + HONESTY);
  }
  if (depTime) depTime.addEventListener('input', chartCalc);
  byId('trvtChartGo').addEventListener('click', chartCalc);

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
      setResult(smsOut, 'Opens your SMS app with <strong>' + esc(smsMsg) + '</strong> to 139.<br>' + HONESTY);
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
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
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
        setResult(smsOut, 'Enter a valid ' + (smsLen() === 10 ? '10-digit PNR' : '5-digit train number') + ' first.<br>' + HONESTY);
        return;
      }
      var done = function () { setResult(smsOut, 'Copied <strong>' + esc(smsMsg) + '</strong> to the clipboard — paste it into a message to 139.<br>' + HONESTY); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(smsMsg).then(done, function () {
          setResult(smsOut, (legacyCopy(smsMsg) ? 'Copied <strong>' + esc(smsMsg) + '</strong> to the clipboard.' : 'Copy failed — long-press the code “' + esc(smsMsg) + '” above to copy it manually.') + '<br>' + HONESTY);
        });
      } else {
        setResult(smsOut, (legacyCopy(smsMsg) ? 'Copied <strong>' + esc(smsMsg) + '</strong> to the clipboard.' : 'Copy failed — long-press the code “' + esc(smsMsg) + '” above to copy it manually.') + '<br>' + HONESTY);
      }
    });
  }

  /* ---- 7. TDR eligibility checker (chips + travelled radios) ---- */
  var chips = Array.prototype.slice.call(root.querySelectorAll('#trvtTdrReason .trvt-chip')),
      travelledRadios = Array.prototype.slice.call(root.querySelectorAll('input[name="trvtTdrTravelled"]')),
      tdrOut = byId('trvtTdrResult');
  var TDR_SRC = 'File online via IRCTC (TDR filing) or at a reservation counter.';
  var tdrReason = null;
  function travelled() {
    var sel = travelledRadios.filter(function (r) { return r.checked; })[0];
    return sel ? sel.value === 'yes' : null;
  }
  function tdrCalc() {
    if (!tdrReason) { clearResult(tdrOut); return; }
    var res = tdr(tdrReason, travelled());
    if (res.error) { setResult(tdrOut, esc(res.error) + '<br>' + HONESTY); return; }
    setResult(tdrOut,
      '<strong>' + esc(res.verdict) + '</strong><br>' +
      'Deadline: ' + esc(res.deadline) + '<br>' +
      esc(res.note) + '<br>' + TDR_SRC + '<br>' + HONESTY);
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
})();
