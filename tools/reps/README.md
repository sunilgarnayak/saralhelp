# Representatives data (MLA / MP / MLC)

MLA/MP source: MyNeta.info (Association for Democratic Reforms) archive of Election Commission affidavits.
MLC source: Wikipedia "List of members of the … Legislative Council" pages for the six states with a council.
MPLADS source: empoweredindian.in API (`api.empoweredindian.in/api/summary/mps`, sourced from mplads.mospi.gov.in). MP contacts: sansad.in Lok Sabha member directory API.

## Pipeline (run in this order; delete `data/reps/out/*.json` before build)
1. `node tools/reps/scrape.mjs --ls` scrapes Lok Sabha 2024 winners.
2. `node tools/reps/scrape.mjs` scrapes the latest assembly election winners for every state/UT listed in the script.
3. `node tools/reps/fill-mla.mjs` scans every MyNeta constituency page to add winning candidates omitted from the winners table.
4. `node tools/reps/fetch-extra-mla.mjs` rebuilds `data/reps/extra-mla.json`: the 17 seats missing from MyNeta winners (Kerala 5, Goa 2, Maharashtra 2, and one each in AP, Arunachal, Gujarat, Jharkhand, Karnataka, Mizoram, Tamil Nadu, West Bengal) with winners from Wikipedia election result tables.
5. `node tools/reps/fetch-mlc.mjs` rebuilds `data/reps/mlc-source.json`: current MLCs for Andhra Pradesh, Bihar, Karnataka, Maharashtra, Telangana and Uttar Pradesh (J&K has no council since 2019).
6. `python tools/reps/geo-tag.py` (deps: pyshp, shapely) point-in-polygon joins India Post offices to ECI post-2008 AC/PC shapefiles (+ redelimited J&K/Assam/Ladakh) producing `pin-constituency.v1.json`.
7. `node tools/reps/build.mjs` builds `index.json` + per-state MLA/MP detail files. Bye-election winners replace the original winner for their seat (clean seat name, bye date noted in `election`), `extra-mla.json` is merged, states are canonicalised.
8. `node tools/reps/enrich.mjs` merges MPLADS, official MP contacts/photos, completes missing MPs, collapses duplicate MP seats to the 543 Lok Sabha seats, cleans phones/emails, and writes `pins.json` (PIN → exact MLA/MP ids, 31 states, ~99.5% MLA and 100% MP coverage).
9. `node tools/reps/mlc-merge.mjs` writes `mlc-<state>.json` groups and appends MLC records to `index.json` (run after enrich every time).
10. Deploy: upload `data/reps/out/*.json` to R2 `media/site/data/reps/` and the current `wp/local-reps.js` version (see `.ai/COORDINATION.md` for the live version), then purge Cloudflare + LiteSpeed.

## On-demand public-record enrichment (attendance / MLA fund / convictions / public email-phone)
1. `wp/local-enrich.php` is installed on MilesWeb as `wp-content/mu-plugins/saralhelp-local-enrich.php`. It exposes `GET/POST /wp-json/local/v1/enrich-queue` (WP option `saralhelp_local_enrich_queue`, rate-limited 40 POSTs/hour/IP, max 600 ids). It only queues ids.
2. When a user opens an MLA/MP card, `local-reps.js` POSTs the id once per session (unless the record was verified in the last 21 days).
3. `.github/workflows/reps-enrich.yml` runs every 15 minutes (`workflow_dispatch` too): `node tools/reps/enrich-worker.mjs --limit=8` fetches the queue, pulls public evidence (MyNeta affidavit/source URL, sansad.in, PRS/official gov pages found via Bing), asks NVIDIA NIM `nvidia/nemotron-3.5-lightning-30b-a3b` (`thinking:false`) to extract the four fields as strict JSON with source + exact quote, and keeps a field **only** when the quote is literally present in the fetched page and the source URL was fetched. It writes `data/reps/verified-fields.json` + uploads `media/site/data/reps/verified-fields.v1.json` to R2 (`max-age=300`), then the workflow commits both JSON files.
4. The frontend loads `verified-fields.v1.json` and replaces "Not published in affidavit" with the verified value + `source` link only for fields that exist; fields with no verified public source stay honest ("Not published in affidavit") and the lookup date is shown in the source line.
5. Tests: `node tools/reps/enrich-worker.mjs --limit=2` (needs NVIDIA keys + queue reachable; R2 upload needs R2 env). No values are ever invented: validation rejects any field whose source/quote is not in fetched evidence.

## Public-record refresh (`tools/reps/public-records.mjs`, 2026-12-26)
Fills the four account-row cards from official public sources and publishes `data/reps/verified-fields.json` → R2 `media/site/data/reps/verified-fields.v1.json` (the file `wp/local-reps.js` reads; `--upload=1` writes it):
- **attendance** — PRS Legislative Research: MP Track pages for the 18th Lok Sabha (`prsindia.org/mptrack/18th-lok-sabha/<slug>`, all MPs) and the current-term MLA Track CSV per state where PRS publishes attendance (Chhattisgarh, Delhi, Goa, Gujarat, Haryana, Himachal Pradesh, Karnataka, Rajasthan, Uttar Pradesh).
- **fund** (MLAs) — Odisha MLALADS public project ledger (`mlalads.odisha.gov.in/Masters/Ajax/GetProjectFinancialList`): sanctioned vs spent per constituency for FY 2025-26 (fallback latest FY with data).
- **email / phone** (MLAs) — Odisha Legislative Assembly member directory (`assembly.odisha.gov.in/MemberofAssembly.aspx?filterType=constituency&filterValue=...`, obfuscated `[at]`/`[dot]` decoded); Bihar Vidhan Sabha `Knowyourmla.html` (all 243 MLAs matched; mobile + the commented-out official e-mail); Kerala Legislature `niyamasabha.org/codes/members.htm` (mobile + e-mail from the image link filename). `--only=contacts2` runs the Bihar + Kerala directories.
- **convictions** — MyNeta affidavit "Cases where Convicted" rows already parsed into the detail files (`cases[].punishment`); `wp/local-reps.js` shows the real conviction text for those reps and "None declared" / "No conviction declared" otherwise.
- `--nim=1` / `--only=nim`: NVIDIA NIM (`nemotron-3.5-lightning-30b-a3b`) reads Bing-found official pages for the ids in the live enrich queue and fills whichever field is still missing; a value is kept only when its quote is literally in the fetched page (same rule as `enrich-worker.mjs`), and deterministic values already in the store are never overwritten.
Workflows: `reps-public-records.yml` (daily deterministic refresh) and `reps-enrich.yml` (queue + NIM step). Fields with no public source (MLA attendance where PRS does not publish it, MLALAD funds outside Odisha, MLA contacts outside Odisha) stay honestly "Not published in affidavit".

## Fields
From the affidavit page: name, age, party, constituency, district (assembly only), photo, relative (father/spouse as declared), self/spouse profession, education, assets, liabilities, movable (derived), immovable, ITR income (self/spouse), criminal cases, source URL.
MPs additionally have MPLADS allocation/recommended/spent/unspent/utilization/works counts and official sansad.in emails/phones/photo.
MLCs have name, party, constituency/quota and term end from Wikipedia; no affidavit or contact data.

Not available (shown honestly in the UI): attendance percentage, MLA/MLC local-area fund utilisation (published by state legislatures, no national dataset), MLA public email/phone, Rajya Sabha members.

## Coverage notes
- MLA: 4,123 records = full current strength of all 31 assembly states/UTs (bye-election winners included; 17 seats added from Wikipedia).
- MP: 543 records = every Lok Sabha seat (bye winners included; MPLADS available for 542 — Khadoor Sahib is absent from the MPLADS source).
- MLC: 373 current members listed across 6 councils (AP 45/58, Bihar 67/75, Karnataka 67/75, Maharashtra 73/78, Telangana 33/40, UP 88/100); the rest are vacancies/unlisted on the source page.
- PIN tags: 19,427 PINs; 19,331 tagged to an MLA, 19,426 to an MP. The 96 unpinned MLA cases are mostly Assam 2026 delimitation seat names that differ from the pre-delimitation shapefile names; the UI falls back to district/state MLAs there.
