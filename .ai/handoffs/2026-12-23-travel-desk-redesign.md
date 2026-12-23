# Handoff: travel masthead + shared desk lane shipped, remaining surfaces listed

- **Date/time:** 2026-12-23 (Asia/Kolkata)
- **Session ID:** current session (travel redesign, second pass)
- **Context used:** unavailable (no real stats retrieved)

## 1. Original objective
The owner rejected the `/travel/` masthead as "PATHETIC, NOT PREMIUM. ENTIRE SECTION IS PATHETIC".
Scope became the whole of `/travel/`: masthead first, then every tool and every output state
(Between Stations, PNR, Live Status, Flight, Bus, Find Routes), to the standard of the best
design at Apple / Google / Zomato / Airbnb. Constraints: no AI slop, no glass, no purple gradients,
no emoji icons, no invented fares/facts/geometry, one chip = one desk, never overwrite a published
R2 URL, never `git add -A`, do not edit the contended `wp/travel-masthead.css` (v42) or
`wp/travel-desk-row.v1.css` (v5).

## 2. Work completed
- **Masthead "first light"** is live: split composition, a real CC BY-SA 4.0 photograph
  (Boats at sunrise, Ganges, Varanasi — Schwiki, Wikimedia Commons) dissolving into an ink panel,
  helpline rail overlapping the band's lower edge, foot strip with the source note, topics and the
  photo credit. Live lane `media/site/travel-masthead-hero.v5.css`, page-20 block replaced with
  `wp/travel-masthead.hero.html` (all original hooks preserved).
- **One paper desk** for `#train`, `#rail-tools`, `#flight`, `#bus`, `#find-routes`:
  live lane `media/site/travel-desk-premium.v5.css`, loaded last on page 20.
- **Departures board** is now a printed timetable (paper, hairline rows, tabular ink times,
  hairline train-number and seat chips, quiet Track Live).
- **Live-status schedule**: column heads no longer break mid-word, station markers are 11 px
  accent dots, IN TRANSIT / NEXT STOP / Locate train are hairline chips.
- **Font-token bug fixed** (root cause of the 18 px tool labels): `--ui` / `--serif` exist only on
  `.sh-lg`, so lane shorthands outside it were invalid. Both lanes now declare `--td-ui` /
  `--td-serif` (masthead lane declares `--ui` / `--serif` on the band).
- Commits: `798ecff`, `f8d3555`, `c52e9ef`, `e2068c7`.

## 3. Files changed

| Path | Change | Notes |
|---|---|---|
| `wp/travel-masthead-hero.css` | modified | lane source of `travel-masthead-hero.v5.css` |
| `wp/travel-masthead.hero.html` | modified | page-20 masthead markup (live) |
| `wp/travel-desk-premium.css` | created | lane source of `travel-desk-premium.v5.css` |
| `.ai/TRAVEL-REDESIGN-PLAN.md` | created | prioritised list of what is left |
| `.ai/COORDINATION.md` | modified | claim + result lines for both lanes |
| `.ai/PROJECT_STATE.md` | modified | travel section appended (ASCII, UTF-8 no BOM) |
| `.ai/qa/live-*.png` | created | live evidence: masthead 1440/768, board, live status, flight 375 |

## 4. Technical decisions
- **Lane loads last in the page-20 body block, not the head** — `travel-hero.v11.css` is linked
  inside the body block, so head-inlined CSS loses every specificity tie.
- **Desk lane uses `:is(#train, #rail-tools, #flight, #bus, #find-routes) .trvg-form …` (1 id +
  2 class) weight** — the old `#bus .trvg-form .trvg-input-wrap` aurora ring out-weighed the
  obvious selector; a generic `.trvg-input-wrap` reset did not win.
- **Never `background:` shorthand on a `<select>`** — it wipes the caret the theme draws with
  `background-image`. Use `background-color`.
- **The departures board went paper, not dark flip-board** — the amber-on-navy board read as neon,
  which the owner bans; the timetable idiom survives in tabular numerals and hairlines.
- **Version bumps, never overwrite**: every R2 change is a new `vN` plus a page-20 ref bump and
  both purges (LiteSpeed + Cloudflare).

## 5. Research findings
- Page 20 stylesheet order ends: `…travel-helpline.v2.css`, `travel-hero.v11.css`,
  `travel-masthead-hero.vN.css`, `find-routes.vN.css`, `travel-desk-premium.vN.css`.
- Train tool hooks are generated in `wp/travel-rail.js`: board `.trvg-board*`, timeline `.trvg-tl-*`
  (heads are `.trvg-tl-grid .trvg-micro`), markers `.trvg-tl-node`, status stickers
  `.trvg-beacon-tag` and `.trvg-tl-nextbadge`, locate button `.trvg-locate` / `.trvg-locate-lb`,
  PNR `.trvg-pnr-*`.
- Flight hooks: `#flight .sfl-console/.sfl-tabs/.sfl-tab/.sfl-pan/.sfl-refine/.sfl-fld` (selects are
  `appearance:none` with a two-gradient caret at `calc(100% - 15px) 14px`).
- Bus hooks: `.shb-console/.shb-tabs/.shb-tab/.shb-pill/.shb-pan/.shb-refine`.
- `inbox/` is gitignored — the source photographs are not in the repo; the graded assets live in R2.

## 6. Errors and unresolved issues
- **R2 uploads intermittently fail** with `TypeError: terminated … HTTP/2: connection unresponsive`.
  Retry the same `put_any.mjs` command; it succeeded on the second attempt. When it fails,
  `td-link.mjs` then receives an HTML error page and throws a JSON parse error — check the asset
  exists (`GET https://saralhelp.com/media/site/<key>`) before bumping the page ref.
- **PNR state was never exercised** — no real PNR available and none may be invented.
  Unverified: dark theme, 320 px, flight/bus result ledgers.
- **Coach visualisation remains an illustrated cartoon scene** (sky, black trapezoid coach labels,
  yellow drag ribbon, dark placeholder square). This is the largest remaining gap and needs an
  art-direction decision, not a recolour.

## 7. Tests performed
- Live Playwright runs at 1440 / 768 / 375: masthead height 921 / 962 / 1627 px, overflow 0.
- Live NDLS→AGC search: departures board renders 42 trains with the new timetable styling;
  Track Live opened the live-status view and the schedule restyle was confirmed by screenshot.
- Both purges after every page-20 change; each verified by reading the live link back.

### Progress after the handoff was written (lane v6 → v7, live)
- Coach visualiser de-toyed: illustrated scenery, wires, headlight beam, sleepers, platform,
  tactile strip and the yellow ribbon are hidden; the coach drawings sit on a paper field; the
  black trapezoid labels are paper plates; the neon selected ring/pulse is off; the in-rail
  progress marker is a dot; the desk icon and scroll arrows are hairline.
- Bus result rows and the flight ledger got paper styling but **could not be seen with live
  results** (the bus API returned nothing during verification) — treat as unverified.
- One leftover: the "Select a coach on the track" sub-line is still theme blue.
- Still untouched: the PNR panel, the quick-select row, and the floating chip dock
  (`wp/travel-desk-row.v1.css`, contended — claim before editing).

## 8. Exact next actions1. Read `.ai/TRAVEL-REDESIGN-PLAN.md`; claim `wp/travel-desk-premium.css` in `.ai/COORDINATION.md`
   and take the next free version (v6) before editing.
2. **Coach visualisation** — decide between a hairline schematic carriage strip (ink labels, one
   accent for the selected coach) and a photographic side profile; do not render fake interiors.
   Files: `wp/travel-coachviz.css`, `wp/travel-coachviz.js`.
3. PNR panel, then flight/bus result ledgers, then the quick-select row.
4. The floating chip dock is `wp/travel-desk-row.v1.css` (live v5, contended) — claim it first.
5. Verify 768 / 320 / dark theme at the end; run the full `frontend-quality-gate`.
