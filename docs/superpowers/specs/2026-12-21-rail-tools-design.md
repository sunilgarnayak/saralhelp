# Rail Tools console on /travel/ — short design (approved 2026-12-21)

**Intent.** SaralHelp travellers (Indian rail passengers) get 7 zero-API, instant, browser-only rail tools plus an official-services dock, on the live `/travel/` page, inside the existing glass design system. Owner approved: all tools live in one deploy.

**Goals.** Instant answers for the most-Googled rail questions (refund, Tatkal dates, berth type, chart time, SMS to 139, waitlist codes, TDR eligibility); all data verified against official IRCTC/Railway Board sources with a "checked" date; keyboard/screen-reader correct; light+dark; no backend, no API, no keys.

**Non-goals.** No standalone tool URLs (owner chose one section); no live PNR/availability in these tools; no analytics; no fabricated data — every rule carries its source + checked date, and an "indicative — verify with IRCTC" line.

## Tools and verified data (checked 2026-12-21)

1. **Refund calculator** — inputs: class (1A/2A/3A/3E/SL), status (Confirmed/RAC/WL/Tatkal), fare ₹, hours before departure. Rules in force (MoR parliament answer AU750, 24-07-2026; IRCTC eticketCancel.html):
   - Confirmed >48h: flat/passenger 1A/Exec ₹240, 2A/FC ₹200, 3A/CC/3E ₹180 (all +GST), SL ₹120, 2S ₹60.
   - Confirmed 48–12h: 25% of fare, min flat. 12–4h: 50%, min flat. <4h: no refund.
   - RAC/WL ≤30 min before: ₹60 clerkage/passenger (+GST on AC); after: no refund.
   - Tatkal confirmed: no refund. Tatkal WL/RAC: clerkage rule. Footnote: 72/24/8h revision announced 24-03-2026, no start date published; VB Sleeper/Amrit Bharat II have special slabs.
2. **Booking & Tatkal calculator** — journey date → general booking opens 60 days before at 08:00; Tatkal 1 day before: AC 10:00, non-AC 11:00. "Add to Calendar" downloads one `.ics` with all three reminders (client-side, no service).
3. **Berth finder** — seat no. + class (SL/3A/3E/2A). SL & 3A: remainder mod 8 → 1/4 LB, 2/5 MB, 3/6 UB, 7 SL, 0 SU (bay = floor((n−1)/8)+1); SL coach 1–80 (72 ICF), 3A 1–72. 2A: mod 6 → 1/3 LB, 2/4 UB, 5 SL, 0 SU, 1–54. 3E layouts vary by coach → shown as indicative with a verify note. Rendered bay layout with the berth highlighted.
4. **Chart time estimator** — departure time → per Railway Board circular (16-12-2025, in force): departure 05:01–14:00 → first chart by 20:00 previous day; 14:01–23:59 & 00:00–05:00 → 10 hours before; second chart 30 min before. "Preferably" caveat printed. (The old "4 hours" rule is retired — owner's brief was outdated; calculator uses the current rule.)
5. **139 SMS builder** — PNR → `sms:139?body=PNR <n>`; train no. → `SPOT <n>`; copy fallback (iOS may ignore prefilled body).
6. **WL/quota decoder** — GNWL, RLWL, PQWL, TQWL, RAC, NOSB + suffix format, plain-English meaning + confirmation priority order.
7. **TDR eligibility checker** — what-happened chips (late >3h / AC failed / diverted / short-terminated / lower class given) + "did you travel" → eligibility + exact deadline (late: TDR before actual departure, full refund; AC: 20h after arrival + TTE certificate; diverted/short-terminated: 72h; lower class: 2 days from certificate).
8. **Services dock** — verified official links, new tabs: Counter Ticket Cancellation/Boarding Point Change `operations.irctc.co.in/syscan`, RailMadad `railmadad.indianrailways.gov.in`, IRCTC eCatering `ecatering.irctc.co.in`, Retiring Room `rr.irctc.co.in`.

**Approach chosen.** Extend the existing `/travel/` glass console (trvg- system): one new `wp/travel-tools.js` (vanilla, matches travel-rail.js conventions) → R2 `travel-tools.v1.js`; styles appended to `wp/travel-masthead.css` → next-free version; markup in page 20 content as `#rail-tools` section below the train dashboard; tool picker tiles + shared panel (APG tabs, roving tabindex like the existing `.trv-tab`).

**Constraints.** DEPLOY-PROTOCOL (claim files in COORDINATION.md, next-free versions, rebuild path, purge, verify, commit). Site tokens, no new dependencies, no snippet #29 edit. Page-20-scoped CSS classes (`trvt-`).
