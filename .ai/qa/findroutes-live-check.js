async (page) => {
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });

  const url = 'https://saralhelp.com/travel/?cb=' + Date.now() + '#find-routes';
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.bringToFront();
  await p.waitForTimeout(4000);

  const refs = await p.evaluate(() => ({
    js: [...document.scripts].map((s) => s.src).filter((s) => /find-routes/.test(s)),
    css: [...document.styleSheets].map((s) => s.href).filter((h) => h && /find-routes/.test(h))
  }));

  const pick = async (id, text) => p.evaluate(async ({ id, text }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const inp = document.getElementById(id);
    inp.focus(); inp.click(); inp.value = text;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < 30; i++) {
      await sleep(300);
      const li = [...document.querySelectorAll('#' + id + 'List li.shfr-opt')]
        .find((n) => (n.querySelector('.shfr-opt-label') || {}).textContent === text);
      if (li) { li.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); await sleep(300); return true; }
    }
    return false;
  }, { id, text });

  await pick('frFrom', 'Pune');
  await pick('frTo', 'Bhubaneswar');
  await p.evaluate(() => {
    document.getElementById('frDate').value = '2026-12-25';
    document.getElementById('frTravellers').value = '2';
    document.getElementById('frGo').click();
  });
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(2000);
    const s = await p.evaluate(() => document.getElementById('frStatus').textContent.trim());
    if (i > 3 && /Found|No train, bus|went wrong/i.test(s) && /flight|rail/i.test(s)) break;
  }
  await p.waitForTimeout(4000);

  const cards = await p.evaluate(() => [...document.querySelectorAll('#frCards .shfr-card')].map((c) => ({ cls: c.className.replace('shfr-card', '').trim(), text: c.textContent.replace(/\s+/g, ' ').trim().slice(0, 180) })));
  const status = await p.evaluate(() => document.getElementById('frStatus').textContent.trim());

  /* select the flight plan, wait for the map label */
  await p.evaluate(() => {
    const c = [...document.querySelectorAll('#frCards .shfr-card')].find((n) => n.className.includes('--multi'));
    if (c) c.click();
  });
  let mapLabel = '';
  for (let i = 0; i < 25; i++) {
    await p.waitForTimeout(1000);
    mapLabel = await p.evaluate(() => {
      const el = document.getElementById('frMap');
      return el && !el.hidden ? el.getAttribute('aria-label') : 'hidden';
    });
    if (/selected plan/.test(mapLabel)) break;
  }
  await p.evaluate(() => document.getElementById('frMap').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'D:/project/website/.ai/qa/fr-live-map-1440.png' });

  /* dark */
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await p.waitForTimeout(4000);
  await p.screenshot({ path: 'D:/project/website/.ai/qa/fr-live-map-1440-dark.png' });
  const darkBg = await p.evaluate(() => getComputedStyle(document.querySelector('#frMap .maplibregl-canvas') || document.body).backgroundColor);
  await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
  await p.waitForTimeout(1500);

  /* widths */
  const widths = {};
  for (const w of [768, 375, 320]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(800);
    widths[w] = await p.evaluate(() => ({
      doc: document.documentElement.scrollWidth, inner: window.innerWidth,
      narrowest: Math.min(...[...document.querySelectorAll('#find-routes .shfr-plan, #find-routes .shfr-map-wrap, #find-routes .shfr-form')].map((n) => Math.round(n.getBoundingClientRect().width)))
    }));
  }
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.waitForTimeout(800);

  await ctx.close();
  return { refs, status, cards, mapLabel, darkBg, widths, errs: errs.filter((e) => !/favicon|third-party|google/i.test(e)).slice(0, 8) };
}
