// Revert 18 cards to v1 art (PB source too small/portrait); sharpen into v2 only if v1 is blurry.
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const v1 = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/credit-cards-v2.json', 'utf8'));
const v1ById = new Map(v1.cards.map((c) => [c.id, c]));
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const REVERT = ['hdfc-infinia-metal', 'hdfc-diners-black-metal', 'hdfc-regalia-gold', 'hdfc-millennia', 'hdfc-tata-neu-infinity', 'hdfc-swiggy', 'axis-atlas', 'axis-magnus', 'axis-neo', 'axis-rewards', 'sbi-card-elite', 'sbi-card-prime', 'sbi-cashback', 'sbi-simplyclick', 'indusind-tiger', 'federal-scapia', 'yes-marquee', 'bob-tiara'];
async function blurScore(buf) {
  const g = await sharp(buf).greyscale().convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0] }).raw().toBuffer({ resolveWithObject: true });
  let sum = 0, sum2 = 0; const n = g.data.length;
  for (let i = 0; i < n; i++) { const v = g.data[i]; sum += v; sum2 += v * v; }
  const mean = sum / n;
  return Math.sqrt(sum2 / n - mean * mean);
}
for (const card of doc.cards) {
  if (!REVERT.includes(card.id)) continue;
  const old = v1ById.get(card.id);
  if (!old) { console.log(card.id, 'no v1 snapshot!'); continue; }
  const r = await fetch(old.image_url + '?x=' + Date.now(), { headers: { 'user-agent': UA } });
  const buf = Buffer.from(await r.arrayBuffer());
  const score = await blurScore(buf);
  if (score < 18) {
    const out = await sharp(buf).sharpen({ sigma: 1.2, m1: 0.5, m2: 3 }).webp({ quality: 85 }).toBuffer();
    const key = 'media/site/cards/v2/' + card.id + '.webp';
    await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
    card.image_url = 'https://saralhelp.com/' + key;
    card.image_source = (old.image_source || '') + ' (enhanced from v1)';
    console.log(card.id, 'v1 SHARPENED (blur=' + Math.round(score) + ') → v2', out.length + 'B');
  } else {
    card.image_url = old.image_url;
    card.image_source = old.image_source;
    console.log(card.id, 'reverted to v1 (blur=' + Math.round(score) + ', crisp)');
  }
}
fs.writeFileSync('D:/project/website/data/credit-cards.json', JSON.stringify(doc, null, 2) + '\n');
console.log('revert done');
