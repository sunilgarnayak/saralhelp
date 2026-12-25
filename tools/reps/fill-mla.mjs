// Complete MLA coverage: MyNeta's winners list omits some constituencies even though every
// constituency page marks its winner. Scan all constituency pages per state and fetch the
// candidate affidavit page for any winning candidate missing from data/reps/cache.
import fs from 'node:fs';
import path from 'node:path';
import { parseCandidate } from './parse.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ROOT = 'D:/project/website';
const CACHE = path.join(ROOT, 'data/reps/cache');
const LOG = path.join(process.env.TEMP || '.', 'opencode/fill-mla.log');
const STATES = [
  ['Andhra Pradesh', 'AndhraPradesh2024'], ['Arunachal Pradesh', 'ArunachalPradesh2024'], ['Assam', 'Assam2026'],
  ['Bihar', 'Bihar2025'], ['Chhattisgarh', 'Chhattisgarh2023'], ['Delhi', 'Delhi2025'], ['Goa', 'goa2022'],
  ['Gujarat', 'Gujarat2022'], ['Haryana', 'Haryana2024'], ['Himachal Pradesh', 'HimachalPradesh2022'],
  ['Jammu And Kashmir', 'JammuKashmir2024'], ['Jharkhand', 'Jharkhand2024'], ['Karnataka', 'Karnataka2023'],
  ['Kerala', 'Kerala2026'], ['Madhya Pradesh', 'MadhyaPradesh2023'], ['Maharashtra', 'Maharashtra2024'],
  ['Manipur', 'manipur2022'], ['Meghalaya', 'Meghalaya2023'], ['Mizoram', 'Mizoram2023'], ['Nagaland', 'Nagaland2023'],
  ['Odisha', 'Odisha2024'], ['Puducherry', 'Puducherry2026'], ['Punjab', 'punjab2022'], ['Rajasthan', 'Rajasthan2023'],
  ['Sikkim', 'Sikkim2024'], ['Tamil Nadu', 'TamilNadu2026'], ['Telangana', 'Telangana2023'], ['Tripura', 'Tripura2023'],
  ['Uttarakhand', 'uttarakhand2022'], ['Uttar Pradesh', 'uttarpradesh2022'], ['West Bengal', 'WestBengal2026']
];
const only = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1];
const log = msg => { const l = new Date().toISOString() + ' ' + msg; console.log(l); try { fs.appendFileSync(LOG, l + '\n'); } catch (e) {} };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, tries = 3) {
  let last;
  for (let a = 0; a < tries; a++) {
    try {
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 20000);
      const r = await fetch(url, { signal: c.signal, headers: { 'User-Agent': UA, Accept: 'text/html' } });
      clearTimeout(t);
      if (r.status === 200) return await r.text();
      last = new Error('HTTP ' + r.status);
    } catch (e) { last = e; }
    await sleep(600 * (a + 1));
  }
  throw last || new Error('fetch failed');
}
const clean = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const slugOf = s => String(s).replace(/&/g, 'and').toLowerCase().replace(/[^a-z0-9]+/g, '');
const YEAR = p => (p.match(/\d{4}/) || [''])[0];

for (const [state, page] of STATES) {
  if (only && only !== state) continue;
  const base = 'https://www.myneta.info/' + page + '/';
  const cacheDir = path.join(CACHE, page);
  fs.mkdirSync(cacheDir, { recursive: true });
  let root;
  try { root = await get(base); } catch (e) { log(`FAIL root ${state}: ${e.message}`); continue; }
  const ids = [...new Set([...root.matchAll(/action=show_candidates&constituency_id=(\d+)/g)].map(m => m[1]))];
  log(`START ${state} ${page}: ${ids.length} constituencies, cached winners ${fs.readdirSync(cacheDir).filter(f => f.endsWith('.json')).length}`);
  let next = 0, found = 0, added = 0, failed = 0;
  const winners = [];
  async function cworker() {
    while (true) {
      const i = next++;
      if (i >= ids.length) return;
      const cid = ids[i];
      try {
        const html = await get(base + 'index.php?action=show_candidates&constituency_id=' + cid);
        const trs = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
        for (const tr of trs) {
          const idm = tr.match(/candidate_id=(\d+)/);
          if (!idm) continue;
          if (!/Winner\s*<\/font>/i.test(tr) && !/>\s*Winner\s*</i.test(tr)) continue;
          const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => clean(m[1]));
          // serial, candidate (+Winner), party, crime, education, age, assets, liabilities
          const name = (cells[1] || '').replace(/\s*Winner\s*$/i, '').trim();
          winners.push({ id: idm[1], name, party: cells[2] || '', crime: cells[3] || '', education: cells[4] || '', assetsText: cells[6] || '', liabilitiesText: cells[7] || '' });
        }
      } catch (e) { failed++; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(14, ids.length) }, cworker));
  const uniq = new Map();
  for (const w of winners) if (!uniq.has(w.id)) uniq.set(w.id, w);
  // fetch missing candidate pages
  const missing = [...uniq.values()].filter(w => !fs.existsSync(path.join(cacheDir, w.id + '.json')));
  log(`  ${state}: ${ids.length} constituencies scanned, winners ${uniq.size}, missing profiles ${missing.length} (scan failures ${failed})`);
  let mnext = 0, mfail = 0;
  async function mworker() {
    while (true) {
      const i = mnext++;
      if (i >= missing.length) return;
      const w = missing[i];
      try {
        const html = await get(base + 'candidate.php?candidate_id=' + w.id);
        const rec = parseCandidate(html, {
          id: w.id, house: 'MLA', election: state.replace('Jammu And Kashmir', 'Jammu & Kashmir') + ' ' + YEAR(page), state,
          name: w.name, constituency: '', party: w.party, crime: w.crime, education: w.education,
          assetsText: w.assetsText, liabilitiesText: w.liabilitiesText,
          url: base + 'candidate.php?candidate_id=' + w.id
        });
        if (!rec.constituency) rec.constituency = '';
        fs.writeFileSync(path.join(cacheDir, w.id + '.json'), JSON.stringify(rec));
        added++;
      } catch (e) { mfail++; log(`  fail profile ${w.id}: ${e.message}`); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(12, Math.max(1, missing.length)) }, mworker));
  log(`DONE ${state}: added ${added} missing MLA profiles, profile failures ${mfail}`);
}
log('FILL DONE');
