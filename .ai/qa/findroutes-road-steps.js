async (page) => {
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));

  await p.goto('https://saralhelp.com/travel/?cb=' + Date.now() + '#find-routes', { waitUntil: 'domcontentloaded' });
  await p.bringToFront();
  await p.waitForTimeout(4000);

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
  await p.waitForTimeout(3000);

  const clicked = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#frCards .shfr-card')].find((n) => n.className.includes('--road'));
    if (!c) return false;
    c.click();
    return true;
  });
  await p.waitForTimeout(2500);

  const out = await p.evaluate(() => ({
    steps: [...document.querySelectorAll('#frTimeline .shfr-step')].map((n) => n.textContent.replace(/\s+/g, ' ').trim().slice(0, 90)),
    badge: (document.querySelector('#frCards .shfr-card--road .shfr-badge') || {}).textContent,
    night: /night|halt|sleep|stop for the night|overnight/i.test(document.getElementById('frTimeline').textContent)
  }));
  await p.evaluate(() => document.getElementById('frTimeline').scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'D:/project/website/.ai/qa/fr-live-road-steps.png' });
  await ctx.close();
  return { clicked, ...out, errs: errs.slice(0, 5) };
}
