async (page) => {
  const OUT = 'D:/project/website/.ai/qa/';
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(20000);
  const errs = [];
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  const report = {};
  try {
    await pg.goto('https://saralhelp.com/travel/?cb=' + Date.now(), { waitUntil: 'load', timeout: 45000 });
    await pg.waitForSelector('#bus', { state: 'attached' });
    await pg.waitForTimeout(2500);
    report.structure = await pg.evaluate(() => {
      const ids = ['train', 'rail-tools', 'flight', 'bus'];
      const order = ids.map((id) => { const el = document.getElementById(id); return el ? { id, top: Math.round(el.getBoundingClientRect().top + window.scrollY) } : { id, missing: true }; });
      const footerAfter = (() => {
        const f = document.querySelector('footer');
        const b = document.getElementById('bus');
        return f && b ? f.getBoundingClientRect().top + window.scrollY > b.getBoundingClientRect().top : null;
      })();
      return {
        order,
        cssLoaded: getComputedStyle(document.querySelector('.shb-console')).borderRadius,
        jsRan: !!document.querySelector('.shb-seat'),
        footerAfterBus: footerAfter,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        tabCount: document.querySelectorAll('#bus .shb-tab').length
      };
    });

    // live search on the production page
    await pg.evaluate(() => document.getElementById('bus').scrollIntoView());
    await pg.waitForTimeout(600);
    await pg.fill('#shbFrom', 'Bengaluru');
    await pg.fill('#shbTo', 'Chennai');
    await pg.click('[data-shb-find] .shb-go');
    await pg.waitForTimeout(9000);
    report.search = await pg.evaluate(() => ({
      rows: document.querySelectorAll('[data-shb-rows] .shb-row').length,
      route: (document.querySelector('[data-shb-route]') || {}).textContent,
      meta: (document.querySelector('[data-shb-meta]') || {}).textContent,
      notice: (document.querySelector('[data-shb-notice]') || {}).textContent
    }));
    await pg.waitForTimeout(400);
    await pg.locator('#shbPanFind').screenshot({ path: OUT + 'live-bus-find.png' });

    // mobile render of the real page
    await pg.setViewportSize({ width: 390, height: 900 });
    await pg.evaluate(() => { const s = document.getElementById('bus'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 90); });
    await pg.waitForTimeout(700);
    await pg.screenshot({ path: OUT + 'live-bus-390.png' });
    report.mobileOverflow = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

    // dark
    await pg.setViewportSize({ width: 1440, height: 1000 });
    await pg.evaluate(() => {
      const btn = [...document.querySelectorAll('button, a')].find((b) => /dark/i.test(b.getAttribute('aria-label') || b.textContent || ''));
      if (btn) btn.click();
    });
    await pg.waitForTimeout(900);
    report.themeAttr = await pg.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await pg.evaluate(() => { const s = document.getElementById('bus'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 90); });
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: OUT + 'live-bus-dark.png' });
  } catch (e) {
    report.stepError = e.message.split('\n')[0];
  }
  report.errors = errs.filter((e) => !/gis|analytics|doubleclick|clarity|beacon|favicon|third-party|ERR_BLOCKED|net::/i.test(e));
  report.allErrors = errs.length;
  await ctx.close().catch(() => {});
  return report;
}
