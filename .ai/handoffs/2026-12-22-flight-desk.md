# Handoff — flight desk on /travel/ (session closed 2026-12-22)

## Objective (done)
Owner: build a Flight section on `/travel/` mirroring the train dashboard, "decide the tools first, see what top sites offer, include all those, invent new ones", built "beautifully, well organised".

## State: COMPLETE and live
- `#flight` on page 20, directly after `#rail-tools`, in the same `div.sh-page-container > div.sh-page-shell` wrapper as the other desks.
- Live R2 keys: `travel-flights.v1.css` (15,260 B), `travel-flights.v1.js`, `airports-in.v1.json` (9,194 B), `airports-world.v1.json` (516,533 B), `airlines.v1.json` (3,305 B) — all byte-parity verified.
- Page 20 now references **`travel-flights.v2.js`** — someone's re-upload with CRLF only (0 added/removed lines vs my v1). **Next upload must take v3.**
- Flight chip: `#train` → `#flight` (section-nav v23 in snippet #29; menu session has since carried it to v27 with Bus `#bus` / Find Routes `#find-routes`). `travel-tabs.v5.js` live.

## Commits
- `d620aa1` — section + data + `section-nav.js` v23
- `58fcb1c` — COORD: live refs + constraints
- `32af218` — COORD/DECISION: one-chip-one-desk verified

## Verified (evidence)
- Server: page-20 raw re-read immediately before POST, refs + section present after; all five assets 200 with matching sha256.
- Live 1440: default Train desk shows train + rail-tools and NO flight; Flight chip shows `#flight` only (train/rail `display:none`), 9 tabs, section top 132, 0 horizontal overflow, chip jump heading clearance 47 px (1440) / 63 px (375).
- Live 375 + 1440 dark: 0 overflow, 0 console errors, status decode and boarding-pass card render, links point at the carrier's own pages.
- `?fltTest=1` self-check 13/13 on the local preview build. axe wcag2a/aa/21aa/best-practice: 0 violations in every panel state including an open combobox.

## Not verified
- Live 320/768 screenshots after the desk-tab change (overflow was 0 at those widths on the preview build; `travel-tabs` only sets `display`).
- IndiGo / Air India status pages cannot be checked from this network → home domain linked only, stated on the card.

## Constraints for the next session
- A travel section must be a top-level `<section id="…">` whose id matches a chip hash, and its chip must point at its own id (owner rule, 2026-12-22). A section with no chip is not shown.
- Do not add deep status/check-in links for carriers whose page was not manually verified; IndiGo and Air India link their home domain on purpose.
- Nothing here is live status/fare data — add no structured data claiming any.
- Owner of `travel-tools.*`, `travel-masthead.*`, `travel-rail.*`: rail session. Owner of `travel-tabs.js`: menu session.
- Deploy helpers: `%TEMP%\opencode\{put_css,put_js,deploy_flights,get_page20_raw}.mjs`, `bump-sectionnav28.php` (snippet #29 pattern), `purge_flights.mjs`. Local QA harness: `%TEMP%\opencode\preview_flights.mjs` (port 4319).

## Rollback
Delete the two page-20 refs (`travel-flights.vN.css`, `.js`) and the `<section id="flight">` block; the R2 assets become unused. Snippet #29 back to `section-nav.v22.js`.
