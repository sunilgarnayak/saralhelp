# Handoff — Rail Tools console LIVE on /travel/ (D-098)

**Date:** 2026-12-22 · **Status:** DONE · **Owner session:** rail-tools (glm-5.3-flash takeover of the approved plan)

## What shipped (live, verified)

`https://saralhelp.com/travel/` now has a **#rail-tools** glass console below the train dashboard: 7 zero-API tools (Refund & cancellation calculator · Booking & Tatkal dates with .ics download · Berth finder with bay drawing · Chart time estimator · 139 SMS builder · WL/quota decoder · TDR eligibility checker) + an official services dock (counter-ticket cancellation/boarding-point portal, RailMadad, IRCTC eCatering, Retiring Room). All rule values source-verified 2026-12-21 against IRCTC/Railway Board (spec: `docs/superpowers/specs/2026-12-21-rail-tools-design.md`); every result carries "Rules checked 21 Dec 2026 — verify with IRCTC".

Key data corrections vs the owner's original brief (recorded in D-098, DECISIONS.md): chart rule is **20:00 previous day / 10 hours before** (Railway Board circular 16-12-2025 — the old "4 hours" rule is retired); refund slabs in force are **48/12/4h** (the announced 72/24/8h revision has no start date).

## Files / versions

- `wp/travel-tools.js` → R2 **travel-tools.v2.js** (v2 = TDR not-eligible fix, 3470ad4; v1 key still on R2, unreferenced, do not delete without coordination)
- `wp/travel-masthead.css` → R2 **travel-masthead.v25.css** (v25 = live v24 seat-chips bytes + our trvt block + QA contrast fix, continuity-verified; v26/v27 belong to the travel-hero lane)
- Page 20 content: #rail-tools section + `travel-tools.v2.js` ref (server-side bump, see Residue)
- Commits: c03196b (markup/styles/skeleton) · e3f105d + d74da75 (logic + clerkage boundary fix) · 772b463 (QA dark-contrast fix) · 076dbde (deploy record) · 88f593e (docs) · 3470ad4 (TDR fix, pushed). All on main, pushed.

## QA evidence

- 38/38 node tests (`%TEMP%\opencode\test-travel-tools.mjs`): refund slabs/edges incl. exactly-30-min clerkage, berth mod-8/mod-6 incl. ranges, chart band edges + midnight wrap, booking year wrap, TDR deadlines, ICS structure.
- Rendered QA (task-3): 1440/768/375/320 light+dark — 0 console errors, 0 overflow, axe 0 in all panel states, APG keyboard, reduced motion, every tool exercised vs spec values; screenshots `shots/railtools-qa/`.
- Live verification (task-4 review): cache-busted loads 1440+375 light+dark (+320 spot) — tools compute, 0 errors, 0 overflow, dashboard regression clean; `shots/railtools-live-review/`.

## Residue for the next committer (recorded in COORDINATION.md)

1. **Repo↔live ref reconciliation on `wp/saralhelp-travel-masthead.html`** — BLOCKED mid-deploy by the travel-hero session's active css bumps (v26→v27 while we watched). Live serves travel-tools.**v2**.js; repo file still links tools **v1**.js + css v23. One commit reconciling all ref lines (tools v2, css to live's final, rail v20) once travel-hero lands FINAL.
2. Stale version-header comments (trvt block says v24; travel-tools.js header says v2.js) — fix at next version bump so repo bytes keep matching R2.
3. Optional cleanup: dead `if (!rule)` duplicate (travel-tools.js ~154), dead `margin-top: 2px` on `.trvt-note--rules`, `.ics` SUMMARY comma escape (`\,`), berth test asserts for 54/73, "general booking already open" note for journeys <60 days.

## Rollback

Page 20: REST-revert content to the pre-patch snapshot (saved in the task-4 report at `.superpowers/sdd/2026-12-21-rail-tools/task-4-report.md` — rebase on current live raw first, travel-hero edits landed on top). Assets: remove the travel-tools ref from page 20 (v1/v2 bytes stay on R2) and/or point the css link back to `travel-masthead.v24.css` (v24 bytes intact on R2). Then LiteSpeed purge (`wp eval-file` with `\LiteSpeed\Purge::purge_all_lscache()`) + Cloudflare purge.
