# Rail Tools console Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 7 zero-API rail tools + official services dock live on `/travel/` inside the glass console.

**Architecture:** New vanilla JS module `wp/travel-tools.js` (page-level, like travel-rail.js) mounting into a `#rail-tools` section added to page 20 content; styles appended to `wp/travel-masthead.css` (next-free version, `trvt-` prefixed classes). R2 upload + page REST update + purge per DEPLOY-PROTOCOL.

**Tech Stack:** Vanilla ES5-style JS (site convention), CSS custom properties from the site tokens, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-21-rail-tools-design.md` (all rule values live there — this plan does not repeat them).

## Global Constraints

- DEPLOY-PROTOCOL binding: claim in `.ai/COORDINATION.md` before edits; next-free version numbers only; R2 upload → snippet/page bump → LiteSpeed + CF purge → verify → commit.
- No snippet #29 edit; no mu-plugin; no new dependencies; all rule text from the spec verbatim; every tool shows "Rules checked 21 Dec 2026 — verify with IRCTC".
- A11y: tool picker = APG tabs (roving tabindex, arrows, `aria-selected`), labels on every input, results `role="status"`, focus visible, reduced-motion safe, light+dark from site tokens.
- No overflow 320–1440; `node --check` on JS before upload.

## Review Focus

- Fare edge cases: fare smaller than the flat minimum → deduction = flat, net ≥ 0; fare 0/negative/non-numeric → honest error, never a negative refund. Test: `refund('3A','Confirmed', 100, 60)`.
- Berth boundaries: seat 8 (SL→SU), 72/73/80 in SL (72 ICF vs 80 LHB — accept ≤80), 2A 54/55. Out-of-range → error naming the coach sizes. Test: `berth(80,'SL')`, `berth(55,'2A')`.
- Chart band edges: 05:00 vs 05:01 vs 14:00 vs 14:01 departures change the branch; midnight wrap for "10 hours before" (01:00 departure → 15:00 previous day). Test: `chart('05:01')`, `chart('01:00')`.
- Booking-date wrap: journey 1 Jan → ARP date in November (previous year); Tatkal date = journey −1 day. Test: `booking('2027-01-01')`.
- SMS/ics encodings: PNR digits only; `.ics` DTSTART local `TZID=Asia/Kolkata` or floating time, correct UID/DTSTAMP.

---

### Task 1: Claim + markup + styles

**Files:** Modify `.ai/COORDINATION.md` (claim), `wp/travel-masthead.css` (append `.trvt-` block), `wp/saralhelp-travel-masthead.html` (add `#rail-tools` section markup + `travel-tools` script link), Create `wp/travel-tools.js`.

**Interfaces:**
- Consumes: site tokens (`--sh-*`, glass surfaces) already on the page; existing `.trvg-*` patterns for reference.
- Produces: markup contract — `<section id="rail-tools">` containing the tool-picker `<div class="trvt-tabs" role="tablist">` (7 buttons, ids `trvtTab{Refund,Dates,Berth,Chart,Sms,Wl,Tdr}`) and panels `trvtPan*`; forms/inputs ids `trvtRefundClass/trvtRefundStatus/trvtRefundFare/trvtRefundHrs`, `trvtJourneyDate`, `trvtBerthNo/trvtBerthClass`, `trvtDepTime`, `trvtSmsMode/trvtSmsNo`, TDR chips `trvtTdrReason/trvtTdrTravelled`; result nodes `trvt*Result`. JS in Task 2 fills results; keep ids exact.

- [ ] Step 1: Claim in COORDINATION.md (`claiming wp/travel-masthead.css v24 + wp/travel-tools.js v1 + page 20 for rail tools console`).
- [ ] Step 2: Read the live page-20 markup (`wp/saralhelp-travel-masthead.html`) to find the end of the train dashboard section; append `#rail-tools` after it with the 8 blocks above (7 tool panels + services dock pill row) using existing glass card classes + new `trvt-` hooks.
- [ ] Step 3: Append the `trvt-` CSS block (picker tiles, shared panel, bay-layout drawing grid, dock pills, dark-theme + ≤768px rules) to `wp/travel-masthead.css`; do not touch existing rules.
- [ ] Step 4: Write `wp/travel-tools.js` skeleton: tabs wiring (roving tabindex, copy pattern from travel-rail.js lines 25–80), no-op tool stubs returning empty results.
- [ ] Step 5: `node --check wp/travel-tools.js`; grep page markup for all ids JS will query — every id present exactly once.
- [ ] Step 6: Local preview — open page file in browser (or `%TEMP%` static copy), screenshot 1440/375 light+dark, fix layout, commit.

### Task 2: Tool logic (pure functions + wiring)

**Files:** Modify `wp/travel-tools.js`. Test: `%TEMP%\opencode\test-travel-tools.mjs` (node assert, imports the module's exported pure functions).

**Interfaces:**
- Consumes: markup ids from Task 1.
- Produces: exported pure functions — `refund(cls, status, fare, hoursLeft) -> {deduction, net, ruleLine}`; `booking(journeyDateISO) -> {general, tatkalAC, tatkalNonAC}` (Date objects at 08:00/10:00/11:00); `berth(no, cls) -> {type, bay, inBay, error?}`; `chart(depHHMM) -> {first, firstLabel, second}`; `tdr(reason, travelled) -> {verdict, deadline, note}`; plus `ics(...)` building the calendar blob. Wire each to its inputs on `input`/`click`, render into the result node with the source line + checked date.

- [ ] Step 1: Write failing tests from the Review Focus cases (flat-minimum, RAC/WL clerkage, Tatkal zero, berth 8/72/80/54, chart 05:00/05:01/14:00/14:01/01:00 midnight wrap, booking year wrap) in `%TEMP%\opencode\test-travel-tools.mjs`.
- [ ] Step 2: Run it — expected FAIL (module exports absent).
- [ ] Step 3: Implement the six pure functions + ics builder per the spec values (Slabs/berths/chart bands/ARP+Tatkal/TDR table).
- [ ] Step 4: Run tests — PASS (all Review Focus cases + basic happy paths).
- [ ] Step 5: Wire functions to the DOM (validate inputs at the boundary: numeric PNR, fare range, date within 0–60+ days, honest error states rendered into result nodes — never a negative refund).
- [ ] Step 6: `node --check` + rerun tests; commit.

### Task 3: Local rendered QA (frontend-quality-gate)

**Files:** none changed — verification only; fixes go back into Task 1/2 files.

- [ ] Step 1: Serve a standalone preview of the travel page with the new section; Playwright at 1440/768/375/320, light+dark: 0 console errors, 0 horizontal overflow, tool picker keyboard-operable (arrows/Escape/focus), results announce via role=status.
- [ ] Step 2: axe-core injection → 0 violations; reduced-motion pass; contrast spot-check of result figures (AA both themes).
- [ ] Step 3: Exercise every tool end-to-end with real inputs (e.g. 3A ₹1800 30h → 25% rule; berth 47 → side lower; 21:30 departure → 11:30 first chart + 21:00 final).
- [ ] Step 4: Fix findings, re-inspect; commit.

### Task 4: Deploy live (DEPLOY-PROTOCOL, all steps in order)

**Files:** R2 `media/site/travel-tools.v1.js`, `media/site/travel-masthead.v24.css`; page 20 content; `.ai/DECISIONS.md` (D-entry), `.ai/PROJECT_STATE.md`, `.ai/COORDINATION.md` (done entry).

- [ ] Step 1: `node --check travel-tools.js` again; upload R2 (`put_js` / `put_css`, correct content types).
- [ ] Step 2: Update page 20 via WP REST (editor app password): markup + asset links (css v24, js travel-tools.v1).
- [ ] Step 3: LiteSpeed purge + Cloudflare `/travel/` purge.
- [ ] Step 4: Verify live: served HTML references v24/v1; cache-busted fresh tab at 1440/768/375/320 light+dark — tools render and compute, 0 console errors, 0 overflow; screenshots saved.
- [ ] Step 5: Commit (working files + .ai docs) and record in COORDINATION.md with the commit hash.
