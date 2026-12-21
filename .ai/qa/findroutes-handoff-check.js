async (page) => {
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/CORS|ERR_FAILED|Access to|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 140)); });

  const pick = async (id, text) => p.evaluate(async ({ id, text }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const inp = document.getElementById(id);
    inp.focus(); inp.click(); inp.value = text;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < 25; i++) {
      await sleep(300);
      const li = [...document.querySelectorAll('#' + id + 'List li.shfr-opt')]
        .find((n) => (n.querySelector('.shfr-opt-label') || {}).textContent === text);
      if (li) { li.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); await sleep(250); return true; }
    }
    return false;
  }, { id, text });

  const search = async (from, to) => {
    await p.goto('http://127.0.0.1:4190/travel/?cb=' + Date.now() + '#find-routes', { waitUntil: 'domcontentloaded' });
    await p.bringToFront();
    await p.waitForTimeout(2500);
    await pick('frFrom', from);
    await pick('frTo', to);
    await p.evaluate(() => {
      document.getElementById('frDate').value = '2026-12-25';
      document.getElementById('frTravellers').value = '2';
      document.getElementById('frGo').click();
    });
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(2000);
      const s = await p.evaluate(() => document.getElementById('frStatus').textContent.trim());
      if (i > 3 && /Found|No train, bus|went wrong/i.test(s)) break;
    }
    await p.waitForTimeout(2500);
    return p.evaluate(() => [...document.querySelectorAll('#frCards .shfr-card')].map((c) => c.className.replace('shfr-card ', '').trim().slice(0, 20)));
  };

  /* click a card class, then a "View all ..." button, survive a navigation if there is one */
  const handoff = async (cardClass, labelRe) => {
    const clicked = await p.evaluate(({ cardClass }) => {
      const c = [...document.querySelectorAll('#frCards .shfr-card')].find((n) => n.className.includes(cardClass));
      if (!c) return false;
      c.click();
      return true;
    }, { cardClass });
    if (!clicked) return { skipped: 'no ' + cardClass + ' card' };
    await p.waitForTimeout(900);
    const btn = await p.evaluate((labelRe) => {
      const re = new RegExp(labelRe, 'i');
      const b = [...document.querySelectorAll('#frTimeline .shfr-viewall')].find((n) => re.test(n.textContent));
      if (!b) return false;
      b.click();
      return true;
    }, labelRe);
    if (!btn) return { skipped: 'no ' + labelRe + ' button' };
    await p.waitForTimeout(4000);
    if (/^https?:/.test(p.url()) === false) await p.waitForTimeout(2000);
    const out = await p.evaluate(() => ({
      url: location.href, hash: location.hash,
      on: [...document.querySelectorAll('section[id]')].filter((s) => s.offsetParent && getComputedStyle(s).display !== 'none').map((s) => s.id).slice(0, 4),
      train: { from: (document.getElementById('trvFrom') || {}).value, to: (document.getElementById('trvTo') || {}).value, date: (document.getElementById('trvDate') || {}).value },
      bus: { from: (document.getElementById('shbFrom') || {}).value, to: (document.getElementById('shbTo') || {}).value, date: (document.getElementById('shbDate') || {}).value },
      flight: { from: (document.getElementById('fltFrom') || {}).value, to: (document.getElementById('fltTo') || {}).value }
    }));
    return out;
  };

  const out = {};
  out.pune_mumbai = await search('Pune', 'Mumbai');
  out.bus = await handoff('--bus', 'bus');
  await p.screenshot({ path: 'D:/project/website/.ai/qa/fr-handoff-bus.png' });

  out.pune_bbs = await search('Pune', 'Bhubaneswar');
  out.train = await handoff('--train', 'train');
  await p.screenshot({ path: 'D:/project/website/.ai/qa/fr-handoff-train.png' });

  out.pune_bbs2 = await search('Pune', 'Bhubaneswar');
  out.flight = await handoff('--multi', 'flight');
  await p.screenshot({ path: 'D:/project/website/.ai/qa/fr-handoff-flight.png' });

  await ctx.close();
  return { out, errs: errs.slice(0, 8) };
}
