// End-to-end UI checks for the Stock Fundamentals dashboard (live site, real Playwright browser).
// Run: node tests/stock-fundamentals.ui.mjs
// Requires Playwright + Chrome; set PLAYWRIGHT_NODE_DIR to the folder containing node_modules/playwright
// if it is not in the local npx cache below.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const PW_DIR = process.env.PLAYWRIGHT_NODE_DIR || 'C:/Users/sunil/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/';
const require = createRequire(PW_DIR);
const { chromium } = require('playwright');
const BASE = (process.env.BASE_URL || 'https://saralhelp.com').replace(/\/$/, '');
const SHOTS = process.env.SAVE_SHOTS === '1' ? (process.env.SHOTS_DIR || 'C:/Users/sunil/AppData/Local/Temp/opencode/sfd-shots') : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
async function run(name, fn) {
  try { await fn(); console.log('PASS', name); passed++; }
  catch (e) { console.log('FAIL', name, '\n   ', String(e && e.stack || e).split('\n').slice(0, 4).join('\n    ')); failed++; }
}
const stripBom = (s) => (s && s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s);
const url = (hash) => BASE + '/finance/?cb=sfd-ui-' + Date.now() + hash;

async function newPage(browser, viewport = { width: 1440, height: 1000 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => page._errs.push('pageerror: ' + e.message.slice(0, 200)));
  return { ctx, page };
}
async function waitHead(page, re, timeout = 20000) {
  await page.waitForFunction((src) => { const el = document.querySelector('#sfdCoName'); return el && new RegExp(src, 'i').test(el.textContent); }, re instanceof RegExp ? re.source : re, { timeout });
  await page.waitForTimeout(500);
}
async function waitOptions(page, timeout = 8000) {
  await page.waitForFunction(() => document.querySelectorAll('#sfdListbox .sfd-opt').length > 0, { timeout });
}
async function searchPick(page, query, matchText, useClick = false) {
  await page.fill('#sfdQ', query);
  await waitOptions(page);
  if (matchText) {
    await page.waitForFunction((m) => [...document.querySelectorAll('#sfdListbox .sfd-opt')].some(o => new RegExp(m, 'i').test(o.innerText)), matchText, { timeout: 8000 });
  }
  if (useClick) {
    await page.evaluate((m) => {
      const els = [...document.querySelectorAll('#sfdListbox .sfd-opt')];
      const el = m ? els.find(o => new RegExp(m, 'i').test(o.innerText)) : els[0];
      if (el) el.click();
    }, matchText || '');
  } else {
    const idx = matchText ? await page.evaluate((m) => [...document.querySelectorAll('#sfdListbox .sfd-opt')].findIndex(o => new RegExp(m, 'i').test(o.innerText)), matchText) : 0;
    for (let i = 0; i <= idx; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const { ctx, page } = await newPage(browser);

  await run('deep link renders real dashboard with chart, diagrams, tabs, no overflow or console errors', async () => {
    await page.goto(url('#markets/stock-fundamentals?symbol=RELIANCE.NS'), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitHead(page, /Reliance Industries/);
    const r = await page.evaluate(() => ({
      ltp: document.querySelector('.sfd-ltp')?.textContent || '',
      asof: document.querySelector('.sfd-asof')?.textContent || '',
      status: document.querySelector('.sfd-badges')?.innerText || '',
      chart: !!document.querySelector('#sfdChartCanvas'),
      chartPixels: (() => { const c = document.querySelector('#sfdChartCanvas'); if (!c || !c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; })(),
      bubble: (document.getElementById('sfdOhlcLegend')?.innerText || '').trim(),
      chartBg: getComputedStyle(document.querySelector('.sfd-chartcard')).backgroundImage || getComputedStyle(document.querySelector('.sfd-chartcard')).backgroundColor,
      rise: document.querySelectorAll('.sfd-rise').length,
      diagrams: document.querySelectorAll('.sfd-diagram').length,
      tabs: document.querySelectorAll('.sfd-tab').length,
      tabVisible: [...document.querySelectorAll('.sfd-tabpanel')].filter(p => !p.hidden).length,
      ox: document.documentElement.scrollWidth - window.innerWidth,
      faq: (document.getElementById('mkFaq')?.innerText || '').length,
    }));
    assert.match(r.ltp, /₹/);
    assert.match(r.asof, /Last price/);
    assert.match(r.status, /Market closed|Delayed/);
    assert.equal(r.chart, true);
    assert.ok(r.chartPixels > 1000, 'candlestick canvas has drawn pixels: ' + r.chartPixels);
    assert.match(r.bubble, /O[\s\S]*H[\s\S]*L[\s\S]*C/, 'OHLC legend renders');
    assert.match(r.chartBg, /radial-gradient|linear-gradient/, 'dark chart cockpit styling applied');
    assert.ok(r.rise >= 4, 'cards carry reveal animation class');
    assert.equal(r.diagrams, 5);
    assert.equal(r.tabs, 5);
    assert.equal(r.tabVisible, 1);
    assert.equal(r.ox, 0);
    assert.ok(r.faq > 100, 'FAQ mounted');
    assert.deepEqual(page._errs, []);
    if (SHOTS) { await page.evaluate(() => { const e = document.querySelector('.sfd'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 195); }); await page.waitForTimeout(300); await page.screenshot({ path: SHOTS + '/ui-1440-top.png' }); }
  });

  await run('search combobox: / shortcut, debounce, ARIA, Arrow keys, Escape and Enter selection', async () => {
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'sfdQ');
    await page.keyboard.type('apple', { delay: 35 });
    await waitOptions(page);
    assert.match(await page.evaluate(() => document.querySelector('#sfdListbox .sfd-opt')?.innerText || ''), /Apple/i);
    assert.equal(await page.getAttribute('#sfdQ', 'aria-expanded'), 'true');
    await page.keyboard.press('ArrowDown');
    const active = await page.evaluate(() => { const id = document.querySelector('#sfdQ').getAttribute('aria-activedescendant'); return { id, text: id ? document.getElementById(id)?.innerText : '' }; });
    assert.ok(active.id && /Apple/i.test(active.text), 'active descendant points at Apple');
    assert.equal(await page.evaluate(() => document.querySelectorAll('#sfdListbox .sfd-opt[aria-selected="true"]').length), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelector('#sfdListbox').hidden), true);
    assert.equal(await page.getAttribute('#sfdQ', 'aria-expanded'), 'false');
    await page.fill('#sfdQ', 'tcs');
    await waitOptions(page);
    await searchPick(page, 'tcs', 'Tata Consultancy');
    await waitHead(page, /Tata Consultancy/);
    assert.match(await page.evaluate(() => location.hash), /symbol=TCS\.NS/);
    assert.deepEqual(page._errs, []);
  });

  await run('empty state names the query and suggests tickers', async () => {
    await page.fill('#sfdQ', 'zzzzqqq');
    await page.waitForSelector('#sfdListbox .sfd-liststate', { timeout: 8000 });
    const t = await page.locator('#sfdListbox .sfd-liststate').innerText();
    assert.match(t, /No company, index or ETF matches/);
    assert.match(t, /TCS/);
    await page.keyboard.press('Escape');
  });

  await run('index selection shows market-only view without company tabs', async () => {
    await page.focus('#sfdQ');
    await page.fill('#sfdQ', 'nifty 50');
    await waitOptions(page);
    await page.waitForFunction(() => /NIFTY 50/.test(document.querySelector('#sfdListbox .sfd-opt')?.innerText || ''), { timeout: 8000 });
    const firstOpt = await page.evaluate(() => document.querySelector('#sfdListbox .sfd-opt')?.innerText || '');
    assert.match(firstOpt, /^NSE[\s\S]*NIFTY 50/);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await waitHead(page, /NIFTY 50/);
    const r = await page.evaluate(() => ({
      diagrams: document.querySelectorAll('.sfd-diagram').length, tabs: document.querySelectorAll('.sfd-tab').length,
      chart: !!document.querySelector('#sfdChartCanvas'), text: document.querySelector('.sfd-diagram')?.innerText || '',
      ox: document.documentElement.scrollWidth - window.innerWidth, hash: location.hash,
    }));
    assert.equal(r.diagrams, 1);
    assert.equal(r.tabs, 0);
    assert.equal(r.chart, true);
    assert.match(r.text, /Fundamentals are not applicable to indices/);
    assert.equal(r.ox, 0);
    assert.match(r.hash, /symbol=%5ENSEI/);
  });

  await run('candlestick chart supports full-screen overlay, range switching and OHLCV data', async () => {
    await page.focus('#sfdQ');
    await searchPick(page, 'reliance', 'Reliance Industries', true);
    await waitHead(page, /Reliance Industries/);
    const data = await page.evaluate(() => {
      const ov = window.SHStockDesk._state.overview;
      const bars = window.SHStockDesk._charts.normalizeBars(ov, window.SHStockDesk._state.range);
      return { n: bars.length, sample: bars[Math.floor(bars.length / 2)], legend: document.getElementById('sfdOhlcLegend').innerText };
    });
    assert.ok(data.n > 20, 'candle series has bars: ' + data.n);
    assert.ok(['o', 'h', 'l', 'c'].every(k => typeof data.sample[k] === 'number'), 'OHLC values present');
    assert.ok(data.sample.h >= Math.max(data.sample.o, data.sample.c) && data.sample.l <= Math.min(data.sample.o, data.sample.c), 'high/low bracket open/close');
    await page.click('.sfd-tf[data-range="1D"]');
    await page.waitForTimeout(700);
    const d1 = await page.evaluate(() => ({ pressed: document.querySelector('.sfd-tf[data-range="1D"]').getAttribute('aria-pressed'), n: window.SHStockDesk._charts.normalizeBars(window.SHStockDesk._state.overview, '1D').length, summary: document.getElementById('sfdChartSummary').innerText }));
    assert.equal(d1.pressed, 'true');
    assert.ok(d1.n >= 2);
    assert.match(d1.summary, /1D return/);
    // full-screen overlay
    await page.click('[data-fs]');
    await page.waitForSelector('.sfd-fs', { timeout: 5000 });
    await page.waitForTimeout(500);
    const fs = await page.evaluate(() => {
      const el = document.querySelector('.sfd-fs'); const cv = document.querySelector('#sfdFsCanvas');
      return { role: el?.getAttribute('role'), modal: el?.getAttribute('aria-modal'), cw: cv?.width || 0, ch: cv?.height || 0, bodyLock: document.body.classList.contains('sfd-fs-open'), closeFocused: document.activeElement?.hasAttribute('data-fs-close'), legend: (document.getElementById('sfdFsLegend')?.innerText || '').length, ranges: el ? el.querySelectorAll('[data-range]').length : 0, ox: document.documentElement.scrollWidth - window.innerWidth };
    });
    assert.equal(fs.role, 'dialog'); assert.equal(fs.modal, 'true');
    assert.ok(fs.cw > 400 && fs.ch > 200, 'full-screen canvas sized: ' + fs.cw + 'x' + fs.ch);
    assert.equal(fs.bodyLock, true); assert.equal(fs.closeFocused, true);
    assert.ok(fs.legend > 10); assert.equal(fs.ranges, 8); assert.equal(fs.ox, 0);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    const closed = await page.evaluate(() => ({ exists: !!document.querySelector('.sfd-fs'), bodyLock: document.body.classList.contains('sfd-fs-open'), focusFs: document.activeElement?.hasAttribute('data-fs') }));
    assert.equal(closed.exists, false); assert.equal(closed.bodyLock, false); assert.equal(closed.focusFs, true);
    await page.click('.sfd-tf[data-range="1Y"]');
    await page.waitForTimeout(300);
    assert.deepEqual(page._errs, []);
  });

  await run('stale-data banner appears when snapshot is older than 36 hours', async () => {
    await page.route('**/company/TCS.NS/overview*', async route => {
      const resp = await route.fetch();
      const j = JSON.parse(stripBom(await resp.text()));
      j.meta.stale = true; j.meta.staleHours = 48.2;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    });
    await page.evaluate(() => { try { delete window.SHStockDesk._state.companyCache['TCS.NS']; } catch (e) {} });
    await page.focus('#sfdQ');
    await searchPick(page, 'tcs', 'Tata Consultancy', true);
    await waitHead(page, /Tata Consultancy/);
    const banner = await page.locator('.sfd-banner-warn').innerText();
    assert.match(banner, /about 48 hours old/);
    assert.match(banner, /historical/);
    await page.unroute('**/company/TCS.NS/overview*');
  });

  await run('error state shows retry, retry recovers, and no page exceptions occur', async () => {
    const errsBefore = page._errs.length;
    await page.route('**/company/INFY.NS/overview*', route => route.abort());
    await page.evaluate(() => { try { delete window.SHStockDesk._state.companyCache['INFY.NS']; } catch (e) {} });
    await page.focus('#sfdQ');
    await searchPick(page, 'infosys', 'Infosys', true);
    await page.waitForSelector('.sfd-error', { timeout: 10000 });
    assert.match(await page.locator('.sfd-error h3').innerText(), /could not be loaded/);
    assert.equal(await page.locator('[data-retry]').count(), 1);
    await page.unroute('**/company/INFY.NS/overview*');
    await page.click('[data-retry]');
    await waitHead(page, /Infosys/);
    assert.equal(await page.locator('.sfd-error').count(), 0);
    const added = page._errs.slice(errsBefore);
    assert.ok(added.every(m => /ERR_FAILED|Failed to load resource/.test(m)), 'only the deliberate aborted request logged an error: ' + JSON.stringify(added));
  });

  await run('statement tabs are keyboard operable and CSV export downloads the visible table', async () => {
    await page.click('.sfd-tab[data-tab="income"]');
    await page.waitForTimeout(150);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-tab')), 'balance');
    assert.equal(await page.evaluate(() => document.querySelector('.sfd-tab[aria-selected="true"]')?.getAttribute('data-tab')), 'balance');
    assert.equal(await page.evaluate(() => document.querySelector('.sfd-tabpanel:not([hidden])')?.id), 'sfdPanel-balance');
    await page.click('.sfd-tab[data-tab="ratios"]');
    await page.waitForTimeout(250);
    assert.ok((await page.locator('#sfdPanel-ratios .sfd-rrow').count()) >= 20);
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('[data-csv]')]);
    assert.equal(download.suggestedFilename(), 'ratios.csv');
    const p = await download.path();
    const csv = fs.readFileSync(p, 'utf8');
    assert.match(csv, /P\/E \(trailing\)/);
    assert.match(csv, /What it means/);
  });

  await run('watchlist and compare-peers toggles work and persist watchlist', async () => {
    await page.evaluate(() => localStorage.removeItem('shfd_watch_v1'));
    await page.click('[data-watch]');
    assert.equal(await page.getAttribute('[data-watch]', 'aria-pressed'), 'true');
    assert.match(await page.locator('[data-watch]').innerText(), /In watchlist/);
    assert.match(await page.evaluate(() => localStorage.getItem('shfd_watch_v1') || ''), /INFY\.NS|TCS\.NS|RELIANCE\.NS/);
    await page.click('[data-watch]');
    assert.equal(await page.getAttribute('[data-watch]', 'aria-pressed'), 'false');
    const before = await page.evaluate(() => document.getElementById('sfdPeerCard')?.hidden);
    await page.click('[data-compare-toggle]');
    assert.notEqual(await page.evaluate(() => document.getElementById('sfdPeerCard')?.hidden), before);
    await page.click('[data-compare-toggle]');
    assert.equal(await page.evaluate(() => document.getElementById('sfdPeerCard')?.hidden), before);
    await page.evaluate(() => localStorage.removeItem('shfd_watch_v1'));
  });
  await ctx.close();

  await run('mobile 375: no horizontal overflow, 16px input, 44px touch targets, scrollable diagrams', async () => {
    const { ctx: c, page: p } = await newPage(browser, { width: 375, height: 800 });
    await p.goto(url('#markets/stock-fundamentals?symbol=AAPL'), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitHead(p, /Apple/);
    const r = await p.evaluate(() => {
      const h = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : null; };
      const card = document.querySelector('.sfd-headcard').getBoundingClientRect();
      const d = document.querySelector('.sfd-dchart');
      return {
        ox: document.documentElement.scrollWidth - window.innerWidth,
        cardRight: Math.round(card.right), vw: window.innerWidth,
        inputFont: parseFloat(getComputedStyle(document.querySelector('#sfdQ')).fontSize),
        targets: { tf: h('.sfd-tf'), tab: h('.sfd-tab'), btn: h('.sfd-btn'), toggle: h('.sfd-toggle button'), seg: h('.sfd-seg button'), peer: h('.sfd-peerchip'), fs: h('.sfd-fsbtn') },
        dchartScroll: d ? d.scrollWidth > d.clientWidth : false,
        ltp: document.querySelector('.sfd-ltp')?.textContent || '',
      };
    });
    assert.equal(r.ox, 0);
    assert.ok(r.cardRight <= r.vw, 'header card fits viewport');
    assert.ok(r.inputFont >= 16, 'input font >= 16px to avoid iOS zoom');
    for (const [k, v] of Object.entries(r.targets)) if (v != null) assert.ok(v >= 44, k + ' target is ' + v + 'px, expected >= 44px');
    assert.equal(r.dchartScroll, true, 'diagram scrolls inside its wrapper on narrow screens');
    assert.match(r.ltp, /\$/);
    assert.deepEqual(p._errs, []);
    if (SHOTS) { await p.evaluate(() => { const e = document.querySelector('.sfd'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 160); }); await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/ui-375-top.png' }); }
    await c.close();
  });

  await run('dark theme at 1440: dark surfaces, readable tokens, zero overflow', async () => {
    const { ctx: c, page: p } = await newPage(browser, { width: 1440, height: 1000 });
    await p.goto(url('#markets/stock-fundamentals?symbol=HDFCBANK.NS'), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); document.body.classList.add('dark'); });
    await waitHead(p, /HDFC Bank/);
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const card = document.querySelector('.sfd-card'); const cs = getComputedStyle(card);
      const input = document.querySelector('#sfdQ'); const is = getComputedStyle(input);
      return { ox: document.documentElement.scrollWidth - window.innerWidth, bg: cs.backgroundColor, color: cs.color, inputColor: is.color, diagrams: document.querySelectorAll('.sfd-diagram').length };
    });
    assert.equal(r.ox, 0);
    assert.notEqual(r.bg, 'rgb(255, 255, 255)');
    assert.match(r.color, /rgb\(2\d\d, 2\d\d, 2\d\d\)/);
    assert.equal(r.diagrams, 5);
    assert.deepEqual(p._errs, []);
    if (SHOTS) { await p.evaluate(() => { const e = document.querySelector('.sfd'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 195); }); await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/ui-1440-dark.png' }); }
    await c.close();
  });
} finally {
  await browser.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
