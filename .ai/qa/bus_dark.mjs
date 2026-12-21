async (page) => {
  const URL = 'http://127.0.0.1:4180/.ai/qa/bus-preview.html';
  const OUT = 'D:/project/website/.ai/qa/';
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1300 }, colorScheme: 'dark' });
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(15000);
  const report = {};
  try {
    await pg.goto(URL + '?t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 20000 });
    await pg.waitForSelector('#shbFrom');
    // the site toggles its theme with an attribute; emulate the same
    await pg.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await pg.waitForTimeout(500);

    // seat panel with a selected berth (settle the transition)
    await pg.click('#shbTabSeat');
    await pg.waitForTimeout(300);
    await pg.locator('[data-shb-deck] .shb-seat').nth(0).click();
    await pg.waitForTimeout(500);
    report.contrastDark = await pg.evaluate(() => {
      const toRgb = (s) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = s; return [0, 0, 0].map((_, i) => parseInt(c.fillStyle.slice(1 + i * 2, 3 + i * 2), 16)); };
      const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const bgOf = (el) => { let n = el; while (n && n !== document.documentElement) { const m = getComputedStyle(n).backgroundColor.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(',').map(Number); if (p.length < 4 || p[3] > 0.5) return p.slice(0, 3); } n = n.parentElement; } return [8, 18, 30]; };
      const ratio = (el) => { const L1 = lum(toRgb(getComputedStyle(el).color)), L2 = lum(bgOf(el)); return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100; };
      const pick = ['.shb-go', '.shb-seat.is-on', '.shb-tab', '.shb-tab.is-on', '.shb-book', '.shb-chip', '.shb-seat', '.shb-field label', '.shb-notice', '.shb-dock-links a', '.shb-opmeta', '.shb-fig-note', '.shb-coach-front', '.shb-deck-btn'];
      const out = {};
      for (const s of pick) { const el = document.querySelector(s); if (el) out[s] = ratio(el); }
      return out;
    });
    await pg.locator('#bus').screenshot({ path: OUT + 'bus-1440-dark-seat.png' });

    // sun panel: compass + legend in dark
    await pg.click('#shbTabSun');
    await pg.waitForTimeout(300);
    await pg.selectOption('#shbSunFrom', 'Delhi');
    await pg.selectOption('#shbSunTo', 'Mumbai');
    await pg.fill('#shbSunDate', '2026-12-24');
    await pg.fill('#shbSunTime', '08:00');
    await pg.click('[data-shb-sun] .shb-go');
    await pg.waitForTimeout(400);
    report.legend = await pg.evaluate(() => (document.querySelector('.shb-compass-key') || {}).textContent || 'MISSING');
    await pg.locator('#shbPanSun').screenshot({ path: OUT + 'bus-sun-dark.png' });

    // fare row in dark with results
    await pg.click('#shbTabFind');
    await pg.waitForTimeout(200);
    await pg.fill('#shbFrom', 'Hyderabad');
    await pg.fill('#shbTo', 'Vijayawada');
    await pg.fill('#shbDate', '2026-12-24');
    await pg.click('[data-shb-find] .shb-go');
    await pg.waitForTimeout(8000);
    report.darkRows = await pg.locator('[data-shb-rows] .shb-row').count();
    await pg.waitForTimeout(300);
    await pg.locator('#bus').screenshot({ path: OUT + 'bus-1440-dark-find.png' });

    // mobile dark
    await pg.setViewportSize({ width: 375, height: 1100 });
    await pg.evaluate(() => { const s = document.getElementById('bus'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 100); });
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: OUT + 'bus-375-dark.png' });
  } catch (e) {
    report.stepError = e.message.split('\n')[0];
  }
  await ctx.close().catch(() => {});
  return report;
}
