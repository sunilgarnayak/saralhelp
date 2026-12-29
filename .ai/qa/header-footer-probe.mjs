import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto('http://127.0.0.1:8765/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
for (let i = 0; i <= 12; i++) {
  await page.evaluate((i) => window.scrollTo(0, Math.round((document.body.scrollHeight || 12000) * (i / 12))), i);
  await page.waitForTimeout(400);
  const st = await page.evaluate(() => ({
    y: Math.round(scrollY),
    card: !!document.querySelector('.shf-card'),
    foot: !!document.querySelector('.sh-foot'),
    panel: !!document.querySelector('.shf-panel'),
    items: document.querySelectorAll('.sh-nav .item').length,
    mainKids: document.querySelector('main') ? document.querySelector('main').children.length : -1,
  }));
  console.log(`step ${String(i).padStart(2)} y=${String(st.y).padStart(5)} card=${st.card} foot=${st.foot} panel=${st.panel} items=${st.items} mainKids=${st.mainKids}`);
}
console.log('errors:', errors.join(' | ') || '0');
await browser.close();
