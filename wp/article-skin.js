/* SaralHelp article skin JS v8 (D-074 + FAQ shell 2026-12-23) — TOC scroll-spy + progress fill, shell-height token,
 * mobile (<=900px) left TOC drawer, and desktop (>900px) scroll-morph pills for the paired
 * Contents / Key Takeaways row (direction logic mirrors wp/news-scroll-morph.js: ON_AT 280,
 * OFF_UP 120, STEP 8). Panels open as disclosures (aria-expanded/controls); outside click and
 * Esc close them. Without JS both panels stay inline. UPSC dialog/MCQ interactivity stays owned
 * by news-rewrite.js. */
(() => {
  const art = document.querySelector(".sh-article-art");
  if (!art) return;
  const root = document.documentElement;

  // Sticky offset: height of the site masthead only when it actually floats (fixed/sticky).
  const mast = document.querySelector(".sh-lg-header, .sh-masthead, #masthead, header.site-header");
  const shellH = () => parseFloat(getComputedStyle(art).getPropertyValue("--sha-shell-h")) || 0;
  const setShell = () => {
    let h = 0;
    if (mast) {
      const pos = getComputedStyle(mast).position;
      if (pos === "fixed" || pos === "sticky") h = mast.offsetHeight;
    }
    root.style.setProperty("--sha-shell-h", h + "px");
    art.style.setProperty("--sha-shell-h", h + "px");
  };
  setShell();
  window.addEventListener("resize", setShell, { passive: true });
  if ("ResizeObserver" in window && mast) { try { new ResizeObserver(setShell).observe(mast); } catch (e) {} }

  const toc = art.querySelector(".sha-toc");
  if (!toc) return;
  const links = [...toc.querySelectorAll(".sha-toc__link")];
  if (!links.length) return;
  const secs = links.map((a) => document.getElementById((a.getAttribute("href") || "").slice(1)));
  const now = toc.querySelector(".sha-toc__now");
  const fill = toc.querySelector(".sha-toc__fill");
  const pad = (n) => String(n).padStart(2, "0");
  const total = pad(links.length);

  let pillNow = null;
  let raf = 0;
  const update = () => {
    raf = 0;
    const probe = shellH() + 120;
    let idx = 0;
    secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= probe) idx = i; });
    if (window.innerHeight + window.scrollY >= root.scrollHeight - 4) idx = secs.length - 1;
    links.forEach((a, i) => {
      const on = i === idx;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    });
    if (now) now.textContent = pad(idx + 1);
    if (pillNow) pillNow.textContent = pad(idx + 1) + " / " + total;
    if (fill) fill.style.transform = "scaleX(" + ((idx + 1) / secs.length).toFixed(4) + ")";
  };
  const onScrollSpy = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener("scroll", onScrollSpy, { passive: true });
  window.addEventListener("resize", onScrollSpy, { passive: true });

  /* ---------- mobile TOC drawer (<=900px) ---------- */
  const mqMobile = window.matchMedia("(max-width: 900px)");
  const head = toc.querySelector(".sha-toc__head");
  toc.id = toc.id || "sha-toc";
  let btn = null;
  let closeBtn = null;
  let scrim = null;
  let drawerOpen = false;
  let tocTitle = toc.querySelector(".sha-toc__title");
  if (tocTitle && !tocTitle.id) tocTitle.id = "sha-toc-title";

  if (head) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sha-tocbtn";
    btn.setAttribute("aria-controls", toc.id);
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<span>Contents</span><span class="sha-tocbtn__now" aria-hidden="true"></span>';

    closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "sha-toc__close";
    closeBtn.textContent = "Close";
    head.appendChild(closeBtn);

    scrim = document.createElement("div");
    scrim.className = "sha-tocscrim";
    scrim.setAttribute("aria-hidden", "true");
    (art.querySelector(".sha-wrap") || art).append(btn, scrim);
    art.classList.add("has-tocdrawer");
    if (mqMobile.matches) art.classList.add("is-tocbtn-visible");

    const setDrawer = (on) => {
      if (on === drawerOpen || (on && !mqMobile.matches)) return;
      drawerOpen = on;
      art.classList.toggle("is-toc-open", on);
      root.classList.toggle("sha-drawer-lock", on);
      btn.setAttribute("aria-expanded", String(on));
      if (on) {
        toc.setAttribute("role", "dialog");
        toc.setAttribute("aria-modal", "true");
        if (tocTitle && tocTitle.id) toc.setAttribute("aria-labelledby", tocTitle.id);
        closeBtn.focus({ preventScroll: true });
      } else {
        toc.removeAttribute("role");
        toc.removeAttribute("aria-modal");
        toc.removeAttribute("aria-labelledby");
      }
    };
    const dismissDrawer = (returnFocus) => {
      if (!drawerOpen) return;
      setDrawer(false);
      if (returnFocus && btn) btn.focus({ preventScroll: true });
    };
    btn.addEventListener("click", () => setDrawer(true));
    closeBtn.addEventListener("click", () => dismissDrawer(true));
    scrim.addEventListener("click", () => dismissDrawer(true));
    links.forEach((a) => a.addEventListener("click", () => {
      if (!drawerOpen) return;
      const target = document.getElementById((a.getAttribute("href") || "").slice(1));
      setDrawer(false);
      if (target) {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    }));
    document.addEventListener("keydown", (e) => {
      if (!drawerOpen) return;
      if (e.key === "Escape") { e.preventDefault(); dismissDrawer(true); return; }
      if (e.key !== "Tab") return;
      const f = [closeBtn, ...links];
      const first = f[0];
      const last = f[f.length - 1];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); first.focus(); }
    });
    const onMqMobile = () => {
      if (mqMobile.matches) return;
      if (drawerOpen) dismissDrawer(true);
    };
    if (mqMobile.addEventListener) mqMobile.addEventListener("change", onMqMobile);
    else if (mqMobile.addListener) mqMobile.addListener(onMqMobile);
  }

  /* ---------- desktop scroll-morph pills + disclosure panels (>900px) ---------- */
  const mqDesktop = window.matchMedia("(min-width: 901px)");
  const duo = art.querySelector(".sha-duo");
  if (duo) {
    const escHtml = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const escapes = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    const morph = document.createElement("div");
    morph.className = "sha-morph";
    const tocItems = links.map((a) => `<li><a href="${escapes(a.getAttribute("href") || "")}">${escHtml((a.textContent || "").trim())}</a></li>`).join("");
    const takes = [...art.querySelectorAll(".sha-take li")].map((li) => (li.textContent || "").trim()).filter(Boolean);
    morph.innerHTML =
      `<div class="sha-morph__slot sha-morph__slot--toc">` +
        `<button type="button" class="sha-morph__pill" data-morph="toc" aria-expanded="false" aria-controls="sha-morph-toc">` +
          `<span class="sha-morph__icon" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M4 5h12M4 10h12M4 15h8"/></svg></span>` +
          `<span>Contents</span><span class="sha-morph__meta" data-morph-now></span>` +
          `<span class="sha-morph__chev" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M5 12.5 10 7.5l5 5"/></svg></span>` +
        `</button>` +
        `<div class="sha-morph__panel" id="sha-morph-toc" hidden><p class="sha-morph__panel-title">In this story</p><ol class="sha-morph__toc">${tocItems}</ol></div>` +
      `</div>` +
      `<div class="sha-morph__slot sha-morph__slot--take">` +
        `<button type="button" class="sha-morph__pill" data-morph="take" aria-expanded="false" aria-controls="sha-morph-take">` +
          `<span class="sha-morph__icon" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M10 3.5a4.5 4.5 0 0 0-2.6 8.17c.5.37.85.93.95 1.58h3.3c.1-.65.45-1.21.95-1.58A4.5 4.5 0 0 0 10 3.5ZM8.4 15.5h3.2M9 17.5h2"/></svg></span>` +
          `<span>Key takeaways</span><span class="sha-morph__meta">${takes.length}</span>` +
          `<span class="sha-morph__chev" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M5 12.5 10 7.5l5 5"/></svg></span>` +
        `</button>` +
        `<div class="sha-morph__panel" id="sha-morph-take" hidden><p class="sha-morph__panel-title">Key takeaways</p><ul class="sha-morph__take">${takes.map((t) => `<li>${escHtml(t)}</li>`).join("")}</ul></div>` +
      `</div>`;
    art.appendChild(morph);
    pillNow = morph.querySelector("[data-morph-now]");

    const pills = [...morph.querySelectorAll(".sha-morph__pill")];
    let openKind = null;
    const panelFor = (pill) => document.getElementById(pill.getAttribute("aria-controls"));
    const closePanels = (returnFocus) => {
      if (!openKind) return;
      const prev = pills.find((p) => p.dataset.morph === openKind);
      pills.forEach((p) => { p.setAttribute("aria-expanded", "false"); const pn = panelFor(p); if (pn) pn.hidden = true; });
      openKind = null;
      if (returnFocus && prev) prev.focus({ preventScroll: true });
    };
    const openPanel = (pill) => {
      const kind = pill.dataset.morph;
      if (openKind === kind) { closePanels(false); return; }
      closePanels(false);
      openKind = kind;
      pill.setAttribute("aria-expanded", "true");
      const pn = panelFor(pill);
      if (pn) pn.hidden = false;
    };
    morph.addEventListener("click", (e) => {
      const pill = e.target.closest(".sha-morph__pill");
      if (pill) { openPanel(pill); return; }
      const link = e.target.closest(".sha-morph__toc a");
      if (link) {
        const target = document.getElementById((link.getAttribute("href") || "").slice(1));
        closePanels(false);
        if (target) { target.setAttribute("tabindex", "-1"); target.focus({ preventScroll: true }); }
      }
    });
    document.addEventListener("click", (e) => {
      if (openKind && !morph.contains(e.target)) closePanels(false);
    });
    document.addEventListener("keydown", (e) => {
      if (openKind && e.key === "Escape") { e.preventDefault(); closePanels(true); }
    });

    // Scroll morph (same direction/hysteresis model as /news/ category bar, wp/news-scroll-morph.js).
    const ON_AT = 280;
    const OFF_UP = 120;
    const STEP = 8;
    let compact = false;
    let dir = "down";
    let peak = window.scrollY;
    let lastY = window.scrollY;
    let ticking = false;
    const duoOut = () => duo.getBoundingClientRect().bottom <= shellH() + 8;
    const setCompact = (on) => {
      if (compact === on) return;
      compact = on;
      art.classList.toggle("is-duo-compact", on);
      if (!on) closePanels(false);
    };
    const onScroll = () => {
      ticking = false;
      const y = window.scrollY;
      if (y > lastY + STEP) dir = "down";
      else if (y < lastY - STEP) dir = "up";
      lastY = y;
      // Mobile TOC pill only appears once the inline Contents row has scrolled away.
const showBtn = !mqDesktop.matches && y > ON_AT && duoOut();
art.classList.toggle("is-tocbtn-visible", showBtn);
if (!mqDesktop.matches) { art.classList.add("is-tocbtn-visible"); if (compact) setCompact(false); return; }
      if (!compact) {
        if (dir === "down" && y > ON_AT && duoOut()) { peak = y; setCompact(true); }
        return;
      }
      if (y > peak) peak = y;
      if (dir === "up" && y < peak - OFF_UP) { setCompact(false); return; }
      if (!duoOut()) setCompact(false);
    };
    const queueScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
    window.addEventListener("scroll", queueScroll, { passive: true });
    window.addEventListener("resize", () => { setShell(); queueScroll(); }, { passive: true });
    window.addEventListener("hashchange", queueScroll);
    const onMqDesktop = () => {
      if (mqDesktop.matches) return;
      closePanels(false);
      setCompact(false);
    };
    if (mqDesktop.addEventListener) mqDesktop.addEventListener("change", onMqDesktop);
    else if (mqDesktop.addListener) mqDesktop.addListener(onMqDesktop);
    if (mqDesktop.matches && window.scrollY > ON_AT && duoOut()) { compact = true; peak = window.scrollY; art.classList.add("is-duo-compact"); }
if (!mqDesktop.matches) art.classList.add("is-tocbtn-visible");
  }

  /* ---------- FAQ shell: category tabs, search, single-open accordion ---------- */
  const faqCard = art.querySelector(".sha-faqcard");
  const faqSearch = faqCard && faqCard.querySelector(".sha-faqsearch");
  const faqsRoot = faqCard && faqCard.querySelector(".sha-faqs");
  const faqItems = faqsRoot ? [...faqsRoot.querySelectorAll(".sh-faq-item")] : [];
  if (faqCard && faqSearch && faqItems.length) {
    const faqTabs = [...faqCard.querySelectorAll(".sha-faqtab")];
    const faqTitle = faqCard.querySelector(".sha-faqtitle");
    const faqEmpty = faqCard.querySelector(".sha-faqempty");
    const faqEmptyQ = faqEmpty && faqEmpty.querySelector("span");
    const faqClear = faqEmpty && faqEmpty.querySelector(".sha-faqclear");
    const baseTitle = faqTitle ? faqTitle.textContent : "";
    let activeTab = Math.max(0, faqTabs.findIndex((t) => t.getAttribute("aria-selected") === "true"));
    let query = "";

    const apply = (opts) => {
      const q = query.trim().toLowerCase();
      const searching = q.length > 0;
      const tabCount = faqTabs.length;
      faqTabs.forEach((tab, i) => {
        tab.setAttribute("aria-selected", String(!searching && i === activeTab));
        tab.tabIndex = i === activeTab ? 0 : -1;
      });
      const activeCat = tabCount ? (faqTabs[activeTab].getAttribute("data-faqcat") || "*") : "*";
      let visible = 0;
      faqItems.forEach((d) => {
        const inCat = !tabCount || searching || activeCat === "*" || (d.getAttribute("data-faqcat") || "") === activeCat;
        let match = true;
        if (searching) {
          const sum = d.querySelector("summary");
          const ans = d.querySelector("p");
          match = (((sum && sum.textContent) || "") + " " + ((ans && ans.textContent) || "")).toLowerCase().includes(q);
        }
        const show = inCat && match;
        d.hidden = !show;
        if (!show && d.open) d.open = false;
        if (show) visible++;
      });
      if (faqEmpty) {
        faqEmpty.hidden = visible > 0;
        if (faqEmptyQ) faqEmptyQ.textContent = query.trim();
      }
      if (faqTitle) faqTitle.textContent = searching ? "Search results (" + visible + ")" : baseTitle;
      if (tabCount) {
        if (searching) faqsRoot.removeAttribute("aria-labelledby");
        else faqsRoot.setAttribute("aria-labelledby", faqTabs[activeTab].id);
      }
      if (opts && opts.openFirst && visible > 0 && !faqItems.some((d) => !d.hidden && d.open)) {
        const first = faqItems.find((d) => !d.hidden);
        if (first) first.open = true;
      }
    };

    const selectTab = (i) => {
      activeTab = i;
      query = "";
      faqSearch.value = "";
      apply({ openFirst: true });
    };
    faqTabs.forEach((tab, i) => {
      tab.addEventListener("click", () => selectTab(i));
      tab.addEventListener("keydown", (e) => {
        let next = -1;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (i + 1) % faqTabs.length;
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (i - 1 + faqTabs.length) % faqTabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = faqTabs.length - 1;
        if (next < 0) return;
        e.preventDefault();
        selectTab(next);
        faqTabs[next].focus();
      });
    });
    faqSearch.addEventListener("input", () => { query = faqSearch.value; apply(); });
    if (faqClear) faqClear.addEventListener("click", () => {
      query = "";
      faqSearch.value = "";
      faqSearch.focus();
      apply({ openFirst: true });
    });
    faqItems.forEach((d) => {
      d.addEventListener("toggle", () => {
        if (!d.open) return;
        faqItems.forEach((o) => { if (o !== d && o.open) o.open = false; });
      });
    });
    faqCard.classList.add("is-faqjs");
    apply({ openFirst: true });
  }

  update();
})();
