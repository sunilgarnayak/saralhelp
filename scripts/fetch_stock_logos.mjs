// Real company marks for the Markets cards + chart legends (Top gainers / Top losers, stock charts).
// Self-hosts logos on R2 at media/site/stock-logos/<SYM>.<ext> and writes a compact manifest at
// media/site/stock-logos/manifest.v1.json (logos: exts by NSE symbol; names: normalised company /
// index name -> symbol) so the browser does not have to guess tickers from company names.
//
// Source: Screener.in company pages expose each NSE company's 96x96 logo webp thumbnail
// (cdn-media.screener.in/company-logos/thumbnails/<hash>.webp); those are downloaded and uploaded
// to R2. The 39 marks already uploaded earlier (Google favicons / DuckDuckGo / iowen) stay as a
// fallback when Screener has no page or no logo. Nothing is generated: a symbol with no real mark
// is simply absent from the manifest and the frontend falls back to a ticker monogram.
// Run: node scripts/fetch_stock_logos.mjs
import fs from 'node:fs';
import { putR2Object } from '../agent/lib/r2.mjs';
import { loadEnv } from '../agent/lib/env.mjs';
loadEnv();

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BASE = 'https://saralhelp.com/media/site/';
const LOGO_KEY = (sym, ext) => 'media/site/stock-logos/' + encodeURIComponent(sym).replace(/%2F/gi, '_') + '.' + ext;

// Marks already on R2 from the first pass (kept as fallback if Screener misses a symbol).
const EXISTING = {
  ADANIENT: 'png', ADANIPORTS: 'png', BAJAJFINSV: 'png', BAJFINANCE: 'png', BEL: 'png', BHARTIARTL: 'png', BSE: 'png', COALINDIA: 'png', DRREDDY: 'png', ETERNAL: 'png',
  HCLTECH: 'jpg', HDFCLIFE: 'png', HINDUNILVR: 'png', ICICIBANK: 'png', INDIGO: 'jpg', INFY: 'png', JSWSTEEL: 'png', 'M&M': 'png', MAXHEALTH: 'png', NESTLEIND: 'jpg', NTPC: 'png', POWERGRID: 'jpg',
  SBILIFE: 'jpg', SHRIRAMFIN: 'png', SUNPHARMA: 'png', TATACONSUM: 'png', TATASTEEL: 'png', TCS: 'png', TECHM: 'png', TITAN: 'png', ULTRACEMCO: 'jpg',
  DIXON: 'png', POLYCAB: 'png', VOLTAS: 'png', CROMPTON: 'png', DMART: 'png', HAVELLS: 'png', BLUESTARCO: 'png', PAGEIND: 'png',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, t = 15000) {
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*', 'accept-language': 'en-IN,en;q=0.9' }, signal: AbortSignal.timeout(t), redirect: 'follow' });
      if (r.status === 429 || r.status >= 500) { await sleep(1200 * (a + 1)); continue; }
      if (!r.ok) return { s: r.status, body: null, url: r.url };
      return { s: r.status, body: Buffer.from(await r.arrayBuffer()), url: r.url, ct: (r.headers.get('content-type') || '').split(';')[0] };
    } catch (e) { await sleep(800 * (a + 1)); }
  }
  return { s: 0, body: null };
}
const webpOk = (b) => b && b.length > 20 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP';
const pngOk = (b) => b && b.length > 24 && b[0] === 0x89 && b[1] === 0x50;
const jpgOk = (b) => b && b.length > 10 && b[0] === 0xFF && b[1] === 0xD8;

async function screenerLogo(sym) {
  const page = await get('https://www.screener.in/company/' + encodeURIComponent(sym) + '/');
  if (page.s !== 200 || !page.body) return null;
  const html = page.body.toString('utf8');
  const m = html.match(/https:\/\/cdn-media\.screener\.in\/company-logos\/thumbnails\/([a-z0-9]+)\.(webp|png|jpg)/i);
  if (!m) return null;
  const ext = m[2].toLowerCase();
  const img = await get('https://cdn-media.screener.in/company-logos/thumbnails/' + m[1] + '.' + ext, 15000);
  if (img.s !== 200 || !img.body) return null;
  const ok = (ext === 'webp' && webpOk(img.body)) || (ext === 'png' && pngOk(img.body)) || (ext === 'jpg' && jpgOk(img.body));
  if (!ok) return null;
  return { ext, body: img.body };
}

function normName(s) {
  return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\b(limited|ltd|plc|inc|incorporated|corporation|corp|company|co)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

const universe = JSON.parse(fs.readFileSync(new URL('../data/finance/universe.v1.json', import.meta.url), 'utf8'));
const items = universe.items || [];
const nse = items.filter((x) => /\.NS$/i.test(x.symbol || ''));
console.log('universe', items.length, 'NSE symbols', nse.length);

const logos = Object.assign({}, EXISTING);
const names = {};
function addName(name, sym) { const n = normName(name); if (n) names[n] = sym; }
items.forEach((it) => {
  const sym = String(it.symbol || '').replace(/\.NS$/i, '');
  if (!sym) return;
  if (it.ticker) { addName(it.ticker, sym); names[String(it.ticker).toLowerCase()] = sym; }
  if (/\.NS$/i.test(it.symbol)) addName(it.name, sym);
  (it.aliases || []).forEach((al) => addName(al, sym));
});
// Exact row names used by the movers lists (members.json) and index names (movers.json)
for (const key of ['data/chart/members.json', 'data/chart/movers.json']) {
  for (let a = 0; a < 3; a++) {
    const r = await get(BASE + key + '?t=' + Date.now(), 15000);
    if (r.s !== 200 || !r.body) { await sleep(1000); continue; }
    try {
      const j = JSON.parse(r.body.toString('utf8'));
      if (key.endsWith('members.json') && j.indices) {
        Object.keys(j.indices).forEach((idx) => ((j.indices[idx] && j.indices[idx].members) || []).forEach((m) => { if (m && m.sym) addName(m.name, String(m.sym).replace(/\.NS$/i, '')); }));
      }
      if (key.endsWith('movers.json') && Array.isArray(j.movers)) j.movers.forEach((m) => { if (m && m.sym) addName(m.name, m.sym); });
    } catch (e) { console.log('parse fail', key, e.message.slice(0, 40)); }
    break;
  }
}

const report = { fetched: 0, skipped: [], failed: [] };
const queue = nse.slice();
async function worker(id) {
  while (queue.length) {
    const it = queue.shift();
    const sym = String(it.symbol).replace(/\.NS$/i, '');
    try {
      const got = await screenerLogo(sym);
      if (!got) { report.skipped.push(sym); console.log('w' + id, 'skip', sym); await sleep(180); continue; }
      await putR2Object({ key: LOGO_KEY(sym, got.ext), body: got.body, contentType: got.ext === 'webp' ? 'image/webp' : got.ext === 'png' ? 'image/png' : 'image/jpeg', cacheControl: 'public, max-age=31536000, immutable' });
      logos[sym] = got.ext; report.fetched++;
      if (report.fetched % 25 === 0) console.log('progress fetched', report.fetched, 'queued', queue.length, 'last', sym, got.ext, got.body.length);
      await sleep(170);
    } catch (e) { report.failed.push([sym, String(e.message || e).slice(0, 60)]); console.log('w' + id, 'ERR', sym, String(e.message || e).slice(0, 60)); await sleep(300); }
  }
}
await Promise.all([1, 2, 3, 4].map(worker));

const manifest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  source: 'Screener.in company logo thumbnails (96x96 webp) + earlier Google/DuckDuckGo marks',
  count: Object.keys(logos).length,
  logos,
  names,
};
const mkey = 'media/site/stock-logos/manifest.v1.json';
await putR2Object({ key: mkey, body: Buffer.from(JSON.stringify(manifest)), contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=31536000, immutable' });
// keep a repo copy for reference/tests
fs.writeFileSync(new URL('../data/finance/stock-logos.v2.json', import.meta.url), JSON.stringify({ version: 1, generatedAt: manifest.generatedAt, source: manifest.source, count: manifest.count, logos, namesCount: Object.keys(names).length }));
console.log(JSON.stringify({ fetched: report.fetched, totalLogos: manifest.count, names: Object.keys(names).length, skipped: report.skipped.length, failed: report.failed.length }));
console.log('skipped sample', report.skipped.slice(0, 20).join(','), 'failed', JSON.stringify(report.failed.slice(0, 5)));
