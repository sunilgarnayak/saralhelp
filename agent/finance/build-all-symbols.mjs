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
/* Optional chunks publish only when they clear their floor; otherwise the previous R2 file
   stays live and the manifest says so (skipped[]). BSE's public CSV refused this host when
   probed 2026-12-25 (406/404/403) — the weekly GitHub run may still land it. */
const MIN_PUBLISH = { BSE: 2000, WORLD: 300 };
const BSE_URLS = [
  'https://www.bseindia.com/xml-data/corpfiling/Appendix/Equities.csv.php',
  'https://www.bseindia.com/xml-data/corpfiling/Appendix/Equities.csv',
];
const WIKI_UA = 'SaralHelp/1.0 (https://saralhelp.com; research@saralhelp.com)'; // descriptive UA per Wikimedia robot policy
export const WIKI_PAGES = [
  { title: 'FTSE_100_Index', suffix: '.L', exchange: 'LSE', currency: 'GBP', tickerRe: /^[A-Z][A-Z0-9]{0,5}$/, min: 80 },
  { title: 'DAX', suffix: '.DE', exchange: 'XETRA', currency: 'EUR', tickerRe: /^[A-Z][A-Z0-9]{1,5}$/, min: 30 },
  { title: 'CAC_40', suffix: '.PA', exchange: 'Euronext Paris', currency: 'EUR', tickerRe: /^[A-Z][A-Z0-9]{0,5}$/, min: 30 },
  { title: 'Nikkei_225', suffix: '.T', exchange: 'TSE', currency: 'JPY', tickerRe: /^\d{4}$/, min: 180 },
  { title: 'Hang_Seng_Index', suffix: '.HK', exchange: 'HKEX', currency: 'HKD', tickerRe: /^\d{1,5}$/, pad4: true, min: 60 },
  { title: 'S%26P%2FASX_200', suffix: '.AX', exchange: 'ASX', currency: 'AUD', tickerRe: /^[A-Z]{3,4}$/, min: 150 },
  { title: 'S%26P%2FTSX_60', suffix: '.TO', exchange: 'TSX', currency: 'CAD', tickerRe: /^[A-Z]{1,6}(\.[A-Z])?$/, min: 50 },
  { title: 'IBEX_35', suffix: '.MC', exchange: 'BME', currency: 'EUR', tickerRe: /^[A-Z]{3,5}$/, min: 25 },
  { title: 'Swiss_Market_Index', suffix: '.SW', exchange: 'SIX', currency: 'CHF', tickerRe: /^[A-Z]{3,5}$/, min: 15 },
];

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

function parseCsvRows(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const s = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some((x) => x.trim() !== '')) rows.push(row); }
  return rows;
}

/** BSE scrip master CSV -> [{code, name, isin}] by header name (code/name columns vary by vintage). */
export function parseBseCsv(text) {
  const rows = parseCsvRows(text);
  if (!rows.length) return [];
  const header = rows.shift().map((h) => String(h).trim().toLowerCase());
  const ix = (k) => header.findIndex((h) => h.includes(k));
  const iCode = ix('scrip code');
  const iName = Math.max(ix('issuer'), ix('scrip name'), ix('company name'), ix('name'));
  const iIsin = ix('isin');
  const out = [];
  for (const r of rows) {
    const code = String(r[iCode >= 0 ? iCode : 0] || '').trim();
    const name = String(r[iName >= 0 ? iName : 1] || '').trim();
    if (!/^\d{3,7}$/.test(code) || !name) continue;
    out.push({ code, name, isin: iIsin >= 0 ? (String(r[iIsin] || '').trim() || null) : null });
  }
  return out;
}

/** Constituent rows from a Wikipedia index page's wikitext table: company = first wikilink
    cell in the row, ticker = first plain cell after it matching the market's ticker pattern. */
export function extractWikiRows(text, { tickerRe, pad4 = false } = {}) {
  const skip = new Set(['TICKER', 'SYMBOL', 'CODE', 'ISIN', 'COMPANY', 'NAME', 'INDEX']);
  const out = [], seen = new Set();
  for (const chunk of String(text || '').split(/\n\|-/)) {
    const cells = chunk.split(/\|\||\n\|/).map((c) => c
      .replace(/<ref[^>]*?(?:\/>|>.*?<\/ref>)/g, '')
      .replace(/\{\{[^{}]*\}\}/g, '')
      .trim()).filter(Boolean);
    let name = null, nameIdx = -1;
    for (let i = 0; i < cells.length; i++) {
      const m = cells[i].match(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/);
      if (m) { name = m[1].trim(); nameIdx = i; break; }
    }
    if (!name || nameIdx < 0) continue;
    let ticker = null;
    for (let i = nameIdx + 1; i < cells.length; i++) {
      const t = cells[i].toUpperCase().replace(/\s+/g, '');
      if (skip.has(t)) continue;
      if (tickerRe.test(t)) { ticker = t; break; }
    }
    if (!ticker || seen.has(ticker)) continue;
    seen.add(ticker);
    out.push({ ticker: pad4 ? ticker.padStart(4, '0') : ticker, name });
  }
  return out;
}

function decodeEntities(s) {
  return String(s)
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
}

/** Constituent rows from rendered Wikipedia HTML tables (and Nikkei-style <li> lists).
    Ticker may sit before or after the name cell and may already carry the Yahoo suffix
    (DAX/CAC/IBEX pages print SAP.DE / MC.PA / SAN.MC). Company name = longest link text
    in the row (the ticker cell is often a link too, but short). */
export function extractHtmlRows(html, { tickerRe, suffix = '', pad4 = false } = {}) {
  const skip = new Set(['TICKER', 'SYMBOL', 'CODE', 'ISIN', 'COMPANY', 'NAME', 'INDEX']);
  const out = [], seen = new Set();
  const strip = (h) => decodeEntities(String(h).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const suf = String(suffix || '').toUpperCase();
  const hik = (t) => {
    let b = String(t || '').toUpperCase().replace(/\s+/g, '');
    if (suf && b.endsWith(suf)) b = b.slice(0, -suf.length);
    return b;
  };
  const push = (ticker, name) => {
    if (!ticker || !name || seen.has(ticker)) return;
    seen.add(ticker);
    out.push({ ticker: pad4 ? ticker.padStart(4, '0') : ticker, name });
  };

  for (const rh of String(html || '').match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const cellHtml = [...rh.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (cellHtml.length < 2) continue;
    const cells = cellHtml.map(strip);
    /* signal order: (0) cell literally carrying the Yahoo suffix (AC.PA, SAN.MC) —
       strongest; (1) plain matching cells; (2) linked matching cells. A short company
       name ("Accor") or sector word ("Hotels") must not shadow the real ticker cell. */
    let ticker = null;
    const passes = [
      (c) => { const u = c.toUpperCase().replace(/\s+/g, ''); return suf && u.endsWith(suf) && tickerRe.test(u.slice(0, -suf.length)); },
      (c, linked) => !linked && !skip.has(hik(c)) && tickerRe.test(hik(c)),
      (c, linked) => linked && !skip.has(hik(c)) && tickerRe.test(hik(c)),
    ];
    for (const testCell of passes) {
      for (let i = 0; i < cells.length; i++) {
        if (testCell(cells[i], /<a[\s>]/.test(cellHtml[i]))) { ticker = hik(cells[i]); break; }
      }
      if (ticker) break;
    }
    if (!ticker) continue;
    const links = [...rh.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g)].map((m) => strip(m[1])).filter(Boolean);
    let name = null;
    const named = links.filter((t) => /[A-Za-z]/.test(t) && t.length >= 3 && hik(t) !== ticker);
    if (named.length) name = named.reduce((a, b) => (b.length > a.length ? b : a));
    else {
      const any = links.find((t) => /[A-Za-z]/.test(t) && t.length >= 2 && hik(t) !== ticker);
      if (any) name = any;
    }
    if (!name) continue;
    push(ticker, name);
  }

  // Nikkei-style lists: <li>Company Corp. (TYO: 7203)</li>
  for (const lh of String(html || '').match(/<li[\s\S]*?<\/li>/g) || []) {
    const text = strip(lh);
    const m = text.match(/\(\s*(?:[A-Z]{2,5})\s*:\s*(\d{4})\s*\)/);
    if (!m || !tickerRe.test(m[1])) continue;
    const name = text.slice(0, text.indexOf('(')).trim();
    if (name) push(m[1], name);
  }
  return out;
}

export function buildDirectory({ sec = [], nseCsvs = [], curated = { equities: [], indices: [], etfs: [] }, bse = [], world = [] } = {}) {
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

  const bseBySym = new Map();
  for (const { code, name } of bse) {
    const sym = code + '.BO';
    if (name && !bseBySym.has(sym)) bseBySym.set(sym, [sym, name, 'BSE', 'INR', 'equity']);
  }
  const worldBySym = new Map();
  for (const w of world) {
    if (w.sym && w.name && !usBySym.has(w.sym) && !inBySym.has(w.sym) && !globalBySym.has(w.sym) && !worldBySym.has(w.sym)) {
      worldBySym.set(w.sym, [w.sym, w.name, w.exchange || 'GLOBAL', w.currency || '', 'equity']);
    }
  }

  const sortRows = (m) => [...m.values()].sort((a, b) => a[0].localeCompare(b[0]));
  const chunks = {
    US: { rows: sortRows(usBySym) },
    IN: { rows: sortRows(inBySym) },
    BSE: { rows: sortRows(bseBySym) },
    GLOBAL: { rows: sortRows(globalBySym) },
    WORLD: { rows: sortRows(worldBySym) },
  };
  const manifest = {
    generatedAt: new Date().toISOString(),
    sources: ['SEC company_tickers.json', 'NSE archive index lists (nsearchives.nseindia.com)', 'BSE scrip master CSV (when BSE serves it)', 'Wikipedia index constituent tables (FTSE/DAX/CAC/Nikkei/HSI/ASX/TSX/IBEX/SMI, Yahoo-sample-verified)', 'Curated majors/indices/ETFs (build-universe.mjs)'],
    counts: { US: chunks.US.rows.length, IN: chunks.IN.rows.length, BSE: chunks.BSE.rows.length, GLOBAL: chunks.GLOBAL.rows.length, WORLD: chunks.WORLD.rows.length },
    failedSources,
  };
  return { chunks, manifest };
}

async function fetchText(url, ua, extra = {}) {
  const r = await fetch(url, { headers: { 'user-agent': ua, accept: '*/*', ...extra }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

/* A Wikipedia-extracted ticker is only wired when Yahoo actually serves candles for it:
   sample the first two rows of each page; a page whose samples are both dead is dropped. */
async function yahooAnswers(sym) {
  try {
    const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?range=5d&interval=1d', { headers: { 'user-agent': BROWSER_UA }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return false;
    const j = await r.json();
    const o = j && j.chart && j.chart.result && j.chart.result[0];
    return !!(o && o.timestamp && o.timestamp.length);
  } catch (e) { return false; }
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

  let bse = [];
  for (const u of BSE_URLS) {
    try {
      const parsed = parseBseCsv(await fetchText(u, BROWSER_UA, { referer: 'https://www.bseindia.com/' }));
      if (parsed.length >= MIN_PUBLISH.BSE) { bse = parsed; break; }
      failedSources.push('BSE ' + u.split('/').pop() + ' (' + parsed.length + ' rows < ' + MIN_PUBLISH.BSE + ')');
    } catch (e) { failedSources.push('BSE ' + u.split('/').pop() + ' (' + e.message + ')'); }
  }

  const world = [];
  for (const p of WIKI_PAGES) {
    try {
      let rows = extractHtmlRows(await fetchText('https://en.wikipedia.org/wiki/' + p.title, WIKI_UA), p);
      if (rows.length < p.min) {
        const j = JSON.parse(await fetchText('https://en.wikipedia.org/w/api.php?action=parse&page=' + p.title + '&prop=wikitext&format=json&formatversion=2', WIKI_UA));
        const text = j && j.parse && j.parse.wikitext;
        if (text) {
          const wikiRows = extractWikiRows(text, p);
          if (wikiRows.length > rows.length) rows = wikiRows;
        }
      }
      if (rows.length < p.min) { failedSources.push('Wikipedia ' + p.title + ' (' + rows.length + ' rows < ' + p.min + ')'); continue; }
      let alive = 0;
      for (const r of rows.slice(0, 2)) if (await yahooAnswers(r.ticker + p.suffix)) alive++;
      if (!alive) { failedSources.push('Wikipedia ' + p.title + ' (Yahoo sample dead)'); continue; }
      for (const r of rows) world.push({ sym: r.ticker + p.suffix, name: r.name, exchange: p.exchange, currency: p.currency });
    } catch (e) { failedSources.push('Wikipedia ' + p.title + ' (' + e.message + ')'); }
  }

  const { chunks, manifest } = buildDirectory({
    sec, nseCsvs, bse, world,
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
  manifest.skipped = [];
  for (const [name, chunk] of Object.entries(chunks)) {
    if (MIN_PUBLISH[name] && chunk.rows.length < MIN_PUBLISH[name]) {
      manifest.skipped.push(name + ' (' + chunk.rows.length + ' rows < ' + MIN_PUBLISH[name] + ', previous R2 file kept)');
      console.log('skipping symbols/' + name + '.json — previous file kept (' + manifest.skipped[manifest.skipped.length - 1] + ')');
      continue;
    }
    const body = Buffer.from(JSON.stringify({ as_of: now, source: 'SaralHelp symbol directory (SEC/NSE/BSE/Wikipedia/curated, see manifest)', chunk: name, rows: chunk.rows }));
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
