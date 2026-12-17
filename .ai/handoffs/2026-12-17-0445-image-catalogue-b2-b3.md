# Handoff — Image catalogue batches 001–003 (NVIDIA flux-3-image-klein, D-008/D-009)

- **Written:** 2026-12-17 04:45 IST
- **Session role:** image-pipeline session (owner of `agent/images/*`, `data/images/*`, `D:\saralhelp-masters\`, `D:\saralhelp-media\`)
- **Original objective:** finish Blueprint §13 image catalogue — 19 categories / 117 subjects, ≥4 variants per subject (8 for top 10) — via generate → NVIDIA VL QA → variants → `data/images/catalogue.json` + `embeddings.json`.

## Completed this stretch

1. **Generation switched to NVIDIA `flux-3-image-klein`** (AGENTS.md §9) — `agent/images/generate-nvidia.mjs <batch> [requestIdCsv]`: 6 key workers (`NVIDIA_KEY_1..6`), 1280×720 (the size that comes back full-bleed), retries 429/5xx, letterbox (white-bar) guard with retry, writes `inbox/images/<cat>/<subj>/<request_id>.jpg`, stamps `generator: "flux-3-image-klein (NVIDIA)"` on the manifest request, skips requests already in `catalogue.json` (`generator_prompt_id`) or sitting in `inbox/images`.
2. **Removed the 5 early Arena records** (purged from catalogue/embeddings/media; masters remain private). Catalogue is now 100 % flux-3-image-klein.
3. **`catalogue.mjs`** intake: `MIN_INTAKE_WIDTH = 1280` (flux native); `ingest` split into `prepare` (intake, dup check, master archive, 4 % crop, VL QA with `max_tokens` 4000 + 3 retries, metadata checks) and `commit` (dup re-check against fresh catalogue, encode hero/thumb/og with q-step to floor 60, palette, files, catalogue + embedding, archive to `inbox/done/`); `ingest-batch` runs `prepare` with a worker pool (`QA_CONCURRENCY`, default 4) and serialises `commit` with a promise lock; `gaps` `next_batch` round-robins across categories.
4. **`plan-batch.mjs`**: planner prompt gained text-hygiene rules (bare walls/plain surfaces, blank papers, unmarked bars, plain-faced coins, dark/blank screens, no boards/posters/labels); request ids are batch-offset `p_{(N-1)*40+1}`.. so batch-002 = p_0041..p_0080, batch-003 = p_0081..p_0120.
5. **Batches:**
   - batch-001 (p_0001..p_0040, 10 subjects): all 10 subjects ≥4 (law/court-gavel 4, ballot-box-voting-booth 6, ration-shop-grains 5, mandi-vegetables 7, monsoon-rain-street 5, exam-hall-empty-desks 7 + recovered row, rupee-notes-coins 5, gold-bars 4, petrol-pump-generic 5, train-platform-generic 4). Reject-loop patches applied via `%TEMP%\opencode\nv\patch-reroll-1..3.mjs`, `patch-4.mjs`.
   - batch-002 (p_0041..p_0080): scales-of-justice 4, road-repair 4, bull-bear-statues-generic 4, factory-floor 4 (+recovered), dark-clouds-field 4, diya-flame 4; data-centre-racks 3 (p_0071 hero >150 KB).
   - batch-003 (p_0081..p_0120): cotton-field 4, gold-coins 4, bus-stop 4, boardroom-empty 4, atm-hand 4, coaching-notes-desk 4, cinema-hall-seats-empty 4, marigold-garland 4, airport-runway-generic 4; cng-station 3 (p_0107 still rejected: text/plastic-look on overhead pump island).
6. **Merge with image-inventory session (user's "Merge both"):** its 8 recovered raws in `D:\saralhelp-masters\recovered\` (manifest.json) were ingested → 6 accepted (exam-hall rows-morning-light, courtroom-empty, legal-documents-pen, court-building-exterior-generic, bank-counter, factory-floor empty-floor-wide), 2 rejected (mandi crates-empty-morning: hero >150 KB; train-platform platform-morning-empty: text flag). The other session stopped image work; note posted in `%TEMP%\opencode\COORDINATION.md` (04:50 IST). It also landed one extra accepted record (rupee-notes-coins wide-angle-cash-display--001, p_0009) into the same catalogue.
7. **Docs:** `.ai/DECISIONS.md` D-008 (NVIDIA generator, intake ≥1280) and D-009 (throughput + text hygiene), `.ai/PROJECT_STATE.md` image section rewritten, this handoff.

## Current state (verified)

- `node agent/images/catalogue.mjs stats` → **124 records**, 124 vectors in `embeddings.json` (3.05 MB), all `flux-3-image-klein (NVIDIA)`, `recheck` → `checked=124 missing_files=0`.
- `node agent/images/catalogue.mjs gaps` → `subjects=117 below_target=92 catalogue_total=124`; 25 subjects at ≥4; 6 with <4: economy-banking/bank-counter 1, law/courtroom-empty 1, law/legal-documents-pen 1, law/court-building-exterior-generic 1, tech-cyber/data-centre-racks 3, energy-fuel/cng-station 3; 86 at 0.
- `next_batch` = agriculture-mandi/fruit-market, bullion/jewellery-shop-counter-generic, civic-local/garbage-collection, companies/office-towers-skyline-generic, economy-banking/fd-passbook-desk, education-jobs/graduation-caps-generic, energy-fuel/ev-charging-generic, entertainment/concert-stage-empty, horoscope-panchang/moon-phases-flat, international/container-port-cranes.
- `MEDIA_BASE_URL` still blank → URLs are `/media/catalogue/<cat>/<subj>/<file>` relative; R2/SFTP upload not done.
- Nothing staged/committed this stretch yet when this file was written (stage with `git add -A` afterwards; no commit until git identity/gh auth exist).

## Files changed

- `agent/images/generate-nvidia.mjs` (new), `agent/images/catalogue.mjs`, `agent/images/plan-batch.mjs`
- `data/images/catalogue.json`, `data/images/embeddings.json`, `data/images/requests/batch-002.json`, `batch-003.json` (+ `batch-001.json` prompt updates)
- `inbox/queue/batch-002/`, `inbox/queue/batch-003/` (new), `inbox/done/`, `inbox/rejected/` (many)
- `D:\saralhelp-masters\<cat>\<subj>\<ts>-<id>.jpg` (masters), `D:\saralhelp-media\catalogue\<cat>\<subj>\<id>--{hero.webp,thumb.webp,og.jpg}`
- `.ai/DECISIONS.md` (D-008, D-009), `.ai/PROJECT_STATE.md`, this handoff; `%TEMP%\opencode\COORDINATION.md`

## Technical notes / troubleshooting learned

- flux-3-image-klein: 1280×720 is full-bleed; 1376×768 and 1344×768 sometimes come back white-pillarboxed → guard rejects & retries.
- Content filter: the word **"brick"** reliably triggers `CONTENT_FILTERED` → write "stone"; also randomness in other prompts (retry or reword).
- VL QA is strict (flags any text/logo/flag/emblem/person/defect/style/low score <0.75). Yields improved from ~35 % to ~70 % once prompts say "plain/unmarked/bare walls/blank face/screen dark".
- "hero over 150KB at quality floor 60" hits detailed textures (fields, gravel, water, tiled overheads) → simplify surfaces/sky; re-rolling often fixes it (different sample).
- QA is stochastic even at temperature 0 → re-rolling the same prompt sometimes passes.
- **Never run `generate-nvidia` while `ingest-batch` runs** — pending check races the inbox file moves (already-accepted requests get regenerated; harmless extra variants, but wasteful).
- Per-request prompt patches live in `%TEMP%\opencode\nv\patch-*.mjs` (scratch, not in repo); `flux-batch-probe.mjs` + `variants*.json` probe wording without touching the inbox.

## Exact next actions

1. Plan batch-004: `node agent/images/plan-batch.mjs --batch 4 --subjects "<next_batch from gaps>"` → inspect `data/images/requests/batch-004.json` for "brick" (swap to stone) → `node agent/images/generate-nvidia.mjs 4` → `node agent/images/catalogue.mjs ingest-batch 4`.
2. Loop: for rejects, first re-run `generate-nvidia <N>` (re-roll); if still failing, patch the request's `subject_description/composition/light` (rebuild prompt with `buildPrompt`, rewrite `inbox/queue/batch-00N/<id>.txt`, bump `reroll`) → generate → ingest. Target: every subject ≥4; top-10 subjects 8.
3. Fill the 6 sub-4 subjects (esp. data-centre-racks, cng-station → 1 more each; the 4 single-record recovered subjects → 3 more each, can be planned in a batch with `--subjects`).
4. Compact `embeddings.json` before ~400 records (round to 4–5 decimals or per-category files); update catalogue consumer expectations.
5. When `R2_*`/`SFTP_*`/`MEDIA_BASE_URL` land in `.env`: upload `D:\saralhelp-media\catalogue\**` and rewrite record `files` URLs, then `recheck`.
6. `git add -A` the new files; commit only once git user / GitHub auth exist.
