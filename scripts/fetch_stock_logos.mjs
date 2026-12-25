// Downloads real company marks for the NIFTY 50 constituents shown in the Markets Top Gainers / Top Losers
// fan cards and self-hosts them on R2 at media/site/stock-logos/<SYM>.png (R2 needs no CORS header for
// <img>). Source per company: Google's faviconV2 service (sz=128), the same real-mark source already used
// by bank-logo.js. Marks that come back as the generic 16x16 globe or a 1x1 pixel are skipped, so the
// frontend falls back to the live remote icon and finally to a ticker monogram.
// Run: node scripts/fetch_stock_logos.mjs
import { putR2Object } from '../agent/lib/r2.mjs';
import { loadEnv } from '../agent/lib/env.mjs';
loadEnv();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const MEMBERS_URL = 'https://saralhelp.com/media/site/data/chart/members.json';
// Company homepage domains for the NIFTY 50 members (2026-12 list). Missing entries are skipped here
// and still resolve through the live Google fallback in mk-movers.js.
const DOMAINS = {
  DIXON: 'dixoninfo.com', POLYCAB: 'polycab.com', VOLTAS: 'voltas.com', CROMPTON: 'crompton.co.in', DMART: 'dmartindia.com', HAVELLS: 'havells.com', BLUESTARCO: 'bluestarindia.com', PAGEIND: 'jockeyindia.com',
  ADANIENT: 'adanienterprises.com', ADANIPORTS: 'adaniports.com', APOLLOHOSP: 'apollohospitals.com', ASIANPAINT: 'asianpaints.com',
  AXISBANK: 'axisbank.com', 'BAJAJ-AUTO': 'bajajauto.com', BAJFINANCE: 'bajajfinserv.in', BAJAJFINSV: 'bajajfinserv.in',
  BEL: 'bel-india.in', BHARTIARTL: 'airtel.in', BSE: 'bseindia.com', CIPLA: 'cipla.com', COALINDIA: 'coalindia.in',
  DRREDDY: 'drreddys.com', EICHERMOT: 'eichermotors.com', ETERNAL: 'eternal.com', GRASIM: 'grasimindustries.com',
  HCLTECH: 'hcltech.com', HDFCBANK: 'hdfcbank.com', HDFCLIFE: 'hdfclife.com', HINDALCO: 'hindalco.com', HINDUNILVR: 'hul.co.in',
  ICICIBANK: 'icicibank.com', INFY: 'infosys.com', INDIGO: 'goindigo.in', ITC: 'itcportal.com', JIOFIN: 'jiofinancialservices.com',
  JSWSTEEL: 'jsw.in', KOTAKBANK: 'kotak.com', LT: 'larsentoubro.com', 'M&M': 'mahindra.com', MARUTI: 'marutisuzuki.com',
  MAXHEALTH: 'maxhealthcare.in', NESTLEIND: 'nestle.in', NTPC: 'ntpc.co.in', ONGC: 'ongcindia.com', POWERGRID: 'powergrid.in',
  RELIANCE: 'ril.com', SBILIFE: 'sbilife.co.in', SHRIRAMFIN: 'shriramfinance.in', SBIN: 'sbi.co.in', SUNPHARMA: 'sunpharma.com',
  TCS: 'tcs.com', TATACONSUM: 'tataconsumer.com', TMPV: 'tatamotors.com', TATASTEEL: 'tatasteel.com', TECHM: 'techmahindra.com',
  TITAN: 'titancompany.in', TRENT: 'trentlimited.com', ULTRACEMCO: 'ultratechcement.com',
};
// Alternate origins to probe the company's own logo: Google faviconV2 (128px), DuckDuckGo icon service (ICO),
// iowen (PNG). We take the largest real mark among them; <=16px is Google's generic globe, so it is rejected
// and the company is retried with a couple of common homepage hosts.
const SOURCES = [
  (d) => 'https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://' + encodeURIComponent(d) + '&size=128',
  (d) => 'https://icons.duckduckgo.com/ip3/' + encodeURIComponent(d) + '.ico',
  (d) => 'https://api.iowen.cn/favicon/' + encodeURIComponent(d) + '.png',
];
const HOSTS = (d) => [d, d.startsWith('www.') ? d.slice(4) : 'www.' + d];
const icoSize = (b) => (b.length > 24 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) ? b.readUInt8(6) + 'x' + b.readUInt8(7) : null;
const imgInfo = (b) => {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return { fmt: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  const ico = icoSize(b); if (ico) { const [w, h] = ico.split('x').map(Number); return { fmt: 'ico', w, h }; }
  if (b.length > 10 && b[0] === 0xFF && b[1] === 0xD8) return { fmt: 'jpg', w: 48, h: 48 };
  if (b.length > 10 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') {
    const vp8x = b.slice(12, 16).toString() === 'VP8X';
    return vp8x ? { fmt: 'webp', w: 1 + (b[24] | b[25] << 8 | b[26] << 16), h: 1 + (b[27] | b[28] << 8 | b[29] << 16) } : { fmt: 'webp', w: 32, h: 32 };
  }
  return null;
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function fetchBuf(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'image/*' }, signal: AbortSignal.timeout(15000), redirect: 'follow' });
      if (r.status === 429 || r.status >= 500) { await sleep(1200 * (attempt + 1)); continue; }
      if (!r.ok) return null;
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (/html|json|text/.test(ct)) return null;
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { await sleep(900 * (attempt + 1)); }
  }
  return null;
}
async function grab(sym, domain) {
  let best = null;
  for (const host of HOSTS(domain)) {
    for (const mk of SOURCES) {
      const buf = await fetchBuf(mk(host));
      if (!buf) continue;
      const info = imgInfo(buf);
      if (!info || info.w <= 16 || info.h <= 16) continue;
      // score: square-ness and size; prefer png/webp for transparency
      const score = Math.min(info.w, info.h) * (info.fmt === 'ico' ? 0.9 : 1);
      if (!best || score > best.score) best = { buf, info, score, host };
      await sleep(120);
    }
  }
  return best;
}
const mem = await (await fetch(MEMBERS_URL + '?t=' + Date.now(), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) })).json();
const syms = (mem.indices && mem.indices['^NSEI'] && mem.indices['^NSEI'].members || []).map(m => m.sym);
const todo = syms.filter(s => DOMAINS[s]);
console.log('members', syms.length, 'with domains', todo.length);
const report = { uploaded: [], skipped: [] };
for (const sym of todo) {
  const g = await grab(sym, DOMAINS[sym]);
  if (!g) { report.skipped.push([sym, 'no mark']); console.log('skip', sym, 'no mark'); continue; }
  const ext = g.info.fmt === 'jpg' ? 'jpg' : g.info.fmt === 'webp' ? 'webp' : g.info.fmt === 'ico' ? 'ico' : 'png';
  const key = 'media/site/stock-logos/' + encodeURIComponent(sym).replace(/%2F/gi, '_') + '.' + ext;
  const ct = ext === 'jpg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : ext === 'ico' ? 'image/x-icon' : 'image/png';
  await putR2Object({ key, body: g.buf, contentType: ct, cacheControl: 'public, max-age=2592000' });
  report.uploaded.push([sym, ext, g.buf.length, g.info.w + 'x' + g.info.h, g.host]);
  console.log('ok', sym, ext, g.buf.length, g.info.w + 'x' + g.info.h, g.host);
}
console.log(JSON.stringify({ uploaded: report.uploaded.length, skipped: report.skipped }));
