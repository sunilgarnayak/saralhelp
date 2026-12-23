// kotak-white-reserve: blur-check current v1; sharpen into v2 if blurry.
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const card = doc.cards.find((c) => c.id === 'kotak-white-reserve');
const r = await fetch(card.image_url + '?x=' + Date.now(), { headers: { 'user-agent': UA } });
const buf = Buffer.from(await r.arrayBuffer());
const meta = await sharp(buf).metadata();
const g = await sharp(buf).greyscale().convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0] }).raw().toBuffer({ resolveWithObject: true });
let sum = 0, sum2 = 0, n = g.data.length;
for (let i = 0; i < n; i++) { const v = g.data[i]; sum += v; sum2 += v * v; }
const mean = sum / n, score = Math.sqrt(sum2 / n - mean * mean);
console.log('v1', meta.width + 'x' + meta.height, buf.length + 'B', 'blur=' + Math.round(score));
if (score < 18) {
  const out = await sharp(buf).sharpen({ sigma: 1.2, m1: 0.5, m2: 3 }).webp({ quality: 85 }).toBuffer();
  const key = 'media/site/cards/v2/' + card.id + '.webp';
  await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
  card.image_url = 'https://saralhelp.com/' + key;
  card.image_source = (card.image_source || '') + ' (enhanced from v1)';
  fs.writeFileSync('D:/project/website/data/credit-cards.json', JSON.stringify(doc, null, 2) + '\n');
  console.log('SHARPENED + uploaded', out.length + 'B');
} else console.log('crisp enough — left on v1');
