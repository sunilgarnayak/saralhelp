/* Dashboard 3 — Credit Cards studio: 3D card fan carousel, Spend-to-Reward optimizer, filterable grid,
   slide-over detail drawer, 3-card compare modal. Source: wp/dash-cards.js. R2: media/site/dash-cards.vN.js.
   v9: the Featured-cards rail is replaced by a full-bleed dark FAN CAROUSEL (5 visible real cards on an
   infinite arc; drag / click-side / arrow keys / horizontal wheel; details panel with real fee, lounge
   and forex pills + a Full terms button that opens the existing v7 modal). Card faces reuse the real
   ccArt brand colours/images. Dark display case in both site themes; reduced motion = instant reposition.
   v10: static AURORA band in the house hero palette (blue/teal glows on near-black) that dissolves into
   the page at the band's top and bottom edges (mask fade, no animation); card art is transparent-keyed
   (cards/v3 keys) so cards float directly on the aurora — white display-case shells removed; fan cards
   enlarged (352px desktop).
   v11: band edges are crisp (mask fade removed — it mixed dark into the white page as grey mud).
   v12: FAQ ported to the Bank Directory's glass FAQ shell (sidebar category tabs + search + animated
   accordion, dfq-* classes with cc-namespaced ids so both dashboards mount on page 17); FAQ_QA text +
   FAQPage JSON-LD untouched — categories and search are presentation only.
   v7: card detail opens as a CENTERED modal (C.openModal + modalShell) with a 2-col grid:
   fees as colourful tiles, effective reward-rate bar block next to the rewards donut,
   who-should alerts left, facts dl right; disclaimer in the shell foot. Scoped CSS in
   #sh-cc-css (same .dir-* classes the bank-directory dossier injects).
   v6: compare-modal PDF rebuilt on the shared SHCore PDF chrome (pdfOpen/pdfSection/pdfTable/pdfLine/pdfFoot).
   v4: fee math per CA method (18% GST on fees, spend-threshold waiver check), effective-return output strip,
   sort select (net value / lowest fee / most lounges / lowest forex), zero-forex filter pill, fee-waived badges,
   Chart.js reward-breakdown donut in the detail drawer, compare winner highlight + PDF export,
   visible statutory-style FAQ + WebApplication/FAQPage + CreditCard ItemList JSON-LD (mirrors rendered text). */
(function (root) {
  'use strict';
  var doc = root.document;
  // Scoped modal-pop styles — shared with dash-directory's dossier (aurora-banking.css is an owner file).
  if (doc.head && !doc.getElementById('sh-cc-css')) {
    var ccCss = doc.createElement('style');
    ccCss.id = 'sh-cc-css';
    ccCss.textContent =
      '.dir-grid{display:grid;grid-template-columns:1fr;gap:16px}' +
      '@media(min-width:760px){.dir-grid{grid-template-columns:1fr 1fr;align-items:start}}' +
      '.dir-tiles{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px}' +
      '.dir-tile{border-radius:12px;padding:9px 12px;border:1px solid var(--ab-border)}' +
      '.dir-tile span{display:block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--ab-muted);margin-bottom:2px}' +
      '.dir-tile b{font-size:13px;font-weight:700;line-height:1.3;word-break:break-word}' +
      '.dir-bar{display:grid;grid-template-columns:minmax(72px,96px) 1fr 58px;gap:8px;align-items:center;margin-bottom:8px}' +
      '.dir-bar-l{font-size:12px;color:var(--ab-muted)}' +
      '.dir-bar-t{height:10px;border-radius:6px;background:var(--ab-indigo-soft);overflow:hidden;display:block}' +
      '.dir-bar-t i{display:block;height:100%;border-radius:6px}' +
      '.dir-bar b{font-size:12px;text-align:right}' +
      '.dir-bars{margin-bottom:12px}' +
      '.ab-modal-panel .ab-cc-scene{max-width:380px;margin-inline:auto}' +
      /* v11 fan: full-bleed STATIC aurora band (house hero palette) with crisp edges — the v10 mask
         fade mixed dark into the white page as grey mud; card art floats directly on it (no shells) */
      '.cc-fan-band{position:relative;width:100vw;margin-left:calc(50% - 50vw);padding:88px 24px 72px;overflow:hidden;color:var(--ab-text,#0f172a);background:none}' +
      '.cc-fan-band::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;' +
      'background:radial-gradient(42% 68% at 12% 10%,rgba(56,189,248,.22) 0%,transparent 62%),' +
      'radial-gradient(38% 58% at 50% 2%,rgba(52,211,153,.14) 0%,transparent 62%),' +
      'radial-gradient(44% 70% at 88% 14%,rgba(167,139,250,.22) 0%,transparent 62%),' +
      'radial-gradient(46% 70% at 78% 94%,rgba(244,114,182,.13) 0%,transparent 64%),' +
      'radial-gradient(40% 60% at 14% 92%,rgba(56,189,248,.11) 0%,transparent 60%),' +
      'radial-gradient(640px 360px at 50% 38%,rgba(125,170,255,.16),transparent 70%);' +
      '-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 84px,#000 calc(100% - 84px),transparent 100%);' +
      'mask-image:linear-gradient(180deg,transparent 0,#000 84px,#000 calc(100% - 84px),transparent 100%)}' +
      'html[data-theme="dark"] .cc-fan-band{color:#e8edf4}' +
      'html[data-theme="dark"] .cc-fan-band::before{background:' +
      'radial-gradient(42% 68% at 12% 10%,rgba(56,189,248,.15) 0%,transparent 62%),' +
      'radial-gradient(44% 70% at 88% 14%,rgba(139,92,246,.17) 0%,transparent 62%),' +
      'radial-gradient(46% 70% at 78% 94%,rgba(244,114,182,.10) 0%,transparent 64%),' +
      'radial-gradient(640px 360px at 50% 38%,var(--cc-fan-glow,rgba(91,155,255,.16)),transparent 70%)}' +
      '.cc-fan-head{position:relative;z-index:1;display:flex;justify-content:center;align-items:baseline;gap:12px;max-width:1160px;margin:0 auto 4px}' +
      '.ab .cc-fan-band .cc-fan-title{margin:0;font-size:18px;font-weight:800;color:var(--ab-text,#0f172a)}' +
      'html[data-theme="dark"] .ab .cc-fan-band .cc-fan-title{color:#f4f7fb}' +
      '.cc-fan-stage{position:relative;height:clamp(264px,32vw,404px);display:flex;align-items:center;justify-content:center;perspective:1400px;cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none}' +
      '.cc-fan-stage:active{cursor:grabbing}' +
      '.cc-fan-stage{--cc-fan-w:352px;--cc-fan-x1:204px;--cc-fan-x2:368px;--cc-fan-xo:472px}' +
      '.cc-fan-card{position:absolute;width:var(--cc-fan-w);border:0;background:none;padding:0;margin:0;cursor:pointer;transform-origin:center 140%;will-change:transform,opacity,filter;' +
      'transition:transform .7s cubic-bezier(.22,1,.36,1),opacity .7s cubic-bezier(.22,1,.36,1),filter .7s cubic-bezier(.22,1,.36,1)}' +
      '.cc-fan-card .ab-cc{width:100%;border:0;background:transparent;box-shadow:none}' +
      '.cc-fan-card .ab-cc.has-img{background:transparent}' +
      '.cc-fan-card .ab-cc-img{background:transparent;filter:drop-shadow(0 18px 22px rgba(15,23,42,.20))}' +
      'html[data-theme="dark"] .cc-fan-card .ab-cc-img{filter:drop-shadow(0 20px 24px rgba(0,0,0,.48))}' +
      /* v10 art is transparent-keyed: no dark img backing anywhere; grid/drawer float on the shell gradient */
      '.ab-cc.has-img .ab-cc-img{background:transparent}' +
      '.cc-fan-card.pos-0{z-index:50;opacity:1;filter:brightness(1) saturate(1.06);transform:translateY(-22px) scale(1.1)}' +
      '.cc-fan-card.pos-0 .ab-cc-img{filter:drop-shadow(0 26px 34px rgba(15,23,42,.28))}' +
      'html[data-theme="dark"] .cc-fan-card.pos-0 .ab-cc-img{filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}' +
      '.cc-fan-card.pos-neg-1{z-index:35;opacity:.86;filter:brightness(.84) saturate(.92);transform:translateX(calc(-1*var(--cc-fan-x1))) translateY(12px) rotate(-11deg) scale(.92)}' +
      '.cc-fan-card.pos-pos-1{z-index:35;opacity:.86;filter:brightness(.84) saturate(.92);transform:translateX(var(--cc-fan-x1)) translateY(12px) rotate(11deg) scale(.92)}' +
      '.cc-fan-card.pos-neg-2{z-index:20;opacity:.56;filter:brightness(.68) saturate(.8);transform:translateX(calc(-1*var(--cc-fan-x2))) translateY(56px) rotate(-22deg) scale(.76)}' +
      '.cc-fan-card.pos-pos-2{z-index:20;opacity:.56;filter:brightness(.68) saturate(.8);transform:translateX(var(--cc-fan-x2)) translateY(56px) rotate(22deg) scale(.76)}' +
      '.cc-fan-card.pos-hidden-left{z-index:5;opacity:0;filter:brightness(.4);transform:translateX(calc(-1*var(--cc-fan-xo))) translateY(115px) rotate(-32deg) scale(.6);pointer-events:none}' +
      '.cc-fan-card.pos-hidden-right{z-index:5;opacity:0;filter:brightness(.4);transform:translateX(var(--cc-fan-xo)) translateY(115px) rotate(32deg) scale(.6);pointer-events:none}' +
      '.cc-fan-card.pos-neg-1:hover,.cc-fan-card.pos-pos-1:hover{opacity:.96;filter:brightness(.96) saturate(1)}' +
      '.cc-fan-card.pos-neg-2:hover,.cc-fan-card.pos-pos-2:hover{opacity:.78;filter:brightness(.82) saturate(.9)}' +
      '.cc-fan-card:focus-visible{outline:2px solid var(--ab-indigo,#4f46e5);outline-offset:4px;border-radius:18px}' +
      '.cc-fan-card img{pointer-events:none;-webkit-user-drag:none}' +
      '.cc-fan-details{position:relative;z-index:1;text-align:center;margin-top:16px;min-height:128px;transition:opacity .28s ease,transform .32s cubic-bezier(.22,1,.36,1)}' +
      '.cc-fan-details.is-switching{opacity:0;transform:translateY(8px)}' +
      '.cc-fan-cat{display:block;font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--ab-muted,#64748b)}' +
      'html[data-theme="dark"] .cc-fan-cat{color:rgba(232,237,244,.72)}' +
      '.cc-fan-name{display:block;font-size:clamp(20px,2.6vw,28px);font-weight:800;letter-spacing:-.01em;margin:6px 0 10px;color:var(--ab-text,#0f172a)}' +
      'html[data-theme="dark"] .cc-fan-name{color:#fff}' +
      '.cc-fan-pills{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-bottom:12px}' +
      '.cc-fan-pill{font-size:12.5px;font-weight:600;color:#1e293b;background:rgba(255,255,255,.66);border:1px solid rgba(15,23,42,.08);-webkit-backdrop-filter:blur(8px) saturate(1.4);backdrop-filter:blur(8px) saturate(1.4);padding:6px 14px;border-radius:999px}' +
      'html[data-theme="dark"] .cc-fan-pill{color:#eef2f8;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.16)}' +
      '.cc-fan-terms{background:rgba(255,255,255,.78);border:1px solid rgba(15,23,42,.12);color:#0f172a;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
      'html[data-theme="dark"] .cc-fan-terms{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.2);color:#fff}' +
      '.cc-fan-terms:hover{background:#fff}' +
      'html[data-theme="dark"] .cc-fan-terms:hover{background:rgba(255,255,255,.2)}' +
      '@media (max-width:1080px){.cc-fan-stage{--cc-fan-w:300px;--cc-fan-x1:172px;--cc-fan-x2:312px;--cc-fan-xo:408px;height:clamp(250px,34vw,344px)}}' +
      '@media (max-width:760px){.cc-fan-stage{--cc-fan-w:248px;--cc-fan-x1:117px;--cc-fan-x2:200px;--cc-fan-xo:286px;height:288px}}' +
      '@media (max-width:480px){.cc-fan-stage{--cc-fan-w:216px;--cc-fan-x1:85px;--cc-fan-x2:146px;--cc-fan-xo:222px;height:252px}}' +
      '@media (prefers-reduced-motion: reduce){.cc-fan-card,.cc-fan-details{transition:none}}';
    doc.head.appendChild(ccCss);
  }
  // v13 Spend-to-reward optimizer (owner-supplied design): summary, presets, sliders + inline amounts,
  // #1 spotlight and the vertical depth carousel. Scoped #ccOpt so the shared aurora-banking sheet is untouched.
  if (doc.head && !doc.getElementById('sh-cc-opt-css')) {
    var ccOptCss = doc.createElement('style');
    ccOptCss.id = 'sh-cc-opt-css';
    ccOptCss.textContent = "#ccOpt{--ccg-surface:#FFFFFF;--ccg-surface-hi:#FDFDFF;--ccg-subtle:#F6F7FC;--ccg-control:rgba(79,70,229,.08);--ccg-hero:#FFFFFF;--ccg-hero-hi:#FFFFFF;--ccg-border:rgba(15,23,42,.07);--ccg-border-hi:rgba(15,23,42,.12);--ccg-well-border:rgba(15,23,42,.07);--ccg-shadow:0 1px 2px rgba(15,23,42,.06),0 18px 36px -28px rgba(15,23,42,.5);--ccg-shadow-hi:0 1px 2px rgba(15,23,42,.07),0 22px 42px -26px rgba(15,23,42,.55);--ccg-ink-soft:rgba(15,23,42,.08);--ccg-pos:var(--ab-indigo);--ccg-pos-soft:rgba(79,70,229,.09);--ccg-pos-border:rgba(79,70,229,.18);position:relative;isolation:isolate}\nhtml[data-theme=\"dark\"] #ccOpt{--ccg-surface:#16233C;--ccg-surface-hi:#1B2A47;--ccg-subtle:rgba(255,255,255,.06);--ccg-control:rgba(129,140,248,.14);--ccg-hero:#16233C;--ccg-hero-hi:#1F2E4C;--ccg-border:rgba(255,255,255,.08);--ccg-border-hi:rgba(255,255,255,.14);--ccg-well-border:rgba(255,255,255,.09);--ccg-shadow:0 1px 2px rgba(0,0,0,.3),0 16px 32px -24px rgba(0,0,0,.9);--ccg-shadow-hi:0 1px 2px rgba(0,0,0,.35),0 18px 34px -22px rgba(0,0,0,.95);--ccg-ink-soft:rgba(255,255,255,.1);--ccg-pos:#A5B4FC;--ccg-pos-soft:rgba(129,140,248,.14);--ccg-pos-border:rgba(129,140,248,.26)}\n#ccOpt.cc-opt-card{padding:0}\n#ccOpt .cc-opt-head{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding-bottom:14px;margin-bottom:18px;border-bottom:1px solid var(--ccg-ink-soft)}\n#ccOpt .cc-opt-count::before{content:\"\";width:7px;height:7px;border-radius:50%;background:var(--ab-indigo);flex:none}\n#ccOpt .cc-opt-panel{position:relative;isolation:isolate;padding:16px}\n#ccOpt::before{content:\"\";position:absolute;top:0;bottom:0;left:50%;width:100vw;transform:translateX(-50%);z-index:0;pointer-events:none;background-color:#E6EEF9;background-image:radial-gradient(circle at 1.1px 1.1px,rgba(30,58,138,.32) 1.1px,transparent 1.5px);background-size:22px 22px;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 170px,#000 calc(100% - 130px),transparent 100%);mask-image:linear-gradient(180deg,transparent 0,#000 170px,#000 calc(100% - 130px),transparent 100%)}\nhtml[data-theme=\"dark\"] #ccOpt::before{background-color:#0E1729;background-image:radial-gradient(circle at 1.1px 1.1px,rgba(148,163,184,.32) 1.1px,transparent 1.5px)}\n#ccOpt .cc-opt-grid{position:relative;z-index:2;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px;align-items:stretch}\n#ccOpt .cc-opt-left{position:relative;grid-column:span 5/span 5;display:flex;flex-direction:column;min-width:0;padding:18px;border:1px solid var(--ccg-border);border-radius:18px;background:var(--ccg-surface);box-shadow:var(--ccg-shadow);transition:background-color .22s var(--ab-ease),box-shadow .22s var(--ab-ease),border-color .22s var(--ab-ease)}\n#ccOpt .cc-opt-left::after,#ccOpt .cc-opt-hero::after,#ccOpt .cc-opt-stats::after,#ccOpt .cc-opt-shot::after{content:\"\";position:absolute;top:0;left:16px;right:16px;height:2px;border-radius:999px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--ab-indigo) 55%,transparent),transparent);opacity:.75;pointer-events:none}\n#ccOpt .cc-opt-left:hover,#ccOpt .cc-opt-shot:hover{background:var(--ccg-surface-hi);box-shadow:var(--ccg-shadow-hi);border-color:var(--ccg-border-hi)}\n#ccOpt .cc-opt-right{grid-column:span 7/span 7;display:flex;flex-direction:column;gap:16px;min-width:0}\n#ccOpt .cc-opt-bento{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px;align-items:stretch}\n#ccOpt .cc-opt-eyebrow{display:block;font-size:10.5px;font-weight:600;letter-spacing:.045em;text-transform:uppercase;color:var(--ab-muted)}\n#ccOpt .cc-opt-kpi{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding-bottom:16px;margin-bottom:16px;border-bottom:1px solid var(--ccg-ink-soft)}\n#ccOpt .cc-opt-kpi>div+div{padding-left:14px;border-left:1px solid var(--ccg-ink-soft)}\n#ccOpt .cc-opt-kpi b{display:block;margin-top:3px;font-size:26px;font-weight:600;letter-spacing:-.03em;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--ab-text)}\n#ccOpt .cc-opt-kpi b.is-accent{color:var(--ab-indigo)}\n#ccOpt .cc-opt-seg{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:4px;margin-bottom:18px;border-radius:999px;background:var(--ccg-control);user-select:none;-webkit-user-select:none}\n#ccOpt .cc-opt-glider{position:absolute;top:4px;left:4px;bottom:4px;width:calc((100% - 8px)/3);border-radius:999px;background:var(--ccg-hero-hi);box-shadow:inset 0 1px 0 rgba(255,255,255,1),0 2px 8px rgba(15,23,42,.1);pointer-events:none;transition:transform .36s var(--ab-ease),opacity .18s ease}\n#ccOpt .cc-opt-seg[data-i=\"1\"] .cc-opt-glider{transform:translateX(100%)}\n#ccOpt .cc-opt-seg[data-i=\"2\"] .cc-opt-glider{transform:translateX(200%)}\n#ccOpt .cc-opt-seg[data-i=\"-1\"] .cc-opt-glider{opacity:0}\n#ccOpt .cc-opt-preset{position:relative;appearance:none;border:0;background:transparent;padding:7px 6px;border-radius:999px;font:500 12px/1.3 var(--ab-sans);color:var(--ab-muted);cursor:pointer;white-space:nowrap;font-variant-numeric:tabular-nums;transition:color .18s ease,font-weight .18s ease}\n#ccOpt .cc-opt-preset:hover{color:var(--ab-text)}\n#ccOpt .cc-opt-preset.is-active{color:var(--ab-text);font-weight:700}\n#ccOpt .cc-opt-preset:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:-2px}\n#ccOpt .cc-opt-sliders{display:flex;flex-direction:column;gap:16px;flex:1;justify-content:space-between}\n#ccOpt .cc-opt-field{min-width:0}\n#ccOpt .cc-opt-field-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}\n#ccOpt .cc-opt-field-lab{min-width:0}\n#ccOpt .cc-opt-field-lab label{display:block;font-size:13px;font-weight:600;line-height:1.3;color:var(--ab-text)}\n#ccOpt .cc-opt-helper{display:block;font-size:11px;line-height:1.35;margin-top:2px;color:var(--ab-muted)}\n#ccOpt .cc-opt-amt{display:inline-flex;align-items:center;gap:3px;flex:none;padding:4px 9px;border:1px solid var(--ccg-well-border);border-radius:10px;background:var(--ccg-subtle);box-shadow:inset 0 1px 2px rgba(15,23,42,.04);color:var(--ab-muted);font-size:11.5px;font-weight:600;transition:border-color .16s ease,box-shadow .16s ease,background-color .16s ease}\n#ccOpt .cc-opt-amt:focus-within{border-color:var(--ab-indigo);background:var(--ccg-hero-hi);box-shadow:0 0 0 3px var(--ab-indigo-soft)}\n#ccOpt .cc-opt-num{width:62px;border:0;outline:0;background:transparent;text-align:right;font:600 12.5px/1.3 var(--ab-sans);font-variant-numeric:tabular-nums;color:var(--ab-text);padding:0}\n#ccOpt .cc-opt-mo{font-size:11px;font-weight:500;margin-left:2px}\n#ccOpt .cc-opt-range{-webkit-appearance:none;appearance:none;width:100%;height:5px;margin:11px 0 0;border-radius:999px;background-color:var(--ccg-ink-soft);background-image:linear-gradient(var(--ab-indigo),var(--ab-indigo));background-size:var(--co-pct,50%) 100%;background-repeat:no-repeat;box-shadow:inset 0 1px 1px rgba(0,0,0,.06);outline:none;cursor:pointer}\n#ccOpt .cc-opt-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.96);border:2.5px solid var(--ab-indigo);box-shadow:0 1px 4px rgba(15,23,42,.16),0 0 0 1px rgba(255,255,255,.9);cursor:grab;transition:transform .16s cubic-bezier(.34,1.56,.64,1),box-shadow .16s ease}\n#ccOpt .cc-opt-range::-webkit-slider-thumb:hover{transform:scale(1.16)}\n#ccOpt .cc-opt-range::-webkit-slider-thumb:active{transform:scale(1.06);box-shadow:0 0 0 4px var(--ab-indigo-soft)}\n#ccOpt .cc-opt-range::-moz-range-track{height:5px;border-radius:999px;background:var(--ccg-ink-soft)}\n#ccOpt .cc-opt-range::-moz-range-progress{height:5px;border-radius:999px;background:var(--ab-indigo)}\n#ccOpt .cc-opt-range::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.96);border:2.5px solid var(--ab-indigo);box-shadow:0 1px 4px rgba(15,23,42,.16);cursor:grab}\n#ccOpt .cc-opt-range:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:5px}\n#ccOpt .cc-opt-hero{position:relative;grid-column:span 7/span 7;display:flex;flex-direction:column;justify-content:space-between;gap:14px;min-height:198px;padding:18px 20px;border:1px solid var(--ccg-border);border-radius:18px;background:var(--ccg-hero);box-shadow:var(--ccg-shadow);color:var(--ab-text);font:inherit;text-align:left;cursor:pointer;transition:background-color .26s var(--ab-ease),box-shadow .26s var(--ab-ease),border-color .26s var(--ab-ease)}\n#ccOpt .cc-opt-hero:hover{background:#FAFAFF;border-color:var(--ccg-border-hi);box-shadow:var(--ccg-shadow-hi),0 0 0 1px rgba(79,70,229,.14)}\n#ccOpt .cc-opt-hero:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:3px}\n#ccOpt .cc-opt-hero>span{display:block;min-width:0}\n#ccOpt .cc-opt-hero-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}\n#ccOpt .cc-opt-hero-badge{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:var(--ccg-control);border:1px solid var(--ccg-ink-soft);color:var(--ab-muted);font-size:11px;font-weight:600;letter-spacing:.04em}\n#ccOpt .cc-opt-hero-pill{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:var(--ccg-pos-soft);border:1px solid var(--ccg-pos-border);color:var(--ccg-pos);font-size:12px;font-weight:700;font-variant-numeric:tabular-nums}\n#ccOpt .cc-opt-hero-name,#ccOpt .cc-opt-hero-issuer,#ccOpt .cc-opt-hero-val,#ccOpt .cc-opt-hero-reason{display:block}\n#ccOpt .cc-opt-hero-name{font-size:20px;font-weight:600;letter-spacing:-.02em;line-height:1.2;color:var(--ab-text);overflow-wrap:anywhere}\n#ccOpt .cc-opt-hero.is-swap .cc-opt-hero-name{animation:ccOptSwap .3s var(--ab-ease)}\n@keyframes ccOptSwap{from{opacity:.35;transform:translateY(3px)}to{opacity:1;transform:none}}\n#ccOpt .cc-opt-hero-issuer{margin-top:3px;font-size:12px;color:var(--ab-muted)}\n#ccOpt .cc-opt-hero-val{margin:14px 0 8px;font-size:36px;font-weight:600;letter-spacing:-.035em;line-height:1.05;font-variant-numeric:tabular-nums;color:var(--ccg-pos)}\n#ccOpt .cc-opt-hero-reason{margin:0;font-size:12px;line-height:1.45;color:var(--ab-muted)}\n#ccOpt .cc-opt-stats{position:relative;grid-column:span 5/span 5;display:flex;flex-direction:column;justify-content:space-between;gap:8px;min-width:0;padding:18px;border:1px solid var(--ccg-border);border-radius:18px;background:var(--ccg-surface);box-shadow:var(--ccg-shadow)}\n#ccOpt .cc-opt-stat{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;background:var(--ccg-subtle);border:1px solid var(--ccg-well-border);transition:background-color .2s ease}\n#ccOpt .cc-opt-stat:hover{background:var(--ccg-surface-hi)}\n#ccOpt .cc-opt-stat span{font-size:12px;font-weight:500;color:var(--ab-muted)}\n#ccOpt .cc-opt-stat b{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--ab-text);text-align:right;overflow-wrap:anywhere}\n#ccOpt .cc-opt-stat b.is-pos{color:var(--ccg-pos)}\n#ccOpt .cc-opt-stat b.is-accent{color:var(--ab-indigo)}\n#ccOpt .cc-opt-shot{position:relative;flex:1;display:flex;flex-direction:column;min-width:0;padding:18px;border:1px solid var(--ccg-border);border-radius:18px;background:var(--ccg-surface);box-shadow:var(--ccg-shadow);transition:background-color .22s var(--ab-ease),box-shadow .22s var(--ab-ease),border-color .22s var(--ab-ease)}\n#ccOpt .cc-opt-shot-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:nowrap;margin-bottom:10px}\n#ccOpt .cc-opt-shot-head>div:first-child{min-width:0;flex:1}\n#ccOpt .cc-opt-tags{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:7px}\n#ccOpt .cc-opt-tag{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:var(--ccg-subtle);border:1px solid var(--ccg-well-border);color:var(--ab-muted);font-size:11px;font-weight:600;line-height:1.35;font-variant-numeric:tabular-nums;white-space:nowrap}\n#ccOpt .cc-opt-tag.is-rank{background:var(--ab-indigo-soft);border-color:rgba(79,70,229,.18);color:var(--ab-indigo)}\n#ccOpt .cc-opt-tag.is-free{background:var(--ccg-pos-soft);border-color:var(--ccg-pos-border);color:var(--ccg-pos)}\n#ccOpt .cc-opt-shot-name{margin:0;font-size:19px;font-weight:600;letter-spacing:-.02em;line-height:1.25;color:var(--ab-text);overflow-wrap:anywhere}\n#ccOpt .cc-opt-shot-meta{margin:3px 0 0;font-size:12.5px;font-weight:500;line-height:1.35;color:var(--ab-muted)}\n#ccOpt .cc-opt-nav{display:flex;align-items:center;gap:6px;flex:none}\n#ccOpt .cc-opt-shot-aside{display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex:none}\n#ccOpt .cc-opt-logo{display:block;flex:none;width:112px;height:70px;border-radius:10px;overflow:hidden;background:var(--ccg-subtle);border:1px solid var(--ccg-border);box-shadow:0 10px 22px -14px rgba(15,23,42,.55)}\n#ccOpt .cc-opt-logo img{display:block;width:100%;height:100%;object-fit:cover}\n#ccOpt .cc-opt-logo:empty{display:none}\n#ccOpt .cc-opt-nav button{appearance:none;min-height:32px;padding:6px 14px;border:1px solid var(--ccg-well-border);border-radius:999px;background:var(--ccg-subtle);box-shadow:0 1px 2px rgba(15,23,42,.06);color:var(--ab-text);font:600 12px/1 var(--ab-sans);cursor:pointer;transition:background-color .18s ease,transform .18s var(--ab-ease),opacity .16s ease}\n#ccOpt .cc-opt-nav button:hover:not(:disabled){background:var(--ccg-surface-hi);border-color:var(--ccg-border-hi)}\n#ccOpt .cc-opt-nav button:disabled{opacity:.38;cursor:not-allowed}\n#ccOpt .cc-opt-nav button:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:2px}\n#ccOpt .cc-opt-shot-val{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 0 14px;margin-bottom:14px;border-bottom:1px solid var(--ccg-ink-soft)}\n#ccOpt .cc-opt-net{margin-top:3px;font-size:30px;font-weight:700;letter-spacing:-.03em;line-height:1.05;font-variant-numeric:tabular-nums;color:var(--ccg-pos)}\n#ccOpt .cc-opt-net.is-neg{color:var(--ab-neg)}\n#ccOpt .cc-opt-bd{display:flex;flex-direction:column;gap:9px;flex:1}\n#ccOpt .cc-opt-bd-row{display:grid;grid-template-columns:118px minmax(0,1fr) 82px 52px;align-items:center;gap:12px}\n#ccOpt .cc-opt-bd-row>span:first-child{font-size:12px;font-weight:600;line-height:1.3;color:var(--ab-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#ccOpt .cc-opt-bd-track{display:block;height:8px;border-radius:999px;background:var(--ccg-ink-soft);box-shadow:inset 0 1px 1px rgba(0,0,0,.05);overflow:hidden}\n#ccOpt .cc-opt-bd-fill{display:block;height:100%;border-radius:999px;background:var(--ab-indigo);transition:width .48s var(--ab-ease)}\n#ccOpt .cc-opt-bd-val{font-size:12.5px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums;color:var(--ab-text);white-space:nowrap}\n#ccOpt .cc-opt-bd-rate{font-size:11px;text-align:right;font-variant-numeric:tabular-nums;color:var(--ab-muted);white-space:nowrap}\n#ccOpt .cc-opt-shot-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--ccg-ink-soft);font-size:12px;line-height:1.45;color:var(--ab-muted)}\n#ccOpt .cc-opt-link{appearance:none;border:0;background:transparent;padding:0;min-height:32px;display:inline-flex;align-items:center;gap:4px;flex:none;font:600 12px/1 var(--ab-sans);color:var(--ab-indigo);cursor:pointer}\n#ccOpt .cc-opt-link svg{width:13px;height:13px;flex:none}\n#ccOpt .cc-opt-link:hover{text-decoration:underline;text-underline-offset:3px}\n#ccOpt .cc-opt-link:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:2px;border-radius:4px}\n@media (max-width:1023px){\n#ccOpt.cc-opt-card{padding:0}\n#ccOpt .cc-opt-left,#ccOpt .cc-opt-right{grid-column:span 12/span 12}\n#ccOpt .cc-opt-hero{min-height:0}\n}\n@media (max-width:760px){\n#ccOpt.cc-opt-card{padding:0}\n#ccOpt .cc-opt-head{padding-bottom:12px;margin-bottom:16px}\n#ccOpt .cc-opt-left,#ccOpt .cc-opt-shot{padding:16px}\n#ccOpt .cc-opt-hero{grid-column:span 12/span 12;padding:16px}\n#ccOpt .cc-opt-panel{padding:14px 12px}\n#ccOpt .cc-opt-stats{grid-column:span 12/span 12;padding:16px}\n#ccOpt .cc-opt-kpi b{font-size:22px}\n#ccOpt .cc-opt-hero-val{font-size:30px}\n#ccOpt .cc-opt-net{font-size:26px}\n#ccOpt .cc-opt-shot-name{font-size:17px}\n#ccOpt .cc-opt-shot-head{flex-direction:column;gap:12px}\n#ccOpt .cc-opt-shot-aside{flex-direction:row;align-items:center;justify-content:space-between;width:100%}\n#ccOpt .cc-opt-logo{width:96px;height:60px}\n#ccOpt .cc-opt-nav button{flex:1}\n#ccOpt .cc-opt-bd-row{grid-template-columns:92px minmax(0,1fr) 70px 44px;gap:8px}\n#ccOpt .cc-opt-bd-row>span:first-child{font-size:11.5px}\n#ccOpt .cc-opt-bd-val{font-size:12px}\n#ccOpt .cc-opt-bd-rate{font-size:10.5px}\n}\n@media (max-width:400px){\n#ccOpt .cc-opt-kpi b{font-size:19px}\n#ccOpt .cc-opt-preset{font-size:11px;line-height:1.2;white-space:normal;padding:6px 4px}\n#ccOpt .cc-opt-bd-row{grid-template-columns:minmax(0,1fr) auto auto;gap:5px 8px}\n#ccOpt .cc-opt-bd-row>span:first-child{grid-column:1;grid-row:1}\n#ccOpt .cc-opt-bd-val{grid-column:2;grid-row:1}\n#ccOpt .cc-opt-bd-rate{grid-column:3;grid-row:1}\n#ccOpt .cc-opt-bd-track{grid-column:1/-1;grid-row:2}\n#ccOpt .cc-opt-nav button{padding:6px 10px}\n#ccOpt .cc-opt-panel{padding:12px 10px}\n}\n@media (prefers-reduced-motion:reduce){\n#ccOpt .cc-opt-glider,#ccOpt .cc-opt-hero,#ccOpt .cc-opt-preset,#ccOpt .cc-opt-bd-fill,#ccOpt .cc-opt-nav button,#ccOpt .cc-opt-stat,#ccOpt .cc-opt-left,#ccOpt .cc-opt-shot,#ccOpt .cc-opt-range::-webkit-slider-thumb{animation:none !important;transition:none !important}\n}\n";
    doc.head.appendChild(ccOptCss);
  }
  if (doc.head && !doc.getElementById('sh-cd-all-css')) {
    var cdAllCss = doc.createElement('style');
    cdAllCss.id = 'sh-cd-all-css';
    cdAllCss.textContent = "#ccAllSec .cc-all-head{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center}#ccAllSec .cc-all-head .ab-card-title{text-align:center}#ccAllSec .cc-search-wrap{position:relative;width:100%;max-width:380px;margin:14px auto 16px;text-align:left}#ccAllSec .cc-beam{position:relative;margin:0;border-radius:999px;padding:2px;background:rgba(10,31,51,.18);overflow:hidden;isolation:isolate;box-shadow:0 8px 28px rgba(10,31,51,.12);transition:transform 220ms cubic-bezier(.32,.72,0,1),box-shadow 220ms ease}#ccAllSec .cc-beam::before{content:\"\";position:absolute;left:50%;top:50%;width:104%;aspect-ratio:1;background:conic-gradient(from 0deg,#0B5FFF,#00808F,#0B8F3E,#FFB000,#FF7A00,#0B5FFF);transform:translate(-50%,-50%) rotate(0deg);animation:ccBeamSpin 6s linear infinite;will-change:transform;pointer-events:none;z-index:0}@keyframes ccBeamSpin{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg)}}#ccAllSec .cc-beam:focus-within{transform:scale(1.01);outline:2px solid var(--ab-indigo);outline-offset:3px}#ccAllSec .cc-beam-inner{position:relative;z-index:1;display:flex;align-items:center;gap:10px;height:46px;padding:0 3px 0 16px;border-radius:999px;background:var(--ab-card);-webkit-backdrop-filter:blur(18px) saturate(160%);backdrop-filter:blur(18px) saturate(160%)}#ccAllSec .cc-ic{width:18px;height:18px;fill:currentColor;flex:none;color:var(--ab-muted)}#ccAllSec .cc-beam input{flex:1;min-width:0;height:100%;border:0;outline:0;padding:0;background:none;color:var(--ab-text);caret-color:var(--ab-indigo);font:400 14.5px/1.2 var(--ab-sans);appearance:none;-webkit-appearance:none}#ccAllSec .cc-beam input::placeholder{color:var(--ab-muted);opacity:1}#ccAllSec .cc-beam input:focus-visible{outline:none}#ccAllSec .cc-clear{display:none;width:44px;height:44px;flex:none;align-items:center;justify-content:center;padding:0;border:0;border-radius:50%;background:transparent;color:var(--ab-muted);cursor:pointer}#ccAllSec .cc-clear .cc-ic{width:16px;height:16px}#ccAllSec .cc-search-wrap.has-val .cc-clear{display:inline-flex}#ccAllSec .cc-clear:hover{background:color-mix(in srgb,var(--ab-muted) 14%,transparent);color:var(--ab-text)}#ccAllSec .cc-clear:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:2px}#ccAllSec .cc-pills{margin-top:2px}#ccAllSec .cc-selects{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 14px}#ccAllSec .cc-selects .ab-select{max-width:200px;flex:0 1 200px}#ccAllSec .cc-card-grid{display:flex;flex-wrap:wrap;justify-content:center;gap:14px}#ccAllSec .cc-card-grid>.ab-card-tile{flex:0 0 calc((100% - 28px)/3);max-width:calc((100% - 28px)/3);min-width:0}#ccAllSec .cc-card-grid>.ab-empty{flex:1 1 100%}#ccAllSec .ab-pager[hidden]{display:none}html[data-theme=\"dark\"] #ccAllSec .cc-beam{background:rgba(255,255,255,.2);box-shadow:0 10px 32px rgba(0,0,0,.45)}html[data-theme=\"dark\"] #ccAllSec .cc-beam::before{background:conic-gradient(from 0deg,#5B9BFF,#2FD0DE,#35C46B,#FFC53D,#FF9A3D,#5B9BFF)}html[data-theme=\"dark\"] #ccAllSec .cc-beam-inner{background:#0E1D2E}html[data-theme=\"dark\"] #ccAllSec .cc-beam input{color:#F2F7FC;caret-color:#5B9BFF}html[data-theme=\"dark\"] #ccAllSec .cc-ic{color:#8FA5BC}html[data-theme=\"dark\"] #ccAllSec .cc-clear:hover{background:rgba(255,255,255,.1);color:#F2F7FC}@media(max-width:1023px){#ccAllSec .cc-card-grid>.ab-card-tile{flex:0 0 calc((100% - 14px)/2);max-width:calc((100% - 14px)/2)}}@media(max-width:760px){#ccAllSec .cc-card-grid>.ab-card-tile{flex:1 1 100%;max-width:100%}#ccAllSec .cc-selects .ab-select{max-width:none;flex:1 1 140px}}@media(prefers-reduced-motion:reduce){#ccAllSec .cc-beam::before{animation:none}#ccAllSec .cc-beam{transition:none}}";
    doc.head.appendChild(cdAllCss);
  }
  root.SHDashboards = root.SHDashboards || {};
  var FEATURED = ['hdfc-infinia-metal', 'icici-emeralde-private-metal', 'axis-atlas', 'icici-amazon-pay', 'hdfc-tata-neu-infinity', 'federal-scapia', 'sbi-cashback'];
  var SPENDS = [['online', 'Online shopping', 15000, 100000, 500, 'Online', 'Amazon, Flipkart, Myntra & apps'], ['dining', 'Dining & food', 6000, 50000, 500, 'Dining', 'Restaurants, Swiggy & Zomato'], ['travel', 'Travel', 5000, 100000, 500, 'Travel', 'Flights, hotels & train bookings'], ['fuel', 'Fuel', 4000, 30000, 500, 'Fuel', 'Petrol & diesel pumps'], ['upi', 'UPI spends', 5000, 50000, 500, 'UPI', 'Merchant QR payments']];

  function mount(el, ctx) {
    var C = root.SHCore, B = root.BankLogo;
    var banks = ctx.banks, cards = ctx.cards, esc = C.esc, inr = C.inr;
    var byId = {}; cards.forEach(function (c) { byId[c.id] = c; });
    var bankById = {}; banks.forEach(function (b) { bankById[b.id] = b; });
    var st = { spends: { online: 15000, dining: 6000, travel: 5000, fuel: 4000, upi: 5000 }, filter: 'all', bank: 'all', fee: 'all', sort: 'net', search: '', page: 1, compare: [] };

    function cardLogo(card, size) {
      var b = bankById[card.issuer_id] || { name: card.issuer, domain: '', brand_color: '#1E3A8A' };
      return B ? B.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: size || 20 }) : '';
    }
    function ccArt(card, extraClass, bare) {
      var b = bankById[card.issuer_id] || {};
      var style = '--cc-base:' + (card.card_style && card.card_style.base || '#0f172a') + ';--cc-accent:' + (card.card_style && card.card_style.accent || '#4f46e5');
      var hasImg = !!card.image_url;
      var img = hasImg ? '<img class="ab-cc-img" src="' + esc(card.image_url) + '" alt="' + esc(card.name) + ' credit card" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove(\'has-img\');this.remove()">' : '';
      var inner = '<div class="ab-cc ' + (card.card_style && card.card_style.metal ? 'is-metal ' : '') + (hasImg ? 'has-img ' : '') + (extraClass || '') + '" style="' + style + '">' +
        (hasImg ? '' : '<div class="ab-cc-top"><div class="ab-cc-bank">' + cardLogo(card, 20) + '<span>' + esc(card.issuer) + '</span></div><span class="ab-cc-network">' + esc(card.network) + '</span></div>' +
        '<div class="ab-cc-chip" aria-hidden="true"></div>' +
        '<div class="ab-cc-num" aria-hidden="true">•••• •••• •••• 4721</div>' +
        '<div class="ab-cc-bottom"><div><div class="ab-cc-holder">' + esc(card.network) + ' · Credit</div><div class="ab-cc-name">' + esc(card.name) + '</div></div><span class="ab-cc-network" style="font-size:9.5px;opacity:.72">' + esc(card.issuer) + '</span></div>' +
        '') + img + '</div>';
      return bare ? inner : '<div class="ab-cc-scene" data-tilt>' + inner + '</div>';
    }
    function lounge(v) { return v === 'unlimited' ? 'Unlimited' : (v ? String(v) + ' / yr' : '—'); }
    function feeLabel(card) { return card.lifetime_free ? 'Lifetime free' : inr(card.annual_fee_inr) + ' / yr'; }
    function annualSpendTotal() { var s = 0; SPENDS.forEach(function (x) { s += st.spends[x[0]] || 0; }); return s * 12; }
    function annualRewards(card) {
      var sum = 0; SPENDS.forEach(function (s) { sum += (st.spends[s[0]] || 0) * 12 * ((card.reward_rates_pct && card.reward_rates_pct[s[0]]) || 0) / 100; });
      return sum;
    }
    // CA-style fee math: the next year's fee is waived once annual spend crosses the issuer's waiver threshold;
    // a fee that is not waived carries 18% GST. Lifetime-free cards never carry a fee.
    function isFeeWaived(card) { return !!card.fee_waiver_spend_inr && annualSpendTotal() >= card.fee_waiver_spend_inr; }
    function effectiveFee(card) {
      if (card.lifetime_free || !card.annual_fee_inr) return 0;
      if (isFeeWaived(card)) return 0;
      return card.annual_fee_inr * 1.18;
    }
    function netValue(card) { return annualRewards(card) - effectiveFee(card); }
    function effectiveReturnPct(card) { var s = annualSpendTotal(); return s > 0 ? (netValue(card) / s) * 100 : 0; }
    function loungeScore(card) {
      if (card.lounge_unlimited) return 999;
      return (card.lounge_domestic || 0) + (card.lounge_international || 0);
    }

    el.innerHTML =
      '<section class="ab-section cc-fan-band" aria-labelledby="ccFeatTitle">' +
        '<div class="cc-fan-head"><h2 class="cc-fan-title" id="ccFeatTitle">Featured cards</h2></div>' +
        '<div class="cc-fan-stage" id="ccFanStage"></div>' +
        '<div class="cc-fan-details" id="ccFanDetails" aria-live="polite"></div>' +
      '</section>' +

      '<section class="ab-section" aria-labelledby="ccOptTitle"><div class="cc-opt-card" id="ccOpt">' +
        '<header class="cc-opt-head ab-between"><div><h3 class="ab-card-title" id="ccOptTitle">Spend-to-reward optimizer</h3><span class="ab-card-note">Estimated Annual Net Value = annual rewards on your spends − annual fee. Issuer reward caps are not modelled.</span></div><span class="ab-badge ab-badge-neutral cc-opt-count" id="ccOptCount"></span></header>' +
        '<div class="cc-opt-panel">' +
        '<div class="cc-opt-grid">' +
          '<aside class="cc-opt-left" aria-label="Your monthly spends">' +
            '<div class="cc-opt-kpi"><div><span class="cc-opt-eyebrow">Monthly spend</span><b id="ccOptMo">₹0</b></div><div><span class="cc-opt-eyebrow">Annual spend</span><b class="is-accent" id="ccOptYr">₹0</b></div></div>' +
            '<div class="cc-opt-seg" id="ccOptSeg" data-i="1" role="group" aria-label="Spend presets">' +
              '<span class="cc-opt-glider" aria-hidden="true"></span>' +
              '<button type="button" class="cc-opt-preset" data-cc-preset="starter" aria-pressed="false">Everyday ₹25k</button>' +
              '<button type="button" class="cc-opt-preset is-active" data-cc-preset="everyday" aria-pressed="true">Balanced ₹35k</button>' +
              '<button type="button" class="cc-opt-preset" data-cc-preset="frequent" aria-pressed="false">High ₹75k</button>' +
            '</div>' +
            '<div class="cc-opt-sliders" id="ccSliders"></div>' +
          '</aside>' +
          '<section class="cc-opt-right" aria-label="Best card for your spends">' +
            '<div class="cc-opt-bento">' +
              '<button type="button" class="cc-opt-hero" id="ccHero">' +
                '<span><span class="cc-opt-hero-top"><span class="cc-opt-hero-badge">#1 Best for you</span><span class="cc-opt-hero-pill" id="ccHeroYield"></span></span>' +
                '<span class="cc-opt-hero-name" id="ccHeroName"></span><span class="cc-opt-hero-issuer" id="ccHeroIssuer"></span></span>' +
                '<span><span class="cc-opt-hero-val" id="ccHeroNet"></span><span class="cc-opt-hero-reason" id="ccHeroReason"></span></span>' +
              '</button>' +
              '<div class="cc-opt-stats"><span class="cc-opt-eyebrow">Inspected card stats</span>' +
                '<div class="cc-opt-stat"><span>Annual rewards</span><b class="is-pos" id="ccQsRew"></b></div>' +
                '<div class="cc-opt-stat"><span>Annual fee</span><b id="ccQsFee"></b></div>' +
                '<div class="cc-opt-stat"><span>Effective yield</span><b class="is-accent" id="ccQsYield"></b></div>' +
              '</div>' +
            '</div>' +
            '<div class="cc-opt-shot">' +
              '<div class="cc-opt-shot-head"><div><div class="cc-opt-tags"><span class="cc-opt-tag is-rank" id="ccSpRank"></span><span class="cc-opt-tag" id="ccSpFee"></span><span class="cc-opt-tag" id="ccSpType"></span></div>' +
                '<h4 class="cc-opt-shot-name" id="ccSpName"></h4><p class="cc-opt-shot-meta" id="ccSpMeta"></p></div>' +
                '<div class="cc-opt-shot-aside"><span class="cc-opt-logo" id="ccSpLogo"></span><div class="cc-opt-nav"><button type="button" id="ccPrev" aria-label="Previous ranked card">Prev</button><button type="button" id="ccNext" aria-label="Next ranked card">Next</button></div></div></div>' +
              '<div class="cc-opt-shot-val" aria-live="polite"><div><span class="cc-opt-eyebrow">Est. annual net value</span><div class="cc-opt-net" id="ccSpNet"></div></div><span class="cc-opt-tag" id="ccSpFormula"></span></div>' +
              '<div class="cc-opt-bd" id="ccBreakdown"></div>' +
              '<div class="cc-opt-shot-foot"><span id="ccSpWaiver"></span><button type="button" class="cc-opt-link" id="ccSpDetails" data-card="">Full card details<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 5l5 5-5 5"/></svg></button></div>' +
            '</div>' +
          '</section>' +
        '</div>' +
        '</div>' +
      '</div></section>' +

      '<section class="ab-section cc-all-sec" id="ccAllSec" aria-labelledby="ccGridTitle">' +
        '<div class="cc-all-head"><h3 class="ab-card-title" id="ccGridTitle">All cards</h3><span class="ab-card-note" id="ccGridCount"></span></div>' +
        '<div class="cc-search-wrap" id="ccSearchWrap" role="search"><div class="cc-beam"><div class="cc-beam-inner">' +
          '<svg class="cc-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>' +
          '<input id="ccSearch" type="text" placeholder="Search cards, banks, networks, tags…" aria-label="Search credit cards" autocomplete="off" enterkeyhint="search">' +
          '<button class="cc-clear" id="ccSearchClear" type="button" aria-label="Clear search"><svg class="cc-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button>' +
        '</div></div></div>' +
        '<div class="ab-pills cc-pills" id="ccFilterPills" role="group" aria-label="Filter cards by tag"></div>' +
        '<div class="cc-selects"><select class="ab-select" id="ccBankSel" aria-label="Filter by bank"></select><select class="ab-select" id="ccFeeSel" aria-label="Filter by fee tier"><option value="all">All fee tiers</option><option value="ltf">Lifetime free</option><option value="lt1000">Under ₹1,000</option><option value="1000-5000">₹1,000 – ₹5,000</option><option value="gt5000">Above ₹5,000</option></select><select class="ab-select" id="ccSortSel" aria-label="Sort cards"><option value="net">Highest net value</option><option value="fee">Lowest fee</option><option value="lounge">Most lounges</option><option value="forex">Lowest forex markup</option></select></div>' +
        '<div class="ab-card-grid cc-card-grid" id="ccGrid"></div>' +
        '<div class="ab-pager" id="ccPager" role="navigation" aria-label="Cards pagination" hidden></div>' +
        '<div class="ab-comparebar"><span id="ccCompareText">Compare cards (0/3)</span><div class="ab-row"><button class="ab-btn ab-btn-sm" type="button" id="ccCompareClear">Clear</button><button class="ab-btn ab-btn-sm ab-btn-primary" type="button" id="ccCompareOpen">Compare side by side</button></div></div>' +
      '</section>' +
      '<section class="ab-section" aria-labelledby="ccFaqTitle"><h3 class="ab-card-title" id="ccFaqTitle" style="text-align:center">Card rules, in plain terms</h3><div class="ab-faq" id="ccFaq"></div></section>' +
      '<p class="ab-disclaimer">Card fees, reward rates, lounge visits and forex markups are published-headline data as of December 2026 and can change; the issuer’s most recent terms and conditions prevail. Reward values use effective percentage estimates and ignore monthly caps, exclusions and milestone vouchers. Card artwork is representative product imagery from public listings; logos and trademarks belong to their respective issuers. PSB and regional bank co-brand cards are issued on SBI Card’s network where noted; NBFCs do not issue standalone credit cards in India.</p>';

    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };
    var drawerChart = null, donutCard = null;

    // Reward-breakdown donut: where this card's estimated ₹ rewards come from at the current sliders.
    function drawDonut(card) {
      var cv = document.getElementById('ccDonut');
      if (!root.Chart || !cv) return;
      donutCard = card;
      var cs = getComputedStyle(el);
      function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; }
      var cats = [['online', 'Online shopping', v('--ab-indigo', '#4F46E5')], ['dining', 'Dining & food', v('--ab-amber', '#D97706')], ['travel', 'Travel', v('--ab-teal', '#0D9488')], ['fuel', 'Fuel', v('--ab-rose', '#E11D48')], ['upi', 'UPI', v('--ab-muted', '#64748B')]];
      var rp = card.reward_rates_pct || {};
      var labels = [], data = [], cols = [];
      cats.forEach(function (x) { var val = (st.spends[x[0]] || 0) * 12 * (rp[x[0]] || 0) / 100; if (val > 0) { labels.push(x[1]); data.push(Math.round(val)); cols.push(x[2]); } });
      if (drawerChart) { drawerChart.destroy(); drawerChart = null; }
      if (!data.length) return;
      drawerChart = new root.Chart(cv, {
        type: 'doughnut',
        data: { labels: labels, datasets: [{ data: data, backgroundColor: cols, borderWidth: 0, hoverOffset: 4 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + inr(c.raw) + ' / yr'; } } } } }
      });
    }

    function wireTilt(scope) {
      Array.prototype.forEach.call((scope || el).querySelectorAll('.ab-cc-scene[data-tilt]'), function (scene) {
        if (scene._tilt) return; scene._tilt = true;
        var cc = scene.querySelector('.ab-cc'); if (!cc) return;
        scene.addEventListener('pointermove', function (e) {
          if (e.pointerType === 'touch' || C.reduce.matches) return;
          var r = scene.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
          cc.classList.add('is-tilting');
          cc.style.setProperty('--ry', (px * 14).toFixed(2) + 'deg'); cc.style.setProperty('--rx', (-py * 12).toFixed(2) + 'deg');
        });
        scene.addEventListener('pointerleave', function () { cc.classList.remove('is-tilting'); cc.style.setProperty('--rx', '0deg'); cc.style.setProperty('--ry', '0deg'); });
      });
    }

    /* v9 fan carousel: 5 real cards visible on an infinite arc. Fan cards carry data-idx only —
       the "Full terms" button carries data-card so the studio's existing click delegate opens
       the detail modal; clicking a side card just focuses it (never the drawer). */
    var fanCards = FEATURED.map(function (id) { return byId[id]; }).filter(Boolean);
    var fan = { i: Math.floor(fanCards.length / 2), drag: null, didDrag: false, wheelLock: 0 };
    var FAN_POS = ['pos-0', 'pos-neg-1', 'pos-pos-1', 'pos-neg-2', 'pos-pos-2', 'pos-hidden-left', 'pos-hidden-right'];

    function hexGlow(hex) {
      var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
      return m ? 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',0.26)' : 'rgba(91, 155, 255, 0.2)';
    }
    function fanOffset(idx) {
      var n = fanCards.length, d = (idx - fan.i) % n;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return d;
    }
    function setFan(newI, instant) {
      var n = fanCards.length;
      if (!n) return;
      fan.i = ((newI % n) + n) % n;
      $$('#ccFanStage .cc-fan-card').forEach(function (btn, idx) {
        var d = fanOffset(idx);
        FAN_POS.forEach(function (cls) { btn.classList.remove(cls); });
        btn.classList.add(d === 0 ? 'pos-0' : d === -1 ? 'pos-neg-1' : d === 1 ? 'pos-pos-1' : d === -2 ? 'pos-neg-2' : d === 2 ? 'pos-pos-2' : d < 0 ? 'pos-hidden-left' : 'pos-hidden-right');
        btn.tabIndex = d === 0 ? 0 : -1;
      });
      var band = el.querySelector('.cc-fan-band');
      if (band) band.style.setProperty('--cc-fan-glow', hexGlow((fanCards[fan.i].card_style && fanCards[fan.i].card_style.accent) || ''));
      renderFanDetails(instant);
      var zero = $('#ccFanStage .cc-fan-card.pos-0');
      if (zero && document.activeElement && document.activeElement.closest && document.activeElement.closest('.cc-fan-stage')) zero.focus({ preventScroll: true });
    }
    function renderFanDetails(instant) {
      var box = $('#ccFanDetails'); if (!box) return;
      var c = fanCards[fan.i];
      var pills = [feeLabel(c)];
      if (c.lounge_unlimited) pills.push('Unlimited lounge visits');
      else if (c.lounge_domestic || c.lounge_international) pills.push(lounge((c.lounge_domestic || 0) + (c.lounge_international || 0)) + ' lounge visits / yr');
      if (c.forex_markup_pct != null) pills.push('Forex markup ' + C.pct(c.forex_markup_pct, 1));
      var apply = function () {
        box.innerHTML =
          '<span class="cc-fan-cat">' + esc(c.network) + ' · ' + esc(c.issuer) + '</span>' +
          '<strong class="cc-fan-name">' + esc(c.name) + '</strong>' +
          '<div class="cc-fan-pills">' + pills.map(function (p) { return '<span class="cc-fan-pill">' + esc(p) + '</span>'; }).join('') + '</div>' +
          '<button class="ab-btn ab-btn-sm cc-fan-terms" type="button" data-card="' + esc(c.id) + '">Full terms</button>';
      };
      if (instant) { apply(); return; }
      box.classList.add('is-switching');
      setTimeout(function () { apply(); box.classList.remove('is-switching'); }, 190);
    }
    function wireFan() {
      var stage = $('#ccFanStage');
      if (!stage || stage.dataset.fanWired) return;
      stage.dataset.fanWired = '1';
      // native image drag-and-drop cancels pointermove (pointercancel) and breaks the drag step
      stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
      stage.addEventListener('pointerdown', function (e) { fan.drag = { x: e.clientX, last: e.clientX }; fan.didDrag = false; });
      window.addEventListener('pointermove', function (e) {
        if (!fan.drag) return;
        if (Math.abs(e.clientX - fan.drag.x) > 10) fan.didDrag = true;
        if (Math.abs(e.clientX - fan.drag.last) >= 90) { setFan(fan.i + (e.clientX - fan.drag.last < 0 ? 1 : -1)); fan.drag.last = e.clientX; }
      });
      window.addEventListener('pointerup', function () { if (fan.drag) { fan.drag = null; setTimeout(function () { fan.didDrag = false; }, 0); } });
      stage.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('.cc-fan-card');
        if (!btn || fan.didDrag) return;
        var idx = +btn.getAttribute('data-idx');
        if (idx !== fan.i) setFan(idx);
      });
      stage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); setFan(fan.i + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); setFan(fan.i - 1); }
      });
      stage.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return; // vertical wheel = page scroll
        e.preventDefault();
        if (fan.wheelLock) return;
        fan.wheelLock = 1;
        setFan(fan.i + (e.deltaX > 0 ? 1 : -1));
        setTimeout(function () { fan.wheelLock = 0; }, 260);
      }, { passive: false });
    }
    function renderFan() {
      var stage = $('#ccFanStage');
      if (!stage || !fanCards.length) return;
      stage.innerHTML = fanCards.map(function (c, i) {
        return '<button class="cc-fan-card" type="button" data-idx="' + i + '" aria-label="Show ' + esc(c.name) + '">' + ccArt(c, '', true) + '</button>';
      }).join('');
      setFan(fan.i, true);
      wireFan();
    }

    var OPT_PRESETS = {
      starter: { online: 10000, dining: 4000, travel: 3000, fuel: 3000, upi: 5000 },
      everyday: { online: 15000, dining: 6000, travel: 5000, fuel: 4000, upi: 5000 },
      frequent: { online: 30000, dining: 12000, travel: 18000, fuel: 6000, upi: 9000 }
    };
    var opt = { sel: null, winner: null, order: [] };
    var optReducedMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function optReduced() { return !!(optReducedMq && optReducedMq.matches); }
    function plainInr(v) { try { return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(v || 0)); } catch (e) { return String(Math.round(v || 0)); } }
    function optVerdict(top, totalAnnual) {
      var contribs = SPENDS.map(function (s) {
        var rate = (top.c.reward_rates_pct && top.c.reward_rates_pct[s[0]]) || 0;
        return { label: s[1].toLowerCase().replace(/ spends$/, ''), monthly: st.spends[s[0]] || 0, reward: (st.spends[s[0]] || 0) * rate * 12 / 100 };
      }).filter(function (x) { return x.monthly > 0 && x.reward > 0; }).sort(function (a, b) { return b.reward - a.reward; });
      var feeText = (top.c.lifetime_free || !top.c.annual_fee_inr) ? 'no annual fee' : (top.waived ? 'annual fee waived at your spend' : 'includes the ' + inr(top.fee) + ' annual fee with 18% GST');
      if (contribs.length >= 2) return 'Strongest estimated match for your ' + inr(contribs[0].monthly) + '/mo ' + contribs[0].label + ' & ' + inr(contribs[1].monthly) + '/mo ' + contribs[1].label + ' spend — ' + feeText + '.';
      if (contribs.length === 1) return 'Top estimated pick for your ' + inr(contribs[0].monthly) + '/mo ' + contribs[0].label + ' spend — ' + feeText + '.';
      return totalAnnual === 0 ? 'Move any spend slider to see which card maximizes your estimated annual rewards.' : 'Highest estimated net value across your ' + inr(totalAnnual) + '/yr spend — ' + feeText + '.';
    }
    function optWaiver(x, totalAnnual) {
      if (x.c.lifetime_free) return 'Lifetime free card — no annual spend threshold required.';
      if (!x.c.annual_fee_inr) return 'No annual fee on this card.';
      if (x.waived) return 'Fee waived: your ' + inr(totalAnnual) + '/yr spend meets the ' + inr(x.c.fee_waiver_spend_inr) + ' waiver threshold.';
      if (x.c.fee_waiver_spend_inr) return 'Spend ' + inr(x.c.fee_waiver_spend_inr - totalAnnual) + ' more per year to reach the ' + inr(x.c.fee_waiver_spend_inr) + ' fee waiver threshold.';
      return 'Fixed ' + inr(x.fee) + ' annual fee (incl. 18% GST; no spend-based waiver).';
    }

    function renderSliders() {
      var wrap = $('#ccSliders');
      if (!wrap) return;
      wrap.innerHTML = SPENDS.map(function (s) {
        var v = st.spends[s[0]] || 0;
        return '<div class="cc-opt-field"><div class="cc-opt-field-top"><div class="cc-opt-field-lab"><label for="ccSp_' + s[0] + '">' + esc(s[1]) + '</label><span class="cc-opt-helper" id="ccHlp_' + s[0] + '">' + esc(s[6]) + '</span></div>' +
          '<span class="cc-opt-amt"><span aria-hidden="true">₹</span><input id="ccSpIn_' + s[0] + '" class="cc-opt-num" type="text" inputmode="numeric" autocomplete="off" value="' + plainInr(v) + '" aria-label="' + esc(s[1]) + ' monthly spend in rupees"><span class="cc-opt-mo">/mo</span></span></div>' +
          '<input class="cc-opt-range" id="ccSp_' + s[0] + '" type="range" min="0" max="' + s[3] + '" step="' + s[4] + '" value="' + v + '" aria-label="' + esc(s[1]) + ' slider" aria-describedby="ccHlp_' + s[0] + '"></div>';
      }).join('');
      SPENDS.forEach(function (s) {
        var key = s[0], range = $('#ccSp_' + key), input = $('#ccSpIn_' + key);
        if (!range || !input) return;
        fillRange(range);
        range.addEventListener('input', function () {
          var v = Math.max(0, Math.min(+range.max, C.num(range.value, 0)));
          st.spends[key] = v;
          input.value = plainInr(v);
          fillRange(range);
          updateOptimizer();
        });
        input.addEventListener('input', function () {
          var digits = input.value.replace(/[^0-9]/g, '');
          var v = digits ? Math.min(+range.max, parseInt(digits, 10)) : 0;
          st.spends[key] = v;
          range.value = v;
          fillRange(range);
          updateOptimizer();
        });
        input.addEventListener('blur', function () { input.value = plainInr(st.spends[key] || 0); });
      });
    }
    function fillRange(r) {
      var min = +r.min, max = +r.max, val = +r.value;
      var p = max > min ? ((val - min) / (max - min)) * 100 : 0;
      r.style.setProperty('--co-pct', C.clamp(p, 0, 100) + '%');
    }
    function syncSliderControls() {
      SPENDS.forEach(function (s) {
        var key = s[0], range = $('#ccSp_' + key), input = $('#ccSpIn_' + key);
        if (range && input) { range.value = st.spends[key]; input.value = plainInr(st.spends[key]); fillRange(range); }
      });
    }
    function activePreset() {
      var hit = null;
      Object.keys(OPT_PRESETS).forEach(function (k) {
        if (hit) return;
        if (SPENDS.every(function (s) { return (st.spends[s[0]] || 0) === OPT_PRESETS[k][s[0]]; })) hit = k;
      });
      return hit;
    }
    function applyPreset(name) {
      var p = OPT_PRESETS[name];
      if (!p) return;
      Object.assign(st.spends, p);
      syncSliderControls();
      updateOptimizer();
    }

    function setText(sel, txt) { var n = $(sel); if (n) n.textContent = txt; }
    function rankedCards() {
      return cards.map(function (c) { return { c: c, net: netValue(c), rew: annualRewards(c), waived: isFeeWaived(c), fee: effectiveFee(c) }; }).sort(function (a, b) { return b.net - a.net; });
    }
    function feeWords(x) { return x.c.lifetime_free ? 'Lifetime free' : !x.c.annual_fee_inr ? 'No annual fee' : (x.waived ? 'Fee waived' : inr(x.fee) + ' fee'); }
    function selectRank(i) {
      var id = opt.order[Math.max(0, Math.min(opt.order.length - 1, i))];
      if (!id) return;
      opt.sel = id;
      updateOptimizer();
    }
    // Bars are per-category annual reward at the current spends, scaled to the card's best category.
    function renderBreakdown(x) {
      var box = $('#ccBreakdown');
      if (!box) return;
      var maxCat = 1;
      var rows = SPENDS.map(function (s) {
        var rate = (x.c.reward_rates_pct && x.c.reward_rates_pct[s[0]]) || 0;
        var v = Math.round((st.spends[s[0]] || 0) * 12 * rate / 100);
        if (v > maxCat) maxCat = v;
        return { s: s, v: v, rate: rate };
      });
      box.innerHTML = rows.map(function (d) {
        var w = d.v > 0 ? Math.max(1, Math.round(d.v / maxCat * 100)) : 0;
        return '<div class="cc-opt-bd-row"><span title="' + esc(d.s[1]) + '">' + esc(d.s[1]) + '</span>' +
          '<span class="cc-opt-bd-track"><i class="cc-opt-bd-fill" style="width:' + w + '%"></i></span>' +
          '<span class="cc-opt-bd-val">' + inr(d.v) + '</span>' +
          '<span class="cc-opt-bd-rate">' + (Math.round(d.rate * 10) / 10) + '%</span></div>';
      }).join('');
    }

    function updateOptimizer() {
      var totalMonthly = 0;
      SPENDS.forEach(function (s) { totalMonthly += st.spends[s[0]] || 0; });
      var totalAnnual = totalMonthly * 12;
      setText('#ccOptMo', inr(totalMonthly));
      setText('#ccOptYr', inr(totalAnnual));
      var ap = activePreset(), seg = $('#ccOptSeg');
      if (seg) seg.setAttribute('data-i', ap ? String(Object.keys(OPT_PRESETS).indexOf(ap)) : '-1');
      $$('#ccOpt [data-cc-preset]').forEach(function (b) {
        var on = b.getAttribute('data-cc-preset') === ap;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var ranked = rankedCards(), top = ranked[0];
      opt.order = ranked.map(function (x) { return x.c.id; });
      if (!top) return;
      if (!opt.sel || opt.order.indexOf(opt.sel) < 0) opt.sel = top.c.id;

      // #1 tile: the card that pays the most at these spends.
      var hero = $('#ccHero');
      if (hero && opt.winner !== top.c.id && !optReduced()) { hero.classList.remove('is-swap'); void hero.offsetWidth; hero.classList.add('is-swap'); }
      opt.winner = top.c.id;
      setText('#ccHeroYield', C.pct(effectiveReturnPct(top.c), 2));
      setText('#ccHeroName', top.c.name);
      setText('#ccHeroIssuer', top.c.issuer + (top.c.network ? ' · ' + top.c.network : ''));
      setText('#ccHeroNet', inr(top.net));
      setText('#ccHeroReason', optVerdict(top, totalAnnual));

      // Spotlight: whichever card is being inspected.
      var idx = opt.order.indexOf(opt.sel), x = ranked[idx] || top;
      var noFee = x.c.lifetime_free || !x.c.annual_fee_inr;
      setText('#ccSpRank', '#' + (idx + 1) + ' ranked');
      var feePill = $('#ccSpFee');
      if (feePill) { feePill.textContent = feeWords(x); feePill.className = 'cc-opt-tag' + ((noFee || x.waived) ? ' is-free' : ''); }
      setText('#ccSpType', x.c.reward_currency || 'Credit card');
      setText('#ccSpName', x.c.name);
      setText('#ccSpMeta', x.c.issuer + (x.c.network ? ' · ' + x.c.network : ''));
      var logo = $('#ccSpLogo'), logoUrl = x.c.image_url || '';
      if (logo && logo.getAttribute('data-src') !== logoUrl) {
        logo.setAttribute('data-src', logoUrl);
        logo.innerHTML = logoUrl ? '<img src="' + esc(logoUrl) + '" alt="' + esc(x.c.name) + ' credit card" loading="lazy" decoding="async">' : '';
      }
      var netEl = $('#ccSpNet');
      if (netEl) { netEl.textContent = inr(x.net); netEl.classList.toggle('is-neg', x.net < 0); }
      setText('#ccSpFormula', 'Rewards ' + inr(x.rew) + ' \u2212 ' + (noFee ? 'no fee' : (x.waived ? 'fee waived' : inr(x.fee) + ' fee')));
      setText('#ccSpWaiver', optWaiver(x, totalAnnual));
      setText('#ccQsRew', inr(x.rew));
      setText('#ccQsFee', noFee ? (x.c.lifetime_free ? 'Lifetime free' : 'No annual fee') : (x.waived ? 'Waived' : inr(x.fee)));
      setText('#ccQsYield', C.pct(effectiveReturnPct(x.c), 2));
      var det = $('#ccSpDetails');
      if (det) det.setAttribute('data-card', x.c.id);
      renderBreakdown(x);

      var prev = $('#ccPrev'), next = $('#ccNext');
      if (prev) prev.disabled = idx <= 0;
      if (next) next.disabled = idx >= ranked.length - 1;
      setText('#ccOptCount', ranked.length + ' cards ranked');
    }

    function wireOptInteractions() {
      if (el.getAttribute('data-opt-wired')) return;
      el.setAttribute('data-opt-wired', '1');
      var prev = $('#ccPrev'), next = $('#ccNext'), hero = $('#ccHero');
      if (prev) prev.addEventListener('click', function () { selectRank(opt.order.indexOf(opt.sel) - 1); });
      if (next) next.addEventListener('click', function () { selectRank(opt.order.indexOf(opt.sel) + 1); });
      if (hero) hero.addEventListener('click', function () { selectRank(0); });
    }

    function renderFills() {
      var tags = [['all', 'All'], ['lifetime-free', 'Lifetime Free'], ['cashback', 'Cashback'], ['travel-lounges', 'Travel & Lounges'], ['upi-rupay', 'UPI / RuPay'], ['fuel', 'Fuel'], ['zero-forex', 'Zero Forex'], ['ultra-premium', 'Ultra-Premium'], ['nbfc', 'NBFC co-brand']];
      $('#ccFilterPills').innerHTML = tags.map(function (t) { return '<button class="ab-pill" type="button" data-tag="' + t[0] + '" aria-pressed="' + (st.filter === t[0]) + '">' + t[1] + '</button>'; }).join('');
    }
    function renderSelects() {
      var issuers = []; cards.forEach(function (c) { if (issuers.indexOf(c.issuer) < 0) issuers.push(c.issuer); });
      $('#ccBankSel').innerHTML = '<option value="all">All banks</option>' + issuers.map(function (i) { return '<option value="' + esc(i) + '"' + (st.bank === i ? ' selected' : '') + '>' + esc(i) + '</option>'; }).join('');
    }

    function passes(card) {
      if (st.bank !== 'all' && card.issuer !== st.bank) return false;
      if (st.filter !== 'all' && (st.filter === 'zero-forex' ? card.forex_markup_pct !== 0 : (card.category_tags || []).indexOf(st.filter) < 0)) return false;
      if (st.search) {
        var hay = (card.name + ' ' + card.issuer + ' ' + card.network + ' ' + (card.category_tags || []).join(' ') + ' ' + card.reward_currency).toLowerCase();
        if (hay.indexOf(st.search.toLowerCase()) < 0) return false;
      }
      if (st.fee === 'ltf') return !!card.lifetime_free;
      if (st.fee === 'lt1000') return !card.lifetime_free && card.annual_fee_inr < 1000;
      if (st.fee === '1000-5000') return card.annual_fee_inr >= 1000 && card.annual_fee_inr <= 5000;
      if (st.fee === 'gt5000') return card.annual_fee_inr > 5000;
      return true;
    }

    function goToPage(p, scroll) {
      st.page = p; renderGrid();
      if (scroll) {
        var sec = document.getElementById('ccAllSec');
        if (sec) window.scrollTo({ top: sec.getBoundingClientRect().top + window.pageYOffset - 110, behavior: 'smooth' });
      }
    }
    function renderPager(pages) {
      var pager = $('#ccPager'); if (!pager) return;
      pager.innerHTML = '';
      if (pages <= 1) { pager.hidden = true; return; }
      pager.hidden = false;
      function btn(label, page, cur, dis, aria) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = label;
        if (cur) b.setAttribute('aria-current', 'page');
        if (aria) b.setAttribute('aria-label', aria);
        b.disabled = !!dis;
        if (!dis && page !== st.page) b.addEventListener('click', function () { goToPage(page, true); });
        pager.appendChild(b);
      }
      btn('Prev', st.page - 1, false, st.page <= 1, 'Previous page');
      for (var p = 1; p <= pages; p++) {
        if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) btn(String(p), p, p === st.page, false, 'Page ' + p);
        else if (p === 2 || p === pages - 1) { var sp = document.createElement('span'); sp.className = 'ab-muted'; sp.textContent = '…'; pager.appendChild(sp); }
      }
      btn('Next', st.page + 1, false, st.page >= pages, 'Next page');
    }
    function renderGrid() {
      var list = cards.filter(passes);
      if (st.sort === 'fee') list.sort(function (a, b) { return (a.lifetime_free ? 0 : a.annual_fee_inr || 0) - (b.lifetime_free ? 0 : b.annual_fee_inr || 0); });
      else if (st.sort === 'lounge') list.sort(function (a, b) { return loungeScore(b) - loungeScore(a); });
      else if (st.sort === 'forex') list.sort(function (a, b) { return (a.forex_markup_pct || 0) - (b.forex_markup_pct || 0); });
      else list.sort(function (a, b) { return netValue(b) - netValue(a); });
      var per = 6, pages = Math.max(1, Math.ceil(list.length / per));
      st.page = Math.min(pages, Math.max(1, st.page || 1));
      var slice = list.slice((st.page - 1) * per, st.page * per);
      $('#ccGridCount').textContent = list.length + ' of ' + cards.length + ' cards shown';
      $('#ccGrid').innerHTML = list.length ? slice.map(function (c) {
        var checked = st.compare.indexOf(c.id) > -1, dis = !checked && st.compare.length >= 3;
        return '<article class="ab-card ab-card-tile" data-card="' + c.id + '">' + ccArt(c, 'list-card') +
          '<div><h3><button type="button" class="ab-tile-title" data-open-card="' + c.id + '">' + esc(c.name) + '</button></h3><div class="ab-row" style="gap:5px;margin-top:6px"><span class="ab-badge ' + (c.lifetime_free ? 'ab-badge-teal' : 'ab-badge-neutral') + '">' + esc(feeLabel(c)) + '</span>' + (isFeeWaived(c) ? '<span class="ab-badge ab-badge-teal">Fee waived ✓</span>' : '') + (c.category_tags || []).slice(0, 2).map(function (tg) { return '<span class="ab-badge ab-badge-neutral">' + esc(tg.replace(/-/g, ' ')) + '</span>'; }).join('') + '</div></div>' +
          '<div class="ab-tile-foot"><span class="ab-small ab-muted">Net ' + inr(netValue(c)) + ' / yr</span><label class="ab-compare-toggle" data-stop="1"><input type="checkbox" data-card-cmp="' + c.id + '"' + (checked ? ' checked' : '') + (dis ? ' disabled' : '') + ' aria-label="Add ' + esc(c.name) + ' to compare"> Compare</label></div></article>';
      }).join('') : '<div class="ab-empty">No cards match these filters. Clear a filter to see more.</div>';
      renderPager(pages);
      wireTilt(el); if (B) B.hydrate(el);
      renderCompareBar();
    }

    function renderCompareBar() {
      $('#ccCompareText').textContent = 'Compare cards (' + st.compare.length + '/3)';
      $('#ccCompareOpen').disabled = st.compare.length < 2;
      $('#ccCompareClear').disabled = !st.compare.length;
    }

    function openDrawer(card) {
      var inst = bankById[card.issuer_id] || {};
      var rp = card.reward_rates_pct || {};
      var rwMax = Math.max(rp.online || 0, rp.dining || 0, rp.travel || 0, rp.fuel || 0, rp.upi || 0, rp.other || 0) || 1;
      function rwBar(lbl, val, color) { var w = Math.max(3, (val || 0) / rwMax * 100); return '<div class="dir-bar"><span class="dir-bar-l">' + esc(lbl) + '</span><span class="dir-bar-t"><i style="width:' + w.toFixed(0) + '%;background:' + color + '"></i></span><b>' + C.pct(val, 2) + '</b></div>'; }
      var feeTiles = '<div class="dir-tiles" style="margin-bottom:12px">' +
        '<div class="dir-tile" style="background:var(--ab-indigo-soft)"><span>Joining fee</span><b>' + (card.joining_fee_inr ? inr(card.joining_fee_inr) : 'Free') + '</b></div>' +
        '<div class="dir-tile" style="background:var(--ab-teal-soft)"><span>Annual fee</span><b>' + (card.lifetime_free ? 'Lifetime free' : inr(card.annual_fee_inr)) + '</b></div>' +
        (card.fee_waiver_spend_inr ? '<div class="dir-tile" style="background:var(--ab-amber-soft)"><span>Fee waived at</span><b>' + inr(card.fee_waiver_spend_inr) + ' / yr</b></div>' : '') +
        '</div>';
      var rwBars = '<div class="dir-bars"><div class="ab-small" style="font-weight:700;margin-bottom:8px">Effective reward rate by spend</div>' +
        rwBar('Online', rp.online, 'var(--ab-indigo)') + rwBar('Dining', rp.dining, 'var(--ab-amber)') + rwBar('Travel', rp.travel, 'var(--ab-teal)') + rwBar('Fuel', rp.fuel, 'var(--ab-rose)') + rwBar('UPI', rp.upi, '#64748B') + rwBar('Other', rp.other, '#94A3B8') + '</div>';
      var html = '<div style="margin-bottom:14px">' + ccArt(card) + '</div>' +
        '<div class="ab-row" style="gap:6px;margin-bottom:12px">' + (card.category_tags || []).map(function (t) { return '<span class="ab-badge ab-badge-neutral">' + esc(t.replace(/-/g, ' ')) + '</span>'; }).join('') + '</div>' +
        feeTiles +
        '<div class="dir-grid">' +
          '<div>' +
            '<div class="ab-card ab-chart-card" style="margin-bottom:12px"><div class="ab-between"><span class="ab-small" style="font-weight:700">Estimated rewards on your current sliders</span><span class="ab-small ab-muted">' + inr(annualRewards(card)) + ' / yr</span></div>' +
              '<div class="ab-chart" style="height:168px;margin-top:6px"><canvas id="ccDonut" role="img" aria-label="Breakdown of estimated yearly rewards by spend category"></canvas></div>' +
              '<div class="ab-legend"><span><i style="background:var(--ab-indigo)"></i>Online</span><span><i style="background:var(--ab-amber)"></i>Dining</span><span><i style="background:var(--ab-teal)"></i>Travel</span><span><i style="background:var(--ab-rose)"></i>Fuel</span><span><i style="background:var(--ab-muted)"></i>UPI</span></div></div>' +
            rwBars +
            '<div class="ab-alert ab-alert-teal"><div><strong>Who should get this:</strong> ' + esc(card.who_should_get) + '</div></div>' +
            '<div class="ab-alert ab-alert-rose" style="margin-top:8px"><div><strong>Who should skip:</strong> ' + esc(card.who_should_skip) + '</div></div>' +
          '</div>' +
          '<div>' +
            '<dl class="ab-dl"><dt>Issuer</dt><dd>' + esc(card.issuer) + '</dd><dt>Network</dt><dd>' + esc(card.network) + '</dd>' +
            '<dt>Rewards</dt><dd>' + esc(card.reward_currency) + '</dd>' +
            '<dt>Lounge access</dt><dd>Domestic ' + lounge(card.lounge_domestic) + ' · International ' + lounge(card.lounge_international) + '</dd>' +
            '<dt>Forex markup</dt><dd>' + C.pct(card.forex_markup_pct, 2) + '</dd><dt>Fuel surcharge waiver</dt><dd>' + (card.fuel_surcharge_waiver ? 'Yes' : 'No') + '</dd>' +
            '<dt>Reward caps</dt><dd style="font-weight:500">' + esc(card.reward_caps_note || '—') + '</dd>' + (card.milestone_note ? '<dt>Milestones</dt><dd style="font-weight:500">' + esc(card.milestone_note) + '</dd>' : '') + '</dl>' +
          '</div>' +
        '</div>';
      var ov = C.openModal(el, C.modalShell(card.name, html,
        'Published-headline terms as of Dec 2026. Confirm the current fee, reward cap and lounge rules with ' + esc(card.issuer) + ' before applying.'));
      C.wireCloseButtons(el);
      drawDonut(card);
      wireTilt(ov.modal.querySelector('.ab-modal-panel')); if (B) B.hydrate(el);
    }

    function openCompare() {
      var chosen = st.compare.map(function (id) { return byId[id]; }).filter(Boolean);
      if (chosen.length < 2) { C.toast('Select at least 2 cards to compare'); return; }
      var bestNet = Math.max.apply(null, chosen.map(netValue));
      var html = '<div class="ab-compare-grid">' + chosen.map(function (c) {
        var rp = c.reward_rates_pct || {};
        return '<div class="ab-compare-col"><div class="ab-row" style="gap:8px">' + (B ? B.html({ domain: (bankById[c.issuer_id] || {}).domain, name: c.issuer, color: (bankById[c.issuer_id] || {}).brand_color, size: 30 }) : '') + '<strong style="font-size:14px;line-height:1.25">' + esc(c.name) + '</strong></div>' +
          (netValue(c) === bestNet ? '<div style="margin-top:6px"><span class="ab-badge ab-badge-teal">Highest net value ✓</span></div>' : '') +
          '<dl><dt>Annual fee</dt><dd>' + esc(feeLabel(c)) + (isFeeWaived(c) ? ' (waived at your spend)' : '') + '</dd><dt>Joining fee</dt><dd>' + (c.joining_fee_inr ? inr(c.joining_fee_inr) : 'Free') + '</dd>' +
          '<dt>Online / dining</dt><dd>' + C.pct(rp.online, 1) + ' / ' + C.pct(rp.dining, 1) + '</dd><dt>Travel / fuel</dt><dd>' + C.pct(rp.travel, 1) + ' / ' + C.pct(rp.fuel, 1) + '</dd><dt>UPI / other</dt><dd>' + C.pct(rp.upi, 1) + ' / ' + C.pct(rp.other, 1) + '</dd>' +
          '<dt>Lounge D / I</dt><dd>' + lounge(c.lounge_domestic) + ' / ' + lounge(c.lounge_international) + '</dd><dt>Forex markup</dt><dd>' + C.pct(c.forex_markup_pct, 2) + '</dd>' +
          '<dt>Estimated net / yr</dt><dd class="' + (netValue(c) >= 0 ? 'ab-pos' : 'ab-neg') + '" style="font-weight:700">' + inr(netValue(c)) + '</dd></dl></div>';
      }).join('') + '</div><p class="ab-disclaimer">Estimated net value uses your current monthly spend sliders; fees are compared with 18% GST added and waiver thresholds applied. Issuer caps, exclusions and milestone benefits are not included.</p>' +
        '<div class="ab-row" style="justify-content:flex-end"><button class="ab-btn ab-btn-sm" type="button" id="ccComparePdf">Export PDF</button></div>';
      C.openModal(el, C.modalShell('Compare cards', html));
      C.wireCloseButtons(el); if (B) B.hydrate(el);
    }

    function exportComparePdf() {
      var chosen = st.compare.map(function (id) { return byId[id]; }).filter(Boolean);
      if (!chosen.length) { C.toast('Select cards to compare first'); return; }
      var spends = SPENDS.reduce(function (a, s) { return a + st.spends[s[0]]; }, 0);
      var t = C.pdfOpen('Credit Card Comparison', 'Based on monthly spends of ' + inr(spends) + '. Net value = estimated rewards - annual fee (incl. 18% GST, waiver applied). Issuer caps, exclusions and milestone benefits are not included. Verify terms with each issuer.');
      if (!t) { C.toast('PDF library unavailable'); return; }
      C.pdfSection(t, 'Card comparison on your spends');
      C.pdfTable(t,
        [{ x: 40, w: 245, label: 'Card' }, { x: 285, w: 70, label: 'Fee', align: 'right' }, { x: 355, w: 75, label: 'Lounges D/I', align: 'right' }, { x: 430, w: 55, label: 'Forex', align: 'right' }, { x: 485, w: 70, label: 'Net / yr', align: 'right' }],
        chosen.map(function (c) {
          return [String(c.issuer + ' ' + c.name).slice(0, 35), c.lifetime_free ? 'LTF' : isFeeWaived(c) ? 'Waived' : inr(Math.round(effectiveFee(c))), (c.lounge_domestic || 0) + ' / ' + (c.lounge_international || 0), C.pct(c.forex_markup_pct, 2), inr(Math.round(netValue(c)))];
        }), { bold: false });
      t.y += 4;
      C.pdfLine(t, 'Net value uses the monthly spend sliders at export time; fee waiver thresholds and 18% GST are applied as in the studio. Not a recommendation of any card.', 8.5);
      C.pdfFoot(t);
      t.doc.save('card-comparison.pdf');
      C.toast('PDF downloaded');
    }

    var FAQ_QA = [
      { q: 'How is the estimated net annual value calculated?',
        a: 'For each card: (your monthly spend in each category x 12 x that card\'s effective reward rate for the category) summed, minus the annual fee. A fee that applies is increased by 18% GST, and it is counted as zero once your total annual spend crosses the card\'s published fee-waiver threshold. Issuer monthly reward caps, accelerated portal multipliers and exclusion categories are not modelled, so treat this as a comparison estimate, not a guarantee.' },
      { q: 'Why is 18% GST counted on the annual fee?',
        a: 'Credit card annual fees, joining fees and finance charges in India attract 18% GST, which appears in your card statement. Lifetime-free cards carry no fee and therefore no fee GST; when an issuer waives your fee for meeting a spend threshold, that fee and its GST are not levied for the year.' },
      { q: 'What is a fee-waiver threshold?',
        a: 'Most annual-fee cards waive the next year\'s fee if your spending on the card in the year crosses a threshold set by the issuer. Each card\'s threshold is shown in its detail view. Before paying an annual fee, check whether your natural spending already crosses it — which our optimizer applies automatically from your sliders.' },
      { q: 'They advertise 5% cashback — why is the effective rate here lower?',
        a: 'Headline rates usually apply only to specific accelerated categories, partner portals or capped spends, while common spends such as rent, wallet loads, government payments and fuel are excluded from rewards entirely. The effective rates used here are blended, capped-category-adjusted estimates of what most of your spending actually earns.' },
      { q: 'What should I know about lounge access and forex markups?',
        a: 'Domestic lounge visits on many cards now require minimum quarterly spends rather than simple card ownership, and visit counts differ for domestic versus international lounges — the exact criteria are in each card\'s terms. Forex markup is the extra fee on a transaction in a foreign currency: zero-forex cards waive the issuer markup, but network conversion rates and any GST on the markup still apply to overseas spends.' }
    ];
    /* Glass FAQ — same shell as the Bank Directory (dash-directory dfq-*), ids namespaced cc* */
    var FAQ_CAT = ['optimizer', 'charges', 'optimizer', 'rewards', 'benefits'];
    var DFQ_CATS = [{ id: 'optimizer', label: 'Optimizer' }, { id: 'charges', label: 'Fees & GST' }, { id: 'rewards', label: 'Reward rates' }, { id: 'benefits', label: 'Benefits & access' }];
    var dfqState = { cat: 'optimizer', q: '', open: null };
    function renderFaq() {
      var host = $('#ccFaq'); if (!host) return;
      host.innerHTML =
        '<div class="dfq-shell">' +
          '<aside class="dfq-side"><nav class="dfq-nav" role="tablist" aria-label="Card FAQ categories">' +
            DFQ_CATS.map(function (c) { return '<button class="dfq-tab" type="button" role="tab" data-dfqcat="' + c.id + '">' + esc(c.label) + '</button>'; }).join('') +
          '</nav></aside>' +
          '<section class="dfq-main"><header class="dfq-head"><h4 class="dfq-title" id="ccDfqTitle">Optimizer</h4><input type="search" class="dfq-search" id="ccDfqSearch" placeholder="Search questions" aria-label="Search card questions"></header><div class="dfq-list" id="ccDfqList" role="region" aria-live="polite"></div></section>' +
        '</div>';
      host.addEventListener('click', function (e) {
        var tab = e.target.closest && e.target.closest('.dfq-tab');
        if (tab) { dfqState.cat = tab.getAttribute('data-dfqcat'); dfqState.q = ''; var s = $('#ccDfqSearch'); if (s) s.value = ''; pickFirst(); return; }
        var tr = e.target.closest && e.target.closest('.dfq-trigger');
        if (tr) { var it = tr.closest('.dfq-item'); var idx = +it.getAttribute('data-idx'); dfqState.open = (dfqState.open === idx) ? null : idx; renderFaqList(); }
      });
      var search = $('#ccDfqSearch');
      if (search) search.addEventListener('input', function () { dfqState.q = search.value; pickFirst(); });
      var nav = host.querySelector('.dfq-nav');
      if (nav) nav.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        var idx = DFQ_CATS.map(function (c) { return c.id; }).indexOf(dfqState.cat);
        var n = (idx + (e.key === 'ArrowDown' ? 1 : DFQ_CATS.length - 1)) % DFQ_CATS.length;
        dfqState.cat = DFQ_CATS[n].id; dfqState.q = ''; if (search) search.value = ''; pickFirst();
        var tabs = host.querySelectorAll('.dfq-tab'); if (tabs[n]) tabs[n].focus();
      });
      pickFirst();
    }
    function dfqItems() {
      var norm = dfqState.q.trim().toLowerCase();
      var out = [];
      FAQ_QA.forEach(function (x, i) {
        if (norm) { if ((x.q + ' ' + x.a).toLowerCase().indexOf(norm) > -1) out.push({ i: i, x: x }); }
        else if (FAQ_CAT[i] === dfqState.cat) out.push({ i: i, x: x });
      });
      return { norm: norm, items: out };
    }
    function pickFirst() {
      var r = dfqItems();
      dfqState.open = r.items.length ? r.items[0].i : null;
      renderFaqList();
    }
    function renderFaqList() {
      var r = dfqItems(), norm = r.norm;
      var titleEl = $('#ccDfqTitle');
      if (titleEl) titleEl.textContent = norm ? ('Search results (' + r.items.length + ')') : DFQ_CATS.filter(function (c) { return c.id === dfqState.cat; })[0].label;
      Array.prototype.forEach.call(document.querySelectorAll('#ccFaq .dfq-tab'), function (t) {
        t.setAttribute('aria-selected', String(!norm && t.getAttribute('data-dfqcat') === dfqState.cat));
      });
      var list = $('#ccDfqList'); if (!list) return;
      if (!r.items.length) { list.innerHTML = '<p class="dfq-empty">No results for "' + esc(dfqState.q.trim()) + '". Try another word or pick a category.</p>'; return; }
      list.innerHTML = r.items.map(function (it) {
        var open = dfqState.open === it.i;
        return '<div class="dfq-item" data-open="' + open + '" data-idx="' + it.i + '"><button class="dfq-trigger" type="button" aria-expanded="' + open + '" aria-controls="cc-dfq-p-' + it.i + '"><span>' + esc(it.x.q) + '</span><span class="dfq-icon" aria-hidden="true"></span></button>' +
          '<div class="dfq-panel" id="cc-dfq-p-' + it.i + '" data-open="' + open + '"><div class="dfq-panel-inner"><p class="dfq-answer">' + esc(it.x.a) + '</p></div></div></div>';
      }).join('');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-cards-dfq-css')) return;
      var s = document.createElement('style'); s.id = 'sh-cards-dfq-css';
      s.textContent =
        /* Glass FAQ shell — same rules as the Bank Directory, host #ccFaq */
        '#bankingDash #ccFaq{max-width:1000px;margin:14px auto 0}' +
        '#bankingDash #ccFaq .dfq-shell{display:grid;grid-template-columns:250px 1fr;border-radius:24px;background:rgba(255,255,255,.62);backdrop-filter:blur(28px) saturate(175%);-webkit-backdrop-filter:blur(28px) saturate(175%);border:1px solid rgba(255,255,255,.85);box-shadow:0 20px 50px -20px rgba(15,23,42,.14),inset 0 1px 0 rgba(255,255,255,.9);overflow:hidden;margin-top:0;color:#0f172a;--dfq-text:#0f172a;--dfq-muted:#526071;--dfq-card:rgba(255,255,255,.52);--dfq-card-open:rgba(255,255,255,.85);--dfq-active:rgba(255,255,255,.9);--dfq-border:rgba(15,23,42,.08);--dfq-border-strong:rgba(255,255,255,.9);--dfq-focus:#2563eb}' +
        'html[data-theme="dark"] #bankingDash #ccFaq .dfq-shell{background:rgba(22,26,35,.58);border-color:rgba(255,255,255,.14);color:#f1f5f9;--dfq-text:#f1f5f9;--dfq-muted:#94a3b8;--dfq-card:rgba(255,255,255,.035);--dfq-card-open:rgba(255,255,255,.075);--dfq-active:rgba(255,255,255,.11);--dfq-border:rgba(255,255,255,.09);--dfq-border-strong:rgba(255,255,255,.14);--dfq-focus:#60a5fa;box-shadow:0 24px 60px -20px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.12)}' +
        'html[data-theme="dark"] #bankingDash #ccFaq .dfq-side{background:rgba(14,17,24,.42)}' +
        '#bankingDash #ccFaq .dfq-side{padding:28px 18px;background:rgba(255,255,255,.36);border-right:1px solid var(--dfq-border)}' +
        '#bankingDash #ccFaq .dfq-nav{display:flex;flex-direction:column;gap:4px}' +
        '#bankingDash #ccFaq .dfq-tab{appearance:none;background:transparent;border:1px solid transparent;text-align:left;font:inherit;font-size:14px;font-weight:500;color:var(--dfq-muted);padding:10px 14px;border-radius:12px;cursor:pointer;transition:background-color .16s ease,color .16s ease,box-shadow .16s ease,border-color .16s ease}' +
        '#bankingDash #ccFaq .dfq-tab:hover{color:var(--dfq-text);background:rgba(128,128,128,.08)}' +
        '#bankingDash #ccFaq .dfq-tab[aria-selected="true"]{background:var(--dfq-active);color:var(--dfq-text);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #ccFaq .dfq-tab:focus-visible,#bankingDash #ccFaq .dfq-trigger:focus-visible,#bankingDash #ccFaq .dfq-search:focus-visible{outline:2px solid var(--dfq-focus);outline-offset:2px}' +
        '#bankingDash #ccFaq .dfq-main{padding:32px 36px 36px;min-width:0}' +
        '#bankingDash #ccFaq .dfq-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px}' +
        '#bankingDash #ccFaq .dfq-title{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0;color:var(--dfq-text)}' +
        '#bankingDash #ccFaq .dfq-search{width:230px;height:38px;padding:0 12px;font:inherit;font-size:14px;color:var(--dfq-text);background:var(--dfq-card);border:1px solid var(--dfq-border);border-radius:10px;outline:none;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background-color .15s ease,border-color .15s ease}' +
        '#bankingDash #ccFaq .dfq-search::placeholder{color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-search:focus{background:var(--dfq-active);border-color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-list{display:flex;flex-direction:column;gap:10px}' +
        '#bankingDash #ccFaq .dfq-item{border-radius:14px;background:var(--dfq-card);border:1px solid var(--dfq-border);transition:background-color .18s ease,border-color .18s ease,box-shadow .18s ease}' +
        '#bankingDash #ccFaq .dfq-item[data-open="true"]{background:var(--dfq-card-open);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #ccFaq .dfq-trigger{width:100%;appearance:none;background:transparent;border:0;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:20px;text-align:left;font:inherit;font-size:15px;font-weight:500;color:var(--dfq-text);cursor:pointer}' +
        '#bankingDash #ccFaq .dfq-icon{flex-shrink:0;width:18px;height:18px;position:relative;color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-icon::before,#bankingDash #ccFaq .dfq-icon::after{content:"";position:absolute;background:currentColor;top:50%;left:50%;transform:translate(-50%,-50%);transition:transform .2s cubic-bezier(.22,1,.36,1),opacity .18s ease}' +
        '#bankingDash #ccFaq .dfq-icon::before{width:12px;height:1.5px}' +
        '#bankingDash #ccFaq .dfq-icon::after{width:1.5px;height:12px}' +
        '#bankingDash #ccFaq .dfq-trigger[aria-expanded="true"] .dfq-icon::after{transform:translate(-50%,-50%) rotate(90deg);opacity:0}' +
        '#bankingDash #ccFaq .dfq-panel{display:grid;grid-template-rows:0fr;transition:grid-template-rows .24s cubic-bezier(.22,1,.36,1)}' +
        '#bankingDash #ccFaq .dfq-panel[data-open="true"]{grid-template-rows:1fr}' +
        '#bankingDash #ccFaq .dfq-panel-inner{overflow:hidden}' +
        '#bankingDash #ccFaq .dfq-answer{padding:0 28px 18px 20px;margin:0;font-size:14px;line-height:1.65;color:var(--dfq-muted)}' +
        '#bankingDash #ccFaq .dfq-empty{padding:36px 4px;margin:0;font-size:14px;color:var(--dfq-muted)}' +
        '@media(max-width:720px){#bankingDash #ccFaq .dfq-shell{grid-template-columns:1fr;border-radius:20px}#bankingDash #ccFaq .dfq-side{padding:16px;border-right:0;border-bottom:1px solid var(--dfq-border)}#bankingDash #ccFaq .dfq-nav{flex-direction:row;overflow-x:auto;gap:6px}#bankingDash #ccFaq .dfq-tab{white-space:nowrap}#bankingDash #ccFaq .dfq-main{padding:22px 18px 24px}#bankingDash #ccFaq .dfq-head{flex-direction:column;align-items:stretch}#bankingDash #ccFaq .dfq-search{width:100%}}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash #ccFaq .dfq-panel,#bankingDash #ccFaq .dfq-icon::before,#bankingDash #ccFaq .dfq-icon::after,#bankingDash #ccFaq .dfq-item{transition:none}}';
      document.head.appendChild(s);
    }
    function injectSchema() {
      if (document.getElementById('sh-cards-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Credit Card Reward Optimizer — SaralHelp', url: 'https://saralhelp.com/finance/#banking/credit-cards',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Compare ' + cards.length + ' Indian credit cards with a spend-based net annual value optimizer (effective reward rates, 18% GST on fees, spend-threshold waivers), reward-breakdown charts, lounge and forex-markup details for ' + (function () { var n = []; cards.forEach(function (c) { if (n.indexOf(c.issuer) < 0) n.push(c.issuer); }); return n.length; })() + ' issuers.' },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) {
            return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } };
          }) },
        { '@type': 'ItemList', name: 'Indian credit cards compared on SaralHelp', itemListElement: cards.map(function (c, i) {
            var fee = c.lifetime_free ? 'Lifetime free' : (c.annual_fee_inr ? '₹' + c.annual_fee_inr + ' annual fee' : 'No annual fee');
            return { '@type': 'ListItem', position: i + 1, item: { '@type': 'CreditCard', name: c.issuer + ' ' + c.name, issuingOrganization: { '@type': 'Organization', name: c.issuer }, description: fee + ', forex markup ' + (c.forex_markup_pct || 0) + '%.' } };
          }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-cards-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }

    // wiring
    el.addEventListener('input', function (e) {
      if (e.target.id === 'ccSearch') { st.search = e.target.value.trim(); st.page = 1; $('#ccSearchWrap').classList.toggle('has-val', !!e.target.value); renderGrid(); }
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'ccBankSel') { st.bank = e.target.value; st.page = 1; renderGrid(); return; }
      if (e.target.id === 'ccFeeSel') { st.fee = e.target.value; st.page = 1; renderGrid(); return; }
      if (e.target.id === 'ccSortSel') { st.sort = e.target.value; st.page = 1; renderGrid(); return; }
      var cmp = e.target.getAttribute && e.target.getAttribute('data-card-cmp');
      if (cmp) {
        if (e.target.checked) { if (st.compare.length >= 3) { e.target.checked = false; C.toast('You can compare up to 3 cards'); return; } if (st.compare.indexOf(cmp) < 0) st.compare.push(cmp); }
        else st.compare = st.compare.filter(function (x) { return x !== cmp; });
        renderGrid();
      }
    });
    el.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-stop]')) { e.stopPropagation(); return; }
      var pbtn = e.target.closest && e.target.closest('[data-cc-preset]'); if (pbtn) { applyPreset(pbtn.getAttribute('data-cc-preset')); return; }
      var anchor = e.target.closest && e.target.closest('.ab-drawer a, .ab-modal a'); if (anchor) { C.closeOverlay(); return; }
      if (e.target.closest && e.target.closest('[data-ab-close]')) { C.closeOverlay(); return; }
      var open = e.target.closest && e.target.closest('[data-card]');
      if (open && !(e.target.closest('[data-stop]'))) {
        var c = byId[open.getAttribute('data-card')]; if (c) openDrawer(c); return;
      }
      if (e.target.closest && e.target.closest('#ccSearchClear')) { var si = $('#ccSearch'); if (si) si.value = ''; st.search = ''; st.page = 1; $('#ccSearchWrap').classList.remove('has-val'); renderGrid(); if (si) si.focus(); return; }
      var tag = e.target.closest && e.target.closest('[data-tag]'); if (tag) { st.filter = tag.getAttribute('data-tag'); st.page = 1; renderFills(); renderGrid(); return; }
      if (e.target.closest && e.target.closest('#ccCompareOpen')) { openCompare(); return; }
      if (e.target.closest && e.target.closest('#ccComparePdf')) { exportComparePdf(); return; }
      if (e.target.closest && e.target.closest('#ccCompareClear')) { st.compare = []; renderGrid(); return; }
    });
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var open = e.target.closest && e.target.closest('[data-card]');
      if (open && e.target === open) { e.preventDefault(); var c = byId[open.getAttribute('data-card')]; if (c) openDrawer(c); }
    });

    C.initCarousels(el); if (B) B.hydrate(el);
    renderFan(); wireOptInteractions(); renderSliders(); updateOptimizer(); renderFills(); renderSelects(); renderGrid(); renderFaq(); injectFaqCss(); injectSchema();
    C.onThemeChange(function () { var dn = document.getElementById('ccDonut'); if (drawerChart && dn && dn.isConnected && donutCard) drawDonut(donutCard); });
  }

  root.SHDashboards.cards = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
