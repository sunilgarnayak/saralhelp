// Scrape myneta.info winners (Lok Sabha 2024 + latest state assemblies) into cached JSON records.
// Run: node tools/reps/scrape.mjs [--only=Odisha] [--ls] [--limit=N]
import fs from 'node:fs';
import path from 'node:path';
import { parseCandidate } from './parse.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ROOT = 'D:/project/website';
const CACHE = path.join(ROOT, 'data/reps/cache');
const LOG = path.join(process.env.TEMP || '.', 'opencode/scrape-progress.log');
fs.mkdirSync(CACHE, { recursive: true });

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
const args = process.argv.slice(2);
const only = (args.find(a => a.startsWith('--only=')) || '').split('=')[1];
const limit = Number((args.find(a => a.startsWith('--limit=')) || '').split('=')[1]) || 0;
const wantLs = args.includes('--ls');
const log = msg => { const line = new Date().toISOString() + ' ' + msg; console.log(line); try { fs.appendFileSync(LOG, line + '\n'); } catch (e) {} };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, tries = 3) {
  let last;
  for (let a = 0; a < tries; a++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 25000);
      const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' } });
      clearTimeout(to);
      if (r.status === 200) return await r.text();
      last = new Error('HTTP ' + r.status);
    } catch (e) { last = e; }
    await sleep(700 * (a + 1));
  }
  throw last || new Error('fetch failed');
}

function parseWinners(html, cfg) {
  const rows = [];
  const seen = new Set();
  const trs = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  for (const tr of trs) {
    const idM = tr.match(/candidate_id=(\d+)/);
    if (!idM) continue;
    const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (cells.length < 8) continue;
    const id = idM[1];
    if (seen.has(id)) continue;
    seen.add(id);
    const txt = cells.map(c => c.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim());
    rows.push({
      id, house: cfg.house, election: cfg.election, state: cfg.state,
      name: txt[1], constituency: txt[2], party: txt[3], crime: txt[4], education: txt[5],
      assetsText: txt[6], liabilitiesText: txt[7],
      url: `https://www.myneta.info/${cfg.page}/candidate.php?candidate_id=${id}`
    });
  }
  return rows;
}

async function scrapeConfig(cfg) {
  const listUrl = `https://www.myneta.info/${cfg.page}/index.php?action=show_winners&sort=default`;
  let html;
  try { html = await get(listUrl); } catch (e) { log(`FAIL list ${cfg.state}: ${e.message}`); return; }
  let meta = parseWinners(html, cfg);
  if (!meta.length) { log(`EMPTY winners ${cfg.state} (${listUrl})`); return; }
  if (cfg.limit) meta = meta.slice(0, cfg.limit);
  const dir = path.join(CACHE, cfg.page);
  fs.mkdirSync(dir, { recursive: true });
  let done = 0, skipped = 0, failed = 0, next = 0;
  const total = meta.length;
  log(`START ${cfg.state} ${cfg.page}: ${total} winners`);
  const worker = async () => {
    while (true) {
      const i = next++;
      if (i >= total) return;
      const m = meta[i];
      const file = path.join(dir, m.id + '.json');
      if (fs.existsSync(file)) { skipped++; done++; continue; }
      try {
        const page = await get(m.url);
        const rec = parseCandidate(page, m);
        fs.writeFileSync(file, JSON.stringify(rec));
        done++;
      } catch (e) {
        failed++;
        log(`  fail ${cfg.page} #${m.id} ${m.name}: ${e.message}`);
      }
      if ((done + failed) % 50 === 0) log(`  ${cfg.state}: ${done + failed}/${total} (cached ${skipped}, failed ${failed})`);
    }
  };
  const CONC = 16;
  await Promise.all(Array.from({ length: Math.min(CONC, total) }, worker));
  log(`DONE ${cfg.state} ${cfg.page}: ok ${done - skipped} skipped ${skipped} failed ${failed} total ${total}`);
}

const all = [];
if (wantLs) all.push({ state: 'India', house: 'MP', page: 'LokSabha2024', election: 'Lok Sabha 2024', limit });
if (!wantLs || only) {
  for (const [state, page] of STATES) {
    if (only && only !== state) continue;
    all.push({ state, house: 'MLA', page, election: state.replace('Jammu And Kashmir', 'Jammu & Kashmir') + ' ' + page.match(/\d{4}$/)[0], limit });
  }
}
for (const cfg of all) await scrapeConfig(cfg);
log('ALL DONE');
