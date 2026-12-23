// Compare v1 art quality for cards where PB source was small-landscape or portrait.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const v1 = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/credit-cards-v2.json', 'utf8'));
const ids = ['hdfc-infinia-metal', 'hdfc-diners-black-metal', 'hdfc-regalia-gold', 'hdfc-millennia', 'hdfc-tata-neu-infinity', 'hdfc-swiggy', 'axis-atlas', 'axis-magnus', 'axis-neo', 'axis-rewards', 'sbi-card-elite', 'sbi-card-prime', 'sbi-cashback', 'sbi-simplyclick', 'indusind-tiger', 'federal-scapia', 'yes-marquee', 'bob-tiara'];
for (const card of v1.cards) {
  if (!ids.includes(card.id)) continue;
  try {
    const r = await fetch(card.image_url + '?x=' + Date.now(), { headers: { 'user-agent': UA } });
    const b = Buffer.from(await r.arrayBuffer());
    const m = await sharp(b).metadata();
    let tw = m.width, th = m.height;
    try { const t = await sharp(b).flatten({ background: '#ffffff' }).trim({ threshold: 20 }).toBuffer({ resolveWithObject: true }); tw = t.info.width; th = t.info.height; } catch (e) {}
    console.log(card.id.padEnd(28), String(m.width + 'x' + m.height).padEnd(10), 'trim', String(tw + 'x' + th).padEnd(10), (tw > th ? 'landscape' : 'portrait'));
  } catch (e) { console.log(card.id, 'ERR', String(e).slice(0, 50)); }
}
