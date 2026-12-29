/* SaralHelp sky header — mounts the 6-desk liquid glass menu (port of "Liquid Glass Tab
   Bar" by @floodesign, 21st.dev, extended from three desks to six) into the liquid-glass
   header capsule's #shPrimaryNav, adds the sky theme switch over the [data-sh-theme]
   button, and injects a glass footer card above the block-template footer.
   Contract (same as the meniscus nav this replaces): keeps #shPrimaryNav + .v1-left /
   .v1-actions ids/classes; waits for liquid-glass.js to fill the nav first.
   Rollback: mu-plugin enqueues meniscus-nav.v2.* instead. */
(function () {
  "use strict";

  var BASE = "https://saralhelp.com";
  /* Pillar order matches the .nv-item links liquid-glass.js builds (same desk order the
     meniscus nav used). Accents tint the resting glyphs; the active desk lifts into the
     lens white. Icons: simple filled glyphs sized for the capsule scale. */
  var ITEMS = [
    { key: "news", label: "News", href: BASE + "/news/", accent: "#4FA6DC" },
    { key: "local", label: "Local", href: BASE + "/local/", accent: "#39A0E0" },
    { key: "finance", label: "Finance", href: BASE + "/finance/", accent: "#9B8BDA" },
    { key: "schemes", label: "Schemes", href: BASE + "/schemes/", accent: "#55A873" },
    { key: "education", label: "Education", href: BASE + "/education/", accent: "#EE8DB4" },
    { key: "travel", label: "Travel", href: BASE + "/travel/", accent: "#C6C92B" }
  ];
  var ICONS = {
    news: '<path fill-rule="evenodd" d="M22 8H50A14 14 0 0 1 64 22V54A14 14 0 0 1 50 68H22A14 14 0 0 1 8 54V22A14 14 0 0 1 22 8ZM18 24H44V34H18ZM18 42H54V50H18Z"/>',
    local: '<path fill-rule="evenodd" d="M36 6a22 22 0 0 1 22 22c0 16-22 38-22 38S14 44 14 28A22 22 0 0 1 36 6Zm0 30a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z"/>',
    finance: '<path d="M12 38H26V64H12ZM29 20H43V64H29ZM46 30H60V64H46Z"/>',
    schemes: '<path fill-rule="evenodd" d="M24 6H42L58 22V62A6 6 0 0 1 52 68H24A6 6 0 0 1 18 62V12A6 6 0 0 1 24 6ZM24 34H46V40H24ZM24 48H46V54H24Z"/>',
    education: '<path d="M36 10 68 28 36 46 4 28ZM19 36v14c0 7 8 11 17 11s17-4 17-11V36l-17 9-17-9Z"/>',
    travel: '<path d="M64 8 6 31l21 8 8 25 11-15 16 8 2-49Z"/>'
  };
  var ICON_W = 104; /* stage px; scales with the pill */

  /* 6-desk gravity tables derived for the wider pill (stage 1920x1080; pill left 140,
     width 1650; items every 270px; neighbours ease outward ~12/24px for the label). */
  var B6 = [290, 560, 830, 1100, 1370, 1640];
  var S = B6.map(function (cx, n) {
    return { lens: cx, x: B6.map(function (v, j) {
      return v + (j < n ? -1 : j > n ? 1 : 0) * 12 * Math.min(Math.abs(j - n), 2);
    }) };
  });
  var PL = 140;

  function themeDark() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  /* ---------- sky toggle into the capsule's action cluster ---------- */
  function mountSky() {
    var actions = document.querySelector(".v1-actions");
    var old = actions && actions.querySelector("[data-sh-theme]");
    if (!actions || !old || actions.querySelector(".sky")) { return true; }
    var sw = document.createElement("button");
    sw.type = "button";
    sw.className = "sky";
    sw.id = "shSkyToggle";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-checked", String(themeDark()));
    sw.setAttribute("aria-label", "Dark theme");
    sw.innerHTML =
      '<span class="sky-stars" aria-hidden="true"></span>' +
      '<span class="sky-cloud c1" aria-hidden="true"></span>' +
      '<span class="sky-cloud c2" aria-hidden="true"></span>' +
      '<span class="sky-sun" aria-hidden="true"></span>';
    old.insertAdjacentElement("beforebegin", sw);
    old.style.display = "none";
    function sync() { sw.setAttribute("aria-checked", String(themeDark())); }
    sw.addEventListener("click", function () { old.click(); });
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
    sync();
    return true;
  }

  /* ---------- glass footer card above the WP template-part footer ---------- */
  function mountFooter() {
    if (document.querySelector(".sh-gfoot")) { return true; }
    var foot = document.querySelector("footer.wp-block-template-part");
    if (!foot) { return false; }
    var sec = document.createElement("section");
    sec.className = "sh-gfoot";
    sec.setAttribute("aria-label", "About SaralHelp");
    function link(slug, label) { return '<a href="' + BASE + "/" + slug + '/">' + label + "</a>"; }
    sec.innerHTML =
      '<div class="shf-card">' +
      '<div class="shf-left">' +
      '<div class="shf-brand"><img src="' + BASE + '/media/site/logo-mark.v2.webp" width="26" height="26" alt=""> SaralHelp</div>' +
      '<h2 class="shf-title">Six desks. One calm place.</h2>' +
      '<p class="shf-tag">Live news, finance, local services, travel, education and government schemes — checked against the source and dated.</p>' +
      '<div class="shf-pill">© 2026 SaralHelp</div>' +
      "</div>" +
      '<div class="shf-right">' +
      '<nav class="shf-panel" aria-label="Footer">' +
      "<div><h3>Explore</h3>" + link("news", "News") + link("finance", "Finance") + link("local", "Local") + "</div>" +
      "<div><h3>Desks</h3>" + link("travel", "Travel") + link("education", "Education") + link("schemes", "Schemes") + "</div>" +
      '<div><h3>The idea</h3><span>Plain words</span><span>Checked sources</span><span>Dated updates</span></div>' +
      "</nav>" +
      '<div class="shf-pill shf-care"><span class="shf-dot" aria-hidden="true"></span> Checked at the source.</div>' +
      "</div></div>";
    foot.insertAdjacentElement("beforebegin", sec);
    return true;
  }

  /* ---------- the six-desk liquid glass pill (floodesign port, 1:1 mechanics) ---------- */
  function mount6(nav) {
    var stage = document.createElement("div");
    stage.className = "lgt";
    var inner =
      '<div class="pill"></div>' +
      '<div class="lens"><div class="clip">' +
      '<div class="glass"></div>' +
      '<div class="refr"><div class="wing t"></div><div class="body"></div><div class="wing b"></div></div>' +
      '<div class="band t"></div><div class="band b"></div>' +
      '<div class="refr refr2"><div class="lc"><div class="fr t"></div><div class="fr b"></div><div class="glow"></div></div></div>' +
      "</div></div>";
    for (var i = 0; i < ITEMS.length; i++) {
      var it = ITEMS[i];
      inner +=
        '<a class="item' + (it.key === activeKey() ? " on" : "") + '" data-desk="' + it.key + '" href="' + it.href + '" aria-label="' + it.label + ' desk">' +
        '<svg class="ic" viewBox="0 0 72 72" width="' + ICON_W + '" aria-hidden="true">' + ICONS[it.key] + "</svg>" +
        '<span class="lbl">' + it.label + "</span></a>";
    }
    inner += '<div class="rim"></div>';
    stage.innerHTML = inner;

    var dock = document.createElement("div");
    dock.className = "sh-dock";
    dock.appendChild(stage);
    nav.innerHTML = "";
    nav.classList.add("sh-host");
    nav.appendChild(dock);

    var lens = stage.querySelector(".lens"), rim = stage.querySelector(".rim");
    var refrs = stage.querySelectorAll(".refr"), lc = stage.querySelector(".lc");
    var els = Array.prototype.slice.call(stage.querySelectorAll(".item"));
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cur = { lens: S[0].lens, x: S[0].x.slice() }, raf = 0;

    function paint() {
      var L = cur.lens - 245;
      lens.style.left = rim.style.left = L + "px";
      lens.style.setProperty("--L", L + "px");
      refrs[0].style.left = refrs[1].style.left = (PL - L) + "px";
      lc.style.left = (L - PL) + "px";
      els.forEach(function (el, j) { el.style.left = cur.x[j] + "px"; });
    }
    function fit() {
      var k = Math.max(0.10, Math.min(0.19, (nav.clientWidth - 10) / 1800, (nav.clientHeight - 8) / 300));
      stage.style.transform = "scale(" + k + ") translate(-50%,-50%)";
    }
    if (window.ResizeObserver) { new ResizeObserver(fit).observe(nav); }
    window.addEventListener("resize", fit);
    fit(); paint();

    /* damped spring, same constants as the original component (~14% overshoot) */
    var z = 0.53, wn = 11.1, wd = wn * Math.sqrt(1 - z * z), kz = z / Math.sqrt(1 - z * z);
    function sp(t) { return t <= 0 ? 0 : 1 - Math.exp(-z * wn * t) * (Math.cos(wd * t) + kz * Math.sin(wd * t)); }
    els.forEach(function (el, n) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        els.forEach(function (o, j) { o.classList.toggle("on", j === n); });
        var href = el.href;
        var from = { lens: cur.lens, x: cur.x.slice() }, to = S[n];
        cancelAnimationFrame(raf);
        if (reduce) { cur = { lens: to.lens, x: to.x.slice() }; paint(); window.location.href = href; return; }
        var t0 = performance.now();
        (function tick(now) {
          var t = (now - t0) / 1000, p = t > 1.2 ? 1 : sp(t);
          cur = { lens: from.lens + (to.lens - from.lens) * p, x: from.x.map(function (v, j) { return v + (to.x[j] - v) * p; }) };
          paint();
          if (p < 1) { raf = requestAnimationFrame(tick); }
        })(t0);
        window.setTimeout(function () { window.location.href = href; }, 330);
      });
    });
  }

  /* Which desk is this page? Same path mapping as the meniscus nav ("/" reads as News). */
  function activeKey() {
    var path = location.pathname.replace(/\/+$/, "") || "/";
    for (var i = 0; i < ITEMS.length; i++) {
      var p = ITEMS[i].href.replace(BASE, "").replace(/\/+$/, "");
      if (path === p) { return ITEMS[i].key; }
    }
    return path === "/" ? "news" : null;
  }

  /* liquid-glass.js fills #shPrimaryNav first; wait for it (give up after ~4s and take
     over an empty nav), then mount the menu, sky toggle and footer card. The footer's
     template part can lag a tick behind, so the auxiliary mounts retry on a timer. */
  var tries = 0;
  (function step() {
    var nav = document.getElementById("shPrimaryNav");
    if (nav && (nav.childNodes.length || tries >= 80)) {
      try { mount6(nav); } catch (err) { /* the label nav stays if anything fails */ }
      var attempted = 0;
      (function aux() {
        attempted++;
        var okSky = false, okFoot = false;
        try { okSky = mountSky(); okFoot = mountFooter(); } catch (err) { /* retry */ }
        if ((!okSky || !okFoot) && attempted < 15) { window.setTimeout(aux, 1500); }
      })();
      return;
    }
    if (++tries <= 80) { setTimeout(step, 50); }
  })();
})();
