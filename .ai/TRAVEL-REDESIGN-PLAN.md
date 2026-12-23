# Travel redesign — remaining work (written 2026-12-22, after masthead v4 + desk shell v3 shipped)

Owner verdict that started this: the masthead was rejected as "not premium". The scope is the whole
of `/travel/`, including every tool and every output state.

## Shipped

| Lane | Live asset | Page-20 ref | What changed |
|---|---|---|---|
| Masthead | `media/site/travel-masthead-hero.v4.css` | after `travel-hero.v11.css` | Split "first light": ink panel + real photograph (Schwiki, Wikimedia Commons, CC BY-SA 4.0) dissolving off the right edge; rail overlaps the photo; quiet helpline numbers; phones run on ink. |
| Desk shell | `media/site/travel-desk-premium.v3.css` | last, after `find-routes.vN.css` | One paper desk for `#train`, `#rail-tools`, `#flight`, `#bus`, `#find-routes`; underline tabs; aurora ring killed; refinement rows; departures board as a printed timetable; live-status pills as hairline chips. |

Both verified on the live page at 1440 and 375 with 0 horizontal overflow, light theme.
Not yet verified live: tablet 768, dark theme, 320.

## Still to redesign, in priority order

0. **Shipped after this plan was written (lane v7):** coach visualiser de-toyed — illustrated scenery
   (sky, wires, headlight beam, sleepers, platform, tactile strip, yellow "drag or scroll" ribbon)
   is hidden, the coach drawings sit on a paper field, the black trapezoid labels became paper
   plates, the selected-coach neon ring/pulse is gone, the progress marker is a dot, the desk icon
   and arrows are hairline. The drawings themselves are unchanged.
   Small leftover: the "Select a coach on the track" sub-line is still theme blue (not the accent).
   Bus `#bus .shb-rows` styling is written (paper rows, tabular price) but was **not** seen with live
   results — the bus API returned nothing during verification, so it is unverified.

1. **Live-status route schedule** (highest visual damage). The station rows still carry
   `.trvg-tl-node` pulses (large red dots), a stacked "36m late" chip that wraps to two lines,
   and a filled "IN TRANSIT" / "NEXT STOP" pill. The column heads "TRACK" and "DEPARTURE"
   wrap mid-word ("TRAC K", "DEPARTU RE") because my `nowrap` rules missed the real cells —
   find the header cell classes in `wp/travel-rail.js` and set one `white-space: nowrap` rule.
   Target: a printed timetable — time column, station name, small hairline status, platform,
   departure; the current-position row marked by a single accent rule, not a pulsing dot.

2. **Coach visualisation** (`wp/travel-coachviz.css`, `travel-coachviz.js`). It is an illustrated
   scene: light-blue sky, cartoon coaches, black trapezoid coach labels, a yellow "drag or scroll"
   banner, chevron arrows, a dark rounded-square placeholder and a blue link. This is the least
   premium surface left on the page. Needs an art-direction decision, not a recolour: either a
   clean schematic carriage strip (hairline boxes, ink labels, one accent for the selected coach)
   or a photographic side-profile. Do not render fake coach interiors.

3. **PNR panel** (`trvg-pnr-*`). Panel is untouched; only row/typography tokens were set.
   Needs the journey card (train, date, from → to, chart status) and the passenger table as a
   proper table with tabular numerals and per-passenger status colour.

4. **Flight and bus results**. The empty state and results ledger still use their own epoch.
   Same treatment as the departures board: paper rows, hairline, tabular times, no filled pills.

5. **Quick select row** in the live desk (the chips under the train form) — cramped and overlapped
   by the floating chip dock on smaller screens.

6. **The floating chip dock** (`Train · Flight · Bus · Find Routes`) is `wp/travel-desk-row.v1.css`
   (live v5) — **contended, do not edit without claiming it**. It overlaps content while scrolling
   and reads as a dark pill; it should become a quiet sticky bar or move into the page flow.

7. **Find Routes result internals** — the desk card matches now, but its result rows/plan still
   have last session's styling. It was rebuilt most recently, so check it against the new paper
   desk before changing anything.

## Rules that matter for the next pass

- Never overwrite a published R2 URL: bump `travel-desk-premium.vN.css` and bump the page-20 link.
- The lane must load last (after `find-routes.vN.css`); `travel-hero.v11.css` is linked inside the
  page-20 body block, so head-inlined CSS loses every specificity tie.
- `--ui` / `--serif` are only defined on `.sh-lg`; the lanes now declare their own
  `--td-ui` / `--td-serif` stacks ("Segoe UI", system-ui… / "Source Serif 4", Georgia, serif).
- Never use the `background` shorthand on a `<select>` — it wipes the native caret image.
- Verify live with Playwright at 1440 / 768 / 375 / 320, light and dark, and check that each desk
  stays reachable only through its own chip.
