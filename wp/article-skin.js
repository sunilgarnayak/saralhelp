/* SaralHelp article skin JS — D "Fluent Cards" port. TOC scroll-spy + count + progress fill,
 * the shell-height variable the sticky rail offsets from, and the mobile (<=900px) TOC drawer:
 * a floating "Contents" trigger + left off-canvas drawer + scrim, with focus trap, Esc, scroll
 * lock and focus return (CSS: .has-tocdrawer in article-skin.css). Without JS the TOC stays an
 * inline card after the answer. UPSC dialog/MCQ interactivity stays owned by news-rewrite.v2.js. */
(() => {
  const art = document.querySelector(".sh-article-art");
  if (!art) return;
  const root = document.documentElement;

  // Sticky rail offset: height of the site masthead only when it actually floats (fixed/sticky).
  // .sh-lg-header is the live floating header on article pages (sticky, ~82px).
  const mast = document.querySelector(".sh-lg-header, .sh-masthead, #masthead, header.site-header");
  const setShell = () => {
    let h = 0;
    if (mast) {
      const pos = getComputedStyle(mast).position;
      if (pos === "fixed" || pos === "sticky") h = mast.offsetHeight;
    }
    // Set on both scopes: the skin's token block declares --sha-shell-h on .sh-article-art, which
    // would override an <html>-level value for everything inside the article.
    root.style.setProperty("--sha-shell-h", h + "px");
    art.style.setProperty("--sha-shell-h", h + "px");
  };
  setShell();
  window.addEventListener("resize", setShell, { passive: true });
  if ("ResizeObserver" in window && mast) { try { new ResizeObserver(setShell).observe(mast); } catch (e) {} }

  const toc = art.querySelector(".sha-toc");
  if (!toc) return;
  const links = [...toc.querySelectorAll(".sha-toc__link")];
  const secs = links.map((a) => document.getElementById(a.getAttribute("href").slice(1)));
  const now = toc.querySelector(".sha-toc__now");
  const fill = toc.querySelector(".sha-toc__fill");
  if (!links.length) return;
  const pad = (n) => String(n).padStart(2, "0");
  const total = pad(links.length);

  let btnNow = null;
  let raf = 0;
  const update = () => {
    raf = 0;
    const probe = (parseFloat(getComputedStyle(root).getPropertyValue("--sha-shell-h")) || 0) + 120;
    let idx = 0;
    secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= probe) idx = i; });
    if (window.innerHeight + window.scrollY >= root.scrollHeight - 4) idx = secs.length - 1;
    links.forEach((a, i) => {
      const on = i === idx;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    });
    if (now) now.textContent = pad(idx + 1);
    if (btnNow) btnNow.textContent = pad(idx + 1) + " / " + total;
    if (fill) fill.style.transform = "scaleX(" + ((idx + 1) / secs.length).toFixed(4) + ")";
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();

  /* ---------- mobile TOC drawer (<=900px) ---------- */
  const mq = window.matchMedia("(max-width: 900px)");
  const head = toc.querySelector(".sha-toc__head");
  if (!head) return;
  toc.id = toc.id || "sha-toc";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sha-tocbtn";
  btn.setAttribute("aria-controls", toc.id);
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<span>Contents</span><span class="sha-tocbtn__now" aria-hidden="true"></span>';
  btnNow = btn.querySelector(".sha-tocbtn__now");

  const close = document.createElement("button");
  close.type = "button";
  close.className = "sha-toc__close";
  close.textContent = "Close";
  head.appendChild(close);

  const scrim = document.createElement("div");
  scrim.className = "sha-tocscrim";
  scrim.setAttribute("aria-hidden", "true");

  (art.querySelector(".sha-wrap") || art).append(btn, scrim);
  art.classList.add("has-tocdrawer");
  update();

  let isOpen = false;
  const tocTitle = toc.querySelector(".sha-toc__title");
  if (tocTitle && !tocTitle.id) tocTitle.id = "sha-toc-title";
  const setOpen = (on) => {
    if (on === isOpen || (on && !mq.matches)) return;
    isOpen = on;
    art.classList.toggle("is-toc-open", on);
    root.classList.toggle("sha-drawer-lock", on);
    btn.setAttribute("aria-expanded", String(on));
    if (on) {
      toc.setAttribute("role", "dialog");
      toc.setAttribute("aria-modal", "true");
      if (tocTitle && tocTitle.id) toc.setAttribute("aria-labelledby", tocTitle.id);
      close.focus({ preventScroll: true });
    } else {
      toc.removeAttribute("role");
      toc.removeAttribute("aria-modal");
      toc.removeAttribute("aria-labelledby");
    }
  };
  const dismiss = () => { setOpen(false); btn.focus({ preventScroll: true }); };

  btn.addEventListener("click", () => setOpen(true));
  close.addEventListener("click", dismiss);
  scrim.addEventListener("click", dismiss);
  links.forEach((a) => a.addEventListener("click", () => {
    if (!isOpen) return;
    const target = document.getElementById((a.getAttribute("href") || "").slice(1));
    setOpen(false);
    if (target) {
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  }));
  document.addEventListener("keydown", (e) => {
    if (!isOpen) return;
    if (e.key === "Escape") { e.preventDefault(); dismiss(); return; }
    if (e.key !== "Tab") return;
    const f = [close, ...links];
    const first = f[0];
    const last = f[f.length - 1];
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); first.focus(); }
  });
  const onMq = () => {
    if (mq.matches) return;
    if (isOpen) { setOpen(false); if (btn.offsetParent) btn.focus({ preventScroll: true }); }   // widening the window closes the drawer: hand focus back
  };
  if (mq.addEventListener) mq.addEventListener("change", onMq);
  else if (mq.addListener) mq.addListener(onMq);
})();
