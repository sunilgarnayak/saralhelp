// Publishes OHLC candle series for the world's major indices to R2, one file per timeframe.
// Run by .github/workflows/finance-refresh.yml (history, every 30 min),
// .github/workflows/finance-chart-intraday.yml (1m/5m, every 5 min) and
// .github/workflows/finance-chart-hourly.yml (expanded indices' 60m, hourly), or manually:
//   node agent/finance/chart-series.mjs            all groups
//   node agent/finance/chart-series.mjs intraday   core 42, 1m + 5m only
//   node agent/finance/chart-series.mjs history    aggregates (all) + core 15m/60m (also movers + indices.json)
//   node agent/finance/chart-series.mjs hourly     expanded indices' 60m per-index only
// The browser reads these files directly; no third-party chart licence, no API key, no per-user quota.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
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
/* Expansion candidates (2026-12-25, all-symbols wiring): every symbol here is verified by a live
   chart call below and dropped (logged) when Yahoo does not serve it — the published set is
   whatever answers, never this wish list. CORE_SYMS is the original 42: they keep every
   interval; expanded indices publish aggregates + hourly 60m, keeping R2 writes in the free tier. */
const ADDED = {
  India: [['^CNX500', 'NIFTY 500']],
  'Asia-Pacific': [['^AXORD', 'All Ordinaries'], ['^KS200', 'KOSPI 200'], ['^KQ11', 'KOSDAQ'], ['^TOPX', 'TOPIX'], ['^PSI', 'PSEi'], ['^VNI.SI', 'VN-Index']],
  Europe: [['^FTSE250', 'FTSE 250'], ['^MDAXI', 'MDAX'], ['^SDAXI', 'SDAX'], ['^TECDAX', 'TecDAX'], ['^OMXC25', 'OMX Copenhagen 25'], ['^OSEBX', 'OSEBX'], ['^WIG20', 'WIG20'], ['^BUX', 'BUX'], ['^PX', 'PX Prague'], ['^ATG', 'Athens Composite'], ['^XU100', 'BIST 100'], ['^IMOEX', 'MOEX'], ['^STOXX600', 'STOXX Europe 600']],
  Americas: [['^NYA', 'NYSE Composite'], ['^NDX', 'Nasdaq-100'], ['^SOX', 'PHLX Semiconductor'], ['^VIX', 'CBOE Volatility Index'], ['^IPSA.SN', 'IPSA Santiago']],
  'Africa & Middle East': [['^TA35.TA', 'TA-35'], ['^J203.JO', 'FTSE/JSE Top 40'], ['^DFMGI', 'DFM General'], ['^GSAS', 'QE Index']]
};
for (const r of Object.keys(ADDED)) WORLD[r] = (WORLD[r] || []).concat(ADDED[r]);
const CORE_SYMS = new Set(['^NSEI', '^BSESN', '^NSEBANK', '^CNXIT', '^NSMIDCP', '^CNXSC', '^INDIAVIX', '^N225', '^HSI', '000001.SS', '399001.SZ', '^KS11', '^TWII', '^AXJO', '^NZ50', '^JKSE', '^KLSE', '^STI', '^SET.BK', '^FTSE', '^GDAXI', '^FCHI', '^STOXX50E', '^SSMI', '^IBEX', 'FTSEMIB.MI', '^OMX', '^OMXH25', '^ATX', '^BFX', '^AEX', '^OMXT', '^GSPC', '^DJI', '^IXIC', '^RUT', '^GSPTSE', '^BVSP', '^MXX', '^TA125.TA', '^CASE30', '^TASI.SR']);
/* Yahoo accepts only 1m/2m/5m/15m/30m/60m/90m/1h/4h/1d/5d/1wk/1mo/3mo — there is no 10m, so
   the browser builds 10-minute bars by pairing two of these 5-minute bars. History per request:
   1m up to 7 days, 5m/15m up to 60 days, 60m up to 2 years. Each group takes the widest window
   Yahoo serves in one call, so the previous sessions are on the chart, not just today's. */
const GROUPS = [['7d', '1m'], ['60d', '5m'], ['60d', '15m'], ['1y', '60m'], ['1y', '1d'], ['5y', '1wk'], ['max', '1mo']];
/* Intraday groups are published as one file per index (chart/7d-1m/_NSEI.json): the chart opens a
   single symbol, and a 42-symbol 60-day 5m file would be ~12 MB of bars nobody looks at. */
const PER_INDEX = new Set(['1m', '5m', '15m', '60m']);
const MAX_BARS = 5200;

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
        prev: one.meta?.chartPreviousClose ?? null,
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

/* Stocks: every equity and ETF in the site's published universe (500 NSE + 67 US large caps + 12
   ETFs). Daily, weekly and monthly bars only, one R2 object per stock (chart/stocks/<sym>.json)
   plus the chart/stocks.json manifest - written once a day by the `stocks` mode so the 5-minute
   intraday budget for the indices stays inside the R2 free tier. */
const STOCK_TFS = [['1y', '1d'], ['5y', '1wk'], ['max', '1mo']];
const STOCKS = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/finance/universe.v1.json', import.meta.url)), 'utf8'))
  .items.filter((x) => (x.type === 'equity' || x.type === 'etf') && x.symbol)
  .map((x) => ({ sym: x.symbol, name: x.name, region: x.exchange === 'NSE' ? 'India' : 'United States', exchange: x.exchangeLabel || x.exchange || '', type: x.type, currency: x.currency || '' }));

const mode = process.argv[2] || 'all';
if (!['all', 'intraday', 'history', 'hourly', 'stocks'].includes(mode)) { console.error(`unknown mode "${mode}" (all | intraday | history | hourly | stocks)`); process.exit(1); }

if (mode === 'stocks') {
  const now = new Date().toISOString();
  const rows = new Array(STOCKS.length);
  let missing = 0, bytes = 0;
  /* one dropped TLS stream must not abort the whole daily publish (happened twice on a home link) */
  const putObj = async (key, body, cacheControl) => {
    for (let a = 0; ; a++) {
      try { return await putR2Object({ key, body, contentType: 'application/json; charset=utf-8', cacheControl }); }
      catch (e) { if (a >= 3) throw e; await new Promise((r) => setTimeout(r, 1200 * (a + 1))); }
    }
  };
  await pool(STOCKS, 6, async (s, i) => {
    const bars = {};
    let last = null;
    for (const [range, interval] of STOCK_TFS) {
      const d = await chart(s.sym, range, interval);
      if (d) { bars[`${range}-${interval}`] = d.bars; last = d; }
    }
    if (!last) { missing++; return; }
    /* the universe carries the full company name in proper case; Yahoo's NSE shortName is
       upper-cased and truncated, so keep the universe name for the picker and the chart header */
    const meta = { sym: s.sym, name: s.name, region: s.region, currency: last.currency || s.currency, exchange: s.exchange, type: s.type };
    const body = Buffer.from(JSON.stringify({
      as_of: now, source: 'Yahoo Finance chart API, published by SaralHelp',
      ...meta, close: last.close, prev: last.prev, bars
    }));
    await putObj(`media/site/data/chart/stocks/${s.sym.replace(/[^A-Za-z0-9._-]/g, '_')}.json`, body, 'public, max-age=3600');
    bytes += body.length;
    rows[i] = meta;
  });
  const list = rows.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  const man = { as_of: now, source: 'Yahoo Finance chart API, published by SaralHelp', count: list.length, stocks: list };
  const mb = Buffer.from(JSON.stringify(man));
  await putObj('media/site/data/chart/stocks.json', mb, 'public, max-age=3600');
  console.log(JSON.stringify({ ok: true, mode, stocks: list.length, missing, bytes, manifest: mb.length }, null, 1));
  process.exit(0);
}
const INTRA = new Set(['1m', '5m']);
const wanted = mode === 'hourly' ? [['1y', '60m']]
  : GROUPS.filter(([r, i]) => mode === 'all' || (mode === 'intraday') === INTRA.has(i));
function activeFor(interval) {
  if (mode === 'hourly') return symbols.filter((s) => !CORE_SYMS.has(s.sym));
  if (INTRA.has(interval) || PER_INDEX.has(interval)) return symbols.filter((s) => CORE_SYMS.has(s.sym));
  return symbols;
}

const res = { ok: true, mode, files: [], missing: [] };
for (const [range, interval] of wanted) {
  const series = {};
  const prevs = {};
  let missing = 0;
  const active = activeFor(interval);
  await pool(active, 6, async (s) => {
    const d = await chart(s.sym, range, interval);
    if (!d) { missing++; return; }
    prevs[s.sym] = d.prev;
    series[s.sym] = { name: s.name, region: s.region, currency: d.currency, exchange: d.exchange, close: d.close, bars: d.bars };
  });
  const payload = { as_of: new Date().toISOString(), source: 'Yahoo Finance chart API, published by SaralHelp', range, interval, series };
  const cacheControl = PER_INDEX.has(interval) ? 'public, max-age=120' : 'public, max-age=1800';
  if (PER_INDEX.has(interval)) {
    let bytes = 0;
    await pool(active, 6, async (s) => {
      const d = series[s.sym];
      if (!d) return;
      const body = Buffer.from(JSON.stringify({ ...payload, series: { [s.sym]: d } }));
      bytes += body.length;
      await putR2Object({
        key: `media/site/data/chart/${range}-${interval}/${s.sym.replace(/[^A-Za-z0-9._-]/g, '_')}.json`,
        body, contentType: 'application/json; charset=utf-8', cacheControl
      });
    });
    res.files.push({ key: `media/site/data/chart/${range}-${interval}/<symbol>.json`, symbols: Object.keys(series).length, missing, bytes });
  } else {
    const key = `media/site/data/chart/${range}-${interval}.json`;
    const body = Buffer.from(JSON.stringify(payload));
    await putR2Object({ key, body, contentType: 'application/json; charset=utf-8', cacheControl });
    res.files.push({ key, symbols: Object.keys(series).length, missing, bytes: body.length });
  }
  if (missing) res.missing.push(`${range}/${interval}: ${missing}`);

  /* Day change for the heat map and the gainers/losers lists: last daily close vs the one before. */
  if (range === '1y' && interval === '1d') {
    const movers = Object.keys(series).map((sym) => {
      const s = series[sym], bars = s.bars;
      // chartPreviousClose is the close just before the first returned bar, so it is the previous
      // close only when Yahoo returned a single bar for the whole range.
      const price = s.close;
      const prev = bars.length > 1 ? bars[bars.length - 2][4] : (prevs[sym] ?? null);
      return { sym, name: s.name, region: s.region, currency: s.currency, price, prev, pct: prev ? +(((price - prev) / prev) * 100).toFixed(3) : null };
    }).filter((m) => m.pct != null).sort((a, b) => b.pct - a.pct);
    const mvBody = Buffer.from(JSON.stringify({ as_of: new Date().toISOString(), source: payload.source, count: movers.length, movers }));
    await putR2Object({
      key: 'media/site/data/chart/movers.json', body: mvBody, contentType: 'application/json; charset=utf-8',
      cacheControl: 'public, max-age=300'
    });
    res.files.push({ key: 'media/site/data/chart/movers.json', symbols: movers.length, bytes: mvBody.length });
    if (mode === 'history' || mode === 'all') {
      /* The picker manifest: every index that answered the daily call, with the region the
         fan/peers UI groups by. Symbols Yahoo did not serve never reach this list. */
      const manifest = {
        as_of: new Date().toISOString(), source: payload.source,
        indices: Object.keys(series).map((sym) => {
          const s = series[sym];
          return { sym, name: s.name, region: s.region, currency: s.currency, exchange: s.exchange };
        }).sort((a, b) => a.name.localeCompare(b.name))
      };
      const manBody = Buffer.from(JSON.stringify(manifest));
      await putR2Object({
        key: 'media/site/data/chart/indices.json', body: manBody,
        contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=1800'
      });
      res.files.push({ key: 'media/site/data/chart/indices.json', symbols: manifest.indices.length, bytes: manBody.length });
    }
  }
}

/* Constituents for the India indices, taken from NSE's own published constituent CSVs and quoted with
   the same Yahoo call. Only real members appear: a symbol Yahoo cannot quote is dropped, not guessed. */
const MEMBERS = [
  ['^NSEI', 'ind_nifty50list.csv'],
  ['^NSEBANK', 'ind_niftybanklist.csv'],
  ['^CNXIT', 'ind_niftyitlist.csv'],
  ['^CNXSC', 'ind_niftysmallcap100list.csv']
];

/* Rows are Company Name,Industry,Symbol,Series,ISIN — a company name may contain commas, so the
   symbol, series and ISIN are read from the end and the rest of the row is the name. */
function nseCsv(text) {
  const rows = text.split(/\r?\n/).filter((l) => l.trim());
  rows.shift();
  return rows.map((line) => {
    const p = line.split(',');
    if (p.length < 5) return null;
    const sym = p[p.length - 3].trim(), ind = p[p.length - 4].trim();
    const name = p.slice(0, p.length - 4).join(',').replace(/\s+Ltd\.?$/, '').trim();
    return sym ? [sym, name || sym, ind] : null;
  }).filter(Boolean);
}

if (mode === 'history' || mode === 'all') {
  const lists = {}, wanted = new Set();
  for (const [idx, file] of MEMBERS) {
    try {
      const r = await fetch(`https://nsearchives.nseindia.com/content/indices/${file}`, {
        headers: { 'user-agent': UA, accept: 'text/csv,*/*' }, signal: AbortSignal.timeout(25000)
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      lists[idx] = nseCsv(await r.text());
      lists[idx].forEach(([sym]) => wanted.add(sym + '.NS'));
    } catch (e) { console.error(`members ${idx}: ${e.message}`); }
  }
  const quotes = {};
  await pool([...wanted], 8, async (sym) => {
    const d = await chart(sym, '5d', '1d');
    if (!d) return;
    const bars = d.bars, price = d.close;
    const prev = bars.length > 1 ? bars[bars.length - 2][4] : d.prev;
    if (prev) quotes[sym] = { price, pct: +(((price - prev) / prev) * 100).toFixed(3) };
  });
  const indices = {};
  for (const [idx] of MEMBERS) {
    if (!lists[idx]) continue;
    const members = lists[idx].map(([sym, name, ind]) => {
      const q = quotes[sym + '.NS'];
      return q ? { sym, name, ind, price: q.price, pct: q.pct } : null;
    }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    if (members.length) indices[idx] = { count: members.length, members };
  }
  const memBody = Buffer.from(JSON.stringify({
    as_of: new Date().toISOString(),
    source: 'NSE constituent lists (nsearchives.nseindia.com) + Yahoo Finance chart API',
    indices
  }));
  await putR2Object({
    key: 'media/site/data/chart/members.json', body: memBody, contentType: 'application/json; charset=utf-8',
    cacheControl: 'public, max-age=1800'
  });
  res.files.push({ key: 'media/site/data/chart/members.json', symbols: Object.keys(quotes).length, bytes: memBody.length });
}
console.log(JSON.stringify(res, null, 1));
