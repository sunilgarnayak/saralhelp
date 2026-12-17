# Handoff — Image catalogue batches 004–006 (244 records, 55/117 subjects ≥4)

- **Written:** 2026-12-17 06:00 IST
- **Session role:** image-pipeline session (owner of `agent/images/*`, `data/images/*`, `D:\saralhelp-masters\`, `D:\saralhelp-media\`)
- **Original objective:** finish Blueprint §13 image catalogue — 19 categories / 117 subjects, ≥4 variants each (8 for top 10) — via plan → generate (NVIDIA flux-3-image-klein) → NVIDIA VL QA → variants → `data/images/catalogue.json` + `embeddings.json`.
- **Previous handoff:** `.ai/handoffs/2026-12-17-0445-image-catalogue-b2-b3.md` (batches 001–003, 124 records).

## Completed this stretch (04:45 → 06:00 IST)

1. **Batch 004** (p_0121..p_0160, 10 subjects) — all 10 subjects at 4 after 6 reroll rounds:
   agriculture-mandi/fruit-market, bullion/jewellery-shop-counter-generic, civic-local/garbage-collection, companies/office-towers-skyline-generic, economy-banking/fd-passbook-desk, education-jobs/graduation-caps-generic, energy-fuel/ev-charging-generic, entertainment/concert-stage-empty, horoscope-panchang/moon-phases-flat, international/container-port-cranes.
2. **Batch 005** (p_0161..p_0200) — all 10 at 4 after 6 reroll rounds:
   agriculture-mandi/grain-sacks-market, bullion/silver-bars, civic-local/government-school-classroom, companies/startup-desk-laptops, economy-banking/loan-documents-keys, education-jobs/job-interview-room-empty, energy-fuel/fuel-nozzle-closeup, entertainment/film-reel-clapperboard, horoscope-panchang/rangoli-floor, international/diplomatic-table-flags-neutral.
3. **Batch 006** (p_0201..p_0240) — all 10 at 4 after 4 reroll rounds:
   agriculture-mandi/onion-pile, civic-local/municipal-office, companies/warehouse-logistics, economy-banking/rbi-style-bank-building-generic, education-jobs/library-shelves, energy-fuel/power-lines-evening, entertainment/ott-tv-remote, horoscope-panchang/temple-bells, international/globe-map-flat, law/law-books-shelf.
4. **D-010 (`.ai/DECISIONS.md`)**: probe-before-patch workflow — `%TEMP%\opencode\nv\flux-batch-probe.mjs` (generates candidates outside the inbox, prints contentBox; full-bleed = `0,0,1279,719`) + `qa-multi.mjs "<file>|<cat>|<subj>" ...` (runs the exact QA prompt in parallel) → patch only QA-verified wording into `data/images/requests/batch-00N.json` + `inbox/queue/batch-00N/<id>.txt` → `generate-nvidia.mjs N <idCsv>` → `catalogue.mjs ingest-batch N`.
5. **Prompt-wording findings** (full list in D-010 / PROJECT_STATE "Lessons"):
   - Content filters: "brick" → "stone"; "hand-truck" in loading bay; "classroom + tall window" style prompts; flaky on ordinary prompts (chair, mandi, EV).
   - Pillarbox: classroom "tall window" wording and "seen from the back of the room" + morning often came back framed; the full-bleed combo was "an empty classroom with rows of wooden desks and a blank chalkboard on the front wall, seen from the back of the room" + "camera raised at the back, looking down the rows toward the board" + "soft afternoon light from the side windows".
   - Text/logos: "plain unmarked … no printing / no stamping / no labels / no writing / blank cover / unbranded … no lettering"; passbook must say "bank passbook with a plain dark blue cover" or QA calls it a notebook; silver bars "unmarked … no stamping"; remote "smooth blank buttons".
   - `diplomatic-table-flags-neutral`: visible flags → QA `contains_flag_or_emblem` (blueprint §13.1); the working depiction is a teak table with **empty brass flag stands / flagpoles** ("…no flags"), which QA matches cleanly.
   - `rbi-style-bank-building-generic`: QA wants "formal stone bank building with tall columns … no signboard"; wording that worked: "a formal stone bank building with tall columns across the front and a wide staircase, clear sky above" + "wide front view from the courtyard" + "warm morning light".
   - Hero >150 KB at q60: simplify textures — onions heap, rangoli powders (plain rice-flour ring on cement), peacock rangoli, jute weave close-up, power-line mesh.
6. **Docs:** `.ai/DECISIONS.md` D-010 added; `.ai/PROJECT_STATE.md` image section rewritten; this handoff.

## State (verified 05:58 IST)

- `node agent/images/catalogue.mjs recheck` → `checked=244 missing_files=0`.
- `data/images/catalogue.json`: 244 records; `data/images/embeddings.json`: 244 vectors (6.01 MB, ~25 KB/vector); all `generator: "flux-3-image-klein (NVIDIA)"`.
- `node agent/images/catalogue.mjs gaps` → `subjects=117 below_target=62 catalogue_total=244`.
  - 55 subjects at ≥4; 6 below 4 with records: economy-banking/bank-counter 1, law/courtroom-empty 1, law/legal-documents-pen 1, law/court-building-exterior-generic 1, tech-cyber/data-centre-racks 3, energy-fuel/cng-station 3; 56 at 0.
- Next batch from `gaps`: agriculture-mandi/paddy-field, civic-local/public-hospital-corridor, economy-banking/upi-phone-scan-hand, education-jobs/resume-pen-desk, energy-fuel/solar-panels-field, horoscope-panchang/zodiac-wheel-flat, international/world-map-trade-routes-flat, law/lawyer-desk-hands, markets/calculator-charts-desk, mutual-funds-insurance/health-insurance-stethoscope-papers.
- `MEDIA_BASE_URL` still blank → URLs relative `/media/catalogue/...`; R2/SFTP upload not done.
- Inbox is empty (`inbox/images` 0 files); queue dirs `inbox/queue/batch-001..006/` hold the current prompts; accepted raws in `inbox/done/`; rejects in `inbox/rejected/<file>-<ts>/reason.txt`.

## Files changed

- `data/images/requests/batch-004.json`, `batch-005.json`, `batch-006.json` + `inbox/queue/batch-004..006/`
- `data/images/catalogue.json`, `data/images/embeddings.json`
- `D:\saralhelp-masters\<cat>\<subj>\<ts>-<id>.jpg`, `D:\saralhelp-media\catalogue\...\<id>--{hero.webp,thumb.webp,og.jpg}`
- `.ai/DECISIONS.md` (D-010), `.ai/PROJECT_STATE.md`, this handoff
- Scratch only (`%TEMP%\opencode\nv\`): `variants8..31.mjs/json`, `patch-b4*.mjs`, `patch-b5*.mjs`, `patch-b6*.mjs`, `qa-multi.mjs`, `probes8..31/`

## How to run the next batch (repeatable loop)

1. `node agent/images/catalogue.mjs gaps` → copy `next_batch`.
2. `node agent/images/plan-batch.mjs --batch 7 --subjects "<csv>"` (ids p_0241..p_0280).
3. Patch hygiene in `data/images/requests/batch-007.json` (rebuild prompt via `buildPrompt`, rewrite `inbox/queue/batch-007/<id>.txt`): replace "brick"→stone, non-ASCII hyphens → `-`, "newspaper"→"notebook", any "flag(s)" wording → "empty flag stands / flagpoles", "passbook" → "bank passbook with a plain dark blue cover", add "plain unmarked … no lettering/printing" to objects that usually carry text (containers, crates, boxes, screens, books, boards, charts, calculators, phones, papers).
4. `node agent/images/generate-nvidia.mjs 7` (never while an ingest is running).
5. `node agent/images/catalogue.mjs ingest-batch 7` (or the batch id; picks up every file in `inbox/images`).
6. For each REJECT: probe 2–4 rewritten candidates with `flux-batch-probe.mjs` (look for `contentBox 0,0,1279,719`) and `qa-multi.mjs "<file>|<category>|<subject>"` (need `match=true`, text=false, flag=false, person=false, def=[], style=[], score≥0.75) → patch + `generate-nvidia.mjs 7 <idCsv>` → `ingest-batch 7`. Re-rolling the same prompt also helps (QA is stochastic).
7. When a subject is at ≥4, next `gaps` moves on. Also queue the 6 partial subjects (data-centre-racks, cng-station → 1 more each; the 4 single-record recovered subjects → 3 more each) in later batches.
8. Write handoff + update PROJECT_STATE; `git add` the new/changed files (no commit until git identity / `gh auth login`).

## Blocked / open

- Cloudflare zones, GitHub auth/remote/commit, R2/SFTP upload + `MEDIA_BASE_URL` — unchanged (see previous handoffs / `%TEMP%\opencode\COORDINATION.md`).
- `embeddings.json` will reach ~12 MB at 468 records → compact (round precision / float16 / per-category) when convenient; consumers must match.
- Top-10 subjects needing 8 variants: none identified yet beyond the "≥4 first" pass.
