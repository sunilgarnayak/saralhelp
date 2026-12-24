/* Dashboard 4 — Bank Directory & Live IFSC lookup.
   Source: wp/dash-directory.js. Deploy to R2 as media/site/dash-directory.vN.js. Mounted on #banking/bank-directory.
   v5: owner ask — Institution showcase carousel above the explorer (Team Carousel vertical 3D stack:
   centre card + 2 stacked above/below, grayscale side logos, arrows / counter / keys / vertical swipe).
   Cards are white; the bank/NBFC logo fills the top 33% of the card; centre card opens the dossier,
   side cards centre themselves. Logos hydrated lazily (5 visible slots only).
   v6: owner ask — bigger cards (440x250, logo 80px on the white 33% band) and a SIDE DOSSIER POP:
   the showcase becomes 2-col (carousel left, dossier right ~700px); whenever the centre card changes
   the same dossier markup as the modal (dossierInner extracted from openBank) fades/slides in from
   the right (.bcar-pop.is-swap, 450ms ease-out-quart; reduced-motion off). Pop actions (copy,
   IFSC prefix, PDF, links) reuse the delegated click handlers.
   v8: transparent stack cards (glass centre).
   v9: owner pass - SOLID white cards again (opaque, no glass/blur), cards enlarged to 460x300 with
   the logo band still 33.33% (=100px) and card logos bumped to 96px (mobile 64px); stack offsets
   -150/-275, .bcar height 640, left column 500px; MD/CEO leadership block slot wired in the dossier
   (BANK_LEADERS map, hidden until owner-supplied entries exist).
   v10: owner ask — the explorer filter bar (search, state select, category pills) moved ABOVE the
   showcase and wired to the carousel: renderShow() now draws from filtered(), so search/state/cat
   filter both the carousel (cards + side dossier + counter) and the explorer grid; pillar cards
   also re-filter the carousel; empty result shows a no-match state in the carousel + dossier.
   v11: full 87/87 logo set — every institution's logo self-hosted on R2 (media/site/logos/<id>.<svg|png>
   from worldvectorlogo/Finmarks/Wikimedia Commons/official sites) embedded in WVL_LOGOS; card logos
   render natural-aspect within max-height 96px x max-width 326px so wordmarks use the whole band;
   any failed image falls back to the BankLogo chain.
   v12: owner polish - card body now pure #fff (was #FBFCFF, seam under the logo band); full-bleed
   light Apple-aurora band behind the whole showcase section (#dirShowSec, dark variant too); dossier
   pop is translucent glass with the carousel's exact 640px height (scrolls inside), its logo centred
   and enlarged to 72px (mobile: auto height).
   v13: dossier re-flowed so it fits 640px with no scrollbar (overflow hidden / scrollbar hidden).
   v15: dossierPop() purpose-built for the side panel (modal keeps dossierInner) with centred logo
   header, 46px leader chip, 3-col fact tiles, rates | actions row; 34 verified MD/CEO portraits
   uploaded to media/site/leaders/ and embedded in BANK_LEADERS (name/role verified from Wikipedia +
   official bank sites; only entries with a real downloaded portrait included).
   v16: owner polish - aurora band now truly full-bleed (margin-inline calc(50% - 50vw), no radius);
   dossier back to an elegant vertical flow (centred logo/category/state/badges/leader, facts 3-col,
   rates | 2-col actions, space-evenly inside 640px, zero scroll).
   v18: owner ask — the Institution explorer section (card grid + pager) removed; the filter bar above
   the showcase carousel is now the only browse UI (search/state/category filter the carousel +
   dossier); renderGrid() no-ops without #dirGrid; pillar cards scroll to the showcase; FAQ wording
   updated ('Each card in the institution showcase...').
   v19: owner polish — showcase enlarged (content 1320px, carousel 560 col, cards 500x330, logo 106px,
   pop 720px tall matching the 720px carousel), dossier typography given air (24px title, 76px logo,
   72px leader photo, 14px tiles, 40px action buttons, space-evenly), aurora rebuilt as a masked
   full-bleed ::before that fades to transparent at the top/bottom edges so it fuses with the page,
   showcase header strip removed (title/note/count badge; counter lives in carousel nav), and the
   'How the directory works' FAQ rebuilt as the uploaded glass FAQ reference: sidebar category tabs
   (General / IFSC & branches / Deposit safety), search, animated +/- accordion (grid-rows expand),
   dark-theme vars, mobile collapse.
   v22: owner polish — FAQ note ("RBI structure · DICGC rules · live IFSC") and the sidebar
   "CATEGORIES" label removed; FAQ section centred (title centred, #dirFaq max-width 1000px auto);
   carousel cards are now MOUSE-DRAG scrollable (pointer events: drag up/left = next, down/right =
   prev, 70px per step, grab/grabbing cursor, dragstart suppressed, click after drag suppressed;
   touch keeps its swipe handler).
   v23: owner polish — card corner radius reduced 22 -> 14px (stacked-card corners looked odd),
   logos forced dead-centre in the 33% band (img/.bl margin auto), name/meta/DICGC block moved
   down inside the card body (flex-start, 40px top padding; 22px on mobile).
   v24: owner second look — the "circle parts" were the SAME-WIDTH staggered card corners
   (scaled side cards poked inwards beside the centre card): stack is now equal-width, aligned
   vertical offsets (no scale/translateZ) so corners align cleanly; bank-of-baroda.svg contained
   two stacked lockups (source artwork) — cropped viewBox to the single top lockup, uploaded as
   bank-of-baroda.v2.svg and pointed the map at it. All 87 logos visually audited via contact
   sheets; no other duplicate-artwork files found.
   v25: owner polish — filter toolbar redesigned to a premium glass capsule: search with magnifier
   icon (borderless, focus-tint), hairline dividers, minimal state select with custom chevron, and
   an ink segmented tab track (dark active tab matching the site pill bars, muted tabular counts)
   replacing the loud purple pills; dark-theme variants; wraps cleanly under 820px (pills scroll
   horizontally).
   v26: owner de-slop pass on the dossier — fact tiles lose the indigo/teal/amber/rose rainbow
   (one quiet bordered surface), rate bars lose the traffic-light colours (single indigo accent),
   the pop category label drops its accent colour for muted, and canara-bank.svg (a cyan banner
   with a baked-in Syndicate merger strip) is cropped to the clean "Canara Bank" lockup recoloured
   for white backgrounds, uploaded as canara-bank.v2.svg and pointed the map at it.
   v27: owner ask — "Five banking pillars" rebuilt from the owner-supplied standalone HTML: the rail
   of pillar cards becomes the falling top-to-bottom bars chart (top-anchored columns, gravity
   bounce / staggered cascade / simultaneous drop styles, bounce-intensity slider, replay button).
   Live counts from meta.categories (largest tag + y-axis ticks computed), clicking a bar filters
   the showcase exactly like the old rail (st.cat + detail panel with share/insurance stats).
   Namespaced #fpil CSS with html[data-theme=dark] variants; theme toggle, ambient blobs and the
   Space-replay shortcut dropped (the page supplies its own theme/aurora; Space breaks scrolling).
   Owner follow-up: the drop-style switcher, bounce slider, replay button, "Tap a pillar" hint and
   the footnote were removed — only the centred title, the chart (one bounce drop on mount) and the
   detail panel remain.
   v30: card polish — card logos 106 -> 64px so wide banner logos sit centred with air in the band
   (they touched both edges before); the centre (front) card gets a soft pastel aurora wash; nav
   arrows fixed — the mouse-drag pointerdown captured the pointer over .bcar-nav, which retargeted
   real clicks to the carousel box (verified: real click dead, programmatic click worked); pointer
   capture now skips the nav entirely.
   v31: background carousel cards blurred (blur(2.5px) on non-centre/non-hidden cards, on top of
   the existing grayscale treatment) and the centre card's grey drop shadow removed per owner.
   v32: animated accent ring on the centre card - rotating conic gradient (indigo/sky/emerald,
   matching the aurora wash) masked to a 2.5px border edge; static gradient fallback where
   @property isn't supported, frozen under prefers-reduced-motion.
   v34: side-panel dossier rebuilt from the owner-supplied "Bank of India Profile Card" design —
   flat institutional layout (identity header with leader pill, hairline key-facts grid with
   copy buttons, stacked rate bars, quick-actions split). The separate centred pop title was
   folded into the header; the modal dossierInner and empty-state title are untouched.
   v35: Business mix section added below the rates/actions split — deposits vs advances bars plus
   deposit/advance composition, fed by /media/site/bank-mix.json (data endpoint, short cache,
   updatable without code changes; monthly updater + NSE probe in agent/bank-mix/). Banks without
   an entry in the JSON render nothing — figures are only ever published ones.
   v36: banks whose dossier + business mix exceed the fixed 760px panel stack from the top and
   scroll inside the panel (is-tall) instead of flex children shrinking and overlapping.
   v37: is-tall children keep natural size (flex-shrink:0) and height is measured with the panel
   momentarily set to auto — shrinking scrollHeight never exceeded clientHeight.
   v39: mix entries are label-aware and NBFC-ready — depLabel/advLabel/advMixLabel overrides,
   deposits row optional (NBFCs without a deposit book), aumCr accepted as the advances figure.
   v33: front-card logo vertically centred - the fixed top-33% logo band becomes a growing
   band (logo centres in the space above the text), name/meta/badge anchor at the card bottom;
   mobile body padding updated to match.
   v40: owner layout — logo centred on the very top, identity block (name / category · HQ /
   badges) on the left with the MD/CEO card on the right, then a BENTO GRID of the bank's real
   figures (rates tile spans 2x2 with the brand-colour rule + 6% wash, founded / deposit cover /
   regulator / customer care as single tiles, IFSC prefix and website as wide tiles, quick
   actions full width). The business mix section and its bank-mix.json fetch were removed by
   owner request (the JSON + agent/bank-mix pipeline stay in place, unreferenced by the UI).
   v41-v42: owner ask — the view header block (kicker / title / sub / IFSC-data badge), the "Live API"
   pill, the format hint line and the Try sample chips are gone; the lookup card is centred and its
   field is the news masthead's search beam (conic rotating ring, 38px glass pill inside a 40px ring,
   16px magnifier, clear button) matched to the live masthead's measured geometry, with the primary
   "Look up IFSC" button beside it. An sr-only h2 keeps the view's heading for screen readers.
   v43: owner ask — the glass panel around the Five banking pillars chart is gone; the chart sits
   directly on the page at full section width.
   v45: owner ask — the IFSC lookup card has no panel either, so the dock sits straight on the page,
   and the beam's motion is fixed: a conic gradient on a square pseudo-element only ever read as a
   static rainbow outline at a 320x40 aspect, so a gradient strip now runs along the 2px frame
   (transform only, paused under prefers-reduced-motion).
   v4: dossier opens as a CENTERED modal (C.openModal + modalShell) with a 2-col grid:
   colourful fact tiles (Founded/Regulator/Cover/IFSC/helpline/website), an indicative
   rate-snapshot bar block (FD 3Y / FD special / home loan from — same modelled rates the
   dl already showed), and remaining facts in the dl. Scoped CSS injected as #sh-dir-css.
   v3: openBank() dossier now uses C.drawerShell (proper head, close button, scroll body,
   provenance foot) — v2 hand-rolled the HTML, so the drawer had no close path and no scroll.
   v2: state filter dropdown (28 RRB states), IOBA sample chip, Ctrl/Cmd+K search focus,
   dossier drawer upgrades (helpline copy, IFSC-prefix branch lookup handoff, credit-cards cross-link
   from real issuer data, PDF dossier export), visible FAQ + WebApplication/FAQPage/BankOrCreditUnion
   ItemList JSON-LD (mirrors rendered text).
   Not built by design: leadership portraits / CASA / GNPA / business-mix enrichment (no verified source
   in banks-master.json; fabricating them violates the site's no-fabrication guardrail) and the weekly
   AI data cron (same extractive-only rule as every other studio). */
(function (root) {
  'use strict';
  var doc = root.document;
  // Scoped modal-pop styles (aurora-banking.css is an owner file — not edited).
  if (doc.head && !doc.getElementById('sh-dir-css')) {
    var dirCss = doc.createElement('style');
    dirCss.id = 'sh-dir-css';
    dirCss.textContent =
      '.dir-grid{display:grid;grid-template-columns:1fr;gap:16px}' +
      '@media(min-width:760px){.dir-grid{grid-template-columns:1fr 1fr;align-items:start}}' +
      '.dir-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}' +
      '.dir-tile{border-radius:12px;padding:9px 12px;border:1px solid var(--ab-border)}' +
      '.dir-tile span{display:block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--ab-muted);margin-bottom:2px}' +
      '.dir-tile b{font-size:13px;font-weight:700;line-height:1.3;word-break:break-word}' +
      '.dir-bar{display:grid;grid-template-columns:minmax(72px,96px) 1fr 58px;gap:8px;align-items:center;margin-bottom:8px}' +
      '.dir-bar-l{font-size:12px;color:var(--ab-muted)}' +
      '.dir-bar-t{height:10px;border-radius:6px;background:var(--ab-indigo-soft);overflow:hidden;display:block}' +
      '.dir-bar-t i{display:block;height:100%;border-radius:6px}' +
      '.dir-bar b{font-size:12px;text-align:right}' +
      '.dir-bars{margin-bottom:12px}' +
      /* Institution showcase - 3D stack carousel (Team Carousel layout), white cards, logo = top 33% */
      '.bcar-wrap{display:grid;grid-template-columns:1fr;gap:24px;align-items:stretch}' +
      '@media(min-width:1080px){.bcar-wrap{grid-template-columns:minmax(0,560px) minmax(0,1fr)}}' +
      '.bcar{position:relative;height:760px;display:flex;flex-direction:column;align-items:center;perspective:1200px;overflow:hidden;outline:none;cursor:grab;-webkit-user-select:none;user-select:none;touch-action:pan-y}' +
      '.bcar.is-dragging{cursor:grabbing}' +
      '.bcar:focus-visible{outline:2px solid var(--ab-indigo,#4F46E5);outline-offset:4px;border-radius:20px}' +
      '.bcar-track{position:relative;flex:1;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;transform-style:preserve-3d}' +
      '.bcar .bcard{position:absolute;width:500px;height:330px;background:#fff;border:1px solid rgba(15,23,42,.06);border-radius:14px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,.15);display:flex;flex-direction:column;padding:0;cursor:pointer;font-family:inherit;text-align:center;transition:transform .8s cubic-bezier(.25,.46,.45,.94),opacity .8s cubic-bezier(.25,.46,.45,.94)}' +
      '.bcar .bcard.center{z-index:10;transform:none;background:radial-gradient(120% 90% at 12% 0%,rgba(99,102,241,.13),transparent 55%),radial-gradient(120% 90% at 88% 4%,rgba(14,165,233,.11),transparent 55%),radial-gradient(140% 100% at 50% 108%,rgba(16,185,129,.10),transparent 60%),#fff;box-shadow:none}' +
      '.bcar .bcard.center .bcard-logo,.bcar .bcard.center .bcard-body{background:transparent}' +
      /* Animated accent ring on the front card: rotating conic gradient masked to the border edge. */
      '@property --bcar-ang{syntax:\'<angle>\';inherits:false;initial-value:0deg}' +
      '@keyframes bcarSpin{to{--bcar-ang:360deg}}' +
      '.bcar .bcard.center::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:2.5px;background:conic-gradient(from var(--bcar-ang),#6366f1,#0ea5e9,#10b981,#6366f1);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:bcarSpin 6s linear infinite;pointer-events:none}' +
      '@media (prefers-reduced-motion:reduce){.bcar .bcard.center::after{animation:none}}' +
      '.bcar .bcard.up-1{z-index:5;transform:translateY(-168px);opacity:.92}' +
      '.bcar .bcard.down-1{z-index:5;transform:translateY(168px);opacity:.92}' +
      '.bcar .bcard.up-2{z-index:1;transform:translateY(-300px);opacity:.68}' +
      '.bcar .bcard.down-2{z-index:1;transform:translateY(300px);opacity:.68}' +
      '.bcar .bcard.hidden{z-index:0;opacity:0;transform:scale(.72);pointer-events:none}' +
      '.bcar .bcard:not(.center):not(.hidden){filter:blur(2.5px)}' +
      '.bcar .bcard:not(.center):not(.hidden) .bcard-logo{filter:grayscale(1);opacity:.8}' +
      '.bcard-logo{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;background:#fff;padding:14px 10px 0}' +
      '.bcard-logo img,.bcard-logo .bl{margin:0 auto}' +
      '.bcard-body{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;padding:6px 16px 26px;background:#fff}' +
      '.bcard-name{font-size:18px;font-weight:800;color:#0F172A;line-height:1.2}' +
      '.bcard-meta{font-size:12.5px;color:#64748B}' +
      '.bcard-tags{display:flex;gap:6px;margin-top:3px}' +
      '.bcar-nav{position:relative;z-index:20;display:flex;align-items:center;gap:14px;padding:2px 0 4px}' +
      '.bcar-btn{width:38px;height:38px;border-radius:50%;border:1px solid var(--ab-border,rgba(15,23,42,.12));background:#fff;color:#0F172A;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .2s ease,box-shadow .2s ease}' +
      '.bcar-btn:hover{transform:scale(1.08);box-shadow:0 6px 16px rgba(15,23,42,.14)}' +
      '.bcar-btn:focus-visible{outline:2px solid var(--ab-indigo,#4F46E5);outline-offset:2px}' +
      '.bcar-count{font-size:12.5px;font-weight:700;color:var(--ab-muted,#64748B);font-variant-numeric:tabular-nums;min-width:74px;text-align:center}' +
      /* Side dossier pop: slides/fades in from the right each time the centre card changes */
      '#dirShowSec{position:relative;margin-inline:calc(50% - 50vw);padding:28px max(16px,calc(50vw - 660px)) 34px;border-radius:0;background:none;overflow:visible}' +
      '#dirShowSec::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(42% 70% at 12% 12%,rgba(56,189,248,.20) 0%,transparent 60%),radial-gradient(38% 60% at 52% 2%,rgba(52,211,153,.13) 0%,transparent 62%),radial-gradient(44% 72% at 88% 18%,rgba(167,139,250,.20) 0%,transparent 62%),radial-gradient(46% 70% at 78% 92%,rgba(244,114,182,.14) 0%,transparent 64%),radial-gradient(40% 60% at 14% 90%,rgba(56,189,248,.10) 0%,transparent 60%);-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 96px,#000 calc(100% - 96px),transparent 100%);mask-image:linear-gradient(180deg,transparent 0,#000 96px,#000 calc(100% - 96px),transparent 100%)}' +
      '#dirShowSec>*{position:relative;z-index:1}' +
      'html[data-theme="dark"] #dirShowSec::before{background:radial-gradient(42% 70% at 12% 12%,rgba(56,189,248,.16) 0%,transparent 60%),radial-gradient(44% 72% at 88% 18%,rgba(139,92,246,.18) 0%,transparent 62%),radial-gradient(46% 70% at 78% 92%,rgba(244,114,182,.11) 0%,transparent 64%)}' +
      '.bcar-pop{min-width:0;height:760px;overflow:hidden auto;background:rgba(255,255,255,.84);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(15,23,42,.08);border-radius:22px;padding:20px 28px 16px;box-shadow:0 14px 34px rgba(15,23,42,.10);display:flex;flex-direction:column;justify-content:space-evenly;scrollbar-width:none;-ms-overflow-style:none}' +
      '.bcar-pop::-webkit-scrollbar{display:none}' +
      '.bcar-pop>*{flex:0 0 auto;min-height:0}' +
      'html[data-theme="dark"] .bcar-pop{background:rgba(15,23,42,.55);border-color:rgba(255,255,255,.12)}' +
      '@media(max-width:1079px){.bcar-pop{height:auto;max-height:none}}' +
      '.bcar-pop.is-swap{animation:bcarPop .45s cubic-bezier(.22,1,.36,1)}' +
      '@keyframes bcarPop{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}' +
      '.bcar-pop-title{font-size:24px;font-weight:800;margin:0 0 8px;color:var(--ab-text,#0F172A);text-align:center;letter-spacing:-.015em}' +
      /* pop layout: centred header (logo / category / state / badges / leader chip) then
         facts (3-col tiles + dl) and a rates | actions row; breathable type scale inside 720px */
      '.bcar-pop .pop-head{display:flex;flex-direction:column;align-items:center;gap:3px;margin-bottom:10px;text-align:center}' +
      '.bcar-pop .pop-head .wvlogo,.bcar-pop .pop-head .bl{margin-inline:auto}' +
      '.bcar-pop .pop-head-txt{display:flex;flex-direction:column;align-items:center;gap:2px}' +
      '.bcar-pop .pop-cat{font-size:11.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--ab-muted,#64748B)}' +
      '.bcar-pop .pop-state{font-size:13.5px;color:var(--ab-muted,#64748B)}' +
      '.bcar-pop .pop-badges{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:8px}' +
      '.bcar-pop .bcar-leader{margin:12px auto 0;padding:10px 22px 10px 12px;gap:14px;border-radius:999px;max-width:100%}' +
      '.bcar-pop .bcar-leader-photo{width:72px;height:72px;flex:0 0 72px;border-radius:50%}' +
      '.bcar-pop .bcar-leader b{font-size:15px;line-height:1.25;display:block;text-align:left}' +
      '.bcar-pop .bcar-leader-role{font-size:10px;letter-spacing:.07em;margin-bottom:2px;text-align:left}' +
      '.bcar-pop .pop-cols{display:grid;grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr);grid-template-areas:"facts facts" "rates actions";gap:14px 28px;min-height:0}' +
      '.bcar-pop .pop-col{min-width:0}' +
      '.bcar-pop .pop-col-facts{grid-area:facts}' +
      '.bcar-pop .pop-col-rates{grid-area:rates}' +
      '.bcar-pop .pop-col-actions{grid-area:actions;display:grid;grid-template-columns:1fr 1fr;gap:8px;align-content:start}' +
      '.bcar-pop .pop-h{font-size:13.5px;font-weight:700;margin-bottom:8px;color:var(--ab-text,#0F172A)}' +
      '.bcar-pop .pop-h span{font-weight:500;color:var(--ab-muted,#64748B)}' +
      '.bcar-pop .pop-col-actions .pop-h{grid-column:1/-1}' +
      '.bcar-pop .pop-col-facts .dir-tiles{grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px}' +
      '.bcar-pop .pop-col-facts .dir-tile{padding:10px 14px;border-radius:12px}' +
      '.bcar-pop .pop-col-facts .dir-tile span{font-size:10px;margin-bottom:2px}' +
      '.bcar-pop .pop-col-facts .dir-tile b{font-size:14px;line-height:1.3}' +
      '.bcar-pop .pop-col-facts .ab-dl{display:grid;grid-template-columns:auto 1fr;gap:5px 14px;margin:0;font-size:13px}' +
      '.bcar-pop .pop-col-facts .ab-dl dt{color:var(--ab-muted,#64748B);font-size:12.5px}' +
      '.bcar-pop .pop-col-facts .ab-dl dd{margin:0;text-align:right;font-weight:600}' +
      '.bcar-pop .pop-col-rates .dir-bar{grid-template-columns:minmax(68px,96px) 1fr 50px;gap:10px;margin-bottom:9px}' +
      '.bcar-pop .pop-col-rates .dir-bar-l{font-size:12px}' +
      '.bcar-pop .pop-col-rates .dir-bar-t{height:10px}' +
      '.bcar-pop .pop-col-rates .dir-bar b{font-size:13px}' +
      '.bcar-pop .pop-note{font-size:11.5px;line-height:1.5;color:var(--ab-muted,#64748B);margin:10px 0 0}' +
      '.bcar-pop .pop-col-actions .ab-btn{justify-content:center;font-size:12.5px;padding:8px 10px;height:38px;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '@media(max-width:1079px){.bcar-pop .pop-cols{grid-template-columns:1fr;grid-template-areas:"facts" "rates" "actions"}}' +
      /* v34 dossier rebuild - flat institutional panel (owner-supplied design), namespaced dp-* */
      /* v40 owner layout: logo centred on top, then name/category/badges left with the MD/CEO card right */
      '.bcar-pop .dp-logo{display:flex;justify-content:center;margin:0 0 12px}' +
      '.bcar-pop .dp-logo img,.bcar-pop .dp-logo .bl{margin:0 auto}' +
      '.bcar-pop .dp-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--ab-border,rgba(15,23,42,.08))}' +
      '.bcar-pop .dp-id{min-width:0;flex:1 1 auto}' +
      '.bcar-pop .dp-name{margin:0;font-size:21px;font-weight:800;letter-spacing:-.02em;line-height:1.15;color:var(--ab-text,#0F172A);word-break:break-word}' +
      '.bcar-pop .dp-sub{margin:3px 0 0;font-size:12.5px;color:var(--ab-muted,#64748B)}' +
      '.bcar-pop .dp-badges{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}' +
      '.bcar-pop .dp-badge{display:inline-flex;align-items:center;font-size:11px;font-weight:600;padding:3px 8px;border-radius:6px;border:1px solid;white-space:nowrap}' +
      '.bcar-pop .dp-badge-pos{background:rgba(16,185,129,.08);color:#065f46;border-color:rgba(16,185,129,.28)}' +
      '.bcar-pop .dp-badge-amber{background:rgba(245,158,11,.1);color:#9a3412;border-color:rgba(245,158,11,.32);border-style:dashed}' +
      '.bcar-pop .dp-badge-neu{background:var(--ab-canvas,#F1F5F9);color:#334155;border-color:var(--ab-border,rgba(15,23,42,.1))}' +
      '.bcar-pop .dp-leader{display:inline-flex;align-items:center;gap:10px;padding:8px 14px 8px 10px;border-radius:12px;background:var(--ab-canvas,#F8FAFC);border:1px solid var(--ab-border,rgba(15,23,42,.08))}' +
      '.bcar-pop .dp-leader-photo{width:40px;height:40px;border-radius:50%;object-fit:cover;flex:0 0 40px;background:#E2E8F0;display:block}' +
      '.bcar-pop .dp-leader-initials{width:40px;height:40px;border-radius:50%;flex:0 0 40px;display:inline-flex;align-items:center;justify-content:center;background:var(--ab-indigo,#4F46E5);color:#fff;font-size:13px;font-weight:700}' +
      '.bcar-pop .dp-leader-role{display:block;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ab-muted,#64748B)}' +
      '.bcar-pop .dp-leader-name{display:block;font-size:13.5px;font-weight:600;color:var(--ab-text,#0F172A);line-height:1.25}' +
      /* v40 bento grid: mixed-size tiles holding the bank's real figures (rates / founded / cover /
         regulator / care / IFSC / website) with the quick actions as the full-width last row. */
      '.bcar-pop .dp-bento{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-flow:dense;gap:10px;margin-top:14px}' +
      '.bcar-pop .dp-b{min-width:0;border:1px solid var(--ab-border,rgba(15,23,42,.08));border-radius:12px;background:#fff;padding:12px 14px}' +
      '.bcar-pop .dp-b-rates{grid-column:span 2;grid-row:span 2;border-top:3px solid var(--dp-acc,var(--ab-indigo,#4F46E5));background:color-mix(in srgb,var(--dp-acc,#4F46E5) 6%,#fff)}' +
      '.bcar-pop .dp-b-ifsc,.bcar-pop .dp-b-site{grid-column:span 2}' +
      /* no IFSC tile (NBFC/HFC) leaves the website tile alone on its row - let it fill */
      '.bcar-pop .dp-b-wide{grid-column:1/-1}' +
      '.bcar-pop .dp-b-actions{grid-column:1/-1}' +
      '.bcar-pop a.dp-b{display:block;text-decoration:none;color:inherit}' +
      '.bcar-pop a.dp-b:hover{background:var(--ab-canvas,#F8FAFC)}' +
      '.bcar-pop .dp-cell-l{font-size:10.5px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--ab-muted,#64748B);margin:0}' +
      '.bcar-pop .dp-big{margin:6px 0 0;font-size:22px;font-weight:800;letter-spacing:-.02em;line-height:1.1;color:var(--ab-text,#0F172A);font-variant-numeric:tabular-nums;word-break:break-word}' +
      '.bcar-pop .dp-b-ifsc .dp-big{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em}' +
      '@media(max-width:520px){.bcar-pop .dp-b-site .dp-big,.bcar-pop .dp-b-ifsc .dp-big{font-size:18px}}' +
      '.bcar-pop .dp-small{margin:3px 0 0;font-size:11.5px;line-height:1.35;color:var(--ab-muted,#64748B)}' +
      '.bcar-pop .dp-b-row{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}' +
      '.bcar-pop .dp-b-actions .dp-btns{grid-template-columns:repeat(3,minmax(0,1fr))}' +
      '.bcar-pop .dp-b-rates .dp-rate{margin-bottom:10px}' +
      '.bcar-pop .dp-b-rates .dp-rate:last-of-type{margin-bottom:0}' +
      '.bcar-pop .dp-copy{width:28px;height:28px;border-radius:6px;border:1px solid var(--ab-border,rgba(15,23,42,.1));background:var(--ab-canvas,#F8FAFC);color:var(--ab-muted,#64748B);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;padding:0;appearance:none}' +
      '.bcar-pop .dp-copy:hover{color:var(--ab-indigo,#4F46E5);background:#fff}' +
      '.bcar-pop .dp-h{font-size:13.5px;font-weight:700;color:var(--ab-text,#0F172A);margin:0 0 10px}' +
      '.bcar-pop .dp-h span{font-weight:500;color:var(--ab-muted,#64748B)}' +
      '.bcar-pop .dp-rate{margin-bottom:12px}' +
      '.bcar-pop .dp-rate-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:5px}' +
      '.bcar-pop .dp-rate-l{font-size:12.5px;color:var(--ab-text-2,#475569)}' +
      '.bcar-pop .dp-rate-v{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--ab-text,#0F172A)}' +
      '.bcar-pop .dp-track{height:8px;border-radius:4px;background:var(--ab-indigo-soft,rgba(79,70,229,.12));overflow:hidden}' +
      '.bcar-pop .dp-track i{display:block;height:100%;border-radius:4px;background:var(--ab-indigo,#4F46E5)}' +
      '.bcar-pop .dp-track.is-loan i{background:#ea580c}' +
      '.bcar-pop .dp-note{font-size:11.5px;line-height:1.5;color:var(--ab-muted,#64748B);margin:10px 0 0}' +
      '.bcar-pop .dp-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.bcar-pop .dp-btn{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:38px;padding:0 12px;border-radius:8px;font-size:12.5px;font-weight:600;border:1px solid var(--ab-border,rgba(15,23,42,.12));background:#fff;color:var(--ab-text,#0F172A);cursor:pointer;text-decoration:none;white-space:nowrap;overflow:hidden;font-family:inherit}' +
      '.bcar-pop .dp-btn>span:first-child{overflow:hidden;text-overflow:ellipsis}' +
      '.bcar-pop .dp-btn:hover{background:var(--ab-canvas,#F8FAFC)}' +
      '.bcar-pop .dp-btn-primary{background:var(--ab-indigo,#4F46E5);border-color:var(--ab-indigo,#4F46E5);color:#fff}' +
      '.bcar-pop .dp-btn-primary:hover{background:var(--ab-indigo,#4F46E5)}' +
      '.bcar-pop .dp-arr{color:var(--ab-muted,#64748B);flex-shrink:0}' +
      '.bcar-pop .dp-btn-primary .dp-arr{color:rgba(255,255,255,.85)}' +
      '.bcar-pop .dp-pdf{margin-top:10px;width:100%;justify-content:center;gap:8px;background:var(--ab-canvas,#F8FAFC)}' +
      'html[data-theme="dark"] .bcar-pop .dp-b{background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.1)}' +
      /* the brand wash turns muddy over the dark navy, so dark keeps the rule only */
      'html[data-theme="dark"] .bcar-pop .dp-b-rates{background:rgba(255,255,255,.04)}' +
      'html[data-theme="dark"] .bcar-pop .dp-rate-l{color:#CBD5E1}' +
      'html[data-theme="dark"] .bcar-pop a.dp-b:hover{background:rgba(255,255,255,.09)}' +
      'html[data-theme="dark"] .bcar-pop .dp-badge-pos{background:rgba(16,185,129,.14);color:#6ee7b7;border-color:rgba(52,211,153,.3)}' +
      'html[data-theme="dark"] .bcar-pop .dp-badge-amber{background:rgba(245,158,11,.14);color:#fcd34d;border-color:rgba(251,191,36,.34)}' +
      'html[data-theme="dark"] .bcar-pop .dp-badge-neu{background:rgba(255,255,255,.07);color:#cbd5e1}' +
      'html[data-theme="dark"] .bcar-pop .dp-leader{background:rgba(255,255,255,.05)}' +
      'html[data-theme="dark"] .bcar-pop .dp-copy{background:rgba(255,255,255,.06)}' +
      'html[data-theme="dark"] .bcar-pop .dp-copy:hover{background:rgba(255,255,255,.12)}' +
      'html[data-theme="dark"] .bcar-pop .dp-btn{background:rgba(255,255,255,.05)}' +
      'html[data-theme="dark"] .bcar-pop .dp-btn:hover{background:rgba(255,255,255,.1)}' +
      'html[data-theme="dark"] .bcar-pop .dp-pdf{background:rgba(255,255,255,.06)}' +
      '@media(max-width:520px){.bcar-pop .dp-head{flex-wrap:wrap}.bcar-pop .dp-leader{max-width:100%}.bcar-pop .dp-bento{grid-template-columns:repeat(2,minmax(0,1fr))}.bcar-pop .dp-b-rates{grid-column:span 2;grid-row:auto}.bcar-pop .dp-cell-l{font-size:10px;letter-spacing:.03em}.bcar-pop .dp-copy{width:24px;height:24px}.bcar-pop .dp-b-actions .dp-btns{grid-template-columns:1fr 1fr}.bcar-pop .dp-btn .dp-arr{display:none}.bcar-pop .dp-btn{justify-content:center}.bcar-pop .dp-btns [data-ifsc-prefix]{grid-column:1/-1}}' +
      '@media(max-width:340px){.bcar-pop .dp-b-actions .dp-btns{grid-template-columns:1fr}}' +
      '.bcar-leader{display:flex;align-items:center;gap:12px;margin-bottom:12px;padding:10px 12px;border-radius:14px;background:var(--ab-canvas,#F8FAFC);border:1px solid var(--ab-border,rgba(15,23,42,.08))}' +
      '.bcar-leader-photo{width:64px;height:64px;border-radius:50%;object-fit:cover;flex:0 0 64px;background:#E2E8F0;display:block}' +
      '.bcar-leader-role{display:block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--ab-muted,#64748B);font-weight:700;margin-bottom:2px}' +
      '.bcar-leader b{font-size:14px;color:var(--ab-text,#0F172A)}' +
      '@media(max-width:640px){.bcar{height:470px}.bcar .bcard{width:300px;height:212px}.bcar .bcard-body{padding:4px 12px 18px}.bcar .bcard-logo .bl{width:64px!important;height:64px!important}.bcar .bcard-logo img.wvlogo{max-height:64px!important;max-width:220px!important}.bcar .bcard.up-1{transform:translateY(-92px)}.bcar .bcard.down-1{transform:translateY(92px)}.bcar .bcard.up-2{transform:translateY(-168px)}.bcar .bcard.down-2{transform:translateY(168px)}}' +
      '@media (prefers-reduced-motion:reduce){.bcar .bcard,.bcar-btn{transition:none}.bcar-pop.is-swap{animation:none}}' +
      /* v44: no capsule behind the toolbar - the filter row sits directly on the section surface */
      '#bankingDash #dirControls{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;background:none;border:0;padding:0;margin:0 0 20px}' +
      'html[data-theme="dark"] #bankingDash #dirControls{background:rgba(15,23,42,.6);border-color:rgba(255,255,255,.12)}' +
      /* v42: the search field adopts the /news/ masthead pill — 2px brand-gradient ring drawn with a
         double background (padding-box surface + border-box gradient), 18px icon, 14.5px input.
         Static ring, so reduced motion needs nothing. */
      '#bankingDash #dirControls .dfr-search{flex:0 1 340px;min-width:190px;display:flex;align-items:center;gap:9px;padding:0 14px;height:40px;border-radius:999px;border:2px solid transparent;background:linear-gradient(#fff,#fff) padding-box,linear-gradient(135deg,#4F46E5,#0D9488,#16A34A,#F59E0B,#F97316) border-box;box-shadow:0 1px 2px rgba(15,23,42,.05);transition:box-shadow .2s ease,transform .2s ease;cursor:text}' +
      'html[data-theme="dark"] #bankingDash #dirControls .dfr-search{background:linear-gradient(rgba(17,24,39,.86),rgba(17,24,39,.86)) padding-box,linear-gradient(135deg,#818CF8,#2DD4BF,#4ADE80,#FBBF24,#FB923C) border-box}' +
      '#bankingDash #dirControls .dfr-search svg{width:18px;height:18px;flex:0 0 18px;color:var(--ab-muted,#64748B)}' +
      '#bankingDash #dirControls .dfr-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:inherit;font-size:14.5px;font-weight:400;color:var(--ab-text,#0F172A);height:100%;caret-color:#4F46E5}' +
      '#bankingDash #dirControls .dfr-search input::placeholder{color:var(--ab-muted,#64748B);opacity:1;font-weight:400}' +
      '#bankingDash #dirControls .dfr-search:focus-within{transform:scale(1.005);box-shadow:0 0 0 3px rgba(79,70,229,.28)}' +
      '#bankingDash #dirControls .dfr-search input::-webkit-search-cancel-button{-webkit-appearance:none}' +
      '#bankingDash #dirControls .dfr-sep{width:1px;height:22px;background:rgba(15,23,42,.10);flex:0 0 1px}' +
      'html[data-theme="dark"] #bankingDash #dirControls .dfr-sep{background:rgba(255,255,255,.14)}' +
      '#bankingDash #dirControls .dfr-select{position:relative;display:inline-flex;align-items:center;height:40px;border-radius:11px;transition:background .18s ease}' +
      '#bankingDash #dirControls .dfr-select:hover{background:rgba(15,23,42,.04)}' +
      '#bankingDash #dirControls .dfr-select select{appearance:none;-webkit-appearance:none;border:0;outline:none;background:transparent;font:inherit;font-size:13.5px;font-weight:600;color:var(--ab-text,#0F172A);padding:0 30px 0 12px;height:100%;cursor:pointer}' +
      '#bankingDash #dirControls .dfr-select svg{position:absolute;right:9px;top:50%;transform:translateY(-50%);width:15px;height:15px;color:var(--ab-muted,#64748B);pointer-events:none}' +
      '#bankingDash #dirControls .dfr-pills{display:flex;align-items:center;gap:2px;background:rgba(15,23,42,.05);border-radius:12px;padding:3px;flex-wrap:wrap}' +
      'html[data-theme="dark"] #bankingDash #dirControls .dfr-pills{background:rgba(255,255,255,.07)}' +
      'html[data-theme="dark"] #bankingDash #dirControls .dfr-tab{color:#CBD5E1}' +
      'html[data-theme="dark"] #bankingDash #dirControls .dfr-tab:hover{color:#fff;background:rgba(255,255,255,.12)}' +
      '#bankingDash #dirControls .dfr-tab{appearance:none;border:0;background:transparent;display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:9px;font:inherit;font-size:12.5px;font-weight:600;letter-spacing:.005em;color:#475569;cursor:pointer;white-space:nowrap;transition:background .18s ease,color .18s ease,box-shadow .18s ease}' +
      '#bankingDash #dirControls .dfr-tab:hover{color:#0F172A;background:rgba(255,255,255,.65)}' +
      '#bankingDash #dirControls .dfr-tab[aria-pressed="true"]{background:#0F172A;color:#fff;box-shadow:0 6px 14px -6px rgba(15,23,42,.45)}' +
      'html[data-theme="dark"] #bankingDash #dirControls .dfr-tab[aria-pressed="true"]{background:#fff;color:#0F172A}' +
      '#bankingDash #dirControls .dfr-tab:focus-visible,#bankingDash #dirControls .dfr-select select:focus-visible{outline:2px solid var(--ab-indigo,#4F46E5);outline-offset:2px}' +
      '@media(max-width:820px){#bankingDash #dirControls{gap:8px}#bankingDash #dirControls .dfr-sep{display:none}#bankingDash #dirControls .dfr-search{flex-basis:100%}#bankingDash #dirControls .dfr-pills{width:100%;overflow-x:auto;flex-wrap:nowrap}}' +
      /* Five banking pillars - falling-bars chart (owner-supplied design, namespaced #fpil).
         Tokens mirror the source: light Frosted Porcelain, dark Aurora via html[data-theme=dark]. */
      '#fpil{--fpil-glass:rgba(255,255,255,.72);--fpil-glass-strong:rgba(255,255,255,.88);--fpil-track:rgba(15,23,42,.035);--fpil-border:rgba(255,255,255,.92);--fpil-border-subtle:rgba(15,23,42,.08);--fpil-grid:rgba(15,23,42,.075);--fpil-text:#0f172a;--fpil-text-2:#475569;--fpil-muted:#64748b;--fpil-axis:rgba(15,23,42,.22);--fpil-shadow:0 24px 60px -20px rgba(15,23,42,.10),0 1px 0 rgba(255,255,255,.95) inset;--fpil-shadow-pill:0 4px 16px -4px rgba(15,23,42,.08),0 1px 0 rgba(255,255,255,.9) inset;--fpil-shadow-bar:0 18px 34px -14px rgba(15,23,42,.24),0 1px 0 rgba(255,255,255,.45) inset;color:var(--fpil-text)}' +
      'html[data-theme="dark"] #fpil{--fpil-glass:rgba(15,23,42,.56);--fpil-glass-strong:rgba(15,23,42,.78);--fpil-track:rgba(255,255,255,.03);--fpil-border:rgba(255,255,255,.12);--fpil-border-subtle:rgba(255,255,255,.08);--fpil-grid:rgba(255,255,255,.075);--fpil-text:#f8fafc;--fpil-text-2:#cbd5e1;--fpil-muted:#94a3b8;--fpil-axis:rgba(255,255,255,.28);--fpil-shadow:0 30px 70px -20px rgba(0,0,0,.65),0 1px 0 rgba(255,255,255,.14) inset;--fpil-shadow-pill:0 8px 24px -8px rgba(0,0,0,.45),0 1px 0 rgba(255,255,255,.12) inset;--fpil-shadow-bar:0 22px 40px -12px rgba(0,0,0,.58),0 1px 0 rgba(255,255,255,.30) inset}' +
      '#fpil .fpil-btn{appearance:none;border:1px solid var(--fpil-border);background:var(--fpil-glass-strong);color:var(--fpil-text);border-radius:9999px;padding:9px 16px;font:inherit;font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:8px;cursor:pointer;box-shadow:var(--fpil-shadow-pill);transition:transform .16s ease,box-shadow .2s ease}' +
      '#fpil .fpil-btn:hover{transform:translateY(-1px)}' +
      '#fpil .fpil-btn:active{transform:scale(.96)}' +
      /* v43 owner ask: no panel around the pillars chart - it sits straight on the page. */
      '#fpil .fpil-card{background:none;border:0;border-radius:0;box-shadow:none;padding:0;overflow:hidden}' +
      '#fpil .fpil-viewport{display:grid;grid-template-columns:44px minmax(0,1fr);gap:12px;align-items:stretch}' +
      '#fpil .fpil-yaxis{position:relative;height:410px;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-end;padding-right:4px;font-size:12px;font-weight:600;color:var(--fpil-muted);font-variant-numeric:tabular-nums;user-select:none}' +
      '#fpil .fpil-yaxis span{transform:translateY(-50%);line-height:1}' +
      '#fpil .fpil-yaxis span:first-child{transform:translateY(-2px)}' +
      '#fpil .fpil-yaxis span:last-child{transform:translateY(2px)}' +
      '#fpil .fpil-stage{position:relative;height:410px;border-top:2px solid var(--fpil-axis)}' +
      '#fpil .fpil-gridlines{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;pointer-events:none;z-index:0}' +
      '#fpil .fpil-gridlines i{width:100%;height:1px;border-top:1px dashed var(--fpil-grid)}' +
      '#fpil .fpil-gridlines i:first-child{border-top:none}' +
      '#fpil .fpil-bars{position:relative;z-index:1;height:100%;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:clamp(10px,2vw,24px)}' +
      '#fpil .fpil-track{position:relative;height:100%;border-radius:0 0 22px 22px;background:linear-gradient(180deg,var(--fpil-track) 0%,transparent 96%);cursor:pointer;transition:opacity .35s ease,transform .25s ease;outline:none}' +
      '#fpil .fpil-track:hover .fpil-bar{filter:brightness(1.06)}' +
      '#fpil .fpil-track:focus-visible{outline:2px solid var(--ab-indigo,#4F46E5);outline-offset:3px;border-radius:0 0 22px 22px}' +
      '#fpil .fpil-track.is-dimmed{opacity:.34}' +
      '#fpil .fpil-track.is-selected .fpil-bar{box-shadow:0 24px 48px -12px rgba(15,23,42,.34),0 0 0 2.5px var(--fpil-ring),0 1px 0 rgba(255,255,255,.55) inset}' +
      '#fpil .fpil-bar{position:absolute;top:0;left:0;right:0;height:0%;border-radius:0 0 22px 22px;transform-origin:top center;background:var(--fpil-bar-bg);box-shadow:var(--fpil-shadow-bar);border:1px solid rgba(255,255,255,.32);border-top:none;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-start;padding:14px 14px 12px;will-change:height,transform}' +
      '#fpil .fpil-track[data-cat="nbfc"] .fpil-bar{border-bottom:2.5px dashed rgba(255,255,255,.72)}' +
      '#fpil .fpil-bar::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.28) 0%,rgba(255,255,255,.08) 26%,rgba(255,255,255,0) 65%,rgba(0,0,0,.12) 100%);pointer-events:none}' +
      '#fpil .fpil-bar-head{position:relative;z-index:2;display:flex;flex-direction:column;gap:2px;color:#fff}' +
      '#fpil .fpil-bar-toprow{display:flex;align-items:center;justify-content:space-between;gap:6px}' +
      '#fpil .fpil-bar-code{font-size:12.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;opacity:.92}' +
      '#fpil .fpil-largest{font-size:10.5px;font-weight:700;letter-spacing:.03em;padding:2px 7px;border-radius:9999px;background:rgba(255,255,255,.22);border:1px solid rgba(255,255,255,.34);white-space:nowrap}' +
      '#fpil .fpil-bar-count{font-size:clamp(1.7rem,3.2vw,2.35rem);font-weight:750;letter-spacing:-.03em;line-height:1.05;margin-top:2px;text-shadow:0 2px 10px rgba(0,0,0,.16);font-variant-numeric:tabular-nums}' +
      '#fpil .fpil-tip{position:absolute;left:0;right:0;top:0%;padding-top:12px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;pointer-events:none;will-change:top,opacity;z-index:2;opacity:0}' +
      '#fpil .fpil-tip-label{font-size:12.8px;font-weight:600;color:var(--fpil-text);line-height:1.25;padding:0 4px}' +
      '#fpil .fpil-pill{display:inline-flex;align-items:center;gap:5px;font-size:10.9px;font-weight:600;padding:3px 9px;border-radius:9999px;white-space:nowrap;border:1px solid transparent}' +
      '#fpil .fpil-pill.insured{background:rgba(16,185,129,.12);color:#047857;border-color:rgba(16,185,129,.22)}' +
      '#fpil .fpil-pill.uninsured{background:rgba(245,158,11,.14);color:#b45309;border-color:rgba(245,158,11,.30);border-style:dashed}' +
      'html[data-theme="dark"] #fpil .fpil-pill.insured{background:rgba(16,185,129,.16);color:#6ee7b7;border-color:rgba(52,211,153,.28)}' +
      'html[data-theme="dark"] #fpil .fpil-pill.uninsured{background:rgba(245,158,11,.16);color:#fcd34d;border-color:rgba(251,191,36,.32)}' +
      '#fpil .fpil-detail{display:none;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;border-radius:24px;padding:18px 22px;background:var(--fpil-glass-strong);border:1px solid var(--fpil-border);box-shadow:var(--fpil-shadow);animation:fpilUp .28s cubic-bezier(.22,1,.36,1);margin-top:14px}' +
      '#fpil .fpil-detail.is-open{display:flex}' +
      '@keyframes fpilUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}' +
      '#fpil .fpil-detail-left{display:flex;align-items:center;gap:16px}' +
      '#fpil .fpil-swatch{width:48px;height:48px;border-radius:16px;display:grid;place-items:center;color:#fff;font-weight:750;font-size:1.15rem;box-shadow:0 10px 22px -8px rgba(15,23,42,.3);flex-shrink:0;font-variant-numeric:tabular-nums}' +
      '#fpil .fpil-detail-title{font-size:16.8px;font-weight:700;letter-spacing:-.015em;margin:0}' +
      '#fpil .fpil-detail-sub{font-size:13.4px;color:var(--fpil-text-2);margin:2px 0 0}' +
      '#fpil .fpil-stats{display:flex;align-items:center;gap:20px;flex-wrap:wrap}' +
      '#fpil .fpil-stat{display:flex;flex-direction:column;gap:2px}' +
      '#fpil .fpil-stat-l{font-size:11.2px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fpil-muted)}' +
      '#fpil .fpil-stat-v{font-size:16.3px;font-weight:700;font-variant-numeric:tabular-nums}' +
      '@media(max-width:780px){#fpil .fpil-card{padding:0}#fpil .fpil-viewport{grid-template-columns:30px minmax(0,1fr);gap:6px}#fpil .fpil-yaxis,#fpil .fpil-stage{height:360px}#fpil .fpil-bars{gap:8px}#fpil .fpil-bar{padding:10px 8px;border-radius:0 0 16px 16px}#fpil .fpil-bar-code{font-size:11px}#fpil .fpil-largest{display:none}#fpil .fpil-tip-label{font-size:10.9px}#fpil .fpil-pill{font-size:9.3px;padding:2px 5px}}' +
      '@media(max-width:520px){#fpil .fpil-pill .fpil-long{display:none}}' +
      '@media(min-width:521px){#fpil .fpil-pill .fpil-short{display:none}}' +
      '#fpil .fpil-stat-v.insured{color:#047857}#fpil .fpil-stat-v.uninsured{color:#b45309}' +
      'html[data-theme="dark"] #fpil .fpil-stat-v.insured{color:#6ee7b7}html[data-theme="dark"] #fpil .fpil-stat-v.uninsured{color:#fcd34d}' +
      '@media (prefers-reduced-motion:reduce){#fpil .fpil-detail{animation:none}#fpil .fpil-btn,#fpil .fpil-track{transition:none}}' +
      /* v41-v45 owner asks: the dock is centred and its field looks like the masthead search beam
         (.sh-masthead .sr-beam, which cannot reach inside #bankingDash), then its card panel went away,
         then the beam got a real motion - a gradient strip translated across the pill and visible only
         in the 2px ring, because the inner 36px surface covers the middle. */
      '.ab-ifsc-card.ab-card{background:none;border:0;border-radius:0;box-shadow:none;padding:0}' +
      '.ab-ifsc-dock{text-align:center}' +
      '.ab-ifsc-dock .ab-card-title{margin:0}' +
      '.difsc-live{display:inline-block;margin-right:8px;padding:2px 9px 3px;border-radius:999px;background:#E11D48;color:#fff;font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;line-height:1.5;vertical-align:1px}' +
      '.ab-ifsc-dock .ab-card-note{display:block;margin:4px auto 0;max-width:62ch}' +
      '.difsc-form{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin-top:18px}' +
      '.difsc-beam{position:relative;flex:0 1 320px;min-width:0;max-width:320px;margin:0;border-radius:999px;padding:2px;background:var(--ab-border-strong);overflow:hidden;isolation:isolate;box-shadow:var(--ab-shadow-md);transition:transform 220ms var(--ab-ease),box-shadow 220ms ease}' +
      '.difsc-beam::before{content:"";position:absolute;top:0;bottom:0;left:-50%;width:50%;z-index:0;pointer-events:none;background:linear-gradient(90deg,transparent,var(--ab-indigo) 25%,var(--ab-teal) 50%,var(--ab-amber) 75%,transparent);animation:difsc-sweep 3.2s linear infinite;will-change:transform}' +
      '@keyframes difsc-sweep{0%{transform:translateX(-100%)}62%{transform:translateX(400%)}100%{transform:translateX(400%)}}' +
      '.difsc-beam:focus-within{transform:scale(1.01);outline:2px solid var(--ab-indigo);outline-offset:3px}' +
      '.difsc-beam-inner{position:relative;z-index:1;display:flex;align-items:center;gap:8px;height:36px;padding:0 4px 0 14px;border-radius:999px;background:var(--ab-card);-webkit-backdrop-filter:blur(18px) saturate(160%);backdrop-filter:blur(18px) saturate(160%)}' +
      '.difsc-beam-inner .ic{width:16px;height:16px;flex:none;fill:var(--ab-muted)}' +
      '.difsc-beam-inner input{flex:1;min-width:0;height:100%;border:0;border-radius:0;outline:0;padding:0;background:none;box-shadow:none;color:var(--ab-text);caret-color:var(--ab-indigo);font:400 14px/1.2 "Segoe UI Variable",Selawik,"Segoe UI",system-ui,"Noto Sans",sans-serif;appearance:none;-webkit-appearance:none}' +
      '.difsc-beam-inner input::placeholder{color:var(--ab-muted);opacity:1}' +
      '.difsc-beam-inner input:focus-visible{outline:none}' +
      '.difsc-clear{display:none;align-items:center;justify-content:center;width:32px;height:32px;flex:none;padding:0;border:0;border-radius:50%;background:none;color:var(--ab-muted);cursor:pointer;transition:background 150ms,color 150ms}' +
      '.difsc-clear:hover{color:var(--ab-text)}' +
      '.difsc-clear .ic{width:15px;height:15px;fill:currentColor}' +
      '.difsc-beam.has-text .difsc-clear{display:flex}' +
      '.difsc-go{height:40px;border-radius:999px}' +
      '@media (prefers-reduced-motion:reduce){.difsc-beam::before{animation:none;display:none}.difsc-beam{transition:none}}';
    doc.head.appendChild(dirCss);
  }
  root.SHDashboards = root.SHDashboards || {};
  var ICON_L = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  var ICON_U = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>';
  var ICON_D = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  // at media/site/logos/<id>.<svg|png>, keyed by institution id. Any load failure falls back to the BankLogo chain.
  // Anything missing or failing to load falls back to the BankLogo chain (clearbit / favicon / monogram).
  var WVL_LOGOS = {"aditya-birla-capital":"https://saralhelp.com/media/site/logos/aditya-birla-capital.svg","andhra-pradesh-grameena-bank":"https://saralhelp.com/media/site/logos/andhra-pradesh-grameena-bank.svg","arunachal-pradesh-rural-bank":"https://saralhelp.com/media/site/logos/arunachal-pradesh-rural-bank.svg","assam-gramin-bank":"https://saralhelp.com/media/site/logos/assam-gramin-bank.png","au-small-finance-bank":"https://saralhelp.com/media/site/logos/au-small-finance-bank.svg","axis-bank":"https://saralhelp.com/media/site/logos/axis-bank.svg","bajaj-finance":"https://saralhelp.com/media/site/logos/bajaj-finance.svg","bandhan-bank":"https://saralhelp.com/media/site/logos/bandhan-bank.svg","bank-of-baroda":"https://saralhelp.com/media/site/logos/bank-of-baroda.v2.svg","bank-of-india":"https://saralhelp.com/media/site/logos/bank-of-india.svg","bank-of-maharashtra":"https://saralhelp.com/media/site/logos/bank-of-maharashtra.svg","bihar-gramin-bank":"https://saralhelp.com/media/site/logos/bihar-gramin-bank.png","canara-bank":"https://saralhelp.com/media/site/logos/canara-bank.v2.svg","capital-small-finance-bank":"https://saralhelp.com/media/site/logos/capital-small-finance-bank.svg","central-bank-of-india":"https://saralhelp.com/media/site/logos/central-bank-of-india.svg","chhattisgarh-gramin-bank":"https://saralhelp.com/media/site/logos/chhattisgarh-gramin-bank.png","cholamandalam-finance":"https://saralhelp.com/media/site/logos/cholamandalam-finance.svg","city-union-bank":"https://saralhelp.com/media/site/logos/city-union-bank.svg","csb-bank":"https://saralhelp.com/media/site/logos/csb-bank.svg","dcb-bank":"https://saralhelp.com/media/site/logos/dcb-bank.svg","dhanlaxmi-bank":"https://saralhelp.com/media/site/logos/dhanlaxmi-bank.svg","equitas-small-finance-bank":"https://saralhelp.com/media/site/logos/equitas-small-finance-bank.svg","esaf-small-finance-bank":"https://saralhelp.com/media/site/logos/esaf-small-finance-bank.svg","federal-bank":"https://saralhelp.com/media/site/logos/federal-bank.svg","gujarat-gramin-bank":"https://saralhelp.com/media/site/logos/gujarat-gramin-bank.png","haryana-gramin-bank":"https://saralhelp.com/media/site/logos/haryana-gramin-bank.png","hdb-financial-services":"https://saralhelp.com/media/site/logos/hdb-financial-services.svg","hdfc-bank":"https://saralhelp.com/media/site/logos/hdfc-bank.svg","himachal-pradesh-gramin-bank":"https://saralhelp.com/media/site/logos/himachal-pradesh-gramin-bank.png","icici-bank":"https://saralhelp.com/media/site/logos/icici-bank.svg","idbi-bank":"https://saralhelp.com/media/site/logos/idbi-bank.svg","idfc-first-bank":"https://saralhelp.com/media/site/logos/idfc-first-bank.svg","indian-bank":"https://saralhelp.com/media/site/logos/indian-bank.svg","indian-overseas-bank":"https://saralhelp.com/media/site/logos/indian-overseas-bank.svg","indusind-bank":"https://saralhelp.com/media/site/logos/indusind-bank.svg","jammu-kashmir-grameen-bank":"https://saralhelp.com/media/site/logos/jammu-kashmir-grameen-bank.png","jana-small-finance-bank":"https://saralhelp.com/media/site/logos/jana-small-finance-bank.svg","jharkhand-gramin-bank":"https://saralhelp.com/media/site/logos/jharkhand-gramin-bank.png","jk-bank":"https://saralhelp.com/media/site/logos/jk-bank.svg","karnataka-bank":"https://saralhelp.com/media/site/logos/karnataka-bank.svg","karnataka-grameena-bank":"https://saralhelp.com/media/site/logos/karnataka-grameena-bank.png","karur-vysya-bank":"https://saralhelp.com/media/site/logos/karur-vysya-bank.svg","kerala-grameena-bank":"https://saralhelp.com/media/site/logos/kerala-grameena-bank.png","kotak-mahindra-bank":"https://saralhelp.com/media/site/logos/kotak-mahindra-bank.svg","lic-housing-finance":"https://saralhelp.com/media/site/logos/lic-housing-finance.svg","lt-finance":"https://saralhelp.com/media/site/logos/lt-finance.svg","madhya-pradesh-gramin-bank":"https://saralhelp.com/media/site/logos/madhya-pradesh-gramin-bank.png","maharashtra-gramin-bank":"https://saralhelp.com/media/site/logos/maharashtra-gramin-bank.svg","mahindra-finance":"https://saralhelp.com/media/site/logos/mahindra-finance.svg","manappuram-finance":"https://saralhelp.com/media/site/logos/manappuram-finance.png","manipur-rural-bank":"https://saralhelp.com/media/site/logos/manipur-rural-bank.png","meghalaya-rural-bank":"https://saralhelp.com/media/site/logos/meghalaya-rural-bank.svg","mizoram-rural-bank":"https://saralhelp.com/media/site/logos/mizoram-rural-bank.png","muthoot-finance":"https://saralhelp.com/media/site/logos/muthoot-finance.svg","nagaland-rural-bank":"https://saralhelp.com/media/site/logos/nagaland-rural-bank.svg","nainital-bank":"https://saralhelp.com/media/site/logos/nainital-bank.svg","north-east-small-finance-bank":"https://saralhelp.com/media/site/logos/north-east-small-finance-bank.png","odisha-grameen-bank":"https://saralhelp.com/media/site/logos/odisha-grameen-bank.png","piramal-finance":"https://saralhelp.com/media/site/logos/piramal-finance.svg","pnb":"https://saralhelp.com/media/site/logos/pnb.svg","pnb-housing-finance":"https://saralhelp.com/media/site/logos/pnb-housing-finance.png","poonawalla-fincorp":"https://saralhelp.com/media/site/logos/poonawalla-fincorp.svg","puducherry-grama-bank":"https://saralhelp.com/media/site/logos/puducherry-grama-bank.svg","punjab-and-sind-bank":"https://saralhelp.com/media/site/logos/punjab-and-sind-bank.svg","punjab-gramin-bank":"https://saralhelp.com/media/site/logos/punjab-gramin-bank.png","rajasthan-gramin-bank":"https://saralhelp.com/media/site/logos/rajasthan-gramin-bank.png","rbl-bank":"https://saralhelp.com/media/site/logos/rbl-bank.svg","sbi":"https://saralhelp.com/media/site/logos/sbi.svg","shivalik-small-finance-bank":"https://saralhelp.com/media/site/logos/shivalik-small-finance-bank.png","shriram-finance":"https://saralhelp.com/media/site/logos/shriram-finance.svg","south-indian-bank":"https://saralhelp.com/media/site/logos/south-indian-bank.svg","sundaram-finance":"https://saralhelp.com/media/site/logos/sundaram-finance.svg","suryoday-small-finance-bank":"https://saralhelp.com/media/site/logos/suryoday-small-finance-bank.svg","tamil-nadu-grama-bank":"https://saralhelp.com/media/site/logos/tamil-nadu-grama-bank.svg","tamilnad-mercantile-bank":"https://saralhelp.com/media/site/logos/tamilnad-mercantile-bank.svg","tata-capital":"https://saralhelp.com/media/site/logos/tata-capital.svg","telangana-grameena-bank":"https://saralhelp.com/media/site/logos/telangana-grameena-bank.png","tripura-gramin-bank":"https://saralhelp.com/media/site/logos/tripura-gramin-bank.png","uco-bank":"https://saralhelp.com/media/site/logos/uco-bank.svg","ujjivan-small-finance-bank":"https://saralhelp.com/media/site/logos/ujjivan-small-finance-bank.svg","union-bank-of-india":"https://saralhelp.com/media/site/logos/union-bank-of-india.svg","unity-small-finance-bank":"https://saralhelp.com/media/site/logos/unity-small-finance-bank.svg","utkarsh-small-finance-bank":"https://saralhelp.com/media/site/logos/utkarsh-small-finance-bank.svg","uttar-pradesh-gramin-bank":"https://saralhelp.com/media/site/logos/uttar-pradesh-gramin-bank.png","uttarakhand-gramin-bank":"https://saralhelp.com/media/site/logos/uttarakhand-gramin-bank.svg","west-bengal-gramin-bank":"https://saralhelp.com/media/site/logos/west-bengal-gramin-bank.png","yes-bank":"https://saralhelp.com/media/site/logos/yes-bank.svg"};
  // Per-bank MD/CEO entries supplied by the owner (id -> { name, role, photo }); empty = no leader block.
  var BANK_LEADERS = {"axis-bank":{"name":"Amitabh Chaudhry","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/axis-bank.png"},"bajaj-finance":{"name":"Rajeev Jain","role":"Vice Chairman & Managing Director","photo":"https://saralhelp.com/media/site/leaders/bajaj-finance.jpg"},"bandhan-bank":{"name":"Partha Pratim Sengupta","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/bandhan-bank.png"},"bank-of-baroda":{"name":"Debadatta Chand","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/bank-of-baroda.png"},"bank-of-india":{"name":"Rajneesh Karnatak","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/bank-of-india.jpg"},"canara-bank":{"name":"Brajesh Kumar Singh","role":"Managing Director & Chief Executive Officer","photo":"https://saralhelp.com/media/site/leaders/canara-bank.jpg"},"capital-small-finance-bank":{"name":"Sarvjit Singh Samra","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/capital-small-finance-bank.png"},"central-bank-of-india":{"name":"Kalyan Kumar","role":"Managing Director & Chief Executive Officer","photo":"https://saralhelp.com/media/site/leaders/central-bank-of-india.jpg"},"csb-bank":{"name":"Pralay Mondal","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/csb-bank.jpg"},"esaf-small-finance-bank":{"name":"Dr. K. Paul Thomas","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/esaf-small-finance-bank.jpg"},"federal-bank":{"name":"KVS Manian","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/federal-bank.jpg"},"hdfc-bank":{"name":"Anup Bagchi","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/hdfc-bank.png"},"icici-bank":{"name":"Sandeep Bakhshi","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/icici-bank.jpg"},"idbi-bank":{"name":"Rakesh Sharma","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/idbi-bank.png"},"idfc-first-bank":{"name":"V. Vaidyanathan","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/idfc-first-bank.jpg"},"indian-bank":{"name":"Binod Kumar","role":"Managing Director & Chief Executive Officer","photo":"https://saralhelp.com/media/site/leaders/indian-bank.jpg"},"indian-overseas-bank":{"name":"Ajay Kumar Srivastava","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/indian-overseas-bank.png"},"indusind-bank":{"name":"Rajiv Anand","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/indusind-bank.jpg"},"karnataka-bank":{"name":"Udaya Kumar Hebbar","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/karnataka-bank.png"},"kotak-mahindra-bank":{"name":"Ashok Vaswani","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/kotak-mahindra-bank.jpg"},"manappuram-finance":{"name":"V. P. Nandakumar","role":"Chairman & Managing Director","photo":"https://saralhelp.com/media/site/leaders/manappuram-finance.jpg"},"muthoot-finance":{"name":"Alexander George (Alexander George Muthoot)","role":"Managing Director","photo":"https://saralhelp.com/media/site/leaders/muthoot-finance.jpg"},"north-east-small-finance-bank":{"name":"Rajan Bajaj","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/north-east-small-finance-bank.png"},"pnb":{"name":"Ashok Chandra","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/pnb.png"},"pnb-housing-finance":{"name":"Ajai Kumar Shukla","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/pnb-housing-finance.jpg"},"punjab-and-sind-bank":{"name":"Swarup Kumar Saha","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/punjab-and-sind-bank.jpg"},"rbl-bank":{"name":"R Subramaniakumar","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/rbl-bank.jpg"},"sbi":{"name":"Challa Sreenivasulu Setty","role":"Chairman","photo":"https://saralhelp.com/media/site/leaders/sbi.jpg"},"shivalik-small-finance-bank":{"name":"Anshul Swami","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/shivalik-small-finance-bank.png"},"shriram-finance":{"name":"Parag Sharma","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/shriram-finance.jpg"},"suryoday-small-finance-bank":{"name":"Baskar Babu Ramachandran","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/suryoday-small-finance-bank.png"},"ujjivan-small-finance-bank":{"name":"Carol Furtado","role":"Interim MD & CEO (Whole-Time Executive Director)","photo":"https://saralhelp.com/media/site/leaders/ujjivan-small-finance-bank.jpg"},"union-bank-of-india":{"name":"Asheesh Pandey","role":"Managing Director & Chief Executive Officer","photo":"https://saralhelp.com/media/site/leaders/union-bank-of-india.jpg"},"utkarsh-small-finance-bank":{"name":"Govind Singh","role":"Managing Director & CEO","photo":"https://saralhelp.com/media/site/leaders/utkarsh-small-finance-bank.jpg"}};
  function bankLogo(b, size) {
    var url = WVL_LOGOS[b.id];
    if (url) return '<img class="wvlogo" data-wv="' + b.id + '" data-size="' + size + '" src="' + url + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" style="width:auto;height:auto;max-width:' + Math.round(size * 3.4) + 'px;max-height:' + size + 'px;object-fit:contain;display:block">';
    return (typeof BankLogo !== 'undefined' && BankLogo) ? BankLogo.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: size }) : '';
  }
  var PILLAR_DESC = { psb: 'Public sector banks', private: 'Private sector banks', sfb: 'Small finance banks', rrb: 'One State One RRB', nbfc: 'NBFCs & housing finance' };

  function mount(el, ctx) {
    var C = root.SHCore, M = root.SHFinanceModel, B = root.BankLogo;
    var banks = ctx.banks, meta = ctx.meta, esc = C.esc, inr = C.inr;
    var st = { q: '', cat: 'all', state: 'all', page: 1, ifsc: '', loading: false };
    // Real issuer overlap: which directory institutions actually issue cards in credit-cards.json.
    var cardIssuers = {};
    (ctx.cards || []).forEach(function (c) { if (c.issuer) cardIssuers[c.issuer] = true; });
    var STATES = [];
    banks.forEach(function (b) { if (b.state && STATES.indexOf(b.state) < 0) STATES.push(b.state); });
    STATES.sort();

    el.innerHTML =
      '<h2 class="sh-sr-only">Bank Directory &amp; IFSC Lookup</h2>' +

      '<section class="ab-section"><div class="ab-card ab-ifsc-card ab-ifsc-dock">' +
        '<h3 class="ab-card-title"><span class="difsc-live">Live</span> IFSC lookup</h3>' +
        '<span class="ab-card-note">Bank, branch, address, MICR and payment rails (UPI, IMPS, NEFT, RTGS, SWIFT) for any IFSC code.</span>' +
        '<form class="difsc-form" id="ifscForm" role="search" novalidate>' +
          '<div class="difsc-beam" id="ifscBeam"><div class="difsc-beam-inner">' +
            '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>' +
            '<input id="ifscInput" type="text" maxlength="11" placeholder="e.g. SBIN0000300" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="11-character IFSC code">' +
            '<button class="difsc-clear" id="ifscClear" type="button" aria-label="Clear IFSC code"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button>' +
          '</div></div>' +
          '<button class="ab-btn ab-btn-primary difsc-go" type="submit" id="ifscSubmit">Look up IFSC</button>' +
        '</form>' +
        '<div class="ab-ifsc-result" id="ifscResult" aria-live="polite"></div>' +
      '</div></section>' +

      '<section class="ab-section" aria-labelledby="dirPillarTitle"><h3 class="ab-card-title" id="dirPillarTitle" style="text-align:center">Five banking pillars</h3>' +
      '<div id="fpil" style="margin-top:14px">' +
        '<div class="fpil-card" aria-label="Falling top-to-bottom bar graph of five banking pillars">' +
          '<div class="fpil-viewport"><div class="fpil-yaxis" id="fpilYAxis" aria-hidden="true"></div>' +
          '<div class="fpil-stage"><div class="fpil-gridlines" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="fpil-bars" id="dirPillars"></div></div></div>' +
        '</div>' +
        '<div class="fpil-detail" id="fpilDetail" aria-live="polite">' +
          '<div class="fpil-detail-left"><div id="fpilSwatch" class="fpil-swatch"></div><div><h4 id="fpilTitle" class="fpil-detail-title"></h4><p id="fpilSub" class="fpil-detail-sub"></p></div></div>' +
          '<div class="fpil-stats">' +
            '<div class="fpil-stat"><span class="fpil-stat-l">Institutions</span><span id="fpilCount" class="fpil-stat-v"></span></div>' +
            '<div class="fpil-stat"><span class="fpil-stat-l">Share of total</span><span id="fpilShare" class="fpil-stat-v"></span></div>' +
            '<div class="fpil-stat"><span class="fpil-stat-l">Insurance</span><span id="fpilStatus" class="fpil-stat-v"></span></div>' +
            '<button id="fpilClear" type="button" class="fpil-btn">Clear filter</button>' +
          '</div>' +
        '</div>' +
      '</div></section>' +

      '<section class="ab-section" id="dirShowSec" aria-label="Institution showcase">' +
        '<div class="ab-explorer-controls" id="dirControls">' +
          '<label class="dfr-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg><input id="dirSearch" type="search" placeholder="Search banks, states, sponsor banks…" aria-label="Search institutions"></label>' +
          '<span class="dfr-sep" aria-hidden="true"></span>' +
          '<span class="dfr-select"><select id="dirStateSel" aria-label="Filter by state"><option value="all">All states</option>' + STATES.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('') + '</select><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></span>' +
          '<span class="dfr-sep" aria-hidden="true"></span>' +
          '<div class="dfr-pills" id="dirPills"></div>' +
        '</div>' +
        '<div class="bcar-wrap">' +
          '<div class="bcar" id="dirShowCar" tabindex="0" role="group" aria-roledescription="carousel" aria-label="Institution carousel — use arrow keys to browse">' +
            '<div class="bcar-track" id="dirShowTrack"></div>' +
            '<div class="bcar-nav"><button class="bcar-btn" type="button" data-carprev aria-label="Previous institution">' + ICON_U + '</button><span class="bcar-count" id="dirShowNum" aria-live="polite"></span><button class="bcar-btn" type="button" data-carnext aria-label="Next institution">' + ICON_D + '</button></div>' +
          '</div>' +
          '<div class="bcar-pop" id="dirShowPop" aria-live="polite"></div>' +
        '</div></section>' +

      '<section class="ab-section" id="dirFaqSec" aria-labelledby="dirFaqTitle"><h3 class="ab-card-title" id="dirFaqTitle" style="text-align:center">How the directory works</h3><div class="ab-faq" id="dirFaq"></div></section>' +
      '<p class="ab-disclaimer">Institution list is compiled from public banking sources; RRB sponsor banks reflect the One State One RRB structure. Loan and FD rates shown in cards are indicative category models, not live quotes. IFSC results come from ifsc.razorpay.com.</p>';

    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };

    function setIfscValue(v) {
      var i = $('#ifscInput'), beam = $('#ifscBeam');
      if (i) i.value = v;
      if (beam) beam.classList.toggle('has-text', !!v);
    }

    function bankForIfsc(ifsc) {
      if (!ifsc) return null;
      for (var i = 0; i < banks.length; i++) { var p = banks[i].ifsc_prefix; if (p && ifsc.indexOf(p) === 0) return banks[i]; }
      return null;
    }

    function renderIfsc(data) {
      var box = $('#ifscResult');
      var inst = bankForIfsc(data.IFSC || st.ifsc);
      var logo = inst && B ? B.html({ domain: inst.logo_domain || inst.domain, name: inst.short_name || inst.name, color: inst.brand_color, size: 44 }) : (B ? B.html({ domain: '', name: data.BANK || 'Bank', color: '#334155', size: 44 }) : '');
      var rails = [['UPI', data.UPI], ['IMPS', data.IMPS], ['NEFT', data.NEFT], ['RTGS', data.RTGS], ['SWIFT', data.SWIFT]];
      function row(label, val, copy) {
        if (!val) return '';
        return '<div class="ab-copy-row"><span><span class="ab-muted" style="display:inline-block;min-width:74px">' + esc(label) + '</span> ' + esc(val) + '</span>' + (copy ? '<button class="ab-copy-btn" type="button" data-copy="' + esc(val) + '">Copy</button>' : '') + '</div>';
      }
      box.innerHTML = '<div class="ab-card" style="box-shadow:none"><div class="ab-ifsc-grid">' +
        '<div><div class="ab-ifsc-bank">' + logo + '<div><h3>' + esc(data.BANK || 'Bank') + '</h3><span class="ab-small ab-muted">' + esc(data.BRANCH || 'Branch') + '</span></div></div>' +
          '<div>' + row('IFSC', data.IFSC || st.ifsc, true) + row('MICR', data.MICR, true) + row('Address', data.ADDRESS, false) + row('City', data.CITY, false) + row('District', data.DISTRICT, false) + row('State', data.STATE, false) + row('Contact', data.CONTACT, true) + '</div>' +
          '<div class="ab-rail-badges" aria-label="Payment rails supported">' + rails.map(function (r) { return '<span class="ab-rail-badge' + (r[1] ? ' is-on' : '') + '">' + r[0] + (r[1] ? ' available' : ' not listed') + '</span>'; }).join('') + '</div>' +
        '</div>' +
        '<div><div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><h4 class="ab-card-title" style="font-size:13px">Quick actions</h4>' +
          '<div class="ab-profile-actions"><a class="ab-btn ab-btn-sm" href="#banking/fd-rd-rates" data-close-on-nav>Check FD rates →</a><a class="ab-btn ab-btn-sm" href="#banking/loans-emi" data-close-on-nav>Calculate EMI →</a></div>' +
          '<p class="ab-small ab-muted" style="margin-top:10px">Branch details are returned live by Razorpay’s IFSC API. Always confirm with your bank before sending money.</p></div></div>' +
      '</div></div>';
      C.initCarousels(box); if (B) B.hydrate(box);
    }

    function ifscLookup(code) {
      code = code.toUpperCase().replace(/\s+/g, '');
      var box = $('#ifscResult');
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
        box.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>Enter a valid 11-character IFSC code (4 letters, 0, 6 alphanumeric characters), e.g. SBIN0000300.</span></div>';
        return;
      }
      st.ifsc = code; setIfscValue(code);
      var btn = $('#ifscSubmit'); btn.disabled = true; btn.innerHTML = '<span class="ab-spin" aria-hidden="true"></span> Looking up…';
      box.innerHTML = '<div class="ab-card" style="box-shadow:none" aria-busy="true"><div class="ab-row" style="gap:12px"><span class="ab-skel" style="width:44px;height:44px;border-radius:10px"></span><div style="flex:1"><div class="ab-skel" style="width:40%;height:16px"></div><div class="ab-skel" style="width:25%;height:12px;margin-top:8px"></div></div></div><div class="ab-skel" style="height:12px;margin-top:16px"></div><div class="ab-skel" style="height:12px;width:78%;margin-top:8px"></div><div class="ab-skel" style="height:12px;width:56%;margin-top:8px"></div></div>';
      fetch('https://ifsc.razorpay.com/' + encodeURIComponent(code), { credentials: 'omit' })
        .then(function (r) { if (r.status === 404) throw new Error('NOT_FOUND'); if (!r.ok) throw new Error('HTTP_' + r.status); return r.json(); })
        .then(function (data) { if (!data || (!data.BANK && !data.IFSC)) throw new Error('EMPTY'); renderIfsc(data); })
        .catch(function (err) {
          var msg = err.message === 'NOT_FOUND' ? 'No branch found for ' + code + '. Check the 11-character IFSC code.'
            : 'Live IFSC service could not return a result (' + (err.message || 'network error') + '). Check the code or try again in a moment.';
          box.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>' + esc(msg) + '</span></div>';
        })
        .then(function () { btn.disabled = false; btn.textContent = 'Look up IFSC'; });
    }

    /* Five banking pillars — falling-bars chart (owner-supplied design, v27).
       Top-anchored bars hang from 0 and drop per category with gravity bounce / stagger / sync
       styles; clicking a pillar filters the showcase exactly like the old rail cards did
       (st.cat + renderPills/renderShow/renderGrid). Counts come from meta.categories — never hardcoded. */
    var FPIL_GRAD = { psb: 'linear-gradient(180deg,#0284c7 0%,#1d4ed8 100%)', private: 'linear-gradient(180deg,#6366f1 0%,#6d28d9 100%)', sfb: 'linear-gradient(180deg,#06b6d4 0%,#0f766e 100%)', rrb: 'linear-gradient(180deg,#10b981 0%,#047857 100%)', nbfc: 'linear-gradient(180deg,#f59e0b 0%,#ea580c 100%)' };
    var FPIL_RING = { psb: 'rgba(2,132,199,.55)', private: 'rgba(99,102,241,.55)', sfb: 'rgba(6,182,212,.55)', rrb: 'rgba(16,185,129,.58)', nbfc: 'rgba(245,158,11,.58)' };
    var fpilNodes = [], fpilRaf = null, fpilMax = 28;

    function renderPillars() {
      var cats = meta.categories || [];
      var grid = $('#dirPillars');
      if (!grid) return;
      if (!grid.childElementCount) fpilBuild(cats, grid);
      fpilSync();
    }

    function fpilBuild(cats, grid) {
      fpilNodes.length = 0;
      var maxCount = Math.max.apply(null, cats.map(function (c) { return c.count; }));
      fpilMax = maxCount;
      var ya = $('#fpilYAxis');
      if (ya) ya.innerHTML = [0, .25, .5, .75, 1].map(function (f) { return '<span>' + Math.round(maxCount * f) + '</span>'; }).join('');
      var largestId = (cats.filter(function (c) { return c.count === maxCount; })[0] || {}).id;
      grid.innerHTML = '';
      cats.forEach(function (c) {
        var label = PILLAR_DESC[c.id] || c.label;
        var insTxt = c.dicgc ? 'DICGC ₹5L cover' : 'Not DICGC insured';
        var track = document.createElement('div');
        track.className = 'fpil-track';
        track.setAttribute('data-cat', c.id);
        track.setAttribute('role', 'button');
        track.setAttribute('tabindex', '0');
        track.setAttribute('aria-label', c.short + ': ' + c.count + ' ' + label + ', ' + insTxt);
        track.style.setProperty('--fpil-ring', FPIL_RING[c.id] || 'rgba(79,70,229,.55)');
        var bar = document.createElement('div');
        bar.className = 'fpil-bar';
        bar.style.setProperty('--fpil-bar-bg', FPIL_GRAD[c.id] || 'linear-gradient(180deg,#6366f1 0%,#6d28d9 100%)');
        bar.innerHTML = '<div class="fpil-bar-head"><div class="fpil-bar-toprow"><span class="fpil-bar-code">' + esc(c.short) + '</span>' + (c.id === largestId ? '<span class="fpil-largest">Largest</span>' : '') + '</div><div class="fpil-bar-count">0</div></div>';
        var tip = document.createElement('div');
        tip.className = 'fpil-tip';
        tip.innerHTML = '<div class="fpil-tip-label">' + esc(label) + '</div><span class="fpil-pill ' + (c.dicgc ? 'insured' : 'uninsured') + '"><span class="fpil-long">' + insTxt + '</span><span class="fpil-short">' + (c.dicgc ? 'DICGC ₹5L' : 'No DICGC') + '</span></span>';
        track.appendChild(bar); track.appendChild(tip);
        track.addEventListener('click', function () { fpilToggle(c.id); });
        track.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fpilToggle(c.id); } });
        grid.appendChild(track);
        fpilNodes.push({ c: c, track: track, bar: bar, countEl: bar.querySelector('.fpil-bar-count'), tip: tip, targetPct: (c.count / maxCount) * 78 });
      });
      var clear = $('#fpilClear');
      if (clear) clear.addEventListener('click', function () { st.cat = null; renderPillars(); renderPills(); renderShow(); renderGrid(); });
      fpilDrop();
    }

    function fpilToggle(id) {
      st.cat = st.cat === id ? null : id;
      renderPillars(); renderPills(); renderShow(); renderGrid();
      if (st.cat) { var exp = $('#dirShowSec'); if (exp) window.scrollTo({ top: exp.getBoundingClientRect().top + window.pageYOffset - 110, behavior: C.reduce.matches ? 'auto' : 'smooth' }); }
    }

    function fpilSync() {
      var sel = st.cat && st.cat !== 'all' ? st.cat : null;
      fpilNodes.forEach(function (n) {
        var on = n.c.id === sel;
        n.track.classList.toggle('is-selected', on);
        n.track.classList.toggle('is-dimmed', !!sel && !on);
      });
      var panel = $('#fpilDetail');
      if (!panel) return;
      var c = null;
      fpilNodes.forEach(function (n) { if (n.c.id === sel) c = n.c; });
      if (!c) { panel.classList.remove('is-open'); return; }
      $('#fpilSwatch').style.background = FPIL_GRAD[c.id] || '';
      $('#fpilSwatch').textContent = c.count;
      $('#fpilTitle').textContent = c.short + ' — ' + (PILLAR_DESC[c.id] || c.label);
      $('#fpilSub').textContent = c.count === fpilMax ? 'Largest pillar by number of institutions tracked' : 'Part of the ' + banks.length + ' institutions tracked';
      $('#fpilCount').textContent = c.count + ' / ' + banks.length;
      $('#fpilShare').textContent = ((c.count / banks.length) * 100).toFixed(1) + '%';
      var stat = $('#fpilStatus');
      stat.textContent = c.dicgc ? 'DICGC ₹5L cover' : 'Not DICGC insured';
      stat.className = 'fpil-stat-v ' + (c.dicgc ? 'insured' : 'uninsured');
      panel.classList.add('is-open');
    }

    function fpilEaseBounce(t, i) {
      if (t <= 0) return 0; if (t >= 1) return 1;
      var hitT = .34;
      if (t < hitT) { var p = t / hitT; return p * p; }
      var postT = (t - hitT) / (1 - hitT);
      return 1 + .16 * i * Math.exp(-5.4 * postT) * Math.sin(postT * Math.PI * 3);
    }

    function fpilDrop() {
      if (fpilRaf) cancelAnimationFrame(fpilRaf);
      var done = function () {
        fpilNodes.forEach(function (n) {
          n.bar.style.height = n.targetPct.toFixed(2) + '%'; n.bar.style.transform = 'scaleX(1)'; n.bar.style.filter = '';
          n.tip.style.top = n.targetPct.toFixed(2) + '%'; n.tip.style.opacity = '1';
          n.countEl.textContent = String(n.c.count);
        });
        fpilRaf = null;
      };
      if (C.reduce.matches) { done(); return; }
      var start = performance.now();
      var tick = function (now) {
        var allDone = true;
        fpilNodes.forEach(function (n, idx) {
          var el = now - start - idx * 110;
          if (el <= 0) { n.bar.style.height = '0%'; n.tip.style.top = '0%'; n.tip.style.opacity = '0'; n.countEl.textContent = '0'; allDone = false; return; }
          var rawT = Math.min(1, el / 1280); if (rawT < 1) allDone = false;
          var eased = fpilEaseBounce(rawT, 1), sx = 1, glow = 0;
          if (rawT >= .34 && rawT < .92) { var p = (rawT - .34) / .58; var env = Math.exp(-6 * p); sx = 1 + .045 * env * Math.sin(p * Math.PI * 3); glow = env * .14; }
          var pct = Math.max(0, n.targetPct * eased);
          n.bar.style.height = pct.toFixed(2) + '%';
          n.bar.style.transform = sx !== 1 ? 'scaleX(' + sx.toFixed(4) + ')' : 'scaleX(1)';
          n.bar.style.filter = glow > .01 ? 'brightness(' + (1 + glow).toFixed(3) + ')' : '';
          n.tip.style.top = pct.toFixed(2) + '%';
          n.tip.style.opacity = Math.min(1, rawT * 1.9).toFixed(2);
          n.countEl.textContent = String(rawT >= .98 ? n.c.count : Math.max(0, Math.round(n.c.count * Math.max(0, Math.min(1.12, eased)))));
        });
        if (!allDone) fpilRaf = requestAnimationFrame(tick); else done();
      };
      fpilRaf = requestAnimationFrame(tick);
    }

    function renderPills() {
      var cats = meta.categories || [];
      function tab(id, label, count) {
        return '<button class="dfr-tab" type="button" data-dircat="' + id + '" aria-pressed="' + (st.cat === id) + '" aria-label="' + esc(label + ' · ' + count + ' institutions') + '"><span>' + esc(label) + '</span></button>';
      }
      $('#dirPills').innerHTML = tab('all', 'All', banks.length) + cats.map(function (c) { return tab(c.id, c.short, c.count); }).join('');
    }

    function filtered() {
      var q = st.q.trim().toLowerCase();
      return banks.filter(function (b) {
        if (st.cat !== 'all' && b.category !== st.cat) return false;
        if (st.state !== 'all' && b.state !== st.state) return false;
        if (!q) return true;
        var hay = [b.name, b.short_name, b.hq, b.state, b.sponsor, b.category_label, b.category].join(' ').toLowerCase();
        return hay.indexOf(q) > -1;
      }).sort(function (a, b) {
        var order = { psb: 0, private: 1, sfb: 2, rrb: 3, nbfc: 4 };
        return (order[a.category] - order[b.category]) || a.name.localeCompare(b.name);
      });
    }

    function renderGrid() {
      var grid = $('#dirGrid'); if (!grid) return; /* explorer section removed in v18; filters feed renderShow() */
      var list = filtered(), per = 10, pages = Math.max(1, Math.ceil(list.length / per)); st.page = Math.min(st.page, pages);
      var slice = list.slice((st.page - 1) * per, st.page * per);
      $('#dirCount').textContent = list.length + ' of ' + banks.length + ' institutions';
      $('#dirGrid').innerHTML = slice.length ? slice.map(function (b) {
        var logo = B ? B.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: 40 }) : '';
        var hl = C.pct(M.loanRate(b, 'home'), 2), fd = C.pct(M.fdRates(b, 'general').special, 2);
        var dc = b.category === 'nbfc' ? '<span class="ab-badge ab-badge-amber">NBFC · not DICGC</span>' : '<span class="ab-badge ab-badge-teal">DICGC ₹5L</span>';
        return '<button type="button" class="ab-bank-card" data-bank="' + b.id + '">' + logo + '<div class="ab-bank-card-body"><h3>' + esc(b.name) + '</h3>' +
          '<div class="ab-bank-card-meta">' + esc(M.CAT_SHORT[b.category]) + (b.hq ? ' · ' + esc(b.hq) + ', ' + esc(b.state) : ' · ' + esc(b.state)) + (b.sponsor ? ' · Sponsor: ' + esc(b.sponsor) : '') + '</div>' +
          '<div class="ab-bank-card-stats">' + dc + '<span class="ab-badge ab-badge-neutral">RBI regulated</span><span class="ab-badge ab-badge-neutral">Home loan from ' + hl + '</span><span class="ab-badge ab-badge-neutral">FD up to ' + fd + '</span></div></div></button>';
      }).join('') : '<div class="ab-empty" style="grid-column:1/-1">No institutions match “' + esc(st.q) + '”. Try a state name, sponsor bank or clear the category filter.</div>';
      if (B) B.hydrate($('#dirGrid'));
      var pager = $('#dirPager'); pager.innerHTML = '';
      function btn(label, page, cur, dis) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cur) b.setAttribute('aria-current', 'page'); b.disabled = !!dis; if (!dis && page !== st.page) b.addEventListener('click', function () { st.page = page; renderGrid(); window.scrollTo({ top: el.querySelector('#dirExpTitle').getBoundingClientRect().top + window.pageYOffset - 150, behavior: C.reduce.matches ? 'auto' : 'smooth' }); }); pager.appendChild(b); }
      btn('Prev', st.page - 1, false, st.page <= 1);
      for (var p = 1; p <= pages; p++) { if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) btn(String(p), p, p === st.page, false); else if (p === 2 || p === pages - 1) { var sp = document.createElement('span'); sp.className = 'ab-muted'; sp.textContent = '…'; pager.appendChild(sp); } }
      btn('Next', st.page + 1, false, st.page >= pages);
    }

    /* Institution showcase: 3D stack carousel (Team Carousel layout). Cards are white; the bank /
       NBFC logo occupies the top 33% of the card. Centre card opens the dossier, side cards centre. */
    var carList = [], carCards = [], carIdx = 0;
    function renderPop(b) {
      var pop = $('#dirShowPop'); if (!pop || !b) return;
      if (pop.getAttribute('data-pop-id') === b.id) return;
      pop.setAttribute('data-pop-id', b.id);
      pop.innerHTML = dossierPop(b);
      if (B) B.hydrate(pop);
      pop.classList.remove('is-swap');
      void pop.offsetWidth;
      pop.classList.add('is-swap');
    }
    function carPos() {
      var n = carCards.length; if (!n) return;
      carIdx = ((carIdx % n) + n) % n;
      carCards.forEach(function (c, i) {
        var off = (i - carIdx + n) % n;
        var cls = off === 0 ? 'center' : off === 1 ? 'down-1' : off === 2 ? 'down-2' : off === n - 1 ? 'up-1' : off === n - 2 ? 'up-2' : 'hidden';
        c.className = 'bcard ' + cls;
        c.setAttribute('aria-hidden', cls === 'hidden' ? 'true' : 'false');
        c.tabIndex = cls === 'center' ? 0 : -1;
      });
      // lazy-hydrate only the 5 visible logo slots so 80+ cards do not fire requests up front
      for (var k = -2; k <= 2; k++) { var ci = ((carIdx + k) % n + n) % n; if (B && carCards[ci]) B.hydrate(carCards[ci]); }
      var num = $('#dirShowNum'); if (num) num.textContent = (carIdx + 1) + ' / ' + n;
      var cnt = $('#dirShowCount'); if (cnt) cnt.textContent = (carIdx + 1) + ' / ' + n + ' institutions';
      renderPop(carList[carIdx]);
    }
    function renderShow() {
      carList = filtered();
      var track = $('#dirShowTrack'); if (!track) return;
      if (!carList.length) {
        track.innerHTML = '<div class="ab-empty" style="position:static;margin:auto;text-align:center">No institutions match these filters.</div>';
        carCards = []; carIdx = 0;
        var pop = $('#dirShowPop');
        if (pop) { pop.setAttribute('data-pop-id', 'none'); pop.innerHTML = '<h4 class="bcar-pop-title">No matches</h4><p class="ab-small ab-muted" style="margin:0">Try another search, state or category — or clear the filters.</p>'; }
        var num0 = $('#dirShowNum'); if (num0) num0.textContent = '0 / 0';
        var cnt0 = $('#dirShowCount'); if (cnt0) cnt0.textContent = '0 of ' + banks.length + ' institutions';
        return;
      }
      track.innerHTML = carList.map(function (b, i) {
        var logo = bankLogo(b, 64);
        var dc = b.category === 'nbfc' ? '<span class="ab-badge ab-badge-amber">NBFC \u2014 not DICGC</span>' : '<span class="ab-badge ab-badge-teal">DICGC \u20b95L</span>';
        return '<button type="button" class="bcard" data-bci="' + i + '" data-bank="' + b.id + '">' +
          '<span class="bcard-logo">' + logo + '</span>' +
          '<span class="bcard-body"><span class="bcard-name">' + esc(b.name) + '</span>' +
          '<span class="bcard-meta">' + esc(M.CAT_SHORT[b.category]) + (b.hq ? ' \u00b7 ' + esc(b.hq) + ', ' + esc(b.state) : ' \u00b7 ' + esc(b.state)) + '</span>' +
          '<span class="bcard-tags">' + dc + '</span></span></button>';
      }).join('');
      carCards = $$('#dirShowTrack .bcard');
      carIdx = 0;
      carPos();
    }

    function dossierInner(b) {
      var logo = bankLogo(b, 58);
      var hasCards = cardIssuers[b.name] || (b.short_name && b.short_name.length > 2 && Object.keys(cardIssuers).some(function (i) { return i.indexOf(b.short_name) > -1; }));
      var tiles = [];
      // v26: bg arg ignored — one quiet bordered surface instead of the pastel rainbow.
      function tile(lbl, val) { if (val && val !== '—') tiles.push('<div class="dir-tile"><span>' + esc(lbl) + '</span><b>' + esc(val) + '</b></div>'); }
      tile('Founded', b.founded, 'var(--ab-indigo-soft)');
      tile('Regulator', b.regulator || 'RBI', 'var(--ab-teal-soft)');
      tile('Deposit cover', b.category === 'nbfc' ? 'Not DICGC insured' : 'DICGC ₹5 lakh', 'var(--ab-amber-soft)');
      tile('IFSC prefix', b.ifsc_prefix, 'var(--ab-rose-soft)');
      tile('Customer care', b.helpline, 'var(--ab-teal-soft)');
      tile('Website', b.domain, 'var(--ab-indigo-soft)');
      // v26: single indigo accent — the teal/indigo/amber traffic-light bars carried no meaning.
      function bar(lbl, rate) { var w = Math.max(4, Math.min(100, ((rate || 0) - 5) / 5 * 100)); return '<div class="dir-bar"><span class="dir-bar-l">' + esc(lbl) + '</span><span class="dir-bar-t"><i style="width:' + w.toFixed(0) + '%;background:var(--ab-indigo)"></i></span><b>' + C.pct(rate, 2) + '</b></div>'; }
      var fdr = M.fdRates(b, 'general');
      var rates = '<div class="dir-bars"><div class="ab-small" style="font-weight:700;margin-bottom:8px">Indicative rate snapshot (% p.a.)</div>' +
        bar('FD · 3 year', fdr.y3) + bar('FD · special', fdr.special) + bar('Home loan · from', M.loanRate(b, 'home')) +
        '<div class="ab-small ab-muted" style="margin-top:6px">Indicative category-model rates — confirm with the bank before acting.</div></div>';
      var dl = '<dl class="ab-dl"><dt>Category</dt><dd>' + esc(b.category_label) + '</dd><dt>Headquarters</dt><dd>' + esc(b.hq ? b.hq + ', ' + b.state : (b.state || '—')) + '</dd>' +
        (b.sponsor ? '<dt>Sponsor bank</dt><dd>' + esc(b.sponsor) + '</dd>' : '') + '</dl>';
      var inner = '<div class="ab-profile-logo">' + logo + '<div><span class="ab-kicker" style="display:block;margin:0 0 2px">' + esc(b.category_label) + '</span><span class="ab-small ab-muted">' + esc(b.state || '') + '</span></div></div>' +
        (function () { var ld = BANK_LEADERS[b.id]; return ld ? '<div class="bcar-leader"><img class="bcar-leader-photo" src="' + esc(ld.photo) + '" alt="' + esc(ld.name) + ', ' + esc(ld.role) + '" loading="lazy" width="64" height="64"><div><span class="bcar-leader-role">' + esc(ld.role) + '</span><b>' + esc(ld.name) + '</b></div></div>' : ''; })() +
        '<div class="ab-row" style="gap:6px;margin-bottom:12px">' + (b.category === 'nbfc' ? '<span class="ab-badge ab-badge-amber">NBFC · not DICGC</span>' : '<span class="ab-badge ab-badge-teal">DICGC ₹5L cover</span>') + '<span class="ab-badge ab-badge-neutral">RBI regulated</span></div>' +
        '<div class="dir-grid">' +
          '<div><div class="dir-tiles">' + tiles.join('') + '</div>' + dl + '</div>' +
          '<div>' + rates +
            '<div class="ab-profile-actions"><a class="ab-btn ab-btn-sm ab-btn-primary" href="#banking/fd-rd-rates" data-close-on-nav>Check FD rates →</a><a class="ab-btn ab-btn-sm" href="#banking/loans-emi" data-close-on-nav>Calculate EMI →</a>' +
            (hasCards ? '<a class="ab-btn ab-btn-sm" href="#banking/credit-cards" data-close-on-nav>View credit cards →</a>' : '') +
            (b.netbanking ? '<a class="ab-btn ab-btn-sm" href="' + esc(b.netbanking) + '" target="_blank" rel="noopener noreferrer">NetBanking ↗</a>' : '') +
            (b.helpline ? '<button class="ab-btn ab-btn-sm" type="button" data-copy="' + esc(b.helpline) + '">Copy helpline</button>' : '') +
            (b.ifsc_prefix ? '<button class="ab-btn ab-btn-sm" type="button" data-ifsc-prefix="' + esc(b.ifsc_prefix) + '">Look up a branch (' + esc(b.ifsc_prefix) + '…)</button>' : '') +
            '<button class="ab-btn ab-btn-sm" type="button" data-dossier-pdf="' + esc(b.id) + '">Download dossier (PDF)</button></div>' +
          '</div>' +
        '</div>';
      return inner;
    }
    /* Pop-only dossier (v40): owner layout — the logo sits centred on top; below it the identity
       block (name / category · HQ / badges) on the LEFT with the MD/CEO card on the RIGHT; then a
       bento grid of the bank's real figures (rates / founded / cover / regulator / care / IFSC /
       website) with the quick actions as the full-width last row. The business mix section was
       removed by owner request. Same action hooks as before (data-copy / data-ifsc-prefix /
       data-close-on-nav / data-dossier-pdf); the modal dossierInner is untouched. */
    function dossierPop(b) {
      var logo = bankLogo(b, 64);
      var hasCards = cardIssuers[b.name] || (b.short_name && b.short_name.length > 2 && Object.keys(cardIssuers).some(function (i) { return i.indexOf(b.short_name) > -1; }));
      var dicgcBadge = b.category === 'nbfc'
        ? '<span class="dp-badge dp-badge-amber">Not DICGC insured</span>'
        : '<span class="dp-badge dp-badge-pos">DICGC ₹5L cover</span>';
      var ld = BANK_LEADERS[b.id];
      var leader = '';
      if (ld) {
        var avatar = ld.photo
          ? '<img class="dp-leader-photo" src="' + esc(ld.photo) + '" alt="" decoding="async" width="40" height="40">'
          : '<span class="dp-leader-initials" aria-hidden="true">' + esc(ld.name.trim().split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('')) + '</span>';
        leader = '<div class="dp-leader">' + avatar + '<div><span class="dp-leader-role">' + esc(ld.role) + '</span><span class="dp-leader-name">' + esc(ld.name) + '</span></div></div>';
      }
      var COPY_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
      var EXT_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M7 7h10v10"/></svg>';
      var fdr = M.fdRates(b, 'general');
      var lr = M.loanRate(b, 'home');
      function dpBar(lbl, rate, loan) {
        var w = Math.max(4, Math.min(100, ((rate || 0) - 5) / 5 * 100));
        return '<div class="dp-rate"><div class="dp-rate-top"><span class="dp-rate-l">' + esc(lbl) + '</span><span class="dp-rate-v">' + C.pct(rate, 2) + '</span></div><div class="dp-track' + (loan ? ' is-loan' : '') + '" role="progressbar" aria-valuenow="' + (rate || 0) + '" aria-valuemin="0" aria-valuemax="10" aria-label="' + esc(lbl) + ' rate"><i style="width:' + w.toFixed(0) + '%"></i></div></div>';
      }
      var btns =
        '<a class="dp-btn dp-btn-primary" href="#banking/fd-rd-rates" data-close-on-nav><span>Check FD rates</span><span class="dp-arr">→</span></a>' +
        '<a class="dp-btn" href="#banking/loans-emi" data-close-on-nav><span>Calculate EMI</span><span class="dp-arr">→</span></a>' +
        (hasCards ? '<a class="dp-btn" href="#banking/credit-cards" data-close-on-nav><span>Credit cards</span><span class="dp-arr">→</span></a>' : '') +
        (b.netbanking ? '<a class="dp-btn" href="' + esc(b.netbanking) + '" target="_blank" rel="noopener noreferrer"><span>NetBanking</span><span class="dp-arr">↗</span></a>' : '') +
        (b.ifsc_prefix ? '<button type="button" class="dp-btn" data-ifsc-prefix="' + esc(b.ifsc_prefix) + '"><span>Find ' + esc(b.ifsc_prefix) + ' branch</span><span class="dp-arr">→</span></button>' : '');
      function bigv(v) { return '<p class="dp-big">' + esc(v) + '</p>'; }
      function copyBtn(val, label) { return '<button type="button" class="dp-copy" data-copy="' + esc(val) + '" aria-label="' + esc(label) + '">' + COPY_SVG + '</button>'; }
      // brand_colour drives one low-alpha wash + the tile rule; the tile is the only tinted surface.
      var brand = /^#[0-9a-f]{6}$/i.test(String(b.brand_color || '')) ? ' style="--dp-acc:' + b.brand_color + '"' : '';
      var bento = '<div class="dp-bento"' + brand + '>' +
        '<div class="dp-b dp-b-rates"><div class="dp-h">Indicative rates <span>% p.a.</span></div>' + dpBar('FD · 3 year', fdr.y3) + dpBar('FD · special', fdr.special) + dpBar('Home loan · from', lr, true) + '<p class="dp-note">Category-model rates — confirm with the bank before acting.</p></div>' +
        '<div class="dp-b"><p class="dp-cell-l">Founded</p>' + bigv(b.founded || '—') + '</div>' +
        '<div class="dp-b"><p class="dp-cell-l">Deposit cover</p>' + bigv(b.category === 'nbfc' ? 'None' : '₹5 lakh') + '<p class="dp-small">' + (b.category === 'nbfc' ? 'NBFC · outside DICGC' : 'DICGC insured') + '</p></div>' +
        '<div class="dp-b"><p class="dp-cell-l">Regulator</p>' + bigv(b.regulator || 'RBI') + '</div>' +
        '<div class="dp-b"><div class="dp-b-row"><p class="dp-cell-l">Customer care</p>' + (b.helpline ? copyBtn(b.helpline, 'Copy customer care number') : '') + '</div>' + bigv(b.helpline || '—') + '</div>' +
        (b.ifsc_prefix ? '<div class="dp-b dp-b-ifsc"><div class="dp-b-row"><p class="dp-cell-l">IFSC prefix</p>' + copyBtn(b.ifsc_prefix, 'Copy IFSC prefix ' + b.ifsc_prefix) + '</div>' + bigv(b.ifsc_prefix) + '<p class="dp-small">First four characters of every branch code</p></div>' : '') +
        (b.domain ? '<a class="dp-b dp-b-site' + (b.ifsc_prefix ? '' : ' dp-b-wide') + '" href="https://' + esc(String(b.domain).replace(/^https?:\/\//, '')) + '" target="_blank" rel="noopener noreferrer"><div class="dp-b-row"><div><p class="dp-cell-l">Website</p>' + bigv(b.domain) + '</div><span class="dp-copy" aria-hidden="true">' + EXT_SVG + '</span></div></a>' : '') +
        '<div class="dp-b dp-b-actions"><div class="dp-h">Quick actions</div><div class="dp-btns">' + btns + '</div><button type="button" class="dp-btn dp-pdf" data-dossier-pdf="' + esc(b.id) + '"><span>Download summary PDF</span><span class="dp-arr">↓</span></button></div>' +
        '</div>';
      return '<div class="dp-logo">' + logo + '</div>' +
        '<div class="dp-head">' +
          '<div class="dp-id"><h3 class="dp-name">' + esc(b.name) + '</h3><p class="dp-sub">' + esc(b.category_label) + ' · ' + esc(b.hq ? b.hq + ', ' + b.state : (b.state || '')) + '</p><div class="dp-badges">' + dicgcBadge + '<span class="dp-badge dp-badge-neu">RBI regulated</span></div></div>' +
          leader +
        '</div>' +
        bento;
    }
    function openBank(id) {
      var b = banks.filter(function (x) { return x.id === id; })[0]; if (!b) return;
      C.openModal(el, C.modalShell(b.name, dossierInner(b),
        'Rates shown are indicative category-model rates, not quotes. Confirm current rates and charges on the official bank website or branch.'));
      C.wireCloseButtons(el);
    }

    var FAQ_QA = [
      { q: 'How is an IFSC code structured, and what does the lookup return?',
        a: 'An IFSC (Indian Financial System Code) is 11 characters: 4 letters identifying the bank, a 0, and 6 characters identifying the specific branch (e.g. SBIN0000300). Every branch of every RBI-regulated bank has exactly one. The live lookup here returns the bank and branch names, full address, city, district and state, the MICR code, the branch contact number, and which payment rails — UPI, IMPS, NEFT, RTGS and SWIFT — that branch supports.' },
      { q: 'Is my deposit safe in every bank listed here?',
        a: 'No — deposit insurance differs by category. Banks and small finance banks are covered by DICGC insurance up to ₹5 lakh per depositor per bank (principal plus interest). NBFCs and housing finance companies are not banks at all: they cannot accept demand deposits and carry no DICGC cover, so their deposits are a different, higher-risk product. Each card in the institution showcase marks its DICGC status.' },
      { q: 'Why are there 28 regional rural banks with one per state?',
        a: 'Since RBI\'s "One State One RRB" consolidation, each state has a single Regional Rural Bank sponsored by one of the public sector banks — for example, Odisha Grameen Bank is sponsored by Union Bank of India. RRBs focus on rural and semi-urban banking, are jointly held by the Centre, the sponsor bank and the state, and use their sponsor bank\'s IFSC series.' },
      { q: 'What is the difference between a bank and an NBFC in this directory?',
        a: 'Banks (public sector, private, small finance and regional rural) accept demand deposits, are directly DICGC-insured, and clear payments through the full rail set. NBFCs and housing finance companies lend — retail, gold, vehicle, home loans — but cannot offer cheque accounts or savings accounts, and are regulated by RBI under separate NBFC norms. The directory labels each institution\'s category so the two are never confused.' },
      { q: 'Can I verify a branch before sending money here?',
        a: 'Yes — that is the main use of this page. Enter the beneficiary\'s 11-character IFSC code in the live lookup: it confirms the bank, branch and address match what the payee told you, and shows whether the branch supports the rail you plan to use. For large transfers, confirm the IFSC and account number with the branch directly — the lookup data comes live from ifsc.razorpay.com and occasionally lags new or merged branches.' }
    ];
    /* FAQ categories per FAQ_QA index (presentation only — text + JSON-LD untouched) */
    var FAQ_CAT = ['ifsc', 'safety', 'general', 'general', 'ifsc'];
    var DFQ_CATS = [{ id: 'general', label: 'General' }, { id: 'ifsc', label: 'IFSC & branches' }, { id: 'safety', label: 'Deposit safety' }];
    var dfqState = { cat: 'general', q: '', open: null };
    function renderFaq() {
      var host = $('#dirFaq'); if (!host) return;
      host.innerHTML =
        '<div class="dfq-shell">' +
          '<aside class="dfq-side"><nav class="dfq-nav" role="tablist" aria-label="Directory FAQ categories">' +
            DFQ_CATS.map(function (c) { return '<button class="dfq-tab" type="button" role="tab" data-dfqcat="' + c.id + '">' + esc(c.label) + '</button>'; }).join('') +
          '</nav></aside>' +
          '<section class="dfq-main"><header class="dfq-head"><h4 class="dfq-title" id="dfqTitle">General</h4><input type="search" class="dfq-search" id="dfqSearch" placeholder="Search questions" aria-label="Search directory questions"></header><div class="dfq-list" id="dfqList" role="region" aria-live="polite"></div></section>' +
        '</div>';
      host.addEventListener('click', function (e) {
        var tab = e.target.closest && e.target.closest('.dfq-tab');
        if (tab) { dfqState.cat = tab.getAttribute('data-dfqcat'); dfqState.q = ''; var s = $('#dfqSearch'); if (s) s.value = ''; pickFirst(); return; }
        var tr = e.target.closest && e.target.closest('.dfq-trigger');
        if (tr) { var it = tr.closest('.dfq-item'); var idx = +it.getAttribute('data-idx'); dfqState.open = (dfqState.open === idx) ? null : idx; renderFaqList(); }
      });
      var search = $('#dfqSearch');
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
      var titleEl = $('#dfqTitle');
      if (titleEl) titleEl.textContent = norm ? ('Search results (' + r.items.length + ')') : DFQ_CATS.filter(function (c) { return c.id === dfqState.cat; })[0].label;
      Array.prototype.forEach.call(document.querySelectorAll('#dirFaq .dfq-tab'), function (t) {
        t.setAttribute('aria-selected', String(!norm && t.getAttribute('data-dfqcat') === dfqState.cat));
      });
      var list = $('#dfqList'); if (!list) return;
      if (!r.items.length) { list.innerHTML = '<p class="dfq-empty">No results for "' + esc(dfqState.q.trim()) + '". Try another word or pick a category.</p>'; return; }
      list.innerHTML = r.items.map(function (it) {
        var open = dfqState.open === it.i;
        return '<div class="dfq-item" data-open="' + open + '" data-idx="' + it.i + '"><button class="dfq-trigger" type="button" aria-expanded="' + open + '" aria-controls="dfq-p-' + it.i + '"><span>' + esc(it.x.q) + '</span><span class="dfq-icon" aria-hidden="true"></span></button>' +
          '<div class="dfq-panel" id="dfq-p-' + it.i + '" data-open="' + open + '"><div class="dfq-panel-inner"><p class="dfq-answer">' + esc(it.x.a) + '</p></div></div></div>';
      }).join('');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-dir-faq-css')) return;
      var s = document.createElement('style'); s.id = 'sh-dir-faq-css';
      s.textContent =
        /* Glass FAQ shell — adapted from the owner-supplied FAQ reference (sidebar tabs + search + animated accordion) */
        '#bankingDash #dirFaq{max-width:1000px;margin:14px auto 0}' +
        '#bankingDash #dirFaq .dfq-shell{display:grid;grid-template-columns:250px 1fr;border-radius:24px;background:rgba(255,255,255,.62);backdrop-filter:blur(28px) saturate(175%);-webkit-backdrop-filter:blur(28px) saturate(175%);border:1px solid rgba(255,255,255,.85);box-shadow:0 20px 50px -20px rgba(15,23,42,.14),inset 0 1px 0 rgba(255,255,255,.9);overflow:hidden;margin-top:0;color:#0f172a;--dfq-text:#0f172a;--dfq-muted:#526071;--dfq-card:rgba(255,255,255,.52);--dfq-card-open:rgba(255,255,255,.85);--dfq-active:rgba(255,255,255,.9);--dfq-border:rgba(15,23,42,.08);--dfq-border-strong:rgba(255,255,255,.9);--dfq-focus:#2563eb}' +
        'html[data-theme="dark"] #bankingDash #dirFaq .dfq-shell{background:rgba(22,26,35,.58);border-color:rgba(255,255,255,.14);color:#f1f5f9;--dfq-text:#f1f5f9;--dfq-muted:#94a3b8;--dfq-card:rgba(255,255,255,.035);--dfq-card-open:rgba(255,255,255,.075);--dfq-active:rgba(255,255,255,.11);--dfq-border:rgba(255,255,255,.09);--dfq-border-strong:rgba(255,255,255,.14);--dfq-focus:#60a5fa;box-shadow:0 24px 60px -20px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.12)}' +
        'html[data-theme="dark"] #bankingDash #dirFaq .dfq-side{background:rgba(14,17,24,.42)}' +
        '#bankingDash #dirFaq .dfq-side{padding:28px 18px;background:rgba(255,255,255,.36);border-right:1px solid var(--dfq-border)}' +
        '#bankingDash #dirFaq .dfq-nav{display:flex;flex-direction:column;gap:4px}' +
        '#bankingDash #dirFaq .dfq-tab{appearance:none;background:transparent;border:1px solid transparent;text-align:left;font:inherit;font-size:14px;font-weight:500;color:var(--dfq-muted);padding:10px 14px;border-radius:12px;cursor:pointer;transition:background-color .16s ease,color .16s ease,box-shadow .16s ease,border-color .16s ease}' +
        '#bankingDash #dirFaq .dfq-tab:hover{color:var(--dfq-text);background:rgba(128,128,128,.08)}' +
        '#bankingDash #dirFaq .dfq-tab[aria-selected="true"]{background:var(--dfq-active);color:var(--dfq-text);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #dirFaq .dfq-tab:focus-visible,#bankingDash #dirFaq .dfq-trigger:focus-visible,#bankingDash #dirFaq .dfq-search:focus-visible{outline:2px solid var(--dfq-focus);outline-offset:2px}' +
        '#bankingDash #dirFaq .dfq-main{padding:32px 36px 36px;min-width:0}' +
        '#bankingDash #dirFaq .dfq-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px}' +
        '#bankingDash #dirFaq .dfq-title{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0;color:var(--dfq-text)}' +
        '#bankingDash #dirFaq .dfq-search{width:230px;height:38px;padding:0 12px;font:inherit;font-size:14px;color:var(--dfq-text);background:var(--dfq-card);border:1px solid var(--dfq-border);border-radius:10px;outline:none;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background-color .15s ease,border-color .15s ease}' +
        '#bankingDash #dirFaq .dfq-search::placeholder{color:var(--dfq-muted)}' +
        '#bankingDash #dirFaq .dfq-search:focus{background:var(--dfq-active);border-color:var(--dfq-muted)}' +
        '#bankingDash #dirFaq .dfq-list{display:flex;flex-direction:column;gap:10px}' +
        '#bankingDash #dirFaq .dfq-item{border-radius:14px;background:var(--dfq-card);border:1px solid var(--dfq-border);transition:background-color .18s ease,border-color .18s ease,box-shadow .18s ease}' +
        '#bankingDash #dirFaq .dfq-item[data-open="true"]{background:var(--dfq-card-open);border-color:var(--dfq-border-strong);box-shadow:0 6px 18px -6px rgba(15,23,42,.12),inset 0 1px 0 rgba(255,255,255,1)}' +
        '#bankingDash #dirFaq .dfq-trigger{width:100%;appearance:none;background:transparent;border:0;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:20px;text-align:left;font:inherit;font-size:15px;font-weight:500;color:var(--dfq-text);cursor:pointer}' +
        '#bankingDash #dirFaq .dfq-icon{flex-shrink:0;width:18px;height:18px;position:relative;color:var(--dfq-muted)}' +
        '#bankingDash #dirFaq .dfq-icon::before,#bankingDash #dirFaq .dfq-icon::after{content:"";position:absolute;background:currentColor;top:50%;left:50%;transform:translate(-50%,-50%);transition:transform .2s cubic-bezier(.22,1,.36,1),opacity .18s ease}' +
        '#bankingDash #dirFaq .dfq-icon::before{width:12px;height:1.5px}' +
        '#bankingDash #dirFaq .dfq-icon::after{width:1.5px;height:12px}' +
        '#bankingDash #dirFaq .dfq-trigger[aria-expanded="true"] .dfq-icon::after{transform:translate(-50%,-50%) rotate(90deg);opacity:0}' +
        '#bankingDash #dirFaq .dfq-panel{display:grid;grid-template-rows:0fr;transition:grid-template-rows .24s cubic-bezier(.22,1,.36,1)}' +
        '#bankingDash #dirFaq .dfq-panel[data-open="true"]{grid-template-rows:1fr}' +
        '#bankingDash #dirFaq .dfq-panel-inner{overflow:hidden}' +
        '#bankingDash #dirFaq .dfq-answer{padding:0 28px 18px 20px;margin:0;font-size:14px;line-height:1.65;color:var(--dfq-muted)}' +
        '#bankingDash #dirFaq .dfq-empty{padding:36px 4px;margin:0;font-size:14px;color:var(--dfq-muted)}' +
        '@media(max-width:720px){#bankingDash #dirFaq .dfq-shell{grid-template-columns:1fr;border-radius:20px}#bankingDash #dirFaq .dfq-side{padding:16px;border-right:0;border-bottom:1px solid var(--dfq-border)}#bankingDash #dirFaq .dfq-label{display:none}#bankingDash #dirFaq .dfq-nav{flex-direction:row;overflow-x:auto;gap:6px}#bankingDash #dirFaq .dfq-tab{white-space:nowrap}#bankingDash #dirFaq .dfq-main{padding:22px 18px 24px}#bankingDash #dirFaq .dfq-head{flex-direction:column;align-items:stretch}#bankingDash #dirFaq .dfq-search{width:100%}}' +
        '@media (prefers-reduced-motion:reduce){#bankingDash #dirFaq .dfq-panel,#bankingDash #dirFaq .dfq-icon::before,#bankingDash #dirFaq .dfq-icon::after,#bankingDash #dirFaq .dfq-item{transition:none}}';
      document.head.appendChild(s);
    }
    function injectSchema() {
      if (document.getElementById('sh-dir-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Bank Directory & Live IFSC Lookup — SaralHelp', url: 'https://saralhelp.com/finance/#banking/bank-directory',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Live 11-character IFSC lookup (bank, branch, address, MICR, payment rails) plus a directory of ' + banks.length + ' RBI-regulated Indian banks and NBFCs across ' + STATES.length + ' states and five categories, with DICGC deposit-cover status, sponsor banks and helplines.' },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) {
            return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } };
          }) },
        { '@type': 'ItemList', name: 'RBI-regulated Indian banks and NBFCs listed on SaralHelp', itemListElement: banks.map(function (b, i) {
            var desc = (b.category_label || b.category) + (b.state ? ', ' + b.state : '') + (b.category === 'nbfc' ? ', not DICGC insured' : ', DICGC insured up to ₹5 lakh') + (b.founded ? ', founded ' + b.founded : '') + '.';
            return { '@type': 'ListItem', position: i + 1, item: { '@type': b.category === 'nbfc' ? 'FinancialService' : 'BankOrCreditUnion', name: b.name, description: desc } };
          }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-dir-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }

    function exportDossierPdf(b) {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      doc.setFontSize(16); doc.text('SaralHelp - Bank Dossier', 40, 44);
      doc.setFontSize(13); doc.text(String(b.name).slice(0, 60), 40, 66);
      doc.setFontSize(10);
      doc.text('Category: ' + (b.category_label || b.category) + '   Regulator: ' + (b.regulator || 'RBI'), 40, 88);
      doc.text('Deposit cover: ' + (b.category === 'nbfc' ? 'Not DICGC insured' : 'DICGC up to Rs 5 lakh'), 40, 104);
      var rows = [
        ['Headquarters', b.hq ? b.hq + ', ' + b.state : (b.state || '-')],
        ['Founded', b.founded || '-'],
        ['Sponsor bank', b.sponsor || '-'],
        ['IFSC prefix', b.ifsc_prefix || '-'],
        ['Customer care', b.helpline || '-'],
        ['Website', b.domain || '-'],
        ['Indicative home loan', 'from ' + C.pct(M.loanRate(b, 'home'), 2) + ' p.a. (model rate)'],
        ['Indicative FD (3Y / special)', C.pct(M.fdRates(b, 'general').y3, 2) + ' / ' + C.pct(M.fdRates(b, 'general').special, 2) + ' (model rates)']
      ];
      var y = 128; doc.setFontSize(9);
      rows.forEach(function (r) {
        if (y > 780) { doc.addPage(); y = 60; }
        doc.text(String(r[0]), 40, y); doc.text(String(r[1] == null ? '-' : r[1]).slice(0, 80), 200, y); y += 16;
      });
      y += 10; doc.setFontSize(8);
      doc.text('Facts compiled from public banking sources (December 2026); rates are indicative category models, not quotes.', 40, y);
      y += 12; doc.text('Verify with the institution. IFSC lookup data: ifsc.razorpay.com. Source: saralhelp.com/finance', 40, y);
      doc.save((b.id || 'bank') + '-dossier.pdf');
      C.toast('PDF downloaded');
    }

    // wiring
    $('#ifscForm').addEventListener('submit', function (e) { e.preventDefault(); ifscLookup($('#ifscInput').value); });
    $('#ifscInput').addEventListener('input', function (e) { $('#ifscBeam').classList.toggle('has-text', !!e.target.value); });
    $('#ifscClear').addEventListener('click', function () { setIfscValue(''); $('#ifscInput').focus(); });
    el.addEventListener('click', function (e) {
      var bcard = e.target.closest && e.target.closest('.bcard');
      if (bcard && !bcard.classList.contains('center')) { carIdx = +bcard.getAttribute('data-bci'); carPos(); return; }
      var carNext = e.target.closest && e.target.closest('[data-carnext]'); if (carNext) { carIdx += 1; carPos(); return; }
      var carPrev = e.target.closest && e.target.closest('[data-carprev]'); if (carPrev) { carIdx -= 1; carPos(); return; }
      var copy = e.target.closest && e.target.closest('[data-copy]'); if (copy) { C.copyText(copy.getAttribute('data-copy')); return; }
      var pillar = e.target.closest && e.target.closest('[data-pillar]'); if (pillar) { st.cat = pillar.getAttribute('data-pillar'); st.page = 1; renderPillars(); renderPills(); renderShow(); renderGrid(); var exp = $('#dirShowSec'); if (exp) window.scrollTo({ top: exp.getBoundingClientRect().top + window.pageYOffset - 110, behavior: C.reduce.matches ? 'auto' : 'smooth' }); return; }
      var cat = e.target.closest && e.target.closest('[data-dircat]'); if (cat) { st.cat = cat.getAttribute('data-dircat'); st.page = 1; renderPillars(); renderPills(); renderShow(); renderGrid(); return; }
      var bank = e.target.closest && e.target.closest('[data-bank]'); if (bank) { openBank(bank.getAttribute('data-bank')); return; }
      var pdf = e.target.closest && e.target.closest('[data-dossier-pdf]'); if (pdf) { var pb = banks.filter(function (x) { return x.id === pdf.getAttribute('data-dossier-pdf'); })[0]; if (pb) exportDossierPdf(pb); return; }
      var prefix = e.target.closest && e.target.closest('[data-ifsc-prefix]'); if (prefix) {
        setIfscValue(prefix.getAttribute('data-ifsc-prefix'));
        C.closeOverlay();
        var card = $('#ifscCard') || el.querySelector('.ab-ifsc-card');
        window.scrollTo({ top: card.getBoundingClientRect().top + window.pageYOffset - 140, behavior: C.reduce.matches ? 'auto' : 'smooth' });
        $('#ifscInput').focus(); return;
      }
      if (e.target.closest && e.target.closest('[data-close-on-nav]')) { C.closeOverlay(); return; }
      if (e.target.closest && e.target.closest('[data-ab-close]')) { C.closeOverlay(); return; }
    });
    el.addEventListener('input', function (e) { if (e.target.id === 'dirSearch') { st.q = e.target.value; st.page = 1; renderShow(); renderGrid(); } });
    el.addEventListener('change', function (e) { if (e.target.id === 'dirStateSel') { st.state = e.target.value; st.page = 1; renderShow(); renderGrid(); } });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        var s = $('#dirSearch'); var r = el.getBoundingClientRect();
        if (s && r.bottom > 0 && r.top < window.innerHeight && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); s.focus(); s.select(); }
      }
    });

    // Showcase carousel: keyboard (when focus is inside), vertical swipe, and MOUSE DRAG:
    // drag the card stack up/left for next, down/right for previous — every 70px of travel steps a card.
    (function () {
      var box = $('#dirShowCar'); if (!box) return;
      box.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { carIdx += 1; carPos(); e.preventDefault(); }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { carIdx -= 1; carPos(); e.preventDefault(); }
      });
      var tY = 0;
      box.addEventListener('touchstart', function (e) { tY = e.changedTouches[0].screenY; }, { passive: true });
      box.addEventListener('touchend', function (e) {
        var dy = tY - e.changedTouches[0].screenY;
        if (Math.abs(dy) > 40) { carIdx += dy > 0 ? 1 : -1; carPos(); }
      }, { passive: true });
      // mouse drag scroll
      var drag = null, suppressClick = false, resetTimer = 0;
      box.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        // Never capture the pointer over the nav buttons: capture retargets the click to the
        // carousel box, which killed real clicks on the prev/next arrows (v30 fix).
        if (e.target.closest && e.target.closest('.bcar-nav')) return;
        drag = { x: e.clientX, y: e.clientY, acc: 0, moved: false, id: e.pointerId };
        try { box.setPointerCapture(e.pointerId); } catch (err) {}
      });
      box.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && (Math.abs(dx) + Math.abs(dy)) < 8) return;
        drag.moved = true;
        box.classList.add('is-dragging');
        var total = Math.abs(dx) > Math.abs(dy) ? -dx : -dy; // drag up / left => next
        var steps = Math.trunc((total - drag.acc) / 70);
        if (steps) { drag.acc += steps * 70; carIdx += steps; carPos(); }
      });
      function endDrag(e) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        suppressClick = drag.moved;
        drag = null;
        box.classList.remove('is-dragging');
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () { suppressClick = false; }, 60);
      }
      box.addEventListener('pointerup', endDrag);
      box.addEventListener('pointercancel', endDrag);
      box.addEventListener('click', function (e) {
        if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
      }, true);
      box.addEventListener('dragstart', function (e) { e.preventDefault(); });
    })();

    // worldvectorlogo logo fallback: any failed wvlogo img swaps to the BankLogo chain
    el.addEventListener('error', function (e) {
      var img = e.target;
      if (!img || !img.classList || !img.classList.contains('wvlogo') || !B) return;
      var b = banks.filter(function (x) { return x.id === img.getAttribute('data-wv'); })[0]; if (!b) return;
      var size = +(img.getAttribute('data-size') || 80);
      var span = document.createElement('span');
      span.innerHTML = B.html({ domain: b.logo_domain || b.domain, name: b.short_name || b.name, color: b.brand_color, size: size });
      if (img.parentNode) img.parentNode.replaceChild(span.firstChild, img);
      B.hydrate(img.parentNode || el);
    }, true);

    C.initCarousels(el); renderPillars(); renderPills(); renderShow(); renderGrid(); renderFaq(); injectFaqCss(); injectSchema();
  }

  root.SHDashboards.directory = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
