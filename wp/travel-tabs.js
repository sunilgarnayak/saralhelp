/* SaralHelp /travel/ desk tabs (travel-tabs.v2.js)
   One chip = one desk. Only the chosen desk's sections are rendered; Train never reveals
   the Flight, Bus, Find Routes or Destinations panels by scrolling. A desk is any section
   whose id matches a chip's hash, plus the extra panels listed in EXTRA (the train tools
   dashboard belongs to Train). A chip with no section on the page yet is hidden instead of
   pointing at someone else's desk, and it comes back automatically once that section ships.
   Every desk stays in the HTML and keeps a real URL (/travel/#bus), so links, bookmarks and
   crawlers still reach it. */
(function () {
  'use strict';

  var EXTRA = { '#train': ['rail-tools'] };   // panels that belong to a desk without their own chip

  var chips = [].slice.call(document.querySelectorAll('.sh-track .sh-cat'));
  if (!chips.length) return;

  var hideList = [];
  function hide(chip) { hideList.push(chip); }

  var desks = [];      // [{ href, panels: [element], chip: element }]
  var taken = {};
  chips.forEach(function (chip) {
    var href = chip.getAttribute('href') || '';
    /* one chip = one desk: a chip whose section is missing, or that points at a desk another
       chip already owns (e.g. Destinations still wired to #train), is hidden - never a
       second door into someone else's desk */
    if (href.charAt(0) !== '#') return;   // real page links (news categories) are not desks
    if (taken[href]) { hide(chip); return; }
    var panel = document.getElementById(href.slice(1));
    var panels = panel ? [panel] : [];
    (EXTRA[href] || []).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && panels.indexOf(el) < 0) panels.push(el);
    });
    if (!panels.length) { hide(chip); return; }   // nothing on this page for this chip yet
    taken[href] = true;
    desks.push({ href: href, panels: panels, chip: chip });
  });
  if (desks.length < 2) return;   // not the tabbed travel page
  hideList.forEach(function (c) { c.hidden = true; c.style.display = 'none'; });   // .sh-cat sets display, which beats the hidden attribute
  chips = chips.filter(function (c) { return !c.hidden; });

  var owner = {};
  var all = [];
  desks.forEach(function (d) {
    d.panels.forEach(function (el) {
      if (owner[el.id]) return;
      owner[el.id] = d.href;
      all.push(el);
    });
  });

  var style = document.createElement('style');
  style.textContent = all.map(function (el) { return '#' + el.id + '[data-desk="off"]'; }).join(',') + '{display:none !important}';
  document.head.appendChild(style);

  var reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function deskFor(hash) {
    var id = String(hash || '').replace('#', '');
    if (owner[id]) return owner[id];
    for (var i = 0; i < desks.length; i++) if (desks[i].href === '#' + id) return desks[i].href;
    return desks[0].href;
  }

  function show(hash, scroll) {
    var href = deskFor(hash);
    all.forEach(function (el) { el.setAttribute('data-desk', owner[el.id] === href ? 'on' : 'off'); });
    chips.forEach(function (c) {
      var on = c.getAttribute('href') === href;
      c.classList.toggle('is-active', on);
      if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    });
    var first = null;
    desks.forEach(function (d) { if (d.href === href && !first) first = d.panels[0]; });
    if (scroll && first) first.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    /* a map or anything that measured itself while hidden needs a nudge once it is shown */
    window.dispatchEvent(new Event('resize'));
  }

  chips.forEach(function (c) {
    var href = c.getAttribute('href');
    if (!href || href.charAt(0) !== '#') return;
    c.addEventListener('click', function (e) {
      e.preventDefault();
      show(href, true);
      try { history.replaceState(null, '', href); } catch (err) {}
    });
  });

  addEventListener('hashchange', function () { show(location.hash, true); });
  show(location.hash, false);
  addEventListener('load', function () { show(location.hash, false); });
})();
