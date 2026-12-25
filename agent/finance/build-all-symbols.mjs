// Builds the all-symbols directory published to R2 (media/site/data/symbols/{US,IN,GLOBAL}.json
// + manifest.json). Every row is [yahooSym, name, exchange, currency, type] in Yahoo form
// (BRK-B not BRK/B, RELIANCE.NS) because that is what the fundamentals endpoints quote.
// Sources are free public lists only; a source that fails is logged in the manifest's
// failedSources and never fabricated. Floors (SEC >= 9000, IN >= 500, GLOBAL >= 25) gate
// publishing: a short directory is never pushed over a good one. GLOBAL holds the curated
// indices + ETFs (18 + 12 today); the 67 curated US-listed majors dedupe into the SEC chunk.
// Run: node agent/finance/build-all-symbols.mjs [--dry]   (--dry prints counts, publishes nothing)
import { putR2Object } from '../lib/r2.mjs';
import { loadEnv } from '../lib/env.mjs';
import { GLOBAL_EQUITIES, INDICES, ETFS } from './build-universe.mjs';

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const SEC_UA = 'SaralHelp research research@saralhelp.com'; // SEC 403s undeclared agents (probed 2026-12-25)
export const SEC_URL = 'https://www.sec.gov/files/company_tickers.json';
export const NSE_LISTS = [
  'ind_nifty500list.csv',
  'ind_nifty50list.csv',
  'ind_niftybanklist.csv',
  'ind_niftyitlist.csv',
  'ind_niftysmallcap100list.csv',
  'ind_niftynext50list.csv',
  'ind_niftymidcap150list.csv',
];
const NSE_BASE = 'https://nsearchives.nseindia.com/content/indices/';
const FLOORS = { US: 9000, IN: 500, GLOBAL: 25 };

/** SEC prints class shares with a slash (BRK/B); Yahoo quotes them with a dash (BRK-B). */
export function mapSecTicker(t) {
  return String(t || '').trim().toUpperCase().replace(/\//g, '-');
}

/* NSE archive CSVs: Company Name,Industry,Symbol,Series,ISIN — a company name may contain
   commas, so symbol/industry are read from the end (same parse as chart-series members). */
export function parseNseCsv(text) {
  const rows = text.split(/\r?\n/).filter((l) => l.trim());
  rows.shift();
  const out = [];
  for (const line of rows) {
    const p = line.split(',');
    if (p.length < 5) continue;
    const sym = p[p.length - 3].trim().toUpperCase();
    const name = p.slice(0, p.length - 4).join(',').replace(/\s+(Ltd\.?|Limited)\s*$/i, '').trim();
    if (sym && name) out.push({ sym, name });
  }
  return out;
}

export function buildDirectory({ sec = [], nseCsvs = [], curated = { equities: [], indices: [], etfs: [] } } = {}) {
  const failedSources = [];

  const usBySym = new Map();
  for (const row of sec) {
    const sym = mapSecTicker(row.ticker);
    const name = String(row.title || '').trim();
    if (!sym || !name || usBySym.has(sym)) continue;
    usBySym.set(sym, [sym, name, 'US', 'USD', 'equity']);
  }
  if (!usBySym.size) failedSources.push('SEC company_tickers (0 rows)');

  const inBySym = new Map();
  for (const { file, text } of nseCsvs) {
    let parsed = [];
    try { parsed = parseNseCsv(text); } catch (e) { failedSources.push('NSE ' + file + ' (' + e.message + ')'); continue; }
    if (!parsed.length) { failedSources.push('NSE ' + file + ' (0 rows)'); continue; }
    for (const { sym, name } of parsed) {
      const yahoo = sym + '.NS';
      if (!inBySym.has(yahoo)) inBySym.set(yahoo, [yahoo, name, 'NSE', 'INR', 'equity']);
    }
  }
  if (!inBySym.size) failedSources.push('NSE archive lists (0 rows)');

  const globalBySym = new Map();
  for (const [ticker, name, exchangeLabel] of curated.equities || []) {
    const sym = String(ticker).toUpperCase();
    if (sym && !usBySym.has(sym) && !inBySym.has(sym) && !globalBySym.has(sym)) {
      globalBySym.set(sym, [sym, name, exchangeLabel || 'GLOBAL', 'USD', 'equity']);
    }
  }
  for (const [sym, name, exchangeLabel, region] of curated.indices || []) {
    const cur = ['^NSEI', '^BSESN', '^NSEBANK', '^CNXIT', '^NSMIDCP', '^INDIAVIX'].includes(sym) ? 'INR' : '';
    if (!globalBySym.has(sym)) globalBySym.set(sym, [sym, name, exchangeLabel || (region === 'India' ? 'NSE' : 'Index'), cur, 'index']);
  }
  for (const [sym, name, exchangeLabel] of curated.etfs || []) {
    if (!globalBySym.has(sym)) globalBySym.set(sym, [sym, name, exchangeLabel || '', sym.endsWith('.NS') ? 'INR' : 'USD', 'etf']);
  }

  const sortRows = (m) => [...m.values()].sort((a, b) => a[0].localeCompare(b[0]));
  const chunks = {
    US: { rows: sortRows(usBySym) },
    IN: { rows: sortRows(inBySym) },
    GLOBAL: { rows: sortRows(globalBySym) },
  };
  const manifest = {
    generatedAt: new Date().toISOString(),
    sources: ['SEC company_tickers.json', 'NSE archive index lists (nsearchives.nseindia.com)', 'Curated majors/indices/ETFs (build-universe.mjs)'],
    counts: { US: chunks.US.rows.length, IN: chunks.IN.rows.length, GLOBAL: chunks.GLOBAL.rows.length },
    failedSources,
  };
  return { chunks, manifest };
}

async function fetchText(url, ua) {
  const r = await fetch(url, { headers: { 'user-agent': ua, accept: '*/*' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

async function main() {
  loadEnv();
  const dry = process.argv.includes('--dry');
  const failedSources = [];
  let sec = [];
  try {
    const j = JSON.parse(await fetchText(SEC_URL, SEC_UA));
    sec = Object.values(j);
  } catch (e) { failedSources.push('SEC company_tickers (' + e.message + ')'); }

  const nseCsvs = [];
  for (const file of NSE_LISTS) {
    try { nseCsvs.push({ file, text: await fetchText(NSE_BASE + file, BROWSER_UA) }); }
    catch (e) { failedSources.push('NSE ' + file + ' (' + e.message + ')'); }
  }

  const { chunks, manifest } = buildDirectory({
    sec, nseCsvs,
    curated: {
      equities: GLOBAL_EQUITIES.map(([t, n, x]) => [t, n, x]),
      indices: INDICES.map(([s, n, x, r]) => [s, n, x, r]),
      etfs: ETFS.map(([s, n, x]) => [s, n, x]),
    },
  });
  manifest.failedSources = [...new Set([...manifest.failedSources, ...failedSources])];

  const short = Object.entries(FLOORS).filter(([k, min]) => manifest.counts[k] < min);
  console.log('counts', JSON.stringify(manifest.counts), 'failedSources', JSON.stringify(manifest.failedSources));
  if (short.length) {
    console.error('FLOOR FAIL ' + short.map(([k, min]) => k + ' ' + manifest.counts[k] + '<' + min).join(', ') + ' — publishing nothing');
    process.exit(1);
  }
  if (dry) { console.log('dry run: floors pass, nothing published'); return; }

  const now = new Date().toISOString();
  for (const [name, chunk] of Object.entries(chunks)) {
    const body = Buffer.from(JSON.stringify({ as_of: now, source: 'SaralHelp symbol directory (SEC/NSE/curated, see manifest)', chunk: name, rows: chunk.rows }));
    await putR2Object({ key: 'media/site/data/symbols/' + name + '.json', body, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=86400' });
    console.log('published symbols/' + name + '.json', body.length, 'bytes,', chunk.rows.length, 'rows');
  }
  const manBody = Buffer.from(JSON.stringify(manifest));
  await putR2Object({ key: 'media/site/data/symbols/manifest.json', body: manBody, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=86400' });
  console.log('published symbols/manifest.json', manBody.length, 'bytes');
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('build-all-symbols.mjs')) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
