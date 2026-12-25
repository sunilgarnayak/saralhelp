// Unit checks for the all-symbols directory builder (pure core, no network).
// Run: node --test tests/all-symbols.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapSecTicker, buildDirectory, extractWikiRows, parseBseCsv, extractHtmlRows } from '../agent/finance/build-all-symbols.mjs';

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

const FTSE_FIXTURE = `{| class="wikitable sortable" id="constituents"
!|Company|| Ticker || ISIN
|-
|[[3i]]||III|| {{ISIN|GB00B1YW4409}}
|-
|[[Aberdeen Group]]||ABDN|| {{ISIN|GB00BF8K6K64}}
|-
|[[Shell plc|Shell]]|| SHEL || {{ISIN|GB00B03MLX29}}
|-`;

test('extractWikiRows: FTSE-style wikitable yields ticker+name, header skipped', () => {
  const rows = extractWikiRows(FTSE_FIXTURE, { tickerRe: /^[A-Z][A-Z0-9]{0,5}$/ });
  assert.deepEqual(rows, [
    { ticker: 'III', name: '3i' },
    { ticker: 'ABDN', name: 'Aberdeen Group' },
    { ticker: 'SHEL', name: 'Shell' },
  ]);
});

test('extractWikiRows: numeric HK tickers pad to 4 digits', () => {
  const rows = extractWikiRows('|-\n|[[Tencent]]||700|| x\n|-', { tickerRe: /^\d{1,5}$/, pad4: true });
  assert.deepEqual(rows, [{ ticker: '0700', name: 'Tencent' }]);
});

test('parseBseCsv: scrip code + name by header', () => {
  const csv = '"SCRIP CODE","SCRIP NAME","GROUP","FACE VALUE","ISIN NO"\n"500325","RELIANCE","A","10","INE002A01018"\n"500820","ASIANPAINT","A","1","INE021A01026"';
  const rows = parseBseCsv(csv);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { code: '500325', name: 'RELIANCE', isin: 'INE002A01018' });
});

test('extractHtmlRows: ASX ticker-first row', () => {
  const html = '<table><tr><td>CBA</td><td><a href="/wiki/Commonwealth_Bank">Commonwealth Bank</a></td><td>Financials</td></tr></table>';
  assert.deepEqual(extractHtmlRows(html, { tickerRe: /^[A-Z]{3,4}$/, suffix: '.AX' }), [{ ticker: 'CBA', name: 'Commonwealth Bank' }]);
});

test('extractHtmlRows: IBEX suffix-included ticker (SAN.MC -> SAN)', () => {
  const html = '<tr><td><a href="https://www.bolsamadrid.es/x">SAN.MC</a></td><td><a href="/wiki/Banco_Santander">Banco Santander</a></td><td>Financial Services</td></tr>';
  assert.deepEqual(extractHtmlRows(html, { tickerRe: /^[A-Z]{3,5}$/, suffix: '.MC' }), [{ ticker: 'SAN', name: 'Banco Santander' }]);
});

test('extractHtmlRows: Nikkei <li> list rows (TYO: 7203)', () => {
  const html = '<ul><li><a href="/wiki/Toyota">Toyota Motor</a> Corp. (<a href="/wiki/Tokyo_Stock_Exchange">TYO</a>: <a href="https://www2.jpx.co.jp/x">7203</a>)</li></ul>';
  assert.deepEqual(extractHtmlRows(html, { tickerRe: /^\d{4}$/, suffix: '.T' }), [{ ticker: '7203', name: 'Toyota Motor Corp.' }]);
});

test('extractHtmlRows: short company name does not shadow the real ticker cell (CAC Accor)', () => {
  const html = '<tr><td><a href="/wiki/Accor">Accor</a></td><td>Consumer Services</td><td>Hotels</td><td>AC.PA</td></tr>';
  assert.deepEqual(extractHtmlRows(html, { tickerRe: /^[A-Z][A-Z0-9]{0,5}$/, suffix: '.PA' }), [{ ticker: 'AC', name: 'Accor' }]);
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
