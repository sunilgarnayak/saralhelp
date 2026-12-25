// Unit tests for the stock fundamentals ingestion worker and universe builder.
// Run: node --test tests/stock-fundamentals.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  keyOf, raw, round, isoFromEpoch, stableHash, buildChartRanges, normalizeYahoo, buildSearchItem,
} from '../agent/finance/refresh-fundamentals.mjs';
import { buildUniverse } from '../agent/finance/build-universe.mjs';

test('keyOf produces safe R2 keys for NSE, global and index symbols', () => {
  assert.equal(keyOf('RELIANCE.NS'), 'RELIANCE_NS');
  assert.equal(keyOf('^NSEI'), 'NSEI');
  assert.equal(keyOf('^INDIAVIX'), 'INDIAVIX');
  assert.equal(keyOf('M&M.NS'), 'M_M_NS');
  assert.equal(keyOf('BRK-B'), 'BRK_B');
  assert.equal(keyOf('NIFTYBEES.NS'), 'NIFTYBEES_NS');
});

test('raw unwraps Yahoo {raw} objects and rejects non-numbers', () => {
  assert.equal(raw({ raw: 12.5, fmt: '12.50' }), 12.5);
  assert.equal(raw(0), 0);
  assert.equal(raw('42.5'), 42.5);
  assert.equal(raw(null), null);
  assert.equal(raw({}), null);
  assert.equal(raw('abc'), null);
});

test('round and isoFromEpoch handle missing values', () => {
  assert.equal(round(12.3456, 2), 12.35);
  assert.equal(round(undefined), null);
  assert.equal(isoFromEpoch(0), '1970-01-01T00:00:00.000Z');
  assert.equal(isoFromEpoch(null), null);
});

test('stableHash ignores generated-at stamps but changes when price changes', () => {
  const base = { meta: { asOf: '2026-12-25T00:00:00Z', generatedAt: '2026-12-25T00:00:00Z', quoteAsOf: '2026-12-24T10:00:00Z', symbol: 'TCS.NS' }, quote: { price: 100, changePct: -1 } };
  const later = JSON.parse(JSON.stringify(base)); later.meta.asOf = '2026-12-26T00:00:00Z'; later.meta.generatedAt = '2026-12-26T00:00:00Z'; later.meta.quoteAsOf = '2026-12-25T10:00:00Z';
  assert.equal(stableHash(base), stableHash(later));
  const moved = JSON.parse(JSON.stringify(base)); moved.quote.price = 101;
  assert.notEqual(stableHash(base), stableHash(moved));
});

test('buildChartRanges builds OHLCV candle ranges, YTD resets at the year boundary, 1D prefers intraday', () => {
  const day = 86400;
  const start = Date.UTC(2025, 5, 1) / 1000;
  const daily = [];
  for (let i = 0; i < 420; i++) {
    const o = 100 + i - 0.5, c = 100 + i;
    daily.push({ t: start + i * day, o, h: c + 1.5, l: o - 1.25, c, v: 1000 + i * 10 });
  }
  const monthly = daily.filter((_, i) => i % 30 === 0);
  const dayT = start + 420 * day;
  const intraday = [
    { t: dayT, o: 101, h: 104, l: 100, c: 103, v: 300 },
    { t: dayT + 300, o: 103, h: 105, l: 102, c: 102, v: 250 },
    { t: dayT + 600, o: 102, h: 103, l: 99, c: 100, v: 200 },
  ];
  const r = buildChartRanges({ daily, monthly, intraday, prevClose: 500, lastBar: { t: daily[419].t, o: 519, h: 521, l: 518, c: 520, v: 5000 } });
  assert.deepEqual(Object.keys(r.ranges), ['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y', 'MAX']);
  assert.equal(r.ranges['1D'].length, 3);
  assert.equal(r.ranges['1D'][0].length, 6, 'each candle is [t,o,h,l,c,v]');
  assert.deepEqual(r.ranges['1D'][0], [dayT, 101, 104, 100, 103, 300]);
  assert.ok(r.ranges['5D'].length <= 6);
  assert.ok(r.ranges['1M'].length <= 23);
  assert.ok(r.ranges['1Y'].length <= 253);
  assert.ok(r.ranges['YTD'].length < r.ranges['1Y'].length, 'YTD must start in the latest year, not 1Y ago');
  assert.ok(r.ranges['5Y'].length <= 260);
  const w = r.ranges['5Y'][0];
  assert.equal(w.length, 6);
  assert.ok(w[2] >= w[4] && w[3] <= w[4], 'weekly high/low bracket close');
  assert.equal(r.prevClose, 500);
  assert.deepEqual(r.lastBar, { t: daily[419].t, o: 519, h: 521, l: 518, c: 520, v: 5000 });
  // old [t, close] pairs still produce valid flat candles, and no intraday falls back to last two daily bars
  const r2 = buildChartRanges({ daily: daily.slice(0, 10).map(p => [p.t, p.c]), prevClose: 100 });
  assert.equal(r2.ranges['1D'].length, 2);
  assert.equal(r2.ranges['1D'][0].length, 6);
  assert.equal(r2.ranges['1D'][0][1], r2.ranges['1D'][0][4], 'flat candle open == close for legacy pairs');
});

const QS_FIXTURE = {
  price: { longName: 'Fixture Industries Limited', shortName: 'FIXTURE', regularMarketPrice: { raw: 1234.5 }, regularMarketPreviousClose: { raw: 1240 }, regularMarketChange: { raw: -5.5 }, regularMarketChangePercent: { raw: -0.004435 }, regularMarketDayHigh: { raw: 1245 }, regularMarketDayLow: { raw: 1220 }, regularMarketVolume: { raw: 1000000 }, regularMarketTime: { raw: 1798106887 }, currency: 'INR', currencySymbol: '₹', exchangeName: 'NSI', marketState: 'CLOSED', exchangeDataDelayedBy: { raw: 15 }, marketCap: { raw: 500000000000 } },
  summaryDetail: { trailingPE: { raw: 20.5 }, forwardPE: { raw: 16.2 }, dividendRate: { raw: 12 }, dividendYield: { raw: 0.0097 }, payoutRatio: { raw: 0.2 }, fiveYearAvgDividendYield: { raw: 0.85 }, fiftyTwoWeekHigh: { raw: 1400 }, fiftyTwoWeekLow: { raw: 900 }, averageVolume: { raw: 2000000 }, fiftyDayAverage: { raw: 1210 }, twoHundredDayAverage: { raw: 1180 }, beta: { raw: 0.8 }, marketCap: { raw: 500000000000 }, exDividendDate: { raw: 1767139200 }, priceToSalesTrailing12Months: { raw: 2.5 } },
  defaultKeyStatistics: { priceToBook: { raw: 3.1 }, enterpriseToEbitda: { raw: 12.4 }, enterpriseToRevenue: { raw: 2.2 }, enterpriseValue: { raw: 550000000000 }, trailingEps: { raw: 60.2 }, forwardEps: { raw: 76.1 }, bookValue: { raw: 398.2 }, pegRatio: { raw: 1.8 }, netIncomeToCommon: { raw: 60000000000 }, insidersPercentHeld: { raw: 0.52 }, institutionsPercentHeld: { raw: 0.31 } },
  financialData: { returnOnEquity: { raw: 0.09 }, returnOnAssets: { raw: 0.04 }, grossMargins: { raw: 0.3 }, operatingMargins: { raw: 0.12 }, profitMargins: { raw: 0.07 }, ebitdaMargins: { raw: 0.15 }, revenueGrowth: { raw: 0.1 }, earningsGrowth: { raw: 0.2 }, totalRevenue: { raw: 850000000000 }, ebitda: { raw: 130000000000 }, totalCash: { raw: 20000000000 }, totalDebt: { raw: 50000000000 }, operatingCashflow: { raw: 90000000000 }, freeCashflow: { raw: 60000000000 }, currentRatio: { raw: 1.3 }, quickRatio: { raw: 0.9 }, debtToEquity: { raw: 40.5 }, recommendationKey: 'buy', recommendationMean: { raw: 2.1 }, numberOfAnalystOpinions: { raw: 12 }, targetMeanPrice: { raw: 1450 }, targetHighPrice: { raw: 1600 }, targetLowPrice: { raw: 1200 }, targetMedianPrice: { raw: 1440 } },
  assetProfile: { sector: 'Energy', industry: 'Oil & Gas', longBusinessSummary: 'Fixture summary.', fullTimeEmployees: { raw: 12345 }, website: 'https://example.test', country: 'India', city: 'Mumbai' },
  majorHoldersBreakdown: { insidersPercentHeld: { raw: 0.52 }, institutionsPercentHeld: { raw: 0.31 }, institutionsCount: { raw: 300 } },
  recommendationTrend: { trend: [{ period: '0m', strongBuy: 5, buy: 7, hold: 2, sell: 1, strongSell: 0 }] },
  earnings: { financialsChart: { quarterly: [{ date: '4Q2025', revenue: { raw: 200000000000 }, earnings: { raw: 15000000000 }, profitMargin: { raw: 0.075 } }], yearly: [{ date: 2025, revenue: { raw: 800000000000 }, earnings: { raw: 55000000000 }, profitMargin: { raw: 0.068 } }] } },
  earningsHistory: { history: [{ period: '-1q', quarter: { raw: 1767139200 }, epsActual: { raw: 15.2 }, epsEstimate: { raw: 14.8 }, epsDifference: { raw: 0.4 }, surprisePercent: { raw: 0.027 } }] },
  earningsTrend: { trend: [{ period: '0y', endDate: '2027-03-31', growth: { raw: 0.12 }, earningsEstimate: { avg: { raw: 82.4 }, low: { raw: 78 }, high: { raw: 86 }, numberOfAnalysts: { raw: 12 }, yearAgoEps: { raw: 73.6 } }, revenueEstimate: { avg: { raw: 950000000000 }, numberOfAnalysts: { raw: 10 } } }] },
  calendarEvents: { earnings: { earningsDate: [{ raw: 1800000000, fmt: '2027-01-15' }], isEarningsDateEstimate: true } },
};

const ITEM = { symbol: 'FIXTURE.NS', ticker: 'FIXTURE', name: 'Fixture Industries Ltd.', exchange: 'NSE', exchangeLabel: 'NSE', isin: 'INE000A01000', type: 'equity', currency: 'INR', industry: 'Refineries', aliases: ['Fixture'] };

test('normalizeYahoo maps real fields, keeps missing as null, and labels derived values', () => {
  const p = normalizeYahoo(ITEM, QS_FIXTURE, buildChartRanges({ daily: [[1, 10], [2, 11], [3, 12]], prevClose: 10 }), '2026-12-25T00:00:00.000Z');
  assert.equal(p.meta.key, 'FIXTURE_NS');
  assert.equal(p.meta.type, 'equity');
  assert.equal(p.meta.exchangeLabel, 'NSE');
  assert.equal(p.meta.isin, 'INE000A01000');
  assert.equal(p.quote.price, 1234.5);
  assert.ok(Math.abs(p.quote.changePct - (-0.4435)) < 1e-4, 'changePct is stored as percent, not fraction');
  assert.equal(p.valuation.peTrailing, 20.5);
  assert.equal(p.valuation.bookValue, 398.2);
  assert.equal(p.profitability.roe, 0.09);
  assert.equal(p.health.debtToEquity, 40.5);
  assert.equal(p.health.netDebt, 30000000000); // totalDebt - totalCash
  assert.equal(p.health.capexDerived, 30000000000); // operatingCashflow - freeCashflow
  assert.equal(p.dividend.fiveYearAvgDividendYield, 0.0085); // Yahoo gives 0.85 (percent) -> fraction
  assert.ok(Math.abs(p.ownership.publicDerivedPct - 0.17) < 1e-9);
  assert.equal(p.analyst.trend.buy, 7);
  assert.equal(p.earnings.quarterly[0].revenue, 200000000000);
  assert.equal(p.earnings.history[0].surprisePct, 0.027);
  assert.equal(p.earnings.trend[0].epsAverage, 82.4);
  assert.equal(p.calendar.nextEarningsDate, '2027-01-15');
  assert.equal(p.calendar.isEarningsDateEstimate, true);
  assert.equal(p.profile.summary, 'Fixture summary.');
  assert.equal(p.chart.ranges['1D'].length, 2);
  // missing fields stay null, never 0
  const empty = normalizeYahoo({ ...ITEM, symbol: 'EMPTY.NS' }, { price: { regularMarketPrice: { raw: 10 } } }, null, '2026-12-25T00:00:00.000Z');
  assert.equal(empty.valuation.peTrailing, null);
  assert.equal(empty.ownership.publicDerivedPct, null);
  assert.equal(empty.health.netDebt, null);
  assert.equal(empty.health.capexDerived, null);
});

test('index/ETF symbols keep their type and do not invent company ratios', () => {
  const idx = { symbol: '^NSEI', ticker: 'NSEI', name: 'NIFTY 50', exchange: 'NSE', exchangeLabel: 'NSE', type: 'index', currency: 'INR', aliases: [] };
  const p = normalizeYahoo(idx, { price: { longName: 'NIFTY 50', regularMarketPrice: { raw: 25280.4 }, regularMarketPreviousClose: { raw: 25526 }, regularMarketChange: { raw: -245.6 }, regularMarketChangePercent: { raw: -0.00962 }, currency: 'INR', exchangeName: 'NSI' } }, null, '2026-12-25T00:00:00.000Z');
  assert.equal(p.meta.type, 'index');
  assert.equal(p.meta.symbol, '^NSEI');
  assert.equal(p.meta.key, 'NSEI');
  assert.equal(p.quote.price, 25280.4);
  assert.equal(p.valuation.peTrailing, null);
  assert.equal(p.profitability.roe, null);
});

test('buildSearchItem produces the compact autosuggest record', () => {
  const p = normalizeYahoo(ITEM, QS_FIXTURE, buildChartRanges({ daily: Array.from({ length: 30 }, (_, i) => [i * 86400, 100 + i]), prevClose: 99 }), '2026-12-25T00:00:00.000Z');
  const s = buildSearchItem(ITEM, p);
  assert.equal(s.symbol, 'FIXTURE.NS');
  assert.equal(s.key, 'FIXTURE_NS');
  assert.equal(s.type, 'equity');
  assert.equal(s.price, 1234.5);
  assert.equal(s.pe, 20.5);
  assert.equal(s.evEbitda, 12.4);
  assert.equal(s.priceToBook, 3.1);
  assert.equal(s.spark.length, 12);
  assert.equal(s.spark[s.spark.length - 1], 129);
  assert.equal(s.aliases[0], 'Fixture');
  assert.equal(s.stale, false);
});

test('buildUniverse parses NSE CSV rows and adds curated aliases', () => {
  const csv = 'Company Name,Industry,Symbol,Series,ISIN Code\r\nReliance Industries Ltd.,Oil Gas & Consumable Fuels,RELIANCE,EQ,INE002A01018\r\nMahindra & Mahindra Ltd.,Automobile and Auto Components,M&M,EQ,INE101A01026\r\n';
  const u = buildUniverse(csv);
  assert.equal(u.counts.nse, 2);
  const rel = u.items.find(x => x.ticker === 'RELIANCE');
  assert.equal(rel.symbol, 'RELIANCE.NS');
  assert.equal(rel.isin, 'INE002A01018');
  assert.equal(rel.industry, 'Oil Gas & Consumable Fuels');
  assert.ok(rel.aliases.includes('RIL'));
  assert.ok(rel.aliases.includes('Reliance Industries'));
  const mm = u.items.find(x => x.ticker === 'M&M');
  assert.equal(mm.symbol, 'M&M.NS');
  assert.ok(mm.aliases.includes('Mahindra'));
  assert.ok(u.items.some(x => x.symbol === 'AAPL' && x.type === 'equity'));
  assert.ok(u.items.some(x => x.symbol === '^NSEI' && x.type === 'index'));
  assert.ok(u.items.some(x => x.symbol === 'NIFTYBEES.NS' && x.type === 'etf'));
});
