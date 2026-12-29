/* header/footer deploy QA — measures the new .sh-* header, sky toggle, drawer, footer card
   against the landing layout: collisions, sizes, console errors, drawer + toggle behaviour. */
import { chromium } from 'playwright-core';

const BASE = process.env.QABASE || 'http://127.0.0.1:8765/';
const shots = process.env.SHOTDIR || '.';
const out = [];

function log(m) { out.push(m); console.log(m); }

const browser = await chromium.launch({ channel: 'msedge', headless: true });
async function run(name, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);

  const m = await page.evaluate(() => {
    const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), vis: b.width > 0 && b.height > 0 }; };
    const overlap = (a, b) => a && b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const nav = r('.sh-nav'), word = r('.hero-word'), sky = r('#shSkyToggle'), mark = r('.float-logo');
    const cta = r('.topbar .pill-cta'), burger = r('#shBurger'), foot = r('.shf-card');
    const items = document.querySelectorAll('.sh-nav .item');
    const theme = document.documentElement.getAttribute('data-theme');
    return {
      nav, word, sky, mark, cta, burger, foot, items: items.length,
      itemCounts: Array.from(items).map((i) => i.getAttribute('data-desk')),
      navOverlapsWord: overlap(nav, word), markOverlapsNav: overlap(mark, nav),
      markOverlapsSky: overlap(mark, sky), skyH: sky && sky.h, skyW: sky && sky.w,
      burgerVisible: !!burger && burger.vis, footPos: foot && (foot.y + foot.h), theme,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  log(`[${name}] ${w}x${h} theme=${m.theme}`);
  log(`  nav=${JSON.stringify(m.nav)} sky=${JSON.stringify(m.sky)} mark=${JSON.stringify(m.mark)}`);
  log(`  word=${JSON.stringify(m.word)} items=${m.items} [${(m.itemCounts || []).join(',')}]`);
  log(`  navOverlapsWord=${m.navOverlapsWord} markOverlapsNav=${m.markOverlapsNav} markOverlapsSky=${m.markOverlapsSky} burgerVis=${m.burgerVisible} footBottom=${m.footPos} ovfX=${m.overflowX}`);
  await page.screenshot({ path: `${shots}/${name}.png` });

  if (w >= 1000) {
    // flip theme via sky toggle: page data-theme should change + aria-checked follow
    const before = await page.getAttribute('html', 'data-theme');
    await page.click('#shSkyToggle');
    await page.waitForTimeout(400);
    const after = await page.getAttribute('html', 'data-theme');
    const aria = await page.getAttribute('#shSkyToggle', 'aria-checked');
    log(`  sky: data-theme ${before} -> ${after}, aria-checked=${aria} ${before !== after ? 'OK' : 'FAIL'}`);
    await page.screenshot({ path: `${shots}/${name}-dark.png` });
    // over paper sections the bar flips to dark glass (data-bar=light) — catch it on scroll
    await page.evaluate(() => window.scrollTo(0, 2600));
    await page.waitForTimeout(900);
    let bar = await page.getAttribute('.topbar', 'data-bar');
    log(`  scroll 2600: data-bar=${bar}`);
    // #why pin area: pill material must follow data-bar too
    await page.evaluate(() => { document.getElementById('why')?.scrollIntoView(); window.scrollTo(0, window.scrollY + 300); });
    await page.waitForTimeout(900);
    bar = await page.getAttribute('.topbar', 'data-bar');
    const pillBg = await page.evaluate(() => getComputedStyle(document.querySelector('.sh-nav .pill')).backgroundColor);
    log(`  #why scroll: data-bar=${bar} pillBg=${pillBg} ${pillBg === 'rgba(18, 19, 24, 0.78)' ? 'OK' : 'CHECK'}`);
    await page.screenshot({ path: `${shots}/${name}-paper.png` });
    // footer card
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(900);
    const footVis = await page.evaluate(() => { const b = document.querySelector('.shf-card').getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0; });
    log(`  footer card visible at page end: ${footVis ? 'OK' : 'FAIL'}`);
    await page.screenshot({ path: `${shots}/${name}-footer.png` });
    // click Finance tab: spring plays, then navigation to the desk page (href assert)
    await page.click('.sh-nav .item[data-desk="finance"]');
    await page.waitForURL('**/finance/**', { timeout: 8000 }).catch(() => {});
    log(`  tab click: landed on ${page.url()} ${/finance/.test(page.url()) ? 'OK' : 'FAIL'}`);
  } else {
    // drawer: open via burger, check panel, close via Escape
    const vis0 = await page.evaluate(() => !document.getElementById('shMenuPanel').hidden);
    await page.click('#shBurger');
    await page.waitForTimeout(500);
    const vis1 = await page.evaluate(() => !document.getElementById('shMenuPanel').hidden);
    await page.screenshot({ path: `${shots}/${name}-drawer.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const vis2 = await page.evaluate(() => document.getElementById('shMenuPanel').hidden);
    log(`  drawer: initially-hidden=${!vis0} open=${vis1} closed-after-esc=${vis2} ${!vis0 && vis1 && vis2 ? 'OK' : 'FAIL'}`);
  }
  log(`  errors: ${errors.length ? errors.join(' | ') : '0'}`);
  await ctx.close();
}

await run('hh-1440', 1440, 900);
await run('hh-768', 768, 1024);
await run('hh-390', 390, 844);
await run('hh-320', 320, 640);
await browser.close();
const fs = await import('node:fs/promises');
await fs.writeFile(shots + '/report.txt', out.join('\n')).catch(() => {});
