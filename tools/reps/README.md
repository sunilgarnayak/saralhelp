# Representatives data (MLA / MP)

Source: MyNeta.info (Association for Democratic Reforms) archive of Election Commission affidavits.

## Pipeline
1. `node tools/reps/scrape.mjs --ls` scrapes Lok Sabha 2024 winners.
2. `node tools/reps/scrape.mjs` scrapes the latest assembly election winners for every state/UT listed in the script.
3. `node tools/reps/fill-mla.mjs` scans every MyNeta constituency page to add winning candidates omitted from the winners table, so every assembly seat with a MyNeta page has its MLA in cache.
4. `python tools/reps/geo-tag.py` (deps: pyshp, shapely) point-in-polygon joins India Post offices to ECI post-2008 AC/PC shapefiles (+ redelimited J&K/Assam/Ladakh) producing `pin-constituency.v1.json`.
5. `node tools/reps/build.mjs` builds `index.json` + per-state detail files; `node tools/reps/enrich.mjs` merges MPLADS (`mplads-summary.json` from empoweredindian.in API), official MP contacts/photos (`sansad-ls18.json` from sansad.in API), completes missing MPs, writes `pins.json` (PIN → exact MLA/MP ids).
6. Deploy: `node %TEMP%/opencode/deploy-reps-v3.mjs` uploads the JSON to R2 under `media/site/data/reps/` and the CSS/JS (`local-reps.v3.css/.js`, `local-map.v8.js`, `silkscreen-local.v7.js`).

## Fields
From the affidavit page: name, age, party, constituency, district (assembly only), photo, relative (father/spouse as declared), self/spouse profession, education, assets, liabilities, movable (derived), immovable, ITR income (self/spouse), criminal cases (FIR/case/court/sections/charges/status), source URL.

Not available in affidavits (shown as "Not published in affidavit" in the UI): attendance percentage, MLA fund / MPLADS utilisation, public email and phone, mother's name (only the generic S/o / D/o / W/o field exists). MLCs and Rajya Sabha members are not in this MyNeta winners archive.

Data caveat: MyNeta's winners pages list 486 of 543 Lok Sabha 2024 constituencies and may omit some assembly winners (for example, where an affidavit was not archived). Nothing is fabricated for missing entries.
