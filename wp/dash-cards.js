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
      '.cc-fan-band{position:relative;width:100vw;margin-left:calc(50% - 50vw);padding:92px 24px;overflow:hidden;color:#e8edf4;background:none}' +
      '.cc-fan-band::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;' +
      'background:radial-gradient(900px 430px at 16% 8%,rgba(91,155,255,.15),transparent 62%),' +
      'radial-gradient(1050px 520px at 86% 92%,rgba(47,208,222,.12),transparent 64%),' +
      'radial-gradient(700px 400px at 50% 36%,var(--cc-fan-glow,rgba(91,155,255,.2)),transparent 70%),' +
      'linear-gradient(180deg,#0b1018 0%,#06080d 52%,#0a1017 100%)}' +
      '.cc-fan-head{position:relative;z-index:1;display:flex;justify-content:space-between;align-items:baseline;gap:12px;max-width:1160px;margin:0 auto 4px}' +
      '.ab .cc-fan-band .cc-fan-title{margin:0;font-size:18px;font-weight:800;color:#f4f7fb}' +
      '.cc-fan-hint{font-size:12px;color:rgba(232,237,244,.68)}' +
      '.cc-fan-stage{position:relative;height:clamp(264px,32vw,404px);display:flex;align-items:center;justify-content:center;perspective:1400px;cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none}' +
      '.cc-fan-stage:active{cursor:grabbing}' +
      '.cc-fan-stage{--cc-fan-w:352px;--cc-fan-x1:204px;--cc-fan-x2:368px;--cc-fan-xo:472px}' +
      '.cc-fan-card{position:absolute;width:var(--cc-fan-w);border:0;background:none;padding:0;margin:0;cursor:pointer;transform-origin:center 140%;will-change:transform,opacity,filter;' +
      'transition:transform .7s cubic-bezier(.22,1,.36,1),opacity .7s cubic-bezier(.22,1,.36,1),filter .7s cubic-bezier(.22,1,.36,1)}' +
      '.cc-fan-card .ab-cc{width:100%;border:0;background:transparent;box-shadow:none}' +
      '.cc-fan-card .ab-cc.has-img{background:transparent}' +
      '.cc-fan-card .ab-cc-img{background:transparent;filter:drop-shadow(0 20px 24px rgba(0,0,0,.48))}' +
      /* v10 art is transparent-keyed: no dark img backing anywhere; grid/drawer float on the shell gradient */
      '.ab-cc.has-img .ab-cc-img{background:transparent}' +
      '.cc-fan-card.pos-0{z-index:50;opacity:1;filter:brightness(1) saturate(1.06);transform:translateY(-22px) scale(1.1)}' +
      '.cc-fan-card.pos-0 .ab-cc-img{filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}' +
      '.cc-fan-card.pos-neg-1{z-index:35;opacity:.86;filter:brightness(.84) saturate(.92);transform:translateX(calc(-1*var(--cc-fan-x1))) translateY(12px) rotate(-11deg) scale(.92)}' +
      '.cc-fan-card.pos-pos-1{z-index:35;opacity:.86;filter:brightness(.84) saturate(.92);transform:translateX(var(--cc-fan-x1)) translateY(12px) rotate(11deg) scale(.92)}' +
      '.cc-fan-card.pos-neg-2{z-index:20;opacity:.56;filter:brightness(.68) saturate(.8);transform:translateX(calc(-1*var(--cc-fan-x2))) translateY(56px) rotate(-22deg) scale(.76)}' +
      '.cc-fan-card.pos-pos-2{z-index:20;opacity:.56;filter:brightness(.68) saturate(.8);transform:translateX(var(--cc-fan-x2)) translateY(56px) rotate(22deg) scale(.76)}' +
      '.cc-fan-card.pos-hidden-left{z-index:5;opacity:0;filter:brightness(.4);transform:translateX(calc(-1*var(--cc-fan-xo))) translateY(115px) rotate(-32deg) scale(.6);pointer-events:none}' +
      '.cc-fan-card.pos-hidden-right{z-index:5;opacity:0;filter:brightness(.4);transform:translateX(var(--cc-fan-xo)) translateY(115px) rotate(32deg) scale(.6);pointer-events:none}' +
      '.cc-fan-card.pos-neg-1:hover,.cc-fan-card.pos-pos-1:hover{opacity:.96;filter:brightness(.96) saturate(1)}' +
      '.cc-fan-card.pos-neg-2:hover,.cc-fan-card.pos-pos-2:hover{opacity:.78;filter:brightness(.82) saturate(.9)}' +
      '.cc-fan-card:focus-visible{outline:2px solid #fbbf24;outline-offset:4px;border-radius:18px}' +
      '.cc-fan-card img{pointer-events:none;-webkit-user-drag:none}' +
      '.cc-fan-details{position:relative;z-index:1;text-align:center;margin-top:16px;min-height:128px;transition:opacity .28s ease,transform .32s cubic-bezier(.22,1,.36,1)}' +
      '.cc-fan-details.is-switching{opacity:0;transform:translateY(8px)}' +
      '.cc-fan-cat{display:block;font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:rgba(232,237,244,.72)}' +
      '.cc-fan-name{display:block;font-size:clamp(20px,2.6vw,28px);font-weight:800;letter-spacing:-.01em;margin:6px 0 10px;color:#fff}' +
      '.cc-fan-pills{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-bottom:12px}' +
      '.cc-fan-pill{font-size:12.5px;font-weight:600;color:#eef2f8;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);padding:6px 14px;border-radius:999px}' +
      '.cc-fan-terms{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);color:#fff}' +
      '.cc-fan-terms:hover{background:rgba(255,255,255,.2)}' +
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
    ccOptCss.textContent = "#ccOpt.cc-opt-card{padding:22px 24px 24px}\n#ccOpt .cc-opt-head{padding-bottom:16px;margin-bottom:20px;border-bottom:1px solid var(--ab-border);align-items:flex-start}\n#ccOpt .cc-opt-count::before{content:\"\";width:7px;height:7px;border-radius:50%;background:var(--ab-teal);flex:none}\n#ccOpt .cc-opt-grid{display:grid;grid-template-columns:348px minmax(0,1fr);gap:28px;align-items:start}\n#ccOpt .cc-opt-left{display:flex;flex-direction:column;gap:20px;min-width:0}\n#ccOpt .cc-opt-sum{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:14px;border:1px solid var(--ab-border);border-radius:10px;background:color-mix(in srgb,var(--ab-muted) 7%,transparent)}\n#ccOpt .cc-opt-sum>div+div{padding-left:12px;border-left:1px solid var(--ab-border)}\n#ccOpt .cc-opt-lab{display:block;font-size:11px;font-weight:600;color:var(--ab-muted)}\n#ccOpt .cc-opt-sum b{display:block;margin-top:3px;font-size:19px;font-weight:700;letter-spacing:-.02em;line-height:1.2;font-variant-numeric:tabular-nums;color:var(--ab-text)}\n#ccOpt .cc-opt-sum>div+div b{color:var(--ab-indigo)}\n#ccOpt .cc-opt-h{font-size:14px;font-weight:700;letter-spacing:-.01em;margin:0 0 12px}\n#ccOpt .cc-opt-presets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:18px}\n#ccOpt .cc-opt-preset{appearance:none;border:1px solid var(--ab-border);border-radius:6px;background:var(--ab-card);color:var(--ab-muted);padding:8px 6px;font:600 11.5px/1.3 var(--ab-sans);font-variant-numeric:tabular-nums;cursor:pointer;transition:background-color .14s ease,border-color .14s ease,color .14s ease,transform .14s cubic-bezier(.34,1.56,.64,1)}\n#ccOpt .cc-opt-preset:hover{border-color:var(--ab-border-strong);color:var(--ab-text);background:color-mix(in srgb,var(--ab-muted) 7%,transparent)}\n#ccOpt .cc-opt-preset:active{transform:scale(.97)}\n#ccOpt .cc-opt-preset.is-active{background:var(--ab-indigo);border-color:var(--ab-indigo);color:#fff}\nhtml[data-theme=\"dark\"] #ccOpt .cc-opt-preset.is-active{color:#0B1020}\n#ccOpt .cc-opt-preset:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:2px}\n#ccOpt .cc-opt-sliders{display:flex;flex-direction:column;gap:16px}\n#ccOpt .cc-opt-field{min-width:0}\n#ccOpt .cc-opt-field-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}\n#ccOpt .cc-opt-field-lab{min-width:0}\n#ccOpt .cc-opt-field-lab label{display:block;font-size:13px;font-weight:600;line-height:1.3;color:var(--ab-text)}\n#ccOpt .cc-opt-helper{display:block;font-size:11px;line-height:1.35;margin-top:2px;color:var(--ab-muted)}\n#ccOpt .cc-opt-amt{display:inline-flex;align-items:center;gap:2px;flex:none;padding:3px 7px;border:1px solid var(--ab-border);border-radius:6px;background:var(--ab-card);color:var(--ab-muted);font-size:11.5px;font-weight:600;transition:border-color .15s ease,box-shadow .15s ease}\n#ccOpt .cc-opt-amt:focus-within{border-color:var(--ab-indigo);box-shadow:0 0 0 2px var(--ab-indigo-soft)}\n#ccOpt .cc-opt-num{width:62px;border:0;outline:0;background:transparent;text-align:right;font:600 12.5px/1.3 var(--ab-sans);font-variant-numeric:tabular-nums;color:var(--ab-text);padding:0}\n#ccOpt .cc-opt-mo{font-size:11px;font-weight:500;margin-left:2px}\n#ccOpt .cc-opt-range{-webkit-appearance:none;appearance:none;width:100%;height:4px;margin:10px 0 0;border-radius:999px;background-color:color-mix(in srgb,var(--ab-muted) 22%,transparent);background-image:linear-gradient(var(--ab-indigo),var(--ab-indigo));background-size:var(--co-pct,50%) 100%;background-repeat:no-repeat;outline:none;cursor:pointer}\n#ccOpt .cc-opt-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:17px;height:17px;border-radius:50%;background:#fff;border:2px solid var(--ab-indigo);box-shadow:0 1px 2px rgba(15,23,42,.14);cursor:grab;transition:transform .14s cubic-bezier(.34,1.56,.64,1),background-color .12s ease}\n#ccOpt .cc-opt-range::-webkit-slider-thumb:hover{transform:scale(1.14)}\n#ccOpt .cc-opt-range::-webkit-slider-thumb:active{background:var(--ab-indigo);cursor:grabbing;transform:scale(1.06)}\n#ccOpt .cc-opt-range::-moz-range-track{height:4px;border-radius:999px;background:color-mix(in srgb,var(--ab-muted) 22%,transparent)}\n#ccOpt .cc-opt-range::-moz-range-progress{height:4px;border-radius:999px;background:var(--ab-indigo)}\n#ccOpt .cc-opt-range::-moz-range-thumb{width:17px;height:17px;border-radius:50%;background:#fff;border:2px solid var(--ab-indigo);box-shadow:0 1px 2px rgba(15,23,42,.14);cursor:grab}\n#ccOpt .cc-opt-range:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:4px}\n#ccOpt .cc-opt-spot{padding:14px;border-radius:10px;background:var(--ab-teal-soft);border:1px solid color-mix(in srgb,var(--ab-teal) 34%,transparent)}\n#ccOpt .cc-opt-spot.is-pulse{animation:ccOptPulse .45s var(--ab-ease)}\n@keyframes ccOptPulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--ab-teal) 30%,transparent);transform:scale(1)}45%{box-shadow:0 0 0 6px transparent;transform:scale(1.008)}100%{box-shadow:0 0 0 0 transparent;transform:scale(1)}}\n#ccOpt .cc-opt-spot-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}\n#ccOpt .cc-opt-chip{display:inline-flex;align-items:center;padding:3px 8px;border-radius:4px;background:var(--ab-ink-teal);color:#fff;font-size:10.5px;font-weight:700;line-height:1.35}\nhtml[data-theme=\"dark\"] #ccOpt .cc-opt-chip{color:#062a28}\n#ccOpt .cc-opt-pct{display:inline-flex;align-items:center;padding:2px 6px;border-radius:4px;background:var(--ab-card);border:1px solid color-mix(in srgb,var(--ab-teal) 35%,transparent);color:var(--ab-ink-teal);font-size:11px;font-weight:700;font-variant-numeric:tabular-nums}\n#ccOpt .cc-opt-spot-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px}\n#ccOpt .cc-opt-spot-row strong{font-size:13.5px;font-weight:700;line-height:1.3;color:var(--ab-text);min-width:0;overflow-wrap:anywhere}\n#ccOpt .cc-opt-spot-row b{font-size:17px;font-weight:700;letter-spacing:-.02em;color:var(--ab-ink-teal);font-variant-numeric:tabular-nums;flex:none}\n#ccOpt .cc-opt-spot p{margin:5px 0 0;font-size:11.5px;line-height:1.45;color:var(--ab-ink-teal)}\n#ccOpt .cc-opt-right{min-width:0}\n#ccOpt .cc-opt-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 2px;margin-bottom:10px;font-size:12px;color:var(--ab-muted)}\n#ccOpt .cc-opt-hint{font-weight:500}\n#ccOpt .cc-opt-counter{font-weight:700;font-variant-numeric:tabular-nums;padding:2px 8px;border-radius:6px;background:color-mix(in srgb,var(--ab-muted) 8%,transparent);border:1px solid var(--ab-border);color:var(--ab-muted)}\n#ccOpt .cc-opt-shell{display:grid;grid-template-columns:minmax(0,1fr) 40px;gap:10px;align-items:center}\n#ccOpt .cc-opt-stage{position:relative;height:520px;overflow:hidden;border-radius:14px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:pan-y;outline:none}\n#ccOpt .cc-opt-stage:active{cursor:grabbing}\n#ccOpt .cc-opt-stage:focus-visible{box-shadow:0 0 0 2px var(--ab-indigo)}\n#ccOpt .cc-opt-row{position:absolute;left:8px;right:8px;top:50%;background:var(--ab-card);border:1px solid var(--ab-border);border-radius:12px;padding:18px 20px 12px;box-shadow:0 1px 3px rgba(15,23,42,.05);transform-origin:center center;transition:transform .46s cubic-bezier(.22,1,.36,1),opacity .38s ease,filter .38s ease,border-color .2s ease,box-shadow .28s ease;will-change:transform,opacity,filter}\n#ccOpt .cc-opt-row.is-active{border-color:var(--ab-indigo);box-shadow:0 14px 32px -12px rgba(15,23,42,.16),0 2px 6px rgba(15,23,42,.05);cursor:default}\n#ccOpt .cc-opt-row.is-active.is-top{border-color:var(--ab-teal)}\n#ccOpt .cc-opt-row.is-peek{cursor:pointer}\n#ccOpt .cc-opt-row.is-peek:hover{border-color:var(--ab-border-strong)}\nhtml[data-theme=\"dark\"] #ccOpt .cc-opt-row{background:#0F172A}\n@media(max-width:760px){#ccOpt .cc-opt-row:not(.is-active){opacity:0 !important;visibility:hidden}}\n#ccOpt .cc-opt-rowtop{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}\n#ccOpt .cc-opt-id{display:flex;align-items:center;gap:12px;min-width:0}\n#ccOpt .cc-opt-logo{width:40px;height:40px;border-radius:10px;overflow:hidden;flex:none;background:#fff;box-shadow:0 0 0 1px var(--ab-border)}\n#ccOpt .cc-opt-logo .bl{width:40px;height:40px;border-radius:10px}\n#ccOpt .cc-opt-idtxt{min-width:0}\n#ccOpt .cc-opt-tags{display:flex;flex-wrap:wrap;align-items:center;gap:5px}\n#ccOpt .cc-opt-rank,#ccOpt .cc-opt-fee{display:inline-flex;align-items:center;padding:2px 7px;border-radius:4px;font-size:10.5px;font-weight:600;line-height:1.35;white-space:nowrap}\n#ccOpt .cc-opt-rank{background:color-mix(in srgb,var(--ab-muted) 12%,transparent);color:var(--ab-muted);font-variant-numeric:tabular-nums}\n#ccOpt .cc-opt-row.is-top .cc-opt-rank{background:var(--ab-teal-soft);color:var(--ab-ink-teal)}\n#ccOpt .cc-opt-fee{background:color-mix(in srgb,var(--ab-muted) 10%,transparent);color:var(--ab-muted)}\n#ccOpt .cc-opt-fee.is-free{background:var(--ab-teal-soft);color:var(--ab-ink-teal)}\n#ccOpt .cc-opt-row.is-top .cc-opt-fee.is-free{background:var(--ab-teal-soft);color:var(--ab-ink-teal)}\n#ccOpt .cc-opt-name{margin:5px 0 1px;font-size:16px;font-weight:700;letter-spacing:-.015em;line-height:1.25;color:var(--ab-text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}\n#ccOpt .cc-opt-issuer{margin:0;font-size:11.5px;font-weight:500;line-height:1.35;color:var(--ab-muted)}\n#ccOpt .cc-opt-metric{margin-top:14px;padding-top:12px;border-top:1px solid var(--ab-border)}\n#ccOpt .cc-opt-metric-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}\n#ccOpt .cc-opt-val{display:flex;align-items:baseline;gap:8px;margin-top:3px}\n#ccOpt .cc-opt-net{font-size:28px;font-weight:700;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums;color:var(--ab-ink-teal)}\n#ccOpt .cc-opt-row.is-neg .cc-opt-net{color:var(--ab-neg)}\n#ccOpt .cc-opt-ret{display:inline-flex;align-items:center;padding:2px 6px;border-radius:4px;background:color-mix(in srgb,var(--ab-muted) 8%,transparent);border:1px solid var(--ab-border);color:var(--ab-muted);font-size:11px;font-weight:700;font-variant-numeric:tabular-nums}\n#ccOpt .cc-opt-break{margin:4px 0 0;max-width:48%;text-align:right;font-size:11.5px;line-height:1.4;font-variant-numeric:tabular-nums;color:var(--ab-muted)}\n#ccOpt .cc-opt-track{margin-top:12px;height:6px;border-radius:3px;background:color-mix(in srgb,var(--ab-muted) 14%,transparent);overflow:hidden}\n#ccOpt .cc-opt-fill{display:block;height:100%;width:100%;border-radius:3px;transform-origin:left center;transform:scaleX(0);background:var(--ab-teal);transition:transform .62s cubic-bezier(.34,1.56,.64,1),background-color .2s ease;will-change:transform}\n#ccOpt .cc-opt-row.is-top .cc-opt-fill{background:var(--ab-pos)}\n#ccOpt .cc-opt-breaksec{margin-top:14px;padding-top:12px;border-top:1px solid var(--ab-border)}\n#ccOpt .cc-opt-catgrid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-top:8px}\n#ccOpt .cc-opt-cat{min-width:0}\n#ccOpt .cc-opt-cat-l{display:block;font-size:10.5px;font-weight:500;line-height:1.3;color:var(--ab-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#ccOpt .cc-opt-cat-track{display:block;height:5px;margin:5px 0;border-radius:999px;background:color-mix(in srgb,var(--ab-muted) 16%,transparent);overflow:hidden}\n#ccOpt .cc-opt-cat-fill{display:block;height:100%;width:100%;border-radius:999px;background:var(--ab-indigo);transform-origin:left center;transform:scaleX(0);transition:transform .45s cubic-bezier(.34,1.56,.64,1)}\n#ccOpt .cc-opt-cat b{display:block;font-size:11.5px;font-weight:700;line-height:1.3;font-variant-numeric:tabular-nums;color:var(--ab-text);white-space:nowrap}\n#ccOpt .cc-opt-cat-rate{display:block;font-size:9.5px;line-height:1.3;color:var(--ab-muted);font-variant-numeric:tabular-nums;white-space:nowrap}\n#ccOpt .cc-opt-waiver{margin:10px 0 0;font-size:11.5px;line-height:1.45;color:var(--ab-muted)}\n#ccOpt .cc-opt-rowfoot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}\n#ccOpt .cc-opt-link{appearance:none;border:0;background:transparent;padding:0;min-height:32px;display:inline-flex;align-items:center;gap:4px;font:600 12px/1 var(--ab-sans);color:var(--ab-indigo);cursor:pointer}\n#ccOpt .cc-opt-link svg{width:13px;height:13px;flex:none}\n#ccOpt .cc-opt-link:hover{text-decoration:underline;text-underline-offset:3px}\n#ccOpt .cc-opt-link:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:2px;border-radius:4px}\n#ccOpt .cc-opt-cur{font-size:10.5px;color:var(--ab-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:50%}\n#ccOpt .cc-opt-rail{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}\n#ccOpt .cc-opt-arrow{width:36px;height:36px;border-radius:999px;border:1px solid var(--ab-border-strong);background:var(--ab-card);color:var(--ab-text);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color .14s ease,border-color .14s ease,color .14s ease,opacity .14s ease,transform .14s cubic-bezier(.34,1.56,.64,1)}\n#ccOpt .cc-opt-arrow svg{width:16px;height:16px;display:block}\n#ccOpt .cc-opt-arrow:hover:not(:disabled){border-color:var(--ab-indigo);color:var(--ab-indigo);background:color-mix(in srgb,var(--ab-muted) 6%,transparent)}\n#ccOpt .cc-opt-arrow:active:not(:disabled){transform:scale(.92)}\n#ccOpt .cc-opt-arrow:disabled{opacity:.35;cursor:not-allowed}\n#ccOpt .cc-opt-arrow:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:2px}\n#ccOpt .cc-opt-dots{display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 6px;max-height:372px;overflow-y:auto;scrollbar-width:none}\n#ccOpt .cc-opt-dots::-webkit-scrollbar{display:none}\n#ccOpt .cc-opt-dot{width:5px;height:5px;flex:none;border-radius:999px;border:0;padding:0;background:color-mix(in srgb,var(--ab-muted) 35%,transparent);cursor:pointer;transition:height .22s cubic-bezier(.34,1.56,.64,1),width .22s cubic-bezier(.34,1.56,.64,1),background-color .18s ease}\n#ccOpt .cc-opt-dot:hover{background:var(--ab-muted)}\n#ccOpt .cc-opt-dot.is-active{height:16px;background:var(--ab-indigo)}\n#ccOpt .cc-opt-dot:focus-visible{outline:2px solid var(--ab-indigo);outline-offset:2px}\n@media (max-width:1023px){\n#ccOpt.cc-opt-card{padding:20px 18px 22px}\n#ccOpt .cc-opt-grid{grid-template-columns:minmax(0,1fr);gap:24px}\n#ccOpt .cc-opt-stage{height:520px}\n}\n@media (max-width:760px){\n#ccOpt.cc-opt-card{padding:16px 14px 18px}\n#ccOpt .cc-opt-head{padding-bottom:12px;margin-bottom:16px}\n#ccOpt .cc-opt-shell{grid-template-columns:minmax(0,1fr);gap:10px}\n#ccOpt .cc-opt-rail{flex-direction:row;justify-content:space-between;gap:8px;padding:0 4px}\n#ccOpt .cc-opt-dots{flex-direction:row;max-height:none;overflow-x:auto;overflow-y:hidden;flex:1 1 auto;align-items:center;min-width:0}\n#ccOpt .cc-opt-dot.is-active{height:5px;width:16px}\n#ccOpt .cc-opt-arrow-prev svg{transform:rotate(-90deg)}\n#ccOpt .cc-opt-arrow-next svg{transform:rotate(90deg)}\n#ccOpt .cc-opt-stage{height:560px}\n#ccOpt .cc-opt-row{left:6px;right:6px;padding:16px 16px 10px}\n#ccOpt .cc-opt-name{font-size:15px}\n#ccOpt .cc-opt-net{font-size:26px}\n#ccOpt .cc-opt-catgrid{gap:6px}\n#ccOpt .cc-opt-cat b{font-size:10.5px}\n#ccOpt .cc-opt-cat-rate{font-size:9px}\n#ccOpt .cc-opt-break{max-width:46%;font-size:11px}\n#ccOpt .cc-opt-spot-row strong{font-size:13px}\n}\n@media (max-width:400px){\n#ccOpt .cc-opt-stage{height:580px}\n#ccOpt .cc-opt-sum b{font-size:17px}\n#ccOpt .cc-opt-catgrid{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:8px}\n#ccOpt .cc-opt-break{max-width:44%;font-size:10.5px}\n}\n@media (prefers-reduced-motion:reduce){\n#ccOpt .cc-opt-row,#ccOpt .cc-opt-fill,#ccOpt .cc-opt-cat-fill,#ccOpt .cc-opt-dot,#ccOpt .cc-opt-arrow,#ccOpt .cc-opt-preset,#ccOpt .cc-opt-spot,#ccOpt .cc-opt-range::-webkit-slider-thumb{animation:none !important;transition:none !important}\n}\n";
    doc.head.appendChild(ccOptCss);
  }
  root.SHDashboards = root.SHDashboards || {};
  var ICON_L = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  var FEATURED = ['hdfc-infinia-metal', 'icici-emeralde-private-metal', 'axis-atlas', 'icici-amazon-pay', 'hdfc-tata-neu-infinity', 'federal-scapia', 'sbi-cashback'];
  var SPENDS = [['online', 'Online shopping', 15000, 100000, 500, 'Online', 'Amazon, Flipkart, Myntra & apps'], ['dining', 'Dining & food', 6000, 50000, 500, 'Dining', 'Restaurants, Swiggy & Zomato'], ['travel', 'Travel', 5000, 100000, 500, 'Travel', 'Flights, hotels & train bookings'], ['fuel', 'Fuel', 4000, 30000, 500, 'Fuel', 'Petrol & diesel pumps'], ['upi', 'UPI spends', 5000, 50000, 500, 'UPI', 'Merchant QR payments']];

  function mount(el, ctx) {
    var C = root.SHCore, B = root.BankLogo;
    var banks = ctx.banks, cards = ctx.cards, esc = C.esc, inr = C.inr;
    var byId = {}; cards.forEach(function (c) { byId[c.id] = c; });
    var bankById = {}; banks.forEach(function (b) { bankById[b.id] = b; });
    var st = { spends: { online: 15000, dining: 6000, travel: 5000, fuel: 4000, upi: 5000 }, filter: 'all', bank: 'all', fee: 'all', sort: 'net', search: '', compare: [] };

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
      '<div class="ab-head"><div><p class="ab-kicker">Banking · Credit Cards</p><h2 class="ab-title">Cards, Rewards &amp; Net Value</h2>' +
      '<p class="ab-sub">' + cards.length + ' real Indian credit cards across ' + (function () { var n = []; cards.forEach(function (c) { if (n.indexOf(c.issuer) < 0) n.push(c.issuer); }); return n.length; })() + ' issuers. Tilt the cards, tune your monthly spends to see which card actually pays you after its annual fee (with GST and spend-based waivers), and compare up to three side by side.</p></div>' +
      '<span class="ab-badge ab-badge-amber">Reward values are estimates · issuer terms prevail</span></div>' +

      '<section class="ab-section cc-fan-band" aria-labelledby="ccFeatTitle">' +
        '<div class="cc-fan-head"><h3 class="cc-fan-title" id="ccFeatTitle">Featured cards</h3><span class="cc-fan-hint">Drag, click a side card, or use arrow keys</span></div>' +
        '<div class="cc-fan-stage" id="ccFanStage"></div>' +
        '<div class="cc-fan-details" id="ccFanDetails" aria-live="polite"></div>' +
      '</section>' +

      '<section class="ab-section" aria-labelledby="ccOptTitle"><div class="ab-card cc-opt-card" id="ccOpt">' +
        '<header class="cc-opt-head ab-between"><div><h3 class="ab-card-title" id="ccOptTitle">Spend-to-reward optimizer</h3><span class="ab-card-note">Estimated Annual Net Value = annual rewards on your spends − annual fee. Issuer reward caps are not modelled.</span></div><span class="ab-badge ab-badge-neutral cc-opt-count" id="ccOptCount"></span></header>' +
        '<div class="cc-opt-grid">' +
          '<aside class="cc-opt-left" aria-label="Your monthly spends">' +
            '<div class="cc-opt-sum"><div><span class="cc-opt-lab">Monthly spend</span><b id="ccOptMo">₹35,000</b></div><div><span class="cc-opt-lab">Annual spend</span><b id="ccOptYr">₹4,20,000</b></div></div>' +
            '<div><h4 class="cc-opt-h">Your monthly spends</h4>' +
              '<div class="cc-opt-presets" role="group" aria-label="Spend presets">' +
                '<button type="button" class="cc-opt-preset" data-cc-preset="starter" aria-pressed="false">Everyday ₹25k</button>' +
                '<button type="button" class="cc-opt-preset is-active" data-cc-preset="everyday" aria-pressed="true">Balanced ₹35k</button>' +
                '<button type="button" class="cc-opt-preset" data-cc-preset="frequent" aria-pressed="false">High ₹75k</button>' +
              '</div>' +
              '<div class="cc-opt-sliders" id="ccSliders"></div>' +
            '</div>' +
            '<div class="cc-opt-spot" id="ccSpot" aria-live="polite"><div class="cc-opt-spot-top"><span class="cc-opt-chip">#1 Best for you</span><span class="cc-opt-pct" id="ccSpotPct"></span></div><div class="cc-opt-spot-row"><strong id="ccSpotName"></strong><b id="ccSpotVal"></b></div><p id="ccSpotNote"></p></div>' +
          '</aside>' +
          '<section class="cc-opt-right" aria-label="Ranked credit cards carousel">' +
            '<div class="cc-opt-bar"><span class="cc-opt-hint">Drag, scroll, or use arrow keys to browse</span><span class="cc-opt-counter" id="ccOptCounter">1 / ' + cards.length + '</span></div>' +
            '<div class="cc-opt-shell">' +
              '<div class="cc-opt-stage" id="ccStage" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Credit card rankings vertical carousel"></div>' +
              '<div class="cc-opt-rail" aria-label="Carousel navigation">' +
                '<button type="button" class="cc-opt-arrow cc-opt-arrow-prev" id="ccPrev" aria-label="Previous card"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 12.5l-5-5-5 5"/></svg></button>' +
                '<div class="cc-opt-dots" id="ccDots" role="tablist" aria-label="Card rank indicators"></div>' +
                '<button type="button" class="cc-opt-arrow cc-opt-arrow-next" id="ccNext" aria-label="Next card"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7.5l5 5 5-5"/></svg></button>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div></section>' +

      '<section class="ab-section" aria-labelledby="ccGridTitle"><div class="ab-between"><div><h3 class="ab-card-title" id="ccGridTitle">All cards</h3><span class="ab-card-note" id="ccGridCount"></span></div></div>' +
        '<div class="ab-explorer-controls"><input class="ab-input" id="ccSearch" type="search" placeholder="Search cards, banks, networks, tags…" aria-label="Search credit cards" style="flex:1 1 240px;max-width:340px"><div class="ab-pills" id="ccFilterPills"></div><select class="ab-select" id="ccBankSel" aria-label="Filter by bank" style="max-width:190px"></select><select class="ab-select" id="ccFeeSel" aria-label="Filter by fee tier" style="max-width:190px"><option value="all">All fee tiers</option><option value="ltf">Lifetime free</option><option value="lt1000">Under ₹1,000</option><option value="1000-5000">₹1,000 – ₹5,000</option><option value="gt5000">Above ₹5,000</option></select><select class="ab-select" id="ccSortSel" aria-label="Sort cards" style="max-width:200px"><option value="net">Highest net value</option><option value="fee">Lowest fee</option><option value="lounge">Most lounges</option><option value="forex">Lowest forex markup</option></select></div>' +
        '<div class="ab-card-grid" id="ccGrid"></div>' +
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
    var opt = { built: false, active: 0, order: [], nodes: {}, dots: [], drag: null, didDrag: false, wheelLock: 0, winner: null };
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

    function buildOptCards(ranked) {
      var stage = $('#ccStage'), dotsWrap = $('#ccDots');
      if (!stage || !dotsWrap) return;
      stage.innerHTML = '';
      dotsWrap.innerHTML = '';
      opt.nodes = {}; opt.dots = [];
      ranked.forEach(function (x, i) {
        var c = x.c;
        var row = document.createElement('article');
        row.className = 'cc-opt-row';
        row.setAttribute('aria-roledescription', 'slide');
        row.setAttribute('data-opt-card', c.id);
        row.innerHTML =
          '<div class="cc-opt-rowtop"><div class="cc-opt-id"><span class="cc-opt-logo">' + cardLogo(c, 40) + '</span>' +
          '<div class="cc-opt-idtxt"><div class="cc-opt-tags"><span class="cc-opt-rank" data-el="rank"></span><span class="cc-opt-fee" data-el="fee"></span></div>' +
          '<h4 class="cc-opt-name">' + esc(c.name) + '</h4><p class="cc-opt-issuer">' + esc(c.issuer) + (c.network ? ' · ' + esc(c.network) : '') + '</p></div></div></div>' +
          '<div class="cc-opt-metric"><div class="cc-opt-metric-top"><div><span class="cc-opt-lab">Est. annual net value</span><div class="cc-opt-val"><b class="cc-opt-net" data-el="net">₹0</b><span class="cc-opt-ret" data-el="pct"></span></div></div>' +
          '<p class="cc-opt-break" data-el="breakdown"></p></div><div class="cc-opt-track"><span class="cc-opt-fill" data-el="bar"></span></div></div>' +
          '<div class="cc-opt-breaksec"><span class="cc-opt-lab">Annual reward breakdown</span><div class="cc-opt-catgrid">' +
          SPENDS.map(function (s) {
            return '<div class="cc-opt-cat"><span class="cc-opt-cat-l">' + esc(s[5]) + '</span><span class="cc-opt-cat-track"><i class="cc-opt-cat-fill" data-cat-fill="' + s[0] + '"></i></span><b data-cat-val="' + s[0] + '"></b><span class="cc-opt-cat-rate" data-cat-rate="' + s[0] + '"></span></div>';
          }).join('') +
          '</div><p class="cc-opt-waiver" data-el="waiver"></p></div>' +
          '<div class="cc-opt-rowfoot"><button type="button" class="cc-opt-link" data-card="' + esc(c.id) + '">Full card details<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 5l5 5-5 5"/></svg></button><span class="cc-opt-cur">' + esc(c.reward_currency || '') + '</span></div>';
        row.addEventListener('click', function (e) {
          if (e.target.closest && e.target.closest('[data-card],button,a')) return;
          if (opt.didDrag) return;
          var ri = opt.order.indexOf(c.id);
          if (ri >= 0 && ri !== opt.active) goToIndex(ri);
        });
        stage.appendChild(row);
        var refs = {
          row: row, rank: row.querySelector('[data-el="rank"]'), fee: row.querySelector('[data-el="fee"]'),
          net: row.querySelector('[data-el="net"]'), pct: row.querySelector('[data-el="pct"]'),
          breakdown: row.querySelector('[data-el="breakdown"]'), bar: row.querySelector('[data-el="bar"]'),
          waiver: row.querySelector('[data-el="waiver"]'), cats: {}
        };
        SPENDS.forEach(function (s) {
          var k = s[0];
          refs.cats[k] = { fill: row.querySelector('[data-cat-fill="' + k + '"]'), val: row.querySelector('[data-cat-val="' + k + '"]'), rate: row.querySelector('[data-cat-rate="' + k + '"]') };
        });
        opt.nodes[c.id] = refs;
        var dot = document.createElement('button');
        dot.type = 'button'; dot.className = 'cc-opt-dot';
        dot.setAttribute('role', 'tab'); dot.setAttribute('aria-label', 'Go to card rank ' + (i + 1));
        dot.tabIndex = i === 0 ? 0 : -1;
        dot.addEventListener('click', function () { goToIndex(opt.dots.indexOf(dot)); });
        dotsWrap.appendChild(dot);
        opt.dots.push(dot);
      });
      wireOptInteractions();
      opt.built = true;
      if (B) B.hydrate(el);
    }

    function layoutOpt(extraDragY) {
      var stage = $('#ccStage'), dotsWrap = $('#ccDots'), counter = $('#ccOptCounter'), prev = $('#ccPrev'), next = $('#ccNext');
      if (!stage || !opt.order.length) return;
      var dragRatio = (extraDragY || 0) / 150;
      var maxIdx = opt.order.length - 1;
      opt.order.forEach(function (cid, rankIdx) {
        var refs = opt.nodes[cid];
        if (!refs) return;
        var row = refs.row;
        var off = rankIdx - opt.active + dragRatio;
        var abs = Math.abs(off);
        var ty = 0, sc = 1, op = 1, bl = 0, z = 30;
        if (abs >= 0.001) {
          var sign = off < 0 ? -1 : 1;
          // Peeks stay legible as stacked edges, never as half-read text behind the active card.
          if (abs <= 1) { ty = sign * 108 * abs; sc = 1 - 0.10 * abs; op = 1 - 0.55 * abs; bl = 4 * abs; z = 24; }
          else if (abs <= 2) { var t1 = abs - 1; ty = sign * (108 + 72 * t1); sc = 0.90 - 0.09 * t1; op = 0.72 - 0.30 * t1; bl = 2.5 + 2.5 * t1; z = 16; }
          else if (abs <= 3) { var t2 = abs - 2; ty = sign * (180 + 54 * t2); sc = 0.81 - 0.08 * t2; op = 0.42 - 0.24 * t2; bl = 5 + 3 * t2; z = 10; }
          else { ty = sign * 252; sc = 0.68; op = 0; bl = 10; z = 1; }
        }
        var centered = rankIdx === opt.active;
        var visible = abs < 3.6;
        row.classList.toggle('is-active', centered);
        row.classList.toggle('is-top', rankIdx === 0);
        row.classList.toggle('is-peek', !centered && visible);
        if (opt.drag && opt.drag.touch === false) row.classList.add('is-dragging');
        else row.classList.remove('is-dragging');
        row.style.transform = 'translateY(calc(-50% + ' + ty.toFixed(1) + 'px)) scale(' + sc.toFixed(3) + ')';
        row.style.opacity = op.toFixed(3);
        row.style.filter = bl > 0.05 ? 'blur(' + bl.toFixed(2) + 'px)' : 'blur(0px)';
        row.style.zIndex = String(z);
        row.style.pointerEvents = visible ? 'auto' : 'none';
        row.setAttribute('aria-hidden', centered ? 'false' : 'true');
      });
      if (counter) counter.textContent = (opt.active + 1) + ' / ' + opt.order.length;
      if (prev) prev.disabled = opt.active <= 0;
      if (next) next.disabled = opt.active >= maxIdx;
      opt.dots.forEach(function (d, i) {
        var on = i === opt.active;
        d.classList.toggle('is-active', on);
        d.classList.toggle('is-top', i === 0 && on);
        d.setAttribute('aria-selected', on ? 'true' : 'false');
        d.tabIndex = on ? 0 : -1;
      });
      if (dotsWrap && opt.dots[opt.active]) {
        var ad = opt.dots[opt.active];
        if (dotsWrap.scrollHeight > dotsWrap.clientHeight + 1) {
          var top = ad.offsetTop - (dotsWrap.clientHeight - ad.offsetHeight) / 2;
          dotsWrap.scrollTop = Math.max(0, top);
        } else if (dotsWrap.scrollWidth > dotsWrap.clientWidth + 1) {
          var left = ad.offsetLeft - (dotsWrap.clientWidth - ad.offsetWidth) / 2;
          dotsWrap.scrollLeft = Math.max(0, left);
        }
      }
    }
    function goToIndex(i) {
      opt.active = Math.max(0, Math.min(opt.order.length - 1, i));
      layoutOpt(0);
    }

    function updateOptimizer() {
      var totalMonthly = 0;
      SPENDS.forEach(function (s) { totalMonthly += st.spends[s[0]] || 0; });
      var totalAnnual = totalMonthly * 12;
      var moEl = $('#ccOptMo'), yrEl = $('#ccOptYr');
      if (moEl) moEl.textContent = inr(totalMonthly);
      if (yrEl) yrEl.textContent = inr(totalAnnual);
      var ap = activePreset();
      $$('#ccOpt [data-cc-preset]').forEach(function (b) {
        var on = b.getAttribute('data-cc-preset') === ap;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var ranked = cards.map(function (c) { return { c: c, net: netValue(c), rew: annualRewards(c), waived: isFeeWaived(c), fee: effectiveFee(c) }; }).sort(function (a, b) { return b.net - a.net; });
      var maxNet = Math.max(1, ranked[0] ? ranked[0].net : 1);
      if (!opt.built) buildOptCards(ranked);
      opt.order = ranked.map(function (x) { return x.c.id; });
      if (opt.active > ranked.length - 1) opt.active = Math.max(0, ranked.length - 1);
      var top = ranked[0];
      var spot = $('#ccSpot');
      if (top && spot) {
        if (opt.winner && opt.winner !== top.c.id && !optReduced()) {
          spot.classList.remove('is-pulse'); void spot.offsetWidth; spot.classList.add('is-pulse');
        }
        opt.winner = top.c.id;
        var sn = $('#ccSpotName'), sp = $('#ccSpotPct'), sv = $('#ccSpotVal'), stx = $('#ccSpotNote');
        if (sn) sn.textContent = top.c.name;
        if (sp) sp.textContent = C.pct(effectiveReturnPct(top.c), 2);
        if (sv) sv.textContent = inr(top.net);
        if (stx) stx.textContent = optVerdict(top, totalAnnual);
      }
      var countEl = $('#ccOptCount');
      if (countEl) countEl.textContent = ranked.length + ' cards ranked';
      ranked.forEach(function (x, i) {
        var refs = opt.nodes[x.c.id];
        if (!refs) return;
        var noFee = x.c.lifetime_free || !x.c.annual_fee_inr;
        refs.row.classList.toggle('is-top', i === 0);
        refs.row.classList.toggle('is-neg', x.net < 0);
        refs.rank.textContent = i === 0 ? '#1 Best match' : '#' + (i + 1);
        refs.fee.textContent = noFee ? (x.c.lifetime_free ? 'Lifetime free' : 'No annual fee') : (x.waived ? 'Fee waived' : 'Fee ' + inr(x.fee));
        refs.fee.className = 'cc-opt-fee' + ((noFee || x.waived) ? ' is-free' : '');
        refs.net.textContent = inr(x.net);
        refs.pct.textContent = C.pct(effectiveReturnPct(x.c), 2);
        refs.breakdown.textContent = 'Rewards ' + inr(x.rew) + ' − ' + (noFee ? 'no fee' : (x.waived ? 'fee waived' : 'fee ' + inr(x.fee)));
        var ratio = x.net > 0 ? Math.max(0.02, x.net / maxNet) : 0;
        refs.bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
        var maxCat = 1, vals = {};
        SPENDS.forEach(function (s) {
          var rate = (x.c.reward_rates_pct && x.c.reward_rates_pct[s[0]]) || 0;
          var v = Math.round((st.spends[s[0]] || 0) * 12 * rate / 100);
          vals[s[0]] = { v: v, rate: rate };
          if (v > maxCat) maxCat = v;
        });
        SPENDS.forEach(function (s) {
          var k = s[0], ref = refs.cats[k], cd = vals[k];
          if (!ref) return;
          var p = cd.v > 0 ? Math.max(0.04, cd.v / maxCat) : 0;
          ref.fill.style.transform = 'scaleX(' + p.toFixed(3) + ')';
          ref.val.textContent = inr(cd.v);
          ref.rate.textContent = (Math.round(cd.rate * 10) / 10) + '% rate';
        });
        refs.waiver.textContent = optWaiver(x, totalAnnual);
      });
      layoutOpt(0);
    }

    function wireOptInteractions() {
      var stage = $('#ccStage');
      if (!stage) return;
      var prev = $('#ccPrev'), next = $('#ccNext');
      if (prev) prev.addEventListener('click', function () { goToIndex(opt.active - 1); });
      if (next) next.addEventListener('click', function () { goToIndex(opt.active + 1); });
      stage.addEventListener('keydown', function (e) {
        var k = e.key, d = 0;
        if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'PageUp') d = -1;
        else if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'PageDown') d = 1;
        else if (k === 'Home') { e.preventDefault(); goToIndex(0); return; }
        else if (k === 'End') { e.preventDefault(); goToIndex(opt.order.length - 1); return; }
        if (!d) return;
        e.preventDefault();
        goToIndex(opt.active + d);
      });
      var dotsWrap = $('#ccDots');
      if (dotsWrap) dotsWrap.addEventListener('keydown', function (e) {
        var cur = opt.dots.indexOf(document.activeElement);
        if (cur < 0) return;
        var k = e.key, nxt = -1;
        if (k === 'ArrowUp' || k === 'ArrowLeft') nxt = Math.max(0, cur - 1);
        else if (k === 'ArrowDown' || k === 'ArrowRight') nxt = Math.min(opt.dots.length - 1, cur + 1);
        else if (k === 'Home') nxt = 0;
        else if (k === 'End') nxt = opt.dots.length - 1;
        if (nxt < 0) return;
        e.preventDefault();
        goToIndex(nxt);
        if (opt.dots[nxt]) opt.dots[nxt].focus();
      });
      stage.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaY) < 12) return;
        var dir = e.deltaY > 0 ? 1 : -1;
        var nxt = opt.active + dir;
        if (nxt < 0 || nxt >= opt.order.length) return; // let the page scroll at either end
        e.preventDefault();
        if (opt.wheelLock) return;
        opt.wheelLock = 1;
        goToIndex(nxt);
        setTimeout(function () { opt.wheelLock = 0; }, 200);
      }, { passive: false });

      var lastY = 0, lastT = 0, vel = 0, pid = null;
      stage.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target.closest && e.target.closest('button,a,[data-card]')) return;
        pid = e.pointerId;
        lastY = e.clientY; lastT = Date.now(); vel = 0; opt.didDrag = false;
        opt.drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', dy: 0, dx: 0 };
      });
      root.addEventListener('pointermove', function (e) {
        if (!opt.drag || e.pointerId !== pid) return;
        var dy = e.clientY - opt.drag.y, dx = e.clientX - opt.drag.x;
        opt.drag.dy = dy; opt.drag.dx = dx;
        if (Math.abs(dy) > 6 || Math.abs(dx) > 6) opt.didDrag = true;
        if (opt.drag.touch) return;
        var now = Date.now();
        vel = (e.clientY - lastY) / Math.max(1, now - lastT);
        lastY = e.clientY; lastT = now;
        var res = dy;
        if ((opt.active === 0 && dy > 0) || (opt.active === opt.order.length - 1 && dy < 0)) res = dy * 0.35;
        layoutOpt(res);
      });
      function endDrag() {
        if (!opt.drag) return;
        var d = opt.drag;
        opt.drag = null; pid = null;
        if (d.touch) {
          if (Math.abs(d.dx) > 40 && Math.abs(d.dx) > Math.abs(d.dy)) goToIndex(opt.active + (d.dx < 0 ? 1 : -1));
          setTimeout(function () { opt.didDrag = false; }, 60);
          return;
        }
        if (d.dy < -48 || vel < -0.45) goToIndex(opt.active + 1);
        else if (d.dy > 48 || vel > 0.45) goToIndex(opt.active - 1);
        else layoutOpt(0);
        setTimeout(function () { opt.didDrag = false; }, 60);
      }
      root.addEventListener('pointerup', endDrag);
      root.addEventListener('pointercancel', endDrag);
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

    function renderGrid() {
      var list = cards.filter(passes);
      if (st.sort === 'fee') list.sort(function (a, b) { return (a.lifetime_free ? 0 : a.annual_fee_inr || 0) - (b.lifetime_free ? 0 : b.annual_fee_inr || 0); });
      else if (st.sort === 'lounge') list.sort(function (a, b) { return loungeScore(b) - loungeScore(a); });
      else if (st.sort === 'forex') list.sort(function (a, b) { return (a.forex_markup_pct || 0) - (b.forex_markup_pct || 0); });
      else list.sort(function (a, b) { return netValue(b) - netValue(a); });
      $('#ccGridCount').textContent = list.length + ' of ' + cards.length + ' cards shown';
      $('#ccGrid').innerHTML = list.length ? list.map(function (c) {
        var checked = st.compare.indexOf(c.id) > -1, dis = !checked && st.compare.length >= 3;
        return '<article class="ab-card ab-card-tile" data-card="' + c.id + '">' + ccArt(c, 'list-card') +
          '<div><h3><button type="button" class="ab-tile-title" data-open-card="' + c.id + '">' + esc(c.name) + '</button></h3><div class="ab-row" style="gap:5px;margin-top:6px"><span class="ab-badge ' + (c.lifetime_free ? 'ab-badge-teal' : 'ab-badge-neutral') + '">' + esc(feeLabel(c)) + '</span>' + (isFeeWaived(c) ? '<span class="ab-badge ab-badge-teal">Fee waived ✓</span>' : '') + (c.category_tags || []).slice(0, 2).map(function (t) { return '<span class="ab-badge ab-badge-neutral">' + esc(t.replace(/-/g, ' ')) + '</span>'; }).join('') + '</div></div>' +
          '<div class="ab-tile-foot"><span class="ab-small ab-muted">Net ' + inr(netValue(c)) + ' / yr</span><label class="ab-compare-toggle" data-stop="1"><input type="checkbox" data-card-cmp="' + c.id + '"' + (checked ? ' checked' : '') + (dis ? ' disabled' : '') + ' aria-label="Add ' + esc(c.name) + ' to compare"> Compare</label></div></article>';
      }).join('') : '<div class="ab-empty">No cards match these filters. Clear a filter to see more.</div>';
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
      if (e.target.id === 'ccSearch') { st.search = e.target.value.trim(); renderGrid(); }
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'ccBankSel') { st.bank = e.target.value; renderGrid(); return; }
      if (e.target.id === 'ccFeeSel') { st.fee = e.target.value; renderGrid(); return; }
      if (e.target.id === 'ccSortSel') { st.sort = e.target.value; renderGrid(); return; }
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
      var tag = e.target.closest && e.target.closest('[data-tag]'); if (tag) { st.filter = tag.getAttribute('data-tag'); renderFills(); renderGrid(); return; }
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
    renderFan(); renderSliders(); updateOptimizer(); renderFills(); renderSelects(); renderGrid(); renderFaq(); injectFaqCss(); injectSchema();
    C.onThemeChange(function () { var dn = document.getElementById('ccDonut'); if (drawerChart && dn && dn.isConnected && donutCard) drawDonut(donutCard); });
  }

  root.SHDashboards.cards = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
