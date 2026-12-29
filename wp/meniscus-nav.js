/* SaralHelp Meniscus header nav — vanilla port of "Meniscus — Liquid Bottom Navigation Bar"
   (a free piece by Code and Chill, codeandchill.store; original React component saved at
   components/ui/meniscus-liquid-tab-bar.tsx). Mounted as the liquid-glass header's primary
   menu (replaces the .nv-item label links liquid-glass.js builds into #shPrimaryNav).

   Port of meniscus-liquid-tab-bar.tsx: the bar's top edge is a liquid surface and the current
   item is a bead the surface dips beneath. The dip is one parametric socket cut into a single
   SVG path that leans into the direction of travel and stretches with speed; one critically
   damped spring drives it (no overshoot). The bead can be dragged along the bar.

   Adaptations for a page menu (everything else is 1:1):
   - items are real links (the six pillars, liquid-glass.js order) instead of tabs: keyboard
     arrows move a roving focus and preview the bead, Enter/click navigates natively, the
     current page carries aria-current="page" (no tab roles without tabpanels);
   - drag is a scrub: it snaps the bead to the nearest desk and does not navigate;
   - light/dark follows html[data-theme] (CSS vars + JS-painted SVG stops);
   - hidden <= 900px like the old label nav (the drawer keeps handling phones). */
(function () {
  "use strict";

  var BASE = "https://saralhelp.com";
  var ITEMS = [
    { key: "news", label: "News", href: BASE + "/news/", accent: "#ff5d5d",
      icon: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>' },
    { key: "local", label: "Local", href: BASE + "/local/", accent: "#ff8a3d",
      icon: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>' },
    { key: "finance", label: "Finance", href: BASE + "/finance/", accent: "#f5a524",
      icon: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>' },
    { key: "schemes", label: "Schemes", href: BASE + "/schemes/", accent: "#14b8a6",
      icon: '<path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m3 15 2 2 4-4"/>' },
    { key: "education", label: "Education", href: BASE + "/education/", accent: "#38a5f8",
      icon: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-4"/>' },
    { key: "travel", label: "Travel", href: BASE + "/travel/", accent: "#7c6cf0",
      icon: '<path d="M21.5 3.5 3 10.7l6.7 2.6L12.3 20l9.2-16.5Z"/><path d="M9.7 13.3 21.5 3.5"/>' }
  ];

  /* Palettes from the component's PALETTE map (light plate tinted to stay readable on the
     glass capsule; dark keeps the component's values). */
  var LIGHT = { plateHi: "#ffffff", plateLo: "#e9edf5" };
  var DARK = { plateHi: "#1b1529", plateLo: "#0c0814", rimHi: 0.6, rimLo: 0.06 };

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  /* Half-width of a socket built from a shoulder of radius s tangent to the top edge and a
     bowl of radius rb centred at (·, by): external tangency. */
  var reach = function (s, rb, by) { return Math.sqrt(Math.max((s + rb) * (s + rb) - (s - by) * (s - by), 1)); };

  var hexRgb = function (s) {
    var h = s.trim().replace("#", "");
    var n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  var mixRgb = function (a, b, t) {
    return Math.round(a[0] + (b[0] - a[0]) * t) + " " + Math.round(a[1] + (b[1] - a[1]) * t) + " " +
      Math.round(a[2] + (b[2] - a[2]) * t);
  };

  /* One closed path. Along the top edge the flat run is interrupted by a socket of three
     tangent arcs: a convex shoulder down, a concave bowl that wraps the bead, and a shoulder
     back up. The two shoulder radii are independent; that is where the liquid lives. */
  function socketPath(g, bx, rb, sL, sR) {
    var W = g.W, H = g.H, R = g.R, by = 0;
    var n = function (v) { return v.toFixed(2); };
    var wing = function (s, side) {
      var L = s + rb;
      var sx = bx + side * reach(s, rb, by);
      return { sx: sx, tx: sx + ((bx - sx) / L) * s, ty: s + ((by - s) / L) * s };
    };
    var A = wing(sL, -1), B = wing(sR, 1);
    var a0 = Math.atan2(A.ty - by, A.tx - bx), a1 = Math.atan2(B.ty - by, B.tx - bx);
    var sweep = ((a0 - a1) * 180) / Math.PI;
    while (sweep < 0) sweep += 360;
    var large = sweep > 180 ? 1 : 0;
    return (
      "M0 " + n(R) + "A" + n(R) + " " + n(R) + " 0 0 1 " + n(R) + " 0" +
      "L" + n(clamp(A.sx, R, W - R)) + " 0" +
      "A" + n(sL) + " " + n(sL) + " 0 0 1 " + n(A.tx) + " " + n(A.ty) +
      "A" + n(rb) + " " + n(rb) + " 0 " + large + " 0 " + n(B.tx) + " " + n(B.ty) +
      "A" + n(sR) + " " + n(sR) + " 0 0 1 " + n(clamp(B.sx, R, W - R)) + " 0" +
      "L" + n(W - R) + " 0A" + n(R) + " " + n(R) + " 0 0 1 " + n(W) + " " + n(R) +
      "L" + n(W) + " " + n(H - R) + "A" + n(R) + " " + n(R) + " 0 0 1 " + n(W - R) + " " + n(H) +
      "L" + n(R) + " " + n(H) + "A" + n(R) + " " + n(R) + " 0 0 1 0 " + n(H - R) + "Z"
    );
  }

  /* Which desk is this page? Same mapping as liquid-glass.js ("/" reads as News). */
  var path = location.pathname.replace(/\/+$/, "") || "/";
  var activeKey = null;
  ITEMS.forEach(function (it) {
    var p = it.href.replace(BASE, "").replace(/\/+$/, "");
    if (path === p) activeKey = it.key;
  });
  if (path === "/") activeKey = "news";
  var beadIdx = 0;
  ITEMS.forEach(function (it, i) { if (it.key === activeKey) beadIdx = i; });

  function reduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function mount(nav) {
    /* Mutable animation state lives outside the DOM: the spring runs on rAF. */
    var geo = { W: 0, H: 0, R: 17, D: 56, RB: 34, S: 12, slots: [], span: 80 };
    var sim = { x: 0, v: 0, target: 0, dragging: false, raf: 0, last: 0 };
    var drag = { pid: -1, startX: 0, suppress: false };
    var STIFFNESS = 140, LIQUID = 1;
    var accents = ITEMS.map(function (it) { return hexRgb(it.accent); });
    var curI = beadIdx; // roving focus / bead home

    var uid = "mn" + Math.random().toString(36).slice(2, 8);
    nav.classList.add("mn-host");
    nav.innerHTML = "";

    var dock = document.createElement("div");
    dock.className = "mn-dock";
    dock.innerHTML =
      '<span class="mn-under" aria-hidden="true"></span>' +
      '<svg class="mn-plate" aria-hidden="true" focusable="false" preserveAspectRatio="none">' +
      "<defs>" +
      '<linearGradient id="' + uid + 'p" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0"/><stop offset="1"/></linearGradient>' +
      '<linearGradient id="' + uid + 'r" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0"/><stop offset="1"/></linearGradient>' +
      "</defs>" +
      '<path class="mn-path" fill="url(#' + uid + 'p)" stroke="url(#' + uid + 'r)" stroke-width="1"/>' +
      "</svg>" +
      '<span class="mn-bead" aria-hidden="true"></span>';
    var pathEl = dock.querySelector(".mn-path");
    var svg = dock.querySelector(".mn-plate");
    var bead = dock.querySelector(".mn-bead");
    var stops = dock.querySelectorAll("linearGradient stop");
    var stHi = stops[0], stLo = stops[1], rHi = stops[2], rLo = stops[3];

    /* Theme: the plate/rim stops are attributes (safe everywhere); the rest is CSS vars.
       Light rim is a cool ink hairline (white-on-white glass would hide the socket edge);
       dark keeps the component's white rim. */
    function paintChrome() {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      var p = dark ? DARK : LIGHT;
      stHi.setAttribute("stop-color", p.plateHi);
      stLo.setAttribute("stop-color", p.plateLo);
      rHi.setAttribute("stop-color", dark ? "#ffffff" : "#35415c");
      rHi.setAttribute("stop-opacity", dark ? p.rimHi : 0.16);
      rLo.setAttribute("stop-color", dark ? "#ffffff" : "#35415c");
      rLo.setAttribute("stop-opacity", dark ? p.rimLo : 0.02);
    }
    paintChrome();
    if (window.MutationObserver) {
      new MutationObserver(paintChrome).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }

    var row = document.createElement("div");
    row.className = "mn-row";
    var items = ITEMS.map(function (it, i) {
      var a = document.createElement("a");
      a.className = "mn-item";
      a.href = it.href;
      a.style.setProperty("--mn-accent", it.accent);
      a.tabIndex = -1;
      a.innerHTML =
        '<svg class="mn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + it.icon + "</svg>" +
        '<span class="mn-label">' + it.label + "</span>";
      if (i === beadIdx) a.setAttribute("aria-current", "page");
      row.appendChild(a);
      return a;
    });
    dock.appendChild(row);
    nav.appendChild(dock);

    function syncTabIndex() {
      items.forEach(function (el, i) { el.tabIndex = i === curI ? 0 : -1; });
    }
    syncTabIndex();

    function paint() {
      if (!geo.slots.length) return;
      /* q = signed speed, -1..1. The trailing shoulder draws out long, the leading one
         tightens, so the socket smears behind the weight in it. */
      var q = clamp(sim.v / 1100, -1, 1) * (sim.dragging ? 0.5 : 1) * LIQUID;
      var mag = Math.abs(q);
      var sL = clamp(geo.S * (1 + 0.06 * mag + 0.4 * q), geo.S * 0.55, geo.S * 2.1);
      var sR = clamp(geo.S * (1 + 0.06 * mag - 0.4 * q), geo.S * 0.55, geo.S * 2.1);
      pathEl.setAttribute("d", socketPath(geo, sim.x, geo.RB, sL, sR));
      /* Volume-preserving squash along the travel. */
      var sx = 1 + 0.06 * Math.min(mag, 1);
      bead.style.transform = "translate3d(" + sim.x.toFixed(2) + "px,0,0) scale(" + sx.toFixed(3) + "," + (1 / sx).toFixed(3) + ")";
      /* Icons rise into the bead as it passes over them. */
      var near = 0, nd = Infinity;
      geo.slots.forEach(function (slot, i) {
        var dx = Math.abs(sim.x - slot);
        if (dx < nd) { nd = dx; near = i; }
        items[i].style.setProperty("--mn-t", smooth(clamp(1 - dx / (geo.span * 0.55), 0, 1)).toFixed(3));
      });
      var side = sim.x >= geo.slots[near] ? 1 : -1;
      var other = clamp(near + side, 0, geo.slots.length - 1);
      var t = other === near ? 0 : clamp(Math.abs(sim.x - geo.slots[near]) / geo.span, 0, 1);
      dock.style.setProperty("--mn-glow", mixRgb(accents[near], accents[other], t));
    }

    function loop(now) {
      sim.raf = 0;
      var dt = Math.min((now - sim.last) / 1000, 1 / 30);
      sim.last = now;
      /* Critically damped (zeta = 1): it arrives without overshoot or wobble. */
      var K = sim.dragging ? 900 : STIFFNESS;
      var C = 2 * Math.sqrt(K);
      var step = dt;
      while (step > 0) {
        var h = Math.min(step, 1 / 240);
        sim.v += (-K * (sim.x - sim.target) - C * sim.v) * h;
        sim.x += sim.v * h;
        step -= h;
      }
      if (Math.abs(sim.x - sim.target) > 0.05 || Math.abs(sim.v) > 0.6 || sim.dragging) {
        paint();
        sim.raf = requestAnimationFrame(loop);
      } else {
        sim.x = sim.target;
        sim.v = 0;
        paint();
      }
    }
    function run() {
      if (sim.raf) return;
      sim.last = performance.now();
      sim.raf = requestAnimationFrame(loop);
    }
    function jumpTo(to, animate) {
      sim.target = to;
      if (!animate || (reduced() && !sim.dragging)) {
        sim.x = to;
        sim.v = 0;
        paint();
        return;
      }
      run();
    }

    /* Every dimension is derived from the measured bar. */
    function measure() {
      var r = dock.getBoundingClientRect();
      var W = Math.round(r.width), H = Math.round(r.height);
      if (W < 40 || H < 30) return false;
      geo.slots = items.map(function (t) {
        var b = t.getBoundingClientRect();
        return b.left - r.left + b.width / 2;
      });
      geo.span = geo.slots.length > 1 ? geo.slots[1] - geo.slots[0] : W;
      geo.W = W;
      geo.H = H;
      geo.R = clamp(H * 0.2, 13, 20);
      var D = Math.min(H * 0.68, geo.span * 0.78);
      var room = geo.slots[0] - geo.R - 6;
      for (var k = 0; k < 3; k++) {
        var hw = reach(D * 0.22, D / 2 + 6, 0);
        if (hw <= room) break;
        D *= room / hw;
      }
      geo.D = Math.max(Math.round(D), 30);
      geo.S = geo.D * 0.22;
      geo.RB = geo.D / 2 + 6;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      dock.style.setProperty("--mn-bead", geo.D + "px");
      dock.style.setProperty("--mn-rise", (H / 2).toFixed(1) + "px");
      dock.style.setProperty("--mn-r", geo.R.toFixed(1) + "px");
      return true;
    }

    function layout() {
      if (!measure()) return;
      if (sim.raf) cancelAnimationFrame(sim.raf);
      sim.raf = 0;
      sim.x = sim.target = geo.slots[curI];
      sim.v = 0;
      paint();
      dock.classList.add("is-ready");
    }
    if ("ResizeObserver" in window) new ResizeObserver(layout).observe(dock);
    else addEventListener("resize", layout);
    layout();

    /* Keyboard: roving focus (arrows/Home/End preview the bead), links navigate on Enter. */
    row.addEventListener("keydown", function (e) {
      var step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 :
        e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      var next = null;
      if (step) next = (curI + step + ITEMS.length) % ITEMS.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = ITEMS.length - 1;
      else return; // Enter/Space activate the link natively
      e.preventDefault();
      curI = next;
      syncTabIndex();
      items[next].focus();
      jumpTo(geo.slots[next], true);
    });
    row.addEventListener("focusin", function (e) {
      var i = items.indexOf(e.target);
      if (i < 0 || i === curI) return;
      curI = i;
      syncTabIndex();
      jumpTo(geo.slots[i], true);
    });

    /* Click: navigation is native; a drag release must not also navigate. */
    row.addEventListener("click", function (e) {
      if (drag.suppress) { e.preventDefault(); }
    });

    /* Drag the bead: the surface follows the finger and snaps on release. */
    dock.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      drag.pid = e.pointerId;
      drag.startX = e.clientX;
    });
    dock.addEventListener("pointermove", function (e) {
      if (e.pointerId !== drag.pid) return;
      if (!sim.dragging && Math.abs(e.clientX - drag.startX) < 7) return;
      if (!sim.dragging) {
        sim.dragging = true;
        drag.suppress = true;
        row.setAttribute("data-dragging", "");
        dock.setPointerCapture(drag.pid);
      }
      e.preventDefault();
      sim.target = clamp(e.clientX - dock.getBoundingClientRect().left, geo.slots[0], geo.slots[geo.slots.length - 1]);
      run();
    });
    function release(e) {
      if (e.pointerId !== drag.pid) return;
      drag.pid = -1;
      if (!sim.dragging) return;
      sim.dragging = false;
      row.removeAttribute("data-dragging");
      var near = 0, nd = Infinity;
      geo.slots.forEach(function (slot, i) {
        var dist = Math.abs(sim.target - slot);
        if (dist < nd) { nd = dist; near = i; }
      });
      curI = near;
      syncTabIndex();
      jumpTo(geo.slots[near], true);
      setTimeout(function () { drag.suppress = false; }, 0);
    }
    dock.addEventListener("pointerup", release);
    dock.addEventListener("pointercancel", release);
  }

  /* liquid-glass.js fills #shPrimaryNav with the label links first; wait for that (or give
     up waiting after ~4s and take over an empty nav), then swap the menu. */
  var tries = 0;
  (function boot() {
    var nav = document.getElementById("shPrimaryNav");
    if (nav && (nav.childNodes.length || tries >= 80)) {
      try { mount(nav); } catch (err) { /* keep the old label nav on any failure */ }
      return;
    }
    if (++tries <= 80) setTimeout(boot, 50);
  })();
})();
