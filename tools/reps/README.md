# Representatives data (MLA / MP)

Source: MyNeta.info (Association for Democratic Reforms) archive of Election Commission affidavits.

## Pipeline
1. `node tools/reps/scrape.mjs --ls` scrapes Lok Sabha 2024 winners.
2. `node tools/reps/scrape.mjs` scrapes the latest assembly election winners for every state/UT listed in the script.
3. `node tools/reps/build.mjs` builds `data/reps/out/index.json` plus per-state detail files (`mla-<state>.json`, `mp-<state>.json`).
4. Deploy: `node %TEMP%/opencode/deploy-reps-page.mjs` uploads the JSON to R2 under `media/site/data/reps/`, the CSS/JS (`local-reps.v1.css/.js`) and injects the `#local-reps` section into page 16.

## Fields
From the affidavit page: name, age, party, constituency, district (assembly only), photo, relative (father/spouse as declared), self/spouse profession, education, assets, liabilities, movable (derived), immovable, ITR income (self/spouse), criminal cases (FIR/case/court/sections/charges/status), source URL.

Not available in affidavits (shown as "Not published in affidavit" in the UI): attendance percentage, MLA fund / MPLADS utilisation, public email and phone, mother's name (only the generic S/o / D/o / W/o field exists). MLCs and Rajya Sabha members are not in this MyNeta winners archive.

Data caveat: MyNeta's winners pages list 486 of 543 Lok Sabha 2024 constituencies and may omit some assembly winners (for example, where an affidavit was not archived). Nothing is fabricated for missing entries.
