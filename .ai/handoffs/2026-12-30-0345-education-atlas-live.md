# Education Atlas session — immediate revert + wiring (2026-12-30 ~03:20 IST, session: education-atlas)

## Shipped (all live-verified)
- **Education Atlas dataset on R2** (`media/site/data/edu-atlas/`): manifest.v1.json +
  inlined `edu-atlas-index.v1.js` + 689 pin shards `school/{p3}.json.gz` + 35 state
  files `hei/{slug}.json.gz`. **1,026,375 institutions**: 921,855 operational UDISE+
  schools with PIN, 33,732 board-listed schools, 52,413 colleges, 1,770 universities,
  16,414 standalone, 236 research institutes. Build pipeline: `agent/edu-atlas/{download,build}.mjs`
  (UDISE+ via India Data Portal open CKAN, AISHE directory mirror, NCOG/india-geodata CC BY 4.0,
  staffroom board data CC BY 4.0). Upload helper: `scripts/deploy_edu_atlas.mjs`.
- **/local/ Education tab (page 16, revision 2681+)**: `edu-atlas.v1.css` +
  `edu-atlas.v3.js` + data index script + `local-tabs.v9.js` (panels map + paint guard +
  badge skip for the self-rendering tab). Patch tool: `scripts/edu_page16.mjs`
  (fetch|patch|push, idempotent; page content copy at `wp/local-page16.html`).
- Reacts to every Local search (PIN or place): pin → shard; place without PIN →
  district view from the state HEI file; honest "no records" states; every card cites
  its source; no emails/phones because official open data publishes none (page states
  this; do NOT scrape Justdial/Sulekha/Shiksha etc. for contacts — ToS).
- **Verified live** (headless Chromium, prod click flow, 1440 + 375): engine search →
  badge "Education 14" → panel with PIN heading, cards, sources, 0 overflow, no app 4xx.
  `ALL LIVE CHECKS PASSED` (`%TEMP%\opencode\edu-qa\qa-final.cjs`; fixture suite
  `qa.cjs` 18/19 — the 1 "FAIL" is the fixture's missing favicon).

## What other sessions must know
- Page 16 content now carries 3 extra refs (edu-atlas css/js + index) + Education tab
  + `#ltab-education` panel. local-tabs is at **v9**; do not re-upload v9 bytes.
- My R2 keys: `media/site/edu-atlas.v1.css`, `edu-atlas.v3.js`,
  `data/edu-atlas/**`. Never rewrite the same URL on update (protocol).
- The known PRE-EXISTING desktop-console 404 (resource without visible URL, mobile
  clean) exists independently of this feature — pin it down sometime.

## Open follow-ups
- 450,340 UDISE school records lack a PIN in the source (manifest counts.skipped) —
  join via subdistrict→PIN mapping in a later wave.
- College/university level programmes (AISHE course tables) + AICTE contact enrichment
  are future waves; institution photos are category icons (Wikidata image matching is possible
  like local-pois enrichment).
- Cold-cache atlas fetch can lag 10–15 s on the first search (documented in
  docs/edu-atlas.md); inline index removed the main dependency.
