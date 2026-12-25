// SaralHelp stock fundamentals ingestion worker (nightly + manual dispatch).
// Source: agent/finance/refresh-fundamentals.mjs (schedule: .github/workflows/fundamentals-refresh.yml)
// Fetches Nifty 500 + major global equities + indices/ETFs from Yahoo Finance (crumb flow; the
// MilesWeb host cannot reach Yahoo directly, GitHub runners can). Publishes to R2:
//   media/site/data/stock-search.json          compact ranked-search index
//   media/site/data/stock/{KEY}.json           per-company quote + fundamentals + chart history
//   media/site/data/stock-manifest.json        sha256 per file for content-hash diffing
// Nothing is estimated: missing Yahoo fields stay null; derived fields are named derived in the UI.
// CLI: node agent/finance/refresh-fundamentals.mjs [--out-dir=DIR] [--symbols=A,B] [--limit=N]
//      [--concurrency=6] [--no-upload] [--dry-run] [--skip-charts]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { putR2Object } from '../lib/r2.mjs';
import { loadEnv } from '../lib/env.mjs';
import { buildUniverse, NSE_LIST_URL } from './build-universe.mjs';

export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
export const DATA_BASE = 'https://saralhelp.com/media/site/data/';
export const QS_MODULES = [
  'price', 'summaryDetail', 'defaultKeyStatistics', 'financialData', 'assetProfile',
  'earnings', 'earningsHistory', 'earningsTrend', 'majorHoldersBreakdown',
  'recommendationTrend', 'calendarEvents',
].join(',');

/* ---------- pure helpers (exported for tests) ---------- */
export function keyOf(symbol) {
  return String(symbol || '').trim().replace(/^\^/, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}
export function raw(v) {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'object' && v.raw != null) {
    const n = Number(v.raw);
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
export function round(n, d = 2) {
  if (n == null || !Number.isFinite(Number(n))) return null;
  const p = Math.pow(10, d);
  return Math.round(Number(n) * p) / p;
}
// Content hash ignores the volatile generated-at stamps so an unchanged snapshot (weekends/holidays)
// is not re-uploaded; a real price/fundamental change alters the hash and uploads.
export function stableHash(payload) {
  const clone = JSON.parse(JSON.stringify(payload));
  if (clone.meta) { delete clone.meta.asOf; delete clone.meta.generatedAt; delete clone.meta.quoteAsOf; }
  return crypto.createHash('sha256').update(JSON.stringify(clone)).digest('hex');
}
export function isoFromEpoch(sec) {
  const n = raw(sec);
  if (n == null) return null;
  const ms = n > 1e12 ? n : n * 1000;
  const d = new Date(ms);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
function isEquityType(item) { return item && item.type === 'equity'; }
// OHLCV candle bars: [t, open, high, low, close, volume]. Accepts Yahoo chart objects, OHLCV arrays
// or the old [t, close] pairs (flat candle fallback) so old snapshots/tests never crash.
function normBar(b) {
  if (!b) return null;
  if (Array.isArray(b)) {
    const t = Number(b[0]); if (!Number.isFinite(t)) return null;
    if (b.length >= 5) {
      const o = Number(b[1]), h = Number(b[2]), l = Number(b[3]), c = Number(b[4]), v = Number(b[5] || 0);
      if (!Number.isFinite(c)) return null;
      const oo = Number.isFinite(o) ? o : c, hh = Number.isFinite(h) ? h : Math.max(oo, c), ll = Number.isFinite(l) ? l : Math.min(oo, c);
      return { t, o: oo, h: Math.max(hh, oo, c), l: Math.min(ll, oo, c), c, v: Number.isFinite(v) ? v : 0 };
    }
    const c = Number(b[1]); if (!Number.isFinite(c)) return null;
    return { t, o: c, h: c, l: c, c, v: 0 };
  }
  const t = Number(b.t), c = Number(b.c);
  if (!Number.isFinite(t) || !Number.isFinite(c)) return null;
  const o = Number(b.o), h = Number(b.h), l = Number(b.l), v = Number(b.v);
  const oo = Number.isFinite(o) ? o : c;
  const hh = Number.isFinite(h) ? h : Math.max(oo, c);
  const ll = Number.isFinite(l) ? l : Math.min(oo, c);
  return { t, o: oo, h: Math.max(hh, oo, c), l: Math.min(ll, oo, c), c, v: Number.isFinite(v) ? v : 0 };
}
function cleanBars(bars) {
  return (bars || []).map(normBar).filter(Boolean).sort((a, b) => a.t - b.t);
}
function lastN(bars, n) {
  return bars.length <= n ? bars : bars.slice(bars.length - n);
}
function ytdBars(bars) {
  if (!bars.length) return [];
  const lastT = bars[bars.length - 1].t;
  const y = new Date(lastT * 1000).getUTCFullYear();
  const start = Date.UTC(y, 0, 1) / 1000;
  const hit = bars.filter(b => b.t >= start);
  return hit.length ? hit : bars.slice(-60);
}
function weeklyBars(bars) {
  if (bars.length <= 260) return bars;
  const groups = new Map();
  for (const b of bars) {
    const dow = (new Date(b.t * 1000).getUTCDay() + 6) % 7; // Monday = 0
    const ws = b.t - dow * 86400;
    const g = groups.get(ws);
    if (!g) groups.set(ws, { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v });
    else { g.h = Math.max(g.h, b.h); g.l = Math.min(g.l, b.l); g.c = b.c; g.v += b.v; }
  }
  return [...groups.values()];
}
export function buildChartRanges({ daily = [], monthly = [], intraday = [], prevClose = null, lastBar = null } = {}) {
  const d = cleanBars(daily), m = cleanBars(monthly), intra = cleanBars(intraday);
  const r = (v) => round(v, Math.abs(v) < 10 ? 4 : 2);
  const bar = (b) => [b.t, r(b.o), r(b.h), r(b.l), r(b.c), Math.round(b.v || 0)];
  const ranges = {
    '1D': (intra.length >= 2 ? intra : d.slice(-2)).map(bar),
    '5D': lastN(d, 6).map(bar),
    '1M': lastN(d, 23).map(bar),
    '6M': lastN(d, 127).map(bar),
    'YTD': ytdBars(d).map(bar),
    '1Y': lastN(d, 253).map(bar),
    '5Y': weeklyBars(d).map(bar),
    'MAX': (m.length >= 2 ? m : weeklyBars(d)).map(bar),
  };
  const lb = lastBar && Number.isFinite(lastBar.c) ? { t: lastBar.t || null, o: round(lastBar.o, 4), h: round(lastBar.h, 4), l: round(lastBar.l, 4), c: round(lastBar.c, 4), v: Math.round(lastBar.v || 0) } : null;
  return { prevClose: prevClose == null ? null : r(prevClose), lastBar: lb, ranges };
}

export function normalizeYahoo(item, qs, charts, nowIso) {
  const res = qs || {};
  const price = res.price || {};
  const sd = res.summaryDetail || {};
  const ks = res.defaultKeyStatistics || {};
  const fd = res.financialData || {};
  const ap = res.assetProfile || {};
  const mh = res.majorHoldersBreakdown || {};
  const cal = res.calendarEvents || {};
  const earn = res.earnings || {};
  const rec0 = ((res.recommendationTrend || {}).trend || [])[0] || {};
  const r = raw;
  const name = price.longName || price.shortName || item.name || item.ticker;
  const xName = price.exchangeName || '';
  const exMap = { NSI: 'NSE', BSE: 'BSE', NasdaqGS: 'NASDAQ', NasdaqGM: 'NASDAQ', NasdaqCM: 'NASDAQ', NYSE: 'NYSE', NYSEArca: 'NYSE ARCA', NCM: 'NASDAQ', NMS: 'NASDAQ' };
  const exchangeLabel = item.type === 'index' ? (item.exchangeLabel || 'Index') : (item.exchangeLabel || exMap[xName] || xName || item.exchange);
  const quotePrice = r(price.regularMarketPrice) ?? r(price.fulldayPrice) ?? r(sd.regularMarketPrice) ?? null;
  const prevClose = r(price.regularMarketPreviousClose) ?? r(sd.previousClose) ?? null;
  const change = r(price.regularMarketChange) ?? r(price.fulldayChange) ?? (quotePrice != null && prevClose != null ? round(quotePrice - prevClose, 4) : null);
  const rawPct = r(price.regularMarketChangePercent) ?? r(price.fulldayChangePercent);
  const changePct = rawPct != null ? rawPct * 100 : (change != null && prevClose ? (change / prevClose) * 100 : null);
  const marketCap = r(price.marketCap) ?? r(sd.marketCap) ?? null;
  const quote = {
    price: quotePrice, change, changePct: changePct == null ? null : round(changePct, 4), previousClose: prevClose,
    open: r(price.regularMarketOpen) ?? r(sd.open), dayHigh: r(price.regularMarketDayHigh) ?? r(sd.dayHigh),
    dayLow: r(price.regularMarketDayLow) ?? r(sd.dayLow), week52High: r(sd.fiftyTwoWeekHigh), week52Low: r(sd.fiftyTwoWeekLow),
    volume: r(price.regularMarketVolume) ?? r(sd.volume), avgVolume: r(sd.averageVolume) ?? r(price.averageDailyVolume10Day),
    fiftyDayAvg: r(sd.fiftyDayAverage), twoHundredDayAvg: r(sd.twoHundredDayAverage), beta: r(sd.beta) ?? r(ks.beta),
    marketCap, marketState: price.marketState || null, marketTime: isoFromEpoch(price.regularMarketTime),
    currency: price.currency || item.currency || '', exchangeName: xName || item.exchange || '',
    delayedBy: r(price.exchangeDataDelayedBy),
  };
  const debt = r(fd.totalDebt), cash = r(fd.totalCash), ocf = r(fd.operatingCashflow), fcf = r(fd.freeCashflow);
  const ins = r(mh.insidersPercentHeld) ?? r(ks.heldPercentInsiders);
  const inst = r(mh.institutionsPercentHeld) ?? r(ks.heldPercentInstitutions);
  const fye = r(sd.fiveYearAvgDividendYield);
  const divYield = r(sd.dividendYield);
  const qtr = ((earn.financialsChart || {}).quarterly || []).map(q => ({ label: String(q.date || ''), revenue: r(q.revenue), earnings: r(q.earnings), margin: r(q.profitMargin) }));
  const yr = ((earn.financialsChart || {}).yearly || []).map(y => ({ label: String(y.date || ''), year: r(y.date), revenue: r(y.revenue), earnings: r(y.earnings), margin: r(y.profitMargin) }));
  const hist = ((res.earningsHistory || {}).history || []).map(h => ({
    period: h.period || '', periodEnd: isoFromEpoch(h.quarter), epsActual: r(h.epsActual), epsEstimate: r(h.epsEstimate),
    epsDifference: r(h.epsDifference), surprisePct: r(h.surprisePercent),
  }));
  const trend = ((res.earningsTrend || {}).trend || []).map(t => ({
    period: t.period || '', endDate: t.endDate || null, growth: r(t.growth),
    epsAverage: r(((t.earningsEstimate || {}).avg)), epsLow: r(((t.earningsEstimate || {}).low)), epsHigh: r(((t.earningsEstimate || {}).high)),
    epsAnalysts: r(((t.earningsEstimate || {}).numberOfAnalysts)), epsYearAgo: r(((t.earningsEstimate || {}).yearAgoEps)),
    revenueAverage: r(((t.revenueEstimate || {}).avg)), revenueLow: r(((t.revenueEstimate || {}).low)), revenueHigh: r(((t.revenueEstimate || {}).high)),
    revenueAnalysts: r(((t.revenueEstimate || {}).numberOfAnalysts)),
  }));
  const ed = (((cal.earnings || {}).earningsDate) || [])[0];
  const payload = {
    meta: {
      symbol: item.symbol, key: keyOf(item.symbol), ticker: item.ticker, name, shortName: price.shortName || item.name || item.ticker,
      exchange: item.exchange || exchangeLabel, exchangeLabel, isin: item.isin || null, type: item.type || 'equity',
      currency: quote.currency || item.currency || '', currencySymbol: price.currencySymbol || (item.currency === 'INR' ? '₹' : item.currency === 'USD' ? '$' : ''),
      sector: ap.sector || (isEquityType(item) ? item.sector || null : null), industry: ap.industry || item.industry || null,
      website: ap.website || null, employees: r(ap.fullTimeEmployees), country: ap.country || null, city: ap.city || null,
      region: item.region || null, asOf: nowIso, source: 'Yahoo Finance', isDelayed: true, delayMinutes: quote.delayedBy,
      marketState: quote.marketState, quoteAsOf: quote.marketTime || nowIso, generatedAt: nowIso,
    },
    quote,
    valuation: {
      peTrailing: r(sd.trailingPE), peForward: r(sd.forwardPE) ?? r(ks.forwardPE), pegRatio: r(ks.pegRatio), priceToBook: r(ks.priceToBook),
      evToEbitda: r(ks.enterpriseToEbitda), evToRevenue: r(ks.enterpriseToRevenue), priceToSales: r(sd.priceToSalesTrailing12Months),
      marketCap, enterpriseValue: r(ks.enterpriseValue), epsTrailing: r(ks.trailingEps), epsForward: r(ks.forwardEps), bookValue: r(ks.bookValue),
    },
    profitability: {
      roe: r(fd.returnOnEquity), roa: r(fd.returnOnAssets), grossMargin: r(fd.grossMargins), operatingMargin: r(fd.operatingMargins),
      profitMargin: r(fd.profitMargins), ebitdaMargin: r(fd.ebitdaMargins), revenueGrowth: r(fd.revenueGrowth),
      earningsGrowth: r(fd.earningsGrowth), earningsQuarterlyGrowth: r(ks.earningsQuarterlyGrowth), revenuePerShare: r(fd.revenuePerShare),
      totalRevenue: r(fd.totalRevenue), ebitda: r(fd.ebitda), netIncome: r(ks.netIncomeToCommon), grossProfits: r(fd.grossProfits),
    },
    health: {
      debtToEquity: r(fd.debtToEquity), currentRatio: r(fd.currentRatio), quickRatio: r(fd.quickRatio), totalCash: cash,
      totalDebt: debt, netDebt: (cash != null && debt != null) ? round(debt - cash, 2) : null, freeCashflow: fcf,
      operatingCashflow: ocf, capexDerived: (ocf != null && fcf != null) ? round(ocf - fcf, 2) : null, totalCashPerShare: r(fd.totalCashPerShare),
    },
    dividend: {
      dividendRate: r(sd.dividendRate), dividendYield: divYield, payoutRatio: r(sd.payoutRatio),
      fiveYearAvgDividendYield: fye == null ? null : round(fye / 100, 6), lastDividendValue: r(ks.lastDividendValue),
      lastDividendDate: isoFromEpoch(ks.lastDividendDate), exDividendDate: isoFromEpoch(sd.exDividendDate),
      trailingAnnualDividendRate: r(sd.trailingAnnualDividendRate),
    },
    ownership: {
      insidersPct: ins, institutionsPct: inst, institutionsFloatPct: r(mh.institutionsFloatPercentHeld),
      institutionsCount: r(mh.institutionsCount), publicDerivedPct: (ins != null && inst != null) ? round(Math.max(0, 1 - ins - inst), 6) : null,
    },
    analyst: {
      recommendationKey: fd.recommendationKey || null, recommendationMean: r(fd.recommendationMean),
      numberOfAnalysts: r(fd.numberOfAnalystOpinions), targetLow: r(fd.targetLowPrice), targetMean: r(fd.targetMeanPrice),
      targetMedian: r(fd.targetMedianPrice), targetHigh: r(fd.targetHighPrice),
      trend: { strongBuy: r(rec0.strongBuy), buy: r(rec0.buy), hold: r(rec0.hold), sell: r(rec0.sell), strongSell: r(rec0.strongSell) },
    },
    earnings: { quarterly: qtr, annual: yr, history: hist, trend },
    calendar: {
      nextEarningsDate: ed ? (ed.fmt || isoFromEpoch(ed.raw)) : null, isEarningsDateEstimate: !!(cal.earnings || {}).isEarningsDateEstimate,
      exDividendDate: isoFromEpoch(sd.exDividendDate),
    },
    profile: {
      summary: ap.longBusinessSummary || null, sector: ap.sector || null, industry: ap.industry || null,
      website: ap.website || null, employees: r(ap.fullTimeEmployees), country: ap.country || null, city: ap.city || null,
    },
    chart: charts || { prevClose: prevClose == null ? null : round(prevClose, 2), ranges: {} },
  };
  return payload;
}

export function buildSearchItem(item, payload) {
  const ch = (payload.chart && payload.chart.ranges && payload.chart.ranges['1M']) || [];
  const spark = ch.slice(-12).map(p => (p.length >= 5 ? p[4] : p[1]));
  const q = payload.quote || {}, v = payload.valuation || {}, p = payload.profitability || {}, m = payload.meta || {};
  return {
    symbol: item.symbol, key: keyOf(item.symbol), ticker: item.ticker || String(item.symbol).replace(/^\^/, '').replace(/\.NS$/, ''),
    name: m.name || item.name || item.ticker, exchange: m.exchangeLabel || item.exchangeLabel || item.exchange || '',
    exchangeLabel: m.exchangeLabel || item.exchangeLabel || item.exchange || '', isin: item.isin || null,
    type: item.type || 'equity', currency: m.currency || item.currency || '', sector: m.sector || item.sector || null,
    industry: m.industry || item.industry || null, aliases: item.aliases || [],
    price: q.price ?? null, change: q.change ?? null, changePct: q.changePct ?? null, spark,
    marketCap: v.marketCap ?? q.marketCap ?? null, pe: v.peTrailing ?? null, roe: p.roe ?? null,
    evEbitda: v.evToEbitda ?? null, priceToBook: v.priceToBook ?? null,
    asOf: m.asOf || null, stale: false,
  };
}

/* ---------- HTTP helpers ---------- */
async function fetchJson(url, opts = {}) {
  const { headers = {}, timeout = 20000, retries = 1 } = opts;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json,text/html;q=0.9,*/*;q=0.8', 'accept-language': 'en-IN,en;q=0.9', ...headers }, signal: AbortSignal.timeout(timeout) });
      if (r.status === 404) return { status: 404, json: null, text: '' };
      if (!r.ok) { lastErr = new Error('HTTP ' + r.status); if (attempt < retries && (r.status === 429 || r.status >= 500)) { await new Promise(rs => setTimeout(rs, 700 * (attempt + 1))); continue; } return { status: r.status, json: null, text: (await r.text().catch(() => '')).slice(0, 200) }; }
      const text = await r.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: r.status, json, text };
    } catch (e) {
      lastErr = e;
      if (attempt < retries) await new Promise(rs => setTimeout(rs, 600 * (attempt + 1)));
    }
  }
  throw lastErr || new Error('fetch failed');
}

export async function openYahooSession() {
  const r = await fetch('https://fc.yahoo.com', { headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' }, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  const setc = typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [r.headers.get('set-cookie')];
  const cookie = setc.filter(Boolean).map(s => s.split(';')[0]).join('; ');
  const cr = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', { headers: { 'user-agent': UA, accept: '*/*', cookie }, signal: AbortSignal.timeout(15000) });
  const crumb = (await cr.text()).trim();
  if (!cookie || !crumb || crumb.length > 40) throw new Error('Yahoo session failed (cookie ' + cookie.length + ', crumb ' + crumb.length + ')');
  return { cookie, crumb, at: Date.now() };
}

async function quoteSummary(session, symbol) {
  const url = 'https://query1.finance.yahoo.com/v10/finance/quoteSummary/' + encodeURIComponent(symbol) + '?modules=' + QS_MODULES + '&crumb=' + encodeURIComponent(session.crumb);
  const r = await fetchJson(url, { headers: { cookie: session.cookie }, timeout: 20000, retries: 0 });
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error('crumb'), { refreshSession: true, status: r.status });
  if (r.status === 404) return null;
  if (!r.json || !r.json.quoteSummary || !r.json.quoteSummary.result || !r.json.quoteSummary.result[0]) return null;
  return r.json.quoteSummary.result[0];
}

async function fetchChart(symbol, range, interval) {
  const url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol) + '?range=' + range + '&interval=' + interval + '&includePrePost=false';
  const r = await fetchJson(url, { timeout: 20000, retries: 1 });
  const one = r.json && r.json.chart && r.json.chart.result && r.json.chart.result[0];
  if (!one || !Array.isArray(one.timestamp) || !one.timestamp.length) return { bars: [], meta: (one && one.meta) || {} };
  const q = (one.indicators && one.indicators.quote && one.indicators.quote[0]) || {};
  const bars = [];
  for (let i = 0; i < one.timestamp.length; i++) {
    const t = Number(one.timestamp[i]), c = q.close ? q.close[i] : null;
    if (!Number.isFinite(t) || typeof c !== 'number' || !Number.isFinite(c)) continue;
    bars.push({ t, o: Number(q.open && q.open[i]), h: Number(q.high && q.high[i]), l: Number(q.low && q.low[i]), c, v: Number((q.volume && q.volume[i]) || 0) });
  }
  return { bars, meta: one.meta || {} };
}
function barsToPoints(bars) { return bars.map(b => [b.t, b.c]); }

const circuit = { open: false, consecutiveFails: 0 };
async function fetchCompany(item, sessionRef, opts = {}) {
  if (circuit.open) throw new Error('circuit open after repeated upstream failures');
  let session = await sessionRef.get();
  let qs;
  try {
    qs = await quoteSummary(session, item.symbol);
  } catch (e) {
    if (e.refreshSession) { session = await sessionRef.refresh(); qs = await quoteSummary(session, item.symbol); }
    else throw e;
  }
  let daily = [], monthly = [], intraday = [], chartMeta = {}, lastBar = null;
  if (!opts.skipCharts) {
    try {
      const [d, m, i] = await Promise.all([fetchChart(item.symbol, '5y', '1d'), fetchChart(item.symbol, 'max', '1mo'), fetchChart(item.symbol, '1d', '5m')]);
      daily = d.bars; monthly = m.bars; intraday = i.bars; chartMeta = d.meta || m.meta || {};
      const lb = d.bars[d.bars.length - 1];
      if (lb && Number.isFinite(lb.h) && Number.isFinite(lb.l) && Number.isFinite(lb.o)) lastBar = lb;
    } catch (e) {
      // charts are optional for fundamentals; leave empty ranges
    }
  }
  if (!qs && !daily.length) throw new Error('no quote or chart data');
  const prevClose = (qs && qs.price && raw(qs.price.regularMarketPreviousClose)) ?? raw(chartMeta.chartPreviousClose) ?? raw(chartMeta.previousClose);
  const charts = buildChartRanges({ daily, monthly, intraday, prevClose, lastBar });
  if (!qs) qs = {
    price: {
      longName: item.name || chartMeta.longName || chartMeta.shortName || item.ticker, shortName: chartMeta.shortName || item.name || item.ticker,
      regularMarketPrice: raw(chartMeta.regularMarketPrice), regularMarketPreviousClose: prevClose,
      regularMarketDayHigh: raw(chartMeta.regularMarketDayHigh), regularMarketDayLow: raw(chartMeta.regularMarketDayLow),
      regularMarketVolume: raw(chartMeta.regularMarketVolume), regularMarketTime: raw(chartMeta.regularMarketTime),
      currency: chartMeta.currency || item.currency || '', exchangeName: chartMeta.exchangeName || '', marketState: chartMeta.marketState || null,
      exchangeDataDelayedBy: raw(chartMeta.exchangeDataDelayedBy),
    },
    summaryDetail: { fiftyTwoWeekHigh: raw(chartMeta.fiftyTwoWeekHigh), fiftyTwoWeekLow: raw(chartMeta.fiftyTwoWeekLow), marketCap: raw(chartMeta.marketCap) },
  };
  return normalizeYahoo(item, qs, charts, new Date().toISOString());
}

/* ---------- universe loading ---------- */
export async function loadUniverse() {
  let csv = null;
  try {
    const r = await fetch(NSE_LIST_URL, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
    if (r.ok) { const t = await r.text(); if (t.split('\n').length > 450) csv = t; }
  } catch (e) {}
  if (csv) {
    const u = buildUniverse(csv);
    if (u.counts.nse >= 450) return u;
  }
  const fallback = JSON.parse(fs.readFileSync('data/finance/universe.v1.json', 'utf8'));
  return fallback;
}

/* ---------- upload / manifest ---------- */
async function fetchPreviousManifest() {
  try {
    const r = await fetch(DATA_BASE + 'stock-manifest.json?cb=' + Date.now(), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return { files: {}, items: [] };
    return await r.json();
  } catch (e) { return { files: {}, items: [] }; }
}
async function fetchPreviousIndex() {
  try {
    const r = await fetch(DATA_BASE + 'stock-search.json?cb=' + Date.now(), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}
async function purgeCf(urls) {
  const token = process.env.CF_API_TOKEN, zone = process.env.CF_ZONE_ID;
  if (!token || !zone) return 'skipped';
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ files: urls }), signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    return j.success ? 'purged' : 'failed';
  } catch (e) { return 'error'; }
}
async function runPool(items, concurrency, fn, onDone) {
  let i = 0, active = 0, done = 0;
  await new Promise((resolve) => {
    const next = () => {
      if (done === items.length) return resolve();
      while (active < concurrency && i < items.length) {
        const idx = i++; active++;
        Promise.resolve().then(() => fn(items[idx], idx)).then(r => onDone && onDone(items[idx], r, idx)).catch(e => onDone && onDone(items[idx], null, idx, e)).finally(() => { active--; done++; next(); });
      }
    };
    if (!items.length) resolve(); else next();
  });
}

/* ---------- main ---------- */
export async function run(argv = process.argv.slice(2)) {
  loadEnv();
  const arg = (name, dflt = null) => { const p = argv.find(a => a.startsWith('--' + name + '=')); return p ? p.slice(name.length + 3) : (argv.includes('--' + name) ? true : dflt); };
  const outDir = arg('out-dir', null);
  const symbolsArg = arg('symbols', null);
  const limit = Number(arg('limit', 0)) || 0;
  const concurrency = Math.max(1, Number(arg('concurrency', 6)) || 6);
  const skipCharts = !!arg('skip-charts', false);
  const noUpload = !!arg('no-upload', false) || !!arg('dry-run', false) || !!outDir;
  const doUpload = !noUpload || argv.includes('--upload');

  const universe = await loadUniverse();
  let items = universe.items;
  if (symbolsArg) {
    const want = new Set(String(symbolsArg).split(',').map(s => s.trim().toUpperCase()));
    items = items.filter(x => want.has(String(x.symbol).toUpperCase()) || want.has(String(x.ticker).toUpperCase()));
  }
  if (limit > 0) items = items.slice(0, limit);
  console.log(JSON.stringify({ phase: 'start', items: items.length, outDir: outDir || null, upload: doUpload }));

  let session = null;
  const sessionRef = {
    async get() { if (!session || Date.now() - session.at > 25 * 60 * 1000) session = await openYahooSession(); return session; },
    async refresh() { session = await openYahooSession(); return session; },
  };

  const prevIndex = noUpload ? null : await fetchPreviousIndex();
  const prevManifest = doUpload ? await fetchPreviousManifest() : { files: {} };
  const prevItems = new Map(((prevIndex && prevIndex.items) || []).map(x => [x.symbol, x]));
  const prevBySymbol = new Map();
  if (noUpload) {
    // local mode: reuse existing output search index if present
    try { const j = JSON.parse(fs.readFileSync(path.join(outDir, 'stock-search.json'), 'utf8')); (j.items || []).forEach(x => prevBySymbol.set(x.symbol, x)); } catch (e) {}
  }

  const payloads = new Map();
  const searchItems = [];
  const failures = [];
  let consecutiveFails = 0;
  let sessionRefreshes = 0;
  circuit.open = false; circuit.consecutiveFails = 0;
  await runPool(items, concurrency, async (item) => {
    if (circuit.open) throw new Error('circuit open after repeated upstream failures');
    try {
      const payload = await fetchCompany(item, sessionRef, { skipCharts });
      return payload;
    } catch (e) {
      throw e;
    }
  }, (item, payload, idx, err) => {
    if (!payload) {
      consecutiveFails++;
      circuit.consecutiveFails = consecutiveFails;
      failures.push({ symbol: item.symbol, error: String((err && err.message) || err).slice(0, 160) });
      const old = prevItems.get(item.symbol) || prevBySymbol.get(item.symbol);
      if (old) searchItems.push({ ...old, stale: true });
      if (consecutiveFails >= 20) {
        if (!circuit.open) console.log(JSON.stringify({ phase: 'circuit_open', after: consecutiveFails }));
        circuit.open = true;
      }
      return;
    }
    consecutiveFails = 0;
    payloads.set(item.symbol, payload);
    searchItems.push(buildSearchItem(item, payload));
    if ((payloads.size % 25 === 0) || payloads.size === items.length) console.log(JSON.stringify({ phase: 'fetched', done: payloads.size, total: items.length, failures: failures.length }));
  });
  if (failures.length && payloads.size === 0) throw new Error('all symbols failed: ' + JSON.stringify(failures.slice(0, 3)));

  // preserve universe order in index
  const order = new Map(items.map((it, i) => [it.symbol, i]));
  searchItems.sort((a, b) => (order.get(a.symbol) ?? 9999) - (order.get(b.symbol) ?? 9999));
  const index = {
    asOf: new Date().toISOString(), source: 'Yahoo Finance (scheduled snapshot)',
    counts: { total: searchItems.length, equities: searchItems.filter(x => x.type === 'equity').length, indices: searchItems.filter(x => x.type === 'index').length, etfs: searchItems.filter(x => x.type === 'etf').length },
    items: searchItems,
  };
  const manifestFiles = {};
  const files = [];
  for (const [symbol, payload] of payloads) {
    const key = payload.meta.key || keyOf(symbol);
    const rel = 'stock/' + key + '.json';
    const body = JSON.stringify(payload);
    const hash = stableHash(payload);
    manifestFiles[rel] = hash;
    files.push({ key, rel, body, hash, payload });
  }
  // keep previous manifest hashes for symbols not refreshed in this run (partial refresh)
  for (const [rel, h] of Object.entries((prevManifest && prevManifest.files) || {})) if (!manifestFiles[rel]) manifestFiles[rel] = h;
  const manifest = { asOf: index.asOf, files: manifestFiles, failures: failures.length };

  let uploaded = 0, skipped = 0;
  if (outDir) {
    fs.mkdirSync(path.join(outDir, 'stock'), { recursive: true });
    fs.writeFileSync(path.join(outDir, 'stock-search.json'), JSON.stringify(index));
    fs.writeFileSync(path.join(outDir, 'stock-manifest.json'), JSON.stringify(manifest));
    for (const f of files) fs.writeFileSync(path.join(outDir, f.rel), f.body);
  }
  if (doUpload) {
    for (const f of files) {
      if (prevManifest.files && prevManifest.files[f.rel] === f.hash) { skipped++; continue; }
      await putR2Object({ key: 'media/site/data/' + f.rel, body: f.body, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=300' });
      uploaded++;
      if (uploaded % 40 === 0) console.log(JSON.stringify({ phase: 'upload', uploaded, total: files.length }));
    }
    await putR2Object({ key: 'media/site/data/stock-manifest.json', body: JSON.stringify(manifest), contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=60' });
    await putR2Object({ key: 'media/site/data/stock-search.json', body: JSON.stringify(index), contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=120' });
    var purge = await purgeCf([DATA_BASE + 'stock-search.json', DATA_BASE + 'stock-manifest.json']);
  }
  const summary = { ok: failures.length < items.length, items: items.length, fetched: payloads.size, failed: failures.length, uploaded, skipped, indexItems: searchItems.length, purge: typeof purge !== 'undefined' ? purge : 'none', failures: failures.slice(0, 10) };
  console.log(JSON.stringify({ phase: 'done', ...summary }));
  return { summary, index, files };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  run().catch(e => { console.error('FATAL', e && e.stack || e); process.exit(1); });
}
