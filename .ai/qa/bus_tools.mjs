async (page) => {
  const URL = 'http://127.0.0.1:4180/.ai/qa/bus-preview.html';
  const OUT = 'D:/project/website/.ai/qa/';
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  pg.setDefaultTimeout(15000);

  const T = (sel) => pg.evaluate((s) => {
    const el = document.querySelector(s);
    return el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 600) : 'MISSING';
  }, sel);
  const SHOWN = (sel) => pg.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return 'MISSING';
    return el.getClientRects().length ? 'shown' : 'hidden';
  }, sel);

  const report = { tools: {}, errors: [] };
  try {
    await pg.goto(URL + '?t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 20000 });
    await pg.waitForSelector('#shbFrom');
    await pg.waitForTimeout(600);

    // ---------- 1. live search ----------
    await pg.fill('#shbFrom', 'Hyderabad');
    await pg.fill('#shbTo', 'Vijayawada');
    await pg.fill('#shbDate', '2026-12-24');
    await pg.click('[data-shb-find] .shb-go');
    await pg.waitForTimeout(8000);
    report.tools.search = {
      rows: await pg.locator('[data-shb-rows] .shb-row').count(),
      route: await T('[data-shb-route]'),
      meta: await T('[data-shb-meta]'),
      notice: await T('[data-shb-notice]'),
      chips: await pg.locator('[data-shb-chips] .shb-chip').count(),
      firstRow: await T('[data-shb-rows] .shb-row:first-child'),
      firstHref: (await pg.locator('[data-shb-rows] .shb-book').count()) ? await pg.locator('[data-shb-rows] .shb-book').first().getAttribute('href') : 'NO-BOOK-LINKS',
      more: await SHOWN('[data-shb-more]'),
      emoji: await pg.evaluate(() => /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/u.test((document.querySelector('[data-shb-ledger]') || {}).textContent || '')),
      notesLeak: await pg.evaluate(() => /busRef|assistant notes|FACTS|NEXT:/.test((document.getElementById('shbPanFind') || {}).textContent || '')),
      rowH: await pg.evaluate(() => { const r = document.querySelector('.shb-row'); return r ? Math.round(r.getBoundingClientRect().height) : 0; })
    };
    await pg.waitForTimeout(300);
    await pg.locator('#shbPanFind').screenshot({ path: OUT + 'bus-find-results.png' });

    if ((await SHOWN('[data-shb-more]')) === 'shown') {
      await pg.click('[data-shb-more]');
      await pg.waitForTimeout(7000);
      report.tools.search.rowsAfterMore = await pg.locator('[data-shb-rows] .shb-row').count();
    }
    const chip = pg.locator('[data-shb-chips] .shb-chip').first();
    if (await chip.count()) { await chip.click(); await pg.waitForTimeout(8000); }
    report.tools.search.chipRows = await pg.locator('[data-shb-rows] .shb-row').count();

    await pg.fill('#shbFrom', '');
    await pg.click('[data-shb-find] .shb-go');
    await pg.waitForTimeout(600);
    report.tools.search.emptyGuard = await T('[data-shb-notice]');
    await pg.fill('#shbFrom', 'Hyderabad');

    // ---------- 2. refund ----------
    await pg.click('#shbTabRefund');
    await pg.waitForTimeout(300);
    await pg.fill('#shbRefDep', '2026-12-24');
    await pg.fill('#shbRefTime', '22:00');
    await pg.fill('#shbRefFare', '1200');
    await pg.click('[data-shb-refund] .shb-go');
    await pg.waitForTimeout(400);
    report.tools.refund = { fig: await T('[data-shb-refund-out]'), note: await T('[data-shb-refund-note]') };
    await pg.selectOption('#shbRefPolicy', 'own');
    report.tools.refund.ownShown = await SHOWN('[data-shb-own-pct]');
    await pg.fill('#shbRefOwn', '12');
    await pg.fill('#shbRefPct', '50');
    await pg.click('[data-shb-refund] .shb-go');
    await pg.waitForTimeout(400);
    report.tools.refund.ownFig = await T('[data-shb-refund-out]');
    await pg.waitForTimeout(200);
    await pg.locator('#shbPanRefund').screenshot({ path: OUT + 'bus-refund.png' });

    // ---------- 3. boarding ----------
    await pg.click('#shbTabBoard');
    await pg.waitForTimeout(300);
    await pg.fill('#shbBrdDate', '2026-12-24');
    await pg.fill('#shbBrdTime', '22:00');
    await pg.fill('#shbBrdTravel', '25');
    await pg.click('[data-shb-board] .shb-go');
    await pg.waitForTimeout(400);
    report.tools.board = {
      fig: await T('[data-shb-board-out]'),
      steps: await pg.locator('[data-shb-board-steps] .shb-step').count(),
      ics: await SHOWN('[data-shb-board-ics]'),
      noteOnOwnLine: await pg.evaluate(() => {
        const n = document.querySelector('[data-shb-board-out] .shb-fig-note');
        const main = document.querySelector('[data-shb-board-out] .shb-fig-main');
        return n && main ? n.getBoundingClientRect().top > main.getBoundingClientRect().bottom - 4 : null;
      })
    };
    await pg.locator('#shbPanBoard').screenshot({ path: OUT + 'bus-board.png' });

    // ---------- 4. seat map ----------
    await pg.click('#shbTabSeat');
    await pg.waitForTimeout(300);
    report.tools.seat = { seats2x2: await pg.locator('[data-shb-deck] .shb-seat').count() };
    await pg.locator('[data-shb-deck] .shb-seat').nth(5).click();
    await pg.waitForTimeout(400);
    report.tools.seat.aisleRead = await T('[data-shb-seat-read]');
    await pg.locator('[data-shb-deck] .shb-seat').nth(0).click();
    await pg.waitForTimeout(400);
    report.tools.seat.windowRead = await T('[data-shb-seat-read]');
    await pg.selectOption('#shbSeatLayout', '2+1');
    await pg.waitForTimeout(300);
    await pg.locator('[data-shb-decks] .shb-deck-btn').nth(1).click();
    await pg.waitForTimeout(300);
    report.tools.seat.seats2x1upper = await pg.locator('[data-shb-deck] .shb-seat').count();
    await pg.locator('[data-shb-deck] .shb-seat').nth(0).click();
    await pg.waitForTimeout(400);
    report.tools.seat.upperRead = await T('[data-shb-seat-read]');
    await pg.locator('#shbPanSeat').screenshot({ path: OUT + 'bus-seat.png' });

    // ---------- 5. sun ----------
    await pg.click('#shbTabSun');
    await pg.waitForTimeout(300);
    await pg.selectOption('#shbSunFrom', 'Delhi');
    await pg.selectOption('#shbSunTo', 'Mumbai');
    await pg.fill('#shbSunDate', '2026-12-24');
    await pg.fill('#shbSunTime', '08:00');
    await pg.click('[data-shb-sun] .shb-go');
    await pg.waitForTimeout(400);
    report.tools.sun = {
      fig: await T('[data-shb-sun-out]'),
      compassLabel: await pg.locator('[data-shb-compass] svg').getAttribute('aria-label'),
      circleFill: await pg.evaluate(() => getComputedStyle(document.querySelector('[data-shb-compass] .shb-axis')).fill)
    };
    await pg.locator('#shbPanSun').screenshot({ path: OUT + 'bus-sun.png' });

    // ---------- 6. cost ----------
    await pg.click('#shbTabCost');
    await pg.waitForTimeout(300);
    await pg.fill('#shbCostFare', '1200');
    await pg.fill('#shbCostSeats', '2');
    await pg.click('[data-shb-cost] .shb-go');
    await pg.waitForTimeout(400);
    report.tools.cost = { ac: await T('[data-shb-cost-out]') };
    await pg.selectOption('#shbCostType', 'nonac');
    await pg.selectOption('#shbCostWay', 'return');
    await pg.fill('#shbCostFee', '30');
    await pg.click('[data-shb-cost] .shb-go');
    await pg.waitForTimeout(300);
    report.tools.cost.nonacReturn = await T('[data-shb-cost-out]');
    await pg.locator('#shbPanCost').screenshot({ path: OUT + 'bus-cost.png' });

    // ---------- 7. coach terms ----------
    await pg.click('#shbTabCoach');
    await pg.waitForTimeout(300);
    report.tools.coach = { terms: await pg.locator('#shbPanCoach dt').count() };

    // ---------- keyboard ----------
    await pg.locator('#shbTabCoach').focus();
    await pg.keyboard.press('ArrowLeft');
    await pg.waitForTimeout(200);
    report.tools.keyboard = await pg.evaluate(() => ({ focused: document.activeElement.id, selected: (document.querySelector('#bus [role="tab"][aria-selected="true"]') || {}).id }));

    // ---------- dock ----------
    report.dock = await pg.evaluate(() => ({
      links: [...document.querySelectorAll('.shb-dock-links a')].map((a) => a.getAttribute('href')),
      h3: [...document.querySelectorAll('.shb-dock h3')].map((h) => h.textContent)
    }));

    // ---------- contrast (light) ----------
    report.contrast = await pg.evaluate(() => {
      const toRgb = (s) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = s; return [0, 0, 0].map((_, i) => parseInt(c.fillStyle.slice(1 + i * 2, 3 + i * 2), 16)); };
      const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const bgOf = (el) => { let n = el; while (n && n !== document.documentElement) { const m = getComputedStyle(n).backgroundColor.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(',').map(Number); if (p.length < 4 || p[3] > 0.9) return p.slice(0, 3); } n = n.parentElement; } return [255, 255, 255]; };
      const ratio = (el) => { const L1 = lum(toRgb(getComputedStyle(el).color)), L2 = lum(bgOf(el)); return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100; };
      const pick = ['#bus > .shb-lede', '.shb-key-meta', '.shb-opmeta', '.shb-arr', '.shb-field label', '.shb-notice', '.shb-fig-note', '.shb-dock-src', '.shb-dock p', '.shb-terms dd', '.shb-chip', '.shb-book', '.shb-dock-links a', '.shb-price', '.shb-go', '.shb-tab.is-on'];
      const out = {};
      for (const s of pick) { const el = document.querySelector(s); if (el) out[s] = ratio(el); }
      return out;
    });
  } catch (e) {
    report.stepError = e.message.split('\n')[0];
  }
  report.errors = errs.filter((e) => !/net::|Failed to load resource|favicon/i.test(e));
  report.allConsoleErrors = errs;
  await ctx.close().catch(() => {});
  return report;
}
