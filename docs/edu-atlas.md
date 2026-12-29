# Education Atlas — the /local/ education directory

The Education tab on **/local/** (page 16) shows the Education Atlas: an open-data
directory of Indian **schools, colleges, universities, standalone institutions and
research institutes**, mapped to **PIN codes**, bound to the page's existing PIN/place
search. This document covers what is in the dataset, where it comes from, its honest
limits, and how to update it.

## Where the data lives

| Piece | R2 key (immutable, gzip) | Built by |
|---|---|---|
| Manifest (counts, shard map, sources) | `media/site/data/edu-atlas/manifest.v1.json` | `agent/edu-atlas/build.mjs` |
| All institutions by PIN-code prefix | `media/site/data/edu-atlas/school/{p3}.json.gz` (689 shards, `p3` = first 3 PIN digits) | same |
| Higher education by state | `media/site/data/edu-atlas/hei/{state-slug}.json.gz` (35 files) | same |
| Panel script + styles | `media/site/edu-atlas.v1.js`, `.v1.css` | `wp/edu-atlas.v1.*` |
| Tab wiring | `media/site/local-tabs.v9.js` (registers the self-rendering Education tab) | `wp/local-tabs.js` |
| Page markup | WP page 16 (`/local/`) — tab button, panel, CSS/JS refs | `scripts/edu_page16.mjs` |

A record is `[kind,pin,name,district,locality,category,management,classFrom,classTo,boards,la,lo,year,srFlag,courses,website,affil]`
with `kind`: `s` UDISE school, `b` board-listed school, `c` college, `u` university,
`n` standalone HEI, `r` research institute. Empty field = **not published by the
source** (never invented).

## Sources and licences (shown in the panel footer)

- **Schools (921,855 operational with PIN + 33,732 board-listed):** UDISE+ *Basic
  Details of Schools*, Ministry of Education — bulk dataset via India Data Portal
  (indiadataportal.com, open CKAN API). Board enrichment (boards, programmes,
  websites): *India board-affiliated schools open data* by staffroom
  (thestaffroom.in), **CC BY 4.0** (CBSE 2018 pincode column **CC BY-SA 4.0** via
  deedy/cbse_schools_data), snapshot 2026-09-21.
- **Higher education (70,833: 1,770 universities / 52,413 colleges / 16,414
  standalone / 236 research):** AISHE *Higher Education Institution Directory*,
  Ministry of Education (mirror `BrahmjotSingh0/aishe-institutions-list`), **Open
  Government License – India**. Coordinates, PIN and district for 19,478 colleges
  from NCOG college locations via Indian Open Maps / **india-geodata** (**CC BY 4.0**,
  survey year 2020).
- **PIN geometry:** PIN → state/district comes from the records themselves plus the
  site's existing India Post lookups (live API at search time).

## Honest limits (stated on the page)

- **No emails/phones:** the official open directories do not publish institution
  email/phone as open data; those fields render only when a source provides one.
  The page says so. Do not scrape Justdial/Sulekha/etc. to fill them (ToS).
- **450,340 UDISE school records have no PIN** in the source and are therefore not
  in the PIN shards (manifest `counts.skipped.udiseNoPin`). They can be joined to
  PINs in a later wave via sub-district → PIN mapping.
- **Colleges/universities without a NCOG record** have no PIN; they surface through
  the **district** of the searched PIN ("In district" badge) from the state HEI file.
- Data is a directory, not a live registry: check with the institution before relying
  on any single row (the panel says this).

## Updating

```powershell
$env:Path='C:\Program Files\nodejs;'+$env:Path
node agent/edu-atlas/download.mjs            # refresh raw sources (udise/aishe/ncog/staffroom)
node --max-old-space-size=8192 agent/edu-atlas/build.mjs
node scripts/deploy_edu_atlas.mjs            # uploads manifest + 689 shards + 35 state files
```

- The URLO change with a dataset rebuild: bump `manifest` to `manifest.v2.json` and
  the `BASE`/manifest filename in `edu-atlas.v1.js` (next version), then redeploy —
  never rewrite the same URL (deploy protocol).
- Frontend changes: edit `wp/edu-atlas.v1.js|css` / `wp/local-tabs.js`, upload as the
  **next version key** (`edu-atlas.v2.*` / `local-tabs.v10.js`), update the page 16
  refs with `node scripts/edu_page16.mjs fetch && node scripts/edu_page16.mjs patch`
  (edit anchors in the script), then `push`. Purge `/local/` afterwards.

## QA

- Fixture QA (pre-deploy): `%TEMP%\opencode\edu-qa\` — Playwright across
  desktop/mobile, dark, PIN/place/empty paths, filter chips, paging, overflow.
- Live QA (post-deploy): `%TEMP%\opencode\edu-qa\qa-live.cjs` — real page, cache-busted.
