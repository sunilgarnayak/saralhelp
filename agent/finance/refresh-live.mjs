// Scheduled finance refresh: live Yahoo quotes snapshot + AMFI compact NAV list + NVIDIA NIM daily money brief.
// Run by .github/workflows/finance-refresh.yml (every 30 minutes) or manually: node agent/finance/refresh-live.mjs
// Publishes to R2 with short cache-control (live 300s, AMFI 3600s, insights 900s). No secrets are written to files.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { putR2Object } from '../lib/r2.mjs';
import { chatJson } from '../lib/ai.mjs';
import { loadEnv } from '../lib/env.mjs';
loadEnv();

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const INDICES = ['^NSEI', '^BSESN', '^NSEBANK', '^GSPC', '^IXIC', '^DJI'];
const HEAVY = ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'ICICIBANK.NS', 'INFY.NS', 'ITC.NS', 'SBIN.NS', 'LT.NS', 'BHARTIARTL.NS', 'AXISBANK.NS'];
const STOCKS = ['HINDUNILVR.NS', 'KOTAKBANK.NS', 'BAJFINANCE.NS', 'MARUTI.NS', 'SUNPHARMA.NS', 'TITAN.NS', 'ULTRACEMCO.NS', 'ASIANPAINT.NS', 'NESTLEIND.NS', 'POWERGRID.NS', 'NTPC.NS', 'TATAMOTORS.NS', 'TATASTEEL.NS', 'WIPRO.NS', 'HCLTECH.NS', 'ADANIENT.NS', 'ONGC.NS', 'COALINDIA.NS', 'DRREDDY.NS', 'CIPLA.NS', 'BAJAJFINSV.NS', 'DMART.NS', 'IRCTC.NS', 'ZOMATO.NS', 'PAYTM.NS'];
const ETFS = ['NIFTYBEES.NS', 'GOLDBEES.NS', 'BANKBEES.NS', 'JUNIORBEES.NS', 'ITBEES.NS', 'MON100.NS'];
const MACRO = ['GC=F', 'SI=F', 'INR=X'];
const ALL = [...new Set([...INDICES, ...HEAVY, ...STOCKS, ...ETFS, ...MACRO])];

async function chartQuote(symbol) {
  const url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol) + '?range=1mo&interval=1d&includePrePost=false';
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const j = await r.json();
    const res = j.chart?.result?.[0]; const m = res?.meta; if (!m || typeof m.regularMarketPrice !== 'number') return null;
    const price = m.regularMarketPrice;
    const closes = (res.indicators?.quote?.[0]?.close || []).filter((x) => typeof x === 'number').map((x) => Math.round(x * 10000) / 10000);
    closes.push(Math.round(price * 10000) / 10000);
    const spark = closes.slice(-30);
    // daily previous close = the close before the latest point in the 1-month series
    // (meta.chartPreviousClose is the close before the range start, i.e. one month ago).
    let prev = null;
    for (let k = spark.length - 2; k >= 0; k--) {
      if (Math.abs(spark[k] - price) > Math.max(0.0001, Math.abs(price) * 0.00002)) { prev = spark[k]; break; }
    }
    if (prev == null) prev = m.previousClose ?? m.chartPreviousClose ?? null;
    const change = prev ? price - prev : 0;
    return {
      symbol, name: m.shortName || m.longName || symbol, price, previous_close: prev,
      change: Math.round(change * 10000) / 10000, change_pct: prev ? Math.round((change / prev) * 10000) / 100 : 0,
      currency: m.currency || '', exchange: m.exchangeName || '', instrument: m.instrumentType || '',
      day_high: m.regularMarketDayHigh ?? null, day_low: m.regularMarketDayLow ?? null,
      week52_high: m.fiftyTwoWeekHigh ?? null, week52_low: m.fiftyTwoWeekLow ?? null,
      market_time: m.regularMarketTime ?? null, spark,
    };
  } catch (e) { return null; }
}
async function fetchAllQuotes() {
  const out = {};
  for (let i = 0; i < ALL.length; i += 8) {
    const batch = ALL.slice(i, i + 8);
    const rs = await Promise.all(batch.map(chartQuote));
    rs.forEach((q, k) => { if (q) out[batch[k]] = q; });
  }
  return out;
}

const AMCS = ['Aditya Birla Sun Life', 'Axis', 'Bajaj Finserv', 'Bank of India', 'Baroda BNP Paribas', 'Canara Robeco', 'DSP', 'Edelweiss', 'Franklin India', 'HDFC', 'HSBC', 'ICICI Prudential', 'IDBI', 'IDFC', 'India Bulls', 'Invesco', 'ITI', 'JM', 'Kotak', 'LIC', 'Mahindra Manulife', 'Mirae Asset', 'Motilal Oswal', 'Nippon India', 'Navi', 'Old Bridge', 'PGIM India', 'Parag Parikh', 'PPFAS', 'Quant', 'Quantum', 'Samco', 'SBI', 'Shriram', 'Sundaram', 'Tata', 'Taurus', 'Union', 'UTI', 'WhiteOak', '360 ONE', 'Zerodha', 'Groww', 'Helios', 'Bandhan', 'Trust', 'Unifi', 'Wealth Company'];
function amcOf(name) {
  const n = name.replace(/^Franklin Templeton/i, 'Franklin India');
  for (const a of AMCS) if (n.toLowerCase().startsWith(a.toLowerCase())) return a === 'PPFAS' ? 'Parag Parikh' : a;
  return n.split(/\s+/).slice(0, 2).join(' ');
}
function catOf(name) {
  const s = name.toLowerCase();
  if (/elss|tax sav|tax saver|tax advantage/.test(s)) return 'ELSS';
  if (/index|nifty|sensex|etf|exchange traded/.test(s)) return 'Index / ETF';
  if (/overnight|liquid|money market/.test(s)) return 'Liquid';
  if (/small cap/.test(s)) return 'Small Cap';
  if (/mid cap/.test(s)) return 'Mid Cap';
  if (/large cap|large & mid|large and mid/.test(s)) return 'Large Cap';
  if (/flexi cap|multi cap|multi asset/.test(s)) return 'Flexi Cap';
  if (/sectoral|thematic|infra|pharma|healthcare|banking|psu|auto|energy|power|fmcg|consumption|manufactur|realty|metal|defence|technology|digital/.test(s)) return 'Sectoral / Thematic';
  if (/international|global|nasdaq|s&p|us |u\.s\.|emerging|europe|japan|china|asia/.test(s)) return 'International';
  if (/arbitrage|hybrid|balanced|equity savings|conservative|aggressive|dynamic asset/.test(s)) return 'Hybrid';
  if (/debt|bond|gilt|duration|credit risk|corporate|treasury|banking & psu|floating|ultra short|short term|medium term|long term|income funds|fixed maturity|gsec/.test(s)) return 'Debt';
  return 'Equity';
}
async function buildAmfi() {
  const r = await fetch('https://www.amfiindia.com/spages/NAVAll.txt', { headers: { 'user-agent': 'SaralHelpBot/1.0 (+https://saralhelp.com/about)' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('AMFI HTTP ' + r.status);
  const text = await r.text();
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const f = line.split(';');
    if (f.length < 8 || !/^\d+$/.test(f[0].trim())) continue;
    const nav = Number(f[6]);
    if (!Number.isFinite(nav)) continue;
    const name = f[3].trim();
    rows.push([f[0].trim(), name, f[4].trim(), f[5].trim(), nav, f[7].trim(), amcOf(name), catOf(name)]);
  }
  if (rows.length < 1000) throw new Error('AMFI parse suspicious: ' + rows.length);
  return { meta: { generated_at: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), source: 'AMFI NAVAll.txt (https://www.amfiindia.com/spages/NAVAll.txt)', count: rows.length, stale: false, fields: ['scheme_code', 'scheme_name', 'plan', 'option', 'nav', 'date', 'amc', 'category'] }, rows };
}

function tokenNumbers(s) { return (String(s).match(/\d+(?:\.\d+)?/g) || []); }
async function buildInsight(quotes, live) {
  const dateLabel = new Date(live.as_of).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const fmtPct = (q) => (q.change_pct === 0 ? 'flat' : (q.change_pct > 0 ? 'up ' : 'down ') + Math.abs(q.change_pct).toFixed(2) + '%');
  const idxNames = { '^NSEI': 'NIFTY 50', '^BSESN': 'Sensex', '^NSEBANK': 'Bank NIFTY', '^GSPC': 'S&P 500' };
  const hw = HEAVY.filter((s) => quotes[s]).map((s) => ({ name: s.replace('.NS', ''), last: quotes[s].price, move: fmtPct(quotes[s]) }));
  const sorted = hw.slice().sort((a, b) => (quotes[b.name + '.NS']?.change_pct || 0) - (quotes[a.name + '.NS']?.change_pct || 0));
  const facts = {
    date: dateLabel,
    indices: INDICES.filter((s) => quotes[s]).map((s) => ({ name: idxNames[s] || quotes[s].name, last: quotes[s].price, direction: fmtPct(quotes[s]) })),
    top_gainer: sorted[0] || null, top_loser: sorted[sorted.length - 1] || null,
    usd_inr: quotes['INR=X'] ? { last: quotes['INR=X'].price, direction: fmtPct(quotes['INR=X']) } : null,
    gold_usd_oz: quotes['GC=F'] ? { last: quotes['GC=F'].price, direction: fmtPct(quotes['GC=F']) } : null,
    silver_usd_oz: quotes['SI=F'] ? { last: quotes['SI=F'].price, direction: fmtPct(quotes['SI=F']) } : null,
  };
  const factText = JSON.stringify(facts);
  const allowedNums = new Set(tokenNumbers(factText));
  const system = 'You write a factual 3-sentence Indian markets brief for SaralHelp from the JSON facts supplied. Rules: use ONLY numbers present in the input JSON; copy prices and percentages exactly as given; write plain English sentences, never JSON field names, snake_case or timestamps; when a direction says flat, say "flat"; no predictions, no targets, no buy/sell advice, no adjectives of praise or blame, no em dashes, no invented news or reasons not present in the facts. Return only valid JSON: {"headline": string (<= 90 chars, plain English), "points": [exactly 3 strings, each 40-160 chars]}. Each point must cite at least one number from the input.';
  const user = 'LIVE MARKET FACTS (JSON): ' + factText + '\nWrite the JSON brief now.';
  const validate = (j) => {
    if (!j || typeof j.headline !== 'string' || !Array.isArray(j.points) || j.points.length !== 3) return 'shape';
    if (j.headline.length > 90 || j.headline.length < 12) return 'headline length';
    const all = j.headline + ' ' + j.points.join(' ');
    if (/_|change_pct|as_of|\d{4}-\d{2}-\d{2}T/i.test(all)) return 'field names/timestamps';
    for (const p of j.points) {
      if (typeof p !== 'string' || p.length < 25 || p.length > 190) return 'point length';
      if (!/\d/.test(p)) return 'point needs a fact number';
      for (const n of tokenNumbers(p)) if (!allowedNums.has(n)) return 'number not in facts: ' + n;
    }
    if (/\b(buy|sell|target price|guarantee|multibagger|sure shot|invest now)\b/i.test(all)) return 'advice language';
    return true;
  };
  const r = await chatJson({ models: process.env.FIN_NIM_MODELS ? process.env.FIN_NIM_MODELS.split(',') : ['nvidia/nemotron-3.5-lightning-30b-a3b', 'thinkingmachines/inkling-2-mini', 'nvidia/nemotron-3.5-super-vl-120b-a12b'], system, user, temperature: 0.1, max_tokens: 500, timeoutMs: 70000, validate });
  return { generated_at: new Date().toISOString(), model: r.model, headline: r.json.headline.trim(), points: r.json.points.map((x) => x.trim()), facts, disclaimer: 'AI-assisted summary generated by NVIDIA NIM only from the live facts listed; not investment advice.' };
}

async function purgeCf(urls) {
  const token = process.env.CF_API_TOKEN, zone = process.env.CF_ZONE_ID;
  if (!token || !zone) return 'skipped (no CF token/zone)';
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ files: urls }), signal: AbortSignal.timeout(15000),
    });
    const j = await r.json();
    return j.success ? 'purged' : ('failed: ' + JSON.stringify(j.errors || []).slice(0, 120));
  } catch (e) { return 'error: ' + String(e.message || e).slice(0, 80); }
}

async function main() {
  const res = { ok: true, sections: {} };
  // 1) live quotes snapshot
  let quotes = {};
  try {
    quotes = await fetchAllQuotes();
    const live = {
      as_of: new Date().toISOString(),
      source: 'Yahoo Finance chart API (via scheduled refresh)',
      lists: { indices: INDICES, heavy: HEAVY, stocks: STOCKS, etfs: ETFS, macro: MACRO },
      quotes,
    };
    if (Object.keys(quotes).length < 6) throw new Error('too few quotes: ' + Object.keys(quotes).length);
    const body = Buffer.from(JSON.stringify(live));
    await putR2Object({ key: 'media/site/data/finance-live.json', body, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=300' });
    res.sections.live = { symbols: Object.keys(quotes).length, as_of: live.as_of };
    // 2) NVIDIA brief from facts (optional; never blocks the quote snapshot)
    try {
      const insight = await buildInsight(quotes, live);
      const ib = Buffer.from(JSON.stringify(insight));
      await putR2Object({ key: 'media/site/data/finance-insights.json', body: ib, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=900' });
      fs.mkdirSync('data/finance', { recursive: true });
      fs.writeFileSync('data/finance/insights-latest.json', JSON.stringify(insight, null, 2) + '\n');
      res.sections.insight = { model: insight.model, headline: insight.headline };
    } catch (e) { res.sections.insight = { skipped: String(e.message || e).slice(0, 180) }; }
  } catch (e) { res.ok = false; res.sections.live = { error: String(e.message || e).slice(0, 200) }; }
  // 3) AMFI compact NAV list
  try {
    const amfi = await buildAmfi();
    const ab = Buffer.from(JSON.stringify(amfi));
    await putR2Object({ key: 'media/site/data/amfi-nav.json', body: ab, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=3600' });
    res.sections.amfi = { rows: amfi.rows.length, bytes: ab.length };
  } catch (e) { res.ok = false; res.sections.amfi = { error: String(e.message || e).slice(0, 200) }; }
  res.sections.purge = await purgeCf([
    'https://saralhelp.com/media/site/data/finance-live.json',
    'https://saralhelp.com/media/site/data/finance-insights.json',
    'https://saralhelp.com/media/site/data/amfi-nav.json',
  ]);
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
