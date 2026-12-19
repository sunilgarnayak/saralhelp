/* SaralHelp article skin v1 JS — D "Fluent Cards" port. TOC scroll-spy + count + progress fill,
 * and the shell-height variable the sticky rail offsets from. No other behaviour: UPSC dialog/MCQ
 * interactivity stays owned by news-rewrite.v2.js, theme toggling by the site. */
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
    if (now) now.textContent = String(idx + 1).padStart(2, "0");
    if (fill) fill.style.transform = "scaleX(" + ((idx + 1) / secs.length).toFixed(4) + ")";
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
})();
