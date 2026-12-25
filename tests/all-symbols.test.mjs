// Unit checks for the all-symbols directory builder (pure core, no network).
// Run: node --test tests/all-symbols.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapSecTicker, buildDirectory } from '../agent/finance/build-all-symbols.mjs';

test('SEC tickers map to Yahoo form (slash classes become dashes)', () => {
  assert.equal(mapSecTicker('BRK/B'), 'BRK-B');
  assert.equal(mapSecTicker('BF/A'), 'BF-A');
  assert.equal(mapSecTicker('AAPL'), 'AAPL');
  assert.equal(mapSecTicker('brk/b'), 'BRK-B');
});

const nseCsv = [
  'Company Name,Industry,Symbol,Series,ISIN',
  'Reliance Industries Ltd.,Energy,RELIANCE,EQ,INE002A01018',
  'Tata Consultancy Services Ltd.,IT,TCS,EQ,INE467B01029',
].join('\n');

test('buildDirectory: US from SEC, IN from NSE, GLOBAL curated de-duped', () => {
  const d = buildDirectory({
    sec: [
      { ticker: 'BRK/B', title: 'BERKSHIRE HATHAWAY INC' },
      { ticker: 'AAPL', title: 'Apple Inc.' },
    ],
    nseCsvs: [{ file: 'ind_nifty500list.csv', text: nseCsv }],
    curated: {
      equities: [['AAPL', 'Apple Inc.', 'NASDAQ'], ['TSM', 'Taiwan Semiconductor', 'NYSE']],
      indices: [['^NSEI', 'NIFTY 50', 'NSE', 'India']],
      etfs: [['SPY', 'SPDR S&P 500 ETF', 'NYSE']],
    },
  });
  const us = d.chunks.US.rows, inn = d.chunks.IN.rows, gl = d.chunks.GLOBAL.rows;
  assert.ok(us.some(r => r[0] === 'BRK-B' && r[2] === 'US' && r[3] === 'USD' && r[4] === 'equity'), 'BRK-B US row');
  assert.ok(us.some(r => r[0] === 'AAPL'), 'AAPL in US chunk (SEC wins)');
  assert.ok(inn.some(r => r[0] === 'RELIANCE.NS' && r[2] === 'NSE' && r[3] === 'INR'), 'RELIANCE.NS row');
  assert.ok(inn.some(r => r[0] === 'TCS.NS'), 'TCS.NS row');
  assert.ok(!gl.some(r => r[0] === 'AAPL'), 'GLOBAL excludes SEC dupes');
  assert.ok(gl.some(r => r[0] === 'TSM'), 'GLOBAL keeps curated non-SEC');
  assert.ok(gl.some(r => r[0] === '^NSEI' && r[4] === 'index'), 'index row typed');
  assert.ok(gl.some(r => r[0] === 'SPY' && r[4] === 'etf'), 'etf row typed');
  assert.equal(d.manifest.counts.US, 2);
  assert.equal(d.manifest.counts.IN, 2);
});

test('buildDirectory: duplicate NSE rows across index lists collapse', () => {
  const d = buildDirectory({
    sec: [],
    nseCsvs: [
      { file: 'a.csv', text: nseCsv },
      { file: 'b.csv', text: nseCsv },
    ],
    curated: { equities: [], indices: [], etfs: [] },
  });
  assert.equal(d.chunks.IN.rows.length, 2);
});
