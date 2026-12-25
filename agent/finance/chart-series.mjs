// Publishes OHLC candle series for the world's major indices to R2, one file per timeframe.
// Run by .github/workflows/finance-refresh.yml (every 30 min) or manually: node agent/finance/chart-series.mjs
// The browser reads these files directly; no third-party chart licence, no API key, no per-user quota.
import { putR2Object } from '../lib/r2.mjs';
import { loadEnv } from '../lib/env.mjs';
loadEnv();

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
/* Every symbol below was verified to return candles from Yahoo's chart API. Grouped for the picker. */
const WORLD = {
  India: [['^NSEI', 'NIFTY 50'], ['^BSESN', 'Sensex'], ['^NSEBANK', 'Bank NIFTY'], ['^CNXIT', 'NIFTY IT'],
    ['^NSMIDCP', 'NIFTY Next 50'], ['^CNXSC', 'NIFTY Smallcap 100'], ['^INDIAVIX', 'India VIX']],
  'Asia-Pacific': [['^N225', 'Nikkei 225'], ['^HSI', 'Hang Seng'], ['000001.SS', 'SSE Composite'], ['399001.SZ', 'Shenzhen Component'],
    ['^KS11', 'KOSPI'], ['^TWII', 'TAIEX'], ['^AXJO', 'ASX 200'], ['^NZ50', 'NZX 50'], ['^JKSE', 'IDX Composite'],
    ['^KLSE', 'FTSE Bursa KLCI'], ['^STI', 'Straits Times'], ['^SET.BK', 'SET Thailand']],
  Europe: [['^FTSE', 'FTSE 100'], ['^GDAXI', 'DAX'], ['^FCHI', 'CAC 40'], ['^STOXX50E', 'EURO STOXX 50'], ['^SSMI', 'SMI'],
    ['^IBEX', 'IBEX 35'], ['FTSEMIB.MI', 'FTSE MIB'], ['^OMX', 'OMX Stockholm 30'], ['^OMXH25', 'OMX Helsinki 25'],
    ['^ATX', 'ATX Vienna'], ['^BFX', 'BEL 20'], ['^AEX', 'AEX Amsterdam'], ['^OMXT', 'OMX Tallinn']],
  Americas: [['^GSPC', 'S&P 500'], ['^DJI', 'Dow Jones'], ['^IXIC', 'Nasdaq Composite'], ['^RUT', 'Russell 2000'],
    ['^GSPTSE', 'TSX Composite'], ['^BVSP', 'IBOVESPA'], ['^MXX', 'IPC Mexico']],
  'Africa & Middle East': [['^TA125.TA', 'TA-125 Tel Aviv'], ['^CASE30', 'EGX 30 Cairo'], ['^TASI.SR', 'Tadawul Saudi']]
};
const GROUPS = [['1d', '5m'], ['5d', '30m'], ['1mo', '1d'], ['1y', '1d'], ['5y', '1wk'], ['max', '1mo']];
const MAX_BARS = 620;

async function chart(sym, range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${interval}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) { if (r.status === 404) return null; throw new Error('HTTP ' + r.status); }
      const j = await r.json();
      const one = j?.chart?.result?.[0];
      if (!one?.timestamp?.length) return null;
      const q = one.indicators?.quote?.[0] || {};
      const bars = [];
      one.timestamp.forEach((ts, i) => {
        const c = q.close?.[i], o = q.open?.[i];
        if (c == null || o == null) return; // Yahoo pads holidays with nulls
        const h = q.high?.[i] ?? Math.max(o, c), l = q.low?.[i] ?? Math.min(o, c);
        bars.push([ts, +o.toFixed(4), +h.toFixed(4), +l.toFixed(4), +c.toFixed(4), Math.round(q.volume?.[i] || 0)]);
      });
      if (!bars.length) return null;
      return {
        name: one.meta?.shortName || sym,
        currency: one.meta?.currency || '',
        exchange: one.meta?.fullExchangeName || one.meta?.exchangeName || '',
        close: one.meta?.regularMarketPrice ?? bars[bars.length - 1][4],
        bars: bars.slice(-MAX_BARS)
      };
    } catch (e) {
      if (attempt === 2) { console.error(`  ${sym} ${range}/${interval}: ${e.message}`); return null; }
      await new Promise((res) => setTimeout(res, 900 * (attempt + 1)));
    }
  }
  return null;
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }));
  return out;
}

const symbols = Object.entries(WORLD).flatMap(([region, list]) => list.map(([sym, name]) => ({ region, sym, name })));

const res = { ok: true, files: [], missing: [] };
for (const [range, interval] of GROUPS) {
  const series = {};
  const labels = {};
  let missing = 0;
  await pool(symbols, 6, async (s) => {
    const d = await chart(s.sym, range, interval);
    if (!d) { missing++; return; }
    series[s.sym] = { name: s.name, region: s.region, currency: d.currency, exchange: d.exchange, close: d.close, bars: d.bars };
    labels[s.sym] = s.name;
  });
  const payload = { as_of: new Date().toISOString(), source: 'Yahoo Finance chart API, published by SaralHelp', range, interval, series };
  const key = `media/site/data/chart/${range}-${interval}.json`;
  const body = Buffer.from(JSON.stringify(payload));
  await putR2Object({
    key, body, contentType: 'application/json; charset=utf-8',
    cacheControl: interval.endsWith('m') ? 'public, max-age=300' : 'public, max-age=1800'
  });
  res.files.push({ key, symbols: Object.keys(series).length, missing, bytes: body.length });
  if (missing) res.missing.push(`${range}/${interval}: ${missing}`);
}
console.log(JSON.stringify(res, null, 1));
