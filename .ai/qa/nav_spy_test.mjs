async (page) => {
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  const res = await fetch('http://127.0.0.1:4180/.ai/qa/nav-harness.html');
  const body = await res.text();
  await pg.route('http://127.0.0.1:4180/travel/', (route) => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }));
  await pg.goto('http://127.0.0.1:4180/travel/?t=' + Date.now(), { waitUntil: 'load', timeout: 30000 });
  await pg.waitForTimeout(1500);
  const out = {
    ids: await pg.evaluate(() => ['find-routes', 'train', 'rail-tools', 'flight', 'bus'].map((i) => i + ':' + !!document.getElementById(i)).join(' ')),
    chips: await pg.evaluate(() => [...document.querySelectorAll('.sh-track .sh-cat')].map((c) => c.getAttribute('href')).join(' '))
  };
  const active = () => pg.evaluate(() => { const a = document.querySelector('.sh-track .sh-cat.is-active'); return a ? a.textContent.trim() : 'none'; });
  const at = async (id) => { await pg.evaluate((i) => { const el = document.getElementById(i); if (el) el.scrollIntoView(); }, id); await pg.waitForTimeout(700); return active(); };
  out.top = await active();
  out.train = await at('train');
  out.flight = await at('flight');
  out.bus = await at('bus');
  out.busDetail = await pg.evaluate(() => {
    const b = document.getElementById('bus');
    return b ? { top: Math.round(b.getBoundingClientRect().top), line: getComputedStyle(document.documentElement).getPropertyValue('--sh-cat-offset') } : 'missing';
  });
  out.errs = errs;
  await ctx.close();
  return out;
}
