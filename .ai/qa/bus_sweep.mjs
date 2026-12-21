async (page) => {
  const URL = 'http://127.0.0.1:4180/.ai/qa/bus-preview.html';
  const OUT = 'D:/project/website/.ai/qa/';
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(15000);
  const report = { widths: {} };
  try {
    await pg.goto(URL + '?t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 20000 });
    await pg.waitForSelector('#shbFrom');
    await pg.waitForTimeout(500);
    for (const w of [1440, 1024, 768, 375, 320]) {
      await pg.setViewportSize({ width: w, height: 950 });
      await pg.waitForTimeout(350);
      report.widths[w] = await pg.evaluate(() => {
        const s = document.getElementById('bus');
        const host = s.getBoundingClientRect();
        const scrollBox = (el) => { const t = document.querySelector(el); return t ? getComputedStyle(t).overflowX : 'none'; };
        let worst = null;
        for (const el of s.querySelectorAll('*')) {
          const r = el.getBoundingClientRect();
          if (!r.width) continue;
          // ignore children of the horizontally scrolling tab strip
          if (el.closest('.shb-tabs')) continue;
          const over = Math.round(Math.max(r.right - host.right, host.left - r.left));
          if (over > 1 && (!worst || over > worst.over)) worst = { over, cls: String(el.className).slice(0, 40), tag: el.tagName };
        }
        return {
          docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          sectionOverflow: worst,
          sectionW: Math.round(host.width),
          tabStripOverflowX: scrollBox('.shb-tabs'),
          tabsScrollable: (() => { const t = document.querySelector('.shb-tabs'); return t ? t.scrollWidth > t.clientWidth : null; })()
        };
      });
      if (w <= 768) {
        await pg.evaluate(() => { const s = document.getElementById('bus'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 110); });
        await pg.waitForTimeout(400);
        await pg.screenshot({ path: OUT + `bus-${w}-light.png` });
      } else {
        await pg.locator('#bus').screenshot({ path: OUT + `bus-${w}-light.png` });
      }
    }
  } catch (e) {
    report.stepError = e.message.split('\n')[0];
  }
  await ctx.close().catch(() => {});
  return report;
}
