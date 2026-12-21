async (page) => {
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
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
  for (let i = 0; i < 30; i++) {
    await p.waitForTimeout(2000);
    const s = await p.evaluate(() => document.getElementById('frStatus').textContent.trim());
    if (i > 3 && /Found|No train, bus|went wrong/i.test(s) && /flight|rail/i.test(s)) break;
  }
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const c = [...document.querySelectorAll('#frCards .shfr-card')].find((n) => n.className.includes('--road'));
    if (c) c.click();
  });
  await p.waitForTimeout(2500);
  const text = await p.evaluate(() => {
    const steps = [...document.querySelectorAll('#frTimeline .shfr-step')];
    const idx = steps.findIndex((s) => /Overnight stop/.test(s.textContent));
    return idx >= 0 ? steps[idx].textContent.replace(/\s+/g, ' ').trim() : 'none';
  });
  await ctx.close();
  return text;
}
